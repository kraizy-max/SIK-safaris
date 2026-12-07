import { DEFAULT_OWNER_PRICING, SAFARI_PACKAGES } from '../safariData';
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

export const COOKIE_SESSION_SENTINEL = '__cookie__';

async function apiRequest<T>(
  path: string,
  options: {
    method?: string;
    token?: string | null;
    body?: unknown;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'SIKSafarisApp',
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token && options.token !== COOKIE_SESSION_SENTINEL) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const res = await fetch(path, {
    method: options.method ?? 'GET',
    headers,
    credentials: 'same-origin',
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  let rawText = '';
  try {
    rawText = await res.text();
  } catch {
    rawText = '';
  }

  const contentType = res.headers.get('content-type')?.toLowerCase() ?? '';
  const trimmed = rawText.trim();
  const looksLikeHtml =
    contentType.includes('text/html') ||
    trimmed.startsWith('<!doctype') ||
    trimmed.startsWith('<!DOCTYPE') ||
    trimmed.startsWith('<html') ||
    trimmed.startsWith('<');

  let data: unknown = null;
  if (!looksLikeHtml && trimmed.length > 0) {
    try {
      data = JSON.parse(trimmed);
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    const errMsg =
      data && typeof data === 'object' && 'error' in data && typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed (${res.status})`;
    const err = new Error(errMsg) as Error & { code?: string };
    if (data && typeof data === 'object' && 'code' in data && typeof (data as { code?: unknown }).code === 'string') {
      err.code = (data as { code: string }).code;
    }
    throw err;
  }

  if (looksLikeHtml || data === null || data === undefined || typeof data !== 'object') {
    throw new Error('Backend API is unavailable (received HTML or invalid JSON response).');
  }

  return data as T;
}

export async function bootstrapApp(token?: string | null): Promise<BootstrapResponse> {
  const res = await apiRequest<BootstrapResponse>('/api/bootstrap', { token });
  if (!res || typeof res !== 'object') {
    throw new Error('Invalid bootstrap response.');
  }
  return {
    ...res,
    packages:
      Array.isArray(res.packages) && res.packages.length > 0 ? res.packages : SAFARI_PACKAGES,
    pricingConfig:
      res.pricingConfig && typeof res.pricingConfig === 'object'
        ? res.pricingConfig
        : DEFAULT_OWNER_PRICING,
  };
}

export interface TripSearchResponse {
  query: string;
  packages: SafariPackage[];
  offers: OrganizerTripOffer[];
  events: IncomingEvent[];
}

export async function searchTripsApi(
  params: {
    q: string;
    scope?: 'all' | 'packages' | 'offers' | 'events';
    type?: 'all' | 'trip' | 'adventure';
  },
  token?: string | null
): Promise<TripSearchResponse> {
  const qs = new URLSearchParams();
  qs.set('q', params.q);
  if (params.scope) qs.set('scope', params.scope);
  if (params.type) qs.set('type', params.type);
  const res = await apiRequest<TripSearchResponse>(`/api/trips/search?${qs.toString()}`, { token });
  return {
    query: typeof res?.query === 'string' ? res.query : params.q,
    packages: Array.isArray(res?.packages) ? res.packages : [],
    offers: Array.isArray(res?.offers) ? res.offers : [],
    events: Array.isArray(res?.events) ? res.events : [],
  };
}

export function signUpApi(payload: {
  name: string;
  email: string;
  phone: string;
  whatsapp?: string;
  password: string;
  acceptedPolicies: boolean;
  keepSignedIn?: boolean;
  inviteCode?: string;
}): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/api/auth/signup', {
    method: 'POST',
    body: payload,
  });
}

export function checkPolicyStatusApi(
  email: string
): Promise<{ policiesAccepted: boolean; ownerClaimRequired?: boolean }> {
  return apiRequest<{ policiesAccepted: boolean; ownerClaimRequired?: boolean }>(
    `/api/auth/policy-status?email=${encodeURIComponent(email.trim().toLowerCase())}`
  );
}

export function signInApi(payload: {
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
  return apiRequest<AuthResponse>('/api/auth/signin', {
    method: 'POST',
    body: payload,
  });
}

export function organizerApplyApi(payload: {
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
  return apiRequest<{ ok: boolean; organizer: TripOrganizer; message: string }>(
    '/api/auth/organizer-apply',
    {
      method: 'POST',
      body: payload,
    }
  );
}

export function googleSignInApi(payload: {
  idToken: string;
  acceptedPolicies: boolean;
  keepSignedIn?: boolean;
  phone?: string;
  whatsapp?: string;
  portal?: 'traveler' | 'organizer';
  inviteCode?: string;
  displayName?: string;
}): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/api/auth/google', {
    method: 'POST',
    body: payload,
  });
}

export function appleSignInApi(payload: {
  idToken: string;
  acceptedPolicies: boolean;
  keepSignedIn?: boolean;
  phone?: string;
  whatsapp?: string;
  portal?: 'traveler' | 'organizer';
  inviteCode?: string;
  displayName?: string;
}): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/api/auth/apple', {
    method: 'POST',
    body: payload,
  });
}

export function signOutApi(): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>('/api/auth/signout', {
    method: 'POST',
  });
}

export function updateProfileApi(
  token: string,
  payload: {
    name: string;
    phone?: string;
    whatsapp?: string;
    avatarUrl?: string;
  }
): Promise<{ traveler: TravelerProfile }> {
  return apiRequest<{ traveler: TravelerProfile }>('/api/auth/profile', {
    method: 'PUT',
    token,
    body: payload,
  });
}

export function forgotPasswordApi(
  email: string
): Promise<{ ok: boolean; isOwner: boolean; message: string }> {
  return apiRequest<{ ok: boolean; isOwner: boolean; message: string }>(
    '/api/auth/forgot-password',
    {
      method: 'POST',
      body: { email },
    }
  );
}

export function resetPasswordApi(payload: {
  email: string;
  code: string;
  newPassword: string;
  keepSignedIn?: boolean;
}): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/api/auth/reset-password', {
    method: 'POST',
    body: payload,
  });
}

export function changePasswordApi(
  token: string,
  payload: { currentPassword: string; newPassword: string }
): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>('/api/auth/change-password', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function generateClientResetCodeApi(
  token: string,
  clientId: string
): Promise<{ clientId: string; resetCode: string; expiresAt: string; account: RegisteredAccount }> {
  return apiRequest<{
    clientId: string;
    resetCode: string;
    expiresAt: string;
    account: RegisteredAccount;
  }>(`/api/owner/clients/${encodeURIComponent(clientId)}/reset-code`, {
    method: 'POST',
    token,
  });
}

export function unlockClientAccountApi(
  token: string,
  clientId: string,
  payload?: { newPassword?: string; generateCode?: boolean }
): Promise<{
  ok: boolean;
  clientId: string;
  mode: 'password_set' | 'code_generated';
  resetCode?: string;
  account: RegisteredAccount;
}> {
  return apiRequest<{
    ok: boolean;
    clientId: string;
    mode: 'password_set' | 'code_generated';
    resetCode?: string;
    account: RegisteredAccount;
  }>(`/api/owner/clients/${encodeURIComponent(clientId)}/unlock`, {
    method: 'POST',
    token,
    body: payload ?? { generateCode: true },
  });
}

export function lockClientAccountApi(
  token: string,
  clientId: string,
  reason?: string
): Promise<{ ok: boolean; account: RegisteredAccount }> {
  return apiRequest<{ ok: boolean; account: RegisteredAccount }>(
    `/api/owner/clients/${encodeURIComponent(clientId)}/lock`,
    {
      method: 'POST',
      token,
      body: reason ? { reason } : {},
    }
  );
}

export function deleteClientAccountApi(
  token: string,
  clientId: string
): Promise<{
  ok: boolean;
  deletedClientId: string;
  deletedEmail: string;
  deletedName: string;
}> {
  return apiRequest<{
    ok: boolean;
    deletedClientId: string;
    deletedEmail: string;
    deletedName: string;
  }>(`/api/owner/clients/${encodeURIComponent(clientId)}`, {
    method: 'DELETE',
    token,
  });
}

export function fetchOwnerDataApi(token: string): Promise<OwnerDataResponse> {
  return apiRequest<OwnerDataResponse>('/api/owner/data', { token });
}

export function savePackageApi(
  token: string,
  pkg: SafariPackage
): Promise<{ package: SafariPackage; notifiedClientsCount?: number }> {
  return apiRequest<{ package: SafariPackage; notifiedClientsCount?: number }>('/api/packages', {
    method: 'POST',
    token,
    body: pkg,
  });
}

export function deletePackageApi(token: string, id: string): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>(`/api/packages/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token,
  });
}

export function savePricingApi(
  token: string,
  packages: SafariPackage[],
  pricingConfig: OwnerPricingConfig
): Promise<{ ok: boolean; packages: SafariPackage[]; pricingConfig: OwnerPricingConfig }> {
  return apiRequest('/api/pricing', {
    method: 'PUT',
    token,
    body: { packages, pricingConfig },
  });
}

export function createBookingApi(
  token: string | null,
  booking: TripBooking
): Promise<{ booking: TripBooking; notification: ContactInquiry; checkoutToken?: string }> {
  return apiRequest<{ booking: TripBooking; notification: ContactInquiry; checkoutToken?: string }>(
    '/api/bookings',
    {
      method: 'POST',
      token,
      body: booking,
    }
  );
}

export function confirmBookingApi(
  token: string,
  id: string
): Promise<{ booking: TripBooking }> {
  return apiRequest<{ booking: TripBooking }>(
    `/api/bookings/${encodeURIComponent(id)}/confirm`,
    {
      method: 'PATCH',
      token,
    }
  );
}

export function cancelBookingApi(
  token: string,
  id: string
): Promise<{ booking: TripBooking }> {
  return apiRequest<{ booking: TripBooking }>(
    `/api/bookings/${encodeURIComponent(id)}/cancel`,
    {
      method: 'PATCH',
      token,
    }
  );
}

export function deleteBookingApi(token: string, id: string): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>(`/api/bookings/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token,
  });
}

export function submitInquiryApi(
  token: string | null,
  inquiry: ContactInquiry
): Promise<{ inquiry: ContactInquiry; quoteBooking: TripBooking | null }> {
  return apiRequest<{ inquiry: ContactInquiry; quoteBooking: TripBooking | null }>(
    '/api/inquiries',
    {
      method: 'POST',
      token,
      body: inquiry,
    }
  );
}

export function markInquiryReadApi(token: string, id: string): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>(`/api/inquiries/${encodeURIComponent(id)}/read`, {
    method: 'PATCH',
    token,
  });
}

export function markAllInquiriesReadApi(token: string): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>('/api/inquiries/read-all', {
    method: 'PATCH',
    token,
  });
}

export function deleteInquiryApi(token: string, id: string): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>(`/api/inquiries/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token,
  });
}

export function fetchChatMessagesApi(
  token: string
): Promise<{ chatMessages: DirectChatMessage[] }> {
  return apiRequest<{ chatMessages: DirectChatMessage[] }>('/api/chat', { token });
}

export function sendChatApi(
  token: string,
  payload: { clientEmail: string; clientName: string; text: string }
): Promise<{ message: DirectChatMessage }> {
  return apiRequest<{ message: DirectChatMessage }>('/api/chat', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function markChatReadApi(
  token: string,
  clientEmail: string
): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>('/api/chat/read', {
    method: 'PATCH',
    token,
    body: { clientEmail },
  });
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

export function fetchPublicTicketPassApi(
  token: string
): Promise<{ pass: PublicTicketPass; design?: TicketDesignConfig }> {
  return apiRequest<{ pass: PublicTicketPass; design?: TicketDesignConfig }>(
    `/api/tickets/pass?token=${encodeURIComponent(token)}`
  );
}

export function saveTicketDesignApi(
  token: string,
  design: TicketDesignConfig
): Promise<{ ticketDesign: TicketDesignConfig }> {
  return apiRequest<{ ticketDesign: TicketDesignConfig }>('/api/owner/ticket-design', {
    method: 'PUT',
    token,
    body: design,
  });
}

export function saveSavedTicketDesignApi(
  token: string,
  payload: { id?: string; name: string; design: TicketDesignConfig }
): Promise<{ savedDesigns: SavedTicketDesign[]; savedDesign: SavedTicketDesign }> {
  return apiRequest<{ savedDesigns: SavedTicketDesign[]; savedDesign: SavedTicketDesign }>(
    '/api/owner/ticket-designs',
    {
      method: 'POST',
      token,
      body: payload,
    }
  );
}

export function deleteSavedTicketDesignApi(
  token: string,
  id: string
): Promise<{ savedDesigns: SavedTicketDesign[] }> {
  return apiRequest<{ savedDesigns: SavedTicketDesign[] }>(
    `/api/owner/ticket-designs/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
      token,
    }
  );
}

export function generateTicketsApi(
  token: string,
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
  return apiRequest<{ tickets: SafariTicket[]; batchId?: string }>('/api/owner/tickets', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function updateTicketStatusApi(
  token: string,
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
  return apiRequest<{ ticket: SafariTicket }>(
    `/api/owner/tickets/${encodeURIComponent(id)}/status`,
    {
      method: 'PATCH',
      token,
      body: payload,
    }
  );
}

export function deleteTicketApi(token: string, id: string): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>(`/api/owner/tickets/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token,
  });
}

export function createScannerDeviceApi(
  token: string,
  name: string
): Promise<{ device: ScannerDevice; pairingKey: string }> {
  return apiRequest<{ device: ScannerDevice; pairingKey: string }>(
    '/api/owner/scanner-devices',
    {
      method: 'POST',
      token,
      body: { name },
    }
  );
}

export function rotateScannerDeviceKeyApi(
  token: string,
  id: string
): Promise<{ device: ScannerDevice; pairingKey: string }> {
  return apiRequest<{ device: ScannerDevice; pairingKey: string }>(
    `/api/owner/scanner-devices/${encodeURIComponent(id)}/rotate`,
    {
      method: 'POST',
      token,
    }
  );
}

export function updateScannerDeviceApi(
  token: string,
  id: string,
  payload: { active?: boolean; name?: string }
): Promise<{ device: ScannerDevice }> {
  return apiRequest<{ device: ScannerDevice }>(
    `/api/owner/scanner-devices/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      token,
      body: payload,
    }
  );
}

export function deleteScannerDeviceApi(token: string, id: string): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>(`/api/owner/scanner-devices/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token,
  });
}

export function pairScannerDeviceApi(payload: {
  deviceCode: string;
  pairingKey: string;
}): Promise<{ token: string; device: ScannerDevice }> {
  return apiRequest<{ token: string; device: ScannerDevice }>('/api/scanner/pair', {
    method: 'POST',
    body: payload,
  });
}

export function verifyScannerSessionApi(token: string): Promise<{
  authorized: boolean;
  role: 'owner' | 'scanner';
  deviceId: string;
  deviceName: string;
  deviceCode?: string;
}> {
  return apiRequest('/api/scanner/session', { token });
}

export function verifyTicketQrApi(
  token: string,
  qrPayload: string,
  mode: 'check' | 'redeem' = 'redeem'
): Promise<TicketVerificationResult> {
  return apiRequest<TicketVerificationResult>('/api/scanner/verify', {
    method: 'POST',
    token,
    body: { qrPayload, mode },
  });
}

export function saveIncomingEventApi(
  token: string,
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
  return apiRequest<{ event: IncomingEvent }>('/api/owner/events', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function deleteIncomingEventApi(token: string, id: string): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>(`/api/owner/events/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token,
  });
}

export function authorizeIncomingEventApi(
  token: string,
  id: string,
  decision: 'approved' | 'rejected'
): Promise<{ event: IncomingEvent }> {
  return apiRequest<{ event: IncomingEvent }>(
    `/api/owner/events/${encodeURIComponent(id)}/authorize`,
    {
      method: 'POST',
      token,
      body: { decision },
    }
  );
}

export function toggleEventLikeApi(
  token: string,
  eventId: string
): Promise<{ liked: boolean; event: IncomingEvent }> {
  return apiRequest<{ liked: boolean; event: IncomingEvent }>(
    `/api/events/${encodeURIComponent(eventId)}/like`,
    {
      method: 'POST',
      token,
    }
  );
}

export function savePartnerApi(
  token: string,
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
  return apiRequest<{ partner: BusinessPartner }>('/api/owner/partners', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function deletePartnerApi(token: string, id: string): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>(`/api/owner/partners/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token,
  });
}

export function recordPartnerTransactionApi(
  token: string,
  partnerId: string,
  payload: {
    kind: PartnerTransactionKind;
    description: string;
    amountUsd: number;
    date?: string;
  }
): Promise<{ partner: BusinessPartner }> {
  return apiRequest<{ partner: BusinessPartner }>(
    `/api/owner/partners/${encodeURIComponent(partnerId)}/transactions`,
    {
      method: 'POST',
      token,
      body: payload,
    }
  );
}

export function deletePartnerTransactionApi(
  token: string,
  partnerId: string,
  txId: string
): Promise<{ partner: BusinessPartner }> {
  return apiRequest<{ partner: BusinessPartner }>(
    `/api/owner/partners/${encodeURIComponent(partnerId)}/transactions/${encodeURIComponent(txId)}`,
    {
      method: 'DELETE',
      token,
    }
  );
}

export function saveOrganizerOfferApi(
  token: string,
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
  return apiRequest<{ offer: OrganizerTripOffer }>('/api/owner/organizer-offers', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function deleteOrganizerOfferApi(token: string, id: string): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>(`/api/owner/organizer-offers/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token,
  });
}

export function authorizeOrganizerOfferApi(
  token: string,
  id: string,
  decision: 'approved' | 'rejected'
): Promise<{ offer: OrganizerTripOffer }> {
  return apiRequest<{ offer: OrganizerTripOffer }>(
    `/api/owner/organizer-offers/${encodeURIComponent(id)}/authorize`,
    {
      method: 'POST',
      token,
      body: { decision },
    }
  );
}

// Owner: Trip Organiser Approvals, Tracking & Moderation
export function saveOwnerOrganizerApi(
  token: string,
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
  return apiRequest<{ organizer: TripOrganizer }>('/api/owner/organizers', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function approveOrganizerApi(
  token: string,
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
  return apiRequest<{ organizer: TripOrganizer }>(
    `/api/owner/organizers/${encodeURIComponent(id)}/approve`,
    {
      method: 'POST',
      token,
      body: payload ?? {},
    }
  );
}

export function kickOrganizerApi(
  token: string,
  id: string,
  reason?: string
): Promise<{ organizer: TripOrganizer }> {
  return apiRequest<{ organizer: TripOrganizer }>(
    `/api/owner/organizers/${encodeURIComponent(id)}/kick`,
    {
      method: 'POST',
      token,
      body: reason ? { reason } : {},
    }
  );
}

export function deleteOrganizerApi(
  token: string,
  id: string
): Promise<{ ok: boolean; removedName: string }> {
  return apiRequest<{ ok: boolean; removedName: string }>(
    `/api/owner/organizers/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
      token,
    }
  );
}

// Approved Trip Organiser Dashboard Scoped APIs
export function fetchOrganizerDataApi(token: string): Promise<OrganizerDashboardResponse> {
  return apiRequest<OrganizerDashboardResponse>('/api/organizer/data', { token });
}

export function saveMyOrganizerOfferApi(
  token: string,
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
  return apiRequest<{ offer: OrganizerTripOffer }>('/api/organizer/offers', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function deleteMyOrganizerOfferApi(token: string, id: string): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>(`/api/organizer/offers/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token,
  });
}

export function saveMyOrganizerEventApi(
  token: string,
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
  return apiRequest<{ event: IncomingEvent }>('/api/organizer/events', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function deleteMyOrganizerEventApi(token: string, id: string): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>(`/api/organizer/events/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token,
  });
}

export function confirmMyOrganizerBookingApi(
  token: string,
  id: string
): Promise<{ booking: TripBooking }> {
  return apiRequest<{ booking: TripBooking }>(
    `/api/organizer/bookings/${encodeURIComponent(id)}/confirm`,
    {
      method: 'PATCH',
      token,
    }
  );
}

export function generateMyOrganizerTicketsApi(
  token: string,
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
  return apiRequest<{ tickets: SafariTicket[]; batchId?: string }>('/api/organizer/tickets', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function updateMyOrganizerTicketStatusApi(
  token: string,
  id: string,
  payload: { status: TicketStatus; paymentStatus?: 'Paid' | 'Partial' | 'Pending' }
): Promise<{ ticket: SafariTicket }> {
  return apiRequest<{ ticket: SafariTicket }>(
    `/api/organizer/tickets/${encodeURIComponent(id)}/status`,
    {
      method: 'PATCH',
      token,
      body: payload,
    }
  );
}

export function deleteMyOrganizerTicketApi(token: string, id: string): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>(`/api/organizer/tickets/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token,
  });
}

export function verifyMyOrganizerTicketQrApi(
  token: string,
  qrPayload: string,
  mode: 'check' | 'redeem' = 'redeem',
  expectedPackageId?: string
): Promise<TicketVerificationResult> {
  return apiRequest<TicketVerificationResult>('/api/organizer/tickets/verify', {
    method: 'POST',
    token,
    body: { qrPayload, mode, expectedPackageId: expectedPackageId || undefined },
  });
}

// Trip Reviews (Confirmed/Completed Trips)
export function submitReviewApi(
  token: string,
  payload: { bookingId: string; rating: number; comment: string }
): Promise<{ review: TripReview }> {
  return apiRequest<{ review: TripReview }>('/api/reviews', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function deleteReviewApi(token: string, reviewId: string): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>(`/api/reviews/${encodeURIComponent(reviewId)}`, {
    method: 'DELETE',
    token,
  });
}

// Signed-in Traveler / User: Report Rule Violation on a Trip Organiser
export function reportOrganizerViolationApi(
  token: string,
  organizerId: string,
  payload: { reason: string; tripTitle?: string }
): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>(
    `/api/organizers/${encodeURIComponent(organizerId)}/report-violation`,
    {
      method: 'POST',
      token,
      body: payload,
    }
  );
}

// Owner: Organiser Invite Codes, Commission Payouts, Rule Violations & Direct Messaging
export function setOrganizerInviteCodeApi(
  token: string,
  organizerId: string,
  inviteCode?: string
): Promise<{ organizer: TripOrganizer }> {
  return apiRequest<{ organizer: TripOrganizer }>(
    `/api/owner/organizers/${encodeURIComponent(organizerId)}/invite-code`,
    {
      method: 'POST',
      token,
      body: inviteCode ? { inviteCode } : {},
    }
  );
}

export function recordOrganizerCommissionApi(
  token: string,
  organizerId: string,
  payload: { amountUsd: number; method: string; reference?: string; note?: string }
): Promise<{ organizer: TripOrganizer }> {
  return apiRequest<{ organizer: TripOrganizer }>(
    `/api/owner/organizers/${encodeURIComponent(organizerId)}/commission`,
    {
      method: 'POST',
      token,
      body: payload,
    }
  );
}

export function manageOrganizerViolationApi(
  token: string,
  organizerId: string,
  payload: {
    action: 'add' | 'resolve' | 'clear_alert';
    reason?: string;
    tripTitle?: string;
    violationId?: string;
  }
): Promise<{ organizer: TripOrganizer }> {
  return apiRequest<{ organizer: TripOrganizer }>(
    `/api/owner/organizers/${encodeURIComponent(organizerId)}/violation`,
    {
      method: 'POST',
      token,
      body: payload,
    }
  );
}

export function sendOrganizerMessageApi(
  token: string,
  organizerId: string,
  payload: { text: string; violationId?: string }
): Promise<{ message: DirectChatMessage; organizer: TripOrganizer }> {
  return apiRequest<{ message: DirectChatMessage; organizer: TripOrganizer }>(
    `/api/owner/organizers/${encodeURIComponent(organizerId)}/message`,
    {
      method: 'POST',
      token,
      body: payload,
    }
  );
}

// Organiser: Save custom dashboard colors, logo, initials, and ticket design
export function saveOrganizerBrandingApi(
  token: string,
  payload: {
    initials?: string;
    logoUrl?: string;
    phone?: string;
    whatsapp?: string;
    dashboardDesign?: Partial<OrganizerDashboardDesign>;
    ticketDesign?: Partial<TicketDesignConfig>;
  }
): Promise<{ organizer: TripOrganizer; ticketDesign: TicketDesignConfig }> {
  return apiRequest<{ organizer: TripOrganizer; ticketDesign: TicketDesignConfig }>(
    '/api/organizer/branding',
    {
      method: 'PUT',
      token,
      body: payload,
    }
  );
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

export function lookupInviteCodeApi(code: string): Promise<InviteLookupResponse> {
  return apiRequest<InviteLookupResponse>(
    `/api/invite/${encodeURIComponent(code.trim().toUpperCase())}`
  );
}

export function requestAdventureConnectionApi(
  token: string,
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
  return apiRequest<{ inquiry: ContactInquiry }>('/api/adventure-connections', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function ownerConnectAdventureApi(
  token: string,
  payload: {
    inquiryId?: string;
    organizerId?: string;
    travelerEmail: string;
    travelerName?: string;
    tripTitle?: string;
    introNote?: string;
  }
): Promise<{ ok: boolean; inquiry?: ContactInquiry; messages: DirectChatMessage[] }> {
  return apiRequest<{ ok: boolean; inquiry?: ContactInquiry; messages: DirectChatMessage[] }>(
    '/api/owner/connect-adventure',
    {
      method: 'POST',
      token,
      body: payload,
    }
  );
}

export interface PaymentCheckoutResult {
  payment: SitePayment;
  booking?: TripBooking;
  ticket?: SafariTicket;
  organizer?: TripOrganizer;
  alreadyVerified?: boolean;
}

export function fetchPaymentConfigApi(): Promise<{ paymentSettings: OwnerPaymentSettings }> {
  return apiRequest<{ paymentSettings: OwnerPaymentSettings }>('/api/payments/config');
}

export function fetchPaymentsApi(token: string): Promise<{ payments: SitePayment[] }> {
  return apiRequest<{ payments: SitePayment[] }>('/api/payments', { token });
}

export function updateOwnerPaymentSettingsApi(
  token: string,
  payload: Partial<OwnerPaymentSettings>
): Promise<{ paymentSettings: OwnerPaymentSettings }> {
  return apiRequest<{ paymentSettings: OwnerPaymentSettings }>('/api/owner/payment-settings', {
    method: 'PUT',
    token,
    body: payload,
  });
}

export function checkoutPaymentApi(
  token: string | null,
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
  return apiRequest<PaymentCheckoutResult>('/api/payments/checkout', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function initiateGatewayPaymentApi(
  token: string | null,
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
  return apiRequest<{ payment: SitePayment; redirectUrl: string }>('/api/payments/gateway/initiate', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function verifyGatewayPaymentApi(
  token: string | null,
  payload: {
    gateway: 'flutterwave' | 'stripe';
    paymentId: string;
    transactionId?: string;
    sessionId?: string;
  }
): Promise<PaymentCheckoutResult> {
  return apiRequest<PaymentCheckoutResult>('/api/payments/gateway/verify', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function updateOwnerPaymentStatusApi(
  token: string,
  paymentId: string,
  status: Extract<SitePaymentStatus, 'completed' | 'refunded' | 'failed'>,
  verificationNote?: string
): Promise<PaymentCheckoutResult> {
  return apiRequest<PaymentCheckoutResult>(
    `/api/owner/payments/${encodeURIComponent(paymentId)}/status`,
    {
      method: 'PATCH',
      token,
      body: { status, ...(verificationNote ? { verificationNote } : {}) },
    }
  );
}

export function addCoOwnerApi(
  token: string,
  payload: {
    email: string;
    name?: string;
    phone?: string;
    whatsapp?: string;
    password?: string;
  }
): Promise<{ coOwners: CoOwnerProfile[]; addedEmail: string }> {
  return apiRequest<{ coOwners: CoOwnerProfile[]; addedEmail: string }>('/api/owner/co-owners', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function updateCoOwnerApi(
  token: string,
  email: string,
  payload: {
    name?: string;
    phone?: string;
    whatsapp?: string;
    password?: string;
  }
): Promise<{ coOwners: CoOwnerProfile[]; updatedEmail: string }> {
  return apiRequest<{ coOwners: CoOwnerProfile[]; updatedEmail: string }>(
    `/api/owner/co-owners/${encodeURIComponent(email.trim().toLowerCase())}`,
    {
      method: 'PATCH',
      token,
      body: payload,
    }
  );
}

export function removeCoOwnerApi(
  token: string,
  email: string
): Promise<{ coOwners: CoOwnerProfile[] }> {
  return apiRequest<{ coOwners: CoOwnerProfile[] }>(
    `/api/owner/co-owners/${encodeURIComponent(email.trim().toLowerCase())}`,
    {
      method: 'DELETE',
      token,
    }
  );
}

export function saveContactInfoApi(
  token: string,
  payload: ContactDeskConfig
): Promise<{ contactDesk: ContactDeskConfig }> {
  return apiRequest<{ contactDesk: ContactDeskConfig }>('/api/owner/contact-info', {
    method: 'PUT',
    token,
    body: payload,
  });
}

export interface OwnerSyncSnapshotResponse extends OwnerDataResponse {
  packages: SafariPackage[];
  pricingConfig: OwnerPricingConfig;
  catalogMeta: CatalogMetaResponse;
}

export function syncOwnerSnapshotApi(
  token: string,
  cloudSnapshot: Record<string, unknown>
): Promise<OwnerSyncSnapshotResponse> {
  return apiRequest<OwnerSyncSnapshotResponse>('/api/owner/sync-snapshot', {
    method: 'POST',
    token,
    body: cloudSnapshot,
  });
}
