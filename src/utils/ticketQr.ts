import QRCode from 'qrcode';
import { DEFAULT_TICKET_DESIGN, formatTicketMoney, getOrganizerInitials } from '../data/safariData';
import type {
  CurrencyCode,
  TicketDesignConfig,
  TicketGuestEntry,
  TicketPaymentStatus,
  TicketStatus,
  TicketTier,
} from '../types/safari';

export function buildTicketPassUrl(qrToken: string): string {
  if (typeof window === 'undefined') {
    return `/?pass=${encodeURIComponent(qrToken)}`;
  }
  return `${window.location.origin}/?pass=${encodeURIComponent(qrToken)}`;
}

export function buildScannerPairUrl(deviceCode: string, pairingKey: string): string {
  if (typeof window === 'undefined') {
    return `/?scanner=${encodeURIComponent(deviceCode)}&key=${encodeURIComponent(pairingKey)}`;
  }
  return `${window.location.origin}/?scanner=${encodeURIComponent(deviceCode)}&key=${encodeURIComponent(pairingKey)}`;
}

export function isDarkHexColor(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return true;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.56;
}

export async function generateQrDataUrl(text: string, width = 420): Promise<string> {
  return QRCode.toDataURL(text, {
    width,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#181D17',
      light: '#FFFFFF',
    },
  });
}

export interface PrintableTicketInput {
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
  organizerName?: string;
  organizerInitials?: string;
  organizerPhone?: string;
  organizerEmail?: string;
  organizerLogoUrl?: string;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 2);
}

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function renderBrandedTicketPng(
  ticket: PrintableTicketInput,
  design: TicketDesignConfig = DEFAULT_TICKET_DESIGN
): Promise<string> {
  const passUrl = buildTicketPassUrl(ticket.qrToken);
  const qrDataUrl = await generateQrDataUrl(passUrl, 360);
  const resolvedBrandTitle = design.brandTitle || ticket.organizerName || 'SIK Safaris';
  const resolvedLogoUrl = design.logoUrl || ticket.organizerLogoUrl || '';
  const resolvedInitials =
    ticket.organizerInitials ||
    design.initials ||
    (ticket.organizerName ? getOrganizerInitials(ticket.organizerName) : 'SIK');
  const resolvedContact =
    design.contactLine ||
    [ticket.organizerPhone, ticket.organizerEmail].filter(Boolean).join(' · ');

  const [qrImg, logoImg, bannerImg] = await Promise.all([
    loadImageSafe(qrDataUrl),
    design.showLogo && resolvedLogoUrl ? loadImageSafe(resolvedLogoUrl) : Promise.resolve(null),
    design.bannerImageUrl ? loadImageSafe(design.bannerImageUrl) : Promise.resolve(null),
  ]);

  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 560;
  const ctx = canvas.getContext('2d');
  if (!ctx) return qrDataUrl;

  const isMinimal = design.layoutStyle === 'minimal';
  const isEditorial = design.layoutStyle === 'editorial';
  const darkHeader = !isMinimal && isDarkHexColor(design.headerBgColor);
  const darkSurface = isDarkHexColor(design.surfaceColor);
  const bodyText = darkSurface ? '#F8FAF7' : design.textColor;
  const mutedText = darkSurface ? '#CBD5E1' : '#5A6657';

  // Outer backdrop
  ctx.fillStyle = isEditorial ? '#EEF2EC' : '#F6F8F5';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Main ticket card
  ctx.fillStyle = design.surfaceColor;
  ctx.strokeStyle = isMinimal ? design.accentColor : '#C7D8C2';
  ctx.lineWidth = isMinimal ? 2.5 : 2;
  ctx.beginPath();
  ctx.roundRect(24, 24, 912, 512, 24);
  ctx.fill();
  ctx.stroke();

  if (isMinimal) {
    // Crisp top accent stripe for Minimal layout
    ctx.fillStyle = design.accentColor;
    ctx.beginPath();
    ctx.roundRect(24, 24, 912, 10, [24, 24, 0, 0]);
    ctx.fill();

    ctx.strokeStyle = '#E2E8DF';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(48, 128);
    ctx.lineTo(912, 128);
    ctx.stroke();
  } else {
    // Header band for Boarding & Editorial layouts
    ctx.fillStyle = design.headerBgColor;
    ctx.beginPath();
    ctx.roundRect(24, 24, 912, 98, [24, 24, 0, 0]);
    ctx.fill();

    if (bannerImg) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(24, 24, 912, 98, [24, 24, 0, 0]);
      ctx.clip();
      ctx.globalAlpha = 0.28;
      ctx.drawImage(bannerImg, 24, 24, 912, 98);
      ctx.restore();
    }
  }

  // Logo or Initials Badge + Brand Title in Header
  let textStartX = 56;
  if (logoImg && design.showLogo) {
    const maxLogoH = 54;
    const maxLogoW = 148;
    const ratio = Math.min(maxLogoW / logoImg.naturalWidth, maxLogoH / logoImg.naturalHeight);
    const drawW = Math.round(logoImg.naturalWidth * ratio);
    const drawH = Math.round(logoImg.naturalHeight * ratio);
    const logoBoxW = drawW + 18;
    const logoBoxH = 62;
    const logoX = 48;
    const logoY = isMinimal ? 50 : 42;

    if (darkHeader) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
      ctx.beginPath();
      ctx.roundRect(logoX, logoY, logoBoxW, logoBoxH, 12);
      ctx.fill();
    }
    ctx.drawImage(
      logoImg,
      logoX + (darkHeader ? 9 : 0),
      logoY + Math.round((logoBoxH - drawH) / 2),
      drawW,
      drawH
    );
    textStartX = logoX + logoBoxW + 16;
  } else {
    const badgeW = Math.max(58, resolvedInitials.length * 16 + 24);
    const badgeH = 54;
    const badgeX = 48;
    const badgeY = isMinimal ? 54 : 46;
    ctx.fillStyle = isMinimal
      ? '#F8FAF7'
      : darkHeader
      ? 'rgba(255, 255, 255, 0.16)'
      : 'rgba(255, 255, 255, 0.85)';
    ctx.strokeStyle = isMinimal
      ? design.accentColor
      : darkHeader
      ? 'rgba(255, 255, 255, 0.35)'
      : '#DCE3D9';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 12);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = isMinimal ? design.accentColor : darkHeader ? '#FFFFFF' : '#181D17';
    ctx.font = 'bold 18px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(resolvedInitials, badgeX + badgeW / 2, badgeY + 33);
    ctx.textAlign = 'left';
    textStartX = badgeX + badgeW + 16;
  }

  const headerTitleColor = isMinimal
    ? design.textColor
    : darkHeader
    ? '#FFFFFF'
    : '#181D17';
  const headerSubColor = isMinimal
    ? design.accentColor
    : darkHeader
    ? '#D1DFCD'
    : '#4C5849';

  ctx.fillStyle = headerTitleColor;
  ctx.font = isEditorial
    ? 'bold 26px Georgia, serif'
    : 'bold 25px system-ui, -apple-system, sans-serif';
  ctx.fillText(resolvedBrandTitle, textStartX, isMinimal ? 78 : 71);

  ctx.fillStyle = headerSubColor;
  ctx.font = '600 14px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    design.tagline ||
      (ticket.packageType === 'trip' ? 'Uganda Beach & Lake Trip' : 'East Africa Safari Adventure'),
    textStartX,
    isMinimal ? 102 : 95
  );

  // Status badge on header right
  const computedBalance =
    typeof ticket.balanceAmount === 'number'
      ? Math.max(0, ticket.balanceAmount)
      : typeof ticket.totalAmount === 'number' && typeof ticket.amountPaid === 'number'
      ? Math.max(0, ticket.totalAmount - ticket.amountPaid)
      : 0;
  const isPaidFull =
    ticket.status === 'approved' && ticket.paymentStatus === 'Paid' && computedBalance <= 0;
  const isPartialBooked =
    ticket.status !== 'revoked' &&
    ticket.status !== 'used' &&
    (ticket.paymentStatus === 'Partial' || computedBalance > 0);
  const currencyCode: CurrencyCode = ticket.paymentCurrency ?? 'UGX';

  const statusLabel = isPaidFull
    ? 'PAID FULL · APPROVED'
    : ticket.status === 'used'
    ? 'ALREADY USED'
    : isPartialBooked
    ? computedBalance > 0
      ? `BOOKED · BAL ${formatTicketMoney(computedBalance, currencyCode)}`
      : 'BOOKED · PARTIAL'
    : ticket.paymentStatus === 'Pending'
    ? 'BOOKED · UNPAID'
    : 'INVALID / REVOKED';
  ctx.textAlign = 'right';
  ctx.fillStyle = isPaidFull
    ? isMinimal || !darkHeader
      ? '#166534'
      : '#BBF7D0'
    : ticket.status === 'used' || isPartialBooked
    ? isMinimal || !darkHeader
      ? '#92400E'
      : '#FDE68A'
    : isMinimal || !darkHeader
    ? '#991B1B'
    : '#FECACA';
  ctx.font = 'bold 14px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText(statusLabel, 904, isMinimal ? 86 : 80);
  ctx.textAlign = 'left';

  // Left body: trip & passenger info
  const tierLabel = `${(ticket.ticketTier ?? 'Regular').toUpperCase()} TICKET`;
  ctx.fillStyle = mutedText;
  ctx.font = '600 12px system-ui, -apple-system, sans-serif';
  ctx.fillText(`TRIP / ADVENTURE · ${tierLabel}`, 56, 166);

  ctx.fillStyle = bodyText;
  ctx.font = isEditorial
    ? 'bold 27px Georgia, serif'
    : 'bold 26px system-ui, -apple-system, sans-serif';
  const titleLines = wrapCanvasText(ctx, ticket.packageTitle, 505);
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, 56, 198 + idx * 33);
  });

  const infoStartY = 198 + titleLines.length * 33 + 22;

  const holderLabel = ticket.secondaryHolderName ? 'TICKET HOLDERS' : 'PASSENGER / CLIENT';
  const combinedHolderText = ticket.secondaryHolderName
    ? `${ticket.holderName} & ${ticket.secondaryHolderName}`
    : ticket.holderName;

  ctx.fillStyle = mutedText;
  ctx.font = '600 12px system-ui, -apple-system, sans-serif';
  ctx.fillText(holderLabel, 56, infoStartY);
  ctx.fillStyle = bodyText;
  ctx.font =
    combinedHolderText.length > 34
      ? 'bold 17px system-ui, -apple-system, sans-serif'
      : 'bold 21px system-ui, -apple-system, sans-serif';
  ctx.fillText(combinedHolderText.slice(0, 58), 56, infoStartY + 27);

  const rowY = infoStartY + 72;
  ctx.fillStyle = mutedText;
  ctx.font = '600 12px system-ui, -apple-system, sans-serif';
  ctx.fillText('DEPARTURE DATE', 56, rowY);
  if (design.showCountry) ctx.fillText('DESTINATION', 235, rowY);
  if (design.showGuestCount) ctx.fillText('GUESTS', 415, rowY);

  ctx.fillStyle = bodyText;
  ctx.font = 'bold 18px system-ui, -apple-system, sans-serif';
  ctx.fillText(ticket.departureDate, 56, rowY + 25);
  if (design.showCountry) ctx.fillText(ticket.country, 235, rowY + 25);
  if (design.showGuestCount) {
    ctx.fillText(
      `${ticket.guestsCount} ${ticket.guestsCount === 1 ? 'Guest' : 'Guests'}`,
      415,
      rowY + 25
    );
  }

  // Payment & balance summary + Ticket code & footer note
  const hasAmounts =
    typeof ticket.amountPaid === 'number' || typeof ticket.totalAmount === 'number';
  const paymentSummaryLine = hasAmounts
    ? isPartialBooked
      ? `BOOKED · Paid ${formatTicketMoney(ticket.amountPaid ?? 0, currencyCode)} · Balance Due: ${formatTicketMoney(computedBalance, currencyCode)}`
      : isPaidFull
      ? `PAID FULL · ${formatTicketMoney(ticket.amountPaid ?? ticket.totalAmount ?? 0, currencyCode)}`
      : `BOOKED · Total: ${formatTicketMoney(ticket.totalAmount ?? 0, currencyCode)}`
    : isPaidFull
    ? 'STATUS: PAID FULL'
    : isPartialBooked
    ? 'STATUS: BOOKED (PARTIALLY PAID)'
    : ticket.paymentStatus === 'Pending'
    ? 'STATUS: BOOKED (UNPAID)'
    : '';

  if (design.badgeText) {
    ctx.fillStyle = design.accentColor;
    ctx.font = 'bold 12px system-ui, -apple-system, sans-serif';
    ctx.fillText(design.badgeText.toUpperCase(), 56, 408);
  }
  if (paymentSummaryLine) {
    ctx.fillStyle = isPartialBooked ? '#92400E' : isPaidFull ? '#166534' : bodyText;
    ctx.font = 'bold 12px system-ui, -apple-system, sans-serif';
    ctx.fillText(paymentSummaryLine.slice(0, 74), 56, 426);
  }

  ctx.fillStyle = mutedText;
  ctx.font = '600 12px system-ui, -apple-system, sans-serif';
  ctx.fillText('TICKET CODE', 56, 448);
  ctx.fillStyle = design.accentColor;
  ctx.font = 'bold 21px ui-monospace, SFMono-Regular, monospace';
  const batchSuffix =
    ticket.batchIndex && ticket.batchTotal
      ? `  (${ticket.batchIndex} of ${ticket.batchTotal})`
      : '';
  ctx.fillText(`${ticket.ticketCode}${batchSuffix}`, 56, 474);

  if (design.extraDetails) {
    ctx.fillStyle = bodyText;
    ctx.font = '600 12px system-ui, -apple-system, sans-serif';
    ctx.fillText(design.extraDetails.slice(0, 74), 56, 496);
  } else if (ticket.guestsList && ticket.guestsList.length > 0) {
    const guestSummary = ticket.guestsList
      .map((g) => `${g.name} (${g.paymentStatus})`)
      .join(' · ');
    ctx.fillStyle = bodyText;
    ctx.font = '600 11px system-ui, -apple-system, sans-serif';
    ctx.fillText(`Guests: ${guestSummary}`.slice(0, 82), 56, 496);
  }

  if (design.footerNote || resolvedContact) {
    ctx.fillStyle = mutedText;
    ctx.font = '12px system-ui, -apple-system, sans-serif';
    const footerLine = [resolvedContact, design.footerNote].filter(Boolean).join(' · ');
    ctx.fillText(footerLine.slice(0, 78), 56, 516);
  }

  // Vertical dashed divider
  ctx.save();
  ctx.setLineDash([7, 7]);
  ctx.strokeStyle = darkSurface ? 'rgba(255,255,255,0.2)' : '#DCE3D9';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(602, 142);
  ctx.lineTo(602, 512);
  ctx.stroke();
  ctx.restore();

  // Right section: QR Code
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#DCE3D9';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(638, 158, 260, 260, 16);
  ctx.fill();
  ctx.stroke();

  if (qrImg) {
    ctx.drawImage(qrImg, 650, 170, 236, 236);
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = bodyText;
  ctx.font = '600 13px system-ui, -apple-system, sans-serif';
  ctx.fillText(design.qrFrameLabel || 'Present QR code at check-in', 768, 450);
  ctx.fillStyle = design.accentColor;
  ctx.font = 'bold 13px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText(ticket.ticketCode, 768, 474);

  return canvas.toDataURL('image/png');
}

export async function downloadTicketPassPng(
  ticket: PrintableTicketInput,
  design: TicketDesignConfig = DEFAULT_TICKET_DESIGN
): Promise<void> {
  const pngUrl = await renderBrandedTicketPng(ticket, design);
  const link = document.createElement('a');
  link.href = pngUrl;
  const brandSlug = (
    ticket.organizerInitials ||
    design.initials ||
    ticket.organizerName ||
    design.brandTitle ||
    'sik-safaris'
  )
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'ticket';
  link.download = `${ticket.ticketCode.toLowerCase()}-${brandSlug}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
