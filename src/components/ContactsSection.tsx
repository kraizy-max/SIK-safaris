import {
  Check,
  CheckCircle2,
  ChevronDown,
  Edit3,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Save,
  Search,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_CONTACT_DESK, UGANDA_BEACH_NAMES, formatWhatsAppHref } from '../data/safariData';
import { ContactDeskConfig, ContactInquiry, SafariPackage, TravelerProfile } from '../types/safari';

interface ContactsSectionProps {
  traveler: TravelerProfile | null;
  packages: SafariPackage[];
  isOwner: boolean;
  contactDesk?: ContactDeskConfig;
  onSaveContactDesk?: (next: ContactDeskConfig) => Promise<void>;
  onSubmitCustomInquiry: (inquiry: ContactInquiry) => void;
}

const BASE_DESTINATIONS = [
  ...UGANDA_BEACH_NAMES.map((b) => `Uganda Beaches — ${b}`),
  'Uganda — Bwindi, Murchison & Rwenzori',
  'Tanzania — Serengeti & Ngorongoro',
  'Kenya — Maasai Mara Conservancies',
  'Rwanda — Volcanoes & Twin Lakes',
];

export function ContactsSection({
  traveler,
  packages,
  isOwner,
  contactDesk = DEFAULT_CONTACT_DESK,
  onSaveContactDesk,
  onSubmitCustomInquiry,
}: ContactsSectionProps) {
  const [inquiryType, setInquiryType] = useState<'Trip Inquiry' | 'Feedback'>('Trip Inquiry');
  const [name, setName] = useState(traveler?.name ?? '');
  const [email, setEmail] = useState(traveler?.email ?? '');
  const [whatsapp, setWhatsapp] = useState(traveler?.whatsapp ?? '');
  const [destination, setDestination] = useState(BASE_DESTINATIONS[0]);
  const [regionMenuOpen, setRegionMenuOpen] = useState(false);
  const [regionSearch, setRegionSearch] = useState('');
  const [travelMonth, setTravelMonth] = useState('2027-07');
  const [groupSize, setGroupSize] = useState(2);
  const [message, setMessage] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);

  // Clean non-congested Owner Contacts Editor modal state
  const [deskModalOpen, setDeskModalOpen] = useState(false);
  const [editHeading, setEditHeading] = useState(contactDesk.heading);
  const [editDescription, setEditDescription] = useState(contactDesk.description);
  const [editOfficeTitle, setEditOfficeTitle] = useState(contactDesk.officeTitle);
  const [editOfficeAddress, setEditOfficeAddress] = useState(contactDesk.officeAddress);
  const [editEmail, setEditEmail] = useState(contactDesk.email);
  const [editReplyNote, setEditReplyNote] = useState(contactDesk.replyNote);
  const [editCallPhones, setEditCallPhones] = useState(contactDesk.callPhones.join(', '));
  const [editCallNote, setEditCallNote] = useState(contactDesk.callNote);
  const [editWhatsappNumbers, setEditWhatsappNumbers] = useState(
    contactDesk.whatsappNumbers.join(', ')
  );
  const [savingDesk, setSavingDesk] = useState(false);
  const [deskError, setDeskError] = useState('');

  const regionContainerRef = useRef<HTMLDivElement | null>(null);
  const regionSearchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (traveler) {
      setName(traveler.name);
      setEmail(traveler.email);
      setWhatsapp(traveler.whatsapp ?? '');
    } else {
      setName('');
      setEmail('');
      setWhatsapp('');
      setErrorMsg('');
      setSubmittedNotice(null);
    }
  }, [traveler]);

  useEffect(() => {
    if (!deskModalOpen) return;
    setEditHeading(contactDesk.heading);
    setEditDescription(contactDesk.description);
    setEditOfficeTitle(contactDesk.officeTitle);
    setEditOfficeAddress(contactDesk.officeAddress);
    setEditEmail(contactDesk.email);
    setEditReplyNote(contactDesk.replyNote);
    setEditCallPhones(contactDesk.callPhones.join(', '));
    setEditCallNote(contactDesk.callNote);
    setEditWhatsappNumbers(contactDesk.whatsappNumbers.join(', '));
    setDeskError('');
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !savingDesk) setDeskModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deskModalOpen, contactDesk, savingDesk]);

  useEffect(() => {
    if (!regionMenuOpen) return;
    const timer = window.setTimeout(() => {
      regionSearchInputRef.current?.focus();
    }, 10);

    const handleOutside = (e: MouseEvent) => {
      if (
        regionContainerRef.current &&
        !regionContainerRef.current.contains(e.target as Node)
      ) {
        setRegionMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setRegionMenuOpen(false);
    };

    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [regionMenuOpen]);

  const allDestinations = useMemo(() => {
    const dynamicOptions = packages.map((pkg) =>
      pkg.packageType === 'trip'
        ? `Uganda Beaches — ${pkg.title} (${pkg.region})`
        : `${pkg.country} — ${pkg.title} (${pkg.region})`
    );
    return Array.from(new Set([...BASE_DESTINATIONS, ...dynamicOptions]));
  }, [packages]);

  const filteredDestinations = useMemo(() => {
    const q = regionSearch.trim().toLowerCase();
    if (!q) return allDestinations;
    return allDestinations.filter((item) => item.toLowerCase().includes(q));
  }, [allDestinations, regionSearch]);

  const handleSelectDestination = (next: string) => {
    setDestination(next);
    setRegionMenuOpen(false);
    setRegionSearch('');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanEmail = email.trim();
    if (!cleanName) {
      setErrorMsg('Please provide your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (inquiryType === 'Feedback' && !message.trim()) {
      setErrorMsg('Please write your feedback message before sending.');
      return;
    }

    setErrorMsg('');
    const inquiry: ContactInquiry = {
      id: `inq_${Date.now().toString(36)}`,
      name: cleanName,
      email: cleanEmail,
      whatsapp: whatsapp.trim() || undefined,
      inquiryType,
      destination: inquiryType === 'Feedback' ? 'General Client Feedback' : destination,
      travelMonth,
      groupSize: Math.max(1, groupSize),
      message: message.trim() || 'Requesting custom East Africa itinerary and availability.',
      submittedAt: new Date().toISOString(),
      read: false,
    };

    onSubmitCustomInquiry(inquiry);
    setSubmittedNotice(
      inquiryType === 'Feedback'
        ? `Thank you ${cleanName} — your feedback message has been sent to our team.`
        : `Thanks ${cleanName} — your custom East Africa / Uganda Beach quote has been added to your Bookings list.`
    );
    setMessage('');
  };

  const handleSaveDeskSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!onSaveContactDesk || savingDesk) return;

    const cleanPhones = editCallPhones
      .split(/[,;\n]/)
      .map((p) => p.trim())
      .filter(Boolean);
    const cleanWa = editWhatsappNumbers
      .split(/[,;\n]/)
      .map((p) => p.trim())
      .filter(Boolean);

    if (!editHeading.trim() || !editEmail.trim()) {
      setDeskError('Heading and contact email are required.');
      return;
    }

    setSavingDesk(true);
    setDeskError('');
    try {
      await onSaveContactDesk({
        heading: editHeading.trim(),
        description: editDescription.trim() || DEFAULT_CONTACT_DESK.description,
        officeTitle: editOfficeTitle.trim() || DEFAULT_CONTACT_DESK.officeTitle,
        officeAddress: editOfficeAddress.trim() || DEFAULT_CONTACT_DESK.officeAddress,
        email: editEmail.trim(),
        replyNote: editReplyNote.trim() || DEFAULT_CONTACT_DESK.replyNote,
        callPhones: cleanPhones.length > 0 ? cleanPhones : DEFAULT_CONTACT_DESK.callPhones,
        callNote: editCallNote.trim() || DEFAULT_CONTACT_DESK.callNote,
        whatsappNumbers:
          cleanWa.length > 0 ? cleanWa : DEFAULT_CONTACT_DESK.whatsappNumbers,
      });
      setDeskModalOpen(false);
    } catch (err) {
      setDeskError(err instanceof Error ? err.message : 'Could not update contact desk info.');
    } finally {
      setSavingDesk(false);
    }
  };

  const trimmedSearch = regionSearch.trim();
  const hasExactMatch = allDestinations.some(
    (d) => d.toLowerCase() === trimmedSearch.toLowerCase()
  );

  return (
    <section
      id="contacts-section"
      aria-label="Contact SIK Safaris"
      className="max-w-[1440px] mx-auto px-3.5 sm:px-6 lg:px-10 pt-10 sm:pt-14 pb-12 sm:pb-16"
    >
      <div className="bg-[#EDF1EB] dark:bg-[#1A2218] border border-[#D4DDD0] dark:border-[#2E382B] rounded-2xl p-4 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
        {/* Left Desk Info */}
        <div className={`${isOwner ? 'lg:col-span-12' : 'lg:col-span-5'} space-y-5`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-xl sm:text-3xl font-bold text-[#181D17] dark:text-[#EEF2EC] tracking-tight">
                {contactDesk.heading}
              </h2>
              <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#4C5849] dark:text-[#B4C1B1]">
                {contactDesk.description}
              </p>
            </div>
            {isOwner && onSaveContactDesk && (
              <button
                type="button"
                onClick={() => setDeskModalOpen(true)}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl border border-[#C7D8C2] dark:border-[#394B35] bg-white dark:bg-[#222B20] hover:bg-[#F8FAF7] dark:hover:bg-[#2C3729] text-xs font-semibold text-[#181D17] dark:text-[#EEF2EC] cursor-pointer shrink-0 shadow-2xs"
              >
                <Edit3 className="w-3.5 h-3.5 text-[#2E502B] dark:text-[#96BA8E]" aria-hidden="true" />
                <span>Edit Contacts</span>
              </button>
            )}
          </div>

          <div
            className={
              isOwner
                ? 'grid grid-cols-1 sm:grid-cols-3 gap-5 sm:gap-6 pt-2 text-sm text-[#181D17] dark:text-[#EEF2EC]'
                : 'space-y-4 pt-2 text-sm text-[#181D17] dark:text-[#EEF2EC]'
            }
          >
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#2E502B] dark:text-[#96BA8E] mt-1 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-semibold">{contactDesk.officeTitle}</p>
                <p className="text-xs text-[#5A6657] dark:text-[#A9B5A6] mt-0.5">
                  {contactDesk.officeAddress}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Mail className="w-4 h-4 text-[#2E502B] dark:text-[#96BA8E] mt-1 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <a
                  href={`mailto:${contactDesk.email}`}
                  className="font-semibold hover:text-[#2E502B] dark:hover:text-[#96BA8E] transition-colors break-all"
                >
                  {contactDesk.email}
                </a>
                <p className="text-xs text-[#5A6657] dark:text-[#A9B5A6] mt-0.5">
                  {contactDesk.replyNote}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Phone className="w-4 h-4 text-[#2E502B] dark:text-[#96BA8E] mt-1 shrink-0" aria-hidden="true" />
              <div className="space-y-1.5 min-w-0">
                <div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold font-mono tabular-nums text-[#181D17] dark:text-[#EEF2EC]">
                    {contactDesk.callPhones.map((num, idx) => (
                      <span key={`${num}_${idx}`} className="inline-flex items-center gap-2">
                        {idx > 0 && <span aria-hidden="true" className="text-[#9AA696]">/</span>}
                        <a
                          href={`tel:${num.replace(/\s+/g, '')}`}
                          className="hover:text-[#2E502B] dark:hover:text-[#96BA8E] transition-colors"
                        >
                          {num}
                        </a>
                      </span>
                    ))}
                  </div>
                  <p className="text-xs text-[#5A6657] dark:text-[#A9B5A6] mt-0.5">
                    {contactDesk.callNote}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {contactDesk.whatsappNumbers.map((num, idx) => {
                    const waHref = formatWhatsAppHref(num);
                    if (!waHref) return null;
                    return (
                      <a
                        key={`${num}_${idx}`}
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#B8D8B0] dark:border-[#394B35] bg-white dark:bg-[#222B20] hover:bg-[#EDF6EB] dark:hover:bg-[#2C3729] text-[11px] font-semibold text-[#14532D] dark:text-[#B8D8B0] font-mono tabular-nums transition-colors"
                      >
                        <MessageCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>WhatsApp {num}</span>
                      </a>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Custom Inquiry & Feedback Form (clients only) */}
        {!isOwner && (
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white dark:bg-[#171D16] border border-[#DCE3D9] dark:border-[#2E382B] rounded-2xl p-4 sm:p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-lg font-bold text-[#181D17] dark:text-[#EEF2EC]">
              {inquiryType === 'Feedback' ? 'Send Client Feedback' : 'Request a Custom Trip Quote'}
            </h3>
            <div
              role="tablist"
              aria-label="Message type"
              className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EDF1EB] dark:bg-[#222B20]"
            >
              {(['Trip Inquiry', 'Feedback'] as const).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  role="tab"
                  aria-selected={inquiryType === kind}
                  onClick={() => {
                    setInquiryType(kind);
                    setErrorMsg('');
                    setSubmittedNotice(null);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    inquiryType === kind
                      ? 'bg-white dark:bg-[#313D2E] text-[#181D17] dark:text-[#EEF2EC] shadow-xs'
                      : 'text-[#525E4F] dark:text-[#A9B5A6] hover:text-[#181D17] dark:hover:text-white'
                  }`}
                >
                  {kind}
                </button>
              ))}
            </div>
          </div>

          {errorMsg && (
            <p
              role="alert"
              className="text-xs font-semibold text-[#991B1B] dark:text-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#2F1515] border border-[#FECACA] dark:border-[#7F1D1D] rounded-xl px-3.5 py-2.5"
            >
              {errorMsg}
            </p>
          )}

          {submittedNotice && (
            <div
              role="status"
              className="flex items-start gap-2.5 text-xs font-medium text-[#1F3A1D] dark:text-[#B8D8B0] bg-[#EDF3EB] dark:bg-[#21301F] border border-[#C7D8C2] dark:border-[#394B35] rounded-xl px-3.5 py-3"
            >
              <CheckCircle2 className="w-4 h-4 text-[#2E502B] dark:text-[#96BA8E] shrink-0 mt-0.5" />
              <span>{submittedNotice}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="c-name" className="block text-xs font-semibold text-[#2B302A] dark:text-[#D9E2D6] mb-1.5">
                Full Name
              </label>
              <input
                id="c-name"
                type="text"
                autoComplete="off"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] text-sm text-[#181D17] dark:text-[#EEF2EC] focus:bg-white dark:focus:bg-[#232C21]"
              />
            </div>

            <div>
              <label htmlFor="c-email" className="block text-xs font-semibold text-[#2B302A] dark:text-[#D9E2D6] mb-1.5">
                Email Address
              </label>
              <input
                id="c-email"
                type="email"
                autoComplete="off"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] text-sm text-[#181D17] dark:text-[#EEF2EC] focus:bg-white dark:focus:bg-[#232C21]"
              />
            </div>

            <div>
              <label
                htmlFor="c-whatsapp"
                className="block text-xs font-semibold text-[#2B302A] dark:text-[#D9E2D6] mb-1.5"
              >
                WhatsApp Number (Optional)
              </label>
              <input
                id="c-whatsapp"
                type="tel"
                autoComplete="off"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] text-sm font-mono tabular-nums text-[#181D17] dark:text-[#EEF2EC] focus:bg-white dark:focus:bg-[#232C21]"
              />
            </div>
          </div>

          {inquiryType === 'Trip Inquiry' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {/* Searchable Region Selector */}
              <div ref={regionContainerRef} className="sm:col-span-1 relative">
                <label htmlFor="c-dest" className="block text-xs font-semibold text-[#2B302A] dark:text-[#D9E2D6] mb-1.5">
                  Region
                </label>
                <button
                  id="c-dest"
                  type="button"
                  aria-haspopup="listbox"
                  aria-expanded={regionMenuOpen}
                  onClick={() => setRegionMenuOpen((prev) => !prev)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] hover:bg-white dark:hover:bg-[#232C21] text-sm text-[#181D17] dark:text-[#EEF2EC] flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
                >
                  <span className="truncate">{destination}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#5A6657] dark:text-[#A9B5A6] shrink-0 transition-transform duration-150 ${
                      regionMenuOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {regionMenuOpen && (
                  <div className="absolute left-0 right-0 sm:w-80 mt-1.5 z-30 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#171D16] shadow-xl overflow-hidden">
                    <div className="p-2 border-b border-[#EDF1EB] dark:border-[#2A3327] bg-[#F8FAF7] dark:bg-[#1E261C]">
                      <div className="relative">
                        <Search
                          className="w-3.5 h-3.5 text-[#6B7768] dark:text-[#98A495] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                          aria-hidden="true"
                        />
                        <input
                          ref={regionSearchInputRef}
                          type="search"
                          value={regionSearch}
                          onChange={(e) => setRegionSearch(e.target.value)}
                          placeholder="Search beach, park, or country..."
                          aria-label="Search region or destination"
                          className="w-full min-h-[38px] pl-8 pr-3 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs text-[#181D17] dark:text-[#EEF2EC] placeholder:text-[#738070]"
                        />
                      </div>
                    </div>

                    <div
                      role="listbox"
                      aria-label="Available East Africa and Uganda destinations"
                      className="max-h-56 overflow-y-auto divide-y divide-[#F2F5F0] dark:divide-[#262F24]"
                    >
                      {filteredDestinations.map((option) => {
                        const isSelected = option === destination;
                        return (
                          <button
                            key={option}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            onClick={() => handleSelectDestination(option)}
                            className={`w-full px-3.5 py-2.5 text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#EDF3EB] dark:bg-[#222B20] font-semibold text-[#181D17] dark:text-[#EEF2EC]'
                                : 'text-[#2B302A] dark:text-[#CBD5C8] hover:bg-[#F8FAF7] dark:hover:bg-[#1E261C]'
                            }`}
                          >
                            <span className="leading-snug">{option}</span>
                            {isSelected && (
                              <Check className="w-3.5 h-3.5 text-[#2E502B] dark:text-[#96BA8E] shrink-0" aria-hidden="true" />
                            )}
                          </button>
                        );
                      })}

                      {trimmedSearch && !hasExactMatch && (
                        <button
                          type="button"
                          onClick={() => handleSelectDestination(trimmedSearch)}
                          className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-[#2E502B] dark:text-[#96BA8E] bg-[#F8FAF7] dark:bg-[#1E261C] hover:bg-[#EDF3EB] transition-colors cursor-pointer"
                        >
                          Use custom region: &ldquo;{trimmedSearch}&rdquo;
                        </button>
                      )}

                      {filteredDestinations.length === 0 && !trimmedSearch && (
                        <p className="px-3.5 py-3 text-xs text-[#5A6657] dark:text-[#A9B5A6]">
                          Type a park, country, or Uganda beach name.
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="c-month" className="block text-xs font-semibold text-[#2B302A] dark:text-[#D9E2D6] mb-1.5">
                  Preferred Month
                </label>
                <input
                  id="c-month"
                  type="month"
                  value={travelMonth}
                  onChange={(e) => setTravelMonth(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] text-sm font-mono tabular-nums text-[#181D17] dark:text-[#EEF2EC]"
                />
              </div>

              <div>
                <label htmlFor="c-group" className="block text-xs font-semibold text-[#2B302A] dark:text-[#D9E2D6] mb-1.5">
                  Travelers
                </label>
                <input
                  id="c-group"
                  type="number"
                  min={1}
                  max={16}
                  value={groupSize}
                  onChange={(e) => setGroupSize(Number(e.target.value))}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] text-sm font-mono tabular-nums text-[#181D17] dark:text-[#EEF2EC]"
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="c-msg" className="block text-xs font-semibold text-[#2B302A] dark:text-[#D9E2D6] mb-1.5">
              {inquiryType === 'Feedback' ? 'Your Feedback Message' : 'Trip Notes & Interests'}
            </label>
            <textarea
              id="c-msg"
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={
                inquiryType === 'Feedback'
                  ? 'Share your experience, suggestions, or a note for our team...'
                  : 'Tell us about preferred beaches, parks, camp comfort, or dates...'
              }
              className="w-full p-3.5 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] text-sm text-[#181D17] dark:text-[#EEF2EC] focus:bg-white dark:focus:bg-[#232C21]"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="safari-btn-hover min-h-[44px] px-6 rounded-xl bg-[#2B302A] hover:bg-[#1E221D] text-white text-sm font-medium whitespace-nowrap cursor-pointer"
            >
              {inquiryType === 'Feedback' ? 'Send Feedback' : 'Send Trip Inquiry'}
            </button>
          </div>
        </form>
        )}
      </div>

      {/* Uncongested Owner Contacts Editor Modal */}
      {isOwner && deskModalOpen && onSaveContactDesk && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-contacts-desk-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#141A13]/65 backdrop-blur-xs overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget && !savingDesk) setDeskModalOpen(false);
          }}
        >
          <div className="w-full max-w-xl max-h-[92vh] flex flex-col bg-white dark:bg-[#171D16] border border-[#DCE3D9] dark:border-[#2E382B] rounded-2xl shadow-2xl overflow-hidden my-auto">
            <div className="shrink-0 px-4 sm:px-6 py-4 border-b border-[#EDF1EB] dark:border-[#2A3327] bg-[#F8FAF7] dark:bg-[#1E261C] flex items-center justify-between gap-3">
              <div>
                <h3
                  id="edit-contacts-desk-title"
                  className="font-display text-lg font-bold text-[#181D17] dark:text-[#EEF2EC]"
                >
                  Edit Desk Contacts &amp; Info
                </h3>
                <p className="text-xs text-[#5A6657] dark:text-[#A9B5A6]">
                  Updates your public East Africa Desk phones, WhatsApp, email, and office details.
                </p>
              </div>
              <button
                type="button"
                disabled={savingDesk}
                onClick={() => setDeskModalOpen(false)}
                aria-label="Close contacts editor"
                className="p-2 rounded-xl text-[#5A6657] dark:text-[#A9B5A6] hover:bg-[#EDF1EB] dark:hover:bg-[#2A3327] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveDeskSubmit}
              className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-3.5"
            >
              {deskError && (
                <p
                  role="alert"
                  className="text-xs font-semibold text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3.5 py-2.5"
                >
                  {deskError}
                </p>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#2B302A] dark:text-[#D9E2D6] mb-1">
                  Section Heading
                </label>
                <input
                  type="text"
                  required
                  value={editHeading}
                  onChange={(e) => setEditHeading(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] text-sm text-[#181D17] dark:text-[#EEF2EC]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#2B302A] dark:text-[#D9E2D6] mb-1">
                  Desk Description
                </label>
                <textarea
                  rows={2}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full p-3 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] text-xs text-[#181D17] dark:text-[#EEF2EC]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#2B302A] dark:text-[#D9E2D6] mb-1">
                    Office Title
                  </label>
                  <input
                    type="text"
                    value={editOfficeTitle}
                    onChange={(e) => setEditOfficeTitle(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] text-xs text-[#181D17] dark:text-[#EEF2EC]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#2B302A] dark:text-[#D9E2D6] mb-1">
                    Office Address
                  </label>
                  <input
                    type="text"
                    value={editOfficeAddress}
                    onChange={(e) => setEditOfficeAddress(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] text-xs text-[#181D17] dark:text-[#EEF2EC]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#2B302A] dark:text-[#D9E2D6] mb-1">
                    Contact Email
                  </label>
                  <input
                    type="email"
                    required
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] text-xs text-[#181D17] dark:text-[#EEF2EC]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#2B302A] dark:text-[#D9E2D6] mb-1">
                    Reply Window Note
                  </label>
                  <input
                    type="text"
                    value={editReplyNote}
                    onChange={(e) => setEditReplyNote(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] text-xs text-[#181D17] dark:text-[#EEF2EC]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#2B302A] dark:text-[#D9E2D6] mb-1">
                    Call Phone Numbers (comma separated)
                  </label>
                  <input
                    type="text"
                    value={editCallPhones}
                    onChange={(e) => setEditCallPhones(e.target.value)}
                    placeholder="0730126123, 0772816258"
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] text-xs font-mono text-[#181D17] dark:text-[#EEF2EC]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#2B302A] dark:text-[#D9E2D6] mb-1">
                    WhatsApp Numbers (comma separated)
                  </label>
                  <input
                    type="text"
                    value={editWhatsappNumbers}
                    onChange={(e) => setEditWhatsappNumbers(e.target.value)}
                    placeholder="0772816258, 0708944429"
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] text-xs font-mono text-[#181D17] dark:text-[#EEF2EC]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#2B302A] dark:text-[#D9E2D6] mb-1">
                  Phone Dispatch Note
                </label>
                <input
                  type="text"
                  value={editCallNote}
                  onChange={(e) => setEditCallNote(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] text-xs text-[#181D17] dark:text-[#EEF2EC]"
                />
              </div>

              <div className="pt-2 border-t border-[#EDF1EB] dark:border-[#2A3327] flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={savingDesk}
                  onClick={() => setDeskModalOpen(false)}
                  className="min-h-[40px] px-4 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] text-xs font-semibold text-[#4C5849] dark:text-[#CBD5C8] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingDesk}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-5 rounded-xl bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{savingDesk ? 'Saving...' : 'Save Desk Contacts'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
