import { Image as ImageIcon, Minus, Plus, Trash2, Upload, X } from 'lucide-react';
import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import {
  ADVENTURE_CATEGORIES,
  BEACH_CATEGORIES,
  CURRENCY_CONFIG,
  CURRENCY_LIST,
  GALLERY_PRESETS,
  UGANDA_BEACH_NAMES,
  UgandaBeachDirectoryItem,
  convertFromUsd,
  formatMoney,
} from '../data/safariData';
import { UgandaBeachSelector, findDirectoryUgandaBeach } from './UgandaBeachSelector';
import {
  CurrencyCode,
  ItineraryDay,
  PackageType,
  SafariCategory,
  SafariPackage,
} from '../types/safari';

interface PackageEditorModalProps {
  isOpen: boolean;
  initialType: PackageType;
  editingPackage: SafariPackage | null;
  prefillBeach?: UgandaBeachDirectoryItem | null;
  currency: CurrencyCode;
  currencyRates: Record<CurrencyCode, number>;
  onClose: () => void;
  onSavePackage: (pkg: SafariPackage) => void;
  onDeletePackage: (id: string) => void;
}

const EAST_AFRICA_COUNTRIES = ['Uganda', 'Tanzania', 'Kenya', 'Rwanda'];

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

function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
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

function syncItineraryDays(
  current: ItineraryDay[],
  targetDays: number,
  pkgType: PackageType
): ItineraryDay[] {
  const safeCount = Math.max(0, Math.min(30, targetDays));
  if (safeCount < 2) return current;
  const next = [...current];
  while (next.length < safeCount) {
    const dayNum = next.length + 1;
    next.push({
      day: dayNum,
      title: '',
      summary: '',
      camp: pkgType === 'trip' ? '' : 'Bush Camp',
    });
  }
  return next.slice(0, safeCount).map((d, idx) => ({ ...d, day: idx + 1 }));
}

export function PackageEditorModal({
  isOpen,
  initialType,
  editingPackage,
  prefillBeach = null,
  currency,
  currencyRates,
  onClose,
  onSavePackage,
  onDeletePackage,
}: PackageEditorModalProps) {
  const [packageType, setPackageType] = useState<PackageType>(initialType);
  const [title, setTitle] = useState('');
  const [country, setCountry] = useState('Uganda');
  const [region, setRegion] = useState('');
  const [category, setCategory] = useState<SafariCategory>('Savanna Camping');
  const [durationDaysText, setDurationDaysText] = useState('1');
  const [guestsText, setGuestsText] = useState('');
  const [priceCurrency, setPriceCurrency] = useState<CurrencyCode>(currency);
  const [priceText, setPriceText] = useState('');
  const [bestSeason, setBestSeason] = useState('Year-round');
  const [imageUrl, setImageUrl] = useState(GALLERY_PRESETS[0].url);
  const [summary, setSummary] = useState('');
  const [includedText, setIncludedText] = useState('');
  const [itinerary, setItinerary] = useState<ItineraryDay[]>([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [customBeachMode, setCustomBeachMode] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setConfirmDelete(false);

    if (editingPackage) {
      const editCurrency = editingPackage.priceCurrency ?? currency;
      const convertedAmount = convertFromUsd(
        editingPackage.pricePerPersonUsd,
        editCurrency,
        currencyRates
      );
      const exactSavedAmount =
        editingPackage.priceCurrency === editCurrency &&
        typeof editingPackage.priceAmount === 'number' &&
        Math.abs(convertedAmount - editingPackage.priceAmount) <= 2
          ? editingPackage.priceAmount
          : convertedAmount;

      setPackageType(editingPackage.packageType);
      setTitle(editingPackage.title);
      setCountry(editingPackage.country);
      setRegion(editingPackage.region);
      setCategory(editingPackage.category);
      const safeDays = Math.max(1, editingPackage.durationDays || 1);
      setDurationDaysText(String(safeDays));
      setGuestsText(editingPackage.maxGuests > 0 ? String(editingPackage.maxGuests) : '');
      setPriceCurrency(editCurrency);
      setPriceText(exactSavedAmount > 0 ? String(exactSavedAmount) : '');
      setBestSeason(editingPackage.bestSeason);
      setImageUrl(editingPackage.imageUrl);
      setSummary(editingPackage.summary);
      setIncludedText(editingPackage.included.join('\n'));
      setCustomBeachMode(
        editingPackage.packageType === 'trip' && !findDirectoryUgandaBeach(editingPackage.title)
      );
      setItinerary(
        safeDays >= 2
          ? syncItineraryDays(editingPackage.itinerary, safeDays, editingPackage.packageType)
          : editingPackage.itinerary
      );
    } else if (prefillBeach) {
      setPackageType('trip');
      setTitle(prefillBeach.name);
      setCountry('Uganda');
      setRegion(prefillBeach.location);
      setCategory(prefillBeach.regionCategory);
      setDurationDaysText('1');
      setGuestsText('');
      setPriceCurrency(currency);
      setPriceText('');
      setBestSeason('Year-round');
      setImageUrl('');
      setSummary('');
      setIncludedText('');
      setCustomBeachMode(false);
      setItinerary([]);
    } else {
      const isTrip = initialType === 'trip';
      setPackageType(initialType);
      setTitle('');
      setCountry('Uganda');
      setRegion('');
      setCategory(isTrip ? '' : 'Savanna Camping');
      setDurationDaysText(isTrip ? '1' : '5');
      setGuestsText(isTrip ? '' : '8');
      setPriceCurrency(currency);
      setPriceText(isTrip ? '' : String(convertFromUsd(1850, currency, currencyRates)));
      setBestSeason('Year-round');
      setImageUrl(isTrip ? '' : GALLERY_PRESETS[2].url);
      setSummary('');
      setIncludedText(
        isTrip
          ? ''
          : '4x4 safari cruiser with guide\nNational park conservation fees\nFull-board bush camp meals'
      );
      setCustomBeachMode(false);
      setItinerary(
        isTrip
          ? []
          : syncItineraryDays(
              [
                {
                  day: 1,
                  title: 'Departure & Trail Arrival',
                  summary: 'Scenic transfer to camp with afternoon wildlife drive.',
                  camp: 'Savanna Tented Camp',
                },
              ],
              5,
              'adventure'
            )
      );
    }
  }, [isOpen, initialType, editingPackage, prefillBeach, currency, currencyRates]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const parsedDays = Math.max(1, parseInt(durationDaysText, 10) || 1);
  const parsedPriceAmount = Number(priceText) || 0;
  const activeRate =
    currencyRates[priceCurrency] || CURRENCY_CONFIG[priceCurrency]?.rateFromUsd || 1;
  const computedUsd =
    priceCurrency === 'USD'
      ? parsedPriceAmount
      : Number((parsedPriceAmount / activeRate).toFixed(6));

  const handleTypeSwitch = (next: PackageType) => {
    setPackageType(next);
    if (next === 'trip') {
      setCountry('Uganda');
      if (ADVENTURE_CATEGORIES.includes(category as (typeof ADVENTURE_CATEGORIES)[number])) {
        setCategory('');
      }
      if (!editingPackage) {
        setTitle('');
        setRegion('');
        setDurationDaysText('1');
        setGuestsText('');
        setPriceText('');
        setIncludedText('');
        setImageUrl('');
        setCustomBeachMode(false);
      } else {
        setCustomBeachMode(!findDirectoryUgandaBeach(title));
      }
    } else {
      setCustomBeachMode(false);
      if (!ADVENTURE_CATEGORIES.includes(category as (typeof ADVENTURE_CATEGORIES)[number])) {
        setCategory('Savanna Camping');
      }
      if (!editingPackage) {
        setDurationDaysText('5');
        setGuestsText('8');
        setPriceText(String(convertFromUsd(1850, priceCurrency, currencyRates)));
        setImageUrl(GALLERY_PRESETS[2].url);
        setItinerary((prev) => syncItineraryDays(prev, 5, 'adventure'));
      }
    }
  };

  const handleDaysChange = (raw: string) => {
    const cleaned = sanitizeWholeNumberInput(raw);
    setDurationDaysText(cleaned);
    const num = parseInt(cleaned, 10);
    if (Number.isFinite(num) && num >= 2) {
      setItinerary((prev) => syncItineraryDays(prev, num, packageType));
    }
  };

  const handleDaysStep = (delta: number) => {
    const nextDays = Math.max(1, Math.min(30, parsedDays + delta));
    setDurationDaysText(String(nextDays));
    if (nextDays >= 2) {
      setItinerary((prev) => syncItineraryDays(prev, nextDays, packageType));
    }
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    setErrorMsg('');
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setImageUrl(dataUrl);
    } catch {
      setErrorMsg('Could not process that image file. Please try a JPG or PNG.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleAddDay = () => {
    setItinerary((prev) => {
      const next = [
        ...prev,
        {
          day: prev.length + 1,
          title: '',
          summary: '',
          camp: packageType === 'trip' ? '' : 'Bush Camp',
        },
      ];
      setDurationDaysText(String(Math.max(2, next.length)));
      return next;
    });
  };

  const handleUpdateDay = (idx: number, field: keyof ItineraryDay, value: string) => {
    setItinerary((prev) =>
      prev.map((d, i) => (i === idx ? { ...d, [field]: value } : d))
    );
  };

  const handleRemoveDay = (idx: number) => {
    setItinerary((prev) => {
      const next = prev
        .filter((_, i) => i !== idx)
        .map((d, i) => ({ ...d, day: i + 1 }));
      setDurationDaysText(String(Math.max(1, next.length)));
      return next;
    });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setErrorMsg(
        packageType === 'trip'
          ? 'Please search and select a beach from available beaches, or type custom beach details if not listed.'
          : 'Please enter an adventure title.'
      );
      return;
    }

    const cleanCategory = category.trim();
    if (!cleanCategory) {
      setErrorMsg('Please write the beach region.');
      return;
    }

    const cleanRegion = region.trim();
    if (packageType === 'trip' && !cleanRegion) {
      setErrorMsg('Please enter the beach location.');
      return;
    }

    if (!priceText.trim() || !Number.isFinite(parsedPriceAmount) || parsedPriceAmount <= 0) {
      setErrorMsg('Please enter a valid price per person.');
      return;
    }

    const cleanSummary =
      summary.trim() ||
      (packageType === 'trip'
        ? `Lakeside beach trip at ${cleanTitle} in ${cleanRegion}.`
        : `Guided East African safari adventure in ${country}.`);

    const includedList = includedText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    const parsedGuests = parseInt(guestsText, 10);
    const finalGuests = Number.isFinite(parsedGuests) && parsedGuests > 0 ? parsedGuests : 0;

    const finalItinerary: ItineraryDay[] =
      parsedDays <= 1
        ? []
        : syncItineraryDays(itinerary, parsedDays, packageType).map((step, idx) => ({
            day: idx + 1,
            title: step.title.trim() || `Day ${idx + 1}`,
            summary: step.summary.trim() || cleanSummary,
            camp: step.camp.trim() || (packageType === 'trip' ? cleanRegion : 'Bush Camp'),
          }));

    const payload: SafariPackage = {
      id:
        editingPackage?.id ??
        `${packageType === 'trip' ? 'trip' : 'pkg'}_${Date.now().toString(36)}`,
      packageType,
      title: cleanTitle,
      country: packageType === 'trip' ? 'Uganda' : country,
      region: cleanRegion || country,
      category: cleanCategory,
      durationDays: parsedDays,
      maxGuests: finalGuests,
      pricePerPersonUsd: Math.max(0.01, computedUsd),
      priceCurrency,
      priceAmount: parsedPriceAmount,
      bestSeason: bestSeason.trim() || 'Year-round',
      imageUrl: imageUrl.trim(),
      imageAlt: `${cleanTitle} in ${packageType === 'trip' ? cleanRegion : country}`,
      summary: cleanSummary,
      included:
        includedList.length > 0
          ? includedList
          : packageType === 'trip'
          ? []
          : ['Local guide & transfers', 'Accommodation & meals'],
      itinerary: finalItinerary,
    };

    onSavePackage(payload);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pkg-editor-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
    >
      <div className="w-full max-w-2xl max-h-[92vh] flex flex-col bg-white border border-[#DCE3D9] rounded-t-3xl sm:rounded-2xl shadow-xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 sm:px-6 py-4 border-b border-[#EDF1EB]">
          <div>
            <h2 id="pkg-editor-title" className="font-display text-xl font-bold text-[#181D17]">
              {editingPackage
                ? `Edit ${packageType === 'trip' ? 'Uganda Beach Trip' : 'East Africa Adventure'}`
                : packageType === 'trip'
                ? 'Add Any Uganda Beach'
                : 'Add Any East Africa Adventure'}
            </h2>
            <p className="text-xs text-[#5A6657] mt-0.5">
              Customize destination details, currency, pricing, activities, and cover photo.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close package editor"
            className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-xl text-[#5A6657] hover:bg-[#EDF1EB] hover:text-[#181D17] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
          {errorMsg && (
            <p
              role="alert"
              className="text-xs font-semibold text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3.5 py-2.5"
            >
              {errorMsg}
            </p>
          )}

          {/* Type Selector */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#EDF1EB] rounded-xl">
            <button
              type="button"
              onClick={() => handleTypeSwitch('adventure')}
              className={`py-2 px-3 min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                packageType === 'adventure'
                  ? 'bg-white text-[#181D17] shadow-xs'
                  : 'text-[#525E4F] hover:text-[#181D17]'
              }`}
            >
              East Africa Adventure
            </button>
            <button
              type="button"
              onClick={() => handleTypeSwitch('trip')}
              className={`py-2 px-3 min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                packageType === 'trip'
                  ? 'bg-white text-[#181D17] shadow-xs'
                  : 'text-[#525E4F] hover:text-[#181D17]'
              }`}
            >
              Uganda Beach Trip
            </button>
          </div>

          {/* Cover Photo Picker & Upload */}
          <div className="rounded-2xl border border-[#DCE3D9] bg-[#F8FAF7] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#181D17] inline-flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-[#4A6B47]" />
                <span>Cover Image</span>
              </span>
              <label className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-xl bg-[#2B302A] hover:bg-[#1E221D] text-white text-xs font-semibold transition-colors cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingImage ? 'Uploading...' : 'Upload Photo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="sr-only"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-center">
              <div className="sm:col-span-5 aspect-[4/3] rounded-xl overflow-hidden bg-[#EDF1EB] border border-[#DCE3D9] flex items-center justify-center">
                {imageUrl.trim() ? (
                  <img
                    src={imageUrl}
                    alt="Preview"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="p-3 text-center space-y-1">
                    <ImageIcon className="w-6 h-6 text-[#4A6B47] mx-auto" aria-hidden="true" />
                    <p className="text-[11px] font-medium text-[#5A6657]">
                      No photo yet — upload your own beach image or paste URL
                    </p>
                  </div>
                )}
              </div>

              <div className="sm:col-span-7 space-y-2.5">
                <div>
                  <label htmlFor="pkg-img-url" className="block text-[11px] font-medium text-[#5A6657] mb-1">
                    Or paste image URL
                  </label>
                  <input
                    id="pkg-img-url"
                    type="text"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://... or /src/assets/..."
                    className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs text-[#181D17]"
                  />
                </div>

                <div>
                  <span className="block text-[11px] font-medium text-[#5A6657] mb-1">
                    Quick presets
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {GALLERY_PRESETS.map((preset) => (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => setImageUrl(preset.url)}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                          imageUrl === preset.url
                            ? 'bg-[#EDF3EB] border-[#4A6B47] text-[#1F3A1D]'
                            : 'bg-white border-[#DCE3D9] text-[#4C5849] hover:bg-[#EDF1EB]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Core Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {packageType === 'trip' ? (
              <>
                <div className="sm:col-span-2">
                  <UgandaBeachSelector
                    label="Search Available Uganda Beaches"
                    selectedTitle={title}
                    selectedLocation={region}
                    selectedRegionCategory={category}
                    customMode={customBeachMode}
                    onSetCustomMode={setCustomBeachMode}
                    onSelectBeach={(beach) => {
                      setTitle(beach.name);
                      setRegion(beach.location);
                      setCategory(beach.regionCategory);
                      setCountry('Uganda');
                    }}
                    onClearSelection={() => {
                      setTitle('');
                      setRegion('');
                      setCategory('');
                    }}
                    onPrefillCustomTitle={(typed) => setTitle(typed)}
                    renderCustomFields={() => (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="sm:col-span-2">
                          <label htmlFor="pkg-title" className="block text-xs font-semibold text-[#2B302A] mb-1.5">
                            Beach Name / Trip Title
                          </label>
                          <input
                            id="pkg-title"
                            type="text"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="e.g. Banda Island White Sands"
                            className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-sm text-[#181D17] focus:bg-white"
                          />
                        </div>

                        <div>
                          <label htmlFor="pkg-cat" className="block text-xs font-semibold text-[#2B302A] mb-1.5">
                            Beach Region
                          </label>
                          <input
                            id="pkg-cat"
                            type="text"
                            list="beach-region-suggestions"
                            value={category}
                            onChange={(e) => setCategory(e.target.value)}
                            placeholder="Write beach region (e.g. Entebbe, Ssese Islands)"
                            className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-sm text-[#181D17] focus:bg-white"
                          />
                          <datalist id="beach-region-suggestions">
                            {BEACH_CATEGORIES.map((cat) => (
                              <option key={cat} value={cat} />
                            ))}
                          </datalist>
                        </div>

                        <div>
                          <label htmlFor="pkg-region" className="block text-xs font-semibold text-[#2B302A] mb-1.5">
                            Beach Location
                          </label>
                          <input
                            id="pkg-region"
                            type="text"
                            list="uganda-beach-locations"
                            value={region}
                            onChange={(e) => setRegion(e.target.value)}
                            placeholder="Write beach location (e.g. Bugala Island, Kalangala)"
                            className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-sm text-[#181D17] focus:bg-white"
                          />
                          <datalist id="uganda-beach-locations">
                            {UGANDA_BEACH_NAMES.map((beach) => (
                              <option key={beach} value={beach} />
                            ))}
                          </datalist>
                        </div>
                      </div>
                    )}
                  />
                </div>

                <div>
                  <label htmlFor="pkg-ug" className="block text-xs font-semibold text-[#2B302A] mb-1.5">
                    Country
                  </label>
                  <input
                    id="pkg-ug"
                    type="text"
                    value="Uganda"
                    disabled
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE3D9] bg-[#EDF1EB] text-sm font-semibold text-[#4C5849]"
                  />
                </div>
              </>
            ) : (
              <>
                <div className="sm:col-span-2">
                  <label htmlFor="pkg-title" className="block text-xs font-semibold text-[#2B302A] mb-1.5">
                    Adventure Title
                  </label>
                  <input
                    id="pkg-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Kidepo Valley Wilderness & Karamoja Camp"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-sm text-[#181D17] focus:bg-white"
                  />
                </div>

                <div>
                  <label htmlFor="pkg-country" className="block text-xs font-semibold text-[#2B302A] mb-1.5">
                    East Africa Country
                  </label>
                  <select
                    id="pkg-country"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-sm text-[#181D17]"
                  >
                    {EAST_AFRICA_COUNTRIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="pkg-cat" className="block text-xs font-semibold text-[#2B302A] mb-1.5">
                    Adventure Style
                  </label>
                  <select
                    id="pkg-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as SafariCategory)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-sm text-[#181D17]"
                  >
                    {ADVENTURE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="pkg-region" className="block text-xs font-semibold text-[#2B302A] mb-1.5">
                    Park / Region
                  </label>
                  <input
                    id="pkg-region"
                    type="text"
                    value={region}
                    onChange={(e) => setRegion(e.target.value)}
                    placeholder="e.g. Kidepo Valley NP"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-sm text-[#181D17] focus:bg-white"
                  />
                </div>
              </>
            )}

            <div>
              <label htmlFor="pkg-season" className="block text-xs font-semibold text-[#2B302A] mb-1.5">
                Best Season
              </label>
              <input
                id="pkg-season"
                type="text"
                value={bestSeason}
                onChange={(e) => setBestSeason(e.target.value)}
                placeholder="Year-round or Jun – Sep"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-sm text-[#181D17] focus:bg-white"
              />
            </div>
          </div>

          {/* Days, Guests & Currency-Selectable Price */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-3">
              <label htmlFor="pkg-days" className="block text-xs font-semibold text-[#2B302A] mb-1.5">
                Number of Days
              </label>
              <div className="flex items-center rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] overflow-hidden">
                <button
                  type="button"
                  onClick={() => handleDaysStep(-1)}
                  disabled={parsedDays <= 1}
                  aria-label="Decrease days"
                  className="min-h-[44px] px-2.5 text-[#5A6657] hover:bg-[#EDF1EB] hover:text-[#181D17] disabled:opacity-40 cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <input
                  id="pkg-days"
                  type="text"
                  inputMode="numeric"
                  value={durationDaysText}
                  onChange={(e) => handleDaysChange(e.target.value)}
                  onBlur={() => {
                    if (!durationDaysText) setDurationDaysText('1');
                  }}
                  placeholder="1"
                  className="w-full min-h-[44px] px-2 bg-transparent text-center text-sm font-mono tabular-nums text-[#181D17] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleDaysStep(1)}
                  aria-label="Increase days"
                  className="min-h-[44px] px-2.5 text-[#5A6657] hover:bg-[#EDF1EB] hover:text-[#181D17] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="pkg-guests" className="block text-xs font-semibold text-[#2B302A] mb-1.5">
                Number of Guests
              </label>
              <input
                id="pkg-guests"
                type="text"
                inputMode="numeric"
                value={guestsText}
                onChange={(e) => setGuestsText(sanitizeWholeNumberInput(e.target.value))}
                placeholder="Any (e.g. 15)"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-sm font-mono tabular-nums text-[#181D17] focus:bg-white"
              />
            </div>

            <div className="sm:col-span-6">
              <label htmlFor="pkg-price" className="block text-xs font-semibold text-[#2B302A] mb-1.5">
                Price per Person ({priceCurrency})
              </label>
              <div className="flex items-stretch gap-2">
                <select
                  aria-label="Select price currency"
                  value={priceCurrency}
                  onChange={(e) => setPriceCurrency(e.target.value as CurrencyCode)}
                  className="min-h-[44px] px-3 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-xs font-semibold text-[#181D17] cursor-pointer"
                >
                  {CURRENCY_LIST.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </select>
                <input
                  id="pkg-price"
                  type="text"
                  inputMode="decimal"
                  value={priceText}
                  onChange={(e) => setPriceText(sanitizeMoneyInput(e.target.value))}
                  placeholder={priceCurrency === 'UGX' ? 'e.g. 150000' : 'Enter amount'}
                  className="flex-1 min-w-0 min-h-[44px] px-3.5 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-sm font-mono tabular-nums text-[#181D17] focus:bg-white"
                />
              </div>
              {parsedPriceAmount > 0 && (
                <p className="mt-1 text-[11px] text-[#2E502B] font-mono tabular-nums">
                  {priceCurrency !== 'USD'
                    ? `≈ $${computedUsd.toLocaleString('en-US', { maximumFractionDigits: 2 })} USD`
                    : currency !== 'USD'
                    ? `≈ ${formatMoney(computedUsd, currency, currencyRates)} (${CURRENCY_CONFIG[currency].code})`
                    : ''}
                </p>
              )}
            </div>
          </div>

          {/* Activities / Description */}
          <div>
            <label htmlFor="pkg-summary" className="block text-xs font-semibold text-[#2B302A] mb-1.5">
              {parsedDays === 1
                ? "What's Going to Happen (1-Day Activities & Plan)"
                : 'Description & Overview'}
            </label>
            <textarea
              id="pkg-summary"
              rows={parsedDays === 1 ? 3 : 2}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder={
                parsedDays === 1
                  ? 'Write everything planned for this 1-day trip (e.g. boat ride, swimming, beach games, lunch, sunset bonfire)...'
                  : 'Describe what makes this beach trip or adventure special...'
              }
              className="w-full p-3 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-sm text-[#181D17] focus:bg-white"
            />
          </div>

          <div>
            <label htmlFor="pkg-inc" className="block text-xs font-semibold text-[#2B302A] mb-1.5">
              What&apos;s Included (one per line)
            </label>
            <textarea
              id="pkg-inc"
              rows={3}
              value={includedText}
              onChange={(e) => setIncludedText(e.target.value)}
              placeholder={'Transport / boat transfer\nEntry fees & beach games\nLunch & refreshments'}
              className="w-full p-3 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-xs text-[#181D17] focus:bg-white"
            />
          </div>

          {/* Itinerary Builder — Shown ONLY when Number of Days is 2 and above */}
          {parsedDays >= 2 && (
            <div className="pt-2 border-t border-[#EDF1EB] space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-[#181D17]">
                    Itinerary Days ({itinerary.length})
                  </span>
                  <p className="text-[11px] text-[#5A6657]">
                    Add what&apos;s going to happen on each day of the {parsedDays}-day trip.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddDay}
                  className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg bg-[#EDF1EB] hover:bg-[#DCE5D9] text-xs font-semibold text-[#181D17] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Day</span>
                </button>
              </div>

              {itinerary.map((step, idx) => (
                <div
                  key={`day-${step.day}-${idx}`}
                  className="p-3 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#2E502B] shrink-0">
                      Day {step.day}
                    </span>
                    <input
                      type="text"
                      value={step.title}
                      onChange={(e) => handleUpdateDay(idx, 'title', e.target.value)}
                      placeholder={`Day ${step.day} title (e.g. Arrival & Beach Games)`}
                      className="flex-1 min-h-[36px] px-2.5 rounded-lg border border-[#DCE3D9] bg-white text-xs font-semibold text-[#181D17]"
                    />
                    <input
                      type="text"
                      value={step.camp}
                      onChange={(e) => handleUpdateDay(idx, 'camp', e.target.value)}
                      placeholder={packageType === 'trip' ? 'Spot / Stay' : 'Camp / Stay'}
                      className="w-36 min-h-[36px] px-2.5 rounded-lg border border-[#DCE3D9] bg-white text-xs text-[#4C5849]"
                    />
                    {itinerary.length > 2 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveDay(idx)}
                        aria-label={`Remove day ${step.day}`}
                        className="inline-flex items-center justify-center min-h-[34px] min-w-[34px] rounded-lg text-[#5A6657] hover:text-[#B91C1C] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={2}
                    value={step.summary}
                    onChange={(e) => handleUpdateDay(idx, 'summary', e.target.value)}
                    placeholder={`Write what's going to happen on Day ${step.day}...`}
                    className="w-full p-2.5 rounded-lg border border-[#DCE3D9] bg-white text-xs text-[#4C5849]"
                  />
                </div>
              ))}
            </div>
          )}

          {/* Footer Actions */}
          <div className="pt-3 border-t border-[#EDF1EB] flex flex-wrap items-center justify-between gap-3">
            {editingPackage ? (
              confirmDelete ? (
                <div className="inline-flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onDeletePackage(editingPackage.id)}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold cursor-pointer"
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] text-xs font-medium text-[#5A6657] cursor-pointer"
                  >
                    Keep
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl border border-[#DCE3D9] text-xs font-medium text-[#5A6657] hover:text-[#B91C1C] hover:border-[#FECACA] hover:bg-[#FEF2F2] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              )
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 rounded-xl border border-[#DCE3D9] text-sm font-medium text-[#2B302A] hover:bg-[#EDF1EB] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-xl bg-[#2B302A] hover:bg-[#1E221D] text-white text-sm font-medium transition-colors cursor-pointer"
              >
                {editingPackage ? 'Save Changes' : packageType === 'trip' ? 'Add Beach Trip' : 'Add Adventure'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
