import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Upload,
  Trash2,
  Edit2,
  Star,
  Globe,
  Download,
  ExternalLink,
  KeyRound,
  FileText,
  History,
} from 'lucide-react';
import { api, getApiError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { useToast } from '../../components/ui/Toast';
import { Button, Card, PageHeader, Modal, Field, Pagination, inputCls, EmptyState } from '../../components/ui';
import { HistoryModal, useClientPagination } from '../../components/ui/DataExtras';

const CATEGORIES = ['PYQ', 'Model Paper', 'Pre-Board', 'Half-Yearly', 'Blueprint', 'Marking Scheme', 'Other'];

export const QuestionPapersManagePage: React.FC = () => {
  const { user } = useAuth();
  const { lang } = useLanguage();
  const hi = lang === 'hi';
  const toast = useToast();
  const isAdmin = user?.role === 'super_admin';

  const [papers, setPapers] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [onlineTests, setOnlineTests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterClass, setFilterClass] = useState('');
  const [filterCategory, setFilterCategory] = useState('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const paperPage = useClientPagination(papers, 12);
  const [editItem, setEditItem] = useState<any | null>(null);
  const [saving, setSaving] = useState(false);
  const [paperFile, setPaperFile] = useState<File | null>(null);
  const [solutionFile, setSolutionFile] = useState<File | null>(null);

  const [form, setForm] = useState({
    title: '',
    titleHi: '',
    description: '',
    descriptionHi: '',
    classId: '',
    stream: 'General',
    subjectId: '',
    category: 'PYQ',
    examYear: String(new Date().getFullYear()),
    medium: 'Bilingual',
    visibility: 'public',
    isPublished: true,
    isFeaturedOnHomepage: true,
    isRecommended: false,
    linkedOnlineTestId: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (filterClass) params.classId = filterClass;
      if (filterCategory !== 'All') params.category = filterCategory;
      const { data } = await api.get('/papers', { params });
      setPapers(data.data?.papers || []);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
  }, [filterClass, filterCategory, toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    Promise.all([
      api.get('/academic/classes'),
      api.get('/academic/subjects'),
      api.get('/online-tests').catch(() => ({ data: { data: [] } })),
    ]).then(([c, s, t]) => {
      setClasses(c.data.data || []);
      setSubjects(s.data.data || []);
      setOnlineTests(t.data.data || []);
    });
  }, []);

  const openAdd = () => {
    setEditItem(null);
    setPaperFile(null);
    setSolutionFile(null);
    setForm({
      title: '',
      titleHi: '',
      description: '',
      descriptionHi: '',
      classId: classes[0]?._id || '',
      stream: 'General',
      subjectId: '',
      category: 'PYQ',
      examYear: String(new Date().getFullYear()),
      medium: 'Bilingual',
      visibility: 'public',
      isPublished: true,
      isFeaturedOnHomepage: true,
      isRecommended: false,
      linkedOnlineTestId: '',
    });
    setModalOpen(true);
  };

  const openEdit = (p: any) => {
    setEditItem(p);
    setPaperFile(null);
    setSolutionFile(null);
    setForm({
      title: p.title || '',
      titleHi: p.titleHi || '',
      description: p.description || '',
      descriptionHi: p.descriptionHi || '',
      classId: p.classId?._id || p.classId || '',
      stream: p.stream || 'General',
      subjectId: p.subjectId?._id || p.subjectId || '',
      category: p.category || 'PYQ',
      examYear: String(p.examYear || new Date().getFullYear()),
      medium: p.medium || 'Bilingual',
      visibility: p.visibility || 'public',
      isPublished: Boolean(p.isPublished),
      isFeaturedOnHomepage: Boolean(p.isFeaturedOnHomepage),
      isRecommended: Boolean(p.isRecommended),
      linkedOnlineTestId: p.linkedOnlineTestId || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editItem && !paperFile) {
      toast.error(hi ? 'कृपया प्रश्न-पत्र PDF फ़ाइल चुनें।' : 'Please select a Question Paper PDF.');
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, String(v)));
      if (paperFile) fd.append('paperFile', paperFile);
      if (solutionFile) fd.append('solutionFile', solutionFile);

      if (editItem) {
        await api.put(`/papers/${editItem._id}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
        toast.success(hi ? 'प्रश्न-पत्र अपडेट हो गया।' : 'Question paper updated.');
      } else {
        await api.post('/papers', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
        toast.success(hi ? 'प्रश्न-पत्र सफलतापूर्वक अपलोड हो गया।' : 'Question paper uploaded.');
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const quickToggle = async (p: any, field: 'isFeaturedOnHomepage' | 'isRecommended' | 'isPublished') => {
    try {
      await api.put(`/papers/${p._id}`, { [field]: !p[field] });
      toast.success(hi ? 'अपडेट किया गया।' : 'Updated.');
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleDelete = async (p: any) => {
    if (!confirm(hi ? `"${p.title}" को स्थायी रूप से हटाएँ?` : `Delete "${p.title}" permanently?`)) return;
    try {
      await api.delete(`/papers/${p._id}`);
      toast.success(hi ? 'प्रश्न-पत्र हटा दिया गया।' : 'Paper deleted.');
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleDownload = async (p: any, kind: 'paper' | 'solution') => {
    const res = await api.get(`/papers/${p._id}/file?kind=${kind}&mode=attachment`, { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = kind === 'solution' ? (p.solutionOriginalName || 'solution.pdf') : (p.paperOriginalName || 'paper.pdf');
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={hi ? 'PYQ एवं मॉडल प्रश्न-पत्र प्रबंधन' : 'PYQ & Model Question Papers'}
        subtitle={
          hi
            ? 'पिछले वर्षों के प्रश्न-पत्र, मॉडल पेपर, ब्लूप्रिंट और उत्तर-कुंजी अपलोड करें — छात्र होमपेज से भी देख सकते हैं'
            : 'Upload PYQs, Model Papers, Blueprints & Answer Keys. Public papers appear automatically on the Homepage and /papers'
        }
        actions={
          <>
            {isAdmin && (
              <Button size="sm" variant="outline" onClick={() => setHistoryOpen(true)}>
                <History className="w-3.5 h-3.5" /> {hi ? 'इतिहास' : 'History'}
              </Button>
            )}
            <Link to="/papers" target="_blank">
              <Button size="sm" variant="outline">
                <ExternalLink className="w-3.5 h-3.5" /> {hi ? 'लाइव पेज देखें' : 'View Public Hub'}
              </Button>
            </Link>
            <Button size="sm" onClick={openAdd}>
              <Plus className="w-4 h-4" /> {hi ? 'नया पेपर अपलोड करें' : 'Upload Paper'}
            </Button>
          </>
        }
      />

      <Card className="p-4 flex flex-wrap gap-3 items-center">
        <select className={`${inputCls} w-48`} value={filterClass} onChange={(e) => setFilterClass(e.target.value)}>
          <option value="">{hi ? 'सभी कक्षाएँ' : 'All Classes'}</option>
          {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
        </select>
        <select className={`${inputCls} w-48`} value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}>
          <option value="All">{hi ? 'सभी प्रकार' : 'All Categories'}</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <span className="ml-auto text-xs text-slate-500 font-semibold">
          {papers.length} {hi ? 'पेपर' : 'papers'}
        </span>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">{hi ? 'लोड हो रहा है...' : 'Loading...'}</div>
        ) : papers.length === 0 ? (
          <EmptyState
            title={hi ? 'अभी कोई प्रश्न-पत्र अपलोड नहीं है' : 'No question papers uploaded yet'}
            description={hi ? '"नया पेपर अपलोड करें" बटन दबाकर PYQ या मॉडल पेपर PDF जोड़ें।' : 'Click Upload Paper to add your first PYQ, Model Paper, or Answer Key PDF.'}
          />
        ) : (
          <div className="ss-table-wrap">
            <table className="ss-table">
              <thead>
                <tr>
                  <th>{hi ? 'शीर्षक / विषय' : 'Title / Subject'}</th>
                  <th>{hi ? 'कक्षा / वर्ष' : 'Class / Year'}</th>
                  <th>{hi ? 'प्रकार / माध्यम' : 'Category / Medium'}</th>
                  <th>{hi ? 'स्थिति' : 'Flags'}</th>
                  <th>{hi ? 'आँकड़े' : 'Stats'}</th>
                  <th>{hi ? 'कार्य' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody>
                {paperPage.pageItems.map((p) => {
                  const canEdit = isAdmin || String(p.uploadedBy) === String(user?._id);
                  return (
                    <tr key={p._id}>
                      <td className="text-xs max-w-xs">
                        <div className="flex items-start gap-2">
                          <FileText className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                          <div>
                            <p className="font-bold text-navy-900">{hi && p.titleHi ? p.titleHi : p.title}</p>
                            <p className="text-[11px] text-slate-500">
                              {p.subjectId?.name || (hi ? 'सामान्य' : 'General')}
                              {p.hasSolution && (
                                <span className="ml-2 inline-flex items-center gap-0.5 text-emerald-700 font-semibold">
                                  <KeyRound className="w-3 h-3" /> Solution
                                </span>
                              )}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="text-xs">
                        <p className="font-semibold text-navy-900">{p.classId?.name || '-'}</p>
                        <p className="text-[11px] text-slate-500">{p.examYear} {p.stream !== 'General' ? `• ${p.stream}` : ''}</p>
                      </td>
                      <td className="text-xs">
                        <span className="px-2 py-0.5 rounded bg-orange-50 text-orange-800 font-bold text-[10px]">{p.category}</span>
                        <p className="text-[11px] text-slate-500 mt-0.5">{p.medium} • {p.visibility === 'public' ? 'Public' : 'Portal Only'}</p>
                      </td>
                      <td>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={!canEdit}
                            onClick={() => quickToggle(p, 'isRecommended')}
                            title={hi ? 'महत्वपूर्ण (Board Pick)' : 'Toggle Recommended'}
                            className={`p-1.5 rounded-lg border transition cursor-pointer disabled:opacity-40 ${
                              p.isRecommended ? 'bg-amber-50 border-amber-300 text-amber-600' : 'bg-white border-slate-200 text-slate-400'
                            }`}
                          >
                            <Star className={`w-3.5 h-3.5 ${p.isRecommended ? 'fill-amber-400' : ''}`} />
                          </button>
                          <button
                            type="button"
                            disabled={!canEdit}
                            onClick={() => quickToggle(p, 'isFeaturedOnHomepage')}
                            title={hi ? 'होमपेज पर दिखाएँ' : 'Toggle Homepage Feature'}
                            className={`p-1.5 rounded-lg border transition cursor-pointer disabled:opacity-40 ${
                              p.isFeaturedOnHomepage ? 'bg-orange-50 border-orange-300 text-orange-600' : 'bg-white border-slate-200 text-slate-400'
                            }`}
                          >
                            <Globe className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                      <td className="text-[11px] text-slate-600">
                        <p>{p.downloadCount || 0} dl</p>
                        <p>{p.viewCount || 0} views</p>
                      </td>
                      <td>
                        <div className="flex items-center gap-1.5">
                          <Button size="sm" variant="outline" onClick={() => handleDownload(p, 'paper')} title="Download Paper PDF">
                            <Download className="w-3.5 h-3.5" />
                          </Button>
                          {canEdit && (
                            <>
                              <Button size="sm" variant="outline" onClick={() => openEdit(p)}>
                                <Edit2 className="w-3.5 h-3.5" />
                              </Button>
                              <Button size="sm" variant="danger" onClick={() => handleDelete(p)}>
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={paperPage.page} totalPages={paperPage.totalPages} total={paperPage.total} onPageChange={paperPage.setPage} />
      </Card>
      <HistoryModal open={historyOpen} onClose={() => setHistoryOpen(false)} entityType="QuestionPaper" title={hi ? 'प्रश्न-पत्र इतिहास' : 'Question Papers History'} />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editItem ? (hi ? 'प्रश्न-पत्र संपादित करें' : 'Edit Question Paper') : (hi ? 'नया प्रश्न-पत्र / PYQ अपलोड करें' : 'Upload PYQ / Model Question Paper')}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label={hi ? 'शीर्षक (English)' : 'Title (English)'} required>
              <input className={inputCls} required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Class 10 Science Board Paper 2026" />
            </Field>
            <Field label={hi ? 'शीर्षक (हिन्दी - वैकल्पिक)' : 'Title (Hindi - optional)'}>
              <input className={inputCls} value={form.titleHi} onChange={(e) => setForm({ ...form, titleHi: e.target.value })} placeholder="जैसे: कक्षा 10 विज्ञान बोर्ड पेपर 2026" />
            </Field>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <Field label={hi ? 'कक्षा' : 'Class'} required>
              <select className={inputCls} required value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value })}>
                <option value="">Select Class</option>
                {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label={hi ? 'विषय (वैकल्पिक)' : 'Subject (optional)'}>
              <select className={inputCls} value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })}>
                <option value="">{hi ? 'सामान्य / सभी' : 'General / All'}</option>
                {subjects.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
            </Field>
            <Field label={hi ? 'स्ट्रीम' : 'Stream'}>
              <select className={inputCls} value={form.stream} onChange={(e) => setForm({ ...form, stream: e.target.value })}>
                {['General', 'Science', 'Commerce', 'Arts'].map((s) => <option key={s}>{s}</option>)}
              </select>
            </Field>
          </div>

          <div className="grid sm:grid-cols-4 gap-3">
            <Field label={hi ? 'प्रकार' : 'Category'}>
              <select className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
            <Field label={hi ? 'वर्ष' : 'Exam Year'} required>
              <input type="number" min={2010} max={2035} className={inputCls} required value={form.examYear} onChange={(e) => setForm({ ...form, examYear: e.target.value })} />
            </Field>
            <Field label={hi ? 'माध्यम' : 'Medium'}>
              <select className={inputCls} value={form.medium} onChange={(e) => setForm({ ...form, medium: e.target.value })}>
                {['Bilingual', 'Hindi', 'English'].map((m) => <option key={m}>{m}</option>)}
              </select>
            </Field>
            <Field label={hi ? 'दृश्यता' : 'Visibility'}>
              <select className={inputCls} value={form.visibility} onChange={(e) => setForm({ ...form, visibility: e.target.value })}>
                <option value="public">{hi ? 'सार्वजनिक (Homepage)' : 'Public (Homepage)'}</option>
                <option value="students_only">{hi ? 'केवल लॉगिन छात्र' : 'Students Only'}</option>
              </select>
            </Field>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <Field label={editItem ? (hi ? 'नया प्रश्न-पत्र PDF (वैकल्पिक)' : 'Replace Paper PDF (optional)') : (hi ? 'प्रश्न-पत्र PDF (अनिवार्य)' : 'Question Paper PDF (required)')} required={!editItem}>
              <input type="file" accept="application/pdf" className={inputCls} required={!editItem} onChange={(e) => setPaperFile(e.target.files?.[0] || null)} />
            </Field>
            <Field label={hi ? 'उत्तर-कुंजी / Solution PDF (वैकल्पिक)' : 'Solution / Answer Key PDF (optional)'}>
              <input type="file" accept="application/pdf" className={inputCls} onChange={(e) => setSolutionFile(e.target.files?.[0] || null)} />
            </Field>
          </div>

          <Field label={hi ? 'ऑनलाइन प्रैक्टिस टेस्ट लिंक (वैकल्पिक)' : 'Link Online Practice Test (optional)'}>
            <select className={inputCls} value={form.linkedOnlineTestId} onChange={(e) => setForm({ ...form, linkedOnlineTestId: e.target.value })}>
              <option value="">{hi ? 'कोई नहीं' : 'None'}</option>
              {onlineTests.map((t) => <option key={t._id} value={t._id}>{t.title}</option>)}
            </select>
          </Field>

          <Field label={hi ? 'संक्षिप्त विवरण (वैकल्पिक)' : 'Description (optional)'}>
            <textarea rows={2} className={inputCls} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </Field>

          <div className="flex flex-wrap gap-5 text-xs pt-1">
            <label className="inline-flex items-center gap-2 font-semibold text-navy-900 cursor-pointer">
              <input type="checkbox" checked={form.isFeaturedOnHomepage} onChange={(e) => setForm({ ...form, isFeaturedOnHomepage: e.target.checked })} />
              {hi ? 'होमपेज पर दिखाएँ' : 'Feature on Homepage'}
            </label>
            <label className="inline-flex items-center gap-2 font-semibold text-amber-700 cursor-pointer">
              <input type="checkbox" checked={form.isRecommended} onChange={(e) => setForm({ ...form, isRecommended: e.target.checked })} />
              {hi ? 'बोर्ड महत्वपूर्ण (Star)' : 'Mark as Recommended (Star)'}
            </label>
            <label className="inline-flex items-center gap-2 font-semibold text-emerald-700 cursor-pointer">
              <input type="checkbox" checked={form.isPublished} onChange={(e) => setForm({ ...form, isPublished: e.target.checked })} />
              {hi ? 'प्रकाशित करें' : 'Published'}
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <Button type="button" variant="outline" size="sm" onClick={() => setModalOpen(false)}>{hi ? 'रद्द करें' : 'Cancel'}</Button>
            <Button type="submit" size="sm" disabled={saving}>
              <Upload className="w-3.5 h-3.5" /> {saving ? (hi ? 'अपलोड हो रहा है...' : 'Uploading...') : editItem ? (hi ? 'अपडेट करें' : 'Save Changes') : (hi ? 'अपलोड करें' : 'Upload Paper')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
