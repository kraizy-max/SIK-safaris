import {
  Building2,
  CalendarDays,
  Compass,
  Heart,
  MapPin,
  Navigation,
  Pencil,
  Plus,
  Search,
  SearchX,
  Send,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  STARTER_UNAUTHORED_EVENT_IDS,
  formatMoney,
  formatTicketMoney,
} from '../safariData';
import type { TripSearchResponse } from '../services/api';
import { CurrencyCode, IncomingEvent, TravelerProfile, TripBooking } from '../types/safari';

interface IncomingEventsSectionProps {
  events: IncomingEvent[];
  traveler?: TravelerProfile | null;
  bookings?: TripBooking[];
  currency: CurrencyCode;
  currencyRates: Record<CurrencyCode, number>;
  isOwner: boolean;
  likingEventId: string | null;
  focusedQuery?: string;
  onSearchTrips: (params: {
    q: string;
    scope?: 'all' | 'packages' | 'offers' | 'events';
    type?: 'all' | 'trip' | 'adventure';
  }) => Promise<TripSearchResponse>;
  onToggleLike: (eventId: string) => void;
  onInquireEvent: (event: IncomingEvent) => void;
  onRequestAdventureConnection?: (payload: {
    organizerId?: string;
    organizerName: string;
    eventId?: string;
    tripTitle: string;
    message?: string;
  }) => Promise<void>;
  onOpenSignIn?: () => void;
  onOpenOwnerCreateEvent: () => void;
  onOpenOwnerEditEvent: (event: IncomingEvent) => void;
  onOpenOwnerViewLikes: (eventId?: string) => void;
  onDeleteEvent?: (id: string) => Promise<void>;
  onAuthorizeEvent?: (id: string, decision: 'approved' | 'rejected') => Promise<void>;
}

function formatEventDate(dateStr: string): string {
  if (!dateStr) return 'Upcoming';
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

export function IncomingEventsSection({
  events,
  traveler = null,
  bookings = [],
  currency,
  currencyRates,
  isOwner,
  likingEventId,
  focusedQuery,
  onSearchTrips,
  onToggleLike,
  onInquireEvent,
  onRequestAdventureConnection,
  onOpenSignIn,
  onOpenOwnerCreateEvent,
  onOpenOwnerEditEvent,
  onOpenOwnerViewLikes,
  onDeleteEvent,
  onAuthorizeEvent,
}: IncomingEventsSectionProps) {
  const [typeFilter, setTypeFilter] = useState<'all' | 'adventure' | 'trip'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchedEvents, setSearchedEvents] = useState<IncomingEvent[] | null>(null);
  const [searching, setSearching] = useState(false);
  const searchRequestIdRef = useRef(0);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [authBusyId, setAuthBusyId] = useState<string | null>(null);
  const [connectBusyId, setConnectBusyId] = useState<string | null>(null);
  const [connectSentFeedback, setConnectSentFeedback] = useState<Record<string, string>>({});

  useEffect(() => {
    if (focusedQuery && focusedQuery.trim()) {
      setSearchQuery(focusedQuery.trim());
    }
  }, [focusedQuery]);

  const trimmedQuery = searchQuery.trim();
  const hasQuery = trimmedQuery.length > 0;

  const runSearch = useCallback(
    async (rawQuery: string, filterType: 'all' | 'adventure' | 'trip') => {
      const clean = rawQuery.trim();
      const requestId = ++searchRequestIdRef.current;
      if (!clean) {
        setSearchedEvents(null);
        setSearching(false);
        return;
      }
      setSearching(true);
      try {
        const res = await onSearchTrips({
          q: clean,
          scope: 'events',
          type: filterType,
        });
        if (searchRequestIdRef.current !== requestId) return;

        // Preserve local liked state from hydrated events when matching by id
        const localById = new Map(events.map((ev) => [ev.id, ev]));
        const rawEvents = Array.isArray(res?.events) ? res.events : [];
        setSearchedEvents(
          rawEvents
            .filter(
              (ev) =>
                (ev.createdByRole === 'owner' ||
                  (ev.createdByRole === 'organiser' && Boolean(ev.organiserId || ev.organizerId))) &&
                (ev.createdByRole === 'owner'
                  ? ev.approvalStatus !== 'rejected'
                  : ev.approvalStatus === 'approved')
            )
            .map((ev) => {
              const local = localById.get(ev.id);
              return local ? { ...ev, likedByMe: local.likedByMe, likesCount: local.likesCount } : ev;
            })
        );
      } catch {
        if (searchRequestIdRef.current === requestId) {
          setSearchedEvents([]);
        }
      } finally {
        if (searchRequestIdRef.current === requestId) {
          setSearching(false);
        }
      }
    },
    [onSearchTrips, events]
  );

  useEffect(() => {
    if (!trimmedQuery) {
      searchRequestIdRef.current += 1;
      setSearchedEvents(null);
      setSearching(false);
      return;
    }
    const timer = window.setTimeout(() => {
      void runSearch(trimmedQuery, typeFilter);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [trimmedQuery, typeFilter, runSearch]);

  const handleClearSearch = () => {
    searchRequestIdRef.current += 1;
    setSearchQuery('');
    setSearchedEvents(null);
    setSearching(false);
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (trimmedQuery) {
      void runSearch(trimmedQuery, typeFilter);
    } else {
      handleClearSearch();
    }
  };

  const visibleEvents = events.filter((ev) => {
    if (STARTER_UNAUTHORED_EVENT_IDS.includes(ev.id)) return false;
    const isCreator =
      ev.createdByRole === 'owner' ||
      (ev.createdByRole === 'organiser' && Boolean(ev.organiserId || ev.organizerId)) ||
      !ev.createdByRole;
    if (!isCreator) return false;
    const isAuthorized = !ev.organizerId
      ? ev.approvalStatus !== 'rejected'
      : ev.approvalStatus === 'approved';
    return isOwner || isAuthorized;
  });

  const sortedVisibleEvents = [...visibleEvents].sort(
    (a, b) => (Date.parse(b.createdAt || '') || 0) - (Date.parse(a.createdAt || '') || 0)
  );

  const postedFilteredEvents = sortedVisibleEvents.filter(
    (ev) => typeFilter === 'all' || ev.eventType === typeFilter
  );

  const filteredEvents = hasQuery
    ? (() => {
        const qLower = trimmedQuery.toLowerCase();
        const merged = new Map<string, IncomingEvent>();
        for (const ev of searchedEvents ?? []) {
          if (STARTER_UNAUTHORED_EVENT_IDS.includes(ev.id)) continue;
          const isAuthorizedCreator =
            ev.createdByRole === 'owner' ||
            (ev.createdByRole === 'organiser' && Boolean(ev.organiserId || ev.organizerId));
          if (isAuthorizedCreator && (typeFilter === 'all' || ev.eventType === typeFilter)) {
            merged.set(ev.id, ev);
          }
        }
        for (const ev of postedFilteredEvents) {
          const matchesLocal = [ev.title, ev.location, ev.country, ev.summary, ev.organizerName].some(
            (field) => typeof field === 'string' && field.toLowerCase().includes(qLower)
          );
          if (matchesLocal && !merged.has(ev.id)) {
            merged.set(ev.id, ev);
          }
        }
        return Array.from(merged.values());
      })()
    : postedFilteredEvents;

  const totalLikesCount = visibleEvents.reduce((sum, ev) => sum + (ev.likesCount || 0), 0);

  const handleConfirmDelete = async (id: string) => {
    if (!onDeleteEvent) return;
    setDeletingId(id);
    try {
      await onDeleteEvent(id);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  const handleAuthorizeDecision = async (id: string, decision: 'approved' | 'rejected') => {
    if (!onAuthorizeEvent || authBusyId) return;
    setAuthBusyId(id);
    try {
      await onAuthorizeEvent(id, decision);
    } finally {
      setAuthBusyId(null);
    }
  };

  return (
    <section
      id="incoming-events-section"
      aria-label="Incoming trips and adventure events"
      className="max-w-[1440px] mx-auto px-3.5 sm:px-6 lg:px-10 pt-14"
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-6">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#181D17] dark:text-[#EEF2EC] tracking-tight">
            Incoming Events
          </h2>
          <p className="mt-1.5 text-sm text-[#5A6657] dark:text-[#A4B0A0] max-w-2xl">
            Upcoming group trips and guided adventures posted by SIK Safaris and approved Trip Organisers. Like or reserve any event to get early updates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            role="tablist"
            aria-label="Filter incoming events by type"
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#EDF1EB] dark:bg-[#1E261C] border border-[#D4DDD0] dark:border-[#2E382B] rounded-xl"
          >
            {(
              [
                { key: 'all', label: 'All' },
                { key: 'adventure', label: 'Adventures' },
                { key: 'trip', label: 'Trips' },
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
                      ? 'bg-[#2B302A] text-white shadow-xs'
                      : 'text-[#3B4539] dark:text-[#CBD5C8] hover:text-[#181D17] dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {isOwner && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenOwnerViewLikes()}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] hover:bg-[#EDF1EB] dark:hover:bg-[#1E261C] text-xs font-semibold text-[#181D17] dark:text-[#EEF2EC] transition-colors whitespace-nowrap shrink-0 tabular-nums cursor-pointer"
              >
                <Heart className="w-3.5 h-3.5 text-[#991B1B]" aria-hidden="true" />
                <span>Client Likes ({totalLikesCount})</span>
              </button>
              <button
                type="button"
                onClick={onOpenOwnerCreateEvent}
                className="safari-btn-hover inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-[#2B302A] hover:bg-[#1E221D] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Post Incoming Event</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Trip Search Bar */}
      <div className="mb-6 space-y-1.5">
        <form onSubmit={handleSearchSubmit} className="relative max-w-md">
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
                setSearchedEvents(null);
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
            aria-label="Search incoming trips by name or destination"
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          {!hasQuery ? (
            <p className="text-xs text-[#5A6657] dark:text-[#A4B0A0]">
              {sortedVisibleEvents.length > 0
                ? 'Showing posted incoming trips & adventures · Search above to filter by name or destination.'
                : 'Search for a trip by name or destination.'}
            </p>
          ) : (
            <span />
          )}
          {(hasQuery || sortedVisibleEvents.length > 0) && !searching && (
            <p className="text-xs text-[#5A6657] dark:text-[#A4B0A0] tabular-nums">
              Showing <span className="font-bold text-[#181D17] dark:text-[#EEF2EC]">{filteredEvents.length}</span>{' '}
              {filteredEvents.length === 1 ? 'event' : 'events'}
            </p>
          )}
        </div>
      </div>

      {!hasQuery && sortedVisibleEvents.length === 0 ? null : hasQuery && searching && searchedEvents === null && filteredEvents.length === 0 ? (
        <div className="bg-white dark:bg-[#151B14] border border-[#DCE3D9] dark:border-[#2A3327] rounded-2xl p-6 sm:p-8 text-center">
          <p className="text-sm font-medium text-[#5A6657] dark:text-[#A4B0A0]">
            Searching trips...
          </p>
        </div>
      ) : filteredEvents.length === 0 ? (
        <div
          role="status"
          aria-live="polite"
          className="bg-white dark:bg-[#151B14] border border-[#DCE3D9] dark:border-[#2A3327] rounded-2xl p-6 sm:p-8 text-center"
        >
          <div className="w-12 h-12 rounded-2xl bg-[#EDF3EB] dark:bg-[#1E2E1B] border border-[#C7D8C2] dark:border-[#394B35] flex items-center justify-center mx-auto mb-3">
            <SearchX className="w-5 h-5 text-[#2E502B] dark:text-[#9FC999]" aria-hidden="true" />
          </div>
          <p className="text-sm sm:text-base font-bold text-[#181D17] dark:text-[#EEF2EC]">
            {hasQuery
              ? 'No trips found. Try another search.'
              : `No posted ${typeFilter === 'trip' ? 'trips' : 'adventures'} yet.`}
          </p>
          <p className="mt-1.5 text-xs text-[#5A6657] dark:text-[#A4B0A0] max-w-md mx-auto">
            {hasQuery
              ? `No upcoming trips matched "${trimmedQuery}"${typeFilter !== 'all' ? ` in ${typeFilter === 'trip' ? 'Trips' : 'Adventures'}` : ''}. Try another trip name or destination, or clear your search.`
              : 'Switch to All to see other posted incoming trips and adventures.'}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            {hasQuery ? (
              <button
                type="button"
                onClick={handleClearSearch}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] text-xs font-semibold text-[#181D17] dark:text-[#EEF2EC] hover:bg-[#EDF1EB] dark:hover:bg-[#222A20] transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Clear Search</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setTypeFilter('all')}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] text-xs font-semibold text-[#181D17] dark:text-[#EEF2EC] hover:bg-[#EDF1EB] dark:hover:bg-[#222A20] transition-colors cursor-pointer"
              >
                <span>Show All Incoming Events</span>
              </button>
            )}
            {isOwner && (
              <button
                type="button"
                onClick={onOpenOwnerCreateEvent}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-[#2B302A] hover:bg-[#1E221D] text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Post Incoming Event</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
          {filteredEvents.map((ev) => {
            const isLiking = likingEventId === ev.id;
            const likesCount = ev.likesCount || 0;
            const isConfirmingDelete = confirmDeleteId === ev.id;

            return (
              <article
                key={ev.id}
                className="group/event safari-card-hover flex flex-col justify-between bg-white dark:bg-[#151B14] border border-[#DCE3D9] dark:border-[#2A3327] rounded-2xl overflow-hidden"
              >
                {/* Cover Media */}
                <div
                  onClick={isOwner ? () => onOpenOwnerEditEvent(ev) : undefined}
                  className={`relative aspect-[16/10] bg-gradient-to-br from-[#AFC4A9] to-[#7A9874] overflow-hidden ${
                    isOwner ? 'cursor-pointer' : ''
                  }`}
                >
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-[#181D17]/75 p-4 text-center">
                    <Compass className="w-7 h-7 mb-2" aria-hidden="true" />
                    <span className="text-xs font-semibold">{ev.title}</span>
                  </div>
                  {ev.imageUrl && (
                    <img
                      src={ev.imageUrl}
                      alt={ev.title}
                      referrerPolicy="no-referrer"
                      className="relative z-10 h-full w-full object-cover transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] md:group-hover/event:scale-[1.05]"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  )}
                  {isOwner && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute bottom-3 right-3 z-20 flex items-center gap-1.5"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenOwnerEditEvent(ev)}
                        className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-xl bg-white/95 hover:bg-white text-[#181D17] text-xs font-semibold shadow-sm backdrop-blur-xs cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>

                      {onDeleteEvent &&
                        (isConfirmingDelete ? (
                          <div className="inline-flex items-center gap-1 rounded-xl bg-white/95 p-1 shadow-sm">
                            <button
                              type="button"
                              disabled={deletingId === ev.id}
                              onClick={() => handleConfirmDelete(ev.id)}
                              className="min-h-[28px] px-2.5 rounded-lg bg-[#991B1B] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                            >
                              {deletingId === ev.id ? 'Deleting...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="min-h-[28px] px-2 rounded-lg text-[#4C5849] hover:bg-[#EDF1EB] text-[11px] font-semibold cursor-pointer"
                            >
                              Keep
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(ev.id)}
                            aria-label={`Delete event ${ev.title}`}
                            className="inline-flex items-center justify-center min-h-[34px] min-w-[34px] px-2.5 rounded-xl bg-white/95 hover:bg-[#FEF2F2] text-[#991B1B] text-xs font-semibold shadow-sm backdrop-blur-xs cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        ))}
                    </div>
                  )}
                </div>

                {/* Card Body */}
                <div className="p-4 sm:p-6 flex-1 flex flex-col justify-between">
                  <div>
                    {/* Clean Unboxed Metadata */}
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-[#5A6657] dark:text-[#A4B0A0] tabular-nums">
                      <span className="text-[#2E502B] dark:text-[#9FC999] font-semibold">
                        {ev.eventType === 'trip' ? 'Upcoming Trip' : 'Upcoming Adventure'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatEventDate(ev.eventDate)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{ev.durationLabel}</span>
                    </div>

                    <h3 className="mt-2 font-display text-xl font-bold text-[#181D17] dark:text-[#EEF2EC] leading-snug">
                      {ev.title}
                    </h3>

                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <p className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#EDF6EB] dark:bg-[#1E2E1B] border border-[#C7D8C2] dark:border-[#394B35] text-[11px] font-semibold text-[#1F3A1D] dark:text-[#CBE6C6]">
                        <Building2 className="w-3 h-3 text-[#2E502B] dark:text-[#9FC999] shrink-0" aria-hidden="true" />
                        <span>Organised by {ev.organizerName || 'SIK Safaris'}</span>
                      </p>
                      {isOwner && ev.organizerId && ev.approvalStatus !== 'approved' && (
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                            ev.approvalStatus === 'rejected'
                              ? 'bg-[#FEE2E2] text-[#991B1B]'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {ev.approvalStatus === 'rejected'
                            ? 'Rejected'
                            : 'Pending Owner Authorization'}
                        </span>
                      )}
                    </div>

                    <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[#4C5849] dark:text-[#A4B0A0]">
                      <MapPin className="w-3.5 h-3.5 text-[#2E502B] dark:text-[#9FC999] shrink-0" aria-hidden="true" />
                      <span>
                        {ev.location}
                        {ev.country ? `, ${ev.country}` : ''}
                      </span>
                    </p>

                    {ev.pickupPoints && ev.pickupPoints.length > 0 && (
                      <p className="mt-1.5 flex items-start gap-1.5 text-xs text-[#2E502B] dark:text-[#9FC999] font-medium">
                        <Navigation className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>Pickup: {ev.pickupPoints.join(' · ')}</span>
                      </p>
                    )}

                    {ev.summary && (
                      <p className="mt-2.5 text-sm leading-relaxed text-[#4C5849] dark:text-[#A4B0A0]">
                        {ev.summary}
                      </p>
                    )}

                    {ev.highlights.length > 0 && (
                      <ul className="mt-3 pt-3 border-t border-[#EDF1EB] dark:border-[#242D22] space-y-1 text-xs text-[#4C5849] dark:text-[#A4B0A0]">
                        {ev.highlights.slice(0, 3).map((item, idx) => (
                          <li key={`${ev.id}_hl_${idx}`} className="flex items-start gap-2">
                            <span className="text-[#2E502B] dark:text-[#9FC999] font-bold" aria-hidden="true">
                              ·
                            </span>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="mt-5 pt-4 border-t border-[#EDF1EB] dark:border-[#242D22] space-y-3">
                    {(ev.priceUsd !== undefined || ev.spotsAvailable !== undefined) && (
                      <div className="flex items-center justify-between gap-3 text-xs text-[#5A6657] dark:text-[#A4B0A0] tabular-nums">
                        {ev.priceCurrency && typeof ev.priceAmount === 'number' ? (
                          <span className="font-semibold text-[#181D17] dark:text-[#EEF2EC]">
                            {formatTicketMoney(ev.priceAmount, ev.priceCurrency)} / person
                          </span>
                        ) : ev.priceUsd !== undefined ? (
                          <span className="font-semibold text-[#181D17] dark:text-[#EEF2EC]">
                            {formatMoney(ev.priceUsd, currency, currencyRates)} / person
                          </span>
                        ) : (
                          <span />
                        )}
                        {ev.spotsAvailable !== undefined && (() => {
                          const bookedGuests = bookings
                            .filter((b) => b.packageId === ev.id && b.status !== 'Cancelled')
                            .reduce((s, b) => s + Math.max(1, b.guests || 1), 0);
                          const remaining = Math.max(0, ev.spotsAvailable - bookedGuests);
                          return (
                            <span>
                              {remaining} of {ev.spotsAvailable} spots left
                            </span>
                          );
                        })()}
                      </div>
                    )}

                    {ev.eventType === 'adventure' && ev.organizerId && onRequestAdventureConnection && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#C7D8C2] bg-[#EDF6EB] px-3 py-2">
                        <span className="text-[11px] font-medium text-[#14532D]">
                          Adventure connections handled by Owner
                        </span>
                        <button
                          type="button"
                          disabled={connectBusyId === ev.id}
                          onClick={async () => {
                            if (!traveler) {
                              onOpenSignIn?.();
                              return;
                            }
                            setConnectBusyId(ev.id);
                            try {
                              await onRequestAdventureConnection({
                                organizerId: ev.organizerId,
                                organizerName: ev.organizerName || 'Trip Organiser',
                                eventId: ev.id,
                                tripTitle: ev.title,
                              });
                              setConnectSentFeedback((prev) => ({
                                ...prev,
                                [ev.id]: `Connection request sent to Owner for ${ev.organizerName || 'this organiser'}.`,
                              }));
                            } catch (err) {
                              setConnectSentFeedback((prev) => ({
                                ...prev,
                                [ev.id]:
                                  err instanceof Error
                                    ? err.message
                                    : 'Unable to send request.',
                              }));
                            } finally {
                              setConnectBusyId(null);
                            }
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                        >
                          <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                          <span>{connectBusyId === ev.id ? 'Sending...' : 'Connect via Owner'}</span>
                        </button>
                      </div>
                    )}

                    {connectSentFeedback[ev.id] && (
                      <p className="text-[11px] font-medium text-[#14532D]">
                        {connectSentFeedback[ev.id]}
                      </p>
                    )}

                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        disabled={isLiking}
                        onClick={() => onToggleLike(ev.id)}
                        aria-pressed={ev.likedByMe}
                        className={`inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums cursor-pointer disabled:opacity-60 ${
                          ev.likedByMe
                            ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B] hover:bg-[#FEE2E2]'
                            : 'bg-[#F8FAF7] border-[#DCE3D9] text-[#181D17] hover:bg-[#EDF1EB]'
                        }`}
                      >
                        <Heart
                          className={`w-4 h-4 ${ev.likedByMe ? 'fill-current text-[#B91C1C]' : 'text-[#5A6657]'}`}
                          aria-hidden="true"
                        />
                        <span>{ev.likedByMe ? 'Liked' : 'Like'}</span>
                        <span className="text-[11px] opacity-80">({likesCount})</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onInquireEvent(ev)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-[#2B302A] hover:bg-[#1E221D] text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Reserve / Inquire</span>
                      </button>
                    </div>

                    {isOwner && (
                      <div className="pt-2 border-t border-[#F1F5EF] space-y-2 text-xs">
                        {ev.organizerId && onAuthorizeEvent && (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F8FAF7] border border-[#DCE3D9] px-2.5 py-2">
                            <span className="text-[11px] font-semibold text-[#3B4539]">
                              {ev.approvalStatus === 'approved'
                                ? 'Authorized & live to travelers'
                                : ev.approvalStatus === 'rejected'
                                ? 'Hidden from travelers (rejected)'
                                : 'Awaiting your authorization'}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {ev.approvalStatus !== 'approved' && (
                                <button
                                  type="button"
                                  disabled={authBusyId === ev.id}
                                  onClick={() => handleAuthorizeDecision(ev.id, 'approved')}
                                  className="min-h-[28px] px-2.5 rounded-lg bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                                >
                                  {authBusyId === ev.id ? 'Saving...' : 'Authorize'}
                                </button>
                              )}
                              {ev.approvalStatus !== 'rejected' && (
                                <button
                                  type="button"
                                  disabled={authBusyId === ev.id}
                                  onClick={() => handleAuthorizeDecision(ev.id, 'rejected')}
                                  className="min-h-[28px] px-2.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#991B1B] text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                                >
                                  Reject
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-medium text-[#4C5849] tabular-nums">
                            <Users className="w-3.5 h-3.5 text-[#2E502B]" aria-hidden="true" />
                            <span>
                              {likesCount} {likesCount === 1 ? 'client liked' : 'clients liked'}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => onOpenOwnerViewLikes(ev.id)}
                            className="font-semibold text-[#2E502B] hover:underline cursor-pointer"
                          >
                            View Who Liked
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}

          {isOwner && (
            <button
              type="button"
              onClick={onOpenOwnerCreateEvent}
              className="min-h-[240px] flex flex-col items-center justify-center gap-2.5 p-6 rounded-2xl border-2 border-dashed border-[#C7D8C2] dark:border-[#394B35] bg-[#F8FAF7] dark:bg-[#151B14] hover:bg-[#EDF6EB] dark:hover:bg-[#1B2219] hover:border-[#2E502B] text-[#181D17] dark:text-[#EEF2EC] transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#2B302A] text-white shadow-xs">
                <Plus className="w-5 h-5" aria-hidden="true" />
              </span>
              <span className="font-display text-base font-bold">Click to Post New Event</span>
              <span className="text-xs text-[#5A6657] dark:text-[#A4B0A0] max-w-[220px] text-center">
                Add destination, pickup points, flexible currency price, and days.
              </span>
            </button>
          )}
        </div>
      )}
    </section>
  );
}
