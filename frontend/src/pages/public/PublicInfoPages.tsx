import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, getApiError } from '../../services/api';
import { useCms, resolveMediaUrl } from '../../context/CmsContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { pickLang } from '../../utils/i18nHelpers';
import { useToast } from '../../components/ui/Toast';
import { Button, Card, Field, inputCls, StatusBadge } from '../../components/ui';
import { formatDate } from '../../utils/format';
import {
  CheckCircle2,
  MapPin,
  Phone,
  Mail,
  Clock,
  Search,
  Calendar as CalIcon,
  FileText,
  Pin,
  MessageCircle,
  Image as ImageIcon,
} from 'lucide-react';

const PageBanner: React.FC<{ title: string; subtitle?: string; eyebrow?: string }> = ({ title, subtitle, eyebrow }) => (
  <div className="bg-gradient-to-br from-orange-50 via-white to-orange-50/70 border-b border-orange-100 py-12 px-4">
    <div className="max-w-7xl mx-auto dock-safe">
      {eyebrow && (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-100 text-orange-700 text-[10px] font-bold uppercase tracking-widest mb-3">
          <span className="w-1.5 h-1.5 rounded-full bg-orange-500" /> {eyebrow}
        </span>
      )}
      <h1 className="text-3xl sm:text-4xl font-extrabold text-navy-900 tracking-tight">{title}</h1>
      {subtitle && <p className="text-sm sm:text-base text-slate-600 mt-2 max-w-2xl leading-relaxed">{subtitle}</p>}
      <div className="orange-accent-bar w-24 rounded-full mt-4" />
    </div>
  </div>
);

export const AboutPage: React.FC = () => {
  const { data } = useCms();
  const { lang, tr } = useLanguage();
  const s = data?.school;
  const hp = data?.homepage;
  return (
    <div>
      <PageBanner
        eyebrow={lang === 'hi' ? 'संस्थान' : 'Institution'}
        title={pickLang(s?.name, s?.nameHi, lang) || tr('nav.About School')}
        subtitle={pickLang(s?.tagline, s?.taglineHi, lang)}
      />
      <div className="max-w-6xl mx-auto px-4 py-12 space-y-8 dock-safe">
        <Card className="overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {hp?.whoWeAreImageUrl && (
            <div className="lg:col-span-5 min-h-[260px] bg-slate-100">
              <img src={resolveMediaUrl(hp.whoWeAreImageUrl)} alt={pickLang(s?.name, s?.nameHi, lang)} className="w-full h-full object-cover" />
            </div>
          )}
          <div className={`${hp?.whoWeAreImageUrl ? 'lg:col-span-7' : 'lg:col-span-12'} p-7 sm:p-9 space-y-5`}>
            <h2 className="text-2xl font-extrabold text-navy-900">{lang === 'hi' ? 'विद्यालय का इतिहास और परिचय' : 'Our History & Background'}</h2>
            <p className="text-sm text-slate-700 leading-relaxed">{pickLang(hp?.aboutHistory || hp?.whoWeAreText || s?.aboutText, hp?.aboutHistoryHi || hp?.whoWeAreTextHi, lang)}</p>
            <div className="grid sm:grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-2xl bg-orange-50 border border-orange-100">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-orange-700 mb-1.5">{lang === 'hi' ? 'दृष्टिकोण (विज़न)' : 'Vision'}</h3>
                <p className="text-xs text-slate-700 leading-relaxed">{pickLang(hp?.aboutVision || s?.vision, hp?.aboutVisionHi, lang)}</p>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-navy-900 mb-1.5">{lang === 'hi' ? 'उद्देश्य (मिशन)' : 'Mission'}</h3>
                <p className="text-xs text-slate-700 leading-relaxed">{pickLang(hp?.aboutMission || s?.mission, hp?.aboutMissionHi, lang)}</p>
              </div>
            </div>
            <div className="grid sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100 text-xs">
              <div><strong className="text-orange-600 block uppercase tracking-wide text-[10px]">{lang === 'hi' ? 'विद्यालय कोड' : 'School Code'}</strong><span className="font-bold text-navy-900 text-sm">{s?.code}</span></div>
              <div><strong className="text-orange-600 block uppercase tracking-wide text-[10px]">{lang === 'hi' ? 'स्थापना वर्ष' : 'Established'}</strong><span className="font-bold text-navy-900 text-sm">{s?.establishedYear}</span></div>
              <div><strong className="text-orange-600 block uppercase tracking-wide text-[10px]">{lang === 'hi' ? 'पंजीकरण' : 'Registration'}</strong><span className="font-semibold text-navy-900">{hp?.registrationDetails || s?.board}</span></div>
            </div>
          </div>
        </Card>

        <div className="grid md:grid-cols-3 gap-5">
          {[
            [lang === 'hi' ? 'मुख्य उद्देश्य' : 'Objectives', pickLang(hp?.aboutObjectives, hp?.aboutObjectivesHi, lang)],
            [lang === 'hi' ? 'भवन व व्यवस्था' : 'Infrastructure', pickLang(hp?.aboutInfrastructure, hp?.aboutInfrastructureHi, lang)],
            [lang === 'hi' ? 'शैक्षणिक व्यवस्था' : 'Academics', pickLang(hp?.aboutAcademics, hp?.aboutAcademicsHi, lang)],
          ].map(([title, body]) => body ? (
            <Card key={String(title)} className="p-6 space-y-2 border-t-4 border-t-orange-500">
              <h3 className="font-extrabold text-navy-900 text-base">{title}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{body}</p>
            </Card>
          ) : null)}
        </div>
      </div>
    </div>
  );
};

export const HeadmasterMessagePage: React.FC = () => {
  const { data } = useCms();
  const { lang } = useLanguage();
  const p = data?.principal;
  return (
    <div>
      <PageBanner
        eyebrow={pickLang(p?.eyebrow, p?.eyebrowHi, lang) || (lang === 'hi' ? 'विद्यालय नेतृत्व' : 'School Leadership')}
        title={lang === 'hi' ? 'प्रधानाचार्य का संदेश' : `${p?.designation || 'Principal'}'s Message`}
        subtitle={lang === 'hi' ? 'अनुशासित शिक्षा और पारदर्शी विद्यालय प्रशासन के लिए प्रतिबद्ध नेतृत्व।' : 'Dedicated leadership focused on disciplined learning and transparent school administration.'}
      />
      <div className="max-w-5xl mx-auto px-4 py-12 dock-safe">
        <Card className="overflow-hidden grid grid-cols-1 md:grid-cols-12">
          <div className="md:col-span-4 bg-orange-50 min-h-[280px] flex items-center justify-center">
            {p?.photoUrl ? (
              <img src={resolveMediaUrl(p.photoUrl)} alt={pickLang(p.fullName, p.fullNameHi, lang)} className="w-full h-full object-cover object-top" />
            ) : (
              <span className="text-5xl font-extrabold text-orange-400">{p?.fullName?.charAt(0) || 'P'}</span>
            )}
          </div>
          <div className="md:col-span-8 p-7 sm:p-10 space-y-5 flex flex-col justify-center">
            <div className="border-b border-orange-100 pb-4">
              <h2 className="text-2xl font-extrabold text-navy-900">{pickLang(p?.fullName, p?.fullNameHi, lang)}</h2>
              <p className="text-sm font-bold text-orange-600 mt-0.5">{pickLang(p?.designation, p?.designationHi, lang)}</p>
              <p className="text-xs text-slate-500 mt-0.5">{p?.qualification}</p>
            </div>
            {(p?.shortBio || p?.shortBioHi) && <p className="text-sm text-slate-600 font-medium">{pickLang(p?.shortBio, p?.shortBioHi, lang)}</p>}
            <blockquote className="text-base text-slate-700 leading-8 whitespace-pre-line border-l-4 border-orange-500 pl-5 italic bg-orange-50/40 py-4 pr-4 rounded-r-xl">
              "{pickLang(p?.welcomeMessage, p?.welcomeMessageHi, lang)}"
            </blockquote>
            {p?.signatureUrl && (
              <img src={resolveMediaUrl(p.signatureUrl)} alt="Authorized Signature" className="h-12 object-contain self-start" />
            )}
            <p className="text-sm font-bold text-navy-900">— {pickLang(p?.fullName, p?.fullNameHi, lang)}</p>
          </div>
        </Card>
      </div>
    </div>
  );
};

export const FacultyPage: React.FC = () => {
  const { data } = useCms();
  const { lang } = useLanguage();
  const faculty = data?.faculty || [];
  return (
    <div>
      <PageBanner
        eyebrow={lang === 'hi' ? 'हमारे शिक्षक' : 'Our Educators'}
        title={lang === 'hi' ? 'शिक्षक वृंद' : 'Faculty & Teachers'}
        subtitle={lang === 'hi' ? 'कक्षा 9 से 12 तक सभी संकायों में अनुभवी विषय शिक्षक।' : 'Experienced subject specialists guiding Classes 9 to 12 across all streams.'}
      />
      <div className="max-w-7xl mx-auto px-4 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 dock-safe">
        {faculty.length === 0 && (
          <Card className="sm:col-span-2 lg:col-span-4 p-10 text-center text-sm text-slate-500">
            {lang === 'hi' ? 'अभी कोई शिक्षक प्रोफ़ाइल प्रकाशित नहीं हुई है।' : 'No faculty profiles published yet.'}
          </Card>
        )}
        {faculty.map((f: any) => (
          <Card key={f._id} className="overflow-hidden hover:border-orange-300 hover:shadow-md transition flex flex-col">
            <div className="aspect-[4/3] bg-orange-50 flex items-center justify-center overflow-hidden">
              {f.photoUrl ? (
                <img src={resolveMediaUrl(f.photoUrl)} alt={f.fullName} className="w-full h-full object-cover object-top" />
              ) : (
                <div className="w-20 h-20 rounded-full bg-white border-2 border-orange-300 flex items-center justify-center text-3xl font-extrabold text-orange-600">
                  {f.fullName?.split(' ').slice(-1)[0]?.[0] || 'F'}
                </div>
              )}
            </div>
            <div className="p-5 flex-1 flex flex-col gap-2">
              <p className="font-extrabold text-navy-900 text-base">{f.fullName}</p>
              <p className="text-xs font-bold text-orange-600">{pickLang(f.designation, f.designationHi, lang)}</p>
              <div className="text-xs text-slate-600 space-y-1 pt-2 border-t border-slate-100 mt-auto">
                <p><strong>{lang === 'hi' ? 'विषय:' : 'Subject:'}</strong> {pickLang(f.subject, f.subjectHi, lang)}</p>
                {f.qualification && <p><strong>{lang === 'hi' ? 'योग्यता:' : 'Qualification:'}</strong> {f.qualification}</p>}
                {f.experience && <p><strong>{lang === 'hi' ? 'अनुभव:' : 'Experience:'}</strong> {f.experience}</p>}
                {f.showContact && f.email && <p><strong>{lang === 'hi' ? 'ईमेल:' : 'Email:'}</strong> {f.email}</p>}
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};

export const ClassesFacilitiesPage: React.FC = () => {
  const { data } = useCms();
  const { lang } = useLanguage();
  const classes = data?.classes || [];
  const facilities = data?.facilities || [];
  return (
    <div>
      <PageBanner
        eyebrow={lang === 'hi' ? 'शिक्षा और परिसर' : 'Academics & Campus'}
        title={lang === 'hi' ? 'कक्षाएँ, संकाय और सुविधाएँ' : 'Classes, Streams & Facilities'}
        subtitle={lang === 'hi' ? 'आधुनिक प्रयोगशालाएँ, स्मार्ट कक्षाएँ, पुस्तकालय और खेल सुविधाएँ।' : 'Modern laboratories, smart classrooms, library, and sports facilities supporting holistic growth.'}
      />
      <div className="max-w-7xl mx-auto px-4 py-12 space-y-12 dock-safe">
        <div>
          <h2 className="text-2xl font-extrabold text-navy-900 mb-5">{lang === 'hi' ? 'कक्षाएँ (9 – 12)' : 'Academic Classes (IX – XII)'}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {classes.map((c: any) => (
              <Card key={c._id} className="p-6 border-t-4 border-t-orange-500">
                <h3 className="text-xl font-extrabold text-navy-900">{c.name}</h3>
                <p className="text-xs text-slate-600 mt-1.5">{c.description}</p>
                <div className="flex flex-wrap gap-1.5 mt-4">
                  {(c.streams || ['General']).map((st: string) => (
                    <span key={st} className="px-2.5 py-0.5 rounded-full bg-orange-50 border border-orange-200 text-orange-700 text-xs font-bold">
                      {lang === 'hi' ? (st === 'Science' ? 'विज्ञान' : st === 'Commerce' ? 'वाणिज्य' : st === 'Arts' ? 'कला' : st === 'General' ? 'सामान्य' : st) : st}
                    </span>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        </div>
        <div>
          <h2 className="text-2xl font-extrabold text-navy-900 mb-5">{lang === 'hi' ? 'विद्यालय सुविधाएँ' : 'School Facilities'}</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {facilities.map((fac: any) => (
              <Card key={fac._id} className="overflow-hidden hover:border-orange-300 transition">
                {fac.imageUrl && (
                  <div className="aspect-[16/10] bg-slate-100 overflow-hidden">
                    <img src={resolveMediaUrl(fac.imageUrl)} alt={pickLang(fac.title, fac.titleHi, lang)} className="w-full h-full object-cover" />
                  </div>
                )}
                <div className="p-5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-orange-600">{pickLang(fac.category, fac.categoryHi, lang)}</span>
                  <h3 className="font-extrabold text-navy-900 text-base mt-0.5">{pickLang(fac.title, fac.titleHi, lang)}</h3>
                  <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed">{pickLang(fac.description, fac.descriptionHi, lang)}</p>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const GalleryPage: React.FC = () => {
  const { data } = useCms();
  const { lang, tr } = useLanguage();
  const gallery = data?.gallery || [];
  const categories = ['All', ...Array.from(new Set<string>(gallery.map((g: any) => g.category).filter(Boolean)))];
  const [cat, setCat] = useState('All');
  const filtered = cat === 'All' ? gallery : gallery.filter((g: any) => g.category === cat);

  return (
    <div>
      <PageBanner
        eyebrow={tr('campusMoments')}
        title={tr('photoGallery')}
        subtitle={lang === 'hi' ? 'कक्षाओं, प्रयोगशालाओं, कार्यक्रमों और विद्यालय परिसर की झलकियाँ।' : 'Moments from classrooms, laboratories, events, and campus activities.'}
      />
      <div className="max-w-7xl mx-auto px-4 py-12 space-y-6 dock-safe">
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
              className={`px-4 py-2 rounded-full text-xs font-bold border transition cursor-pointer ${
                cat === c ? 'bg-orange-600 text-white border-orange-600' : 'bg-white text-slate-700 border-slate-200 hover:border-orange-300'
              }`}
            >
              {c === 'All' ? tr('all') : c}
            </button>
          ))}
        </div>
        {filtered.length === 0 ? (
          <Card className="p-12 text-center text-slate-500">
            <ImageIcon className="w-8 h-8 mx-auto mb-2 text-orange-300" />
            {tr('noRecords')}
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((g: any) => (
              <Card key={g._id} className="overflow-hidden group hover:border-orange-300 hover:shadow-md transition">
                <div className="aspect-[16/10] overflow-hidden bg-slate-100">
                  <img src={resolveMediaUrl(g.imageUrl)} alt={pickLang(g.title, g.titleHi, lang)} className="w-full h-full object-cover group-hover:scale-105 transition duration-300" />
                </div>
                <div className="p-4">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-orange-600">{pickLang(g.category, g.categoryHi, lang)}</span>
                  <h2 className="font-bold text-navy-900 text-sm mt-0.5">{pickLang(g.title, g.titleHi, lang)}</h2>
                  {(g.description || g.descriptionHi) && <p className="text-xs text-slate-600 mt-1">{pickLang(g.description, g.descriptionHi, lang)}</p>}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const AdmissionGuidelinesPage: React.FC = () => {
  const { data } = useCms();
  const { tr, lang } = useLanguage();
  const win = data?.admissionWindow;
  const reqDocs = win?.requiredDocuments?.length
    ? win.requiredDocuments
    : data?.school?.settings?.requiredDocuments || [];
  const canApply = win?.canSubmitNew !== false;
  const steps = lang === 'hi'
    ? [
        'वर्तमान शैक्षणिक सत्र और इच्छित कक्षा (9, 10, 11 या 12) चुनें। कक्षा 11 व 12 के लिए संकाय (विज्ञान, वाणिज्य या कला) चुनें।',
        'विद्यार्थी, अभिभावक और पिछले विद्यालय की जानकारी सही-सही भरें।',
        'आवश्यक दस्तावेज़ों की साफ़ फ़ोटो या PDF (अधिकतम 5 MB) अपलोड करें।',
        'जानकारी जाँचकर फ़ॉर्म जमा करें और अपनी यूनिक आवेदन संख्या (Application ID) संभालकर रखें।',
        'आवेदन संख्या और मोबाइल नंबर से दस्तावेज़ सत्यापन व स्थिति की ऑनलाइन जाँच करें।',
        'स्वीकृति के बाद विद्यालय प्रशासन प्रवेश पूरा करके विद्यार्थी आईडी जारी करेगा।',
      ]
    : [
        'Select the current academic session and desired class (9, 10, 11, or 12). Choose Science, Commerce, or Arts stream for Classes 11 & 12.',
        'Complete student, parent/guardian, and previous school academic details accurately.',
        'Upload clear scanned copies or photos of required documents in PDF, JPG, PNG, or WebP format (max 5MB per file).',
        'Review details and submit to receive your unique Application ID.',
        'Track document verification and approval status online using your Application ID and mobile number.',
        'Once approved, the school administration completes formal enrollment and generates a Student ID.',
      ];
  return (
    <div>
      <PageBanner
        eyebrow={win?.sessionName ? `${tr('sessionLabel')} ${win.sessionName}` : tr('admission.sectionBadge')}
        title={tr('admission.guidelinesBtn')}
        subtitle={lang === 'hi' ? 'सरल, पारदर्शी और मोबाइल-फ्रेंडली ऑनलाइन प्रवेश प्रक्रिया।' : 'Simple, transparent, and paperless online admission workflow.'}
      />
      <div className="max-w-5xl mx-auto px-4 py-12 space-y-6 dock-safe">
        {win && (
          <Card className="p-6 border-orange-200 bg-orange-50/40 space-y-2">
            <p className="text-xs font-extrabold uppercase tracking-wider text-orange-700">
              {tr(`admission.statusLabels.${win.status}`, win.status)}
            </p>
            {(lang === 'hi' ? win.guidelinesHi || win.guidelines : win.guidelines) && (
              <p className="text-sm text-slate-700">{lang === 'hi' ? win.guidelinesHi || win.guidelines : win.guidelines}</p>
            )}
            {(lang === 'hi' ? win.eligibilityCriteriaHi || win.eligibilityCriteria : win.eligibilityCriteria) && (
              <p className="text-xs text-slate-600">
                <strong>{lang === 'hi' ? 'पात्रता:' : 'Eligibility:'}</strong>{' '}
                {lang === 'hi' ? win.eligibilityCriteriaHi || win.eligibilityCriteria : win.eligibilityCriteria}
              </p>
            )}
          </Card>
        )}
        <Card className="p-7">
          <h2 className="text-lg font-extrabold text-navy-900 mb-4">{lang === 'hi' ? 'आवेदन करने के आसान चरण' : 'Step-by-Step Process'}</h2>
          <ol className="space-y-3">
            {steps.map((st, idx) => (
              <li key={idx} className="flex items-start gap-3 text-sm text-slate-700">
                <span className="w-7 h-7 rounded-full bg-orange-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">{idx + 1}</span>
                <span className="pt-0.5">{st}</span>
              </li>
            ))}
          </ol>
        </Card>
        <Card className="p-7">
          <h2 className="text-lg font-extrabold text-navy-900 mb-4">{tr('admission.requiredDocs')}</h2>
          <ul className="grid sm:grid-cols-2 gap-3">
            {reqDocs.map((d: any, idx: number) => (
              <li key={d.key || idx} className="flex items-center gap-2.5 text-sm text-slate-700 p-3.5 rounded-xl bg-orange-50/60 border border-orange-100">
                <CheckCircle2 className={`w-4 h-4 shrink-0 ${d.required ? 'text-orange-600' : 'text-slate-400'}`} />
                <span>
                  {lang === 'hi' ? d.labelHi || d.label : d.label}{' '}
                  <span className="text-xs text-slate-500">
                    ({d.required ? (lang === 'hi' ? 'अनिवार्य' : 'Required') : (lang === 'hi' ? 'वैकल्पिक' : 'Optional')})
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap gap-3">
            {canApply && (
              <Link to="/online-admission"><Button size="lg">{tr('admission.applyBtn')} →</Button></Link>
            )}
            <Link to="/track-application"><Button size="lg" variant="outline">{tr('admission.trackBtn')}</Button></Link>
          </div>
        </Card>
      </div>
    </div>
  );
};

export const PublicNoticesPage: React.FC = () => {
  const { data } = useCms();
  const { lang, tr } = useLanguage();
  const notices = data?.notices || [];
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');

  const filtered = notices.filter((n: any) => {
    const matchCat = !category || n.category === category;
    const matchSearch = !search || `${n.title} ${n.titleHi || ''} ${n.content} ${n.contentHi || ''}`.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  return (
    <div>
      <PageBanner
        eyebrow={lang === 'hi' ? 'घोषणाएँ' : 'Announcements'}
        title={tr('nav.Notice Board')}
        subtitle={lang === 'hi' ? 'नवीनतम परिपत्र, प्रवेश सूचना, परीक्षा तिथि और अवकाश जानकारी।' : 'Latest circulars, admission alerts, exam schedules, and holiday notices.'}
      />
      <div className="max-w-5xl mx-auto px-4 py-12 space-y-5 dock-safe">
        <search>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={tr('search')} className={`${inputCls} pl-10`} />
            </div>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className={`${inputCls} sm:w-56`}>
              <option value="">{tr('all')}</option>
              {['General Announcement', 'Admission Notice', 'Examination Notice', 'Holiday Notice', 'Result Announcement', 'Events', 'Important Instructions'].map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
        </search>

        <div className="space-y-4">
          {filtered.map((n: any) => (
            <Card key={n._id} className="p-6 hover:border-orange-300 transition">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-orange-50 border border-orange-200 text-orange-700 text-xs font-bold">{n.category}</span>
                  {n.isPinned && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-navy-900 text-white text-[11px] font-bold">
                      <Pin className="w-3 h-3 text-orange-400" /> {lang === 'hi' ? 'प्रमुख' : 'Pinned'}
                    </span>
                  )}
                </div>
                <span className="text-xs font-medium text-slate-500">{formatDate(n.publishDate)}</span>
              </div>
              <h2 className="text-base font-extrabold text-navy-900">{pickLang(n.title, n.titleHi, lang)}</h2>
              <p className="text-sm text-slate-700 mt-1.5 leading-relaxed">{pickLang(n.content, n.contentHi, lang)}</p>
            </Card>
          ))}
          {filtered.length === 0 && (
            <Card className="p-10 text-center text-sm text-slate-500">
              <FileText className="w-8 h-8 mx-auto mb-2 text-orange-300" /> {tr('noRecords')}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};

export const PublicCalendarPage: React.FC = () => {
  const { data } = useCms();
  const { lang, tr } = useLanguage();
  const events = data?.events || [];
  const [type, setType] = useState('');
  const filtered = type ? events.filter((e: any) => e.eventType === type) : events;
  const typeLabel: Record<string, string> = {
    '': tr('all'),
    Holiday: lang === 'hi' ? 'अवकाश' : 'Holiday',
    Exam: lang === 'hi' ? 'परीक्षा' : 'Exam',
    Admission: lang === 'hi' ? 'प्रवेश' : 'Admission',
    PTM: lang === 'hi' ? 'बैठक (PTM)' : 'PTM',
    Event: lang === 'hi' ? 'कार्यक्रम' : 'Event',
    Deadline: lang === 'hi' ? 'अंतिम तिथि' : 'Deadline',
  };

  return (
    <div>
      <PageBanner
        eyebrow={lang === 'hi' ? 'समय-सारिणी' : 'Schedule'}
        title={tr('nav.School Calendar')}
        subtitle={lang === 'hi' ? 'अवकाश, परीक्षाएँ, अभिभावक बैठकें और विद्यालय कार्यक्रम।' : 'Holidays, examinations, PTMs, deadlines, and school activities.'}
      />
      <div className="max-w-5xl mx-auto px-4 py-12 space-y-5 dock-safe">
        <div className="flex flex-wrap gap-2">
          {['', 'Holiday', 'Exam', 'Admission', 'PTM', 'Event', 'Deadline'].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setType(t)}
              className={`px-4 py-2 rounded-full text-xs font-bold border transition cursor-pointer ${
                type === t ? 'bg-orange-600 text-white border-orange-600' : 'bg-white text-slate-700 border-slate-200 hover:border-orange-300'
              }`}
            >
              {typeLabel[t] || t}
            </button>
          ))}
        </div>
        <div className="space-y-3">
          {filtered.length === 0 && (
            <Card className="p-10 text-center text-sm text-slate-500">{tr('noRecords')}</Card>
          )}
          {filtered.map((ev: any) => (
            <Card key={ev._id} className="p-4 sm:p-5 flex items-start gap-4 hover:border-orange-300 transition">
              <div className={`w-14 h-14 rounded-2xl flex flex-col items-center justify-center shrink-0 text-white ${ev.isHoliday ? 'bg-red-600' : 'bg-orange-600'}`}>
                <span className="text-[10px] font-bold uppercase opacity-90">{new Date(ev.startDate).toLocaleString(lang === 'hi' ? 'hi-IN' : 'en-IN', { month: 'short' })}</span>
                <span className="text-xl font-extrabold leading-none">{new Date(ev.startDate).getDate()}</span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-bold text-navy-900 text-sm">{pickLang(ev.title, ev.titleHi, lang)}</h2>
                  <StatusBadge status={typeLabel[ev.eventType] || ev.eventType} />
                </div>
                <p className="text-xs text-slate-600 mt-1">{pickLang(ev.description, ev.descriptionHi, lang)}</p>
                <p className="text-[11px] text-slate-500 mt-1.5 flex items-center gap-1">
                  <CalIcon className="w-3 h-3 text-orange-500" /> {formatDate(ev.startDate)} • {ev.location}
                </p>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
};

export const ContactPage: React.FC = () => {
  const { data } = useCms();
  const { lang, tr } = useLanguage();
  const c = data?.contact || data?.school || {};
  const toast = useToast();
  const [form, setForm] = useState({ name: '', email: '', phone: '', subject: '', message: '' });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/public/contact', form);
      toast.success(tr('messageSent'));
      setForm({ name: '', email: '', phone: '', subject: '', message: '' });
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageBanner
        eyebrow={lang === 'hi' ? 'संपर्क सूत्र' : 'Reach Out'}
        title={tr('contactUs')}
        subtitle={lang === 'hi' ? 'प्रवेश, प्रमाणपत्र या अन्य जानकारी के लिए विद्यालय कार्यालय से संपर्क करें।' : 'Visit or message our school office for admissions, certificates, or general queries.'}
      />
      <div className="max-w-6xl mx-auto px-4 py-12 grid grid-cols-1 md:grid-cols-12 gap-6 dock-safe">
        <Card className="md:col-span-5 p-7 space-y-5 border-t-4 border-t-orange-500">
          <h2 className="text-lg font-extrabold text-navy-900">{lang === 'hi' ? 'विद्यालय कार्यालय का विवरण' : 'School Office Details'}</h2>
          <div className="space-y-4 text-sm text-slate-700">
            <div className="flex items-start gap-3"><MapPin className="w-5 h-5 text-orange-600 shrink-0 mt-0.5" /><div><strong className="text-navy-900">{tr('address')}</strong><p className="text-xs mt-0.5">{pickLang(c.address, c.addressHi, lang)}</p></div></div>
            <div className="flex items-start gap-3"><Phone className="w-5 h-5 text-orange-600 shrink-0 mt-0.5" /><div><strong className="text-navy-900">{tr('phone')}</strong><p className="text-xs mt-0.5">{c.phone}</p></div></div>
            {c.whatsapp && <div className="flex items-start gap-3"><MessageCircle className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" /><div><strong className="text-navy-900">WhatsApp</strong><p className="text-xs mt-0.5">{c.whatsapp}</p></div></div>}
            <div className="flex items-start gap-3"><Mail className="w-5 h-5 text-orange-600 shrink-0 mt-0.5" /><div><strong className="text-navy-900">{tr('email')}</strong><p className="text-xs mt-0.5">{c.email}</p></div></div>
            <div className="flex items-start gap-3"><Clock className="w-5 h-5 text-orange-600 shrink-0 mt-0.5" /><div><strong className="text-navy-900">{tr('openingHours')}</strong><p className="text-xs mt-0.5">{pickLang(c.openingHours || c.officeHours, c.openingHoursHi, lang)}</p></div></div>
          </div>
          {c.mapEmbedUrl && (
            <iframe src={c.mapEmbedUrl} title="School Location Map" className="w-full h-48 rounded-xl border border-slate-200 mt-4" loading="lazy" />
          )}
        </Card>

        <Card className="md:col-span-7 p-7">
          <h2 className="text-lg font-extrabold text-navy-900 mb-4">{tr('sendMessage')}</h2>
          {c.contactFormEnabled === false ? (
            <p className="text-sm text-slate-500">{lang === 'hi' ? 'संपर्क फ़ॉर्म अभी बंद है।' : 'The contact form is currently disabled by the school administrator.'}</p>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <Field label={tr('auth.fullName')} required><input className={inputCls} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
                <Field label={tr('phone')}><input className={inputCls} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <Field label={tr('email')}><input type="email" className={inputCls} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
                <Field label={tr('subjectLabel')}><input className={inputCls} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></Field>
              </div>
              <Field label={lang === 'hi' ? 'आपका संदेश' : 'Message'} required><textarea rows={4} className={inputCls} required value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} /></Field>
              <Button type="submit" disabled={submitting}>{submitting ? tr('loading') : `${tr('sendMessage')} →`}</Button>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
};
