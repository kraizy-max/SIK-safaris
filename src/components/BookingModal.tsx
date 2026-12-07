import { AlertTriangle, ArrowRight, Building2, Check, ChevronDown, Compass, MapPin, Search, Star, X } from 'lucide-react';
import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  CAMP_TIER_MULTIPLIER,
  CURRENCY_LIST,
  createBookingReference,
  formatMoney,
} from '../data/safariData';
import {
  CampTier,
  CurrencyCode,
  OwnerPricingConfig,
  PackageType,
  SafariPackage,
  TravelerProfile,
  TripBooking,
  TripReview,
} from '../types/safari';

interface BookingModalProps {
  mode: 'itinerary' | 'book' | null;
  packages: SafariPackage[];
  selectedPackage: SafariPackage | null;
  traveler: TravelerProfile | null;
  currency: CurrencyCode;
  pricingConfig: OwnerPricingConfig;
  reviews?: TripReview[];
  activeInviteCode?: string;
  bookings?: TripBooking[];
  onChangeCurrency: (currency: CurrencyCode) => void;
  onClose: () => void;
  onSwitchToBook: (pkg: SafariPackage) => void;
  onConfirmBooking: (booking: TripBooking, options?: { payNow?: boolean }) => void;
  onReportOrganizerViolation?: (
    organizerId: string,
    payload: { reason: string; tripTitle?: string }
  ) => Promise<void>;
}

const CAMP_TIERS: CampTier[] = ['Bush Canvas', 'Signature Tented', 'Private Fly-Camp'];

export function BookingModal({
  mode,
  packages,
  selectedPackage,
  traveler,
  currency,
  pricingConfig,
  reviews = [],
  activeInviteCode = '',
  bookings = [],
  onChangeCurrency,
  onClose,
  onSwitchToBook,
  onConfirmBooking,
  onReportOrganizerViolation,
}: BookingModalProps) {
  const [modalType, setModalType] = useState<PackageType>('adventure');
  const [packageId, setPackageId] = useState<string>(
    selectedPackage?.id ?? packages[0]?.id ?? ''
  );
  const [pkgPickerOpen, setPkgPickerOpen] = useState(false);
  const [pkgSearch, setPkgSearch] = useState('');
  const pkgPickerRef = useRef<HTMLDivElement | null>(null);
  const [departureDate, setDepartureDate] = useState('2027-02-12');
  const [guests, setGuests] = useState(2);
  const [campTier, setCampTier] = useState<CampTier>('Bush Canvas');
  const [travelerName, setTravelerName] = useState(traveler?.name ?? '');
  const [travelerEmail, setTravelerEmail] = useState(traveler?.email ?? '');
  const [travelerPhone, setTravelerPhone] = useState(traveler?.phone ?? '');
  const [travelerWhatsapp, setTravelerWhatsapp] = useState(traveler?.whatsapp ?? '');
  const [inviteCodeUsed, setInviteCodeUsed] = useState(activeInviteCode);
  const [specialRequests, setSpecialRequests] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportSending, setReportSending] = useState(false);
  const [reportFeedback, setReportFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const lastInitKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!mode) {
      lastInitKeyRef.current = null;
      return;
    }
    const initKey = `${mode}:${selectedPackage?.id ?? ''}`;
    if (lastInitKeyRef.current === initKey) {
      return;
    }
    lastInitKeyRef.current = initKey;

    setErrorMsg('');
    setPkgPickerOpen(false);
    setPkgSearch('');
    setReportOpen(false);
    setReportReason('');
    setReportFeedback(null);
    setInviteCodeUsed(activeInviteCode || '');
    const targetPkg = selectedPackage ?? packages[0];
    if (targetPkg) {
      setModalType(targetPkg.packageType);
      setPackageId(targetPkg.id);
      if (/^\d{4}-\d{2}-\d{2}$/.test(targetPkg.bestSeason)) {
        setDepartureDate(targetPkg.bestSeason);
      }
    }
    if (traveler) {
      setTravelerName(traveler.name);
      setTravelerEmail(traveler.email);
      setTravelerPhone(traveler.phone ?? '');
      setTravelerWhatsapp(traveler.whatsapp ?? '');
    }
  }, [mode, selectedPackage, packages, traveler, activeInviteCode]);

  useEffect(() => {
    if (!mode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (pkgPickerOpen) {
          setPkgPickerOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, pkgPickerOpen, onClose]);

  useEffect(() => {
    if (!pkgPickerOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (pkgPickerRef.current && !pkgPickerRef.current.contains(event.target as Node)) {
        setPkgPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [pkgPickerOpen]);

  if (!mode) return null;

  const filteredModalPackages = packages.filter((p) => p.packageType === modalType);
  const pkgSearchQuery = pkgSearch.trim().toLowerCase();
  const searchablePackages = pkgSearchQuery
    ? packages.filter((p) => {
        const typeLabel = p.packageType === 'trip' ? 'beach trip uganda' : 'safari adventure';
        const orgLabel = (p.organizerName ?? 'sik safaris').toLowerCase();
        return (
          p.title.toLowerCase().includes(pkgSearchQuery) ||
          p.country.toLowerCase().includes(pkgSearchQuery) ||
          p.region.toLowerCase().includes(pkgSearchQuery) ||
          p.category.toLowerCase().includes(pkgSearchQuery) ||
          orgLabel.includes(pkgSearchQuery) ||
          typeLabel.includes(pkgSearchQuery)
        );
      })
    : filteredModalPackages;

  const activePkg =
    packages.find((p) => p.id === packageId) ??
    (selectedPackage && selectedPackage.id === packageId ? selectedPackage : undefined) ??
    filteredModalPackages[0] ??
    selectedPackage ??
    packages[0];

  const isTripSelected = modalType === 'trip' || activePkg.packageType === 'trip';
  const tierExtra = isTripSelected
    ? 0
    : pricingConfig.tierExtraUsd[campTier] ?? CAMP_TIER_MULTIPLIER[campTier].extraPerPerson;
  const perPersonRate = activePkg.pricePerPersonUsd + tierExtra;
  const totalUsd = perPersonRate * Math.max(1, guests);
  const bookedGuestsForPkg = bookings
    .filter((b) => b.packageId === activePkg.id && b.status !== 'Cancelled')
    .reduce((sum, b) => sum + Math.max(1, b.guests || 1), 0);
  const spotsLeftForPkg =
    activePkg.maxGuests > 0 ? Math.max(0, activePkg.maxGuests - bookedGuestsForPkg) : undefined;

  const handleModalTypeSwitch = (nextType: PackageType) => {
    setModalType(nextType);
    if (nextType === 'trip') {
      setCampTier('Bush Canvas');
    }
    const firstMatch = packages.find((p) => p.packageType === nextType);
    if (firstMatch) setPackageId(firstMatch.id);
  };

  const submitBookingWithMode = (payNow: boolean) => {
    const cleanName = travelerName.trim();
    const cleanEmail = travelerEmail.trim();
    const cleanPhone = travelerPhone.trim();
    const cleanWhatsapp = travelerWhatsapp.trim();
    if (!cleanName) {
      setErrorMsg('Please enter the lead traveler name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address for your booking confirmation.');
      return;
    }
    if (cleanPhone.replace(/\D/g, '').length < 7) {
      setErrorMsg('Please enter a valid contact phone number.');
      return;
    }
    if (!departureDate) {
      setErrorMsg('Please select a departure date.');
      return;
    }

    const booking: TripBooking = {
      id: `bk_${Date.now().toString(36)}`,
      reference: createBookingReference(),
      packageId: activePkg.id,
      packageTitle: activePkg.title,
      packageType: activePkg.packageType,
      country: activePkg.country,
      departureDate,
      durationDays: activePkg.durationDays,
      guests: Math.max(1, guests),
      campTier,
      travelerName: cleanName,
      travelerEmail: cleanEmail,
      travelerPhone: cleanPhone,
      travelerWhatsapp: cleanWhatsapp || undefined,
      specialRequests: specialRequests.trim(),
      totalUsd,
      status: 'Pending Payment',
      createdAt: new Date().toISOString(),
      organizerId: activePkg.organizerId,
      organizerName: activePkg.organizerName || 'SIK Safaris',
      organizerEmail: activePkg.organizerEmail,
      inviteCodeUsed: inviteCodeUsed.trim().toUpperCase() || undefined,
    };

    onConfirmBooking(booking, { payNow });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    submitBookingWithMode(true);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="safari-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
    >
      <div className="w-full max-w-2xl max-h-[92vh] flex flex-col bg-white dark:bg-[#151B14] border border-[#DCE3D9] dark:border-[#2E382B] rounded-t-3xl sm:rounded-2xl shadow-xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 sm:gap-4 px-4 sm:px-6 py-4 border-b border-[#EDF1EB] dark:border-[#242D22]">
          <div className="min-w-0">
            <h2 id="safari-modal-title" className="font-display text-lg sm:text-xl font-bold text-[#181D17] dark:text-[#EEF3EC] truncate">
              {mode === 'itinerary'
                ? activePkg.title
                : modalType === 'trip'
                ? 'Book a Uganda Beach Trip'
                : 'Book an East Africa Adventure'}
            </h2>
            <p className="text-xs text-[#5A6657] dark:text-[#A4B2A0] mt-0.5 tabular-nums">
              {activePkg.country} · {activePkg.region} · {activePkg.durationDays} Days · Organised by{' '}
              <span className="font-semibold text-[#2E502B] dark:text-[#B8D8B0]">
                {activePkg.organizerName || 'SIK Safaris'}
              </span>
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <select
              value={currency}
              onChange={(e) => onChangeCurrency(e.target.value as CurrencyCode)}
              aria-label="Booking currency"
              className="min-h-[36px] px-2.5 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] text-xs font-semibold text-[#181D17] dark:text-[#EEF3EC]"
            >
              {CURRENCY_LIST.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-xl text-[#5A6657] dark:text-[#A4B2A0] hover:bg-[#EDF1EB] dark:hover:bg-[#1E261C] hover:text-[#181D17] dark:hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        {mode === 'itinerary' ? (
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5 space-y-5">
            {/* Cover Artwork + Type / Category Banner */}
            <div className="relative h-48 sm:h-56 rounded-2xl overflow-hidden bg-gradient-to-br from-[#AFC4A9] to-[#7A9874] border border-[#DCE3D9]">
              {activePkg.imageUrl ? (
                <img
                  src={activePkg.imageUrl}
                  alt={activePkg.imageAlt}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[#181D17]/75">
                  <Compass className="w-10 h-10" aria-hidden="true" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent" />
              <div className="absolute bottom-3 left-3.5 right-3.5 flex flex-wrap items-center justify-between gap-2 text-white">
                <span className="px-2.5 py-1 rounded-lg bg-black/55 backdrop-blur-xs text-[11px] font-bold uppercase tracking-wider">
                  {activePkg.packageType === 'trip' ? 'Uganda Beach Trip' : 'East Africa Adventure'} · {activePkg.category}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-[#2E502B]/90 text-xs font-bold tabular-nums">
                  {formatMoney(
                    activePkg.pricePerPersonUsd,
                    currency,
                    pricingConfig.currencyRates
                  )}{' '}
                  / person
                </span>
              </div>
            </div>

            {/* Key Facts Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] px-3 py-2.5">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#5A6657] dark:text-[#A4B2A0]">
                  Country &amp; Region
                </span>
                <span className="text-xs font-bold text-[#181D17] dark:text-[#EEF3EC] mt-0.5 block">
                  {activePkg.country} · {activePkg.region}
                </span>
              </div>
              <div className="rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] px-3 py-2.5">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#5A6657] dark:text-[#A4B2A0]">
                  Duration
                </span>
                <span className="text-xs font-bold text-[#181D17] dark:text-[#EEF3EC] mt-0.5 block tabular-nums">
                  {activePkg.durationDays} {activePkg.durationDays === 1 ? 'Day' : 'Days'}
                </span>
              </div>
              <div className="rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] px-3 py-2.5">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#5A6657] dark:text-[#A4B2A0]">
                  Group Size
                </span>
                <span className="text-xs font-bold text-[#181D17] dark:text-[#EEF3EC] mt-0.5 block tabular-nums">
                  {activePkg.maxGuests > 0
                    ? `${activePkg.maxGuests} ${activePkg.maxGuests === 1 ? 'Guest' : 'Guests'}`
                    : 'Flexible Guests'}
                </span>
              </div>
              <div className="rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] px-3 py-2.5">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#5A6657] dark:text-[#A4B2A0]">
                  Best Season
                </span>
                <span className="text-xs font-bold text-[#181D17] dark:text-[#EEF3EC] mt-0.5 block">
                  {activePkg.bestSeason}
                </span>
              </div>
              <div className="col-span-2 sm:col-span-4 rounded-xl border border-[#C7D8C2] dark:border-[#394B35] bg-[#EDF6EB] dark:bg-[#1E2E1B] px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[#1F3A1D] dark:text-[#CBE6C6] inline-flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-[#2E502B] dark:text-[#B8D8B0]" aria-hidden="true" />
                  <span>Trip Organiser</span>
                </span>
                <span className="text-xs font-bold text-[#14532D] dark:text-[#CBE6C6]">
                  {activePkg.organizerName || 'SIK Safaris'}
                </span>
              </div>
            </div>

            {/* Overview */}
            <div>
              <h3 className="font-display text-sm font-bold text-[#181D17] dark:text-[#EEF3EC] mb-1.5">
                Overview
              </h3>
              <p className="text-sm leading-relaxed text-[#4C5849] dark:text-[#CBD5C8]">{activePkg.summary}</p>
            </div>

            {/* Stay Tier Options (Adventures only — hidden for Beach Trips) */}
            {activePkg.packageType !== 'trip' && (
              <div>
                <h3 className="font-display text-sm font-bold text-[#181D17] dark:text-[#EEF3EC] mb-2">
                  Camping &amp; Stay Tier Options
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {CAMP_TIERS.map((tier) => {
                    const info = CAMP_TIER_MULTIPLIER[tier];
                    const tierExtraUsd = pricingConfig.tierExtraUsd[tier] ?? info.extraPerPerson;
                    const tierTotalUsd = activePkg.pricePerPersonUsd + tierExtraUsd;
                    return (
                      <div
                        key={tier}
                        className="rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] p-2.5 flex flex-col justify-between gap-1"
                      >
                        <div>
                          <span className="text-xs font-bold text-[#181D17] dark:text-[#EEF3EC] block">{tier}</span>
                          <span className="text-[11px] text-[#5A6657] dark:text-[#A4B2A0] leading-snug block mt-0.5">
                            {info.label}
                          </span>
                        </div>
                        <span className="text-xs font-bold text-[#2E502B] dark:text-[#B8D8B0] font-mono tabular-nums pt-1">
                          {formatMoney(tierTotalUsd, currency, pricingConfig.currencyRates)} / person
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Included List */}
            {activePkg.included.length > 0 && (
              <div>
                <h3 className="font-display text-sm font-bold text-[#181D17] dark:text-[#EEF3EC] mb-2.5">
                  What&apos;s Included
                </h3>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {activePkg.included.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-xs text-[#2B302A] dark:text-[#CBD5C8]">
                      <Check className="w-4 h-4 text-[#4A6B47] dark:text-[#B8D8B0] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Day-by-Day Route (shown for 2+ day trips or packages with itinerary days) */}
            {(activePkg.itinerary.length > 0 || activePkg.durationDays > 1) && (
              <div>
                <h3 className="font-display text-sm font-bold text-[#181D17] dark:text-[#EEF3EC] mb-3">
                  Day-by-Day Itinerary
                </h3>
                {activePkg.itinerary.length === 0 ? (
                  <p className="text-xs text-[#5A6657] dark:text-[#A4B2A0] rounded-xl border border-dashed border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] p-3.5">
                    Custom route tailored with your SIK Safaris guide upon booking.
                  </p>
                ) : (
                  <div className="divide-y divide-[#EDF1EB] dark:divide-[#242D22] border-t border-[#EDF1EB] dark:border-[#242D22]">
                    {activePkg.itinerary.map((step) => (
                      <div key={step.day} className="py-3.5">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h4 className="text-sm font-bold text-[#181D17] dark:text-[#EEF3EC]">
                            Day {step.day}. {step.title}
                          </h4>
                          <span className="text-xs font-medium text-[#2E502B] dark:text-[#B8D8B0]">{step.camp}</span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[#5A6657] dark:text-[#A4B2A0]">{step.summary}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Trip Reviews & Ratings (associated with this tripId) */}
            {(() => {
              const tripReviews = reviews.filter((r) => r.tripId === activePkg.id);
              const avgTripRating =
                tripReviews.length > 0
                  ? Math.round(
                      (tripReviews.reduce((sum, item) => sum + item.rating, 0) / tripReviews.length) *
                        10
                    ) / 10
                  : 0;
              return (
                <div className="pt-2 border-t border-[#EDF1EB] dark:border-[#242D22] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-bold text-[#181D17] dark:text-[#EEF3EC]">
                      Traveler Reviews ({tripReviews.length})
                    </h3>
                    {tripReviews.length > 0 && (
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#181D17] dark:text-[#EEF3EC] tabular-nums">
                        <Star className="w-3.5 h-3.5 fill-[#D97706] text-[#D97706]" aria-hidden="true" />
                        <span>{avgTripRating.toFixed(1)} / 5</span>
                      </div>
                    )}
                  </div>

                  {tripReviews.length === 0 ? (
                    <p className="text-xs text-[#5A6657] dark:text-[#A4B2A0] rounded-xl border border-dashed border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] p-3">
                      No verified reviews posted for this trip yet. Confirmed travelers can rate it
                      from the Verified Trip Reviews section.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {tripReviews.map((rev) => (
                        <div
                          key={rev.id}
                          className="rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] p-3.5 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#181D17] dark:text-[#EEF3EC]">
                              {rev.travelerName}
                            </span>
                            <div className="flex items-center gap-0.5" aria-label={`${rev.rating} stars`}>
                              {[1, 2, 3, 4, 5].map((n) => (
                                <Star
                                  key={n}
                                  className={`w-3 h-3 ${
                                    n <= rev.rating
                                      ? 'fill-[#D97706] text-[#D97706]'
                                      : 'text-[#DCE3D9] dark:text-[#3A4437]'
                                  }`}
                                />
                              ))}
                            </div>
                          </div>
                          <p className="text-xs text-[#323A30] dark:text-[#CBD5C8] leading-relaxed">{rev.comment}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Optional Rule Violation Report for Organiser Trips */}
            {activePkg.organizerId && traveler && onReportOrganizerViolation && (
              <div className="rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#4C5849] dark:text-[#CBD5C8]">
                    Notice a rule violation or misleading listing?
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setReportOpen((prev) => !prev);
                      setReportFeedback(null);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C1C] hover:underline cursor-pointer"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{reportOpen ? 'Close' : 'Report Organiser'}</span>
                  </button>
                </div>

                {reportFeedback && (
                  <p
                    className={`text-xs font-medium ${
                      reportFeedback.type === 'ok' ? 'text-[#2E502B] dark:text-[#B8D8B0]' : 'text-[#B91C1C]'
                    }`}
                  >
                    {reportFeedback.text}
                  </p>
                )}

                {reportOpen && (
                  <div className="space-y-2 pt-1">
                    <textarea
                      rows={2}
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value)}
                      placeholder="Describe the rule violation to alert the SIK Safaris owner..."
                      className="w-full px-3 py-2 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs text-[#181D17] dark:text-[#EEF3EC]"
                    />
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={reportSending}
                        onClick={async () => {
                          if (!activePkg.organizerId) return;
                          if (reportReason.trim().length < 5) {
                            setReportFeedback({
                              type: 'err',
                              text: 'Please describe the issue (at least 5 characters).',
                            });
                            return;
                          }
                          setReportSending(true);
                          setReportFeedback(null);
                          try {
                            await onReportOrganizerViolation(activePkg.organizerId, {
                              reason: reportReason.trim(),
                              tripTitle: activePkg.title,
                            });
                            setReportReason('');
                            setReportOpen(false);
                            setReportFeedback({
                              type: 'ok',
                              text: 'Report sent to the SIK Safaris owner with an urgent alert.',
                            });
                          } catch (err) {
                            setReportFeedback({
                              type: 'err',
                              text: err instanceof Error ? err.message : 'Unable to send report.',
                            });
                          } finally {
                            setReportSending(false);
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                      >
                        {reportSending ? 'Sending...' : 'Submit Report to Owner'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="pt-4 border-t border-[#EDF1EB] dark:border-[#242D22] flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="block text-xs text-[#5A6657] dark:text-[#A4B2A0]">From per person</span>
                <span className="font-display text-2xl font-bold text-[#181D17] dark:text-[#EEF3EC] tabular-nums">
                  {formatMoney(
                    activePkg.pricePerPersonUsd,
                    currency,
                    pricingConfig.currencyRates
                  )}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onSwitchToBook(activePkg)}
                className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#2B302A] hover:bg-[#1E221D] text-white text-sm font-medium transition-colors cursor-pointer"
              >
                <span>
                  {activePkg.packageType === 'trip' ? 'Book This Beach Trip' : 'Book This Adventure'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5 space-y-4">
            {errorMsg && (
              <p
                role="alert"
                className="text-xs font-semibold text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3.5 py-2.5"
              >
                {errorMsg}
              </p>
            )}

            {/* Toggle between East Africa Adventures and Uganda Beach Trips */}
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#EDF1EB] dark:bg-[#1B2219] rounded-xl">
              <button
                type="button"
                onClick={() => handleModalTypeSwitch('adventure')}
                className={`py-2 px-3 min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  modalType === 'adventure'
                    ? 'bg-white dark:bg-[#4A7043] text-[#181D17] dark:text-white shadow-xs'
                    : 'text-[#525E4F] dark:text-[#C8D3C4] hover:text-[#181D17] dark:hover:text-white'
                }`}
              >
                East Africa Adventures
              </button>
              <button
                type="button"
                onClick={() => handleModalTypeSwitch('trip')}
                className={`py-2 px-3 min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  modalType === 'trip'
                    ? 'bg-white dark:bg-[#4A7043] text-[#181D17] dark:text-white shadow-xs'
                    : 'text-[#525E4F] dark:text-[#C8D3C4] hover:text-[#181D17] dark:hover:text-white'
                }`}
              >
                Uganda Beach Trips
              </button>
            </div>

            <div ref={pkgPickerRef} className="relative">
              <label htmlFor="bk-pkg" className="block text-xs font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1.5">
                {modalType === 'trip' ? 'Select Uganda Beach Destination' : 'Select East Africa Adventure'}
              </label>
              <button
                id="bk-pkg"
                type="button"
                aria-haspopup="listbox"
                aria-expanded={pkgPickerOpen}
                onClick={() => setPkgPickerOpen((prev) => !prev)}
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] hover:bg-white dark:hover:bg-[#222A20] text-left text-sm text-[#181D17] dark:text-[#EEF3EC] flex items-center justify-between gap-2.5 cursor-pointer transition-colors"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <MapPin className="w-4 h-4 text-[#2E502B] dark:text-[#B8D8B0] shrink-0" aria-hidden="true" />
                  <span className="truncate font-medium">
                    {activePkg.title} ({modalType === 'trip' ? activePkg.region : activePkg.country} ·{' '}
                    {activePkg.durationDays}d · By {activePkg.organizerName || 'SIK Safaris'} ·{' '}
                    {formatMoney(activePkg.pricePerPersonUsd, currency, pricingConfig.currencyRates)})
                  </span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-[#5A6657] dark:text-[#A4B2A0] shrink-0 transition-transform ${
                    pkgPickerOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {pkgPickerOpen && (
                <div className="absolute left-0 right-0 top-full mt-1.5 z-30 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] shadow-xl overflow-hidden">
                  <div className="p-2.5 border-b border-[#EDF1EB] dark:border-[#242D22] bg-[#F8FAF7] dark:bg-[#1B2219]">
                    <div className="relative">
                      <Search
                        className="w-4 h-4 text-[#6B7768] dark:text-[#9AA696] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={pkgSearch}
                        onChange={(e) => setPkgSearch(e.target.value)}
                        placeholder="Search any trip, adventure, organiser, park, or country..."
                        aria-label="Search trips and adventures"
                        autoFocus
                        className="w-full min-h-[40px] pl-9 pr-3 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs text-[#181D17] dark:text-[#EEF3EC]"
                      />
                    </div>
                  </div>

                  <div
                    role="listbox"
                    aria-label="Matching trips and adventures"
                    className="max-h-64 overflow-y-auto divide-y divide-[#EDF1EB] dark:divide-[#242D22]"
                  >
                    {searchablePackages.length === 0 ? (
                      <p className="px-4 py-5 text-xs text-[#5A6657] dark:text-[#A4B2A0] text-center">
                        No trip or adventure matches &ldquo;{pkgSearch}&rdquo;.
                      </p>
                    ) : (
                      searchablePackages.map((p) => {
                        const isSelected = activePkg.id === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            onClick={() => {
                              setModalType(p.packageType);
                              if (p.packageType === 'trip') {
                                setCampTier('Bush Canvas');
                              }
                              setPackageId(p.id);
                              setPkgPickerOpen(false);
                              setPkgSearch('');
                            }}
                            className={`w-full px-3 py-2.5 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#EDF6EB] dark:bg-[#1E2E1B] text-[#14532D] dark:text-[#CBE6C6]'
                                : 'hover:bg-[#F8FAF7] dark:hover:bg-[#1B2219] text-[#181D17] dark:text-[#EEF3EC]'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              {p.imageUrl ? (
                                <img
                                  src={p.imageUrl}
                                  alt={p.imageAlt}
                                  referrerPolicy="no-referrer"
                                  className="w-12 h-9 rounded-lg object-cover bg-[#DCE3D9] shrink-0"
                                />
                              ) : (
                                <div className="w-12 h-9 rounded-lg bg-[#DCE5D9] flex items-center justify-center text-[#2E502B] shrink-0">
                                  <Compass className="w-4 h-4" aria-hidden="true" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="text-xs font-bold truncate">{p.title}</p>
                                <p className="text-[11px] text-[#5A6657] dark:text-[#A4B2A0] truncate tabular-nums">
                                  {p.packageType === 'trip' ? 'Beach Trip' : 'Adventure'} · {p.region},{' '}
                                  {p.country} · By {p.organizerName || 'SIK Safaris'} ·{' '}
                                  {formatMoney(p.pricePerPersonUsd, currency, pricingConfig.currencyRates)}
                                </p>
                              </div>
                            </div>
                            {isSelected && (
                              <Check className="w-4 h-4 text-[#2E502B] dark:text-[#B8D8B0] shrink-0" aria-hidden="true" />
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              <div className="mt-2 rounded-xl border border-[#C7D8C2] dark:border-[#394B35] bg-[#EDF6EB] dark:bg-[#1E2E1B] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#1F3A1D] dark:text-[#CBE6C6]">
                  <Building2 className="w-3.5 h-3.5 text-[#2E502B] dark:text-[#B8D8B0]" aria-hidden="true" />
                  <span>Trip Organiser</span>
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {spotsLeftForPkg !== undefined && (
                    <span className="px-2 py-0.5 rounded bg-white dark:bg-[#151B14] text-[11px] font-bold text-[#2E502B] dark:text-[#B8D8B0] tabular-nums">
                      {spotsLeftForPkg} spots left
                    </span>
                  )}
                  <span className="font-bold text-[#14532D] dark:text-[#CBE6C6]">
                    {activePkg.organizerName || 'SIK Safaris'}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="bk-date" className="block text-xs font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1.5">
                  Preferred Departure Date
                </label>
                <input
                  id="bk-date"
                  type="date"
                  value={departureDate}
                  onChange={(e) => setDepartureDate(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] text-sm font-mono tabular-nums text-[#181D17] dark:text-[#EEF3EC]"
                />
              </div>

              <div>
                <label htmlFor="bk-guests" className="block text-xs font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1.5">
                  Number of Guests
                </label>
                <input
                  id="bk-guests"
                  type="number"
                  min={1}
                  value={guests}
                  onChange={(e) => setGuests(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] text-sm font-mono tabular-nums text-[#181D17] dark:text-[#EEF3EC]"
                />
              </div>
            </div>

            {!isTripSelected && (
              <div>
                <span className="block text-xs font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1.5">
                  Camping &amp; Stay Tier
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {CAMP_TIERS.map((tier) => {
                    const info = CAMP_TIER_MULTIPLIER[tier];
                    const tierPrice = pricingConfig.tierExtraUsd[tier] ?? info.extraPerPerson;
                    const active = campTier === tier;
                    return (
                      <button
                        key={tier}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setCampTier(tier)}
                        className={`text-left rounded-xl border overflow-hidden transition-all cursor-pointer flex flex-col ${
                          active
                            ? 'bg-[#EDF3EB] dark:bg-[#1E2E1B] border-[#2E502B] dark:border-[#5D8A55] ring-2 ring-[#2E502B]/25 text-[#181D17] dark:text-[#EEF3EC]'
                            : 'bg-[#F8FAF7] dark:bg-[#1B2219] border-[#DCE3D9] dark:border-[#2E382B] text-[#2B302A] dark:text-[#CBD5C8] hover:bg-[#EDF1EB] dark:hover:bg-[#222A20]'
                        }`}
                      >
                        <div className="relative w-full aspect-[16/10] bg-[#DCE3D9] overflow-hidden shrink-0">
                          <img
                            src={info.imageUrl}
                            alt={info.imageAlt}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          {active && (
                            <span className="absolute top-2 right-2 inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#2E502B] text-white shadow-sm">
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            </span>
                          )}
                        </div>
                        <div className="p-2.5 flex-1 flex flex-col">
                          <div className="flex items-baseline justify-between gap-1">
                            <span className="text-xs font-bold">{tier}</span>
                            <span className="font-mono text-[11px] font-semibold text-[#2E502B] dark:text-[#B8D8B0] tabular-nums">
                              {tierPrice === 0
                                ? 'Included'
                                : `+${formatMoney(tierPrice, currency, pricingConfig.currencyRates)}`}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-[#5A6657] dark:text-[#A4B2A0] leading-snug">{info.label}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="bk-name" className="block text-xs font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1.5">
                  Lead Traveler Name
                </label>
                <input
                  id="bk-name"
                  type="text"
                  value={travelerName}
                  onChange={(e) => setTravelerName(e.target.value)}
                  placeholder="Full name"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] text-sm text-[#181D17] dark:text-[#EEF3EC] focus:bg-white dark:focus:bg-[#222A20]"
                />
              </div>

              <div>
                <label htmlFor="bk-email" className="block text-xs font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1.5">
                  Confirmation Email
                </label>
                <input
                  id="bk-email"
                  type="email"
                  value={travelerEmail}
                  onChange={(e) => setTravelerEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] text-sm text-[#181D17] dark:text-[#EEF3EC] focus:bg-white dark:focus:bg-[#222A20]"
                />
              </div>

              <div>
                <label htmlFor="bk-phone" className="block text-xs font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1.5">
                  Contact Phone
                </label>
                <input
                  id="bk-phone"
                  type="tel"
                  value={travelerPhone}
                  onChange={(e) => setTravelerPhone(e.target.value)}
                  placeholder="e.g. 0730 126 123"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] text-sm font-mono tabular-nums text-[#181D17] dark:text-[#EEF3EC] focus:bg-white dark:focus:bg-[#222A20]"
                />
              </div>

              <div>
                <label htmlFor="bk-whatsapp" className="block text-xs font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1.5">
                  WhatsApp Number (Optional)
                </label>
                <input
                  id="bk-whatsapp"
                  type="tel"
                  value={travelerWhatsapp}
                  onChange={(e) => setTravelerWhatsapp(e.target.value)}
                  placeholder="e.g. +256 730 126 123"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] text-sm font-mono tabular-nums text-[#181D17] dark:text-[#EEF3EC] focus:bg-white dark:focus:bg-[#222A20]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="bk-invite-code" className="block text-xs font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1.5">
                  Organiser Invitation Code (Optional)
                </label>
                <input
                  id="bk-invite-code"
                  type="text"
                  value={inviteCodeUsed}
                  onChange={(e) => setInviteCodeUsed(e.target.value.toUpperCase())}
                  placeholder="e.g. LAKE-1234"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] font-mono text-sm uppercase text-[#181D17] dark:text-[#EEF3EC] focus:bg-white dark:focus:bg-[#222A20]"
                />
              </div>
              <div>
                <label htmlFor="bk-notes" className="block text-xs font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1.5">
                  Special Requests (Optional)
                </label>
                <input
                  id="bk-notes"
                  type="text"
                  value={specialRequests}
                  onChange={(e) => setSpecialRequests(e.target.value)}
                  placeholder="Dietary needs, ferry/boat timing..."
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] text-sm text-[#181D17] dark:text-[#EEF3EC] focus:bg-white dark:focus:bg-[#222A20]"
                />
              </div>
            </div>

            {/* Live Pricing Summary */}
            <div className="p-4 rounded-xl bg-[#F8FAF7] dark:bg-[#1B2219] border border-[#DCE3D9] dark:border-[#2E382B] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-[#5A6657] dark:text-[#A4B2A0] tabular-nums">
                  <span className="font-semibold text-[#181D17] dark:text-[#EEF3EC]">
                    {formatMoney(perPersonRate, currency, pricingConfig.currencyRates)} / person
                  </span>{' '}
                  × {Math.max(1, guests)} {guests === 1 ? 'guest' : 'guests'} · All local fees included
                </div>
                <div className="text-right">
                  <span className="block text-[11px] text-[#5A6657] dark:text-[#A4B2A0]">Estimated Trip Total</span>
                  <span className="font-display text-xl font-bold text-[#181D17] dark:text-[#EEF3EC] tabular-nums">
                    {formatMoney(totalUsd, currency, pricingConfig.currencyRates)}
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-[#4C5849] dark:text-[#CBD5C8] pt-1 border-t border-[#E6ECE3] dark:border-[#2A3327]">
                Pay right here inside SIK Safaris via <span className="font-semibold text-[#14532D] dark:text-[#B8D8B0]">MTN MoMo, Airtel Money, Visa/Mastercard, or Bank Transfer</span>
                {activePkg.organizerId
                  ? ` — routes directly to ${activePkg.organizerName || 'the Trip Organiser'}.`
                  : ' — and receive your instant confirmed QR ticket.'}
                {activePkg.packageType === 'adventure' && activePkg.organizerId
                  ? ' Introductions with adventure organisers go through SIK Safaris Owner.'
                  : ''}
              </p>
            </div>

            <div className="pt-2 border-t border-[#EDF1EB] dark:border-[#242D22] flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] text-sm font-medium text-[#2B302A] dark:text-[#EEF3EC] hover:bg-[#EDF1EB] dark:hover:bg-[#1E261C] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => submitBookingWithMode(false)}
                className="min-h-[44px] px-4 rounded-xl border border-[#C7D8C2] dark:border-[#394B35] bg-[#F8FAF7] dark:bg-[#1B2219] hover:bg-[#EDF1EB] dark:hover:bg-[#222A20] text-xs font-semibold text-[#2E502B] dark:text-[#CBE6C6] transition-colors cursor-pointer"
              >
                Reserve &amp; Pay Later
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-xl bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Pay &amp; Confirm Here
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
