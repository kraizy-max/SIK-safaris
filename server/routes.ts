import crypto from 'node:crypto';
import { type NextFunction, type Response, Router } from 'express';
import {
  CAMP_TIER_MULTIPLIER,
  CURRENCY_LIST,
  DEFAULT_CONTACT_DESK,
  DEFAULT_ORGANIZER_DASHBOARD_DESIGN,
  DEFAULT_TICKET_DESIGN,
  OWNER_EMAIL,
  OWNER_EMAILS,
  OWNER_PHONE,
  STARTER_PACKAGE_IDS,
  STARTER_UNAUTHORED_EVENT_IDS,
  STARTER_UNAUTHORED_OFFER_IDS,
  buildOrganizerTicketDesign,
  createBookingReference,
  formatTicketMoney,
  getOrganizerInitials,
  sanitizeOrganizerInitialsInput,
} from '../src/safariData.ts';
import type {
  BusinessPartner,
  CampTier,
  CoOwnerProfile,
  ContactDeskConfig,
  ContactInquiry,
  CurrencyCode,
  DirectChatMessage,
  EventLikeRecord,
  IncomingEvent,
  InvitedClientSummary,
  OfferAnnouncement,
  OrganizerCommissionPayment,
  OrganizerDashboardDesign,
  OrganizerStatus,
  OrganizerTripOffer,
  OrganizerViolation,
  OwnerPaymentSettings,
  OwnerPricingConfig,
  PartnerCategory,
  PartnerStatus,
  PartnerTransaction,
  PartnerTransactionKind,
  PaymentMethod,
  SafariPackage,
  SafariTicket,
  SavedTicketDesign,
  SitePayment,
  SitePaymentStatus,
  TicketDesignConfig,
  TicketGuestEntry,
  TicketLayoutStyle,
  TicketPaymentStatus,
  TicketScanOutcome,
  TicketStatus,
  TicketTier,
  TicketVerificationResult,
  TravelerProfile,
  TripBooking,
  TripOrganizer,
  TripReview,
} from '../src/types/safari.ts';
import {
  type AuthenticatedRequest,
  clearSessionCookie,
  createCheckoutToken,
  createScannerToken,
  createSessionToken,
  extractBearerToken,
  extractRequestSession,
  generateResetCode,
  generateScannerDeviceCode,
  generateScannerPairingKey,
  generateTicketCode,
  generateTicketQrToken,
  hashPassword,
  hashResetCode,
  isAuthorizedOwnerEmail,
  optionalAuth,
  requireAuth,
  requireOwner,
  setDynamicCoOwnerEmails,
  setSessionCookie,
  verifyCheckoutToken,
  verifyPassword,
  verifyPlainSecret,
  verifyResetCode,
  verifyScannerToken,
} from './auth.ts';
import { verifyFirebaseIdToken } from './firebaseVerify.ts';
import {
  DEFAULT_PAYMENT_SETTINGS,
  type ServerDatabase,
  type StoredAccount,
  type StoredIncomingEvent,
  type StoredOwnerAccount,
  type StoredTripOrganizer,
  readDb,
  sanitizeAccount,
  sanitizeOrganizer,
  sanitizeScannerDevice,
  updateDb,
} from './store.ts';
import { sendTripPostedNotificationEmail } from './email.ts';

function defaultOwnerName(email: string): string {
  const clean = email.trim().toLowerCase();
  if (clean === OWNER_EMAIL) return 'Owner';
  return clean
    .split('@')[0]
    .replace(/[._-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase()) || 'Owner';
}

function readOwnerAccountSnapshot(db: ServerDatabase, email: string): StoredOwnerAccount {
  const clean = email.trim().toLowerCase();
  const stored = db.ownerAccounts?.[clean];
  if (stored) {
    if (clean === OWNER_EMAIL) {
      return {
        ...stored,
        email: OWNER_EMAIL,
        name: stored.name || db.ownerProfile.name || 'Owner',
        phone: stored.phone || db.ownerProfile.phone || OWNER_PHONE,
        whatsapp: stored.whatsapp ?? db.ownerProfile.whatsapp,
        avatarUrl: stored.avatarUrl ?? db.ownerProfile.avatarUrl,
        passwordHash: stored.passwordHash ?? db.ownerPasswordHash,
        policiesAcceptedAt: stored.policiesAcceptedAt ?? db.ownerPoliciesAcceptedAt,
      };
    }
    return stored;
  }

  if (clean === OWNER_EMAIL) {
    return {
      email: OWNER_EMAIL,
      name: db.ownerProfile.name || 'Owner',
      phone: db.ownerProfile.phone || OWNER_PHONE,
      whatsapp: db.ownerProfile.whatsapp,
      avatarUrl: db.ownerProfile.avatarUrl,
      passwordHash: db.ownerPasswordHash,
      policiesAcceptedAt: db.ownerPoliciesAcceptedAt,
    };
  }

  const legacyClient = db.accounts.find((a) => a.email.toLowerCase() === clean);
  if (legacyClient) {
    return {
      email: clean,
      name: legacyClient.name || defaultOwnerName(clean),
      phone: legacyClient.phone || OWNER_PHONE,
      whatsapp: legacyClient.whatsapp,
      avatarUrl: legacyClient.avatarUrl,
      passwordHash: legacyClient.passwordHash,
      policiesAcceptedAt: legacyClient.policiesAcceptedAt,
    };
  }

  return {
    email: clean,
    name: defaultOwnerName(clean),
    phone: OWNER_PHONE,
  };
}

function getOrCreateOwnerAccount(db: ServerDatabase, email: string): StoredOwnerAccount {
  const clean = email.trim().toLowerCase();
  if (!db.ownerAccounts || typeof db.ownerAccounts !== 'object') {
    db.ownerAccounts = {};
  }
  if (!db.ownerAccounts[clean]) {
    db.ownerAccounts[clean] = readOwnerAccountSnapshot(db, clean);
  }
  return db.ownerAccounts[clean];
}

function ensureCatalogMeta(db: ServerDatabase) {
  if (!db.catalogMeta) {
    db.catalogMeta = {
      deletedEventIds: [],
      deletedPackageIds: [],
      deletedOfferIds: [],
      deletedOrganizerIds: [],
      deletedClientIds: [],
    };
  }
  if (!Array.isArray(db.catalogMeta.deletedEventIds)) db.catalogMeta.deletedEventIds = [];
  if (!Array.isArray(db.catalogMeta.deletedPackageIds)) db.catalogMeta.deletedPackageIds = [];
  if (!Array.isArray(db.catalogMeta.deletedOfferIds)) db.catalogMeta.deletedOfferIds = [];
  if (!Array.isArray(db.catalogMeta.deletedOrganizerIds)) db.catalogMeta.deletedOrganizerIds = [];
  if (!Array.isArray(db.catalogMeta.deletedClientIds)) db.catalogMeta.deletedClientIds = [];
  return db.catalogMeta;
}

function recordDeletedId(list: string[], id: string): void {
  const clean = String(id || '').trim();
  if (clean && !list.includes(clean)) {
    list.push(clean);
  }
}

function unmarkDeletedId(list: string[], id: string): void {
  const clean = String(id || '').trim();
  if (!clean) return;
  const idx = list.indexOf(clean);
  if (idx >= 0) {
    list.splice(idx, 1);
  }
}

function getAllOwnerEmails(db: ServerDatabase): string[] {
  const set = new Set<string>(OWNER_EMAILS);
  for (const raw of db.coOwnerEmails ?? []) {
    const clean = String(raw || '').trim().toLowerCase();
    if (clean) set.add(clean);
  }
  return Array.from(set);
}

function buildCoOwnersList(db: ServerDatabase, viewerEmail: string): CoOwnerProfile[] {
  const normalizedViewer = viewerEmail.trim().toLowerCase();
  return getAllOwnerEmails(db).map((ownerEmail) => {
    const snap = readOwnerAccountSnapshot(db, ownerEmail);
    const hasEnvPrimary =
      ownerEmail === OWNER_EMAIL && Boolean(process.env.OWNER_PASSWORD?.trim());
    return {
      email: snap.email,
      name: snap.name,
      phone: snap.phone,
      whatsapp: snap.whatsapp,
      avatarUrl: snap.avatarUrl,
      isPrimary: ownerEmail === OWNER_EMAIL,
      hasPasswordSet: Boolean(hasEnvPrimary || snap.passwordHash),
      policiesAcceptedAt: snap.policiesAcceptedAt,
      isCurrentUser: ownerEmail === normalizedViewer,
    };
  });
}

const VALID_PARTNER_CATEGORIES: readonly PartnerCategory[] = [
  'Lodge & Camp',
  'Transport & 4x4',
  'Boat & Island',
  'Guide & Activity',
  'Tour Reseller',
  'Supplier & Gear',
  'Other',
];

const VALID_PARTNER_STATUSES: readonly PartnerStatus[] = [
  'Active',
  'Onboarding',
  'Paused',
  'Archived',
];

const VALID_PARTNER_TX_KINDS: readonly PartnerTransactionKind[] = [
  'booking_revenue',
  'payout_settled',
  'adjustment',
];

function isValidEmail(email: unknown): email is string {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function isSafeImageUrl(url: unknown): boolean {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/assets/') || trimmed.startsWith('/src/assets/')) return true;
  if (trimmed.startsWith('data:image/jpeg;base64,') || trimmed.startsWith('data:image/png;base64,') || trimmed.startsWith('data:image/webp;base64,')) {
    return trimmed.length <= 2_500_000;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function sanitizeHexColor(value: unknown, fallback: string): string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value.trim())
    ? value.trim().toUpperCase()
    : fallback;
}

function extractTicketLookup(raw: string): { qrToken?: string; ticketCode?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return {};

  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    try {
      const url = new URL(trimmed);
      const passParam = url.searchParams.get('pass') || url.searchParams.get('ticket');
      if (passParam) {
        const cleanParam = passParam.trim();
        if (cleanParam.startsWith('SIK1.')) return { qrToken: cleanParam };
        return { ticketCode: cleanParam.toUpperCase() };
      }
    } catch {
      // Fall through
    }
  }

  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as { qrToken?: unknown; ticketCode?: unknown };
      if (typeof parsed.qrToken === 'string' && parsed.qrToken.trim()) {
        return { qrToken: parsed.qrToken.trim() };
      }
      if (typeof parsed.ticketCode === 'string' && parsed.ticketCode.trim()) {
        return { ticketCode: parsed.ticketCode.trim().toUpperCase() };
      }
    } catch {
      // Fall through
    }
  }

  if (trimmed.startsWith('SIK1.')) {
    return { qrToken: trimmed };
  }

  return { ticketCode: trimmed.toUpperCase() };
}

const VALID_TICKET_TIERS: readonly TicketTier[] = ['VIP', 'Group', 'Early Bird', 'Regular'];

function sanitizeTicketTier(raw: unknown): TicketTier {
  if (typeof raw === 'string') {
    const clean = raw.trim().toLowerCase();
    const matched = VALID_TICKET_TIERS.find((tier) => tier.toLowerCase() === clean);
    if (matched) return matched;
  }
  return 'Regular';
}

function normalizeTicketCodeKey(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function sanitizeTicketGuestsList(
  raw: unknown,
  guestsCount: number,
  fallbackHolder: string
): TicketGuestEntry[] | undefined {
  if (!Array.isArray(raw) || guestsCount < 2) return undefined;
  const maxEntries = Math.min(guestsCount, 100);
  const sanitized: TicketGuestEntry[] = [];
  for (let i = 0; i < Math.min(raw.length, maxEntries); i += 1) {
    const item = raw[i] as { name?: unknown; paymentStatus?: unknown } | null | undefined;
    if (!item || typeof item !== 'object') continue;
    const rawName = typeof item.name === 'string' ? item.name.trim().slice(0, 120) : '';
    const status: 'Paid' | 'Pending' = item.paymentStatus === 'Pending' ? 'Pending' : 'Paid';
    sanitized.push({
      name: rawName || (i === 0 && fallbackHolder ? fallbackHolder : `Guest ${i + 1}`),
      paymentStatus: status,
    });
  }
  return sanitized.length > 0 ? sanitized : undefined;
}

function sanitizeCurrencyCode(raw: unknown): CurrencyCode {
  if (typeof raw === 'string') {
    const upper = raw.trim().toUpperCase() as CurrencyCode;
    if (CURRENCY_LIST.includes(upper)) return upper;
  }
  return 'UGX';
}

function sanitizeMoneyAmount(raw: unknown): number | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) return undefined;
  return Math.round(num * 100) / 100;
}

function resolveTicketPaymentInput(input: {
  paymentStatus?: unknown;
  paymentCurrency?: unknown;
  totalAmount?: unknown;
  amountPaid?: unknown;
  balanceAmount?: unknown;
}): {
  paymentStatus: TicketPaymentStatus;
  paymentCurrency: CurrencyCode;
  totalAmount?: number;
  amountPaid?: number;
  balanceAmount?: number;
  error?: string;
} {
  const paymentCurrency = sanitizeCurrencyCode(input.paymentCurrency);
  const requestedStatus: TicketPaymentStatus =
    input.paymentStatus === 'Partial'
      ? 'Partial'
      : input.paymentStatus === 'Pending'
      ? 'Pending'
      : 'Paid';

  let totalAmount = sanitizeMoneyAmount(input.totalAmount);
  let amountPaid = sanitizeMoneyAmount(input.amountPaid);
  let balanceAmount = sanitizeMoneyAmount(input.balanceAmount);

  if (requestedStatus === 'Paid') {
    if (amountPaid === undefined && totalAmount !== undefined) {
      amountPaid = totalAmount;
    } else if (totalAmount === undefined && amountPaid !== undefined) {
      totalAmount = amountPaid;
    }
    return {
      paymentStatus: 'Paid',
      paymentCurrency,
      totalAmount,
      amountPaid,
      balanceAmount: totalAmount !== undefined || amountPaid !== undefined ? 0 : undefined,
    };
  }

  if (requestedStatus === 'Partial') {
    if (totalAmount === undefined && amountPaid !== undefined && balanceAmount !== undefined) {
      totalAmount = Math.round((amountPaid + balanceAmount) * 100) / 100;
    }
    if (balanceAmount === undefined && totalAmount !== undefined && amountPaid !== undefined) {
      balanceAmount = Math.max(0, Math.round((totalAmount - amountPaid) * 100) / 100);
    }
    if (amountPaid === undefined && totalAmount !== undefined && balanceAmount !== undefined) {
      amountPaid = Math.max(0, Math.round((totalAmount - balanceAmount) * 100) / 100);
    }

    if (balanceAmount === undefined || balanceAmount <= 0) {
      if (
        typeof totalAmount === 'number' &&
        typeof amountPaid === 'number' &&
        totalAmount > 0 &&
        amountPaid >= totalAmount
      ) {
        return {
          paymentStatus: 'Paid',
          paymentCurrency,
          totalAmount,
          amountPaid,
          balanceAmount: 0,
        };
      }
      return {
        paymentStatus: 'Partial',
        paymentCurrency,
        totalAmount,
        amountPaid,
        balanceAmount,
        error:
          'For Partially Paid tickets, enter the Amount Paid and either Total Amount or Balance Due so the remaining balance is greater than 0.',
      };
    }

    return {
      paymentStatus: 'Partial',
      paymentCurrency,
      totalAmount,
      amountPaid: amountPaid ?? 0,
      balanceAmount,
    };
  }

  // Pending
  if (amountPaid === undefined) {
    amountPaid = 0;
  }
  if (balanceAmount === undefined && totalAmount !== undefined) {
    balanceAmount = Math.max(0, Math.round((totalAmount - amountPaid) * 100) / 100);
  }
  return {
    paymentStatus: 'Pending',
    paymentCurrency,
    totalAmount,
    amountPaid,
    balanceAmount,
  };
}

function getTicketComputedBalance(ticket: SafariTicket): number {
  if (typeof ticket.balanceAmount === 'number') {
    return Math.max(0, ticket.balanceAmount);
  }
  if (typeof ticket.totalAmount === 'number' && typeof ticket.amountPaid === 'number') {
    return Math.max(0, Math.round((ticket.totalAmount - ticket.amountPaid) * 100) / 100);
  }
  return 0;
}

function sanitizeTicketForVerification(ticket: SafariTicket): TicketVerificationResult['ticket'] {
  return {
    id: ticket.id,
    ticketCode: ticket.ticketCode,
    bookingId: ticket.bookingId,
    bookingReference: ticket.bookingReference,
    packageId: ticket.packageId,
    packageTitle: ticket.packageTitle,
    packageType: ticket.packageType,
    country: ticket.country,
    departureDate: ticket.departureDate,
    holderName: ticket.holderName,
    secondaryHolderName: ticket.secondaryHolderName,
    holderEmail: ticket.holderEmail,
    holderPhone: ticket.holderPhone,
    holderWhatsapp: ticket.holderWhatsapp,
    guestsCount: ticket.guestsCount,
    guestsList: ticket.guestsList,
    batchId: ticket.batchId,
    batchIndex: ticket.batchIndex,
    batchTotal: ticket.batchTotal,
    paymentStatus: ticket.paymentStatus,
    paymentCurrency: ticket.paymentCurrency,
    totalAmount: ticket.totalAmount,
    amountPaid: ticket.amountPaid,
    balanceAmount: ticket.balanceAmount,
    ticketTier: ticket.ticketTier ?? 'Regular',
    status: ticket.status,
    notes: ticket.notes,
    createdAt: ticket.createdAt,
    usedAt: ticket.usedAt,
    usedByDeviceId: ticket.usedByDeviceId,
    usedByDeviceName: ticket.usedByDeviceName,
  };
}

function isFromKickedOrganizer(
  db: ServerDatabase,
  item: { organizerId?: string; organizerEmail?: string }
): boolean {
  const organizers = Array.isArray(db.organizers) ? db.organizers : [];
  if (organizers.length === 0) return false;
  const itemEmail = item.organizerEmail?.trim().toLowerCase();
  return organizers.some(
    (org) =>
      org.status === 'kicked' &&
      ((item.organizerId && org.id === item.organizerId) ||
        (itemEmail && org.email.toLowerCase() === itemEmail))
  );
}

function normalizeCompanyName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

function resolveInviteCodeOrganizer(
  db: ServerDatabase,
  rawCode: unknown
): { organizer?: StoredTripOrganizer; error?: string } {
  const clean = typeof rawCode === 'string' ? rawCode.trim().toUpperCase() : '';
  if (!clean) return {};
  const matched = (db.organizers ?? []).find(
    (o) => o.inviteCode && o.inviteCode.trim().toUpperCase() === clean
  );
  if (!matched || matched.status !== 'approved') {
    return {
      error:
        'That Trip Organiser invitation code is not active or does not exist. Verify it with your organiser or leave it blank.',
    };
  }
  return { organizer: matched };
}

function isAuthorizedIncomingEvent(ev: Pick<StoredIncomingEvent, 'organizerId' | 'approvalStatus'>): boolean {
  if (!ev.organizerId) return ev.approvalStatus !== 'rejected';
  return ev.approvalStatus === 'approved';
}

function isAuthorizedOrganizerOffer(
  offer: Pick<OrganizerTripOffer, 'active' | 'organizerId' | 'approvalStatus'>
): boolean {
  if (offer.active === false) return false;
  if (!offer.organizerId) return offer.approvalStatus !== 'rejected';
  return offer.approvalStatus === 'approved';
}

const STARTER_PACKAGE_ID_SET = new Set(STARTER_PACKAGE_IDS);

function buildOfferAnnouncements(db: ServerDatabase): OfferAnnouncement[] {
  const fromOffers: OfferAnnouncement[] = (
    Array.isArray(db.organizerOffers) ? db.organizerOffers : []
  )
    .filter(
      (o) =>
        isAuthorizedOrganizerOffer(o) &&
        !STARTER_UNAUTHORED_OFFER_IDS.includes(o.id) &&
        !isFromKickedOrganizer(db, o)
    )
    .map((o) => ({
      id: o.id,
      title: o.title,
      offerType: o.offerType === 'trip' ? 'trip' : 'adventure',
      organizerName: o.organizerName,
      destination: o.destination,
      country: o.country,
      departureDate: o.departureDate,
      durationLabel: o.durationLabel,
      pricePerPersonUsd: o.pricePerPersonUsd,
      priceCurrency: o.priceCurrency,
      priceAmount: o.priceAmount,
      imageUrl: o.imageUrl,
      summary: o.summary,
      organizerId: o.organizerId,
      organiserId: o.organiserId || o.organizerId,
      sourceType: 'offer' as const,
      createdAt: o.createdAt,
    }));

  const fromPostedPackages: OfferAnnouncement[] = (
    Array.isArray(db.packages) ? db.packages : []
  )
    .filter(
      (p) =>
        !STARTER_PACKAGE_ID_SET.has(p.id) &&
        (p.createdByRole === 'owner' ||
          (p.createdByRole === 'organiser' && Boolean(p.organiserId || p.organizerId))) &&
        !isFromKickedOrganizer(db, p) &&
        Boolean(p.createdAt)
    )
    .map((p) => ({
      id: p.id,
      title: p.title,
      offerType: p.packageType === 'trip' ? 'trip' : 'adventure',
      organizerName: p.organizerName || 'SIK Safaris',
      destination: p.region,
      country: p.country || 'Uganda',
      departureDate: p.bestSeason,
      durationLabel: `${p.durationDays} ${p.durationDays === 1 ? 'Day' : 'Days'}`,
      pricePerPersonUsd: p.pricePerPersonUsd,
      priceCurrency: p.priceCurrency,
      priceAmount: p.priceAmount,
      imageUrl: p.imageUrl,
      summary: p.summary,
      organizerId: p.organizerId,
      organiserId: p.organiserId || p.organizerId,
      sourceType: 'package' as const,
      createdAt: p.createdAt!,
    }));

  const deduped = new Map<string, OfferAnnouncement>();
  for (const item of [...fromPostedPackages, ...fromOffers]) {
    if (!deduped.has(item.id)) {
      deduped.set(item.id, item);
    }
  }
  return Array.from(deduped.values())
    .sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0))
    .slice(0, 30);
}

function collectActiveClientEmails(db: ServerDatabase, excludeEmail?: string): string[] {
  const excluded = excludeEmail ? excludeEmail.trim().toLowerCase() : '';
  return Array.from(
    new Set(
      (Array.isArray(db.accounts) ? db.accounts : [])
        .filter((acc) => !acc.isLocked && acc.email && isValidEmail(acc.email))
        .map((acc) => acc.email.trim().toLowerCase())
        .filter((email) => email !== excluded)
    )
  );
}

function dispatchTripNotificationEmails(
  db: ServerDatabase,
  params: {
    tripTitle: string;
    tripTypeLabel: string;
    destination: string;
    country?: string;
    scheduleLabel?: string;
    priceLabel?: string;
    organizerName?: string;
    summary?: string;
    excludeEmail?: string;
  }
): number {
  const toEmails = collectActiveClientEmails(db, params.excludeEmail);
  if (toEmails.length > 0) {
    void sendTripPostedNotificationEmail({
      toEmails,
      tripTitle: params.tripTitle,
      tripTypeLabel: params.tripTypeLabel,
      destination: params.destination,
      country: params.country,
      scheduleLabel: params.scheduleLabel,
      priceLabel: params.priceLabel,
      organizerName: params.organizerName,
      summary: params.summary,
    }).catch(() => {});
  }
  return toEmails.length;
}

function sanitizeIncomingEvent(
  ev: StoredIncomingEvent,
  viewerEmail: string | null,
  includeLikes: boolean
): IncomingEvent {
  const likes = Array.isArray(ev.likes) ? ev.likes : [];
  const normalizedViewer = viewerEmail ? viewerEmail.trim().toLowerCase() : '';
  return {
    id: ev.id,
    title: ev.title,
    eventType: ev.eventType === 'trip' ? 'trip' : 'adventure',
    location: ev.location,
    country: ev.country,
    eventDate: ev.eventDate,
    durationLabel: ev.durationLabel,
    ...(typeof ev.durationDays === 'number' && Number.isFinite(ev.durationDays)
      ? { durationDays: ev.durationDays }
      : {}),
    priceUsd: ev.priceUsd,
    ...(ev.priceCurrency ? { priceCurrency: ev.priceCurrency } : {}),
    ...(typeof ev.priceAmount === 'number' && Number.isFinite(ev.priceAmount)
      ? { priceAmount: ev.priceAmount }
      : {}),
    spotsAvailable: ev.spotsAvailable,
    pickupPoints: Array.isArray(ev.pickupPoints) ? ev.pickupPoints : [],
    imageUrl: ev.imageUrl,
    summary: ev.summary,
    highlights: Array.isArray(ev.highlights) ? ev.highlights : [],
    likesCount: likes.length,
    likedByMe: Boolean(normalizedViewer && likes.some((l) => l.email.toLowerCase() === normalizedViewer)),
    likes: includeLikes ? likes : undefined,
    ...(ev.organizerId ? { organizerId: ev.organizerId } : {}),
    ...(ev.organiserId || ev.organizerId ? { organiserId: ev.organiserId || ev.organizerId } : {}),
    ...(ev.organizerName ? { organizerName: ev.organizerName } : {}),
    ...(ev.organizerEmail ? { organizerEmail: ev.organizerEmail } : {}),
    ...(ev.organizerPhone ? { organizerPhone: ev.organizerPhone } : {}),
    ...(ev.organizerWhatsapp ? { organizerWhatsapp: ev.organizerWhatsapp } : {}),
    ...(ev.createdByRole ? { createdByRole: ev.createdByRole } : {}),
    approvalStatus: ev.approvalStatus ?? (ev.organizerId ? 'pending' : 'approved'),
    createdAt: ev.createdAt,
    updatedAt: ev.updatedAt,
  };
}

function redactAdventureContactOffer(offer: OrganizerTripOffer): OrganizerTripOffer {
  if (offer.offerType !== 'adventure') return offer;
  const copy: OrganizerTripOffer = { ...offer };
  delete copy.organizerPhone;
  delete copy.organizerWhatsapp;
  delete copy.organizerEmail;
  return copy;
}

function redactAdventureContactEvent(ev: IncomingEvent): IncomingEvent {
  if (ev.eventType !== 'adventure') return ev;
  const isExternalOrg = Boolean(ev.organizerId || (ev.organizerName && ev.organizerName !== 'SIK Safaris'));
  if (!isExternalOrg) return ev;
  const copy: IncomingEvent = { ...ev };
  delete copy.organizerPhone;
  delete copy.organizerWhatsapp;
  delete copy.organizerEmail;
  return copy;
}

interface OrganizerAuthenticatedRequest extends AuthenticatedRequest {
  organizer?: StoredTripOrganizer;
}

export function createApiRouter(): Router {
  const router = Router();

  // Ensures deleted, locked, pending, or kicked accounts immediately lose access on all protected routes
  const requireActiveAuth = (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): void => {
    requireAuth(req, res, () => {
      const user = req.user;
      if (!user || user.role === 'owner') {
        next();
        return;
      }
      void readDb()
        .then((db) => {
          if (user.role === 'organizer') {
            const org = (db.organizers ?? []).find(
              (o) => o.email.toLowerCase() === user.email.toLowerCase()
            );
            if (!org) {
              res.status(401).json({
                code: 'ORGANIZER_REMOVED',
                error: 'This Trip Organiser account is no longer active.',
              });
              return;
            }
            if (org.status === 'kicked') {
              res.status(403).json({
                code: 'ORGANIZER_KICKED',
                error: org.kickedReason
                  ? `Your Trip Organiser access has been suspended from SIK Safaris: ${org.kickedReason}`
                  : 'Your Trip Organiser access has been suspended from SIK Safaris.',
              });
              return;
            }
            if (org.status !== 'approved') {
              res.status(403).json({
                code: 'ORGANIZER_PENDING',
                error: 'Your Trip Organiser application is pending Owner approval.',
              });
              return;
            }
            next();
            return;
          }

          const acc = db.accounts.find((a) => a.email.toLowerCase() === user.email);
          if (!acc) {
            res.status(401).json({
              code: 'ACCOUNT_DELETED',
              error: 'This account is no longer active. Please contact SIK Safaris.',
            });
            return;
          }
          if (acc.isLocked) {
            res.status(403).json({
              code: 'ACCOUNT_LOCKED',
              error: 'This account is currently locked. Please contact SIK Safaris to unlock it.',
            });
            return;
          }
          next();
        })
        .catch(next);
    });
  };

  // Ensures only approved Trip Organisers can access organiser dashboard routes
  const requireOrganizer = (
    req: OrganizerAuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): void => {
    requireAuth(req, res, () => {
      const user = req.user;
      if (!user || user.role !== 'organizer') {
        res.status(403).json({ error: 'Approved Trip Organiser authorization required.' });
        return;
      }
      void readDb()
        .then((db) => {
          const org = (db.organizers ?? []).find(
            (o) => o.email.toLowerCase() === user.email.toLowerCase()
          );
          if (!org) {
            res.status(401).json({
              code: 'ORGANIZER_REMOVED',
              error: 'This Trip Organiser account has been removed.',
            });
            return;
          }
          if (org.status === 'kicked') {
            res.status(403).json({
              code: 'ORGANIZER_KICKED',
              error: org.kickedReason
                ? `Your Trip Organiser access has been suspended from SIK Safaris: ${org.kickedReason}`
                : 'Your Trip Organiser access has been suspended from SIK Safaris.',
            });
            return;
          }
          if (org.status !== 'approved') {
            res.status(403).json({
              code: 'ORGANIZER_PENDING',
              error: 'Your Trip Organiser application is pending Owner approval.',
            });
            return;
          }
          req.organizer = org;
          next();
        })
        .catch(next);
    });
  };

  router.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'sik-safaris-api' });
  });

  // Public catalog + authenticated user/organizer/owner data hydration
  router.get('/bootstrap', optionalAuth, async (req: AuthenticatedRequest, res) => {
    const db = await readDb();
    const user = req.user;
    const publicIncomingEvents = db.incomingEvents
      .filter((ev) => isAuthorizedIncomingEvent(ev) && !isFromKickedOrganizer(db, ev))
      .map((ev) => redactAdventureContactEvent(sanitizeIncomingEvent(ev, null, false)));
    const publicOfferAnnouncements = buildOfferAnnouncements(db);
    const publicReviews: TripReview[] = Array.isArray(db.reviews) ? db.reviews : [];

    const meta = ensureCatalogMeta(db);
    const publicCatalogMeta = {
      deletedEventIds: meta.deletedEventIds,
      deletedPackageIds: meta.deletedPackageIds,
      deletedOfferIds: meta.deletedOfferIds,
    };

    if (!user) {
      res.json({
        authenticated: false,
        role: null,
        ownerClaimRequired: !process.env.OWNER_PASSWORD?.trim() && !db.ownerPasswordHash,
        packages: db.packages,
        pricingConfig: db.pricingConfig,
        paymentSettings: sanitizePublicPaymentSettings(db.paymentSettings),
        contactDesk: db.contactDesk,
        ticketDesign: db.ticketDesign,
        incomingEvents: publicIncomingEvents,
        offerAnnouncements: publicOfferAnnouncements,
        reviews: publicReviews,
        catalogMeta: publicCatalogMeta,
      });
      return;
    }

    if (user.role === 'owner') {
      const ownerSnap = readOwnerAccountSnapshot(db, user.email);
      const ownerTraveler: TravelerProfile = {
        name: ownerSnap.name,
        email: ownerSnap.email,
        phone: ownerSnap.phone,
        whatsapp: ownerSnap.whatsapp,
        avatarUrl: ownerSnap.avatarUrl,
      };
      res.json({
        authenticated: true,
        role: 'owner',
        traveler: ownerTraveler,
        packages: db.packages,
        pricingConfig: db.pricingConfig,
        paymentSettings: sanitizePublicPaymentSettings(db.paymentSettings),
        contactDesk: db.contactDesk,
        payments: Array.isArray(db.payments) ? db.payments : [],
        ticketDesign: db.ticketDesign,
        savedTicketDesigns: db.savedTicketDesigns,
        accounts: db.accounts.map((acc) => sanitizeAccount(acc, true)),
        bookings: db.bookings,
        inquiries: db.inquiries,
        chatMessages: db.chatMessages,
        tickets: db.tickets,
        scannerDevices: db.scannerDevices.map(sanitizeScannerDevice),
        incomingEvents: db.incomingEvents.map((ev) => sanitizeIncomingEvent(ev, user.email, true)),
        organizerOffers: Array.isArray(db.organizerOffers) ? db.organizerOffers : [],
        offerAnnouncements: publicOfferAnnouncements,
        reviews: publicReviews,
        organizers: Array.isArray(db.organizers) ? db.organizers.map(sanitizeOrganizer) : [],
        coOwners: buildCoOwnersList(db, user.email),
        partners: Array.isArray(db.partners) ? db.partners : [],
        catalogMeta: meta,
      });
      return;
    }

    if (user.role === 'organizer') {
      const org = (db.organizers ?? []).find(
        (o) => o.email.toLowerCase() === user.email.toLowerCase()
      );
      if (!org || org.status !== 'approved') {
        res.json({
          authenticated: false,
          role: null,
          ownerClaimRequired: !process.env.OWNER_PASSWORD?.trim() && !db.ownerPasswordHash,
          packages: db.packages,
          pricingConfig: db.pricingConfig,
          paymentSettings: sanitizePublicPaymentSettings(db.paymentSettings),
          contactDesk: db.contactDesk,
          ticketDesign: db.ticketDesign,
          incomingEvents: publicIncomingEvents,
          offerAnnouncements: publicOfferAnnouncements,
          reviews: publicReviews,
        });
        return;
      }

      const orgTraveler: TravelerProfile = {
        name: org.contactPerson || org.businessName,
        email: org.email,
        phone: org.phone,
        whatsapp: org.whatsapp,
        avatarUrl: org.avatarUrl,
      };
      const invitedClients: InvitedClientSummary[] = db.accounts
        .filter((a) => a.invitedByOrganizerId === org.id)
        .map((a) => ({
          id: a.id,
          name: a.name,
          email: a.email,
          phone: a.phone,
          whatsapp: a.whatsapp,
          inviteCodeUsed: a.inviteCodeUsed,
          createdAt: a.createdAt,
          lastSignedInAt: a.lastSignedInAt,
        }));

      res.json({
        authenticated: true,
        role: 'organizer',
        organizer: sanitizeOrganizer(org),
        traveler: orgTraveler,
        packages: db.packages,
        pricingConfig: db.pricingConfig,
        paymentSettings: sanitizePublicPaymentSettings(db.paymentSettings),
        contactDesk: db.contactDesk,
        payments: (Array.isArray(db.payments) ? db.payments : []).filter(
          (p) => p.organizerId === org.id || p.payerEmail.toLowerCase() === user.email.toLowerCase()
        ),
        ticketDesign: db.ticketDesign,
        accounts: [],
        bookings: db.bookings.filter(
          (b) =>
            b.organizerId === org.id ||
            (b.organizerEmail && b.organizerEmail.trim().toLowerCase() === org.email.toLowerCase()) ||
            b.travelerEmail.trim().toLowerCase() === user.email
        ),
        inquiries: [],
        chatMessages: db.chatMessages.filter((m) => m.clientEmail.trim().toLowerCase() === user.email),
        tickets: db.tickets.filter((t) => t.organizerId === org.id),
        incomingEvents: db.incomingEvents
          .filter(
            (ev) =>
              ev.organizerId === org.id ||
              (isAuthorizedIncomingEvent(ev) && !isFromKickedOrganizer(db, ev))
          )
          .map((ev) => {
            const sanitized = sanitizeIncomingEvent(ev, user.email, ev.organizerId === org.id);
            return ev.organizerId === org.id ? sanitized : redactAdventureContactEvent(sanitized);
          }),
        organizerOffers: (Array.isArray(db.organizerOffers) ? db.organizerOffers : [])
          .filter(
            (o) =>
              o.organizerId === org.id ||
              (isAuthorizedOrganizerOffer(o) && !isFromKickedOrganizer(db, o))
          )
          .map((o) => (o.organizerId === org.id ? o : redactAdventureContactOffer(o))),
        offerAnnouncements: publicOfferAnnouncements,
        reviews: publicReviews,
        invitedClients,
      });
      return;
    }

    const acc = db.accounts.find((a) => a.email.toLowerCase() === user.email);
    const activeClient = acc && !acc.isLocked ? acc : null;
    const clientTraveler: TravelerProfile | null = activeClient
      ? {
          name: activeClient.name,
          email: activeClient.email,
          phone: activeClient.phone,
          whatsapp: activeClient.whatsapp,
          avatarUrl: activeClient.avatarUrl,
        }
      : null;

    res.json({
      authenticated: Boolean(clientTraveler),
      role: clientTraveler ? 'client' : null,
      traveler: clientTraveler,
      packages: db.packages,
      pricingConfig: db.pricingConfig,
      paymentSettings: sanitizePublicPaymentSettings(db.paymentSettings),
      contactDesk: db.contactDesk,
      payments: clientTraveler
        ? (Array.isArray(db.payments) ? db.payments : []).filter(
            (p) => p.payerEmail.trim().toLowerCase() === user.email
          )
        : [],
      ticketDesign: db.ticketDesign,
      accounts: [],
      bookings: clientTraveler
        ? db.bookings.filter((b) => b.travelerEmail.trim().toLowerCase() === user.email)
        : [],
      inquiries: [],
      chatMessages: clientTraveler
        ? db.chatMessages.filter((m) => m.clientEmail.trim().toLowerCase() === user.email)
        : [],
      tickets: clientTraveler
        ? db.tickets.filter(
            (t) => t.holderEmail?.trim().toLowerCase() === user.email && t.status !== 'revoked'
          )
        : [],
      incomingEvents: db.incomingEvents
        .filter((ev) => isAuthorizedIncomingEvent(ev) && !isFromKickedOrganizer(db, ev))
        .map((ev) =>
          redactAdventureContactEvent(sanitizeIncomingEvent(ev, clientTraveler ? user.email : null, false))
        ),
      organizerOffers: clientTraveler
        ? (Array.isArray(db.organizerOffers) ? db.organizerOffers : [])
            .filter((o) => isAuthorizedOrganizerOffer(o) && !isFromKickedOrganizer(db, o))
            .map(redactAdventureContactOffer)
        : [],
      offerAnnouncements: publicOfferAnnouncements,
      reviews: publicReviews,
    });
  });

  // Search trips posted by Owner or approved Trip Organisers (excludes starter/test items)
  router.get('/trips/search', optionalAuth, async (req: AuthenticatedRequest, res) => {
    const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!rawQuery) {
      res.json({ query: '', packages: [], offers: [], events: [] });
      return;
    }

    const qLower = rawQuery.toLowerCase();
    const rawType = typeof req.query.type === 'string' ? req.query.type.trim().toLowerCase() : 'all';
    const typeFilter: 'all' | 'trip' | 'adventure' =
      rawType === 'trip' ? 'trip' : rawType === 'adventure' ? 'adventure' : 'all';
    const rawScope = typeof req.query.scope === 'string' ? req.query.scope.trim().toLowerCase() : 'all';

    const db = await readDb();
    const approvedOrganiserIds = new Set(
      (Array.isArray(db.organizers) ? db.organizers : [])
        .filter((org) => org.status === 'approved')
        .map((org) => org.id)
    );

    const isPostedCreatorRecord = (item: {
      organizerId?: string;
      organiserId?: string;
      organizerEmail?: string;
      createdByRole?: string;
    }) => {
      if (item.createdByRole === 'owner') {
        return !isFromKickedOrganizer(db, item);
      }
      if (item.createdByRole === 'organiser') {
        const orgId = item.organiserId || item.organizerId;
        if (!orgId || !approvedOrganiserIds.has(orgId)) return false;
        return !isFromKickedOrganizer(db, item);
      }
      return false;
    };

    const matchesTripQuery = (...fields: Array<string | undefined>) =>
      fields.some((f) => typeof f === 'string' && f.toLowerCase().includes(qLower));

    const includePackages = rawScope === 'all' || rawScope === 'packages';
    const includeOffers = rawScope === 'all' || rawScope === 'offers';
    const includeEvents = rawScope === 'all' || rawScope === 'events';

    const matchedPackages = includePackages
      ? db.packages.filter(
          (pkg) =>
            !STARTER_PACKAGE_ID_SET.has(pkg.id) &&
            isPostedCreatorRecord(pkg) &&
            (typeFilter === 'all' || pkg.packageType === typeFilter) &&
            matchesTripQuery(pkg.title, pkg.region, pkg.country, pkg.summary, pkg.category)
        )
      : [];

    const matchedOffers = includeOffers
      ? (Array.isArray(db.organizerOffers) ? db.organizerOffers : [])
          .filter(
            (offer) =>
              !STARTER_UNAUTHORED_OFFER_IDS.includes(offer.id) &&
              isPostedCreatorRecord(offer) &&
              isAuthorizedOrganizerOffer(offer) &&
              (typeFilter === 'all' || offer.offerType === typeFilter) &&
              matchesTripQuery(offer.title, offer.destination, offer.country, offer.summary)
          )
          .map(redactAdventureContactOffer)
      : [];

    const viewerEmail = req.user?.email ?? null;
    const matchedEvents = includeEvents
      ? db.incomingEvents
          .filter(
            (ev) =>
              !STARTER_UNAUTHORED_EVENT_IDS.includes(ev.id) &&
              isPostedCreatorRecord(ev) &&
              isAuthorizedIncomingEvent(ev) &&
              (typeFilter === 'all' || ev.eventType === typeFilter) &&
              matchesTripQuery(ev.title, ev.location, ev.country, ev.summary)
          )
          .map((ev) => redactAdventureContactEvent(sanitizeIncomingEvent(ev, viewerEmail, false)))
      : [];

    res.json({
      query: rawQuery,
      packages: matchedPackages,
      offers: matchedOffers,
      events: matchedEvents,
    });
  });

  // Check whether an account email has already accepted Terms & Privacy
  router.get('/auth/policy-status', async (req, res) => {
    const rawEmail = typeof req.query.email === 'string' ? req.query.email : '';
    const cleanEmail = rawEmail.trim().toLowerCase();
    if (!isValidEmail(cleanEmail)) {
      res.json({ policiesAccepted: false, ownerClaimRequired: false });
      return;
    }

    const db = await readDb();
    if (isAuthorizedOwnerEmail(cleanEmail)) {
      const snap = readOwnerAccountSnapshot(db, cleanEmail);
      const hasEnvPrimaryPass =
        cleanEmail === OWNER_EMAIL && Boolean(process.env.OWNER_PASSWORD?.trim());
      const hasPassword = Boolean(hasEnvPrimaryPass || snap.passwordHash);
      const accepted = Boolean(hasPassword || snap.policiesAcceptedAt);
      res.json({ policiesAccepted: accepted, ownerClaimRequired: !hasPassword });
      return;
    }

    const org = (db.organizers ?? []).find((o) => o.email.toLowerCase() === cleanEmail);
    if (org) {
      res.json({ policiesAccepted: Boolean(org.policiesAcceptedAt), ownerClaimRequired: false });
      return;
    }

    const acc = db.accounts.find((a) => a.email.toLowerCase() === cleanEmail);
    res.json({ policiesAccepted: Boolean(acc?.policiesAcceptedAt), ownerClaimRequired: false });
  });

  // Submit a Trip Organiser application (notifies Owner for approval)
  router.post('/auth/organizer-apply', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const businessName =
      typeof body.businessName === 'string' ? body.businessName.trim().slice(0, 120) : '';
    const contactPerson =
      typeof body.contactPerson === 'string' ? body.contactPerson.trim().slice(0, 100) : '';
    const cleanEmail =
      typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 120) : '';
    const cleanPhone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 40) : '';
    const cleanWhatsapp = typeof body.whatsapp === 'string' ? body.whatsapp.trim().slice(0, 40) : '';
    const country = typeof body.country === 'string' ? body.country.trim().slice(0, 60) : 'Uganda';
    const location = typeof body.location === 'string' ? body.location.trim().slice(0, 100) : '';
    const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 600) : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const acceptedPolicies = Boolean(body.acceptedPolicies);

    if (!acceptedPolicies) {
      res.status(400).json({ error: 'Please accept Terms & Conditions and Privacy Policy.' });
      return;
    }
    if (!businessName || !contactPerson) {
      res.status(400).json({ error: 'Organiser / business name and contact person are required.' });
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      res.status(400).json({ error: 'A valid organiser email address is required.' });
      return;
    }
    const dbSnapshot = await readDb();
    if (isAuthorizedOwnerEmail(cleanEmail)) {
      res.status(400).json({ error: 'Owner emails cannot apply as external Trip Organisers.' });
      return;
    }
    void dbSnapshot;
    if (cleanPhone.replace(/\D/g, '').length < 7) {
      res.status(400).json({ error: 'Please provide a valid organiser phone number.' });
      return;
    }
    if (!location) {
      res.status(400).json({ error: 'Please enter your base city or location.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }

    const result = await updateDb((db) => {
      if (!Array.isArray(db.organizers)) db.organizers = [];
      const normalizedBiz = normalizeCompanyName(businessName);
      const duplicateCompany = db.organizers.find(
        (o) =>
          normalizeCompanyName(o.businessName) === normalizedBiz &&
          o.email.toLowerCase() !== cleanEmail
      );
      if (duplicateCompany) {
        return {
          status: 409 as const,
          error: `This company ("${duplicateCompany.businessName}") is already registered on SIK Safaris. Please sign in or contact the owner if this is your company.`,
        };
      }

      const existing = db.organizers.find((o) => o.email.toLowerCase() === cleanEmail);
      if (existing) {
        if (existing.status === 'kicked') {
          return {
            status: 403 as const,
            error: existing.kickedReason
              ? `This organiser email was suspended from SIK Safaris (${existing.kickedReason}). Contact the owner directly.`
              : 'This organiser email was suspended from SIK Safaris. Contact the owner directly.',
          };
        }
        if (existing.status === 'approved') {
          return {
            status: 409 as const,
            error: 'This company / Trip Organiser account is already registered and approved. Please sign in under Trip Organiser.',
          };
        }
      }

      const now = new Date().toISOString();
      let target: StoredTripOrganizer;
      if (existing) {
        existing.businessName = businessName;
        existing.contactPerson = contactPerson;
        existing.phone = cleanPhone;
        existing.whatsapp = cleanWhatsapp || undefined;
        existing.country = country || 'Uganda';
        existing.location = location;
        existing.notes = notes || undefined;
        existing.passwordHash = hashPassword(password);
        existing.policiesAcceptedAt = existing.policiesAcceptedAt || now;
        existing.updatedAt = now;
        target = existing;
      } else {
        target = {
          id: `org_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          businessName,
          contactPerson,
          email: cleanEmail,
          phone: cleanPhone,
          whatsapp: cleanWhatsapp || undefined,
          country: country || 'Uganda',
          location,
          notes: notes || undefined,
          commissionRatePct: 10,
          status: 'pending',
          passwordHash: hashPassword(password),
          policiesAcceptedAt: now,
          createdAt: now,
          updatedAt: now,
        };
        db.organizers.unshift(target);
      }

      const inquiry: ContactInquiry = {
        id: `inq_org_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        name: `${target.businessName} (${target.contactPerson})`,
        email: target.email,
        phone: target.phone,
        whatsapp: target.whatsapp || target.phone,
        inquiryType: 'Organizer Application',
        destination: `${target.location}, ${target.country}`,
        travelMonth: now.slice(0, 7),
        groupSize: 1,
        message: `${target.contactPerson} applied to join as a Trip Organiser under "${target.businessName}" (${target.location}, ${target.country}). Open Trip Organisers in the header to complete/verify their information and approve dashboard access.${notes ? ` Notes: ${notes}` : ''}`,
        submittedAt: now,
        read: false,
      };
      db.inquiries.unshift(inquiry);

      return { status: 201 as const, organizer: sanitizeOrganizer(target) };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.status(201).json({
      ok: true,
      organizer: result.organizer,
      message:
        'Your Trip Organiser application has been sent to the SIK Safaris owner for approval. Once approved, sign in with your email and password under Trip Organiser.',
    });
  });

  // Sign up (clients or first-time co-owners setting their own password)
  router.post('/auth/signup', async (req, res) => {
    const {
      name,
      email,
      phone,
      whatsapp,
      password,
      acceptedPolicies,
      keepSignedIn,
      inviteCode,
    } = req.body ?? {};
    const rememberDevice = Boolean(keepSignedIn);
    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const cleanPhone = typeof phone === 'string' ? phone.trim() : '';
    const cleanWhatsapp = typeof whatsapp === 'string' ? whatsapp.trim() : '';
    const cleanInviteCode = typeof inviteCode === 'string' ? inviteCode.trim().toUpperCase() : '';

    if (!acceptedPolicies) {
      res.status(400).json({ error: 'Please accept Terms & Conditions and Privacy Policy.' });
      return;
    }
    if (!cleanName) {
      res.status(400).json({ error: 'Full name is required.' });
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      res.status(400).json({ error: 'A valid email address is required.' });
      return;
    }
    await readDb();
    if (!isAuthorizedOwnerEmail(cleanEmail) && cleanPhone.replace(/\D/g, '').length < 7) {
      res.status(400).json({ error: 'Please provide a valid contact phone number.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }

    if (isAuthorizedOwnerEmail(cleanEmail)) {
      const ownerSignupResult = await updateDb((db) => {
        const ownerAcc = getOrCreateOwnerAccount(db, cleanEmail);
        const hasEnvPrimaryPass =
          cleanEmail === OWNER_EMAIL && Boolean(process.env.OWNER_PASSWORD?.trim());
        if (hasEnvPrimaryPass || ownerAcc.passwordHash) {
          return {
            status: 409 as const,
            error: 'An owner account with this email already exists. Please sign in.',
          } as const;
        }

        const now = new Date().toISOString();
        ownerAcc.name = cleanName;
        ownerAcc.phone = cleanPhone || ownerAcc.phone || OWNER_PHONE;
        if (cleanWhatsapp) ownerAcc.whatsapp = cleanWhatsapp;
        ownerAcc.passwordHash = hashPassword(password);
        ownerAcc.policiesAcceptedAt = ownerAcc.policiesAcceptedAt || now;

        if (cleanEmail === OWNER_EMAIL) {
          db.ownerPasswordHash = ownerAcc.passwordHash;
          db.ownerPoliciesAcceptedAt = ownerAcc.policiesAcceptedAt;
          db.ownerProfile.name = ownerAcc.name;
          db.ownerProfile.phone = ownerAcc.phone;
          db.ownerProfile.whatsapp = ownerAcc.whatsapp;
        }

        return {
          status: 201 as const,
          traveler: {
            name: ownerAcc.name,
            email: ownerAcc.email,
            phone: ownerAcc.phone,
            whatsapp: ownerAcc.whatsapp,
            avatarUrl: ownerAcc.avatarUrl,
          },
          coOwners: buildCoOwnersList(db, ownerAcc.email),
        } as const;
      });

      if ('error' in ownerSignupResult) {
        res.status(ownerSignupResult.status).json({
          error: ownerSignupResult.error,
        });
        return;
      }

      const token = createSessionToken(cleanEmail, 'owner', rememberDevice);
      setSessionCookie(req, res, token, rememberDevice);
      res.status(201).json({
        token,
        role: 'owner',
        traveler: ownerSignupResult.traveler,
        coOwners: ownerSignupResult.coOwners,
      });
      return;
    }

    const result = await updateDb((db) => {
      const existing = db.accounts.find((a) => a.email.toLowerCase() === cleanEmail);
      if (existing) {
        return {
          status: 409 as const,
          error: 'An account with this email already exists. Please sign in.',
        } as const;
      }

      const inviteResolution = resolveInviteCodeOrganizer(db, cleanInviteCode);
      if (inviteResolution.error) {
        return {
          status: 400 as const,
          error: inviteResolution.error,
        } as const;
      }

      const now = new Date().toISOString();
      const created: StoredAccount = {
        id: `acc_${Date.now().toString(36)}`,
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        whatsapp: cleanWhatsapp || undefined,
        passwordHash: hashPassword(password),
        policiesAcceptedAt: now,
        ...(inviteResolution.organizer
          ? {
              invitedByOrganizerId: inviteResolution.organizer.id,
              invitedByOrganizerName: inviteResolution.organizer.businessName,
              inviteCodeUsed: inviteResolution.organizer.inviteCode || cleanInviteCode,
            }
          : {}),
        createdAt: now,
        lastSignedInAt: now,
      };
      db.accounts.unshift(created);
      unmarkDeletedId(ensureCatalogMeta(db).deletedClientIds, created.id);
      return { status: 201 as const, account: created } as const;
    });

    if ('error' in result) {
      res.status(result.status).json({
        error: result.error,
        code: 'code' in result ? result.code : undefined,
      });
      return;
    }

    const token = createSessionToken(result.account.email, 'client', rememberDevice);
    setSessionCookie(req, res, token, rememberDevice);
    res.status(201).json({
      token,
      role: 'client',
      account: sanitizeAccount(result.account),
      traveler: {
        name: result.account.name,
        email: result.account.email,
        phone: result.account.phone,
        whatsapp: result.account.whatsapp,
      },
    });
  });

  // Sign in (owner, trip organizer, or client)
  router.post('/auth/signin', async (req, res) => {
    const { email, password, phone, whatsapp, name, acceptedPolicies, keepSignedIn, portal, inviteCode } =
      req.body ?? {};
    const rememberDevice = Boolean(keepSignedIn);
    const requestedPortal = portal === 'organizer' ? 'organizer' : 'traveler';
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const cleanPhone = typeof phone === 'string' ? phone.trim() : '';
    const cleanWhatsapp = typeof whatsapp === 'string' ? whatsapp.trim() : '';
    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanInviteCode = typeof inviteCode === 'string' ? inviteCode.trim().toUpperCase() : '';

    if (!isValidEmail(cleanEmail)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }

    await readDb();
    if (isAuthorizedOwnerEmail(cleanEmail)) {
      const envOwnerPass =
        cleanEmail === OWNER_EMAIL ? process.env.OWNER_PASSWORD?.trim() : undefined;
      const ownerResult = await updateDb((db) => {
        const ownerAcc = getOrCreateOwnerAccount(db, cleanEmail);

        if (envOwnerPass) {
          if (!verifyPlainSecret(password, envOwnerPass)) {
            return { error: 'Incorrect owner password.' } as const;
          }
        } else if (ownerAcc.passwordHash) {
          if (!verifyPassword(password, ownerAcc.passwordHash)) {
            return { error: 'Incorrect owner password.' } as const;
          }
        } else {
          // First-time sign-in for this owner email: atomically set their personal owner password hash
          if (!ownerAcc.policiesAcceptedAt && !acceptedPolicies) {
            return {
              code: 'POLICIES_REQUIRED',
              error: 'Please accept Terms & Conditions and Privacy Policy.',
            } as const;
          }
          ownerAcc.passwordHash = hashPassword(password);
        }

        ownerAcc.policiesAcceptedAt = ownerAcc.policiesAcceptedAt || new Date().toISOString();
        if (cleanName) ownerAcc.name = cleanName;
        if (cleanPhone) ownerAcc.phone = cleanPhone;
        if (cleanWhatsapp) ownerAcc.whatsapp = cleanWhatsapp;

        if (cleanEmail === OWNER_EMAIL) {
          if (ownerAcc.passwordHash) db.ownerPasswordHash = ownerAcc.passwordHash;
          db.ownerPoliciesAcceptedAt = ownerAcc.policiesAcceptedAt;
          db.ownerProfile.name = ownerAcc.name;
          db.ownerProfile.phone = ownerAcc.phone;
          db.ownerProfile.whatsapp = ownerAcc.whatsapp;
          db.ownerProfile.avatarUrl = ownerAcc.avatarUrl;
        }

        return {
          traveler: {
            name: ownerAcc.name,
            email: ownerAcc.email,
            phone: ownerAcc.phone,
            whatsapp: ownerAcc.whatsapp,
            avatarUrl: ownerAcc.avatarUrl,
          },
          coOwners: buildCoOwnersList(db, ownerAcc.email),
        } as const;
      });

      if ('error' in ownerResult) {
        res
          .status(ownerResult.code === 'POLICIES_REQUIRED' ? 400 : 401)
          .json({ error: ownerResult.error, code: 'code' in ownerResult ? ownerResult.code : undefined });
        return;
      }

      const token = createSessionToken(cleanEmail, 'owner', rememberDevice);
      setSessionCookie(req, res, token, rememberDevice);
      res.json({
        token,
        role: 'owner',
        traveler: ownerResult.traveler,
        coOwners: ownerResult.coOwners,
      });
      return;
    }

    const authenticateOrganizer = async () => {
      const orgResult = await updateDb((db) => {
        const org = (db.organizers ?? []).find((o) => o.email.toLowerCase() === cleanEmail);
        if (!org) {
          return {
            status: 404 as const,
            code: 'ORGANIZER_NOT_FOUND',
            error:
              'No Trip Organiser account found with this email. Click "Apply as Trip Organiser" to submit your details to the owner.',
          } as const;
        }
        if (org.status === 'kicked') {
          return {
            status: 403 as const,
            code: 'ORGANIZER_KICKED',
            error: org.kickedReason
              ? `Your Trip Organiser account was removed from SIK Safaris: ${org.kickedReason}`
              : 'Your Trip Organiser account was removed from SIK Safaris for violating platform rules.',
          } as const;
        }
        if (org.status !== 'approved') {
          return {
            status: 403 as const,
            code: 'ORGANIZER_PENDING',
            error:
              'Your Trip Organiser application is still pending Owner approval. Please wait until the owner approves your dashboard access.',
          } as const;
        }
        if (org.passwordHash && !verifyPassword(password, org.passwordHash)) {
          return { status: 401 as const, error: 'Incorrect password for this Trip Organiser account.' } as const;
        }
        if (!org.passwordHash) {
          org.passwordHash = hashPassword(password);
        }
        const now = new Date().toISOString();
        org.policiesAcceptedAt = org.policiesAcceptedAt || now;
        org.lastSignedInAt = now;
        return { status: 200 as const, org } as const;
      });

      if ('error' in orgResult) {
        res.status(orgResult.status).json({
          error: orgResult.error,
          code: 'code' in orgResult ? orgResult.code : undefined,
        });
        return;
      }

      const token = createSessionToken(orgResult.org.email, 'organizer', rememberDevice);
      setSessionCookie(req, res, token, rememberDevice);
      res.json({
        token,
        role: 'organizer',
        organizer: sanitizeOrganizer(orgResult.org),
        traveler: {
          name: orgResult.org.contactPerson || orgResult.org.businessName,
          email: orgResult.org.email,
          phone: orgResult.org.phone,
          whatsapp: orgResult.org.whatsapp,
          avatarUrl: orgResult.org.avatarUrl,
        },
      });
    };

    if (requestedPortal === 'organizer') {
      await authenticateOrganizer();
      return;
    }

    // Client sign-in (or fallback to approved organiser if no client account exists)
    const clientResult = await updateDb((db) => {
      const existing = db.accounts.find((a) => a.email.toLowerCase() === cleanEmail);
      const now = new Date().toISOString();

      if (!existing) {
        const matchedOrg = (db.organizers ?? []).find(
          (o) => o.email.toLowerCase() === cleanEmail
        );
        if (matchedOrg) {
          return { status: 200 as const, redirectToOrganizer: true as const };
        }
        return {
          status: 404 as const,
          code: 'ACCOUNT_NOT_FOUND',
          error: 'No account found with this email. Please click "Create account" to register.',
        } as const;
      }

      if (existing.isLocked) {
        return {
          status: 403 as const,
          code: 'ACCOUNT_LOCKED',
          error:
            'Your account is locked. Please contact SIK Safaris to unlock it, or use Forgot password once unlocked.',
        } as const;
      }

      if (existing.passwordHash && !verifyPassword(password, existing.passwordHash)) {
        const nextAttempts = (existing.failedLoginAttempts ?? 0) + 1;
        existing.failedLoginAttempts = nextAttempts;
        if (nextAttempts >= 5) {
          existing.isLocked = true;
          existing.lockedAt = now;
          existing.lockedReason = 'Too many incorrect password attempts';
          return {
            status: 403 as const,
            code: 'ACCOUNT_LOCKED',
            error:
              'Too many incorrect password attempts. Your account has been locked for security—please contact SIK Safaris to unlock it.',
          } as const;
        }
        return { status: 401 as const, error: 'Incorrect password for this account.' } as const;
      }

      if (!existing.passwordHash) {
        existing.passwordHash = hashPassword(password);
      }
      const inviteResolution = resolveInviteCodeOrganizer(db, cleanInviteCode);
      if (inviteResolution.error) {
        return { status: 400 as const, error: inviteResolution.error } as const;
      }
      if (inviteResolution.organizer) {
        existing.invitedByOrganizerId = inviteResolution.organizer.id;
        existing.invitedByOrganizerName = inviteResolution.organizer.businessName;
        existing.inviteCodeUsed = inviteResolution.organizer.inviteCode || cleanInviteCode;
      }

      if (cleanPhone && cleanPhone.replace(/\D/g, '').length >= 7) {
        existing.phone = cleanPhone;
      }
      if (cleanWhatsapp) {
        existing.whatsapp = cleanWhatsapp;
      }
      existing.failedLoginAttempts = 0;
      existing.isLocked = false;
      existing.lockedAt = undefined;
      existing.lockedReason = undefined;
      existing.policiesAcceptedAt = existing.policiesAcceptedAt || existing.createdAt || now;
      existing.lastSignedInAt = now;
      return { status: 200 as const, account: existing } as const;
    });

    if ('redirectToOrganizer' in clientResult) {
      await authenticateOrganizer();
      return;
    }

    if ('error' in clientResult) {
      res
        .status(clientResult.status)
        .json({ error: clientResult.error, code: 'code' in clientResult ? clientResult.code : undefined });
      return;
    }

    const token = createSessionToken(clientResult.account.email, 'client', rememberDevice);
    setSessionCookie(req, res, token, rememberDevice);
    res.json({
      token,
      role: 'client',
      account: sanitizeAccount(clientResult.account),
      traveler: {
        name: clientResult.account.name,
        email: clientResult.account.email,
        phone: clientResult.account.phone,
        whatsapp: clientResult.account.whatsapp,
        avatarUrl: clientResult.account.avatarUrl,
      },
    });
  });

  // Verify credentials against legacy server.ts database (used to seamlessly migrate pre-Firebase accounts)
  router.post('/auth/legacy-verify', async (req, res) => {
    const { email, password } = req.body ?? {};
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!isValidEmail(cleanEmail) || typeof password !== 'string' || password.length < 6) {
      res.status(400).json({ verified: false, error: 'Valid email and password required.' });
      return;
    }

    await readDb();

    if (isAuthorizedOwnerEmail(cleanEmail)) {
      const db = await readDb();
      const envOwnerPass =
        cleanEmail === OWNER_EMAIL ? process.env.OWNER_PASSWORD?.trim() : undefined;
      const ownerSnap = readOwnerAccountSnapshot(db, cleanEmail);
      const valid = envOwnerPass
        ? verifyPlainSecret(password, envOwnerPass)
        : ownerSnap.passwordHash
        ? verifyPassword(password, ownerSnap.passwordHash)
        : false;
      if (!valid) {
        res.status(401).json({ verified: false, error: 'Invalid legacy credentials.' });
        return;
      }
      res.json({
        verified: true,
        role: 'owner',
        name: ownerSnap.name,
        phone: ownerSnap.phone,
        whatsapp: ownerSnap.whatsapp,
        policiesAcceptedAt: ownerSnap.policiesAcceptedAt,
      });
      return;
    }

    const db = await readDb();
    const org = (db.organizers ?? []).find((o) => o.email.toLowerCase() === cleanEmail);
    if (org) {
      if (org.status === 'kicked') {
        res.status(403).json({
          verified: false,
          code: 'ORGANIZER_KICKED',
          error: org.kickedReason || 'Trip Organiser access suspended.',
        });
        return;
      }
      if (!org.passwordHash || !verifyPassword(password, org.passwordHash)) {
        res.status(401).json({ verified: false, error: 'Invalid legacy credentials.' });
        return;
      }
      res.json({
        verified: true,
        role: 'organizer',
        name: org.contactPerson || org.businessName,
        phone: org.phone,
        whatsapp: org.whatsapp,
        policiesAcceptedAt: org.policiesAcceptedAt,
        organizer: sanitizeOrganizer(org),
      });
      return;
    }

    const legacyResult = await updateDb((writableDb) => {
      const existing = writableDb.accounts.find((a) => a.email.toLowerCase() === cleanEmail);
      if (!existing) {
        return { status: 404 as const, error: 'No legacy account found.' } as const;
      }
      if (existing.isLocked) {
        return {
          status: 403 as const,
          code: 'ACCOUNT_LOCKED',
          error:
            existing.lockedReason ||
            'Your account is temporarily locked. Please contact SIK Safaris Owner to unlock access.',
        } as const;
      }
      if (!existing.passwordHash || !verifyPassword(password, existing.passwordHash)) {
        const nextAttempts = (existing.failedLoginAttempts ?? 0) + 1;
        existing.failedLoginAttempts = nextAttempts;
        return { status: 401 as const, error: 'Invalid legacy credentials.' } as const;
      }
      existing.failedLoginAttempts = 0;
      return { status: 200 as const, account: existing } as const;
    });

    if ('error' in legacyResult) {
      res.status(legacyResult.status).json({
        verified: false,
        code: 'code' in legacyResult ? legacyResult.code : undefined,
        error: legacyResult.error,
      });
      return;
    }

    res.json({
      verified: true,
      role: 'client',
      name: legacyResult.account.name,
      phone: legacyResult.account.phone,
      whatsapp: legacyResult.account.whatsapp,
      inviteCodeUsed: legacyResult.account.inviteCodeUsed,
      policiesAcceptedAt: legacyResult.account.policiesAcceptedAt,
    });
  });

  // Continue with Google or Apple ID (verifies Firebase ID token cryptographically)
  async function handleFirebaseSocialAuth(
    providerLabel: 'Google' | 'Apple ID',
    req: AuthenticatedRequest,
    res: Response
  ) {
    const {
      idToken,
      acceptedPolicies,
      keepSignedIn,
      phone,
      whatsapp,
      portal,
      inviteCode,
      displayName,
    } = (req.body ?? {}) as {
      idToken?: unknown;
      acceptedPolicies?: unknown;
      keepSignedIn?: unknown;
      phone?: unknown;
      whatsapp?: unknown;
      portal?: unknown;
      inviteCode?: unknown;
      displayName?: unknown;
    };

    const rawIdToken = typeof idToken === 'string' ? idToken.trim() : '';
    if (!rawIdToken) {
      res.status(400).json({ error: `Missing ${providerLabel} sign-in token.` });
      return;
    }

    let claims;
    try {
      claims = await verifyFirebaseIdToken(rawIdToken);
    } catch (err) {
      res.status(401).json({
        error:
          err instanceof Error ? err.message : `${providerLabel} sign-in verification failed.`,
      });
      return;
    }

    const cleanEmail = claims.email.trim().toLowerCase();
    const rawDisplayName =
      typeof displayName === 'string' ? displayName.trim().slice(0, 120) : '';
    const googleName =
      (typeof claims.name === 'string' ? claims.name.trim().slice(0, 120) : '') || rawDisplayName;
    const googleAvatar =
      typeof claims.picture === 'string' && isSafeImageUrl(claims.picture)
        ? claims.picture
        : undefined;
    const cleanPhone = typeof phone === 'string' ? phone.trim() : '';
    const cleanWhatsapp = typeof whatsapp === 'string' ? whatsapp.trim() : '';
    const cleanInviteCode = typeof inviteCode === 'string' ? inviteCode.trim().toUpperCase() : '';
    const policiesAccepted = Boolean(acceptedPolicies);
    const rememberDevice = Boolean(keepSignedIn);
    const requestedPortal = portal === 'organizer' ? 'organizer' : 'traveler';

    await readDb();
    if (isAuthorizedOwnerEmail(cleanEmail)) {
      const hasEnvPrimaryPass =
        cleanEmail === OWNER_EMAIL && Boolean(process.env.OWNER_PASSWORD?.trim());
      const ownerResult = await updateDb((db) => {
        const ownerAcc = getOrCreateOwnerAccount(db, cleanEmail);
        const alreadyRegisteredOwner = Boolean(
          hasEnvPrimaryPass || ownerAcc.passwordHash || ownerAcc.policiesAcceptedAt
        );
        if (!alreadyRegisteredOwner && !policiesAccepted) {
          return {
            status: 400 as const,
            code: 'POLICIES_REQUIRED',
            error: 'Please accept Terms & Conditions and Privacy Policy to continue.',
          };
        }

        const now = new Date().toISOString();
        ownerAcc.policiesAcceptedAt = ownerAcc.policiesAcceptedAt || now;
        if (
          googleName &&
          (!ownerAcc.name || ownerAcc.name === 'Owner' || ownerAcc.name === defaultOwnerName(cleanEmail))
        ) {
          ownerAcc.name = googleName;
        }
        if (!ownerAcc.avatarUrl && googleAvatar) {
          ownerAcc.avatarUrl = googleAvatar;
        }
        if (cleanPhone && cleanPhone.replace(/\D/g, '').length >= 7 && !ownerAcc.phone) {
          ownerAcc.phone = cleanPhone;
        }
        if (cleanWhatsapp && !ownerAcc.whatsapp) {
          ownerAcc.whatsapp = cleanWhatsapp;
        }

        if (cleanEmail === OWNER_EMAIL) {
          db.ownerPoliciesAcceptedAt = ownerAcc.policiesAcceptedAt;
          db.ownerProfile.name = ownerAcc.name;
          db.ownerProfile.phone = ownerAcc.phone;
          db.ownerProfile.whatsapp = ownerAcc.whatsapp;
          db.ownerProfile.avatarUrl = ownerAcc.avatarUrl;
        }

        return {
          status: 200 as const,
          traveler: {
            name: ownerAcc.name,
            email: ownerAcc.email,
            phone: ownerAcc.phone,
            whatsapp: ownerAcc.whatsapp,
            avatarUrl: ownerAcc.avatarUrl,
          },
          coOwners: buildCoOwnersList(db, ownerAcc.email),
        };
      });

      if ('error' in ownerResult) {
        res.status(ownerResult.status).json({ error: ownerResult.error, code: ownerResult.code });
        return;
      }

      const token = createSessionToken(cleanEmail, 'owner', rememberDevice);
      setSessionCookie(req, res, token, rememberDevice);
      res.json({
        token,
        role: 'owner',
        traveler: ownerResult.traveler,
        coOwners: ownerResult.coOwners,
      });
      return;
    }

    if (requestedPortal === 'organizer') {
      const orgResult = await updateDb((db) => {
        const org = (db.organizers ?? []).find((o) => o.email.toLowerCase() === cleanEmail);
        if (!org) {
          return {
            status: 404 as const,
            code: 'ORGANIZER_NOT_FOUND',
            error:
              `No approved Trip Organiser account matches this ${providerLabel} email. Apply as a Trip Organiser first.`,
          };
        }
        if (org.status === 'kicked') {
          return {
            status: 403 as const,
            code: 'ORGANIZER_KICKED',
            error: org.kickedReason
              ? `Your Trip Organiser account was removed from SIK Safaris: ${org.kickedReason}`
              : 'Your Trip Organiser account was removed from SIK Safaris.',
          };
        }
        if (org.status !== 'approved') {
          return {
            status: 403 as const,
            code: 'ORGANIZER_PENDING',
            error: 'Your Trip Organiser application is still pending Owner approval.',
          };
        }
        const now = new Date().toISOString();
        org.lastSignedInAt = now;
        org.policiesAcceptedAt = org.policiesAcceptedAt || now;
        if (!org.avatarUrl && googleAvatar) org.avatarUrl = googleAvatar;
        return { status: 200 as const, org };
      });

      if ('error' in orgResult) {
        res.status(orgResult.status).json({ error: orgResult.error, code: orgResult.code });
        return;
      }

      const token = createSessionToken(orgResult.org.email, 'organizer', rememberDevice);
      setSessionCookie(req, res, token, rememberDevice);
      res.json({
        token,
        role: 'organizer',
        organizer: sanitizeOrganizer(orgResult.org),
        traveler: {
          name: orgResult.org.contactPerson || orgResult.org.businessName,
          email: orgResult.org.email,
          phone: orgResult.org.phone,
          whatsapp: orgResult.org.whatsapp,
          avatarUrl: orgResult.org.avatarUrl,
        },
      });
      return;
    }

    const clientResult = await updateDb((db) => {
      const inviteResolution = resolveInviteCodeOrganizer(db, cleanInviteCode);
      if (inviteResolution.error) {
        return {
          status: 400 as const,
          code: 'INVALID_INVITE_CODE',
          error: inviteResolution.error,
        };
      }

      const existing = db.accounts.find((a) => a.email.toLowerCase() === cleanEmail);
      const now = new Date().toISOString();

      if (!existing) {
        if (!policiesAccepted) {
          return {
            status: 400 as const,
            code: 'POLICIES_REQUIRED',
            error: 'Please accept Terms & Conditions and Privacy Policy to continue.',
          };
        }

        const fallbackName =
          googleName ||
          cleanEmail
            .split('@')[0]
            .replace(/[._-]+/g, ' ')
            .replace(/\b\w/g, (c) => c.toUpperCase());

        const created: StoredAccount = {
          id: `acc_${Date.now().toString(36)}`,
          name: fallbackName,
          email: cleanEmail,
          phone: cleanPhone.replace(/\D/g, '').length >= 7 ? cleanPhone : undefined,
          whatsapp: cleanWhatsapp || undefined,
          passwordHash: '',
          avatarUrl: googleAvatar,
          policiesAcceptedAt: now,
          ...(inviteResolution.organizer
            ? {
                invitedByOrganizerId: inviteResolution.organizer.id,
                invitedByOrganizerName: inviteResolution.organizer.businessName,
                inviteCodeUsed: inviteResolution.organizer.inviteCode || cleanInviteCode,
              }
            : {}),
          createdAt: now,
          lastSignedInAt: now,
        };
        db.accounts.unshift(created);
        return { status: 200 as const, account: created };
      }

      if (existing.isLocked) {
        return {
          status: 403 as const,
          code: 'ACCOUNT_LOCKED',
          error: 'This account is currently locked. Please contact SIK Safaris to unlock it.',
        };
      }

      if (inviteResolution.organizer) {
        existing.invitedByOrganizerId = inviteResolution.organizer.id;
        existing.invitedByOrganizerName = inviteResolution.organizer.businessName;
        existing.inviteCodeUsed = inviteResolution.organizer.inviteCode || cleanInviteCode;
      }
      existing.policiesAcceptedAt = existing.policiesAcceptedAt || existing.createdAt || now;
      existing.lastSignedInAt = now;
      if (!existing.name && googleName) existing.name = googleName;
      if (!existing.avatarUrl && googleAvatar) existing.avatarUrl = googleAvatar;
      if (cleanPhone && cleanPhone.replace(/\D/g, '').length >= 7 && !existing.phone) {
        existing.phone = cleanPhone;
      }
      if (cleanWhatsapp && !existing.whatsapp) {
        existing.whatsapp = cleanWhatsapp;
      }
      return { status: 200 as const, account: existing };
    });

    if ('error' in clientResult) {
      res.status(clientResult.status).json({ error: clientResult.error, code: clientResult.code });
      return;
    }

    const token = createSessionToken(clientResult.account.email, 'client', rememberDevice);
    setSessionCookie(req, res, token, rememberDevice);
    res.json({
      token,
      role: 'client',
      account: sanitizeAccount(clientResult.account),
      traveler: {
        name: clientResult.account.name,
        email: clientResult.account.email,
        phone: clientResult.account.phone,
        whatsapp: clientResult.account.whatsapp,
        avatarUrl: clientResult.account.avatarUrl,
      },
    });
  }

  router.post('/auth/google', async (req, res) => {
    await handleFirebaseSocialAuth('Google', req, res);
  });

  router.post('/auth/apple', async (req, res) => {
    await handleFirebaseSocialAuth('Apple ID', req, res);
  });

  // Sign out (clears persistent session cookie)
  router.post('/auth/signout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  // Update signed-in user profile (photo, name, phone, whatsapp)
  router.put('/auth/profile', requireActiveAuth, async (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const { name, phone, whatsapp, avatarUrl } = req.body ?? {};
    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanPhone = typeof phone === 'string' ? phone.trim() : '';
    const cleanWhatsapp = typeof whatsapp === 'string' ? whatsapp.trim() : '';
    const cleanAvatar = typeof avatarUrl === 'string' ? avatarUrl.trim() : '';

    if (!cleanName) {
      res.status(400).json({ error: 'Name is required.' });
      return;
    }
    if (!isSafeImageUrl(cleanAvatar)) {
      res.status(400).json({ error: 'Invalid profile image format.' });
      return;
    }

    if (user.role === 'owner') {
      const updated = await updateDb((db) => {
        const ownerAcc = getOrCreateOwnerAccount(db, user.email);
        ownerAcc.name = cleanName;
        ownerAcc.phone = cleanPhone || ownerAcc.phone || OWNER_PHONE;
        ownerAcc.whatsapp = cleanWhatsapp || undefined;
        ownerAcc.avatarUrl = cleanAvatar || undefined;

        if (user.email === OWNER_EMAIL) {
          db.ownerProfile.name = ownerAcc.name;
          db.ownerProfile.phone = ownerAcc.phone;
          db.ownerProfile.whatsapp = ownerAcc.whatsapp;
          db.ownerProfile.avatarUrl = ownerAcc.avatarUrl;
        }

        return {
          name: ownerAcc.name,
          email: ownerAcc.email,
          phone: ownerAcc.phone,
          whatsapp: ownerAcc.whatsapp,
          avatarUrl: ownerAcc.avatarUrl,
        };
      });
      res.json({ traveler: updated });
      return;
    }

    if (cleanPhone && cleanPhone.replace(/\D/g, '').length < 7) {
      res.status(400).json({ error: 'Please provide a valid contact phone number.' });
      return;
    }

    if (user.role === 'organizer') {
      const updatedOrg = await updateDb((db) => {
        const org = (db.organizers ?? []).find((o) => o.email.toLowerCase() === user.email);
        if (!org) return null;
        org.contactPerson = cleanName;
        if (cleanPhone) org.phone = cleanPhone;
        org.whatsapp = cleanWhatsapp || undefined;
        org.avatarUrl = cleanAvatar || undefined;
        org.updatedAt = new Date().toISOString();
        return {
          organizer: sanitizeOrganizer(org),
          traveler: {
            name: org.contactPerson,
            email: org.email,
            phone: org.phone,
            whatsapp: org.whatsapp,
            avatarUrl: org.avatarUrl,
          },
        };
      });

      if (!updatedOrg) {
        res.status(404).json({ error: 'Trip Organiser account not found.' });
        return;
      }
      res.json(updatedOrg);
      return;
    }

    const updated = await updateDb((db) => {
      const acc = db.accounts.find((a) => a.email.toLowerCase() === user.email);
      if (!acc) return null;
      acc.name = cleanName;
      if (cleanPhone) {
        acc.phone = cleanPhone;
      }
      acc.whatsapp = cleanWhatsapp || undefined;
      acc.avatarUrl = cleanAvatar || undefined;
      acc.lastSignedInAt = new Date().toISOString();
      return {
        name: acc.name,
        email: acc.email,
        phone: acc.phone,
        whatsapp: acc.whatsapp,
        avatarUrl: acc.avatarUrl,
      };
    });

    if (!updated) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    res.json({ traveler: updated });
  });

  // Forgot password (request a 15-minute 6-digit code for clients)
  router.post('/auth/forgot-password', async (req, res) => {
    const cleanEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!isValidEmail(cleanEmail)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    await readDb();
    if (isAuthorizedOwnerEmail(cleanEmail)) {
      res.json({
        ok: true,
        isOwner: true,
        message:
          'Owner passwords cannot be reset from the browser. Sign in with your own owner email password or update it in your Account modal once signed in.',
      });
      return;
    }

    await updateDb((db) => {
      const acc = db.accounts.find((a) => a.email.toLowerCase() === cleanEmail);
      if (!acc) return;

      const code = generateResetCode();
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 15 * 60 * 1000).toISOString();

      acc.resetCodeHash = hashResetCode(code);
      acc.resetCodePreview = code;
      acc.resetCodeExpiresAt = expiresAt;
      acc.resetAttempts = 0;

      db.inquiries.unshift({
        id: `inq_rst_${Date.now().toString(36)}`,
        name: acc.name,
        email: acc.email,
        phone: acc.phone,
        whatsapp: acc.whatsapp || acc.phone,
        inquiryType: 'Password Reset',
        destination: 'Account Password Reset Request',
        travelMonth: now.toISOString().slice(0, 7),
        groupSize: 1,
        message: `${acc.name} requested a password reset. Share their 15-minute reset code (${code}) after confirming via WhatsApp or phone.`,
        submittedAt: now.toISOString(),
        read: false,
      });
    });

    res.json({
      ok: true,
      isOwner: false,
      message:
        'If an account exists for that email, a 15-minute 6-digit reset code has been generated. Contact SIK Safaris on WhatsApp or Phone to receive your code, then enter it below.',
    });
  });

  // Reset password using 6-digit one-time code
  router.post('/auth/reset-password', async (req, res) => {
    const cleanEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const cleanCode = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!isValidEmail(cleanEmail)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    await readDb();
    if (isAuthorizedOwnerEmail(cleanEmail)) {
      res.status(403).json({
        error: 'Owner password resets must be configured via OWNER_PASSWORD in server secrets.',
      });
      return;
    }
    if (!/^\d{6}$/.test(cleanCode)) {
      res.status(400).json({ error: 'Please enter the 6-digit reset code.' });
      return;
    }
    if (newPassword.length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters.' });
      return;
    }

    const result = await updateDb((db) => {
      const acc = db.accounts.find((a) => a.email.toLowerCase() === cleanEmail);
      if (!acc) {
        return { status: 400 as const, error: 'Invalid or expired reset code. Please request a new one.' };
      }
      if (acc.isLocked) {
        return {
          status: 403 as const,
          error: 'This account is locked. Please contact SIK Safaris so the owner can unlock your account first.',
        };
      }
      if (!acc.resetCodeHash || !acc.resetCodeExpiresAt) {
        return { status: 400 as const, error: 'Invalid or expired reset code. Please request a new one.' };
      }

      if (Date.now() > Date.parse(acc.resetCodeExpiresAt)) {
        acc.resetCodeHash = undefined;
        acc.resetCodePreview = undefined;
        acc.resetCodeExpiresAt = undefined;
        acc.resetAttempts = 0;
        return { status: 400 as const, error: 'This reset code has expired. Please request a new code.' };
      }

      if ((acc.resetAttempts ?? 0) >= 5) {
        acc.resetCodeHash = undefined;
        acc.resetCodePreview = undefined;
        acc.resetCodeExpiresAt = undefined;
        acc.resetAttempts = 0;
        return {
          status: 429 as const,
          error: 'Too many incorrect attempts. Please request a fresh reset code.',
        };
      }

      if (!verifyResetCode(cleanCode, acc.resetCodeHash)) {
        acc.resetAttempts = (acc.resetAttempts ?? 0) + 1;
        return { status: 401 as const, error: 'Incorrect 6-digit reset code. Please check and try again.' };
      }

      acc.passwordHash = hashPassword(newPassword);
      acc.isLocked = false;
      acc.lockedAt = undefined;
      acc.lockedReason = undefined;
      acc.failedLoginAttempts = 0;
      acc.resetCodeHash = undefined;
      acc.resetCodePreview = undefined;
      acc.resetCodeExpiresAt = undefined;
      acc.resetAttempts = 0;
      acc.policiesAcceptedAt = acc.policiesAcceptedAt || new Date().toISOString();
      acc.lastSignedInAt = new Date().toISOString();

      return { status: 200 as const, account: acc };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    const rememberDevice = Boolean(req.body?.keepSignedIn);
    const token = createSessionToken(result.account.email, 'client', rememberDevice);
    setSessionCookie(req, res, token, rememberDevice);
    res.json({
      token,
      role: 'client',
      traveler: {
        name: result.account.name,
        email: result.account.email,
        phone: result.account.phone,
        whatsapp: result.account.whatsapp,
        avatarUrl: result.account.avatarUrl,
      },
    });
  });

  // Change password for authenticated users (clients or owner without env override)
  router.post('/auth/change-password', requireActiveAuth, async (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (newPassword.length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters.' });
      return;
    }

    if (user.role === 'owner') {
      if (user.email === OWNER_EMAIL && process.env.OWNER_PASSWORD?.trim()) {
        res.status(400).json({
          error: 'Primary owner password is controlled by OWNER_PASSWORD in server environment secrets.',
        });
        return;
      }

      const result = await updateDb((db) => {
        const ownerAcc = getOrCreateOwnerAccount(db, user.email);
        if (ownerAcc.passwordHash && !verifyPassword(currentPassword, ownerAcc.passwordHash)) {
          return { status: 401 as const, error: 'Current owner password is incorrect.' };
        }
        const nextHash = hashPassword(newPassword);
        ownerAcc.passwordHash = nextHash;
        if (user.email === OWNER_EMAIL) {
          db.ownerPasswordHash = nextHash;
        }
        return { status: 200 as const };
      });

      if ('error' in result) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json({ ok: true });
      return;
    }

    if (user.role === 'organizer') {
      const result = await updateDb((db) => {
        const org = (db.organizers ?? []).find((o) => o.email.toLowerCase() === user.email);
        if (!org) return { status: 404 as const, error: 'Trip Organiser account not found.' };
        if (org.passwordHash && !verifyPassword(currentPassword, org.passwordHash)) {
          return { status: 401 as const, error: 'Current password is incorrect.' };
        }
        org.passwordHash = hashPassword(newPassword);
        org.updatedAt = new Date().toISOString();
        return { status: 200 as const };
      });
      if ('error' in result) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json({ ok: true });
      return;
    }

    const result = await updateDb((db) => {
      const acc = db.accounts.find((a) => a.email.toLowerCase() === user.email);
      if (!acc) return { status: 404 as const, error: 'Account not found.' };
      if (acc.passwordHash && !verifyPassword(currentPassword, acc.passwordHash)) {
        return { status: 401 as const, error: 'Current password is incorrect.' };
      }
      acc.passwordHash = hashPassword(newPassword);
      return { status: 200 as const };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ok: true });
  });

  // Owner generates or refreshes a 15-minute 6-digit reset code for a client
  router.post('/owner/clients/:id/reset-code', requireOwner, async (req, res) => {
    const id = String(req.params.id);
    const result = await updateDb((db) => {
      const acc = db.accounts.find((a) => a.id === id);
      if (!acc) return null;
      const code = generateResetCode();
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      acc.isLocked = false;
      acc.lockedAt = undefined;
      acc.lockedReason = undefined;
      acc.failedLoginAttempts = 0;
      acc.resetCodeHash = hashResetCode(code);
      acc.resetCodePreview = code;
      acc.resetCodeExpiresAt = expiresAt;
      acc.resetAttempts = 0;
      return {
        clientId: acc.id,
        resetCode: code,
        expiresAt,
        account: sanitizeAccount(acc, true),
      };
    });

    if (!result) {
      res.status(404).json({ error: 'Client account not found.' });
      return;
    }
    res.json(result);
  });

  // Owner-only: unlock a client account (clears lock/failed attempts and optionally sets a temporary password or generates a 6-digit reset code)
  router.post('/owner/clients/:id/unlock', requireOwner, async (req, res) => {
    const id = String(req.params.id);
    const rawNewPassword =
      typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    const shouldGenerateCode = req.body?.generateCode !== false;

    if (rawNewPassword && rawNewPassword.length < 6) {
      res.status(400).json({ error: 'Temporary password must be at least 6 characters.' });
      return;
    }

    const result = await updateDb((db) => {
      const acc = db.accounts.find((a) => a.id === id);
      if (!acc) return null;

      acc.isLocked = false;
      acc.lockedAt = undefined;
      acc.lockedReason = undefined;
      acc.failedLoginAttempts = 0;
      acc.resetAttempts = 0;

      let issuedCode: string | undefined;
      if (rawNewPassword) {
        acc.passwordHash = hashPassword(rawNewPassword);
        acc.resetCodeHash = undefined;
        acc.resetCodePreview = undefined;
        acc.resetCodeExpiresAt = undefined;
      } else if (shouldGenerateCode) {
        issuedCode = generateResetCode();
        const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
        acc.resetCodeHash = hashResetCode(issuedCode);
        acc.resetCodePreview = issuedCode;
        acc.resetCodeExpiresAt = expiresAt;
      }

      return {
        ok: true,
        clientId: acc.id,
        mode: rawNewPassword ? ('password_set' as const) : ('code_generated' as const),
        resetCode: issuedCode,
        account: sanitizeAccount(acc, true),
      };
    });

    if (!result) {
      res.status(404).json({ error: 'Client account not found.' });
      return;
    }
    res.json(result);
  });

  // Owner-only: lock a client account (e.g., temporary hold)
  router.post('/owner/clients/:id/lock', requireOwner, async (req, res) => {
    const id = String(req.params.id);
    const rawReason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 140) : '';
    const result = await updateDb((db) => {
      const acc = db.accounts.find((a) => a.id === id);
      if (!acc) return null;
      acc.isLocked = true;
      acc.lockedAt = new Date().toISOString();
      acc.lockedReason = rawReason || 'Locked by owner';
      return {
        ok: true,
        account: sanitizeAccount(acc, true),
      };
    });

    if (!result) {
      res.status(404).json({ error: 'Client account not found.' });
      return;
    }
    res.json(result);
  });

  // Owner-only: permanently delete a registered client account (e.g., if violating rules)
  router.delete('/owner/clients/:id', requireOwner, async (req, res) => {
    const id = String(req.params.id);
    const result = await updateDb((db) => {
      const idx = db.accounts.findIndex((a) => a.id === id);
      if (idx === -1) return { status: 404 as const, error: 'Client account not found.' };

      const target = db.accounts[idx];
      if (isAuthorizedOwnerEmail(target.email)) {
        return {
          status: 403 as const,
          error: 'Owner accounts cannot be deleted from Registered Clients.',
        };
      }

      db.accounts.splice(idx, 1);
      recordDeletedId(ensureCatalogMeta(db).deletedClientIds, target.id);
      const targetEmailLower = target.email.toLowerCase();
      db.pendingEmailVerifications = db.pendingEmailVerifications.filter(
        (v) => v.email.toLowerCase() !== targetEmailLower
      );

      return {
        status: 200 as const,
        ok: true,
        deletedClientId: target.id,
        deletedEmail: target.email,
        deletedName: target.name,
      };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  // Owner dashboard live poll (registered clients, bookings, inquiries, chats, tickets, scanner devices, organisers)
  router.get('/owner/data', requireOwner, async (req: AuthenticatedRequest, res) => {
    const db = await readDb();
    const viewerEmail = req.user?.email ?? OWNER_EMAIL;
    res.json({
      accounts: db.accounts.map((acc) => sanitizeAccount(acc, true)),
      bookings: db.bookings,
      inquiries: db.inquiries,
      chatMessages: db.chatMessages,
      tickets: db.tickets,
      scannerDevices: db.scannerDevices.map(sanitizeScannerDevice),
      ticketDesign: db.ticketDesign,
      savedTicketDesigns: db.savedTicketDesigns,
      incomingEvents: db.incomingEvents.map((ev) => sanitizeIncomingEvent(ev, viewerEmail, true)),
      organizerOffers: Array.isArray(db.organizerOffers) ? db.organizerOffers : [],
      offerAnnouncements: buildOfferAnnouncements(db),
      reviews: Array.isArray(db.reviews) ? db.reviews : [],
      organizers: Array.isArray(db.organizers) ? db.organizers.map(sanitizeOrganizer) : [],
      coOwners: buildCoOwnersList(db, viewerEmail),
      partners: Array.isArray(db.partners) ? db.partners : [],
      payments: Array.isArray(db.payments) ? db.payments : [],
      paymentSettings: sanitizePublicPaymentSettings(db.paymentSettings),
      contactDesk: db.contactDesk,
      catalogMeta: ensureCatalogMeta(db),
    });
  });

  // Packages (Owner-only mutations)
  router.post('/packages', requireOwner, async (req, res) => {
    const pkg = req.body as Partial<SafariPackage>;
    if (!pkg?.title || !pkg?.country || !pkg?.region || !pkg?.category || !pkg?.packageType) {
      res.status(400).json({ error: 'Missing required package fields.' });
      return;
    }
    if (!isSafeImageUrl(pkg.imageUrl)) {
      res.status(400).json({ error: 'Invalid package image URL.' });
      return;
    }

    const now = new Date().toISOString();
    let isNewlyCreated = false;
    let clientEmailsCount = 0;

    const saved = await updateDb((db) => {
      const existing = pkg.id ? db.packages.find((p) => p.id === pkg.id) : undefined;
      isNewlyCreated = !existing;
      const existingOrgId = existing?.organiserId || existing?.organizerId;
      const preserveOrganiser =
        existing?.createdByRole === 'organiser' && Boolean(existingOrgId);
      const nextPkg: SafariPackage = {
        id: pkg.id || `${pkg.packageType === 'trip' ? 'trip' : 'pkg'}_${Date.now().toString(36)}`,
        packageType: pkg.packageType === 'trip' ? 'trip' : 'adventure',
        title: String(pkg.title).trim(),
        country: String(pkg.country).trim(),
        region: String(pkg.region).trim(),
        category: pkg.category!,
        durationDays: Math.max(1, Math.round(Number(pkg.durationDays) || 1)),
        maxGuests: Math.max(0, Math.round(Number(pkg.maxGuests) || 0)),
        pricePerPersonUsd: Math.max(0, Number(pkg.pricePerPersonUsd) || 0),
        ...(pkg.priceCurrency ? { priceCurrency: pkg.priceCurrency } : {}),
        ...(typeof pkg.priceAmount === 'number' && Number.isFinite(pkg.priceAmount)
          ? { priceAmount: Math.max(0, pkg.priceAmount) }
          : {}),
        bestSeason: String(pkg.bestSeason || 'Year-round').trim(),
        imageUrl: String(pkg.imageUrl || '').trim(),
        imageAlt: String(pkg.imageAlt || pkg.title).trim(),
        summary: String(pkg.summary || '').trim(),
        included: Array.isArray(pkg.included) ? pkg.included.map(String) : [],
        itinerary: Array.isArray(pkg.itinerary) ? pkg.itinerary : [],
        createdAt: existing?.createdAt || pkg.createdAt || now,
        ...(preserveOrganiser
          ? {
              organizerId: existingOrgId,
              organiserId: existingOrgId,
              organizerName: existing?.organizerName,
              organizerEmail: existing?.organizerEmail,
              createdByRole: 'organiser' as const,
            }
          : { createdByRole: 'owner' as const }),
      };
      const idx = db.packages.findIndex((p) => p.id === nextPkg.id);
      if (idx >= 0) {
        db.packages[idx] = nextPkg;
      } else {
        db.packages.unshift(nextPkg);
      }
      unmarkDeletedId(ensureCatalogMeta(db).deletedPackageIds, nextPkg.id);
      if (isNewlyCreated && !STARTER_PACKAGE_ID_SET.has(nextPkg.id)) {
        const priceLabel =
          nextPkg.priceCurrency && typeof nextPkg.priceAmount === 'number'
            ? formatTicketMoney(nextPkg.priceAmount, nextPkg.priceCurrency)
            : `$${nextPkg.pricePerPersonUsd.toLocaleString('en-US')}`;
        clientEmailsCount = dispatchTripNotificationEmails(db, {
          tripTitle: nextPkg.title,
          tripTypeLabel: nextPkg.packageType === 'trip' ? 'Uganda Beach Trip' : 'East Africa Adventure',
          destination: nextPkg.region,
          country: nextPkg.country,
          scheduleLabel: nextPkg.bestSeason,
          priceLabel: `${priceLabel} / person`,
          organizerName: nextPkg.organizerName || 'SIK Safaris',
          summary: nextPkg.summary,
        });
      }
      return nextPkg;
    });

    res.status(201).json({ package: saved, notifiedClientsCount: clientEmailsCount });
  });

  router.delete('/packages/:id', requireOwner, async (req, res) => {
    const id = String(req.params.id);
    await updateDb((db) => {
      db.packages = db.packages.filter((p) => p.id !== id);
      recordDeletedId(ensureCatalogMeta(db).deletedPackageIds, id);
    });
    res.json({ ok: true });
  });

  // Owner pricing config + bulk package prices
  router.put('/pricing', requireOwner, async (req, res) => {
    const { packages, pricingConfig } = (req.body ?? {}) as {
      packages?: SafariPackage[];
      pricingConfig?: OwnerPricingConfig;
    };
    if (!Array.isArray(packages) || !pricingConfig) {
      res.status(400).json({ error: 'Invalid pricing payload.' });
      return;
    }
    await updateDb((db) => {
      db.packages = packages;
      db.pricingConfig = pricingConfig;
    });
    res.json({ ok: true, packages, pricingConfig });
  });

  // Bookings
  router.get('/bookings', requireActiveAuth, async (req: AuthenticatedRequest, res) => {
    const db = await readDb();
    const user = req.user!;
    if (user.role === 'owner') {
      res.json({ bookings: db.bookings });
      return;
    }
    if (user.role === 'organizer') {
      const org = (db.organizers ?? []).find((o) => o.email.toLowerCase() === user.email);
      res.json({
        bookings: db.bookings.filter(
          (b) =>
            (org && b.organizerId === org.id) ||
            (b.organizerEmail && b.organizerEmail.trim().toLowerCase() === user.email) ||
            b.travelerEmail.trim().toLowerCase() === user.email
        ),
      });
      return;
    }
    res.json({
      bookings: db.bookings.filter((b) => b.travelerEmail.trim().toLowerCase() === user.email),
    });
  });

  router.post('/bookings', optionalAuth, async (req, res) => {
    const body = (req.body ?? {}) as Partial<TripBooking>;
    const cleanName = typeof body.travelerName === 'string' ? body.travelerName.trim() : '';
    const cleanEmail = typeof body.travelerEmail === 'string' ? body.travelerEmail.trim().toLowerCase() : '';
    const cleanPhone = typeof body.travelerPhone === 'string' ? body.travelerPhone.trim() : '';
    const cleanWhatsapp = typeof body.travelerWhatsapp === 'string' ? body.travelerWhatsapp.trim() : '';

    if (!cleanName || !isValidEmail(cleanEmail) || cleanPhone.replace(/\D/g, '').length < 7 || !body.departureDate) {
      res.status(400).json({ error: 'Please provide name, valid email, phone number, and departure date.' });
      return;
    }

    const rawInviteCode =
      typeof body.inviteCodeUsed === 'string'
        ? body.inviteCodeUsed.trim().toUpperCase().slice(0, 40)
        : '';

    const result = await updateDb((db) => {
      const pkg = db.packages.find((p) => p.id === body.packageId);
      const orgOffer = !pkg
        ? (db.organizerOffers ?? []).find((o) => o.id === body.packageId)
        : undefined;
      const incEvent =
        !pkg && !orgOffer
          ? db.incomingEvents.find((ev) => ev.id === body.packageId)
          : undefined;
      if (
        (orgOffer && !isAuthorizedOrganizerOffer(orgOffer)) ||
        (incEvent && !isAuthorizedIncomingEvent(incEvent))
      ) {
        return {
          error: 'This trip or adventure is awaiting Owner authorization and cannot be booked yet.',
        };
      }
      const tier: CampTier =
        body.campTier === 'Signature Tented' || body.campTier === 'Private Fly-Camp'
          ? body.campTier
          : 'Bush Canvas';
      const guests = Math.max(1, Math.round(Number(body.guests) || 1));

      const targetCapacity = orgOffer?.spotsAvailable ?? incEvent?.spotsAvailable;
      const targetPkgId = pkg?.id ?? orgOffer?.id ?? incEvent?.id;
      if (targetPkgId && typeof targetCapacity === 'number' && targetCapacity > 0) {
        const reservedGuests = db.bookings
          .filter((b) => b.packageId === targetPkgId && b.status !== 'Cancelled')
          .reduce((sum, b) => sum + Math.max(1, b.guests || 1), 0);
        if (reservedGuests + guests > targetCapacity) {
          const remaining = Math.max(0, targetCapacity - reservedGuests);
          return {
            error:
              remaining === 0
                ? 'All available spots for this departure are currently reserved.'
                : `Only ${remaining} ${remaining === 1 ? 'spot remains' : 'spots remain'} for this departure.`,
          };
        }
      }

      const tierExtra =
        pkg?.packageType === 'trip' || orgOffer?.offerType === 'trip' || incEvent?.eventType === 'trip'
          ? 0
          : db.pricingConfig.tierExtraUsd[tier] ?? CAMP_TIER_MULTIPLIER[tier].extraPerPerson;
      const computedTotalUsd = pkg
        ? (pkg.pricePerPersonUsd + tierExtra) * guests
        : orgOffer
        ? (orgOffer.pricePerPersonUsd + tierExtra) * guests
        : incEvent && typeof incEvent.priceUsd === 'number'
        ? (incEvent.priceUsd + tierExtra) * guests
        : Math.max(0, Number(body.totalUsd) || 0);

      const inviteOrg = rawInviteCode
        ? (db.organizers ?? []).find(
            (o) =>
              o.status === 'approved' &&
              o.inviteCode &&
              o.inviteCode.trim().toUpperCase() === rawInviteCode
          )
        : undefined;

      const resolvedOrganizerId =
        orgOffer?.organizerId ?? incEvent?.organizerId ?? pkg?.organizerId ?? inviteOrg?.id;
      const resolvedOrganizerName =
        orgOffer?.organizerName ??
        incEvent?.organizerName ??
        pkg?.organizerName ??
        inviteOrg?.businessName ??
        'SIK Safaris';
      const resolvedOrganizerEmail =
        orgOffer?.organizerEmail ??
        incEvent?.organizerEmail ??
        pkg?.organizerEmail ??
        inviteOrg?.email;

      const parsedEventDays =
        incEvent && typeof incEvent.durationDays === 'number' && incEvent.durationDays >= 1
          ? incEvent.durationDays
          : undefined;

      const now = new Date().toISOString();
      const booking: TripBooking = {
        id: `bk_${Date.now().toString(36)}`,
        reference: createBookingReference(),
        packageId: pkg?.id ?? orgOffer?.id ?? incEvent?.id ?? String(body.packageId || 'custom'),
        packageTitle:
          pkg?.title ??
          orgOffer?.title ??
          incEvent?.title ??
          String(body.packageTitle || 'Safari Booking'),
        packageType:
          pkg?.packageType ??
          orgOffer?.offerType ??
          incEvent?.eventType ??
          (body.packageType === 'trip' ? 'trip' : 'adventure'),
        country:
          pkg?.country ?? orgOffer?.country ?? incEvent?.country ?? String(body.country || 'Uganda'),
        departureDate: String(body.departureDate),
        durationDays:
          pkg?.durationDays ??
          orgOffer?.durationDays ??
          parsedEventDays ??
          Math.max(1, Number(body.durationDays) || 3),
        guests,
        campTier: tier,
        travelerName: cleanName,
        travelerEmail: cleanEmail,
        travelerPhone: cleanPhone,
        travelerWhatsapp: cleanWhatsapp || undefined,
        specialRequests: typeof body.specialRequests === 'string' ? body.specialRequests.trim() : '',
        totalUsd: computedTotalUsd,
        status: 'Pending Payment',
        ...(resolvedOrganizerId ? { organizerId: resolvedOrganizerId } : {}),
        organizerName: resolvedOrganizerName,
        ...(resolvedOrganizerEmail ? { organizerEmail: resolvedOrganizerEmail } : {}),
        ...(rawInviteCode ? { inviteCodeUsed: rawInviteCode } : {}),
        createdAt: now,
      };
      db.bookings.unshift(booking);

      const notification: ContactInquiry = {
        id: `inq_bk_${Date.now().toString(36)}`,
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        whatsapp: cleanWhatsapp || cleanPhone,
        inquiryType: 'New Booking',
        destination: `${booking.packageTitle} (${booking.reference})`,
        travelMonth: booking.departureDate.slice(0, 7),
        groupSize: booking.guests,
        message: `Booking request ${booking.reference} for ${booking.packageTitle} (Organised by ${resolvedOrganizerName} · ${booking.country}) departing ${booking.departureDate} · ${booking.guests} ${
          booking.guests === 1 ? 'guest' : 'guests'
        } · ${booking.campTier}${rawInviteCode ? ` · Invite Code: ${rawInviteCode}` : ''}${
          booking.specialRequests ? ` · Note: ${booking.specialRequests}` : ''
        }`,
        submittedAt: now,
        read: false,
      };
      db.inquiries.unshift(notification);

      return {
        booking,
        notification,
        checkoutToken: createCheckoutToken(booking.id, booking.reference, booking.travelerEmail),
      };
    });

    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }

    res.status(201).json(result);
  });

  // Owner confirms booking after payment
  router.patch('/bookings/:id/confirm', requireOwner, async (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    const updated = await updateDb((db) => {
      const booking = db.bookings.find((b) => b.id === id);
      if (!booking) return null;
      const pendingPayment = (db.payments ?? []).find(
        (p) => p.bookingId === booking.id && p.status === 'pending_verification'
      );
      if (pendingPayment) {
        const out = applyCompletedPaymentSettlement(db, pendingPayment, req.user?.email);
        if (out.booking) {
          out.booking.status = 'Confirmed';
        }
        return out.booking ?? booking;
      }
      booking.status = 'Confirmed';
      return booking;
    });
    if (!updated) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    res.json({ booking: updated });
  });

  // Cancel booking (owner, trip organiser, or booking owner)
  router.patch('/bookings/:id/cancel', requireActiveAuth, async (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    const user = req.user!;
    const result = await updateDb((db) => {
      const booking = db.bookings.find((b) => b.id === id);
      if (!booking) return { status: 404 as const, error: 'Booking not found.' };
      const org =
        user.role === 'organizer'
          ? (db.organizers ?? []).find((o) => o.email.toLowerCase() === user.email)
          : undefined;
      const isMyOrgBooking = Boolean(org && booking.organizerId === org.id);
      if (
        user.role !== 'owner' &&
        !isMyOrgBooking &&
        booking.travelerEmail.trim().toLowerCase() !== user.email
      ) {
        return { status: 403 as const, error: 'Not authorized to cancel this booking.' };
      }
      booking.status = 'Cancelled';
      return { status: 200 as const, booking };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ booking: result.booking });
  });

  router.delete('/bookings/:id', requireActiveAuth, async (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    const user = req.user!;
    const result = await updateDb((db) => {
      const booking = db.bookings.find((b) => b.id === id);
      if (!booking) return { status: 404 as const, error: 'Booking not found.' };
      if (user.role !== 'owner' && booking.travelerEmail.trim().toLowerCase() !== user.email) {
        return { status: 403 as const, error: 'Not authorized to delete this booking.' };
      }
      db.bookings = db.bookings.filter((b) => b.id !== id);
      return { status: 200 as const };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ok: true });
  });

  // Inquiries & Feedback
  router.post('/inquiries', optionalAuth, async (req, res) => {
    const body = (req.body ?? {}) as Partial<ContactInquiry>;
    const cleanName = typeof body.name === 'string' ? body.name.trim() : '';
    const cleanEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const cleanWhatsapp = typeof body.whatsapp === 'string' ? body.whatsapp.trim() : '';
    const inquiryType = body.inquiryType === 'Feedback' ? 'Feedback' : 'Trip Inquiry';
    const message = typeof body.message === 'string' ? body.message.trim() : '';

    if (!cleanName || !isValidEmail(cleanEmail)) {
      res.status(400).json({ error: 'Name and valid email are required.' });
      return;
    }
    if (inquiryType === 'Feedback' && !message) {
      res.status(400).json({ error: 'Please enter your feedback message.' });
      return;
    }

    const result = await updateDb((db) => {
      const now = new Date().toISOString();
      const destination =
        inquiryType === 'Feedback'
          ? 'General Client Feedback'
          : String(body.destination || 'Uganda Beaches — Ssese Islands & Entebbe');
      const travelMonth = String(body.travelMonth || '2027-07');
      const groupSize = Math.max(1, Number(body.groupSize) || 2);

      const inquiry: ContactInquiry = {
        id: `inq_${Date.now().toString(36)}`,
        name: cleanName,
        email: cleanEmail,
        whatsapp: cleanWhatsapp || undefined,
        inquiryType,
        destination,
        travelMonth,
        groupSize,
        message: message || 'Requesting custom East Africa itinerary and availability.',
        submittedAt: now,
        read: false,
      };
      db.inquiries.unshift(inquiry);

      let quoteBooking: TripBooking | null = null;
      if (inquiryType === 'Trip Inquiry') {
        const matchedAcc = db.accounts.find((a) => a.email.toLowerCase() === cleanEmail);
        const isUgandaBeach = destination.toLowerCase().includes('beach');
        const country = destination.split('—')[0].replace(/Beaches/i, '').trim() || 'Uganda';
        quoteBooking = {
          id: `bk_${Date.now().toString(36)}`,
          reference: createBookingReference(),
          packageId: 'custom',
          packageTitle: `Custom ${isUgandaBeach ? 'Beach Trip' : 'East Africa Safari'}: ${destination}`,
          packageType: isUgandaBeach ? 'trip' : 'adventure',
          country,
          departureDate: `${travelMonth}-15`,
          durationDays: isUgandaBeach ? 3 : 5,
          guests: groupSize,
          campTier: 'Signature Tented',
          travelerName: cleanName,
          travelerEmail: cleanEmail,
          travelerPhone: matchedAcc?.phone,
          travelerWhatsapp: cleanWhatsapp || matchedAcc?.whatsapp,
          specialRequests: inquiry.message,
          totalUsd: groupSize * (isUgandaBeach ? 380 : 2100),
          status: 'Pending Quote',
          createdAt: now,
        };
        db.bookings.unshift(quoteBooking);
      }

      return { inquiry, quoteBooking };
    });

    res.status(201).json(result);
  });

  router.patch('/inquiries/:id/read', requireOwner, async (req, res) => {
    const id = String(req.params.id);
    await updateDb((db) => {
      const target = db.inquiries.find((i) => i.id === id);
      if (target) target.read = true;
    });
    res.json({ ok: true });
  });

  router.patch('/inquiries/read-all', requireOwner, async (_req, res) => {
    await updateDb((db) => {
      db.inquiries.forEach((i) => {
        i.read = true;
      });
    });
    res.json({ ok: true });
  });

  router.delete('/inquiries/:id', requireOwner, async (req, res) => {
    const id = String(req.params.id);
    await updateDb((db) => {
      db.inquiries = db.inquiries.filter((i) => i.id !== id);
    });
    res.json({ ok: true });
  });

  // Direct Chat Messages (Owner <-> Travelers & Trip Organisers)
  router.get('/chat', requireActiveAuth, async (req: AuthenticatedRequest, res) => {
    const db = await readDb();
    const user = req.user!;
    const messages =
      user.role === 'owner'
        ? db.chatMessages
        : db.chatMessages.filter((m) => m.clientEmail.toLowerCase() === user.email);
    res.json({ chatMessages: messages });
  });

  router.post('/chat', requireActiveAuth, async (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const { clientEmail, clientName, text } = req.body ?? {};
    const cleanText = typeof text === 'string' ? text.trim() : '';
    if (!cleanText || cleanText.length > 2000) {
      res.status(400).json({ error: 'Message text is required (max 2000 characters).' });
      return;
    }

    const msg = await updateDb((db) => {
      const targetEmail =
        user.role === 'owner'
          ? String(clientEmail || '').trim().toLowerCase()
          : user.email;
      if (!isValidEmail(targetEmail)) return null;

      const matchedAcc = db.accounts.find((a) => a.email.toLowerCase() === targetEmail);
      const matchedOrg = (db.organizers ?? []).find((o) => o.email.toLowerCase() === targetEmail);
      const resolvedName =
        String(clientName || '').trim() ||
        matchedAcc?.name ||
        matchedOrg?.businessName ||
        targetEmail.split('@')[0];

      const nextMsg: DirectChatMessage = {
        id: `msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        clientEmail: targetEmail,
        clientName: resolvedName,
        senderRole:
          user.role === 'owner'
            ? 'owner'
            : user.role === 'organizer'
            ? 'organizer'
            : 'client',
        text: cleanText,
        sentAt: new Date().toISOString(),
        readByOwner: user.role === 'owner',
        readByClient: user.role !== 'owner',
      };
      db.chatMessages.push(nextMsg);
      return nextMsg;
    });

    if (!msg) {
      res.status(400).json({ error: 'Valid recipient email is required.' });
      return;
    }
    res.status(201).json({ message: msg });
  });

  router.patch('/chat/read', requireActiveAuth, async (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const rawClientEmail = typeof req.body?.clientEmail === 'string' ? req.body.clientEmail : '';
    const targetEmail = user.role === 'owner' ? rawClientEmail.trim().toLowerCase() : user.email;
    if (!targetEmail) {
      res.json({ ok: true });
      return;
    }

    await updateDb((db) => {
      db.chatMessages.forEach((m) => {
        if (m.clientEmail.toLowerCase() !== targetEmail) return;
        if (user.role === 'owner' && (m.senderRole === 'client' || m.senderRole === 'organizer')) {
          m.readByOwner = true;
        } else if (user.role !== 'owner' && m.senderRole === 'owner') {
          m.readByClient = true;
        }
      });
    });
    res.json({ ok: true });
  });

  // Traveler Trip Reviews (Completed / Confirmed trips only, tied to tripId)
  router.post('/reviews', requireActiveAuth, async (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const bookingId = typeof body.bookingId === 'string' ? body.bookingId.trim() : '';
    const rating = Math.round(Number(body.rating) || 0);
    const comment = typeof body.comment === 'string' ? body.comment.trim().slice(0, 1200) : '';

    if (!bookingId) {
      res.status(400).json({ error: 'Please select a completed/confirmed booking to review.' });
      return;
    }
    if (rating < 1 || rating > 5) {
      res.status(400).json({ error: 'Please pick a star rating from 1 to 5.' });
      return;
    }
    if (comment.length < 3) {
      res.status(400).json({ error: 'Please write a short comment (at least 3 characters).' });
      return;
    }

    const result = await updateDb((db) => {
      if (!Array.isArray(db.reviews)) db.reviews = [];
      const booking = db.bookings.find((b) => b.id === bookingId);
      if (!booking) {
        return { status: 404 as const, error: 'Booking not found.' };
      }
      if (
        user.role !== 'owner' &&
        booking.travelerEmail.trim().toLowerCase() !== user.email.toLowerCase()
      ) {
        return {
          status: 403 as const,
          error: 'You can only review trips from your own bookings.',
        };
      }
      if (booking.status !== 'Confirmed') {
        return {
          status: 400 as const,
          error: 'Only confirmed / completed trips can be reviewed.',
        };
      }

      const now = new Date().toISOString();
      const existing = db.reviews.find((r) => r.bookingId === booking.id);
      if (existing) {
        existing.rating = rating;
        existing.comment = comment;
        existing.tripId = booking.packageId;
        existing.tripTitle = booking.packageTitle;
        existing.organizerId = booking.organizerId;
        existing.organizerName = booking.organizerName;
        existing.updatedAt = now;
        return { status: 200 as const, review: existing };
      }

      const created: TripReview = {
        id: `rev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        tripId: booking.packageId,
        tripTitle: booking.packageTitle,
        bookingId: booking.id,
        organizerId: booking.organizerId,
        organizerName: booking.organizerName,
        travelerName: booking.travelerName,
        travelerEmail: booking.travelerEmail.toLowerCase(),
        rating,
        comment,
        createdAt: now,
        updatedAt: now,
      };
      db.reviews.unshift(created);
      return { status: 201 as const, review: created };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(result.status).json({ review: result.review });
  });

  router.delete('/reviews/:id', requireActiveAuth, async (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const id = String(req.params.id);
    const result = await updateDb((db) => {
      if (!Array.isArray(db.reviews)) db.reviews = [];
      const target = db.reviews.find((r) => r.id === id);
      if (!target) return { status: 404 as const, error: 'Review not found.' };
      if (
        user.role !== 'owner' &&
        target.travelerEmail.trim().toLowerCase() !== user.email.toLowerCase()
      ) {
        return { status: 403 as const, error: 'Not authorized to remove this review.' };
      }
      db.reviews = db.reviews.filter((r) => r.id !== id);
      return { status: 200 as const };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ok: true });
  });

  // Signed-in Traveler/User: Report a Rule Violation on a Trip Organiser (notifies Owner & puts red spot)
  router.post(
    '/organizers/:id/report-violation',
    requireActiveAuth,
    async (req: AuthenticatedRequest, res) => {
      const user = req.user!;
      const id = String(req.params.id);
      const body = (req.body ?? {}) as Record<string, unknown>;
      const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 600) : '';
      const tripTitle = typeof body.tripTitle === 'string' ? body.tripTitle.trim().slice(0, 120) : '';

      if (reason.length < 5) {
        res.status(400).json({ error: 'Please describe the rule violation (at least 5 characters).' });
        return;
      }

      const result = await updateDb((db) => {
        if (!Array.isArray(db.organizers)) db.organizers = [];
        const org = db.organizers.find((o) => o.id === id);
        if (!org) return null;

        const reporterAcc = db.accounts.find((a) => a.email.toLowerCase() === user.email);
        const reporterName = reporterAcc?.name || user.email.split('@')[0];
        const now = new Date().toISOString();

        const violation: OrganizerViolation = {
          id: `vio_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
          reason,
          reportedByName: reporterName,
          reportedByEmail: user.email,
          ...(tripTitle ? { tripTitle } : {}),
          resolved: false,
          createdAt: now,
        };
        org.violations = [violation, ...(Array.isArray(org.violations) ? org.violations : [])];
        org.hasUnreadViolation = true;
        org.updatedAt = now;

        const inquiry: ContactInquiry = {
          id: `inq_vio_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
          name: `${org.businessName} (${org.contactPerson})`,
          email: org.email,
          phone: org.phone,
          whatsapp: org.whatsapp || org.phone,
          inquiryType: 'Rule Violation',
          organizerId: org.id,
          destination: tripTitle || `${org.location}, ${org.country}`,
          travelMonth: now.slice(0, 7),
          groupSize: 1,
          message: `Rule violation reported by ${reporterName} (${user.email})${
            tripTitle ? ` on "${tripTitle}"` : ''
          }: ${reason}`,
          submittedAt: now,
          read: false,
        };
        db.inquiries.unshift(inquiry);

        return { violation, inquiry };
      });

      if (!result) {
        res.status(404).json({ error: 'Trip Organiser not found.' });
        return;
      }
      res.status(201).json({ ok: true, violation: result.violation });
    }
  );

  // Public Client Digital Ticket Pass lookup by cryptographic qrToken
  router.get('/tickets/pass', async (req, res) => {
    const rawToken = typeof req.query.token === 'string' ? req.query.token : '';
    const lookup = extractTicketLookup(rawToken);
    if (!lookup.qrToken) {
      res.status(404).json({ error: 'Ticket pass not found.' });
      return;
    }

    const db = await readDb();
    const ticket = db.tickets.find((t) => t.qrToken === lookup.qrToken);
    if (!ticket) {
      res.status(404).json({ error: 'Ticket pass not found or invalid.' });
      return;
    }

    const ticketDesignEntry = ticket.designId
      ? db.savedTicketDesigns.find((d) => d.id === ticket.designId)?.design
      : undefined;

    const ticketOrg = ticket.organizerId
      ? (db.organizers ?? []).find((o) => o.id === ticket.organizerId)
      : undefined;
    const organizerResolvedDesign = ticketOrg
      ? buildOrganizerTicketDesign(ticketOrg)
      : ticket.organizerName
      ? buildOrganizerTicketDesign({
          businessName: ticket.organizerName,
          initials: ticket.organizerInitials,
          phone: ticket.organizerPhone || '',
          email: ticket.organizerEmail || '',
          logoUrl: ticket.organizerLogoUrl,
        })
      : undefined;

    res.json({
      pass: {
        ticketCode: ticket.ticketCode,
        qrToken: ticket.qrToken,
        packageTitle: ticket.packageTitle,
        packageType: ticket.packageType,
        country: ticket.country,
        departureDate: ticket.departureDate,
        holderName: ticket.holderName,
        secondaryHolderName: ticket.secondaryHolderName,
        guestsCount: ticket.guestsCount,
        guestsList: ticket.guestsList,
        batchIndex: ticket.batchIndex,
        batchTotal: ticket.batchTotal,
        paymentStatus: ticket.paymentStatus,
        paymentCurrency: ticket.paymentCurrency,
        totalAmount: ticket.totalAmount,
        amountPaid: ticket.amountPaid,
        balanceAmount: ticket.balanceAmount,
        ticketTier: ticket.ticketTier ?? 'Regular',
        status: ticket.status,
        designId: ticket.designId,
        usedAt: ticket.usedAt,
        bookingReference: ticket.bookingReference,
        ...(ticket.organizerName ? { organizerName: ticket.organizerName } : {}),
        ...(ticket.organizerInitials || ticketOrg
          ? {
              organizerInitials:
                ticket.organizerInitials ||
                getOrganizerInitials(ticketOrg?.businessName || ticket.organizerName, ticketOrg?.initials),
            }
          : {}),
        ...(ticket.organizerPhone || ticketOrg?.phone
          ? { organizerPhone: ticket.organizerPhone || ticketOrg?.phone }
          : {}),
        ...(ticket.organizerEmail || ticketOrg?.email
          ? { organizerEmail: ticket.organizerEmail || ticketOrg?.email }
          : {}),
        ...(ticket.organizerLogoUrl || ticketOrg?.logoUrl || ticketOrg?.avatarUrl
          ? { organizerLogoUrl: ticket.organizerLogoUrl || ticketOrg?.logoUrl || ticketOrg?.avatarUrl }
          : {}),
      },
      design: ticketDesignEntry ?? organizerResolvedDesign ?? db.ticketDesign,
    });
  });

  function sanitizeTicketDesignInput(
    body: Partial<TicketDesignConfig>,
    current: TicketDesignConfig
  ): { error?: string; design?: TicketDesignConfig } {
    if (body.logoUrl !== undefined && body.logoUrl !== '' && !isSafeImageUrl(body.logoUrl)) {
      return { error: 'Invalid ticket logo image URL.' };
    }
    if (
      body.bannerImageUrl !== undefined &&
      body.bannerImageUrl !== '' &&
      !isSafeImageUrl(body.bannerImageUrl)
    ) {
      return { error: 'Invalid ticket banner artwork image URL.' };
    }

    const layoutStyle: TicketLayoutStyle =
      body.layoutStyle === 'minimal' || body.layoutStyle === 'editorial'
        ? body.layoutStyle
        : 'boarding';

    const cleanInitials =
      typeof body.initials === 'string'
        ? sanitizeOrganizerInitialsInput(body.initials) || current.initials
        : current.initials;

    return {
      design: {
        logoUrl:
          typeof body.logoUrl === 'string'
            ? body.logoUrl.trim()
            : current.logoUrl,
        showLogo: typeof body.showLogo === 'boolean' ? body.showLogo : current.showLogo,
        brandTitle:
          typeof body.brandTitle === 'string' && body.brandTitle.trim()
            ? body.brandTitle.trim().slice(0, 60)
            : current.brandTitle,
        tagline:
          typeof body.tagline === 'string'
            ? body.tagline.trim().slice(0, 90)
            : current.tagline,
        headerBgColor: sanitizeHexColor(body.headerBgColor, current.headerBgColor),
        accentColor: sanitizeHexColor(body.accentColor, current.accentColor),
        surfaceColor: sanitizeHexColor(body.surfaceColor, current.surfaceColor),
        textColor: sanitizeHexColor(body.textColor, current.textColor),
        layoutStyle,
        footerNote:
          typeof body.footerNote === 'string'
            ? body.footerNote.trim().slice(0, 160)
            : current.footerNote,
        contactLine:
          typeof body.contactLine === 'string'
            ? body.contactLine.trim().slice(0, 90)
            : current.contactLine,
        showGuestCount:
          typeof body.showGuestCount === 'boolean' ? body.showGuestCount : current.showGuestCount,
        showCountry:
          typeof body.showCountry === 'boolean' ? body.showCountry : current.showCountry,
        qrFrameLabel:
          typeof body.qrFrameLabel === 'string' && body.qrFrameLabel.trim()
            ? body.qrFrameLabel.trim().slice(0, 60)
            : current.qrFrameLabel,
        ...(cleanInitials ? { initials: cleanInitials } : {}),
        bannerImageUrl:
          typeof body.bannerImageUrl === 'string'
            ? body.bannerImageUrl.trim()
            : current.bannerImageUrl || '',
        badgeText:
          typeof body.badgeText === 'string'
            ? body.badgeText.trim().slice(0, 32)
            : current.badgeText || '',
        extraDetails:
          typeof body.extraDetails === 'string'
            ? body.extraDetails.trim().slice(0, 140)
            : current.extraDetails || '',
      },
    };
  }

  // Owner: Customize active ticket appearance & logo
  router.put('/owner/ticket-design', requireOwner, async (req, res) => {
    const body = (req.body ?? {}) as Partial<TicketDesignConfig>;
    const currentDb = await readDb();
    const check = sanitizeTicketDesignInput(body, currentDb.ticketDesign ?? DEFAULT_TICKET_DESIGN);
    if (check.error || !check.design) {
      res.status(400).json({ error: check.error || 'Invalid ticket design.' });
      return;
    }

    const saved = await updateDb((db) => {
      db.ticketDesign = check.design!;
      return check.design!;
    });

    res.json({ ticketDesign: saved });
  });

  // Owner: Save a new custom ticket design into the Saved Designs library (or update existing)
  router.post('/owner/ticket-designs', requireOwner, async (req, res) => {
    const { id, name, design } = (req.body ?? {}) as {
      id?: unknown;
      name?: unknown;
      design?: Partial<TicketDesignConfig>;
    };
    const cleanName = typeof name === 'string' ? name.trim().slice(0, 60) : '';
    if (!cleanName) {
      res.status(400).json({ error: 'Please enter a name for this ticket design.' });
      return;
    }

    const currentDb = await readDb();
    const check = sanitizeTicketDesignInput(
      design ?? {},
      currentDb.ticketDesign ?? DEFAULT_TICKET_DESIGN
    );
    if (check.error || !check.design) {
      res.status(400).json({ error: check.error || 'Invalid ticket design.' });
      return;
    }

    const now = new Date().toISOString();
    const result = await updateDb((db) => {
      const targetId = typeof id === 'string' && id.trim() ? id.trim() : '';
      const existing = targetId ? db.savedTicketDesigns.find((d) => d.id === targetId) : undefined;
      if (existing) {
        existing.name = cleanName;
        existing.design = check.design!;
        existing.updatedAt = now;
        return { savedDesigns: db.savedTicketDesigns, savedDesign: existing };
      }

      const createdItem: SavedTicketDesign = {
        id: `des_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName,
        design: check.design!,
        createdAt: now,
        updatedAt: now,
      };
      db.savedTicketDesigns.unshift(createdItem);
      return { savedDesigns: db.savedTicketDesigns, savedDesign: createdItem };
    });

    res.status(201).json(result);
  });

  // Owner: Delete a saved custom ticket design
  router.delete('/owner/ticket-designs/:id', requireOwner, async (req, res) => {
    const id = String(req.params.id);
    const savedDesigns = await updateDb((db) => {
      db.savedTicketDesigns = db.savedTicketDesigns.filter((d) => d.id !== id);
      return db.savedTicketDesigns;
    });
    res.json({ savedDesigns });
  });

  // Owner: Generate one or many tickets (with unique QR tokens)
  router.post('/owner/tickets', requireOwner, async (req, res) => {
    const body = (req.body ?? {}) as {
      bookingId?: unknown;
      packageId?: unknown;
      packageTitle?: unknown;
      packageType?: unknown;
      country?: unknown;
      departureDate?: unknown;
      holderName?: unknown;
      secondaryHolderName?: unknown;
      holderEmail?: unknown;
      holderPhone?: unknown;
      holderWhatsapp?: unknown;
      guestsCount?: unknown;
      guestsList?: unknown;
      quantity?: unknown;
      guestNames?: unknown;
      paymentStatus?: unknown;
      paymentCurrency?: unknown;
      totalAmount?: unknown;
      amountPaid?: unknown;
      balanceAmount?: unknown;
      ticketTier?: unknown;
      designId?: unknown;
      notes?: unknown;
    };

    const holderName = typeof body.holderName === 'string' ? body.holderName.trim() : '';
    const secondaryHolderName =
      typeof body.secondaryHolderName === 'string'
        ? body.secondaryHolderName.trim().slice(0, 120)
        : '';
    const departureDate = typeof body.departureDate === 'string' ? body.departureDate.trim() : '';
    const quantity = Math.max(1, Math.min(2000, Math.floor(Number(body.quantity) || 1)));
    const guestsCount = Math.max(1, Math.min(500, Math.floor(Number(body.guestsCount) || 1)));
    const guestsList = sanitizeTicketGuestsList(body.guestsList, guestsCount, holderName);
    const resolvedPayment = resolveTicketPaymentInput({
      paymentStatus: body.paymentStatus,
      paymentCurrency: body.paymentCurrency,
      totalAmount: body.totalAmount,
      amountPaid: body.amountPaid,
      balanceAmount: body.balanceAmount,
    });
    if (resolvedPayment.error) {
      res.status(400).json({ error: resolvedPayment.error });
      return;
    }
    const ticketTier = sanitizeTicketTier(body.ticketTier);

    if (!holderName) {
      res.status(400).json({ error: 'Client / holder name is required to generate tickets.' });
      return;
    }
    if (!departureDate) {
      res.status(400).json({ error: 'Departure or trip date is required.' });
      return;
    }

    const rawGuestNames = Array.isArray(body.guestNames)
      ? body.guestNames.map((g) => (typeof g === 'string' ? g.trim() : ''))
      : [];

    const created = await updateDb((db) => {
      const booking =
        typeof body.bookingId === 'string' && body.bookingId
          ? db.bookings.find((b) => b.id === body.bookingId)
          : undefined;
      const pkg =
        typeof body.packageId === 'string' && body.packageId
          ? db.packages.find((p) => p.id === body.packageId)
          : undefined;
      const requestedDesignId =
        typeof body.designId === 'string' &&
        body.designId.trim() &&
        db.savedTicketDesigns.some((d) => d.id === body.designId)
          ? body.designId.trim()
          : undefined;

      const resolvedPackageId = pkg?.id ?? booking?.packageId ?? String(body.packageId || 'custom');
      const resolvedPackageTitle =
        (typeof body.packageTitle === 'string' && body.packageTitle.trim()) ||
        pkg?.title ||
        booking?.packageTitle ||
        'SIK Safaris Experience';
      const resolvedPackageType =
        body.packageType === 'trip' || pkg?.packageType === 'trip' || booking?.packageType === 'trip'
          ? ('trip' as const)
          : ('adventure' as const);
      const resolvedCountry =
        (typeof body.country === 'string' && body.country.trim()) ||
        pkg?.country ||
        booking?.country ||
        'Uganda';

      const holderEmail =
        (typeof body.holderEmail === 'string' && body.holderEmail.trim().toLowerCase()) ||
        booking?.travelerEmail ||
        undefined;
      const holderPhone =
        (typeof body.holderPhone === 'string' && body.holderPhone.trim()) ||
        booking?.travelerPhone ||
        undefined;
      const holderWhatsapp =
        (typeof body.holderWhatsapp === 'string' && body.holderWhatsapp.trim()) ||
        booking?.travelerWhatsapp ||
        holderPhone;

      const now = new Date().toISOString();
      const batchId = quantity > 1 ? `batch_${Date.now().toString(36)}` : undefined;
      const newTickets: SafariTicket[] = [];
      const existingCodes = new Set(db.tickets.map((t) => t.ticketCode));

      for (let i = 0; i < quantity; i += 1) {
        let ticketCode = generateTicketCode();
        while (existingCodes.has(ticketCode)) {
          ticketCode = generateTicketCode();
        }
        existingCodes.add(ticketCode);

        const perTicketHolder =
          rawGuestNames[i] ||
          (quantity > 1 ? `${holderName} (Pass ${i + 1}/${quantity})` : holderName);

        const ticket: SafariTicket = {
          id: `tkt_${Date.now().toString(36)}_${i}_${Math.random().toString(36).slice(2, 6)}`,
          ticketCode,
          qrToken: generateTicketQrToken(),
          bookingId: booking?.id,
          bookingReference: booking?.reference,
          packageId: resolvedPackageId,
          packageTitle: resolvedPackageTitle,
          packageType: resolvedPackageType,
          country: resolvedCountry,
          departureDate,
          holderName: perTicketHolder,
          secondaryHolderName: secondaryHolderName || undefined,
          holderEmail,
          holderPhone,
          holderWhatsapp,
          guestsCount,
          guestsList,
          batchId,
          batchIndex: quantity > 1 ? i + 1 : undefined,
          batchTotal: quantity > 1 ? quantity : undefined,
          paymentStatus: resolvedPayment.paymentStatus,
          paymentCurrency: resolvedPayment.paymentCurrency,
          totalAmount: resolvedPayment.totalAmount,
          amountPaid: resolvedPayment.amountPaid,
          balanceAmount: resolvedPayment.balanceAmount,
          ticketTier,
          status: resolvedPayment.paymentStatus === 'Pending' ? 'revoked' : 'approved',
          designId: requestedDesignId,
          notes: typeof body.notes === 'string' && body.notes.trim() ? body.notes.trim() : undefined,
          createdAt: now,
          scanHistory: [],
        };

        newTickets.push(ticket);
      }

      db.tickets.unshift(...newTickets);
      return { tickets: newTickets, batchId };
    });

    res.status(201).json(created);
  });

  // Owner: Approve, mark used/unused, or revoke/invalidate a ticket
  router.patch('/owner/tickets/:id/status', requireOwner, async (req, res) => {
    const id = String(req.params.id);
    const {
      status,
      paymentStatus,
      paymentCurrency,
      totalAmount,
      amountPaid,
      balanceAmount,
    } = (req.body ?? {}) as {
      status?: unknown;
      paymentStatus?: unknown;
      paymentCurrency?: unknown;
      totalAmount?: unknown;
      amountPaid?: unknown;
      balanceAmount?: unknown;
    };

    const allowedStatus: TicketStatus | null =
      status === 'approved' || status === 'used' || status === 'revoked' ? status : null;
    if (!allowedStatus) {
      res.status(400).json({ error: 'Invalid ticket status.' });
      return;
    }

    const updated = await updateDb((db) => {
      const ticket = db.tickets.find((t) => t.id === id);
      if (!ticket) return null;
      ticket.status = allowedStatus;
      if (
        paymentStatus === 'Paid' ||
        paymentStatus === 'Partial' ||
        paymentStatus === 'Pending'
      ) {
        ticket.paymentStatus = paymentStatus;
      } else if (allowedStatus === 'approved') {
        ticket.paymentStatus = 'Paid';
      }

      if (typeof paymentCurrency === 'string') {
        ticket.paymentCurrency = sanitizeCurrencyCode(paymentCurrency);
      }
      const cleanTotal = sanitizeMoneyAmount(totalAmount);
      const cleanPaid = sanitizeMoneyAmount(amountPaid);
      const cleanBalance = sanitizeMoneyAmount(balanceAmount);

      if (cleanTotal !== undefined) ticket.totalAmount = cleanTotal;
      if (cleanPaid !== undefined) ticket.amountPaid = cleanPaid;
      if (cleanBalance !== undefined) ticket.balanceAmount = cleanBalance;

      if (ticket.paymentStatus === 'Paid') {
        if (ticket.totalAmount !== undefined) {
          ticket.amountPaid = ticket.totalAmount;
          ticket.balanceAmount = 0;
        } else if (ticket.amountPaid !== undefined) {
          ticket.totalAmount = ticket.amountPaid;
          ticket.balanceAmount = 0;
        } else {
          ticket.balanceAmount = 0;
        }
      } else if (ticket.paymentStatus === 'Partial') {
        if (
          ticket.balanceAmount === undefined &&
          ticket.totalAmount !== undefined &&
          ticket.amountPaid !== undefined
        ) {
          ticket.balanceAmount = Math.max(0, ticket.totalAmount - ticket.amountPaid);
        }
      }

      if (allowedStatus === 'approved') {
        ticket.usedAt = undefined;
        ticket.usedByDeviceId = undefined;
        ticket.usedByDeviceName = undefined;
      } else if (allowedStatus === 'used' && !ticket.usedAt) {
        ticket.usedAt = new Date().toISOString();
        ticket.usedByDeviceName = 'Owner Desk';
      }
      return ticket;
    });

    if (!updated) {
      res.status(404).json({ error: 'Ticket not found.' });
      return;
    }
    res.json({ ticket: updated });
  });

  router.delete('/owner/tickets/:id', requireOwner, async (req, res) => {
    const id = String(req.params.id);
    await updateDb((db) => {
      db.tickets = db.tickets.filter((t) => t.id !== id);
    });
    res.json({ ok: true });
  });

  // Owner: Manage allowed mobile scanner devices
  router.get('/owner/scanner-devices', requireOwner, async (_req, res) => {
    const db = await readDb();
    res.json({ devices: db.scannerDevices.map(sanitizeScannerDevice) });
  });

  router.post('/owner/scanner-devices', requireOwner, async (req, res) => {
    const rawName = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 60) : '';

    const pairingKey = generateScannerPairingKey();
    const created = await updateDb((db) => {
      const existingCodes = new Set(db.scannerDevices.map((d) => d.deviceCode));
      let deviceCode = generateScannerDeviceCode();
      while (existingCodes.has(deviceCode)) {
        deviceCode = generateScannerDeviceCode();
      }
      const autoLabel = rawName || `Scanner Phone #${db.scannerDevices.length + 1}`;
      const device = {
        id: `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        name: autoLabel,
        deviceCode,
        secretHash: hashPassword(pairingKey),
        active: true,
        createdAt: new Date().toISOString(),
        scanCount: 0,
      };
      db.scannerDevices.unshift(device);
      return sanitizeScannerDevice(device);
    });

    res.status(201).json({ device: created, pairingKey });
  });

  router.post('/owner/scanner-devices/:id/rotate', requireOwner, async (req, res) => {
    const id = String(req.params.id);
    const pairingKey = generateScannerPairingKey();
    const updated = await updateDb((db) => {
      const device = db.scannerDevices.find((d) => d.id === id);
      if (!device) return null;
      device.secretHash = hashPassword(pairingKey);
      device.active = true;
      return sanitizeScannerDevice(device);
    });

    if (!updated) {
      res.status(404).json({ error: 'Scanner device not found.' });
      return;
    }
    res.json({ device: updated, pairingKey });
  });

  router.patch('/owner/scanner-devices/:id', requireOwner, async (req, res) => {
    const id = String(req.params.id);
    const { active, name } = (req.body ?? {}) as { active?: unknown; name?: unknown };
    const updated = await updateDb((db) => {
      const device = db.scannerDevices.find((d) => d.id === id);
      if (!device) return null;
      if (typeof active === 'boolean') device.active = active;
      if (typeof name === 'string' && name.trim()) device.name = name.trim().slice(0, 60);
      return sanitizeScannerDevice(device);
    });

    if (!updated) {
      res.status(404).json({ error: 'Scanner device not found.' });
      return;
    }
    res.json({ device: updated });
  });

  router.delete('/owner/scanner-devices/:id', requireOwner, async (req, res) => {
    const id = String(req.params.id);
    await updateDb((db) => {
      db.scannerDevices = db.scannerDevices.filter((d) => d.id !== id);
    });
    res.json({ ok: true });
  });

  // Mobile Scanner Pairing (exchanges deviceCode + pairingKey for a scoped scanner Bearer token)
  router.post('/scanner/pair', async (req, res) => {
    const rawCode = typeof req.body?.deviceCode === 'string' ? req.body.deviceCode.trim().toUpperCase() : '';
    const rawKey = typeof req.body?.pairingKey === 'string' ? req.body.pairingKey.trim().toUpperCase() : '';
    if (!rawCode || !rawKey) {
      res.status(400).json({ error: 'Device ID and pairing key are required.' });
      return;
    }

    const db = await readDb();
    const device = db.scannerDevices.find((d) => d.deviceCode.toUpperCase() === rawCode);
    if (!device || !verifyPassword(rawKey, device.secretHash)) {
      res.status(401).json({ error: 'Invalid device ID or pairing key.' });
      return;
    }
    if (!device.active) {
      res.status(403).json({
        error: 'This mobile device is currently disabled by the SIK Safaris owner.',
      });
      return;
    }

    const token = createScannerToken(device.id, device.name);
    res.json({
      token,
      device: sanitizeScannerDevice(device),
    });
  });

  // Verify whether current session (owner cookie/Bearer or paired mobile scanner) is authorized to scan
  router.get('/scanner/session', async (req, res) => {
    const userSession = extractRequestSession(req);
    if (userSession && userSession.role === 'owner') {
      res.json({
        authorized: true,
        role: 'owner',
        deviceId: 'owner',
        deviceName: 'Owner Device',
      });
      return;
    }

    const bearer = extractBearerToken(req);
    const scannerSession = verifyScannerToken(bearer);
    if (!scannerSession) {
      res.status(401).json({ error: 'This device is not authorized to scan tickets.' });
      return;
    }

    const db = await readDb();
    const device = db.scannerDevices.find((d) => d.id === scannerSession.deviceId);
    if (!device || !device.active) {
      res.status(403).json({ error: 'Scanner access for this device has been revoked.' });
      return;
    }

    res.json({
      authorized: true,
      role: 'scanner',
      deviceId: device.id,
      deviceName: device.name,
      deviceCode: device.deviceCode,
    });
  });

  // Verify / Redeem a scanned ticket QR code (Owner or active authorized Mobile Scanner Device only)
  router.post('/scanner/verify', async (req, res) => {
    const bearer = extractBearerToken(req);
    const sessionUser = extractRequestSession(req);
    const ownerSession = sessionUser && sessionUser.role === 'owner' ? sessionUser : null;
    const scannerSession = ownerSession ? null : verifyScannerToken(bearer);

    let actorDeviceId = '';
    let actorDeviceName = '';

    if (ownerSession && ownerSession.role === 'owner') {
      actorDeviceId = 'owner';
      actorDeviceName = 'Owner Device';
    } else if (scannerSession) {
      const dbSnapshot = await readDb();
      const dev = dbSnapshot.scannerDevices.find((d) => d.id === scannerSession.deviceId);
      if (!dev || !dev.active) {
        res.status(403).json({
          error: 'This mobile device is not authorized or has been paused by the owner.',
        });
        return;
      }
      actorDeviceId = dev.id;
      actorDeviceName = dev.name;
    } else {
      res.status(401).json({
        error: 'Unauthorized scanner. Pair this mobile device or sign in as Owner to scan tickets.',
      });
      return;
    }

    const rawPayload = typeof req.body?.qrPayload === 'string' ? req.body.qrPayload : '';
    const mode: 'check' | 'redeem' = req.body?.mode === 'check' ? 'check' : 'redeem';
    const lookup = extractTicketLookup(rawPayload);

    if (!lookup.qrToken && !lookup.ticketCode) {
      res.status(400).json({ error: 'No readable ticket QR code or code provided.' });
      return;
    }

    const verificationResult = await updateDb((db): TicketVerificationResult => {
      const now = new Date().toISOString();
      if (actorDeviceId !== 'owner') {
        const dev = db.scannerDevices.find((d) => d.id === actorDeviceId);
        if (dev) {
          dev.lastUsedAt = now;
          dev.scanCount = (dev.scanCount || 0) + 1;
        }
      }

      const normalizedLookupKey = lookup.ticketCode ? normalizeTicketCodeKey(lookup.ticketCode) : '';
      const ticket = lookup.qrToken
        ? db.tickets.find((t) => t.qrToken === lookup.qrToken)
        : db.tickets.find(
            (t) =>
              t.ticketCode.toUpperCase() === lookup.ticketCode ||
              (normalizedLookupKey.length >= 7 &&
                normalizeTicketCodeKey(t.ticketCode) === normalizedLookupKey)
          );

      if (!ticket) {
        return {
          outcome: 'invalid',
          redeemed: false,
          checkedAt: now,
          deviceName: actorDeviceName,
          message: 'Invalid Ticket — This QR code does not match any SIK Safaris ticket.',
        };
      }

      if (ticket.status === 'revoked' && ticket.paymentStatus !== 'Partial') {
        const outcome: TicketScanOutcome = 'invalid';
        const balanceDue = getTicketComputedBalance(ticket);
        const curr = ticket.paymentCurrency ?? 'UGX';
        ticket.scanHistory = [
          { scannedAt: now, deviceId: actorDeviceId, deviceName: actorDeviceName, outcome, action: mode },
          ...(ticket.scanHistory ?? []),
        ].slice(0, 25);

        return {
          outcome,
          redeemed: false,
          checkedAt: now,
          deviceName: actorDeviceName,
          message:
            ticket.paymentStatus === 'Pending'
              ? balanceDue > 0
                ? `Invalid Ticket — Booked (Unpaid). Balance Due: ${formatTicketMoney(balanceDue, curr)}.`
                : 'Invalid Ticket — Booked with payment pending.'
              : 'Invalid Ticket — This ticket has been cancelled or revoked by SIK Safaris.',
          ticket: sanitizeTicketForVerification(ticket),
        };
      }

      if (ticket.status === 'revoked') {
        const outcome: TicketScanOutcome = 'invalid';
        ticket.scanHistory = [
          { scannedAt: now, deviceId: actorDeviceId, deviceName: actorDeviceName, outcome, action: mode },
          ...(ticket.scanHistory ?? []),
        ].slice(0, 25);

        return {
          outcome,
          redeemed: false,
          checkedAt: now,
          deviceName: actorDeviceName,
          message: 'Invalid Ticket — This ticket has been cancelled or revoked by SIK Safaris.',
          ticket: sanitizeTicketForVerification(ticket),
        };
      }

      if (ticket.status === 'used') {
        const outcome: TicketScanOutcome = 'already_used';
        ticket.scanHistory = [
          { scannedAt: now, deviceId: actorDeviceId, deviceName: actorDeviceName, outcome, action: mode },
          ...(ticket.scanHistory ?? []),
        ].slice(0, 25);

        return {
          outcome,
          redeemed: false,
          checkedAt: now,
          deviceName: actorDeviceName,
          message: `Already Used — Checked in earlier${
            ticket.usedByDeviceName ? ` by ${ticket.usedByDeviceName}` : ''
          }.`,
          ticket: sanitizeTicketForVerification(ticket),
        };
      }

      const balanceDue = getTicketComputedBalance(ticket);
      if (ticket.paymentStatus === 'Partial' || balanceDue > 0) {
        const outcome: TicketScanOutcome = 'partial_payment';
        const curr = ticket.paymentCurrency ?? 'UGX';
        const paidLabel = formatTicketMoney(ticket.amountPaid ?? 0, curr);
        const balanceLabel = formatTicketMoney(balanceDue, curr);
        const totalLabel =
          typeof ticket.totalAmount === 'number'
            ? ` of ${formatTicketMoney(ticket.totalAmount, curr)}`
            : '';

        ticket.scanHistory = [
          { scannedAt: now, deviceId: actorDeviceId, deviceName: actorDeviceName, outcome, action: mode },
          ...(ticket.scanHistory ?? []),
        ].slice(0, 25);

        return {
          outcome,
          redeemed: false,
          checkedAt: now,
          deviceName: actorDeviceName,
          message: `Booked (Partially Paid) — Balance Due: ${balanceLabel} (Paid ${paidLabel}${totalLabel}).`,
          ticket: sanitizeTicketForVerification(ticket),
        };
      }

      if (ticket.paymentStatus === 'Pending') {
        const outcome: TicketScanOutcome = 'invalid';
        ticket.scanHistory = [
          { scannedAt: now, deviceId: actorDeviceId, deviceName: actorDeviceName, outcome, action: mode },
          ...(ticket.scanHistory ?? []),
        ].slice(0, 25);

        return {
          outcome,
          redeemed: false,
          checkedAt: now,
          deviceName: actorDeviceName,
          message: 'Invalid Ticket — Payment has not been confirmed for this ticket.',
          ticket: sanitizeTicketForVerification(ticket),
        };
      }

      // Approved & Paid Full ticket
      let redeemed = false;
      if (mode === 'redeem') {
        ticket.status = 'used';
        ticket.usedAt = now;
        ticket.usedByDeviceId = actorDeviceId;
        ticket.usedByDeviceName = actorDeviceName;
        redeemed = true;
      }

      ticket.scanHistory = [
        {
          scannedAt: now,
          deviceId: actorDeviceId,
          deviceName: actorDeviceName,
          outcome: 'approved' as const,
          action: mode,
        },
        ...(ticket.scanHistory ?? []),
      ].slice(0, 25);

      return {
        outcome: 'approved',
        redeemed,
        checkedAt: now,
        deviceName: actorDeviceName,
        message: redeemed
          ? 'Approved Ticket — Paid Full. Pass verified and checked in.'
          : 'Approved Ticket — Paid Full. Valid pass ready for check-in.',
        ticket: sanitizeTicketForVerification(ticket),
      };
    });

    res.json(verificationResult);
  });

  // Owner: Post or update an incoming Trip / Adventure event
  router.post('/owner/events', requireOwner, async (req, res) => {
    const body = (req.body ?? {}) as {
      id?: unknown;
      title?: unknown;
      eventType?: unknown;
      location?: unknown;
      country?: unknown;
      eventDate?: unknown;
      durationLabel?: unknown;
      durationDays?: unknown;
      priceUsd?: unknown;
      priceCurrency?: unknown;
      priceAmount?: unknown;
      spotsAvailable?: unknown;
      pickupPoints?: unknown;
      imageUrl?: unknown;
      summary?: unknown;
      highlights?: unknown;
    };

    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '';
    const eventType = body.eventType === 'trip' ? ('trip' as const) : ('adventure' as const);
    const location = typeof body.location === 'string' ? body.location.trim().slice(0, 100) : '';
    const country = typeof body.country === 'string' ? body.country.trim().slice(0, 60) : 'Uganda';
    const eventDate = typeof body.eventDate === 'string' ? body.eventDate.trim().slice(0, 20) : '';
    const parsedDurationDays =
      body.durationDays !== undefined &&
      body.durationDays !== '' &&
      Number.isFinite(Number(body.durationDays))
        ? Math.max(1, Math.min(60, Math.round(Number(body.durationDays))))
        : undefined;
    const durationLabel =
      typeof body.durationLabel === 'string' && body.durationLabel.trim()
        ? body.durationLabel.trim().slice(0, 60)
        : parsedDurationDays
        ? parsedDurationDays === 1
          ? '1 Day'
          : `${parsedDurationDays} Days / ${parsedDurationDays - 1} ${parsedDurationDays - 1 === 1 ? 'Night' : 'Nights'}`
        : '1 Day';
    const summary = typeof body.summary === 'string' ? body.summary.trim().slice(0, 600) : '';
    const imageUrl = typeof body.imageUrl === 'string' ? body.imageUrl.trim() : '';

    if (!title || !location || !eventDate) {
      res.status(400).json({ error: 'Event title, location, and event date are required.' });
      return;
    }
    if (!isSafeImageUrl(imageUrl)) {
      res.status(400).json({ error: 'Invalid event image URL.' });
      return;
    }

    const parsedPrice =
      body.priceUsd !== undefined && body.priceUsd !== '' && Number.isFinite(Number(body.priceUsd))
        ? Math.max(0, Number(body.priceUsd))
        : undefined;
    const validCurrencies = new Set(['USD', 'UGX', 'KES', 'TZS', 'RWF', 'EUR', 'GBP']);
    const parsedPriceCurrency =
      typeof body.priceCurrency === 'string' && validCurrencies.has(body.priceCurrency.toUpperCase())
        ? (body.priceCurrency.toUpperCase() as import('../src/types/safari').CurrencyCode)
        : undefined;
    const parsedPriceAmount =
      body.priceAmount !== undefined &&
      body.priceAmount !== '' &&
      Number.isFinite(Number(body.priceAmount))
        ? Math.max(0, Number(body.priceAmount))
        : undefined;
    const parsedSpots =
      body.spotsAvailable !== undefined &&
      body.spotsAvailable !== '' &&
      Number.isFinite(Number(body.spotsAvailable))
        ? Math.max(1, Math.min(2000, Math.floor(Number(body.spotsAvailable))))
        : undefined;
    const pickupPoints = Array.isArray(body.pickupPoints)
      ? body.pickupPoints
          .map((p) => (typeof p === 'string' ? p.trim().slice(0, 120) : ''))
          .filter(Boolean)
          .slice(0, 20)
      : [];
    const highlights = Array.isArray(body.highlights)
      ? body.highlights
          .map((h) => (typeof h === 'string' ? h.trim().slice(0, 120) : ''))
          .filter(Boolean)
          .slice(0, 10)
      : [];

    const viewerEmail = (req as AuthenticatedRequest).user?.email ?? OWNER_EMAIL;
    const now = new Date().toISOString();
    const saved = await updateDb((db) => {
      const targetId = typeof body.id === 'string' && body.id.trim() ? body.id.trim() : '';
      const existing = targetId ? db.incomingEvents.find((e) => e.id === targetId) : undefined;
      if (existing) {
        existing.title = title;
        existing.eventType = eventType;
        existing.location = location;
        existing.country = country || 'Uganda';
        existing.eventDate = eventDate;
        existing.durationLabel = durationLabel;
        existing.durationDays = parsedDurationDays;
        existing.priceUsd = parsedPrice;
        existing.priceCurrency = parsedPriceCurrency;
        existing.priceAmount = parsedPriceAmount;
        existing.spotsAvailable = parsedSpots;
        existing.pickupPoints = pickupPoints;
        existing.imageUrl = imageUrl;
        existing.summary = summary;
        existing.highlights = highlights;
        if (!existing.createdByRole) {
          existing.createdByRole =
            existing.organiserId || existing.organizerId ? 'organiser' : 'owner';
        }
        existing.updatedAt = now;
        return sanitizeIncomingEvent(existing, viewerEmail, true);
      }

      const created: StoredIncomingEvent = {
        id: `evt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        title,
        eventType,
        location,
        country: country || 'Uganda',
        eventDate,
        durationLabel,
        ...(parsedDurationDays ? { durationDays: parsedDurationDays } : {}),
        priceUsd: parsedPrice,
        ...(parsedPriceCurrency ? { priceCurrency: parsedPriceCurrency } : {}),
        ...(parsedPriceAmount !== undefined ? { priceAmount: parsedPriceAmount } : {}),
        spotsAvailable: parsedSpots,
        pickupPoints,
        imageUrl,
        summary,
        highlights,
        likes: [],
        organizerName: 'SIK Safaris',
        organizerEmail: viewerEmail,
        createdByRole: 'owner',
        approvalStatus: 'approved',
        createdAt: now,
        updatedAt: now,
      };
      db.incomingEvents.unshift(created);
      unmarkDeletedId(ensureCatalogMeta(db).deletedEventIds, created.id);
      const priceLabel =
        created.priceCurrency && typeof created.priceAmount === 'number'
          ? formatTicketMoney(created.priceAmount, created.priceCurrency)
          : typeof created.priceUsd === 'number'
          ? `$${created.priceUsd.toLocaleString('en-US')}`
          : 'Open quote';
      dispatchTripNotificationEmails(db, {
        tripTitle: created.title,
        tripTypeLabel: created.eventType === 'trip' ? 'Incoming Beach Trip' : 'Incoming Adventure',
        destination: created.location,
        country: created.country,
        scheduleLabel: `${created.eventDate} · ${created.durationLabel}`,
        priceLabel,
        organizerName: created.organizerName || 'SIK Safaris',
        summary: created.summary,
      });
      return sanitizeIncomingEvent(created, viewerEmail, true);
    });

    res.status(201).json({ event: saved });
  });

  // Owner: Authorize or reject a Trip Organiser incoming event
  router.post('/owner/events/:id/authorize', requireOwner, async (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    const decision = req.body?.decision === 'rejected' ? ('rejected' as const) : ('approved' as const);
    const viewerEmail = req.user?.email ?? OWNER_EMAIL;

    const updated = await updateDb((db) => {
      const ev = db.incomingEvents.find((e) => e.id === id);
      if (!ev) return null;
      ev.approvalStatus = decision;
      ev.updatedAt = new Date().toISOString();
      if (decision === 'approved') {
        const priceLabel =
          ev.priceCurrency && typeof ev.priceAmount === 'number'
            ? formatTicketMoney(ev.priceAmount, ev.priceCurrency)
            : typeof ev.priceUsd === 'number'
            ? `$${ev.priceUsd.toLocaleString('en-US')}`
            : 'Open quote';
        dispatchTripNotificationEmails(db, {
          tripTitle: ev.title,
          tripTypeLabel: ev.eventType === 'trip' ? 'Incoming Beach Trip' : 'Incoming Adventure',
          destination: ev.location,
          country: ev.country,
          scheduleLabel: `${ev.eventDate} · ${ev.durationLabel}`,
          priceLabel,
          organizerName: ev.organizerName || 'SIK Safaris',
          summary: ev.summary,
        });
      }
      return sanitizeIncomingEvent(ev, viewerEmail, true);
    });

    if (!updated) {
      res.status(404).json({ error: 'Incoming event not found.' });
      return;
    }
    res.json({ event: updated });
  });

  // Owner: Delete an incoming event
  router.delete('/owner/events/:id', requireOwner, async (req, res) => {
    const id = String(req.params.id);
    await updateDb((db) => {
      db.incomingEvents = db.incomingEvents.filter((e) => e.id !== id);
      recordDeletedId(ensureCatalogMeta(db).deletedEventIds, id);
    });
    res.json({ ok: true });
  });

  // Authenticated user: Toggle like on an incoming event
  router.post('/events/:id/like', requireActiveAuth, async (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    const user = req.user!;

    const result = await updateDb((db) => {
      const ev = db.incomingEvents.find((e) => e.id === id);
      if (!ev) return null;
      if (!isAuthorizedIncomingEvent(ev) && user.role !== 'owner') {
        return null;
      }

      if (!Array.isArray(ev.likes)) ev.likes = [];
      const existingIdx = ev.likes.findIndex(
        (l) => l.email.toLowerCase() === user.email.toLowerCase()
      );

      let liked = false;
      if (existingIdx >= 0) {
        ev.likes.splice(existingIdx, 1);
        liked = false;
      } else {
        let name = user.email.split('@')[0];
        let phone: string | undefined;
        let whatsapp: string | undefined;
        let avatarUrl: string | undefined;

        if (user.role === 'owner') {
          const ownerSnap = readOwnerAccountSnapshot(db, user.email);
          name = ownerSnap.name || 'Owner';
          phone = ownerSnap.phone;
          whatsapp = ownerSnap.whatsapp;
          avatarUrl = ownerSnap.avatarUrl;
        } else if (user.role === 'organizer') {
          const org = (db.organizers ?? []).find(
            (o) => o.email.toLowerCase() === user.email.toLowerCase()
          );
          if (org) {
            name = org.contactPerson || org.businessName;
            phone = org.phone;
            whatsapp = org.whatsapp;
            avatarUrl = org.avatarUrl;
          }
        } else {
          const acc = db.accounts.find((a) => a.email.toLowerCase() === user.email.toLowerCase());
          if (acc) {
            name = acc.name;
            phone = acc.phone;
            whatsapp = acc.whatsapp;
            avatarUrl = acc.avatarUrl;
          }
        }

        const likeEntry: EventLikeRecord = {
          email: user.email,
          name,
          phone,
          whatsapp,
          avatarUrl,
          likedAt: new Date().toISOString(),
        };
        ev.likes.unshift(likeEntry);
        liked = true;
      }

      const viewerOrg =
        user.role === 'organizer'
          ? (db.organizers ?? []).find((o) => o.email.toLowerCase() === user.email.toLowerCase())
          : undefined;
      const includeLikes =
        user.role === 'owner' || Boolean(viewerOrg && ev.organizerId === viewerOrg.id);

      return {
        liked,
        event: sanitizeIncomingEvent(ev, user.email, includeLikes),
      };
    });

    if (!result) {
      res.status(404).json({ error: 'Incoming event not found.' });
      return;
    }

    res.json(result);
  });

  // Owner: Create or update a business partner
  router.post('/owner/partners', requireOwner, async (req: AuthenticatedRequest, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const businessName =
      typeof body.businessName === 'string' ? body.businessName.trim().slice(0, 120) : '';
    const contactPerson =
      typeof body.contactPerson === 'string' ? body.contactPerson.trim().slice(0, 100) : '';
    const emailRaw = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 40) : '';
    const whatsapp = typeof body.whatsapp === 'string' ? body.whatsapp.trim().slice(0, 40) : '';
    const country = typeof body.country === 'string' ? body.country.trim().slice(0, 60) : 'Uganda';
    const location = typeof body.location === 'string' ? body.location.trim().slice(0, 100) : '';
    const onboardedDate =
      typeof body.onboardedDate === 'string' && body.onboardedDate.trim()
        ? body.onboardedDate.trim().slice(0, 32)
        : new Date().toISOString().slice(0, 10);
    const nextFollowUpDate =
      typeof body.nextFollowUpDate === 'string' && body.nextFollowUpDate.trim()
        ? body.nextFollowUpDate.trim().slice(0, 32)
        : undefined;
    const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 800) : '';
    const rawManager =
      typeof body.managedByEmail === 'string' ? body.managedByEmail.trim().toLowerCase() : '';

    if (!businessName) {
      res.status(400).json({ error: 'Partner business name is required.' });
      return;
    }
    if (!contactPerson) {
      res.status(400).json({ error: 'Contact person name is required.' });
      return;
    }
    if (phone.replace(/\D/g, '').length < 7) {
      res.status(400).json({ error: 'A valid partner phone number is required.' });
      return;
    }
    if (emailRaw && !isValidEmail(emailRaw)) {
      res.status(400).json({ error: 'Please enter a valid partner email address.' });
      return;
    }

    const category: PartnerCategory = VALID_PARTNER_CATEGORIES.includes(
      body.category as PartnerCategory
    )
      ? (body.category as PartnerCategory)
      : 'Other';
    const status: PartnerStatus = VALID_PARTNER_STATUSES.includes(body.status as PartnerStatus)
      ? (body.status as PartnerStatus)
      : 'Onboarding';

    const rawCommission = Number(body.commissionRatePct);
    const commissionRatePct = Number.isFinite(rawCommission)
      ? Math.min(100, Math.max(0, Math.round(rawCommission * 100) / 100))
      : 10;

    const rawReferrals = Number(body.referralsCount);
    const referralsCount = Number.isFinite(rawReferrals)
      ? Math.max(0, Math.round(rawReferrals))
      : 0;

    const rawRevenue = Number(body.totalRevenueUsd);
    const totalRevenueUsd = Number.isFinite(rawRevenue)
      ? Math.max(0, Math.round(rawRevenue * 100) / 100)
      : 0;

    const rawPaid = Number(body.paidOutUsd);
    const paidOutUsd = Number.isFinite(rawPaid)
      ? Math.max(0, Math.round(rawPaid * 100) / 100)
      : 0;

    const managedByEmail =
      rawManager && isAuthorizedOwnerEmail(rawManager) ? rawManager : req.user?.email ?? OWNER_EMAIL;

    const now = new Date().toISOString();
    const targetId = typeof body.id === 'string' && body.id.trim() ? body.id.trim() : '';

    const saved = await updateDb((db) => {
      if (!Array.isArray(db.partners)) db.partners = [];
      const existing = targetId ? db.partners.find((p) => p.id === targetId) : undefined;
      if (existing) {
        existing.businessName = businessName;
        existing.category = category;
        existing.contactPerson = contactPerson;
        existing.email = emailRaw || undefined;
        existing.phone = phone;
        existing.whatsapp = whatsapp || undefined;
        existing.country = country || 'Uganda';
        existing.location = location || country || 'East Africa';
        existing.status = status;
        existing.commissionRatePct = commissionRatePct;
        existing.referralsCount = referralsCount;
        existing.totalRevenueUsd = totalRevenueUsd;
        existing.paidOutUsd = paidOutUsd;
        existing.onboardedDate = onboardedDate;
        existing.nextFollowUpDate = nextFollowUpDate;
        existing.managedByEmail = managedByEmail;
        existing.notes = notes || undefined;
        existing.updatedAt = now;
        return existing;
      }

      const created: BusinessPartner = {
        id: `ptr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        businessName,
        category,
        contactPerson,
        email: emailRaw || undefined,
        phone,
        whatsapp: whatsapp || undefined,
        country: country || 'Uganda',
        location: location || country || 'East Africa',
        status,
        commissionRatePct,
        referralsCount,
        totalRevenueUsd,
        paidOutUsd,
        onboardedDate,
        nextFollowUpDate,
        managedByEmail,
        notes: notes || undefined,
        transactions: [],
        createdAt: now,
        updatedAt: now,
      };
      db.partners.unshift(created);
      return created;
    });

    res.status(targetId ? 200 : 201).json({ partner: saved });
  });

  // Owner: Record a partner business transaction or payout
  router.post(
    '/owner/partners/:id/transactions',
    requireOwner,
    async (req: AuthenticatedRequest, res) => {
      const id = String(req.params.id);
      const body = (req.body ?? {}) as Record<string, unknown>;
      const kind: PartnerTransactionKind = VALID_PARTNER_TX_KINDS.includes(
        body.kind as PartnerTransactionKind
      )
        ? (body.kind as PartnerTransactionKind)
        : 'booking_revenue';
      const description =
        typeof body.description === 'string' ? body.description.trim().slice(0, 200) : '';
      const date =
        typeof body.date === 'string' && body.date.trim()
          ? body.date.trim().slice(0, 32)
          : new Date().toISOString().slice(0, 10);
      const rawAmount = Number(body.amountUsd);

      if (!description) {
        res.status(400).json({ error: 'Transaction description is required.' });
        return;
      }
      if (!Number.isFinite(rawAmount) || rawAmount <= 0) {
        res.status(400).json({ error: 'Amount must be greater than 0 USD.' });
        return;
      }
      const amountUsd = Math.round(rawAmount * 100) / 100;

      const updated = await updateDb((db) => {
        if (!Array.isArray(db.partners)) db.partners = [];
        const partner = db.partners.find((p) => p.id === id);
        if (!partner) return null;

        if (!Array.isArray(partner.transactions)) partner.transactions = [];
        const now = new Date().toISOString();
        const tx: PartnerTransaction = {
          id: `ptx_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          date,
          description,
          kind,
          amountUsd,
          recordedByEmail: req.user?.email ?? OWNER_EMAIL,
          createdAt: now,
        };

        partner.transactions.unshift(tx);
        if (kind === 'booking_revenue') {
          partner.referralsCount = (partner.referralsCount || 0) + 1;
          partner.totalRevenueUsd = Math.round(((partner.totalRevenueUsd || 0) + amountUsd) * 100) / 100;
        } else if (kind === 'payout_settled') {
          partner.paidOutUsd = Math.round(((partner.paidOutUsd || 0) + amountUsd) * 100) / 100;
        } else if (kind === 'adjustment') {
          partner.totalRevenueUsd = Math.round(((partner.totalRevenueUsd || 0) + amountUsd) * 100) / 100;
        }
        partner.updatedAt = now;
        return partner;
      });

      if (!updated) {
        res.status(404).json({ error: 'Business partner not found.' });
        return;
      }

      res.status(201).json({ partner: updated });
    }
  );

  // Owner: Delete a partner transaction entry
  router.delete(
    '/owner/partners/:id/transactions/:txId',
    requireOwner,
    async (req, res) => {
      const id = String(req.params.id);
      const txId = String(req.params.txId);

      const updated = await updateDb((db) => {
        if (!Array.isArray(db.partners)) db.partners = [];
        const partner = db.partners.find((p) => p.id === id);
        if (!partner) return null;

        if (!Array.isArray(partner.transactions)) partner.transactions = [];
        const idx = partner.transactions.findIndex((t) => t.id === txId);
        if (idx === -1) return partner;

        const [removed] = partner.transactions.splice(idx, 1);
        if (removed.kind === 'booking_revenue') {
          partner.referralsCount = Math.max(0, (partner.referralsCount || 0) - 1);
          partner.totalRevenueUsd = Math.max(
            0,
            Math.round(((partner.totalRevenueUsd || 0) - removed.amountUsd) * 100) / 100
          );
        } else if (removed.kind === 'payout_settled') {
          partner.paidOutUsd = Math.max(
            0,
            Math.round(((partner.paidOutUsd || 0) - removed.amountUsd) * 100) / 100
          );
        } else if (removed.kind === 'adjustment') {
          partner.totalRevenueUsd = Math.max(
            0,
            Math.round(((partner.totalRevenueUsd || 0) - removed.amountUsd) * 100) / 100
          );
        }
        partner.updatedAt = new Date().toISOString();
        return partner;
      });

      if (!updated) {
        res.status(404).json({ error: 'Business partner not found.' });
        return;
      }

      res.json({ partner: updated });
    }
  );

  // Owner: Delete a business partner
  router.delete('/owner/partners/:id', requireOwner, async (req, res) => {
    const id = String(req.params.id);
    await updateDb((db) => {
      if (!Array.isArray(db.partners)) db.partners = [];
      db.partners = db.partners.filter((p) => p.id !== id);
    });
    res.json({ ok: true });
  });

  // Owner: Create or update an offer from another trip organiser
  router.post('/owner/organizer-offers', requireOwner, async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const organizerName =
      typeof body.organizerName === 'string' ? body.organizerName.trim().slice(0, 120) : '';
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '';
    const destination =
      typeof body.destination === 'string' ? body.destination.trim().slice(0, 120) : '';
    const country = typeof body.country === 'string' ? body.country.trim().slice(0, 60) : 'Uganda';
    const offerType = body.offerType === 'trip' ? ('trip' as const) : ('adventure' as const);
    const organizerLocation =
      typeof body.organizerLocation === 'string'
        ? body.organizerLocation.trim().slice(0, 100)
        : '';
    const organizerPhone =
      typeof body.organizerPhone === 'string' ? body.organizerPhone.trim().slice(0, 40) : '';
    const organizerWhatsapp =
      typeof body.organizerWhatsapp === 'string'
        ? body.organizerWhatsapp.trim().slice(0, 40)
        : '';
    const organizerEmail =
      typeof body.organizerEmail === 'string'
        ? body.organizerEmail.trim().toLowerCase().slice(0, 120)
        : '';
    const partnerId =
      typeof body.partnerId === 'string' && body.partnerId.trim()
        ? body.partnerId.trim().slice(0, 80)
        : undefined;
    const departureDate =
      typeof body.departureDate === 'string' ? body.departureDate.trim().slice(0, 40) : '';
    const imageUrl = typeof body.imageUrl === 'string' ? body.imageUrl.trim() : '';
    const summary = typeof body.summary === 'string' ? body.summary.trim().slice(0, 800) : '';

    if (!organizerName || !title || !destination) {
      res
        .status(400)
        .json({ error: 'Trip organiser name, trip title, and destination are required.' });
      return;
    }
    if (!isSafeImageUrl(imageUrl)) {
      res.status(400).json({ error: 'Invalid offer cover image URL.' });
      return;
    }

    const durationDays = Math.max(1, Math.min(60, Math.round(Number(body.durationDays) || 1)));
    const durationLabel =
      typeof body.durationLabel === 'string' && body.durationLabel.trim()
        ? body.durationLabel.trim().slice(0, 60)
        : durationDays === 1
        ? '1 Day'
        : `${durationDays} Days / ${durationDays - 1} ${durationDays - 1 === 1 ? 'Night' : 'Nights'}`;

    const pricePerPersonUsd = Math.max(0, Number(body.pricePerPersonUsd) || 0);
    const validCurrencies = new Set(['USD', 'UGX', 'KES', 'TZS', 'RWF', 'EUR', 'GBP']);
    const priceCurrency =
      typeof body.priceCurrency === 'string' && validCurrencies.has(body.priceCurrency.toUpperCase())
        ? (body.priceCurrency.toUpperCase() as import('../src/types/safari').CurrencyCode)
        : undefined;
    const priceAmount =
      body.priceAmount !== undefined &&
      body.priceAmount !== '' &&
      Number.isFinite(Number(body.priceAmount))
        ? Math.max(0, Number(body.priceAmount))
        : undefined;
    const spotsAvailable =
      body.spotsAvailable !== undefined &&
      body.spotsAvailable !== '' &&
      Number.isFinite(Number(body.spotsAvailable))
        ? Math.max(1, Math.min(2000, Math.floor(Number(body.spotsAvailable))))
        : undefined;
    const pickupPoints = Array.isArray(body.pickupPoints)
      ? body.pickupPoints
          .map((p) => (typeof p === 'string' ? p.trim().slice(0, 120) : ''))
          .filter(Boolean)
          .slice(0, 20)
      : [];
    const highlights = Array.isArray(body.highlights)
      ? body.highlights
          .map((h) => (typeof h === 'string' ? h.trim().slice(0, 120) : ''))
          .filter(Boolean)
          .slice(0, 10)
      : [];
    const active = body.active !== false;

    const now = new Date().toISOString();
    const targetId = typeof body.id === 'string' && body.id.trim() ? body.id.trim() : '';

    const saved = await updateDb((db) => {
      if (!Array.isArray(db.organizerOffers)) db.organizerOffers = [];
      const existing = targetId ? db.organizerOffers.find((o) => o.id === targetId) : undefined;
      if (existing) {
        existing.organizerName = organizerName;
        existing.organizerLocation = organizerLocation || undefined;
        existing.organizerPhone = organizerPhone || undefined;
        existing.organizerWhatsapp = organizerWhatsapp || undefined;
        existing.organizerEmail = organizerEmail || undefined;
        existing.partnerId = partnerId;
        existing.title = title;
        existing.offerType = offerType;
        existing.destination = destination;
        existing.country = country || 'Uganda';
        existing.departureDate = departureDate || undefined;
        existing.durationDays = durationDays;
        existing.durationLabel = durationLabel;
        existing.pricePerPersonUsd = pricePerPersonUsd;
        existing.priceCurrency = priceCurrency;
        existing.priceAmount = priceAmount;
        existing.pickupPoints = pickupPoints;
        existing.spotsAvailable = spotsAvailable;
        existing.imageUrl = imageUrl;
        existing.summary = summary;
        existing.highlights = highlights;
        existing.active = active;
        if (!existing.createdByRole) {
          existing.createdByRole =
            existing.organiserId || existing.organizerId ? 'organiser' : 'owner';
        }
        existing.updatedAt = now;
        return existing;
      }

      const created: OrganizerTripOffer = {
        id: `org_offer_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        organizerName,
        organizerLocation: organizerLocation || undefined,
        organizerPhone: organizerPhone || undefined,
        organizerWhatsapp: organizerWhatsapp || undefined,
        organizerEmail: organizerEmail || undefined,
        createdByRole: 'owner',
        partnerId,
        title,
        offerType,
        destination,
        country: country || 'Uganda',
        departureDate: departureDate || undefined,
        durationDays,
        durationLabel,
        pricePerPersonUsd,
        priceCurrency,
        priceAmount,
        pickupPoints,
        spotsAvailable,
        imageUrl,
        summary,
        highlights,
        active,
        approvalStatus: 'approved',
        createdAt: now,
        updatedAt: now,
      };
      db.organizerOffers.unshift(created);
      unmarkDeletedId(ensureCatalogMeta(db).deletedOfferIds, created.id);
      if (created.active) {
        const priceLabel =
          created.priceCurrency && typeof created.priceAmount === 'number'
            ? formatTicketMoney(created.priceAmount, created.priceCurrency)
            : `$${created.pricePerPersonUsd.toLocaleString('en-US')}`;
        dispatchTripNotificationEmails(db, {
          tripTitle: created.title,
          tripTypeLabel: created.offerType === 'trip' ? 'Beach Trip' : 'Adventure Trip',
          destination: created.destination,
          country: created.country,
          scheduleLabel: created.departureDate || created.durationLabel,
          priceLabel: `${priceLabel} / person`,
          organizerName: created.organizerName || 'SIK Safaris',
          summary: created.summary,
        });
      }
      return created;
    });

    res.status(targetId ? 200 : 201).json({ offer: saved });
  });

  // Owner: Authorize or reject a Trip Organiser trip/adventure offer
  router.post('/owner/organizer-offers/:id/authorize', requireOwner, async (req, res) => {
    const id = String(req.params.id);
    const decision = req.body?.decision === 'rejected' ? ('rejected' as const) : ('approved' as const);

    const updated = await updateDb((db) => {
      const offer = (db.organizerOffers ?? []).find((o) => o.id === id);
      if (!offer) return null;
      offer.approvalStatus = decision;
      offer.active = decision === 'approved';
      offer.updatedAt = new Date().toISOString();
      if (decision === 'approved') {
        const priceLabel =
          offer.priceCurrency && typeof offer.priceAmount === 'number'
            ? formatTicketMoney(offer.priceAmount, offer.priceCurrency)
            : `$${offer.pricePerPersonUsd.toLocaleString('en-US')}`;
        dispatchTripNotificationEmails(db, {
          tripTitle: offer.title,
          tripTypeLabel: offer.offerType === 'trip' ? 'Beach Trip' : 'Adventure Trip',
          destination: offer.destination,
          country: offer.country,
          scheduleLabel: offer.departureDate || offer.durationLabel,
          priceLabel: `${priceLabel} / person`,
          organizerName: offer.organizerName || 'SIK Safaris',
          summary: offer.summary,
        });
      }
      return offer;
    });

    if (!updated) {
      res.status(404).json({ error: 'Trip Organiser offer not found.' });
      return;
    }
    res.json({ offer: updated });
  });

  // Owner: Delete an organizer offer
  router.delete('/owner/organizer-offers/:id', requireOwner, async (req, res) => {
    const id = String(req.params.id);
    await updateDb((db) => {
      db.organizerOffers = (db.organizerOffers ?? []).filter((o) => o.id !== id);
      recordDeletedId(ensureCatalogMeta(db).deletedOfferIds, id);
    });
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // Owner: Trip Organisers Management (Approve / Edit Info / Track Work / Kick Out)
  // ---------------------------------------------------------------------------

  router.post('/owner/organizers', requireOwner, async (req: AuthenticatedRequest, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const businessName =
      typeof body.businessName === 'string' ? body.businessName.trim().slice(0, 120) : '';
    const contactPerson =
      typeof body.contactPerson === 'string' ? body.contactPerson.trim().slice(0, 100) : '';
    const cleanEmail =
      typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 120) : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 40) : '';
    const whatsapp = typeof body.whatsapp === 'string' ? body.whatsapp.trim().slice(0, 40) : '';
    const country = typeof body.country === 'string' ? body.country.trim().slice(0, 60) : 'Uganda';
    const location = typeof body.location === 'string' ? body.location.trim().slice(0, 100) : '';
    const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 600) : '';
    const tempPassword = typeof body.password === 'string' ? body.password : '';
    const rawCommission = Number(body.commissionRatePct);
    const commissionRatePct = Number.isFinite(rawCommission)
      ? Math.min(100, Math.max(0, Math.round(rawCommission * 100) / 100))
      : 10;
    const requestedStatus: OrganizerStatus =
      body.status === 'pending' || body.status === 'kicked' ? body.status : 'approved';

    if (!businessName || !contactPerson || !isValidEmail(cleanEmail)) {
      res.status(400).json({ error: 'Organiser name, contact person, and valid email are required.' });
      return;
    }
    if (isAuthorizedOwnerEmail(cleanEmail)) {
      res.status(400).json({ error: 'Owner emails cannot be registered as external Trip Organisers.' });
      return;
    }
    if (phone.replace(/\D/g, '').length < 7) {
      res.status(400).json({ error: 'Please provide a valid organiser phone number.' });
      return;
    }
    if (tempPassword && tempPassword.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }

    const now = new Date().toISOString();
    const targetId = typeof body.id === 'string' && body.id.trim() ? body.id.trim() : '';

    const result = await updateDb((db) => {
      if (!Array.isArray(db.organizers)) db.organizers = [];
      const duplicateEmail = db.organizers.find(
        (o) => o.email.toLowerCase() === cleanEmail && o.id !== targetId
      );
      if (duplicateEmail) {
        return { error: 'Another Trip Organiser already uses this email address.' } as const;
      }
      const normalizedBiz = normalizeCompanyName(businessName);
      const duplicateCompany = db.organizers.find(
        (o) => normalizeCompanyName(o.businessName) === normalizedBiz && o.id !== targetId
      );
      if (duplicateCompany) {
        return {
          error: `Company "${duplicateCompany.businessName}" is already registered as a Trip Organiser.`,
        } as const;
      }

      const existing = targetId ? db.organizers.find((o) => o.id === targetId) : undefined;
      if (existing) {
        existing.businessName = businessName;
        existing.contactPerson = contactPerson;
        existing.email = cleanEmail;
        existing.phone = phone;
        existing.whatsapp = whatsapp || undefined;
        existing.country = country || 'Uganda';
        existing.location = location || country || 'East Africa';
        existing.notes = notes || undefined;
        existing.commissionRatePct = commissionRatePct;
        existing.status = requestedStatus;
        if (tempPassword) existing.passwordHash = hashPassword(tempPassword);
        if (requestedStatus === 'approved') {
          existing.approvedAt = existing.approvedAt || now;
          existing.approvedByEmail = req.user?.email ?? OWNER_EMAIL;
          existing.kickedAt = undefined;
          existing.kickedReason = undefined;
        }
        existing.updatedAt = now;
        return { organizer: sanitizeOrganizer(existing), created: false };
      }

      const created: StoredTripOrganizer = {
        id: `org_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        businessName,
        contactPerson,
        email: cleanEmail,
        phone,
        whatsapp: whatsapp || undefined,
        country: country || 'Uganda',
        location: location || country || 'East Africa',
        notes: notes || undefined,
        commissionRatePct,
        status: requestedStatus,
        ...(tempPassword ? { passwordHash: hashPassword(tempPassword) } : {}),
        ...(requestedStatus === 'approved'
          ? { approvedAt: now, approvedByEmail: req.user?.email ?? OWNER_EMAIL }
          : {}),
        policiesAcceptedAt: now,
        createdAt: now,
        updatedAt: now,
      };
      db.organizers.unshift(created);
      return { organizer: sanitizeOrganizer(created), created: true };
    });

    if ('error' in result) {
      res.status(409).json({ error: result.error });
      return;
    }
    res.status(result.created ? 201 : 200).json({ organizer: result.organizer });
  });

  // Owner: Approve an organiser application (optionally updating/filling their details)
  router.post(
    '/owner/organizers/:id/approve',
    requireOwner,
    async (req: AuthenticatedRequest, res) => {
      const id = String(req.params.id);
      const body = (req.body ?? {}) as Record<string, unknown>;
      const tempPassword = typeof body.password === 'string' ? body.password : '';
      if (tempPassword && tempPassword.length < 6) {
        res.status(400).json({ error: 'Password must be at least 6 characters.' });
        return;
      }

      const result = await updateDb((db) => {
        if (!Array.isArray(db.organizers)) db.organizers = [];
        const org = db.organizers.find((o) => o.id === id);
        if (!org) return null;

        if (typeof body.businessName === 'string' && body.businessName.trim()) {
          org.businessName = body.businessName.trim().slice(0, 120);
        }
        if (typeof body.contactPerson === 'string' && body.contactPerson.trim()) {
          org.contactPerson = body.contactPerson.trim().slice(0, 100);
        }
        if (typeof body.phone === 'string' && body.phone.trim()) {
          org.phone = body.phone.trim().slice(0, 40);
        }
        if (typeof body.whatsapp === 'string') {
          org.whatsapp = body.whatsapp.trim().slice(0, 40) || undefined;
        }
        if (typeof body.country === 'string' && body.country.trim()) {
          org.country = body.country.trim().slice(0, 60);
        }
        if (typeof body.location === 'string' && body.location.trim()) {
          org.location = body.location.trim().slice(0, 100);
        }
        if (typeof body.notes === 'string') {
          org.notes = body.notes.trim().slice(0, 600) || undefined;
        }
        if (body.commissionRatePct !== undefined && Number.isFinite(Number(body.commissionRatePct))) {
          org.commissionRatePct = Math.min(
            100,
            Math.max(0, Math.round(Number(body.commissionRatePct) * 100) / 100)
          );
        }
        if (tempPassword) {
          org.passwordHash = hashPassword(tempPassword);
        }

        const now = new Date().toISOString();
        org.status = 'approved';
        org.approvedAt = now;
        org.approvedByEmail = req.user?.email ?? OWNER_EMAIL;
        org.kickedAt = undefined;
        org.kickedReason = undefined;
        org.updatedAt = now;

        // Re-activate offers owned by this organiser if they were previously suspended
        (db.organizerOffers ?? []).forEach((offer) => {
          if (offer.organizerId === org.id) {
            offer.organizerName = org.businessName;
            offer.organizerPhone = org.phone;
            offer.organizerWhatsapp = org.whatsapp;
            offer.organizerLocation = org.location;
          }
        });

        // Mark matching organizer application inquiry as read
        db.inquiries.forEach((inq) => {
          if (
            inq.inquiryType === 'Organizer Application' &&
            inq.email.toLowerCase() === org.email.toLowerCase()
          ) {
            inq.read = true;
          }
        });

        return sanitizeOrganizer(org);
      });

      if (!result) {
        res.status(404).json({ error: 'Trip Organiser not found.' });
        return;
      }
      res.json({ organizer: result });
    }
  );

  // Owner: Kick out a rule-violating Trip Organiser (suspends dashboard access & hides their offers/events)
  router.post('/owner/organizers/:id/kick', requireOwner, async (req, res) => {
    const id = String(req.params.id);
    const rawReason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 200) : '';

    const result = await updateDb((db) => {
      if (!Array.isArray(db.organizers)) db.organizers = [];
      const org = db.organizers.find((o) => o.id === id);
      if (!org) return null;

      const now = new Date().toISOString();
      org.status = 'kicked';
      org.kickedAt = now;
      org.kickedReason = rawReason || 'Violated SIK Safaris platform guidelines';
      org.updatedAt = now;

      // Immediately deactivate all of their posted offers
      (db.organizerOffers ?? []).forEach((offer) => {
        if (
          offer.organizerId === org.id ||
          (offer.organizerEmail && offer.organizerEmail.toLowerCase() === org.email.toLowerCase())
        ) {
          offer.active = false;
          offer.updatedAt = now;
        }
      });

      return sanitizeOrganizer(org);
    });

    if (!result) {
      res.status(404).json({ error: 'Trip Organiser not found.' });
      return;
    }
    res.json({ organizer: result });
  });

  // Owner: Permanently remove a Trip Organiser and their offers/incoming events
  router.delete('/owner/organizers/:id', requireOwner, async (req, res) => {
    const id = String(req.params.id);
    const removed = await updateDb((db) => {
      if (!Array.isArray(db.organizers)) db.organizers = [];
      const target = db.organizers.find((o) => o.id === id);
      if (!target) return null;

      const targetEmailLower = target.email.toLowerCase();
      const meta = ensureCatalogMeta(db);
      recordDeletedId(meta.deletedOrganizerIds, id);
      (db.organizerOffers ?? []).forEach((o) => {
        if (o.organizerId === id || (o.organizerEmail && o.organizerEmail.toLowerCase() === targetEmailLower)) {
          recordDeletedId(meta.deletedOfferIds, o.id);
        }
      });
      db.incomingEvents.forEach((ev) => {
        if (ev.organizerId === id || (ev.organizerEmail && ev.organizerEmail.toLowerCase() === targetEmailLower)) {
          recordDeletedId(meta.deletedEventIds, ev.id);
        }
      });

      db.organizers = db.organizers.filter((o) => o.id !== id);
      db.organizerOffers = (db.organizerOffers ?? []).filter(
        (o) =>
          o.organizerId !== id &&
          (!o.organizerEmail || o.organizerEmail.toLowerCase() !== targetEmailLower)
      );
      db.incomingEvents = db.incomingEvents.filter(
        (ev) =>
          ev.organizerId !== id &&
          (!ev.organizerEmail || ev.organizerEmail.toLowerCase() !== targetEmailLower)
      );
      return target.businessName;
    });

    if (!removed) {
      res.status(404).json({ error: 'Trip Organiser not found.' });
      return;
    }
    res.json({ ok: true, removedName: removed });
  });

  // Owner: Generate or set a unique invitation code / word for a Trip Organiser
  router.post('/owner/organizers/:id/invite-code', requireOwner, async (req, res) => {
    const id = String(req.params.id);
    const rawCustom = typeof req.body?.inviteCode === 'string' ? req.body.inviteCode.trim().toUpperCase() : '';
    if (rawCustom && !/^[A-Z0-9-]{3,24}$/.test(rawCustom)) {
      res.status(400).json({
        error: 'Invitation code / word must be 3–24 characters using letters, numbers, or hyphens.',
      });
      return;
    }

    const result = await updateDb((db) => {
      if (!Array.isArray(db.organizers)) db.organizers = [];
      const org = db.organizers.find((o) => o.id === id);
      if (!org) return { status: 404 as const, error: 'Trip Organiser not found.' };

      const taken = new Set(
        db.organizers
          .filter((o) => o.id !== org.id && o.inviteCode)
          .map((o) => o.inviteCode!.trim().toUpperCase())
      );

      let nextCode = rawCustom;
      if (!nextCode) {
        const prefix =
          org.businessName
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, '')
            .slice(0, 5) || 'SAFAR';
        do {
          nextCode = `${prefix}${Math.random().toString(36).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4)}`;
        } while (taken.has(nextCode));
      } else if (taken.has(nextCode)) {
        return {
          status: 409 as const,
          error: `Code "${nextCode}" is already assigned to another Trip Organiser.`,
        };
      }

      org.inviteCode = nextCode;
      org.updatedAt = new Date().toISOString();
      return { status: 200 as const, organizer: sanitizeOrganizer(org) };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ organizer: result.organizer });
  });

  // Owner: Record a commission payment collected from a Trip Organiser
  router.post(
    '/owner/organizers/:id/commission',
    requireOwner,
    async (req: AuthenticatedRequest, res) => {
      const id = String(req.params.id);
      const body = (req.body ?? {}) as Record<string, unknown>;
      const amountUsd = Math.round(Number(body.amountUsd) * 100) / 100;
      const method = typeof body.method === 'string' && body.method.trim() ? body.method.trim().slice(0, 60) : 'Mobile Money';
      const reference = typeof body.reference === 'string' ? body.reference.trim().slice(0, 80) : '';
      const note = typeof body.note === 'string' ? body.note.trim().slice(0, 240) : '';

      if (!Number.isFinite(amountUsd) || amountUsd <= 0) {
        res.status(400).json({ error: 'Commission payout amount (USD) must be greater than 0.' });
        return;
      }

      const updated = await updateDb((db) => {
        if (!Array.isArray(db.organizers)) db.organizers = [];
        const org = db.organizers.find((o) => o.id === id);
        if (!org) return null;

        const now = new Date().toISOString();
        const payment: OrganizerCommissionPayment = {
          id: `comm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
          amountUsd,
          method,
          ...(reference ? { reference } : {}),
          ...(note ? { note } : {}),
          recordedAt: now,
          recordedByEmail: req.user?.email ?? OWNER_EMAIL,
        };
        org.commissionPayments = [
          payment,
          ...(Array.isArray(org.commissionPayments) ? org.commissionPayments : []),
        ];
        org.commissionCollectedUsd = Math.round(((org.commissionCollectedUsd ?? 0) + amountUsd) * 100) / 100;
        org.updatedAt = now;
        return sanitizeOrganizer(org);
      });

      if (!updated) {
        res.status(404).json({ error: 'Trip Organiser not found.' });
        return;
      }
      res.json({ organizer: updated });
    }
  );

  // Owner: Log, resolve, or clear rule violation alert on a Trip Organiser
  router.post(
    '/owner/organizers/:id/violation',
    requireOwner,
    async (req: AuthenticatedRequest, res) => {
      const id = String(req.params.id);
      const body = (req.body ?? {}) as Record<string, unknown>;
      const action =
        body.action === 'resolve' || body.action === 'clear_alert' ? body.action : 'add';
      const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 600) : '';
      const tripTitle = typeof body.tripTitle === 'string' ? body.tripTitle.trim().slice(0, 120) : '';
      const violationId = typeof body.violationId === 'string' ? body.violationId.trim() : '';

      if (action === 'add' && reason.length < 3) {
        res.status(400).json({ error: 'Please enter the rule violation reason.' });
        return;
      }

      const updated = await updateDb((db) => {
        if (!Array.isArray(db.organizers)) db.organizers = [];
        const org = db.organizers.find((o) => o.id === id);
        if (!org) return null;

        const now = new Date().toISOString();
        if (!Array.isArray(org.violations)) org.violations = [];

        if (action === 'add') {
          const violation: OrganizerViolation = {
            id: `vio_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
            reason,
            reportedByName: 'SIK Safaris Owner',
            reportedByEmail: req.user?.email ?? OWNER_EMAIL,
            ...(tripTitle ? { tripTitle } : {}),
            resolved: false,
            createdAt: now,
          };
          org.violations.unshift(violation);
          org.hasUnreadViolation = true;
          db.inquiries.unshift({
            id: `inq_vio_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
            name: `${org.businessName} (${org.contactPerson})`,
            email: org.email,
            phone: org.phone,
            whatsapp: org.whatsapp || org.phone,
            inquiryType: 'Rule Violation',
            organizerId: org.id,
            destination: tripTitle || `${org.location}, ${org.country}`,
            travelMonth: now.slice(0, 7),
            groupSize: 1,
            message: `Rule violation flagged by Owner${tripTitle ? ` on "${tripTitle}"` : ''}: ${reason}`,
            submittedAt: now,
            read: false,
          });
        } else if (action === 'resolve') {
          org.violations.forEach((v) => {
            if (!violationId || v.id === violationId) {
              v.resolved = true;
              v.resolvedAt = now;
            }
          });
          if (!org.violations.some((v) => !v.resolved)) {
            org.hasUnreadViolation = false;
          }
          db.inquiries.forEach((inq) => {
            if (inq.inquiryType === 'Rule Violation' && inq.organizerId === org.id) {
              inq.read = true;
            }
          });
        } else {
          org.hasUnreadViolation = false;
          db.inquiries.forEach((inq) => {
            if (inq.inquiryType === 'Rule Violation' && inq.organizerId === org.id) {
              inq.read = true;
            }
          });
        }

        org.updatedAt = now;
        return sanitizeOrganizer(org);
      });

      if (!updated) {
        res.status(404).json({ error: 'Trip Organiser not found.' });
        return;
      }
      res.json({ organizer: updated });
    }
  );

  // Owner: Send direct in-site text or violation warning to a Trip Organiser
  router.post('/owner/organizers/:id/message', requireOwner, async (req, res) => {
    const id = String(req.params.id);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const text = typeof body.text === 'string' ? body.text.trim().slice(0, 2000) : '';
    const violationId = typeof body.violationId === 'string' ? body.violationId.trim() : '';

    if (!text) {
      res.status(400).json({ error: 'Message text cannot be empty.' });
      return;
    }

    const result = await updateDb((db) => {
      if (!Array.isArray(db.organizers)) db.organizers = [];
      const org = db.organizers.find((o) => o.id === id);
      if (!org) return null;

      const now = new Date().toISOString();
      const msg: DirectChatMessage = {
        id: `msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        clientEmail: org.email.toLowerCase(),
        clientName: org.businessName,
        senderRole: 'owner',
        text,
        sentAt: now,
        readByOwner: true,
        readByClient: false,
      };
      db.chatMessages.push(msg);

      if (violationId && Array.isArray(org.violations)) {
        const targetVio = org.violations.find((v) => v.id === violationId);
        if (targetVio) {
          targetVio.warnedAt = now;
          targetVio.warnMessage = text;
        }
      }
      org.hasUnreadViolation = false;
      org.updatedAt = now;

      return { message: msg, organizer: sanitizeOrganizer(org) };
    });

    if (!result) {
      res.status(404).json({ error: 'Trip Organiser not found.' });
      return;
    }
    res.status(201).json(result);
  });

  // ---------------------------------------------------------------------------
  // Approved Trip Organiser Dashboard Scoped Routes (NO Owner Access)
  // ---------------------------------------------------------------------------

  router.get(
    '/organizer/data',
    requireOrganizer,
    async (req: OrganizerAuthenticatedRequest, res) => {
      const db = await readDb();
      const org = req.organizer!;
      const orgEmailLower = org.email.toLowerCase();
      const myOffers = (db.organizerOffers ?? []).filter(
        (o) => o.organizerId === org.id || o.organizerEmail?.toLowerCase() === orgEmailLower
      );
      const myOfferIds = new Set(myOffers.map((o) => o.id));
      const invitedClients: InvitedClientSummary[] = db.accounts
        .filter((a) => a.invitedByOrganizerId === org.id)
        .map((a) => ({
          id: a.id,
          name: a.name,
          email: a.email,
          phone: a.phone,
          whatsapp: a.whatsapp,
          inviteCodeUsed: a.inviteCodeUsed,
          createdAt: a.createdAt,
          lastSignedInAt: a.lastSignedInAt,
        }));

      res.json({
        organizer: sanitizeOrganizer(org),
        offers: myOffers,
        incomingEvents: db.incomingEvents
          .filter(
            (ev) => ev.organizerId === org.id || ev.organizerEmail?.toLowerCase() === orgEmailLower
          )
          .map((ev) => sanitizeIncomingEvent(ev, orgEmailLower, true)),
        bookings: db.bookings.filter(
          (b) => b.organizerId === org.id || b.organizerEmail?.toLowerCase() === orgEmailLower
        ),
        tickets: db.tickets.filter((t) => t.organizerId === org.id),
        invitedClients,
        chatMessages: db.chatMessages.filter(
          (m) => m.clientEmail.trim().toLowerCase() === orgEmailLower
        ),
        reviews: (Array.isArray(db.reviews) ? db.reviews : []).filter(
          (r) => r.organizerId === org.id || myOfferIds.has(r.tripId)
        ),
      });
    }
  );

  // Organiser: Create or update their own trip or adventure offer
  router.post(
    '/organizer/offers',
    requireOrganizer,
    async (req: OrganizerAuthenticatedRequest, res) => {
      const org = req.organizer!;
      const body = (req.body ?? {}) as Record<string, unknown>;
      const title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '';
      const destination =
        typeof body.destination === 'string' ? body.destination.trim().slice(0, 120) : '';
      const country =
        typeof body.country === 'string' ? body.country.trim().slice(0, 60) : org.country || 'Uganda';
      const offerType = body.offerType === 'trip' ? ('trip' as const) : ('adventure' as const);
      const departureDate =
        typeof body.departureDate === 'string' ? body.departureDate.trim().slice(0, 40) : '';
      const imageUrl = typeof body.imageUrl === 'string' ? body.imageUrl.trim() : '';
      const summary = typeof body.summary === 'string' ? body.summary.trim().slice(0, 800) : '';

      if (!title || !destination) {
        res.status(400).json({ error: 'Trip title and destination are required.' });
        return;
      }
      if (!isSafeImageUrl(imageUrl)) {
        res.status(400).json({ error: 'Invalid offer cover image URL.' });
        return;
      }

      const durationDays = Math.max(1, Math.min(60, Math.round(Number(body.durationDays) || 1)));
      const durationLabel =
        typeof body.durationLabel === 'string' && body.durationLabel.trim()
          ? body.durationLabel.trim().slice(0, 60)
          : durationDays === 1
          ? '1 Day'
          : `${durationDays} Days / ${durationDays - 1} ${durationDays - 1 === 1 ? 'Night' : 'Nights'}`;

      const pricePerPersonUsd = Math.max(0, Number(body.pricePerPersonUsd) || 0);
      const validCurrencies = new Set(['USD', 'UGX', 'KES', 'TZS', 'RWF', 'EUR', 'GBP']);
      const priceCurrency =
        typeof body.priceCurrency === 'string' && validCurrencies.has(body.priceCurrency.toUpperCase())
          ? (body.priceCurrency.toUpperCase() as CurrencyCode)
          : undefined;
      const priceAmount =
        body.priceAmount !== undefined &&
        body.priceAmount !== '' &&
        Number.isFinite(Number(body.priceAmount))
          ? Math.max(0, Number(body.priceAmount))
          : undefined;
      const spotsAvailable =
        body.spotsAvailable !== undefined &&
        body.spotsAvailable !== '' &&
        Number.isFinite(Number(body.spotsAvailable))
          ? Math.max(1, Math.min(2000, Math.floor(Number(body.spotsAvailable))))
          : undefined;
      const pickupPoints = Array.isArray(body.pickupPoints)
        ? body.pickupPoints
            .map((p) => (typeof p === 'string' ? p.trim().slice(0, 120) : ''))
            .filter(Boolean)
            .slice(0, 20)
        : [];
      const highlights = Array.isArray(body.highlights)
        ? body.highlights
            .map((h) => (typeof h === 'string' ? h.trim().slice(0, 120) : ''))
            .filter(Boolean)
            .slice(0, 10)
        : [];
      const now = new Date().toISOString();
      const targetId = typeof body.id === 'string' && body.id.trim() ? body.id.trim() : '';

      const result = await updateDb((db) => {
        if (!Array.isArray(db.organizerOffers)) db.organizerOffers = [];
        const existing = targetId ? db.organizerOffers.find((o) => o.id === targetId) : undefined;
        if (existing) {
          if (existing.organizerId !== org.id) {
            return { status: 403 as const, error: 'You can only edit your own trips and adventures.' };
          }
          existing.organizerName = org.businessName;
          existing.organizerLocation = org.location;
          existing.organizerPhone = org.phone;
          existing.organizerWhatsapp = org.whatsapp;
          existing.organizerEmail = org.email;
          existing.organiserId = org.id;
          existing.createdByRole = 'organiser';
          existing.title = title;
          existing.offerType = offerType;
          existing.destination = destination;
          existing.country = country || 'Uganda';
          existing.departureDate = departureDate || undefined;
          existing.durationDays = durationDays;
          existing.durationLabel = durationLabel;
          existing.pricePerPersonUsd = pricePerPersonUsd;
          existing.priceCurrency = priceCurrency;
          existing.priceAmount = priceAmount;
          existing.pickupPoints = pickupPoints;
          existing.spotsAvailable = spotsAvailable;
          existing.imageUrl = imageUrl;
          existing.summary = summary;
          existing.highlights = highlights;
          existing.active = false;
          existing.approvalStatus = 'pending';
          existing.updatedAt = now;
          return { status: 200 as const, offer: existing };
        }

        const created: OrganizerTripOffer = {
          id: `org_offer_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          organizerId: org.id,
          organiserId: org.id,
          organizerName: org.businessName,
          organizerLocation: org.location,
          organizerPhone: org.phone,
          organizerWhatsapp: org.whatsapp,
          organizerEmail: org.email,
          createdByRole: 'organiser',
          title,
          offerType,
          destination,
          country: country || 'Uganda',
          departureDate: departureDate || undefined,
          durationDays,
          durationLabel,
          pricePerPersonUsd,
          priceCurrency,
          priceAmount,
          pickupPoints,
          spotsAvailable,
          imageUrl,
          summary,
          highlights,
          active: false,
          approvalStatus: 'pending',
          createdAt: now,
          updatedAt: now,
        };
        db.organizerOffers.unshift(created);
        db.inquiries.unshift({
          id: `inq_offer_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
          name: org.businessName,
          email: org.email,
          phone: org.phone,
          whatsapp: org.whatsapp || org.phone,
          inquiryType: 'Organiser Offer',
          organizerId: org.id,
          destination: `${destination}, ${country || 'Uganda'}`,
          travelMonth: (departureDate || now).slice(0, 7),
          groupSize: spotsAvailable ?? 1,
          message: `${org.businessName} submitted a ${offerType === 'trip' ? 'Trip' : 'Adventure'}: "${title}" (${durationLabel} · $${pricePerPersonUsd}/person). Open Trip Organisers or Offers to authorize it before it goes live.`,
          submittedAt: now,
          read: false,
        });
        return { status: 201 as const, offer: created };
      });

      if ('error' in result) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.status(result.status).json({ offer: result.offer });
    }
  );

  router.delete(
    '/organizer/offers/:id',
    requireOrganizer,
    async (req: OrganizerAuthenticatedRequest, res) => {
      const org = req.organizer!;
      const id = String(req.params.id);
      const result = await updateDb((db) => {
        const target = (db.organizerOffers ?? []).find((o) => o.id === id);
        if (!target) return { status: 404 as const, error: 'Offer not found.' };
        if (target.organizerId !== org.id) {
          return { status: 403 as const, error: 'You can only delete your own offers.' };
        }
        db.organizerOffers = (db.organizerOffers ?? []).filter((o) => o.id !== id);
        recordDeletedId(ensureCatalogMeta(db).deletedOfferIds, id);
        return { status: 200 as const };
      });

      if ('error' in result) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json({ ok: true });
    }
  );

  // Organiser: Post or update their own Incoming Event (shows their name)
  router.post(
    '/organizer/events',
    requireOrganizer,
    async (req: OrganizerAuthenticatedRequest, res) => {
      const org = req.organizer!;
      const body = (req.body ?? {}) as Record<string, unknown>;
      const title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '';
      const eventType = body.eventType === 'trip' ? ('trip' as const) : ('adventure' as const);
      const location = typeof body.location === 'string' ? body.location.trim().slice(0, 100) : '';
      const country =
        typeof body.country === 'string' ? body.country.trim().slice(0, 60) : org.country || 'Uganda';
      const eventDate = typeof body.eventDate === 'string' ? body.eventDate.trim().slice(0, 20) : '';
      const parsedDurationDays =
        body.durationDays !== undefined &&
        body.durationDays !== '' &&
        Number.isFinite(Number(body.durationDays))
          ? Math.max(1, Math.min(60, Math.round(Number(body.durationDays))))
          : undefined;
      const durationLabel =
        typeof body.durationLabel === 'string' && body.durationLabel.trim()
          ? body.durationLabel.trim().slice(0, 60)
          : parsedDurationDays
          ? parsedDurationDays === 1
            ? '1 Day'
            : `${parsedDurationDays} Days / ${parsedDurationDays - 1} ${parsedDurationDays - 1 === 1 ? 'Night' : 'Nights'}`
          : '1 Day';
      const summary = typeof body.summary === 'string' ? body.summary.trim().slice(0, 600) : '';
      const imageUrl = typeof body.imageUrl === 'string' ? body.imageUrl.trim() : '';

      if (!title || !location || !eventDate) {
        res.status(400).json({ error: 'Event title, location, and event date are required.' });
        return;
      }
      if (!isSafeImageUrl(imageUrl)) {
        res.status(400).json({ error: 'Invalid event image URL.' });
        return;
      }

      const parsedPrice =
        body.priceUsd !== undefined && body.priceUsd !== '' && Number.isFinite(Number(body.priceUsd))
          ? Math.max(0, Number(body.priceUsd))
          : undefined;
      const validCurrencies = new Set(['USD', 'UGX', 'KES', 'TZS', 'RWF', 'EUR', 'GBP']);
      const parsedPriceCurrency =
        typeof body.priceCurrency === 'string' && validCurrencies.has(body.priceCurrency.toUpperCase())
          ? (body.priceCurrency.toUpperCase() as CurrencyCode)
          : undefined;
      const parsedPriceAmount =
        body.priceAmount !== undefined &&
        body.priceAmount !== '' &&
        Number.isFinite(Number(body.priceAmount))
          ? Math.max(0, Number(body.priceAmount))
          : undefined;
      const parsedSpots =
        body.spotsAvailable !== undefined &&
        body.spotsAvailable !== '' &&
        Number.isFinite(Number(body.spotsAvailable))
          ? Math.max(1, Math.min(2000, Math.floor(Number(body.spotsAvailable))))
          : undefined;
      const pickupPoints = Array.isArray(body.pickupPoints)
        ? body.pickupPoints
            .map((p) => (typeof p === 'string' ? p.trim().slice(0, 120) : ''))
            .filter(Boolean)
            .slice(0, 20)
        : [];
      const highlights = Array.isArray(body.highlights)
        ? body.highlights
            .map((h) => (typeof h === 'string' ? h.trim().slice(0, 120) : ''))
            .filter(Boolean)
            .slice(0, 10)
        : [];

      const now = new Date().toISOString();
      const targetId = typeof body.id === 'string' && body.id.trim() ? body.id.trim() : '';

      const result = await updateDb((db) => {
        const existing = targetId ? db.incomingEvents.find((e) => e.id === targetId) : undefined;
        if (existing) {
          if (existing.organizerId !== org.id) {
            return { status: 403 as const, error: 'You can only edit your own incoming events.' };
          }
          existing.title = title;
          existing.eventType = eventType;
          existing.location = location;
          existing.country = country || 'Uganda';
          existing.eventDate = eventDate;
          existing.durationLabel = durationLabel;
          existing.durationDays = parsedDurationDays;
          existing.priceUsd = parsedPrice;
          existing.priceCurrency = parsedPriceCurrency;
          existing.priceAmount = parsedPriceAmount;
          existing.spotsAvailable = parsedSpots;
          existing.pickupPoints = pickupPoints;
          existing.imageUrl = imageUrl;
          existing.summary = summary;
          existing.highlights = highlights;
          existing.organizerName = org.businessName;
          existing.organizerEmail = org.email;
          existing.organizerPhone = org.phone;
          existing.organizerWhatsapp = org.whatsapp;
          existing.organiserId = org.id;
          existing.createdByRole = 'organiser';
          existing.approvalStatus = 'pending';
          existing.updatedAt = now;
          return {
            status: 200 as const,
            event: sanitizeIncomingEvent(existing, org.email, true),
          };
        }

        const created: StoredIncomingEvent = {
          id: `evt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          title,
          eventType,
          location,
          country: country || 'Uganda',
          eventDate,
          durationLabel,
          ...(parsedDurationDays ? { durationDays: parsedDurationDays } : {}),
          priceUsd: parsedPrice,
          ...(parsedPriceCurrency ? { priceCurrency: parsedPriceCurrency } : {}),
          ...(parsedPriceAmount !== undefined ? { priceAmount: parsedPriceAmount } : {}),
          spotsAvailable: parsedSpots,
          pickupPoints,
          imageUrl,
          summary,
          highlights,
          likes: [],
          organizerId: org.id,
          organiserId: org.id,
          organizerName: org.businessName,
          organizerEmail: org.email,
          organizerPhone: org.phone,
          organizerWhatsapp: org.whatsapp,
          createdByRole: 'organiser',
          approvalStatus: 'pending',
          createdAt: now,
          updatedAt: now,
        };
        db.incomingEvents.unshift(created);
        db.inquiries.unshift({
          id: `inq_evt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
          name: org.businessName,
          email: org.email,
          phone: org.phone,
          whatsapp: org.whatsapp || org.phone,
          inquiryType: 'Organiser Offer',
          organizerId: org.id,
          destination: `${location}, ${country || 'Uganda'}`,
          travelMonth: (eventDate || now).slice(0, 7),
          groupSize: parsedSpots ?? 1,
          message: `${org.businessName} submitted an incoming ${eventType === 'trip' ? 'Trip' : 'Adventure'} event: "${title}". Authorize it in Incoming Events or Trip Organisers before it goes live.`,
          submittedAt: now,
          read: false,
        });
        return {
          status: 201 as const,
          event: sanitizeIncomingEvent(created, org.email, true),
        };
      });

      if ('error' in result) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.status(result.status).json({ event: result.event });
    }
  );

  router.delete(
    '/organizer/events/:id',
    requireOrganizer,
    async (req: OrganizerAuthenticatedRequest, res) => {
      const org = req.organizer!;
      const id = String(req.params.id);
      const result = await updateDb((db) => {
        const target = db.incomingEvents.find((e) => e.id === id);
        if (!target) return { status: 404 as const, error: 'Incoming event not found.' };
        if (target.organizerId !== org.id) {
          return { status: 403 as const, error: 'You can only delete your own incoming events.' };
        }
        db.incomingEvents = db.incomingEvents.filter((e) => e.id !== id);
        recordDeletedId(ensureCatalogMeta(db).deletedEventIds, id);
        return { status: 200 as const };
      });

      if ('error' in result) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json({ ok: true });
    }
  );

  // Organiser: Confirm payment on a booking for one of their own trips
  router.patch(
    '/organizer/bookings/:id/confirm',
    requireOrganizer,
    async (req: OrganizerAuthenticatedRequest, res) => {
      const org = req.organizer!;
      const id = String(req.params.id);
      const result = await updateDb((db) => {
        const booking = db.bookings.find((b) => b.id === id);
        if (!booking) return { status: 404 as const, error: 'Booking not found.' };
        if (booking.organizerId !== org.id) {
          return { status: 403 as const, error: 'You can only confirm bookings for your own trips.' };
        }
        const hasPendingOwnerVerify =
          booking.paymentStatus === 'Pending Verification' ||
          (db.payments ?? []).some(
            (p) => p.bookingId === booking.id && p.status === 'pending_verification'
          );
        if (hasPendingOwnerVerify) {
          return {
            status: 400 as const,
            error:
              'This booking has an in-site payment awaiting Owner confirmation before it can be approved.',
          };
        }
        booking.status = 'Confirmed';
        return { status: 200 as const, booking };
      });
      if ('error' in result) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json({ booking: result.booking });
    }
  );

  // Organiser: Generate QR tickets strictly scoped to their own trips/events
  router.post(
    '/organizer/tickets',
    requireOrganizer,
    async (req: OrganizerAuthenticatedRequest, res) => {
      const org = req.organizer!;
      const body = (req.body ?? {}) as Record<string, unknown>;
      const holderName = typeof body.holderName === 'string' ? body.holderName.trim() : '';
      const secondaryHolderName =
        typeof body.secondaryHolderName === 'string'
          ? body.secondaryHolderName.trim().slice(0, 120)
          : '';
      const departureDate = typeof body.departureDate === 'string' ? body.departureDate.trim() : '';
      const quantity = Math.max(1, Math.min(2000, Math.floor(Number(body.quantity) || 1)));
      const guestsCount = Math.max(1, Math.min(500, Math.floor(Number(body.guestsCount) || 1)));
      const guestsList = sanitizeTicketGuestsList(body.guestsList, guestsCount, holderName);
      const resolvedPayment = resolveTicketPaymentInput({
        paymentStatus: body.paymentStatus,
        paymentCurrency: body.paymentCurrency,
        totalAmount: body.totalAmount,
        amountPaid: body.amountPaid,
        balanceAmount: body.balanceAmount,
      });
      if (resolvedPayment.error) {
        res.status(400).json({ error: resolvedPayment.error });
        return;
      }
      const ticketTier = sanitizeTicketTier(body.ticketTier);

      if (!holderName) {
        res.status(400).json({ error: 'Client / holder name is required to generate tickets.' });
        return;
      }
      if (!departureDate) {
        res.status(400).json({ error: 'Departure or trip date is required.' });
        return;
      }

      const rawGuestNames = Array.isArray(body.guestNames)
        ? body.guestNames.map((g) => (typeof g === 'string' ? g.trim() : ''))
        : [];

      const result = await updateDb((db) => {
        const booking =
          typeof body.bookingId === 'string' && body.bookingId
            ? db.bookings.find((b) => b.id === body.bookingId)
            : undefined;
        if (booking && booking.organizerId !== org.id) {
          return {
            status: 403 as const,
            error: 'You can only issue tickets for bookings on your own trips.',
          };
        }

        const requestedPkgId =
          (typeof body.packageId === 'string' && body.packageId.trim()) || booking?.packageId || '';
        const ownOffer = requestedPkgId
          ? (db.organizerOffers ?? []).find(
              (o) => o.id === requestedPkgId && o.organizerId === org.id
            )
          : undefined;
        const ownEvent =
          !ownOffer && requestedPkgId
            ? db.incomingEvents.find((ev) => ev.id === requestedPkgId && ev.organizerId === org.id)
            : undefined;

        if (!ownOffer && !ownEvent && !booking) {
          return {
            status: 403 as const,
            error:
              'Please select one of your own Trips, Adventures, or Incoming Events. Organiser tickets can only work on your own trips.',
          };
        }

        const resolvedPackageId = ownOffer?.id ?? ownEvent?.id ?? booking!.packageId;
        const resolvedPackageTitle =
          ownOffer?.title ??
          ownEvent?.title ??
          booking?.packageTitle ??
          (typeof body.packageTitle === 'string' && body.packageTitle.trim()
            ? body.packageTitle.trim()
            : 'Organiser Trip');
        const resolvedPackageType =
          ownOffer?.offerType ?? ownEvent?.eventType ?? booking?.packageType ?? 'trip';
        const resolvedCountry =
          ownOffer?.country ?? ownEvent?.country ?? booking?.country ?? org.country ?? 'Uganda';

        const holderEmail =
          (typeof body.holderEmail === 'string' && body.holderEmail.trim().toLowerCase()) ||
          booking?.travelerEmail ||
          undefined;
        const holderPhone =
          (typeof body.holderPhone === 'string' && body.holderPhone.trim()) ||
          booking?.travelerPhone ||
          undefined;
        const holderWhatsapp =
          (typeof body.holderWhatsapp === 'string' && body.holderWhatsapp.trim()) ||
          booking?.travelerWhatsapp ||
          holderPhone;

        const now = new Date().toISOString();
        const batchId = quantity > 1 ? `batch_${Date.now().toString(36)}` : undefined;
        const newTickets: SafariTicket[] = [];
        const existingCodes = new Set(db.tickets.map((t) => t.ticketCode));
        const orgInitials = getOrganizerInitials(
          org.businessName,
          org.initials ?? org.ticketDesign?.initials
        );
        const orgLogoUrl =
          org.ticketDesign?.logoUrl ||
          org.logoUrl ||
          org.dashboardDesign?.logoUrl ||
          org.avatarUrl ||
          undefined;

        for (let i = 0; i < quantity; i += 1) {
          let ticketCode = generateTicketCode(orgInitials);
          while (existingCodes.has(ticketCode)) {
            ticketCode = generateTicketCode(orgInitials);
          }
          existingCodes.add(ticketCode);

          const perTicketHolder =
            rawGuestNames[i] ||
            (quantity > 1 ? `${holderName} (Pass ${i + 1}/${quantity})` : holderName);

          const ticket: SafariTicket = {
            id: `tkt_${Date.now().toString(36)}_${i}_${Math.random().toString(36).slice(2, 6)}`,
            ticketCode,
            qrToken: generateTicketQrToken(),
            bookingId: booking?.id,
            bookingReference: booking?.reference,
            packageId: resolvedPackageId,
            packageTitle: resolvedPackageTitle,
            packageType: resolvedPackageType,
            country: resolvedCountry,
            departureDate,
            holderName: perTicketHolder,
            secondaryHolderName: secondaryHolderName || undefined,
            holderEmail,
            holderPhone,
            holderWhatsapp,
            guestsCount,
            guestsList,
            batchId,
            batchIndex: quantity > 1 ? i + 1 : undefined,
            batchTotal: quantity > 1 ? quantity : undefined,
            paymentStatus: resolvedPayment.paymentStatus,
            paymentCurrency: resolvedPayment.paymentCurrency,
            totalAmount: resolvedPayment.totalAmount,
            amountPaid: resolvedPayment.amountPaid,
            balanceAmount: resolvedPayment.balanceAmount,
            ticketTier,
            status: resolvedPayment.paymentStatus === 'Pending' ? 'revoked' : 'approved',
            notes: typeof body.notes === 'string' && body.notes.trim() ? body.notes.trim() : undefined,
            organizerId: org.id,
            organizerName: org.businessName,
            organizerEmail: org.email,
            organizerPhone: org.phone,
            organizerInitials: orgInitials,
            ...(orgLogoUrl ? { organizerLogoUrl: orgLogoUrl } : {}),
            createdAt: now,
            scanHistory: [],
          };

          newTickets.push(ticket);
        }

        db.tickets.unshift(...newTickets);
        return { status: 201 as const, tickets: newTickets, batchId };
      });

      if ('error' in result) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.status(201).json({ tickets: result.tickets, batchId: result.batchId });
    }
  );

  // Organiser: Update status of their own ticket
  router.patch(
    '/organizer/tickets/:id/status',
    requireOrganizer,
    async (req: OrganizerAuthenticatedRequest, res) => {
      const org = req.organizer!;
      const id = String(req.params.id);
      const { status, paymentStatus } = (req.body ?? {}) as {
        status?: unknown;
        paymentStatus?: unknown;
      };
      const allowedStatus: TicketStatus | null =
        status === 'approved' || status === 'used' || status === 'revoked' ? status : null;
      if (!allowedStatus) {
        res.status(400).json({ error: 'Invalid ticket status.' });
        return;
      }

      const result = await updateDb((db) => {
        const ticket = db.tickets.find((t) => t.id === id);
        if (!ticket) return { status: 404 as const, error: 'Ticket not found.' };
        if (ticket.organizerId !== org.id) {
          return { status: 403 as const, error: 'You can only manage tickets for your own trips.' };
        }
        ticket.status = allowedStatus;
        if (paymentStatus === 'Paid' || paymentStatus === 'Partial' || paymentStatus === 'Pending') {
          ticket.paymentStatus = paymentStatus;
        } else if (allowedStatus === 'approved') {
          ticket.paymentStatus = 'Paid';
        }
        if (ticket.paymentStatus === 'Paid') {
          if (ticket.totalAmount !== undefined) ticket.amountPaid = ticket.totalAmount;
          ticket.balanceAmount = 0;
        }
        if (allowedStatus === 'approved') {
          ticket.usedAt = undefined;
          ticket.usedByDeviceId = undefined;
          ticket.usedByDeviceName = undefined;
        } else if (allowedStatus === 'used' && !ticket.usedAt) {
          ticket.usedAt = new Date().toISOString();
          ticket.usedByDeviceName = `${org.businessName} Desk`;
        }
        return { status: 200 as const, ticket };
      });

      if ('error' in result) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json({ ticket: result.ticket });
    }
  );

  router.delete(
    '/organizer/tickets/:id',
    requireOrganizer,
    async (req: OrganizerAuthenticatedRequest, res) => {
      const org = req.organizer!;
      const id = String(req.params.id);
      const result = await updateDb((db) => {
        const ticket = db.tickets.find((t) => t.id === id);
        if (!ticket) return { status: 404 as const, error: 'Ticket not found.' };
        if (ticket.organizerId !== org.id) {
          return { status: 403 as const, error: 'You can only delete tickets for your own trips.' };
        }
        db.tickets = db.tickets.filter((t) => t.id !== id);
        return { status: 200 as const };
      });

      if ('error' in result) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json({ ok: true });
    }
  );

  // Organiser: Verify or redeem a QR ticket STRICTLY for their own trips only
  router.post(
    '/organizer/tickets/verify',
    requireOrganizer,
    async (req: OrganizerAuthenticatedRequest, res) => {
      const org = req.organizer!;
      const rawPayload = typeof req.body?.qrPayload === 'string' ? req.body.qrPayload : '';
      const mode: 'check' | 'redeem' = req.body?.mode === 'check' ? 'check' : 'redeem';
      const expectedPackageId =
        typeof req.body?.expectedPackageId === 'string' ? req.body.expectedPackageId.trim() : '';

      const lookup = extractTicketLookup(rawPayload);
      if (!lookup.qrToken && !lookup.ticketCode) {
        res.status(400).json({ error: 'No readable ticket QR code or code provided.' });
        return;
      }

      const actorDeviceId = `org_${org.id}`;
      const actorDeviceName = `${org.businessName} Desk`;

      const verificationResult = await updateDb((db): TicketVerificationResult => {
        const now = new Date().toISOString();
        const normalizedLookupKey = lookup.ticketCode ? normalizeTicketCodeKey(lookup.ticketCode) : '';
        const ticket = lookup.qrToken
          ? db.tickets.find((t) => t.qrToken === lookup.qrToken)
          : db.tickets.find(
              (t) =>
                t.ticketCode.toUpperCase() === lookup.ticketCode ||
                (normalizedLookupKey.length >= 7 &&
                  normalizeTicketCodeKey(t.ticketCode) === normalizedLookupKey)
            );

        if (!ticket) {
          return {
            outcome: 'invalid',
            redeemed: false,
            checkedAt: now,
            deviceName: actorDeviceName,
            message: 'Invalid Ticket — This QR code does not match any ticket.',
          };
        }

        // Organiser tickets work ONLY on this organiser's trips
        if (ticket.organizerId !== org.id) {
          return {
            outcome: 'invalid',
            redeemed: false,
            checkedAt: now,
            deviceName: actorDeviceName,
            message: `Invalid Ticket — This ticket does not belong to ${org.businessName}. Organiser tickets work only on your own trips.`,
          };
        }

        if (expectedPackageId && ticket.packageId !== expectedPackageId) {
          return {
            outcome: 'invalid',
            redeemed: false,
            checkedAt: now,
            deviceName: actorDeviceName,
            message: `Wrong Trip — This ticket is for "${ticket.packageTitle}", not the selected departure.`,
            ticket: sanitizeTicketForVerification(ticket),
          };
        }

        if (ticket.status === 'revoked' && ticket.paymentStatus !== 'Partial') {
          return {
            outcome: 'invalid',
            redeemed: false,
            checkedAt: now,
            deviceName: actorDeviceName,
            message:
              ticket.paymentStatus === 'Pending'
                ? 'Invalid Ticket — Payment has not been completed.'
                : 'Invalid Ticket — This ticket has been revoked.',
            ticket: sanitizeTicketForVerification(ticket),
          };
        }

        if (ticket.status === 'used') {
          return {
            outcome: 'already_used',
            redeemed: false,
            checkedAt: now,
            deviceName: actorDeviceName,
            message: `Already Used — Checked in earlier${
              ticket.usedByDeviceName ? ` by ${ticket.usedByDeviceName}` : ''
            }.`,
            ticket: sanitizeTicketForVerification(ticket),
          };
        }

        const balanceDue = getTicketComputedBalance(ticket);
        if (ticket.paymentStatus === 'Partial' || balanceDue > 0) {
          const curr = ticket.paymentCurrency ?? 'UGX';
          return {
            outcome: 'partial_payment',
            redeemed: false,
            checkedAt: now,
            deviceName: actorDeviceName,
            message: `Booked (Partially Paid) — Balance Due: ${formatTicketMoney(balanceDue, curr)}.`,
            ticket: sanitizeTicketForVerification(ticket),
          };
        }

        let redeemed = false;
        if (mode === 'redeem') {
          ticket.status = 'used';
          ticket.usedAt = now;
          ticket.usedByDeviceId = actorDeviceId;
          ticket.usedByDeviceName = actorDeviceName;
          redeemed = true;
        }

        ticket.scanHistory = [
          {
            scannedAt: now,
            deviceId: actorDeviceId,
            deviceName: actorDeviceName,
            outcome: 'approved' as const,
            action: mode,
          },
          ...(ticket.scanHistory ?? []),
        ].slice(0, 25);

        return {
          outcome: 'approved',
          redeemed,
          checkedAt: now,
          deviceName: actorDeviceName,
          message: redeemed
            ? `Approved for ${ticket.packageTitle} — Ticket verified and checked in.`
            : `Approved for ${ticket.packageTitle} — Valid pass ready for check-in.`,
          ticket: sanitizeTicketForVerification(ticket),
        };
      });

      res.json(verificationResult);
    }
  );

  // Organiser: Save custom dashboard colors, logo, initials, and ticket design
  router.put(
    '/organizer/branding',
    requireOrganizer,
    async (req: OrganizerAuthenticatedRequest, res) => {
      const org = req.organizer!;
      const body = (req.body ?? {}) as {
        initials?: unknown;
        logoUrl?: unknown;
        phone?: unknown;
        whatsapp?: unknown;
        dashboardDesign?: Partial<OrganizerDashboardDesign>;
        ticketDesign?: Partial<TicketDesignConfig>;
      };

      if (body.logoUrl !== undefined && body.logoUrl !== '' && !isSafeImageUrl(body.logoUrl)) {
        res.status(400).json({ error: 'Invalid logo image URL or uploaded image.' });
        return;
      }
      if (
        body.dashboardDesign?.logoUrl !== undefined &&
        body.dashboardDesign.logoUrl !== '' &&
        !isSafeImageUrl(body.dashboardDesign.logoUrl)
      ) {
        res.status(400).json({ error: 'Invalid dashboard logo image URL.' });
        return;
      }

      const rawInitials =
        typeof body.initials === 'string' ? sanitizeOrganizerInitialsInput(body.initials) : undefined;
      if (rawInitials !== undefined && rawInitials.length === 1) {
        res.status(400).json({ error: 'Organiser initials must be 2 to 4 letters or digits.' });
        return;
      }

      const baseTicketDesign = buildOrganizerTicketDesign(org);
      let nextTicketDesign: TicketDesignConfig = baseTicketDesign;
      if (body.ticketDesign) {
        const checked = sanitizeTicketDesignInput(body.ticketDesign, baseTicketDesign);
        if (checked.error || !checked.design) {
          res.status(400).json({ error: checked.error || 'Invalid ticket design.' });
          return;
        }
        nextTicketDesign = checked.design;
      }

      const baseDash = org.dashboardDesign ?? DEFAULT_ORGANIZER_DASHBOARD_DESIGN;
      const incomingDash = body.dashboardDesign ?? {};
      const nextLogoUrl =
        typeof body.logoUrl === 'string'
          ? body.logoUrl.trim()
          : typeof incomingDash.logoUrl === 'string'
          ? incomingDash.logoUrl.trim()
          : org.logoUrl || baseDash.logoUrl || '';

      const nextDashboardDesign: OrganizerDashboardDesign = {
        headerBgColor: sanitizeHexColor(incomingDash.headerBgColor, baseDash.headerBgColor),
        primaryColor: sanitizeHexColor(incomingDash.primaryColor, baseDash.primaryColor),
        accentColor: sanitizeHexColor(incomingDash.accentColor, baseDash.accentColor),
        surfaceColor: sanitizeHexColor(incomingDash.surfaceColor, baseDash.surfaceColor),
        textColor: sanitizeHexColor(incomingDash.textColor, baseDash.textColor),
        logoUrl: nextLogoUrl,
      };

      const cleanPhone =
        typeof body.phone === 'string' && body.phone.trim().replace(/\D/g, '').length >= 7
          ? body.phone.trim().slice(0, 40)
          : undefined;
      const cleanWhatsapp =
        typeof body.whatsapp === 'string' ? body.whatsapp.trim().slice(0, 40) : undefined;

      const updatedOrg = await updateDb((db) => {
        const target = (db.organizers ?? []).find((o) => o.id === org.id);
        if (!target) return null;

        if (rawInitials !== undefined) {
          target.initials = rawInitials || getOrganizerInitials(target.businessName);
        } else if (!target.initials) {
          target.initials = getOrganizerInitials(target.businessName);
        }

        if (cleanPhone) target.phone = cleanPhone;
        if (cleanWhatsapp !== undefined) target.whatsapp = cleanWhatsapp || undefined;
        target.logoUrl = nextLogoUrl || undefined;
        target.dashboardDesign = nextDashboardDesign;
        target.ticketDesign = {
          ...nextTicketDesign,
          initials: target.initials,
          ...(nextLogoUrl && body.ticketDesign?.logoUrl === undefined ? { logoUrl: nextLogoUrl } : {}),
        };
        target.updatedAt = new Date().toISOString();

        return sanitizeOrganizer(target);
      });

      if (!updatedOrg) {
        res.status(404).json({ error: 'Trip Organiser account not found.' });
        return;
      }

      res.json({
        organizer: updatedOrg,
        ticketDesign: buildOrganizerTicketDesign(updatedOrg),
      });
    }
  );

  // Public Invite Code Lookup -> Direct reservation into that Trip Organiser's departures
  router.get('/invite/:code', async (req, res) => {
    const cleanCode = String(req.params.code || '').trim().toUpperCase();
    if (!cleanCode) {
      res.status(400).json({ error: 'Please enter an invitation code.' });
      return;
    }

    const db = await readDb();
    const org = (db.organizers ?? []).find(
      (o) =>
        o.status === 'approved' &&
        o.inviteCode &&
        o.inviteCode.trim().toUpperCase() === cleanCode
    );
    if (!org) {
      res.status(404).json({ error: `No active Trip Organiser found for code "${cleanCode}".` });
      return;
    }

    const computeReserved = (pkgId: string): number =>
      db.bookings
        .filter((b) => b.packageId === pkgId && b.status !== 'Cancelled')
        .reduce((sum, b) => sum + Math.max(1, b.guests || 1), 0);

    const orgOffers = (db.organizerOffers ?? [])
      .filter((o) => isAuthorizedOrganizerOffer(o) && o.organizerId === org.id)
      .map((o) => {
        const cleanOffer = redactAdventureContactOffer(o);
        const reserved = computeReserved(o.id);
        return {
          ...cleanOffer,
          reservedGuests: reserved,
          spotsRemaining:
            typeof o.spotsAvailable === 'number'
              ? Math.max(0, o.spotsAvailable - reserved)
              : undefined,
        };
      });

    const orgEvents = db.incomingEvents
      .filter((ev) => isAuthorizedIncomingEvent(ev) && ev.organizerId === org.id)
      .map((ev) => {
        const cleanEvent = redactAdventureContactEvent(sanitizeIncomingEvent(ev, null, false));
        const reserved = computeReserved(ev.id);
        return {
          ...cleanEvent,
          reservedGuests: reserved,
          spotsRemaining:
            typeof ev.spotsAvailable === 'number'
              ? Math.max(0, ev.spotsAvailable - reserved)
              : undefined,
        };
      });

    res.json({
      organizer: {
        id: org.id,
        businessName: org.businessName,
        location: org.location,
        country: org.country,
        logoUrl: org.logoUrl || org.avatarUrl || '',
        initials: getOrganizerInitials(org.businessName, org.initials),
        inviteCode: org.inviteCode,
      },
      offers: orgOffers,
      incomingEvents: orgEvents,
    });
  });

  // Traveler -> Request Owner to connect them with an Adventure Organiser (no direct adventure chat)
  router.post(
    '/adventure-connections',
    requireActiveAuth,
    async (req: AuthenticatedRequest, res) => {
      const user = req.user!;
      const body = (req.body ?? {}) as Record<string, unknown>;
      const offerId = typeof body.offerId === 'string' ? body.offerId.trim() : '';
      const eventId = typeof body.eventId === 'string' ? body.eventId.trim() : '';
      const rawOrganizerId = typeof body.organizerId === 'string' ? body.organizerId.trim() : '';
      const preferredDate =
        typeof body.preferredDate === 'string' ? body.preferredDate.trim().slice(0, 40) : '';
      const guests = Math.max(1, Math.min(100, Math.round(Number(body.guests) || 1)));
      const messageNote = typeof body.message === 'string' ? body.message.trim().slice(0, 600) : '';

      const result = await updateDb((db) => {
        const offer = offerId ? (db.organizerOffers ?? []).find((o) => o.id === offerId) : undefined;
        const incEvent = !offer && eventId ? db.incomingEvents.find((ev) => ev.id === eventId) : undefined;
        const resolvedOrgId = offer?.organizerId || incEvent?.organizerId || rawOrganizerId || undefined;
        const org = resolvedOrgId
          ? (db.organizers ?? []).find((o) => o.id === resolvedOrgId)
          : undefined;

        const tripTitle =
          offer?.title ||
          incEvent?.title ||
          (typeof body.tripTitle === 'string' && body.tripTitle.trim()
            ? body.tripTitle.trim().slice(0, 120)
            : 'Adventure Trip');
        const orgName =
          org?.businessName ||
          offer?.organizerName ||
          incEvent?.organizerName ||
          (typeof body.organizerName === 'string' && body.organizerName.trim()
            ? body.organizerName.trim().slice(0, 120)
            : 'Adventure Organiser');
        const destination =
          offer?.destination || incEvent?.location || org?.location || 'East Africa';

        const acc = db.accounts.find((a) => a.email.toLowerCase() === user.email.toLowerCase());
        const callerOrg =
          user.role === 'organizer'
            ? (db.organizers ?? []).find((o) => o.email.toLowerCase() === user.email.toLowerCase())
            : undefined;
        const travelerName = acc?.name || callerOrg?.contactPerson || user.email.split('@')[0];
        const travelerPhone = acc?.phone || callerOrg?.phone;
        const travelerWhatsapp = acc?.whatsapp || callerOrg?.whatsapp || travelerPhone;

        const now = new Date().toISOString();
        const inquiry: ContactInquiry = {
          id: `inq_adv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
          name: travelerName,
          email: user.email,
          ...(travelerPhone ? { phone: travelerPhone } : {}),
          ...(travelerWhatsapp ? { whatsapp: travelerWhatsapp } : {}),
          inquiryType: 'Adventure Connection',
          destination: `${tripTitle} · ${destination}`,
          travelMonth: preferredDate || now.slice(0, 7),
          groupSize: guests,
          message: `${travelerName} requested you (SIK Safaris Owner) to connect them with Adventure Organiser "${orgName}" for "${tripTitle}" (${guests} ${
            guests === 1 ? 'guest' : 'guests'
          }${preferredDate ? ` · Date: ${preferredDate}` : ''}).${
            messageNote ? ` Note: ${messageNote}` : ''
          }`,
          ...(org?.id ? { organizerId: org.id } : {}),
          targetTravelerEmail: user.email,
          targetTravelerName: travelerName,
          ...(offer?.id || incEvent?.id ? { targetOfferId: offer?.id || incEvent?.id } : {}),
          targetTripTitle: tripTitle,
          connectionStatus: 'pending',
          submittedAt: now,
          read: false,
        };
        db.inquiries.unshift(inquiry);
        return { inquiry };
      });

      res.status(201).json(result);
    }
  );

  // Owner -> Facilitate / Connect a Traveler with an Adventure Organiser via coordinated messages
  router.post('/owner/connect-adventure', requireOwner, async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const inquiryId = typeof body.inquiryId === 'string' ? body.inquiryId.trim() : '';
    const rawOrganizerId = typeof body.organizerId === 'string' ? body.organizerId.trim() : '';
    const rawTravelerEmail =
      typeof body.travelerEmail === 'string' ? body.travelerEmail.trim().toLowerCase() : '';
    const introNote = typeof body.introNote === 'string' ? body.introNote.trim().slice(0, 800) : '';

    const result = await updateDb((db) => {
      const inquiry = inquiryId ? db.inquiries.find((i) => i.id === inquiryId) : undefined;
      const orgId = rawOrganizerId || inquiry?.organizerId || '';
      const org = orgId ? (db.organizers ?? []).find((o) => o.id === orgId) : undefined;
      const travelerEmail = rawTravelerEmail || inquiry?.targetTravelerEmail || inquiry?.email || '';

      if (!isValidEmail(travelerEmail)) {
        return { status: 400 as const, error: 'Valid traveler email is required.' };
      }

      const acc = db.accounts.find((a) => a.email.toLowerCase() === travelerEmail);
      const travelerName =
        (typeof body.travelerName === 'string' && body.travelerName.trim()) ||
        inquiry?.targetTravelerName ||
        inquiry?.name ||
        acc?.name ||
        travelerEmail.split('@')[0];
      const travelerPhone = acc?.phone || inquiry?.phone || '';
      const travelerWhatsapp = acc?.whatsapp || inquiry?.whatsapp || '';

      const tripTitle =
        (typeof body.tripTitle === 'string' && body.tripTitle.trim()) ||
        inquiry?.targetTripTitle ||
        inquiry?.destination ||
        'Adventure Trip';
      const orgLabel = org?.businessName || 'Adventure Organiser';
      const now = new Date().toISOString();
      const createdMessages: DirectChatMessage[] = [];

      // 1) Notify the Adventure Organiser in their Dashboard Owner Chat
      if (org) {
        const orgMsg: DirectChatMessage = {
          id: `msg_conn_org_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
          clientEmail: org.email.toLowerCase(),
          clientName: org.businessName,
          senderRole: 'owner',
          text: `Adventure Connection from Owner: Traveler ${travelerName} (${travelerEmail}${
            travelerPhone ? ` · Phone: ${travelerPhone}` : ''
          }${travelerWhatsapp ? ` · WhatsApp: ${travelerWhatsapp}` : ''}) wants to book "${tripTitle}".${
            introNote ? ` Owner note: ${introNote}` : ''
          }`,
          sentAt: now,
          readByOwner: true,
          readByClient: false,
        };
        db.chatMessages.push(orgMsg);
        createdMessages.push(orgMsg);
      }

      // 2) Confirm to the Traveler via Owner in-site chat
      const travelerMsg: DirectChatMessage = {
        id: `msg_conn_trv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        clientEmail: travelerEmail,
        clientName: travelerName,
        senderRole: 'owner',
        text: `SIK Safaris Owner connected you with ${orgLabel} for "${tripTitle}".${
          introNote ? ` ${introNote}` : ' We are coordinating your adventure schedule and permits here.'
        }`,
        sentAt: now,
        readByOwner: true,
        readByClient: false,
      };
      db.chatMessages.push(travelerMsg);
      createdMessages.push(travelerMsg);

      if (inquiry) {
        inquiry.connectionStatus = 'connected';
        inquiry.read = true;
      }

      return { status: 201 as const, inquiry, messages: createdMessages };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(201).json({ ok: true, inquiry: result.inquiry, messages: result.messages });
  });

  // ============================================================
  // IN-SITE PAYMENTS, RECEIPTS, LIVE GATEWAY & OWNER SETTINGS
  // ============================================================

  const VALID_PAYMENT_METHODS: readonly PaymentMethod[] = [
    'mtn_momo',
    'airtel_money',
    'card',
    'bank_transfer',
    'flutterwave',
    'stripe',
  ];

  function sanitizePublicPaymentSettings(settings?: OwnerPaymentSettings): OwnerPaymentSettings {
    const base = settings ?? DEFAULT_PAYMENT_SETTINGS;
    return {
      mtnMomoName: base.mtnMomoName || 'SIK Safaris Uganda',
      mtnMomoNumber: base.mtnMomoNumber || '0730126123',
      mtnMerchantCode: base.mtnMerchantCode || '',
      airtelMoneyName: base.airtelMoneyName || 'SIK Safaris Uganda',
      airtelMoneyNumber: base.airtelMoneyNumber || '0730126123',
      airtelMerchantCode: base.airtelMerchantCode || '',
      bankName: base.bankName || 'Stanbic Bank Uganda',
      bankAccountName: base.bankAccountName || 'SIK Safaris Ltd',
      bankAccountNumber: base.bankAccountNumber || '',
      bankSwiftCode: base.bankSwiftCode || 'SBICUGKX',
      allowDepositPercent: Math.min(100, Math.max(10, Math.round(Number(base.allowDepositPercent) || 30))),
      autoConfirmOnFullPayment:
        typeof base.confirmBeforeApproving === 'boolean'
          ? !base.confirmBeforeApproving
          : base.autoConfirmOnFullPayment === true,
      confirmBeforeApproving:
        typeof base.confirmBeforeApproving === 'boolean'
          ? base.confirmBeforeApproving
          : base.autoConfirmOnFullPayment !== true,
      autoIssueTicketOnFullPayment: base.autoIssueTicketOnFullPayment !== false,
      enabledMethods:
        Array.isArray(base.enabledMethods) && base.enabledMethods.length > 0
          ? base.enabledMethods.filter((m): m is PaymentMethod =>
              (VALID_PAYMENT_METHODS as readonly string[]).includes(m)
            )
          : ['mtn_momo', 'airtel_money', 'card', 'bank_transfer'],
      liveGateways: {
        flutterwave: Boolean(process.env.FLW_SECRET_KEY?.trim()),
        stripe: Boolean(process.env.STRIPE_SECRET_KEY?.trim()),
      },
    };
  }

  function passesLuhnCheck(cardDigits: string): boolean {
    if (!/^\d{13,19}$/.test(cardDigits)) return false;
    let sum = 0;
    let alternate = false;
    for (let i = cardDigits.length - 1; i >= 0; i -= 1) {
      let n = Number(cardDigits[i]);
      if (alternate) {
        n *= 2;
        if (n > 9) n -= 9;
      }
      sum += n;
      alternate = !alternate;
    }
    return sum % 10 === 0;
  }

  function detectCardBrand(cardDigits: string): string {
    if (/^4/.test(cardDigits)) return 'Visa';
    if (/^(5[1-5]|2(2[2-9]|[3-6]\d|7[01]|720))/.test(cardDigits)) return 'Mastercard';
    if (/^3[47]/.test(cardDigits)) return 'American Express';
    return 'Card';
  }

  function isFutureExpiry(expiry: string): boolean {
    const match = expiry.trim().match(/^(\d{2})\/(\d{2,4})$/);
    if (!match) return false;
    const month = Number(match[1]);
    let year = Number(match[2]);
    if (month < 1 || month > 12) return false;
    if (year < 100) year += 2000;
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    return year > currentYear || (year === currentYear && month >= currentMonth);
  }

  function resolvePaymentCurrency(raw: unknown): CurrencyCode {
    if (typeof raw === 'string' && (CURRENCY_LIST as readonly string[]).includes(raw)) {
      return raw as CurrencyCode;
    }
    return 'USD';
  }

  function convertUsdAmountToCurrency(
    usd: number,
    currency: CurrencyCode,
    rates: Record<CurrencyCode, number>
  ): number {
    const rate = rates[currency] || 1;
    const raw = usd * rate;
    if (currency === 'UGX' || currency === 'KES' || currency === 'TZS' || currency === 'RWF') {
      return Math.round(raw);
    }
    return Math.round(raw * 100) / 100;
  }

  function generatePaymentReceiptNo(): string {
    return `SIK-PAY-${crypto.randomInt(100000, 999999)}`;
  }

  function formatPaymentMethodLabel(method: PaymentMethod): string {
    switch (method) {
      case 'mtn_momo':
        return 'MTN Mobile Money';
      case 'airtel_money':
        return 'Airtel Money';
      case 'card':
        return 'Visa / Mastercard';
      case 'bank_transfer':
        return 'Bank Transfer';
      case 'flutterwave':
        return 'Flutterwave';
      case 'stripe':
        return 'Stripe';
      default:
        return String(method);
    }
  }

  function applyCompletedPaymentSettlement(
    db: ServerDatabase,
    payment: SitePayment,
    verifiedByEmail?: string
  ): { booking?: TripBooking; ticket?: SafariTicket; organizer?: TripOrganizer } {
    const now = new Date().toISOString();
    payment.status = 'completed';
    payment.verifiedAt = now;
    if (verifiedByEmail) {
      payment.verifiedByEmail = verifiedByEmail;
    }

    let updatedBooking: TripBooking | undefined;
    let issuedTicket: SafariTicket | undefined;
    let updatedOrg: TripOrganizer | undefined;

    if (payment.kind === 'booking' && payment.bookingId) {
      const booking = db.bookings.find((b) => b.id === payment.bookingId);
      if (booking) {
        const nextPaidUsd = Math.round(((booking.amountPaidUsd ?? 0) + payment.amountUsd) * 100) / 100;
        booking.amountPaidUsd = Math.min(booking.totalUsd > 0 ? booking.totalUsd : nextPaidUsd, nextPaidUsd);
        booking.lastPaymentMethod = payment.method;
        booking.lastPaymentReceipt = payment.receiptNumber;
        booking.lastPaidAt = now;

        const isFullyPaid = booking.totalUsd <= 0 || booking.amountPaidUsd >= booking.totalUsd - 0.01;
        booking.paymentStatus = isFullyPaid ? 'Paid' : 'Partial';

        if (isFullyPaid) {
          booking.status = 'Confirmed';
        }

        // Record platform commission retained from this in-site booking payment
        if (booking.organizerId && payment.commissionUsd > 0) {
          const org = (db.organizers ?? []).find((o) => o.id === booking.organizerId);
          if (org) {
            const commEntry: OrganizerCommissionPayment = {
              id: `comm_pay_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
              amountUsd: payment.commissionUsd,
              method: `In-Site (${formatPaymentMethodLabel(payment.method)})`,
              reference: payment.receiptNumber,
              note: `Auto-retained on booking ${booking.reference}`,
              recordedAt: now,
              recordedByEmail: verifiedByEmail || payment.payerEmail,
            };
            org.commissionPayments = [
              commEntry,
              ...(Array.isArray(org.commissionPayments) ? org.commissionPayments : []),
            ];
            org.commissionCollectedUsd =
              Math.round(((org.commissionCollectedUsd ?? 0) + payment.commissionUsd) * 100) / 100;
            updatedOrg = sanitizeOrganizer(org);
          }
        }

        // Auto-issue verified QR Ticket pass on full payment if enabled & no active ticket exists
        if (isFullyPaid && db.paymentSettings?.autoIssueTicketOnFullPayment !== false) {
          const existingTicket = db.tickets.find(
            (t) =>
              (t.bookingId === booking.id ||
                (t.bookingReference && t.bookingReference === booking.reference)) &&
              t.status !== 'revoked'
          );
          if (existingTicket) {
            existingTicket.paymentStatus = 'Paid';
            existingTicket.status = 'approved';
            existingTicket.balanceAmount = 0;
            issuedTicket = existingTicket;
          } else {
            const existingCodes = new Set(db.tickets.map((t) => t.ticketCode));
            let ticketCode = generateTicketCode();
            while (existingCodes.has(ticketCode)) {
              ticketCode = generateTicketCode();
            }
            const org = booking.organizerId
              ? (db.organizers ?? []).find((o) => o.id === booking.organizerId)
              : undefined;
            const totalInCurr = convertUsdAmountToCurrency(
              booking.totalUsd,
              payment.currency,
              db.pricingConfig.currencyRates
            );
            const ticket: SafariTicket = {
              id: `tkt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
              ticketCode,
              qrToken: generateTicketQrToken(),
              bookingId: booking.id,
              bookingReference: booking.reference,
              packageId: booking.packageId,
              packageTitle: booking.packageTitle,
              packageType: booking.packageType,
              country: booking.country,
              departureDate: booking.departureDate,
              holderName: booking.travelerName,
              holderEmail: booking.travelerEmail,
              holderPhone: booking.travelerPhone,
              holderWhatsapp: booking.travelerWhatsapp,
              guestsCount: Math.max(1, booking.guests || 1),
              paymentStatus: 'Paid',
              paymentCurrency: payment.currency,
              totalAmount: totalInCurr,
              amountPaid: totalInCurr,
              balanceAmount: 0,
              ticketTier: 'Regular',
              status: 'approved',
              notes: `Issued automatically on in-site payment (${payment.receiptNumber})`,
              ...(org
                ? {
                    organizerId: org.id,
                    organizerName: org.businessName,
                    organizerEmail: org.email,
                    organizerPhone: org.phone,
                    organizerInitials: getOrganizerInitials(org.businessName, org.initials),
                    organizerLogoUrl:
                      org.logoUrl || org.dashboardDesign?.logoUrl || org.avatarUrl || '',
                  }
                : booking.organizerName
                ? { organizerName: booking.organizerName }
                : {}),
              createdAt: now,
              scanHistory: [],
            };
            db.tickets.unshift(ticket);
            issuedTicket = ticket;
          }
        }

        updatedBooking = booking;
      }
    } else if (payment.kind === 'commission' && payment.organizerId) {
      const org = (db.organizers ?? []).find((o) => o.id === payment.organizerId);
      if (org) {
        const commEntry: OrganizerCommissionPayment = {
          id: `comm_pay_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
          amountUsd: payment.amountUsd,
          method: `In-Site (${formatPaymentMethodLabel(payment.method)})`,
          reference: payment.receiptNumber,
          note: payment.note || 'Paid by Trip Organiser inside SIK Safaris',
          recordedAt: now,
          recordedByEmail: payment.payerEmail,
        };
        org.commissionPayments = [
          commEntry,
          ...(Array.isArray(org.commissionPayments) ? org.commissionPayments : []),
        ];
        org.commissionCollectedUsd =
          Math.round(((org.commissionCollectedUsd ?? 0) + payment.amountUsd) * 100) / 100;
        org.updatedAt = now;
        updatedOrg = sanitizeOrganizer(org);
      }
    }

    const notif: ContactInquiry = {
      id: `inq_pay_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      name: payment.payerName,
      email: payment.payerEmail,
      ...(payment.payerPhone ? { phone: payment.payerPhone } : {}),
      inquiryType: payment.kind === 'booking' ? 'New Booking' : 'Trip Inquiry',
      destination:
        payment.kind === 'booking'
          ? `Payment ${payment.receiptNumber} · ${payment.packageTitle || payment.bookingReference || 'Booking'}`
          : `Commission Paid ${payment.receiptNumber} · ${payment.organizerName || 'Organiser'}`,
      travelMonth: now.slice(0, 7),
      groupSize: 1,
      message: `${payment.payerName} paid ${formatTicketMoney(payment.amountPaid, payment.currency)} (~$${payment.amountUsd.toFixed(
        2
      )}) in-site via ${formatPaymentMethodLabel(payment.method)}${
        payment.cardLast4 ? ` (•••• ${payment.cardLast4})` : ''
      }. Receipt: ${payment.receiptNumber}${
        payment.commissionUsd > 0 ? ` · SIK Commission: $${payment.commissionUsd.toFixed(2)}` : ''
      }.`,
      ...(payment.organizerId ? { organizerId: payment.organizerId } : {}),
      submittedAt: now,
      read: false,
    };
    db.inquiries.unshift(notif);

    return { booking: updatedBooking, ticket: issuedTicket, organizer: updatedOrg };
  }

  // Public payment config & receiving instructions
  router.get('/payments/config', async (_req, res) => {
    const db = await readDb();
    res.json({ paymentSettings: sanitizePublicPaymentSettings(db.paymentSettings) });
  });

  // Owner updates receiving accounts & checkout rules
  router.put('/owner/payment-settings', requireOwner, async (req, res) => {
    const body = (req.body ?? {}) as Partial<OwnerPaymentSettings>;
    const updated = await updateDb((db) => {
      const prev = sanitizePublicPaymentSettings(db.paymentSettings);
      const nextMethods = Array.isArray(body.enabledMethods)
        ? body.enabledMethods.filter((m): m is PaymentMethod =>
            (VALID_PAYMENT_METHODS as readonly string[]).includes(m)
          )
        : prev.enabledMethods;

      db.paymentSettings = {
        mtnMomoName:
          typeof body.mtnMomoName === 'string' && body.mtnMomoName.trim()
            ? body.mtnMomoName.trim().slice(0, 80)
            : prev.mtnMomoName,
        mtnMomoNumber:
          typeof body.mtnMomoNumber === 'string' && body.mtnMomoNumber.trim()
            ? body.mtnMomoNumber.trim().slice(0, 30)
            : prev.mtnMomoNumber,
        mtnMerchantCode:
          typeof body.mtnMerchantCode === 'string'
            ? body.mtnMerchantCode.trim().slice(0, 40)
            : prev.mtnMerchantCode,
        airtelMoneyName:
          typeof body.airtelMoneyName === 'string' && body.airtelMoneyName.trim()
            ? body.airtelMoneyName.trim().slice(0, 80)
            : prev.airtelMoneyName,
        airtelMoneyNumber:
          typeof body.airtelMoneyNumber === 'string' && body.airtelMoneyNumber.trim()
            ? body.airtelMoneyNumber.trim().slice(0, 30)
            : prev.airtelMoneyNumber,
        airtelMerchantCode:
          typeof body.airtelMerchantCode === 'string'
            ? body.airtelMerchantCode.trim().slice(0, 40)
            : prev.airtelMerchantCode,
        bankName:
          typeof body.bankName === 'string' && body.bankName.trim()
            ? body.bankName.trim().slice(0, 80)
            : prev.bankName,
        bankAccountName:
          typeof body.bankAccountName === 'string' && body.bankAccountName.trim()
            ? body.bankAccountName.trim().slice(0, 80)
            : prev.bankAccountName,
        bankAccountNumber:
          typeof body.bankAccountNumber === 'string'
            ? body.bankAccountNumber.trim().slice(0, 50)
            : prev.bankAccountNumber,
        bankSwiftCode:
          typeof body.bankSwiftCode === 'string'
            ? body.bankSwiftCode.trim().toUpperCase().slice(0, 20)
            : prev.bankSwiftCode,
        allowDepositPercent:
          body.allowDepositPercent !== undefined
            ? Math.min(100, Math.max(10, Math.round(Number(body.allowDepositPercent) || 30)))
            : prev.allowDepositPercent,
        confirmBeforeApproving:
          typeof body.confirmBeforeApproving === 'boolean'
            ? body.confirmBeforeApproving
            : typeof body.autoConfirmOnFullPayment === 'boolean'
            ? !body.autoConfirmOnFullPayment
            : prev.confirmBeforeApproving !== false,
        autoConfirmOnFullPayment:
          typeof body.confirmBeforeApproving === 'boolean'
            ? !body.confirmBeforeApproving
            : typeof body.autoConfirmOnFullPayment === 'boolean'
            ? body.autoConfirmOnFullPayment
            : prev.autoConfirmOnFullPayment,
        autoIssueTicketOnFullPayment:
          typeof body.autoIssueTicketOnFullPayment === 'boolean'
            ? body.autoIssueTicketOnFullPayment
            : prev.autoIssueTicketOnFullPayment,
        enabledMethods:
          nextMethods.length > 0 ? nextMethods : ['mtn_momo', 'airtel_money', 'card', 'bank_transfer'],
      };
      return sanitizePublicPaymentSettings(db.paymentSettings);
    });
    res.json({ paymentSettings: updated });
  });

  // Scoped payment ledger
  router.get('/payments', requireActiveAuth, async (req: AuthenticatedRequest, res) => {
    const db = await readDb();
    const user = req.user!;
    const allPayments = Array.isArray(db.payments) ? db.payments : [];
    if (user.role === 'owner') {
      res.json({ payments: allPayments });
      return;
    }
    if (user.role === 'organizer') {
      const org = (db.organizers ?? []).find((o) => o.email.toLowerCase() === user.email);
      res.json({
        payments: allPayments.filter(
          (p) =>
            (org && p.organizerId === org.id) ||
            p.payerEmail.trim().toLowerCase() === user.email
        ),
      });
      return;
    }
    res.json({
      payments: allPayments.filter((p) => p.payerEmail.trim().toLowerCase() === user.email),
    });
  });

  // Process an in-site payment (MTN MoMo, Airtel Money, Card, Bank Transfer)
  router.post('/payments/checkout', optionalAuth, async (req: AuthenticatedRequest, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const kind = body.kind === 'commission' ? 'commission' : 'booking';
    const methodRaw = typeof body.method === 'string' ? body.method : '';
    const method: PaymentMethod | null =
      methodRaw === 'mtn_momo' ||
      methodRaw === 'airtel_money' ||
      methodRaw === 'card' ||
      methodRaw === 'bank_transfer'
        ? methodRaw
        : null;

    if (!method) {
      res.status(400).json({ error: 'Please select a valid in-site payment method.' });
      return;
    }

    const currency = resolvePaymentCurrency(body.currency);
    const payMode = body.payMode === 'deposit' ? 'deposit' : 'full';
    const checkoutToken = typeof body.checkoutToken === 'string' ? body.checkoutToken : undefined;
    const payerPhone = typeof body.payerPhone === 'string' ? body.payerPhone.trim().slice(0, 30) : '';
    const manualRef = typeof body.providerRef === 'string' ? body.providerRef.trim().slice(0, 60) : '';
    const note = typeof body.note === 'string' ? body.note.trim().slice(0, 240) : '';

    // Card checks (NEVER persist raw PAN or CVV)
    let cardBrand: string | undefined;
    let cardLast4: string | undefined;
    if (method === 'card') {
      const rawCardNumber = typeof body.cardNumber === 'string' ? body.cardNumber.replace(/\D/g, '') : '';
      const cardExpiry = typeof body.cardExpiry === 'string' ? body.cardExpiry.trim() : '';
      const cardCvv = typeof body.cardCvv === 'string' ? body.cardCvv.replace(/\D/g, '') : '';
      const cardHolder = typeof body.cardHolder === 'string' ? body.cardHolder.trim() : '';

      if (!cardHolder) {
        res.status(400).json({ error: 'Please enter the cardholder name.' });
        return;
      }
      if (!passesLuhnCheck(rawCardNumber)) {
        res.status(400).json({ error: 'Please enter a valid Visa or Mastercard number.' });
        return;
      }
      if (!isFutureExpiry(cardExpiry)) {
        res.status(400).json({ error: 'Please enter a valid future expiry date (MM/YY).' });
        return;
      }
      if (cardCvv.length < 3 || cardCvv.length > 4) {
        res.status(400).json({ error: 'Please enter a valid 3 or 4 digit security code (CVV).' });
        return;
      }
      cardBrand = detectCardBrand(rawCardNumber);
      cardLast4 = rawCardNumber.slice(-4);
    }

    if ((method === 'mtn_momo' || method === 'airtel_money') && payerPhone.replace(/\D/g, '').length < 9) {
      res.status(400).json({
        error: `Please enter a valid ${
          method === 'mtn_momo' ? 'MTN Mobile Money' : 'Airtel Money'
        } phone number.`,
      });
      return;
    }

    if (method === 'bank_transfer' && manualRef.length < 4) {
      res.status(400).json({
        error: 'Please enter your bank transfer reference number so the Owner can verify it.',
      });
      return;
    }

    const caller = req.user;

    const result = await updateDb((db) => {
      const settings = sanitizePublicPaymentSettings(db.paymentSettings);
      const rates = db.pricingConfig.currencyRates;

      if (kind === 'booking') {
        const bookingId = typeof body.bookingId === 'string' ? body.bookingId.trim() : '';
        const booking = db.bookings.find((b) => b.id === bookingId);
        if (!booking) {
          return { status: 404 as const, error: 'Booking not found.' };
        }
        if (booking.status === 'Cancelled') {
          return { status: 400 as const, error: 'Cannot pay for a cancelled booking.' };
        }

        // Verify authorization: booking's traveler signed in, OR valid booking checkoutToken
        // (Owner tracks, confirms, approves, or declines client payments in Owner Desk)
        const tokenPayload = verifyCheckoutToken(checkoutToken);
        const tokenMatches = Boolean(
          tokenPayload &&
            tokenPayload.bookingId === booking.id &&
            tokenPayload.email === booking.travelerEmail.trim().toLowerCase()
        );
        const callerAuthorized = Boolean(
          caller &&
            caller.email.trim().toLowerCase() === booking.travelerEmail.trim().toLowerCase()
        );

        if (!callerAuthorized && !tokenMatches) {
          return {
            status: 403 as const,
            error:
              caller?.role === 'owner'
                ? 'Payments must be submitted from the client account. Use Payments to confirm, approve, or decline submitted client payments.'
                : 'Please sign in as the booking client to complete payment.',
          };
        }

        const alreadyPaidUsd = Number(booking.amountPaidUsd ?? 0);
        const remainingUsd = Math.max(0, Math.round((booking.totalUsd - alreadyPaidUsd) * 100) / 100);
        if (remainingUsd <= 0 && booking.totalUsd > 0) {
          return { status: 400 as const, error: 'This booking is already paid in full.' };
        }

        const depositPct = settings.allowDepositPercent || 30;
        const chargeUsd =
          alreadyPaidUsd === 0 && payMode === 'deposit' && booking.totalUsd > 0
            ? Math.max(1, Math.round(((booking.totalUsd * depositPct) / 100) * 100) / 100)
            : Math.max(0, remainingUsd);

        const amountPaid = convertUsdAmountToCurrency(chargeUsd, currency, rates);

        const org = booking.organizerId
          ? (db.organizers ?? []).find((o) => o.id === booking.organizerId)
          : undefined;
        const commRate = org ? Math.min(100, Math.max(0, org.commissionRatePct || 0)) : 0;
        const commissionUsd = org ? Math.round(((chargeUsd * commRate) / 100) * 100) / 100 : chargeUsd;
        const organizerNetUsd = org ? Math.max(0, Math.round((chargeUsd - commissionUsd) * 100) / 100) : 0;

        const receiptNumber = generatePaymentReceiptNo();
        const now = new Date().toISOString();
        const providerRef =
          manualRef ||
          `${method.toUpperCase()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
        const requiresOwnerConfirmation =
          settings.autoConfirmOnFullPayment !== true || method === 'bank_transfer';

        const payment: SitePayment = {
          id: `pay_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          receiptNumber,
          kind: 'booking',
          bookingId: booking.id,
          bookingReference: booking.reference,
          packageTitle: booking.packageTitle,
          ...(org
            ? { organizerId: org.id, organizerName: org.businessName }
            : booking.organizerName
            ? { organizerName: booking.organizerName }
            : {}),
          payerName: booking.travelerName,
          payerEmail: booking.travelerEmail,
          ...(payerPhone || booking.travelerPhone ? { payerPhone: payerPhone || booking.travelerPhone } : {}),
          method,
          currency,
          amountPaid,
          amountUsd: chargeUsd,
          commissionUsd,
          organizerNetUsd,
          status: requiresOwnerConfirmation ? 'pending_verification' : 'completed',
          providerRef,
          ...(cardBrand ? { cardBrand } : {}),
          ...(cardLast4 ? { cardLast4 } : {}),
          gatewayMode: 'merchant_direct',
          note: note || (payMode === 'deposit' ? `${depositPct}% Trip Deposit` : 'Full Trip Payment'),
          createdAt: now,
        };

        db.payments = [payment, ...(Array.isArray(db.payments) ? db.payments : [])];

        if (payment.status === 'pending_verification') {
          booking.paymentStatus = 'Pending Verification';
          booking.lastPaymentMethod = method;
          booking.lastPaymentReceipt = payment.receiptNumber;
          db.inquiries.unshift({
            id: `inq_pay_verify_${Date.now().toString(36)}`,
            name: booking.travelerName,
            email: booking.travelerEmail,
            phone: payerPhone || booking.travelerPhone,
            inquiryType: 'New Booking',
            destination: `Confirm Payment ${payment.receiptNumber} · ${booking.reference}`,
            travelMonth: now.slice(0, 7),
            groupSize: booking.guests,
            message: `${booking.travelerName} (${payerPhone || booking.travelerPhone || booking.travelerEmail}) submitted ${formatPaymentMethodLabel(
              method
            )}${cardLast4 ? ` (•••• ${cardLast4})` : ''} payment of ${formatTicketMoney(
              amountPaid,
              currency
            )} (~$${chargeUsd.toFixed(2)}) with Ref "${providerRef}" for ${booking.packageTitle}. Track & confirm in Payments before approving.`,
            ...(org ? { organizerId: org.id } : {}),
            submittedAt: now,
            read: false,
          });
          return {
            status: 201 as const,
            payment,
            booking,
          };
        }

        const settled = applyCompletedPaymentSettlement(
          db,
          payment,
          caller?.email || booking.travelerEmail
        );
        return {
          status: 201 as const,
          payment,
          booking: settled.booking,
          ticket: settled.ticket,
          organizer: settled.organizer,
        };
      }

      // Commission settlement paid inside the site by an Organiser (or Owner on their behalf)
      if (!caller || (caller.role !== 'organizer' && caller.role !== 'owner')) {
        return {
          status: 403 as const,
          error: 'Only approved Trip Organisers or the Owner can settle platform commissions.',
        };
      }

      const organizerId = typeof body.organizerId === 'string' ? body.organizerId.trim() : '';
      const org =
        caller.role === 'organizer'
          ? (db.organizers ?? []).find((o) => o.email.toLowerCase() === caller.email.toLowerCase())
          : (db.organizers ?? []).find((o) => o.id === organizerId);

      if (!org) {
        return { status: 404 as const, error: 'Trip Organiser account not found.' };
      }

      const rawUsd = Number(body.amountUsd);
      if (!Number.isFinite(rawUsd) || rawUsd <= 0) {
        return { status: 400 as const, error: 'Commission payment amount must be greater than zero.' };
      }
      const amountUsd = Math.round(rawUsd * 100) / 100;
      const amountPaid = convertUsdAmountToCurrency(amountUsd, currency, rates);

      const receiptNumber = generatePaymentReceiptNo();
      const now = new Date().toISOString();
      const providerRef =
        manualRef ||
        `${method.toUpperCase()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      const requiresOwnerConfirmation =
        settings.autoConfirmOnFullPayment !== true || method === 'bank_transfer';

      const payment: SitePayment = {
        id: `pay_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        receiptNumber,
        kind: 'commission',
        organizerId: org.id,
        organizerName: org.businessName,
        payerName: org.businessName,
        payerEmail: org.email,
        payerPhone: payerPhone || org.phone,
        method,
        currency,
        amountPaid,
        amountUsd,
        commissionUsd: amountUsd,
        organizerNetUsd: 0,
        status: requiresOwnerConfirmation ? 'pending_verification' : 'completed',
        providerRef,
        ...(cardBrand ? { cardBrand } : {}),
        ...(cardLast4 ? { cardLast4 } : {}),
        gatewayMode: 'merchant_direct',
        note: note || `Platform commission settlement (${org.commissionRatePct}%)`,
        createdAt: now,
      };

      db.payments = [payment, ...(Array.isArray(db.payments) ? db.payments : [])];

      if (payment.status === 'pending_verification') {
        db.inquiries.unshift({
          id: `inq_comm_verify_${Date.now().toString(36)}`,
          name: org.businessName,
          email: org.email,
          phone: payerPhone || org.phone,
          inquiryType: 'Trip Inquiry',
          destination: `Confirm Commission ${payment.receiptNumber} · ${org.businessName}`,
          travelMonth: now.slice(0, 7),
          groupSize: 1,
          message: `${org.businessName} submitted ${formatPaymentMethodLabel(
            method
          )} commission payment of ${formatTicketMoney(amountPaid, currency)} (~$${amountUsd.toFixed(
            2
          )}) with Ref "${providerRef}". Track & confirm in Payments before approving.`,
          organizerId: org.id,
          submittedAt: now,
          read: false,
        });
        return {
          status: 201 as const,
          payment,
          organizer: sanitizeOrganizer(org),
        };
      }

      const settled = applyCompletedPaymentSettlement(db, payment, caller.email);
      return {
        status: 201 as const,
        payment,
        organizer: settled.organizer,
      };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(201).json(result);
  });

  // Live Gateway Initiation (Flutterwave or Stripe when server keys are configured)
  router.post('/payments/gateway/initiate', optionalAuth, async (req: AuthenticatedRequest, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const gateway = body.gateway === 'stripe' ? 'stripe' : body.gateway === 'flutterwave' ? 'flutterwave' : null;
    if (!gateway) {
      res.status(400).json({ error: 'Unsupported gateway requested.' });
      return;
    }

    const flwKey = process.env.FLW_SECRET_KEY?.trim() || '';
    const stripeKey = process.env.STRIPE_SECRET_KEY?.trim() || '';
    if (gateway === 'flutterwave' && !flwKey) {
      res.status(400).json({
        error: 'Flutterwave live key (FLW_SECRET_KEY) is not configured yet. Use MTN MoMo, Airtel Money, or Card directly on this screen.',
      });
      return;
    }
    if (gateway === 'stripe' && !stripeKey) {
      res.status(400).json({
        error: 'Stripe live key (STRIPE_SECRET_KEY) is not configured yet. Use Card or Mobile Money directly on this screen.',
      });
      return;
    }

    const kind = body.kind === 'commission' ? 'commission' : 'booking';
    const currency = resolvePaymentCurrency(body.currency);
    const payMode = body.payMode === 'deposit' ? 'deposit' : 'full';
    const checkoutToken = typeof body.checkoutToken === 'string' ? body.checkoutToken : undefined;
    const caller = req.user;

    const appOrigin =
      process.env.APP_URL?.trim()?.replace(/\/$/, '') ||
      `${req.protocol}://${req.get('host') || 'localhost:3000'}`;

    const prep = await updateDb((db) => {
      const settings = sanitizePublicPaymentSettings(db.paymentSettings);
      const rates = db.pricingConfig.currencyRates;

      if (kind === 'booking') {
        const bookingId = typeof body.bookingId === 'string' ? body.bookingId.trim() : '';
        const booking = db.bookings.find((b) => b.id === bookingId);
        if (!booking) return { status: 404 as const, error: 'Booking not found.' };

        const tokenPayload = verifyCheckoutToken(checkoutToken);
        const tokenMatches = Boolean(
          tokenPayload &&
            tokenPayload.bookingId === booking.id &&
            tokenPayload.email === booking.travelerEmail.trim().toLowerCase()
        );
        const callerAuthorized = Boolean(
          caller &&
            caller.email.trim().toLowerCase() === booking.travelerEmail.trim().toLowerCase()
        );
        if (!callerAuthorized && !tokenMatches) {
          return {
            status: 403 as const,
            error:
              caller?.role === 'owner'
                ? 'Clients submit payments from their client account. Owner reviews and approves inside Payments.'
                : 'Please sign in to initiate gateway checkout.',
          };
        }

        const alreadyPaidUsd = Number(booking.amountPaidUsd ?? 0);
        const remainingUsd = Math.max(0, Math.round((booking.totalUsd - alreadyPaidUsd) * 100) / 100);
        const depositPct = settings.allowDepositPercent || 30;
        const chargeUsd =
          alreadyPaidUsd === 0 && payMode === 'deposit' && booking.totalUsd > 0
            ? Math.max(1, Math.round(((booking.totalUsd * depositPct) / 100) * 100) / 100)
            : Math.max(1, remainingUsd);
        const amountPaid = convertUsdAmountToCurrency(chargeUsd, currency, rates);

        const org = booking.organizerId
          ? (db.organizers ?? []).find((o) => o.id === booking.organizerId)
          : undefined;
        const commRate = org ? Math.min(100, Math.max(0, org.commissionRatePct || 0)) : 0;
        const commissionUsd = org ? Math.round(((chargeUsd * commRate) / 100) * 100) / 100 : chargeUsd;
        const organizerNetUsd = org ? Math.max(0, Math.round((chargeUsd - commissionUsd) * 100) / 100) : 0;

        const now = new Date().toISOString();
        const payment: SitePayment = {
          id: `pay_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          receiptNumber: generatePaymentReceiptNo(),
          kind: 'booking',
          bookingId: booking.id,
          bookingReference: booking.reference,
          packageTitle: booking.packageTitle,
          ...(org ? { organizerId: org.id, organizerName: org.businessName } : {}),
          payerName: booking.travelerName,
          payerEmail: booking.travelerEmail,
          payerPhone: booking.travelerPhone,
          method: gateway,
          currency,
          amountPaid,
          amountUsd: chargeUsd,
          commissionUsd,
          organizerNetUsd,
          status: 'pending_verification',
          providerRef: `${gateway.toUpperCase()}-${crypto.randomBytes(6).toString('hex').toUpperCase()}`,
          gatewayMode: gateway === 'flutterwave' ? 'live_flutterwave' : 'live_stripe',
          note: `${gateway === 'flutterwave' ? 'Flutterwave' : 'Stripe'} Checkout`,
          createdAt: now,
        };
        db.payments = [payment, ...(Array.isArray(db.payments) ? db.payments : [])];
        return { status: 201 as const, payment };
      }

      if (!caller || (caller.role !== 'organizer' && caller.role !== 'owner')) {
        return { status: 403 as const, error: 'Organiser or Owner authorization required.' };
      }
      const org =
        caller.role === 'organizer'
          ? (db.organizers ?? []).find((o) => o.email.toLowerCase() === caller.email.toLowerCase())
          : (db.organizers ?? []).find((o) => o.id === String(body.organizerId || ''));
      if (!org) return { status: 404 as const, error: 'Trip Organiser not found.' };

      const chargeUsd = Math.max(1, Math.round((Number(body.amountUsd) || 0) * 100) / 100);
      const amountPaid = convertUsdAmountToCurrency(chargeUsd, currency, rates);
      const now = new Date().toISOString();
      const payment: SitePayment = {
        id: `pay_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        receiptNumber: generatePaymentReceiptNo(),
        kind: 'commission',
        organizerId: org.id,
        organizerName: org.businessName,
        payerName: org.businessName,
        payerEmail: org.email,
        payerPhone: org.phone,
        method: gateway,
        currency,
        amountPaid,
        amountUsd: chargeUsd,
        commissionUsd: chargeUsd,
        organizerNetUsd: 0,
        status: 'pending_verification',
        providerRef: `${gateway.toUpperCase()}-${crypto.randomBytes(6).toString('hex').toUpperCase()}`,
        gatewayMode: gateway === 'flutterwave' ? 'live_flutterwave' : 'live_stripe',
        note: `Platform commission settlement (${org.commissionRatePct}%)`,
        createdAt: now,
      };
      db.payments = [payment, ...(Array.isArray(db.payments) ? db.payments : [])];
      return { status: 201 as const, payment };
    });

    if ('error' in prep) {
      res.status(prep.status).json({ error: prep.error });
      return;
    }

    const { payment } = prep;
    try {
      if (gateway === 'flutterwave') {
        const flwRes = await fetch('https://api.flutterwave.com/v3/payments', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${flwKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            tx_ref: payment.providerRef,
            amount: payment.amountPaid,
            currency: payment.currency,
            redirect_url: `${appOrigin}/?flw_payment_id=${encodeURIComponent(payment.id)}`,
            customer: {
              email: payment.payerEmail,
              name: payment.payerName,
              phonenumber: payment.payerPhone || undefined,
            },
            customizations: {
              title: 'SIK Safaris Checkout',
              description: payment.packageTitle || payment.note || 'Trip Payment',
            },
          }),
        });
        const flwJson = (await flwRes.json()) as {
          status?: string;
          message?: string;
          data?: { link?: string };
        };
        if (!flwRes.ok || flwJson.status !== 'success' || !flwJson.data?.link) {
          res.status(502).json({ error: flwJson.message || 'Could not start Flutterwave checkout.' });
          return;
        }
        res.status(201).json({ payment, redirectUrl: flwJson.data.link });
        return;
      }

      // Stripe Checkout Session (zero-decimal currencies check)
      const zeroDecimal = payment.currency === 'UGX' || payment.currency === 'RWF';
      const unitAmount = zeroDecimal
        ? Math.round(payment.amountPaid)
        : Math.round(payment.amountPaid * 100);
      const params = new URLSearchParams();
      params.set('mode', 'payment');
      params.set(
        'success_url',
        `${appOrigin}/?stripe_session_id={CHECKOUT_SESSION_ID}&pay_id=${encodeURIComponent(payment.id)}`
      );
      params.set('cancel_url', `${appOrigin}/`);
      params.set('customer_email', payment.payerEmail);
      params.set('metadata[paymentId]', payment.id);
      params.set('line_items[0][price_data][currency]', payment.currency.toLowerCase());
      params.set('line_items[0][price_data][unit_amount]', String(unitAmount));
      params.set(
        'line_items[0][price_data][product_data][name]',
        payment.packageTitle || payment.note || 'SIK Safaris Booking'
      );
      params.set('line_items[0][quantity]', '1');

      const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${stripeKey}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      });
      const stripeJson = (await stripeRes.json()) as {
        id?: string;
        url?: string;
        error?: { message?: string };
      };
      if (!stripeRes.ok || !stripeJson.url) {
        res.status(502).json({ error: stripeJson.error?.message || 'Could not create Stripe session.' });
        return;
      }
      res.status(201).json({ payment, redirectUrl: stripeJson.url });
    } catch {
      res.status(502).json({ error: 'Payment gateway could not be reached right now.' });
    }
  });

  // Server-side verification when returning from Flutterwave or Stripe
  router.post('/payments/gateway/verify', optionalAuth, async (req: AuthenticatedRequest, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const gateway = body.gateway === 'stripe' ? 'stripe' : body.gateway === 'flutterwave' ? 'flutterwave' : null;
    const paymentId = typeof body.paymentId === 'string' ? body.paymentId.trim() : '';
    const transactionId = typeof body.transactionId === 'string' ? body.transactionId.trim() : '';
    const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';

    if (!gateway || !paymentId) {
      res.status(400).json({ error: 'Missing gateway verification parameters.' });
      return;
    }

    const dbSnap = await readDb();
    const existingPayment = (dbSnap.payments ?? []).find((p) => p.id === paymentId);
    if (!existingPayment) {
      res.status(404).json({ error: 'Payment record not found.' });
      return;
    }
    if (existingPayment.status === 'completed') {
      res.json({ payment: existingPayment, alreadyVerified: true });
      return;
    }

    if (gateway === 'flutterwave') {
      const flwKey = process.env.FLW_SECRET_KEY?.trim() || '';
      if (!flwKey || !transactionId) {
        res.status(400).json({ error: 'Flutterwave verification credentials or transaction ID missing.' });
        return;
      }
      const verifyRes = await fetch(
        `https://api.flutterwave.com/v3/transactions/${encodeURIComponent(transactionId)}/verify`,
        { headers: { Authorization: `Bearer ${flwKey}` } }
      );
      const verifyJson = (await verifyRes.json()) as {
        status?: string;
        data?: { status?: string; tx_ref?: string; amount?: number; currency?: string };
      };
      if (
        !verifyRes.ok ||
        verifyJson.status !== 'success' ||
        verifyJson.data?.status !== 'successful' ||
        verifyJson.data?.tx_ref !== existingPayment.providerRef ||
        Number(verifyJson.data?.amount ?? 0) < existingPayment.amountPaid ||
        verifyJson.data?.currency !== existingPayment.currency
      ) {
        res.status(400).json({ error: 'Flutterwave transaction could not be verified as paid.' });
        return;
      }
    } else {
      const stripeKey = process.env.STRIPE_SECRET_KEY?.trim() || '';
      if (!stripeKey || !sessionId) {
        res.status(400).json({ error: 'Stripe verification credentials or session ID missing.' });
        return;
      }
      const verifyRes = await fetch(
        `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
        { headers: { Authorization: `Bearer ${stripeKey}` } }
      );
      const verifyJson = (await verifyRes.json()) as {
        payment_status?: string;
        metadata?: { paymentId?: string };
      };
      if (
        !verifyRes.ok ||
        verifyJson.payment_status !== 'paid' ||
        verifyJson.metadata?.paymentId !== existingPayment.id
      ) {
        res.status(400).json({ error: 'Stripe payment session is not marked as paid.' });
        return;
      }
    }

    const settled = await updateDb((db) => {
      const payment = (db.payments ?? []).find((p) => p.id === paymentId);
      if (!payment) return null;
      const settings = sanitizePublicPaymentSettings(db.paymentSettings);
      if (settings.autoConfirmOnFullPayment !== true) {
        payment.note = `${gateway === 'flutterwave' ? 'Flutterwave' : 'Stripe'} verified — awaiting Owner confirmation`;
        if (payment.bookingId) {
          const booking = db.bookings.find((b) => b.id === payment.bookingId);
          if (booking) {
            booking.paymentStatus = 'Pending Verification';
            booking.lastPaymentMethod = payment.method;
            booking.lastPaymentReceipt = payment.receiptNumber;
            return { payment, booking };
          }
        }
        return { payment };
      }
      const out = applyCompletedPaymentSettlement(db, payment, req.user?.email || payment.payerEmail);
      return { payment, ...out };
    });

    if (!settled) {
      res.status(404).json({ error: 'Payment record not found.' });
      return;
    }
    res.json(settled);
  });

  // Owner confirms/approves, declines, or refunds a tracked payment
  router.patch('/owner/payments/:id/status', requireOwner, async (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const statusRaw = body.status;
    const verificationNote =
      typeof body.verificationNote === 'string' ? body.verificationNote.trim().slice(0, 200) : '';
    const nextStatus: SitePaymentStatus | null =
      statusRaw === 'completed' || statusRaw === 'refunded' || statusRaw === 'failed'
        ? statusRaw
        : null;

    if (!nextStatus) {
      res.status(400).json({ error: 'Invalid payment status.' });
      return;
    }

    const result = await updateDb((db) => {
      const payment = (db.payments ?? []).find((p) => p.id === id);
      if (!payment) return { status: 404 as const, error: 'Payment not found.' };

      if (nextStatus === 'completed') {
        if (payment.status === 'completed') {
          return { status: 200 as const, payment };
        }
        if (verificationNote) {
          payment.note = verificationNote;
        }
        const out = applyCompletedPaymentSettlement(db, payment, req.user?.email);
        return { status: 200 as const, payment, ...out };
      }

      const now = new Date().toISOString();
      payment.status = nextStatus;
      payment.verifiedAt = now;
      if (req.user?.email) {
        payment.verifiedByEmail = req.user.email;
      }
      if (verificationNote) {
        payment.note = verificationNote;
      }

      if (payment.kind === 'booking' && payment.bookingId) {
        const booking = db.bookings.find((b) => b.id === payment.bookingId);
        if (booking) {
          if (nextStatus === 'refunded') {
            booking.amountPaidUsd = Math.max(
              0,
              Math.round(((booking.amountPaidUsd ?? 0) - payment.amountUsd) * 100) / 100
            );
          }
          const hasOtherPending = (db.payments ?? []).some(
            (p) =>
              p.id !== payment.id &&
              p.bookingId === booking.id &&
              p.status === 'pending_verification'
          );
          const paidUsd = Number(booking.amountPaidUsd ?? 0);
          booking.paymentStatus = hasOtherPending
            ? 'Pending Verification'
            : paidUsd <= 0
            ? 'Unpaid'
            : paidUsd >= booking.totalUsd - 0.01
            ? 'Paid'
            : 'Partial';
          if (paidUsd <= 0 && booking.status === 'Confirmed') {
            booking.status = 'Pending Payment';
          }
          return { status: 200 as const, payment, booking };
        }
      }
      return { status: 200 as const, payment };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  // ---------------------------------------------------------------------------
  // Primary Owner: Co-Owner Management & Bidirectional Firestore Cloud Sync
  // ---------------------------------------------------------------------------

  router.post('/owner/co-owners', requireOwner, async (req: AuthenticatedRequest, res) => {
    const actorEmail = (req.user?.email ?? '').trim().toLowerCase();
    if (actorEmail !== OWNER_EMAIL) {
      res.status(403).json({
        error: 'Only the Primary Owner can add or update Co-Owners.',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const cleanEmail =
      typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 160) : '';
    const cleanName =
      typeof body.name === 'string' ? body.name.trim().slice(0, 120) : '';
    const cleanPhone =
      typeof body.phone === 'string' ? body.phone.trim().slice(0, 40) : '';
    const cleanWhatsapp =
      typeof body.whatsapp === 'string' ? body.whatsapp.trim().slice(0, 40) : '';
    const tempPassword = typeof body.password === 'string' ? body.password : '';

    if (!isValidEmail(cleanEmail)) {
      res.status(400).json({ error: 'Please enter a valid Co-Owner email address.' });
      return;
    }
    if (cleanEmail === OWNER_EMAIL) {
      res.status(400).json({ error: 'Primary Owner email is already configured.' });
      return;
    }
    if (tempPassword && tempPassword.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }

    const result = await updateDb((db) => {
      const existingOrg = (db.organizers ?? []).find(
        (o) => o.email.toLowerCase() === cleanEmail
      );
      if (existingOrg) {
        return {
          status: 409 as const,
          error: `This email belongs to Trip Organiser "${existingOrg.businessName}". Use a different Co-Owner email.`,
        };
      }

      if (!Array.isArray(db.coOwnerEmails)) db.coOwnerEmails = [];
      if (!OWNER_EMAILS.includes(cleanEmail) && !db.coOwnerEmails.includes(cleanEmail)) {
        db.coOwnerEmails.push(cleanEmail);
      }
      setDynamicCoOwnerEmails(db.coOwnerEmails);

      const ownerAcc = getOrCreateOwnerAccount(db, cleanEmail);
      if (cleanName) ownerAcc.name = cleanName;
      if (cleanPhone) ownerAcc.phone = cleanPhone;
      if (cleanWhatsapp) ownerAcc.whatsapp = cleanWhatsapp;
      if (tempPassword) ownerAcc.passwordHash = hashPassword(tempPassword);
      ownerAcc.policiesAcceptedAt = ownerAcc.policiesAcceptedAt || new Date().toISOString();

      // If this user previously signed up as a regular client, keep their metadata and clean up client slot
      db.accounts = db.accounts.filter((a) => a.email.toLowerCase() !== cleanEmail);

      return {
        status: 200 as const,
        coOwners: buildCoOwnersList(db, actorEmail),
        addedEmail: cleanEmail,
      };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.status(201).json({
      coOwners: result.coOwners,
      addedEmail: result.addedEmail,
    });
  });

  router.patch('/owner/co-owners/:email', requireOwner, async (req: AuthenticatedRequest, res) => {
    const actorEmail = (req.user?.email ?? '').trim().toLowerCase();
    if (actorEmail !== OWNER_EMAIL) {
      res.status(403).json({
        error: 'Only the Primary Owner can edit Co-Owner details.',
      });
      return;
    }

    const targetEmail = decodeURIComponent(String(req.params.email || ''))
      .trim()
      .toLowerCase();
    if (!isValidEmail(targetEmail)) {
      res.status(400).json({ error: 'Invalid Co-Owner email address.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const hasName = typeof body.name === 'string';
    const cleanName = hasName ? String(body.name).trim().slice(0, 120) : undefined;
    const hasPhone = typeof body.phone === 'string';
    const cleanPhone = hasPhone ? String(body.phone).trim().slice(0, 40) : undefined;
    const hasWhatsapp = typeof body.whatsapp === 'string';
    const cleanWhatsapp = hasWhatsapp ? String(body.whatsapp).trim().slice(0, 40) : undefined;
    const tempPassword = typeof body.password === 'string' ? body.password : '';

    if (cleanName !== undefined && !cleanName) {
      res.status(400).json({ error: 'Co-Owner name cannot be empty.' });
      return;
    }
    if (tempPassword && tempPassword.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }
    if (targetEmail === OWNER_EMAIL && tempPassword) {
      res.status(400).json({
        error: 'Use Change Password in My Account to update the Primary Owner password.',
      });
      return;
    }

    const result = await updateDb((db) => {
      const allOwners = getAllOwnerEmails(db);
      if (!allOwners.includes(targetEmail)) {
        return { status: 404 as const, error: 'Co-Owner account not found.' };
      }

      const ownerAcc = getOrCreateOwnerAccount(db, targetEmail);
      if (cleanName !== undefined) ownerAcc.name = cleanName;
      if (cleanPhone !== undefined) ownerAcc.phone = cleanPhone;
      if (hasWhatsapp) ownerAcc.whatsapp = cleanWhatsapp || undefined;
      if (tempPassword) ownerAcc.passwordHash = hashPassword(tempPassword);

      if (targetEmail === OWNER_EMAIL) {
        if (cleanName !== undefined) db.ownerProfile.name = cleanName;
        if (cleanPhone !== undefined) db.ownerProfile.phone = cleanPhone;
        if (hasWhatsapp) db.ownerProfile.whatsapp = cleanWhatsapp || undefined;
      }

      return {
        status: 200 as const,
        coOwners: buildCoOwnersList(db, actorEmail),
        updatedEmail: targetEmail,
      };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.json({
      coOwners: result.coOwners,
      updatedEmail: result.updatedEmail,
    });
  });

  router.put('/owner/contact-info', requireOwner, async (req: AuthenticatedRequest, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const cleanOfficeTitle =
      typeof body.officeTitle === 'string' ? body.officeTitle.trim().slice(0, 120) : '';
    const cleanOfficeAddress =
      typeof body.officeAddress === 'string' ? body.officeAddress.trim().slice(0, 200) : '';
    const cleanEmail =
      typeof body.email === 'string' ? body.email.trim().slice(0, 160) : '';
    const cleanReplyNote =
      typeof body.replyNote === 'string' ? body.replyNote.trim().slice(0, 160) : '';
    const cleanHeading =
      typeof body.heading === 'string' ? body.heading.trim().slice(0, 140) : '';
    const cleanDescription =
      typeof body.description === 'string' ? body.description.trim().slice(0, 400) : '';
    const cleanCallNote =
      typeof body.callNote === 'string' ? body.callNote.trim().slice(0, 160) : '';

    const rawPhones = Array.isArray(body.callPhones)
      ? body.callPhones.map((v) => String(v || '').trim().slice(0, 40)).filter(Boolean)
      : [];
    const rawWhatsapp = Array.isArray(body.whatsappNumbers)
      ? body.whatsappNumbers.map((v) => String(v || '').trim().slice(0, 40)).filter(Boolean)
      : [];

    if (!cleanOfficeTitle || !cleanOfficeAddress) {
      res.status(400).json({ error: 'Office title and address are required.' });
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      res.status(400).json({ error: 'Please provide a valid desk email address.' });
      return;
    }
    if (rawPhones.length === 0) {
      res.status(400).json({ error: 'Provide at least one office call phone number.' });
      return;
    }

    const updated = await updateDb((db) => {
      db.contactDesk = {
        heading: cleanHeading || DEFAULT_CONTACT_DESK.heading,
        description: cleanDescription || DEFAULT_CONTACT_DESK.description,
        officeTitle: cleanOfficeTitle,
        officeAddress: cleanOfficeAddress,
        email: cleanEmail,
        replyNote: cleanReplyNote || DEFAULT_CONTACT_DESK.replyNote,
        callPhones: Array.from(new Set(rawPhones)).slice(0, 6),
        callNote: cleanCallNote || DEFAULT_CONTACT_DESK.callNote,
        whatsappNumbers: Array.from(new Set(rawWhatsapp)).slice(0, 6),
        updatedAt: new Date().toISOString(),
      };
      return db.contactDesk;
    });

    res.json({ contactDesk: updated });
  });

  router.delete('/owner/co-owners/:email', requireOwner, async (req: AuthenticatedRequest, res) => {
    const actorEmail = (req.user?.email ?? '').trim().toLowerCase();
    if (actorEmail !== OWNER_EMAIL) {
      res.status(403).json({
        error: 'Only the Primary Owner can remove Co-Owners.',
      });
      return;
    }

    const targetEmail = decodeURIComponent(String(req.params.email || ''))
      .trim()
      .toLowerCase();
    if (!targetEmail || OWNER_EMAILS.includes(targetEmail)) {
      res.status(400).json({
        error: 'Founding Owner accounts cannot be removed.',
      });
      return;
    }

    const result = await updateDb((db) => {
      db.coOwnerEmails = (db.coOwnerEmails ?? []).filter((e) => e.toLowerCase() !== targetEmail);
      if (db.ownerAccounts && targetEmail in db.ownerAccounts) {
        delete db.ownerAccounts[targetEmail];
      }
      setDynamicCoOwnerEmails(db.coOwnerEmails);
      return {
        coOwners: buildCoOwnersList(db, actorEmail),
      };
    });

    res.json(result);
  });

  router.post('/owner/sync-snapshot', requireOwner, async (req: AuthenticatedRequest, res) => {
    const viewerEmail = req.user?.email ?? OWNER_EMAIL;
    const cloud = (req.body ?? {}) as {
      accounts?: Array<Partial<StoredAccount> & { id: string; email: string }>;
      coOwners?: CoOwnerProfile[];
      organizers?: TripOrganizer[];
      incomingEvents?: IncomingEvent[];
      packages?: SafariPackage[];
      organizerOffers?: OrganizerTripOffer[];
      bookings?: TripBooking[];
      payments?: SitePayment[];
      tickets?: SafariTicket[];
      inquiries?: ContactInquiry[];
      chatMessages?: DirectChatMessage[];
      reviews?: TripReview[];
      partners?: BusinessPartner[];
      pricingConfig?: OwnerPricingConfig;
      paymentSettings?: OwnerPaymentSettings;
      contactDesk?: ContactDeskConfig;
      ticketDesign?: TicketDesignConfig;
      savedTicketDesigns?: SavedTicketDesign[];
      catalogMeta?: {
        deletedEventIds?: string[];
        deletedPackageIds?: string[];
        deletedOfferIds?: string[];
        deletedOrganizerIds?: string[];
        deletedClientIds?: string[];
        coOwnerEmails?: string[];
      };
    };

    const merged = await updateDb((db) => {
      const meta = ensureCatalogMeta(db);

      const cloudMeta = cloud.catalogMeta;
      if (cloudMeta) {
        for (const id of cloudMeta.deletedEventIds ?? []) recordDeletedId(meta.deletedEventIds, id);
        for (const id of cloudMeta.deletedPackageIds ?? []) recordDeletedId(meta.deletedPackageIds, id);
        for (const id of cloudMeta.deletedOfferIds ?? []) recordDeletedId(meta.deletedOfferIds, id);
        for (const id of cloudMeta.deletedOrganizerIds ?? []) recordDeletedId(meta.deletedOrganizerIds, id);
        for (const id of cloudMeta.deletedClientIds ?? []) recordDeletedId(meta.deletedClientIds, id);
        for (const rawEmail of cloudMeta.coOwnerEmails ?? []) {
          const clean = String(rawEmail || '').trim().toLowerCase();
          if (clean && !OWNER_EMAILS.includes(clean) && !db.coOwnerEmails.includes(clean)) {
            db.coOwnerEmails.push(clean);
          }
        }
      }

      // Merge Co-Owners from cloud
      for (const co of cloud.coOwners ?? []) {
        const cleanEmail = String(co.email || '').trim().toLowerCase();
        if (!cleanEmail || !isValidEmail(cleanEmail)) continue;
        if (!OWNER_EMAILS.includes(cleanEmail) && !db.coOwnerEmails.includes(cleanEmail)) {
          db.coOwnerEmails.push(cleanEmail);
        }
        const existingSnap = getOrCreateOwnerAccount(db, cleanEmail);
        if (co.name && (!existingSnap.name || existingSnap.name === defaultOwnerName(cleanEmail))) {
          existingSnap.name = co.name;
        }
        if (co.phone && (!existingSnap.phone || existingSnap.phone === OWNER_PHONE)) {
          existingSnap.phone = co.phone;
        }
        if (co.whatsapp && !existingSnap.whatsapp) existingSnap.whatsapp = co.whatsapp;
        if (co.avatarUrl && !existingSnap.avatarUrl) existingSnap.avatarUrl = co.avatarUrl;
        if (co.policiesAcceptedAt && !existingSnap.policiesAcceptedAt) {
          existingSnap.policiesAcceptedAt = co.policiesAcceptedAt;
        }
      }
      setDynamicCoOwnerEmails(db.coOwnerEmails);

      // Filter local collections with union deletions + purge legacy un-authored starter IDs
      const delEvents = new Set([...meta.deletedEventIds, ...STARTER_UNAUTHORED_EVENT_IDS]);
      const delPkgs = new Set(meta.deletedPackageIds);
      const delOffers = new Set([...meta.deletedOfferIds, ...STARTER_UNAUTHORED_OFFER_IDS]);
      const delOrgs = new Set(meta.deletedOrganizerIds);
      const delClients = new Set(meta.deletedClientIds);
      meta.deletedEventIds = Array.from(delEvents);
      meta.deletedOfferIds = Array.from(delOffers);

      db.incomingEvents = db.incomingEvents.filter((e) => !delEvents.has(e.id));
      db.packages = db.packages.filter((p) => !delPkgs.has(p.id));
      db.organizerOffers = (db.organizerOffers ?? []).filter((o) => !delOffers.has(o.id));
      db.organizers = (db.organizers ?? []).filter((o) => !delOrgs.has(o.id));
      db.accounts = db.accounts.filter((a) => !delClients.has(a.id) && !isAuthorizedOwnerEmail(a.email));

      // Merge Registered Clients (dedupe by lowercase email, exclude deleted & owners)
      for (const acc of cloud.accounts ?? []) {
        const cleanEmail = String(acc.email || '').trim().toLowerCase();
        if (!cleanEmail || !isValidEmail(cleanEmail)) continue;
        if (isAuthorizedOwnerEmail(cleanEmail) || delClients.has(acc.id)) continue;

        const existing = db.accounts.find((a) => a.email.toLowerCase() === cleanEmail);
        if (!existing) {
          db.accounts.push({
            id: acc.id || `acc_${Date.now().toString(36)}`,
            name: acc.name || cleanEmail.split('@')[0],
            email: cleanEmail,
            phone: acc.phone,
            whatsapp: acc.whatsapp,
            passwordHash: '',
            avatarUrl: acc.avatarUrl,
            policiesAcceptedAt: acc.policiesAcceptedAt,
            emailVerifiedAt: acc.emailVerifiedAt,
            isLocked: Boolean(acc.isLocked),
            lockedAt: acc.lockedAt,
            lockedReason: acc.lockedReason,
            failedLoginAttempts: acc.failedLoginAttempts ?? 0,
            invitedByOrganizerId: acc.invitedByOrganizerId,
            invitedByOrganizerName: acc.invitedByOrganizerName,
            inviteCodeUsed: acc.inviteCodeUsed,
            createdAt: acc.createdAt || new Date().toISOString(),
            lastSignedInAt: acc.lastSignedInAt || acc.createdAt || new Date().toISOString(),
          });
        } else {
          const cloudMs = Date.parse(acc.lastSignedInAt || acc.createdAt || '') || 0;
          const localMs = Date.parse(existing.lastSignedInAt || existing.createdAt || '') || 0;
          if (cloudMs > localMs) {
            existing.name = acc.name || existing.name;
            existing.lastSignedInAt = acc.lastSignedInAt || existing.lastSignedInAt;
          }
          if (!existing.phone && acc.phone) existing.phone = acc.phone;
          if (!existing.whatsapp && acc.whatsapp) existing.whatsapp = acc.whatsapp;
          if (!existing.avatarUrl && acc.avatarUrl) existing.avatarUrl = acc.avatarUrl;
          if (!existing.invitedByOrganizerId && acc.invitedByOrganizerId) {
            existing.invitedByOrganizerId = acc.invitedByOrganizerId;
            existing.invitedByOrganizerName = acc.invitedByOrganizerName;
            existing.inviteCodeUsed = acc.inviteCodeUsed;
          }
        }
      }
      db.accounts.sort(
        (a, b) =>
          (Date.parse(b.lastSignedInAt || b.createdAt) || 0) -
          (Date.parse(a.lastSignedInAt || a.createdAt) || 0)
      );

      // Merge Trip Organisers
      for (const org of cloud.organizers ?? []) {
        const cleanEmail = String(org.email || '').trim().toLowerCase();
        if (!org.id || !cleanEmail || delOrgs.has(org.id) || isAuthorizedOwnerEmail(cleanEmail)) {
          continue;
        }
        const existing = db.organizers.find(
          (o) => o.id === org.id || o.email.toLowerCase() === cleanEmail
        );
        if (!existing) {
          db.organizers.push({
            ...org,
            email: cleanEmail,
          });
        } else {
          const cloudUpd = Date.parse(org.updatedAt || '') || 0;
          const localUpd = Date.parse(existing.updatedAt || '') || 0;
          const savedHash = existing.passwordHash;
          if (cloudUpd > localUpd) {
            Object.assign(existing, org, { email: cleanEmail, passwordHash: savedHash });
          } else {
            if (!existing.logoUrl && org.logoUrl) existing.logoUrl = org.logoUrl;
            if (!existing.inviteCode && org.inviteCode) existing.inviteCode = org.inviteCode;
            if (!existing.dashboardDesign && org.dashboardDesign) existing.dashboardDesign = org.dashboardDesign;
            if (!existing.ticketDesign && org.ticketDesign) existing.ticketDesign = org.ticketDesign;
          }
        }
      }

      // Merge Incoming Events
      for (const ev of cloud.incomingEvents ?? []) {
        if (!ev.id || delEvents.has(ev.id)) continue;
        const existing = db.incomingEvents.find((e) => e.id === ev.id);
        if (!existing) {
          db.incomingEvents.push({
            ...ev,
            likes: Array.isArray(ev.likes) ? ev.likes : [],
          });
        } else {
          const cloudUpd = Date.parse(ev.updatedAt || ev.createdAt || '') || 0;
          const localUpd = Date.parse(existing.updatedAt || existing.createdAt || '') || 0;
          if (cloudUpd > localUpd) {
            const keepLikes = existing.likes;
            Object.assign(existing, ev);
            existing.likes =
              Array.isArray(ev.likes) && ev.likes.length > keepLikes.length ? ev.likes : keepLikes;
          }
        }
      }
      db.incomingEvents.sort(
        (a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0)
      );

      // Merge Packages (cloud custom or edited packages added if not deleted)
      for (const pkg of cloud.packages ?? []) {
        if (!pkg.id || delPkgs.has(pkg.id)) continue;
        if (!db.packages.some((p) => p.id === pkg.id)) {
          db.packages.push(pkg);
        }
      }

      // Merge Organizer Offers
      for (const offer of cloud.organizerOffers ?? []) {
        if (!offer.id || delOffers.has(offer.id)) continue;
        const existing = db.organizerOffers.find((o) => o.id === offer.id);
        if (!existing) {
          db.organizerOffers.push(offer);
        } else {
          const cloudUpd = Date.parse(offer.updatedAt || offer.createdAt || '') || 0;
          const localUpd = Date.parse(existing.updatedAt || existing.createdAt || '') || 0;
          if (cloudUpd > localUpd) {
            Object.assign(existing, offer);
          }
        }
      }

      // Merge Bookings
      const statusRank: Record<string, number> = {
        Cancelled: 4,
        Confirmed: 3,
        'Pending Payment': 2,
        'Pending Quote': 1,
      };
      for (const bk of cloud.bookings ?? []) {
        if (!bk.id) continue;
        const existing = db.bookings.find((b) => b.id === bk.id);
        if (!existing) {
          db.bookings.push(bk);
        } else {
          const cloudScore = (statusRank[bk.status] ?? 0) * 10000 + (bk.amountPaidUsd ?? 0);
          const localScore = (statusRank[existing.status] ?? 0) * 10000 + (existing.amountPaidUsd ?? 0);
          if (cloudScore > localScore) {
            Object.assign(existing, bk);
          }
        }
      }

      // Merge Payments
      for (const pay of cloud.payments ?? []) {
        if (!pay.id) continue;
        const existing = db.payments.find((p) => p.id === pay.id);
        if (!existing) {
          db.payments.push(pay);
        } else if (existing.status === 'pending_verification' && pay.status !== 'pending_verification') {
          Object.assign(existing, pay);
        }
      }

      // Merge Tickets
      for (const tkt of cloud.tickets ?? []) {
        if (!tkt.id) continue;
        const existing = db.tickets.find((t) => t.id === tkt.id);
        if (!existing) {
          db.tickets.push(tkt);
        } else if (existing.status === 'approved' && tkt.status !== 'approved') {
          Object.assign(existing, tkt);
        }
      }

      // Merge Inquiries, Chats, Partners, Reviews by ID
      for (const inq of cloud.inquiries ?? []) {
        if (inq.id && !db.inquiries.some((i) => i.id === inq.id)) {
          db.inquiries.push(inq);
        }
      }
      for (const msg of cloud.chatMessages ?? []) {
        if (msg.id && !db.chatMessages.some((m) => m.id === msg.id)) {
          db.chatMessages.push(msg);
        }
      }
      for (const partner of cloud.partners ?? []) {
        if (!partner.id) continue;
        const existing = db.partners.find((p) => p.id === partner.id);
        if (!existing) {
          db.partners.push(partner);
        } else if ((Date.parse(partner.updatedAt || '') || 0) > (Date.parse(existing.updatedAt || '') || 0)) {
          Object.assign(existing, partner);
        }
      }
      for (const rev of cloud.reviews ?? []) {
        if (rev.id && !db.reviews.some((r) => r.id === rev.id)) {
          db.reviews.push(rev);
        }
      }

      // Restore site settings if cloud provides them and server is still on fresh defaults
      if (cloud.pricingConfig && db.packages.length > 0 && cloud.pricingConfig.currencyRates) {
        db.pricingConfig = cloud.pricingConfig;
      }
      if (cloud.paymentSettings && (cloud.paymentSettings.bankAccountNumber || cloud.paymentSettings.mtnMerchantCode || typeof cloud.paymentSettings.confirmBeforeApproving === 'boolean')) {
        db.paymentSettings = {
          ...DEFAULT_PAYMENT_SETTINGS,
          ...cloud.paymentSettings,
        };
      }
      if (cloud.contactDesk && cloud.contactDesk.officeTitle) {
        const cloudUpd = Date.parse(cloud.contactDesk.updatedAt || '') || 0;
        const localUpd = Date.parse(db.contactDesk?.updatedAt || '') || 0;
        if (cloudUpd > localUpd || !db.contactDesk?.updatedAt) {
          db.contactDesk = {
            ...DEFAULT_CONTACT_DESK,
            ...cloud.contactDesk,
            callPhones:
              Array.isArray(cloud.contactDesk.callPhones) && cloud.contactDesk.callPhones.length > 0
                ? cloud.contactDesk.callPhones
                : [...DEFAULT_CONTACT_DESK.callPhones],
            whatsappNumbers: Array.isArray(cloud.contactDesk.whatsappNumbers)
              ? cloud.contactDesk.whatsappNumbers
              : [...DEFAULT_CONTACT_DESK.whatsappNumbers],
          };
        }
      }
      if (cloud.ticketDesign && cloud.ticketDesign.logoUrl) {
        db.ticketDesign = { ...DEFAULT_TICKET_DESIGN, ...cloud.ticketDesign };
      }
      if (Array.isArray(cloud.savedTicketDesigns) && cloud.savedTicketDesigns.length > db.savedTicketDesigns.length) {
        db.savedTicketDesigns = cloud.savedTicketDesigns;
      }

      return {
        accounts: db.accounts.map((acc) => sanitizeAccount(acc, true)),
        bookings: db.bookings,
        inquiries: db.inquiries,
        chatMessages: db.chatMessages,
        tickets: db.tickets,
        scannerDevices: db.scannerDevices.map(sanitizeScannerDevice),
        ticketDesign: db.ticketDesign,
        savedTicketDesigns: db.savedTicketDesigns,
        incomingEvents: db.incomingEvents.map((ev) => sanitizeIncomingEvent(ev, viewerEmail, true)),
        organizerOffers: Array.isArray(db.organizerOffers) ? db.organizerOffers : [],
        offerAnnouncements: buildOfferAnnouncements(db),
        reviews: Array.isArray(db.reviews) ? db.reviews : [],
        organizers: Array.isArray(db.organizers) ? db.organizers.map(sanitizeOrganizer) : [],
        coOwners: buildCoOwnersList(db, viewerEmail),
        partners: Array.isArray(db.partners) ? db.partners : [],
        payments: Array.isArray(db.payments) ? db.payments : [],
        paymentSettings: sanitizePublicPaymentSettings(db.paymentSettings),
        contactDesk: db.contactDesk,
        packages: db.packages,
        pricingConfig: db.pricingConfig,
        catalogMeta: meta,
      };
    });

    res.json(merged);
  });

  return router;
}
