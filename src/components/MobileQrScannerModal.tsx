import jsQR from 'jsqr';
import {
  AlertTriangle,
  BookOpen,
  Camera,
  CameraOff,
  CheckCircle2,
  ChevronDown,
  ImageUp,
  KeyRound,
  RefreshCw,
  ScanLine,
  ShieldCheck,
  Smartphone,
  X,
  XCircle,
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { formatTicketMoney, getOrganizerInitials } from '../data/safariData';
import {
  pairScannerDeviceApi,
  updateTicketStatusApi,
  verifyMyOrganizerTicketQrApi,
  verifyScannerSessionApi,
  verifyTicketQrApi,
} from '../services/api';
import type {
  CurrencyCode,
  ScannerDevice,
  TicketPaymentStatus,
  TicketStatus,
  TicketVerificationResult,
  TripOrganizer,
} from '../types/safari';

interface MobileQrScannerModalProps {
  isOpen: boolean;
  isOwner: boolean;
  ownerToken: string | null;
  isOrganizer?: boolean;
  organizerToken?: string | null;
  organizerProfile?: TripOrganizer | null;
  organizerTripChoices?: Array<{ id: string; title: string }>;
  scannerToken: string | null;
  scannerDevice: ScannerDevice | null;
  initialPairCode?: string;
  initialPairKey?: string;
  onPairedDevice: (token: string, device: ScannerDevice) => void;
  onClearPairedDevice: () => void;
  onUpdateOrganizerTicketStatus?: (
    id: string,
    status: TicketStatus,
    paymentStatus?: TicketPaymentStatus
  ) => Promise<void>;
  onTicketRedeemed?: () => void;
  onClose: () => void;
}

function decodeQrFromCanvas(canvas: HTMLCanvasElement): string | null {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx || canvas.width === 0 || canvas.height === 0) return null;
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const code = jsQR(imageData.data, imageData.width, imageData.height, {
    inversionAttempts: 'attemptBoth',
  });
  return code?.data ?? null;
}

function decodeQrFromImageMultiPass(img: HTMLImageElement, sharedCanvas: HTMLCanvasElement): string | null {
  const maxDim = 1600;
  const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
  const fullW = Math.max(1, Math.round(img.width * scale));
  const fullH = Math.max(1, Math.round(img.height * scale));
  sharedCanvas.width = fullW;
  sharedCanvas.height = fullH;
  const ctx = sharedCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  // Pass 1: full image
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, fullW, fullH);
  ctx.drawImage(img, 0, 0, fullW, fullH);
  const fullMatch = decodeQrFromCanvas(sharedCanvas);
  if (fullMatch) return fullMatch;

  // Pass 2+: targeted regions (right-side PNG ticket QR, center square, upper-center/lower-center)
  const cropRegions = [
    { x: Math.floor(img.width * 0.55), y: 0, w: Math.ceil(img.width * 0.45), h: img.height },
    { x: Math.floor(img.width * 0.2), y: Math.floor(img.height * 0.15), w: Math.ceil(img.width * 0.6), h: Math.ceil(img.height * 0.7) },
    { x: 0, y: Math.floor(img.height * 0.15), w: img.width, h: Math.ceil(img.height * 0.65) },
  ];

  for (const r of cropRegions) {
    if (r.w <= 0 || r.h <= 0) continue;
    const cropScale = Math.min(2, 900 / Math.max(r.w, r.h));
    sharedCanvas.width = Math.max(1, Math.round(r.w * cropScale));
    sharedCanvas.height = Math.max(1, Math.round(r.h * cropScale));
    const cropCtx = sharedCanvas.getContext('2d', { willReadFrequently: true });
    if (!cropCtx) continue;
    cropCtx.fillStyle = '#FFFFFF';
    cropCtx.fillRect(0, 0, sharedCanvas.width, sharedCanvas.height);
    cropCtx.drawImage(img, r.x, r.y, r.w, r.h, 0, 0, sharedCanvas.width, sharedCanvas.height);
    const cropMatch = decodeQrFromCanvas(sharedCanvas);
    if (cropMatch) return cropMatch;
  }

  return null;
}

function formatTicketSuffixInput(raw: string, prefix = 'SIK'): string {
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const cleaned = raw
    .toUpperCase()
    .replace(new RegExp(`^(?:${escaped}|SIK)[-\\s]*`, 'i'), '')
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);
  if (cleaned.length <= 4) return cleaned;
  return `${cleaned.slice(0, 4)}-${cleaned.slice(4)}`;
}

function formatScanTime(iso?: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function MobileQrScannerModal({
  isOpen,
  isOwner,
  ownerToken,
  isOrganizer = false,
  organizerToken = null,
  organizerProfile = null,
  organizerTripChoices = [],
  scannerToken,
  scannerDevice,
  initialPairCode = '',
  initialPairKey = '',
  onPairedDevice,
  onClearPairedDevice,
  onUpdateOrganizerTicketStatus,
  onTicketRedeemed,
  onClose,
}: MobileQrScannerModalProps) {
  const [deviceCodeInput, setDeviceCodeInput] = useState(initialPairCode);
  const [pairingKeyInput, setPairingKeyInput] = useState(initialPairKey);
  const [pairingBusy, setPairingBusy] = useState(false);
  const [pairingError, setPairingError] = useState('');

  const [scanMode, setScanMode] = useState<'redeem' | 'check'>('redeem');
  const [selectedTripFilterId, setSelectedTripFilterId] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [cameraConsentPromptOpen, setCameraConsentPromptOpen] = useState(false);
  const [cameraConsentConfirmed, setCameraConsentConfirmed] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');

  const [manualInput, setManualInput] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [settlingBalance, setSettlingBalance] = useState(false);
  const [verifyError, setVerifyError] = useState('');
  const [latestResult, setLatestResult] = useState<TicketVerificationResult | null>(null);
  const [recentScans, setRecentScans] = useState<TicketVerificationResult[]>([]);
  const [showQuickGuide, setShowQuickGuide] = useState(true);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastScannedPayloadRef = useRef<{ payload: string; at: number } | null>(null);
  const verifyingRef = useRef(false);

  const canScanAsOrganizer = Boolean(!isOwner && isOrganizer && organizerToken && organizerProfile);
  const activePrefix = canScanAsOrganizer
    ? getOrganizerInitials(organizerProfile?.businessName, organizerProfile?.initials)
    : 'SIK';
  const activeToken =
    isOwner && ownerToken
      ? ownerToken
      : canScanAsOrganizer && organizerToken
      ? organizerToken
      : scannerToken;
  const canUseCamera = Boolean(
    (isOwner && ownerToken) ||
      canScanAsOrganizer ||
      (scannerToken && (!scannerDevice || scannerDevice.active))
  );
  const activeDeviceLabel =
    isOwner && ownerToken
      ? 'Owner Device'
      : canScanAsOrganizer && organizerProfile
      ? `${organizerProfile.businessName} (${activePrefix} Scanner)`
      : scannerDevice
      ? `${scannerDevice.name} (${scannerDevice.deviceCode})`
      : '';

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraStarting(false);
    setCameraActive(false);
  }, []);

  // Attach MediaStream after <video> mounts (fixes blank black viewfinder on mobile & desktop)
  useEffect(() => {
    if (!isOpen || !cameraActive || !streamRef.current || !videoRef.current) return;
    const video = videoRef.current;
    if (video.srcObject !== streamRef.current) {
      video.srcObject = streamRef.current;
    }
    video.setAttribute('playsinline', 'true');
    video.setAttribute('webkit-playsinline', 'true');
    video.muted = true;
    video.play().catch(() => {
      // Autoplay handled by user tap on Start Mobile Camera
    });
  }, [isOpen, cameraActive, activeToken]);

  useEffect(() => {
    if (initialPairCode) setDeviceCodeInput(initialPairCode);
    if (initialPairKey) setPairingKeyInput(initialPairKey);
  }, [initialPairCode, initialPairKey]);

  // Auto-pair if URL supplied scanner code + pairing key
  useEffect(() => {
    if (!isOpen || activeToken || !initialPairCode || !initialPairKey) return;

    let cancelled = false;
    setPairingBusy(true);
    setPairingError('');
    pairScannerDeviceApi({
      deviceCode: initialPairCode,
      pairingKey: initialPairKey,
    })
      .then((res) => {
        if (!cancelled) {
          onPairedDevice(res.token, res.device);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setPairingError(
            err instanceof Error ? err.message : 'Could not authorize this mobile device.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setPairingBusy(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, activeToken, initialPairCode, initialPairKey, onPairedDevice]);

  // Verify scanner token stays active on server when modal opens
  useEffect(() => {
    if (!isOpen || !scannerToken || isOwner || canScanAsOrganizer) return;
    verifyScannerSessionApi(scannerToken).catch(() => {
      onClearPairedDevice();
      setPairingError('Scanner access was paused or revoked by the owner.');
    });
  }, [isOpen, scannerToken, isOwner, canScanAsOrganizer, onClearPairedDevice]);

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setCameraConsentPromptOpen(false);
      setVerifyError('');
      setSelectedTripFilterId('');
    }
  }, [isOpen, stopCamera]);

  const handleVerifyPayload = useCallback(
    async (payload: string) => {
      const trimmed = payload.trim();
      if (!trimmed || !activeToken || verifyingRef.current) return;

      verifyingRef.current = true;
      setVerifying(true);
      setVerifyError('');

      try {
        const result = canScanAsOrganizer
          ? await verifyMyOrganizerTicketQrApi(
              activeToken,
              trimmed,
              scanMode,
              selectedTripFilterId || undefined
            )
          : await verifyTicketQrApi(activeToken, trimmed, scanMode);
        setLatestResult(result);
        setRecentScans((prev) => [result, ...prev].slice(0, 8));
        if (result.redeemed) {
          onTicketRedeemed?.();
        }
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          try {
            navigator.vibrate(result.outcome === 'approved' ? [60] : [80, 50, 80]);
          } catch {
            // Ignore vibration restriction
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Verification failed.';
        setVerifyError(msg);
        if (msg.toLowerCase().includes('not authorized') || msg.toLowerCase().includes('paused')) {
          if (!isOwner && !canScanAsOrganizer) onClearPairedDevice();
        }
      } finally {
        verifyingRef.current = false;
        setVerifying(false);
      }
    },
    [
      activeToken,
      scanMode,
      isOwner,
      canScanAsOrganizer,
      selectedTripFilterId,
      onClearPairedDevice,
      onTicketRedeemed,
    ]
  );

  // Try pairing from a scanned pairing QR payload
  const tryPairFromQrPayload = useCallback(
    async (raw: string) => {
      try {
        const url = new URL(raw.trim());
        const code = url.searchParams.get('scanner')?.trim();
        const key = url.searchParams.get('key')?.trim();
        if (!code || !key) {
          setPairingError('This QR code is not a mobile scanner pairing link.');
          return;
        }
        setDeviceCodeInput(code);
        setPairingKeyInput(key);
        setPairingBusy(true);
        setPairingError('');
        const res = await pairScannerDeviceApi({ deviceCode: code, pairingKey: key });
        onPairedDevice(res.token, res.device);
        stopCamera();
      } catch (err) {
        setPairingError(
          err instanceof Error ? err.message : 'Invalid mobile scanner pairing QR code.'
        );
      } finally {
        setPairingBusy(false);
      }
    },
    [onPairedDevice, stopCamera]
  );

  const startCamera = useCallback(
    async (mode: 'environment' | 'user' = facingMode) => {
      if (!canUseCamera) {
        setCameraError(
          'Camera QR scanning is restricted to authorized owners, trip organisers, and paired scanner devices.'
        );
        return;
      }
      setCameraError('');
      setCameraConsentPromptOpen(false);
      stopCamera();

      if (typeof window !== 'undefined' && !window.isSecureContext) {
        setCameraError(
          'Live camera requires HTTPS on mobile devices. Open the HTTPS app link or use "Scan Photo" below.'
        );
        return;
      }

      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          'Live camera is not supported in this mobile browser view. Tap "Scan Photo" below to take a photo with your phone camera or enter the Ticket Code.'
        );
        return;
      }

      setCameraStarting(true);
      try {
        let stream: MediaStream | null = null;
        const attempts: MediaStreamConstraints[] = [
          {
            video: {
              facingMode: { ideal: mode },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          },
          {
            video: { facingMode: mode },
            audio: false,
          },
          {
            video: true,
            audio: false,
          },
        ];

        let lastErr: unknown = null;
        for (const constraints of attempts) {
          try {
            stream = await navigator.mediaDevices.getUserMedia(constraints);
            break;
          } catch (attemptErr) {
            lastErr = attemptErr;
            const errName =
              attemptErr && typeof attemptErr === 'object' && 'name' in attemptErr
                ? String((attemptErr as { name?: unknown }).name)
                : '';
            if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
              throw attemptErr;
            }
          }
        }

        if (!stream) {
          throw lastErr ?? new Error('Unable to access mobile camera.');
        }

        streamRef.current = stream;
        setCameraActive(true);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.setAttribute('playsinline', 'true');
          videoRef.current.setAttribute('webkit-playsinline', 'true');
          videoRef.current.muted = true;
          await videoRef.current.play().catch(() => {});
        }
      } catch (err) {
        const errName =
          err && typeof err === 'object' && 'name' in err ? String((err as { name?: unknown }).name) : '';
        if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
          setCameraError(
            'Camera permission was blocked. Allow camera access in your browser site settings (or open this link directly in Safari/Chrome outside an embedded preview), or tap "Scan Photo" below.'
          );
        } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
          setCameraError(
            'No camera found on this device. You can still use "Scan Photo" or type the Ticket Code.'
          );
        } else if (errName === 'NotReadableError' || errName === 'TrackStartError') {
          setCameraError(
            'Your mobile camera is currently busy in another app. Close other camera apps and tap Start Mobile Camera again.'
          );
        } else {
          setCameraError(
            'Could not open live camera in this browser view. Tap "Scan Photo" below to use your phone camera directly, or enter the Ticket Code.'
          );
        }
      } finally {
        setCameraStarting(false);
      }
    },
    [canUseCamera, facingMode, stopCamera]
  );

  const handleRequestOpenCamera = useCallback(
    async (mode: 'environment' | 'user' = facingMode) => {
      if (!canUseCamera) return;
      if (cameraConsentConfirmed) {
        void startCamera(mode);
        return;
      }

      try {
        if (navigator.permissions?.query) {
          const status = await navigator.permissions.query({
            name: 'camera' as PermissionName,
          });
          if (status.state === 'granted') {
            setCameraConsentConfirmed(true);
            void startCamera(mode);
            return;
          }
        }
      } catch {
        // Ignore Permissions API incompatibility; show explicit in-app confirmation prompt
      }

      setCameraConsentPromptOpen(true);
    },
    [canUseCamera, cameraConsentConfirmed, facingMode, startCamera]
  );

  // Continuous QR frame detection while camera is running
  useEffect(() => {
    if (!isOpen || !cameraActive) return;

    const timer = window.setInterval(() => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState < 2 || verifyingRef.current) return;

      const width = video.videoWidth;
      const height = video.videoHeight;
      if (!width || !height) return;

      const scale = Math.min(1, 720 / Math.max(width, height));
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const decoded = decodeQrFromCanvas(canvas);
      if (!decoded) return;

      const now = Date.now();
      if (
        lastScannedPayloadRef.current &&
        lastScannedPayloadRef.current.payload === decoded &&
        now - lastScannedPayloadRef.current.at < 2600
      ) {
        return;
      }
      lastScannedPayloadRef.current = { payload: decoded, at: now };

      if (!activeToken) {
        void tryPairFromQrPayload(decoded);
      } else {
        void handleVerifyPayload(decoded);
      }
    }, 180);

    return () => window.clearInterval(timer);
  }, [isOpen, cameraActive, activeToken, handleVerifyPayload, tryPairFromQrPayload]);

  const handlePhotoUpload = async (file?: File) => {
    if (!file) return;
    setVerifyError('');
    setPairingError('');

    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        const canvas = canvasRef.current || document.createElement('canvas');
        const decoded = decodeQrFromImageMultiPass(img, canvas);
        if (!decoded) {
          const errText =
            `No QR code detected in that picture. Pick a sharper screenshot or saved ticket image, or type the code after ${activePrefix}- below.`;
          if (!activeToken) setPairingError(errText);
          else setVerifyError(errText);
          return;
        }

        if (!activeToken) {
          void tryPairFromQrPayload(decoded);
        } else {
          void handleVerifyPayload(decoded);
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleManualPairSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (pairingBusy) return;
    const code = deviceCodeInput.trim().toUpperCase();
    const key = pairingKeyInput.trim().toUpperCase();
    if (!code || !key) {
      setPairingError('Please enter both your Device ID (e.g. DEV-XXXX) and Pairing Key.');
      return;
    }

    setPairingBusy(true);
    setPairingError('');
    try {
      const res = await pairScannerDeviceApi({ deviceCode: code, pairingKey: key });
      onPairedDevice(res.token, res.device);
    } catch (err) {
      setPairingError(
        err instanceof Error ? err.message : 'Device authorization failed. Check your keys.'
      );
    } finally {
      setPairingBusy(false);
    }
  };

  const isFullCodeOrLink = (raw: string) => {
    const trimmed = raw.trim();
    return (
      trimmed.startsWith('http://') ||
      trimmed.startsWith('https://') ||
      trimmed.startsWith('SIK1.') ||
      /^[A-Z]{2,4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/i.test(trimmed)
    );
  };

  const handleManualInputChange = (val: string) => {
    const trimmed = val.trim();
    if (isFullCodeOrLink(trimmed)) {
      setManualInput(trimmed);
      return;
    }
    setManualInput(formatTicketSuffixInput(val, activePrefix));
  };

  const handleManualVerifySubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = manualInput.trim();
    if (!trimmed) return;
    const payload = isFullCodeOrLink(trimmed)
      ? trimmed.startsWith('http') || trimmed.startsWith('SIK1.')
        ? trimmed
        : trimmed.toUpperCase()
      : `${activePrefix}-${formatTicketSuffixInput(trimmed, activePrefix)}`;
    await handleVerifyPayload(payload);
  };

  if (!isOpen) return null;

  const topBarBg =
    canScanAsOrganizer && organizerProfile?.dashboardDesign?.headerBgColor
      ? organizerProfile.dashboardDesign.headerBgColor
      : '#2B302A';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="mobile-qr-scanner-title"
      className="fixed inset-0 z-50 flex items-center justify-center sm:p-4 bg-[#141A13]/75 backdrop-blur-xs overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-xl min-h-screen sm:min-h-0 sm:max-h-[94vh] flex flex-col bg-white sm:border sm:border-[#DCE3D9] sm:rounded-2xl shadow-2xl overflow-hidden my-auto">
        {/* Top Bar */}
        <div
          className="shrink-0 px-5 py-4 text-white flex items-center justify-between gap-3"
          style={{ backgroundColor: topBarBg }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <ScanLine className="w-5 h-5 text-[#B8CCB2] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2 id="mobile-qr-scanner-title" className="font-display text-base font-bold truncate">
                {canScanAsOrganizer && organizerProfile
                  ? `${organizerProfile.businessName} Ticket QR Scanner`
                  : 'SIK Safaris Ticket QR Scanner'}
              </h2>
              <p className="text-[11px] text-[#E2ECE0] truncate">
                {activeToken
                  ? canScanAsOrganizer
                    ? `Authorized Organiser Scanner · Scans only ${organizerProfile?.businessName} passes`
                    : `Authorized: ${activeDeviceLabel}`
                  : 'Pair an owner-approved mobile device to scan tickets'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="Close QR scanner"
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-white/85 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <canvas ref={canvasRef} className="hidden" aria-hidden="true" />

        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-5">
          {!activeToken ? (
            /* Mobile Device Pairing Screen */
            <div className="space-y-4">
              <div className="rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] p-4 space-y-2">
                <div className="flex items-center gap-2 text-sm font-bold text-[#181D17]">
                  <Smartphone className="w-4 h-4 text-[#2E502B]" aria-hidden="true" />
                  <span>Device Authorization Required</span>
                </div>
                <p className="text-xs leading-relaxed text-[#4C5849]">
                  External phones authorize by scanning the owner&apos;s pairing QR code directly with their phone camera (or entering the Device ID &amp; Pairing Key below). Co-owners open this scanner inside their Co-Owner account.
                </p>
              </div>

              {pairingError && (
                <div className="p-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-xs font-medium text-[#991B1B]">
                  {pairingError}
                </div>
              )}

              {/* Pairing Upload Option (No Camera Prompt Before Device Authorization) */}
              <div className="rounded-xl border border-[#DCE3D9] bg-white p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-semibold text-[#181D17] block">
                      Use Phone Camera or Upload Pairing QR
                    </span>
                    <span className="text-[11px] text-[#5A6657] block mt-0.5">
                      Camera access activates only after this device is permitted by the owner.
                    </span>
                  </div>
                  <label className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] hover:bg-[#EDF1EB] text-xs font-semibold text-[#181D17] cursor-pointer">
                    <ImageUp className="w-3.5 h-3.5 text-[#2E502B]" aria-hidden="true" />
                    <span>From Pictures</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        void handlePhotoUpload(file);
                      }}
                    />
                  </label>
                </div>
              </div>

              {/* Manual Pairing Key Form */}
              <form onSubmit={handleManualPairSubmit} className="space-y-3 border-t border-[#EDF1EB] pt-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="pair-device-code"
                      className="block text-xs font-semibold text-[#2B302A] mb-1"
                    >
                      Device ID
                    </label>
                    <input
                      id="pair-device-code"
                      type="text"
                      value={deviceCodeInput}
                      onChange={(e) => setDeviceCodeInput(e.target.value.toUpperCase())}
                      placeholder="DEV-XXXX"
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] font-mono text-sm text-[#181D17] focus:bg-white uppercase"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="pair-device-key"
                      className="block text-xs font-semibold text-[#2B302A] mb-1"
                    >
                      Pairing Key
                    </label>
                    <input
                      id="pair-device-key"
                      type="text"
                      value={pairingKeyInput}
                      onChange={(e) => setPairingKeyInput(e.target.value.toUpperCase())}
                      placeholder="XXXX-XXXX-XXXX"
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] font-mono text-sm text-[#181D17] focus:bg-white uppercase"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={pairingBusy}
                  className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 rounded-xl bg-[#2B302A] hover:bg-[#1E221D] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  <KeyRound className="w-4 h-4" aria-hidden="true" />
                  <span>{pairingBusy ? 'Authorizing Device...' : 'Connect Mobile Scanner'}</span>
                </button>
              </form>
            </div>
          ) : (
            /* Authorized Live QR Scanner Workspace */
            <>
              {/* Device Authorization Bar + Check-In Mode Switch */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EDF1EB]">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14532D]">
                  <ShieldCheck className="w-4 h-4 text-[#16A34A]" aria-hidden="true" />
                  <span>{activeDeviceLabel}</span>
                </div>

                <div className="flex items-center gap-2">
                  <div
                    role="group"
                    aria-label="Scan mode"
                    className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EDF1EB]"
                  >
                    <button
                      type="button"
                      onClick={() => setScanMode('redeem')}
                      className={`px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        scanMode === 'redeem'
                          ? 'bg-white text-[#181D17] shadow-xs'
                          : 'text-[#525E4F] hover:text-[#181D17]'
                      }`}
                    >
                      Check In
                    </button>
                    <button
                      type="button"
                      onClick={() => setScanMode('check')}
                      className={`px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        scanMode === 'check'
                          ? 'bg-white text-[#181D17] shadow-xs'
                          : 'text-[#525E4F] hover:text-[#181D17]'
                      }`}
                    >
                      Status Only
                    </button>
                  </div>

                  {!isOwner && !canScanAsOrganizer && (
                    <button
                      type="button"
                      onClick={() => {
                        stopCamera();
                        onClearPairedDevice();
                      }}
                      className="min-h-[34px] px-2.5 rounded-lg border border-[#DCE3D9] text-[11px] font-semibold text-[#5A6657] hover:text-[#991B1B] hover:border-[#FECACA] cursor-pointer"
                    >
                      Unpair
                    </button>
                  )}
                </div>
              </div>

              {canScanAsOrganizer && organizerTripChoices.length > 0 && (
                <div className="rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <label
                    htmlFor="org-scanner-trip-filter"
                    className="text-[11px] font-semibold text-[#2B302A] shrink-0"
                  >
                    Restrict Check-In to Trip:
                  </label>
                  <select
                    id="org-scanner-trip-filter"
                    value={selectedTripFilterId}
                    onChange={(e) => setSelectedTripFilterId(e.target.value)}
                    className="flex-1 sm:max-w-[280px] min-h-[36px] px-2.5 rounded-lg border border-[#DCE3D9] bg-white text-xs font-medium text-[#181D17]"
                  >
                    <option value="">All My Trips &amp; Events (Auto-Match)</option>
                    {organizerTripChoices.map((choice) => (
                      <option key={choice.id} value={choice.id}>
                        {choice.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Latest Verification Result Banner */}
              {latestResult && (() => {
                const ticket = latestResult.ticket;
                const curr: CurrencyCode = ticket?.paymentCurrency ?? 'UGX';
                const computedBalance = ticket
                  ? typeof ticket.balanceAmount === 'number'
                    ? Math.max(0, ticket.balanceAmount)
                    : typeof ticket.totalAmount === 'number' && typeof ticket.amountPaid === 'number'
                    ? Math.max(0, ticket.totalAmount - ticket.amountPaid)
                    : 0
                  : 0;
                const isPartial = latestResult.outcome === 'partial_payment';
                const isApproved = latestResult.outcome === 'approved';
                const isUsed = latestResult.outcome === 'already_used';

                return (
                  <div
                    role="status"
                    className={`rounded-2xl border p-4 space-y-3 ${
                      isApproved
                        ? 'bg-[#EDF6EB] border-[#86EFAC] text-[#14532D]'
                        : isPartial || isUsed
                        ? 'bg-[#FEF3C7] border-[#FCD34D] text-[#78350F]'
                        : 'bg-[#FEF2F2] border-[#FCA5A5] text-[#7F1D1D]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        {isApproved ? (
                          <CheckCircle2 className="w-6 h-6 text-[#16A34A] shrink-0 mt-0.5" aria-hidden="true" />
                        ) : isPartial || isUsed ? (
                          <AlertTriangle className="w-6 h-6 text-[#D97706] shrink-0 mt-0.5" aria-hidden="true" />
                        ) : (
                          <XCircle className="w-6 h-6 text-[#DC2626] shrink-0 mt-0.5" aria-hidden="true" />
                        )}
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-display text-base font-bold">
                              {isApproved
                                ? 'Approved Ticket · Paid Full'
                                : isPartial
                                ? 'Booked · Partially Paid'
                                : isUsed
                                ? 'Already Used Ticket'
                                : 'Invalid Ticket'}
                            </p>
                          </div>
                          <p className="text-xs font-medium mt-0.5">{latestResult.message}</p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setLatestResult(null)}
                        className="px-2.5 py-1.5 rounded-lg bg-white/75 hover:bg-white text-xs font-semibold cursor-pointer shrink-0"
                      >
                        Clear
                      </button>
                    </div>

                    {isPartial && ticket && (
                      <div className="rounded-xl border border-[#F59E0B]/40 bg-white/85 p-3 space-y-2.5">
                        <div className="grid grid-cols-3 gap-2 text-xs">
                          <div>
                            <span className="block text-[10px] font-semibold uppercase opacity-75">
                              Amount Paid
                            </span>
                            <span className="font-mono text-sm font-bold text-[#14532D] tabular-nums">
                              {formatTicketMoney(ticket.amountPaid ?? 0, curr)}
                            </span>
                          </div>
                          {typeof ticket.totalAmount === 'number' && (
                            <div>
                              <span className="block text-[10px] font-semibold uppercase opacity-75">
                                Total Ticket
                              </span>
                              <span className="font-mono text-sm font-bold text-[#181D17] tabular-nums">
                                {formatTicketMoney(ticket.totalAmount, curr)}
                              </span>
                            </div>
                          )}
                          <div>
                            <span className="block text-[10px] font-bold uppercase text-[#B45309]">
                              Balance Due
                            </span>
                            <span className="font-mono text-base font-extrabold text-[#B45309] tabular-nums">
                              {formatTicketMoney(computedBalance, curr)}
                            </span>
                          </div>
                        </div>

                        {((isOwner && ownerToken) ||
                          (canScanAsOrganizer && onUpdateOrganizerTicketStatus)) && (
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F59E0B]/25">
                            <span className="text-[11px] font-medium text-[#78350F]">
                              Collect remaining balance before approving entry.
                            </span>
                            <button
                              type="button"
                              disabled={settlingBalance}
                              onClick={async () => {
                                if (settlingBalance) return;
                                setSettlingBalance(true);
                                try {
                                  const settledTotal =
                                    typeof ticket.totalAmount === 'number'
                                      ? ticket.totalAmount
                                      : (ticket.amountPaid ?? 0) + computedBalance;
                                  if (isOwner && ownerToken) {
                                    await updateTicketStatusApi(ownerToken, ticket.id, {
                                      status: 'approved',
                                      paymentStatus: 'Paid',
                                      paymentCurrency: curr,
                                      totalAmount: settledTotal,
                                      amountPaid: settledTotal,
                                      balanceAmount: 0,
                                    });
                                  } else if (canScanAsOrganizer && onUpdateOrganizerTicketStatus) {
                                    await onUpdateOrganizerTicketStatus(
                                      ticket.id,
                                      'approved',
                                      'Paid'
                                    );
                                  }
                                  onTicketRedeemed?.();
                                  await handleVerifyPayload(ticket.ticketCode);
                                } catch (err) {
                                  setVerifyError(
                                    err instanceof Error
                                      ? err.message
                                      : 'Could not mark ticket paid in full.'
                                  );
                                } finally {
                                  setSettlingBalance(false);
                                }
                              }}
                              className="min-h-[36px] px-3 rounded-lg bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                            >
                              {settlingBalance ? 'Updating...' : 'Mark Paid Full & Approve'}
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {isApproved &&
                      ticket &&
                      (typeof ticket.amountPaid === 'number' || typeof ticket.totalAmount === 'number') && (
                        <div className="rounded-xl border border-[#86EFAC] bg-white/80 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#14532D]">
                          <span className="font-semibold">Payment Status: Paid Full</span>
                          <span className="font-mono font-bold tabular-nums">
                            {formatTicketMoney(ticket.amountPaid ?? ticket.totalAmount ?? 0, curr)}
                          </span>
                        </div>
                      )}

                    {ticket && (
                      <div className="pt-2.5 border-t border-black/10 grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <span className="opacity-75 block">
                            {ticket.secondaryHolderName
                              ? 'Ticket Holders'
                              : 'Guest / Holder'}
                          </span>
                          <span className="font-bold">
                            {ticket.holderName}
                            {ticket.secondaryHolderName
                              ? ` & ${ticket.secondaryHolderName}`
                              : ''}
                          </span>
                        </div>
                        <div>
                          <span className="opacity-75 block">Ticket Code &amp; Type</span>
                          <span className="font-mono font-bold tabular-nums">
                            {ticket.ticketCode}
                          </span>{' '}
                          <span className="inline-block ml-1 px-1.5 py-0.5 rounded bg-white/80 border border-black/10 text-[10px] font-bold uppercase tracking-wider">
                            {ticket.ticketTier ?? 'Regular'}
                          </span>
                        </div>
                        <div className="col-span-2">
                          <span className="opacity-75 block">Trip / Adventure</span>
                          <span className="font-bold">
                            {ticket.packageTitle} · {ticket.departureDate} (
                            {ticket.guestsCount}{' '}
                            {ticket.guestsCount === 1 ? 'guest' : 'guests'})
                          </span>
                        </div>
                        {ticket.guestsList &&
                          ticket.guestsList.length > 0 && (
                            <div className="col-span-2 space-y-1">
                              <span className="opacity-75 block">Guests &amp; Payment Status</span>
                              <div className="flex flex-wrap gap-1.5">
                                {ticket.guestsList.map((guest, idx) => (
                                  <span
                                    key={`${guest.name}-${idx}`}
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-semibold ${
                                      guest.paymentStatus === 'Paid'
                                        ? 'bg-white/85 border-[#86EFAC] text-[#14532D]'
                                        : 'bg-[#FEF3C7] border-[#FCD34D] text-[#78350F]'
                                    }`}
                                  >
                                    <span>{guest.name}</span>
                                    <span className="text-[10px] uppercase font-bold">
                                      · {guest.paymentStatus}
                                    </span>
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        {ticket.usedAt && (
                          <div className="col-span-2">
                            <span className="opacity-75 block">Checked In At</span>
                            <span className="font-semibold tabular-nums">
                              {formatScanTime(ticket.usedAt)}
                              {ticket.usedByDeviceName
                                ? ` · ${ticket.usedByDeviceName}`
                                : ''}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}

              {verifyError && (
                <div className="p-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-xs font-medium text-[#991B1B]">
                  {verifyError}
                </div>
              )}

              {/* Camera Viewfinder */}
              <div className="rounded-2xl border border-[#DCE3D9] bg-[#F8FAF7] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {canUseCamera && (
                    <button
                      type="button"
                      disabled={cameraStarting}
                      onClick={() =>
                        cameraActive
                          ? stopCamera()
                          : void handleRequestOpenCamera(facingMode)
                      }
                      className={`flex-1 min-w-[150px] min-h-[46px] inline-flex items-center justify-center gap-2 px-4 rounded-xl text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
                        cameraActive
                          ? 'bg-[#B91C1C] hover:bg-[#991B1B] text-white'
                          : 'bg-[#2E502B] hover:bg-[#1F3A1D] text-white'
                      }`}
                    >
                      {cameraActive ? (
                        <>
                          <CameraOff className="w-4 h-4" aria-hidden="true" />
                          <span>Stop Camera</span>
                        </>
                      ) : (
                        <>
                          <Camera className="w-4 h-4" aria-hidden="true" />
                          <span>{cameraStarting ? 'Starting Camera...' : 'Start Mobile Camera'}</span>
                        </>
                      )}
                    </button>
                  )}

                  {canUseCamera && cameraActive && (
                    <button
                      type="button"
                      onClick={() => {
                        const next = facingMode === 'environment' ? 'user' : 'environment';
                        setFacingMode(next);
                        void startCamera(next);
                      }}
                      className="min-h-[46px] inline-flex items-center justify-center gap-1.5 px-3.5 rounded-xl border border-[#DCE3D9] bg-white hover:bg-[#EDF1EB] text-xs font-semibold text-[#181D17] cursor-pointer"
                    >
                      <RefreshCw className="w-4 h-4 text-[#2E502B]" aria-hidden="true" />
                      <span>Flip</span>
                    </button>
                  )}

                  <label className="min-h-[46px] inline-flex items-center justify-center gap-1.5 px-3.5 rounded-xl border border-[#C7D8C2] bg-[#EDF6EB] hover:bg-[#DCEFD7] text-xs font-semibold text-[#14532D] cursor-pointer">
                    <ImageUp className="w-4 h-4 text-[#2E502B]" aria-hidden="true" />
                    <span>Scan from Pictures</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        void handlePhotoUpload(file);
                      }}
                    />
                  </label>
                </div>

                {canUseCamera && cameraConsentPromptOpen && !cameraActive && (
                  <div
                    role="alertdialog"
                    aria-labelledby="camera-permission-prompt-title"
                    className="rounded-xl border border-[#C7D8C2] bg-white p-3.5 space-y-2.5 shadow-xs"
                  >
                    <div className="flex items-start gap-2.5">
                      <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#EDF6EB] text-[#2E502B] shrink-0">
                        <Camera className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p
                          id="camera-permission-prompt-title"
                          className="text-xs font-bold text-[#181D17]"
                        >
                          Allow camera access
                        </p>
                        <p className="text-[11px] leading-relaxed text-[#5A6657] mt-0.5">
                          Camera access is requested only when scanning QR ticket passes on owner, co-owner, and permitted scanner devices.
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setCameraConsentPromptOpen(false)}
                        className="min-h-[38px] px-3.5 rounded-lg border border-[#DCE3D9] bg-[#F8FAF7] hover:bg-[#EDF1EB] text-xs font-semibold text-[#4C5849] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCameraConsentConfirmed(true);
                          void startCamera(facingMode);
                        }}
                        className="min-h-[38px] px-4 rounded-lg bg-[#2E502B] hover:bg-[#1F3A1D] text-white text-xs font-semibold cursor-pointer"
                      >
                        Allow camera access
                      </button>
                    </div>
                  </div>
                )}

                <p className="text-[11px] text-[#5A6657]">
                  Choose <span className="font-semibold text-[#181D17]">Scan from Pictures</span> to pick a saved ticket PNG or screenshot from your phone photos.
                </p>

                {cameraError && (
                  <p className="text-xs text-[#92400E] bg-[#FEF3C7] border border-[#FDE68A] rounded-xl p-2.5">
                    {cameraError}
                  </p>
                )}

                {cameraActive && (
                  <div className="relative rounded-xl overflow-hidden bg-black aspect-[4/3]">
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      autoPlay
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center p-4">
                      <div className="relative w-52 h-52 rounded-2xl border-2 border-white/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]">
                        <span className="absolute -top-1 -left-1 w-5 h-5 border-t-4 border-l-4 border-[#86EFAC] rounded-tl-lg" />
                        <span className="absolute -top-1 -right-1 w-5 h-5 border-t-4 border-r-4 border-[#86EFAC] rounded-tr-lg" />
                        <span className="absolute -bottom-1 -left-1 w-5 h-5 border-b-4 border-l-4 border-[#86EFAC] rounded-bl-lg" />
                        <span className="absolute -bottom-1 -right-1 w-5 h-5 border-b-4 border-r-4 border-[#86EFAC] rounded-br-lg" />
                      </div>
                      <span className="mt-3 px-3 py-1 rounded-full bg-black/70 text-[11px] font-medium text-white">
                        Align the ticket QR inside the brackets
                      </span>
                    </div>
                    {verifying && (
                      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-full bg-black/75 text-white text-xs font-semibold">
                        Verifying ticket...
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Quick Start Guide — Graphical QR Alignment Instructions */}
              <section
                aria-labelledby="scanner-quick-start-heading"
                className="rounded-2xl border border-[#DCE3D9] bg-[#F8FAF7] overflow-hidden"
              >
                <button
                  type="button"
                  aria-expanded={showQuickGuide}
                  onClick={() => setShowQuickGuide((prev) => !prev)}
                  className="w-full min-h-[46px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#EDF1EB]/70 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-[#EDF6EB] border border-[#C7D8C2] text-[#2E502B] shrink-0">
                      <BookOpen className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <h3
                        id="scanner-quick-start-heading"
                        className="font-display text-xs sm:text-sm font-bold text-[#181D17]"
                      >
                        Quick Start Guide
                      </h3>
                      <p className="text-[11px] text-[#5A6657] truncate">
                        How to align your digital ticket pass for fast QR scanning
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#2E502B] shrink-0">
                    <span>{showQuickGuide ? 'Hide' : 'Show'}</span>
                    <ChevronDown
                      className={`w-4 h-4 transition-transform duration-200 ${
                        showQuickGuide ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </span>
                </button>

                {showQuickGuide && (
                  <div className="px-4 pb-4 pt-1 border-t border-[#EDF1EB]">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-2.5">
                      {/* Step 1: Align QR inside target brackets */}
                      <div className="rounded-xl border border-[#DCE3D9] bg-white p-3 space-y-2.5">
                        <div className="rounded-lg bg-[#EDF6EB] border border-[#DCE8D8] p-2 flex items-center justify-center h-28">
                          <svg
                            viewBox="0 0 180 100"
                            className="w-full h-full max-w-[168px]"
                            role="img"
                            aria-label="Diagram showing QR code centered inside scanner corner brackets"
                          >
                            {/* Digital Pass Card */}
                            <rect
                              x="22"
                              y="10"
                              width="136"
                              height="80"
                              rx="8"
                              fill="#FFFFFF"
                              stroke="#C7D8C2"
                              strokeWidth="1.5"
                            />
                            <rect x="22" y="10" width="136" height="17" rx="8" fill="#2B302A" />
                            <rect x="22" y="20" width="136" height="7" fill="#2B302A" />
                            <rect x="30" y="16" width="44" height="4" rx="2" fill="#B8CCB2" />
                            <rect x="30" y="36" width="46" height="5" rx="2" fill="#181D17" />
                            <rect x="30" y="45" width="34" height="3.5" rx="1.5" fill="#738070" />
                            <rect x="30" y="53" width="38" height="3.5" rx="1.5" fill="#9AA696" />
                            <rect
                              x="30"
                              y="66"
                              width="40"
                              height="12"
                              rx="4"
                              fill="#EDF6EB"
                              stroke="#C7D8C2"
                              strokeWidth="1"
                            />
                            <text
                              x="50"
                              y="74.5"
                              textAnchor="middle"
                              fontSize="6.5"
                              fontFamily="monospace"
                              fontWeight="700"
                              fill="#2E502B"
                            >
                              {activePrefix}-PASS
                            </text>

                            {/* Viewfinder Brackets Around QR */}
                            <path
                              d="M97 38 V32 H103 M141 32 H147 V38 M97 76 V82 H103 M141 82 H147 V76"
                              fill="none"
                              stroke="#2E502B"
                              strokeWidth="2.4"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />

                            {/* Centered QR Code Square */}
                            <rect
                              x="104"
                              y="39"
                              width="36"
                              height="36"
                              rx="3"
                              fill="#FFFFFF"
                              stroke="#DCE3D9"
                              strokeWidth="1"
                            />
                            {/* QR Finder Modules */}
                            <rect x="108" y="43" width="9" height="9" fill="#181D17" />
                            <rect x="110" y="45" width="5" height="5" fill="#FFFFFF" />
                            <rect x="111.5" y="46.5" width="2" height="2" fill="#181D17" />

                            <rect x="127" y="43" width="9" height="9" fill="#181D17" />
                            <rect x="129" y="45" width="5" height="5" fill="#FFFFFF" />
                            <rect x="130.5" y="46.5" width="2" height="2" fill="#181D17" />

                            <rect x="108" y="62" width="9" height="9" fill="#181D17" />
                            <rect x="110" y="64" width="5" height="5" fill="#FFFFFF" />
                            <rect x="111.5" y="65.5" width="2" height="2" fill="#181D17" />

                            {/* QR Data Dots */}
                            <rect x="120" y="44" width="4" height="4" fill="#181D17" />
                            <rect x="120" y="51" width="5" height="4" fill="#181D17" />
                            <rect x="109" y="55" width="5" height="4" fill="#181D17" />
                            <rect x="127" y="55" width="4" height="5" fill="#181D17" />
                            <rect x="133" y="59" width="3" height="5" fill="#181D17" />
                            <rect x="121" y="60" width="4" height="4" fill="#181D17" />
                            <rect x="126" y="65" width="5" height="5" fill="#181D17" />
                            <rect x="120" y="67" width="4" height="4" fill="#181D17" />
                            <rect x="133" y="67" width="3" height="4" fill="#181D17" />
                          </svg>
                        </div>
                        <div>
                          <p className="text-xs font-bold text-[#181D17]">
                            1. Frame the Full QR
                          </p>
                          <p className="mt-0.5 text-[11px] leading-relaxed text-[#5A6657]">
                            Center all 4 corners of the QR square inside the camera target brackets.
                          </p>
                        </div>
                      </div>

                      {/* Step 2: Distance & Brightness */}
                      <div className="rounded-xl border border-[#DCE3D9] bg-white p-3 space-y-2.5">
                        <div className="rounded-lg bg-[#EDF6EB] border border-[#DCE8D8] p-2 flex items-center justify-center h-28">
                          <svg
                            viewBox="0 0 180 100"
                            className="w-full h-full max-w-[168px]"
                            role="img"
                            aria-label="Diagram showing 15 to 25 centimeters scanning distance and bright phone screen"
                          >
                            {/* Scanner Phone (Left) */}
                            <rect
                              x="18"
                              y="18"
                              width="34"
                              height="64"
                              rx="6"
                              fill="#2B302A"
                            />
                            <rect x="22" y="24" width="26" height="48" rx="3" fill="#EDF6EB" />
                            <circle cx="35" cy="76.5" r="2" fill="#8FA889" />

                            {/* Camera Field Rays */}
                            <path
                              d="M52 38 L120 26 M52 58 L120 72"
                              stroke="#2E502B"
                              strokeWidth="1.4"
                              strokeDasharray="3 3"
                            />

                            {/* Distance Gauge */}
                            <line
                              x1="58"
                              y1="49"
                              x2="114"
                              y2="49"
                              stroke="#2E502B"
                              strokeWidth="1.8"
                            />
                            <path
                              d="M62 45.5 L57 49 L62 52.5 M110 45.5 L115 49 L110 52.5"
                              fill="none"
                              stroke="#2E502B"
                              strokeWidth="1.8"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                            <rect x="68" y="34" width="36" height="12" rx="4" fill="#FFFFFF" stroke="#C7D8C2" />
                            <text
                              x="86"
                              y="42.5"
                              textAnchor="middle"
                              fontSize="7"
                              fontFamily="monospace"
                              fontWeight="700"
                              fill="#14532D"
                            >
                              15–25cm
                            </text>

                            {/* Guest Phone Displaying Bright Pass (Right) */}
                            <rect
                              x="120"
                              y="16"
                              width="38"
                              height="68"
                              rx="6"
                              fill="#181D17"
                            />
                            <rect x="123" y="21" width="32" height="58" rx="3" fill="#FFFFFF" />
                            {/* Mini QR on Guest Phone */}
                            <rect x="129" y="34" width="20" height="20" fill="#FFFFFF" stroke="#DCE3D9" />
                            <rect x="131.5" y="36.5" width="5" height="5" fill="#181D17" />
                            <rect x="141.5" y="36.5" width="5" height="5" fill="#181D17" />
                            <rect x="131.5" y="46.5" width="5" height="5" fill="#181D17" />
                            <rect x="139" y="44" width="6" height="6" fill="#2E502B" />

                            {/* Screen Brightness Sun Icon */}
                            <circle cx="159" cy="17" r="6" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.2" />
                            <circle cx="159" cy="17" r="2.6" fill="#D97706" />
                          </svg>
                        </div>
                        <div>
                          <p className="text-xs font-bold text-[#181D17]">
                            2. Hold 15–25 cm &amp; Brighten
                          </p>
                          <p className="mt-0.5 text-[11px] leading-relaxed text-[#5A6657]">
                            Increase screen brightness, tilt slightly away from sun glare, and hold steady.
                          </p>
                        </div>
                      </div>

                      {/* Step 3: Pictures & SIK- Code Fallback */}
                      <div className="rounded-xl border border-[#DCE3D9] bg-white p-3 space-y-2.5">
                        <div className="rounded-lg bg-[#EDF6EB] border border-[#DCE8D8] p-2 flex items-center justify-center h-28">
                          <svg
                            viewBox="0 0 180 100"
                            className="w-full h-full max-w-[168px]"
                            role="img"
                            aria-label="Diagram showing Scan from Pictures upload and SIK prefix code fallback"
                          >
                            {/* Saved Gallery Image Card */}
                            <rect
                              x="18"
                              y="14"
                              width="64"
                              height="46"
                              rx="7"
                              fill="#FFFFFF"
                              stroke="#C7D8C2"
                              strokeWidth="1.5"
                            />
                            <rect x="24" y="20" width="52" height="24" rx="4" fill="#DCEFD7" />
                            <circle cx="34" cy="29" r="3.5" fill="#2E502B" />
                            <path
                              d="M27 42 L39 33 L49 40 L57 34 L73 42 Z"
                              fill="#4A6B47"
                            />
                            <rect x="25" y="49" width="32" height="4" rx="2" fill="#2E502B" />

                            {/* Mini QR Overlay */}
                            <rect
                              x="66"
                              y="28"
                              width="22"
                              height="22"
                              rx="4"
                              fill="#FFFFFF"
                              stroke="#2E502B"
                              strokeWidth="1.4"
                            />
                            <rect x="70" y="32" width="5" height="5" fill="#181D17" />
                            <rect x="79" y="32" width="5" height="5" fill="#181D17" />
                            <rect x="70" y="41" width="5" height="5" fill="#181D17" />
                            <rect x="78" y="40" width="5" height="5" fill="#2E502B" />

                            {/* SIK- Code Input Pill */}
                            <rect
                              x="24"
                              y="68"
                              width="132"
                              height="20"
                              rx="6"
                              fill="#FFFFFF"
                              stroke="#2E502B"
                              strokeWidth="1.4"
                            />
                            <text
                              x="90"
                              y="81"
                              textAnchor="middle"
                              fontSize="9.5"
                              fontFamily="monospace"
                              fontWeight="700"
                              fill="#181D17"
                            >
                              {activePrefix}-4K9P-7M2X
                            </text>

                            {/* Check Badge */}
                            <circle cx="136" cy="36" r="14" fill="#2E502B" />
                            <path
                              d="M129.5 36.2 L134 40.5 L143 31.5"
                              fill="none"
                              stroke="#FFFFFF"
                              strokeWidth="2.4"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </div>
                        <div>
                          <p className="text-xs font-bold text-[#181D17]">
                            3. Picture or {activePrefix}- Fallback
                          </p>
                          <p className="mt-0.5 text-[11px] leading-relaxed text-[#5A6657]">
                            Tap Scan from Pictures for saved PNG passes, or enter the 8 digits after {activePrefix}-.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </section>

              {/* Manual Ticket Code Fallback */}
              <form onSubmit={handleManualVerifySubmit} className="space-y-2">
                <label
                  htmlFor="manual-ticket-input"
                  className="block text-xs font-semibold text-[#2B302A]"
                >
                  Confirm Ticket Code (type characters after {activePrefix}- or paste full code)
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="flex-1 flex items-center rounded-xl border border-[#DCE3D9] bg-[#F8FAF7] focus-within:bg-white focus-within:border-[#2E502B] overflow-hidden">
                    {!isFullCodeOrLink(manualInput) && (
                      <span
                        aria-hidden="true"
                        className="pl-3.5 pr-1 font-mono text-sm font-bold text-[#2E502B] select-none shrink-0"
                      >
                        {activePrefix}-
                      </span>
                    )}
                    <input
                      id="manual-ticket-input"
                      type="text"
                      value={manualInput}
                      onChange={(e) => handleManualInputChange(e.target.value)}
                      placeholder="XXXX-XXXX"
                      autoCapitalize="characters"
                      autoCorrect="off"
                      spellCheck={false}
                      className={`flex-1 min-h-[46px] pr-3.5 bg-transparent font-mono text-sm font-bold tracking-wider text-[#181D17] focus:outline-none uppercase ${
                        isFullCodeOrLink(manualInput) ? 'pl-3.5' : 'pl-0.5'
                      }`}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={verifying || !manualInput.trim()}
                    className="min-h-[46px] px-5 rounded-xl bg-[#2B302A] hover:bg-[#1E221D] text-white text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    {verifying ? 'Checking...' : scanMode === 'redeem' ? 'Verify & Check In' : 'Check Ticket'}
                  </button>
                </div>
              </form>

              {/* Recent Scan Log */}
              {recentScans.length > 0 && (
                <div className="space-y-2 border-t border-[#EDF1EB] pt-4">
                  <p className="text-xs font-semibold text-[#4C5849]">
                    Recent Scans on This Device ({recentScans.length})
                  </p>
                  <div className="divide-y divide-[#EDF1EB] border border-[#DCE3D9] rounded-xl bg-[#F8FAF7]">
                    {recentScans.map((scan, idx) => (
                      <div
                        key={`${scan.checkedAt}-${idx}`}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-[#181D17] truncate">
                            {scan.ticket
                              ? `${scan.ticket.holderName}${
                                  scan.ticket.secondaryHolderName
                                    ? ` & ${scan.ticket.secondaryHolderName}`
                                    : ''
                                }`
                              : 'Unrecognized QR'}
                          </p>
                          <p className="text-[11px] text-[#5A6657] font-mono tabular-nums truncate">
                            {scan.ticket ? scan.ticket.ticketCode : 'No ticket record'} ·{' '}
                            {formatScanTime(scan.checkedAt)}
                          </p>
                        </div>
                        <span
                          className={`font-semibold whitespace-nowrap shrink-0 tabular-nums ${
                            scan.outcome === 'approved'
                              ? 'text-[#166534]'
                              : scan.outcome === 'partial_payment' || scan.outcome === 'already_used'
                              ? 'text-[#92400E]'
                              : 'text-[#991B1B]'
                          }`}
                        >
                          {scan.outcome === 'approved'
                            ? 'Paid Full · Approved'
                            : scan.outcome === 'partial_payment'
                            ? `Bal: ${formatTicketMoney(
                                scan.ticket?.balanceAmount ??
                                  Math.max(0, (scan.ticket?.totalAmount ?? 0) - (scan.ticket?.amountPaid ?? 0)),
                                scan.ticket?.paymentCurrency ?? 'UGX'
                              )}`
                            : scan.outcome === 'already_used'
                            ? 'Already Used'
                            : 'Invalid'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
