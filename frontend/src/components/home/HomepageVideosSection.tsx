import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Play, ArrowRight, Video, Star, X, Share2 } from 'lucide-react';
import { api } from '../../services/api';
import { useLanguage } from '../../i18n/LanguageContext';

export const HomepageVideosSection: React.FC = () => {
  const { lang } = useLanguage();
  const hi = lang === 'hi';

  const [videos, setVideos] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [selectedClass, setSelectedClass] = useState('ALL');
  const [activeVideo, setActiveVideo] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/public/videos', { params: { featured: 'true', limit: 24 } })
      .then((r) => {
        setVideos(r.data.data?.videos || []);
        setClasses(r.data.data?.classes || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const visible = useMemo(() => {
    const base =
      selectedClass === 'ALL'
        ? videos
        : videos.filter((v) => String(v.classId?._id || v.classId) === selectedClass);
    return base.slice(0, 6);
  }, [videos, selectedClass]);

  const playVideo = (v: any) => {
    setActiveVideo(v);
    api.post(`/public/videos/${v._id}/view`).catch(() => {});
  };

  const shareWa = (v: any) => {
    const title = hi && v.titleHi ? v.titleHi : v.title;
    const msg = hi
      ? `🎥 ${title}\nShikshaSetu स्टडी चैनल पर देखें:\n${v.youtubeUrl}`
      : `🎥 ${title}\nWatch on ShikshaSetu Study Channel:\n${v.youtubeUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <section className="max-w-7xl mx-auto px-4 py-12 dock-safe">
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-50 border border-orange-200 text-orange-700 text-[10px] font-bold uppercase tracking-widest">
              <Video className="w-3 h-3" /> {hi ? 'डिजिटल अध्ययन चैनल' : 'Study Channel Hub'}
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
              {hi ? 'वीडियो लेक्चर्स एवं ' : 'Video Lectures & '}
              <span className="text-orange-600">{hi ? 'परीक्षा टिप्स' : 'Exam Tips'}</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-2xl">
              {hi
                ? 'शिक्षकों द्वारा चुने गए अध्याय-वार YouTube लेक्चर्स, वन-शॉट रिवीज़न और बोर्ड परीक्षा रणनीति वीडियो यहीं देखें।'
                : 'Watch teacher-curated chapter-wise YouTube lectures, one-shot revisions, and exam tips right inside ShikshaSetu.'}
            </p>
          </div>
          <Link
            to="/videos"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-navy-900 hover:bg-orange-600 text-white text-xs sm:text-sm font-bold transition shrink-0"
          >
            {hi ? 'सभी वीडियो देखें' : 'View All Videos'} <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Class Quick Tabs */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedClass('ALL')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
              selectedClass === 'ALL'
                ? 'bg-orange-600 text-white border-orange-600'
                : 'bg-white text-slate-700 border-slate-200 hover:border-orange-300'
            }`}
          >
            {hi ? 'सभी कक्षाएँ' : 'All Classes'}
          </button>
          {classes.map((c) => (
            <button
              key={c._id}
              type="button"
              onClick={() => setSelectedClass(c._id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
                selectedClass === c._id
                  ? 'bg-orange-600 text-white border-orange-600'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-orange-300'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => <div key={i} className="h-56 rounded-2xl bg-slate-100 animate-pulse" />)}
          </div>
        ) : visible.length === 0 ? (
          <div className="rounded-2xl bg-orange-50/40 border border-dashed border-orange-200 p-8 text-center space-y-2">
            <Video className="w-8 h-8 text-orange-400 mx-auto" />
            <p className="text-sm font-bold text-navy-900">
              {hi ? 'जल्द ही वीडियो लेक्चर्स जोड़े जाएंगे' : 'Video Lectures Coming Soon'}
            </p>
            <p className="text-xs text-slate-600 max-w-md mx-auto">
              {hi
                ? 'शिक्षक एवं प्रधानाध्यापक अपने डैशबोर्ड से विषय-वार YouTube लिंक यहाँ जोड़ सकते हैं।'
                : 'Faculty and Headmaster can paste subject-wise YouTube lecture links from their dashboard to feature them here.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {visible.map((v) => (
              <div
                key={v._id}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden hover:border-orange-300 hover:shadow-lg transition flex flex-col group"
              >
                <button
                  type="button"
                  onClick={() => playVideo(v)}
                  className="relative aspect-video bg-slate-900 overflow-hidden cursor-pointer w-full"
                >
                  <img
                    src={`https://img.youtube.com/vi/${v.youtubeId}/hqdefault.jpg`}
                    alt={v.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300 opacity-95"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-navy-900/25 flex items-center justify-center">
                    <div className="w-12 h-12 rounded-full bg-orange-600 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition">
                      <Play className="w-5 h-5 fill-white ml-0.5" />
                    </div>
                  </div>
                  {v.durationLabel && (
                    <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/75 text-white text-[10px] font-bold">
                      {v.durationLabel}
                    </span>
                  )}
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-orange-600 text-white text-[10px] font-bold">
                    {v.category}
                  </span>
                </button>
                <div className="p-4 flex flex-col gap-2 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-bold text-navy-900 line-clamp-2 leading-snug">
                      {hi && v.titleHi ? v.titleHi : v.title}
                    </h3>
                    {v.isRecommended && <Star className="w-4 h-4 fill-amber-400 text-amber-500 shrink-0" />}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {v.classId?.name || (hi ? 'सभी कक्षाएँ' : 'All Classes')} • {v.subjectId?.name || v.chapter}
                  </p>
                  <div className="mt-auto pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                    <span>{v.viewCount || 0} {hi ? 'व्यूज़' : 'views'} • {v.medium}</span>
                    <button
                      type="button"
                      onClick={() => shareWa(v)}
                      className="inline-flex items-center gap-1 text-emerald-700 font-semibold hover:underline cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" /> Share
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Inline YouTube Player Modal */}
      {activeVideo && (
        <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setActiveVideo(null)}>
          <div className="bg-white rounded-2xl w-full max-w-4xl overflow-hidden shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-navy-900 truncate">
                  {hi && activeVideo.titleHi ? activeVideo.titleHi : activeVideo.title}
                </p>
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
    </section>
  );
};
