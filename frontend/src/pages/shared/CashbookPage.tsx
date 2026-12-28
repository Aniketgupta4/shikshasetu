import React, { useEffect, useState, useCallback } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  Plus,
  Trash2,
  FileDown,
  FileSpreadsheet,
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
  Modal,
  Field,
  Pagination,
  EmptyState,
  inputCls,
} from '../../components/ui';
import { useClientPagination } from '../../components/ui/DataExtras';
import { todayISO, downloadProtectedFile } from '../../utils/format';

const EXPENSE_CATS = ['Electricity', 'Stationery', 'Repairs & Maintenance', 'Sports & Events', 'Lab Supplies', 'Transport', 'Cleaning', 'Internet / Telecom', 'Misc Expense'];
const INCOME_CATS = ['Government Grant', 'Donation', 'Admission Form Fee', 'Rent / Hall Booking', 'Misc Income'];

export const CashbookPage: React.FC = () => {
  const { lang } = useLanguage();
  const hi = lang === 'hi';
  const toast = useToast();

  const [month, setMonth] = useState(todayISO().slice(0, 7));
  const [allTime, setAllTime] = useState(false);
  const [typeFilter, setTypeFilter] = useState<'All' | 'Income' | 'Expense'>('All');
  const [rows, setRows] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [categories, setCategories] = useState<any[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    type: 'Expense' as 'Income' | 'Expense',
    category: EXPENSE_CATS[0],
    title: '',
    amount: '',
    date: todayISO(),
    paymentMode: 'Cash',
    referenceNo: '',
    remarks: '',
  });

  const activeMonth = allTime ? '' : month;

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/cashbook', {
        params: { month: activeMonth || undefined, type: typeFilter !== 'All' ? typeFilter : undefined },
      });
      setRows(data.data?.rows || []);
      setSummary(data.data?.summary || {});
      setCategories(data.data?.categoryBreakdown || []);
    } catch (err) {
      toast.error(getApiError(err));
    }
  }, [activeMonth, typeFilter, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const page = useClientPagination(rows, 15);

  const submitEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.post('/cashbook', { ...form, amount: Number(form.amount) });
      toast.success(data.message);
      setModalOpen(false);
      setForm({
        type: 'Expense',
        category: EXPENSE_CATS[0],
        title: '',
        amount: '',
        date: todayISO(),
        paymentMode: 'Cash',
        referenceNo: '',
        remarks: '',
      });
      load();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const deleteEntry = async (id: string) => {
    if (!confirm(hi ? 'यह कैशबुक प्रविष्टि हटाएँ?' : 'Delete this cashbook entry?')) return;
    try {
      await api.delete(`/cashbook/${id}`);
      toast.success(hi ? 'प्रविष्टि हटाई गई।' : 'Entry deleted.');
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={hi ? 'विद्यालय आय-व्यय कैशबुक (Balance Sheet)' : 'Income & Expense Cashbook'}
        subtitle={
          hi
            ? 'फीस + लाइब्रेरी जुर्माना (ऑटो आय) और वेतन (ऑटो व्यय) के साथ बिजली, स्टेशनरी व अन्य खर्चों का पूरा हिसाब'
            : 'Automatically combines Fee Income, Library Fines & Paid Salaries with manual school expenses (Electricity, Stationery, Repairs, Grants)'
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => downloadProtectedFile(`/cashbook/export-excel?month=${activeMonth}`, `Cashbook_${activeMonth || 'All'}.xlsx`)}
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-700" /> Excel
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => downloadProtectedFile(`/cashbook/export-pdf?month=${activeMonth}`, `Cashbook_${activeMonth || 'All'}.pdf`)}
            >
              <FileDown className="w-4 h-4 text-rose-700" /> PDF
            </Button>
            <Button size="sm" onClick={() => setModalOpen(true)}>
              <Plus className="w-4 h-4" /> {hi ? 'आय / व्यय जोड़ें' : 'Add Entry'}
            </Button>
          </div>
        }
      />

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label={hi ? 'कुल आय (Income)' : 'Total Income'}
          value={`₹${Number(summary.totalIncome || 0).toLocaleString('en-IN')}`}
          sub={`Fees ₹${Number(summary.feeIncome || 0).toLocaleString('en-IN')} • Fines ₹${Number(summary.libraryIncome || 0).toLocaleString('en-IN')}`}
          icon={<TrendingUp className="w-5 h-5" />}
          accent="emerald"
        />
        <StatCard
          label={hi ? 'कुल व्यय (Expense)' : 'Total Expense'}
          value={`₹${Number(summary.totalExpense || 0).toLocaleString('en-IN')}`}
          sub={`Salary ₹${Number(summary.salaryExpense || 0).toLocaleString('en-IN')} • Other ₹${Number(summary.manualExpense || 0).toLocaleString('en-IN')}`}
          icon={<TrendingDown className="w-5 h-5" />}
          accent="red"
        />
        <StatCard
          label={hi ? 'शुद्ध शेष (Net Balance)' : 'Net Balance'}
          value={`₹${Number(summary.netBalance || 0).toLocaleString('en-IN')}`}
          icon={<Wallet className="w-5 h-5" />}
          accent={Number(summary.netBalance || 0) >= 0 ? 'navy' : 'red'}
        />
        <StatCard
          label={hi ? 'कुल लेनदेन' : 'Total Entries'}
          value={rows.length}
          icon={<IndianRupee className="w-5 h-5" />}
          accent="orange"
        />
      </div>

      {/* Filters */}
      <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="month"
            disabled={allTime}
            className={`${inputCls} w-44`}
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
          <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
            <input type="checkbox" className="accent-orange-600" checked={allTime} onChange={(e) => setAllTime(e.target.checked)} />
            {hi ? 'संपूर्ण अवधि' : 'All Time'}
          </label>
        </div>
        <div className="flex gap-1.5">
          {(['All', 'Income', 'Expense'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold border cursor-pointer ${typeFilter === t ? 'bg-orange-600 text-white border-orange-600' : 'bg-white text-slate-700 border-slate-200 hover:bg-orange-50'}`}
            >
              {t}
            </button>
          ))}
        </div>
      </Card>

      {/* Category Breakdown */}
      {categories.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {categories.slice(0, 10).map((c, idx) => (
            <Card key={idx} className={`p-3 border-l-4 ${c.type === 'Income' ? 'border-l-emerald-500' : 'border-l-rose-500'}`}>
              <p className="text-[10.5px] font-bold uppercase text-slate-500 truncate">{c.category}</p>
              <p className={`text-base font-extrabold ${c.type === 'Income' ? 'text-emerald-700' : 'text-rose-700'}`}>
                {c.type === 'Income' ? '+' : '-'}₹{Number(c.amount).toLocaleString('en-IN')}
              </p>
              <p className="text-[10px] text-slate-400">{c.count} entry(ies)</p>
            </Card>
          ))}
        </div>
      )}

      {/* Unified Cashbook Table */}
      <Card className="overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState title={hi ? 'इस अवधि में कोई लेनदेन नहीं मिला' : 'No cashbook entries for this period'} />
        ) : (
          <div className="ss-table-wrap">
            <table className="ss-table">
              <thead>
                <tr>
                  <th>{hi ? 'तिथि' : 'Date'}</th>
                  <th>{hi ? 'वाउचर / Payment ID' : 'Voucher / Payment ID'}</th>
                  <th>{hi ? 'प्रकार / श्रेणी' : 'Type / Category'}</th>
                  <th>{hi ? 'विवरण' : 'Description'}</th>
                  <th>{hi ? 'राशि' : 'Amount'}</th>
                  <th>{hi ? 'स्रोत / कार्य' : 'Source / Action'}</th>
                </tr>
              </thead>
              <tbody>
                {page.pageItems.map((r) => (
                  <tr key={r.id}>
                    <td className="text-xs font-semibold whitespace-nowrap">{r.date}</td>
                    <td className="text-[11px] font-mono font-bold text-orange-700">{r.voucherId}</td>
                    <td className="text-xs">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${r.type === 'Income' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                        {r.type}
                      </span>
                      <span className="block text-[11px] text-slate-600 mt-0.5">{r.category}</span>
                    </td>
                    <td className="text-xs">
                      <p className="font-semibold text-navy-900">{r.title}</p>
                      <p className="text-[10.5px] text-slate-500">{r.paymentMode}{r.recordedByName ? ` • ${r.recordedByName}` : ''}</p>
                    </td>
                    <td className={`text-sm font-extrabold whitespace-nowrap ${r.type === 'Income' ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {r.type === 'Income' ? '+' : '-'}₹{Number(r.amount).toLocaleString('en-IN')}
                    </td>
                    <td className="text-xs">
                      {r.deletable ? (
                        <Button size="sm" variant="outline" onClick={() => deleteEntry(r._id)}>
                          <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                        </Button>
                      ) : (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600 uppercase">
                          {r.source === 'auto_fee' ? 'Auto: Fee' : r.source === 'auto_library' ? 'Auto: Library' : 'Auto: Salary'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={page.page} totalPages={page.totalPages} total={page.total} onPageChange={page.setPage} />
      </Card>

      {/* Add Manual Income / Expense Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={hi ? 'नई आय / व्यय प्रविष्टि' : 'Add Cashbook Entry'} maxWidthClass="max-w-md">
        <form onSubmit={submitEntry} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            {(['Expense', 'Income'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setForm({ ...form, type: t, category: t === 'Expense' ? EXPENSE_CATS[0] : INCOME_CATS[0] })}
                className={`py-2 rounded-xl text-xs font-extrabold border cursor-pointer ${form.type === t ? (t === 'Income' ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-rose-600 text-white border-rose-600') : 'bg-white text-slate-700 border-slate-200'}`}
              >
                {t === 'Income' ? '+ Income' : '- Expense'}
              </button>
            ))}
          </div>
          <Field label={hi ? 'श्रेणी' : 'Category'} required>
            <select className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {(form.type === 'Expense' ? EXPENSE_CATS : INCOME_CATS).map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field label={hi ? 'विवरण / शीर्षक' : 'Description / Title'} required>
            <input className={inputCls} required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Monthly Electricity Bill" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={hi ? 'राशि (₹)' : 'Amount (₹)'} required>
              <input type="number" min={1} required className={inputCls} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            </Field>
            <Field label={hi ? 'तिथि' : 'Date'} required>
              <input type="date" required className={inputCls} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Mode">
              <select className={inputCls} value={form.paymentMode} onChange={(e) => setForm({ ...form, paymentMode: e.target.value })}>
                <option>Cash</option><option>UPI</option><option>Bank Transfer</option><option>Cheque</option><option>Online</option>
              </select>
            </Field>
            <Field label="Bill / Ref No">
              <input className={inputCls} value={form.referenceNo} onChange={(e) => setForm({ ...form, referenceNo: e.target.value })} />
            </Field>
          </div>
          <Field label="Remarks"><input className={inputCls} value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} /></Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" size="sm" disabled={saving}>{saving ? 'Saving...' : 'Save Entry'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
