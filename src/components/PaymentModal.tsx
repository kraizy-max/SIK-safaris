import {
  Building2,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Landmark,
  Lock,
  Printer,
  QrCode,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { CURRENCY_LIST, formatMoney } from '../data/safariData';
import {
  PaymentCheckoutResult,
  checkoutPaymentApi,
  initiateGatewayPaymentApi,
} from '../services/api';
import {
  CurrencyCode,
  OwnerPaymentSettings,
  PaymentMethod,
  SafariTicket,
  SitePayment,
  TripBooking,
  TripOrganizer,
} from '../types/safari';

export type PaymentModalTarget =
  | {
      kind: 'booking';
      booking: TripBooking;
      checkoutToken?: string;
    }
  | {
      kind: 'commission';
      organizer: TripOrganizer;
      amountDueUsd: number;
    }
  | {
      kind: 'receipt';
      payment: SitePayment;
      ticket?: SafariTicket;
    };

interface PaymentModalProps {
  isOpen: boolean;
  target: PaymentModalTarget | null;
  authToken: string | null;
  currency: CurrencyCode;
  currencyRates: Record<CurrencyCode, number>;
  paymentSettings: OwnerPaymentSettings;
  onChangeCurrency: (curr: CurrencyCode) => void;
  onPaymentCompleted: (result: PaymentCheckoutResult) => void;
  onViewTicketPass?: (ticket: SafariTicket) => void;
  onClose: () => void;
}

function formatCardInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 19);
  return digits.replace(/(.{4})/g, '$1 ').trim();
}

function formatExpiryInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

function paymentMethodLabel(method: PaymentMethod): string {
  switch (method) {
    case 'mtn_momo':
      return 'MTN Mobile Money';
    case 'airtel_money':
      return 'Airtel Money';
    case 'card':
      return 'Visa / Mastercard';
    case 'bank_transfer':
      return 'Bank Transfer';
    case 'flutterwave':
      return 'Flutterwave';
    case 'stripe':
      return 'Stripe';
    default:
      return String(method);
  }
}

export function PaymentModal({
  isOpen,
  target,
  authToken,
  currency,
  currencyRates,
  paymentSettings,
  onChangeCurrency,
  onPaymentCompleted,
  onViewTicketPass,
  onClose,
}: PaymentModalProps) {
  const availableMethods: Array<'mtn_momo' | 'airtel_money' | 'card' | 'bank_transfer'> = (
    ['mtn_momo', 'airtel_money', 'card', 'bank_transfer'] as const
  ).filter((m) =>
    paymentSettings.enabledMethods?.length ? paymentSettings.enabledMethods.includes(m) : true
  );

  const [method, setMethod] = useState<'mtn_momo' | 'airtel_money' | 'card' | 'bank_transfer'>(
    availableMethods[0] || 'mtn_momo'
  );
  const [payMode, setPayMode] = useState<'full' | 'deposit'>('full');
  const [commissionUsdInput, setCommissionUsdInput] = useState('');
  const [payerPhone, setPayerPhone] = useState('');
  const [momoRef, setMomoRef] = useState('');
  const [bankRef, setBankRef] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [gatewayLoading, setGatewayLoading] = useState<'flutterwave' | 'stripe' | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [receiptResult, setReceiptResult] = useState<PaymentCheckoutResult | null>(null);

  useEffect(() => {
    if (!isOpen || !target) return;
    setErrorMsg('');
    setMomoRef('');
    setBankRef('');
    setCardNumber('');
    setCardExpiry('');
    setCardCvv('');
    setSubmitting(false);
    setGatewayLoading(null);

    if (target.kind === 'receipt') {
      setReceiptResult({ payment: target.payment, ticket: target.ticket });
      return;
    }

    setReceiptResult(null);
    setPayMode('full');
    if (target.kind === 'booking') {
      setPayerPhone(target.booking.travelerPhone || target.booking.travelerWhatsapp || '');
      setCardHolder(target.booking.travelerName || '');
    } else {
      setPayerPhone(target.organizer.phone || target.organizer.whatsapp || '');
      setCardHolder(target.organizer.businessName || '');
      setCommissionUsdInput(
        target.amountDueUsd > 0 ? String(Math.round(target.amountDueUsd * 100) / 100) : '50'
      );
    }
  }, [isOpen, target]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !target) return null;

  const isBooking = target.kind === 'booking';
  const isCommission = target.kind === 'commission';

  const alreadyPaidUsd = isBooking ? Number(target.booking.amountPaidUsd ?? 0) : 0;
  const remainingUsd = isBooking
    ? Math.max(0, Math.round((target.booking.totalUsd - alreadyPaidUsd) * 100) / 100)
    : 0;
  const depositPct = paymentSettings.allowDepositPercent || 30;
  const canDeposit = isBooking && alreadyPaidUsd === 0 && depositPct < 100 && remainingUsd > 0;
  const depositUsd = canDeposit
    ? Math.max(1, Math.round(((target.booking.totalUsd * depositPct) / 100) * 100) / 100)
    : remainingUsd;

  const payableUsd = isBooking
    ? payMode === 'deposit' && canDeposit
      ? depositUsd
      : remainingUsd
    : isCommission
    ? Math.max(0, Number(commissionUsdInput) || 0)
    : 0;

  const handleCheckoutSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting || target.kind === 'receipt') return;
    if (payableUsd <= 0) {
      setErrorMsg('Payment amount must be greater than zero.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    try {
      const result = await checkoutPaymentApi(authToken, {
        kind: target.kind,
        bookingId: isBooking ? target.booking.id : undefined,
        checkoutToken: isBooking ? target.checkoutToken : undefined,
        organizerId: isCommission ? target.organizer.id : undefined,
        amountUsd: isCommission ? payableUsd : undefined,
        payMode: isBooking && canDeposit ? payMode : 'full',
        method,
        currency,
        payerPhone: method === 'mtn_momo' || method === 'airtel_money' ? payerPhone.trim() : undefined,
        providerRef:
          method === 'bank_transfer'
            ? bankRef.trim()
            : method === 'mtn_momo' || method === 'airtel_money'
            ? momoRef.trim() || undefined
            : undefined,
        cardHolder: method === 'card' ? cardHolder.trim() : undefined,
        cardNumber: method === 'card' ? cardNumber.replace(/\D/g, '') : undefined,
        cardExpiry: method === 'card' ? cardExpiry.trim() : undefined,
        cardCvv: method === 'card' ? cardCvv.trim() : undefined,
      });
      setCardNumber('');
      setCardCvv('');
      setReceiptResult(result);
      onPaymentCompleted(result);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Payment could not be processed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGatewayLaunch = async (gateway: 'flutterwave' | 'stripe') => {
    if (gatewayLoading || submitting || target.kind === 'receipt') return;
    setGatewayLoading(gateway);
    setErrorMsg('');
    try {
      const { redirectUrl } = await initiateGatewayPaymentApi(authToken, {
        gateway,
        kind: target.kind,
        bookingId: isBooking ? target.booking.id : undefined,
        checkoutToken: isBooking ? target.checkoutToken : undefined,
        organizerId: isCommission ? target.organizer.id : undefined,
        amountUsd: isCommission ? payableUsd : undefined,
        payMode: isBooking && canDeposit ? payMode : 'full',
        currency,
      });
      window.location.assign(redirectUrl);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not launch gateway checkout.');
      setGatewayLoading(null);
    }
  };

  const activeReceipt = receiptResult?.payment;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="in-site-payment-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#141A13]/65 backdrop-blur-xs overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg max-h-[92vh] flex flex-col bg-white dark:bg-[#151B14] border border-[#DCE3D9] dark:border-[#2E382B] rounded-2xl shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="shrink-0 px-4 sm:px-6 py-4 border-b border-[#EDF1EB] dark:border-[#242D22] bg-[#181D17] text-white flex items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#B8D8B0]">
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>SIK Safaris Direct Checkout</span>
            </div>
            <h2 id="in-site-payment-title" className="mt-1 font-display text-lg sm:text-xl font-bold">
              {activeReceipt
                ? activeReceipt.status === 'pending_verification'
                  ? 'Payment Submitted for Verification'
                  : 'Payment Confirmed & Receipt'
                : isCommission
                ? 'Pay Platform Commission Here'
                : 'Complete Your Trip Payment Here'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close payment modal"
            className="p-1.5 rounded-xl text-white/75 hover:text-white hover:bg-white/15 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-4">
          {activeReceipt ? (
            <div className="space-y-4">
              <div
                className={`rounded-2xl border p-4 space-y-3 ${
                  activeReceipt.status === 'completed'
                    ? 'border-[#B8D8B0] bg-[#EDF6EB]'
                    : 'border-[#FDE68A] bg-[#FFFBEB]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2
                      className={`w-5 h-5 shrink-0 mt-0.5 ${
                        activeReceipt.status === 'completed' ? 'text-[#166534]' : 'text-[#B45309]'
                      }`}
                    />
                    <div>
                      <p className="text-sm font-bold text-[#181D17]">
                        {activeReceipt.status === 'completed'
                          ? 'Payment Confirmed & Approved'
                          : activeReceipt.status === 'failed'
                          ? 'Payment Declined — Retry Available'
                          : activeReceipt.status === 'refunded'
                          ? 'Payment Refunded'
                          : 'Payment Submitted — Awaiting Owner Confirmation'}
                      </p>
                      <p className="text-xs text-[#4C5849] mt-0.5">
                        Receipt <span className="font-mono font-bold">{activeReceipt.receiptNumber}</span>
                        {activeReceipt.status === 'pending_verification'
                          ? ' · Owner verifies receipt before approving your booking & QR ticket.'
                          : ''}
                      </p>
                    </div>
                  </div>
                  <span className="font-display text-lg font-bold text-[#181D17] tabular-nums">
                    {formatMoney(activeReceipt.amountUsd, activeReceipt.currency, currencyRates)}
                  </span>
                </div>

                {/* Live Tracking Steps */}
                <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-black/10 text-[10px] font-semibold">
                  <div className="rounded-lg bg-white/80 px-2 py-1.5 text-[#14532D] border border-[#B8D8B0]">
                    1. Submitted
                  </div>
                  <div
                    className={`rounded-lg px-2 py-1.5 border ${
                      activeReceipt.status === 'completed'
                        ? 'bg-white/80 text-[#14532D] border-[#B8D8B0]'
                        : activeReceipt.status === 'failed'
                        ? 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]'
                        : 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]'
                    }`}
                  >
                    2. {activeReceipt.status === 'completed' ? 'Owner Confirmed' : activeReceipt.status === 'failed' ? 'Declined' : 'Owner Checking'}
                  </div>
                  <div
                    className={`rounded-lg px-2 py-1.5 border ${
                      activeReceipt.status === 'completed'
                        ? 'bg-white/80 text-[#14532D] border-[#B8D8B0]'
                        : 'bg-white/40 text-[#5A6657] border-black/10'
                    }`}
                  >
                    3. {activeReceipt.kind === 'commission' ? 'Credited' : 'Approved & QR'}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-black/10 text-xs">
                  <div>
                    <span className="block text-[10px] font-semibold uppercase text-[#5A6657]">
                      Method
                    </span>
                    <span className="font-semibold text-[#181D17]">
                      {paymentMethodLabel(activeReceipt.method)}
                      {activeReceipt.cardLast4 ? ` (•••• ${activeReceipt.cardLast4})` : ''}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-semibold uppercase text-[#5A6657]">
                      Transaction Ref
                    </span>
                    <span className="font-mono font-semibold text-[#181D17]">
                      {activeReceipt.providerRef}
                    </span>
                  </div>
                  {activeReceipt.payerPhone && (
                    <div className="col-span-2">
                      <span className="block text-[10px] font-semibold uppercase text-[#5A6657]">
                        Payer Phone
                      </span>
                      <span className="font-mono font-semibold text-[#181D17]">
                        {activeReceipt.payerPhone}
                      </span>
                    </div>
                  )}
                  {activeReceipt.packageTitle && (
                    <div className="col-span-2">
                      <span className="block text-[10px] font-semibold uppercase text-[#5A6657]">
                        Trip / Booking
                      </span>
                      <span className="font-semibold text-[#181D17]">
                        {activeReceipt.packageTitle}
                        {activeReceipt.bookingReference ? ` (${activeReceipt.bookingReference})` : ''}
                      </span>
                    </div>
                  )}
                  {activeReceipt.organizerName && (
                    <div className="col-span-2">
                      <span className="block text-[10px] font-semibold uppercase text-[#5A6657]">
                        Trip Organiser
                      </span>
                      <span className="font-semibold text-[#14532D] inline-flex items-center gap-1">
                        <Building2 className="w-3.5 h-3.5" />
                        {activeReceipt.organizerName}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {receiptResult?.ticket && onViewTicketPass && (
                <div className="rounded-xl border border-[#C7D8C2] bg-[#F8FAF7] p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-[#14532D]">QR Travel Pass Ready</p>
                    <p className="text-[11px] text-[#4C5849] font-mono">
                      Code: {receiptResult.ticket.ticketCode}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const tkt = receiptResult.ticket!;
                      onClose();
                      onViewTicketPass(tkt);
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-xs font-semibold cursor-pointer"
                  >
                    <QrCode className="w-4 h-4" />
                    <span>Open QR Ticket</span>
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EDF1EB] dark:border-[#242D22]">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] text-xs font-semibold text-[#2B302A] dark:text-[#EEF3EC] hover:bg-[#F8FAF7] dark:hover:bg-[#1B2219] cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Receipt</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[40px] px-5 rounded-xl bg-[#181D17] dark:bg-[#2E502B] hover:bg-black dark:hover:bg-[#1F3A1D] text-white text-xs font-semibold cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleCheckoutSubmit} className="space-y-4">
              {errorMsg && (
                <p
                  role="alert"
                  className="text-xs font-semibold text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3.5 py-2.5"
                >
                  {errorMsg}
                </p>
              )}

              {/* Summary Strip */}
              <div className="rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] p-3.5 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#2E502B] dark:text-[#B8D8B0]">
                      {isBooking ? target.booking.reference : 'Platform Commission'}
                    </span>
                    <p className="text-sm font-bold text-[#181D17] dark:text-[#EEF3EC] truncate">
                      {isBooking
                        ? target.booking.packageTitle
                        : isCommission
                        ? target.organizer.businessName
                        : ''}
                    </p>
                    {isBooking && target.booking.organizerName && (
                      <p className="text-[11px] text-[#5A6657] dark:text-[#A4B2A0]">
                        Organised by {target.booking.organizerName} · {target.booking.guests}{' '}
                        {target.booking.guests === 1 ? 'guest' : 'guests'}
                      </p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <label htmlFor="pay-currency-select" className="sr-only">
                      Payment currency
                    </label>
                    <select
                      id="pay-currency-select"
                      value={currency}
                      onChange={(e) => onChangeCurrency(e.target.value as CurrencyCode)}
                      className="min-h-[30px] px-2 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs font-mono font-semibold text-[#181D17] dark:text-[#EEF3EC]"
                    >
                      {CURRENCY_LIST.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {canDeposit && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setPayMode('full')}
                      className={`p-2 rounded-xl border text-left transition-colors cursor-pointer ${
                        payMode === 'full'
                          ? 'bg-[#EDF6EB] dark:bg-[#1E2E1B] border-[#2E502B] dark:border-[#5D8A55] text-[#14532D] dark:text-[#CBE6C6]'
                          : 'bg-white dark:bg-[#151B14] border-[#DCE3D9] dark:border-[#2E382B] text-[#4C5849] dark:text-[#CBD5C8]'
                      }`}
                    >
                      <span className="block text-[10px] font-semibold uppercase">Pay Full (100%)</span>
                      <span className="font-mono text-xs font-bold tabular-nums">
                        {formatMoney(remainingUsd, currency, currencyRates)}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPayMode('deposit')}
                      className={`p-2 rounded-xl border text-left transition-colors cursor-pointer ${
                        payMode === 'deposit'
                          ? 'bg-[#EDF6EB] dark:bg-[#1E2E1B] border-[#2E502B] dark:border-[#5D8A55] text-[#14532D] dark:text-[#CBE6C6]'
                          : 'bg-white dark:bg-[#151B14] border-[#DCE3D9] dark:border-[#2E382B] text-[#4C5849] dark:text-[#CBD5C8]'
                      }`}
                    >
                      <span className="block text-[10px] font-semibold uppercase">
                        Pay Deposit ({depositPct}%)
                      </span>
                      <span className="font-mono text-xs font-bold tabular-nums">
                        {formatMoney(depositUsd, currency, currencyRates)}
                      </span>
                    </button>
                  </div>
                )}

                {isCommission && (
                  <div className="pt-1">
                    <label
                      htmlFor="pay-commission-usd"
                      className="block text-[11px] font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1"
                    >
                      Amount to Settle (USD equivalent)
                    </label>
                    <input
                      id="pay-commission-usd"
                      type="number"
                      step="0.01"
                      min="1"
                      value={commissionUsdInput}
                      onChange={(e) => setCommissionUsdInput(e.target.value)}
                      className="w-full min-h-[38px] px-3 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-sm font-mono font-bold text-[#181D17] dark:text-[#EEF3EC]"
                    />
                  </div>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-[#E6ECE3] dark:border-[#2A3327] text-xs">
                  <span className="text-[#5A6657] dark:text-[#A4B2A0] font-medium">Total Due Now</span>
                  <span className="font-display text-lg font-bold text-[#181D17] dark:text-[#EEF3EC] tabular-nums">
                    {formatMoney(payableUsd, currency, currencyRates)}
                  </span>
                </div>
              </div>

              {/* Payment Method Picker */}
              <div>
                <span className="block text-xs font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-2">
                  Select Payment Method
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {availableMethods.includes('mtn_momo') && (
                    <button
                      type="button"
                      onClick={() => setMethod('mtn_momo')}
                      className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                        method === 'mtn_momo'
                          ? 'bg-[#FEF9C3] border-[#CA8A04] text-[#713F12] font-bold shadow-2xs'
                          : 'bg-[#F8FAF7] dark:bg-[#1B2219] border-[#DCE3D9] dark:border-[#2E382B] text-[#3B4539] dark:text-[#CBD5C8] hover:bg-white dark:hover:bg-[#222A20]'
                      }`}
                    >
                      <Smartphone className="w-4 h-4 mx-auto mb-1" />
                      <span className="block text-[11px]">MTN MoMo</span>
                    </button>
                  )}
                  {availableMethods.includes('airtel_money') && (
                    <button
                      type="button"
                      onClick={() => setMethod('airtel_money')}
                      className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                        method === 'airtel_money'
                          ? 'bg-[#FEE2E2] border-[#DC2626] text-[#991B1B] font-bold shadow-2xs'
                          : 'bg-[#F8FAF7] dark:bg-[#1B2219] border-[#DCE3D9] dark:border-[#2E382B] text-[#3B4539] dark:text-[#CBD5C8] hover:bg-white dark:hover:bg-[#222A20]'
                      }`}
                    >
                      <Smartphone className="w-4 h-4 mx-auto mb-1" />
                      <span className="block text-[11px]">Airtel Money</span>
                    </button>
                  )}
                  {availableMethods.includes('card') && (
                    <button
                      type="button"
                      onClick={() => setMethod('card')}
                      className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                        method === 'card'
                          ? 'bg-[#EDF6EB] dark:bg-[#1E2E1B] border-[#2E502B] dark:border-[#5D8A55] text-[#14532D] dark:text-[#CBE6C6] font-bold shadow-2xs'
                          : 'bg-[#F8FAF7] dark:bg-[#1B2219] border-[#DCE3D9] dark:border-[#2E382B] text-[#3B4539] dark:text-[#CBD5C8] hover:bg-white dark:hover:bg-[#222A20]'
                      }`}
                    >
                      <CreditCard className="w-4 h-4 mx-auto mb-1" />
                      <span className="block text-[11px]">Visa / Card</span>
                    </button>
                  )}
                  {availableMethods.includes('bank_transfer') && (
                    <button
                      type="button"
                      onClick={() => setMethod('bank_transfer')}
                      className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                        method === 'bank_transfer'
                          ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1E40AF] font-bold shadow-2xs'
                          : 'bg-[#F8FAF7] dark:bg-[#1B2219] border-[#DCE3D9] dark:border-[#2E382B] text-[#3B4539] dark:text-[#CBD5C8] hover:bg-white dark:hover:bg-[#222A20]'
                      }`}
                    >
                      <Landmark className="w-4 h-4 mx-auto mb-1" />
                      <span className="block text-[11px]">Bank Transfer</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Method-Specific Form */}
              {(method === 'mtn_momo' || method === 'airtel_money') && (
                <div className="rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] p-3.5 space-y-3">
                  <div className="text-[11px] text-[#3B4539] dark:text-[#CBD5C8] flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E6ECE3] dark:border-[#2A3327]">
                    <span>
                      Receiver:{' '}
                      <strong className="text-[#181D17] dark:text-[#EEF3EC]">
                        {method === 'mtn_momo'
                          ? paymentSettings.mtnMomoName
                          : paymentSettings.airtelMoneyName}
                      </strong>
                    </span>
                    <span className="font-mono font-bold text-[#14532D] dark:text-[#B8D8B0]">
                      {method === 'mtn_momo'
                        ? paymentSettings.mtnMerchantCode
                          ? `Merchant: ${paymentSettings.mtnMerchantCode}`
                          : paymentSettings.mtnMomoNumber
                        : paymentSettings.airtelMerchantCode
                        ? `Merchant: ${paymentSettings.airtelMerchantCode}`
                        : paymentSettings.airtelMoneyNumber}
                    </span>
                  </div>
                  <div>
                    <label
                      htmlFor="pay-momo-phone"
                      className="block text-xs font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1"
                    >
                      Your {method === 'mtn_momo' ? 'MTN Mobile Money' : 'Airtel Money'} Number
                    </label>
                    <input
                      id="pay-momo-phone"
                      type="tel"
                      value={payerPhone}
                      onChange={(e) => setPayerPhone(e.target.value)}
                      placeholder={method === 'mtn_momo' ? 'e.g. 0772 000 000' : 'e.g. 0752 000 000'}
                      className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-sm font-mono text-[#181D17] dark:text-[#EEF3EC]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="pay-momo-ref"
                      className="block text-xs font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1"
                    >
                      MoMo / Airtel Transaction ID (Optional — helps Owner verify faster)
                    </label>
                    <input
                      id="pay-momo-ref"
                      type="text"
                      value={momoRef}
                      onChange={(e) => setMomoRef(e.target.value)}
                      placeholder="e.g. 2498172635 (if already sent)"
                      className="w-full min-h-[40px] px-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-sm font-mono text-[#181D17] dark:text-[#EEF3EC]"
                    />
                  </div>
                </div>
              )}

              {method === 'card' && (
                <div className="rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] p-3.5 space-y-3">
                  <div>
                    <label
                      htmlFor="pay-card-holder"
                      className="block text-xs font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1"
                    >
                      Name on Card
                    </label>
                    <input
                      id="pay-card-holder"
                      type="text"
                      value={cardHolder}
                      onChange={(e) => setCardHolder(e.target.value)}
                      placeholder="Full name"
                      className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-sm text-[#181D17] dark:text-[#EEF3EC]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="pay-card-number"
                      className="block text-xs font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1"
                    >
                      Card Number
                    </label>
                    <input
                      id="pay-card-number"
                      type="text"
                      inputMode="numeric"
                      value={cardNumber}
                      onChange={(e) => setCardNumber(formatCardInput(e.target.value))}
                      placeholder="4000 0000 0000 0000"
                      className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-sm font-mono text-[#181D17] dark:text-[#EEF3EC]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="pay-card-expiry"
                        className="block text-xs font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1"
                      >
                        Expiry (MM/YY)
                      </label>
                      <input
                        id="pay-card-expiry"
                        type="text"
                        inputMode="numeric"
                        maxLength={5}
                        value={cardExpiry}
                        onChange={(e) => setCardExpiry(formatExpiryInput(e.target.value))}
                        placeholder="MM/YY"
                        className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-sm font-mono text-[#181D17] dark:text-[#EEF3EC]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="pay-card-cvv"
                        className="block text-xs font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1"
                      >
                        CVV
                      </label>
                      <input
                        id="pay-card-cvv"
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        value={cardCvv}
                        onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder="123"
                        className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-sm font-mono text-[#181D17] dark:text-[#EEF3EC]"
                      />
                    </div>
                  </div>
                  <p className="text-[10px] text-[#5A6657] dark:text-[#A4B2A0] flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#2E502B] dark:text-[#B8D8B0]" />
                    <span>Card numbers and CVV are verified immediately and never stored.</span>
                  </p>
                </div>
              )}

              {method === 'bank_transfer' && (
                <div className="rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] p-3.5 space-y-2.5 text-xs">
                  <div className="space-y-1 text-[#2B302A] dark:text-[#CBD5C8]">
                    <p>
                      <strong>Bank:</strong> {paymentSettings.bankName}
                    </p>
                    <p>
                      <strong>Account Name:</strong> {paymentSettings.bankAccountName}
                    </p>
                    <p>
                      <strong>Account Number:</strong>{' '}
                      <span className="font-mono font-bold">
                        {paymentSettings.bankAccountNumber || 'Ask Owner or pay via MoMo/Card'}
                      </span>
                      {paymentSettings.bankSwiftCode ? ` · SWIFT: ${paymentSettings.bankSwiftCode}` : ''}
                    </p>
                  </div>
                  <div>
                    <label
                      htmlFor="pay-bank-ref"
                      className="block text-xs font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1"
                    >
                      Transfer Reference Number
                    </label>
                    <input
                      id="pay-bank-ref"
                      type="text"
                      value={bankRef}
                      onChange={(e) => setBankRef(e.target.value)}
                      placeholder="e.g. TXN-928374"
                      className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-sm font-mono text-[#181D17] dark:text-[#EEF3EC]"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || payableUsd <= 0}
                className="w-full min-h-[46px] px-5 rounded-xl bg-[#2E502B] hover:bg-[#1F3A1D] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {submitting
                  ? 'Processing Payment...'
                  : method === 'bank_transfer'
                  ? `Submit Transfer (${formatMoney(payableUsd, currency, currencyRates)})`
                  : `Pay ${formatMoney(payableUsd, currency, currencyRates)} Now`}
              </button>

              {(paymentSettings.liveGateways?.flutterwave || paymentSettings.liveGateways?.stripe) && (
                <div className="pt-2 border-t border-[#EDF1EB] dark:border-[#242D22] space-y-2">
                  <p className="text-[11px] font-semibold text-[#5A6657] dark:text-[#A4B2A0] text-center">
                    Or pay via connected live gateway
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {paymentSettings.liveGateways?.flutterwave && (
                      <button
                        type="button"
                        disabled={Boolean(gatewayLoading) || submitting}
                        onClick={() => handleGatewayLaunch('flutterwave')}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#1B2219] hover:bg-[#F8FAF7] dark:hover:bg-[#222A20] text-xs font-semibold text-[#181D17] dark:text-[#EEF3EC] cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5 text-[#2E502B] dark:text-[#B8D8B0]" />
                        <span>
                          {gatewayLoading === 'flutterwave' ? 'Opening...' : 'Flutterwave Checkout'}
                        </span>
                      </button>
                    )}
                    {paymentSettings.liveGateways?.stripe && (
                      <button
                        type="button"
                        disabled={Boolean(gatewayLoading) || submitting}
                        onClick={() => handleGatewayLaunch('stripe')}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#1B2219] hover:bg-[#F8FAF7] dark:hover:bg-[#222A20] text-xs font-semibold text-[#181D17] dark:text-[#EEF3EC] cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5 text-[#2E502B] dark:text-[#B8D8B0]" />
                        <span>
                          {gatewayLoading === 'stripe' ? 'Opening...' : 'Stripe Checkout'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
