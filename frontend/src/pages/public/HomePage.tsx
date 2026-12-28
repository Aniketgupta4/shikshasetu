import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  MapPin,
  Users,
  Clock,
  ChevronLeft,
  ChevronRight,
  Award,
  BookOpen,
  FlaskConical,
  Monitor,
  Presentation,
  ShieldCheck,
  Trophy,
  Building2,
} from 'lucide-react';
import { useCms, resolveMediaUrl } from '../../context/CmsContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { formatDate, formatDateTime } from '../../utils/format';
import { pickLang } from '../../utils/i18nHelpers';
import { SeasonalAdmissionSection } from '../../components/ui/SeasonalAdmissionSection';
import { HomepagePapersSection } from '../../components/home/HomepagePapersSection';
import { HomepageVideosSection } from '../../components/home/HomepageVideosSection';

const ICON_MAP: Record<string, React.ReactNode> = {
  FlaskConical: <FlaskConical className="w-5 h-5" />,
  Monitor: <Monitor className="w-5 h-5" />,
  BookOpen: <BookOpen className="w-5 h-5" />,
  Trophy: <Trophy className="w-5 h-5" />,
  ShieldCheck: <ShieldCheck className="w-5 h-5" />,
  Presentation: <Presentation className="w-5 h-5" />,
  Building2: <Building2 className="w-5 h-5" />,
};

export const HomePage: React.FC = () => {
  const { data, loading } = useCms();
  const { tr, lang } = useLanguage();
  const [slideIdx, setSlideIdx] = useState(0);

  const banners = data?.heroBanners || [];
  const activeSlide = banners[slideIdx] || banners[0];
  const homepage = data?.homepage;
  const principal = data?.principal;
  const facilities = data?.facilities || [];
  const faculty = data?.faculty || [];
  const gallery = data?.gallery || [];
  const achievements = data?.achievements || [];
  const notices = data?.notices || [];
  const events = data?.events || [];
  const classes = data?.classes || [];
  const liveStats = data?.liveStats || {};
  const upcomingExams = data?.upcomingExams || [];
  const declaredResults = data?.declaredResults || [];
  const admissionWindow = data?.admissionWindow || null;

  useEffect(() => {
    if (banners.length <= 1) return;
    const id = setInterval(() => setSlideIdx((p) => (p + 1) % banners.length), 6500);
    return () => clearInterval(id);
  }, [banners.length]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 space-y-6 animate-pulse">
        <div className="h-10 w-2/3 bg-orange-50 rounded-xl" />
        <div className="h-6 w-1/2 bg-slate-100 rounded-xl" />
        <div className="h-72 bg-slate-100 rounded-3xl" />
      </div>
    );
  }

  const featuredAchievement = achievements.find((a: any) => a.isFeatured) || achievements[0];
  const secondaryAchievements = achievements.filter((a: any) => a._id !== featuredAchievement?._id).slice(0, 2);

  const statTones: Record<string, { bg: string; icon: string; bar: string }> = {
    orange: { bg: 'bg-orange-50 border-orange-100', icon: 'text-orange-600', bar: 'bg-orange-500' },
    blue:   { bg: 'bg-sky-50 border-sky-100', icon: 'text-sky-600', bar: 'bg-sky-500' },
    emerald:{ bg: 'bg-emerald-50 border-emerald-100', icon: 'text-emerald-600', bar: 'bg-emerald-500' },
    rose:   { bg: 'bg-rose-50 border-rose-100', icon: 'text-rose-600', bar: 'bg-rose-500' },
  };

  return (
    <div className="bg-white">
      {/* ===================================================
          1. HERO SECTION (matches Screenshot 1 — White + Orange + Right Campus Photo Fade)
          =================================================== */}
      <section className="relative bg-white overflow-hidden min-h-[560px] lg:min-h-[620px] flex items-center">
        {activeSlide?.imageUrl && (
          <img
            src={resolveMediaUrl(activeSlide.imageUrl)}
            alt={activeSlide.titleLine1 || 'School Campus'}
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
        )}
        <div className="hero-fade-overlay absolute inset-0" />

        <div className="max-w-7xl mx-auto px-4 py-12 lg:py-16 relative w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-center dock-safe">
          <div className="lg:col-span-7 space-y-5">
            <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.14em] text-slate-600">
              {pickLang(activeSlide?.eyebrow, activeSlide?.eyebrowHi, lang) || 'EDUCATION • DISCIPLINE • EXCELLENCE • VALUES'}
            </p>

            <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-extrabold leading-[1.08] tracking-tight text-navy-900">
              {pickLang(activeSlide?.titleLine1, activeSlide?.titleLine1Hi, lang) || (lang === 'hi' ? 'उज्ज्वल,' : 'Building a Brighter,')}{' '}
              <span className="text-orange-600 block">{pickLang(activeSlide?.titleHighlight, activeSlide?.titleHighlightHi, lang) || (lang === 'hi' ? 'सशक्त और' : 'Stronger and')}</span>
              <span className="block">{pickLang(activeSlide?.titleLine2, activeSlide?.titleLine2Hi, lang) || (lang === 'hi' ? 'शिक्षित भारत' : 'Educated India')}</span>
            </h1>

            <div className="w-40 h-2 rounded-full bg-gradient-to-r from-orange-500 via-orange-400 to-amber-200" />

            <p className="text-sm sm:text-base text-slate-700 max-w-xl leading-relaxed font-medium">
              {pickLang(activeSlide?.subtitle, activeSlide?.subtitleHi, lang)}
            </p>

            {/* Floating Principal Spotlight Card (mirrors screenshot 1) */}
            {principal && (
              <div className="max-w-md bg-white/95 backdrop-blur-sm rounded-2xl p-4 shadow-[0_12px_35px_rgba(11,31,58,0.12)] border border-orange-100 flex items-center gap-4">
                <div className="w-20 h-20 rounded-full p-1 bg-gradient-to-tr from-orange-500 to-amber-300 shrink-0">
                  {principal.photoUrl ? (
                    <img
                      src={resolveMediaUrl(principal.photoUrl)}
                      alt={pickLang(principal.fullName, principal.fullNameHi, lang)}
                      className="w-full h-full rounded-full object-cover object-top bg-white"
                    />
                  ) : (
                    <div className="w-full h-full rounded-full bg-orange-50 flex items-center justify-center text-orange-600 font-bold text-xl">
                      {principal.fullName?.charAt(0)}
                    </div>
                  )}
                </div>
                <div className="min-w-0 space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-orange-600">
                    {pickLang(principal.eyebrow, principal.eyebrowHi, lang) || tr('schoolLeadership')}
                  </p>
                  <p className="text-sm sm:text-base font-extrabold text-navy-900 truncate">{pickLang(principal.fullName, principal.fullNameHi, lang)}</p>
                  <p className="text-xs font-semibold text-slate-600 truncate">{pickLang(principal.designation, principal.designationHi, lang)}</p>
                  <p className="text-[11px] text-slate-500 line-clamp-1">{principal.qualification}</p>
                  <Link
                    to="/headmaster-message"
                    className="inline-flex items-center gap-1 mt-1 px-3 py-1 rounded-full border border-slate-200 hover:border-orange-400 hover:text-orange-600 text-[11px] font-semibold text-navy-900 transition"
                  >
                    {tr('viewPrincipalProfile')} <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            )}

            {/* Pill CTAs — Respects Seasonal Admission Window */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              {admissionWindow?.canSubmitNew !== false ? (
                <Link
                  to={activeSlide?.primaryCtaLink || '/online-admission'}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-orange-600 hover:bg-orange-700 text-white text-sm font-bold shadow-[0_6px_18px_rgba(234,88,12,0.3)] transition"
                >
                  {lang === 'hi' ? tr('admission.applyBtn') : (activeSlide?.primaryCtaText || tr('admission.applyBtn'))} <ArrowRight className="w-4 h-4" />
                </Link>
              ) : (
                <Link
                  to="/admission-guidelines"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-orange-600 hover:bg-orange-700 text-white text-sm font-bold shadow-[0_6px_18px_rgba(234,88,12,0.3)] transition"
                >
                  {tr('admission.guidelinesBtn')} <ArrowRight className="w-4 h-4" />
                </Link>
              )}
              <Link
                to={activeSlide?.secondaryCtaLink || '/about'}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white hover:bg-orange-50 text-navy-900 border border-slate-300 text-sm font-bold transition shadow-xs"
              >
                {lang === 'hi' ? tr('nav.About School') : (activeSlide?.secondaryCtaText || tr('nav.About School'))}
              </Link>
            </div>
          </div>

          {/* Slide controls if multiple banners */}
          {banners.length > 1 && (
            <div className="lg:col-span-5 flex lg:justify-end items-end self-end gap-2">
              <button
                type="button"
                aria-label="Previous slide"
                onClick={() => setSlideIdx((p) => (p - 1 + banners.length) % banners.length)}
                className="w-9 h-9 rounded-full bg-white/90 hover:bg-orange-600 hover:text-white text-navy-900 shadow flex items-center justify-center transition cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Next slide"
                onClick={() => setSlideIdx((p) => (p + 1) % banners.length)}
                className="w-9 h-9 rounded-full bg-white/90 hover:bg-orange-600 hover:text-white text-navy-900 shadow flex items-center justify-center transition cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </section>

      {/* ===================================================
          2. SEASONAL ADMISSIONS WINDOW & LIVE NOTICES
          =================================================== */}
      <section className="max-w-7xl mx-auto px-4 -mt-4 sm:-mt-8 relative z-20 pb-14 dock-safe space-y-6">
        <SeasonalAdmissionSection admissionWindow={admissionWindow} />

        <div className="ref-highlight-frame rounded-3xl p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Card 1: School Live Summary (Zero fake fallback numbers!) */}
          <div className="lg:col-span-4 bg-white rounded-2xl p-5 border border-orange-100 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-orange-50 text-orange-700 text-[10px] font-bold uppercase tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-orange-500" /> {tr('classesRange')}
              </span>
              <h2 className="text-lg font-extrabold text-navy-900 leading-snug">
                {lang === 'hi' ? 'माध्यमिक एवं वरिष्ठ माध्यमिक शिक्षा' : 'Secondary & Senior Secondary Wing'}
              </h2>
              <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold text-slate-600">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200"><MapPin className="w-3 h-3 text-orange-500" /> {lang === 'hi' ? 'विज्ञान • वाणिज्य • कला' : 'Science • Commerce • Arts'}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center pt-1">
                {[[String(liveStats.totalStudents ?? 0), tr('dashboardLabels.totalStudents'), 'bg-orange-50 text-orange-700'], [String(liveStats.totalTeachers ?? 0), tr('dashboardLabels.totalTeachers'), 'bg-slate-50 text-navy-900'], [String(classes.length ?? 0), tr('dashboardLabels.totalClasses'), 'bg-amber-50 text-amber-800']].map(([v, l, c]) => (
                  <div key={l} className={`rounded-xl py-2.5 px-1 border border-slate-100 ${c}`}>
                    <p className="text-sm font-extrabold leading-none">{v}</p>
                    <p className="text-[9px] font-bold opacity-80 mt-1 line-clamp-1">{l}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Link to="/track-application" className="text-center py-2.5 rounded-full bg-navy-900 hover:bg-navy-800 text-white text-xs font-bold transition">
                {tr('admission.trackBtn')}
              </Link>
              <Link to="/login" className="text-center py-2.5 rounded-full bg-white border border-slate-200 hover:border-orange-300 text-navy-900 text-xs font-bold transition">
                {tr('portalLogin')}
              </Link>
            </div>
          </div>

          {/* Card 2: Quick School Access */}
          <div className="lg:col-span-4 bg-white rounded-2xl p-5 border border-orange-100 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-orange-50 text-orange-700 text-[10px] font-bold uppercase tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-orange-500" /> {tr('dashboardLabels.quickActions')}
              </span>
              <h2 className="text-lg font-extrabold text-navy-900 leading-snug">
                {lang === 'hi' ? 'अभिभावक एवं विद्यार्थी सेवाएँ' : 'Parent & Student Services'}
              </h2>
              <div className="grid grid-cols-2 gap-2 text-xs font-bold">
                <Link to="/notices" className="p-3 rounded-xl bg-slate-50 hover:bg-orange-50 border border-slate-200 text-navy-900 flex items-center gap-2 transition">
                  <Calendar className="w-4 h-4 text-orange-600 shrink-0" /> {tr('nav.Notice Board')}
                </Link>
                <Link to="/calendar" className="p-3 rounded-xl bg-slate-50 hover:bg-orange-50 border border-slate-200 text-navy-900 flex items-center gap-2 transition">
                  <Clock className="w-4 h-4 text-orange-600 shrink-0" /> {tr('nav.Calendar')}
                </Link>
                <Link to="/classes-facilities" className="p-3 rounded-xl bg-slate-50 hover:bg-orange-50 border border-slate-200 text-navy-900 flex items-center gap-2 transition">
                  <Building2 className="w-4 h-4 text-orange-600 shrink-0" /> {tr('nav.Facilities')}
                </Link>
                <Link to="/contact" className="p-3 rounded-xl bg-slate-50 hover:bg-orange-50 border border-slate-200 text-navy-900 flex items-center gap-2 transition">
                  <Users className="w-4 h-4 text-orange-600 shrink-0" /> {tr('contactUs')}
                </Link>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Link to="/admission-guidelines" className="text-center py-2.5 rounded-full bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold transition">
                {tr('admission.guidelinesBtn')}
              </Link>
              <Link to="/gallery" className="text-center py-2.5 rounded-full bg-white border border-slate-200 hover:border-orange-300 text-navy-900 text-xs font-bold transition">
                {tr('nav.Gallery')}
              </Link>
            </div>
          </div>

          {/* Right Column: Latest Notices List */}
          <div className="lg:col-span-4 flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-navy-900">{tr('latestNotices')}</p>
                <p className="text-[11px] text-slate-500">{tr('liveUpdates')}</p>
              </div>
              <Link to="/notices" className="text-xs font-bold text-orange-600 hover:underline">
                {tr('viewAll')} ({notices.length}) →
              </Link>
            </div>
            <div className="space-y-2.5 flex-1">
              {notices.slice(0, 3).map((n: any) => (
                <Link
                  key={n._id}
                  to="/notices"
                  className="bg-white rounded-xl p-3 border border-slate-200/80 hover:border-orange-300 hover:shadow-xs flex items-start gap-3 transition"
                >
                  <div className="w-11 h-11 rounded-xl bg-orange-50 border border-orange-200 text-orange-700 flex flex-col items-center justify-center shrink-0">
                    <span className="text-[9px] font-bold uppercase leading-none">
                      {new Date(n.publishDate).toLocaleString(lang === 'hi' ? 'hi-IN' : 'en-IN', { month: 'short' })}
                    </span>
                    <span className="text-sm font-extrabold leading-tight">
                      {new Date(n.publishDate).getDate()}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-navy-900 line-clamp-1">{pickLang(n.title, n.titleHi, lang)}</p>
                    <p className="text-[11px] text-orange-600 font-semibold mt-0.5">{n.category}</p>
                    <p className="text-[10px] text-slate-500 flex items-center gap-1 mt-0.5"><Clock className="w-3 h-3" /> {formatDate(n.publishDate)}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================
          3. "WHO WE ARE" SECTION (mirrors Screenshot 3)
          =================================================== */}
      <section className="relative overflow-hidden border-y border-slate-100 min-h-[380px] flex items-center">
        {homepage?.whoWeAreImageUrl && (
          <img
            src={resolveMediaUrl(homepage.whoWeAreImageUrl)}
            alt="About School"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
        )}
        <div className="who-fade-overlay absolute inset-0" />
        <div className="max-w-7xl mx-auto px-4 py-14 relative w-full dock-safe">
          <div className="max-w-xl bg-white/95 backdrop-blur-sm rounded-3xl p-7 sm:p-9 shadow-xl border border-orange-100 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
                {pickLang(homepage?.whoWeAreHeading, homepage?.whoWeAreHeadingHi, lang) || (lang === 'hi' ? 'हमारे बारे में' : 'Who We Are')}
              </h2>
              <Link
                to={homepage?.whoWeAreCtaLink || '/about'}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-navy-900 hover:bg-orange-600 text-white text-xs font-bold transition"
              >
                {pickLang(homepage?.whoWeAreCtaText, homepage?.whoWeAreCtaTextHi, lang) || (lang === 'hi' ? 'और जानें' : 'More About Us')} <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="orange-accent-bar w-20 rounded-full" />
            <p className="text-sm text-slate-700 leading-relaxed">{pickLang(homepage?.whoWeAreText, homepage?.whoWeAreTextHi, lang)}</p>
          </div>
        </div>
      </section>

      {/* ===================================================
          4. "WHY WE EDUCATE" SPLIT CALLOUT
          =================================================== */}
      <section className="bg-gradient-to-b from-white via-orange-50/35 to-white py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center dock-safe">
          <div className="lg:col-span-5">
            <div className="relative bg-gradient-to-br from-navy-900 via-navy-900 to-[#16365e] rounded-3xl p-8 sm:p-10 shadow-[0_20px_50px_rgba(11,31,58,0.16)] border border-orange-500/20 text-center space-y-5 overflow-hidden">
              <div className="absolute -top-14 -right-14 w-44 h-44 rounded-full bg-orange-500/20 blur-2xl pointer-events-none" />
              <div className="absolute -bottom-16 -left-16 w-40 h-40 rounded-full bg-amber-400/10 blur-2xl pointer-events-none" />
              <div className="relative space-y-4">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-orange-500/20 border border-orange-400/40 text-orange-200 text-[10px] font-bold uppercase tracking-[0.16em]">
                  <span className="w-1.5 h-1.5 rounded-full bg-orange-400" />
                  {pickLang(homepage?.missionBadge, homepage?.missionBadgeHi, lang) || (lang === 'hi' ? 'नींव से उत्कृष्टता तक' : 'FOUNDATION TO EXCELLENCE')}
                </span>
                <h3 className="text-3xl sm:text-4xl font-extrabold italic leading-[1.15] text-white">
                  {lang === 'hi' ? 'भारत की' : (homepage?.missionQuotePrefix || 'Shaping')}{' '}
                  <span className="text-orange-400 block my-0.5">{lang === 'hi' ? 'अगली पीढ़ी का' : (homepage?.missionQuoteOrange || "India's Next")}</span>
                  {lang === 'hi' ? 'निर्माण' : (homepage?.missionQuoteSuffix || 'Generation')}
                </h3>
                <div className="w-28 h-1.5 rounded-full bg-gradient-to-r from-orange-500 via-amber-400 to-emerald-400 mx-auto" />
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-300 pt-1">
                  {tr('classesRange')} • {lang === 'hi' ? 'मूल्य आधारित शिक्षा' : 'Values • Discipline • Growth'}
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2">
              <span className="w-10 h-1 rounded-full bg-orange-500" />
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-orange-600">
                {lang === 'hi' ? 'हमारा उद्देश्य' : 'OUR VISION & MISSION'}
              </span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-navy-900 leading-tight">
              {pickLang(homepage?.missionHeading, homepage?.missionHeadingHi, lang) || (lang === 'hi' ? 'हम क्यों' : 'Why We')}{' '}
              <span className="text-orange-600">{pickLang(homepage?.missionHeadingOrange, homepage?.missionHeadingOrangeHi, lang) || (lang === 'hi' ? 'शिक्षित करते हैं' : 'Educate')}</span>
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
              {pickLang(homepage?.missionText, homepage?.missionTextHi, lang)}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              {[
                { icon: <FlaskConical className="w-4 h-4" />, label: lang === 'hi' ? 'आधुनिक लैब एवं स्मार्ट कक्षाएँ' : 'Labs & Smart Classrooms' },
                { icon: <Award className="w-4 h-4" />, label: lang === 'hi' ? 'बोर्ड परीक्षा की सशक्त तैयारी' : 'Board Exam Excellence' },
                { icon: <ShieldCheck className="w-4 h-4" />, label: lang === 'hi' ? 'पारदर्शी डिजिटल प्रशासन' : 'Transparent Governance' },
              ].map((item, idx) => (
                <div key={idx} className="flex items-center gap-2.5 p-3 rounded-2xl bg-white border border-orange-100 shadow-xs">
                  <span className="w-8 h-8 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
                    {item.icon}
                  </span>
                  <span className="text-xs font-bold text-navy-900 leading-snug">{item.label}</span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to={homepage?.missionCtaLink || '/classes-facilities'}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-orange-600 hover:bg-orange-700 text-white text-sm font-bold shadow-[0_6px_18px_rgba(234,88,12,0.25)] transition"
              >
                {pickLang(homepage?.missionCtaText, homepage?.missionCtaTextHi, lang) || tr('exploreAllFacilities')} <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/about"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-full border border-slate-300 bg-white hover:border-orange-300 hover:text-orange-700 text-navy-900 text-sm font-bold transition"
              >
                {lang === 'hi' ? 'विद्यालय के बारे में' : 'About Our School'}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================
          5. CAMPUS & FACILITIES BANNER + GRID (mirrors Screenshot 5)
          =================================================== */}
      <section className="bg-orange-50/40 border-y border-orange-100 py-14">
        <div className="max-w-7xl mx-auto px-4 space-y-8 dock-safe">
          <div className="relative rounded-3xl overflow-hidden shadow-lg border border-orange-100 min-h-[260px] sm:min-h-[320px] flex items-start p-6 sm:p-8">
            {homepage?.campusBannerImageUrl && (
              <img
                src={resolveMediaUrl(homepage.campusBannerImageUrl)}
                alt="School Facilities"
                className="absolute inset-0 w-full h-full object-cover"
              />
            )}
            <div className="relative bg-white/95 backdrop-blur-sm rounded-2xl p-5 sm:p-6 shadow-md max-w-xl w-full flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
                  {pickLang(homepage?.campusBannerTitle, homepage?.campusBannerTitleHi, lang) || (lang === 'hi' ? 'परिसर एवं' : 'Campus &')}{' '}
                  <span className="text-orange-600">{pickLang(homepage?.campusBannerHighlight, homepage?.campusBannerHighlightHi, lang) || (lang === 'hi' ? 'सुविधाएँ' : 'Facilities')}</span>
                </h2>
                <div className="w-12 h-1 rounded-full bg-orange-500 mt-2" />
              </div>
              <Link
                to={homepage?.campusBannerCtaLink || '/classes-facilities'}
                className="px-5 py-2.5 rounded-full bg-navy-900 hover:bg-orange-600 text-white text-xs font-bold transition"
              >
                {pickLang(homepage?.campusBannerCtaText, homepage?.campusBannerCtaTextHi, lang) || tr('exploreAllFacilities')} →
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {facilities.slice(0, 6).map((f: any) => (
              <div key={f._id} className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden hover:border-orange-300 hover:shadow-md transition group">
                {f.imageUrl && (
                  <div className="aspect-[16/9] overflow-hidden bg-slate-100">
                    <img src={resolveMediaUrl(f.imageUrl)} alt={pickLang(f.title, f.titleHi, lang)} className="w-full h-full object-cover group-hover:scale-105 transition duration-300" />
                  </div>
                )}
                <div className="p-5 space-y-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
                      {ICON_MAP[f.icon] || <Building2 className="w-5 h-5" />}
                    </div>
                    <h3 className="font-bold text-navy-900 text-base">{pickLang(f.title, f.titleHi, lang)}</h3>
                  </div>
                  <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">{pickLang(f.description, f.descriptionHi, lang)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===================================================
          6. RECORDS & ACHIEVEMENTS
          =================================================== */}
      <section className="max-w-7xl mx-auto px-4 py-16 lg:py-20 dock-safe">
        {(() => {
          const rawSub = pickLang(homepage?.achievementsSubtext, homepage?.achievementsSubtextHi, lang) || '';
          const cleanSub =
            !rawSub || /Headmaster\s*(?:→|->)|Website Management|Add real school achievements/i.test(rawSub)
              ? lang === 'hi'
                ? 'हमारे विद्यार्थियों और शिक्षकों की शैक्षणिक, वैज्ञानिक, खेल एवं सांस्कृतिक उपलब्धियाँ हमारे विद्यालय की गौरवशाली पहचान हैं।'
                : 'Celebrating academic milestones, science innovations, sports honors, and student excellence across our school community.'
              : rawSub;
          const isSingle = Boolean(featuredAchievement) && secondaryAchievements.length === 0;

          return (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              <div className="lg:col-span-5 space-y-5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-50 border border-orange-200/80 text-orange-700 text-[10px] font-bold uppercase tracking-[0.14em]">
                  <span className="w-1.5 h-1.5 rounded-full bg-orange-500" />
                  {lang === 'hi' ? 'हमारा प्रभाव' : (homepage?.achievementsEyebrow || 'OUR IMPACT')}
                </span>
                <h2 className="text-3xl sm:text-4xl font-extrabold text-navy-900 leading-tight">
                  {pickLang(homepage?.achievementsHeading, homepage?.achievementsHeadingHi, lang) || (lang === 'hi' ? 'उपलब्धियाँ एवं' : 'Records &')}{' '}
                  <span className="text-orange-600 block">
                    {pickLang(homepage?.achievementsHighlight, homepage?.achievementsHighlightHi, lang) || (lang === 'hi' ? 'गौरव' : 'Achievements')}
                  </span>
                </h2>
                <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed max-w-lg">{cleanSub}</p>

                {(homepage?.impactStats || []).length > 0 && (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    {(homepage?.impactStats || []).slice(0, 4).map((st: any, i: number) => {
                      const t = statTones[st.tone] || statTones.orange;
                      return (
                        <div key={i} className={`rounded-2xl p-4 border text-center space-y-1.5 ${t.bg}`}>
                          <Award className={`w-5 h-5 mx-auto ${t.icon}`} />
                          <p className="text-xl font-extrabold text-navy-900 tabular-nums">{st.value}</p>
                          <p className="text-[11px] font-semibold text-slate-600 leading-snug">{pickLang(st.label, st.labelHi, lang)}</p>
                          <div className={`w-7 h-1 rounded-full mx-auto ${t.bar}`} />
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="pt-1 flex flex-wrap gap-3">
                  <Link
                    to="/alumni"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-navy-900 hover:bg-orange-600 text-white text-xs font-bold transition"
                  >
                    {lang === 'hi' ? 'टॉपर्स एवं पूर्व छात्र' : 'Toppers & Alumni'} <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <Link
                    to="/gallery"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-slate-300 hover:border-orange-300 text-navy-900 text-xs font-bold transition"
                  >
                    {lang === 'hi' ? 'फ़ोटो गैलरी' : 'View Gallery'}
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-7">
                {!featuredAchievement ? (
                  <div className="rounded-3xl bg-gradient-to-br from-orange-50/70 to-slate-50 border border-dashed border-orange-200 p-10 text-center space-y-2">
                    <Trophy className="w-9 h-9 text-orange-400 mx-auto" />
                    <p className="text-sm font-bold text-navy-900">
                      {lang === 'hi' ? 'विद्यालय की उपलब्धियाँ जल्द साझा की जाएंगी' : 'School Milestones Coming Soon'}
                    </p>
                  </div>
                ) : isSingle ? (
                  <div className="bg-navy-900 text-white rounded-3xl overflow-hidden shadow-[0_20px_50px_rgba(11,31,58,0.16)] border border-orange-500/20 grid sm:grid-cols-12 items-stretch">
                    {featuredAchievement.imageUrl && (
                      <div className="sm:col-span-6 aspect-[4/3] sm:aspect-auto min-h-[240px] overflow-hidden bg-slate-800">
                        <img
                          src={resolveMediaUrl(featuredAchievement.imageUrl)}
                          alt={featuredAchievement.title}
                          className="w-full h-full object-cover hover:scale-105 transition duration-500"
                        />
                      </div>
                    )}
                    <div className={`${featuredAchievement.imageUrl ? 'sm:col-span-6' : 'sm:col-span-12'} p-7 sm:p-8 flex flex-col justify-center space-y-4 relative overflow-hidden`}>
                      <div className="absolute -right-12 -bottom-12 w-36 h-36 rounded-full bg-orange-500/15 blur-2xl pointer-events-none" />
                      <div className="relative space-y-3">
                        <div className="flex items-center gap-2.5">
                          <span className="w-9 h-9 rounded-xl bg-orange-500/20 border border-orange-400/40 text-orange-300 flex items-center justify-center shrink-0">
                            <Trophy className="w-4 h-4" />
                          </span>
                          <span className="px-3 py-1 rounded-full bg-orange-500 text-white text-[10px] font-bold uppercase tracking-wider">
                            {featuredAchievement.badgeText || (lang === 'hi' ? 'उपलब्धि' : 'HONOR')}
                          </span>
                        </div>
                        <h3 className="text-xl sm:text-2xl font-extrabold leading-snug text-white">
                          {featuredAchievement.title}
                        </h3>
                        <p className="text-sm text-slate-300 leading-relaxed">
                          {featuredAchievement.description}
                        </p>
                        <div className="w-16 h-1 rounded-full bg-orange-500 pt-0.5" />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-stretch">
                    <div className="bg-navy-900 text-white rounded-3xl overflow-hidden shadow-lg flex flex-col justify-between">
                      {featuredAchievement.imageUrl && (
                        <div className="aspect-[4/3] overflow-hidden">
                          <img src={resolveMediaUrl(featuredAchievement.imageUrl)} alt={featuredAchievement.title} className="w-full h-full object-cover" />
                        </div>
                      )}
                      <div className="p-5 space-y-2 flex-1">
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-orange-500 text-white text-[10px] font-bold uppercase">
                          {featuredAchievement.badgeText}
                        </span>
                        <h3 className="font-bold text-base leading-snug">{featuredAchievement.title}</h3>
                        <p className="text-xs text-slate-300 leading-relaxed">{featuredAchievement.description}</p>
                      </div>
                    </div>
                    <div className="space-y-4">
                      {secondaryAchievements.map((ach: any) => (
                        <div key={ach._id} className="bg-navy-900 text-white rounded-3xl overflow-hidden shadow-md">
                          {ach.imageUrl && (
                            <div className="h-32 overflow-hidden">
                              <img src={resolveMediaUrl(ach.imageUrl)} alt={ach.title} className="w-full h-full object-cover" />
                            </div>
                          )}
                          <div className="p-4 space-y-1.5">
                            <span className="inline-block px-2.5 py-0.5 rounded-full bg-orange-500/90 text-white text-[10px] font-bold uppercase">
                              {ach.badgeText}
                            </span>
                            <h3 className="font-bold text-sm leading-snug">{ach.title}</h3>
                            <p className="text-[11px] text-slate-300 line-clamp-2">{ach.description}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </section>

      {/* PYQs & Model Question Papers Hub (Homepage Showcase) */}
      <HomepagePapersSection />

      {/* Video Lectures / Study Channel Hub (YouTube Embeds) */}
      <HomepageVideosSection />

      {/* ===================================================
          7. UPCOMING ONLINE EXAMINATIONS & DECLARED RESULTS (NO PRIVATE MARKS!)
          =================================================== */}
      <section className="bg-gradient-to-b from-slate-50/90 via-white to-orange-50/30 border-y border-slate-200/70 py-14 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 dock-safe">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Left Elevated Panel: Upcoming Online Examinations */}
            <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/90 shadow-[0_10px_30px_rgba(11,31,58,0.05)] overflow-hidden flex flex-col">
              <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-wrap items-start justify-between gap-3 bg-gradient-to-r from-orange-50/70 to-white">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-orange-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-orange-600">
                      {lang === 'hi' ? 'ऑनलाइन परीक्षा पोर्टल' : 'Examination Schedule'}
                    </p>
                    <h2 className="text-xl sm:text-2xl font-extrabold text-navy-900 leading-tight">
                      {tr('upcomingExams')}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">{tr('upcomingExamsSub')}</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-100 text-orange-800 text-[11px] font-bold shrink-0">
                  {upcomingExams.length} {lang === 'hi' ? 'परीक्षाएँ' : upcomingExams.length === 1 ? 'Exam' : 'Exams'}
                </span>
              </div>

              <div className="p-5 sm:p-6 flex-1">
                {upcomingExams.length === 0 ? (
                  <div className="h-full min-h-[150px] flex flex-col items-center justify-center text-center bg-slate-50/70 border border-dashed border-slate-200 rounded-2xl p-6 gap-1.5">
                    <BookOpen className="w-7 h-7 text-orange-300" />
                    <p className="text-sm font-semibold text-slate-600">{tr('noUpcomingExams')}</p>
                  </div>
                ) : (
                  <div className={`grid gap-4 ${upcomingExams.slice(0, 4).length === 1 ? 'grid-cols-1' : 'sm:grid-cols-2'}`}>
                    {upcomingExams.slice(0, 4).map((ex: any) => (
                      <div
                        key={ex._id}
                        className="rounded-2xl border border-slate-200 border-l-4 border-l-orange-500 bg-gradient-to-br from-white to-orange-50/25 p-5 hover:border-orange-300 hover:shadow-md transition flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-navy-900/5 text-navy-900 border border-slate-200">
                              {ex.className} {ex.subjectName ? `• ${ex.subjectName}` : ''}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1.5 text-[10px] font-bold uppercase px-2.5 py-1 rounded-full ${
                                ex.status === 'Available'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : ex.status === 'Completed'
                                  ? 'bg-slate-100 text-slate-600 border border-slate-200'
                                  : 'bg-amber-50 text-amber-700 border border-amber-200'
                              }`}
                            >
                              {ex.status === 'Available' && (
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                              )}
                              {tr(`status${ex.status}`, ex.status)}
                            </span>
                          </div>

                          <h3 className="font-extrabold text-navy-900 text-base leading-snug">
                            {lang === 'hi' && ex.titleHi ? ex.titleHi : ex.title}
                          </h3>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600 font-medium">
                            <span className="inline-flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 text-orange-500" />
                              {formatDateTime(ex.startTime)}
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5 text-orange-500" />
                              {ex.durationMinutes} {tr('minutes')}
                            </span>
                          </div>

                          {ex.instructions && (
                            <p className="text-xs text-slate-500 leading-relaxed line-clamp-2">
                              {ex.instructions}
                            </p>
                          )}
                        </div>

                        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                          <Link
                            to="/login"
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold shadow-xs transition"
                          >
                            {ex.status === 'Available' ? tr('attemptViaPortal') : tr('viewDetails')}
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="px-5 sm:px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-500 inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  {lang === 'hi' ? 'सुरक्षित टाइम-आधारित ऑनलाइन परीक्षा प्रणाली' : 'Server-timed secure online examination portal'}
                </span>
                <Link to="/login" className="font-bold text-orange-600 hover:underline inline-flex items-center gap-1">
                  {tr('studentLogin')} <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {/* Right Elevated Panel: Latest Declared Results */}
            <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/90 shadow-[0_10px_30px_rgba(11,31,58,0.05)] overflow-hidden flex flex-col">
              <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-wrap items-start justify-between gap-3 bg-gradient-to-r from-navy-900/[0.04] to-white">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-navy-900 text-white flex items-center justify-center shrink-0 shadow-sm">
                    <Award className="w-5 h-5 text-orange-300" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-orange-600">
                      {lang === 'hi' ? 'परिणाम घोषणाएँ' : 'Official Declarations'}
                    </p>
                    <h2 className="text-xl sm:text-2xl font-extrabold text-navy-900 leading-tight">
                      {tr('declaredResults')}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">{tr('declaredResultsSub')}</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold shrink-0">
                  {declaredResults.length} {lang === 'hi' ? 'घोषित' : 'Declared'}
                </span>
              </div>

              <div className="p-5 sm:p-6 flex-1">
                {declaredResults.length === 0 ? (
                  <div className="h-full min-h-[150px] flex flex-col items-center justify-center text-center bg-slate-50/70 border border-dashed border-slate-200 rounded-2xl p-6 gap-1.5">
                    <Award className="w-7 h-7 text-slate-300" />
                    <p className="text-sm font-semibold text-slate-600">{tr('noDeclaredResults')}</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {declaredResults.slice(0, 5).map((res: any) => (
                      <div
                        key={res._id}
                        className="rounded-2xl border border-slate-200 bg-gradient-to-r from-white to-slate-50/60 p-4 flex items-center justify-between gap-3 hover:border-orange-300 hover:shadow-sm transition"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                            <Award className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 space-y-0.5">
                            <span className="inline-block text-[10px] font-bold uppercase tracking-wide text-orange-600">
                              {res.type} • {res.className}
                            </span>
                            <p className="font-extrabold text-navy-900 text-sm truncate">{res.title}</p>
                            <p className="text-[11px] text-slate-500">
                              {res.subjectName ? `${res.subjectName} • ` : ''}
                              {formatDate(res.declaredAt)}
                            </p>
                          </div>
                        </div>
                        <Link
                          to="/login"
                          className="shrink-0 inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-orange-600 hover:bg-orange-700 text-white text-[11px] font-bold shadow-xs transition"
                        >
                          {tr('viewResults')}
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="px-5 sm:px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-500 inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-navy-900 shrink-0" />
                  {lang === 'hi' ? 'व्यक्तिगत अंक केवल लॉगिन के बाद दिखेंगे।' : 'Individual marks stay private inside portal login.'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================
          7B. DEDICATED SCHOOL PORTALS (Strictly Role-Protected)
          =================================================== */}
      <section className="max-w-7xl mx-auto px-4 py-12 dock-safe">
        <div className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-orange-600">
                {lang === 'hi' ? 'सुरक्षित डिजिटल पोर्टल्स' : 'RESTRICTED ACCESS PORTALS'}
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
                {lang === 'hi' ? 'विद्यालय प्रबंधन ' : 'Dedicated School '}
                <span className="text-orange-600">{lang === 'hi' ? 'लॉगिन पोर्टल्स' : 'Portals'}</span>
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              {lang === 'hi' ? 'केवल अधिकृत ID / Password से प्रवेश' : 'Role-protected individual logins'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                to: '/login?portal=student',
                icon: <Users className="w-5 h-5" />,
                tone: 'bg-orange-50 text-orange-600 border-orange-200',
                badge: lang === 'hi' ? 'विद्यार्थी / अभिभावक' : 'Student & Parent',
                title: lang === 'hi' ? 'छात्र व अभिभावक पोर्टल' : 'Student & Parent Portal',
                desc: lang === 'hi' ? 'उपस्थिति, परिणाम, शुल्क किस्तें, रसीदें व जारी पुस्तकें।' : 'Attendance, results, fee installments, receipts & library books.',
              },
              {
                to: '/login?portal=teacher',
                icon: <Presentation className="w-5 h-5" />,
                tone: 'bg-sky-50 text-sky-700 border-sky-200',
                badge: lang === 'hi' ? 'शिक्षक' : 'Faculty Only',
                title: lang === 'hi' ? 'शिक्षक अकादमिक पोर्टल' : 'Faculty Portal',
                desc: lang === 'hi' ? 'कक्षा उपस्थिति, अंक प्रविष्टि, टेस्ट, PYQ व वीडियो लेक्चर्स।' : 'Attendance, marks entry, online tests, PYQs & lectures.',
              },
              {
                to: '/login?portal=library',
                icon: <BookOpen className="w-5 h-5" />,
                tone: 'bg-amber-50 text-amber-700 border-amber-200',
                badge: lang === 'hi' ? 'केवल लाइब्रेरियन ID' : 'Librarian ID Only',
                title: lang === 'hi' ? 'पुस्तकालय प्रबंधन' : 'Library Management',
                desc: lang === 'hi' ? 'पुस्तक सूची, विद्यार्थी जारी/वापसी व विलंबित अलर्ट।' : 'Catalog, student book issue/return, fines & overdue alerts.',
              },
              {
                to: '/login?portal=fees',
                icon: <Award className="w-5 h-5" />,
                tone: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                badge: lang === 'hi' ? 'केवल शुल्क अधिकारी ID' : 'Accountant ID Only',
                title: lang === 'hi' ? 'शुल्क एवं लेखा पोर्टल' : 'Fees & Accounts',
                desc: lang === 'hi' ? 'कक्षा शुल्क योजना, किस्त संग्रह व PDF रसीद।' : 'Class fee plans, installment collection & PDF receipts.',
              },
            ].map((card) => (
              <Link
                key={card.to}
                to={card.to}
                className="group bg-white rounded-2xl border border-slate-200 p-5 hover:border-orange-300 hover:shadow-lg transition flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className={`w-10 h-10 rounded-xl border flex items-center justify-center ${card.tone}`}>
                      {card.icon}
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
                      {card.badge}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-navy-900 group-hover:text-orange-600 transition">{card.title}</h3>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{card.desc}</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-orange-600">
                  {lang === 'hi' ? 'लॉगिन करें' : 'Portal Login'} <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ===================================================
          8. FACULTY & PHOTO GALLERY PREVIEW (100% Dynamic from MongoDB)
          =================================================== */}
      {gallery.length > 0 && (
        <section className="bg-orange-50/40 border-y border-orange-100 py-14">
          <div className="max-w-7xl mx-auto px-4 dock-safe">
            <div className="flex flex-wrap items-end justify-between gap-3 mb-7">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-orange-600">{tr('campusMoments')}</p>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-900">{tr('photoGallery')}</h2>
              </div>
              <Link to="/gallery" className="text-sm font-bold text-orange-600 hover:underline">{tr('viewFullGallery')} →</Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {gallery.slice(0, 3).map((g: any) => (
                <div key={g._id} className="bg-white rounded-2xl overflow-hidden border border-slate-200 shadow-xs hover:shadow-md transition group">
                  <div className="aspect-[16/10] overflow-hidden bg-slate-100">
                    <img src={resolveMediaUrl(g.imageUrl)} alt={pickLang(g.title, g.titleHi, lang)} className="w-full h-full object-cover group-hover:scale-105 transition duration-300" />
                  </div>
                  <div className="p-4">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-orange-600">{pickLang(g.category, g.categoryHi, lang)}</span>
                    <h3 className="font-bold text-navy-900 text-sm mt-0.5">{pickLang(g.title, g.titleHi, lang)}</h3>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {faculty.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 py-14 dock-safe">
          <div className="flex flex-wrap items-end justify-between gap-3 mb-7">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-orange-600">{lang === 'hi' ? 'हमारे शिक्षक' : 'Our Educators'}</p>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-900">{lang === 'hi' ? 'शिक्षक वृंद' : 'Faculty & Teachers'}</h2>
            </div>
            <Link to="/faculty" className="text-sm font-bold text-orange-600 hover:underline">{lang === 'hi' ? 'सभी शिक्षक देखें →' : 'Meet All Faculty →'}</Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {faculty.slice(0, 4).map((f: any) => (
              <div key={f._id} className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-orange-300 hover:shadow-md transition text-center space-y-3">
                <div className="w-20 h-20 rounded-full mx-auto overflow-hidden border-2 border-orange-200 bg-orange-50 flex items-center justify-center">
                  {f.photoUrl ? (
                    <img src={resolveMediaUrl(f.photoUrl)} alt={f.fullName} className="w-full h-full object-cover object-top" />
                  ) : (
                    <span className="text-2xl font-extrabold text-orange-600">{f.fullName?.split(' ').slice(-1)[0]?.[0] || 'F'}</span>
                  )}
                </div>
                <div>
                  <h3 className="font-bold text-navy-900 text-sm">{f.fullName}</h3>
                  <p className="text-xs font-semibold text-orange-600">{pickLang(f.designation, f.designationHi, lang)}</p>
                  <p className="text-[11px] text-slate-500 mt-1">{pickLang(f.subject, f.subjectHi, lang)} • {f.experience}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
