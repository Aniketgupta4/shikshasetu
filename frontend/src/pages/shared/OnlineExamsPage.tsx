import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  Plus,
  Clock,
  CheckCircle2,
  FileDown,
  Trash2,
  Flag,
  Send,
  ClipboardList,
  Award,
  AlertCircle,
  Sparkles,
  History,
} from 'lucide-react';
import { api, getApiError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { useToast } from '../../components/ui/Toast';
import { Button, Card, PageHeader, StatusBadge, Modal, Field, Pagination, inputCls, EmptyState } from '../../components/ui';
import { HistoryModal, useClientPagination } from '../../components/ui/DataExtras';
import { formatDateTime, downloadProtectedFile } from '../../utils/format';

export const OnlineExamsPage: React.FC = () => {
  const { user } = useAuth();
  const { tr, lang } = useLanguage();
  const toast = useToast();
  const isStaff = user?.role === 'super_admin' || user?.role === 'teacher';
  const isStudent = user?.role === 'student';

  const [tests, setTests] = useState<any[]>([]);
  const [myResults, setMyResults] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Create Test Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const testPage = useClientPagination(tests, 8);

  const handleDeleteTest = async (t: any) => {
    if (!confirm(`Delete online test "${t.title}" and all student attempts permanently?`)) return;
    try {
      await api.delete(`/online-tests/${t._id}`);
      toast.success('Online test deleted.');
      loadData();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };
  const [qbChapter, setQbChapter] = useState('');
  const [qbDifficulty, setQbDifficulty] = useState('');
  const [qbCount, setQbCount] = useState(10);
  const [qbLoading, setQbLoading] = useState(false);
  const [qbChapters, setQbChapters] = useState<string[]>([]);

  useEffect(() => {
    if (createOpen && isStaff) {
      api.get('/question-bank').then((r) => setQbChapters(r.data.data?.chapters || [])).catch(() => {});
    }
  }, [createOpen, isStaff]);

  const handleGenerateFromBank = async () => {
    setQbLoading(true);
    try {
      const { data } = await api.post('/question-bank/random', {
        classId: form.classId || undefined,
        subjectId: form.subjectId || undefined,
        chapter: qbChapter || undefined,
        difficulty: qbDifficulty || undefined,
        count: Number(qbCount) || 10,
      });
      const picked = (data.data || []).map((q: any) => ({
        type: q.type || 'mcq',
        text: q.text,
        textHi: q.textHi || '',
        options: q.type === 'true_false' ? ['True', 'False'] : (q.options || ['', '', '', '']),
        correctAnswer: q.correctAnswer || '',
        marks: Number(q.marks || 1),
      }));
      if (picked.length === 0) {
        toast.error(lang === 'hi' ? 'चयनित फ़िल्टर के अनुसार प्रश्न बैंक में कोई प्रश्न नहीं मिला।' : 'No matching questions found in Question Bank.');
        return;
      }
      setForm((p: any) => ({
        ...p,
        questions: p.questions.length === 1 && !p.questions[0].text.trim() ? picked : [...p.questions, ...picked],
      }));
      toast.success(lang === 'hi' ? `प्रश्न बैंक से ${picked.length} रैंडम प्रश्न जोड़े गए।` : `Added ${picked.length} random questions from Question Bank.`);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setQbLoading(false);
    }
  };
  const [form, setForm] = useState<any>({
    title: '',
    titleHi: '',
    description: '',
    instructions: 'Read all questions carefully. Test auto-submits when time ends.',
    sessionId: '',
    classId: '',
    sectionId: '',
    subjectId: '',
    startTime: new Date().toISOString().slice(0, 16),
    endTime: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 16),
    durationMinutes: 25,
    passingMarks: 5,
    negativeMarking: 0,
    publishMode: 'manual',
    status: 'published',
    isFeaturedOnHomepage: true,
    questions: [
      { type: 'mcq', text: '', options: ['', '', '', ''], correctAnswer: '', marks: 5 },
    ],
  });

  // Attempts / Evaluation Modal (Staff)
  const [attemptsModal, setAttemptsModal] = useState<{ test: any; attempts: any[] } | null>(null);
  const [evalTarget, setEvalTarget] = useState<any | null>(null);
  const [evalMarks, setEvalMarks] = useState<Record<string, { marksAwarded: string; remark: string }>>({});

  // Student Live Test Runner
  const [activeSession, setActiveSession] = useState<{ test: any; attempt: any } | null>(null);
  const [answers, setAnswers] = useState<Record<string, { answer: string; markedForReview: boolean }>>({});
  const [qIdx, setQIdx] = useState(0);
  const [remainingSec, setRemainingSec] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const autoSubmittedRef = useRef(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.get('/online-tests');
      setTests(r.data.data || []);
      if (user?.role === 'student' || user?.role === 'parent') {
        const mr = await api.get('/online-tests/my-results');
        setMyResults(mr.data.data || []);
      }
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
  }, [user?.role, toast]);

  useEffect(() => {
    loadData();
    if (isStaff) {
      if (user?.role === 'teacher') {
        api.get('/teachers/me/classes').then((r) => {
          const assigns = r.data.data?.assignments || [];
          const uniqueClasses = Array.from(new Map(assigns.filter((a: any) => a.classId?._id).map((a: any) => [a.classId._id, a.classId])).values());
          const uniqueSections = Array.from(new Map(assigns.filter((a: any) => a.sectionId?._id).map((a: any) => [a.sectionId._id, { ...a.sectionId, classId: a.classId }])).values());
          const uniqueSubjects = Array.from(new Map(assigns.filter((a: any) => a.subjectId?._id).map((a: any) => [a.subjectId._id, a.subjectId])).values());
          const uniqueSessions = Array.from(new Map(assigns.filter((a: any) => a.sessionId?._id).map((a: any) => [a.sessionId._id, a.sessionId])).values());
          setClasses(uniqueClasses as any[]);
          setSections(uniqueSections as any[]);
          setSubjects(uniqueSubjects as any[]);
          if (uniqueSessions.length) {
            setSessions(uniqueSessions as any[]);
            setForm((p: any) => ({ ...p, sessionId: p.sessionId || (uniqueSessions[0] as any)._id }));
          } else {
            api.get('/academic/sessions').then((s) => {
              setSessions(s.data.data || []);
              const cur = (s.data.data || []).find((x: any) => x.isCurrent);
              if (cur) setForm((p: any) => ({ ...p, sessionId: p.sessionId || cur._id }));
            });
          }
        });
      } else {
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
          if (cur) setForm((p: any) => ({ ...p, sessionId: cur._id }));
        });
      }
    }
  }, [loadData, isStaff, user?.role]);

  // Countdown timer & auto-submit when live test active
  useEffect(() => {
    if (!activeSession) return;
    autoSubmittedRef.current = false;
    const tick = () => {
      const left = Math.max(0, Math.floor((new Date(activeSession.attempt.expiresAt).getTime() - Date.now()) / 1000));
      setRemainingSec(left);
      if (left <= 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        handleSubmitAttempt(true);
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [activeSession]);

  // Auto-save answers every 20s during attempt
  useEffect(() => {
    if (!activeSession) return;
    const saver = setInterval(() => {
      const payload = activeSession.test.questions.map((q: any) => ({
        questionId: q._id,
        answer: answers[q._id]?.answer || '',
        markedForReview: Boolean(answers[q._id]?.markedForReview),
      }));
      api.put(`/online-tests/attempts/${activeSession.attempt._id}/save`, { answers: payload }).catch(() => {});
    }, 20000);
    return () => clearInterval(saver);
  }, [activeSession, answers]);

  const handleStartTest = async (testId: string) => {
    try {
      const { data } = await api.post(`/online-tests/${testId}/start`);
      const { test, attempt } = data.data;
      const initAns: Record<string, { answer: string; markedForReview: boolean }> = {};
      (attempt.answers || []).forEach((a: any) => {
        initAns[a.questionId] = { answer: a.answer || '', markedForReview: Boolean(a.markedForReview) };
      });
      setAnswers(initAns);
      setQIdx(0);
      setActiveSession({ test, attempt });
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleSubmitAttempt = async (isAuto = false) => {
    if (!activeSession || submitting) return;
    setSubmitting(true);
    try {
      const payload = activeSession.test.questions.map((q: any) => ({
        questionId: q._id,
        answer: answers[q._id]?.answer || '',
        markedForReview: Boolean(answers[q._id]?.markedForReview),
      }));
      const { data } = await api.post(`/online-tests/attempts/${activeSession.attempt._id}/submit`, { answers: payload });
      toast.success(isAuto ? 'Time expired! Test auto-submitted.' : data.message);
      setActiveSession(null);
      loadData();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateTest = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const cleanQuestions = form.questions.filter((q: any) => q.text.trim());
      if (!cleanQuestions.length) { toast.error('Add at least one question.'); return; }
      const totalMarks = cleanQuestions.reduce((s: number, q: any) => s + Number(q.marks || 0), 0);
      await api.post('/online-tests', {
        ...form,
        sectionId: form.sectionId || null,
        isFeaturedOnHomepage: user?.role === 'super_admin' ? form.isFeaturedOnHomepage : false,
        totalMarks,
        passingMarks: Number(form.passingMarks) || Math.ceil(totalMarks * 0.33),
        questions: cleanQuestions.map((q: any) => ({
          ...q,
          marks: Number(q.marks) || 1,
          options: q.type === 'true_false' ? ['True', 'False'] : q.options,
        })),
      });
      toast.success('Online examination created & scheduled!');
      setCreateOpen(false);
      loadData();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const openAttempts = async (testId: string) => {
    try {
      const { data } = await api.get(`/online-tests/${testId}/attempts`);
      setAttemptsModal(data.data);
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleEvaluateSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evalTarget || !attemptsModal) return;
    try {
      await api.patch(`/online-tests/attempts/${evalTarget._id}/evaluate`, { questionMarks: evalMarks });
      toast.success('Evaluation saved!');
      setEvalTarget(null);
      openAttempts(attemptsModal.test._id);
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handlePublishResults = async (testId: string) => {
    try {
      await api.post(`/online-tests/${testId}/publish-results`);
      toast.success('Results published! Homepage announcement is now live.');
      loadData();
      if (attemptsModal) openAttempts(testId);
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleToggleFeatured = async (test: any) => {
    try {
      await api.put(`/online-tests/${test._id}`, { isFeaturedOnHomepage: !test.isFeaturedOnHomepage });
      toast.success(!test.isFeaturedOnHomepage ? 'Featured on public homepage.' : 'Removed from homepage announcements.');
      loadData();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleArchiveTest = async (testId: string) => {
    try {
      await api.put(`/online-tests/${testId}`, { status: 'archived' });
      toast.success('Examination archived.');
      loadData();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  // ==========================================================
  // FULL-SCREEN STUDENT TIMED EXAMINATION RUNNER
  // ==========================================================
  if (activeSession) {
    const qs = activeSession.test.questions || [];
    const currentQ = qs[qIdx];
    const mins = Math.floor(remainingSec / 60);
    const secs = remainingSec % 60;
    const answeredCount = qs.filter((q: any) => (answers[q._id]?.answer || '').trim().length > 0).length;
    const markedCount = qs.filter((q: any) => answers[q._id]?.markedForReview).length;

    return (
      <div className="space-y-4">
        <div className="bg-white rounded-2xl border border-orange-200 p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs sticky top-16 z-20">
          <div>
            <h1 className="text-lg font-extrabold text-navy-900">{lang === 'hi' && activeSession.test.titleHi ? activeSession.test.titleHi : activeSession.test.title}</h1>
            <p className="text-xs text-slate-600">
              {tr('exam.answered')}: <strong className="text-emerald-700">{answeredCount}</strong> •{' '}
              {tr('exam.unanswered')}: <strong className="text-slate-700">{qs.length - answeredCount}</strong> •{' '}
              {tr('exam.markedReview')}: <strong className="text-amber-600">{markedCount}</strong>
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className={`px-4 py-2 rounded-full font-mono text-sm font-extrabold flex items-center gap-2 ${remainingSec < 120 ? 'bg-red-100 text-red-700 animate-pulse' : 'bg-orange-100 text-orange-800'}`}>
              <Clock className="w-4 h-4" />
              {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
            </div>
            <Button variant="success" size="sm" disabled={submitting} onClick={() => handleSubmitAttempt(false)}>
              <Send className="w-3.5 h-3.5" /> {tr('exam.submitTest')}
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-9 p-6 space-y-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <span className="text-xs font-extrabold uppercase tracking-wider text-orange-600">Question {qIdx + 1} of {qs.length}</span>
              <span className="px-2.5 py-0.5 rounded-full bg-orange-50 text-orange-700 text-xs font-bold">{currentQ.marks} Marks • {currentQ.type.replace('_', ' ')}</span>
            </div>

            <p className="text-base sm:text-lg font-bold text-navy-900 leading-relaxed">
              {lang === 'hi' && currentQ.textHi ? currentQ.textHi : currentQ.text}
            </p>

            {(currentQ.type === 'mcq' || currentQ.type === 'true_false') && (
              <div className="space-y-2.5">
                {(currentQ.type === 'true_false' ? ['True', 'False'] : currentQ.options || []).map((opt: string, i: number) => {
                  const selected = answers[currentQ._id]?.answer === opt;
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setAnswers((p) => ({ ...p, [currentQ._id]: { ...p[currentQ._id], answer: opt } }))}
                      className={`w-full text-left px-4 py-3.5 rounded-xl border text-sm font-medium transition cursor-pointer ${
                        selected ? 'bg-orange-50 border-orange-500 text-orange-900 font-bold ring-2 ring-orange-200' : 'bg-white border-slate-200 hover:border-orange-300'
                      }`}
                    >
                      <span className="font-bold mr-2">{String.fromCharCode(65 + i)}.</span> {opt}
                    </button>
                  );
                })}
              </div>
            )}

            {(currentQ.type === 'short_answer' || currentQ.type === 'descriptive') && (
              <textarea
                rows={currentQ.type === 'descriptive' ? 6 : 3}
                className={inputCls}
                placeholder="Type your answer here..."
                value={answers[currentQ._id]?.answer || ''}
                onChange={(e) => setAnswers((p) => ({ ...p, [currentQ._id]: { ...p[currentQ._id], answer: e.target.value } }))}
              />
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={qIdx === 0} onClick={() => setQIdx((i) => i - 1)}>
                  {tr('exam.previous')}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setAnswers((p) => ({ ...p, [currentQ._id]: { ...p[currentQ._id], markedForReview: !p[currentQ._id]?.markedForReview } }))}
                >
                  <Flag className="w-3.5 h-3.5" /> {tr('exam.markReview')}
                </Button>
              </div>
              {qIdx < qs.length - 1 ? (
                <Button size="sm" onClick={() => setQIdx((i) => i + 1)}>{tr('exam.next')} →</Button>
              ) : (
                <Button variant="success" size="sm" disabled={submitting} onClick={() => handleSubmitAttempt(false)}>
                  {tr('exam.submitTest')}
                </Button>
              )}
            </div>
          </Card>

          <Card className="lg:col-span-3 p-4 space-y-3 h-fit">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-navy-900">Question Palette</h2>
            <div className="grid grid-cols-5 gap-2">
              {qs.map((q: any, i: number) => {
                const isAns = (answers[q._id]?.answer || '').trim().length > 0;
                const isRev = Boolean(answers[q._id]?.markedForReview);
                const cls = i === qIdx
                  ? 'bg-orange-600 text-white border-orange-600'
                  : isRev
                  ? 'bg-amber-100 text-amber-900 border-amber-400'
                  : isAns
                  ? 'bg-emerald-100 text-emerald-900 border-emerald-400'
                  : 'bg-slate-50 text-slate-600 border-slate-200';
                return (
                  <button
                    key={q._id}
                    type="button"
                    onClick={() => setQIdx(i)}
                    className={`h-9 rounded-lg border text-xs font-bold cursor-pointer ${cls}`}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr('exam.title')}
        subtitle={tr('exam.subtitle')}
        actions={
          isStaff && (
            <div className="flex items-center gap-2">
              {user?.role === 'super_admin' && (
                <Button size="sm" variant="outline" onClick={() => setHistoryOpen(true)}>
                  <History className="w-4 h-4" /> History
                </Button>
              )}
              <Button size="sm" onClick={() => setCreateOpen(true)}><Plus className="w-4 h-4" /> {tr('exam.createTest')}</Button>
            </div>
          )
        }
      />

      {loading ? (
        <p className="text-sm text-slate-500">{tr('loading')}</p>
      ) : tests.length === 0 ? (
        <Card><EmptyState title="No online examinations available" description={isStaff ? 'Create and schedule your first online test.' : 'Check back when your school schedules an online assessment.'} /></Card>
      ) : (
        <div className="space-y-4">
        <div className="grid md:grid-cols-2 gap-5">
          {testPage.pageItems.map((t) => (
            <Card key={t._id} className="p-5 space-y-3 border-t-4 border-t-orange-500">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-extrabold text-navy-900 text-base">{lang === 'hi' && t.titleHi ? t.titleHi : t.title}</h2>
                  <p className="text-xs font-semibold text-orange-600 mt-0.5">{t.classId?.name} {t.sectionId ? `- Sec ${t.sectionId.name}` : '(All Sections)'} • {t.subjectId?.name || (t.isSpecialTest ? 'Special Test' : 'General')}</p>
                </div>
                <StatusBadge status={t.windowState || t.status} />
              </div>
              <p className="text-xs text-slate-600">{t.description}</p>
              <div className="grid grid-cols-3 gap-2 text-[11px] bg-orange-50/60 rounded-xl p-3 border border-orange-100">
                <div><strong className="block text-navy-900">Duration</strong>{t.durationMinutes} min</div>
                <div><strong className="block text-navy-900">Marks</strong>{t.totalMarks} (Pass {t.passingMarks})</div>
                <div><strong className="block text-navy-900">Questions</strong>{t.questionCount}</div>
              </div>
              <p className="text-[11px] text-slate-500">
                {formatDateTime(t.startTime)} → {formatDateTime(t.endTime)}
              </p>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                {isStaff && (
                  <>
                    <span className="text-xs font-semibold text-slate-600">{t.attemptCount} attempt(s) • {t.resultsPublished ? 'Results Published' : 'Unpublished'}</span>
                    <div className="flex flex-wrap gap-1.5">
                      <Button size="sm" variant="outline" onClick={() => handleToggleFeatured(t)}>
                        {t.isFeaturedOnHomepage ? 'Unfeature' : 'Feature'}
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => openAttempts(t._id)}><ClipboardList className="w-3.5 h-3.5" /> Attempts</Button>
                      {!t.resultsPublished && (
                        <Button size="sm" variant="success" onClick={() => handlePublishResults(t._id)}><CheckCircle2 className="w-3.5 h-3.5" /> Publish</Button>
                      )}
                      <Button size="sm" variant="danger" onClick={() => handleDeleteTest(t)} title="Delete online test">
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                      {t.status !== 'archived' && (
                        <Button size="sm" variant="ghost" onClick={() => handleArchiveTest(t._id)}>Archive</Button>
                      )}
                    </div>
                  </>
                )}
                {isStudent && (
                  <>
                    {t.myAttempt && t.myAttempt.status !== 'in_progress' ? (
                      <div className="flex items-center gap-2 text-xs font-bold text-emerald-700">
                        <CheckCircle2 className="w-4 h-4" />
                        {t.myAttempt.status === 'published'
                          ? `Score: ${t.myAttempt.totalScore}/${t.myAttempt.totalMarks} (${t.myAttempt.percentage}%)`
                          : 'Submitted — Awaiting Publication'}
                      </div>
                    ) : t.windowState === 'Available' ? (
                      <Button size="sm" onClick={() => handleStartTest(t._id)}>
                        {t.myAttempt?.status === 'in_progress' ? tr('exam.resumeTest') : tr('exam.startTest')} →
                      </Button>
                    ) : (
                      <span className="text-xs font-semibold text-slate-500 flex items-center gap-1"><AlertCircle className="w-3.5 h-3.5" /> {t.windowState}</span>
                    )}
                  </>
                )}
              </div>
            </Card>
          ))}
        </div>
        <Pagination page={testPage.page} totalPages={testPage.totalPages} total={testPage.total} onPageChange={testPage.setPage} />
        </div>
      )}
      <HistoryModal open={historyOpen} onClose={() => setHistoryOpen(false)} entityType="OnlineTest" title="Online Examinations History" />

      {/* Student / Parent Published Results */}
      {(isStudent || user?.role === 'parent') && myResults.length > 0 && (
        <div className="space-y-3 pt-4">
          <h2 className="text-lg font-extrabold text-navy-900 flex items-center gap-2"><Award className="w-5 h-5 text-orange-600" /> Published Online Test Results</h2>
          <Card className="overflow-hidden">
            <div className="ss-table-wrap">
              <table className="ss-table">
                <thead><tr><th>Examination</th><th>Student</th><th>Score</th><th>%</th><th>Grade</th><th>Status</th><th>PDF</th></tr></thead>
                <tbody>
                  {myResults.map((r) => (
                    <tr key={r._id}>
                      <td className="font-bold text-navy-900">{r.testId?.title}<span className="block text-[11px] font-normal text-slate-500">{r.testId?.subjectId?.name || 'Special Test'}</span></td>
                      <td>{r.studentId?.fullName}</td>
                      <td className="font-bold">{r.totalScore}/{r.totalMarks}</td>
                      <td>{r.percentage}%</td>
                      <td className="font-bold text-orange-600">{r.grade}</td>
                      <td><StatusBadge status={r.passed ? 'Pass' : 'Fail'} /></td>
                      <td>
                        <Button size="sm" variant="outline" onClick={() => downloadProtectedFile(`/online-tests/attempts/${r._id}/pdf`, `online-result-${r.studentId?.studentId}.pdf`)}>
                          <FileDown className="w-3.5 h-3.5" /> PDF
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* Create Test Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={user?.role === 'super_admin' ? 'Create Online / Global Examination' : 'Create Class-Wise Online Test'}
        maxWidthClass="max-w-4xl"
      >
        <form onSubmit={handleCreateTest} className="space-y-4">
          {user?.role === 'teacher' && (
            <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-200 text-[11.5px] font-medium text-blue-900">
              Class-Wise Test Only: Global / Special / All-Sections tests can only be created by the Headmaster.
            </div>
          )}
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Title (English)" required><input className={inputCls} required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
            <Field label="Title (Hindi)"><input className={inputCls} value={form.titleHi} onChange={(e) => setForm({ ...form, titleHi: e.target.value })} /></Field>
            <Field label="Class" required>
              <select className={inputCls} required value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value, sectionId: '' })}>
                <option value="">Select Class</option>
                {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label={user?.role === 'super_admin' ? 'Section (optional — blank for Global/All)' : 'Section'} required={user?.role !== 'super_admin'}>
              <select className={inputCls} required={user?.role !== 'super_admin'} value={form.sectionId} onChange={(e) => setForm({ ...form, sectionId: e.target.value })}>
                <option value="">{user?.role === 'super_admin' ? 'All Sections (Global)' : 'Select Section'}</option>
                {sections.filter((s) => (s.classId?._id || s.classId) === form.classId).map((s) => <option key={s._id} value={s._id}>Sec {s.name}</option>)}
              </select>
            </Field>
            <Field label={user?.role === 'super_admin' ? 'Subject (Optional — blank for Special Test)' : 'Subject'} required={user?.role !== 'super_admin'}>
              <select className={inputCls} required={user?.role !== 'super_admin'} value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })}>
                <option value="">{user?.role === 'super_admin' ? 'No Subject / Special Test (General)' : 'Select Subject'}</option>
                {subjects.map((sub) => <option key={sub._id} value={sub._id}>{sub.name}</option>)}
              </select>
            </Field>
            <Field label="Session" required>
              <select className={inputCls} required value={form.sessionId} onChange={(e) => setForm({ ...form, sessionId: e.target.value })}>
                {sessions.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
            </Field>
            <Field label="Start Date & Time" required><input type="datetime-local" className={inputCls} required value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} /></Field>
            <Field label="End Date & Time" required><input type="datetime-local" className={inputCls} required value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} /></Field>
            <Field label="Duration (minutes)" required><input type="number" min={1} className={inputCls} required value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })} /></Field>
            <Field label="Passing Marks"><input type="number" min={0} className={inputCls} value={form.passingMarks} onChange={(e) => setForm({ ...form, passingMarks: Number(e.target.value) })} /></Field>
          </div>

          <div className="flex flex-wrap gap-4 text-xs">
            {user?.role === 'super_admin' && (
              <label className="flex items-center gap-2"><input type="checkbox" checked={form.isFeaturedOnHomepage} onChange={(e) => setForm({ ...form, isFeaturedOnHomepage: e.target.checked })} /> Feature on Public Homepage (Global)</label>
            )}
            <select className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs" value={form.publishMode} onChange={(e) => setForm({ ...form, publishMode: e.target.value })}>
              <option value="manual">Manual Result Publication</option>
              <option value="immediate">Immediate (Objective Only)</option>
            </select>
          </div>

          <div className="space-y-3 pt-2 border-t border-slate-200">
            <div className="rounded-xl bg-blue-50/70 border border-blue-200 p-3 flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-navy-900 flex items-center gap-1 mr-1">
                <Sparkles className="w-3.5 h-3.5 text-orange-600" /> Auto-Pick from Question Bank:
              </span>
              <select className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs" value={qbChapter} onChange={(e) => setQbChapter(e.target.value)}>
                <option value="">All Chapters</option>
                {qbChapters.map((ch) => <option key={ch} value={ch}>{ch}</option>)}
              </select>
              <select className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs" value={qbDifficulty} onChange={(e) => setQbDifficulty(e.target.value)}>
                <option value="">Any Level</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
              <input type="number" min={1} max={100} className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs" value={qbCount} onChange={(e) => setQbCount(Number(e.target.value))} title="Number of random questions" />
              <Button type="button" size="sm" variant="outline" disabled={qbLoading} onClick={handleGenerateFromBank}>
                {qbLoading ? 'Picking...' : 'Add Random Qs'}
              </Button>
            </div>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-navy-900">Questions ({form.questions.length})</h3>
              <Button size="sm" variant="outline" onClick={() => setForm({ ...form, questions: [...form.questions, { type: 'mcq', text: '', options: ['', '', '', ''], correctAnswer: '', marks: 5 }] })}>
                + Add Question
              </Button>
            </div>
            {form.questions.map((q: any, idx: number) => (
              <div key={idx} className="p-4 rounded-xl bg-orange-50/40 border border-orange-200 space-y-2.5">
                <div className="flex items-center gap-2">
                  <select className={`${inputCls} w-40`} value={q.type} onChange={(e) => { const a = [...form.questions]; a[idx] = { ...q, type: e.target.value }; setForm({ ...form, questions: a }); }}>
                    <option value="mcq">MCQ</option>
                    <option value="true_false">True / False</option>
                    <option value="short_answer">Short Answer</option>
                    <option value="descriptive">Descriptive</option>
                  </select>
                  <input type="number" min={1} className={`${inputCls} w-24`} value={q.marks} onChange={(e) => { const a = [...form.questions]; a[idx] = { ...q, marks: Number(e.target.value) }; setForm({ ...form, questions: a }); }} placeholder="Marks" />
                  <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setForm({ ...form, questions: form.questions.filter((_: any, i: number) => i !== idx) })}><Trash2 className="w-4 h-4 text-red-500" /></Button>
                </div>
                <input className={inputCls} placeholder={`Question ${idx + 1} text`} value={q.text} onChange={(e) => { const a = [...form.questions]; a[idx] = { ...q, text: e.target.value }; setForm({ ...form, questions: a }); }} />
                {q.type === 'mcq' && (
                  <div className="grid sm:grid-cols-2 gap-2">
                    {[0, 1, 2, 3].map((oi) => (
                      <input key={oi} className={inputCls} placeholder={`Option ${oi + 1}`} value={q.options[oi] || ''} onChange={(e) => { const a = [...form.questions]; const opts = [...(q.options || ['', '', '', ''])]; opts[oi] = e.target.value; a[idx] = { ...q, options: opts }; setForm({ ...form, questions: a }); }} />
                    ))}
                  </div>
                )}
                {(q.type === 'mcq' || q.type === 'true_false') && (
                  <input className={inputCls} placeholder={q.type === 'true_false' ? 'Correct Answer (True or False)' : 'Exact Correct Answer text'} value={q.correctAnswer} onChange={(e) => { const a = [...form.questions]; a[idx] = { ...q, correctAnswer: e.target.value }; setForm({ ...form, questions: a }); }} />
                )}
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit">Create &amp; Schedule Exam</Button>
          </div>
        </form>
      </Modal>

      {/* Staff: Attempts Modal */}
      <Modal open={Boolean(attemptsModal)} onClose={() => setAttemptsModal(null)} title={`Attempts — ${attemptsModal?.test?.title || ''}`} maxWidthClass="max-w-4xl">
        {attemptsModal && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <Button size="sm" variant="success" onClick={() => handlePublishResults(attemptsModal.test._id)}>Publish All Results</Button>
            </div>
            <div className="ss-table-wrap">
              <table className="ss-table">
                <thead><tr><th>Student</th><th>Status</th><th>Obj Score</th><th>Desc Score</th><th>Total</th><th>%</th><th>Action</th></tr></thead>
                <tbody>
                  {attemptsModal.attempts.map((a) => (
                    <tr key={a._id}>
                      <td className="font-semibold">{a.studentId?.fullName}</td>
                      <td><StatusBadge status={a.status} /></td>
                      <td>{a.objectiveScore}</td>
                      <td>{a.descriptiveScore}</td>
                      <td className="font-bold">{a.totalScore}/{a.totalMarks}</td>
                      <td>{a.percentage}%</td>
                      <td>
                        <Button size="sm" variant="outline" onClick={() => {
                          setEvalTarget(a);
                          const m: any = {};
                          (a.answers || []).forEach((ans: any) => { m[ans.questionId] = { marksAwarded: String(ans.marksAwarded ?? 0), remark: ans.evaluatorRemark || '' }; });
                          setEvalMarks(m);
                        }}>Evaluate</Button>
                      </td>
                    </tr>
                  ))}
                  {attemptsModal.attempts.length === 0 && <tr><td colSpan={7} className="text-center py-6 text-slate-500 text-xs">No student attempts yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>

      {/* Manual Evaluation Modal */}
      <Modal open={Boolean(evalTarget)} onClose={() => setEvalTarget(null)} title={`Evaluate — ${evalTarget?.studentId?.fullName || ''}`} maxWidthClass="max-w-2xl">
        {evalTarget && attemptsModal && (
          <form onSubmit={handleEvaluateSave} className="space-y-4">
            {attemptsModal.test.questions
              .filter((q: any) => q.type === 'short_answer' || q.type === 'descriptive')
              .map((q: any) => {
                const ans = (evalTarget.answers || []).find((a: any) => String(a.questionId) === String(q._id));
                return (
                  <div key={q._id} className="p-4 rounded-xl border border-orange-200 bg-orange-50/40 space-y-2 text-sm">
                    <p className="font-bold text-navy-900">{q.text} <span className="text-xs text-orange-600">(Max {q.marks})</span></p>
                    <p className="bg-white p-3 rounded-lg border border-slate-200 text-slate-700">{ans?.answer || <em>No answer provided</em>}</p>
                    <div className="grid sm:grid-cols-2 gap-2">
                      <input type="number" min={0} max={q.marks} className={inputCls} value={evalMarks[q._id]?.marksAwarded ?? '0'} onChange={(e) => setEvalMarks((p) => ({ ...p, [q._id]: { ...p[q._id], marksAwarded: e.target.value } }))} placeholder="Marks awarded" />
                      <input className={inputCls} value={evalMarks[q._id]?.remark || ''} onChange={(e) => setEvalMarks((p) => ({ ...p, [q._id]: { ...p[q._id], remark: e.target.value } }))} placeholder="Remark (optional)" />
                    </div>
                  </div>
                );
              })}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEvalTarget(null)}>Cancel</Button>
              <Button type="submit">Save Evaluation</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
