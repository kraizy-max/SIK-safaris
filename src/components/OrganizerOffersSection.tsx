import {
  Building2,
  CalendarDays,
  CheckCircle2,
  Compass,
  KeyRound,
  Lock,
  MapPin,
  MessageCircle,
  Navigation,
  Palmtree,
  Pencil,
  Phone,
  Plus,
  Search,
  SearchX,
  Send,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { formatMoney, formatTicketMoney, formatWhatsAppHref } from '../safariData';
import type {
  InviteEventWithSpots,
  InviteLookupResponse,
  InviteOfferWithSpots,
  TripSearchResponse,
} from '../services/api';
import { CurrencyCode, OrganizerTripOffer, TravelerProfile, TripBooking } from '../types/safari';

interface OrganizerOffersSectionProps {
  traveler: TravelerProfile | null;
  offers: OrganizerTripOffer[];
  bookings?: TripBooking[];
  currency: CurrencyCode;
  currencyRates: Record<CurrencyCode, number>;
  isOwner: boolean;
  focusedQuery?: string;
  activeInviteCode?: string;
  inviteLookup?: InviteLookupResponse | null;
  onSearchTrips: (params: {
    q: string;
    scope?: 'all' | 'packages' | 'offers' | 'events';
    type?: 'all' | 'trip' | 'adventure';
  }) => Promise<TripSearchResponse>;
  onLookupInviteCode?: (code: string) => Promise<void>;
  onClearInviteLookup?: () => void;
  onReserveInviteTrip?: (
    item: InviteOfferWithSpots | InviteEventWithSpots,
    inviteCode: string
  ) => void;
  onRequestAdventureConnection?: (payload: {
    organizerId?: string;
    organizerName: string;
    offerId?: string;
    tripTitle: string;
    message?: string;
  }) => Promise<void>;
  onOpenSignIn: () => void;
  onBookOffer: (offer: OrganizerTripOffer) => void;
  onOpenAddOffer: () => void;
  onOpenEditOffer: (offer: OrganizerTripOffer) => void;
  onDeleteOffer?: (id: string) => Promise<void>;
  onAuthorizeOffer?: (id: string, decision: 'approved' | 'rejected') => Promise<void>;
}

function formatOfferDate(dateStr?: string): string {
  if (!dateStr) return 'Flexible Dates';
  try {
    const parsed = new Date(`${dateStr}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return dateStr;
    return parsed.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

export function OrganizerOffersSection({
  traveler,
  offers: _offers,
  bookings = [],
  currency,
  currencyRates,
  isOwner,
  focusedQuery,
  activeInviteCode = '',
  inviteLookup = null,
  onSearchTrips,
  onLookupInviteCode,
  onClearInviteLookup,
  onReserveInviteTrip,
  onRequestAdventureConnection,
  onOpenSignIn,
  onBookOffer,
  onOpenAddOffer,
  onOpenEditOffer,
  onDeleteOffer,
  onAuthorizeOffer,
}: OrganizerOffersSectionProps) {
  const [typeFilter, setTypeFilter] = useState<'all' | 'trip' | 'adventure'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchedOffers, setSearchedOffers] = useState<OrganizerTripOffer[] | null>(null);
  const [searching, setSearching] = useState(false);
  const searchRequestIdRef = useRef(0);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [authBusyId, setAuthBusyId] = useState<string | null>(null);

  const [inviteCodeInput, setInviteCodeInput] = useState(activeInviteCode);
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupError, setLookupError] = useState('');

  const [connectTargetId, setConnectTargetId] = useState<string | null>(null);
  const [connectNote, setConnectNote] = useState('');
  const [connectBusy, setConnectBusy] = useState(false);
  const [connectFeedback, setConnectFeedback] = useState<Record<string, string>>({});

  useEffect(() => {
    if (focusedQuery && focusedQuery.trim()) {
      setSearchQuery(focusedQuery.trim());
    }
  }, [focusedQuery]);

  useEffect(() => {
    if (activeInviteCode) {
      setInviteCodeInput(activeInviteCode);
    }
  }, [activeInviteCode]);

  const handleInviteLookupSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!onLookupInviteCode || lookupBusy) return;
    const clean = inviteCodeInput.trim().toUpperCase();
    if (!clean) {
      setLookupError('Enter an organiser invitation code (e.g. LAKE-1234).');
      return;
    }
    setLookupBusy(true);
    setLookupError('');
    try {
      await onLookupInviteCode(clean);
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Invitation code not found.');
    } finally {
      setLookupBusy(false);
    }
  };

  const handleSendConnectRequest = async (payload: {
    keyId: string;
    organizerId?: string;
    organizerName: string;
    offerId?: string;
    tripTitle: string;
  }) => {
    if (!traveler) {
      onOpenSignIn();
      return;
    }
    if (!onRequestAdventureConnection || connectBusy) return;
    setConnectBusy(true);
    try {
      await onRequestAdventureConnection({
        organizerId: payload.organizerId,
        organizerName: payload.organizerName,
        offerId: payload.offerId,
        tripTitle: payload.tripTitle,
        message: connectNote.trim() || undefined,
      });
      setConnectTargetId(null);
      setConnectNote('');
      setConnectFeedback((prev) => ({
        ...prev,
        [payload.keyId]: `Request sent to SIK Safaris Owner to connect you with ${payload.organizerName}.`,
      }));
    } catch (err) {
      setConnectFeedback((prev) => ({
        ...prev,
        [payload.keyId]:
          err instanceof Error ? err.message : 'Could not send connection request.',
      }));
    } finally {
      setConnectBusy(false);
    }
  };

  const trimmedQuery = searchQuery.trim();
  const hasQuery = trimmedQuery.length > 0;

  const runSearch = useCallback(
    async (rawQuery: string, filterType: 'all' | 'trip' | 'adventure') => {
      const clean = rawQuery.trim();
      const requestId = ++searchRequestIdRef.current;
      if (!clean) {
        setSearchedOffers(null);
        setSearching(false);
        return;
      }
      setSearching(true);
      try {
        const res = await onSearchTrips({
          q: clean,
          scope: 'offers',
          type: filterType,
        });
        if (searchRequestIdRef.current !== requestId) return;
        const rawOffers = Array.isArray(res?.offers) ? res.offers : [];
        setSearchedOffers(
          rawOffers.filter(
            (offer) =>
              (offer.createdByRole === 'owner' ||
                (offer.createdByRole === 'organiser' && Boolean(offer.organiserId || offer.organizerId))) &&
              offer.active !== false &&
              (offer.createdByRole === 'owner'
                ? offer.approvalStatus !== 'rejected'
                : offer.approvalStatus === 'approved')
          )
        );
      } catch {
        if (searchRequestIdRef.current === requestId) {
          setSearchedOffers([]);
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
    if (!traveler || !trimmedQuery) {
      searchRequestIdRef.current += 1;
      setSearchedOffers(null);
      setSearching(false);
      return;
    }
    const timer = window.setTimeout(() => {
      void runSearch(trimmedQuery, typeFilter);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [traveler, trimmedQuery, typeFilter, runSearch]);

  const handleClearSearch = () => {
    searchRequestIdRef.current += 1;
    setSearchQuery('');
    setSearchedOffers(null);
    setSearching(false);
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!traveler) return;
    if (trimmedQuery) {
      void runSearch(trimmedQuery, typeFilter);
    } else {
      handleClearSearch();
    }
  };

  const visibleOffers = hasQuery
    ? (searchedOffers ?? []).filter(
        (offer) =>
          (offer.createdByRole === 'owner' ||
            (offer.createdByRole === 'organiser' && Boolean(offer.organiserId || offer.organizerId))) &&
          (typeFilter === 'all' || offer.offerType === typeFilter)
      )
    : [];

  const handleConfirmDelete = async (id: string) => {
    if (!onDeleteOffer) return;
    setDeletingId(id);
    try {
      await onDeleteOffer(id);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  const handleAuthorizeDecision = async (id: string, decision: 'approved' | 'rejected') => {
    if (!onAuthorizeOffer || authBusyId) return;
    setAuthBusyId(id);
    try {
      await onAuthorizeOffer(id, decision);
    } finally {
      setAuthBusyId(null);
    }
  };

  return (
    <section
      id="organizer-offers-section"
      aria-label="Other trip organisers offers"
      className="max-w-[1440px] mx-auto px-3.5 sm:px-6 lg:px-10 pt-10 sm:pt-14"
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 sm:gap-5 mb-6">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#181D17] dark:text-[#EEF3EC] tracking-tight">
            Trip Organisers
          </h2>
          <p className="mt-1.5 text-sm text-[#5A6657] dark:text-[#A4B2A0] max-w-2xl">
            Curated trips, adventures, and local escapes hosted by approved East Africa Trip Organisers. Sign up or sign in to view offers, see who is organising each trip, and reserve your seat.
          </p>
        </div>

        {traveler && (
          <div className="flex flex-wrap items-center gap-3">
            <div
              role="tablist"
              aria-label="Filter organiser offers by type"
              className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#EDF1EB] dark:bg-[#1B2219] border border-[#D4DDD0] dark:border-[#2E382B] rounded-xl max-w-full"
            >
              {(
                [
                  { key: 'all', label: 'All' },
                  { key: 'trip', label: 'Trips' },
                  { key: 'adventure', label: 'Adventures' },
                ] as const
              ).map((tab) => {
                const selected = typeFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setTypeFilter(tab.key)}
                    className={`px-3 sm:px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums cursor-pointer ${
                      selected
                        ? 'bg-[#2B302A] dark:bg-[#4A7043] text-white shadow-xs'
                        : 'text-[#3B4539] dark:text-[#C8D3C4] hover:text-[#181D17] dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {isOwner && (
              <button
                type="button"
                onClick={onOpenAddOffer}
                className="safari-btn-hover inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-[#2B302A] hover:bg-[#1E221D] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Organiser Offer</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Direct Organiser Invitation Code Spot Reservation Bar */}
      {onLookupInviteCode && (
        <div className="mb-6 bg-white dark:bg-[#151B14] border border-[#C7D8C2] dark:border-[#2E382B] rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#EDF6EB] dark:bg-[#1E2E1B] border border-[#C7D8C2] dark:border-[#394B35] text-[#2E502B] dark:text-[#CBE6C6] shrink-0">
                <KeyRound className="w-4 h-4" aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-display text-sm sm:text-base font-bold text-[#181D17] dark:text-[#EEF3EC]">
                  Have a Trip Organiser Invitation Code?
                </h3>
                <p className="text-xs text-[#5A6657] dark:text-[#A4B2A0]">
                  Enter a Trip Organiser&apos;s code to jump straight to their trips &amp; reserve your spot directly in their dashboard.
                </p>
              </div>
            </div>

            <form onSubmit={handleInviteLookupSubmit} className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={inviteCodeInput}
                onChange={(e) => {
                  setInviteCodeInput(e.target.value.toUpperCase());
                  setLookupError('');
                }}
                placeholder="Enter invite code..."
                aria-label="Organiser invitation code"
                className="min-h-[40px] flex-1 sm:flex-initial min-w-[140px] sm:w-56 px-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] focus:bg-white dark:focus:bg-[#222A20] font-mono text-xs font-bold uppercase text-[#181D17] dark:text-[#EEF3EC]"
              />
              <button
                type="submit"
                disabled={lookupBusy}
                className="min-h-[40px] px-4 rounded-xl bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {lookupBusy ? 'Opening...' : 'Open Organiser Trips'}
              </button>
              {inviteLookup && onClearInviteLookup && (
                <button
                  type="button"
                  onClick={() => {
                    setInviteCodeInput('');
                    setLookupError('');
                    onClearInviteLookup();
                  }}
                  aria-label="Clear invite lookup"
                  className="min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] hover:bg-[#EDF1EB] dark:hover:bg-[#1E261C] text-xs font-semibold text-[#5A6657] dark:text-[#CBD5C8] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </form>
          </div>

          {lookupError && (
            <p className="text-xs font-semibold text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3 py-2">
              {lookupError}
            </p>
          )}

          {inviteLookup && (
            <div className="rounded-2xl border border-[#B8D8B0] dark:border-[#394B35] bg-[#EDF6EB]/65 dark:bg-[#1A2418] p-3.5 sm:p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  {inviteLookup.organizer.logoUrl ? (
                    <img
                      src={inviteLookup.organizer.logoUrl}
                      alt={inviteLookup.organizer.businessName}
                      className="w-9 h-9 rounded-xl object-contain bg-white border border-[#DCE3D9] p-1"
                    />
                  ) : (
                    <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#2E502B] text-white font-mono text-xs font-bold">
                      {inviteLookup.organizer.initials}
                    </span>
                  )}
                  <div>
                    <p className="font-display text-sm font-bold text-[#14532D] dark:text-[#CBE6C6]">
                      {inviteLookup.organizer.businessName} · Direct Spot Reservations
                    </p>
                    <p className="text-[11px] text-[#1F3A1D] dark:text-[#A4B2A0]">
                      {inviteLookup.organizer.location}, {inviteLookup.organizer.country} · Code{' '}
                      <span className="font-mono font-bold">{inviteLookup.organizer.inviteCode}</span>
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-semibold text-[#2E502B] dark:text-[#B8D8B0]">
                  {inviteLookup.offers.length + inviteLookup.incomingEvents.length} open departures
                </span>
              </div>

              {inviteLookup.offers.length === 0 && inviteLookup.incomingEvents.length === 0 ? (
                <p className="text-xs text-[#4C5849] dark:text-[#CBD5C8] bg-white dark:bg-[#151B14] rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] p-3">
                  This Trip Organiser has not published open departures yet.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {[...inviteLookup.offers, ...inviteLookup.incomingEvents].map((item) => {
                    const isOffer = 'offerType' in item;
                    const itemType = isOffer ? item.offerType : item.eventType;
                    const dateVal = isOffer ? item.departureDate : item.eventDate;
                    const locVal = isOffer ? item.destination : item.location;
                    const itemPrice =
                      item.priceCurrency && typeof item.priceAmount === 'number' && item.priceAmount > 0
                        ? formatTicketMoney(item.priceAmount, item.priceCurrency)
                        : formatMoney(
                            isOffer ? item.pricePerPersonUsd : item.priceUsd ?? 0,
                            currency,
                            currencyRates
                          );
                    const hasRemaining = typeof item.spotsRemaining === 'number';
                    const isAdventure = itemType === 'adventure';

                    return (
                      <div
                        key={item.id}
                        className="rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] p-3.5 flex flex-col justify-between gap-2.5"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase text-[#2E502B] dark:text-[#B8D8B0]">
                            <span>{isAdventure ? 'Adventure' : 'Trip'}</span>
                            {hasRemaining && (
                              <span className="px-2 py-0.5 rounded bg-[#EDF6EB] dark:bg-[#1E2E1B] text-[#14532D] dark:text-[#CBE6C6] tabular-nums">
                                {item.spotsRemaining} spots left
                              </span>
                            )}
                          </div>
                          <h4 className="mt-1 font-display text-sm font-bold text-[#181D17] dark:text-[#EEF3EC] line-clamp-1">
                            {item.title}
                          </h4>
                          <p className="text-[11px] text-[#5A6657] dark:text-[#A4B2A0] truncate">
                            {locVal}, {item.country} · {formatOfferDate(dateVal)}
                          </p>
                          <p className="mt-1 text-xs font-bold text-[#181D17] dark:text-[#EEF3EC] tabular-nums">
                            {itemPrice} / person
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EDF1EB]">
                          {isAdventure ? (
                            <button
                              type="button"
                              onClick={() =>
                                handleSendConnectRequest({
                                  keyId: `inv_${item.id}`,
                                  organizerId: inviteLookup.organizer.id,
                                  organizerName: inviteLookup.organizer.businessName,
                                  offerId: isOffer ? item.id : undefined,
                                  tripTitle: item.title,
                                })
                              }
                              className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg border border-[#C7D8C2] bg-[#EDF6EB] text-[11px] font-semibold text-[#14532D] cursor-pointer"
                            >
                              <UserPlus className="w-3.5 h-3.5" />
                              <span>Ask Owner to Connect</span>
                            </button>
                          ) : (
                            <span className="text-[10px] font-medium text-[#5A6657]">
                              Goes to {inviteLookup.organizer.initials} dashboard
                            </span>
                          )}

                          {onReserveInviteTrip && (
                            <button
                              type="button"
                              onClick={() =>
                                onReserveInviteTrip(item, inviteLookup.organizer.inviteCode)
                              }
                              className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg bg-[#2B302A] hover:bg-[#1E221D] text-white text-xs font-semibold cursor-pointer ml-auto"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#B8D8B0]" />
                              <span>Reserve Spot</span>
                            </button>
                          )}
                        </div>

                        {connectFeedback[`inv_${item.id}`] && (
                          <p className="text-[11px] font-medium text-[#14532D]">
                            {connectFeedback[`inv_${item.id}`]}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {!traveler ? (
        <div className="bg-white dark:bg-[#151B14] border border-[#DCE3D9] dark:border-[#2E382B] rounded-2xl p-5 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-5 sm:gap-6 shadow-xs">
          <div className="flex items-start gap-4 max-w-2xl">
            <div className="w-12 h-12 rounded-2xl bg-[#EDF6EB] dark:bg-[#1E2E1B] border border-[#C7D8C2] dark:border-[#394B35] flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5 text-[#2E502B] dark:text-[#CBE6C6]" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#2E502B] dark:text-[#B8D8B0]">
                <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Member Exclusive Directory</span>
              </div>
              <h3 className="font-display text-lg sm:text-xl font-bold text-[#181D17] dark:text-[#EEF3EC]">
                Sign up to unlock trip offers from other trip organisers
              </h3>
              <p className="text-xs sm:text-sm text-[#5A6657] dark:text-[#A4B2A0] leading-relaxed">
                Once you create an account or sign in, you immediately gain access to verified group trips, island hops, and guided adventures from independent partner organisers across Uganda and East Africa.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenSignIn}
              className="safari-btn-hover inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#2B302A] hover:bg-[#1E221D] text-white text-xs sm:text-sm font-semibold cursor-pointer"
            >
              <UserCheck className="w-4 h-4 text-[#B8D8B0]" aria-hidden="true" />
              <span>Sign Up / Sign In to View</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="space-y-1.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-md">
                <Search
                  className="w-4 h-4 text-[#5A6657] dark:text-[#9AA696] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSearchQuery(val);
                    if (!val.trim()) {
                      searchRequestIdRef.current += 1;
                      setSearchedOffers(null);
                      setSearching(false);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape' && searchQuery) {
                      e.preventDefault();
                      handleClearSearch();
                    }
                  }}
                  placeholder="Search for a trip by name or destination..."
                  aria-label="Search organiser trips by name or destination"
                  className="w-full min-h-[42px] pl-10 pr-10 py-2 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs sm:text-sm text-[#181D17] dark:text-[#EEF3EC] placeholder:text-[#7A8777] focus:outline-none focus:border-[#2E502B] [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-cancel-button]:hidden"
                />
                {searchQuery.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-7 h-7 rounded-lg text-[#5A6657] dark:text-[#A4B2A0] hover:text-[#181D17] dark:hover:text-white hover:bg-[#EDF1EB] dark:hover:bg-[#222A20] transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </form>

              {hasQuery && !searching && (
                <p className="text-xs text-[#5A6657] dark:text-[#A4B2A0] tabular-nums">
                  Showing <span className="font-bold text-[#181D17] dark:text-[#EEF3EC]">{visibleOffers.length}</span>{' '}
                  {visibleOffers.length === 1 ? 'offer' : 'offers'}
                </p>
              )}
            </div>

            {!hasQuery && (
              <p className="text-xs text-[#5A6657] dark:text-[#A4B2A0]">
                Search for a trip by name or destination.
              </p>
            )}
          </div>

          {!hasQuery ? null : searching && searchedOffers === null ? (
            <div className="bg-white dark:bg-[#151B14] border border-[#DCE3D9] dark:border-[#2E382B] rounded-2xl p-6 sm:p-8 text-center">
              <p className="text-sm font-medium text-[#5A6657] dark:text-[#A4B2A0]">
                Searching trips...
              </p>
            </div>
          ) : visibleOffers.length === 0 ? (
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
                No organiser trips matched &ldquo;{trimmedQuery}&rdquo;
                {typeFilter !== 'all' ? ` in ${typeFilter === 'trip' ? 'Trips' : 'Adventures'}` : ''}. Try a different name or destination, or clear your search.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={handleClearSearch}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] text-xs font-semibold text-[#181D17] dark:text-[#EEF3EC] hover:bg-[#EDF1EB] dark:hover:bg-[#222A20] transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Clear Search</span>
                </button>
                {isOwner && (
                  <button
                    type="button"
                    onClick={onOpenAddOffer}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-[#2B302A] hover:bg-[#1E221D] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Add Organiser Offer</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {visibleOffers.map((offer) => {
                const isAdventure = offer.offerType === 'adventure';
                const whatsAppHref = isAdventure
                  ? null
                  : formatWhatsAppHref(offer.organizerWhatsapp || offer.organizerPhone);
                const bookedGuests = bookings
                  .filter((b) => b.packageId === offer.id && b.status !== 'Cancelled')
                  .reduce((sum, b) => sum + Math.max(1, b.guests || 1), 0);
                const spotsRemaining =
                  typeof offer.spotsAvailable === 'number' && offer.spotsAvailable > 0
                    ? Math.max(0, offer.spotsAvailable - bookedGuests)
                    : undefined;
                const hasNativePrice =
                  offer.priceCurrency &&
                  typeof offer.priceAmount === 'number' &&
                  Number.isFinite(offer.priceAmount) &&
                  offer.priceAmount > 0;
                const priceDisplay = hasNativePrice
                  ? formatTicketMoney(offer.priceAmount!, offer.priceCurrency!)
                  : formatMoney(offer.pricePerPersonUsd, currency, currencyRates);
                const showUsdHint =
                  hasNativePrice &&
                  offer.priceCurrency !== currency &&
                  offer.pricePerPersonUsd > 0;

                return (
                  <article
                    key={offer.id}
                    className={`bg-white dark:bg-[#151B14] border rounded-2xl overflow-hidden flex flex-col shadow-xs transition-shadow hover:shadow-md ${
                      offer.active === false
                        ? 'border-amber-300 dark:border-amber-700 opacity-90'
                        : 'border-[#DCE3D9] dark:border-[#2E382B]'
                    }`}
                  >
                    <div className="relative h-48 overflow-hidden bg-[#EDF1EB]">
                      <img
                        src={offer.imageUrl}
                        alt={offer.title}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent pointer-events-none" />

                      <div className="absolute top-3 left-3 right-3 flex items-start justify-between gap-2">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/95 text-[#181D17] text-[11px] font-bold shadow-xs">
                          <Building2 className="w-3 h-3 text-[#2E502B]" aria-hidden="true" />
                          <span className="truncate max-w-[180px]">{offer.organizerName}</span>
                        </span>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {isOwner && offer.organizerId && offer.approvalStatus !== 'approved' ? (
                            <span
                              className={`px-2 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wide ${
                                offer.approvalStatus === 'rejected'
                                  ? 'bg-[#FEE2E2] text-[#991B1B]'
                                  : 'bg-amber-100 text-amber-900'
                              }`}
                            >
                              {offer.approvalStatus === 'rejected'
                                ? 'Rejected'
                                : 'Needs Authorization'}
                            </span>
                          ) : isOwner && offer.active === false ? (
                            <span className="px-2 py-1 rounded-lg bg-amber-100 text-amber-900 text-[10px] font-bold uppercase tracking-wide">
                              Paused
                            </span>
                          ) : null}
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#181D17]/85 text-white text-[10px] font-bold uppercase tracking-wider">
                            {offer.offerType === 'trip' ? (
                              <Palmtree className="w-3 h-3 text-[#B8D8B0]" aria-hidden="true" />
                            ) : (
                              <Compass className="w-3 h-3 text-[#B8D8B0]" aria-hidden="true" />
                            )}
                            <span>{offer.offerType === 'trip' ? 'Trip' : 'Adventure'}</span>
                          </span>
                        </div>
                      </div>

                      <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2 text-white">
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold text-white/90 flex items-center gap-1 truncate">
                            <MapPin className="w-3 h-3 text-[#B8D8B0] shrink-0" aria-hidden="true" />
                            <span className="truncate">
                              {offer.destination} · {offer.country}
                            </span>
                          </p>
                          <h3 className="font-display text-base font-bold leading-snug line-clamp-1">
                            {offer.title}
                          </h3>
                        </div>

                        <div className="shrink-0 text-right bg-black/55 backdrop-blur-xs px-2.5 py-1 rounded-lg">
                          <p className="text-xs font-bold tabular-nums text-white">
                            {priceDisplay}
                          </p>
                          {showUsdHint && (
                            <p className="text-[10px] text-white/80 tabular-nums">
                              ≈ {formatMoney(offer.pricePerPersonUsd, currency, currencyRates)}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="p-4 sm:p-5 flex-1 flex flex-col gap-3">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-medium text-[#4C5849] dark:text-[#CBD5C8] tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays className="w-3.5 h-3.5 text-[#2E502B] dark:text-[#B8D8B0]" aria-hidden="true" />
                          <span>
                            {formatOfferDate(offer.departureDate)} · {offer.durationLabel}
                          </span>
                        </span>
                        {typeof offer.spotsAvailable === 'number' && offer.spotsAvailable > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <Users className="w-3.5 h-3.5 text-[#2E502B] dark:text-[#B8D8B0]" aria-hidden="true" />
                            <span>
                              {spotsRemaining !== undefined
                                ? `${spotsRemaining} of ${offer.spotsAvailable} spots left`
                                : `${offer.spotsAvailable} spots`}
                            </span>
                          </span>
                        )}
                      </div>

                      {offer.organizerLocation && (
                        <p className="text-[11px] text-[#5A6657] dark:text-[#A4B2A0]">
                          Hosted by{' '}
                          <span className="font-semibold text-[#181D17] dark:text-[#EEF3EC]">
                            {offer.organizerName}
                          </span>{' '}
                          ({offer.organizerLocation})
                        </p>
                      )}

                      {offer.summary && (
                        <p className="text-xs text-[#3B4539] dark:text-[#CBD5C8] leading-relaxed line-clamp-2">
                          {offer.summary}
                        </p>
                      )}

                      {offer.pickupPoints && offer.pickupPoints.length > 0 && (
                        <div className="rounded-xl bg-[#F8FAF7] dark:bg-[#1B2219] border border-[#E5EBE2] dark:border-[#2A3327] px-3 py-2 space-y-1">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-[#2E502B] dark:text-[#B8D8B0] flex items-center gap-1">
                            <Navigation className="w-3 h-3" aria-hidden="true" />
                            <span>Pickup Points</span>
                          </p>
                          <p className="text-[11px] text-[#3B4539] dark:text-[#CBD5C8] line-clamp-2">
                            {offer.pickupPoints.join(' · ')}
                          </p>
                        </div>
                      )}

                      {offer.highlights && offer.highlights.length > 0 && (
                        <ul className="space-y-1 text-[11px] text-[#3B4539] dark:text-[#CBD5C8]">
                          {offer.highlights.slice(0, 3).map((item, idx) => (
                            <li key={`${offer.id}-hl-${idx}`} className="flex items-start gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#2E502B] dark:bg-[#B8D8B0] mt-1.5 shrink-0" />
                              <span className="line-clamp-1">{item}</span>
                            </li>
                          ))}
                        </ul>
                      )}

                      <div className="mt-auto pt-3 border-t border-[#EDF1EB] dark:border-[#242D22] space-y-2.5">
                        {isAdventure && connectTargetId === offer.id && (
                          <div className="rounded-xl border border-[#C7D8C2] dark:border-[#394B35] bg-[#EDF6EB] dark:bg-[#1E2E1B] p-2.5 space-y-2">
                            <p className="text-[11px] font-semibold text-[#14532D] dark:text-[#CBE6C6]">
                              Direct chat with Adventure organisers is coordinated through SIK Safaris Owner.
                            </p>
                            <input
                              type="text"
                              value={connectNote}
                              onChange={(e) => setConnectNote(e.target.value)}
                              placeholder="Optional note or preferred date for Owner..."
                              className="w-full min-h-[34px] px-2.5 rounded-lg border border-[#C7D8C2] dark:border-[#394B35] bg-white dark:bg-[#151B14] text-xs text-[#181D17] dark:text-[#EEF3EC]"
                            />
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setConnectTargetId(null)}
                                className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-[#5A6657] dark:text-[#A4B2A0] cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={connectBusy}
                                onClick={() =>
                                  handleSendConnectRequest({
                                    keyId: offer.id,
                                    organizerId: offer.organizerId,
                                    organizerName: offer.organizerName,
                                    offerId: offer.id,
                                    tripTitle: offer.title,
                                  })
                                }
                                className="px-3 py-1 rounded-lg bg-[#2E502B] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                              >
                                {connectBusy ? 'Sending...' : 'Send Request to Owner'}
                              </button>
                            </div>
                          </div>
                        )}

                        {connectFeedback[offer.id] && (
                          <p className="text-[11px] font-medium text-[#14532D] bg-[#EDF6EB] border border-[#C7D8C2] rounded-lg px-2.5 py-1.5">
                            {connectFeedback[offer.id]}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            {isAdventure ? (
                              onRequestAdventureConnection ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConnectTargetId((prev) =>
                                      prev === offer.id ? null : offer.id
                                    )
                                  }
                                  className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-xl border border-[#C7D8C2] bg-[#EDF6EB] hover:bg-[#DCEFD7] text-[11px] font-semibold text-[#14532D] transition-colors cursor-pointer"
                                  title="Request SIK Safaris Owner to connect you with this adventure organiser"
                                >
                                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Connect via Owner</span>
                                </button>
                              ) : (
                                <span className="text-[11px] font-medium text-[#5A6657]">
                                  Owner Coordinated
                                </span>
                              )
                            ) : (
                              <>
                                {whatsAppHref && (
                                  <a
                                    href={whatsAppHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-xl border border-[#C7D8C2] bg-[#EDF6EB] hover:bg-[#DCEFD7] text-[11px] font-semibold text-[#14532D] transition-colors"
                                    title={`Chat with ${offer.organizerName} on WhatsApp`}
                                  >
                                    <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>WhatsApp</span>
                                  </a>
                                )}
                                {offer.organizerPhone && !whatsAppHref && (
                                  <a
                                    href={`tel:${offer.organizerPhone}`}
                                    className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] hover:bg-[#EDF1EB] text-[11px] font-semibold text-[#181D17] transition-colors"
                                  >
                                    <Phone className="w-3.5 h-3.5 text-[#2E502B]" aria-hidden="true" />
                                    <span>Call</span>
                                  </a>
                                )}
                              </>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 ml-auto">
                          {isOwner && offer.organizerId && onAuthorizeOffer && (
                            <>
                              {offer.approvalStatus !== 'approved' && (
                                <button
                                  type="button"
                                  disabled={authBusyId === offer.id}
                                  onClick={() => handleAuthorizeDecision(offer.id, 'approved')}
                                  className="min-h-[36px] px-2.5 rounded-xl bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                                >
                                  {authBusyId === offer.id ? '...' : 'Authorize'}
                                </button>
                              )}
                              {offer.approvalStatus !== 'rejected' && (
                                <button
                                  type="button"
                                  disabled={authBusyId === offer.id}
                                  onClick={() => handleAuthorizeDecision(offer.id, 'rejected')}
                                  className="min-h-[36px] px-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#991B1B] text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                                >
                                  Reject
                                </button>
                              )}
                            </>
                          )}
                          {isOwner && (
                            <>
                              <button
                                type="button"
                                onClick={() => onOpenEditOffer(offer)}
                                aria-label={`Edit ${offer.title}`}
                                className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] px-2.5 rounded-xl border border-[#DCE3D9] bg-white hover:bg-[#EDF1EB] text-[#181D17] cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>

                              {onDeleteOffer &&
                                (confirmDeleteId === offer.id ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={deletingId === offer.id}
                                      onClick={() => handleConfirmDelete(offer.id)}
                                      className="min-h-[36px] px-2.5 rounded-xl bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                                    >
                                      {deletingId === offer.id ? '...' : 'Confirm'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="min-h-[36px] px-2 rounded-xl border border-[#DCE3D9] bg-white text-[11px] font-semibold text-[#3B4539] cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(offer.id)}
                                    aria-label={`Delete ${offer.title}`}
                                    className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] px-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#991B1B] cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                ))}
                            </>
                          )}

                          <button
                            type="button"
                            onClick={() => onBookOffer(offer)}
                            className="safari-btn-hover inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-xl bg-[#2B302A] hover:bg-[#1E221D] text-white text-xs font-semibold cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5 text-[#B8D8B0]" aria-hidden="true" />
                            <span>Book Offer</span>
                          </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
