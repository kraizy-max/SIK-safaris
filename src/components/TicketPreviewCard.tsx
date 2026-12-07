import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  MapPin,
  Users,
  XCircle,
} from 'lucide-react';
import { DEFAULT_TICKET_DESIGN, formatTicketMoney, getOrganizerInitials } from '../data/safariData';
import type {
  CurrencyCode,
  TicketDesignConfig,
  TicketGuestEntry,
  TicketPaymentStatus,
  TicketStatus,
  TicketTier,
} from '../types/safari';
import { buildTicketPassUrl, isDarkHexColor } from '../utils/ticketQr';
import { QrCodeImage } from './QrCodeImage';

export interface TicketPreviewData {
  ticketCode: string;
  qrToken: string;
  packageTitle: string;
  packageType: 'adventure' | 'trip';
  country: string;
  departureDate: string;
  holderName: string;
  secondaryHolderName?: string;
  guestsCount: number;
  guestsList?: TicketGuestEntry[];
  batchIndex?: number;
  batchTotal?: number;
  paymentStatus: TicketPaymentStatus;
  paymentCurrency?: CurrencyCode;
  totalAmount?: number;
  amountPaid?: number;
  balanceAmount?: number;
  ticketTier?: TicketTier;
  status: TicketStatus;
  usedAt?: string;
  organizerName?: string;
  organizerInitials?: string;
  organizerPhone?: string;
  organizerEmail?: string;
  organizerLogoUrl?: string;
}

interface TicketPreviewCardProps {
  ticket: TicketPreviewData;
  design?: TicketDesignConfig;
  qrSize?: number;
}

function formatDateTime(iso?: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function TicketPreviewCard({
  ticket,
  design = DEFAULT_TICKET_DESIGN,
  qrSize = 180,
}: TicketPreviewCardProps) {
  const computedBalance =
    typeof ticket.balanceAmount === 'number'
      ? Math.max(0, ticket.balanceAmount)
      : typeof ticket.totalAmount === 'number' && typeof ticket.amountPaid === 'number'
      ? Math.max(0, ticket.totalAmount - ticket.amountPaid)
      : 0;
  const isApproved =
    ticket.status === 'approved' && ticket.paymentStatus === 'Paid' && computedBalance <= 0;
  const isUsed = ticket.status === 'used';
  const isPartialBooked =
    ticket.status !== 'revoked' &&
    !isUsed &&
    (ticket.paymentStatus === 'Partial' || computedBalance > 0);
  const currencyCode: CurrencyCode = ticket.paymentCurrency ?? 'UGX';
  const hasAmounts =
    typeof ticket.amountPaid === 'number' || typeof ticket.totalAmount === 'number';

  const isMinimal = design.layoutStyle === 'minimal';
  const isEditorial = design.layoutStyle === 'editorial';
  const darkHeader = !isMinimal && isDarkHexColor(design.headerBgColor);
  const darkSurface = isDarkHexColor(design.surfaceColor);

  const surfaceText = darkSurface ? '#F8FAF7' : design.textColor;
  const mutedText = darkSurface ? '#CBD5E1' : '#5A6657';
  const resolvedBrandTitle = design.brandTitle || ticket.organizerName || 'SIK Safaris';
  const resolvedLogoUrl = design.logoUrl || ticket.organizerLogoUrl || '';
  const resolvedInitials =
    ticket.organizerInitials ||
    design.initials ||
    (ticket.organizerName ? getOrganizerInitials(ticket.organizerName) : 'SIK');
  const resolvedContact =
    design.contactLine ||
    [ticket.organizerPhone, ticket.organizerEmail].filter(Boolean).join(' · ');

  return (
    <div
      className="rounded-2xl border overflow-hidden shadow-sm"
      style={{
        backgroundColor: design.surfaceColor,
        borderColor: isMinimal ? design.accentColor : '#DCE3D9',
      }}
    >
      {/* Header Band */}
      {isMinimal ? (
        <div
          className="px-5 py-4 border-b"
          style={{
            borderTopWidth: '6px',
            borderTopColor: design.accentColor,
            borderBottomColor: darkSurface ? 'rgba(255,255,255,0.14)' : '#E5ECE2',
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {design.showLogo && resolvedLogoUrl ? (
                <img
                  src={resolvedLogoUrl}
                  alt={resolvedBrandTitle}
                  referrerPolicy="no-referrer"
                  className="h-9 w-auto max-w-[110px] object-contain shrink-0 select-none"
                />
              ) : (
                <span
                  className="inline-flex items-center justify-center h-9 min-w-[40px] px-2 rounded-lg font-mono text-xs font-extrabold tracking-wider shrink-0 border"
                  style={{
                    color: design.accentColor,
                    borderColor: design.accentColor,
                    backgroundColor: darkSurface ? 'rgba(255,255,255,0.08)' : '#F8FAF7',
                  }}
                >
                  {resolvedInitials}
                </span>
              )}
              <div className="min-w-0">
                <p
                  className="font-display text-sm font-bold truncate"
                  style={{ color: surfaceText }}
                >
                  {resolvedBrandTitle}
                </p>
                {design.tagline && (
                  <p className="text-[11px] truncate" style={{ color: design.accentColor }}>
                    {design.tagline}
                  </p>
                )}
              </div>
            </div>
            <span
              className="font-mono text-[11px] font-bold tabular-nums shrink-0"
              style={{ color: design.accentColor }}
            >
              {ticket.ticketCode}
            </span>
          </div>
        </div>
      ) : (
        <div
          className="relative px-5 py-4 flex items-center justify-between gap-3 overflow-hidden"
          style={{
            backgroundColor: design.headerBgColor,
            color: darkHeader ? '#FFFFFF' : '#181D17',
          }}
        >
          {design.bannerImageUrl && (
            <img
              src={design.bannerImageUrl}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover opacity-25 pointer-events-none select-none"
            />
          )}
          <div className="relative z-10 flex items-center gap-3 min-w-0">
            {design.showLogo && resolvedLogoUrl ? (
              <div
                className={`shrink-0 rounded-xl px-2 py-1 flex items-center justify-center ${
                  darkHeader ? 'bg-white/95' : 'bg-white/65'
                }`}
              >
                <img
                  src={resolvedLogoUrl}
                  alt={resolvedBrandTitle}
                  referrerPolicy="no-referrer"
                  className="h-8 w-auto max-w-[105px] object-contain select-none"
                />
              </div>
            ) : (
              <div
                className={`shrink-0 rounded-xl px-2.5 py-1.5 flex items-center justify-center font-mono text-xs font-extrabold tracking-wider border ${
                  darkHeader
                    ? 'bg-white/15 border-white/30 text-white'
                    : 'bg-white/75 border-[#DCE3D9] text-[#181D17]'
                }`}
              >
                {resolvedInitials}
              </div>
            )}
            <div className="min-w-0">
              <p
                className={`text-sm font-bold truncate ${
                  isEditorial ? 'font-serif' : 'font-display'
                }`}
              >
                {resolvedBrandTitle}
              </p>
              {design.tagline && (
                <p
                  className="text-[11px] truncate"
                  style={{ color: darkHeader ? '#D1DFCD' : '#4C5849' }}
                >
                  {design.tagline}
                </p>
              )}
            </div>
          </div>

          <span
            className="relative z-10 font-mono text-[11px] font-bold tabular-nums shrink-0"
            style={{ color: darkHeader ? '#D1DFCD' : design.accentColor }}
          >
            {ticket.ticketCode}
          </span>
        </div>
      )}

      {/* Body */}
      <div className="p-5 space-y-4">
        {/* Verification Status Banner */}
        <div
          className={`px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs font-semibold ${
            isApproved
              ? 'bg-[#EDF6EB] border-[#B8D8B0] text-[#14532D]'
              : isUsed || isPartialBooked
              ? 'bg-[#FEF3C7] border-[#FDE68A] text-[#92400E]'
              : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {isApproved ? (
              <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" aria-hidden="true" />
            ) : isUsed || isPartialBooked ? (
              <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0" aria-hidden="true" />
            ) : (
              <XCircle className="w-4 h-4 text-[#DC2626] shrink-0" aria-hidden="true" />
            )}
            <span className="truncate">
              {isApproved
                ? 'Paid Full · Approved Ticket'
                : isUsed
                ? `Already Used${ticket.usedAt ? ` · Checked in ${formatDateTime(ticket.usedAt)}` : ''}`
                : isPartialBooked
                ? `Booked · Balance Due: ${formatTicketMoney(computedBalance, currencyCode)}`
                : ticket.paymentStatus === 'Pending'
                ? 'Booked · Payment Pending'
                : 'Invalid Ticket · Revoked or Cancelled'}
            </span>
          </div>
          <span
            className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider shrink-0 ${
              isApproved
                ? 'bg-white/90 text-[#14532D]'
                : isPartialBooked || ticket.paymentStatus === 'Pending'
                ? 'bg-white/90 text-[#92400E]'
                : 'bg-white/80 text-[#991B1B]'
            }`}
          >
            {isApproved ? 'Paid Full' : isPartialBooked || ticket.paymentStatus === 'Pending' ? 'Booked' : 'Revoked'}
          </span>
        </div>

        {/* QR Code Area */}
        <div
          className="flex flex-col items-center justify-center py-4 px-4 rounded-2xl border border-dashed"
          style={{
            borderColor: darkSurface ? 'rgba(255,255,255,0.2)' : '#C7D8C2',
            backgroundColor: darkSurface ? 'rgba(255,255,255,0.04)' : '#F8FAF7',
          }}
        >
          <QrCodeImage
            value={buildTicketPassUrl(ticket.qrToken)}
            alt={`QR Code for ticket ${ticket.ticketCode}`}
            size={qrSize}
          />
          <p
            className="mt-2.5 font-mono text-sm font-bold tabular-nums tracking-wider"
            style={{ color: design.accentColor }}
          >
            {ticket.ticketCode}
          </p>
          {ticket.batchIndex && ticket.batchTotal && (
            <p className="mt-0.5 text-[11px] font-medium tabular-nums" style={{ color: mutedText }}>
              Pass {ticket.batchIndex} of {ticket.batchTotal}
            </p>
          )}
          {design.qrFrameLabel && (
            <p className="mt-1 text-[11px] text-center" style={{ color: mutedText }}>
              {design.qrFrameLabel}
            </p>
          )}
        </div>

        {/* Trip & Holder Info */}
        <div
          className="space-y-3 border-t pt-4"
          style={{ borderColor: darkSurface ? 'rgba(255,255,255,0.14)' : '#EDF1EB' }}
        >
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className="text-[11px] font-semibold uppercase tracking-wider"
                style={{ color: design.accentColor }}
              >
                {ticket.packageType === 'trip' ? 'Uganda Beach Trip' : 'East Africa Adventure'}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border"
                  style={{
                    color: surfaceText,
                    borderColor: darkSurface ? 'rgba(255,255,255,0.22)' : '#C7D8C2',
                    backgroundColor: darkSurface ? 'rgba(255,255,255,0.08)' : '#EDF6EB',
                  }}
                >
                  {ticket.ticketTier ?? 'Regular'}
                </span>
                {design.badgeText && (
                  <span
                    className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border"
                    style={{
                      color: design.accentColor,
                      borderColor: design.accentColor,
                    }}
                  >
                    {design.badgeText}
                  </span>
                )}
              </div>
            </div>
            <h3
              className={`text-lg font-bold ${isEditorial ? 'font-serif' : 'font-display'}`}
              style={{ color: surfaceText }}
            >
              {ticket.packageTitle}
            </h3>
            {ticket.organizerName && (
              <p className="text-[11px] font-semibold mt-0.5" style={{ color: design.accentColor }}>
                Organised by {ticket.organizerName}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <span className="block" style={{ color: mutedText }}>
                {ticket.secondaryHolderName ? 'Ticket Holders' : 'Ticket Holder'}
              </span>
              <span className="font-semibold" style={{ color: surfaceText }}>
                {ticket.holderName}
                {ticket.secondaryHolderName ? ` & ${ticket.secondaryHolderName}` : ''}
              </span>
            </div>
            <div>
              <span className="block" style={{ color: mutedText }}>
                Departure Date
              </span>
              <span
                className="inline-flex items-center gap-1 font-semibold tabular-nums"
                style={{ color: surfaceText }}
              >
                <Calendar className="w-3.5 h-3.5" style={{ color: design.accentColor }} aria-hidden="true" />
                <span>{ticket.departureDate}</span>
              </span>
            </div>
            {design.showCountry && (
              <div>
                <span className="block" style={{ color: mutedText }}>
                  Destination
                </span>
                <span
                  className="inline-flex items-center gap-1 font-semibold"
                  style={{ color: surfaceText }}
                >
                  <MapPin className="w-3.5 h-3.5" style={{ color: design.accentColor }} aria-hidden="true" />
                  <span>{ticket.country}</span>
                </span>
              </div>
            )}
            {design.showGuestCount && (
              <div>
                <span className="block" style={{ color: mutedText }}>
                  Guests Covered
                </span>
                <span
                  className="inline-flex items-center gap-1 font-semibold tabular-nums"
                  style={{ color: surfaceText }}
                >
                  <Users className="w-3.5 h-3.5" style={{ color: design.accentColor }} aria-hidden="true" />
                  <span>
                    {ticket.guestsCount} {ticket.guestsCount === 1 ? 'Guest' : 'Guests'}
                  </span>
                </span>
              </div>
            )}
          </div>

          {hasAmounts && (
            <div
              className={`rounded-xl border px-3.5 py-2.5 grid grid-cols-3 gap-2 text-xs ${
                isPartialBooked
                  ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#78350F]'
                  : isApproved
                  ? 'border-[#B8D8B0] bg-[#EDF6EB]/65 text-[#14532D]'
                  : 'border-[#DCE3D9] bg-[#F8FAF7] text-[#181D17]'
              }`}
            >
              <div>
                <span className="block text-[10px] font-semibold opacity-75 uppercase">Status</span>
                <span className="font-bold">
                  {isApproved ? 'Paid Full' : isPartialBooked ? 'Booked (Partial)' : 'Booked'}
                </span>
              </div>
              <div>
                <span className="block text-[10px] font-semibold opacity-75 uppercase">
                  Amount Paid
                </span>
                <span className="font-mono font-bold tabular-nums">
                  {formatTicketMoney(ticket.amountPaid ?? 0, currencyCode)}
                </span>
              </div>
              <div>
                <span className="block text-[10px] font-semibold opacity-75 uppercase">
                  Balance Due
                </span>
                <span className="font-mono font-bold tabular-nums">
                  {formatTicketMoney(computedBalance, currencyCode)}
                </span>
              </div>
            </div>
          )}

          {ticket.guestsList && ticket.guestsList.length > 0 && (
            <div className="pt-2 space-y-1.5">
              <span className="block text-[11px]" style={{ color: mutedText }}>
                Guests &amp; Payment Status
              </span>
              <div className="flex flex-wrap gap-1.5">
                {ticket.guestsList.map((guest, idx) => (
                  <span
                    key={`${guest.name}-${idx}`}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${
                      guest.paymentStatus === 'Paid'
                        ? 'bg-[#EDF6EB] border-[#B8D8B0] text-[#14532D]'
                        : 'bg-[#FEF3C7] border-[#FDE68A] text-[#92400E]'
                    }`}
                  >
                    <span>{guest.name}</span>
                    <span className="text-[10px] uppercase font-bold">· {guest.paymentStatus}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {design.extraDetails && (
          <div
            className="rounded-xl px-3 py-2 text-[11px] font-medium border"
            style={{
              borderColor: darkSurface ? 'rgba(255,255,255,0.14)' : '#DCE3D9',
              backgroundColor: darkSurface ? 'rgba(255,255,255,0.04)' : '#F8FAF7',
              color: surfaceText,
            }}
          >
            {design.extraDetails}
          </div>
        )}

        {/* Footer Note & Contact */}
        {(resolvedContact || design.footerNote) && (
          <div
            className="pt-3 border-t text-[11px] leading-relaxed space-y-0.5"
            style={{
              borderColor: darkSurface ? 'rgba(255,255,255,0.14)' : '#EDF1EB',
              color: mutedText,
            }}
          >
            {resolvedContact && (
              <p className="font-semibold" style={{ color: surfaceText }}>
                {resolvedContact}
              </p>
            )}
            {design.footerNote && <p>{design.footerNote}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
