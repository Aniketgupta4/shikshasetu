import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Upload, Download, Trash2, Edit2, Search, Database } from 'lucide-react';
import { api, getApiError } from '../../services/api';
import { useLanguage } from '../../i18n/LanguageContext';
import { useToast } from '../../components/ui/Toast';
import { Button, Card, PageHeader, Modal, Field, Pagination, inputCls, EmptyState } from '../../components/ui';
import { useClientPagination } from '../../components/ui/DataExtras';
import { downloadProtectedFile } from '../../utils/format';

export const QuestionBankPage: React.FC = () => {
  const { lang } = useLanguage();
  const hi = lang === 'hi';
  const toast = useToast();

  const [items, setItems] = useState<any[]>([]);
  const [chapters, setChapters] = useState<string[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ subjectId: '', classId: '', chapter: '', difficulty: '', type: '', search: '' });

  const [modalOpen, setModalOpen] = useState(false);
  const [editItem, setEditItem] = useState<any | null>(null);
  const [form, setForm] = useState({
    classId: '', subjectId: '', chapter: 'General', difficulty: 'medium', type: 'mcq',
    text: '', textHi: '', optA: '', optB: '', optC: '', optD: '', correctAnswer: '', marks: '1', explanation: '',
  });

  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importMeta, setImportMeta] = useState({ classId: '', subjectId: '' });
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<any>(null);
  const qbPage = useClientPagination(items, 15);

  useEffect(() => {
    Promise.all([api.get('/academic/classes'), api.get('/academic/subjects')]).then(([c, s]) => {
      setClasses(c.data.data || []);
      setSubjects(s.data.data || []);
    });
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/question-bank', { params: filters });
      setItems(data.data?.items || []);
      setChapters(data.data?.chapters || []);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
  }, [filters, toast]);

  useEffect(() => { load(); }, [load]);

  const openAdd = () => {
    setEditItem(null);
    setForm({ classId: '', subjectId: '', chapter: 'General', difficulty: 'medium', type: 'mcq', text: '', textHi: '', optA: '', optB: '', optC: '', optD: '', correctAnswer: '', marks: '1', explanation: '' });
    setModalOpen(true);
  };

  const openEdit = (q: any) => {
    setEditItem(q);
    setForm({
      classId: q.classId?._id || q.classId || '',
      subjectId: q.subjectId?._id || q.subjectId || '',
      chapter: q.chapter || 'General',
      difficulty: q.difficulty || 'medium',
      type: q.type || 'mcq',
      text: q.text || '',
      textHi: q.textHi || '',
      optA: q.options?.[0] || '',
      optB: q.options?.[1] || '',
      optC: q.options?.[2] || '',
      optD: q.options?.[3] || '',
      correctAnswer: q.correctAnswer || '',
      marks: String(q.marks || 1),
      explanation: q.explanation || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const options = form.type === 'true_false'
      ? ['True', 'False']
      : form.type === 'mcq'
        ? [form.optA, form.optB, form.optC, form.optD].map((s) => s.trim()).filter(Boolean)
        : [];
    const payload = {
      classId: form.classId || null,
      subjectId: form.subjectId || null,
      chapter: form.chapter.trim() || 'General',
      difficulty: form.difficulty,
      type: form.type,
      text: form.text.trim(),
      textHi: form.textHi.trim(),
      options,
      correctAnswer: form.correctAnswer.trim(),
      marks: Number(form.marks) || 1,
      explanation: form.explanation.trim(),
    };
    try {
      if (editItem) {
        await api.put(`/question-bank/${editItem._id}`, payload);
        toast.success(hi ? 'प्रश्न अपडेट हुआ।' : 'Question updated.');
      } else {
        await api.post('/question-bank', payload);
        toast.success(hi ? 'प्रश्न बैंक में जोड़ा गया।' : 'Question added to bank.');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm(hi ? 'यह प्रश्न हटाना चाहते हैं?' : 'Delete this question from bank?')) return;
    try {
      await api.delete(`/question-bank/${id}`);
      toast.success(hi ? 'प्रश्न हटा दिया गया।' : 'Question deleted.');
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleBulkImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importFile) {
      toast.error(hi ? 'कृपया .xlsx या .csv फ़ाइल चुनें।' : 'Please choose an .xlsx or .csv file.');
      return;
    }
    setImporting(true);
    try {
      const fd = new FormData();
      fd.append('file', importFile);
      if (importMeta.classId) fd.append('classId', importMeta.classId);
      if (importMeta.subjectId) fd.append('subjectId', importMeta.subjectId);
      const { data } = await api.post('/question-bank/import', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setImportResult(data.data);
      toast.success(data.message || 'Imported successfully.');
      load();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={hi ? 'पुनः प्रयोज्य प्रश्न बैंक (Question Bank)' : 'Reusable Question Bank'}
        subtitle={
          hi
            ? 'अध्याय-वार प्रश्न सुरक्षित रखें, Excel/CSV से 50–100 MCQs अपलोड करें और किसी भी ऑनलाइन टेस्ट में रैंडम प्रश्न जोड़ें'
            : 'Store chapter-wise questions, bulk import MCQs from Excel/CSV, and auto-generate random online tests'
        }
        actions={
          <>
            <Button size="sm" variant="outline" onClick={() => downloadProtectedFile('/bulk/templates/questions', 'ShikshaSetu_questions_template.xlsx')}>
              <Download className="w-4 h-4" /> {hi ? 'Excel टेम्पलेट' : 'Template'}
            </Button>
            <Button size="sm" variant="outline" onClick={() => { setImportResult(null); setImportFile(null); setImportOpen(true); }}>
              <Upload className="w-4 h-4" /> {hi ? 'बल्क अपलोड' : 'Bulk Import'}
            </Button>
            <Button size="sm" onClick={openAdd}>
              <Plus className="w-4 h-4" /> {hi ? 'नया प्रश्न' : 'Add Question'}
            </Button>
          </>
        }
      />

      <Card className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            className={`${inputCls} pl-9`}
            placeholder={hi ? 'प्रश्न या अध्याय खोजें...' : 'Search question or chapter...'}
            value={filters.search}
            onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
          />
        </div>
        <select className={inputCls} value={filters.classId} onChange={(e) => setFilters((p) => ({ ...p, classId: e.target.value }))}>
          <option value="">{hi ? 'सभी कक्षाएँ' : 'All Classes'}</option>
          {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
        </select>
        <select className={inputCls} value={filters.subjectId} onChange={(e) => setFilters((p) => ({ ...p, subjectId: e.target.value }))}>
          <option value="">{hi ? 'सभी विषय' : 'All Subjects'}</option>
          {subjects.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
        </select>
        <select className={inputCls} value={filters.chapter} onChange={(e) => setFilters((p) => ({ ...p, chapter: e.target.value }))}>
          <option value="">{hi ? 'सभी अध्याय' : 'All Chapters'}</option>
          {chapters.map((ch) => <option key={ch} value={ch}>{ch}</option>)}
        </select>
        <select className={inputCls} value={filters.difficulty} onChange={(e) => setFilters((p) => ({ ...p, difficulty: e.target.value }))}>
          <option value="">{hi ? 'कठिनाई स्तर' : 'All Difficulty'}</option>
          <option value="easy">{hi ? 'आसान (Easy)' : 'Easy'}</option>
          <option value="medium">{hi ? 'मध्यम (Medium)' : 'Medium'}</option>
          <option value="hard">{hi ? 'कठिन (Hard)' : 'Hard'}</option>
        </select>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">{hi ? 'लोड हो रहा है...' : 'Loading questions...'}</div>
        ) : items.length === 0 ? (
          <EmptyState
            title={hi ? 'प्रश्न बैंक अभी खाली है' : 'Question Bank is empty'}
            description={hi ? 'एक-एक प्रश्न जोड़ें या Excel/CSV से सैकड़ों MCQs एक साथ अपलोड करें।' : 'Add questions manually or bulk import MCQs from Excel/CSV.'}
          />
        ) : (
          <div className="ss-table-wrap">
            <table className="ss-table">
              <thead>
                <tr>
                  <th>{hi ? 'प्रश्न' : 'Question'}</th>
                  <th>{hi ? 'अध्याय / विषय' : 'Chapter / Subject'}</th>
                  <th>{hi ? 'प्रकार / स्तर' : 'Type / Level'}</th>
                  <th>{hi ? 'अंक' : 'Marks'}</th>
                  <th>{hi ? 'कार्य' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody>
                {qbPage.pageItems.map((q) => (
                  <tr key={q._id}>
                    <td className="text-xs max-w-md">
                      <p className="font-semibold text-navy-900">{hi && q.textHi ? q.textHi : q.text}</p>
                      {q.correctAnswer && (
                        <p className="text-[11px] text-emerald-700 mt-0.5">
                          <Database className="w-3 h-3 inline mr-1" />
                          {hi ? 'उत्तर:' : 'Ans:'} {q.correctAnswer}
                        </p>
                      )}
                    </td>
                    <td className="text-xs">
                      <p className="font-medium text-slate-800">{q.chapter}</p>
                      <p className="text-[11px] text-slate-500">{q.subjectId?.name || (hi ? 'स्पेशल / सामान्य' : 'General / Special')} {q.classId?.name ? `• ${q.classId.name}` : ''}</p>
                    </td>
                    <td className="text-xs">
                      <span className="inline-block px-2 py-0.5 rounded bg-slate-100 font-semibold uppercase text-[10px] mr-1">{q.type}</span>
                      <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold capitalize ${
                        q.difficulty === 'hard' ? 'bg-red-100 text-red-700' : q.difficulty === 'easy' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'
                      }`}>{q.difficulty}</span>
                    </td>
                    <td className="text-xs font-bold">{q.marks}</td>
                    <td>
                      <div className="flex gap-1.5">
                        <Button size="sm" variant="outline" onClick={() => openEdit(q)}><Edit2 className="w-3.5 h-3.5" /></Button>
                        <Button size="sm" variant="danger" onClick={() => handleDelete(q._id)}><Trash2 className="w-3.5 h-3.5" /></Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={qbPage.page} totalPages={qbPage.totalPages} total={qbPage.total} onPageChange={qbPage.setPage} />
      </Card>

      {/* Add/Edit Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editItem ? (hi ? 'प्रश्न संपादित करें' : 'Edit Question') : (hi ? 'नया प्रश्न जोड़ें' : 'Add Question to Bank')} maxWidthClass="max-w-2xl">
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid sm:grid-cols-3 gap-3">
            <Field label={hi ? 'कक्षा (वैकल्पिक)' : 'Class (optional)'}>
              <select className={inputCls} value={form.classId} onChange={(e) => setForm((p) => ({ ...p, classId: e.target.value }))}>
                <option value="">{hi ? 'कोई नहीं / सभी' : 'All / None'}</option>
                {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label={hi ? 'विषय (वैकल्पिक)' : 'Subject (optional)'}>
              <select className={inputCls} value={form.subjectId} onChange={(e) => setForm((p) => ({ ...p, subjectId: e.target.value }))}>
                <option value="">{hi ? 'सामान्य / स्पेशल टेस्ट' : 'General / Special'}</option>
                {subjects.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
            </Field>
            <Field label={hi ? 'अध्याय' : 'Chapter'} required>
              <input className={inputCls} value={form.chapter} onChange={(e) => setForm((p) => ({ ...p, chapter: e.target.value }))} required />
            </Field>
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <Field label={hi ? 'प्रकार' : 'Type'}>
              <select className={inputCls} value={form.type} onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))}>
                <option value="mcq">MCQ</option>
                <option value="true_false">True / False</option>
                <option value="short_answer">Short Answer</option>
                <option value="descriptive">Descriptive</option>
              </select>
            </Field>
            <Field label={hi ? 'कठिनाई स्तर' : 'Difficulty'}>
              <select className={inputCls} value={form.difficulty} onChange={(e) => setForm((p) => ({ ...p, difficulty: e.target.value }))}>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </Field>
            <Field label={hi ? 'अंक' : 'Marks'}>
              <input type="number" step="0.5" min="0.5" className={inputCls} value={form.marks} onChange={(e) => setForm((p) => ({ ...p, marks: e.target.value }))} />
            </Field>
          </div>
          <Field label={hi ? 'प्रश्न (English)' : 'Question Text (English)'} required>
            <textarea rows={2} className={inputCls} value={form.text} onChange={(e) => setForm((p) => ({ ...p, text: e.target.value }))} required />
          </Field>
          <Field label={hi ? 'प्रश्न (हिन्दी - वैकल्पिक)' : 'Question Text (Hindi - optional)'}>
            <textarea rows={2} className={inputCls} value={form.textHi} onChange={(e) => setForm((p) => ({ ...p, textHi: e.target.value }))} />
          </Field>
          {form.type === 'mcq' && (
            <div className="grid sm:grid-cols-2 gap-2.5">
              <Field label="Option A"><input className={inputCls} value={form.optA} onChange={(e) => setForm((p) => ({ ...p, optA: e.target.value }))} /></Field>
              <Field label="Option B"><input className={inputCls} value={form.optB} onChange={(e) => setForm((p) => ({ ...p, optB: e.target.value }))} /></Field>
              <Field label="Option C"><input className={inputCls} value={form.optC} onChange={(e) => setForm((p) => ({ ...p, optC: e.target.value }))} /></Field>
              <Field label="Option D"><input className={inputCls} value={form.optD} onChange={(e) => setForm((p) => ({ ...p, optD: e.target.value }))} /></Field>
            </div>
          )}
          <Field label={hi ? 'सही उत्तर (Exact option text या True/False)' : 'Correct Answer'}>
            <input className={inputCls} value={form.correctAnswer} onChange={(e) => setForm((p) => ({ ...p, correctAnswer: e.target.value }))} />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setModalOpen(false)}>{hi ? 'रद्द करें' : 'Cancel'}</Button>
            <Button type="submit" size="sm">{hi ? 'सुरक्षित करें' : 'Save Question'}</Button>
          </div>
        </form>
      </Modal>

      {/* Bulk Upload Modal */}
      <Modal open={importOpen} onClose={() => setImportOpen(false)} title={hi ? 'Excel / CSV से बल्क प्रश्न अपलोड' : 'Bulk Import Questions (Excel / CSV)'} maxWidthClass="max-w-lg">
        <form onSubmit={handleBulkImport} className="space-y-4">
          <p className="text-xs text-slate-600">
            {hi
              ? 'टेम्पलेट डाउनलोड करें, उसमें 50–100+ MCQs भरें और .xlsx या .csv फ़ाइल यहाँ अपलोड करें।'
              : 'Download the Excel template, fill in 50–100+ MCQs, and upload the .xlsx or .csv file here.'}
          </p>
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label={hi ? 'कक्षा लागू करें (वैकल्पिक)' : 'Assign Class (optional)'}>
              <select className={inputCls} value={importMeta.classId} onChange={(e) => setImportMeta((p) => ({ ...p, classId: e.target.value }))}>
                <option value="">{hi ? 'कोई नहीं / सभी' : 'None / All'}</option>
                {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label={hi ? 'विषय लागू करें (वैकल्पिक)' : 'Assign Subject (optional)'}>
              <select className={inputCls} value={importMeta.subjectId} onChange={(e) => setImportMeta((p) => ({ ...p, subjectId: e.target.value }))}>
                <option value="">{hi ? 'सामान्य / स्पेशल टेस्ट' : 'General / Special'}</option>
                {subjects.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
            </Field>
          </div>
          <Field label={hi ? 'Excel (.xlsx) या CSV (.csv) फ़ाइल' : 'Spreadsheet File (.xlsx / .csv)'} required>
            <input type="file" accept=".xlsx,.csv" className={inputCls} onChange={(e) => setImportFile(e.target.files?.[0] || null)} required />
          </Field>
          {importResult && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs space-y-1">
              <p className="font-bold text-emerald-900">
                Imported: {importResult.createdCount} | Skipped: {importResult.skippedCount}
              </p>
              {importResult.errors?.length > 0 && (
                <ul className="list-disc pl-4 text-red-700 max-h-28 overflow-auto">
                  {importResult.errors.map((er: any, idx: number) => (
                    <li key={idx}>Row {er.row}: {er.reason}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <div className="flex justify-between items-center pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => downloadProtectedFile('/bulk/templates/questions', 'ShikshaSetu_questions_template.xlsx')}>
              <Download className="w-3.5 h-3.5" /> {hi ? 'टेम्पलेट' : 'Template'}
            </Button>
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setImportOpen(false)}>{hi ? 'बंद करें' : 'Close'}</Button>
              <Button type="submit" size="sm" disabled={importing}>{importing ? (hi ? 'अपलोड हो रहा है...' : 'Importing...') : (hi ? 'अपलोड करें' : 'Import Now')}</Button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
};
