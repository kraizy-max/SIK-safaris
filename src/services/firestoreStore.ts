import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  DEFAULT_OWNER_PRICING,
  DEFAULT_TICKET_DESIGN,
  STARTER_PACKAGE_IDS,
  STARTER_UNAUTHORED_EVENT_IDS,
  STARTER_UNAUTHORED_OFFER_IDS,
  getOrganizerInitials,
} from '../safariData';
import type {
  BusinessPartner,
  CoOwnerProfile,
  ContactDeskConfig,
  ContactInquiry,
  CurrencyCode,
  DirectChatMessage,
  EventLikeRecord,
  IncomingEvent,
  InvitedClientSummary,
  OrganizerTripOffer,
  OwnerPaymentSettings,
  OwnerPricingConfig,
  RegisteredAccount,
  SafariPackage,
  SafariTicket,
  SavedTicketDesign,
  ScannerDevice,
  SitePayment,
  TicketDesignConfig,
  TicketGuestEntry,
  TicketStatus,
  TicketTier,
  TripBooking,
  TripOrganizer,
  TripReview,
} from '../types/safari';
import {
  OperationType,
  getFirebaseCurrentUser,
  getFirestoreDb,
  handleFirestoreError,
} from '../utils/firebaseAuth';

export interface CatalogMetaPayload {
  deletedEventIds: string[];
  deletedPackageIds: string[];
  deletedOfferIds: string[];
  deletedOrganizerIds: string[];
  deletedClientIds: string[];
  coOwnerEmails: string[];
  updatedAtIso: string;
}

export interface PublicFirestoreCatalog {
  incomingEvents: IncomingEvent[];
  packages: SafariPackage[];
  organizerOffers: OrganizerTripOffer[];
  reviews: TripReview[];
  pricingConfig?: OwnerPricingConfig;
  paymentSettings?: OwnerPaymentSettings;
  contactDesk?: ContactDeskConfig;
  ticketDesign?: TicketDesignConfig;
  savedTicketDesigns?: SavedTicketDesign[];
  catalogMeta?: CatalogMetaPayload;
}

export interface PublicInvitePayload {
  code: string;
  organizerId: string;
  businessName: string;
  location: string;
  country: string;
  logoUrl?: string;
  initials: string;
}

export interface PublicPassRecord {
  id: string;
  ticketId: string;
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
  organizerId?: string;
  organizerName?: string;
  organizerInitials?: string;
  organizerPhone?: string;
  organizerEmail?: string;
  organizerLogoUrl?: string;
}

export interface OwnerFirestoreSnapshot extends PublicFirestoreCatalog {
  accounts: RegisteredAccount[];
  coOwners: CoOwnerProfile[];
  coOwnerUids?: Record<string, string>;
  organizers: TripOrganizer[];
  bookings: TripBooking[];
  payments: SitePayment[];
  tickets: SafariTicket[];
  scannerDevices: ScannerDevice[];
  inquiries: ContactInquiry[];
  chatMessages: DirectChatMessage[];
  partners: BusinessPartner[];
}

const createdAtTimestampCache = new Map<string, Timestamp>();
const cloudDocFingerprintCache = new Map<string, string>();
const docUidsCache = new Map<string, string>();
let writeCooldownUntilMs = 0;

export function isFirestoreWriteCooldownActive(): boolean {
  return Date.now() < writeCooldownUntilMs;
}

function isResourceExhaustedError(error: unknown): boolean {
  if (!error) return false;
  const code =
    typeof error === 'object' && 'code' in error ? String((error as { code?: unknown }).code) : '';
  const msg = error instanceof Error ? error.message : String(error);
  const combined = `${code} ${msg}`.toLowerCase();
  return (
    combined.includes('resource-exhausted') ||
    combined.includes('maximum bandwidth') ||
    combined.includes('quota exceeded')
  );
}

function stableNormalize(val: unknown, omitKeys?: Set<string>): unknown {
  if (val === undefined || val === null) return val;
  if (typeof val !== 'object') return val;
  if (val instanceof Timestamp) return undefined;
  if (Array.isArray(val)) {
    return val.map((item) => stableNormalize(item, omitKeys));
  }
  const proto = Object.getPrototypeOf(val);
  if (proto !== Object.prototype && proto !== null) {
    return undefined;
  }
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(val as Record<string, unknown>).sort()) {
    if (key === 'createdAt' || key === 'updatedAt' || omitKeys?.has(key)) continue;
    const rawVal = (val as Record<string, unknown>)[key];
    if (rawVal === undefined) continue;
    const normalized = stableNormalize(rawVal, omitKeys);
    if (normalized !== undefined) {
      out[key] = normalized;
    }
  }
  return out;
}

function computeDocFingerprint(docData: Record<string, unknown>, omitKeys?: Set<string>): string {
  try {
    return JSON.stringify(stableNormalize(docData, omitKeys)) || '';
  } catch {
    return '';
  }
}

export function toFirestoreDocId(raw: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
  return cleaned || `doc_${Date.now().toString(36)}`;
}

function sanitizeForFirestore(val: unknown): unknown {
  if (val === undefined) return undefined;
  if (val === null || typeof val !== 'object') {
    if (typeof val === 'number' && !Number.isFinite(val)) return 0;
    return val;
  }
  if (Array.isArray(val)) {
    return val
      .map((item) => sanitizeForFirestore(item))
      .filter((item) => item !== undefined);
  }
  const proto = Object.getPrototypeOf(val);
  if (proto !== Object.prototype && proto !== null) {
    // Preserve Firestore FieldValue sentinels (e.g. serverTimestamp()) and Timestamp/Date instances
    return val;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
    if (v === undefined) continue;
    const cleaned = sanitizeForFirestore(v);
    if (cleaned !== undefined) {
      out[k] = cleaned;
    }
  }
  return out;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  return (sanitizeForFirestore(obj) as Record<string, unknown>) || {};
}

function clampStr(val: unknown, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

function clampOptStr(val: unknown, maxLen: number): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, maxLen);
}

export async function shrinkImageDataUrlForFirestore(
  rawUrl: unknown,
  maxLength = 140_000
): Promise<string> {
  const url = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!url) return '';
  if (!url.startsWith('data:image/')) {
    return url.slice(0, maxLength);
  }
  if (url.length <= maxLength) {
    return url;
  }
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return '';
  }

  return new Promise((resolve) => {
    const img = new window.Image();
    img.onerror = () => resolve('');
    img.onload = () => {
      try {
        let width = img.naturalWidth || img.width || 800;
        let height = img.naturalHeight || img.height || 540;
        const maxDim = maxLength <= 60_000 ? 240 : 800;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve('');
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        for (const quality of [0.72, 0.54, 0.38]) {
          const candidate = canvas.toDataURL('image/jpeg', quality);
          if (candidate.length <= maxLength) {
            resolve(candidate);
            return;
          }
        }
        resolve('');
      } catch {
        resolve('');
      }
    };
    img.src = url;
  });
}

async function upsertDocWithTimestamps(
  colPath: string,
  docId: string,
  payload: Record<string, unknown>,
  fingerprintOmitKeys?: Set<string>
): Promise<void> {
  const db = getFirestoreDb();
  const safeId = toFirestoreDocId(docId);
  const fullPath = `${colPath}/${safeId}`;
  const cleanPayload = stripUndefined(payload);
  const nextFingerprint = computeDocFingerprint(cleanPayload, fingerprintOmitKeys);

  // Skip write completely if this exact payload was already read from or written to Firestore
  if (nextFingerprint && cloudDocFingerprintCache.get(fullPath) === nextFingerprint) {
    return;
  }

  if (isFirestoreWriteCooldownActive()) {
    handleFirestoreError(
      new Error('Firestore write bandwidth cooldown active. Please wait a moment and try again.'),
      OperationType.WRITE,
      fullPath
    );
  }

  const ref = doc(db, colPath, safeId);

  let existingCreatedAt = createdAtTimestampCache.get(fullPath);
  if (!existingCreatedAt) {
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const data = snap.data();
        if (data && data.createdAt instanceof Timestamp) {
          existingCreatedAt = data.createdAt;
          createdAtTimestampCache.set(fullPath, existingCreatedAt);
        }
      }
    } catch {
      // Proceed cleanly to write; rules will enforce auth if denied
    }
  }

  const finalDoc = stripUndefined({
    ...cleanPayload,
    createdAt: existingCreatedAt ?? serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await setDoc(ref, finalDoc);
    if (nextFingerprint) {
      cloudDocFingerprintCache.set(fullPath, nextFingerprint);
    }
  } catch (error) {
    if (isResourceExhaustedError(error)) {
      writeCooldownUntilMs = Date.now() + 90_000;
    }
    handleFirestoreError(
      error,
      existingCreatedAt ? OperationType.UPDATE : OperationType.CREATE,
      fullPath
    );
  }
}

async function safeDeleteDoc(colPath: string, docId: string): Promise<void> {
  const db = getFirestoreDb();
  const safeId = toFirestoreDocId(docId);
  const fullPath = `${colPath}/${safeId}`;
  if (isFirestoreWriteCooldownActive()) {
    handleFirestoreError(
      new Error('Firestore write bandwidth cooldown active. Please wait a moment and try again.'),
      OperationType.DELETE,
      fullPath
    );
  }
  try {
    await deleteDoc(doc(db, colPath, safeId));
    createdAtTimestampCache.delete(fullPath);
    cloudDocFingerprintCache.delete(fullPath);
  } catch (error) {
    if (isResourceExhaustedError(error)) {
      writeCooldownUntilMs = Date.now() + 90_000;
    }
    handleFirestoreError(error, OperationType.DELETE, fullPath);
  }
}

function isFirebaseVerifiedUser(): boolean {
  const u = getFirebaseCurrentUser();
  return Boolean(u && u.email && u.emailVerified);
}

// --- Serializers & Mappers ---

function deserializeIncomingEvent(raw: Record<string, unknown>): IncomingEvent {
  return {
    id: String(raw.id || ''),
    title: String(raw.title || ''),
    eventType: raw.eventType === 'trip' ? 'trip' : 'adventure',
    location: String(raw.location || ''),
    country: String(raw.country || 'Uganda'),
    eventDate: String(raw.eventDate || ''),
    durationLabel: String(raw.durationLabel || '1 Day'),
    durationDays: typeof raw.durationDays === 'number' ? raw.durationDays : undefined,
    priceUsd: typeof raw.priceUsd === 'number' ? raw.priceUsd : undefined,
    priceCurrency: typeof raw.priceCurrency === 'string'
      ? (raw.priceCurrency as IncomingEvent['priceCurrency'])
      : undefined,
    priceAmount: typeof raw.priceAmount === 'number' ? raw.priceAmount : undefined,
    spotsAvailable: typeof raw.spotsAvailable === 'number' ? raw.spotsAvailable : undefined,
    pickupPoints: Array.isArray(raw.pickupPoints) ? raw.pickupPoints.map(String) : [],
    imageUrl: String(raw.imageUrl || ''),
    summary: String(raw.summary || ''),
    highlights: Array.isArray(raw.highlights) ? raw.highlights.map(String) : [],
    likesCount: typeof raw.likesCount === 'number' ? raw.likesCount : 0,
    likedByMe: false,
    organizerId: typeof raw.organizerId === 'string' ? raw.organizerId : undefined,
    organiserId:
      typeof raw.organiserId === 'string'
        ? raw.organiserId
        : typeof raw.organizerId === 'string'
        ? raw.organizerId
        : undefined,
    organizerName: typeof raw.organizerName === 'string' ? raw.organizerName : undefined,
    createdByRole:
      raw.createdByRole === 'organiser' ||
      raw.createdByRole === 'owner' ||
      raw.createdByRole === 'traveler'
        ? raw.createdByRole
        : undefined,
    approvalStatus:
      raw.approvalStatus === 'pending' ||
      raw.approvalStatus === 'approved' ||
      raw.approvalStatus === 'rejected'
        ? raw.approvalStatus
        : typeof raw.organizerId === 'string' && raw.organizerId
        ? 'pending'
        : 'approved',
    createdAt: String(raw.createdAtIso || new Date().toISOString()),
    updatedAt: String(raw.updatedAtIso || raw.createdAtIso || new Date().toISOString()),
  };
}

function deserializePackage(raw: Record<string, unknown>): SafariPackage {
  return {
    id: String(raw.id || ''),
    packageType: raw.packageType === 'trip' ? 'trip' : 'adventure',
    title: String(raw.title || ''),
    country: String(raw.country || 'Uganda'),
    region: String(raw.region || ''),
    category: String(raw.category || 'Savanna Camping'),
    durationDays: typeof raw.durationDays === 'number' ? raw.durationDays : 1,
    maxGuests: typeof raw.maxGuests === 'number' ? raw.maxGuests : 8,
    pricePerPersonUsd: typeof raw.pricePerPersonUsd === 'number' ? raw.pricePerPersonUsd : 0,
    priceCurrency: typeof raw.priceCurrency === 'string'
      ? (raw.priceCurrency as SafariPackage['priceCurrency'])
      : undefined,
    priceAmount: typeof raw.priceAmount === 'number' ? raw.priceAmount : undefined,
    bestSeason: String(raw.bestSeason || 'Year-round'),
    imageUrl: String(raw.imageUrl || ''),
    imageAlt: String(raw.imageAlt || raw.title || ''),
    summary: String(raw.summary || ''),
    included: Array.isArray(raw.included) ? raw.included.map(String) : [],
    itinerary: Array.isArray(raw.itinerary)
      ? (raw.itinerary as SafariPackage['itinerary'])
      : [],
    organizerId: typeof raw.organizerId === 'string' ? raw.organizerId : undefined,
    organiserId:
      typeof raw.organiserId === 'string'
        ? raw.organiserId
        : typeof raw.organizerId === 'string'
        ? raw.organizerId
        : undefined,
    organizerName: typeof raw.organizerName === 'string' ? raw.organizerName : undefined,
    createdByRole:
      raw.createdByRole === 'organiser' ||
      raw.createdByRole === 'owner' ||
      raw.createdByRole === 'traveler'
        ? raw.createdByRole
        : undefined,
    createdAt:
      typeof raw.createdAtIso === 'string'
        ? raw.createdAtIso
        : raw.createdAt instanceof Timestamp
        ? raw.createdAt.toDate().toISOString()
        : typeof raw.createdAt === 'string'
        ? raw.createdAt
        : undefined,
  };
}

function deserializeOrganizerOffer(raw: Record<string, unknown>): OrganizerTripOffer {
  return {
    id: String(raw.id || ''),
    organizerId: typeof raw.organizerId === 'string' ? raw.organizerId : undefined,
    organiserId:
      typeof raw.organiserId === 'string'
        ? raw.organiserId
        : typeof raw.organizerId === 'string'
        ? raw.organizerId
        : undefined,
    organizerName: String(raw.organizerName || ''),
    organizerLocation: typeof raw.organizerLocation === 'string' ? raw.organizerLocation : undefined,
    createdByRole:
      raw.createdByRole === 'organiser' ||
      raw.createdByRole === 'owner' ||
      raw.createdByRole === 'traveler'
        ? raw.createdByRole
        : undefined,
    partnerId: typeof raw.partnerId === 'string' ? raw.partnerId : undefined,
    title: String(raw.title || ''),
    offerType: raw.offerType === 'trip' ? 'trip' : 'adventure',
    destination: String(raw.destination || ''),
    country: String(raw.country || 'Uganda'),
    departureDate: typeof raw.departureDate === 'string' ? raw.departureDate : undefined,
    durationDays: typeof raw.durationDays === 'number' ? raw.durationDays : 1,
    durationLabel: String(raw.durationLabel || '1 Day'),
    pricePerPersonUsd: typeof raw.pricePerPersonUsd === 'number' ? raw.pricePerPersonUsd : 0,
    priceCurrency: typeof raw.priceCurrency === 'string'
      ? (raw.priceCurrency as OrganizerTripOffer['priceCurrency'])
      : undefined,
    priceAmount: typeof raw.priceAmount === 'number' ? raw.priceAmount : undefined,
    pickupPoints: Array.isArray(raw.pickupPoints) ? raw.pickupPoints.map(String) : undefined,
    spotsAvailable: typeof raw.spotsAvailable === 'number' ? raw.spotsAvailable : undefined,
    imageUrl: String(raw.imageUrl || ''),
    summary: String(raw.summary || ''),
    highlights: Array.isArray(raw.highlights) ? raw.highlights.map(String) : [],
    active: Boolean(raw.active),
    approvalStatus:
      raw.approvalStatus === 'pending' ||
      raw.approvalStatus === 'approved' ||
      raw.approvalStatus === 'rejected'
        ? raw.approvalStatus
        : typeof raw.organizerId === 'string' && raw.organizerId
        ? 'pending'
        : 'approved',
    createdAt: String(raw.createdAtIso || new Date().toISOString()),
    updatedAt: String(raw.updatedAtIso || raw.createdAtIso || new Date().toISOString()),
  };
}

function deserializeReview(raw: Record<string, unknown>): TripReview {
  return {
    id: String(raw.id || ''),
    tripId: String(raw.tripId || ''),
    tripTitle: String(raw.tripTitle || ''),
    bookingId: String(raw.bookingId || ''),
    organizerId: typeof raw.organizerId === 'string' ? raw.organizerId : undefined,
    organizerName: typeof raw.organizerName === 'string' ? raw.organizerName : undefined,
    travelerName: String(raw.travelerName || 'Traveler'),
    travelerEmail: '',
    rating: typeof raw.rating === 'number' ? raw.rating : 5,
    comment: String(raw.comment || ''),
    createdAt: String(raw.createdAtIso || new Date().toISOString()),
    updatedAt: String(raw.updatedAtIso || raw.createdAtIso || new Date().toISOString()),
  };
}

function deserializeClient(raw: Record<string, unknown>): RegisteredAccount {
  return {
    id: String(raw.id || ''),
    name: String(raw.name || ''),
    email: String(raw.email || '').toLowerCase(),
    phone: typeof raw.phone === 'string' ? raw.phone : undefined,
    whatsapp: typeof raw.whatsapp === 'string' ? raw.whatsapp : undefined,
    password: '',
    avatarUrl: typeof raw.avatarUrl === 'string' ? raw.avatarUrl : undefined,
    invitedByOrganizerId:
      typeof raw.invitedByOrganizerId === 'string' ? raw.invitedByOrganizerId : undefined,
    invitedByOrganizerName:
      typeof raw.invitedByOrganizerName === 'string' ? raw.invitedByOrganizerName : undefined,
    inviteCodeUsed: typeof raw.inviteCodeUsed === 'string' ? raw.inviteCodeUsed : undefined,
    isLocked: Boolean(raw.isLocked),
    lockedAt: typeof raw.lockedAt === 'string' ? raw.lockedAt : undefined,
    lockedReason: typeof raw.lockedReason === 'string' ? raw.lockedReason : undefined,
    failedLoginAttempts:
      typeof raw.failedLoginAttempts === 'number' ? raw.failedLoginAttempts : 0,
    emailVerifiedAt: typeof raw.emailVerifiedAt === 'string' ? raw.emailVerifiedAt : undefined,
    policiesAcceptedAt:
      typeof raw.policiesAcceptedAt === 'string' ? raw.policiesAcceptedAt : undefined,
    createdAt: String(raw.createdAtIso || new Date().toISOString()),
    lastSignedInAt: String(raw.lastSignedInAtIso || raw.createdAtIso || new Date().toISOString()),
  };
}

function deserializeCoOwner(raw: Record<string, unknown>): CoOwnerProfile {
  return {
    email: String(raw.email || '').toLowerCase(),
    name: String(raw.name || 'Co-Owner'),
    phone: String(raw.phone || ''),
    whatsapp: typeof raw.whatsapp === 'string' ? raw.whatsapp : undefined,
    avatarUrl: typeof raw.avatarUrl === 'string' ? raw.avatarUrl : undefined,
    isPrimary: Boolean(raw.isPrimary),
    hasPasswordSet: Boolean(raw.hasPasswordSet),
    policiesAcceptedAt:
      typeof raw.policiesAcceptedAt === 'string' ? raw.policiesAcceptedAt : undefined,
    isCurrentUser: false,
  };
}

function deserializeOrganizer(raw: Record<string, unknown>): TripOrganizer {
  return {
    id: String(raw.id || ''),
    businessName: String(raw.businessName || ''),
    contactPerson: String(raw.contactPerson || ''),
    email: String(raw.email || '').toLowerCase(),
    phone: String(raw.phone || ''),
    whatsapp: typeof raw.whatsapp === 'string' ? raw.whatsapp : undefined,
    country: String(raw.country || 'Uganda'),
    location: String(raw.location || ''),
    avatarUrl: typeof raw.avatarUrl === 'string' ? raw.avatarUrl : undefined,
    logoUrl: typeof raw.logoUrl === 'string' ? raw.logoUrl : undefined,
    initials: typeof raw.initials === 'string' ? raw.initials : undefined,
    notes: typeof raw.notes === 'string' ? raw.notes : undefined,
    status:
      raw.status === 'approved' || raw.status === 'kicked' ? raw.status : 'pending',
    commissionRatePct: typeof raw.commissionRatePct === 'number' ? raw.commissionRatePct : 10,
    commissionCollectedUsd:
      typeof raw.commissionCollectedUsd === 'number' ? raw.commissionCollectedUsd : 0,
    inviteCode: typeof raw.inviteCode === 'string' ? raw.inviteCode : undefined,
    hasUnreadViolation: Boolean(raw.hasUnreadViolation),
    kickedReason: typeof raw.kickedReason === 'string' ? raw.kickedReason : undefined,
    kickedAt: typeof raw.kickedAt === 'string' ? raw.kickedAt : undefined,
    approvedAt: typeof raw.approvedAt === 'string' ? raw.approvedAt : undefined,
    approvedByEmail: typeof raw.approvedByEmail === 'string' ? raw.approvedByEmail : undefined,
    policiesAcceptedAt:
      typeof raw.policiesAcceptedAt === 'string' ? raw.policiesAcceptedAt : undefined,
    dashboardDesign:
      raw.dashboardDesign && typeof raw.dashboardDesign === 'object'
        ? (raw.dashboardDesign as TripOrganizer['dashboardDesign'])
        : undefined,
    ticketDesign:
      raw.ticketDesign && typeof raw.ticketDesign === 'object'
        ? (raw.ticketDesign as TripOrganizer['ticketDesign'])
        : undefined,
    commissionPayments: Array.isArray(raw.commissionPayments)
      ? (raw.commissionPayments as TripOrganizer['commissionPayments'])
      : [],
    violations: Array.isArray(raw.violations)
      ? (raw.violations as TripOrganizer['violations'])
      : [],
    createdAt: String(raw.createdAtIso || new Date().toISOString()),
    updatedAt: String(raw.updatedAtIso || raw.createdAtIso || new Date().toISOString()),
    lastSignedInAt:
      typeof raw.lastSignedInAtIso === 'string' ? raw.lastSignedInAtIso : undefined,
  };
}

function deserializeBooking(raw: Record<string, unknown>): TripBooking {
  return {
    id: String(raw.id || ''),
    reference: String(raw.reference || ''),
    packageId: String(raw.packageId || ''),
    packageTitle: String(raw.packageTitle || ''),
    packageType: raw.packageType === 'trip' ? 'trip' : 'adventure',
    country: String(raw.country || 'Uganda'),
    departureDate: String(raw.departureDate || ''),
    durationDays: typeof raw.durationDays === 'number' ? raw.durationDays : 1,
    campTier: (raw.campTier as TripBooking['campTier']) || 'Bush Canvas',
    guests: typeof raw.guests === 'number' ? raw.guests : 1,
    travelerName: String(raw.travelerName || ''),
    travelerEmail: String(raw.travelerEmail || '').toLowerCase(),
    travelerPhone: typeof raw.travelerPhone === 'string' ? raw.travelerPhone : undefined,
    travelerWhatsapp:
      typeof raw.travelerWhatsapp === 'string' ? raw.travelerWhatsapp : undefined,
    specialRequests: String(raw.specialRequests || ''),
    totalUsd: typeof raw.totalUsd === 'number' ? raw.totalUsd : 0,
    amountPaidUsd: typeof raw.amountPaidUsd === 'number' ? raw.amountPaidUsd : 0,
    paymentStatus: (raw.paymentStatus as TripBooking['paymentStatus']) || 'Unpaid',
    lastPaymentMethod:
      typeof raw.lastPaymentMethod === 'string'
        ? (raw.lastPaymentMethod as TripBooking['lastPaymentMethod'])
        : undefined,
    lastPaymentReceipt:
      typeof raw.lastPaymentReceipt === 'string' ? raw.lastPaymentReceipt : undefined,
    lastPaidAt: typeof raw.lastPaidAt === 'string' ? raw.lastPaidAt : undefined,
    status:
      raw.status === 'Confirmed' ||
      raw.status === 'Pending Payment' ||
      raw.status === 'Pending Quote' ||
      raw.status === 'Cancelled'
        ? raw.status
        : 'Pending Quote',
    organizerId: typeof raw.organizerId === 'string' ? raw.organizerId : undefined,
    organizerName: typeof raw.organizerName === 'string' ? raw.organizerName : undefined,
    organizerEmail: typeof raw.organizerEmail === 'string' ? raw.organizerEmail : undefined,
    inviteCodeUsed: typeof raw.inviteCodeUsed === 'string' ? raw.inviteCodeUsed : undefined,
    createdAt: String(raw.createdAtIso || new Date().toISOString()),
  };
}

function deserializePayment(raw: Record<string, unknown>): SitePayment {
  return {
    id: String(raw.id || ''),
    receiptNumber: String(raw.receiptNumber || ''),
    kind: raw.kind === 'commission' ? 'commission' : 'booking',
    bookingId: typeof raw.bookingId === 'string' ? raw.bookingId : undefined,
    bookingReference:
      typeof raw.bookingReference === 'string' ? raw.bookingReference : undefined,
    packageTitle: typeof raw.packageTitle === 'string' ? raw.packageTitle : undefined,
    organizerId: typeof raw.organizerId === 'string' ? raw.organizerId : undefined,
    organizerName: typeof raw.organizerName === 'string' ? raw.organizerName : undefined,
    payerName: String(raw.payerName || ''),
    payerEmail: String(raw.payerEmail || '').toLowerCase(),
    payerPhone: typeof raw.payerPhone === 'string' ? raw.payerPhone : undefined,
    method: (raw.method as SitePayment['method']) || 'mtn_momo',
    currency: (raw.currency as SitePayment['currency']) || 'USD',
    amountPaid: typeof raw.amountPaid === 'number' ? raw.amountPaid : 0,
    amountUsd: typeof raw.amountUsd === 'number' ? raw.amountUsd : 0,
    commissionUsd: typeof raw.commissionUsd === 'number' ? raw.commissionUsd : 0,
    organizerNetUsd: typeof raw.organizerNetUsd === 'number' ? raw.organizerNetUsd : 0,
    status:
      raw.status === 'completed' ||
      raw.status === 'failed' ||
      raw.status === 'refunded'
        ? raw.status
        : 'pending_verification',
    providerRef: String(raw.providerRef || ''),
    cardBrand: typeof raw.cardBrand === 'string' ? raw.cardBrand : undefined,
    cardLast4: typeof raw.cardLast4 === 'string' ? raw.cardLast4 : undefined,
    gatewayMode:
      raw.gatewayMode === 'live_flutterwave' || raw.gatewayMode === 'live_stripe'
        ? raw.gatewayMode
        : 'merchant_direct',
    note: typeof raw.note === 'string' ? raw.note : undefined,
    createdAt: String(raw.createdAtIso || new Date().toISOString()),
    verifiedAt: typeof raw.verifiedAt === 'string' ? raw.verifiedAt : undefined,
    verifiedByEmail:
      typeof raw.verifiedByEmail === 'string' ? raw.verifiedByEmail : undefined,
  };
}

function deserializeTicket(raw: Record<string, unknown>): SafariTicket {
  return {
    id: String(raw.id || ''),
    ticketCode: String(raw.ticketCode || ''),
    qrToken: String(raw.qrToken || ''),
    bookingId: typeof raw.bookingId === 'string' ? raw.bookingId : undefined,
    bookingReference:
      typeof raw.bookingReference === 'string' ? raw.bookingReference : undefined,
    packageId: String(raw.packageId || ''),
    packageTitle: String(raw.packageTitle || ''),
    packageType: raw.packageType === 'trip' ? 'trip' : 'adventure',
    country: String(raw.country || 'Uganda'),
    departureDate: String(raw.departureDate || ''),
    holderName: String(raw.holderName || ''),
    secondaryHolderName:
      typeof raw.secondaryHolderName === 'string' ? raw.secondaryHolderName : undefined,
    holderEmail: typeof raw.holderEmail === 'string' ? raw.holderEmail : undefined,
    holderPhone: typeof raw.holderPhone === 'string' ? raw.holderPhone : undefined,
    holderWhatsapp:
      typeof raw.holderWhatsapp === 'string' ? raw.holderWhatsapp : undefined,
    guestsCount: typeof raw.guestsCount === 'number' ? raw.guestsCount : 1,
    guestsList: Array.isArray(raw.guestsList)
      ? (raw.guestsList as SafariTicket['guestsList'])
      : undefined,
    batchId: typeof raw.batchId === 'string' ? raw.batchId : undefined,
    batchIndex: typeof raw.batchIndex === 'number' ? raw.batchIndex : undefined,
    batchTotal: typeof raw.batchTotal === 'number' ? raw.batchTotal : undefined,
    paymentStatus: (raw.paymentStatus as SafariTicket['paymentStatus']) || 'Paid',
    paymentCurrency:
      typeof raw.paymentCurrency === 'string'
        ? (raw.paymentCurrency as SafariTicket['paymentCurrency'])
        : undefined,
    totalAmount: typeof raw.totalAmount === 'number' ? raw.totalAmount : undefined,
    amountPaid: typeof raw.amountPaid === 'number' ? raw.amountPaid : undefined,
    balanceAmount: typeof raw.balanceAmount === 'number' ? raw.balanceAmount : undefined,
    ticketTier:
      typeof raw.ticketTier === 'string'
        ? (raw.ticketTier as SafariTicket['ticketTier'])
        : undefined,
    status:
      raw.status === 'used' || raw.status === 'revoked' ? raw.status : 'approved',
    designId: typeof raw.designId === 'string' ? raw.designId : undefined,
    notes: typeof raw.notes === 'string' ? raw.notes : undefined,
    organizerId: typeof raw.organizerId === 'string' ? raw.organizerId : undefined,
    organizerName: typeof raw.organizerName === 'string' ? raw.organizerName : undefined,
    organizerEmail: typeof raw.organizerEmail === 'string' ? raw.organizerEmail : undefined,
    organizerPhone: typeof raw.organizerPhone === 'string' ? raw.organizerPhone : undefined,
    organizerInitials:
      typeof raw.organizerInitials === 'string' ? raw.organizerInitials : undefined,
    organizerLogoUrl:
      typeof raw.organizerLogoUrl === 'string' ? raw.organizerLogoUrl : undefined,
    createdAt: String(raw.issuedAtIso || new Date().toISOString()),
    usedAt: typeof raw.usedAt === 'string' ? raw.usedAt : undefined,
    usedByDeviceId:
      typeof raw.usedByDeviceId === 'string' ? raw.usedByDeviceId : undefined,
    usedByDeviceName:
      typeof raw.usedByDeviceName === 'string' ? raw.usedByDeviceName : undefined,
    scanHistory: Array.isArray(raw.scanHistory)
      ? (raw.scanHistory as SafariTicket['scanHistory'])
      : undefined,
  };
}

function deserializeInquiry(raw: Record<string, unknown>): ContactInquiry {
  return {
    id: String(raw.id || ''),
    name: String(raw.name || ''),
    email: String(raw.email || '').toLowerCase(),
    phone: typeof raw.phone === 'string' ? raw.phone : undefined,
    whatsapp: typeof raw.whatsapp === 'string' ? raw.whatsapp : undefined,
    inquiryType:
      typeof raw.inquiryType === 'string'
        ? (raw.inquiryType as ContactInquiry['inquiryType'])
        : undefined,
    destination: String(raw.destination || ''),
    travelMonth: String(raw.travelMonth || ''),
    groupSize: typeof raw.groupSize === 'number' ? raw.groupSize : 1,
    message: String(raw.message || ''),
    organizerId: typeof raw.organizerId === 'string' ? raw.organizerId : undefined,
    targetTravelerEmail:
      typeof raw.targetTravelerEmail === 'string' ? raw.targetTravelerEmail : undefined,
    targetTravelerName:
      typeof raw.targetTravelerName === 'string' ? raw.targetTravelerName : undefined,
    targetOfferId: typeof raw.targetOfferId === 'string' ? raw.targetOfferId : undefined,
    targetTripTitle:
      typeof raw.targetTripTitle === 'string' ? raw.targetTripTitle : undefined,
    connectionStatus:
      raw.connectionStatus === 'connected' || raw.connectionStatus === 'pending'
        ? raw.connectionStatus
        : undefined,
    submittedAt: String(raw.submittedAtIso || new Date().toISOString()),
    read: Boolean(raw.read),
  };
}

function deserializeChatMessage(raw: Record<string, unknown>): DirectChatMessage {
  return {
    id: String(raw.id || ''),
    clientEmail: String(raw.clientEmail || '').toLowerCase(),
    clientName: String(raw.clientName || ''),
    senderRole:
      raw.senderRole === 'owner' || raw.senderRole === 'organizer'
        ? raw.senderRole
        : 'client',
    text: String(raw.text || ''),
    sentAt: String(raw.sentAtIso || new Date().toISOString()),
    readByOwner: typeof raw.readByOwner === 'boolean' ? raw.readByOwner : undefined,
    readByClient: typeof raw.readByClient === 'boolean' ? raw.readByClient : undefined,
  };
}

function deserializePartner(raw: Record<string, unknown>): BusinessPartner {
  return {
    id: String(raw.id || ''),
    businessName: String(raw.businessName || ''),
    category: (raw.category as BusinessPartner['category']) || 'Other',
    contactPerson: String(raw.contactPerson || ''),
    email: typeof raw.email === 'string' ? raw.email : undefined,
    phone: String(raw.phone || ''),
    whatsapp: typeof raw.whatsapp === 'string' ? raw.whatsapp : undefined,
    country: String(raw.country || 'Uganda'),
    location: String(raw.location || ''),
    status: (raw.status as BusinessPartner['status']) || 'Active',
    commissionRatePct: typeof raw.commissionRatePct === 'number' ? raw.commissionRatePct : 10,
    referralsCount: typeof raw.referralsCount === 'number' ? raw.referralsCount : 0,
    totalRevenueUsd: typeof raw.totalRevenueUsd === 'number' ? raw.totalRevenueUsd : 0,
    paidOutUsd: typeof raw.paidOutUsd === 'number' ? raw.paidOutUsd : 0,
    onboardedDate: String(raw.onboardedDate || new Date().toISOString().slice(0, 10)),
    nextFollowUpDate:
      typeof raw.nextFollowUpDate === 'string' ? raw.nextFollowUpDate : undefined,
    managedByEmail:
      typeof raw.managedByEmail === 'string' ? raw.managedByEmail : undefined,
    notes: typeof raw.notes === 'string' ? raw.notes : undefined,
    transactions: Array.isArray(raw.transactions)
      ? (raw.transactions as BusinessPartner['transactions'])
      : [],
    createdAt: String(raw.createdAtIso || new Date().toISOString()),
    updatedAt: String(raw.updatedAtIso || raw.createdAtIso || new Date().toISOString()),
  };
}

async function readCollectionDocs<T>(
  colPath: string,
  mapper: (raw: Record<string, unknown>) => T,
  omitKeys?: Set<string>
): Promise<T[]> {
  const db = getFirestoreDb();
  try {
    const snap = await getDocs(collection(db, colPath));
    const list: T[] = [];
    for (const d of snap.docs) {
      const data = d.data() as Record<string, unknown>;
      const fullPath = `${colPath}/${d.id}`;
      if (data.createdAt instanceof Timestamp) {
        createdAtTimestampCache.set(fullPath, data.createdAt);
      }
      if (typeof data.uid === 'string' && data.uid.trim()) {
        docUidsCache.set(fullPath, data.uid.trim());
      }
      const fp = computeDocFingerprint(data, omitKeys);
      if (fp) {
        cloudDocFingerprintCache.set(fullPath, fp);
      }
      list.push(mapper(data));
    }
    return list;
  } catch (error) {
    console.warn(`Firestore read fallback for ${colPath}:`, error);
    return [];
  }
}

// --- Public Reads & Real-Time Subscriptions ---

export async function fetchPublicCatalogFromFirestore(): Promise<PublicFirestoreCatalog> {
  const db = getFirestoreDb();
  const [incomingEvents, packages, organizerOffers, reviews, siteConfigs] = await Promise.all([
    readCollectionDocs('incomingEvents', deserializeIncomingEvent),
    readCollectionDocs('packages', deserializePackage),
    readCollectionDocs('organizerOffers', deserializeOrganizerOffer),
    readCollectionDocs('reviews', deserializeReview),
    (async () => {
      try {
        const snap = await getDocs(collection(db, 'siteConfig'));
        const map = new Map<string, Record<string, unknown>>();
        for (const d of snap.docs) {
          const data = d.data() as Record<string, unknown>;
          const fullPath = `siteConfig/${d.id}`;
          if (data.createdAt instanceof Timestamp) {
            createdAtTimestampCache.set(fullPath, data.createdAt);
          }
          const fp = computeDocFingerprint(
            data,
            d.id === 'catalogMeta' ? new Set(['updatedAtIso']) : undefined
          );
          if (fp) {
            cloudDocFingerprintCache.set(fullPath, fp);
          }
          if (data.payload && typeof data.payload === 'object') {
            map.set(d.id, data.payload as Record<string, unknown>);
          }
        }
          return map;
      } catch (error) {
        console.warn('Firestore siteConfig read fallback:', error);
        return new Map<string, Record<string, unknown>>();
      }
    })(),
  ]);

  const safeIncomingEvents = Array.isArray(incomingEvents) ? incomingEvents : [];
  const safePackages = Array.isArray(packages) ? packages : [];
  const safeOrganizerOffers = Array.isArray(organizerOffers) ? organizerOffers : [];
  const safeReviews = Array.isArray(reviews) ? reviews : [];

  const pricing = siteConfigs.get('pricing') as OwnerPricingConfig | undefined;
  const paymentSettings = siteConfigs.get('paymentSettings') as OwnerPaymentSettings | undefined;
  const contactDesk = siteConfigs.get('contactInfo') as ContactDeskConfig | undefined;
  const ticketDesign = siteConfigs.get('ticketDesign') as TicketDesignConfig | undefined;
  const savedDesignsDoc = siteConfigs.get('savedTicketDesigns') as
    | { items?: SavedTicketDesign[] }
    | undefined;
  const catalogMeta = siteConfigs.get('catalogMeta') as CatalogMetaPayload | undefined;

  return {
    incomingEvents: safeIncomingEvents.filter((ev) => !STARTER_UNAUTHORED_EVENT_IDS.includes(ev.id)),
    packages: safePackages,
    organizerOffers: safeOrganizerOffers.filter((o) => !STARTER_UNAUTHORED_OFFER_IDS.includes(o.id)),
    reviews: safeReviews,
    pricingConfig: pricing,
    paymentSettings,
    contactDesk,
    ticketDesign,
    savedTicketDesigns: savedDesignsDoc?.items,
    catalogMeta,
  };
}

export async function searchOrganiserTripsInFirestore(
  searchText: string,
  options?: {
    scope?: 'all' | 'packages' | 'offers' | 'events';
    type?: 'all' | 'trip' | 'adventure';
  }
): Promise<{
  packages: SafariPackage[];
  offers: OrganizerTripOffer[];
  events: IncomingEvent[];
}> {
  const qLower = searchText.trim().toLowerCase();
  if (!qLower) {
    return { packages: [], offers: [], events: [] };
  }

  const db = getFirestoreDb();
  const scope = options?.scope ?? 'all';
  const typeFilter = options?.type ?? 'all';
  const includePackages = scope === 'all' || scope === 'packages';
  const includeOffers = scope === 'all' || scope === 'offers';
  const includeEvents = scope === 'all' || scope === 'events';

  const matchesText = (...fields: Array<string | undefined>) =>
    fields.some((f) => typeof f === 'string' && f.toLowerCase().includes(qLower));

  const readPostedCollection = async <T>(
    colPath: string,
    mapper: (raw: Record<string, unknown>) => T
  ): Promise<T[]> => {
    try {
      const qRef = query(
        collection(db, colPath),
        where('createdByRole', 'in', ['organiser', 'owner'])
      );
      const snap = await getDocs(qRef);
      const list: T[] = [];
      for (const d of snap.docs) {
        list.push(mapper(d.data() as Record<string, unknown>));
      }
      return list;
    } catch (error) {
      console.warn(`Firestore search fallback for ${colPath}:`, error);
      return [];
    }
  };

  const [rawPackages, rawOffers, rawEvents] = await Promise.all([
    includePackages ? readPostedCollection('packages', deserializePackage) : Promise.resolve([]),
    includeOffers ? readPostedCollection('organizerOffers', deserializeOrganizerOffer) : Promise.resolve([]),
    includeEvents ? readPostedCollection('incomingEvents', deserializeIncomingEvent) : Promise.resolve([]),
  ]);

  const isPostedByCreator = (item: {
    createdByRole?: string;
    organizerId?: string;
    organiserId?: string;
  }) =>
    item.createdByRole === 'owner' ||
    (item.createdByRole === 'organiser' && Boolean(item.organiserId || item.organizerId));

  const packages = rawPackages.filter(
    (pkg) =>
      !STARTER_PACKAGE_IDS.includes(pkg.id) &&
      isPostedByCreator(pkg) &&
      (typeFilter === 'all' || pkg.packageType === typeFilter) &&
      matchesText(pkg.title, pkg.region, pkg.country, pkg.summary, pkg.category)
  );

  const offers = rawOffers.filter(
    (offer) =>
      !STARTER_UNAUTHORED_OFFER_IDS.includes(offer.id) &&
      isPostedByCreator(offer) &&
      offer.active !== false &&
      (offer.createdByRole === 'owner'
        ? offer.approvalStatus !== 'rejected'
        : offer.approvalStatus === 'approved') &&
      (typeFilter === 'all' || offer.offerType === typeFilter) &&
      matchesText(offer.title, offer.destination, offer.country, offer.summary)
  );

  const events = rawEvents.filter(
    (ev) =>
      !STARTER_UNAUTHORED_EVENT_IDS.includes(ev.id) &&
      isPostedByCreator(ev) &&
      (ev.createdByRole === 'owner'
        ? ev.approvalStatus !== 'rejected'
        : ev.approvalStatus === 'approved') &&
      (typeFilter === 'all' || ev.eventType === typeFilter) &&
      matchesText(ev.title, ev.location, ev.country, ev.summary)
  );

  return { packages, offers, events };
}

export function subscribePublicIncomingEvents(
  onUpdate: (events: IncomingEvent[]) => void
): () => void {
  const db = getFirestoreDb();
  return onSnapshot(
    collection(db, 'incomingEvents'),
    (snapshot) => {
      const list: IncomingEvent[] = [];
      for (const d of snapshot.docs) {
        if (STARTER_UNAUTHORED_EVENT_IDS.includes(d.id)) continue;
        const data = d.data() as Record<string, unknown>;
        const fullPath = `incomingEvents/${d.id}`;
        if (data.createdAt instanceof Timestamp) {
          createdAtTimestampCache.set(fullPath, data.createdAt);
        }
        const fp = computeDocFingerprint(data);
        if (fp) {
          cloudDocFingerprintCache.set(fullPath, fp);
        }
        const parsed = deserializeIncomingEvent(data);
        if (parsed.organizerId && parsed.approvalStatus !== 'approved') continue;
        if (parsed.approvalStatus === 'rejected') continue;
        list.push(parsed);
      }
      onUpdate(list);
    },
    (error) => {
      console.warn('Firestore incomingEvents subscription warning:', error);
    }
  );
}

// --- Entity Sync Writers ---

export async function syncClientProfileToFirestore(
  client: Partial<RegisteredAccount> & { email: string; name: string },
  uidOverride?: string
): Promise<void> {
  if (!isFirebaseVerifiedUser()) return;
  const currentUser = getFirebaseCurrentUser()!;
  const safeId = toFirestoreDocId(client.id || `acc_${client.email.toLowerCase()}`);
  const avatar = await shrinkImageDataUrlForFirestore(client.avatarUrl, 48_000);
  const now = new Date().toISOString();
  const payload = stripUndefined({
    id: safeId,
    uid: clampStr(uidOverride || currentUser.uid, 128),
    name: clampStr(client.name || client.email.split('@')[0], 120),
    email: clampStr(client.email.toLowerCase(), 160),
    phone: clampOptStr(client.phone, 40),
    whatsapp: clampOptStr(client.whatsapp, 40),
    avatarUrl: avatar || undefined,
    invitedByOrganizerId: clampOptStr(client.invitedByOrganizerId, 128),
    invitedByOrganizerName: clampOptStr(client.invitedByOrganizerName, 140),
    inviteCodeUsed: clampOptStr(client.inviteCodeUsed, 40),
    isLocked: Boolean(client.isLocked),
    lockedAt: clampOptStr(client.lockedAt, 64),
    lockedReason: clampOptStr(client.lockedReason, 240),
    failedLoginAttempts:
      typeof client.failedLoginAttempts === 'number' ? client.failedLoginAttempts : undefined,
    emailVerifiedAt: clampOptStr(client.emailVerifiedAt, 64),
    policiesAcceptedAt: clampOptStr(client.policiesAcceptedAt || now, 64),
    createdAtIso: clampStr(client.createdAt || now, 64),
    lastSignedInAtIso: clampStr(client.lastSignedInAt || now, 64),
  });
  await upsertDocWithTimestamps('clients', safeId, payload);
}

export async function deleteClientFromFirestore(clientId: string): Promise<void> {
  if (!isFirebaseVerifiedUser()) return;
  await safeDeleteDoc('clients', clientId);
}

export async function syncCoOwnerProfileToFirestore(
  owner: CoOwnerProfile,
  addedByEmail?: string
): Promise<void> {
  if (!isFirebaseVerifiedUser()) return;
  const safeId = toFirestoreDocId(`co_${owner.email.toLowerCase()}`);
  const avatar = await shrinkImageDataUrlForFirestore(owner.avatarUrl, 48_000);
  const now = new Date().toISOString();
  const currentUser = getFirebaseCurrentUser();
  const matchingUid =
    currentUser?.email?.toLowerCase() === owner.email.toLowerCase()
      ? currentUser.uid
      : docUidsCache.get(`coOwners/${safeId}`);

  const payload = stripUndefined({
    id: safeId,
    uid: matchingUid,
    email: clampStr(owner.email.toLowerCase(), 160),
    name: clampStr(owner.name || owner.email.split('@')[0], 120),
    phone: clampStr(owner.phone || '', 40),
    whatsapp: clampOptStr(owner.whatsapp, 40),
    avatarUrl: avatar || undefined,
    isPrimary: Boolean(owner.isPrimary),
    hasPasswordSet: Boolean(owner.hasPasswordSet),
    policiesAcceptedAt: clampOptStr(owner.policiesAcceptedAt, 64),
    addedByEmail: clampOptStr(addedByEmail, 160),
    createdAtIso: now,
    lastSignedInAtIso: owner.isCurrentUser ? now : undefined,
  });
  await upsertDocWithTimestamps(
    'coOwners',
    safeId,
    payload,
    new Set(['createdAtIso', 'lastSignedInAtIso'])
  );
}

export async function deleteCoOwnerFromFirestore(email: string): Promise<void> {
  if (!isFirebaseVerifiedUser()) return;
  await safeDeleteDoc('coOwners', `co_${email.toLowerCase()}`);
}

export async function syncOrganizerToFirestore(
  org: TripOrganizer,
  uidOverride?: string
): Promise<void> {
  if (!isFirebaseVerifiedUser()) return;
  const safeId = toFirestoreDocId(org.id);
  const avatar = await shrinkImageDataUrlForFirestore(org.avatarUrl, 48_000);
  const logo = await shrinkImageDataUrlForFirestore(org.logoUrl, 48_000);
  const now = new Date().toISOString();

  const payload = stripUndefined({
    id: safeId,
    uid: clampOptStr(uidOverride, 128),
    businessName: clampStr(org.businessName, 140),
    contactPerson: clampStr(org.contactPerson, 120),
    email: clampStr(org.email.toLowerCase(), 160),
    phone: clampStr(org.phone || '', 40),
    whatsapp: clampOptStr(org.whatsapp, 40),
    country: clampStr(org.country || 'Uganda', 60),
    location: clampStr(org.location || '', 120),
    avatarUrl: avatar || undefined,
    logoUrl: logo || undefined,
    initials: clampOptStr(org.initials, 8),
    notes: clampOptStr(org.notes, 600),
    status: org.status,
    commissionRatePct: Math.min(100, Math.max(0, Number(org.commissionRatePct) || 0)),
    commissionCollectedUsd:
      typeof org.commissionCollectedUsd === 'number' ? org.commissionCollectedUsd : 0,
    inviteCode: clampOptStr(org.inviteCode, 40),
    hasUnreadViolation: Boolean(org.hasUnreadViolation),
    kickedReason: clampOptStr(org.kickedReason, 300),
    kickedAt: clampOptStr(org.kickedAt, 64),
    approvedAt: clampOptStr(org.approvedAt, 64),
    approvedByEmail: clampOptStr(org.approvedByEmail, 160),
    policiesAcceptedAt: clampOptStr(org.policiesAcceptedAt, 64),
    dashboardDesign: org.dashboardDesign ? { ...org.dashboardDesign, logoUrl: logo || '' } : undefined,
    ticketDesign: org.ticketDesign ? { ...org.ticketDesign, logoUrl: logo || '' } : undefined,
    commissionPayments: Array.isArray(org.commissionPayments)
      ? org.commissionPayments.slice(0, 200)
      : undefined,
    violations: Array.isArray(org.violations) ? org.violations.slice(0, 200) : undefined,
    createdAtIso: clampStr(org.createdAt || now, 64),
    updatedAtIso: clampStr(org.updatedAt || now, 64),
    lastSignedInAtIso: clampOptStr(org.lastSignedInAt, 64),
  });
  await upsertDocWithTimestamps('organizers', safeId, payload);
}

export async function deleteOrganizerFromFirestore(orgId: string): Promise<void> {
  if (!isFirebaseVerifiedUser()) return;
  await safeDeleteDoc('organizers', orgId);
}

export async function syncIncomingEventToFirestore(ev: IncomingEvent): Promise<void> {
  if (!isFirebaseVerifiedUser()) return;
  const safeId = toFirestoreDocId(ev.id);
  const safeImage = await shrinkImageDataUrlForFirestore(ev.imageUrl, 140_000);
  const currentUser = getFirebaseCurrentUser();
  const now = new Date().toISOString();

  const payload = stripUndefined({
    id: safeId,
    title: clampStr(ev.title, 140),
    eventType: ev.eventType === 'trip' ? 'trip' : 'adventure',
    location: clampStr(ev.location, 120),
    country: clampStr(ev.country || 'Uganda', 60),
    eventDate: clampStr(ev.eventDate || '', 30),
    durationLabel: clampStr(ev.durationLabel || '1 Day', 60),
    durationDays: typeof ev.durationDays === 'number' ? ev.durationDays : undefined,
    priceUsd: typeof ev.priceUsd === 'number' ? ev.priceUsd : undefined,
    priceCurrency: clampOptStr(ev.priceCurrency, 10),
    priceAmount: typeof ev.priceAmount === 'number' ? ev.priceAmount : undefined,
    spotsAvailable: typeof ev.spotsAvailable === 'number' ? ev.spotsAvailable : undefined,
    pickupPoints: Array.isArray(ev.pickupPoints)
      ? ev.pickupPoints.map((p) => clampStr(p, 120)).slice(0, 20)
      : [],
    imageUrl: safeImage,
    summary: clampStr(ev.summary || '', 800),
    highlights: Array.isArray(ev.highlights)
      ? ev.highlights.map((h) => clampStr(h, 160)).slice(0, 15)
      : [],
    likesCount: Math.max(0, Number(ev.likesCount) || 0),
    organizerId: clampOptStr(ev.organizerId ? toFirestoreDocId(ev.organizerId) : undefined, 128),
    organiserId: clampOptStr(
      ev.organiserId || ev.organizerId
        ? toFirestoreDocId((ev.organiserId || ev.organizerId)!)
        : undefined,
      128
    ),
    organizerName: clampOptStr(ev.organizerName, 140),
    authorUid: currentUser?.uid,
    createdByRole:
      ev.createdByRole === 'organiser' ||
      ev.createdByRole === 'owner' ||
      ev.createdByRole === 'traveler'
        ? ev.createdByRole
        : ev.organiserId || ev.organizerId
        ? 'organiser'
        : 'owner',
    approvalStatus:
      ev.approvalStatus === 'pending' ||
      ev.approvalStatus === 'approved' ||
      ev.approvalStatus === 'rejected'
        ? ev.approvalStatus
        : ev.organizerId
        ? 'pending'
        : 'approved',
    createdAtIso: clampStr(ev.createdAt || now, 64),
    updatedAtIso: clampStr(ev.updatedAt || now, 64),
  });
  await upsertDocWithTimestamps('incomingEvents', safeId, payload);
}

export async function deleteIncomingEventFromFirestore(eventId: string): Promise<void> {
  if (!isFirebaseVerifiedUser()) return;
  await safeDeleteDoc('incomingEvents', eventId);
}

export async function syncEventLikeToFirestore(
  eventId: string,
  liked: boolean,
  profile: { email: string; name: string; phone?: string; whatsapp?: string; avatarUrl?: string }
): Promise<void> {
  if (!isFirebaseVerifiedUser()) return;
  const currentUser = getFirebaseCurrentUser()!;
  const safeEventId = toFirestoreDocId(eventId);
  const likeDocId = toFirestoreDocId(currentUser.uid);
  const colPath = `incomingEvents/${safeEventId}/likes`;

  if (!liked) {
    await safeDeleteDoc(colPath, likeDocId);
    return;
  }

  const avatar = await shrinkImageDataUrlForFirestore(profile.avatarUrl, 48_000);
  await upsertDocWithTimestamps(
    colPath,
    likeDocId,
    stripUndefined({
      uid: currentUser.uid,
      email: clampStr(currentUser.email || profile.email, 160),
      name: clampStr(profile.name, 120),
      phone: clampOptStr(profile.phone, 40),
      whatsapp: clampOptStr(profile.whatsapp, 40),
      avatarUrl: avatar || undefined,
      likedAtIso: new Date().toISOString(),
    })
  );
}

export async function syncPackageToFirestore(pkg: SafariPackage): Promise<void> {
  if (!isFirebaseVerifiedUser()) return;
  const safeId = toFirestoreDocId(pkg.id);
  const safeImage = await shrinkImageDataUrlForFirestore(pkg.imageUrl, 140_000);
  const payload = stripUndefined({
    id: safeId,
    packageType: pkg.packageType === 'trip' ? 'trip' : 'adventure',
    title: clampStr(pkg.title, 160),
    country: clampStr(pkg.country, 60),
    region: clampStr(pkg.region, 120),
    category: clampStr(pkg.category, 60),
    durationDays: Math.max(1, Number(pkg.durationDays) || 1),
    maxGuests: Math.max(0, Number(pkg.maxGuests) || 0),
    pricePerPersonUsd: Math.max(0, Number(pkg.pricePerPersonUsd) || 0),
    priceCurrency: clampOptStr(pkg.priceCurrency, 10),
    priceAmount: typeof pkg.priceAmount === 'number' ? pkg.priceAmount : undefined,
    bestSeason: clampStr(pkg.bestSeason || 'Year-round', 80),
    imageUrl: safeImage,
    imageAlt: clampStr(pkg.imageAlt || pkg.title, 200),
    summary: clampStr(pkg.summary || '', 1000),
    included: Array.isArray(pkg.included)
      ? pkg.included.map((x) => clampStr(x, 160)).slice(0, 25)
      : [],
    itinerary: Array.isArray(pkg.itinerary) ? pkg.itinerary.slice(0, 30) : [],
    organizerId: clampOptStr(pkg.organizerId ? toFirestoreDocId(pkg.organizerId) : undefined, 128),
    organiserId: clampOptStr(
      pkg.organiserId || pkg.organizerId
        ? toFirestoreDocId((pkg.organiserId || pkg.organizerId)!)
        : undefined,
      128
    ),
    organizerName: clampOptStr(pkg.organizerName, 140),
    createdByRole:
      pkg.createdByRole === 'organiser' ||
      pkg.createdByRole === 'owner' ||
      pkg.createdByRole === 'traveler'
        ? pkg.createdByRole
        : pkg.organiserId || pkg.organizerId
        ? 'organiser'
        : 'owner',
  });
  await upsertDocWithTimestamps('packages', safeId, payload);
}

export async function deletePackageFromFirestore(packageId: string): Promise<void> {
  if (!isFirebaseVerifiedUser()) return;
  await safeDeleteDoc('packages', packageId);
}

export async function syncOrganizerOfferToFirestore(offer: OrganizerTripOffer): Promise<void> {
  if (!isFirebaseVerifiedUser()) return;
  const safeId = toFirestoreDocId(offer.id);
  const safeImage = await shrinkImageDataUrlForFirestore(offer.imageUrl, 140_000);
  const now = new Date().toISOString();
  const payload = stripUndefined({
    id: safeId,
    organizerId: clampOptStr(offer.organizerId ? toFirestoreDocId(offer.organizerId) : undefined, 128),
    organiserId: clampOptStr(
      offer.organiserId || offer.organizerId
        ? toFirestoreDocId((offer.organiserId || offer.organizerId)!)
        : undefined,
      128
    ),
    organizerName: clampStr(offer.organizerName, 140),
    organizerLocation: clampOptStr(offer.organizerLocation, 120),
    createdByRole:
      offer.createdByRole === 'organiser' ||
      offer.createdByRole === 'owner' ||
      offer.createdByRole === 'traveler'
        ? offer.createdByRole
        : offer.organiserId || offer.organizerId
        ? 'organiser'
        : 'owner',
    partnerId: clampOptStr(offer.partnerId, 128),
    title: clampStr(offer.title, 160),
    offerType: offer.offerType === 'trip' ? 'trip' : 'adventure',
    destination: clampStr(offer.destination, 120),
    country: clampStr(offer.country || 'Uganda', 60),
    departureDate: clampOptStr(offer.departureDate, 30),
    durationDays: Math.max(1, Number(offer.durationDays) || 1),
    durationLabel: clampStr(offer.durationLabel || '1 Day', 60),
    pricePerPersonUsd: Math.max(0, Number(offer.pricePerPersonUsd) || 0),
    priceCurrency: clampOptStr(offer.priceCurrency, 10),
    priceAmount: typeof offer.priceAmount === 'number' ? offer.priceAmount : undefined,
    pickupPoints: Array.isArray(offer.pickupPoints)
      ? offer.pickupPoints.map((p) => clampStr(p, 120)).slice(0, 20)
      : undefined,
    spotsAvailable: typeof offer.spotsAvailable === 'number' ? offer.spotsAvailable : undefined,
    imageUrl: safeImage,
    summary: clampStr(offer.summary || '', 800),
    highlights: Array.isArray(offer.highlights)
      ? offer.highlights.map((h) => clampStr(h, 160)).slice(0, 15)
      : [],
    active: Boolean(offer.active),
    approvalStatus:
      offer.approvalStatus === 'pending' ||
      offer.approvalStatus === 'approved' ||
      offer.approvalStatus === 'rejected'
        ? offer.approvalStatus
        : offer.organizerId
        ? 'pending'
        : 'approved',
    createdAtIso: clampStr(offer.createdAt || now, 64),
    updatedAtIso: clampStr(offer.updatedAt || now, 64),
  });
  await upsertDocWithTimestamps('organizerOffers', safeId, payload);
}

export async function deleteOrganizerOfferFromFirestore(offerId: string): Promise<void> {
  if (!isFirebaseVerifiedUser()) return;
  await safeDeleteDoc('organizerOffers', offerId);
}

export async function syncBookingToFirestore(
  booking: TripBooking,
  uidOverride?: string
): Promise<void> {
  if (!isFirebaseVerifiedUser()) return;
  const currentUser = getFirebaseCurrentUser()!;
  const safeId = toFirestoreDocId(booking.id);
  const now = new Date().toISOString();
  const payload = stripUndefined({
    id: safeId,
    uid: clampStr(uidOverride || currentUser.uid, 128),
    reference: clampStr(booking.reference, 40),
    packageId: clampStr(booking.packageId, 128),
    packageTitle: clampStr(booking.packageTitle, 160),
    packageType: booking.packageType === 'trip' ? 'trip' : 'adventure',
    country: clampStr(booking.country || 'Uganda', 60),
    departureDate: clampStr(booking.departureDate || '', 30),
    durationDays: Math.max(1, Number(booking.durationDays) || 1),
    campTier: clampStr(booking.campTier || 'Bush Canvas', 60),
    guests: Math.max(1, Number(booking.guests) || 1),
    travelerName: clampStr(booking.travelerName, 120),
    travelerEmail: clampStr(booking.travelerEmail.toLowerCase(), 160),
    travelerPhone: clampOptStr(booking.travelerPhone, 40),
    travelerWhatsapp: clampOptStr(booking.travelerWhatsapp, 40),
    specialRequests: clampOptStr(booking.specialRequests, 1000),
    totalUsd: Math.max(0, Number(booking.totalUsd) || 0),
    amountPaidUsd: typeof booking.amountPaidUsd === 'number' ? booking.amountPaidUsd : 0,
    paymentStatus: clampOptStr(booking.paymentStatus, 40),
    lastPaymentMethod: clampOptStr(booking.lastPaymentMethod, 40),
    lastPaymentReceipt: clampOptStr(booking.lastPaymentReceipt, 60),
    lastPaidAt: clampOptStr(booking.lastPaidAt, 64),
    status: booking.status,
    organizerId: clampOptStr(booking.organizerId, 128),
    organizerName: clampOptStr(booking.organizerName, 140),
    organizerEmail: clampOptStr(booking.organizerEmail?.toLowerCase(), 160),
    inviteCodeUsed: clampOptStr(booking.inviteCodeUsed, 40),
    createdAtIso: clampStr(booking.createdAt || now, 64),
  });
  await upsertDocWithTimestamps('bookings', safeId, payload);
}

export async function deleteBookingFromFirestore(bookingId: string): Promise<void> {
  if (!isFirebaseVerifiedUser()) return;
  await safeDeleteDoc('bookings', bookingId);
}

export async function syncPaymentToFirestore(
  payment: SitePayment,
  uidOverride?: string
): Promise<void> {
  if (!isFirebaseVerifiedUser()) return;
  const currentUser = getFirebaseCurrentUser()!;
  const safeId = toFirestoreDocId(payment.id);
  const now = new Date().toISOString();
  const payload = stripUndefined({
    id: safeId,
    uid: clampStr(uidOverride || currentUser.uid, 128),
    receiptNumber: clampStr(payment.receiptNumber, 60),
    kind: payment.kind === 'commission' ? 'commission' : 'booking',
    bookingId: clampOptStr(payment.bookingId ? toFirestoreDocId(payment.bookingId) : undefined, 128),
    bookingReference: clampOptStr(payment.bookingReference, 40),
    packageTitle: clampOptStr(payment.packageTitle, 160),
    organizerId: clampOptStr(payment.organizerId, 128),
    organizerName: clampOptStr(payment.organizerName, 140),
    payerName: clampStr(payment.payerName, 120),
    payerEmail: clampStr(payment.payerEmail.toLowerCase(), 160),
    payerPhone: clampOptStr(payment.payerPhone, 40),
    method: clampStr(payment.method, 40),
    currency: clampStr(payment.currency, 10),
    amountPaid: Math.max(0, Number(payment.amountPaid) || 0),
    amountUsd: Math.max(0, Number(payment.amountUsd) || 0),
    commissionUsd: Math.max(0, Number(payment.commissionUsd) || 0),
    organizerNetUsd: Math.max(0, Number(payment.organizerNetUsd) || 0),
    status: payment.status,
    providerRef: clampStr(payment.providerRef || '', 120),
    cardBrand: clampOptStr(payment.cardBrand, 40),
    cardLast4: clampOptStr(payment.cardLast4, 8),
    gatewayMode: payment.gatewayMode || 'merchant_direct',
    note: clampOptStr(payment.note, 400),
    verifiedByEmail: clampOptStr(payment.verifiedByEmail, 160),
    verifiedAt: clampOptStr(payment.verifiedAt, 64),
    createdAtIso: clampStr(payment.createdAt || now, 64),
  });
  await upsertDocWithTimestamps('payments', safeId, payload);
}

export async function syncTicketToFirestore(
  ticket: SafariTicket,
  uidOverride?: string
): Promise<void> {
  if (!isFirebaseVerifiedUser()) return;
  const safeId = toFirestoreDocId(ticket.id);
  const logo = await shrinkImageDataUrlForFirestore(ticket.organizerLogoUrl, 48_000);
  const now = new Date().toISOString();
  const payload = stripUndefined({
    id: safeId,
    uid: clampOptStr(uidOverride, 128),
    ticketCode: clampStr(ticket.ticketCode, 40),
    qrToken: clampStr(ticket.qrToken, 120),
    bookingId: clampOptStr(ticket.bookingId, 128),
    bookingReference: clampOptStr(ticket.bookingReference, 40),
    packageId: clampOptStr(ticket.packageId, 128),
    packageTitle: clampStr(ticket.packageTitle, 160),
    packageType: ticket.packageType === 'trip' ? 'trip' : 'adventure',
    country: clampOptStr(ticket.country, 60),
    departureDate: clampStr(ticket.departureDate || '', 30),
    holderName: clampStr(ticket.holderName, 120),
    secondaryHolderName: clampOptStr(ticket.secondaryHolderName, 120),
    holderEmail: clampOptStr(ticket.holderEmail?.toLowerCase(), 160),
    holderPhone: clampOptStr(ticket.holderPhone, 40),
    holderWhatsapp: clampOptStr(ticket.holderWhatsapp, 40),
    guestsCount: Math.max(1, Number(ticket.guestsCount) || 1),
    guestsList: Array.isArray(ticket.guestsList) ? ticket.guestsList.slice(0, 60) : undefined,
    batchId: clampOptStr(ticket.batchId, 80),
    batchIndex: typeof ticket.batchIndex === 'number' ? ticket.batchIndex : undefined,
    batchTotal: typeof ticket.batchTotal === 'number' ? ticket.batchTotal : undefined,
    paymentStatus: clampStr(ticket.paymentStatus || 'Paid', 40),
    paymentCurrency: clampOptStr(ticket.paymentCurrency, 10),
    totalAmount: typeof ticket.totalAmount === 'number' ? ticket.totalAmount : undefined,
    amountPaid: typeof ticket.amountPaid === 'number' ? ticket.amountPaid : undefined,
    balanceAmount: typeof ticket.balanceAmount === 'number' ? ticket.balanceAmount : undefined,
    ticketTier: clampOptStr(ticket.ticketTier, 30),
    status: ticket.status,
    designId: clampOptStr(ticket.designId, 80),
    notes: clampOptStr(ticket.notes, 600),
    organizerId: clampOptStr(ticket.organizerId ? toFirestoreDocId(ticket.organizerId) : undefined, 128),
    organizerName: clampOptStr(ticket.organizerName, 140),
    organizerEmail: clampOptStr(ticket.organizerEmail?.toLowerCase(), 160),
    organizerPhone: clampOptStr(ticket.organizerPhone, 40),
    organizerInitials: clampOptStr(ticket.organizerInitials, 8),
    organizerLogoUrl: logo || undefined,
    usedAt: clampOptStr(ticket.usedAt, 64),
    usedByDeviceId: clampOptStr(ticket.usedByDeviceId, 128),
    usedByDeviceName: clampOptStr(ticket.usedByDeviceName, 120),
    scanHistory: Array.isArray(ticket.scanHistory) ? ticket.scanHistory.slice(0, 50) : undefined,
    issuedAtIso: clampStr(ticket.createdAt || now, 64),
  });
  await upsertDocWithTimestamps('tickets', safeId, payload);
}

export async function deleteTicketFromFirestore(ticketId: string): Promise<void> {
  if (!isFirebaseVerifiedUser()) return;
  await safeDeleteDoc('tickets', ticketId);
}

export async function syncReviewToFirestore(
  review: TripReview,
  uidOverride?: string
): Promise<void> {
  if (!isFirebaseVerifiedUser()) return;
  const currentUser = getFirebaseCurrentUser()!;
  const safeId = toFirestoreDocId(review.id);
  const now = new Date().toISOString();
  const payload = stripUndefined({
    id: safeId,
    uid: clampStr(uidOverride || currentUser.uid, 128),
    tripId: clampStr(review.tripId, 128),
    tripTitle: clampStr(review.tripTitle, 160),
    bookingId: clampStr(toFirestoreDocId(review.bookingId), 128),
    organizerId: clampOptStr(review.organizerId, 128),
    organizerName: clampOptStr(review.organizerName, 140),
    travelerName: clampStr(review.travelerName, 120),
    rating: Math.min(5, Math.max(1, Number(review.rating) || 5)),
    comment: clampStr(review.comment, 1200),
    createdAtIso: clampStr(review.createdAt || now, 64),
    updatedAtIso: clampStr(review.updatedAt || now, 64),
  });
  await upsertDocWithTimestamps('reviews', safeId, payload);
}

export async function deleteReviewFromFirestore(reviewId: string): Promise<void> {
  if (!isFirebaseVerifiedUser()) return;
  await safeDeleteDoc('reviews', reviewId);
}

export async function syncInquiryToFirestore(
  inq: ContactInquiry,
  uidOverride?: string
): Promise<void> {
  if (!isFirebaseVerifiedUser()) return;
  const currentUser = getFirebaseCurrentUser()!;
  const safeId = toFirestoreDocId(inq.id);
  const now = new Date().toISOString();
  const payload = stripUndefined({
    id: safeId,
    uid: clampStr(uidOverride || currentUser.uid, 128),
    name: clampStr(inq.name, 120),
    email: clampStr(inq.email.toLowerCase(), 160),
    phone: clampOptStr(inq.phone, 40),
    whatsapp: clampOptStr(inq.whatsapp, 40),
    inquiryType: clampOptStr(inq.inquiryType, 60),
    destination: clampStr(inq.destination || 'General', 160),
    travelMonth: clampStr(inq.travelMonth || '', 60),
    groupSize: Math.max(0, Number(inq.groupSize) || 0),
    message: clampStr(inq.message || '', 1200),
    organizerId: clampOptStr(inq.organizerId, 128),
    targetTravelerEmail: clampOptStr(inq.targetTravelerEmail, 160),
    targetTravelerName: clampOptStr(inq.targetTravelerName, 120),
    targetOfferId: clampOptStr(inq.targetOfferId, 128),
    targetTripTitle: clampOptStr(inq.targetTripTitle, 160),
    connectionStatus: clampOptStr(inq.connectionStatus, 40),
    read: Boolean(inq.read),
    submittedAtIso: clampStr(inq.submittedAt || now, 64),
  });
  await upsertDocWithTimestamps('inquiries', safeId, payload);
}

export async function deleteInquiryFromFirestore(inquiryId: string): Promise<void> {
  if (!isFirebaseVerifiedUser()) return;
  await safeDeleteDoc('inquiries', inquiryId);
}

export async function syncChatMessageToFirestore(
  msg: DirectChatMessage,
  uidOverride?: string
): Promise<void> {
  if (!isFirebaseVerifiedUser()) return;
  const currentUser = getFirebaseCurrentUser()!;
  const safeId = toFirestoreDocId(msg.id);
  const now = new Date().toISOString();
  const payload = stripUndefined({
    id: safeId,
    uid: clampStr(uidOverride || currentUser.uid, 128),
    clientEmail: clampStr(msg.clientEmail.toLowerCase(), 160),
    clientName: clampStr(msg.clientName, 120),
    senderRole: msg.senderRole,
    text: clampStr(msg.text, 1200),
    sentAtIso: clampStr(msg.sentAt || now, 64),
    readByOwner: typeof msg.readByOwner === 'boolean' ? msg.readByOwner : undefined,
    readByClient: typeof msg.readByClient === 'boolean' ? msg.readByClient : undefined,
  });
  await upsertDocWithTimestamps('chatMessages', safeId, payload);
}

export async function syncPartnerToFirestore(partner: BusinessPartner): Promise<void> {
  if (!isFirebaseVerifiedUser()) return;
  const safeId = toFirestoreDocId(partner.id);
  const now = new Date().toISOString();
  const payload = stripUndefined({
    id: safeId,
    businessName: clampStr(partner.businessName, 140),
    category: clampStr(partner.category, 60),
    contactPerson: clampStr(partner.contactPerson, 120),
    email: clampOptStr(partner.email?.toLowerCase(), 160),
    phone: clampStr(partner.phone || '', 40),
    whatsapp: clampOptStr(partner.whatsapp, 40),
    country: clampStr(partner.country || 'Uganda', 60),
    location: clampStr(partner.location || '', 120),
    status: partner.status,
    commissionRatePct: Math.min(100, Math.max(0, Number(partner.commissionRatePct) || 0)),
    referralsCount: typeof partner.referralsCount === 'number' ? partner.referralsCount : 0,
    totalRevenueUsd: Number(partner.totalRevenueUsd) || 0,
    paidOutUsd: Number(partner.paidOutUsd) || 0,
    onboardedDate: clampStr(partner.onboardedDate || now.slice(0, 10), 64),
    nextFollowUpDate: clampOptStr(partner.nextFollowUpDate, 64),
    managedByEmail: clampOptStr(partner.managedByEmail, 160),
    notes: clampOptStr(partner.notes, 1000),
    transactions: Array.isArray(partner.transactions) ? partner.transactions.slice(0, 200) : [],
    createdAtIso: clampStr(partner.createdAt || now, 64),
    updatedAtIso: clampStr(partner.updatedAt || now, 64),
  });
  await upsertDocWithTimestamps('partners', safeId, payload);
}

export async function deletePartnerFromFirestore(partnerId: string): Promise<void> {
  if (!isFirebaseVerifiedUser()) return;
  await safeDeleteDoc('partners', partnerId);
}

export async function saveSiteConfigDocToFirestore(
  configId:
    | 'pricing'
    | 'paymentSettings'
    | 'contactInfo'
    | 'ticketDesign'
    | 'savedTicketDesigns'
    | 'catalogMeta',
  payloadData: Record<string, unknown>
): Promise<void> {
  if (!isFirebaseVerifiedUser()) return;
  let safePayload = payloadData;
  if (configId === 'ticketDesign') {
    const raw = payloadData as unknown as TicketDesignConfig;
    const logoUrl = await shrinkImageDataUrlForFirestore(raw.logoUrl, 48_000);
    const bannerImageUrl = await shrinkImageDataUrlForFirestore(raw.bannerImageUrl, 96_000);
    safePayload = stripUndefined({
      ...raw,
      logoUrl,
      bannerImageUrl: bannerImageUrl || undefined,
    });
  } else if (configId === 'savedTicketDesigns' && Array.isArray(payloadData.items)) {
    const rawItems = payloadData.items as SavedTicketDesign[];
    const safeItems = await Promise.all(
      rawItems.slice(0, 6).map(async (item) => {
        const logoUrl = await shrinkImageDataUrlForFirestore(item.design?.logoUrl, 28_000);
        const bannerImageUrl = await shrinkImageDataUrlForFirestore(
          item.design?.bannerImageUrl,
          28_000
        );
        return stripUndefined({
          ...item,
          design: stripUndefined({
            ...item.design,
            logoUrl,
            bannerImageUrl: bannerImageUrl || undefined,
          }),
        });
      })
    );
    safePayload = { items: safeItems };
  }

  await upsertDocWithTimestamps(
    'siteConfig',
    configId,
    {
      id: configId,
      payload: stripUndefined(safePayload),
    },
    configId === 'catalogMeta' ? new Set(['updatedAtIso']) : undefined
  );
}

export async function grantAdminRoleInFirestore(
  targetUid: string,
  targetEmail: string
): Promise<void> {
  const currentUser = getFirebaseCurrentUser();
  if (!currentUser?.email || !currentUser.emailVerified) return;
  const safeUid = toFirestoreDocId(targetUid);
  await upsertDocWithTimestamps('admins', safeUid, {
    uid: safeUid,
    email: clampStr(targetEmail.toLowerCase(), 160),
    grantedByEmail: clampStr(currentUser.email.toLowerCase(), 160),
  });
}

export async function revokeAdminRoleInFirestore(targetUid: string): Promise<void> {
  if (!isFirebaseVerifiedUser()) return;
  await safeDeleteDoc('admins', targetUid);
}

// --- New Helper Collections (Public Invites, Public Passes, Scanner Devices, Organiser Invites) ---

function deserializeScannerDevice(raw: Record<string, unknown>): ScannerDevice {
  return {
    id: String(raw.id || ''),
    name: String(raw.name || 'Gate Scanner'),
    deviceCode: String(raw.deviceCode || ''),
    active: Boolean(raw.active),
    createdAt: String(raw.createdAtIso || new Date().toISOString()),
    lastUsedAt: typeof raw.lastUsedAt === 'string' ? raw.lastUsedAt : undefined,
    scanCount: typeof raw.scanCount === 'number' ? raw.scanCount : 0,
  };
}

function deserializeOrganizerInvite(raw: Record<string, unknown>): InvitedClientSummary {
  return {
    id: String(raw.clientId || raw.id || ''),
    name: String(raw.name || ''),
    email: String(raw.email || '').toLowerCase(),
    phone: typeof raw.phone === 'string' ? raw.phone : undefined,
    whatsapp: typeof raw.whatsapp === 'string' ? raw.whatsapp : undefined,
    inviteCodeUsed: typeof raw.inviteCodeUsed === 'string' ? raw.inviteCodeUsed : undefined,
    createdAt: String(raw.createdAtIso || new Date().toISOString()),
    lastSignedInAt: String(raw.lastSignedInAtIso || raw.createdAtIso || new Date().toISOString()),
  };
}

export async function syncPublicInviteToFirestore(org: TripOrganizer): Promise<void> {
  if (!isFirebaseVerifiedUser() || !org.inviteCode || org.status !== 'approved') return;
  const cleanCode = org.inviteCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (!cleanCode) return;
  const logo = await shrinkImageDataUrlForFirestore(
    org.logoUrl || org.dashboardDesign?.logoUrl || org.avatarUrl,
    48_000
  );
  await upsertDocWithTimestamps('publicInvites', cleanCode, {
    code: cleanCode,
    organizerId: toFirestoreDocId(org.id),
    businessName: clampStr(org.businessName, 140),
    location: clampStr(org.location || '', 120),
    country: clampStr(org.country || 'Uganda', 60),
    logoUrl: logo || undefined,
    initials: clampStr(getOrganizerInitials(org.businessName, org.initials), 8),
  });
}

export async function deletePublicInviteFromFirestore(inviteCode: string): Promise<void> {
  if (!isFirebaseVerifiedUser() || !inviteCode) return;
  const cleanCode = inviteCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (!cleanCode) return;
  await safeDeleteDoc('publicInvites', cleanCode);
}

export async function lookupPublicInviteInFirestore(
  code: string
): Promise<PublicInvitePayload | null> {
  const cleanCode = code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (!cleanCode) return null;
  const db = getFirestoreDb();
  try {
    const snap = await getDoc(doc(db, 'publicInvites', toFirestoreDocId(cleanCode)));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return {
      code: String(data.code || cleanCode),
      organizerId: String(data.organizerId || ''),
      businessName: String(data.businessName || ''),
      location: String(data.location || ''),
      country: String(data.country || 'Uganda'),
      logoUrl: typeof data.logoUrl === 'string' ? data.logoUrl : undefined,
      initials: String(data.initials || 'ORG'),
    };
  } catch {
    return null;
  }
}

export async function syncPublicPassToFirestore(ticket: SafariTicket): Promise<void> {
  if (!isFirebaseVerifiedUser() || !ticket.qrToken) return;
  const safeId = toFirestoreDocId(ticket.qrToken);
  const logo = await shrinkImageDataUrlForFirestore(ticket.organizerLogoUrl, 48_000);
  await upsertDocWithTimestamps('publicPasses', safeId, {
    id: safeId,
    ticketId: toFirestoreDocId(ticket.id),
    ticketCode: clampStr(ticket.ticketCode, 40),
    qrToken: clampStr(ticket.qrToken, 120),
    packageTitle: clampStr(ticket.packageTitle, 160),
    packageType: ticket.packageType === 'trip' ? 'trip' : 'adventure',
    country: clampOptStr(ticket.country, 60) ?? 'Uganda',
    departureDate: clampStr(ticket.departureDate || '', 30),
    holderName: clampStr(ticket.holderName, 120),
    secondaryHolderName: clampOptStr(ticket.secondaryHolderName, 120),
    guestsCount: Math.max(1, Number(ticket.guestsCount) || 1),
    guestsList: Array.isArray(ticket.guestsList) ? ticket.guestsList.slice(0, 60) : undefined,
    batchIndex: typeof ticket.batchIndex === 'number' ? ticket.batchIndex : undefined,
    batchTotal: typeof ticket.batchTotal === 'number' ? ticket.batchTotal : undefined,
    paymentStatus: clampStr(ticket.paymentStatus || 'Paid', 40),
    paymentCurrency: clampOptStr(ticket.paymentCurrency, 10),
    totalAmount: typeof ticket.totalAmount === 'number' ? ticket.totalAmount : undefined,
    amountPaid: typeof ticket.amountPaid === 'number' ? ticket.amountPaid : undefined,
    balanceAmount: typeof ticket.balanceAmount === 'number' ? ticket.balanceAmount : undefined,
    ticketTier: clampOptStr(ticket.ticketTier, 30),
    status: ticket.status,
    designId: clampOptStr(ticket.designId, 80),
    usedAt: clampOptStr(ticket.usedAt, 64),
    bookingReference: clampOptStr(ticket.bookingReference, 40),
    organizerId: clampOptStr(ticket.organizerId ? toFirestoreDocId(ticket.organizerId) : undefined, 128),
    organizerName: clampOptStr(ticket.organizerName, 140),
    organizerInitials: clampOptStr(ticket.organizerInitials, 8),
    organizerPhone: clampOptStr(ticket.organizerPhone, 40),
    organizerEmail: clampOptStr(ticket.organizerEmail?.toLowerCase(), 160),
    organizerLogoUrl: logo || undefined,
  });
}

export async function deletePublicPassFromFirestore(qrToken: string): Promise<void> {
  if (!isFirebaseVerifiedUser() || !qrToken) return;
  await safeDeleteDoc('publicPasses', qrToken);
}

export async function fetchPublicPassFromFirestore(
  tokenOrCode: string
): Promise<PublicPassRecord | null> {
  const clean = tokenOrCode.trim();
  if (!clean) return null;
  const db = getFirestoreDb();
  const mapPass = (data: Record<string, unknown>): PublicPassRecord => ({
    id: String(data.id || ''),
    ticketId: String(data.ticketId || ''),
    ticketCode: String(data.ticketCode || ''),
    qrToken: String(data.qrToken || ''),
    packageTitle: String(data.packageTitle || ''),
    packageType: data.packageType === 'trip' ? 'trip' : 'adventure',
    country: String(data.country || 'Uganda'),
    departureDate: String(data.departureDate || ''),
    holderName: String(data.holderName || ''),
    secondaryHolderName:
      typeof data.secondaryHolderName === 'string' ? data.secondaryHolderName : undefined,
    guestsCount: typeof data.guestsCount === 'number' ? data.guestsCount : 1,
    guestsList: Array.isArray(data.guestsList)
      ? (data.guestsList as TicketGuestEntry[])
      : undefined,
    batchIndex: typeof data.batchIndex === 'number' ? data.batchIndex : undefined,
    batchTotal: typeof data.batchTotal === 'number' ? data.batchTotal : undefined,
    paymentStatus: (data.paymentStatus as PublicPassRecord['paymentStatus']) || 'Paid',
    paymentCurrency:
      typeof data.paymentCurrency === 'string'
        ? (data.paymentCurrency as CurrencyCode)
        : undefined,
    totalAmount: typeof data.totalAmount === 'number' ? data.totalAmount : undefined,
    amountPaid: typeof data.amountPaid === 'number' ? data.amountPaid : undefined,
    balanceAmount: typeof data.balanceAmount === 'number' ? data.balanceAmount : undefined,
    ticketTier:
      typeof data.ticketTier === 'string' ? (data.ticketTier as TicketTier) : undefined,
    status:
      data.status === 'used' || data.status === 'revoked' ? data.status : 'approved',
    designId: typeof data.designId === 'string' ? data.designId : undefined,
    usedAt: typeof data.usedAt === 'string' ? data.usedAt : undefined,
    bookingReference:
      typeof data.bookingReference === 'string' ? data.bookingReference : undefined,
    organizerId: typeof data.organizerId === 'string' ? data.organizerId : undefined,
    organizerName: typeof data.organizerName === 'string' ? data.organizerName : undefined,
    organizerInitials:
      typeof data.organizerInitials === 'string' ? data.organizerInitials : undefined,
    organizerPhone: typeof data.organizerPhone === 'string' ? data.organizerPhone : undefined,
    organizerEmail: typeof data.organizerEmail === 'string' ? data.organizerEmail : undefined,
    organizerLogoUrl:
      typeof data.organizerLogoUrl === 'string' ? data.organizerLogoUrl : undefined,
  });

  try {
    const directSnap = await getDoc(doc(db, 'publicPasses', toFirestoreDocId(clean)));
    if (directSnap.exists()) {
      return mapPass(directSnap.data() as Record<string, unknown>);
    }
    const upper = clean.toUpperCase();
    const byCodeSnap = await getDocs(
      query(collection(db, 'publicPasses'), where('ticketCode', '==', upper), limit(1))
    );
    if (!byCodeSnap.empty) {
      return mapPass(byCodeSnap.docs[0].data() as Record<string, unknown>);
    }
  } catch {
    // Pass lookup failed or not found
  }
  return null;
}

export async function syncScannerDeviceToFirestore(device: ScannerDevice): Promise<void> {
  if (!isFirebaseVerifiedUser()) return;
  const safeId = toFirestoreDocId(device.id);
  const now = new Date().toISOString();
  await upsertDocWithTimestamps('scannerDevices', safeId, {
    id: safeId,
    name: clampStr(device.name, 120),
    deviceCode: clampStr(device.deviceCode, 40),
    active: Boolean(device.active),
    scanCount: Math.max(0, Number(device.scanCount) || 0),
    lastUsedAt: clampOptStr(device.lastUsedAt, 64),
    createdAtIso: clampStr(device.createdAt || now, 64),
  });
}

export async function deleteScannerDeviceFromFirestore(deviceId: string): Promise<void> {
  if (!isFirebaseVerifiedUser()) return;
  await safeDeleteDoc('scannerDevices', deviceId);
}

export async function fetchScannerDevicesFromFirestore(): Promise<ScannerDevice[]> {
  return readCollectionDocs('scannerDevices', deserializeScannerDevice);
}

export async function syncOrganizerInviteToFirestore(
  organizerId: string,
  account: RegisteredAccount
): Promise<void> {
  if (!isFirebaseVerifiedUser() || !organizerId || !account.inviteCodeUsed) return;
  const cleanCode = account.inviteCodeUsed.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (!cleanCode) return;
  const safeOrgId = toFirestoreDocId(organizerId);
  const safeClientId = toFirestoreDocId(account.id);
  const docId = toFirestoreDocId(`${safeOrgId}_${safeClientId}`);
  const now = new Date().toISOString();
  await upsertDocWithTimestamps('organizerInvites', docId, {
    id: docId,
    organizerId: safeOrgId,
    clientId: safeClientId,
    name: clampStr(account.name, 120),
    email: clampStr(account.email.toLowerCase(), 160),
    phone: clampOptStr(account.phone, 40),
    whatsapp: clampOptStr(account.whatsapp, 40),
    inviteCodeUsed: cleanCode,
    createdAtIso: clampStr(account.createdAt || now, 64),
    lastSignedInAtIso: clampStr(account.lastSignedInAt || now, 64),
  });
}

export async function deleteOrganizerInviteFromFirestore(
  organizerId: string,
  clientId: string
): Promise<void> {
  if (!isFirebaseVerifiedUser() || !organizerId || !clientId) return;
  const docId = toFirestoreDocId(`${toFirestoreDocId(organizerId)}_${toFirestoreDocId(clientId)}`);
  await safeDeleteDoc('organizerInvites', docId);
}

export async function updateBookingFieldsInFirestore(
  bookingId: string,
  fields: Record<string, unknown>
): Promise<void> {
  if (!isFirebaseVerifiedUser()) return;
  const db = getFirestoreDb();
  const safeId = toFirestoreDocId(bookingId);
  try {
    await updateDoc(doc(db, 'bookings', safeId), {
      ...stripUndefined(fields),
      updatedAt: serverTimestamp(),
    });
    cloudDocFingerprintCache.delete(`bookings/${safeId}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `bookings/${safeId}`);
  }
}

export async function updateInquiryReadInFirestore(
  inquiryId: string,
  read = true
): Promise<void> {
  if (!isFirebaseVerifiedUser()) return;
  const db = getFirestoreDb();
  const safeId = toFirestoreDocId(inquiryId);
  try {
    await updateDoc(doc(db, 'inquiries', safeId), {
      read,
      updatedAt: serverTimestamp(),
    });
    cloudDocFingerprintCache.delete(`inquiries/${safeId}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `inquiries/${safeId}`);
  }
}

export async function updateChatReadInFirestore(
  messageId: string,
  field: 'readByOwner' | 'readByClient'
): Promise<void> {
  if (!isFirebaseVerifiedUser()) return;
  const db = getFirestoreDb();
  const safeId = toFirestoreDocId(messageId);
  try {
    await updateDoc(doc(db, 'chatMessages', safeId), {
      [field]: true,
      updatedAt: serverTimestamp(),
    });
    cloudDocFingerprintCache.delete(`chatMessages/${safeId}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `chatMessages/${safeId}`);
  }
}

export async function updateEventLikesCountInFirestore(
  eventId: string,
  likesCount: number
): Promise<void> {
  if (!isFirebaseVerifiedUser()) return;
  const db = getFirestoreDb();
  const safeId = toFirestoreDocId(eventId);
  try {
    await updateDoc(doc(db, 'incomingEvents', safeId), {
      likesCount: Math.max(0, Math.round(likesCount)),
      updatedAt: serverTimestamp(),
    });
    cloudDocFingerprintCache.delete(`incomingEvents/${safeId}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `incomingEvents/${safeId}`);
  }
}

// --- Scoped Identity & Snapshot Queries ---

export async function fetchAdminGrantExistsInFirestore(uid: string): Promise<boolean> {
  if (!uid) return false;
  const db = getFirestoreDb();
  try {
    const snap = await getDoc(doc(db, 'admins', toFirestoreDocId(uid)));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function fetchCoOwnerByEmailInFirestore(
  email: string
): Promise<{ profile: CoOwnerProfile; uid?: string } | null> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) return null;
  const db = getFirestoreDb();
  try {
    const direct = await getDoc(doc(db, 'coOwners', toFirestoreDocId(`co_${cleanEmail}`)));
    if (direct.exists()) {
      const data = direct.data() as Record<string, unknown>;
      return {
        profile: deserializeCoOwner(data),
        uid: typeof data.uid === 'string' && data.uid.trim() ? data.uid.trim() : undefined,
      };
    }
    const qSnap = await getDocs(
      query(collection(db, 'coOwners'), where('email', '==', cleanEmail), limit(1))
    );
    if (!qSnap.empty) {
      const data = qSnap.docs[0].data() as Record<string, unknown>;
      return {
        profile: deserializeCoOwner(data),
        uid: typeof data.uid === 'string' && data.uid.trim() ? data.uid.trim() : undefined,
      };
    }
  } catch {
    // Ignore permission denied if not co-owner
  }
  return null;
}

export async function fetchOrganizerByEmailInFirestore(
  email: string
): Promise<TripOrganizer | null> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) return null;
  const db = getFirestoreDb();
  try {
    const qSnap = await getDocs(
      query(collection(db, 'organizers'), where('email', '==', cleanEmail), limit(1))
    );
    if (!qSnap.empty) {
      const data = qSnap.docs[0].data() as Record<string, unknown>;
      return deserializeOrganizer(data);
    }
  } catch {
    // Ignore if not readable
  }
  return null;
}

export async function fetchOrganizerByIdInFirestore(
  orgId: string
): Promise<TripOrganizer | null> {
  if (!orgId) return null;
  const db = getFirestoreDb();
  try {
    const snap = await getDoc(doc(db, 'organizers', toFirestoreDocId(orgId)));
    if (!snap.exists()) return null;
    return deserializeOrganizer(snap.data() as Record<string, unknown>);
  } catch {
    return null;
  }
}

export async function fetchClientByUidOrEmailInFirestore(
  uid: string,
  email: string
): Promise<RegisteredAccount | null> {
  const cleanEmail = email.trim().toLowerCase();
  const db = getFirestoreDb();
  try {
    if (cleanEmail) {
      const direct = await getDoc(doc(db, 'clients', toFirestoreDocId(`acc_${cleanEmail}`)));
      if (direct.exists()) {
        return deserializeClient(direct.data() as Record<string, unknown>);
      }
    }
    if (uid) {
      const qSnap = await getDocs(
        query(collection(db, 'clients'), where('uid', '==', uid), limit(1))
      );
      if (!qSnap.empty) {
        return deserializeClient(qSnap.docs[0].data() as Record<string, unknown>);
      }
    }
  } catch {
    // Ignore missing/unreadable doc
  }
  return null;
}

export async function fetchBookingByIdInFirestore(
  bookingId: string
): Promise<TripBooking | null> {
  if (!bookingId) return null;
  const db = getFirestoreDb();
  try {
    const snap = await getDoc(doc(db, 'bookings', toFirestoreDocId(bookingId)));
    if (!snap.exists()) return null;
    return deserializeBooking(snap.data() as Record<string, unknown>);
  } catch {
    return null;
  }
}

export async function fetchPaymentByIdInFirestore(
  paymentId: string
): Promise<SitePayment | null> {
  if (!paymentId) return null;
  const db = getFirestoreDb();
  try {
    const snap = await getDoc(doc(db, 'payments', toFirestoreDocId(paymentId)));
    if (!snap.exists()) return null;
    return deserializePayment(snap.data() as Record<string, unknown>);
  } catch {
    return null;
  }
}

export async function fetchTicketByIdInFirestore(
  ticketId: string
): Promise<SafariTicket | null> {
  if (!ticketId) return null;
  const db = getFirestoreDb();
  try {
    const snap = await getDoc(doc(db, 'tickets', toFirestoreDocId(ticketId)));
    if (!snap.exists()) return null;
    return deserializeTicket(snap.data() as Record<string, unknown>);
  } catch {
    return null;
  }
}

export async function findTicketForVerificationInFirestore(
  qrPayload: string,
  organizerId?: string
): Promise<SafariTicket | null> {
  const raw = qrPayload.trim();
  if (!raw) return null;
  const db = getFirestoreDb();

  let extractedToken = raw;
  try {
    const parsedUrl = new URL(raw);
    const paramToken = parsedUrl.searchParams.get('pass')?.trim();
    if (paramToken) extractedToken = paramToken;
  } catch {
    // Not a URL; use raw string or suffix match
  }

  const colRef = collection(db, 'tickets');
  const tryQueries = async (baseConstraints: ReturnType<typeof where>[]) => {
    try {
      const snap = await getDocs(query(colRef, ...baseConstraints, limit(1)));
      if (!snap.empty) {
        return deserializeTicket(snap.docs[0].data() as Record<string, unknown>);
      }
    } catch {
      // Try next pattern
    }
    return null;
  };

  const scopeConstraints = organizerId
    ? [where('organizerId', '==', toFirestoreDocId(organizerId))]
    : [];

  // 1. Exact qrToken match
  const byToken = await tryQueries([...scopeConstraints, where('qrToken', '==', extractedToken)]);
  if (byToken) return byToken;

  // 2. Exact ticketCode match (case-normalized)
  const upperCode = extractedToken.toUpperCase();
  const byCode = await tryQueries([...scopeConstraints, where('ticketCode', '==', upperCode)]);
  if (byCode) return byCode;

  // 3. Fallback scan of accessible tickets (matches suffix like "4F92-8810" or partial code)
  try {
    const allSnap = await getDocs(
      scopeConstraints.length > 0 ? query(colRef, ...scopeConstraints, limit(250)) : query(colRef, limit(250))
    );
    const cleanSuffix = upperCode.replace(/[^A-Z0-9]/g, '');
    for (const d of allSnap.docs) {
      const tkt = deserializeTicket(d.data() as Record<string, unknown>);
      if (
        tkt.qrToken === extractedToken ||
        tkt.ticketCode.toUpperCase() === upperCode ||
        (cleanSuffix.length >= 6 &&
          tkt.ticketCode.toUpperCase().replace(/[^A-Z0-9]/g, '').endsWith(cleanSuffix))
      ) {
        return tkt;
      }
    }
  } catch {
    // Ignore permission error
  }
  return null;
}

export async function fetchEventLikesInfoInFirestore(
  eventId: string,
  currentUid: string | null,
  isOwnerRole: boolean
): Promise<{ likedByMe: boolean; likes: EventLikeRecord[] }> {
  const db = getFirestoreDb();
  const safeEventId = toFirestoreDocId(eventId);
  let likedByMe = false;
  const likes: EventLikeRecord[] = [];
  if (isOwnerRole) {
    try {
      const snap = await getDocs(collection(db, `incomingEvents/${safeEventId}/likes`));
      for (const d of snap.docs) {
        const data = d.data() as Record<string, unknown>;
        if (currentUid && data.uid === currentUid) likedByMe = true;
        likes.push({
          email: String(data.email || ''),
          name: String(data.name || ''),
          phone: typeof data.phone === 'string' ? data.phone : undefined,
          whatsapp: typeof data.whatsapp === 'string' ? data.whatsapp : undefined,
          avatarUrl: typeof data.avatarUrl === 'string' ? data.avatarUrl : undefined,
          likedAt: String(data.likedAtIso || new Date().toISOString()),
        });
      }
    } catch {
      // Ignore permission fallback
    }
    return { likedByMe, likes };
  }

  if (currentUid) {
    try {
      const myLikeSnap = await getDoc(
        doc(db, `incomingEvents/${safeEventId}/likes`, toFirestoreDocId(currentUid))
      );
      likedByMe = myLikeSnap.exists();
    } catch {
      // Not liked or unreadable
    }
  }
  return { likedByMe, likes: [] };
}

export async function fetchOrganizerSnapshotFromFirestore(org: TripOrganizer): Promise<{
  organizer: TripOrganizer;
  offers: OrganizerTripOffer[];
  incomingEvents: IncomingEvent[];
  bookings: TripBooking[];
  tickets: SafariTicket[];
  invitedClients: InvitedClientSummary[];
  chatMessages: DirectChatMessage[];
  reviews: TripReview[];
  payments: SitePayment[];
}> {
  const db = getFirestoreDb();
  const safeOrgId = toFirestoreDocId(org.id);
  const cleanEmail = org.email.trim().toLowerCase();

  const readScoped = async <T>(
    qRef: ReturnType<typeof query>,
    mapper: (raw: Record<string, unknown>) => T
  ): Promise<T[]> => {
    try {
      const snap = await getDocs(qRef);
      return snap.docs.map((d) => mapper(d.data() as Record<string, unknown>));
    } catch {
      return [];
    }
  };

  const [offers, events, bookings, tickets, invitedClients, chatsByEmail, reviews, orgPayments] =
    await Promise.all([
      readScoped(
        query(collection(db, 'organizerOffers'), where('organizerId', '==', safeOrgId), limit(200)),
        deserializeOrganizerOffer
      ),
      readScoped(
        query(collection(db, 'incomingEvents'), where('organizerId', '==', safeOrgId), limit(200)),
        deserializeIncomingEvent
      ),
      readScoped(
        query(collection(db, 'bookings'), where('organizerId', '==', safeOrgId), limit(250)),
        deserializeBooking
      ),
      readScoped(
        query(collection(db, 'tickets'), where('organizerId', '==', safeOrgId), limit(250)),
        deserializeTicket
      ),
      readScoped(
        query(collection(db, 'organizerInvites'), where('organizerId', '==', safeOrgId), limit(250)),
        deserializeOrganizerInvite
      ),
      readScoped(
        query(collection(db, 'chatMessages'), where('clientEmail', '==', cleanEmail), limit(250)),
        deserializeChatMessage
      ),
      readScoped(
        query(collection(db, 'reviews'), where('organizerId', '==', safeOrgId), limit(200)),
        deserializeReview
      ),
      readScoped(
        query(collection(db, 'payments'), where('organizerId', '==', safeOrgId), limit(250)),
        deserializePayment
      ),
    ]);

  return {
    organizer: org,
    offers,
    incomingEvents: events,
    bookings,
    tickets,
    invitedClients,
    chatMessages: chatsByEmail.sort(
      (a, b) => (Date.parse(a.sentAt) || 0) - (Date.parse(b.sentAt) || 0)
    ),
    reviews,
    payments: orgPayments,
  };
}

export async function fetchClientSnapshotFromFirestore(
  uid: string,
  email: string
): Promise<{
  bookings: TripBooking[];
  tickets: SafariTicket[];
  payments: SitePayment[];
  chatMessages: DirectChatMessage[];
  organizerOffers: OrganizerTripOffer[];
}> {
  const db = getFirestoreDb();
  const cleanEmail = email.trim().toLowerCase();

  const readScoped = async <T>(
    qRef: ReturnType<typeof query>,
    mapper: (raw: Record<string, unknown>) => T
  ): Promise<T[]> => {
    try {
      const snap = await getDocs(qRef);
      return snap.docs.map((d) => mapper(d.data() as Record<string, unknown>));
    } catch {
      return [];
    }
  };

  const [bookings, tickets, payments, chatMessages, offers] = await Promise.all([
    readScoped(
      query(collection(db, 'bookings'), where('uid', '==', uid), limit(200)),
      deserializeBooking
    ),
    readScoped(
      query(collection(db, 'tickets'), where('holderEmail', '==', cleanEmail), limit(200)),
      deserializeTicket
    ),
    readScoped(
      query(collection(db, 'payments'), where('uid', '==', uid), limit(200)),
      deserializePayment
    ),
    readScoped(
      query(collection(db, 'chatMessages'), where('clientEmail', '==', cleanEmail), limit(250)),
      deserializeChatMessage
    ),
    readScoped(
      query(collection(db, 'organizerOffers'), limit(250)),
      deserializeOrganizerOffer
    ),
  ]);

  return {
    bookings,
    tickets,
    payments,
    chatMessages: chatMessages.sort(
      (a, b) => (Date.parse(a.sentAt) || 0) - (Date.parse(b.sentAt) || 0)
    ),
    organizerOffers: offers.filter(
      (o) => o.active !== false && (!o.organizerId || o.approvalStatus === 'approved')
    ),
  };
}

// --- Owner Full Cloud Snapshot Read & Bidirectional Push ---

export async function fetchOwnerSnapshotFromFirestore(): Promise<OwnerFirestoreSnapshot> {
  const [
    pub,
    accounts,
    coOwnerEntries,
    organizers,
    bookings,
    payments,
    tickets,
    scannerDevices,
    inquiries,
    chatMessages,
    partners,
  ] = await Promise.all([
    fetchPublicCatalogFromFirestore(),
    readCollectionDocs('clients', deserializeClient),
    readCollectionDocs(
      'coOwners',
      (raw) => ({
        profile: deserializeCoOwner(raw),
        uid: typeof raw.uid === 'string' && raw.uid.trim() ? raw.uid.trim() : undefined,
      }),
      new Set(['createdAtIso', 'lastSignedInAtIso'])
    ),
    readCollectionDocs('organizers', deserializeOrganizer),
    readCollectionDocs('bookings', deserializeBooking),
    readCollectionDocs('payments', deserializePayment),
    readCollectionDocs('tickets', deserializeTicket),
    readCollectionDocs('scannerDevices', deserializeScannerDevice),
    readCollectionDocs('inquiries', deserializeInquiry),
    readCollectionDocs('chatMessages', deserializeChatMessage),
    readCollectionDocs('partners', deserializePartner),
  ]);

  const coOwnerUids: Record<string, string> = {};
  const coOwners: CoOwnerProfile[] = [];
  for (const entry of coOwnerEntries) {
    coOwners.push(entry.profile);
    if (entry.uid && entry.profile.email) {
      coOwnerUids[entry.profile.email.toLowerCase()] = entry.uid;
    }
  }

  return {
    ...pub,
    accounts,
    coOwners,
    coOwnerUids,
    organizers,
    bookings,
    payments,
    tickets,
    scannerDevices,
    inquiries,
    chatMessages,
    partners,
  };
}

export async function pushOwnerSnapshotToFirestore(snapshot: {
  accounts: RegisteredAccount[];
  coOwners: CoOwnerProfile[];
  organizers: TripOrganizer[];
  incomingEvents: IncomingEvent[];
  packages: SafariPackage[];
  organizerOffers: OrganizerTripOffer[];
  bookings: TripBooking[];
  payments: SitePayment[];
  tickets: SafariTicket[];
  inquiries: ContactInquiry[];
  chatMessages: DirectChatMessage[];
  reviews: TripReview[];
  partners: BusinessPartner[];
  pricingConfig?: OwnerPricingConfig;
  paymentSettings?: OwnerPaymentSettings;
  contactDesk?: ContactDeskConfig;
  ticketDesign?: TicketDesignConfig;
  savedTicketDesigns?: SavedTicketDesign[];
  catalogMeta?: CatalogMetaPayload;
}): Promise<void> {
  if (!isFirebaseVerifiedUser()) return;

  const tasks: Array<() => Promise<void>> = [];

  for (const acc of snapshot?.accounts ?? []) {
    const safeId = toFirestoreDocId(acc.id);
    const uid = docUidsCache.get(`clients/${safeId}`) || `local_${safeId}`;
    tasks.push(() => syncClientProfileToFirestore(acc, uid));
  }
  for (const co of snapshot?.coOwners ?? []) {
    tasks.push(() => syncCoOwnerProfileToFirestore(co));
  }
  for (const org of snapshot?.organizers ?? []) {
    tasks.push(() => syncOrganizerToFirestore(org, docUidsCache.get(`organizers/${toFirestoreDocId(org.id)}`)));
  }
  for (const ev of snapshot?.incomingEvents ?? []) {
    tasks.push(() => syncIncomingEventToFirestore(ev));
  }
  for (const pkg of snapshot?.packages ?? []) {
    tasks.push(() => syncPackageToFirestore(pkg));
  }
  for (const offer of snapshot?.organizerOffers ?? []) {
    tasks.push(() => syncOrganizerOfferToFirestore(offer));
  }
  for (const bk of snapshot?.bookings ?? []) {
    const safeId = toFirestoreDocId(bk.id);
    const uid = docUidsCache.get(`bookings/${safeId}`) || `local_${safeId}`;
    tasks.push(() => syncBookingToFirestore(bk, uid));
  }
  for (const pay of snapshot?.payments ?? []) {
    const safeId = toFirestoreDocId(pay.id);
    const uid = docUidsCache.get(`payments/${safeId}`) || `local_${safeId}`;
    tasks.push(() => syncPaymentToFirestore(pay, uid));
  }
  for (const tkt of snapshot?.tickets ?? []) {
    tasks.push(() => syncTicketToFirestore(tkt));
  }
  for (const inq of snapshot?.inquiries ?? []) {
    const safeId = toFirestoreDocId(inq.id);
    const uid = docUidsCache.get(`inquiries/${safeId}`) || `local_${safeId}`;
    tasks.push(() => syncInquiryToFirestore(inq, uid));
  }
  for (const msg of snapshot?.chatMessages ?? []) {
    const safeId = toFirestoreDocId(msg.id);
    const uid = docUidsCache.get(`chatMessages/${safeId}`) || `local_${safeId}`;
    tasks.push(() => syncChatMessageToFirestore(msg, uid));
  }
  for (const rev of snapshot?.reviews ?? []) {
    const safeId = toFirestoreDocId(rev.id);
    const uid = docUidsCache.get(`reviews/${safeId}`) || `local_${safeId}`;
    tasks.push(() => syncReviewToFirestore(rev, uid));
  }
  for (const partner of snapshot?.partners ?? []) {
    tasks.push(() => syncPartnerToFirestore(partner));
  }

  if (snapshot.pricingConfig) {
    const pricingPayload = snapshot.pricingConfig as unknown as Record<string, unknown>;
    tasks.push(() => saveSiteConfigDocToFirestore('pricing', pricingPayload));
  }
  if (snapshot.paymentSettings) {
    const paySettingsPayload = snapshot.paymentSettings as unknown as Record<string, unknown>;
    tasks.push(() => saveSiteConfigDocToFirestore('paymentSettings', paySettingsPayload));
  }
  if (snapshot.contactDesk) {
    const contactPayload = snapshot.contactDesk as unknown as Record<string, unknown>;
    tasks.push(() => saveSiteConfigDocToFirestore('contactInfo', contactPayload));
  }
  if (snapshot.ticketDesign) {
    const safeDesign: Record<string, unknown> = {
      ...snapshot.ticketDesign,
      logoUrl:
        snapshot.ticketDesign.logoUrl?.startsWith('data:image/') &&
        snapshot.ticketDesign.logoUrl.length > 48_000
          ? ''
          : snapshot.ticketDesign.logoUrl || '',
      bannerImageUrl:
        snapshot.ticketDesign.bannerImageUrl?.startsWith('data:image/') &&
        snapshot.ticketDesign.bannerImageUrl.length > 96_000
          ? ''
          : snapshot.ticketDesign.bannerImageUrl || '',
    };
    tasks.push(() => saveSiteConfigDocToFirestore('ticketDesign', safeDesign));
  }
  if (snapshot.savedTicketDesigns) {
    const safeItems = snapshot.savedTicketDesigns.slice(0, 6).map((item) => ({
      ...item,
      design: {
        ...item.design,
        logoUrl:
          item.design.logoUrl?.startsWith('data:image/') && item.design.logoUrl.length > 28_000
            ? ''
            : item.design.logoUrl || '',
        bannerImageUrl:
          item.design.bannerImageUrl?.startsWith('data:image/') &&
          item.design.bannerImageUrl.length > 28_000
            ? ''
            : item.design.bannerImageUrl || '',
      },
    }));
    tasks.push(() =>
      saveSiteConfigDocToFirestore('savedTicketDesigns', { items: safeItems })
    );
  }
  if (snapshot.catalogMeta) {
    const metaPayload = snapshot.catalogMeta as unknown as Record<string, unknown>;
    tasks.push(() => saveSiteConfigDocToFirestore('catalogMeta', metaPayload));
  }

  // Pace writes gently in small batches of 2 with short pause & immediate cooldown abort
  const batchSize = 2;
  for (let i = 0; i < tasks.length; i += batchSize) {
    if (isFirestoreWriteCooldownActive()) {
      break;
    }
    const slice = tasks.slice(i, i + batchSize);
    await Promise.all(slice.map((fn) => fn()));
    if (i + batchSize < tasks.length) {
      await new Promise((resolve) => setTimeout(resolve, 180));
    }
  }
}

export { DEFAULT_OWNER_PRICING, DEFAULT_TICKET_DESIGN };
