import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList, Users, CalendarCheck, FileDown, Award, Upload } from 'lucide-react';
import { api, getApiError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/ui/Toast';
import { Card, PageHeader, StatCard, StatusBadge, Button, EmptyState, inputCls } from '../../components/ui';
import { formatDate, formatDateTime, downloadProtectedFile } from '../../utils/format';

export const ParentOverview: React.FC = () => {
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  useEffect(() => {
    api.get('/dashboard/parent').then((r) => setData(r.data.data));
  }, []);

  const apps = data?.applications || [];
  const children = data?.childrenSummary || [];
  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${user?.name || 'Parent'}`}
        subtitle="Track admission applications, linked children's attendance, report cards & school notices"
        actions={<Link to="/parent/new-admission"><Button size="sm">New Admission Application</Button></Link>}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="My Applications" value={apps.length} icon={<ClipboardList className="w-5 h-5" />} accent="navy" />
        <StatCard label="Linked Children" value={children.length} icon={<Users className="w-5 h-5" />} accent="blue" />
        <StatCard
          label="Child Attendance"
          value={children[0] ? `${children[0].attendance.percentage}%` : '-'}
          sub={children[0]?.student?.fullName}
          icon={<CalendarCheck className="w-5 h-5" />}
          accent="emerald"
        />
        <StatCard
          label="Latest Result"
          value={children[0]?.latestResult ? `${children[0].latestResult.percentage}% (${children[0].latestResult.grade})` : 'Pending'}
          sub={children[0]?.latestResult?.examId?.name}
          icon={<Award className="w-5 h-5" />}
          accent="amber"
        />
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-navy-900">My Admission Applications</h2>
            <Link to="/parent/applications" className="text-xs font-semibold text-portal-blue hover:underline">View all →</Link>
          </div>
          {apps.length === 0 ? <p className="text-xs text-slate-500">No applications submitted yet.</p> : apps.map((a: any) => (
            <div key={a._id} className="p-3 rounded-lg border border-slate-200 flex items-center justify-between gap-2 text-xs">
              <div>
                <p className="font-bold text-navy-900">{a.studentName} <span className="font-mono text-slate-500">({a.applicationId})</span></p>
                <p className="text-slate-600">{a.requestedClassId?.name} • {a.sessionId?.name}</p>
                {a.correctionMessage && <p className="text-amber-700 font-medium mt-1">⚠ {a.correctionMessage}</p>}
              </div>
              <StatusBadge status={a.status} />
            </div>
          ))}
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-bold text-navy-900">Latest School Notices</h2>
          {(data?.recentNotices || []).map((n: any) => (
            <div key={n._id} className="text-xs border-b border-slate-100 pb-2 last:border-0">
              <p className="font-semibold text-slate-900">{n.title}</p>
              <p className="text-slate-500">{n.category} • {formatDate(n.publishDate)}</p>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
};

export const ParentApplicationsPage: React.FC = () => {
  const toast = useToast();
  const [apps, setApps] = useState<any[]>([]);
  const [docTypeMap, setDocTypeMap] = useState<Record<string, string>>({});
  const [uploadingId, setUploadingId] = useState<string | null>(null);

  const loadApps = () => {
    api.get('/admissions').then((r) => setApps(r.data.data?.items || []));
  };
  useEffect(() => {
    loadApps();
  }, []);

  const handleUploadExtra = async (app: any, file: File | null) => {
    if (!file) return;
    setUploadingId(app._id);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('documentType', docTypeMap[app._id] || 'other');
      fd.append('admissionApplicationId', app._id);
      fd.append('applicationCode', app.applicationId);
      fd.append('mobileNumber', app.mobileNumber || '');
      await api.post('/documents/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success('Document uploaded securely for Headmaster verification.');
      loadApps();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setUploadingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="My Admission Applications"
        subtitle="Track status, upload missing/correction documents & view approved enrollment details"
        actions={<Link to="/parent/new-admission"><Button size="sm">+ Apply New</Button></Link>}
      />
      {apps.length === 0 ? (
        <Card><EmptyState title="No applications submitted yet" /></Card>
      ) : (
        <div className="space-y-4">
          {apps.map((a) => (
            <Card key={a._id} className="p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-xs font-bold text-portal-blue">{a.applicationId}</p>
                  <h2 className="text-lg font-bold text-navy-900">{a.studentName}</h2>
                  <p className="text-xs text-slate-600">{a.requestedClassId?.name} ({a.stream}) • Session {a.sessionId?.name}</p>
                </div>
                <StatusBadge status={a.status} />
              </div>
              {a.correctionMessage && (
                <div className="bg-amber-50 border border-amber-200 p-3 rounded-lg text-xs text-amber-900">
                  <strong>Correction Requested:</strong> {a.correctionMessage}
                </div>
              )}
              {a.enrolledStudentId && (
                <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-lg text-xs text-emerald-900">
                  <strong>Enrolled!</strong> Student ID: {a.enrolledStudentId.studentId} • Admission No: {a.enrolledStudentId.admissionNumber}
                </div>
              )}
              {['Submitted', 'Under Review', 'Documents Pending', 'Correction Requested'].includes(a.status) && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 text-xs">
                  <select
                    className={`${inputCls} w-48`}
                    value={docTypeMap[a._id] || 'previous_marksheet'}
                    onChange={(e) => setDocTypeMap((p) => ({ ...p, [a._id]: e.target.value }))}
                  >
                    <option value="previous_marksheet">Previous Marksheet</option>
                    <option value="transfer_certificate">Transfer Certificate (TC)</option>
                    <option value="student_photo">Student Photo</option>
                    <option value="dob_proof">Date of Birth Proof</option>
                    <option value="address_proof">Address Proof</option>
                    <option value="other">Other Document</option>
                  </select>
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white font-bold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    {uploadingId === a._id ? 'Uploading...' : 'Upload Document'}
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,.webp"
                      className="sr-only"
                      disabled={uploadingId === a._id}
                      onChange={(e) => handleUploadExtra(a, e.target.files?.[0] || null)}
                    />
                  </label>
                  <span className="text-slate-500 ml-auto">
                    {a.documentCounts?.total || 0} uploaded ({a.documentCounts?.verified || 0} verified)
                  </span>
                </div>
              )}
              <div className="text-[11px] text-slate-500">Submitted: {formatDateTime(a.submittedAt || a.createdAt)}</div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export const FamilyChildProfilePage: React.FC = () => {
  const { user } = useAuth();
  const [students, setStudents] = useState<any[]>([]);
  const [detail, setDetail] = useState<any>(null);

  useEffect(() => {
    api.get('/students').then((r) => {
      const list = r.data.data || [];
      setStudents(list);
      if (list[0]) {
        api.get(`/students/${list[0]._id}`).then((d) => setDetail(d.data.data));
      }
    });
  }, []);

  if (!students.length) {
    return (
      <div className="space-y-4">
        <PageHeader title="Student Profile" />
        <Card><EmptyState title="No enrolled student profile linked yet" description="Once an admission application is approved and enrolled, the student profile appears here automatically." /></Card>
      </div>
    );
  }

  const s = detail?.student || students[0];
  return (
    <div className="space-y-5">
      <PageHeader
        title={user?.role === 'student' ? 'My Digital Student Profile' : "My Child's Digital Profile"}
        actions={
          <Button size="sm" onClick={() => downloadProtectedFile(`/students/${s._id}/pdf`, `${s.studentId}-profile.pdf`)}>
            <FileDown className="w-4 h-4" /> Download Profile PDF
          </Button>
        }
      />
      <Card className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <p className="font-mono text-xs text-portal-blue font-bold">{s.studentId} • {s.admissionNumber}</p>
            <h2 className="text-xl font-bold text-navy-900">{s.fullName}</h2>
            <p className="text-sm text-slate-600">{s.classId?.name} - Section {s.sectionId?.name} ({s.stream}) • Session {s.sessionId?.name}</p>
          </div>
          <StatusBadge status={s.status} />
        </div>
        <div className="grid sm:grid-cols-3 gap-4 text-sm">
          <div><span className="text-xs text-slate-500 block">Date of Birth</span><strong>{formatDate(s.dateOfBirth)}</strong></div>
          <div><span className="text-xs text-slate-500 block">Gender / Category</span><strong>{s.gender} / {s.category}</strong></div>
          <div><span className="text-xs text-slate-500 block">Roll Number</span><strong>{s.rollNumber || '-'}</strong></div>
          <div><span className="text-xs text-slate-500 block">Father's Name</span><strong>{s.fatherName}</strong></div>
          <div><span className="text-xs text-slate-500 block">Mother's Name</span><strong>{s.motherName}</strong></div>
          <div><span className="text-xs text-slate-500 block">Guardian Phone</span><strong>{s.guardianPhone}</strong></div>
          <div className="sm:col-span-3"><span className="text-xs text-slate-500 block">Address</span><strong>{s.address}</strong></div>
        </div>
      </Card>
    </div>
  );
};

export const FamilyAttendancePage: React.FC = () => {
  const [data, setData] = useState<any>({ records: [], summary: {} });
  useEffect(() => {
    api.get('/attendance').then((r) => setData(r.data.data));
  }, []);
  const s = data.summary || {};
  return (
    <div className="space-y-5">
      <PageHeader title="Attendance History" subtitle="Daily attendance percentage (holidays excluded automatically)" />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard label="Attendance %" value={`${s.percentage ?? 0}%`} icon={<CalendarCheck className="w-5 h-5" />} accent="emerald" />
        <StatCard label="Present Days" value={s.present ?? 0} icon={<Users className="w-5 h-5" />} accent="blue" />
        <StatCard label="Absent Days" value={s.absent ?? 0} icon={<ClipboardList className="w-5 h-5" />} accent="red" />
        <StatCard label="Leave Days" value={s.leave ?? 0} icon={<Award className="w-5 h-5" />} accent="amber" />
      </div>
      <Card className="overflow-hidden">
        <div className="ss-table-wrap">
          <table className="ss-table">
            <thead><tr><th>Date</th><th>Student</th><th>Class</th><th>Status</th></tr></thead>
            <tbody>
              {(data.records || []).slice(0, 60).map((r: any) => (
                <tr key={r._id}>
                  <td className="font-mono text-xs">{r.date}</td>
                  <td className="font-semibold">{r.studentId?.fullName}</td>
                  <td>{r.classId?.name} - {r.sectionId?.name}</td>
                  <td><StatusBadge status={r.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

export const FamilyResultsPage: React.FC = () => {
  const [results, setResults] = useState<any[]>([]);
  useEffect(() => {
    api.get('/results').then((r) => setResults(r.data.data?.results || []));
  }, []);

  return (
    <div className="space-y-5">
      <PageHeader title="Published Examination Results & Report Cards" subtitle="View subject-wise marks and download official PDF report cards" />
      {results.length === 0 ? (
        <Card><EmptyState title="No published results available yet" /></Card>
      ) : (
        <div className="space-y-5">
          {results.map((r) => (
            <Card key={r._id} className="overflow-hidden">
              <div className="px-5 py-4 bg-navy-900 text-white flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-bold text-base">{r.examId?.name}</h2>
                  <p className="text-xs text-sky-200">{r.studentId?.fullName} ({r.studentId?.studentId}) • {r.classId?.name} - {r.sectionId?.name}</p>
                </div>
                <Button size="sm" variant="secondary" onClick={() => downloadProtectedFile(`/results/${r._id}/pdf`, `ReportCard-${r.studentId?.studentId}.pdf`)}>
                  <FileDown className="w-4 h-4" /> Report Card PDF
                </Button>
              </div>
              <div className="ss-table-wrap">
                <table className="ss-table">
                  <thead><tr><th>Subject</th><th>Max</th><th>Pass</th><th>Obtained</th><th>Grade</th><th>Status</th></tr></thead>
                  <tbody>
                    {(r.subjects || []).map((sub: any) => (
                      <tr key={sub.subjectId}>
                        <td className="font-semibold">{sub.subjectName}</td>
                        <td>{sub.maxMarks}</td>
                        <td>{sub.passingMarks}</td>
                        <td className="font-bold">{sub.isAbsent ? 'AB' : sub.marksObtained}</td>
                        <td className="font-bold text-portal-blue">{sub.grade}</td>
                        <td><StatusBadge status={sub.passed ? 'Pass' : 'Fail'} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="px-5 py-3 bg-portal-sky/60 flex flex-wrap gap-6 text-sm font-bold text-navy-900">
                <span>Total: {r.totalMarks}/{r.maxMarks}</span>
                <span>Percentage: {r.percentage}%</span>
                <span>Grade: {r.grade}</span>
                <span>Result: {r.overallStatus}</span>
                {r.rank && <span>Class Rank: #{r.rank}</span>}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export const StudentOverview: React.FC = () => {
  const [data, setData] = useState<any>(null);
  useEffect(() => {
    api.get('/dashboard/student').then((r) => setData(r.data.data));
  }, []);
  const s = data?.student;
  const att = data?.attendance || {};
  const latest = data?.results?.[0];

  return (
    <div className="space-y-6">
      <PageHeader title={`Welcome, ${s?.fullName || 'Student'}`} subtitle={s ? `${s.classId?.name} - Section ${s.sectionId?.name} • ID: ${s.studentId}` : ''} />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="Attendance Rate" value={`${att.percentage ?? 0}%`} sub={`${att.present ?? 0}/${att.total ?? 0} days present`} icon={<CalendarCheck className="w-5 h-5" />} accent="emerald" />
        <StatCard label="Latest Exam Score" value={latest ? `${latest.percentage}%` : 'Pending'} sub={latest?.examId?.name} icon={<Award className="w-5 h-5" />} accent="blue" />
        <StatCard label="Published Exams" value={(data?.results || []).length} icon={<ClipboardList className="w-5 h-5" />} accent="navy" />
      </div>
      <Card className="p-5 space-y-3">
        <h2 className="text-sm font-bold text-navy-900">Latest School Notices</h2>
        {(data?.recentNotices || []).map((n: any) => (
          <div key={n._id} className="text-xs border-b border-slate-100 pb-2 last:border-0">
            <p className="font-semibold text-slate-900">{n.title}</p>
            <p className="text-slate-500">{n.category} • {formatDate(n.publishDate)}</p>
          </div>
        ))}
      </Card>
    </div>
  );
};
