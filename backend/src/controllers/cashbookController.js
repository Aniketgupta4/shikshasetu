import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import {
  CashbookEntry,
  FeeLedger,
  LibraryIssue,
  School,
  StaffPayroll,
} from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../utils/audit.js';
import { generatePaymentId } from '../utils/paymentId.js';

function monthMatch(dateVal, month) {
  if (!month) return true;
  if (!dateVal) return false;
  const iso = dateVal instanceof Date ? dateVal.toISOString().slice(0, 7) : String(dateVal).slice(0, 7);
  return iso === month;
}

async function buildCashbookData(schoolId, month = '') {
  const [feeLedgers, libIssues, paidPayrolls, manualEntries] = await Promise.all([
    FeeLedger.find({ schoolId, 'payments.0': { $exists: true } })
      .populate('studentId', 'fullName studentId')
      .lean(),
    LibraryIssue.find({ schoolId, finePaid: true, fineAmount: { $gt: 0 } })
      .populate('studentId', 'fullName studentId')
      .populate('bookId', 'title')
      .lean(),
    StaffPayroll.find({ schoolId, status: 'Paid' }).lean(),
    CashbookEntry.find({
      schoolId,
      ...(month ? { date: { $regex: `^${month}` } } : {}),
    })
      .sort({ date: -1, createdAt: -1 })
      .lean(),
  ]);

  const rows = [];

  // 1) Auto Income: Fee Payments
  for (const l of feeLedgers) {
    for (const p of l.payments || []) {
      if (!monthMatch(p.paidAt, month)) continue;
      rows.push({
        id: `fee-${p._id}`,
        source: 'auto_fee',
        voucherId: p.paymentId || p.receiptNumber,
        type: 'Income',
        category: 'Student Fees',
        title: `Fee: ${l.studentId?.fullName || 'Student'} (${p.installmentLabel || 'General'})`,
        amount: Number(p.amount || 0),
        date: p.paidAt ? new Date(p.paidAt).toISOString().slice(0, 10) : '',
        paymentMode: p.paymentMode || 'Cash',
        referenceNo: p.referenceNo || '',
        recordedByName: p.recordedByName || '',
        deletable: false,
      });
    }
  }

  // 2) Auto Income: Library Fines
  for (const iss of libIssues) {
    const dt = iss.finePaidAt || iss.returnedAt || iss.updatedAt;
    if (!monthMatch(dt, month)) continue;
    rows.push({
      id: `lib-${iss._id}`,
      source: 'auto_library',
      voucherId: iss.finePaymentId || `LIB-${String(iss._id).slice(-6).toUpperCase()}`,
      type: 'Income',
      category: 'Library Fines',
      title: `Library Fine: ${iss.studentId?.fullName || 'Student'} (${iss.bookId?.title || 'Book'})`,
      amount: Number(iss.fineAmount || 0),
      date: dt ? new Date(dt).toISOString().slice(0, 10) : '',
      paymentMode: 'Cash',
      referenceNo: '',
      recordedByName: iss.issuedByName || 'Librarian',
      deletable: false,
    });
  }

  // 3) Auto Expense: Paid Staff Salaries
  for (const pay of paidPayrolls) {
    const dt = pay.paidAt || pay.updatedAt;
    if (!monthMatch(dt, month)) continue;
    rows.push({
      id: `sal-${pay._id}`,
      source: 'auto_salary',
      voucherId: pay.paymentId || `SAL-${pay.month}`,
      type: 'Expense',
      category: 'Staff Salary',
      title: `Salary: ${pay.staffName} (${pay.staffRole} • ${pay.month})`,
      amount: Number(pay.netSalary || 0),
      date: dt ? new Date(dt).toISOString().slice(0, 10) : '',
      paymentMode: pay.paymentMode || 'Bank Transfer',
      referenceNo: pay.referenceNo || '',
      recordedByName: pay.paidByName || '',
      deletable: false,
    });
  }

  // 4) Manual Cashbook Entries
  for (const m of manualEntries) {
    rows.push({
      id: String(m._id),
      _id: m._id,
      source: 'manual',
      voucherId: m.voucherId,
      type: m.type,
      category: m.category,
      title: m.title,
      amount: Number(m.amount || 0),
      date: m.date,
      paymentMode: m.paymentMode,
      referenceNo: m.referenceNo || '',
      remarks: m.remarks || '',
      recordedByName: m.recordedByName || '',
      deletable: true,
    });
  }

  rows.sort((a, b) => String(b.date).localeCompare(String(a.date)));

  const feeIncome = rows.filter((r) => r.source === 'auto_fee').reduce((s, r) => s + r.amount, 0);
  const libraryIncome = rows.filter((r) => r.source === 'auto_library').reduce((s, r) => s + r.amount, 0);
  const manualIncome = rows.filter((r) => r.source === 'manual' && r.type === 'Income').reduce((s, r) => s + r.amount, 0);
  const salaryExpense = rows.filter((r) => r.source === 'auto_salary').reduce((s, r) => s + r.amount, 0);
  const manualExpense = rows.filter((r) => r.source === 'manual' && r.type === 'Expense').reduce((s, r) => s + r.amount, 0);

  const totalIncome = feeIncome + libraryIncome + manualIncome;
  const totalExpense = salaryExpense + manualExpense;

  const catMap = new Map();
  rows.forEach((r) => {
    const key = `${r.type}::${r.category}`;
    const prev = catMap.get(key) || { type: r.type, category: r.category, amount: 0, count: 0 };
    prev.amount += r.amount;
    prev.count += 1;
    catMap.set(key, prev);
  });

  return {
    month: month || 'All Time',
    rows,
    summary: {
      totalIncome,
      totalExpense,
      netBalance: totalIncome - totalExpense,
      feeIncome,
      libraryIncome,
      manualIncome,
      salaryExpense,
      manualExpense,
    },
    categoryBreakdown: Array.from(catMap.values()).sort((a, b) => b.amount - a.amount),
  };
}

export const getCashbookSummary = asyncHandler(async (req, res) => {
  const month = req.query.month ? String(req.query.month) : '';
  const typeFilter = req.query.type && req.query.type !== 'All' ? String(req.query.type) : '';
  const data = await buildCashbookData(req.schoolId, month);
  if (typeFilter) {
    data.rows = data.rows.filter((r) => r.type === typeFilter);
  }
  return sendSuccess(res, data);
});

export const createCashbookEntry = asyncHandler(async (req, res) => {
  const { type, category, title, amount, date, paymentMode = 'Cash', referenceNo = '', remarks = '' } = req.body;
  if (!['Income', 'Expense'].includes(type)) throw new ApiError(400, 'Type must be Income or Expense.');
  if (!title?.trim()) throw new ApiError(400, 'Please enter a title/description.');
  if (!category?.trim()) throw new ApiError(400, 'Please select a category.');
  const amt = Math.round(Number(amount) || 0);
  if (amt <= 0) throw new ApiError(400, 'Amount must be greater than ₹0.');

  const voucherId = generatePaymentId('CB');
  const entry = await CashbookEntry.create({
    schoolId: req.schoolId,
    voucherId,
    type,
    category: category.trim(),
    title: title.trim(),
    amount: amt,
    date: date || new Date().toISOString().slice(0, 10),
    paymentMode: ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Online'].includes(paymentMode) ? paymentMode : 'Cash',
    referenceNo: String(referenceNo || '').trim(),
    remarks: String(remarks || '').trim(),
    recordedBy: req.user._id,
    recordedByName: req.user.name || '',
  });

  await logAudit({
    req,
    action: `CASHBOOK_${type.toUpperCase()}_ADDED`,
    entityType: 'CashbookEntry',
    entityId: entry._id,
    details: { voucherId, category, title, amount: amt },
  });

  return sendSuccess(res, entry, `${type} entry of ₹${amt} recorded (${voucherId}).`, 201);
});

export const deleteCashbookEntry = asyncHandler(async (req, res) => {
  const entry = await CashbookEntry.findOneAndDelete({ _id: req.params.id, schoolId: req.schoolId });
  if (!entry) throw new ApiError(404, 'Cashbook entry not found.');
  await logAudit({
    req,
    action: 'CASHBOOK_ENTRY_DELETED',
    entityType: 'CashbookEntry',
    entityId: entry._id,
    details: { voucherId: entry.voucherId, title: entry.title, amount: entry.amount },
  });
  return sendSuccess(res, null, 'Entry deleted.');
});

export const exportCashbookExcel = asyncHandler(async (req, res) => {
  const month = req.query.month ? String(req.query.month) : '';
  const data = await buildCashbookData(req.schoolId, month);

  const wb = new ExcelJS.Workbook();
  const wsSum = wb.addWorksheet('Summary');
  wsSum.columns = [
    { header: 'Metric', key: 'metric', width: 32 },
    { header: 'Amount (INR)', key: 'amount', width: 18 },
  ];
  wsSum.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  wsSum.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F2A4A' } };
  [
    ['Period', data.month],
    ['Student Fee Income (Auto)', data.summary.feeIncome],
    ['Library Fine Income (Auto)', data.summary.libraryIncome],
    ['Other Manual Income', data.summary.manualIncome],
    ['TOTAL INCOME', data.summary.totalIncome],
    ['Staff Salary Expense (Auto)', data.summary.salaryExpense],
    ['Other School Expenses (Manual)', data.summary.manualExpense],
    ['TOTAL EXPENSE', data.summary.totalExpense],
    ['NET BALANCE (Income - Expense)', data.summary.netBalance],
  ].forEach(([m, a]) => wsSum.addRow({ metric: m, amount: a }));

  const wsRows = wb.addWorksheet('Cashbook Ledger');
  wsRows.columns = [
    { header: 'Date', key: 'date', width: 13 },
    { header: 'Voucher / Payment ID', key: 'voucherId', width: 24 },
    { header: 'Type', key: 'type', width: 11 },
    { header: 'Category', key: 'category', width: 18 },
    { header: 'Description', key: 'title', width: 36 },
    { header: 'Amount (INR)', key: 'amount', width: 15 },
    { header: 'Mode', key: 'paymentMode', width: 14 },
    { header: 'Recorded By', key: 'recordedByName', width: 18 },
  ];
  wsRows.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  wsRows.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEA580C' } };
  data.rows.forEach((r) => wsRows.addRow(r));

  const buf = await wb.xlsx.writeBuffer();
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="Cashbook_${month || 'All'}.xlsx"`);
  return res.send(Buffer.from(buf));
});

export const exportCashbookPdf = asyncHandler(async (req, res) => {
  const month = req.query.month ? String(req.query.month) : '';
  const data = await buildCashbookData(req.schoolId, month);
  const school = await School.findById(req.schoolId).lean();

  const buf = await new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 36 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.rect(36, 36, 523, 66).fill('#0F2A4A');
    doc.rect(36, 100, 523, 4).fill('#EA580C');
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(16).text(school?.name || 'ShikshaSetu School', 50, 48, { width: 495, align: 'center' });
    doc.fillColor('#FED7AA').font('Helvetica-Bold').fontSize(9.5).text(`INCOME & EXPENSE CASHBOOK REPORT (${data.month})`, 50, 74, { width: 495, align: 'center' });

    let y = 122;
    const boxes = [
      ['TOTAL INCOME', `INR ${data.summary.totalIncome.toLocaleString('en-IN')}`, '#ECFDF5', '#065F46'],
      ['TOTAL EXPENSE', `INR ${data.summary.totalExpense.toLocaleString('en-IN')}`, '#FEF2F2', '#991B1B'],
      ['NET BALANCE', `INR ${data.summary.netBalance.toLocaleString('en-IN')}`, '#EFF6FF', '#1E3A8A'],
    ];
    boxes.forEach(([label, val, bg, fg], i) => {
      const x = 36 + i * 179;
      doc.roundedRect(x, y, 165, 52, 6).fillAndStroke(bg, '#CBD5E1');
      doc.fillColor(fg).font('Helvetica-Bold').fontSize(8).text(label, x + 10, y + 10, { width: 145 });
      doc.fontSize(14).text(val, x + 10, y + 26, { width: 145 });
    });

    y += 70;
    doc.fillColor('#0F2A4A').font('Helvetica-Bold').fontSize(9).text('TRANSACTIONS (Latest 35 Entries)', 36, y);
    y += 16;
    doc.rect(36, y, 523, 20).fill('#0F2A4A');
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8);
    doc.text('Date', 42, y + 6, { width: 58 });
    doc.text('Type', 102, y + 6, { width: 48 });
    doc.text('Category', 152, y + 6, { width: 85 });
    doc.text('Description', 240, y + 6, { width: 225 });
    doc.text('Amount', 468, y + 6, { width: 84, align: 'right' });
    y += 20;

    data.rows.slice(0, 35).forEach((r, idx) => {
      if (y > 760) {
        doc.addPage();
        y = 40;
      }
      doc.rect(36, y, 523, 19).fillAndStroke(idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC', '#E2E8F0');
      doc.fillColor('#334155').font('Helvetica').fontSize(7.5);
      doc.text(r.date || '-', 42, y + 5, { width: 58 });
      doc.fillColor(r.type === 'Income' ? '#047857' : '#B91C1C').font('Helvetica-Bold').text(r.type, 102, y + 5, { width: 48 });
      doc.fillColor('#334155').font('Helvetica').text(r.category, 152, y + 5, { width: 85, ellipsis: true });
      doc.text(r.title, 240, y + 5, { width: 225, ellipsis: true });
      doc.fillColor('#0F172A').font('Helvetica-Bold').text(`${r.type === 'Income' ? '+' : '-'}${r.amount.toLocaleString('en-IN')}`, 468, y + 5, { width: 84, align: 'right' });
      y += 19;
    });

    doc.end();
  });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="Cashbook_${month || 'All'}.pdf"`);
  return res.send(buf);
});
