import { ArrowLeft, ArrowRight, Compass, ImagePlus, MapPin, Plus, Search, SearchX, SlidersHorizontal, X } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  ADVENTURE_CATEGORIES,
  BEACH_CATEGORIES,
  CURRENCY_CONFIG,
  CURRENCY_LIST,
  SAFARI_PACKAGES,
  STARTER_PACKAGE_IDS,
  STARTER_UNAUTHORED_EVENT_IDS,
  STARTER_UNAUTHORED_OFFER_IDS,
  UGANDA_BEACH_DIRECTORY,
  UgandaBeachDirectoryItem,
  formatMoney,
} from '../safariData';
import type { TripSearchResponse } from '../services/api';
import {
  CurrencyCode,
  IncomingEvent,
  OfferAnnouncement,
  OrganizerTripOffer,
  OwnerPricingConfig,
  PackageMode,
  PackageType,
  SafariCategory,
  SafariPackage,
} from '../types/safari';

interface PackagesSectionProps {
  packages: SafariPackage[];
  incomingEvents?: IncomingEvent[];
  organizerOffers?: OrganizerTripOffer[];
  offerAnnouncements?: OfferAnnouncement[];
  packageMode: PackageMode;
  activeCategory: 'All' | SafariCategory;
  currency: CurrencyCode;
  pricingConfig: OwnerPricingConfig;
  isOwner: boolean;
  onSearchTrips: (params: {
    q: string;
    scope?: 'all' | 'packages' | 'offers' | 'events';
    type?: 'all' | 'trip' | 'adventure';
  }) => Promise<TripSearchResponse>;
  onBackHome?: () => void;
  onChangeMode: (mode: PackageMode) => void;
  onChangeCategory: (cat: 'All' | SafariCategory) => void;
  onChangeCurrency: (currency: CurrencyCode) => void;
  onOpenOwnerPricing: () => void;
  onAddPackage: (type: PackageType) => void;
  onAddPackageWithBeach?: (beach: UgandaBeachDirectoryItem) => void;
  onEditPackage: (pkg: SafariPackage) => void;
  onInspectItinerary: (pkg: SafariPackage) => void;
  onBookPackage: (pkg: SafariPackage) => void;
}

function offerToPackage(offer: OrganizerTripOffer): SafariPackage {
  return {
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
    organiserId: offer.organiserId || offer.organizerId,
    organizerName: offer.organizerName,
    organizerEmail: offer.organizerEmail,
    createdByRole: offer.createdByRole,
  };
}

function eventToPackage(ev: IncomingEvent): SafariPackage {
  const parsedDays =
    typeof ev.durationDays === 'number' && ev.durationDays >= 1
      ? ev.durationDays
      : Number(ev.durationLabel?.match(/(\d+)\s*day/i)?.[1] ?? 1) || 1;
  return {
    id: ev.id,
    packageType: ev.eventType,
    title: ev.title,
    country: ev.country || 'Uganda',
    region: ev.organizerName ? `${ev.location} · By ${ev.organizerName}` : ev.location,
    category: ev.eventType === 'trip' ? 'Ssese Islands' : 'Savanna Camping',
    durationDays: parsedDays,
    maxGuests: ev.spotsAvailable ?? 12,
    pricePerPersonUsd: ev.priceUsd ?? (ev.eventType === 'trip' ? 290 : 850),
    priceCurrency: ev.priceCurrency,
    priceAmount: ev.priceAmount,
    bestSeason: ev.eventDate || 'Upcoming',
    imageUrl: ev.imageUrl,
    imageAlt: ev.title,
    summary: ev.summary || ev.title,
    included:
      ev.pickupPoints && ev.pickupPoints.length > 0
        ? [...ev.highlights, `Pickup: ${ev.pickupPoints.join(', ')}`]
        : ev.highlights,
    itinerary: [],
    organizerId: ev.organizerId,
    organiserId: ev.organiserId || ev.organizerId,
    organizerName: ev.organizerName,
    organizerEmail: ev.organizerEmail,
    createdByRole: ev.createdByRole,
    createdAt: ev.createdAt,
  };
}

function announcementToPackage(offer: OfferAnnouncement): SafariPackage {
  const daysMatch = offer.durationLabel?.match(/(\d+)\s*day/i);
  const days = daysMatch ? Math.max(1, Number(daysMatch[1]) || 1) : 1;
  return {
    id: offer.id,
    packageType: offer.offerType,
    title: offer.title,
    country: offer.country || 'Uganda',
    region:
      offer.organizerName && offer.organizerName !== 'SIK Safaris'
        ? `${offer.destination} · By ${offer.organizerName}`
        : offer.destination,
    category: offer.offerType === 'trip' ? 'Ssese Islands' : 'Savanna Camping',
    durationDays: days,
    maxGuests: 16,
    pricePerPersonUsd: offer.pricePerPersonUsd || 0,
    priceCurrency: offer.priceCurrency,
    priceAmount: offer.priceAmount,
    bestSeason: offer.departureDate || 'Flexible Dates',
    imageUrl: offer.imageUrl || '',
    imageAlt: offer.title,
    summary: offer.summary || `${offer.title} (${offer.destination})`,
    included: [],
    itinerary: [],
    organizerId: offer.organizerId,
    organiserId: offer.organiserId || offer.organizerId,
    organizerName: offer.organizerName,
    createdByRole: offer.organizerId || offer.organiserId ? 'organiser' : 'owner',
    createdAt: offer.createdAt,
  };
}

function isPostedCreatorItem(item: {
  createdByRole?: string;
  organizerId?: string;
  organiserId?: string;
}): boolean {
  if (item.createdByRole === 'owner') return true;
  if (item.createdByRole === 'organiser') {
    return Boolean(item.organiserId || item.organizerId);
  }
  return false;
}

export function PackagesSection({
  packages,
  incomingEvents = [],
  organizerOffers = [],
  offerAnnouncements = [],
  packageMode,
  activeCategory,
  currency,
  pricingConfig,
  isOwner,
  onSearchTrips,
  onBackHome,
  onChangeMode,
  onChangeCategory,
  onChangeCurrency,
  onOpenOwnerPricing,
  onAddPackage,
  onAddPackageWithBeach,
  onEditPackage,
  onInspectItinerary,
  onBookPackage,
}: PackagesSectionProps) {
  const [countryFilter, setCountryFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'duration'>('featured');
  const [searchedResults, setSearchedResults] = useState<SafariPackage[] | null>(null);
  const [searching, setSearching] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const searchRequestIdRef = useRef(0);

  useEffect(() => {
    if (!searchDropdownOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target as Node)
      ) {
        setSearchDropdownOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSearchDropdownOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [searchDropdownOpen]);

  const trimmedQuery = searchQuery.trim();
  const q = trimmedQuery.toLowerCase();
  const hasQuery = q.length > 0;
  const targetType: PackageType = packageMode === 'trips' ? 'trip' : 'adventure';

  const runSearch = useCallback(
    async (rawQuery: string, modeType: PackageType) => {
      const clean = rawQuery.trim();
      const requestId = ++searchRequestIdRef.current;
      if (!clean) {
        setSearchedResults(null);
        setSearching(false);
        return;
      }

      setSearching(true);
      try {
        const res = await onSearchTrips({
          q: clean,
          scope: 'all',
          type: modeType,
        });
        if (searchRequestIdRef.current !== requestId) return;

        const mergedMap = new Map<string, SafariPackage>();
        const searchedPkgs = Array.isArray(res?.packages) ? res.packages : [];
        const searchedOffers = Array.isArray(res?.offers) ? res.offers : [];
        const searchedEvents = Array.isArray(res?.events) ? res.events : [];
        for (const pkg of searchedPkgs) {
          if (!STARTER_PACKAGE_IDS.includes(pkg.id) && isPostedCreatorItem(pkg)) {
            mergedMap.set(pkg.id, pkg);
          }
        }
        for (const offer of searchedOffers) {
          if (!STARTER_UNAUTHORED_OFFER_IDS.includes(offer.id) && isPostedCreatorItem(offer)) {
            if (!mergedMap.has(offer.id)) mergedMap.set(offer.id, offerToPackage(offer));
          }
        }
        for (const ev of searchedEvents) {
          if (!STARTER_UNAUTHORED_EVENT_IDS.includes(ev.id) && isPostedCreatorItem(ev)) {
            if (!mergedMap.has(ev.id)) mergedMap.set(ev.id, eventToPackage(ev));
          }
        }
        setSearchedResults(Array.from(mergedMap.values()));
      } catch {
        if (searchRequestIdRef.current === requestId) {
          setSearchedResults([]);
        }
      } finally {
        if (searchRequestIdRef.current === requestId) {
          setSearching(false);
        }
      }
    },
    [onSearchTrips]
  );

  useEffect(() => {
    if (!trimmedQuery) {
      searchRequestIdRef.current += 1;
      setSearchedResults(null);
      setSearching(false);
      return;
    }
    const timer = window.setTimeout(() => {
      void runSearch(trimmedQuery, targetType);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [trimmedQuery, targetType, runSearch]);

  const safePackages =
    Array.isArray(packages) && packages.length > 0 ? packages : SAFARI_PACKAGES;
  const modePackages = safePackages.filter((p) =>
    packageMode === 'adventures' ? p.packageType === 'adventure' : p.packageType === 'trip'
  );
  const nativePackageIds = new Set(safePackages.map((p) => p.id));

  // Build all real posted items for the current tab (beach trips include packages, offers, announcements, and incoming trips)
  const postedModeItems: SafariPackage[] = (() => {
    const map = new Map<string, SafariPackage>();
    for (const pkg of modePackages) {
      if (STARTER_PACKAGE_IDS.includes(pkg.id)) continue;
      if (isPostedCreatorItem(pkg) || !pkg.createdByRole) {
        map.set(pkg.id, pkg);
      }
    }
    if (packageMode === 'trips') {
      for (const offer of organizerOffers) {
        if (
          STARTER_UNAUTHORED_OFFER_IDS.includes(offer.id) ||
          offer.offerType !== 'trip' ||
          offer.active === false
        ) {
          continue;
        }
        const isAuthorized = !offer.organizerId
          ? offer.approvalStatus !== 'rejected'
          : offer.approvalStatus === 'approved';
        if (isAuthorized && (isPostedCreatorItem(offer) || !offer.createdByRole) && !map.has(offer.id)) {
          map.set(offer.id, offerToPackage(offer));
        }
      }
      for (const ann of offerAnnouncements) {
        if (
          STARTER_UNAUTHORED_OFFER_IDS.includes(ann.id) ||
          ann.offerType !== 'trip' ||
          map.has(ann.id)
        ) {
          continue;
        }
        map.set(ann.id, announcementToPackage(ann));
      }
      for (const ev of incomingEvents) {
        if (STARTER_UNAUTHORED_EVENT_IDS.includes(ev.id) || ev.eventType !== 'trip') continue;
        const isAuthorized = !ev.organizerId
          ? ev.approvalStatus !== 'rejected'
          : ev.approvalStatus === 'approved';
        if (isAuthorized && (isPostedCreatorItem(ev) || !ev.createdByRole) && !map.has(ev.id)) {
          map.set(ev.id, eventToPackage(ev));
        }
      }
    }
    return Array.from(map.values()).sort(
      (a, b) => (Date.parse(b.createdAt || '') || 0) - (Date.parse(a.createdAt || '') || 0)
    );
  })();

  const localQueryMatches = hasQuery
    ? postedModeItems.filter((pkg) =>
        [pkg.title, pkg.region, pkg.country, pkg.summary, pkg.category].some(
          (field) => typeof field === 'string' && field.toLowerCase().includes(q)
        )
      )
    : [];

  const mergedSearchPool: SafariPackage[] = (() => {
    const map = new Map<string, SafariPackage>();
    for (const item of searchedResults ?? []) {
      map.set(item.id, item);
    }
    for (const item of localQueryMatches) {
      if (!map.has(item.id)) map.set(item.id, item);
    }
    return Array.from(map.values());
  })();

  const activePool = hasQuery ? mergedSearchPool : postedModeItems;
  const countries = ['All', ...Array.from(new Set(activePool.map((p) => p.country)))];
  const subCategories =
    packageMode === 'adventures'
      ? Array.from(
          new Set([
            ...ADVENTURE_CATEGORIES,
            ...activePool.map((p) => p.category).filter(Boolean),
          ])
        )
      : Array.from(
          new Set([
            ...BEACH_CATEGORIES,
            ...activePool.map((p) => p.category).filter(Boolean),
          ])
        );

  const searchSuggestions = hasQuery ? activePool : [];

  const directoryBeachSuggestions =
    isOwner && packageMode === 'trips'
      ? UGANDA_BEACH_DIRECTORY.filter((beach) => {
          const alreadyListed = modePackages.some(
            (pkg) =>
              pkg.title.toLowerCase().includes(beach.name.toLowerCase()) ||
              beach.name.toLowerCase().includes(pkg.title.toLowerCase())
          );
          if (alreadyListed) return false;
          if (!q) return true;
          return (
            beach.name.toLowerCase().includes(q) ||
            beach.location.toLowerCase().includes(q) ||
            beach.regionCategory.toLowerCase().includes(q)
          );
        })
      : [];

  const filtered = activePool
    .filter((pkg) => !STARTER_PACKAGE_IDS.includes(pkg.id))
    .filter((pkg) => activeCategory === 'All' || pkg.category === activeCategory)
    .filter(
      (pkg) =>
        packageMode === 'trips' || countryFilter === 'All' || pkg.country === countryFilter
    )
    .sort((a, b) => {
      if (sortBy === 'price_asc') return a.pricePerPersonUsd - b.pricePerPersonUsd;
      if (sortBy === 'duration') return a.durationDays - b.durationDays;
      return 0;
    });

  const handleClearSearch = () => {
    searchRequestIdRef.current += 1;
    setSearchQuery('');
    setSearchedResults(null);
    setSearching(false);
    setSearchDropdownOpen(false);
  };

  const handleModeSelect = (nextMode: PackageMode) => {
    onChangeMode(nextMode);
    onChangeCategory('All');
    setCountryFilter('All');
    handleClearSearch();
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSearchDropdownOpen(false);
    if (trimmedQuery) {
      void runSearch(trimmedQuery, targetType);
    } else {
      handleClearSearch();
    }
  };

  return (
    <section
      id="packages-section"
      aria-label="East Africa adventures and Uganda beach trips"
      className="max-w-[1440px] mx-auto px-3.5 sm:px-6 lg:px-10 pt-8 pb-12"
    >
      {/* Header & Primary Option Toggle */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 sm:gap-5 mb-6">
        <div>
          {onBackHome && (
            <button
              type="button"
              onClick={onBackHome}
              className="mb-3 inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] hover:bg-[#EDF1EB] dark:hover:bg-[#1E261C] text-xs font-semibold text-[#181D17] dark:text-[#EEF3EC] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#2E502B] dark:text-[#B8D8B0]" aria-hidden="true" />
              <span>Back to Home</span>
            </button>
          )}
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#181D17] dark:text-[#EEF3EC] tracking-tight">
            {isOwner ? 'Owner Packages Studio' : 'Packages & Trips'}
          </h2>
          <p className="mt-1.5 text-sm text-[#5A6657] dark:text-[#A4B2A0] max-w-xl">
            {isOwner
              ? 'Search organiser-posted Adventures and Uganda Beach Trips below, or add new trips.'
              : 'Search for trips posted by verified Trip Organisers by name or destination.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          {/* Primary Option Toggle: Adventures (East Africa) vs Trips (Uganda Beaches) */}
          <div
            role="tablist"
            aria-label="Choose package type"
            className="inline-flex flex-wrap items-center gap-1.5 p-1.5 bg-[#EDF1EB] dark:bg-[#1B2219] border border-[#D4DDD0] dark:border-[#2E382B] rounded-2xl max-w-full"
          >
            <button
              type="button"
              role="tab"
              aria-selected={packageMode === 'adventures'}
              onClick={() => handleModeSelect('adventures')}
              className={`px-3.5 sm:px-5 py-2 sm:py-2.5 min-h-[40px] sm:min-h-[42px] rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                packageMode === 'adventures'
                  ? 'bg-[#2B302A] dark:bg-[#4A7043] text-white shadow-xs'
                  : 'text-[#3B4539] dark:text-[#C8D3C4] hover:text-[#181D17] dark:hover:text-white'
              }`}
            >
              Adventures
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={packageMode === 'trips'}
              onClick={() => handleModeSelect('trips')}
              className={`px-3.5 sm:px-5 py-2 sm:py-2.5 min-h-[40px] sm:min-h-[42px] rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                packageMode === 'trips'
                  ? 'bg-[#2B302A] dark:bg-[#4A7043] text-white shadow-xs'
                  : 'text-[#3B4539] dark:text-[#C8D3C4] hover:text-[#181D17] dark:hover:text-white'
              }`}
            >
              Beach Trips
            </button>
          </div>

          {isOwner && (
            <>
              <button
                type="button"
                onClick={onOpenOwnerPricing}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 sm:px-4 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] hover:bg-[#EDF1EB] dark:hover:bg-[#1E261C] text-xs sm:text-sm font-semibold text-[#181D17] dark:text-[#EEF3EC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4" />
                <span>Manage Prices</span>
              </button>

              <button
                type="button"
                onClick={() => onAddPackage(packageMode === 'trips' ? 'trip' : 'adventure')}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 sm:px-4 rounded-xl border border-[#2B302A] dark:border-[#4A7043] bg-white dark:bg-[#1B2219] hover:bg-[#2B302A] hover:text-white text-xs sm:text-sm font-semibold text-[#181D17] dark:text-[#EEF3EC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{packageMode === 'trips' ? 'Add Beach' : 'Add Adventure'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Search Bar + Currency Selector + Filters Toolbar */}
      <div className="bg-white dark:bg-[#151B14] border border-[#DCE3D9] dark:border-[#2E382B] rounded-2xl p-3.5 sm:p-4 mb-6 sm:mb-7 space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Search Input with Live Search */}
          <div ref={searchContainerRef} className="relative flex-1 min-w-0">
            <form onSubmit={handleSearchSubmit} className="relative">
              <Search
                className="w-4 h-4 text-[#6B7768] dark:text-[#9AA696] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onFocus={() => setSearchDropdownOpen(true)}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearchQuery(val);
                  if (!val.trim()) {
                    searchRequestIdRef.current += 1;
                    setSearchedResults(null);
                    setSearching(false);
                    if (!val) setSearchDropdownOpen(false);
                  } else {
                    setSearchDropdownOpen(true);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && searchQuery) {
                    e.preventDefault();
                    handleClearSearch();
                  }
                }}
                placeholder={
                  packageMode === 'adventures'
                    ? 'Search East Africa adventures by park, country, or activity...'
                    : 'Search Uganda beaches by name, island, or shoreline...'
                }
                aria-label={
                  packageMode === 'adventures'
                    ? 'Search East Africa adventures'
                    : 'Search Uganda beach trips'
                }
                aria-expanded={searchDropdownOpen}
                aria-autocomplete="list"
                className="w-full min-h-[44px] pl-10 pr-10 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] text-sm text-[#181D17] dark:text-[#EEF3EC] placeholder:text-[#738070] focus:bg-white dark:focus:bg-[#222A20] transition-colors [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-cancel-button]:hidden"
              />
              {searchQuery.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-7 h-7 rounded-lg text-[#5A6657] dark:text-[#A4B2A0] hover:text-[#181D17] dark:hover:text-white hover:bg-[#EDF1EB] dark:hover:bg-[#2A3327] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </form>

            {searchDropdownOpen && (hasQuery || directoryBeachSuggestions.length > 0) && (
              <div
                role="listbox"
                aria-label={
                  packageMode === 'adventures'
                    ? 'Matching East Africa adventures'
                    : 'Matching Uganda beach trips'
                }
                className="absolute left-0 right-0 top-full mt-1.5 z-30 max-h-64 overflow-y-auto rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] shadow-xl divide-y divide-[#EDF1EB] dark:divide-[#242D22]"
              >
                {hasQuery && searchSuggestions.length === 0 && directoryBeachSuggestions.length === 0 && !searching ? (
                  <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <SearchX className="w-4 h-4 text-[#5A6657] dark:text-[#A4B2A0] shrink-0" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#181D17] dark:text-[#EEF3EC]">
                          No trips found. Try another search.
                        </p>
                        <p className="text-[11px] text-[#5A6657] dark:text-[#A4B2A0] truncate">
                          No matches for &ldquo;{trimmedQuery}&rdquo;.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleClearSearch}
                      className="shrink-0 text-[11px] font-semibold text-[#2E502B] dark:text-[#9FC999] hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                ) : (
                  <>
                    {searchSuggestions.map((pkg) => (
                      <button
                        key={pkg.id}
                        type="button"
                        role="option"
                        aria-selected={searchQuery.trim().toLowerCase() === pkg.title.toLowerCase()}
                        onClick={() => {
                          onChangeCategory('All');
                          setCountryFilter('All');
                          setSearchQuery(pkg.title);
                          setSearchDropdownOpen(false);
                        }}
                        className="w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-3 hover:bg-[#F8FAF7] dark:hover:bg-[#1B2219] transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <MapPin
                            className="w-3.5 h-3.5 text-[#2E502B] dark:text-[#9FC999] shrink-0"
                            aria-hidden="true"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#181D17] dark:text-[#EEF2EC] truncate">
                              {pkg.title}
                            </p>
                            <p className="text-[11px] text-[#5A6657] dark:text-[#A4B2A0] truncate">
                              {pkg.region} · {pkg.category}
                            </p>
                          </div>
                        </div>
                        <span className="text-[11px] font-semibold text-[#2E502B] dark:text-[#9FC999] tabular-nums shrink-0">
                          {formatMoney(pkg.pricePerPersonUsd, currency, pricingConfig.currencyRates)}
                        </span>
                      </button>
                    ))}

                    {directoryBeachSuggestions.length > 0 && (
                      <>
                        <div className="px-3.5 py-1.5 bg-[#F8FAF7] dark:bg-[#1B2219] text-[10px] font-bold uppercase tracking-wider text-[#5A6657] dark:text-[#9AA696]">
                          Uganda Beaches System List — Click to add trip info
                        </div>
                        {directoryBeachSuggestions.map((beach) => (
                          <button
                            key={`${beach.name}-${beach.location}`}
                            type="button"
                            role="option"
                            aria-selected={false}
                            onClick={() => {
                              setSearchDropdownOpen(false);
                              if (onAddPackageWithBeach) {
                                onAddPackageWithBeach(beach);
                              } else {
                                onAddPackage('trip');
                              }
                            }}
                            className="w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-3 hover:bg-[#F8FAF7] dark:hover:bg-[#1B2219] transition-colors cursor-pointer"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <Plus
                                className="w-3.5 h-3.5 text-[#2E502B] dark:text-[#9FC999] shrink-0"
                                aria-hidden="true"
                              />
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-[#181D17] dark:text-[#EEF2EC] truncate">
                                  {beach.name}
                                </p>
                                <p className="text-[11px] text-[#5A6657] dark:text-[#A4B2A0] truncate">
                                  {beach.location} · {beach.regionCategory}
                                </p>
                              </div>
                            </div>
                            <span className="px-2 py-0.5 rounded-md bg-[#EDF3EB] dark:bg-[#243322] text-[#1F3A1D] dark:text-[#CBE6C6] text-[10px] font-semibold shrink-0">
                              Add Trip Info
                            </span>
                          </button>
                        ))}
                      </>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          {/* Currency, Country & Sort Controls */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            <select
              value={currency}
              onChange={(e) => onChangeCurrency(e.target.value as CurrencyCode)}
              aria-label="Select display currency"
              className="min-h-[42px] px-3 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] hover:bg-white dark:hover:bg-[#222A20] text-xs font-semibold text-[#181D17] dark:text-[#EEF3EC] cursor-pointer"
            >
              {CURRENCY_LIST.map((code) => (
                <option key={code} value={code}>
                  {code} — {CURRENCY_CONFIG[code].name}
                </option>
              ))}
            </select>

            {packageMode === 'adventures' && (
              <select
                value={countryFilter}
                onChange={(e) => setCountryFilter(e.target.value)}
                aria-label="Filter East Africa adventures by country"
                className="min-h-[42px] px-3 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] hover:bg-white dark:hover:bg-[#222A20] text-xs font-semibold text-[#181D17] dark:text-[#EEF3EC] cursor-pointer"
              >
                {countries.map((c) => (
                  <option key={c} value={c}>
                    {c === 'All' ? 'All East Africa' : c}
                  </option>
                ))}
              </select>
            )}

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'featured' | 'price_asc' | 'duration')}
              aria-label="Sort packages"
              className="min-h-[42px] px-3 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] hover:bg-white dark:hover:bg-[#222A20] text-xs font-semibold text-[#181D17] dark:text-[#EEF3EC] cursor-pointer"
            >
              <option value="featured">Sort: Featured</option>
              <option value="price_asc">Sort: Price Low to High</option>
              <option value="duration">Sort: Shortest First</option>
            </select>
          </div>
        </div>

        {!hasQuery && (
          <p className="text-xs text-[#5A6657] dark:text-[#A4B2A0]">
            Search for a trip by name or destination.
          </p>
        )}

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EDF1EB] dark:border-[#242D22]">
          <div
            role="tablist"
            aria-label={
              packageMode === 'adventures'
                ? 'Filter East Africa adventures by style'
                : 'Filter Uganda beach trips by shoreline'
            }
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#EDF1EB] dark:bg-[#1B2219] rounded-xl"
          >
            {(['All', ...subCategories] as const).map((cat) => {
              const isSelected = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => onChangeCategory(cat)}
                  className={`px-3 sm:px-3.5 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-white dark:bg-[#4A7043] text-[#181D17] dark:text-white shadow-xs'
                      : 'text-[#525E4F] dark:text-[#C8D3C4] hover:text-[#181D17] dark:hover:text-white'
                  }`}
                >
                  {cat === 'All'
                    ? packageMode === 'adventures'
                      ? 'All East Africa'
                      : 'All Uganda Beaches'
                    : cat}
                </button>
              );
            })}
          </div>

          {(hasQuery || postedModeItems.length > 0) && !searching && (
            <span className="text-xs text-[#5A6657] dark:text-[#A4B2A0] tabular-nums">
              Showing {filtered.length} {filtered.length === 1 ? 'listing' : 'listings'}
            </span>
          )}
        </div>
      </div>

      {/* Posted Trips Grid (Shown directly on Beach Page when posted; empty state prompts search) */}
      {!hasQuery && postedModeItems.length === 0 ? null : searching && searchedResults === null && filtered.length === 0 ? (
        <div className="bg-white dark:bg-[#151B14] border border-[#DCE3D9] dark:border-[#2E382B] rounded-2xl p-6 sm:p-8 text-center">
          <p className="text-sm font-medium text-[#5A6657] dark:text-[#A4B2A0]">
            Searching trips...
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div
          role="status"
          aria-live="polite"
          className="bg-white dark:bg-[#151B14] border border-[#DCE3D9] dark:border-[#2E382B] rounded-2xl p-6 sm:p-8 text-center"
        >
          <div className="w-12 h-12 rounded-2xl bg-[#EDF3EB] dark:bg-[#1E2E1B] border border-[#C7D8C2] dark:border-[#394B35] flex items-center justify-center mx-auto mb-3">
            <SearchX className="w-5 h-5 text-[#2E502B] dark:text-[#9FC999]" aria-hidden="true" />
          </div>
          <p className="text-sm sm:text-base font-bold text-[#181D17] dark:text-[#EEF3EC]">
            No trips found. Try another search.
          </p>
          <p className="mt-1.5 text-xs text-[#5A6657] dark:text-[#A4B2A0] max-w-md mx-auto">
            {hasQuery
              ? `We could not find any posted trips matching "${trimmedQuery}". Check your spelling, try another destination, or clear the search.`
              : 'No posted trips match the selected category or country filters.'}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                onChangeCategory('All');
                setCountryFilter('All');
                handleClearSearch();
              }}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] text-xs font-semibold text-[#181D17] dark:text-[#EEF3EC] hover:bg-[#EDF1EB] dark:hover:bg-[#222A20] transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{hasQuery ? 'Clear Search' : 'Reset Search & Filters'}</span>
            </button>
            {isOwner && (
              <button
                type="button"
                onClick={() => onAddPackage(packageMode === 'trips' ? 'trip' : 'adventure')}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-[#2B302A] text-white text-xs font-semibold hover:bg-[#1E221D] transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{packageMode === 'trips' ? 'Add This Beach' : 'Add This Adventure'}</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div
          className={`grid gap-4 ${
            isOwner
              ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
              : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
          }`}
        >
          {filtered.map((pkg) => (
            <article
              key={pkg.id}
              role="button"
              tabIndex={0}
              onClick={() => onInspectItinerary(pkg)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onInspectItinerary(pkg);
                }
              }}
              aria-label={`Open full details for ${pkg.title}`}
              className="group/card safari-card-hover flex flex-col justify-between bg-white dark:bg-[#151B14] border border-[#DCE3D9] dark:border-[#2E382B] hover:border-[#2E502B] dark:hover:border-[#5D8A55] rounded-2xl overflow-hidden cursor-pointer focus:outline-2 focus:outline-[#2E502B]"
            >
              {/* Compact Thumbnail Slot */}
              <div
                className={`relative bg-gradient-to-br from-[#AFC4A9] to-[#7A9874] overflow-hidden ${
                  isOwner ? 'h-44' : 'h-36'
                }`}
              >
                <div className="absolute inset-0 flex flex-col items-center justify-center text-[#181D17]/70 p-3 text-center">
                  <Compass className="w-6 h-6 mb-1.5" aria-hidden="true" />
                  <span className="text-xs font-semibold">{pkg.title}</span>
                </div>
                {pkg.imageUrl && (
                  <img
                    src={pkg.imageUrl}
                    alt={pkg.imageAlt}
                    referrerPolicy="no-referrer"
                    className="relative z-10 h-full w-full object-cover transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] md:group-hover/card:scale-[1.06]"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                )}
                <span className="absolute top-2.5 left-2.5 z-20 px-2 py-0.5 rounded-md bg-black/55 backdrop-blur-xs text-white text-[10px] font-bold uppercase tracking-wider">
                  {pkg.packageType === 'trip' ? 'Beach Trip' : 'Adventure'}
                </span>
                {isOwner && nativePackageIds.has(pkg.id) && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEditPackage(pkg);
                    }}
                    className="absolute bottom-2.5 right-2.5 z-20 inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg bg-white/95 hover:bg-white text-[#181D17] text-[11px] font-semibold shadow-sm transition-all cursor-pointer"
                  >
                    <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Edit / Photo</span>
                  </button>
                )}
              </div>

              {/* Compact Card Content */}
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-medium text-[#5A6657] dark:text-[#A4B2A0] tabular-nums">
                    <span className="text-[#2E502B] dark:text-[#B8D8B0] font-semibold">
                      {packageMode === 'trips' ? pkg.category : pkg.country}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{pkg.durationDays}d</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {pkg.maxGuests > 0
                        ? `${pkg.maxGuests} ${pkg.maxGuests === 1 ? 'guest' : 'guests'}`
                        : 'Flexible guests'}
                    </span>
                  </div>

                  <h3 className="mt-1 font-display text-base font-bold text-[#181D17] dark:text-[#EEF3EC] leading-snug group-hover/card:text-[#2E502B] dark:group-hover/card:text-[#B8D8B0] transition-colors">
                    {pkg.title}
                  </h3>

                  <p className="mt-1.5 text-xs leading-relaxed text-[#4C5849] dark:text-[#CBD5C8] line-clamp-2">
                    {pkg.summary}
                  </p>

                  <p className="mt-2 text-[11px] text-[#5A6657] dark:text-[#A4B2A0] truncate">
                    {pkg.region} · {pkg.bestSeason}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#EDF1EB] dark:border-[#242D22] flex items-center justify-between gap-2">
                  <div>
                    <span className="block text-[10px] font-medium text-[#5A6657] dark:text-[#A4B2A0]">
                      From / person
                    </span>
                    <span className="font-display text-base font-bold text-[#181D17] dark:text-[#EEF3EC] tabular-nums">
                      {formatMoney(
                        pkg.pricePerPersonUsd,
                        currency,
                        pricingConfig.currencyRates
                      )}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-[#2E502B] dark:text-[#B8D8B0] group-hover/card:underline">
                      Details
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onBookPackage(pkg);
                      }}
                      className="safari-btn-hover inline-flex items-center gap-1 min-h-[36px] px-3 rounded-lg bg-[#2B302A] hover:bg-[#1E221D] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                    >
                      <span>Book</span>
                      <ArrowRight className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
