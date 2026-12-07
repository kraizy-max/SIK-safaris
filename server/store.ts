import fs from 'node:fs/promises';
import path from 'node:path';
import { setDynamicCoOwnerEmails } from './auth.ts';
import {
  AUTO_SEEDED_BEACH_IDS,
  DEFAULT_CONTACT_DESK,
  DEFAULT_OWNER_PRICING,
  DEFAULT_TICKET_DESIGN,
  OWNER_EMAIL,
  SAFARI_PACKAGES,
  STARTER_UNAUTHORED_EVENT_IDS,
  STARTER_UNAUTHORED_OFFER_IDS,
  createStarterBookings,
  createStarterIncomingEvents,
  createStarterOrganizerOffers,
} from '../src/data/safariData.ts';
import type {
  BusinessPartner,
  ContactDeskConfig,
  ContactInquiry,
  DirectChatMessage,
  EventLikeRecord,
  OrganizerTripOffer,
  OwnerPaymentSettings,
  OwnerPricingConfig,
  PackageType,
  SafariPackage,
  SafariTicket,
  SavedTicketDesign,
  ScannerDevice,
  SitePayment,
  TicketDesignConfig,
  TripBooking,
  TripCreatorRole,
  TripOrganizer,
  TripReview,
} from '../src/types/safari.ts';

export interface StoredAccount {
  id: string;
  name: string;
  email: string;
  phone?: string;
  whatsapp?: string;
  passwordHash: string;
  avatarUrl?: string;
  policiesAcceptedAt?: string;
  emailVerifiedAt?: string;
  isLocked?: boolean;
  lockedAt?: string;
  lockedReason?: string;
  failedLoginAttempts?: number;
  resetCodeHash?: string;
  resetCodePreview?: string;
  resetCodeExpiresAt?: string;
  resetAttempts?: number;
  invitedByOrganizerId?: string;
  invitedByOrganizerName?: string;
  inviteCodeUsed?: string;
  createdAt: string;
  lastSignedInAt: string;
}

export interface PendingEmailVerification {
  email: string;
  codeHash: string;
  expiresAt: string;
  sentAt: string;
  attempts: number;
}

export interface StoredScannerDevice extends ScannerDevice {
  secretHash: string;
}

export interface StoredIncomingEvent {
  id: string;
  title: string;
  eventType: PackageType;
  location: string;
  country: string;
  eventDate: string;
  durationLabel: string;
  durationDays?: number;
  priceUsd?: number;
  priceCurrency?: import('../src/types/safari').CurrencyCode;
  priceAmount?: number;
  spotsAvailable?: number;
  pickupPoints?: string[];
  imageUrl: string;
  summary: string;
  highlights: string[];
  likes: EventLikeRecord[];
  organizerId?: string;
  organiserId?: string;
  organizerName?: string;
  organizerEmail?: string;
  organizerPhone?: string;
  organizerWhatsapp?: string;
  createdByRole?: TripCreatorRole;
  approvalStatus?: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  updatedAt: string;
}

export interface StoredTripOrganizer extends TripOrganizer {
  passwordHash?: string;
}

export interface StoredOwnerAccount {
  email: string;
  name: string;
  phone: string;
  whatsapp?: string;
  avatarUrl?: string;
  passwordHash?: string;
  policiesAcceptedAt?: string;
}

export interface CatalogMetaRecord {
  deletedEventIds: string[];
  deletedPackageIds: string[];
  deletedOfferIds: string[];
  deletedOrganizerIds: string[];
  deletedClientIds: string[];
}

export interface ServerDatabase {
  ownerEmail: string;
  ownerPasswordHash?: string;
  ownerPoliciesAcceptedAt?: string;
  ownerProfile: {
    name: string;
    phone: string;
    whatsapp?: string;
    avatarUrl?: string;
  };
  ownerAccounts: Record<string, StoredOwnerAccount>;
  coOwnerEmails: string[];
  catalogMeta: CatalogMetaRecord;
  packages: SafariPackage[];
  pricingConfig: OwnerPricingConfig;
  ticketDesign: TicketDesignConfig;
  savedTicketDesigns: SavedTicketDesign[];
  accounts: StoredAccount[];
  pendingEmailVerifications: PendingEmailVerification[];
  bookings: TripBooking[];
  inquiries: ContactInquiry[];
  chatMessages: DirectChatMessage[];
  tickets: SafariTicket[];
  scannerDevices: StoredScannerDevice[];
  incomingEvents: StoredIncomingEvent[];
  organizerOffers: OrganizerTripOffer[];
  organizers: StoredTripOrganizer[];
  partners: BusinessPartner[];
  reviews: TripReview[];
  payments: SitePayment[];
  paymentSettings: OwnerPaymentSettings;
  contactDesk: ContactDeskConfig;
}

export const DEFAULT_PAYMENT_SETTINGS: OwnerPaymentSettings = {
  mtnMomoName: 'SIK Safaris Uganda',
  mtnMomoNumber: '0730126123',
  mtnMerchantCode: '',
  airtelMoneyName: 'SIK Safaris Uganda',
  airtelMoneyNumber: '0730126123',
  airtelMerchantCode: '',
  bankName: 'Stanbic Bank Uganda',
  bankAccountName: 'SIK Safaris Ltd',
  bankAccountNumber: '',
  bankSwiftCode: 'SBICUGKX',
  allowDepositPercent: 30,
  autoConfirmOnFullPayment: false,
  confirmBeforeApproving: true,
  autoIssueTicketOnFullPayment: true,
  enabledMethods: ['mtn_momo', 'airtel_money', 'card', 'bank_transfer'],
};

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE_PATH = path.resolve(DATA_DIR, 'sik-safaris-db.json');

let writeChain: Promise<void> = Promise.resolve();
let cachedDb: ServerDatabase | null = null;

function createInitialDb(): ServerDatabase {
  return {
    ownerEmail: OWNER_EMAIL,
    ownerProfile: {
      name: 'Owner',
      phone: '0730126123',
    },
    ownerAccounts: {},
    coOwnerEmails: [],
    catalogMeta: {
      deletedEventIds: [],
      deletedPackageIds: [],
      deletedOfferIds: [],
      deletedOrganizerIds: [],
      deletedClientIds: [],
    },
    packages: SAFARI_PACKAGES,
    pricingConfig: DEFAULT_OWNER_PRICING,
    ticketDesign: DEFAULT_TICKET_DESIGN,
    savedTicketDesigns: [],
    accounts: [],
    pendingEmailVerifications: [],
    bookings: createStarterBookings(),
    inquiries: [],
    chatMessages: [],
    tickets: [],
    scannerDevices: [],
    incomingEvents: createStarterIncomingEvents(),
    organizerOffers: createStarterOrganizerOffers(),
    organizers: [],
    partners: [],
    reviews: [],
    payments: [],
    paymentSettings: { ...DEFAULT_PAYMENT_SETTINGS },
    contactDesk: { ...DEFAULT_CONTACT_DESK },
  };
}

export async function readDb(): Promise<ServerDatabase> {
  if (cachedDb) return cachedDb;

  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(DB_FILE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<ServerDatabase>;
    const initial = createInitialDb();
    cachedDb = {
      ownerEmail: OWNER_EMAIL,
      ownerPasswordHash: parsed.ownerPasswordHash,
      ownerPoliciesAcceptedAt: parsed.ownerPoliciesAcceptedAt,
      ownerProfile: {
        name: parsed.ownerProfile?.name || initial.ownerProfile.name,
        phone: parsed.ownerProfile?.phone || initial.ownerProfile.phone,
        whatsapp: parsed.ownerProfile?.whatsapp,
        avatarUrl: parsed.ownerProfile?.avatarUrl,
      },
      ownerAccounts:
        parsed.ownerAccounts && typeof parsed.ownerAccounts === 'object'
          ? parsed.ownerAccounts
          : {},
      coOwnerEmails: Array.isArray(parsed.coOwnerEmails)
        ? Array.from(new Set(parsed.coOwnerEmails.map((e) => String(e).trim().toLowerCase()).filter(Boolean)))
        : [],
      catalogMeta: {
        deletedEventIds: Array.isArray(parsed.catalogMeta?.deletedEventIds)
          ? parsed.catalogMeta.deletedEventIds.map(String)
          : [],
        deletedPackageIds: Array.isArray(parsed.catalogMeta?.deletedPackageIds)
          ? parsed.catalogMeta.deletedPackageIds.map(String)
          : [],
        deletedOfferIds: Array.isArray(parsed.catalogMeta?.deletedOfferIds)
          ? parsed.catalogMeta.deletedOfferIds.map(String)
          : [],
        deletedOrganizerIds: Array.isArray(parsed.catalogMeta?.deletedOrganizerIds)
          ? parsed.catalogMeta.deletedOrganizerIds.map(String)
          : [],
        deletedClientIds: Array.isArray(parsed.catalogMeta?.deletedClientIds)
          ? parsed.catalogMeta.deletedClientIds.map(String)
          : [],
      },
      packages: Array.isArray(parsed.packages)
        ? parsed.packages
            .filter((p) => !AUTO_SEEDED_BEACH_IDS.includes(p.id))
            .map((p) => {
              const orgId = p.organiserId || p.organizerId;
              return {
                ...p,
                ...(orgId ? { organiserId: orgId } : {}),
                createdByRole:
                  p.createdByRole ?? (orgId ? ('organiser' as const) : ('owner' as const)),
              };
            })
        : initial.packages,
      pricingConfig: parsed.pricingConfig ?? initial.pricingConfig,
      ticketDesign: parsed.ticketDesign
        ? { ...DEFAULT_TICKET_DESIGN, ...parsed.ticketDesign }
        : initial.ticketDesign,
      savedTicketDesigns: Array.isArray(parsed.savedTicketDesigns)
        ? parsed.savedTicketDesigns
        : [],
      accounts: Array.isArray(parsed.accounts) ? parsed.accounts : [],
      pendingEmailVerifications: Array.isArray(parsed.pendingEmailVerifications)
        ? parsed.pendingEmailVerifications
        : [],
      bookings: Array.isArray(parsed.bookings) ? parsed.bookings : initial.bookings,
      inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : [],
      chatMessages: Array.isArray(parsed.chatMessages) ? parsed.chatMessages : [],
      tickets: Array.isArray(parsed.tickets) ? parsed.tickets : [],
      scannerDevices: Array.isArray(parsed.scannerDevices) ? parsed.scannerDevices : [],
      incomingEvents: Array.isArray(parsed.incomingEvents)
        ? parsed.incomingEvents
            .filter((e) => !STARTER_UNAUTHORED_EVENT_IDS.includes(e.id))
            .map((e) => {
              const orgId = e.organiserId || e.organizerId;
              return {
                ...e,
                ...(orgId ? { organiserId: orgId } : {}),
                createdByRole:
                  e.createdByRole ?? (orgId ? ('organiser' as const) : ('owner' as const)),
              };
            })
        : initial.incomingEvents,
      organizerOffers: Array.isArray(parsed.organizerOffers)
        ? parsed.organizerOffers
            .filter((o) => !STARTER_UNAUTHORED_OFFER_IDS.includes(o.id))
            .map((o) => {
              const orgId = o.organiserId || o.organizerId;
              return {
                ...o,
                ...(orgId ? { organiserId: orgId } : {}),
                createdByRole:
                  o.createdByRole ?? (orgId ? ('organiser' as const) : ('owner' as const)),
              };
            })
        : initial.organizerOffers,
      organizers: Array.isArray(parsed.organizers) ? parsed.organizers : [],
      partners: Array.isArray(parsed.partners) ? parsed.partners : [],
      reviews: Array.isArray(parsed.reviews) ? parsed.reviews : [],
      payments: Array.isArray(parsed.payments) ? parsed.payments : [],
      paymentSettings: parsed.paymentSettings
        ? {
            ...DEFAULT_PAYMENT_SETTINGS,
            ...parsed.paymentSettings,
            confirmBeforeApproving:
              typeof parsed.paymentSettings.confirmBeforeApproving === 'boolean'
                ? parsed.paymentSettings.confirmBeforeApproving
                : true,
            autoConfirmOnFullPayment:
              typeof parsed.paymentSettings.confirmBeforeApproving === 'boolean'
                ? !parsed.paymentSettings.confirmBeforeApproving
                : false,
            enabledMethods:
              Array.isArray(parsed.paymentSettings.enabledMethods) &&
              parsed.paymentSettings.enabledMethods.length > 0
                ? parsed.paymentSettings.enabledMethods
                : DEFAULT_PAYMENT_SETTINGS.enabledMethods,
          }
        : { ...DEFAULT_PAYMENT_SETTINGS },
      contactDesk:
        parsed.contactDesk && typeof parsed.contactDesk === 'object'
          ? {
              ...DEFAULT_CONTACT_DESK,
              ...parsed.contactDesk,
              callPhones:
                Array.isArray(parsed.contactDesk.callPhones) &&
                parsed.contactDesk.callPhones.length > 0
                  ? parsed.contactDesk.callPhones.map(String).filter(Boolean)
                  : [...DEFAULT_CONTACT_DESK.callPhones],
              whatsappNumbers: Array.isArray(parsed.contactDesk.whatsappNumbers)
                ? parsed.contactDesk.whatsappNumbers.map(String).filter(Boolean)
                : [...DEFAULT_CONTACT_DESK.whatsappNumbers],
            }
          : { ...DEFAULT_CONTACT_DESK },
    };
    setDynamicCoOwnerEmails(cachedDb.coOwnerEmails);
    if (
      Array.isArray(parsed.packages) &&
      parsed.packages.some((p) => AUTO_SEEDED_BEACH_IDS.includes(p.id))
    ) {
      await persistDb(cachedDb);
    }
    return cachedDb;
  } catch {
    const initial = createInitialDb();
    cachedDb = initial;
    setDynamicCoOwnerEmails(initial.coOwnerEmails);
    await persistDb(initial);
    return initial;
  }
}

async function persistDb(db: ServerDatabase): Promise<void> {
  setDynamicCoOwnerEmails(db.coOwnerEmails ?? []);
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tempPath = path.resolve(DATA_DIR, `sik-safaris-db.${process.pid}.tmp.json`);
  await fs.writeFile(tempPath, JSON.stringify(db, null, 2), 'utf8');
  await fs.rename(tempPath, DB_FILE_PATH);
}

export async function updateDb<T>(updater: (db: ServerDatabase) => T | Promise<T>): Promise<T> {
  const run = writeChain.then(async () => {
    const db = await readDb();
    const result = await updater(db);
    await persistDb(db);
    return result;
  });
  writeChain = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

export function sanitizeAccount(acc: StoredAccount, includeOwnerResetCode = false) {
  const hasValidReset =
    includeOwnerResetCode &&
    Boolean(acc.resetCodePreview && acc.resetCodeExpiresAt && Date.parse(acc.resetCodeExpiresAt) > Date.now());

  return {
    id: acc.id,
    name: acc.name,
    email: acc.email,
    phone: acc.phone,
    whatsapp: acc.whatsapp,
    password: '',
    avatarUrl: acc.avatarUrl,
    policiesAcceptedAt: acc.policiesAcceptedAt,
    emailVerifiedAt: acc.emailVerifiedAt,
    isLocked: Boolean(acc.isLocked),
    lockedAt: acc.lockedAt,
    lockedReason: acc.lockedReason,
    failedLoginAttempts: acc.failedLoginAttempts ?? 0,
    pendingResetCode: hasValidReset ? acc.resetCodePreview : undefined,
    pendingResetExpiresAt: hasValidReset ? acc.resetCodeExpiresAt : undefined,
    invitedByOrganizerId: acc.invitedByOrganizerId,
    invitedByOrganizerName: acc.invitedByOrganizerName,
    inviteCodeUsed: acc.inviteCodeUsed,
    createdAt: acc.createdAt,
    lastSignedInAt: acc.lastSignedInAt,
  };
}

export function sanitizeScannerDevice(device: StoredScannerDevice): ScannerDevice {
  return {
    id: device.id,
    name: device.name,
    deviceCode: device.deviceCode,
    active: device.active,
    createdAt: device.createdAt,
    lastUsedAt: device.lastUsedAt,
    scanCount: device.scanCount,
  };
}

export function sanitizeOrganizer(org: StoredTripOrganizer): TripOrganizer {
  return {
    id: org.id,
    businessName: org.businessName,
    contactPerson: org.contactPerson,
    email: org.email,
    phone: org.phone,
    whatsapp: org.whatsapp,
    country: org.country,
    location: org.location,
    avatarUrl: org.avatarUrl,
    logoUrl: org.logoUrl,
    initials: org.initials,
    dashboardDesign: org.dashboardDesign,
    ticketDesign: org.ticketDesign,
    notes: org.notes,
    commissionRatePct: org.commissionRatePct,
    commissionCollectedUsd: org.commissionCollectedUsd ?? 0,
    commissionPayments: Array.isArray(org.commissionPayments) ? org.commissionPayments : [],
    inviteCode: org.inviteCode,
    violations: Array.isArray(org.violations) ? org.violations : [],
    hasUnreadViolation: Boolean(org.hasUnreadViolation),
    status: org.status,
    kickedReason: org.kickedReason,
    kickedAt: org.kickedAt,
    approvedAt: org.approvedAt,
    approvedByEmail: org.approvedByEmail,
    policiesAcceptedAt: org.policiesAcceptedAt,
    createdAt: org.createdAt,
    updatedAt: org.updatedAt,
    lastSignedInAt: org.lastSignedInAt,
  };
}
