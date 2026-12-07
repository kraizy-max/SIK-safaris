import {
  Activity,
  Ban,
  Building2,
  CalendarDays,
  CheckCircle2,
  Copy,
  DollarSign,
  KeyRound,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  Palmtree,
  Pencil,
  Phone,
  Plus,
  QrCode,
  Search,
  Send,
  ShieldAlert,
  Star,
  Trash2,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { formatMoney, formatWhatsAppHref } from '../data/safariData';
import {
  ContactInquiry,
  CurrencyCode,
  DirectChatMessage,
  IncomingEvent,
  OrganizerStatus,
  OrganizerTripOffer,
  RegisteredAccount,
  SafariTicket,
  TripBooking,
  TripOrganizer,
  TripReview,
} from '../types/safari';

interface OwnerOrganizersModalProps {
  isOpen: boolean;
  organizers: TripOrganizer[];
  offers: OrganizerTripOffer[];
  events: IncomingEvent[];
  bookings: TripBooking[];
  tickets: SafariTicket[];
  accounts?: RegisteredAccount[];
  chatMessages?: DirectChatMessage[];
  inquiries?: ContactInquiry[];
  reviews?: TripReview[];
  initialFocusOrgId?: string | null;
  currency: CurrencyCode;
  currencyRates: Record<CurrencyCode, number>;
  onSaveOrganizer: (payload: {
    id?: string;
    businessName: string;
    contactPerson: string;
    email: string;
    phone: string;
    whatsapp?: string;
    country?: string;
    location?: string;
    commissionRatePct?: number;
    status?: OrganizerStatus;
    notes?: string;
    password?: string;
  }) => Promise<void>;
  onApproveOrganizer: (
    id: string,
    payload?: {
      businessName?: string;
      contactPerson?: string;
      phone?: string;
      whatsapp?: string;
      country?: string;
      location?: string;
      commissionRatePct?: number;
      notes?: string;
      password?: string;
    }
  ) => Promise<void>;
  onKickOrganizer: (id: string, reason?: string) => Promise<void>;
  onDeleteOrganizer: (id: string) => Promise<void>;
  onSetInviteCode?: (organizerId: string, inviteCode?: string) => Promise<void>;
  onRecordCommission?: (
    organizerId: string,
    payload: { amountUsd: number; method: string; reference?: string; note?: string }
  ) => Promise<void>;
  onManageViolation?: (
    organizerId: string,
    payload: {
      action: 'add' | 'resolve' | 'clear_alert';
      reason?: string;
      tripTitle?: string;
      violationId?: string;
    }
  ) => Promise<void>;
  onSendOrganizerMessage?: (
    organizerId: string,
    payload: { text: string; violationId?: string }
  ) => Promise<void>;
  onMarkOrgChatRead?: (organizerEmail: string) => void;
  onDeleteOffer?: (id: string) => Promise<void>;
  onDeleteEvent?: (id: string) => Promise<void>;
  onAuthorizeOffer?: (id: string, decision: 'approved' | 'rejected') => Promise<void>;
  onAuthorizeEvent?: (id: string, decision: 'approved' | 'rejected') => Promise<void>;
  onConfirmBooking?: (id: string) => Promise<void>;
  onConnectAdventure?: (payload: {
    inquiryId?: string;
    organizerId?: string;
    travelerEmail: string;
    travelerName?: string;
    tripTitle?: string;
    introNote?: string;
  }) => Promise<void>;
  onClose: () => void;
}

export function OwnerOrganizersModal({
  isOpen,
  organizers,
  offers,
  events,
  bookings,
  tickets,
  accounts = [],
  chatMessages = [],
  inquiries = [],
  reviews = [],
  initialFocusOrgId,
  currency,
  currencyRates,
  onSaveOrganizer,
  onApproveOrganizer,
  onKickOrganizer,
  onDeleteOrganizer,
  onSetInviteCode,
  onRecordCommission,
  onManageViolation,
  onSendOrganizerMessage,
  onMarkOrgChatRead,
  onDeleteOffer,
  onDeleteEvent,
  onAuthorizeOffer,
  onAuthorizeEvent,
  onConfirmBooking,
  onConnectAdventure,
  onClose,
}: OwnerOrganizersModalProps) {
  const [activeTab, setActiveTab] = useState<'pending' | 'all' | 'track' | 'add'>('pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | OrganizerStatus>('all');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Selected organiser for Track Work or Inline Approval Edit
  const [trackingOrgId, setTrackingOrgId] = useState<string>('');
  const [approvingOrgId, setApprovingOrgId] = useState<string | null>(null);
  const [appBusinessName, setAppBusinessName] = useState('');
  const [appContactPerson, setAppContactPerson] = useState('');
  const [appPhone, setAppPhone] = useState('');
  const [appWhatsapp, setAppWhatsapp] = useState('');
  const [appCountry, setAppCountry] = useState('Uganda');
  const [appLocation, setAppLocation] = useState('');
  const [appCommission, setAppCommission] = useState('10');
  const [appNotes, setAppNotes] = useState('');
  const [appPassword, setAppPassword] = useState('');

  // Kick / Delete confirmations
  const [kickingOrgId, setKickingOrgId] = useState<string | null>(null);
  const [kickReason, setKickReason] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [authorizingItemId, setAuthorizingItemId] = useState<string | null>(null);

  // In-site direct chat, invite code, commission payouts, and violations state
  const [chatOrgId, setChatOrgId] = useState<string | null>(null);
  const [inlineChatText, setInlineChatText] = useState('');
  const [sendingInlineChat, setSendingInlineChat] = useState(false);
  const [trackChatInput, setTrackChatInput] = useState('');
  const [inviteInput, setInviteInput] = useState('');
  const [savingInvite, setSavingInvite] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const [commAmount, setCommAmount] = useState('');
  const [commMethod, setCommMethod] = useState('MTN MoMo');
  const [commRef, setCommRef] = useState('');
  const [commNote, setCommNote] = useState('');
  const [savingComm, setSavingComm] = useState(false);

  const [newViolationReason, setNewViolationReason] = useState('');
  const [newViolationTrip, setNewViolationTrip] = useState('');
  const [savingViolation, setSavingViolation] = useState(false);
  const [warnDrafts, setWarnDrafts] = useState<Record<string, string>>({});
  const [advConnectNotes, setAdvConnectNotes] = useState<Record<string, string>>({});
  const [connectingInquiryId, setConnectingInquiryId] = useState<string | null>(null);

  // Add / Edit Organiser form
  const [editId, setEditId] = useState<string | undefined>(undefined);
  const [formBusinessName, setFormBusinessName] = useState('');
  const [formContactPerson, setFormContactPerson] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formWhatsapp, setFormWhatsapp] = useState('');
  const [formCountry, setFormCountry] = useState('Uganda');
  const [formLocation, setFormLocation] = useState('');
  const [formCommission, setFormCommission] = useState('10');
  const [formStatus, setFormStatus] = useState<OrganizerStatus>('approved');
  const [formNotes, setFormNotes] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [savingForm, setSavingForm] = useState(false);

  const pendingOrganizers = organizers.filter((o) => o.status === 'pending');
  const approvedOrganizers = organizers.filter((o) => o.status === 'approved');
  const kickedOrganizers = organizers.filter((o) => o.status === 'kicked');
  const pendingOffers = offers.filter(
    (o) => o.organizerId && (!o.approvalStatus || o.approvalStatus === 'pending')
  );
  const pendingEvents = events.filter(
    (ev) => ev.organizerId && (!ev.approvalStatus || ev.approvalStatus === 'pending')
  );

  const hasViolationAlert = (org: TripOrganizer) =>
    Boolean(org.hasUnreadViolation || (org.violations ?? []).some((v) => !v.resolved));
  const anyViolationAlert = organizers.some(hasViolationAlert);

  const getUnreadOrgChatCount = (org: TripOrganizer) => {
    const emailLower = org.email.toLowerCase();
    return chatMessages.filter(
      (m) =>
        m.clientEmail.toLowerCase() === emailLower &&
        m.senderRole !== 'owner' &&
        !m.readByOwner
    ).length;
  };

  useEffect(() => {
    if (!isOpen) return;
    setNotice(null);
    setKickingOrgId(null);
    setKickReason('');
    setConfirmDeleteId(null);
    setApprovingOrgId(null);
    setChatOrgId(null);
    if (initialFocusOrgId && organizers.some((o) => o.id === initialFocusOrgId)) {
      setTrackingOrgId(initialFocusOrgId);
      setActiveTab('track');
    } else if (pendingOrganizers.length > 0) {
      setActiveTab('pending');
    } else {
      setActiveTab('all');
    }
    if (!initialFocusOrgId && !trackingOrgId && organizers.length > 0) {
      setTrackingOrgId(organizers[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialFocusOrgId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const currentTrackedOrg = organizers.find((o) => o.id === trackingOrgId) ?? organizers[0] ?? null;
  const currentChatOrg = chatOrgId ? organizers.find((o) => o.id === chatOrgId) ?? null : null;

  useEffect(() => {
    setInviteInput(currentTrackedOrg?.inviteCode ?? '');
    setCopiedCode(false);
  }, [currentTrackedOrg?.id, currentTrackedOrg?.inviteCode]);

  useEffect(() => {
    if (!isOpen || !onMarkOrgChatRead) return;
    if (currentChatOrg && getUnreadOrgChatCount(currentChatOrg) > 0) {
      onMarkOrgChatRead(currentChatOrg.email);
    } else if (activeTab === 'track' && currentTrackedOrg && getUnreadOrgChatCount(currentTrackedOrg) > 0) {
      onMarkOrgChatRead(currentTrackedOrg.email);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, chatOrgId, activeTab, currentTrackedOrg?.id, chatMessages.length]);

  if (!isOpen) return null;

  const getOrgStats = (org: TripOrganizer) => {
    const orgEmailLower = org.email.toLowerCase();
    const orgOffers = offers.filter(
      (o) => o.organizerId === org.id || o.organizerEmail?.toLowerCase() === orgEmailLower
    );
    const orgEvents = events.filter(
      (ev) => ev.organizerId === org.id || ev.organizerEmail?.toLowerCase() === orgEmailLower
    );
    const orgBookings = bookings.filter(
      (b) => b.organizerId === org.id || b.organizerEmail?.toLowerCase() === orgEmailLower
    );
    const orgTickets = tickets.filter(
      (t) => t.organizerId === org.id || t.organizerEmail?.toLowerCase() === orgEmailLower
    );
    const orgClients = accounts.filter((a) => a.invitedByOrganizerId === org.id);
    const orgReviews = reviews.filter(
      (r) =>
        r.organizerId === org.id ||
        (r.organizerName && r.organizerName.toLowerCase() === org.businessName.toLowerCase())
    );
    const confirmedBookings = orgBookings.filter((b) => b.status === 'Confirmed');
    const grossConfirmedUsd = confirmedBookings.reduce((sum, b) => sum + (b.totalUsd || 0), 0);
    const commissionEarnedUsd = Math.round(grossConfirmedUsd * (org.commissionRatePct || 0)) / 100;
    const commissionCollectedUsd = Number(org.commissionCollectedUsd ?? 0);
    const commissionDueUsd = Math.max(0, Math.round((commissionEarnedUsd - commissionCollectedUsd) * 100) / 100);
    return {
      orgOffers,
      orgEvents,
      orgBookings,
      orgTickets,
      orgClients,
      orgReviews,
      confirmedBookings,
      grossConfirmedUsd,
      commissionEarnedUsd,
      commissionCollectedUsd,
      commissionDueUsd,
    };
  };

  const inspectOrganizerDashboard = (org: TripOrganizer) => {
    setTrackingOrgId(org.id);
    setActiveTab('track');
    setNotice(null);
  };

  const handleOpenInlineChat = (org: TripOrganizer) => {
    setChatOrgId((prev) => (prev === org.id ? null : org.id));
    setInlineChatText('');
    if (onMarkOrgChatRead && getUnreadOrgChatCount(org) > 0) {
      onMarkOrgChatRead(org.email);
    }
  };

  const handleSendDirectMessage = async (
    org: TripOrganizer,
    text: string,
    clearFn: () => void,
    violationId?: string
  ) => {
    const clean = text.trim();
    if (!clean || !onSendOrganizerMessage || sendingInlineChat) return;
    setSendingInlineChat(true);
    try {
      await onSendOrganizerMessage(org.id, { text: clean, violationId });
      clearFn();
      setNotice({
        type: 'success',
        text: violationId
          ? `Sent rule violation warning message to ${org.businessName}.`
          : `Sent in-site message to ${org.businessName}.`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not send message to organiser.',
      });
    } finally {
      setSendingInlineChat(false);
    }
  };

  const handleGenerateInviteCode = async (org: TripOrganizer, custom?: string) => {
    if (!onSetInviteCode || savingInvite) return;
    setSavingInvite(true);
    setNotice(null);
    try {
      await onSetInviteCode(org.id, custom?.trim() || undefined);
      setNotice({
        type: 'success',
        text: `Updated invitation code for ${org.businessName}. They can now share it with clients.`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not update invitation code.',
      });
    } finally {
      setSavingInvite(false);
    }
  };

  const handleRecordCommissionSubmit = async (e: FormEvent, org: TripOrganizer) => {
    e.preventDefault();
    if (!onRecordCommission || savingComm) return;
    const amt = Number(commAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setNotice({ type: 'error', text: 'Enter a valid commission payout amount greater than 0.' });
      return;
    }
    setSavingComm(true);
    setNotice(null);
    try {
      await onRecordCommission(org.id, {
        amountUsd: amt,
        method: commMethod.trim() || 'MTN MoMo',
        reference: commRef.trim() || undefined,
        note: commNote.trim() || undefined,
      });
      setCommAmount('');
      setCommRef('');
      setCommNote('');
      setNotice({
        type: 'success',
        text: `Recorded USD ${amt.toFixed(2)} commission collected from ${org.businessName}.`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not record commission payment.',
      });
    } finally {
      setSavingComm(false);
    }
  };

  const handleAddViolationSubmit = async (e: FormEvent, org: TripOrganizer) => {
    e.preventDefault();
    if (!onManageViolation || savingViolation) return;
    if (newViolationReason.trim().length < 4) {
      setNotice({ type: 'error', text: 'Describe the rule violation clearly.' });
      return;
    }
    setSavingViolation(true);
    setNotice(null);
    try {
      await onManageViolation(org.id, {
        action: 'add',
        reason: newViolationReason.trim(),
        tripTitle: newViolationTrip.trim() || undefined,
      });
      setNewViolationReason('');
      setNewViolationTrip('');
      setNotice({
        type: 'success',
        text: `Flagged rule violation on ${org.businessName}. Red indicator is now active.`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not record violation.',
      });
    } finally {
      setSavingViolation(false);
    }
  };

  const openInlineApproval = (org: TripOrganizer) => {
    setApprovingOrgId(org.id);
    setAppBusinessName(org.businessName);
    setAppContactPerson(org.contactPerson);
    setAppPhone(org.phone);
    setAppWhatsapp(org.whatsapp ?? '');
    setAppCountry(org.country || 'Uganda');
    setAppLocation(org.location || '');
    setAppCommission(String(org.commissionRatePct ?? 10));
    setAppNotes(org.notes ?? '');
    setAppPassword('');
  };

  const openEditOrganiser = (org?: TripOrganizer) => {
    setEditId(org?.id);
    setFormBusinessName(org?.businessName ?? '');
    setFormContactPerson(org?.contactPerson ?? '');
    setFormEmail(org?.email ?? '');
    setFormPhone(org?.phone ?? '');
    setFormWhatsapp(org?.whatsapp ?? '');
    setFormCountry(org?.country || 'Uganda');
    setFormLocation(org?.location ?? '');
    setFormCommission(String(org?.commissionRatePct ?? 10));
    setFormStatus(org?.status ?? 'approved');
    setFormNotes(org?.notes ?? '');
    setFormPassword('');
    setActiveTab('add');
  };

  const handleApproveSubmit = async (e: FormEvent, orgId: string) => {
    e.preventDefault();
    if (busyId) return;
    setBusyId(orgId);
    setNotice(null);
    try {
      await onApproveOrganizer(orgId, {
        businessName: appBusinessName.trim(),
        contactPerson: appContactPerson.trim(),
        phone: appPhone.trim(),
        whatsapp: appWhatsapp.trim(),
        country: appCountry.trim() || 'Uganda',
        location: appLocation.trim(),
        commissionRatePct: Number(appCommission) || 10,
        notes: appNotes.trim(),
        password: appPassword.trim() || undefined,
      });
      setApprovingOrgId(null);
      setNotice({
        type: 'success',
        text: `Approved ${appBusinessName.trim()} — they can now sign in to access their Organiser Dashboard.`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not approve Trip Organiser.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleKickConfirm = async (org: TripOrganizer) => {
    if (busyId) return;
    setBusyId(org.id);
    setNotice(null);
    try {
      await onKickOrganizer(org.id, kickReason.trim() || undefined);
      setKickingOrgId(null);
      setKickReason('');
      setNotice({
        type: 'success',
        text: `Kicked out ${org.businessName}. Their dashboard access is blocked and their listings are hidden.`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not suspend Trip Organiser.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteConfirm = async (org: TripOrganizer) => {
    if (busyId) return;
    setBusyId(org.id);
    setNotice(null);
    try {
      await onDeleteOrganizer(org.id);
      setConfirmDeleteId(null);
      setNotice({
        type: 'success',
        text: `Permanently removed ${org.businessName} and their offers/events from the site.`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not remove Trip Organiser.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleAddOrEditSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (savingForm) return;
    setSavingForm(true);
    setNotice(null);
    try {
      await onSaveOrganizer({
        id: editId,
        businessName: formBusinessName.trim(),
        contactPerson: formContactPerson.trim(),
        email: formEmail.trim(),
        phone: formPhone.trim(),
        whatsapp: formWhatsapp.trim() || undefined,
        country: formCountry.trim() || 'Uganda',
        location: formLocation.trim(),
        commissionRatePct: Number(formCommission) || 10,
        status: formStatus,
        notes: formNotes.trim() || undefined,
        password: formPassword.trim() || undefined,
      });
      setNotice({
        type: 'success',
        text: editId
          ? `Updated Trip Organiser "${formBusinessName.trim()}".`
          : `Added Trip Organiser "${formBusinessName.trim()}".`,
      });
      setEditId(undefined);
      setActiveTab('all');
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not save Trip Organiser.',
      });
    } finally {
      setSavingForm(false);
    }
  };

  const filteredOrganizers = organizers.filter((org) => {
    if (statusFilter !== 'all' && org.status !== statusFilter) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      org.businessName.toLowerCase().includes(q) ||
      org.contactPerson.toLowerCase().includes(q) ||
      org.email.toLowerCase().includes(q) ||
      org.location.toLowerCase().includes(q) ||
      org.country.toLowerCase().includes(q)
    );
  });

  const trackedOrg = organizers.find((o) => o.id === trackingOrgId) ?? organizers[0] ?? null;
  const trackedStats = trackedOrg ? getOrgStats(trackedOrg) : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="owner-organizers-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#141A13]/60 backdrop-blur-xs overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-5xl max-h-[92vh] flex flex-col bg-white border border-[#DCE3D9] rounded-2xl shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="shrink-0 px-5 sm:px-6 py-4 border-b border-[#EDF1EB] bg-[#F8FAF7] flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[#5A6657]">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#2B302A] text-white text-[10px] font-bold uppercase tracking-wider">
                <Building2 className="w-3 h-3 text-[#B8D8B0]" aria-hidden="true" />
                <span>Owner Control</span>
              </span>
              <span className="tabular-nums">
                {approvedOrganizers.length} approved · {pendingOrganizers.length} pending ·{' '}
                {kickedOrganizers.length} kicked
              </span>
            </div>
            <h2
              id="owner-organizers-title"
              className="mt-1 font-display text-xl sm:text-2xl font-bold text-[#181D17]"
            >
              Trip Organisers
            </h2>
            <p className="text-xs text-[#5A6657]">
              Approve organiser requests by completing their info, track their trips, events, bookings &amp; tickets, or kick out rule violators.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Trip Organisers panel"
            className="p-2 rounded-xl text-[#5A6657] hover:text-[#181D17] hover:bg-[#EDF1EB] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="shrink-0 px-5 sm:px-6 py-3 border-b border-[#EDF1EB] bg-white flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('pending')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
              activeTab === 'pending'
                ? 'bg-[#2B302A] text-white shadow-xs'
                : 'bg-[#F8FAF7] border border-[#DCE3D9] text-[#3B4539] hover:bg-[#EDF1EB]'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span className="tabular-nums">Pending Requests ({pendingOrganizers.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
              activeTab === 'all'
                ? 'bg-[#2B302A] text-white shadow-xs'
                : 'bg-[#F8FAF7] border border-[#DCE3D9] text-[#3B4539] hover:bg-[#EDF1EB]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span className="tabular-nums">All Organisers ({organizers.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('track')}
            className={`relative inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
              activeTab === 'track'
                ? 'bg-[#2B302A] text-white shadow-xs'
                : 'bg-[#F8FAF7] border border-[#DCE3D9] text-[#3B4539] hover:bg-[#EDF1EB]'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Track Organiser Work</span>
            {anyViolationAlert && (
              <span
                className="w-2.5 h-2.5 rounded-full bg-[#DC2626] ring-2 ring-white shrink-0"
                title="Rule violation reported"
              />
            )}
          </button>
          <button
            type="button"
            onClick={() => openEditOrganiser()}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ml-auto ${
              activeTab === 'add'
                ? 'bg-[#2E502B] text-white shadow-xs'
                : 'bg-[#EDF6EB] border border-[#C7D8C2] text-[#14532D] hover:bg-[#DCEFD7]'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{editId ? 'Edit Organiser' : 'Add Organiser'}</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6 space-y-5">
          {notice && (
            <div
              role={notice.type === 'error' ? 'alert' : 'status'}
              className={`px-4 py-3 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
                notice.type === 'error'
                  ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                  : 'bg-[#EDF6EB] border-[#B8D8B0] text-[#14532D]'
              }`}
            >
              <span>{notice.text}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="p-1 rounded hover:bg-black/5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {(pendingOffers.length > 0 || pendingEvents.length > 0) &&
            (onAuthorizeOffer || onAuthorizeEvent) && (
              <div className="rounded-2xl border border-amber-300 bg-amber-50/70 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-amber-950">
                    Trips, Adventures &amp; Events Awaiting Your Authorization (
                    {pendingOffers.length + pendingEvents.length})
                  </p>
                  <span className="text-[11px] text-amber-900">
                    Hidden from travelers until you click Authorize.
                  </span>
                </div>
                <div className="space-y-2 max-h-52 overflow-y-auto">
                  {pendingOffers.map((o) => (
                    <div
                      key={o.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-white px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-[#181D17] truncate">
                          {o.title}{' '}
                          <span className="text-[10px] font-semibold uppercase text-[#2E502B]">
                            ({o.offerType})
                          </span>
                        </p>
                        <p className="text-[11px] text-[#5A6657] truncate">
                          By {o.organizerName} · {o.destination}, {o.country} · {o.durationLabel}
                        </p>
                      </div>
                      {onAuthorizeOffer && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={authorizingItemId === o.id}
                            onClick={async () => {
                              setAuthorizingItemId(o.id);
                              try {
                                await onAuthorizeOffer(o.id, 'approved');
                              } finally {
                                setAuthorizingItemId(null);
                              }
                            }}
                            className="min-h-[30px] px-3 rounded-lg bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                          >
                            {authorizingItemId === o.id ? '...' : 'Authorize'}
                          </button>
                          <button
                            type="button"
                            disabled={authorizingItemId === o.id}
                            onClick={async () => {
                              setAuthorizingItemId(o.id);
                              try {
                                await onAuthorizeOffer(o.id, 'rejected');
                              } finally {
                                setAuthorizingItemId(null);
                              }
                            }}
                            className="min-h-[30px] px-2.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                  {pendingEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-white px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-[#181D17] truncate">
                          {ev.title}{' '}
                          <span className="text-[10px] font-semibold uppercase text-[#2E502B]">
                            (Incoming {ev.eventType})
                          </span>
                        </p>
                        <p className="text-[11px] text-[#5A6657] truncate">
                          By {ev.organizerName || 'Trip Organiser'} · {ev.location} · {ev.eventDate}
                        </p>
                      </div>
                      {onAuthorizeEvent && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={authorizingItemId === ev.id}
                            onClick={async () => {
                              setAuthorizingItemId(ev.id);
                              try {
                                await onAuthorizeEvent(ev.id, 'approved');
                              } finally {
                                setAuthorizingItemId(null);
                              }
                            }}
                            className="min-h-[30px] px-3 rounded-lg bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                          >
                            {authorizingItemId === ev.id ? '...' : 'Authorize'}
                          </button>
                          <button
                            type="button"
                            disabled={authorizingItemId === ev.id}
                            onClick={async () => {
                              setAuthorizingItemId(ev.id);
                              try {
                                await onAuthorizeEvent(ev.id, 'rejected');
                              } finally {
                                setAuthorizingItemId(null);
                              }
                            }}
                            className="min-h-[30px] px-2.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

          {/* Inline In-Site Organiser Chat Drawer */}
          {currentChatOrg && (
            <div className="rounded-2xl border border-[#2E502B]/30 bg-[#F8FAF7] p-4 space-y-3 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <MessageSquare className="w-4 h-4 text-[#2E502B] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#181D17] truncate flex items-center gap-1.5">
                      <span>Direct In-Site Chat: {currentChatOrg.businessName}</span>
                      {hasViolationAlert(currentChatOrg) && (
                        <span
                          className="w-2 h-2 rounded-full bg-[#DC2626] shrink-0"
                          title="Rule violation reported"
                        />
                      )}
                    </p>
                    <p className="text-[11px] text-[#5A6657] truncate">
                      {currentChatOrg.contactPerson} · {currentChatOrg.email}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setChatOrgId(null)}
                  className="p-1.5 rounded-lg hover:bg-[#EDF1EB] text-[#5A6657] cursor-pointer"
                  aria-label="Close direct chat"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="max-h-48 overflow-y-auto space-y-2 rounded-xl border border-[#DCE3D9] bg-white p-3">
                {chatMessages
                  .filter(
                    (m) => m.clientEmail.toLowerCase() === currentChatOrg.email.toLowerCase()
                  )
                  .map((m) => (
                    <div
                      key={m.id}
                      className={`flex flex-col max-w-[85%] rounded-xl px-3 py-2 text-xs ${
                        m.senderRole === 'owner'
                          ? 'ml-auto bg-[#2E502B] text-white'
                          : 'bg-[#F8FAF7] border border-[#DCE3D9] text-[#181D17]'
                      }`}
                    >
                      <span className="text-[10px] opacity-75 font-semibold">
                        {m.senderRole === 'owner' ? 'You (Owner)' : m.clientName || currentChatOrg.businessName}
                      </span>
                      <p className="mt-0.5 whitespace-pre-wrap">{m.text}</p>
                    </div>
                  ))}
                {chatMessages.filter(
                  (m) => m.clientEmail.toLowerCase() === currentChatOrg.email.toLowerCase()
                ).length === 0 && (
                  <p className="text-[11px] text-[#5A6657] text-center py-3">
                    No in-site messages yet. Send a message below to reach {currentChatOrg.businessName} directly inside SIK Safaris.
                  </p>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSendDirectMessage(currentChatOrg, inlineChatText, () =>
                    setInlineChatText('')
                  );
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={inlineChatText}
                  onChange={(e) => setInlineChatText(e.target.value)}
                  placeholder={`Message ${currentChatOrg.businessName} directly on the site...`}
                  className="flex-1 min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                />
                <button
                  type="submit"
                  disabled={sendingInlineChat || !inlineChatText.trim()}
                  className="inline-flex items-center gap-1 min-h-[38px] px-4 rounded-xl bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send</span>
                </button>
              </form>
            </div>
          )}

          {/* TAB 1: PENDING REQUESTS */}
          {activeTab === 'pending' && (
            <div className="space-y-4">
              {pendingOrganizers.length === 0 ? (
                <div className="py-10 px-4 text-center rounded-2xl border border-dashed border-[#DCE3D9] bg-[#F8FAF7] space-y-2">
                  <CheckCircle2 className="w-7 h-7 text-[#2E502B] mx-auto" />
                  <p className="text-sm font-semibold text-[#181D17]">
                    No pending Trip Organiser applications right now.
                  </p>
                  <p className="text-xs text-[#5A6657]">
                    When someone submits the Trip Organiser option in Sign In, you&apos;ll get notified here to fill/verify their info and approve them.
                  </p>
                </div>
              ) : (
                pendingOrganizers.map((org) => {
                  const isApproving = approvingOrgId === org.id;
                  const wa = formatWhatsAppHref(org.whatsapp || org.phone);
                  return (
                    <div
                      key={org.id}
                      className="rounded-2xl border border-[#C7D8C2] bg-[#F8FAF7] p-4 space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2 py-0.5 rounded-md bg-[#FEF3C7] border border-[#FDE68A] text-[#92400E] text-[10px] font-bold uppercase">
                              Pending Approval
                            </span>
                            <h3 className="font-display text-base font-bold text-[#181D17]">
                              {org.businessName}
                            </h3>
                          </div>
                          <p className="text-xs text-[#3B4539]">
                            Contact: <strong>{org.contactPerson}</strong> · {org.email} ·{' '}
                            <span className="font-mono">{org.phone}</span>
                          </p>
                          <p className="text-xs text-[#5A6657] flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-[#2E502B]" />
                            <span>
                              {org.location}, {org.country}
                            </span>
                          </p>
                          {org.notes && (
                            <p className="text-xs text-[#2B302A] bg-white border border-[#DCE3D9] rounded-xl p-2.5 mt-1.5">
                              {org.notes}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                          {onSendOrganizerMessage && (
                            <button
                              type="button"
                              onClick={() => handleOpenInlineChat(org)}
                              aria-label={`Chat in-site with ${org.businessName}`}
                              title="Chat in-site with organiser"
                              className="relative inline-flex items-center justify-center min-h-[36px] min-w-[36px] rounded-xl border border-[#DCE3D9] bg-white hover:bg-[#EDF1EB] text-[#2E502B] cursor-pointer"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {wa && (
                            <a
                              href={wa}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-xl border border-[#B8D8B0] bg-white text-xs font-semibold text-[#14532D]"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>WhatsApp</span>
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              isApproving ? setApprovingOrgId(null) : openInlineApproval(org)
                            }
                            className="inline-flex items-center gap-1.5 min-h-[36px] px-4 rounded-xl bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-xs font-semibold cursor-pointer"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>{isApproving ? 'Close Approval Form' : 'Review Info & Approve'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteConfirm(org)}
                            className="min-h-[36px] px-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-xs font-semibold text-[#991B1B] cursor-pointer"
                          >
                            Decline
                          </button>
                        </div>
                      </div>

                      {isApproving && (
                        <form
                          onSubmit={(e) => handleApproveSubmit(e, org.id)}
                          className="pt-3 border-t border-[#DCE3D9] space-y-3"
                        >
                          <p className="text-xs font-semibold text-[#1F3A1D]">
                            Complete or verify this organiser&apos;s information before granting Organiser Dashboard access:
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <div>
                              <label className="block text-[11px] font-semibold text-[#2B302A] mb-1">
                                Business / Organiser Name
                              </label>
                              <input
                                type="text"
                                value={appBusinessName}
                                onChange={(e) => setAppBusinessName(e.target.value)}
                                className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-[#2B302A] mb-1">
                                Contact Person
                              </label>
                              <input
                                type="text"
                                value={appContactPerson}
                                onChange={(e) => setAppContactPerson(e.target.value)}
                                className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-[#2B302A] mb-1">
                                Phone
                              </label>
                              <input
                                type="tel"
                                value={appPhone}
                                onChange={(e) => setAppPhone(e.target.value)}
                                className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs font-mono"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-[#2B302A] mb-1">
                                WhatsApp
                              </label>
                              <input
                                type="tel"
                                value={appWhatsapp}
                                onChange={(e) => setAppWhatsapp(e.target.value)}
                                className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs font-mono"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-[#2B302A] mb-1">
                                Country
                              </label>
                              <input
                                type="text"
                                value={appCountry}
                                onChange={(e) => setAppCountry(e.target.value)}
                                className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-[#2B302A] mb-1">
                                City / Location
                              </label>
                              <input
                                type="text"
                                value={appLocation}
                                onChange={(e) => setAppLocation(e.target.value)}
                                className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-[#2B302A] mb-1">
                                Commission %
                              </label>
                              <input
                                type="number"
                                min={0}
                                max={100}
                                value={appCommission}
                                onChange={(e) => setAppCommission(e.target.value)}
                                className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs font-mono"
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <label className="block text-[11px] font-semibold text-[#2B302A] mb-1">
                                Optional Password Override (leave blank to keep applicant&apos;s password)
                              </label>
                              <input
                                type="text"
                                value={appPassword}
                                onChange={(e) => setAppPassword(e.target.value)}
                                placeholder="Leave blank to keep submitted password"
                                className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                              />
                            </div>
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-[#2B302A] mb-1">
                              Owner Verification Notes
                            </label>
                            <input
                              type="text"
                              value={appNotes}
                              onChange={(e) => setAppNotes(e.target.value)}
                              className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                            />
                          </div>
                          <div className="flex justify-end">
                            <button
                              type="submit"
                              disabled={busyId === org.id}
                              className="min-h-[40px] px-5 rounded-xl bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                            >
                              {busyId === org.id
                                ? 'Approving...'
                                : 'Approve & Grant Organiser Dashboard Access'}
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 2: ALL ORGANISERS */}
          {activeTab === 'all' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-[#5A6657] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search organiser name, contact, email, or city..."
                    className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-xs"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#EDF1EB]">
                  {(['all', 'approved', 'pending', 'kicked'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                        statusFilter === st ? 'bg-white text-[#181D17] shadow-2xs' : 'text-[#5A6657]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {filteredOrganizers.length === 0 ? (
                <div className="py-10 text-center rounded-2xl border border-dashed border-[#DCE3D9] bg-[#F8FAF7] text-xs text-[#5A6657]">
                  No Trip Organisers match this filter.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredOrganizers.map((org) => {
                    const stats = getOrgStats(org);
                    const wa = formatWhatsAppHref(org.whatsapp || org.phone);
                    const hasFlag = hasViolationAlert(org);
                    const unreadChat = getUnreadOrgChatCount(org);
                    return (
                      <div
                        key={org.id}
                        onClick={() => inspectOrganizerDashboard(org)}
                        className={`rounded-2xl border p-4 space-y-3 cursor-pointer transition-colors ${
                          org.status === 'kicked'
                            ? 'border-[#FECACA] bg-[#FEF2F2]/40 hover:bg-[#FEF2F2]/60'
                            : hasFlag
                            ? 'border-[#FCA5A5] bg-[#FEF2F2]/25 hover:bg-[#FEF2F2]/40'
                            : 'border-[#DCE3D9] bg-white hover:bg-[#F8FAF7]'
                        }`}
                      >
                        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              {hasFlag && (
                                <span
                                  className="w-2.5 h-2.5 rounded-full bg-[#DC2626] shrink-0"
                                  title="Rule violation alert"
                                />
                              )}
                              <h3 className="font-display text-base font-bold text-[#181D17]">
                                {org.businessName}
                              </h3>
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                                  org.status === 'approved'
                                    ? 'bg-[#EDF6EB] text-[#14532D]'
                                    : org.status === 'pending'
                                    ? 'bg-[#FEF3C7] text-[#92400E]'
                                    : 'bg-[#FEE2E2] text-[#991B1B]'
                                }`}
                              >
                                {org.status}
                              </span>
                              {hasFlag && (
                                <span className="px-2 py-0.5 rounded-md bg-[#FEE2E2] border border-[#FECACA] text-[10px] font-bold uppercase text-[#991B1B]">
                                  Rule Violation
                                </span>
                              )}
                              <span className="text-[11px] font-semibold text-[#5A6657] tabular-nums">
                                {org.commissionRatePct}% fee
                              </span>
                              {org.inviteCode && (
                                <span className="px-2 py-0.5 rounded-md bg-[#EDF6EB] border border-[#C7D8C2] text-[10px] font-mono font-bold text-[#14532D]">
                                  Code: {org.inviteCode}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[#3B4539]">
                              {org.contactPerson} · {org.email} ·{' '}
                              <span className="font-mono">{org.phone}</span> · {org.location},{' '}
                              {org.country}
                            </p>
                            <p className="text-[11px] font-semibold text-[#2E502B] tabular-nums">
                              Tap card to open dashboard: {stats.orgOffers.length} Trips ·{' '}
                              {stats.orgEvents.length} Events · {stats.orgBookings.length} Bookings ·{' '}
                              {stats.orgTickets.length} Tickets · {stats.orgClients.length} Invited Clients · Commission Due:{' '}
                              {formatMoney(stats.commissionDueUsd, currency, currencyRates)}
                            </p>
                            {org.status === 'kicked' && org.kickedReason && (
                              <p className="text-xs font-semibold text-[#991B1B] flex items-center gap-1">
                                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                                <span>Kicked reason: {org.kickedReason}</span>
                              </p>
                            )}
                          </div>

                          <div
                            className="flex flex-wrap items-center gap-1.5 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => inspectOrganizerDashboard(org)}
                              className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg bg-[#2B302A] hover:bg-[#1E221D] text-white text-xs font-semibold cursor-pointer"
                            >
                              <Activity className="w-3.5 h-3.5 text-[#B8D8B0]" />
                              <span>Inspect Dashboard</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditOrganiser(org)}
                              className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg border border-[#DCE3D9] hover:bg-[#EDF1EB] text-xs font-semibold cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                            {org.status !== 'approved' && (
                              <button
                                type="button"
                                disabled={busyId === org.id}
                                onClick={async () => {
                                  setBusyId(org.id);
                                  try {
                                    await onApproveOrganizer(org.id);
                                    setNotice({
                                      type: 'success',
                                      text: `Approved / reinstated ${org.businessName}.`,
                                    });
                                  } finally {
                                    setBusyId(null);
                                  }
                                }}
                                className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg bg-[#2E502B] text-white text-xs font-semibold cursor-pointer"
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>{org.status === 'kicked' ? 'Reinstate' : 'Approve'}</span>
                              </button>
                            )}
                            {org.status !== 'kicked' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setKickingOrgId((prev) => (prev === org.id ? null : org.id));
                                  setKickReason('');
                                }}
                                className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg border border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-xs font-semibold text-[#991B1B] cursor-pointer"
                              >
                                <Ban className="w-3.5 h-3.5" />
                                <span>Kick Out</span>
                              </button>
                            )}
                            {onSendOrganizerMessage && (
                              <button
                                type="button"
                                onClick={() => handleOpenInlineChat(org)}
                                aria-label={`In-site chat with ${org.businessName}`}
                                title="In-site chat with organiser"
                                className="relative inline-flex items-center justify-center min-h-[34px] min-w-[34px] rounded-lg border border-[#DCE3D9] bg-white hover:bg-[#EDF1EB] text-[#2E502B] cursor-pointer"
                              >
                                <MessageSquare className="w-3.5 h-3.5" />
                                {unreadChat > 0 && (
                                  <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#DC2626] ring-2 ring-white" />
                                )}
                              </button>
                            )}
                            {wa && (
                              <a
                                href={wa}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`WhatsApp ${org.businessName}`}
                                title="WhatsApp organiser"
                                className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg border border-[#B8D8B0] bg-[#EDF6EB] text-xs font-semibold text-[#14532D]"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDeleteId((prev) => (prev === org.id ? null : org.id))
                              }
                              aria-label={`Remove ${org.businessName}`}
                              className="p-2 rounded-lg border border-[#FECACA] bg-white hover:bg-[#FEF2F2] text-[#991B1B] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {kickingOrgId === org.id && (
                          <div className="p-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] flex flex-col sm:flex-row sm:items-center gap-2 text-xs">
                            <input
                              type="text"
                              value={kickReason}
                              onChange={(e) => setKickReason(e.target.value)}
                              placeholder="Reason for kicking out (e.g. Violated booking rules / fake listing)..."
                              className="flex-1 min-h-[36px] px-3 rounded-lg border border-[#FECACA] bg-white text-xs"
                            />
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={busyId === org.id}
                                onClick={() => handleKickConfirm(org)}
                                className="min-h-[36px] px-3.5 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] text-white font-semibold cursor-pointer"
                              >
                                Confirm Kick Out
                              </button>
                              <button
                                type="button"
                                onClick={() => setKickingOrgId(null)}
                                className="min-h-[36px] px-2.5 rounded-lg border border-[#DCE3D9] bg-white font-semibold cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}

                        {confirmDeleteId === org.id && (
                          <div className="p-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-[#991B1B]">
                              Permanently delete {org.businessName} and all their offers &amp; events?
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="min-h-[34px] px-3 rounded-lg border border-[#DCE3D9] bg-white font-semibold cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={busyId === org.id}
                                onClick={() => handleDeleteConfirm(org)}
                                className="min-h-[34px] px-3 rounded-lg bg-[#991B1B] text-white font-semibold cursor-pointer"
                              >
                                Delete Permanently
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: TRACK ORGANISER WORK */}
          {activeTab === 'track' && (
            <div className="space-y-5">
              {organizers.length === 0 ? (
                <div className="py-10 text-center rounded-2xl border border-dashed border-[#DCE3D9] bg-[#F8FAF7] text-xs text-[#5A6657]">
                  No Trip Organisers registered yet.
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 flex-1 min-w-[240px]">
                      <label className="text-xs font-semibold text-[#2B302A] whitespace-nowrap">
                        Inspect Organiser:
                      </label>
                      <select
                        value={trackedOrg?.id ?? ''}
                        onChange={(e) => setTrackingOrgId(e.target.value)}
                        className="flex-1 max-w-md min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-xs font-semibold"
                      >
                        {organizers.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.businessName} ({o.status}) — {o.location}
                          </option>
                        ))}
                      </select>
                    </div>
                    {trackedOrg && trackedOrg.status !== 'kicked' && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('all');
                          setKickingOrgId(trackedOrg.id);
                        }}
                        className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-xs font-semibold text-[#991B1B] cursor-pointer"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        <span>Kick Out Organiser</span>
                      </button>
                    )}
                  </div>

                  {trackedOrg && trackedStats && (
                    <div className="space-y-5">
                      {/* Organiser Identity & Quick Actions Bar */}
                      <div className="rounded-2xl border border-[#DCE3D9] bg-[#F8FAF7] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {hasViolationAlert(trackedOrg) && (
                              <span
                                className="w-2.5 h-2.5 rounded-full bg-[#DC2626] shrink-0"
                                title="Rule violation reported"
                              />
                            )}
                            <h3 className="font-display text-lg font-bold text-[#181D17]">
                              {trackedOrg.businessName}
                            </h3>
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                                trackedOrg.status === 'approved'
                                  ? 'bg-[#EDF6EB] text-[#14532D]'
                                  : trackedOrg.status === 'pending'
                                  ? 'bg-[#FEF3C7] text-[#92400E]'
                                  : 'bg-[#FEE2E2] text-[#991B1B]'
                              }`}
                            >
                              {trackedOrg.status}
                            </span>
                          </div>
                          <p className="text-xs text-[#4C5849]">
                            {trackedOrg.contactPerson} · {trackedOrg.email} · {trackedOrg.phone} ·{' '}
                            {trackedOrg.location}, {trackedOrg.country}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {onSendOrganizerMessage && (
                            <button
                              type="button"
                              onClick={() => handleOpenInlineChat(trackedOrg)}
                              aria-label={`In-site chat with ${trackedOrg.businessName}`}
                              title="In-site chat with organiser"
                              className="relative inline-flex items-center justify-center min-h-[36px] min-w-[36px] rounded-xl border border-[#DCE3D9] bg-white hover:bg-[#EDF1EB] text-[#2E502B] cursor-pointer"
                            >
                              <MessageSquare className="w-4 h-4" />
                            </button>
                          )}
                          {formatWhatsAppHref(trackedOrg.whatsapp || trackedOrg.phone) && (
                            <a
                              href={formatWhatsAppHref(trackedOrg.whatsapp || trackedOrg.phone)!}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`WhatsApp ${trackedOrg.businessName}`}
                              title="WhatsApp organiser"
                              className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] rounded-xl border border-[#B8D8B0] bg-[#EDF6EB] text-[#14532D]"
                            >
                              <MessageCircle className="w-4 h-4" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditOrganiser(trackedOrg)}
                            className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-xl border border-[#DCE3D9] bg-white hover:bg-[#EDF1EB] text-xs font-semibold cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                        </div>
                      </div>

                      {/* 6-Card Dashboard Snapshot KPIs */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                        <div className="rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] p-3">
                          <span className="text-[11px] font-semibold text-[#5A6657] flex items-center gap-1">
                            <Palmtree className="w-3.5 h-3.5 text-[#2E502B]" />
                            <span>Trips &amp; Offers</span>
                          </span>
                          <p className="mt-1 font-display text-xl font-bold text-[#181D17] tabular-nums">
                            {trackedStats.orgOffers.length}
                          </p>
                        </div>
                        <div className="rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] p-3">
                          <span className="text-[11px] font-semibold text-[#5A6657] flex items-center gap-1">
                            <CalendarDays className="w-3.5 h-3.5 text-[#2E502B]" />
                            <span>Events</span>
                          </span>
                          <p className="mt-1 font-display text-xl font-bold text-[#181D17] tabular-nums">
                            {trackedStats.orgEvents.length}
                          </p>
                        </div>
                        <div className="rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] p-3">
                          <span className="text-[11px] font-semibold text-[#5A6657] flex items-center gap-1">
                            <Users className="w-3.5 h-3.5 text-[#2E502B]" />
                            <span>Bookings</span>
                          </span>
                          <p className="mt-1 font-display text-xl font-bold text-[#181D17] tabular-nums">
                            {trackedStats.orgBookings.length}
                          </p>
                        </div>
                        <div className="rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] p-3">
                          <span className="text-[11px] font-semibold text-[#5A6657] flex items-center gap-1">
                            <QrCode className="w-3.5 h-3.5 text-[#2E502B]" />
                            <span>Tickets Issued</span>
                          </span>
                          <p className="mt-1 font-display text-xl font-bold text-[#181D17] tabular-nums">
                            {trackedStats.orgTickets.length}
                          </p>
                        </div>
                        <div className="rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] p-3">
                          <span className="text-[11px] font-semibold text-[#5A6657] flex items-center gap-1">
                            <KeyRound className="w-3.5 h-3.5 text-[#2E502B]" />
                            <span>Invited Clients</span>
                          </span>
                          <p className="mt-1 font-display text-xl font-bold text-[#181D17] tabular-nums">
                            {trackedStats.orgClients.length}
                          </p>
                        </div>
                        <div className="rounded-xl border border-[#C7D8C2] bg-[#EDF6EB] p-3">
                          <span className="text-[11px] font-semibold text-[#14532D] flex items-center gap-1">
                            <Wallet className="w-3.5 h-3.5 text-[#2E502B]" />
                            <span>Commission Due</span>
                          </span>
                          <p className="mt-1 font-display text-lg font-bold text-[#14532D] tabular-nums">
                            {formatMoney(trackedStats.commissionDueUsd, currency, currencyRates)}
                          </p>
                        </div>
                      </div>

                      {/* Invitation Code & Commission Control Row */}
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {/* Invitation Code Generator */}
                        <div className="rounded-2xl border border-[#DCE3D9] bg-white p-4 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="font-display text-sm font-bold text-[#181D17] flex items-center gap-1.5">
                              <KeyRound className="w-4 h-4 text-[#2E502B]" />
                              <span>Organiser Invitation Code</span>
                            </h4>
                            {trackedOrg.inviteCode && (
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard?.writeText(trackedOrg.inviteCode!);
                                  setCopiedCode(true);
                                  window.setTimeout(() => setCopiedCode(false), 1800);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EDF6EB] border border-[#C7D8C2] text-[11px] font-mono font-bold text-[#14532D] cursor-pointer"
                              >
                                <Copy className="w-3 h-3" />
                                <span>{copiedCode ? 'Copied!' : trackedOrg.inviteCode}</span>
                              </button>
                            )}
                          </div>
                          <p className="text-[11px] text-[#5A6657]">
                            Give this code or word to {trackedOrg.businessName}. Clients who enter it when signing in or signing up will appear in this organiser&apos;s Invited Clients list, while you still see all clients on the site.
                          </p>
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              value={inviteInput}
                              onChange={(e) => setInviteInput(e.target.value.toUpperCase())}
                              placeholder="Custom word or code (e.g. RIFT2027)"
                              className="flex-1 min-w-[160px] min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] text-xs font-mono uppercase"
                            />
                            {onSetInviteCode && (
                              <>
                                <button
                                  type="button"
                                  disabled={savingInvite || !inviteInput.trim()}
                                  onClick={() => handleGenerateInviteCode(trackedOrg, inviteInput)}
                                  className="min-h-[38px] px-3.5 rounded-xl bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                                >
                                  Save Code
                                </button>
                                <button
                                  type="button"
                                  disabled={savingInvite}
                                  onClick={() => handleGenerateInviteCode(trackedOrg)}
                                  className="min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-white hover:bg-[#EDF1EB] text-xs font-semibold cursor-pointer disabled:opacity-50"
                                >
                                  Auto-Generate
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Commission & How You Get Paid */}
                        <div className="rounded-2xl border border-[#C7D8C2] bg-[#F8FAF7] p-4 space-y-3">
                          <h4 className="font-display text-sm font-bold text-[#181D17] flex items-center gap-1.5">
                            <DollarSign className="w-4 h-4 text-[#2E502B]" />
                            <span>Commission &amp; How You Get Paid ({trackedOrg.commissionRatePct}%)</span>
                          </h4>
                          <p className="text-[11px] text-[#3B4539] leading-relaxed">
                            Travelers pay into SIK Safaris or via confirmed bookings. Each confirmed booking calculates your{' '}
                            <strong>{trackedOrg.commissionRatePct}% commission</strong> automatically. Either deduct your {trackedOrg.commissionRatePct}% before sending net funds to the organiser, or collect invoiced commission via MoMo/Bank and record it below.
                          </p>
                          <div className="grid grid-cols-3 gap-2 text-xs">
                            <div className="rounded-xl bg-white border border-[#DCE3D9] p-2">
                              <span className="text-[10px] font-semibold text-[#5A6657] block">
                                Confirmed Gross
                              </span>
                              <strong className="font-mono text-[#181D17]">
                                {formatMoney(trackedStats.grossConfirmedUsd, currency, currencyRates)}
                              </strong>
                            </div>
                            <div className="rounded-xl bg-white border border-[#DCE3D9] p-2">
                              <span className="text-[10px] font-semibold text-[#5A6657] block">
                                Earned · Collected
                              </span>
                              <strong className="font-mono text-[#14532D]">
                                {formatMoney(trackedStats.commissionEarnedUsd, currency, currencyRates)} ·{' '}
                                {formatMoney(trackedStats.commissionCollectedUsd, currency, currencyRates)}
                              </strong>
                            </div>
                            <div className="rounded-xl bg-[#EDF6EB] border border-[#B8D8B0] p-2">
                              <span className="text-[10px] font-semibold text-[#14532D] block">
                                Balance Due
                              </span>
                              <strong className="font-mono text-[#14532D]">
                                {formatMoney(trackedStats.commissionDueUsd, currency, currencyRates)}
                              </strong>
                            </div>
                          </div>

                          {onRecordCommission && (
                            <form
                              onSubmit={(e) => handleRecordCommissionSubmit(e, trackedOrg)}
                              className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-1"
                            >
                              <input
                                type="number"
                                step="0.01"
                                min="0.01"
                                value={commAmount}
                                onChange={(e) => setCommAmount(e.target.value)}
                                placeholder="USD collected"
                                className="min-h-[36px] px-2.5 rounded-xl border border-[#DCE3D9] bg-white text-xs font-mono"
                              />
                              <select
                                value={commMethod}
                                onChange={(e) => setCommMethod(e.target.value)}
                                className="min-h-[36px] px-2.5 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                              >
                                <option value="MTN MoMo">MTN MoMo</option>
                                <option value="Airtel Money">Airtel Money</option>
                                <option value="Bank Transfer">Bank Transfer</option>
                                <option value="Retained at Checkout">Retained at Checkout</option>
                              </select>
                              <input
                                type="text"
                                value={commRef}
                                onChange={(e) => setCommRef(e.target.value)}
                                placeholder="Ref / Receipt (opt)"
                                className="min-h-[36px] px-2.5 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                              />
                              <button
                                type="submit"
                                disabled={savingComm}
                                className="min-h-[36px] px-3 rounded-xl bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                              >
                                {savingComm ? 'Saving...' : 'Record Payout'}
                              </button>
                            </form>
                          )}

                          {(trackedOrg.commissionPayments ?? []).length > 0 && (
                            <div className="max-h-24 overflow-y-auto space-y-1 pt-1">
                              {(trackedOrg.commissionPayments ?? []).map((pay) => (
                                <div
                                  key={pay.id}
                                  className="flex items-center justify-between text-[11px] bg-white border border-[#EDF1EB] rounded-lg px-2.5 py-1"
                                >
                                  <span>
                                    <strong>${pay.amountUsd.toFixed(2)}</strong> · {pay.method}
                                    {pay.reference ? ` (${pay.reference})` : ''}
                                  </span>
                                  <span className="text-[#5A6657]">
                                    {pay.recordedAt.slice(0, 10)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Rule Violations, Red Spot, Warning Chat & Kick Flow */}
                      <div
                        className={`rounded-2xl border p-4 space-y-3 ${
                          hasViolationAlert(trackedOrg)
                            ? 'border-[#FCA5A5] bg-[#FEF2F2]/40'
                            : 'border-[#DCE3D9] bg-white'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h4 className="font-display text-sm font-bold text-[#181D17] flex items-center gap-1.5">
                            <ShieldAlert className="w-4 h-4 text-[#DC2626]" />
                            <span>Rule Violations, Warnings &amp; Enforcement</span>
                            {hasViolationAlert(trackedOrg) && (
                              <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626]" />
                            )}
                          </h4>
                          <div className="flex items-center gap-2">
                            {trackedOrg.hasUnreadViolation && onManageViolation && (
                              <button
                                type="button"
                                onClick={() =>
                                  onManageViolation(trackedOrg.id, { action: 'clear_alert' })
                                }
                                className="min-h-[32px] px-2.5 rounded-lg border border-[#DCE3D9] bg-white text-[11px] font-semibold cursor-pointer"
                              >
                                Clear Alert Dot
                              </button>
                            )}
                            {trackedOrg.status !== 'kicked' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveTab('all');
                                  setKickingOrgId(trackedOrg.id);
                                }}
                                className="inline-flex items-center gap-1 min-h-[32px] px-3 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-[11px] font-semibold cursor-pointer"
                              >
                                <Ban className="w-3.5 h-3.5" />
                                <span>Kick Out Persistent Violator</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {(trackedOrg.violations ?? []).length === 0 ? (
                          <p className="text-xs text-[#5A6657]">
                            No rule violations reported or logged for {trackedOrg.businessName}.
                          </p>
                        ) : (
                          <div className="space-y-2.5">
                            {(trackedOrg.violations ?? []).map((v) => (
                              <div
                                key={v.id}
                                className={`rounded-xl border p-3 text-xs space-y-2 ${
                                  v.resolved
                                    ? 'bg-[#F8FAF7] border-[#DCE3D9]'
                                    : 'bg-white border-[#FCA5A5]'
                                }`}
                              >
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                  <div>
                                    <p className="font-bold text-[#181D17] flex items-center gap-1.5">
                                      {!v.resolved && (
                                        <span className="w-2 h-2 rounded-full bg-[#DC2626] shrink-0" />
                                      )}
                                      <span>{v.reason}</span>
                                    </p>
                                    <p className="text-[11px] text-[#5A6657]">
                                      Reported by {v.reportedByName} ({v.reportedByEmail})
                                      {v.tripTitle ? ` · Trip: ${v.tripTitle}` : ''} ·{' '}
                                      {v.createdAt.slice(0, 10)}
                                    </p>
                                    {v.warnMessage && (
                                      <p className="mt-1 text-[11px] text-[#92400E] bg-[#FEF3C7] border border-[#FDE68A] rounded-lg px-2 py-1">
                                        Warning sent: &ldquo;{v.warnMessage}&rdquo;
                                      </p>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <span
                                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                        v.resolved
                                          ? 'bg-[#EDF6EB] text-[#14532D]'
                                          : 'bg-[#FEE2E2] text-[#991B1B]'
                                      }`}
                                    >
                                      {v.resolved ? 'Resolved' : 'Active'}
                                    </span>
                                    {!v.resolved && onManageViolation && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onManageViolation(trackedOrg.id, {
                                            action: 'resolve',
                                            violationId: v.id,
                                          })
                                        }
                                        className="min-h-[28px] px-2.5 rounded-lg border border-[#C7D8C2] bg-[#EDF6EB] text-[11px] font-semibold text-[#14532D] cursor-pointer"
                                      >
                                        Mark Resolved
                                      </button>
                                    )}
                                  </div>
                                </div>

                                {!v.resolved && onSendOrganizerMessage && (
                                  <div className="flex items-center gap-2 pt-1">
                                    <input
                                      type="text"
                                      value={warnDrafts[v.id] ?? ''}
                                      onChange={(e) =>
                                        setWarnDrafts((prev) => ({
                                          ...prev,
                                          [v.id]: e.target.value,
                                        }))
                                      }
                                      placeholder="Text organiser warning about this rule violation..."
                                      className="flex-1 min-h-[34px] px-3 rounded-lg border border-[#DCE3D9] bg-[#F8FAF7] text-xs"
                                    />
                                    <button
                                      type="button"
                                      disabled={sendingInlineChat || !(warnDrafts[v.id] ?? '').trim()}
                                      onClick={() =>
                                        handleSendDirectMessage(
                                          trackedOrg,
                                          warnDrafts[v.id] ?? '',
                                          () =>
                                            setWarnDrafts((prev) => ({ ...prev, [v.id]: '' })),
                                          v.id
                                        )
                                      }
                                      className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                                    >
                                      <Send className="w-3 h-3" />
                                      <span>Text Warning</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        {onManageViolation && (
                          <form
                            onSubmit={(e) => handleAddViolationSubmit(e, trackedOrg)}
                            className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-[#EDF1EB]"
                          >
                            <input
                              type="text"
                              value={newViolationReason}
                              onChange={(e) => setNewViolationReason(e.target.value)}
                              placeholder="Flag a new rule violation (e.g. Overcharging travelers off-site)..."
                              className="flex-1 min-h-[36px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                            />
                            <input
                              type="text"
                              value={newViolationTrip}
                              onChange={(e) => setNewViolationTrip(e.target.value)}
                              placeholder="Trip title (optional)"
                              className="sm:w-44 min-h-[36px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                            />
                            <button
                              type="submit"
                              disabled={savingViolation || !newViolationReason.trim()}
                              className="min-h-[36px] px-3.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#991B1B] text-xs font-semibold cursor-pointer disabled:opacity-50"
                            >
                              Flag Violation
                            </button>
                          </form>
                        )}
                      </div>

                      {/* Offers & Events Lists */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="rounded-2xl border border-[#DCE3D9] p-4 space-y-2.5">
                          <h4 className="font-display text-sm font-bold text-[#181D17]">
                            Posted Trips &amp; Adventures ({trackedStats.orgOffers.length})
                          </h4>
                          {trackedStats.orgOffers.length === 0 ? (
                            <p className="text-xs text-[#5A6657]">No trips posted yet.</p>
                          ) : (
                            <div className="space-y-2 max-h-56 overflow-y-auto">
                              {trackedStats.orgOffers.map((o) => (
                                <div
                                  key={o.id}
                                  className="flex items-center justify-between gap-2 rounded-xl bg-[#F8FAF7] border border-[#EDF1EB] p-2.5 text-xs"
                                >
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <p className="font-bold text-[#181D17] truncate">{o.title}</p>
                                      <span
                                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                                          o.approvalStatus === 'approved' && o.active !== false
                                            ? 'bg-[#EDF6EB] text-[#14532D]'
                                            : o.approvalStatus === 'rejected'
                                            ? 'bg-[#FEE2E2] text-[#991B1B]'
                                            : 'bg-amber-100 text-amber-900'
                                        }`}
                                      >
                                        {o.approvalStatus === 'approved' && o.active !== false
                                          ? 'Authorized'
                                          : o.approvalStatus === 'rejected'
                                          ? 'Rejected'
                                          : 'Pending'}
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-[#5A6657]">
                                      {o.destination} · {o.durationLabel}
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    {onAuthorizeOffer && o.approvalStatus !== 'approved' && (
                                      <button
                                        type="button"
                                        disabled={authorizingItemId === o.id}
                                        onClick={async () => {
                                          setAuthorizingItemId(o.id);
                                          try {
                                            await onAuthorizeOffer(o.id, 'approved');
                                          } finally {
                                            setAuthorizingItemId(null);
                                          }
                                        }}
                                        className="px-2 py-1 rounded-lg bg-[#2E502B] text-white text-[10px] font-semibold cursor-pointer disabled:opacity-50"
                                      >
                                        Authorize
                                      </button>
                                    )}
                                    {onAuthorizeOffer && o.approvalStatus !== 'rejected' && (
                                      <button
                                        type="button"
                                        disabled={authorizingItemId === o.id}
                                        onClick={async () => {
                                          setAuthorizingItemId(o.id);
                                          try {
                                            await onAuthorizeOffer(o.id, 'rejected');
                                          } finally {
                                            setAuthorizingItemId(null);
                                          }
                                        }}
                                        className="px-2 py-1 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] text-[10px] font-semibold cursor-pointer disabled:opacity-50"
                                      >
                                        Reject
                                      </button>
                                    )}
                                    {onDeleteOffer && (
                                      <button
                                        type="button"
                                        onClick={() => onDeleteOffer(o.id)}
                                        className="p-1.5 rounded-lg text-[#991B1B] hover:bg-[#FEE2E2] cursor-pointer shrink-0"
                                        title="Remove listing"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="rounded-2xl border border-[#DCE3D9] p-4 space-y-2.5">
                          <h4 className="font-display text-sm font-bold text-[#181D17]">
                            Posted Incoming Events ({trackedStats.orgEvents.length})
                          </h4>
                          {trackedStats.orgEvents.length === 0 ? (
                            <p className="text-xs text-[#5A6657]">No incoming events posted yet.</p>
                          ) : (
                            <div className="space-y-2 max-h-56 overflow-y-auto">
                              {trackedStats.orgEvents.map((ev) => (
                                <div
                                  key={ev.id}
                                  className="flex items-center justify-between gap-2 rounded-xl bg-[#F8FAF7] border border-[#EDF1EB] p-2.5 text-xs"
                                >
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <p className="font-bold text-[#181D17] truncate">{ev.title}</p>
                                      <span
                                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                                          ev.approvalStatus === 'approved'
                                            ? 'bg-[#EDF6EB] text-[#14532D]'
                                            : ev.approvalStatus === 'rejected'
                                            ? 'bg-[#FEE2E2] text-[#991B1B]'
                                            : 'bg-amber-100 text-amber-900'
                                        }`}
                                      >
                                        {ev.approvalStatus === 'approved'
                                          ? 'Authorized'
                                          : ev.approvalStatus === 'rejected'
                                          ? 'Rejected'
                                          : 'Pending'}
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-[#5A6657]">
                                      {ev.location} · {ev.eventDate} · {ev.likesCount} likes
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    {onAuthorizeEvent && ev.approvalStatus !== 'approved' && (
                                      <button
                                        type="button"
                                        disabled={authorizingItemId === ev.id}
                                        onClick={async () => {
                                          setAuthorizingItemId(ev.id);
                                          try {
                                            await onAuthorizeEvent(ev.id, 'approved');
                                          } finally {
                                            setAuthorizingItemId(null);
                                          }
                                        }}
                                        className="px-2 py-1 rounded-lg bg-[#2E502B] text-white text-[10px] font-semibold cursor-pointer disabled:opacity-50"
                                      >
                                        Authorize
                                      </button>
                                    )}
                                    {onAuthorizeEvent && ev.approvalStatus !== 'rejected' && (
                                      <button
                                        type="button"
                                        disabled={authorizingItemId === ev.id}
                                        onClick={async () => {
                                          setAuthorizingItemId(ev.id);
                                          try {
                                            await onAuthorizeEvent(ev.id, 'rejected');
                                          } finally {
                                            setAuthorizingItemId(null);
                                          }
                                        }}
                                        className="px-2 py-1 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] text-[10px] font-semibold cursor-pointer disabled:opacity-50"
                                      >
                                        Reject
                                      </button>
                                    )}
                                    {onDeleteEvent && (
                                      <button
                                        type="button"
                                        onClick={() => onDeleteEvent(ev.id)}
                                        className="p-1.5 rounded-lg text-[#991B1B] hover:bg-[#FEE2E2] cursor-pointer shrink-0"
                                        title="Remove event"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Bookings, Tickets, Invited Clients & Reviews */}
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        <div className="rounded-2xl border border-[#DCE3D9] p-4 space-y-2.5">
                          <h4 className="font-display text-sm font-bold text-[#181D17]">
                            Bookings ({trackedStats.orgBookings.length}) &amp; Tickets (
                            {trackedStats.orgTickets.length})
                          </h4>
                          {trackedStats.orgBookings.length === 0 &&
                          trackedStats.orgTickets.length === 0 ? (
                            <p className="text-xs text-[#5A6657]">
                              No bookings or tickets recorded for this organiser yet.
                            </p>
                          ) : (
                            <div className="space-y-2 max-h-64 overflow-y-auto">
                              {trackedStats.orgBookings.map((b) => (
                                <div
                                  key={b.id}
                                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F8FAF7] border border-[#EDF1EB] p-2.5 text-xs"
                                >
                                  <div>
                                    <span className="font-mono font-bold text-[#5A6657]">
                                      {b.reference}
                                    </span>{' '}
                                    · <strong>{b.packageTitle}</strong> · {b.travelerName} ({b.guests}{' '}
                                    guests) · {b.status} ·{' '}
                                    {formatMoney(b.totalUsd, currency, currencyRates)}
                                  </div>
                                  {onConfirmBooking &&
                                    (b.status === 'Pending Payment' || b.status === 'Pending Quote') && (
                                      <button
                                        type="button"
                                        onClick={() => onConfirmBooking(b.id)}
                                        className="px-2.5 py-1 rounded-lg bg-[#2E502B] text-white text-[11px] font-semibold cursor-pointer"
                                      >
                                        Confirm Payment
                                      </button>
                                    )}
                                </div>
                              ))}
                              {trackedStats.orgTickets.map((t) => (
                                <div
                                  key={t.id}
                                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white border border-[#DCE3D9] p-2.5 text-xs"
                                >
                                  <div>
                                    <span className="font-mono font-bold text-[#2E502B]">
                                      {t.ticketCode}
                                    </span>{' '}
                                    · <strong>{t.holderName}</strong> · {t.packageTitle} ·{' '}
                                    {t.departureDate}
                                  </div>
                                  <span className="text-[11px] font-semibold uppercase text-[#4C5849]">
                                    {t.status} · {t.paymentStatus}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="rounded-2xl border border-[#DCE3D9] p-4 space-y-3">
                          <div>
                            <h4 className="font-display text-sm font-bold text-[#181D17]">
                              Clients Invited by Code ({trackedStats.orgClients.length})
                            </h4>
                            {trackedStats.orgClients.length === 0 ? (
                              <p className="text-xs text-[#5A6657] mt-1">
                                No clients have entered {trackedOrg.inviteCode || "this organiser's"} code yet.
                              </p>
                            ) : (
                              <div className="space-y-1.5 mt-2 max-h-36 overflow-y-auto">
                                {trackedStats.orgClients.map((cl) => (
                                  <div
                                    key={cl.id}
                                    className="flex items-center justify-between gap-2 rounded-xl bg-[#F8FAF7] border border-[#EDF1EB] px-2.5 py-2 text-xs"
                                  >
                                    <div className="min-w-0">
                                      <p className="font-bold text-[#181D17] truncate">{cl.name}</p>
                                      <p className="text-[11px] text-[#5A6657] truncate">
                                        {cl.email} {cl.phone ? `· ${cl.phone}` : ''}
                                      </p>
                                    </div>
                                    <span className="text-[10px] font-mono text-[#2E502B] bg-[#EDF6EB] px-2 py-0.5 rounded shrink-0">
                                      {cl.inviteCodeUsed}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          <div className="pt-2 border-t border-[#EDF1EB]">
                            <h4 className="font-display text-sm font-bold text-[#181D17] flex items-center gap-1.5">
                              <Star className="w-3.5 h-3.5 text-[#D97706] fill-[#D97706]" />
                              <span>Traveler Reviews ({trackedStats.orgReviews.length})</span>
                            </h4>
                            {trackedStats.orgReviews.length === 0 ? (
                              <p className="text-xs text-[#5A6657] mt-1">
                                No reviews posted for this organiser&apos;s trips yet.
                              </p>
                            ) : (
                              <div className="space-y-1.5 mt-2 max-h-32 overflow-y-auto">
                                {trackedStats.orgReviews.map((rev) => (
                                  <div
                                    key={rev.id}
                                    className="rounded-xl bg-[#F8FAF7] border border-[#EDF1EB] px-2.5 py-2 text-xs"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-bold text-[#181D17]">
                                        {rev.travelerName} · {rev.tripTitle}
                                      </span>
                                      <span className="font-mono font-bold text-[#D97706]">
                                        {rev.rating}/5 ★
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-[#4C5849] mt-0.5">{rev.comment}</p>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Owner-Mediated Adventure Connection Requests */}
                      {(() => {
                        const orgAdventureRequests = inquiries.filter(
                          (inq) =>
                            inq.inquiryType === 'Adventure Connection' &&
                            inq.organizerId === trackedOrg.id
                        );
                        if (orgAdventureRequests.length === 0) return null;
                        return (
                          <div className="rounded-2xl border border-[#99F6E4] bg-[#F0FDFA] p-4 space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <h4 className="font-display text-sm font-bold text-[#134E4A]">
                                Adventure Connection Requests ({orgAdventureRequests.length})
                              </h4>
                              <span className="text-[11px] text-[#0F766E] font-medium">
                                Travelers cannot message adventure organisers directly until you connect them.
                              </span>
                            </div>
                            <div className="space-y-2 max-h-56 overflow-y-auto">
                              {orgAdventureRequests.map((req) => (
                                <div
                                  key={req.id}
                                  className="rounded-xl border border-[#CCFBF1] bg-white p-3 text-xs space-y-2"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                      <p className="font-bold text-[#181D17]">
                                        {req.targetTravelerName || req.name} ({req.targetTravelerEmail || req.email})
                                      </p>
                                      <p className="text-[11px] text-[#4C5849]">
                                        Adventure: {req.targetTripTitle || req.destination}
                                        {req.travelMonth ? ` · Date: ${req.travelMonth}` : ''}
                                        {req.groupSize ? ` · ${req.groupSize} guests` : ''}
                                      </p>
                                    </div>
                                    <span
                                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                                        req.connectionStatus === 'connected'
                                          ? 'bg-[#EDF6EB] text-[#14532D]'
                                          : 'bg-[#FEF3C7] text-[#92400E]'
                                      }`}
                                    >
                                      {req.connectionStatus === 'connected' ? 'Connected' : 'Pending Owner Intro'}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-[#2B302A]">{req.message}</p>
                                  {req.connectionStatus !== 'connected' && onConnectAdventure && (
                                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1">
                                      <input
                                        type="text"
                                        value={advConnectNotes[req.id] ?? ''}
                                        onChange={(e) =>
                                          setAdvConnectNotes((prev) => ({
                                            ...prev,
                                            [req.id]: e.target.value,
                                          }))
                                        }
                                        placeholder="Optional Owner intro message to traveler & organiser..."
                                        className="flex-1 min-h-[34px] px-2.5 rounded-lg border border-[#DCE3D9] bg-[#F8FAF7] text-[11px]"
                                      />
                                      <button
                                        type="button"
                                        disabled={connectingInquiryId === req.id}
                                        onClick={async () => {
                                          setConnectingInquiryId(req.id);
                                          try {
                                            await onConnectAdventure({
                                              inquiryId: req.id,
                                              organizerId: trackedOrg.id,
                                              travelerEmail: req.targetTravelerEmail || req.email,
                                              travelerName: req.targetTravelerName || req.name,
                                              tripTitle: req.targetTripTitle || req.destination,
                                              introNote:
                                                (advConnectNotes[req.id] ?? '').trim() || undefined,
                                            });
                                            setAdvConnectNotes((prev) => ({
                                              ...prev,
                                              [req.id]: '',
                                            }));
                                            setNotice({
                                              type: 'success',
                                              text: `Connected ${req.targetTravelerName || req.name} with ${trackedOrg.businessName}.`,
                                            });
                                          } catch (err) {
                                            setNotice({
                                              type: 'error',
                                              text:
                                                err instanceof Error
                                                  ? err.message
                                                  : 'Could not connect traveler.',
                                            });
                                          } finally {
                                            setConnectingInquiryId(null);
                                          }
                                        }}
                                        className="inline-flex items-center justify-center gap-1 min-h-[34px] px-3 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50 shrink-0"
                                      >
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                        <span>
                                          {connectingInquiryId === req.id
                                            ? 'Connecting...'
                                            : 'Connect Traveler'}
                                        </span>
                                      </button>
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })()}

                      {/* In-Site Direct Owner <-> Organiser Chat inside Track */}
                      {onSendOrganizerMessage && (
                        <div className="rounded-2xl border border-[#DCE3D9] bg-[#F8FAF7] p-4 space-y-2.5">
                          <h4 className="font-display text-sm font-bold text-[#181D17] flex items-center gap-1.5">
                            <MessageSquare className="w-4 h-4 text-[#2E502B]" />
                            <span>Direct In-Site Chat with {trackedOrg.businessName}</span>
                          </h4>
                          <div className="max-h-40 overflow-y-auto space-y-1.5 rounded-xl border border-[#DCE3D9] bg-white p-3">
                            {chatMessages
                              .filter(
                                (m) =>
                                  m.clientEmail.toLowerCase() === trackedOrg.email.toLowerCase()
                              )
                              .map((m) => (
                                <div
                                  key={m.id}
                                  className={`flex flex-col max-w-[85%] rounded-xl px-3 py-1.5 text-xs ${
                                    m.senderRole === 'owner'
                                      ? 'ml-auto bg-[#2E502B] text-white'
                                      : 'bg-[#F8FAF7] border border-[#DCE3D9] text-[#181D17]'
                                  }`}
                                >
                                  <span className="text-[10px] opacity-75 font-semibold">
                                    {m.senderRole === 'owner' ? 'You (Owner)' : m.clientName || trackedOrg.businessName}
                                  </span>
                                  <p>{m.text}</p>
                                </div>
                              ))}
                            {chatMessages.filter(
                              (m) => m.clientEmail.toLowerCase() === trackedOrg.email.toLowerCase()
                            ).length === 0 && (
                              <p className="text-[11px] text-[#5A6657] text-center py-2">
                                Start a direct conversation right inside SIK Safaris.
                              </p>
                            )}
                          </div>
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              void handleSendDirectMessage(trackedOrg, trackChatInput, () =>
                                setTrackChatInput('')
                              );
                            }}
                            className="flex items-center gap-2"
                          >
                            <input
                              type="text"
                              value={trackChatInput}
                              onChange={(e) => setTrackChatInput(e.target.value)}
                              placeholder={`Type a message to ${trackedOrg.businessName}...`}
                              className="flex-1 min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                            />
                            <button
                              type="submit"
                              disabled={sendingInlineChat || !trackChatInput.trim()}
                              className="inline-flex items-center gap-1 min-h-[38px] px-4 rounded-xl bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>Send</span>
                            </button>
                          </form>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* TAB 4: ADD / EDIT ORGANISER */}
          {activeTab === 'add' && (
            <form
              onSubmit={handleAddOrEditSubmit}
              className="rounded-2xl border border-[#DCE3D9] bg-[#F8FAF7] p-4 sm:p-5 space-y-4"
            >
              <h3 className="font-display text-base font-bold text-[#181D17]">
                {editId ? 'Edit Trip Organiser Details' : 'Register & Approve New Trip Organiser'}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#2B302A] mb-1">
                    Organiser / Business Name *
                  </label>
                  <input
                    type="text"
                    value={formBusinessName}
                    onChange={(e) => setFormBusinessName(e.target.value)}
                    required
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#2B302A] mb-1">
                    Contact Person *
                  </label>
                  <input
                    type="text"
                    value={formContactPerson}
                    onChange={(e) => setFormContactPerson(e.target.value)}
                    required
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#2B302A] mb-1">
                    Email *
                  </label>
                  <input
                    type="email"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    required
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#2B302A] mb-1">
                    Phone *
                  </label>
                  <input
                    type="tel"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    required
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#2B302A] mb-1">
                    WhatsApp (Optional)
                  </label>
                  <input
                    type="tel"
                    value={formWhatsapp}
                    onChange={(e) => setFormWhatsapp(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#2B302A] mb-1">
                    Country &amp; City
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={formCountry}
                      onChange={(e) => setFormCountry(e.target.value)}
                      placeholder="Country"
                      className="w-1/2 min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                    />
                    <input
                      type="text"
                      value={formLocation}
                      onChange={(e) => setFormLocation(e.target.value)}
                      placeholder="City / Base"
                      className="w-1/2 min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#2B302A] mb-1">
                    Status &amp; Commission %
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={formStatus}
                      onChange={(e) => setFormStatus(e.target.value as OrganizerStatus)}
                      className="flex-1 min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                    >
                      <option value="approved">Approved</option>
                      <option value="pending">Pending</option>
                      <option value="kicked">Kicked</option>
                    </select>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={formCommission}
                      onChange={(e) => setFormCommission(e.target.value)}
                      className="w-24 min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#2B302A] mb-1">
                    {editId ? 'New Password (Optional)' : 'Dashboard Password *'}
                  </label>
                  <input
                    type="text"
                    value={formPassword}
                    onChange={(e) => setFormPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#2B302A] mb-1">
                  Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-[#DCE3D9] bg-white text-xs"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditId(undefined);
                    setActiveTab('all');
                  }}
                  className="min-h-[40px] px-4 rounded-xl border border-[#DCE3D9] bg-white text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingForm}
                  className="min-h-[40px] px-5 rounded-xl bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {savingForm ? 'Saving...' : editId ? 'Save Organiser' : 'Create & Approve Organiser'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
