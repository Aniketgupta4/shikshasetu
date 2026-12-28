import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Trash2, Edit2, Star, Globe, ExternalLink, History, Play } from 'lucide-react';
import { api, getApiError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { useToast } from '../../components/ui/Toast';
import { Button, Card, PageHeader, Modal, Field, Pagination, inputCls, EmptyState } from '../../components/ui';
import { HistoryModal, useClientPagination } from '../../components/ui/DataExtras';

const CATEGORIES = ['Lecture', 'One-Shot Revision', 'Exam Tips', 'Practical', 'Motivation', 'Other'];

export const VideoLecturesManagePage: React.FC = () => {
  const { user } = useAuth();
  const { lang } = useLanguage();
  const hi = lang === 'hi';
  const toast = useToast();
  const isAdmin = user?.role === 'super_admin';

  const [videos, setVideos] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editItem, setEditItem] = useState<any | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    title: '', titleHi: '', description: '', youtubeUrl: '',
    classId: '', stream: 'General', subjectId: '', chapter: 'General',
    category: 'Lecture', medium: 'Bilingual', durationLabel: '',
    isPublished: true, isFeaturedOnHomepage: true, isRecommended: false,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/videos');
      setVideos(data.data || []);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
    Promise.all([api.get('/academic/classes'), api.get('/academic/subjects')]).then(([c, s]) => {
      setClasses(c.data.data || []);
      setSubjects(s.data.data || []);
    });
  }, [load]);

  const vidPage = useClientPagination(videos, 10);

  const openAdd = () => {
    setEditItem(null);
    setForm({
      title: '', titleHi: '', description: '', youtubeUrl: '',
      classId: '', stream: 'General', subjectId: '', chapter: 'General',
      category: 'Lecture', medium: 'Bilingual', durationLabel: '',
      isPublished: true, isFeaturedOnHomepage: true, isRecommended: false,
    });
    setModalOpen(true);
  };

  const openEdit = (v: any) => {
    setEditItem(v);
    setForm({
      title: v.title || '', titleHi: v.titleHi || '', description: v.description || '',
      youtubeUrl: v.youtubeUrl || '',
      classId: v.classId?._id || v.classId || '',
      stream: v.stream || 'General',
      subjectId: v.subjectId?._id || v.subjectId || '',
      chapter: v.chapter || 'General',
      category: v.category || 'Lecture',
      medium: v.medium || 'Bilingual',
      durationLabel: v.durationLabel || '',
      isPublished: Boolean(v.isPublished),
      isFeaturedOnHomepage: Boolean(v.isFeaturedOnHomepage),
      isRecommended: Boolean(v.isRecommended),
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editItem) {
        await api.put(`/videos/${editItem._id}`, form);
        toast.success(hi ? 'वीडियो अपडेट हो गया।' : 'Video updated.');
      } else {
        await api.post('/videos', form);
        toast.success(hi ? 'वीडियो लेक्चर जोड़ा गया।' : 'Video lecture added.');
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const toggleFlag = async (v: any, field: 'isRecommended' | 'isFeaturedOnHomepage') => {
    try {
      await api.put(`/videos/${v._id}`, { [field]: !v[field] });
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleDelete = async (v: any) => {
    if (!confirm(hi ? `"${v.title}" वीडियो हटाएँ?` : `Delete video "${v.title}"?`)) return;
    try {
      await api.delete(`/videos/${v._id}`);
      toast.success(hi ? 'वीडियो हटा दिया गया।' : 'Video deleted.');
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={hi ? 'वीडियो लेक्चर्स प्रबंधन (YouTube Hub)' : 'Video Lectures / Study Channel'}
        subtitle={hi ? 'YouTube लिंक पेस्ट करें — शून्य स्टोरेज खर्च में छात्र सीधे होमपेज और /videos पर देख सकेंगे' : 'Curate YouTube lecture & exam-tip links with zero storage cost'}
        actions={
          <>
            {isAdmin && (
              <Button size="sm" variant="outline" onClick={() => setHistoryOpen(true)}>
                <History className="w-3.5 h-3.5" /> {hi ? 'इतिहास' : 'History'}
              </Button>
            )}
            <Link to="/videos" target="_blank">
              <Button size="sm" variant="outline"><ExternalLink className="w-3.5 h-3.5" /> {hi ? 'लाइव पेज' : 'View Hub'}</Button>
            </Link>
            <Button size="sm" onClick={openAdd}><Plus className="w-4 h-4" /> {hi ? 'वीडियो जोड़ें' : 'Add Video'}</Button>
          </>
        }
      />

      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">{hi ? 'लोड हो रहा है...' : 'Loading...'}</div>
        ) : videos.length === 0 ? (
          <EmptyState title={hi ? 'अभी कोई वीडियो लेक्चर नहीं जोड़ा गया' : 'No video lectures yet'} />
        ) : (
          <div className="ss-table-wrap">
            <table className="ss-table">
              <thead>
                <tr>
                  <th>{hi ? 'वीडियो' : 'Video'}</th>
                  <th>{hi ? 'कक्षा / अध्याय' : 'Class / Chapter'}</th>
                  <th>{hi ? 'प्रकार' : 'Category'}</th>
                  <th>{hi ? 'फ्लैग्स' : 'Flags'}</th>
                  <th>{hi ? 'व्यूज़' : 'Views'}</th>
                  <th>{hi ? 'कार्य' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody>
                {vidPage.pageItems.map((v) => {
                  const canEdit = isAdmin || String(v.uploadedBy) === String(user?._id);
                  return (
                    <tr key={v._id}>
                      <td className="text-xs max-w-sm">
                        <div className="flex items-center gap-3">
                          <img src={`https://img.youtube.com/vi/${v.youtubeId}/default.jpg`} alt="" className="w-16 h-11 rounded-lg object-cover shrink-0 bg-slate-200" />
                          <div className="min-w-0">
                            <p className="font-bold text-navy-900 truncate">{hi && v.titleHi ? v.titleHi : v.title}</p>
                            <a href={v.youtubeUrl} target="_blank" rel="noreferrer" className="text-[11px] text-orange-600 hover:underline inline-flex items-center gap-1">
                              <Play className="w-3 h-3" /> YouTube
                            </a>
                          </div>
                        </div>
                      </td>
                      <td className="text-xs">
                        <p className="font-semibold text-navy-900">{v.classId?.name || 'All'} {v.subjectId?.name ? `• ${v.subjectId.name}` : ''}</p>
                        <p className="text-[11px] text-slate-500">{v.chapter}</p>
                      </td>
                      <td className="text-xs"><span className="px-2 py-0.5 rounded bg-orange-50 text-orange-800 text-[10px] font-bold">{v.category}</span></td>
                      <td>
                        <div className="flex gap-1.5">
                          <button type="button" disabled={!canEdit} onClick={() => toggleFlag(v, 'isRecommended')} className={`p-1.5 rounded-lg border cursor-pointer disabled:opacity-40 ${v.isRecommended ? 'bg-amber-50 border-amber-300 text-amber-600' : 'bg-white border-slate-200 text-slate-400'}`}>
                            <Star className={`w-3.5 h-3.5 ${v.isRecommended ? 'fill-amber-400' : ''}`} />
                          </button>
                          <button type="button" disabled={!canEdit} onClick={() => toggleFlag(v, 'isFeaturedOnHomepage')} className={`p-1.5 rounded-lg border cursor-pointer disabled:opacity-40 ${v.isFeaturedOnHomepage ? 'bg-orange-50 border-orange-300 text-orange-600' : 'bg-white border-slate-200 text-slate-400'}`}>
                            <Globe className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                      <td className="text-xs font-semibold">{v.viewCount || 0}</td>
                      <td>
                        {canEdit && (
                          <div className="flex gap-1.5">
                            <Button size="sm" variant="outline" onClick={() => openEdit(v)}><Edit2 className="w-3.5 h-3.5" /></Button>
                            <Button size="sm" variant="danger" onClick={() => handleDelete(v)}><Trash2 className="w-3.5 h-3.5" /></Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={vidPage.page} totalPages={vidPage.totalPages} total={vidPage.total} onPageChange={vidPage.setPage} />
      </Card>

      <HistoryModal open={historyOpen} onClose={() => setHistoryOpen(false)} entityType="VideoLecture" title={hi ? 'वीडियो लेक्चर्स इतिहास' : 'Video Lectures History'} />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editItem ? (hi ? 'वीडियो संपादित करें' : 'Edit Video Lecture') : (hi ? 'नया YouTube वीडियो जोड़ें' : 'Add YouTube Video Lecture')} maxWidthClass="max-w-2xl">
        <form onSubmit={handleSave} className="space-y-3.5">
          <Field label="YouTube Video / Live / Shorts URL" required>
            <input className={inputCls} required value={form.youtubeUrl} onChange={(e) => setForm({ ...form, youtubeUrl: e.target.value })} placeholder="https://www.youtube.com/watch?v=... or /live/... or youtu.be/..." />
          </Field>
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label={hi ? 'शीर्षक (English)' : 'Title (English)'} required>
              <input className={inputCls} required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </Field>
            <Field label={hi ? 'शीर्षक (हिन्दी - वैकल्पिक)' : 'Title (Hindi - optional)'}>
              <input className={inputCls} value={form.titleHi} onChange={(e) => setForm({ ...form, titleHi: e.target.value })} />
            </Field>
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <Field label={hi ? 'कक्षा' : 'Class'}>
              <select className={inputCls} value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value })}>
                <option value="">{hi ? 'सभी कक्षाएँ' : 'All Classes'}</option>
                {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label={hi ? 'विषय' : 'Subject'}>
              <select className={inputCls} value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })}>
                <option value="">{hi ? 'सामान्य' : 'General'}</option>
                {subjects.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
            </Field>
            <Field label={hi ? 'अध्याय' : 'Chapter'}>
              <input className={inputCls} value={form.chapter} onChange={(e) => setForm({ ...form, chapter: e.target.value })} />
            </Field>
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <Field label={hi ? 'प्रकार' : 'Category'}>
              <select className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
            <Field label={hi ? 'माध्यम' : 'Medium'}>
              <select className={inputCls} value={form.medium} onChange={(e) => setForm({ ...form, medium: e.target.value })}>
                {['Bilingual', 'Hindi', 'English'].map((m) => <option key={m}>{m}</option>)}
              </select>
            </Field>
            <Field label={hi ? 'अवधि (जैसे 18:40)' : 'Duration (e.g. 18:40)'}>
              <input className={inputCls} value={form.durationLabel} onChange={(e) => setForm({ ...form, durationLabel: e.target.value })} />
            </Field>
          </div>
          <Field label={hi ? 'संक्षिप्त विवरण' : 'Description'}>
            <textarea rows={2} className={inputCls} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </Field>
          <div className="flex flex-wrap gap-5 text-xs">
            <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
              <input type="checkbox" checked={form.isFeaturedOnHomepage} onChange={(e) => setForm({ ...form, isFeaturedOnHomepage: e.target.checked })} />
              {hi ? 'होमपेज पर दिखाएँ' : 'Feature on Homepage'}
            </label>
            <label className="inline-flex items-center gap-2 font-semibold text-amber-700 cursor-pointer">
              <input type="checkbox" checked={form.isRecommended} onChange={(e) => setForm({ ...form, isRecommended: e.target.checked })} />
              {hi ? 'महत्वपूर्ण (Star)' : 'Recommended'}
            </label>
            <label className="inline-flex items-center gap-2 font-semibold text-emerald-700 cursor-pointer">
              <input type="checkbox" checked={form.isPublished} onChange={(e) => setForm({ ...form, isPublished: e.target.checked })} />
              {hi ? 'प्रकाशित' : 'Published'}
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <Button type="button" variant="outline" size="sm" onClick={() => setModalOpen(false)}>{hi ? 'रद्द करें' : 'Cancel'}</Button>
            <Button type="submit" size="sm" disabled={saving}>{saving ? 'Saving...' : (hi ? 'सुरक्षित करें' : 'Save Video')}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
