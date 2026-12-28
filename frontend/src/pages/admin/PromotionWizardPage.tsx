import React, { useEffect, useState, useCallback } from 'react';
import {
  ArrowRight,
  RotateCcw,
  CheckCircle2,
  History,
  GraduationCap,
  AlertTriangle,
  Users,
} from 'lucide-react';
import { api, getApiError } from '../../services/api';
import { useLanguage } from '../../i18n/LanguageContext';
import { useToast } from '../../components/ui/Toast';
import {
  Button,
  Card,
  PageHeader,
  StatusBadge,
  Field,
  EmptyState,
  inputCls,
} from '../../components/ui';
import { formatDate } from '../../utils/format';

type Decision = { action: 'promoted' | 'retained' | 'graduated'; nextClassId?: string | null; nextSectionId?: string | null };

export const PromotionWizardPage: React.FC = () => {
  const { lang } = useLanguage();
  const hi = lang === 'hi';
  const toast = useToast();

  const [tab, setTab] = useState<'wizard' | 'history'>('wizard');
  const [sessions, setSessions] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>([]);
  const [fromSessionId, setFromSessionId] = useState('');
  const [toSessionId, setToSessionId] = useState('');
  const [groups, setGroups] = useState<any[]>([]);
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [remarks, setRemarks] = useState('');
  const [executing, setExecuting] = useState(false);

  const [batches, setBatches] = useState<any[]>([]);

  const loadPreview = useCallback(async (sid?: string) => {
    try {
      const { data } = await api.get('/promotions/preview', { params: { fromSessionId: sid || undefined } });
      const d = data.data;
      setSessions(d.sessions || []);
      setClasses(d.classes || []);
      setSections(d.sections || []);
      setGroups(d.groups || []);
      if (!sid && d.sourceSession?._id) setFromSessionId(d.sourceSession._id);
      if (!toSessionId && d.sessions?.length > 1) {
        const other = d.sessions.find((s: any) => String(s._id) !== String(d.sourceSession?._id));
        if (other) setToSessionId(other._id);
      }

      const initDec: Record<string, Decision> = {};
      (d.groups || []).forEach((g: any) => {
        const defaultSec = (d.sections || []).find((sec: any) => String(sec.classId) === String(g.targetClassId));
        (g.students || []).forEach((stu: any) => {
          initDec[stu._id] = {
            action: g.defaultAction,
            nextClassId: g.targetClassId || null,
            nextSectionId: defaultSec?._id || stu.sectionId?._id || null,
          };
        });
      });
      setDecisions(initDec);
    } catch (err) {
      toast.error(getApiError(err));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast]);

  const loadBatches = useCallback(async () => {
    try {
      const { data } = await api.get('/promotions/batches');
      setBatches(data.data || []);
    } catch (err) {
      toast.error(getApiError(err));
    }
  }, [toast]);

  useEffect(() => {
    loadPreview();
    loadBatches();
  }, [loadPreview, loadBatches]);

  const decisionList = Object.entries(decisions);
  const promoteCnt = decisionList.filter(([, v]) => v.action === 'promoted').length;
  const retainCnt = decisionList.filter(([, v]) => v.action === 'retained').length;
  const graduateCnt = decisionList.filter(([, v]) => v.action === 'graduated').length;

  const setGroupAction = (group: any, action: 'promoted' | 'retained' | 'graduated') => {
    setDecisions((prev) => {
      const next = { ...prev };
      group.students.forEach((stu: any) => {
        next[stu._id] = {
          ...next[stu._id],
          action,
          nextClassId: action === 'promoted' ? group.targetClassId || next[stu._id]?.nextClassId : null,
        };
      });
      return next;
    });
  };

  const execute = async () => {
    if (!fromSessionId || !toSessionId || fromSessionId === toSessionId) {
      toast.error(hi ? 'कृपया अलग-अलग स्रोत और लक्ष्य सत्र चुनें।' : 'Select two different sessions (Source → Target).');
      return;
    }
    if (decisionList.length === 0) {
      toast.error(hi ? 'प्रमोट करने के लिए कोई छात्र नहीं है।' : 'No active students found to promote.');
      return;
    }
    if (
      !confirm(
        hi
          ? `क्या आप ${decisionList.length} छात्रों का बैच प्रमोशन पूरा करना चाहते हैं? (बाद में 1-क्लिक Rollback उपलब्ध रहेगा)`
          : `Execute promotion for ${decisionList.length} student(s)? (Promote: ${promoteCnt}, Retain: ${retainCnt}, Graduate: ${graduateCnt}). You can safely rollback later if needed.`
      )
    )
      return;

    setExecuting(true);
    try {
      const payload = {
        fromSessionId,
        toSessionId,
        remarks,
        decisions: decisionList.map(([studentId, d]) => ({ studentId, ...d })),
      };
      const { data } = await api.post('/promotions/execute', payload);
      toast.success(data.message);
      await Promise.all([loadPreview(fromSessionId), loadBatches()]);
      setTab('history');
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setExecuting(false);
    }
  };

  const handleRollback = async (batch: any) => {
    if (!confirm(hi ? `बैच ${batch.batchCode} को Rollback करें? सभी छात्र वापस पुरानी कक्षा में चले जाएँगे।` : `Rollback batch ${batch.batchCode}? All students will be restored to their previous class, section, and session.`)) return;
    try {
      const { data } = await api.post(`/promotions/batches/${batch._id}/rollback`);
      toast.success(data.message);
      await Promise.all([loadBatches(), loadPreview(fromSessionId)]);
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={hi ? 'वार्षिक छात्र प्रोन्नति विज़ार्ड (Promotion Wizard)' : 'Auto Year-End Student Promotion Wizard'}
        subtitle={
          hi
            ? 'सत्र के अंत में 1-क्लिक में Class 9→10, 10→11, 11→12 और Class 12→Alumni बैच प्रमोट करें — Rollback सुरक्षा के साथ'
            : 'Safely promote Class 9→10, 10→11, 11→12 & graduate Class 12→Alumni with preview & 1-click rollback protection'
        }
      />

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        <button type="button" onClick={() => setTab('wizard')} className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 ${tab === 'wizard' ? 'bg-orange-600 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-orange-50'}`}>
          <GraduationCap className="w-4 h-4" /> {hi ? 'प्रोन्नति विज़ार्ड' : 'Promotion Wizard'}
        </button>
        <button type="button" onClick={() => setTab('history')} className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 ${tab === 'history' ? 'bg-orange-600 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-orange-50'}`}>
          <History className="w-4 h-4" /> {hi ? 'बैच इतिहास व Rollback' : 'Batch History & Rollback'} ({batches.length})
        </button>
      </div>

      {tab === 'wizard' && (
        <div className="space-y-5">
          {/* Step 1: Select Sessions */}
          <Card className="p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
              <div className="md:col-span-4">
                <Field label={hi ? 'वर्तमान सत्र (From Session)' : 'From Session (Current)'} required>
                  <select
                    className={inputCls}
                    value={fromSessionId}
                    onChange={(e) => {
                      setFromSessionId(e.target.value);
                      loadPreview(e.target.value);
                    }}
                  >
                    {sessions.map((s) => <option key={s._id} value={s._id}>{s.name}{s.isCurrent ? ' (Current)' : ''}</option>)}
                  </select>
                </Field>
              </div>
              <div className="hidden md:flex md:col-span-1 justify-center pb-2.5">
                <ArrowRight className="w-5 h-5 text-orange-600" />
              </div>
              <div className="md:col-span-4">
                <Field label={hi ? 'अगला सत्र (To Session)' : 'To Session (Target)'} required>
                  <select className={inputCls} value={toSessionId} onChange={(e) => setToSessionId(e.target.value)}>
                    <option value="">Select Target Session</option>
                    {sessions.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
                  </select>
                </Field>
              </div>
              <div className="md:col-span-3">
                <Button className="w-full" disabled={executing || !toSessionId || fromSessionId === toSessionId || decisionList.length === 0} onClick={execute}>
                  <CheckCircle2 className="w-4 h-4" /> {executing ? 'Promoting...' : 'Execute Promotion'}
                </Button>
              </div>
            </div>

            {fromSessionId && toSessionId && fromSessionId === toSessionId && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center gap-2 font-semibold">
                <AlertTriangle className="w-4 h-4" />
                {hi ? 'पहले Academic Sessions में नया सत्र (जैसे 2027–28) बनाएँ या अलग सत्र चुनें।' : 'Please select two different sessions. Create the next academic session in Classes & Sessions first if needed.'}
              </div>
            )}

            <div className="flex flex-wrap gap-3 text-xs font-bold pt-2 border-t border-slate-100">
              <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">Promote: {promoteCnt}</span>
              <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200">Retain: {retainCnt}</span>
              <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200">Graduate (Alumni): {graduateCnt}</span>
              <div className="flex-1 min-w-[200px]">
                <input className={`${inputCls} py-1.5 text-xs`} placeholder={hi ? 'बैच टिप्पणी (वैकल्पिक)...' : 'Optional batch note...'} value={remarks} onChange={(e) => setRemarks(e.target.value)} />
              </div>
            </div>
          </Card>

          {/* Step 2: Class-wise Student Preview */}
          {groups.every((g) => g.students.length === 0) ? (
            <Card><EmptyState title={hi ? 'इस सत्र में कोई सक्रिय छात्र नहीं मिला' : 'No active students found in the selected source session'} /></Card>
          ) : (
            groups.filter((g) => g.students.length > 0).map((g) => (
              <Card key={g.classId} className="overflow-hidden">
                <div className="px-5 py-3.5 bg-navy-900 text-white flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-orange-400" />
                    <span className="font-extrabold text-sm">{g.className}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-orange-400" />
                    <span className="text-xs font-bold text-orange-200">{g.targetClassName}</span>
                    <span className="text-[11px] bg-white/15 px-2 py-0.5 rounded-full">{g.students.length} students</span>
                  </div>
                  <div className="flex gap-1.5">
                    {g.targetClassId && (
                      <button type="button" onClick={() => setGroupAction(g, 'promoted')} className="px-2.5 py-1 rounded bg-emerald-600 text-[11px] font-bold cursor-pointer">All Promote</button>
                    )}
                    <button type="button" onClick={() => setGroupAction(g, 'retained')} className="px-2.5 py-1 rounded bg-amber-500 text-[11px] font-bold cursor-pointer">All Retain</button>
                    {!g.targetClassId && (
                      <button type="button" onClick={() => setGroupAction(g, 'graduated')} className="px-2.5 py-1 rounded bg-blue-600 text-[11px] font-bold cursor-pointer">All Graduate</button>
                    )}
                  </div>
                </div>
                <div className="ss-table-wrap">
                  <table className="ss-table">
                    <thead>
                      <tr>
                        <th>Student</th>
                        <th>Current Section</th>
                        <th>Action</th>
                        <th>Target Class / Section</th>
                      </tr>
                    </thead>
                    <tbody>
                      {g.students.map((stu: any) => {
                        const dec = decisions[stu._id] || { action: g.defaultAction, nextClassId: g.targetClassId, nextSectionId: null };
                        const targetSecs = sections.filter((s) => String(s.classId) === String(dec.nextClassId));
                        return (
                          <tr key={stu._id}>
                            <td className="text-xs">
                              <p className="font-bold text-navy-900">{stu.fullName}</p>
                              <p className="text-[10.5px] font-mono text-slate-500">{stu.studentId} {stu.rollNumber ? `• Roll #${stu.rollNumber}` : ''}</p>
                            </td>
                            <td className="text-xs">{stu.sectionId?.name || '-'} ({stu.stream || 'General'})</td>
                            <td>
                              <select
                                className={`${inputCls} py-1.5 text-xs`}
                                value={dec.action}
                                onChange={(e) => {
                                  const act = e.target.value as Decision['action'];
                                  setDecisions((prev) => ({
                                    ...prev,
                                    [stu._id]: {
                                      ...dec,
                                      action: act,
                                      nextClassId: act === 'promoted' ? dec.nextClassId || g.targetClassId || classes[0]?._id : null,
                                    },
                                  }));
                                }}
                              >
                                {g.targetClassId && <option value="promoted">Promote → {g.targetClassName}</option>}
                                <option value="retained">Retain (Stay in {g.className})</option>
                                <option value="graduated">Graduate → Alumni</option>
                              </select>
                            </td>
                            <td className="text-xs">
                              {dec.action === 'promoted' && targetSecs.length > 0 ? (
                                <select
                                  className={`${inputCls} py-1.5 text-xs`}
                                  value={dec.nextSectionId || ''}
                                  onChange={(e) => setDecisions((prev) => ({ ...prev, [stu._id]: { ...dec, nextSectionId: e.target.value } }))}
                                >
                                  {targetSecs.map((sec) => <option key={sec._id} value={sec._id}>Section {sec.name}</option>)}
                                </select>
                              ) : dec.action === 'graduated' ? (
                                <span className="text-blue-700 font-bold">Alumni Draft</span>
                              ) : (
                                <span className="text-amber-700 font-semibold">Same Class</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {tab === 'history' && (
        <Card className="overflow-hidden">
          {batches.length === 0 ? (
            <EmptyState title={hi ? 'अभी कोई प्रोन्नति बैच इतिहास नहीं है' : 'No promotion batches executed yet'} />
          ) : (
            <div className="ss-table-wrap">
              <table className="ss-table">
                <thead>
                  <tr>
                    <th>Batch Code</th>
                    <th>Transition</th>
                    <th>Counts</th>
                    <th>Date / By</th>
                    <th>Status</th>
                    <th>Safety</th>
                  </tr>
                </thead>
                <tbody>
                  {batches.map((b) => (
                    <tr key={b._id}>
                      <td className="text-xs font-mono font-bold text-orange-700">{b.batchCode}</td>
                      <td className="text-xs font-bold text-navy-900">{b.fromSessionName} → {b.toSessionName}</td>
                      <td className="text-xs">
                        <span className="text-emerald-700 font-bold">P:{b.promotedCount}</span> •{' '}
                        <span className="text-amber-700 font-bold">R:{b.retainedCount}</span> •{' '}
                        <span className="text-blue-700 font-bold">G:{b.graduatedCount}</span>
                      </td>
                      <td className="text-xs text-slate-600">{formatDate(b.createdAt)} • {b.executedByName || 'Admin'}</td>
                      <td><StatusBadge status={b.status === 'Completed' ? 'Approved' : 'Pending'} /> <span className="text-[10px] font-bold block text-slate-500">{b.status}</span></td>
                      <td>
                        {b.status === 'Completed' ? (
                          <Button size="sm" variant="danger" onClick={() => handleRollback(b)}>
                            <RotateCcw className="w-3.5 h-3.5" /> Rollback
                          </Button>
                        ) : (
                          <span className="text-[11px] text-slate-400">Restored</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
};
