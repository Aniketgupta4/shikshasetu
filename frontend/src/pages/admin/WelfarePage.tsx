import React, { useEffect, useState, useCallback } from 'react';
import { Award, BookMarked, Shirt, UtensilsCrossed, Plus } from 'lucide-react';
import { api, getApiError } from '../../services/api';
import { useLanguage } from '../../i18n/LanguageContext';
import { useToast } from '../../components/ui/Toast';
import { Button, Card, Field, PageHeader, StatusBadge, inputCls } from '../../components/ui';
import { formatDate } from '../../utils/format';

export const WelfarePage: React.FC = () => {
  const { lang } = useLanguage();
  const toast = useToast();
  const [tab, setTab] = useState<'scholarships' | 'textbooks' | 'uniforms' | 'meals'>('scholarships');
  const [data, setData] = useState<any>({ scholarships: [], textbooks: [], uniforms: [], meals: [] });
  const [students, setStudents] = useState<any[]>([]);

  const [schForm, setSchForm] = useState({ sessionName: '2026-27', schemeName: '', schemeNameHi: '', amount: 0, applicationStatus: 'Identified', eligibilityCriteria: '' });
  const [bookForm, setBookForm] = useState({ sessionName: '2026-27', className: 'Class 9', subject: '', bookTitle: '', quantityReceived: 0 });
  const [uniForm, setUniForm] = useState({ sessionName: '2026-27', itemName: '', size: 'M', stockReceived: 0 });
  const [mealForm, setMealForm] = useState({ mealDate: new Date().toISOString().slice(0, 10), menu: '', menuHi: '', eligibleStudents: 0, mealsServed: 0, stockUsedKg: 0 });

  const load = useCallback(async () => {
    try {
      const [wRes, sRes] = await Promise.all([api.get('/welfare'), api.get('/students', { params: { limit: 200 } })]);
      setData(wRes.data.data || { scholarships: [], textbooks: [], uniforms: [], meals: [] });
      setStudents(sRes.data.data?.items || sRes.data.data || []);
    } catch (err) {
      toast.error(getApiError(err));
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const addScholarship = async (e: React.FormEvent) => {
    e.preventDefault();
    try { await api.post('/welfare/scholarships', schForm); toast.success(lang === 'hi' ? 'छात्रवृत्ति जोड़ी गई' : 'Scholarship added'); setSchForm({ ...schForm, schemeName: '', schemeNameHi: '' }); load(); }
    catch (err) { toast.error(getApiError(err)); }
  };

  const addBook = async (e: React.FormEvent) => {
    e.preventDefault();
    try { await api.post('/welfare/textbooks', bookForm); toast.success(lang === 'hi' ? 'पुस्तक स्टॉक जोड़ा गया' : 'Textbook stock added'); setBookForm({ ...bookForm, subject: '', bookTitle: '', quantityReceived: 0 }); load(); }
    catch (err) { toast.error(getApiError(err)); }
  };

  const addUniform = async (e: React.FormEvent) => {
    e.preventDefault();
    try { await api.post('/welfare/uniforms', uniForm); toast.success(lang === 'hi' ? 'गणवेश स्टॉक जोड़ा गया' : 'Uniform stock added'); setUniForm({ ...uniForm, itemName: '', stockReceived: 0 }); load(); }
    catch (err) { toast.error(getApiError(err)); }
  };

  const saveMeal = async (e: React.FormEvent) => {
    e.preventDefault();
    try { await api.post('/welfare/midday-meals', mealForm); toast.success(lang === 'hi' ? 'मध्यान्ह भोजन रिकॉर्ड सहेजा गया' : 'Mid-Day Meal record saved'); load(); }
    catch (err) { toast.error(getApiError(err)); }
  };

  const distribute = async (kind: 'textbooks' | 'uniforms', id: string) => {
    const stuId = window.prompt(
      lang === 'hi'
        ? `विद्यार्थी ID या सूची से ID दर्ज करें (${students.slice(0, 3).map((s) => `${s.fullName}:${s._id}`).join(', ')})`
        : 'Enter student record ID to issue to:'
    );
    if (!stuId) return;
    try {
      await api.post(`/welfare/${kind}/${id}/distribute`, { studentId: stuId.trim(), quantity: 1 });
      toast.success(lang === 'hi' ? 'वितरण दर्ज हुआ।' : 'Distribution recorded.');
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const tabs = [
    { key: 'scholarships', label: lang === 'hi' ? 'छात्रवृत्ति' : 'Scholarships', icon: <Award className="w-4 h-4" /> },
    { key: 'textbooks', label: lang === 'hi' ? 'निःशुल्क पुस्तकें' : 'Free Textbooks', icon: <BookMarked className="w-4 h-4" /> },
    { key: 'uniforms', label: lang === 'hi' ? 'गणवेश (यूनिफ़ॉर्म)' : 'Uniforms', icon: <Shirt className="w-4 h-4" /> },
    { key: 'meals', label: lang === 'hi' ? 'मध्यान्ह भोजन (MDM)' : 'Mid-Day Meal', icon: <UtensilsCrossed className="w-4 h-4" /> },
  ] as const;

  return (
    <div className="space-y-6">
      <PageHeader
        title={lang === 'hi' ? 'विद्यार्थी कल्याण एवं वितरण प्रबंधन' : 'Student Welfare & Distribution Management'}
        subtitle={lang === 'hi' ? 'छात्रवृत्ति, निःशुल्क पाठ्यपुस्तकें, गणवेश वितरण और दैनिक मध्यान्ह भोजन रिकॉर्ड।' : 'Manage scholarships, free textbooks, uniforms, and Mid-Day Meal daily logs.'}
      />

      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
              tab === t.key ? 'bg-orange-600 text-white border-orange-600' : 'bg-white text-slate-700 border-slate-200 hover:border-orange-300'
            }`}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {tab === 'scholarships' && (
        <div className="space-y-4">
          <Card className="p-5">
            <form onSubmit={addScholarship} className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
              <Field label={lang === 'hi' ? 'सत्र' : 'Session'}><input className={inputCls} value={schForm.sessionName} onChange={(e) => setSchForm({ ...schForm, sessionName: e.target.value })} /></Field>
              <Field label={lang === 'hi' ? 'योजना नाम (English)' : 'Scheme Name'} required><input className={inputCls} required value={schForm.schemeName} onChange={(e) => setSchForm({ ...schForm, schemeName: e.target.value })} /></Field>
              <Field label={lang === 'hi' ? 'योजना नाम (हिन्दी)' : 'Scheme (Hindi)'}><input className={inputCls} value={schForm.schemeNameHi} onChange={(e) => setSchForm({ ...schForm, schemeNameHi: e.target.value })} /></Field>
              <Field label={lang === 'hi' ? 'राशि (₹)' : 'Amount (₹)'}><input type="number" className={inputCls} value={schForm.amount} onChange={(e) => setSchForm({ ...schForm, amount: Number(e.target.value) })} /></Field>
              <Button type="submit"><Plus className="w-4 h-4" /> {lang === 'hi' ? 'जोड़ें' : 'Add'}</Button>
            </form>
          </Card>
          <Card className="p-5 overflow-x-auto">
            {data.scholarships.length === 0 ? <p className="text-sm text-slate-500">{lang === 'hi' ? 'अभी कोई रिकॉर्ड नहीं है।' : 'No scholarship records yet.'}</p> : (
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 uppercase"><tr><th className="px-3 py-2">{lang === 'hi' ? 'योजना' : 'Scheme'}</th><th className="px-3 py-2">{lang === 'hi' ? 'सत्र' : 'Session'}</th><th className="px-3 py-2">₹</th><th className="px-3 py-2">{lang === 'hi' ? 'स्थिति' : 'Status'}</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {data.scholarships.map((s: any) => (
                    <tr key={s._id}><td className="px-3 py-2 font-bold text-navy-900">{lang === 'hi' && s.schemeNameHi ? s.schemeNameHi : s.schemeName}</td><td className="px-3 py-2">{s.sessionName}</td><td className="px-3 py-2">₹{s.amount}</td><td className="px-3 py-2"><StatusBadge status={s.applicationStatus} /></td></tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </div>
      )}

      {tab === 'textbooks' && (
        <div className="space-y-4">
          <Card className="p-5">
            <form onSubmit={addBook} className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
              <Field label={lang === 'hi' ? 'कक्षा' : 'Class'}><input className={inputCls} value={bookForm.className} onChange={(e) => setBookForm({ ...bookForm, className: e.target.value })} /></Field>
              <Field label={lang === 'hi' ? 'विषय' : 'Subject'} required><input className={inputCls} required value={bookForm.subject} onChange={(e) => setBookForm({ ...bookForm, subject: e.target.value })} /></Field>
              <Field label={lang === 'hi' ? 'पुस्तक का नाम' : 'Book Title'} required><input className={inputCls} required value={bookForm.bookTitle} onChange={(e) => setBookForm({ ...bookForm, bookTitle: e.target.value })} /></Field>
              <Field label={lang === 'hi' ? 'प्राप्त संख्या' : 'Qty Received'}><input type="number" className={inputCls} value={bookForm.quantityReceived} onChange={(e) => setBookForm({ ...bookForm, quantityReceived: Number(e.target.value) })} /></Field>
              <Button type="submit"><Plus className="w-4 h-4" /> {lang === 'hi' ? 'स्टॉक जोड़ें' : 'Add Stock'}</Button>
            </form>
          </Card>
          <Card className="p-5 overflow-x-auto">
            {data.textbooks.length === 0 ? <p className="text-sm text-slate-500">{lang === 'hi' ? 'अभी कोई पुस्तक स्टॉक नहीं है।' : 'No textbook records yet.'}</p> : (
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 uppercase"><tr><th className="px-3 py-2">{lang === 'hi' ? 'पुस्तक' : 'Book'}</th><th className="px-3 py-2">{lang === 'hi' ? 'कक्षा' : 'Class'}</th><th className="px-3 py-2">{lang === 'hi' ? 'प्राप्त' : 'Received'}</th><th className="px-3 py-2">{lang === 'hi' ? 'वितरित' : 'Distributed'}</th><th className="px-3 py-2">{lang === 'hi' ? 'शेष' : 'Pending'}</th><th className="px-3 py-2"></th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {data.textbooks.map((b: any) => (
                    <tr key={b._id}><td className="px-3 py-2 font-bold text-navy-900">{b.bookTitle} ({b.subject})</td><td className="px-3 py-2">{b.className}</td><td className="px-3 py-2">{b.quantityReceived}</td><td className="px-3 py-2">{b.quantityDistributed}</td><td className="px-3 py-2 font-bold text-orange-700">{b.quantityReceived - b.quantityDistributed}</td><td className="px-3 py-2"><Button size="sm" variant="outline" onClick={() => distribute('textbooks', b._id)}>{lang === 'hi' ? 'वितरित करें' : 'Issue'}</Button></td></tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </div>
      )}

      {tab === 'uniforms' && (
        <div className="space-y-4">
          <Card className="p-5">
            <form onSubmit={addUniform} className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
              <Field label={lang === 'hi' ? 'वस्तु (जैसे शर्ट सेट)' : 'Uniform Item'} required><input className={inputCls} required value={uniForm.itemName} onChange={(e) => setUniForm({ ...uniForm, itemName: e.target.value })} /></Field>
              <Field label={lang === 'hi' ? 'आकार (Size)' : 'Size'}><input className={inputCls} value={uniForm.size} onChange={(e) => setUniForm({ ...uniForm, size: e.target.value })} /></Field>
              <Field label={lang === 'hi' ? 'प्राप्त स्टॉक' : 'Stock Received'}><input type="number" className={inputCls} value={uniForm.stockReceived} onChange={(e) => setUniForm({ ...uniForm, stockReceived: Number(e.target.value) })} /></Field>
              <Button type="submit"><Plus className="w-4 h-4" /> {lang === 'hi' ? 'जोड़ें' : 'Add'}</Button>
            </form>
          </Card>
          <Card className="p-5 overflow-x-auto">
            {data.uniforms.length === 0 ? <p className="text-sm text-slate-500">{lang === 'hi' ? 'अभी कोई गणवेश स्टॉक नहीं है।' : 'No uniform stock records yet.'}</p> : (
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 uppercase"><tr><th className="px-3 py-2">{lang === 'hi' ? 'वस्तु' : 'Item'}</th><th className="px-3 py-2">{lang === 'hi' ? 'आकार' : 'Size'}</th><th className="px-3 py-2">{lang === 'hi' ? 'प्राप्त' : 'Received'}</th><th className="px-3 py-2">{lang === 'hi' ? 'वितरित' : 'Distributed'}</th><th className="px-3 py-2"></th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {data.uniforms.map((u: any) => (
                    <tr key={u._id}><td className="px-3 py-2 font-bold text-navy-900">{u.itemName}</td><td className="px-3 py-2">{u.size}</td><td className="px-3 py-2">{u.stockReceived}</td><td className="px-3 py-2">{u.stockDistributed}</td><td className="px-3 py-2"><Button size="sm" variant="outline" onClick={() => distribute('uniforms', u._id)}>{lang === 'hi' ? 'वितरित करें' : 'Issue'}</Button></td></tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </div>
      )}

      {tab === 'meals' && (
        <div className="space-y-4">
          <Card className="p-5">
            <form onSubmit={saveMeal} className="grid sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
              <Field label={lang === 'hi' ? 'तिथि' : 'Date'} required><input type="date" className={inputCls} required value={mealForm.mealDate} onChange={(e) => setMealForm({ ...mealForm, mealDate: e.target.value })} /></Field>
              <Field label={lang === 'hi' ? 'मेनू (English)' : 'Menu'} required><input className={inputCls} required value={mealForm.menu} onChange={(e) => setMealForm({ ...mealForm, menu: e.target.value })} /></Field>
              <Field label={lang === 'hi' ? 'मेनू (हिन्दी)' : 'Menu (Hindi)'}><input className={inputCls} value={mealForm.menuHi} onChange={(e) => setMealForm({ ...mealForm, menuHi: e.target.value })} /></Field>
              <Field label={lang === 'hi' ? 'पात्र विद्यार्थी' : 'Eligible'}><input type="number" className={inputCls} value={mealForm.eligibleStudents} onChange={(e) => setMealForm({ ...mealForm, eligibleStudents: Number(e.target.value) })} /></Field>
              <Field label={lang === 'hi' ? 'भोजन वितरित' : 'Served'}><input type="number" className={inputCls} value={mealForm.mealsServed} onChange={(e) => setMealForm({ ...mealForm, mealsServed: Number(e.target.value) })} /></Field>
              <Button type="submit">{lang === 'hi' ? 'दर्ज करें' : 'Save'}</Button>
            </form>
          </Card>
          <Card className="p-5 overflow-x-auto">
            {data.meals.length === 0 ? <p className="text-sm text-slate-500">{lang === 'hi' ? 'अभी कोई भोजन रिकॉर्ड नहीं है।' : 'No Mid-Day Meal records yet.'}</p> : (
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 uppercase"><tr><th className="px-3 py-2">{lang === 'hi' ? 'तिथि' : 'Date'}</th><th className="px-3 py-2">{lang === 'hi' ? 'मेनू' : 'Menu'}</th><th className="px-3 py-2">{lang === 'hi' ? 'पात्र' : 'Eligible'}</th><th className="px-3 py-2">{lang === 'hi' ? 'वितरित' : 'Served'}</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {data.meals.map((m: any) => (
                    <tr key={m._id}><td className="px-3 py-2 font-bold">{formatDate(m.mealDate)}</td><td className="px-3 py-2">{lang === 'hi' && m.menuHi ? m.menuHi : m.menu}</td><td className="px-3 py-2">{m.eligibleStudents}</td><td className="px-3 py-2 font-bold text-emerald-700">{m.mealsServed}</td></tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </div>
      )}
    </div>
  );
};
