import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Search, Download, Eye, FileDown, KeyRound, Copy, Upload, CreditCard, Trash2, Edit2, Hash, MessageCircle } from 'lucide-react';
import { api, getApiError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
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
import { DocumentPreviewModal } from '../../components/ui/DocumentPreviewModal';
import { WhatsAppButton } from '../../components/ui/WhatsAppButton';
import { BulkImportModal } from './BulkImportModal';
import { formatDate, formatDateTime, downloadProtectedFile } from '../../utils/format';

export const StudentsPage: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const isAdmin = user?.role === 'super_admin';

  const [students, setStudents] = useState<any[]>([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [classes, setClasses] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [filters, setFilters] = useState({ search: '', classId: '', sectionId: '', status: 'active', page: 1 });

  const [createOpen, setCreateOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [editStudent, setEditStudent] = useState<any | null>(null);
  const [editForm, setEditForm] = useState<any>({});
  const [editSaving, setEditSaving] = useState(false);
  const [rollOpen, setRollOpen] = useState(false);
  const [rollCfg, setRollCfg] = useState({ classId: '', sectionId: '', sortBy: 'name', prefix: '', padDigits: 0 });
  const [rollSaving, setRollSaving] = useState(false);

  const openEditStudent = (stu: any) => {
    setEditStudent(stu);
    setEditForm({
      fullName: stu.fullName || '',
      dateOfBirth: stu.dateOfBirth ? String(stu.dateOfBirth).slice(0, 10) : '',
      gender: stu.gender || 'Male',
      category: stu.category || 'General',
      bloodGroup: stu.bloodGroup || '',
      fatherName: stu.fatherName || '',
      motherName: stu.motherName || '',
      guardianName: stu.guardianName || '',
      guardianPhone: stu.guardianPhone || '',
      guardianEmail: stu.guardianEmail || '',
      address: stu.address || '',
      classId: stu.classId?._id || stu.classId || '',
      sectionId: stu.sectionId?._id || stu.sectionId || '',
      stream: stu.stream || 'General',
      rollNumber: stu.rollNumber || '',
      status: stu.status || 'active',
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editStudent) return;
    setEditSaving(true);
    try {
      await api.put(`/students/${editStudent._id}`, editForm);
      toast.success('Student details updated.');
      const id = editStudent._id;
      setEditStudent(null);
      if (detail?.student?._id === id) openProfile(id);
      load();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setEditSaving(false);
    }
  };

  const handleAutoRoll = async () => {
    setRollSaving(true);
    try {
      const { data } = await api.post('/students/auto-roll-numbers', {
        classId: rollCfg.classId || undefined,
        sectionId: rollCfg.sectionId || undefined,
        sortBy: rollCfg.sortBy,
        prefix: rollCfg.prefix,
        padDigits: Number(rollCfg.padDigits) || 0,
      });
      toast.success(data.message || 'Roll numbers assigned.');
      setRollOpen(false);
      load();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setRollSaving(false);
    }
  };

  const downloadSlipPdf = async (payload: any) => {
    try {
      const res = await api.post('/students/credentials-slip-pdf', payload, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `LoginSlip_${payload.studentId || 'Student'}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      toast.error(getApiError(err));
    }
  };
  const [detail, setDetail] = useState<any | null>(null);
  const [previewDoc, setPreviewDoc] = useState<any | null>(null);
  const [credModalStudent, setCredModalStudent] = useState<any | null>(null);
  const [credEmail, setCredEmail] = useState('');
  const [credPassword, setCredPassword] = useState('');
  const [credResult, setCredResult] = useState<{ email: string; temporaryPassword: string } | null>(null);
  const [credSaving, setCredSaving] = useState(false);

  const openCredModal = (stu: any) => {
    setCredModalStudent(stu);
    setCredEmail(stu.userId?.email || `${stu.studentId.toLowerCase()}@student.shikshasetu.edu`);
    setCredPassword('');
    setCredResult(null);
  };

  const handleIssueCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!credModalStudent) return;
    setCredSaving(true);
    try {
      const { data } = await api.post(`/students/${credModalStudent._id}/credentials`, {
        email: credEmail,
        temporaryPassword: credPassword || undefined,
      });
      setCredResult({ email: data.data.email, temporaryPassword: data.data.temporaryPassword });
      toast.success('Student login ready! Student must change password on first login.');
      if (detail?.student?._id === credModalStudent._id) {
        openProfile(credModalStudent._id);
      }
      load();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setCredSaving(false);
    }
  };

  const [form, setForm] = useState({
    fullName: '', dateOfBirth: '', gender: 'Male', fatherName: '', motherName: '',
    guardianPhone: '', guardianEmail: '', address: '', classId: '', sectionId: '',
    sessionId: '', stream: 'General', rollNumber: '', category: 'General',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/students', { params: filters });
      setStudents(data.data || []);
      setMeta(data.meta || { total: 0, page: 1, totalPages: 1 });
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
  }, [filters, toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    Promise.all([
      api.get('/academic/classes'),
      api.get('/academic/sections'),
      api.get('/academic/sessions'),
    ]).then(([c, s, ses]) => {
      setClasses(c.data.data || []);
      setSections(s.data.data || []);
      setSessions(ses.data.data || []);
      const cur = (ses.data.data || []).find((x: any) => x.isCurrent);
      if (cur) setForm((prev) => ({ ...prev, sessionId: cur._id }));
    });
  }, []);

  const openProfile = async (id: string) => {
    try {
      const { data } = await api.get(`/students/${id}`);
      setDetail(data.data);
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleDeleteStudent = async (s: any) => {
    if (!confirm(`Delete student "${s.fullName}" (${s.studentId}) and all linked documents permanently?`)) return;
    try {
      await api.delete(`/students/${s._id}`);
      toast.success('Student record deleted.');
      if (detail?.student?._id === s._id) setDetail(null);
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/students', form);
      toast.success('Student record created successfully.');
      setCreateOpen(false);
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleStatusChange = async (id: string, status: string) => {
    try {
      await api.put(`/students/${id}`, { status });
      toast.success(`Student status updated to ${status}.`);
      setDetail(null);
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={isAdmin ? 'Student Management & Digital Profiles' : 'My Assigned Students'}
        subtitle="Search, view digital student profiles, attendance summaries, and academic histories"
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => downloadProtectedFile('/reports/students/export?format=excel', 'students.xlsx')}>
              <Download className="w-4 h-4" /> Excel
            </Button>
            <Button variant="outline" size="sm" onClick={() => downloadProtectedFile('/reports/students/export?format=pdf', 'students.pdf')}>
              <FileDown className="w-4 h-4" /> PDF
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const q = new URLSearchParams();
                if (filters.classId) q.set('classId', filters.classId);
                if (filters.sectionId) q.set('sectionId', filters.sectionId);
                downloadProtectedFile(`/students/bulk/id-cards-pdf${q.toString() ? `?${q}` : ''}`, 'Bulk_Student_ID_Cards.pdf');
              }}
            >
              <CreditCard className="w-4 h-4" /> Bulk ID Cards
            </Button>
            {isAdmin && (
              <>
                <Button variant="outline" size="sm" onClick={() => setRollOpen(true)}>
                  <Hash className="w-4 h-4" /> Auto Roll No.
                </Button>
                <Button variant="outline" size="sm" onClick={() => setBulkOpen(true)}>
                  <Upload className="w-4 h-4" /> Bulk Import
                </Button>
                <Button size="sm" onClick={() => setCreateOpen(true)}>
                  <Plus className="w-4 h-4" /> Add Student
                </Button>
              </>
            )}
          </>
        }
      />

      <Card className="p-4">
        <search>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-5 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="search"
                value={filters.search}
                onChange={(e) => setFilters({ ...filters, search: e.target.value, page: 1 })}
                placeholder="Search by name, student ID, admission no, phone..."
                className={`${inputCls} pl-9`}
              />
            </div>
            <div className="sm:col-span-2">
              <select className={inputCls} value={filters.classId} onChange={(e) => setFilters({ ...filters, classId: e.target.value, sectionId: '', page: 1 })}>
                <option value="">All Classes</option>
                {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <select className={inputCls} value={filters.sectionId} onChange={(e) => setFilters({ ...filters, sectionId: e.target.value, page: 1 })}>
                <option value="">All Sections</option>
                {sections.filter((s) => !filters.classId || s.classId?._id === filters.classId).map((s) => (
                  <option key={s._id} value={s._id}>{s.classId?.name} - {s.name}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <select className={inputCls} value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value, page: 1 })}>
                <option value="">All Status</option>
                <option value="active">Active</option>
                <option value="transferred">Transferred</option>
                <option value="archived">Archived</option>
                <option value="graduated">Graduated</option>
              </select>
            </div>
            <div className="sm:col-span-1">
              <Button variant="outline" className="w-full" onClick={() => setFilters({ search: '', classId: '', sectionId: '', status: 'active', page: 1 })}>
                Reset
              </Button>
            </div>
          </div>
        </search>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <TableSkeleton rows={8} cols={6} />
        ) : students.length === 0 ? (
          <EmptyState title="No students found" />
        ) : (
          <div className="ss-table-wrap">
            <table className="ss-table">
              <thead>
                <tr>
                  <th>Student ID</th>
                  <th>Student Name</th>
                  <th>Class / Section</th>
                  <th>Stream</th>
                  <th>Guardian Phone</th>
                  <th>Status</th>
                  <th>Profile</th>
                </tr>
              </thead>
              <tbody>
                {students.map((s) => (
                  <tr key={s._id}>
                    <td className="font-mono text-xs font-bold text-navy-900">
                      {s.studentId}
                      <span className="block text-[11px] font-normal text-slate-500">{s.admissionNumber}</span>
                    </td>
                    <td>
                      <p className="font-semibold text-slate-900">{s.fullName}</p>
                      <p className="text-xs text-slate-500">F: {s.fatherName}</p>
                    </td>
                    <td>{s.classId?.name} - {s.sectionId?.name} {s.rollNumber && <span className="text-xs text-slate-500">(#{s.rollNumber})</span>}</td>
                    <td>{s.stream}</td>
                    <td>{s.guardianPhone}</td>
                    <td><StatusBadge status={s.status} /></td>
                    <td>
                      <div className="flex items-center gap-1.5">
                        <Button size="sm" variant="outline" onClick={() => openProfile(s._id)}>
                          <Eye className="w-3.5 h-3.5" /> View
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => openEditStudent(s)} title="Edit details & roll number">
                          <Edit2 className="w-3.5 h-3.5" />
                        </Button>
                        {isAdmin && (
                          <Button size="sm" variant="danger" onClick={() => handleDeleteStudent(s)} title="Delete student">
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={meta.page} totalPages={meta.totalPages} total={meta.total} onPageChange={(p) => setFilters((f) => ({ ...f, page: p }))} />
      </Card>

      {/* Create Student Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Add New Student" maxWidthClass="max-w-3xl">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid sm:grid-cols-3 gap-4">
            <Field label="Full Name" required><input className={inputCls} required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></Field>
            <Field label="Date of Birth" required><input type="date" className={inputCls} required value={form.dateOfBirth} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} /></Field>
            <Field label="Gender" required>
              <select className={inputCls} value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                <option>Male</option><option>Female</option><option>Other</option>
              </select>
            </Field>
            <Field label="Father's Name" required><input className={inputCls} required value={form.fatherName} onChange={(e) => setForm({ ...form, fatherName: e.target.value })} /></Field>
            <Field label="Mother's Name" required><input className={inputCls} required value={form.motherName} onChange={(e) => setForm({ ...form, motherName: e.target.value })} /></Field>
            <Field label="Guardian Phone" required><input className={inputCls} required value={form.guardianPhone} onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })} /></Field>
            <Field label="Academic Session" required>
              <select className={inputCls} required value={form.sessionId} onChange={(e) => setForm({ ...form, sessionId: e.target.value })}>
                {sessions.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
            </Field>
            <Field label="Class" required>
              <select className={inputCls} required value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value, sectionId: '' })}>
                <option value="">Select Class</option>
                {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Section" required>
              <select className={inputCls} required value={form.sectionId} onChange={(e) => setForm({ ...form, sectionId: e.target.value })}>
                <option value="">Select Section</option>
                {sections.filter((s) => s.classId?._id === form.classId).map((s) => (
                  <option key={s._id} value={s._id}>Section {s.name} ({s.stream})</option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Address" required><textarea rows={2} className={inputCls} required value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit">Save Student</Button>
          </div>
        </form>
      </Modal>

      {/* Digital Student Profile Modal */}
      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail ? `Digital Student Profile — ${detail.student.studentId}` : 'Profile'}
        maxWidthClass="max-w-4xl"
      >
        {detail && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-200">
              <div>
                <h2 className="text-xl font-bold text-navy-900">{detail.student.fullName}</h2>
                <p className="text-xs text-slate-600">
                  {detail.student.classId?.name} - Section {detail.student.sectionId?.name} ({detail.student.stream}) • Session {detail.student.sessionId?.name}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <StatusBadge status={detail.student.status} />
                <Button size="sm" variant="outline" onClick={() => openEditStudent(detail.student)}>
                  <Edit2 className="w-3.5 h-3.5" /> Edit Details
                </Button>
                <Button size="sm" onClick={() => downloadProtectedFile(`/students/${detail.student._id}/pdf`, `${detail.student.studentId}-profile.pdf`)}>
                  <FileDown className="w-3.5 h-3.5" /> Profile PDF
                </Button>
                <Button size="sm" variant="outline" onClick={() => downloadProtectedFile(`/students/${detail.student._id}/id-card-pdf`, `${detail.student.studentId}-id-card.pdf`)}>
                  <FileDown className="w-3.5 h-3.5" /> ID Card (QR)
                </Button>
                {isAdmin && (
                  <Button size="sm" variant="secondary" onClick={() => openCredModal(detail.student)}>
                    <KeyRound className="w-3.5 h-3.5" /> {detail.student.userId?.email ? 'Reset Login' : 'Create Login'}
                  </Button>
                )}
                {detail.student.guardianPhone && (
                  <WhatsAppButton
                    eventKey="student_enrolled"
                    recipientPhone={detail.student.guardianPhone}
                    recipientName={detail.student.fatherName || detail.student.fullName}
                    entityType="Student"
                    entityId={detail.student._id}
                    variables={{
                      studentName: detail.student.fullName,
                      className: detail.student.classId?.name || '',
                      sectionName: detail.student.sectionId?.name || '',
                      studentId: detail.student.studentId,
                      admissionNumber: detail.student.admissionNumber,
                    }}
                  />
                )}
              </div>
            </div>

            <div className="grid sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-portal-sky/70 border border-blue-200"><strong className="block text-navy-900">Attendance</strong><span className="text-lg font-extrabold">{detail.attendanceSummary?.percentage ?? 0}%</span></div>
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200"><strong className="block text-emerald-900">Present Days</strong><span className="text-lg font-extrabold">{detail.attendanceSummary?.present ?? 0}</span></div>
              <div className="p-3 rounded-lg bg-red-50 border border-red-200"><strong className="block text-red-900">Absent Days</strong><span className="text-lg font-extrabold">{detail.attendanceSummary?.absent ?? 0}</span></div>
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200"><strong className="block text-amber-900">Leave Days</strong><span className="text-lg font-extrabold">{detail.attendanceSummary?.leave ?? 0}</span></div>
            </div>

            <div className="grid sm:grid-cols-4 gap-3 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div><strong className="text-slate-500 block">Admission No.</strong>{detail.student.admissionNumber}</div>
              <div><strong className="text-slate-500 block">Roll Number</strong><span className="font-bold text-orange-700">{detail.student.rollNumber || 'Not Assigned'}</span></div>
              <div><strong className="text-slate-500 block">Date of Birth</strong>{formatDate(detail.student.dateOfBirth)}</div>
              <div><strong className="text-slate-500 block">Category / Blood</strong>{detail.student.category} / {detail.student.bloodGroup || '-'}</div>
              <div><strong className="text-slate-500 block">Father Name</strong>{detail.student.fatherName}</div>
              <div><strong className="text-slate-500 block">Mother Name</strong>{detail.student.motherName}</div>
              <div><strong className="text-slate-500 block">Guardian Phone</strong>{detail.student.guardianPhone}</div>
              <div><strong className="text-slate-500 block">Portal Login ID</strong><span className="font-mono">{detail.student.userId?.email || 'Not created'}</span></div>
              <div className="sm:col-span-4"><strong className="text-slate-500 block">Address</strong>{detail.student.address}</div>
            </div>

            {/* Results */}
            <div>
              <h3 className="text-sm font-bold text-navy-900 mb-2">Examination Results</h3>
              {(detail.results || []).length === 0 ? (
                <p className="text-xs text-slate-500">No published examination results yet.</p>
              ) : (
                <div className="space-y-2">
                  {detail.results.map((r: any) => (
                    <div key={r._id} className="p-3 rounded-lg border border-slate-200 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <p className="font-bold text-slate-900">{r.examId?.name}</p>
                        <p className="text-slate-600">{r.totalMarks}/{r.maxMarks} ({r.percentage}%) • Grade {r.grade} {r.rank ? `• Rank #${r.rank}` : ''}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={r.overallStatus} />
                        <Button size="sm" variant="outline" onClick={() => downloadProtectedFile(`/results/${r._id}/pdf`, `report-card-${detail.student.studentId}.pdf`)}>
                          Report PDF
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Documents */}
            {(detail.documents || []).length > 0 && (
              <div>
                <h3 className="text-sm font-bold text-navy-900 mb-2">Uploaded Documents</h3>
                <div className="grid sm:grid-cols-2 gap-2">
                  {detail.documents.map((d: any) => (
                    <div key={d._id} className="p-3 rounded-lg border border-slate-200 flex items-center justify-between text-xs">
                      <span className="truncate font-medium">{d.originalName}</span>
                      <Button size="sm" variant="outline" onClick={() => setPreviewDoc(d)}>Open</Button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Activity Timeline */}
            <div>
              <h3 className="text-sm font-bold text-navy-900 mb-2">Activity Timeline</h3>
              <ul className="space-y-1.5 border-l-2 border-slate-200 pl-3 text-xs">
                {(detail.student.timeline || []).map((t: any, i: number) => (
                  <li key={i}>
                    <strong className="text-navy-900">{t.action}:</strong> {t.note}{' '}
                    <span className="text-slate-400">({formatDateTime(t.date)})</span>
                  </li>
                ))}
              </ul>
            </div>

            {isAdmin && detail.student.status === 'active' && (
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <Button size="sm" variant="outline" onClick={() => handleStatusChange(detail.student._id, 'archived')}>Archive Student</Button>
                <Button size="sm" variant="danger" onClick={() => handleStatusChange(detail.student._id, 'transferred')}>Mark Transferred</Button>
              </div>
            )}
          </div>
        )}
      </Modal>

      <DocumentPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />

      {/* Super Admin: Create / Reset Student Portal Login (forced 1-time password change!) */}
      <Modal
        open={Boolean(credModalStudent)}
        onClose={() => setCredModalStudent(null)}
        title={credModalStudent ? `Student Login — ${credModalStudent.fullName}` : 'Student Login'}
        maxWidthClass="max-w-md"
      >
        {credResult ? (
          <div className="space-y-4">
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 space-y-2 text-sm">
              <p className="font-bold text-emerald-800">Credentials Ready (shown once!)</p>
              <p className="text-xs text-slate-700">
                <strong>Login Email:</strong> <span className="font-mono">{credResult.email}</span>
              </p>
              <p className="text-xs text-slate-700">
                <strong>Temporary Password:</strong> <span className="font-mono font-bold text-orange-700">{credResult.temporaryPassword}</span>
              </p>
              <p className="text-[11px] text-amber-800 pt-1">
                First login par student ko apna naya password banana compulsory hoga (valid 72 hours).
              </p>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  downloadSlipPdf({
                    studentName: credModalStudent?.fullName,
                    studentId: credModalStudent?.studentId,
                    admissionNumber: credModalStudent?.admissionNumber,
                    className: credModalStudent?.classId?.name,
                    sectionName: credModalStudent?.sectionId?.name,
                    rollNumber: credModalStudent?.rollNumber,
                    email: credResult.email,
                    temporaryPassword: credResult.temporaryPassword,
                  })
                }
              >
                <FileDown className="w-3.5 h-3.5" /> Download Slip PDF
              </Button>
              {credModalStudent?.guardianPhone && (
                <button
                  type="button"
                  onClick={() => {
                    const ph = String(credModalStudent.guardianPhone).replace(/\D/g, '').replace(/^(\d{10})$/, '91$1');
                    const msg = `ShikshaSetu Student Portal Login\nName: ${credModalStudent.fullName}\nStudent ID: ${credModalStudent.studentId}\nRoll No: ${credModalStudent.rollNumber || '-'}\nLogin URL: ${window.location.origin}/login\nLogin ID: ${credResult.email}\nTemp Password: ${credResult.temporaryPassword}\n(Please change password on first login)`;
                    window.open(`https://wa.me/${ph}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                >
                  <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                </button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  navigator.clipboard?.writeText(`Email: ${credResult.email}\nTemporary Password: ${credResult.temporaryPassword}`);
                  toast.success('Copied!');
                }}
              >
                <Copy className="w-3.5 h-3.5" /> Copy
              </Button>
              <Button size="sm" onClick={() => setCredModalStudent(null)}>Done</Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleIssueCredentials} className="space-y-4">
            <p className="text-xs text-slate-600">
              Headmaster sets or resets the student&apos;s login ID &amp; temporary password. The student is forced to change it once on first login.
            </p>
            <Field label="Student Login Email (ID)" required>
              <input type="email" className={inputCls} required value={credEmail} onChange={(e) => setCredEmail(e.target.value)} />
            </Field>
            <Field label="Temporary Password (optional)" hint="Leave blank to auto-generate a strong password">
              <input type="text" minLength={8} className={inputCls} value={credPassword} onChange={(e) => setCredPassword(e.target.value)} placeholder="Auto-generate if blank" />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setCredModalStudent(null)}>Cancel</Button>
              <Button type="submit" disabled={credSaving}>{credSaving ? 'Generating...' : 'Generate / Reset Login'}</Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Edit Student Details & Roll Number Modal */}
      <Modal
        open={Boolean(editStudent)}
        onClose={() => setEditStudent(null)}
        title={editStudent ? `Edit Student — ${editStudent.studentId}` : 'Edit Student'}
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div className="grid sm:grid-cols-3 gap-3">
            <Field label="Full Name" required><input className={inputCls} required value={editForm.fullName || ''} onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })} /></Field>
            <Field label="Roll Number"><input className={inputCls} value={editForm.rollNumber || ''} onChange={(e) => setEditForm({ ...editForm, rollNumber: e.target.value })} placeholder="e.g. 12" /></Field>
            <Field label="Status">
              <select className={inputCls} value={editForm.status || 'active'} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}>
                <option value="active">Active</option>
                <option value="transferred">Transferred</option>
                <option value="archived">Archived</option>
                <option value="graduated">Graduated</option>
              </select>
            </Field>
            <Field label="Date of Birth"><input type="date" className={inputCls} value={editForm.dateOfBirth || ''} onChange={(e) => setEditForm({ ...editForm, dateOfBirth: e.target.value })} /></Field>
            <Field label="Gender">
              <select className={inputCls} value={editForm.gender || 'Male'} onChange={(e) => setEditForm({ ...editForm, gender: e.target.value })}>
                <option>Male</option><option>Female</option><option>Other</option>
              </select>
            </Field>
            <Field label="Category / Blood Group">
              <div className="grid grid-cols-2 gap-2">
                <select className={inputCls} value={editForm.category || 'General'} onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}>
                  {['General', 'OBC', 'SC', 'ST', 'EWS', 'Other'].map((c) => <option key={c}>{c}</option>)}
                </select>
                <input className={inputCls} placeholder="B+" value={editForm.bloodGroup || ''} onChange={(e) => setEditForm({ ...editForm, bloodGroup: e.target.value })} />
              </div>
            </Field>
            <Field label="Father Name"><input className={inputCls} value={editForm.fatherName || ''} onChange={(e) => setEditForm({ ...editForm, fatherName: e.target.value })} /></Field>
            <Field label="Mother Name"><input className={inputCls} value={editForm.motherName || ''} onChange={(e) => setEditForm({ ...editForm, motherName: e.target.value })} /></Field>
            <Field label="Guardian Phone"><input className={inputCls} value={editForm.guardianPhone || ''} onChange={(e) => setEditForm({ ...editForm, guardianPhone: e.target.value })} /></Field>
            {isAdmin && (
              <>
                <Field label="Class">
                  <select className={inputCls} value={editForm.classId || ''} onChange={(e) => setEditForm({ ...editForm, classId: e.target.value, sectionId: '' })}>
                    {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                  </select>
                </Field>
                <Field label="Section">
                  <select className={inputCls} value={editForm.sectionId || ''} onChange={(e) => setEditForm({ ...editForm, sectionId: e.target.value })}>
                    {sections.filter((s) => (s.classId?._id || s.classId) === editForm.classId).map((s) => (
                      <option key={s._id} value={s._id}>Sec {s.name} ({s.stream})</option>
                    ))}
                  </select>
                </Field>
                <Field label="Stream">
                  <select className={inputCls} value={editForm.stream || 'General'} onChange={(e) => setEditForm({ ...editForm, stream: e.target.value })}>
                    {['General', 'Science', 'Commerce', 'Arts'].map((st) => <option key={st}>{st}</option>)}
                  </select>
                </Field>
              </>
            )}
          </div>
          <Field label="Address"><textarea rows={2} className={inputCls} value={editForm.address || ''} onChange={(e) => setEditForm({ ...editForm, address: e.target.value })} /></Field>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <Button type="button" variant="outline" onClick={() => setEditStudent(null)}>Cancel</Button>
            <Button type="submit" disabled={editSaving}>{editSaving ? 'Saving...' : 'Save Changes'}</Button>
          </div>
        </form>
      </Modal>

      {/* Auto-Assign Roll Numbers Modal */}
      <Modal open={rollOpen} onClose={() => setRollOpen(false)} title="Auto-Assign Sequential Roll Numbers" maxWidthClass="max-w-md">
        <div className="space-y-4">
          <p className="text-xs text-slate-600">
            Automatically assigns roll numbers (1, 2, 3...) separately for each class &amp; section sorted alphabetically or by Student ID.
          </p>
          <Field label="Class (optional)">
            <select className={inputCls} value={rollCfg.classId} onChange={(e) => setRollCfg({ ...rollCfg, classId: e.target.value, sectionId: '' })}>
              <option value="">All Active Classes</option>
              {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Section (optional)">
            <select className={inputCls} value={rollCfg.sectionId} onChange={(e) => setRollCfg({ ...rollCfg, sectionId: e.target.value })}>
              <option value="">All Sections</option>
              {sections.filter((s) => !rollCfg.classId || (s.classId?._id || s.classId) === rollCfg.classId).map((s) => (
                <option key={s._id} value={s._id}>{s.classId?.name} - Sec {s.name}</option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Sort Order">
              <select className={inputCls} value={rollCfg.sortBy} onChange={(e) => setRollCfg({ ...rollCfg, sortBy: e.target.value })}>
                <option value="name">Alphabetical (A–Z)</option>
                <option value="studentId">Student ID Order</option>
              </select>
            </Field>
            <Field label="Zero Padding">
              <select className={inputCls} value={rollCfg.padDigits} onChange={(e) => setRollCfg({ ...rollCfg, padDigits: Number(e.target.value) })}>
                <option value={0}>1, 2, 3...</option>
                <option value={2}>01, 02, 03...</option>
                <option value={3}>001, 002, 003...</option>
              </select>
            </Field>
          </div>
          <Field label="Prefix (optional)" hint="e.g. '9A-' creates 9A-01, 9A-02...">
            <input className={inputCls} value={rollCfg.prefix} onChange={(e) => setRollCfg({ ...rollCfg, prefix: e.target.value })} placeholder="Optional prefix" />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setRollOpen(false)}>Cancel</Button>
            <Button disabled={rollSaving} onClick={handleAutoRoll}>{rollSaving ? 'Assigning...' : 'Assign Roll Numbers'}</Button>
          </div>
        </div>
      </Modal>
      <BulkImportModal open={bulkOpen} onClose={() => setBulkOpen(false)} type="students" onSuccess={load} />
    </div>
  );
};
