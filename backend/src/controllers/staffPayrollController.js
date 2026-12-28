import PDFDocument from 'pdfkit';
import { School, StaffAttendance, StaffPayroll, User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../utils/audit.js';
import { generatePaymentId } from '../utils/paymentId.js';

const STAFF_ROLES = ['teacher', 'librarian', 'accountant'];

export const listStaffMembers = asyncHandler(async (req, res) => {
  const staff = await User.find({
    schoolId: req.schoolId,
    role: { $in: STAFF_ROLES },
    isActive: true,
  })
    .select('name email phone role designation monthlySalary isActive createdAt')
    .sort({ role: 1, name: 1 })
    .lean();
  return sendSuccess(res, staff);
});

export const updateStaffSalaryProfile = asyncHandler(async (req, res) => {
  const { monthlySalary, designation } = req.body;
  const user = await User.findOne({
    _id: req.params.id,
    schoolId: req.schoolId,
    role: { $in: STAFF_ROLES },
  });
  if (!user) throw new ApiError(404, 'Staff member not found.');

  if (monthlySalary !== undefined) {
    user.monthlySalary = Math.max(0, Math.round(Number(monthlySalary) || 0));
  }
  if (designation !== undefined) {
    user.designation = String(designation || '').trim();
  }
  await user.save();

  await logAudit({
    req,
    action: 'STAFF_SALARY_UPDATED',
    entityType: 'User',
    entityId: user._id,
    details: { name: user.name, monthlySalary: user.monthlySalary, designation: user.designation },
  });
  return sendSuccess(res, user, 'Staff salary profile updated.');
});

export const getStaffAttendance = asyncHandler(async (req, res) => {
  const staff = await User.find({
    schoolId: req.schoolId,
    role: { $in: STAFF_ROLES },
    isActive: true,
  })
    .select('name email phone role designation monthlySalary')
    .sort({ role: 1, name: 1 })
    .lean();

  if (req.query.month) {
    const month = String(req.query.month); // YYYY-MM
    const recs = await StaffAttendance.find({
      schoolId: req.schoolId,
      date: { $regex: `^${month}` },
    }).lean();

    const byUser = new Map();
    staff.forEach((s) => {
      byUser.set(String(s._id), {
        userId: s._id,
        name: s.name,
        role: s.role,
        designation: s.designation || '',
        Present: 0,
        Absent: 0,
        'Half Day': 0,
        Leave: 0,
        totalMarked: 0,
      });
    });

    recs.forEach((r) => {
      const bucket = byUser.get(String(r.userId));
      if (!bucket) return;
      bucket[r.status] = (bucket[r.status] || 0) + 1;
      bucket.totalMarked += 1;
    });

    return sendSuccess(res, { month, summary: Array.from(byUser.values()), records: recs });
  }

  const date = String(req.query.date || new Date().toISOString().slice(0, 10));
  const recs = await StaffAttendance.find({ schoolId: req.schoolId, date }).lean();
  const recMap = new Map(recs.map((r) => [String(r.userId), r]));

  const rows = staff.map((s) => {
    const r = recMap.get(String(s._id));
    return {
      userId: s._id,
      name: s.name,
      email: s.email,
      phone: s.phone,
      role: s.role,
      designation: s.designation || '',
      monthlySalary: s.monthlySalary || 0,
      status: r?.status || 'Present',
      checkInTime: r?.checkInTime || '',
      remarks: r?.remarks || '',
      alreadyMarked: Boolean(r),
    };
  });

  return sendSuccess(res, { date, rows, markedCount: recs.length });
});

export const markStaffAttendance = asyncHandler(async (req, res) => {
  const { date, records = [] } = req.body;
  if (!date || !Array.isArray(records) || records.length === 0) {
    throw new ApiError(400, 'Please provide date and attendance records.');
  }

  let saved = 0;
  for (const r of records) {
    if (!r.userId) continue;
    const status = ['Present', 'Absent', 'Half Day', 'Leave'].includes(r.status) ? r.status : 'Present';
    await StaffAttendance.findOneAndUpdate(
      { schoolId: req.schoolId, userId: r.userId, date },
      {
        $set: {
          status,
          checkInTime: String(r.checkInTime || '').trim(),
          remarks: String(r.remarks || '').trim(),
          markedBy: req.user._id,
        },
      },
      { upsert: true, new: true }
    );
    saved += 1;
  }

  await logAudit({
    req,
    action: 'STAFF_ATTENDANCE_MARKED',
    entityType: 'StaffAttendance',
    details: { date, saved },
  });

  return sendSuccess(res, { date, saved }, `Staff attendance saved for ${saved} member(s) on ${date}.`);
});

export const listPayroll = asyncHandler(async (req, res) => {
  const filter = { schoolId: req.schoolId };
  if (req.query.month) filter.month = String(req.query.month);
  if (req.query.status && req.query.status !== 'All') filter.status = req.query.status;

  const items = await StaffPayroll.find(filter).sort({ month: -1, staffName: 1 }).lean();
  const summary = {
    totalGross: items.reduce((s, x) => s + Number(x.baseSalary || 0) + Number(x.allowances || 0), 0),
    totalDeductions: items.reduce((s, x) => s + Number(x.deductions || 0) + Number(x.attendanceDeduction || 0), 0),
    totalNet: items.reduce((s, x) => s + Number(x.netSalary || 0), 0),
    totalPaid: items.filter((x) => x.status === 'Paid').reduce((s, x) => s + Number(x.netSalary || 0), 0),
    totalPending: items.filter((x) => x.status !== 'Paid').reduce((s, x) => s + Number(x.netSalary || 0), 0),
    paidCount: items.filter((x) => x.status === 'Paid').length,
    draftCount: items.filter((x) => x.status !== 'Paid').length,
  };
  return sendSuccess(res, { items, summary });
});

export const generateMonthlyPayroll = asyncHandler(async (req, res) => {
  const { month, workingDays = 26, applyAbsenceDeduction = true } = req.body;
  if (!month || !/^\d{4}-\d{2}$/.test(month)) {
    throw new ApiError(400, 'Please select a valid month (YYYY-MM).');
  }
  const wDays = Math.max(1, Math.min(31, Number(workingDays) || 26));

  const [staff, attRecs] = await Promise.all([
    User.find({ schoolId: req.schoolId, role: { $in: STAFF_ROLES }, isActive: true })
      .select('name role designation monthlySalary')
      .lean(),
    StaffAttendance.find({ schoolId: req.schoolId, date: { $regex: `^${month}` } }).lean(),
  ]);

  let generatedCount = 0;
  let skippedPaidCount = 0;

  for (const s of staff) {
    const existing = await StaffPayroll.findOne({ schoolId: req.schoolId, userId: s._id, month });
    if (existing && existing.status === 'Paid') {
      skippedPaidCount += 1;
      continue;
    }

    const mine = attRecs.filter((a) => String(a.userId) === String(s._id));
    const presentDays = mine.filter((a) => a.status === 'Present').length;
    const halfDays = mine.filter((a) => a.status === 'Half Day').length;
    const absentDays = mine.filter((a) => a.status === 'Absent').length;
    const leaveDays = mine.filter((a) => a.status === 'Leave').length;

    const baseSalary = Number(existing?.baseSalary ?? s.monthlySalary ?? 0);
    const allowances = Number(existing?.allowances ?? 0);
    const deductions = Number(existing?.deductions ?? 0);
    const perDay = baseSalary / wDays;
    const attendanceDeduction = applyAbsenceDeduction
      ? Math.round((absentDays + halfDays * 0.5) * perDay)
      : 0;
    const netSalary = Math.max(0, Math.round(baseSalary + allowances - deductions - attendanceDeduction));

    if (existing) {
      existing.workingDays = wDays;
      existing.presentDays = presentDays;
      existing.halfDays = halfDays;
      existing.absentDays = absentDays;
      existing.leaveDays = leaveDays;
      existing.attendanceDeduction = attendanceDeduction;
      existing.netSalary = netSalary;
      await existing.save();
    } else {
      await StaffPayroll.create({
        schoolId: req.schoolId,
        userId: s._id,
        month,
        staffName: s.name,
        staffRole: s.role,
        designation: s.designation || '',
        baseSalary,
        allowances,
        deductions,
        workingDays: wDays,
        presentDays,
        halfDays,
        absentDays,
        leaveDays,
        attendanceDeduction,
        netSalary,
        status: 'Draft',
        generatedBy: req.user._id,
      });
    }
    generatedCount += 1;
  }

  await logAudit({
    req,
    action: 'PAYROLL_GENERATED',
    entityType: 'StaffPayroll',
    details: { month, generatedCount, skippedPaidCount, applyAbsenceDeduction },
  });

  return sendSuccess(
    res,
    { generatedCount, skippedPaidCount },
    `Generated/refreshed payroll for ${generatedCount} staff member(s)${skippedPaidCount ? ` (${skippedPaidCount} already paid skipped)` : ''}.`
  );
});

export const updatePayrollItem = asyncHandler(async (req, res) => {
  const item = await StaffPayroll.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!item) throw new ApiError(404, 'Payroll record not found.');
  if (item.status === 'Paid') throw new ApiError(400, 'Paid salary slips cannot be edited.');

  if (req.body.baseSalary !== undefined) item.baseSalary = Math.max(0, Math.round(Number(req.body.baseSalary) || 0));
  if (req.body.allowances !== undefined) item.allowances = Math.max(0, Math.round(Number(req.body.allowances) || 0));
  if (req.body.deductions !== undefined) item.deductions = Math.max(0, Math.round(Number(req.body.deductions) || 0));
  if (req.body.attendanceDeduction !== undefined) {
    item.attendanceDeduction = Math.max(0, Math.round(Number(req.body.attendanceDeduction) || 0));
  }
  if (req.body.remarks !== undefined) item.remarks = String(req.body.remarks || '').trim();

  item.netSalary = Math.max(0, item.baseSalary + item.allowances - item.deductions - item.attendanceDeduction);
  await item.save();

  // Also sync base salary back to staff user profile if requested
  if (req.body.saveAsDefaultSalary) {
    await User.updateOne({ _id: item.userId }, { $set: { monthlySalary: item.baseSalary } });
  }

  return sendSuccess(res, item, 'Payroll record updated.');
});

export const markPayrollPaid = asyncHandler(async (req, res) => {
  const item = await StaffPayroll.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!item) throw new ApiError(404, 'Payroll record not found.');
  if (item.status === 'Paid') throw new ApiError(400, 'Salary already marked as Paid.');

  const paymentId = generatePaymentId('SALPAY');
  item.status = 'Paid';
  item.paymentId = paymentId;
  item.paymentMode = ['Bank Transfer', 'Cash', 'UPI', 'Cheque'].includes(req.body.paymentMode)
    ? req.body.paymentMode
    : 'Bank Transfer';
  item.referenceNo = String(req.body.referenceNo || '').trim();
  item.remarks = String(req.body.remarks || item.remarks || '').trim();
  item.paidAt = new Date();
  item.paidBy = req.user._id;
  item.paidByName = req.user.name || '';
  await item.save();

  await logAudit({
    req,
    action: 'SALARY_PAID',
    entityType: 'StaffPayroll',
    entityId: item._id,
    details: { staffName: item.staffName, month: item.month, netSalary: item.netSalary, paymentId },
  });

  return sendSuccess(res, item, `Salary of ₹${item.netSalary} marked PAID (ID: ${paymentId}).`);
});

export const deletePayrollItem = asyncHandler(async (req, res) => {
  const item = await StaffPayroll.findOneAndDelete({ _id: req.params.id, schoolId: req.schoolId });
  if (!item) throw new ApiError(404, 'Payroll record not found.');
  await logAudit({
    req,
    action: 'PAYROLL_DELETED',
    entityType: 'StaffPayroll',
    entityId: item._id,
    details: { staffName: item.staffName, month: item.month, status: item.status },
  });
  return sendSuccess(res, null, 'Payroll record deleted.');
});

export const downloadSalarySlipPdf = asyncHandler(async (req, res) => {
  const item = await StaffPayroll.findOne({ _id: req.params.id, schoolId: req.schoolId }).lean();
  if (!item) throw new ApiError(404, 'Payroll record not found.');

  const school = await School.findById(req.schoolId).lean();

  const buf = await new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 36 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.roundedRect(36, 36, 523, 520, 10).lineWidth(1.5).strokeColor('#0F2A4A').stroke();
    doc.rect(36, 36, 523, 72).fill('#0F2A4A');
    doc.rect(36, 106, 523, 5).fill('#EA580C');
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(17).text(school?.name || 'ShikshaSetu School', 50, 50, { width: 495, align: 'center' });
    doc.fillColor('#FED7AA').font('Helvetica-Bold').fontSize(10).text(`MONTHLY SALARY SLIP — ${item.month}`, 50, 78, { width: 495, align: 'center' });

    doc.fillColor('#0F2A4A').font('Helvetica-Bold').fontSize(9.5).text(`Staff Name: ${item.staffName}`, 56, 128);
    doc.text(`Role: ${item.staffRole.toUpperCase()}${item.designation ? ` (${item.designation})` : ''}`, 56, 143);
    doc.text(`Status: ${item.status.toUpperCase()}`, 360, 128, { width: 179, align: 'right' });
    if (item.paymentId) {
      doc.fillColor('#C2410C').text(`Payment ID: ${item.paymentId}`, 320, 143, { width: 219, align: 'right' });
    }

    let y = 172;
    doc.rect(56, y, 483, 28).fillAndStroke('#F8FAFC', '#CBD5E1');
    doc.fillColor('#0F2A4A').font('Helvetica-Bold').fontSize(8.8).text(
      `Working Days: ${item.workingDays}   |   Present: ${item.presentDays}   |   Half Day: ${item.halfDays}   |   Absent: ${item.absentDays}   |   Leave: ${item.leaveDays}`,
      64,
      y + 9,
      { width: 467, align: 'center' }
    );
    y += 42;

    // Earnings vs Deductions table
    const rows = [
      ['Base Monthly Salary', `INR ${Number(item.baseSalary).toLocaleString('en-IN')}`, 'Other Deductions (PF/Tax)', `INR ${Number(item.deductions).toLocaleString('en-IN')}`],
      ['Allowances / Bonus', `INR ${Number(item.allowances).toLocaleString('en-IN')}`, 'Absence Deduction', `INR ${Number(item.attendanceDeduction).toLocaleString('en-IN')}`],
    ];
    doc.rect(56, y, 241, 24).fill('#0F2A4A');
    doc.rect(298, y, 241, 24).fill('#9A3412');
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(9).text('EARNINGS', 68, y + 7);
    doc.text('DEDUCTIONS', 310, y + 7);
    y += 24;

    rows.forEach(([ek, ev, dk, dv], idx) => {
      const bg = idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
      doc.rect(56, y, 241, 24).fillAndStroke(bg, '#E2E8F0');
      doc.rect(298, y, 241, 24).fillAndStroke(bg, '#E2E8F0');
      doc.fillColor('#334155').font('Helvetica').fontSize(8.8).text(ek, 66, y + 7, { width: 135 });
      doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(8.8).text(ev, 200, y + 7, { width: 88, align: 'right' });
      doc.fillColor('#334155').font('Helvetica').fontSize(8.8).text(dk, 308, y + 7, { width: 135 });
      doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(8.8).text(dv, 442, y + 7, { width: 88, align: 'right' });
      y += 24;
    });

    y += 22;
    doc.roundedRect(56, y, 483, 62, 8).fillAndStroke('#ECFDF5', '#10B981');
    doc.fillColor('#065F46').font('Helvetica-Bold').fontSize(10).text('NET SALARY PAYABLE', 72, y + 12);
    doc.fontSize(22).text(`INR ${Number(item.netSalary).toLocaleString('en-IN')}/-`, 72, y + 27);
    doc.fontSize(8.8).fillColor('#0F2A4A').text(
      item.paidAt
        ? `Paid on: ${new Date(item.paidAt).toLocaleDateString('en-IN')}\nMode: ${item.paymentMode}${item.referenceNo ? ` (${item.referenceNo})` : ''}`
        : 'Status: Draft / Pending Payment',
      300,
      y + 18,
      { width: 225, align: 'right', lineGap: 3 }
    );

    if (item.remarks) {
      y += 78;
      doc.fillColor('#475569').font('Helvetica').fontSize(8.5).text(`Remarks: ${item.remarks}`, 56, y);
    }

    y = 485;
    doc.moveTo(56, y).lineTo(200, y).lineWidth(0.7).strokeColor('#64748B').stroke();
    doc.moveTo(380, y).lineTo(525, y).lineWidth(0.7).strokeColor('#64748B').stroke();
    doc.fillColor('#0F2A4A').font('Helvetica-Bold').fontSize(8.5).text('Employee Signature', 56, y + 6, { width: 144, align: 'center' });
    doc.text('Accountant / Headmaster', 380, y + 6, { width: 145, align: 'center' });

    doc.end();
  });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="SalarySlip_${item.staffName.replace(/\s+/g, '_')}_${item.month}.pdf"`);
  return res.send(buf);
});
