import React, { useEffect, useState, useCallback } from 'react';
import {
  IndianRupee,
  Plus,
  Trash2,
  FileDown,
  MessageCircle,
  History,
  CheckCircle2,
  Clock,
  Users,
  Search,
  Layers,
} from 'lucide-react';
import { api, getApiError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { useToast } from '../../components/ui/Toast';
import {
  Button,
  Card,
  PageHeader,
  StatCard,
  StatusBadge,
  Modal,
  Field,
  Pagination,
  EmptyState,
  inputCls,
} from '../../components/ui';
import { HistoryModal, useClientPagination } from '../../components/ui/DataExtras';
import { formatDate, downloadProtectedFile } from '../../utils/format';

export const FeesManagementPage: React.FC = () => {
  const { user } = useAuth();
  const { lang } = useLanguage();
  const hi = lang === 'hi';
  const toast = useToast();
  const isAdmin = user?.role === 'super_admin' || user?.role === 'accountant';

  const [tab, setTab] = useState<'ledgers' | 'structures'>('ledgers');
  const [ledgers, setLedgers] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [structures, setStructures] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [filters, setFilters] = useState({ classId: '', status: 'All', search: '' });
  const [historyOpen, setHistoryOpen] = useState(false);

  // Fee Structure Modal
  const [structModal, setStructModal] = useState(false);
  const [structForm, setStructForm] = useState({
    sessionId: '',
    classId: '',
    title: '',
    lateFeePerDay: '0',
    feeHeads: [
      { name: 'Tuition Fee', amount: '6000' },
      { name: 'Exam Fee', amount: '1200' },
      { name: 'Lab / Library / Sports', amount: '800' },
    ],
    installments: [
      { label: 'Installment 1 (Apr–Jun)', dueDate: new Date().toISOString().slice(0, 10), amount: '2000' },
      { label: 'Installment 2 (Jul–Sep)', dueDate: new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10), amount: '2000' },
      { label: 'Installment 3 (Oct–Dec)', dueDate: new Date(Date.now() + 180 * 86400000).toISOString().slice(0, 10), amount: '2000' },
      { label: 'Installment 4 (Jan–Mar)', dueDate: new Date(Date.now() + 270 * 86400000).toISOString().slice(0, 10), amount: '2000' },
    ],
  });

  // Collect Payment Modal
  const [payTarget, setPayTarget] = useState<any | null>(null);
  const [payForm, setPayForm] = useState({ installmentLabel: 'General', amount: '', paymentMode: 'Cash', referenceNo: '', remarks: '' });
  const [paySaving, setPaySaving] = useState(false);

  // Detail / Receipts Modal
  const [detailTarget, setDetailTarget] = useState<any | null>(null);

  const load = useCallback(async () => {
    try {
      const lRes = await api.get('/fee-system/ledgers', {
        params: {
          classId: filters.classId || undefined,
          status: filters.status !== 'All' ? filters.status : undefined,
          search: filters.search || undefined,
        },
      });
      setLedgers(lRes.data.data?.items || []);
      setSummary(lRes.data.data?.summary || {});
      if (isAdmin) {
        const sRes = await api.get('/fee-system/structures');
        setStructures(sRes.data.data || []);
      }
    } catch (err) {
      toast.error(getApiError(err));
    }
  }, [filters, isAdmin, toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (isAdmin) {
      Promise.all([api.get('/academic/classes'), api.get('/academic/sessions')]).then(([c, s]) => {
        setClasses(c.data.data || []);
        setSessions(s.data.data || []);
        const cur = (s.data.data || []).find((x: any) => x.isCurrent);
        if (cur) setStructForm((p) => ({ ...p, sessionId: cur._id }));
      });
    }
  }, [isAdmin]);

  const ledgerPage = useClientPagination(ledgers, 12);

  const totalHeadsAmount = structForm.feeHeads.reduce((s, h) => s + (Number(h.amount) || 0), 0);

  const autoSplitInstallments = (parts: number) => {
    const per = Math.floor(totalHeadsAmount / parts);
    const rem = totalHeadsAmount - per * parts;
    const baseMs = Date.now();
    const list = Array.from({ length: parts }).map((_, idx) => ({
      label: parts === 1 ? 'Full Annual Fee' : `Installment ${idx + 1}`,
      dueDate: new Date(baseMs + idx * Math.round(300 / parts) * 86400000).toISOString().slice(0, 10),
      amount: String(idx === parts - 1 ? per + rem : per),
    }));
    setStructForm((p) => ({ ...p, installments: list }));
  };

  const saveStructure = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/fee-system/structures', structForm);
      toast.success(hi ? 'कक्षा शुल्क संरचना सहेजी गई।' : 'Class fee structure saved.');
      setStructModal(false);
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const generateLedgers = async (id: string) => {
    try {
      const { data } = await api.post(`/fee-system/structures/${id}/generate-ledgers`);
      toast.success(data.message);
      setTab('ledgers');
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const deleteStructure = async (id: string) => {
    if (!confirm(hi ? 'यह शुल्क संरचना हटाएँ?' : 'Delete this fee structure?')) return;
    try {
      await api.delete(`/fee-system/structures/${id}`);
      toast.success('Deleted.');
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const submitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    setPaySaving(true);
    try {
      const { data } = await api.post(`/fee-system/ledgers/${payTarget._id}/pay`, {
        ...payForm,
        amount: Number(payForm.amount),
      });
      toast.success(data.message);
      setPayTarget(null);
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setPaySaving(false);
    }
  };

  const deleteLedger = async (id: string) => {
    if (!confirm(hi ? 'यह शुल्क खाता स्थायी रूप से हटाएँ?' : 'Delete this student fee ledger permanently?')) return;
    try {
      await api.delete(`/fee-system/ledgers/${id}`);
      toast.success('Fee ledger deleted.');
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const sendDueWa = (l: any) => {
    const stu = l.studentId;
    const ph = String(stu?.guardianPhone || '').replace(/\D/g, '').replace(/^(\d{10})$/, '91$1');
    const msg = hi
      ? `नमस्ते अभिभावक,\nशुल्क अनुस्मारक: ${stu?.fullName} (${l.classId?.name || ''}) की कुल बकाया शुल्क राशि ₹${Number(l.balanceAmount).toLocaleString('en-IN')} है। कृपया किस्त समय पर जमा करें।\n— ShikshaSetu विद्यालय`
      : `Fee Reminder:\nDear Parent, pending fee balance for ${stu?.fullName} (${l.classId?.name || ''}) is ₹${Number(l.balanceAmount).toLocaleString('en-IN')}. Please pay the due installment promptly.\n— ShikshaSetu School`;
    window.open(`https://wa.me/${ph}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  // ========================================================
  // STUDENT / PARENT VIEW (Clean Installment Schedule & Receipts)
  // ========================================================
  if (!isAdmin) {
    return (
      <div className="space-y-5">
        <PageHeader
          title={hi ? 'मेरी शुल्क एवं किस्त विवरण' : 'My Fees & Installment Schedule'}
          subtitle={hi ? 'कक्षा शुल्क विवरण, देय तिथियाँ और भुगतान रसीद PDF डाउनलोड करें' : 'View your annual class fee breakdown, installment due dates, and download payment receipts'}
        />
        {ledgers.length === 0 ? (
          <Card><EmptyState title={hi ? 'अभी कोई शुल्क खाता जारी नहीं हुआ है' : 'No fee ledger assigned yet'} /></Card>
        ) : (
          ledgers.map((l) => (
            <Card key={l._id} className="p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-lg font-extrabold text-navy-900">{l.studentId?.fullName}</h2>
                  <p className="text-xs text-slate-600">{l.classId?.name} - {l.sectionId?.name} • Session {l.sessionId?.name}</p>
                </div>
                <StatusBadge status={l.status} />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200"><span className="text-slate-500 block">Total Fee</span><strong className="text-lg text-navy-900">₹{Number(l.netPayable).toLocaleString('en-IN')}</strong></div>
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200"><span className="text-emerald-700 block">Paid Amount</span><strong className="text-lg text-emerald-800">₹{Number(l.paidAmount).toLocaleString('en-IN')}</strong></div>
                <div className="p-3 rounded-xl bg-red-50 border border-red-200"><span className="text-red-700 block">Balance Due</span><strong className="text-lg text-red-800">₹{Number(l.balanceAmount).toLocaleString('en-IN')}</strong></div>
                <div className="p-3 rounded-xl bg-orange-50 border border-orange-200"><span className="text-orange-700 block">Discount</span><strong className="text-lg text-orange-800">₹{Number(l.discountAmount || 0).toLocaleString('en-IN')}</strong></div>
              </div>

              <div>
                <h3 className="text-sm font-bold text-navy-900 mb-2">{hi ? 'किस्त अनुसूची (Installments)' : 'Installment Schedule'}</h3>
                <div className="ss-table-wrap">
                  <table className="ss-table">
                    <thead><tr><th>Installment</th><th>Due Date</th><th>Amount</th><th>Paid</th><th>Status</th></tr></thead>
                    <tbody>
                      {(l.installments || []).map((inst: any, i: number) => (
                        <tr key={i}>
                          <td className="font-semibold text-xs">{inst.label}</td>
                          <td className="text-xs">{formatDate(inst.dueDate)}</td>
                          <td className="text-xs font-bold">₹{Number(inst.amount).toLocaleString('en-IN')}</td>
                          <td className="text-xs text-emerald-700 font-semibold">₹{Number(inst.paidAmount || 0).toLocaleString('en-IN')}</td>
                          <td><StatusBadge status={inst.status} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <h3 className="text-sm font-bold text-navy-900 mb-2">{hi ? 'भुगतान इतिहास एवं रसीदें' : 'Payment History & Receipts'}</h3>
                {(l.payments || []).length === 0 ? (
                  <p className="text-xs text-slate-500">{hi ? 'अभी कोई भुगतान दर्ज नहीं है।' : 'No payments recorded yet.'}</p>
                ) : (
                  <div className="space-y-2">
                    {l.payments.map((p: any) => (
                      <div key={p._id} className="p-3 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div>
                          <p className="font-bold text-navy-900">₹{Number(p.amount).toLocaleString('en-IN')} — {p.installmentLabel}</p>
                          <p className="text-[11px] text-slate-500">{p.receiptNumber} • {p.paymentMode} • {formatDate(p.paidAt)}</p>
                        </div>
                        <Button size="sm" variant="outline" onClick={() => downloadProtectedFile(`/fee-system/ledgers/${l._id}/receipt/${p._id}/pdf`, `Receipt-${p.receiptNumber}.pdf`)}>
                          <FileDown className="w-3.5 h-3.5" /> Receipt PDF
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          ))
        )}
      </div>
    );
  }

  // ========================================================
  // HEADMASTER / SUPER ADMIN VIEW
  // ========================================================
  return (
    <div className="space-y-5">
      <PageHeader
        title={hi ? 'शुल्क एवं किस्त भुगतान प्रणाली (Fees)' : 'Fees & Installment Payment System'}
        subtitle={hi ? 'कक्षा-वार शुल्क तय करें, किस्त योजना बनाएँ, भुगतान दर्ज करें और रसीद PDF जारी करें' : 'Configure class-wise annual fees & installments, generate student ledgers, collect payments & print PDF receipts'}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => setHistoryOpen(true)}>
              <History className="w-4 h-4" /> {hi ? 'इतिहास' : 'History'}
            </Button>
            <Button size="sm" onClick={() => { setTab('structures'); setStructModal(true); }}>
              <Plus className="w-4 h-4" /> {hi ? 'कक्षा शुल्क तय करें' : 'New Class Fee Plan'}
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label={hi ? 'कुल निर्धारित शुल्क' : 'Total Assigned'} value={`₹${Number(summary.totalAssigned || 0).toLocaleString('en-IN')}`} icon={<IndianRupee className="w-5 h-5" />} accent="navy" />
        <StatCard label={hi ? 'कुल संग्रह' : 'Total Collected'} value={`₹${Number(summary.totalCollected || 0).toLocaleString('en-IN')}`} icon={<CheckCircle2 className="w-5 h-5" />} accent="emerald" />
        <StatCard label={hi ? 'कुल बकाया' : 'Pending Balance'} value={`₹${Number(summary.totalPending || 0).toLocaleString('en-IN')}`} icon={<Clock className="w-5 h-5" />} accent="red" />
        <StatCard label={hi ? 'पूर्ण भुगतान छात्र' : 'Fully Paid Students'} value={`${summary.paidCount || 0} / ${ledgers.length}`} icon={<Users className="w-5 h-5" />} accent="blue" />
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        <button type="button" onClick={() => setTab('ledgers')} className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer ${tab === 'ledgers' ? 'bg-orange-600 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>
          {hi ? 'विद्यार्थी शुल्क संग्रह' : 'Student Fee Ledgers & Collection'}
        </button>
        <button type="button" onClick={() => setTab('structures')} className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer ${tab === 'structures' ? 'bg-orange-600 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>
          <Layers className="w-3.5 h-3.5 inline mr-1" /> {hi ? 'कक्षा शुल्क संरचना' : 'Class Fee Structures'} ({structures.length})
        </button>
      </div>

      {/* Fee Structures Tab */}
      {tab === 'structures' && (
        <div className="grid md:grid-cols-2 gap-4">
          {structures.length === 0 ? (
            <Card className="md:col-span-2"><EmptyState title={hi ? 'अभी कोई कक्षा शुल्क योजना नहीं बनी है' : 'No class fee structures configured yet'} description="Click 'New Class Fee Plan' to define annual fees and installments for Class 9–12." /></Card>
          ) : (
            structures.map((st) => (
              <Card key={st._id} className="p-5 space-y-3 border-t-4 border-t-orange-500">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-extrabold text-navy-900">{st.title}</h3>
                    <p className="text-xs text-orange-600 font-semibold">{st.classId?.name} • Session {st.sessionId?.name}</p>
                  </div>
                  <span className="text-lg font-extrabold text-navy-900">₹{Number(st.totalAnnualFee).toLocaleString('en-IN')}</span>
                </div>
                <div className="text-xs space-y-1 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  {(st.feeHeads || []).map((h: any, i: number) => (
                    <div key={i} className="flex justify-between"><span>{h.name}</span><strong>₹{Number(h.amount).toLocaleString('en-IN')}</strong></div>
                  ))}
                </div>
                <div className="text-[11px] text-slate-600">
                  <strong>{st.installments?.length || 0} Installment(s):</strong>{' '}
                  {(st.installments || []).map((x: any) => `${x.label} (₹${x.amount})`).join(' • ')}
                </div>
                <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                  <Button size="sm" variant="success" onClick={() => generateLedgers(st._id)}>
                    <Users className="w-3.5 h-3.5" /> {hi ? 'कक्षा के शुल्क खाते बनाएँ' : 'Generate Class Ledgers'}
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => deleteStructure(st._id)}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {/* Ledgers Tab */}
      {tab === 'ledgers' && (
        <div className="space-y-4">
          <Card className="p-4 flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input className={`${inputCls} pl-9`} value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} placeholder={hi ? 'छात्र नाम, ID या रोल नंबर खोजें...' : 'Search student, ID, or roll...'} />
            </div>
            <select className={`${inputCls} w-44`} value={filters.classId} onChange={(e) => setFilters({ ...filters, classId: e.target.value })}>
              <option value="">{hi ? 'सभी कक्षाएँ' : 'All Classes'}</option>
              {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
            <select className={`${inputCls} w-40`} value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
              <option value="All">{hi ? 'सभी स्थिति' : 'All Status'}</option>
              <option value="Pending">Pending</option>
              <option value="Partial">Partial</option>
              <option value="Paid">Paid</option>
            </select>
          </Card>

          <Card className="overflow-hidden">
            {ledgers.length === 0 ? (
              <EmptyState title={hi ? 'कोई शुल्क खाता नहीं मिला' : 'No student fee ledgers yet'} description="Create a Class Fee Plan first, then click 'Generate Class Ledgers'." />
            ) : (
              <div className="ss-table-wrap">
                <table className="ss-table">
                  <thead>
                    <tr>
                      <th>{hi ? 'विद्यार्थी / कक्षा / रोल' : 'Student / Class / Roll'}</th>
                      <th>{hi ? 'कुल / भुगतान / बकाया' : 'Total / Paid / Due'}</th>
                      <th>{hi ? 'किस्त स्थिति' : 'Installments'}</th>
                      <th>{hi ? 'स्थिति' : 'Status'}</th>
                      <th>{hi ? 'कार्य' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ledgerPage.pageItems.map((l) => (
                      <tr key={l._id}>
                        <td className="text-xs">
                          <p className="font-bold text-navy-900">{l.studentId?.fullName || '-'}</p>
                          <p className="text-[11px] text-slate-500">
                            {l.classId?.name} - {l.sectionId?.name} {l.studentId?.rollNumber ? `(Roll #${l.studentId.rollNumber})` : ''} • {l.studentId?.studentId}
                          </p>
                        </td>
                        <td className="text-xs">
                          <p className="font-bold text-navy-900">₹{Number(l.netPayable).toLocaleString('en-IN')}</p>
                          <p className="text-[11px]">
                            <span className="text-emerald-700 font-semibold">Paid: ₹{Number(l.paidAmount).toLocaleString('en-IN')}</span> •{' '}
                            <span className="text-red-700 font-semibold">Due: ₹{Number(l.balanceAmount).toLocaleString('en-IN')}</span>
                          </p>
                        </td>
                        <td className="text-[10px]">
                          <div className="flex flex-wrap gap-1 max-w-[210px]">
                            {(l.installments || []).map((inst: any, idx: number) => (
                              <span key={idx} className={`px-1.5 py-0.5 rounded font-bold ${inst.status === 'Paid' ? 'bg-emerald-100 text-emerald-800' : inst.status === 'Partial' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>
                                #{idx + 1}: {inst.status}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td><StatusBadge status={l.status} /></td>
                        <td>
                          <div className="flex flex-wrap gap-1.5">
                            {l.balanceAmount > 0 && (
                              <Button
                                size="sm"
                                variant="success"
                                onClick={() => {
                                  const nextInst = (l.installments || []).find((i: any) => i.status !== 'Paid');
                                  const defaultAmt = nextInst ? Math.max(0, nextInst.amount - (nextInst.paidAmount || 0)) : l.balanceAmount;
                                  setPayTarget(l);
                                  setPayForm({
                                    installmentLabel: nextInst?.label || 'General',
                                    amount: String(defaultAmt),
                                    paymentMode: 'Cash',
                                    referenceNo: '',
                                    remarks: '',
                                  });
                                }}
                              >
                                <IndianRupee className="w-3.5 h-3.5" /> {hi ? 'जमा करें' : 'Collect'}
                              </Button>
                            )}
                            <Button size="sm" variant="outline" onClick={() => setDetailTarget(l)}>
                              {hi ? 'रसीदें' : 'Receipts'} ({l.payments?.length || 0})
                            </Button>
                            {l.balanceAmount > 0 && l.studentId?.guardianPhone && (
                              <button type="button" onClick={() => sendDueWa(l)} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer">
                                <MessageCircle className="w-3 h-3" /> WA
                              </button>
                            )}
                            <Button size="sm" variant="outline" onClick={() => deleteLedger(l._id)}>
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
            <Pagination page={ledgerPage.page} totalPages={ledgerPage.totalPages} total={ledgerPage.total} onPageChange={ledgerPage.setPage} />
          </Card>
        </div>
      )}

      {/* New Class Fee Structure Modal */}
      <Modal open={structModal} onClose={() => setStructModal(false)} title={hi ? 'कक्षा-वार शुल्क एवं किस्त योजना बनाएँ' : 'Configure Class Fee Structure & Installments'} maxWidthClass="max-w-2xl">
        <form onSubmit={saveStructure} className="space-y-4">
          <div className="grid sm:grid-cols-3 gap-3">
            <Field label="Session" required>
              <select className={inputCls} required value={structForm.sessionId} onChange={(e) => setStructForm({ ...structForm, sessionId: e.target.value })}>
                {sessions.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
            </Field>
            <Field label="Class" required>
              <select className={inputCls} required value={structForm.classId} onChange={(e) => setStructForm({ ...structForm, classId: e.target.value })}>
                <option value="">Select Class</option>
                {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Plan Title">
              <input className={inputCls} value={structForm.title} onChange={(e) => setStructForm({ ...structForm, title: e.target.value })} placeholder="Annual Fee Plan" />
            </Field>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-navy-900">Fee Heads (Total: ₹{totalHeadsAmount.toLocaleString('en-IN')})</p>
              <Button type="button" size="sm" variant="outline" onClick={() => setStructForm((p) => ({ ...p, feeHeads: [...p.feeHeads, { name: '', amount: '0' }] }))}>+ Add Head</Button>
            </div>
            {structForm.feeHeads.map((h, i) => (
              <div key={i} className="flex gap-2">
                <input className={`${inputCls} flex-1`} placeholder="Fee head (e.g. Tuition Fee)" value={h.name} onChange={(e) => { const a = [...structForm.feeHeads]; a[i].name = e.target.value; setStructForm({ ...structForm, feeHeads: a }); }} />
                <input type="number" min={0} className={`${inputCls} w-32`} value={h.amount} onChange={(e) => { const a = [...structForm.feeHeads]; a[i].amount = e.target.value; setStructForm({ ...structForm, feeHeads: a }); }} />
                <Button type="button" size="sm" variant="ghost" onClick={() => setStructForm((p) => ({ ...p, feeHeads: p.feeHeads.filter((_, idx) => idx !== i) }))}><Trash2 className="w-4 h-4 text-rose-500" /></Button>
              </div>
            ))}
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-navy-900">Installment Plan</p>
              <div className="flex gap-1.5">
                {[1, 2, 3, 4].map((n) => (
                  <button key={n} type="button" onClick={() => autoSplitInstallments(n)} className="px-2.5 py-1 rounded bg-orange-50 hover:bg-orange-100 text-orange-700 text-[11px] font-bold border border-orange-200 cursor-pointer">
                    Split {n}x
                  </button>
                ))}
              </div>
            </div>
            {structForm.installments.map((inst, i) => (
              <div key={i} className="grid grid-cols-12 gap-2">
                <input className={`${inputCls} col-span-5`} value={inst.label} onChange={(e) => { const a = [...structForm.installments]; a[i].label = e.target.value; setStructForm({ ...structForm, installments: a }); }} />
                <input type="date" className={`${inputCls} col-span-4`} value={inst.dueDate} onChange={(e) => { const a = [...structForm.installments]; a[i].dueDate = e.target.value; setStructForm({ ...structForm, installments: a }); }} />
                <input type="number" min={1} className={`${inputCls} col-span-3`} value={inst.amount} onChange={(e) => { const a = [...structForm.installments]; a[i].amount = e.target.value; setStructForm({ ...structForm, installments: a }); }} />
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setStructModal(false)}>Cancel</Button>
            <Button type="submit" size="sm">Save Class Fee Plan</Button>
          </div>
        </form>
      </Modal>

      {/* Collect Payment Modal */}
      <Modal open={Boolean(payTarget)} onClose={() => setPayTarget(null)} title={`Collect Fee — ${payTarget?.studentId?.fullName || ''}`} maxWidthClass="max-w-md">
        {payTarget && (
          <form onSubmit={submitPayment} className="space-y-3">
            <div className="p-3 rounded-lg bg-orange-50 border border-orange-200 text-xs">
              <p><strong>Total:</strong> ₹{Number(payTarget.netPayable).toLocaleString('en-IN')} • <strong>Paid:</strong> ₹{Number(payTarget.paidAmount).toLocaleString('en-IN')} • <strong className="text-red-700">Balance: ₹{Number(payTarget.balanceAmount).toLocaleString('en-IN')}</strong></p>
            </div>
            <Field label="Installment">
              <select className={inputCls} value={payForm.installmentLabel} onChange={(e) => {
                const picked = (payTarget.installments || []).find((i: any) => i.label === e.target.value);
                setPayForm({ ...payForm, installmentLabel: e.target.value, amount: picked ? String(Math.max(0, picked.amount - (picked.paidAmount || 0))) : payForm.amount });
              }}>
                {(payTarget.installments || []).filter((i: any) => i.status !== 'Paid').map((i: any) => (
                  <option key={i.label} value={i.label}>{i.label} (Due ₹{Math.max(0, i.amount - (i.paidAmount || 0))})</option>
                ))}
                <option value="General">General / Custom Amount</option>
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Amount (₹)" required><input type="number" min={1} max={payTarget.balanceAmount} className={inputCls} required value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} /></Field>
              <Field label="Mode">
                <select className={inputCls} value={payForm.paymentMode} onChange={(e) => setPayForm({ ...payForm, paymentMode: e.target.value })}>
                  <option>Cash</option><option>UPI</option><option>Bank Transfer</option><option>Cheque</option><option>Online</option>
                </select>
              </Field>
            </div>
            <Field label="Transaction / UTR Ref (optional)"><input className={inputCls} value={payForm.referenceNo} onChange={(e) => setPayForm({ ...payForm, referenceNo: e.target.value })} /></Field>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setPayTarget(null)}>Cancel</Button>
              <Button type="submit" size="sm" variant="success" disabled={paySaving}>{paySaving ? 'Saving...' : 'Record Payment'}</Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Receipts History Modal */}
      <Modal open={Boolean(detailTarget)} onClose={() => setDetailTarget(null)} title={`Payment Receipts — ${detailTarget?.studentId?.fullName || ''}`} maxWidthClass="max-w-lg">
        {detailTarget && (
          <div className="space-y-3">
            {(detailTarget.payments || []).length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-6">No payments recorded yet.</p>
            ) : (
              detailTarget.payments.map((p: any) => (
                <div key={p._id} className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-bold text-navy-900">₹{Number(p.amount).toLocaleString('en-IN')} — {p.installmentLabel}</p>
                    <p className="text-[11px] text-slate-500">{p.receiptNumber} • {p.paymentMode} • {formatDate(p.paidAt)}</p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => downloadProtectedFile(`/fee-system/ledgers/${detailTarget._id}/receipt/${p._id}/pdf`, `Receipt-${p.receiptNumber}.pdf`)}>
                    <FileDown className="w-3.5 h-3.5" /> PDF
                  </Button>
                </div>
              ))
            )}
          </div>
        )}
      </Modal>

      <HistoryModal open={historyOpen} onClose={() => setHistoryOpen(false)} entityType="FeeLedger" title={hi ? 'शुल्क लेनदेन इतिहास' : 'Fee Payments History'} />
    </div>
  );
};
