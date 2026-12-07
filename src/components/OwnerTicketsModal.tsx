import {
  AlertTriangle,
  Ban,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  KeyRound,
  MapPin,
  MessageCircle,
  PauseCircle,
  PlayCircle,
  Palette,
  Pencil,
  Plus,
  QrCode,
  RotateCcw,
  Save,
  ScanLine,
  Search,
  Share2,
  Smartphone,
  Ticket,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import {
  CURRENCY_LIST,
  DEFAULT_TICKET_DESIGN,
  TICKET_TIERS,
  formatTicketMoney,
  formatWhatsAppHref,
} from '../data/safariData';
import type { PublicTicketPass } from '../services/api';
import type {
  CurrencyCode,
  PackageType,
  SafariPackage,
  SafariTicket,
  SavedTicketDesign,
  ScannerDevice,
  TicketDesignConfig,
  TicketGuestEntry,
  TicketLayoutStyle,
  TicketPaymentStatus,
  TicketStatus,
  TicketTier,
  TripBooking,
} from '../types/safari';
import {
  buildScannerPairUrl,
  buildTicketPassUrl,
  downloadTicketPassPng,
  generateQrDataUrl,
} from '../utils/ticketQr';
import { QrCodeImage } from './QrCodeImage';
import { TicketPreviewCard, type TicketPreviewData } from './TicketPreviewCard';

type OwnerTicketsTab = 'generate' | 'issued' | 'devices' | 'design';

interface OwnerTicketsModalProps {
  isOpen: boolean;
  initialTab?: OwnerTicketsTab;
  prefillBooking?: TripBooking | null;
  packages: SafariPackage[];
  bookings: TripBooking[];
  tickets: SafariTicket[];
  scannerDevices: ScannerDevice[];
  ticketDesign?: TicketDesignConfig;
  savedTicketDesigns?: SavedTicketDesign[];
  onSaveTicketDesign?: (design: TicketDesignConfig) => Promise<void>;
  onSaveSavedDesign?: (payload: {
    id?: string;
    name: string;
    design: TicketDesignConfig;
  }) => Promise<SavedTicketDesign>;
  onDeleteSavedDesign?: (id: string) => Promise<void>;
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
  }) => Promise<SafariTicket[]>;
  onUpdateTicketStatus: (
    id: string,
    status: TicketStatus,
    paymentStatus?: TicketPaymentStatus,
    paymentDetails?: {
      paymentCurrency?: CurrencyCode;
      totalAmount?: number;
      amountPaid?: number;
      balanceAmount?: number;
    }
  ) => Promise<void>;
  onDeleteTicket: (id: string) => Promise<void>;
  onCreateScannerDevice: (
    name: string
  ) => Promise<{ device: ScannerDevice; pairingKey: string }>;
  onRotateScannerDevice: (
    id: string
  ) => Promise<{ device: ScannerDevice; pairingKey: string }>;
  onToggleScannerDevice: (id: string, active: boolean) => Promise<void>;
  onRenameScannerDevice?: (id: string, name: string) => Promise<void>;
  onDeleteScannerDevice: (id: string) => Promise<void>;
  onPreviewTicketPass: (pass: PublicTicketPass) => void;
  onOpenScanner: () => void;
  onClose: () => void;
}

function formatShortDateTime(iso?: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function getComputedTicketBalance(ticket: Pick<SafariTicket, 'totalAmount' | 'amountPaid' | 'balanceAmount'>): number {
  if (typeof ticket.balanceAmount === 'number') {
    return Math.max(0, ticket.balanceAmount);
  }
  if (typeof ticket.totalAmount === 'number' && typeof ticket.amountPaid === 'number') {
    return Math.max(0, Math.round((ticket.totalAmount - ticket.amountPaid) * 100) / 100);
  }
  return 0;
}

function buildTicketShareText(ticket: SafariTicket): string {
  const passUrl = buildTicketPassUrl(ticket.qrToken);
  const holdersText = ticket.secondaryHolderName
    ? `${ticket.holderName} & ${ticket.secondaryHolderName}`
    : ticket.holderName;
  const curr: CurrencyCode = ticket.paymentCurrency ?? 'UGX';
  const bal = getComputedTicketBalance(ticket);
  const paymentSummary =
    ticket.paymentStatus === 'Paid' && bal <= 0
      ? typeof ticket.amountPaid === 'number'
        ? `Payment: Paid Full (${formatTicketMoney(ticket.amountPaid, curr)})`
        : 'Payment: Paid Full'
      : ticket.paymentStatus === 'Partial' || bal > 0
      ? `Status: Booked (Paid ${formatTicketMoney(ticket.amountPaid ?? 0, curr)}, Balance Due: ${formatTicketMoney(bal, curr)})`
      : 'Status: Booked (Payment Pending)';
  return [
    `SIK Safaris Official ${ticket.ticketTier ?? 'Regular'} Ticket (${ticket.ticketCode})`,
    `${ticket.secondaryHolderName ? 'Holders' : 'Guest'}: ${holdersText}`,
    `Trip: ${ticket.packageTitle} (${ticket.country})`,
    `Departure: ${ticket.departureDate}`,
    `Guests: ${ticket.guestsCount}`,
    paymentSummary,
    `Open QR Ticket Pass: ${passUrl}`,
  ].join('\n');
}

const TICKET_COLOR_PRESETS: Array<{
  id: string;
  label: string;
  headerBgColor: string;
  accentColor: string;
  surfaceColor: string;
  textColor: string;
}> = [
  {
    id: 'savanna-sage',
    label: 'Savanna Sage',
    headerBgColor: '#2B302A',
    accentColor: '#2E502B',
    surfaceColor: '#FFFFFF',
    textColor: '#181D17',
  },
  {
    id: 'deep-charcoal',
    label: 'Deep Charcoal',
    headerBgColor: '#141A13',
    accentColor: '#166534',
    surfaceColor: '#F8FAF7',
    textColor: '#181D17',
  },
  {
    id: 'warm-sand',
    label: 'Warm Sand',
    headerBgColor: '#EFE9DC',
    accentColor: '#7A4E22',
    surfaceColor: '#FFFDF9',
    textColor: '#272017',
  },
  {
    id: 'nile-teal',
    label: 'Nile Teal',
    headerBgColor: '#0F3B36',
    accentColor: '#12695E',
    surfaceColor: '#FFFFFF',
    textColor: '#132422',
  },
];

async function compressLogoFileToPngDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a PNG, JPG, or WebP logo image.');
  }
  if (file.size > 6 * 1024 * 1024) {
    throw new Error('Logo image must be under 6 MB.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read logo image.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read logo image.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new window.Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Invalid image file.'));
    el.src = rawDataUrl;
  });

  const maxDim = 360;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return rawDataUrl;

  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL('image/png');
}

async function compressBannerFileToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a PNG, JPG, or WebP artwork image.');
  }
  if (file.size > 6 * 1024 * 1024) {
    throw new Error('Banner image must be under 6 MB.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read artwork image.'));
    };
    reader.onerror = () => reject(new Error('Could not read artwork image.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new window.Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Invalid image file.'));
    el.src = rawDataUrl;
  });

  const maxW = 920;
  const scale = Math.min(1, maxW / Math.max(img.naturalWidth || 1, 1));
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return rawDataUrl;
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', 0.82);
}

export function OwnerTicketsModal({
  isOpen,
  initialTab = 'generate',
  prefillBooking = null,
  packages,
  bookings,
  tickets,
  scannerDevices,
  ticketDesign = DEFAULT_TICKET_DESIGN,
  savedTicketDesigns = [],
  onSaveTicketDesign,
  onSaveSavedDesign,
  onDeleteSavedDesign,
  onGenerateTickets,
  onUpdateTicketStatus,
  onDeleteTicket,
  onCreateScannerDevice,
  onRotateScannerDevice,
  onToggleScannerDevice,
  onRenameScannerDevice,
  onDeleteScannerDevice,
  onPreviewTicketPass,
  onOpenScanner,
  onClose,
}: OwnerTicketsModalProps) {
  const [activeTab, setActiveTab] = useState<OwnerTicketsTab>(initialTab);

  // Ticket generator form state
  const [selectedBookingId, setSelectedBookingId] = useState('');
  const [selectedPackageId, setSelectedPackageId] = useState(packages[0]?.id ?? 'custom');
  const [placePickerOpen, setPlacePickerOpen] = useState(false);
  const [placeSearch, setPlaceSearch] = useState('');
  const placePickerRef = useRef<HTMLDivElement | null>(null);
  const [customTitle, setCustomTitle] = useState('');
  const [customType, setCustomType] = useState<PackageType>('adventure');
  const [customCountry, setCustomCountry] = useState('Uganda');
  const [holderName, setHolderName] = useState('');
  const [twoHoldersEnabled, setTwoHoldersEnabled] = useState(false);
  const [secondaryHolderName, setSecondaryHolderName] = useState('');
  const [holderEmail, setHolderEmail] = useState('');
  const [holderWhatsapp, setHolderWhatsapp] = useState('');
  const [departureDate, setDepartureDate] = useState(() => {
    const d = new Date(Date.now() + 7 * 86400_000);
    return d.toISOString().slice(0, 10);
  });
  const [quantity, setQuantity] = useState(1);
  const [guestsCount, setGuestsCount] = useState(1);
  const [paymentStatus, setPaymentStatus] = useState<TicketPaymentStatus>('Paid');
  const [paymentCurrency, setPaymentCurrency] = useState<CurrencyCode>('UGX');
  const [totalAmountInput, setTotalAmountInput] = useState('');
  const [amountPaidInput, setAmountPaidInput] = useState('');
  const [balanceAmountInput, setBalanceAmountInput] = useState('');
  const [ticketTier, setTicketTier] = useState<TicketTier>('Regular');
  const [selectedDesignId, setSelectedDesignId] = useState('');
  const [notes, setNotes] = useState('');
  const [useIndividualNames, setUseIndividualNames] = useState(false);
  const [guestNames, setGuestNames] = useState<string[]>([]);
  const [guestRoster, setGuestRoster] = useState<TicketGuestEntry[]>([]);

  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState('');
  const [lastBatchTickets, setLastBatchTickets] = useState<SafariTicket[]>([]);
  const [showAllBatchPasses, setShowAllBatchPasses] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Issued tickets filter & per-section tracking state
  const [ticketQuery, setTicketQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'approved' | 'partial' | 'used' | 'revoked'>('all');
  const [sectionTypeFilter, setSectionTypeFilter] = useState<'all' | PackageType>('all');
  const [packageSectionFilter, setPackageSectionFilter] = useState<string>('all');
  const [tierFilter, setTierFilter] = useState<'all' | TicketTier>('all');
  const [busyTicketId, setBusyTicketId] = useState<string | null>(null);

  // Mobile scanner devices state
  const [newDeviceName, setNewDeviceName] = useState('');
  const [creatingDevice, setCreatingDevice] = useState(false);
  const [deviceError, setDeviceError] = useState('');
  const [freshPairing, setFreshPairing] = useState<{
    device: ScannerDevice;
    pairingKey: string;
  } | null>(null);
  const [busyDeviceId, setBusyDeviceId] = useState<string | null>(null);
  const [renamingDeviceId, setRenamingDeviceId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  // Ticket design studio state
  const [draftDesign, setDraftDesign] = useState<TicketDesignConfig>(ticketDesign);
  const [newDesignName, setNewDesignName] = useState('');
  const [editingSavedDesignId, setEditingSavedDesignId] = useState<string | null>(null);
  const [savingDesign, setSavingDesign] = useState(false);
  const [savingLibraryDesign, setSavingLibraryDesign] = useState(false);
  const [designError, setDesignError] = useState('');
  const [designSavedMsg, setDesignSavedMsg] = useState('');
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);

  const applyBookingPrefill = (bk: TripBooking) => {
    setSelectedBookingId(bk.id);
    const matchingPkg = packages.find((p) => p.id === bk.packageId);
    if (matchingPkg) {
      setSelectedPackageId(matchingPkg.id);
    } else {
      setSelectedPackageId('custom');
      setCustomTitle(bk.packageTitle);
      setCustomType(bk.packageType);
      setCustomCountry(bk.country);
    }
    setHolderName(bk.travelerName);
    setTwoHoldersEnabled(false);
    setSecondaryHolderName('');
    setHolderEmail(bk.travelerEmail);
    setHolderWhatsapp(bk.travelerWhatsapp || bk.travelerPhone || '');
    setDepartureDate(bk.departureDate);
    setGuestsCount(bk.guests);
    setQuantity(1);
    setPaymentStatus(bk.status === 'Confirmed' ? 'Paid' : 'Partial');
    setPaymentCurrency('USD');
    const prefillTotal = Number.isFinite(bk.totalUsd) && bk.totalUsd > 0 ? String(bk.totalUsd) : '';
    setTotalAmountInput(prefillTotal);
    setAmountPaidInput(bk.status === 'Confirmed' ? prefillTotal : '');
    setBalanceAmountInput(bk.status === 'Confirmed' ? '0' : prefillTotal);
    setNotes(bk.specialRequests || '');
  };

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    setGenError('');
    setDeviceError('');
    setDesignError('');
    setDesignSavedMsg('');
    setDraftDesign(ticketDesign);
    setEditingSavedDesignId(null);
    setNewDesignName('');
    setLastBatchTickets([]);
    setShowAllBatchPasses(false);
    setPlacePickerOpen(false);
    setPlaceSearch('');
    if (prefillBooking) {
      applyBookingPrefill(prefillBooking);
      setActiveTab('generate');
    } else if (!selectedPackageId && packages[0]) {
      setSelectedPackageId(packages[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialTab, prefillBooking?.id]);

  useEffect(() => {
    if (!placePickerOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (placePickerRef.current && !placePickerRef.current.contains(event.target as Node)) {
        setPlacePickerOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPlacePickerOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [placePickerOpen]);

  useEffect(() => {
    if (!useIndividualNames) return;
    const inlineCap = Math.min(quantity, 50);
    setGuestNames((prev) =>
      Array.from({ length: inlineCap }, (_, i) => prev[i] ?? '')
    );
  }, [quantity, useIndividualNames]);

  useEffect(() => {
    if (guestsCount < 2) return;
    const inlineCap = Math.min(guestsCount, 50);
    const defaultGuestPayment: 'Paid' | 'Pending' =
      paymentStatus === 'Paid' ? 'Paid' : 'Pending';
    setGuestRoster((prev) =>
      Array.from({ length: inlineCap }, (_, i) => ({
        name: prev[i]?.name ?? '',
        paymentStatus: prev[i]?.paymentStatus ?? defaultGuestPayment,
      }))
    );
  }, [guestsCount, paymentStatus]);

  if (!isOpen) return null;

  const selectedPackage = packages.find((p) => p.id === selectedPackageId);
  const placeSearchQuery = placeSearch.trim().toLowerCase();
  const filteredPlaces = packages.filter((pkg) => {
    if (!placeSearchQuery) return true;
    const typeText = pkg.packageType === 'trip' ? 'beach trip' : 'safari adventure';
    return (
      pkg.title.toLowerCase().includes(placeSearchQuery) ||
      pkg.country.toLowerCase().includes(placeSearchQuery) ||
      pkg.region.toLowerCase().includes(placeSearchQuery) ||
      pkg.category.toLowerCase().includes(placeSearchQuery) ||
      typeText.includes(placeSearchQuery)
    );
  });

  const copyWithBadge = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2200);
    } catch {
      // Ignore clipboard failure
    }
  };

  const parseMoneyInput = (raw: string): number | undefined => {
    const cleaned = raw.trim().replace(/,/g, '');
    if (!cleaned) return undefined;
    const num = Number(cleaned);
    if (!Number.isFinite(num) || num < 0) return undefined;
    return Math.round(num * 100) / 100;
  };

  const parsedTotalAmount = parseMoneyInput(totalAmountInput);
  const parsedAmountPaid = parseMoneyInput(amountPaidInput);
  const parsedBalanceAmount =
    paymentStatus === 'Paid'
      ? 0
      : parseMoneyInput(balanceAmountInput) ??
        (parsedTotalAmount !== undefined && parsedAmountPaid !== undefined
          ? Math.max(0, Math.round((parsedTotalAmount - parsedAmountPaid) * 100) / 100)
          : undefined);

  const handlePaymentModeSwitch = (nextMode: TicketPaymentStatus) => {
    setPaymentStatus(nextMode);
    if (nextMode === 'Paid') {
      if (!amountPaidInput.trim() && totalAmountInput.trim()) {
        setAmountPaidInput(totalAmountInput.trim());
      } else if (!totalAmountInput.trim() && amountPaidInput.trim()) {
        setTotalAmountInput(amountPaidInput.trim());
      }
      setBalanceAmountInput('0');
    } else if (nextMode === 'Partial') {
      const t = parseMoneyInput(totalAmountInput);
      const p = parseMoneyInput(amountPaidInput);
      if (t !== undefined && p !== undefined) {
        setBalanceAmountInput(String(Math.max(0, Math.round((t - p) * 100) / 100)));
      } else if (t !== undefined && p === undefined) {
        setBalanceAmountInput(String(t));
      } else {
        setBalanceAmountInput('');
      }
    } else {
      setAmountPaidInput('0');
      setBalanceAmountInput(totalAmountInput.trim());
    }
  };

  const handleGenerateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (generating) return;

    const cleanHolder = holderName.trim();
    if (!cleanHolder) {
      setGenError('Please enter the client or ticket holder name.');
      return;
    }
    if (!departureDate) {
      setGenError('Please choose a departure or trip date.');
      return;
    }

    const pkg = packages.find((p) => p.id === selectedPackageId);
    if (!pkg && !customTitle.trim()) {
      setGenError('Please choose a Trip / Adventure package or enter a custom title.');
      return;
    }

    const cleanSecondHolder = twoHoldersEnabled ? secondaryHolderName.trim() : '';
    if (twoHoldersEnabled && !cleanSecondHolder) {
      setGenError('Please enter the second ticket holder name or switch back to 1 holder.');
      return;
    }

    let resolvedTotal = parsedTotalAmount;
    let resolvedPaid = parsedAmountPaid;
    let resolvedBalance = parsedBalanceAmount;

    if (paymentStatus === 'Paid') {
      if (resolvedPaid === undefined && resolvedTotal !== undefined) {
        resolvedPaid = resolvedTotal;
      } else if (resolvedTotal === undefined && resolvedPaid !== undefined) {
        resolvedTotal = resolvedPaid;
      }
      resolvedBalance = resolvedPaid !== undefined || resolvedTotal !== undefined ? 0 : undefined;
    } else if (paymentStatus === 'Partial') {
      if (resolvedTotal === undefined && resolvedPaid !== undefined && resolvedBalance !== undefined) {
        resolvedTotal = Math.round((resolvedPaid + resolvedBalance) * 100) / 100;
      }
      if (resolvedBalance === undefined && resolvedTotal !== undefined && resolvedPaid !== undefined) {
        resolvedBalance = Math.max(0, Math.round((resolvedTotal - resolvedPaid) * 100) / 100);
      }
      if (resolvedPaid === undefined || resolvedBalance === undefined || resolvedBalance <= 0) {
        setGenError(
          resolvedTotal !== undefined && resolvedPaid !== undefined && resolvedPaid >= resolvedTotal && resolvedTotal > 0
            ? 'Amount paid equals the full total. Select "Fully Paid" instead, or reduce Amount Paid so a remaining balance shows.'
            : 'For a Partially Paid ticket, please write the Amount Paid and the Total Ticket Amount (or Balance Due).'
        );
        return;
      }
    } else {
      resolvedPaid = resolvedPaid ?? 0;
      if (resolvedBalance === undefined && resolvedTotal !== undefined) {
        resolvedBalance = Math.max(0, Math.round((resolvedTotal - resolvedPaid) * 100) / 100);
      }
    }

    setGenerating(true);
    setGenError('');
    try {
      const created = await onGenerateTickets({
        bookingId: selectedBookingId || undefined,
        packageId: pkg ? pkg.id : 'custom',
        packageTitle: pkg ? pkg.title : customTitle.trim(),
        packageType: pkg ? pkg.packageType : customType,
        country: pkg ? pkg.country : customCountry.trim() || 'Uganda',
        departureDate,
        holderName: cleanHolder,
        secondaryHolderName: cleanSecondHolder || undefined,
        holderEmail: holderEmail.trim() || undefined,
        holderPhone: holderWhatsapp.trim() || undefined,
        holderWhatsapp: holderWhatsapp.trim() || undefined,
        guestsCount,
        guestsList:
          guestsCount >= 2
            ? guestRoster.slice(0, Math.min(guestsCount, 50)).map((entry, idx) => ({
                name: entry.name.trim() || (idx === 0 ? cleanHolder : `Guest ${idx + 1}`),
                paymentStatus: entry.paymentStatus,
              }))
            : undefined,
        quantity,
        guestNames: useIndividualNames ? guestNames : undefined,
        paymentStatus,
        paymentCurrency,
        totalAmount: resolvedTotal,
        amountPaid: resolvedPaid,
        balanceAmount: resolvedBalance,
        ticketTier,
        designId: selectedDesignId || undefined,
        notes: notes.trim() || undefined,
      });
      setLastBatchTickets(created);
      setShowAllBatchPasses(false);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Could not generate tickets.');
    } finally {
      setGenerating(false);
    }
  };

  const handleShareBatchWhatsApp = (batchTickets: SafariTicket[]) => {
    if (batchTickets.length === 0) return;
    const first = batchTickets[0];
    const primaryNames = first.holderName.replace(/\s*\(Pass \d+\/\d+\)$/, '');
    const greetingNames = first.secondaryHolderName
      ? `${primaryNames} & ${first.secondaryHolderName}`
      : primaryNames;
    const lines = [
      `Hello ${greetingNames},`,
      `Your SIK Safaris QR ${batchTickets.length === 1 ? 'ticket is' : `${batchTickets.length} tickets are`} ready for ${first.packageTitle} on ${first.departureDate}:`,
      '',
      ...batchTickets.map(
        (t, idx) =>
          `${idx + 1}. ${t.ticketCode} — ${t.holderName}${
            t.secondaryHolderName ? ` & ${t.secondaryHolderName}` : ''
          }: ${buildTicketPassUrl(t.qrToken)}`
      ),
      '',
      'Please present your QR code at check-in.',
    ];
    const message = lines.join('\n');
    const waBase = first.holderWhatsapp
      ? formatWhatsAppHref(first.holderWhatsapp)
      : 'https://wa.me/';
    if (waBase) {
      const sep = waBase.includes('?') ? '&' : '?';
      window.open(`${waBase}${sep}text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
    }
  };

  const handleShareSingleTicketWhatsApp = (ticket: SafariTicket) => {
    const message = buildTicketShareText(ticket);
    const waBase = ticket.holderWhatsapp
      ? formatWhatsAppHref(ticket.holderWhatsapp)
      : 'https://wa.me/';
    if (waBase) {
      const sep = waBase.includes('?') ? '&' : '?';
      window.open(`${waBase}${sep}text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
    }
  };

  const handleNativeShareTicket = async (ticket: SafariTicket) => {
    const url = buildTicketPassUrl(ticket.qrToken);
    if (navigator.share) {
      try {
        await navigator.share({
          title: `SIK Safaris Ticket ${ticket.ticketCode}`,
          text: `${ticket.holderName}${
            ticket.secondaryHolderName ? ` & ${ticket.secondaryHolderName}` : ''
          } · ${ticket.packageTitle} (${ticket.departureDate})`,
          url,
        });
        return;
      } catch {
        // Fall through to copy
      }
    }
    await copyWithBadge(`link-${ticket.id}`, url);
  };

  const createAndShowDeviceQr = async (optionalLabel?: string) => {
    if (creatingDevice) return;
    const raw = (optionalLabel ?? newDeviceName).trim();
    const resolvedName = raw || `Scanner Phone #${scannerDevices.length + 1}`;
    setCreatingDevice(true);
    setDeviceError('');
    try {
      const created = await onCreateScannerDevice(resolvedName);
      setFreshPairing(created);
      if (!optionalLabel) {
        setNewDeviceName('');
      }
    } catch (err) {
      setDeviceError(err instanceof Error ? err.message : 'Could not authorize device.');
    } finally {
      setCreatingDevice(false);
    }
  };

  const handleCreateDeviceSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await createAndShowDeviceQr();
  };

  const handleDownloadPairingQr = async (device: ScannerDevice, pairingKey: string) => {
    const url = buildScannerPairUrl(device.deviceCode, pairingKey);
    const dataUrl = await generateQrDataUrl(url, 512);
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `sik-scanner-${device.deviceCode.toLowerCase()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleSaveRenameDevice = async (deviceId: string) => {
    if (!onRenameScannerDevice) return;
    const clean = renameDraft.trim();
    if (!clean) {
      setRenamingDeviceId(null);
      return;
    }
    setBusyDeviceId(deviceId);
    try {
      await onRenameScannerDevice(deviceId, clean);
      setFreshPairing((prev) =>
        prev && prev.device.id === deviceId
          ? { ...prev, device: { ...prev.device, name: clean } }
          : prev
      );
      setRenamingDeviceId(null);
      setRenameDraft('');
    } finally {
      setBusyDeviceId(null);
    }
  };

  const getSectionKey = (t: SafariTicket) => `${t.packageType}::${t.packageTitle}`;

  interface SectionTrackerSummary {
    key: string;
    packageTitle: string;
    packageType: PackageType;
    total: number;
    approved: number;
    used: number;
    pendingOrHold: number;
    guests: number;
    tiers: Record<TicketTier, number>;
  }

  const sectionSummaries: SectionTrackerSummary[] = (() => {
    const map = new Map<string, SectionTrackerSummary>();
    for (const t of tickets) {
      if (sectionTypeFilter !== 'all' && t.packageType !== sectionTypeFilter) continue;
      const key = getSectionKey(t);
      let entry = map.get(key);
      if (!entry) {
        entry = {
          key,
          packageTitle: t.packageTitle,
          packageType: t.packageType,
          total: 0,
          approved: 0,
          used: 0,
          pendingOrHold: 0,
          guests: 0,
          tiers: { VIP: 0, Group: 0, 'Early Bird': 0, Regular: 0 },
        };
        map.set(key, entry);
      }
      entry.total += 1;
      entry.guests += Math.max(1, t.guestsCount || 1);
      if (t.status === 'used') {
        entry.used += 1;
      } else if (t.status === 'approved' && t.paymentStatus === 'Paid') {
        entry.approved += 1;
      } else {
        entry.pendingOrHold += 1;
      }
      const tier: TicketTier = t.ticketTier ?? 'Regular';
      entry.tiers[tier] = (entry.tiers[tier] || 0) + 1;
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  })();

  const adventureTicketsCount = tickets.filter((t) => t.packageType === 'adventure').length;
  const tripTicketsCount = tickets.filter((t) => t.packageType === 'trip').length;

  const filteredTickets = tickets.filter((t) => {
    const tBal = getComputedTicketBalance(t);
    const isPaidFullTicket = t.status === 'approved' && t.paymentStatus === 'Paid' && tBal <= 0;
    const isPartialBookedTicket =
      t.status !== 'used' && t.status !== 'revoked' && (t.paymentStatus === 'Partial' || tBal > 0);
    const matchStatus =
      statusFilter === 'all' ||
      (statusFilter === 'approved'
        ? isPaidFullTicket
        : statusFilter === 'partial'
        ? isPartialBookedTicket || (t.status !== 'used' && t.paymentStatus === 'Pending')
        : statusFilter === 'used'
        ? t.status === 'used'
        : t.status === 'revoked' && t.paymentStatus !== 'Pending');
    const matchType = sectionTypeFilter === 'all' || t.packageType === sectionTypeFilter;
    const matchSection =
      packageSectionFilter === 'all' || getSectionKey(t) === packageSectionFilter;
    const resolvedTier: TicketTier = t.ticketTier ?? 'Regular';
    const matchTier = tierFilter === 'all' || resolvedTier === tierFilter;
    const q = ticketQuery.trim().toLowerCase();
    const matchQuery =
      !q ||
      t.ticketCode.toLowerCase().includes(q) ||
      t.holderName.toLowerCase().includes(q) ||
      (t.secondaryHolderName ?? '').toLowerCase().includes(q) ||
      t.packageTitle.toLowerCase().includes(q) ||
      (t.bookingReference ?? '').toLowerCase().includes(q) ||
      (t.holderEmail ?? '').toLowerCase().includes(q);
    return matchStatus && matchType && matchSection && matchTier && matchQuery;
  });

  const groupedFilteredSections = (() => {
    const map = new Map<
      string,
      {
        key: string;
        packageTitle: string;
        packageType: PackageType;
        tickets: SafariTicket[];
        approved: number;
        used: number;
        guests: number;
      }
    >();
    for (const t of filteredTickets) {
      const key = getSectionKey(t);
      let group = map.get(key);
      if (!group) {
        group = {
          key,
          packageTitle: t.packageTitle,
          packageType: t.packageType,
          tickets: [],
          approved: 0,
          used: 0,
          guests: 0,
        };
        map.set(key, group);
      }
      group.tickets.push(t);
      group.guests += Math.max(1, t.guestsCount || 1);
      if (t.status === 'used') group.used += 1;
      else if (t.status === 'approved' && t.paymentStatus === 'Paid') group.approved += 1;
    }
    return Array.from(map.values());
  })();

  const approvedCount = tickets.filter((t) => t.status === 'approved' && t.paymentStatus === 'Paid').length;
  const usedCount = tickets.filter((t) => t.status === 'used').length;

  const samplePreviewTicket: TicketPreviewData = tickets[0]
    ? {
        ticketCode: tickets[0].ticketCode,
        qrToken: tickets[0].qrToken,
        packageTitle: tickets[0].packageTitle,
        packageType: tickets[0].packageType,
        country: tickets[0].country,
        departureDate: tickets[0].departureDate,
        holderName: tickets[0].holderName,
        secondaryHolderName: tickets[0].secondaryHolderName,
        guestsCount: tickets[0].guestsCount,
        guestsList: tickets[0].guestsList,
        batchIndex: tickets[0].batchIndex,
        batchTotal: tickets[0].batchTotal,
        paymentStatus: tickets[0].paymentStatus,
        paymentCurrency: tickets[0].paymentCurrency,
        totalAmount: tickets[0].totalAmount,
        amountPaid: tickets[0].amountPaid,
        balanceAmount: tickets[0].balanceAmount,
        ticketTier: tickets[0].ticketTier ?? 'Regular',
        status: tickets[0].status,
        usedAt: tickets[0].usedAt,
      }
    : {
        ticketCode: 'SIK-4K9P-7M2X',
        qrToken: 'SIK1.SAMPLE-PREVIEW-TOKEN',
        packageTitle: packages[0]?.title || 'Bwindi Gorilla & Lake Bunyonyi Safari',
        packageType: packages[0]?.packageType || 'adventure',
        country: packages[0]?.country || 'Uganda',
        departureDate,
        holderName: holderName.trim() || 'Amina Namukasa',
        secondaryHolderName: twoHoldersEnabled
          ? secondaryHolderName.trim() || 'David Ssempijja'
          : undefined,
        guestsCount: guestsCount || 2,
        guestsList:
          guestsCount >= 2
            ? guestRoster.slice(0, Math.min(guestsCount, 50)).map((entry, idx) => ({
                name:
                  entry.name.trim() ||
                  (idx === 0 ? holderName.trim() || 'Amina Namukasa' : `Guest ${idx + 1}`),
                paymentStatus: entry.paymentStatus,
              }))
            : undefined,
        paymentStatus: 'Paid',
        ticketTier,
        status: 'approved',
      };

  const handleLogoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingLogo(true);
    setDesignError('');
    setDesignSavedMsg('');
    try {
      const pngDataUrl = await compressLogoFileToPngDataUrl(file);
      setDraftDesign((prev) => ({
        ...prev,
        logoUrl: pngDataUrl,
        showLogo: true,
      }));
    } catch (err) {
      setDesignError(err instanceof Error ? err.message : 'Could not process logo image.');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleBannerUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingBanner(true);
    setDesignError('');
    setDesignSavedMsg('');
    try {
      const bannerUrl = await compressBannerFileToDataUrl(file);
      setDraftDesign((prev) => ({
        ...prev,
        bannerImageUrl: bannerUrl,
      }));
    } catch (err) {
      setDesignError(err instanceof Error ? err.message : 'Could not process artwork image.');
    } finally {
      setUploadingBanner(false);
    }
  };

  const handleSaveDesign = async () => {
    if (savingDesign || !onSaveTicketDesign) return;
    setSavingDesign(true);
    setDesignError('');
    setDesignSavedMsg('');
    try {
      await onSaveTicketDesign(draftDesign);
      setDesignSavedMsg('Active ticket design & logo saved for all client passes and PNG downloads.');
    } catch (err) {
      setDesignError(err instanceof Error ? err.message : 'Could not save ticket design.');
    } finally {
      setSavingDesign(false);
    }
  };

  const handleSaveToDesignsLibrary = async (asNew = false) => {
    if (savingLibraryDesign || !onSaveSavedDesign) return;
    const cleanName = newDesignName.trim();
    if (!cleanName) {
      setDesignError('Enter a name for this design (e.g. VIP Gorilla Pass) before adding it.');
      return;
    }
    setSavingLibraryDesign(true);
    setDesignError('');
    setDesignSavedMsg('');
    try {
      const saved = await onSaveSavedDesign({
        id: asNew ? undefined : editingSavedDesignId ?? undefined,
        name: cleanName,
        design: draftDesign,
      });
      setEditingSavedDesignId(saved.id);
      setDesignSavedMsg(`Saved "${saved.name}" to your Ticket Designs library.`);
    } catch (err) {
      setDesignError(err instanceof Error ? err.message : 'Could not save custom ticket design.');
    } finally {
      setSavingLibraryDesign(false);
    }
  };

  const resolveTicketDesign = (ticket: SafariTicket): TicketDesignConfig => {
    if (ticket.designId) {
      const match = savedTicketDesigns.find((d) => d.id === ticket.designId);
      if (match) return match.design;
    }
    return ticketDesign;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="owner-tickets-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-[#141A13]/60 backdrop-blur-xs overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[94vh] flex flex-col bg-white border border-[#DCE3D9] rounded-2xl shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="shrink-0 px-5 sm:px-6 py-4 border-b border-[#EDF1EB] bg-[#F8FAF7] flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="owner-tickets-modal-title"
              className="font-display text-lg sm:text-xl font-bold text-[#181D17]"
            >
              Tickets, QR Passes &amp; Mobile Scanners
            </h2>
            <p className="text-xs text-[#5A6657] mt-0.5 tabular-nums">
              {tickets.length} issued · {approvedCount} approved · {usedCount} used ·{' '}
              {scannerDevices.filter((d) => d.active).length} active mobile scanners
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenScanner}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <ScanLine className="w-4 h-4" aria-hidden="true" />
              <span>Open QR Scanner</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close tickets console"
              className="p-2 min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl text-[#5A6657] hover:text-[#181D17] hover:bg-[#EDF1EB] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="shrink-0 px-5 sm:px-6 pt-3 pb-2 border-b border-[#EDF1EB] bg-[#F8FAF7]">
          <div
            role="tablist"
            aria-label="Ticket management views"
            className="flex flex-wrap items-center gap-1.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'generate'}
              onClick={() => setActiveTab('generate')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'generate'
                  ? 'bg-[#2B302A] text-white shadow-xs'
                  : 'text-[#4C5849] hover:bg-[#EDF1EB]'
              }`}
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Generate Tickets</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'issued'}
              onClick={() => setActiveTab('issued')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'issued'
                  ? 'bg-[#2B302A] text-white shadow-xs'
                  : 'text-[#4C5849] hover:bg-[#EDF1EB]'
              }`}
            >
              <Ticket className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="tabular-nums">Issued Tickets ({tickets.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'devices'}
              onClick={() => setActiveTab('devices')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'devices'
                  ? 'bg-[#2B302A] text-white shadow-xs'
                  : 'text-[#4C5849] hover:bg-[#EDF1EB]'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="tabular-nums">Mobile Scanners ({scannerDevices.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'design'}
              onClick={() => setActiveTab('design')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'design'
                  ? 'bg-[#2B302A] text-white shadow-xs'
                  : 'text-[#4C5849] hover:bg-[#EDF1EB]'
              }`}
            >
              <Palette className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ticket Design &amp; Logo</span>
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6">
          {activeTab === 'generate' && (
            <div className="space-y-6">
              <form onSubmit={handleGenerateSubmit} className="space-y-4">
                {genError && (
                  <div className="p-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-xs font-medium text-[#991B1B]">
                    {genError}
                  </div>
                )}

                {/* Prefill from Booking */}
                {bookings.length > 0 && (
                  <div className="rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] p-3.5 space-y-2">
                    <label
                      htmlFor="ticket-booking-prefill"
                      className="block text-xs font-semibold text-[#2B302A]"
                    >
                      Quick-Fill from Client Booking (optional)
                    </label>
                    <select
                      id="ticket-booking-prefill"
                      value={selectedBookingId}
                      onChange={(e) => {
                        const bk = bookings.find((b) => b.id === e.target.value);
                        if (bk) {
                          applyBookingPrefill(bk);
                        } else {
                          setSelectedBookingId('');
                        }
                      }}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs text-[#181D17]"
                    >
                      <option value="">-- Select a confirmed or pending booking --</option>
                      {bookings.map((bk) => (
                        <option key={bk.id} value={bk.id}>
                          {bk.reference} · {bk.travelerName} · {bk.packageTitle} ({bk.departureDate}) [{bk.status}]
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Package & Trip Selection */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div ref={placePickerRef} className="relative">
                    <label
                      htmlFor="ticket-package"
                      className="block text-xs font-semibold text-[#2B302A] mb-1"
                    >
                      Trip or Adventure Place
                    </label>
                    <button
                      id="ticket-package"
                      type="button"
                      aria-haspopup="listbox"
                      aria-expanded={placePickerOpen}
                      onClick={() => setPlacePickerOpen((prev) => !prev)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] hover:bg-white text-left text-sm text-[#181D17] flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <span className="truncate flex items-center gap-2 min-w-0">
                        <MapPin className="w-3.5 h-3.5 text-[#2E502B] shrink-0" aria-hidden="true" />
                        <span className="truncate">
                          {selectedPackage
                            ? `${selectedPackage.packageType === 'trip' ? 'Beach Trip' : 'Adventure'} · ${selectedPackage.title} (${selectedPackage.country})`
                            : customTitle.trim()
                            ? `Custom · ${customTitle.trim()}`
                            : 'Custom Trip / Adventure'}
                        </span>
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#5A6657] shrink-0 transition-transform ${
                          placePickerOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    {placePickerOpen && (
                      <div className="absolute left-0 right-0 top-full mt-1.5 z-30 rounded-xl border border-[#DCE3D9] bg-white shadow-xl overflow-hidden">
                        <div className="p-2 border-b border-[#EDF1EB] bg-[#F8FAF7]">
                          <div className="relative">
                            <Search
                              className="w-3.5 h-3.5 text-[#6B7768] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                              aria-hidden="true"
                            />
                            <input
                              type="search"
                              value={placeSearch}
                              onChange={(e) => setPlaceSearch(e.target.value)}
                              placeholder="Search places, parks, beaches, or countries..."
                              aria-label="Search trip or adventure places"
                              autoFocus
                              className="w-full min-h-[38px] pl-8 pr-3 rounded-lg border border-[#DCE3D9] bg-white text-xs text-[#181D17]"
                            />
                          </div>
                        </div>

                        <div
                          role="listbox"
                          aria-label="Matching places"
                          className="max-h-60 overflow-y-auto divide-y divide-[#EDF1EB]"
                        >
                          {filteredPlaces.length === 0 ? (
                            <p className="px-3.5 py-4 text-xs text-[#5A6657] text-center">
                              No saved place matches &ldquo;{placeSearch}&rdquo;.
                            </p>
                          ) : (
                            filteredPlaces.map((pkg) => {
                              const isSelected = selectedPackageId === pkg.id;
                              return (
                                <button
                                  key={pkg.id}
                                  type="button"
                                  role="option"
                                  aria-selected={isSelected}
                                  onClick={() => {
                                    setSelectedPackageId(pkg.id);
                                    setPlacePickerOpen(false);
                                    setPlaceSearch('');
                                  }}
                                  className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                                    isSelected
                                      ? 'bg-[#EDF6EB] text-[#14532D]'
                                      : 'hover:bg-[#F8FAF7] text-[#181D17]'
                                  }`}
                                >
                                  <div className="min-w-0">
                                    <p className="font-semibold truncate">{pkg.title}</p>
                                    <p className="text-[11px] text-[#5A6657] truncate">
                                      {pkg.packageType === 'trip' ? 'Beach Trip' : 'Adventure'} ·{' '}
                                      {pkg.region}, {pkg.country}
                                    </p>
                                  </div>
                                  {isSelected && (
                                    <Check className="w-3.5 h-3.5 text-[#2E502B] shrink-0" aria-hidden="true" />
                                  )}
                                </button>
                              );
                            })
                          )}

                          <button
                            type="button"
                            role="option"
                            aria-selected={selectedPackageId === 'custom'}
                            onClick={() => {
                              setSelectedPackageId('custom');
                              if (placeSearch.trim()) {
                                setCustomTitle(placeSearch.trim());
                              }
                              setPlacePickerOpen(false);
                              setPlaceSearch('');
                            }}
                            className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 text-xs font-semibold transition-colors cursor-pointer ${
                              selectedPackageId === 'custom'
                                ? 'bg-[#EDF6EB] text-[#14532D]'
                                : 'text-[#2E502B] hover:bg-[#F8FAF7]'
                            }`}
                          >
                            <span className="inline-flex items-center gap-1.5 truncate">
                              <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span className="truncate">
                                {placeSearch.trim()
                                  ? `Use custom place: "${placeSearch.trim()}"`
                                  : 'Custom Trip / Adventure'}
                              </span>
                            </span>
                            {selectedPackageId === 'custom' && (
                              <Check className="w-3.5 h-3.5 text-[#2E502B] shrink-0" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="ticket-departure-date"
                      className="block text-xs font-semibold text-[#2B302A] mb-1"
                    >
                      Departure / Trip Date
                    </label>
                    <input
                      id="ticket-departure-date"
                      type="date"
                      value={departureDate}
                      onChange={(e) => setDepartureDate(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-sm text-[#181D17] focus:bg-white"
                    />
                  </div>
                </div>

                {selectedPackageId === 'custom' && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7]">
                    <div className="sm:col-span-1">
                      <label
                        htmlFor="ticket-custom-type"
                        className="block text-xs font-semibold text-[#2B302A] mb-1"
                      >
                        Experience Type
                      </label>
                      <select
                        id="ticket-custom-type"
                        value={customType}
                        onChange={(e) =>
                          setCustomType(e.target.value === 'trip' ? 'trip' : 'adventure')
                        }
                        className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs text-[#181D17]"
                      >
                        <option value="adventure">Safari Adventure</option>
                        <option value="trip">Uganda Beach Trip</option>
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor="ticket-custom-title"
                        className="block text-xs font-semibold text-[#2B302A] mb-1"
                      >
                        Custom Trip Name
                      </label>
                      <input
                        id="ticket-custom-title"
                        type="text"
                        value={customTitle}
                        onChange={(e) => setCustomTitle(e.target.value)}
                        placeholder="e.g. Ssese Sunset Cruise"
                        className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs text-[#181D17]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="ticket-custom-country"
                        className="block text-xs font-semibold text-[#2B302A] mb-1"
                      >
                        Country / Location
                      </label>
                      <input
                        id="ticket-custom-country"
                        type="text"
                        value={customCountry}
                        onChange={(e) => setCustomCountry(e.target.value)}
                        placeholder="Uganda"
                        className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs text-[#181D17]"
                      />
                    </div>
                  </div>
                )}

                {/* Client Details */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label
                        htmlFor="ticket-holder-name"
                        className="block text-xs font-semibold text-[#2B302A]"
                      >
                        {twoHoldersEnabled ? '1st Ticket Holder Name' : 'Client / Ticket Holder Name'}
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setTwoHoldersEnabled((prev) => {
                            if (prev) setSecondaryHolderName('');
                            return !prev;
                          });
                        }}
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border transition-colors cursor-pointer ${
                          twoHoldersEnabled
                            ? 'border-[#2E502B] bg-[#EDF6EB] text-[#14532D]'
                            : 'border-[#DCE3D9] bg-[#F8FAF7] text-[#2E502B] hover:bg-[#EDF1EB]'
                        }`}
                      >
                        {twoHoldersEnabled ? '2 Holders ✓' : '+ 2nd Holder'}
                      </button>
                    </div>
                    <input
                      id="ticket-holder-name"
                      type="text"
                      value={holderName}
                      onChange={(e) => setHolderName(e.target.value)}
                      placeholder="e.g. Sarah Nambi"
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-sm text-[#181D17] focus:bg-white"
                    />
                    {twoHoldersEnabled && (
                      <div className="mt-2">
                        <label
                          htmlFor="ticket-holder-2-name"
                          className="block text-[11px] font-semibold text-[#2B302A] mb-1"
                        >
                          2nd Ticket Holder Name
                        </label>
                        <input
                          id="ticket-holder-2-name"
                          type="text"
                          value={secondaryHolderName}
                          onChange={(e) => setSecondaryHolderName(e.target.value)}
                          placeholder="e.g. David Ssempijja"
                          className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#B8D8B0] bg-[#EDF6EB]/55 text-sm text-[#181D17] focus:bg-white"
                        />
                      </div>
                    )}
                  </div>
                  <div>
                    <label
                      htmlFor="ticket-holder-whatsapp"
                      className="block text-xs font-semibold text-[#2B302A] mb-1"
                    >
                      Client WhatsApp / Phone
                    </label>
                    <input
                      id="ticket-holder-whatsapp"
                      type="tel"
                      value={holderWhatsapp}
                      onChange={(e) => setHolderWhatsapp(e.target.value)}
                      placeholder="+256 7XX XXX XXX"
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-sm text-[#181D17] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ticket-holder-email"
                      className="block text-xs font-semibold text-[#2B302A] mb-1"
                    >
                      Client Email (optional)
                    </label>
                    <input
                      id="ticket-holder-email"
                      type="email"
                      value={holderEmail}
                      onChange={(e) => setHolderEmail(e.target.value)}
                      placeholder="client@example.com"
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-sm text-[#181D17] focus:bg-white"
                    />
                  </div>
                </div>

                {/* Quantity & Guests */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="ticket-quantity"
                      className="block text-xs font-semibold text-[#2B302A] mb-1"
                    >
                      Number of Tickets
                    </label>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <input
                        id="ticket-quantity"
                        type="number"
                        min={1}
                        value={quantity}
                        onChange={(e) => {
                          const parsed = Math.floor(Number(e.target.value));
                          setQuantity(Number.isFinite(parsed) && parsed >= 1 ? parsed : 1);
                        }}
                        className="w-24 min-h-[44px] px-3 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] font-mono text-sm font-bold text-[#181D17] tabular-nums focus:bg-white"
                      />
                      {[1, 5, 10, 25, 50, 100].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setQuantity(preset)}
                          className={`min-h-[40px] px-2.5 rounded-xl border text-xs font-semibold tabular-nums cursor-pointer ${
                            quantity === preset
                              ? 'bg-[#2B302A] border-[#2B302A] text-white'
                              : 'border-[#DCE3D9] bg-[#F8FAF7] text-[#4C5849] hover:bg-[#EDF1EB]'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="ticket-guests-count"
                      className="block text-xs font-semibold text-[#2B302A] mb-1"
                    >
                      Guests per Ticket
                    </label>
                    <input
                      id="ticket-guests-count"
                      type="number"
                      min={1}
                      max={500}
                      value={guestsCount}
                      onChange={(e) =>
                        setGuestsCount(Math.max(1, Math.min(500, Number(e.target.value) || 1)))
                      }
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] font-mono text-sm font-bold text-[#181D17] tabular-nums focus:bg-white"
                    />
                  </div>
                </div>

                {/* Payment Mode & Owner-Written Amounts (Paid Full vs Partially Paid / Booked) */}
                <div className="rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-semibold text-[#2B302A] block">
                        Payment Status &amp; Amount Paid
                      </span>
                      <span className="text-[11px] text-[#5A6657]">
                        Choose Fully Paid or Partially Paid and write the amounts below.
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <label htmlFor="ticket-payment-currency" className="text-[11px] font-semibold text-[#4C5849]">
                        Currency
                      </label>
                      <select
                        id="ticket-payment-currency"
                        value={paymentCurrency}
                        onChange={(e) => setPaymentCurrency(e.target.value as CurrencyCode)}
                        className="min-h-[36px] px-2.5 rounded-lg border border-[#DCE3D9] bg-white text-xs font-bold text-[#181D17]"
                      >
                        {CURRENCY_LIST.map((code) => (
                          <option key={code} value={code}>
                            {code}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Payment Mode Buttons */}
                  <div
                    role="radiogroup"
                    aria-label="Ticket payment mode"
                    className="grid grid-cols-1 sm:grid-cols-3 gap-2"
                  >
                    {(
                      [
                        {
                          value: 'Paid' as const,
                          title: 'Fully Paid',
                          subtitle: 'Shows "Paid Full" · Approves on scan',
                        },
                        {
                          value: 'Partial' as const,
                          title: 'Partially Paid',
                          subtitle: 'Shows "Booked" · Shows balance on scan',
                        },
                        {
                          value: 'Pending' as const,
                          title: 'Unpaid / Hold',
                          subtitle: 'Shows "Booked" · Payment pending',
                        },
                      ] as const
                    ).map((opt) => {
                      const active = paymentStatus === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => handlePaymentModeSwitch(opt.value)}
                          className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                            active
                              ? opt.value === 'Paid'
                                ? 'bg-[#EDF6EB] border-[#2E502B] text-[#14532D]'
                                : opt.value === 'Partial'
                                ? 'bg-[#FEF3C7] border-[#D97706] text-[#78350F]'
                                : 'bg-[#FEF2F2] border-[#DC2626] text-[#991B1B]'
                              : 'bg-white border-[#DCE3D9] text-[#181D17] hover:bg-[#EDF1EB]/60'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold">{opt.title}</span>
                            {active && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                          </div>
                          <span className="block text-[10px] opacity-80 mt-0.5">{opt.subtitle}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Editable Numeric Amount Boxes */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label
                        htmlFor="ticket-total-amount"
                        className="block text-[11px] font-semibold text-[#2B302A] mb-1"
                      >
                        Total Ticket Amount ({paymentCurrency})
                      </label>
                      <input
                        id="ticket-total-amount"
                        type="number"
                        min={0}
                        step="any"
                        inputMode="decimal"
                        value={totalAmountInput}
                        onChange={(e) => {
                          const val = e.target.value;
                          setTotalAmountInput(val);
                          const total = parseMoneyInput(val);
                          const paid = parseMoneyInput(amountPaidInput);
                          if (paymentStatus === 'Paid') {
                            if (val === '' || amountPaidInput === totalAmountInput) {
                              setAmountPaidInput(val);
                            }
                            setBalanceAmountInput('0');
                          } else if (paymentStatus === 'Partial') {
                            if (total !== undefined && paid !== undefined) {
                              setBalanceAmountInput(
                                String(Math.max(0, Math.round((total - paid) * 100) / 100))
                              );
                            } else if (total !== undefined && paid === undefined) {
                              const bal = parseMoneyInput(balanceAmountInput);
                              if (bal !== undefined) {
                                setAmountPaidInput(
                                  String(Math.max(0, Math.round((total - bal) * 100) / 100))
                                );
                              }
                            }
                          } else {
                            setBalanceAmountInput(val);
                          }
                        }}
                        placeholder={paymentCurrency === 'UGX' ? 'e.g. 250000' : 'e.g. 250'}
                        className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE3D9] bg-white font-mono text-sm font-bold text-[#181D17] tabular-nums"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="ticket-amount-paid"
                        className="block text-[11px] font-semibold text-[#2B302A] mb-1"
                      >
                        Amount Paid ({paymentCurrency})
                      </label>
                      <input
                        id="ticket-amount-paid"
                        type="number"
                        min={0}
                        step="any"
                        inputMode="decimal"
                        value={amountPaidInput}
                        onChange={(e) => {
                          const val = e.target.value;
                          setAmountPaidInput(val);
                          const paid = parseMoneyInput(val);
                          const total = parseMoneyInput(totalAmountInput);
                          if (paymentStatus === 'Paid') {
                            if (!totalAmountInput.trim() || totalAmountInput === amountPaidInput) {
                              setTotalAmountInput(val);
                            }
                            setBalanceAmountInput('0');
                          } else if (paymentStatus === 'Partial') {
                            if (total !== undefined && paid !== undefined) {
                              setBalanceAmountInput(
                                String(Math.max(0, Math.round((total - paid) * 100) / 100))
                              );
                            } else if (total === undefined && paid !== undefined) {
                              const bal = parseMoneyInput(balanceAmountInput);
                              if (bal !== undefined) {
                                setTotalAmountInput(
                                  String(Math.round((paid + bal) * 100) / 100)
                                );
                              }
                            }
                          } else if (total !== undefined && paid !== undefined) {
                            setBalanceAmountInput(
                              String(Math.max(0, Math.round((total - paid) * 100) / 100))
                            );
                          }
                        }}
                        placeholder={
                          paymentStatus === 'Partial'
                            ? 'Write amount paid...'
                            : paymentCurrency === 'UGX'
                            ? 'e.g. 250000'
                            : 'e.g. 250'
                        }
                        className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE3D9] bg-white font-mono text-sm font-bold text-[#14532D] tabular-nums"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="ticket-balance-amount"
                        className="block text-[11px] font-semibold text-[#2B302A] mb-1"
                      >
                        Balance Remaining ({paymentCurrency})
                      </label>
                      <input
                        id="ticket-balance-amount"
                        type="number"
                        min={0}
                        step="any"
                        inputMode="decimal"
                        disabled={paymentStatus === 'Paid'}
                        value={paymentStatus === 'Paid' ? '0' : balanceAmountInput}
                        onChange={(e) => {
                          const val = e.target.value;
                          setBalanceAmountInput(val);
                          const bal = parseMoneyInput(val);
                          const paid = parseMoneyInput(amountPaidInput);
                          if (bal !== undefined && paid !== undefined) {
                            setTotalAmountInput(String(Math.round((paid + bal) * 100) / 100));
                          }
                        }}
                        placeholder={paymentStatus === 'Paid' ? '0' : 'Auto or type balance'}
                        className={`w-full min-h-[42px] px-3 rounded-xl border font-mono text-sm font-bold tabular-nums ${
                          paymentStatus === 'Paid'
                            ? 'border-[#B8D8B0] bg-[#EDF6EB] text-[#14532D]'
                            : 'border-[#FDE68A] bg-white text-[#B45309]'
                        }`}
                      />
                    </div>
                  </div>

                  {/* Live Ticket Label Preview */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                    <span className="text-[#4C5849]">
                      Generated ticket badge:{' '}
                      <strong
                        className={
                          paymentStatus === 'Paid'
                            ? 'text-[#14532D]'
                            : paymentStatus === 'Partial'
                            ? 'text-[#92400E]'
                            : 'text-[#991B1B]'
                        }
                      >
                        {paymentStatus === 'Paid'
                          ? 'Paid Full'
                          : paymentStatus === 'Partial'
                          ? 'Booked (Partially Paid)'
                          : 'Booked (Unpaid)'}
                      </strong>
                    </span>
                    {paymentStatus === 'Partial' && parsedBalanceAmount !== undefined && (
                      <span className="font-mono font-bold text-[#B45309] tabular-nums">
                        Scanner Balance Due: {formatTicketMoney(parsedBalanceAmount, paymentCurrency)}
                      </span>
                    )}
                    {paymentStatus === 'Paid' && parsedAmountPaid !== undefined && (
                      <span className="font-mono font-bold text-[#14532D] tabular-nums">
                        Paid Full: {formatTicketMoney(parsedAmountPaid, paymentCurrency)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Per-Guest Names & Payment Status when 2 or more guests are selected */}
                {guestsCount >= 2 && (
                  <div className="rounded-xl border border-[#B8D8B0] bg-[#EDF6EB]/55 p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-bold text-[#14532D] block">
                          Guests Names &amp; Payment Status ({guestsCount} guests)
                        </span>
                        <span className="text-[11px] text-[#4C5849] tabular-nums">
                          {guestRoster.filter((g) => g.paymentStatus === 'Paid').length} Paid ·{' '}
                          {guestRoster.filter((g) => g.paymentStatus === 'Pending').length} Pending
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setGuestRoster((prev) =>
                              prev.map((g) => ({ ...g, paymentStatus: 'Paid' }))
                            )
                          }
                          className="px-2.5 py-1 rounded-lg border border-[#B8D8B0] bg-white hover:bg-[#EDF6EB] text-[11px] font-semibold text-[#14532D] cursor-pointer"
                        >
                          All Paid
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setGuestRoster((prev) =>
                              prev.map((g) => ({ ...g, paymentStatus: 'Pending' }))
                            )
                          }
                          className="px-2.5 py-1 rounded-lg border border-[#FDE68A] bg-white hover:bg-[#FEF3C7] text-[11px] font-semibold text-[#92400E] cursor-pointer"
                        >
                          All Pending
                        </button>
                      </div>
                    </div>

                    {guestsCount > 50 && (
                      <p className="text-[11px] text-[#5A6657]">
                        Showing name and payment inputs for guests 1–50.
                      </p>
                    )}

                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                      {Array.from({ length: Math.min(guestsCount, 50) }, (_, idx) => {
                        const fallbackGuestStatus: 'Paid' | 'Pending' =
                          paymentStatus === 'Paid' ? 'Paid' : 'Pending';
                        const row = guestRoster[idx] ?? { name: '', paymentStatus: fallbackGuestStatus };
                        return (
                          <div
                            key={idx}
                            className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-lg border border-[#DCE3D9] bg-white p-2"
                          >
                            <span className="text-[11px] font-mono font-bold text-[#2E502B] w-16 shrink-0 tabular-nums">
                              Guest {idx + 1}
                            </span>
                            <input
                              type="text"
                              value={row.name}
                              onChange={(e) => {
                                const value = e.target.value;
                                setGuestRoster((prev) => {
                                  const next = [...prev];
                                  next[idx] = {
                                    name: value,
                                    paymentStatus: next[idx]?.paymentStatus ?? fallbackGuestStatus,
                                  };
                                  return next;
                                });
                              }}
                              placeholder={
                                idx === 0 && holderName.trim()
                                  ? holderName.trim()
                                  : `Guest ${idx + 1} full name`
                              }
                              aria-label={`Guest ${idx + 1} full name`}
                              className="flex-1 min-h-[38px] px-3 rounded-lg border border-[#DCE3D9] bg-[#F8FAF7] text-xs text-[#181D17] focus:bg-white"
                            />
                            <select
                              value={row.paymentStatus}
                              onChange={(e) => {
                                const nextStatus: 'Paid' | 'Pending' =
                                  e.target.value === 'Pending' ? 'Pending' : 'Paid';
                                setGuestRoster((prev) => {
                                  const next = [...prev];
                                  next[idx] = {
                                    name: next[idx]?.name ?? '',
                                    paymentStatus: nextStatus,
                                  };
                                  return next;
                                });
                              }}
                              aria-label={`Guest ${idx + 1} payment status`}
                              className={`sm:w-32 min-h-[38px] px-2.5 rounded-lg border text-xs font-semibold ${
                                row.paymentStatus === 'Paid'
                                  ? 'border-[#B8D8B0] bg-[#EDF6EB] text-[#14532D]'
                                  : 'border-[#FDE68A] bg-[#FEF3C7] text-[#92400E]'
                              }`}
                            >
                              <option value="Paid">Paid</option>
                              <option value="Pending">Pending</option>
                            </select>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Ticket Type Selector: VIP, Group, Early Bird, Regular */}
                <div className="rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#2B302A]">
                      Ticket Type
                    </span>
                    <span className="text-[11px] text-[#5A6657]">
                      Printed on the pass &amp; visible at scanner check-in
                    </span>
                  </div>
                  <div
                    role="radiogroup"
                    aria-label="Ticket type"
                    className="grid grid-cols-2 sm:grid-cols-4 gap-2"
                  >
                    {TICKET_TIERS.map((tier) => {
                      const active = ticketTier === tier;
                      return (
                        <button
                          key={tier}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setTicketTier(tier)}
                          className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer flex items-center justify-between gap-1.5 ${
                            active
                              ? 'bg-[#2E502B] border-[#2E502B] text-white shadow-xs'
                              : 'bg-white border-[#DCE3D9] text-[#181D17] hover:bg-[#EDF1EB]'
                          }`}
                        >
                          <span>{tier}</span>
                          {active && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {savedTicketDesigns.length > 0 && (
                  <div className="rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div>
                      <label
                        htmlFor="ticket-design-select"
                        className="block text-xs font-semibold text-[#2B302A]"
                      >
                        Ticket Design Style
                      </label>
                      <p className="text-[11px] text-[#5A6657]">
                        Choose your active design or any custom template you created.
                      </p>
                    </div>
                    <select
                      id="ticket-design-select"
                      value={selectedDesignId}
                      onChange={(e) => setSelectedDesignId(e.target.value)}
                      className="sm:w-64 min-h-[42px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs font-semibold text-[#181D17]"
                    >
                      <option value="">Active Default Design</option>
                      {savedTicketDesigns.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {quantity > 1 && (
                  <div className="rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#181D17]">
                        Batch Ticket Names ({quantity} unique QR passes)
                      </span>
                      <button
                        type="button"
                        onClick={() => setUseIndividualNames((prev) => !prev)}
                        className="text-xs font-semibold text-[#2E502B] hover:underline cursor-pointer"
                      >
                        {useIndividualNames
                          ? 'Auto-number passes instead'
                          : 'Enter individual guest names'}
                      </button>
                    </div>

                    {useIndividualNames && (
                      <div className="space-y-2">
                        {quantity > 50 && (
                          <p className="text-[11px] text-[#5A6657]">
                            Showing custom name inputs for passes 1–50; passes 51–{quantity} will auto-number cleanly.
                          </p>
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                          {Array.from({ length: Math.min(quantity, 50) }, (_, i) => (
                            <input
                              key={i}
                              type="text"
                              value={guestNames[i] ?? ''}
                              onChange={(e) => {
                                const next = [...guestNames];
                                next[i] = e.target.value;
                                setGuestNames(next);
                              }}
                              placeholder={`Guest ${i + 1} full name (optional)`}
                              className="min-h-[38px] px-3 rounded-lg border border-[#DCE3D9] bg-white text-xs text-[#181D17]"
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Optional gate note (e.g. Boat dock B, vegetarian meal)..."
                    aria-label="Optional gate note"
                    className="flex-1 min-w-[220px] min-h-[44px] px-3.5 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-xs text-[#181D17] focus:bg-white"
                  />
                  <button
                    type="submit"
                    disabled={generating}
                    className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 rounded-xl bg-[#2B302A] hover:bg-[#1E221D] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <QrCode className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {generating
                        ? 'Generating QR Tickets...'
                        : `Generate ${quantity} ${quantity === 1 ? 'Ticket & QR' : 'Tickets & QRs'}`}
                    </span>
                  </button>
                </div>
              </form>

              {/* Newly Generated Tickets Batch Showcase */}
              {lastBatchTickets.length > 0 && (
                <div className="border-t border-[#DCE3D9] pt-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-base font-bold text-[#14532D]">
                        {lastBatchTickets.length === 1
                          ? 'Ticket & QR Code Ready to Share'
                          : `${lastBatchTickets.length} Tickets & QR Codes Ready to Share`}
                      </h3>
                      <p className="text-xs text-[#4C5849]">
                        Share directly with your client via WhatsApp, link, or downloadable PNG pass.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleShareBatchWhatsApp(lastBatchTickets)}
                        className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-xs font-semibold cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {lastBatchTickets.length > 1
                            ? 'Share All via WhatsApp'
                            : 'Share via WhatsApp'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void copyWithBadge(
                            'batch-links',
                            lastBatchTickets
                              .map((t) => `${t.ticketCode} (${t.holderName}): ${buildTicketPassUrl(t.qrToken)}`)
                              .join('\n')
                          )
                        }
                        className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] hover:bg-[#EDF1EB] text-xs font-semibold text-[#181D17] cursor-pointer"
                      >
                        {copiedKey === 'batch-links' ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#2E502B]" aria-hidden="true" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 text-[#2E502B]" aria-hidden="true" />
                            <span>Copy {lastBatchTickets.length > 1 ? 'All Links' : 'Link'}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {(showAllBatchPasses ? lastBatchTickets : lastBatchTickets.slice(0, 24)).map((ticket) => (
                      <div
                        key={ticket.id}
                        className="rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] p-3.5 flex items-center gap-3.5"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            onPreviewTicketPass({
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
                            })
                          }
                          className="shrink-0 cursor-pointer"
                          aria-label={`Preview QR pass ${ticket.ticketCode}`}
                        >
                          <QrCodeImage
                            value={buildTicketPassUrl(ticket.qrToken)}
                            alt={`QR for ${ticket.ticketCode}`}
                            size={86}
                          />
                        </button>

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="font-mono text-xs font-bold text-[#2E502B] tabular-nums">
                              {ticket.ticketCode}
                            </p>
                            <span className="px-2 py-0.5 rounded-md border border-[#C7D8C2] bg-white text-[10px] font-bold text-[#14532D] uppercase tracking-wider">
                              {ticket.ticketTier ?? 'Regular'}
                            </span>
                            {(() => {
                              const bal = getComputedTicketBalance(ticket);
                              const curr: CurrencyCode = ticket.paymentCurrency ?? 'UGX';
                              if (ticket.paymentStatus === 'Paid' && bal <= 0) {
                                return (
                                  <span className="px-2 py-0.5 rounded-md border border-[#86EFAC] bg-[#EDF6EB] text-[10px] font-bold text-[#14532D] uppercase tracking-wider">
                                    Paid Full
                                  </span>
                                );
                              }
                              return (
                                <span className="px-2 py-0.5 rounded-md border border-[#FDE68A] bg-[#FEF3C7] text-[10px] font-bold text-[#92400E] uppercase tracking-wider tabular-nums">
                                  {bal > 0
                                    ? `Booked · Bal ${formatTicketMoney(bal, curr)}`
                                    : 'Booked'}
                                </span>
                              );
                            })()}
                          </div>
                          <p className="text-sm font-bold text-[#181D17] truncate">
                            {ticket.holderName}
                            {ticket.secondaryHolderName ? ` & ${ticket.secondaryHolderName}` : ''}
                          </p>
                          <p className="text-[11px] text-[#5A6657] truncate">
                            {ticket.packageTitle} · {ticket.departureDate}
                          </p>
                          {(typeof ticket.amountPaid === 'number' || typeof ticket.totalAmount === 'number') && (
                            <p className="text-[11px] font-mono text-[#4C5849] tabular-nums">
                              Paid: {formatTicketMoney(ticket.amountPaid ?? 0, ticket.paymentCurrency ?? 'UGX')}
                              {typeof ticket.totalAmount === 'number'
                                ? ` · Total: ${formatTicketMoney(ticket.totalAmount, ticket.paymentCurrency ?? 'UGX')}`
                                : ''}
                            </p>
                          )}
                          <div className="pt-1 flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                void downloadTicketPassPng(ticket, resolveTicketDesign(ticket))
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#DCE3D9] hover:bg-[#EDF1EB] text-[11px] font-semibold text-[#181D17] cursor-pointer"
                            >
                              <Download className="w-3 h-3" aria-hidden="true" />
                              <span>PNG</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleNativeShareTicket(ticket)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#DCE3D9] hover:bg-[#EDF1EB] text-[11px] font-semibold text-[#181D17] cursor-pointer"
                            >
                              <Share2 className="w-3 h-3" aria-hidden="true" />
                              <span>{copiedKey === `link-${ticket.id}` ? 'Copied' : 'Share'}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {lastBatchTickets.length > 24 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] px-4 py-2.5 text-xs">
                      <span className="text-[#4C5849] tabular-nums">
                        {showAllBatchPasses
                          ? `Showing all ${lastBatchTickets.length} generated passes.`
                          : `Showing 24 of ${lastBatchTickets.length} passes below (all ${lastBatchTickets.length} are saved in Issued Tickets).`}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowAllBatchPasses((prev) => !prev)}
                        className="font-semibold text-[#2E502B] hover:underline cursor-pointer"
                      >
                        {showAllBatchPasses
                          ? 'Show fewer'
                          : `Show all ${lastBatchTickets.length} passes`}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === 'issued' && (
            <div className="space-y-4">
              {/* Section-Level Experience Tabs & Tier Filter */}
              <div className="rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div
                    role="tablist"
                    aria-label="Filter tickets by section type"
                    className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#EDF1EB]"
                  >
                    {(
                      [
                        { key: 'all', label: `All Sections (${tickets.length})` },
                        { key: 'adventure', label: `Adventures (${adventureTicketsCount})` },
                        { key: 'trip', label: `Beach Trips (${tripTicketsCount})` },
                      ] as const
                    ).map((sec) => (
                      <button
                        key={sec.key}
                        type="button"
                        role="tab"
                        aria-selected={sectionTypeFilter === sec.key}
                        onClick={() => {
                          setSectionTypeFilter(sec.key);
                          setPackageSectionFilter('all');
                        }}
                        className={`px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                          sectionTypeFilter === sec.key
                            ? 'bg-[#2B302A] text-white shadow-xs'
                            : 'text-[#525E4F] hover:text-[#181D17]'
                        }`}
                      >
                        {sec.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={tierFilter}
                      onChange={(e) => setTierFilter(e.target.value as 'all' | TicketTier)}
                      aria-label="Filter issued tickets by tier"
                      className="min-h-[36px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs font-semibold text-[#181D17] cursor-pointer"
                    >
                      <option value="all">All Ticket Types</option>
                      <option value="VIP">VIP Only</option>
                      <option value="Group">Group Only</option>
                      <option value="Early Bird">Early Bird Only</option>
                      <option value="Regular">Regular Only</option>
                    </select>

                    {(packageSectionFilter !== 'all' ||
                      sectionTypeFilter !== 'all' ||
                      tierFilter !== 'all' ||
                      statusFilter !== 'all' ||
                      ticketQuery) && (
                      <button
                        type="button"
                        onClick={() => {
                          setSectionTypeFilter('all');
                          setPackageSectionFilter('all');
                          setTierFilter('all');
                          setStatusFilter('all');
                          setTicketQuery('');
                        }}
                        className="min-h-[36px] px-3 rounded-xl border border-[#DCE3D9] bg-white hover:bg-[#EDF1EB] text-xs font-semibold text-[#2E502B] cursor-pointer"
                      >
                        Reset Filters
                      </button>
                    )}
                  </div>
                </div>

                {/* Per-Section Tracking & Counting Cards */}
                {sectionSummaries.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-[#5A6657]">
                      <span className="font-semibold text-[#2B302A]">
                        Per-Section Ticket Counters (click a section to filter)
                      </span>
                      <span className="tabular-nums">
                        {sectionSummaries.length}{' '}
                        {sectionSummaries.length === 1 ? 'section' : 'sections'}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {sectionSummaries.map((sec) => {
                        const isSelected = packageSectionFilter === sec.key;
                        return (
                          <button
                            key={sec.key}
                            type="button"
                            onClick={() =>
                              setPackageSectionFilter((prev) =>
                                prev === sec.key ? 'all' : sec.key
                              )
                            }
                            className={`text-left rounded-xl border p-2.5 transition-colors cursor-pointer ${
                              isSelected
                                ? 'border-[#2E502B] bg-[#EDF6EB] shadow-xs'
                                : 'border-[#DCE3D9] bg-white hover:bg-[#F8FAF7]'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <span
                                  className={`inline-block text-[10px] font-bold uppercase tracking-wider ${
                                    sec.packageType === 'trip'
                                      ? 'text-[#0E7490]'
                                      : 'text-[#2E502B]'
                                  }`}
                                >
                                  {sec.packageType === 'trip' ? 'Beach Trip' : 'Adventure'}
                                </span>
                                <p className="text-xs font-bold text-[#181D17] truncate">
                                  {sec.packageTitle}
                                </p>
                              </div>
                              <span className="px-2 py-0.5 rounded-lg bg-[#2B302A] text-white font-mono text-[11px] font-bold tabular-nums shrink-0">
                                {sec.total} {sec.total === 1 ? 'ticket' : 'tickets'}
                              </span>
                            </div>
                            <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] tabular-nums text-[#4C5849]">
                              <span className="text-[#166534] font-semibold">
                                {sec.approved} approved
                              </span>
                              <span>·</span>
                              <span className="text-[#92400E] font-semibold">
                                {sec.used} used
                              </span>
                              {sec.pendingOrHold > 0 && (
                                <>
                                  <span>·</span>
                                  <span className="text-[#991B1B] font-semibold">
                                    {sec.pendingOrHold} hold
                                  </span>
                                </>
                              )}
                              <span>·</span>
                              <span>
                                {sec.guests} {sec.guests === 1 ? 'guest' : 'guests'}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Status & Search Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div
                  role="tablist"
                  aria-label="Filter issued tickets by status"
                  className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#EDF1EB]"
                >
                  {(['all', 'approved', 'partial', 'used', 'revoked'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      role="tab"
                      aria-selected={statusFilter === status}
                      onClick={() => setStatusFilter(status)}
                      className={`px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        statusFilter === status
                          ? 'bg-white text-[#181D17] shadow-xs'
                          : 'text-[#525E4F] hover:text-[#181D17]'
                      }`}
                    >
                      {status === 'all'
                        ? 'All'
                        : status === 'approved'
                        ? 'Paid Full'
                        : status === 'partial'
                        ? 'Booked / Partial'
                        : status === 'used'
                        ? 'Used'
                        : 'Revoked'}
                    </button>
                  ))}
                </div>

                <div className="relative sm:w-64">
                  <Search
                    className="w-4 h-4 text-[#6B7768] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={ticketQuery}
                    onChange={(e) => setTicketQuery(e.target.value)}
                    placeholder="Search code, guest, trip..."
                    aria-label="Search issued tickets"
                    className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-xs text-[#181D17] focus:bg-white"
                  />
                </div>
              </div>

              {filteredTickets.length === 0 ? (
                <div className="py-12 px-4 text-center rounded-xl border border-dashed border-[#DCE3D9] bg-[#F8FAF7] space-y-2.5">
                  <Ticket className="w-6 h-6 text-[#5A6657] mx-auto" aria-hidden="true" />
                  <p className="text-sm font-semibold text-[#181D17]">
                    {tickets.length === 0
                      ? 'No QR tickets generated yet.'
                      : 'No tickets match your selected section or filter.'}
                  </p>
                  {tickets.length === 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('generate')}
                      className="min-h-[40px] px-4 rounded-xl bg-[#2B302A] text-white text-xs font-semibold cursor-pointer"
                    >
                      Generate Your First Ticket
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  {groupedFilteredSections.map((group) => (
                    <div
                      key={group.key}
                      className="border border-[#DCE3D9] rounded-xl bg-white overflow-hidden"
                    >
                      {/* Section Header with Per-Section Counts */}
                      <div className="px-4 py-3 bg-[#F8FAF7] border-b border-[#EDF1EB] flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                              group.packageType === 'trip'
                                ? 'bg-[#E0F2FE] text-[#075985]'
                                : 'bg-[#EDF6EB] text-[#14532D]'
                            }`}
                          >
                            {group.packageType === 'trip' ? 'Beach Trip' : 'Adventure'}
                          </span>
                          <h3 className="text-xs sm:text-sm font-bold text-[#181D17] truncate">
                            {group.packageTitle}
                          </h3>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-semibold tabular-nums text-[#4C5849]">
                          <span className="px-2 py-0.5 rounded-md bg-white border border-[#DCE3D9] text-[#181D17]">
                            {group.tickets.length}{' '}
                            {group.tickets.length === 1 ? 'ticket' : 'tickets'}
                          </span>
                          <span className="text-[#166534]">{group.approved} approved</span>
                          <span className="text-[#92400E]">{group.used} used</span>
                          <span>
                            {group.guests} {group.guests === 1 ? 'guest' : 'guests'}
                          </span>
                        </div>
                      </div>

                      <div className="divide-y divide-[#EDF1EB]">
                        {group.tickets.map((ticket) => {
                          const ticketBalance = getComputedTicketBalance(ticket);
                          const ticketCurr: CurrencyCode = ticket.paymentCurrency ?? 'UGX';
                          const isPaidApproved =
                            ticket.status === 'approved' &&
                            ticket.paymentStatus === 'Paid' &&
                            ticketBalance <= 0;
                          const isPartialBooked =
                            ticket.status !== 'revoked' &&
                            ticket.status !== 'used' &&
                            (ticket.paymentStatus === 'Partial' || ticketBalance > 0);
                          const isUsed = ticket.status === 'used';
                          const isBusy = busyTicketId === ticket.id;

                          return (
                            <div
                              key={ticket.id}
                              className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                            >
                              <div className="flex items-start gap-3.5 min-w-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onPreviewTicketPass({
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
                                    })
                                  }
                                  aria-label={`Open pass preview for ${ticket.ticketCode}`}
                                  className="shrink-0 cursor-pointer"
                                >
                                  <QrCodeImage
                                    value={buildTicketPassUrl(ticket.qrToken)}
                                    alt={`QR ${ticket.ticketCode}`}
                                    size={84}
                                  />
                                </button>

                                <div className="min-w-0 space-y-1">
                                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                                    <span className="font-mono font-bold text-[#2E502B] tabular-nums">
                                      {ticket.ticketCode}
                                    </span>
                                    <span className="px-2 py-0.5 rounded-md border border-[#C7D8C2] bg-[#EDF6EB] text-[10px] font-bold text-[#14532D] uppercase tracking-wider">
                                      {ticket.ticketTier ?? 'Regular'}
                                    </span>
                                    <span aria-hidden="true" className="text-[#9AA696]">
                                      ·
                                    </span>
                                    <span
                                      className={`inline-flex items-center gap-1 font-semibold ${
                                        isPaidApproved
                                          ? 'text-[#166534]'
                                          : isPartialBooked || isUsed
                                          ? 'text-[#92400E]'
                                          : 'text-[#991B1B]'
                                      }`}
                                    >
                                      {isPaidApproved ? (
                                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                      ) : isPartialBooked || isUsed ? (
                                        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                                      ) : (
                                        <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                      )}
                                      <span>
                                        {isPaidApproved
                                          ? 'Paid Full · Approved'
                                          : isUsed
                                          ? 'Already Used'
                                          : isPartialBooked
                                          ? `Booked · Partially Paid`
                                          : ticket.paymentStatus === 'Pending'
                                          ? 'Booked · Pending Payment'
                                          : 'Invalid / Revoked'}
                                      </span>
                                    </span>
                                    {ticket.batchIndex && ticket.batchTotal && (
                                      <>
                                        <span aria-hidden="true" className="text-[#9AA696]">
                                          ·
                                        </span>
                                        <span className="text-[#5A6657] tabular-nums">
                                          Pass {ticket.batchIndex}/{ticket.batchTotal}
                                        </span>
                                      </>
                                    )}
                                  </div>

                                  <p className="text-sm font-bold text-[#181D17]">
                                    {ticket.holderName}
                                    {ticket.secondaryHolderName
                                      ? ` & ${ticket.secondaryHolderName}`
                                      : ''}
                                  </p>
                                  <p className="text-xs text-[#4C5849] tabular-nums">
                                    {ticket.packageTitle} · {ticket.country} · {ticket.departureDate}{' '}
                                    · {ticket.guestsCount}{' '}
                                    {ticket.guestsCount === 1 ? 'guest' : 'guests'}
                                  </p>
                                  {(typeof ticket.amountPaid === 'number' ||
                                    typeof ticket.totalAmount === 'number' ||
                                    ticketBalance > 0) && (
                                    <p className="text-xs font-mono font-semibold tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                      <span className="text-[#14532D]">
                                        Paid: {formatTicketMoney(ticket.amountPaid ?? 0, ticketCurr)}
                                      </span>
                                      {typeof ticket.totalAmount === 'number' && (
                                        <span className="text-[#4C5849]">
                                          · Total: {formatTicketMoney(ticket.totalAmount, ticketCurr)}
                                        </span>
                                      )}
                                      {ticketBalance > 0 && (
                                        <span className="text-[#B45309] font-bold">
                                          · Balance: {formatTicketMoney(ticketBalance, ticketCurr)}
                                        </span>
                                      )}
                                    </p>
                                  )}

                                  {ticket.guestsList && ticket.guestsList.length > 0 && (
                                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                      {ticket.guestsList.map((guest, gIdx) => (
                                        <span
                                          key={`${ticket.id}-guest-${gIdx}`}
                                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-medium ${
                                            guest.paymentStatus === 'Paid'
                                              ? 'border-[#B8D8B0] bg-[#EDF6EB] text-[#14532D]'
                                              : 'border-[#FDE68A] bg-[#FEF3C7] text-[#92400E]'
                                          }`}
                                        >
                                          <span>{guest.name}</span>
                                          <span className="font-bold uppercase text-[9px]">
                                            {guest.paymentStatus}
                                          </span>
                                        </span>
                                      ))}
                                    </div>
                                  )}

                                  {ticket.usedAt && (
                                    <p className="text-[11px] text-[#92400E] tabular-nums">
                                      Checked in {formatShortDateTime(ticket.usedAt)}
                                      {ticket.usedByDeviceName
                                        ? ` on ${ticket.usedByDeviceName}`
                                        : ''}
                                    </p>
                                  )}
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleShareSingleTicketWhatsApp(ticket)}
                                  className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-lg bg-[#EDF6EB] border border-[#B8D8B0] hover:bg-[#DCEFD7] text-xs font-semibold text-[#14532D] cursor-pointer"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>WhatsApp</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    void copyWithBadge(
                                      `link-${ticket.id}`,
                                      buildTicketPassUrl(ticket.qrToken)
                                    )
                                  }
                                  className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-lg border border-[#DCE3D9] bg-[#F8FAF7] hover:bg-[#EDF1EB] text-xs font-semibold text-[#181D17] cursor-pointer"
                                >
                                  {copiedKey === `link-${ticket.id}` ? (
                                    <>
                                      <Check
                                        className="w-3.5 h-3.5 text-[#2E502B]"
                                        aria-hidden="true"
                                      />
                                      <span>Copied</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy
                                        className="w-3.5 h-3.5 text-[#2E502B]"
                                        aria-hidden="true"
                                      />
                                      <span>Copy Link</span>
                                    </>
                                  )}
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    void downloadTicketPassPng(
                                      ticket,
                                      resolveTicketDesign(ticket)
                                    )
                                  }
                                  aria-label={`Download PNG pass for ${ticket.ticketCode}`}
                                  className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-lg border border-[#DCE3D9] bg-[#F8FAF7] hover:bg-[#EDF1EB] text-xs font-semibold text-[#181D17] cursor-pointer"
                                >
                                  <Download
                                    className="w-3.5 h-3.5 text-[#2E502B]"
                                    aria-hidden="true"
                                  />
                                  <span>PNG</span>
                                </button>

                                {!isPaidApproved ? (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={async () => {
                                      setBusyTicketId(ticket.id);
                                      try {
                                        const settledTotal =
                                          typeof ticket.totalAmount === 'number'
                                            ? ticket.totalAmount
                                            : (ticket.amountPaid ?? 0) + ticketBalance;
                                        await onUpdateTicketStatus(ticket.id, 'approved', 'Paid', {
                                          paymentCurrency: ticketCurr,
                                          totalAmount: settledTotal > 0 ? settledTotal : ticket.totalAmount,
                                          amountPaid: settledTotal > 0 ? settledTotal : ticket.amountPaid,
                                          balanceAmount: 0,
                                        });
                                      } finally {
                                        setBusyTicketId(null);
                                      }
                                    }}
                                    className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-lg bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>
                                      {ticket.status === 'used'
                                        ? 'Reset Approved'
                                        : isPartialBooked
                                        ? 'Mark Paid Full'
                                        : 'Approve Paid Full'}
                                    </span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={async () => {
                                      setBusyTicketId(ticket.id);
                                      try {
                                        await onUpdateTicketStatus(ticket.id, 'revoked');
                                      } finally {
                                        setBusyTicketId(null);
                                      }
                                    }}
                                    className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-xs font-semibold text-[#991B1B] cursor-pointer disabled:opacity-50"
                                  >
                                    <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Revoke</span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={async () => {
                                    setBusyTicketId(ticket.id);
                                    try {
                                      await onDeleteTicket(ticket.id);
                                    } finally {
                                      setBusyTicketId(null);
                                    }
                                  }}
                                  aria-label={`Delete ticket ${ticket.ticketCode}`}
                                  className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] rounded-lg border border-[#DCE3D9] text-[#5A6657] hover:text-[#991B1B] hover:border-[#FECACA] hover:bg-[#FEF2F2] cursor-pointer disabled:opacity-50"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'devices' && (
            <div className="space-y-5">
              {/* Easy Device Permission + 1-Tap QR Generator */}
              <div className="rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] p-4 space-y-3">
                <div>
                  <p className="text-xs font-bold text-[#181D17]">
                    Permit Mobile Phones via Camera QR (No Client Scanner Link)
                  </p>
                  <p className="text-xs text-[#4C5849] leading-relaxed mt-0.5">
                    Generate a pairing QR code right here. Staff &amp; guides simply open their mobile phone&apos;s camera and scan this QR code to be permitted to scan guest tickets—regular client accounts never see any Mobile QR Scanner link, and co-owners open the scanner directly inside their Co-Owner account.
                  </p>
                </div>

                <form onSubmit={handleCreateDeviceSubmit} className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={newDeviceName}
                    onChange={(e) => setNewDeviceName(e.target.value)}
                    placeholder="Optional label (leave blank to auto-name, e.g. Gate Phone)"
                    aria-label="Optional mobile device label"
                    className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-[#DCE3D9] bg-white text-sm text-[#181D17]"
                  />
                  <button
                    type="submit"
                    disabled={creatingDevice}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    <QrCode className="w-4 h-4" aria-hidden="true" />
                    <span>{creatingDevice ? 'Generating QR...' : 'Generate Device QR'}</span>
                  </button>
                </form>

                {/* 1-Tap Quick Device Role Presets (Zero Typing Needed) */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-[#5A6657] mr-1">
                    1-tap quick add:
                  </span>
                  {(['Gate Staff', 'Safari Guide', 'Boat Captain', 'Check-In Desk'] as const).map(
                    (preset) => (
                      <button
                        key={preset}
                        type="button"
                        disabled={creatingDevice}
                        onClick={() => void createAndShowDeviceQr(preset)}
                        className="inline-flex items-center gap-1 min-h-[30px] px-2.5 rounded-lg border border-[#C7D8C2] bg-white hover:bg-[#EDF6EB] text-[11px] font-semibold text-[#14532D] transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Plus className="w-3 h-3 text-[#2E502B]" aria-hidden="true" />
                        <span>{preset}</span>
                      </button>
                    )
                  )}
                </div>

                {deviceError && (
                  <p className="text-xs text-[#991B1B] font-medium">{deviceError}</p>
                )}
              </div>

              {/* Scannable Device Permit QR Code Card */}
              {freshPairing ? (
                <div className="rounded-2xl border border-[#86EFAC] bg-[#EDF6EB] p-4 sm:p-5 space-y-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-[#14532D]">
                        Scan This QR With Phone Camera: {freshPairing.device.name}
                      </p>
                      <p className="text-xs text-[#166534] mt-0.5">
                        Ask the gate staff or guide to open their phone camera and scan this QR code directly. Once scanned, their camera &amp; pass scanner unlocks immediately.
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={creatingDevice}
                        onClick={() => void createAndShowDeviceQr('')}
                        className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg bg-white border border-[#B8D8B0] hover:bg-[#DCFCE7] text-[11px] font-semibold text-[#14532D] cursor-pointer disabled:opacity-50"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>New QR for Another Phone</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setFreshPairing(null)}
                        aria-label="Hide QR card"
                        className="p-1.5 rounded-lg text-[#14532D] hover:bg-white/60 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center gap-4">
                    <div className="p-2 rounded-2xl bg-white border border-[#B8D8B0] shadow-xs shrink-0">
                      <QrCodeImage
                        value={buildScannerPairUrl(
                          freshPairing.device.deviceCode,
                          freshPairing.pairingKey
                        )}
                        alt={`Pairing QR for ${freshPairing.device.name}`}
                        size={168}
                      />
                    </div>
                    <div className="flex-1 min-w-0 w-full space-y-2.5 text-xs">
                      <div className="grid grid-cols-2 gap-2">
                        <div className="p-2.5 rounded-xl bg-white border border-[#B8D8B0]">
                          <span className="block text-[10px] text-[#5A6657]">Device ID</span>
                          <span className="font-mono font-bold text-[#181D17] tabular-nums">
                            {freshPairing.device.deviceCode}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-white border border-[#B8D8B0]">
                          <span className="block text-[10px] text-[#5A6657]">Pairing Key</span>
                          <span className="font-mono font-bold text-[#181D17] tabular-nums">
                            {freshPairing.pairingKey}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            void handleDownloadPairingQr(
                              freshPairing.device,
                              freshPairing.pairingKey
                            )
                          }
                          className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl bg-white border border-[#B8D8B0] hover:bg-[#F8FAF7] text-xs font-semibold text-[#181D17] cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5 text-[#2E502B]" aria-hidden="true" />
                          <span>Save QR Image</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            void copyWithBadge(
                              'pair-code',
                              `Device ID: ${freshPairing.device.deviceCode} | Key: ${freshPairing.pairingKey}`
                            )
                          }
                          className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl bg-white border border-[#B8D8B0] hover:bg-[#F8FAF7] text-xs font-semibold text-[#14532D] cursor-pointer"
                        >
                          {copiedKey === 'pair-code' ? (
                            <>
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>ID &amp; Key Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Copy ID &amp; Key</span>
                            </>
                          )}
                        </button>

                        <a
                          href={`https://wa.me/?text=${encodeURIComponent(
                            `SIK Safaris Ticket Scanner Access (${freshPairing.device.name}):\nScan the QR image sent by owner or open with Device ID: ${freshPairing.device.deviceCode} and Key: ${freshPairing.pairingKey}\nDirect scan access: ${buildScannerPairUrl(
                              freshPairing.device.deviceCode,
                              freshPairing.pairingKey
                            )}`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-xs font-semibold"
                        >
                          <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Send via WhatsApp</span>
                        </a>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-[#B8D8B0] bg-[#EDF6EB]/55 p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-14 h-14 rounded-xl bg-white border border-[#C7D8C2] flex items-center justify-center shrink-0 text-[#2E502B]">
                      <QrCode className="w-7 h-7" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#14532D]">
                        Need a QR Code for a Device Right Now?
                      </p>
                      <p className="text-xs text-[#4C5849] mt-0.5">
                        Tap the button to instantly create a scan-to-permit QR code—no device name needed. Or click <span className="font-semibold">New Key / QR</span> on an existing device below.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={creatingDevice}
                    onClick={() => void createAndShowDeviceQr('')}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-[#2B302A] hover:bg-[#1E221D] text-white text-xs font-semibold whitespace-nowrap cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    <QrCode className="w-4 h-4 text-[#B8D8B0]" aria-hidden="true" />
                    <span>{creatingDevice ? 'Creating QR...' : 'Create Permit QR Now'}</span>
                  </button>
                </div>
              )}

              {/* Authorized Devices List */}
              {scannerDevices.length === 0 ? (
                <div className="py-8 px-4 text-center rounded-xl border border-dashed border-[#DCE3D9] bg-[#F8FAF7]">
                  <Smartphone className="w-6 h-6 text-[#5A6657] mx-auto mb-2" aria-hidden="true" />
                  <p className="text-sm font-semibold text-[#181D17]">
                    No external mobile scanner devices added yet.
                  </p>
                  <p className="text-xs text-[#5A6657] mt-1">
                    Tap <span className="font-semibold">Generate Device QR</span> or any 1-tap preset above to permit a phone.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#EDF1EB] border border-[#DCE3D9] rounded-xl bg-white">
                  {scannerDevices.map((dev) => {
                    const isBusy = busyDeviceId === dev.id;
                    const isRenaming = renamingDeviceId === dev.id;
                    return (
                      <div
                        key={dev.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 text-xs">
                            <span className="font-mono font-bold text-[#2E502B] tabular-nums">
                              {dev.deviceCode}
                            </span>
                            <span aria-hidden="true" className="text-[#9AA696]">
                              ·
                            </span>
                            <span
                              className={`font-semibold ${
                                dev.active ? 'text-[#166534]' : 'text-[#991B1B]'
                              }`}
                            >
                              {dev.active ? 'Allowed' : 'Paused'}
                            </span>
                            <span aria-hidden="true" className="text-[#9AA696]">
                              ·
                            </span>
                            <span className="text-[#5A6657] tabular-nums">
                              {dev.scanCount} {dev.scanCount === 1 ? 'scan' : 'scans'}
                            </span>
                          </div>

                          {isRenaming ? (
                            <div className="flex flex-wrap items-center gap-1.5 pt-1">
                              <input
                                type="text"
                                value={renameDraft}
                                onChange={(e) => setRenameDraft(e.target.value)}
                                placeholder="Enter device name..."
                                aria-label="New device name"
                                className="min-h-[34px] px-2.5 rounded-lg border border-[#DCE3D9] bg-[#F8FAF7] text-xs font-semibold text-[#181D17] focus:bg-white"
                              />
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleSaveRenameDevice(dev.id)}
                                className="min-h-[34px] px-2.5 rounded-lg bg-[#2E502B] text-white text-xs font-semibold cursor-pointer"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRenamingDeviceId(null);
                                  setRenameDraft('');
                                }}
                                className="min-h-[34px] px-2.5 rounded-lg border border-[#DCE3D9] text-xs font-semibold text-[#5A6657] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <p className="text-sm font-bold text-[#181D17] truncate">{dev.name}</p>
                          )}

                          <p className="text-[11px] text-[#5A6657] tabular-nums">
                            Added {formatShortDateTime(dev.createdAt)}
                            {dev.lastUsedAt
                              ? ` · Last used ${formatShortDateTime(dev.lastUsedAt)}`
                              : ' · Never scanned yet'}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {onRenameScannerDevice && !isRenaming && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setRenamingDeviceId(dev.id);
                                setRenameDraft(dev.name);
                              }}
                              className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-lg border border-[#DCE3D9] bg-[#F8FAF7] hover:bg-[#EDF1EB] text-xs font-semibold text-[#181D17] cursor-pointer disabled:opacity-50"
                            >
                              <Pencil className="w-3.5 h-3.5 text-[#5A6657]" aria-hidden="true" />
                              <span>Rename</span>
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              setBusyDeviceId(dev.id);
                              try {
                                const rotated = await onRotateScannerDevice(dev.id);
                                setFreshPairing(rotated);
                              } finally {
                                setBusyDeviceId(null);
                              }
                            }}
                            className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-lg border border-[#DCE3D9] bg-[#F8FAF7] hover:bg-[#EDF1EB] text-xs font-semibold text-[#181D17] cursor-pointer disabled:opacity-50"
                          >
                            <QrCode className="w-3.5 h-3.5 text-[#2E502B]" aria-hidden="true" />
                            <span>Show QR / New Key</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              setBusyDeviceId(dev.id);
                              try {
                                await onToggleScannerDevice(dev.id, !dev.active);
                              } finally {
                                setBusyDeviceId(null);
                              }
                            }}
                            className={`inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-50 ${
                              dev.active
                                ? 'border-[#FDE68A] bg-[#FEF3C7] hover:bg-[#FDE68A]/70 text-[#92400E]'
                                : 'border-[#B8D8B0] bg-[#EDF6EB] hover:bg-[#DCEFD7] text-[#14532D]'
                            }`}
                          >
                            {dev.active ? (
                              <>
                                <PauseCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Pause</span>
                              </>
                            ) : (
                              <>
                                <PlayCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Allow</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              setBusyDeviceId(dev.id);
                              try {
                                await onDeleteScannerDevice(dev.id);
                              } finally {
                                setBusyDeviceId(null);
                              }
                            }}
                            aria-label={`Remove device ${dev.name}`}
                            className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] rounded-lg border border-[#DCE3D9] text-[#5A6657] hover:text-[#991B1B] hover:border-[#FECACA] hover:bg-[#FEF2F2] cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'design' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column: Ticket Design Studio Controls */}
              <div className="lg:col-span-7 space-y-5">
                {designError && (
                  <div className="p-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-xs font-medium text-[#991B1B]">
                    {designError}
                  </div>
                )}
                {designSavedMsg && (
                  <div className="p-3 rounded-xl border border-[#B8D8B0] bg-[#EDF6EB] text-xs font-medium text-[#14532D] flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" aria-hidden="true" />
                    <span>{designSavedMsg}</span>
                  </div>
                )}

                {/* Logo & Brand Section */}
                <div className="rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[#2B302A]">
                        1. Brand Logo &amp; Header Identity
                      </h3>
                      <p className="text-[11px] text-[#5A6657] mt-0.5">
                        Your SIK Safaris logo appears on every digital ticket and downloaded PNG pass.
                      </p>
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#181D17] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draftDesign.showLogo}
                        onChange={(e) =>
                          setDraftDesign((prev) => ({ ...prev, showLogo: e.target.checked }))
                        }
                        className="w-4 h-4 accent-[#2E502B] rounded cursor-pointer"
                      />
                      <span>Show logo</span>
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="h-14 min-w-[84px] max-w-[140px] px-3 rounded-xl border border-[#DCE3D9] bg-white flex items-center justify-center overflow-hidden shrink-0">
                      {draftDesign.logoUrl ? (
                        <img
                          src={draftDesign.logoUrl}
                          alt="Ticket logo preview"
                          referrerPolicy="no-referrer"
                          className="max-h-10 w-auto object-contain"
                        />
                      ) : (
                        <span className="text-[11px] text-[#6B7768]">No logo</span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-white border border-[#DCE3D9] hover:bg-[#EDF1EB] text-xs font-semibold text-[#181D17] cursor-pointer transition-colors">
                        <Upload className="w-3.5 h-3.5 text-[#2E502B]" aria-hidden="true" />
                        <span>{uploadingLogo ? 'Processing...' : 'Upload Custom Logo'}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/svg+xml"
                          onChange={handleLogoUpload}
                          disabled={uploadingLogo}
                          className="sr-only"
                        />
                      </label>

                      {draftDesign.logoUrl !== DEFAULT_TICKET_DESIGN.logoUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            setDraftDesign((prev) => ({
                              ...prev,
                              logoUrl: DEFAULT_TICKET_DESIGN.logoUrl,
                              showLogo: true,
                            }))
                          }
                          className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white hover:bg-[#EDF1EB] text-xs font-semibold text-[#4C5849] cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Use Official SIK Logo</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="design-brand-title"
                        className="block text-[11px] font-semibold text-[#2B302A] mb-1"
                      >
                        Ticket Brand Title
                      </label>
                      <input
                        id="design-brand-title"
                        type="text"
                        maxLength={60}
                        value={draftDesign.brandTitle}
                        onChange={(e) =>
                          setDraftDesign((prev) => ({ ...prev, brandTitle: e.target.value }))
                        }
                        className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs text-[#181D17]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="design-tagline"
                        className="block text-[11px] font-semibold text-[#2B302A] mb-1"
                      >
                        Header Tagline
                      </label>
                      <input
                        id="design-tagline"
                        type="text"
                        maxLength={90}
                        value={draftDesign.tagline}
                        onChange={(e) =>
                          setDraftDesign((prev) => ({ ...prev, tagline: e.target.value }))
                        }
                        className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs text-[#181D17]"
                      />
                    </div>
                  </div>
                </div>

                {/* Layout Template & Colors */}
                <div className="rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] p-4 space-y-4">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#2B302A]">
                      2. Ticket Layout &amp; Color Palette
                    </h3>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'boarding', label: 'Boarding Pass', desc: 'Bold header band' },
                        { id: 'minimal', label: 'Clean Minimal', desc: 'Crisp accent stripe' },
                        { id: 'editorial', label: 'Safari Editorial', desc: 'Classic serif display' },
                      ] as Array<{ id: TicketLayoutStyle; label: string; desc: string }>
                    ).map((layout) => {
                      const active = draftDesign.layoutStyle === layout.id;
                      return (
                        <button
                          key={layout.id}
                          type="button"
                          onClick={() =>
                            setDraftDesign((prev) => ({ ...prev, layoutStyle: layout.id }))
                          }
                          className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#2B302A] border-[#2B302A] text-white'
                              : 'bg-white border-[#DCE3D9] text-[#181D17] hover:bg-[#EDF1EB]'
                          }`}
                        >
                          <p className="text-xs font-bold">{layout.label}</p>
                          <p
                            className={`text-[10px] mt-0.5 ${
                              active ? 'text-[#D1DFCD]' : 'text-[#5A6657]'
                            }`}
                          >
                            {layout.desc}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  {/* Quick Theme Presets */}
                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-semibold text-[#2B302A]">
                      Color Theme Presets
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {TICKET_COLOR_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() =>
                            setDraftDesign((prev) => ({
                              ...prev,
                              headerBgColor: preset.headerBgColor,
                              accentColor: preset.accentColor,
                              surfaceColor: preset.surfaceColor,
                              textColor: preset.textColor,
                            }))
                          }
                          className="inline-flex items-center gap-2 min-h-[36px] px-3 rounded-xl border border-[#DCE3D9] bg-white hover:bg-[#EDF1EB] text-xs font-semibold text-[#181D17] cursor-pointer"
                        >
                          <span className="inline-flex items-center gap-0.5">
                            <span
                              className="w-3 h-3 rounded-full border border-black/15"
                              style={{ backgroundColor: preset.headerBgColor }}
                            />
                            <span
                              className="w-3 h-3 rounded-full border border-black/15"
                              style={{ backgroundColor: preset.accentColor }}
                            />
                          </span>
                          <span>{preset.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Fine Color Pickers */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {(
                      [
                        { key: 'headerBgColor', label: 'Header Band' },
                        { key: 'accentColor', label: 'Accent & Code' },
                        { key: 'surfaceColor', label: 'Ticket Surface' },
                        { key: 'textColor', label: 'Body Text' },
                      ] as const
                    ).map(({ key, label }) => (
                      <label
                        key={key}
                        className="rounded-xl border border-[#DCE3D9] bg-white px-2.5 py-2 flex items-center gap-2 cursor-pointer"
                      >
                        <input
                          type="color"
                          value={draftDesign[key]}
                          onChange={(e) =>
                            setDraftDesign((prev) => ({ ...prev, [key]: e.target.value }))
                          }
                          className="w-7 h-7 rounded-md border border-[#DCE3D9] bg-transparent cursor-pointer shrink-0"
                        />
                        <div className="min-w-0">
                          <span className="block text-[10px] font-semibold text-[#5A6657] truncate">
                            {label}
                          </span>
                          <span className="block font-mono text-[11px] font-bold text-[#181D17] uppercase">
                            {draftDesign[key]}
                          </span>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Details, Labels & Footer */}
                <div className="rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] p-4 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#2B302A]">
                    3. Labels, Contact &amp; Visible Fields
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="design-qr-label"
                        className="block text-[11px] font-semibold text-[#2B302A] mb-1"
                      >
                        QR Box Prompt
                      </label>
                      <input
                        id="design-qr-label"
                        type="text"
                        maxLength={70}
                        value={draftDesign.qrFrameLabel}
                        onChange={(e) =>
                          setDraftDesign((prev) => ({ ...prev, qrFrameLabel: e.target.value }))
                        }
                        className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs text-[#181D17]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="design-contact-line"
                        className="block text-[11px] font-semibold text-[#2B302A] mb-1"
                      >
                        Support / Contact Line
                      </label>
                      <input
                        id="design-contact-line"
                        type="text"
                        maxLength={100}
                        value={draftDesign.contactLine}
                        onChange={(e) =>
                          setDraftDesign((prev) => ({ ...prev, contactLine: e.target.value }))
                        }
                        className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs text-[#181D17]"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="design-footer-note"
                      className="block text-[11px] font-semibold text-[#2B302A] mb-1"
                    >
                      Ticket Footer Note
                    </label>
                    <input
                      id="design-footer-note"
                      type="text"
                      maxLength={160}
                      value={draftDesign.footerNote}
                      onChange={(e) =>
                        setDraftDesign((prev) => ({ ...prev, footerNote: e.target.value }))
                      }
                      className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs text-[#181D17]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-5 pt-1">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#181D17] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draftDesign.showCountry}
                        onChange={(e) =>
                          setDraftDesign((prev) => ({ ...prev, showCountry: e.target.checked }))
                        }
                        className="w-4 h-4 accent-[#2E502B] rounded cursor-pointer"
                      />
                      <span>Show Destination</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#181D17] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draftDesign.showGuestCount}
                        onChange={(e) =>
                          setDraftDesign((prev) => ({ ...prev, showGuestCount: e.target.checked }))
                        }
                        className="w-4 h-4 accent-[#2E502B] rounded cursor-pointer"
                      />
                      <span>Show Guests Count</span>
                    </label>
                  </div>
                </div>

                {/* Custom Badge, Header Artwork & Extra Details */}
                <div className="rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#2B302A]">
                      4. Custom Badge, Artwork &amp; Extra Highlights
                    </h3>
                    <span className="text-[11px] text-[#5A6657]">Optional styling additions</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="design-badge-text"
                        className="block text-[11px] font-semibold text-[#2B302A] mb-1"
                      >
                        Custom Ticket Badge / Stamp
                      </label>
                      <input
                        id="design-badge-text"
                        type="text"
                        maxLength={32}
                        value={draftDesign.badgeText || ''}
                        onChange={(e) =>
                          setDraftDesign((prev) => ({ ...prev, badgeText: e.target.value }))
                        }
                        placeholder="e.g. VIP PASS, EARLY BIRD, GROUP"
                        className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs text-[#181D17]"
                      />
                    </div>

                    <div>
                      <span className="block text-[11px] font-semibold text-[#2B302A] mb-1">
                        Header Background Artwork
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-white border border-[#DCE3D9] hover:bg-[#EDF1EB] text-xs font-semibold text-[#181D17] cursor-pointer">
                          <Upload className="w-3.5 h-3.5 text-[#2E502B]" aria-hidden="true" />
                          <span>
                            {uploadingBanner
                              ? 'Uploading...'
                              : draftDesign.bannerImageUrl
                              ? 'Change Photo'
                              : 'Add Header Photo'}
                          </span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={handleBannerUpload}
                            disabled={uploadingBanner}
                            className="sr-only"
                          />
                        </label>
                        {draftDesign.bannerImageUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setDraftDesign((prev) => ({ ...prev, bannerImageUrl: '' }))
                            }
                            className="min-h-[40px] px-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-xs font-semibold text-[#991B1B] cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="design-extra-details"
                      className="block text-[11px] font-semibold text-[#2B302A] mb-1"
                    >
                      Extra Highlights / Included Perks Box
                    </label>
                    <input
                      id="design-extra-details"
                      type="text"
                      maxLength={140}
                      value={draftDesign.extraDetails || ''}
                      onChange={(e) =>
                        setDraftDesign((prev) => ({ ...prev, extraDetails: e.target.value }))
                      }
                      placeholder="e.g. Includes boat transfer, lunch buffet & guided nature walk"
                      className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs text-[#181D17]"
                    />
                  </div>
                </div>

                {/* Add & Manage More Saved Designs */}
                <div className="rounded-xl border border-[#B8D8B0] bg-[#EDF6EB]/55 p-4 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[#14532D]">
                        5. Add &amp; Manage More Ticket Designs ({savedTicketDesigns.length})
                      </h3>
                      <p className="text-[11px] text-[#2E502B] mt-0.5">
                        Save as many custom designs as you want (e.g. VIP Safari, Beach Party, Group Tour) and pick them when generating tickets.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftDesign(DEFAULT_TICKET_DESIGN);
                        setEditingSavedDesignId(null);
                        setNewDesignName('');
                        setDesignSavedMsg('');
                        setDesignError('');
                      }}
                      className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-xl border border-[#B8D8B0] bg-white hover:bg-[#EDF6EB] text-xs font-semibold text-[#14532D] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Start New Design</span>
                    </button>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      maxLength={60}
                      value={newDesignName}
                      onChange={(e) => setNewDesignName(e.target.value)}
                      placeholder="Name this design (e.g. Ssese VIP Weekend, Nile Sunset)"
                      aria-label="New ticket design name"
                      className="flex-1 min-h-[42px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs text-[#181D17]"
                    />
                    {editingSavedDesignId && (
                      <button
                        type="button"
                        disabled={savingLibraryDesign || !onSaveSavedDesign}
                        onClick={() => void handleSaveToDesignsLibrary(false)}
                        className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-xl border border-[#2E502B] bg-white hover:bg-[#EDF6EB] text-xs font-semibold text-[#14532D] cursor-pointer disabled:opacity-50"
                      >
                        <Save className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Update Saved</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={savingLibraryDesign || !onSaveSavedDesign}
                      onClick={() => void handleSaveToDesignsLibrary(true)}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-[#2B302A] hover:bg-[#1E221D] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{savingLibraryDesign ? 'Adding...' : 'Add Design to Library'}</span>
                    </button>
                  </div>

                  {savedTicketDesigns.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                      {savedTicketDesigns.map((item) => {
                        const isEditing = editingSavedDesignId === item.id;
                        return (
                          <div
                            key={item.id}
                            className={`rounded-xl border p-3 bg-white flex flex-col justify-between gap-2.5 ${
                              isEditing ? 'border-[#2E502B] ring-1 ring-[#2E502B]/30' : 'border-[#DCE3D9]'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-[#181D17] truncate">
                                  {item.name}
                                </p>
                                <p className="text-[11px] text-[#5A6657] capitalize">
                                  {item.design.layoutStyle} layout
                                  {item.design.badgeText ? ` · ${item.design.badgeText}` : ''}
                                </p>
                              </div>
                              <span className="inline-flex items-center gap-1 shrink-0">
                                <span
                                  className="w-3.5 h-3.5 rounded-full border border-black/15"
                                  style={{ backgroundColor: item.design.headerBgColor }}
                                />
                                <span
                                  className="w-3.5 h-3.5 rounded-full border border-black/15"
                                  style={{ backgroundColor: item.design.accentColor }}
                                />
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setDraftDesign(item.design);
                                  setNewDesignName(item.name);
                                  setEditingSavedDesignId(item.id);
                                  setDesignSavedMsg('');
                                  setDesignError('');
                                }}
                                className="min-h-[32px] px-2.5 rounded-lg border border-[#DCE3D9] bg-[#F8FAF7] hover:bg-[#EDF1EB] text-[11px] font-semibold text-[#181D17] cursor-pointer"
                              >
                                Load &amp; Edit
                              </button>
                              <button
                                type="button"
                                disabled={!onSaveTicketDesign}
                                onClick={async () => {
                                  setDraftDesign(item.design);
                                  setNewDesignName(item.name);
                                  setEditingSavedDesignId(item.id);
                                  if (onSaveTicketDesign) {
                                    await onSaveTicketDesign(item.design);
                                    setDesignSavedMsg(`"${item.name}" is now your active default ticket design.`);
                                  }
                                }}
                                className="min-h-[32px] px-2.5 rounded-lg bg-[#EDF6EB] border border-[#B8D8B0] hover:bg-[#DCEFD7] text-[11px] font-semibold text-[#14532D] cursor-pointer"
                              >
                                Set Active
                              </button>
                              {onDeleteSavedDesign && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await onDeleteSavedDesign(item.id);
                                    if (editingSavedDesignId === item.id) {
                                      setEditingSavedDesignId(null);
                                    }
                                  }}
                                  aria-label={`Delete saved design ${item.name}`}
                                  className="ml-auto inline-flex items-center justify-center min-h-[32px] min-w-[32px] rounded-lg border border-[#DCE3D9] text-[#5A6657] hover:text-[#991B1B] hover:border-[#FECACA] hover:bg-[#FEF2F2] cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Action Row */}
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setDraftDesign(DEFAULT_TICKET_DESIGN);
                        setEditingSavedDesignId(null);
                        setNewDesignName('');
                        setDesignSavedMsg('');
                        setDesignError('');
                      }}
                      className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-xl border border-[#DCE3D9] bg-white hover:bg-[#EDF1EB] text-xs font-semibold text-[#4C5849] cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Reset Default</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void downloadTicketPassPng(samplePreviewTicket, draftDesign)}
                      className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-xl border border-[#DCE3D9] bg-white hover:bg-[#EDF1EB] text-xs font-semibold text-[#181D17] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-[#2E502B]" aria-hidden="true" />
                      <span>Download Sample PNG</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={savingDesign || !onSaveTicketDesign}
                    onClick={() => void handleSaveDesign()}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-5 rounded-xl bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Save className="w-4 h-4" aria-hidden="true" />
                    <span>{savingDesign ? 'Saving Active...' : 'Save as Active Ticket Design'}</span>
                  </button>
                </div>
              </div>

              {/* Right Column: Live Ticket Preview */}
              <div className="lg:col-span-5 lg:sticky lg:top-0 space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-bold text-[#181D17]">Live Ticket Preview</span>
                  <span className="text-[11px] text-[#5A6657]">Updates in real time</span>
                </div>
                <TicketPreviewCard ticket={samplePreviewTicket} design={draftDesign} qrSize={156} />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
