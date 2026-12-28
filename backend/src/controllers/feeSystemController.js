import PDFDocument from 'pdfkit';
import {
  AcademicSession,
  ClassModel,
  FeeLedger,
  FeeStructure,
  School,
  Student,
} from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../utils/audit.js';
import { isParentLinkedToStudent } from '../middleware/auth.js';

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
  return sendSuccess(res, items);
});

export const upsertFeeStructure = asyncHandler(async (req, res) => {
  const { sessionId, classId, title, feeHeads = [], installments = [], lateFeePerDay = 0, remarks = '' } = req.body;
  if (!classId) throw new ApiError(400, 'Please select a class.');

  let sid = sessionId;
  if (!sid) {
    const cur =
      (await AcademicSession.findOne({ schoolId: req.schoolId, isCurrent: true }).lean()) ||
      (await AcademicSession.findOne({ schoolId: req.schoolId }).sort({ startDate: -1 }).lean());
    if (!cur) throw new ApiError(400, 'No academic session found.');
    sid = cur._id;
  }

  const cleanHeads = (Array.isArray(feeHeads) ? feeHeads : [])
    .filter((h) => h?.name && Number(h.amount) >= 0)
    .map((h) => ({ name: String(h.name).trim(), amount: Number(h.amount) }));
  const totalAnnualFee = cleanHeads.reduce((s, h) => s + h.amount, 0);
  if (totalAnnualFee <= 0) throw new ApiError(400, 'Total fee must be greater than 0.');

  const cleanInstallments = (Array.isArray(installments) ? installments : [])
    .filter((i) => i?.label && i?.dueDate && Number(i.amount) > 0)
    .map((i) => ({ label: String(i.label).trim(), dueDate: new Date(i.dueDate), amount: Number(i.amount) }));

  if (cleanInstallments.length === 0) {
    cleanInstallments.push({
      label: 'Full Annual Fee',
      dueDate: new Date(Date.now() + 30 * 86400000),
      amount: totalAnnualFee,
    });
  }

  const cls = await ClassModel.findById(classId).select('name').lean();
  const structure = await FeeStructure.findOneAndUpdate(
    { schoolId: req.schoolId, sessionId: sid, classId },
    {
      $set: {
        title: String(title || `${cls?.name || 'Class'} Fee Structure`).trim(),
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

  await logAudit({
    req,
    action: 'FEE_STRUCTURE_SAVED',
    entityType: 'FeeStructure',
    entityId: structure._id,
    details: { title: structure.title, totalAnnualFee, installments: cleanInstallments.length },
  });

  return sendSuccess(res, structure, 'Fee structure saved.', 201);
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
    if (!stu) return sendSuccess(res, { items: [], summary: { totalAssigned: 0, totalCollected: 0, totalPending: 0, paidCount: 0 } });
    filter.studentId = stu._id;
  } else if (req.user.role === 'parent') {
    const kids = await Student.find({
      schoolId: req.schoolId,
      $or: [{ parentUserId: req.user._id }, { _id: { $in: req.parentProfile?.studentIds || [] } }],
    }).select('_id').lean();
    filter.studentId = { $in: kids.map((k) => k._id) };
  } else {
    if (req.query.classId) filter.classId = req.query.classId;
    if (req.query.sectionId) filter.sectionId = req.query.sectionId;
    if (req.query.sessionId) filter.sessionId = req.query.sessionId;
    if (req.query.status && req.query.status !== 'All') filter.status = req.query.status;
  }

  const items = await FeeLedger.find(filter)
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

  let filtered = items;
  if (req.query.search) {
    const q = req.query.search.trim().toLowerCase();
    filtered = items.filter((l) =>
      String(l.studentId?.fullName || '').toLowerCase().includes(q) ||
      String(l.studentId?.studentId || '').toLowerCase().includes(q) ||
      String(l.studentId?.rollNumber || '').toLowerCase().includes(q)
    );
  }

  const summary = {
    totalAssigned: filtered.reduce((s, l) => s + Number(l.netPayable || 0), 0),
    totalCollected: filtered.reduce((s, l) => s + Number(l.paidAmount || 0), 0),
    totalPending: filtered.reduce((s, l) => s + Number(l.balanceAmount || 0), 0),
    paidCount: filtered.filter((l) => l.status === 'Paid').length,
    partialCount: filtered.filter((l) => l.status === 'Partial').length,
    pendingCount: filtered.filter((l) => l.status === 'Pending').length,
  };

  return sendSuccess(res, { items: filtered, summary });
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

  const year = new Date().getFullYear();
  const receiptNumber = `SS-FEE-${year}-${String(Date.now()).slice(-6)}`;
  ledger.payments.push({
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
    details: { receiptNumber, amount: payAmt, installmentLabel, paymentMode },
  });

  return sendSuccess(res, { ledger, receiptNumber }, `Payment of ₹${payAmt} recorded (Receipt: ${receiptNumber}).`, 201);
});

export const updateLedgerDiscount = asyncHandler(async (req, res) => {
  const ledger = await FeeLedger.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!ledger) throw new ApiError(404, 'Fee ledger not found.');
  ledger.discountAmount = Math.min(ledger.totalFee, Math.max(0, Number(req.body.discountAmount || 0)));
  if (req.body.remarks !== undefined) ledger.remarks = String(req.body.remarks);
  recalcLedger(ledger);
  await ledger.save();
  return sendSuccess(res, ledger, 'Discount updated.');
});

export const deleteFeeLedger = asyncHandler(async (req, res) => {
  const ledger = await FeeLedger.findOneAndDelete({ _id: req.params.id, schoolId: req.schoolId });
  if (!ledger) throw new ApiError(404, 'Fee ledger not found.');
  await logAudit({ req, action: 'FEE_LEDGER_DELETED', entityType: 'FeeLedger', entityId: ledger._id });
  return sendSuccess(res, null, 'Fee ledger deleted.');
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

  const buf = await new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 36 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.roundedRect(36, 36, 523, 470, 10).lineWidth(1.5).strokeColor('#0F2A4A').stroke();
    doc.rect(36, 36, 523, 72).fill('#0F2A4A');
    doc.rect(36, 106, 523, 5).fill('#EA580C');
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(17).text(school?.name || 'ShikshaSetu School', 50, 50, { width: 495, align: 'center' });
    doc.fillColor('#FED7AA').font('Helvetica-Bold').fontSize(10).text('OFFICIAL FEE PAYMENT RECEIPT', 50, 78, { width: 495, align: 'center' });

    doc.fillColor('#0F2A4A').font('Helvetica-Bold').fontSize(10).text(`Receipt No: ${payment.receiptNumber}`, 56, 128);
    doc.text(`Date: ${new Date(payment.paidAt).toLocaleDateString('en-IN')}`, 360, 128, { width: 179, align: 'right' });

    let y = 152;
    const details = [
      ['Student Name', ledger.studentId?.fullName || '-'],
      ['Student ID / Adm No', `${ledger.studentId?.studentId || '-'} / ${ledger.studentId?.admissionNumber || '-'}`],
      ['Class / Section / Roll', `${ledger.classId?.name || '-'} - ${ledger.sectionId?.name || '-'} (Roll: ${ledger.studentId?.rollNumber || '-'})`],
      ['Academic Session', ledger.sessionId?.name || '-'],
      ['Installment / Toward', payment.installmentLabel || 'General'],
      ['Payment Mode / Ref', `${payment.paymentMode}${payment.referenceNo ? ` (${payment.referenceNo})` : ''}`],
    ];
    details.forEach(([k, v], i) => {
      doc.rect(56, y, 483, 24).fillAndStroke(i % 2 === 0 ? '#FFFFFF' : '#F8FAFC', '#E2E8F0');
      doc.fillColor('#64748B').font('Helvetica-Bold').fontSize(9).text(k, 68, y + 7, { width: 160 });
      doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(9.5).text(String(v), 235, y + 7, { width: 290 });
      y += 24;
    });

    y += 18;
    doc.roundedRect(56, y, 483, 54, 8).fillAndStroke('#ECFDF5', '#10B981');
    doc.fillColor('#065F46').font('Helvetica-Bold').fontSize(10).text('AMOUNT RECEIVED', 72, y + 12);
    doc.fontSize(20).text(`INR ${Number(payment.amount).toLocaleString('en-IN')}/-`, 72, y + 26);
    doc.fontSize(9).fillColor('#0F2A4A').text(
      `Total Fee: INR ${ledger.netPayable.toLocaleString('en-IN')}  |  Total Paid: INR ${ledger.paidAmount.toLocaleString('en-IN')}  |  Balance Due: INR ${ledger.balanceAmount.toLocaleString('en-IN')}`,
      255,
      y + 22,
      { width: 270, align: 'right' }
    );

    y += 88;
    doc.moveTo(380, y + 24).lineTo(525, y + 24).lineWidth(0.7).strokeColor('#64748B').stroke();
    doc.fillColor('#0F2A4A').font('Helvetica-Bold').fontSize(8.5).text('Authorized Signatory / Cashier', 380, y + 28, { width: 145, align: 'center' });
    doc.fillColor('#64748B').font('Helvetica').fontSize(8).text('Computer-generated receipt via ShikshaSetu Portal.', 56, y + 28);

    doc.end();
  });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="FeeReceipt_${payment.receiptNumber}.pdf"`);
  return res.send(buf);
});
