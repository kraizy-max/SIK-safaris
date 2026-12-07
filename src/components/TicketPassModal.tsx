import { Check, Copy, Download, Share2, Ticket, X, XCircle } from 'lucide-react';
import { useState } from 'react';
import { DEFAULT_TICKET_DESIGN } from '../data/safariData';
import type { PublicTicketPass } from '../services/api';
import type { TicketDesignConfig } from '../types/safari';
import { buildTicketPassUrl, downloadTicketPassPng } from '../utils/ticketQr';
import { TicketPreviewCard } from './TicketPreviewCard';

interface TicketPassModalProps {
  isOpen: boolean;
  pass: PublicTicketPass | null;
  design?: TicketDesignConfig;
  loading?: boolean;
  errorMessage?: string;
  onClose: () => void;
}

export function TicketPassModal({
  isOpen,
  pass,
  design = DEFAULT_TICKET_DESIGN,
  loading = false,
  errorMessage = '',
  onClose,
}: TicketPassModalProps) {
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  if (!isOpen) return null;

  const handleCopyLink = async () => {
    if (!pass) return;
    const url = buildTicketPassUrl(pass.qrToken);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleNativeShare = async () => {
    if (!pass) return;
    const url = buildTicketPassUrl(pass.qrToken);
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${design.brandTitle || pass.organizerName || 'SIK Safaris'} Ticket · ${pass.ticketCode}`,
          text: `${pass.holderName}${pass.secondaryHolderName ? ` & ${pass.secondaryHolderName}` : ''} — ${pass.packageTitle} (${pass.departureDate})`,
          url,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    await handleCopyLink();
  };

  const handleDownload = async () => {
    if (!pass || downloading) return;
    setDownloading(true);
    try {
      await downloadTicketPassPng(pass, design);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ticket-pass-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#141A13]/60 backdrop-blur-xs overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-white dark:bg-[#151B14] border border-[#DCE3D9] dark:border-[#2E382B] rounded-2xl shadow-2xl overflow-hidden my-auto">
        <div className="px-4 sm:px-5 py-3.5 border-b border-[#EDF1EB] dark:border-[#242D22] bg-[#F8FAF7] dark:bg-[#1B2219] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Ticket className="w-4 h-4 text-[#2E502B] dark:text-[#B8D8B0] shrink-0" aria-hidden="true" />
            <h2 id="ticket-pass-title" className="font-display text-sm font-bold text-[#181D17] dark:text-[#EEF3EC] truncate">
              Digital Ticket Pass
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close ticket pass"
            className="p-2 rounded-xl text-[#5A6657] dark:text-[#A4B2A0] hover:text-[#181D17] dark:hover:text-white hover:bg-[#EDF1EB] dark:hover:bg-[#222A20] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {loading ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-semibold text-[#181D17] dark:text-[#EEF3EC]">Loading ticket pass...</p>
              <p className="text-xs text-[#5A6657] dark:text-[#A4B2A0]">Verifying pass details and organizer credentials.</p>
            </div>
          ) : errorMessage || !pass ? (
            <div className="py-8 px-4 text-center rounded-xl border border-[#FECACA] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#2F1515] space-y-2">
              <XCircle className="w-7 h-7 text-[#B91C1C] dark:text-[#F87171] mx-auto" aria-hidden="true" />
              <p className="text-sm font-bold text-[#991B1B] dark:text-[#FCA5A5]">Invalid Ticket Link</p>
              <p className="text-xs text-[#7F1D1D] dark:text-[#FCA5A5]">
                {errorMessage || 'This ticket pass could not be found or has been removed.'}
              </p>
            </div>
          ) : (
            <>
              <TicketPreviewCard ticket={pass} design={design} qrSize={192} />

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={downloading}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-[#2B302A] dark:bg-[#4A7043] hover:bg-[#1E221D] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>{downloading ? 'Preparing...' : 'Download PNG'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1B2219] hover:bg-[#EDF1EB] dark:hover:bg-[#222A20] text-[#181D17] dark:text-[#EEF3EC] text-xs font-semibold transition-colors cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4 text-[#2E502B] dark:text-[#B8D8B0]" aria-hidden="true" />
                      <span>Link Copied</span>
                    </>
                  ) : typeof navigator !== 'undefined' && 'share' in navigator ? (
                    <>
                      <Share2 className="w-4 h-4 text-[#2E502B] dark:text-[#B8D8B0]" aria-hidden="true" />
                      <span>Share Pass</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 text-[#2E502B] dark:text-[#B8D8B0]" aria-hidden="true" />
                      <span>Copy Link</span>
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
