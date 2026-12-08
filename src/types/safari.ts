export type SitePage =
  | 'home'
  | 'events'
  | 'organisers'
  | 'packages'
  | 'bookings'
  | 'calendar'
  | 'about'
  | 'reviews'
  | 'contacts'
  | 'partners';

export type PackageMode = 'adventures' | 'trips';
export type PackageType = 'adventure' | 'trip';
export type TripCreatorRole = 'organiser' | 'owner' | 'traveler';

export type CurrencyCode = 'USD' | 'UGX' | 'KES' | 'TZS' | 'RWF' | 'EUR' | 'GBP';

export type AdventureCategory =
  | 'Savanna Camping'
  | 'Highland Treks'
  | 'Crater & Wildlife'
  | 'Family Friendly';

export type BeachRegionCategory =
  | 'Ssese Islands'
  | 'Entebbe & Kampala'
  | 'Jinja & Nile'
  | 'Inland Lakes';

export type SafariCategory = AdventureCategory | BeachRegionCategory | (string & {});

export type CampTier = 'Bush Canvas' | 'Signature Tented' | 'Private Fly-Camp';

export interface OwnerPricingConfig {
  tierExtraUsd: Record<CampTier, number>;
  currencyRates: Record<CurrencyCode, number>;
}

export type BookingStatus = 'Confirmed' | 'Pending Payment' | 'Pending Quote' | 'Cancelled';

export interface ItineraryDay {
  day: number;
  title: string;
  summary: string;
  camp: string;
}

export interface SafariPackage {
  id: string;
  packageType: PackageType;
  title: string;
  country: string;
  region: string;
  category: SafariCategory;
  durationDays: number;
  maxGuests: number;
  pricePerPersonUsd: number;
  priceCurrency?: CurrencyCode;
  priceAmount?: number;
  bestSeason: string;
  imageUrl: string;
  imageAlt: string;
  summary: string;
  included: string[];
  itinerary: ItineraryDay[];
  organizerId?: string;
  organiserId?: string;
  organizerName?: string;
  organizerEmail?: string;
  createdByRole?: TripCreatorRole;
  createdAt?: string;
}

export type PaymentMethod =
  | 'mtn_momo'
  | 'airtel_money'
  | 'card'
  | 'bank_transfer'
  | 'flutterwave'
  | 'stripe';

export type SitePaymentKind = 'booking' | 'commission';
export type SitePaymentStatus = 'completed' | 'pending_verification' | 'failed' | 'refunded';
export type BookingPaymentStatus = 'Unpaid' | 'Partial' | 'Paid' | 'Pending Verification';

export interface SitePayment {
  id: string;
  receiptNumber: string;
  kind: SitePaymentKind;
  bookingId?: string;
  bookingReference?: string;
  packageTitle?: string;
  organizerId?: string;
  organizerName?: string;
  payerName: string;
  payerEmail: string;
  payerPhone?: string;
  method: PaymentMethod;
  currency: CurrencyCode;
  amountPaid: number;
  amountUsd: number;
  commissionUsd: number;
  organizerNetUsd: number;
  status: SitePaymentStatus;
  providerRef: string;
  cardBrand?: string;
  cardLast4?: string;
  gatewayMode: 'merchant_direct' | 'live_flutterwave' | 'live_stripe';
  note?: string;
  createdAt: string;
  verifiedAt?: string;
  verifiedByEmail?: string;
}

export interface OwnerPaymentSettings {
  mtnMomoName: string;
  mtnMomoNumber: string;
  mtnMerchantCode?: string;
  airtelMoneyName: string;
  airtelMoneyNumber: string;
  airtelMerchantCode?: string;
  bankName: string;
  bankAccountName: string;
  bankAccountNumber: string;
  bankSwiftCode?: string;
  allowDepositPercent: number;
  autoConfirmOnFullPayment: boolean;
  confirmBeforeApproving?: boolean;
  autoIssueTicketOnFullPayment: boolean;
  enabledMethods: PaymentMethod[];
  liveGateways?: {
    flutterwave: boolean;
    stripe: boolean;
  };
}

export interface TripBooking {
  id: string;
  reference: string;
  packageId: string;
  packageTitle: string;
  packageType: PackageType;
  country: string;
  departureDate: string;
  durationDays: number;
  guests: number;
  campTier: CampTier;
  travelerName: string;
  travelerEmail: string;
  travelerPhone?: string;
  travelerWhatsapp?: string;
  specialRequests: string;
  totalUsd: number;
  amountPaidUsd?: number;
  paymentStatus?: BookingPaymentStatus;
  lastPaymentMethod?: PaymentMethod;
  lastPaymentReceipt?: string;
  lastPaidAt?: string;
  status: BookingStatus;
  organizerId?: string;
  organizerName?: string;
  organizerEmail?: string;
  inviteCodeUsed?: string;
  createdAt: string;
}

export interface TravelerProfile {
  name: string;
  email: string;
  phone?: string;
  whatsapp?: string;
  avatarUrl?: string;
}

export interface RegisteredAccount {
  id: string;
  name: string;
  email: string;
  phone?: string;
  whatsapp?: string;
  password: string;
  avatarUrl?: string;
  policiesAcceptedAt?: string;
  emailVerifiedAt?: string;
  isLocked?: boolean;
  lockedAt?: string;
  lockedReason?: string;
  failedLoginAttempts?: number;
  pendingResetCode?: string;
  pendingResetExpiresAt?: string;
  invitedByOrganizerId?: string;
  invitedByOrganizerName?: string;
  inviteCodeUsed?: string;
  createdAt: string;
  lastSignedInAt: string;
}

export interface ContactInquiry {
  id: string;
  name: string;
  email: string;
  phone?: string;
  whatsapp?: string;
  inquiryType?:
    | 'New Booking'
    | 'Trip Inquiry'
    | 'Feedback'
    | 'Password Reset'
    | 'Organizer Application'
    | 'Rule Violation'
    | 'Organiser Offer'
    | 'Adventure Connection';
  destination: string;
  travelMonth: string;
  groupSize: number;
  message: string;
  organizerId?: string;
  targetTravelerEmail?: string;
  targetTravelerName?: string;
  targetOfferId?: string;
  targetTripTitle?: string;
  connectionStatus?: 'pending' | 'connected';
  submittedAt: string;
  read?: boolean;
}

export interface DirectChatMessage {
  id: string;
  clientEmail: string;
  clientName: string;
  senderRole: 'owner' | 'client' | 'organizer';
  text: string;
  sentAt: string;
  readByOwner?: boolean;
  readByClient?: boolean;
}

export type TicketTier = 'VIP' | 'Group' | 'Early Bird' | 'Regular';
export type TicketPaymentStatus = 'Paid' | 'Partial' | 'Pending';
export type TicketStatus = 'approved' | 'used' | 'revoked';
export type TicketScanOutcome = 'approved' | 'partial_payment' | 'already_used' | 'invalid';

export interface TicketGuestEntry {
  name: string;
  paymentStatus: 'Paid' | 'Pending';
}

export interface TicketScanLog {
  scannedAt: string;
  deviceId: string;
  deviceName: string;
  outcome: TicketScanOutcome;
  action: 'check' | 'redeem';
}

export interface SafariTicket {
  id: string;
  ticketCode: string;
  qrToken: string;
  bookingId?: string;
  bookingReference?: string;
  packageId: string;
  packageTitle: string;
  packageType: PackageType;
  country: string;
  departureDate: string;
  holderName: string;
  secondaryHolderName?: string;
  holderEmail?: string;
  holderPhone?: string;
  holderWhatsapp?: string;
  guestsCount: number;
  guestsList?: TicketGuestEntry[];
  batchId?: string;
  batchIndex?: number;
  batchTotal?: number;
  paymentStatus: TicketPaymentStatus;
  paymentCurrency?: CurrencyCode;
  totalAmount?: number;
  amountPaid?: number;
  balanceAmount?: number;
  ticketTier?: TicketTier;
  status: TicketStatus;
  designId?: string;
  notes?: string;
  organizerId?: string;
  organizerName?: string;
  organizerEmail?: string;
  organizerPhone?: string;
  organizerInitials?: string;
  organizerLogoUrl?: string;
  createdAt: string;
  usedAt?: string;
  usedByDeviceId?: string;
  usedByDeviceName?: string;
  scanHistory?: TicketScanLog[];
}

export interface ScannerDevice {
  id: string;
  name: string;
  deviceCode: string;
  active: boolean;
  createdAt: string;
  lastUsedAt?: string;
  scanCount: number;
}

export interface TicketVerificationResult {
  outcome: TicketScanOutcome;
  message: string;
  redeemed: boolean;
  checkedAt: string;
  deviceName: string;
  ticket?: Omit<SafariTicket, 'qrToken' | 'scanHistory'>;
}

export type TicketLayoutStyle = 'boarding' | 'minimal' | 'editorial';

export interface TicketDesignConfig {
  logoUrl: string;
  showLogo: boolean;
  brandTitle: string;
  tagline: string;
  headerBgColor: string;
  accentColor: string;
  surfaceColor: string;
  textColor: string;
  layoutStyle: TicketLayoutStyle;
  footerNote: string;
  contactLine: string;
  showGuestCount: boolean;
  showCountry: boolean;
  qrFrameLabel: string;
  initials?: string;
  bannerImageUrl?: string;
  badgeText?: string;
  extraDetails?: string;
}

export interface SavedTicketDesign {
  id: string;
  name: string;
  design: TicketDesignConfig;
  createdAt: string;
  updatedAt: string;
}

export interface EventLikeRecord {
  email: string;
  name: string;
  phone?: string;
  whatsapp?: string;
  avatarUrl?: string;
  likedAt: string;
}

export interface IncomingEvent {
  id: string;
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
  likesCount: number;
  likedByMe: boolean;
  likes?: EventLikeRecord[];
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

export interface CoOwnerProfile {
  email: string;
  name: string;
  phone: string;
  whatsapp?: string;
  avatarUrl?: string;
  isPrimary: boolean;
  hasPasswordSet: boolean;
  policiesAcceptedAt?: string;
  isCurrentUser: boolean;
}

export type PartnerCategory =
  | 'Lodge & Camp'
  | 'Transport & 4x4'
  | 'Boat & Island'
  | 'Guide & Activity'
  | 'Tour Reseller'
  | 'Supplier & Gear'
  | 'Other';

export type PartnerStatus = 'Active' | 'Onboarding' | 'Paused' | 'Archived';

export type PartnerTransactionKind = 'booking_revenue' | 'payout_settled' | 'adjustment';

export interface PartnerTransaction {
  id: string;
  date: string;
  description: string;
  kind: PartnerTransactionKind;
  amountUsd: number;
  recordedByEmail?: string;
  createdAt: string;
}

export interface BusinessPartner {
  id: string;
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
  referralsCount: number;
  totalRevenueUsd: number;
  paidOutUsd: number;
  onboardedDate: string;
  nextFollowUpDate?: string;
  managedByEmail?: string;
  notes?: string;
  transactions: PartnerTransaction[];
  createdAt: string;
  updatedAt: string;
}

export type OrganizerStatus = 'pending' | 'approved' | 'kicked';

export interface OrganizerViolation {
  id: string;
  reason: string;
  reportedByName: string;
  reportedByEmail: string;
  tripTitle?: string;
  warnedAt?: string;
  warnMessage?: string;
  resolved: boolean;
  resolvedAt?: string;
  createdAt: string;
}

export interface OrganizerCommissionPayment {
  id: string;
  amountUsd: number;
  method: string;
  reference?: string;
  note?: string;
  recordedAt: string;
  recordedByEmail?: string;
}

export interface OrganizerDashboardDesign {
  headerBgColor: string;
  primaryColor: string;
  accentColor: string;
  surfaceColor: string;
  textColor: string;
  logoUrl?: string;
}

export interface TripOrganizer {
  id: string;
  businessName: string;
  contactPerson: string;
  email: string;
  phone: string;
  whatsapp?: string;
  country: string;
  location: string;
  avatarUrl?: string;
  logoUrl?: string;
  initials?: string;
  dashboardDesign?: OrganizerDashboardDesign;
  ticketDesign?: TicketDesignConfig;
  notes?: string;
  commissionRatePct: number;
  commissionCollectedUsd?: number;
  commissionPayments?: OrganizerCommissionPayment[];
  inviteCode?: string;
  violations?: OrganizerViolation[];
  hasUnreadViolation?: boolean;
  status: OrganizerStatus;
  kickedReason?: string;
  kickedAt?: string;
  approvedAt?: string;
  approvedByEmail?: string;
  policiesAcceptedAt?: string;
  createdAt: string;
  updatedAt: string;
  lastSignedInAt?: string;
}

export interface InvitedClientSummary {
  id: string;
  name: string;
  email: string;
  phone?: string;
  whatsapp?: string;
  inviteCodeUsed?: string;
  createdAt: string;
  lastSignedInAt: string;
}

export interface TripReview {
  id: string;
  tripId: string;
  tripTitle: string;
  bookingId: string;
  organizerId?: string;
  organizerName?: string;
  travelerName: string;
  travelerEmail: string;
  rating: number;
  comment: string;
  createdAt: string;
  updatedAt: string;
}

export interface OfferAnnouncement {
  id: string;
  title: string;
  offerType: PackageType;
  organizerName: string;
  destination: string;
  country: string;
  departureDate?: string;
  durationLabel: string;
  pricePerPersonUsd: number;
  priceCurrency?: CurrencyCode;
  priceAmount?: number;
  imageUrl?: string;
  summary?: string;
  organizerId?: string;
  organiserId?: string;
  sourceType?: 'offer' | 'package';
  createdAt: string;
}

export interface OrganizerTripOffer {
  id: string;
  organizerId?: string;
  organiserId?: string;
  organizerName: string;
  organizerLocation?: string;
  organizerPhone?: string;
  organizerWhatsapp?: string;
  organizerEmail?: string;
  createdByRole?: TripCreatorRole;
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
  approvalStatus?: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  updatedAt: string;
}

export type ThemeMode = 'light' | 'dark';

export interface ContactDeskConfig {
  heading: string;
  description: string;
  officeTitle: string;
  officeAddress: string;
  email: string;
  replyNote: string;
  callPhones: string[];
  callNote: string;
  whatsappNumbers: string[];
  updatedAt?: string;
}

