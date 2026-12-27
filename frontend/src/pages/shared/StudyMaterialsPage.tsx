import React, { useEffect, useState, useCallback } from 'react';
import { BookOpen, Upload, Trash2, Download, Send } from 'lucide-react';
import { api, getApiError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { useToast } from '../../components/ui/Toast';
import { Button, Card, Field, Modal, PageHeader, inputCls } from '../../components/ui';
import { formatDate } from '../../utils/format';

export const StudyMaterialsPage: React.FC = () => {
  const { user } = useAuth();
  const { lang } = useLanguage();
  const toast = useToast();
  const canManage = user?.role === 'super_admin' || user?.role === 'teacher';
  const isStudent = user?.role === 'student';

  const [items, setItems] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [filterType, setFilterType] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [submitTarget, setSubmitTarget] = useState<any | null>(null);
  const [submitNote, setSubmitNote] = useState('');
  const [submitFile, setSubmitFile] = useState<File | null>(null);

  const [form, setForm] = useState({
    classId: '',
    subjectId: '',
    materialType: 'notes',
    medium: 'both',
    title: '',
    titleHi: '',
    chapter: '',
    description: '',
    deadline: '',
    maxMarks: 0,
    allowSubmissions: false,
  });
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [mRes, cRes, sRes] = await Promise.all([
        api.get('/study-materials', { params: filterType ? { materialType: filterType } : {} }),
        api.get('/academic/classes'),
        api.get('/academic/subjects'),
      ]);
      setItems(mRes.data.data || []);
      setClasses(cRes.data.data || []);
      setSubjects(sRes.data.data || []);
    } catch (err) {
      toast.error(getApiError(err));
    }
  }, [filterType, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, String(v)));
      if (file) fd.append('file', file);
      await api.post('/study-materials', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success(lang === 'hi' ? 'अध्ययन सामग्री अपलोड हो गई!' : 'Study material uploaded!');
      setModalOpen(false);
      setFile(null);
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!submitTarget) return;
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('note', submitNote);
      if (submitFile) fd.append('file', submitFile);
      await api.post(`/study-materials/${submitTarget._id}/submit`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success(lang === 'hi' ? 'गृहकार्य जमा हो गया!' : 'Assignment submitted!');
      setSubmitTarget(null);
      setSubmitNote('');
      setSubmitFile(null);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm(lang === 'hi' ? 'क्या इसे हटाएँ?' : 'Delete this item?')) return;
    try {
      await api.delete(`/study-materials/${id}`);
      toast.success(lang === 'hi' ? 'हटाया गया।' : 'Deleted.');
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const typeLabel: Record<string, string> = {
    notes: lang === 'hi' ? 'नोट्स' : 'Notes',
    assignment: lang === 'hi' ? 'गृहकार्य' : 'Assignment',
    worksheet: lang === 'hi' ? 'कार्यपत्रक' : 'Worksheet',
    model_paper: lang === 'hi' ? 'मॉडल पेपर' : 'Model Paper',
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={lang === 'hi' ? 'गृहकार्य एवं अध्ययन सामग्री' : 'Homework & Study Material Library'}
        subtitle={
          lang === 'hi'
            ? 'कक्षा-वार PDF नोट्स, गृहकार्य, कार्यपत्रक और मॉडल प्रश्न-पत्र।'
            : 'Class-wise notes, homework assignments, worksheets, and model question papers.'
        }
        actions={
          canManage ? (
            <Button onClick={() => setModalOpen(true)}>
              <Upload className="w-4 h-4" /> {lang === 'hi' ? 'सामग्री अपलोड करें' : 'Upload Material'}
            </Button>
          ) : undefined
        }
      />

      <div className="flex flex-wrap gap-2">
        {['', 'notes', 'assignment', 'worksheet', 'model_paper'].map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setFilterType(t)}
            className={`px-4 py-2 rounded-full text-xs font-bold border transition cursor-pointer ${
              filterType === t ? 'bg-orange-600 text-white border-orange-600' : 'bg-white text-slate-700 border-slate-200 hover:border-orange-300'
            }`}
          >
            {t ? typeLabel[t] : lang === 'hi' ? 'सभी' : 'All'}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <Card className="p-10 text-center text-slate-500 space-y-2">
          <BookOpen className="w-10 h-10 text-orange-300 mx-auto" />
          <p className="text-sm">{lang === 'hi' ? 'अभी कोई अध्ययन सामग्री उपलब्ध नहीं है।' : 'No study materials available yet.'}</p>
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((m) => (
            <Card key={m._id} className="p-5 flex flex-col justify-between gap-4 border-t-4 border-t-orange-500">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                  <span className="px-2.5 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200">
                    {typeLabel[m.materialType] || m.materialType}
                  </span>
                  <span className="text-slate-500">{m.classId?.name} • {m.subjectId?.name}</span>
                </div>
                <h3 className="font-extrabold text-navy-900 text-base">
                  {lang === 'hi' && m.titleHi ? m.titleHi : m.title}
                </h3>
                {m.chapter && <p className="text-xs font-semibold text-orange-700">{lang === 'hi' ? 'अध्याय:' : 'Chapter:'} {m.chapter}</p>}
                {m.description && <p className="text-xs text-slate-600 line-clamp-2">{m.description}</p>}
                {m.deadline && (
                  <p className="text-[11px] text-amber-700 font-semibold">
                    {lang === 'hi' ? 'अंतिम तिथि:' : 'Deadline:'} {formatDate(m.deadline)}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                <div className="flex gap-2">
                  {m.fileUrl && (
                    <a
                      href={m.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-navy-900 text-white text-xs font-bold hover:bg-orange-600"
                    >
                      <Download className="w-3.5 h-3.5" /> {lang === 'hi' ? 'डाउनलोड' : 'Download'}
                    </a>
                  )}
                  {isStudent && m.allowSubmissions && (
                    <Button size="sm" onClick={() => setSubmitTarget(m)}>
                      <Send className="w-3.5 h-3.5" /> {lang === 'hi' ? 'जमा करें' : 'Submit'}
                    </Button>
                  )}
                </div>
                {canManage && (
                  <button type="button" onClick={() => handleDelete(m._id)} className="text-rose-600 hover:bg-rose-50 p-1.5 rounded-lg cursor-pointer" aria-label="Delete">
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Upload Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={lang === 'hi' ? 'अध्ययन सामग्री अपलोड करें' : 'Upload Study Material'} maxWidthClass="max-w-lg">
        <form onSubmit={handleUpload} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label={lang === 'hi' ? 'कक्षा' : 'Class'} required>
              <select className={inputCls} required value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value })}>
                <option value="">{lang === 'hi' ? 'चुनें' : 'Select'}</option>
                {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label={lang === 'hi' ? 'विषय' : 'Subject'} required>
              <select className={inputCls} required value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })}>
                <option value="">{lang === 'hi' ? 'चुनें' : 'Select'}</option>
                {subjects.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
            </Field>
            <Field label={lang === 'hi' ? 'प्रकार' : 'Type'}>
              <select className={inputCls} value={form.materialType} onChange={(e) => setForm({ ...form, materialType: e.target.value })}>
                <option value="notes">{typeLabel.notes}</option>
                <option value="assignment">{typeLabel.assignment}</option>
                <option value="worksheet">{typeLabel.worksheet}</option>
                <option value="model_paper">{typeLabel.model_paper}</option>
              </select>
            </Field>
            <Field label={lang === 'hi' ? 'माध्यम' : 'Medium'}>
              <select className={inputCls} value={form.medium} onChange={(e) => setForm({ ...form, medium: e.target.value })}>
                <option value="both">{lang === 'hi' ? 'हिन्दी + अंग्रेज़ी' : 'Both'}</option>
                <option value="hi">{lang === 'hi' ? 'हिन्दी माध्यम' : 'Hindi'}</option>
                <option value="en">{lang === 'hi' ? 'अंग्रेज़ी माध्यम' : 'English'}</option>
              </select>
            </Field>
          </div>
          <Field label={lang === 'hi' ? 'शीर्षक (English)' : 'Title'} required>
            <input className={inputCls} required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </Field>
          <Field label={lang === 'hi' ? 'शीर्षक (हिन्दी)' : 'Title (Hindi)'}>
            <input className={inputCls} value={form.titleHi} onChange={(e) => setForm({ ...form, titleHi: e.target.value })} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={lang === 'hi' ? 'अध्याय / विषय' : 'Chapter'}>
              <input className={inputCls} value={form.chapter} onChange={(e) => setForm({ ...form, chapter: e.target.value })} />
            </Field>
            <Field label={lang === 'hi' ? 'अंतिम तिथि' : 'Deadline'}>
              <input type="date" className={inputCls} value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />
            </Field>
          </div>
          <Field label={lang === 'hi' ? 'विवरण' : 'Description'}>
            <textarea rows={2} className={inputCls} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </Field>
          <Field label={lang === 'hi' ? 'PDF / फ़ाइल चुनें' : 'Attach PDF / Image'}>
            <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={(e) => setFile(e.target.files?.[0] || null)} className="text-xs" />
          </Field>
          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input type="checkbox" checked={form.allowSubmissions} onChange={(e) => setForm({ ...form, allowSubmissions: e.target.checked })} className="accent-orange-600" />
            {lang === 'hi' ? 'विद्यार्थियों को ऑनलाइन उत्तर जमा करने की अनुमति दें' : 'Allow students to upload submissions'}
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>{lang === 'hi' ? 'रद्द करें' : 'Cancel'}</Button>
            <Button type="submit" disabled={saving}>{saving ? (lang === 'hi' ? 'अपलोड हो रहा है...' : 'Uploading...') : (lang === 'hi' ? 'अपलोड करें' : 'Upload')}</Button>
          </div>
        </form>
      </Modal>

      {/* Student Submission Modal */}
      <Modal open={Boolean(submitTarget)} onClose={() => setSubmitTarget(null)} title={lang === 'hi' ? 'गृहकार्य जमा करें' : 'Submit Assignment'} maxWidthClass="max-w-md">
        <form onSubmit={handleStudentSubmit} className="space-y-4">
          <Field label={lang === 'hi' ? 'टिप्पणी / उत्तर' : 'Note / Answer'}>
            <textarea rows={3} className={inputCls} value={submitNote} onChange={(e) => setSubmitNote(e.target.value)} />
          </Field>
          <Field label={lang === 'hi' ? 'फ़ाइल अपलोड करें (PDF/फ़ोटो)' : 'Upload File (PDF/Image)'}>
            <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setSubmitFile(e.target.files?.[0] || null)} className="text-xs" />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setSubmitTarget(null)}>{lang === 'hi' ? 'रद्द करें' : 'Cancel'}</Button>
            <Button type="submit" disabled={saving}>{lang === 'hi' ? 'जमा करें' : 'Submit'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
