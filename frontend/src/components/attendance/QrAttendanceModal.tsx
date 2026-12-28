import React, { useEffect, useRef, useState, useCallback } from 'react';
import jsQR from 'jsqr';
import {
  Camera,
  CheckCircle2,
  AlertCircle,
  Keyboard,
  StopCircle,
  SwitchCamera,
  ImageUp,
} from 'lucide-react';
import { api, getApiError } from '../../services/api';
import { Modal, Button, inputCls } from '../ui';

interface QrAttendanceModalProps {
  open: boolean;
  onClose: () => void;
  date: string;
  subjectId?: string;
  onMarked?: () => void;
}

function playBeep(ok = true) {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = ok ? 920 : 280;
    gain.gain.value = 0.09;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    setTimeout(() => {
      osc.stop();
      ctx.close().catch(() => {});
    }, 130);
  } catch {
    // ignore audio block
  }
}

function decodeImageBitmapToQr(canvas: HTMLCanvasElement, sourceWidth: number, sourceHeight: number): string | null {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx || !sourceWidth || !sourceHeight) return null;
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const code = jsQR(imgData.data, imgData.width, imgData.height, {
    inversionAttempts: 'attemptBoth',
  });
  return code?.data || null;
}

export const QrAttendanceModal: React.FC<QrAttendanceModalProps> = ({
  open,
  onClose,
  date,
  subjectId,
  onMarked,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const cooldownRef = useRef<Record<string, number>>({});
  const busyRef = useRef(false);
  const detectorRef = useRef<any>(null);

  // Keep latest props/state in refs so camera scan loop never suffers stale closures
  const statusRef = useRef<'Present' | 'Absent' | 'Leave'>('Present');
  const dateRef = useRef(date);
  const subjectRef = useRef(subjectId);
  const onMarkedRef = useRef(onMarked);

  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [camActive, setCamActive] = useState(false);
  const [camStarting, setCamStarting] = useState(false);
  const [camError, setCamError] = useState('');
  const [manualInput, setManualInput] = useState('');
  const [statusMode, setStatusMode] = useState<'Present' | 'Absent' | 'Leave'>('Present');
  const [markedCount, setMarkedCount] = useState(0);
  const [flash, setFlash] = useState<'ok' | 'warn' | null>(null);
  const [logs, setLogs] = useState<{ text: string; ok: boolean; time: string }[]>([]);

  useEffect(() => { statusRef.current = statusMode; }, [statusMode]);
  useEffect(() => { dateRef.current = date; }, [date]);
  useEffect(() => { subjectRef.current = subjectId; }, [subjectId]);
  useEffect(() => { onMarkedRef.current = onMarked; }, [onMarked]);

  const stopCamera = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCamActive(false);
    setCamStarting(false);
  }, []);

  const submitQr = useCallback(async (value: string, bypassCooldown = false) => {
    const clean = value.trim();
    if (!clean || busyRef.current) return;

    const now = Date.now();
    if (!bypassCooldown && cooldownRef.current[clean] && now - cooldownRef.current[clean] < 4000) {
      return;
    }
    cooldownRef.current[clean] = now;
    busyRef.current = true;

    try {
      const { data } = await api.post('/attendance/qr-mark', {
        qrValue: clean,
        date: dateRef.current,
        subjectId: subjectRef.current || null,
        status: statusRef.current,
      });
      const already = Boolean(data.data?.alreadyMarked);
      playBeep(!already);
      setFlash(already ? 'warn' : 'ok');
      setTimeout(() => setFlash(null), 500);
      if (!already) setMarkedCount((c) => c + 1);
      setLogs((prev) => [
        { text: data.message, ok: !already, time: new Date().toLocaleTimeString('en-IN') },
        ...prev.slice(0, 19),
      ]);
      if (!already && onMarkedRef.current) onMarkedRef.current();
    } catch (err) {
      playBeep(false);
      setFlash('warn');
      setTimeout(() => setFlash(null), 500);
      setLogs((prev) => [
        { text: getApiError(err), ok: false, time: new Date().toLocaleTimeString('en-IN') },
        ...prev.slice(0, 19),
      ]);
    } finally {
      busyRef.current = false;
    }
  }, []);

  const scanFrame = useCallback(async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2 || !video.videoWidth || busyRef.current) return;

    // 1) Try native hardware BarcodeDetector first (ultra fast on Chrome/Android)
    if (detectorRef.current) {
      try {
        const codes = await detectorRef.current.detect(video);
        if (codes && codes.length > 0 && codes[0].rawValue) {
          submitQr(codes[0].rawValue);
          return;
        }
      } catch {
        detectorRef.current = null;
      }
    }

    // 2) Fallback to jsQR on a downscaled max-640px frame (fast & reliable everywhere!)
    const maxDim = 640;
    const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
    const w = Math.max(1, Math.round(video.videoWidth * scale));
    const h = Math.max(1, Math.round(video.videoHeight * scale));
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, w, h);
    const decoded = decodeImageBitmapToQr(canvas, w, h);
    if (decoded) {
      submitQr(decoded);
    }
  }, [submitQr]);

  const startCamera = useCallback(async (preferredFacing: 'environment' | 'user' = facing) => {
    stopCamera();
    setCamError('');
    setCamStarting(true);

    if (!window.isSecureContext && window.location.hostname !== 'localhost') {
      setCamStarting(false);
      setCamError('Camera requires HTTPS. Open the live https:// site, or use "Upload QR Photo" / Manual ID below.');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamStarting(false);
      setCamError('Camera API not supported on this browser. Use "Upload QR Photo" or enter Student ID below.');
      return;
    }

    try {
      // Init native BarcodeDetector if browser supports it
      if ('BarcodeDetector' in window && !detectorRef.current) {
        try {
          detectorRef.current = new (window as any).BarcodeDetector({ formats: ['qr_code'] });
        } catch {
          detectorRef.current = null;
        }
      }

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: preferredFacing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
      } catch {
        // Fallback for webcams that reject facingMode/resolution constraints
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }

      streamRef.current = stream;

      // Wait briefly for <dialog> / <video> to attach in DOM if just mounted
      let tries = 0;
      while (!videoRef.current && tries < 10) {
        await new Promise((r) => setTimeout(r, 40));
        tries += 1;
      }

      const video = videoRef.current;
      if (!video) {
        stream.getTracks().forEach((t) => t.stop());
        setCamStarting(false);
        return;
      }

      video.srcObject = stream;
      video.muted = true;
      video.playsInline = true;
      await new Promise<void>((resolve) => {
        if (video.readyState >= 1) return resolve();
        video.onloadedmetadata = () => resolve();
        setTimeout(() => resolve(), 1500);
      });
      await video.play().catch(() => {});

      setCamActive(true);
      setCamStarting(false);
      // Scan every 160ms (~6 FPS) so mobile CPU stays cool & decoding is crisp
      timerRef.current = window.setInterval(() => {
        scanFrame();
      }, 160);
    } catch (err: any) {
      setCamStarting(false);
      const name = err?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setCamError('Camera permission blocked. Click the lock/camera icon in your browser address bar to Allow camera, OR use "Upload QR Photo" / Student ID below.');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setCamError('No camera detected on this device. Use "Upload QR Photo" or type Student ID below.');
      } else {
        setCamError(`Could not start camera (${name || 'Error'}). Use "Upload QR Photo" or type Student ID below.`);
      }
    }
  }, [facing, scanFrame, stopCamera]);

  useEffect(() => {
    if (open) {
      // Delay slightly so <Modal>'s native <dialog>.showModal() completes first
      const t = window.setTimeout(() => startCamera(facing), 120);
      return () => {
        window.clearTimeout(t);
        stopCamera();
      };
    }
    stopCamera();
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const switchCamera = () => {
    const next = facing === 'environment' ? 'user' : 'environment';
    setFacing(next);
    startCamera(next);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const maxDim = 1000;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const decoded = decodeImageBitmapToQr(canvas, canvas.width, canvas.height);
        if (decoded) {
          submitQr(decoded, true);
        } else {
          playBeep(false);
          setLogs((prev) => [
            { text: 'No QR code detected in that photo. Make sure the QR square is sharp & well-lit.', ok: false, time: new Date().toLocaleTimeString('en-IN') },
            ...prev.slice(0, 19),
          ]);
        }
      }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setLogs((prev) => [
        { text: 'Could not read image file.', ok: false, time: new Date().toLocaleTimeString('en-IN') },
        ...prev.slice(0, 19),
      ]);
    };
    img.src = url;
  };

  const handleManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    await submitQr(manualInput, true);
    setManualInput('');
  };

  return (
    <Modal open={open} onClose={onClose} title={`QR ID Card Attendance Scanner (${date})`} maxWidthClass="max-w-lg">
      <div className="space-y-4">
        {/* Mode + Counter */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-slate-600">Mark:</span>
            {(['Present', 'Absent', 'Leave'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusMode(st)}
                className={`px-2.5 py-1 rounded-full font-bold border cursor-pointer ${
                  statusMode === st ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white border-slate-300 text-slate-600'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
          <span className="px-2.5 py-1 rounded-full bg-orange-50 border border-orange-200 text-orange-700 font-bold">
            Marked: {markedCount}
          </span>
        </div>

        {/* Camera Viewport */}
        <div
          className={`relative rounded-2xl overflow-hidden bg-slate-900 aspect-[4/3] flex items-center justify-center transition-all ${
            flash === 'ok' ? 'ring-4 ring-emerald-500' : flash === 'warn' ? 'ring-4 ring-amber-400' : ''
          }`}
        >
          <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
          <canvas ref={canvasRef} className="hidden" />

          {camActive && (
            <>
              <div className="absolute inset-8 sm:inset-10 border-2 border-orange-400 rounded-2xl pointer-events-none shadow-[0_0_0_9999px_rgba(0,0,0,0.38)]" />
              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={switchCamera}
                  className="px-3 py-1.5 rounded-full bg-black/65 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <SwitchCamera className="w-3.5 h-3.5" /> Switch Cam
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="px-3 py-1.5 rounded-full bg-black/65 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <StopCircle className="w-3.5 h-3.5" /> Stop
                </button>
              </div>
            </>
          )}

          {!camActive && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-5 text-center text-white bg-slate-900/95">
              <Camera className="w-9 h-9 text-orange-400" />
              <p className="text-xs text-slate-200 max-w-xs leading-relaxed">
                {camStarting ? 'Starting camera...' : camError || 'Tap below to start camera scanner.'}
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <Button size="sm" onClick={() => startCamera(facing)}>Start Camera</Button>
                <Button size="sm" variant="outline" className="bg-white" onClick={() => fileInputRef.current?.click()}>
                  <ImageUp className="w-3.5 h-3.5" /> Upload QR Photo
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Hidden file input for photo upload / mobile camera snap fallback */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handlePhotoUpload}
        />

        {/* Quick Actions: Upload Photo + Manual Input */}
        <form onSubmit={handleManual} className="flex flex-wrap sm:flex-nowrap gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Keyboard className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              className={`${inputCls} pl-9 font-mono text-xs`}
              placeholder="Student ID (SS-STU-...) or Admission No"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
            />
          </div>
          <Button type="submit" size="sm">Mark</Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            title="Scan QR from image / photo"
            onClick={() => fileInputRef.current?.click()}
          >
            <ImageUp className="w-4 h-4" />
          </Button>
        </form>

        {/* Live Scan Feed */}
        <div className="max-h-44 overflow-y-auto space-y-1.5 border-t border-slate-100 pt-3">
          {logs.length === 0 ? (
            <p className="text-[11px] text-slate-500 text-center leading-relaxed">
              Hold a printed <strong>ShikshaSetu Student ID Card QR</strong> inside the orange frame — or upload a photo / enter Student ID (<code>SS-STU-...</code>).
            </p>
          ) : (
            logs.map((l, idx) => (
              <div
                key={idx}
                className={`p-2 rounded-lg text-xs flex items-center justify-between gap-2 ${
                  l.ok ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'
                }`}
              >
                <span className="flex items-center gap-1.5 font-semibold">
                  {l.ok ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> : <AlertCircle className="w-3.5 h-3.5 shrink-0" />}
                  {l.text}
                </span>
                <span className="text-[10px] opacity-75 shrink-0">{l.time}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </Modal>
  );
};
