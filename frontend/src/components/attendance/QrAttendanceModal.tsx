import React, { useEffect, useRef, useState, useCallback } from 'react';
import jsQR from 'jsqr';
import { Camera, CheckCircle2, AlertCircle, Keyboard, StopCircle } from 'lucide-react';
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
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = ok ? 880 : 300;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    setTimeout(() => {
      osc.stop();
      ctx.close().catch(() => {});
    }, 120);
  } catch {
    // ignore audio restrictions
  }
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
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const cooldownRef = useRef<Record<string, number>>({});
  const busyRef = useRef(false);

  const [camActive, setCamActive] = useState(false);
  const [camError, setCamError] = useState('');
  const [manualInput, setManualInput] = useState('');
  const [statusMode, setStatusMode] = useState<'Present' | 'Absent' | 'Leave'>('Present');
  const [logs, setLogs] = useState<{ text: string; ok: boolean; time: string }[]>([]);

  const stopCamera = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCamActive(false);
  }, []);

  const submitQr = useCallback(
    async (value: string) => {
      const clean = value.trim();
      if (!clean || busyRef.current) return;
      const now = Date.now();
      if (cooldownRef.current[clean] && now - cooldownRef.current[clean] < 4000) return;
      cooldownRef.current[clean] = now;
      busyRef.current = true;

      try {
        const { data } = await api.post('/attendance/qr-mark', {
          qrValue: clean,
          date,
          subjectId: subjectId || null,
          status: statusMode,
        });
        playBeep(true);
        setLogs((prev) => [
          { text: data.message, ok: !data.data?.alreadyMarked, time: new Date().toLocaleTimeString('en-IN') },
          ...prev.slice(0, 14),
        ]);
        if (!data.data?.alreadyMarked && onMarked) onMarked();
      } catch (err) {
        playBeep(false);
        setLogs((prev) => [
          { text: getApiError(err), ok: false, time: new Date().toLocaleTimeString('en-IN') },
          ...prev.slice(0, 14),
        ]);
      } finally {
        busyRef.current = false;
      }
    },
    [date, subjectId, statusMode, onMarked]
  );

  const scanLoop = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
        if (code?.data) {
          submitQr(code.data);
        }
      }
    }
    rafRef.current = requestAnimationFrame(scanLoop);
  }, [submitQr]);

  const startCamera = useCallback(async () => {
    setCamError('');
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCamError('Camera not available in this browser/device. Use manual Student ID input below.');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCamActive(true);
      rafRef.current = requestAnimationFrame(scanLoop);
    } catch {
      setCamError('Camera permission denied or no camera found. Please allow camera access or enter Student ID manually.');
    }
  }, [scanLoop]);

  useEffect(() => {
    if (open) {
      startCamera();
    } else {
      stopCamera();
    }
    return () => stopCamera();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    cooldownRef.current[manualInput.trim()] = 0;
    await submitQr(manualInput);
    setManualInput('');
  };

  return (
    <Modal open={open} onClose={onClose} title={`QR ID Card Attendance Scanner (${date})`} maxWidthClass="max-w-lg">
      <div className="space-y-4">
        {/* Mode selector */}
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-bold text-slate-600">Mark As:</span>
          <div className="flex gap-1.5">
            {(['Present', 'Absent', 'Leave'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusMode(st)}
                className={`px-3 py-1 rounded-full font-bold border cursor-pointer ${statusMode === st ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white border-slate-300 text-slate-600'}`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {/* Camera Viewport */}
        <div className="relative rounded-2xl overflow-hidden bg-slate-900 aspect-[4/3] flex items-center justify-center">
          <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
          <canvas ref={canvasRef} className="hidden" />
          {camActive && (
            <div className="absolute inset-8 border-2 border-orange-400 rounded-2xl pointer-events-none shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
          )}
          {!camActive && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center text-white">
              <Camera className="w-8 h-8 text-orange-400" />
              <p className="text-xs text-slate-200 max-w-xs">{camError || 'Starting camera...'}</p>
              <Button size="sm" onClick={startCamera}>Retry Camera</Button>
            </div>
          )}
          {camActive && (
            <button
              type="button"
              onClick={stopCamera}
              className="absolute bottom-3 right-3 px-3 py-1.5 rounded-full bg-black/65 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <StopCircle className="w-3.5 h-3.5" /> Stop
            </button>
          )}
        </div>

        {/* Manual fallback */}
        <form onSubmit={handleManual} className="flex gap-2">
          <div className="relative flex-1">
            <Keyboard className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              className={`${inputCls} pl-9 font-mono text-xs`}
              placeholder="Or type Student ID (e.g. SS-STU-2026-0001)"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
            />
          </div>
          <Button type="submit" size="sm">Mark</Button>
        </form>

        {/* Live Scan Feed */}
        <div className="max-h-44 overflow-y-auto space-y-1.5 border-t border-slate-100 pt-3">
          {logs.length === 0 ? (
            <p className="text-[11px] text-slate-500 text-center">Point mobile camera at a Student ID Card QR code to mark attendance in 1 second.</p>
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
