import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Edit3, Trash2, Check, X } from 'lucide-react';
import { api, getApiError } from '../../../services/api';
import { useCms, resolveMediaUrl } from '../../../context/CmsContext';
import { useToast } from '../../../components/ui/Toast';
import { Button, Card, PageHeader, Modal, ConfirmDialog, Field, inputCls, EmptyState, StatusBadge } from '../../../components/ui';
import { MediaUploader } from './MediaUploader';

interface FieldSpec {
  name: string;
  label: string;
  type: 'text' | 'textarea' | 'number' | 'checkbox' | 'image' | 'select' | 'date';
  options?: string[];
  required?: boolean;
  mediaCategory?: string;
}

const CmsCollectionManager: React.FC<{
  title: string;
  subtitle: string;
  endpoint: string;
  fields: FieldSpec[];
  defaults: Record<string, any>;
  imageField?: string;
  titleField: string;
  subField?: string;
  activeField?: string;
}> = ({ title, subtitle, endpoint, fields, defaults, imageField, titleField, subField, activeField = 'isActive' }) => {
  const toast = useToast();
  const { refreshCms } = useCms();
  const [items, setItems] = useState<any[]>([]);
  const [editing, setEditing] = useState<any | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);

  const load = useCallback(async () => {
    const { data } = await api.get(endpoint);
    setItems(data.data || []);
  }, [endpoint]);

  useEffect(() => { load(); }, [load]);

  const openCreate = () => { setEditing({ ...defaults }); setModalOpen(true); };
  const openEdit = (item: any) => { setEditing({ ...item }); setModalOpen(true); };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing._id) {
        await api.put(`${endpoint}/${editing._id}`, editing);
        toast.success('Updated & published to live website!');
      } else {
        await api.post(endpoint, editing);
        toast.success('Added & published to live website!');
      }
      setModalOpen(false);
      await load();
      await refreshCms();
    } catch (err) { toast.error(getApiError(err)); }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`${endpoint}/${id}`);
      toast.success('Deleted successfully.');
      await load();
      await refreshCms();
    } catch (err) { toast.error(getApiError(err)); }
  };

  const toggleActive = async (item: any) => {
    try {
      await api.put(`${endpoint}/${item._id}`, { [activeField]: !item[activeField] });
      await load();
      await refreshCms();
      toast.success('Visibility updated.');
    } catch (err) { toast.error(getApiError(err)); }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={title}
        subtitle={subtitle}
        actions={<Button size="sm" onClick={openCreate}><Plus className="w-4 h-4" /> Add New</Button>}
      />

      {items.length === 0 ? (
        <Card><EmptyState title={`No ${title.toLowerCase()} yet`} action={<Button size="sm" onClick={openCreate}>Add First Item</Button>} /></Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((item) => (
            <Card key={item._id} className="overflow-hidden flex flex-col">
              {imageField && (
                <div className="aspect-[16/9] bg-orange-50 flex items-center justify-center overflow-hidden">
                  {item[imageField] ? (
                    <img src={resolveMediaUrl(item[imageField])} alt={item[titleField]} className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-xs font-semibold text-orange-400">No Image</span>
                  )}
                </div>
              )}
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-bold text-navy-900 text-sm line-clamp-1">{item[titleField]}</h2>
                    <StatusBadge status={item[activeField] ? 'Active' : 'Inactive'} />
                  </div>
                  {subField && <p className="text-xs text-slate-600 mt-1 line-clamp-2">{item[subField]}</p>}
                  <p className="text-[11px] text-slate-400 mt-2">Display Order: #{item.order ?? 0}</p>
                </div>
                <div className="flex items-center gap-1.5 pt-2 border-t border-slate-100">
                  <Button size="sm" variant="outline" onClick={() => openEdit(item)}><Edit3 className="w-3.5 h-3.5" /> Edit</Button>
                  <Button size="sm" variant="ghost" onClick={() => toggleActive(item)}>
                    {item[activeField] ? <X className="w-3.5 h-3.5" /> : <Check className="w-3.5 h-3.5 text-emerald-600" />}
                    {item[activeField] ? 'Hide' : 'Publish'}
                  </Button>
                  <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setDeleteTarget(item)} aria-label="Delete">
                    <Trash2 className="w-3.5 h-3.5 text-red-600" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={`${editing?._id ? 'Edit' : 'Add'} ${title}`}>
        {editing && (
          <form onSubmit={handleSave} className="space-y-4">
            {fields.map((f) => {
              if (f.type === 'image') {
                return (
                  <MediaUploader
                    key={f.name}
                    label={f.label}
                    category={f.mediaCategory || 'general'}
                    value={editing[f.name] || ''}
                    onChange={(url) => setEditing({ ...editing, [f.name]: url })}
                  />
                );
              }
              if (f.type === 'checkbox') {
                return (
                  <label key={f.name} className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                    <input type="checkbox" checked={Boolean(editing[f.name])} onChange={(e) => setEditing({ ...editing, [f.name]: e.target.checked })} />
                    {f.label}
                  </label>
                );
              }
              if (f.type === 'textarea') {
                return (
                  <Field key={f.name} label={f.label} required={f.required}>
                    <textarea rows={3} className={inputCls} required={f.required} value={editing[f.name] || ''} onChange={(e) => setEditing({ ...editing, [f.name]: e.target.value })} />
                  </Field>
                );
              }
              if (f.type === 'select') {
                return (
                  <Field key={f.name} label={f.label}>
                    <select className={inputCls} value={editing[f.name] || ''} onChange={(e) => setEditing({ ...editing, [f.name]: e.target.value })}>
                      {(f.options || []).map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </Field>
                );
              }
              return (
                <Field key={f.name} label={f.label} required={f.required}>
                  <input
                    type={f.type}
                    className={inputCls}
                    required={f.required}
                    value={f.type === 'date' && editing[f.name] ? String(editing[f.name]).slice(0, 10) : (editing[f.name] ?? '')}
                    onChange={(e) => setEditing({ ...editing, [f.name]: f.type === 'number' ? Number(e.target.value) : e.target.value })}
                  />
                </Field>
              );
            })}
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button type="submit">Save &amp; Publish</Button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && handleDelete(deleteTarget._id)}
        title="Delete Content Item?"
        message={`This will permanently remove "${deleteTarget?.[titleField] || 'this item'}" from your live website.`}
        confirmLabel="Delete"
      />
    </div>
  );
};

export const CmsBannersPage = () => (
  <CmsCollectionManager
    title="Hero Banner Management"
    subtitle="Add, edit, reorder, and upload images for homepage hero slides"
    endpoint="/cms/banners"
    imageField="imageUrl"
    titleField="titleLine1"
    subField="subtitle"
    defaults={{ eyebrow: 'EDUCATION • DISCIPLINE • VALUES', titleLine1: '', titleHighlight: '', titleLine2: '', subtitle: '', imageUrl: '', primaryCtaText: 'Apply for Admission', primaryCtaLink: '/online-admission', secondaryCtaText: 'Explore School', secondaryCtaLink: '/about', order: 1, isActive: true }}
    fields={[
      { name: 'imageUrl', label: 'Banner Background Image', type: 'image', mediaCategory: 'hero' },
      { name: 'eyebrow', label: 'Top Eyebrow Tagline', type: 'text' },
      { name: 'titleLine1', label: 'Heading Line 1 (Navy)', type: 'text', required: true },
      { name: 'titleHighlight', label: 'Highlighted Phrase (Orange)', type: 'text' },
      { name: 'titleLine2', label: 'Heading Line 2 (Navy)', type: 'text' },
      { name: 'subtitle', label: 'Subtitle / Description', type: 'textarea' },
      { name: 'primaryCtaText', label: 'Primary Button Text', type: 'text' },
      { name: 'primaryCtaLink', label: 'Primary Button Link', type: 'text' },
      { name: 'secondaryCtaText', label: 'Secondary Button Text', type: 'text' },
      { name: 'secondaryCtaLink', label: 'Secondary Button Link', type: 'text' },
      { name: 'order', label: 'Display Order', type: 'number' },
      { name: 'isActive', label: 'Active / Visible on Homepage', type: 'checkbox' },
    ]}
  />
);

export const CmsFacilitiesPage = () => (
  <CmsCollectionManager
    title="Facilities Management"
    subtitle="Manage smart classrooms, laboratories, library, playground & campus facilities"
    endpoint="/cms/facilities"
    imageField="imageUrl"
    titleField="title"
    subField="description"
    defaults={{ title: '', description: '', category: 'Academic', icon: 'Building2', imageUrl: '', order: 1, isActive: true }}
    fields={[
      { name: 'imageUrl', label: 'Facility Image', type: 'image', mediaCategory: 'facility' },
      { name: 'title', label: 'Facility Title', type: 'text', required: true },
      { name: 'category', label: 'Category', type: 'select', options: ['Academic', 'Laboratory', 'Technology', 'Library', 'Sports', 'Campus'] },
      { name: 'icon', label: 'Icon Name', type: 'select', options: ['Presentation', 'FlaskConical', 'Monitor', 'BookOpen', 'Trophy', 'ShieldCheck', 'Building2'] },
      { name: 'description', label: 'Description', type: 'textarea', required: true },
      { name: 'order', label: 'Display Order', type: 'number' },
      { name: 'isActive', label: 'Active on Website', type: 'checkbox' },
    ]}
  />
);

export const CmsFacultyPage = () => (
  <CmsCollectionManager
    title="Public Faculty Management"
    subtitle="Upload teacher photographs and update profiles displayed on the public Faculty page"
    endpoint="/cms/faculty"
    imageField="photoUrl"
    titleField="fullName"
    subField="designation"
    defaults={{ fullName: '', designation: 'Assistant Teacher', subject: '', qualification: '', experience: '', shortBio: '', email: '', showContact: false, photoUrl: '', order: 1, isActive: true }}
    fields={[
      { name: 'photoUrl', label: 'Teacher Photograph', type: 'image', mediaCategory: 'faculty' },
      { name: 'fullName', label: 'Full Name', type: 'text', required: true },
      { name: 'designation', label: 'Designation', type: 'text', required: true },
      { name: 'subject', label: 'Subject / Department', type: 'text', required: true },
      { name: 'qualification', label: 'Qualification', type: 'text' },
      { name: 'experience', label: 'Experience (e.g. 12 Years)', type: 'text' },
      { name: 'shortBio', label: 'Short Biography', type: 'textarea' },
      { name: 'email', label: 'Email (if publicly approved)', type: 'text' },
      { name: 'showContact', label: 'Display Email Publicly', type: 'checkbox' },
      { name: 'order', label: 'Display Order', type: 'number' },
      { name: 'isActive', label: 'Active on Website', type: 'checkbox' },
    ]}
  />
);

export const CmsGalleryPage = () => (
  <CmsCollectionManager
    title="Photo Gallery Management"
    subtitle="Upload campus photos, categorize images, edit captions & toggle visibility"
    endpoint="/cms/gallery"
    imageField="imageUrl"
    titleField="title"
    subField="category"
    defaults={{ title: '', description: '', category: 'Campus', imageUrl: '', order: 1, isActive: true }}
    fields={[
      { name: 'imageUrl', label: 'Gallery Photograph', type: 'image', mediaCategory: 'gallery', required: true },
      { name: 'title', label: 'Image Title', type: 'text', required: true },
      { name: 'category', label: 'Category', type: 'select', options: ['Campus', 'Academics', 'Events', 'Sports', 'Achievements', 'Labs'] },
      { name: 'description', label: 'Caption / Description', type: 'textarea' },
      { name: 'order', label: 'Display Order', type: 'number' },
      { name: 'isActive', label: 'Active / Published', type: 'checkbox' },
    ]}
  />
);

export const CmsAchievementsPage = () => (
  <CmsCollectionManager
    title="Achievements Management"
    subtitle="Showcase academic milestones, board toppers, science fairs & sports honors"
    endpoint="/cms/achievements"
    imageField="imageUrl"
    titleField="title"
    subField="description"
    defaults={{ title: '', description: '', category: 'Academic Excellence', badgeText: 'HONOR • 2026', date: new Date().toISOString().slice(0, 10), imageUrl: '', isFeatured: false, order: 1, isActive: true }}
    fields={[
      { name: 'imageUrl', label: 'Achievement Image', type: 'image', mediaCategory: 'achievement' },
      { name: 'title', label: 'Achievement Title', type: 'text', required: true },
      { name: 'badgeText', label: 'Badge Text (e.g., DISTRICT HONOR • 2026)', type: 'text' },
      { name: 'category', label: 'Category', type: 'text' },
      { name: 'date', label: 'Date', type: 'date' },
      { name: 'description', label: 'Description', type: 'textarea', required: true },
      { name: 'isFeatured', label: 'Feature as Large Card on Homepage', type: 'checkbox' },
      { name: 'order', label: 'Display Order', type: 'number' },
      { name: 'isActive', label: 'Active on Website', type: 'checkbox' },
    ]}
  />
);

export const CmsNavigationPage = () => (
  <CmsCollectionManager
    title="Navigation Menu Management"
    subtitle="Add, edit, reorder or disable links in the public header navigation bar"
    endpoint="/cms/navigation"
    titleField="label"
    subField="path"
    activeField="isEnabled"
    defaults={{ label: '', path: '/', location: 'header', order: 1, isEnabled: true, openInNewTab: false }}
    fields={[
      { name: 'label', label: 'Menu Label', type: 'text', required: true },
      { name: 'path', label: 'Route Path (e.g., /gallery)', type: 'text', required: true },
      { name: 'location', label: 'Location', type: 'select', options: ['header', 'topbar'] },
      { name: 'order', label: 'Order', type: 'number' },
      { name: 'isEnabled', label: 'Visible in Navigation', type: 'checkbox' },
      { name: 'openInNewTab', label: 'Open in New Tab', type: 'checkbox' },
    ]}
  />
);
