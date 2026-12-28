import React, { useEffect, useState } from 'react';
import { useCms, resolveMediaUrl } from '../../context/CmsContext';
import { useLanguage } from '../../i18n/LanguageContext';

export const SplashPreloader: React.FC = () => {
  const { data, loading } = useCms();
  const { lang } = useLanguage();
  const hi = lang === 'hi';

  const [minElapsed, setMinElapsed] = useState(false);
  const [maxReached, setMaxReached] = useState(false);
  const [slowLoad, setSlowLoad] = useState(false);
  const [phase, setPhase] = useState<'visible' | 'fading' | 'done'>('visible');

  // Lock body scroll while splash is visible so mobile never sees stray scrollbars
  useEffect(() => {
    if (phase === 'done') return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [phase]);

  // Minimum smooth display (~750ms), slow hint (~2.5s), and safe max cap (12s)
  useEffect(() => {
    const minTimer = window.setTimeout(() => setMinElapsed(true), 750);
    const slowTimer = window.setTimeout(() => setSlowLoad(true), 2500);
    const maxTimer = window.setTimeout(() => setMaxReached(true), 12000);
    return () => {
      window.clearTimeout(minTimer);
      window.clearTimeout(slowTimer);
      window.clearTimeout(maxTimer);
    };
  }, []);

  const readyToHide = (minElapsed && !loading) || maxReached;

  useEffect(() => {
    if (!readyToHide || phase !== 'visible') return;
    // Allow progress bar to snap cleanly to 100%, then fade out smoothly
    const fadeTimer = window.setTimeout(() => setPhase('fading'), 220);
    const doneTimer = window.setTimeout(() => setPhase('done'), 620);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [readyToHide, phase]);

  if (phase === 'done') return null;

  const logoSrc = resolveMediaUrl(data?.homepage?.logoUrl) || '/images/school-logo.png';
  const rawName = hi ? (data?.school?.nameHi || 'शिक्षासेतु मॉडल वरिष्ठ माध्यमिक विद्यालय') : (data?.school?.name || 'ShikshaSetu Model Senior Secondary School');
  const words = rawName.trim().split(/\s+/);
  const line1 = words.length > 2 ? words.slice(0, 1).join(' ') : rawName;
  const line2 = words.length > 2 ? words.slice(1).join(' ') : (hi ? 'वरिष्ठ माध्यमिक विद्यालय' : 'Model Senior Secondary School');

  return (
    <div
      aria-label="Loading ShikshaSetu"
      role="status"
      className={`fixed inset-0 z-[9999] bg-white flex flex-col items-center justify-center px-6 text-center transition-opacity duration-400 ${
        phase === 'fading' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Logo */}
      <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-white shadow-[0_18px_50px_rgba(11,31,58,0.12)] border border-slate-100 p-2.5 flex items-center justify-center ss-logo-pop">
        <img
          src={logoSrc}
          alt={rawName}
          className="w-full h-full object-contain rounded-full"
        />
      </div>

      {/* School Name below Logo */}
      <div className="mt-5 space-y-1 max-w-sm ss-logo-pop">
        <p className="text-xl sm:text-2xl font-extrabold tracking-tight text-navy-900 uppercase leading-tight">
          {line1}
        </p>
        <p className="text-[11px] sm:text-xs font-bold tracking-[0.14em] text-orange-600 uppercase leading-snug">
          {line2}
        </p>
      </div>

      {/* Progress Bar — holds near 85% until CMS data actually loads, then completes to 100% */}
      <div className="mt-6 w-56 sm:w-64 h-1.5 rounded-full bg-slate-100 overflow-hidden shadow-inner">
        <div
          className={`h-full rounded-full transition-all duration-300 ease-out ${
            readyToHide ? 'w-full' : 'ss-splash-loading'
          }`}
          style={{
            background: 'linear-gradient(90deg, #EA580C 0%, #0B1F3A 55%, #16A34A 100%)',
          }}
        />
      </div>

      {/* Reassuring micro-caption only if network / cold start takes > 2.5s */}
      {slowLoad && !readyToHide && (
        <p className="mt-3 text-[11px] font-medium text-slate-400 animate-pulse">
          {hi ? 'विद्यालय पोर्टल लोड हो रहा है, कृपया प्रतीक्षा करें...' : 'Loading school portal, please wait...'}
        </p>
      )}
    </div>
  );
};
