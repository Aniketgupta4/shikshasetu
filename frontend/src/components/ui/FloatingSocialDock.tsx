import React, { useState } from 'react';
import { ChevronUp, ChevronDown, Instagram, Facebook, Youtube, Linkedin, MessageCircle } from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import { useLanguage } from '../../i18n/LanguageContext';

interface SocialItem {
  key: string;
  label: string;
  url: string;
  color: string;
  icon: React.ReactNode;
}

export const FloatingSocialDock: React.FC = () => {
  const { data } = useCms();
  const { lang } = useLanguage();
  // Start collapsed on narrow mobile screens so content is never obscured; expanded on tablet/desktop
  const [collapsed, setCollapsed] = useState(() => (typeof window !== 'undefined' ? window.innerWidth < 768 : false));

  const links = data?.footer?.socialLinks || {};
  const enabled = data?.footer?.socialEnabled || {};
  const whatsappRaw = links.whatsapp || (data?.contact?.whatsapp ? `https://wa.me/${String(data.contact.whatsapp).replace(/[^0-9]/g, '')}` : '');

  const items: SocialItem[] = [
    { key: 'whatsapp', label: 'WhatsApp', url: whatsappRaw, color: 'text-emerald-600 hover:bg-emerald-600 hover:text-white', icon: <MessageCircle className="w-4 h-4" /> },
    { key: 'instagram', label: 'Instagram', url: links.instagram || '', color: 'text-pink-600 hover:bg-pink-600 hover:text-white', icon: <Instagram className="w-4 h-4" /> },
    { key: 'facebook', label: 'Facebook', url: links.facebook || '', color: 'text-blue-600 hover:bg-blue-600 hover:text-white', icon: <Facebook className="w-4 h-4" /> },
    { key: 'youtube', label: 'YouTube', url: links.youtube || '', color: 'text-red-600 hover:bg-red-600 hover:text-white', icon: <Youtube className="w-4 h-4" /> },
    { key: 'linkedin', label: 'LinkedIn', url: links.linkedin || '', color: 'text-sky-700 hover:bg-sky-700 hover:text-white', icon: <Linkedin className="w-4 h-4" /> },
  ].filter((item) => item.url && enabled[item.key] !== false);

  if (!items.length) return null;

  return (
    <aside
      aria-label="Social media links"
      className="fixed left-3 bottom-6 z-40"
    >
      <div className="bg-white/95 backdrop-blur-md border border-slate-200/90 shadow-[0_10px_28px_rgba(11,31,58,0.14)] rounded-full p-1.5 flex flex-col items-center gap-1.5 transition-all">
        {!collapsed &&
          items.map((item) => (
            <a
              key={item.key}
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              title={item.label}
              aria-label={`Open ${item.label}`}
              className={`group relative w-8.5 h-8.5 rounded-full bg-white border border-slate-100 shadow-xs flex items-center justify-center transition-all duration-150 ${item.color}`}
            >
              {item.icon}
              <span className="pointer-events-none absolute left-11 px-2.5 py-1 rounded-md bg-navy-900 text-white text-[11px] font-semibold whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity shadow-md hidden sm:block">
                {item.label}
              </span>
            </a>
          ))}
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          title={collapsed ? (lang === 'hi' ? 'सोशल लिंक दिखाएँ' : 'Show social links') : (lang === 'hi' ? 'सोशल लिंक छुपाएँ' : 'Hide social links')}
          aria-label={collapsed ? (lang === 'hi' ? 'सोशल मीडिया पैनल खोलें' : 'Expand social media dock') : (lang === 'hi' ? 'सोशल मीडिया पैनल बंद करें' : 'Collapse social media dock')}
          aria-expanded={!collapsed}
          className="w-8.5 h-8.5 rounded-full bg-orange-50 hover:bg-orange-600 text-orange-600 hover:text-white flex items-center justify-center transition cursor-pointer"
        >
          {collapsed ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>
    </aside>
  );
};
