import React, { useEffect, useState, useCallback } from 'react';
import { CalendarDays, Plus, Trash2, Save, Download, Printer, History } from 'lucide-react';
import { api, getApiError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { useToast } from '../../components/ui/Toast';
import { Button, Card, Field, PageHeader, Pagination, inputCls } from '../../components/ui';
import { HistoryModal, useClientPagination } from '../../components/ui/DataExtras';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY_HI: Record<string, string> = {
  Monday: 'सोमवार',
  Tuesday: 'मंगलवार',
  Wednesday: 'बुधवार',
  Thursday: 'गुरुवार',
  Friday: 'शुक्रवार',
  Saturday: 'शनिवार',
};

export const TimetablePage: React.FC = () => {
  const { user } = useAuth();
  const { lang } = useLanguage();
  const toast = useToast();
  const isAdmin = user?.role === 'super_admin';

  const [timetables, setTimetables] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);

  const [classId, setClassId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [isPublished, setIsPublished] = useState(true);
  const [periods, setPeriods] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [historyTt, setHistoryTt] = useState<any | null>(null);
  const ttPage = useClientPagination(timetables, 6);

  const handleDeleteTimetable = async (id: string) => {
    if (!confirm(lang === 'hi' ? 'इस समय-सारणी को स्थायी रूप से हटाएँ?' : 'Delete this timetable permanently?')) return;
    try {
      await api.delete(`/timetables/${id}`);
      toast.success(lang === 'hi' ? 'समय-सारणी हटा दी गई।' : 'Timetable deleted.');
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const load = useCallback(async () => {
    try {
      const [ttRes, cRes, sRes, subRes] = await Promise.all([
        api.get('/timetables', { params: user?.role === 'teacher' ? { mine: 'true' } : {} }),
        api.get('/academic/classes'),
        api.get('/academic/sections'),
        api.get('/academic/subjects'),
      ]);
      setTimetables(ttRes.data.data || []);
      setClasses(cRes.data.data || []);
      setSections(sRes.data.data || []);
      setSubjects(subRes.data.data || []);
      if (isAdmin) {
        const tRes = await api.get('/teachers');
        setTeachers(tRes.data.data?.items || tRes.data.data || []);
      }
    } catch (err) {
      toast.error(getApiError(err));
    }
  }, [isAdmin, toast, user?.role]);

  useEffect(() => {
    load();
  }, [load]);

  const addSlot = () => {
    setPeriods((prev) => [
      ...prev,
      {
        day: 'Monday',
        periodNumber: prev.length + 1,
        startTime: '08:00',
        endTime: '08:40',
        isBreak: false,
        subjectId: '',
        subjectName: '',
        teacherId: '',
        teacherName: '',
        room: '',
      },
    ]);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!classId || !sectionId) {
      toast.error(lang === 'hi' ? 'कृपया कक्षा और वर्ग चुनें।' : 'Select class and section.');
      return;
    }
    setSaving(true);
    try {
      await api.post('/timetables', { classId, sectionId, periods, isPublished });
      toast.success(lang === 'hi' ? 'समय-सारणी सहेजी गई!' : 'Timetable saved!');
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const filteredSections = sections.filter((s) => !classId || String(s.classId?._id || s.classId) === classId);
  const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

  return (
    <div className="space-y-6">
      <PageHeader
        title={lang === 'hi' ? 'कक्षा समय-सारणी (टाइमटेबल)' : 'Class Timetable & Schedule'}
        subtitle={
          lang === 'hi'
            ? 'दैनिक व साप्ताहिक कक्षा समय-सारणी, विषय, शिक्षक और कक्ष विवरण।'
            : 'Weekly class timetable with conflict detection for teachers and classes.'
        }
        actions={
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="w-4 h-4" /> {lang === 'hi' ? 'प्रिंट करें' : 'Print'}
          </Button>
        }
      />

      {isAdmin && (
        <Card className="p-5 space-y-4">
          <h3 className="font-extrabold text-navy-900 text-sm">
            {lang === 'hi' ? 'नया / संपादित करें समय-सारणी' : 'Create / Edit Timetable'}
          </h3>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
              <Field label={lang === 'hi' ? 'कक्षा' : 'Class'} required>
                <select className={inputCls} value={classId} onChange={(e) => { setClassId(e.target.value); setSectionId(''); }}>
                  <option value="">{lang === 'hi' ? 'कक्षा चुनें' : 'Select Class'}</option>
                  {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                </select>
              </Field>
              <Field label={lang === 'hi' ? 'वर्ग (सेक्शन)' : 'Section'} required>
                <select className={inputCls} value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
                  <option value="">{lang === 'hi' ? 'वर्ग चुनें' : 'Select Section'}</option>
                  {filteredSections.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
                </select>
              </Field>
              <label className="flex items-center gap-2 text-sm font-semibold text-navy-900 pb-2 cursor-pointer">
                <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} className="accent-orange-600 w-4 h-4" />
                {lang === 'hi' ? 'विद्यार्थियों/शिक्षकों को दिखाएँ' : 'Publish Timetable'}
              </label>
            </div>

            <div className="space-y-2">
              {periods.map((p, idx) => (
                <div key={idx} className="grid grid-cols-2 md:grid-cols-12 gap-2 items-center bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                  <select className={`${inputCls} md:col-span-2`} value={p.day} onChange={(e) => setPeriods((prev) => prev.map((x, i) => i === idx ? { ...x, day: e.target.value } : x))}>
                    {DAYS.map((d) => <option key={d} value={d}>{lang === 'hi' ? DAY_HI[d] : d}</option>)}
                  </select>
                  <input type="number" min={1} max={12} className={`${inputCls} md:col-span-1`} value={p.periodNumber} onChange={(e) => setPeriods((prev) => prev.map((x, i) => i === idx ? { ...x, periodNumber: Number(e.target.value) } : x))} />
                  <input type="time" className={`${inputCls} md:col-span-2`} value={p.startTime} onChange={(e) => setPeriods((prev) => prev.map((x, i) => i === idx ? { ...x, startTime: e.target.value } : x))} />
                  <input type="time" className={`${inputCls} md:col-span-2`} value={p.endTime} onChange={(e) => setPeriods((prev) => prev.map((x, i) => i === idx ? { ...x, endTime: e.target.value } : x))} />
                  <select className={`${inputCls} md:col-span-2`} value={p.subjectId} onChange={(e) => {
                    const sub = subjects.find((s) => s._id === e.target.value);
                    setPeriods((prev) => prev.map((x, i) => i === idx ? { ...x, subjectId: e.target.value, subjectName: sub?.name || '' } : x));
                  }}>
                    <option value="">{lang === 'hi' ? 'विषय / अवकाश' : 'Subject / Break'}</option>
                    {subjects.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
                  </select>
                  <select className={`${inputCls} md:col-span-2`} value={p.teacherId} onChange={(e) => {
                    const t = teachers.find((x) => String(x.userId?._id || x._id) === e.target.value);
                    setPeriods((prev) => prev.map((x, i) => i === idx ? { ...x, teacherId: e.target.value, teacherName: t?.userId?.name || t?.name || '' } : x));
                  }}>
                    <option value="">{lang === 'hi' ? 'शिक्षक' : 'Teacher'}</option>
                    {teachers.map((t) => (
                      <option key={t._id} value={t.userId?._id || t._id}>{t.userId?.name || t.name}</option>
                    ))}
                  </select>
                  <button type="button" onClick={() => setPeriods((prev) => prev.filter((_, i) => i !== idx))} className="md:col-span-1 text-rose-600 flex justify-center p-2 cursor-pointer" aria-label="Remove">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-3">
              <Button type="button" variant="outline" size="sm" onClick={addSlot}>
                <Plus className="w-4 h-4" /> {lang === 'hi' ? 'पीरियड जोड़ें' : 'Add Period'}
              </Button>
              <Button type="submit" size="sm" disabled={saving || periods.length === 0}>
                <Save className="w-4 h-4" /> {saving ? (lang === 'hi' ? 'सहेज रहा है...' : 'Saving...') : (lang === 'hi' ? 'समय-सारणी सहेजें' : 'Save Timetable')}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {timetables.length === 0 ? (
        <Card className="p-10 text-center space-y-2 text-slate-500">
          <CalendarDays className="w-10 h-10 text-orange-300 mx-auto" />
          <p className="text-sm font-semibold">{lang === 'hi' ? 'अभी कोई समय-सारणी प्रकाशित नहीं है।' : 'No timetables published yet.'}</p>
        </Card>
      ) : (
        <div className="space-y-5">
          {ttPage.pageItems.map((tt) => (
            <Card key={tt._id} className="p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-extrabold text-navy-900">
                    {tt.classId?.name} - {tt.sectionId?.name} ({tt.sessionId?.name})
                  </h3>
                  <p className="text-xs text-slate-500">
                    {tt.isPublished ? (lang === 'hi' ? 'प्रकाशित' : 'Published') : (lang === 'hi' ? 'ड्राफ़्ट' : 'Draft')} • v{tt.version}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setHistoryTt(tt)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 cursor-pointer"
                  >
                    <History className="w-3.5 h-3.5" /> {lang === 'hi' ? 'इतिहास' : 'History'}
                  </button>
                  <a
                    href={`${apiBase}/timetables/${tt._id}/pdf`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-orange-300 text-orange-700 text-xs font-bold hover:bg-orange-50"
                  >
                    <Download className="w-3.5 h-3.5" /> PDF
                  </a>
                  {isAdmin && (
                    <Button size="sm" variant="danger" onClick={() => handleDeleteTimetable(tt._id)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  )}
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-orange-50 text-navy-900 uppercase">
                    <tr>
                      <th className="px-3 py-2">{lang === 'hi' ? 'दिन' : 'Day'}</th>
                      <th className="px-3 py-2">{lang === 'hi' ? 'पीरियड / समय' : 'Period / Time'}</th>
                      <th className="px-3 py-2">{lang === 'hi' ? 'विषय' : 'Subject'}</th>
                      <th className="px-3 py-2">{lang === 'hi' ? 'शिक्षक' : 'Teacher'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(tt.periods || []).map((p: any, i: number) => (
                      <tr key={i}>
                        <td className="px-3 py-2 font-bold text-navy-900">{lang === 'hi' ? DAY_HI[p.day] || p.day : p.day}</td>
                        <td className="px-3 py-2">P{p.periodNumber} ({p.startTime} - {p.endTime})</td>
                        <td className="px-3 py-2 font-semibold">{p.isBreak ? (lang === 'hi' ? 'अवकाश (ब्रेक)' : 'BREAK') : (p.subjectName || '-')}</td>
                        <td className="px-3 py-2">{p.isBreak ? '-' : (p.teacherName || '-')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          ))}
          <Pagination page={ttPage.page} totalPages={ttPage.totalPages} total={ttPage.total} onPageChange={ttPage.setPage} />
        </div>
      )}
      <HistoryModal
        open={Boolean(historyTt)}
        onClose={() => setHistoryTt(null)}
        title={historyTt ? `${historyTt.classId?.name} - ${historyTt.sectionId?.name} History` : 'Timetable History'}
        inlineEntries={(historyTt?.history || []).slice().reverse().map((h: any) => ({
          label: `Version v${h.version}`,
          meta: h.note || 'Timetable updated',
          timestamp: h.updatedAt,
        }))}
      />
    </div>
  );
};
