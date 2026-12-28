import React, { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  GraduationCap,
  Menu,
  X,
  Globe,
  LogIn,
  Phone,
  Mail,
  MapPin,
  LayoutDashboard,
  ArrowRight,
  Facebook,
  Instagram,
  Youtube,
  Linkedin,
  MessageCircle,
  Bell,
  Megaphone,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { useAuth, getRoleHome } from '../../context/AuthContext';
import { useCms, resolveMediaUrl } from '../../context/CmsContext';
import { FloatingSocialDock } from '../ui/FloatingSocialDock';
import { pickLang } from '../../utils/i18nHelpers';
import { PublicNotificationProvider, usePublicNotifications } from '../ui/PublicNotificationCenter';

const AboveFoldAnnouncementStrip: React.FC = () => {
  const notif = usePublicNotifications();
  const { lang, tr } = useLanguage();
  if (!notif || !notif.items.length) return null;
  const top = notif.items[0];
  return (
    <div className="bg-orange-50 border-b border-orange-200/80 px-4 py-2">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 dock-safe">
        <button
          type="button"
          onClick={() => notif.openDetail(top)}
          className="flex items-center gap-2.5 min-w-0 text-left group cursor-pointer"
        >
          <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-600 text-white text-[10px] font-bold uppercase tracking-wider">
            <Megaphone className="w-3 h-3" /> {tr(`popupCategories.${top.category}`, top.category)}
          </span>
          <span className="text-xs sm:text-[13px] font-bold text-navy-900 truncate group-hover:text-orange-700 transition">
            {lang === 'hi' && top.titleHi ? top.titleHi : top.title}
          </span>
        </button>
        <button
          type="button"
          onClick={notif.openCenter}
          aria-label={`${tr('notifications')} (${notif.unreadCount})`}
          className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-orange-300 text-orange-700 hover:bg-orange-600 hover:text-white text-[11px] font-bold transition cursor-pointer"
        >
          <Bell className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{tr('notifications')}</span>
          {notif.unreadCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-orange-600 text-white text-[10px]">{notif.unreadCount}</span>
          )}
        </button>
      </div>
    </div>
  );
};

export const PublicLayout: React.FC = () => {
  const { lang, toggleLang, tr } = useLanguage();
  const { user } = useAuth();
  const { data } = useCms();
  const [menuOpen, setMenuOpen] = useState(false);

  const school = data?.school;
  const homepage = data?.homepage;
  const contact = data?.contact;
  const footer = data?.footer;
  const logoUrl = resolveMediaUrl(homepage?.logoUrl);

  const navItems = (data?.navigation || [])
    .filter((n: any) => n.isEnabled && n.location !== 'topbar')
    .sort((a: any, b: any) => a.order - b.order);

  const baseNav = navItems.length
    ? navItems
    : [
        { label: 'Home', path: '/' },
        { label: 'About', path: '/about' },
        { label: 'Principal', path: '/headmaster-message' },
        { label: 'Faculty', path: '/faculty' },
        { label: 'Facilities', path: '/classes-facilities' },
        { label: 'Papers', labelHi: 'प्रश्न-पत्र', path: '/papers' },
        { label: 'Gallery', path: '/gallery' },
        { label: 'Notices', path: '/notices' },
        { label: 'Contact', path: '/contact' },
      ];
  const withPapers = baseNav.some((n: any) => n.path === '/papers')
    ? baseNav
    : [
        ...baseNav.slice(0, Math.min(5, baseNav.length)),
        { label: 'Papers', labelHi: 'प्रश्न-पत्र', path: '/papers' },
        ...baseNav.slice(Math.min(5, baseNav.length)),
      ];
  const displayNav = withPapers.some((n: any) => n.path === '/videos')
    ? withPapers
    : [
        ...withPapers.slice(0, Math.min(6, withPapers.length)),
        { label: 'Videos', labelHi: 'वीडियो', path: '/videos' },
        ...withPapers.slice(Math.min(6, withPapers.length)),
      ];

  const social = footer?.socialLinks || {};

  return (
    <PublicNotificationProvider>
      <div className="min-h-screen flex flex-col bg-white text-slate-900">
        <FloatingSocialDock />
      {/* Slim Dark Navy Top Bar (matches screenshot 1) */}
      <div className="bg-navy-900 text-slate-100 text-[11px] py-2 px-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 min-w-0">
            <span className="font-bold text-white inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-orange-500" />
              {pickLang(homepage?.topBarTagline, homepage?.topBarTaglineHi, lang) || tr('classesRange')}
            </span>
            <span className="hidden md:inline text-slate-400">|</span>
            <span className="hidden md:inline text-slate-300">
              {pickLang(homepage?.topBarSubTagline, homepage?.topBarSubTaglineHi, lang) || tr('brandSub')}
            </span>
          </div>

          <div className="flex items-center gap-3 ml-auto">
            {contact?.phone && (
              <a href={`tel:${contact.phone}`} className="hidden sm:inline-flex items-center gap-1 text-amber-300 hover:text-white font-semibold transition">
                <Phone className="w-3 h-3" /> {pickLang(contact.helplineText, contact.helplineTextHi, lang) || contact.phone}
              </a>
            )}
            <button
              type="button"
              onClick={toggleLang}
              aria-label="Switch language"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-500/20 hover:bg-orange-500/35 border border-orange-400/50 text-white font-bold text-xs transition cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-orange-300" />
              {lang === 'en' ? 'हिन्दी' : 'English'}
            </button>
            <div className="hidden lg:flex items-center gap-2 pl-2 border-l border-white/15">
              {social.instagram && <a href={social.instagram} target="_blank" rel="noreferrer" aria-label="Instagram" className="hover:text-orange-400"><Instagram className="w-3.5 h-3.5" /></a>}
              {social.facebook && <a href={social.facebook} target="_blank" rel="noreferrer" aria-label="Facebook" className="hover:text-orange-400"><Facebook className="w-3.5 h-3.5" /></a>}
              {social.youtube && <a href={social.youtube} target="_blank" rel="noreferrer" aria-label="YouTube" className="hover:text-orange-400"><Youtube className="w-3.5 h-3.5" /></a>}
              {social.linkedin && <a href={social.linkedin} target="_blank" rel="noreferrer" aria-label="LinkedIn" className="hover:text-orange-400"><Linkedin className="w-3.5 h-3.5" /></a>}
            </div>
            {data?.admissionWindow?.canSubmitNew !== false && (
              <Link
                to="/online-admission"
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-orange-600 hover:bg-orange-500 text-white font-bold text-[11px] tracking-wide transition"
              >
                {tr('applyNow')} <ArrowRight className="w-3 h-3" />
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Pure White Sticky Header with Orange Active Underline (matches screenshot 1) */}
      <header className="bg-white/95 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-40 shadow-[0_2px_12px_rgba(11,31,58,0.04)]">
        <div className="max-w-7xl mx-auto px-4 h-[74px] flex items-center justify-between gap-4">
          {/* School Brand */}
          <Link to="/" className="flex items-center gap-3 min-w-0 shrink-0 group">
            <img
              src={logoUrl || '/images/school-logo.png'}
              alt={school?.name || 'ShikshaSetu School Logo'}
              className="w-11 h-11 rounded-full object-contain bg-white shrink-0 shadow-xs"
            />
            <div className="min-w-0 leading-tight">
              <p className="font-extrabold text-sm sm:text-base tracking-tight text-navy-900 uppercase truncate max-w-[180px] sm:max-w-[230px]">
                {lang === 'hi' && school?.nameHi
                  ? school.nameHi.split(' ').slice(0, 2).join(' ')
                  : school?.name
                  ? school.name.split(' ').slice(0, 2).join(' ')
                  : tr('brand')}
              </p>
              <p className="text-[10px] font-bold tracking-wider text-orange-600 uppercase truncate">
                {lang === 'hi' && school?.nameHi
                  ? school.nameHi.split(' ').slice(2).join(' ') || tr('brandSub')
                  : school?.name
                  ? school.name.split(' ').slice(2).join(' ') || tr('brandSub')
                  : tr('brandSub')}
              </p>
            </div>
          </Link>

          {/* Desktop Horizontal Menu */}
          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-1 overflow-x-auto">
            {displayNav.map((item: any) => (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/'}
                target={item.openInNewTab ? '_blank' : undefined}
                className={({ isActive }) =>
                  `px-3 py-2 text-[13.5px] font-semibold whitespace-nowrap border-b-2 transition-colors ${
                    isActive
                      ? 'text-orange-600 border-orange-500'
                      : 'text-slate-700 border-transparent hover:text-orange-600'
                  }`
                }
              >
                {tr(`nav.${item.label}`, pickLang(item.label, item.labelHi, lang))}
              </NavLink>
            ))}
          </nav>

          {/* Right Action */}
          <div className="hidden sm:flex items-center gap-2 shrink-0">
            <Link
              to={user ? getRoleHome(user.role) : '/login'}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-orange-600 hover:bg-orange-700 text-white font-semibold text-xs sm:text-[13px] transition shadow-[0_2px_10px_rgba(234,88,12,0.25)]"
            >
              {user ? <LayoutDashboard className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
              {user ? tr('dashboard') : tr('portalLogin')}
            </Link>
          </div>

          {/* Mobile Hamburger */}
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
            className="lg:hidden p-2 rounded-xl border border-slate-200 text-navy-900 hover:bg-orange-50 hover:border-orange-200"
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Menu Drawer */}
        {menuOpen && (
          <div className="lg:hidden px-4 py-3 bg-white border-t border-slate-100 space-y-1 shadow-lg">
            {displayNav.map((item: any) => (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/'}
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) =>
                  `block px-3.5 py-2.5 rounded-xl text-sm font-semibold ${
                    isActive ? 'bg-orange-50 text-orange-700' : 'text-slate-700 hover:bg-slate-50'
                  }`
                }
              >
                {tr(`nav.${item.label}`, pickLang(item.label, item.labelHi, lang))}
              </NavLink>
            ))}
            <div className="pt-3 mt-2 border-t border-slate-100 grid grid-cols-2 gap-2">
              <Link to="/track-application" onClick={() => setMenuOpen(false)} className="text-center px-3 py-2.5 rounded-full text-xs font-bold border border-orange-300 text-orange-700">
                {tr('admission.trackBtn')}
              </Link>
              <Link to={user ? getRoleHome(user.role) : '/login'} onClick={() => setMenuOpen(false)} className="text-center px-3 py-2.5 rounded-full text-xs font-bold bg-orange-600 text-white">
                {user ? tr('dashboard') : tr('portalLogin')}
              </Link>
            </div>
          </div>
        )}
      </header>

      <AboveFoldAnnouncementStrip />

      <main className="flex-1">
        <Outlet />
      </main>

      {/* Sleek Dark Navy Grid Footer */}
      <footer className="footer-grid-bg text-slate-200 mt-16 border-t-4 border-orange-500">
        <div className="max-w-7xl mx-auto px-5 sm:px-6 py-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 dock-safe">
          {/* Brand, Contact Card & Follow Us */}
          <div className="lg:col-span-4 space-y-5">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-full bg-white p-1 shrink-0 shadow-md ring-2 ring-white/10">
                <img
                  src={logoUrl || '/images/school-logo.png'}
                  alt={school?.name || 'ShikshaSetu School Logo'}
                  className="w-full h-full rounded-full object-contain"
                />
              </div>
              <div className="leading-tight min-w-0">
                <p className="font-extrabold text-white text-base uppercase tracking-wide truncate">
                  {pickLang(school?.name, school?.nameHi, lang) || tr('brand')}
                </p>
                <p className="text-[11px] font-bold text-orange-400 uppercase tracking-widest mt-0.5">
                  {tr('classesRange')}
                </p>
              </div>
            </div>

            <p className="text-[13px] text-slate-300/90 leading-relaxed max-w-sm">
              {pickLang(footer?.description, footer?.descriptionHi, lang) || (lang === 'hi' ? 'सुलभ माध्यमिक शिक्षा, मजबूत नैतिक मूल्यों और पारदर्शी डिजिटल विद्यालय प्रशासन के लिए समर्पित।' : 'Dedicated to accessible secondary education, academic excellence, and transparent digital school governance.')}
            </p>

            {/* Translucent Rounded Contact Card */}
            <div className="rounded-2xl border border-white/12 bg-white/[0.03] backdrop-blur-xs p-4 space-y-3 text-[13px] text-slate-200">
              {(contact?.address || school?.address) && (
                <p className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
                  <span className="leading-snug">{pickLang(contact?.address, contact?.addressHi, lang) || school?.address}</span>
                </p>
              )}
              {(contact?.phone || school?.phone) && (
                <a href={`tel:${String(contact?.phone || school?.phone).replace(/\s+/g, '')}`} className="flex items-center gap-3 hover:text-white transition">
                  <Phone className="w-4 h-4 text-orange-400 shrink-0" />
                  <span>{contact?.phone || school?.phone}</span>
                </a>
              )}
              {contact?.whatsapp && (
                <a
                  href={`https://wa.me/${String(contact.whatsapp).replace(/\D/g, '').replace(/^(\d{10})$/, '91$1')}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-3 text-emerald-400 hover:text-emerald-300 font-medium transition"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>WhatsApp: {contact.whatsapp}</span>
                </a>
              )}
              {(contact?.email || school?.email) && (
                <a href={`mailto:${contact?.email || school?.email}`} className="flex items-center gap-3 hover:text-white transition break-all">
                  <Mail className="w-4 h-4 text-orange-400 shrink-0" />
                  <span>{contact?.email || school?.email}</span>
                </a>
              )}
            </div>

            {/* Follow Us Brand-Colored Icons */}
            <div className="space-y-2.5 pt-1">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
                {lang === 'hi' ? 'हमसे जुड़ें' : 'FOLLOW US'}
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                {contact?.whatsapp && (
                  <a
                    href={`https://wa.me/${String(contact.whatsapp).replace(/\D/g, '').replace(/^(\d{10})$/, '91$1')}`}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="WhatsApp"
                    className="w-10 h-10 rounded-full border border-white/15 bg-white/[0.04] flex items-center justify-center text-emerald-400 hover:bg-emerald-500/15 hover:border-emerald-400/50 transition"
                  >
                    <MessageCircle className="w-4 h-4" />
                  </a>
                )}
                {social.instagram && (
                  <a href={social.instagram} target="_blank" rel="noreferrer" aria-label="Instagram" className="w-10 h-10 rounded-full border border-white/15 bg-white/[0.04] flex items-center justify-center text-pink-400 hover:bg-pink-500/15 hover:border-pink-400/50 transition">
                    <Instagram className="w-4 h-4" />
                  </a>
                )}
                {social.facebook && (
                  <a href={social.facebook} target="_blank" rel="noreferrer" aria-label="Facebook" className="w-10 h-10 rounded-full border border-white/15 bg-white/[0.04] flex items-center justify-center text-blue-400 hover:bg-blue-500/15 hover:border-blue-400/50 transition">
                    <Facebook className="w-4 h-4" />
                  </a>
                )}
                {social.youtube && (
                  <a href={social.youtube} target="_blank" rel="noreferrer" aria-label="YouTube" className="w-10 h-10 rounded-full border border-white/15 bg-white/[0.04] flex items-center justify-center text-red-400 hover:bg-red-500/15 hover:border-red-400/50 transition">
                    <Youtube className="w-4 h-4" />
                  </a>
                )}
                {social.linkedin && (
                  <a href={social.linkedin} target="_blank" rel="noreferrer" aria-label="LinkedIn" className="w-10 h-10 rounded-full border border-white/15 bg-white/[0.04] flex items-center justify-center text-sky-400 hover:bg-sky-500/15 hover:border-sky-400/50 transition">
                    <Linkedin className="w-4 h-4" />
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Dynamic Footer Columns with Crisp Orange Underline */}
          {(footer?.columns || []).slice(0, 2).map((col: any, idx: number) => (
            <div key={idx} className="lg:col-span-3 space-y-4">
              <div>
                <p className="text-[13px] font-extrabold uppercase tracking-wider text-white">
                  {pickLang(col.heading, col.headingHi, lang)}
                </p>
                <div className="w-7 h-[3px] rounded-full bg-orange-500 mt-2" />
              </div>
              <ul className="space-y-3 text-[13px] text-slate-300/90">
                {(col.links || []).map((lnk: any, i: number) => (
                  <li key={i}>
                    <Link to={lnk.path} className="hover:text-orange-400 transition font-medium inline-block">
                      {tr(`nav.${lnk.label}`, pickLang(lnk.label, lnk.labelHi, lang))}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {/* Quick Actions Column */}
          <div className="lg:col-span-2 space-y-4">
            <div>
              <p className="text-[13px] font-extrabold uppercase tracking-wider text-white">{tr('importantLinks')}</p>
              <div className="w-7 h-[3px] rounded-full bg-orange-500 mt-2" />
            </div>
            <ul className="space-y-2.5 text-[13px] text-slate-300/90 pb-1">
              <li><Link to="/papers" className="hover:text-orange-400 transition font-medium">{lang === 'hi' ? 'PYQ एवं प्रश्न-पत्र' : 'PYQ & Papers'}</Link></li>
              <li><Link to="/videos" className="hover:text-orange-400 transition font-medium">{lang === 'hi' ? 'वीडियो लेक्चर्स' : 'Video Lectures'}</Link></li>
            </ul>
            <div className="space-y-2.5">
              {data?.admissionWindow?.canSubmitNew !== false ? (
                <Link to="/online-admission" className="inline-flex items-center justify-center w-full px-4 py-2.5 rounded-full bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold shadow-md transition">
                  {tr('admission.applyBtn')} →
                </Link>
              ) : (
                <Link to="/admission-guidelines" className="inline-flex items-center justify-center w-full px-4 py-2.5 rounded-full bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold shadow-md transition">
                  {tr('admission.guidelinesBtn')}
                </Link>
              )}
              <Link to="/login" className="inline-flex items-center justify-center w-full px-4 py-2.5 rounded-full border border-white/20 hover:bg-white/10 text-white text-xs font-semibold transition">
                {tr('portalLogin')}
              </Link>
            </div>
          </div>
        </div>

        <div className="border-t border-white/10 py-4 px-5">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-400 dock-safe">
            <span>{pickLang(footer?.copyrightText, footer?.copyrightTextHi, lang) || `© ${new Date().getFullYear()} ShikshaSetu. All rights reserved.`}</span>
            <span className="text-slate-300 font-medium">{pickLang(school?.name, school?.nameHi, lang) || tr('brand')}</span>
          </div>
        </div>
      </footer>
    </div>
    </PublicNotificationProvider>
  );
};
