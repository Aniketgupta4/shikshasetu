import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import {
  AcademicSession,
  ClassModel,
  FeeLedger,
  FeeStructure,
  LibraryIssue,
  School,
  Student,
} from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../utils/audit.js';
import { generatePaymentId, generateReceiptNumber } from '../utils/paymentId.js';
import { isParentLinkedToStudent } from '../middleware/auth.js';

async function nextUniqueFeePaymentIds() {
  for (let i = 0; i < 6; i += 1) {
    const paymentId = generatePaymentId('PAY');
    const receiptNumber = generateReceiptNumber('FEE');
    const exists = await FeeLedger.exists({
      $or: [{ 'payments.paymentId': paymentId }, { 'payments.receiptNumber': receiptNumber }],
    });
    if (!exists) return { paymentId, receiptNumber };
  }
  throw new ApiError(500, 'Could not allocate unique payment ID. Please retry.');
}

function startOfDay(d) {
  const dt = new Date(d);
  dt.setHours(0, 0, 0, 0);
  return dt;
}

function recalcLedger(ledger) {
  ledger.netPayable = Math.max(0, Number(ledger.totalFee || 0) - Number(ledger.discountAmount || 0));
  const totalPaid = (ledger.payments || []).reduce((s, p) => s + Number(p.amount || 0), 0);
  ledger.paidAmount = totalPaid;
  ledger.balanceAmount = Math.max(0, ledger.netPayable - totalPaid);

  // Allocate payments cleanly across installments in order (respecting targeted installment first)
  let remainingPool = totalPaid;
  const targetPaidByLabel = new Map();
  (ledger.payments || []).forEach((p) => {
    const key = p.installmentLabel || 'General';
    if (key !== 'General') {
      targetPaidByLabel.set(key, (targetPaidByLabel.get(key) || 0) + Number(p.amount || 0));
    }
  });

  if (targetPaidByLabel.size > 0) {
    let unassigned = (ledger.payments || [])
      .filter((p) => !p.installmentLabel || p.installmentLabel === 'General')
      .reduce((s, p) => s + Number(p.amount || 0), 0);

    (ledger.installments || []).forEach((inst) => {
      let paid = Math.min(inst.amount, targetPaidByLabel.get(inst.label) || 0);
      const room = Math.max(0, inst.amount - paid);
      if (room > 0 && unassigned > 0) {
        const use = Math.min(room, unassigned);
        paid += use;
        unassigned -= use;
      }
      inst.paidAmount = paid;
      inst.status = paid >= inst.amount ? 'Paid' : paid > 0 ? 'Partial' : 'Pending';
    });
  } else {
    (ledger.installments || []).forEach((inst) => {
      const paid = Math.min(inst.amount, remainingPool);
      remainingPool = Math.max(0, remainingPool - paid);
      inst.paidAmount = paid;
      inst.status = paid >= inst.amount ? 'Paid' : paid > 0 ? 'Partial' : 'Pending';
    });
  }

  ledger.status = ledger.balanceAmount <= 0 && ledger.netPayable >= 0 ? 'Paid' : totalPaid > 0 ? 'Partial' : 'Pending';
}

function enrichLedger(ledgerObj) {
  const today = startOfDay(new Date());
  const lateRate = Number(ledgerObj.lateFeePerDay || 0);
  let maxOverdueDays = 0;
  let overdueInstallments = 0;

  const installments = (ledgerObj.installments || []).map((inst) => {
    const due = startOfDay(inst.dueDate);
    const pendingAmt = Math.max(0, Number(inst.amount || 0) - Number(inst.paidAmount || 0));
    const isOverdue = pendingAmt > 0 && today > due;
    const overdueDays = isOverdue ? Math.floor((today - due) / 86400000) : 0;
    if (isOverdue) {
      overdueInstallments += 1;
      if (overdueDays > maxOverdueDays) maxOverdueDays = overdueDays;
    }
    return {
      ...inst,
      pendingAmount: pendingAmt,
      isOverdue,
      overdueDays,
      lateFee: isOverdue && lateRate > 0 ? overdueDays * lateRate : 0,
    };
  });

  const isOverdue = overdueInstallments > 0 && Number(ledgerObj.balanceAmount || 0) > 0;
  const suggestedLateFee = installments.reduce((s, i) => s + Number(i.lateFee || 0), 0);

  return {
    ...ledgerObj,
    installments,
    isOverdue,
    overdueDays: maxOverdueDays,
    overdueInstallments,
    suggestedLateFee,
  };
}

function normalizeHeadsAndInstallments({ feeHeads = [], installments = [] }) {
  const cleanHeads = (Array.isArray(feeHeads) ? feeHeads : [])
    .filter((h) => String(h?.name || '').trim() && Number(h?.amount) >= 0)
    .map((h) => ({ name: String(h.name).trim(), amount: Math.round(Number(h.amount)) }));

  const totalAnnualFee = cleanHeads.reduce((s, h) => s + h.amount, 0);
  if (cleanHeads.length === 0) {
    throw new ApiError(400, 'Please add at least one fee head with a name (e.g. Tuition Fee).');
  }
  if (totalAnnualFee <= 0) {
    throw new ApiError(400, 'Total annual fee must be greater than ₹0.');
  }

  const cleanInstallments = (Array.isArray(installments) ? installments : [])
    .filter((i) => String(i?.label || '').trim() && i?.dueDate && Number(i?.amount) > 0)
    .map((i) => ({
      label: String(i.label).trim(),
      dueDate: new Date(i.dueDate),
      amount: Math.round(Number(i.amount)),
    }));

  if (cleanInstallments.length === 0) {
    cleanInstallments.push({
      label: 'Full Annual Fee',
      dueDate: new Date(Date.now() + 30 * 86400000),
      amount: totalAnnualFee,
    });
  }

  return { cleanHeads, totalAnnualFee, cleanInstallments };
}

async function syncStructureToLedgers(structure) {
  const ledgers = await FeeLedger.find({
    schoolId: structure.schoolId,
    sessionId: structure.sessionId,
    classId: structure.classId,
  });

  let updatedCount = 0;
  let skippedCount = 0;

  for (const ledger of ledgers) {
    const paid = Number(ledger.paidAmount || 0);
    const disc = Number(ledger.discountAmount || 0);
    // Do not shrink netPayable below what student has already paid
    if (structure.totalAnnualFee - disc < paid) {
      skippedCount += 1;
      continue;
    }

    ledger.feeStructureId = structure._id;
    ledger.feeHeads = structure.feeHeads;
    ledger.totalFee = structure.totalAnnualFee;
    ledger.lateFeePerDay = Number(structure.lateFeePerDay || 0);
    ledger.installments = (structure.installments || []).map((i) => ({
      label: i.label,
      dueDate: i.dueDate,
      amount: i.amount,
      paidAmount: 0,
      status: 'Pending',
    }));
    recalcLedger(ledger);
    await ledger.save();
    updatedCount += 1;
  }

  return { updatedCount, skippedCount, totalLedgers: ledgers.length };
}

// ============================================================
// CLASS FEE STRUCTURES
// ============================================================

export const listFeeStructures = asyncHandler(async (req, res) => {
  const filter = { schoolId: req.schoolId };
  if (req.query.sessionId) filter.sessionId = req.query.sessionId;
  if (req.query.classId) filter.classId = req.query.classId;
  const items = await FeeStructure.find(filter)
    .populate('classId', 'name numericLevel')
    .populate('sessionId', 'name isCurrent')
    .sort({ createdAt: -1 })
    .lean();

  const enriched = await Promise.all(
    items.map(async (st) => {
      const cId = st.classId?._id || st.classId;
      const sId = st.sessionId?._id || st.sessionId;
      const [studentCount, ledgerCount, paidLedgerCount] = await Promise.all([
        Student.countDocuments({ schoolId: req.schoolId, classId: cId, status: 'active' }),
        FeeLedger.countDocuments({ schoolId: req.schoolId, classId: cId, sessionId: sId }),
        FeeLedger.countDocuments({ schoolId: req.schoolId, classId: cId, sessionId: sId, status: 'Paid' }),
      ]);
      return {
        ...st,
        studentCount,
        ledgerCount,
        paidLedgerCount,
        installmentsSum: (st.installments || []).reduce((s, i) => s + Number(i.amount || 0), 0),
      };
    })
  );

  return sendSuccess(res, enriched);
});

export const upsertFeeStructure = asyncHandler(async (req, res) => {
  const {
    sessionId,
    classId,
    title,
    feeHeads = [],
    installments = [],
    lateFeePerDay = 0,
    remarks = '',
    syncExistingLedgers = false,
  } = req.body;
  if (!classId) throw new ApiError(400, 'Please select a class.');

  let sid = sessionId;
  if (!sid) {
    const cur =
      (await AcademicSession.findOne({ schoolId: req.schoolId, isCurrent: true }).lean()) ||
      (await AcademicSession.findOne({ schoolId: req.schoolId }).sort({ startDate: -1 }).lean());
    if (!cur) throw new ApiError(400, 'No academic session found.');
    sid = cur._id;
  }

  const { cleanHeads, totalAnnualFee, cleanInstallments } = normalizeHeadsAndInstallments({
    feeHeads,
    installments,
  });

  const cls = await ClassModel.findById(classId).select('name').lean();
  const structure = await FeeStructure.findOneAndUpdate(
    { schoolId: req.schoolId, sessionId: sid, classId },
    {
      $set: {
        title: String(title || `${cls?.name || 'Class'} Annual Fee Plan`).trim(),
        feeHeads: cleanHeads,
        totalAnnualFee,
        installments: cleanInstallments,
        lateFeePerDay: Math.max(0, Number(lateFeePerDay || 0)),
        remarks: String(remarks || '').trim(),
        updatedBy: req.user._id,
      },
    },
    { new: true, upsert: true }
  )
    .populate('classId', 'name')
    .populate('sessionId', 'name');

  let syncResult = null;
  if (syncExistingLedgers) {
    syncResult = await syncStructureToLedgers(structure);
  }

  await logAudit({
    req,
    action: 'FEE_STRUCTURE_SAVED',
    entityType: 'FeeStructure',
    entityId: structure._id,
    details: { title: structure.title, totalAnnualFee, installments: cleanInstallments.length, syncResult },
  });

  const msg = syncResult
    ? `Fee structure saved & synced to ${syncResult.updatedCount} student ledger(s)${syncResult.skippedCount ? ` (${syncResult.skippedCount} skipped because already paid amount exceeds new fee)` : ''}.`
    : 'Class fee structure saved.';

  return sendSuccess(res, { structure, syncResult }, msg, 201);
});

export const updateFeeStructure = asyncHandler(async (req, res) => {
  const existing = await FeeStructure.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!existing) throw new ApiError(404, 'Fee structure not found.');

  const {
    title,
    feeHeads = [],
    installments = [],
    lateFeePerDay = 0,
    remarks = '',
    syncExistingLedgers = false,
  } = req.body;

  const { cleanHeads, totalAnnualFee, cleanInstallments } = normalizeHeadsAndInstallments({
    feeHeads,
    installments,
  });

  existing.title = String(title || existing.title).trim();
  existing.feeHeads = cleanHeads;
  existing.totalAnnualFee = totalAnnualFee;
  existing.installments = cleanInstallments;
  existing.lateFeePerDay = Math.max(0, Number(lateFeePerDay || 0));
  existing.remarks = String(remarks || '').trim();
  existing.updatedBy = req.user._id;
  await existing.save();

  let syncResult = null;
  if (syncExistingLedgers) {
    syncResult = await syncStructureToLedgers(existing);
  }

  const populated = await FeeStructure.findById(existing._id)
    .populate('classId', 'name')
    .populate('sessionId', 'name')
    .lean();

  await logAudit({
    req,
    action: 'FEE_STRUCTURE_UPDATED',
    entityType: 'FeeStructure',
    entityId: existing._id,
    details: { title: existing.title, totalAnnualFee, syncResult },
  });

  const msg = syncResult
    ? `Updated! Synced to ${syncResult.updatedCount} ledger(s)${syncResult.skippedCount ? ` (${syncResult.skippedCount} skipped)` : ''}.`
    : 'Class fee structure updated.';

  return sendSuccess(res, { structure: populated, syncResult }, msg);
});

export const deleteFeeStructure = asyncHandler(async (req, res) => {
  const fs = await FeeStructure.findOneAndDelete({ _id: req.params.id, schoolId: req.schoolId });
  if (!fs) throw new ApiError(404, 'Fee structure not found.');
  await logAudit({ req, action: 'FEE_STRUCTURE_DELETED', entityType: 'FeeStructure', entityId: fs._id, details: { title: fs.title } });
  return sendSuccess(res, null, 'Fee structure deleted.');
});

export const generateClassLedgers = asyncHandler(async (req, res) => {
  const structure = await FeeStructure.findOne({ _id: req.params.id, schoolId: req.schoolId }).lean();
  if (!structure) throw new ApiError(404, 'Fee structure not found.');

  const students = await Student.find({
    schoolId: req.schoolId,
    classId: structure.classId,
    status: 'active',
  }).lean();

  if (students.length === 0) {
    throw new ApiError(404, 'No active students found in this class.');
  }

  let createdCount = 0;
  let existingCount = 0;
  for (const stu of students) {
    const exists = await FeeLedger.exists({
      schoolId: req.schoolId,
      sessionId: structure.sessionId,
      studentId: stu._id,
    });
    if (exists) {
      existingCount += 1;
      continue;
    }
    await FeeLedger.create({
      schoolId: req.schoolId,
      sessionId: structure.sessionId,
      classId: structure.classId,
      sectionId: stu.sectionId || null,
      studentId: stu._id,
      feeStructureId: structure._id,
      feeHeads: structure.feeHeads,
      totalFee: structure.totalAnnualFee,
      discountAmount: 0,
      netPayable: structure.totalAnnualFee,
      paidAmount: 0,
      balanceAmount: structure.totalAnnualFee,
      lateFeePerDay: Number(structure.lateFeePerDay || 0),
      status: 'Pending',
      installments: (structure.installments || []).map((i) => ({
        label: i.label,
        dueDate: i.dueDate,
        amount: i.amount,
        paidAmount: 0,
        status: 'Pending',
      })),
      payments: [],
    });
    createdCount += 1;
  }

  await logAudit({
    req,
    action: 'FEE_LEDGERS_GENERATED',
    entityType: 'FeeLedger',
    details: { structureId: structure._id, createdCount, existingCount },
  });

  return sendSuccess(
    res,
    { createdCount, existingCount, totalStudents: students.length },
    `Generated ${createdCount} student fee ledger(s). (${existingCount} already existed.)`
  );
});

// ============================================================
// STUDENT FEE LEDGERS & INSTALLMENT PAYMENTS
// ============================================================

export const listFeeLedgers = asyncHandler(async (req, res) => {
  const filter = { schoolId: req.schoolId };

  if (req.user.role === 'student') {
    const stu = await Student.findOne({ userId: req.user._id, schoolId: req.schoolId }).select('_id').lean();
    if (!stu) {
      return sendSuccess(res, {
        items: [],
        summary: {
          totalAssigned: 0,
          totalCollected: 0,
          totalPending: 0,
          totalDiscount: 0,
          totalOverdueLateFee: 0,
          paidCount: 0,
          partialCount: 0,
          pendingCount: 0,
          overdueCount: 0,
        },
      });
    }
    filter.studentId = stu._id;
  } else if (req.user.role === 'parent') {
    const kids = await Student.find({
      schoolId: req.schoolId,
      $or: [{ parentUserId: req.user._id }, { _id: { $in: req.parentProfile?.studentIds || [] } }],
    })
      .select('_id')
      .lean();
    filter.studentId = { $in: kids.map((k) => k._id) };
  } else {
    if (req.query.classId) filter.classId = req.query.classId;
    if (req.query.sectionId) filter.sectionId = req.query.sectionId;
    if (req.query.sessionId) filter.sessionId = req.query.sessionId;
    if (req.query.status && req.query.status !== 'All' && req.query.status !== 'Overdue') {
      filter.status = req.query.status;
    }
  }

  const rawItems = await FeeLedger.find(filter)
    .populate({
      path: 'studentId',
      select: 'fullName studentId admissionNumber rollNumber fatherName guardianPhone classId sectionId',
      populate: [
        { path: 'classId', select: 'name' },
        { path: 'sectionId', select: 'name' },
      ],
    })
    .populate('classId', 'name')
    .populate('sectionId', 'name')
    .populate('sessionId', 'name')
    .sort({ createdAt: -1 })
    .limit(500)
    .lean();

  let items = rawItems.map(enrichLedger);

  if (req.query.status === 'Overdue') {
    items = items.filter((l) => l.isOverdue);
  }

  if (req.query.search) {
    const q = req.query.search.trim().toLowerCase();
    items = items.filter(
      (l) =>
        String(l.studentId?.fullName || '').toLowerCase().includes(q) ||
        String(l.studentId?.studentId || '').toLowerCase().includes(q) ||
        String(l.studentId?.admissionNumber || '').toLowerCase().includes(q) ||
        String(l.studentId?.rollNumber || '').toLowerCase().includes(q) ||
        (l.payments || []).some(
          (p) =>
            String(p.paymentId || '').toLowerCase().includes(q) ||
            String(p.receiptNumber || '').toLowerCase().includes(q)
        )
    );
  }

  const summary = {
    totalAssigned: items.reduce((s, l) => s + Number(l.netPayable || 0), 0),
    totalCollected: items.reduce((s, l) => s + Number(l.paidAmount || 0), 0),
    totalPending: items.reduce((s, l) => s + Number(l.balanceAmount || 0), 0),
    totalDiscount: items.reduce((s, l) => s + Number(l.discountAmount || 0), 0),
    totalOverdueLateFee: items.reduce((s, l) => s + Number(l.suggestedLateFee || 0), 0),
    paidCount: items.filter((l) => l.status === 'Paid').length,
    partialCount: items.filter((l) => l.status === 'Partial').length,
    pendingCount: items.filter((l) => l.status === 'Pending').length,
    overdueCount: items.filter((l) => l.isOverdue).length,
  };

  return sendSuccess(res, { items, summary });
});

export const recordInstallmentPayment = asyncHandler(async (req, res) => {
  const { amount, installmentLabel = 'General', paymentMode = 'Cash', referenceNo = '', remarks = '', discountAmount } = req.body;
  const ledger = await FeeLedger.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!ledger) throw new ApiError(404, 'Fee ledger not found.');

  if (discountAmount !== undefined && Number(discountAmount) >= 0) {
    ledger.discountAmount = Math.min(ledger.totalFee, Number(discountAmount));
  }

  const payAmt = Number(amount || 0);
  if (payAmt <= 0) throw new ApiError(400, 'Payment amount must be greater than 0.');
  const maxAllowed = Math.max(0, ledger.totalFee - ledger.discountAmount - ledger.paidAmount);
  if (payAmt > maxAllowed) {
    throw new ApiError(400, `Payment exceeds remaining balance (₹${maxAllowed}).`);
  }

  const { paymentId, receiptNumber } = await nextUniqueFeePaymentIds();
  ledger.payments.push({
    paymentId,
    receiptNumber,
    installmentLabel: String(installmentLabel || 'General').trim(),
    amount: payAmt,
    paymentMode: ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Online'].includes(paymentMode) ? paymentMode : 'Cash',
    referenceNo: String(referenceNo || '').trim(),
    paidAt: new Date(),
    remarks: String(remarks || '').trim(),
    recordedBy: req.user._id,
    recordedByName: req.user.name || '',
  });

  recalcLedger(ledger);
  await ledger.save();

  await logAudit({
    req,
    action: 'FEE_PAYMENT_RECORDED',
    entityType: 'FeeLedger',
    entityId: ledger._id,
    details: { paymentId, receiptNumber, amount: payAmt, installmentLabel, paymentMode },
  });

  return sendSuccess(
    res,
    { ledger, paymentId, receiptNumber },
    `Payment of ₹${payAmt} recorded (Payment ID: ${paymentId} • Receipt: ${receiptNumber}).`,
    201
  );
});

export const listAllTransactions = asyncHandler(async (req, res) => {
  const filter = { schoolId: req.schoolId, 'payments.0': { $exists: true } };
  if (req.query.classId) filter.classId = req.query.classId;
  if (req.query.sessionId) filter.sessionId = req.query.sessionId;

  const ledgers = await FeeLedger.find(filter)
    .populate({
      path: 'studentId',
      select: 'fullName studentId admissionNumber rollNumber',
    })
    .populate('classId', 'name')
    .populate('sectionId', 'name')
    .populate('sessionId', 'name')
    .lean();

  let txns = [];
  for (const l of ledgers) {
    for (const p of l.payments || []) {
      txns.push({
        ledgerId: l._id,
        _id: p._id,
        paymentId: p.paymentId || p.receiptNumber,
        receiptNumber: p.receiptNumber,
        installmentLabel: p.installmentLabel,
        amount: p.amount,
        paymentMode: p.paymentMode,
        referenceNo: p.referenceNo,
        paidAt: p.paidAt,
        remarks: p.remarks,
        recordedByName: p.recordedByName,
        studentName: l.studentId?.fullName || '-',
        studentId: l.studentId?.studentId || '-',
        rollNumber: l.studentId?.rollNumber || '',
        className: `${l.classId?.name || '-'}${l.sectionId?.name ? ` - ${l.sectionId.name}` : ''}`,
        sessionName: l.sessionId?.name || '-',
      });
    }
  }

  if (req.query.search) {
    const q = req.query.search.trim().toLowerCase();
    txns = txns.filter(
      (t) =>
        String(t.paymentId || '').toLowerCase().includes(q) ||
        String(t.receiptNumber || '').toLowerCase().includes(q) ||
        String(t.studentName || '').toLowerCase().includes(q) ||
        String(t.studentId || '').toLowerCase().includes(q) ||
        String(t.referenceNo || '').toLowerCase().includes(q)
    );
  }

  txns.sort((a, b) => new Date(b.paidAt).getTime() - new Date(a.paidAt).getTime());
  return sendSuccess(res, txns.slice(0, 500));
});

export const verifyPaymentById = asyncHandler(async (req, res) => {
  const code = String(req.params.code || '').trim().toUpperCase();
  if (!code) throw new ApiError(400, 'Please enter a Payment ID or Receipt Number.');

  // 1) Check FeeLedger payments
  const ledger = await FeeLedger.findOne({
    schoolId: req.schoolId,
    $or: [{ 'payments.paymentId': code }, { 'payments.receiptNumber': code }],
  })
    .populate({ path: 'studentId', select: 'fullName studentId rollNumber classId sectionId' })
    .populate('classId', 'name')
    .populate('sectionId', 'name')
    .populate('sessionId', 'name')
    .lean();

  if (ledger) {
    const p = (ledger.payments || []).find(
      (x) =>
        String(x.paymentId || '').toUpperCase() === code ||
        String(x.receiptNumber || '').toUpperCase() === code
    );
    if (p) {
      return sendSuccess(res, {
        found: true,
        type: 'fee',
        paymentId: p.paymentId || p.receiptNumber,
        receiptNumber: p.receiptNumber,
        ledgerId: ledger._id,
        paymentObjectId: p._id,
        amount: p.amount,
        paymentMode: p.paymentMode,
        referenceNo: p.referenceNo || '',
        installmentLabel: p.installmentLabel || 'General',
        paidAt: p.paidAt,
        recordedByName: p.recordedByName || '-',
        studentName: ledger.studentId?.fullName || '-',
        studentId: ledger.studentId?.studentId || '-',
        className: `${ledger.classId?.name || '-'}${ledger.sectionId?.name ? ` - ${ledger.sectionId.name}` : ''}`,
        sessionName: ledger.sessionId?.name || '-',
        remarks: p.remarks || '',
      });
    }
  }

  // 2) Check Library fine payments
  const libIssue = await LibraryIssue.findOne({
    schoolId: req.schoolId,
    finePaymentId: code,
  })
    .populate('bookId', 'title author')
    .populate({
      path: 'studentId',
      select: 'fullName studentId rollNumber classId sectionId',
      populate: [
        { path: 'classId', select: 'name' },
        { path: 'sectionId', select: 'name' },
      ],
    })
    .lean();

  if (libIssue) {
    return sendSuccess(res, {
      found: true,
      type: 'library_fine',
      paymentId: libIssue.finePaymentId,
      receiptNumber: libIssue.finePaymentId,
      issueId: libIssue._id,
      amount: libIssue.fineAmount,
      paymentMode: 'Library Fine',
      installmentLabel: `Book Penalty: ${libIssue.bookId?.title || '-'}`,
      paidAt: libIssue.finePaidAt || libIssue.returnedAt || libIssue.updatedAt,
      recordedByName: libIssue.issuedByName || 'Librarian',
      studentName: libIssue.studentId?.fullName || '-',
      studentId: libIssue.studentId?.studentId || '-',
      className: `${libIssue.studentId?.classId?.name || '-'}${libIssue.studentId?.sectionId?.name ? ` - ${libIssue.studentId.sectionId.name}` : ''}`,
      remarks: libIssue.remarks || '',
    });
  }

  throw new ApiError(404, `No verified payment found with ID "${code}".`);
});

export const updateLedgerDiscount = asyncHandler(async (req, res) => {
  const ledger = await FeeLedger.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!ledger) throw new ApiError(404, 'Fee ledger not found.');

  const paidAlready = (ledger.payments || []).reduce((s, p) => s + Number(p.amount || 0), 0);

  let nextTotal = Number(ledger.totalFee || 0);
  if (req.body.totalFee !== undefined && req.body.totalFee !== '') {
    nextTotal = Math.max(0, Math.round(Number(req.body.totalFee)));
    if (Number.isNaN(nextTotal)) throw new ApiError(400, 'Invalid total fee amount.');
  }

  let nextDiscount = Number(ledger.discountAmount || 0);
  if (req.body.discountAmount !== undefined && req.body.discountAmount !== '') {
    nextDiscount = Math.max(0, Math.round(Number(req.body.discountAmount)));
    if (Number.isNaN(nextDiscount)) throw new ApiError(400, 'Invalid discount amount.');
  }

  nextDiscount = Math.min(nextTotal, nextDiscount);

  if (nextTotal - nextDiscount < paidAlready) {
    throw new ApiError(
      400,
      `Net payable (₹${nextTotal - nextDiscount}) cannot be less than already paid amount (₹${paidAlready}).`
    );
  }

  // If totalFee changed manually, scale installment amounts proportionally so schedule stays consistent
  if (nextTotal !== Number(ledger.totalFee || 0) && (ledger.installments || []).length > 0) {
    const parts = ledger.installments.length;
    const per = Math.floor(nextTotal / parts);
    const rem = nextTotal - per * parts;
    ledger.installments.forEach((inst, idx) => {
      inst.amount = idx === parts - 1 ? per + rem : per;
    });
  }

  ledger.totalFee = nextTotal;
  ledger.discountAmount = nextDiscount;
  if (req.body.lateFeePerDay !== undefined) {
    ledger.lateFeePerDay = Math.max(0, Number(req.body.lateFeePerDay || 0));
  }
  if (req.body.remarks !== undefined) ledger.remarks = String(req.body.remarks || '').trim();

  recalcLedger(ledger);
  await ledger.save();

  await logAudit({
    req,
    action: 'FEE_LEDGER_ADJUSTED',
    entityType: 'FeeLedger',
    entityId: ledger._id,
    details: { totalFee: ledger.totalFee, discountAmount: ledger.discountAmount, netPayable: ledger.netPayable, remarks: ledger.remarks },
  });

  return sendSuccess(res, ledger, 'Student fee & discount updated.');
});

export const reversePayment = asyncHandler(async (req, res) => {
  const { id, paymentId } = req.params;
  const ledger = await FeeLedger.findOne({ _id: id, schoolId: req.schoolId });
  if (!ledger) throw new ApiError(404, 'Fee ledger not found.');

  const idx = (ledger.payments || []).findIndex((p) => String(p._id) === String(paymentId));
  if (idx === -1) throw new ApiError(404, 'Payment entry not found.');

  const [removed] = ledger.payments.splice(idx, 1);
  recalcLedger(ledger);
  await ledger.save();

  await logAudit({
    req,
    action: 'FEE_PAYMENT_REVERSED',
    entityType: 'FeeLedger',
    entityId: ledger._id,
    details: { receiptNumber: removed.receiptNumber, amount: removed.amount },
  });

  return sendSuccess(res, ledger, `Payment ${removed.receiptNumber} reversed.`);
});

export const deleteFeeLedger = asyncHandler(async (req, res) => {
  const ledger = await FeeLedger.findOneAndDelete({ _id: req.params.id, schoolId: req.schoolId });
  if (!ledger) throw new ApiError(404, 'Fee ledger not found.');
  await logAudit({ req, action: 'FEE_LEDGER_DELETED', entityType: 'FeeLedger', entityId: ledger._id });
  return sendSuccess(res, null, 'Fee ledger deleted.');
});

export const exportFeeReportExcel = asyncHandler(async (req, res) => {
  const filter = { schoolId: req.schoolId };
  if (req.query.classId) filter.classId = req.query.classId;
  if (req.query.sessionId) filter.sessionId = req.query.sessionId;
  if (req.query.status && req.query.status !== 'All' && req.query.status !== 'Overdue') {
    filter.status = req.query.status;
  }

  let items = (
    await FeeLedger.find(filter)
      .populate({
        path: 'studentId',
        select: 'fullName studentId admissionNumber rollNumber guardianPhone',
      })
      .populate('classId', 'name')
      .populate('sectionId', 'name')
      .populate('sessionId', 'name')
      .sort({ classId: 1, createdAt: 1 })
      .lean()
  ).map(enrichLedger);

  if (req.query.status === 'Overdue') {
    items = items.filter((l) => l.isOverdue);
  }

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Fee Collection Report');

  ws.columns = [
    { header: 'Student Name', key: 'name', width: 24 },
    { header: 'Student ID', key: 'sid', width: 16 },
    { header: 'Roll No', key: 'roll', width: 10 },
    { header: 'Class / Section', key: 'cls', width: 16 },
    { header: 'Session', key: 'session', width: 12 },
    { header: 'Gross Fee (INR)', key: 'totalFee', width: 16 },
    { header: 'Discount (INR)', key: 'discount', width: 15 },
    { header: 'Net Payable (INR)', key: 'netPayable', width: 17 },
    { header: 'Paid (INR)', key: 'paid', width: 14 },
    { header: 'Balance Due (INR)', key: 'balance', width: 17 },
    { header: 'Status', key: 'status', width: 12 },
    { header: 'Overdue Days', key: 'overdueDays', width: 14 },
    { header: 'Guardian Phone', key: 'phone', width: 16 },
  ];

  ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F2A4A' } };

  items.forEach((l) => {
    ws.addRow({
      name: l.studentId?.fullName || '-',
      sid: l.studentId?.studentId || '-',
      roll: l.studentId?.rollNumber || '-',
      cls: `${l.classId?.name || '-'}${l.sectionId?.name ? ` - ${l.sectionId.name}` : ''}`,
      session: l.sessionId?.name || '-',
      totalFee: Number(l.totalFee || 0),
      discount: Number(l.discountAmount || 0),
      netPayable: Number(l.netPayable || 0),
      paid: Number(l.paidAmount || 0),
      balance: Number(l.balanceAmount || 0),
      status: l.isOverdue ? `${l.status} (Overdue)` : l.status,
      overdueDays: l.overdueDays || 0,
      phone: l.studentId?.guardianPhone || '-',
    });
  });

  const wsPay = wb.addWorksheet('All Payments (Unique IDs)');
  wsPay.columns = [
    { header: 'Payment ID', key: 'paymentId', width: 24 },
    { header: 'Receipt No', key: 'receiptNo', width: 18 },
    { header: 'Student Name', key: 'name', width: 22 },
    { header: 'Student ID', key: 'sid', width: 16 },
    { header: 'Class / Section', key: 'cls', width: 16 },
    { header: 'Installment', key: 'inst', width: 22 },
    { header: 'Amount (INR)', key: 'amount', width: 15 },
    { header: 'Mode', key: 'mode', width: 14 },
    { header: 'UTR / Ref', key: 'ref', width: 18 },
    { header: 'Paid Date', key: 'paidAt', width: 14 },
    { header: 'Cashier', key: 'cashier', width: 18 },
  ];
  wsPay.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  wsPay.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEA580C' } };
  items.forEach((l) => {
    (l.payments || []).forEach((p) => {
      wsPay.addRow({
        paymentId: p.paymentId || p.receiptNumber,
        receiptNo: p.receiptNumber,
        name: l.studentId?.fullName || '-',
        sid: l.studentId?.studentId || '-',
        cls: `${l.classId?.name || '-'}${l.sectionId?.name ? ` - ${l.sectionId.name}` : ''}`,
        inst: p.installmentLabel || 'General',
        amount: Number(p.amount || 0),
        mode: p.paymentMode || 'Cash',
        ref: p.referenceNo || '-',
        paidAt: p.paidAt ? new Date(p.paidAt).toLocaleDateString('en-IN') : '-',
        cashier: p.recordedByName || '-',
      });
    });
  });

  const buf = await wb.xlsx.writeBuffer();
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="ShikshaSetu_FeeReport_${new Date().toISOString().slice(0, 10)}.xlsx"`);
  return res.send(Buffer.from(buf));
});

export const downloadFeeReceiptPdf = asyncHandler(async (req, res) => {
  const { id, paymentId } = req.params;
  const ledger = await FeeLedger.findOne({ _id: id, schoolId: req.schoolId })
    .populate({
      path: 'studentId',
      select: 'fullName studentId admissionNumber rollNumber fatherName parentUserId userId',
    })
    .populate('classId', 'name')
    .populate('sectionId', 'name')
    .populate('sessionId', 'name')
    .lean();
  if (!ledger) throw new ApiError(404, 'Fee ledger not found.');

  if (req.user.role === 'student' && String(ledger.studentId?.userId) !== String(req.user._id)) {
    throw new ApiError(403, 'Not authorized.');
  }
  if (req.user.role === 'parent' && !isParentLinkedToStudent(req.user, req.parentProfile, ledger.studentId)) {
    throw new ApiError(403, 'Not authorized.');
  }

  const payment = (ledger.payments || []).find((p) => String(p._id) === String(paymentId));
  if (!payment) throw new ApiError(404, 'Payment receipt not found.');

  const school = await School.findById(req.schoolId).lean();
  const displayPaymentId = payment.paymentId || payment.receiptNumber;
  const qrPayload = JSON.stringify({
    paymentId: displayPaymentId,
    receiptNo: payment.receiptNumber,
    studentId: ledger.studentId?.studentId || '',
    amount: payment.amount,
    date: new Date(payment.paidAt).toISOString().slice(0, 10),
  });
  const qrBuf = await QRCode.toBuffer(qrPayload, { width: 120, margin: 1 });

  const buf = await new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 36 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.roundedRect(36, 36, 523, 610, 10).lineWidth(1.5).strokeColor('#0F2A4A').stroke();
    doc.rect(36, 36, 523, 72).fill('#0F2A4A');
    doc.rect(36, 106, 523, 5).fill('#EA580C');
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(17).text(school?.name || 'ShikshaSetu School', 50, 50, { width: 495, align: 'center' });
    doc.fillColor('#FED7AA').font('Helvetica-Bold').fontSize(10).text('OFFICIAL FEE PAYMENT RECEIPT', 50, 78, { width: 495, align: 'center' });

    doc.fillColor('#0F2A4A').font('Helvetica-Bold').fontSize(10).text(`Payment ID: ${displayPaymentId}`, 56, 124);
    doc.fillColor('#475569').font('Helvetica-Bold').fontSize(8.8).text(`Receipt No: ${payment.receiptNumber}`, 56, 139);
    doc.fillColor('#0F2A4A').font('Helvetica-Bold').fontSize(9.5).text(`Date: ${new Date(payment.paidAt).toLocaleDateString('en-IN')}`, 360, 124, { width: 179, align: 'right' });

    let y = 162;
    const details = [
      ['Student Name', ledger.studentId?.fullName || '-'],
      ['Student ID / Adm No', `${ledger.studentId?.studentId || '-'} / ${ledger.studentId?.admissionNumber || '-'}`],
      ['Class / Section / Roll', `${ledger.classId?.name || '-'} - ${ledger.sectionId?.name || '-'} (Roll: ${ledger.studentId?.rollNumber || '-'})`],
      ['Academic Session', ledger.sessionId?.name || '-'],
      ['Installment / Toward', payment.installmentLabel || 'General'],
      ['Payment Mode / Ref', `${payment.paymentMode}${payment.referenceNo ? ` (${payment.referenceNo})` : ''}`],
      ['Remarks', payment.remarks || '-'],
    ];
    details.forEach(([k, v], i) => {
      doc.rect(56, y, 483, 24).fillAndStroke(i % 2 === 0 ? '#FFFFFF' : '#F8FAFC', '#E2E8F0');
      doc.fillColor('#64748B').font('Helvetica-Bold').fontSize(9).text(k, 68, y + 7, { width: 160 });
      doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(9.5).text(String(v), 235, y + 7, { width: 290 });
      y += 24;
    });

    if ((ledger.feeHeads || []).length > 0) {
      y += 12;
      doc.fillColor('#0F2A4A').font('Helvetica-Bold').fontSize(9).text('CLASS FEE BREAKDOWN (ANNUAL)', 56, y);
      y += 14;
      ledger.feeHeads.forEach((h, i) => {
        doc.rect(56, y, 483, 20).fillAndStroke(i % 2 === 0 ? '#F8FAFC' : '#FFFFFF', '#E2E8F0');
        doc.fillColor('#334155').font('Helvetica').fontSize(8.5).text(h.name, 68, y + 5, { width: 320 });
        doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(8.5).text(`INR ${Number(h.amount || 0).toLocaleString('en-IN')}`, 395, y + 5, { width: 132, align: 'right' });
        y += 20;
      });
    }

    y += 16;
    doc.roundedRect(56, y, 483, 62, 8).fillAndStroke('#ECFDF5', '#10B981');
    doc.fillColor('#065F46').font('Helvetica-Bold').fontSize(9.5).text('AMOUNT RECEIVED', 72, y + 12);
    doc.fontSize(20).text(`INR ${Number(payment.amount).toLocaleString('en-IN')}/-`, 72, y + 28);
    doc.fontSize(8.5).fillColor('#0F2A4A').text(
      `Gross Fee: INR ${Number(ledger.totalFee || 0).toLocaleString('en-IN')}  |  Discount: INR ${Number(ledger.discountAmount || 0).toLocaleString('en-IN')}\nNet Payable: INR ${Number(ledger.netPayable).toLocaleString('en-IN')}  |  Paid: INR ${Number(ledger.paidAmount).toLocaleString('en-IN')}\nBalance Due: INR ${Number(ledger.balanceAmount).toLocaleString('en-IN')}`,
      250,
      y + 13,
      { width: 275, align: 'right', lineGap: 3 }
    );

    y += 88;
    doc.image(qrBuf, 56, y - 6, { width: 64, height: 64 });
    doc.fillColor('#475569').font('Helvetica-Bold').fontSize(8).text('VERIFY PAYMENT', 128, y + 6);
    doc.fillColor('#64748B').font('Helvetica').fontSize(7.5).text(`Unique ID: ${displayPaymentId}\nScan QR or enter ID in ShikshaSetu\nportal to verify this payment.`, 128, y + 18, { width: 220, lineGap: 2 });

    doc.moveTo(380, y + 32).lineTo(525, y + 32).lineWidth(0.7).strokeColor('#64748B').stroke();
    doc.fillColor('#0F2A4A').font('Helvetica-Bold').fontSize(8.5).text(
      payment.recordedByName ? `Cashier: ${payment.recordedByName}` : 'Authorized Signatory / Cashier',
      370,
      y + 36,
      { width: 165, align: 'center' }
    );

    doc.end();
  });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="FeeReceipt_${payment.receiptNumber}.pdf"`);
  return res.send(buf);
});
