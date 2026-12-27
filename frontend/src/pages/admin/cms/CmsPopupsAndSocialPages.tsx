import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Trash2, Edit3, Eye, Save, Bell, Share2 } from 'lucide-react';
import { api, getApiError } from '../../../services/api';
import { useCms } from '../../../context/CmsContext';
import { useToast } from '../../../components/ui/Toast';
import { Button, Card, PageHeader, Modal, ConfirmDialog, Field, inputCls, StatusBadge, EmptyState } from '../../../components/ui';
import { MediaUploader } from './MediaUploader';
import { formatDate } from '../../../utils/format';

const CATEGORIES = [
  'Examination Scheduled',
  'Online Test Available',
  'Examination Starting Soon',
  'Examination Result Declared',
  'School Holiday',
  'Admission Open',
  'Admission Deadline',
  'Important School Notice',
  'Parent-Teacher Meeting',
  'School Event',
  'Emergency Notice',
];

export const CmsPopupsPage: React.FC = () => {
  const toast = useToast();
  const [items, setItems] = useState<any[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [previewItem, setPreviewItem] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [form, setForm] = useState<any>({});

  const load = useCallback(async () => {
    const { data } = await api.get('/cms/popups');
    setItems(data.data || []);
  }, []);

  useEffect(() => { load(); }, [load]);

  const openCreate = () => {
    setForm({
      category: 'Important School Notice',
      title: '',
      titleHi: '',
      description: '',
      descriptionHi: '',
      priority: 'Important',
      metaInfo: '',
      actionLabel: 'View Details',
      actionLink: '/notices',
      attachmentUrl: '',
      publishAt: new Date().toISOString().slice(0, 16),
      expiresAt: '',
      status: 'published',
      showAsPopup: true,
      showInCenter: true,
      displayMode: 'until_dismissed',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (form._id) await api.put(`/cms/popups/${form._id}`, form);
      else await api.post('/cms/popups', form);
      toast.success('Popup notification saved & published!');
      setModalOpen(false);
      load();
    } catch (err) { toast.error(getApiError(err)); }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Popup Notifications & Announcements"
        subtitle="Manage prominent floating popup announcements for exams, results, holidays & urgent notices"
        actions={<Button size="sm" onClick={openCreate}><Plus className="w-4 h-4" /> Create Popup</Button>}
      />

      {items.length === 0 ? (
        <Card><EmptyState title="No popup notifications created yet" /></Card>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((n) => (
            <Card key={n._id} className="p-5 flex flex-col justify-between gap-3 border-t-4 border-t-orange-500">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 text-[10px] font-bold uppercase">{n.category}</span>
                  <StatusBadge status={n.status} />
                </div>
                <h2 className="font-bold text-navy-900 text-sm line-clamp-2">{n.title}</h2>
                <p className="text-xs text-slate-600 line-clamp-2">{n.description}</p>
                <p className="text-[11px] text-slate-500">Priority: <strong>{n.priority}</strong> • Expires: {n.expiresAt ? formatDate(n.expiresAt) : 'Never'}</p>
              </div>
              <div className="flex items-center gap-1.5 pt-2 border-t border-slate-100">
                <Button size="sm" variant="outline" onClick={() => setPreviewItem(n)}><Eye className="w-3.5 h-3.5" /> Preview</Button>
                <Button size="sm" variant="outline" onClick={() => { setForm({ ...n, publishAt: n.publishAt ? String(n.publishAt).slice(0, 16) : '', expiresAt: n.expiresAt ? String(n.expiresAt).slice(0, 16) : '' }); setModalOpen(true); }}><Edit3 className="w-3.5 h-3.5" /></Button>
                <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setDeleteTarget(n)}><Trash2 className="w-3.5 h-3.5 text-red-600" /></Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={`${form._id ? 'Edit' : 'Create'} Popup Notification`} maxWidthClass="max-w-2xl">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Category" required>
              <select className={inputCls} value={form.category || ''} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Priority">
              <select className={inputCls} value={form.priority || 'Important'} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                <option value="Normal">Normal</option>
                <option value="Important">Important</option>
                <option value="Urgent">Urgent</option>
              </select>
            </Field>
            <Field label="Title (English)" required><input className={inputCls} required value={form.title || ''} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
            <Field label="Title (Hindi)"><input className={inputCls} value={form.titleHi || ''} onChange={(e) => setForm({ ...form, titleHi: e.target.value })} /></Field>
          </div>
          <Field label="Description (English)" required><textarea rows={3} className={inputCls} required value={form.description || ''} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          <Field label="Description (Hindi)"><textarea rows={2} className={inputCls} value={form.descriptionHi || ''} onChange={(e) => setForm({ ...form, descriptionHi: e.target.value })} /></Field>
          <div className="grid sm:grid-cols-3 gap-3">
            <Field label="Short Meta Info"><input className={inputCls} placeholder="Class 10 • Science" value={form.metaInfo || ''} onChange={(e) => setForm({ ...form, metaInfo: e.target.value })} /></Field>
            <Field label="Button Label"><input className={inputCls} placeholder="Check Your Result" value={form.actionLabel || ''} onChange={(e) => setForm({ ...form, actionLabel: e.target.value })} /></Field>
            <Field label="Button Link"><input className={inputCls} placeholder="/login" value={form.actionLink || ''} onChange={(e) => setForm({ ...form, actionLink: e.target.value })} /></Field>
            <Field label="Publish Date/Time"><input type="datetime-local" className={inputCls} value={form.publishAt || ''} onChange={(e) => setForm({ ...form, publishAt: e.target.value })} /></Field>
            <Field label="Expiry Date/Time"><input type="datetime-local" className={inputCls} value={form.expiresAt || ''} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} /></Field>
            <Field label="Status">
              <select className={inputCls} value={form.status || 'published'} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="published">Published</option><option value="draft">Draft</option><option value="archived">Archived</option>
              </select>
            </Field>
          </div>
          <MediaUploader label="Attachment (PDF / Image — Optional)" category="notice" accept="application/pdf,image/jpeg,image/png,image/webp" value={form.attachmentUrl || ''} onChange={(url) => setForm({ ...form, attachmentUrl: url })} />
          <div className="flex flex-wrap gap-4 text-xs">
            <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(form.showAsPopup)} onChange={(e) => setForm({ ...form, showAsPopup: e.target.checked })} /> Show as Homepage Popup</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(form.showInCenter)} onChange={(e) => setForm({ ...form, showInCenter: e.target.checked })} /> Show in Notification Center</label>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit"><Bell className="w-3.5 h-3.5" /> Save Popup</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(previewItem)} onClose={() => setPreviewItem(null)} title="Popup Preview" maxWidthClass="max-w-md">
        {previewItem && (
          <div className="space-y-3 border border-orange-200 rounded-2xl p-4 bg-orange-50/40">
            <span className="px-2.5 py-0.5 rounded-full bg-orange-600 text-white text-[10px] font-bold uppercase">{previewItem.category}</span>
            <h3 className="font-extrabold text-navy-900 text-base">{previewItem.title}</h3>
            <p className="text-xs text-slate-700 leading-relaxed">{previewItem.description}</p>
            <Button size="sm">{previewItem.actionLabel || 'View Details'}</Button>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => { if (deleteTarget) { await api.delete(`/cms/popups/${deleteTarget._id}`); load(); toast.success('Deleted.'); } }}
        title="Delete Notification?"
        message={`Remove "${deleteTarget?.title}" permanently?`}
      />
    </div>
  );
};

export const CmsSocialMediaPage: React.FC = () => {
  const toast = useToast();
  const { refreshCms } = useCms();
  const [footer, setFooter] = useState<any>({ socialLinks: {}, socialEnabled: {} });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/cms/footer').then((r) => setFooter(r.data.data || { socialLinks: {}, socialEnabled: {} }));
  }, []);

  const platforms = [
    { key: 'whatsapp', label: 'WhatsApp', placeholder: 'https://wa.me/919829000199' },
    { key: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/yourschool' },
    { key: 'facebook', label: 'Facebook', placeholder: 'https://facebook.com/yourschool' },
    { key: 'youtube', label: 'YouTube', placeholder: 'https://youtube.com/@yourschool' },
    { key: 'linkedin', label: 'LinkedIn', placeholder: 'https://linkedin.com/company/yourschool' },
  ];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/cms/footer', footer);
      await refreshCms();
      toast.success('Social media dock updated on the live website!');
    } catch (err) { toast.error(getApiError(err)); }
    finally { setSaving(false); }
  };

  return (
    <form onSubmit={handleSave} className="space-y-5 max-w-3xl">
      <PageHeader
        title="Social Media Settings"
        subtitle="Configure the floating left-side social media dock and footer links. Only enabled links with URLs are shown."
        actions={<Button type="submit" disabled={saving}><Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save & Publish'}</Button>}
      />
      <Card className="p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-navy-900 pb-2 border-b border-slate-100">
          <Share2 className="w-4 h-4 text-orange-600" /> Floating Social Dock Channels
        </div>
        {platforms.map((p) => (
          <div key={p.key} className="grid sm:grid-cols-12 gap-3 items-center p-3 rounded-xl bg-orange-50/40 border border-orange-100">
            <label className="sm:col-span-3 flex items-center gap-2 text-sm font-bold text-navy-900 cursor-pointer">
              <input
                type="checkbox"
                checked={footer.socialEnabled?.[p.key] !== false}
                onChange={(e) => setFooter({ ...footer, socialEnabled: { ...(footer.socialEnabled || {}), [p.key]: e.target.checked } })}
              />
              {p.label}
            </label>
            <div className="sm:col-span-9">
              <input
                className={inputCls}
                value={footer.socialLinks?.[p.key] || ''}
                onChange={(e) => setFooter({ ...footer, socialLinks: { ...(footer.socialLinks || {}), [p.key]: e.target.value } })}
                placeholder={p.placeholder}
              />
            </div>
          </div>
        ))}
      </Card>
    </form>
  );
};
