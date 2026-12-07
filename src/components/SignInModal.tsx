import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  Briefcase,
  Building2,
  CalendarDays,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  CreditCard,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  Mail,
  MailCheck,
  MessageCircle,
  MessageSquareText,
  Moon,
  Phone,
  QrCode,
  Receipt,
  RefreshCw,
  ScanLine,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Ticket,
  Trash2,
  Unlock,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import {
  CURRENCY_CONFIG,
  CURRENCY_LIST,
  DEFAULT_CONTACT_DESK,
  DEFAULT_OWNER_PRICING,
  formatMoney,
  formatWhatsAppHref,
  isOwnerEmail,
} from '../data/safariData';
import { checkPolicyStatusApi } from '../services/api';
import {
  CoOwnerProfile,
  ContactDeskConfig,
  ContactInquiry,
  CurrencyCode,
  RegisteredAccount,
  SafariTicket,
  SitePayment,
  ThemeMode,
  TravelerProfile,
  TripBooking,
  TripOrganizer,
} from '../types/safari';

function compressAvatarToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file'));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = Math.max(0, (img.width - minSide) / 2);
        const sy = Math.max(0, (img.height - minSide) / 2);
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function formatShortDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return iso.slice(0, 10);
  }
}

interface SignInModalProps {
  isOpen: boolean;
  initialOwnerTab?: 'account' | 'clients' | 'feedback' | 'settings';
  ownerClaimRequired?: boolean;
  userRole?: 'owner' | 'organizer' | 'client' | null;
  organizerProfile?: TripOrganizer | null;
  pendingOrganizersCount?: number;
  violationOrganizersCount?: number;
  traveler: TravelerProfile | null;
  accounts: RegisteredAccount[];
  coOwners?: CoOwnerProfile[];
  organizers?: TripOrganizer[];
  cloudConnected?: boolean;
  onConnectCloudSync?: () => Promise<void>;
  bookings: TripBooking[];
  inquiries: ContactInquiry[];
  payments?: SitePayment[];
  tickets?: SafariTicket[];
  currency?: CurrencyCode;
  currencyRates?: Record<CurrencyCode, number>;
  onChangeCurrency?: (currency: CurrencyCode) => void;
  theme?: ThemeMode;
  onChangeTheme?: (theme: ThemeMode) => void;
  contactDesk?: ContactDeskConfig;
  onPayBooking?: (booking: TripBooking) => void;
  onViewPaymentReceipt?: (booking: TripBooking) => void;
  onViewTicketPass?: (ticket: SafariTicket) => void;
  unreadChatCount?: number;
  ticketsCount?: number;
  incomingEventsCount?: number;
  partnersCount?: number;
  packagesCount?: number;
  onClose: () => void;
  onAuthenticate: (payload: {
    mode: 'signin' | 'signup' | 'profile';
    name: string;
    email: string;
    phone: string;
    whatsapp: string;
    avatarUrl: string;
    password: string;
    acceptedPolicies: boolean;
    keepSignedIn?: boolean;
    silent?: boolean;
    portal?: 'traveler' | 'organizer';
    inviteCode?: string;
  }) => Promise<void>;
  onOrganizerApply?: (payload: {
    businessName: string;
    contactPerson: string;
    email: string;
    phone: string;
    whatsapp?: string;
    country?: string;
    location: string;
    notes?: string;
    password: string;
    acceptedPolicies: boolean;
  }) => Promise<string>;
  onGoogleSignIn?: (payload: {
    keepSignedIn: boolean;
    acceptedPolicies: boolean;
    phone?: string;
    whatsapp?: string;
    portal?: 'traveler' | 'organizer';
    inviteCode?: string;
  }) => Promise<void>;
  onAppleSignIn?: (payload: {
    keepSignedIn: boolean;
    acceptedPolicies: boolean;
    phone?: string;
    whatsapp?: string;
    portal?: 'traveler' | 'organizer';
    inviteCode?: string;
  }) => Promise<void>;
  onRequestPasswordReset?: (email: string) => Promise<{ isOwner: boolean; message: string }>;
  onResetPassword?: (payload: {
    email: string;
    code: string;
    newPassword: string;
    keepSignedIn?: boolean;
  }) => Promise<void>;
  onChangePassword?: (payload: { currentPassword: string; newPassword: string }) => Promise<void>;
  onGenerateClientResetCode?: (clientId: string) => Promise<void>;
  onUnlockClientAccount?: (
    clientId: string,
    options?: { newPassword?: string; generateCode?: boolean }
  ) => Promise<void>;
  onLockClientAccount?: (clientId: string) => Promise<void>;
  onDeleteClientAccount?: (clientId: string) => Promise<void>;
  onSignOut: () => void;
  onMarkInquiryRead: (id: string) => void;
  onMarkAllInquiriesRead: () => void;
  onDeleteInquiry: (id: string) => void;
  onOpenChatWithClient?: (clientEmail: string) => void;
  onOpenChatDrawer?: () => void;
  onOpenOwnerTickets?: () => void;
  onOpenOwnerPayments?: () => void;
  pendingPaymentsCount?: number;
  onOpenPermitScanners?: () => void;
  scannerDevicesCount?: number;
  onOpenQrScanner?: () => void;
  onOpenOwnerEvents?: () => void;
  onOpenPartnersDashboard?: () => void;
  onOpenPackagesPage?: () => void;
  onOpenOwnerOrganizers?: (focusOrganizerId?: string) => void;
  onOpenOrganizerDashboard?: () => void;
  initialInviteCode?: string;
  onConnectAdventure?: (payload: {
    inquiryId?: string;
    organizerId?: string;
    travelerEmail: string;
    travelerName?: string;
    tripTitle?: string;
    introNote?: string;
  }) => Promise<void>;
}

export function SignInModal({
  isOpen,
  initialOwnerTab = 'account',
  ownerClaimRequired = false,
  userRole = null,
  organizerProfile = null,
  pendingOrganizersCount = 0,
  violationOrganizersCount = 0,
  traveler,
  accounts,
  coOwners = [],
  organizers = [],
  cloudConnected = false,
  onConnectCloudSync,
  bookings,
  inquiries,
  payments = [],
  tickets = [],
  currency = 'USD',
  currencyRates = DEFAULT_OWNER_PRICING.currencyRates,
  onChangeCurrency,
  theme = 'light',
  onChangeTheme,
  contactDesk = DEFAULT_CONTACT_DESK,
  onPayBooking,
  onViewPaymentReceipt,
  onViewTicketPass,
  unreadChatCount = 0,
  ticketsCount = 0,
  scannerDevicesCount = 0,
  incomingEventsCount = 0,
  partnersCount = 0,
  packagesCount = 0,
  onClose,
  onAuthenticate,
  onOrganizerApply,
  onGoogleSignIn,
  onAppleSignIn,
  onRequestPasswordReset,
  onResetPassword,
  onChangePassword,
  onGenerateClientResetCode,
  onUnlockClientAccount,
  onLockClientAccount,
  onDeleteClientAccount,
  onSignOut,
  onMarkInquiryRead,
  onMarkAllInquiriesRead,
  onDeleteInquiry,
  onOpenChatWithClient,
  onOpenChatDrawer,
  onOpenOwnerTickets,
  onOpenOwnerPayments,
  pendingPaymentsCount = 0,
  onOpenPermitScanners,
  onOpenQrScanner,
  onOpenOwnerEvents,
  onOpenPartnersDashboard,
  onOpenPackagesPage,
  onOpenOwnerOrganizers,
  onOpenOrganizerDashboard,
  initialInviteCode = '',
  onConnectAdventure,
}: SignInModalProps) {
  const [authMode, setAuthMode] = useState<'signin' | 'signup' | 'forgot'>('signin');
  const [portalType, setPortalType] = useState<'traveler' | 'organizer'>('traveler');
  const [organizerAuthSubMode, setOrganizerAuthSubMode] = useState<'apply' | 'signin'>('apply');
  const [orgBusinessName, setOrgBusinessName] = useState('');
  const [orgContactPerson, setOrgContactPerson] = useState('');
  const [orgCountry, setOrgCountry] = useState('Uganda');
  const [orgLocation, setOrgLocation] = useState('');
  const [orgNotes, setOrgNotes] = useState('');
  const [ownerTab, setOwnerTab] = useState<'account' | 'clients' | 'feedback' | 'settings'>(
    initialOwnerTab
  );
  const [clientTab, setClientTab] = useState<'profile' | 'payments' | 'settings'>('profile');
  const [directoryFilter, setDirectoryFilter] = useState<'clients' | 'co-owners' | 'organizers'>(
    'clients'
  );
  const [cloudConnecting, setCloudConnecting] = useState(false);
  const [clientSearch, setClientSearch] = useState('');
  const [unlockingClientId, setUnlockingClientId] = useState<string | null>(null);
  const [unlockTempPassword, setUnlockTempPassword] = useState('');
  const [unlockActionLoadingId, setUnlockActionLoadingId] = useState<string | null>(null);
  const [confirmDeleteClientId, setConfirmDeleteClientId] = useState<string | null>(null);
  const [deletingClientId, setDeletingClientId] = useState<string | null>(null);
  const [clientAdminFeedback, setClientAdminFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [name, setName] = useState(traveler?.name ?? '');
  const [email, setEmail] = useState(traveler?.email ?? '');
  const [phone, setPhone] = useState(traveler?.phone ?? '');
  const [whatsapp, setWhatsapp] = useState(traveler?.whatsapp ?? '');
  const [avatarUrl, setAvatarUrl] = useState(traveler?.avatarUrl ?? '');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [password, setPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [appleLoading, setAppleLoading] = useState(false);
  const [ownerToolsOpen, setOwnerToolsOpen] = useState(false);

  // Forgot / Reset / Change Password state
  const [resetCodeSent, setResetCodeSent] = useState(false);
  const [resetIsOwnerNotice, setResetIsOwnerNotice] = useState(false);
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [infoMsg, setInfoMsg] = useState('');

  const [changePassOpen, setChangePassOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [changeNewPassword, setChangeNewPassword] = useState('');
  const [changePassLoading, setChangePassLoading] = useState(false);
  const [generatingCodeId, setGeneratingCodeId] = useState<string | null>(null);
  const [connectNotes, setConnectNotes] = useState<Record<string, string>>({});
  const [connectingInquiryId, setConnectingInquiryId] = useState<string | null>(null);
  const [showInviteField, setShowInviteField] = useState(Boolean(initialInviteCode));

  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [serverPoliciesAccepted, setServerPoliciesAccepted] = useState(false);
  const [signinRequiresPolicies, setSigninRequiresPolicies] = useState(false);
  const [emailOwnerClaimRequired, setEmailOwnerClaimRequired] = useState<boolean | null>(null);
  const [activeDoc, setActiveDoc] = useState<'terms' | 'privacy' | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [nameSaveState, setNameSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [notifPermission, setNotifPermission] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? window.Notification.permission
      : 'unsupported'
  );

  const wasOpenRef = useRef(false);
  const prevTravelerEmailRef = useRef<string | null>(traveler?.email ?? null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const isOwner = Boolean(
    traveler && (userRole === 'owner' || (isOwnerEmail(traveler.email) && userRole === null))
  );
  const isOrganizer = userRole === 'organizer' && Boolean(traveler);

  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      return;
    }

    const currentTravelerEmail = traveler?.email ?? null;
    const justOpened = !wasOpenRef.current;
    const authIdentityChanged = prevTravelerEmailRef.current !== currentTravelerEmail;
    wasOpenRef.current = true;
    prevTravelerEmailRef.current = currentTravelerEmail;

    if (!justOpened && !authIdentityChanged) {
      return;
    }

    setAuthMode('signin');
    setPortalType('traveler');
    setOrganizerAuthSubMode('apply');
    setOrgBusinessName('');
    setOrgContactPerson('');
    setOrgCountry('Uganda');
    setOrgLocation('');
    setOrgNotes('');
    setOwnerTab(initialOwnerTab);
    setClientTab(initialOwnerTab === 'settings' ? 'settings' : 'profile');
    setDirectoryFilter('clients');
    setClientSearch('');
    setUnlockingClientId(null);
    setUnlockTempPassword('');
    setUnlockActionLoadingId(null);
    setConfirmDeleteClientId(null);
    setDeletingClientId(null);
    setClientAdminFeedback(null);
    setName(traveler?.name ?? '');
    setEmail(traveler?.email ?? '');
    setPhone(traveler?.phone ?? '');
    setWhatsapp(traveler?.whatsapp ?? '');
    setAvatarUrl(traveler?.avatarUrl ?? '');
    setUploadingAvatar(false);
    setPassword('');
    setInviteCode(initialInviteCode ? initialInviteCode.trim().toUpperCase() : '');
    setShowInviteField(Boolean(initialInviteCode));
    setShowPassword(false);
    setResetCodeSent(false);
    setResetIsOwnerNotice(false);
    setResetCode('');
    setNewPassword('');
    setConfirmNewPassword('');
    setShowNewPassword(false);
    setInfoMsg('');
    setChangePassOpen(false);
    setCurrentPassword('');
    setChangeNewPassword('');
    setChangePassLoading(false);
    setGeneratingCodeId(null);
    setConnectNotes({});
    setConnectingInquiryId(null);
    setAcceptedTerms(Boolean(traveler));
    setAcceptedPrivacy(Boolean(traveler));
    setServerPoliciesAccepted(Boolean(traveler));
    setSigninRequiresPolicies(false);
    setEmailOwnerClaimRequired(null);
    setActiveDoc(null);
    setErrorMsg('');
    setSubmitting(false);
    setGoogleLoading(false);
    setAppleLoading(false);
    setOwnerToolsOpen(false);
    setNameSaveState('idle');
  }, [isOpen, initialOwnerTab, traveler, initialInviteCode]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  const persistSignedInName = async (candidateName: string) => {
    if (!traveler) return;
    const cleanName = candidateName.trim();
    if (!cleanName || cleanName === traveler.name) return;

    const cleanPhone =
      phone.trim() || traveler.phone || (isOwner || isOwnerEmail(traveler.email) ? '0730126123' : '');
    if (!isOwner && !isOwnerEmail(traveler.email) && cleanPhone && cleanPhone.replace(/\D/g, '').length < 7) {
      return;
    }

    setNameSaveState('saving');
    try {
      await onAuthenticate({
        mode: 'profile',
        name: cleanName,
        email: traveler.email,
        phone: cleanPhone,
        whatsapp: whatsapp.trim() || traveler.whatsapp || '',
        avatarUrl: avatarUrl.trim() || traveler.avatarUrl || '',
        password: '',
        acceptedPolicies: true,
        silent: true,
      });
      setNameSaveState('saved');
    } catch (err) {
      setNameSaveState('idle');
      setErrorMsg(err instanceof Error ? err.message : 'Could not save name.');
    }
  };

  useEffect(() => {
    if (!isOpen || !traveler) return;
    const cleanName = name.trim();
    if (!cleanName || cleanName === traveler.name) return;

    const timer = window.setTimeout(() => {
      void persistSignedInName(cleanName);
    }, 600);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, isOpen, traveler?.email, traveler?.name]);

  useEffect(() => {
    if (!isOpen || traveler || authMode === 'forgot') {
      setServerPoliciesAccepted(false);
      setEmailOwnerClaimRequired(null);
      return;
    }

    const clean = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setServerPoliciesAccepted(false);
      setEmailOwnerClaimRequired(null);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      void checkPolicyStatusApi(clean)
        .then((res) => {
          if (!cancelled) {
            setServerPoliciesAccepted(authMode === 'signin' && Boolean(res.policiesAccepted));
            setEmailOwnerClaimRequired(
              typeof res.ownerClaimRequired === 'boolean' ? res.ownerClaimRequired : null
            );
          }
        })
        .catch(() => {
          if (!cancelled) {
            setServerPoliciesAccepted(false);
            setEmailOwnerClaimRequired(null);
          }
        });
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [email, authMode, isOpen, traveler]);

  if (!isOpen) return null;

  const normalizedTypedEmail = email.trim().toLowerCase();
  const matchedAccount = accounts.find(
    (acc) => acc.email.toLowerCase() === normalizedTypedEmail
  );
  const isOrganizerApply = portalType === 'organizer' && organizerAuthSubMode === 'apply';
  const isOrganizerSignIn = portalType === 'organizer' && organizerAuthSubMode === 'signin';
  const hasAcceptedPoliciesPreviously = Boolean(
    traveler ||
      (!isOrganizerApply &&
        authMode === 'signin' &&
        (matchedAccount?.policiesAcceptedAt || serverPoliciesAccepted))
  );
  const needsPolicyConfirmation =
    !traveler &&
    !isOrganizerSignIn &&
    (isOrganizerApply ||
      (!hasAcceptedPoliciesPreviously &&
        (authMode === 'signup' ||
          (authMode === 'signin' &&
            (signinRequiresPolicies ||
              (isOwnerEmail(email) && Boolean(emailOwnerClaimRequired)))))));
  const effectiveTermsAccepted = !needsPolicyConfirmation || acceptedTerms;
  const effectivePrivacyAccepted = !needsPolicyConfirmation || acceptedPrivacy;
  const isPoliciesAccepted = effectiveTermsAccepted && effectivePrivacyAccepted;

  const coOwnerEmailSet = new Set(coOwners.map((co) => co.email.trim().toLowerCase()));
  const isStaffEmail = (candidateEmail: string) =>
    isOwnerEmail(candidateEmail) || coOwnerEmailSet.has(candidateEmail.trim().toLowerCase());

  const clientAccounts = accounts.filter((acc) => !isStaffEmail(acc.email));
  const filteredClients = clientAccounts.filter((acc) => {
    const q = clientSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      acc.name.toLowerCase().includes(q) ||
      acc.email.toLowerCase().includes(q) ||
      (acc.phone ?? '').toLowerCase().includes(q) ||
      (acc.whatsapp ?? '').toLowerCase().includes(q) ||
      (acc.inviteCodeUsed ?? '').toLowerCase().includes(q) ||
      (acc.invitedByOrganizerName ?? '').toLowerCase().includes(q)
    );
  });

  const filteredCoOwners = coOwners.filter((co) => {
    const q = clientSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      co.name.toLowerCase().includes(q) ||
      co.email.toLowerCase().includes(q) ||
      (co.phone ?? '').toLowerCase().includes(q) ||
      (co.whatsapp ?? '').toLowerCase().includes(q)
    );
  });

  const filteredOrganizers = organizers.filter((org) => {
    const q = clientSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      org.businessName.toLowerCase().includes(q) ||
      org.contactPerson.toLowerCase().includes(q) ||
      org.email.toLowerCase().includes(q) ||
      (org.phone ?? '').toLowerCase().includes(q) ||
      (org.location ?? '').toLowerCase().includes(q) ||
      (org.inviteCode ?? '').toLowerCase().includes(q)
    );
  });

  const unreadFeedbackCount = inquiries.filter((inq) => !inq.read).length;

  const handleAvatarUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    setErrorMsg('');
    try {
      const dataUrl = await compressAvatarToDataUrl(file);
      setAvatarUrl(dataUrl);
    } catch {
      setErrorMsg('Could not load that image. Please choose a JPG, PNG, or WebP photo.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.trim();
    const cleanWhatsapp = whatsapp.trim();

    if (!traveler && authMode === 'forgot') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        setErrorMsg('Please enter your account email address.');
        return;
      }

      if (!resetCodeSent) {
        if (!onRequestPasswordReset) return;
        setSubmitting(true);
        setErrorMsg('');
        setInfoMsg('');
        try {
          const res = await onRequestPasswordReset(cleanEmail);
          setInfoMsg(res.message);
          setResetIsOwnerNotice(res.isOwner);
          if (!res.isOwner) {
            setResetCodeSent(true);
          }
        } catch (err) {
          setErrorMsg(err instanceof Error ? err.message : 'Could not request password reset.');
        } finally {
          setSubmitting(false);
        }
        return;
      }

      if (!onResetPassword) return;
      if (!/^\d{6}$/.test(resetCode.trim())) {
        setErrorMsg('Please enter the 6-digit reset code.');
        return;
      }
      if (newPassword.length < 6) {
        setErrorMsg('New password must be at least 6 characters.');
        return;
      }
      if (newPassword !== confirmNewPassword) {
        setErrorMsg('New passwords do not match.');
        return;
      }

      setSubmitting(true);
      setErrorMsg('');
      try {
        await onResetPassword({
          email: cleanEmail,
          code: resetCode.trim(),
          newPassword,
          keepSignedIn,
        });
        onClose();
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Could not reset password.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    let effectivePoliciesAccepted = !needsPolicyConfirmation || (acceptedTerms && acceptedPrivacy);
    if (needsPolicyConfirmation && !effectivePoliciesAccepted) {
      if (
        authMode === 'signin' &&
        portalType !== 'organizer' &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)
      ) {
        try {
          const status = await checkPolicyStatusApi(cleanEmail);
          if (status.policiesAccepted) {
            setServerPoliciesAccepted(true);
            setSigninRequiresPolicies(false);
            effectivePoliciesAccepted = true;
          }
        } catch {
          // Ignore lookup error and fall back to standard validation
        }
      }
      if (!effectivePoliciesAccepted) {
        setErrorMsg('Please accept both the Terms & Conditions and Privacy Policy to continue.');
        return;
      }
    }

    if (traveler) {
      const cleanAvatar = avatarUrl.trim();
      if (!cleanName) {
        setErrorMsg('Please enter your full name.');
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        setErrorMsg('Please enter a valid email address.');
        return;
      }
      if (!isOwner && !isOwnerEmail(cleanEmail) && cleanPhone && cleanPhone.replace(/\D/g, '').length < 7) {
        setErrorMsg('Please enter a valid contact phone number.');
        return;
      }

      setSubmitting(true);
      setErrorMsg('');
      try {
        await onAuthenticate({
          mode: 'profile',
          name: cleanName,
          email: cleanEmail,
          phone: cleanPhone || (isOwner || isOwnerEmail(cleanEmail) ? '0730126123' : ''),
          whatsapp: cleanWhatsapp,
          avatarUrl: cleanAvatar,
          password: '',
          acceptedPolicies: true,
        });
        onClose();
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Could not update profile.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (portalType === 'organizer' && organizerAuthSubMode === 'apply') {
      if (!onOrganizerApply) return;
      const cleanBusiness = orgBusinessName.trim();
      const cleanContact = orgContactPerson.trim();
      const cleanLoc = orgLocation.trim();
      if (!cleanBusiness || !cleanContact) {
        setErrorMsg('Please enter your Trip Organiser / Business name and contact person.');
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        setErrorMsg('Please enter a valid organiser email address.');
        return;
      }
      if (cleanPhone.replace(/\D/g, '').length < 7) {
        setErrorMsg('Please enter a valid organiser contact phone number.');
        return;
      }
      if (!cleanLoc) {
        setErrorMsg('Please enter your base city or location.');
        return;
      }
      if (password.length < 6) {
        setErrorMsg('Please choose a password with at least 6 characters.');
        return;
      }

      setSubmitting(true);
      setErrorMsg('');
      setInfoMsg('');
      try {
        const message = await onOrganizerApply({
          businessName: cleanBusiness,
          contactPerson: cleanContact,
          email: cleanEmail,
          phone: cleanPhone,
          whatsapp: cleanWhatsapp || undefined,
          country: orgCountry.trim() || 'Uganda',
          location: cleanLoc,
          notes: orgNotes.trim() || undefined,
          password,
          acceptedPolicies: effectivePoliciesAccepted,
        });
        setInfoMsg(message);
        setPassword('');
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Could not submit Trip Organiser application.'
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    if (authMode === 'signup' && portalType === 'traveler') {
      if (!cleanName) {
        setErrorMsg('Please enter your full name to create an account.');
        return;
      }
      if (!isOwnerEmail(cleanEmail) && cleanPhone.replace(/\D/g, '').length < 7) {
        setErrorMsg('Please provide your contact phone number so we can reach you about trips.');
        return;
      }
    }

    if (password.length < 6) {
      setErrorMsg('Please enter a password with at least 6 characters.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    try {
      await onAuthenticate({
        mode: authMode === 'signup' && portalType === 'traveler' ? 'signup' : 'signin',
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        whatsapp: cleanWhatsapp,
        avatarUrl: '',
        password,
        acceptedPolicies: effectivePoliciesAccepted || !needsPolicyConfirmation,
        keepSignedIn,
        portal: portalType,
        inviteCode:
          portalType === 'traveler' && inviteCode.trim()
            ? inviteCode.trim().toUpperCase()
            : undefined,
      });
      onClose();
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
      const msg = err instanceof Error ? err.message : 'Authentication failed. Please try again.';
      if (
        code === 'POLICIES_REQUIRED' ||
        msg.toLowerCase().includes('terms & conditions')
      ) {
        setSigninRequiresPolicies(true);
      }
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignInClick = async () => {
    if (!onGoogleSignIn || googleLoading || appleLoading || submitting) return;
    if (needsPolicyConfirmation && !isPoliciesAccepted) {
      setErrorMsg('Please tick both Terms & Conditions and Privacy Policy below before continuing with Google.');
      return;
    }
    setErrorMsg('');
    setInfoMsg('');
    setGoogleLoading(true);
    try {
      await onGoogleSignIn({
        keepSignedIn,
        acceptedPolicies: !needsPolicyConfirmation || (acceptedTerms && acceptedPrivacy),
        phone: phone.trim() || undefined,
        whatsapp: whatsapp.trim() || undefined,
        portal: portalType,
        inviteCode:
          portalType === 'traveler' && inviteCode.trim()
            ? inviteCode.trim().toUpperCase()
            : undefined,
      });
      onClose();
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
      const msg = err instanceof Error ? err.message : 'Google sign-in failed. Please try again.';
      if (
        code === 'POLICIES_REQUIRED' ||
        msg.toLowerCase().includes('terms & conditions')
      ) {
        setSigninRequiresPolicies(true);
      }
      setErrorMsg(msg);
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleAppleSignInClick = async () => {
    if (!onAppleSignIn || appleLoading || googleLoading || submitting) return;
    if (needsPolicyConfirmation && !isPoliciesAccepted) {
      setErrorMsg('Please tick both Terms & Conditions and Privacy Policy below before continuing with Apple.');
      return;
    }
    setErrorMsg('');
    setInfoMsg('');
    setAppleLoading(true);
    try {
      await onAppleSignIn({
        keepSignedIn,
        acceptedPolicies: !needsPolicyConfirmation || (acceptedTerms && acceptedPrivacy),
        phone: phone.trim() || undefined,
        whatsapp: whatsapp.trim() || undefined,
        portal: portalType,
        inviteCode:
          portalType === 'traveler' && inviteCode.trim()
            ? inviteCode.trim().toUpperCase()
            : undefined,
      });
      onClose();
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
      const msg = err instanceof Error ? err.message : 'Apple ID sign-in failed. Please try again.';
      if (
        code === 'POLICIES_REQUIRED' ||
        msg.toLowerCase().includes('terms & conditions')
      ) {
        setSigninRequiresPolicies(true);
      }
      setErrorMsg(msg);
    } finally {
      setAppleLoading(false);
    }
  };

  const handleChangePasswordAction = async () => {
    if (!onChangePassword || changePassLoading) return;
    if (changeNewPassword.length < 6) {
      setErrorMsg('New password must be at least 6 characters.');
      return;
    }
    setChangePassLoading(true);
    setErrorMsg('');
    setInfoMsg('');
    try {
      await onChangePassword({
        currentPassword,
        newPassword: changeNewPassword,
      });
      setCurrentPassword('');
      setChangeNewPassword('');
      setChangePassOpen(false);
      setInfoMsg('Your password has been updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not change password.');
    } finally {
      setChangePassLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sign-in-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-[#141A13]/55 backdrop-blur-xs overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full max-h-[95dvh] sm:max-h-[92vh] flex flex-col overflow-hidden my-auto transition-all duration-200 ${
          traveler
            ? `bg-white dark:bg-[#151B14] border border-[#DCE3D9] dark:border-[#2A3327] text-[#181D17] dark:text-[#EEF2EC] rounded-2xl shadow-2xl ${
                (isOwner && ownerTab !== 'account') || (!isOwner && clientTab === 'payments')
                  ? 'max-w-2xl'
                  : 'max-w-md'
              }`
            : 'max-w-[400px] bg-[#22281D]/92 backdrop-blur-xl border border-[#56634D]/45 text-[#F4F5F0] rounded-[22px] shadow-[0_24px_70px_rgba(8,12,8,0.62)]'
        }`}
      >
        {traveler ? (
          /* Signed-in Header (Owner / Organiser / Traveler) */
          <div className="shrink-0 px-3.5 sm:px-6 py-3 sm:py-4 border-b border-[#EDF1EB] dark:border-[#242D22] bg-[#F8FAF7] dark:bg-[#1B2219] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={
                  theme === 'dark'
                    ? '/assets/aistudio/Group_85_a2166d2d.png'
                    : '/assets/aistudio/Group_85__2__bd7e83fa.png'
                }
                alt="SIK Safaris"
                referrerPolicy="no-referrer"
                className="h-7 sm:h-8 w-auto object-contain select-none shrink-0 drop-shadow-[0_1px_2px_rgba(24,29,23,0.18)]"
              />
              <div className="min-w-0">
                <h2
                  id="sign-in-modal-title"
                  className="font-display text-base sm:text-lg font-bold text-[#181D17] dark:text-[#EEF2EC] truncate"
                >
                  {isOwner
                    ? 'Owner Account & Desk'
                    : isOrganizer
                    ? 'Trip Organiser Account'
                    : 'Traveler Account'}
                </h2>
                <p className="hidden sm:block text-[11px] text-[#5A6657] dark:text-[#A4B0A0] truncate">
                  {isOwner
                    ? 'Manage your profile, clients, inbox & settings'
                    : isOrganizer
                    ? 'Access your Trip Organiser Desk & theme settings'
                    : 'Manage your profile, trips & theme settings'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {isOwner && (
                <button
                  type="button"
                  onClick={() => setOwnerTab('feedback')}
                  aria-label={`View notifications and feedback (${unreadFeedbackCount} unread)`}
                  className={`relative p-2 rounded-xl transition-colors cursor-pointer ${
                    ownerTab === 'feedback'
                      ? 'bg-[#2B302A] text-white'
                      : 'text-[#2E502B] dark:text-[#9FC999] hover:bg-[#EDF1EB] dark:hover:bg-[#242E22]'
                  }`}
                >
                  <Bell className="w-4 h-4" aria-hidden="true" />
                  {unreadFeedbackCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[#B91C1C] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {unreadFeedbackCount}
                    </span>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close sign in dialog"
                className="p-2 rounded-xl text-[#5A6657] dark:text-[#A4B0A0] hover:text-[#181D17] dark:hover:text-white hover:bg-[#EDF1EB] dark:hover:bg-[#242E22] transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
          /* Unauthenticated Sign-In / Sign-Up Box Header matching dark olive glass design */
          <div className="shrink-0 relative px-6 pt-6 pb-2">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close sign in dialog"
              className="absolute right-4 top-4 p-1.5 rounded-xl text-[#9DA895] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex flex-col items-center text-center">
              <img
                src="/assets/aistudio/Group_39__1__603864b7.png"
                alt="SIK Safaris"
                referrerPolicy="no-referrer"
                className="h-9 w-auto object-contain select-none brightness-0 invert opacity-95"
              />
              <h2 id="sign-in-modal-title" className="sr-only">
                {authMode === 'forgot'
                  ? 'Reset your password'
                  : portalType === 'organizer'
                  ? organizerAuthSubMode === 'apply'
                    ? 'Apply as a Trip Organiser'
                    : 'Trip Organiser Sign In'
                  : authMode === 'signup'
                  ? 'Sign Up'
                  : 'Sign In'}
              </h2>
            </div>

            {authMode !== 'forgot' ? (
              <div className="mt-5 border-b border-white/12 text-center">
                <div className="inline-block pb-2.5 px-4 text-sm font-semibold text-white relative">
                  <span>
                    {portalType === 'organizer'
                      ? organizerAuthSubMode === 'apply'
                        ? 'Apply as Trip Organiser'
                        : 'Organiser Sign In'
                      : authMode === 'signup'
                      ? 'Sign Up'
                      : 'Sign In'}
                  </span>
                  <span className="absolute left-0 right-0 -bottom-px h-[2px] bg-[#EFECE6]" />
                </div>
              </div>
            ) : (
              <div className="mt-4 pb-2.5 border-b border-white/12 text-center">
                <p className="text-sm font-semibold text-white">Reset Password</p>
                <p className="text-[11px] text-[#9DA895] mt-0.5">
                  Request a 6-digit code and set a new password
                </p>
              </div>
            )}
          </div>
        )}

        {/* Owner Account Navigation Tabs — Smart Icon-Led Strip + Collapsible Tools */}
        {isOwner && (
          <div className="shrink-0 px-3 sm:px-6 py-2.5 border-b border-[#EDF1EB] dark:border-[#242D22] bg-[#F8FAF7] dark:bg-[#1B2219] space-y-2.5">
            <div className="flex items-center justify-between gap-1.5 sm:gap-2">
              <div
                role="tablist"
                aria-label="Owner account sections"
                className="flex items-center gap-1 flex-1 p-1 rounded-xl bg-[#EDF1EB] dark:bg-[#151B14] border border-[#DCE3D9] dark:border-[#2E382B]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={ownerTab === 'account'}
                  aria-label="Account"
                  title="Account"
                  onClick={() => setOwnerTab('account')}
                  className={`inline-flex items-center justify-center gap-1.5 min-h-[36px] py-2 rounded-lg transition-all duration-200 cursor-pointer ${
                    ownerTab === 'account'
                      ? 'flex-1 px-2.5 sm:px-3 bg-[#2B302A] text-white shadow-xs'
                      : 'px-2.5 sm:px-3 text-[#4C5849] dark:text-[#CBD5C8] hover:text-[#181D17] dark:hover:text-white'
                  }`}
                >
                  <UserCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {ownerTab === 'account' && (
                    <span className="text-[11px] sm:text-xs font-semibold whitespace-nowrap">
                      Account
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={ownerTab === 'clients'}
                  aria-label={`Registered Clients (${clientAccounts.length + coOwners.length + organizers.length})`}
                  title={`Registered Clients (${clientAccounts.length + coOwners.length + organizers.length})`}
                  onClick={() => setOwnerTab('clients')}
                  className={`relative inline-flex items-center justify-center gap-1.5 min-h-[36px] py-2 rounded-lg transition-all duration-200 cursor-pointer ${
                    ownerTab === 'clients'
                      ? 'flex-1 px-2.5 sm:px-3 bg-[#2B302A] text-white shadow-xs'
                      : 'px-2.5 sm:px-3 text-[#4C5849] dark:text-[#CBD5C8] hover:text-[#181D17] dark:hover:text-white'
                  }`}
                >
                  <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {ownerTab === 'clients' && (
                    <span className="text-[11px] sm:text-xs font-semibold whitespace-nowrap">
                      Clients
                    </span>
                  )}
                  <span className="text-[10px] font-bold leading-none tabular-nums opacity-85">
                    {clientAccounts.length + coOwners.length + organizers.length}
                  </span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={ownerTab === 'feedback'}
                  aria-label={`Notifications (${unreadFeedbackCount} unread)`}
                  title={`Notifications (${unreadFeedbackCount} unread)`}
                  onClick={() => setOwnerTab('feedback')}
                  className={`relative inline-flex items-center justify-center gap-1.5 min-h-[36px] py-2 rounded-lg transition-all duration-200 cursor-pointer ${
                    ownerTab === 'feedback'
                      ? 'flex-1 px-2.5 sm:px-3 bg-[#2B302A] text-white shadow-xs'
                      : 'px-2.5 sm:px-3 text-[#4C5849] dark:text-[#CBD5C8] hover:text-[#181D17] dark:hover:text-white'
                  }`}
                >
                  <Bell className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {ownerTab === 'feedback' && (
                    <span className="text-[11px] sm:text-xs font-semibold whitespace-nowrap">
                      Notifications
                    </span>
                  )}
                  {unreadFeedbackCount > 0 && (
                    <span className="min-w-[15px] h-[15px] px-1 rounded-full bg-[#B91C1C] text-white text-[9px] font-bold inline-flex items-center justify-center tabular-nums">
                      {unreadFeedbackCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={ownerTab === 'settings'}
                  aria-label="Settings"
                  title="Settings"
                  onClick={() => setOwnerTab('settings')}
                  className={`inline-flex items-center justify-center gap-1.5 min-h-[36px] py-2 rounded-lg transition-all duration-200 cursor-pointer ${
                    ownerTab === 'settings'
                      ? 'flex-1 px-2.5 sm:px-3 bg-[#2B302A] text-white shadow-xs'
                      : 'px-2.5 sm:px-3 text-[#4C5849] dark:text-[#CBD5C8] hover:text-[#181D17] dark:hover:text-white'
                  }`}
                >
                  <Settings className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {ownerTab === 'settings' && (
                    <span className="text-[11px] sm:text-xs font-semibold whitespace-nowrap">
                      Settings
                    </span>
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setOwnerToolsOpen((prev) => !prev)}
                aria-expanded={ownerToolsOpen}
                aria-label={ownerToolsOpen ? 'Hide Desk Tools' : 'Open Desk Tools'}
                title="Desk Tools"
                className={`relative shrink-0 inline-flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-[38px] px-2.5 sm:px-3 rounded-xl border text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  ownerToolsOpen
                    ? 'border-[#2E502B] bg-[#2E502B] text-white'
                    : 'border-[#C7D8C2] dark:border-[#394B35] bg-[#EDF6EB] dark:bg-[#1E2E1B] text-[#14532D] dark:text-[#CBE6C6]'
                }`}
              >
                <Briefcase className="w-4 h-4 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{ownerToolsOpen ? 'Hide Tools' : 'Desk Tools'}</span>
                {(pendingPaymentsCount > 0 || pendingOrganizersCount > 0) && (
                  <span className="min-w-[16px] h-[16px] px-1 rounded-full bg-[#B45309] text-white text-[9px] font-bold inline-flex items-center justify-center tabular-nums">
                    {pendingPaymentsCount + pendingOrganizersCount}
                  </span>
                )}
              </button>
            </div>

            {ownerToolsOpen && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1">
                {onOpenOwnerPayments && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenOwnerPayments();
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-semibold text-[#14532D] dark:text-[#CBE6C6] bg-white dark:bg-[#151B14] hover:bg-[#EDF6EB] border border-[#C7D8C2] dark:border-[#394B35] cursor-pointer"
                  >
                    <Wallet className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate tabular-nums">
                      Payments{pendingPaymentsCount > 0 ? ` (${pendingPaymentsCount})` : ''}
                    </span>
                  </button>
                )}
                {onOpenOwnerOrganizers && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenOwnerOrganizers();
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-semibold text-[#14532D] dark:text-[#CBE6C6] bg-white dark:bg-[#151B14] hover:bg-[#EDF6EB] border border-[#C7D8C2] dark:border-[#394B35] cursor-pointer"
                  >
                    <Building2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate tabular-nums">
                      Organisers{pendingOrganizersCount > 0 ? ` (${pendingOrganizersCount})` : ''}
                    </span>
                  </button>
                )}
                {onOpenPartnersDashboard && (
                  <button
                    type="button"
                    onClick={onOpenPartnersDashboard}
                    className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-semibold text-[#181D17] dark:text-[#EEF2EC] bg-white dark:bg-[#151B14] hover:bg-[#EDF1EB] border border-[#DCE3D9] dark:border-[#2E382B] cursor-pointer"
                  >
                    <Briefcase className="w-3.5 h-3.5 text-[#2E502B] dark:text-[#9FC999] shrink-0" aria-hidden="true" />
                    <span className="truncate tabular-nums">Partners ({partnersCount})</span>
                  </button>
                )}
                {onOpenOwnerEvents && (
                  <button
                    type="button"
                    onClick={onOpenOwnerEvents}
                    className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-semibold text-[#181D17] dark:text-[#EEF2EC] bg-white dark:bg-[#151B14] hover:bg-[#EDF1EB] border border-[#DCE3D9] dark:border-[#2E382B] cursor-pointer"
                  >
                    <CalendarDays className="w-3.5 h-3.5 text-[#2E502B] dark:text-[#9FC999] shrink-0" aria-hidden="true" />
                    <span className="truncate tabular-nums">Events ({incomingEventsCount})</span>
                  </button>
                )}
                {onOpenOwnerTickets && (
                  <button
                    type="button"
                    onClick={onOpenOwnerTickets}
                    className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-semibold text-[#181D17] dark:text-[#EEF2EC] bg-white dark:bg-[#151B14] hover:bg-[#EDF1EB] border border-[#DCE3D9] dark:border-[#2E382B] cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5 text-[#2E502B] dark:text-[#9FC999] shrink-0" aria-hidden="true" />
                    <span className="truncate tabular-nums">Tickets ({ticketsCount})</span>
                  </button>
                )}
                {onOpenPermitScanners && (
                  <button
                    type="button"
                    onClick={onOpenPermitScanners}
                    className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-semibold text-[#181D17] dark:text-[#EEF2EC] bg-white dark:bg-[#151B14] hover:bg-[#EDF1EB] border border-[#DCE3D9] dark:border-[#2E382B] cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-[#2E502B] dark:text-[#9FC999] shrink-0" aria-hidden="true" />
                    <span className="truncate tabular-nums">Scanners ({scannerDevicesCount})</span>
                  </button>
                )}
                {onOpenPackagesPage && (
                  <button
                    type="button"
                    onClick={onOpenPackagesPage}
                    className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-semibold text-[#181D17] dark:text-[#EEF2EC] bg-white dark:bg-[#151B14] hover:bg-[#EDF1EB] border border-[#DCE3D9] dark:border-[#2E382B] cursor-pointer"
                  >
                    <Compass className="w-3.5 h-3.5 text-[#2E502B] dark:text-[#9FC999] shrink-0" aria-hidden="true" />
                    <span className="truncate tabular-nums">Packages ({packagesCount})</span>
                  </button>
                )}
                {onOpenQrScanner && (
                  <button
                    type="button"
                    onClick={onOpenQrScanner}
                    className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-semibold text-white bg-[#2E502B] hover:bg-[#1F3A1D] cursor-pointer"
                  >
                    <ScanLine className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>QR Scanner</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Signed-in Client & Organiser Account Tabs */}
        {traveler && !isOwner && (
          <div className="shrink-0 px-3 sm:px-6 py-2.5 border-b border-[#EDF1EB] dark:border-[#242D22] bg-[#F8FAF7] dark:bg-[#1B2219]">
            <div
              role="tablist"
              aria-label="Account sections"
              className={`grid gap-1 p-1 rounded-xl bg-[#EDF1EB] dark:bg-[#151B14] border border-[#DCE3D9] dark:border-[#2E382B] ${
                isOrganizer ? 'grid-cols-2' : 'grid-cols-3'
              }`}
            >
              <button
                type="button"
                role="tab"
                aria-selected={clientTab === 'profile'}
                onClick={() => setClientTab('profile')}
                className={`inline-flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 sm:py-2 rounded-lg text-[10px] sm:text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  clientTab === 'profile'
                    ? 'bg-[#2B302A] text-white shadow-xs'
                    : 'text-[#4C5849] dark:text-[#CBD5C8] hover:text-[#181D17] dark:hover:text-white'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>My Profile</span>
              </button>
              {!isOrganizer && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={clientTab === 'payments'}
                  onClick={() => setClientTab('payments')}
                  className={`inline-flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 sm:py-2 rounded-lg text-[10px] sm:text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    clientTab === 'payments'
                      ? 'bg-[#2B302A] text-white shadow-xs'
                      : 'text-[#4C5849] dark:text-[#CBD5C8] hover:text-[#181D17] dark:hover:text-white'
                  }`}
                >
                  <CreditCard className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="tabular-nums">
                    Trips (
                    {
                      bookings.filter(
                        (b) =>
                          b.travelerEmail.trim().toLowerCase() ===
                          traveler.email.trim().toLowerCase()
                      ).length
                    }
                    )
                  </span>
                </button>
              )}
              <button
                type="button"
                role="tab"
                aria-selected={clientTab === 'settings'}
                onClick={() => setClientTab('settings')}
                className={`inline-flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 sm:py-2 rounded-lg text-[10px] sm:text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  clientTab === 'settings'
                    ? 'bg-[#2B302A] text-white shadow-xs'
                    : 'text-[#4C5849] dark:text-[#CBD5C8] hover:text-[#181D17] dark:hover:text-white'
                }`}
              >
                <Settings className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Settings</span>
              </button>
            </div>
          </div>
        )}

        {/* Owner View: Registered Clients, Co-Owners & Trip Organisers */}
        {isOwner && ownerTab === 'clients' ? (
          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#EDF1EB] dark:bg-[#1E261C] border border-[#DCE3D9] dark:border-[#2E382B]">
                <button
                  type="button"
                  onClick={() => setDirectoryFilter('clients')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    directoryFilter === 'clients'
                      ? 'bg-[#2B302A] dark:bg-[#4A7043] text-white shadow-2xs'
                      : 'text-[#4C5849] dark:text-[#CBD5C8] hover:text-[#181D17] dark:hover:text-white'
                  }`}
                >
                  Traveler Clients ({clientAccounts.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDirectoryFilter('co-owners')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    directoryFilter === 'co-owners'
                      ? 'bg-[#2B302A] dark:bg-[#4A7043] text-white shadow-2xs'
                      : 'text-[#4C5849] dark:text-[#CBD5C8] hover:text-[#181D17] dark:hover:text-white'
                  }`}
                >
                  Co-Owners ({coOwners.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDirectoryFilter('organizers')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    directoryFilter === 'organizers'
                      ? 'bg-[#2B302A] dark:bg-[#4A7043] text-white shadow-2xs'
                      : 'text-[#4C5849] dark:text-[#CBD5C8] hover:text-[#181D17] dark:hover:text-white'
                  }`}
                >
                  Trip Organisers ({organizers.length})
                </button>
              </div>

              {onConnectCloudSync && (
                <button
                  type="button"
                  disabled={cloudConnecting}
                  onClick={async () => {
                    setCloudConnecting(true);
                    setClientAdminFeedback(null);
                    try {
                      await onConnectCloudSync();
                      setClientAdminFeedback({
                        type: 'success',
                        text: 'Cloud records synced cleanly across sessions.',
                      });
                    } catch (err) {
                      setClientAdminFeedback({
                        type: 'error',
                        text:
                          err instanceof Error
                            ? err.message
                            : 'Could not complete cloud sync.',
                      });
                    } finally {
                      setCloudConnecting(false);
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-50 ${
                    cloudConnected
                      ? 'border-[#B8D8B0] dark:border-[#394B35] bg-[#EDF6EB] dark:bg-[#1E2E1B] text-[#14532D] dark:text-[#CBE6C6] hover:bg-[#DCEFD7] dark:hover:bg-[#263823]'
                      : 'border-[#2E502B] bg-[#2E502B] text-white hover:bg-[#1F3A1D]'
                  }`}
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${cloudConnecting ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>
                    {cloudConnecting
                      ? 'Syncing...'
                      : cloudConnected
                      ? 'Refresh Cloud Records'
                      : 'Sync Cloud Records (Google)'}
                  </span>
                </button>
              )}
            </div>

            <div className="space-y-2">
              <div className="relative">
                <Search
                  className="w-4 h-4 text-[#6B7768] dark:text-[#8E9B8A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={clientSearch}
                  onChange={(e) => setClientSearch(e.target.value)}
                  placeholder={
                    directoryFilter === 'co-owners'
                      ? 'Search co-owners by name, email, or phone...'
                      : directoryFilter === 'organizers'
                      ? 'Search organisers by business, contact, email, or code...'
                      : 'Search by username, name, email, phone, or invite code...'
                  }
                  aria-label="Search registered users"
                  className="w-full min-h-[42px] pl-10 pr-4 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] text-sm text-[#181D17] dark:text-[#EEF3EC] placeholder:text-[#7A8677] dark:placeholder:text-[#7F8C7C] focus:bg-white dark:focus:bg-[#151B14]"
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#5A6657] dark:text-[#A4B2A0] px-0.5">
                <span>
                  {directoryFilter === 'co-owners' ? (
                    <>
                      Showing <strong className="text-[#181D17] dark:text-[#EEF3EC]">{filteredCoOwners.length}</strong> of{' '}
                      <strong className="text-[#181D17] dark:text-[#EEF3EC]">{coOwners.length}</strong> registered{' '}
                      {coOwners.length === 1 ? 'co-owner' : 'co-owners'}
                    </>
                  ) : directoryFilter === 'organizers' ? (
                    <>
                      Showing <strong className="text-[#181D17] dark:text-[#EEF3EC]">{filteredOrganizers.length}</strong> of{' '}
                      <strong className="text-[#181D17] dark:text-[#EEF3EC]">{organizers.length}</strong>{' '}
                      {organizers.length === 1 ? 'trip organiser' : 'trip organisers'}
                    </>
                  ) : (
                    <>
                      Showing <strong className="text-[#181D17] dark:text-[#EEF3EC]">{filteredClients.length}</strong> of{' '}
                      <strong className="text-[#181D17] dark:text-[#EEF3EC]">{clientAccounts.length}</strong> registered{' '}
                      {clientAccounts.length === 1 ? 'client' : 'clients'}
                    </>
                  )}
                </span>
                {clientSearch.trim() && (
                  <button
                    type="button"
                    onClick={() => setClientSearch('')}
                    className="font-semibold text-[#2E502B] dark:text-[#B8D8B0] hover:underline cursor-pointer"
                  >
                    Clear search
                  </button>
                )}
              </div>
            </div>

            {clientAdminFeedback && (
              <div
                role={clientAdminFeedback.type === 'error' ? 'alert' : 'status'}
                className={`text-xs font-medium rounded-xl px-3.5 py-2.5 border flex items-center justify-between gap-2 ${
                  clientAdminFeedback.type === 'error'
                    ? 'bg-[#FEF2F2] dark:bg-[#2F1515] border-[#FECACA] dark:border-[#7F1D1D] text-[#991B1B] dark:text-[#FCA5A5]'
                    : 'bg-[#EDF3EB] dark:bg-[#1E2E1B] border-[#C7D8C2] dark:border-[#394B35] text-[#1F3A1D] dark:text-[#CBE6C6]'
                }`}
              >
                <span>{clientAdminFeedback.text}</span>
                <button
                  type="button"
                  onClick={() => setClientAdminFeedback(null)}
                  aria-label="Dismiss notice"
                  className="p-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            {directoryFilter === 'co-owners' ? (
              filteredCoOwners.length === 0 ? (
                <div className="py-10 px-4 text-center rounded-xl border border-dashed border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219]">
                  <ShieldCheck className="w-6 h-6 text-[#5A6657] dark:text-[#A4B2A0] mx-auto mb-2" aria-hidden="true" />
                  <p className="text-sm font-semibold text-[#181D17] dark:text-[#EEF3EC]">
                    {coOwners.length === 0 ? 'No Co-Owners found yet.' : 'No Co-Owners match your search.'}
                  </p>
                  <p className="mt-1 text-xs text-[#5A6657] dark:text-[#A4B2A0]">
                    Add or manage Co-Owners in the Co-Owners &amp; Partners section.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="divide-y divide-[#EDF1EB] dark:divide-[#242D22] border border-[#DCE3D9] dark:border-[#2E382B] rounded-xl overflow-hidden">
                    {filteredCoOwners.map((co) => {
                      const whatsappHref = formatWhatsAppHref(co.whatsapp || co.phone);
                      return (
                        <div key={co.email} className="p-3.5 sm:p-4 bg-white dark:bg-[#171D16] space-y-2.5">
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                            <div className="flex items-start gap-3 min-w-0 flex-1">
                              <div className="w-10 h-10 rounded-full bg-[#EDF6EB] dark:bg-[#1E2E1B] border border-[#B8D8B0] dark:border-[#394B35] flex items-center justify-center overflow-hidden shrink-0 text-xs font-bold text-[#2E502B] dark:text-[#B8D8B0]">
                                {co.avatarUrl ? (
                                  <img
                                    src={co.avatarUrl}
                                    alt={co.name}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  co.name
                                    .split(' ')
                                    .map((part) => part[0])
                                    .slice(0, 2)
                                    .join('')
                                    .toUpperCase()
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="text-sm font-semibold text-[#181D17] dark:text-[#EEF3EC] truncate">
                                    {co.name}
                                  </p>
                                  <span
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                      co.isPrimary
                                        ? 'bg-[#2B302A] dark:bg-[#4A7043] text-white'
                                        : 'bg-[#EDF6EB] dark:bg-[#1E2E1B] text-[#14532D] dark:text-[#CBE6C6] border border-[#B8D8B0] dark:border-[#394B35]'
                                    }`}
                                  >
                                    {co.isPrimary ? 'Primary Owner' : 'Co-Owner'}
                                  </span>
                                  {co.isCurrentUser && (
                                    <span className="px-2 py-0.5 rounded-md bg-[#F0F7EE] dark:bg-[#1E2E1B] border border-[#C7D8C2] dark:border-[#394B35] text-[10px] font-semibold text-[#2E502B] dark:text-[#B8D8B0]">
                                      You
                                    </span>
                                  )}
                                  <span className="px-2 py-0.5 rounded-md bg-[#F8FAF7] dark:bg-[#1B2219] border border-[#DCE3D9] dark:border-[#2E382B] text-[10px] font-medium text-[#4C5849] dark:text-[#CBD5C8]">
                                    {co.hasPasswordSet || co.policiesAcceptedAt
                                      ? 'Active Account'
                                      : 'Awaiting First Sign-In'}
                                  </span>
                                </div>
                                <p className="text-xs text-[#4C5849] dark:text-[#A4B2A0] truncate mt-0.5">{co.email}</p>
                                {(co.phone || co.whatsapp) && (
                                  <p className="text-xs font-mono text-[#2E502B] dark:text-[#B8D8B0] tabular-nums mt-0.5 break-all">
                                    {co.phone ? `Phone: ${co.phone}` : ''}
                                    {co.phone && co.whatsapp ? ' · ' : ''}
                                    {co.whatsapp ? `WhatsApp: ${co.whatsapp}` : ''}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="pt-2 border-t border-[#EDF1EB] dark:border-[#242D22] flex flex-wrap items-center gap-1.5 text-[11px]">
                            <a
                              href={`mailto:${co.email}`}
                              className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] hover:bg-[#EDF1EB] dark:hover:bg-[#222A20] font-semibold text-[#181D17] dark:text-[#EEF3EC] transition-colors"
                            >
                              <Mail className="w-3 h-3 text-[#2E502B] dark:text-[#B8D8B0]" aria-hidden="true" />
                              <span>Email</span>
                            </a>
                            {co.phone && (
                              <a
                                href={`tel:${co.phone.replace(/\s+/g, '')}`}
                                className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-lg border border-[#C7D8C2] dark:border-[#394B35] bg-[#EDF3EB] dark:bg-[#1E2E1B] hover:bg-[#DCE7D8] font-semibold text-[#1F3A1D] dark:text-[#CBE6C6] transition-colors"
                              >
                                <Phone className="w-3 h-3" aria-hidden="true" />
                                <span>Call</span>
                              </a>
                            )}
                            {whatsappHref && (
                              <a
                                href={whatsappHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-lg border border-[#B8D8B0] dark:border-[#394B35] bg-[#EDF6EB] dark:bg-[#1E2E1B] hover:bg-[#DCEFD7] font-semibold text-[#14532D] dark:text-[#B8D8B0] transition-colors"
                              >
                                <MessageCircle className="w-3 h-3" aria-hidden="true" />
                                <span>WhatsApp</span>
                              </a>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {onOpenPartnersDashboard && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={onOpenPartnersDashboard}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-xs font-semibold cursor-pointer"
                      >
                        <Briefcase className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Add or Manage Co-Owners</span>
                      </button>
                    </div>
                  )}
                </div>
              )
            ) : directoryFilter === 'organizers' ? (
              filteredOrganizers.length === 0 ? (
                <div className="py-10 px-4 text-center rounded-xl border border-dashed border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219]">
                  <Building2 className="w-6 h-6 text-[#5A6657] dark:text-[#A4B2A0] mx-auto mb-2" aria-hidden="true" />
                  <p className="text-sm font-semibold text-[#181D17] dark:text-[#EEF3EC]">
                    {organizers.length === 0
                      ? 'No Trip Organisers registered yet.'
                      : 'No Trip Organisers match your search.'}
                  </p>
                  <p className="mt-1 text-xs text-[#5A6657] dark:text-[#A4B2A0]">
                    Organisers who apply or are added in Trip Organisers appear here.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#EDF1EB] dark:divide-[#242D22] border border-[#DCE3D9] dark:border-[#2E382B] rounded-xl overflow-hidden">
                  {filteredOrganizers.map((org) => {
                    const whatsappHref = formatWhatsAppHref(org.whatsapp || org.phone);
                    return (
                      <div key={org.id} className="p-3.5 sm:p-4 bg-white dark:bg-[#171D16] space-y-2.5">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                          <div className="flex items-start gap-3 min-w-0 flex-1">
                            <div className="w-10 h-10 rounded-full bg-[#EDF1EB] dark:bg-[#1E261C] border border-[#C7D8C2] dark:border-[#394B35] flex items-center justify-center overflow-hidden shrink-0 text-xs font-bold text-[#2E502B] dark:text-[#B8D8B0]">
                              {org.logoUrl || org.avatarUrl ? (
                                <img
                                  src={org.logoUrl || org.avatarUrl}
                                  alt={org.businessName}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                (org.initials || org.businessName.slice(0, 2)).toUpperCase()
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="text-sm font-semibold text-[#181D17] dark:text-[#EEF3EC] truncate">
                                  {org.businessName}
                                </p>
                                <span
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                                    org.status === 'approved'
                                      ? 'bg-[#EDF6EB] dark:bg-[#1E2E1B] text-[#14532D] dark:text-[#CBE6C6] border border-[#B8D8B0] dark:border-[#394B35]'
                                      : org.status === 'kicked'
                                      ? 'bg-[#FEF2F2] dark:bg-[#2F1515] text-[#991B1B] dark:text-[#FCA5A5] border border-[#FECACA] dark:border-[#7F1D1D]'
                                      : 'bg-[#FEF3C7] dark:bg-[#342812] text-[#92400E] dark:text-amber-300 border border-[#FDE68A] dark:border-amber-800/50'
                                  }`}
                                >
                                  {org.status}
                                </span>
                                {org.inviteCode && (
                                  <span className="px-2 py-0.5 rounded-md bg-[#F8FAF7] dark:bg-[#1B2219] border border-[#DCE3D9] dark:border-[#2E382B] text-[10px] font-mono font-bold text-[#2E502B] dark:text-[#B8D8B0]">
                                    Code: {org.inviteCode}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-[#4C5849] dark:text-[#CBD5C8] truncate mt-0.5">
                                {org.contactPerson} · {org.email}
                              </p>
                              <p className="text-xs text-[#5A6657] dark:text-[#A4B2A0] mt-0.5">
                                {org.location ? `${org.location}, ` : ''}
                                {org.country}
                                {org.phone ? ` · ${org.phone}` : ''}
                              </p>
                            </div>
                          </div>
                          <span className="text-[11px] text-[#5A6657] dark:text-[#A4B2A0] shrink-0">
                            Joined {formatShortDate(org.createdAt)}
                          </span>
                        </div>

                        <div className="pt-2 border-t border-[#EDF1EB] dark:border-[#242D22] flex flex-wrap items-center gap-1.5 text-[11px]">
                          {onOpenOwnerOrganizers && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenOwnerOrganizers(org.id);
                              }}
                              className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-lg bg-[#2E502B] hover:bg-[#1F3A1D] font-semibold text-white transition-colors cursor-pointer"
                            >
                              <Building2 className="w-3 h-3" aria-hidden="true" />
                              <span>Manage Organiser</span>
                            </button>
                          )}
                          <a
                            href={`mailto:${org.email}`}
                            className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] hover:bg-[#EDF1EB] dark:hover:bg-[#222A20] font-semibold text-[#181D17] dark:text-[#EEF3EC] transition-colors"
                          >
                            <Mail className="w-3 h-3 text-[#2E502B] dark:text-[#B8D8B0]" aria-hidden="true" />
                            <span>Email</span>
                          </a>
                          {whatsappHref && (
                            <a
                              href={whatsappHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-lg border border-[#B8D8B0] dark:border-[#394B35] bg-[#EDF6EB] dark:bg-[#1E2E1B] hover:bg-[#DCEFD7] font-semibold text-[#14532D] dark:text-[#B8D8B0] transition-colors"
                            >
                              <MessageCircle className="w-3 h-3" aria-hidden="true" />
                              <span>WhatsApp</span>
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            ) : filteredClients.length === 0 ? (
              <div className="py-10 px-4 text-center rounded-xl border border-dashed border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219]">
                <Users className="w-6 h-6 text-[#5A6657] dark:text-[#A4B2A0] mx-auto mb-2" aria-hidden="true" />
                <p className="text-sm font-semibold text-[#181D17] dark:text-[#EEF3EC]">
                  {clientAccounts.length === 0
                    ? 'No client accounts created yet.'
                    : 'No registered clients match your search.'}
                </p>
                <p className="mt-1 text-xs text-[#5A6657] dark:text-[#A4B2A0]">
                  Clients who register via Create account or Google Sign-In appear here automatically.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#EDF1EB] dark:divide-[#242D22] border border-[#DCE3D9] dark:border-[#2E382B] rounded-xl overflow-hidden">
                {filteredClients.map((client) => {
                  const clientBookingCount = bookings.filter(
                    (b) => b.travelerEmail.trim().toLowerCase() === client.email.toLowerCase()
                  ).length;
                  const whatsappNumber = client.whatsapp || client.phone;
                  const whatsappHref = formatWhatsAppHref(whatsappNumber);
                  const isUnlockPanelOpen = unlockingClientId === client.id;
                  const isDeleteConfirmOpen = confirmDeleteClientId === client.id;

                  return (
                    <div
                      key={client.id}
                      className="p-3.5 sm:p-4 bg-white dark:bg-[#171D16] space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <div className="w-10 h-10 rounded-full bg-[#EDF1EB] dark:bg-[#1E261C] border border-[#C7D8C2] dark:border-[#394B35] flex items-center justify-center overflow-hidden shrink-0 text-xs font-bold text-[#2E502B] dark:text-[#B8D8B0]">
                            {client.avatarUrl ? (
                              <img
                                src={client.avatarUrl}
                                alt={client.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              client.name
                                .split(' ')
                                .map((part) => part[0])
                                .slice(0, 2)
                                .join('')
                                .toUpperCase()
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-semibold text-[#181D17] dark:text-[#EEF3EC] truncate">
                                {client.name}
                              </p>
                              {client.isLocked && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FEF2F2] dark:bg-[#2F1515] border border-[#FECACA] dark:border-[#7F1D1D] text-[10px] font-bold text-[#991B1B] dark:text-[#FCA5A5]">
                                  <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                                  <span>Locked</span>
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[#4C5849] dark:text-[#A4B2A0] truncate">{client.email}</p>
                            {(client.phone || client.whatsapp) && (
                              <p className="text-xs font-mono text-[#2E502B] dark:text-[#B8D8B0] tabular-nums mt-0.5 break-all">
                                {client.phone ? `Phone: ${client.phone}` : ''}
                                {client.phone && client.whatsapp ? ' · ' : ''}
                                {client.whatsapp ? `WhatsApp: ${client.whatsapp}` : ''}
                              </p>
                            )}
                            {(client.invitedByOrganizerName || client.inviteCodeUsed) && (
                              <p className="mt-1 text-[11px] font-medium text-[#1F3A1D] dark:text-[#B8D8B0]">
                                Organiser Invite: <span className="font-mono font-bold">{client.inviteCodeUsed}</span>
                                {client.invitedByOrganizerName ? ` · ${client.invitedByOrganizerName}` : ''}
                              </p>
                            )}
                            {client.isLocked && client.lockedReason && (
                              <p className="mt-1 text-[11px] font-medium text-[#991B1B] dark:text-[#FCA5A5]">
                                Reason: {client.lockedReason}
                              </p>
                            )}
                            {client.pendingResetCode && (
                              <p className="mt-1.5 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#FEF3C7] dark:bg-[#342812] border border-[#FDE68A] dark:border-amber-800/50 text-[11px] font-mono font-semibold text-[#92400E] dark:text-amber-300 tabular-nums">
                                <KeyRound className="w-3 h-3" aria-hidden="true" />
                                <span>Reset code: {client.pendingResetCode}</span>
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#5A6657] dark:text-[#A4B2A0] tabular-nums shrink-0 sm:pt-0.5">
                          <span>Joined {formatShortDate(client.createdAt)}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#2E502B] dark:text-[#B8D8B0]">
                            {clientBookingCount}{' '}
                            {clientBookingCount === 1 ? 'booking' : 'bookings'}
                          </span>
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-[#EDF1EB] dark:border-[#242D22] flex flex-wrap items-center gap-1.5 text-[11px]">
                        {onUnlockClientAccount && (
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteClientId(null);
                              if (isUnlockPanelOpen) {
                                setUnlockingClientId(null);
                                setUnlockTempPassword('');
                              } else {
                                setUnlockingClientId(client.id);
                                setUnlockTempPassword('');
                              }
                            }}
                            className={`inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-lg border font-semibold transition-colors cursor-pointer ${
                              client.isLocked || isUnlockPanelOpen
                                ? 'border-[#2E502B] bg-[#2E502B] text-white hover:bg-[#1F3A1D]'
                                : 'border-[#B8D8B0] dark:border-[#394B35] bg-[#EDF6EB] dark:bg-[#1E2E1B] hover:bg-[#DCEFD7] text-[#14532D] dark:text-[#CBE6C6]'
                            }`}
                          >
                            <Unlock className="w-3 h-3" aria-hidden="true" />
                            <span>{client.isLocked ? 'Unlock Account' : 'Unlock / Recover'}</span>
                          </button>
                        )}
                        {onGenerateClientResetCode && (
                          <button
                            type="button"
                            disabled={generatingCodeId === client.id}
                            onClick={async () => {
                              setGeneratingCodeId(client.id);
                              try {
                                await onGenerateClientResetCode(client.id);
                              } finally {
                                setGeneratingCodeId(null);
                              }
                            }}
                            className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] hover:bg-[#EDF1EB] dark:hover:bg-[#222A20] font-semibold text-[#181D17] dark:text-[#EEF3EC] transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <KeyRound className="w-3 h-3 text-[#2E502B] dark:text-[#B8D8B0]" aria-hidden="true" />
                            <span>
                              {generatingCodeId === client.id
                                ? 'Generating...'
                                : client.pendingResetCode
                                ? 'New Code'
                                : 'Reset Code'}
                            </span>
                          </button>
                        )}
                        {onLockClientAccount && !client.isLocked && (
                          <button
                            type="button"
                            disabled={unlockActionLoadingId === client.id}
                            onClick={async () => {
                              setUnlockActionLoadingId(client.id);
                              setClientAdminFeedback(null);
                              try {
                                await onLockClientAccount(client.id);
                                setClientAdminFeedback({
                                  type: 'success',
                                  text: `Locked ${client.name}'s account.`,
                                });
                              } catch (err) {
                                setClientAdminFeedback({
                                  type: 'error',
                                  text:
                                    err instanceof Error
                                      ? err.message
                                      : 'Could not lock client account.',
                                });
                              } finally {
                                setUnlockActionLoadingId(null);
                              }
                            }}
                            className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] hover:bg-[#EDF1EB] dark:hover:bg-[#222A20] font-semibold text-[#4C5849] dark:text-[#CBD5C8] transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Lock className="w-3 h-3" aria-hidden="true" />
                            <span>Lock</span>
                          </button>
                        )}
                        {onOpenChatWithClient && (
                          <button
                            type="button"
                            onClick={() => {
                              onOpenChatWithClient(client.email);
                              onClose();
                            }}
                            className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-lg bg-[#2B302A] hover:bg-[#1E221D] font-semibold text-white transition-colors cursor-pointer"
                          >
                            <MessageCircle className="w-3 h-3 text-[#B8D8B0]" aria-hidden="true" />
                            <span>Chat</span>
                          </button>
                        )}
                        <a
                          href={`mailto:${client.email}`}
                          className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] hover:bg-[#EDF1EB] dark:hover:bg-[#222A20] font-semibold text-[#181D17] dark:text-[#EEF3EC] transition-colors"
                        >
                          <Mail className="w-3 h-3 text-[#2E502B] dark:text-[#B8D8B0]" aria-hidden="true" />
                          <span>Email</span>
                        </a>
                        {client.phone && (
                          <a
                            href={`tel:${client.phone.replace(/\s+/g, '')}`}
                            className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-lg border border-[#C7D8C2] dark:border-[#394B35] bg-[#EDF3EB] dark:bg-[#1E2E1B] hover:bg-[#DCE7D8] font-semibold text-[#1F3A1D] dark:text-[#CBE6C6] transition-colors"
                          >
                            <Phone className="w-3 h-3" aria-hidden="true" />
                            <span>Call</span>
                          </a>
                        )}
                        {whatsappHref && (
                          <a
                            href={whatsappHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-lg border border-[#B8D8B0] dark:border-[#394B35] bg-[#EDF6EB] dark:bg-[#1E2E1B] hover:bg-[#DCEFD7] font-semibold text-[#14532D] dark:text-[#B8D8B0] transition-colors"
                          >
                            <MessageCircle className="w-3 h-3" aria-hidden="true" />
                            <span>WhatsApp</span>
                          </a>
                        )}
                        {onDeleteClientAccount && (
                          <button
                            type="button"
                            onClick={() => {
                              setUnlockingClientId(null);
                              setConfirmDeleteClientId((prev) =>
                                prev === client.id ? null : client.id
                              );
                            }}
                            className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-lg border border-[#FECACA] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#2F1515] hover:bg-[#FEE2E2] font-semibold text-[#991B1B] dark:text-[#FCA5A5] transition-colors cursor-pointer ml-auto"
                          >
                            <Trash2 className="w-3 h-3" aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>

                      {isUnlockPanelOpen && onUnlockClientAccount && (
                        <div className="p-3 rounded-xl border border-[#C7D8C2] dark:border-[#394B35] bg-[#F8FAF7] dark:bg-[#1B2219] space-y-2.5 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#1F3A1D] dark:text-[#CBE6C6]">
                              Unlock &amp; Restore Access for {client.name}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setUnlockingClientId(null);
                                setUnlockTempPassword('');
                              }}
                              className="text-[11px] font-semibold text-[#5A6657] dark:text-[#A4B2A0] hover:text-[#181D17] dark:hover:text-white cursor-pointer"
                            >
                              Close
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={unlockActionLoadingId === client.id}
                              onClick={async () => {
                                setUnlockActionLoadingId(client.id);
                                setClientAdminFeedback(null);
                                try {
                                  await onUnlockClientAccount(client.id, { generateCode: true });
                                  setUnlockingClientId(null);
                                  setClientAdminFeedback({
                                    type: 'success',
                                    text: `Unlocked ${client.name}'s account and generated a 6-digit reset code.`,
                                  });
                                } catch (err) {
                                  setClientAdminFeedback({
                                    type: 'error',
                                    text:
                                      err instanceof Error
                                        ? err.message
                                        : 'Could not unlock client account.',
                                  });
                                } finally {
                                  setUnlockActionLoadingId(null);
                                }
                              }}
                              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                            >
                              <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>
                                {unlockActionLoadingId === client.id
                                  ? 'Unlocking...'
                                  : 'Unlock & Generate 6-Digit Code'}
                              </span>
                            </button>
                          </div>

                          <div className="pt-2 border-t border-[#E6ECE3] dark:border-[#242D22] flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                            <input
                              type="text"
                              value={unlockTempPassword}
                              onChange={(e) => setUnlockTempPassword(e.target.value)}
                              placeholder="Or set a temporary password (min 6 chars)"
                              aria-label={`Set temporary password for ${client.name}`}
                              className="flex-1 min-h-[36px] px-3 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs text-[#181D17] dark:text-[#EEF3EC]"
                            />
                            <button
                              type="button"
                              disabled={
                                unlockActionLoadingId === client.id ||
                                unlockTempPassword.length < 6
                              }
                              onClick={async () => {
                                setUnlockActionLoadingId(client.id);
                                setClientAdminFeedback(null);
                                try {
                                  await onUnlockClientAccount(client.id, {
                                    newPassword: unlockTempPassword,
                                  });
                                  setUnlockTempPassword('');
                                  setUnlockingClientId(null);
                                  setClientAdminFeedback({
                                    type: 'success',
                                    text: `Unlocked ${client.name}'s account and set their temporary password.`,
                                  });
                                } catch (err) {
                                  setClientAdminFeedback({
                                    type: 'error',
                                    text:
                                      err instanceof Error
                                        ? err.message
                                        : 'Could not set temporary password.',
                                  });
                                } finally {
                                  setUnlockActionLoadingId(null);
                                }
                              }}
                              className="min-h-[36px] px-3 rounded-lg bg-[#2B302A] hover:bg-[#1E221D] text-white text-xs font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
                            >
                              Unlock &amp; Set Password
                            </button>
                          </div>
                        </div>
                      )}

                      {isDeleteConfirmOpen && onDeleteClientAccount && (
                        <div className="p-3 rounded-xl border border-[#FECACA] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#2F1515] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                          <p className="text-[#991B1B] dark:text-[#FCA5A5] font-medium">
                            Delete <strong>{client.name}</strong> ({client.email})? This removes their account and blocks access immediately.
                          </p>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteClientId(null)}
                              className="min-h-[34px] px-3 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] hover:bg-[#F8FAF7] text-[#4C5849] dark:text-[#CBD5C8] font-semibold cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={deletingClientId === client.id}
                              onClick={async () => {
                                setDeletingClientId(client.id);
                                setClientAdminFeedback(null);
                                try {
                                  await onDeleteClientAccount(client.id);
                                  setConfirmDeleteClientId(null);
                                  setClientAdminFeedback({
                                    type: 'success',
                                    text: `Deleted account for ${client.name} (${client.email}).`,
                                  });
                                } catch (err) {
                                  setClientAdminFeedback({
                                    type: 'error',
                                    text:
                                      err instanceof Error
                                        ? err.message
                                        : 'Could not delete client account.',
                                  });
                                } finally {
                                  setDeletingClientId(null);
                                }
                              }}
                              className="min-h-[34px] px-3 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] text-white font-semibold cursor-pointer disabled:opacity-50"
                            >
                              {deletingClientId === client.id ? 'Deleting...' : 'Confirm Delete'}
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
        ) : isOwner && ownerTab === 'feedback' ? (
          /* Owner View: Notifications & Feedback Messages */
          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-4">
            {notifPermission === 'default' && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#F8FAF7] dark:bg-[#1B2219] border border-[#DCE3D9] dark:border-[#2E382B]">
                <span className="text-xs text-[#4C5849] dark:text-[#CBD5C8]">
                  Enable browser alerts to get notified when new bookings arrive.
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const res = await window.Notification.requestPermission();
                      setNotifPermission(res);
                    } catch {
                      setNotifPermission('denied');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2B302A] dark:bg-[#4A7043] hover:bg-[#1E221D] text-white text-xs font-semibold cursor-pointer"
                >
                  <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Enable Alerts</span>
                </button>
              </div>
            )}

            {unreadChatCount > 0 && onOpenChatDrawer && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#EDF3EB] dark:bg-[#1E2E1B] border border-[#B8D8B0] dark:border-[#394B35]">
                <span className="text-xs font-semibold text-[#1F3A1D] dark:text-[#CBE6C6]">
                  {unreadChatCount} unread client chat {unreadChatCount === 1 ? 'message' : 'messages'}
                </span>
                <button
                  type="button"
                  onClick={onOpenChatDrawer}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#2B302A] hover:bg-[#1E221D] text-white text-xs font-semibold cursor-pointer"
                >
                  <MessageCircle className="w-3 h-3 text-[#B8D8B0]" aria-hidden="true" />
                  <span>Open Client Chat</span>
                </button>
              </div>
            )}

            {unreadFeedbackCount > 0 && (
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#EDF3EB] dark:bg-[#1E2E1B] border border-[#C7D8C2] dark:border-[#394B35]">
                <span className="text-xs font-semibold text-[#1F3A1D] dark:text-[#CBE6C6]">
                  {unreadFeedbackCount} unread{' '}
                  {unreadFeedbackCount === 1 ? 'notification' : 'notifications'}
                </span>
                <button
                  type="button"
                  onClick={onMarkAllInquiriesRead}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#2E502B] dark:text-[#B8D8B0] hover:underline cursor-pointer"
                >
                  <MailCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Mark all read</span>
                </button>
              </div>
            )}

            {inquiries.length === 0 ? (
              <div className="py-10 px-4 text-center rounded-xl border border-dashed border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219]">
                <MessageSquareText
                  className="w-6 h-6 text-[#5A6657] dark:text-[#A4B2A0] mx-auto mb-2"
                  aria-hidden="true"
                />
                <p className="text-sm font-semibold text-[#181D17] dark:text-[#EEF3EC]">
                  No booking alerts or feedback messages yet.
                </p>
                <p className="mt-1 text-xs text-[#5A6657] dark:text-[#A4B2A0]">
                  New client trip bookings, custom quote inquiries, and feedback messages will appear here automatically.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {inquiries.map((inq) => {
                  const notifPhone = inq.phone || '';
                  const notifWhatsapp = inq.whatsapp || notifPhone;
                  const notifWhatsappHref = formatWhatsAppHref(notifWhatsapp);

                  return (
                    <div
                      key={inq.id}
                      className={`p-3.5 sm:p-4 rounded-xl border transition-colors ${
                        inq.read
                          ? 'bg-white dark:bg-[#171D16] border-[#DCE3D9] dark:border-[#2E382B]'
                          : 'bg-[#F3F8F1] dark:bg-[#1C281A] border-[#9BB793] dark:border-[#4A7043]'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-[#181D17] dark:text-[#EEF3EC]">{inq.name}</span>
                            <span aria-hidden="true" className="text-[#9AA696] dark:text-[#5F6B5C]">
                              ·
                            </span>
                            <span className="text-xs text-[#4C5849] dark:text-[#A4B2A0]">{inq.email}</span>
                            {inq.inquiryType === 'New Booking' && (
                              <span className="px-2 py-0.5 rounded-md bg-[#2E502B] text-white text-[10px] font-semibold">
                                New Booking
                              </span>
                            )}
                            {inq.inquiryType === 'Organizer Application' && (
                              <span className="px-2 py-0.5 rounded-md bg-[#1D4ED8] text-white text-[10px] font-semibold">
                                Organiser Application
                              </span>
                            )}
                            {inq.inquiryType === 'Rule Violation' && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#DC2626] text-white text-[10px] font-semibold">
                                <span className="w-1.5 h-1.5 rounded-full bg-white" aria-hidden="true" />
                                Rule Violation
                              </span>
                            )}
                            {inq.inquiryType === 'Organiser Offer' && (
                              <span className="px-2 py-0.5 rounded-md bg-[#2E502B] text-white text-[10px] font-semibold">
                                New Organiser Offer
                              </span>
                            )}
                            {inq.inquiryType === 'Adventure Connection' && (
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                                  inq.connectionStatus === 'connected'
                                    ? 'bg-[#EDF6EB] dark:bg-[#1E2E1B] text-[#14532D] dark:text-[#CBE6C6] border border-[#B8D8B0] dark:border-[#394B35]'
                                    : 'bg-[#0F766E] text-white'
                                }`}
                              >
                                {inq.connectionStatus === 'connected'
                                  ? 'Adventure Connected'
                                  : 'Adventure Connection'}
                              </span>
                            )}
                            {!inq.read && (
                              <span className="text-[11px] font-semibold text-[#1F3A1D] dark:text-[#B8D8B0]">
                                · New
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#5A6657] dark:text-[#A4B2A0] mt-0.5 tabular-nums">
                            {inq.inquiryType || 'Trip Inquiry'} · {inq.destination} ·{' '}
                            {formatShortDate(inq.submittedAt)}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {!inq.read && (
                            <button
                              type="button"
                              onClick={() => onMarkInquiryRead(inq.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#1B2219] hover:bg-[#EDF1EB] dark:hover:bg-[#222A20] text-[11px] font-semibold text-[#2E502B] dark:text-[#B8D8B0] cursor-pointer"
                            >
                              <MailCheck className="w-3 h-3" aria-hidden="true" />
                              <span>Mark Read</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onDeleteInquiry(inq.id)}
                            aria-label={`Delete message from ${inq.name}`}
                            className="p-1.5 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#1B2219] hover:bg-[#FEF2F2] dark:hover:bg-[#2F1515] hover:border-[#FECACA] dark:hover:border-[#7F1D1D] text-[#5A6657] dark:text-[#A4B2A0] hover:text-[#991B1B] dark:hover:text-[#FCA5A5] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <p className="mt-2.5 text-xs leading-relaxed text-[#2B302A] dark:text-[#CBD5C8] whitespace-pre-wrap">
                        {inq.message}
                      </p>

                      {inq.inquiryType === 'Adventure Connection' && onConnectAdventure && (
                        <div className="mt-3 pt-2.5 border-t border-[#E6ECE3] dark:border-[#242D22] space-y-2">
                          {inq.connectionStatus === 'connected' ? (
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#14532D] dark:text-[#CBE6C6] bg-[#EDF6EB] dark:bg-[#1E2E1B] border border-[#B8D8B0] dark:border-[#394B35] rounded-lg px-2.5 py-1.5 font-semibold">
                              <span>
                                Traveler connected with Adventure Organiser via SIK Safaris Owner
                                {inq.targetTripTitle ? ` (${inq.targetTripTitle})` : ''}.
                              </span>
                              {onOpenOwnerOrganizers && inq.organizerId && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClose();
                                    onOpenOwnerOrganizers(inq.organizerId);
                                  }}
                                  className="underline cursor-pointer"
                                >
                                  Open Organiser
                                </button>
                              )}
                            </div>
                          ) : (
                            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                              <input
                                type="text"
                                value={connectNotes[inq.id] ?? ''}
                                onChange={(e) =>
                                  setConnectNotes((prev) => ({
                                    ...prev,
                                    [inq.id]: e.target.value,
                                  }))
                                }
                                placeholder="Optional Owner intro note (or leave blank for automatic introduction)..."
                                className="flex-1 min-h-[34px] px-2.5 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-[11px] text-[#181D17] dark:text-[#EEF3EC]"
                              />
                              <button
                                type="button"
                                disabled={connectingInquiryId === inq.id}
                                onClick={async () => {
                                  setConnectingInquiryId(inq.id);
                                  try {
                                    await onConnectAdventure({
                                      inquiryId: inq.id,
                                      organizerId: inq.organizerId,
                                      travelerEmail: inq.targetTravelerEmail || inq.email,
                                      travelerName: inq.targetTravelerName || inq.name,
                                      tripTitle: inq.targetTripTitle || inq.destination,
                                      introNote: (connectNotes[inq.id] ?? '').trim() || undefined,
                                    });
                                    setConnectNotes((prev) => ({ ...prev, [inq.id]: '' }));
                                  } finally {
                                    setConnectingInquiryId(null);
                                  }
                                }}
                                className="inline-flex items-center justify-center gap-1.5 min-h-[34px] px-3 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50 shrink-0"
                              >
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>
                                  {connectingInquiryId === inq.id
                                    ? 'Connecting...'
                                    : 'Connect Traveler & Organiser'}
                                </span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {(inq.inquiryType === 'Organizer Application' ||
                        inq.inquiryType === 'Rule Violation' ||
                        inq.inquiryType === 'Adventure Connection' ||
                        notifPhone ||
                        notifWhatsappHref ||
                        onOpenChatWithClient) && (
                        <div className="mt-3 pt-2.5 border-t border-[#E6ECE3] dark:border-[#242D22] flex flex-wrap items-center gap-1.5 text-[11px]">
                          {inq.inquiryType === 'Organizer Application' && onOpenOwnerOrganizers && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenOwnerOrganizers(inq.organizerId);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#2E502B] hover:bg-[#1F3A1D] text-white font-semibold cursor-pointer"
                            >
                              <Building2 className="w-3 h-3" aria-hidden="true" />
                              <span>Review &amp; Approve in Trip Organisers</span>
                            </button>
                          )}
                          {inq.inquiryType === 'Rule Violation' && onOpenOwnerOrganizers && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenOwnerOrganizers(inq.organizerId);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white font-semibold cursor-pointer"
                            >
                              <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                              <span>Inspect Violation · Text / Kick Organiser</span>
                            </button>
                          )}
                          {inq.inquiryType === 'Adventure Connection' &&
                            onOpenOwnerOrganizers &&
                            inq.organizerId && (
                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onOpenOwnerOrganizers(inq.organizerId);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#C7D8C2] dark:border-[#394B35] bg-[#EDF6EB] dark:bg-[#1E2E1B] hover:bg-[#DCEFD7] text-[#14532D] dark:text-[#CBE6C6] font-semibold cursor-pointer"
                              >
                                <Building2 className="w-3 h-3" aria-hidden="true" />
                                <span>Inspect Adventure Organiser</span>
                              </button>
                            )}
                          {onOpenChatWithClient && !isOwnerEmail(inq.email) && (
                            <button
                              type="button"
                              onClick={() => {
                                onOpenChatWithClient(inq.email);
                                onClose();
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#2B302A] hover:bg-[#1E221D] text-white font-semibold cursor-pointer"
                            >
                              <MessageCircle className="w-3 h-3 text-[#B8D8B0]" aria-hidden="true" />
                              <span>Chat</span>
                            </button>
                          )}
                          <a
                            href={`mailto:${inq.email}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#1B2219] hover:bg-[#EDF1EB] dark:hover:bg-[#222A20] text-[#181D17] dark:text-[#EEF3EC] font-semibold"
                          >
                            <Mail className="w-3 h-3 text-[#2E502B] dark:text-[#B8D8B0]" aria-hidden="true" />
                            <span>Email</span>
                          </a>
                          {notifPhone && (
                            <a
                              href={`tel:${notifPhone.replace(/\s+/g, '')}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#C7D8C2] dark:border-[#394B35] bg-[#EDF3EB] dark:bg-[#1E2E1B] hover:bg-[#DCE7D8] text-[#1F3A1D] dark:text-[#CBE6C6] font-mono font-semibold tabular-nums"
                            >
                              <Phone className="w-3 h-3" aria-hidden="true" />
                              <span>{notifPhone}</span>
                            </a>
                          )}
                          {notifWhatsappHref && (
                            <a
                              href={notifWhatsappHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#B8D8B0] dark:border-[#394B35] bg-[#EDF6EB] dark:bg-[#1E2E1B] hover:bg-[#DCEFD7] text-[#14532D] dark:text-[#B8D8B0] font-semibold"
                            >
                              <MessageCircle className="w-3 h-3" aria-hidden="true" />
                              <span>WhatsApp {notifWhatsapp}</span>
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (isOwner && ownerTab === 'settings') || (!isOwner && traveler && clientTab === 'settings') ? (
          /* Account Settings Panel (Owner, Clients & Organisers — Dark Theme, Currency & Alerts) */
          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-5">
            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-[#181D17] dark:text-[#EEF2EC]">
                Appearance &amp; Theme
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onChangeTheme?.('light')}
                  aria-pressed={theme === 'light'}
                  className={`flex items-center gap-2.5 p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                    theme === 'light'
                      ? 'border-[#2E502B] bg-[#EDF6EB] text-[#14532D] ring-2 ring-[#2E502B]/20'
                      : 'border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] text-[#181D17] dark:text-[#EEF2EC]'
                  }`}
                >
                  <Sun className="w-4 h-4 text-[#D97706] shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <span className="block text-xs font-bold">Light Theme</span>
                    <span className="block text-[11px] opacity-75">Warm daylight</span>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeTheme?.('dark')}
                  aria-pressed={theme === 'dark'}
                  className={`flex items-center gap-2.5 p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                    theme === 'dark'
                      ? 'border-[#7FB878] bg-[#1F2D1D] text-[#EEF2EC] ring-2 ring-[#7FB878]/25'
                      : 'border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] text-[#181D17] dark:text-[#EEF2EC]'
                  }`}
                >
                  <Moon className="w-4 h-4 text-[#9FC999] shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <span className="block text-xs font-bold">Dark Theme</span>
                    <span className="block text-[11px] opacity-75">Low-glare forest night</span>
                  </div>
                </button>
              </div>
            </div>

            {onChangeCurrency && (
              <div className="rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] p-4 space-y-2">
                <label
                  htmlFor="account-settings-currency"
                  className="flex items-center gap-2 text-xs font-semibold text-[#181D17] dark:text-[#EEF2EC]"
                >
                  <Globe className="w-3.5 h-3.5 text-[#2E502B] dark:text-[#9FC999]" aria-hidden="true" />
                  <span>Display Currency</span>
                </label>
                <select
                  id="account-settings-currency"
                  value={currency}
                  onChange={(e) => onChangeCurrency(e.target.value as CurrencyCode)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs font-semibold text-[#181D17] dark:text-[#EEF2EC]"
                >
                  {CURRENCY_LIST.map((code) => (
                    <option key={code} value={code}>
                      {code} — {CURRENCY_CONFIG[code].name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#181D17] dark:text-[#EEF2EC]">
                  Browser Trip &amp; Payment Alerts
                </p>
                <p className="text-[11px] text-[#5A6657] dark:text-[#A4B0A0]">
                  {notifPermission === 'granted'
                    ? 'Notifications are enabled on this device.'
                    : notifPermission === 'denied'
                    ? 'Notifications blocked in browser settings.'
                    : 'Get alerted for booking updates and payment confirmations.'}
                </p>
              </div>
              {notifPermission !== 'unsupported' && (
                <button
                  type="button"
                  disabled={notifPermission === 'granted' || notifPermission === 'denied'}
                  onClick={async () => {
                    try {
                      const perm = await window.Notification.requestPermission();
                      setNotifPermission(perm);
                    } catch {
                      setNotifPermission('denied');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-xl bg-[#2E502B] hover:bg-[#1F3A1D] disabled:opacity-55 text-white text-xs font-semibold cursor-pointer"
                >
                  <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {notifPermission === 'granted'
                      ? 'Enabled'
                      : notifPermission === 'denied'
                      ? 'Blocked'
                      : 'Enable Alerts'}
                  </span>
                </button>
              )}
            </div>
          </div>
        ) : traveler && !isOwner && !isOrganizer && clientTab === 'payments' ? (
          /* Client Account: Payments & Trips */
          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-4">
            {(() => {
              const clientEmailLower = traveler.email.trim().toLowerCase();
              const myBookings = bookings.filter(
                (b) => b.travelerEmail.trim().toLowerCase() === clientEmailLower
              );
              const myPayments = payments.filter(
                (p) => p.payerEmail.trim().toLowerCase() === clientEmailLower
              );
              const totalOutstandingUsd = myBookings
                .filter((b) => b.status !== 'Cancelled')
                .reduce(
                  (sum, b) =>
                    sum + Math.max(0, (b.totalUsd || 0) - Number(b.amountPaidUsd ?? 0)),
                  0
                );
              const pendingCheckCount = myBookings.filter(
                (b) => b.paymentStatus === 'Pending Verification'
              ).length;

              return (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    <div className="rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] p-3">
                      <span className="text-[10px] font-semibold uppercase text-[#5A6657] dark:text-[#A4B0A0] block">
                        My Bookings
                      </span>
                      <strong className="font-mono text-base text-[#181D17] dark:text-[#EEF2EC] tabular-nums">
                        {myBookings.length}
                      </strong>
                    </div>
                    <div className="rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] p-3">
                      <span className="text-[10px] font-semibold uppercase text-[#5A6657] dark:text-[#A4B0A0] block">
                        Balance Due
                      </span>
                      <strong className="font-mono text-base text-[#2E502B] dark:text-[#9FC999] tabular-nums">
                        {formatMoney(totalOutstandingUsd, currency, currencyRates)}
                      </strong>
                    </div>
                    <div className="col-span-2 sm:col-span-1 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] p-3">
                      <span className="text-[10px] font-semibold uppercase text-[#5A6657] dark:text-[#A4B0A0] block">
                        Awaiting Owner Confirm
                      </span>
                      <strong className="font-mono text-base text-[#92400E] dark:text-[#FCD34D] tabular-nums">
                        {pendingCheckCount}
                      </strong>
                    </div>
                  </div>

                  {myBookings.length === 0 ? (
                    <div className="py-10 px-4 text-center rounded-xl border border-dashed border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] space-y-2">
                      <CreditCard className="w-6 h-6 text-[#5A6657] dark:text-[#A4B0A0] mx-auto" />
                      <p className="text-sm font-semibold text-[#181D17] dark:text-[#EEF2EC]">
                        No booked trips to pay yet
                      </p>
                      <p className="text-xs text-[#5A6657] dark:text-[#A4B0A0]">
                        Once you book a Uganda beach trip, safari adventure, or organiser trip, you can pay and download receipts right here in your account.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {myBookings.map((bk) => {
                        const paidUsd = Number(bk.amountPaidUsd ?? 0);
                        const balanceUsd = Math.max(0, (bk.totalUsd || 0) - paidUsd);
                        const isCancelled = bk.status === 'Cancelled';
                        const isPendingCheck = bk.paymentStatus === 'Pending Verification';
                        const canPay = !isCancelled && !isPendingCheck && balanceUsd > 0 && Boolean(onPayBooking);
                        const bookingTicket = tickets.find(
                          (t) =>
                            t.bookingId === bk.id ||
                            (t.bookingReference && t.bookingReference === bk.reference)
                        );

                        return (
                          <div
                            key={bk.id}
                            className="p-4 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#1B2219] space-y-2.5"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#5A6657] dark:text-[#A4B0A0] font-mono tabular-nums">
                                  <span className="font-semibold text-[#181D17] dark:text-[#EEF2EC]">
                                    {bk.reference}
                                  </span>
                                  <span>·</span>
                                  <span>{bk.departureDate}</span>
                                </div>
                                <p className="mt-0.5 text-sm font-bold text-[#181D17] dark:text-[#EEF2EC]">
                                  {bk.packageTitle}
                                </p>
                                <p className="text-[11px] text-[#4C5849] dark:text-[#A4B0A0] tabular-nums">
                                  {bk.guests} {bk.guests === 1 ? 'guest' : 'guests'} · Total{' '}
                                  <strong className="text-[#181D17] dark:text-[#EEF2EC]">
                                    {formatMoney(bk.totalUsd, currency, currencyRates)}
                                  </strong>
                                  {paidUsd > 0 && (
                                    <>
                                      {' '}
                                      · Paid{' '}
                                      <strong className="text-[#2E502B] dark:text-[#9FC999]">
                                        {formatMoney(paidUsd, currency, currencyRates)}
                                      </strong>
                                    </>
                                  )}
                                </p>
                              </div>

                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                                  bk.status === 'Confirmed'
                                    ? 'bg-[#EDF6EB] dark:bg-[#1E2E1B] text-[#14532D] dark:text-[#CBE6C6] border border-[#B8D8B0] dark:border-[#394B35]'
                                    : isCancelled
                                    ? 'bg-[#FEF2F2] dark:bg-[#2F1515] text-[#991B1B] dark:text-[#FCA5A5] border border-[#FECACA] dark:border-[#7F1D1D]'
                                    : isPendingCheck
                                    ? 'bg-[#FEF3C7] dark:bg-[#342812] text-[#92400E] dark:text-amber-300 border border-[#FDE68A] dark:border-amber-800/50'
                                    : 'bg-[#F8FAF7] dark:bg-[#1B2219] text-[#4C5849] dark:text-[#CBD5C8] border border-[#DCE3D9] dark:border-[#2E382B]'
                                }`}
                              >
                                {isPendingCheck ? 'Awaiting Owner Confirm' : bk.paymentStatus || bk.status}
                              </span>
                            </div>

                            <div className="pt-2 border-t border-[#EDF1EB] dark:border-[#242D22] flex flex-wrap items-center gap-2">
                              {canPay && onPayBooking && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClose();
                                    onPayBooking(bk);
                                  }}
                                  className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-xs font-semibold cursor-pointer"
                                >
                                  <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>
                                    {paidUsd > 0
                                      ? `Pay Balance (${formatMoney(balanceUsd, currency, currencyRates)})`
                                      : 'Pay Now'}
                                  </span>
                                </button>
                              )}
                              {isPendingCheck && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#92400E] dark:text-[#FCD34D]">
                                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Submitted — awaiting Owner verification</span>
                                </span>
                              )}
                              {bk.lastPaymentReceipt && onViewPaymentReceipt && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClose();
                                    onViewPaymentReceipt(bk);
                                  }}
                                  className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#151B14] hover:bg-[#EDF1EB] dark:hover:bg-[#222A20] text-xs font-semibold text-[#181D17] dark:text-[#EEF2EC] cursor-pointer"
                                >
                                  <Receipt className="w-3.5 h-3.5 text-[#2E502B] dark:text-[#9FC999]" aria-hidden="true" />
                                  <span>Receipt</span>
                                </button>
                              )}
                              {bookingTicket && onViewTicketPass && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClose();
                                    onViewTicketPass(bookingTicket);
                                  }}
                                  className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg border border-[#B8D8B0] dark:border-[#394B35] bg-[#EDF6EB] dark:bg-[#1E2E1B] text-xs font-semibold text-[#14532D] dark:text-[#CBE6C6] cursor-pointer"
                                >
                                  <Ticket className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>QR Pass</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {myPayments.length > 0 && (
                    <div className="pt-2 space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[#5A6657] dark:text-[#A4B0A0]">
                        Your Payment History
                      </h3>
                      <div className="divide-y divide-[#EDF1EB] dark:divide-[#242D22] border border-[#DCE3D9] dark:border-[#2E382B] rounded-xl overflow-hidden">
                        {myPayments.map((pm) => (
                          <div
                            key={pm.id}
                            className="p-3 bg-[#F8FAF7] dark:bg-[#1B2219] flex flex-wrap items-center justify-between gap-2 text-xs"
                          >
                            <div>
                              <p className="font-semibold text-[#181D17] dark:text-[#EEF2EC] font-mono tabular-nums">
                                {pm.receiptNumber} · {formatMoney(pm.amountUsd, currency, currencyRates)}
                              </p>
                              <p className="text-[11px] text-[#5A6657] dark:text-[#A4B0A0]">
                                {pm.packageTitle || pm.bookingReference || 'Trip Payment'} ·{' '}
                                {pm.method.replace('_', ' ').toUpperCase()}
                              </p>
                            </div>
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                                pm.status === 'completed'
                                  ? 'bg-[#EDF6EB] dark:bg-[#1E2E1B] text-[#14532D] dark:text-[#CBE6C6]'
                                  : pm.status === 'failed' || pm.status === 'refunded'
                                  ? 'bg-[#FEF2F2] dark:bg-[#2F1515] text-[#991B1B] dark:text-[#FCA5A5]'
                                  : 'bg-[#FEF3C7] dark:bg-[#342812] text-[#92400E] dark:text-amber-300'
                              }`}
                            >
                              {pm.status === 'completed' && <CheckCircle2 className="w-3 h-3" />}
                              <span>
                                {pm.status === 'pending_verification'
                                  ? 'Awaiting Owner'
                                  : pm.status === 'completed'
                                  ? 'Confirmed'
                                  : pm.status === 'failed'
                                  ? 'Declined'
                                  : pm.status}
                              </span>
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        ) : (
          /* Account / Sign-in / Create-account Form */
          <form
            onSubmit={handleSubmit}
            className={`flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y space-y-3 sm:space-y-3.5 ${
              traveler ? 'p-3.5 sm:p-5' : 'px-4 sm:px-6 pt-3 pb-5 sm:pt-4 sm:pb-6'
            }`}
          >
            {traveler && (
              <div className="flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl bg-[#EDF3EB]/80 dark:bg-[#1E2B1C] border border-[#C7D8C2] dark:border-[#394B35]">
                <div className="flex items-center gap-2 min-w-0">
                  <UserCheck className="w-4 h-4 text-[#2E502B] dark:text-[#96BA8E] shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#181D17] dark:text-[#EEF2EC] truncate">
                      {traveler.name}
                    </p>
                    <p className="text-[11px] text-[#4C5849] dark:text-[#A4B0A0] truncate">
                      {traveler.email}
                    </p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-md bg-white/80 dark:bg-[#151B14] border border-[#C7D8C2] dark:border-[#394B35] text-[10px] font-bold text-[#2E502B] dark:text-[#B8D8B0] shrink-0">
                  {isOwner ? 'Owner' : isOrganizer ? 'Organiser' : 'Traveler'}
                </span>
              </div>
            )}

            {errorMsg && (
              <p
                role="alert"
                className={`text-xs leading-relaxed font-medium rounded-xl px-4 py-3 break-words shadow-2xs ${
                  traveler
                    ? 'text-[#7F1D1D] dark:text-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#2F1515] border border-[#FECACA] dark:border-[#7F1D1D]'
                    : 'text-[#FECACA] bg-[#451A1A]/75 border border-[#F87171]/35'
                }`}
              >
                {errorMsg}
              </p>
            )}

            {infoMsg && (
              <div
                role="status"
                className={`text-xs font-medium rounded-xl px-3.5 py-2.5 space-y-2 ${
                  traveler
                    ? 'text-[#1F3A1D] dark:text-[#CBE6C6] bg-[#EDF3EB] dark:bg-[#1E2E1B] border border-[#C7D8C2] dark:border-[#394B35]'
                    : 'text-[#DCFCE7] bg-[#1F3A1D]/65 border border-[#86EFAC]/30'
                }`}
              >
                <p>{infoMsg}</p>
                {authMode === 'forgot' && !resetIsOwnerNotice && (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    {contactDesk.whatsappNumbers.map((num) => {
                      const href = formatWhatsAppHref(num);
                      if (!href) return null;
                      return (
                        <a
                          key={num}
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-white/20 bg-white/10 hover:bg-white/15 text-[#F4F5F0] font-mono font-semibold tabular-nums"
                        >
                          <MessageCircle className="w-3 h-3" aria-hidden="true" />
                          <span>WhatsApp {num}</span>
                        </a>
                      );
                    })}
                    {contactDesk.callPhones.map((num) => (
                      <a
                        key={num}
                        href={`tel:${num}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-white/20 bg-white/10 hover:bg-white/15 text-[#F4F5F0] font-mono font-semibold tabular-nums"
                      >
                        <Phone className="w-3 h-3" aria-hidden="true" />
                        <span>Call {num}</span>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}

            {traveler && isOrganizer && organizerProfile && (
              <div className="p-3.5 rounded-xl bg-[#EDF6EB] dark:bg-[#1E2E1B] border border-[#B8D8B0] dark:border-[#394B35] space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="inline-block px-2 py-0.5 rounded-md bg-[#2E502B] text-white text-[10px] font-bold uppercase tracking-wider">
                      Approved Trip Organiser
                    </span>
                    <p className="mt-1 text-sm font-bold text-[#181D17] dark:text-[#EEF2EC] truncate">
                      {organizerProfile.businessName}
                    </p>
                    <p className="text-[11px] text-[#4C5849] dark:text-[#A4B2A0]">
                      {organizerProfile.location}, {organizerProfile.country}
                    </p>
                  </div>
                </div>
                {onOpenOrganizerDashboard && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenOrganizerDashboard();
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 min-h-[40px] px-4 rounded-xl bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Building2 className="w-4 h-4" aria-hidden="true" />
                    <span>Open Organiser Dashboard</span>
                  </button>
                )}
              </div>
            )}

            {/* Sleek Traveler / Trip Organiser role toggle pill */}
            {!traveler && authMode !== 'forgot' && (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#191E15]/65 border border-white/12">
                  <button
                    type="button"
                    onClick={() => {
                      setPortalType('traveler');
                      setErrorMsg('');
                      setInfoMsg('');
                    }}
                    className={`py-1.5 px-2.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                      portalType === 'traveler'
                        ? 'bg-white/14 text-white shadow-2xs'
                        : 'text-[#9DA895] hover:text-white'
                    }`}
                  >
                    Traveler
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPortalType('organizer');
                      setAuthMode('signin');
                      setErrorMsg('');
                      setInfoMsg('');
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                      portalType === 'organizer'
                        ? 'bg-white/14 text-white shadow-2xs'
                        : 'text-[#9DA895] hover:text-white'
                    }`}
                  >
                    <Building2 className="w-3 h-3" aria-hidden="true" />
                    <span>Trip Organiser</span>
                  </button>
                </div>

                {portalType === 'organizer' && (
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#191E15]/50 border border-white/10">
                    <button
                      type="button"
                      onClick={() => {
                        setOrganizerAuthSubMode('apply');
                        setErrorMsg('');
                        setInfoMsg('');
                      }}
                      className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                        organizerAuthSubMode === 'apply'
                          ? 'bg-[#EFECE6] text-[#181D17] shadow-2xs'
                          : 'text-[#A9B3A2] hover:text-white'
                      }`}
                    >
                      Apply as Trip Organiser
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOrganizerAuthSubMode('signin');
                        setErrorMsg('');
                        setInfoMsg('');
                      }}
                      className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                        organizerAuthSubMode === 'signin'
                          ? 'bg-[#EFECE6] text-[#181D17] shadow-2xs'
                          : 'text-[#A9B3A2] hover:text-white'
                      }`}
                    >
                      Organiser Sign In
                    </button>
                  </div>
                )}
              </div>
            )}

            {!traveler && portalType === 'organizer' && organizerAuthSubMode === 'apply' && (
              <div className="space-y-2.5 rounded-xl border border-white/14 bg-[#191E15]/55 p-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="org-app-business"
                      className="block text-[11px] font-medium text-[#E8EAE3] mb-1"
                    >
                      Company
                    </label>
                    <input
                      id="org-app-business"
                      type="text"
                      value={orgBusinessName}
                      onChange={(e) => setOrgBusinessName(e.target.value)}
                      placeholder="Nile Crest Tours"
                      className="w-full min-h-[38px] px-3 rounded-lg border border-white/18 bg-[#191E15]/60 text-xs text-[#F4F5F0] placeholder:text-[#8B9584] focus:border-white/45 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="org-app-contact"
                      className="block text-[11px] font-medium text-[#E8EAE3] mb-1"
                    >
                      Contact
                    </label>
                    <input
                      id="org-app-contact"
                      type="text"
                      value={orgContactPerson}
                      onChange={(e) => setOrgContactPerson(e.target.value)}
                      placeholder="Full name"
                      className="w-full min-h-[38px] px-3 rounded-lg border border-white/18 bg-[#191E15]/60 text-xs text-[#F4F5F0] placeholder:text-[#8B9584] focus:border-white/45 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="org-app-country"
                      className="block text-[11px] font-medium text-[#E8EAE3] mb-1"
                    >
                      Country
                    </label>
                    <select
                      id="org-app-country"
                      value={orgCountry}
                      onChange={(e) => setOrgCountry(e.target.value)}
                      className="w-full min-h-[38px] px-3 rounded-lg border border-white/18 bg-[#1E241A] text-xs text-[#F4F5F0] focus:border-white/45 focus:outline-none"
                    >
                      <option value="Uganda">Uganda</option>
                      <option value="Tanzania">Tanzania</option>
                      <option value="Kenya">Kenya</option>
                      <option value="Rwanda">Rwanda</option>
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="org-app-location"
                      className="block text-[11px] font-medium text-[#E8EAE3] mb-1"
                    >
                      City
                    </label>
                    <input
                      id="org-app-location"
                      type="text"
                      value={orgLocation}
                      onChange={(e) => setOrgLocation(e.target.value)}
                      placeholder="Kampala / Jinja"
                      className="w-full min-h-[38px] px-3 rounded-lg border border-white/18 bg-[#191E15]/60 text-xs text-[#F4F5F0] placeholder:text-[#8B9584] focus:border-white/45 focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="org-app-notes"
                    className="block text-[11px] font-medium text-[#E8EAE3] mb-1"
                  >
                    Trips (Optional)
                  </label>
                  <input
                    id="org-app-notes"
                    type="text"
                    value={orgNotes}
                    onChange={(e) => setOrgNotes(e.target.value)}
                    placeholder="Safaris, beach trips, or tours"
                    className="w-full min-h-[38px] px-3 rounded-lg border border-white/18 bg-[#191E15]/60 text-xs text-[#F4F5F0] placeholder:text-[#8B9584] focus:border-white/45 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {/* Client Profile Image Upload — Sleek Showcase Card */}
            {traveler && (
              <div className="relative overflow-hidden flex items-center justify-between gap-3 p-3 sm:p-3.5 rounded-2xl border border-[#C7D8C2] dark:border-[#394B35] bg-gradient-to-br from-[#F6FAF4] via-[#EDF5EA] to-[#E3EFE0] dark:from-[#1B251A] dark:via-[#182117] dark:to-[#131B12] shadow-xs">
                <div className="flex items-center gap-3 min-w-0">
                  <label className="relative shrink-0 cursor-pointer group">
                    <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full p-0.5 bg-gradient-to-tr from-[#2E502B] via-[#537D4D] to-[#96BA8E] shadow-sm">
                      <div className="w-full h-full rounded-full bg-white dark:bg-[#151B14] overflow-hidden flex items-center justify-center">
                        {avatarUrl ? (
                          <img
                            src={avatarUrl}
                            alt="Client profile preview"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                          />
                        ) : (
                          <Camera className="w-5 h-5 text-[#2E502B] dark:text-[#96BA8E]" aria-hidden="true" />
                        )}
                      </div>
                    </div>
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-[#2B302A] text-white border-2 border-white dark:border-[#182117] flex items-center justify-center shadow-xs group-hover:bg-[#2E502B] transition-colors"
                    >
                      <Camera className="w-3 h-3" />
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarUpload}
                      className="sr-only"
                      aria-label={avatarUrl ? 'Change profile photo' : 'Upload profile photo'}
                    />
                  </label>

                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-bold text-[#181D17] dark:text-[#EEF2EC]">
                      Profile Photo
                    </p>
                    <p className="text-[11px] text-[#4C5849] dark:text-[#A4B2A0] truncate">
                      {uploadingAvatar
                        ? 'Optimizing photo...'
                        : avatarUrl
                        ? 'Shown in header & bookings'
                        : 'Tap camera to add JPG / PNG'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <label className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 sm:px-3 rounded-xl border border-[#C7D8C2] dark:border-[#394B35] bg-white/90 dark:bg-[#151B14] hover:bg-white text-[11px] font-semibold text-[#181D17] dark:text-[#EEF2EC] transition-colors cursor-pointer shadow-2xs">
                    <Upload className="w-3.5 h-3.5 text-[#2E502B] dark:text-[#9FC999]" aria-hidden="true" />
                    <span>{uploadingAvatar ? '...' : avatarUrl ? 'Edit' : 'Add'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarUpload}
                      className="sr-only"
                    />
                  </label>
                  {avatarUrl && (
                    <button
                      type="button"
                      onClick={() => setAvatarUrl('')}
                      aria-label="Remove profile photo"
                      className="inline-flex items-center justify-center w-[34px] h-[34px] rounded-xl border border-[#FECACA] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#2F1515] hover:bg-[#FEE2E2] text-[#991B1B] dark:text-[#FCA5A5] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            )}

            {(traveler || (authMode === 'signup' && portalType === 'traveler')) && (
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label
                    htmlFor="signin-name"
                    className={`block text-xs font-medium ${
                      traveler ? 'text-[#2B302A] dark:text-[#CBD5C8] font-semibold' : 'text-[#E8EAE3]'
                    }`}
                  >
                    Full Name
                  </label>
                  {traveler && nameSaveState !== 'idle' && (
                    <span className="text-[11px] font-semibold text-[#2E502B] dark:text-[#9FC999]">
                      {nameSaveState === 'saving' ? 'Saving...' : 'Saved'}
                    </span>
                  )}
                </div>
                <input
                  id="signin-name"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (nameSaveState === 'saved') setNameSaveState('idle');
                  }}
                  onBlur={() => {
                    if (traveler) {
                      void persistSignedInName(name);
                    }
                  }}
                  placeholder="e.g. Sarah Namukasa"
                  className={
                    traveler
                      ? 'w-full min-h-[40px] sm:min-h-[44px] px-3 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] text-xs sm:text-sm text-[#181D17] dark:text-[#EEF2EC] focus:bg-white dark:focus:bg-[#151B14]'
                      : 'w-full min-h-[40px] sm:min-h-[42px] px-3.5 rounded-lg border border-white/18 bg-[#191E15]/60 text-sm text-[#F4F5F0] placeholder:text-[#8B9584] focus:border-white/45 focus:outline-none'
                  }
                />
              </div>
            )}

            <div>
              <label
                htmlFor="signin-email"
                className={`block text-xs mb-1 ${
                  traveler ? 'font-semibold text-[#2B302A] dark:text-[#CBD5C8]' : 'font-medium text-[#E8EAE3]'
                }`}
              >
                Email
              </label>
              <div className="relative">
                {!traveler && (
                  <Mail
                    className="w-4 h-4 text-[#8B9584] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                )}
                <input
                  id="signin-email"
                  type="email"
                  autoComplete="off"
                  value={email}
                  readOnly={Boolean(traveler)}
                  onChange={(e) => {
                    setEmail(e.target.value);
                  }}
                  placeholder={traveler ? '' : 'you@example.com'}
                  className={
                    traveler
                      ? 'w-full min-h-[40px] sm:min-h-[44px] px-3 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] text-xs sm:text-sm bg-[#EDF1EB] dark:bg-[#1E261C]/70 text-[#4C5849] dark:text-[#A4B0A0] cursor-not-allowed'
                      : 'w-full min-h-[40px] sm:min-h-[42px] pl-10 pr-3.5 rounded-lg border border-white/18 bg-[#191E15]/60 text-sm text-[#F4F5F0] placeholder:text-[#8B9584] focus:border-white/45 focus:outline-none'
                  }
                />
              </div>
              {!traveler &&
                isOwnerEmail(email) &&
                (emailOwnerClaimRequired ?? ownerClaimRequired) && (
                  <p className="mt-1.5 text-[11px] font-medium text-[#DCFCE7] bg-[#1F3A1D]/65 border border-[#86EFAC]/30 rounded-lg px-2.5 py-1.5">
                    First-time owner sign-in: the password you enter below will be set as your personal owner portal password.
                  </p>
                )}
            </div>

            {(traveler ||
              (authMode !== 'forgot' &&
                (authMode === 'signup' ||
                  (portalType === 'organizer' && organizerAuthSubMode === 'apply')))) && (
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                <div>
                  <label
                    htmlFor="signin-phone"
                    className={`block text-xs mb-1 ${
                      traveler ? 'font-semibold text-[#2B302A] dark:text-[#CBD5C8]' : 'font-medium text-[#E8EAE3]'
                    }`}
                  >
                    Phone
                  </label>
                  <input
                    id="signin-phone"
                    type="tel"
                    autoComplete="off"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={traveler ? '' : '0772816258'}
                    className={
                      traveler
                        ? 'w-full min-h-[40px] sm:min-h-[44px] px-2.5 sm:px-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] text-xs sm:text-sm font-mono tabular-nums text-[#181D17] dark:text-[#EEF2EC] focus:bg-white dark:focus:bg-[#151B14]'
                        : 'w-full min-h-[40px] sm:min-h-[42px] px-2.5 sm:px-3 rounded-lg border border-white/18 bg-[#191E15]/60 text-xs font-mono tabular-nums text-[#F4F5F0] placeholder:text-[#8B9584] focus:border-white/45 focus:outline-none'
                    }
                  />
                </div>

                <div>
                  <label
                    htmlFor="signin-whatsapp"
                    className={`block text-xs mb-1 ${
                      traveler ? 'font-semibold text-[#2B302A] dark:text-[#CBD5C8]' : 'font-medium text-[#E8EAE3]'
                    }`}
                  >
                    WhatsApp
                  </label>
                  <input
                    id="signin-whatsapp"
                    type="tel"
                    autoComplete="off"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder={traveler ? 'Optional' : 'Optional'}
                    className={
                      traveler
                        ? 'w-full min-h-[40px] sm:min-h-[44px] px-2.5 sm:px-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] text-xs sm:text-sm font-mono tabular-nums text-[#181D17] dark:text-[#EEF2EC] focus:bg-white dark:focus:bg-[#151B14]'
                        : 'w-full min-h-[40px] sm:min-h-[42px] px-2.5 sm:px-3 rounded-lg border border-white/18 bg-[#191E15]/60 text-xs font-mono tabular-nums text-[#F4F5F0] placeholder:text-[#8B9584] focus:border-white/45 focus:outline-none'
                    }
                  />
                </div>
              </div>
            )}

            {!traveler && authMode !== 'forgot' && (
              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="signin-password"
                    className="block text-xs font-medium text-[#E8EAE3] mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Lock
                      className="w-4 h-4 text-[#8B9584] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="signin-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full min-h-[42px] pl-10 pr-11 rounded-lg border border-white/18 bg-[#191E15]/60 text-sm text-[#F4F5F0] placeholder:text-[#8B9584] focus:border-white/45 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#9DA895] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs">
                  <label
                    htmlFor="keep-signed-in"
                    className="inline-flex items-center gap-2 cursor-pointer select-none"
                  >
                    <span className="relative inline-flex items-center justify-center shrink-0">
                      <input
                        id="keep-signed-in"
                        type="checkbox"
                        checked={keepSignedIn}
                        onChange={(e) => setKeepSignedIn(e.target.checked)}
                        className="peer sr-only"
                      />
                      <span
                        className={`w-3.5 h-3.5 rounded-[4px] border flex items-center justify-center transition-colors ${
                          keepSignedIn
                            ? 'bg-[#EFECE6] border-[#EFECE6] text-[#181D17]'
                            : 'bg-transparent border-white/30 text-transparent'
                        }`}
                      >
                        <Check className="w-2.5 h-2.5 stroke-[2.75]" aria-hidden="true" />
                      </span>
                    </span>
                    <span className="text-[11px] text-[#B7C1B0]">Keep me signed in</span>
                  </label>

                  {authMode === 'signin' && (
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('forgot');
                        setResetCodeSent(false);
                        setResetIsOwnerNotice(false);
                        setResetCode('');
                        setNewPassword('');
                        setConfirmNewPassword('');
                        setInfoMsg('');
                        setErrorMsg('');
                      }}
                      className="text-xs font-medium text-[#D5DDD0] hover:text-white underline underline-offset-2 cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>

                {portalType === 'traveler' &&
                  (showInviteField || authMode === 'signup' || inviteCode.trim().length > 0 ? (
                    <div className="pt-0.5">
                      <div className="flex items-center justify-between mb-1">
                        <label
                          htmlFor="signin-invite-code"
                          className="block text-[11px] font-medium text-[#D5DDD0]"
                        >
                          Organiser Invitation Code (Optional)
                        </label>
                        {authMode === 'signin' && !inviteCode.trim() && (
                          <button
                            type="button"
                            onClick={() => setShowInviteField(false)}
                            className="text-[11px] text-[#9DA895] hover:text-white cursor-pointer"
                          >
                            Hide
                          </button>
                        )}
                      </div>
                      <input
                        id="signin-invite-code"
                        type="text"
                        value={inviteCode}
                        onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                        placeholder="e.g. NILE2026"
                        className="w-full min-h-[38px] px-3 rounded-lg border border-white/18 bg-[#191E15]/60 text-xs font-mono uppercase tracking-wider text-[#F4F5F0] placeholder:text-[#8B9584] focus:border-white/45 focus:outline-none"
                      />
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowInviteField(true)}
                      className="text-[11px] text-[#9DA895] hover:text-[#EFECE6] underline underline-offset-2 cursor-pointer"
                    >
                      Have an organiser invitation code?
                    </button>
                  ))}
              </div>
            )}

            {!traveler && authMode === 'forgot' && (
              <div className="space-y-3">
                {!resetCodeSent ? (
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#A9B3A2]">Already received a 6-digit code?</span>
                    <button
                      type="button"
                      onClick={() => {
                        setResetCodeSent(true);
                        setErrorMsg('');
                      }}
                      className="font-semibold text-[#EFECE6] hover:underline cursor-pointer"
                    >
                      Enter code now
                    </button>
                  </div>
                ) : (
                  <>
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <label
                          htmlFor="reset-code"
                          className="block text-xs font-medium text-[#E8EAE3]"
                        >
                          6-Digit Reset Code
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setResetCodeSent(false);
                            setErrorMsg('');
                          }}
                          className="text-xs font-medium text-[#EFECE6] hover:underline cursor-pointer"
                        >
                          Request new code
                        </button>
                      </div>
                      <input
                        id="reset-code"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={resetCode}
                        onChange={(e) => setResetCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="e.g. 482910"
                        className="w-full min-h-[42px] px-3.5 rounded-lg border border-white/18 bg-[#191E15]/60 text-sm font-mono tracking-[0.2em] tabular-nums text-[#F4F5F0] placeholder:text-[#8B9584] focus:border-white/45 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="reset-new-password"
                        className="block text-xs font-medium text-[#E8EAE3] mb-1.5"
                      >
                        New Password
                      </label>
                      <div className="relative">
                        <input
                          id="reset-new-password"
                          type={showNewPassword ? 'text' : 'password'}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Minimum 6 characters"
                          className="w-full min-h-[42px] pl-3.5 pr-11 rounded-lg border border-white/18 bg-[#191E15]/60 text-sm text-[#F4F5F0] placeholder:text-[#8B9584] focus:border-white/45 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword((prev) => !prev)}
                          aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                          aria-pressed={showNewPassword}
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#9DA895] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                        >
                          {showNewPassword ? (
                            <EyeOff className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <Eye className="w-4 h-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="reset-confirm-password"
                        className="block text-xs font-medium text-[#E8EAE3] mb-1.5"
                      >
                        Confirm New Password
                      </label>
                      <input
                        id="reset-confirm-password"
                        type={showNewPassword ? 'text' : 'password'}
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        placeholder="Repeat your new password"
                        className="w-full min-h-[42px] px-3.5 rounded-lg border border-white/18 bg-[#191E15]/60 text-sm text-[#F4F5F0] placeholder:text-[#8B9584] focus:border-white/45 focus:outline-none"
                      />
                    </div>
                  </>
                )}
              </div>
            )}

            {traveler && onChangePassword && (
              <div className="rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <KeyRound className="w-3.5 h-3.5 text-[#2E502B] dark:text-[#9FC999]" aria-hidden="true" />
                    <span className="text-xs font-semibold text-[#181D17] dark:text-[#EEF2EC]">
                      Account Password
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setChangePassOpen((prev) => !prev);
                      setErrorMsg('');
                    }}
                    className="text-xs font-semibold text-[#2E502B] dark:text-[#9FC999] hover:underline cursor-pointer"
                  >
                    {changePassOpen ? 'Cancel' : 'Change password'}
                  </button>
                </div>

                {changePassOpen && (
                  <div className="space-y-2.5 pt-1">
                    <input
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Current password"
                      aria-label="Current password"
                      className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs text-[#181D17] dark:text-[#EEF2EC]"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="password"
                        value={changeNewPassword}
                        onChange={(e) => setChangeNewPassword(e.target.value)}
                        placeholder="New password (min 6 chars)"
                        aria-label="New password"
                        className="flex-1 min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs text-[#181D17] dark:text-[#EEF2EC]"
                      />
                      <button
                        type="button"
                        disabled={changePassLoading}
                        onClick={handleChangePasswordAction}
                        className="min-h-[40px] px-3.5 rounded-xl bg-[#2B302A] hover:bg-[#1E221D] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        {changePassLoading ? 'Saving...' : 'Update'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Terms & Conditions and Privacy Policy Consent Card (Sign-Up / First-Time Only) */}
            {authMode !== 'forgot' && needsPolicyConfirmation && (
              <div
                className={`rounded-xl overflow-hidden ${
                  traveler
                    ? 'border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219]'
                    : 'border border-white/14 bg-[#191E15]/55'
                }`}
              >
                <div
                  className={`px-3.5 py-2 border-b flex items-center justify-between gap-2 ${
                    traveler
                      ? 'border-[#E6ECE3] dark:border-[#242D22] bg-[#F2F6F0] dark:bg-[#1E261C]'
                      : 'border-white/10 bg-white/5'
                  }`}
                >
                  <span
                    className={`text-[10px] font-semibold uppercase tracking-wider ${
                      traveler ? 'text-[#4C5849] dark:text-[#A4B2A0]' : 'text-[#B7C1B0]'
                    }`}
                  >
                    Agreements
                  </span>
                  <span
                    className={`text-[10px] font-medium ${
                      traveler ? 'text-[#5A6657] dark:text-[#A4B2A0]' : 'text-[#9DA895]'
                    }`}
                  >
                    {hasAcceptedPoliciesPreviously
                      ? 'Accepted previously'
                      : isPoliciesAccepted
                      ? 'Ready'
                      : 'Both required'}
                  </span>
                </div>

                <div className="px-3.5 py-2.5 flex flex-wrap items-center gap-x-4 gap-y-2">
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="accept-terms"
                      className="inline-flex items-center gap-2 cursor-pointer"
                    >
                      <span className="relative inline-flex items-center justify-center shrink-0">
                        <input
                          id="accept-terms"
                          type="checkbox"
                          checked={effectiveTermsAccepted}
                          disabled={hasAcceptedPoliciesPreviously}
                          onChange={(e) => setAcceptedTerms(e.target.checked)}
                          className="peer sr-only"
                        />
                        <span
                          className={`w-4 h-4 rounded-[4px] border flex items-center justify-center transition-colors ${
                            effectiveTermsAccepted
                              ? traveler
                                ? 'bg-[#2E502B] border-[#2E502B] text-white'
                                : 'bg-[#EFECE6] border-[#EFECE6] text-[#181D17]'
                              : traveler
                              ? 'bg-white dark:bg-[#151B14] border-[#9AA696] dark:border-[#4C5849] text-transparent'
                              : 'bg-transparent border-white/30 text-transparent'
                          }`}
                        >
                          <Check className="w-2.5 h-2.5 stroke-[2.75]" aria-hidden="true" />
                        </span>
                      </span>
                      <span className={`text-xs ${traveler ? 'text-[#181D17] dark:text-[#EEF2EC]' : 'text-[#DCE3D7]'}`}>
                        I agree to the
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setActiveDoc((prev) => (prev === 'terms' ? null : 'terms'))}
                      className={`text-xs font-semibold underline underline-offset-2 transition-colors cursor-pointer ${
                        traveler
                          ? 'text-[#2E502B] dark:text-[#B8D8B0] hover:text-[#181D17] dark:hover:text-white'
                          : 'text-[#EFECE6] hover:text-white'
                      }`}
                    >
                      Terms &amp; Conditions
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="accept-privacy"
                      className="inline-flex items-center gap-2 cursor-pointer"
                    >
                      <span className="relative inline-flex items-center justify-center shrink-0">
                        <input
                          id="accept-privacy"
                          type="checkbox"
                          checked={effectivePrivacyAccepted}
                          disabled={hasAcceptedPoliciesPreviously}
                          onChange={(e) => setAcceptedPrivacy(e.target.checked)}
                          className="peer sr-only"
                        />
                        <span
                          className={`w-4 h-4 rounded-[4px] border flex items-center justify-center transition-colors ${
                            effectivePrivacyAccepted
                              ? traveler
                                ? 'bg-[#2E502B] border-[#2E502B] text-white'
                                : 'bg-[#EFECE6] border-[#EFECE6] text-[#181D17]'
                              : traveler
                              ? 'bg-white dark:bg-[#151B14] border-[#9AA696] dark:border-[#4C5849] text-transparent'
                              : 'bg-transparent border-white/30 text-transparent'
                          }`}
                        >
                          <Check className="w-2.5 h-2.5 stroke-[2.75]" aria-hidden="true" />
                        </span>
                      </span>
                      <span className={`text-xs ${traveler ? 'text-[#181D17] dark:text-[#EEF2EC]' : 'text-[#DCE3D7]'}`}>
                        I accept the
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setActiveDoc((prev) => (prev === 'privacy' ? null : 'privacy'))}
                      className={`text-xs font-semibold underline underline-offset-2 transition-colors cursor-pointer ${
                        traveler
                          ? 'text-[#2E502B] dark:text-[#B8D8B0] hover:text-[#181D17] dark:hover:text-white'
                          : 'text-[#EFECE6] hover:text-white'
                      }`}
                    >
                      Privacy Policy
                    </button>
                  </div>
                </div>

                {activeDoc && (
                  <div
                    className={`p-3.5 border-t text-[11px] leading-relaxed space-y-1.5 ${
                      traveler
                        ? 'border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-[#4C5849] dark:text-[#CBD5C8]'
                        : 'border-white/12 bg-[#161B13]/85 text-[#C7CEC2]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`font-semibold ${traveler ? 'text-[#181D17] dark:text-[#EEF2EC]' : 'text-white'}`}>
                        {activeDoc === 'terms'
                          ? 'SIK Safaris Terms & Conditions'
                          : 'SIK Safaris Privacy Policy'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveDoc(null)}
                        className={`text-[11px] font-semibold hover:underline cursor-pointer ${
                          traveler ? 'text-[#2E502B] dark:text-[#B8D8B0]' : 'text-[#EFECE6]'
                        }`}
                      >
                        Close
                      </button>
                    </div>
                    {activeDoc === 'terms' ? (
                      <p>
                        {isOrganizerApply
                          ? 'Trip Organisers must list accurate itineraries, honour issued QR passes strictly for their own departures, avoid misleading pricing, and remit agreed SIK Safaris platform commission on confirmed bookings. Platform rule violations may trigger direct warnings or permanent suspension.'
                          : 'East Africa safari departures, gorilla permits, and Uganda beach bookings are subject to park permit availability and lodge confirmation. Custom quotes are held for 7 days, and cancellations follow standard Uganda Wildlife Authority and partner lodge notice windows.'}
                      </p>
                    ) : (
                      <p>
                        SIK Safaris collects your name and email solely to prefill safari and beach reservations, coordinate Kampala and Arusha dispatch updates, and save your itinerary preferences. Your details are never sold to third parties.
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Primary Action Button */}
            {traveler ? (
              <div className="pt-4 border-t border-[#EDF1EB] dark:border-[#242D22] flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onSignOut();
                    onClose();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl border border-[#FECACA] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#2F1515] hover:bg-[#FEE2E2] text-xs font-semibold text-[#991B1B] dark:text-[#FCA5A5] transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sign out</span>
                </button>

                <button
                  type="submit"
                  disabled={!isPoliciesAccepted || submitting}
                  className="safari-btn-hover flex-1 inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#2B302A] hover:bg-[#1E221D] disabled:opacity-45 disabled:cursor-not-allowed text-white text-sm font-semibold whitespace-nowrap cursor-pointer"
                >
                  <LogIn className="w-4 h-4" aria-hidden="true" />
                  <span>{submitting ? 'Saving...' : 'Update Profile'}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-4 pt-1">
                <button
                  type="submit"
                  disabled={(authMode !== 'forgot' && !isPoliciesAccepted) || submitting}
                  className="w-full min-h-[44px] px-5 rounded-lg bg-[#EFECE6] hover:bg-white active:scale-[0.99] disabled:opacity-45 disabled:cursor-not-allowed text-[#181D17] text-sm font-semibold transition-all cursor-pointer shadow-sm"
                >
                  {submitting
                    ? authMode === 'forgot'
                      ? resetCodeSent
                        ? 'Resetting...'
                        : 'Requesting code...'
                      : portalType === 'organizer' && organizerAuthSubMode === 'apply'
                      ? 'Submitting application...'
                      : authMode === 'signup'
                      ? 'Creating account...'
                      : 'Signing in...'
                    : authMode === 'forgot'
                    ? resetCodeSent
                      ? 'Reset Password & Sign In'
                      : 'Request Reset Code'
                    : portalType === 'organizer' && organizerAuthSubMode === 'apply'
                    ? 'Submit Trip Organiser Request'
                    : portalType === 'organizer'
                    ? 'Sign in to Organiser Dashboard'
                    : authMode === 'signup'
                    ? 'Create Account'
                    : 'Sign In'}
                </button>

                {authMode !== 'forgot' &&
                  !(portalType === 'organizer' && organizerAuthSubMode === 'apply') &&
                  (onGoogleSignIn || onAppleSignIn) && (
                    <div className="space-y-2.5">
                      <div className="flex items-center gap-3 text-[11px] text-[#9DA895]">
                        <span className="flex-1 h-px bg-white/12" />
                        <span>or continue with</span>
                        <span className="flex-1 h-px bg-white/12" />
                      </div>

                      {onGoogleSignIn && (
                        <button
                          type="button"
                          disabled={googleLoading || appleLoading || submitting}
                          onClick={handleGoogleSignInClick}
                          className="w-full min-h-[42px] px-4 rounded-lg border border-white/18 bg-[#191E15]/45 hover:bg-white/10 text-xs font-semibold text-[#F4F5F0] inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
                        >
                          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                            <path
                              fill="#4285F4"
                              d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
                            />
                            <path
                              fill="#34A853"
                              d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
                            />
                            <path
                              fill="#FBBC05"
                              d="M5.28 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.28a12 12 0 0 0 0 10.8l4-3.1Z"
                            />
                            <path
                              fill="#EA4335"
                              d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.43-3.43C17.94 1.19 15.23 0 12 0A12 12 0 0 0 1.28 6.6l4 3.1c.95-2.84 3.6-4.95 6.72-4.95Z"
                            />
                          </svg>
                          <span>
                            {googleLoading ? 'Connecting with Google...' : 'Continue with Google'}
                          </span>
                        </button>
                      )}

                      {onAppleSignIn && (
                        <button
                          type="button"
                          disabled={appleLoading || googleLoading || submitting}
                          onClick={handleAppleSignInClick}
                          className="w-full min-h-[42px] px-4 rounded-lg border border-white/25 bg-[#0A0C0A] hover:bg-[#171A17] text-xs font-semibold text-white inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
                        >
                          <svg className="w-4 h-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43Zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45Z" />
                          </svg>
                          <span>
                            {appleLoading ? 'Connecting with Apple ID...' : 'Continue with Apple'}
                          </span>
                        </button>
                      )}
                    </div>
                  )}

                {(portalType === 'traveler' || authMode === 'forgot') && (
                  <p className="pt-1 text-center text-xs text-[#A9B3A2]">
                    {authMode === 'forgot'
                      ? 'Remembered your password? '
                      : authMode === 'signin'
                      ? "Don't have an account? "
                      : 'Already have an account? '}
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode((prev) =>
                          prev === 'forgot'
                            ? 'signin'
                            : prev === 'signin'
                            ? 'signup'
                            : 'signin'
                        );
                        setShowPassword(false);
                        setResetCodeSent(false);
                        setResetIsOwnerNotice(false);
                        setSigninRequiresPolicies(false);
                        setInfoMsg('');
                        setErrorMsg('');
                      }}
                      className="font-semibold text-[#EFECE6] hover:text-white hover:underline underline-offset-2 cursor-pointer"
                    >
                      {authMode === 'forgot'
                        ? 'Sign in'
                        : authMode === 'signin'
                        ? 'Sign up'
                        : 'Sign in'}
                    </button>
                  </p>
                )}
              </div>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
