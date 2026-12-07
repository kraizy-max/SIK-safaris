import {
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  DollarSign,
  Edit3,
  Mail,
  MessageCircle,
  PauseCircle,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  TrendingUp,
  UserCheck,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { OWNER_EMAIL, OWNER_EMAILS, formatMoney, formatWhatsAppHref } from '../data/safariData';
import type {
  BusinessPartner,
  CoOwnerProfile,
  CurrencyCode,
  PartnerCategory,
  PartnerStatus,
  PartnerTransactionKind,
} from '../types/safari';

interface OwnerPartnersDashboardProps {
  coOwners: CoOwnerProfile[];
  partners: BusinessPartner[];
  currency: CurrencyCode;
  currencyRates: Record<CurrencyCode, number>;
  currentOwnerEmail: string;
  onSavePartner: (payload: {
    id?: string;
    businessName: string;
    category: PartnerCategory;
    contactPerson: string;
    email?: string;
    phone: string;
    whatsapp?: string;
    country: string;
    location: string;
    status: PartnerStatus;
    commissionRatePct: number;
    referralsCount?: number;
    totalRevenueUsd?: number;
    paidOutUsd?: number;
    onboardedDate: string;
    nextFollowUpDate?: string;
    managedByEmail?: string;
    notes?: string;
  }) => Promise<BusinessPartner>;
  onDeletePartner: (id: string) => Promise<void>;
  onRecordTransaction: (
    partnerId: string,
    payload: {
      kind: PartnerTransactionKind;
      description: string;
      amountUsd: number;
      date?: string;
    }
  ) => Promise<BusinessPartner>;
  onDeleteTransaction: (partnerId: string, txId: string) => Promise<BusinessPartner>;
  onAddCoOwner?: (payload: {
    email: string;
    name?: string;
    phone?: string;
    whatsapp?: string;
    password?: string;
  }) => Promise<void>;
  onUpdateCoOwner?: (
    email: string,
    payload: {
      name: string;
      phone: string;
      whatsapp?: string;
      password?: string;
    }
  ) => Promise<void>;
  onRemoveCoOwner?: (email: string) => Promise<void>;
}

const PARTNER_CATEGORIES: PartnerCategory[] = [
  'Lodge & Camp',
  'Transport & 4x4',
  'Boat & Island',
  'Guide & Activity',
  'Tour Reseller',
  'Supplier & Gear',
  'Other',
];

const PARTNER_STATUSES: PartnerStatus[] = ['Active', 'Onboarding', 'Paused', 'Archived'];
const COUNTRIES = ['Uganda', 'Tanzania', 'Kenya', 'Rwanda', 'East Africa Regional'];

function computePartnerShareUsd(partner: BusinessPartner): number {
  return Math.round(((partner.totalRevenueUsd || 0) * ((partner.commissionRatePct || 0) / 100)) * 100) / 100;
}

function computePartnerBalanceDueUsd(partner: BusinessPartner): number {
  return Math.max(0, Math.round((computePartnerShareUsd(partner) - (partner.paidOutUsd || 0)) * 100) / 100);
}

function formatDateLabel(dateStr?: string): string {
  if (!dateStr) return '—';
  try {
    const parsed = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`);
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

function renderStatusLabel(status: PartnerStatus) {
  if (status === 'Active') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#166534] whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Active</span>
      </span>
    );
  }
  if (status === 'Onboarding') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#92400E] whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Onboarding</span>
      </span>
    );
  }
  if (status === 'Paused') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4C5849] whitespace-nowrap">
        <PauseCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Paused</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6B7768] whitespace-nowrap">
      <span>Archived</span>
    </span>
  );
}

export function OwnerPartnersDashboard({
  coOwners,
  partners,
  currency,
  currencyRates,
  currentOwnerEmail,
  onSavePartner,
  onDeletePartner,
  onRecordTransaction,
  onDeleteTransaction,
  onAddCoOwner,
  onUpdateCoOwner,
  onRemoveCoOwner,
}: OwnerPartnersDashboardProps) {
  const [activeTab, setActiveTab] = useState<'partners' | 'co-owners'>('partners');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | PartnerStatus>('All');
  const [categoryFilter, setCategoryFilter] = useState<'All' | PartnerCategory>('All');
  const [confirmDeletePartnerId, setConfirmDeletePartnerId] = useState<string | null>(null);
  const [coOwnerFormOpen, setCoOwnerFormOpen] = useState(false);
  const [coEmail, setCoEmail] = useState('');
  const [coName, setCoName] = useState('');
  const [coPhone, setCoPhone] = useState('');
  const [coWhatsapp, setCoWhatsapp] = useState('');
  const [coPassword, setCoPassword] = useState('');
  const [coSubmitting, setCoSubmitting] = useState(false);
  const [coFeedback, setCoFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [removingCoEmail, setRemovingCoEmail] = useState<string | null>(null);
  const [editingCoEmail, setEditingCoEmail] = useState<string | null>(null);
  const [editCoName, setEditCoName] = useState('');
  const [editCoPhone, setEditCoPhone] = useState('');
  const [editCoWhatsapp, setEditCoWhatsapp] = useState('');
  const [editCoPassword, setEditCoPassword] = useState('');
  const [savingCoEmail, setSavingCoEmail] = useState<string | null>(null);

  // Add / Edit Partner modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingPartnerId, setEditingPartnerId] = useState<string | undefined>(undefined);
  const [businessName, setBusinessName] = useState('');
  const [category, setCategory] = useState<PartnerCategory>('Lodge & Camp');
  const [contactPerson, setContactPerson] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [country, setCountry] = useState('Uganda');
  const [location, setLocation] = useState('');
  const [status, setStatus] = useState<PartnerStatus>('Onboarding');
  const [commissionRatePct, setCommissionRatePct] = useState('15');
  const [referralsCount, setReferralsCount] = useState('0');
  const [totalRevenueUsd, setTotalRevenueUsd] = useState('0');
  const [paidOutUsd, setPaidOutUsd] = useState('0');
  const [onboardedDate, setOnboardedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [nextFollowUpDate, setNextFollowUpDate] = useState('');
  const [managedByEmail, setManagedByEmail] = useState(currentOwnerEmail);
  const [notes, setNotes] = useState('');
  const [editorError, setEditorError] = useState('');
  const [editorSubmitting, setEditorSubmitting] = useState(false);

  // Partner business ledger drawer/modal
  const [ledgerPartnerId, setLedgerPartnerId] = useState<string | null>(null);
  const [txKind, setTxKind] = useState<PartnerTransactionKind>('booking_revenue');
  const [txDescription, setTxDescription] = useState('');
  const [txAmountUsd, setTxAmountUsd] = useState('');
  const [txDate, setTxDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [txError, setTxError] = useState('');
  const [txSubmitting, setTxSubmitting] = useState(false);

  useEffect(() => {
    if (!editorOpen && !ledgerPartnerId) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editorOpen && !editorSubmitting) setEditorOpen(false);
        else if (ledgerPartnerId && !txSubmitting) setLedgerPartnerId(null);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [editorOpen, editorSubmitting, ledgerPartnerId, txSubmitting]);

  const ownerNameByEmail = useMemo(() => {
    const map = new Map<string, string>();
    for (const co of coOwners) {
      map.set(co.email.toLowerCase(), co.name || co.email);
    }
    return map;
  }, [coOwners]);

  const filteredPartners = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return partners.filter((partner) => {
      if (statusFilter !== 'All' && partner.status !== statusFilter) return false;
      if (categoryFilter !== 'All' && partner.category !== categoryFilter) return false;
      if (!q) return true;
      const managerName = partner.managedByEmail
        ? ownerNameByEmail.get(partner.managedByEmail.toLowerCase()) ?? partner.managedByEmail
        : '';
      return (
        partner.businessName.toLowerCase().includes(q) ||
        partner.contactPerson.toLowerCase().includes(q) ||
        partner.location.toLowerCase().includes(q) ||
        partner.country.toLowerCase().includes(q) ||
        partner.category.toLowerCase().includes(q) ||
        (partner.email?.toLowerCase().includes(q) ?? false) ||
        managerName.toLowerCase().includes(q)
      );
    });
  }, [partners, statusFilter, categoryFilter, searchQuery, ownerNameByEmail]);

  const metrics = useMemo(() => {
    const activeOwners = coOwners.filter((o) => o.hasPasswordSet).length;
    const pendingOwners = coOwners.length - activeOwners;
    const activePartners = partners.filter((p) => p.status === 'Active').length;
    const onboardingPartners = partners.filter((p) => p.status === 'Onboarding').length;
    const totalVolumeUsd = partners.reduce((sum, p) => sum + (p.totalRevenueUsd || 0), 0);
    const totalDeals = partners.reduce((sum, p) => sum + (p.referralsCount || 0), 0);
    const totalPaidOutUsd = partners.reduce((sum, p) => sum + (p.paidOutUsd || 0), 0);
    const totalBalanceDueUsd = partners.reduce(
      (sum, p) => sum + computePartnerBalanceDueUsd(p),
      0
    );
    return {
      activeOwners,
      pendingOwners,
      activePartners,
      onboardingPartners,
      totalVolumeUsd,
      totalDeals,
      totalPaidOutUsd,
      totalBalanceDueUsd,
    };
  }, [coOwners, partners]);

  const activeLedgerPartner = useMemo(
    () => (ledgerPartnerId ? partners.find((p) => p.id === ledgerPartnerId) ?? null : null),
    [partners, ledgerPartnerId]
  );

  const openCreatePartner = () => {
    setEditingPartnerId(undefined);
    setBusinessName('');
    setCategory('Lodge & Camp');
    setContactPerson('');
    setEmail('');
    setPhone('');
    setWhatsapp('');
    setCountry('Uganda');
    setLocation('');
    setStatus('Onboarding');
    setCommissionRatePct('15');
    setReferralsCount('0');
    setTotalRevenueUsd('0');
    setPaidOutUsd('0');
    setOnboardedDate(new Date().toISOString().slice(0, 10));
    setNextFollowUpDate('');
    setManagedByEmail(currentOwnerEmail);
    setNotes('');
    setEditorError('');
    setEditorOpen(true);
  };

  const openEditPartner = (partner: BusinessPartner) => {
    setEditingPartnerId(partner.id);
    setBusinessName(partner.businessName);
    setCategory(partner.category);
    setContactPerson(partner.contactPerson);
    setEmail(partner.email ?? '');
    setPhone(partner.phone);
    setWhatsapp(partner.whatsapp ?? '');
    setCountry(partner.country);
    setLocation(partner.location);
    setStatus(partner.status);
    setCommissionRatePct(String(partner.commissionRatePct));
    setReferralsCount(String(partner.referralsCount));
    setTotalRevenueUsd(String(partner.totalRevenueUsd));
    setPaidOutUsd(String(partner.paidOutUsd));
    setOnboardedDate(partner.onboardedDate || new Date().toISOString().slice(0, 10));
    setNextFollowUpDate(partner.nextFollowUpDate ?? '');
    setManagedByEmail(partner.managedByEmail || currentOwnerEmail);
    setNotes(partner.notes ?? '');
    setEditorError('');
    setEditorOpen(true);
  };

  const openLedgerModal = (partner: BusinessPartner) => {
    setLedgerPartnerId(partner.id);
    setTxKind('booking_revenue');
    setTxDescription('');
    setTxAmountUsd('');
    setTxDate(new Date().toISOString().slice(0, 10));
    setTxError('');
  };

  const handleSavePartnerSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (editorSubmitting) return;

    if (!businessName.trim()) {
      setEditorError('Please enter the partner business name.');
      return;
    }
    if (!contactPerson.trim()) {
      setEditorError('Please enter the primary contact person.');
      return;
    }
    if (phone.replace(/\D/g, '').length < 7) {
      setEditorError('Please enter a valid contact phone number.');
      return;
    }

    setEditorSubmitting(true);
    setEditorError('');
    try {
      await onSavePartner({
        id: editingPartnerId,
        businessName: businessName.trim(),
        category,
        contactPerson: contactPerson.trim(),
        email: email.trim() || undefined,
        phone: phone.trim(),
        whatsapp: whatsapp.trim() || undefined,
        country: country.trim() || 'Uganda',
        location: location.trim() || country.trim() || 'East Africa',
        status,
        commissionRatePct: Math.max(0, Math.min(100, Number(commissionRatePct) || 0)),
        referralsCount: Math.max(0, Math.round(Number(referralsCount) || 0)),
        totalRevenueUsd: Math.max(0, Number(totalRevenueUsd) || 0),
        paidOutUsd: Math.max(0, Number(paidOutUsd) || 0),
        onboardedDate,
        nextFollowUpDate: nextFollowUpDate.trim() || undefined,
        managedByEmail,
        notes: notes.trim() || undefined,
      });
      setEditorOpen(false);
    } catch (err) {
      setEditorError(err instanceof Error ? err.message : 'Could not save partner.');
    } finally {
      setEditorSubmitting(false);
    }
  };

  const handleRecordTxSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeLedgerPartner || txSubmitting) return;
    const amt = Number(txAmountUsd);
    if (!txDescription.trim()) {
      setTxError('Please add a brief description for this business entry.');
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      setTxError('Please enter a valid USD amount greater than 0.');
      return;
    }

    setTxSubmitting(true);
    setTxError('');
    try {
      await onRecordTransaction(activeLedgerPartner.id, {
        kind: txKind,
        description: txDescription.trim(),
        amountUsd: amt,
        date: txDate,
      });
      setTxDescription('');
      setTxAmountUsd('');
    } catch (err) {
      setTxError(err instanceof Error ? err.message : 'Could not record entry.');
    } finally {
      setTxSubmitting(false);
    }
  };

  return (
    <section
      id="owner-partners-dashboard"
      aria-label="Co-owners and business partners dashboard"
      className="max-w-[1440px] mx-auto px-3.5 sm:px-6 lg:px-10 pt-8 sm:pt-10"
    >
      <div className="bg-white dark:bg-[#151B14] border border-[#DCE3D9] dark:border-[#2E382B] rounded-2xl p-4 sm:p-7 space-y-6">
        {/* Top Bar: Title + Segmented Switch + Primary CTA */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-[#EDF1EB] dark:border-[#242D22]">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#181D17] dark:text-[#EEF3EC] tracking-tight">
              Co-Owners &amp; Business Partners Dashboard
            </h2>
            <p className="mt-1 text-sm text-[#5A6657] dark:text-[#A4B2A0]">
              Track authorized SIK Safaris co-owners and monitor external business partners, deals, revenue share, and settlements.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div
              role="tablist"
              aria-label="Switch dashboard view"
              className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#EDF1EB] dark:bg-[#1B2219] border border-[#D4DDD0] dark:border-[#2E382B] rounded-xl max-w-full"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'partners'}
                onClick={() => setActiveTab('partners')}
                className={`inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums cursor-pointer ${
                  activeTab === 'partners'
                    ? 'bg-[#2B302A] dark:bg-[#4A7043] text-white shadow-xs'
                    : 'text-[#3B4539] dark:text-[#C8D3C4] hover:text-[#181D17] dark:hover:text-white'
                }`}
              >
                <Briefcase className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Business Partners ({partners.length})</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'co-owners'}
                onClick={() => setActiveTab('co-owners')}
                className={`inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums cursor-pointer ${
                  activeTab === 'co-owners'
                    ? 'bg-[#2B302A] dark:bg-[#4A7043] text-white shadow-xs'
                    : 'text-[#3B4539] dark:text-[#C8D3C4] hover:text-[#181D17] dark:hover:text-white'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Co-Owners ({coOwners.length})</span>
              </button>
            </div>

            <button
              type="button"
              onClick={openCreatePartner}
              className="safari-btn-hover inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add Partner</span>
            </button>
          </div>
        </div>

        {/* 4-Column KPI Summary Row (single-level divided strip, tabular numerals) */}
        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[#DCE3D9] dark:border-[#2E382B] rounded-xl bg-[#F8FAF7] dark:bg-[#1B2219] divide-y sm:divide-y-0 sm:divide-x divide-[#DCE3D9] dark:divide-[#2E382B]">
          <div className="p-3.5 sm:p-4">
            <dt className="text-xs font-medium text-[#5A6657] dark:text-[#A4B2A0]">Co-Owner Team</dt>
            <dd className="mt-1 font-display text-2xl font-bold text-[#181D17] dark:text-[#EEF3EC] tabular-nums">
              {coOwners.length} Authorized
            </dd>
            <p className="mt-0.5 text-xs text-[#4C5849] dark:text-[#CBD5C8] tabular-nums">
              {metrics.activeOwners} active · {metrics.pendingOwners} pending setup
            </p>
          </div>

          <div className="p-3.5 sm:p-4">
            <dt className="text-xs font-medium text-[#5A6657] dark:text-[#A4B2A0]">Onboarded Partners</dt>
            <dd className="mt-1 font-display text-2xl font-bold text-[#181D17] dark:text-[#EEF3EC] tabular-nums">
              {partners.length} {partners.length === 1 ? 'Business' : 'Businesses'}
            </dd>
            <p className="mt-0.5 text-xs text-[#4C5849] dark:text-[#CBD5C8] tabular-nums">
              {metrics.activePartners} active · {metrics.onboardingPartners} onboarding
            </p>
          </div>

          <div className="p-3.5 sm:p-4">
            <dt className="text-xs font-medium text-[#5A6657] dark:text-[#A4B2A0]">Tracked Partner Business</dt>
            <dd className="mt-1 font-mono text-xl sm:text-2xl font-bold text-[#181D17] dark:text-[#EEF3EC] tabular-nums">
              {formatMoney(metrics.totalVolumeUsd, currency, currencyRates)}
            </dd>
            <p className="mt-0.5 text-xs text-[#4C5849] dark:text-[#CBD5C8] tabular-nums">
              {metrics.totalDeals} tracked bookings &amp; deals
            </p>
          </div>

          <div className="p-3.5 sm:p-4">
            <dt className="text-xs font-medium text-[#5A6657] dark:text-[#A4B2A0]">Share Balance Due</dt>
            <dd className="mt-1 font-mono text-xl sm:text-2xl font-bold text-[#2E502B] dark:text-[#B8D8B0] tabular-nums">
              {formatMoney(metrics.totalBalanceDueUsd, currency, currencyRates)}
            </dd>
            <p className="mt-0.5 text-xs text-[#4C5849] dark:text-[#CBD5C8] tabular-nums">
              {formatMoney(metrics.totalPaidOutUsd, currency, currencyRates)} settled to date
            </p>
          </div>
        </dl>

        {/* Tab 1: Business Partners Tracker */}
        {activeTab === 'partners' ? (
          <div className="space-y-4">
            {/* Search & Filters */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="relative flex-1 min-w-0">
                <Search
                  className="w-4 h-4 text-[#6B7768] dark:text-[#9AA696] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search partners by business name, contact person, location, or co-owner..."
                  aria-label="Search business partners"
                  className="w-full min-h-[42px] pl-10 pr-4 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] text-sm text-[#181D17] dark:text-[#EEF3EC] focus:bg-white dark:focus:bg-[#222A20]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#EDF1EB] dark:bg-[#1B2219] rounded-xl">
                  {(['All', 'Active', 'Onboarding', 'Paused'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        statusFilter === st
                          ? 'bg-white dark:bg-[#4A7043] text-[#181D17] dark:text-white shadow-xs'
                          : 'text-[#525E4F] dark:text-[#C8D3C4] hover:text-[#181D17] dark:hover:text-white'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>

                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value as 'All' | PartnerCategory)}
                  aria-label="Filter partners by category"
                  className="min-h-[42px] px-3 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] hover:bg-white dark:hover:bg-[#222A20] text-xs font-semibold text-[#181D17] dark:text-[#EEF3EC] cursor-pointer"
                >
                  <option value="All">All Categories</option>
                  {PARTNER_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Populated vs Empty States */}
            {partners.length === 0 ? (
              <div className="py-12 px-6 text-center rounded-2xl border border-dashed border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219]">
                <Building2 className="w-8 h-8 text-[#4A6B47] dark:text-[#B8D8B0] mx-auto mb-3" aria-hidden="true" />
                <h3 className="font-display text-lg font-bold text-[#181D17] dark:text-[#EEF3EC]">
                  No business partners added yet
                </h3>
                <p className="mt-1.5 text-sm text-[#5A6657] dark:text-[#A4B2A0] max-w-lg mx-auto">
                  Onboard lodges, boat operators, 4x4 fleet providers, tour resellers, or local guides to track referrals, revenue share, and payouts in one place.
                </p>
                <button
                  type="button"
                  onClick={openCreatePartner}
                  className="mt-5 inline-flex items-center gap-1.5 min-h-[42px] px-5 rounded-xl bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Add First Business Partner</span>
                </button>
              </div>
            ) : filteredPartners.length === 0 ? (
              <div className="py-10 px-6 text-center rounded-xl border border-dashed border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219]">
                <p className="text-sm font-semibold text-[#181D17] dark:text-[#EEF3EC]">
                  No partners matched your current filters.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('All');
                    setCategoryFilter('All');
                  }}
                  className="mt-3 px-4 py-2 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] hover:bg-[#EDF1EB] dark:hover:bg-[#1E261C] text-xs font-semibold text-[#181D17] dark:text-[#EEF3EC] cursor-pointer"
                >
                  Clear Filters
                </button>
              </div>
            ) : (
              <>
                {/* Desktop High-Density Table */}
                <div className="hidden lg:block border border-[#DCE3D9] dark:border-[#2E382B] rounded-xl overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F8FAF7] dark:bg-[#1B2219] border-b border-[#DCE3D9] dark:border-[#2E382B] text-xs font-semibold text-[#4C5849] dark:text-[#CBD5C8]">
                        <th className="py-3 px-4">Partner Business &amp; Lead Owner</th>
                        <th className="py-3 px-4">Primary Contact</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Deals · Share</th>
                        <th className="py-3 px-4 text-right">Gross Volume</th>
                        <th className="py-3 px-4 text-right">Settled · Balance Due</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EDF1EB] dark:divide-[#242D22] text-sm">
                      {filteredPartners.map((partner) => {
                        const shareUsd = computePartnerShareUsd(partner);
                        const balanceUsd = computePartnerBalanceDueUsd(partner);
                        const whatsappHref = formatWhatsAppHref(partner.whatsapp || partner.phone);
                        const managerLabel = partner.managedByEmail
                          ? ownerNameByEmail.get(partner.managedByEmail.toLowerCase()) ||
                            partner.managedByEmail
                          : 'Unassigned';

                        return (
                          <tr
                            key={partner.id}
                            className="hover:bg-[#F8FAF7]/80 dark:hover:bg-[#1B2219]/70 transition-colors align-top"
                          >
                            <td className="py-3.5 px-4">
                              <p className="font-semibold text-[#181D17] dark:text-[#EEF3EC]">{partner.businessName}</p>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[#5A6657] dark:text-[#A4B2A0]">
                                <span>{partner.category}</span>
                                <span aria-hidden="true">·</span>
                                <span>
                                  {partner.location}, {partner.country}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>Lead: {managerLabel}</span>
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[#6B7768] dark:text-[#8E9B8A] tabular-nums">
                                <span>Onboarded {formatDateLabel(partner.onboardedDate)}</span>
                                {partner.nextFollowUpDate && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-[#92400E] dark:text-amber-300 font-medium">
                                      Follow-up {formatDateLabel(partner.nextFollowUpDate)}
                                    </span>
                                  </>
                                )}
                              </div>
                            </td>

                            <td className="py-3.5 px-4">
                              <p className="text-xs font-semibold text-[#181D17] dark:text-[#EEF3EC]">
                                {partner.contactPerson}
                              </p>
                              <p className="mt-0.5 text-xs font-mono text-[#2E502B] dark:text-[#B8D8B0] tabular-nums">
                                {partner.phone}
                              </p>
                              <div className="mt-1.5 flex items-center gap-1.5">
                                <a
                                  href={`tel:${partner.phone}`}
                                  aria-label={`Call ${partner.businessName}`}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#1B2219] hover:bg-[#EDF1EB] dark:hover:bg-[#222A20] text-[11px] font-medium text-[#181D17] dark:text-[#EEF3EC]"
                                >
                                  <Phone className="w-3 h-3 text-[#2E502B] dark:text-[#B8D8B0]" aria-hidden="true" />
                                  <span>Call</span>
                                </a>
                                {whatsappHref && (
                                  <a
                                    href={whatsappHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label={`WhatsApp ${partner.businessName}`}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[#C7D8C2] dark:border-[#394B35] bg-[#EDF6EB] dark:bg-[#1E2E1B] hover:bg-[#DCEFD7] text-[11px] font-medium text-[#166534] dark:text-[#CBE6C6]"
                                  >
                                    <MessageCircle className="w-3 h-3" aria-hidden="true" />
                                    <span>WhatsApp</span>
                                  </a>
                                )}
                                {partner.email && (
                                  <a
                                    href={`mailto:${partner.email}`}
                                    aria-label={`Email ${partner.businessName}`}
                                    className="p-1.5 rounded-md border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#1B2219] hover:bg-[#EDF1EB] dark:hover:bg-[#222A20] text-[#4C5849] dark:text-[#CBD5C8]"
                                  >
                                    <Mail className="w-3 h-3" aria-hidden="true" />
                                  </a>
                                )}
                              </div>
                            </td>

                            <td className="py-3.5 px-4">{renderStatusLabel(partner.status)}</td>

                            <td className="py-3.5 px-4 text-right font-mono text-xs text-[#181D17] dark:text-[#EEF3EC] tabular-nums">
                              <div className="font-semibold">
                                {partner.referralsCount}{' '}
                                {partner.referralsCount === 1 ? 'deal' : 'deals'}
                              </div>
                              <div className="text-[#5A6657] dark:text-[#A4B2A0] mt-0.5">
                                {partner.commissionRatePct}% share
                              </div>
                            </td>

                            <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums">
                              <div className="font-semibold text-[#181D17] dark:text-[#EEF3EC]">
                                {formatMoney(partner.totalRevenueUsd, currency, currencyRates)}
                              </div>
                              <div className="text-[#5A6657] dark:text-[#A4B2A0] mt-0.5">
                                Share: {formatMoney(shareUsd, currency, currencyRates)}
                              </div>
                            </td>

                            <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums">
                              <div className="text-[#4C5849] dark:text-[#CBD5C8]">
                                Paid {formatMoney(partner.paidOutUsd, currency, currencyRates)}
                              </div>
                              <div
                                className={`mt-0.5 font-semibold ${
                                  balanceUsd > 0 ? 'text-[#92400E] dark:text-amber-300' : 'text-[#166534] dark:text-[#B8D8B0]'
                                }`}
                              >
                                Due {formatMoney(balanceUsd, currency, currencyRates)}
                              </div>
                            </td>

                            <td className="py-3.5 px-4 text-right">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openLedgerModal(partner)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#EDF6EB] dark:bg-[#1E2E1B] hover:bg-[#DCEFD7] border border-[#C7D8C2] dark:border-[#394B35] text-xs font-semibold text-[#14532D] dark:text-[#CBE6C6] whitespace-nowrap cursor-pointer"
                                >
                                  <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Track Business</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditPartner(partner)}
                                  aria-label={`Edit ${partner.businessName}`}
                                  className="p-1.5 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#1B2219] hover:bg-[#EDF1EB] dark:hover:bg-[#222A20] text-[#181D17] dark:text-[#EEF3EC] cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                                {confirmDeletePartnerId === partner.id ? (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await onDeletePartner(partner.id);
                                      setConfirmDeletePartnerId(null);
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                                  >
                                    Confirm
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeletePartnerId(partner.id)}
                                    aria-label={`Remove ${partner.businessName}`}
                                    className="p-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#991B1B] cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile & Tablet Clean Divided List */}
                <div className="lg:hidden border border-[#DCE3D9] dark:border-[#2E382B] rounded-xl divide-y divide-[#EDF1EB] dark:divide-[#242D22]">
                  {filteredPartners.map((partner) => {
                    const balanceUsd = computePartnerBalanceDueUsd(partner);
                    const whatsappHref = formatWhatsAppHref(partner.whatsapp || partner.phone);
                    const managerLabel = partner.managedByEmail
                      ? ownerNameByEmail.get(partner.managedByEmail.toLowerCase()) ||
                        partner.managedByEmail
                      : 'Unassigned';

                    return (
                      <div key={partner.id} className="p-3.5 sm:p-4 space-y-3 bg-white dark:bg-[#171D16]">
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="min-w-0">
                            <p className="font-semibold text-sm text-[#181D17] dark:text-[#EEF3EC]">
                              {partner.businessName}
                            </p>
                            <p className="mt-0.5 text-xs text-[#5A6657] dark:text-[#A4B2A0]">
                              {partner.category} · {partner.location}, {partner.country}
                            </p>
                            <p className="mt-0.5 text-xs text-[#5A6657] dark:text-[#A4B2A0]">
                              {partner.contactPerson} ·{' '}
                              <span className="font-mono text-[#2E502B] dark:text-[#B8D8B0] tabular-nums">
                                {partner.phone}
                              </span>
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#6B7768] dark:text-[#8E9B8A]">
                              Lead: {managerLabel}
                            </p>
                          </div>
                          {renderStatusLabel(partner.status)}
                        </div>

                        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#EDF1EB] dark:border-[#242D22] text-xs tabular-nums">
                          <div>
                            <span className="text-[#5A6657] dark:text-[#A4B2A0] block">Deals / Share</span>
                            <span className="font-mono font-semibold text-[#181D17] dark:text-[#EEF3EC]">
                              {partner.referralsCount} · {partner.commissionRatePct}%
                            </span>
                          </div>
                          <div>
                            <span className="text-[#5A6657] dark:text-[#A4B2A0] block">Gross Business</span>
                            <span className="font-mono font-semibold text-[#181D17] dark:text-[#EEF3EC]">
                              {formatMoney(partner.totalRevenueUsd, currency, currencyRates)}
                            </span>
                          </div>
                          <div>
                            <span className="text-[#5A6657] dark:text-[#A4B2A0] block">Balance Due</span>
                            <span
                              className={`font-mono font-semibold ${
                                balanceUsd > 0 ? 'text-[#92400E] dark:text-amber-300' : 'text-[#166534] dark:text-[#B8D8B0]'
                              }`}
                            >
                              {formatMoney(balanceUsd, currency, currencyRates)}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => openLedgerModal(partner)}
                            className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-2 rounded-lg bg-[#EDF6EB] dark:bg-[#1E2E1B] border border-[#C7D8C2] dark:border-[#394B35] text-xs font-semibold text-[#14532D] dark:text-[#CBE6C6] cursor-pointer"
                          >
                            <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Track Business</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditPartner(partner)}
                            className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-2 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#1B2219] text-xs font-semibold text-[#181D17] dark:text-[#EEF3EC] cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                          {whatsappHref && (
                            <a
                              href={whatsappHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-2 rounded-lg border border-[#C7D8C2] dark:border-[#394B35] bg-[#F8FAF7] dark:bg-[#1E261C] text-xs font-semibold text-[#166534] dark:text-[#B8D8B0]"
                            >
                              <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>WhatsApp</span>
                            </a>
                          )}
                          {confirmDeletePartnerId === partner.id ? (
                            <button
                              type="button"
                              onClick={async () => {
                                await onDeletePartner(partner.id);
                                setConfirmDeletePartnerId(null);
                              }}
                              className="px-2.5 sm:px-3 py-2 rounded-lg bg-[#DC2626] text-white text-xs font-semibold cursor-pointer"
                            >
                              Confirm Delete
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeletePartnerId(partner.id)}
                              className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-2 rounded-lg border border-[#FECACA] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#2F1515] text-xs font-semibold text-[#991B1B] dark:text-[#FCA5A5] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Remove</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        ) : (
          /* Tab 2: Co-Owners Directory */
          <div className="space-y-4">
            {currentOwnerEmail.trim().toLowerCase() === OWNER_EMAIL && onAddCoOwner && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#5A6657] dark:text-[#A4B2A0]">
                  Co-Owners sign in through the main Sign In modal with their email or Google account and see the full Owner dashboard.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setCoOwnerFormOpen((prev) => !prev);
                    setCoFeedback(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{coOwnerFormOpen ? 'Close Co-Owner Form' : 'Add Co-Owner'}</span>
                </button>
              </div>
            )}

            {coFeedback && (
              <div
                role={coFeedback.type === 'error' ? 'alert' : 'status'}
                className={`text-xs font-medium rounded-xl px-3.5 py-2.5 border flex items-center justify-between gap-2 ${
                  coFeedback.type === 'error'
                    ? 'bg-[#FEF2F2] dark:bg-[#2F1515] border-[#FECACA] dark:border-[#7F1D1D] text-[#991B1B] dark:text-[#FCA5A5]'
                    : 'bg-[#EDF3EB] dark:bg-[#1E2E1B] border-[#C7D8C2] dark:border-[#394B35] text-[#1F3A1D] dark:text-[#CBE6C6]'
                }`}
              >
                <span>{coFeedback.text}</span>
                <button
                  type="button"
                  onClick={() => setCoFeedback(null)}
                  aria-label="Dismiss notice"
                  className="p-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            {coOwnerFormOpen && currentOwnerEmail.trim().toLowerCase() === OWNER_EMAIL && onAddCoOwner && (
              <form
                onSubmit={async (e: FormEvent) => {
                  e.preventDefault();
                  if (coSubmitting) return;
                  setCoSubmitting(true);
                  setCoFeedback(null);
                  try {
                    await onAddCoOwner({
                      email: coEmail.trim().toLowerCase(),
                      name: coName.trim() || undefined,
                      phone: coPhone.trim() || undefined,
                      whatsapp: coWhatsapp.trim() || undefined,
                      password: coPassword.trim() || undefined,
                    });
                    setCoFeedback({
                      type: 'success',
                      text: `Added Co-Owner ${coEmail.trim().toLowerCase()}. They can now sign in with Google or their portal password.`,
                    });
                    setCoEmail('');
                    setCoName('');
                    setCoPhone('');
                    setCoWhatsapp('');
                    setCoPassword('');
                    setCoOwnerFormOpen(false);
                  } catch (err) {
                    setCoFeedback({
                      type: 'error',
                      text: err instanceof Error ? err.message : 'Could not add Co-Owner.',
                    });
                  } finally {
                    setCoSubmitting(false);
                  }
                }}
                className="p-4 rounded-xl border border-[#C7D8C2] dark:border-[#394B35] bg-[#F8FAF7] dark:bg-[#1B2219] space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#3C4639] dark:text-[#CBD5C8] mb-1">
                      Co-Owner Email *
                    </label>
                    <input
                      type="email"
                      required
                      value={coEmail}
                      onChange={(e) => setCoEmail(e.target.value)}
                      placeholder="partner@example.com"
                      className="w-full min-h-[38px] px-3 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs text-[#181D17] dark:text-[#EEF3EC]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#3C4639] dark:text-[#CBD5C8] mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      value={coName}
                      onChange={(e) => setCoName(e.target.value)}
                      placeholder="Full name"
                      className="w-full min-h-[38px] px-3 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs text-[#181D17] dark:text-[#EEF3EC]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#3C4639] dark:text-[#CBD5C8] mb-1">
                      Phone Number
                    </label>
                    <input
                      type="tel"
                      value={coPhone}
                      onChange={(e) => setCoPhone(e.target.value)}
                      placeholder="+256 700 000000"
                      className="w-full min-h-[38px] px-3 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs text-[#181D17] dark:text-[#EEF3EC]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#3C4639] dark:text-[#CBD5C8] mb-1">
                      WhatsApp (optional)
                    </label>
                    <input
                      type="tel"
                      value={coWhatsapp}
                      onChange={(e) => setCoWhatsapp(e.target.value)}
                      placeholder="WhatsApp number"
                      className="w-full min-h-[38px] px-3 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs text-[#181D17] dark:text-[#EEF3EC]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#3C4639] dark:text-[#CBD5C8] mb-1">
                      Portal Password (optional)
                    </label>
                    <input
                      type="text"
                      value={coPassword}
                      onChange={(e) => setCoPassword(e.target.value)}
                      placeholder="Min 6 chars (or sign in via Google)"
                      className="w-full min-h-[38px] px-3 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs text-[#181D17] dark:text-[#EEF3EC]"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      disabled={coSubmitting}
                      className="w-full min-h-[38px] px-4 rounded-lg bg-[#2B302A] hover:bg-[#1E221D] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {coSubmitting ? 'Adding Co-Owner...' : 'Save Co-Owner'}
                    </button>
                  </div>
                </div>
              </form>
            )}

            <div className="border border-[#DCE3D9] dark:border-[#2E382B] rounded-xl divide-y divide-[#EDF1EB] dark:divide-[#2A3327] overflow-hidden">
              {coOwners.map((owner) => {
                const managedPartners = partners.filter(
                  (p) => p.managedByEmail?.toLowerCase() === owner.email.toLowerCase()
                );
                const managedRevenueUsd = managedPartners.reduce(
                  (sum, p) => sum + (p.totalRevenueUsd || 0),
                  0
                );
                const whatsappHref = formatWhatsAppHref(owner.whatsapp || owner.phone);
                const initials = (owner.name || owner.email)
                  .split(' ')
                  .map((part) => part[0])
                  .slice(0, 2)
                  .join('')
                  .toUpperCase();
                const isBootstrappedOwner = OWNER_EMAILS.includes(owner.email.toLowerCase());
                const canRemoveCoOwner =
                  currentOwnerEmail.trim().toLowerCase() === OWNER_EMAIL &&
                  !owner.isPrimary &&
                  !isBootstrappedOwner &&
                  Boolean(onRemoveCoOwner);
                const canEditCoOwner =
                  Boolean(onUpdateCoOwner) &&
                  (currentOwnerEmail.trim().toLowerCase() === OWNER_EMAIL ||
                    currentOwnerEmail.trim().toLowerCase() === owner.email.toLowerCase());
                const isEditingThisCoOwner =
                  editingCoEmail?.toLowerCase() === owner.email.toLowerCase();

                return (
                  <div
                    key={owner.email}
                    className="p-4 sm:p-5 bg-white dark:bg-[#171D16] space-y-3"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                        <div className="w-11 h-11 rounded-full bg-[#EDF1EB] dark:bg-[#222B20] border border-[#C7D8C2] dark:border-[#394B35] flex items-center justify-center overflow-hidden shrink-0 text-sm font-bold text-[#2E502B] dark:text-[#96BA8E]">
                          {owner.avatarUrl ? (
                            <img
                              src={owner.avatarUrl}
                              alt={owner.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            initials
                          )}
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-bold text-[#181D17] dark:text-[#EEF2EC]">
                              {owner.name || 'Owner'}
                            </p>
                            <span className="text-xs text-[#5A6657] dark:text-[#A9B5A6]">
                              {owner.isPrimary ? 'Primary Owner' : 'Co-Owner'}
                            </span>
                            {owner.isCurrentUser && (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#2E502B] dark:text-[#96BA8E]">
                                <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Signed in</span>
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#4C5849] dark:text-[#B4C1B1] truncate">
                            {owner.email}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#5A6657] dark:text-[#A9B5A6]">
                            {owner.hasPasswordSet ? (
                              <span className="inline-flex items-center gap-1 font-medium text-[#166534] dark:text-[#86EFAC]">
                                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Portal password configured</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 font-medium text-[#92400E] dark:text-[#FCD34D]">
                                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Awaiting first sign-in</span>
                              </span>
                            )}
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {owner.phone || 'No phone set'}
                            </span>
                            {owner.whatsapp && owner.whatsapp !== owner.phone && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">
                                  WhatsApp {owner.whatsapp}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between lg:justify-end gap-4 shrink-0">
                        <div className="text-left lg:text-right tabular-nums">
                          <p className="text-xs font-semibold text-[#181D17] dark:text-[#EEF2EC] font-mono">
                            {managedPartners.length}{' '}
                            {managedPartners.length === 1 ? 'partner' : 'partners'} ·{' '}
                            {formatMoney(managedRevenueUsd, currency, currencyRates)}
                          </p>
                          <p className="text-[11px] text-[#5A6657] dark:text-[#A9B5A6]">
                            Partners managed &amp; business volume
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {owner.phone && (
                            <a
                              href={`tel:${owner.phone}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#1E261C] hover:bg-[#EDF1EB] text-xs font-semibold text-[#181D17] dark:text-[#EEF2EC]"
                            >
                              <Phone className="w-3.5 h-3.5 text-[#2E502B] dark:text-[#96BA8E]" aria-hidden="true" />
                              <span>Call</span>
                            </a>
                          )}
                          {whatsappHref && (
                            <a
                              href={whatsappHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#C7D8C2] dark:border-[#394B35] bg-[#EDF6EB] dark:bg-[#21301F] hover:bg-[#DCEFD7] text-xs font-semibold text-[#166534] dark:text-[#B8D8B0]"
                            >
                              <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>WhatsApp</span>
                            </a>
                          )}
                          <a
                            href={`mailto:${owner.email}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#1E261C] hover:bg-[#EDF1EB] text-xs font-semibold text-[#181D17] dark:text-[#EEF2EC]"
                          >
                            <Mail className="w-3.5 h-3.5 text-[#4C5849] dark:text-[#A9B5A6]" aria-hidden="true" />
                            <span>Email</span>
                          </a>
                          {canEditCoOwner && (
                            <button
                              type="button"
                              onClick={() => {
                                setCoFeedback(null);
                                if (isEditingThisCoOwner) {
                                  setEditingCoEmail(null);
                                } else {
                                  setEditingCoEmail(owner.email);
                                  setEditCoName(owner.name || '');
                                  setEditCoPhone(owner.phone || '');
                                  setEditCoWhatsapp(owner.whatsapp || '');
                                  setEditCoPassword('');
                                }
                              }}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                                isEditingThisCoOwner
                                  ? 'border-[#2E502B] bg-[#2E502B] text-white'
                                  : 'border-[#C7D8C2] dark:border-[#394B35] bg-[#F8FAF7] dark:bg-[#1E261C] hover:bg-[#EDF1EB] text-[#181D17] dark:text-[#EEF2EC]'
                              }`}
                            >
                              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{isEditingThisCoOwner ? 'Close' : 'Edit'}</span>
                            </button>
                          )}
                          {canRemoveCoOwner && (
                            <button
                              type="button"
                              disabled={removingCoEmail === owner.email}
                              onClick={async () => {
                                setRemovingCoEmail(owner.email);
                                setCoFeedback(null);
                                try {
                                  await onRemoveCoOwner!(owner.email);
                                  setCoFeedback({
                                    type: 'success',
                                    text: `Removed Co-Owner ${owner.email}.`,
                                  });
                                } catch (err) {
                                  setCoFeedback({
                                    type: 'error',
                                    text: err instanceof Error ? err.message : 'Could not remove Co-Owner.',
                                  });
                                } finally {
                                  setRemovingCoEmail(null);
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#FECACA] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#2F1515] hover:bg-[#FEE2E2] text-xs font-semibold text-[#991B1B] dark:text-[#FCA5A5] cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{removingCoEmail === owner.email ? 'Removing...' : 'Remove'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {isEditingThisCoOwner && onUpdateCoOwner && (
                      <form
                        onSubmit={async (e: FormEvent) => {
                          e.preventDefault();
                          if (savingCoEmail) return;
                          setSavingCoEmail(owner.email);
                          setCoFeedback(null);
                          try {
                            await onUpdateCoOwner(owner.email, {
                              name: editCoName.trim() || owner.name,
                              phone: editCoPhone.trim(),
                              whatsapp: editCoWhatsapp.trim(),
                              password: editCoPassword.trim() || undefined,
                            });
                            setEditingCoEmail(null);
                            setEditCoPassword('');
                            setCoFeedback({
                              type: 'success',
                              text: `Updated details for ${editCoName.trim() || owner.email}.`,
                            });
                          } catch (err) {
                            setCoFeedback({
                              type: 'error',
                              text:
                                err instanceof Error
                                  ? err.message
                                  : 'Could not update Co-Owner details.',
                            });
                          } finally {
                            setSavingCoEmail(null);
                          }
                        }}
                        className="pt-3 mt-1 border-t border-[#EDF1EB] dark:border-[#2A3327] bg-[#F8FAF7] dark:bg-[#1E261C] rounded-xl p-3.5 space-y-3"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                          <div>
                            <label className="block text-[11px] font-semibold text-[#3C4639] dark:text-[#CBD5C8] mb-1">
                              Full Name
                            </label>
                            <input
                              type="text"
                              required
                              value={editCoName}
                              onChange={(e) => setEditCoName(e.target.value)}
                              className="w-full min-h-[38px] px-3 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs text-[#181D17] dark:text-[#EEF2EC]"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-[#3C4639] dark:text-[#CBD5C8] mb-1">
                              Phone Number
                            </label>
                            <input
                              type="tel"
                              value={editCoPhone}
                              onChange={(e) => setEditCoPhone(e.target.value)}
                              placeholder="e.g. +256 700 000000"
                              className="w-full min-h-[38px] px-3 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs font-mono text-[#181D17] dark:text-[#EEF2EC]"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-[#3C4639] dark:text-[#CBD5C8] mb-1">
                              WhatsApp (Optional)
                            </label>
                            <input
                              type="tel"
                              value={editCoWhatsapp}
                              onChange={(e) => setEditCoWhatsapp(e.target.value)}
                              placeholder="Same as phone or custom"
                              className="w-full min-h-[38px] px-3 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs font-mono text-[#181D17] dark:text-[#EEF2EC]"
                            />
                          </div>
                          {!owner.isPrimary && (
                            <div>
                              <label className="block text-[11px] font-semibold text-[#3C4639] dark:text-[#CBD5C8] mb-1">
                                New Password (Optional)
                              </label>
                              <input
                                type="text"
                                value={editCoPassword}
                                onChange={(e) => setEditCoPassword(e.target.value)}
                                placeholder="Min 6 chars to change"
                                className="w-full min-h-[38px] px-3 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs text-[#181D17] dark:text-[#EEF2EC]"
                              />
                            </div>
                          )}
                        </div>
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCoEmail(null);
                              setEditCoPassword('');
                            }}
                            className="min-h-[36px] px-3.5 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs font-semibold text-[#4C5849] dark:text-[#CBD5C8] cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={savingCoEmail === owner.email}
                            className="min-h-[36px] px-4 rounded-lg bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            {savingCoEmail === owner.email ? 'Saving...' : 'Save Changes'}
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Business Partner Modal */}
      {editorOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="partner-editor-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#141A13]/65 backdrop-blur-xs overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget && !editorSubmitting) setEditorOpen(false);
          }}
        >
          <div className="w-full max-w-2xl max-h-[92vh] flex flex-col bg-white dark:bg-[#151B14] border border-[#DCE3D9] dark:border-[#2E382B] rounded-2xl shadow-2xl overflow-hidden my-auto">
            <div className="shrink-0 px-4 sm:px-6 py-4 border-b border-[#EDF1EB] dark:border-[#242D22] bg-[#F8FAF7] dark:bg-[#1B2219] flex items-center justify-between gap-4">
              <div>
                <h3
                  id="partner-editor-title"
                  className="font-display text-lg font-bold text-[#181D17] dark:text-[#EEF3EC]"
                >
                  {editingPartnerId ? 'Edit Business Partner' : 'Onboard Business Partner'}
                </h3>
                <p className="text-xs text-[#5A6657] dark:text-[#A4B2A0] mt-0.5">
                  Save partner business details, assigned co-owner lead, commission share, and financial totals.
                </p>
              </div>
              <button
                type="button"
                onClick={() => !editorSubmitting && setEditorOpen(false)}
                aria-label="Close partner editor"
                className="p-2 rounded-xl text-[#5A6657] dark:text-[#A4B2A0] hover:text-[#181D17] dark:hover:text-white hover:bg-[#EDF1EB] dark:hover:bg-[#222A20] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSavePartnerSubmit}
              className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-4"
            >
              {editorError && (
                <p
                  role="alert"
                  className="text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#2F1515] border border-[#FECACA] dark:border-[#7F1D1D] rounded-xl px-3.5 py-2.5"
                >
                  {editorError}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="partner-biz-name"
                    className="block text-xs font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1.5"
                  >
                    Business / Partner Name
                  </label>
                  <input
                    id="partner-biz-name"
                    type="text"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="e.g. Kalangala Lakefront Charters"
                    className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] text-sm text-[#181D17] dark:text-[#EEF3EC] focus:bg-white dark:focus:bg-[#151B14]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="partner-category"
                    className="block text-xs font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1.5"
                  >
                    Business Category
                  </label>
                  <select
                    id="partner-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as PartnerCategory)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] text-sm text-[#181D17] dark:text-[#EEF3EC] focus:bg-white dark:focus:bg-[#151B14]"
                  >
                    {PARTNER_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="partner-status"
                    className="block text-xs font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1.5"
                  >
                    Partnership Status
                  </label>
                  <select
                    id="partner-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as PartnerStatus)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] text-sm text-[#181D17] dark:text-[#EEF3EC] focus:bg-white dark:focus:bg-[#151B14]"
                  >
                    {PARTNER_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="partner-contact"
                    className="block text-xs font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1.5"
                  >
                    Contact Person
                  </label>
                  <input
                    id="partner-contact"
                    type="text"
                    value={contactPerson}
                    onChange={(e) => setContactPerson(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] text-sm text-[#181D17] dark:text-[#EEF3EC] focus:bg-white dark:focus:bg-[#151B14]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="partner-email"
                    className="block text-xs font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1.5"
                  >
                    Email Address (Optional)
                  </label>
                  <input
                    id="partner-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] text-sm text-[#181D17] dark:text-[#EEF3EC] focus:bg-white dark:focus:bg-[#151B14]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="partner-phone"
                    className="block text-xs font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1.5"
                  >
                    Phone Number
                  </label>
                  <input
                    id="partner-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] text-sm font-mono tabular-nums text-[#181D17] dark:text-[#EEF3EC] focus:bg-white dark:focus:bg-[#151B14]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="partner-whatsapp"
                    className="block text-xs font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1.5"
                  >
                    WhatsApp Number (Optional)
                  </label>
                  <input
                    id="partner-whatsapp"
                    type="tel"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] text-sm font-mono tabular-nums text-[#181D17] dark:text-[#EEF3EC] focus:bg-white dark:focus:bg-[#151B14]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="partner-country"
                    className="block text-xs font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1.5"
                  >
                    Country
                  </label>
                  <select
                    id="partner-country"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] text-sm text-[#181D17] dark:text-[#EEF3EC] focus:bg-white dark:focus:bg-[#151B14]"
                  >
                    {COUNTRIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="partner-location"
                    className="block text-xs font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1.5"
                  >
                    City / Operating Area
                  </label>
                  <input
                    id="partner-location"
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Entebbe / Kalangala"
                    className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] text-sm text-[#181D17] dark:text-[#EEF3EC] focus:bg-white dark:focus:bg-[#151B14]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="partner-manager"
                    className="block text-xs font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1.5"
                  >
                    Assigned Co-Owner Lead
                  </label>
                  <select
                    id="partner-manager"
                    value={managedByEmail}
                    onChange={(e) => setManagedByEmail(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] text-sm text-[#181D17] dark:text-[#EEF3EC] focus:bg-white dark:focus:bg-[#151B14]"
                  >
                    {coOwners.map((co) => (
                      <option key={co.email} value={co.email}>
                        {co.name} ({co.email})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="partner-onboarded"
                    className="block text-xs font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1.5"
                  >
                    Onboarded Date
                  </label>
                  <input
                    id="partner-onboarded"
                    type="date"
                    value={onboardedDate}
                    onChange={(e) => setOnboardedDate(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] text-sm font-mono text-[#181D17] dark:text-[#EEF3EC] focus:bg-white dark:focus:bg-[#151B14]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="partner-followup"
                    className="block text-xs font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1.5"
                  >
                    Next Follow-up Date (Optional)
                  </label>
                  <input
                    id="partner-followup"
                    type="date"
                    value={nextFollowUpDate}
                    onChange={(e) => setNextFollowUpDate(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] text-sm font-mono text-[#181D17] dark:text-[#EEF3EC] focus:bg-white dark:focus:bg-[#151B14]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="partner-commission"
                    className="block text-xs font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1.5"
                  >
                    Partner Commission / Share (%)
                  </label>
                  <input
                    id="partner-commission"
                    type="number"
                    min={0}
                    max={100}
                    step="0.5"
                    value={commissionRatePct}
                    onChange={(e) => setCommissionRatePct(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] text-sm font-mono tabular-nums text-[#181D17] dark:text-[#EEF3EC] focus:bg-white dark:focus:bg-[#151B14]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="partner-referrals"
                    className="block text-xs font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1.5"
                  >
                    Tracked Deals / Referrals
                  </label>
                  <input
                    id="partner-referrals"
                    type="number"
                    min={0}
                    step={1}
                    value={referralsCount}
                    onChange={(e) => setReferralsCount(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] text-sm font-mono tabular-nums text-[#181D17] dark:text-[#EEF3EC] focus:bg-white dark:focus:bg-[#151B14]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="partner-revenue"
                    className="block text-xs font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1.5"
                  >
                    Gross Business Volume (USD)
                  </label>
                  <input
                    id="partner-revenue"
                    type="number"
                    min={0}
                    step="0.01"
                    value={totalRevenueUsd}
                    onChange={(e) => setTotalRevenueUsd(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] text-sm font-mono tabular-nums text-[#181D17] dark:text-[#EEF3EC] focus:bg-white dark:focus:bg-[#151B14]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="partner-paid"
                    className="block text-xs font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1.5"
                  >
                    Settled / Paid Out (USD)
                  </label>
                  <input
                    id="partner-paid"
                    type="number"
                    min={0}
                    step="0.01"
                    value={paidOutUsd}
                    onChange={(e) => setPaidOutUsd(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] text-sm font-mono tabular-nums text-[#181D17] dark:text-[#EEF3EC] focus:bg-white dark:focus:bg-[#151B14]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="partner-notes"
                    className="block text-xs font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1.5"
                  >
                    Agreement Terms &amp; Business Notes
                  </label>
                  <textarea
                    id="partner-notes"
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Service scope, payout schedule, vehicle/boat rates, or onboarding milestones..."
                    className="w-full p-3 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] text-sm text-[#181D17] dark:text-[#EEF3EC] focus:bg-white dark:focus:bg-[#151B14]"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-[#EDF1EB] dark:border-[#242D22]">
                <button
                  type="button"
                  disabled={editorSubmitting}
                  onClick={() => setEditorOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#1B2219] hover:bg-[#EDF1EB] dark:hover:bg-[#222A20] text-xs font-semibold text-[#181D17] dark:text-[#EEF3EC] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editorSubmitting}
                  className="px-5 py-2.5 rounded-xl bg-[#2E502B] hover:bg-[#1F3A1D] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                >
                  {editorSubmitting
                    ? 'Saving...'
                    : editingPartnerId
                    ? 'Save Changes'
                    : 'Onboard Partner'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Partner Business Tracking Ledger Modal */}
      {activeLedgerPartner && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="partner-ledger-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#141A13]/65 backdrop-blur-xs overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget && !txSubmitting) setLedgerPartnerId(null);
          }}
        >
          <div className="w-full max-w-2xl max-h-[92vh] flex flex-col bg-white dark:bg-[#151B14] border border-[#DCE3D9] dark:border-[#2E382B] rounded-2xl shadow-2xl overflow-hidden my-auto">
            <div className="shrink-0 px-4 sm:px-6 py-4 border-b border-[#EDF1EB] dark:border-[#242D22] bg-[#F8FAF7] dark:bg-[#1B2219] flex items-start justify-between gap-4">
              <div>
                <h3
                  id="partner-ledger-title"
                  className="font-display text-lg font-bold text-[#181D17] dark:text-[#EEF3EC]"
                >
                  {activeLedgerPartner.businessName} — Business Ledger
                </h3>
                <p className="text-xs text-[#5A6657] dark:text-[#A4B2A0] mt-0.5">
                  {activeLedgerPartner.category} · {activeLedgerPartner.location},{' '}
                  {activeLedgerPartner.country} · Share {activeLedgerPartner.commissionRatePct}%
                </p>
              </div>
              <button
                type="button"
                onClick={() => !txSubmitting && setLedgerPartnerId(null)}
                aria-label="Close partner ledger"
                className="p-2 rounded-xl text-[#5A6657] dark:text-[#A4B2A0] hover:text-[#181D17] dark:hover:text-white hover:bg-[#EDF1EB] dark:hover:bg-[#222A20] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-5">
              {/* Partner Financials Strip */}
              <dl className="grid grid-cols-2 sm:grid-cols-4 border border-[#DCE3D9] dark:border-[#2E382B] rounded-xl bg-[#F8FAF7] dark:bg-[#1B2219] divide-y sm:divide-y-0 sm:divide-x divide-[#DCE3D9] dark:divide-[#2E382B] tabular-nums">
                <div className="p-3">
                  <dt className="text-[11px] font-medium text-[#5A6657] dark:text-[#A4B2A0]">Deals Tracked</dt>
                  <dd className="mt-0.5 font-mono text-base font-bold text-[#181D17] dark:text-[#EEF3EC]">
                    {activeLedgerPartner.referralsCount}
                  </dd>
                </div>
                <div className="p-3">
                  <dt className="text-[11px] font-medium text-[#5A6657] dark:text-[#A4B2A0]">Gross Business</dt>
                  <dd className="mt-0.5 font-mono text-base font-bold text-[#181D17] dark:text-[#EEF3EC]">
                    {formatMoney(activeLedgerPartner.totalRevenueUsd, currency, currencyRates)}
                  </dd>
                </div>
                <div className="p-3">
                  <dt className="text-[11px] font-medium text-[#5A6657] dark:text-[#A4B2A0]">Settled Paid</dt>
                  <dd className="mt-0.5 font-mono text-base font-bold text-[#166534] dark:text-[#B8D8B0]">
                    {formatMoney(activeLedgerPartner.paidOutUsd, currency, currencyRates)}
                  </dd>
                </div>
                <div className="p-3">
                  <dt className="text-[11px] font-medium text-[#5A6657] dark:text-[#A4B2A0]">Share Balance Due</dt>
                  <dd className="mt-0.5 font-mono text-base font-bold text-[#92400E] dark:text-amber-300">
                    {formatMoney(
                      computePartnerBalanceDueUsd(activeLedgerPartner),
                      currency,
                      currencyRates
                    )}
                  </dd>
                </div>
              </dl>

              {activeLedgerPartner.notes && (
                <div className="p-3.5 rounded-xl bg-[#F8FAF7] dark:bg-[#1B2219] border border-[#DCE3D9] dark:border-[#2E382B] text-xs text-[#3B4539] dark:text-[#CBD5C8]">
                  <span className="font-semibold text-[#181D17] dark:text-[#EEF3EC]">Agreement Notes: </span>
                  {activeLedgerPartner.notes}
                </div>
              )}

              {/* Record Deal / Payout Form */}
              <form
                onSubmit={handleRecordTxSubmit}
                className="p-4 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#181D17] dark:text-[#EEF3EC] inline-flex items-center gap-1.5">
                    <DollarSign className="w-3.5 h-3.5 text-[#2E502B] dark:text-[#B8D8B0]" aria-hidden="true" />
                    <span>Record Business Deal or Payout</span>
                  </span>
                </div>

                {txError && (
                  <p className="text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#2F1515] border border-[#FECACA] dark:border-[#7F1D1D] rounded-lg px-3 py-2">
                    {txError}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label
                      htmlFor="tx-kind"
                      className="block text-[11px] font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1"
                    >
                      Entry Type
                    </label>
                    <select
                      id="tx-kind"
                      value={txKind}
                      onChange={(e) => setTxKind(e.target.value as PartnerTransactionKind)}
                      className="w-full min-h-[40px] px-2.5 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs text-[#181D17] dark:text-[#EEF3EC]"
                    >
                      <option value="booking_revenue">Booking / Deal (+Revenue)</option>
                      <option value="payout_settled">Payout Settled (+Paid)</option>
                      <option value="adjustment">Revenue Adjustment</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="tx-amount"
                      className="block text-[11px] font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1"
                    >
                      Amount (USD)
                    </label>
                    <input
                      id="tx-amount"
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={txAmountUsd}
                      onChange={(e) => setTxAmountUsd(e.target.value)}
                      placeholder="0.00"
                      className="w-full min-h-[40px] px-3 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs font-mono tabular-nums text-[#181D17] dark:text-[#EEF3EC]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="tx-date"
                      className="block text-[11px] font-semibold text-[#2B302A] dark:text-[#CBD5C8] mb-1"
                    >
                      Date
                    </label>
                    <input
                      id="tx-date"
                      type="date"
                      value={txDate}
                      onChange={(e) => setTxDate(e.target.value)}
                      className="w-full min-h-[40px] px-3 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs font-mono text-[#181D17] dark:text-[#EEF3EC]"
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={txDescription}
                    onChange={(e) => setTxDescription(e.target.value)}
                    placeholder="e.g. 4-day Bwindi cruiser charter for SIK-4821KL"
                    aria-label="Business entry description"
                    className="flex-1 min-h-[40px] px-3 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs text-[#181D17] dark:text-[#EEF3EC]"
                  />
                  <button
                    type="submit"
                    disabled={txSubmitting}
                    className="min-h-[40px] px-4 rounded-lg bg-[#2E502B] hover:bg-[#1F3A1D] disabled:opacity-60 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {txSubmitting ? 'Recording...' : 'Record Entry'}
                  </button>
                </div>
              </form>

              {/* Transaction History */}
              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-[#2B302A] dark:text-[#CBD5C8]">
                  Recorded Activity ({activeLedgerPartner.transactions?.length ?? 0})
                </h4>
                {!activeLedgerPartner.transactions || activeLedgerPartner.transactions.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#5A6657] dark:text-[#A4B2A0] border border-dashed border-[#DCE3D9] dark:border-[#2E382B] rounded-xl">
                    No business deals or payouts logged for this partner yet.
                  </p>
                ) : (
                  <div className="border border-[#DCE3D9] dark:border-[#2E382B] rounded-xl divide-y divide-[#EDF1EB] dark:divide-[#242D22]">
                    {activeLedgerPartner.transactions.map((tx) => (
                      <div
                        key={tx.id}
                        className="p-3.5 flex items-center justify-between gap-3 text-xs bg-white dark:bg-[#171D16]"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-[#181D17] dark:text-[#EEF3EC]">{tx.description}</p>
                          <p className="text-[11px] text-[#5A6657] dark:text-[#A4B2A0] mt-0.5 tabular-nums">
                            {formatDateLabel(tx.date)} ·{' '}
                            {tx.kind === 'booking_revenue'
                              ? 'Booking / Deal Revenue'
                              : tx.kind === 'payout_settled'
                              ? 'Payout Settled'
                              : 'Revenue Adjustment'}
                            {tx.recordedByEmail ? ` · By ${tx.recordedByEmail}` : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <span
                            className={`font-mono font-bold tabular-nums ${
                              tx.kind === 'payout_settled'
                                ? 'text-[#166534] dark:text-[#B8D8B0]'
                                : 'text-[#181D17] dark:text-[#EEF3EC]'
                            }`}
                          >
                            {tx.kind === 'payout_settled' ? 'Paid ' : '+'}
                            {formatMoney(tx.amountUsd, currency, currencyRates)}
                          </span>
                          <button
                            type="button"
                            onClick={() => onDeleteTransaction(activeLedgerPartner.id, tx.id)}
                            aria-label="Delete business entry"
                            className="p-1.5 rounded-lg border border-[#FECACA] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#2F1515] hover:bg-[#FEE2E2] text-[#991B1B] dark:text-[#FCA5A5] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
