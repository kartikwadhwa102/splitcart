import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import { Camera, CircleAlert, CircleCheck, Info, Upload, UtensilsCrossed, X } from 'lucide-react';
import { formatINR } from '../lib/billing.js';
import { fallbackPhotoUrl, photoUrl } from '../data/restaurants.js';

/* ---------- Toasts ---------- */
const ToastCtx = createContext(() => {});
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const push = useCallback((msg, tone = 'info') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t.slice(-2), { id, msg, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === 'warn' || tone === 'error' ? 5500 : 3000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast--${t.tone}`}>
            {t.tone === 'success' ? <CircleCheck size={18} aria-hidden="true" /> : t.tone === 'info' ? <Info size={18} aria-hidden="true" /> : <CircleAlert size={18} aria-hidden="true" />}
            <span>{t.msg}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

/* ---------- Small bits ---------- */
export const Money = ({ paise, className }) => <span className={`money ${className || ''}`}>{formatINR(paise)}</span>;

const AVATAR_HUES = [24, 200, 280, 140, 340, 45, 170, 0];
export function Avatar({ name, index = 0, size = 36, creator }) {
  const initials = name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const h = AVATAR_HUES[index % AVATAR_HUES.length];
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.38, background: `hsl(${h} 70% 92%)`, color: `hsl(${h} 60% 28%)` }} aria-hidden="true">
      {initials}
      {creator && <span className="avatar__crown" title="Room creator">★</span>}
    </span>
  );
}

/**
 * Real food photo with a shimmer while loading. Tries the direct image first, then the photo's
 * Unsplash download link, then a neutral placeholder (e.g. offline or inside a sandboxed preview).
 */
export function FoodImage({ src, alt, className = '', w = 480, eager = false }) {
  const sources = src ? [photoUrl(src, w), fallbackPhotoUrl(src)].filter(Boolean) : [];
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState(sources.length ? 'loading' : 'error');
  useEffect(() => { setAttempt(0); setState(src ? 'loading' : 'error'); }, [src]);
  const onError = () => {
    if (attempt + 1 < sources.length) setAttempt(attempt + 1);
    else setState('error');
  };
  return (
    <span className={`foodimg foodimg--${state} ${className}`}>
      {state !== 'error' && (
        <img key={attempt} src={sources[attempt]} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async"
          referrerPolicy="no-referrer" onLoad={() => setState('ok')} onError={onError} />
      )}
      {state === 'error' && (
        <span className="foodimg__fallback" role="img" aria-label={alt}>
          <UtensilsCrossed size={22} aria-hidden="true" />
        </span>
      )}
    </span>
  );
}

export function VegMark({ veg }) {
  return <span className={`vegmark ${veg ? 'vegmark--veg' : 'vegmark--nonveg'}`} title={veg ? 'Vegetarian' : 'Non-vegetarian'} aria-label={veg ? 'Vegetarian' : 'Non-vegetarian'} />;
}

export function StatusBadge({ status }) {
  const label = { pending: 'Pending', processing: 'Processing…', paid: 'Paid', failed: 'Failed' }[status] || status;
  return <span className={`badge badge--${status}`}>{label}</span>;
}

export function Notice({ tone = 'info', children }) {
  const Icon = tone === 'error' || tone === 'warn' ? CircleAlert : Info;
  return (
    <div className={`notice notice--${tone}`} role={tone === 'error' ? 'alert' : undefined}>
      <Icon size={18} className="notice__icon" aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}

/* ---------- Real, scannable QR code ---------- */
export function RoomQR({ value, size = 200, label }) {
  const [src, setSrc] = useState(null);
  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(value, { errorCorrectionLevel: 'M', margin: 2, width: size * 2, color: { dark: '#1c1f2e', light: '#ffffff' } })
      .then((url) => alive && setSrc(url))
      .catch(() => alive && setSrc(null));
    return () => { alive = false; };
  }, [value, size]);
  return src
    ? <img className="qr" src={src} width={size} height={size} alt={label || 'QR code for the join link'} data-qr-value={value} />
    : <span className="qr qr--loading" style={{ width: size, height: size }} aria-hidden="true" />;
}

/* ---------- QR scanner: live camera + photo upload, decoded with jsQR ---------- */
function decodeFromImageData(imageData) {
  const res = jsQR(imageData.data, imageData.width, imageData.height, { inversionAttempts: 'attemptBoth' });
  return res?.data || null;
}

export function QRScanner({ onResult, onClose }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(0);
  const [camState, setCamState] = useState('idle'); // idle | starting | live | error
  const [error, setError] = useState(null);

  const stop = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);
  useEffect(() => stop, [stop]);

  const startCamera = async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamState('error');
      setError('This browser can’t open the camera here. Camera access needs https (or localhost). You can upload a photo of the QR instead.');
      return;
    }
    setCamState('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      streamRef.current = stream;
      const video = videoRef.current;
      video.srcObject = stream;
      await video.play();
      setCamState('live');
      const tick = () => {
        if (!streamRef.current) return;
        if (video.readyState >= 2 && video.videoWidth) {
          const c = canvasRef.current;
          const scale = Math.min(1, 640 / video.videoWidth);
          c.width = Math.round(video.videoWidth * scale);
          c.height = Math.round(video.videoHeight * scale);
          const ctx = c.getContext('2d', { willReadFrequently: true });
          ctx.drawImage(video, 0, 0, c.width, c.height);
          const data = decodeFromImageData(ctx.getImageData(0, 0, c.width, c.height));
          if (data) { stop(); onResult(data); return; }
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch (e) {
      setCamState('error');
      setError(e?.name === 'NotAllowedError' ? 'Camera permission was denied. Allow camera access, or upload a photo of the QR instead.' : 'Couldn’t start the camera. You can upload a photo of the QR instead.');
    }
  };

  const onFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    const img = new Image();
    img.onload = () => {
      const c = canvasRef.current;
      const scale = Math.min(1, 1200 / Math.max(img.width, img.height));
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const data = decodeFromImageData(ctx.getImageData(0, 0, c.width, c.height));
      URL.revokeObjectURL(img.src);
      if (data) { stop(); onResult(data); } else setError('No QR code found in that image. Try a sharper, closer photo.');
    };
    img.onerror = () => setError('That file couldn’t be read as an image.');
    img.src = URL.createObjectURL(file);
  };

  return (
    <div className="scanner" role="group" aria-label="Scan a room QR code">
      <div className="scanner__head">
        <strong>Scan room QR</strong>
        <button type="button" className="iconbtn" onClick={() => { stop(); onClose(); }} aria-label="Close scanner"><X size={18} /></button>
      </div>
      <div className={`scanner__view scanner__view--${camState}`}>
        <video ref={videoRef} playsInline muted aria-label="Camera preview" />
        {camState !== 'live' && (
          <div className="scanner__idle">
            <Camera size={28} aria-hidden="true" />
            <span>{camState === 'starting' ? 'Starting camera…' : 'Point your camera at the QR on the host’s screen'}</span>
          </div>
        )}
        {camState === 'live' && <span className="scanner__frame" aria-hidden="true" />}
      </div>
      <canvas ref={canvasRef} hidden />
      {error && <p className="field__error small">{error}</p>}
      <div className="scanner__actions">
        {camState !== 'live' && <button type="button" className="btn btn--primary" onClick={startCamera} disabled={camState === 'starting'}><Camera size={18} aria-hidden="true" /> Use camera</button>}
        <label className="btn btn--ghost">
          <Upload size={18} aria-hidden="true" /> Upload QR photo
          <input type="file" accept="image/*" onChange={onFile} className="sr-only" data-testid="qr-upload" />
        </label>
      </div>
    </div>
  );
}
