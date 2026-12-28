import React, { useEffect, useState } from 'react';
import { FileDown, Download, Plus, CheckCircle2, ShieldCheck, Trash2, History } from 'lucide-react';
import { api, getApiError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/ui/Toast';
import { Button, Card, PageHeader, StatusBadge, Modal, Field, inputCls, EmptyState, Pagination } from '../../components/ui';
import { HistoryModal, useClientPagination } from '../../components/ui/DataExtras';
import { formatDate, formatDateTime, downloadProtectedFile } from '../../utils/format';

export const TransferCertificatesPage: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const isAdmin = user?.role === 'super_admin';
  const [tcs, setTcs] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const tcPage = useClientPagination(tcs, 10);
  const [form, setForm] = useState({ studentId: '', reasonForLeaving: '', conduct: 'Good', promotionStatus: 'Qualified for promotion' });

  const handleDeleteTc = async (id: string) => {
    if (!confirm('Delete this Transfer Certificate record permanently?')) return;
    try {
      await api.delete(`/tcs/${id}`);
      toast.success('TC deleted.');
      load();
    } catch (err) { toast.error(getApiError(err)); }
  };

  const load = async () => {
    const { data } = await api.get('/tcs');
    setTcs(data.data || []);
  };
  useEffect(() => {
    load();
    if (isAdmin) api.get('/students', { params: { status: 'active', limit: 100 } }).then((r) => setStudents(r.data.data || []));
  }, [isAdmin]);

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/tcs', form);
      toast.success('Transfer Certificate request created.');
      setOpen(false);
      load();
    } catch (err) { toast.error(getApiError(err)); }
  };

  const handleIssue = async (id: string, status: string) => {
    try {
      await api.patch(`/tcs/${id}/status`, { status });
      toast.success(`TC marked as ${status}.`);
      load();
    } catch (err) { toast.error(getApiError(err)); }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Transfer Certificate (TC) Management"
        subtitle="Approve requests, generate unique TC numbers, and issue official PDF certificates"
        actions={
          isAdmin && (
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" onClick={() => setHistoryOpen(true)}><History className="w-4 h-4" /> History</Button>
              <Button size="sm" onClick={() => setOpen(true)}><Plus className="w-4 h-4" /> New TC Request</Button>
            </div>
          )
        }
      />
      <Card className="overflow-hidden">
        {tcs.length === 0 ? <EmptyState title="No transfer certificates yet" /> : (
          <div className="ss-table-wrap">
            <table className="ss-table">
              <thead><tr><th>TC Number</th><th>Student</th><th>Reason</th><th>Issue Date</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {tcPage.pageItems.map((tc) => (
                  <tr key={tc._id}>
                    <td className="font-mono text-xs font-bold text-navy-900">{tc.tcNumber}</td>
                    <td><p className="font-semibold">{tc.studentId?.fullName}</p><p className="text-[11px] text-slate-500">{tc.studentId?.studentId} • {tc.lastClassStudied}</p></td>
                    <td className="text-xs max-w-xs">{tc.reasonForLeaving}</td>
                    <td className="text-xs">{formatDate(tc.issueDate)}</td>
                    <td><StatusBadge status={tc.status} /></td>
                    <td>
                      <div className="flex gap-1.5">
                        {isAdmin && tc.status === 'Requested' && (
                          <Button size="sm" variant="success" onClick={() => handleIssue(tc._id, 'Approved')}>Approve</Button>
                        )}
                        {isAdmin && tc.status === 'Approved' && (
                          <Button size="sm" onClick={() => handleIssue(tc._id, 'Issued')}><CheckCircle2 className="w-3.5 h-3.5" /> Issue TC</Button>
                        )}
                        {(tc.status === 'Approved' || tc.status === 'Issued' || isAdmin) && (
                          <Button size="sm" variant="outline" onClick={() => downloadProtectedFile(`/tcs/${tc._id}/pdf`, `${tc.tcNumber}.pdf`)}>
                            <FileDown className="w-3.5 h-3.5" /> PDF
                          </Button>
                        )}
                        {isAdmin && (
                          <Button size="sm" variant="danger" onClick={() => handleDeleteTc(tc._id)}>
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
        <Pagination page={tcPage.page} totalPages={tcPage.totalPages} total={tcPage.total} onPageChange={tcPage.setPage} />
      </Card>
      <HistoryModal open={historyOpen} onClose={() => setHistoryOpen(false)} entityType="TransferCertificate" title="Transfer Certificate History" />

      <Modal open={open} onClose={() => setOpen(false)} title="Create Transfer Certificate Request" maxWidthClass="max-w-lg">
        <form onSubmit={handleRequest} className="space-y-4">
          <Field label="Select Student" required>
            <select className={inputCls} required value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })}>
              <option value="">Choose student</option>
              {students.map((s) => <option key={s._id} value={s._id}>{s.fullName} ({s.studentId})</option>)}
            </select>
          </Field>
          <Field label="Reason for Leaving" required><input className={inputCls} required value={form.reasonForLeaving} onChange={(e) => setForm({ ...form, reasonForLeaving: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Conduct"><input className={inputCls} value={form.conduct} onChange={(e) => setForm({ ...form, conduct: e.target.value })} /></Field>
            <Field label="Promotion Status"><input className={inputCls} value={form.promotionStatus} onChange={(e) => setForm({ ...form, promotionStatus: e.target.value })} /></Field>
          </div>
          <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit">Create Request</Button></div>
        </form>
      </Modal>
    </div>
  );
};

export const ReportsPage: React.FC = () => {
  const reports = [
    { key: 'students', title: 'Student Enrollment Report', desc: 'Complete list of enrolled students with class, section, stream & contact details.' },
    { key: 'admissions', title: 'Admission Applications Report', desc: 'Summary of all submitted, pending, approved, rejected & enrolled applications.' },
    { key: 'attendance', title: 'Attendance Summary Report', desc: 'Student-wise Present, Absent, Leave counts and calculated attendance percentages.' },
    { key: 'results', title: 'Examination Results Report', desc: 'Published exam scores, percentages, grades, and pass/fail status.' },
    { key: 'teachers', title: 'Faculty & Staff Directory Report', desc: 'Teacher profiles, employee IDs, designations, departments & active statuses.' },
  ];
  return (
    <div className="space-y-5">
      <PageHeader title="Reports & Exports" subtitle="Download live database reports in PDF and Excel (.xlsx) formats" />
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {reports.map((r) => (
          <Card key={r.key} className="p-5 flex flex-col justify-between gap-4">
            <div>
              <h2 className="font-bold text-navy-900">{r.title}</h2>
              <p className="text-xs text-slate-600 mt-1">{r.desc}</p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => downloadProtectedFile(`/reports/${r.key}/export?format=pdf`, `${r.key}.pdf`)}>
                <FileDown className="w-3.5 h-3.5" /> PDF
              </Button>
              <Button size="sm" variant="outline" onClick={() => downloadProtectedFile(`/reports/${r.key}/export?format=excel`, `${r.key}.xlsx`)}>
                <Download className="w-3.5 h-3.5" /> Excel
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};

export const AuditLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<any[]>([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [page, setPage] = useState(1);

  useEffect(() => {
    api.get('/audit-logs', { params: { page, limit: 25 } }).then((r) => {
      setLogs(r.data.data || []);
      setMeta(r.data.meta || { page: 1, totalPages: 1, total: 0 });
    });
  }, [page]);

  return (
    <div className="space-y-5">
      <PageHeader title="Security & Audit Logs" subtitle="Immutable trail of logins, admission decisions, attendance edits, marks approvals & settings changes" />
      <Card className="overflow-hidden">
        <div className="ss-table-wrap">
          <table className="ss-table">
            <thead><tr><th>Timestamp</th><th>Action</th><th>Actor</th><th>Role</th><th>Entity</th><th>Details</th></tr></thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l._id}>
                  <td className="text-xs whitespace-nowrap">{formatDateTime(l.createdAt)}</td>
                  <td className="font-mono text-xs font-bold text-navy-900">{l.action}</td>
                  <td className="text-xs font-semibold">{l.actorName}</td>
                  <td><StatusBadge status={l.actorRole} /></td>
                  <td className="text-xs">{l.entityType}</td>
                  <td className="text-xs text-slate-600 max-w-xs truncate">{JSON.stringify(l.details)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination page={meta.page} totalPages={meta.totalPages} total={meta.total} onPageChange={setPage} />
      </Card>
    </div>
  );
};

export const SettingsPage: React.FC = () => {
  const toast = useToast();
  const [school, setSchool] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/school/settings').then((r) => setSchool(r.data.data));
  }, []);

  if (!school) return <p className="text-sm text-slate-500">Loading settings...</p>;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put('/school/settings', school);
      setSchool(data.data);
      toast.success('School profile & settings saved.');
    } catch (err) { toast.error(getApiError(err)); }
    finally { setSaving(false); }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <PageHeader title="School Profile & Portal Settings" subtitle="Configure school details, admission status, attendance alert thresholds & optional fee module" />
      <form onSubmit={handleSave} className="space-y-5">
        <Card className="p-6 space-y-4">
          <h2 className="text-base font-bold text-navy-900 flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-portal-blue" /> School Information</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="School Name (English)"><input className={inputCls} value={school.name || ''} onChange={(e) => setSchool({ ...school, name: e.target.value })} /></Field>
            <Field label="School Name (Hindi)"><input className={inputCls} value={school.nameHi || ''} onChange={(e) => setSchool({ ...school, nameHi: e.target.value })} /></Field>
            <Field label="Headmaster Name"><input className={inputCls} value={school.headmasterName || ''} onChange={(e) => setSchool({ ...school, headmasterName: e.target.value })} /></Field>
            <Field label="Contact Phone"><input className={inputCls} value={school.phone || ''} onChange={(e) => setSchool({ ...school, phone: e.target.value })} /></Field>
            <Field label="Office Email"><input className={inputCls} value={school.email || ''} onChange={(e) => setSchool({ ...school, email: e.target.value })} /></Field>
            <Field label="Office Hours"><input className={inputCls} value={school.officeHours || ''} onChange={(e) => setSchool({ ...school, officeHours: e.target.value })} /></Field>
          </div>
          <Field label="Headmaster's Message"><textarea rows={3} className={inputCls} value={school.headmasterMessage || ''} onChange={(e) => setSchool({ ...school, headmasterMessage: e.target.value })} /></Field>
        </Card>

        <Card className="p-6 space-y-4">
          <h2 className="text-base font-bold text-navy-900">Operational Policies</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Low-Attendance Alert Threshold (%)">
              <input type="number" min={10} max={100} className={inputCls} value={school.settings?.lowAttendanceThreshold ?? 75} onChange={(e) => setSchool({ ...school, settings: { ...school.settings, lowAttendanceThreshold: Number(e.target.value) } })} />
            </Field>
            <Field label="Default Passing Percentage (%)">
              <input type="number" min={1} max={100} className={inputCls} value={school.settings?.passingPercentage ?? 33} onChange={(e) => setSchool({ ...school, settings: { ...school.settings, passingPercentage: Number(e.target.value) } })} />
            </Field>
          </div>
          <div className="space-y-2.5 pt-2 text-sm">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input type="checkbox" checked={school.settings?.admissionsOpen ?? true} onChange={(e) => setSchool({ ...school, settings: { ...school.settings, admissionsOpen: e.target.checked } })} />
              <span>Online Admissions Open (Public Portal)</span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input type="checkbox" checked={school.settings?.studentPortalEnabled ?? true} onChange={(e) => setSchool({ ...school, settings: { ...school.settings, studentPortalEnabled: e.target.checked } })} />
              <span>Student Portal Enabled</span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input type="checkbox" checked={school.settings?.feeModuleEnabled ?? false} onChange={(e) => setSchool({ ...school, settings: { ...school.settings, feeModuleEnabled: e.target.checked } })} />
              <span>Optional Fee Management Module Enabled <span className="text-xs text-slate-500">(disabled by default for free government schooling policy)</span></span>
            </label>
          </div>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save School Settings'}</Button>
        </div>
      </form>
    </div>
  );
};
