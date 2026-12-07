import {
  Building2,
  Image as ImageIcon,
  Minus,
  Navigation,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ChangeEvent, FormEvent, KeyboardEvent as ReactKeyboardEvent, useEffect, useState } from 'react';
import {
  CURRENCY_CONFIG,
  CURRENCY_LIST,
  GALLERY_PRESETS,
} from '../data/safariData';
import {
  BusinessPartner,
  CurrencyCode,
  OrganizerTripOffer,
  PackageType,
} from '../types/safari';
import { UgandaBeachSelector, findDirectoryUgandaBeach } from './UgandaBeachSelector';

interface OrganizerOfferModalProps {
  isOpen: boolean;
  editingOffer: OrganizerTripOffer | null;
  partners: BusinessPartner[];
  currency: CurrencyCode;
  currencyRates: Record<CurrencyCode, number>;
  onSaveOffer: (payload: {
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
  }) => Promise<void>;
  onDeleteOffer?: (id: string) => Promise<void>;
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

function compressOfferImageToDataUrl(file: File): Promise<string> {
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

export function OrganizerOfferModal({
  isOpen,
  editingOffer,
  partners,
  currency,
  currencyRates,
  onSaveOffer,
  onDeleteOffer,
  onClose,
}: OrganizerOfferModalProps) {
  const [partnerId, setPartnerId] = useState<string>('');
  const [organizerName, setOrganizerName] = useState('');
  const [organizerLocation, setOrganizerLocation] = useState('');
  const [organizerPhone, setOrganizerPhone] = useState('');
  const [organizerWhatsapp, setOrganizerWhatsapp] = useState('');
  const [organizerEmail, setOrganizerEmail] = useState('');

  const [offerType, setOfferType] = useState<PackageType>('trip');
  const [title, setTitle] = useState('');
  const [country, setCountry] = useState('Uganda');
  const [destination, setDestination] = useState('');
  const [departureDate, setDepartureDate] = useState('');
  const [durationDaysText, setDurationDaysText] = useState('1');
  const [durationLabel, setDurationLabel] = useState('1 Day');
  const [priceCurrency, setPriceCurrency] = useState<CurrencyCode>(currency);
  const [priceText, setPriceText] = useState('');
  const [spotsAvailable, setSpotsAvailable] = useState('');
  const [pickupPoints, setPickupPoints] = useState<string[]>([]);
  const [pickupInput, setPickupInput] = useState('');
  const [imageUrl, setImageUrl] = useState(
    GALLERY_PRESETS[0]?.url ?? '/src/assets/images/uganda_ssese_beach_1795700131221.jpg'
  );
  const [summary, setSummary] = useState('');
  const [highlightsText, setHighlightsText] = useState('');
  const [active, setActive] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [customBeachMode, setCustomBeachMode] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setConfirmDelete(false);
    setPickupInput('');

    if (editingOffer) {
      setPartnerId(editingOffer.partnerId ?? '');
      setOrganizerName(editingOffer.organizerName);
      setOrganizerLocation(editingOffer.organizerLocation ?? '');
      setOrganizerPhone(editingOffer.organizerPhone ?? '');
      setOrganizerWhatsapp(editingOffer.organizerWhatsapp ?? '');
      setOrganizerEmail(editingOffer.organizerEmail ?? '');

      setOfferType(editingOffer.offerType);
      setTitle(editingOffer.title);
      setCountry(editingOffer.country || 'Uganda');
      setDestination(editingOffer.destination);
      setDepartureDate(editingOffer.departureDate ?? '');
      const days = Math.max(1, Math.round(editingOffer.durationDays || 1));
      setDurationDaysText(String(days));
      setDurationLabel(editingOffer.durationLabel || formatDaysLabel(days));

      const activeCurrency = editingOffer.priceCurrency ?? 'USD';
      setPriceCurrency(activeCurrency);
      if (
        editingOffer.priceCurrency &&
        typeof editingOffer.priceAmount === 'number' &&
        editingOffer.priceAmount > 0
      ) {
        setPriceText(String(editingOffer.priceAmount));
      } else if (editingOffer.pricePerPersonUsd > 0) {
        setPriceText(String(editingOffer.pricePerPersonUsd));
      } else {
        setPriceText('');
      }

      setSpotsAvailable(
        editingOffer.spotsAvailable && editingOffer.spotsAvailable > 0
          ? String(editingOffer.spotsAvailable)
          : ''
      );
      setPickupPoints(editingOffer.pickupPoints ?? []);
      setImageUrl(
        editingOffer.imageUrl ||
          GALLERY_PRESETS[0]?.url ||
          '/src/assets/images/uganda_ssese_beach_1795700131221.jpg'
      );
      setSummary(editingOffer.summary ?? '');
      setHighlightsText((editingOffer.highlights ?? []).join('\n'));
      setActive(editingOffer.active !== false);
      setCustomBeachMode(
        editingOffer.offerType === 'trip' && !findDirectoryUgandaBeach(editingOffer.title)
      );
    } else {
      setPartnerId('');
      setOrganizerName('');
      setOrganizerLocation('');
      setOrganizerPhone('');
      setOrganizerWhatsapp('');
      setOrganizerEmail('');
      setOfferType('trip');
      setTitle('');
      setCountry('Uganda');
      setDestination('');
      setDepartureDate('');
      setDurationDaysText('1');
      setDurationLabel('1 Day');
      setPriceCurrency(currency);
      setPriceText('');
      setSpotsAvailable('');
      setPickupPoints([]);
      setImageUrl(
        GALLERY_PRESETS[0]?.url ?? '/src/assets/images/uganda_ssese_beach_1795700131221.jpg'
      );
      setSummary('');
      setHighlightsText('');
      setActive(true);
      setCustomBeachMode(false);
    }
  }, [isOpen, editingOffer, currency]);

  if (!isOpen) return null;

  const currentDays = Math.max(1, Number(durationDaysText) || 1);

  const handleSelectPartner = (selectedId: string) => {
    setPartnerId(selectedId);
    const partner = partners.find((p) => p.id === selectedId);
    if (!partner) return;
    setOrganizerName(partner.businessName);
    setOrganizerLocation(partner.location || '');
    setOrganizerPhone(partner.phone || '');
    setOrganizerWhatsapp(partner.whatsapp || partner.phone || '');
    setOrganizerEmail(partner.email || '');
    if (partner.country) {
      setCountry(partner.country);
    }
  };

  const updateDays = (nextDays: number) => {
    const safe = Math.max(1, Math.min(60, Math.round(nextDays)));
    setDurationDaysText(String(safe));
    setDurationLabel(formatDaysLabel(safe));
  };

  const addPickupPoint = (raw: string) => {
    const clean = raw.trim();
    if (!clean) return;
    if (pickupPoints.some((p) => p.toLowerCase() === clean.toLowerCase())) return;
    setPickupPoints((prev) => [...prev, clean]);
    setPickupInput('');
  };

  const handlePickupKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addPickupPoint(pickupInput);
    }
  };

  const handleImageFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressOfferImageToDataUrl(file);
      setImageUrl(dataUrl);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to process image.');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanOrg = organizerName.trim();
    const cleanTitle = title.trim();
    const cleanDest = destination.trim();
    if (!cleanOrg || !cleanTitle || !cleanDest) {
      setErrorMsg(
        offerType === 'trip'
          ? 'Please fill in Organiser Name and select an available beach (or enter custom beach details).'
          : 'Please fill in Organiser Name, Trip Title, and Destination.'
      );
      return;
    }

    const numericPrice = Number(priceText) || 0;
    const rate = currencyRates[priceCurrency] ?? CURRENCY_CONFIG[priceCurrency]?.rateFromUsd ?? 1;
    const computedUsd =
      numericPrice > 0
        ? priceCurrency === 'USD'
          ? Math.round(numericPrice * 100) / 100
          : Math.max(1, Math.round((numericPrice / rate) * 100) / 100)
        : 0;

    const highlights = highlightsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, 10);

    setSubmitting(true);
    try {
      await onSaveOffer({
        ...(editingOffer ? { id: editingOffer.id } : {}),
        organizerName: cleanOrg,
        organizerLocation: organizerLocation.trim() || undefined,
        organizerPhone: organizerPhone.trim() || undefined,
        organizerWhatsapp: organizerWhatsapp.trim() || undefined,
        organizerEmail: organizerEmail.trim() || undefined,
        partnerId: partnerId || undefined,
        title: cleanTitle,
        offerType,
        destination: cleanDest,
        country: country.trim() || 'Uganda',
        departureDate: departureDate.trim() || undefined,
        durationDays: currentDays,
        durationLabel: durationLabel.trim() || formatDaysLabel(currentDays),
        pricePerPersonUsd: computedUsd,
        priceCurrency,
        priceAmount: numericPrice > 0 ? numericPrice : undefined,
        pickupPoints,
        spotsAvailable: spotsAvailable ? Math.max(1, Number(spotsAvailable)) : undefined,
        imageUrl: imageUrl.trim(),
        summary: summary.trim(),
        highlights,
        active,
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save organiser offer.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!editingOffer || !onDeleteOffer) return;
    setDeleting(true);
    try {
      await onDeleteOffer(editingOffer.id);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not delete organiser offer.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={editingOffer ? 'Edit Partner Organiser Offer' : 'Add Partner Organiser Offer'}
    >
      <div className="bg-white border border-[#DCE3D9] rounded-2xl w-full max-w-3xl max-h-[92vh] flex flex-col shadow-xl overflow-hidden my-auto">
        <div className="px-5 py-4 border-b border-[#DCE3D9] bg-[#F8FAF7] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#EDF6EB] border border-[#C7D8C2] flex items-center justify-center">
              <Building2 className="w-4 h-4 text-[#2E502B]" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#181D17]">
                {editingOffer ? 'Edit Trip Organiser Offer' : 'Add Trip Organiser Offer'}
              </h2>
              <p className="text-xs text-[#5A6657]">
                Visible automatically whenever a traveler signs up or logs in.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-xl hover:bg-[#EDF1EB] text-[#3B4539] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-5">
          {errorMsg && (
            <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-2.5 text-xs font-medium text-[#991B1B]">
              {errorMsg}
            </div>
          )}

          {partners.length > 0 && (
            <div className="rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] p-3.5 space-y-1.5">
              <label
                htmlFor="partner-prefill"
                className="block text-[11px] font-bold uppercase tracking-wider text-[#2E502B]"
              >
                Optional: Prefill from Onboarded Business Partner
              </label>
              <select
                id="partner-prefill"
                value={partnerId}
                onChange={(e) => handleSelectPartner(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs text-[#181D17] focus:outline-none focus:border-[#2E502B]"
              >
                <option value="">-- Enter organiser manually or select partner --</option>
                {partners.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.businessName} ({p.location}, {p.country})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1">
              <span className="block text-xs font-semibold text-[#181D17]">
                Trip Organiser Name *
              </span>
              <input
                type="text"
                required
                value={organizerName}
                onChange={(e) => setOrganizerName(e.target.value)}
                placeholder="e.g. Lake Victoria Voyagers"
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] text-xs sm:text-sm text-[#181D17] focus:outline-none focus:border-[#2E502B]"
              />
            </label>

            <label className="space-y-1">
              <span className="block text-xs font-semibold text-[#181D17]">
                Organiser Base Location
              </span>
              <input
                type="text"
                value={organizerLocation}
                onChange={(e) => setOrganizerLocation(e.target.value)}
                placeholder="e.g. Entebbe Waterfront"
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] text-xs sm:text-sm text-[#181D17] focus:outline-none focus:border-[#2E502B]"
              />
            </label>

            <label className="space-y-1">
              <span className="block text-xs font-semibold text-[#181D17]">
                Organiser Phone
              </span>
              <input
                type="text"
                value={organizerPhone}
                onChange={(e) => setOrganizerPhone(e.target.value)}
                placeholder="e.g. 0772816258"
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] text-xs sm:text-sm text-[#181D17] focus:outline-none focus:border-[#2E502B]"
              />
            </label>

            <label className="space-y-1">
              <span className="block text-xs font-semibold text-[#181D17]">
                Organiser WhatsApp
              </span>
              <input
                type="text"
                value={organizerWhatsapp}
                onChange={(e) => setOrganizerWhatsapp(e.target.value)}
                placeholder="e.g. 0772816258"
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] text-xs sm:text-sm text-[#181D17] focus:outline-none focus:border-[#2E502B]"
              />
            </label>
          </div>

          <div className="border-t border-[#EDF1EB] pt-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <span className="block text-xs font-semibold text-[#181D17]">Offer Category</span>
                <div className="grid grid-cols-2 gap-2">
                  {(['trip', 'adventure'] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => {
                        setOfferType(type);
                        if (type === 'trip') {
                          if (!editingOffer) {
                            setTitle('');
                            setDestination('');
                            setCountry('Uganda');
                            setCustomBeachMode(false);
                          } else {
                            setCustomBeachMode(!findDirectoryUgandaBeach(title));
                          }
                        } else {
                          setCustomBeachMode(false);
                        }
                      }}
                      className={`min-h-[40px] rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                        offerType === type
                          ? 'bg-[#2B302A] text-white border-[#2B302A]'
                          : 'bg-white text-[#3B4539] border-[#DCE3D9] hover:bg-[#F8FAF7]'
                      }`}
                    >
                      {type === 'trip' ? 'Beach / Day Trip' : 'Safari / Adventure'}
                    </button>
                  ))}
                </div>
              </div>

              <label className="space-y-1">
                <span className="block text-xs font-semibold text-[#181D17]">
                  Country
                </span>
                <select
                  value={EAST_AFRICA_COUNTRIES.includes(country) ? country : 'Uganda'}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs sm:text-sm text-[#181D17] focus:outline-none focus:border-[#2E502B]"
                >
                  {EAST_AFRICA_COUNTRIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {offerType === 'trip' ? (
              <UgandaBeachSelector
                label="Search Available Uganda Beaches *"
                selectedTitle={title}
                selectedLocation={destination}
                customMode={customBeachMode}
                onSetCustomMode={setCustomBeachMode}
                onSelectBeach={(beach) => {
                  setTitle(beach.name);
                  setDestination(beach.location);
                  setCountry('Uganda');
                }}
                onClearSelection={() => {
                  setTitle('');
                  setDestination('');
                }}
                onPrefillCustomTitle={(typed) => setTitle(typed)}
                renderCustomFields={() => (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="space-y-1">
                      <span className="block text-xs font-semibold text-[#181D17]">
                        Beach / Trip Title *
                      </span>
                      <input
                        type="text"
                        required
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="e.g. Banda & Bulago Island Catamaran Hop"
                        className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] text-xs sm:text-sm text-[#181D17] focus:outline-none focus:border-[#2E502B]"
                      />
                    </label>

                    <label className="space-y-1">
                      <span className="block text-xs font-semibold text-[#181D17]">
                        Beach Location / Route *
                      </span>
                      <input
                        type="text"
                        required
                        value={destination}
                        onChange={(e) => setDestination(e.target.value)}
                        placeholder="e.g. Bulago & Banda Islands"
                        className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] text-xs sm:text-sm text-[#181D17] focus:outline-none focus:border-[#2E502B]"
                      />
                    </label>
                  </div>
                )}
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="space-y-1">
                  <span className="block text-xs font-semibold text-[#181D17]">
                    Adventure Offer Title *
                  </span>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Queen Elizabeth Kazinga Safari"
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] text-xs sm:text-sm text-[#181D17] focus:outline-none focus:border-[#2E502B]"
                  />
                </label>

                <label className="space-y-1">
                  <span className="block text-xs font-semibold text-[#181D17]">
                    Destination / Route *
                  </span>
                  <input
                    type="text"
                    required
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    placeholder="e.g. Queen Elizabeth National Park"
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] text-xs sm:text-sm text-[#181D17] focus:outline-none focus:border-[#2E502B]"
                  />
                </label>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="space-y-1">
                <span className="block text-xs font-semibold text-[#181D17]">
                  Departure Date
                </span>
                <input
                  type="date"
                  value={departureDate}
                  onChange={(e) => setDepartureDate(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] text-xs sm:text-sm text-[#181D17] focus:outline-none focus:border-[#2E502B]"
                />
              </label>

              <div className="space-y-1">
                <span className="block text-xs font-semibold text-[#181D17]">
                  Days
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => updateDays(currentDays - 1)}
                    disabled={currentDays <= 1}
                    aria-label="Decrease days"
                    className="w-10 h-10 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] hover:bg-[#EDF1EB] flex items-center justify-center disabled:opacity-40 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={durationDaysText}
                    onChange={(e) => {
                      const clean = sanitizeWholeNumberInput(e.target.value);
                      setDurationDaysText(clean);
                      const num = Math.max(1, Number(clean) || 1);
                      setDurationLabel(formatDaysLabel(num));
                    }}
                    className="w-full min-h-[40px] px-2 text-center rounded-xl border border-[#DCE3D9] text-xs sm:text-sm font-semibold tabular-nums text-[#181D17]"
                  />
                  <button
                    type="button"
                    onClick={() => updateDays(currentDays + 1)}
                    aria-label="Increase days"
                    className="w-10 h-10 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] hover:bg-[#EDF1EB] flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <label className="space-y-1">
                <span className="block text-xs font-semibold text-[#181D17]">
                  Spots Open
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={spotsAvailable}
                  onChange={(e) => setSpotsAvailable(sanitizeWholeNumberInput(e.target.value))}
                  placeholder="e.g. 16"
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] text-xs sm:text-sm text-[#181D17] tabular-nums focus:outline-none focus:border-[#2E502B]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <span className="block text-xs font-semibold text-[#181D17]">
                  Price Per Person
                </span>
                <div className="flex items-center gap-2">
                  <select
                    aria-label="Offer price currency"
                    value={priceCurrency}
                    onChange={(e) => setPriceCurrency(e.target.value as CurrencyCode)}
                    className="min-h-[40px] px-2.5 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-xs font-semibold text-[#181D17]"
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
                    value={priceText}
                    onChange={(e) => setPriceText(sanitizeMoneyInput(e.target.value))}
                    placeholder="e.g. 250"
                    className="flex-1 min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] text-xs sm:text-sm tabular-nums text-[#181D17] focus:outline-none focus:border-[#2E502B]"
                  />
                </div>
              </div>

              <label className="space-y-1">
                <span className="block text-xs font-semibold text-[#181D17]">
                  Duration Display Label
                </span>
                <input
                  type="text"
                  value={durationLabel}
                  onChange={(e) => setDurationLabel(e.target.value)}
                  placeholder="e.g. 2 Days / 1 Night"
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] text-xs sm:text-sm text-[#181D17] focus:outline-none focus:border-[#2E502B]"
                />
              </label>
            </div>

            {/* Pickup Points Builder */}
            <div className="space-y-2 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#181D17]">
                <Navigation className="w-3.5 h-3.5 text-[#2E502B]" aria-hidden="true" />
                <span>Pickup Points</span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {PICKUP_PRESETS.map((preset) => {
                  const exists = pickupPoints.some(
                    (p) => p.toLowerCase() === preset.toLowerCase()
                  );
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() =>
                        exists
                          ? setPickupPoints((prev) =>
                              prev.filter((p) => p.toLowerCase() !== preset.toLowerCase())
                            )
                          : addPickupPoint(preset)
                      }
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer ${
                        exists
                          ? 'bg-[#2E502B] text-white border-[#2E502B]'
                          : 'bg-white text-[#3B4539] border-[#DCE3D9] hover:bg-[#EDF1EB]'
                      }`}
                    >
                      {exists ? `✓ ${preset}` : `+ ${preset}`}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={pickupInput}
                  onChange={(e) => setPickupInput(e.target.value)}
                  onKeyDown={handlePickupKeyDown}
                  placeholder="Add custom pickup point..."
                  className="flex-1 min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs text-[#181D17] focus:outline-none focus:border-[#2E502B]"
                />
                <button
                  type="button"
                  onClick={() => addPickupPoint(pickupInput)}
                  className="min-h-[38px] px-3 rounded-xl bg-[#2B302A] text-white text-xs font-semibold cursor-pointer"
                >
                  Add
                </button>
              </div>

              {pickupPoints.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {pickupPoints.map((pt, idx) => (
                    <span
                      key={`${pt}-${idx}`}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-[#DCE3D9] text-[11px] font-medium text-[#181D17]"
                    >
                      <span>{pt}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setPickupPoints((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label={`Remove pickup ${pt}`}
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
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#181D17] flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-[#2E502B]" aria-hidden="true" />
                  <span>Cover Image</span>
                </span>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DCE3D9] bg-[#F8FAF7] hover:bg-[#EDF1EB] text-[11px] font-semibold text-[#181D17] cursor-pointer">
                  <Upload className="w-3 h-3" aria-hidden="true" />
                  <span>Upload Image</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageFile}
                    className="sr-only"
                  />
                </label>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {GALLERY_PRESETS.slice(0, 6).map((preset) => (
                  <button
                    key={preset.url}
                    type="button"
                    onClick={() => setImageUrl(preset.url)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer ${
                      imageUrl === preset.url
                        ? 'bg-[#2B302A] text-white border-[#2B302A]'
                        : 'bg-white text-[#3B4539] border-[#DCE3D9] hover:bg-[#F8FAF7]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1">
                <span className="block text-xs font-semibold text-[#181D17]">
                  Summary
                </span>
                <textarea
                  rows={3}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Describe the trip offer, schedule, and what makes this organiser special..."
                  className="w-full p-3 rounded-xl border border-[#DCE3D9] text-xs sm:text-sm text-[#181D17] focus:outline-none focus:border-[#2E502B]"
                />
              </label>

              <label className="space-y-1">
                <span className="block text-xs font-semibold text-[#181D17]">
                  Included Highlights (one per line)
                </span>
                <textarea
                  rows={3}
                  value={highlightsText}
                  onChange={(e) => setHighlightsText(e.target.value)}
                  placeholder={'Return boat transfer\nMeals & beachfront stay\nGuided excursion'}
                  className="w-full p-3 rounded-xl border border-[#DCE3D9] text-xs sm:text-sm text-[#181D17] focus:outline-none focus:border-[#2E502B]"
                />
              </label>
            </div>

            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="w-4 h-4 accent-[#2E502B]"
              />
              <span className="text-xs font-semibold text-[#181D17]">
                Show this offer to signed-in travelers
              </span>
            </label>
          </div>

          <div className="pt-4 border-t border-[#DCE3D9] flex flex-wrap items-center justify-between gap-3">
            <div>
              {editingOffer && onDeleteOffer && (
                confirmDelete ? (
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={handleDelete}
                      className="min-h-[40px] px-3.5 rounded-xl bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                    >
                      {deleting ? 'Deleting...' : 'Confirm Delete'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] text-xs font-semibold text-[#3B4539] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-xs font-semibold text-[#991B1B] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Delete Offer</span>
                  </button>
                )
              )}
            </div>

            <div className="flex items-center gap-2.5 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] px-4 rounded-xl border border-[#DCE3D9] text-xs font-semibold text-[#3B4539] hover:bg-[#F8FAF7] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="safari-btn-hover min-h-[42px] px-5 rounded-xl bg-[#2B302A] hover:bg-[#1E221D] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {submitting
                  ? 'Saving...'
                  : editingOffer
                  ? 'Save Offer Changes'
                  : 'Publish Organiser Offer'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
