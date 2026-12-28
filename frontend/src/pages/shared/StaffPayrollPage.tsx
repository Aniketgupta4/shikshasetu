import React, { useEffect, useState, useCallback } from 'react';
import {
  Users,
  CalendarCheck,
  Wallet,
  FileDown,
  CheckCircle2,
  Pencil,
  Trash2,
  Sparkles,
  CheckCheck,
  Clock,
  IndianRupee,
} from 'lucide-react';
import { api, getApiError } from '../../services/api';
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
  EmptyState,
  inputCls,
} from '../../components/ui';
import { formatDate, todayISO, downloadProtectedFile } from '../../utils/format';

export const StaffPayrollPage: React.FC = () => {
  const { lang } = useLanguage();
  const hi = lang === 'hi';
  const toast = useToast();

  const [tab, setTab] = useState<'attendance' | 'payroll' | 'profiles'>('attendance');
  const [attDate, setAttDate] = useState(todayISO());
  const [attRows, setAttRows] = useState<any[]>([]);
  const [attSaving, setAttSaving] = useState(false);

  const [month, setMonth] = useState(todayISO().slice(0, 7));
  const [workingDays, setWorkingDays] = useState('26');
  const [applyDeduction, setApplyDeduction] = useState(true);
  const [payrolls, setPayrolls] = useState<any[]>([]);
  const [payrollSummary, setPayrollSummary] = useState<any>({});
  const [generating, setGenerating] = useState(false);

  const [staffList, setStaffList] = useState<any[]>([]);
  const [profileTarget, setProfileTarget] = useState<any | null>(null);
  const [profileForm, setProfileForm] = useState({ monthlySalary: '', designation: '' });

  const [editPayroll, setEditPayroll] = useState<any | null>(null);
  const [editForm, setEditForm] = useState({
    baseSalary: '',
    allowances: '',
    deductions: '',
    attendanceDeduction: '',
    remarks: '',
    saveAsDefaultSalary: true,
  });

  const [payTarget, setPayTarget] = useState<any | null>(null);
  const [payForm, setPayForm] = useState({ paymentMode: 'Bank Transfer', referenceNo: '', remarks: '' });
  const [paying, setPaying] = useState(false);

  const loadAttendance = useCallback(async () => {
    try {
      const { data } = await api.get('/staff-payroll/attendance', { params: { date: attDate } });
      setAttRows(data.data?.rows || []);
    } catch (err) {
      toast.error(getApiError(err));
    }
  }, [attDate, toast]);

  const loadPayroll = useCallback(async () => {
    try {
      const { data } = await api.get('/staff-payroll/payroll', { params: { month } });
      setPayrolls(data.data?.items || []);
      setPayrollSummary(data.data?.summary || {});
    } catch (err) {
      toast.error(getApiError(err));
    }
  }, [month, toast]);

  const loadStaff = useCallback(async () => {
    try {
      const { data } = await api.get('/staff-payroll/staff');
      setStaffList(data.data || []);
    } catch (err) {
      toast.error(getApiError(err));
    }
  }, [toast]);

  useEffect(() => {
    if (tab === 'attendance') loadAttendance();
    if (tab === 'payroll') loadPayroll();
    if (tab === 'profiles') loadStaff();
  }, [tab, loadAttendance, loadPayroll, loadStaff]);

  const saveAttendance = async () => {
    if (!attRows.length) return;
    setAttSaving(true);
    try {
      const { data } = await api.post('/staff-payroll/attendance', {
        date: attDate,
        records: attRows.map((r) => ({
          userId: r.userId,
          status: r.status,
          checkInTime: r.checkInTime,
          remarks: r.remarks,
        })),
      });
      toast.success(data.message);
      loadAttendance();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setAttSaving(false);
    }
  };

  const generatePayroll = async () => {
    setGenerating(true);
    try {
      const { data } = await api.post('/staff-payroll/payroll/generate', {
        month,
        workingDays: Number(workingDays) || 26,
        applyAbsenceDeduction: applyDeduction,
      });
      toast.success(data.message);
      loadPayroll();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setGenerating(false);
    }
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileTarget) return;
    try {
      await api.patch(`/staff-payroll/staff/${profileTarget._id}`, {
        monthlySalary: Number(profileForm.monthlySalary || 0),
        designation: profileForm.designation,
      });
      toast.success(hi ? 'वेतन प्रोफ़ाइल सहेजी गई।' : 'Salary profile updated.');
      setProfileTarget(null);
      loadStaff();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const savePayrollEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editPayroll) return;
    try {
      await api.patch(`/staff-payroll/payroll/${editPayroll._id}`, {
        baseSalary: Number(editForm.baseSalary || 0),
        allowances: Number(editForm.allowances || 0),
        deductions: Number(editForm.deductions || 0),
        attendanceDeduction: Number(editForm.attendanceDeduction || 0),
        remarks: editForm.remarks,
        saveAsDefaultSalary: editForm.saveAsDefaultSalary,
      });
      toast.success(hi ? 'पेरोल अपडेट किया गया।' : 'Payroll updated.');
      setEditPayroll(null);
      loadPayroll();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const confirmPay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    setPaying(true);
    try {
      const { data } = await api.patch(`/staff-payroll/payroll/${payTarget._id}/pay`, payForm);
      toast.success(data.message);
      setPayTarget(null);
      loadPayroll();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setPaying(false);
    }
  };

  const deletePayroll = async (id: string) => {
    if (!confirm(hi ? 'यह पेरोल रिकॉर्ड हटाएँ?' : 'Delete this payroll record?')) return;
    try {
      await api.delete(`/staff-payroll/payroll/${id}`);
      toast.success(hi ? 'रिकॉर्ड हटाया गया।' : 'Deleted.');
      loadPayroll();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={hi ? 'स्टाफ उपस्थिति एवं वेतन / पेरोल' : 'Staff Attendance & Payroll'}
        subtitle={
          hi
            ? 'शिक्षक, लाइब्रेरियन और अकाउंटेंट की दैनिक उपस्थिति दर्ज करें और मासिक सैलरी स्लिप PDF जारी करें'
            : 'Track daily attendance for Teachers, Librarian & Accountant and generate monthly Salary Slips (PDF) with unique Payment IDs'
        }
      />

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        <button type="button" onClick={() => setTab('attendance')} className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 ${tab === 'attendance' ? 'bg-orange-600 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-orange-50'}`}>
          <CalendarCheck className="w-3.5 h-3.5" /> {hi ? 'दैनिक उपस्थिति' : 'Daily Attendance'}
        </button>
        <button type="button" onClick={() => setTab('payroll')} className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 ${tab === 'payroll' ? 'bg-orange-600 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-orange-50'}`}>
          <Wallet className="w-3.5 h-3.5" /> {hi ? 'मासिक वेतन व स्लिप' : 'Monthly Payroll & Slips'}
        </button>
        <button type="button" onClick={() => setTab('profiles')} className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 ${tab === 'profiles' ? 'bg-orange-600 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-orange-50'}`}>
          <Users className="w-3.5 h-3.5" /> {hi ? 'वेतन सेटअप' : 'Base Salary Setup'}
        </button>
      </div>

      {/* TAB 1: DAILY STAFF ATTENDANCE */}
      {tab === 'attendance' && (
        <div className="space-y-4">
          <Card className="p-4 flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap items-end gap-3">
              <Field label={hi ? 'तिथि चुनें' : 'Select Date'}>
                <input type="date" className={inputCls} value={attDate} onChange={(e) => setAttDate(e.target.value)} />
              </Field>
              <Button size="sm" variant="outline" onClick={() => setAttRows((prev) => prev.map((r) => ({ ...r, status: 'Present' })))}>
                <CheckCheck className="w-4 h-4 text-emerald-600" /> {hi ? 'सभी उपस्थित' : 'Mark All Present'}
              </Button>
            </div>
            <Button size="sm" variant="success" disabled={attSaving || !attRows.length} onClick={saveAttendance}>
              {attSaving ? (hi ? 'सहेजा जा रहा...' : 'Saving...') : (hi ? 'उपस्थिति सहेजें' : 'Save Staff Attendance')}
            </Button>
          </Card>

          <Card className="overflow-hidden">
            {attRows.length === 0 ? (
              <EmptyState title={hi ? 'कोई सक्रिय स्टाफ सदस्य नहीं मिला' : 'No active staff members found'} />
            ) : (
              <div className="ss-table-wrap">
                <table className="ss-table">
                  <thead>
                    <tr>
                      <th>{hi ? 'स्टाफ नाम' : 'Staff Member'}</th>
                      <th>{hi ? 'भूमिका' : 'Role'}</th>
                      <th>{hi ? 'स्थिति' : 'Status'}</th>
                      <th>{hi ? 'टिप्पणी' : 'Remarks'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {attRows.map((r, i) => (
                      <tr key={r.userId}>
                        <td className="text-xs">
                          <p className="font-bold text-navy-900">{r.name}</p>
                          <p className="text-[11px] text-slate-500">{r.designation || r.email}</p>
                        </td>
                        <td className="text-xs uppercase font-bold text-orange-700">{r.role}</td>
                        <td>
                          <div className="flex flex-wrap gap-1.5">
                            {(['Present', 'Half Day', 'Absent', 'Leave'] as const).map((st) => {
                              const active = r.status === st;
                              const activeCls =
                                st === 'Present'
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : st === 'Half Day'
                                  ? 'bg-blue-600 text-white border-blue-600'
                                  : st === 'Absent'
                                  ? 'bg-red-600 text-white border-red-600'
                                  : 'bg-amber-500 text-white border-amber-500';
                              return (
                                <button
                                  key={st}
                                  type="button"
                                  onClick={() => {
                                    const next = [...attRows];
                                    next[i] = { ...next[i], status: st };
                                    setAttRows(next);
                                  }}
                                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold border cursor-pointer ${active ? activeCls : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'}`}
                                >
                                  {st}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                        <td>
                          <input
                            className={`${inputCls} py-1.5 text-xs`}
                            placeholder={hi ? 'वैकल्पिक टिप्पणी...' : 'Optional remark...'}
                            value={r.remarks || ''}
                            onChange={(e) => {
                              const next = [...attRows];
                              next[i] = { ...next[i], remarks: e.target.value };
                              setAttRows(next);
                            }}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* TAB 2: MONTHLY PAYROLL & SALARY SLIPS */}
      {tab === 'payroll' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label={hi ? 'कुल वेतन' : 'Total Net Payroll'} value={`₹${Number(payrollSummary.totalNet || 0).toLocaleString('en-IN')}`} icon={<IndianRupee className="w-5 h-5" />} accent="navy" />
            <StatCard label={hi ? 'भुगतान किया गया' : 'Disbursed (Paid)'} value={`₹${Number(payrollSummary.totalPaid || 0).toLocaleString('en-IN')}`} icon={<CheckCircle2 className="w-5 h-5" />} accent="emerald" />
            <StatCard label={hi ? 'लंबित वेतन' : 'Pending Payout'} value={`₹${Number(payrollSummary.totalPending || 0).toLocaleString('en-IN')}`} icon={<Clock className="w-5 h-5" />} accent="amber" />
            <StatCard label={hi ? 'वेतन स्लिप' : 'Paid / Draft'} value={`${payrollSummary.paidCount || 0} / ${payrollSummary.draftCount || 0}`} icon={<Wallet className="w-5 h-5" />} accent="blue" />
          </div>

          <Card className="p-4 flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap items-end gap-3">
              <Field label={hi ? 'माह (Month)' : 'Payroll Month'}>
                <input type="month" className={inputCls} value={month} onChange={(e) => setMonth(e.target.value)} />
              </Field>
              <Field label={hi ? 'कार्य दिवस' : 'Working Days'}>
                <input type="number" min={1} max={31} className={`${inputCls} w-28`} value={workingDays} onChange={(e) => setWorkingDays(e.target.value)} />
              </Field>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 pb-2.5 cursor-pointer">
                <input type="checkbox" className="accent-orange-600" checked={applyDeduction} onChange={(e) => setApplyDeduction(e.target.checked)} />
                {hi ? 'अनुपस्थिति कटौती लागू करें' : 'Auto-deduct Absences'}
              </label>
            </div>
            <Button size="sm" disabled={generating} onClick={generatePayroll}>
              <Sparkles className="w-4 h-4" /> {generating ? (hi ? 'बना रहा है...' : 'Generating...') : (hi ? 'मासिक पेरोल बनाएँ' : 'Generate / Refresh Payroll')}
            </Button>
          </Card>

          <Card className="overflow-hidden">
            {payrolls.length === 0 ? (
              <EmptyState title={hi ? 'इस माह का पेरोल अभी नहीं बना है' : `No payroll generated for ${month} yet`} description="Set Base Salaries in 'Base Salary Setup', then click 'Generate / Refresh Payroll'." />
            ) : (
              <div className="ss-table-wrap">
                <table className="ss-table">
                  <thead>
                    <tr>
                      <th>{hi ? 'स्टाफ / पद' : 'Staff / Role'}</th>
                      <th>{hi ? 'उपस्थिति (P/HD/A/L)' : 'Attendance'}</th>
                      <th>{hi ? 'मूल / भत्ता / कटौती' : 'Salary Breakdown'}</th>
                      <th>{hi ? 'शुद्ध वेतन' : 'Net Payable'}</th>
                      <th>{hi ? 'स्थिति' : 'Status'}</th>
                      <th>{hi ? 'कार्य' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payrolls.map((p) => (
                      <tr key={p._id}>
                        <td className="text-xs">
                          <p className="font-bold text-navy-900">{p.staffName}</p>
                          <p className="text-[11px] uppercase text-orange-700 font-semibold">{p.staffRole} {p.designation ? `• ${p.designation}` : ''}</p>
                        </td>
                        <td className="text-xs">
                          <span className="text-emerald-700 font-bold">P:{p.presentDays}</span> •{' '}
                          <span className="text-blue-700 font-bold">HD:{p.halfDays}</span> •{' '}
                          <span className="text-red-700 font-bold">A:{p.absentDays}</span> •{' '}
                          <span className="text-amber-700 font-bold">L:{p.leaveDays}</span>
                        </td>
                        <td className="text-xs">
                          <p>Base: <strong>₹{Number(p.baseSalary).toLocaleString('en-IN')}</strong></p>
                          <p className="text-[11px] text-slate-500">
                            +₹{p.allowances || 0} / -₹{(p.deductions || 0) + (p.attendanceDeduction || 0)}
                          </p>
                        </td>
                        <td className="text-sm font-extrabold text-navy-900">₹{Number(p.netSalary).toLocaleString('en-IN')}</td>
                        <td className="text-xs">
                          <StatusBadge status={p.status} />
                          {p.paymentId && <p className="text-[10px] font-mono text-orange-700 font-bold mt-0.5">{p.paymentId}</p>}
                          {p.paidAt && <p className="text-[10px] text-slate-500">{formatDate(p.paidAt)}</p>}
                        </td>
                        <td>
                          <div className="flex flex-wrap gap-1.5">
                            {p.status !== 'Paid' && (
                              <>
                                <Button
                                  size="sm"
                                  variant="success"
                                  onClick={() => {
                                    setPayTarget(p);
                                    setPayForm({ paymentMode: 'Bank Transfer', referenceNo: '', remarks: '' });
                                  }}
                                >
                                  {hi ? 'भुगतान करें' : 'Mark Paid'}
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setEditPayroll(p);
                                    setEditForm({
                                      baseSalary: String(p.baseSalary ?? 0),
                                      allowances: String(p.allowances ?? 0),
                                      deductions: String(p.deductions ?? 0),
                                      attendanceDeduction: String(p.attendanceDeduction ?? 0),
                                      remarks: p.remarks || '',
                                      saveAsDefaultSalary: true,
                                    });
                                  }}
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </Button>
                              </>
                            )}
                            <Button size="sm" variant="outline" onClick={() => downloadProtectedFile(`/staff-payroll/payroll/${p._id}/slip-pdf`, `SalarySlip_${p.staffName}_${p.month}.pdf`)}>
                              <FileDown className="w-3.5 h-3.5" /> PDF
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => deletePayroll(p._id)}>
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
          </Card>
        </div>
      )}

      {/* TAB 3: BASE SALARY PROFILES */}
      {tab === 'profiles' && (
        <Card className="overflow-hidden">
          {staffList.length === 0 ? (
            <EmptyState title={hi ? 'कोई स्टाफ सदस्य नहीं मिला' : 'No staff members found'} />
          ) : (
            <div className="ss-table-wrap">
              <table className="ss-table">
                <thead>
                  <tr>
                    <th>{hi ? 'नाम' : 'Name'}</th>
                    <th>{hi ? 'भूमिका / पद' : 'Role / Designation'}</th>
                    <th>{hi ? 'संपर्क' : 'Contact'}</th>
                    <th>{hi ? 'मासिक मूल वेतन' : 'Default Monthly Salary'}</th>
                    <th>{hi ? 'कार्य' : 'Action'}</th>
                  </tr>
                </thead>
                <tbody>
                  {staffList.map((s) => (
                    <tr key={s._id}>
                      <td className="text-xs font-bold text-navy-900">{s.name}</td>
                      <td className="text-xs">
                        <span className="uppercase font-bold text-orange-700">{s.role}</span>
                        {s.designation && <span className="block text-[11px] text-slate-500">{s.designation}</span>}
                      </td>
                      <td className="text-xs text-slate-600">{s.email}<br />{s.phone || '-'}</td>
                      <td className="text-sm font-extrabold text-emerald-700">₹{Number(s.monthlySalary || 0).toLocaleString('en-IN')}</td>
                      <td>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setProfileTarget(s);
                            setProfileForm({ monthlySalary: String(s.monthlySalary || 0), designation: s.designation || '' });
                          }}
                        >
                          <Pencil className="w-3.5 h-3.5" /> {hi ? 'सेट करें' : 'Set Salary'}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Set Base Salary Modal */}
      <Modal open={Boolean(profileTarget)} onClose={() => setProfileTarget(null)} title={`Set Base Salary — ${profileTarget?.name || ''}`} maxWidthClass="max-w-md">
        <form onSubmit={saveProfile} className="space-y-4">
          <Field label={hi ? 'पदनाम (Designation)' : 'Designation'}>
            <input className={inputCls} value={profileForm.designation} onChange={(e) => setProfileForm({ ...profileForm, designation: e.target.value })} placeholder="e.g. Senior Maths Teacher / Librarian" />
          </Field>
          <Field label={hi ? 'मासिक मूल वेतन (₹)' : 'Monthly Base Salary (₹)'} required>
            <input type="number" min={0} required className={inputCls} value={profileForm.monthlySalary} onChange={(e) => setProfileForm({ ...profileForm, monthlySalary: e.target.value })} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setProfileTarget(null)}>Cancel</Button>
            <Button type="submit" size="sm">Save Salary</Button>
          </div>
        </form>
      </Modal>

      {/* Edit Payroll Modal */}
      <Modal open={Boolean(editPayroll)} onClose={() => setEditPayroll(null)} title={`Adjust Payroll — ${editPayroll?.staffName || ''}`} maxWidthClass="max-w-md">
        <form onSubmit={savePayrollEdit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Base Salary (₹)" required><input type="number" min={0} required className={inputCls} value={editForm.baseSalary} onChange={(e) => setEditForm({ ...editForm, baseSalary: e.target.value })} /></Field>
            <Field label="Allowances (₹)"><input type="number" min={0} className={inputCls} value={editForm.allowances} onChange={(e) => setEditForm({ ...editForm, allowances: e.target.value })} /></Field>
            <Field label="Other Deductions (₹)"><input type="number" min={0} className={inputCls} value={editForm.deductions} onChange={(e) => setEditForm({ ...editForm, deductions: e.target.value })} /></Field>
            <Field label="Absence Deduction (₹)"><input type="number" min={0} className={inputCls} value={editForm.attendanceDeduction} onChange={(e) => setEditForm({ ...editForm, attendanceDeduction: e.target.value })} /></Field>
          </div>
          <Field label="Remarks"><input className={inputCls} value={editForm.remarks} onChange={(e) => setEditForm({ ...editForm, remarks: e.target.value })} /></Field>
          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input type="checkbox" className="accent-orange-600" checked={editForm.saveAsDefaultSalary} onChange={(e) => setEditForm({ ...editForm, saveAsDefaultSalary: e.target.checked })} />
            Save base salary as default for future months
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setEditPayroll(null)}>Cancel</Button>
            <Button type="submit" size="sm">Update Payroll</Button>
          </div>
        </form>
      </Modal>

      {/* Mark Salary Paid Modal */}
      <Modal open={Boolean(payTarget)} onClose={() => setPayTarget(null)} title={`Disburse Salary — ${payTarget?.staffName || ''}`} maxWidthClass="max-w-md">
        {payTarget && (
          <form onSubmit={confirmPay} className="space-y-3">
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
              <strong>Net Payable: ₹{Number(payTarget.netSalary).toLocaleString('en-IN')}</strong> ({payTarget.month})
              <span className="block text-[11px] text-emerald-800 mt-0.5">Unique Payment ID (SS-SALPAY-...) will be generated automatically & synced to Cashbook.</span>
            </div>
            <Field label="Payment Mode">
              <select className={inputCls} value={payForm.paymentMode} onChange={(e) => setPayForm({ ...payForm, paymentMode: e.target.value })}>
                <option>Bank Transfer</option><option>Cash</option><option>UPI</option><option>Cheque</option>
              </select>
            </Field>
            <Field label="UTR / Reference No"><input className={inputCls} value={payForm.referenceNo} onChange={(e) => setPayForm({ ...payForm, referenceNo: e.target.value })} /></Field>
            <Field label="Remarks"><input className={inputCls} value={payForm.remarks} onChange={(e) => setPayForm({ ...payForm, remarks: e.target.value })} /></Field>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setPayTarget(null)}>Cancel</Button>
              <Button type="submit" size="sm" variant="success" disabled={paying}>{paying ? 'Processing...' : 'Confirm & Mark Paid'}</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
