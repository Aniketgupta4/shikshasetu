import React, { useEffect, useState } from 'react';
import { useCms, resolveMediaUrl } from '../../context/CmsContext';

export const SplashPreloader: React.FC = () => {
  const { data } = useCms();
  const [phase, setPhase] = useState<'visible' | 'fading' | 'done'>('visible');

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setPhase('done');
      return;
    }

    const fadeTimer = window.setTimeout(() => setPhase('fading'), 950);
    const doneTimer = window.setTimeout(() => setPhase('done'), 1350);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, []);

  if (phase === 'done') return null;

  const logoSrc = resolveMediaUrl(data?.homepage?.logoUrl) || '/images/school-logo.png';

  return (
    <div
      aria-label="Loading ShikshaSetu"
      role="status"
      className={`fixed inset-0 z-[9999] bg-white flex flex-col items-center justify-center gap-7 transition-opacity duration-400 ${
        phase === 'fading' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="w-32 h-32 sm:w-36 sm:h-36 rounded-full bg-white shadow-[0_18px_50px_rgba(11,31,58,0.12)] border border-slate-100 p-3 flex items-center justify-center ss-logo-pop">
        <img
          src={logoSrc}
          alt="ShikshaSetu School Logo"
          className="w-full h-full object-contain rounded-full"
        />
      </div>

      <div className="w-52 sm:w-64 h-1.5 rounded-full bg-slate-100 overflow-hidden shadow-inner">
        <div
          className="h-full rounded-full ss-splash-progress"
          style={{
            background: 'linear-gradient(90deg, #EA580C 0%, #0B1F3A 55%, #16A34A 100%)',
          }}
        />
      </div>
    </div>
  );
};
