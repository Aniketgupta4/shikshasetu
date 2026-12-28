import React, { useEffect, useState } from 'react';
import { Play, Search, Share2, Star, Video, X, Filter } from 'lucide-react';
import { api } from '../../services/api';
import { useLanguage } from '../../i18n/LanguageContext';
import { Card, EmptyState, Pagination, inputCls } from '../../components/ui';
import { useClientPagination } from '../../components/ui/DataExtras';

const CATEGORIES = ['All', 'Lecture', 'One-Shot Revision', 'Exam Tips', 'Practical', 'Motivation', 'Other'];
const MEDIUMS = ['All', 'Hindi', 'English', 'Bilingual'];

export const VideoLecturesPage: React.FC<{ authenticated?: boolean }> = ({ authenticated = false }) => {
  const { lang } = useLanguage();
  const hi = lang === 'hi';

  const [videos, setVideos] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [chapters, setChapters] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const [classId, setClassId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [chapter, setChapter] = useState('All');
  const [category, setCategory] = useState('All');
  const [medium, setMedium] = useState('All');
  const [search, setSearch] = useState('');
  const [activeVideo, setActiveVideo] = useState<any | null>(null);

  useEffect(() => {
    setLoading(true);
    const params: any = {};
    if (classId) params.classId = classId;
    if (subjectId) params.subjectId = subjectId;
    if (chapter !== 'All') params.chapter = chapter;
    if (category !== 'All') params.category = category;
    if (medium !== 'All') params.medium = medium;
    if (search.trim()) params.search = search.trim();

    if (authenticated) {
      Promise.all([
        api.get('/videos', { params }),
        api.get('/academic/classes'),
        api.get('/academic/subjects'),
      ])
        .then(([vr, cr, sr]) => {
          const list = vr.data.data || [];
          setVideos(list);
          setClasses(cr.data.data || []);
          setSubjects(sr.data.data || []);
          setChapters(Array.from(new Set(list.map((x: any) => x.chapter).filter(Boolean))) as string[]);
        })
        .finally(() => setLoading(false));
    } else {
      api
        .get('/public/videos', { params })
        .then((r) => {
          setVideos(r.data.data?.videos || []);
          setClasses(r.data.data?.classes || []);
          setSubjects(r.data.data?.subjects || []);
          setChapters(r.data.data?.chapters || []);
        })
        .finally(() => setLoading(false));
    }
  }, [authenticated, classId, subjectId, chapter, category, medium, search]);

  const vidPage = useClientPagination(videos, 12);

  const playVideo = (v: any) => {
    setActiveVideo(v);
    api.post(`/public/videos/${v._id}/view`).catch(() => {});
  };

  const shareWa = (v: any) => {
    const title = hi && v.titleHi ? v.titleHi : v.title;
    const msg = hi
      ? `🎥 ${title}\nShikshaSetu स्टडी चैनल:\n${v.youtubeUrl}`
      : `🎥 ${title}\nShikshaSetu Study Channel:\n${v.youtubeUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className={authenticated ? 'space-y-5' : 'max-w-7xl mx-auto px-4 py-10 space-y-6 dock-safe'}>
      <div className="bg-gradient-to-r from-navy-900 to-[#16365e] rounded-3xl p-6 sm:p-8 text-white relative overflow-hidden">
        <div className="absolute -right-20 -bottom-20 w-64 h-64 rounded-full bg-orange-500/20 blur-3xl pointer-events-none" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-500/25 border border-orange-400/40 text-orange-200 text-[10px] font-bold uppercase tracking-widest">
              <Video className="w-3.5 h-3.5" /> {hi ? 'डिजिटल अध्ययन चैनल' : 'Public Video Lectures Hub'}
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold">
              {hi ? 'वीडियो लेक्चर्स व ' : 'Video Lectures & '}
              <span className="text-orange-400">{hi ? 'रिवीज़न कक्षाएँ' : 'Exam Prep Videos'}</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
              {hi
                ? 'कक्षा, विषय और अध्याय के अनुसार शिक्षकों द्वारा चुने गए YouTube वीडियो लेक्चर्स खोजें और सीधे वेबसाइट पर देखें।'
                : 'Filter curated YouTube lectures by class, subject, chapter, and medium — watch directly without leaving ShikshaSetu.'}
            </p>
          </div>
          <div className="px-4 py-2.5 rounded-2xl bg-white/10 border border-white/15 text-center">
            <p className="text-2xl font-extrabold text-orange-300">{videos.length}</p>
            <p className="text-[11px] text-slate-200 font-semibold">{hi ? 'उपलब्ध वीडियो' : 'Videos'}</p>
          </div>
        </div>
      </div>

      <Card className="p-4 space-y-3">
        <div className="flex items-center justify-between text-xs font-bold text-slate-600">
          <span className="inline-flex items-center gap-1.5"><Filter className="w-3.5 h-3.5 text-orange-600" /> {hi ? 'फ़िल्टर' : 'Filter Videos'}</span>
          <button
            type="button"
            onClick={() => { setClassId(''); setSubjectId(''); setChapter('All'); setCategory('All'); setMedium('All'); setSearch(''); }}
            className="text-orange-600 hover:underline cursor-pointer"
          >
            {hi ? 'रीसेट करें' : 'Reset'}
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input className={`${inputCls} pl-9`} value={search} onChange={(e) => setSearch(e.target.value)} placeholder={hi ? 'वीडियो या अध्याय खोजें...' : 'Search video or chapter...'} />
          </div>
          <select className={inputCls} value={classId} onChange={(e) => setClassId(e.target.value)}>
            <option value="">{hi ? 'सभी कक्षाएँ' : 'All Classes'}</option>
            {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </select>
          <select className={inputCls} value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
            <option value="">{hi ? 'सभी विषय' : 'All Subjects'}</option>
            {subjects.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
          </select>
          <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value)}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c === 'All' ? (hi ? 'सभी प्रकार' : 'All Types') : c}</option>)}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <select className={inputCls} value={chapter} onChange={(e) => setChapter(e.target.value)}>
              <option value="All">{hi ? 'अध्याय' : 'Chapter'}</option>
              {chapters.map((ch) => <option key={ch} value={ch}>{ch}</option>)}
            </select>
            <select className={inputCls} value={medium} onChange={(e) => setMedium(e.target.value)}>
              {MEDIUMS.map((m) => <option key={m} value={m}>{m === 'All' ? (hi ? 'माध्यम' : 'Medium') : m}</option>)}
            </select>
          </div>
        </div>
      </Card>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((i) => <div key={i} className="h-56 rounded-2xl bg-slate-100 animate-pulse" />)}
        </div>
      ) : videos.length === 0 ? (
        <Card><EmptyState title={hi ? 'कोई वीडियो नहीं मिला' : 'No video lectures found'} /></Card>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {vidPage.pageItems.map((v) => (
              <Card key={v._id} className="overflow-hidden flex flex-col group hover:border-orange-300 hover:shadow-lg transition">
                <button type="button" onClick={() => playVideo(v)} className="relative aspect-video bg-slate-900 overflow-hidden cursor-pointer w-full">
                  <img src={`https://img.youtube.com/vi/${v.youtubeId}/hqdefault.jpg`} alt={v.title} className="w-full h-full object-cover group-hover:scale-105 transition duration-300" loading="lazy" />
                  <div className="absolute inset-0 bg-navy-900/25 flex items-center justify-center">
                    <div className="w-12 h-12 rounded-full bg-orange-600 text-white flex items-center justify-center shadow-lg">
                      <Play className="w-5 h-5 fill-white ml-0.5" />
                    </div>
                  </div>
                  {v.durationLabel && <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/75 text-white text-[10px] font-bold">{v.durationLabel}</span>}
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-orange-600 text-white text-[10px] font-bold">{v.category}</span>
                </button>
                <div className="p-4 flex flex-col gap-2 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-sm font-bold text-navy-900 line-clamp-2">{hi && v.titleHi ? v.titleHi : v.title}</h2>
                    {v.isRecommended && <Star className="w-4 h-4 fill-amber-400 text-amber-500 shrink-0" />}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {v.classId?.name || (hi ? 'सभी कक्षाएँ' : 'All Classes')} • {v.subjectId?.name || '-'} • {v.chapter}
                  </p>
                  {v.description && <p className="text-xs text-slate-600 line-clamp-2">{v.description}</p>}
                  <div className="mt-auto pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                    <span>{v.viewCount || 0} {hi ? 'व्यूज़' : 'views'} • {v.medium}</span>
                    <button type="button" onClick={() => shareWa(v)} className="inline-flex items-center gap-1 text-emerald-700 font-semibold hover:underline cursor-pointer">
                      <Share2 className="w-3.5 h-3.5" /> WhatsApp
                    </button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
          <Pagination page={vidPage.page} totalPages={vidPage.totalPages} total={vidPage.total} onPageChange={vidPage.setPage} />
        </div>
      )}

      {activeVideo && (
        <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setActiveVideo(null)}>
          <div className="bg-white rounded-2xl w-full max-w-4xl overflow-hidden shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-navy-900 truncate">{hi && activeVideo.titleHi ? activeVideo.titleHi : activeVideo.title}</p>
                <p className="text-[11px] text-slate-500">{activeVideo.chapter} • {activeVideo.category}</p>
              </div>
              <button type="button" onClick={() => setActiveVideo(null)} className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="aspect-video bg-black">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${activeVideo.youtubeId}?autoplay=1`}
                title={activeVideo.title}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
