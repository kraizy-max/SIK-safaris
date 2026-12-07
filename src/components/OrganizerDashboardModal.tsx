import {
  AlertTriangle,
  Building2,
  CalendarDays,
  CheckCircle2,
  Compass,
  Copy,
  Eye,
  Heart,
  Image as ImageIcon,
  KeyRound,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  Minus,
  Navigation,
  Palette,
  Palmtree,
  Pencil,
  Phone,
  Plus,
  QrCode,
  ScanLine,
  Send,
  ShieldCheck,
  Star,
  Ticket,
  Trash2,
  Upload,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { ChangeEvent, FormEvent, KeyboardEvent as ReactKeyboardEvent, useEffect, useState } from 'react';
import {
  CURRENCY_CONFIG,
  CURRENCY_LIST,
  DEFAULT_ORGANIZER_DASHBOARD_DESIGN,
  GALLERY_PRESETS,
  buildOrganizerTicketDesign,
  convertFromUsd,
  formatMoney,
  formatTicketMoney,
  formatWhatsAppHref,
  getOrganizerInitials,
  sanitizeOrganizerInitialsInput,
} from '../data/safariData';
import type { PublicTicketPass } from '../services/api';
import { UgandaBeachSelector, findDirectoryUgandaBeach } from './UgandaBeachSelector';
import {
  CurrencyCode,
  DirectChatMessage,
  IncomingEvent,
  InvitedClientSummary,
  OrganizerDashboardDesign,
  OrganizerTripOffer,
  PackageType,
  SafariTicket,
  TicketDesignConfig,
  TicketLayoutStyle,
  TicketPaymentStatus,
  TicketStatus,
  TicketTier,
  TicketVerificationResult,
  TripBooking,
  TripOrganizer,
  TripReview,
} from '../types/safari';
import { isDarkHexColor } from '../utils/ticketQr';
import { TicketPreviewCard } from './TicketPreviewCard';

interface OrganizerDashboardModalProps {
  isOpen: boolean;
  organizer: TripOrganizer | null;
  offers: OrganizerTripOffer[];
  events: IncomingEvent[];
  bookings: TripBooking[];
  tickets: SafariTicket[];
  invitedClients?: InvitedClientSummary[];
  chatMessages?: DirectChatMessage[];
  reviews?: TripReview[];
  currency: CurrencyCode;
  currencyRates: Record<CurrencyCode, number>;
  onSendMessageToOwner?: (text: string) => Promise<void>;
  onMarkOwnerChatRead?: () => void;
  onSaveOffer: (payload: {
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
  }) => Promise<void>;
  onDeleteOffer: (id: string) => Promise<void>;
  onSaveEvent: (payload: {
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
  }) => Promise<void>;
  onDeleteEvent: (id: string) => Promise<void>;
  onConfirmBooking: (id: string) => Promise<void>;
  onCancelBooking: (id: string) => Promise<void>;
  onGenerateTickets: (payload: {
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
  }) => Promise<SafariTicket[]>;
  onUpdateTicketStatus: (
    id: string,
    status: TicketStatus,
    paymentStatus?: TicketPaymentStatus
  ) => Promise<void>;
  onDeleteTicket: (id: string) => Promise<void>;
  onVerifyTicket: (
    qrPayload: string,
    mode: 'check' | 'redeem',
    expectedPackageId?: string
  ) => Promise<TicketVerificationResult>;
  onPreviewTicketPass: (pass: PublicTicketPass) => void;
  onSaveBranding?: (payload: {
    initials?: string;
    logoUrl?: string;
    phone?: string;
    whatsapp?: string;
    dashboardDesign?: Partial<OrganizerDashboardDesign>;
    ticketDesign?: Partial<TicketDesignConfig>;
  }) => Promise<void>;
  onOpenScanner?: () => void;
  onPayCommission?: (amountDueUsd: number) => void;
  onClose: () => void;
}

const EAST_AFRICA_COUNTRIES = ['Uganda', 'Tanzania', 'Kenya', 'Rwanda'];

const PICKUP_PRESETS = [
  'Kampala — City Square',
  'Kampala — Acacia Mall',
  'Entebbe — Victoria Mall',
  'Jinja — Main Stage',
];

const DASHBOARD_THEME_PRESETS: Array<{ name: string; design: Omit<OrganizerDashboardDesign, 'logoUrl'> }> = [
  {
    name: 'Savanna Pine',
    design: {
      headerBgColor: '#2B302A',
      primaryColor: '#2E502B',
      accentColor: '#4A6B47',
      surfaceColor: '#F8FAF7',
      textColor: '#181D17',
    },
  },
  {
    name: 'Victoria Navy',
    design: {
      headerBgColor: '#0F2942',
      primaryColor: '#1D4ED8',
      accentColor: '#0284C7',
      surfaceColor: '#F4F8FC',
      textColor: '#0F172A',
    },
  },
  {
    name: 'Sunbaked Amber',
    design: {
      headerBgColor: '#3B2314',
      primaryColor: '#9A3412',
      accentColor: '#D97706',
      surfaceColor: '#FFFBF5',
      textColor: '#29170D',
    },
  },
  {
    name: 'Emerald Ridge',
    design: {
      headerBgColor: '#064E3B',
      primaryColor: '#047857',
      accentColor: '#10B981',
      surfaceColor: '#F2FBF7',
      textColor: '#062C22',
    },
  },
];

function sanitizeWholeNumberInput(raw: string): string {
  return raw.replace(/\D/g, '').replace(/^0+/, '');
}

function sanitizeMoneyInput(raw: string): string {
  const cleaned = raw.replace(/[^\d.]/g, '');
  const parts = cleaned.split('.');
  const integerPart = (parts[0] ?? '').replace(/^0+(?=\d)/, '');
  if (parts.length > 1) {
    return `${integerPart || '0'}.${parts.slice(1).join('').slice(0, 2)}`;
  }
  return integerPart;
}

function formatDaysLabel(days: number): string {
  const safe = Math.max(1, Math.round(days));
  if (safe === 1) return '1 Day';
  const nights = safe - 1;
  return `${safe} Days / ${nights} ${nights === 1 ? 'Night' : 'Nights'}`;
}

function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file'));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const maxWidth = 960;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function OrganizerDashboardModal({
  isOpen,
  organizer,
  offers,
  events,
  bookings,
  tickets,
  invitedClients = [],
  chatMessages = [],
  reviews = [],
  currency,
  currencyRates,
  onSendMessageToOwner,
  onMarkOwnerChatRead,
  onSaveOffer,
  onDeleteOffer,
  onSaveEvent,
  onDeleteEvent,
  onConfirmBooking,
  onCancelBooking,
  onGenerateTickets,
  onUpdateTicketStatus,
  onDeleteTicket,
  onVerifyTicket,
  onPreviewTicketPass,
  onSaveBranding,
  onOpenScanner,
  onPayCommission,
  onClose,
}: OrganizerDashboardModalProps) {
  const [activeTab, setActiveTab] = useState<
    'trips' | 'events' | 'bookings' | 'tickets' | 'clients' | 'design' | 'chat'
  >('trips');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [copiedInviteCode, setCopiedInviteCode] = useState(false);
  const [copiedInviteLink, setCopiedInviteLink] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [sendingChat, setSendingChat] = useState(false);

  // Trip / Adventure Offer form
  const [showOfferForm, setShowOfferForm] = useState(false);
  const [editingOfferId, setEditingOfferId] = useState<string | undefined>(undefined);
  const [offerType, setOfferType] = useState<PackageType>('trip');
  const [offerTitle, setOfferTitle] = useState('');
  const [offerCountry, setOfferCountry] = useState('Uganda');
  const [offerDestination, setOfferDestination] = useState('');
  const [offerDate, setOfferDate] = useState('');
  const [offerDaysText, setOfferDaysText] = useState('1');
  const [offerPriceCurrency, setOfferPriceCurrency] = useState<CurrencyCode>(currency);
  const [offerPriceText, setOfferPriceText] = useState('');
  const [offerSpots, setOfferSpots] = useState('');
  const [offerPickups, setOfferPickups] = useState<string[]>([]);
  const [offerPickupInput, setOfferPickupInput] = useState('');
  const [offerImageUrl, setOfferImageUrl] = useState(GALLERY_PRESETS[0]?.url ?? '');
  const [offerSummary, setOfferSummary] = useState('');
  const [offerHighlightsText, setOfferHighlightsText] = useState('');
  const [offerActive, setOfferActive] = useState(true);
  const [savingOffer, setSavingOffer] = useState(false);
  const [confirmDeleteOfferId, setConfirmDeleteOfferId] = useState<string | null>(null);
  const [offerCustomBeachMode, setOfferCustomBeachMode] = useState(false);

  // Incoming Event form
  const [showEventForm, setShowEventForm] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | undefined>(undefined);
  const [evType, setEvType] = useState<PackageType>('adventure');
  const [evTitle, setEvTitle] = useState('');
  const [evCountry, setEvCountry] = useState('Uganda');
  const [evLocation, setEvLocation] = useState('');
  const [evDate, setEvDate] = useState('');
  const [evDaysText, setEvDaysText] = useState('1');
  const [evPriceCurrency, setEvPriceCurrency] = useState<CurrencyCode>(currency);
  const [evPriceText, setEvPriceText] = useState('');
  const [evSpots, setEvSpots] = useState('');
  const [evPickups, setEvPickups] = useState<string[]>([]);
  const [evPickupInput, setEvPickupInput] = useState('');
  const [evImageUrl, setEvImageUrl] = useState(GALLERY_PRESETS[2]?.url ?? '');
  const [evSummary, setEvSummary] = useState('');
  const [evHighlightsText, setEvHighlightsText] = useState('');
  const [savingEvent, setSavingEvent] = useState(false);
  const [confirmDeleteEventId, setConfirmDeleteEventId] = useState<string | null>(null);
  const [expandedLikesEventId, setExpandedLikesEventId] = useState<string | null>(null);
  const [evCustomBeachMode, setEvCustomBeachMode] = useState(false);

  // Tickets & QR state (strictly own trips)
  const [selectedBookingId, setSelectedBookingId] = useState('');
  const [selectedTripId, setSelectedTripId] = useState('');
  const [tktHolderName, setTktHolderName] = useState('');
  const [tktSecondaryHolder, setTktSecondaryHolder] = useState('');
  const [tktHolderEmail, setTktHolderEmail] = useState('');
  const [tktHolderPhone, setTktHolderPhone] = useState('');
  const [tktHolderWhatsapp, setTktHolderWhatsapp] = useState('');
  const [tktDepartureDate, setTktDepartureDate] = useState('');
  const [tktGuestsCount, setTktGuestsCount] = useState('1');
  const [tktQuantity, setTktQuantity] = useState('1');
  const [tktTier, setTktTier] = useState<TicketTier>('Regular');
  const [tktPaymentStatus, setTktPaymentStatus] = useState<TicketPaymentStatus>('Paid');
  const [tktCurrency, setTktCurrency] = useState<CurrencyCode>('UGX');
  const [tktTotalAmount, setTktTotalAmount] = useState('');
  const [tktAmountPaid, setTktAmountPaid] = useState('');
  const [tktNotes, setTktNotes] = useState('');
  const [generatingTickets, setGeneratingTickets] = useState(false);

  // Organiser trip-scoped ticket verifier
  const [verifyPayload, setVerifyPayload] = useState('');
  const [verifyTripFilterId, setVerifyTripFilterId] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<TicketVerificationResult | null>(null);

  // Brand & Dashboard Design Studio state
  const [brandInitials, setBrandInitials] = useState('');
  const [brandLogoUrl, setBrandLogoUrl] = useState('');
  const [brandPhone, setBrandPhone] = useState('');
  const [brandWhatsapp, setBrandWhatsapp] = useState('');
  const [dashDesign, setDashDesign] = useState<OrganizerDashboardDesign>(
    DEFAULT_ORGANIZER_DASHBOARD_DESIGN
  );
  const [tktDesign, setTktDesign] = useState<TicketDesignConfig>(() =>
    organizer
      ? buildOrganizerTicketDesign(organizer)
      : buildOrganizerTicketDesign({
          businessName: 'Organiser',
          phone: '',
          email: '',
        })
  );
  const [savingBranding, setSavingBranding] = useState(false);

  const unreadOwnerMessages = chatMessages.filter(
    (m) => m.senderRole === 'owner' && !m.readByClient
  ).length;
  const unresolvedViolations = (organizer?.violations ?? []).filter((v) => !v.resolved);

  useEffect(() => {
    if (!isOpen) return;
    setNotice(null);
    setVerifyResult(null);
    setCopiedInviteCode(false);
    setCopiedInviteLink(false);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !organizer) return;
    setBrandInitials(getOrganizerInitials(organizer.businessName, organizer.initials));
    const resolvedLogo =
      organizer.logoUrl || organizer.dashboardDesign?.logoUrl || organizer.avatarUrl || '';
    setBrandLogoUrl(resolvedLogo);
    setBrandPhone(organizer.phone || '');
    setBrandWhatsapp(organizer.whatsapp || '');
    setDashDesign({
      ...DEFAULT_ORGANIZER_DASHBOARD_DESIGN,
      ...(organizer.dashboardDesign ?? {}),
      logoUrl: resolvedLogo,
    });
    setTktDesign(buildOrganizerTicketDesign(organizer));
  }, [isOpen, organizer]);

  useEffect(() => {
    if (!isOpen || activeTab !== 'chat' || unreadOwnerMessages === 0 || !onMarkOwnerChatRead) {
      return;
    }
    onMarkOwnerChatRead();
  }, [isOpen, activeTab, unreadOwnerMessages, onMarkOwnerChatRead]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !organizer) return null;

  const activeDashDesign: OrganizerDashboardDesign =
    activeTab === 'design'
      ? { ...dashDesign, logoUrl: brandLogoUrl || dashDesign.logoUrl || '' }
      : {
          ...DEFAULT_ORGANIZER_DASHBOARD_DESIGN,
          ...(organizer.dashboardDesign ?? {}),
          logoUrl: organizer.logoUrl || organizer.dashboardDesign?.logoUrl || organizer.avatarUrl || '',
        };
  const orgInitials = getOrganizerInitials(organizer.businessName, organizer.initials);
  const headerIsDark = isDarkHexColor(activeDashDesign.headerBgColor);
  const primaryIsDark = isDarkHexColor(activeDashDesign.primaryColor);
  const primaryBtnStyle = {
    backgroundColor: activeDashDesign.primaryColor,
    color: primaryIsDark ? '#FFFFFF' : '#181D17',
  };

  const getBookedGuestsForItem = (itemId: string) =>
    bookings
      .filter((b) => b.packageId === itemId && b.status !== 'Cancelled')
      .reduce((sum, b) => sum + Math.max(1, b.guests || 1), 0);

  const ownTripChoices = [
    ...offers.map((o) => ({
      id: o.id,
      title: o.title,
      type: o.offerType,
      country: o.country || 'Uganda',
      date: o.departureDate || '',
      kindLabel: o.offerType === 'trip' ? 'Trip' : 'Adventure',
    })),
    ...events.map((ev) => ({
      id: ev.id,
      title: ev.title,
      type: ev.eventType,
      country: ev.country || 'Uganda',
      date: ev.eventDate || '',
      kindLabel: 'Incoming Event',
    })),
  ];

  const resetOfferForm = (prefill?: OrganizerTripOffer) => {
    setEditingOfferId(prefill?.id);
    setOfferType(prefill?.offerType ?? 'trip');
    setOfferTitle(prefill?.title ?? '');
    setOfferCountry(prefill?.country || organizer.country || 'Uganda');
    setOfferDestination(prefill?.destination ?? '');
    setOfferDate(prefill?.departureDate ?? '');
    const days = Math.max(1, Math.round(prefill?.durationDays || 1));
    setOfferDaysText(String(days));
    const curr = prefill?.priceCurrency ?? currency;
    setOfferPriceCurrency(curr);
    if (prefill && typeof prefill.priceAmount === 'number' && prefill.priceAmount > 0) {
      setOfferPriceText(String(prefill.priceAmount));
    } else if (prefill && prefill.pricePerPersonUsd > 0) {
      setOfferPriceText(String(Math.round(convertFromUsd(prefill.pricePerPersonUsd, curr, currencyRates))));
    } else {
      setOfferPriceText('');
    }
    setOfferSpots(prefill?.spotsAvailable ? String(prefill.spotsAvailable) : '');
    setOfferPickups(prefill?.pickupPoints ?? []);
    setOfferPickupInput('');
    setOfferImageUrl(prefill?.imageUrl || GALLERY_PRESETS[0]?.url || '');
    setOfferSummary(prefill?.summary ?? '');
    setOfferHighlightsText((prefill?.highlights ?? []).join('\n'));
    setOfferActive(prefill?.active !== false);
    setOfferCustomBeachMode(
      prefill ? prefill.offerType === 'trip' && !findDirectoryUgandaBeach(prefill.title) : false
    );
    setShowOfferForm(true);
  };

  const resetEventForm = (prefill?: IncomingEvent) => {
    setEditingEventId(prefill?.id);
    setEvType(prefill?.eventType ?? 'adventure');
    setEvTitle(prefill?.title ?? '');
    setEvCountry(prefill?.country || organizer.country || 'Uganda');
    setEvLocation(prefill?.location ?? '');
    setEvDate(prefill?.eventDate ?? '');
    const days = Math.max(1, Math.round(prefill?.durationDays || 1));
    setEvDaysText(String(days));
    const curr = prefill?.priceCurrency ?? currency;
    setEvPriceCurrency(curr);
    if (prefill && typeof prefill.priceAmount === 'number' && prefill.priceAmount > 0) {
      setEvPriceText(String(prefill.priceAmount));
    } else if (prefill && typeof prefill.priceUsd === 'number' && prefill.priceUsd > 0) {
      setEvPriceText(String(Math.round(convertFromUsd(prefill.priceUsd, curr, currencyRates))));
    } else {
      setEvPriceText('');
    }
    setEvSpots(prefill?.spotsAvailable ? String(prefill.spotsAvailable) : '');
    setEvPickups(prefill?.pickupPoints ?? []);
    setEvPickupInput('');
    setEvImageUrl(prefill?.imageUrl || GALLERY_PRESETS[2]?.url || '');
    setEvSummary(prefill?.summary ?? '');
    setEvHighlightsText((prefill?.highlights ?? []).join('\n'));
    setEvCustomBeachMode(
      prefill ? prefill.eventType === 'trip' && !findDirectoryUgandaBeach(prefill.title) : false
    );
    setShowEventForm(true);
  };

  const handleOfferImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setOfferImageUrl(dataUrl);
    } catch {
      setNotice({ type: 'error', text: 'Could not read selected image file.' });
    }
  };

  const handleEventImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setEvImageUrl(dataUrl);
    } catch {
      setNotice({ type: 'error', text: 'Could not read selected image file.' });
    }
  };

  const handleBrandLogoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setBrandLogoUrl(dataUrl);
      setDashDesign((prev) => ({ ...prev, logoUrl: dataUrl }));
      setTktDesign((prev) => ({ ...prev, logoUrl: dataUrl, showLogo: true }));
    } catch {
      setNotice({ type: 'error', text: 'Could not read logo image file.' });
    }
  };

  const addPickupChip = (
    raw: string,
    list: string[],
    setList: (next: string[]) => void,
    clearInput: () => void
  ) => {
    const clean = raw.trim();
    if (!clean) return;
    if (!list.some((p) => p.toLowerCase() === clean.toLowerCase())) {
      setList([...list, clean]);
    }
    clearInput();
  };

  const handleOfferSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (savingOffer) return;
    const cleanTitle = offerTitle.trim();
    const cleanDest = offerDestination.trim();
    if (!cleanTitle || !cleanDest) {
      setNotice({
        type: 'error',
        text:
          offerType === 'trip'
            ? 'Please select an available beach or enter custom beach details.'
            : 'Adventure title and destination are required.',
      });
      return;
    }

    const days = Math.max(1, parseInt(offerDaysText || '1', 10) || 1);
    const amount = Number(offerPriceText || '0');
    const rate = currencyRates[offerPriceCurrency] || 1;
    const usdAmount = offerPriceCurrency === 'USD' ? amount : Math.round((amount / rate) * 100) / 100;
    const spots = offerSpots ? Math.max(1, parseInt(offerSpots, 10) || 1) : undefined;
    const pendingPickups =
      offerPickupInput.trim() && !offerPickups.includes(offerPickupInput.trim())
        ? [...offerPickups, offerPickupInput.trim()]
        : offerPickups;

    setSavingOffer(true);
    setNotice(null);
    try {
      await onSaveOffer({
        id: editingOfferId,
        title: cleanTitle,
        offerType,
        destination: cleanDest,
        country: offerCountry.trim() || 'Uganda',
        departureDate: offerDate.trim() || undefined,
        durationDays: days,
        durationLabel: formatDaysLabel(days),
        pricePerPersonUsd: Math.max(0, usdAmount),
        priceCurrency: offerPriceCurrency,
        priceAmount: Math.max(0, amount),
        pickupPoints: pendingPickups,
        spotsAvailable: spots,
        imageUrl: offerImageUrl.trim(),
        summary: offerSummary.trim(),
        highlights: offerHighlightsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        active: offerActive,
      });
      setShowOfferForm(false);
      setNotice({
        type: 'success',
        text: `Submitted "${cleanTitle}" — awaiting SIK Safaris Owner authorization before going live.`,
      });
    } catch (err) {
      setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Could not save trip.' });
    } finally {
      setSavingOffer(false);
    }
  };

  const handleEventSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (savingEvent) return;
    const cleanTitle = evTitle.trim();
    const cleanLoc = evLocation.trim();
    if (!cleanTitle || !cleanLoc || !evDate) {
      setNotice({
        type: 'error',
        text:
          evType === 'trip'
            ? 'Please select an available beach (or enter custom beach details) and event date.'
            : 'Event title, location, and date are required.',
      });
      return;
    }

    const days = Math.max(1, parseInt(evDaysText || '1', 10) || 1);
    const amount = evPriceText ? Number(evPriceText) : undefined;
    const rate = currencyRates[evPriceCurrency] || 1;
    const usdAmount =
      amount !== undefined && Number.isFinite(amount)
        ? evPriceCurrency === 'USD'
          ? amount
          : Math.round((amount / rate) * 100) / 100
        : undefined;
    const spots = evSpots ? Math.max(1, parseInt(evSpots, 10) || 1) : undefined;
    const pendingPickups =
      evPickupInput.trim() && !evPickups.includes(evPickupInput.trim())
        ? [...evPickups, evPickupInput.trim()]
        : evPickups;

    setSavingEvent(true);
    setNotice(null);
    try {
      await onSaveEvent({
        id: editingEventId,
        title: cleanTitle,
        eventType: evType,
        location: cleanLoc,
        country: evCountry.trim() || 'Uganda',
        eventDate: evDate,
        durationLabel: formatDaysLabel(days),
        durationDays: days,
        priceUsd: usdAmount,
        priceCurrency: amount !== undefined ? evPriceCurrency : undefined,
        priceAmount: amount,
        spotsAvailable: spots,
        pickupPoints: pendingPickups,
        imageUrl: evImageUrl.trim(),
        summary: evSummary.trim(),
        highlights: evHighlightsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      setShowEventForm(false);
      setNotice({
        type: 'success',
        text: `Submitted "${cleanTitle}" — awaiting SIK Safaris Owner authorization before going live.`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not post incoming event.',
      });
    } finally {
      setSavingEvent(false);
    }
  };

  const handleSelectBookingForTicket = (bookingId: string) => {
    setSelectedBookingId(bookingId);
    const bk = bookings.find((b) => b.id === bookingId);
    if (!bk) return;
    setSelectedTripId(bk.packageId);
    setTktHolderName(bk.travelerName);
    setTktHolderEmail(bk.travelerEmail);
    setTktHolderPhone(bk.travelerPhone ?? '');
    setTktHolderWhatsapp(bk.travelerWhatsapp ?? '');
    setTktDepartureDate(bk.departureDate);
    setTktGuestsCount(String(Math.max(1, bk.guests)));
  };

  const handleGenerateTicketSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (generatingTickets) return;

    const chosenTrip = ownTripChoices.find((c) => c.id === selectedTripId);
    if (!chosenTrip && !selectedBookingId) {
      setNotice({
        type: 'error',
        text: 'Select one of your own Trips, Adventures, or Incoming Events. Organiser tickets work only on your own trips.',
      });
      return;
    }
    if (!tktHolderName.trim()) {
      setNotice({ type: 'error', text: 'Enter the client / ticket holder name.' });
      return;
    }
    const resolvedDate = tktDepartureDate.trim() || chosenTrip?.date || new Date().toISOString().slice(0, 10);

    const parsedTotal = tktTotalAmount.trim() ? Math.max(0, Number(tktTotalAmount)) : undefined;
    const parsedPaid = tktAmountPaid.trim() ? Math.max(0, Number(tktAmountPaid)) : undefined;
    const computedBalance =
      parsedTotal !== undefined && parsedPaid !== undefined
        ? Math.max(0, parsedTotal - parsedPaid)
        : undefined;

    setGeneratingTickets(true);
    setNotice(null);
    try {
      const created = await onGenerateTickets({
        bookingId: selectedBookingId || undefined,
        packageId: chosenTrip?.id,
        packageTitle: chosenTrip?.title,
        packageType: chosenTrip?.type,
        country: chosenTrip?.country,
        departureDate: resolvedDate,
        holderName: tktHolderName.trim(),
        secondaryHolderName: tktSecondaryHolder.trim() || undefined,
        holderEmail: tktHolderEmail.trim() || undefined,
        holderPhone: tktHolderPhone.trim() || undefined,
        holderWhatsapp: tktHolderWhatsapp.trim() || undefined,
        guestsCount: Math.max(1, parseInt(tktGuestsCount || '1', 10) || 1),
        quantity: Math.max(1, parseInt(tktQuantity || '1', 10) || 1),
        paymentStatus: tktPaymentStatus,
        paymentCurrency: parsedTotal !== undefined || parsedPaid !== undefined ? tktCurrency : undefined,
        totalAmount: parsedTotal,
        amountPaid: parsedPaid,
        balanceAmount: computedBalance,
        ticketTier: tktTier,
        notes: tktNotes.trim() || undefined,
      });
      setTktHolderName('');
      setTktSecondaryHolder('');
      setTktHolderEmail('');
      setTktHolderPhone('');
      setTktHolderWhatsapp('');
      setTktNotes('');
      setSelectedBookingId('');
      setNotice({
        type: 'success',
        text: `Generated ${created.length} trip-scoped QR ${created.length === 1 ? 'ticket' : 'tickets'} valid only for ${organizer.businessName} trips.`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not generate tickets.',
      });
    } finally {
      setGeneratingTickets(false);
    }
  };

  const handleVerifySubmit = async (mode: 'check' | 'redeem') => {
    if (!verifyPayload.trim() || verifying) return;
    setVerifying(true);
    setVerifyResult(null);
    try {
      const res = await onVerifyTicket(
        verifyPayload.trim(),
        mode,
        verifyTripFilterId || undefined
      );
      setVerifyResult(res);
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Verification failed.',
      });
    } finally {
      setVerifying(false);
    }
  };

  const handleSaveBrandingSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!onSaveBranding || savingBranding) return;
    const cleanInitials = sanitizeOrganizerInitialsInput(brandInitials);
    if (cleanInitials.length < 2) {
      setNotice({
        type: 'error',
        text: 'Ticket initials must be 2 to 4 letters or digits (replacing SIK on your passes).',
      });
      return;
    }

    setSavingBranding(true);
    setNotice(null);
    try {
      await onSaveBranding({
        initials: cleanInitials,
        logoUrl: brandLogoUrl,
        phone: brandPhone.trim() || undefined,
        whatsapp: brandWhatsapp.trim() || undefined,
        dashboardDesign: {
          ...dashDesign,
          logoUrl: brandLogoUrl,
        },
        ticketDesign: {
          ...tktDesign,
          initials: cleanInitials,
          logoUrl: brandLogoUrl,
          contactLine:
            tktDesign.contactLine.trim() ||
            [brandPhone.trim() || brandWhatsapp.trim(), organizer.email]
              .filter(Boolean)
              .join(' · '),
        },
      });
      setNotice({
        type: 'success',
        text: `Saved your ${organizer.businessName} dashboard colors, logo, and ${cleanInitials}- ticket design.`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not save brand & dashboard design.',
      });
    } finally {
      setSavingBranding(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="organizer-dashboard-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#141A13]/60 backdrop-blur-xs overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-5xl max-h-[92vh] flex flex-col bg-white border border-[#DCE3D9] rounded-2xl shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div
          className="shrink-0 px-5 sm:px-6 py-4 border-b border-black/10 flex items-start justify-between gap-4 transition-colors"
          style={{
            backgroundColor: activeDashDesign.headerBgColor,
            color: headerIsDark ? '#FFFFFF' : '#181D17',
          }}
        >
          <div className="flex items-start gap-3.5 min-w-0">
            {activeDashDesign.logoUrl ? (
              <div
                className={`shrink-0 rounded-xl p-1.5 flex items-center justify-center ${
                  headerIsDark ? 'bg-white/95' : 'bg-white/80 border border-[#DCE3D9]'
                }`}
              >
                <img
                  src={activeDashDesign.logoUrl}
                  alt={`${organizer.businessName} logo`}
                  className="w-11 h-11 object-contain rounded-lg"
                />
              </div>
            ) : (
              <div
                className={`shrink-0 w-12 h-12 rounded-xl flex items-center justify-center font-mono text-sm font-extrabold tracking-wider border ${
                  headerIsDark
                    ? 'bg-white/15 border-white/25 text-white'
                    : 'bg-white/80 border-[#DCE3D9] text-[#181D17]'
                }`}
              >
                {orgInitials}
              </div>
            )}

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wider"
                  style={primaryBtnStyle}
                >
                  <Building2 className="w-3 h-3" aria-hidden="true" />
                  <span>Trip Organiser · {orgInitials}</span>
                </span>
                <span
                  className="text-[11px] font-medium"
                  style={{ color: headerIsDark ? '#D1DFCD' : '#4C5849' }}
                >
                  {organizer.location}, {organizer.country} · {organizer.commissionRatePct}% platform fee
                </span>
                {organizer.inviteCode ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(organizer.inviteCode!);
                        setCopiedInviteCode(true);
                        window.setTimeout(() => setCopiedInviteCode(false), 1800);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-white/90 border border-[#C7D8C2] text-[11px] font-mono font-bold text-[#14532D] cursor-pointer"
                      title="Copy your invitation code"
                    >
                      <KeyRound className="w-3 h-3" />
                      <span>Code: {organizer.inviteCode}</span>
                      <Copy className="w-3 h-3 ml-0.5" />
                      {copiedInviteCode && <span className="ml-1 font-sans">Copied!</span>}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const inviteUrl = `${window.location.origin}/?invite=${encodeURIComponent(
                          organizer.inviteCode!
                        )}`;
                        navigator.clipboard?.writeText(inviteUrl);
                        setCopiedInviteLink(true);
                        window.setTimeout(() => setCopiedInviteLink(false), 1800);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/80 hover:bg-white text-[10px] font-semibold text-[#14532D] cursor-pointer"
                      title="Copy direct trip reservation link (?invite=)"
                    >
                      <span>{copiedInviteLink ? 'Invite Link Copied!' : 'Copy Trip Link'}</span>
                    </button>
                  </div>
                ) : (
                  <span
                    className="text-[11px] italic"
                    style={{ color: headerIsDark ? '#D1DFCD' : '#5A6657' }}
                  >
                    Invite code pending from SIK Safaris Owner
                  </span>
                )}
              </div>
              <h2
                id="organizer-dashboard-title"
                className="mt-1 font-display text-xl sm:text-2xl font-bold truncate"
              >
                {organizer.businessName}
              </h2>
              <p
                className="text-xs"
                style={{ color: headerIsDark ? '#E2ECE0' : '#4C5849' }}
              >
                Manage your own trips &amp; adventures, incoming events, bookings, branded {orgInitials}- QR tickets, custom design &amp; Owner chat.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Trip Organiser Dashboard"
            className={`p-2 rounded-xl cursor-pointer shrink-0 transition-colors ${
              headerIsDark
                ? 'text-white/80 hover:text-white hover:bg-white/15'
                : 'text-[#5A6657] hover:text-[#181D17] hover:bg-black/5'
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="shrink-0 px-5 sm:px-6 py-3 border-b border-[#EDF1EB] bg-white flex flex-wrap items-center gap-2">
          {(
            [
              { key: 'trips', label: `My Trips & Adventures (${offers.length})`, icon: Palmtree, badge: 0 },
              { key: 'events', label: `Incoming Events (${events.length})`, icon: CalendarDays, badge: 0 },
              { key: 'bookings', label: `Bookings (${bookings.length})`, icon: Users, badge: 0 },
              { key: 'tickets', label: `Tickets & QR (${tickets.length})`, icon: QrCode, badge: 0 },
              { key: 'clients', label: `Invited Clients (${invitedClients.length})`, icon: KeyRound, badge: 0 },
              { key: 'design', label: 'Brand & Design', icon: Palette, badge: 0 },
              { key: 'chat', label: 'Owner Chat', icon: MessageSquare, badge: unreadOwnerMessages },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setActiveTab(tab.key);
                  setNotice(null);
                }}
                style={selected ? primaryBtnStyle : undefined}
                className={`relative inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  selected
                    ? 'shadow-xs'
                    : 'bg-[#F8FAF7] border border-[#DCE3D9] text-[#3B4539] hover:bg-[#EDF1EB]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="tabular-nums">{tab.label}</span>
                {tab.badge > 0 && (
                  <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-[#DC2626] text-white text-[10px] font-bold">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div
          className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6 space-y-5"
          style={{ backgroundColor: activeDashDesign.surfaceColor }}
        >
          {unresolvedViolations.length > 0 && (
            <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#991B1B]">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#DC2626]" />
                <div>
                  <p className="font-bold">
                    Compliance Notice ({unresolvedViolations.length} active report
                    {unresolvedViolations.length === 1 ? '' : 's'})
                  </p>
                  <p className="text-[11px]">
                    {unresolvedViolations[0].warnMessage || unresolvedViolations[0].reason}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('chat')}
                className="shrink-0 min-h-[32px] px-3 rounded-lg bg-[#991B1B] text-white text-[11px] font-semibold cursor-pointer"
              >
                Reply in Owner Chat
              </button>
            </div>
          )}

          {notice && (
            <div
              role={notice.type === 'error' ? 'alert' : 'status'}
              className={`px-4 py-3 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
                notice.type === 'error'
                  ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                  : 'bg-[#EDF6EB] border-[#B8D8B0] text-[#14532D]'
              }`}
            >
              <span>{notice.text}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="p-1 rounded hover:bg-black/5 cursor-pointer"
                aria-label="Dismiss notice"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* TAB 1: MY TRIPS & ADVENTURES */}
          {activeTab === 'trips' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-bold text-[#181D17]">
                    Your Trips &amp; Adventures
                  </h3>
                  <p className="text-xs text-[#5A6657]">
                    Submissions appear to travelers only after the SIK Safaris Owner authorizes them.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (showOfferForm) {
                      setShowOfferForm(false);
                    } else {
                      resetOfferForm();
                    }
                  }}
                  style={primaryBtnStyle}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl text-xs font-semibold cursor-pointer hover:opacity-90 transition-opacity"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>{showOfferForm ? 'Hide Form' : 'Add Trip / Adventure'}</span>
                </button>
              </div>

              {showOfferForm && (
                <form
                  onSubmit={handleOfferSubmit}
                  className="rounded-2xl border border-[#C7D8C2] bg-[#F8FAF7] p-4 sm:p-5 space-y-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-display text-sm font-bold text-[#181D17]">
                      {editingOfferId ? 'Edit Trip / Adventure' : 'New Trip or Adventure'}
                    </h4>
                    <div className="inline-flex p-1 rounded-xl bg-[#EDF1EB] border border-[#DCE3D9]">
                      <button
                        type="button"
                        onClick={() => {
                          setOfferType('trip');
                          if (!editingOfferId) {
                            setOfferTitle('');
                            setOfferDestination('');
                            setOfferCountry('Uganda');
                            setOfferCustomBeachMode(false);
                          } else {
                            setOfferCustomBeachMode(!findDirectoryUgandaBeach(offerTitle));
                          }
                        }}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                          offerType === 'trip' ? 'bg-white text-[#181D17] shadow-2xs' : 'text-[#5A6657]'
                        }`}
                      >
                        Trip
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOfferType('adventure');
                          setOfferCustomBeachMode(false);
                        }}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                          offerType === 'adventure'
                            ? 'bg-white text-[#181D17] shadow-2xs'
                            : 'text-[#5A6657]'
                        }`}
                      >
                        Adventure
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {offerType === 'trip' ? (
                      <div className="sm:col-span-2">
                        <UgandaBeachSelector
                          label="Search Available Uganda Beaches"
                          selectedTitle={offerTitle}
                          selectedLocation={offerDestination}
                          customMode={offerCustomBeachMode}
                          onSetCustomMode={setOfferCustomBeachMode}
                          onSelectBeach={(beach) => {
                            setOfferTitle(beach.name);
                            setOfferDestination(beach.location);
                            setOfferCountry('Uganda');
                          }}
                          onClearSelection={() => {
                            setOfferTitle('');
                            setOfferDestination('');
                          }}
                          onPrefillCustomTitle={(typed) => setOfferTitle(typed)}
                          renderCustomFields={() => (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label className="block text-xs font-semibold text-[#2B302A] mb-1">
                                  Beach / Trip Title
                                </label>
                                <input
                                  type="text"
                                  value={offerTitle}
                                  onChange={(e) => setOfferTitle(e.target.value)}
                                  placeholder="e.g. Kalangala Beach Weekend Escape"
                                  className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs text-[#181D17]"
                                />
                              </div>
                              <div>
                                <label className="block text-xs font-semibold text-[#2B302A] mb-1">
                                  Beach Location
                                </label>
                                <input
                                  type="text"
                                  value={offerDestination}
                                  onChange={(e) => setOfferDestination(e.target.value)}
                                  placeholder="e.g. Ssese Islands, Kalangala"
                                  className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs text-[#181D17]"
                                />
                              </div>
                            </div>
                          )}
                        />
                      </div>
                    ) : (
                      <>
                        <div>
                          <label className="block text-xs font-semibold text-[#2B302A] mb-1">
                            Title
                          </label>
                          <input
                            type="text"
                            value={offerTitle}
                            onChange={(e) => setOfferTitle(e.target.value)}
                            placeholder="e.g. Murchison Falls Wildlife Safari"
                            className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs text-[#181D17]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#2B302A] mb-1">
                            Destination / Park
                          </label>
                          <input
                            type="text"
                            value={offerDestination}
                            onChange={(e) => setOfferDestination(e.target.value)}
                            placeholder="e.g. Murchison Falls NP"
                            className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs text-[#181D17]"
                          />
                        </div>
                      </>
                    )}
                    <div>
                      <label className="block text-xs font-semibold text-[#2B302A] mb-1">
                        Country
                      </label>
                      <select
                        value={offerCountry}
                        onChange={(e) => setOfferCountry(e.target.value)}
                        className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs text-[#181D17]"
                      >
                        {EAST_AFRICA_COUNTRIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#2B302A] mb-1">
                        Departure Date (Optional)
                      </label>
                      <input
                        type="date"
                        value={offerDate}
                        onChange={(e) => setOfferDate(e.target.value)}
                        className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs font-mono text-[#181D17]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#2B302A] mb-1">
                        Days (Starts from 1)
                      </label>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setOfferDaysText(
                              String(Math.max(1, (parseInt(offerDaysText || '1', 10) || 1) - 1))
                            )
                          }
                          className="min-h-[40px] min-w-[40px] rounded-xl border border-[#DCE3D9] bg-white hover:bg-[#EDF1EB] flex items-center justify-center cursor-pointer"
                          aria-label="Decrease days"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={offerDaysText}
                          onChange={(e) => setOfferDaysText(sanitizeWholeNumberInput(e.target.value))}
                          onBlur={() => {
                            if (!offerDaysText) setOfferDaysText('1');
                          }}
                          className="w-20 min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-center text-xs font-mono font-bold text-[#181D17]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setOfferDaysText(
                              String(Math.min(60, (parseInt(offerDaysText || '1', 10) || 1) + 1))
                            )
                          }
                          className="min-h-[40px] min-w-[40px] rounded-xl border border-[#DCE3D9] bg-white hover:bg-[#EDF1EB] flex items-center justify-center cursor-pointer"
                          aria-label="Increase days"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <span className="text-[11px] font-medium text-[#5A6657] ml-1">
                          {formatDaysLabel(parseInt(offerDaysText || '1', 10) || 1)}
                        </span>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#2B302A] mb-1">
                        Price per Person (Any Currency)
                      </label>
                      <div className="flex items-center gap-2">
                        <select
                          value={offerPriceCurrency}
                          onChange={(e) => setOfferPriceCurrency(e.target.value as CurrencyCode)}
                          className="min-h-[40px] px-2.5 rounded-xl border border-[#DCE3D9] bg-white text-xs font-semibold text-[#181D17]"
                        >
                          {CURRENCY_LIST.map((code) => (
                            <option key={code} value={code}>
                              {code} ({CURRENCY_CONFIG[code].symbol})
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={offerPriceText}
                          onChange={(e) => setOfferPriceText(sanitizeMoneyInput(e.target.value))}
                          placeholder="e.g. 250000"
                          className="flex-1 min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs font-mono text-[#181D17]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#2B302A] mb-1">
                        Available Guests / Spots (Optional)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={offerSpots}
                        onChange={(e) => setOfferSpots(sanitizeWholeNumberInput(e.target.value))}
                        placeholder="e.g. 16"
                        className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs font-mono text-[#181D17]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#2B302A] mb-1">
                        Cover Photo
                      </label>
                      <div className="flex items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white hover:bg-[#EDF1EB] text-xs font-semibold text-[#181D17] cursor-pointer">
                          <Upload className="w-3.5 h-3.5 text-[#2E502B]" />
                          <span>Upload Photo</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleOfferImageUpload}
                            className="sr-only"
                          />
                        </label>
                        <select
                          value={
                            GALLERY_PRESETS.some((g) => g.url === offerImageUrl) ? offerImageUrl : ''
                          }
                          onChange={(e) => {
                            if (e.target.value) setOfferImageUrl(e.target.value);
                          }}
                          className="flex-1 min-h-[40px] px-2.5 rounded-xl border border-[#DCE3D9] bg-white text-xs text-[#181D17]"
                        >
                          <option value="">Choose preset photo...</option>
                          {GALLERY_PRESETS.map((preset) => (
                            <option key={preset.url} value={preset.url}>
                              {preset.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Pickup points */}
                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-[#2B302A]">
                      Pickup Points
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {PICKUP_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() =>
                            addPickupChip(preset, offerPickups, setOfferPickups, () => {})
                          }
                          className="px-2.5 py-1 rounded-lg border border-[#DCE3D9] bg-white hover:bg-[#EDF6EB] text-[11px] font-medium text-[#2B302A] cursor-pointer"
                        >
                          + {preset}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={offerPickupInput}
                        onChange={(e) => setOfferPickupInput(e.target.value)}
                        onKeyDown={(e: ReactKeyboardEvent<HTMLInputElement>) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addPickupChip(offerPickupInput, offerPickups, setOfferPickups, () =>
                              setOfferPickupInput('')
                            );
                          }
                        }}
                        placeholder="Add custom pickup point..."
                        className="flex-1 min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          addPickupChip(offerPickupInput, offerPickups, setOfferPickups, () =>
                            setOfferPickupInput('')
                          )
                        }
                        className="min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-white hover:bg-[#EDF1EB] text-xs font-semibold cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                    {offerPickups.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {offerPickups.map((p) => (
                          <span
                            key={p}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EDF6EB] border border-[#C7D8C2] text-[11px] font-semibold text-[#14532D]"
                          >
                            <span>{p}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setOfferPickups(offerPickups.filter((item) => item !== p))
                              }
                              className="hover:text-[#991B1B] cursor-pointer"
                              aria-label={`Remove ${p}`}
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#2B302A] mb-1">
                        Summary
                      </label>
                      <textarea
                        rows={2}
                        value={offerSummary}
                        onChange={(e) => setOfferSummary(e.target.value)}
                        placeholder="Describe what guests will enjoy..."
                        className="w-full p-2.5 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#2B302A] mb-1">
                        Highlights (One per line)
                      </label>
                      <textarea
                        rows={2}
                        value={offerHighlightsText}
                        onChange={(e) => setOfferHighlightsText(e.target.value)}
                        placeholder={'Boat cruise\nLunch included\nProfessional guide'}
                        className="w-full p-2.5 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#DCE3D9]">
                    <p className="text-[11px] font-medium text-[#5A6657]">
                      Requires SIK Safaris Owner authorization before going live to travelers.
                    </p>
                    <button
                      type="submit"
                      disabled={savingOffer}
                      className="min-h-[40px] px-5 rounded-xl bg-[#2B302A] hover:bg-[#1E221D] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {savingOffer
                        ? 'Submitting...'
                        : editingOfferId
                        ? 'Save & Submit for Authorization'
                        : 'Submit for Owner Authorization'}
                    </button>
                  </div>
                </form>
              )}

              {offers.length === 0 ? (
                <div className="py-10 px-4 text-center rounded-2xl border border-dashed border-[#DCE3D9] bg-[#F8FAF7] space-y-2">
                  <Palmtree className="w-7 h-7 text-[#5A6657] mx-auto" />
                  <p className="text-sm font-semibold text-[#181D17]">
                    No trips or adventures posted yet.
                  </p>
                  <p className="text-xs text-[#5A6657]">
                    Add your first trip or adventure so travelers can book under your organiser profile.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {offers.map((offer) => (
                    <div
                      key={offer.id}
                      className="rounded-2xl border border-[#DCE3D9] bg-white p-4 flex flex-col gap-3"
                    >
                      <div className="flex items-start gap-3">
                        <img
                          src={offer.imageUrl}
                          alt={offer.title}
                          className="w-20 h-16 rounded-xl object-cover bg-[#EDF1EB] shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded-md bg-[#EDF6EB] text-[#14532D] text-[10px] font-bold uppercase">
                              {offer.offerType === 'trip' ? 'Trip' : 'Adventure'}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                                offer.approvalStatus === 'approved' && offer.active !== false
                                  ? 'bg-[#EDF6EB] text-[#14532D]'
                                  : offer.approvalStatus === 'rejected'
                                  ? 'bg-[#FEE2E2] text-[#991B1B]'
                                  : 'bg-amber-100 text-amber-900'
                              }`}
                            >
                              {offer.approvalStatus === 'approved' && offer.active !== false
                                ? 'Authorized & Live'
                                : offer.approvalStatus === 'rejected'
                                ? 'Rejected by Owner'
                                : 'Pending Owner Authorization'}
                            </span>
                          </div>
                          <h4 className="mt-1 font-display text-sm font-bold text-[#181D17] truncate">
                            {offer.title}
                          </h4>
                          <p className="text-xs text-[#5A6657]">
                            {offer.destination}, {offer.country} · {offer.durationLabel}
                          </p>
                          <p className="text-xs font-bold text-[#2E502B] mt-0.5 tabular-nums">
                            {offer.priceCurrency && typeof offer.priceAmount === 'number'
                              ? formatTicketMoney(offer.priceAmount, offer.priceCurrency)
                              : formatMoney(offer.pricePerPersonUsd, currency, currencyRates)}{' '}
                            / person
                          </p>
                          {typeof offer.spotsAvailable === 'number' && offer.spotsAvailable > 0 && (() => {
                            const taken = getBookedGuestsForItem(offer.id);
                            const remaining = Math.max(0, offer.spotsAvailable - taken);
                            return (
                              <p className="text-[11px] font-semibold text-[#5A6657] mt-0.5 tabular-nums">
                                Spots: {remaining} left of {offer.spotsAvailable} ({taken} booked)
                              </p>
                            );
                          })()}
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#EDF1EB]">
                        <button
                          type="button"
                          onClick={() => resetOfferForm(offer)}
                          className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg border border-[#DCE3D9] hover:bg-[#EDF1EB] text-xs font-semibold text-[#181D17] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        {confirmDeleteOfferId === offer.id ? (
                          <>
                            <button
                              type="button"
                              onClick={async () => {
                                await onDeleteOffer(offer.id);
                                setConfirmDeleteOfferId(null);
                              }}
                              className="min-h-[34px] px-3 rounded-lg bg-[#991B1B] text-white text-xs font-semibold cursor-pointer"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteOfferId(null)}
                              className="min-h-[34px] px-2.5 rounded-lg border border-[#DCE3D9] text-xs font-semibold text-[#5A6657] cursor-pointer"
                            >
                              Keep
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteOfferId(offer.id)}
                            className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg border border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-xs font-semibold text-[#991B1B] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: MY INCOMING EVENTS */}
          {activeTab === 'events' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-bold text-[#181D17]">
                    Your Incoming Events
                  </h3>
                  <p className="text-xs text-[#5A6657]">
                    Once authorized by the SIK Safaris Owner, every event displays &ldquo;Organised by {organizer.businessName}&rdquo; on the home page.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (showEventForm) {
                      setShowEventForm(false);
                    } else {
                      resetEventForm();
                    }
                  }}
                  style={primaryBtnStyle}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl text-xs font-semibold cursor-pointer hover:opacity-90 transition-opacity"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>{showEventForm ? 'Hide Form' : 'Post Incoming Event'}</span>
                </button>
              </div>

              {showEventForm && (
                <form
                  onSubmit={handleEventSubmit}
                  className="rounded-2xl border border-[#C7D8C2] bg-[#F8FAF7] p-4 sm:p-5 space-y-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-display text-sm font-bold text-[#181D17]">
                      {editingEventId ? 'Edit Incoming Event' : 'Post New Incoming Event'}
                    </h4>
                    <div className="inline-flex p-1 rounded-xl bg-[#EDF1EB] border border-[#DCE3D9]">
                      <button
                        type="button"
                        onClick={() => {
                          setEvType('adventure');
                          setEvCustomBeachMode(false);
                        }}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                          evType === 'adventure' ? 'bg-white text-[#181D17] shadow-2xs' : 'text-[#5A6657]'
                        }`}
                      >
                        Adventure
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEvType('trip');
                          if (!editingEventId) {
                            setEvTitle('');
                            setEvLocation('');
                            setEvCountry('Uganda');
                            setEvCustomBeachMode(false);
                          } else {
                            setEvCustomBeachMode(!findDirectoryUgandaBeach(evTitle));
                          }
                        }}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                          evType === 'trip' ? 'bg-white text-[#181D17] shadow-2xs' : 'text-[#5A6657]'
                        }`}
                      >
                        Trip
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {evType === 'trip' ? (
                      <div className="sm:col-span-2">
                        <UgandaBeachSelector
                          label="Search Available Uganda Beaches"
                          selectedTitle={evTitle}
                          selectedLocation={evLocation}
                          customMode={evCustomBeachMode}
                          onSetCustomMode={setEvCustomBeachMode}
                          onSelectBeach={(beach) => {
                            setEvTitle(beach.name);
                            setEvLocation(beach.location);
                            setEvCountry('Uganda');
                          }}
                          onClearSelection={() => {
                            setEvTitle('');
                            setEvLocation('');
                          }}
                          onPrefillCustomTitle={(typed) => setEvTitle(typed)}
                          renderCustomFields={() => (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label className="block text-xs font-semibold text-[#2B302A] mb-1">
                                  Beach / Event Title
                                </label>
                                <input
                                  type="text"
                                  value={evTitle}
                                  onChange={(e) => setEvTitle(e.target.value)}
                                  placeholder="e.g. Kalangala Beach Weekend Trip"
                                  className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                                />
                              </div>
                              <div>
                                <label className="block text-xs font-semibold text-[#2B302A] mb-1">
                                  Beach Location
                                </label>
                                <input
                                  type="text"
                                  value={evLocation}
                                  onChange={(e) => setEvLocation(e.target.value)}
                                  placeholder="e.g. Bugala Island, Kalangala"
                                  className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                                />
                              </div>
                            </div>
                          )}
                        />
                      </div>
                    ) : (
                      <>
                        <div>
                          <label className="block text-xs font-semibold text-[#2B302A] mb-1">
                            Event Title
                          </label>
                          <input
                            type="text"
                            value={evTitle}
                            onChange={(e) => setEvTitle(e.target.value)}
                            placeholder="e.g. Sipi Falls Weekend Hike"
                            className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#2B302A] mb-1">
                            Location
                          </label>
                          <input
                            type="text"
                            value={evLocation}
                            onChange={(e) => setEvLocation(e.target.value)}
                            placeholder="e.g. Kapchorwa"
                            className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                          />
                        </div>
                      </>
                    )}
                    <div>
                      <label className="block text-xs font-semibold text-[#2B302A] mb-1">
                        Country
                      </label>
                      <select
                        value={evCountry}
                        onChange={(e) => setEvCountry(e.target.value)}
                        className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                      >
                        {EAST_AFRICA_COUNTRIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#2B302A] mb-1">
                        Event Date
                      </label>
                      <input
                        type="date"
                        value={evDate}
                        onChange={(e) => setEvDate(e.target.value)}
                        className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#2B302A] mb-1">
                        Days (Starts from 1)
                      </label>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setEvDaysText(
                              String(Math.max(1, (parseInt(evDaysText || '1', 10) || 1) - 1))
                            )
                          }
                          className="min-h-[40px] min-w-[40px] rounded-xl border border-[#DCE3D9] bg-white hover:bg-[#EDF1EB] flex items-center justify-center cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={evDaysText}
                          onChange={(e) => setEvDaysText(sanitizeWholeNumberInput(e.target.value))}
                          onBlur={() => {
                            if (!evDaysText) setEvDaysText('1');
                          }}
                          className="w-20 min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-center text-xs font-mono font-bold"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setEvDaysText(
                              String(Math.min(60, (parseInt(evDaysText || '1', 10) || 1) + 1))
                            )
                          }
                          className="min-h-[40px] min-w-[40px] rounded-xl border border-[#DCE3D9] bg-white hover:bg-[#EDF1EB] flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <span className="text-[11px] text-[#5A6657]">
                          {formatDaysLabel(parseInt(evDaysText || '1', 10) || 1)}
                        </span>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#2B302A] mb-1">
                        Price (Optional, Any Currency)
                      </label>
                      <div className="flex items-center gap-2">
                        <select
                          value={evPriceCurrency}
                          onChange={(e) => setEvPriceCurrency(e.target.value as CurrencyCode)}
                          className="min-h-[40px] px-2.5 rounded-xl border border-[#DCE3D9] bg-white text-xs font-semibold"
                        >
                          {CURRENCY_LIST.map((code) => (
                            <option key={code} value={code}>
                              {code}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={evPriceText}
                          onChange={(e) => setEvPriceText(sanitizeMoneyInput(e.target.value))}
                          placeholder="e.g. 180000"
                          className="flex-1 min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs font-mono"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#2B302A] mb-1">
                        Spots Open (Optional)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={evSpots}
                        onChange={(e) => setEvSpots(sanitizeWholeNumberInput(e.target.value))}
                        placeholder="e.g. 20"
                        className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#2B302A] mb-1">
                        Event Image
                      </label>
                      <div className="flex items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white hover:bg-[#EDF1EB] text-xs font-semibold cursor-pointer">
                          <ImageIcon className="w-3.5 h-3.5 text-[#2E502B]" />
                          <span>Upload</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleEventImageUpload}
                            className="sr-only"
                          />
                        </label>
                        <select
                          value={
                            GALLERY_PRESETS.some((g) => g.url === evImageUrl) ? evImageUrl : ''
                          }
                          onChange={(e) => {
                            if (e.target.value) setEvImageUrl(e.target.value);
                          }}
                          className="flex-1 min-h-[40px] px-2.5 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                        >
                          <option value="">Preset image...</option>
                          {GALLERY_PRESETS.map((preset) => (
                            <option key={preset.url} value={preset.url}>
                              {preset.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Pickup points */}
                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-[#2B302A]">
                      Pickup Points
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {PICKUP_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => addPickupChip(preset, evPickups, setEvPickups, () => {})}
                          className="px-2.5 py-1 rounded-lg border border-[#DCE3D9] bg-white hover:bg-[#EDF6EB] text-[11px] font-medium cursor-pointer"
                        >
                          + {preset}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={evPickupInput}
                        onChange={(e) => setEvPickupInput(e.target.value)}
                        onKeyDown={(e: ReactKeyboardEvent<HTMLInputElement>) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addPickupChip(evPickupInput, evPickups, setEvPickups, () =>
                              setEvPickupInput('')
                            );
                          }
                        }}
                        placeholder="Add custom pickup point..."
                        className="flex-1 min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          addPickupChip(evPickupInput, evPickups, setEvPickups, () =>
                            setEvPickupInput('')
                          )
                        }
                        className="min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-white hover:bg-[#EDF1EB] text-xs font-semibold cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                    {evPickups.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {evPickups.map((p) => (
                          <span
                            key={p}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EDF6EB] border border-[#C7D8C2] text-[11px] font-semibold text-[#14532D]"
                          >
                            <Navigation className="w-3 h-3" />
                            <span>{p}</span>
                            <button
                              type="button"
                              onClick={() => setEvPickups(evPickups.filter((item) => item !== p))}
                              className="cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#2B302A] mb-1">
                        Summary
                      </label>
                      <textarea
                        rows={2}
                        value={evSummary}
                        onChange={(e) => setEvSummary(e.target.value)}
                        placeholder="Event plan and schedule..."
                        className="w-full p-2.5 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#2B302A] mb-1">
                        Highlights (One per line)
                      </label>
                      <textarea
                        rows={2}
                        value={evHighlightsText}
                        onChange={(e) => setEvHighlightsText(e.target.value)}
                        placeholder={'Transport included\nWaterfall hike'}
                        className="w-full p-2.5 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#DCE3D9]">
                    <p className="text-[11px] font-medium text-[#5A6657]">
                      Events go live publicly once authorized by the SIK Safaris Owner.
                    </p>
                    <button
                      type="submit"
                      disabled={savingEvent}
                      className="min-h-[40px] px-5 rounded-xl bg-[#2B302A] hover:bg-[#1E221D] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {savingEvent
                        ? 'Submitting...'
                        : editingEventId
                        ? 'Save & Submit for Authorization'
                        : 'Submit Event for Authorization'}
                    </button>
                  </div>
                </form>
              )}

              {events.length === 0 ? (
                <div className="py-10 px-4 text-center rounded-2xl border border-dashed border-[#DCE3D9] bg-[#F8FAF7] space-y-2">
                  <CalendarDays className="w-7 h-7 text-[#5A6657] mx-auto" />
                  <p className="text-sm font-semibold text-[#181D17]">
                    No incoming events posted yet.
                  </p>
                  <p className="text-xs text-[#5A6657]">
                    Post upcoming trips or adventures and travelers will see your organiser name automatically.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {events.map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-2xl border border-[#DCE3D9] bg-white p-4 space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <img
                            src={ev.imageUrl}
                            alt={ev.title}
                            className="w-20 h-14 rounded-xl object-cover bg-[#EDF1EB] shrink-0"
                          />
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[11px] font-bold uppercase text-[#2E502B]">
                                {ev.eventType === 'trip' ? 'Incoming Trip' : 'Incoming Adventure'}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                                  ev.approvalStatus === 'approved'
                                    ? 'bg-[#EDF6EB] text-[#14532D]'
                                    : ev.approvalStatus === 'rejected'
                                    ? 'bg-[#FEE2E2] text-[#991B1B]'
                                    : 'bg-amber-100 text-amber-900'
                                }`}
                              >
                                {ev.approvalStatus === 'approved'
                                  ? 'Authorized & Live'
                                  : ev.approvalStatus === 'rejected'
                                  ? 'Rejected by Owner'
                                  : 'Pending Owner Authorization'}
                              </span>
                              <span className="text-xs text-[#5A6657] tabular-nums">
                                · {ev.eventDate} · {ev.durationLabel}
                              </span>
                            </div>
                            <h4 className="font-display text-sm font-bold text-[#181D17]">
                              {ev.title}
                            </h4>
                            <p className="text-xs text-[#5A6657] flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-[#2E502B]" />
                              <span>
                                {ev.location}, {ev.country}
                              </span>
                            </p>
                            {typeof ev.spotsAvailable === 'number' && ev.spotsAvailable > 0 && (() => {
                              const taken = getBookedGuestsForItem(ev.id);
                              const remaining = Math.max(0, ev.spotsAvailable - taken);
                              return (
                                <p className="text-[11px] font-semibold text-[#5A6657] mt-0.5 tabular-nums">
                                  Spots: {remaining} left of {ev.spotsAvailable} ({taken} booked)
                                </p>
                              );
                            })()}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedLikesEventId((prev) => (prev === ev.id ? null : ev.id))
                            }
                            className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg border border-[#DCE3D9] bg-[#F8FAF7] text-xs font-semibold text-[#181D17] cursor-pointer"
                          >
                            <Heart className="w-3.5 h-3.5 text-[#991B1B]" />
                            <span>{ev.likesCount} likes</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => resetEventForm(ev)}
                            className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg border border-[#DCE3D9] hover:bg-[#EDF1EB] text-xs font-semibold cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          {confirmDeleteEventId === ev.id ? (
                            <>
                              <button
                                type="button"
                                onClick={async () => {
                                  await onDeleteEvent(ev.id);
                                  setConfirmDeleteEventId(null);
                                }}
                                className="min-h-[34px] px-3 rounded-lg bg-[#991B1B] text-white text-xs font-semibold cursor-pointer"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteEventId(null)}
                                className="min-h-[34px] px-2.5 rounded-lg border border-[#DCE3D9] text-xs font-semibold cursor-pointer"
                              >
                                Keep
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteEventId(ev.id)}
                              className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-xs font-semibold text-[#991B1B] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {expandedLikesEventId === ev.id && (
                        <div className="pt-2 border-t border-[#EDF1EB] space-y-1.5">
                          <p className="text-[11px] font-bold text-[#181D17]">
                            Travelers who liked this event:
                          </p>
                          {(ev.likes ?? []).length === 0 ? (
                            <p className="text-xs text-[#5A6657]">No traveler likes yet.</p>
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {(ev.likes ?? []).map((like) => {
                                const wa = formatWhatsAppHref(like.whatsapp || like.phone);
                                return (
                                  <div
                                    key={like.email}
                                    className="rounded-xl border border-[#EDF1EB] bg-[#F8FAF7] px-3 py-2 text-xs space-y-1"
                                  >
                                    <p className="font-bold text-[#181D17]">{like.name}</p>
                                    <p className="text-[11px] text-[#5A6657]">{like.email}</p>
                                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                                      {like.phone && (
                                        <a
                                          href={`tel:${like.phone}`}
                                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2E502B]"
                                        >
                                          <Phone className="w-3 h-3" />
                                          <span>{like.phone}</span>
                                        </a>
                                      )}
                                      {wa && (
                                        <a
                                          href={wa}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#14532D]"
                                        >
                                          <MessageCircle className="w-3 h-3" />
                                          <span>WhatsApp</span>
                                        </a>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: MY BOOKINGS */}
          {activeTab === 'bookings' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-bold text-[#181D17]">
                    Bookings for Your Trips &amp; Events
                  </h3>
                  <p className="text-xs text-[#5A6657]">
                    Confirm traveler payments, reach out directly, or issue QR tickets for your bookings.
                  </p>
                </div>
                {(() => {
                  const grossConfirmedUsd = bookings
                    .filter((b) => b.status === 'Confirmed')
                    .reduce((sum, b) => sum + (b.totalUsd || 0), 0);
                  const ratePct = organizer.commissionRatePct || 10;
                  const earnedCommissionUsd = Number(
                    ((grossConfirmedUsd * ratePct) / 100).toFixed(2)
                  );
                  const collectedUsd = organizer.commissionCollectedUsd || 0;
                  const commissionDueUsd = Math.max(
                    0,
                    Number((earnedCommissionUsd - collectedUsd).toFixed(2))
                  );
                  return (
                    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#C7D8C2] bg-[#EDF6EB] px-3.5 py-2.5">
                      <div className="text-xs space-y-0.5 tabular-nums">
                        <p className="font-bold text-[#14532D]">
                          Platform Commission ({ratePct}%):{' '}
                          {formatMoney(earnedCommissionUsd, currency, currencyRates)}
                        </p>
                        <p className="text-[11px] text-[#2E502B]">
                          Settled: {formatMoney(collectedUsd, currency, currencyRates)} · Due:{' '}
                          <span className="font-bold">
                            {formatMoney(commissionDueUsd, currency, currencyRates)}
                          </span>
                        </p>
                      </div>
                      {onPayCommission && (
                        <button
                          type="button"
                          onClick={() =>
                            onPayCommission(commissionDueUsd > 0 ? commissionDueUsd : 10)
                          }
                          className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-xs font-semibold cursor-pointer"
                        >
                          <Wallet className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {commissionDueUsd > 0 ? 'Pay Commission Here' : 'Settle Commission'}
                          </span>
                        </button>
                      )}
                    </div>
                  );
                })()}
              </div>

              {bookings.length === 0 ? (
                <div className="py-10 px-4 text-center rounded-2xl border border-dashed border-[#DCE3D9] bg-[#F8FAF7]">
                  <p className="text-sm font-semibold text-[#181D17]">No bookings on your trips yet.</p>
                </div>
              ) : (
                <div className="divide-y divide-[#EDF1EB] border border-[#DCE3D9] rounded-2xl overflow-hidden">
                  {bookings.map((bk) => {
                    const wa = formatWhatsAppHref(bk.travelerWhatsapp || bk.travelerPhone);
                    return (
                      <div
                        key={bk.id}
                        className="p-4 bg-white flex flex-col md:flex-row md:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-mono font-bold text-[#5A6657]">{bk.reference}</span>
                            <span className="font-bold text-[#181D17]">{bk.packageTitle}</span>
                            {bk.inviteCodeUsed && (
                              <span className="px-2 py-0.5 rounded bg-[#EDF6EB] border border-[#C7D8C2] font-mono text-[10px] font-bold text-[#14532D]">
                                Invite: {bk.inviteCodeUsed}
                              </span>
                            )}
                            <span
                              className={`font-semibold ${
                                bk.status === 'Confirmed'
                                  ? 'text-[#166534]'
                                  : bk.status === 'Cancelled'
                                  ? 'text-[#991B1B]'
                                  : 'text-[#92400E]'
                              }`}
                            >
                              · {bk.status}
                            </span>
                          </div>
                          <p className="text-xs text-[#5A6657] tabular-nums">
                            {bk.travelerName} · {bk.guests} {bk.guests === 1 ? 'guest' : 'guests'} ·
                            Departs {bk.departureDate} ·{' '}
                            {formatMoney(bk.totalUsd, currency, currencyRates)}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <a
                              href={`mailto:${bk.travelerEmail}`}
                              className="inline-flex items-center gap-1 text-[#2E502B] font-semibold"
                            >
                              <Mail className="w-3 h-3" />
                              <span>{bk.travelerEmail}</span>
                            </a>
                            {bk.travelerPhone && (
                              <a
                                href={`tel:${bk.travelerPhone}`}
                                className="inline-flex items-center gap-1 text-[#1F3A1D] font-mono font-semibold"
                              >
                                <Phone className="w-3 h-3" />
                                <span>{bk.travelerPhone}</span>
                              </a>
                            )}
                            {wa && (
                              <a
                                href={wa}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[#14532D] font-semibold"
                              >
                                <MessageCircle className="w-3 h-3" />
                                <span>WhatsApp</span>
                              </a>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              handleSelectBookingForTicket(bk.id);
                              setActiveTab('tickets');
                            }}
                            className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg border border-[#C7D8C2] bg-[#EDF6EB] hover:bg-[#DCEFD7] text-xs font-semibold text-[#14532D] cursor-pointer"
                          >
                            <Ticket className="w-3.5 h-3.5" />
                            <span>Issue Ticket</span>
                          </button>
                          {(bk.status === 'Pending Payment' || bk.status === 'Pending Quote') &&
                            (bk.paymentStatus === 'Pending Verification' ? (
                              <span className="inline-flex items-center min-h-[34px] px-3 rounded-lg border border-[#FCD34D] bg-[#FFFBEB] text-[11px] font-semibold text-[#92400E]">
                                Awaiting Owner Confirm
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onConfirmBooking(bk.id)}
                                className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-xs font-semibold cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Confirm</span>
                              </button>
                            ))}
                          {bk.status !== 'Cancelled' && (
                            <button
                              type="button"
                              onClick={() => onCancelBooking(bk.id)}
                              className="min-h-[34px] px-3 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-xs font-semibold text-[#991B1B] cursor-pointer"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: MY TICKETS & QR (STRICTLY SCOPED TO THIS ORGANISER'S OWN TRIPS) */}
          {activeTab === 'tickets' && (
            <div className="space-y-6">
              <div className="rounded-xl border border-[#C7D8C2] bg-[#EDF6EB] px-4 py-3 flex items-start gap-2.5 text-xs text-[#14532D]">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#2E502B]" />
                <div>
                  <p className="font-bold">Trip-Scoped Organiser Tickets</p>
                  <p className="text-[11px] text-[#1F3A1D]">
                    Tickets generated here are cryptographically linked to <strong>{organizer.businessName}</strong> and work strictly on your own trips, adventures, and incoming events.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Generate Ticket Form */}
                <form
                  onSubmit={handleGenerateTicketSubmit}
                  className="rounded-2xl border border-[#DCE3D9] bg-[#F8FAF7] p-4 space-y-3"
                >
                  <h4 className="font-display text-sm font-bold text-[#181D17] flex items-center gap-1.5">
                    <Ticket className="w-4 h-4 text-[#2E502B]" />
                    <span>Create Ticket for Your Trip</span>
                  </h4>

                  {ownTripChoices.length === 0 ? (
                    <p className="text-xs text-[#92400E] bg-[#FEF3C7] border border-[#FDE68A] rounded-xl p-3">
                      Add at least one Trip, Adventure, or Incoming Event first so your tickets bind to your trip.
                    </p>
                  ) : (
                    <>
                      {bookings.length > 0 && (
                        <div>
                          <label className="block text-[11px] font-semibold text-[#2B302A] mb-1">
                            Prefill from Booking (Optional)
                          </label>
                          <select
                            value={selectedBookingId}
                            onChange={(e) => handleSelectBookingForTicket(e.target.value)}
                            className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                          >
                            <option value="">Manual guest entry...</option>
                            {bookings.map((bk) => (
                              <option key={bk.id} value={bk.id}>
                                {bk.reference} · {bk.travelerName} ({bk.packageTitle})
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div>
                        <label className="block text-[11px] font-semibold text-[#2B302A] mb-1">
                          Your Trip / Adventure / Event *
                        </label>
                        <select
                          value={selectedTripId}
                          onChange={(e) => {
                            const id = e.target.value;
                            setSelectedTripId(id);
                            const found = ownTripChoices.find((c) => c.id === id);
                            if (found?.date && !tktDepartureDate) setTktDepartureDate(found.date);
                          }}
                          className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                        >
                          <option value="">Select your trip...</option>
                          {ownTripChoices.map((c) => (
                            <option key={c.id} value={c.id}>
                              [{c.kindLabel}] {c.title}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-semibold text-[#2B302A] mb-1">
                            Ticket Holder Name *
                          </label>
                          <input
                            type="text"
                            value={tktHolderName}
                            onChange={(e) => setTktHolderName(e.target.value)}
                            placeholder="Guest full name"
                            className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#2B302A] mb-1">
                            Departure Date *
                          </label>
                          <input
                            type="date"
                            value={tktDepartureDate}
                            onChange={(e) => setTktDepartureDate(e.target.value)}
                            className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#2B302A] mb-1">
                            Guest Phone
                          </label>
                          <input
                            type="tel"
                            value={tktHolderPhone}
                            onChange={(e) => setTktHolderPhone(e.target.value)}
                            placeholder="e.g. 07..."
                            className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#2B302A] mb-1">
                            Guest Email
                          </label>
                          <input
                            type="email"
                            value={tktHolderEmail}
                            onChange={(e) => setTktHolderEmail(e.target.value)}
                            placeholder="guest@example.com"
                            className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#2B302A] mb-1">
                            Guests on Pass
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={tktGuestsCount}
                            onChange={(e) =>
                              setTktGuestsCount(sanitizeWholeNumberInput(e.target.value) || '1')
                            }
                            className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#2B302A] mb-1">
                            Number of Passes
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={tktQuantity}
                            onChange={(e) =>
                              setTktQuantity(sanitizeWholeNumberInput(e.target.value) || '1')
                            }
                            className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#2B302A] mb-1">
                            Tier
                          </label>
                          <select
                            value={tktTier}
                            onChange={(e) => setTktTier(e.target.value as TicketTier)}
                            className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                          >
                            <option value="Regular">Regular</option>
                            <option value="VIP">VIP</option>
                            <option value="Couple">Couple</option>
                            <option value="Group">Group</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#2B302A] mb-1">
                            Payment Status
                          </label>
                          <select
                            value={tktPaymentStatus}
                            onChange={(e) =>
                              setTktPaymentStatus(e.target.value as TicketPaymentStatus)
                            }
                            className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                          >
                            <option value="Paid">Paid</option>
                            <option value="Partial">Partial</option>
                            <option value="Pending">Pending</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#2B302A] mb-1">
                            Total Price ({tktCurrency})
                          </label>
                          <div className="flex gap-1.5">
                            <select
                              value={tktCurrency}
                              onChange={(e) => setTktCurrency(e.target.value as CurrencyCode)}
                              className="min-h-[38px] px-2 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                            >
                              {CURRENCY_LIST.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={tktTotalAmount}
                              onChange={(e) => setTktTotalAmount(sanitizeMoneyInput(e.target.value))}
                              placeholder="Optional"
                              className="flex-1 min-h-[38px] px-2.5 rounded-xl border border-[#DCE3D9] bg-white text-xs font-mono"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#2B302A] mb-1">
                            Amount Paid ({tktCurrency})
                          </label>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={tktAmountPaid}
                            onChange={(e) => setTktAmountPaid(sanitizeMoneyInput(e.target.value))}
                            placeholder="Optional"
                            className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs font-mono"
                          />
                        </div>
                      </div>

                      <input
                        type="text"
                        value={tktNotes}
                        onChange={(e) => setTktNotes(e.target.value)}
                        placeholder="Optional pickup / seat note..."
                        className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                      />

                      <button
                        type="submit"
                        disabled={generatingTickets}
                        style={primaryBtnStyle}
                        className="w-full min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50 hover:opacity-90 transition-opacity"
                      >
                        {generatingTickets ? 'Generating...' : `Generate ${orgInitials}- Branded QR Ticket`}
                      </button>
                    </>
                  )}
                </form>

                {/* Trip-Scoped Ticket Check-In / Verification */}
                <div className="rounded-2xl border border-[#DCE3D9] bg-white p-4 space-y-3 flex flex-col">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-display text-sm font-bold text-[#181D17] flex items-center gap-1.5">
                      <ScanLine className="w-4 h-4 text-[#2E502B]" />
                      <span>Verify / Check-In Ticket (Your Trips Only)</span>
                    </h4>
                  </div>

                  {onOpenScanner && (
                    <button
                      type="button"
                      onClick={onOpenScanner}
                      style={primaryBtnStyle}
                      className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 rounded-xl text-xs font-semibold cursor-pointer hover:opacity-90 transition-opacity"
                    >
                      <ScanLine className="w-4 h-4" />
                      <span>Open Live Camera / Photo QR Scanner</span>
                    </button>
                  )}

                  <p className="text-[11px] text-[#5A6657]">
                    Scan QR codes with your device camera, upload a ticket photo, or paste a ticket code (e.g. {orgInitials}-XXXX-XXXX). Tickets from other organisers or other trips are rejected automatically.
                  </p>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#2B302A] mb-1">
                      Check Against Trip
                    </label>
                    <select
                      value={verifyTripFilterId}
                      onChange={(e) => setVerifyTripFilterId(e.target.value)}
                      className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-xs"
                    >
                      <option value="">Any of {organizer.businessName}&apos;s trips</option>
                      {ownTripChoices.map((c) => (
                        <option key={c.id} value={c.id}>
                          Only: {c.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#2B302A] mb-1">
                      Ticket Code or QR Payload
                    </label>
                    <input
                      type="text"
                      value={verifyPayload}
                      onChange={(e) => setVerifyPayload(e.target.value)}
                      placeholder={`${orgInitials}-XXXX-XXXX or pass URL...`}
                      className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-xs font-mono"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={verifying || !verifyPayload.trim()}
                      onClick={() => handleVerifySubmit('check')}
                      className="min-h-[38px] rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] hover:bg-[#EDF1EB] text-xs font-semibold text-[#181D17] cursor-pointer disabled:opacity-50"
                    >
                      Check Only
                    </button>
                    <button
                      type="button"
                      disabled={verifying || !verifyPayload.trim()}
                      onClick={() => handleVerifySubmit('redeem')}
                      className="min-h-[38px] rounded-xl bg-[#2B302A] hover:bg-[#1E221D] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Verify &amp; Check In
                    </button>
                  </div>

                  {verifyResult && (
                    <div
                      className={`mt-1 rounded-xl border p-3 text-xs space-y-1 ${
                        verifyResult.outcome === 'approved'
                          ? 'bg-[#EDF6EB] border-[#B8D8B0] text-[#14532D]'
                          : verifyResult.outcome === 'already_used' ||
                            verifyResult.outcome === 'partial_payment'
                          ? 'bg-[#FEF3C7] border-[#FDE68A] text-[#92400E]'
                          : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-bold">
                        {verifyResult.outcome === 'approved' ? (
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                        ) : verifyResult.outcome === 'invalid' ? (
                          <XCircle className="w-4 h-4 shrink-0" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                        )}
                        <span>{verifyResult.message}</span>
                      </div>
                      {verifyResult.ticket && (
                        <p className="text-[11px] opacity-90">
                          Holder: <strong>{verifyResult.ticket.holderName}</strong> · Trip:{' '}
                          <strong>{verifyResult.ticket.packageTitle}</strong> ({verifyResult.ticket.ticketCode})
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Issued Tickets List */}
              <div className="space-y-2.5">
                <h4 className="font-display text-sm font-bold text-[#181D17]">
                  Your Issued Tickets ({tickets.length})
                </h4>
                {tickets.length === 0 ? (
                  <p className="text-xs text-[#5A6657] rounded-xl border border-dashed border-[#DCE3D9] p-5 text-center">
                    No tickets issued yet for your trips.
                  </p>
                ) : (
                  <div className="divide-y divide-[#EDF1EB] border border-[#DCE3D9] rounded-2xl overflow-hidden">
                    {tickets.map((t) => (
                      <div
                        key={t.id}
                        className="p-3.5 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-[#2E502B]">{t.ticketCode}</span>
                            <span className="font-bold text-[#181D17] truncate">{t.holderName}</span>
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                                t.status === 'approved'
                                  ? 'bg-[#EDF6EB] text-[#14532D]'
                                  : t.status === 'used'
                                  ? 'bg-[#FEF3C7] text-[#92400E]'
                                  : 'bg-[#FEF2F2] text-[#991B1B]'
                              }`}
                            >
                              {t.status}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#5A6657]">
                            {t.packageTitle} · {t.departureDate} · {t.guestsCount}{' '}
                            {t.guestsCount === 1 ? 'guest' : 'guests'} · {t.paymentStatus}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              onPreviewTicketPass({
                                ticketCode: t.ticketCode,
                                qrToken: t.qrToken,
                                packageTitle: t.packageTitle,
                                packageType: t.packageType,
                                country: t.country,
                                departureDate: t.departureDate,
                                holderName: t.holderName,
                                secondaryHolderName: t.secondaryHolderName,
                                guestsCount: t.guestsCount,
                                guestsList: t.guestsList,
                                batchIndex: t.batchIndex,
                                batchTotal: t.batchTotal,
                                paymentStatus: t.paymentStatus,
                                paymentCurrency: t.paymentCurrency,
                                totalAmount: t.totalAmount,
                                amountPaid: t.amountPaid,
                                balanceAmount: t.balanceAmount,
                                ticketTier: t.ticketTier ?? 'Regular',
                                status: t.status,
                                usedAt: t.usedAt,
                                bookingReference: t.bookingReference,
                                organizerName: t.organizerName || organizer.businessName,
                                organizerInitials: t.organizerInitials || orgInitials,
                                organizerPhone: t.organizerPhone || organizer.phone || organizer.whatsapp,
                                organizerEmail: t.organizerEmail || organizer.email,
                                organizerLogoUrl: t.organizerLogoUrl || activeDashDesign.logoUrl,
                              })
                            }
                            className="inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-lg border border-[#C7D8C2] bg-[#EDF6EB] text-[#14532D] font-semibold cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Pass &amp; QR</span>
                          </button>
                          {t.status !== 'approved' && (
                            <button
                              type="button"
                              onClick={() => onUpdateTicketStatus(t.id, 'approved', 'Paid')}
                              className="min-h-[32px] px-2.5 rounded-lg border border-[#DCE3D9] hover:bg-[#EDF1EB] font-semibold cursor-pointer"
                            >
                              Approve
                            </button>
                          )}
                          {t.status === 'approved' && (
                            <button
                              type="button"
                              onClick={() => onUpdateTicketStatus(t.id, 'revoked')}
                              className="min-h-[32px] px-2.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] font-semibold cursor-pointer"
                            >
                              Revoke
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onDeleteTicket(t.id)}
                            aria-label={`Delete ticket ${t.ticketCode}`}
                            className="p-1.5 rounded-lg border border-[#DCE3D9] text-[#5A6657] hover:text-[#991B1B] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: INVITED CLIENTS (TRAVELERS USING THIS ORGANISER'S INVITE CODE) & TRIP REVIEWS */}
          {activeTab === 'clients' && (
            <div className="space-y-5">
              <div className="rounded-xl border border-[#C7D8C2] bg-[#EDF6EB] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#14532D]">
                <div>
                  <p className="font-bold">Travelers Invited With Your Code</p>
                  <p className="text-[11px] text-[#1F3A1D]">
                    {organizer.inviteCode
                      ? `Share code "${organizer.inviteCode}" with your travelers so they enter it during Sign In / Sign Up and appear here as your clients.`
                      : 'Ask the SIK Safaris Owner to generate an invitation code for your company.'}
                  </p>
                </div>
                {organizer.inviteCode && (
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(organizer.inviteCode!);
                      setCopiedInviteCode(true);
                      window.setTimeout(() => setCopiedInviteCode(false), 1800);
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg bg-white border border-[#C7D8C2] font-mono font-bold text-[#14532D] cursor-pointer shrink-0"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{copiedInviteCode ? 'Copied!' : organizer.inviteCode}</span>
                  </button>
                )}
              </div>

              {invitedClients.length === 0 ? (
                <div className="py-10 px-4 text-center rounded-2xl border border-dashed border-[#DCE3D9] bg-[#F8FAF7] space-y-1.5">
                  <KeyRound className="w-7 h-7 text-[#5A6657] mx-auto" />
                  <p className="text-sm font-semibold text-[#181D17]">
                    No clients have entered your invitation code yet.
                  </p>
                  <p className="text-xs text-[#5A6657]">
                    Only travelers who sign in or sign up using your invitation code appear here.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#EDF1EB] border border-[#DCE3D9] rounded-2xl overflow-hidden">
                  {invitedClients.map((client) => {
                    const wa = formatWhatsAppHref(client.whatsapp || client.phone);
                    return (
                      <div
                        key={client.id}
                        className="p-3.5 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-[#181D17]">{client.name}</span>
                            {client.inviteCodeUsed && (
                              <span className="px-2 py-0.5 rounded bg-[#EDF6EB] text-[#14532D] font-mono text-[10px] font-bold">
                                {client.inviteCodeUsed}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#5A6657]">
                            {client.email} · Joined {client.createdAt.slice(0, 10)} · Last seen{' '}
                            {client.lastSignedInAt.slice(0, 10)}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {client.phone && (
                            <a
                              href={`tel:${client.phone}`}
                              className="inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-lg border border-[#DCE3D9] bg-[#F8FAF7] font-mono text-[11px] font-semibold text-[#181D17]"
                            >
                              <Phone className="w-3 h-3" />
                              <span>{client.phone}</span>
                            </a>
                          )}
                          {wa && (
                            <a
                              href={wa}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-lg border border-[#B8D8B0] bg-[#EDF6EB] text-[11px] font-semibold text-[#14532D]"
                            >
                              <MessageCircle className="w-3 h-3" />
                              <span>WhatsApp</span>
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Reviews left for this organiser's trips */}
              <div className="rounded-2xl border border-[#DCE3D9] bg-white p-4 space-y-2.5">
                <h4 className="font-display text-sm font-bold text-[#181D17] flex items-center gap-1.5">
                  <Star className="w-4 h-4 text-[#D97706] fill-[#D97706]" />
                  <span>Traveler Reviews on Your Trips ({reviews.length})</span>
                </h4>
                {reviews.length === 0 ? (
                  <p className="text-xs text-[#5A6657]">No reviews posted on your trips yet.</p>
                ) : (
                  <div className="space-y-2">
                    {reviews.map((rev) => (
                      <div
                        key={rev.id}
                        className="rounded-xl border border-[#EDF1EB] bg-[#F8FAF7] p-3 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#181D17]">
                            {rev.travelerName} · {rev.tripTitle}
                          </span>
                          <span className="font-mono font-bold text-[#D97706]">
                            {rev.rating}/5 ★
                          </span>
                        </div>
                        <p className="text-[#3B4539]">{rev.comment}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 6: BRAND & DASHBOARD CUSTOMIZATION STUDIO */}
          {activeTab === 'design' && (
            <form onSubmit={handleSaveBrandingSubmit} className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-bold text-[#181D17]">
                    Design Your Dashboard &amp; Branded Tickets
                  </h3>
                  <p className="text-xs text-[#5A6657]">
                    Customize your dashboard colors, upload your company logo, set your ticket code initials (replaces SIK), and style your digital passes.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {DASHBOARD_THEME_PRESETS.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => {
                        setDashDesign((prev) => ({ ...prev, ...preset.design }));
                        setTktDesign((prev) => ({
                          ...prev,
                          headerBgColor: preset.design.headerBgColor,
                          accentColor: preset.design.primaryColor,
                        }));
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#DCE3D9] bg-white hover:bg-[#F8FAF7] text-[11px] font-semibold text-[#181D17] cursor-pointer"
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-black/15"
                        style={{ backgroundColor: preset.design.primaryColor }}
                      />
                      <span>{preset.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-7 space-y-4">
                  {/* Logo & Initials Card */}
                  <div className="rounded-2xl border border-[#DCE3D9] bg-white p-4 space-y-3">
                    <h4 className="font-display text-sm font-bold text-[#181D17]">
                      1. Company Logo, Initials &amp; Contact
                    </h4>

                    <div className="flex flex-wrap items-center gap-4">
                      <div className="w-16 h-16 rounded-2xl border border-[#DCE3D9] bg-[#F8FAF7] flex items-center justify-center overflow-hidden shrink-0">
                        {brandLogoUrl ? (
                          <img
                            src={brandLogoUrl}
                            alt={organizer.businessName}
                            className="w-full h-full object-contain p-1"
                          />
                        ) : (
                          <span className="font-mono text-sm font-extrabold text-[#2E502B]">
                            {sanitizeOrganizerInitialsInput(brandInitials) || orgInitials}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] hover:bg-[#EDF1EB] text-xs font-semibold text-[#181D17] cursor-pointer">
                          <Upload className="w-3.5 h-3.5 text-[#2E502B]" />
                          <span>Upload Logo</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleBrandLogoUpload}
                            className="sr-only"
                          />
                        </label>
                        {brandLogoUrl && (
                          <button
                            type="button"
                            onClick={() => {
                              setBrandLogoUrl('');
                              setDashDesign((prev) => ({ ...prev, logoUrl: '' }));
                              setTktDesign((prev) => ({ ...prev, logoUrl: '', showLogo: false }));
                            }}
                            className="min-h-[38px] px-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-xs font-semibold text-[#991B1B] cursor-pointer"
                          >
                            Remove Logo
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-[#2B302A] mb-1">
                          Ticket Initials (2–4 chars)
                        </label>
                        <input
                          type="text"
                          value={brandInitials}
                          maxLength={4}
                          onChange={(e) => {
                            const next = sanitizeOrganizerInitialsInput(e.target.value);
                            setBrandInitials(next);
                            setTktDesign((prev) => ({ ...prev, initials: next }));
                          }}
                          placeholder="e.g. LVV"
                          className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] font-mono text-xs font-bold uppercase"
                        />
                        <p className="text-[10px] text-[#5A6657] mt-0.5 font-mono">
                          Code prefix: {sanitizeOrganizerInitialsInput(brandInitials) || orgInitials}-XXXX-XXXX
                        </p>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#2B302A] mb-1">
                          Phone Shown on Tickets
                        </label>
                        <input
                          type="tel"
                          value={brandPhone}
                          onChange={(e) => {
                            const val = e.target.value;
                            setBrandPhone(val);
                            setTktDesign((prev) => ({
                              ...prev,
                              contactLine: [val.trim() || brandWhatsapp.trim(), organizer.email]
                                .filter(Boolean)
                                .join(' · '),
                            }));
                          }}
                          placeholder="07..."
                          className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#2B302A] mb-1">
                          WhatsApp Number
                        </label>
                        <input
                          type="tel"
                          value={brandWhatsapp}
                          onChange={(e) => setBrandWhatsapp(e.target.value)}
                          placeholder="07..."
                          className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] font-mono text-xs"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Dashboard Colors */}
                  <div className="rounded-2xl border border-[#DCE3D9] bg-white p-4 space-y-3">
                    <h4 className="font-display text-sm font-bold text-[#181D17]">
                      2. Dashboard Theme Colors
                    </h4>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                      {(
                        [
                          { key: 'headerBgColor', label: 'Header Bar' },
                          { key: 'primaryColor', label: 'Buttons / Tabs' },
                          { key: 'accentColor', label: 'Accent' },
                          { key: 'surfaceColor', label: 'Workspace BG' },
                          { key: 'textColor', label: 'Text Color' },
                        ] as const
                      ).map((item) => (
                        <label
                          key={item.key}
                          className="rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] p-2 flex flex-col gap-1.5 cursor-pointer"
                        >
                          <span className="text-[10px] font-semibold text-[#2B302A]">
                            {item.label}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="color"
                              value={dashDesign[item.key]}
                              onChange={(e) =>
                                setDashDesign((prev) => ({ ...prev, [item.key]: e.target.value }))
                              }
                              className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent p-0"
                            />
                            <span className="font-mono text-[10px] text-[#5A6657] uppercase">
                              {dashDesign[item.key]}
                            </span>
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Ticket Pass Appearance */}
                  <div className="rounded-2xl border border-[#DCE3D9] bg-white p-4 space-y-3">
                    <h4 className="font-display text-sm font-bold text-[#181D17]">
                      3. Printed &amp; Digital Ticket Layout
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-[#2B302A] mb-1">
                          Ticket Brand Name
                        </label>
                        <input
                          type="text"
                          value={tktDesign.brandTitle}
                          onChange={(e) =>
                            setTktDesign((prev) => ({ ...prev, brandTitle: e.target.value }))
                          }
                          className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#2B302A] mb-1">
                          Pass Layout Style
                        </label>
                        <select
                          value={tktDesign.layoutStyle}
                          onChange={(e) =>
                            setTktDesign((prev) => ({
                              ...prev,
                              layoutStyle: e.target.value as TicketLayoutStyle,
                            }))
                          }
                          className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-xs"
                        >
                          <option value="boarding">Boarding Pass</option>
                          <option value="editorial">Editorial Serif</option>
                          <option value="minimal">Minimal Crisp</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#2B302A] mb-1">
                          Ticket Tagline
                        </label>
                        <input
                          type="text"
                          value={tktDesign.tagline}
                          onChange={(e) =>
                            setTktDesign((prev) => ({ ...prev, tagline: e.target.value }))
                          }
                          className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#2B302A] mb-1">
                          Ticket Contact Line (Phone · Email)
                        </label>
                        <input
                          type="text"
                          value={tktDesign.contactLine}
                          onChange={(e) =>
                            setTktDesign((prev) => ({ ...prev, contactLine: e.target.value }))
                          }
                          className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#2B302A] mb-1">
                          QR Frame Label
                        </label>
                        <input
                          type="text"
                          value={tktDesign.qrFrameLabel}
                          onChange={(e) =>
                            setTktDesign((prev) => ({ ...prev, qrFrameLabel: e.target.value }))
                          }
                          className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-xs"
                        />
                      </div>
                      <div className="flex items-end gap-3">
                        <label className="flex-1 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] px-2.5 py-1.5 flex items-center justify-between gap-2 cursor-pointer">
                          <span className="text-[11px] font-semibold text-[#2B302A]">
                            Ticket Header
                          </span>
                          <input
                            type="color"
                            value={tktDesign.headerBgColor}
                            onChange={(e) =>
                              setTktDesign((prev) => ({
                                ...prev,
                                headerBgColor: e.target.value,
                              }))
                            }
                            className="w-7 h-7 rounded border-0 bg-transparent p-0 cursor-pointer"
                          />
                        </label>
                        <label className="flex-1 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] px-2.5 py-1.5 flex items-center justify-between gap-2 cursor-pointer">
                          <span className="text-[11px] font-semibold text-[#2B302A]">
                            Ticket Accent
                          </span>
                          <input
                            type="color"
                            value={tktDesign.accentColor}
                            onChange={(e) =>
                              setTktDesign((prev) => ({ ...prev, accentColor: e.target.value }))
                            }
                            className="w-7 h-7 rounded border-0 bg-transparent p-0 cursor-pointer"
                          />
                        </label>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EDF1EB]">
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#181D17] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={tktDesign.showLogo}
                          onChange={(e) =>
                            setTktDesign((prev) => ({ ...prev, showLogo: e.target.checked }))
                          }
                        />
                        <span>Display logo on digital passes</span>
                      </label>
                      <button
                        type="submit"
                        disabled={savingBranding}
                        style={primaryBtnStyle}
                        className="min-h-[42px] px-5 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50 hover:opacity-90 transition-opacity"
                      >
                        {savingBranding ? 'Saving Design...' : 'Save Brand & Dashboard Design'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Live Ticket Pass Preview */}
                <div className="lg:col-span-5 space-y-2">
                  <p className="text-xs font-bold text-[#181D17]">
                    Live Pass Preview ({sanitizeOrganizerInitialsInput(brandInitials) || orgInitials})
                  </p>
                  <TicketPreviewCard
                    qrSize={140}
                    design={{
                      ...tktDesign,
                      logoUrl: brandLogoUrl,
                      initials: sanitizeOrganizerInitialsInput(brandInitials) || orgInitials,
                    }}
                    ticket={{
                      ticketCode: `${
                        sanitizeOrganizerInitialsInput(brandInitials) || orgInitials
                      }-4K9P-7M2X`,
                      qrToken: 'SIK1.SAMPLE.PREVIEW',
                      packageTitle: offers[0]?.title || `${organizer.businessName} Signature Trip`,
                      packageType: offers[0]?.offerType || 'trip',
                      country: organizer.country || 'Uganda',
                      departureDate: new Date().toISOString().slice(0, 10),
                      holderName: 'Sample Traveler',
                      guestsCount: 2,
                      paymentStatus: 'Paid',
                      paymentCurrency: 'UGX',
                      totalAmount: 280000,
                      amountPaid: 280000,
                      balanceAmount: 0,
                      ticketTier: 'VIP',
                      status: 'approved',
                      organizerName: organizer.businessName,
                      organizerInitials:
                        sanitizeOrganizerInitialsInput(brandInitials) || orgInitials,
                      organizerPhone: brandPhone || organizer.phone,
                      organizerEmail: organizer.email,
                      organizerLogoUrl: brandLogoUrl,
                    }}
                  />
                </div>
              </div>
            </form>
          )}

          {/* TAB 7: DIRECT IN-SITE OWNER CHAT */}
          {activeTab === 'chat' && (
            <div className="space-y-4">
              <div>
                <h3 className="font-display text-base font-bold text-[#181D17]">
                  Direct In-Site Chat with SIK Safaris Owner
                </h3>
                <p className="text-xs text-[#5A6657]">
                  Discuss trip approvals, commission settlements, invitation codes, or rule compliance directly inside SIK Safaris.
                </p>
              </div>

              <div className="h-72 overflow-y-auto rounded-2xl border border-[#DCE3D9] bg-white p-4 space-y-2.5">
                {chatMessages.length === 0 ? (
                  <p className="text-xs text-[#5A6657] text-center py-12">
                    No messages with the Owner yet. Send a message below.
                  </p>
                ) : (
                  chatMessages.map((msg) => {
                    const isMine = msg.senderRole !== 'owner';
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs ${
                          isMine
                            ? 'ml-auto text-white'
                            : 'bg-[#F8FAF7] border border-[#DCE3D9] text-[#181D17]'
                        }`}
                        style={isMine ? primaryBtnStyle : undefined}
                      >
                        <div className="flex items-center justify-between gap-3 text-[10px] opacity-75 font-semibold">
                          <span>{isMine ? organizer.businessName : 'SIK Safaris Owner'}</span>
                          <span>{msg.sentAt.slice(11, 16)}</span>
                        </div>
                        <p className="mt-1 whitespace-pre-wrap">{msg.text}</p>
                      </div>
                    );
                  })
                )}
              </div>

              {onSendMessageToOwner && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const clean = chatInput.trim();
                    if (!clean || sendingChat) return;
                    setSendingChat(true);
                    try {
                      await onSendMessageToOwner(clean);
                      setChatInput('');
                    } catch (err) {
                      setNotice({
                        type: 'error',
                        text: err instanceof Error ? err.message : 'Could not send message.',
                      });
                    } finally {
                      setSendingChat(false);
                    }
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Write a direct message to SIK Safaris Owner..."
                    className="flex-1 min-h-[42px] px-3.5 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                  />
                  <button
                    type="submit"
                    disabled={sendingChat || !chatInput.trim()}
                    style={primaryBtnStyle}
                    className="inline-flex items-center gap-1.5 min-h-[42px] px-5 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50 hover:opacity-90 transition-opacity"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{sendingChat ? 'Sending...' : 'Send'}</span>
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
