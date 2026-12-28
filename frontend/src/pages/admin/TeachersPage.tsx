import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Search, UserCog, Power, Upload, Trash2, History } from 'lucide-react';
import { api, getApiError } from '../../services/api';
import { useToast } from '../../components/ui/Toast';
import {
  Button,
  Card,
  PageHeader,
  StatusBadge,
  Modal,
  Field,
  inputCls,
  EmptyState,
  TableSkeleton,
  Pagination,
} from '../../components/ui';
import { BulkImportModal } from './BulkImportModal';
import { HistoryModal, useClientPagination } from '../../components/ui/DataExtras';

export const TeachersPage: React.FC = () => {
  const toast = useToast();
  const [teachers, setTeachers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [classes, setClasses] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);

  const [createOpen, setCreateOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const teacherPage = useClientPagination(teachers, 10);

  const handleDeleteTeacher = async (t: any) => {
    if (!confirm(`Permanently delete teacher "${t.userId?.name || t.employeeId}" and login account?`)) return;
    try {
      await api.delete(`/teachers/${t._id}`);
      toast.success('Teacher account deleted.');
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };
  const [tempCreds, setTempCreds] = useState<{ email: string; password: string; emailSent?: boolean; emailReason?: string } | null>(null);
  const [form, setForm] = useState({
    name: '', email: '', phone: '', password: '', designation: 'Assistant Teacher',
    department: 'Science', qualification: '', experienceYears: '0', gender: 'Male',
  });

  const [assignTeacher, setAssignTeacher] = useState<any | null>(null);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [newAssign, setNewAssign] = useState({ classId: '', sectionId: '', subjectId: '', sessionId: '', isClassTeacher: false });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/teachers', { params: { search: search || undefined } });
      setTeachers(data.data || []);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
  }, [search, toast]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    Promise.all([
      api.get('/academic/classes'),
      api.get('/academic/sections'),
      api.get('/academic/subjects'),
      api.get('/academic/sessions'),
    ]).then(([c, sec, sub, ses]) => {
      setClasses(c.data.data || []);
      setSections(sec.data.data || []);
      setSubjects(sub.data.data || []);
      setSessions(ses.data.data || []);
      const cur = (ses.data.data || []).find((x: any) => x.isCurrent);
      if (cur) setNewAssign((p) => ({ ...p, sessionId: cur._id }));
    });
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/teachers', {
        ...form,
        experienceYears: Number(form.experienceYears) || 0,
      });
      toast.success('Teacher created successfully.');
      setCreateOpen(false);
      if (data.data.temporaryPassword) {
        setTempCreds({
          email: form.email,
          password: data.data.temporaryPassword,
          emailSent: data.data.emailStatus?.sent,
          emailReason: data.data.emailStatus?.reason,
        });
      }
      setForm({ name: '', email: '', phone: '', password: '', designation: 'Assistant Teacher', department: 'Science', qualification: '', experienceYears: '0', gender: 'Male' });
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const toggleActive = async (t: any) => {
    try {
      await api.put(`/teachers/${t._id}`, { isActive: !t.isActive });
      toast.success(`Teacher ${t.isActive ? 'deactivated' : 'activated'}.`);
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const openAssign = (t: any) => {
    setAssignTeacher(t);
    setAssignments(
      (t.assignments || []).map((a: any) => ({
        classId: a.classId?._id || a.classId,
        sectionId: a.sectionId?._id || a.sectionId,
        subjectId: a.subjectId?._id || a.subjectId,
        sessionId: a.sessionId?._id || a.sessionId,
        isClassTeacher: Boolean(a.isClassTeacher),
      }))
    );
  };

  const saveAssignments = async () => {
    if (!assignTeacher) return;
    try {
      await api.put(`/teachers/${assignTeacher._id}/assignments`, { assignments });
      toast.success('Teacher assignments saved.');
      setAssignTeacher(null);
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Teacher Management"
        subtitle="Create faculty accounts, generate secure credentials, and assign classes, sections & subjects"
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => setHistoryOpen(true)}>
              <History className="w-4 h-4" /> History
            </Button>
            <Button variant="outline" size="sm" onClick={() => setBulkOpen(true)}>
              <Upload className="w-4 h-4" /> Bulk Import
            </Button>
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="w-4 h-4" /> Add Teacher
            </Button>
          </>
        }
      />

      <Card className="p-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="search"
            className={`${inputCls} pl-9`}
            placeholder="Search by name, employee ID, department..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <TableSkeleton rows={6} cols={6} />
        ) : teachers.length === 0 ? (
          <EmptyState title="No teachers found" />
        ) : (
          <div className="ss-table-wrap">
            <table className="ss-table">
              <thead>
                <tr>
                  <th>Employee ID</th>
                  <th>Faculty Name</th>
                  <th>Department</th>
                  <th>Workload</th>
                  <th>Assigned Students</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {teacherPage.pageItems.map((t) => (
                  <tr key={t._id}>
                    <td className="font-mono text-xs font-bold text-navy-900">{t.employeeId}</td>
                    <td>
                      <p className="font-semibold text-slate-900">{t.userId?.name}</p>
                      <p className="text-xs text-slate-500">{t.userId?.email}</p>
                    </td>
                    <td>
                      <p className="text-sm">{t.department}</p>
                      <p className="text-xs text-slate-500">{t.designation}</p>
                    </td>
                    <td>{t.workloadCount} assignment(s)</td>
                    <td>{t.assignedStudentCount} students</td>
                    <td><StatusBadge status={t.isActive ? 'Active' : 'Inactive'} /></td>
                    <td>
                      <div className="flex gap-1.5">
                        <Button size="sm" variant="outline" onClick={() => openAssign(t)}>
                          <UserCog className="w-3.5 h-3.5" /> Assign
                        </Button>
                        <Button size="sm" variant={t.isActive ? 'danger' : 'success'} onClick={() => toggleActive(t)} title={t.isActive ? 'Deactivate' : 'Activate'}>
                          <Power className="w-3.5 h-3.5" />
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => handleDeleteTeacher(t)} title="Delete teacher">
                          <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={teacherPage.page} totalPages={teacherPage.totalPages} total={teacherPage.total} onPageChange={teacherPage.setPage} />
      </Card>
      <HistoryModal open={historyOpen} onClose={() => setHistoryOpen(false)} entityType="TeacherProfile" title="Teacher Management History" />

      {/* Add Teacher Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Teacher Account">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Full Name" required><input className={inputCls} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Email Address" required><input type="email" className={inputCls} required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
            <Field label="Phone"><input className={inputCls} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
            <Field label="Designation"><input className={inputCls} value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} /></Field>
            <Field label="Department"><input className={inputCls} value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} /></Field>
            <Field label="Qualification"><input className={inputCls} value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} /></Field>
            <Field label="Experience (Years)"><input type="number" min="0" className={inputCls} value={form.experienceYears} onChange={(e) => setForm({ ...form, experienceYears: e.target.value })} /></Field>
            <Field label="Gender">
              <select className={inputCls} value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                <option>Male</option><option>Female</option><option>Other</option>
              </select>
            </Field>
            <div className="sm:col-span-2">
              <Field label="Initial Temporary Password (optional)" hint="Leave blank to auto-generate a secure 72-hour temporary password. Faculty must change it on first login.">
                <input type="text" className={inputCls} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Auto-generated if left empty" />
              </Field>
            </div>
          </div>
          <p className="text-xs text-slate-500">A secure temporary password will be automatically generated upon creation.</p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit">Create Teacher</Button>
          </div>
        </form>
      </Modal>

      {/* Temp Password Display */}
      <Modal open={Boolean(tempCreds)} onClose={() => setTempCreds(null)} title="Generated Login Credentials" maxWidthClass="max-w-md">
        {tempCreds && (
          <div className="space-y-3 text-sm">
            <p className="text-slate-600">Share these one-time credentials securely with the teacher:</p>
            <div className="bg-orange-50 border border-orange-200 rounded-xl p-4 font-mono text-xs space-y-1">
              <p><strong>Email:</strong> {tempCreds.email}</p>
              <p><strong>Temporary Password:</strong> {tempCreds.password}</p>
              <p className="text-[11px] text-slate-600 pt-1">Expires in 72 hours. Faculty must change it on first login.</p>
            </div>
            <div className={`p-3 rounded-xl text-xs border ${tempCreds.emailSent ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-amber-50 border-amber-200 text-amber-900'}`}>
              {tempCreds.emailSent
                ? 'Invitation email delivered successfully via SMTP.'
                : `Email not sent: ${tempCreds.emailReason || 'SMTP not configured in backend/.env.'}`}
            </div>
            <div className="flex justify-end">
              <Button onClick={() => setTempCreds(null)}>Done</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Assignments Modal */}
      <Modal open={Boolean(assignTeacher)} onClose={() => setAssignTeacher(null)} title={`Assign Classes — ${assignTeacher?.userId?.name || ''}`} maxWidthClass="max-w-3xl">
        <div className="space-y-4">
          <div className="grid sm:grid-cols-12 gap-2 items-end bg-slate-50 p-3 rounded-xl border border-slate-200">
            <div className="sm:col-span-3">
              <Field label="Class">
                <select className={inputCls} value={newAssign.classId} onChange={(e) => setNewAssign({ ...newAssign, classId: e.target.value, sectionId: '' })}>
                  <option value="">Select</option>
                  {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                </select>
              </Field>
            </div>
            <div className="sm:col-span-3">
              <Field label="Section">
                <select className={inputCls} value={newAssign.sectionId} onChange={(e) => setNewAssign({ ...newAssign, sectionId: e.target.value })}>
                  <option value="">Select</option>
                  {sections.filter((s) => s.classId?._id === newAssign.classId).map((s) => (
                    <option key={s._id} value={s._id}>Sec {s.name} ({s.stream})</option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="sm:col-span-3">
              <Field label="Subject">
                <select className={inputCls} value={newAssign.subjectId} onChange={(e) => setNewAssign({ ...newAssign, subjectId: e.target.value })}>
                  <option value="">Select</option>
                  {subjects.map((sub) => <option key={sub._id} value={sub._id}>{sub.name}</option>)}
                </select>
              </Field>
            </div>
            <div className="sm:col-span-3 flex flex-col gap-1.5">
              <label className="flex items-center gap-1.5 text-xs">
                <input type="checkbox" checked={newAssign.isClassTeacher} onChange={(e) => setNewAssign({ ...newAssign, isClassTeacher: e.target.checked })} />
                Class Teacher
              </label>
              <Button
                size="sm"
                onClick={() => {
                  if (!newAssign.classId || !newAssign.sectionId || !newAssign.subjectId || !newAssign.sessionId) {
                    toast.error('Select class, section, and subject.');
                    return;
                  }
                  setAssignments((prev) => [...prev, { ...newAssign }]);
                }}
              >
                + Add
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            {assignments.map((a, i) => {
              const cls = classes.find((c) => c._id === a.classId);
              const sec = sections.find((s) => s._id === a.sectionId);
              const sub = subjects.find((s) => s._id === a.subjectId);
              return (
                <div key={i} className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 text-xs">
                  <span>
                    <strong>{cls?.name} - Sec {sec?.name}</strong> • {sub?.name}
                    {a.isClassTeacher && <span className="ml-2 px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-semibold">Class Teacher</span>}
                  </span>
                  <Button size="sm" variant="ghost" onClick={() => setAssignments((prev) => prev.filter((_, idx) => idx !== i))}>Remove</Button>
                </div>
              );
            })}
            {assignments.length === 0 && <p className="text-xs text-slate-500">No assignments yet.</p>}
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <Button variant="outline" onClick={() => setAssignTeacher(null)}>Cancel</Button>
            <Button onClick={saveAssignments}>Save Assignments</Button>
          </div>
        </div>
      </Modal>
      <BulkImportModal open={bulkOpen} onClose={() => setBulkOpen(false)} type="teachers" onSuccess={load} />
    </div>
  );
};
