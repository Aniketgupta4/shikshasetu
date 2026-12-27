import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Trash2, Award } from 'lucide-react';
import { api, getApiError } from '../../../services/api';
import { useLanguage } from '../../../i18n/LanguageContext';
import { useToast } from '../../../components/ui/Toast';
import { Button, Card, Field, PageHeader, inputCls } from '../../../components/ui';
import { MediaUploader } from './MediaUploader';

export const CmsAlumniPage: React.FC = () => {
  const { lang } = useLanguage();
  const toast = useToast();
  const [items, setItems] = useState<any[]>([]);
  const [form, setForm] = useState({
    fullName: '',
    category: 'Class 10 Topper',
    academicYear: '2025-26',
    className: 'Class 10',
    percentage: '',
    achievement: '',
    achievementHi: '',
    description: '',
    photoUrl: '',
    consentConfirmed: false,
    isPublished: false,
  });

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/cms/alumni');
      setItems(data.data || []);
    } catch (err) {
      toast.error(getApiError(err));
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/cms/alumni', {
        ...form,
        percentage: form.percentage ? Number(form.percentage) : null,
      });
      toast.success(lang === 'hi' ? 'प्रोफ़ाइल सहेजी गई!' : 'Profile saved!');
      setForm({ fullName: '', category: 'Class 10 Topper', academicYear: '2025-26', className: 'Class 10', percentage: '', achievement: '', achievementHi: '', description: '', photoUrl: '', consentConfirmed: false, isPublished: false });
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm(lang === 'hi' ? 'क्या इसे हटाएँ?' : 'Delete this profile?')) return;
    await api.delete(`/cms/alumni/${id}`);
    load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={lang === 'hi' ? 'पूर्व विद्यार्थी एवं टॉपर प्रबंधन' : 'Alumni & Toppers Management'}
        subtitle={lang === 'hi' ? 'प्रकाशित करने से पहले अभिभावक/विद्यार्थी की सहमति अनिवार्य है।' : 'Parent/alumni consent is required before publishing profiles publicly.'}
      />

      <Card className="p-5">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Field label={lang === 'hi' ? 'पूरा नाम' : 'Full Name'} required><input className={inputCls} required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></Field>
            <Field label={lang === 'hi' ? 'श्रेणी' : 'Category'}>
              <select className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                <option>Class 10 Topper</option>
                <option>Class 12 Topper</option>
                <option>Alumni</option>
                <option>School Award</option>
              </select>
            </Field>
            <Field label={lang === 'hi' ? 'वर्ष' : 'Academic Year'} required><input className={inputCls} required value={form.academicYear} onChange={(e) => setForm({ ...form, academicYear: e.target.value })} /></Field>
            <Field label={lang === 'hi' ? 'प्रतिशत (%)' : 'Percentage (%)'}><input type="number" step="0.01" className={inputCls} value={form.percentage} onChange={(e) => setForm({ ...form, percentage: e.target.value })} /></Field>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label={lang === 'hi' ? 'उपलब्धि (English)' : 'Achievement (EN)'} required><input className={inputCls} required value={form.achievement} onChange={(e) => setForm({ ...form, achievement: e.target.value })} /></Field>
            <Field label={lang === 'hi' ? 'उपलब्धि (हिन्दी)' : 'Achievement (HI)'}><input className={inputCls} value={form.achievementHi} onChange={(e) => setForm({ ...form, achievementHi: e.target.value })} /></Field>
          </div>
          <MediaUploader label={lang === 'hi' ? 'फ़ोटो अपलोड करें' : 'Photograph'} value={form.photoUrl} category="alumni" onChange={(url) => setForm({ ...form, photoUrl: url })} />
          <div className="flex flex-wrap gap-6 text-xs font-semibold">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.consentConfirmed} onChange={(e) => setForm({ ...form, consentConfirmed: e.target.checked })} className="accent-emerald-600" />
              {lang === 'hi' ? 'अभिभावक / पूर्व विद्यार्थी की प्रकाशन सहमति प्राप्त है' : 'Consent obtained for public display'}
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.isPublished} onChange={(e) => setForm({ ...form, isPublished: e.target.checked })} className="accent-orange-600" />
              {lang === 'hi' ? 'सार्वजनिक वेबसाइट पर प्रकाशित करें' : 'Publish publicly'}
            </label>
          </div>
          <Button type="submit"><Plus className="w-4 h-4" /> {lang === 'hi' ? 'प्रोफ़ाइल सहेजें' : 'Save Profile'}</Button>
        </form>
      </Card>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.length === 0 ? (
          <Card className="p-8 text-center text-sm text-slate-500 sm:col-span-2 lg:col-span-3">
            <Award className="w-8 h-8 text-orange-300 mx-auto mb-2" /> {lang === 'hi' ? 'अभी कोई प्रोफ़ाइल नहीं जोड़ी गई है।' : 'No profiles added yet.'}
          </Card>
        ) : items.map((p) => (
          <Card key={p._id} className="p-4 flex items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase text-orange-600">{p.category} • {p.academicYear} • {p.isPublished ? (lang === 'hi' ? 'प्रकाशित' : 'Published') : (lang === 'hi' ? 'ड्राफ़्ट' : 'Draft')}</p>
              <h3 className="font-extrabold text-navy-900">{p.fullName}</h3>
              <p className="text-xs text-slate-600">{p.achievement}</p>
            </div>
            <button type="button" onClick={() => remove(p._id)} className="text-rose-600 p-1.5 cursor-pointer" aria-label="Delete"><Trash2 className="w-4 h-4" /></button>
          </Card>
        ))}
      </div>
    </div>
  );
};
