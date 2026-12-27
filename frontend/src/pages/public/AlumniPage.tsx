import React, { useEffect, useState } from 'react';
import { Award } from 'lucide-react';
import { api } from '../../services/api';
import { resolveMediaUrl } from '../../context/CmsContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { pickLang } from '../../utils/i18nHelpers';
import { Card } from '../../components/ui';

export const AlumniPage: React.FC = () => {
  const { lang } = useLanguage();
  const [items, setItems] = useState<any[]>([]);
  const [category, setCategory] = useState('');
  const [year, setYear] = useState('');

  useEffect(() => {
    api.get('/public/alumni').then((r) => setItems(r.data.data || [])).catch(() => {});
  }, []);

  const years = Array.from(new Set<string>(items.map((x) => x.academicYear).filter(Boolean)));
  const filtered = items.filter((x) => (!category || x.category === category) && (!year || x.academicYear === year));

  return (
    <div>
      <div className="bg-gradient-to-br from-orange-50 via-white to-orange-50/70 border-b border-orange-100 py-12 px-4">
        <div className="max-w-6xl mx-auto dock-safe">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-100 text-orange-700 text-[10px] font-bold uppercase tracking-widest mb-3">
            {lang === 'hi' ? 'गौरव एवं उपलब्धियाँ' : 'School Pride & Excellence'}
          </span>
          <h1 className="text-3xl font-extrabold text-navy-900">
            {lang === 'hi' ? 'पूर्व विद्यार्थी एवं टॉपर सूची' : 'Alumni & Toppers Showcase'}
          </h1>
          <p className="text-sm text-slate-600 mt-1.5">
            {lang === 'hi'
              ? 'केवल सहमति प्राप्त व सत्यापित शैक्षणिक उपलब्धियाँ।'
              : 'Verified achievements published with explicit consent. No private contact details are shown.'}
          </p>
          <div className="orange-accent-bar w-24 rounded-full mt-4" />
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-10 space-y-6 dock-safe">
        <div className="flex flex-wrap gap-2">
          {['', 'Class 10 Topper', 'Class 12 Topper', 'Alumni', 'School Award'].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`px-4 py-2 rounded-full text-xs font-bold border transition cursor-pointer ${
                category === c ? 'bg-orange-600 text-white border-orange-600' : 'bg-white text-slate-700 border-slate-200 hover:border-orange-300'
              }`}
            >
              {c || (lang === 'hi' ? 'सभी' : 'All')}
            </button>
          ))}
          {years.length > 0 && (
            <select value={year} onChange={(e) => setYear(e.target.value)} className="px-3 py-2 rounded-full text-xs font-bold border border-slate-200 bg-white">
              <option value="">{lang === 'hi' ? 'सभी वर्ष' : 'All Years'}</option>
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          )}
        </div>

        {filtered.length === 0 ? (
          <Card className="p-12 text-center text-slate-500 space-y-2">
            <Award className="w-10 h-10 text-orange-300 mx-auto" />
            <p className="text-sm">{lang === 'hi' ? 'अभी कोई प्रकाशित प्रोफ़ाइल उपलब्ध नहीं है।' : 'No published alumni or topper profiles yet.'}</p>
          </Card>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {filtered.map((p) => (
              <Card key={p._id} className="overflow-hidden border-t-4 border-t-orange-500">
                <div className="aspect-[4/3] bg-orange-50 flex items-center justify-center overflow-hidden">
                  {p.photoUrl ? (
                    <img src={resolveMediaUrl(p.photoUrl)} alt={p.fullName} className="w-full h-full object-cover object-top" />
                  ) : (
                    <span className="text-4xl font-extrabold text-orange-400">{p.fullName?.charAt(0)}</span>
                  )}
                </div>
                <div className="p-4 space-y-1.5">
                  <span className="text-[10px] font-bold uppercase text-orange-600">{p.category} • {p.academicYear}</span>
                  <h2 className="font-extrabold text-navy-900 text-base">{p.fullName}</h2>
                  {p.percentage !== null && p.percentage !== undefined && (
                    <p className="text-sm font-extrabold text-emerald-700">{p.percentage}%</p>
                  )}
                  <p className="text-xs font-semibold text-slate-700">{pickLang(p.achievement, p.achievementHi, lang)}</p>
                  {(p.description || p.descriptionHi) && (
                    <p className="text-xs text-slate-500 line-clamp-2">{pickLang(p.description, p.descriptionHi, lang)}</p>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
