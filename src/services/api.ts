// @ts-nocheck
import {
  DEFAULT_CONTACT_DESK,
  DEFAULT_OWNER_PRICING,
  DEFAULT_TICKET_DESIGN,
  OWNER_EMAILS,
  SAFARI_PACKAGES,
  createBookingReference,
  getOrganizerInitials,
  isOwnerEmail,
  sanitizeOrganizerInitialsInput,
} from '../safariData';
import {
  BusinessPartner,
  CoOwnerProfile,
  ContactDeskConfig,
  ContactInquiry,
  CurrencyCode,
  DirectChatMessage,
  IncomingEvent,
  InvitedClientSummary,
  OfferAnnouncement,
  OrganizerDashboardDesign,
  OrganizerStatus,
  OrganizerTripOffer,
  OwnerPaymentSettings,
  OwnerPricingConfig,
  PackageType,
  PartnerCategory,
  PartnerStatus,
  PartnerTransactionKind,
  PaymentMethod,
  RegisteredAccount,
  SafariPackage,
  SafariTicket,
  SavedTicketDesign,
  ScannerDevice,
  SitePayment,
  SitePaymentStatus,
  TicketDesignConfig,
  TicketGuestEntry,
  TicketStatus,
  TicketTier,
  TicketVerificationResult,
  TravelerProfile,
  TripBooking,
  TripOrganizer,
  TripReview,
} from '../types/safari';
import {
  changeFirebaseUserPassword,
  getFirebaseCurrentUser,
  resendVerificationEmailForCurrentUser,
  sendResetPasswordEmail,
  signInWithEmailPassword,
  signOutFirebaseAuth,
  signUpWithEmailPassword,
} from '../utils/firebaseAuth';
import {
  CatalogMetaPayload,
  deleteBookingFromFirestore,
  deleteClientFromFirestore,
  deleteCoOwnerFromFirestore,
  deleteIncomingEventFromFirestore,
  deleteInquiryFromFirestore,
  deleteOrganizerFromFirestore,
  deleteOrganizerInviteFromFirestore,
  deleteOrganizerOfferFromFirestore,
  deletePackageFromFirestore,
  deletePartnerFromFirestore,
  deletePublicInviteFromFirestore,
  deletePublicPassFromFirestore,
  deleteReviewFromFirestore,
  deleteScannerDeviceFromFirestore,
  deleteTicketFromFirestore,
  fetchAdminGrantExistsInFirestore,
  fetchBookingByIdInFirestore,
  fetchClientByUidOrEmailInFirestore,
  fetchClientSnapshotFromFirestore,
  fetchCoOwnerByEmailInFirestore,
  fetchEventLikesInfoInFirestore,
  fetchOrganizerByEmailInFirestore,
  fetchOrganizerByIdInFirestore,
  fetchOrganizerSnapshotFromFirestore,
  fetchOwnerSnapshotFromFirestore,
  fetchPaymentByIdInFirestore,
  fetchPublicCatalogFromFirestore,
  fetchPublicPassFromFirestore,
  fetchScannerDevicesFromFirestore,
  fetchTicketByIdInFirestore,
  findTicketForVerificationInFirestore,
  grantAdminRoleInFirestore,
  lookupPublicInviteInFirestore,
  revokeAdminRoleInFirestore,
  saveSiteConfigDocToFirestore,
  searchOrganiserTripsInFirestore,
  syncBookingToFirestore,
  syncChatMessageToFirestore,
  syncClientProfileToFirestore,
  syncCoOwnerProfileToFirestore,
  syncEventLikeToFirestore,
  syncIncomingEventToFirestore,
  syncInquiryToFirestore,
  syncOrganizerInviteToFirestore,
  syncOrganizerOfferToFirestore,
  syncOrganizerToFirestore,
  syncPackageToFirestore,
  syncPartnerToFirestore,
  syncPaymentToFirestore,
  syncPublicInviteToFirestore,
  syncPublicPassToFirestore,
  syncReviewToFirestore,
  syncScannerDeviceToFirestore,
  syncTicketToFirestore,
  toFirestoreDocId,
  updateBookingFieldsInFirestore,
  updateChatReadInFirestore,
  updateEventLikesCountInFirestore,
  updateInquiryReadInFirestore,
} from './firestoreStore';

export interface CatalogMetaResponse {
  deletedEventIds: string[];
  deletedPackageIds: string[];
  deletedOfferIds: string[];
  deletedOrganizerIds?: string[];
  deletedClientIds?: string[];
}

export interface BootstrapResponse {
  authenticated: boolean;
  role: 'owner' | 'organizer' | 'client' | null;
  ownerClaimRequired?: boolean;
  traveler?: TravelerProfile | null;
  organizer?: TripOrganizer | null;
  packages: SafariPackage[];
  pricingConfig: OwnerPricingConfig;
  paymentSettings?: OwnerPaymentSettings;
  contactDesk?: ContactDeskConfig;
  payments?: SitePayment[];
  ticketDesign?: TicketDesignConfig;
  savedTicketDesigns?: SavedTicketDesign[];
  accounts?: RegisteredAccount[];
  bookings?: TripBooking[];
  inquiries?: ContactInquiry[];
  chatMessages?: DirectChatMessage[];
  tickets?: SafariTicket[];
  scannerDevices?: ScannerDevice[];
  incomingEvents?: IncomingEvent[];
  organizerOffers?: OrganizerTripOffer[];
  offerAnnouncements?: OfferAnnouncement[];
  reviews?: TripReview[];
  organizers?: TripOrganizer[];
  coOwners?: CoOwnerProfile[];
  partners?: BusinessPartner[];
  invitedClients?: InvitedClientSummary[];
  catalogMeta?: CatalogMetaResponse;
}

export interface AuthResponse {
  token: string;
  role: 'owner' | 'organizer' | 'client';
  traveler: TravelerProfile;
  organizer?: TripOrganizer | null;
  account?: RegisteredAccount;
  coOwners?: CoOwnerProfile[];
  verificationRequired?: boolean;
  message?: string;
}

export interface OwnerDataResponse {
  accounts: RegisteredAccount[];
  bookings: TripBooking[];
  inquiries: ContactInquiry[];
  chatMessages: DirectChatMessage[];
  tickets: SafariTicket[];
  scannerDevices: ScannerDevice[];
  ticketDesign?: TicketDesignConfig;
  savedTicketDesigns?: SavedTicketDesign[];
  incomingEvents?: IncomingEvent[];
  organizerOffers?: OrganizerTripOffer[];
  offerAnnouncements?: OfferAnnouncement[];
  reviews?: TripReview[];
  organizers?: TripOrganizer[];
  coOwners?: CoOwnerProfile[];
  partners?: BusinessPartner[];
  payments?: SitePayment[];
  paymentSettings?: OwnerPaymentSettings;
  contactDesk?: ContactDeskConfig;
  catalogMeta?: CatalogMetaResponse;
}

export interface OrganizerDashboardResponse {
  organizer: TripOrganizer;
  offers: OrganizerTripOffer[];
  incomingEvents: IncomingEvent[];
  bookings: TripBooking[];
  tickets: SafariTicket[];
  invitedClients?: InvitedClientSummary[];
  chatMessages?: DirectChatMessage[];
  reviews?: TripReview[];
}

export interface TripSearchResponse {
  query: string;
  packages: SafariPackage[];
  offers: OrganizerTripOffer[];
  events: IncomingEvent[];
}

export interface InviteOfferWithSpots extends OrganizerTripOffer {
  reservedGuests?: number;
  spotsRemaining?: number;
}

export interface InviteEventWithSpots extends IncomingEvent {
  reservedGuests?: number;
  spotsRemaining?: number;
}

export interface InviteLookupResponse {
  organizer: {
    id: string;
    businessName: string;
    location: string;
    country: string;
    logoUrl?: string;
    initials: string;
    inviteCode: string;
  };
  offers: InviteOfferWithSpots[];
  incomingEvents: InviteEventWithSpots[];
}

export interface PublicTicketPass {
  ticketCode: string;
  qrToken: string;
  packageTitle: string;
  packageType: 'adventure' | 'trip';
  country: string;
  departureDate: string;
  holderName: string;
  secondaryHolderName?: string;
  guestsCount: number;
  guestsList?: TicketGuestEntry[];
  batchIndex?: number;
  batchTotal?: number;
  paymentStatus: 'Paid' | 'Partial' | 'Pending';
  paymentCurrency?: CurrencyCode;
  totalAmount?: number;
  amountPaid?: number;
  balanceAmount?: number;
  ticketTier?: TicketTier;
  status: TicketStatus;
  designId?: string;
  usedAt?: string;
  bookingReference?: string;
  organizerName?: string;
  organizerInitials?: string;
  organizerPhone?: string;
  organizerEmail?: string;
  organizerLogoUrl?: string;
}

export interface PaymentCheckoutResult {
  payment: SitePayment;
  booking?: TripBooking;
  ticket?: SafariTicket;
  organizer?: TripOrganizer;
  alreadyVerified?: boolean;
}

const DEFAULT_PAYMENT_SETTINGS: OwnerPaymentSettings = {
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
  autoIssueTicketOnFullPayment: true,
  enabledMethods: ['mtn_momo', 'airtel_money', 'card', 'bank_transfer'],
};

const PENDING_SIGNUP_PREFIX = 'sik_pending_profile_v1_';
const PENDING_ORG_PREFIX = 'sik_pending_org_v1_';

interface PendingProfileDraft {
  name: string;
  email: string;
  phone: string;
  whatsapp?: string;
  inviteCode?: string;
  policiesAcceptedAt: string;
}

interface PendingOrganizerDraft {
  businessName: string;
  contactPerson: string;
  email: string;
  phone: string;
  whatsapp?: string;
  country: string;
  location: string;
  notes?: string;
  policiesAcceptedAt: string;
}

function makeHttpLikeError(message: string, code?: string): Error & { code?: string } {
  const err = new Error(message) as Error & { code?: string };
  if (code) err.code = code;
  return err;
}

function saveLocalDraft(key: string, value: unknown): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage restriction
  }
}

function loadLocalDraft<T>(key: string): T | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as T) : null;
  } catch {
    return null;
  }
}

function clearLocalDraft(key: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage error
  }
}

function createId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function createTicketCode(prefix = 'SIK'): string {
  const cleanPrefix = prefix.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 4) || 'SIK';
  const a = Math.random().toString(36).slice(2, 6).toUpperCase();
  const b = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${cleanPrefix}-${a}-${b}`;
}

function createQrToken(): string {
  const part1 = Math.random().toString(36).slice(2, 10).toUpperCase();
  const part2 = Date.now().toString(36).toUpperCase();
  const part3 = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `SIK1_${part1}_${part2}_${part3}`;
}

function createInviteCodeSuggestion(businessName: string): string {
  const base = businessName
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 5) || 'ORG';
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${base}${suffix}`;
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim().toLowerCase());
}

function isValidLuhnCardNumber(digits: string): boolean {
  if (!/^\d{13,19}$/.test(digits)) return false;
  let sum = 0;
  let alternate = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = Number(digits[i]);
    if (alternate) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alternate = !alternate;
  }
  return sum % 10 === 0;
}

function detectCardBrand(digits: string): string {
  if (digits.startsWith('4')) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(digits)) return 'Mastercard';
  if (/^3[47]/.test(digits)) return 'American Express';
  if (/^6(?:011|5)/.test(digits)) return 'Discover';
  return 'Card';
}

function isFutureExpiry(expiry: string): boolean {
  const match = expiry.trim().match(/^(\d{2})\s*\/\s*(\d{2,4})$/);
  if (!match) return false;
  const month = Number(match[1]);
  const rawYear = Number(match[2]);
  if (month < 1 || month > 12) return false;
  const fullYear = rawYear < 100 ? 2000 + rawYear : rawYear;
  const now = new Date();
  const curYear = now.getFullYear();
  const curMonth = now.getMonth() + 1;
  return fullYear > curYear || (fullYear === curYear && month >= curMonth);
}

function convertUsdAmountToCurrency(
  amountUsd: number,
  currency: CurrencyCode,
  rates: Partial<Record<CurrencyCode, number>>
): number {
  const rate =
    rates[currency] ??
    DEFAULT_OWNER_PRICING.currencyRates[currency] ??
    1;
  const converted = amountUsd * (rate > 0 ? rate : 1);
  if (currency === 'USD' || currency === 'EUR' || currency === 'GBP') {
    return Math.round(converted * 100) / 100;
  }
  return Math.round(converted);
}

function mergePackagesWithDefaults(
  cloudPackages: SafariPackage[],
  deletedIds: Set<string>
): SafariPackage[] {
  const merged = new Map<string, SafariPackage>();
  for (const pkg of SAFARI_PACKAGES) {
    if (!deletedIds.has(pkg.id)) {
      merged.set(pkg.id, pkg);
    }
  }
  for (const pkg of cloudPackages) {
    if (pkg && pkg.id && !deletedIds.has(pkg.id)) {
      merged.set(pkg.id, pkg);
    }
  }
  const list = Array.from(merged.values());
  return list.length > 0 ? list : SAFARI_PACKAGES;
}

function buildOfferAnnouncementsList(
  packages: SafariPackage[],
  offers: OrganizerTripOffer[],
  deletedOfferIds: Set<string>,
  deletedPackageIds: Set<string>,
  kickedOrgIds: Set<string>
): OfferAnnouncement[] {
  const out: OfferAnnouncement[] = [];
  const seen = new Set<string>();

  for (const off of offers) {
    if (
      !off ||
      !off.id ||
      deletedOfferIds.has(off.id) ||
      off.active === false ||
      (off.organizerId && kickedOrgIds.has(off.organizerId)) ||
      (off.organizerId ? off.approvalStatus !== 'approved' : off.approvalStatus === 'rejected')
    ) {
      continue;
    }
    seen.add(off.id);
    out.push({
      id: off.id,
      title: off.title,
      offerType: off.offerType,
      organizerName: off.organizerName,
      destination: off.destination,
      country: off.country,
      departureDate: off.departureDate,
      durationLabel: off.durationLabel,
      pricePerPersonUsd: off.pricePerPersonUsd,
      priceCurrency: off.priceCurrency,
      priceAmount: off.priceAmount,
      imageUrl: off.imageUrl,
      summary: off.summary,
      organizerId: off.organizerId,
      organiserId: off.organiserId || off.organizerId,
      sourceType: 'offer',
      createdAt: off.createdAt,
    });
  }

  for (const pkg of packages) {
    if (
      !pkg ||
      !pkg.id ||
      seen.has(pkg.id) ||
      deletedPackageIds.has(pkg.id) ||
      !pkg.createdAt ||
      (pkg.organizerId && kickedOrgIds.has(pkg.organizerId))
    ) {
      continue;
    }
    if (SAFARI_PACKAGES.some((s) => s.id === pkg.id)) continue;
    out.push({
      id: pkg.id,
      title: pkg.title,
      offerType: pkg.packageType,
      organizerName: pkg.organizerName || 'SIK Safaris',
      destination: pkg.region,
      country: pkg.country || 'Uganda',
      departureDate: pkg.bestSeason,
      durationLabel: `${pkg.durationDays} ${pkg.durationDays === 1 ? 'Day' : 'Days'}`,
      pricePerPersonUsd: pkg.pricePerPersonUsd,
      priceCurrency: pkg.priceCurrency,
      priceAmount: pkg.priceAmount,
      imageUrl: pkg.imageUrl,
      summary: pkg.summary,
      organizerId: pkg.organizerId,
      organiserId: pkg.organiserId || pkg.organizerId,
      sourceType: 'package',
      createdAt: pkg.createdAt,
    });
  }

  return out.sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0));
}

function buildCatalogMetaPayload(
  existing: CatalogMetaPayload | undefined,
  coOwners: CoOwnerProfile[] = []
): CatalogMetaPayload {
  return {
    deletedEventIds: existing?.deletedEventIds ?? [],
    deletedPackageIds: existing?.deletedPackageIds ?? [],
    deletedOfferIds: existing?.deletedOfferIds ?? [],
    deletedOrganizerIds: existing?.deletedOrganizerIds ?? [],
    deletedClientIds: existing?.deletedClientIds ?? [],
    coOwnerEmails: Array.from(
      new Set([
        ...(existing?.coOwnerEmails ?? []),
        ...coOwners.map((c) => c.email.toLowerCase()),
      ])
    ),
    updatedAtIso: new Date().toISOString(),
  };
}

interface ResolvedCaller {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  role: 'owner' | 'organizer' | 'client';
  isBootstrapped: boolean;
  hasAdminGrant: boolean;
  coOwner?: CoOwnerProfile | null;
  organizer?: TripOrganizer | null;
  client?: RegisteredAccount | null;
}

function requireVerifiedCurrentUser() {
  const user = getFirebaseCurrentUser();
  if (!user || !user.email) {
    throw makeHttpLikeError('Please sign in first to continue.', 'AUTH_REQUIRED');
  }
  if (!user.emailVerified) {
    throw makeHttpLikeError(
      'Please verify your email address using the link sent to your inbox, then sign in again.',
      'EMAIL_NOT_VERIFIED'
    );
  }
  return {
    user,
    uid: user.uid,
    email: user.email.trim().toLowerCase(),
    displayName: user.displayName?.trim() || user.email.split('@')[0],
    photoURL: user.photoURL?.trim() || '',
  };
}

async function resolveVerifiedCaller(preferredPortal?: 'traveler' | 'organizer'): Promise<ResolvedCaller> {
  const base = requireVerifiedCurrentUser();
  const isBootstrapped = isOwnerEmail(base.email);
  const [hasAdminGrant, coOwnerEntry, orgRecord, clientRecord] = await Promise.all([
    isBootstrapped ? Promise.resolve(true) : fetchAdminGrantExistsInFirestore(base.uid),
    fetchCoOwnerByEmailInFirestore(base.email),
    fetchOrganizerByEmailInFirestore(base.email),
    fetchClientByUidOrEmailInFirestore(base.uid, base.email),
  ]);

  if (isBootstrapped || hasAdminGrant || coOwnerEntry) {
    if (coOwnerEntry && !hasAdminGrant && !isBootstrapped) {
      await syncCoOwnerProfileToFirestore(
        {
          ...coOwnerEntry.profile,
          hasPasswordSet: true,
          isCurrentUser: true,
        },
        coOwnerEntry.profile.email
      ).catch(() => {});
      throw makeHttpLikeError(
        'Your Co-Owner account is recognized! Ask a Primary Owner to open and refresh their Owner Desk once to activate your Cloud Admin permission.',
        'COOWNER_ACTIVATION_PENDING'
      );
    }
    return {
      ...base,
      role: 'owner',
      isBootstrapped,
      hasAdminGrant: true,
      coOwner: coOwnerEntry?.profile ?? null,
      organizer: orgRecord,
      client: clientRecord,
    };
  }

  if (orgRecord && (preferredPortal === 'organizer' || !clientRecord)) {
    if (orgRecord.status === 'kicked') {
      throw makeHttpLikeError(
        orgRecord.kickedReason ||
          'Your Trip Organiser access has been suspended by SIK Safaris Owner.',
        'ORGANIZER_KICKED'
      );
    }
    if (orgRecord.status === 'approved') {
      return {
        ...base,
        role: 'organizer',
        isBootstrapped: false,
        hasAdminGrant: false,
        organizer: orgRecord,
        client: clientRecord,
      };
    }
  }

  return {
    ...base,
    role: 'client',
    isBootstrapped: false,
    hasAdminGrant: false,
    organizer: orgRecord,
    client: clientRecord,
  };
}

async function requireOwnerCaller(): Promise<ResolvedCaller> {
  const caller = await resolveVerifiedCaller();
  if (caller.role !== 'owner') {
    throw makeHttpLikeError('Owner or Co-Owner permission required.');
  }
  return caller;
}

async function requireApprovedOrganizerCaller(): Promise<{
  caller: ResolvedCaller;
  organizer: TripOrganizer;
}> {
  const caller = await resolveVerifiedCaller('organizer');
  const org = caller.organizer ?? (await fetchOrganizerByEmailInFirestore(caller.email));
  if (!org) {
    throw makeHttpLikeError('Trip Organiser profile not found.', 'ORGANIZER_REMOVED');
  }
  if (org.status === 'kicked') {
    throw makeHttpLikeError(
      org.kickedReason || 'Your Trip Organiser account was suspended by the Owner.',
      'ORGANIZER_KICKED'
    );
  }
  if (org.status !== 'approved') {
    throw makeHttpLikeError('Your Trip Organiser application is still awaiting Owner approval.');
  }
  return { caller, organizer: org };
}

function buildTravelerFromResolved(
  caller: ResolvedCaller,
  coOwners: CoOwnerProfile[]
): TravelerProfile {
  if (caller.role === 'owner') {
    const matchedCo = coOwners.find((c) => c.email.toLowerCase() === caller.email);
    return {
      name: matchedCo?.name || caller.displayName || 'SIK Safaris Owner',
      email: caller.email,
      phone: matchedCo?.phone || '0730126123',
      whatsapp: matchedCo?.whatsapp,
      avatarUrl: matchedCo?.avatarUrl || caller.photoURL || undefined,
      role: 'owner',
      isCoOwner: !caller.isBootstrapped,
      signedInAt: new Date().toISOString(),
    };
  }
  if (caller.role === 'organizer' && caller.organizer) {
    return {
      name: caller.organizer.contactPerson || caller.organizer.businessName,
      email: caller.organizer.email,
      phone: caller.organizer.phone,
      whatsapp: caller.organizer.whatsapp,
      avatarUrl: caller.organizer.avatarUrl || caller.organizer.logoUrl || caller.photoURL || undefined,
      role: 'organizer',
      organizerId: caller.organizer.id,
      signedInAt: new Date().toISOString(),
    };
  }
  const c = caller.client;
  return {
    name: c?.name || caller.displayName,
    email: caller.email,
    phone: c?.phone,
    whatsapp: c?.whatsapp,
    avatarUrl: c?.avatarUrl || caller.photoURL || undefined,
    role: 'client',
    invitedByOrganizerId: c?.invitedByOrganizerId,
    invitedByOrganizerName: c?.invitedByOrganizerName,
    inviteCodeUsed: c?.inviteCodeUsed,
    signedInAt: new Date().toISOString(),
  };
}

async function applyPendingPostVerificationDrafts(
  base: { uid: string; email: string; displayName: string; photoURL: string },
  portal: 'traveler' | 'organizer' | undefined
): Promise<void> {
  const orgDraftKey = `${PENDING_ORG_PREFIX}${base.email}`;
  const orgDraft = loadLocalDraft<PendingOrganizerDraft>(orgDraftKey);
  if (orgDraft && portal === 'organizer') {
    const existingOrg = await fetchOrganizerByEmailInFirestore(base.email);
    if (!existingOrg) {
      const now = new Date().toISOString();
      const newOrg: TripOrganizer = {
        id: createId('org'),
        businessName: orgDraft.businessName,
        contactPerson: orgDraft.contactPerson,
        email: base.email,
        phone: orgDraft.phone,
        whatsapp: orgDraft.whatsapp,
        country: orgDraft.country || 'Uganda',
        location: orgDraft.location,
        notes: orgDraft.notes,
        initials: getOrganizerInitials(orgDraft.businessName),
        status: 'pending',
        commissionRatePct: 10,
        commissionCollectedUsd: 0,
        hasUnreadViolation: false,
        policiesAcceptedAt: orgDraft.policiesAcceptedAt,
        createdAt: now,
        updatedAt: now,
      };
      await syncOrganizerToFirestore(newOrg, base.uid);
      await syncInquiryToFirestore(
        {
          id: createId('inq'),
          name: newOrg.contactPerson,
          email: newOrg.email,
          phone: newOrg.phone,
          whatsapp: newOrg.whatsapp,
          inquiryType: 'Organizer Application',
          destination: `${newOrg.businessName} (${newOrg.location})`,
          travelMonth: 'Pending Approval',
          groupSize: 1,
          message: `New Trip Organiser application from ${newOrg.businessName}. Contact: ${newOrg.contactPerson} (${newOrg.phone}).`,
          submittedAt: now,
          read: false,
        },
        base.uid
      ).catch(() => {});
    }
    clearLocalDraft(orgDraftKey);
    await signOutFirebaseAuth();
    throw makeHttpLikeError(
      'Thank you! Your email is verified and your Trip Organiser application has been submitted for Owner approval.'
    );
  }

  const profileDraftKey = `${PENDING_SIGNUP_PREFIX}${base.email}`;
  const profileDraft = loadLocalDraft<PendingProfileDraft>(profileDraftKey);
  if (profileDraft) {
    const existingClient = await fetchClientByUidOrEmailInFirestore(base.uid, base.email);
    if (!existingClient) {
      const now = new Date().toISOString();
      let invitedOrgId: string | undefined;
      let invitedOrgName: string | undefined;
      let cleanInviteCode: string | undefined;
      if (profileDraft.inviteCode) {
        const inv = await lookupPublicInviteInFirestore(profileDraft.inviteCode);
        if (inv) {
          invitedOrgId = inv.organizerId;
          invitedOrgName = inv.businessName;
          cleanInviteCode = inv.code;
        }
      }
      const newClient: RegisteredAccount = {
        id: toFirestoreDocId(`acc_${base.email}`),
        name: profileDraft.name || base.displayName,
        email: base.email,
        phone: profileDraft.phone || undefined,
        whatsapp: profileDraft.whatsapp || undefined,
        password: '',
        avatarUrl: base.photoURL || undefined,
        invitedByOrganizerId: invitedOrgId,
        invitedByOrganizerName: invitedOrgName,
        inviteCodeUsed: cleanInviteCode,
        isLocked: false,
        failedLoginAttempts: 0,
        emailVerifiedAt: now,
        policiesAcceptedAt: profileDraft.policiesAcceptedAt || now,
        createdAt: now,
        lastSignedInAt: now,
      };
      await syncClientProfileToFirestore(newClient, base.uid);
      if (invitedOrgId && cleanInviteCode) {
        await syncOrganizerInviteToFirestore(invitedOrgId, newClient).catch(() => {});
      }
    }
    clearLocalDraft(profileDraftKey);
  }
}

async function finishFirebaseAuthFlow(options: {
  acceptedPolicies: boolean;
  phone?: string;
  whatsapp?: string;
  portal?: 'traveler' | 'organizer';
  inviteCode?: string;
  displayName?: string;
  isSocialSignIn?: boolean;
}): Promise<AuthResponse> {
  const base = requireVerifiedCurrentUser();

  // Handle pending email-verified registration drafts first
  await applyPendingPostVerificationDrafts(base, options.portal);

  const caller = await resolveVerifiedCaller(options.portal);

  if (caller.role === 'owner') {
    const ownerSnap = await fetchOwnerSnapshotFromFirestore();
    const now = new Date().toISOString();
    const coOwners: CoOwnerProfile[] = ownerSnap.coOwners.map((c) => ({
      ...c,
      isCurrentUser: c.email.toLowerCase() === base.email,
    }));

    // Ensure primary bootstrapped owners exist cleanly in coOwners directory & admin grants
    if (caller.isBootstrapped) {
      for (const co of coOwners) {
        const knownUid = ownerSnap.coOwnerUids?.[co.email.toLowerCase()];
        if (!co.isPrimary && knownUid) {
          void grantAdminRoleInFirestore(knownUid, co.email).catch(() => {});
        }
      }
      const existingSelf = coOwners.find((c) => c.email.toLowerCase() === base.email);
      if (!existingSelf) {
        const primaryCo: CoOwnerProfile = {
          email: base.email,
          name: base.displayName || 'SIK Safaris Owner',
          phone: '0730126123',
          avatarUrl: base.photoURL || undefined,
          isPrimary: true,
          hasPasswordSet: true,
          policiesAcceptedAt: now,
          isCurrentUser: true,
        };
        await syncCoOwnerProfileToFirestore(primaryCo, base.email).catch(() => {});
        coOwners.unshift(primaryCo);
      }
    } else if (caller.coOwner) {
      await syncCoOwnerProfileToFirestore(
        {
          ...caller.coOwner,
          hasPasswordSet: true,
          policiesAcceptedAt: caller.coOwner.policiesAcceptedAt || now,
          isCurrentUser: true,
        },
        base.email
      ).catch(() => {});
    }

    const traveler = buildTravelerFromResolved(caller, coOwners);
    return {
      token: base.uid,
      role: 'owner',
      traveler,
      coOwners,
    };
  }

  if (options.portal === 'organizer') {
    const org = caller.organizer ?? (await fetchOrganizerByEmailInFirestore(base.email));
    if (!org) {
      await signOutFirebaseAuth();
      throw makeHttpLikeError(
        'No Trip Organiser account was found for this email. Switch to Apply / Register to submit an application.'
      );
    }
    if (org.status === 'kicked') {
      await signOutFirebaseAuth();
      throw makeHttpLikeError(
        org.kickedReason || 'Your Trip Organiser access has been suspended by SIK Safaris Owner.',
        'ORGANIZER_KICKED'
      );
    }
    if (org.status === 'pending') {
      await signOutFirebaseAuth();
      throw makeHttpLikeError(
        'Your Trip Organiser application is still pending Owner approval. Please check back once approved.'
      );
    }

    const now = new Date().toISOString();
    const updatedOrg: TripOrganizer = {
      ...org,
      lastSignedInAt: now,
      policiesAcceptedAt: org.policiesAcceptedAt || (options.acceptedPolicies ? now : undefined),
    };
    await syncOrganizerToFirestore(updatedOrg, base.uid).catch(() => {});
    const traveler = buildTravelerFromResolved({ ...caller, role: 'organizer', organizer: updatedOrg }, []);
    return {
      token: base.uid,
      role: 'organizer',
      traveler,
      organizer: updatedOrg,
    };
  }

  if (caller.role === 'organizer' && caller.organizer) {
    const now = new Date().toISOString();
    const updatedOrg: TripOrganizer = { ...caller.organizer, lastSignedInAt: now };
    await syncOrganizerToFirestore(updatedOrg, base.uid).catch(() => {});
    const traveler = buildTravelerFromResolved(caller, []);
    return {
      token: base.uid,
      role: 'organizer',
      traveler,
      organizer: updatedOrg,
    };
  }

  // Traveler Client Flow
  let account = caller.client;
  if (account?.isLocked) {
    await signOutFirebaseAuth();
    throw makeHttpLikeError(
      account.lockedReason ||
        'Your account is temporarily locked. Please contact SIK Safaris Owner to unlock access.'
    );
  }

  const now = new Date().toISOString();
  if (!account) {
    if (options.isSocialSignIn && !options.acceptedPolicies) {
      await signOutFirebaseAuth();
      throw makeHttpLikeError(
        'Please accept both the Terms & Conditions and Privacy Policy to finish creating your account.',
        'POLICIES_REQUIRED'
      );
    }
    if (!options.acceptedPolicies) {
      await signOutFirebaseAuth();
      throw makeHttpLikeError(
        'Please accept both the Terms & Conditions and Privacy Policy to continue.',
        'POLICIES_REQUIRED'
      );
    }

    let invitedOrgId: string | undefined;
    let invitedOrgName: string | undefined;
    let cleanInviteCode: string | undefined;
    if (options.inviteCode) {
      const inv = await lookupPublicInviteInFirestore(options.inviteCode);
      if (inv) {
        invitedOrgId = inv.organizerId;
        invitedOrgName = inv.businessName;
        cleanInviteCode = inv.code;
      }
    }

    account = {
      id: toFirestoreDocId(`acc_${base.email}`),
      name: options.displayName?.trim() || base.displayName,
      email: base.email,
      phone: options.phone?.trim() || undefined,
      whatsapp: options.whatsapp?.trim() || undefined,
      password: '',
      avatarUrl: base.photoURL || undefined,
      invitedByOrganizerId: invitedOrgId,
      invitedByOrganizerName: invitedOrgName,
      inviteCodeUsed: cleanInviteCode,
      isLocked: false,
      failedLoginAttempts: 0,
      emailVerifiedAt: now,
      policiesAcceptedAt: now,
      createdAt: now,
      lastSignedInAt: now,
    };
    await syncClientProfileToFirestore(account, base.uid);
    if (invitedOrgId && cleanInviteCode) {
      await syncOrganizerInviteToFirestore(invitedOrgId, account).catch(() => {});
    }
  } else {
    if (!account.policiesAcceptedAt && !options.acceptedPolicies) {
      await signOutFirebaseAuth();
      throw makeHttpLikeError(
        'Please accept both the Terms & Conditions and Privacy Policy to continue.',
        'POLICIES_REQUIRED'
      );
    }

    let nextInviteId = account.invitedByOrganizerId;
    let nextInviteName = account.invitedByOrganizerName;
    let nextInviteCode = account.inviteCodeUsed;
    if (options.inviteCode && !nextInviteCode) {
      const inv = await lookupPublicInviteInFirestore(options.inviteCode);
      if (inv) {
        nextInviteId = inv.organizerId;
        nextInviteName = inv.businessName;
        nextInviteCode = inv.code;
      }
    }

    account = {
      ...account,
      name: account.name || options.displayName?.trim() || base.displayName,
      phone: options.phone?.trim() || account.phone,
      whatsapp: options.whatsapp?.trim() || account.whatsapp,
      avatarUrl: account.avatarUrl || base.photoURL || undefined,
      invitedByOrganizerId: nextInviteId,
      invitedByOrganizerName: nextInviteName,
      inviteCodeUsed: nextInviteCode,
      emailVerifiedAt: account.emailVerifiedAt || now,
      policiesAcceptedAt: account.policiesAcceptedAt || now,
      lastSignedInAt: now,
    };
    await syncClientProfileToFirestore(account, base.uid);
    if (nextInviteId && nextInviteCode) {
      await syncOrganizerInviteToFirestore(nextInviteId, account).catch(() => {});
    }
  }

  const traveler = buildTravelerFromResolved({ ...caller, role: 'client', client: account }, []);
  return {
    token: base.uid,
    role: 'client',
    traveler,
    account,
  };
}

// --- Bootstrap & Public Catalog ---

export async function bootstrapApp(_token?: string | null): Promise<BootstrapResponse> {
  const pub = await fetchPublicCatalogFromFirestore().catch(() => null);
  const deletedPkgIds = new Set(pub?.catalogMeta?.deletedPackageIds ?? []);
  const deletedEventIds = new Set(pub?.catalogMeta?.deletedEventIds ?? []);
  const deletedOfferIds = new Set(pub?.catalogMeta?.deletedOfferIds ?? []);

  const packages = mergePackagesWithDefaults(pub?.packages ?? [], deletedPkgIds);
  const pricingConfig = pub?.pricingConfig ?? DEFAULT_OWNER_PRICING;
  const paymentSettings = pub?.paymentSettings ?? DEFAULT_PAYMENT_SETTINGS;
  const contactDesk = pub?.contactDesk ?? DEFAULT_CONTACT_DESK;
  const ticketDesign = pub?.ticketDesign ?? DEFAULT_TICKET_DESIGN;
  const savedTicketDesigns = pub?.savedTicketDesigns ?? [];
  const rawEvents = (pub?.incomingEvents ?? []).filter((e) => !deletedEventIds.has(e.id));
  const rawOffers = (pub?.organizerOffers ?? []).filter((o) => !deletedOfferIds.has(o.id));
  const reviews = pub?.reviews ?? [];

  const fbUser = getFirebaseCurrentUser();
  if (!fbUser || !fbUser.email || !fbUser.emailVerified) {
    const publicEvents = rawEvents.filter(
      (ev) => !ev.organizerId ? ev.approvalStatus !== 'rejected' : ev.approvalStatus === 'approved'
    );
    const announcements = buildOfferAnnouncementsList(
      packages,
      rawOffers,
      deletedOfferIds,
      deletedPkgIds,
      new Set()
    );
    return {
      authenticated: false,
      role: null,
      ownerClaimRequired: false,
      traveler: null,
      organizer: null,
      packages,
      pricingConfig,
      paymentSettings,
      contactDesk,
      ticketDesign,
      savedTicketDesigns,
      incomingEvents: publicEvents,
      offerAnnouncements: announcements,
      reviews,
      catalogMeta: pub?.catalogMeta,
    };
  }

  const caller = await resolveVerifiedCaller().catch(() => null);
  if (!caller) {
    const publicEvents = rawEvents.filter(
      (ev) => !ev.organizerId ? ev.approvalStatus !== 'rejected' : ev.approvalStatus === 'approved'
    );
    return {
      authenticated: false,
      role: null,
      packages,
      pricingConfig,
      paymentSettings,
      contactDesk,
      ticketDesign,
      savedTicketDesigns,
      incomingEvents: publicEvents,
      offerAnnouncements: buildOfferAnnouncementsList(packages, rawOffers, deletedOfferIds, deletedPkgIds, new Set()),
      reviews,
      catalogMeta: pub?.catalogMeta,
    };
  }

  if (caller.role === 'owner') {
    const ownerSnap = await fetchOwnerSnapshotFromFirestore();
    const kickedOrgIds = new Set(
      ownerSnap.organizers.filter((o) => o.status === 'kicked').map((o) => o.id)
    );
    const ownerPkgs = mergePackagesWithDefaults(
      ownerSnap.packages,
      new Set(ownerSnap.catalogMeta?.deletedPackageIds ?? [])
    );
    const ownerEvents = ownerSnap.incomingEvents.filter(
      (e) => !deletedEventIds.has(e.id) && !(e.organizerId && kickedOrgIds.has(e.organizerId))
    );
    const enrichedEvents = await Promise.all(
      ownerEvents.map(async (ev) => {
        const likesInfo = await fetchEventLikesInfoInFirestore(ev.id, caller.uid, true).catch(() => ({
          likedByMe: false,
          likes: [],
        }));
        return { ...ev, likedByMe: likesInfo.likedByMe, likes: likesInfo.likes };
      })
    );
    const coOwners = ownerSnap.coOwners.map((c) => ({
      ...c,
      isCurrentUser: c.email.toLowerCase() === caller.email,
    }));
    const traveler = buildTravelerFromResolved(caller, coOwners);

    return {
      authenticated: true,
      role: 'owner',
      traveler,
      organizer: null,
      packages: ownerPkgs,
      pricingConfig: ownerSnap.pricingConfig ?? pricingConfig,
      paymentSettings: ownerSnap.paymentSettings ?? paymentSettings,
      contactDesk: ownerSnap.contactDesk ?? contactDesk,
      ticketDesign: ownerSnap.ticketDesign ?? ticketDesign,
      savedTicketDesigns: ownerSnap.savedTicketDesigns ?? savedTicketDesigns,
      accounts: ownerSnap.accounts,
      bookings: ownerSnap.bookings,
      inquiries: ownerSnap.inquiries,
      chatMessages: ownerSnap.chatMessages,
      tickets: ownerSnap.tickets,
      scannerDevices: ownerSnap.scannerDevices,
      incomingEvents: enrichedEvents,
      organizerOffers: ownerSnap.organizerOffers,
      offerAnnouncements: buildOfferAnnouncementsList(
        ownerPkgs,
        ownerSnap.organizerOffers,
        deletedOfferIds,
        deletedPkgIds,
        kickedOrgIds
      ),
      reviews: ownerSnap.reviews,
      organizers: ownerSnap.organizers,
      coOwners,
      partners: ownerSnap.partners,
      payments: ownerSnap.payments,
      catalogMeta: ownerSnap.catalogMeta,
    };
  }

  if (caller.role === 'organizer' && caller.organizer) {
    const orgSnap = await fetchOrganizerSnapshotFromFirestore(caller.organizer);
    const publicEvents = rawEvents.filter(
      (ev) => !ev.organizerId ? ev.approvalStatus !== 'rejected' : ev.approvalStatus === 'approved'
    );
    const enrichedEvents = await Promise.all(
      publicEvents.map(async (ev) => {
        const likesInfo = await fetchEventLikesInfoInFirestore(ev.id, caller.uid, false).catch(() => ({
          likedByMe: false,
          likes: [],
        }));
        return { ...ev, likedByMe: likesInfo.likedByMe };
      })
    );
    const myOffersMap = new Map<string, OrganizerTripOffer>();
    for (const o of orgSnap.offers) myOffersMap.set(o.id, o);
    for (const o of rawOffers) {
      if (!myOffersMap.has(o.id) && (!o.organizerId || o.approvalStatus === 'approved')) {
        myOffersMap.set(o.id, o);
      }
    }
    const mergedOffers = Array.from(myOffersMap.values());
    return {
      authenticated: true,
      role: 'organizer',
      traveler: buildTravelerFromResolved(caller, []),
      organizer: orgSnap.organizer,
      packages,
      pricingConfig,
      paymentSettings,
      contactDesk,
      ticketDesign: caller.organizer.ticketDesign ?? ticketDesign,
      incomingEvents: enrichedEvents,
      organizerOffers: mergedOffers,
      offerAnnouncements: buildOfferAnnouncementsList(packages, mergedOffers, deletedOfferIds, deletedPkgIds, new Set()),
      bookings: orgSnap.bookings,
      tickets: orgSnap.tickets,
      invitedClients: orgSnap.invitedClients,
      chatMessages: orgSnap.chatMessages,
      reviews,
      payments: orgSnap.payments,
      catalogMeta: pub?.catalogMeta,
    };
  }

  // Client Role
  const clientSnap = await fetchClientSnapshotFromFirestore(caller.uid, caller.email);
  const publicEvents = rawEvents.filter(
    (ev) => !ev.organizerId ? ev.approvalStatus !== 'rejected' : ev.approvalStatus === 'approved'
  );
  const enrichedEvents = await Promise.all(
    publicEvents.map(async (ev) => {
      const likesInfo = await fetchEventLikesInfoInFirestore(ev.id, caller.uid, false).catch(() => ({
        likedByMe: false,
        likes: [],
      }));
      return { ...ev, likedByMe: likesInfo.likedByMe };
    })
  );
  const clientOffers =
    clientSnap.organizerOffers.length > 0 ? clientSnap.organizerOffers : rawOffers;

  return {
    authenticated: true,
    role: 'client',
    traveler: buildTravelerFromResolved(caller, []),
    organizer: null,
    packages,
    pricingConfig,
    paymentSettings,
    contactDesk,
    ticketDesign,
    incomingEvents: enrichedEvents,
    organizerOffers: clientOffers.filter(
      (o) => !deletedOfferIds.has(o.id) && o.active !== false && (!o.organizerId || o.approvalStatus === 'approved')
    ),
    offerAnnouncements: buildOfferAnnouncementsList(
      packages,
      clientOffers,
      deletedOfferIds,
      deletedPkgIds,
      new Set()
    ),
    bookings: clientSnap.bookings,
    chatMessages: clientSnap.chatMessages,
    tickets: clientSnap.tickets,
    payments: clientSnap.payments,
    reviews,
    catalogMeta: pub?.catalogMeta,
  };
}

export async function searchTripsApi(
  params: {
    q: string;
    scope?: 'all' | 'packages' | 'offers' | 'events';
    type?: 'all' | 'trip' | 'adventure';
  },
  _token?: string | null
): Promise<TripSearchResponse> {
  const res = await searchOrganiserTripsInFirestore(params.q, {
    scope: params.scope,
    type: params.type,
  });
  return {
    query: params.q,
    packages: res.packages,
    offers: res.offers,
    events: res.events,
  };
}

// --- Authentication APIs (Firebase Client SDK + Firestore) ---

export async function signUpApi(payload: {
  name: string;
  email: string;
  phone: string;
  whatsapp?: string;
  password: string;
  acceptedPolicies: boolean;
  keepSignedIn?: boolean;
  inviteCode?: string;
}): Promise<AuthResponse> {
  const cleanEmail = payload.email.trim().toLowerCase();
  const cleanName = payload.name.trim();
  if (!cleanName) throw new Error('Please enter your full name.');
  if (!isValidEmail(cleanEmail)) throw new Error('Please enter a valid email address.');
  if (!payload.acceptedPolicies) {
    throw makeHttpLikeError(
      'Please accept both the Terms & Conditions and Privacy Policy to continue.',
      'POLICIES_REQUIRED'
    );
  }
  if (isOwnerEmail(cleanEmail)) {
    throw new Error(
      'This email belongs to a SIK Safaris Owner account. Click "Continue with Google" in Sign In (then set a password under Profile → Set Account Password), or use "Forgot password?" if you already set a Firebase password.'
    );
  }
  if (!payload.phone || payload.phone.replace(/\D/g, '').length < 7) {
    throw new Error('Please provide a valid contact phone number.');
  }
  if (payload.password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }

  const now = new Date().toISOString();
  saveLocalDraft(`${PENDING_SIGNUP_PREFIX}${cleanEmail}`, {
    name: cleanName,
    email: cleanEmail,
    phone: payload.phone.trim(),
    whatsapp: payload.whatsapp?.trim() || undefined,
    inviteCode: payload.inviteCode?.trim().toUpperCase() || undefined,
    policiesAcceptedAt: now,
  } satisfies PendingProfileDraft);

  await signUpWithEmailPassword(cleanEmail, payload.password, cleanName);
  await signOutFirebaseAuth();

  return {
    token: '',
    role: 'client',
    traveler: {
      name: cleanName,
      email: cleanEmail,
      phone: payload.phone.trim(),
      whatsapp: payload.whatsapp?.trim() || undefined,
      role: 'client',
    },
    verificationRequired: true,
    message:
      'Account created! A verification link has been sent to your email. Click that link, then sign in with your email and password.',
  };
}

export async function signInApi(payload: {
  email: string;
  password: string;
  name?: string;
  phone?: string;
  whatsapp?: string;
  acceptedPolicies: boolean;
  keepSignedIn?: boolean;
  portal?: 'traveler' | 'organizer';
  inviteCode?: string;
}): Promise<AuthResponse> {
  const cleanEmail = payload.email.trim().toLowerCase();
  if (!isValidEmail(cleanEmail)) throw new Error('Please enter a valid email address.');
  if (!payload.password) throw new Error('Please enter your password.');

  const rawLegacyBase = String(
    ((import.meta.env ?? {}) as Record<string, string | undefined>).VITE_LEGACY_SERVER_URL || ''
  )
    .trim()
    .replace(/\/$/, '');

  let fbUser: Awaited<ReturnType<typeof signInWithEmailPassword>>;
  try {
    fbUser = await signInWithEmailPassword(
      cleanEmail,
      payload.password,
      Boolean(payload.keepSignedIn)
    );
  } catch (err) {
    const code =
      err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
    const isCredentialMiss =
      code === 'auth/invalid-credential' ||
      code === 'auth/user-not-found' ||
      code === 'auth/wrong-password';

    if (isCredentialMiss && rawLegacyBase) {
      try {
        const legacyRes = await fetch(`${rawLegacyBase}/api/auth/legacy-verify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: cleanEmail, password: payload.password }),
        });
        const legacyData = (await legacyRes.json().catch(() => null)) as {
          verified?: boolean;
          role?: 'owner' | 'organizer' | 'client';
          name?: string;
          phone?: string;
          whatsapp?: string;
          inviteCodeUsed?: string;
          policiesAcceptedAt?: string;
          error?: string;
        } | null;

        if (legacyRes.ok && legacyData?.verified) {
          const now = new Date().toISOString();
          saveLocalDraft(`${PENDING_SIGNUP_PREFIX}${cleanEmail}`, {
            name: legacyData.name?.trim() || payload.name || cleanEmail.split('@')[0],
            email: cleanEmail,
            phone: legacyData.phone?.trim() || payload.phone?.trim() || undefined,
            whatsapp: legacyData.whatsapp?.trim() || payload.whatsapp?.trim() || undefined,
            inviteCode: legacyData.inviteCodeUsed || payload.inviteCode?.trim().toUpperCase() || undefined,
            policiesAcceptedAt: legacyData.policiesAcceptedAt || now,
          } satisfies PendingProfileDraft);

          await signUpWithEmailPassword(
            cleanEmail,
            payload.password,
            legacyData.name?.trim() || payload.name
          );
          await signOutFirebaseAuth();

          return {
            token: '',
            role: legacyData.role || 'client',
            traveler: {
              name: legacyData.name?.trim() || cleanEmail.split('@')[0],
              email: cleanEmail,
              phone: legacyData.phone,
              whatsapp: legacyData.whatsapp,
              role: legacyData.role || 'client',
            },
            verificationRequired: true,
            message:
              'We matched your existing SIK Safaris account! A quick one-time verification link was sent to your inbox — click it, then sign in with this same password.',
          };
        }

        if (legacyRes.status === 403 && legacyData?.error) {
          throw makeHttpLikeError(legacyData.error, code);
        }
      } catch (migrationErr) {
        if (
          migrationErr instanceof Error &&
          (migrationErr.message.includes('locked') || migrationErr.message.includes('suspended'))
        ) {
          throw migrationErr;
        }
      }
    }

    if (isOwnerEmail(cleanEmail) && isCredentialMiss) {
      throw makeHttpLikeError(
        'Your old server password is not saved in Firebase Authentication. Click "Continue with Google" below to open your Owner dashboard immediately — then add an email password under Profile → Set Account Password, or click "Forgot password?" if you already created one in Firebase.',
        code
      );
    }

    if (isCredentialMiss) {
      throw makeHttpLikeError(
        'Invalid email or password, or your account has not been linked to Firebase login yet. If you signed in on the earlier server, click "Sign up" below with your same email (your existing profile & bookings stay intact once verified), use "Continue with Google", or click "Forgot password?".',
        code
      );
    }

    throw err;
  }

  if (!fbUser.emailVerified) {
    await resendVerificationEmailForCurrentUser().catch(() => {});
    await signOutFirebaseAuth();
    throw new Error(
      'Your email is not verified yet. We sent a verification link to your inbox — please click it and then sign in again.'
    );
  }

  return finishFirebaseAuthFlow({
    acceptedPolicies: payload.acceptedPolicies,
    phone: payload.phone,
    whatsapp: payload.whatsapp,
    portal: payload.portal,
    inviteCode: payload.inviteCode,
    displayName: payload.name || fbUser.displayName || undefined,
  });
}

export async function organizerApplyApi(payload: {
  businessName: string;
  contactPerson: string;
  email: string;
  phone: string;
  whatsapp?: string;
  country?: string;
  location: string;
  notes?: string;
  password: string;
  acceptedPolicies: boolean;
}): Promise<{ ok: boolean; organizer: TripOrganizer; message: string }> {
  const cleanEmail = payload.email.trim().toLowerCase();
  if (!payload.businessName.trim() || !payload.contactPerson.trim()) {
    throw new Error('Please enter your business name and contact person.');
  }
  if (!isValidEmail(cleanEmail)) throw new Error('Please enter a valid email address.');
  if (!payload.phone || payload.phone.replace(/\D/g, '').length < 7) {
    throw new Error('Please enter a valid contact phone number.');
  }
  if (!payload.location.trim()) throw new Error('Please enter your base city or location.');
  if (payload.password.length < 6) throw new Error('Password must be at least 6 characters.');
  if (!payload.acceptedPolicies) {
    throw new Error('Please accept the Terms & Conditions and Privacy Policy.');
  }
  if (isOwnerEmail(cleanEmail)) {
    throw new Error('Owner emails cannot be registered as a Trip Organiser.');
  }

  const now = new Date().toISOString();
  const draft: PendingOrganizerDraft = {
    businessName: payload.businessName.trim(),
    contactPerson: payload.contactPerson.trim(),
    email: cleanEmail,
    phone: payload.phone.trim(),
    whatsapp: payload.whatsapp?.trim() || undefined,
    country: payload.country?.trim() || 'Uganda',
    location: payload.location.trim(),
    notes: payload.notes?.trim() || undefined,
    policiesAcceptedAt: now,
  };
  saveLocalDraft(`${PENDING_ORG_PREFIX}${cleanEmail}`, draft);

  await signUpWithEmailPassword(cleanEmail, payload.password, draft.contactPerson);
  await signOutFirebaseAuth();

  const placeholderOrg: TripOrganizer = {
    id: createId('org'),
    businessName: draft.businessName,
    contactPerson: draft.contactPerson,
    email: cleanEmail,
    phone: draft.phone,
    whatsapp: draft.whatsapp,
    country: draft.country,
    location: draft.location,
    notes: draft.notes,
    initials: getOrganizerInitials(draft.businessName),
    status: 'pending',
    commissionRatePct: 10,
    commissionCollectedUsd: 0,
    hasUnreadViolation: false,
    policiesAcceptedAt: now,
    createdAt: now,
    updatedAt: now,
  };

  return {
    ok: true,
    organizer: placeholderOrg,
    message:
      'Verification link sent to your email! Click the link in your inbox, then sign in once via Trip Organiser Sign In to submit your application for Owner approval.',
  };
}

export async function googleSignInApi(payload: {
  idToken?: string;
  acceptedPolicies: boolean;
  keepSignedIn?: boolean;
  phone?: string;
  whatsapp?: string;
  portal?: 'traveler' | 'organizer';
  inviteCode?: string;
  displayName?: string;
}): Promise<AuthResponse> {
  return finishFirebaseAuthFlow({
    acceptedPolicies: payload.acceptedPolicies,
    phone: payload.phone,
    whatsapp: payload.whatsapp,
    portal: payload.portal,
    inviteCode: payload.inviteCode,
    displayName: payload.displayName,
    isSocialSignIn: true,
  });
}

export async function appleSignInApi(payload: {
  idToken?: string;
  acceptedPolicies: boolean;
  keepSignedIn?: boolean;
  phone?: string;
  whatsapp?: string;
  portal?: 'traveler' | 'organizer';
  inviteCode?: string;
  displayName?: string;
}): Promise<AuthResponse> {
  return finishFirebaseAuthFlow({
    acceptedPolicies: payload.acceptedPolicies,
    phone: payload.phone,
    whatsapp: payload.whatsapp,
    portal: payload.portal,
    inviteCode: payload.inviteCode,
    displayName: payload.displayName,
    isSocialSignIn: true,
  });
}

export async function signOutApi(): Promise<{ ok: boolean }> {
  await signOutFirebaseAuth();
  return { ok: true };
}

export async function updateProfileApi(
  _token: string,
  payload: {
    name: string;
    phone?: string;
    whatsapp?: string;
    avatarUrl?: string;
  }
): Promise<{ traveler: TravelerProfile }> {
  const caller = await resolveVerifiedCaller();
  const cleanName = payload.name.trim();
  if (!cleanName) throw new Error('Full name is required.');

  if (caller.role === 'owner') {
    const existingCo = caller.coOwner ?? {
      email: caller.email,
      name: cleanName,
      phone: payload.phone?.trim() || '0730126123',
      isPrimary: caller.isBootstrapped,
      hasPasswordSet: true,
    };
    const updatedCo: CoOwnerProfile = {
      ...existingCo,
      name: cleanName,
      phone: payload.phone?.trim() || existingCo.phone,
      whatsapp: payload.whatsapp?.trim() || undefined,
      avatarUrl: payload.avatarUrl ?? existingCo.avatarUrl,
      isCurrentUser: true,
    };
    await syncCoOwnerProfileToFirestore(updatedCo, caller.email);
    return {
      traveler: {
        name: updatedCo.name,
        email: updatedCo.email,
        phone: updatedCo.phone,
        whatsapp: updatedCo.whatsapp,
        avatarUrl: updatedCo.avatarUrl,
        role: 'owner',
        isCoOwner: !caller.isBootstrapped,
        signedInAt: new Date().toISOString(),
      },
    };
  }

  if (caller.role === 'organizer' && caller.organizer) {
    const updatedOrg: TripOrganizer = {
      ...caller.organizer,
      contactPerson: cleanName,
      phone: payload.phone?.trim() || caller.organizer.phone,
      whatsapp: payload.whatsapp?.trim() || undefined,
      avatarUrl: payload.avatarUrl ?? caller.organizer.avatarUrl,
      updatedAt: new Date().toISOString(),
    };
    await syncOrganizerToFirestore(updatedOrg, caller.uid);
    return {
      traveler: buildTravelerFromResolved({ ...caller, organizer: updatedOrg }, []),
    };
  }

  const now = new Date().toISOString();
  const nextClient: RegisteredAccount = {
    ...(caller.client ?? {
      id: toFirestoreDocId(`acc_${caller.email}`),
      name: cleanName,
      email: caller.email,
      password: '',
      isLocked: false,
      createdAt: now,
      lastSignedInAt: now,
    }),
    name: cleanName,
    phone: payload.phone?.trim() || undefined,
    whatsapp: payload.whatsapp?.trim() || undefined,
    avatarUrl: payload.avatarUrl ?? caller.client?.avatarUrl,
    lastSignedInAt: now,
  };
  await syncClientProfileToFirestore(nextClient, caller.uid);
  return {
    traveler: buildTravelerFromResolved({ ...caller, client: nextClient }, []),
  };
}

export async function forgotPasswordApi(
  email: string
): Promise<{ ok: boolean; isOwner: boolean; message: string }> {
  const cleanEmail = email.trim().toLowerCase();
  if (!isValidEmail(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  await sendResetPasswordEmail(cleanEmail);
  return {
    ok: true,
    isOwner: isOwnerEmail(cleanEmail),
    message:
      'Password reset email sent! Check your inbox (and spam folder) and follow the link to choose a new password.',
  };
}

export async function resetPasswordApi(_payload: {
  email: string;
  code: string;
  newPassword: string;
  keepSignedIn?: boolean;
}): Promise<AuthResponse> {
  throw new Error(
    '6-digit reset codes require a backend server. Use "Forgot password?" to receive a password reset link in your email inbox.'
  );
}

export async function changePasswordApi(
  _token: string,
  payload: { currentPassword: string; newPassword: string }
): Promise<{ ok: boolean }> {
  await changeFirebaseUserPassword(payload.currentPassword, payload.newPassword);
  return { ok: true };
}

export async function generateClientResetCodeApi(
  _token: string,
  _clientId: string
): Promise<{ clientId: string; resetCode: string; expiresAt: string; account: RegisteredAccount }> {
  throw new Error(
    'Generating 6-digit recovery codes requires a backend server. Use "Send Reset Email" to email the client a password reset link.'
  );
}

export async function unlockClientAccountApi(
  _token: string,
  clientId: string,
  payload?: { newPassword?: string; generateCode?: boolean; sendResetEmail?: boolean }
): Promise<{
  ok: boolean;
  clientId: string;
  mode: 'password_set' | 'code_generated' | 'unlocked';
  resetCode?: string;
  account: RegisteredAccount;
}> {
  await requireOwnerCaller();
  if (payload?.newPassword) {
    throw new Error(
      'Setting another user’s temporary password directly requires a backend server. Unlock their account and use "Send Reset Email" instead.'
    );
  }
  const ownerSnap = await fetchOwnerSnapshotFromFirestore();
  const target = ownerSnap.accounts.find((a) => a.id === clientId);
  if (!target) throw new Error('Client account not found.');

  const updated: RegisteredAccount = {
    ...target,
    isLocked: false,
    lockedAt: undefined,
    lockedReason: undefined,
    failedLoginAttempts: 0,
  };
  await syncClientProfileToFirestore(updated, `local_${toFirestoreDocId(updated.id)}`);

  if (payload?.sendResetEmail && target.email) {
    await sendResetPasswordEmail(target.email).catch(() => {});
  }

  return {
    ok: true,
    clientId,
    mode: 'unlocked',
    account: updated,
  };
}

export async function lockClientAccountApi(
  _token: string,
  clientId: string,
  reason?: string
): Promise<{ ok: boolean; account: RegisteredAccount }> {
  await requireOwnerCaller();
  const ownerSnap = await fetchOwnerSnapshotFromFirestore();
  const target = ownerSnap.accounts.find((a) => a.id === clientId);
  if (!target) throw new Error('Client account not found.');

  const updated: RegisteredAccount = {
    ...target,
    isLocked: true,
    lockedAt: new Date().toISOString(),
    lockedReason: reason?.trim() || 'Locked by SIK Safaris Owner',
  };
  await syncClientProfileToFirestore(updated, `local_${toFirestoreDocId(updated.id)}`);
  return { ok: true, account: updated };
}

export async function deleteClientAccountApi(
  _token: string,
  clientId: string
): Promise<{
  ok: boolean;
  deletedClientId: string;
  deletedEmail: string;
  deletedName: string;
}> {
  await requireOwnerCaller();
  const ownerSnap = await fetchOwnerSnapshotFromFirestore();
  const target = ownerSnap.accounts.find((a) => a.id === clientId);
  await deleteClientFromFirestore(clientId);

  const meta = buildCatalogMetaPayload(ownerSnap.catalogMeta, ownerSnap.coOwners);
  if (!meta.deletedClientIds.includes(clientId)) {
    meta.deletedClientIds = [...meta.deletedClientIds, clientId];
  }
  await saveSiteConfigDocToFirestore('catalogMeta', meta as unknown as Record<string, unknown>);

  return {
    ok: true,
    deletedClientId: clientId,
    deletedEmail: target?.email || '',
    deletedName: target?.name || 'Client',
  };
}

export async function fetchOwnerDataApi(_token: string): Promise<OwnerDataResponse> {
  const caller = await requireOwnerCaller();
  const snap = await fetchOwnerSnapshotFromFirestore();
  const deletedPkgIds = new Set(snap.catalogMeta?.deletedPackageIds ?? []);
  const deletedEventIds = new Set(snap.catalogMeta?.deletedEventIds ?? []);
  const deletedOfferIds = new Set(snap.catalogMeta?.deletedOfferIds ?? []);
  const kickedOrgIds = new Set(
    snap.organizers.filter((o) => o.status === 'kicked').map((o) => o.id)
  );
  const mergedPackages = mergePackagesWithDefaults(snap.packages, deletedPkgIds);

  return {
    accounts: snap.accounts,
    bookings: snap.bookings,
    inquiries: snap.inquiries,
    chatMessages: snap.chatMessages,
    tickets: snap.tickets,
    scannerDevices: snap.scannerDevices,
    ticketDesign: snap.ticketDesign ?? DEFAULT_TICKET_DESIGN,
    savedTicketDesigns: snap.savedTicketDesigns ?? [],
    incomingEvents: snap.incomingEvents.filter((e) => !deletedEventIds.has(e.id)),
    organizerOffers: snap.organizerOffers.filter((o) => !deletedOfferIds.has(o.id)),
    offerAnnouncements: buildOfferAnnouncementsList(
      mergedPackages,
      snap.organizerOffers,
      deletedOfferIds,
      deletedPkgIds,
      kickedOrgIds
    ),
    reviews: snap.reviews,
    organizers: snap.organizers,
    coOwners: snap.coOwners.map((c) => ({
      ...c,
      isCurrentUser: c.email.toLowerCase() === caller.email,
    })),
    partners: snap.partners,
    payments: snap.payments,
    paymentSettings: snap.paymentSettings ?? DEFAULT_PAYMENT_SETTINGS,
    contactDesk: snap.contactDesk ?? DEFAULT_CONTACT_DESK,
    catalogMeta: snap.catalogMeta,
  };
}

// --- Packages & Pricing ---

export async function savePackageApi(
  _token: string,
  pkg: SafariPackage
): Promise<{ package: SafariPackage; notifiedClientsCount?: number }> {
  const caller = await requireOwnerCaller();
  const saved: SafariPackage = {
    ...pkg,
    id: pkg.id || createId('pkg'),
    createdByRole: pkg.createdByRole || 'owner',
    createdAt: pkg.createdAt || new Date().toISOString(),
  };
  await syncPackageToFirestore(saved);

  const pub = await fetchPublicCatalogFromFirestore().catch(() => null);
  const meta = buildCatalogMetaPayload(pub?.catalogMeta);
  meta.deletedPackageIds = meta.deletedPackageIds.filter((id) => id !== saved.id);
  await saveSiteConfigDocToFirestore('catalogMeta', meta as unknown as Record<string, unknown>).catch(() => {});

  // Record in-app announcement inquiry notification cleanly
  const ownerSnap = await fetchOwnerSnapshotFromFirestore().catch(() => null);
  await syncInquiryToFirestore(
    {
      id: createId('inq'),
      name: caller.displayName || 'SIK Safaris Owner',
      email: caller.email,
      inquiryType: 'Trip Announcement',
      destination: `${saved.title} (${saved.region})`,
      travelMonth: saved.bestSeason || 'Available Now',
      groupSize: saved.maxGuests || 1,
      message: `Published "${saved.title}" (${saved.packageType}) starting at $${saved.pricePerPersonUsd}/person.`,
      submittedAt: new Date().toISOString(),
      read: true,
    },
    caller.uid
  ).catch(() => {});

  return {
    package: saved,
    notifiedClientsCount: ownerSnap?.accounts.length ?? 0,
  };
}

export async function deletePackageApi(_token: string, id: string): Promise<{ ok: boolean }> {
  await requireOwnerCaller();
  await deletePackageFromFirestore(id);
  const pub = await fetchPublicCatalogFromFirestore().catch(() => null);
  const meta = buildCatalogMetaPayload(pub?.catalogMeta);
  if (!meta.deletedPackageIds.includes(id)) {
    meta.deletedPackageIds = [...meta.deletedPackageIds, id];
  }
  await saveSiteConfigDocToFirestore('catalogMeta', meta as unknown as Record<string, unknown>);
  return { ok: true };
}

export async function savePricingApi(
  _token: string,
  packages: SafariPackage[],
  pricingConfig: OwnerPricingConfig
): Promise<{ ok: boolean; packages: SafariPackage[]; pricingConfig: OwnerPricingConfig }> {
  await requireOwnerCaller();
  await Promise.all([
    saveSiteConfigDocToFirestore('pricing', pricingConfig as unknown as Record<string, unknown>),
    ...packages.map((p) => syncPackageToFirestore(p)),
  ]);
  return { ok: true, packages, pricingConfig };
}

// --- Bookings ---

export async function createBookingApi(
  _token: string | null,
  booking: TripBooking
): Promise<{ booking: TripBooking; notification: ContactInquiry; checkoutToken?: string }> {
  const base = requireVerifiedCurrentUser();
  const caller = await resolveVerifiedCaller();
  const now = new Date().toISOString();

  let organizerId = booking.organizerId;
  let organizerName = booking.organizerName;
  let organizerEmail = booking.organizerEmail;
  let inviteCodeUsed = booking.inviteCodeUsed || caller.client?.inviteCodeUsed;

  if (organizerId && (!organizerEmail || !organizerName)) {
    const org = await fetchOrganizerByIdInFirestore(organizerId);
    if (org) {
      organizerName = organizerName || org.businessName;
      organizerEmail = organizerEmail || org.email;
    }
  } else if (inviteCodeUsed && !organizerId) {
    const inv = await lookupPublicInviteInFirestore(inviteCodeUsed);
    if (inv) {
      organizerId = inv.organizerId;
      organizerName = inv.businessName;
      inviteCodeUsed = inv.code;
    }
  }

  const savedBooking: TripBooking = {
    ...booking,
    id: booking.id || createId('bk'),
    reference: booking.reference || createBookingReference(),
    travelerEmail: base.email,
    travelerName: booking.travelerName?.trim() || caller.displayName,
    status: booking.status === 'Pending Quote' ? 'Pending Quote' : 'Pending Payment',
    amountPaidUsd: booking.amountPaidUsd ?? 0,
    paymentStatus: booking.paymentStatus ?? 'Unpaid',
    organizerId,
    organizerName,
    organizerEmail,
    inviteCodeUsed,
    createdAt: booking.createdAt || now,
  };

  await syncBookingToFirestore(savedBooking, base.uid);

  const notification: ContactInquiry = {
    id: createId('inq'),
    name: savedBooking.travelerName,
    email: savedBooking.travelerEmail,
    phone: savedBooking.travelerPhone,
    whatsapp: savedBooking.travelerWhatsapp,
    inquiryType: 'Trip Booking',
    destination: `${savedBooking.packageTitle} (${savedBooking.reference})`,
    travelMonth: savedBooking.departureDate || 'Flexible',
    groupSize: savedBooking.guests,
    message:
      savedBooking.specialRequests ||
      `New ${savedBooking.packageType} booking for ${savedBooking.guests} guest(s) — $${savedBooking.totalUsd}.`,
    organizerId: savedBooking.organizerId,
    submittedAt: now,
    read: false,
  };
  await syncInquiryToFirestore(notification, base.uid).catch(() => {});

  return { booking: savedBooking, notification };
}

export async function confirmBookingApi(
  _token: string,
  id: string
): Promise<{ booking: TripBooking }> {
  await requireOwnerCaller();
  const existing = await fetchBookingByIdInFirestore(id);
  if (!existing) throw new Error('Booking not found.');
  const updated: TripBooking = {
    ...existing,
    status: 'Confirmed',
  };
  await updateBookingFieldsInFirestore(id, { status: 'Confirmed' });
  return { booking: updated };
}

export async function cancelBookingApi(
  _token: string,
  id: string
): Promise<{ booking: TripBooking }> {
  const caller = await resolveVerifiedCaller();
  const existing = await fetchBookingByIdInFirestore(id);
  if (!existing) throw new Error('Booking not found.');
  if (caller.role !== 'owner' && existing.travelerEmail.toLowerCase() !== caller.email) {
    throw new Error('You do not have permission to cancel this booking.');
  }
  const updated: TripBooking = {
    ...existing,
    status: 'Cancelled',
  };
  await updateBookingFieldsInFirestore(id, { status: 'Cancelled' });
  return { booking: updated };
}

export async function deleteBookingApi(_token: string, id: string): Promise<{ ok: boolean }> {
  await requireOwnerCaller();
  await deleteBookingFromFirestore(id);
  return { ok: true };
}

// --- Inquiries & Notifications ---

export async function submitInquiryApi(
  _token: string | null,
  inquiry: ContactInquiry
): Promise<{ inquiry: ContactInquiry; quoteBooking: TripBooking | null }> {
  const base = requireVerifiedCurrentUser();
  const now = new Date().toISOString();
  const saved: ContactInquiry = {
    ...inquiry,
    id: inquiry.id || createId('inq'),
    email: base.email,
    submittedAt: inquiry.submittedAt || now,
    read: false,
  };
  await syncInquiryToFirestore(saved, base.uid);
  return { inquiry: saved, quoteBooking: null };
}

export async function markInquiryReadApi(_token: string, id: string): Promise<{ ok: boolean }> {
  await requireOwnerCaller();
  await updateInquiryReadInFirestore(id, true);
  return { ok: true };
}

export async function markAllInquiriesReadApi(_token: string): Promise<{ ok: boolean }> {
  await requireOwnerCaller();
  const ownerSnap = await fetchOwnerSnapshotFromFirestore();
  await Promise.all(
    ownerSnap.inquiries
      .filter((i) => !i.read)
      .map((i) => updateInquiryReadInFirestore(i.id, true))
  );
  return { ok: true };
}

export async function deleteInquiryApi(_token: string, id: string): Promise<{ ok: boolean }> {
  await requireOwnerCaller();
  await deleteInquiryFromFirestore(id);
  return { ok: true };
}

// --- Direct Chat ---

export async function fetchChatMessagesApi(
  _token: string
): Promise<{ chatMessages: DirectChatMessage[] }> {
  const caller = await resolveVerifiedCaller();
  if (caller.role === 'owner') {
    const snap = await fetchOwnerSnapshotFromFirestore();
    return { chatMessages: snap.chatMessages };
  }
  if (caller.role === 'organizer' && caller.organizer) {
    const snap = await fetchOrganizerSnapshotFromFirestore(caller.organizer);
    return { chatMessages: snap.chatMessages };
  }
  const snap = await fetchClientSnapshotFromFirestore(caller.uid, caller.email);
  return { chatMessages: snap.chatMessages };
}

export async function sendChatApi(
  _token: string,
  payload: { clientEmail: string; clientName: string; text: string }
): Promise<{ message: DirectChatMessage }> {
  const caller = await resolveVerifiedCaller();
  const cleanText = payload.text.trim();
  if (!cleanText) throw new Error('Please write a message first.');

  const isOwnerCaller = caller.role === 'owner';
  const targetEmail = isOwnerCaller
    ? payload.clientEmail.trim().toLowerCase()
    : caller.email;
  const senderRole: DirectChatMessage['senderRole'] =
    caller.role === 'owner' ? 'owner' : caller.role === 'organizer' ? 'organizer' : 'client';

  const msg: DirectChatMessage = {
    id: createId('msg'),
    clientEmail: targetEmail,
    clientName: payload.clientName?.trim() || caller.displayName,
    senderRole,
    text: cleanText,
    sentAt: new Date().toISOString(),
    readByOwner: isOwnerCaller,
    readByClient: !isOwnerCaller,
  };

  await syncChatMessageToFirestore(msg, caller.uid);
  return { message: msg };
}

export async function markChatReadApi(
  _token: string,
  clientEmail: string
): Promise<{ ok: boolean }> {
  const caller = await resolveVerifiedCaller();
  const cleanTarget = clientEmail.trim().toLowerCase();
  if (caller.role === 'owner') {
    const snap = await fetchOwnerSnapshotFromFirestore();
    await Promise.all(
      snap.chatMessages
        .filter((m) => m.clientEmail.toLowerCase() === cleanTarget && !m.readByOwner)
        .map((m) => updateChatReadInFirestore(m.id, 'readByOwner'))
    );
    return { ok: true };
  }

  const snap = await fetchClientSnapshotFromFirestore(caller.uid, caller.email);
  await Promise.all(
    snap.chatMessages
      .filter((m) => m.clientEmail.toLowerCase() === caller.email && !m.readByClient)
      .map((m) => updateChatReadInFirestore(m.id, 'readByClient'))
  );
  return { ok: true };
}

// --- Public Pass & Ticket Design ---

export async function fetchPublicTicketPassApi(
  token: string
): Promise<{ pass: PublicTicketPass; design?: TicketDesignConfig }> {
  const [pass, pub] = await Promise.all([
    fetchPublicPassFromFirestore(token),
    fetchPublicCatalogFromFirestore().catch(() => null),
  ]);
  if (!pass) {
    throw new Error('Ticket pass not found or revoked.');
  }
  const savedMatch = pass.designId
    ? pub?.savedTicketDesigns?.find((d) => d.id === pass.designId)?.design
    : undefined;
  return {
    pass: {
      ticketCode: pass.ticketCode,
      qrToken: pass.qrToken,
      packageTitle: pass.packageTitle,
      packageType: pass.packageType,
      country: pass.country,
      departureDate: pass.departureDate,
      holderName: pass.holderName,
      secondaryHolderName: pass.secondaryHolderName,
      guestsCount: pass.guestsCount,
      guestsList: pass.guestsList,
      batchIndex: pass.batchIndex,
      batchTotal: pass.batchTotal,
      paymentStatus: pass.paymentStatus,
      paymentCurrency: pass.paymentCurrency,
      totalAmount: pass.totalAmount,
      amountPaid: pass.amountPaid,
      balanceAmount: pass.balanceAmount,
      ticketTier: pass.ticketTier,
      status: pass.status,
      designId: pass.designId,
      usedAt: pass.usedAt,
      bookingReference: pass.bookingReference,
      organizerName: pass.organizerName,
      organizerInitials: pass.organizerInitials,
      organizerPhone: pass.organizerPhone,
      organizerEmail: pass.organizerEmail,
      organizerLogoUrl: pass.organizerLogoUrl,
    },
    design: savedMatch ?? pub?.ticketDesign ?? DEFAULT_TICKET_DESIGN,
  };
}

export async function saveTicketDesignApi(
  _token: string,
  design: TicketDesignConfig
): Promise<{ ticketDesign: TicketDesignConfig }> {
  await requireOwnerCaller();
  await saveSiteConfigDocToFirestore('ticketDesign', design as unknown as Record<string, unknown>);
  return { ticketDesign: design };
}

export async function saveSavedTicketDesignApi(
  _token: string,
  payload: { id?: string; name: string; design: TicketDesignConfig }
): Promise<{ savedDesigns: SavedTicketDesign[]; savedDesign: SavedTicketDesign }> {
  await requireOwnerCaller();
  const pub = await fetchPublicCatalogFromFirestore().catch(() => null);
  const existing = pub?.savedTicketDesigns ?? [];
  const now = new Date().toISOString();
  const entry: SavedTicketDesign = {
    id: payload.id || createId('tdes'),
    name: payload.name.trim() || 'Custom Design',
    design: payload.design,
    updatedAt: now,
  };
  const next = existing.some((d) => d.id === entry.id)
    ? existing.map((d) => (d.id === entry.id ? entry : d))
    : [entry, ...existing];
  await saveSiteConfigDocToFirestore('savedTicketDesigns', { items: next });
  return { savedDesigns: next, savedDesign: entry };
}

export async function deleteSavedTicketDesignApi(
  _token: string,
  id: string
): Promise<{ savedDesigns: SavedTicketDesign[] }> {
  await requireOwnerCaller();
  const pub = await fetchPublicCatalogFromFirestore().catch(() => null);
  const next = (pub?.savedTicketDesigns ?? []).filter((d) => d.id !== id);
  await saveSiteConfigDocToFirestore('savedTicketDesigns', { items: next });
  return { savedDesigns: next };
}

// --- Owner & Organiser Ticket Generation + Direct Firestore QR Verification ---

function buildGeneratedTicketBatch(
  payload: {
    bookingId?: string;
    bookingReference?: string;
    packageId?: string;
    packageTitle?: string;
    packageType?: 'adventure' | 'trip';
    country?: string;
    departureDate: string;
    holderName: string;
    secondaryHolderName?: string;
    holderEmail?: string;
    holderPhone?: string;
    holderWhatsapp?: string;
    guestsCount?: number;
    guestsList?: TicketGuestEntry[];
    quantity?: number;
    guestNames?: string[];
    paymentStatus?: 'Paid' | 'Partial' | 'Pending';
    paymentCurrency?: CurrencyCode;
    totalAmount?: number;
    amountPaid?: number;
    balanceAmount?: number;
    ticketTier?: TicketTier;
    designId?: string;
    notes?: string;
  },
  orgMeta?: {
    organizerId: string;
    organizerName: string;
    organizerEmail: string;
    organizerPhone?: string;
    organizerInitials: string;
    organizerLogoUrl?: string;
  }
): { tickets: SafariTicket[]; batchId?: string } {
  const qty = Math.max(1, Math.min(50, payload.quantity ?? 1));
  const batchId = qty > 1 ? createId('batch') : undefined;
  const now = new Date().toISOString();
  const tickets: SafariTicket[] = [];
  const prefix = orgMeta?.organizerInitials || 'SIK';

  for (let idx = 0; idx < qty; idx++) {
    const guestOverride = payload.guestNames?.[idx]?.trim();
    const ticket: SafariTicket = {
      id: createId('tkt'),
      ticketCode: createTicketCode(prefix),
      qrToken: createQrToken(),
      bookingId: payload.bookingId,
      bookingReference: payload.bookingReference,
      packageId: payload.packageId || '',
      packageTitle: payload.packageTitle?.trim() || 'SIK Safaris Experience',
      packageType: payload.packageType === 'trip' ? 'trip' : 'adventure',
      country: payload.country || 'Uganda',
      departureDate: payload.departureDate,
      holderName: guestOverride || payload.holderName.trim(),
      secondaryHolderName: payload.secondaryHolderName?.trim() || undefined,
      holderEmail: payload.holderEmail?.trim().toLowerCase() || undefined,
      holderPhone: payload.holderPhone?.trim() || undefined,
      holderWhatsapp: payload.holderWhatsapp?.trim() || undefined,
      guestsCount: Math.max(1, payload.guestsCount ?? 1),
      guestsList: payload.guestsList,
      batchId,
      batchIndex: qty > 1 ? idx + 1 : undefined,
      batchTotal: qty > 1 ? qty : undefined,
      paymentStatus: payload.paymentStatus ?? 'Paid',
      paymentCurrency: payload.paymentCurrency,
      totalAmount: payload.totalAmount,
      amountPaid: payload.amountPaid,
      balanceAmount: payload.balanceAmount,
      ticketTier: payload.ticketTier,
      status: 'approved',
      designId: payload.designId,
      notes: payload.notes?.trim() || undefined,
      organizerId: orgMeta?.organizerId,
      organizerName: orgMeta?.organizerName,
      organizerEmail: orgMeta?.organizerEmail,
      organizerPhone: orgMeta?.organizerPhone,
      organizerInitials: orgMeta?.organizerInitials,
      organizerLogoUrl: orgMeta?.organizerLogoUrl,
      scanHistory: [],
      createdAt: now,
    };
    tickets.push(ticket);
  }
  return { tickets, batchId };
}

export async function generateTicketsApi(
  _token: string,
  payload: {
    bookingId?: string;
    packageId?: string;
    packageTitle?: string;
    packageType?: 'adventure' | 'trip';
    country?: string;
    departureDate: string;
    holderName: string;
    secondaryHolderName?: string;
    holderEmail?: string;
    holderPhone?: string;
    holderWhatsapp?: string;
    guestsCount?: number;
    guestsList?: TicketGuestEntry[];
    quantity?: number;
    guestNames?: string[];
    paymentStatus?: 'Paid' | 'Partial' | 'Pending';
    paymentCurrency?: CurrencyCode;
    totalAmount?: number;
    amountPaid?: number;
    balanceAmount?: number;
    ticketTier?: TicketTier;
    designId?: string;
    notes?: string;
  }
): Promise<{ tickets: SafariTicket[]; batchId?: string }> {
  await requireOwnerCaller();
  let bookingRef: string | undefined;
  if (payload.bookingId) {
    const bk = await fetchBookingByIdInFirestore(payload.bookingId);
    bookingRef = bk?.reference;
  }
  const { tickets, batchId } = buildGeneratedTicketBatch({
    ...payload,
    bookingReference: bookingRef,
  });
  await Promise.all(
    tickets.map(async (t) => {
      await syncTicketToFirestore(t);
      await syncPublicPassToFirestore(t);
    })
  );
  return { tickets, batchId };
}

export async function updateTicketStatusApi(
  _token: string,
  id: string,
  payload: {
    status: TicketStatus;
    paymentStatus?: 'Paid' | 'Partial' | 'Pending';
    paymentCurrency?: CurrencyCode;
    totalAmount?: number;
    amountPaid?: number;
    balanceAmount?: number;
  }
): Promise<{ ticket: SafariTicket }> {
  await requireOwnerCaller();
  const existing = await fetchTicketByIdInFirestore(id);
  if (!existing) throw new Error('Ticket not found.');
  const updated: SafariTicket = {
    ...existing,
    status: payload.status,
    paymentStatus: payload.paymentStatus ?? existing.paymentStatus,
    paymentCurrency: payload.paymentCurrency ?? existing.paymentCurrency,
    totalAmount: payload.totalAmount ?? existing.totalAmount,
    amountPaid: payload.amountPaid ?? existing.amountPaid,
    balanceAmount: payload.balanceAmount ?? existing.balanceAmount,
    usedAt: payload.status === 'used' ? existing.usedAt || new Date().toISOString() : existing.usedAt,
  };
  await syncTicketToFirestore(updated);
  await syncPublicPassToFirestore(updated);
  return { ticket: updated };
}

export async function deleteTicketApi(_token: string, id: string): Promise<{ ok: boolean }> {
  await requireOwnerCaller();
  const existing = await fetchTicketByIdInFirestore(id);
  await deleteTicketFromFirestore(id);
  if (existing?.qrToken) {
    await deletePublicPassFromFirestore(existing.qrToken).catch(() => {});
  }
  return { ok: true };
}

// --- Scanner Devices & QR Verification ---

export async function createScannerDeviceApi(
  _token: string,
  name: string
): Promise<{ device: ScannerDevice; pairingKey: string }> {
  await requireOwnerCaller();
  const cleanName = name.trim() || 'Gate Scanner';
  const deviceCode = `DEV-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const pairingKey = `${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const device: ScannerDevice = {
    id: createId('dev'),
    name: cleanName,
    deviceCode,
    active: true,
    createdAt: new Date().toISOString(),
    scanCount: 0,
  };
  await syncScannerDeviceToFirestore(device);
  return { device, pairingKey };
}

export async function rotateScannerDeviceKeyApi(
  _token: string,
  id: string
): Promise<{ device: ScannerDevice; pairingKey: string }> {
  await requireOwnerCaller();
  const devices = await fetchScannerDevicesFromFirestore();
  const target = devices.find((d) => d.id === id);
  if (!target) throw new Error('Scanner device not found.');
  const pairingKey = `${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  return { device: target, pairingKey };
}

export async function updateScannerDeviceApi(
  _token: string,
  id: string,
  payload: { active?: boolean; name?: string }
): Promise<{ device: ScannerDevice }> {
  await requireOwnerCaller();
  const devices = await fetchScannerDevicesFromFirestore();
  const target = devices.find((d) => d.id === id);
  if (!target) throw new Error('Scanner device not found.');
  const updated: ScannerDevice = {
    ...target,
    active: payload.active ?? target.active,
    name: payload.name?.trim() || target.name,
  };
  await syncScannerDeviceToFirestore(updated);
  return { device: updated };
}

export async function deleteScannerDeviceApi(_token: string, id: string): Promise<{ ok: boolean }> {
  await requireOwnerCaller();
  await deleteScannerDeviceFromFirestore(id);
  return { ok: true };
}

export async function pairScannerDeviceApi(_payload: {
  deviceCode: string;
  pairingKey: string;
}): Promise<{ token: string; device: ScannerDevice }> {
  throw new Error(
    'Unauthenticated external scanner pairing codes require a backend server. Sign in on the gate phone as a Co-Owner or Approved Trip Organiser to scan and check in tickets directly.'
  );
}

export async function verifyScannerSessionApi(_token: string): Promise<{
  authorized: boolean;
  role: 'owner' | 'scanner';
  deviceId: string;
  deviceName: string;
  deviceCode?: string;
}> {
  throw new Error(
    'External paired scanner sessions require a backend server. Sign in on this phone with a Co-Owner or Approved Trip Organiser account.'
  );
}

export async function verifyTicketQrApi(
  _token: string,
  qrPayload: string,
  mode: 'check' | 'redeem' = 'redeem'
): Promise<TicketVerificationResult> {
  const caller = await requireOwnerCaller();
  const scannedAt = new Date().toISOString();
  const ticket = await findTicketForVerificationInFirestore(qrPayload);

  if (!ticket) {
    return {
      outcome: 'not_found',
      message: 'No matching SIK Safaris ticket found for this QR code or Ticket ID.',
      scannedAt,
    };
  }

  if (ticket.status === 'revoked') {
    return {
      outcome: 'revoked',
      message: `Ticket ${ticket.ticketCode} has been revoked and cannot be used for entry.`,
      ticket,
      scannedAt,
    };
  }

  if (ticket.status === 'used') {
    return {
      outcome: 'already_used',
      message: `Already checked in${ticket.usedAt ? ` at ${new Date(ticket.usedAt).toLocaleString()}` : ''}${
        ticket.usedByDeviceName ? ` by ${ticket.usedByDeviceName}` : ''
      }.`,
      ticket,
      scannedAt,
    };
  }

  const deviceLabel = caller.displayName || caller.email;
  const nextScanHistory = [
    {
      at: scannedAt,
      deviceId: caller.uid,
      deviceName: deviceLabel,
      action: mode,
      outcome: 'approved' as const,
      note: mode === 'redeem' ? 'Checked in via Owner Desk' : 'Status inspected',
    },
    ...(ticket.scanHistory ?? []),
  ].slice(0, 40);

  if (mode === 'redeem') {
    const updated: SafariTicket = {
      ...ticket,
      status: 'used',
      usedAt: scannedAt,
      usedByDeviceId: caller.uid,
      usedByDeviceName: deviceLabel,
      scanHistory: nextScanHistory,
    };
    await syncTicketToFirestore(updated);
    await syncPublicPassToFirestore(updated);
    return {
      outcome: 'approved',
      redeemed: true,
      message: `Approved & Checked In — ${updated.holderName} (${updated.guestsCount} guest${
        updated.guestsCount === 1 ? '' : 's'
      }).`,
      ticket: updated,
      scannedAt,
    };
  }

  return {
    outcome: 'approved',
    redeemed: false,
    message: `Valid Active Ticket — Ready for Check-In (${ticket.holderName}).`,
    ticket,
    scannedAt,
  };
}

// --- Incoming Events ---

export async function saveIncomingEventApi(
  _token: string,
  payload: {
    id?: string;
    title: string;
    eventType: PackageType;
    location: string;
    country: string;
    eventDate: string;
    durationLabel: string;
    durationDays?: number;
    priceUsd?: number;
    priceCurrency?: CurrencyCode;
    priceAmount?: number;
    spotsAvailable?: number;
    pickupPoints?: string[];
    imageUrl: string;
    summary: string;
    highlights: string[];
  }
): Promise<{ event: IncomingEvent }> {
  await requireOwnerCaller();
  const now = new Date().toISOString();
  const existingEvents = (await fetchPublicCatalogFromFirestore().catch(() => null))?.incomingEvents ?? [];
  const prev = payload.id ? existingEvents.find((e) => e.id === payload.id) : undefined;

  const ev: IncomingEvent = {
    id: payload.id || createId('ev'),
    title: payload.title.trim(),
    eventType: payload.eventType,
    location: payload.location.trim(),
    country: payload.country.trim() || 'Uganda',
    eventDate: payload.eventDate,
    durationLabel: payload.durationLabel.trim() || '1 Day',
    durationDays: payload.durationDays,
    priceUsd: payload.priceUsd,
    priceCurrency: payload.priceCurrency,
    priceAmount: payload.priceAmount,
    spotsAvailable: payload.spotsAvailable,
    pickupPoints: payload.pickupPoints ?? [],
    imageUrl: payload.imageUrl.trim(),
    summary: payload.summary.trim(),
    highlights: payload.highlights,
    likesCount: prev?.likesCount ?? 0,
    likedByMe: prev?.likedByMe,
    organizerId: prev?.organizerId,
    organiserId: prev?.organiserId,
    organizerName: prev?.organizerName,
    createdByRole: prev?.createdByRole || 'owner',
    approvalStatus: prev?.approvalStatus || 'approved',
    createdAt: prev?.createdAt || now,
    updatedAt: now,
  };
  await syncIncomingEventToFirestore(ev);

  const pub = await fetchPublicCatalogFromFirestore().catch(() => null);
  const meta = buildCatalogMetaPayload(pub?.catalogMeta);
  meta.deletedEventIds = meta.deletedEventIds.filter((id) => id !== ev.id);
  await saveSiteConfigDocToFirestore('catalogMeta', meta as unknown as Record<string, unknown>).catch(() => {});

  return { event: ev };
}

export async function deleteIncomingEventApi(_token: string, id: string): Promise<{ ok: boolean }> {
  await requireOwnerCaller();
  await deleteIncomingEventFromFirestore(id);
  const pub = await fetchPublicCatalogFromFirestore().catch(() => null);
  const meta = buildCatalogMetaPayload(pub?.catalogMeta);
  if (!meta.deletedEventIds.includes(id)) {
    meta.deletedEventIds = [...meta.deletedEventIds, id];
  }
  await saveSiteConfigDocToFirestore('catalogMeta', meta as unknown as Record<string, unknown>);
  return { ok: true };
}

export async function authorizeIncomingEventApi(
  _token: string,
  id: string,
  decision: 'approved' | 'rejected'
): Promise<{ event: IncomingEvent }> {
  await requireOwnerCaller();
  const pub = await fetchPublicCatalogFromFirestore();
  const target = pub.incomingEvents.find((e) => e.id === id);
  if (!target) throw new Error('Event not found.');
  const updated: IncomingEvent = {
    ...target,
    approvalStatus: decision,
    updatedAt: new Date().toISOString(),
  };
  await syncIncomingEventToFirestore(updated);
  return { event: updated };
}

export async function toggleEventLikeApi(
  _token: string,
  eventId: string
): Promise<{ liked: boolean; event: IncomingEvent }> {
  const caller = await resolveVerifiedCaller();
  const pub = await fetchPublicCatalogFromFirestore();
  const target = pub.incomingEvents.find((e) => e.id === eventId);
  if (!target) throw new Error('Event not found.');

  const likesInfo = await fetchEventLikesInfoInFirestore(eventId, caller.uid, false);
  const nextLiked = !likesInfo.likedByMe;
  const nextCount = Math.max(0, (target.likesCount || 0) + (nextLiked ? 1 : -1));

  await syncEventLikeToFirestore(eventId, nextLiked, {
    email: caller.email,
    name: caller.client?.name || caller.displayName,
    phone: caller.client?.phone,
    whatsapp: caller.client?.whatsapp,
    avatarUrl: caller.client?.avatarUrl || caller.photoURL || undefined,
  });
  await updateEventLikesCountInFirestore(eventId, nextCount);

  return {
    liked: nextLiked,
    event: {
      ...target,
      likesCount: nextCount,
      likedByMe: nextLiked,
    },
  };
}

// --- Business Partners ---

export async function savePartnerApi(
  _token: string,
  payload: {
    id?: string;
    businessName: string;
    category: PartnerCategory;
    contactPerson: string;
    email?: string;
    phone: string;
    whatsapp?: string;
    country: string;
    location: string;
    status: PartnerStatus;
    commissionRatePct: number;
    referralsCount?: number;
    totalRevenueUsd?: number;
    paidOutUsd?: number;
    onboardedDate: string;
    nextFollowUpDate?: string;
    managedByEmail?: string;
    notes?: string;
  }
): Promise<{ partner: BusinessPartner }> {
  const caller = await requireOwnerCaller();
  const ownerSnap = await fetchOwnerSnapshotFromFirestore();
  const prev = payload.id ? ownerSnap.partners.find((p) => p.id === payload.id) : undefined;
  const now = new Date().toISOString();

  const partner: BusinessPartner = {
    id: payload.id || createId('ptr'),
    businessName: payload.businessName.trim(),
    category: payload.category,
    contactPerson: payload.contactPerson.trim(),
    email: payload.email?.trim().toLowerCase() || undefined,
    phone: payload.phone.trim(),
    whatsapp: payload.whatsapp?.trim() || undefined,
    country: payload.country.trim() || 'Uganda',
    location: payload.location.trim(),
    status: payload.status,
    commissionRatePct: payload.commissionRatePct,
    referralsCount: payload.referralsCount ?? prev?.referralsCount ?? 0,
    totalRevenueUsd: payload.totalRevenueUsd ?? prev?.totalRevenueUsd ?? 0,
    paidOutUsd: payload.paidOutUsd ?? prev?.paidOutUsd ?? 0,
    onboardedDate: payload.onboardedDate,
    nextFollowUpDate: payload.nextFollowUpDate,
    managedByEmail: payload.managedByEmail || caller.email,
    notes: payload.notes,
    transactions: prev?.transactions ?? [],
    createdAt: prev?.createdAt || now,
    updatedAt: now,
  };
  await syncPartnerToFirestore(partner);
  return { partner };
}

export async function deletePartnerApi(_token: string, id: string): Promise<{ ok: boolean }> {
  await requireOwnerCaller();
  await deletePartnerFromFirestore(id);
  return { ok: true };
}

export async function recordPartnerTransactionApi(
  _token: string,
  partnerId: string,
  payload: {
    kind: PartnerTransactionKind;
    description: string;
    amountUsd: number;
    date?: string;
  }
): Promise<{ partner: BusinessPartner }> {
  const caller = await requireOwnerCaller();
  const ownerSnap = await fetchOwnerSnapshotFromFirestore();
  const target = ownerSnap.partners.find((p) => p.id === partnerId);
  if (!target) throw new Error('Partner not found.');

  const tx = {
    id: createId('ptx'),
    kind: payload.kind,
    description: payload.description.trim(),
    amountUsd: Number(payload.amountUsd) || 0,
    date: payload.date || new Date().toISOString().slice(0, 10),
    recordedByEmail: caller.email,
    createdAt: new Date().toISOString(),
  };

  const nextRevenue =
    payload.kind === 'revenue'
      ? target.totalRevenueUsd + tx.amountUsd
      : target.totalRevenueUsd;
  const nextPaid =
    payload.kind === 'payout' ? target.paidOutUsd + tx.amountUsd : target.paidOutUsd;

  const updated: BusinessPartner = {
    ...target,
    totalRevenueUsd: nextRevenue,
    paidOutUsd: nextPaid,
    transactions: [tx, ...target.transactions],
    updatedAt: new Date().toISOString(),
  };
  await syncPartnerToFirestore(updated);
  return { partner: updated };
}

export async function deletePartnerTransactionApi(
  _token: string,
  partnerId: string,
  txId: string
): Promise<{ partner: BusinessPartner }> {
  await requireOwnerCaller();
  const ownerSnap = await fetchOwnerSnapshotFromFirestore();
  const target = ownerSnap.partners.find((p) => p.id === partnerId);
  if (!target) throw new Error('Partner not found.');

  const removing = target.transactions.find((t) => t.id === txId);
  const nextTransactions = target.transactions.filter((t) => t.id !== txId);
  const updated: BusinessPartner = {
    ...target,
    totalRevenueUsd:
      removing?.kind === 'revenue'
        ? Math.max(0, target.totalRevenueUsd - removing.amountUsd)
        : target.totalRevenueUsd,
    paidOutUsd:
      removing?.kind === 'payout'
        ? Math.max(0, target.paidOutUsd - removing.amountUsd)
        : target.paidOutUsd,
    transactions: nextTransactions,
    updatedAt: new Date().toISOString(),
  };
  await syncPartnerToFirestore(updated);
  return { partner: updated };
}

// --- Owner Organiser Offers & Organisers ---

export async function saveOrganizerOfferApi(
  _token: string,
  payload: {
    id?: string;
    organizerName: string;
    organizerLocation?: string;
    organizerPhone?: string;
    organizerWhatsapp?: string;
    organizerEmail?: string;
    partnerId?: string;
    title: string;
    offerType: PackageType;
    destination: string;
    country: string;
    departureDate?: string;
    durationDays: number;
    durationLabel: string;
    pricePerPersonUsd: number;
    priceCurrency?: CurrencyCode;
    priceAmount?: number;
    pickupPoints?: string[];
    spotsAvailable?: number;
    imageUrl: string;
    summary: string;
    highlights: string[];
    active: boolean;
  }
): Promise<{ offer: OrganizerTripOffer }> {
  await requireOwnerCaller();
  const pub = await fetchPublicCatalogFromFirestore().catch(() => null);
  const prev = payload.id ? pub?.organizerOffers.find((o) => o.id === payload.id) : undefined;
  const now = new Date().toISOString();

  const offer: OrganizerTripOffer = {
    id: payload.id || createId('off'),
    organizerId: prev?.organizerId,
    organiserId: prev?.organiserId,
    organizerName: payload.organizerName.trim(),
    organizerLocation: payload.organizerLocation?.trim() || undefined,
    createdByRole: prev?.createdByRole || 'owner',
    partnerId: payload.partnerId,
    title: payload.title.trim(),
    offerType: payload.offerType,
    destination: payload.destination.trim(),
    country: payload.country.trim() || 'Uganda',
    departureDate: payload.departureDate,
    durationDays: Math.max(1, payload.durationDays),
    durationLabel: payload.durationLabel.trim() || '1 Day',
    pricePerPersonUsd: Math.max(0, payload.pricePerPersonUsd),
    priceCurrency: payload.priceCurrency,
    priceAmount: payload.priceAmount,
    pickupPoints: payload.pickupPoints,
    spotsAvailable: payload.spotsAvailable,
    imageUrl: payload.imageUrl.trim(),
    summary: payload.summary.trim(),
    highlights: payload.highlights,
    active: payload.active,
    approvalStatus: prev?.approvalStatus || 'approved',
    createdAt: prev?.createdAt || now,
    updatedAt: now,
  };
  await syncOrganizerOfferToFirestore(offer);
  return { offer };
}

export async function deleteOrganizerOfferApi(_token: string, id: string): Promise<{ ok: boolean }> {
  await requireOwnerCaller();
  await deleteOrganizerOfferFromFirestore(id);
  const pub = await fetchPublicCatalogFromFirestore().catch(() => null);
  const meta = buildCatalogMetaPayload(pub?.catalogMeta);
  if (!meta.deletedOfferIds.includes(id)) {
    meta.deletedOfferIds = [...meta.deletedOfferIds, id];
  }
  await saveSiteConfigDocToFirestore('catalogMeta', meta as unknown as Record<string, unknown>);
  return { ok: true };
}

export async function authorizeOrganizerOfferApi(
  _token: string,
  id: string,
  decision: 'approved' | 'rejected'
): Promise<{ offer: OrganizerTripOffer }> {
  await requireOwnerCaller();
  const pub = await fetchPublicCatalogFromFirestore();
  const target = pub.organizerOffers.find((o) => o.id === id);
  if (!target) throw new Error('Trip Organiser offer not found.');
  const updated: OrganizerTripOffer = {
    ...target,
    approvalStatus: decision,
    active: decision === 'approved',
    updatedAt: new Date().toISOString(),
  };
  await syncOrganizerOfferToFirestore(updated);
  return { offer: updated };
}

export async function saveOwnerOrganizerApi(
  _token: string,
  payload: {
    id?: string;
    businessName: string;
    contactPerson: string;
    email: string;
    phone: string;
    whatsapp?: string;
    country?: string;
    location?: string;
    commissionRatePct?: number;
    status?: OrganizerStatus;
    notes?: string;
    password?: string;
  }
): Promise<{ organizer: TripOrganizer }> {
  const caller = await requireOwnerCaller();
  const ownerSnap = await fetchOwnerSnapshotFromFirestore();
  const cleanEmail = payload.email.trim().toLowerCase();
  const prev =
    (payload.id ? ownerSnap.organizers.find((o) => o.id === payload.id) : undefined) ||
    ownerSnap.organizers.find((o) => o.email.toLowerCase() === cleanEmail);
  const now = new Date().toISOString();

  const status = payload.status ?? prev?.status ?? 'approved';
  const inviteCode =
    prev?.inviteCode ||
    (status === 'approved' ? createInviteCodeSuggestion(payload.businessName) : undefined);

  const org: TripOrganizer = {
    ...(prev ?? {
      id: payload.id || createId('org'),
      commissionCollectedUsd: 0,
      hasUnreadViolation: false,
      createdAt: now,
    }),
    businessName: payload.businessName.trim(),
    contactPerson: payload.contactPerson.trim(),
    email: cleanEmail,
    phone: payload.phone.trim(),
    whatsapp: payload.whatsapp?.trim() || undefined,
    country: payload.country?.trim() || 'Uganda',
    location: payload.location?.trim() || '',
    initials: prev?.initials || getOrganizerInitials(payload.businessName),
    commissionRatePct: payload.commissionRatePct ?? prev?.commissionRatePct ?? 10,
    status,
    inviteCode,
    notes: payload.notes ?? prev?.notes,
    approvedAt: status === 'approved' ? prev?.approvedAt || now : prev?.approvedAt,
    approvedByEmail: status === 'approved' ? prev?.approvedByEmail || caller.email : prev?.approvedByEmail,
    updatedAt: now,
  };

  await syncOrganizerToFirestore(org);
  if (org.status === 'approved' && org.inviteCode) {
    await syncPublicInviteToFirestore(org).catch(() => {});
  }
  return { organizer: org };
}

export async function approveOrganizerApi(
  _token: string,
  id: string,
  payload?: {
    businessName?: string;
    contactPerson?: string;
    phone?: string;
    whatsapp?: string;
    country?: string;
    location?: string;
    commissionRatePct?: number;
    notes?: string;
    password?: string;
  }
): Promise<{ organizer: TripOrganizer }> {
  const caller = await requireOwnerCaller();
  const existing = await fetchOrganizerByIdInFirestore(id);
  if (!existing) throw new Error('Trip Organiser not found.');
  const now = new Date().toISOString();
  const businessName = payload?.businessName?.trim() || existing.businessName;
  const inviteCode = existing.inviteCode || createInviteCodeSuggestion(businessName);

  const updated: TripOrganizer = {
    ...existing,
    businessName,
    contactPerson: payload?.contactPerson?.trim() || existing.contactPerson,
    phone: payload?.phone?.trim() || existing.phone,
    whatsapp: payload?.whatsapp?.trim() ?? existing.whatsapp,
    country: payload?.country?.trim() || existing.country,
    location: payload?.location?.trim() || existing.location,
    commissionRatePct: payload?.commissionRatePct ?? existing.commissionRatePct,
    notes: payload?.notes ?? existing.notes,
    status: 'approved',
    inviteCode,
    kickedReason: undefined,
    kickedAt: undefined,
    approvedAt: existing.approvedAt || now,
    approvedByEmail: caller.email,
    updatedAt: now,
  };
  await syncOrganizerToFirestore(updated);
  await syncPublicInviteToFirestore(updated).catch(() => {});
  return { organizer: updated };
}

export async function kickOrganizerApi(
  _token: string,
  id: string,
  reason?: string
): Promise<{ organizer: TripOrganizer }> {
  await requireOwnerCaller();
  const existing = await fetchOrganizerByIdInFirestore(id);
  if (!existing) throw new Error('Trip Organiser not found.');
  const now = new Date().toISOString();
  const updated: TripOrganizer = {
    ...existing,
    status: 'kicked',
    kickedReason: reason?.trim() || 'Suspended by SIK Safaris Owner.',
    kickedAt: now,
    updatedAt: now,
  };
  await syncOrganizerToFirestore(updated);
  if (existing.inviteCode) {
    await deletePublicInviteFromFirestore(existing.inviteCode).catch(() => {});
  }
  return { organizer: updated };
}

export async function deleteOrganizerApi(
  _token: string,
  id: string
): Promise<{ ok: boolean; removedName: string }> {
  await requireOwnerCaller();
  const existing = await fetchOrganizerByIdInFirestore(id);
  await deleteOrganizerFromFirestore(id);
  if (existing?.inviteCode) {
    await deletePublicInviteFromFirestore(existing.inviteCode).catch(() => {});
  }
  const ownerSnap = await fetchOwnerSnapshotFromFirestore().catch(() => null);
  const meta = buildCatalogMetaPayload(ownerSnap?.catalogMeta, ownerSnap?.coOwners);
  if (!meta.deletedOrganizerIds.includes(id)) {
    meta.deletedOrganizerIds = [...meta.deletedOrganizerIds, id];
  }
  await saveSiteConfigDocToFirestore('catalogMeta', meta as unknown as Record<string, unknown>).catch(() => {});
  return { ok: true, removedName: existing?.businessName || 'Trip Organiser' };
}

// --- Approved Trip Organiser Dashboard Scoped APIs ---

export async function fetchOrganizerDataApi(_token: string): Promise<OrganizerDashboardResponse> {
  const { organizer } = await requireApprovedOrganizerCaller();
  const snap = await fetchOrganizerSnapshotFromFirestore(organizer);
  return {
    organizer: snap.organizer,
    offers: snap.offers,
    incomingEvents: snap.incomingEvents,
    bookings: snap.bookings,
    tickets: snap.tickets,
    invitedClients: snap.invitedClients,
    chatMessages: snap.chatMessages,
    reviews: snap.reviews,
  };
}

export async function saveMyOrganizerOfferApi(
  _token: string,
  payload: {
    id?: string;
    title: string;
    offerType: PackageType;
    destination: string;
    country: string;
    departureDate?: string;
    durationDays: number;
    durationLabel: string;
    pricePerPersonUsd: number;
    priceCurrency?: CurrencyCode;
    priceAmount?: number;
    pickupPoints?: string[];
    spotsAvailable?: number;
    imageUrl: string;
    summary: string;
    highlights: string[];
    active: boolean;
  }
): Promise<{ offer: OrganizerTripOffer }> {
  const { caller, organizer } = await requireApprovedOrganizerCaller();
  const now = new Date().toISOString();
  const snap = await fetchOrganizerSnapshotFromFirestore(organizer);
  const prev = payload.id ? snap.offers.find((o) => o.id === payload.id) : undefined;

  const offer: OrganizerTripOffer = {
    id: payload.id || createId('off'),
    organizerId: organizer.id,
    organiserId: organizer.id,
    organizerName: organizer.businessName,
    organizerLocation: organizer.location,
    createdByRole: 'organiser',
    title: payload.title.trim(),
    offerType: payload.offerType,
    destination: payload.destination.trim(),
    country: payload.country.trim() || organizer.country || 'Uganda',
    departureDate: payload.departureDate,
    durationDays: Math.max(1, payload.durationDays),
    durationLabel: payload.durationLabel.trim() || '1 Day',
    pricePerPersonUsd: Math.max(0, payload.pricePerPersonUsd),
    priceCurrency: payload.priceCurrency,
    priceAmount: payload.priceAmount,
    pickupPoints: payload.pickupPoints,
    spotsAvailable: payload.spotsAvailable,
    imageUrl: payload.imageUrl.trim(),
    summary: payload.summary.trim(),
    highlights: payload.highlights,
    active: false,
    approvalStatus: 'pending',
    createdAt: prev?.createdAt || now,
    updatedAt: now,
  };

  await syncOrganizerOfferToFirestore(offer);
  await syncInquiryToFirestore(
    {
      id: createId('inq'),
      name: organizer.contactPerson,
      email: caller.email,
      phone: organizer.phone,
      inquiryType: 'Organiser Offer Submission',
      destination: `${offer.title} (${offer.destination})`,
      travelMonth: offer.departureDate || 'Upcoming',
      groupSize: offer.spotsAvailable || 10,
      message: `${organizer.businessName} submitted trip "${offer.title}" for Owner approval.`,
      organizerId: organizer.id,
      targetOfferId: offer.id,
      targetTripTitle: offer.title,
      submittedAt: now,
      read: false,
    },
    caller.uid
  ).catch(() => {});

  return { offer };
}

export async function deleteMyOrganizerOfferApi(_token: string, id: string): Promise<{ ok: boolean }> {
  await requireApprovedOrganizerCaller();
  await deleteOrganizerOfferFromFirestore(id);
  return { ok: true };
}

export async function saveMyOrganizerEventApi(
  _token: string,
  payload: {
    id?: string;
    title: string;
    eventType: PackageType;
    location: string;
    country: string;
    eventDate: string;
    durationLabel: string;
    durationDays?: number;
    priceUsd?: number;
    priceCurrency?: CurrencyCode;
    priceAmount?: number;
    spotsAvailable?: number;
    pickupPoints?: string[];
    imageUrl: string;
    summary: string;
    highlights: string[];
  }
): Promise<{ event: IncomingEvent }> {
  const { caller, organizer } = await requireApprovedOrganizerCaller();
  const now = new Date().toISOString();
  const snap = await fetchOrganizerSnapshotFromFirestore(organizer);
  const prev = payload.id ? snap.incomingEvents.find((e) => e.id === payload.id) : undefined;

  const ev: IncomingEvent = {
    id: payload.id || createId('ev'),
    title: payload.title.trim(),
    eventType: payload.eventType,
    location: payload.location.trim(),
    country: payload.country.trim() || organizer.country || 'Uganda',
    eventDate: payload.eventDate,
    durationLabel: payload.durationLabel.trim() || '1 Day',
    durationDays: payload.durationDays,
    priceUsd: payload.priceUsd,
    priceCurrency: payload.priceCurrency,
    priceAmount: payload.priceAmount,
    spotsAvailable: payload.spotsAvailable,
    pickupPoints: payload.pickupPoints ?? [],
    imageUrl: payload.imageUrl.trim(),
    summary: payload.summary.trim(),
    highlights: payload.highlights,
    likesCount: prev?.likesCount ?? 0,
    organizerId: organizer.id,
    organiserId: organizer.id,
    organizerName: organizer.businessName,
    createdByRole: 'organiser',
    approvalStatus: 'pending',
    createdAt: prev?.createdAt || now,
    updatedAt: now,
  };

  await syncIncomingEventToFirestore(ev);
  await syncInquiryToFirestore(
    {
      id: createId('inq'),
      name: organizer.contactPerson,
      email: caller.email,
      phone: organizer.phone,
      inquiryType: 'Organiser Event Submission',
      destination: `${ev.title} (${ev.location})`,
      travelMonth: ev.eventDate || 'Upcoming',
      groupSize: ev.spotsAvailable || 10,
      message: `${organizer.businessName} posted incoming event "${ev.title}" for Owner approval.`,
      organizerId: organizer.id,
      targetTripTitle: ev.title,
      submittedAt: now,
      read: false,
    },
    caller.uid
  ).catch(() => {});

  return { event: ev };
}

export async function deleteMyOrganizerEventApi(_token: string, id: string): Promise<{ ok: boolean }> {
  await requireApprovedOrganizerCaller();
  await deleteIncomingEventFromFirestore(id);
  return { ok: true };
}

export async function confirmMyOrganizerBookingApi(
  _token: string,
  id: string
): Promise<{ booking: TripBooking }> {
  const { organizer } = await requireApprovedOrganizerCaller();
  const existing = await fetchBookingByIdInFirestore(id);
  if (!existing || existing.organizerId !== organizer.id) {
    throw new Error('Booking not found for your organiser desk.');
  }
  const updated: TripBooking = { ...existing, status: 'Confirmed' };
  await updateBookingFieldsInFirestore(id, { status: 'Confirmed' });
  return { booking: updated };
}

export async function generateMyOrganizerTicketsApi(
  _token: string,
  payload: {
    bookingId?: string;
    packageId?: string;
    packageTitle?: string;
    packageType?: 'adventure' | 'trip';
    country?: string;
    departureDate: string;
    holderName: string;
    secondaryHolderName?: string;
    holderEmail?: string;
    holderPhone?: string;
    holderWhatsapp?: string;
    guestsCount?: number;
    guestsList?: TicketGuestEntry[];
    quantity?: number;
    guestNames?: string[];
    paymentStatus?: 'Paid' | 'Partial' | 'Pending';
    paymentCurrency?: CurrencyCode;
    totalAmount?: number;
    amountPaid?: number;
    balanceAmount?: number;
    ticketTier?: TicketTier;
    notes?: string;
  }
): Promise<{ tickets: SafariTicket[]; batchId?: string }> {
  const { organizer } = await requireApprovedOrganizerCaller();
  let bookingRef: string | undefined;
  if (payload.bookingId) {
    const bk = await fetchBookingByIdInFirestore(payload.bookingId);
    bookingRef = bk?.reference;
  }
  const { tickets, batchId } = buildGeneratedTicketBatch(
    {
      ...payload,
      bookingReference: bookingRef,
    },
    {
      organizerId: organizer.id,
      organizerName: organizer.businessName,
      organizerEmail: organizer.email,
      organizerPhone: organizer.phone || organizer.whatsapp,
      organizerInitials: getOrganizerInitials(organizer.businessName, organizer.initials),
      organizerLogoUrl:
        organizer.ticketDesign?.logoUrl ||
        organizer.logoUrl ||
        organizer.dashboardDesign?.logoUrl ||
        organizer.avatarUrl,
    }
  );
  await Promise.all(
    tickets.map(async (t) => {
      await syncTicketToFirestore(t);
      await syncPublicPassToFirestore(t);
    })
  );
  return { tickets, batchId };
}

export async function updateMyOrganizerTicketStatusApi(
  _token: string,
  id: string,
  payload: { status: TicketStatus; paymentStatus?: 'Paid' | 'Partial' | 'Pending' }
): Promise<{ ticket: SafariTicket }> {
  const { organizer } = await requireApprovedOrganizerCaller();
  const existing = await fetchTicketByIdInFirestore(id);
  if (!existing || existing.organizerId !== organizer.id) {
    throw new Error('Ticket not found in your Trip Organiser desk.');
  }
  const updated: SafariTicket = {
    ...existing,
    status: payload.status,
    paymentStatus: payload.paymentStatus ?? existing.paymentStatus,
    usedAt: payload.status === 'used' ? existing.usedAt || new Date().toISOString() : existing.usedAt,
  };
  await syncTicketToFirestore(updated);
  await syncPublicPassToFirestore(updated);
  return { ticket: updated };
}

export async function deleteMyOrganizerTicketApi(_token: string, id: string): Promise<{ ok: boolean }> {
  const { organizer } = await requireApprovedOrganizerCaller();
  const existing = await fetchTicketByIdInFirestore(id);
  if (!existing || existing.organizerId !== organizer.id) {
    throw new Error('Ticket not found in your Trip Organiser desk.');
  }
  await deleteTicketFromFirestore(id);
  if (existing.qrToken) {
    await deletePublicPassFromFirestore(existing.qrToken).catch(() => {});
  }
  return { ok: true };
}

export async function verifyMyOrganizerTicketQrApi(
  _token: string,
  qrPayload: string,
  mode: 'check' | 'redeem' = 'redeem',
  expectedPackageId?: string
): Promise<TicketVerificationResult> {
  const { caller, organizer } = await requireApprovedOrganizerCaller();
  const scannedAt = new Date().toISOString();
  const ticket = await findTicketForVerificationInFirestore(qrPayload, organizer.id);

  if (!ticket) {
    return {
      outcome: 'not_found',
      message: 'No matching ticket issued by your organiser account was found for this QR code.',
      scannedAt,
    };
  }

  if (expectedPackageId && ticket.packageId && ticket.packageId !== expectedPackageId) {
    return {
      outcome: 'wrong_trip',
      message: `This ticket is for "${ticket.packageTitle}", not the selected trip.`,
      ticket,
      scannedAt,
    };
  }

  if (ticket.status === 'revoked') {
    return {
      outcome: 'revoked',
      message: `Ticket ${ticket.ticketCode} has been revoked.`,
      ticket,
      scannedAt,
    };
  }

  if (ticket.status === 'used') {
    return {
      outcome: 'already_used',
      message: `Already checked in${ticket.usedAt ? ` at ${new Date(ticket.usedAt).toLocaleString()}` : ''}.`,
      ticket,
      scannedAt,
    };
  }

  const nextHistory = [
    {
      at: scannedAt,
      deviceId: caller.uid,
      deviceName: organizer.businessName,
      action: mode,
      outcome: 'approved' as const,
      note: mode === 'redeem' ? 'Checked in by Trip Organiser' : 'Checked status',
    },
    ...(ticket.scanHistory ?? []),
  ].slice(0, 40);

  if (mode === 'redeem') {
    const updated: SafariTicket = {
      ...ticket,
      status: 'used',
      usedAt: scannedAt,
      usedByDeviceId: caller.uid,
      usedByDeviceName: organizer.businessName,
      scanHistory: nextHistory,
    };
    await syncTicketToFirestore(updated);
    await syncPublicPassToFirestore(updated);
    return {
      outcome: 'approved',
      redeemed: true,
      message: `Checked In — ${updated.holderName} (${updated.guestsCount} guest${
        updated.guestsCount === 1 ? '' : 's'
      }).`,
      ticket: updated,
      scannedAt,
    };
  }

  return {
    outcome: 'approved',
    redeemed: false,
    message: `Valid Active Ticket — ${ticket.holderName} (${ticket.packageTitle}).`,
    ticket,
    scannedAt,
  };
}

// --- Reviews ---

export async function submitReviewApi(
  _token: string,
  payload: { bookingId: string; rating: number; comment: string }
): Promise<{ review: TripReview }> {
  const caller = await resolveVerifiedCaller();
  const booking = await fetchBookingByIdInFirestore(payload.bookingId);
  if (!booking) throw new Error('Booking not found.');
  if (caller.role !== 'owner' && booking.travelerEmail.toLowerCase() !== caller.email) {
    throw new Error('You can only review your own bookings.');
  }
  const now = new Date().toISOString();
  const review: TripReview = {
    id: createId('rev'),
    tripId: booking.packageId,
    tripTitle: booking.packageTitle,
    bookingId: booking.id,
    organizerId: booking.organizerId,
    organizerName: booking.organizerName,
    travelerName: booking.travelerName || caller.displayName,
    travelerEmail: caller.email,
    rating: Math.min(5, Math.max(1, Math.round(payload.rating))),
    comment: payload.comment.trim(),
    createdAt: now,
    updatedAt: now,
  };
  await syncReviewToFirestore(review, caller.uid);
  return { review };
}

export async function deleteReviewApi(_token: string, reviewId: string): Promise<{ ok: boolean }> {
  await resolveVerifiedCaller();
  await deleteReviewFromFirestore(reviewId);
  return { ok: true };
}

// --- Organiser Rule Violations, Commissions, Branding, Invite Codes ---

export async function reportOrganizerViolationApi(
  _token: string,
  organizerId: string,
  payload: { reason: string; tripTitle?: string }
): Promise<{ ok: boolean }> {
  const caller = await resolveVerifiedCaller();
  const org = await fetchOrganizerByIdInFirestore(organizerId);
  await syncInquiryToFirestore(
    {
      id: createId('inq'),
      name: caller.displayName,
      email: caller.email,
      inquiryType: 'Rule Violation',
      destination: org ? `${org.businessName} (${organizerId})` : organizerId,
      travelMonth: new Date().toISOString().slice(0, 10),
      groupSize: 1,
      message: `${payload.tripTitle ? `[${payload.tripTitle}] ` : ''}${payload.reason.trim()}`,
      organizerId,
      targetTripTitle: payload.tripTitle,
      submittedAt: new Date().toISOString(),
      read: false,
    },
    caller.uid
  );
  return { ok: true };
}

export async function setOrganizerInviteCodeApi(
  _token: string,
  organizerId: string,
  inviteCode?: string
): Promise<{ organizer: TripOrganizer }> {
  await requireOwnerCaller();
  const existing = await fetchOrganizerByIdInFirestore(organizerId);
  if (!existing) throw new Error('Trip Organiser not found.');
  const nextCode =
    inviteCode?.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '') ||
    createInviteCodeSuggestion(existing.businessName);
  if (existing.inviteCode && existing.inviteCode !== nextCode) {
    await deletePublicInviteFromFirestore(existing.inviteCode).catch(() => {});
  }
  const updated: TripOrganizer = {
    ...existing,
    inviteCode: nextCode,
    updatedAt: new Date().toISOString(),
  };
  await syncOrganizerToFirestore(updated);
  if (updated.status === 'approved') {
    await syncPublicInviteToFirestore(updated).catch(() => {});
  }
  return { organizer: updated };
}

export async function recordOrganizerCommissionApi(
  _token: string,
  organizerId: string,
  payload: { amountUsd: number; method: string; reference?: string; note?: string }
): Promise<{ organizer: TripOrganizer }> {
  const caller = await requireOwnerCaller();
  const existing = await fetchOrganizerByIdInFirestore(organizerId);
  if (!existing) throw new Error('Trip Organiser not found.');
  const now = new Date().toISOString();
  const entry = {
    id: createId('comm'),
    amountUsd: Number(payload.amountUsd) || 0,
    method: payload.method,
    reference: payload.reference,
    note: payload.note,
    recordedAt: now,
    recordedByEmail: caller.email,
  };
  const updated: TripOrganizer = {
    ...existing,
    commissionCollectedUsd: (existing.commissionCollectedUsd || 0) + entry.amountUsd,
    commissionPayments: [entry, ...(existing.commissionPayments ?? [])],
    updatedAt: now,
  };
  await syncOrganizerToFirestore(updated);
  return { organizer: updated };
}

export async function manageOrganizerViolationApi(
  _token: string,
  organizerId: string,
  payload: {
    action: 'add' | 'resolve' | 'clear_alert';
    reason?: string;
    tripTitle?: string;
    violationId?: string;
  }
): Promise<{ organizer: TripOrganizer }> {
  const caller = await requireOwnerCaller();
  const existing = await fetchOrganizerByIdInFirestore(organizerId);
  if (!existing) throw new Error('Trip Organiser not found.');
  const now = new Date().toISOString();
  let violations = [...(existing.violations ?? [])];
  let hasUnreadViolation = existing.hasUnreadViolation;

  if (payload.action === 'add' && payload.reason?.trim()) {
    violations = [
      {
        id: createId('viol'),
        reason: payload.reason.trim(),
        tripTitle: payload.tripTitle,
        reportedByName: caller.displayName,
        reportedByEmail: caller.email,
        createdAt: now,
        resolved: false,
      },
      ...violations,
    ];
    hasUnreadViolation = true;
  } else if (payload.action === 'resolve' && payload.violationId) {
    violations = violations.map((v) =>
      v.id === payload.violationId ? { ...v, resolved: true, resolvedAt: now } : v
    );
    hasUnreadViolation = violations.some((v) => !v.resolved);
  } else if (payload.action === 'clear_alert') {
    hasUnreadViolation = false;
  }

  const updated: TripOrganizer = {
    ...existing,
    violations,
    hasUnreadViolation,
    updatedAt: now,
  };
  await syncOrganizerToFirestore(updated);
  return { organizer: updated };
}

export async function sendOrganizerMessageApi(
  _token: string,
  organizerId: string,
  payload: { text: string; violationId?: string }
): Promise<{ message: DirectChatMessage; organizer: TripOrganizer }> {
  const caller = await requireOwnerCaller();
  const org = await fetchOrganizerByIdInFirestore(organizerId);
  if (!org) throw new Error('Trip Organiser not found.');
  const msg: DirectChatMessage = {
    id: createId('msg'),
    clientEmail: org.email.toLowerCase(),
    clientName: org.businessName,
    senderRole: 'owner',
    text: payload.text.trim(),
    sentAt: new Date().toISOString(),
    readByOwner: true,
    readByClient: false,
  };
  await syncChatMessageToFirestore(msg, caller.uid);
  return { message: msg, organizer: org };
}

export async function saveOrganizerBrandingApi(
  _token: string,
  payload: {
    initials?: string;
    logoUrl?: string;
    phone?: string;
    whatsapp?: string;
    dashboardDesign?: Partial<OrganizerDashboardDesign>;
    ticketDesign?: Partial<TicketDesignConfig>;
  }
): Promise<{ organizer: TripOrganizer; ticketDesign: TicketDesignConfig }> {
  const { caller, organizer } = await requireApprovedOrganizerCaller();
  const mergedDash: OrganizerDashboardDesign | undefined = payload.dashboardDesign
    ? {
        headerBgColor:
          payload.dashboardDesign.headerBgColor ??
          organizer.dashboardDesign?.headerBgColor ??
          '#181D17',
        accentColor:
          payload.dashboardDesign.accentColor ??
          organizer.dashboardDesign?.accentColor ??
          '#2E502B',
        surfaceColor:
          payload.dashboardDesign.surfaceColor ??
          organizer.dashboardDesign?.surfaceColor ??
          '#F8FAF7',
        textColor:
          payload.dashboardDesign.textColor ??
          organizer.dashboardDesign?.textColor ??
          '#181D17',
        logoUrl: payload.logoUrl ?? payload.dashboardDesign.logoUrl ?? organizer.logoUrl,
      }
    : organizer.dashboardDesign;

  const baseTicket = organizer.ticketDesign ?? DEFAULT_TICKET_DESIGN;
  const mergedTicket: TicketDesignConfig = {
    ...baseTicket,
    ...(payload.ticketDesign ?? {}),
    logoUrl: payload.logoUrl ?? payload.ticketDesign?.logoUrl ?? baseTicket.logoUrl,
    initials:
      payload.initials !== undefined
        ? sanitizeOrganizerInitialsInput(payload.initials)
        : payload.ticketDesign?.initials ?? baseTicket.initials,
  };

  const updated: TripOrganizer = {
    ...organizer,
    initials:
      payload.initials !== undefined
        ? sanitizeOrganizerInitialsInput(payload.initials)
        : organizer.initials,
    logoUrl: payload.logoUrl ?? organizer.logoUrl,
    phone: payload.phone?.trim() || organizer.phone,
    whatsapp: payload.whatsapp?.trim() ?? organizer.whatsapp,
    dashboardDesign: mergedDash,
    ticketDesign: mergedTicket,
    updatedAt: new Date().toISOString(),
  };

  await syncOrganizerToFirestore(updated, caller.uid);
  if (updated.inviteCode && updated.status === 'approved') {
    await syncPublicInviteToFirestore(updated).catch(() => {});
  }
  return { organizer: updated, ticketDesign: mergedTicket };
}

// --- Public Invite Lookup & Adventure Connections ---

export async function lookupInviteCodeApi(code: string): Promise<InviteLookupResponse> {
  const cleanCode = code.trim().toUpperCase();
  const inv = await lookupPublicInviteInFirestore(cleanCode);
  if (!inv) {
    throw new Error('Invitation code not found.');
  }
  const pub = await fetchPublicCatalogFromFirestore().catch(() => null);
  const offers = (pub?.organizerOffers ?? [])
    .filter(
      (o) =>
        o.organizerId === inv.organizerId &&
        o.active !== false &&
        o.approvalStatus === 'approved'
    )
    .map((o) => ({
      ...o,
      reservedGuests: 0,
      spotsRemaining: o.spotsAvailable,
    }));
  const incomingEvents = (pub?.incomingEvents ?? [])
    .filter(
      (e) =>
        e.organizerId === inv.organizerId &&
        e.approvalStatus === 'approved'
    )
    .map((e) => ({
      ...e,
      reservedGuests: 0,
      spotsRemaining: e.spotsAvailable,
    }));

  return {
    organizer: {
      id: inv.organizerId,
      businessName: inv.businessName,
      location: inv.location,
      country: inv.country,
      logoUrl: inv.logoUrl,
      initials: inv.initials,
      inviteCode: inv.code,
    },
    offers,
    incomingEvents,
  };
}

export async function requestAdventureConnectionApi(
  _token: string,
  payload: {
    offerId?: string;
    eventId?: string;
    organizerId?: string;
    organizerName?: string;
    tripTitle?: string;
    preferredDate?: string;
    guests?: number;
    message?: string;
  }
): Promise<{ inquiry: ContactInquiry }> {
  const caller = await resolveVerifiedCaller();
  const now = new Date().toISOString();
  const inquiry: ContactInquiry = {
    id: createId('inq'),
    name: caller.client?.name || caller.displayName,
    email: caller.email,
    phone: caller.client?.phone,
    whatsapp: caller.client?.whatsapp,
    inquiryType: 'Adventure Connection',
    destination: payload.tripTitle || payload.organizerName || 'Organizer Adventure',
    travelMonth: payload.preferredDate || 'Flexible',
    groupSize: Math.max(1, payload.guests ?? 1),
    message:
      payload.message?.trim() ||
      `Traveler ${caller.displayName} requested connection for ${payload.tripTitle || 'trip'}.`,
    organizerId: payload.organizerId,
    targetTravelerEmail: caller.email,
    targetTravelerName: caller.client?.name || caller.displayName,
    targetOfferId: payload.offerId || payload.eventId,
    targetTripTitle: payload.tripTitle,
    connectionStatus: 'pending',
    submittedAt: now,
    read: false,
  };
  await syncInquiryToFirestore(inquiry, caller.uid);
  return { inquiry };
}

export async function ownerConnectAdventureApi(
  _token: string,
  payload: {
    inquiryId?: string;
    organizerId?: string;
    travelerEmail: string;
    travelerName?: string;
    tripTitle?: string;
    introNote?: string;
  }
): Promise<{ ok: boolean; inquiry?: ContactInquiry; messages: DirectChatMessage[] }> {
  const caller = await requireOwnerCaller();
  const now = new Date().toISOString();
  const ownerSnap = await fetchOwnerSnapshotFromFirestore();
  let updatedInquiry: ContactInquiry | undefined;

  if (payload.inquiryId) {
    const found = ownerSnap.inquiries.find((i) => i.id === payload.inquiryId);
    if (found) {
      updatedInquiry = { ...found, connectionStatus: 'connected', read: true };
      await syncInquiryToFirestore(updatedInquiry, caller.uid);
    }
  }

  const org = payload.organizerId
    ? ownerSnap.organizers.find((o) => o.id === payload.organizerId)
    : undefined;
  const noteText =
    payload.introNote?.trim() ||
    `Owner connected you with ${org?.businessName || 'Trip Organiser'} for "${
      payload.tripTitle || 'your safari inquiry'
    }".`;

  const clientMsg: DirectChatMessage = {
    id: createId('msg'),
    clientEmail: payload.travelerEmail.trim().toLowerCase(),
    clientName: payload.travelerName || payload.travelerEmail,
    senderRole: 'owner',
    text: noteText,
    sentAt: now,
    readByOwner: true,
    readByClient: false,
  };
  await syncChatMessageToFirestore(clientMsg, caller.uid);

  const createdMessages = [clientMsg];
  if (org) {
    const orgMsg: DirectChatMessage = {
      id: createId('msg'),
      clientEmail: org.email.toLowerCase(),
      clientName: org.businessName,
      senderRole: 'owner',
      text: `Traveler Connection: ${payload.travelerName || payload.travelerEmail} (${payload.travelerEmail}) is connected for "${
        payload.tripTitle || 'trip'
      }".`,
      sentAt: now,
      readByOwner: true,
      readByClient: false,
    };
    await syncChatMessageToFirestore(orgMsg, caller.uid);
    createdMessages.push(orgMsg);
  }

  return { ok: true, inquiry: updatedInquiry, messages: createdMessages };
}

// --- In-Site Payments & Settlement ---

export async function fetchPaymentConfigApi(): Promise<{ paymentSettings: OwnerPaymentSettings }> {
  const pub = await fetchPublicCatalogFromFirestore().catch(() => null);
  return { paymentSettings: pub?.paymentSettings ?? DEFAULT_PAYMENT_SETTINGS };
}

export async function fetchPaymentsApi(_token: string): Promise<{ payments: SitePayment[] }> {
  const caller = await resolveVerifiedCaller();
  if (caller.role === 'owner') {
    const snap = await fetchOwnerSnapshotFromFirestore();
    return { payments: snap.payments };
  }
  if (caller.role === 'organizer' && caller.organizer) {
    const snap = await fetchOrganizerSnapshotFromFirestore(caller.organizer);
    return { payments: snap.payments };
  }
  const snap = await fetchClientSnapshotFromFirestore(caller.uid, caller.email);
  return { payments: snap.payments };
}

export async function updateOwnerPaymentSettingsApi(
  _token: string,
  payload: Partial<OwnerPaymentSettings>
): Promise<{ paymentSettings: OwnerPaymentSettings }> {
  await requireOwnerCaller();
  const pub = await fetchPublicCatalogFromFirestore().catch(() => null);
  const current = pub?.paymentSettings ?? DEFAULT_PAYMENT_SETTINGS;
  const merged: OwnerPaymentSettings = {
    ...current,
    ...payload,
  };
  await saveSiteConfigDocToFirestore('paymentSettings', merged as unknown as Record<string, unknown>);
  return { paymentSettings: merged };
}

export async function checkoutPaymentApi(
  _token: string | null,
  payload: {
    kind: 'booking' | 'commission';
    bookingId?: string;
    checkoutToken?: string;
    organizerId?: string;
    amountUsd?: number;
    payMode?: 'full' | 'deposit';
    method: Extract<PaymentMethod, 'mtn_momo' | 'airtel_money' | 'card' | 'bank_transfer'>;
    currency: CurrencyCode;
    payerPhone?: string;
    providerRef?: string;
    note?: string;
    cardHolder?: string;
    cardNumber?: string;
    cardExpiry?: string;
    cardCvv?: string;
  }
): Promise<PaymentCheckoutResult> {
  const caller = await resolveVerifiedCaller();
  const pub = await fetchPublicCatalogFromFirestore().catch(() => null);
  const settings = pub?.paymentSettings ?? DEFAULT_PAYMENT_SETTINGS;
  const pricing = pub?.pricingConfig ?? DEFAULT_OWNER_PRICING;

  let cardBrand: string | undefined;
  let cardLast4: string | undefined;
  if (payload.method === 'card') {
    const digits = (payload.cardNumber || '').replace(/\D/g, '');
    if (!payload.cardHolder?.trim()) throw new Error('Please enter the name printed on your card.');
    if (!isValidLuhnCardNumber(digits)) {
      throw new Error('Please enter a valid Visa or Mastercard number.');
    }
    if (!isFutureExpiry(payload.cardExpiry || '')) {
      throw new Error('Please enter a valid future expiry date (MM/YY).');
    }
    if (!/^\d{3,4}$/.test((payload.cardCvv || '').trim())) {
      throw new Error('Please enter a valid 3- or 4-digit card CVV.');
    }
    cardBrand = detectCardBrand(digits);
    cardLast4 = digits.slice(-4);
    // Raw PAN and CVV are never stored or transmitted beyond local validation
  } else if (payload.method === 'mtn_momo' || payload.method === 'airtel_money') {
    if (!payload.payerPhone || payload.payerPhone.replace(/\D/g, '').length < 9) {
      throw new Error('Please enter the Mobile Money phone number used for this payment.');
    }
  } else if (payload.method === 'bank_transfer') {
    if (!payload.providerRef?.trim()) {
      throw new Error('Please enter your Bank Transfer reference number.');
    }
  }

  let amountUsd = 0;
  let booking: TripBooking | null = null;
  let org: TripOrganizer | null = null;

  if (payload.kind === 'booking') {
    if (!payload.bookingId) throw new Error('Booking ID is required.');
    booking = await fetchBookingByIdInFirestore(payload.bookingId);
    if (!booking) throw new Error('Booking not found.');
    const remainingUsd = Math.max(0, booking.totalUsd - (booking.amountPaidUsd ?? 0));
    if (remainingUsd <= 0) throw new Error('This booking has already been paid in full.');
    if (payload.payMode === 'deposit') {
      const pct = Math.max(10, Math.min(90, settings.allowDepositPercent || 30));
      amountUsd = Math.round(remainingUsd * (pct / 100) * 100) / 100;
    } else {
      amountUsd = remainingUsd;
    }
    if (booking.organizerId) {
      org = await fetchOrganizerByIdInFirestore(booking.organizerId);
    }
  } else {
    if (!payload.organizerId) throw new Error('Organizer ID is required.');
    org = await fetchOrganizerByIdInFirestore(payload.organizerId);
    if (!org) throw new Error('Trip Organiser not found.');
    amountUsd = Math.max(0, Number(payload.amountUsd) || 0);
    if (amountUsd <= 0) throw new Error('Enter a valid commission settlement amount.');
  }

  const commissionPct = org ? org.commissionRatePct : 0;
  const commissionUsd =
    payload.kind === 'commission'
      ? amountUsd
      : org
      ? Math.round(amountUsd * (commissionPct / 100) * 100) / 100
      : 0;
  const organizerNetUsd =
    payload.kind === 'commission' ? 0 : Math.max(0, Math.round((amountUsd - commissionUsd) * 100) / 100);

  const amountPaid = convertUsdAmountToCurrency(
    amountUsd,
    payload.currency,
    pricing.currencyRates
  );

  const now = new Date().toISOString();
  const receiptNumber = `RCP-${Date.now().toString(36).slice(-5).toUpperCase()}-${Math.random()
    .toString(36)
    .slice(2, 5)
    .toUpperCase()}`;

  const payment: SitePayment = {
    id: createId('pay'),
    receiptNumber,
    kind: payload.kind,
    bookingId: booking?.id,
    bookingReference: booking?.reference,
    packageTitle: booking?.packageTitle || (org ? `${org.businessName} Commission` : undefined),
    organizerId: org?.id || booking?.organizerId,
    organizerName: org?.businessName || booking?.organizerName,
    payerName: booking?.travelerName || org?.contactPerson || caller.displayName,
    payerEmail: caller.email,
    payerPhone: payload.payerPhone?.trim() || undefined,
    method: payload.method,
    currency: payload.currency,
    amountPaid,
    amountUsd,
    commissionUsd,
    organizerNetUsd,
    status: 'pending_verification',
    providerRef:
      payload.providerRef?.trim() ||
      (cardLast4 ? `${cardBrand || 'Card'} •••• ${cardLast4}` : `SIK-${receiptNumber}`),
    cardBrand,
    cardLast4,
    gatewayMode: 'merchant_direct',
    note: payload.note?.trim() || undefined,
    createdAt: now,
  };

  await syncPaymentToFirestore(payment, caller.uid);

  let updatedBooking: TripBooking | undefined;
  if (booking) {
    updatedBooking = {
      ...booking,
      paymentStatus: 'Pending Verification',
      lastPaymentMethod: payload.method,
      lastPaymentReceipt: payment.receiptNumber,
    };
    await updateBookingFieldsInFirestore(booking.id, {
      paymentStatus: 'Pending Verification',
      lastPaymentMethod: payload.method,
      lastPaymentReceipt: payment.receiptNumber,
    }).catch(() => {});
  }

  return {
    payment,
    booking: updatedBooking,
  };
}

export async function initiateGatewayPaymentApi(
  _token: string | null,
  payload: {
    gateway: 'flutterwave' | 'stripe';
    kind: 'booking' | 'commission';
    bookingId?: string;
    checkoutToken?: string;
    organizerId?: string;
    amountUsd?: number;
    payMode?: 'full' | 'deposit';
    currency: CurrencyCode;
  }
): Promise<{ payment: SitePayment; redirectUrl: string }> {
  const name = payload.gateway === 'flutterwave' ? 'Flutterwave' : 'Stripe';
  throw new Error(
    `${name} live gateway checkout requires a backend server to protect secret API keys. Please use MTN Mobile Money, Airtel Money, Card submission, or Bank Transfer directly inside this window.`
  );
}

export async function verifyGatewayPaymentApi(
  _token: string | null,
  payload: {
    gateway: 'flutterwave' | 'stripe';
    paymentId: string;
    transactionId?: string;
    sessionId?: string;
  }
): Promise<PaymentCheckoutResult> {
  const name = payload.gateway === 'flutterwave' ? 'Flutterwave' : 'Stripe';
  throw new Error(
    `${name} webhook/redirect verification requires a backend server. Owners verify submitted payments directly in the Owner Payment Desk.`
  );
}

export async function updateOwnerPaymentStatusApi(
  _token: string,
  paymentId: string,
  status: Extract<SitePaymentStatus, 'completed' | 'refunded' | 'failed'>,
  verificationNote?: string
): Promise<PaymentCheckoutResult> {
  const caller = await requireOwnerCaller();
  const existing = await fetchPaymentByIdInFirestore(paymentId);
  if (!existing) throw new Error('Payment record not found.');

  const now = new Date().toISOString();
  const updatedPayment: SitePayment = {
    ...existing,
    status,
    verifiedAt: now,
    verifiedByEmail: caller.email,
    note: verificationNote?.trim() || existing.note,
  };
  await syncPaymentToFirestore(updatedPayment, caller.uid);

  let updatedBooking: TripBooking | undefined;
  let issuedTicket: SafariTicket | undefined;
  let updatedOrg: TripOrganizer | undefined;

  if (status === 'completed') {
    const pub = await fetchPublicCatalogFromFirestore().catch(() => null);
    const settings = pub?.paymentSettings ?? DEFAULT_PAYMENT_SETTINGS;

    if (existing.kind === 'booking' && existing.bookingId) {
      const booking = await fetchBookingByIdInFirestore(existing.bookingId);
      if (booking) {
        const nextPaidUsd = Math.round(((booking.amountPaidUsd || 0) + existing.amountUsd) * 100) / 100;
        const isPaidInFull = nextPaidUsd >= booking.totalUsd - 0.01;
        updatedBooking = {
          ...booking,
          amountPaidUsd: nextPaidUsd,
          paymentStatus: isPaidInFull ? 'Paid' : 'Deposit Paid',
          lastPaymentMethod: existing.method,
          lastPaymentReceipt: existing.receiptNumber,
          lastPaidAt: now,
          status:
            isPaidInFull && settings.autoConfirmOnFullPayment ? 'Confirmed' : booking.status,
        };
        await syncBookingToFirestore(updatedBooking, `local_${toFirestoreDocId(updatedBooking.id)}`);

        if (isPaidInFull && settings.autoIssueTicketOnFullPayment) {
          const ticket: SafariTicket = {
            id: createId('tkt'),
            ticketCode: createTicketCode(
              updatedBooking.organizerName
                ? getOrganizerInitials(updatedBooking.organizerName)
                : 'SIK'
            ),
            qrToken: createQrToken(),
            bookingId: updatedBooking.id,
            bookingReference: updatedBooking.reference,
            packageId: updatedBooking.packageId,
            packageTitle: updatedBooking.packageTitle,
            packageType: updatedBooking.packageType,
            country: updatedBooking.country,
            departureDate: updatedBooking.departureDate,
            holderName: updatedBooking.travelerName,
            holderEmail: updatedBooking.travelerEmail,
            holderPhone: updatedBooking.travelerPhone,
            holderWhatsapp: updatedBooking.travelerWhatsapp,
            guestsCount: updatedBooking.guests,
            paymentStatus: 'Paid',
            paymentCurrency: existing.currency,
            totalAmount: existing.amountPaid,
            amountPaid: existing.amountPaid,
            balanceAmount: 0,
            status: 'approved',
            organizerId: updatedBooking.organizerId,
            organizerName: updatedBooking.organizerName,
            organizerEmail: updatedBooking.organizerEmail,
            scanHistory: [],
            createdAt: now,
          };
          await syncTicketToFirestore(ticket);
          await syncPublicPassToFirestore(ticket);
          issuedTicket = ticket;
        }
      }
    } else if (existing.kind === 'commission' && existing.organizerId) {
      const org = await fetchOrganizerByIdInFirestore(existing.organizerId);
      if (org) {
        const entry = {
          id: createId('comm'),
          amountUsd: existing.amountUsd,
          method: existing.method,
          reference: existing.receiptNumber,
          note: existing.note || 'In-site payment verified by Owner',
          recordedAt: now,
          recordedByEmail: caller.email,
        };
        updatedOrg = {
          ...org,
          commissionCollectedUsd: (org.commissionCollectedUsd || 0) + existing.amountUsd,
          commissionPayments: [entry, ...(org.commissionPayments ?? [])],
          updatedAt: now,
        };
        await syncOrganizerToFirestore(updatedOrg);
      }
    }
  } else if ((status === 'failed' || status === 'refunded') && existing.bookingId) {
    const booking = await fetchBookingByIdInFirestore(existing.bookingId);
    if (booking) {
      updatedBooking = {
        ...booking,
        paymentStatus: status === 'refunded' ? 'Unpaid' : 'Unpaid',
        lastPaymentReceipt: existing.receiptNumber,
      };
      await updateBookingFieldsInFirestore(booking.id, {
        paymentStatus: 'Unpaid',
        lastPaymentReceipt: existing.receiptNumber,
      }).catch(() => {});
    }
  }

  return {
    payment: updatedPayment,
    booking: updatedBooking,
    ticket: issuedTicket,
    organizer: updatedOrg,
  };
}

// --- Co-Owners & Contact Desk ---

export async function addCoOwnerApi(
  _token: string,
  payload: {
    email: string;
    name?: string;
    phone?: string;
    whatsapp?: string;
    password?: string;
  }
): Promise<{ coOwners: CoOwnerProfile[]; addedEmail: string }> {
  const caller = await requireOwnerCaller();
  const cleanEmail = payload.email.trim().toLowerCase();
  if (!isValidEmail(cleanEmail)) throw new Error('Please enter a valid Co-Owner email address.');

  const snap = await fetchOwnerSnapshotFromFirestore();
  if (snap.coOwners.some((c) => c.email.toLowerCase() === cleanEmail)) {
    throw new Error(`${cleanEmail} is already registered as a Co-Owner.`);
  }

  const newCo: CoOwnerProfile = {
    email: cleanEmail,
    name: payload.name?.trim() || cleanEmail.split('@')[0],
    phone: payload.phone?.trim() || '',
    whatsapp: payload.whatsapp?.trim() || undefined,
    isPrimary: OWNER_EMAILS.includes(cleanEmail),
    hasPasswordSet: false,
    policiesAcceptedAt: new Date().toISOString(),
  };

  await syncCoOwnerProfileToFirestore(newCo, caller.email);
  const next = [...snap.coOwners, newCo];
  const meta = buildCatalogMetaPayload(snap.catalogMeta, next);
  await saveSiteConfigDocToFirestore('catalogMeta', meta as unknown as Record<string, unknown>);

  return { coOwners: next, addedEmail: cleanEmail };
}

export async function updateCoOwnerApi(
  _token: string,
  email: string,
  payload: {
    name?: string;
    phone?: string;
    whatsapp?: string;
    password?: string;
  }
): Promise<{ coOwners: CoOwnerProfile[]; updatedEmail: string }> {
  const caller = await requireOwnerCaller();
  const cleanEmail = email.trim().toLowerCase();
  const snap = await fetchOwnerSnapshotFromFirestore();
  const existing = snap.coOwners.find((c) => c.email.toLowerCase() === cleanEmail);
  if (!existing) throw new Error('Co-Owner record not found.');

  const updated: CoOwnerProfile = {
    ...existing,
    name: payload.name?.trim() || existing.name,
    phone: payload.phone !== undefined ? payload.phone.trim() : existing.phone,
    whatsapp: payload.whatsapp !== undefined ? payload.whatsapp.trim() || undefined : existing.whatsapp,
    isCurrentUser: cleanEmail === caller.email,
  };
  await syncCoOwnerProfileToFirestore(updated, caller.email);
  const next = snap.coOwners.map((c) => (c.email.toLowerCase() === cleanEmail ? updated : c));
  return { coOwners: next, updatedEmail: cleanEmail };
}

export async function removeCoOwnerApi(
  _token: string,
  email: string
): Promise<{ coOwners: CoOwnerProfile[] }> {
  const caller = await requireOwnerCaller();
  const cleanEmail = email.trim().toLowerCase();
  if (OWNER_EMAILS.includes(cleanEmail)) {
    throw new Error('Primary Owners cannot be removed.');
  }
  const snap = await fetchOwnerSnapshotFromFirestore();
  const uid = snap.coOwnerUids?.[cleanEmail];
  await deleteCoOwnerFromFirestore(cleanEmail);
  if (uid && caller.isBootstrapped) {
    await revokeAdminRoleInFirestore(uid).catch(() => {});
  }
  const next = snap.coOwners.filter((c) => c.email.toLowerCase() !== cleanEmail);
  const meta = buildCatalogMetaPayload(snap.catalogMeta, next);
  meta.coOwnerEmails = next.map((c) => c.email.toLowerCase());
  await saveSiteConfigDocToFirestore('catalogMeta', meta as unknown as Record<string, unknown>);
  return { coOwners: next };
}

export async function saveContactInfoApi(
  _token: string,
  payload: ContactDeskConfig
): Promise<{ contactDesk: ContactDeskConfig }> {
  await requireOwnerCaller();
  await saveSiteConfigDocToFirestore('contactInfo', payload as unknown as Record<string, unknown>);
  return { contactDesk: payload };
}
