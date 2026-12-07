import { useEffect, useState } from 'react';
import { generateQrDataUrl } from '../utils/ticketQr';

interface QrCodeImageProps {
  value: string;
  alt: string;
  size?: number;
  className?: string;
}

export function QrCodeImage({ value, alt, size = 180, className = '' }: QrCodeImageProps) {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let cancelled = false;
    generateQrDataUrl(value, Math.max(240, size * 2))
      .then((url) => {
        if (!cancelled) setDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setDataUrl('');
      });

    return () => {
      cancelled = true;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        aria-hidden="true"
        style={{ width: size, height: size }}
        className={`rounded-xl bg-[#EDF1EB] border border-[#DCE3D9] ${className}`}
      />
    );
  }

  return (
    <img
      src={dataUrl}
      alt={alt}
      width={size}
      height={size}
      className={`rounded-xl bg-white border border-[#DCE3D9] object-contain select-none ${className}`}
    />
  );
}
