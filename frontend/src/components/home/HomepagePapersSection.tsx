import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Download, ArrowRight, Star, Eye, Share2, BookOpenCheck, Sparkles } from 'lucide-react';
import { api } from '../../services/api';
import { useLanguage } from '../../i18n/LanguageContext';

const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/+$/, '');

export const HomepagePapersSection: React.FC = () => {
  const { lang } = useLanguage();
  const hi = lang === 'hi';

  const [papers, setPapers] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [selectedClass, setSelectedClass] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/public/papers', { params: { featured: 'true', limit: 24 } })
      .then((r) => {
        setPapers(r.data.data?.papers || []);
        setClasses(r.data.data?.classes || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const visiblePapers = useMemo(() => {
    const base =
      selectedClass === 'ALL'
        ? papers
        : papers.filter((p) => String(p.classId?._id || p.classId) === selectedClass);
    return base.slice(0, 6);
  }, [papers, selectedClass]);

  const maxDownloads = useMemo(() => {
    return papers.reduce((m, p) => Math.max(m, Number(p.downloadCount || 0)), 0);
  }, [papers]);

  const shareOnWhatsApp = (p: any) => {
    const title = hi && p.titleHi ? p.titleHi : p.title;
    const url = `${window.location.origin}/papers?search=${encodeURIComponent(p.title)}`;
    const msg = hi
      ? `📚 ${title} (${p.classId?.name || ''} • ${p.examYear})\nShikshaSetu से PDF डाउनलोड करें:\n${url}`
      : `📚 ${title} (${p.classId?.name || ''} • ${p.examYear})\nDownload PDF from ShikshaSetu:\n${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <section className="max-w-7xl mx-auto px-4 py-14 dock-safe">
      <div className="bg-gradient-to-br from-navy-900 via-navy-900 to-[#16365e] rounded-3xl p-6 sm:p-8 lg:p-10 text-white shadow-xl border border-orange-500/20 relative overflow-hidden">
        <div className="absolute -right-24 -top-24 w-72 h-72 rounded-full bg-orange-500/15 blur-3xl pointer-events-none" />
        <div className="relative space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-500/20 border border-orange-400/40 text-orange-200 text-[10px] font-bold uppercase tracking-widest">
                <Sparkles className="w-3 h-3" /> {hi ? 'बोर्ड परीक्षा एवं प्रश्न-पत्र संग्रह' : 'Board & Exam Prep Hub'}
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                {hi ? 'पिछले वर्षों के प्रश्न-पत्र एवं ' : 'PYQs & '}
                <span className="text-orange-400">{hi ? 'मॉडल पेपर्स' : 'Model Papers'}</span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
                {hi
                  ? 'कक्षा 9 से 12 तक के पिछले वर्षों के प्रश्न-पत्र (PYQs), मॉडल पेपर, ब्लूप्रिंट और हल सहित उत्तर-कुंजी निःशुल्क डाउनलोड करें।'
                  : 'Browse and download verified Previous Year Question Papers (PYQs), Model Papers, Blueprints, and Answer Keys for Classes 9–12.'}
              </p>
            </div>
            <Link
              to="/papers"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-orange-600 hover:bg-orange-500 text-white text-xs sm:text-sm font-bold shadow-lg transition shrink-0"
            >
              {hi ? 'सभी प्रश्न-पत्र देखें' : 'View All Papers'} <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {/* Class Quick Tabs */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedClass('ALL')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                selectedClass === 'ALL'
                  ? 'bg-orange-500 text-white shadow'
                  : 'bg-white/10 text-slate-200 hover:bg-white/20'
              }`}
            >
              {hi ? 'सभी कक्षाएँ' : 'All Classes'}
            </button>
            {classes.map((c) => {
              const isBoard = /10|12/.test(c.name);
              return (
                <button
                  key={c._id}
                  type="button"
                  onClick={() => setSelectedClass(c._id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                    selectedClass === c._id
                      ? 'bg-orange-500 text-white shadow'
                      : 'bg-white/10 text-slate-200 hover:bg-white/20'
                  }`}
                >
                  {c.name}{isBoard ? (hi ? ' (बोर्ड)' : ' (Board)') : ''}
                </button>
              );
            })}
          </div>

          {/* Papers Grid */}
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-36 rounded-2xl bg-white/10 animate-pulse" />
              ))}
            </div>
          ) : visiblePapers.length === 0 ? (
            <div className="rounded-2xl bg-white/5 border border-white/15 p-8 text-center space-y-2">
              <BookOpenCheck className="w-8 h-8 text-orange-400 mx-auto" />
              <p className="text-sm font-bold text-white">
                {hi ? 'जल्द ही प्रश्न-पत्र उपलब्ध होंगे' : 'Question Papers Coming Soon'}
              </p>
              <p className="text-xs text-slate-300 max-w-md mx-auto">
                {hi
                  ? 'शिक्षक एवं प्रधानाध्यापक अपने डैशबोर्ड से PYQs, मॉडल पेपर और उत्तर-कुंजी यहाँ प्रकाशित कर सकते हैं।'
                  : 'Headmaster and faculty can upload PYQs, Model Papers, and Answer Keys directly from the dashboard to feature them here.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {visiblePapers.map((p) => {
                const isPopular = maxDownloads >= 3 && Number(p.downloadCount || 0) === maxDownloads;
                return (
                  <div
                    key={p._id}
                    className="bg-white rounded-2xl p-4 text-slate-900 border border-slate-200 hover:border-orange-400 hover:shadow-lg transition flex flex-col gap-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-full bg-orange-100 text-orange-800 text-[10px] font-bold">
                          {p.category}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-navy-900/10 text-navy-900 text-[10px] font-bold">
                          {p.examYear}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-semibold">
                          {p.medium}
                        </span>
                      </div>
                      {p.isRecommended && (
                        <span title={hi ? 'बोर्ड के लिए महत्वपूर्ण' : 'Recommended'} className="text-amber-500 shrink-0">
                          <Star className="w-4 h-4 fill-amber-400" />
                        </span>
                      )}
                    </div>

                    <div className="flex items-start gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
                        <FileText className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-navy-900 line-clamp-2 leading-snug">
                          {hi && p.titleHi ? p.titleHi : p.title}
                        </h3>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {p.classId?.name || '-'} {p.stream && p.stream !== 'General' ? `• ${p.stream}` : ''}{' '}
                          {p.subjectId?.name ? `• ${p.subjectId.name}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="mt-auto pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-[10px] text-slate-500 font-semibold">
                        <span>{p.downloadCount || 0} {hi ? 'डाउनलोड' : 'dl'}</span>
                        {isPopular && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                            {hi ? 'लोकप्रिय' : 'Popular'}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <a
                          href={`${API_BASE}/public/papers/${p._id}/file?kind=paper&mode=inline`}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 rounded-lg border border-slate-200 hover:border-orange-300 text-slate-700 hover:text-orange-600 transition"
                          title={hi ? 'देखें' : 'Preview PDF'}
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => shareOnWhatsApp(p)}
                          className="p-1.5 rounded-lg border border-slate-200 hover:border-emerald-300 text-emerald-700 transition cursor-pointer"
                          title={hi ? 'WhatsApp पर शेयर करें' : 'Share on WhatsApp'}
                        >
                          <Share2 className="w-3.5 h-3.5" />
                        </button>
                        <a
                          href={`${API_BASE}/public/papers/${p._id}/file?kind=paper&mode=attachment`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-[11px] font-bold transition"
                        >
                          <Download className="w-3 h-3" /> PDF
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
