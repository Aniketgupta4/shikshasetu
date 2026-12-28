import React, { useEffect, useState, useCallback } from 'react';
import {
  IndianRupee,
  Plus,
  Trash2,
  Pencil,
  FileDown,
  MessageCircle,
  History,
  CheckCircle2,
  Clock,
  Users,
  Search,
  Layers,
  AlertTriangle,
  SlidersHorizontal,
  Download,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Copy,
  ReceiptText,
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

type FeeHeadRow = { name: string; amount: string };
type InstallmentRow = { label: string; dueDate: string; amount: string };

const PRESET_HEADS = [
  'Tuition Fee',
  'Admission Fee',
  'Exam Fee',
  'Lab Fee',
  'Library Fee',
  'Sports Fee',
  'Smart Class Fee',
  'Transport Fee',
];

const emptyStructForm = (sessionId = '') => ({
  sessionId,
  classId: '',
  title: '',
  lateFeePerDay: '0',
  remarks: '',
  syncExistingLedgers: true,
  feeHeads: [{ name: 'Tuition Fee', amount: '' }] as FeeHeadRow[],
  installments: [
    { label: 'Installment 1', dueDate: new Date().toISOString().slice(0, 10), amount: '' },
  ] as InstallmentRow[],
});

export const FeesManagementPage: React.FC = () => {
  const { user } = useAuth();
  const { lang } = useLanguage();
  const hi = lang === 'hi';
  const toast = useToast();
  const isAdmin = user?.role === 'super_admin' || user?.role === 'accountant';

  const [tab, setTab] = useState<'ledgers' | 'structures' | 'transactions'>('ledgers');
  const [ledgers, setLedgers] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [txSearch, setTxSearch] = useState('');
  const [summary, setSummary] = useState<any>({});
  const [structures, setStructures] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [filters, setFilters] = useState({ classId: '', status: 'All', search: '' });
  const [historyOpen, setHistoryOpen] = useState(false);

  // Verify Payment ID Modal
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [verifyResult, setVerifyResult] = useState<any | null>(null);
  const [verifyError, setVerifyError] = useState('');

  // Create / Edit Class Fee Structure Modal
  const [structModal, setStructModal] = useState(false);
  const [editingStructId, setEditingStructId] = useState<string | null>(null);
  const [structSaving, setStructSaving] = useState(false);
  const [quickTotal, setQuickTotal] = useState('');
  const [structForm, setStructForm] = useState(emptyStructForm());

  // Collect Payment Modal
  const [payTarget, setPayTarget] = useState<any | null>(null);
  const [payForm, setPayForm] = useState({
    installmentLabel: 'General',
    amount: '',
    paymentMode: 'Cash',
    referenceNo: '',
    remarks: '',
  });
  const [paySaving, setPaySaving] = useState(false);

  // Adjust Individual Student Fee / Discount Modal
  const [adjustTarget, setAdjustTarget] = useState<any | null>(null);
  const [adjustForm, setAdjustForm] = useState({
    totalFee: '',
    discountAmount: '',
    lateFeePerDay: '0',
    remarks: '',
  });
  const [adjustSaving, setAdjustSaving] = useState(false);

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
      const nextLedgers = lRes.data.data?.items || [];
      setLedgers(nextLedgers);
      setSummary(lRes.data.data?.summary || {});
      if (detailTarget) {
        const refreshed = nextLedgers.find((x: any) => x._id === detailTarget._id);
        setDetailTarget(refreshed || null);
      }
      if (isAdmin) {
        const [sRes, tRes] = await Promise.all([
          api.get('/fee-system/structures'),
          api.get('/fee-system/transactions', { params: { search: txSearch || undefined } }),
        ]);
        setStructures(sRes.data.data || []);
        setTransactions(tRes.data.data || []);
      }
    } catch (err) {
      toast.error(getApiError(err));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, txSearch, isAdmin, toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (isAdmin) {
      Promise.all([api.get('/academic/classes'), api.get('/academic/sessions')]).then(([c, s]) => {
        setClasses(c.data.data || []);
        setSessions(s.data.data || []);
        const cur = (s.data.data || []).find((x: any) => x.isCurrent);
        if (cur) setStructForm((p) => ({ ...p, sessionId: p.sessionId || cur._id }));
      });
    }
  }, [isAdmin]);

  const ledgerPage = useClientPagination(ledgers, 12);
  const txPage = useClientPagination(transactions, 15);

  const copyText = (val: string) => {
    navigator.clipboard?.writeText(val);
    toast.success(hi ? `कॉपी किया गया: ${val}` : `Copied: ${val}`);
  };

  const handleVerifyPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyCode.trim()) return;
    setVerifyLoading(true);
    setVerifyResult(null);
    setVerifyError('');
    try {
      const { data } = await api.get(`/fee-system/verify-payment/${encodeURIComponent(verifyCode.trim())}`);
      setVerifyResult(data.data);
    } catch (err) {
      setVerifyError(getApiError(err));
    } finally {
      setVerifyLoading(false);
    }
  };

  const totalHeadsAmount = structForm.feeHeads.reduce((s, h) => s + (Math.round(Number(h.amount)) || 0), 0);
  const totalInstallmentsAmount = structForm.installments.reduce((s, i) => s + (Math.round(Number(i.amount)) || 0), 0);
  const installmentDiff = totalHeadsAmount - totalInstallmentsAmount;

  const openNewStructModal = () => {
    const curSession = sessions.find((x) => x.isCurrent)?._id || sessions[0]?._id || '';
    setEditingStructId(null);
    setQuickTotal('');
    setStructForm(emptyStructForm(curSession));
    setStructModal(true);
  };

  const openEditStructModal = (st: any) => {
    setEditingStructId(st._id);
    setQuickTotal(String(st.totalAnnualFee || ''));
    setStructForm({
      sessionId: st.sessionId?._id || st.sessionId || '',
      classId: st.classId?._id || st.classId || '',
      title: st.title || '',
      lateFeePerDay: String(st.lateFeePerDay ?? 0),
      remarks: st.remarks || '',
      syncExistingLedgers: true,
      feeHeads: (st.feeHeads || []).map((h: any) => ({ name: h.name || '', amount: String(h.amount ?? 0) })),
      installments: (st.installments || []).map((inst: any) => ({
        label: inst.label || '',
        dueDate: inst.dueDate ? new Date(inst.dueDate).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
        amount: String(inst.amount ?? 0),
      })),
    });
    setStructModal(true);
  };

  const applyQuickTotal = () => {
    const val = Math.round(Number(quickTotal));
    if (!val || val <= 0) {
      toast.error(hi ? 'कृपया सही वार्षिक शुल्क राशि दर्ज करें।' : 'Enter a valid annual fee amount.');
      return;
    }
    setStructForm((p) => {
      const updatedHeads = [{ name: 'Tuition Fee', amount: String(val) }];
      const parts = Math.max(1, p.installments.length);
      const per = Math.floor(val / parts);
      const rem = val - per * parts;
      const updatedInst = p.installments.map((inst, idx) => ({
        ...inst,
        amount: String(idx === parts - 1 ? per + rem : per),
      }));
      return { ...p, feeHeads: updatedHeads, installments: updatedInst };
    });
  };

  const autoSplitInstallments = (parts: number, baseTotal = totalHeadsAmount) => {
    if (baseTotal <= 0) {
      toast.error(hi ? 'पहले ऊपर शुल्क राशि (Fee Heads) दर्ज करें।' : 'Enter fee head amounts first before splitting.');
      return;
    }
    const per = Math.floor(baseTotal / parts);
    const rem = baseTotal - per * parts;
    const baseMs = Date.now();
    const list = Array.from({ length: parts }).map((_, idx) => ({
      label:
        parts === 1
          ? 'Full Annual Fee'
          : parts === 4
          ? ['Installment 1 (Apr–Jun)', 'Installment 2 (Jul–Sep)', 'Installment 3 (Oct–Dec)', 'Installment 4 (Jan–Mar)'][idx]
          : `Installment ${idx + 1}`,
      dueDate: new Date(baseMs + idx * Math.round(270 / Math.max(1, parts)) * 86400000).toISOString().slice(0, 10),
      amount: String(idx === parts - 1 ? per + rem : per),
    }));
    setStructForm((p) => ({ ...p, installments: list }));
  };

  const matchInstallmentsToTotal = () => {
    if (totalHeadsAmount <= 0) return;
    if (structForm.installments.length === 0) {
      autoSplitInstallments(1, totalHeadsAmount);
      return;
    }
    const parts = structForm.installments.length;
    const per = Math.floor(totalHeadsAmount / parts);
    const rem = totalHeadsAmount - per * parts;
    setStructForm((p) => ({
      ...p,
      installments: p.installments.map((inst, idx) => ({
        ...inst,
        amount: String(idx === parts - 1 ? per + rem : per),
      })),
    }));
  };

  const addPresetHead = (name: string) => {
    if (structForm.feeHeads.some((h) => h.name.trim().toLowerCase() === name.toLowerCase())) return;
    setStructForm((p) => ({ ...p, feeHeads: [...p.feeHeads, { name, amount: '' }] }));
  };

  const saveStructure = async (e: React.FormEvent) => {
    e.preventDefault();
    if (totalHeadsAmount <= 0) {
      toast.error(hi ? 'कुल वार्षिक शुल्क ₹0 से अधिक होना चाहिए।' : 'Total annual fee must be greater than ₹0.');
      return;
    }
    if (structForm.feeHeads.some((h) => !h.name.trim())) {
      toast.error(hi ? 'सभी Fee Head का नाम दर्ज करें या खाली पंक्ति हटाएँ।' : 'Please enter a name for every fee head or remove empty rows.');
      return;
    }
    if (installmentDiff !== 0) {
      toast.error(
        hi
          ? `किस्तों का कुल (₹${totalInstallmentsAmount.toLocaleString('en-IN')}) वार्षिक शुल्क (₹${totalHeadsAmount.toLocaleString('en-IN')}) के बराबर होना चाहिए।`
          : `Installments total (₹${totalInstallmentsAmount.toLocaleString('en-IN')}) must match annual fee (₹${totalHeadsAmount.toLocaleString('en-IN')}). Click "Auto-balance".`
      );
      return;
    }
    setStructSaving(true);
    try {
      const payload = {
        ...structForm,
        lateFeePerDay: Number(structForm.lateFeePerDay || 0),
        feeHeads: structForm.feeHeads.map((h) => ({ name: h.name.trim(), amount: Math.round(Number(h.amount) || 0) })),
        installments: structForm.installments.map((i) => ({
          label: i.label.trim() || 'Installment',
          dueDate: i.dueDate,
          amount: Math.round(Number(i.amount) || 0),
        })),
      };
      const { data } = editingStructId
        ? await api.put(`/fee-system/structures/${editingStructId}`, payload)
        : await api.post('/fee-system/structures', payload);
      toast.success(data.message || (hi ? 'कक्षा शुल्क संरचना सहेजी गई।' : 'Class fee structure saved.'));
      setStructModal(false);
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setStructSaving(false);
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
    if (!confirm(hi ? 'यह शुल्क संरचना हटाएँ?' : 'Delete this class fee structure?')) return;
    try {
      await api.delete(`/fee-system/structures/${id}`);
      toast.success(hi ? 'शुल्क संरचना हटाई गई।' : 'Fee structure deleted.');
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

  const openAdjustModal = (l: any) => {
    setAdjustTarget(l);
    setAdjustForm({
      totalFee: String(l.totalFee ?? 0),
      discountAmount: String(l.discountAmount ?? 0),
      lateFeePerDay: String(l.lateFeePerDay ?? 0),
      remarks: l.remarks || '',
    });
  };

  const submitAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    setAdjustSaving(true);
    try {
      const { data } = await api.patch(`/fee-system/ledgers/${adjustTarget._id}/discount`, {
        totalFee: Number(adjustForm.totalFee || 0),
        discountAmount: Number(adjustForm.discountAmount || 0),
        lateFeePerDay: Number(adjustForm.lateFeePerDay || 0),
        remarks: adjustForm.remarks,
      });
      toast.success(data.message || 'Student fee updated.');
      setAdjustTarget(null);
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setAdjustSaving(false);
    }
  };

  const reversePaymentEntry = async (ledgerId: string, paymentId: string, receiptNumber: string) => {
    if (!confirm(hi ? `रसीद ${receiptNumber} रद्द (reverse) करें?` : `Reverse payment receipt ${receiptNumber}? Balance will be recalculated.`)) return;
    try {
      const { data } = await api.delete(`/fee-system/ledgers/${ledgerId}/payments/${paymentId}`);
      toast.success(data.message);
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const deleteLedger = async (id: string) => {
    if (!confirm(hi ? 'यह शुल्क खाता स्थायी रूप से हटाएँ?' : 'Delete this student fee ledger permanently?')) return;
    try {
      await api.delete(`/fee-system/ledgers/${id}`);
      toast.success(hi ? 'शुल्क खाता हटाया गया।' : 'Fee ledger deleted.');
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const sendDueWa = (l: any) => {
    const stu = l.studentId;
    const ph = String(stu?.guardianPhone || '').replace(/\D/g, '').replace(/^(\d{10})$/, '91$1');
    const overdueTxt = l.isOverdue
      ? hi
        ? ` (देय तिथि से ${l.overdueDays} दिन विलंबित)`
        : ` (${l.overdueDays} day(s) overdue)`
      : '';
    const msg = hi
      ? `नमस्ते अभिभावक,\nशुल्क अनुस्मारक: ${stu?.fullName} (${l.classId?.name || ''}) की कुल बकाया शुल्क राशि ₹${Number(l.balanceAmount).toLocaleString('en-IN')} है${overdueTxt}। कृपया किस्त समय पर जमा करें।\n— ShikshaSetu विद्यालय`
      : `Fee Reminder:\nDear Parent, pending fee balance for ${stu?.fullName} (${l.classId?.name || ''}) is ₹${Number(l.balanceAmount).toLocaleString('en-IN')}${overdueTxt}. Please pay the due installment promptly.\n— ShikshaSetu School`;
    window.open(`https://wa.me/${ph}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  const collectionPct =
    summary.totalAssigned > 0 ? Math.min(100, Math.round((Number(summary.totalCollected || 0) / Number(summary.totalAssigned)) * 100)) : 0;

  // ========================================================
  // STUDENT / PARENT VIEW
  // ========================================================
  if (!isAdmin) {
    return (
      <div className="space-y-5">
        <PageHeader
          title={hi ? 'मेरी शुल्क एवं किस्त विवरण' : 'My Fees & Installment Schedule'}
          subtitle={hi ? 'कक्षा शुल्क विवरण, देय तिथियाँ और भुगतान रसीद PDF डाउनलोड करें' : 'View your annual class fee breakdown, installment due dates, and download payment receipts'}
        />
        {ledgers.length === 0 ? (
          <Card>
            <EmptyState title={hi ? 'अभी कोई शुल्क खाता जारी नहीं हुआ है' : 'No fee ledger assigned yet'} />
          </Card>
        ) : (
          ledgers.map((l) => (
            <Card key={l._id} className="p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-lg font-extrabold text-navy-900">{l.studentId?.fullName}</h2>
                  <p className="text-xs text-slate-600">
                    {l.classId?.name} - {l.sectionId?.name} • {hi ? 'सत्र' : 'Session'} {l.sessionId?.name}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {l.isOverdue && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 text-[11px] font-bold">
                      <AlertTriangle className="w-3 h-3" /> {hi ? `${l.overdueDays} दिन विलंबित` : `Overdue ${l.overdueDays}d`}
                    </span>
                  )}
                  <StatusBadge status={l.status} />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-slate-500 block">{hi ? 'कुल देय शुल्क' : 'Net Payable'}</span>
                  <strong className="text-lg text-navy-900">₹{Number(l.netPayable).toLocaleString('en-IN')}</strong>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                  <span className="text-emerald-700 block">{hi ? 'जमा राशि' : 'Paid Amount'}</span>
                  <strong className="text-lg text-emerald-800">₹{Number(l.paidAmount).toLocaleString('en-IN')}</strong>
                </div>
                <div className="p-3 rounded-xl bg-red-50 border border-red-200">
                  <span className="text-red-700 block">{hi ? 'बकाया राशि' : 'Balance Due'}</span>
                  <strong className="text-lg text-red-800">₹{Number(l.balanceAmount).toLocaleString('en-IN')}</strong>
                </div>
                <div className="p-3 rounded-xl bg-orange-50 border border-orange-200">
                  <span className="text-orange-700 block">{hi ? 'छूट / छात्रवृत्ति' : 'Discount'}</span>
                  <strong className="text-lg text-orange-800">₹{Number(l.discountAmount || 0).toLocaleString('en-IN')}</strong>
                </div>
              </div>

              {(l.feeHeads || []).length > 0 && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <p className="text-[11px] font-bold text-slate-600 uppercase tracking-wide mb-2">{hi ? 'वार्षिक शुल्क विवरण' : 'Annual Fee Breakdown'}</p>
                  <div className="grid sm:grid-cols-2 gap-x-6 gap-y-1 text-xs">
                    {l.feeHeads.map((h: any, idx: number) => (
                      <div key={idx} className="flex justify-between py-0.5">
                        <span className="text-slate-600">{h.name}</span>
                        <strong className="text-navy-900">₹{Number(h.amount || 0).toLocaleString('en-IN')}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <h3 className="text-sm font-bold text-navy-900 mb-2">{hi ? 'किस्त अनुसूची (Installments)' : 'Installment Schedule'}</h3>
                <div className="ss-table-wrap">
                  <table className="ss-table">
                    <thead>
                      <tr>
                        <th>{hi ? 'किस्त' : 'Installment'}</th>
                        <th>{hi ? 'देय तिथि' : 'Due Date'}</th>
                        <th>{hi ? 'राशि' : 'Amount'}</th>
                        <th>{hi ? 'जमा' : 'Paid'}</th>
                        <th>{hi ? 'स्थिति' : 'Status'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(l.installments || []).map((inst: any, i: number) => (
                        <tr key={i}>
                          <td className="font-semibold text-xs">{inst.label}</td>
                          <td className="text-xs">
                            {formatDate(inst.dueDate)}
                            {inst.isOverdue && (
                              <span className="block text-[10px] font-bold text-rose-600">
                                {hi ? `${inst.overdueDays} दिन विलंबित` : `${inst.overdueDays}d overdue`}
                                {inst.lateFee > 0 ? ` • +₹${inst.lateFee} late fee` : ''}
                              </span>
                            )}
                          </td>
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
                          <p className="text-[11px] font-mono font-semibold text-orange-700 mt-0.5">
                            Payment ID: {p.paymentId || p.receiptNumber}
                            <button type="button" onClick={() => copyText(p.paymentId || p.receiptNumber)} className="ml-1.5 text-slate-400 hover:text-orange-600 cursor-pointer" title="Copy ID">
                              <Copy className="w-3 h-3 inline" />
                            </button>
                          </p>
                          <p className="text-[11px] text-slate-500">{p.receiptNumber} • {p.paymentMode} • {formatDate(p.paidAt)}</p>
                        </div>
                        <Button size="sm" variant="outline" onClick={() => downloadProtectedFile(`/fee-system/ledgers/${l._id}/receipt/${p._id}/pdf`, `Receipt-${p.receiptNumber}.pdf`)}>
                          <FileDown className="w-3.5 h-3.5" /> {hi ? 'रसीद PDF' : 'Receipt PDF'}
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
  // HEADMASTER / ACCOUNTANT VIEW
  // ========================================================
  return (
    <div className="space-y-5">
      <PageHeader
        title={hi ? 'शुल्क एवं किस्त भुगतान प्रणाली (Fees)' : 'Fees & Installment Payment System'}
        subtitle={
          hi
            ? 'हर कक्षा की अपनी कस्टम फीस तय व संपादित करें, किस्तें बनाएँ, छात्र छूट सेट करें और रसीद PDF जारी करें'
            : 'Customize & edit class-wise fees, flexible installments, student scholarships/discounts, overdue alerts & PDF receipts'
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => { setVerifyOpen(true); setVerifyResult(null); setVerifyError(''); }}>
              <ShieldCheck className="w-4 h-4 text-emerald-600" /> {hi ? 'Payment ID जाँचें' : 'Verify Payment ID'}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                downloadProtectedFile(
                  `/fee-system/export-excel?classId=${filters.classId || ''}&status=${filters.status || ''}`,
                  `ShikshaSetu_FeeReport_${new Date().toISOString().slice(0, 10)}.xlsx`
                )
              }
            >
              <Download className="w-4 h-4" /> {hi ? 'Excel रिपोर्ट' : 'Export Excel'}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setHistoryOpen(true)}>
              <History className="w-4 h-4" /> {hi ? 'इतिहास' : 'History'}
            </Button>
            <Button size="sm" onClick={openNewStructModal}>
              <Plus className="w-4 h-4" /> {hi ? 'कक्षा शुल्क तय करें' : 'New Class Fee Plan'}
            </Button>
          </div>
        }
      />

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard label={hi ? 'कुल निर्धारित शुल्क' : 'Total Assigned'} value={`₹${Number(summary.totalAssigned || 0).toLocaleString('en-IN')}`} icon={<IndianRupee className="w-5 h-5" />} accent="navy" />
        <StatCard label={hi ? 'कुल संग्रह' : 'Total Collected'} value={`₹${Number(summary.totalCollected || 0).toLocaleString('en-IN')}`} icon={<CheckCircle2 className="w-5 h-5" />} accent="emerald" />
        <StatCard label={hi ? 'कुल बकाया' : 'Pending Balance'} value={`₹${Number(summary.totalPending || 0).toLocaleString('en-IN')}`} icon={<Clock className="w-5 h-5" />} accent="red" />
        <StatCard label={hi ? 'विलंबित खाते' : 'Overdue Ledgers'} value={summary.overdueCount || 0} icon={<AlertTriangle className="w-5 h-5" />} accent="orange" />
        <StatCard label={hi ? 'पूर्ण भुगतान छात्र' : 'Fully Paid Students'} value={`${summary.paidCount || 0} / ${ledgers.length}`} icon={<Users className="w-5 h-5" />} accent="blue" />
      </div>

      {/* Collection Progress Bar */}
      <Card className="p-4 flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex-1 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-navy-900">{hi ? 'कुल संग्रह प्रगति' : 'Collection Progress'}</span>
            <span className="text-emerald-700">
              {collectionPct}% (₹{Number(summary.totalCollected || 0).toLocaleString('en-IN')} / ₹{Number(summary.totalAssigned || 0).toLocaleString('en-IN')})
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div className="h-full rounded-full bg-gradient-to-r from-orange-500 to-emerald-500 transition-all duration-300" style={{ width: `${collectionPct}%` }} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2 text-[11px] font-bold shrink-0">
          <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">{hi ? 'पूर्ण' : 'Paid'}: {summary.paidCount || 0}</span>
          <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200">{hi ? 'आंशिक' : 'Partial'}: {summary.partialCount || 0}</span>
          <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200">{hi ? 'लंबित' : 'Pending'}: {summary.pendingCount || 0}</span>
          {Number(summary.totalDiscount || 0) > 0 && (
            <span className="px-2.5 py-1 rounded-full bg-orange-50 text-orange-700 border border-orange-200">
              {hi ? 'छूट' : 'Discount'}: ₹{Number(summary.totalDiscount).toLocaleString('en-IN')}
            </span>
          )}
        </div>
      </Card>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        <button type="button" onClick={() => setTab('structures')} className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer ${tab === 'structures' ? 'bg-orange-600 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-orange-50'}`}>
          <Layers className="w-3.5 h-3.5 inline mr-1" /> {hi ? 'कक्षा शुल्क संरचना' : 'Class Fee Structures'} ({structures.length})
        </button>
        <button type="button" onClick={() => setTab('ledgers')} className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer ${tab === 'ledgers' ? 'bg-orange-600 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-orange-50'}`}>
          <IndianRupee className="w-3.5 h-3.5 inline mr-1" /> {hi ? 'विद्यार्थी शुल्क संग्रह' : 'Student Fee Ledgers'} ({ledgers.length})
        </button>
        <button type="button" onClick={() => setTab('transactions')} className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer ${tab === 'transactions' ? 'bg-orange-600 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-orange-50'}`}>
          <ReceiptText className="w-3.5 h-3.5 inline mr-1" /> {hi ? 'सभी लेनदेन (Unique IDs)' : 'All Transactions'} ({transactions.length})
        </button>
      </div>

      {/* Fee Structures Tab */}
      {tab === 'structures' && (
        <div className="grid md:grid-cols-2 gap-4">
          {structures.length === 0 ? (
            <Card className="md:col-span-2">
              <EmptyState
                title={hi ? 'अभी कोई कक्षा शुल्क योजना नहीं बनी है' : 'No class fee structures configured yet'}
                description={hi ? "ऊपर 'कक्षा शुल्क तय करें' दबाकर किसी भी कक्षा की अपनी फीस और किस्तें निर्धारित करें।" : "Click 'New Class Fee Plan' above to set custom annual fees and installments for any class (9–12)."}
              />
            </Card>
          ) : (
            structures.map((st) => (
              <Card key={st._id} className="p-5 space-y-3 border-t-4 border-t-orange-500">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-extrabold text-navy-900 truncate">{st.title}</h3>
                    <p className="text-xs text-orange-600 font-semibold">
                      {st.classId?.name} • {hi ? 'सत्र' : 'Session'} {st.sessionId?.name}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-xl font-extrabold text-navy-900 block leading-none">
                      ₹{Number(st.totalAnnualFee).toLocaleString('en-IN')}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-500 uppercase">{hi ? 'वार्षिक शुल्क' : 'Annual Fee'}</span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                    {hi ? 'छात्र' : 'Students'}: {st.studentCount ?? 0}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">
                    {hi ? 'जारी खाते' : 'Ledgers'}: {st.ledgerCount ?? 0}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                    {hi ? 'पूर्ण भुगतान' : 'Paid'}: {st.paidLedgerCount ?? 0}
                  </span>
                  {Number(st.lateFeePerDay || 0) > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700">
                      {hi ? 'विलंब शुल्क' : 'Late Fee'}: ₹{st.lateFeePerDay}/day
                    </span>
                  )}
                </div>

                <div className="text-xs space-y-1 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  {(st.feeHeads || []).map((h: any, i: number) => (
                    <div key={i} className="flex justify-between">
                      <span className="text-slate-600">{h.name}</span>
                      <strong className="text-navy-900">₹{Number(h.amount).toLocaleString('en-IN')}</strong>
                    </div>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold text-slate-600">
                    {st.installments?.length || 0} {hi ? 'किस्त योजना:' : 'Installment(s):'}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(st.installments || []).map((x: any, idx: number) => (
                      <span key={idx} className="text-[11px] px-2 py-1 rounded-lg bg-orange-50/70 border border-orange-200 text-navy-900">
                        <strong>{x.label}:</strong> ₹{Number(x.amount).toLocaleString('en-IN')} • {formatDate(x.dueDate)}
                      </span>
                    ))}
                  </div>
                </div>

                {st.remarks && <p className="text-[11px] text-slate-500 italic">{st.remarks}</p>}

                <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-100">
                  <Button size="sm" variant="success" onClick={() => generateLedgers(st._id)}>
                    <RefreshCw className="w-3.5 h-3.5" /> {hi ? 'छात्र खाते बनाएँ / सिंक' : 'Generate Class Ledgers'}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => openEditStructModal(st)}>
                    <Pencil className="w-3.5 h-3.5" /> {hi ? 'फीस बदलें' : 'Edit Plan'}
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
          <Card className="p-4">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="relative sm:col-span-6">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  className={`${inputCls} pl-9`}
                  value={filters.search}
                  onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                  placeholder={hi ? 'छात्र नाम, ID, रोल नंबर या Payment ID खोजें...' : 'Search student, ID, roll, or Payment ID (SS-PAY-...)...'}
                />
              </div>
              <div className="sm:col-span-3">
                <select className={inputCls} value={filters.classId} onChange={(e) => setFilters({ ...filters, classId: e.target.value })}>
                  <option value="">{hi ? 'सभी कक्षाएँ' : 'All Classes'}</option>
                  {classes.map((c) => (
                    <option key={c._id} value={c._id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-3">
                <select className={inputCls} value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
                  <option value="All">{hi ? 'सभी स्थिति' : 'All Status'}</option>
                  <option value="Pending">{hi ? 'लंबित (Pending)' : 'Pending'}</option>
                  <option value="Partial">{hi ? 'आंशिक (Partial)' : 'Partial'}</option>
                  <option value="Overdue">{hi ? 'विलंबित (Overdue)' : 'Overdue Only'}</option>
                  <option value="Paid">{hi ? 'पूर्ण भुगतान (Paid)' : 'Paid'}</option>
                </select>
              </div>
            </div>
          </Card>

          <Card className="overflow-hidden">
            {ledgers.length === 0 ? (
              <EmptyState
                title={hi ? 'कोई शुल्क खाता नहीं मिला' : 'No student fee ledgers yet'}
                description={hi ? "पहले 'कक्षा शुल्क संरचना' में शुल्क योजना बनाएँ, फिर 'छात्र खाते बनाएँ' पर क्लिक करें।" : "Create a Class Fee Plan first, then click 'Generate Class Ledgers'."}
              />
            ) : (
              <div className="ss-table-wrap">
                <table className="ss-table">
                  <thead>
                    <tr>
                      <th>{hi ? 'विद्यार्थी / कक्षा / रोल' : 'Student / Class / Roll'}</th>
                      <th>{hi ? 'कुल / छूट / जमा / बकाया' : 'Fee Summary'}</th>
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
                          {l.remarks && <p className="text-[10px] text-orange-700 mt-0.5 italic">{l.remarks}</p>}
                        </td>
                        <td className="text-xs">
                          <p className="font-bold text-navy-900">
                            ₹{Number(l.netPayable).toLocaleString('en-IN')}
                            {Number(l.discountAmount || 0) > 0 && (
                              <span className="ml-1 text-[10px] font-semibold text-orange-600">
                                (Disc ₹{Number(l.discountAmount).toLocaleString('en-IN')})
                              </span>
                            )}
                          </p>
                          <p className="text-[11px]">
                            <span className="text-emerald-700 font-semibold">Paid: ₹{Number(l.paidAmount).toLocaleString('en-IN')}</span> •{' '}
                            <span className="text-red-700 font-semibold">Due: ₹{Number(l.balanceAmount).toLocaleString('en-IN')}</span>
                          </p>
                          {l.isOverdue && (
                            <p className="text-[10px] font-bold text-rose-600">
                              {hi ? `${l.overdueDays} दिन विलंबित` : `Overdue ${l.overdueDays}d`}
                              {l.suggestedLateFee > 0 ? ` • Suggested Late Fee: ₹${l.suggestedLateFee}` : ''}
                            </p>
                          )}
                        </td>
                        <td className="text-[10px]">
                          <div className="flex flex-wrap gap-1 max-w-[220px]">
                            {(l.installments || []).map((inst: any, idx: number) => (
                              <span
                                key={idx}
                                title={`${inst.label} • Due ${formatDate(inst.dueDate)} • ₹${inst.amount}`}
                                className={`px-1.5 py-0.5 rounded font-bold ${
                                  inst.status === 'Paid'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : inst.isOverdue
                                    ? 'bg-rose-100 text-rose-800'
                                    : inst.status === 'Partial'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                #{idx + 1}: {inst.isOverdue && inst.status !== 'Paid' ? 'Overdue' : inst.status}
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
                            <Button size="sm" variant="outline" title={hi ? 'छात्र शुल्क / छूट बदलें' : 'Adjust Fee / Discount'} onClick={() => openAdjustModal(l)}>
                              <SlidersHorizontal className="w-3.5 h-3.5" /> {hi ? 'संपादित' : 'Adjust'}
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => setDetailTarget(l)}>
                              {hi ? 'रसीदें' : 'Receipts'} ({l.payments?.length || 0})
                            </Button>
                            {l.balanceAmount > 0 && l.studentId?.guardianPhone && (
                              <button type="button" onClick={() => sendDueWa(l)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer">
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

      {/* All Transactions Tab */}
      {tab === 'transactions' && (
        <div className="space-y-4">
          <Card className="p-4">
            <div className="relative max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                className={`${inputCls} pl-9`}
                value={txSearch}
                onChange={(e) => setTxSearch(e.target.value)}
                placeholder={hi ? 'Payment ID, रसीद संख्या, छात्र या UTR खोजें...' : 'Search Payment ID (SS-PAY-...), receipt, student, or UTR...'}
              />
            </div>
          </Card>
          <Card className="overflow-hidden">
            {transactions.length === 0 ? (
              <EmptyState title={hi ? 'अभी कोई भुगतान लेनदेन नहीं है' : 'No payment transactions yet'} />
            ) : (
              <div className="ss-table-wrap">
                <table className="ss-table">
                  <thead>
                    <tr>
                      <th>{hi ? 'यूनिक Payment ID / रसीद' : 'Unique Payment ID / Receipt'}</th>
                      <th>{hi ? 'विद्यार्थी / कक्षा' : 'Student / Class'}</th>
                      <th>{hi ? 'किस्त / माध्यम' : 'Installment / Mode'}</th>
                      <th>{hi ? 'राशि / तिथि' : 'Amount / Date'}</th>
                      <th>{hi ? 'कार्य' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {txPage.pageItems.map((t) => (
                      <tr key={t._id}>
                        <td className="text-xs">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-bold text-orange-700 bg-orange-50 border border-orange-200 px-2 py-0.5 rounded">
                              {t.paymentId}
                            </span>
                            <button type="button" onClick={() => copyText(t.paymentId)} className="text-slate-400 hover:text-orange-600 cursor-pointer" title="Copy Payment ID">
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <p className="text-[10.5px] text-slate-500 mt-0.5">Rcpt: {t.receiptNumber}</p>
                        </td>
                        <td className="text-xs">
                          <p className="font-bold text-navy-900">{t.studentName}</p>
                          <p className="text-[11px] text-slate-500">{t.className} {t.rollNumber ? `(Roll #${t.rollNumber})` : ''} • {t.studentId}</p>
                        </td>
                        <td className="text-xs">
                          <p className="font-semibold text-slate-800">{t.installmentLabel}</p>
                          <p className="text-[11px] text-slate-500">{t.paymentMode}{t.referenceNo ? ` • ${t.referenceNo}` : ''}</p>
                        </td>
                        <td className="text-xs">
                          <p className="font-extrabold text-emerald-700">₹{Number(t.amount).toLocaleString('en-IN')}</p>
                          <p className="text-[11px] text-slate-500">{formatDate(t.paidAt)}{t.recordedByName ? ` • ${t.recordedByName}` : ''}</p>
                        </td>
                        <td>
                          <div className="flex items-center gap-1.5">
                            <Button size="sm" variant="outline" onClick={() => downloadProtectedFile(`/fee-system/ledgers/${t.ledgerId}/receipt/${t._id}/pdf`, `Receipt-${t.receiptNumber}.pdf`)}>
                              <FileDown className="w-3.5 h-3.5" /> PDF
                            </Button>
                            <button
                              type="button"
                              onClick={() => reversePaymentEntry(t.ledgerId, t._id, t.receiptNumber)}
                              title={hi ? 'रसीद रद्द करें' : 'Reverse Payment'}
                              className="p-2 rounded-full border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <Pagination page={txPage.page} totalPages={txPage.totalPages} total={txPage.total} onPageChange={txPage.setPage} />
          </Card>
        </div>
      )}

      {/* Create / Edit Class Fee Structure Modal */}
      <Modal
        open={structModal}
        onClose={() => setStructModal(false)}
        title={
          editingStructId
            ? hi ? 'कक्षा शुल्क संरचना संपादित करें' : 'Edit Class Fee Structure & Installments'
            : hi ? 'कक्षा-वार शुल्क एवं किस्त योजना बनाएँ' : 'Configure Class Fee Structure & Installments'
        }
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={saveStructure} className="space-y-5">
          {/* Basic Class Selection */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label={hi ? 'शैक्षणिक सत्र' : 'Academic Session'} required>
              <select
                className={inputCls}
                required
                disabled={Boolean(editingStructId)}
                value={structForm.sessionId}
                onChange={(e) => setStructForm({ ...structForm, sessionId: e.target.value })}
              >
                {sessions.map((s) => (
                  <option key={s._id} value={s._id}>{s.name}</option>
                ))}
              </select>
            </Field>
            <Field label={hi ? 'कक्षा' : 'Class'} required>
              <select
                className={inputCls}
                required
                disabled={Boolean(editingStructId)}
                value={structForm.classId}
                onChange={(e) => {
                  const cid = e.target.value;
                  const clsName = classes.find((c) => c._id === cid)?.name || '';
                  setStructForm((p) => ({
                    ...p,
                    classId: cid,
                    title: p.title || (clsName ? `${clsName} Annual Fee Plan` : ''),
                  }));
                }}
              >
                <option value="">{hi ? 'कक्षा चुनें' : 'Select Class'}</option>
                {classes.map((c) => (
                  <option key={c._id} value={c._id}>{c.name}</option>
                ))}
              </select>
            </Field>
            <Field label={hi ? 'योजना का नाम' : 'Plan Title'}>
              <input
                className={inputCls}
                value={structForm.title}
                onChange={(e) => setStructForm({ ...structForm, title: e.target.value })}
                placeholder={hi ? 'उदा. कक्षा 10 वार्षिक शुल्क' : 'e.g. Class 10 Annual Fee Plan'}
              />
            </Field>
          </div>

          {/* Quick Total Fee Shortcut */}
          <div className="p-3.5 rounded-xl bg-orange-50/70 border border-orange-200 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex-1">
              <p className="text-xs font-extrabold text-navy-900">{hi ? 'सीधे कुल वार्षिक शुल्क दर्ज करें (वैकल्पिक)' : 'Quick Set Total Annual Fee (Optional)'}</p>
              <p className="text-[11px] text-slate-600">{hi ? 'नीचे अलग-अलग मदों (Fee Heads) में भी फीस बाँट सकते हैं।' : 'Or break it down below into Tuition, Exam, Lab, Library, Sports, etc.'}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <div className="relative w-36">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm font-bold">₹</span>
                <input
                  type="number"
                  min={1}
                  className={`${inputCls} pl-7 py-2`}
                  placeholder="25000"
                  value={quickTotal}
                  onChange={(e) => setQuickTotal(e.target.value)}
                />
              </div>
              <Button type="button" size="sm" variant="navy" onClick={applyQuickTotal}>
                {hi ? 'लागू करें' : 'Apply'}
              </Button>
            </div>
          </div>

          {/* Fee Heads Section (Fixed Grid Layout!) */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-extrabold text-navy-900">
                  {hi ? 'शुल्क मदें (Fee Heads)' : 'Fee Heads'}{' '}
                  <span className="text-orange-600 ml-1">— Total: ₹{totalHeadsAmount.toLocaleString('en-IN')}</span>
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setStructForm((p) => ({ ...p, feeHeads: [...p.feeHeads, { name: '', amount: '' }] }))}
              >
                <Plus className="w-3.5 h-3.5" /> {hi ? 'मद जोड़ें' : 'Add Head'}
              </Button>
            </div>

            {/* Quick preset chips */}
            <div className="flex flex-wrap gap-1.5">
              {PRESET_HEADS.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => addPresetHead(name)}
                  className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 hover:bg-orange-100 text-slate-700 hover:text-orange-800 border border-slate-200 cursor-pointer"
                >
                  + {name}
                </button>
              ))}
            </div>

            {/* Column Headings */}
            <div className="grid grid-cols-12 gap-2 px-1 text-[11px] font-bold text-slate-500 uppercase tracking-wide">
              <div className="col-span-7">{hi ? 'शुल्क का नाम (Head Name)' : 'Fee Head / Category'}</div>
              <div className="col-span-4">{hi ? 'राशि (₹)' : 'Amount (₹)'}</div>
              <div className="col-span-1 text-center" />
            </div>

            {structForm.feeHeads.map((h, i) => (
              <div key={i} className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-7">
                  <input
                    className={inputCls}
                    placeholder={hi ? 'जैसे: ट्यूशन फीस, परीक्षा शुल्क...' : 'e.g. Tuition Fee, Exam Fee...'}
                    value={h.name}
                    onChange={(e) => {
                      const a = [...structForm.feeHeads];
                      a[i] = { ...a[i], name: e.target.value };
                      setStructForm({ ...structForm, feeHeads: a });
                    }}
                  />
                </div>
                <div className="col-span-4">
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">₹</span>
                    <input
                      type="number"
                      min={0}
                      className={`${inputCls} pl-7`}
                      placeholder="0"
                      value={h.amount}
                      onChange={(e) => {
                        const a = [...structForm.feeHeads];
                        a[i] = { ...a[i], amount: e.target.value };
                        setStructForm({ ...structForm, feeHeads: a });
                      }}
                    />
                  </div>
                </div>
                <div className="col-span-1 flex justify-center">
                  <button
                    type="button"
                    disabled={structForm.feeHeads.length <= 1}
                    onClick={() => setStructForm((p) => ({ ...p, feeHeads: p.feeHeads.filter((_, idx) => idx !== i) }))}
                    className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 disabled:opacity-30 cursor-pointer"
                    title="Remove"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Installments Section */}
          <div className="space-y-2.5 pt-3 border-t border-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-extrabold text-navy-900">
                  {hi ? 'किस्त योजना (Installment Plan)' : 'Installment Plan'}
                </p>
                <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[11px]">
                  <span className="text-slate-600">
                    {hi ? 'किस्त योग:' : 'Installments Sum:'}{' '}
                    <strong>₹{totalInstallmentsAmount.toLocaleString('en-IN')}</strong>
                  </span>
                  {totalHeadsAmount > 0 && installmentDiff === 0 ? (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                      ✓ {hi ? 'कुल शुल्क से मेल खाता है' : 'Matches Annual Fee'}
                    </span>
                  ) : totalHeadsAmount > 0 ? (
                    <button
                      type="button"
                      onClick={matchInstallmentsToTotal}
                      className="px-2 py-0.5 rounded-full bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold cursor-pointer"
                    >
                      ⚠ {hi ? `अंतर: ₹${Math.abs(installmentDiff).toLocaleString('en-IN')} • Auto-balance` : `Diff: ₹${Math.abs(installmentDiff).toLocaleString('en-IN')} • Auto-balance`}
                    </button>
                  ) : null}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[1, 2, 3, 4].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => autoSplitInstallments(n)}
                    className="px-2.5 py-1 rounded-lg bg-orange-50 hover:bg-orange-100 text-orange-700 text-[11px] font-bold border border-orange-200 cursor-pointer"
                  >
                    Split {n}×
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setStructForm((p) => ({
                      ...p,
                      installments: [
                        ...p.installments,
                        {
                          label: `Installment ${p.installments.length + 1}`,
                          dueDate: new Date().toISOString().slice(0, 10),
                          amount: '',
                        },
                      ],
                    }))
                  }
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold border border-slate-200 cursor-pointer"
                >
                  + Add
                </button>
              </div>
            </div>

            <div className="grid grid-cols-12 gap-2 px-1 text-[11px] font-bold text-slate-500 uppercase tracking-wide">
              <div className="col-span-4">{hi ? 'किस्त नाम' : 'Installment Label'}</div>
              <div className="col-span-4">{hi ? 'देय तिथि' : 'Due Date'}</div>
              <div className="col-span-3">{hi ? 'राशि (₹)' : 'Amount (₹)'}</div>
              <div className="col-span-1" />
            </div>

            {structForm.installments.map((inst, i) => (
              <div key={i} className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-4">
                  <input
                    className={inputCls}
                    value={inst.label}
                    placeholder="Installment 1"
                    onChange={(e) => {
                      const a = [...structForm.installments];
                      a[i] = { ...a[i], label: e.target.value };
                      setStructForm({ ...structForm, installments: a });
                    }}
                  />
                </div>
                <div className="col-span-4">
                  <input
                    type="date"
                    className={inputCls}
                    value={inst.dueDate}
                    onChange={(e) => {
                      const a = [...structForm.installments];
                      a[i] = { ...a[i], dueDate: e.target.value };
                      setStructForm({ ...structForm, installments: a });
                    }}
                  />
                </div>
                <div className="col-span-3">
                  <input
                    type="number"
                    min={1}
                    className={inputCls}
                    placeholder="0"
                    value={inst.amount}
                    onChange={(e) => {
                      const a = [...structForm.installments];
                      a[i] = { ...a[i], amount: e.target.value };
                      setStructForm({ ...structForm, installments: a });
                    }}
                  />
                </div>
                <div className="col-span-1 flex justify-center">
                  <button
                    type="button"
                    disabled={structForm.installments.length <= 1}
                    onClick={() => setStructForm((p) => ({ ...p, installments: p.installments.filter((_, idx) => idx !== i) }))}
                    className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 disabled:opacity-30 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Late Fee & Remarks */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-200">
            <Field label={hi ? 'विलंब शुल्क (₹/दिन)' : 'Late Fee (₹/day)'} hint={hi ? 'देय तिथि के बाद प्रतिदिन' : 'Optional overdue penalty rate'}>
              <input
                type="number"
                min={0}
                className={inputCls}
                value={structForm.lateFeePerDay}
                onChange={(e) => setStructForm({ ...structForm, lateFeePerDay: e.target.value })}
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label={hi ? 'टिप्पणी (Remarks)' : 'Remarks / Notes'}>
                <input
                  className={inputCls}
                  value={structForm.remarks}
                  onChange={(e) => setStructForm({ ...structForm, remarks: e.target.value })}
                  placeholder={hi ? 'जैसे: RTE छात्रों को शुल्क छूट लागू' : 'e.g. RTE students eligible for 100% concession'}
                />
              </Field>
            </div>
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-blue-50/70 border border-blue-200 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              className="mt-0.5 accent-orange-600"
              checked={structForm.syncExistingLedgers}
              onChange={(e) => setStructForm({ ...structForm, syncExistingLedgers: e.target.checked })}
            />
            <span>
              <strong className="text-navy-900">
                {hi ? 'मौजूदा छात्र शुल्क खातों में भी यह बदलाव लागू करें' : 'Sync changes to existing student fee ledgers for this class'}
              </strong>
              <span className="block text-[11px] text-slate-500 mt-0.5">
                {hi ? 'पहले से जमा की गई रसीदें और व्यक्तिगत छूट (discounts) सुरक्षित रहेंगी।' : 'Recorded payments & individual student discounts are safely preserved.'}
              </span>
            </span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setStructModal(false)}>
              {hi ? 'रद्द करें' : 'Cancel'}
            </Button>
            <Button type="submit" size="sm" disabled={structSaving}>
              {structSaving
                ? hi ? 'सहेजा जा रहा है...' : 'Saving...'
                : editingStructId
                ? hi ? 'अपडेट सहेजें' : 'Update Fee Plan'
                : hi ? 'कक्षा शुल्क सहेजें' : 'Save Class Fee Plan'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Collect Payment Modal */}
      <Modal
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title={`${hi ? 'शुल्क जमा करें' : 'Collect Fee'} — ${payTarget?.studentId?.fullName || ''}`}
        maxWidthClass="max-w-md"
      >
        {payTarget && (
          <form onSubmit={submitPayment} className="space-y-3">
            <div className="p-3 rounded-xl bg-orange-50 border border-orange-200 text-xs space-y-1">
              <p>
                <strong>Total:</strong> ₹{Number(payTarget.netPayable).toLocaleString('en-IN')} •{' '}
                <strong>Paid:</strong> ₹{Number(payTarget.paidAmount).toLocaleString('en-IN')} •{' '}
                <strong className="text-red-700">Balance: ₹{Number(payTarget.balanceAmount).toLocaleString('en-IN')}</strong>
              </p>
              {payTarget.isOverdue && payTarget.suggestedLateFee > 0 && (
                <p className="text-rose-700 font-semibold">
                  ⚠ {payTarget.overdueDays}d overdue • Suggested late fee: ₹{payTarget.suggestedLateFee} (rate ₹{payTarget.lateFeePerDay}/day)
                </p>
              )}
            </div>
            <Field label={hi ? 'किस्त' : 'Installment'}>
              <select
                className={inputCls}
                value={payForm.installmentLabel}
                onChange={(e) => {
                  const picked = (payTarget.installments || []).find((i: any) => i.label === e.target.value);
                  setPayForm({
                    ...payForm,
                    installmentLabel: e.target.value,
                    amount: picked ? String(Math.max(0, picked.amount - (picked.paidAmount || 0))) : payForm.amount,
                  });
                }}
              >
                {(payTarget.installments || [])
                  .filter((i: any) => i.status !== 'Paid')
                  .map((i: any) => (
                    <option key={i.label} value={i.label}>
                      {i.label} (Due ₹{Math.max(0, i.amount - (i.paidAmount || 0))})
                    </option>
                  ))}
                <option value="General">{hi ? 'सामान्य / कस्टम राशि' : 'General / Custom Amount'}</option>
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={hi ? 'राशि (₹)' : 'Amount (₹)'} required>
                <input
                  type="number"
                  min={1}
                  max={payTarget.balanceAmount}
                  className={inputCls}
                  required
                  value={payForm.amount}
                  onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                />
              </Field>
              <Field label={hi ? 'माध्यम' : 'Payment Mode'}>
                <select className={inputCls} value={payForm.paymentMode} onChange={(e) => setPayForm({ ...payForm, paymentMode: e.target.value })}>
                  <option>Cash</option>
                  <option>UPI</option>
                  <option>Bank Transfer</option>
                  <option>Cheque</option>
                  <option>Online</option>
                </select>
              </Field>
            </div>
            <Field label={hi ? 'लेनदेन / UTR संदर्भ' : 'Transaction / UTR Ref (optional)'}>
              <input className={inputCls} value={payForm.referenceNo} onChange={(e) => setPayForm({ ...payForm, referenceNo: e.target.value })} />
            </Field>
            <Field label={hi ? 'टिप्पणी (वैकल्पिक)' : 'Remarks (optional)'}>
              <input className={inputCls} value={payForm.remarks} onChange={(e) => setPayForm({ ...payForm, remarks: e.target.value })} />
            </Field>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setPayTarget(null)}>
                {hi ? 'रद्द करें' : 'Cancel'}
              </Button>
              <Button type="submit" size="sm" variant="success" disabled={paySaving}>
                {paySaving ? (hi ? 'सहेजा जा रहा...' : 'Saving...') : (hi ? 'भुगतान दर्ज करें' : 'Record Payment')}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Adjust Individual Student Fee / Discount Modal */}
      <Modal
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title={`${hi ? 'छात्र शुल्क / छूट बदलें' : 'Adjust Student Fee / Scholarship'} — ${adjustTarget?.studentId?.fullName || ''}`}
        maxWidthClass="max-w-md"
      >
        {adjustTarget && (() => {
          const tf = Math.max(0, Math.round(Number(adjustForm.totalFee) || 0));
          const disc = Math.min(tf, Math.max(0, Math.round(Number(adjustForm.discountAmount) || 0)));
          const net = Math.max(0, tf - disc);
          const paid = Number(adjustTarget.paidAmount || 0);
          const nextBal = net - paid;
          return (
            <form onSubmit={submitAdjustment} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Field label={hi ? 'कुल शुल्क (₹)' : 'Total Fee (₹)'} required>
                  <input
                    type="number"
                    min={0}
                    className={inputCls}
                    required
                    value={adjustForm.totalFee}
                    onChange={(e) => setAdjustForm({ ...adjustForm, totalFee: e.target.value })}
                  />
                </Field>
                <Field label={hi ? 'छूट / छात्रवृत्ति (₹)' : 'Discount / Concession (₹)'}>
                  <input
                    type="number"
                    min={0}
                    max={tf}
                    className={inputCls}
                    value={adjustForm.discountAmount}
                    onChange={(e) => setAdjustForm({ ...adjustForm, discountAmount: e.target.value })}
                  />
                </Field>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[0, 10, 25, 50, 100].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setAdjustForm((p) => ({ ...p, discountAmount: String(Math.round((tf * pct) / 100)) }))}
                    className="px-2.5 py-1 rounded-full bg-orange-50 hover:bg-orange-100 text-orange-800 border border-orange-200 text-[11px] font-bold cursor-pointer"
                  >
                    {pct === 100 ? '100% Free / RTE' : `${pct}% Off`}
                  </button>
                ))}
              </div>

              <Field label={hi ? 'विलंब शुल्क दर (₹/दिन)' : 'Late Fee Rate (₹/day)'}>
                <input
                  type="number"
                  min={0}
                  className={inputCls}
                  value={adjustForm.lateFeePerDay}
                  onChange={(e) => setAdjustForm({ ...adjustForm, lateFeePerDay: e.target.value })}
                />
              </Field>

              <Field label={hi ? 'कारण / टिप्पणी' : 'Reason / Remarks'}>
                <input
                  className={inputCls}
                  value={adjustForm.remarks}
                  onChange={(e) => setAdjustForm({ ...adjustForm, remarks: e.target.value })}
                  placeholder={hi ? 'जैसे: भाई-बहन छूट, मेरिट स्कॉलरशिप' : 'e.g. Sibling concession, Merit scholarship, RTE'}
                />
              </Field>

              <div className={`p-3 rounded-xl border text-xs space-y-1 ${nextBal < 0 ? 'bg-rose-50 border-rose-200 text-rose-800' : 'bg-slate-50 border-slate-200 text-slate-700'}`}>
                <div className="flex justify-between"><span>{hi ? 'शुद्ध देय राशि (Net Payable)' : 'Net Payable'}</span><strong>₹{net.toLocaleString('en-IN')}</strong></div>
                <div className="flex justify-between"><span>{hi ? 'पहले से जमा' : 'Already Paid'}</span><strong>₹{paid.toLocaleString('en-IN')}</strong></div>
                <div className="flex justify-between border-t border-slate-200 pt-1">
                  <span>{hi ? 'नया बकाया (New Balance)' : 'New Balance'}</span>
                  <strong>₹{nextBal.toLocaleString('en-IN')}</strong>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setAdjustTarget(null)}>{hi ? 'रद्द करें' : 'Cancel'}</Button>
                <Button type="submit" size="sm" disabled={adjustSaving || nextBal < 0}>
                  {adjustSaving ? (hi ? 'सहेजा जा रहा...' : 'Saving...') : (hi ? 'बदलाव सहेजें' : 'Save Adjustment')}
                </Button>
              </div>
            </form>
          );
        })()}
      </Modal>

      {/* Receipts History Modal */}
      <Modal
        open={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        title={`${hi ? 'भुगतान रसीदें' : 'Payment Receipts'} — ${detailTarget?.studentId?.fullName || ''}`}
        maxWidthClass="max-w-lg"
      >
        {detailTarget && (
          <div className="space-y-4">
            {(detailTarget.feeHeads || []).length > 0 && (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                <p className="font-bold text-navy-900 mb-1">{hi ? 'शुल्क विवरण' : 'Fee Heads Breakdown'}</p>
                {detailTarget.feeHeads.map((h: any, i: number) => (
                  <div key={i} className="flex justify-between">
                    <span className="text-slate-600">{h.name}</span>
                    <strong>₹{Number(h.amount || 0).toLocaleString('en-IN')}</strong>
                  </div>
                ))}
              </div>
            )}

            {(detailTarget.payments || []).length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-6">{hi ? 'अभी कोई भुगतान दर्ज नहीं है।' : 'No payments recorded yet.'}</p>
            ) : (
              <div className="space-y-2">
                {detailTarget.payments.map((p: any) => (
                  <div key={p._id} className="p-3 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-bold text-navy-900">₹{Number(p.amount).toLocaleString('en-IN')} — {p.installmentLabel}</p>
                      <p className="text-[11px] font-mono font-semibold text-orange-700 mt-0.5 flex items-center gap-1">
                        {p.paymentId || p.receiptNumber}
                        <button type="button" onClick={() => copyText(p.paymentId || p.receiptNumber)} className="text-slate-400 hover:text-orange-600 cursor-pointer" title="Copy Payment ID">
                          <Copy className="w-3 h-3" />
                        </button>
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {p.receiptNumber} • {p.paymentMode}{p.referenceNo ? ` (${p.referenceNo})` : ''} • {formatDate(p.paidAt)}
                      </p>
                      {p.remarks && <p className="text-[10px] text-slate-500 italic">{p.remarks}</p>}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button size="sm" variant="outline" onClick={() => downloadProtectedFile(`/fee-system/ledgers/${detailTarget._id}/receipt/${p._id}/pdf`, `Receipt-${p.receiptNumber}.pdf`)}>
                        <FileDown className="w-3.5 h-3.5" /> PDF
                      </Button>
                      <button
                        type="button"
                        onClick={() => reversePaymentEntry(detailTarget._id, p._id, p.receiptNumber)}
                        title={hi ? 'रसीद रद्द करें' : 'Reverse / Undo Payment'}
                        className="p-2 rounded-full border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Verify Payment ID Modal */}
      <Modal
        open={verifyOpen}
        onClose={() => setVerifyOpen(false)}
        title={hi ? 'Payment ID सत्यापन (Fee & Library)' : 'Verify Unique Payment ID (Fee & Library)'}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleVerifyPayment} className="space-y-4">
          <p className="text-xs text-slate-600">
            {hi
              ? 'कोई भी Fee Payment ID (SS-PAY-...), Receipt No (SS-FEE-...) या Library Penalty Payment ID (SS-LIBPAY-...) दर्ज कर तुरंत सत्यापित करें।'
              : 'Enter any Fee Payment ID (SS-PAY-...), Receipt No (SS-FEE-...), or Library Fine Payment ID (SS-LIBPAY-...) to verify authenticity.'}
          </p>
          <div className="flex gap-2">
            <input
              className={`${inputCls} font-mono uppercase`}
              placeholder="SS-PAY-20261228-XXXXXX"
              value={verifyCode}
              onChange={(e) => setVerifyCode(e.target.value)}
            />
            <Button type="submit" size="sm" disabled={verifyLoading}>
              {verifyLoading ? '...' : hi ? 'जाँचें' : 'Verify'}
            </Button>
          </div>
          {verifyError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              {verifyError}
            </div>
          )}
          {verifyResult && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 font-extrabold text-emerald-800">
                  <ShieldCheck className="w-4 h-4" /> {hi ? 'सत्यापित भुगतान ✓' : 'VERIFIED PAYMENT ✓'}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-white text-emerald-700 font-bold border border-emerald-200 text-[10px] uppercase">
                  {verifyResult.type === 'library_fine' ? 'Library Fine' : 'School Fee'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11.5px]">
                <span className="text-slate-600">Payment ID:</span>
                <strong className="font-mono text-navy-900">{verifyResult.paymentId}</strong>
                <span className="text-slate-600">Receipt No:</span>
                <strong className="text-navy-900">{verifyResult.receiptNumber}</strong>
                <span className="text-slate-600">Student:</span>
                <strong className="text-navy-900">{verifyResult.studentName} ({verifyResult.className})</strong>
                <span className="text-slate-600">Amount:</span>
                <strong className="text-emerald-800">₹{Number(verifyResult.amount).toLocaleString('en-IN')}</strong>
                <span className="text-slate-600">Toward:</span>
                <strong className="text-navy-900">{verifyResult.installmentLabel}</strong>
                <span className="text-slate-600">Mode / Date:</span>
                <strong className="text-navy-900">{verifyResult.paymentMode} • {formatDate(verifyResult.paidAt)}</strong>
                <span className="text-slate-600">Recorded By:</span>
                <strong className="text-navy-900">{verifyResult.recordedByName}</strong>
              </div>
              {verifyResult.type === 'fee' && verifyResult.ledgerId && (
                <div className="pt-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => downloadProtectedFile(`/fee-system/ledgers/${verifyResult.ledgerId}/receipt/${verifyResult.paymentObjectId}/pdf`, `Receipt-${verifyResult.receiptNumber}.pdf`)}
                  >
                    <FileDown className="w-3.5 h-3.5" /> {hi ? 'रसीद PDF डाउनलोड करें' : 'Download Receipt PDF'}
                  </Button>
                </div>
              )}
            </div>
          )}
        </form>
      </Modal>

      <HistoryModal open={historyOpen} onClose={() => setHistoryOpen(false)} entityType="FeeLedger" title={hi ? 'शुल्क लेनदेन इतिहास' : 'Fee Payments History'} />
    </div>
  );
};
