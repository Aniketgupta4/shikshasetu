import React, { useEffect, useState } from 'react';
import { Plus, ArrowUpCircle } from 'lucide-react';
import { api, getApiError } from '../../services/api';
import { useToast } from '../../components/ui/Toast';
import { Button, Card, PageHeader, StatusBadge, Modal, Field, inputCls } from '../../components/ui';

export const ClassesSectionsPage: React.FC = () => {
  const toast = useToast();
  const [sessions, setSessions] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [tab, setTab] = useState<'classes' | 'sections' | 'subjects' | 'sessions'>('classes');

  const [secModal, setSecModal] = useState(false);
  const [secForm, setSecForm] = useState({ classId: '', sessionId: '', name: 'C', stream: 'General', roomNumber: '', capacity: '40' });

  const [subModal, setSubModal] = useState(false);
  const [subForm, setSubForm] = useState({ name: '', code: '', stream: 'All', type: 'core', maxMarks: '100', passingMarks: '33' });

  const [sesModal, setSesModal] = useState(false);
  const [sesForm, setSesForm] = useState({ name: '', startDate: '', endDate: '', isCurrent: false });

  const load = async () => {
    const [ses, cls, sec, sub, tch] = await Promise.all([
      api.get('/academic/sessions'),
      api.get('/academic/classes'),
      api.get('/academic/sections'),
      api.get('/academic/subjects'),
      api.get('/teachers').catch(() => ({ data: { data: [] } })),
    ]);
    setSessions(ses.data.data || []);
    setClasses(cls.data.data || []);
    setSections(sec.data.data || []);
    setSubjects(sub.data.data || []);
    setTeachers(tch.data?.data?.items || tch.data?.data || []);
    const cur = (ses.data.data || []).find((x: any) => x.isCurrent);
    if (cur) setSecForm((p) => ({ ...p, sessionId: p.sessionId || cur._id }));
  };

  const assignClassTeacher = async (sectionId: string, teacherProfileId: string) => {
    try {
      await api.put(`/academic/sections/${sectionId}`, { classTeacherId: teacherProfileId || null });
      toast.success('Class Teacher updated! Student leaves for this section will now route to them.');
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  useEffect(() => { load(); }, []);

  const addSection = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/academic/sections', { ...secForm, capacity: Number(secForm.capacity) || 40 });
      toast.success('Section created.');
      setSecModal(false);
      load();
    } catch (err) { toast.error(getApiError(err)); }
  };

  const addSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/academic/subjects', {
        ...subForm,
        classIds: classes.map((c) => c._id),
        maxMarks: Number(subForm.maxMarks) || 100,
        passingMarks: Number(subForm.passingMarks) || 33,
      });
      toast.success('Subject created.');
      setSubModal(false);
      load();
    } catch (err) { toast.error(getApiError(err)); }
  };

  const addSession = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/academic/sessions', sesForm);
      toast.success('Academic session created.');
      setSesModal(false);
      load();
    } catch (err) { toast.error(getApiError(err)); }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Classes, Sections & Academics"
        subtitle="Configure Classes 9–12, streams (Science/Commerce/Arts), sections, subjects & academic sessions"
        actions={
          <>
            <Button size="sm" variant="outline" onClick={() => setSesModal(true)}><Plus className="w-4 h-4" /> Session</Button>
            <Button size="sm" variant="outline" onClick={() => setSubModal(true)}><Plus className="w-4 h-4" /> Subject</Button>
            <Button size="sm" onClick={() => setSecModal(true)}><Plus className="w-4 h-4" /> Section</Button>
          </>
        }
      />

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {(['classes', 'sections', 'subjects', 'sessions'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-lg text-xs font-bold capitalize transition cursor-pointer ${
              tab === t ? 'bg-navy-900 text-white' : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'classes' && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {classes.map((c) => (
            <Card key={c._id} className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-navy-900">{c.name}</h2>
                <StatusBadge status={c.isActive ? 'Active' : 'Inactive'} />
              </div>
              <p className="text-xs text-slate-600">{c.description}</p>
              <div className="flex flex-wrap gap-1.5">
                {(c.streams || []).map((st: string) => (
                  <span key={st} className="px-2 py-0.5 rounded bg-portal-sky text-navy-900 text-[11px] font-semibold">{st}</span>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-100 text-xs">
                <div><span className="text-slate-500 block">Sections</span><strong className="text-base">{c.sectionCount}</strong></div>
                <div><span className="text-slate-500 block">Students</span><strong className="text-base">{c.studentCount}</strong></div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {tab === 'sections' && (
        <Card className="overflow-hidden">
          <div className="ss-table-wrap">
            <table className="ss-table">
              <thead>
                <tr><th>Class</th><th>Section</th><th>Stream</th><th>Room</th><th>Class Teacher</th><th>Students / Cap</th></tr>
              </thead>
              <tbody>
                {sections.map((s) => (
                  <tr key={s._id}>
                    <td className="font-semibold">{s.classId?.name}</td>
                    <td className="font-bold text-navy-900">Section {s.name}</td>
                    <td>{s.stream}</td>
                    <td>{s.roomNumber || '-'}</td>
                    <td>
                      <select
                        aria-label={`Assign Class Teacher for ${s.classId?.name} ${s.name}`}
                        value={s.classTeacherId?._id || s.classTeacherId || ''}
                        onChange={(e) => assignClassTeacher(s._id, e.target.value)}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-navy-900 min-w-[170px]"
                      >
                        <option value="">Unassigned</option>
                        {teachers.map((t) => (
                          <option key={t._id} value={t._id}>
                            {t.userId?.name || t.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>{s.studentCount} / {s.capacity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'subjects' && (
        <Card className="overflow-hidden">
          <div className="ss-table-wrap">
            <table className="ss-table">
              <thead>
                <tr><th>Code</th><th>Subject Name</th><th>Stream</th><th>Type</th><th>Max / Pass</th></tr>
              </thead>
              <tbody>
                {subjects.map((sub) => (
                  <tr key={sub._id}>
                    <td className="font-mono font-bold text-xs text-navy-900">{sub.code}</td>
                    <td className="font-semibold">{sub.name} {sub.nameHi && <span className="text-xs text-slate-500">({sub.nameHi})</span>}</td>
                    <td>{sub.stream}</td>
                    <td className="capitalize">{sub.type}</td>
                    <td>{sub.maxMarks} / {sub.passingMarks}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'sessions' && (
        <Card className="overflow-hidden">
          <div className="ss-table-wrap">
            <table className="ss-table">
              <thead>
                <tr><th>Session Name</th><th>Start</th><th>End</th><th>Status</th><th>Current</th></tr>
              </thead>
              <tbody>
                {sessions.map((s) => (
                  <tr key={s._id}>
                    <td className="font-bold text-navy-900">{s.name}</td>
                    <td>{new Date(s.startDate).toLocaleDateString('en-IN')}</td>
                    <td>{new Date(s.endDate).toLocaleDateString('en-IN')}</td>
                    <td><StatusBadge status={s.status} /></td>
                    <td>{s.isCurrent ? <span className="text-emerald-700 font-bold text-xs flex items-center gap-1"><ArrowUpCircle className="w-3.5 h-3.5" /> Active</span> : '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal open={secModal} onClose={() => setSecModal(false)} title="Create Section" maxWidthClass="max-w-md">
        <form onSubmit={addSection} className="space-y-3">
          <Field label="Class" required>
            <select className={inputCls} required value={secForm.classId} onChange={(e) => setSecForm({ ...secForm, classId: e.target.value })}>
              <option value="">Select Class</option>
              {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Academic Session" required>
            <select className={inputCls} required value={secForm.sessionId} onChange={(e) => setSecForm({ ...secForm, sessionId: e.target.value })}>
              {sessions.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Section Name" required><input className={inputCls} required value={secForm.name} onChange={(e) => setSecForm({ ...secForm, name: e.target.value })} placeholder="A / B / C" /></Field>
            <Field label="Stream">
              <select className={inputCls} value={secForm.stream} onChange={(e) => setSecForm({ ...secForm, stream: e.target.value })}>
                <option>General</option><option>Science</option><option>Commerce</option><option>Arts</option>
              </select>
            </Field>
            <Field label="Room No."><input className={inputCls} value={secForm.roomNumber} onChange={(e) => setSecForm({ ...secForm, roomNumber: e.target.value })} /></Field>
            <Field label="Capacity"><input type="number" className={inputCls} value={secForm.capacity} onChange={(e) => setSecForm({ ...secForm, capacity: e.target.value })} /></Field>
          </div>
          <div className="flex justify-end gap-2 pt-2"><Button variant="outline" onClick={() => setSecModal(false)}>Cancel</Button><Button type="submit">Create Section</Button></div>
        </form>
      </Modal>

      <Modal open={subModal} onClose={() => setSubModal(false)} title="Create Subject" maxWidthClass="max-w-md">
        <form onSubmit={addSubject} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Subject Name" required><input className={inputCls} required value={subForm.name} onChange={(e) => setSubForm({ ...subForm, name: e.target.value })} /></Field>
            <Field label="Code" required><input className={inputCls} required value={subForm.code} onChange={(e) => setSubForm({ ...subForm, code: e.target.value })} placeholder="GEO" /></Field>
            <Field label="Stream">
              <select className={inputCls} value={subForm.stream} onChange={(e) => setSubForm({ ...subForm, stream: e.target.value })}>
                <option>All</option><option>General</option><option>Science</option><option>Commerce</option><option>Arts</option>
              </select>
            </Field>
            <Field label="Type">
              <select className={inputCls} value={subForm.type} onChange={(e) => setSubForm({ ...subForm, type: e.target.value })}>
                <option value="core">Core</option><option value="elective">Elective</option><option value="language">Language</option><option value="practical">Practical</option>
              </select>
            </Field>
            <Field label="Max Marks"><input type="number" className={inputCls} value={subForm.maxMarks} onChange={(e) => setSubForm({ ...subForm, maxMarks: e.target.value })} /></Field>
            <Field label="Passing Marks"><input type="number" className={inputCls} value={subForm.passingMarks} onChange={(e) => setSubForm({ ...subForm, passingMarks: e.target.value })} /></Field>
          </div>
          <div className="flex justify-end gap-2 pt-2"><Button variant="outline" onClick={() => setSubModal(false)}>Cancel</Button><Button type="submit">Create Subject</Button></div>
        </form>
      </Modal>

      <Modal open={sesModal} onClose={() => setSesModal(false)} title="Create Academic Session" maxWidthClass="max-w-md">
        <form onSubmit={addSession} className="space-y-3">
          <Field label="Session Name" required><input className={inputCls} required placeholder="2027-28" value={sesForm.name} onChange={(e) => setSesForm({ ...sesForm, name: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Start Date" required><input type="date" className={inputCls} required value={sesForm.startDate} onChange={(e) => setSesForm({ ...sesForm, startDate: e.target.value })} /></Field>
            <Field label="End Date" required><input type="date" className={inputCls} required value={sesForm.endDate} onChange={(e) => setSesForm({ ...sesForm, endDate: e.target.value })} /></Field>
          </div>
          <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={sesForm.isCurrent} onChange={(e) => setSesForm({ ...sesForm, isCurrent: e.target.checked })} /> Set as current active session</label>
          <div className="flex justify-end gap-2 pt-2"><Button variant="outline" onClick={() => setSesModal(false)}>Cancel</Button><Button type="submit">Create Session</Button></div>
        </form>
      </Modal>
    </div>
  );
};
