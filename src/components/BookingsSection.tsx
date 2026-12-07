import {
  Briefcase,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  KeyRound,
  Mail,
  MessageCircle,
  Phone,
  Plus,
  QrCode,
  Receipt,
  ScanLine,
  Search,
  Ticket,
  Trash2,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { formatMoney, formatWhatsAppHref } from '../data/safariData';
import {
  BookingStatus,
  CurrencyCode,
  RegisteredAccount,
  SafariTicket,
  SitePayment,
  TravelerProfile,
  TripBooking,
} from '../types/safari';

interface BookingsSectionProps {
  bookings: TripBooking[];
  tickets: SafariTicket[];
  traveler: TravelerProfile | null;
  accounts: RegisteredAccount[];
  isOwner: boolean;
  currency: CurrencyCode;
  currencyRates: Record<CurrencyCode, number>;
  onOpenSignIn: () => void;
  onSignOutTraveler: () => void;
  onOpenNewBooking: () => void;
  onConfirmBooking: (id: string) => void;
  onCancelBooking: (id: string) => void;
  onDeleteBooking: (id: string) => void;
  onOpenChatWithClient: (clientEmail: string) => void;
  onOpenOwnerTickets?: () => void;
  onOpenPermitScanners?: () => void;
  scannerDevicesCount?: number;
  onOpenQrScanner?: () => void;
  onOpenPartnersDashboard?: () => void;
  partnersCount?: number;
  onOpenOwnerEvents?: () => void;
  eventsCount?: number;
  onIssueTicketForBooking?: (booking: TripBooking) => void;
  onViewTicketPass?: (ticket: SafariTicket) => void;
  onPayBooking?: (booking: TripBooking) => void;
  onViewPaymentReceipt?: (booking: TripBooking) => void;
  onOpenOwnerPayments?: () => void;
  pendingPaymentsCount?: number;
  payments?: SitePayment[];
  onVerifyPayment?: (paymentId: string, status: 'completed' | 'failed') => Promise<void>;
}

export function BookingsSection({
  bookings,
  tickets,
  traveler,
  accounts,
  isOwner,
  currency,
  currencyRates,
  onOpenSignIn,
  onSignOutTraveler,
  onOpenNewBooking,
  onConfirmBooking,
  onCancelBooking,
  onDeleteBooking,
  onOpenChatWithClient,
  onOpenOwnerTickets,
  onOpenPermitScanners,
  scannerDevicesCount = 0,
  onOpenQrScanner,
  onOpenPartnersDashboard,
  partnersCount = 0,
  onOpenOwnerEvents,
  eventsCount = 0,
  onIssueTicketForBooking,
  onViewTicketPass,
  onPayBooking,
  onViewPaymentReceipt,
  onOpenOwnerPayments,
  pendingPaymentsCount = 0,
  payments = [],
  onVerifyPayment,
}: BookingsSectionProps) {
  const [statusFilter, setStatusFilter] = useState<'All' | BookingStatus>('All');
  const [query, setQuery] = useState('');
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [verifyingPaymentId, setVerifyingPaymentId] = useState<string | null>(null);
  const [deskToolsOpen, setDeskToolsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const visibleBookings = !traveler
    ? []
    : isOwner
    ? bookings
    : bookings.filter(
        (b) => b.travelerEmail.trim().toLowerCase() === traveler.email.trim().toLowerCase()
      );

  const filtered = visibleBookings.filter((b) => {
    const matchStatus = statusFilter === 'All' || b.status === statusFilter;
    const q = query.trim().toLowerCase();
    const matchQuery =
      !q ||
      b.reference.toLowerCase().includes(q) ||
      b.packageTitle.toLowerCase().includes(q) ||
      b.country.toLowerCase().includes(q) ||
      b.travelerName.toLowerCase().includes(q) ||
      (b.organizerName ?? '').toLowerCase().includes(q);
    return matchStatus && matchQuery;
  });

  return (
    <section
      id="bookings-section"
      aria-label="Trip bookings and reservations"
      className="max-w-[1440px] mx-auto px-3.5 sm:px-6 lg:px-10 pt-10 sm:pt-14"
    >
      <div className="bg-white dark:bg-[#171D16] border border-[#DCE3D9] dark:border-[#2E382B] rounded-2xl p-4 sm:p-6 lg:p-7 space-y-5">
        {/* Header Row — Clean & Uncongested */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 pb-4 sm:pb-5 border-b border-[#EDF1EB] dark:border-[#2A3327]">
          <div className="min-w-0 flex items-baseline gap-x-2.5 sm:gap-x-3">
            <h2 className="font-display text-[15px] sm:text-xl lg:text-2xl font-bold text-[#181D17] dark:text-[#EEF2EC] shrink-0 whitespace-nowrap">
              Trip Bookings &amp; Reservations
            </h2>
            <p className="text-xs sm:text-sm text-[#5A6657] dark:text-[#A9B5A6] truncate min-w-0">
              {isOwner
                ? 'Manage departures & payments'
                : 'Reservations & confirmed departures'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {traveler ? (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 min-h-[38px] rounded-xl bg-[#EDF1EB] dark:bg-[#222B20] text-xs text-[#181D17] dark:text-[#EEF2EC] max-w-full">
                <UserCheck className="w-3.5 h-3.5 text-[#2E502B] dark:text-[#96BA8E] shrink-0" aria-hidden="true" />
                <span className="font-semibold truncate max-w-[110px] sm:max-w-[150px]">
                  {traveler.name}
                </span>
                <button
                  type="button"
                  onClick={onSignOutTraveler}
                  className="text-[#5A6657] dark:text-[#A9B5A6] hover:text-[#181D17] dark:hover:text-white underline underline-offset-2 cursor-pointer whitespace-nowrap"
                >
                  Sign out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenSignIn}
                className="safari-btn-hover min-h-[38px] px-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] hover:bg-[#EDF1EB] dark:hover:bg-[#273125] text-xs font-semibold text-[#181D17] dark:text-[#EEF2EC] whitespace-nowrap cursor-pointer"
              >
                Sign In
              </button>
            )}

            {/* Collapsible Owner Desk Tools (Payments, Tickets, Events, Partners, Scanners) */}
            {isOwner &&
              (onOpenOwnerPayments ||
                onOpenOwnerTickets ||
                onOpenOwnerEvents ||
                onOpenPartnersDashboard ||
                onOpenPermitScanners ||
                onOpenQrScanner) && (
                <button
                  type="button"
                  onClick={() => setDeskToolsOpen((prev) => !prev)}
                  aria-expanded={deskToolsOpen}
                  className={`safari-btn-hover relative inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl border text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    deskToolsOpen
                      ? 'border-[#2E502B] bg-[#2E502B] text-white'
                      : 'border-[#C7D8C2] dark:border-[#394B35] bg-[#EDF6EB] dark:bg-[#21301F] hover:bg-[#DCEFD7] text-[#14532D] dark:text-[#B8D8B0]'
                  }`}
                >
                  <Briefcase className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{deskToolsOpen ? 'Hide Tools' : 'Desk Tools'}</span>
                  {pendingPaymentsCount > 0 && (
                    <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#B45309] text-white text-[10px] font-bold inline-flex items-center justify-center tabular-nums">
                      {Math.min(99, pendingPaymentsCount)}
                    </span>
                  )}
                </button>
              )}

            <button
              type="button"
              onClick={onOpenNewBooking}
              className="safari-btn-hover inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-xl bg-[#2B302A] hover:bg-[#1E221D] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>New Booking</span>
            </button>
          </div>
        </div>

        {/* Collapsible Owner Tools Grid */}
        {isOwner && deskToolsOpen && (
          <div className="p-3 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {onOpenOwnerPayments && (
              <button
                type="button"
                onClick={onOpenOwnerPayments}
                className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                  pendingPaymentsCount > 0
                    ? 'border-[#F59E0B] bg-[#FFFBEB] dark:bg-[#3A2C12] text-[#92400E] dark:text-[#FDE68A]'
                    : 'border-[#C7D8C2] dark:border-[#394B35] bg-white dark:bg-[#151B14] hover:bg-[#EDF6EB] text-[#14532D] dark:text-[#B8D8B0]'
                }`}
              >
                <Wallet className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate tabular-nums">
                  Payments{pendingPaymentsCount > 0 ? ` (${pendingPaymentsCount})` : ''}
                </span>
              </button>
            )}

            {onOpenOwnerTickets && (
              <button
                type="button"
                onClick={onOpenOwnerTickets}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg border border-[#C7D8C2] dark:border-[#394B35] bg-white dark:bg-[#151B14] hover:bg-[#EDF6EB] text-[#14532D] dark:text-[#B8D8B0] text-xs font-semibold cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate tabular-nums">Tickets ({tickets.length})</span>
              </button>
            )}

            {onOpenOwnerEvents && (
              <button
                type="button"
                onClick={onOpenOwnerEvents}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg border border-[#C7D8C2] dark:border-[#394B35] bg-white dark:bg-[#151B14] hover:bg-[#EDF6EB] text-[#14532D] dark:text-[#B8D8B0] text-xs font-semibold cursor-pointer"
              >
                <CalendarDays className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate tabular-nums">Events ({eventsCount})</span>
              </button>
            )}

            {onOpenPartnersDashboard && (
              <button
                type="button"
                onClick={onOpenPartnersDashboard}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] hover:bg-[#EDF1EB] text-[#181D17] dark:text-[#EEF2EC] text-xs font-semibold cursor-pointer"
              >
                <Briefcase className="w-3.5 h-3.5 text-[#2E502B] dark:text-[#96BA8E] shrink-0" aria-hidden="true" />
                <span className="truncate tabular-nums">Partners ({partnersCount})</span>
              </button>
            )}

            {onOpenPermitScanners && (
              <button
                type="button"
                onClick={onOpenPermitScanners}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg border border-[#C7D8C2] dark:border-[#394B35] bg-white dark:bg-[#151B14] hover:bg-[#EDF6EB] text-[#14532D] dark:text-[#B8D8B0] text-xs font-semibold cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate tabular-nums">Scanners ({scannerDevicesCount})</span>
              </button>
            )}

            {onOpenQrScanner && (
              <button
                type="button"
                onClick={onOpenQrScanner}
                className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 rounded-lg bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-xs font-semibold cursor-pointer"
              >
                <ScanLine className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>QR Scanner</span>
              </button>
            )}
          </div>
        )}

        {/* Signed-out Empty State vs Signed-in Filter & Bookings List */}
        {!traveler ? (
          <div className="py-8 sm:py-10 px-4 text-center border border-dashed border-[#DCE3D9] dark:border-[#2E382B] rounded-xl bg-[#F8FAF7] dark:bg-[#1D241B]">
            <p className="text-sm font-semibold text-[#181D17] dark:text-[#EEF2EC]">
              Sign in to view your trip bookings &amp; reservations
            </p>
            <p className="mt-1 text-xs text-[#5A6657] dark:text-[#A9B5A6] max-w-md mx-auto">
              Once signed in, your trip requests, pending payments, and confirmed departures will appear here.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={onOpenSignIn}
                className="min-h-[40px] px-4 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#232B21] hover:bg-[#EDF1EB] text-xs font-semibold text-[#181D17] dark:text-[#EEF2EC] transition-colors cursor-pointer"
              >
                Traveler Sign In
              </button>
              <button
                type="button"
                onClick={onOpenNewBooking}
                className="min-h-[40px] px-4 rounded-xl bg-[#2B302A] hover:bg-[#1E221D] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                New Booking
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Filter Bar */}
            <div className="flex flex-wrap md:flex-nowrap items-center justify-between gap-3 border-b border-[#EDF1EB] dark:border-[#2A3327]">
              <div
                role="tablist"
                aria-label="Filter bookings by status"
                className="flex items-center gap-3 sm:gap-5 overflow-x-auto max-w-full"
              >
                {(['All', 'Pending Payment', 'Pending Quote', 'Confirmed', 'Cancelled'] as const).map(
                  (status) => {
                    const countForStatus =
                      isOwner && (status === 'Pending Payment' || status === 'Pending Quote')
                        ? visibleBookings.filter((b) => b.status === status).length
                        : 0;
                    return (
                      <button
                        key={status}
                        type="button"
                        role="tab"
                        aria-selected={statusFilter === status}
                        onClick={() => setStatusFilter(status)}
                        className={`py-2 min-h-[36px] text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                          statusFilter === status
                            ? 'border-[#2E502B] dark:border-[#96BA8E] text-[#181D17] dark:text-[#EEF2EC]'
                            : 'border-transparent text-[#525E4F] dark:text-[#A9B5A6] hover:text-[#181D17] dark:hover:text-white'
                        }`}
                      >
                        {status === 'All' ? 'All Bookings' : status}
                        {countForStatus > 0 ? ` (${countForStatus})` : ''}
                      </button>
                    );
                  }
                )}
              </div>

              <div className={`shrink-0 pb-2 md:pb-1.5 ${searchOpen || query ? 'w-full sm:w-64 lg:w-72' : ''}`}>
                {searchOpen || query ? (
                  <div className="relative flex items-center animate-[toastPopIn_0.2s_ease-out]">
                    <Search
                      className="w-4 h-4 text-[#6B7768] dark:text-[#98A495] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      ref={searchInputRef}
                      type="search"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          setQuery('');
                          setSearchOpen(false);
                        }
                      }}
                      placeholder="Search reference or trip..."
                      aria-label="Search bookings by reference or trip"
                      className="w-full min-h-[38px] pl-9 pr-9 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] text-sm text-[#181D17] dark:text-[#EEF2EC] placeholder:text-[#738070] dark:placeholder:text-[#869383] focus:bg-white dark:focus:bg-[#232C21]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setQuery('');
                        setSearchOpen(false);
                      }}
                      aria-label="Close search"
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-lg text-[#6B7768] dark:text-[#98A495] hover:text-[#181D17] dark:hover:text-white hover:bg-[#EDF1EB] dark:hover:bg-[#273125] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchOpen(true);
                      requestAnimationFrame(() => searchInputRef.current?.focus());
                    }}
                    aria-label="Search bookings"
                    aria-expanded={false}
                    title="Search bookings"
                    className="safari-btn-hover inline-flex items-center justify-center w-9 h-9 rounded-full border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] hover:bg-[#EDF1EB] dark:hover:bg-[#273125] text-[#2B302A] dark:text-[#EEF2EC] cursor-pointer"
                  >
                    <Search className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            {/* Bookings List */}
            {filtered.length === 0 ? (
              <div className="py-10 text-center border border-dashed border-[#DCE3D9] dark:border-[#2E382B] rounded-xl">
                <p className="text-sm font-medium text-[#2B302A] dark:text-[#D9E2D6]">
                  No bookings found for the selected filter.
                </p>
                <button
                  type="button"
                  onClick={onOpenNewBooking}
                  className="mt-3 min-h-[42px] px-4 rounded-xl bg-[#2B302A] hover:bg-[#1E221D] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  Book Your First Trip
                </button>
              </div>
            ) : (
          <div className="divide-y divide-[#EDF1EB] dark:divide-[#2A3327]">
            {filtered.map((booking) => {
              const statusTone =
                booking.status === 'Confirmed'
                  ? 'text-[#166534] dark:text-[#86EFAC]'
                  : booking.status === 'Pending Payment' || booking.status === 'Pending Quote'
                  ? 'text-[#92400E] dark:text-[#FCD34D]'
                  : 'text-[#991B1B] dark:text-[#FCA5A5]';

              const matchedAccount = accounts.find(
                (acc) => acc.email.toLowerCase() === booking.travelerEmail.trim().toLowerCase()
              );
              const clientPhone = booking.travelerPhone || matchedAccount?.phone || '';
              const clientWhatsapp =
                booking.travelerWhatsapp || matchedAccount?.whatsapp || clientPhone;
              const whatsappHref = formatWhatsAppHref(clientWhatsapp);

              return (
                <div
                  key={booking.id}
                  className="py-4 sm:py-5 px-1 sm:px-2 rounded-xl md:hover:bg-[#F8FAF7] dark:md:hover:bg-[#1E261C] transition-colors duration-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <span className="font-mono text-xs font-semibold text-[#5A6657] dark:text-[#A9B5A6] tabular-nums">
                        {booking.reference}
                      </span>
                      <span aria-hidden="true" className="text-[#9AA696]">
                        ·
                      </span>
                      <h3 className="font-display text-base font-bold text-[#181D17] dark:text-[#EEF2EC]">
                        {booking.packageTitle}
                      </h3>
                      <span aria-hidden="true" className="text-[#9AA696]">
                        ·
                      </span>
                      <span className={`text-xs font-semibold ${statusTone}`}>
                        {booking.status}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#5A6657] dark:text-[#A9B5A6] tabular-nums">
                      <span>{booking.country}</span>
                      <span aria-hidden="true">·</span>
                      <span>Departs {booking.departureDate}</span>
                      <span aria-hidden="true">·</span>
                      <span>{booking.durationDays} days</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {booking.guests} {booking.guests === 1 ? 'guest' : 'guests'}
                      </span>
                      {booking.packageType !== 'trip' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{booking.campTier}</span>
                        </>
                      )}
                      {booking.organizerName && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#2E502B] dark:text-[#96BA8E]">
                            Organised by {booking.organizerName}
                          </span>
                        </>
                      )}
                    </div>

                    {isOwner && (
                      <div className="pt-1 flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-semibold text-[#181D17] dark:text-[#EEF2EC]">
                          Client: {booking.travelerName}
                        </span>
                        <a
                          href={`mailto:${booking.travelerEmail}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] hover:bg-[#EDF1EB] text-[#181D17] dark:text-[#EEF2EC] font-medium transition-colors"
                        >
                          <Mail className="w-3 h-3 text-[#2E502B] dark:text-[#96BA8E]" aria-hidden="true" />
                          <span className="break-all">{booking.travelerEmail}</span>
                        </a>
                        {clientPhone ? (
                          <a
                            href={`tel:${clientPhone.replace(/\s+/g, '')}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#C7D8C2] dark:border-[#394B35] bg-[#EDF3EB] dark:bg-[#21301F] hover:bg-[#DCE7D8] text-[#1F3A1D] dark:text-[#B8D8B0] font-mono font-semibold tabular-nums transition-colors"
                          >
                            <Phone className="w-3 h-3" aria-hidden="true" />
                            <span>{clientPhone}</span>
                          </a>
                        ) : (
                          <span className="text-[11px] text-[#738070] dark:text-[#869383]">No phone provided</span>
                        )}
                        {whatsappHref && (
                          <a
                            href={whatsappHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#B8D8B0] dark:border-[#394B35] bg-[#EDF6EB] dark:bg-[#21301F] hover:bg-[#DCEFD7] text-[#14532D] dark:text-[#B8D8B0] font-semibold transition-colors"
                          >
                            <MessageCircle className="w-3 h-3" aria-hidden="true" />
                            <span>WhatsApp {clientWhatsapp}</span>
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenChatWithClient(booking.travelerEmail)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#2B302A] hover:bg-[#1E221D] text-white font-semibold transition-colors cursor-pointer"
                        >
                          <MessageCircle className="w-3 h-3 text-[#B8D8B0]" aria-hidden="true" />
                          <span>Chat</span>
                        </button>
                      </div>
                    )}

                    {booking.specialRequests && (
                      <p className="text-xs text-[#4C5849] dark:text-[#B4C1B1] pt-0.5">
                        Note: {booking.specialRequests}
                      </p>
                    )}

                    {(() => {
                      const pendingPay = payments.find(
                        (p) => p.bookingId === booking.id && p.status === 'pending_verification'
                      );
                      if (!pendingPay) return null;
                      return (
                        <div className="mt-1.5 rounded-xl border border-[#FCD34D] dark:border-[#785719] bg-[#FFFBEB] dark:bg-[#2B2210] px-3 py-2 text-[11px] text-[#92400E] dark:text-[#FDE68A] flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span className="font-bold">
                            Submitted {formatMoney(pendingPay.amountUsd, currency, currencyRates)} via{' '}
                            {pendingPay.method.replace('_', ' ').toUpperCase()}
                            {pendingPay.cardLast4 ? ` ••${pendingPay.cardLast4}` : ''}
                          </span>
                          <span className="font-mono">
                            Ref: <strong>{pendingPay.providerRef}</strong>
                          </span>
                          {pendingPay.payerPhone && (
                            <span className="font-mono">Phone: {pendingPay.payerPhone}</span>
                          )}
                          <span>
                            {isOwner
                              ? '— Confirm receipt below before approving'
                              : '— Awaiting Owner confirmation'}
                          </span>
                        </div>
                      );
                    })()}
                  </div>

                  <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 sm:gap-4 shrink-0">
                    <div className="text-left lg:text-right">
                      <span className="block text-[11px] text-[#5A6657] dark:text-[#A9B5A6]">
                        {booking.paymentStatus === 'Paid'
                          ? 'Paid in Full'
                          : booking.paymentStatus === 'Partial'
                          ? `Paid ${formatMoney(booking.amountPaidUsd ?? 0, currency, currencyRates)} of`
                          : booking.paymentStatus === 'Pending Verification'
                          ? 'Pending Owner Confirm'
                          : 'Estimated Total'}
                      </span>
                      <span className="font-display text-lg font-bold text-[#181D17] dark:text-[#EEF2EC] tabular-nums">
                        {formatMoney(booking.totalUsd, currency, currencyRates)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {(() => {
                        const bookingTickets = tickets.filter(
                          (t) =>
                            t.bookingId === booking.id ||
                            (t.bookingReference && t.bookingReference === booking.reference)
                        );
                        const paidUsd = Number(booking.amountPaidUsd ?? 0);
                        const canPayHere =
                          !isOwner &&
                          onPayBooking &&
                          booking.status !== 'Cancelled' &&
                          booking.paymentStatus !== 'Paid' &&
                          booking.paymentStatus !== 'Pending Verification' &&
                          paidUsd < booking.totalUsd - 0.01 &&
                          booking.totalUsd > 0;

                        return (
                          <>
                            {canPayHere && (
                              <button
                                type="button"
                                onClick={() => onPayBooking(booking)}
                                className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer shadow-xs"
                              >
                                <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{paidUsd > 0 ? 'Pay Balance' : 'Pay Now'}</span>
                              </button>
                            )}
                            {!isOwner && booking.paymentStatus === 'Pending Verification' && (
                              <span className="inline-flex items-center px-2.5 py-1.5 rounded-xl border border-[#FCD34D] dark:border-[#785719] bg-[#FFFBEB] dark:bg-[#2B2210] text-[11px] font-semibold text-[#92400E] dark:text-[#FDE68A]">
                                Pending Owner Confirm
                              </span>
                            )}
                            {booking.lastPaymentReceipt && onViewPaymentReceipt && (
                              <button
                                type="button"
                                onClick={() => onViewPaymentReceipt(booking)}
                                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] hover:bg-[#EDF1EB] text-[#181D17] dark:text-[#EEF2EC] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                              >
                                <Receipt className="w-3.5 h-3.5 text-[#2E502B] dark:text-[#96BA8E]" aria-hidden="true" />
                                <span className="font-mono text-[11px]">{booking.lastPaymentReceipt}</span>
                              </button>
                            )}
                            {isOwner && onIssueTicketForBooking && (
                              <button
                                type="button"
                                onClick={() => onIssueTicketForBooking(booking)}
                                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl border border-[#C7D8C2] dark:border-[#394B35] bg-[#EDF6EB] dark:bg-[#21301F] hover:bg-[#DCEFD7] text-[#14532D] dark:text-[#B8D8B0] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                              >
                                <Ticket className="w-3.5 h-3.5" aria-hidden="true" />
                                <span className="tabular-nums">
                                  {bookingTickets.length > 0
                                    ? `Issue Ticket (${bookingTickets.length})`
                                    : 'Issue Ticket & QR'}
                                </span>
                              </button>
                            )}
                            {!isOwner &&
                              onViewTicketPass &&
                              bookingTickets.map((t) => (
                                <button
                                  key={t.id}
                                  type="button"
                                  onClick={() => onViewTicketPass(t)}
                                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl border border-[#C7D8C2] dark:border-[#394B35] bg-[#EDF6EB] dark:bg-[#21301F] hover:bg-[#DCEFD7] text-[#14532D] dark:text-[#B8D8B0] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                                >
                                  <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span className="font-mono tabular-nums">{t.ticketCode}</span>
                                </button>
                              ))}
                          </>
                        );
                      })()}

                      {isOwner &&
                        (() => {
                          const pendingPay = payments.find(
                            (p) => p.bookingId === booking.id && p.status === 'pending_verification'
                          );
                          if (pendingPay && onVerifyPayment) {
                            return (
                              <>
                                <button
                                  type="button"
                                  disabled={verifyingPaymentId === pendingPay.id}
                                  onClick={async () => {
                                    setVerifyingPaymentId(pendingPay.id);
                                    try {
                                      await onVerifyPayment(pendingPay.id, 'completed');
                                    } finally {
                                      setVerifyingPaymentId(null);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>
                                    {verifyingPaymentId === pendingPay.id
                                      ? 'Confirming...'
                                      : 'Confirm Payment & Approve'}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  disabled={verifyingPaymentId === pendingPay.id}
                                  onClick={async () => {
                                    setVerifyingPaymentId(pendingPay.id);
                                    try {
                                      await onVerifyPayment(pendingPay.id, 'failed');
                                    } finally {
                                      setVerifyingPaymentId(null);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 min-h-[38px] px-3 rounded-xl border border-[#FECACA] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#2F1515] text-xs font-semibold text-[#991B1B] dark:text-[#FCA5A5] cursor-pointer disabled:opacity-50"
                                >
                                  <span>Decline</span>
                                </button>
                              </>
                            );
                          }
                          if (
                            booking.status === 'Pending Payment' ||
                            booking.status === 'Pending Quote'
                          ) {
                            return (
                              <button
                                type="button"
                                onClick={() => onConfirmBooking(booking.id)}
                                className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-[#2B302A] hover:bg-[#1E221D] text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Confirm Payment</span>
                              </button>
                            );
                          }
                          return null;
                        })()}

                      {booking.status !== 'Cancelled' ? (
                        confirmCancelId === booking.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                onCancelBooking(booking.id);
                                setConfirmCancelId(null);
                              }}
                              className="min-h-[38px] px-3 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold cursor-pointer"
                            >
                              Confirm Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmCancelId(null)}
                              className="min-h-[38px] px-2.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] text-xs font-medium text-[#5A6657] dark:text-[#A9B5A6] hover:bg-[#EDF1EB] cursor-pointer"
                            >
                              Keep
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmCancelId(booking.id)}
                            className="min-h-[38px] px-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] text-xs font-medium text-[#5A6657] dark:text-[#A9B5A6] hover:text-[#B91C1C] dark:hover:text-[#FCA5A5] hover:border-[#FECACA] hover:bg-[#FEF2F2] dark:hover:bg-[#2F1515] transition-colors cursor-pointer"
                          >
                            Cancel Trip
                          </button>
                        )
                      ) : (
                        <button
                          type="button"
                          onClick={() => onDeleteBooking(booking.id)}
                          aria-label={`Remove cancelled booking ${booking.reference}`}
                          className="inline-flex items-center justify-center min-h-[38px] min-w-[38px] rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] text-[#5A6657] dark:text-[#A9B5A6] hover:text-[#B91C1C] hover:bg-[#FEF2F2] dark:hover:bg-[#2F1515] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
