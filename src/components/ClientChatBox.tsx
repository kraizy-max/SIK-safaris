import { MessageCircle, Phone, Send, X } from 'lucide-react';
import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  OFFICE_CALL_PHONES,
  OFFICE_WHATSAPP_NUMBERS,
  formatWhatsAppHref,
  isOwnerEmail,
} from '../data/safariData';
import {
  ContactInquiry,
  DirectChatMessage,
  RegisteredAccount,
  TravelerProfile,
  TripBooking,
} from '../types/safari';

interface ChatContact {
  email: string;
  name: string;
  phone?: string;
  whatsapp?: string;
}

interface ClientChatBoxProps {
  isOpen: boolean;
  isOwner: boolean;
  traveler: TravelerProfile | null;
  selectedClientEmail: string | null;
  accounts: RegisteredAccount[];
  bookings: TripBooking[];
  inquiries: ContactInquiry[];
  messages: DirectChatMessage[];
  onToggleOpen: (open: boolean) => void;
  onSelectClient: (email: string) => void;
  onSendMessage: (clientEmail: string, clientName: string, text: string) => void;
  onMarkThreadRead: (clientEmail: string) => void;
  onOpenSignIn: () => void;
}

function formatChatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function ClientChatBox({
  isOpen,
  isOwner,
  traveler,
  selectedClientEmail,
  accounts,
  bookings,
  inquiries,
  messages,
  onToggleOpen,
  onSelectClient,
  onSendMessage,
  onMarkThreadRead,
  onOpenSignIn,
}: ClientChatBoxProps) {
  const [draft, setDraft] = useState('');
  const listEndRef = useRef<HTMLDivElement | null>(null);

  const clientContacts = useMemo<ChatContact[]>(() => {
    const map = new Map<string, ChatContact>();
    const upsert = (email?: string, name?: string, phone?: string, whatsapp?: string) => {
      if (!email) return;
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || isOwnerEmail(cleanEmail)) return;
      const prev = map.get(cleanEmail);
      map.set(cleanEmail, {
        email: cleanEmail,
        name: prev?.name || name || cleanEmail.split('@')[0],
        phone: prev?.phone || phone,
        whatsapp: prev?.whatsapp || whatsapp,
      });
    };

    accounts.forEach((acc) => upsert(acc.email, acc.name, acc.phone, acc.whatsapp));
    bookings.forEach((b) =>
      upsert(b.travelerEmail, b.travelerName, b.travelerPhone, b.travelerWhatsapp)
    );
    inquiries.forEach((inq) => upsert(inq.email, inq.name, undefined, inq.whatsapp));
    messages.forEach((m) => upsert(m.clientEmail, m.clientName));

    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [accounts, bookings, inquiries, messages]);

  const activeClient = useMemo(() => {
    if (!isOwner) {
      if (!traveler) return null;
      return {
        email: traveler.email.trim().toLowerCase(),
        name: traveler.name,
        phone: traveler.phone,
        whatsapp: traveler.whatsapp,
      };
    }
    if (selectedClientEmail) {
      const found = clientContacts.find(
        (c) => c.email === selectedClientEmail.trim().toLowerCase()
      );
      if (found) return found;
    }
    return clientContacts[0] ?? null;
  }, [isOwner, traveler, selectedClientEmail, clientContacts]);

  const threadMessages = useMemo(() => {
    if (!activeClient) return [];
    return messages.filter((m) => m.clientEmail.toLowerCase() === activeClient.email);
  }, [messages, activeClient]);

  const totalUnread = useMemo(() => {
    if (isOwner) {
      return messages.filter(
        (m) => (m.senderRole === 'client' || m.senderRole === 'organizer') && !m.readByOwner
      ).length;
    }
    if (!traveler) return 0;
    const myEmail = traveler.email.trim().toLowerCase();
    return messages.filter(
      (m) => m.clientEmail.toLowerCase() === myEmail && m.senderRole === 'owner' && !m.readByClient
    ).length;
  }, [isOwner, traveler, messages]);

  useEffect(() => {
    if (!isOpen || !activeClient) return;
    onMarkThreadRead(activeClient.email);
  }, [isOpen, activeClient?.email, threadMessages.length]);

  useEffect(() => {
    if (!isOpen) return;
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [isOpen, threadMessages.length]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean || !activeClient) return;
    onSendMessage(activeClient.email, activeClient.name, clean);
    setDraft('');
  };

  const activeClientWhatsAppNumber = activeClient?.whatsapp || activeClient?.phone;
  const activeClientWhatsAppHref = formatWhatsAppHref(activeClientWhatsAppNumber);

  return (
    <div className="fixed bottom-3 right-3 sm:bottom-6 sm:right-6 z-40 flex flex-col items-end gap-3">
      {isOpen && (
        <div
          role="dialog"
          aria-label="Direct client chat box"
          className="w-[calc(100vw-1.5rem)] sm:w-[370px] bg-white dark:bg-[#151B14] border border-[#C7D8C2] dark:border-[#2E382B] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[78vh]"
        >
          {/* Chat Header */}
          <div className="px-4 py-3.5 bg-[#2B302A] text-white flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <MessageCircle className="w-4 h-4 text-[#B8D8B0] shrink-0" aria-hidden="true" />
                <h3 className="font-display text-sm font-bold truncate">
                  {isOwner ? 'Client Chat Box' : 'Message SIK Safaris'}
                </h3>
              </div>
              <p className="text-[11px] text-white/75 mt-0.5 truncate">
                {isOwner
                  ? activeClient
                    ? `Chatting with ${activeClient.name}`
                    : 'Select a client to chat'
                  : 'Direct chat with the SIK Safaris owner'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onToggleOpen(false)}
              aria-label="Close chat box"
              className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Owner: Client Switcher + Quick WhatsApp / Call Reach-Out */}
          {isOwner && (
            <div className="px-3.5 py-2.5 bg-[#F8FAF7] dark:bg-[#1B2219] border-b border-[#EDF1EB] dark:border-[#242D22] space-y-2">
              {clientContacts.length > 0 ? (
                <>
                  <select
                    aria-label="Select client conversation"
                    value={activeClient?.email ?? ''}
                    onChange={(e) => onSelectClient(e.target.value)}
                    className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] text-xs font-semibold text-[#181D17] dark:text-[#EEF3EC]"
                  >
                    {clientContacts.map((client) => {
                      const unreadForClient = messages.filter(
                        (m) =>
                          m.clientEmail.toLowerCase() === client.email &&
                          (m.senderRole === 'client' || m.senderRole === 'organizer') &&
                          !m.readByOwner
                      ).length;
                      return (
                        <option key={client.email} value={client.email}>
                          {client.name} ({client.email})
                          {unreadForClient > 0 ? ` — ${unreadForClient} new` : ''}
                        </option>
                      );
                    })}
                  </select>

                  {activeClient && (
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      {activeClientWhatsAppHref && (
                        <a
                          href={activeClientWhatsAppHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#B8D8B0] dark:border-[#394B35] bg-[#EDF6EB] dark:bg-[#1E2E1B] hover:bg-[#DCEFD7] text-[#14532D] dark:text-[#CBE6C6] font-semibold transition-colors"
                        >
                          <MessageCircle className="w-3 h-3" aria-hidden="true" />
                          <span>WhatsApp {activeClientWhatsAppNumber}</span>
                        </a>
                      )}
                      {activeClient.phone && (
                        <a
                          href={`tel:${activeClient.phone.replace(/\s+/g, '')}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] hover:bg-[#EDF1EB] dark:hover:bg-[#222A20] text-[#181D17] dark:text-[#EEF3EC] font-mono font-semibold tabular-nums transition-colors"
                        >
                          <Phone className="w-3 h-3 text-[#2E502B] dark:text-[#B8D8B0]" aria-hidden="true" />
                          <span>Call</span>
                        </a>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <p className="text-xs text-[#5A6657] dark:text-[#A4B2A0]">
                  No client contacts yet. Clients appear here after signing in or submitting a booking.
                </p>
              )}
            </div>
          )}

          {/* Client: Direct WhatsApp & Call options to reach office */}
          {!isOwner && (
            <div className="px-3.5 py-2 bg-[#F8FAF7] dark:bg-[#1B2219] border-b border-[#EDF1EB] dark:border-[#242D22] flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
              <div className="flex flex-wrap items-center gap-1.5">
                {OFFICE_WHATSAPP_NUMBERS.map((num) => {
                  const href = formatWhatsAppHref(num);
                  if (!href) return null;
                  return (
                    <a
                      key={num}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[#B8D8B0] dark:border-[#394B35] bg-[#EDF6EB] dark:bg-[#1E2E1B] hover:bg-[#DCEFD7] text-[#14532D] dark:text-[#CBE6C6] font-mono font-semibold tabular-nums transition-colors"
                    >
                      <MessageCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>{num}</span>
                    </a>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {OFFICE_CALL_PHONES.map((num) => (
                  <a
                    key={num}
                    href={`tel:${num}`}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[#DCE3D9] dark:border-[#2E382B] bg-white dark:bg-[#151B14] hover:bg-[#EDF1EB] dark:hover:bg-[#222A20] text-[#181D17] dark:text-[#EEF3EC] font-mono font-semibold tabular-nums transition-colors"
                  >
                    <Phone className="w-3 h-3 text-[#2E502B] dark:text-[#B8D8B0] shrink-0" aria-hidden="true" />
                    <span>Call {num}</span>
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Messages Body */}
          {!isOwner && !traveler ? (
            <div className="p-5 text-center space-y-3">
              <p className="text-xs leading-relaxed text-[#4C5849] dark:text-[#CBD5C8]">
                Sign in with your name, email, and phone or WhatsApp number to send direct messages and receive owner replies here.
              </p>
              <button
                type="button"
                onClick={() => {
                  onToggleOpen(false);
                  onOpenSignIn();
                }}
                className="w-full min-h-[40px] px-4 rounded-xl bg-[#2B302A] hover:bg-[#1E221D] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Sign in to Chat
              </button>
            </div>
          ) : !activeClient ? (
            <div className="p-6 text-center text-xs text-[#5A6657] dark:text-[#A4B2A0]">
              Select a client from Bookings or Registered Clients to start chatting.
            </div>
          ) : (
            <>
              <div className="flex-1 min-h-[210px] max-h-[300px] overflow-y-auto p-3.5 space-y-2.5 bg-[#FCFDFA] dark:bg-[#0F140E]">
                {threadMessages.length === 0 ? (
                  <p className="text-center text-xs text-[#5A6657] dark:text-[#A4B2A0] py-10">
                    {isOwner
                      ? `Start a conversation with ${activeClient.name}.`
                      : 'Send a message to our desk about trip details, dates, or payment confirmation.'}
                  </p>
                ) : (
                  threadMessages.map((msg) => {
                    const isMine = isOwner
                      ? msg.senderRole === 'owner'
                      : msg.senderRole !== 'owner';
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[84%] px-3 py-2 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap ${
                            isMine
                              ? 'bg-[#2E502B] text-white rounded-br-xs'
                              : 'bg-[#EDF1EB] dark:bg-[#1B2219] text-[#181D17] dark:text-[#EEF3EC] border border-[#DCE3D9] dark:border-[#2E382B] rounded-bl-xs'
                          }`}
                        >
                          {msg.text}
                        </div>
                        <span className="mt-1 text-[10px] text-[#738070] dark:text-[#8E9B8A] tabular-nums">
                          {msg.senderRole === 'owner' ? 'SIK Safaris' : activeClient.name.split(' ')[0]} ·{' '}
                          {formatChatTime(msg.sentAt)}
                        </span>
                      </div>
                    );
                  })
                )}
                <div ref={listEndRef} />
              </div>

              <form
                onSubmit={handleSubmit}
                className="p-3 border-t border-[#EDF1EB] dark:border-[#242D22] bg-white dark:bg-[#151B14] flex items-center gap-2"
              >
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={
                    isOwner
                      ? `Message ${activeClient.name.split(' ')[0]}...`
                      : 'Write a message...'
                  }
                  aria-label="Chat message"
                  className="flex-1 min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] text-xs text-[#181D17] dark:text-[#EEF3EC] focus:bg-white dark:focus:bg-[#222A20]"
                />
                <button
                  type="submit"
                  disabled={!draft.trim()}
                  aria-label="Send message"
                  className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#2B302A] hover:bg-[#1E221D] disabled:opacity-40 text-white transition-colors cursor-pointer shrink-0"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>
            </>
          )}
        </div>
      )}

      {/* Floating Icon-Only Toggle Button */}
      <button
        type="button"
        onClick={() => onToggleOpen(!isOpen)}
        aria-label={isOwner ? 'Open client chat' : 'Message us'}
        title={isOwner ? 'Client Chat' : 'Message Us'}
        className="safari-btn-hover relative inline-flex items-center justify-center w-12 h-12 rounded-full bg-[#2B302A] hover:bg-[#1E221D] text-white shadow-lg border border-white/15 cursor-pointer"
      >
        <MessageCircle className="w-5 h-5 text-[#B8D8B0]" aria-hidden="true" />
        {totalUnread > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#2E502B] text-white text-[10px] font-bold flex items-center justify-center tabular-nums shadow-xs">
            {totalUnread > 99 ? '99+' : totalUnread}
          </span>
        )}
      </button>
    </div>
  );
}
