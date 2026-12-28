import React, { useEffect, useState, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  FileText,
  Download,
  Eye,
  Star,
  Search,
  Share2,
  BookOpenCheck,
  KeyRound,
  X,
  ClipboardEdit,
  Filter,
} from 'lucide-react';
import { api } from '../../services/api';
import { useLanguage } from '../../i18n/LanguageContext';
import { Card, EmptyState, Pagination, inputCls } from '../../components/ui';
import { useClientPagination } from '../../components/ui/DataExtras';

const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/+$/, '');
const CATEGORIES = ['All', 'PYQ', 'Model Paper', 'Pre-Board', 'Half-Yearly', 'Blueprint', 'Marking Scheme', 'Other'];
const STREAMS = ['All', 'General', 'Science', 'Commerce', 'Arts'];
const MEDIUMS = ['All', 'Hindi', 'English', 'Bilingual'];

export const QuestionPapersPage: React.FC<{ authenticated?: boolean }> = ({ authenticated = false }) => {
  const { lang } = useLanguage();
  const hi = lang === 'hi';
  const [searchParams] = useSearchParams();

  const [papers, setPapers] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [years, setYears] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);

  const [classId, setClassId] = useState('');
  const [stream, setStream] = useState('All');
  const [subjectId, setSubjectId] = useState('');
  const [category, setCategory] = useState('All');
  const [examYear, setExamYear] = useState('');
  const [medium, setMedium] = useState('All');
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [recommendedOnly, setRecommendedOnly] = useState(false);

  const [previewPaper, setPreviewPaper] = useState<{ paper: any; kind: 'paper' | 'solution' } | null>(null);
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string>('');
  const [previewLoading, setPreviewLoading] = useState(false);
  const paperPage = useClientPagination(papers, 12);

  useEffect(() => {
    setLoading(true);
    const params: Record<string, any> = {};
    if (classId) params.classId = classId;
    if (subjectId) params.subjectId = subjectId;
    if (stream !== 'All') params.stream = stream;
    if (category !== 'All') params.category = category;
    if (medium !== 'All') params.medium = medium;
    if (examYear) params.examYear = examYear;
    if (search.trim()) params.search = search.trim();
    if (recommendedOnly) params.recommended = 'true';

    if (authenticated) {
      Promise.all([
        api.get('/papers', { params }),
        api.get('/academic/classes'),
        api.get('/academic/subjects'),
      ])
        .then(([pr, cr, sr]) => {
          setPapers(pr.data.data?.papers || []);
          setYears(pr.data.data?.years || []);
          setClasses(cr.data.data || []);
          setSubjects(sr.data.data || []);
        })
        .finally(() => setLoading(false));
    } else {
      api
        .get('/public/papers', { params })
        .then((r) => {
          setPapers(r.data.data?.papers || []);
          setClasses(r.data.data?.classes || []);
          setSubjects(r.data.data?.subjects || []);
          setYears(r.data.data?.years || []);
        })
        .finally(() => setLoading(false));
    }
  }, [authenticated, classId, subjectId, stream, category, medium, examYear, search, recommendedOnly]);

  const maxDownloads = useMemo(
    () => papers.reduce((m, p) => Math.max(m, Number(p.downloadCount || 0)), 0),
    [papers]
  );

  const fileEndpoint = (id: string, kind: 'paper' | 'solution', mode: 'inline' | 'attachment') =>
    `${API_BASE}/${authenticated ? 'papers' : 'public/papers'}/${id}/file?kind=${kind}&mode=${mode}`;

  const openPreview = async (paper: any, kind: 'paper' | 'solution') => {
    setPreviewPaper({ paper, kind });
    setPreviewBlobUrl('');
    setPreviewLoading(true);
    try {
      const path = `/${authenticated ? 'papers' : 'public/papers'}/${paper._id}/file?kind=${kind}&mode=inline`;
      const res = await api.get(path, { responseType: 'blob' });
      setPreviewBlobUrl(URL.createObjectURL(res.data));
    } catch {
      setPreviewBlobUrl('');
    } finally {
      setPreviewLoading(false);
    }
  };

  const closePreview = () => {
    if (previewBlobUrl) URL.revokeObjectURL(previewBlobUrl);
    setPreviewBlobUrl('');
    setPreviewPaper(null);
  };

  const handleDownload = async (paper: any, kind: 'paper' | 'solution') => {
    if (!authenticated) {
      window.open(fileEndpoint(paper._id, kind, 'attachment'), '_blank', 'noopener,noreferrer');
      return;
    }
    const res = await api.get(`/papers/${paper._id}/file?kind=${kind}&mode=attachment`, { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = kind === 'solution' ? (paper.solutionOriginalName || 'solution.pdf') : (paper.paperOriginalName || 'paper.pdf');
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const shareOnWhatsApp = (p: any) => {
    const title = hi && p.titleHi ? p.titleHi : p.title;
    const url = `${window.location.origin}/papers?search=${encodeURIComponent(p.title)}`;
    const msg = hi
      ? `📚 ${title} (${p.classId?.name || ''} • ${p.examYear})\nShikshaSetu प्रश्न-पत्र संग्रह से PDF डाउनलोड करें:\n${url}`
      : `📚 ${title} (${p.classId?.name || ''} • ${p.examYear})\nDownload PDF from ShikshaSetu Question Paper Hub:\n${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  const resetFilters = () => {
    setClassId('');
    setStream('All');
    setSubjectId('');
    setCategory('All');
    setExamYear('');
    setMedium('All');
    setSearch('');
    setRecommendedOnly(false);
  };

  return (
    <div className={authenticated ? 'space-y-5' : 'max-w-7xl mx-auto px-4 py-10 space-y-6 dock-safe'}>
      {/* Hero Banner */}
      <div className="bg-gradient-to-r from-navy-900 to-[#16365e] rounded-3xl p-6 sm:p-8 text-white relative overflow-hidden">
        <div className="absolute -right-20 -bottom-20 w-64 h-64 rounded-full bg-orange-500/20 blur-3xl pointer-events-none" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-500/25 border border-orange-400/40 text-orange-200 text-[10px] font-bold uppercase tracking-widest">
              <BookOpenCheck className="w-3.5 h-3.5" /> {hi ? 'प्रश्न-पत्र संग्रह (PYQ एवं मॉडल पेपर्स)' : 'PYQ & Model Papers Library'}
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold">
              {hi ? 'पिछले वर्षों के प्रश्न-पत्र व ' : 'Question Papers & '}
              <span className="text-orange-400">{hi ? 'हल सहित उत्तर-कुंजी' : 'Answer Keys'}</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
              {hi
                ? 'कक्षा 9 से 12 तक के बोर्ड पेपर, प्री-बोर्ड, मॉडल पेपर, ब्लूप्रिंट और सॉल्यूशन PDF तुरंत देखें और डाउनलोड करें।'
                : 'Filter by class, stream, subject, year, or medium. Preview in-browser or download PDFs & solutions instantly.'}
            </p>
          </div>
          <div className="px-4 py-2.5 rounded-2xl bg-white/10 border border-white/15 text-center">
            <p className="text-2xl font-extrabold text-orange-300">{papers.length}</p>
            <p className="text-[11px] text-slate-200 font-semibold">{hi ? 'उपलब्ध पेपर' : 'Papers Available'}</p>
          </div>
        </div>
      </div>

      {/* Class Quick Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setClassId('')}
          className={`px-4 py-2 rounded-full text-xs font-bold border transition cursor-pointer ${
            !classId ? 'bg-orange-600 text-white border-orange-600' : 'bg-white text-slate-700 border-slate-200 hover:border-orange-300'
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
              onClick={() => setClassId(c._id)}
              className={`px-4 py-2 rounded-full text-xs font-bold border transition cursor-pointer ${
                classId === c._id ? 'bg-orange-600 text-white border-orange-600' : 'bg-white text-slate-700 border-slate-200 hover:border-orange-300'
              }`}
            >
              {c.name}{isBoard ? (hi ? ' (बोर्ड)' : ' (Board)') : ''}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setRecommendedOnly((v) => !v)}
          className={`ml-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold border transition cursor-pointer ${
            recommendedOnly ? 'bg-amber-500 text-white border-amber-500' : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
          }`}
        >
          <Star className={`w-3.5 h-3.5 ${recommendedOnly ? 'fill-white' : 'fill-amber-400'}`} />
          {hi ? 'महत्वपूर्ण (Board Picks)' : 'Recommended'}
        </button>
      </div>

      {/* Filters */}
      <Card className="p-4 space-y-3">
        <div className="flex items-center justify-between text-xs font-bold text-slate-600">
          <span className="inline-flex items-center gap-1.5"><Filter className="w-3.5 h-3.5 text-orange-600" /> {hi ? 'फ़िल्टर' : 'Filter Papers'}</span>
          <button type="button" onClick={resetFilters} className="text-orange-600 hover:underline cursor-pointer">
            {hi ? 'फ़िल्टर रीसेट करें' : 'Reset Filters'}
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              className={`${inputCls} pl-9`}
              placeholder={hi ? 'पेपर या विषय का नाम खोजें...' : 'Search paper title...'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value)}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c === 'All' ? (hi ? 'सभी प्रकार' : 'All Types') : c}</option>)}
          </select>
          <select className={inputCls} value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
            <option value="">{hi ? 'सभी विषय' : 'All Subjects'}</option>
            {subjects.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
          </select>
          <select className={inputCls} value={examYear} onChange={(e) => setExamYear(e.target.value)}>
            <option value="">{hi ? 'सभी वर्ष' : 'All Years'}</option>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <select className={inputCls} value={stream} onChange={(e) => setStream(e.target.value)}>
              {STREAMS.map((s) => <option key={s} value={s}>{s === 'All' ? (hi ? 'स्ट्रीम' : 'Stream') : s}</option>)}
            </select>
            <select className={inputCls} value={medium} onChange={(e) => setMedium(e.target.value)}>
              {MEDIUMS.map((m) => <option key={m} value={m}>{m === 'All' ? (hi ? 'माध्यम' : 'Medium') : m}</option>)}
            </select>
          </div>
        </div>
      </Card>

      {/* Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => <div key={i} className="h-44 rounded-2xl bg-slate-100 animate-pulse" />)}
        </div>
      ) : papers.length === 0 ? (
        <Card>
          <EmptyState
            title={hi ? 'कोई प्रश्न-पत्र नहीं मिला' : 'No question papers found'}
            description={hi ? 'फ़िल्टर बदलकर दोबारा खोजें।' : 'Try adjusting your filters or check back soon.'}
          />
        </Card>
      ) : (
        <div className="space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {paperPage.pageItems.map((p) => {
            const isPopular = maxDownloads >= 3 && Number(p.downloadCount || 0) === maxDownloads;
            return (
              <Card key={p._id} className="p-5 flex flex-col gap-3 hover:border-orange-300 hover:shadow-md transition">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    <span className="px-2 py-0.5 rounded-full bg-orange-100 text-orange-800 text-[10px] font-bold">{p.category}</span>
                    <span className="px-2 py-0.5 rounded-full bg-navy-900/10 text-navy-900 text-[10px] font-bold">{p.examYear}</span>
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-semibold">{p.medium}</span>
                    {p.visibility === 'students_only' && (
                      <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[10px] font-bold">
                        {hi ? 'छात्र' : 'Portal'}
                      </span>
                    )}
                  </div>
                  {p.isRecommended && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-full shrink-0">
                      <Star className="w-3 h-3 fill-amber-400 text-amber-500" /> {hi ? 'खास' : 'Star'}
                    </span>
                  )}
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-navy-900 leading-snug">
                      {hi && p.titleHi ? p.titleHi : p.title}
                    </h2>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {p.classId?.name || '-'} {p.stream && p.stream !== 'General' ? `• ${p.stream}` : ''}{' '}
                      {p.subjectId?.name ? `• ${p.subjectId.name}` : ''}
                    </p>
                    {(p.description || p.descriptionHi) && (
                      <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                        {hi && p.descriptionHi ? p.descriptionHi : p.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                  <div className="flex items-center gap-2">
                    <span>{p.viewCount || 0} {hi ? 'बार देखा' : 'views'}</span>
                    <span>•</span>
                    <span>{p.downloadCount || 0} {hi ? 'डाउनलोड' : 'downloads'}</span>
                    {isPopular && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                        {hi ? 'लोकप्रिय' : 'Most Downloaded'}
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-auto pt-3 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openPreview(p, 'paper')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-orange-300 text-xs font-semibold text-slate-700 hover:text-orange-600 transition cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" /> {hi ? 'देखें' : 'Preview'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload(p, 'paper')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold transition cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> {hi ? 'पेपर PDF' : 'Paper PDF'}
                  </button>
                  {p.hasSolution && (
                    <button
                      type="button"
                      onClick={() => openPreview(p, 'solution')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5" /> {hi ? 'उत्तर-कुंजी' : 'Solution'}
                    </button>
                  )}
                  {p.linkedOnlineTestId && (
                    <Link
                      to="/student/online-exams"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-bold transition"
                    >
                      <ClipboardEdit className="w-3.5 h-3.5" /> {hi ? 'ऑनलाइन टेस्ट' : 'Practice'}
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => shareOnWhatsApp(p)}
                    className="ml-auto p-1.5 rounded-lg border border-emerald-200 text-emerald-700 hover:bg-emerald-50 transition cursor-pointer"
                    title={hi ? 'WhatsApp शेयर' : 'Share on WhatsApp'}
                  >
                    <Share2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
        <Pagination page={paperPage.page} totalPages={paperPage.totalPages} total={paperPage.total} onPageChange={paperPage.setPage} />
        </div>
      )}

      {/* In-Browser PDF Preview Modal */}
      {previewPaper && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
          <div className="bg-white rounded-2xl w-full max-w-5xl h-[88vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-navy-900 truncate">
                  {previewPaper.kind === 'solution' ? (hi ? 'उत्तर-कुंजी: ' : 'Solution: ') : ''}
                  {hi && previewPaper.paper.titleHi ? previewPaper.paper.titleHi : previewPaper.paper.title}
                </p>
                <p className="text-[11px] text-slate-500">
                  {previewPaper.paper.classId?.name} • {previewPaper.paper.examYear} • {previewPaper.paper.category}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleDownload(previewPaper.paper, previewPaper.kind)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> {hi ? 'डाउनलोड' : 'Download'}
                </button>
                <button
                  type="button"
                  onClick={closePreview}
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-slate-100 flex items-center justify-center overflow-hidden">
              {previewLoading ? (
                <p className="text-sm text-slate-500 font-medium">{hi ? 'PDF लोड हो रही है...' : 'Loading PDF preview...'}</p>
              ) : previewBlobUrl ? (
                <iframe src={previewBlobUrl} title="PDF Preview" className="w-full h-full border-0" />
              ) : (
                <div className="text-center p-6 space-y-3">
                  <p className="text-sm text-slate-600">{hi ? 'प्रीव्यू उपलब्ध नहीं है, कृपया सीधे डाउनलोड करें।' : 'Preview could not load inline. Please download the PDF directly.'}</p>
                  <button
                    type="button"
                    onClick={() => handleDownload(previewPaper.paper, previewPaper.kind)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-orange-600 text-white text-xs font-bold cursor-pointer"
                  >
                    <Download className="w-4 h-4" /> {hi ? 'PDF डाउनलोड करें' : 'Download PDF'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
