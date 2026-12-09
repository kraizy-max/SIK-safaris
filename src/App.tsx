import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Building2,
  CalendarDays,
  CheckCircle2,
  Compass,
  Info,
  Palmtree,
  Phone,
  SlidersHorizontal,
  Star,
  Ticket,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AboutSection } from './components/AboutSection';
import { BookingModal } from './components/BookingModal';
import { BookingsSection } from './components/BookingsSection';
import { ClientChatBox } from './components/ClientChatBox';
import { ContactsSection } from './components/ContactsSection';
import { HeroSection } from './components/HeroSection';
import { IncomingEventsSection } from './components/IncomingEventsSection';
import { MobileQrScannerModal } from './components/MobileQrScannerModal';
import { OrganizerDashboardModal } from './components/OrganizerDashboardModal';
import { OrganizerOfferModal } from './components/OrganizerOfferModal';
import { OrganizerOffersSection } from './components/OrganizerOffersSection';
import { OwnerEventsModal } from './components/OwnerEventsModal';
import { OwnerOrganizersModal } from './components/OwnerOrganizersModal';
import { OwnerPartnersDashboard } from './components/OwnerPartnersDashboard';
import { OwnerPaymentsModal } from './components/OwnerPaymentsModal';
import { OwnerPricingModal } from './components/OwnerPricingModal';
import { OwnerTicketsModal } from './components/OwnerTicketsModal';
import { PackageEditorModal } from './components/PackageEditorModal';
import { PackagesSection } from './components/PackagesSection';
import { PaymentModal, type PaymentModalTarget } from './components/PaymentModal';
import { ReviewsSection } from './components/ReviewsSection';
import { SettingsModal } from './components/SettingsModal';
import { SignInModal } from './components/SignInModal';
import { TicketPassModal } from './components/TicketPassModal';
import { TripHighlightsStrip } from './components/TripHighlightsStrip';
import { WorkoutCalendar } from './components/WorkoutCalendar';
import {
  CURRENCY_LIST,
  DEFAULT_CONTACT_DESK,
  DEFAULT_OWNER_PRICING,
  DEFAULT_TICKET_DESIGN,
  SAFARI_PACKAGES,
  SAFARI_STORAGE_KEYS,
  STARTER_PACKAGE_IDS,
  STARTER_UNAUTHORED_EVENT_IDS,
  STARTER_UNAUTHORED_OFFER_IDS,
  type UgandaBeachDirectoryItem,
  buildOrganizerTicketDesign,
  isOwnerEmail,
} from './safariData';
import {
  type CatalogMetaResponse,
  type InviteEventWithSpots,
  type InviteLookupResponse,
  type InviteOfferWithSpots,
  type PaymentCheckoutResult,
  type PublicTicketPass,
  type TripSearchResponse,
  addCoOwnerApi,
  appleSignInApi,
  approveOrganizerApi,
  authorizeIncomingEventApi,
  authorizeOrganizerOfferApi,
  bootstrapApp,
  cancelBookingApi,
  changePasswordApi,
  confirmBookingApi,
  confirmMyOrganizerBookingApi,
  createBookingApi,
  createScannerDeviceApi,
  deleteBookingApi,
  deleteClientAccountApi,
  deleteIncomingEventApi,
  deleteInquiryApi,
  deleteMyOrganizerEventApi,
  deleteMyOrganizerOfferApi,
  deleteMyOrganizerTicketApi,
  deleteOrganizerApi,
  deleteOrganizerOfferApi,
  deletePackageApi,
  deletePartnerApi,
  deletePartnerTransactionApi,
  deleteReviewApi,
  deleteSavedTicketDesignApi,
  deleteScannerDeviceApi,
  deleteTicketApi,
  fetchOrganizerDataApi,
  fetchOwnerDataApi,
  fetchPublicTicketPassApi,
  forgotPasswordApi,
  generateMyOrganizerTicketsApi,
  generateTicketsApi,
  googleSignInApi,
  kickOrganizerApi,
  lockClientAccountApi,
  lookupInviteCodeApi,
  manageOrganizerViolationApi,
  markAllInquiriesReadApi,
  markChatReadApi,
  markInquiryReadApi,
  organizerApplyApi,
  ownerConnectAdventureApi,
  recordOrganizerCommissionApi,
  recordPartnerTransactionApi,
  removeCoOwnerApi,
  reportOrganizerViolationApi,
  requestAdventureConnectionApi,
  rotateScannerDeviceKeyApi,
  saveIncomingEventApi,
  saveMyOrganizerEventApi,
  saveMyOrganizerOfferApi,
  saveOrganizerBrandingApi,
  saveOrganizerOfferApi,
  saveOwnerOrganizerApi,
  savePackageApi,
  savePartnerApi,
  savePricingApi,
  saveSavedTicketDesignApi,
  saveTicketDesignApi,
  saveContactInfoApi,
  searchTripsApi,
  sendChatApi,
  sendOrganizerMessageApi,
  setOrganizerInviteCodeApi,
  signInApi,
  signOutApi,
  signUpApi,
  submitInquiryApi,
  submitReviewApi,
  toggleEventLikeApi,
  unlockClientAccountApi,
  updateCoOwnerApi,
  updateMyOrganizerTicketStatusApi,
  updateOwnerPaymentSettingsApi,
  updateOwnerPaymentStatusApi,
  updateProfileApi,
  updateScannerDeviceApi,
  updateTicketStatusApi,
  verifyMyOrganizerTicketQrApi,
} from './services/api';
import {
  type CatalogMetaPayload,
  deleteBookingFromFirestore,
  deleteClientFromFirestore,
  deleteCoOwnerFromFirestore,
  deleteIncomingEventFromFirestore,
  deleteInquiryFromFirestore,
  deleteOrganizerFromFirestore,
  deleteOrganizerOfferFromFirestore,
  deletePackageFromFirestore,
  deletePartnerFromFirestore,
  deleteReviewFromFirestore,
  deleteTicketFromFirestore,
  fetchOwnerSnapshotFromFirestore,
  fetchPublicCatalogFromFirestore,
  grantAdminRoleInFirestore,
  isFirestoreWriteCooldownActive,
  revokeAdminRoleInFirestore,
  saveSiteConfigDocToFirestore,
  searchOrganiserTripsInFirestore,
  subscribePublicIncomingEvents,
  syncBookingToFirestore,
  syncChatMessageToFirestore,
  syncClientProfileToFirestore,
  syncCoOwnerProfileToFirestore,
  syncEventLikeToFirestore,
  syncIncomingEventToFirestore,
  syncInquiryToFirestore,
  syncOrganizerOfferToFirestore,
  syncOrganizerToFirestore,
  syncPackageToFirestore,
  syncPartnerToFirestore,
  syncPaymentToFirestore,
  syncReviewToFirestore,
  syncTicketToFirestore,
  toFirestoreDocId,
} from './services/firestoreStore';
import {
  getFirebaseCurrentUser,
  getFriendlyUserErrorMessage,
  isAppleSignInConfigured,
  isGoogleSignInConfigured,
  signInWithApplePopup,
  signInWithGooglePopup,
  signOutFirebaseAuth,
  subscribeFirebaseAuthState,
} from './utils/firebaseAuth';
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
  PackageMode,
  PackageType,
  PartnerCategory,
  PartnerStatus,
  PartnerTransactionKind,
  RegisteredAccount,
  SafariCategory,
  SafariPackage,
  SafariTicket,
  SavedTicketDesign,
  ScannerDevice,
  SitePayment,
  SitePage,
  SitePaymentStatus,
  ThemeMode,
  TicketDesignConfig,
  TicketGuestEntry,
  TicketPaymentStatus,
  TicketStatus,
  TicketTier,
  TravelerProfile,
  TripBooking,
  TripOrganizer,
  TripReview,
} from './types/safari';

const INITIAL_PAYMENT_SETTINGS: OwnerPaymentSettings = {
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

const DISMISSED_OFFER_ALERTS_KEY = 'sik_safaris_dismissed_offer_alerts_v1';

function loadCurrency(): CurrencyCode {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'USD';
    const raw = window.localStorage.getItem(SAFARI_STORAGE_KEYS.CURRENCY);
    if (!raw) return 'USD';
    const parsed: unknown = JSON.parse(raw);
    return typeof parsed === 'string' && CURRENCY_LIST.includes(parsed as CurrencyCode)
      ? (parsed as CurrencyCode)
      : 'USD';
  } catch {
    return 'USD';
  }
}

function loadDismissedEventAlertIds(): string[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(SAFARI_STORAGE_KEYS.DISMISSED_EVENT_ALERTS);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function loadDismissedOfferAlertIds(): string[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(DISMISSED_OFFER_ALERTS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function loadTheme(): ThemeMode {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'light';
    const raw = window.localStorage.getItem(SAFARI_STORAGE_KEYS.THEME);
    return raw === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

const PAGE_META: Record<SitePage, { label: string; hash: string }> = {
  home: { label: 'Home', hash: '#/' },
  events: { label: 'Incoming Events', hash: '#/events' },
  organisers: { label: 'Trip Organisers', hash: '#/organisers' },
  packages: { label: 'Packages & Trips', hash: '#/packages' },
  bookings: { label: 'Bookings', hash: '#/bookings' },
  calendar: { label: 'Events Calendar', hash: '#/calendar' },
  reviews: { label: 'Reviews', hash: '#/reviews' },
  about: { label: 'About Us', hash: '#/about' },
  contacts: { label: 'Contacts', hash: '#/contacts' },
  partners: { label: 'Co-Owners & Partners', hash: '#/partners' },
};

const SECTION_TO_PAGE: Record<string, SitePage> = {
  top: 'home',
  'incoming-events-section': 'events',
  'organizer-offers-section': 'organisers',
  'packages-section': 'packages',
  'bookings-section': 'bookings',
  'workout-calendar-section': 'calendar',
  'reviews-section': 'reviews',
  'about-section': 'about',
  'contacts-section': 'contacts',
  'owner-partners-dashboard': 'partners',
};

function getPageFromHash(hashValue: string): SitePage {
  const normalized = hashValue
    .replace(/^#/, '')
    .replace(/^\/+/, '')
    .replace(/\/+$/, '')
    .toLowerCase();
  if (!normalized || normalized === 'home' || normalized === 'top') return 'home';
  if (normalized === 'events' || normalized === 'incoming-events') return 'events';
  if (normalized === 'organisers' || normalized === 'organizers') return 'organisers';
  if (normalized === 'packages' || normalized === 'trips' || normalized === 'adventures') {
    return 'packages';
  }
  if (normalized === 'bookings') return 'bookings';
  if (normalized === 'calendar') return 'calendar';
  if (normalized === 'reviews') return 'reviews';
  if (normalized === 'about' || normalized === 'about-us') return 'about';
  if (normalized === 'contacts' || normalized === 'contact') return 'contacts';
  if (normalized === 'partners') return 'partners';
  return 'home';
}

export default function App() {
  const [packages, setPackages] = useState<SafariPackage[]>(SAFARI_PACKAGES);
  const [bookings, setBookings] = useState<TripBooking[]>([]);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [traveler, setTraveler] = useState<TravelerProfile | null>(null);
  const [ownerClaimRequired, setOwnerClaimRequired] = useState(false);
  const [currency, setCurrency] = useState<CurrencyCode>(loadCurrency);
  const [theme, setTheme] = useState<ThemeMode>(loadTheme);
  const [contactDesk, setContactDesk] = useState<ContactDeskConfig>(DEFAULT_CONTACT_DESK);
  const [pricingConfig, setPricingConfig] = useState<OwnerPricingConfig>(DEFAULT_OWNER_PRICING);
  const [accounts, setAccounts] = useState<RegisteredAccount[]>([]);
  const [inquiries, setInquiries] = useState<ContactInquiry[]>([]);
  const [chatMessages, setChatMessages] = useState<DirectChatMessage[]>([]);
  const [tickets, setTickets] = useState<SafariTicket[]>([]);
  const [scannerDevices, setScannerDevices] = useState<ScannerDevice[]>([]);
  const [ticketDesign, setTicketDesign] = useState<TicketDesignConfig>(DEFAULT_TICKET_DESIGN);
  const [savedTicketDesigns, setSavedTicketDesigns] = useState<SavedTicketDesign[]>([]);
  const [incomingEvents, setIncomingEvents] = useState<IncomingEvent[]>([]);
  const [organizerOffers, setOrganizerOffers] = useState<OrganizerTripOffer[]>([]);
  const [offerAnnouncements, setOfferAnnouncements] = useState<OfferAnnouncement[]>([]);
  const [reviews, setReviews] = useState<TripReview[]>([]);
  const [invitedClients, setInvitedClients] = useState<InvitedClientSummary[]>([]);
  const [userRole, setUserRole] = useState<'owner' | 'organizer' | 'client' | null>(null);
  const [organizerProfile, setOrganizerProfile] = useState<TripOrganizer | null>(null);
  const [organizers, setOrganizers] = useState<TripOrganizer[]>([]);
  const [coOwners, setCoOwners] = useState<CoOwnerProfile[]>([]);
  const [partners, setPartners] = useState<BusinessPartner[]>([]);
  const [payments, setPayments] = useState<SitePayment[]>([]);
  const [paymentSettings, setPaymentSettings] =
    useState<OwnerPaymentSettings>(INITIAL_PAYMENT_SETTINGS);
  const [paymentModalTarget, setPaymentModalTarget] = useState<PaymentModalTarget | null>(null);
  const [ownerPaymentsOpen, setOwnerPaymentsOpen] = useState(false);
  const bookingCheckoutTokensRef = useRef<Record<string, string>>({});

  const [activePage, setActivePage] = useState<SitePage>(() =>
    typeof window !== 'undefined' ? getPageFromHash(window.location.hash) : 'home'
  );
  const [packageMode, setPackageMode] = useState<PackageMode>('adventures');

  const navigateToPage = useCallback((page: SitePage) => {
    setActivePage(page);
    if (typeof window !== 'undefined') {
      const targetHash = PAGE_META[page].hash;
      if (window.location.hash !== targetHash) {
        window.location.hash = targetHash;
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleHashChange = () => {
      const nextPage = getPageFromHash(window.location.hash);
      setActivePage(nextPage);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);
  const [activeCategory, setActiveCategory] = useState<'All' | SafariCategory>('All');
  const [dismissedEventAlertIds, setDismissedEventAlertIds] = useState<string[]>(
    loadDismissedEventAlertIds
  );
  const [liveNewEventIds, setLiveNewEventIds] = useState<string[]>([]);
  const [dismissedOfferAlertIds, setDismissedOfferAlertIds] = useState<string[]>(
    loadDismissedOfferAlertIds
  );
  const [liveNewOfferIds, setLiveNewOfferIds] = useState<string[]>([]);
  const [modalMode, setModalMode] = useState<'itinerary' | 'book' | null>(null);
  const [selectedPackage, setSelectedPackage] = useState<SafariPackage | null>(null);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editorInitialType, setEditorInitialType] = useState<PackageType>('adventure');
  const [editingPackage, setEditingPackage] = useState<SafariPackage | null>(null);
  const [prefillBeach, setPrefillBeach] = useState<UgandaBeachDirectoryItem | null>(null);

  const [ownerPricingOpen, setOwnerPricingOpen] = useState(false);
  const [ownerEventsOpen, setOwnerEventsOpen] = useState(false);
  const [ownerEventsTab, setOwnerEventsTab] = useState<'manage' | 'create'>('manage');
  const [editingIncomingEvent, setEditingIncomingEvent] = useState<IncomingEvent | null>(null);
  const [focusIncomingEventId, setFocusIncomingEventId] = useState<string | null>(null);
  const [likingEventId, setLikingEventId] = useState<string | null>(null);
  const [pendingLikeEventId, setPendingLikeEventId] = useState<string | null>(null);

  const [organizerOfferModalOpen, setOrganizerOfferModalOpen] = useState(false);
  const [editingOrganizerOffer, setEditingOrganizerOffer] = useState<OrganizerTripOffer | null>(null);
  const [organizerDashboardOpen, setOrganizerDashboardOpen] = useState(false);
  const [ownerOrganizersOpen, setOwnerOrganizersOpen] = useState(false);
  const [focusOrgIdInModal, setFocusOrgIdInModal] = useState<string | null>(null);

  const [ownerTicketsOpen, setOwnerTicketsOpen] = useState(false);
  const [ownerTicketsTab, setOwnerTicketsTab] = useState<
    'generate' | 'issued' | 'devices' | 'design'
  >('generate');
  const [ticketPrefillBooking, setTicketPrefillBooking] = useState<TripBooking | null>(null);

  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerToken, setScannerToken] = useState<string | null>(null);
  const [scannerDevice, setScannerDevice] = useState<ScannerDevice | null>(null);
  const [initialPairCode, setInitialPairCode] = useState('');
  const [initialPairKey, setInitialPairKey] = useState('');

  const [passModalOpen, setPassModalOpen] = useState(false);
  const [passModalData, setPassModalData] = useState<PublicTicketPass | null>(null);
  const [passModalDesign, setPassModalDesign] =
    useState<TicketDesignConfig>(DEFAULT_TICKET_DESIGN);
  const [passModalLoading, setPassModalLoading] = useState(false);
  const [passModalError, setPassModalError] = useState('');

  const [signInOpen, setSignInOpen] = useState(false);
  const [signInInitialTab, setSignInInitialTab] = useState<
    'account' | 'clients' | 'feedback' | 'settings'
  >('account');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatTargetEmail, setChatTargetEmail] = useState<string | null>(null);
  const [activeInviteCode, setActiveInviteCode] = useState('');
  const [inviteLookup, setInviteLookup] = useState<InviteLookupResponse | null>(null);
  const [confirmationToast, setConfirmationToast] = useState<string | null>(null);
  const [focusedEventQuery, setFocusedEventQuery] = useState('');
  const [focusedOfferQuery, setFocusedOfferQuery] = useState('');

  const seenAlertIdsRef = useRef<Set<string>>(new Set());
  const initialHydrationDoneRef = useRef(false);
  const knownEventIdsRef = useRef<Set<string>>(new Set());
  const knownOfferIdsRef = useRef<Set<string>>(new Set());
  const catalogMetaRef = useRef<CatalogMetaResponse>({
    deletedEventIds: [],
    deletedPackageIds: [],
    deletedOfferIds: [],
    deletedOrganizerIds: [],
    deletedClientIds: [],
  });
  const kickedOrganizerIdsRef = useRef<Set<string>>(new Set());
  const coOwnerUidsRef = useRef<Record<string, string>>({});
  const cloudSyncInFlightRef = useRef(false);
  const lastAutoCloudSyncAtRef = useRef<number>(0);
  const grantedAdminUidsRef = useRef<Set<string>>(new Set());
  const [cloudConnected, setCloudConnected] = useState(() =>
    Boolean(getFirebaseCurrentUser()?.emailVerified)
  );

  const isOwner = Boolean(
    traveler && (userRole === 'owner' || (isOwnerEmail(traveler.email) && userRole === null))
  );
  const isOrganizer = userRole === 'organizer' && Boolean(organizerProfile);
  const pendingOrganizersCount = organizers.filter((o) => o.status === 'pending').length;
  const pendingPaymentsCount = payments.filter((p) => p.status === 'pending_verification').length;
  const violationOrganizersCount = organizers.filter((o) =>
    Boolean(o.hasUnreadViolation || (o.violations ?? []).some((v) => !v.resolved))
  ).length;

  useEffect(() => {
    kickedOrganizerIdsRef.current = new Set(
      organizers.filter((o) => o.status === 'kicked').map((o) => o.id)
    );
  }, [organizers]);

  useEffect(() => {
    if (!confirmationToast) return;
    const timer = window.setTimeout(() => {
      setConfirmationToast(null);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [confirmationToast]);

  const bookablePackages: SafariPackage[] = (() => {
    const seen = new Set(packages.map((p) => p.id));
    if (!traveler) return packages;
    const offerPackages: SafariPackage[] = organizerOffers
      .filter(
        (o) =>
          o.active !== false &&
          (!o.organizerId || o.approvalStatus === 'approved') &&
          !seen.has(o.id)
      )
      .map((offer) => ({
        id: offer.id,
        packageType: offer.offerType,
        title: offer.title,
        country: offer.country || 'Uganda',
        region: `${offer.destination} · By ${offer.organizerName}`,
        category: offer.offerType === 'trip' ? 'Ssese Islands' : 'Savanna Camping',
        durationDays: Math.max(1, offer.durationDays || 1),
        maxGuests: offer.spotsAvailable ?? 16,
        pricePerPersonUsd: offer.pricePerPersonUsd || 0,
        priceCurrency: offer.priceCurrency,
        priceAmount: offer.priceAmount,
        bestSeason: offer.departureDate || 'Flexible Dates',
        imageUrl: offer.imageUrl,
        imageAlt: offer.title,
        summary: offer.summary || `${offer.title} hosted by ${offer.organizerName}`,
        included:
          offer.pickupPoints && offer.pickupPoints.length > 0
            ? [...offer.highlights, `Pickup: ${offer.pickupPoints.join(', ')}`]
            : offer.highlights,
        itinerary: [],
        organizerId: offer.organizerId,
        organizerName: offer.organizerName,
        organizerEmail: offer.organizerEmail,
      }));
    return [...packages, ...offerPackages];
  })();

  const unreadChatCount = chatMessages.filter(
    (m) => (m.senderRole === 'client' || m.senderRole === 'organizer') && !m.readByOwner
  ).length;
  const unreadNotificationsCount =
    inquiries.filter((inq) => !inq.read).length + unreadChatCount;

  const activeAlertEvents = incomingEvents.filter((ev) => {
    const isAuthorized = !ev.organizerId
      ? ev.approvalStatus !== 'rejected'
      : ev.approvalStatus === 'approved';
    if (!isAuthorized) return false;
    if (dismissedEventAlertIds.includes(ev.id)) return false;
    if (liveNewEventIds.includes(ev.id)) return true;
    const createdMs = Date.parse(ev.createdAt);
    return Number.isFinite(createdMs) && Date.now() - createdMs < 48 * 3600_000;
  });
  const unseenTripEvents = activeAlertEvents.filter((ev) => ev.eventType === 'trip');
  const unseenAdventureEvents = activeAlertEvents.filter((ev) => ev.eventType === 'adventure');

  const unseenOfferAnnouncements = offerAnnouncements.filter((offer) => {
    if (dismissedOfferAlertIds.includes(offer.id)) return false;
    if (liveNewOfferIds.includes(offer.id)) return true;
    const createdMs = Date.parse(offer.createdAt);
    return Number.isFinite(createdMs) && Date.now() - createdMs < 48 * 3600_000;
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(SAFARI_STORAGE_KEYS.CURRENCY, JSON.stringify(currency));
    } catch {
      // Ignore storage quota errors
    }
  }, [currency]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem(SAFARI_STORAGE_KEYS.THEME, theme);
    } catch {
      // Ignore storage quota errors
    }
  }, [theme]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        SAFARI_STORAGE_KEYS.DISMISSED_EVENT_ALERTS,
        JSON.stringify(dismissedEventAlertIds)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [dismissedEventAlertIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        DISMISSED_OFFER_ALERTS_KEY,
        JSON.stringify(dismissedOfferAlertIds)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [dismissedOfferAlertIds]);

  useEffect(() => {
    if (!initialHydrationDoneRef.current) return;
    const authorizedEvents = incomingEvents.filter((ev) =>
      !ev.organizerId ? ev.approvalStatus !== 'rejected' : ev.approvalStatus === 'approved'
    );
    const freshEvents = authorizedEvents.filter((ev) => !knownEventIdsRef.current.has(ev.id));
    if (freshEvents.length === 0) return;

    for (const ev of freshEvents) {
      knownEventIdsRef.current.add(ev.id);
    }
    setLiveNewEventIds((prev) => Array.from(new Set([...freshEvents.map((e) => e.id), ...prev])));

    const freshTrips = freshEvents.filter((ev) => ev.eventType === 'trip');
    const freshAdventures = freshEvents.filter((ev) => ev.eventType === 'adventure');

    if (!isOwner && freshEvents.length > 0) {
      setConfirmationToast(
        freshEvents.length === 1
          ? `New ${freshEvents[0].eventType === 'trip' ? 'Beach Trip' : 'Adventure'} posted: "${freshEvents[0].title}"`
          : `${freshEvents.length} new trips & events posted`
      );
    }

    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      window.Notification.permission === 'granted'
    ) {
      if (freshTrips.length > 0) {
        try {
          new window.Notification(
            freshTrips.length === 1
              ? `New Incoming Trip: ${freshTrips[0].title}`
              : `${freshTrips.length} New Incoming Trips Added`,
            {
              body: `${freshTrips[0].location} · ${freshTrips[0].eventDate}`,
            }
          );
        } catch {
          // Ignore browser notification restrictions
        }
      }
      if (freshAdventures.length > 0) {
        try {
          new window.Notification(
            freshAdventures.length === 1
              ? `New Incoming Adventure: ${freshAdventures[0].title}`
              : `${freshAdventures.length} New Incoming Adventures Added`,
            {
              body: `${freshAdventures[0].location} · ${freshAdventures[0].eventDate}`,
            }
          );
        } catch {
          // Ignore browser notification restrictions
        }
      }
    }
  }, [incomingEvents, isOwner]);

  useEffect(() => {
    if (!initialHydrationDoneRef.current) return;
    const freshOffers = offerAnnouncements.filter((o) => !knownOfferIdsRef.current.has(o.id));
    if (freshOffers.length === 0) return;

    for (const offer of freshOffers) {
      knownOfferIdsRef.current.add(offer.id);
    }
    setLiveNewOfferIds((prev) => Array.from(new Set([...freshOffers.map((o) => o.id), ...prev])));

    if (!isOwner && freshOffers.length > 0) {
      setConfirmationToast(
        freshOffers.length === 1
          ? `New ${freshOffers[0].offerType === 'trip' ? 'Beach Trip' : 'Adventure'} posted: "${freshOffers[0].title}"`
          : `${freshOffers.length} new trips posted`
      );
    }

    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      window.Notification.permission === 'granted'
    ) {
      try {
        new window.Notification(
          freshOffers.length === 1
            ? `New Trip Posted: ${freshOffers[0].title}`
            : `${freshOffers.length} New Trips Posted`,
          {
            body: `By ${freshOffers[0].organizerName} · ${freshOffers[0].destination}`,
          }
        );
      } catch {
        // Ignore browser notification restrictions
      }
    }
  }, [offerAnnouncements, isOwner]);

  const buildCatalogMetaForFirestore = useCallback(
    (coOwnersList: CoOwnerProfile[]): CatalogMetaPayload => ({
      deletedEventIds: catalogMetaRef.current.deletedEventIds ?? [],
      deletedPackageIds: catalogMetaRef.current.deletedPackageIds ?? [],
      deletedOfferIds: catalogMetaRef.current.deletedOfferIds ?? [],
      deletedOrganizerIds: catalogMetaRef.current.deletedOrganizerIds ?? [],
      deletedClientIds: catalogMetaRef.current.deletedClientIds ?? [],
      coOwnerEmails: coOwnersList.map((c) => c.email.trim().toLowerCase()),
      updatedAtIso: new Date().toISOString(),
    }),
    []
  );

  const mergeIncomingEventsLists = useCallback(
    (
      serverEvents: IncomingEvent[],
      cloudEvents: IncomingEvent[],
      deletedIds: Set<string>,
      kickedOrgIds: Set<string>
    ): IncomingEvent[] => {
      const starterEventSet = new Set(STARTER_UNAUTHORED_EVENT_IDS);
      const serverById = new Map(serverEvents.map((ev) => [ev.id, ev]));
      const mergedMap = new Map<string, IncomingEvent>();
      for (const ev of serverEvents) {
        if (deletedIds.has(ev.id) || starterEventSet.has(ev.id)) continue;
        if (ev.organizerId && kickedOrgIds.has(ev.organizerId)) continue;
        mergedMap.set(ev.id, ev);
      }
      for (const cev of cloudEvents) {
        if (!cev.id || deletedIds.has(cev.id) || starterEventSet.has(cev.id)) continue;
        if (cev.organizerId && kickedOrgIds.has(cev.organizerId)) continue;
        const existing = mergedMap.get(cev.id);
        if (!existing) {
          mergedMap.set(cev.id, cev);
          continue;
        }
        const cTime = Date.parse(cev.updatedAt || cev.createdAt) || 0;
        const eTime = Date.parse(existing.updatedAt || existing.createdAt) || 0;
        const chosen = cTime > eTime ? cev : existing;
        const srv = serverById.get(cev.id);
        mergedMap.set(cev.id, {
          ...chosen,
          likedByMe: srv ? srv.likedByMe : existing.likedByMe,
          likes: srv?.likes ?? existing.likes,
          organizerEmail: srv?.organizerEmail ?? existing.organizerEmail,
          likesCount: Math.max(srv?.likesCount ?? 0, cev.likesCount ?? 0),
        });
      }
      return Array.from(mergedMap.values()).sort((a, b) => {
        const at = Date.parse(a.createdAt) || 0;
        const bt = Date.parse(b.createdAt) || 0;
        return bt - at;
      });
    },
    []
  );

  const syncOwnerWithFirestoreCloud = useCallback(
    async (token: string | null, options?: { force?: boolean }): Promise<boolean> => {
      const fbUser = getFirebaseCurrentUser();
      const verified = Boolean(fbUser?.email && fbUser.emailVerified);
      setCloudConnected(verified);
      if (!verified || !token || cloudSyncInFlightRef.current) {
        return false;
      }
      const nowMs = Date.now();
      if (!options?.force) {
        if (isFirestoreWriteCooldownActive()) {
          return false;
        }
        if (nowMs - lastAutoCloudSyncAtRef.current < 120_000) {
          return false;
        }
      }

      cloudSyncInFlightRef.current = true;
      lastAutoCloudSyncAtRef.current = nowMs;
      try {
        const [cloudSnap, ownerData] = await Promise.all([
          fetchOwnerSnapshotFromFirestore(),
          fetchOwnerDataApi(token).catch(() => null),
        ]);
        if (!cloudSnap || typeof cloudSnap !== 'object') {
          return false;
        }
        const rawCloudPackages = Array.isArray(cloudSnap.packages) ? cloudSnap.packages : [];
        if (cloudSnap.coOwnerUids) {
          coOwnerUidsRef.current = { ...coOwnerUidsRef.current, ...cloudSnap.coOwnerUids };
        }

        if (cloudSnap.catalogMeta && typeof cloudSnap.catalogMeta === 'object') {
          catalogMetaRef.current = {
            deletedEventIds: cloudSnap.catalogMeta.deletedEventIds ?? [],
            deletedPackageIds: cloudSnap.catalogMeta.deletedPackageIds ?? [],
            deletedOfferIds: cloudSnap.catalogMeta.deletedOfferIds ?? [],
            deletedOrganizerIds: cloudSnap.catalogMeta.deletedOrganizerIds ?? [],
            deletedClientIds: cloudSnap.catalogMeta.deletedClientIds ?? [],
          };
        }

        const nextAccounts = Array.isArray(ownerData?.accounts)
          ? ownerData.accounts
          : Array.isArray(cloudSnap.accounts)
            ? cloudSnap.accounts
            : [];
        const nextBookings = Array.isArray(ownerData?.bookings)
          ? ownerData.bookings
          : Array.isArray(cloudSnap.bookings)
            ? cloudSnap.bookings
            : [];
        const nextInquiries = Array.isArray(ownerData?.inquiries)
          ? ownerData.inquiries
          : Array.isArray(cloudSnap.inquiries)
            ? cloudSnap.inquiries
            : [];
        const nextChats = Array.isArray(ownerData?.chatMessages)
          ? ownerData.chatMessages
          : Array.isArray(cloudSnap.chatMessages)
            ? cloudSnap.chatMessages
            : [];
        const nextTickets = Array.isArray(ownerData?.tickets)
          ? ownerData.tickets
          : Array.isArray(cloudSnap.tickets)
            ? cloudSnap.tickets
            : [];
        const nextScannerDevices = Array.isArray(ownerData?.scannerDevices)
          ? ownerData.scannerDevices
          : [];
        const nextIncomingEvents = Array.isArray(ownerData?.incomingEvents)
          ? ownerData.incomingEvents
          : Array.isArray(cloudSnap.incomingEvents)
            ? cloudSnap.incomingEvents
            : [];
        const nextCoOwners = Array.isArray(ownerData?.coOwners)
          ? ownerData.coOwners
          : Array.isArray(cloudSnap.coOwners)
            ? cloudSnap.coOwners
            : [];
        const nextOrganizers = Array.isArray(ownerData?.organizers)
          ? ownerData.organizers
          : Array.isArray(cloudSnap.organizers)
            ? cloudSnap.organizers
            : [];
        const nextPartners = Array.isArray(ownerData?.partners)
          ? ownerData.partners
          : Array.isArray(cloudSnap.partners)
            ? cloudSnap.partners
            : [];
        const nextOffers = Array.isArray(ownerData?.organizerOffers)
          ? ownerData.organizerOffers
          : Array.isArray(cloudSnap.organizerOffers)
            ? cloudSnap.organizerOffers
            : [];
        const nextReviews = Array.isArray(ownerData?.reviews)
          ? ownerData.reviews
          : Array.isArray(cloudSnap.reviews)
            ? cloudSnap.reviews
            : [];
        const nextPayments = Array.isArray(ownerData?.payments)
          ? ownerData.payments
          : Array.isArray(cloudSnap.payments)
            ? cloudSnap.payments
            : [];

        setAccounts(nextAccounts);
        setBookings(nextBookings);
        setInquiries(nextInquiries);
        setChatMessages(nextChats);
        setTickets(nextTickets);
        setScannerDevices(nextScannerDevices);
        setPackages((prev) =>
          rawCloudPackages.length > 0 ? rawCloudPackages : prev.length > 0 ? prev : SAFARI_PACKAGES
        );
        if (cloudSnap.pricingConfig && typeof cloudSnap.pricingConfig === 'object') {
          setPricingConfig(cloudSnap.pricingConfig);
        }
        const resolvedTicketDesign = ownerData?.ticketDesign ?? cloudSnap.ticketDesign;
        if (resolvedTicketDesign && typeof resolvedTicketDesign === 'object') {
          setTicketDesign(resolvedTicketDesign);
        }
        const resolvedSavedDesigns = ownerData?.savedTicketDesigns ?? cloudSnap.savedTicketDesigns;
        if (Array.isArray(resolvedSavedDesigns)) {
          setSavedTicketDesigns(resolvedSavedDesigns);
        }
        setIncomingEvents(nextIncomingEvents);
        setCoOwners(nextCoOwners);
        setOrganizers(nextOrganizers);
        setPartners(nextPartners);
        setOrganizerOffers(nextOffers);
        if (Array.isArray(ownerData?.offerAnnouncements)) {
          setOfferAnnouncements(ownerData.offerAnnouncements);
        }
        setReviews(nextReviews);
        setPayments(nextPayments);
        const resolvedPaySettings = ownerData?.paymentSettings ?? cloudSnap.paymentSettings;
        if (resolvedPaySettings && typeof resolvedPaySettings === 'object') {
          setPaymentSettings(resolvedPaySettings);
        }

        if (fbUser?.email && isOwnerEmail(fbUser.email) && !isFirestoreWriteCooldownActive()) {
          for (const co of nextCoOwners) {
            const knownUid = coOwnerUidsRef.current[co.email.toLowerCase()];
            if (!co.isPrimary && knownUid && !grantedAdminUidsRef.current.has(knownUid)) {
              grantedAdminUidsRef.current.add(knownUid);
              void grantAdminRoleInFirestore(knownUid, co.email).catch(() => {
                grantedAdminUidsRef.current.delete(knownUid);
              });
            }
          }
        }
        return !isFirestoreWriteCooldownActive();
      } catch {
        return false;
      } finally {
        cloudSyncInFlightRef.current = false;
      }
    },
    []
  );

  const hydrateFromServer = useCallback(
    async (token: string | null) => {
      const [data, publicCloud] = await Promise.all([
        bootstrapApp(token).catch(() => null),
        fetchPublicCatalogFromFirestore().catch(() => null),
      ]);

      if (!data && !publicCloud) {
        return;
      }

      const mergedMeta: CatalogMetaResponse = {
        deletedEventIds: Array.from(
          new Set([
            ...(Array.isArray(data?.catalogMeta?.deletedEventIds) ? data.catalogMeta.deletedEventIds : []),
            ...(Array.isArray(publicCloud?.catalogMeta?.deletedEventIds) ? publicCloud.catalogMeta.deletedEventIds : []),
          ])
        ),
        deletedPackageIds: Array.from(
          new Set([
            ...(Array.isArray(data?.catalogMeta?.deletedPackageIds) ? data.catalogMeta.deletedPackageIds : []),
            ...(Array.isArray(publicCloud?.catalogMeta?.deletedPackageIds) ? publicCloud.catalogMeta.deletedPackageIds : []),
          ])
        ),
        deletedOfferIds: Array.from(
          new Set([
            ...(Array.isArray(data?.catalogMeta?.deletedOfferIds) ? data.catalogMeta.deletedOfferIds : []),
            ...(Array.isArray(publicCloud?.catalogMeta?.deletedOfferIds) ? publicCloud.catalogMeta.deletedOfferIds : []),
          ])
        ),
        deletedOrganizerIds: Array.from(
          new Set([
            ...(Array.isArray(data?.catalogMeta?.deletedOrganizerIds) ? data.catalogMeta.deletedOrganizerIds : []),
            ...(Array.isArray(publicCloud?.catalogMeta?.deletedOrganizerIds) ? publicCloud.catalogMeta.deletedOrganizerIds : []),
          ])
        ),
        deletedClientIds: Array.from(
          new Set([
            ...(Array.isArray(data?.catalogMeta?.deletedClientIds) ? data.catalogMeta.deletedClientIds : []),
            ...(Array.isArray(publicCloud?.catalogMeta?.deletedClientIds) ? publicCloud.catalogMeta.deletedClientIds : []),
          ])
        ),
      };
      catalogMetaRef.current = mergedMeta;

      const deletedPkgSet = new Set(mergedMeta.deletedPackageIds);
      const pkgMap = new Map<string, SafariPackage>();
      const serverPackages = Array.isArray(data?.packages) ? data.packages : [];
      const cloudPackages = Array.isArray(publicCloud?.packages) ? publicCloud.packages : [];
      for (const pkg of serverPackages) {
        if (pkg && pkg.id && !deletedPkgSet.has(pkg.id)) pkgMap.set(pkg.id, pkg);
      }
      for (const pkg of cloudPackages) {
        if (pkg && pkg.id && !deletedPkgSet.has(pkg.id)) pkgMap.set(pkg.id, pkg);
      }
      const hydratedPackages = Array.from(pkgMap.values());
      const resolvedPackages =
        hydratedPackages.length > 0 ? hydratedPackages : SAFARI_PACKAGES;
      setPackages((prev) =>
        hydratedPackages.length > 0
          ? hydratedPackages
          : prev.length > 0
            ? prev
            : SAFARI_PACKAGES
      );

      const nextPricing = publicCloud?.pricingConfig ?? data?.pricingConfig;
      if (nextPricing && typeof nextPricing === 'object') {
        setPricingConfig(nextPricing);
      }
      const nextTicketDesign = publicCloud?.ticketDesign ?? data?.ticketDesign;
      if (nextTicketDesign && typeof nextTicketDesign === 'object') {
        setTicketDesign(nextTicketDesign);
      }

      const deletedEventSet = new Set([
        ...mergedMeta.deletedEventIds,
        ...STARTER_UNAUTHORED_EVENT_IDS,
      ]);
      const mergedEvents = mergeIncomingEventsLists(
        Array.isArray(data?.incomingEvents) ? data.incomingEvents : [],
        Array.isArray(publicCloud?.incomingEvents) ? publicCloud.incomingEvents : [],
        deletedEventSet,
        kickedOrganizerIdsRef.current
      );
      setIncomingEvents(mergedEvents);

      const deletedOfferSet = new Set([
        ...mergedMeta.deletedOfferIds,
        ...STARTER_UNAUTHORED_OFFER_IDS,
      ]);
      const srvAnnouncements = (
        Array.isArray(data?.offerAnnouncements) ? data.offerAnnouncements : []
      ).filter((a) => !deletedOfferSet.has(a.id));
      const annMap = new Map<string, OfferAnnouncement>(
        srvAnnouncements.map((a) => [a.id, a])
      );
      if (Array.isArray(publicCloud?.organizerOffers) && publicCloud.organizerOffers.length > 0) {
        for (const off of publicCloud.organizerOffers) {
          const isAuthorized =
            off.active !== false &&
            (!off.organizerId ? off.approvalStatus !== 'rejected' : off.approvalStatus === 'approved');
          if (isAuthorized && !deletedOfferSet.has(off.id) && !annMap.has(off.id)) {
            annMap.set(off.id, {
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
        }
      }
      for (const pkg of resolvedPackages) {
        if (
          !STARTER_PACKAGE_IDS.includes(pkg.id) &&
          !deletedPkgSet.has(pkg.id) &&
          pkg.createdAt &&
          !annMap.has(pkg.id)
        ) {
          annMap.set(pkg.id, {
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
      }
      const mergedAnnouncements = Array.from(annMap.values()).sort(
        (a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0)
      );
      setOfferAnnouncements(mergedAnnouncements);

      if (!initialHydrationDoneRef.current) {
        knownEventIdsRef.current = new Set(
          mergedEvents
            .filter((ev) => (!ev.organizerId ? ev.approvalStatus !== 'rejected' : ev.approvalStatus === 'approved'))
            .map((ev) => ev.id)
        );
        knownOfferIdsRef.current = new Set(mergedAnnouncements.map((o) => o.id));
        initialHydrationDoneRef.current = true;
      }

      const revMap = new Map<string, TripReview>();
      for (const rev of Array.isArray(data?.reviews) ? data.reviews : []) revMap.set(rev.id, rev);
      for (const rev of Array.isArray(publicCloud?.reviews) ? publicCloud.reviews : []) {
        if (!revMap.has(rev.id)) revMap.set(rev.id, rev);
      }
      setReviews(Array.from(revMap.values()));

      const nextPaySettings = publicCloud?.paymentSettings ?? data?.paymentSettings;
      if (nextPaySettings && typeof nextPaySettings === 'object') {
        setPaymentSettings(nextPaySettings);
      }
      const nextContactDesk = publicCloud?.contactDesk ?? data?.contactDesk;
      if (nextContactDesk && typeof nextContactDesk === 'object') {
        setContactDesk(nextContactDesk);
      }
      if (data) {
        setOwnerClaimRequired(Boolean(data.ownerClaimRequired));
      }

      const fbUser = getFirebaseCurrentUser();
      const verifiedFbUid = fbUser?.emailVerified ? fbUser.uid : null;
      setCloudConnected(Boolean(verifiedFbUid));

      if (data && data.authenticated && data.traveler) {
        const effectiveToken = token || verifiedFbUid;
        if (!token && effectiveToken) {
          setAuthToken(effectiveToken);
        }
        setUserRole(data.role ?? null);
        setOrganizerProfile(data.organizer ?? null);
        setOrganizers(Array.isArray(data.organizers) ? data.organizers : []);
        setInvitedClients(Array.isArray(data.invitedClients) ? data.invitedClients : []);
        setTraveler(data.traveler);
        setAccounts(Array.isArray(data.accounts) ? data.accounts : []);
        setBookings(Array.isArray(data.bookings) ? data.bookings : []);
        const nextInquiries = Array.isArray(data.inquiries) ? data.inquiries : [];
        const nextChats = Array.isArray(data.chatMessages) ? data.chatMessages : [];
        setInquiries(nextInquiries);
        setChatMessages(nextChats);
        setTickets(Array.isArray(data.tickets) ? data.tickets : []);
        setScannerDevices(Array.isArray(data.scannerDevices) ? data.scannerDevices : []);
        setSavedTicketDesigns(
          Array.isArray(publicCloud?.savedTicketDesigns) && publicCloud.savedTicketDesigns.length > 0
            ? publicCloud.savedTicketDesigns
            : Array.isArray(data.savedTicketDesigns)
              ? data.savedTicketDesigns
              : []
        );
        setCoOwners(Array.isArray(data.coOwners) ? data.coOwners : []);
        setPartners(Array.isArray(data.partners) ? data.partners : []);
        if (Array.isArray(publicCloud?.organizerOffers) && publicCloud.organizerOffers.length > 0) {
          const offMap = new Map<string, OrganizerTripOffer>();
          for (const o of Array.isArray(data.organizerOffers) ? data.organizerOffers : []) {
            if (!deletedOfferSet.has(o.id)) offMap.set(o.id, o);
          }
          for (const o of publicCloud.organizerOffers) {
            const isPublicReady = !o.organizerId || o.approvalStatus === 'approved';
            if (
              !deletedOfferSet.has(o.id) &&
              !offMap.has(o.id) &&
              (data.role === 'owner' || isPublicReady)
            ) {
              offMap.set(o.id, o);
            }
          }
          setOrganizerOffers(Array.from(offMap.values()));
        } else {
          setOrganizerOffers(
            (Array.isArray(data.organizerOffers) ? data.organizerOffers : []).filter(
              (o) => !deletedOfferSet.has(o.id)
            )
          );
        }
        setPayments(Array.isArray(data.payments) ? data.payments : []);
        seenAlertIdsRef.current = new Set([
          ...nextInquiries.map((i) => i.id),
          ...nextChats.map((c) => c.id),
        ]);

        if (data.role === 'owner' && verifiedFbUid && effectiveToken) {
          void syncOwnerWithFirestoreCloud(effectiveToken).catch(() => {});
        }
      } else if (data && (!token || !data.authenticated)) {
        setAuthToken(null);
        setUserRole(null);
        setOrganizerProfile(null);
        setOrganizers([]);
        setInvitedClients([]);
        setTraveler(null);
        setAccounts([]);
        setBookings([]);
        setInquiries([]);
        setChatMessages([]);
        setTickets([]);
        setScannerDevices([]);
        setSavedTicketDesigns([]);
        setCoOwners([]);
        setPartners([]);
        setOrganizerOffers([]);
        setPayments([]);
      }
    },
    [mergeIncomingEventsLists, syncOwnerWithFirestoreCloud]
  );

  useEffect(() => {
    hydrateFromServer(null).catch(() => {
      // Fall back to static initial catalog if Firestore is momentarily unavailable
    });
    const unsubscribeAuth = subscribeFirebaseAuthState((fbUser) => {
      const nextUid = fbUser && fbUser.emailVerified ? fbUser.uid : null;
      hydrateFromServer(nextUid).catch(() => {});
    });
    return () => {
      unsubscribeAuth();
    };
  }, [hydrateFromServer]);

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    try {
      unsubscribe = subscribePublicIncomingEvents((cloudEvents) => {
        const deletedIds = new Set([
          ...catalogMetaRef.current.deletedEventIds,
          ...STARTER_UNAUTHORED_EVENT_IDS,
        ]);
        setIncomingEvents((prev) =>
          mergeIncomingEventsLists(prev, cloudEvents, deletedIds, kickedOrganizerIdsRef.current)
        );
      });
    } catch {
      // Ignore transient Firestore listener initialization errors
    }
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [mergeIncomingEventsLists]);

  // Handle direct ticket pass links (?pass=...), scanner pairing links (?scanner=...), and organiser invite links (?invite=...)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const passToken = params.get('pass')?.trim();
    const scannerCode = params.get('scanner')?.trim();
    const scannerKey = params.get('key')?.trim();
    const inviteParam = params.get('invite')?.trim();

    if (passToken) {
      setPassModalOpen(true);
      setPassModalLoading(true);
      setPassModalError('');
      fetchPublicTicketPassApi(passToken)
        .then((res) => {
          if (!res || typeof res !== 'object' || !res.pass) {
            setPassModalError('Ticket pass not found.');
            setPassModalData(null);
            return;
          }
          setPassModalData(res.pass);
          if (res.design && typeof res.design === 'object') {
            setPassModalDesign(res.design);
          }
        })
        .catch((err) => {
          setPassModalError(getFriendlyUserErrorMessage(err, 'Ticket pass not found.'));
          setPassModalData(null);
        })
        .finally(() => setPassModalLoading(false));
    } else if (scannerCode) {
      if (scannerCode !== '1' && scannerKey) {
        setInitialPairCode(scannerCode.toUpperCase());
        setInitialPairKey(scannerKey.toUpperCase());
      }
      setScannerOpen(true);
      window.history.replaceState(
        {},
        '',
        `${window.location.pathname}${window.location.hash || ''}`
      );
    } else if (inviteParam) {
      const cleanCode = inviteParam.toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      if (cleanCode) {
        setActiveInviteCode(cleanCode);
        lookupInviteCodeApi(cleanCode)
          .then((res) => {
            if (!res || typeof res !== 'object' || !res.organizer) return;
            setInviteLookup(res);
            setActiveInviteCode(res.organizer.inviteCode);
            setConfirmationToast(
              `Invitation code ${res.organizer.inviteCode} applied — reserve a spot directly with ${res.organizer.businessName}.`
            );
            navigateToPage('organisers');
          })
          .catch(() => {});
      }
      window.history.replaceState(
        {},
        '',
        `${window.location.pathname}${window.location.hash || ''}`
      );
    }
  }, [navigateToPage]);

  useEffect(() => {
    if (!authToken) return;
    const pollInterval = window.setInterval(async () => {
      if (isFirestoreWriteCooldownActive()) return;
      try {
        if (authToken && isOwner) {
          const ownerData = await fetchOwnerDataApi(authToken);
          if (!ownerData || typeof ownerData !== 'object') return;
          if (Array.isArray(ownerData.accounts)) setAccounts(ownerData.accounts);
          if (Array.isArray(ownerData.bookings)) setBookings(ownerData.bookings);
          if (Array.isArray(ownerData.inquiries)) setInquiries(ownerData.inquiries);
          if (Array.isArray(ownerData.chatMessages)) setChatMessages(ownerData.chatMessages);
          if (Array.isArray(ownerData.tickets)) setTickets(ownerData.tickets);
          if (Array.isArray(ownerData.scannerDevices)) setScannerDevices(ownerData.scannerDevices);
          if (ownerData.ticketDesign && typeof ownerData.ticketDesign === 'object') {
            setTicketDesign((prev) =>
              JSON.stringify(prev) === JSON.stringify(ownerData.ticketDesign)
                ? prev
                : ownerData.ticketDesign!
            );
          }
          if (Array.isArray(ownerData.savedTicketDesigns)) {
            setSavedTicketDesigns((prev) =>
              JSON.stringify(prev) === JSON.stringify(ownerData.savedTicketDesigns)
                ? prev
                : ownerData.savedTicketDesigns!
            );
          }
          if (Array.isArray(ownerData.incomingEvents)) {
            setIncomingEvents((prev) =>
              JSON.stringify(prev) === JSON.stringify(ownerData.incomingEvents)
                ? prev
                : ownerData.incomingEvents!
            );
          }
          if (Array.isArray(ownerData.coOwners)) {
            setCoOwners((prev) =>
              JSON.stringify(prev) === JSON.stringify(ownerData.coOwners)
                ? prev
                : ownerData.coOwners!
            );
          }
          if (Array.isArray(ownerData.partners)) {
            setPartners((prev) =>
              JSON.stringify(prev) === JSON.stringify(ownerData.partners)
                ? prev
                : ownerData.partners!
            );
          }
          if (Array.isArray(ownerData.organizerOffers)) {
            setOrganizerOffers((prev) =>
              JSON.stringify(prev) === JSON.stringify(ownerData.organizerOffers)
                ? prev
                : ownerData.organizerOffers!
            );
          }
          if (Array.isArray(ownerData.organizers)) {
            setOrganizers((prev) =>
              JSON.stringify(prev) === JSON.stringify(ownerData.organizers)
                ? prev
                : ownerData.organizers!
            );
          }
          if (Array.isArray(ownerData.offerAnnouncements)) {
            setOfferAnnouncements((prev) =>
              JSON.stringify(prev) === JSON.stringify(ownerData.offerAnnouncements)
                ? prev
                : ownerData.offerAnnouncements!
            );
          }
          if (Array.isArray(ownerData.reviews)) {
            setReviews((prev) =>
              JSON.stringify(prev) === JSON.stringify(ownerData.reviews)
                ? prev
                : ownerData.reviews!
            );
          }
          if (Array.isArray(ownerData.payments)) {
            setPayments((prev) =>
              JSON.stringify(prev) === JSON.stringify(ownerData.payments)
                ? prev
                : ownerData.payments!
            );
          }
          if (ownerData.paymentSettings && typeof ownerData.paymentSettings === 'object') {
            setPaymentSettings((prev) =>
              JSON.stringify(prev) === JSON.stringify(ownerData.paymentSettings)
                ? prev
                : ownerData.paymentSettings!
            );
          }

          const pollInquiries = Array.isArray(ownerData.inquiries) ? ownerData.inquiries : [];
          const pollChats = Array.isArray(ownerData.chatMessages) ? ownerData.chatMessages : [];
          const freshBooking = pollInquiries.find(
            (inq) => !inq.read && !seenAlertIdsRef.current.has(inq.id)
          );
          if (
            freshBooking &&
            typeof window !== 'undefined' &&
            'Notification' in window &&
            window.Notification.permission === 'granted'
          ) {
            try {
              new window.Notification(`${freshBooking.inquiryType || 'Alert'}: ${freshBooking.name}`, {
                body: freshBooking.destination,
              });
            } catch {
              // Ignore restricted frame notification errors
            }
          }

          seenAlertIdsRef.current = new Set([
            ...pollInquiries.map((i) => i.id),
            ...pollChats.map((c) => c.id),
          ]);
        } else if (authToken && isOrganizer) {
          try {
            const orgData = await fetchOrganizerDataApi(authToken);
            if (!orgData || typeof orgData !== 'object') return;
            if (orgData.organizer) setOrganizerProfile(orgData.organizer);
            if (Array.isArray(orgData.invitedClients)) setInvitedClients(orgData.invitedClients);
            if (Array.isArray(orgData.chatMessages)) setChatMessages(orgData.chatMessages);
            if (Array.isArray(orgData.bookings)) setBookings(orgData.bookings);
            if (Array.isArray(orgData.tickets)) setTickets(orgData.tickets);

            const data = await bootstrapApp(authToken).catch(() => null);
            if (!data || typeof data !== 'object') return;

            const nextPkgs =
              Array.isArray(data.packages) && data.packages.length > 0
                ? data.packages
                : SAFARI_PACKAGES;
            setPackages((prev) =>
              JSON.stringify(prev) === JSON.stringify(nextPkgs) ? prev : nextPkgs
            );
            if (data.pricingConfig && typeof data.pricingConfig === 'object') {
              setPricingConfig((prev) =>
                JSON.stringify(prev) === JSON.stringify(data.pricingConfig) ? prev : data.pricingConfig
              );
            }
            if (Array.isArray(data.incomingEvents)) {
              setIncomingEvents((prev) =>
                JSON.stringify(prev) === JSON.stringify(data.incomingEvents)
                  ? prev
                  : data.incomingEvents!
              );
            }
            if (Array.isArray(data.organizerOffers)) {
              setOrganizerOffers((prev) =>
                JSON.stringify(prev) === JSON.stringify(data.organizerOffers)
                  ? prev
                  : data.organizerOffers!
              );
            }
            if (Array.isArray(data.offerAnnouncements)) {
              setOfferAnnouncements((prev) =>
                JSON.stringify(prev) === JSON.stringify(data.offerAnnouncements)
                  ? prev
                  : data.offerAnnouncements!
              );
            }
            if (Array.isArray(orgData.reviews) || Array.isArray(data.reviews)) {
              setReviews(orgData.reviews ?? data.reviews ?? []);
            }
          } catch (err) {
            const errCode = (err as Error & { code?: string })?.code;
            if (errCode === 'ORGANIZER_KICKED' || errCode === 'ORGANIZER_REMOVED') {
              setAuthToken(null);
              setUserRole(null);
              setOrganizerProfile(null);
              setInvitedClients([]);
              setTraveler(null);
              setBookings([]);
              setTickets([]);
              setOrganizerOffers([]);
              setOrganizerDashboardOpen(false);
              setConfirmationToast(
                getFriendlyUserErrorMessage(
                  err,
                  'Your Trip Organiser access was revoked by the Owner.'
                )
              );
            }
          }
        } else {
          const data = await bootstrapApp(authToken).catch(() => null);
          if (!data || typeof data !== 'object') return;
          const nextPkgs =
            Array.isArray(data.packages) && data.packages.length > 0
              ? data.packages
              : SAFARI_PACKAGES;
          setPackages((prev) =>
            JSON.stringify(prev) === JSON.stringify(nextPkgs) ? prev : nextPkgs
          );
          if (data.pricingConfig && typeof data.pricingConfig === 'object') {
            setPricingConfig((prev) =>
              JSON.stringify(prev) === JSON.stringify(data.pricingConfig) ? prev : data.pricingConfig
            );
          }
          if (data.ticketDesign && typeof data.ticketDesign === 'object') {
            setTicketDesign((prev) =>
              JSON.stringify(prev) === JSON.stringify(data.ticketDesign)
                ? prev
                : data.ticketDesign!
            );
          }
          if (Array.isArray(data.incomingEvents)) {
            setIncomingEvents((prev) =>
              JSON.stringify(prev) === JSON.stringify(data.incomingEvents)
                ? prev
                : data.incomingEvents!
            );
          }
          if (Array.isArray(data.offerAnnouncements)) {
            setOfferAnnouncements((prev) =>
              JSON.stringify(prev) === JSON.stringify(data.offerAnnouncements)
                ? prev
                : data.offerAnnouncements!
            );
          }
          if (Array.isArray(data.reviews)) {
            setReviews((prev) =>
              JSON.stringify(prev) === JSON.stringify(data.reviews) ? prev : data.reviews!
            );
          }
          if (data.paymentSettings && typeof data.paymentSettings === 'object') {
            setPaymentSettings((prev) =>
              JSON.stringify(prev) === JSON.stringify(data.paymentSettings)
                ? prev
                : data.paymentSettings!
            );
          }
          if (data.authenticated) {
            if (Array.isArray(data.bookings)) setBookings(data.bookings);
            if (Array.isArray(data.chatMessages)) setChatMessages(data.chatMessages);
            if (Array.isArray(data.tickets)) setTickets(data.tickets);
            if (Array.isArray(data.payments)) {
              setPayments(data.payments);
            }
            if (Array.isArray(data.organizerOffers)) {
              setOrganizerOffers((prev) =>
                JSON.stringify(prev) === JSON.stringify(data.organizerOffers)
                  ? prev
                  : data.organizerOffers!
              );
            }
          } else {
            setOrganizerOffers([]);
            setPayments([]);
          }
        }
      } catch {
        // Ignore transient background refresh failures
      }
    }, 30_000);

    return () => window.clearInterval(pollInterval);
  }, [authToken, isOwner, isOrganizer]);

  const scrollToSection = (sectionId: string) => {
    const targetPage = SECTION_TO_PAGE[sectionId] ?? 'home';
    navigateToPage(targetPage);
  };

  const handleBookAdventureHero = () => {
    setPackageMode('adventures');
    setActiveCategory('All');
    navigateToPage('packages');
  };

  const handleBookTripHero = () => {
    setPackageMode('trips');
    setActiveCategory('All');
    navigateToPage('packages');
  };

  const handleSelectHighlight = (mode: PackageMode, category: SafariCategory) => {
    setPackageMode(mode);
    setActiveCategory(category);
    navigateToPage('packages');
  };

  const handleDismissEventNotification = (eventId: string) => {
    setDismissedEventAlertIds((prev) => (prev.includes(eventId) ? prev : [...prev, eventId]));
  };

  const handleDismissOfferAnnouncement = (offerId: string) => {
    setDismissedOfferAlertIds((prev) => (prev.includes(offerId) ? prev : [...prev, offerId]));
  };

  const handleDismissAllEventNotifications = () => {
    const eventIds = activeAlertEvents.map((e) => e.id);
    if (eventIds.length > 0) {
      setDismissedEventAlertIds((prev) => Array.from(new Set([...prev, ...eventIds])));
    }
    const offerIds = unseenOfferAnnouncements.map((o) => o.id);
    if (offerIds.length > 0) {
      setDismissedOfferAlertIds((prev) => Array.from(new Set([...prev, ...offerIds])));
    }
  };

  const handleViewEventNotification = (ev: IncomingEvent) => {
    handleDismissEventNotification(ev.id);
    if (ev.eventType === 'trip') {
      setPackageMode('trips');
      setActiveCategory('All');
      navigateToPage('packages');
    } else {
      setFocusedEventQuery(ev.title);
      navigateToPage('events');
    }
  };

  const handleViewOfferAnnouncement = (offer: OfferAnnouncement) => {
    handleDismissOfferAnnouncement(offer.id);
    if (offer.sourceType === 'package' || offer.offerType === 'trip') {
      setPackageMode(offer.offerType === 'trip' ? 'trips' : 'adventures');
      setActiveCategory('All');
      navigateToPage('packages');
      return;
    }
    if (traveler) {
      setFocusedOfferQuery(offer.title);
      navigateToPage('organisers');
    } else {
      setSignInInitialTab('account');
      setSignInOpen(true);
      setConfirmationToast(
        `Sign in to book "${offer.title}" hosted by Trip Organiser ${offer.organizerName}.`
      );
    }
  };

  const handleOpenBookModal = (pkg?: SafariPackage) => {
    const defaultPkg =
      pkg ??
      packages.find((p) =>
        packageMode === 'trips' ? p.packageType === 'trip' : p.packageType === 'adventure'
      ) ??
      packages[0];
    setSelectedPackage(defaultPkg);
    setModalMode('book');
  };

  const handleInspectItinerary = (pkg: SafariPackage) => {
    setSelectedPackage(pkg);
    setModalMode('itinerary');
  };

  const handleOpenAddPackage = (type: PackageType) => {
    if (!isOwner) return;
    setEditingPackage(null);
    setPrefillBeach(null);
    setEditorInitialType(type);
    setEditorOpen(true);
  };

  const handleOpenAddPackageWithBeach = (beach: UgandaBeachDirectoryItem) => {
    if (!isOwner) return;
    setEditingPackage(null);
    setPrefillBeach(beach);
    setEditorInitialType('trip');
    setEditorOpen(true);
  };

  const handleOpenEditPackage = (pkg: SafariPackage) => {
    if (!isOwner) return;
    setEditingPackage(pkg);
    setPrefillBeach(null);
    setEditorInitialType(pkg.packageType);
    setEditorOpen(true);
  };

  const handleSavePackage = async (pkg: SafariPackage) => {
    if (!isOwner || !authToken) return;
    try {
      const isEditingExisting = Boolean(editingPackage);
      const { package: savedPkg, notifiedClientsCount = 0 } = await savePackageApi(authToken, pkg);
      setPackages((prev) => {
        const exists = prev.some((p) => p.id === savedPkg.id);
        if (exists) {
          return prev.map((p) => (p.id === savedPkg.id ? savedPkg : p));
        }
        return [savedPkg, ...prev];
      });
      catalogMetaRef.current.deletedPackageIds = catalogMetaRef.current.deletedPackageIds.filter(
        (pid) => pid !== savedPkg.id
      );
      void syncPackageToFirestore(savedPkg).catch(() => {});
      void saveSiteConfigDocToFirestore(
        'catalogMeta',
        buildCatalogMetaForFirestore(coOwners) as unknown as Record<string, unknown>
      ).catch(() => {});

      if (!isEditingExisting && !STARTER_PACKAGE_IDS.includes(savedPkg.id)) {
        const annItem: OfferAnnouncement = {
          id: savedPkg.id,
          title: savedPkg.title,
          offerType: savedPkg.packageType,
          organizerName: savedPkg.organizerName || 'SIK Safaris',
          destination: savedPkg.region,
          country: savedPkg.country || 'Uganda',
          departureDate: savedPkg.bestSeason,
          durationLabel: `${savedPkg.durationDays} ${savedPkg.durationDays === 1 ? 'Day' : 'Days'}`,
          pricePerPersonUsd: savedPkg.pricePerPersonUsd,
          priceCurrency: savedPkg.priceCurrency,
          priceAmount: savedPkg.priceAmount,
          imageUrl: savedPkg.imageUrl,
          summary: savedPkg.summary,
          organizerId: savedPkg.organizerId,
          organiserId: savedPkg.organiserId || savedPkg.organizerId,
          sourceType: 'package',
          createdAt: savedPkg.createdAt || new Date().toISOString(),
        };
        knownOfferIdsRef.current.add(annItem.id);
        setOfferAnnouncements((prev) =>
          prev.some((a) => a.id === annItem.id)
            ? prev.map((a) => (a.id === annItem.id ? annItem : a))
            : [annItem, ...prev]
        );
        setLiveNewOfferIds((prev) => (prev.includes(annItem.id) ? prev : [annItem.id, ...prev]));
      }

      setPackageMode(savedPkg.packageType === 'trip' ? 'trips' : 'adventures');
      setActiveCategory('All');
      setEditorOpen(false);
      setEditingPackage(null);
      setPrefillBeach(null);
      setConfirmationToast(
        isEditingExisting
          ? `${savedPkg.title} has been updated in ${
              savedPkg.packageType === 'trip' ? 'Trips · Uganda Beaches' : 'Adventures · East Africa'
            }.`
          : `${savedPkg.title} added to ${
              savedPkg.packageType === 'trip' ? 'Beach Trips' : 'Adventures'
            } — clients notified${
              notifiedClientsCount > 0 ? ` (${notifiedClientsCount} registered)` : ''
            }.`
      );
    } catch (err) {
      setConfirmationToast(getFriendlyUserErrorMessage(err, 'Could not save package.'));
    }
  };

  const handleDeletePackage = async (id: string) => {
    if (!isOwner || !authToken) return;
    try {
      await deletePackageApi(authToken, id);
      setPackages((prev) => prev.filter((p) => p.id !== id));
      if (!catalogMetaRef.current.deletedPackageIds.includes(id)) {
        catalogMetaRef.current.deletedPackageIds = [...catalogMetaRef.current.deletedPackageIds, id];
      }
      void deletePackageFromFirestore(id).catch(() => {});
      void saveSiteConfigDocToFirestore(
        'catalogMeta',
        buildCatalogMetaForFirestore(coOwners) as unknown as Record<string, unknown>
      ).catch(() => {});
      setEditorOpen(false);
      setEditingPackage(null);
      setConfirmationToast('Package removed from your catalog.');
    } catch (err) {
      setConfirmationToast(getFriendlyUserErrorMessage(err, 'Could not delete package.'));
    }
  };

  const handleSaveAllPricing = async (
    updatedPackages: SafariPackage[],
    updatedConfig: OwnerPricingConfig
  ) => {
    if (!isOwner || !authToken) return;
    try {
      await savePricingApi(authToken, updatedPackages, updatedConfig);
      setPackages(updatedPackages);
      setPricingConfig(updatedConfig);
      void Promise.all([
        saveSiteConfigDocToFirestore(
          'pricing',
          updatedConfig as unknown as Record<string, unknown>
        ),
        ...updatedPackages.map((p) => syncPackageToFirestore(p)),
      ]).catch(() => {});
      setOwnerPricingOpen(false);
      setConfirmationToast('Owner pricing, stay tier rates, and currency rates updated.');
    } catch (err) {
      setConfirmationToast(getFriendlyUserErrorMessage(err, 'Could not update pricing.'));
    }
  };

  const handlePaymentCompleted = useCallback((result: PaymentCheckoutResult) => {
    setPayments((prev) => {
      const exists = prev.some((p) => p.id === result.payment.id);
      return exists
        ? prev.map((p) => (p.id === result.payment.id ? result.payment : p))
        : [result.payment, ...prev];
    });
    void syncPaymentToFirestore(result.payment).catch(() => {});
    if (result.booking) {
      setBookings((prev) => {
        const exists = prev.some((b) => b.id === result.booking!.id);
        return exists
          ? prev.map((b) => (b.id === result.booking!.id ? result.booking! : b))
          : [result.booking!, ...prev];
      });
      void syncBookingToFirestore(result.booking).catch(() => {});
    }
    if (result.ticket) {
      setTickets((prev) => {
        const exists = prev.some((t) => t.id === result.ticket!.id);
        return exists
          ? prev.map((t) => (t.id === result.ticket!.id ? result.ticket! : t))
          : [result.ticket!, ...prev];
      });
      void syncTicketToFirestore(result.ticket).catch(() => {});
    }
    if (result.organizer) {
      setOrganizers((prev) =>
        prev.map((o) => (o.id === result.organizer!.id ? result.organizer! : o))
      );
      setOrganizerProfile((prev) =>
        prev && prev.id === result.organizer!.id ? result.organizer! : prev
      );
      void syncOrganizerToFirestore(result.organizer).catch(() => {});
    }
    setConfirmationToast(
      result.payment.status === 'completed'
        ? `Payment ${result.payment.receiptNumber} confirmed & approved! ${
            result.ticket ? `QR ticket ${result.ticket.ticketCode} issued.` : ''
          }`
        : result.payment.status === 'failed'
        ? `Payment ${result.payment.receiptNumber} was declined.`
        : result.payment.status === 'refunded'
        ? `Payment ${result.payment.receiptNumber} marked as refunded.`
        : `Payment ${result.payment.receiptNumber} submitted — Owner will verify & confirm before approving.`
    );
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const flwPaymentId = params.get('flw_payment_id')?.trim();
    const flwTxId = params.get('transaction_id')?.trim();
    const stripeSessionId = params.get('stripe_session_id')?.trim();
    const stripePayId = params.get('pay_id')?.trim();

    if ((flwPaymentId && flwTxId) || (stripeSessionId && stripePayId)) {
      setConfirmationToast(
        'Hosted Flutterwave/Stripe gateway verification requires a backend server. Complete payment via MTN MoMo, Airtel Money, Card verification, or Bank Transfer inside your account.'
      );
      window.history.replaceState(
        {},
        '',
        `${window.location.pathname}${window.location.hash || ''}`
      );
    }
  }, []);

  const handleConfirmBooking = async (
    booking: TripBooking,
    options?: { payNow?: boolean }
  ) => {
    try {
      const {
        booking: savedBooking,
        notification,
        checkoutToken,
      } = await createBookingApi(authToken, booking);
      if (checkoutToken) {
        bookingCheckoutTokensRef.current[savedBooking.id] = checkoutToken;
      }
      setBookings((prev) => [savedBooking, ...prev]);
      if (isOwner) {
        setInquiries((prev) => [notification, ...prev]);
      }
      void syncBookingToFirestore(savedBooking).catch(() => {});
      void syncInquiryToFirestore(notification).catch(() => {});

      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        window.Notification.permission === 'granted'
      ) {
        try {
          new window.Notification(`New Booking: ${savedBooking.reference}`, {
            body: `${savedBooking.travelerName} booked ${savedBooking.packageTitle} (${savedBooking.guests} guests).`,
          });
        } catch {
          // Ignore browser notification errors in restricted frames
        }
      }

      setModalMode(null);
      if (activeInviteCode) {
        lookupInviteCodeApi(activeInviteCode)
          .then((res) => {
            if (res && typeof res === 'object') setInviteLookup(res);
          })
          .catch(() => {});
      }

      if (options?.payNow !== false && !isOwner) {
        setPaymentModalTarget({
          kind: 'booking',
          booking: savedBooking,
          checkoutToken,
        });
        setConfirmationToast(
          `Booking ${savedBooking.reference} created — complete payment inside SIK Safaris below.`
        );
      } else {
        setConfirmationToast(
          `Booking request ${savedBooking.reference} saved for ${savedBooking.packageTitle}. ${
            isOwner ? 'Clients complete payments inside their account.' : 'You can pay anytime inside your account or Bookings.'
          }`
        );
        scrollToSection('bookings-section');
      }
    } catch (err) {
      setConfirmationToast(getFriendlyUserErrorMessage(err, 'Could not submit booking.'));
    }
  };

  const handlePayBooking = (booking: TripBooking) => {
    if (isOwner) {
      setOwnerPaymentsOpen(true);
      setConfirmationToast(
        'Payments are completed in client accounts. Use the Owner Payment Desk to confirm or decline payments.'
      );
      return;
    }
    setPaymentModalTarget({
      kind: 'booking',
      booking,
      checkoutToken: bookingCheckoutTokensRef.current[booking.id],
    });
  };

  const handleViewPaymentReceipt = (booking: TripBooking) => {
    const matchedPayments = payments.filter((p) => p.bookingId === booking.id);
    const payment =
      matchedPayments.find((p) => p.status === 'completed') ?? matchedPayments[0];
    if (!payment) {
      setPaymentModalTarget({
        kind: 'booking',
        booking,
        checkoutToken: bookingCheckoutTokensRef.current[booking.id],
      });
      return;
    }
    const ticket = tickets.find((t) => t.bookingId === booking.id);
    setPaymentModalTarget({
      kind: 'receipt',
      payment,
      ticket,
    });
  };

  const handleSaveOwnerPaymentSettings = async (payload: Partial<OwnerPaymentSettings>) => {
    if (!isOwner || !authToken) throw new Error('Owner sign-in required.');
    const res = await updateOwnerPaymentSettingsApi(authToken, payload);
    setPaymentSettings(res.paymentSettings);
    void saveSiteConfigDocToFirestore(
      'paymentSettings',
      res.paymentSettings as unknown as Record<string, unknown>
    ).catch(() => {});
    setConfirmationToast('Saved receiving accounts & in-site payment settings.');
  };

  const handleUpdateOwnerPaymentStatus = async (
    paymentId: string,
    status: Extract<SitePaymentStatus, 'completed' | 'refunded' | 'failed'>,
    verificationNote?: string
  ) => {
    if (!isOwner || !authToken) throw new Error('Owner sign-in required.');
    const res = await updateOwnerPaymentStatusApi(authToken, paymentId, status, verificationNote);
    handlePaymentCompleted(res);
  };

  const handleOwnerConfirmBooking = async (id: string) => {
    if (!isOwner || !authToken) return;
    try {
      const { booking: updated } = await confirmBookingApi(authToken, id);
      setBookings((prev) => prev.map((b) => (b.id === id ? updated : b)));
      void syncBookingToFirestore(updated, `local_${toFirestoreDocId(updated.id)}`).catch(() => {});
      setConfirmationToast(
        `Payment verified — ${updated.reference} (${updated.packageTitle}) is now Confirmed.`
      );
    } catch (err) {
      setConfirmationToast(getFriendlyUserErrorMessage(err, 'Could not confirm booking.'));
    }
  };

  const handleCancelBooking = async (id: string) => {
    if (!authToken) return;
    try {
      const { booking: updated } = await cancelBookingApi(authToken, id);
      setBookings((prev) => prev.map((b) => (b.id === id ? updated : b)));
      void syncBookingToFirestore(updated).catch(() => {});
    } catch (err) {
      setConfirmationToast(getFriendlyUserErrorMessage(err, 'Could not cancel booking.'));
    }
  };

  const handleDeleteBooking = async (id: string) => {
    if (!authToken) return;
    try {
      await deleteBookingApi(authToken, id);
      setBookings((prev) => prev.filter((b) => b.id !== id));
      void deleteBookingFromFirestore(id).catch(() => {});
    } catch (err) {
      setConfirmationToast(getFriendlyUserErrorMessage(err, 'Could not remove booking.'));
    }
  };

  const handleAuthenticate = async (payload: {
    mode: 'signin' | 'signup' | 'profile';
    name: string;
    email: string;
    phone: string;
    whatsapp: string;
    avatarUrl: string;
    password: string;
    acceptedPolicies: boolean;
    keepSignedIn?: boolean;
    silent?: boolean;
    portal?: 'traveler' | 'organizer';
    inviteCode?: string;
  }) => {
    if (payload.mode === 'profile') {
      if (!authToken) throw new Error('Please sign in again to update your profile.');
      const { traveler: updatedTraveler } = await updateProfileApi(authToken, {
        name: payload.name,
        phone: payload.phone,
        whatsapp: payload.whatsapp,
        avatarUrl: payload.avatarUrl,
      });
      setTraveler(updatedTraveler);
      if (!payload.silent) {
        setConfirmationToast('Your profile has been updated.');
      }
      return;
    }

    const authResult =
      payload.mode === 'signup'
        ? await signUpApi({
            name: payload.name,
            email: payload.email,
            phone: payload.phone,
            whatsapp: payload.whatsapp,
            password: payload.password,
            acceptedPolicies: payload.acceptedPolicies,
            keepSignedIn: payload.keepSignedIn,
            inviteCode: payload.inviteCode,
          })
        : await signInApi({
            email: payload.email,
            password: payload.password,
            name: payload.name,
            phone: payload.phone,
            whatsapp: payload.whatsapp,
            acceptedPolicies: payload.acceptedPolicies,
            keepSignedIn: payload.keepSignedIn,
            portal: payload.portal,
            inviteCode: payload.inviteCode,
          });

    if (authResult.verificationRequired) {
      const msg =
        authResult.message ||
        'Verification email sent. Please open your inbox, verify your email, and then sign in.';
      setConfirmationToast(msg);
      return { verificationRequired: true, message: msg };
    }

    setAuthToken(authResult.token);
    setUserRole(authResult.role);
    setOrganizerProfile(authResult.organizer ?? null);
    setTraveler(authResult.traveler);
    await hydrateFromServer(authResult.token);

    if (authResult.role === 'organizer') {
      setSignInOpen(false);
      setOrganizerDashboardOpen(true);
      setConfirmationToast(
        `Signed in as Trip Organiser (${authResult.organizer?.businessName ?? authResult.traveler.name}). Your Organiser Dashboard is ready.`
      );
      return;
    }

    if (pendingLikeEventId) {
      const targetId = pendingLikeEventId;
      setPendingLikeEventId(null);
      try {
        const likeRes = await toggleEventLikeApi(authResult.token, targetId);
        setIncomingEvents((prev) =>
          prev.map((ev) => (ev.id === targetId ? likeRes.event : ev))
        );
        setConfirmationToast(
          likeRes.liked
            ? `Signed in and liked "${likeRes.event.title}".`
            : `Signed in as ${authResult.traveler.name}.`
        );
        return;
      } catch {
        // Fall through to normal welcome toast
      }
    }

    setConfirmationToast(
      authResult.role === 'owner'
        ? `Signed in as Owner (${authResult.traveler.email}). Manage Prices, Trip Organisers, Clients, Events, and Notifications are now unlocked.`
        : payload.mode === 'signup'
        ? `Welcome ${authResult.traveler.name}! Trip Organisers offers are now unlocked below.`
        : `Signed in as ${authResult.traveler.name}. Trip Organisers offers are available below.`
    );
  };

  const handleFirebaseSocialSignIn = async (
    provider: 'google' | 'apple',
    payload: {
      keepSignedIn: boolean;
      acceptedPolicies: boolean;
      phone?: string;
      whatsapp?: string;
      portal?: 'traveler' | 'organizer';
      inviteCode?: string;
    }
  ) => {
    const providerLabel = provider === 'apple' ? 'Apple ID' : 'Google';
    const firebaseUser =
      provider === 'apple'
        ? await signInWithApplePopup(payload.keepSignedIn)
        : await signInWithGooglePopup(payload.keepSignedIn);
    const apiFn = provider === 'apple' ? appleSignInApi : googleSignInApi;
    const authResult = await apiFn({
      idToken: firebaseUser.idToken,
      acceptedPolicies: payload.acceptedPolicies,
      keepSignedIn: payload.keepSignedIn,
      phone: payload.phone,
      whatsapp: payload.whatsapp,
      portal: payload.portal,
      inviteCode: payload.inviteCode,
      displayName: firebaseUser.name || undefined,
    });

    setAuthToken(authResult.token);
    setUserRole(authResult.role);
    setOrganizerProfile(authResult.organizer ?? null);
    setTraveler(authResult.traveler);
    setCloudConnected(true);

    if (authResult.role === 'client' && authResult.account) {
      void syncClientProfileToFirestore(authResult.account, firebaseUser.uid).catch(() => {});
    } else if (authResult.role === 'organizer' && authResult.organizer) {
      void syncOrganizerToFirestore(authResult.organizer, firebaseUser.uid).catch(() => {});
    } else if (authResult.role === 'owner') {
      const matchingCo = (authResult.coOwners ?? []).find(
        (c) => c.email.toLowerCase() === authResult.traveler.email.toLowerCase()
      );
      if (matchingCo) {
        void syncCoOwnerProfileToFirestore({ ...matchingCo, isCurrentUser: true }).catch(() => {});
      }
    }

    await hydrateFromServer(authResult.token);

    if (authResult.role === 'organizer') {
      setSignInOpen(false);
      setOrganizerDashboardOpen(true);
      setConfirmationToast(
        `Signed in with ${providerLabel} as Trip Organiser (${authResult.organizer?.businessName ?? authResult.traveler.name}).`
      );
      return;
    }

    if (pendingLikeEventId) {
      const targetId = pendingLikeEventId;
      setPendingLikeEventId(null);
      try {
        const likeRes = await toggleEventLikeApi(authResult.token, targetId);
        setIncomingEvents((prev) =>
          prev.map((ev) => (ev.id === targetId ? likeRes.event : ev))
        );
        void syncEventLikeToFirestore(targetId, likeRes.liked, {
          email: authResult.traveler.email,
          name: authResult.traveler.name,
          phone: authResult.traveler.phone,
          whatsapp: authResult.traveler.whatsapp,
          avatarUrl: authResult.traveler.avatarUrl,
        }).catch(() => {});
        void syncIncomingEventToFirestore(likeRes.event).catch(() => {});
        setConfirmationToast(
          likeRes.liked
            ? `Signed in with ${providerLabel} and liked "${likeRes.event.title}".`
            : `Signed in as ${authResult.traveler.name}.`
        );
        return;
      } catch {
        // Fall through to welcome toast
      }
    }

    setConfirmationToast(
      authResult.role === 'owner'
        ? `Signed in with ${providerLabel} as Owner (${authResult.traveler.email}).`
        : `Signed in with ${providerLabel} as ${authResult.traveler.name}.`
    );
  };

  const handleGoogleSignIn = (payload: {
    keepSignedIn: boolean;
    acceptedPolicies: boolean;
    phone?: string;
    whatsapp?: string;
    portal?: 'traveler' | 'organizer';
    inviteCode?: string;
  }) => handleFirebaseSocialSignIn('google', payload);

  const handleAppleSignIn = (payload: {
    keepSignedIn: boolean;
    acceptedPolicies: boolean;
    phone?: string;
    whatsapp?: string;
    portal?: 'traveler' | 'organizer';
    inviteCode?: string;
  }) => handleFirebaseSocialSignIn('apple', payload);

  const handleOrganizerApply = async (payload: {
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
  }): Promise<string> => {
    const res = await organizerApplyApi(payload);
    setConfirmationToast(res.message);
    return res.message;
  };

  const handleRequestPasswordReset = async (email: string) => {
    const res = await forgotPasswordApi(email);
    return { isOwner: res.isOwner, message: res.message };
  };

  const handleChangePassword = async (payload: {
    currentPassword: string;
    newPassword: string;
  }) => {
    if (!authToken) throw new Error('Please sign in first.');
    await changePasswordApi(authToken, payload);
    setConfirmationToast('Your account password has been updated.');
  };

  const handleUnlockClientAccount = async (
    clientId: string,
    options?: { newPassword?: string; generateCode?: boolean; sendResetEmail?: boolean }
  ) => {
    if (!isOwner || !authToken) return;
    const res = await unlockClientAccountApi(authToken, clientId, options);
    setAccounts((prev) => prev.map((acc) => (acc.id === clientId ? res.account : acc)));
    void syncClientProfileToFirestore(
      res.account,
      `local_${toFirestoreDocId(res.account.id)}`
    ).catch(() => {});
    if (options?.sendResetEmail && res.account.email) {
      setConfirmationToast(
        `Unlocked ${res.account.name}'s account and sent a password reset link to ${res.account.email}.`
      );
    } else {
      setConfirmationToast(`Unlocked ${res.account.name}'s account.`);
    }
  };

  const handleLockClientAccount = async (clientId: string) => {
    if (!isOwner || !authToken) return;
    const res = await lockClientAccountApi(authToken, clientId);
    setAccounts((prev) => prev.map((acc) => (acc.id === clientId ? res.account : acc)));
    void syncClientProfileToFirestore(
      res.account,
      `local_${toFirestoreDocId(res.account.id)}`
    ).catch(() => {});
    setConfirmationToast(`Locked ${res.account.name}'s account.`);
  };

  const handleDeleteClientAccount = async (clientId: string) => {
    if (!isOwner || !authToken) return;
    const res = await deleteClientAccountApi(authToken, clientId);
    setAccounts((prev) => prev.filter((acc) => acc.id !== clientId));
    if (!catalogMetaRef.current.deletedClientIds?.includes(clientId)) {
      catalogMetaRef.current.deletedClientIds = [
        ...(catalogMetaRef.current.deletedClientIds ?? []),
        clientId,
      ];
    }
    void deleteClientFromFirestore(clientId).catch(() => {});
    void saveSiteConfigDocToFirestore(
      'catalogMeta',
      buildCatalogMetaForFirestore(coOwners) as unknown as Record<string, unknown>
    ).catch(() => {});
    setConfirmationToast(`Deleted account for ${res.deletedName} (${res.deletedEmail}).`);
  };

  const handleSignOut = () => {
    void signOutApi().catch(() => {});
    void signOutFirebaseAuth();
    setCloudConnected(false);
    setAuthToken(null);
    setUserRole(null);
    setOrganizerProfile(null);
    setOrganizers([]);
    setInvitedClients([]);
    setFocusOrgIdInModal(null);
    setTraveler(null);
    setAccounts([]);
    setBookings([]);
    setInquiries([]);
    setChatMessages([]);
    setTickets([]);
    setScannerDevices([]);
    setSavedTicketDesigns([]);
    setCoOwners([]);
    setPartners([]);
    setOrganizerOffers([]);
    setOwnerPricingOpen(false);
    setOwnerEventsOpen(false);
    setOrganizerOfferModalOpen(false);
    setEditingOrganizerOffer(null);
    setOrganizerDashboardOpen(false);
    setOwnerOrganizersOpen(false);
    setOwnerTicketsOpen(false);
    setEditorOpen(false);
    setChatOpen(false);
    setChatTargetEmail(null);
    setIncomingEvents((prev) =>
      prev.map((ev) => ({ ...ev, likedByMe: false, likes: undefined }))
    );
    setConfirmationToast('Signed out of your account.');
  };

  const handleToggleEventLike = async (eventId: string) => {
    if (!authToken || !traveler) {
      setPendingLikeEventId(eventId);
      setSignInInitialTab('account');
      setSignInOpen(true);
      setConfirmationToast('Please sign in so SIK Safaris can save your like and contact you with event updates.');
      return;
    }

    setLikingEventId(eventId);
    try {
      const res = await toggleEventLikeApi(authToken, eventId);
      setIncomingEvents((prev) =>
        prev.map((ev) => (ev.id === eventId ? res.event : ev))
      );
      void syncEventLikeToFirestore(eventId, res.liked, {
        email: traveler.email,
        name: traveler.name,
        phone: traveler.phone,
        whatsapp: traveler.whatsapp,
        avatarUrl: traveler.avatarUrl,
      }).catch(() => {});
      void syncIncomingEventToFirestore(res.event).catch(() => {});
      setConfirmationToast(
        res.liked
          ? `You liked "${res.event.title}".`
          : `Removed your like from "${res.event.title}".`
      );
    } catch (err) {
      setConfirmationToast(getFriendlyUserErrorMessage(err, 'Could not update event like.'));
    } finally {
      setLikingEventId(null);
    }
  };

  const handleSaveIncomingEvent = async (payload: {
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
  }) => {
    if (!isOwner || !authToken) throw new Error('Owner sign-in required.');
    const res = await saveIncomingEventApi(authToken, payload);
    setIncomingEvents((prev) => {
      const exists = prev.some((ev) => ev.id === res.event.id);
      if (exists) {
        return prev.map((ev) => (ev.id === res.event.id ? res.event : ev));
      }
      return [res.event, ...prev];
    });
    catalogMetaRef.current.deletedEventIds = catalogMetaRef.current.deletedEventIds.filter(
      (eid) => eid !== res.event.id
    );
    void syncIncomingEventToFirestore(res.event).catch(() => {});
    void saveSiteConfigDocToFirestore(
      'catalogMeta',
      buildCatalogMetaForFirestore(coOwners) as unknown as Record<string, unknown>
    ).catch(() => {});
    if (!payload.id) {
      setLiveNewEventIds((prev) => (prev.includes(res.event.id) ? prev : [res.event.id, ...prev]));
    }
    setConfirmationToast(
      payload.id
        ? `Updated ${res.event.eventType === 'trip' ? 'incoming trip' : 'incoming adventure'} "${res.event.title}".`
        : `Posted new ${res.event.eventType === 'trip' ? 'Incoming Trip' : 'Incoming Adventure'} "${res.event.title}" — users notified.`
    );
  };

  const handleDeleteIncomingEvent = async (id: string) => {
    if (!isOwner || !authToken) return;
    await deleteIncomingEventApi(authToken, id);
    setIncomingEvents((prev) => prev.filter((ev) => ev.id !== id));
    if (!catalogMetaRef.current.deletedEventIds.includes(id)) {
      catalogMetaRef.current.deletedEventIds = [...catalogMetaRef.current.deletedEventIds, id];
    }
    void deleteIncomingEventFromFirestore(id).catch(() => {});
    void saveSiteConfigDocToFirestore(
      'catalogMeta',
      buildCatalogMetaForFirestore(coOwners) as unknown as Record<string, unknown>
    ).catch(() => {});
    setConfirmationToast('Removed incoming event.');
  };

  const handleAuthorizeIncomingEvent = async (
    id: string,
    decision: 'approved' | 'rejected'
  ) => {
    if (!isOwner || !authToken) return;
    const res = await authorizeIncomingEventApi(authToken, id, decision);
    setIncomingEvents((prev) => prev.map((ev) => (ev.id === id ? res.event : ev)));
    void syncIncomingEventToFirestore(res.event).catch(() => {});
    if (decision === 'approved') {
      setLiveNewEventIds((prev) => (prev.includes(res.event.id) ? prev : [res.event.id, ...prev]));
      setConfirmationToast(
        `Authorized "${res.event.title}" — it is now live to travelers.`
      );
    } else {
      setConfirmationToast(
        `Rejected "${res.event.title}" — it remains hidden from travelers.`
      );
    }
  };

  const handleInquireIncomingEvent = (ev: IncomingEvent) => {
    const parsedDays =
      typeof ev.durationDays === 'number' && ev.durationDays >= 1
        ? ev.durationDays
        : Number(ev.durationLabel?.match(/(\d+)\s*day/i)?.[1] ?? 1) || 1;
    const matchedPkg: SafariPackage = {
      id: ev.id,
      packageType: ev.eventType,
      title: ev.title,
      country: ev.country || 'Uganda',
      region: ev.location,
      category: ev.eventType === 'trip' ? 'Ssese Islands' : 'Savanna Camping',
      durationDays: parsedDays,
      maxGuests: ev.spotsAvailable ?? 12,
      pricePerPersonUsd: ev.priceUsd ?? (ev.eventType === 'trip' ? 290 : 850),
      priceCurrency: ev.priceCurrency,
      priceAmount: ev.priceAmount,
      bestSeason: ev.eventDate,
      imageUrl: ev.imageUrl,
      imageAlt: ev.title,
      summary: ev.summary || ev.title,
      included:
        ev.pickupPoints && ev.pickupPoints.length > 0
          ? [...ev.highlights, `Pickup: ${ev.pickupPoints.join(', ')}`]
          : ev.highlights,
      itinerary: [],
      organizerId: ev.organizerId,
      organizerName: ev.organizerName || 'SIK Safaris',
      organizerEmail: ev.organizerEmail,
    };
    setSelectedPackage(matchedPkg);
    setModalMode('book');
  };

  const handleSaveOrganizerOffer = async (payload: {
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
  }) => {
    if (!isOwner || !authToken) throw new Error('Owner sign-in required.');
    const res = await saveOrganizerOfferApi(authToken, payload);
    setOrganizerOffers((prev) => {
      const exists = prev.some((o) => o.id === res.offer.id);
      return exists
        ? prev.map((o) => (o.id === res.offer.id ? res.offer : o))
        : [res.offer, ...prev];
    });
    catalogMetaRef.current.deletedOfferIds = catalogMetaRef.current.deletedOfferIds.filter(
      (oid) => oid !== res.offer.id
    );
    void syncOrganizerOfferToFirestore(res.offer).catch(() => {});
    if (!payload.id && res.offer.active !== false) {
      const nextItem: OfferAnnouncement = {
        id: res.offer.id,
        title: res.offer.title,
        offerType: res.offer.offerType,
        organizerName: res.offer.organizerName,
        destination: res.offer.destination,
        country: res.offer.country,
        departureDate: res.offer.departureDate,
        durationLabel: res.offer.durationLabel,
        pricePerPersonUsd: res.offer.pricePerPersonUsd,
        priceCurrency: res.offer.priceCurrency,
        priceAmount: res.offer.priceAmount,
        imageUrl: res.offer.imageUrl,
        summary: res.offer.summary,
        organizerId: res.offer.organizerId,
        organiserId: res.offer.organiserId || res.offer.organizerId,
        sourceType: 'offer',
        createdAt: res.offer.createdAt,
      };
      knownOfferIdsRef.current.add(nextItem.id);
      setOfferAnnouncements((prev) =>
        prev.some((a) => a.id === nextItem.id)
          ? prev.map((a) => (a.id === nextItem.id ? nextItem : a))
          : [nextItem, ...prev]
      );
      setLiveNewOfferIds((prev) => (prev.includes(nextItem.id) ? prev : [nextItem.id, ...prev]));
    }
    setConfirmationToast(
      payload.id
        ? `Updated trip organiser offer "${res.offer.title}" (${res.offer.organizerName}).`
        : `Published "${res.offer.title}" from ${res.offer.organizerName} — clients notified.`
    );
  };

  const handleDeleteOrganizerOffer = async (id: string) => {
    if (!isOwner || !authToken) return;
    await deleteOrganizerOfferApi(authToken, id);
    setOrganizerOffers((prev) => prev.filter((o) => o.id !== id));
    if (!catalogMetaRef.current.deletedOfferIds.includes(id)) {
      catalogMetaRef.current.deletedOfferIds = [...catalogMetaRef.current.deletedOfferIds, id];
    }
    void deleteOrganizerOfferFromFirestore(id).catch(() => {});
    void saveSiteConfigDocToFirestore(
      'catalogMeta',
      buildCatalogMetaForFirestore(coOwners) as unknown as Record<string, unknown>
    ).catch(() => {});
    setConfirmationToast('Removed trip organiser offer.');
  };

  const handleAuthorizeOrganizerOffer = async (
    id: string,
    decision: 'approved' | 'rejected'
  ) => {
    if (!isOwner || !authToken) return;
    const res = await authorizeOrganizerOfferApi(authToken, id, decision);
    setOrganizerOffers((prev) => prev.map((o) => (o.id === id ? res.offer : o)));
    void syncOrganizerOfferToFirestore(res.offer).catch(() => {});
    if (decision === 'approved') {
      const nextItem: OfferAnnouncement = {
        id: res.offer.id,
        title: res.offer.title,
        offerType: res.offer.offerType,
        organizerName: res.offer.organizerName,
        destination: res.offer.destination,
        country: res.offer.country,
        departureDate: res.offer.departureDate,
        durationLabel: res.offer.durationLabel,
        pricePerPersonUsd: res.offer.pricePerPersonUsd,
        priceCurrency: res.offer.priceCurrency,
        priceAmount: res.offer.priceAmount,
        imageUrl: res.offer.imageUrl,
        summary: res.offer.summary,
        organizerId: res.offer.organizerId,
        organiserId: res.offer.organiserId || res.offer.organizerId,
        sourceType: 'offer',
        createdAt: res.offer.createdAt,
      };
      knownOfferIdsRef.current.add(nextItem.id);
      setOfferAnnouncements((prev) =>
        prev.some((a) => a.id === nextItem.id)
          ? prev.map((a) => (a.id === nextItem.id ? nextItem : a))
          : [nextItem, ...prev]
      );
      setLiveNewOfferIds((prev) => (prev.includes(nextItem.id) ? prev : [nextItem.id, ...prev]));
      setConfirmationToast(
        `Authorized "${res.offer.title}" (${res.offer.organizerName}) — clients notified.`
      );
    } else {
      setOfferAnnouncements((prev) => prev.filter((a) => a.id !== id));
      setConfirmationToast(
        `Rejected "${res.offer.title}" — hidden from travelers.`
      );
    }
  };

  const handleBookOrganizerOffer = (offer: OrganizerTripOffer) => {
    const matchedPkg: SafariPackage = {
      id: offer.id,
      packageType: offer.offerType,
      title: offer.title,
      country: offer.country || 'Uganda',
      region: `${offer.destination} · By ${offer.organizerName}`,
      category: offer.offerType === 'trip' ? 'Ssese Islands' : 'Savanna Camping',
      durationDays: Math.max(1, offer.durationDays || 1),
      maxGuests: offer.spotsAvailable ?? 16,
      pricePerPersonUsd: offer.pricePerPersonUsd || 0,
      priceCurrency: offer.priceCurrency,
      priceAmount: offer.priceAmount,
      bestSeason: offer.departureDate || 'Flexible Dates',
      imageUrl: offer.imageUrl,
      imageAlt: offer.title,
      summary: offer.summary || `${offer.title} hosted by ${offer.organizerName}`,
      included:
        offer.pickupPoints && offer.pickupPoints.length > 0
          ? [...offer.highlights, `Pickup: ${offer.pickupPoints.join(', ')}`]
          : offer.highlights,
      itinerary: [],
      organizerId: offer.organizerId,
      organizerName: offer.organizerName,
      organizerEmail: offer.organizerEmail,
    };
    setSelectedPackage(matchedPkg);
    setModalMode('book');
  };

  const handleSearchOrganiserTrips = useCallback(
    async (params: {
      q: string;
      scope?: 'all' | 'packages' | 'offers' | 'events';
      type?: 'all' | 'trip' | 'adventure';
    }): Promise<TripSearchResponse> => {
      const trimmed = params.q.trim();
      if (!trimmed) {
        return { query: '', packages: [], offers: [], events: [] };
      }

      const [apiRes, cloudRes] = await Promise.all([
        searchTripsApi(
          { q: trimmed, scope: params.scope ?? 'all', type: params.type ?? 'all' },
          authToken
        ).catch(() => null),
        searchOrganiserTripsInFirestore(trimmed, {
          scope: params.scope ?? 'all',
          type: params.type ?? 'all',
        }).catch(() => null),
      ]);

      const deletedPkgSet = new Set([
        ...(catalogMetaRef.current.deletedPackageIds ?? []),
        ...STARTER_PACKAGE_IDS,
      ]);
      const deletedOfferSet = new Set([
        ...(catalogMetaRef.current.deletedOfferIds ?? []),
        ...STARTER_UNAUTHORED_OFFER_IDS,
      ]);
      const deletedEventSet = new Set([
        ...(catalogMetaRef.current.deletedEventIds ?? []),
        ...STARTER_UNAUTHORED_EVENT_IDS,
      ]);
      const kickedSet = kickedOrganizerIdsRef.current;

      const isPostedCreator = (item: {
        createdByRole?: string;
        organizerId?: string;
        organiserId?: string;
      }) => {
        if (item.createdByRole === 'owner') return true;
        if (item.createdByRole === 'organiser') {
          const orgId = item.organiserId || item.organizerId;
          return Boolean(orgId) && !kickedSet.has(orgId!);
        }
        return false;
      };

      const safeApiPackages = Array.isArray(apiRes?.packages) ? apiRes.packages : [];
      const safeCloudPackages = Array.isArray(cloudRes?.packages) ? cloudRes.packages : [];
      const pkgMap = new Map<string, SafariPackage>();
      for (const pkg of [...safeApiPackages, ...safeCloudPackages]) {
        if (deletedPkgSet.has(pkg.id) || !isPostedCreator(pkg)) {
          continue;
        }
        if (!pkgMap.has(pkg.id)) pkgMap.set(pkg.id, pkg);
      }

      const safeApiOffers = Array.isArray(apiRes?.offers) ? apiRes.offers : [];
      const safeCloudOffers = Array.isArray(cloudRes?.offers) ? cloudRes.offers : [];
      const offerMap = new Map<string, OrganizerTripOffer>();
      for (const offer of [...safeApiOffers, ...safeCloudOffers]) {
        const isAuthorized =
          offer.createdByRole === 'owner'
            ? offer.approvalStatus !== 'rejected'
            : offer.approvalStatus === 'approved';
        if (
          deletedOfferSet.has(offer.id) ||
          !isPostedCreator(offer) ||
          offer.active === false ||
          !isAuthorized
        ) {
          continue;
        }
        if (!offerMap.has(offer.id)) offerMap.set(offer.id, offer);
      }

      const safeApiEvents = Array.isArray(apiRes?.events) ? apiRes.events : [];
      const safeCloudEvents = Array.isArray(cloudRes?.events) ? cloudRes.events : [];
      const eventMap = new Map<string, IncomingEvent>();
      for (const ev of [...safeApiEvents, ...safeCloudEvents]) {
        const isAuthorized =
          ev.createdByRole === 'owner'
            ? ev.approvalStatus !== 'rejected'
            : ev.approvalStatus === 'approved';
        if (deletedEventSet.has(ev.id) || !isPostedCreator(ev) || !isAuthorized) {
          continue;
        }
        if (!eventMap.has(ev.id)) eventMap.set(ev.id, ev);
      }

      return {
        query: trimmed,
        packages: Array.from(pkgMap.values()),
        offers: Array.from(offerMap.values()),
        events: Array.from(eventMap.values()),
      };
    },
    [authToken]
  );

  // Owner: Trip Organisers Approval, Tracking & Moderation
  const handleSaveOwnerOrganizer = async (payload: {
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
  }) => {
    if (!isOwner || !authToken) throw new Error('Owner sign-in required.');
    const res = await saveOwnerOrganizerApi(authToken, payload);
    setOrganizers((prev) => {
      const exists = prev.some((o) => o.id === res.organizer.id);
      return exists
        ? prev.map((o) => (o.id === res.organizer.id ? res.organizer : o))
        : [res.organizer, ...prev];
    });
    void syncOrganizerToFirestore(res.organizer).catch(() => {});
    setConfirmationToast(
      payload.id
        ? `Updated Trip Organiser "${res.organizer.businessName}".`
        : `Added Trip Organiser "${res.organizer.businessName}".`
    );
  };

  const handleApproveOrganizer = async (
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
  ) => {
    if (!isOwner || !authToken) throw new Error('Owner sign-in required.');
    const res = await approveOrganizerApi(authToken, id, payload);
    setOrganizers((prev) => prev.map((o) => (o.id === id ? res.organizer : o)));
    void syncOrganizerToFirestore(res.organizer).catch(() => {});
    setConfirmationToast(
      `Approved ${res.organizer.businessName} — they can now sign in to their Organiser Dashboard.`
    );
  };

  const handleKickOrganizer = async (id: string, reason?: string) => {
    if (!isOwner || !authToken) throw new Error('Owner sign-in required.');
    const res = await kickOrganizerApi(authToken, id, reason);
    setOrganizers((prev) => prev.map((o) => (o.id === id ? res.organizer : o)));
    setOrganizerOffers((prev) =>
      prev.map((o) => (o.organizerId === id ? { ...o, active: false } : o))
    );
    void syncOrganizerToFirestore(res.organizer).catch(() => {});
    setConfirmationToast(
      `Kicked "${res.organizer.businessName}" from SIK Safaris and suspended their trips and tickets.`
    );
  };

  const handleDeleteOrganizer = async (id: string) => {
    if (!isOwner || !authToken) throw new Error('Owner sign-in required.');
    const res = await deleteOrganizerApi(authToken, id);
    setOrganizers((prev) => prev.filter((o) => o.id !== id));
    setOrganizerOffers((prev) => prev.filter((o) => o.organizerId !== id));
    setIncomingEvents((prev) => prev.filter((ev) => ev.organizerId !== id));
    if (!catalogMetaRef.current.deletedOrganizerIds?.includes(id)) {
      catalogMetaRef.current.deletedOrganizerIds = [
        ...(catalogMetaRef.current.deletedOrganizerIds ?? []),
        id,
      ];
    }
    void deleteOrganizerFromFirestore(id).catch(() => {});
    void saveSiteConfigDocToFirestore(
      'catalogMeta',
      buildCatalogMetaForFirestore(coOwners) as unknown as Record<string, unknown>
    ).catch(() => {});
    setConfirmationToast(`Removed Trip Organiser "${res.removedName}" from SIK Safaris.`);
  };

  const handleSetOrganizerInviteCode = async (organizerId: string, inviteCode?: string) => {
    if (!isOwner || !authToken) throw new Error('Owner sign-in required.');
    const res = await setOrganizerInviteCodeApi(authToken, organizerId, inviteCode);
    setOrganizers((prev) => prev.map((o) => (o.id === organizerId ? res.organizer : o)));
    void syncOrganizerToFirestore(res.organizer).catch(() => {});
    setConfirmationToast(
      `Invitation code "${res.organizer.inviteCode}" saved for ${res.organizer.businessName}.`
    );
  };

  const handleRecordOrganizerCommission = async (
    organizerId: string,
    payload: { amountUsd: number; method: string; reference?: string; note?: string }
  ) => {
    if (!isOwner || !authToken) throw new Error('Owner sign-in required.');
    const res = await recordOrganizerCommissionApi(authToken, organizerId, payload);
    setOrganizers((prev) => prev.map((o) => (o.id === organizerId ? res.organizer : o)));
    void syncOrganizerToFirestore(res.organizer).catch(() => {});
    setConfirmationToast(
      `Recorded $${payload.amountUsd.toFixed(2)} commission payout for ${res.organizer.businessName}.`
    );
  };

  const handleManageOrganizerViolation = async (
    organizerId: string,
    payload: {
      action: 'add' | 'resolve' | 'clear_alert';
      reason?: string;
      tripTitle?: string;
      violationId?: string;
    }
  ) => {
    if (!isOwner || !authToken) throw new Error('Owner sign-in required.');
    const res = await manageOrganizerViolationApi(authToken, organizerId, payload);
    setOrganizers((prev) => prev.map((o) => (o.id === organizerId ? res.organizer : o)));
    void syncOrganizerToFirestore(res.organizer).catch(() => {});
  };

  const handleSendOrganizerMessage = async (
    organizerId: string,
    payload: { text: string; violationId?: string }
  ) => {
    if (!isOwner || !authToken) throw new Error('Owner sign-in required.');
    const res = await sendOrganizerMessageApi(authToken, organizerId, payload);
    setChatMessages((prev) => [...prev, res.message]);
    setOrganizers((prev) => prev.map((o) => (o.id === organizerId ? res.organizer : o)));
    void syncChatMessageToFirestore(res.message, `local_${toFirestoreDocId(res.message.id)}`).catch(
      () => {}
    );
    void syncOrganizerToFirestore(res.organizer).catch(() => {});
  };

  // Traveler Reviews & Rule Violation Reporting
  const handleSubmitReview = async (payload: {
    bookingId: string;
    rating: number;
    comment: string;
  }) => {
    if (!authToken) throw new Error('Please sign in first.');
    const res = await submitReviewApi(authToken, payload);
    setReviews((prev) => {
      const idx = prev.findIndex((r) => r.id === res.review.id);
      if (idx >= 0) {
        return prev.map((r) => (r.id === res.review.id ? res.review : r));
      }
      return [res.review, ...prev];
    });
    void syncReviewToFirestore(res.review).catch(() => {});
    setConfirmationToast(`Thank you! Your ${res.review.rating}-star review has been saved.`);
  };

  const handleDeleteReview = async (reviewId: string) => {
    if (!authToken) throw new Error('Please sign in first.');
    await deleteReviewApi(authToken, reviewId);
    setReviews((prev) => prev.filter((r) => r.id !== reviewId));
    void deleteReviewFromFirestore(reviewId).catch(() => {});
    setConfirmationToast('Removed trip review.');
  };

  const handleReportOrganizerViolation = async (
    organizerId: string,
    payload: { reason: string; tripTitle?: string }
  ) => {
    if (!authToken) throw new Error('Please sign in to report a rule violation.');
    await reportOrganizerViolationApi(authToken, organizerId, payload);
    setConfirmationToast('Violation report sent directly to the SIK Safaris Owner.');
  };

  // Approved Trip Organiser Dashboard Scoped Handlers
  const handleOrgSaveOffer = async (payload: {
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
  }) => {
    if (!isOrganizer || !authToken) throw new Error('Organiser sign-in required.');
    const res = await saveMyOrganizerOfferApi(authToken, payload);
    setOrganizerOffers((prev) => {
      const exists = prev.some((o) => o.id === res.offer.id);
      return exists
        ? prev.map((o) => (o.id === res.offer.id ? res.offer : o))
        : [res.offer, ...prev];
    });
    void syncOrganizerOfferToFirestore(res.offer).catch(() => {});
    setConfirmationToast(
      `Submitted "${res.offer.title}" — awaiting SIK Safaris Owner authorization before going live.`
    );
  };

  const handleOrgDeleteOffer = async (id: string) => {
    if (!isOrganizer || !authToken) return;
    await deleteMyOrganizerOfferApi(authToken, id);
    setOrganizerOffers((prev) => prev.filter((o) => o.id !== id));
    void deleteOrganizerOfferFromFirestore(id).catch(() => {});
    setConfirmationToast('Removed your trip offer.');
  };

  const handleOrgSaveEvent = async (payload: {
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
  }) => {
    if (!isOrganizer || !authToken) throw new Error('Organiser sign-in required.');
    const res = await saveMyOrganizerEventApi(authToken, payload);
    setIncomingEvents((prev) => {
      const exists = prev.some((ev) => ev.id === res.event.id);
      return exists
        ? prev.map((ev) => (ev.id === res.event.id ? res.event : ev))
        : [res.event, ...prev];
    });
    void syncIncomingEventToFirestore(res.event).catch(() => {});
    setConfirmationToast(
      `Submitted "${res.event.title}" — awaiting SIK Safaris Owner authorization before going live.`
    );
  };

  const handleOrgDeleteEvent = async (id: string) => {
    if (!isOrganizer || !authToken) return;
    await deleteMyOrganizerEventApi(authToken, id);
    setIncomingEvents((prev) => prev.filter((ev) => ev.id !== id));
    void deleteIncomingEventFromFirestore(id).catch(() => {});
    setConfirmationToast('Removed your incoming event.');
  };

  const handleOrgConfirmBooking = async (id: string) => {
    if (!isOrganizer || !authToken) return;
    try {
      const res = await confirmMyOrganizerBookingApi(authToken, id);
      setBookings((prev) => prev.map((b) => (b.id === id ? res.booking : b)));
      void syncBookingToFirestore(res.booking).catch(() => {});
      setConfirmationToast(`Confirmed booking ${res.booking.reference}.`);
    } catch (err) {
      setConfirmationToast(
        getFriendlyUserErrorMessage(err, 'Could not confirm booking right now.')
      );
    }
  };

  const handleOrgGenerateTickets = async (payload: {
    bookingId?: string;
    packageId?: string;
    packageTitle?: string;
    packageType?: PackageType;
    country?: string;
    departureDate: string;
    holderName: string;
    secondaryHolderName?: string;
    holderEmail?: string;
    holderPhone?: string;
    holderWhatsapp?: string;
    guestsCount?: number;
    quantity?: number;
    paymentStatus?: TicketPaymentStatus;
    paymentCurrency?: CurrencyCode;
    totalAmount?: number;
    amountPaid?: number;
    balanceAmount?: number;
    ticketTier?: TicketTier;
    notes?: string;
  }) => {
    if (!isOrganizer || !authToken) throw new Error('Organiser sign-in required.');
    const res = await generateMyOrganizerTicketsApi(authToken, payload);
    setTickets((prev) => [...res.tickets, ...prev]);
    void Promise.all(res.tickets.map((t) => syncTicketToFirestore(t))).catch(() => {});
    setConfirmationToast(
      `Issued ${res.tickets.length} trip-scoped QR ${res.tickets.length === 1 ? 'ticket' : 'tickets'} for ${payload.holderName}.`
    );
    return res.tickets;
  };

  const handleOrgUpdateTicketStatus = async (
    id: string,
    status: TicketStatus,
    paymentStatus?: TicketPaymentStatus
  ) => {
    if (!isOrganizer || !authToken) return;
    const res = await updateMyOrganizerTicketStatusApi(authToken, id, { status, paymentStatus });
    setTickets((prev) => prev.map((t) => (t.id === id ? res.ticket : t)));
    void syncTicketToFirestore(res.ticket).catch(() => {});
    setConfirmationToast(`Ticket ${res.ticket.ticketCode} marked as ${res.ticket.status}.`);
  };

  const handleOrgDeleteTicket = async (id: string) => {
    if (!isOrganizer || !authToken) return;
    await deleteMyOrganizerTicketApi(authToken, id);
    setTickets((prev) => prev.filter((t) => t.id !== id));
    void deleteTicketFromFirestore(id).catch(() => {});
  };

  const handleOrgVerifyTicket = async (
    qrPayload: string,
    mode: 'check' | 'redeem',
    expectedPackageId?: string
  ) => {
    if (!isOrganizer || !authToken) throw new Error('Organiser sign-in required.');
    const res = await verifyMyOrganizerTicketQrApi(authToken, qrPayload, mode, expectedPackageId);
    if (res.ticket) {
      let mergedTicket: SafariTicket | null = null;
      setTickets((prev) =>
        prev.map((t) => {
          if (t.id !== res.ticket!.id) return t;
          mergedTicket = { ...t, ...res.ticket! };
          return mergedTicket;
        })
      );
      if (mergedTicket) {
        void syncTicketToFirestore(mergedTicket).catch(() => {});
      }
    }
    return res;
  };

  const handleOrgSaveBranding = async (payload: {
    initials?: string;
    logoUrl?: string;
    phone?: string;
    whatsapp?: string;
    dashboardDesign?: Partial<OrganizerDashboardDesign>;
    ticketDesign?: Partial<TicketDesignConfig>;
  }) => {
    if (!isOrganizer || !authToken) throw new Error('Organiser sign-in required.');
    const res = await saveOrganizerBrandingApi(authToken, payload);
    setOrganizerProfile(res.organizer);
    setOrganizers((prev) => prev.map((o) => (o.id === res.organizer.id ? res.organizer : o)));
    void syncOrganizerToFirestore(res.organizer).catch(() => {});
    setConfirmationToast('Saved your custom dashboard colors, logo, initials, and ticket design.');
  };

  const handleLookupInviteCode = async (code: string) => {
    const clean = code.trim().toUpperCase();
    if (!clean) return;
    const res = await lookupInviteCodeApi(clean);
    if (!res || typeof res !== 'object' || !res.organizer) {
      throw new Error('Invitation code not found.');
    }
    setInviteLookup(res);
    setActiveInviteCode(res.organizer.inviteCode);
    setConfirmationToast(
      `Unlocked ${res.organizer.businessName}'s trip spots (${Array.isArray(res.offers) ? res.offers.length : 0} trips, ${Array.isArray(res.incomingEvents) ? res.incomingEvents.length : 0} events).`
    );
  };

  const handleClearInviteLookup = () => {
    setInviteLookup(null);
    setActiveInviteCode('');
  };

  const handleReserveInviteTrip = (
    item: InviteOfferWithSpots | InviteEventWithSpots,
    code: string
  ) => {
    if (!inviteLookup) return;
    const org = inviteLookup.organizer;
    const isOffer = 'offerType' in item;
    const pkgType: PackageType = isOffer ? item.offerType : item.eventType;
    const matchedPkg: SafariPackage = {
      id: item.id,
      packageType: pkgType,
      title: item.title,
      country: item.country || org.country || 'Uganda',
      region: `${isOffer ? item.destination : item.location} · By ${org.businessName}`,
      category: pkgType === 'trip' ? 'Ssese Islands' : 'Savanna Camping',
      durationDays: Math.max(1, item.durationDays || 1),
      maxGuests: item.spotsRemaining ?? item.spotsAvailable ?? 16,
      pricePerPersonUsd: (isOffer ? item.pricePerPersonUsd : item.priceUsd) || 0,
      priceCurrency: item.priceCurrency,
      priceAmount: item.priceAmount,
      bestSeason: (isOffer ? item.departureDate : item.eventDate) || 'Flexible Dates',
      imageUrl: item.imageUrl,
      imageAlt: item.title,
      summary: item.summary || `${item.title} hosted by ${org.businessName}`,
      included:
        item.pickupPoints && item.pickupPoints.length > 0
          ? [...item.highlights, `Pickup: ${item.pickupPoints.join(', ')}`]
          : item.highlights,
      itinerary: [],
      organizerId: org.id,
      organizerName: org.businessName,
    };
    setActiveInviteCode(code);
    setSelectedPackage(matchedPkg);
    setModalMode('book');
  };

  const handleRequestAdventureConnection = async (payload: {
    offerId?: string;
    eventId?: string;
    organizerId?: string;
    organizerName: string;
    tripTitle: string;
    preferredDate?: string;
    guests?: number;
    message?: string;
  }) => {
    if (!authToken || !traveler) {
      setSignInInitialTab('account');
      setSignInOpen(true);
      setConfirmationToast(
        `Please sign in so the SIK Safaris Owner can connect you with ${payload.organizerName}.`
      );
      return;
    }
    const res = await requestAdventureConnectionApi(authToken, payload);
    if (isOwner) {
      setInquiries((prev) => [res.inquiry, ...prev]);
    }
    setConfirmationToast(
      `Connection request sent to the SIK Safaris Owner for "${payload.tripTitle}". The Owner will introduce you cleanly.`
    );
  };

  const handleOwnerConnectAdventure = async (payload: {
    inquiryId?: string;
    organizerId?: string;
    travelerEmail: string;
    travelerName?: string;
    tripTitle?: string;
    introNote?: string;
  }) => {
    if (!isOwner || !authToken) throw new Error('Owner sign-in required.');
    const res = await ownerConnectAdventureApi(authToken, payload);
    if (res.inquiry) {
      setInquiries((prev) =>
        prev.map((inq) => (inq.id === res.inquiry!.id ? res.inquiry! : inq))
      );
      void syncInquiryToFirestore(res.inquiry, `local_${toFirestoreDocId(res.inquiry.id)}`).catch(
        () => {}
      );
    }
    if (res.messages && res.messages.length > 0) {
      setChatMessages((prev) => [...prev, ...res.messages]);
      void Promise.all(
        res.messages.map((m) => syncChatMessageToFirestore(m, `local_${toFirestoreDocId(m.id)}`))
      ).catch(() => {});
    }
    setConfirmationToast(
      `Connected ${payload.travelerName || payload.travelerEmail} with the adventure organiser.`
    );
  };

  const handleGenerateTickets = async (payload: {
    bookingId?: string;
    packageId?: string;
    packageTitle?: string;
    packageType?: PackageType;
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
    paymentStatus?: TicketPaymentStatus;
    paymentCurrency?: CurrencyCode;
    totalAmount?: number;
    amountPaid?: number;
    balanceAmount?: number;
    ticketTier?: TicketTier;
    designId?: string;
    notes?: string;
  }) => {
    if (!isOwner || !authToken) throw new Error('Owner sign-in required.');
    const res = await generateTicketsApi(authToken, payload);
    setTickets((prev) => [...res.tickets, ...prev]);
    void Promise.all(res.tickets.map((t) => syncTicketToFirestore(t))).catch(() => {});
    setConfirmationToast(
      `Generated ${res.tickets.length} QR ${res.tickets.length === 1 ? 'ticket' : 'tickets'} for ${payload.holderName}.`
    );
    return res.tickets;
  };

  const handleUpdateTicketStatus = async (
    id: string,
    status: TicketStatus,
    paymentStatus?: TicketPaymentStatus,
    paymentDetails?: {
      paymentCurrency?: CurrencyCode;
      totalAmount?: number;
      amountPaid?: number;
      balanceAmount?: number;
    }
  ) => {
    if (!isOwner || !authToken) return;
    const res = await updateTicketStatusApi(authToken, id, {
      status,
      paymentStatus,
      ...(paymentDetails ?? {}),
    });
    setTickets((prev) => prev.map((t) => (t.id === id ? res.ticket : t)));
    void syncTicketToFirestore(res.ticket).catch(() => {});
    setConfirmationToast(`Ticket ${res.ticket.ticketCode} marked as ${res.ticket.status}.`);
  };

  const handleDeleteTicket = async (id: string) => {
    if (!isOwner || !authToken) return;
    await deleteTicketApi(authToken, id);
    setTickets((prev) => prev.filter((t) => t.id !== id));
    void deleteTicketFromFirestore(id).catch(() => {});
  };

  const handleCreateScannerDevice = async (name: string) => {
    if (!isOwner || !authToken) throw new Error('Owner sign-in required.');
    const res = await createScannerDeviceApi(authToken, name);
    setScannerDevices((prev) => [res.device, ...prev]);
    setConfirmationToast(`Allowed mobile scanner "${res.device.name}" (${res.device.deviceCode}).`);
    return res;
  };

  const handleRotateScannerDevice = async (id: string) => {
    if (!isOwner || !authToken) throw new Error('Owner sign-in required.');
    const res = await rotateScannerDeviceKeyApi(authToken, id);
    setScannerDevices((prev) => prev.map((d) => (d.id === id ? res.device : d)));
    return res;
  };

  const handleToggleScannerDevice = async (id: string, active: boolean) => {
    if (!isOwner || !authToken) return;
    const res = await updateScannerDeviceApi(authToken, id, { active });
    setScannerDevices((prev) => prev.map((d) => (d.id === id ? res.device : d)));
    setConfirmationToast(
      `${res.device.name} is now ${res.device.active ? 'allowed to scan' : 'paused'}.`
    );
  };

  const handleDeleteScannerDevice = async (id: string) => {
    if (!isOwner || !authToken) return;
    await deleteScannerDeviceApi(authToken, id);
    setScannerDevices((prev) => prev.filter((d) => d.id !== id));
  };

  const handleRenameScannerDevice = async (id: string, name: string) => {
    if (!isOwner || !authToken) return;
    const clean = name.trim().slice(0, 60);
    if (!clean) return;
    const res = await updateScannerDeviceApi(authToken, id, { name: clean });
    setScannerDevices((prev) => prev.map((d) => (d.id === id ? res.device : d)));
    setConfirmationToast(`Renamed scanner device to "${res.device.name}".`);
  };

  const resolveDesignForTicketId = (designId?: string): TicketDesignConfig => {
    if (designId) {
      const saved = savedTicketDesigns.find((d) => d.id === designId);
      if (saved) return saved.design;
    }
    return ticketDesign;
  };

  const handleSaveTicketDesign = async (nextDesign: TicketDesignConfig) => {
    if (!isOwner || !authToken) throw new Error('Owner sign-in required.');
    const res = await saveTicketDesignApi(authToken, nextDesign);
    setTicketDesign(res.ticketDesign);
    setPassModalDesign(res.ticketDesign);
    void saveSiteConfigDocToFirestore(
      'ticketDesign',
      res.ticketDesign as unknown as Record<string, unknown>
    ).catch(() => {});
    setConfirmationToast('Ticket logo and design saved for all digital passes and PNG downloads.');
  };

  const handleSaveSavedTicketDesign = async (payload: {
    id?: string;
    name: string;
    design: TicketDesignConfig;
  }) => {
    if (!isOwner || !authToken) throw new Error('Owner sign-in required.');
    const res = await saveSavedTicketDesignApi(authToken, payload);
    setSavedTicketDesigns(res.savedDesigns);
    void saveSiteConfigDocToFirestore('savedTicketDesigns', { items: res.savedDesigns }).catch(
      () => {}
    );
    setConfirmationToast(`Saved ticket design "${res.savedDesign.name}" to your library.`);
    return res.savedDesign;
  };

  const handleDeleteSavedTicketDesign = async (id: string) => {
    if (!isOwner || !authToken) throw new Error('Owner sign-in required.');
    const res = await deleteSavedTicketDesignApi(authToken, id);
    setSavedTicketDesigns(res.savedDesigns);
    void saveSiteConfigDocToFirestore('savedTicketDesigns', { items: res.savedDesigns }).catch(
      () => {}
    );
    setConfirmationToast('Removed saved ticket design.');
  };

  const resolveDesignForPass = (
    pass: Pick<
      PublicTicketPass,
      | 'designId'
      | 'organizerName'
      | 'organizerInitials'
      | 'organizerPhone'
      | 'organizerEmail'
      | 'organizerLogoUrl'
    >,
    organizerId?: string
  ): TicketDesignConfig => {
    if (
      organizerProfile &&
      ((organizerId && organizerProfile.id === organizerId) ||
        (pass.organizerName &&
          pass.organizerName.trim().toLowerCase() ===
            organizerProfile.businessName.trim().toLowerCase()))
    ) {
      return buildOrganizerTicketDesign(organizerProfile);
    }

    const matchedOrg = organizers.find(
      (o) =>
        (organizerId && o.id === organizerId) ||
        (pass.organizerName &&
          o.businessName.trim().toLowerCase() === pass.organizerName.trim().toLowerCase())
    );
    if (matchedOrg) {
      return buildOrganizerTicketDesign(matchedOrg);
    }

    if (pass.organizerName && pass.organizerName.trim().toLowerCase() !== 'sik safaris') {
      return buildOrganizerTicketDesign({
        businessName: pass.organizerName,
        initials: pass.organizerInitials,
        phone: pass.organizerPhone ?? '',
        email: pass.organizerEmail ?? '',
        logoUrl: pass.organizerLogoUrl,
      });
    }

    return resolveDesignForTicketId(pass.designId);
  };

  const openPublicTicketPassFromTicket = (ticket: SafariTicket) => {
    const nextPass: PublicTicketPass = {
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
      organizerName: ticket.organizerName,
      organizerInitials: ticket.organizerInitials,
      organizerPhone: ticket.organizerPhone,
      organizerEmail: ticket.organizerEmail,
      organizerLogoUrl: ticket.organizerLogoUrl,
    };
    setPassModalDesign(resolveDesignForPass(nextPass, ticket.organizerId));
    setPassModalData(nextPass);
    setPassModalError('');
    setPassModalLoading(false);
    setPassModalOpen(true);
  };

  const handleOpenChatWithClient = (clientEmail: string) => {
    if (!isOwner) return;
    setChatTargetEmail(clientEmail.trim().toLowerCase());
    setChatOpen(true);
  };

  const handleSendChatMessage = async (clientEmail: string, clientName: string, text: string) => {
    if (!authToken) return;
    try {
      const { message } = await sendChatApi(authToken, { clientEmail, clientName, text });
      setChatMessages((prev) => [...prev, message]);
      void syncChatMessageToFirestore(message).catch(() => {});
    } catch (err) {
      setConfirmationToast(getFriendlyUserErrorMessage(err, 'Could not send message.'));
    }
  };

  const handleMarkChatThreadRead = async (clientEmail: string) => {
    if (!authToken) return;
    const cleanEmail = clientEmail.trim().toLowerCase();
    setChatMessages((prev) => {
      let changed = false;
      const next = prev.map((m) => {
        if (m.clientEmail.toLowerCase() !== cleanEmail) return m;
        if (
          isOwner &&
          (m.senderRole === 'client' || m.senderRole === 'organizer') &&
          !m.readByOwner
        ) {
          changed = true;
          return { ...m, readByOwner: true };
        }
        if (!isOwner && m.senderRole === 'owner' && !m.readByClient) {
          changed = true;
          return { ...m, readByClient: true };
        }
        return m;
      });
      return changed ? next : prev;
    });
    markChatReadApi(authToken, cleanEmail).catch(() => {});
  };

  const handleOrgSendMessageToOwner = async (text: string) => {
    if (!authToken || !organizerProfile) throw new Error('Organiser sign-in required.');
    const { message } = await sendChatApi(authToken, {
      clientEmail: organizerProfile.email,
      clientName: organizerProfile.businessName,
      text,
    });
    setChatMessages((prev) => [...prev, message]);
    void syncChatMessageToFirestore(message).catch(() => {});
  };

  const handleOrgMarkChatRead = () => {
    if (!organizerProfile) return;
    void handleMarkChatThreadRead(organizerProfile.email);
  };

  const handleCustomInquiry = async (inquiry: ContactInquiry) => {
    try {
      const { inquiry: savedInquiry, quoteBooking } = await submitInquiryApi(authToken, inquiry);
      if (isOwner) {
        setInquiries((prev) => [savedInquiry, ...prev]);
      }
      if (quoteBooking && traveler) {
        setBookings((prev) => [quoteBooking, ...prev]);
      }
      void syncInquiryToFirestore(savedInquiry).catch(() => {});
      if (quoteBooking) {
        void syncBookingToFirestore(quoteBooking).catch(() => {});
      }
    } catch (err) {
      setConfirmationToast(getFriendlyUserErrorMessage(err, 'Could not submit inquiry.'));
    }
  };

  const handleSavePartner = async (payload: {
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
  }) => {
    if (!isOwner || !authToken) throw new Error('Owner sign-in required.');
    const res = await savePartnerApi(authToken, payload);
    setPartners((prev) => {
      const exists = prev.some((p) => p.id === res.partner.id);
      return exists
        ? prev.map((p) => (p.id === res.partner.id ? res.partner : p))
        : [res.partner, ...prev];
    });
    void syncPartnerToFirestore(res.partner).catch(() => {});
    setConfirmationToast(
      payload.id
        ? `Updated partner "${res.partner.businessName}".`
        : `Onboarded partner "${res.partner.businessName}".`
    );
    return res.partner;
  };

  const handleDeletePartner = async (id: string) => {
    if (!isOwner || !authToken) return;
    await deletePartnerApi(authToken, id);
    setPartners((prev) => prev.filter((p) => p.id !== id));
    void deletePartnerFromFirestore(id).catch(() => {});
    setConfirmationToast('Removed business partner.');
  };

  const handleRecordPartnerTransaction = async (
    partnerId: string,
    payload: {
      kind: PartnerTransactionKind;
      description: string;
      amountUsd: number;
      date?: string;
    }
  ) => {
    if (!isOwner || !authToken) throw new Error('Owner sign-in required.');
    const res = await recordPartnerTransactionApi(authToken, partnerId, payload);
    setPartners((prev) => prev.map((p) => (p.id === partnerId ? res.partner : p)));
    void syncPartnerToFirestore(res.partner).catch(() => {});
    setConfirmationToast(`Recorded entry for "${res.partner.businessName}".`);
    return res.partner;
  };

  const handleDeletePartnerTransaction = async (partnerId: string, txId: string) => {
    if (!isOwner || !authToken) throw new Error('Owner sign-in required.');
    const res = await deletePartnerTransactionApi(authToken, partnerId, txId);
    setPartners((prev) => prev.map((p) => (p.id === partnerId ? res.partner : p)));
    void syncPartnerToFirestore(res.partner).catch(() => {});
    setConfirmationToast(`Removed ledger entry from "${res.partner.businessName}".`);
    return res.partner;
  };

  const handleAddCoOwner = async (payload: {
    email: string;
    name?: string;
    phone?: string;
    whatsapp?: string;
    password?: string;
  }) => {
    if (!isOwner || !authToken) throw new Error('Owner sign-in required.');
    const res = await addCoOwnerApi(authToken, payload);
    setCoOwners(res.coOwners);
    const added = res.coOwners.find(
      (c) => c.email.toLowerCase() === res.addedEmail.toLowerCase()
    );
    if (added) {
      void syncCoOwnerProfileToFirestore(added, traveler?.email).catch(() => {});
    }
    void saveSiteConfigDocToFirestore(
      'catalogMeta',
      buildCatalogMetaForFirestore(res.coOwners) as unknown as Record<string, unknown>
    ).catch(() => {});
    setConfirmationToast(
      `Added Co-Owner ${res.addedEmail} — they now have full Owner access when signing in.`
    );
  };

  const handleRemoveCoOwner = async (email: string) => {
    if (!isOwner || !authToken) throw new Error('Owner sign-in required.');
    const res = await removeCoOwnerApi(authToken, email);
    setCoOwners(res.coOwners);
    const cleanEmail = email.trim().toLowerCase();
    const knownUid = coOwnerUidsRef.current[cleanEmail];
    if (knownUid) {
      void revokeAdminRoleInFirestore(knownUid).catch(() => {});
    }
    void deleteCoOwnerFromFirestore(cleanEmail).catch(() => {});
    void saveSiteConfigDocToFirestore(
      'catalogMeta',
      buildCatalogMetaForFirestore(res.coOwners) as unknown as Record<string, unknown>
    ).catch(() => {});
    setConfirmationToast(`Removed Co-Owner access for ${cleanEmail}.`);
  };

  const handleUpdateCoOwner = async (
    targetEmail: string,
    payload: { name?: string; phone?: string; whatsapp?: string; password?: string }
  ) => {
    if (!isOwner || !authToken) throw new Error('Owner sign-in required.');
    const res = await updateCoOwnerApi(authToken, targetEmail, payload);
    setCoOwners(res.coOwners);
    const updated = res.coOwners.find(
      (c) => c.email.toLowerCase() === res.updatedEmail.toLowerCase()
    );
    if (
      updated &&
      traveler &&
      traveler.email.trim().toLowerCase() === updated.email.toLowerCase()
    ) {
      setTraveler((prev) =>
        prev
          ? {
              ...prev,
              name: updated.name,
              phone: updated.phone || prev.phone,
              whatsapp: updated.whatsapp || prev.whatsapp,
            }
          : prev
      );
    }
    if (updated) {
      void syncCoOwnerProfileToFirestore(updated, traveler?.email).catch(() => {});
    }
    void saveSiteConfigDocToFirestore(
      'catalogMeta',
      buildCatalogMetaForFirestore(res.coOwners) as unknown as Record<string, unknown>
    ).catch(() => {});
    setConfirmationToast(`Updated details for ${updated?.name || res.updatedEmail}.`);
  };

  const handleSaveContactDesk = async (payload: ContactDeskConfig) => {
    if (!isOwner || !authToken) throw new Error('Owner sign-in required.');
    const res = await saveContactInfoApi(authToken, payload);
    setContactDesk(res.contactDesk);
    void saveSiteConfigDocToFirestore(
      'contactInfo',
      res.contactDesk as unknown as Record<string, unknown>
    ).catch(() => {});
    setConfirmationToast('Updated SIK Safaris desk contact information.');
  };

  const handleConnectCloudSync = async () => {
    if (!isOwner || !authToken) throw new Error('Owner sign-in required.');
    if (isFirestoreWriteCooldownActive()) {
      setConfirmationToast(
        'Cloud write quota temporarily reached. Please wait about 90 seconds before syncing changes.'
      );
      return;
    }
    let fbUser = getFirebaseCurrentUser();
    if (!fbUser?.emailVerified) {
      const googleUser = await signInWithGooglePopup();
      fbUser = getFirebaseCurrentUser();
      if (fbUser?.email?.toLowerCase() !== traveler?.email?.toLowerCase()) {
        // Ensure Google identity is also authorized if owner switched Google email
        const res = await googleSignInApi({
          idToken: googleUser.idToken,
          acceptedPolicies: true,
          keepSignedIn: true,
        });
        setAuthToken(res.token);
        setUserRole(res.role);
        setTraveler(res.traveler);
        const syncedOk = await syncOwnerWithFirestoreCloud(res.token, { force: true });
        if (isFirestoreWriteCooldownActive()) {
          setConfirmationToast(
            'Cloud write quota temporarily reached. Please wait about 90 seconds before retrying.'
          );
        } else if (syncedOk) {
          setConfirmationToast('Cloud records synced with Google successfully.');
        }
        return;
      }
    }
    const ok = await syncOwnerWithFirestoreCloud(authToken, { force: true });
    if (isFirestoreWriteCooldownActive()) {
      setConfirmationToast(
        'Cloud write quota temporarily reached. Please wait about 90 seconds before retrying.'
      );
    } else if (ok) {
      setConfirmationToast('All clients, Co-Owners, and posted events are synced with the cloud.');
    }
  };

  const adventuresCount = packages.filter((p) => p.packageType === 'adventure').length;
  const tripsCount = packages.filter((p) => p.packageType === 'trip').length;

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8F5] dark:bg-[#0F140E] text-[#181D17] dark:text-[#EEF2EC] overflow-x-clip transition-colors duration-200">
      <HeroSection
        activePage={activePage}
        traveler={traveler}
        isOwner={isOwner}
        isOrganizer={isOrganizer}
        pendingOrganizersCount={pendingOrganizersCount}
        violationOrganizersCount={violationOrganizersCount}
        pendingPaymentsCount={pendingPaymentsCount}
        unreadNotificationsCount={unreadNotificationsCount}
        incomingEventsCount={incomingEvents.length}
        unseenTripEvents={unseenTripEvents}
        unseenAdventureEvents={unseenAdventureEvents}
        unseenOfferAnnouncements={unseenOfferAnnouncements}
        theme={theme}
        onOpenSettings={() => setSettingsOpen(true)}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        onOpenSignIn={() => {
          setSignInInitialTab('account');
          setSignInOpen(true);
        }}
        onOpenNotifications={() => {
          setSignInInitialTab('feedback');
          setSignInOpen(true);
        }}
        onOpenOwnerOrganizers={() => {
          setFocusOrgIdInModal(null);
          setOwnerOrganizersOpen(true);
        }}
        onOpenOwnerPayments={() => setOwnerPaymentsOpen(true)}
        onOpenOrganizerDashboard={() => setOrganizerDashboardOpen(true)}
        onViewEventNotification={handleViewEventNotification}
        onDismissEventNotification={handleDismissEventNotification}
        onViewOfferAnnouncement={handleViewOfferAnnouncement}
        onDismissOfferAnnouncement={handleDismissOfferAnnouncement}
        onDismissAllEventNotifications={handleDismissAllEventNotifications}
        onBookAdventure={handleBookAdventureHero}
        onPlanTrip={handleBookTripHero}
        onNavigateSection={scrollToSection}
      />

      <main className="flex-1">
        {activePage === 'home' && <TripHighlightsStrip onSelectHighlight={handleSelectHighlight} />}

        {confirmationToast && (
          <div className="fixed top-16 sm:top-20 inset-x-0 z-50 px-3.5 sm:px-6 pointer-events-none">
            <div
              role="status"
              aria-live="polite"
              className="pointer-events-auto max-w-lg mx-auto flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#EDF3EB]/95 dark:bg-[#1C281A]/95 backdrop-blur-md border border-[#B8CCB2] dark:border-[#394B35] text-xs sm:text-sm font-medium text-[#1F3A1D] dark:text-[#D5E9D0] shadow-[0_14px_34px_rgba(16,24,15,0.22)] animate-[toastPopIn_200ms_cubic-bezier(0.16,1,0.3,1)]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-[#2E502B] dark:text-[#9FC999] shrink-0" />
                <span className="break-words">{confirmationToast}</span>
              </div>
              <button
                type="button"
                onClick={() => setConfirmationToast(null)}
                aria-label="Dismiss notification"
                className="p-1.5 rounded-lg hover:bg-white/60 dark:hover:bg-white/10 text-[#2E502B] dark:text-[#9FC999] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Respectively Notify Users of Newly Added Incoming Trips, Adventures & Trip Organiser Posts */}
        {(unseenTripEvents.length > 0 ||
          unseenAdventureEvents.length > 0 ||
          unseenOfferAnnouncements.length > 0) && (
          <div className="max-w-[1440px] mx-auto px-3.5 sm:px-6 lg:px-10 pt-4">
            <div className="rounded-2xl border border-[#C7D8C2] dark:border-[#2E382B] bg-white dark:bg-[#151B14] p-3.5 sm:p-4 shadow-xs space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#181D17] dark:text-[#EEF2EC]">
                  <Bell className="w-4 h-4 text-[#2E502B] dark:text-[#9FC999]" aria-hidden="true" />
                  <span>
                    New Upcoming Announcements (
                    {unseenTripEvents.length +
                      unseenAdventureEvents.length +
                      unseenOfferAnnouncements.length}
                    )
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleDismissAllEventNotifications}
                  className="text-[11px] font-semibold text-[#5A6657] hover:text-[#181D17] cursor-pointer"
                >
                  Dismiss all alerts
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {unseenTripEvents.length > 0 && (
                  <div className="rounded-xl border border-[#BAE6FD] bg-[#F0F9FF] px-3.5 py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <Palmtree className="w-4 h-4 text-[#0369A1] shrink-0 mt-0.5" aria-hidden="true" />
                      <div className="min-w-0">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-[#0369A1]">
                          Incoming {unseenTripEvents.length === 1 ? 'Trip' : `Trips (${unseenTripEvents.length})`}
                        </span>
                        <p className="text-xs font-bold text-[#181D17] truncate">
                          {unseenTripEvents[0].title}
                        </p>
                        <p className="text-[11px] text-[#4C5849] truncate tabular-nums">
                          {unseenTripEvents[0].location} · {unseenTripEvents[0].eventDate} · By{' '}
                          {unseenTripEvents[0].organizerName || 'SIK Safaris'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleViewEventNotification(unseenTripEvents[0])}
                      className="shrink-0 min-h-[32px] px-3 rounded-lg bg-[#0369A1] hover:bg-[#075985] text-white text-[11px] font-semibold cursor-pointer"
                    >
                      View Trip
                    </button>
                  </div>
                )}

                {unseenAdventureEvents.length > 0 && (
                  <div className="rounded-xl border border-[#B8D8B0] bg-[#EDF6EB] px-3.5 py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <Compass className="w-4 h-4 text-[#2E502B] shrink-0 mt-0.5" aria-hidden="true" />
                      <div className="min-w-0">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-[#2E502B]">
                          Incoming {unseenAdventureEvents.length === 1 ? 'Adventure' : `Adventures (${unseenAdventureEvents.length})`}
                        </span>
                        <p className="text-xs font-bold text-[#181D17] truncate">
                          {unseenAdventureEvents[0].title}
                        </p>
                        <p className="text-[11px] text-[#4C5849] truncate tabular-nums">
                          {unseenAdventureEvents[0].location} · {unseenAdventureEvents[0].eventDate} · By{' '}
                          {unseenAdventureEvents[0].organizerName || 'SIK Safaris'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleViewEventNotification(unseenAdventureEvents[0])}
                      className="shrink-0 min-h-[32px] px-3 rounded-lg bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-[11px] font-semibold cursor-pointer"
                    >
                      View Adventure
                    </button>
                  </div>
                )}

                {unseenOfferAnnouncements.length > 0 && (
                  <div className="rounded-xl border border-[#FDE68A] bg-[#FEFCE8] px-3.5 py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <Bell className="w-4 h-4 text-[#92400E] shrink-0 mt-0.5" aria-hidden="true" />
                      <div className="min-w-0">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-[#92400E]">
                          {unseenOfferAnnouncements[0].sourceType === 'package'
                            ? unseenOfferAnnouncements[0].offerType === 'trip'
                              ? 'New Beach Trip Posted'
                              : 'New Adventure Posted'
                            : `New Organiser ${
                                unseenOfferAnnouncements.length === 1
                                  ? 'Trip'
                                  : `Posts (${unseenOfferAnnouncements.length})`
                              }`}
                        </span>
                        <p className="text-xs font-bold text-[#181D17] truncate">
                          {unseenOfferAnnouncements[0].title}
                        </p>
                        <p className="text-[11px] text-[#4C5849] truncate">
                          By {unseenOfferAnnouncements[0].organizerName} · {unseenOfferAnnouncements[0].destination}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleViewOfferAnnouncement(unseenOfferAnnouncements[0])}
                      className="shrink-0 min-h-[32px] px-3 rounded-lg bg-[#92400E] hover:bg-[#78350F] text-white text-[11px] font-semibold cursor-pointer"
                    >
                      {unseenOfferAnnouncements[0].offerType === 'trip'
                        ? 'View Beach'
                        : unseenOfferAnnouncements[0].sourceType === 'package' || traveler
                        ? 'Explore'
                        : 'Sign In'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activePage === 'home' && (
          <section
            aria-label="Explore SIK Safaris pages"
            className="max-w-[1440px] mx-auto px-3.5 sm:px-6 lg:px-10 py-10 sm:py-14 space-y-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#181D17] dark:text-[#EEF2EC] tracking-tight">
                  Explore SIK Safaris
                </h2>
                <p className="mt-1.5 text-sm text-[#5A6657] dark:text-[#A4B0A0] max-w-2xl">
                  Select a dedicated page below to search adventures and beach trips, browse upcoming events, check your bookings, or reach our desk.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Featured: Packages & Trips Page */}
              <div className="md:col-span-2 bg-white dark:bg-[#151B14] border border-[#DCE3D9] dark:border-[#2A3327] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#2E502B] dark:text-[#9FC999]">
                      <Compass className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Search &amp; Book</span>
                    </div>
                    <h3 className="font-display text-xl sm:text-2xl font-bold text-[#181D17] dark:text-[#EEF2EC]">
                      {isOwner ? 'Packages & Pricing Studio' : 'Adventures & Beach Trips'}
                    </h3>
                    <p className="text-sm text-[#5A6657] dark:text-[#A4B0A0] max-w-xl tabular-nums">
                      {adventuresCount} East Africa Adventures · {tripsCount} Uganda Beach Trips posted by verified Trip Organisers.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setPackageMode('adventures');
                      setActiveCategory('All');
                      navigateToPage('packages');
                    }}
                    className="safari-btn-hover inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-[#2B302A] hover:bg-[#1E221D] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    <Compass className="w-3.5 h-3.5 text-[#B8D8B0] shrink-0" aria-hidden="true" />
                    <span className="tabular-nums">
                      {isOwner ? `Packages (${packages.length})` : `Adventures (${adventuresCount})`}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPackageMode('trips');
                      setActiveCategory('All');
                      navigateToPage('packages');
                    }}
                    className="safari-btn-hover inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] hover:bg-[#EDF1EB] text-[#181D17] dark:text-[#EEF2EC] text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    <Palmtree className="w-3.5 h-3.5 text-[#2E502B] dark:text-[#9FC999] shrink-0" aria-hidden="true" />
                    <span className="tabular-nums">Beach Trips ({tripsCount})</span>
                  </button>

                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => setOwnerPricingOpen(true)}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 rounded-xl border border-[#C7D8C2] dark:border-[#394B35] bg-[#EDF6EB] dark:bg-[#1E2E1B] hover:bg-[#DCEFD7] text-xs font-semibold text-[#14532D] dark:text-[#CBE6C6] whitespace-nowrap cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Manage Prices</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Incoming Events Page */}
              <div className="bg-white dark:bg-[#151B14] border border-[#DCE3D9] dark:border-[#2A3327] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#2E502B] dark:text-[#9FC999]">
                    <Bell className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="tabular-nums">{incomingEvents.length} Posted</span>
                  </div>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-[#181D17] dark:text-[#EEF2EC]">
                    Incoming Events
                  </h3>
                  <p className="text-xs sm:text-sm text-[#5A6657] dark:text-[#A4B0A0]">
                    Upcoming group safaris, beach escapes, and live community posts.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigateToPage('events')}
                  className="safari-btn-hover inline-flex items-center justify-between w-full min-h-[40px] px-4 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] hover:bg-[#EDF1EB] text-xs font-semibold text-[#181D17] dark:text-[#EEF2EC] cursor-pointer"
                >
                  <span>Open Incoming Events</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </button>
              </div>

              {/* Trip Organisers Page */}
              <div className="bg-white dark:bg-[#151B14] border border-[#DCE3D9] dark:border-[#2A3327] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#2E502B] dark:text-[#9FC999]">
                    <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Approved Hosts</span>
                  </div>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-[#181D17] dark:text-[#EEF2EC]">
                    Trip Organisers
                  </h3>
                  <p className="text-xs sm:text-sm text-[#5A6657] dark:text-[#A4B0A0]">
                    Browse organiser-hosted offers and enter organiser invite codes.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigateToPage('organisers')}
                  className="safari-btn-hover inline-flex items-center justify-between w-full min-h-[40px] px-4 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] hover:bg-[#EDF1EB] text-xs font-semibold text-[#181D17] dark:text-[#EEF2EC] cursor-pointer"
                >
                  <span>Open Trip Organisers</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </button>
              </div>

              {/* Bookings & Tickets Page */}
              <div className="bg-white dark:bg-[#151B14] border border-[#DCE3D9] dark:border-[#2A3327] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#2E502B] dark:text-[#9FC999]">
                    <Ticket className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="tabular-nums">{bookings.length} Reservations</span>
                  </div>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-[#181D17] dark:text-[#EEF2EC]">
                    Bookings &amp; Tickets
                  </h3>
                  <p className="text-xs sm:text-sm text-[#5A6657] dark:text-[#A4B0A0]">
                    View departure statuses, pay deposits, and download QR passes.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigateToPage('bookings')}
                  className="safari-btn-hover inline-flex items-center justify-between w-full min-h-[40px] px-4 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] hover:bg-[#EDF1EB] text-xs font-semibold text-[#181D17] dark:text-[#EEF2EC] cursor-pointer"
                >
                  <span>Open Bookings Page</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </button>
              </div>

              {/* Events Calendar Page */}
              <div className="bg-white dark:bg-[#151B14] border border-[#DCE3D9] dark:border-[#2A3327] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#2E502B] dark:text-[#9FC999]">
                    <CalendarDays className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Monthly Schedule</span>
                  </div>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-[#181D17] dark:text-[#EEF2EC]">
                    Events Calendar
                  </h3>
                  <p className="text-xs sm:text-sm text-[#5A6657] dark:text-[#A4B0A0]">
                    Inspect upcoming trip and safari dates across the month.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigateToPage('calendar')}
                  className="safari-btn-hover inline-flex items-center justify-between w-full min-h-[40px] px-4 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] hover:bg-[#EDF1EB] text-xs font-semibold text-[#181D17] dark:text-[#EEF2EC] cursor-pointer"
                >
                  <span>Open Calendar</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </button>
              </div>

              {/* Verified Reviews Page */}
              <div className="bg-white dark:bg-[#151B14] border border-[#DCE3D9] dark:border-[#2A3327] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#2E502B] dark:text-[#9FC999]">
                    <Star className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="tabular-nums">{reviews.length} Reviews</span>
                  </div>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-[#181D17] dark:text-[#EEF2EC]">
                    Verified Reviews
                  </h3>
                  <p className="text-xs sm:text-sm text-[#5A6657] dark:text-[#A4B0A0]">
                    Read traveler ratings or write feedback from your confirmed trip.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigateToPage('reviews')}
                  className="safari-btn-hover inline-flex items-center justify-between w-full min-h-[40px] px-4 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] hover:bg-[#EDF1EB] text-xs font-semibold text-[#181D17] dark:text-[#EEF2EC] cursor-pointer"
                >
                  <span>Read Reviews</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </button>
              </div>

              {/* About Us Page */}
              <div className="bg-white dark:bg-[#151B14] border border-[#DCE3D9] dark:border-[#2A3327] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#2E502B] dark:text-[#9FC999]">
                    <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Kampala · Arusha · Nairobi</span>
                  </div>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-[#181D17] dark:text-[#EEF2EC]">
                    About SIK Safaris
                  </h3>
                  <p className="text-xs sm:text-sm text-[#5A6657] dark:text-[#A4B0A0]">
                    Our small-group expedition standards and certified local guides.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigateToPage('about')}
                  className="safari-btn-hover inline-flex items-center justify-between w-full min-h-[40px] px-4 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] hover:bg-[#EDF1EB] text-xs font-semibold text-[#181D17] dark:text-[#EEF2EC] cursor-pointer"
                >
                  <span>About Us</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </button>
              </div>

              {/* Contacts & Inquiry Desk Page */}
              <div className="bg-white dark:bg-[#151B14] border border-[#DCE3D9] dark:border-[#2A3327] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#2E502B] dark:text-[#9FC999]">
                    <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Direct Concierge</span>
                  </div>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-[#181D17] dark:text-[#EEF2EC]">
                    Contact &amp; Custom Trips
                  </h3>
                  <p className="text-xs sm:text-sm text-[#5A6657] dark:text-[#A4B0A0]">
                    Request a bespoke East Africa itinerary or reach our dispatch desk.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigateToPage('contacts')}
                  className="safari-btn-hover inline-flex items-center justify-between w-full min-h-[40px] px-4 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] hover:bg-[#EDF1EB] text-xs font-semibold text-[#181D17] dark:text-[#EEF2EC] cursor-pointer"
                >
                  <span>Open Contact Desk</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </button>
              </div>

              {/* Owner Only: Co-Owners & Business Partners Page */}
              {isOwner && traveler && (
                <div className="bg-[#EDF6EB] dark:bg-[#1B2A19] border border-[#B8D8B0] dark:border-[#394B35] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#14532D] dark:text-[#B8D8B0]">
                      <Building2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="tabular-nums">
                        {partners.length} Partners · {coOwners.length} Co-Owners
                      </span>
                    </div>
                    <h3 className="font-display text-lg sm:text-xl font-bold text-[#181D17] dark:text-[#EEF2EC]">
                      Co-Owners &amp; Partners
                    </h3>
                    <p className="text-xs sm:text-sm text-[#3B4539] dark:text-[#B4C1B1]">
                      Track co-owners, partner settlements, and deals on a dedicated workspace page.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateToPage('partners')}
                    className="safari-btn-hover inline-flex items-center justify-between w-full min-h-[40px] px-4 rounded-xl bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-xs font-semibold cursor-pointer"
                  >
                    <span>Open Partners Page</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </section>
        )}

        {activePage === 'packages' && (
          <PackagesSection
            packages={packages}
            incomingEvents={incomingEvents}
            organizerOffers={organizerOffers}
            offerAnnouncements={offerAnnouncements}
            packageMode={packageMode}
            activeCategory={activeCategory}
            currency={currency}
            pricingConfig={pricingConfig}
            isOwner={isOwner}
            onSearchTrips={handleSearchOrganiserTrips}
            onBackHome={() => navigateToPage('home')}
            onChangeMode={setPackageMode}
            onChangeCategory={setActiveCategory}
            onChangeCurrency={setCurrency}
            onOpenOwnerPricing={() => {
              if (isOwner) setOwnerPricingOpen(true);
            }}
            onAddPackage={handleOpenAddPackage}
            onAddPackageWithBeach={handleOpenAddPackageWithBeach}
            onEditPackage={handleOpenEditPackage}
            onInspectItinerary={handleInspectItinerary}
            onBookPackage={handleOpenBookModal}
          />
        )}

        {activePage !== 'home' && activePage !== 'packages' && (
          <div className="pb-12">
            {/* Subpage Breadcrumb & Back Navigation */}
            <div className="max-w-[1440px] mx-auto px-3.5 sm:px-6 lg:px-10 pt-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => navigateToPage('home')}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] hover:bg-[#EDF1EB] dark:hover:bg-[#1E261C] text-xs font-semibold text-[#181D17] dark:text-[#EEF3EC] transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5 text-[#2E502B] dark:text-[#B8D8B0]" aria-hidden="true" />
                    <span>Back to Home</span>
                  </button>
                  <nav aria-label="Breadcrumb" className="text-xs text-[#5A6657] dark:text-[#A4B0A0] flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => navigateToPage('home')}
                      className="hover:text-[#181D17] dark:hover:text-white cursor-pointer"
                    >
                      Home
                    </button>
                    <span aria-hidden="true">/</span>
                    <span className="font-semibold text-[#181D17] dark:text-[#EEF2EC]">
                      {PAGE_META[activePage].label}
                    </span>
                  </nav>
                </div>
              </div>
            </div>

            {activePage === 'events' && (
              <IncomingEventsSection
                events={incomingEvents}
                traveler={traveler}
                bookings={bookings}
                currency={currency}
                currencyRates={pricingConfig.currencyRates}
                isOwner={isOwner}
                likingEventId={likingEventId}
                focusedQuery={focusedEventQuery}
                onSearchTrips={handleSearchOrganiserTrips}
                onToggleLike={handleToggleEventLike}
                onInquireEvent={handleInquireIncomingEvent}
                onRequestAdventureConnection={handleRequestAdventureConnection}
                onOpenSignIn={() => {
                  setSignInInitialTab('account');
                  setSignInOpen(true);
                }}
                onOpenOwnerCreateEvent={() => {
                  setEditingIncomingEvent(null);
                  setFocusIncomingEventId(null);
                  setOwnerEventsTab('create');
                  setOwnerEventsOpen(true);
                }}
                onOpenOwnerEditEvent={(ev) => {
                  setEditingIncomingEvent(ev);
                  setFocusIncomingEventId(ev.id);
                  setOwnerEventsTab('create');
                  setOwnerEventsOpen(true);
                }}
                onOpenOwnerViewLikes={(eventId) => {
                  setEditingIncomingEvent(null);
                  setFocusIncomingEventId(eventId ?? null);
                  setOwnerEventsTab('manage');
                  setOwnerEventsOpen(true);
                }}
                onDeleteEvent={handleDeleteIncomingEvent}
                onAuthorizeEvent={isOwner ? handleAuthorizeIncomingEvent : undefined}
              />
            )}

            {activePage === 'organisers' && (
              <OrganizerOffersSection
                traveler={traveler}
                offers={organizerOffers}
                bookings={bookings}
                currency={currency}
                currencyRates={pricingConfig.currencyRates}
                isOwner={isOwner}
                focusedQuery={focusedOfferQuery}
                activeInviteCode={activeInviteCode}
                inviteLookup={inviteLookup}
                onSearchTrips={handleSearchOrganiserTrips}
                onLookupInviteCode={handleLookupInviteCode}
                onClearInviteLookup={handleClearInviteLookup}
                onReserveInviteTrip={handleReserveInviteTrip}
                onRequestAdventureConnection={handleRequestAdventureConnection}
                onOpenSignIn={() => {
                  setSignInInitialTab('account');
                  setSignInOpen(true);
                }}
                onBookOffer={handleBookOrganizerOffer}
                onOpenAddOffer={() => {
                  setEditingOrganizerOffer(null);
                  setOrganizerOfferModalOpen(true);
                }}
                onOpenEditOffer={(offer) => {
                  setEditingOrganizerOffer(offer);
                  setOrganizerOfferModalOpen(true);
                }}
                onDeleteOffer={handleDeleteOrganizerOffer}
                onAuthorizeOffer={isOwner ? handleAuthorizeOrganizerOffer : undefined}
              />
            )}

            {activePage === 'bookings' && (
              <BookingsSection
                bookings={bookings}
                tickets={tickets}
                traveler={traveler}
                accounts={accounts}
                isOwner={isOwner}
                currency={currency}
                currencyRates={pricingConfig.currencyRates}
                onOpenSignIn={() => {
                  setSignInInitialTab('account');
                  setSignInOpen(true);
                }}
                onSignOutTraveler={handleSignOut}
                onOpenNewBooking={() => handleOpenBookModal()}
                onConfirmBooking={handleOwnerConfirmBooking}
                onCancelBooking={handleCancelBooking}
                onDeleteBooking={handleDeleteBooking}
                onOpenChatWithClient={handleOpenChatWithClient}
                onOpenOwnerTickets={() => {
                  setTicketPrefillBooking(null);
                  setOwnerTicketsTab('generate');
                  setOwnerTicketsOpen(true);
                }}
                onOpenPermitScanners={() => {
                  setTicketPrefillBooking(null);
                  setOwnerTicketsTab('devices');
                  setOwnerTicketsOpen(true);
                }}
                scannerDevicesCount={scannerDevices.length}
                onOpenQrScanner={() => setScannerOpen(true)}
                onOpenPartnersDashboard={() => navigateToPage('partners')}
                partnersCount={partners.length}
                onOpenOwnerEvents={() => {
                  setEditingIncomingEvent(null);
                  setFocusIncomingEventId(null);
                  setOwnerEventsTab('create');
                  setOwnerEventsOpen(true);
                }}
                eventsCount={incomingEvents.length}
                onIssueTicketForBooking={(bk) => {
                  setTicketPrefillBooking(bk);
                  setOwnerTicketsTab('generate');
                  setOwnerTicketsOpen(true);
                }}
                onViewTicketPass={openPublicTicketPassFromTicket}
                onPayBooking={isOwner ? undefined : handlePayBooking}
                onViewPaymentReceipt={handleViewPaymentReceipt}
                onOpenOwnerPayments={() => setOwnerPaymentsOpen(true)}
                pendingPaymentsCount={pendingPaymentsCount}
                payments={payments}
                onVerifyPayment={handleUpdateOwnerPaymentStatus}
              />
            )}

            {activePage === 'partners' && (
              isOwner && traveler ? (
                <OwnerPartnersDashboard
                  coOwners={coOwners}
                  partners={partners}
                  currency={currency}
                  currencyRates={pricingConfig.currencyRates}
                  currentOwnerEmail={traveler.email}
                  onSavePartner={handleSavePartner}
                  onDeletePartner={handleDeletePartner}
                  onRecordTransaction={handleRecordPartnerTransaction}
                  onDeleteTransaction={handleDeletePartnerTransaction}
                  onAddCoOwner={handleAddCoOwner}
                  onUpdateCoOwner={handleUpdateCoOwner}
                  onRemoveCoOwner={handleRemoveCoOwner}
                />
              ) : (
                <div className="max-w-xl mx-auto px-4 pt-10">
                  <div className="bg-white dark:bg-[#151B14] border border-[#DCE3D9] dark:border-[#2E382B] rounded-2xl p-6 text-center space-y-3">
                    <h2 className="font-display text-xl font-bold text-[#181D17] dark:text-[#EEF2EC]">
                      Owner Sign-In Required
                    </h2>
                    <p className="text-sm text-[#5A6657] dark:text-[#A4B0A0]">
                      Sign in with an authorized SIK Safaris Owner or Co-Owner account to access Partners &amp; Settlements.
                    </p>
                    <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSignInInitialTab('account');
                          setSignInOpen(true);
                        }}
                        className="min-h-[40px] px-4 rounded-xl bg-[#2B302A] hover:bg-[#1E221D] text-white text-xs font-semibold cursor-pointer"
                      >
                        Sign In
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateToPage('home')}
                        className="min-h-[40px] px-4 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] text-xs font-semibold text-[#181D17] dark:text-[#EEF2EC] cursor-pointer"
                      >
                        Return Home
                      </button>
                    </div>
                  </div>
                </div>
              )
            )}

            {activePage === 'calendar' && (
              <WorkoutCalendar
                events={
                  isOwner
                    ? incomingEvents
                    : incomingEvents.filter((ev) =>
                        !ev.organizerId
                          ? ev.approvalStatus !== 'rejected'
                          : ev.approvalStatus === 'approved'
                      )
                }
                isOwner={isOwner}
                currency={currency}
                currencyRates={pricingConfig.currencyRates}
                onAddEvent={handleSaveIncomingEvent}
                onDeleteEvent={handleDeleteIncomingEvent}
                onInquireEvent={handleInquireIncomingEvent}
              />
            )}

            {activePage === 'about' && <AboutSection />}

            {activePage === 'reviews' && (
              <div className="pt-6">
                <ReviewsSection
                  reviews={reviews}
                  bookings={bookings}
                  traveler={traveler}
                  isOwner={isOwner}
                  onOpenSignIn={() => {
                    setSignInInitialTab('account');
                    setSignInOpen(true);
                  }}
                  onSubmitReview={handleSubmitReview}
                  onDeleteReview={handleDeleteReview}
                />
              </div>
            )}

            {activePage === 'contacts' && (
              <ContactsSection
                traveler={traveler}
                packages={packages}
                isOwner={isOwner}
                contactDesk={contactDesk}
                onSaveContactDesk={isOwner ? handleSaveContactDesk : undefined}
                onSubmitCustomInquiry={handleCustomInquiry}
              />
            )}
          </div>
        )}
      </main>

      <footer className="border-t border-[#DCE3D9] dark:border-[#242D22] bg-white dark:bg-[#151B14]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#5A6657] dark:text-[#A4B0A0]">
          <p className="font-semibold text-[#181D17] dark:text-[#EEF2EC]">
            SIK Safaris · East Africa Adventures &amp; Uganda Beach Trips
          </p>
          <div className="flex flex-wrap items-center gap-4 sm:gap-5">
            <button
              type="button"
              onClick={() => navigateToPage('home')}
              className="hover:text-[#181D17] dark:hover:text-white transition-colors cursor-pointer"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => navigateToPage('events')}
              className="hover:text-[#181D17] dark:hover:text-white transition-colors cursor-pointer"
            >
              Incoming Events
            </button>
            <button
              type="button"
              onClick={() => navigateToPage('organisers')}
              className="hover:text-[#181D17] dark:hover:text-white transition-colors cursor-pointer"
            >
              Trip Organisers
            </button>
            <button
              type="button"
              onClick={() => navigateToPage('packages')}
              className="hover:text-[#181D17] dark:hover:text-white transition-colors cursor-pointer"
            >
              Packages
            </button>
            <button
              type="button"
              onClick={() => navigateToPage('bookings')}
              className="hover:text-[#181D17] dark:hover:text-white transition-colors cursor-pointer"
            >
              Bookings
            </button>
            <button
              type="button"
              onClick={() => navigateToPage('calendar')}
              className="hover:text-[#181D17] dark:hover:text-white transition-colors cursor-pointer"
            >
              Events Calendar
            </button>
            <button
              type="button"
              onClick={() => navigateToPage('reviews')}
              className="hover:text-[#181D17] dark:hover:text-white transition-colors cursor-pointer"
            >
              Reviews
            </button>
            <button
              type="button"
              onClick={() => navigateToPage('about')}
              className="hover:text-[#181D17] dark:hover:text-white transition-colors cursor-pointer"
            >
              About Us
            </button>
            <button
              type="button"
              onClick={() => navigateToPage('contacts')}
              className="hover:text-[#181D17] dark:hover:text-white transition-colors cursor-pointer"
            >
              Contacts
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="hover:text-[#181D17] dark:hover:text-white transition-colors cursor-pointer"
            >
              Settings
            </button>
            {isOwner && (
              <>
                <button
                  type="button"
                  onClick={() => setScannerOpen(true)}
                  className="font-semibold text-[#2E502B] hover:text-[#181D17] transition-colors cursor-pointer"
                >
                  Co-Owner QR Scanner
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTicketPrefillBooking(null);
                    setOwnerTicketsTab('devices');
                    setOwnerTicketsOpen(true);
                  }}
                  className="font-semibold text-[#2E502B] hover:text-[#181D17] transition-colors cursor-pointer"
                >
                  Permit Scanners
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingIncomingEvent(null);
                    setFocusIncomingEventId(null);
                    setOwnerEventsTab('manage');
                    setOwnerEventsOpen(true);
                  }}
                  className="font-semibold text-[#2E502B] hover:text-[#181D17] transition-colors cursor-pointer"
                >
                  Incoming Events
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTicketPrefillBooking(null);
                    setOwnerTicketsTab('generate');
                    setOwnerTicketsOpen(true);
                  }}
                  className="font-semibold text-[#2E502B] hover:text-[#181D17] transition-colors cursor-pointer"
                >
                  Tickets &amp; QR
                </button>
                <button
                  type="button"
                  onClick={() => setOwnerPaymentsOpen(true)}
                  className="font-semibold text-[#2E502B] hover:text-[#181D17] transition-colors cursor-pointer"
                >
                  Payments{pendingPaymentsCount > 0 ? ` (${pendingPaymentsCount})` : ''}
                </button>
                <button
                  type="button"
                  onClick={() => setOwnerPricingOpen(true)}
                  className="font-semibold text-[#2E502B] hover:text-[#181D17] transition-colors cursor-pointer"
                >
                  Owner Pricing
                </button>
                <button
                  type="button"
                  onClick={() => navigateToPage('partners')}
                  className="font-semibold text-[#2E502B] hover:text-[#181D17] transition-colors cursor-pointer"
                >
                  Co-Owners &amp; Partners
                </button>
              </>
            )}
          </div>
        </div>
      </footer>

      <BookingModal
        mode={modalMode}
        packages={bookablePackages}
        selectedPackage={selectedPackage}
        traveler={traveler}
        currency={currency}
        pricingConfig={pricingConfig}
        reviews={reviews}
        activeInviteCode={activeInviteCode}
        bookings={bookings}
        onChangeCurrency={setCurrency}
        onClose={() => setModalMode(null)}
        onSwitchToBook={(pkg) => {
          setSelectedPackage(pkg);
          setModalMode('book');
        }}
        onConfirmBooking={handleConfirmBooking}
        onReportOrganizerViolation={traveler ? handleReportOrganizerViolation : undefined}
      />

      <PackageEditorModal
        isOpen={isOwner && editorOpen}
        initialType={editorInitialType}
        editingPackage={editingPackage}
        prefillBeach={prefillBeach}
        currency={currency}
        currencyRates={pricingConfig.currencyRates}
        onClose={() => {
          setEditorOpen(false);
          setEditingPackage(null);
          setPrefillBeach(null);
        }}
        onSavePackage={handleSavePackage}
        onDeletePackage={handleDeletePackage}
      />

      <OwnerPricingModal
        isOpen={isOwner && ownerPricingOpen}
        packages={packages}
        currency={currency}
        pricingConfig={pricingConfig}
        onChangeCurrency={setCurrency}
        onClose={() => setOwnerPricingOpen(false)}
        onSaveAllPricing={handleSaveAllPricing}
      />

      <SignInModal
        isOpen={signInOpen}
        initialOwnerTab={signInInitialTab}
        ownerClaimRequired={ownerClaimRequired}
        userRole={userRole}
        organizerProfile={organizerProfile}
        pendingOrganizersCount={pendingOrganizersCount}
        violationOrganizersCount={violationOrganizersCount}
        traveler={traveler}
        accounts={accounts}
        coOwners={coOwners}
        organizers={organizers}
        cloudConnected={cloudConnected}
        onConnectCloudSync={isOwner ? handleConnectCloudSync : undefined}
        bookings={bookings}
        inquiries={inquiries}
        payments={payments}
        tickets={tickets}
        currency={currency}
        currencyRates={pricingConfig.currencyRates}
        onChangeCurrency={setCurrency}
        theme={theme}
        onChangeTheme={setTheme}
        contactDesk={contactDesk}
        onPayBooking={isOwner ? undefined : handlePayBooking}
        onViewPaymentReceipt={handleViewPaymentReceipt}
        onViewTicketPass={openPublicTicketPassFromTicket}
        unreadChatCount={unreadChatCount}
        ticketsCount={tickets.length}
        scannerDevicesCount={scannerDevices.length}
        incomingEventsCount={incomingEvents.length}
        partnersCount={partners.length}
        packagesCount={packages.length}
        onClose={() => setSignInOpen(false)}
        onAuthenticate={handleAuthenticate}
        onOrganizerApply={handleOrganizerApply}
        onGoogleSignIn={isGoogleSignInConfigured() ? handleGoogleSignIn : undefined}
        onAppleSignIn={isAppleSignInConfigured() ? handleAppleSignIn : undefined}
        onRequestPasswordReset={handleRequestPasswordReset}
        onChangePassword={handleChangePassword}
        onUnlockClientAccount={isOwner ? handleUnlockClientAccount : undefined}
        onLockClientAccount={isOwner ? handleLockClientAccount : undefined}
        onDeleteClientAccount={isOwner ? handleDeleteClientAccount : undefined}
        onOpenChatWithClient={handleOpenChatWithClient}
        onOpenChatDrawer={() => {
          setSignInOpen(false);
          setChatOpen(true);
        }}
        onOpenPackagesPage={() => {
          setSignInOpen(false);
          scrollToSection('packages-section');
        }}
        onOpenOwnerEvents={() => {
          setSignInOpen(false);
          setEditingIncomingEvent(null);
          setFocusIncomingEventId(null);
          setOwnerEventsTab('manage');
          setOwnerEventsOpen(true);
        }}
        onOpenPartnersDashboard={() => {
          setSignInOpen(false);
          scrollToSection('owner-partners-dashboard');
        }}
        onOpenOwnerTickets={() => {
          setSignInOpen(false);
          setTicketPrefillBooking(null);
          setOwnerTicketsTab('generate');
          setOwnerTicketsOpen(true);
        }}
        onOpenOwnerPayments={() => {
          setSignInOpen(false);
          setOwnerPaymentsOpen(true);
        }}
        pendingPaymentsCount={pendingPaymentsCount}
        onOpenPermitScanners={() => {
          setSignInOpen(false);
          setTicketPrefillBooking(null);
          setOwnerTicketsTab('devices');
          setOwnerTicketsOpen(true);
        }}
        onOpenQrScanner={() => {
          setSignInOpen(false);
          setScannerOpen(true);
        }}
        onOpenOwnerOrganizers={(focusOrgId) => {
          setSignInOpen(false);
          setFocusOrgIdInModal(focusOrgId ?? null);
          setOwnerOrganizersOpen(true);
        }}
        onOpenOrganizerDashboard={() => {
          setSignInOpen(false);
          setOrganizerDashboardOpen(true);
        }}
        initialInviteCode={activeInviteCode}
        onConnectAdventure={isOwner ? handleOwnerConnectAdventure : undefined}
        onMarkInquiryRead={(id) => {
          if (!isOwner || !authToken) return;
          setInquiries((prev) => prev.map((inq) => (inq.id === id ? { ...inq, read: true } : inq)));
          markInquiryReadApi(authToken, id).catch(() => {});
        }}
        onMarkAllInquiriesRead={() => {
          if (!isOwner || !authToken) return;
          setInquiries((prev) => prev.map((inq) => ({ ...inq, read: true })));
          markAllInquiriesReadApi(authToken).catch(() => {});
        }}
        onDeleteInquiry={(id) => {
          if (!isOwner || !authToken) return;
          setInquiries((prev) => prev.filter((inq) => inq.id !== id));
          deleteInquiryApi(authToken, id).catch(() => {});
          void deleteInquiryFromFirestore(id).catch(() => {});
        }}
        onSignOut={handleSignOut}
      />

      <OwnerEventsModal
        isOpen={isOwner && ownerEventsOpen}
        initialTab={ownerEventsTab}
        editingEvent={editingIncomingEvent}
        focusEventId={focusIncomingEventId}
        events={incomingEvents}
        currency={currency}
        currencyRates={pricingConfig.currencyRates}
        onSaveEvent={handleSaveIncomingEvent}
        onDeleteEvent={handleDeleteIncomingEvent}
        onOpenChatWithClient={handleOpenChatWithClient}
        onClose={() => {
          setOwnerEventsOpen(false);
          setEditingIncomingEvent(null);
          setFocusIncomingEventId(null);
        }}
      />

      <OrganizerOfferModal
        isOpen={isOwner && organizerOfferModalOpen}
        editingOffer={editingOrganizerOffer}
        partners={partners}
        currency={currency}
        currencyRates={pricingConfig.currencyRates}
        onSaveOffer={handleSaveOrganizerOffer}
        onDeleteOffer={handleDeleteOrganizerOffer}
        onClose={() => {
          setOrganizerOfferModalOpen(false);
          setEditingOrganizerOffer(null);
        }}
      />

      <OwnerOrganizersModal
        isOpen={isOwner && ownerOrganizersOpen}
        organizers={organizers}
        offers={organizerOffers}
        events={incomingEvents}
        bookings={bookings}
        tickets={tickets}
        accounts={accounts}
        chatMessages={chatMessages}
        inquiries={inquiries}
        reviews={reviews}
        initialFocusOrgId={focusOrgIdInModal}
        currency={currency}
        currencyRates={pricingConfig.currencyRates}
        onSaveOrganizer={handleSaveOwnerOrganizer}
        onApproveOrganizer={handleApproveOrganizer}
        onKickOrganizer={handleKickOrganizer}
        onDeleteOrganizer={handleDeleteOrganizer}
        onSetInviteCode={handleSetOrganizerInviteCode}
        onRecordCommission={handleRecordOrganizerCommission}
        onManageViolation={handleManageOrganizerViolation}
        onSendOrganizerMessage={handleSendOrganizerMessage}
        onMarkOrgChatRead={handleMarkChatThreadRead}
        onDeleteOffer={handleDeleteOrganizerOffer}
        onDeleteEvent={handleDeleteIncomingEvent}
        onAuthorizeOffer={handleAuthorizeOrganizerOffer}
        onAuthorizeEvent={handleAuthorizeIncomingEvent}
        onConfirmBooking={handleOwnerConfirmBooking}
        onConnectAdventure={handleOwnerConnectAdventure}
        onClose={() => {
          setOwnerOrganizersOpen(false);
          setFocusOrgIdInModal(null);
        }}
      />

      <OrganizerDashboardModal
        isOpen={isOrganizer && organizerDashboardOpen}
        organizer={organizerProfile}
        offers={organizerOffers.filter((o) => o.organizerId === organizerProfile?.id)}
        events={incomingEvents.filter((ev) => ev.organizerId === organizerProfile?.id)}
        bookings={bookings.filter(
          (b) =>
            b.organizerId === organizerProfile?.id ||
            (b.organizerEmail &&
              organizerProfile?.email &&
              b.organizerEmail.trim().toLowerCase() === organizerProfile.email.trim().toLowerCase())
        )}
        tickets={tickets.filter((t) => t.organizerId === organizerProfile?.id)}
        invitedClients={invitedClients}
        chatMessages={chatMessages.filter(
          (m) =>
            organizerProfile?.email &&
            m.clientEmail.toLowerCase() === organizerProfile.email.toLowerCase()
        )}
        reviews={reviews.filter(
          (r) =>
            r.organizerId === organizerProfile?.id ||
            (r.organizerName &&
              organizerProfile?.businessName &&
              r.organizerName.toLowerCase() === organizerProfile.businessName.toLowerCase())
        )}
        currency={currency}
        currencyRates={pricingConfig.currencyRates}
        onSendMessageToOwner={handleOrgSendMessageToOwner}
        onMarkOwnerChatRead={handleOrgMarkChatRead}
        onSaveOffer={handleOrgSaveOffer}
        onDeleteOffer={handleOrgDeleteOffer}
        onSaveEvent={handleOrgSaveEvent}
        onDeleteEvent={handleOrgDeleteEvent}
        onConfirmBooking={handleOrgConfirmBooking}
        onCancelBooking={handleCancelBooking}
        onGenerateTickets={handleOrgGenerateTickets}
        onUpdateTicketStatus={handleOrgUpdateTicketStatus}
        onDeleteTicket={handleOrgDeleteTicket}
        onVerifyTicket={handleOrgVerifyTicket}
        onSaveBranding={handleOrgSaveBranding}
        onOpenScanner={() => setScannerOpen(true)}
        onPayCommission={(amountDueUsd) => {
          if (!organizerProfile) return;
          setPaymentModalTarget({
            kind: 'commission',
            organizer: organizerProfile,
            amountDueUsd,
          });
        }}
        onPreviewTicketPass={(pass) => {
          setPassModalDesign(resolveDesignForPass(pass, organizerProfile?.id));
          setPassModalData(pass);
          setPassModalError('');
          setPassModalLoading(false);
          setPassModalOpen(true);
        }}
        onClose={() => setOrganizerDashboardOpen(false)}
      />

      <OwnerTicketsModal
        isOpen={isOwner && ownerTicketsOpen}
        initialTab={ownerTicketsTab}
        prefillBooking={ticketPrefillBooking}
        packages={packages}
        bookings={bookings}
        tickets={tickets}
        scannerDevices={scannerDevices}
        ticketDesign={ticketDesign}
        savedTicketDesigns={savedTicketDesigns}
        onSaveTicketDesign={handleSaveTicketDesign}
        onSaveSavedDesign={handleSaveSavedTicketDesign}
        onDeleteSavedDesign={handleDeleteSavedTicketDesign}
        onGenerateTickets={handleGenerateTickets}
        onUpdateTicketStatus={handleUpdateTicketStatus}
        onDeleteTicket={handleDeleteTicket}
        onCreateScannerDevice={handleCreateScannerDevice}
        onRotateScannerDevice={handleRotateScannerDevice}
        onToggleScannerDevice={handleToggleScannerDevice}
        onRenameScannerDevice={handleRenameScannerDevice}
        onDeleteScannerDevice={handleDeleteScannerDevice}
        onPreviewTicketPass={(pass) => {
          setPassModalDesign(resolveDesignForPass(pass));
          setPassModalData(pass);
          setPassModalError('');
          setPassModalLoading(false);
          setPassModalOpen(true);
        }}
        onOpenScanner={() => {
          setOwnerTicketsOpen(false);
          setScannerOpen(true);
        }}
        onClose={() => {
          setOwnerTicketsOpen(false);
          setTicketPrefillBooking(null);
        }}
      />

      <MobileQrScannerModal
        isOpen={
          scannerOpen &&
          (isOwner ||
            (isOrganizer && organizerProfile?.status === 'approved') ||
            Boolean(scannerToken) ||
            Boolean(initialPairCode && initialPairKey))
        }
        isOwner={isOwner}
        ownerToken={authToken}
        isOrganizer={isOrganizer && organizerProfile?.status === 'approved'}
        organizerToken={authToken}
        organizerProfile={organizerProfile}
        organizerTripChoices={[
          ...organizerOffers
            .filter((o) => o.organizerId === organizerProfile?.id)
            .map((o) => ({ id: o.id, title: o.title })),
          ...incomingEvents
            .filter((ev) => ev.organizerId === organizerProfile?.id)
            .map((ev) => ({ id: ev.id, title: ev.title })),
        ]}
        scannerToken={scannerToken}
        scannerDevice={scannerDevice}
        initialPairCode={initialPairCode}
        initialPairKey={initialPairKey}
        onPairedDevice={(token, device) => {
          setScannerToken(token);
          setScannerDevice(device);
          setInitialPairCode('');
          setInitialPairKey('');
        }}
        onClearPairedDevice={() => {
          setScannerToken(null);
          setScannerDevice(null);
        }}
        onUpdateOrganizerTicketStatus={
          isOrganizer ? handleOrgUpdateTicketStatus : undefined
        }
        onTicketRedeemed={() => {
          if (isOwner && authToken) {
            fetchOwnerDataApi(authToken)
              .then((ownerData) => {
                if (!ownerData || typeof ownerData !== 'object') return;
                if (Array.isArray(ownerData.tickets)) setTickets(ownerData.tickets);
                if (Array.isArray(ownerData.scannerDevices)) {
                  setScannerDevices(ownerData.scannerDevices);
                }
              })
              .catch(() => {});
          } else if (isOrganizer && authToken) {
            fetchOrganizerDataApi(authToken)
              .then((orgData) => {
                if (!orgData || typeof orgData !== 'object') return;
                if (Array.isArray(orgData.tickets)) setTickets(orgData.tickets);
              })
              .catch(() => {});
          }
        }}
        onClose={() => setScannerOpen(false)}
      />

      <TicketPassModal
        isOpen={passModalOpen}
        pass={passModalData}
        design={passModalDesign}
        loading={passModalLoading}
        errorMessage={passModalError}
        onClose={() => setPassModalOpen(false)}
      />

      <PaymentModal
        isOpen={Boolean(paymentModalTarget)}
        target={paymentModalTarget}
        authToken={authToken}
        currency={currency}
        currencyRates={pricingConfig.currencyRates}
        paymentSettings={paymentSettings}
        onChangeCurrency={setCurrency}
        onPaymentCompleted={handlePaymentCompleted}
        onViewTicketPass={openPublicTicketPassFromTicket}
        onClose={() => setPaymentModalTarget(null)}
      />

      <OwnerPaymentsModal
        isOpen={isOwner && ownerPaymentsOpen}
        payments={payments}
        paymentSettings={paymentSettings}
        currency={currency}
        currencyRates={pricingConfig.currencyRates}
        onSaveSettings={handleSaveOwnerPaymentSettings}
        onUpdatePaymentStatus={handleUpdateOwnerPaymentStatus}
        onViewReceipt={(payment) => {
          const ticket = payment.bookingId
            ? tickets.find((t) => t.bookingId === payment.bookingId)
            : undefined;
          setPaymentModalTarget({ kind: 'receipt', payment, ticket });
        }}
        onClose={() => setOwnerPaymentsOpen(false)}
      />

      <ClientChatBox
        isOpen={chatOpen}
        isOwner={isOwner}
        traveler={traveler}
        selectedClientEmail={chatTargetEmail}
        accounts={accounts}
        bookings={bookings}
        inquiries={inquiries}
        messages={chatMessages}
        onToggleOpen={setChatOpen}
        onSelectClient={setChatTargetEmail}
        onSendMessage={handleSendChatMessage}
        onMarkThreadRead={handleMarkChatThreadRead}
        onOpenSignIn={() => {
          setSignInInitialTab('account');
          setSignInOpen(true);
        }}
      />

      <SettingsModal
        isOpen={settingsOpen}
        theme={theme}
        onChangeTheme={setTheme}
        currency={currency}
        onChangeCurrency={setCurrency}
        traveler={traveler}
        isOwner={isOwner}
        onOpenAccount={() => {
          setSettingsOpen(false);
          setSignInInitialTab('account');
          setSignInOpen(true);
        }}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
