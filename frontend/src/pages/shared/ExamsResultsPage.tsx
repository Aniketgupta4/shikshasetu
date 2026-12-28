import React, { useEffect, useState } from 'react';
import { Plus, CheckCircle2, FileDown, Download, Send, LayoutGrid, IdCard, Trash2, History } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { api, getApiError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/ui/Toast';
import { Button, Card, PageHeader, StatusBadge, Modal, Field, Pagination, inputCls, EmptyState } from '../../components/ui';
import { HistoryModal, useClientPagination } from '../../components/ui/DataExtras';
import { formatDate, downloadProtectedFile } from '../../utils/format';

export const ExamsResultsPage: React.FC<{ initialTab?: 'exams' | 'marks' | 'results' }> = ({ initialTab = 'exams' }) => {
  const { user } = useAuth();
  const toast = useToast();
  const isAdmin = user?.role === 'super_admin';

  const [tab, setTab] = useState<'exams' | 'marks' | 'results'>(initialTab);
  const [exams, setExams] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);

  const [createOpen, setCreateOpen] = useState(false);
  const [examForm, setExamForm] = useState({ name: '', examType: 'Unit Test', sessionId: '', startDate: '', endDate: '', description: '' });

  // Marks Entry state
  const [selExamId, setSelExamId] = useState('');
  const [examSubjects, setExamSubjects] = useState<any[]>([]);
  const [selExamSubjectId, setSelExamSubjectId] = useState('');
  const [selSectionId, setSelSectionId] = useState('');
  const [marksRows, setMarksRows] = useState<any[]>([]);
  const [marksDraft, setMarksDraft] = useState<Record<string, { marksObtained: string; isAbsent: boolean }>>({});
  const [activeExamSubject, setActiveExamSubject] = useState<any>(null);

  // Results state
  const [resultExamId, setResultExamId] = useState('');
  const [resultsData, setResultsData] = useState<any>({ results: [], analytics: null });
  const [historyOpen, setHistoryOpen] = useState(false);
  const examPage = useClientPagination(exams, 8);
  const resPage = useClientPagination(resultsData.results || [], 15);

  const handleDeleteExam = async (ex: any) => {
    if (!confirm(`Delete examination "${ex.name}" and its subjects, seating plan, marks & results permanently?`)) return;
    try {
      await api.delete(`/exams/${ex._id}`);
      toast.success('Examination deleted.');
      loadExams();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  // Seating Plan Modal state
  const [seatExam, setSeatExam] = useState<any | null>(null);
  const [seatPlan, setSeatPlan] = useState<any | null>(null);
  const [seatStrategy, setSeatStrategy] = useState<'alternating' | 'sequential'>('alternating');
  const [seatRooms, setSeatRooms] = useState<Array<{ roomName: string; capacity: string }>>([
    { roomName: 'Room 101', capacity: '30' },
    { roomName: 'Room 102', capacity: '30' },
  ]);
  const [seatSaving, setSeatSaving] = useState(false);

  const openSeatingModal = async (ex: any) => {
    setSeatExam(ex);
    try {
      const { data } = await api.get(`/exams/${ex._id}/seating-plan`);
      setSeatPlan(data.data);
      if (data.data?.rooms?.length) {
        setSeatRooms(data.data.rooms.map((r: any) => ({ roomName: r.roomName, capacity: String(r.capacity) })));
        setSeatStrategy(data.data.strategy || 'alternating');
      }
    } catch {
      setSeatPlan(null);
    }
  };

  const handleGenerateSeating = async () => {
    if (!seatExam) return;
    setSeatSaving(true);
    try {
      const { data } = await api.post(`/exams/${seatExam._id}/seating-plan/generate`, {
        strategy: seatStrategy,
        rooms: seatRooms.filter((r) => r.roomName.trim()).map((r) => ({ roomName: r.roomName.trim(), capacity: Number(r.capacity) || 30 })),
      });
      setSeatPlan(data.data);
      toast.success('Seating plan generated successfully.');
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSeatSaving(false);
    }
  };

  const loadExams = async () => {
    const { data } = await api.get('/exams');
    const list = data.data || [];
    setExams(list);
    if (list[0]) {
      if (!selExamId) setSelExamId(list[0]._id);
      if (!resultExamId) setResultExamId(list.find((e: any) => e.status === 'Published')?._id || list[0]._id);
    }
  };

  useEffect(() => {
    loadExams();
    Promise.all([
      api.get('/academic/sessions'),
      api.get('/academic/classes'),
      api.get('/academic/sections'),
      api.get('/academic/subjects'),
    ]).then(([ses, c, sec, sub]) => {
      setSessions(ses.data.data || []);
      setClasses(c.data.data || []);
      setSections(sec.data.data || []);
      setSubjects(sub.data.data || []);
      const cur = (ses.data.data || []).find((x: any) => x.isCurrent);
      if (cur) setExamForm((p) => ({ ...p, sessionId: cur._id }));
    });
  }, []);

  useEffect(() => {
    if (selExamId && tab === 'marks') {
      api.get(`/exams/${selExamId}/subjects`).then((r) => {
        const list = r.data.data || [];
        setExamSubjects(list);
        if (list[0]) setSelExamSubjectId(list[0]._id);
        else setSelExamSubjectId('');
      });
    }
  }, [selExamId, tab]);

  useEffect(() => {
    if (selExamSubjectId && tab === 'marks') {
      const es = examSubjects.find((x) => x._id === selExamSubjectId);
      const matchingSec = sections.filter((s) => (s.classId?._id || s.classId) === (es?.classId?._id || es?.classId));
      if (matchingSec[0] && !matchingSec.some((m) => m._id === selSectionId)) {
        setSelSectionId(matchingSec[0]._id);
      }
    }
  }, [selExamSubjectId, examSubjects, sections, tab, selSectionId]);

  const loadMarksGrid = async () => {
    if (!selExamSubjectId || !selSectionId) return;
    try {
      const { data } = await api.get('/marks', { params: { examSubjectId: selExamSubjectId, sectionId: selSectionId } });
      setActiveExamSubject(data.data.examSubject);
      const rows = data.data.rows || [];
      setMarksRows(rows);
      const draft: Record<string, { marksObtained: string; isAbsent: boolean }> = {};
      rows.forEach((r: any) => {
        draft[r.student._id] = {
          marksObtained: r.marks ? String(r.marks.marksObtained) : '',
          isAbsent: Boolean(r.marks?.isAbsent),
        };
      });
      setMarksDraft(draft);
    } catch (err) {
      toast.error(getApiError(err));
      setMarksRows([]);
    }
  };

  useEffect(() => {
    if (tab === 'marks' && selExamSubjectId && selSectionId) loadMarksGrid();
  }, [tab, selExamSubjectId, selSectionId]);

  useEffect(() => {
    if (tab === 'results') {
      api.get('/results', { params: { examId: resultExamId || undefined } }).then((r) => setResultsData(r.data.data));
    }
  }, [tab, resultExamId]);

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/exams', {
        ...examForm,
        classIds: classes.map((c) => c._id),
        subjects: classes.slice(0, 2).flatMap((c) =>
          subjects.slice(0, 4).map((s) => ({
            classId: c._id,
            subjectId: s._id,
            maxMarks: s.maxMarks || 100,
            passingMarks: s.passingMarks || 33,
          }))
        ),
      });
      toast.success('Examination created.');
      setCreateOpen(false);
      loadExams();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleSaveMarks = async (submitForVerification: boolean) => {
    if (!activeExamSubject) return;
    const entries = marksRows
      .filter((r) => marksDraft[r.student._id]?.isAbsent || marksDraft[r.student._id]?.marksObtained !== '')
      .map((r) => ({
        studentId: r.student._id,
        marksObtained: marksDraft[r.student._id].isAbsent ? 0 : Number(marksDraft[r.student._id].marksObtained),
        isAbsent: marksDraft[r.student._id].isAbsent,
      }));
    if (!entries.length) {
      toast.error('Enter marks for at least one student.');
      return;
    }
    try {
      await api.post('/marks', {
        examId: selExamId,
        examSubjectId: selExamSubjectId,
        sectionId: selSectionId,
        submitForVerification,
        entries,
      });
      toast.success(submitForVerification ? 'Marks submitted for verification.' : 'Marks saved as draft.');
      loadMarksGrid();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handlePublish = async (examId: string) => {
    try {
      const { data } = await api.post(`/exams/${examId}/publish`);
      toast.success(data.message);
      loadExams();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Examinations, Marks & Results"
        subtitle="Configure examinations, enter subject marks, verify & publish grades with downloadable PDF report cards"
        actions={
          isAdmin && (
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" onClick={() => setHistoryOpen(true)}>
                <History className="w-4 h-4" /> History
              </Button>
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="w-4 h-4" /> Create Exam
              </Button>
            </div>
          )
        }
      />

      <div className="flex gap-2 border-b border-slate-200 pb-2">
        {[
          ['exams', 'Examinations'],
          ['marks', 'Marks Entry'],
          ['results', 'Results & Analytics'],
        ].map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k as any)}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
              tab === k ? 'bg-navy-900 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'exams' && (
        <div className="space-y-4">
        <div className="grid md:grid-cols-2 gap-4">
          {examPage.pageItems.map((ex) => (
            <Card key={ex._id} className="p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-navy-900">{ex.name}</h2>
                  <p className="text-xs text-slate-500">{ex.examType} • Session {ex.sessionId?.name}</p>
                </div>
                <StatusBadge status={ex.status} />
              </div>
              <p className="text-xs text-slate-600">{formatDate(ex.startDate)} – {formatDate(ex.endDate)}</p>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs">
                <span className="text-slate-600">{ex.subjectCount} configured subjects • {ex.publishedResultCount} published results</span>
                <div className="flex flex-wrap gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => downloadProtectedFile(`/exams/${ex._id}/admit-cards/bulk-pdf`, `AdmitCards-${ex.name.replace(/\s+/g, '_')}.pdf`)}>
                    <IdCard className="w-3.5 h-3.5" /> Admit Cards PDF
                  </Button>
                  {isAdmin && (
                    <Button size="sm" variant="outline" onClick={() => openSeatingModal(ex)}>
                      <LayoutGrid className="w-3.5 h-3.5" /> Seating Plan
                    </Button>
                  )}
                  {isAdmin && ex.status !== 'Published' && (
                    <Button size="sm" variant="success" onClick={() => handlePublish(ex._id)}>
                      <CheckCircle2 className="w-3.5 h-3.5" /> Publish
                    </Button>
                  )}
                  <Button size="sm" variant="outline" onClick={() => { setResultExamId(ex._id); setTab('results'); }}>
                    Results
                  </Button>
                  {isAdmin && (
                    <Button size="sm" variant="danger" onClick={() => handleDeleteExam(ex)} title="Delete exam">
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
        <Pagination page={examPage.page} totalPages={examPage.totalPages} total={examPage.total} onPageChange={examPage.setPage} />
        </div>
      )}

      {tab === 'marks' && (
        <div className="space-y-4">
          <Card className="p-4 grid sm:grid-cols-3 gap-3">
            <Field label="Examination">
              <select className={inputCls} value={selExamId} onChange={(e) => setSelExamId(e.target.value)}>
                {exams.map((ex) => <option key={ex._id} value={ex._id}>{ex.name} ({ex.status})</option>)}
              </select>
            </Field>
            <Field label="Class & Subject">
              <select className={inputCls} value={selExamSubjectId} onChange={(e) => setSelExamSubjectId(e.target.value)}>
                {examSubjects.map((es) => (
                  <option key={es._id} value={es._id}>{es.classId?.name} — {es.subjectId?.name} (Max {es.maxMarks})</option>
                ))}
              </select>
            </Field>
            <Field label="Section">
              <select className={inputCls} value={selSectionId} onChange={(e) => setSelSectionId(e.target.value)}>
                {sections.map((s) => <option key={s._id} value={s._id}>{s.classId?.name} - Sec {s.name}</option>)}
              </select>
            </Field>
          </Card>

          <Card className="overflow-hidden">
            {marksRows.length === 0 ? (
              <EmptyState title="Select an exam subject & section to enter marks" />
            ) : (
              <>
                <div className="ss-table-wrap">
                  <table className="ss-table">
                    <thead>
                      <tr><th>Student ID</th><th>Student Name</th><th>Marks (Max {activeExamSubject?.maxMarks})</th><th>Absent</th><th>Status</th></tr>
                    </thead>
                    <tbody>
                      {marksRows.map((r) => (
                        <tr key={r.student._id}>
                          <td className="font-mono text-xs">{r.student.studentId}</td>
                          <td className="font-semibold">{r.student.fullName}</td>
                          <td>
                            <input
                              type="number"
                              min={0}
                              max={activeExamSubject?.maxMarks || 100}
                              disabled={marksDraft[r.student._id]?.isAbsent}
                              value={marksDraft[r.student._id]?.marksObtained ?? ''}
                              onChange={(e) =>
                                setMarksDraft((p) => ({
                                  ...p,
                                  [r.student._id]: { ...p[r.student._id], marksObtained: e.target.value },
                                }))
                              }
                              className={`${inputCls} w-28`}
                            />
                          </td>
                          <td>
                            <input
                              type="checkbox"
                              checked={marksDraft[r.student._id]?.isAbsent || false}
                              onChange={(e) =>
                                setMarksDraft((p) => ({
                                  ...p,
                                  [r.student._id]: { marksObtained: e.target.checked ? '0' : '', isAbsent: e.target.checked },
                                }))
                              }
                            />
                          </td>
                          <td><StatusBadge status={r.marks?.status || 'Pending'} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
                  <Button variant="outline" onClick={() => handleSaveMarks(false)}>Save as Draft</Button>
                  <Button onClick={() => handleSaveMarks(true)}><Send className="w-3.5 h-3.5" /> Submit for Verification</Button>
                </div>
              </>
            )}
          </Card>
        </div>
      )}

      {tab === 'results' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <select className={`${inputCls} max-w-xs`} value={resultExamId} onChange={(e) => setResultExamId(e.target.value)}>
              <option value="">All Exams</option>
              {exams.map((ex) => <option key={ex._id} value={ex._id}>{ex.name}</option>)}
            </select>
            <Button size="sm" variant="outline" onClick={() => downloadProtectedFile(`/reports/results/export?format=excel${resultExamId ? `&examId=${resultExamId}` : ''}`, 'results-report.xlsx')}>
              <Download className="w-4 h-4" /> Export Excel
            </Button>
          </div>

          {resultsData.analytics && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-4 grid grid-cols-2 gap-3">
                <Card className="p-4"><p className="text-xs text-slate-500">Total Results</p><p className="text-2xl font-extrabold text-navy-900">{resultsData.analytics.total}</p></Card>
                <Card className="p-4"><p className="text-xs text-slate-500">Pass Rate</p><p className="text-2xl font-extrabold text-emerald-700">{resultsData.analytics.passRate}%</p></Card>
                <Card className="p-4"><p className="text-xs text-slate-500">Average Score</p><p className="text-2xl font-extrabold text-blue-700">{resultsData.analytics.averagePercentage}%</p></Card>
                <Card className="p-4"><p className="text-xs text-slate-500">Failed</p><p className="text-2xl font-extrabold text-red-700">{resultsData.analytics.failed}</p></Card>
              </div>
              <Card className="lg:col-span-8 p-5">
                <h2 className="text-sm font-bold text-navy-900 mb-3">Subject-wise Average Percentage</h2>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={resultsData.analytics.subjectPerformance || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E9F0" />
                      <XAxis dataKey="subject" tick={{ fontSize: 10, fill: '#475569' }} />
                      <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#475569' }} />
                      <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #D5DCE6', fontSize: 12 }} />
                      <Bar dataKey="averagePercentage" fill="#EA580C" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </div>
          )}

          <Card className="overflow-hidden">
            <div className="ss-table-wrap">
              <table className="ss-table">
                <thead><tr><th>Rank</th><th>Student</th><th>Class</th><th>Marks</th><th>%</th><th>Grade</th><th>Status</th><th>Report Card</th></tr></thead>
                <tbody>
                  {resPage.pageItems.map((r: any) => (
                    <tr key={r._id}>
                      <td className="font-bold text-navy-900">{r.rank ? `#${r.rank}` : '-'}</td>
                      <td><p className="font-semibold">{r.studentId?.fullName}</p><p className="text-[11px] text-slate-500">{r.studentId?.studentId}</p></td>
                      <td>{r.classId?.name} - {r.sectionId?.name}</td>
                      <td>{r.totalMarks}/{r.maxMarks}</td>
                      <td className="font-bold">{r.percentage}%</td>
                      <td className="font-bold text-portal-blue">{r.grade}</td>
                      <td><StatusBadge status={r.overallStatus} /></td>
                      <td>
                        <div className="flex gap-1.5">
                          <Button size="sm" variant="outline" onClick={() => downloadProtectedFile(`/exams/${resultExamId || r.examId?._id || r.examId}/admit-card/${r.studentId?._id}/pdf`, `AdmitCard-${r.studentId?.studentId}.pdf`)}>
                            <IdCard className="w-3.5 h-3.5" /> Admit
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => downloadProtectedFile(`/results/${r._id}/pdf`, `ReportCard-${r.studentId?.studentId}.pdf`)}>
                            <FileDown className="w-3.5 h-3.5" /> PDF
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={resPage.page} totalPages={resPage.totalPages} total={resPage.total} onPageChange={resPage.setPage} />
          </Card>
        </div>
      )}
      <HistoryModal open={historyOpen} onClose={() => setHistoryOpen(false)} entityType="Exam" title="Examinations History" />

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create New Examination" maxWidthClass="max-w-lg">
        <form onSubmit={handleCreateExam} className="space-y-4">
          <Field label="Exam Name" required><input className={inputCls} required placeholder="e.g., Unit Test II 2026" value={examForm.name} onChange={(e) => setExamForm({ ...examForm, name: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Type">
              <select className={inputCls} value={examForm.examType} onChange={(e) => setExamForm({ ...examForm, examType: e.target.value })}>
                {['Unit Test', 'Half-Yearly', 'Pre-Board', 'Annual', 'Practical', 'Other'].map((t) => <option key={t}>{t}</option>)}
              </select>
            </Field>
            <Field label="Session" required>
              <select className={inputCls} required value={examForm.sessionId} onChange={(e) => setExamForm({ ...examForm, sessionId: e.target.value })}>
                {sessions.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
            </Field>
            <Field label="Start Date" required><input type="date" className={inputCls} required value={examForm.startDate} onChange={(e) => setExamForm({ ...examForm, startDate: e.target.value })} /></Field>
            <Field label="End Date" required><input type="date" className={inputCls} required value={examForm.endDate} onChange={(e) => setExamForm({ ...examForm, endDate: e.target.value })} /></Field>
          </div>
          <Field label="Description"><textarea rows={2} className={inputCls} value={examForm.description} onChange={(e) => setExamForm({ ...examForm, description: e.target.value })} /></Field>
          <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button><Button type="submit">Create Exam</Button></div>
        </form>
      </Modal>

      {/* Seating Plan Generator & Printable PDF Modal */}
      <Modal open={Boolean(seatExam)} onClose={() => setSeatExam(null)} title={`Exam Seating Plan — ${seatExam?.name || ''}`} maxWidthClass="max-w-3xl">
        <div className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Seating Strategy">
              <select className={inputCls} value={seatStrategy} onChange={(e) => setSeatStrategy(e.target.value as any)}>
                <option value="alternating">Alternating Classes (Anti-Copying)</option>
                <option value="sequential">Sequential Roll Number Order</option>
              </select>
            </Field>
            <div className="flex items-end justify-end gap-2">
              <Button size="sm" variant="outline" onClick={() => setSeatRooms((p) => [...p, { roomName: `Room ${101 + p.length}`, capacity: '30' }])}>
                + Add Room
              </Button>
              <Button size="sm" disabled={seatSaving} onClick={handleGenerateSeating}>
                {seatSaving ? 'Generating...' : 'Generate Plan'}
              </Button>
            </div>
          </div>

          <div className="space-y-2 max-h-40 overflow-auto">
            {seatRooms.map((rm, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <input className={`${inputCls} col-span-6`} value={rm.roomName} onChange={(e) => { const a = [...seatRooms]; a[idx].roomName = e.target.value; setSeatRooms(a); }} placeholder="Room Name" />
                <input type="number" min={1} className={`${inputCls} col-span-4`} value={rm.capacity} onChange={(e) => { const a = [...seatRooms]; a[idx].capacity = e.target.value; setSeatRooms(a); }} placeholder="Capacity" />
                <Button size="sm" variant="danger" className="col-span-2" onClick={() => setSeatRooms((p) => p.filter((_, i) => i !== idx))}>Remove</Button>
              </div>
            ))}
          </div>

          {seatPlan && (
            <div className="border-t border-slate-200 pt-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-navy-900">
                  Assigned: {seatPlan.totalStudents - (seatPlan.unassignedCount || 0)} / {seatPlan.totalStudents} students
                  {seatPlan.unassignedCount > 0 && <span className="text-red-600 ml-2">({seatPlan.unassignedCount} unassigned — add more rooms!)</span>}
                </span>
                <Button size="sm" variant="outline" onClick={() => downloadProtectedFile(`/exams/${seatExam._id}/seating-plan/pdf`, `SeatingPlan-${seatExam.name.replace(/\s+/g, '_')}.pdf`)}>
                  <FileDown className="w-3.5 h-3.5" /> Download Seating Plan PDF
                </Button>
              </div>
              <div className="grid sm:grid-cols-2 gap-3 max-h-60 overflow-auto">
                {(seatPlan.rooms || []).map((rm: any) => (
                  <div key={rm.roomName} className="rounded-lg border border-slate-200 p-3 bg-slate-50 text-xs">
                    <p className="font-bold text-navy-900 mb-1.5">{rm.roomName} ({rm.seats.length}/{rm.capacity})</p>
                    <div className="space-y-0.5 max-h-32 overflow-auto text-[11px] text-slate-700">
                      {rm.seats.slice(0, 12).map((st: any) => (
                        <p key={st.seatNumber}><strong>#{st.seatNumber}</strong> — {st.studentName} ({st.className}-{st.sectionName})</p>
                      ))}
                      {rm.seats.length > 12 && <p className="text-slate-500 italic">+{rm.seats.length - 12} more seats in PDF...</p>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};
