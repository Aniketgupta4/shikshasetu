import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Users, CalendarCheck, ClipboardEdit, FileCheck2 } from 'lucide-react';
import { api, getApiError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/ui/Toast';
import { Card, PageHeader, StatCard, StatusBadge, Button, EmptyState, Field, inputCls } from '../../components/ui';
import { DocumentPreviewModal } from '../../components/ui/DocumentPreviewModal';
import { formatDate } from '../../utils/format';

export const TeacherOverview: React.FC = () => {
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    api.get('/dashboard/teacher').then((r) => setData(r.data.data));
  }, []);

  const c = data?.cards || {};
  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${user?.name || 'Teacher'}`}
        subtitle="Your assigned classes, daily attendance & examination marks overview"
        actions={
          <>
            <Link to="/teacher/attendance"><Button size="sm">Mark Attendance</Button></Link>
            <Link to="/teacher/marks"><Button size="sm" variant="outline">Enter Marks</Button></Link>
          </>
        }
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Assigned Sections" value={c.assignedClasses ?? 0} icon={<BookOpen className="w-5 h-5" />} accent="navy" />
        <StatCard label="My Students" value={c.myStudents ?? 0} icon={<Users className="w-5 h-5" />} accent="blue" />
        <StatCard label="Attendance Rate" value={`${c.attendancePercentage ?? 0}%`} icon={<CalendarCheck className="w-5 h-5" />} accent="emerald" />
        <StatCard label="Active Exams" value={c.activeExams ?? 0} icon={<ClipboardEdit className="w-5 h-5" />} accent="amber" />
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        <Card className="p-5">
          <h2 className="text-sm font-bold text-navy-900 mb-3">School Notices</h2>
          <div className="space-y-2.5">
            {(data?.recentNotices || []).map((n: any) => (
              <div key={n._id} className="text-xs border-b border-slate-100 pb-2 last:border-0">
                <p className="font-semibold text-slate-900">{n.title}</p>
                <p className="text-slate-500">{n.category} • {formatDate(n.publishDate)}</p>
              </div>
            ))}
          </div>
        </Card>
        <Card className="p-5">
          <h2 className="text-sm font-bold text-navy-900 mb-3">Upcoming Events</h2>
          <div className="space-y-2.5">
            {(data?.upcomingEvents || []).map((ev: any) => (
              <div key={ev._id} className="flex items-center justify-between text-xs border-b border-slate-100 pb-2 last:border-0">
                <div><p className="font-semibold text-slate-900">{ev.title}</p><p className="text-slate-500">{formatDate(ev.startDate)}</p></div>
                <StatusBadge status={ev.eventType} />
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};

export const TeacherMyClassesPage: React.FC = () => {
  const [assignments, setAssignments] = useState<any[]>([]);
  useEffect(() => {
    api.get('/teachers/me/classes').then((r) => setAssignments(r.data.data?.assignments || []));
  }, []);

  return (
    <div className="space-y-5">
      <PageHeader title="My Assigned Classes & Subjects" subtitle="Server-enforced access limited to your assigned classes and sections" />
      {assignments.length === 0 ? (
        <Card><EmptyState title="No class assignments found" /></Card>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {assignments.map((a) => (
            <Card key={a._id} className="p-5 space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-lg font-bold text-navy-900">{a.classId?.name} - Sec {a.sectionId?.name}</h2>
                  <p className="text-xs text-slate-500">{a.sectionId?.stream} • Room {a.sectionId?.roomNumber || 'N/A'}</p>
                </div>
                {a.isClassTeacher && <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[11px] font-bold">Class Teacher</span>}
              </div>
              <div className="text-xs text-slate-700 space-y-1 pt-2 border-t border-slate-100">
                <p><strong>Subject:</strong> {a.subjectId?.name} ({a.subjectId?.code})</p>
                <p><strong>Enrolled Students:</strong> {a.studentCount}</p>
                <p><strong>Session:</strong> {a.sessionId?.name}</p>
              </div>
              <div className="flex gap-2 pt-2">
                <Link to="/teacher/attendance"><Button size="sm">Attendance</Button></Link>
                <Link to="/teacher/students"><Button size="sm" variant="outline">Students</Button></Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export const TeacherDocVerificationPage: React.FC = () => {
  const toast = useToast();
  const [docs, setDocs] = useState<any[]>([]);
  const [previewDoc, setPreviewDoc] = useState<any | null>(null);

  const load = async () => {
    const { data } = await api.get('/documents');
    setDocs(data.data || []);
  };
  useEffect(() => { load(); }, []);

  const verify = async (id: string, status: 'Verified' | 'Rejected') => {
    try {
      await api.patch(`/documents/${id}/verify`, { verificationStatus: status });
      toast.success(`Document ${status}.`);
      load();
    } catch (err) { toast.error(getApiError(err)); }
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Document Verification" subtitle="Review and verify documents for your assigned students" />
      <Card className="overflow-hidden">
        {docs.length === 0 ? <EmptyState title="No documents pending review" /> : (
          <div className="ss-table-wrap">
            <table className="ss-table">
              <thead><tr><th>Document</th><th>Type</th><th>Student / Application</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {docs.map((d) => (
                  <tr key={d._id}>
                    <td className="font-semibold text-xs">{d.originalName}</td>
                    <td className="text-xs capitalize">{d.documentType.replace(/_/g, ' ')}</td>
                    <td className="text-xs">{d.studentId?.fullName || d.admissionApplicationId?.studentName || '-'}</td>
                    <td><StatusBadge status={d.verificationStatus} /></td>
                    <td>
                      <div className="flex gap-1.5">
                        <Button size="sm" variant="outline" onClick={() => setPreviewDoc(d)}><FileCheck2 className="w-3.5 h-3.5" /> View</Button>
                        <Button size="sm" variant="success" onClick={() => verify(d._id, 'Verified')}>Verify</Button>
                        <Button size="sm" variant="danger" onClick={() => verify(d._id, 'Rejected')}>Reject</Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <DocumentPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />
    </div>
  );
};

export const TeacherProfilePage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const tp = user?.teacherProfile;
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [saving, setSaving] = useState(false);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.newPassword.length < 8) { toast.error('New password must be at least 8 characters.'); return; }
    if (pw.newPassword !== pw.confirmPassword) { toast.error('Passwords do not match.'); return; }
    setSaving(true);
    try {
      await api.post('/auth/change-password', { currentPassword: pw.currentPassword, newPassword: pw.newPassword });
      await refreshUser();
      setPw({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toast.success('Password changed successfully.');
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader title="My Profile & Security" subtitle="Faculty account details and password settings" />
      <Card className="p-6 space-y-4">
        <div className="flex items-center gap-4 border-b border-slate-200 pb-4">
          <div className="w-14 h-14 rounded-full bg-orange-600 text-white text-xl font-bold flex items-center justify-center">
            {user?.name?.charAt(0)}
          </div>
          <div>
            <h2 className="text-lg font-bold text-navy-900">{user?.name}</h2>
            <p className="text-sm text-orange-600 font-semibold">{tp?.designation || 'Teacher'}</p>
            <p className="text-xs text-slate-500">{user?.email}</p>
          </div>
        </div>
        <div className="grid sm:grid-cols-2 gap-4 text-sm">
          <div><span className="text-xs text-slate-500 block">Employee ID</span><strong>{tp?.employeeId || '-'}</strong></div>
          <div><span className="text-xs text-slate-500 block">Department</span><strong>{tp?.department || '-'}</strong></div>
          <div><span className="text-xs text-slate-500 block">Qualification</span><strong>{tp?.qualification || '-'}</strong></div>
          <div><span className="text-xs text-slate-500 block">Experience</span><strong>{tp?.experienceYears ?? 0} years</strong></div>
        </div>
      </Card>

      <Card className="p-6">
        <h3 className="text-base font-extrabold text-navy-900 mb-4">Change Password</h3>
        <form onSubmit={handlePasswordChange} className="space-y-4 max-w-md">
          <Field label="Current Password" required>
            <input type="password" className={inputCls} required value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
          </Field>
          <Field label="New Password (min 8 characters)" required>
            <input type="password" minLength={8} className={inputCls} required value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
          </Field>
          <Field label="Confirm New Password" required>
            <input type="password" minLength={8} className={inputCls} required value={pw.confirmPassword} onChange={(e) => setPw({ ...pw, confirmPassword: e.target.value })} />
          </Field>
          <Button type="submit" disabled={saving}>{saving ? 'Updating...' : 'Update Password'}</Button>
        </form>
      </Card>
    </div>
  );
};
