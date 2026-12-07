import {
  CalendarDays,
  Check,
  Heart,
  Image as ImageIcon,
  Mail,
  MapPin,
  MessageCircle,
  Minus,
  Navigation,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { ChangeEvent, FormEvent, KeyboardEvent as ReactKeyboardEvent, useEffect, useState } from 'react';
import {
  CURRENCY_CONFIG,
  CURRENCY_LIST,
  GALLERY_PRESETS,
  convertFromUsd,
  formatMoney,
  formatWhatsAppHref,
} from '../data/safariData';
import { CurrencyCode, IncomingEvent, PackageType } from '../types/safari';
import { UgandaBeachSelector, findDirectoryUgandaBeach } from './UgandaBeachSelector';

interface OwnerEventsModalProps {
  isOpen: boolean;
  initialTab?: 'manage' | 'create';
  editingEvent?: IncomingEvent | null;
  focusEventId?: string | null;
  events: IncomingEvent[];
  currency: CurrencyCode;
  currencyRates: Record<CurrencyCode, number>;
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
  onOpenChatWithClient: (clientEmail: string) => void;
  onClose: () => void;
}

const EAST_AFRICA_COUNTRIES = ['Uganda', 'Tanzania', 'Kenya', 'Rwanda'];

const PICKUP_PRESETS = [
  'Kampala — City Square',
  'Kampala — Acacia Mall',
  'Entebbe — Victoria Mall',
  'Jinja — Main Stage',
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

function parseDaysFromEvent(ev?: IncomingEvent | null): number {
  if (!ev) return 1;
  if (typeof ev.durationDays === 'number' && Number.isFinite(ev.durationDays) && ev.durationDays >= 1) {
    return Math.round(ev.durationDays);
  }
  const match = ev.durationLabel?.match(/(\d+)\s*day/i);
  if (match) {
    return Math.max(1, parseInt(match[1], 10));
  }
  return 1;
}

function compressEventImageToDataUrl(file: File): Promise<string> {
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

function formatShortDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso.slice(0, 16);
  }
}

export function OwnerEventsModal({
  isOpen,
  initialTab = 'manage',
  editingEvent = null,
  focusEventId = null,
  events,
  currency,
  currencyRates,
  onSaveEvent,
  onDeleteEvent,
  onOpenChatWithClient,
  onClose,
}: OwnerEventsModalProps) {
  const [activeTab, setActiveTab] = useState<'manage' | 'create'>(initialTab);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(focusEventId);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'adventure' | 'trip'>('all');

  // Form state
  const [editId, setEditId] = useState<string | undefined>(undefined);
  const [eventType, setEventType] = useState<PackageType>('adventure');
  const [title, setTitle] = useState('');
  const [country, setCountry] = useState('Uganda');
  const [location, setLocation] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [durationDaysText, setDurationDaysText] = useState('1');
  const [durationLabel, setDurationLabel] = useState('1 Day');
  const [priceCurrency, setPriceCurrency] = useState<CurrencyCode>(currency);
  const [priceText, setPriceText] = useState('');
  const [spotsAvailable, setSpotsAvailable] = useState('');
  const [pickupPoints, setPickupPoints] = useState<string[]>([]);
  const [pickupInput, setPickupInput] = useState('');
  const [imageUrl, setImageUrl] = useState(GALLERY_PRESETS[2].url);
  const [summary, setSummary] = useState('');
  const [highlightsText, setHighlightsText] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmDeleteEdit, setConfirmDeleteEdit] = useState(false);
  const [customBeachMode, setCustomBeachMode] = useState(false);

  const loadFormForEvent = (ev: IncomingEvent | null) => {
    setErrorMsg('');
    setSuccessMsg('');
    setConfirmDeleteEdit(false);
    setPickupInput('');
    if (ev) {
      const parsedDays = parseDaysFromEvent(ev);
      const editCur = ev.priceCurrency ?? currency;
      let displayAmount = '';
      if (ev.priceUsd !== undefined) {
        if (ev.priceCurrency === editCur && typeof ev.priceAmount === 'number') {
          displayAmount = String(ev.priceAmount);
        } else {
          displayAmount = String(convertFromUsd(ev.priceUsd, editCur, currencyRates));
        }
      }

      setEditId(ev.id);
      setEventType(ev.eventType);
      setTitle(ev.title);
      setCountry(ev.country || 'Uganda');
      setLocation(ev.location);
      setEventDate(ev.eventDate);
      setDurationDaysText(String(parsedDays));
      setDurationLabel(ev.durationLabel || formatDaysLabel(parsedDays));
      setPriceCurrency(editCur);
      setPriceText(displayAmount);
      setSpotsAvailable(ev.spotsAvailable !== undefined ? String(ev.spotsAvailable) : '');
      setPickupPoints(Array.isArray(ev.pickupPoints) ? ev.pickupPoints : []);
      setImageUrl(ev.imageUrl || GALLERY_PRESETS[2].url);
      setSummary(ev.summary || '');
      setHighlightsText((ev.highlights ?? []).join('\n'));
      setCustomBeachMode(ev.eventType === 'trip' && !findDirectoryUgandaBeach(ev.title));
    } else {
      const nextMonth = new Date();
      nextMonth.setDate(nextMonth.getDate() + 21);
      setEditId(undefined);
      setEventType('adventure');
      setTitle('');
      setCountry('Uganda');
      setLocation('');
      setEventDate(nextMonth.toISOString().slice(0, 10));
      setDurationDaysText('1');
      setDurationLabel('1 Day');
      setPriceCurrency(currency);
      setPriceText('');
      setSpotsAvailable('20');
      setPickupPoints([]);
      setImageUrl(GALLERY_PRESETS[2].url);
      setSummary('');
      setHighlightsText('Guided transport & park/ferry entry\nCurated meals & group host\nPhoto stops & sunset highlights');
      setCustomBeachMode(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setSuccessMsg('');
    setConfirmDeleteId(null);
    setConfirmDeleteEdit(false);

    if (editingEvent) {
      loadFormForEvent(editingEvent);
      setActiveTab('create');
      setSelectedEventId(editingEvent.id);
    } else {
      loadFormForEvent(null);
      setActiveTab(initialTab === 'manage' && events.length === 0 ? 'create' : initialTab);
      setSelectedEventId(focusEventId ?? events[0]?.id ?? null);
    }
    // Only reset on modal open or target selection change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialTab, editingEvent?.id, focusEventId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const parsedDays = Math.max(1, parseInt(durationDaysText, 10) || 1);
  const parsedPriceAmount = Number(priceText);
  const activeRate =
    currencyRates[priceCurrency] || CURRENCY_CONFIG[priceCurrency]?.rateFromUsd || 1;
  const computedUsd =
    priceText.trim() && Number.isFinite(parsedPriceAmount) && parsedPriceAmount >= 0
      ? priceCurrency === 'USD'
        ? parsedPriceAmount
        : Number((parsedPriceAmount / activeRate).toFixed(6))
      : undefined;

  const totalLikes = events.reduce((sum, ev) => sum + (ev.likesCount || 0), 0);

  const q = searchQuery.trim().toLowerCase();
  const filteredEvents = events
    .filter((ev) => (typeFilter === 'all' ? true : ev.eventType === typeFilter))
    .filter((ev) => {
      if (!q) return true;
      const matchesMeta =
        ev.title.toLowerCase().includes(q) ||
        ev.location.toLowerCase().includes(q) ||
        ev.country.toLowerCase().includes(q) ||
        (ev.pickupPoints ?? []).some((p) => p.toLowerCase().includes(q));
      const matchesLiker = (ev.likes ?? []).some(
        (l) => l.name.toLowerCase().includes(q) || l.email.toLowerCase().includes(q)
      );
      return matchesMeta || matchesLiker;
    });

  const handleDaysStep = (delta: number) => {
    const nextDays = Math.max(1, Math.min(60, parsedDays + delta));
    setDurationDaysText(String(nextDays));
    setDurationLabel(formatDaysLabel(nextDays));
  };

  const handleDaysInput = (raw: string) => {
    const cleaned = sanitizeWholeNumberInput(raw);
    setDurationDaysText(cleaned);
    const num = parseInt(cleaned, 10);
    if (Number.isFinite(num) && num >= 1) {
      setDurationLabel(formatDaysLabel(num));
    }
  };

  const handleAddPickupPoint = (rawPoint?: string) => {
    const candidate = (rawPoint ?? pickupInput).trim();
    if (!candidate) return;
    setPickupPoints((prev) =>
      prev.some((p) => p.toLowerCase() === candidate.toLowerCase()) ? prev : [...prev, candidate]
    );
    if (!rawPoint) setPickupInput('');
  };

  const handlePickupKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddPickupPoint();
    }
  };

  const handleRemovePickupPoint = (point: string) => {
    setPickupPoints((prev) => prev.filter((p) => p !== point));
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    setErrorMsg('');
    try {
      const dataUrl = await compressEventImageToDataUrl(file);
      setImageUrl(dataUrl);
    } catch {
      setErrorMsg('Could not read that image file. Please try another JPG, PNG, or WebP photo.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleDeleteFromList = async (id: string) => {
    setErrorMsg('');
    try {
      await onDeleteEvent(id);
      setConfirmDeleteId(null);
      if (editId === id) loadFormForEvent(null);
      setSuccessMsg('Posted event deleted.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not delete posted event.');
    }
  };

  const handleDeleteCurrentEdit = async () => {
    if (!editId) return;
    setSubmitting(true);
    setErrorMsg('');
    try {
      await onDeleteEvent(editId);
      loadFormForEvent(null);
      setActiveTab('manage');
      setSuccessMsg('Posted event deleted.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not delete posted event.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const cleanTitle = title.trim();
    const cleanLocation = location.trim();
    if (!cleanTitle || !cleanLocation || !eventDate) {
      setErrorMsg(
        eventType === 'trip'
          ? 'Please select an available beach (or enter custom beach details) and set the event date.'
          : 'Please enter an event title, destination/location, and date.'
      );
      return;
    }

    const pendingPickup = pickupInput.trim();
    const finalPickups =
      pendingPickup && !pickupPoints.some((p) => p.toLowerCase() === pendingPickup.toLowerCase())
        ? [...pickupPoints, pendingPickup]
        : pickupPoints;

    const highlights = highlightsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    setSubmitting(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await onSaveEvent({
        id: editId,
        title: cleanTitle,
        eventType,
        location: cleanLocation,
        country: country.trim() || 'Uganda',
        eventDate,
        durationLabel: durationLabel.trim() || formatDaysLabel(parsedDays),
        durationDays: parsedDays,
        priceUsd: computedUsd,
        priceCurrency: computedUsd !== undefined ? priceCurrency : undefined,
        priceAmount:
          computedUsd !== undefined && Number.isFinite(parsedPriceAmount)
            ? parsedPriceAmount
            : undefined,
        spotsAvailable: spotsAvailable.trim() ? Number(spotsAvailable) : undefined,
        pickupPoints: finalPickups,
        imageUrl: imageUrl.trim(),
        summary: summary.trim(),
        highlights,
      });
      setSuccessMsg(editId ? 'Incoming event updated.' : 'Incoming event posted live.');
      setActiveTab('manage');
      loadFormForEvent(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save incoming event.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="owner-events-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#141A13]/55 backdrop-blur-xs overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col bg-white border border-[#DCE3D9] rounded-2xl shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="shrink-0 px-6 py-4 border-b border-[#EDF1EB] bg-[#F8FAF7] flex items-start justify-between gap-4">
          <div>
            <h2 id="owner-events-title" className="font-display text-xl font-bold text-[#181D17]">
              Incoming Events &amp; Client Likes
            </h2>
            <p className="mt-1 text-xs text-[#5A6657]">
              Post upcoming trips and adventures with pickup points, flexible currency, and duration, or edit and delete posted events.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close incoming events desk"
            className="p-2 rounded-xl text-[#5A6657] hover:text-[#181D17] hover:bg-[#EDF1EB] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="shrink-0 px-6 pt-3 pb-2.5 border-b border-[#EDF1EB] bg-[#F8FAF7] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'manage'}
              onClick={() => setActiveTab('manage')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
                activeTab === 'manage'
                  ? 'bg-[#2B302A] text-white shadow-xs'
                  : 'text-[#4C5849] hover:bg-[#EDF1EB]'
              }`}
            >
              <Heart className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Posted Events &amp; Who Liked ({events.length} · {totalLikes} likes)</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'create'}
              onClick={() => {
                if (!editId) loadFormForEvent(null);
                setActiveTab('create');
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'create'
                  ? 'bg-[#2B302A] text-white shadow-xs'
                  : 'text-[#4C5849] hover:bg-[#EDF1EB]'
              }`}
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{editId ? 'Edit Incoming Event' : 'Post New Event'}</span>
            </button>
          </div>

          {activeTab === 'create' && editId && (
            <button
              type="button"
              onClick={() => loadFormForEvent(null)}
              className="text-xs font-semibold text-[#2E502B] hover:underline cursor-pointer"
            >
              + Switch to New Event
            </button>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-5">
          {errorMsg && (
            <p
              role="alert"
              className="text-xs font-semibold text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3.5 py-2.5"
            >
              {errorMsg}
            </p>
          )}
          {successMsg && (
            <p
              role="status"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F3A1D] bg-[#EDF3EB] border border-[#C7D8C2] rounded-xl px-3.5 py-2.5"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{successMsg}</span>
            </p>
          )}

          {activeTab === 'create' ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-3">
                <div className="max-w-sm">
                  <span className="block text-xs font-semibold text-[#2B302A] mb-1.5">
                    Event Category
                  </span>
                  <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#EDF1EB] border border-[#DCE3D9]">
                    <button
                      type="button"
                      onClick={() => {
                        setEventType('adventure');
                        setCustomBeachMode(false);
                      }}
                      className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        eventType === 'adventure'
                          ? 'bg-[#2B302A] text-white'
                          : 'text-[#3B4539] hover:text-[#181D17]'
                      }`}
                    >
                      Adventure
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEventType('trip');
                        if (!editId) {
                          setTitle('');
                          setLocation('');
                          setCountry('Uganda');
                          setCustomBeachMode(false);
                        } else {
                          setCustomBeachMode(!findDirectoryUgandaBeach(title));
                        }
                      }}
                      className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        eventType === 'trip'
                          ? 'bg-[#2B302A] text-white'
                          : 'text-[#3B4539] hover:text-[#181D17]'
                      }`}
                    >
                      Beach / Group Trip
                    </button>
                  </div>
                </div>

                {eventType === 'trip' ? (
                  <UgandaBeachSelector
                    label="Search Available Uganda Beaches"
                    selectedTitle={title}
                    selectedLocation={location}
                    customMode={customBeachMode}
                    onSetCustomMode={setCustomBeachMode}
                    onSelectBeach={(beach) => {
                      setTitle(beach.name);
                      setLocation(beach.location);
                      setCountry('Uganda');
                    }}
                    onClearSelection={() => {
                      setTitle('');
                      setLocation('');
                    }}
                    onPrefillCustomTitle={(typed) => setTitle(typed)}
                    renderCustomFields={() => (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="sm:col-span-3">
                          <label
                            htmlFor="event-title"
                            className="block text-xs font-semibold text-[#2B302A] mb-1.5"
                          >
                            Beach / Trip Title
                          </label>
                          <input
                            id="event-title"
                            type="text"
                            required
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="e.g. Kalangala Beach Weekend Trip"
                            className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-sm text-[#181D17] focus:bg-white"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="event-country"
                            className="block text-xs font-semibold text-[#2B302A] mb-1.5"
                          >
                            Country
                          </label>
                          <select
                            id="event-country"
                            value={country}
                            onChange={(e) => setCountry(e.target.value)}
                            className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-sm text-[#181D17] focus:bg-white"
                          >
                            {EAST_AFRICA_COUNTRIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="sm:col-span-2">
                          <label
                            htmlFor="event-location"
                            className="block text-xs font-semibold text-[#2B302A] mb-1.5"
                          >
                            Beach Location
                          </label>
                          <input
                            id="event-location"
                            type="text"
                            required
                            value={location}
                            onChange={(e) => setLocation(e.target.value)}
                            placeholder="e.g. Bugala Island, Kalangala"
                            className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-sm text-[#181D17] focus:bg-white"
                          />
                        </div>
                      </div>
                    )}
                  />
                ) : (
                  <>
                    <div>
                      <label
                        htmlFor="event-title"
                        className="block text-xs font-semibold text-[#2B302A] mb-1.5"
                      >
                        Event Title
                      </label>
                      <input
                        id="event-title"
                        type="text"
                        required
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="e.g. Murchison Falls Weekend Adventure"
                        className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-sm text-[#181D17] focus:bg-white"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label
                          htmlFor="event-country"
                          className="block text-xs font-semibold text-[#2B302A] mb-1.5"
                        >
                          Country
                        </label>
                        <select
                          id="event-country"
                          value={country}
                          onChange={(e) => setCountry(e.target.value)}
                          className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-sm text-[#181D17] focus:bg-white"
                        >
                          {EAST_AFRICA_COUNTRIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-2">
                        <label
                          htmlFor="event-location"
                          className="block text-xs font-semibold text-[#2B302A] mb-1.5"
                        >
                          Destination / Main Location
                        </label>
                        <input
                          id="event-location"
                          type="text"
                          required
                          value={location}
                          onChange={(e) => setLocation(e.target.value)}
                          placeholder="e.g. Murchison Falls National Park"
                          className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-sm text-[#181D17] focus:bg-white"
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Date, Days Counter (Reduce/Increase Days), Duration Label */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-4">
                  <label
                    htmlFor="event-date"
                    className="block text-xs font-semibold text-[#2B302A] mb-1.5"
                  >
                    Event Date
                  </label>
                  <input
                    id="event-date"
                    type="date"
                    required
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-sm text-[#181D17] focus:bg-white"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label
                    htmlFor="event-days"
                    className="block text-xs font-semibold text-[#2B302A] mb-1.5"
                  >
                    Number of Days (Reduce / Add)
                  </label>
                  <div className="flex items-center rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => handleDaysStep(-1)}
                      disabled={parsedDays <= 1}
                      aria-label="Reduce event days"
                      className="min-h-[42px] px-3 text-[#5A6657] hover:bg-[#EDF1EB] hover:text-[#181D17] disabled:opacity-40 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <input
                      id="event-days"
                      type="text"
                      inputMode="numeric"
                      value={durationDaysText}
                      onChange={(e) => handleDaysInput(e.target.value)}
                      onBlur={() => {
                        if (!durationDaysText) {
                          setDurationDaysText('1');
                          setDurationLabel(formatDaysLabel(1));
                        }
                      }}
                      placeholder="1"
                      className="w-full min-h-[42px] px-2 bg-transparent text-center text-sm font-mono tabular-nums text-[#181D17] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleDaysStep(1)}
                      aria-label="Increase event days"
                      className="min-h-[42px] px-3 text-[#5A6657] hover:bg-[#EDF1EB] hover:text-[#181D17] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="sm:col-span-4">
                  <label
                    htmlFor="event-duration"
                    className="block text-xs font-semibold text-[#2B302A] mb-1.5"
                  >
                    Duration Display Text
                  </label>
                  <input
                    id="event-duration"
                    type="text"
                    value={durationLabel}
                    onChange={(e) => setDurationLabel(e.target.value)}
                    placeholder="e.g. 1 Day or 2 Days / 1 Night"
                    className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-sm text-[#181D17] focus:bg-white"
                  />
                </div>
              </div>

              {/* Currency-Selectable Price & Spots Open */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-8">
                  <label
                    htmlFor="event-price"
                    className="block text-xs font-semibold text-[#2B302A] mb-1.5"
                  >
                    Price per Person ({priceCurrency} · Optional)
                  </label>
                  <div className="flex items-stretch gap-2">
                    <select
                      aria-label="Select event price currency"
                      value={priceCurrency}
                      onChange={(e) => setPriceCurrency(e.target.value as CurrencyCode)}
                      className="min-h-[42px] px-3 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-xs font-semibold text-[#181D17] cursor-pointer"
                    >
                      {CURRENCY_LIST.map((code) => (
                        <option key={code} value={code}>
                          {code}
                        </option>
                      ))}
                    </select>
                    <input
                      id="event-price"
                      type="text"
                      inputMode="decimal"
                      value={priceText}
                      onChange={(e) => setPriceText(sanitizeMoneyInput(e.target.value))}
                      placeholder={priceCurrency === 'UGX' ? 'e.g. 150000' : 'Enter amount (optional)'}
                      className="flex-1 min-w-0 min-h-[42px] px-3.5 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-sm font-mono tabular-nums text-[#181D17] focus:bg-white"
                    />
                  </div>
                  {computedUsd !== undefined && computedUsd > 0 && (
                    <p className="mt-1 text-[11px] text-[#2E502B] font-mono tabular-nums">
                      {priceCurrency !== 'USD'
                        ? `≈ $${computedUsd.toLocaleString('en-US', { maximumFractionDigits: 2 })} USD`
                        : currency !== 'USD'
                        ? `≈ ${formatMoney(computedUsd, currency, currencyRates)} (${CURRENCY_CONFIG[currency].code})`
                        : ''}
                    </p>
                  )}
                </div>

                <div className="sm:col-span-4">
                  <label
                    htmlFor="event-spots"
                    className="block text-xs font-semibold text-[#2B302A] mb-1.5"
                  >
                    Spots Open (Optional)
                  </label>
                  <input
                    id="event-spots"
                    type="text"
                    inputMode="numeric"
                    value={spotsAvailable}
                    onChange={(e) => setSpotsAvailable(sanitizeWholeNumberInput(e.target.value))}
                    placeholder="e.g. 24"
                    className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-sm font-mono tabular-nums text-[#181D17] focus:bg-white"
                  />
                </div>
              </div>

              {/* Pickup Points Builder */}
              <div className="p-4 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="event-pickup-input"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#181D17]"
                  >
                    <Navigation className="w-3.5 h-3.5 text-[#2E502B]" aria-hidden="true" />
                    <span>Pickup Points ({pickupPoints.length})</span>
                  </label>
                  <span className="text-[11px] text-[#5A6657]">
                    Add where travelers will be picked up (press Enter or click Add)
                  </span>
                </div>

                <div className="flex items-stretch gap-2">
                  <input
                    id="event-pickup-input"
                    type="text"
                    value={pickupInput}
                    onChange={(e) => setPickupInput(e.target.value)}
                    onKeyDown={handlePickupKeyDown}
                    placeholder="e.g. Kampala — Acacia Mall (6:30 AM)"
                    className="flex-1 min-w-0 min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs text-[#181D17]"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddPickupPoint()}
                    className="inline-flex items-center gap-1 min-h-[40px] px-3.5 rounded-xl bg-[#2B302A] hover:bg-[#1E221D] text-white text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Add Pickup</span>
                  </button>
                </div>

                {/* Quick presets */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-[#5A6657] mr-1">Quick add:</span>
                  {PICKUP_PRESETS.map((preset) => {
                    const added = pickupPoints.some(
                      (p) => p.toLowerCase() === preset.toLowerCase()
                    );
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() =>
                          added ? handleRemovePickupPoint(preset) : handleAddPickupPoint(preset)
                        }
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                          added
                            ? 'bg-[#EDF6EB] border-[#2E502B] text-[#14532D]'
                            : 'bg-white border-[#DCE3D9] text-[#4C5849] hover:bg-[#EDF1EB]'
                        }`}
                      >
                        {added ? `✓ ${preset}` : `+ ${preset}`}
                      </button>
                    );
                  })}
                </div>

                {pickupPoints.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {pickupPoints.map((pt) => (
                      <span
                        key={pt}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-[#C7D8C2] text-xs font-semibold text-[#181D17]"
                      >
                        <MapPin className="w-3 h-3 text-[#2E502B]" aria-hidden="true" />
                        <span>{pt}</span>
                        <button
                          type="button"
                          onClick={() => handleRemovePickupPoint(pt)}
                          aria-label={`Remove pickup point ${pt}`}
                          className="text-[#5A6657] hover:text-[#991B1B] cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Cover Image */}
              <div className="p-4 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#2B302A]">Event Cover Photo</span>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DCE3D9] bg-white hover:bg-[#EDF1EB] text-xs font-semibold text-[#181D17] cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-[#2E502B]" aria-hidden="true" />
                    <span>{uploadingImage ? 'Uploading...' : 'Upload Photo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="sr-only"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap gap-2">
                  {GALLERY_PRESETS.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => setImageUrl(preset.url)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                        imageUrl === preset.url
                          ? 'border-[#2E502B] bg-[#EDF6EB] text-[#1F3A1D]'
                          : 'border-[#DCE3D9] bg-white text-[#4C5849] hover:bg-[#EDF1EB]'
                      }`}
                    >
                      <ImageIcon className="w-3 h-3" aria-hidden="true" />
                      <span>{preset.label}</span>
                    </button>
                  ))}
                </div>

                {imageUrl && (
                  <img
                    src={imageUrl}
                    alt="Event cover preview"
                    referrerPolicy="no-referrer"
                    className="h-36 w-full object-cover rounded-xl border border-[#DCE3D9]"
                  />
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="event-summary"
                    className="block text-xs font-semibold text-[#2B302A] mb-1.5"
                  >
                    Event Description
                  </label>
                  <textarea
                    id="event-summary"
                    rows={4}
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    placeholder="Describe the trip or adventure, schedule, departure details, and vibe..."
                    className="w-full p-3 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-sm text-[#181D17] focus:bg-white"
                  />
                </div>

                <div>
                  <label
                    htmlFor="event-highlights"
                    className="block text-xs font-semibold text-[#2B302A] mb-1.5"
                  >
                    Highlights (One per line)
                  </label>
                  <textarea
                    id="event-highlights"
                    rows={4}
                    value={highlightsText}
                    onChange={(e) => setHighlightsText(e.target.value)}
                    placeholder="Return transport&#10;Campfire dinner&#10;Guided wildlife drive"
                    className="w-full p-3 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-sm text-[#181D17] focus:bg-white"
                  />
                </div>
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                {editId ? (
                  confirmDeleteEdit ? (
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={handleDeleteCurrentEdit}
                        className="min-h-[40px] px-3.5 rounded-xl bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteEdit(false)}
                        className="min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] text-xs font-semibold text-[#4C5849] cursor-pointer"
                      >
                        Keep
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteEdit(true)}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-xs font-semibold text-[#991B1B] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Delete Event</span>
                    </button>
                  )
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveTab('manage')}
                    className="min-h-[42px] px-4 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] hover:bg-[#EDF1EB] text-xs font-semibold text-[#4C5849] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="safari-btn-hover min-h-[42px] px-5 rounded-xl bg-[#2B302A] hover:bg-[#1E221D] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {submitting
                      ? 'Saving...'
                      : editId
                      ? 'Update Incoming Event'
                      : 'Publish Incoming Event'}
                  </button>
                </div>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              {/* Filter & Search Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[220px]">
                  <Search
                    className="w-4 h-4 text-[#6B7768] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search events, pickup points, or clients who liked..."
                    aria-label="Search incoming events or clients who liked"
                    className="w-full min-h-[40px] pl-10 pr-4 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-xs text-[#181D17] focus:bg-white"
                  />
                </div>

                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EDF1EB] border border-[#DCE3D9]">
                  {(['all', 'adventure', 'trip'] as const).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setTypeFilter(key)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        typeFilter === key
                          ? 'bg-white text-[#181D17] shadow-xs'
                          : 'text-[#4C5849] hover:text-[#181D17]'
                      }`}
                    >
                      {key === 'all' ? 'All' : key === 'adventure' ? 'Adventures' : 'Trips'}
                    </button>
                  ))}
                </div>
              </div>

              {filteredEvents.length === 0 ? (
                <div className="py-10 px-4 text-center rounded-xl border border-dashed border-[#DCE3D9] bg-[#F8FAF7]">
                  <CalendarDays className="w-6 h-6 text-[#5A6657] mx-auto mb-2" aria-hidden="true" />
                  <p className="text-sm font-semibold text-[#181D17]">No incoming events found.</p>
                  <button
                    type="button"
                    onClick={() => {
                      loadFormForEvent(null);
                      setActiveTab('create');
                    }}
                    className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2B302A] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Post New Event</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredEvents.map((ev) => {
                    const likers = ev.likes ?? [];
                    const isExpanded = selectedEventId === ev.id || filteredEvents.length === 1;

                    return (
                      <div
                        key={ev.id}
                        className="rounded-2xl border border-[#DCE3D9] bg-white overflow-hidden"
                      >
                        <div className="p-4 bg-[#F8FAF7] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            {ev.imageUrl && (
                              <img
                                src={ev.imageUrl}
                                alt={ev.title}
                                referrerPolicy="no-referrer"
                                className="w-16 h-12 rounded-lg object-cover border border-[#DCE3D9] shrink-0"
                              />
                            )}
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#5A6657] tabular-nums">
                                <span className="font-semibold text-[#2E502B]">
                                  {ev.eventType === 'trip' ? 'Trip' : 'Adventure'}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>{ev.eventDate}</span>
                                <span aria-hidden="true">·</span>
                                <span>{ev.durationLabel}</span>
                                {ev.priceUsd !== undefined && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-semibold text-[#181D17]">
                                      {formatMoney(ev.priceUsd, currency, currencyRates)}
                                    </span>
                                  </>
                                )}
                              </div>
                              <h3 className="text-sm font-bold text-[#181D17] truncate">
                                {ev.title}
                              </h3>
                              <p className="text-xs text-[#4C5849] inline-flex items-center gap-1 truncate">
                                <MapPin className="w-3 h-3 text-[#2E502B] shrink-0" aria-hidden="true" />
                                <span>
                                  {ev.location}
                                  {ev.country ? `, ${ev.country}` : ''}
                                </span>
                              </p>
                              {ev.pickupPoints && ev.pickupPoints.length > 0 && (
                                <p className="text-[11px] text-[#5A6657] truncate mt-0.5">
                                  Pickup: {ev.pickupPoints.join(' · ')}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedEventId((prev) => (prev === ev.id ? null : ev.id))
                              }
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold tabular-nums cursor-pointer ${
                                isExpanded
                                  ? 'border-[#B8D8B0] bg-[#EDF6EB] text-[#1F3A1D]'
                                  : 'border-[#DCE3D9] bg-white text-[#181D17] hover:bg-[#EDF1EB]'
                              }`}
                            >
                              <Heart
                                className={`w-3.5 h-3.5 ${
                                  likers.length > 0 ? 'fill-current text-[#B91C1C]' : 'text-[#5A6657]'
                                }`}
                                aria-hidden="true"
                              />
                              <span>
                                {likers.length} {likers.length === 1 ? 'Like' : 'Likes'}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                loadFormForEvent(ev);
                                setActiveTab('create');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DCE3D9] bg-white hover:bg-[#EDF1EB] text-xs font-semibold text-[#181D17] cursor-pointer"
                            >
                              <Pencil className="w-3 h-3 text-[#2E502B]" aria-hidden="true" />
                              <span>Edit</span>
                            </button>

                            {confirmDeleteId === ev.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteFromList(ev.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#991B1B] text-white text-xs font-semibold cursor-pointer"
                                >
                                  Confirm Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2 py-1.5 rounded-lg border border-[#DCE3D9] bg-white text-xs font-semibold text-[#4C5849] cursor-pointer"
                                >
                                  Keep
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(ev.id)}
                                aria-label={`Delete ${ev.title}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DCE3D9] bg-white hover:bg-[#FEF2F2] hover:border-[#FECACA] text-xs font-semibold text-[#5A6657] hover:text-[#991B1B] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Delete</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Who Liked This Event */}
                        {isExpanded && (
                          <div className="p-4 border-t border-[#EDF1EB] space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#181D17]">
                                <Users className="w-3.5 h-3.5 text-[#2E502B]" aria-hidden="true" />
                                <span>Clients Who Liked This Event</span>
                              </span>
                              <span className="text-[11px] font-medium text-[#5A6657] tabular-nums">
                                {likers.length} total
                              </span>
                            </div>

                            {likers.length === 0 ? (
                              <p className="text-xs text-[#5A6657] py-3 px-3.5 rounded-xl bg-[#F8FAF7] border border-dashed border-[#DCE3D9]">
                                No client likes yet. When signed-in clients click Like on this event, their name, email, and phone details appear here.
                              </p>
                            ) : (
                              <div className="divide-y divide-[#EDF1EB] border border-[#DCE3D9] rounded-xl overflow-hidden">
                                {likers.map((liker) => {
                                  const waNumber = liker.whatsapp || liker.phone || '';
                                  const waHref = formatWhatsAppHref(waNumber);
                                  const initials = liker.name
                                    .split(' ')
                                    .map((p) => p[0])
                                    .slice(0, 2)
                                    .join('')
                                    .toUpperCase();

                                  return (
                                    <div
                                      key={`${ev.id}_${liker.email}`}
                                      className="p-3 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                                    >
                                      <div className="flex items-center gap-2.5 min-w-0">
                                        <div className="w-8 h-8 rounded-full bg-[#EDF1EB] border border-[#C7D8C2] flex items-center justify-center overflow-hidden shrink-0 text-[11px] font-bold text-[#2E502B]">
                                          {liker.avatarUrl ? (
                                            <img
                                              src={liker.avatarUrl}
                                              alt={liker.name}
                                              referrerPolicy="no-referrer"
                                              className="w-full h-full object-cover"
                                            />
                                          ) : (
                                            initials
                                          )}
                                        </div>
                                        <div className="min-w-0">
                                          <p className="text-xs font-semibold text-[#181D17] truncate">
                                            {liker.name}
                                          </p>
                                          <p className="text-[11px] text-[#4C5849] truncate">
                                            {liker.email}
                                            {liker.phone ? ` · ${liker.phone}` : ''}
                                          </p>
                                          <p className="text-[10px] text-[#6B7768] tabular-nums">
                                            Liked {formatShortDate(liker.likedAt)}
                                          </p>
                                        </div>
                                      </div>

                                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] shrink-0">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            onOpenChatWithClient(liker.email);
                                            onClose();
                                          }}
                                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#2B302A] hover:bg-[#1E221D] text-white font-semibold cursor-pointer"
                                        >
                                          <MessageCircle className="w-3 h-3 text-[#B8D8B0]" aria-hidden="true" />
                                          <span>Chat</span>
                                        </button>
                                        <a
                                          href={`mailto:${liker.email}`}
                                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#DCE3D9] bg-[#F8FAF7] hover:bg-[#EDF1EB] text-[#181D17] font-semibold"
                                        >
                                          <Mail className="w-3 h-3 text-[#2E502B]" aria-hidden="true" />
                                          <span>Email</span>
                                        </a>
                                        {liker.phone && (
                                          <a
                                            href={`tel:${liker.phone.replace(/\s+/g, '')}`}
                                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#C7D8C2] bg-[#EDF3EB] hover:bg-[#DCE7D8] text-[#1F3A1D] font-semibold"
                                          >
                                            <Phone className="w-3 h-3" aria-hidden="true" />
                                            <span>Call</span>
                                          </a>
                                        )}
                                        {waHref && (
                                          <a
                                            href={waHref}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#B8D8B0] bg-[#EDF6EB] hover:bg-[#DCEFD7] text-[#14532D] font-semibold"
                                          >
                                            <MessageCircle className="w-3 h-3" aria-hidden="true" />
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
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
