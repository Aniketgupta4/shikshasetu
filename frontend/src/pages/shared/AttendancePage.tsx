import React, { useEffect, useState, useCallback } from 'react';
import { CheckCheck, XCircle, Edit3, CalendarCheck, QrCode } from 'lucide-react';
import { api, getApiError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/ui/Toast';
import { Button, Card, PageHeader, StatusBadge, Modal, Field, inputCls, EmptyState } from '../../components/ui';
import { QrAttendanceModal } from '../../components/attendance/QrAttendanceModal';
import { todayISO } from '../../utils/format';

export const AttendancePage: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const isTeacher = user?.role === 'teacher';

  const [classes, setClasses] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [selectedSubject, setSelectedSubject] = useState(''); // '' = daily homeroom, else subject/period attendance
  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [sessionId, setSessionId] = useState('');

  const [students, setStudents] = useState<any[]>([]);
  const [marks, setMarks] = useState<Record<string, 'Present' | 'Absent' | 'Leave'>>({});
  const [existingRecords, setExistingRecords] = useState<any[]>([]);
  const [isHoliday, setIsHoliday] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [editRecord, setEditRecord] = useState<any | null>(null);
  const [editStatus, setEditStatus] = useState<'Present' | 'Absent' | 'Leave'>('Present');
  const [editReason, setEditReason] = useState('');
  const [qrOpen, setQrOpen] = useState(false);

  useEffect(() => {
    if (isTeacher) {
      api.get('/teachers/me/classes').then((r) => {
        const assigns = r.data.data?.assignments || [];
        const uniqueClasses = Array.from(new Map(assigns.map((a: any) => [a.classId._id, a.classId])).values());
        const uniqueSections = Array.from(new Map(assigns.map((a: any) => [a.sectionId._id, { ...a.sectionId, classId: a.classId }])).values());
        const uniqueSubjects = Array.from(
          new Map(assigns.filter((a: any) => a.subjectId?._id).map((a: any) => [a.subjectId._id, a.subjectId])).values()
        );
        setClasses(uniqueClasses as any[]);
        setSections(uniqueSections as any[]);
        setSubjects(uniqueSubjects as any[]);
        if (uniqueClasses[0]) setSelectedClass((uniqueClasses[0] as any)._id);
        if (uniqueSections[0]) setSelectedSection((uniqueSections[0] as any)._id);
        if (assigns[0]?.sessionId?._id) setSessionId(assigns[0].sessionId._id);
      });
    } else {
      Promise.all([
        api.get('/academic/classes'),
        api.get('/academic/sections'),
        api.get('/academic/sessions'),
        api.get('/academic/subjects'),
      ]).then(([c, sec, ses, sub]) => {
        setClasses(c.data.data || []);
        setSections(sec.data.data || []);
        setSessions(ses.data.data || []);
        setSubjects(sub.data.data || []);
        const cur = (ses.data.data || []).find((x: any) => x.isCurrent);
        if (cur) setSessionId(cur._id);
        if (c.data.data?.[0]) setSelectedClass(c.data.data[0]._id);
      });
    }
  }, [isTeacher]);

  useEffect(() => {
    if (selectedClass && !isTeacher) {
      const matching = sections.filter((s) => (s.classId?._id || s.classId) === selectedClass);
      if (matching.length && !matching.some((m) => m._id === selectedSection)) {
        setSelectedSection(matching[0]._id);
      }
    }
  }, [selectedClass, sections, selectedSection, isTeacher]);

  const loadRosterAndExisting = useCallback(async () => {
    if (!selectedClass || !selectedSection || !selectedDate) return;
    setLoading(true);
    try {
      const [stuRes, attRes] = await Promise.all([
        api.get('/students', { params: { classId: selectedClass, sectionId: selectedSection, status: 'active', limit: 100 } }),
        api.get('/attendance', {
          params: {
            classId: selectedClass,
            sectionId: selectedSection,
            date: selectedDate,
            ...(selectedSubject ? { subjectId: selectedSubject } : {}),
          },
        }),
      ]);
      const roster = stuRes.data.data || [];
      setStudents(roster);
      const recs = attRes.data.data?.records || [];
      setExistingRecords(recs);
      setIsHoliday(Boolean(attRes.data.data?.summary?.isHoliday));

      const nextMarks: Record<string, 'Present' | 'Absent' | 'Leave'> = {};
      roster.forEach((s: any) => { nextMarks[s._id] = 'Present'; });
      setMarks(nextMarks);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
  }, [selectedClass, selectedSection, selectedSubject, selectedDate, toast]);

  useEffect(() => {
    loadRosterAndExisting();
  }, [loadRosterAndExisting]);

  const bulkSet = (status: 'Present' | 'Absent' | 'Leave') => {
    const next: Record<string, 'Present' | 'Absent' | 'Leave'> = {};
    students.forEach((s) => { next[s._id] = status; });
    setMarks(next);
  };

  const handleSubmit = async () => {
    if (!students.length) return;
    setSubmitting(true);
    try {
      const { data } = await api.post('/attendance', {
        classId: selectedClass,
        sectionId: selectedSection,
        sessionId,
        subjectId: selectedSubject || null,
        date: selectedDate,
        records: students.map((s) => ({ studentId: s._id, status: marks[s._id] || 'Present' })),
      });
      toast.success(`Attendance saved! Present: ${data.data.present}, Absent: ${data.data.absent}, Leave: ${data.data.leave} (${data.data.percentage}%)`);
      loadRosterAndExisting();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editRecord) return;
    try {
      await api.patch(`/attendance/${editRecord._id}`, { status: editStatus, reason: editReason });
      toast.success('Attendance updated and audit-logged.');
      setEditRecord(null);
      setEditReason('');
      loadRosterAndExisting();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const alreadyMarked = existingRecords.length > 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Daily & Period-Wise Attendance"
        subtitle="Switch between Daily Homeroom Attendance, Subject/Period Attendance, or instant Mobile QR ID Card scanning"
        actions={
          <Button size="sm" onClick={() => setQrOpen(true)}>
            <QrCode className="w-4 h-4" /> Scan QR Attendance
          </Button>
        }
      />

      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <Field label="Class">
            <select className={inputCls} value={selectedClass} onChange={(e) => setSelectedClass(e.target.value)}>
              {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Section">
            <select className={inputCls} value={selectedSection} onChange={(e) => setSelectedSection(e.target.value)}>
              {sections.filter((s) => (s.classId?._id || s.classId) === selectedClass).map((s) => (
                <option key={s._id} value={s._id}>Section {s.name} ({s.stream})</option>
              ))}
            </select>
          </Field>
          <Field label="Subject / Period">
            <select className={inputCls} value={selectedSubject} onChange={(e) => setSelectedSubject(e.target.value)}>
              <option value="">Daily (Homeroom)</option>
              {subjects.map((sub) => (
                <option key={sub._id} value={sub._id}>{sub.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Date">
            <input type="date" className={inputCls} value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} />
          </Field>
          {!alreadyMarked && !isHoliday && students.length > 0 && (
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => bulkSet('Present')}><CheckCheck className="w-3.5 h-3.5 text-emerald-600" /> All P</Button>
              <Button size="sm" variant="outline" onClick={() => bulkSet('Absent')}><XCircle className="w-3.5 h-3.5 text-red-600" /> All A</Button>
            </div>
          )}
        </div>
      </Card>

      {isHoliday && (
        <Card className="p-6 bg-amber-50 border-amber-200 text-amber-900 text-sm font-medium">
          {selectedDate} is marked as a School Holiday in the Academic Calendar. Attendance marking is disabled and excluded from analytics.
        </Card>
      )}

      {!isHoliday && alreadyMarked && (
        <Card className="overflow-hidden">
          <div className="px-5 py-3.5 bg-emerald-50 border-b border-emerald-200 flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-bold text-emerald-900 flex items-center gap-2">
              <CalendarCheck className="w-4 h-4" /> Attendance Submitted for {selectedDate} ({selectedSubject ? (subjects.find((x) => x._id === selectedSubject)?.name || 'Subject') : 'Daily Homeroom'})
            </span>
            <span className="text-xs text-emerald-800 flex items-center gap-3">
              <span>
                Present: <strong>{existingRecords.filter((r) => r.status === 'Present').length}</strong> •{' '}
                Absent: <strong>{existingRecords.filter((r) => r.status === 'Absent').length}</strong> •{' '}
                Leave: <strong>{existingRecords.filter((r) => r.status === 'Leave').length}</strong>
              </span>
              <Button size="sm" variant="outline" onClick={() => setQrOpen(true)}>
                <QrCode className="w-3.5 h-3.5" /> Scan More
              </Button>
            </span>
          </div>
          <div className="ss-table-wrap">
            <table className="ss-table">
              <thead>
                <tr><th>Student ID</th><th>Student Name</th><th>Status</th><th>Edits</th><th>Correct Entry</th></tr>
              </thead>
              <tbody>
                {existingRecords.map((r) => (
                  <tr key={r._id}>
                    <td className="font-mono text-xs">{r.studentId?.studentId}</td>
                    <td className="font-semibold">{r.studentId?.fullName}</td>
                    <td><StatusBadge status={r.status} /></td>
                    <td className="text-xs text-slate-500">{r.editHistory?.length ? `${r.editHistory.length} edit(s)` : '-'}</td>
                    <td>
                      <Button size="sm" variant="outline" onClick={() => { setEditRecord(r); setEditStatus(r.status); setEditReason(''); }}>
                        <Edit3 className="w-3.5 h-3.5" /> Edit
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {!isHoliday && !alreadyMarked && (
        <Card className="overflow-hidden">
          {loading ? (
            <p className="p-8 text-center text-sm text-slate-500">Loading students...</p>
          ) : students.length === 0 ? (
            <EmptyState title="No active students found in this section" />
          ) : (
            <>
              <div className="ss-table-wrap">
                <table className="ss-table">
                  <thead>
                    <tr><th>Roll</th><th>Student ID</th><th>Student Name</th><th>Mark Status</th></tr>
                  </thead>
                  <tbody>
                    {students.map((s) => (
                      <tr key={s._id}>
                        <td className="font-semibold text-xs">{s.rollNumber || '-'}</td>
                        <td className="font-mono text-xs text-navy-900">{s.studentId}</td>
                        <td className="font-semibold">{s.fullName}</td>
                        <td>
                          <div className="flex gap-1.5" role="group" aria-label={`Attendance for ${s.fullName}`}>
                            {(['Present', 'Absent', 'Leave'] as const).map((st) => {
                              const active = (marks[s._id] || 'Present') === st;
                              const activeCls =
                                st === 'Present'
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : st === 'Absent'
                                  ? 'bg-red-600 text-white border-red-600'
                                  : 'bg-amber-500 text-white border-amber-500';
                              return (
                                <button
                                  key={st}
                                  type="button"
                                  onClick={() => setMarks((p) => ({ ...p, [s._id]: st }))}
                                  className={`px-3 py-1 rounded-md text-xs font-bold border transition cursor-pointer ${
                                    active ? activeCls : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                                  }`}
                                >
                                  {st}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="px-5 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-slate-700">
                  Summary: <strong className="text-emerald-700">P: {Object.values(marks).filter((v) => v === 'Present').length}</strong> •{' '}
                  <strong className="text-red-700">A: {Object.values(marks).filter((v) => v === 'Absent').length}</strong> •{' '}
                  <strong className="text-amber-700">L: {Object.values(marks).filter((v) => v === 'Leave').length}</strong>
                </p>
                <Button variant="success" disabled={submitting} onClick={handleSubmit}>
                  {submitting ? 'Submitting...' : 'Submit Daily Attendance'}
                </Button>
              </div>
            </>
          )}
        </Card>
      )}

      <Modal open={Boolean(editRecord)} onClose={() => setEditRecord(null)} title="Edit Attendance (Audit Logged)" maxWidthClass="max-w-md">
        {editRecord && (
          <form onSubmit={handleEditSave} className="space-y-4">
            <p className="text-xs text-slate-600">
              Modifying attendance for <strong>{editRecord.studentId?.fullName}</strong> on <strong>{editRecord.date}</strong>.
            </p>
            <Field label="New Status" required>
              <select className={inputCls} value={editStatus} onChange={(e) => setEditStatus(e.target.value as any)}>
                <option value="Present">Present</option>
                <option value="Absent">Absent</option>
                <option value="Leave">Leave</option>
              </select>
            </Field>
            <Field label="Mandatory Reason for Change" required hint="Minimum 5 characters — permanently recorded in Audit Log">
              <textarea rows={3} minLength={5} required className={inputCls} value={editReason} onChange={(e) => setEditReason(e.target.value)} placeholder="e.g., Medical leave application approved by Headmaster" />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEditRecord(null)}>Cancel</Button>
              <Button type="submit">Update & Log</Button>
            </div>
          </form>
        )}
      </Modal>

      <QrAttendanceModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        date={selectedDate}
        subjectId={selectedSubject || undefined}
        onMarked={loadRosterAndExisting}
      />
    </div>
  );
};
