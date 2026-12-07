import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Plus,
  Trash2,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { CURRENCY_CONFIG, CURRENCY_LIST, GALLERY_PRESETS } from '../data/safariData';
import { CurrencyCode, IncomingEvent, PackageType } from '../types/safari';
import { UgandaBeachSelector } from './UgandaBeachSelector';

interface WorkoutCalendarProps {
  events?: IncomingEvent[];
  isOwner?: boolean;
  currency?: CurrencyCode;
  currencyRates?: Record<CurrencyCode, number>;
  onAddEvent?: (payload: {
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
  onDeleteEvent?: (id: string) => Promise<void>;
  onInquireEvent?: (event: IncomingEvent) => void;
}

const WEEKDAY_LABELS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;

function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function normalizeEventDateKey(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return toDateKey(parsed);
}

function formatCompactReadableDate(dateKey: string): string {
  const date = parseDateKey(dateKey);
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function WorkoutCalendar({
  events = [],
  isOwner = false,
  currency = 'USD',
  currencyRates,
  onAddEvent,
  onDeleteEvent,
  onInquireEvent,
}: WorkoutCalendarProps) {
  const todayKey = useMemo(() => toDateKey(new Date()), []);

  const [viewMonth, setViewMonth] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);
  const [eventFormOpen, setEventFormOpen] = useState(false);

  // Owner add calendar event form fields
  const [eventTitle, setEventTitle] = useState('');
  const [eventType, setEventType] = useState<PackageType>('adventure');
  const [eventLocation, setEventLocation] = useState('');
  const [eventCountry, setEventCountry] = useState('Uganda');
  const [eventDays, setEventDays] = useState(1);
  const [eventDuration, setEventDuration] = useState('1 Day');
  const [eventCurrency, setEventCurrency] = useState<CurrencyCode>(currency);
  const [eventPriceText, setEventPriceText] = useState('');
  const [eventPickupText, setEventPickupText] = useState('');
  const [eventSummary, setEventSummary] = useState('');
  const [eventImageUrl, setEventImageUrl] = useState('');
  const [eventSaving, setEventSaving] = useState(false);
  const [eventFormError, setEventFormError] = useState('');
  const [deletingEventId, setDeletingEventId] = useState<string | null>(null);
  const [customBeachMode, setCustomBeachMode] = useState(false);

  useEffect(() => {
    if (!isOwner && eventFormOpen) {
      setEventFormOpen(false);
    }
  }, [isOwner, eventFormOpen]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, IncomingEvent[]>();
    for (const ev of events) {
      const dateKey = normalizeEventDateKey(ev.eventDate);
      if (!dateKey) continue;
      const existing = map.get(dateKey);
      if (existing) {
        existing.push(ev);
      } else {
        map.set(dateKey, [ev]);
      }
    }
    return map;
  }, [events]);

  const calendarCells = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const totalCells = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;

    return Array.from({ length: totalCells }, (_, idx) => {
      const cellDate = new Date(year, month, 1 - firstWeekday + idx);
      const dateKey = toDateKey(cellDate);
      const inCurrentMonth = cellDate.getMonth() === month;
      return {
        dateKey,
        dayNumber: cellDate.getDate(),
        inCurrentMonth,
        isToday: dateKey === todayKey,
        dayEvents: eventsByDate.get(dateKey) ?? [],
      };
    });
  }, [viewMonth, todayKey, eventsByDate]);

  const monthEventsCount = useMemo(() => {
    const prefix = `${viewMonth.getFullYear()}-${String(viewMonth.getMonth() + 1).padStart(2, '0')}-`;
    return events.filter((ev) => {
      const k = normalizeEventDateKey(ev.eventDate);
      return Boolean(k && k.startsWith(prefix));
    }).length;
  }, [viewMonth, events]);

  const selectedDayEvents = useMemo(
    () => eventsByDate.get(selectedDateKey) ?? [],
    [eventsByDate, selectedDateKey]
  );

  const monthHeading = viewMonth.toLocaleDateString(undefined, {
    month: 'short',
    year: 'numeric',
  });

  const handlePrevMonth = () => {
    setViewMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setViewMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const handleJumpToday = () => {
    const now = new Date();
    setViewMonth(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedDateKey(toDateKey(now));
  };

  const handleSelectCell = (dateKey: string, inCurrentMonth: boolean) => {
    setSelectedDateKey(dateKey);
    if (!inCurrentMonth) {
      const target = parseDateKey(dateKey);
      setViewMonth(new Date(target.getFullYear(), target.getMonth(), 1));
    }
  };

  const handleCreateCalendarEvent = async (e: FormEvent) => {
    e.preventDefault();
    if (!isOwner || !onAddEvent) return;

    const cleanTitle = eventTitle.trim();
    const cleanLocation = eventLocation.trim();
    if (!cleanTitle || !cleanLocation) {
      setEventFormError(
        eventType === 'trip'
          ? 'Please select an available beach or enter custom beach details.'
          : 'Event title and location are required.'
      );
      return;
    }

    setEventFormError('');
    setEventSaving(true);
    try {
      const cleanedPrice = eventPriceText.trim();
      const parsedAmount = cleanedPrice ? Number(cleanedPrice) : NaN;
      const rate =
        currencyRates?.[eventCurrency] || CURRENCY_CONFIG[eventCurrency]?.rateFromUsd || 1;
      const parsedPriceUsd =
        cleanedPrice && Number.isFinite(parsedAmount)
          ? Math.max(
              0,
              eventCurrency === 'USD'
                ? parsedAmount
                : Number((parsedAmount / rate).toFixed(6))
            )
          : undefined;

      const parsedPickups = eventPickupText
        .split(/[,;\n]/)
        .map((p) => p.trim())
        .filter(Boolean);

      const trimmedImage = eventImageUrl.trim();
      if (
        trimmedImage &&
        !/^(https?:\/\/|\/assets\/|\/src\/assets\/|data:image\/(jpeg|png|webp);base64,)/i.test(
          trimmedImage
        )
      ) {
        setEventFormError(
          'Enter a valid cover image URL starting with https://, or leave blank for the default photo.'
        );
        setEventSaving(false);
        return;
      }

      const fallbackImage =
        eventType === 'trip'
          ? GALLERY_PRESETS[4]?.url ?? GALLERY_PRESETS[0].url
          : GALLERY_PRESETS[2]?.url ?? GALLERY_PRESETS[0].url;

      await onAddEvent({
        title: cleanTitle,
        eventType,
        location: cleanLocation,
        country: eventCountry.trim() || 'Uganda',
        eventDate: selectedDateKey,
        durationLabel:
          eventDuration.trim() ||
          (eventDays === 1 ? '1 Day' : `${eventDays} Days / ${eventDays - 1} Nights`),
        durationDays: eventDays,
        priceUsd: parsedPriceUsd,
        priceCurrency: parsedPriceUsd !== undefined ? eventCurrency : undefined,
        priceAmount:
          parsedPriceUsd !== undefined && Number.isFinite(parsedAmount)
            ? parsedAmount
            : undefined,
        pickupPoints: parsedPickups,
        imageUrl: trimmedImage || fallbackImage,
        summary: eventSummary.trim(),
        highlights: [],
      });

      setEventTitle('');
      setEventLocation('');
      setEventPriceText('');
      setEventPickupText('');
      setEventImageUrl('');
      setEventSummary('');
      setEventDays(1);
      setEventDuration('1 Day');
      setCustomBeachMode(false);
      setEventFormOpen(false);
    } catch (err) {
      setEventFormError(err instanceof Error ? err.message : 'Could not save calendar event.');
    } finally {
      setEventSaving(false);
    }
  };

  const handleRemoveCalendarEvent = async (eventId: string) => {
    if (!isOwner || !onDeleteEvent) return;
    setDeletingEventId(eventId);
    try {
      await onDeleteEvent(eventId);
    } finally {
      setDeletingEventId(null);
    }
  };

  return (
    <section
      id="workout-calendar-section"
      aria-label="Safari and trips events calendar"
      className="max-w-4xl mx-auto px-3.5 sm:px-6 pt-8 sm:pt-10"
    >
      <div className="bg-white dark:bg-[#171D16] border border-[#DCE3D9] dark:border-[#2E382B] rounded-2xl p-3.5 sm:p-5 space-y-3.5">
        {/* Compact Header */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-[#EDF1EB] dark:border-[#2A3327]">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#181D17] dark:text-[#EEF2EC] tracking-tight">
              Safari &amp; Events Calendar
            </h2>
            <p className="text-[11px] text-[#5A6657] dark:text-[#A9B5A6] font-mono tabular-nums mt-0.5">
              {monthEventsCount} scheduled {monthEventsCount === 1 ? 'event' : 'events'} this month ·{' '}
              {events.length} total
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleJumpToday}
              className="min-h-[36px] px-3 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] hover:bg-[#EDF1EB] text-[11px] font-semibold text-[#181D17] dark:text-[#EEF2EC] transition-colors cursor-pointer"
            >
              Today
            </button>

            {isOwner && onAddEvent && (
              <button
                type="button"
                onClick={() => {
                  setEventFormError('');
                  setEventFormOpen((prev) => !prev);
                }}
                className={`inline-flex items-center gap-1 min-h-[36px] px-3 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                  eventFormOpen
                    ? 'bg-[#1F3A1D] text-white'
                    : 'bg-[#2E502B] hover:bg-[#1F3A1D] text-white'
                }`}
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Event</span>
              </button>
            )}
          </div>
        </div>

        {/* Side-by-Side Calendar & Selected Day Events Panel */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
          {/* Compact Monthly Grid */}
          <div className="md:col-span-6 border border-[#DCE3D9] dark:border-[#2E382B] rounded-xl p-3 bg-[#FCFDFA] dark:bg-[#1C231B]">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <h3 className="font-display text-sm font-bold text-[#181D17] dark:text-[#EEF2EC]">
                {monthHeading}
              </h3>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  aria-label="Previous month"
                  className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] hover:bg-[#EDF1EB] text-[#181D17] dark:text-[#EEF2EC] transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  aria-label="Next month"
                  className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] hover:bg-[#EDF1EB] text-[#181D17] dark:text-[#EEF2EC] transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 mb-1 text-center">
              {WEEKDAY_LABELS.map((day) => (
                <div
                  key={day}
                  className="py-0.5 text-[10px] font-semibold text-[#5A6657] dark:text-[#A9B5A6] uppercase tracking-wide"
                >
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1" role="grid" aria-label={monthHeading}>
              {calendarCells.map((cell) => {
                const isSelected = cell.dateKey === selectedDateKey;
                const hasEvents = cell.dayEvents.length > 0;

                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onClick={() => handleSelectCell(cell.dateKey, cell.inCurrentMonth)}
                    aria-pressed={isSelected}
                    aria-label={`${formatCompactReadableDate(cell.dateKey)}, ${cell.dayEvents.length} events`}
                    className={`relative h-9 sm:h-10 rounded-lg border flex flex-col items-center justify-center transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#2B302A] dark:bg-[#4A6B47] border-[#2B302A] dark:border-[#7A9874] text-white'
                        : hasEvents && cell.inCurrentMonth
                        ? 'bg-[#FEF3C7] dark:bg-[#2F2511] border-[#FCD34D] dark:border-[#785719] text-[#78350F] dark:text-[#FDE68A] hover:bg-[#FDE68A]'
                        : cell.inCurrentMonth
                        ? 'bg-white dark:bg-[#151B14] border-[#DCE3D9] dark:border-[#2E382B] text-[#181D17] dark:text-[#EEF2EC] hover:bg-[#F8FAF7]'
                        : 'bg-[#F4F6F3] dark:bg-[#121711] border-transparent text-[#8F9B8C] dark:text-[#5F6B5D] hover:bg-[#EDF1EB]'
                    }`}
                  >
                    <span
                      className={`font-mono text-xs font-bold leading-none tabular-nums ${
                        cell.isToday && !isSelected
                          ? 'underline decoration-[#2E502B] dark:decoration-[#96BA8E] decoration-2 underline-offset-2'
                          : ''
                      }`}
                    >
                      {cell.dayNumber}
                    </span>

                    {hasEvents && (
                      <span className="mt-0.5 flex items-center gap-0.5" aria-hidden="true">
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isSelected ? 'bg-[#FDE68A]' : 'bg-[#D97706]'
                          }`}
                        />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-2.5 pt-2 border-t border-[#EDF1EB] dark:border-[#2A3327] flex flex-wrap items-center gap-3 text-[10px] text-[#5A6657] dark:text-[#A9B5A6]">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#D97706]" />
                <span>Scheduled Event</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-sm bg-[#2B302A] dark:bg-[#4A6B47]" />
                <span>Selected Date</span>
              </span>
            </div>
          </div>

          {/* Selected Date Events Panel */}
          <div className="md:col-span-6 border border-[#DCE3D9] dark:border-[#2E382B] rounded-xl bg-white dark:bg-[#151B14] overflow-hidden">
            <div className="px-3.5 py-2.5 bg-[#F8FAF7] dark:bg-[#1E261C] border-b border-[#EDF1EB] dark:border-[#2A3327] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#2E502B] dark:text-[#96BA8E]">
                  <CalendarDays className="w-3 h-3" aria-hidden="true" />
                  <span>{formatCompactReadableDate(selectedDateKey)}</span>
                </div>
                <p className="text-[11px] font-mono text-[#5A6657] dark:text-[#A9B5A6] tabular-nums">
                  {selectedDayEvents.length} {selectedDayEvents.length === 1 ? 'event' : 'events'} on this date
                </p>
              </div>
              {eventFormOpen && (
                <button
                  type="button"
                  onClick={() => setEventFormOpen(false)}
                  className="text-[11px] font-semibold text-[#5A6657] dark:text-[#A9B5A6] hover:text-[#181D17] dark:hover:text-white underline cursor-pointer shrink-0"
                >
                  Close
                </button>
              )}
            </div>

            {/* Owner Quick Add Event Form */}
            {isOwner && eventFormOpen && onAddEvent && (
              <form
                onSubmit={handleCreateCalendarEvent}
                className="p-3 bg-[#EDF6EB]/60 dark:bg-[#1E2A1C] border-b border-[#DCE3D9] dark:border-[#2E382B] space-y-2"
              >
                <p className="text-[11px] font-bold text-[#14532D] dark:text-[#B8D8B0]">
                  Owner: Add Event on {selectedDateKey}
                </p>
                {eventFormError && (
                  <p className="text-[11px] font-semibold text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-2.5 py-1.5">
                    {eventFormError}
                  </p>
                )}

                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={eventType}
                    onChange={(e) => {
                      const next = e.target.value as PackageType;
                      setEventType(next);
                      setEventFormError('');
                      if (next === 'trip') {
                        setEventTitle('');
                        setEventLocation('');
                        setEventCountry('Uganda');
                        setCustomBeachMode(false);
                      } else {
                        setCustomBeachMode(false);
                      }
                    }}
                    aria-label="Event type"
                    className="w-full min-h-[36px] px-2 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs text-[#181D17] dark:text-[#EEF2EC]"
                  >
                    <option value="adventure">Adventure</option>
                    <option value="trip">Trip</option>
                  </select>
                  <div className="flex items-center rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] overflow-hidden">
                    <button
                      type="button"
                      disabled={eventDays <= 1}
                      onClick={() => {
                        const next = Math.max(1, eventDays - 1);
                        setEventDays(next);
                        setEventDuration(next === 1 ? '1 Day' : `${next} Days / ${next - 1} Nights`);
                      }}
                      aria-label="Reduce event days"
                      className="min-h-[36px] px-2 text-[#5A6657] dark:text-[#A9B5A6] hover:bg-[#EDF1EB] disabled:opacity-40 cursor-pointer text-xs font-bold"
                    >
                      -
                    </button>
                    <span className="flex-1 text-center font-mono text-xs font-semibold text-[#181D17] dark:text-[#EEF2EC] tabular-nums">
                      {eventDays}d
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const next = Math.min(60, eventDays + 1);
                        setEventDays(next);
                        setEventDuration(next === 1 ? '1 Day' : `${next} Days / ${next - 1} Nights`);
                      }}
                      aria-label="Increase event days"
                      className="min-h-[36px] px-2 text-[#5A6657] dark:text-[#A9B5A6] hover:bg-[#EDF1EB] cursor-pointer text-xs font-bold"
                    >
                      +
                    </button>
                  </div>
                  <div className="flex items-stretch gap-1">
                    <select
                      aria-label="Event price currency"
                      value={eventCurrency}
                      onChange={(e) => setEventCurrency(e.target.value as CurrencyCode)}
                      className="min-h-[36px] px-1.5 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-[11px] font-semibold text-[#181D17] dark:text-[#EEF2EC]"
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
                      value={eventPriceText}
                      onChange={(e) =>
                        setEventPriceText(
                          e.target.value.replace(/[^\d.]/g, '').replace(/^0+(?=\d)/, '')
                        )
                      }
                      placeholder="Price"
                      aria-label="Event price amount"
                      className="w-full min-w-0 min-h-[36px] px-2 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] font-mono text-xs text-[#181D17] dark:text-[#EEF2EC]"
                    />
                  </div>
                </div>

                {eventType === 'trip' ? (
                  <UgandaBeachSelector
                    compact
                    darkSupport
                    label="Available Uganda Beaches"
                    selectedTitle={eventTitle}
                    selectedLocation={eventLocation}
                    customMode={customBeachMode}
                    onSetCustomMode={setCustomBeachMode}
                    onSelectBeach={(beach) => {
                      setEventTitle(beach.name);
                      setEventLocation(beach.location);
                      setEventCountry('Uganda');
                    }}
                    onClearSelection={() => {
                      setEventTitle('');
                      setEventLocation('');
                    }}
                    onPrefillCustomTitle={(typed) => setEventTitle(typed)}
                    renderCustomFields={() => (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={eventTitle}
                          onChange={(e) => setEventTitle(e.target.value)}
                          placeholder="Beach / Trip title"
                          aria-label="Calendar event title"
                          className="w-full min-h-[36px] px-2.5 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs text-[#181D17] dark:text-[#EEF2EC]"
                        />
                        <input
                          type="text"
                          value={eventLocation}
                          onChange={(e) => setEventLocation(e.target.value)}
                          placeholder="Beach location"
                          aria-label="Calendar event location"
                          className="w-full min-h-[36px] px-2.5 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs text-[#181D17] dark:text-[#EEF2EC]"
                        />
                      </div>
                    )}
                  />
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={eventTitle}
                      onChange={(e) => setEventTitle(e.target.value)}
                      placeholder="Event title (e.g. Jinja Rafting Day)"
                      aria-label="Calendar event title"
                      className="w-full min-h-[36px] px-2.5 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs text-[#181D17] dark:text-[#EEF2EC]"
                    />
                    <input
                      type="text"
                      value={eventLocation}
                      onChange={(e) => setEventLocation(e.target.value)}
                      placeholder="Location (e.g. Jinja / Entebbe)"
                      aria-label="Calendar event location"
                      className="w-full min-h-[36px] px-2.5 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs text-[#181D17] dark:text-[#EEF2EC]"
                    />
                  </div>
                )}

                <input
                  type="text"
                  value={eventPickupText}
                  onChange={(e) => setEventPickupText(e.target.value)}
                  placeholder="Pickup points (e.g. Kampala Acacia Mall, Entebbe Mall)"
                  aria-label="Calendar event pickup points"
                  className="w-full min-h-[36px] px-2.5 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs text-[#181D17] dark:text-[#EEF2EC]"
                />

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={eventCountry}
                    onChange={(e) => setEventCountry(e.target.value)}
                    placeholder="Country"
                    aria-label="Country"
                    className="w-full min-h-[36px] px-2 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs text-[#181D17] dark:text-[#EEF2EC]"
                  />
                  <input
                    type="text"
                    list="calendar-event-image-presets"
                    value={eventImageUrl}
                    onChange={(e) => setEventImageUrl(e.target.value)}
                    placeholder="Image URL (optional)"
                    aria-label="Cover image URL"
                    className="w-full min-h-[36px] px-2 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs text-[#181D17] dark:text-[#EEF2EC]"
                  />
                  <datalist id="calendar-event-image-presets">
                    {GALLERY_PRESETS.map((preset) => (
                      <option key={preset.url} value={preset.url}>
                        {preset.label}
                      </option>
                    ))}
                  </datalist>
                </div>

                <input
                  type="text"
                  value={eventSummary}
                  onChange={(e) => setEventSummary(e.target.value)}
                  placeholder="Short details (optional)"
                  aria-label="Event summary"
                  className="w-full min-h-[36px] px-2.5 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs text-[#181D17] dark:text-[#EEF2EC]"
                />

                <button
                  type="submit"
                  disabled={eventSaving}
                  className="w-full min-h-[38px] rounded-lg bg-[#2E502B] hover:bg-[#1F3A1D] disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  {eventSaving ? 'Saving Event...' : 'Save Calendar Event'}
                </button>
              </form>
            )}

            {/* Day Events List */}
            <div className="p-3 space-y-2.5 max-h-[260px] overflow-y-auto">
              {selectedDayEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-lg border border-[#FCD34D] dark:border-[#785719] bg-[#FFFBEB] dark:bg-[#2B2210] px-3 py-2 space-y-1"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#FEF3C7] dark:bg-[#3F3114] text-[#92400E] dark:text-[#FDE68A] border border-[#FDE68A] dark:border-[#785719]">
                          {ev.eventType === 'trip' ? 'Trip Event' : 'Adventure Event'}
                        </span>
                        {ev.durationLabel && (
                          <span className="text-[10px] text-[#78350F] dark:text-[#FCD34D] font-medium">
                            {ev.durationLabel}
                          </span>
                        )}
                      </div>
                      <h4 className="mt-1 text-xs font-bold text-[#181D17] dark:text-[#EEF2EC] leading-snug">
                        {ev.title}
                      </h4>
                      <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-[#5A6657] dark:text-[#B4C1B1]">
                        <MapPin className="w-3 h-3 text-[#2E502B] dark:text-[#96BA8E]" aria-hidden="true" />
                        <span>
                          {ev.location}
                          {ev.country ? `, ${ev.country}` : ''}
                        </span>
                      </p>
                      {ev.pickupPoints && ev.pickupPoints.length > 0 && (
                        <p className="mt-0.5 text-[10px] font-medium text-[#2E502B] dark:text-[#96BA8E]">
                          Pickup: {ev.pickupPoints.join(' · ')}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {onInquireEvent && (
                        <button
                          type="button"
                          onClick={() => onInquireEvent(ev)}
                          className="min-h-[30px] px-2 rounded-md bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-[10px] font-semibold cursor-pointer"
                        >
                          Reserve
                        </button>
                      )}
                      {isOwner && onDeleteEvent && (
                        <button
                          type="button"
                          disabled={deletingEventId === ev.id}
                          onClick={() => handleRemoveCalendarEvent(ev.id)}
                          aria-label={`Remove event ${ev.title}`}
                          className="min-w-[30px] min-h-[30px] inline-flex items-center justify-center rounded-md text-[#991B1B] dark:text-[#FCA5A5] hover:bg-[#FEE2E2] dark:hover:bg-[#3A1B1B] transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>

                  {ev.summary && (
                    <p className="text-[11px] text-[#4C5849] dark:text-[#CBD5C8] leading-snug">
                      {ev.summary}
                    </p>
                  )}
                </div>
              ))}

              {/* Compact Empty Day State */}
              {selectedDayEvents.length === 0 && (
                <div className="py-6 px-3 text-center rounded-lg border border-dashed border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1A2119] space-y-2">
                  <CalendarDays className="w-4 h-4 text-[#5A6657] dark:text-[#A9B5A6] mx-auto" aria-hidden="true" />
                  <p className="text-xs font-semibold text-[#181D17] dark:text-[#EEF2EC]">
                    No safari or trip events on this date
                  </p>
                  {isOwner && onAddEvent && (
                    <button
                      type="button"
                      onClick={() => setEventFormOpen(true)}
                      className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-[11px] font-semibold cursor-pointer"
                    >
                      <Plus className="w-3 h-3" aria-hidden="true" />
                      <span>Add Event</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
