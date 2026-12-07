import {
  CheckCircle2,
  Clock,
  CreditCard,
  DollarSign,
  Eye,
  Phone,
  RotateCcw,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { formatMoney } from '../data/safariData';
import {
  CurrencyCode,
  OwnerPaymentSettings,
  PaymentMethod,
  SitePayment,
  SitePaymentStatus,
} from '../types/safari';

interface OwnerPaymentsModalProps {
  isOpen: boolean;
  payments: SitePayment[];
  paymentSettings: OwnerPaymentSettings;
  currency: CurrencyCode;
  currencyRates: Record<CurrencyCode, number>;
  onSaveSettings: (payload: Partial<OwnerPaymentSettings>) => Promise<void>;
  onUpdatePaymentStatus: (
    paymentId: string,
    status: Extract<SitePaymentStatus, 'completed' | 'refunded' | 'failed'>,
    verificationNote?: string
  ) => Promise<void>;
  onViewReceipt: (payment: SitePayment) => void;
  onClose: () => void;
}

function methodLabel(method: PaymentMethod): string {
  switch (method) {
    case 'mtn_momo':
      return 'MTN MoMo';
    case 'airtel_money':
      return 'Airtel Money';
    case 'card':
      return 'Card';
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

export function OwnerPaymentsModal({
  isOpen,
  payments,
  paymentSettings,
  currency,
  currencyRates,
  onSaveSettings,
  onUpdatePaymentStatus,
  onViewReceipt,
  onClose,
}: OwnerPaymentsModalProps) {
  const [activeTab, setActiveTab] = useState<'ledger' | 'settings'>('ledger');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | SitePaymentStatus>('all');
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Settings form state
  const [mtnMomoName, setMtnMomoName] = useState(paymentSettings.mtnMomoName);
  const [mtnMomoNumber, setMtnMomoNumber] = useState(paymentSettings.mtnMomoNumber);
  const [mtnMerchantCode, setMtnMerchantCode] = useState(paymentSettings.mtnMerchantCode ?? '');
  const [airtelMoneyName, setAirtelMoneyName] = useState(paymentSettings.airtelMoneyName);
  const [airtelMoneyNumber, setAirtelMoneyNumber] = useState(paymentSettings.airtelMoneyNumber);
  const [airtelMerchantCode, setAirtelMerchantCode] = useState(
    paymentSettings.airtelMerchantCode ?? ''
  );
  const [bankName, setBankName] = useState(paymentSettings.bankName);
  const [bankAccountName, setBankAccountName] = useState(paymentSettings.bankAccountName);
  const [bankAccountNumber, setBankAccountNumber] = useState(paymentSettings.bankAccountNumber);
  const [bankSwiftCode, setBankSwiftCode] = useState(paymentSettings.bankSwiftCode ?? '');
  const [depositPct, setDepositPct] = useState(String(paymentSettings.allowDepositPercent || 30));
  const [autoConfirm, setAutoConfirm] = useState(paymentSettings.autoConfirmOnFullPayment === true);
  const [autoTicket, setAutoTicket] = useState(paymentSettings.autoIssueTicketOnFullPayment !== false);
  const [verificationNotes, setVerificationNotes] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    setNotice(null);
    setActiveTab('ledger');
    setStatusFilter(
      payments.some((p) => p.status === 'pending_verification') ? 'pending_verification' : 'all'
    );
    setMtnMomoName(paymentSettings.mtnMomoName);
    setMtnMomoNumber(paymentSettings.mtnMomoNumber);
    setMtnMerchantCode(paymentSettings.mtnMerchantCode ?? '');
    setAirtelMoneyName(paymentSettings.airtelMoneyName);
    setAirtelMoneyNumber(paymentSettings.airtelMoneyNumber);
    setAirtelMerchantCode(paymentSettings.airtelMerchantCode ?? '');
    setBankName(paymentSettings.bankName);
    setBankAccountName(paymentSettings.bankAccountName);
    setBankAccountNumber(paymentSettings.bankAccountNumber);
    setBankSwiftCode(paymentSettings.bankSwiftCode ?? '');
    setDepositPct(String(paymentSettings.allowDepositPercent || 30));
    setAutoConfirm(paymentSettings.autoConfirmOnFullPayment === true);
    setAutoTicket(paymentSettings.autoIssueTicketOnFullPayment !== false);
  }, [isOpen, paymentSettings]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const completedPayments = payments.filter((p) => p.status === 'completed');
  const pendingVerificationCount = payments.filter((p) => p.status === 'pending_verification').length;
  const totalCollectedUsd = completedPayments.reduce((sum, p) => sum + (p.amountUsd || 0), 0);
  const totalCommissionUsd = completedPayments.reduce((sum, p) => sum + (p.commissionUsd || 0), 0);
  const totalOrganizerNetUsd = completedPayments.reduce((sum, p) => sum + (p.organizerNetUsd || 0), 0);

  const filtered = payments.filter((p) => {
    if (statusFilter !== 'all' && p.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.receiptNumber.toLowerCase().includes(q) ||
      p.payerName.toLowerCase().includes(q) ||
      p.payerEmail.toLowerCase().includes(q) ||
      (p.bookingReference ?? '').toLowerCase().includes(q) ||
      (p.packageTitle ?? '').toLowerCase().includes(q) ||
      (p.organizerName ?? '').toLowerCase().includes(q) ||
      p.providerRef.toLowerCase().includes(q)
    );
  });

  const handleStatusChange = async (
    paymentId: string,
    next: Extract<SitePaymentStatus, 'completed' | 'refunded' | 'failed'>
  ) => {
    if (actionLoadingId) return;
    setActionLoadingId(paymentId);
    setNotice(null);
    try {
      const note = verificationNotes[paymentId]?.trim();
      await onUpdatePaymentStatus(paymentId, next, note || undefined);
      setNotice({
        type: 'success',
        text:
          next === 'completed'
            ? 'Payment confirmed and booking/ticket approved.'
            : next === 'failed'
            ? 'Payment declined — traveler can resubmit a valid payment.'
            : next === 'refunded'
            ? 'Payment marked as refunded.'
            : 'Payment status updated.',
      });
    } catch (err) {
      setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Action failed.' });
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleSettingsSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (savingSettings) return;
    setSavingSettings(true);
    setNotice(null);
    try {
      await onSaveSettings({
        mtnMomoName: mtnMomoName.trim(),
        mtnMomoNumber: mtnMomoNumber.trim(),
        mtnMerchantCode: mtnMerchantCode.trim(),
        airtelMoneyName: airtelMoneyName.trim(),
        airtelMoneyNumber: airtelMoneyNumber.trim(),
        airtelMerchantCode: airtelMerchantCode.trim(),
        bankName: bankName.trim(),
        bankAccountName: bankAccountName.trim(),
        bankAccountNumber: bankAccountNumber.trim(),
        bankSwiftCode: bankSwiftCode.trim(),
        allowDepositPercent: Math.min(100, Math.max(10, Number(depositPct) || 30)),
        confirmBeforeApproving: !autoConfirm,
        autoConfirmOnFullPayment: autoConfirm,
        autoIssueTicketOnFullPayment: autoTicket,
      });
      setNotice({ type: 'success', text: 'Owner payment receiving accounts & rules saved.' });
    } catch (err) {
      setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Could not save settings.' });
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="owner-payments-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#141A13]/65 backdrop-blur-xs overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col bg-white dark:bg-[#151B14] border border-[#DCE3D9] dark:border-[#2E382B] rounded-2xl shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="shrink-0 px-4 sm:px-6 py-4 border-b border-[#EDF1EB] dark:border-[#242D22] bg-[#F8FAF7] dark:bg-[#1B2219] flex items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2E502B] dark:text-[#B8D8B0]">
              <Wallet className="w-4 h-4" />
              <span>Owner Payment Desk</span>
            </span>
            <h2 id="owner-payments-title" className="mt-1 font-display text-lg sm:text-2xl font-bold text-[#181D17] dark:text-[#EEF3EC]">
              Site Payments &amp; Receiving Accounts
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close payments desk"
            className="p-2 rounded-xl text-[#5A6657] dark:text-[#A4B2A0] hover:text-[#181D17] dark:hover:text-white hover:bg-[#EDF1EB] dark:hover:bg-[#242E22] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Summary KPI Strip & Tabs */}
        <div className="shrink-0 px-4 sm:px-6 py-3.5 border-b border-[#EDF1EB] dark:border-[#242D22] bg-white dark:bg-[#151B14] space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] p-2.5">
              <span className="text-[10px] font-semibold uppercase text-[#5A6657] dark:text-[#A4B2A0] block">
                Total Collected
              </span>
              <strong className="font-mono text-sm text-[#181D17] dark:text-[#EEF3EC] tabular-nums">
                {formatMoney(totalCollectedUsd, currency, currencyRates)}
              </strong>
            </div>
            <div className="rounded-xl border border-[#B8D8B0] dark:border-[#394B35] bg-[#EDF6EB] dark:bg-[#1E2E1B] p-2.5">
              <span className="text-[10px] font-semibold uppercase text-[#14532D] dark:text-[#B8D8B0] block">
                SIK Share / Commission
              </span>
              <strong className="font-mono text-sm text-[#14532D] dark:text-[#CBE6C6] tabular-nums">
                {formatMoney(totalCommissionUsd, currency, currencyRates)}
              </strong>
            </div>
            <div className="rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] p-2.5">
              <span className="text-[10px] font-semibold uppercase text-[#5A6657] dark:text-[#A4B2A0] block">
                Organiser Net Pool
              </span>
              <strong className="font-mono text-sm text-[#181D17] dark:text-[#EEF3EC] tabular-nums">
                {formatMoney(totalOrganizerNetUsd, currency, currencyRates)}
              </strong>
            </div>
            <div className="rounded-xl border border-[#FDE68A] dark:border-amber-700/60 bg-[#FFFBEB] dark:bg-amber-950/30 p-2.5">
              <span className="text-[10px] font-semibold uppercase text-[#92400E] dark:text-amber-300 block">
                Pending Check
              </span>
              <strong className="font-mono text-sm text-[#92400E] dark:text-amber-200 tabular-nums">
                {pendingVerificationCount}
              </strong>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('ledger')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                activeTab === 'ledger'
                  ? 'bg-[#2B302A] dark:bg-[#4A7043] text-white'
                  : 'bg-[#F8FAF7] dark:bg-[#1B2219] border border-[#DCE3D9] dark:border-[#2E382B] text-[#3B4539] dark:text-[#CBD5C8]'
              }`}
            >
              <DollarSign className="w-3.5 h-3.5" />
              <span>Transactions ({payments.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                activeTab === 'settings'
                  ? 'bg-[#2B302A] dark:bg-[#4A7043] text-white'
                  : 'bg-[#F8FAF7] dark:bg-[#1B2219] border border-[#DCE3D9] dark:border-[#2E382B] text-[#3B4539] dark:text-[#CBD5C8]'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Receiving Accounts &amp; Gateways</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-4">
          {notice && (
            <div
              role="status"
              className={`rounded-xl px-4 py-2.5 text-xs font-semibold ${
                notice.type === 'success'
                  ? 'bg-[#EDF6EB] dark:bg-[#1E2E1B] border border-[#B8D8B0] dark:border-[#394B35] text-[#14532D] dark:text-[#CBE6C6]'
                  : 'bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B]'
              }`}
            >
              {notice.text}
            </div>
          )}

          {activeTab === 'ledger' ? (
            <div className="space-y-3">
              {pendingVerificationCount > 0 && statusFilter !== 'pending_verification' && (
                <div className="rounded-xl border border-[#FCD34D] dark:border-amber-700/60 bg-[#FFFBEB] dark:bg-amber-950/30 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#92400E] dark:text-amber-300 inline-flex items-center gap-1.5">
                    <Clock className="w-4 h-4 shrink-0" />
                    <span>
                      {pendingVerificationCount}{' '}
                      {pendingVerificationCount === 1 ? 'payment is' : 'payments are'} waiting for
                      your confirmation before approving.
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setStatusFilter('pending_verification')}
                    className="px-3 py-1.5 rounded-lg bg-[#92400E] text-white text-[11px] font-semibold cursor-pointer"
                  >
                    Review Pending ({pendingVerificationCount})
                  </button>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#6B7768] dark:text-[#9AA696] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search receipt #, phone, transaction ref, payer, organiser..."
                    className="w-full min-h-[38px] pl-9 pr-3 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] text-xs text-[#181D17] dark:text-[#EEF3EC]"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'pending_verification', label: `Pending (${pendingVerificationCount})` },
                      { id: 'all', label: `All (${payments.length})` },
                      { id: 'completed', label: `Confirmed (${completedPayments.length})` },
                      { id: 'failed', label: 'Declined' },
                      { id: 'refunded', label: 'Refunded' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setStatusFilter(tab.id)}
                      className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                        statusFilter === tab.id
                          ? tab.id === 'pending_verification' && pendingVerificationCount > 0
                            ? 'bg-[#92400E] border-[#92400E] text-white'
                            : 'bg-[#2B302A] dark:bg-[#4A7043] border-[#2B302A] dark:border-[#4A7043] text-white'
                          : 'bg-white dark:bg-[#1B2219] border-[#DCE3D9] dark:border-[#2E382B] text-[#3B4539] dark:text-[#CBD5C8] hover:bg-[#F8FAF7] dark:hover:bg-[#222A20]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {filtered.length === 0 ? (
                <div className="py-10 px-4 text-center rounded-2xl border border-dashed border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219]">
                  <CreditCard className="w-6 h-6 text-[#5A6657] dark:text-[#A4B2A0] mx-auto mb-2" />
                  <p className="text-sm font-semibold text-[#181D17] dark:text-[#EEF3EC]">
                    {statusFilter === 'pending_verification'
                      ? 'No payments awaiting your confirmation.'
                      : 'No payments recorded yet.'}
                  </p>
                  <p className="text-xs text-[#5A6657] dark:text-[#A4B2A0] mt-1">
                    When travelers or organisers pay on the site, every transaction appears here for
                    you to track and confirm before approving.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#EDF1EB] dark:divide-[#242D22] border border-[#DCE3D9] dark:border-[#2E382B] rounded-2xl overflow-hidden">
                  {filtered.map((p) => (
                    <div
                      key={p.id}
                      className={`p-3.5 sm:p-4 space-y-2.5 ${
                        p.status === 'pending_verification'
                          ? 'bg-[#FFFDF5] dark:bg-amber-950/20'
                          : 'bg-white dark:bg-[#151B14]'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-mono font-bold text-[#181D17] dark:text-[#EEF3EC]">
                              {p.receiptNumber}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[#EDF1EB] dark:bg-[#1E261C] text-[#1F3A1D] dark:text-[#CBE6C6] text-[10px] font-semibold">
                              {methodLabel(p.method)}
                              {p.cardLast4 ? ` ••${p.cardLast4}` : ''}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                p.status === 'completed'
                                  ? 'bg-[#EDF6EB] dark:bg-[#1E2E1B] text-[#14532D] dark:text-[#CBE6C6]'
                                  : p.status === 'pending_verification'
                                  ? 'bg-[#FEF3C7] text-[#92400E]'
                                  : 'bg-[#FEE2E2] text-[#991B1B]'
                              }`}
                            >
                              {p.status === 'completed'
                                ? 'Confirmed & Approved'
                                : p.status === 'pending_verification'
                                ? 'Awaiting Owner Confirm'
                                : p.status === 'failed'
                                ? 'Declined'
                                : 'Refunded'}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                            <span className="font-semibold text-[#181D17] dark:text-[#EEF3EC]">
                              {p.payerName} ({p.payerEmail})
                            </span>
                            {p.payerPhone && (
                              <a
                                href={`tel:${p.payerPhone}`}
                                className="inline-flex items-center gap-1 font-mono font-semibold text-[#2E502B] dark:text-[#B8D8B0]"
                              >
                                <Phone className="w-3 h-3" />
                                <span>{p.payerPhone}</span>
                              </a>
                            )}
                          </div>

                          <p className="text-[11px] text-[#4C5849] dark:text-[#CBD5C8] tabular-nums">
                            <strong>Ref:</strong>{' '}
                            <span className="font-mono font-semibold text-[#181D17] dark:text-[#EEF3EC]">
                              {p.providerRef}
                            </span>{' '}
                            · {p.packageTitle || p.note}
                            {p.bookingReference ? ` · Booking ${p.bookingReference}` : ''}
                            {p.organizerName ? ` · Organiser: ${p.organizerName}` : ''} ·{' '}
                            {p.createdAt.slice(0, 16).replace('T', ' ')}
                          </p>

                          {p.verifiedAt && (
                            <p className="text-[10px] text-[#5A6657] dark:text-[#A4B2A0]">
                              {p.status === 'completed' ? 'Confirmed' : 'Reviewed'} on{' '}
                              {p.verifiedAt.slice(0, 16).replace('T', ' ')}
                              {p.verifiedByEmail ? ` by ${p.verifiedByEmail}` : ''}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <div className="text-right mr-1">
                            <span className="block font-mono text-sm font-bold text-[#181D17] dark:text-[#EEF3EC] tabular-nums">
                              {formatMoney(p.amountUsd, currency, currencyRates)}
                            </span>
                            {p.commissionUsd > 0 && (
                              <span className="block text-[10px] font-semibold text-[#14532D] dark:text-[#B8D8B0]">
                                SIK: {formatMoney(p.commissionUsd, currency, currencyRates)}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => onViewReceipt(p)}
                            className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] text-xs font-semibold text-[#181D17] dark:text-[#EEF3EC] hover:bg-[#F8FAF7] dark:hover:bg-[#1E261C] cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Receipt</span>
                          </button>
                          {p.status === 'pending_verification' && (
                            <>
                              <button
                                type="button"
                                disabled={actionLoadingId === p.id}
                                onClick={() => handleStatusChange(p.id, 'completed')}
                                className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-xs font-semibold cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>
                                  {actionLoadingId === p.id ? 'Confirming...' : 'Confirm & Approve'}
                                </span>
                              </button>
                              <button
                                type="button"
                                disabled={actionLoadingId === p.id}
                                onClick={() => handleStatusChange(p.id, 'failed')}
                                className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-xs font-semibold text-[#991B1B] cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Decline</span>
                              </button>
                            </>
                          )}
                          {p.status === 'completed' && (
                            <button
                              type="button"
                              disabled={actionLoadingId === p.id}
                              onClick={() => handleStatusChange(p.id, 'refunded')}
                              className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-xs font-semibold text-[#991B1B] cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Refund</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {p.status === 'pending_verification' && (
                        <div className="pt-1 flex items-center gap-2">
                          <input
                            type="text"
                            value={verificationNotes[p.id] ?? ''}
                            onChange={(e) =>
                              setVerificationNotes((prev) => ({
                                ...prev,
                                [p.id]: e.target.value,
                              }))
                            }
                            placeholder="Optional verification note (e.g. MoMo SMS confirmed, ref matched)..."
                            className="w-full min-h-[32px] px-3 rounded-lg border border-[#E5DEC9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-[11px] text-[#181D17] dark:text-[#EEF3EC]"
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleSettingsSubmit} className="space-y-4">
              <div className="rounded-xl border border-[#C7D8C2] dark:border-[#394B35] bg-[#EDF6EB] dark:bg-[#1E2E1B] p-3.5 text-xs text-[#14532D] dark:text-[#CBE6C6] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>
                    Live Gateway Status:{' '}
                    <strong>
                      Flutterwave ({paymentSettings.liveGateways?.flutterwave ? 'Connected' : 'Ready for Secret Key'})
                    </strong>{' '}
                    ·{' '}
                    <strong>
                      Stripe ({paymentSettings.liveGateways?.stripe ? 'Connected' : 'Ready for Secret Key'})
                    </strong>
                  </span>
                </div>
                <span className="text-[11px]">Add FLW_SECRET_KEY or STRIPE_SECRET_KEY in Secrets anytime</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] p-3.5 space-y-2.5">
                  <h3 className="text-xs font-bold text-[#181D17] dark:text-[#EEF3EC]">MTN Mobile Money Receiver</h3>
                  <input
                    type="text"
                    value={mtnMomoName}
                    onChange={(e) => setMtnMomoName(e.target.value)}
                    placeholder="Account Name"
                    className="w-full min-h-[36px] px-3 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs text-[#181D17] dark:text-[#EEF3EC]"
                  />
                  <input
                    type="text"
                    value={mtnMomoNumber}
                    onChange={(e) => setMtnMomoNumber(e.target.value)}
                    placeholder="MoMo Number (e.g. 0730126123)"
                    className="w-full min-h-[36px] px-3 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs font-mono text-[#181D17] dark:text-[#EEF3EC]"
                  />
                  <input
                    type="text"
                    value={mtnMerchantCode}
                    onChange={(e) => setMtnMerchantCode(e.target.value)}
                    placeholder="Merchant Code (optional)"
                    className="w-full min-h-[36px] px-3 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs font-mono text-[#181D17] dark:text-[#EEF3EC]"
                  />
                </div>

                <div className="rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] p-3.5 space-y-2.5">
                  <h3 className="text-xs font-bold text-[#181D17] dark:text-[#EEF3EC]">Airtel Money Receiver</h3>
                  <input
                    type="text"
                    value={airtelMoneyName}
                    onChange={(e) => setAirtelMoneyName(e.target.value)}
                    placeholder="Account Name"
                    className="w-full min-h-[36px] px-3 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs text-[#181D17] dark:text-[#EEF3EC]"
                  />
                  <input
                    type="text"
                    value={airtelMoneyNumber}
                    onChange={(e) => setAirtelMoneyNumber(e.target.value)}
                    placeholder="Airtel Money Number"
                    className="w-full min-h-[36px] px-3 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs font-mono text-[#181D17] dark:text-[#EEF3EC]"
                  />
                  <input
                    type="text"
                    value={airtelMerchantCode}
                    onChange={(e) => setAirtelMerchantCode(e.target.value)}
                    placeholder="Merchant Code (optional)"
                    className="w-full min-h-[36px] px-3 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs font-mono text-[#181D17] dark:text-[#EEF3EC]"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] p-3.5 space-y-2.5">
                <h3 className="text-xs font-bold text-[#181D17] dark:text-[#EEF3EC]">Bank Settlement Details</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder="Bank Name"
                    className="min-h-[36px] px-3 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs text-[#181D17] dark:text-[#EEF3EC]"
                  />
                  <input
                    type="text"
                    value={bankAccountName}
                    onChange={(e) => setBankAccountName(e.target.value)}
                    placeholder="Account Name"
                    className="min-h-[36px] px-3 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs text-[#181D17] dark:text-[#EEF3EC]"
                  />
                  <input
                    type="text"
                    value={bankAccountNumber}
                    onChange={(e) => setBankAccountNumber(e.target.value)}
                    placeholder="Account Number"
                    className="min-h-[36px] px-3 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs font-mono text-[#181D17] dark:text-[#EEF3EC]"
                  />
                  <input
                    type="text"
                    value={bankSwiftCode}
                    onChange={(e) => setBankSwiftCode(e.target.value)}
                    placeholder="SWIFT Code"
                    className="min-h-[36px] px-3 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs font-mono uppercase text-[#181D17] dark:text-[#EEF3EC]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] p-3.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1">
                    Deposit Option (%)
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={100}
                    value={depositPct}
                    onChange={(e) => setDepositPct(e.target.value)}
                    className="w-full min-h-[36px] px-3 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs font-mono text-[#181D17] dark:text-[#EEF3EC]"
                  />
                </div>
                <label className="inline-flex items-start gap-2 text-xs font-medium text-[#181D17] dark:text-[#EEF3EC] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!autoConfirm}
                    onChange={(e) => setAutoConfirm(!e.target.checked)}
                    className="w-4 h-4 mt-0.5 accent-[#2E502B]"
                  />
                  <span>
                    <strong>Confirm before approving</strong> (Hold payments for Owner check first)
                  </span>
                </label>
                <label className="inline-flex items-start gap-2 text-xs font-medium text-[#181D17] dark:text-[#EEF3EC] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoTicket}
                    onChange={(e) => setAutoTicket(e.target.checked)}
                    className="w-4 h-4 mt-0.5 accent-[#2E502B]"
                  />
                  <span>Auto-issue QR ticket once approved</span>
                </label>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="inline-flex items-center gap-2 min-h-[42px] px-5 rounded-xl bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>{savingSettings ? 'Saving...' : 'Save Payment Settings'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
