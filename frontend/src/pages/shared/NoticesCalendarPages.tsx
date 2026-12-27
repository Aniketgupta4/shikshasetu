import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Pin, Trash2, Calendar as CalIcon } from 'lucide-react';
import { api, getApiError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/ui/Toast';
import { Button, Card, PageHeader, StatusBadge, Modal, Field, inputCls, EmptyState } from '../../components/ui';
import { formatDate } from '../../utils/format';

export const NoticesManagePage: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const canCreate = user?.role === 'super_admin' || user?.role === 'teacher';
  const [notices, setNotices] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    title: '', titleHi: '', content: '', category: 'General Announcement',
    isPinned: false, status: 'published', targetAudience: ['all', 'public'],
  });

  const load = useCallback(async () => {
    const { data } = await api.get('/notices');
    setNotices(data.data || []);
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/notices', form);
      toast.success('Notice published.');
      setOpen(false);
      setForm({ title: '', titleHi: '', content: '', category: 'General Announcement', isPinned: false, status: 'published', targetAudience: ['all', 'public'] });
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/notices/${id}`);
      toast.success('Notice deleted.');
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Digital Notice Board"
        subtitle="Publish school-wide or class-specific announcements, circulars & alerts"
        actions={canCreate && <Button size="sm" onClick={() => setOpen(true)}><Plus className="w-4 h-4" /> New Notice</Button>}
      />
      <div className="space-y-3">
        {notices.length === 0 ? (
          <Card><EmptyState title="No notices available" /></Card>
        ) : (
          notices.map((n) => (
            <Card key={n._id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-portal-sky text-navy-900 text-xs font-semibold">{n.category}</span>
                    {n.isPinned && <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-xs font-semibold"><Pin className="w-3 h-3" /> Pinned</span>}
                    <StatusBadge status={n.status} />
                  </div>
                  <h2 className="text-base font-bold text-navy-900">{n.title}</h2>
                  <p className="text-sm text-slate-700 leading-relaxed">{n.content}</p>
                  <p className="text-[11px] text-slate-500">Published {formatDate(n.publishDate)} • By {n.createdBy?.name || 'School Admin'}</p>
                </div>
                {(user?.role === 'super_admin' || String(n.createdBy?._id) === String(user?._id)) && (
                  <Button size="sm" variant="danger" onClick={() => handleDelete(n._id)} aria-label="Delete notice">
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                )}
              </div>
            </Card>
          ))
        )}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Publish Notice">
        <form onSubmit={handleCreate} className="space-y-4">
          <Field label="Notice Title (English)" required><input className={inputCls} required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
          <Field label="Notice Title (Hindi — Optional)"><input className={inputCls} value={form.titleHi} onChange={(e) => setForm({ ...form, titleHi: e.target.value })} /></Field>
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Category">
              <select className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {['General Announcement', 'Admission Notice', 'Examination Notice', 'Holiday Notice', 'Result Announcement', 'Events', 'Important Instructions'].map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Status">
              <select className={inputCls} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="published">Published</option>
                <option value="draft">Draft</option>
                <option value="archived">Archived</option>
              </select>
            </Field>
          </div>
          <Field label="Content" required><textarea rows={4} className={inputCls} required value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} /></Field>
          {user?.role === 'super_admin' && (
            <label className="flex items-center gap-2 text-xs font-medium">
              <input type="checkbox" checked={form.isPinned} onChange={(e) => setForm({ ...form, isPinned: e.target.checked })} /> Pin this notice to the top
            </label>
          )}
          <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit">Publish Notice</Button></div>
        </form>
      </Modal>
    </div>
  );
};

export const CalendarManagePage: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const isAdmin = user?.role === 'super_admin';
  const [events, setEvents] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: '', eventType: 'Event', startDate: '', endDate: '', description: '', location: 'School Campus', isHoliday: false });

  const load = async () => {
    const { data } = await api.get('/events');
    setEvents(data.data || []);
  };
  useEffect(() => { load(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/events', { ...form, endDate: form.endDate || form.startDate });
      toast.success('Event added to calendar.');
      setOpen(false);
      setForm({ title: '', eventType: 'Event', startDate: '', endDate: '', description: '', location: 'School Campus', isHoliday: false });
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="School Calendar & Holidays"
        subtitle="Holidays configured here are automatically excluded from attendance analytics"
        actions={isAdmin && <Button size="sm" onClick={() => setOpen(true)}><Plus className="w-4 h-4" /> Add Event / Holiday</Button>}
      />
      <div className="grid md:grid-cols-2 gap-4">
        {events.map((ev) => (
          <Card key={ev._id} className="p-4 flex items-start gap-4">
            <div className={`w-14 h-14 rounded-xl text-white flex flex-col items-center justify-center shrink-0 ${ev.isHoliday ? 'bg-red-600' : 'bg-navy-900'}`}>
              <span className="text-[10px] font-bold uppercase opacity-80">{new Date(ev.startDate).toLocaleString('en-IN', { month: 'short' })}</span>
              <span className="text-xl font-extrabold leading-none">{new Date(ev.startDate).getDate()}</span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-bold text-sm text-navy-900">{ev.title}</h2>
                <StatusBadge status={ev.eventType} />
              </div>
              <p className="text-xs text-slate-600 mt-1">{ev.description}</p>
              <p className="text-[11px] text-slate-500 mt-1.5 flex items-center gap-1"><CalIcon className="w-3 h-3" /> {formatDate(ev.startDate)} • {ev.location}</p>
            </div>
            {isAdmin && (
              <Button size="sm" variant="ghost" onClick={async () => { await api.delete(`/events/${ev._id}`); load(); }} aria-label="Delete event">
                <Trash2 className="w-3.5 h-3.5 text-red-600" />
              </Button>
            )}
          </Card>
        ))}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Add Calendar Event / Holiday" maxWidthClass="max-w-lg">
        <form onSubmit={handleCreate} className="space-y-4">
          <Field label="Title" required><input className={inputCls} required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Event Type">
              <select className={inputCls} value={form.eventType} onChange={(e) => setForm({ ...form, eventType: e.target.value, isHoliday: e.target.value === 'Holiday' })}>
                {['Holiday', 'Exam', 'Admission', 'PTM', 'Event', 'Deadline'].map((t) => <option key={t}>{t}</option>)}
              </select>
            </Field>
            <Field label="Location"><input className={inputCls} value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></Field>
            <Field label="Start Date" required><input type="date" className={inputCls} required value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></Field>
            <Field label="End Date"><input type="date" className={inputCls} value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></Field>
          </div>
          <Field label="Description"><textarea rows={2} className={inputCls} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit">Add Event</Button></div>
        </form>
      </Modal>
    </div>
  );
};
