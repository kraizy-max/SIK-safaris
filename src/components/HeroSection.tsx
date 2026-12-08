import {
  Bell,
  Building2,
  CalendarDays,
  Check,
  Compass,
  LogIn,
  MapPin,
  Menu,
  Moon,
  Palmtree,
  Settings,
  Sun,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  IncomingEvent,
  OfferAnnouncement,
  SitePage,
  ThemeMode,
  TravelerProfile,
} from '../types/safari';

interface HeroSectionProps {
  activePage: SitePage;
  traveler: TravelerProfile | null;
  isOwner: boolean;
  isOrganizer?: boolean;
  theme?: ThemeMode;
  pendingOrganizersCount?: number;
  violationOrganizersCount?: number;
  pendingPaymentsCount?: number;
  unreadNotificationsCount: number;
  incomingEventsCount?: number;
  unseenTripEvents?: IncomingEvent[];
  unseenAdventureEvents?: IncomingEvent[];
  unseenOfferAnnouncements?: OfferAnnouncement[];
  onOpenSignIn: () => void;
  onOpenSettings?: () => void;
  onToggleTheme?: () => void;
  onOpenNotifications: () => void;
  onOpenOwnerOrganizers?: () => void;
  onOpenOwnerPayments?: () => void;
  onOpenOrganizerDashboard?: () => void;
  onViewEventNotification?: (event: IncomingEvent) => void;
  onDismissEventNotification?: (eventId: string) => void;
  onViewOfferAnnouncement?: (offer: OfferAnnouncement) => void;
  onDismissOfferAnnouncement?: (offerId: string) => void;
  onDismissAllEventNotifications?: () => void;
  onBookAdventure: () => void;
  onPlanTrip: () => void;
  onNavigateSection: (sectionId: string) => void;
}

export function HeroSection({
  activePage,
  traveler,
  isOwner,
  isOrganizer = false,
  theme = 'light',
  pendingOrganizersCount = 0,
  violationOrganizersCount = 0,
  pendingPaymentsCount = 0,
  unreadNotificationsCount,
  incomingEventsCount = 0,
  unseenTripEvents = [],
  unseenAdventureEvents = [],
  unseenOfferAnnouncements = [],
  onOpenSignIn,
  onOpenSettings,
  onToggleTheme,
  onOpenNotifications,
  onOpenOwnerOrganizers,
  onOpenOwnerPayments,
  onOpenOrganizerDashboard,
  onViewEventNotification,
  onDismissEventNotification,
  onViewOfferAnnouncement,
  onDismissOfferAnnouncement,
  onDismissAllEventNotifications,
  onBookAdventure,
  onPlanTrip,
  onNavigateSection,
}: HeroSectionProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [eventAlertsOpen, setEventAlertsOpen] = useState(false);
  const alertsPopoverRef = useRef<HTMLDivElement | null>(null);

  const unseenTotalCount =
    unseenTripEvents.length + unseenAdventureEvents.length + unseenOfferAnnouncements.length;

  useEffect(() => {
    if (!eventAlertsOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (alertsPopoverRef.current && !alertsPopoverRef.current.contains(e.target as Node)) {
        setEventAlertsOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEventAlertsOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [eventAlertsOpen]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileNavOpen(false);
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [mobileNavOpen]);

  const navItems: Array<{ label: string; target: string; page: SitePage }> = [
    { label: 'Home', target: 'top', page: 'home' },
    { label: 'Incoming Events', target: 'incoming-events-section', page: 'events' },
    { label: 'Packages', target: 'packages-section', page: 'packages' },
    { label: 'Bookings', target: 'bookings-section', page: 'bookings' },
    { label: 'Reviews', target: 'reviews-section', page: 'reviews' },
    { label: 'Contacts', target: 'contacts-section', page: 'contacts' },
    { label: 'About Us', target: 'about-section', page: 'about' },
  ];

  const drawerPageItems: Array<{ label: string; target: string; page: SitePage }> = [
    { label: 'Home', target: 'top', page: 'home' },
    { label: 'Incoming Events', target: 'incoming-events-section', page: 'events' },
    { label: 'Trip Organisers', target: 'organizer-offers-section', page: 'organisers' },
    { label: 'Packages & Trips', target: 'packages-section', page: 'packages' },
    { label: 'Bookings', target: 'bookings-section', page: 'bookings' },
    { label: 'Events Calendar', target: 'workout-calendar-section', page: 'calendar' },
    { label: 'Reviews', target: 'reviews-section', page: 'reviews' },
    { label: 'About Us', target: 'about-section', page: 'about' },
    { label: 'Contacts', target: 'contacts-section', page: 'contacts' },
    ...(isOwner && traveler
      ? [{ label: 'Partners & Co-Owners', target: 'owner-partners-dashboard', page: 'partners' as SitePage }]
      : []),
  ];

  const handleNavClick = (target: string) => {
    setMobileNavOpen(false);
    onNavigateSection(target);
  };

  return (
    <section
      id="top"
      className="relative bg-[#A3BA9E] dark:bg-[#192218] border-b border-[#8FA889] dark:border-[#2E382B]"
    >
      {/* Sage backdrop & generated savanna lake hero artwork */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute inset-0 bg-gradient-to-br from-[#AFC4A9] via-[#A3BA9E] to-[#8EA688] dark:from-[#1B2519] dark:via-[#172015] dark:to-[#111810]" />
        {activePage === 'home' && (
          <>
            <img
              src="/src/assets/images/sik_safari_hero_1795699429973.jpg"
              alt="Lone traveler silhouette beside a broad savanna tree reflecting in calm sage water"
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full object-cover object-right md:object-center opacity-95 dark:opacity-55 select-none pointer-events-none"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-[#A5BC9F]/95 via-[#A5BC9F]/60 to-transparent dark:from-[#141B13]/92 dark:via-[#141B13]/65 dark:to-[#141B13]/25 pointer-events-none"
            />
          </>
        )}
      </div>

      {/* Top Navigation Bar with sticky glassy backdrop */}
      <header className="sticky top-0 z-40 w-full bg-[#F3F7F1]/85 dark:bg-[#141B13]/90 backdrop-blur-md border-b border-white/30 dark:border-[#2E382B]/70 shadow-[0_2px_18px_rgba(18,26,17,0.06)]">
        <div className="max-w-[1440px] mx-auto px-3.5 sm:px-6 lg:px-10 py-2.5 sm:py-3.5 flex items-center justify-between gap-2 lg:gap-6">
          {/* Zone 1: SIK Safaris Brand Mark */}
          <button
            type="button"
            onClick={() => handleNavClick('top')}
            aria-label="SIK Safaris Home"
            className="inline-flex items-center whitespace-nowrap shrink-0 cursor-pointer"
          >
            <img
              src={
                theme === 'dark'
                  ? '/assets/aistudio/Group_85_a2166d2d.png'
                  : '/assets/aistudio/Group_85__2__bd7e83fa.png'
              }
              alt="SIK Safaris"
              referrerPolicy="no-referrer"
              className="h-8 sm:h-10 lg:h-11 w-auto object-contain select-none drop-shadow-[0_1px_2px_rgba(24,29,23,0.22)]"
            />
          </button>

          {/* Zone 2: Single-line navigation links (Desktop lg+ only so tablet & phone stay spacious) */}
          <nav
            aria-label="Primary"
            className="hidden lg:flex items-center lg:gap-4 xl:gap-5 text-sm font-medium text-[#151D14] dark:text-[#E7ECE5]"
          >
            {navItems.map((item) => {
              const isActiveLink = item.page === activePage;
              return (
                <button
                  key={item.target}
                  type="button"
                  onClick={() => handleNavClick(item.target)}
                  aria-current={isActiveLink ? 'page' : undefined}
                  className={`nav-link-underline px-1.5 py-2 whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                    isActiveLink
                      ? 'nav-link-active font-bold text-[#0E130E] dark:text-white'
                      : 'text-[#1E271D] dark:text-[#D5DFD2] hover:text-[#080B08] dark:hover:text-white'
                  }`}
                >
                  {item.label}
                  {item.target === 'incoming-events-section' && incomingEventsCount > 0 ? (
                    <span className="ml-1 text-[11px] font-semibold text-[#2E502B] dark:text-[#96BA8E] tabular-nums">
                      ({incomingEventsCount})
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Compact Bell + Sign In + Side Dashboard Menu (Settings, Payments, Organisers inside Side Dashboard) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Incoming Trips & Adventures Notification Bell */}
            <div ref={alertsPopoverRef} className="relative">
              <button
                type="button"
                onClick={() => setEventAlertsOpen((prev) => !prev)}
                aria-label={`Event alerts (${unseenTotalCount} new incoming trips or adventures)`}
                aria-expanded={eventAlertsOpen}
                className="safari-btn-hover relative inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#EDF1EB]/90 dark:bg-[#222B20]/90 hover:bg-white dark:hover:bg-[#2B3729] text-[#181D17] dark:text-[#EEF2EC] border border-[#C7D8C2] dark:border-[#394B35] shrink-0 cursor-pointer shadow-sm"
              >
                <Bell className="w-4 h-4" aria-hidden="true" />
                {(isOwner ? unreadNotificationsCount + unseenTotalCount : unseenTotalCount) > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#2E502B] text-white text-[10px] font-bold flex items-center justify-center tabular-nums shadow-xs">
                    {isOwner
                      ? Math.min(99, unreadNotificationsCount + unseenTotalCount)
                      : Math.min(99, unseenTotalCount)}
                  </span>
                )}
              </button>

              {eventAlertsOpen && (
                <div
                  role="dialog"
                  aria-label="Incoming trips and adventures notifications"
                  className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-[68px] sm:top-full sm:mt-2 sm:w-96 max-h-[75vh] flex flex-col bg-white dark:bg-[#171D16] border border-[#DCE3D9] dark:border-[#2E382B] rounded-2xl shadow-2xl overflow-hidden z-50"
                >
                  <div className="px-4 py-3 border-b border-[#EDF1EB] dark:border-[#2A3327] bg-[#F8FAF7] dark:bg-[#1E261C] flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-[#181D17] dark:text-[#EEF2EC]">
                        New Trips, Adventures &amp; Events
                      </p>
                      <p className="text-[11px] text-[#5A6657] dark:text-[#A9B5A6] tabular-nums">
                        {unseenOfferAnnouncements.length} posted trips &amp; offers · {unseenTripEvents.length}{' '}
                        incoming trips · {unseenAdventureEvents.length} adventures
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => {
                            setEventAlertsOpen(false);
                            onOpenNotifications();
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#EDF6EB] dark:bg-[#21301F] hover:bg-[#DCEFD7] text-[11px] font-semibold text-[#14532D] dark:text-[#B8D8B0] cursor-pointer"
                        >
                          Owner Desk ({unreadNotificationsCount})
                        </button>
                      )}
                      {unseenTotalCount > 0 && onDismissAllEventNotifications && (
                        <button
                          type="button"
                          onClick={() => onDismissAllEventNotifications()}
                          className="px-2 py-1 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] hover:bg-[#EDF1EB] text-[11px] font-semibold text-[#4C5849] dark:text-[#CBD5C8] cursor-pointer"
                        >
                          Clear all
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
                    {unseenTotalCount === 0 ? (
                      <div className="py-6 text-center space-y-2">
                        <CalendarDays className="w-6 h-6 text-[#5A6657] dark:text-[#A9B5A6] mx-auto" aria-hidden="true" />
                        <p className="text-xs font-semibold text-[#181D17] dark:text-[#EEF2EC]">
                          You&apos;re all caught up on event announcements.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setEventAlertsOpen(false);
                            handleNavClick('incoming-events-section');
                          }}
                          className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg bg-[#2B302A] text-white text-xs font-semibold cursor-pointer"
                        >
                          <span>Browse All Incoming Events</span>
                        </button>
                      </div>
                    ) : (
                      <>
                        {unseenOfferAnnouncements.length > 0 && (
                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#2E502B] dark:text-[#96BA8E]">
                              <span className="inline-flex items-center gap-1">
                                <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>New Trips &amp; Offers ({unseenOfferAnnouncements.length})</span>
                              </span>
                            </div>
                            <div className="space-y-2">
                              {unseenOfferAnnouncements.map((offer) => (
                                <div
                                  key={offer.id}
                                  className="rounded-xl border border-[#C7D8C2] dark:border-[#394B35] bg-[#F4F9F2] dark:bg-[#1E2A1C] p-3 space-y-2"
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                      <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-[#2E502B] dark:text-[#96BA8E]">
                                        {offer.sourceType === 'package'
                                          ? offer.offerType === 'trip'
                                            ? 'New Beach Trip Posted'
                                            : 'New Adventure Posted'
                                          : `New Organiser ${offer.offerType === 'trip' ? 'Trip' : 'Adventure'}`}
                                      </span>
                                      <p className="text-xs font-bold text-[#181D17] dark:text-[#EEF2EC] leading-snug">
                                        {offer.title}
                                      </p>
                                      <p className="text-[11px] text-[#4C5849] dark:text-[#B4C1B1] mt-0.5 flex items-center gap-1 tabular-nums">
                                        <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                                        <span className="truncate">
                                          {offer.destination}, {offer.country} · By {offer.organizerName}
                                        </span>
                                      </p>
                                    </div>
                                    {onDismissOfferAnnouncement && (
                                      <button
                                        type="button"
                                        onClick={() => onDismissOfferAnnouncement(offer.id)}
                                        aria-label={`Mark ${offer.title} as seen`}
                                        className="p-1 rounded-md text-[#2E502B] dark:text-[#96BA8E] hover:bg-white/60 cursor-pointer shrink-0"
                                      >
                                        <Check className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEventAlertsOpen(false);
                                      onViewOfferAnnouncement?.(offer);
                                    }}
                                    className="w-full min-h-[32px] rounded-lg bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-[11px] font-semibold cursor-pointer"
                                  >
                                    {offer.offerType === 'trip'
                                      ? 'View on Beach Page'
                                      : offer.sourceType === 'package'
                                      ? 'View Adventure'
                                      : 'View Organiser Offer'}
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {unseenTripEvents.length > 0 && (
                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#0E7490] dark:text-[#7DD3FC]">
                              <span className="inline-flex items-center gap-1">
                                <Palmtree className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Incoming Trips ({unseenTripEvents.length})</span>
                              </span>
                            </div>
                            <div className="space-y-2">
                              {unseenTripEvents.map((ev) => (
                                <div
                                  key={ev.id}
                                  className="rounded-xl border border-[#BAE6FD] dark:border-[#1E4E6B] bg-[#F0F9FF] dark:bg-[#132635] p-3 space-y-2"
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                      <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-[#0369A1] dark:text-[#7DD3FC]">
                                        New Incoming Trip
                                      </span>
                                      <p className="text-xs font-bold text-[#181D17] dark:text-[#EEF2EC] leading-snug">
                                        {ev.title}
                                      </p>
                                      <p className="text-[11px] text-[#4C5849] dark:text-[#B4C1B1] mt-0.5 flex items-center gap-1 tabular-nums">
                                        <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                                        <span className="truncate">
                                          {ev.location} · {ev.eventDate} · By {ev.organizerName || 'SIK Safaris'}
                                        </span>
                                      </p>
                                    </div>
                                    {onDismissEventNotification && (
                                      <button
                                        type="button"
                                        onClick={() => onDismissEventNotification(ev.id)}
                                        aria-label={`Mark ${ev.title} as seen`}
                                        className="p-1 rounded-md text-[#0369A1] dark:text-[#7DD3FC] hover:bg-white/20 cursor-pointer shrink-0"
                                      >
                                        <Check className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEventAlertsOpen(false);
                                      onViewEventNotification?.(ev);
                                    }}
                                    className="w-full min-h-[32px] rounded-lg bg-[#0369A1] hover:bg-[#075985] text-white text-[11px] font-semibold cursor-pointer"
                                  >
                                    View Incoming Trip
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {unseenAdventureEvents.length > 0 && (
                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#2E502B] dark:text-[#96BA8E]">
                              <span className="inline-flex items-center gap-1">
                                <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Incoming Adventures ({unseenAdventureEvents.length})</span>
                              </span>
                            </div>
                            <div className="space-y-2">
                              {unseenAdventureEvents.map((ev) => (
                                <div
                                  key={ev.id}
                                  className="rounded-xl border border-[#B8D8B0] dark:border-[#394B35] bg-[#EDF6EB] dark:bg-[#1E2A1C] p-3 space-y-2"
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                      <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-[#2E502B] dark:text-[#96BA8E]">
                                        New Incoming Adventure
                                      </span>
                                      <p className="text-xs font-bold text-[#181D17] dark:text-[#EEF2EC] leading-snug">
                                        {ev.title}
                                      </p>
                                      <p className="text-[11px] text-[#4C5849] dark:text-[#B4C1B1] mt-0.5 flex items-center gap-1 tabular-nums">
                                        <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                                        <span className="truncate">
                                          {ev.location} · {ev.eventDate} · By {ev.organizerName || 'SIK Safaris'}
                                        </span>
                                      </p>
                                    </div>
                                    {onDismissEventNotification && (
                                      <button
                                        type="button"
                                        onClick={() => onDismissEventNotification(ev.id)}
                                        aria-label={`Mark ${ev.title} as seen`}
                                        className="p-1 rounded-md text-[#2E502B] dark:text-[#96BA8E] hover:bg-white/20 cursor-pointer shrink-0"
                                      >
                                        <Check className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEventAlertsOpen(false);
                                      onViewEventNotification?.(ev);
                                    }}
                                    className="w-full min-h-[32px] rounded-lg bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-[11px] font-semibold cursor-pointer"
                                  >
                                    View Incoming Adventure
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Sign In / Account Button — Compact on mobile to prevent header crowding */}
            <button
              type="button"
              onClick={onOpenSignIn}
              aria-label={traveler ? `Open account for ${traveler.name}` : 'Sign in'}
              className={`group safari-btn-hover inline-flex items-center justify-center gap-1.5 sm:gap-2 min-h-[36px] sm:min-h-[40px] rounded-full bg-[#2B302A] hover:bg-[#1E221D] text-white text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer shadow-sm ${
                traveler
                  ? traveler.avatarUrl
                    ? 'w-9 h-9 sm:w-auto sm:pl-2 sm:pr-3.5 sm:py-1.5'
                    : 'w-9 h-9 sm:w-auto sm:px-3.5 sm:py-1.5'
                  : 'px-3 sm:px-4 py-1.5 sm:py-2'
              }`}
            >
              {traveler ? (
                <>
                  {traveler.avatarUrl ? (
                    <img
                      src={traveler.avatarUrl}
                      alt={traveler.name}
                      referrerPolicy="no-referrer"
                      className="w-7 h-7 sm:w-6 sm:h-6 rounded-full object-cover border border-white/50 shrink-0"
                    />
                  ) : (
                    <UserCheck className="w-4 h-4 text-[#B8D8B0] shrink-0" aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline max-w-[96px] truncate">
                    {traveler.name.split(' ')[0]}
                  </span>
                </>
              ) : (
                <>
                  <span>Sign in</span>
                  <LogIn
                    className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white/85 transition-transform duration-200 md:group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </>
              )}
            </button>

            {/* Side Dashboard Toggle (Desktop, Tablet & Phone) */}
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label={mobileNavOpen ? 'Close side dashboard' : 'Open side dashboard'}
              aria-expanded={mobileNavOpen}
              title="Side Dashboard"
              className="safari-btn-hover relative inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#EDF1EB]/90 dark:bg-[#222B20]/90 text-[#172016] dark:text-[#EEF2EC] border border-[#C7D8C2] dark:border-[#394B35] hover:bg-white dark:hover:bg-[#2B3729] transition-colors cursor-pointer shrink-0 shadow-sm"
            >
              {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              {isOwner && (pendingPaymentsCount > 0 || pendingOrganizersCount > 0 || violationOrganizersCount > 0) && !mobileNavOpen && (
                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#B45309] ring-2 ring-white dark:ring-[#171D16]" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Slide-Over Side Dashboard (Desktop, Tablet & Phone) */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#141A13]/45 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileNavOpen(false);
          }}
        >
          <aside
            aria-label="Side Dashboard"
            className="w-full max-w-[360px] h-full overflow-y-auto overscroll-contain bg-[#F6F8F5] dark:bg-[#151B14] border-l border-[#DCE3D9] dark:border-[#2E382B] shadow-2xl p-4 sm:p-5 flex flex-col gap-4 animate-[toastPopIn_0.2s_ease-out]"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#DCE3D9] dark:border-[#2A3327]">
              <div className="flex items-center gap-2">
                <span className="text-sm font-display font-bold text-[#181D17] dark:text-[#EEF2EC]">
                  Dashboard
                </span>
                <span className="text-[11px] font-medium text-[#5A6657] dark:text-[#A4B0A0]">
                  {isOwner ? 'Owner Controls' : isOrganizer ? 'Organiser Desk' : 'Quick Access'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close side dashboard"
                className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#1E261C] text-[#181D17] dark:text-[#EEF2EC] hover:bg-[#EDF1EB] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Sign Dashboard Card */}
            <div className="rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#1B2219] p-3.5 space-y-3">
              {traveler ? (
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {traveler.avatarUrl ? (
                      <img
                        src={traveler.avatarUrl}
                        alt={traveler.name}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-full object-cover border border-[#C7D8C2] dark:border-[#394B35] shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-[#EDF6EB] dark:bg-[#21301F] border border-[#C7D8C2] dark:border-[#394B35] flex items-center justify-center shrink-0">
                        <UserCheck className="w-4 h-4 text-[#2E502B] dark:text-[#96BA8E]" aria-hidden="true" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#181D17] dark:text-[#EEF2EC] truncate">
                        {traveler.name}
                      </p>
                      <p className="text-[11px] text-[#5A6657] dark:text-[#A4B0A0] truncate">
                        {isOwner ? 'Owner Portal' : isOrganizer ? 'Trip Organiser' : 'Traveler'} · {traveler.email}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileNavOpen(false);
                      onOpenSignIn();
                    }}
                    className="min-h-[34px] px-3 rounded-lg bg-[#2B302A] hover:bg-[#1E221D] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Account
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#181D17] dark:text-[#EEF2EC]">
                      Sign Dashboard
                    </p>
                    <p className="text-[11px] text-[#5A6657] dark:text-[#A4B0A0]">
                      Email, Google, or Apple ID
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileNavOpen(false);
                      onOpenSignIn();
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-lg bg-[#2B302A] hover:bg-[#1E221D] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Sign In</span>
                  </button>
                </div>
              )}

              {/* Quick Action Tiles (Settings, Trip Organisers, Payments, Theme) */}
              <div className="grid grid-cols-2 gap-2 pt-2.5 border-t border-[#EDF1EB] dark:border-[#2A3327]">
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    onOpenSignIn();
                  }}
                  className="inline-flex items-center gap-2 min-h-[40px] px-3 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#151B14] hover:bg-[#EDF1EB] text-xs font-semibold text-[#181D17] dark:text-[#EEF2EC] cursor-pointer"
                >
                  <UserCheck className="w-3.5 h-3.5 text-[#2E502B] dark:text-[#96BA8E] shrink-0" aria-hidden="true" />
                  <span className="truncate">{traveler ? 'My Account' : 'Sign In'}</span>
                </button>

                {onOpenSettings && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileNavOpen(false);
                      onOpenSettings();
                    }}
                    className="inline-flex items-center gap-2 min-h-[40px] px-3 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#151B14] hover:bg-[#EDF1EB] text-xs font-semibold text-[#181D17] dark:text-[#EEF2EC] cursor-pointer"
                  >
                    <Settings className="w-3.5 h-3.5 text-[#2E502B] dark:text-[#96BA8E] shrink-0" aria-hidden="true" />
                    <span className="truncate">Settings</span>
                  </button>
                )}

                {isOwner && onOpenOwnerPayments && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileNavOpen(false);
                      onOpenOwnerPayments();
                    }}
                    className={`inline-flex items-center gap-2 min-h-[40px] px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                      pendingPaymentsCount > 0
                        ? 'border-[#F59E0B] bg-[#FFFBEB] dark:bg-[#3A2C12] text-[#92400E] dark:text-[#FDE68A]'
                        : 'border-[#C7D8C2] dark:border-[#394B35] bg-[#EDF6EB] dark:bg-[#1E2E1B] text-[#14532D] dark:text-[#CBE6C6]'
                    }`}
                  >
                    <Wallet className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate tabular-nums">
                      Payments{pendingPaymentsCount > 0 ? ` (${pendingPaymentsCount})` : ''}
                    </span>
                  </button>
                )}

                {isOwner && onOpenOwnerOrganizers && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileNavOpen(false);
                      onOpenOwnerOrganizers();
                    }}
                    className="relative inline-flex items-center gap-2 min-h-[40px] px-3 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#151B14] hover:bg-[#EDF1EB] text-xs font-semibold text-[#181D17] dark:text-[#EEF2EC] cursor-pointer"
                  >
                    <Building2 className="w-3.5 h-3.5 text-[#2E502B] dark:text-[#96BA8E] shrink-0" aria-hidden="true" />
                    <span className="truncate tabular-nums">
                      Organisers{pendingOrganizersCount > 0 ? ` (${pendingOrganizersCount})` : ''}
                    </span>
                    {violationOrganizersCount > 0 && (
                      <span
                        aria-label={`${violationOrganizersCount} rule violation alert`}
                        className="w-2 h-2 rounded-full bg-[#DC2626] shrink-0"
                      />
                    )}
                  </button>
                )}

                {isOrganizer && onOpenOrganizerDashboard && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileNavOpen(false);
                      onOpenOrganizerDashboard();
                    }}
                    className="inline-flex items-center gap-2 min-h-[40px] px-3 rounded-lg bg-[#2E502B] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Building2 className="w-3.5 h-3.5 text-[#B8D8B0] shrink-0" aria-hidden="true" />
                    <span className="truncate">Organiser Desk</span>
                  </button>
                )}

                {onToggleTheme && (
                  <button
                    type="button"
                    onClick={onToggleTheme}
                    className="inline-flex items-center gap-2 min-h-[40px] px-3 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#151B14] hover:bg-[#EDF1EB] text-xs font-semibold text-[#181D17] dark:text-[#EEF2EC] cursor-pointer"
                  >
                    {theme === 'dark' ? (
                      <Sun className="w-3.5 h-3.5 text-[#FCD34D] shrink-0" aria-hidden="true" />
                    ) : (
                      <Moon className="w-3.5 h-3.5 text-[#2E502B] shrink-0" aria-hidden="true" />
                    )}
                    <span className="truncate">{theme === 'dark' ? 'Light Theme' : 'Dark Theme'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* All Pages Navigation Grid (Desktop, Tablet & Phone) */}
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#5A6657] dark:text-[#A4B0A0] px-1">
                Pages
              </p>
              <nav aria-label="Site pages" className="grid grid-cols-2 gap-1.5">
                {drawerPageItems.map((item) => {
                  const isCurrent = item.page === activePage;
                  return (
                    <button
                      key={item.target}
                      type="button"
                      onClick={() => handleNavClick(item.target)}
                      aria-current={isCurrent ? 'page' : undefined}
                      className={`text-left px-3 py-2.5 min-h-[40px] rounded-xl text-xs transition-colors whitespace-nowrap truncate cursor-pointer border ${
                        isCurrent
                          ? 'font-semibold bg-[#EDF6EB] dark:bg-[#21301F] border-[#2E502B] dark:border-[#6EA067] text-[#14532D] dark:text-[#CBE6C6]'
                          : 'font-medium text-[#181D17] dark:text-[#EEF2EC] bg-white dark:bg-[#1B2219] hover:bg-[#E7ECE5] dark:hover:bg-[#222B20] border-[#E5EAE3] dark:border-[#2A3327]'
                      }`}
                    >
                      {item.label}
                      {item.target === 'incoming-events-section' && incomingEventsCount > 0
                        ? ` (${incomingEventsCount})`
                        : ''}
                    </button>
                  );
                })}
              </nav>
            </div>
          </aside>
        </div>
      )}

      {/* Hero Editorial Headline & Dual CTAs (shown on Home page; omitted on dedicated Packages page) */}
      {activePage === 'home' && (
        <div className="relative z-10 max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pt-5 pb-16 sm:pt-8 md:pt-12 md:pb-24 lg:pb-28 pointer-events-none">
          <div className="max-w-xl pointer-events-auto">
            <h1
              className="font-display font-extrabold tracking-tight leading-[1.06] text-[clamp(2.15rem,4.7vw,3.75rem)]"
              style={{ textWrap: 'balance' }}
            >
              <span className="block text-[#0E130E] dark:text-[#EEF2EC]">Explore.</span>
              <span className="block text-[#0E130E] dark:text-[#EEF2EC]">Chill.</span>
              <span className="block text-white drop-shadow-[0_2px_12px_rgba(24,36,22,0.4)]">
                Create Memories.
              </span>
            </h1>

            <p className="mt-4 max-w-md text-sm sm:text-base leading-relaxed font-medium text-[#141C13] dark:text-[#D5DFD2]">
              Your perfect guide to breathtaking trips and unforgettable camping adventures.
            </p>

            <div className="mt-6 sm:mt-7 flex flex-wrap items-center gap-3 sm:gap-3.5">
              <button
                type="button"
                onClick={onBookAdventure}
                className="safari-btn-hover inline-flex items-center justify-center px-5 sm:px-6 py-3 min-h-[44px] sm:min-h-[46px] rounded-full bg-[#2B302A] hover:bg-[#1E221D] active:scale-[0.98] text-white text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
              >
                <span>Book Your Adventure</span>
              </button>

              <button
                type="button"
                onClick={onPlanTrip}
                className="safari-btn-hover inline-flex items-center justify-center px-5 sm:px-6 py-3 min-h-[44px] sm:min-h-[46px] rounded-full bg-[#EDF1EB] hover:bg-white active:scale-[0.98] text-[#1C211B] text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
              >
                <span>Book Your Trip</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
