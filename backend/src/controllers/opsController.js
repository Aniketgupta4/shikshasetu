import crypto from 'crypto';
import { Readable } from 'stream';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import {
  AcademicSession,
  Attendance,
  ClassModel,
  Exam,
  ExamSeatingPlan,
  ExamSubject,
  LeaveApplication,
  School,
  SchoolEvent,
  Section,
  Student,
  SubstituteAssignment,
  TeacherProfile,
  Timetable,
  User,
} from '../models/index.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../utils/audit.js';
import { getTeacherAssignedSectionIds, isParentLinkedToStudent } from '../middleware/auth.js';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function pdfToBuffer(buildFn) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 28 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    Promise.resolve(buildFn(doc))
      .then(() => doc.end())
      .catch(reject);
  });
}

function getDayName(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return WEEKDAYS[dt.getUTCDay()];
}

function dateBounds(dateStr) {
  return {
    start: new Date(`${dateStr}T00:00:00.000Z`),
    end: new Date(`${dateStr}T23:59:59.999Z`),
  };
}

async function parseSpreadsheetBuffer(file) {
  if (!file) throw new ApiError(400, 'Please upload an .xlsx or .csv file.');
  const wb = new ExcelJS.Workbook();
  if (/\.csv$/i.test(file.originalname || '')) {
    await wb.csv.read(Readable.from(file.buffer));
  } else {
    await wb.xlsx.load(file.buffer);
  }
  const sheet = wb.worksheets[0];
  if (!sheet || sheet.rowCount < 2) {
    throw new ApiError(400, 'Spreadsheet is empty or missing data rows.');
  }
  const headers = [];
  sheet.getRow(1).eachCell({ includeEmpty: true }, (cell, colNumber) => {
    headers[colNumber] = String(cell.value ?? '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
  });
  const rows = [];
  for (let r = 2; r <= sheet.rowCount; r++) {
    const rowObj = {};
    let hasValue = false;
    const row = sheet.getRow(r);
    headers.forEach((h, col) => {
      if (!h) return;
      const raw = row.getCell(col).value;
      let val = '';
      if (raw instanceof Date) {
        val = raw.toISOString().slice(0, 10);
      } else if (raw && typeof raw === 'object') {
        val = raw.text ?? raw.result ?? '';
      } else {
        val = raw ?? '';
      }
      const s = String(val).trim();
      if (s) hasValue = true;
      rowObj[h] = s;
    });
    if (hasValue) rows.push({ _rowNumber: r, ...rowObj });
  }
  return rows;
}

// ============================================================
// 1. TEACHER LEAVE -> AUTO PROXY / SUBSTITUTE PERIOD ASSIGN
// ============================================================

export const getNeededSubstitutes = asyncHandler(async (req, res) => {
  const dateStr = (req.query.date || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const day = getDayName(dateStr);
  const { start, end } = dateBounds(dateStr);

  if (day === 'Sunday') {
    return sendSuccess(res, { date: dateStr, day, absentTeachers: [], slots: [] });
  }

  // Approved teacher leaves covering dateStr
  const leaves = await LeaveApplication.find({
    schoolId: req.schoolId,
    applicantType: 'teacher',
    status: 'Approved',
    startDate: { $lte: end },
    endDate: { $gte: start },
  })
    .populate('teacherUserId', 'name email phone')
    .lean();

  const absentUserIds = new Set(leaves.map((l) => String(l.teacherUserId?._id || l.teacherUserId)).filter(Boolean));
  const leaveByTeacher = new Map();
  leaves.forEach((l) => {
    const tid = String(l.teacherUserId?._id || l.teacherUserId);
    if (tid) leaveByTeacher.set(tid, l);
  });

  // Load all published/active timetables for the school
  const timetables = await Timetable.find({ schoolId: req.schoolId })
    .populate('classId', 'name')
    .populate('sectionId', 'name')
    .lean();

  // Map busy teachers per period number on this day
  const busyByPeriod = new Map();
  timetables.forEach((tt) => {
    (tt.periods || []).forEach((p) => {
      if (p.isBreak || p.day !== day || !p.teacherId) return;
      const key = p.periodNumber;
      if (!busyByPeriod.has(key)) busyByPeriod.set(key, new Set());
      busyByPeriod.get(key).add(String(p.teacherId));
    });
  });

  // Existing substitute assignments for this date
  const existing = await SubstituteAssignment.find({ schoolId: req.schoolId, date: dateStr })
    .populate('substituteTeacherId', 'name email')
    .populate('absentTeacherId', 'name email')
    .populate('classId', 'name')
    .populate('sectionId', 'name')
    .lean();

  const existingByKey = new Map();
  const proxyBusyByPeriod = new Map();
  existing.forEach((ex) => {
    existingByKey.set(`${ex.periodNumber}:${ex.sectionId?._id || ex.sectionId}`, ex);
    if (!proxyBusyByPeriod.has(ex.periodNumber)) proxyBusyByPeriod.set(ex.periodNumber, new Set());
    proxyBusyByPeriod.get(ex.periodNumber).add(String(ex.substituteTeacherId?._id || ex.substituteTeacherId));
  });

  // All active teachers in school
  const activeProfiles = await TeacherProfile.find({ schoolId: req.schoolId, isActive: true })
    .populate('userId', 'name email phone isActive')
    .lean();
  const activeTeachers = activeProfiles
    .filter((tp) => tp.userId && tp.userId.isActive !== false)
    .map((tp) => ({
      _id: tp.userId._id,
      name: tp.userId.name,
      email: tp.userId.email,
      department: tp.department,
      employeeId: tp.employeeId,
    }));

  // Build needed proxy slots for absent teachers
  const slots = [];
  timetables.forEach((tt) => {
    (tt.periods || []).forEach((p) => {
      if (p.isBreak || p.day !== day || !p.teacherId) return;
      const tid = String(p.teacherId);
      if (!absentUserIds.has(tid)) return;

      const leave = leaveByTeacher.get(tid);
      const assigned = existingByKey.get(`${p.periodNumber}:${tt.sectionId?._id || tt.sectionId}`) || null;
      const busySet = busyByPeriod.get(p.periodNumber) || new Set();
      const proxySet = proxyBusyByPeriod.get(p.periodNumber) || new Set();

      const freeTeachers = activeTeachers.filter((t) => {
        const sid = String(t._id);
        if (absentUserIds.has(sid)) return false;
        if (busySet.has(sid)) return false;
        if (proxySet.has(sid) && String(assigned?.substituteTeacherId?._id || assigned?.substituteTeacherId) !== sid) {
          return false;
        }
        return true;
      });

      slots.push({
        date: dateStr,
        day,
        periodNumber: p.periodNumber,
        startTime: p.startTime,
        endTime: p.endTime,
        classId: tt.classId?._id || tt.classId,
        className: tt.classId?.name || '',
        sectionId: tt.sectionId?._id || tt.sectionId,
        sectionName: tt.sectionId?.name || '',
        subjectId: p.subjectId || null,
        subjectName: p.subjectName || '',
        room: p.room || '',
        absentTeacherId: tid,
        absentTeacherName: leave?.teacherUserId?.name || p.teacherName || 'Teacher',
        leaveApplicationId: leave?._id || null,
        leaveType: leave?.leaveType || '',
        assigned,
        freeTeachers,
      });
    });
  });

  slots.sort((a, b) => a.periodNumber - b.periodNumber || a.className.localeCompare(b.className));

  return sendSuccess(res, {
    date: dateStr,
    day,
    absentTeachers: leaves.map((l) => ({
      leaveId: l._id,
      userId: l.teacherUserId?._id,
      name: l.teacherUserId?.name,
      leaveType: l.leaveType,
      startDate: l.startDate,
      endDate: l.endDate,
    })),
    slots,
    existingAssignments: existing,
    allTeachers: activeTeachers,
  });
});

export const assignSubstitute = asyncHandler(async (req, res) => {
  const {
    date,
    periodNumber,
    startTime,
    endTime,
    classId,
    sectionId,
    subjectId,
    subjectName,
    room,
    absentTeacherId,
    substituteTeacherId,
    leaveApplicationId,
    note,
  } = req.body;

  if (!date || !periodNumber || !classId || !sectionId || !absentTeacherId || !substituteTeacherId) {
    throw new ApiError(400, 'Date, period, class, section, absent teacher, and substitute teacher are required.');
  }
  const day = getDayName(date);
  if (day === 'Sunday') throw new ApiError(400, 'Cannot assign substitute on Sunday.');

  if (String(absentTeacherId) === String(substituteTeacherId)) {
    throw new ApiError(400, 'Substitute teacher cannot be the same as the absent teacher.');
  }

  // Conflict check: is substitute already assigned another proxy in same date & period?
  const clashProxy = await SubstituteAssignment.findOne({
    schoolId: req.schoolId,
    date,
    periodNumber: Number(periodNumber),
    substituteTeacherId,
    sectionId: { $ne: sectionId },
  }).lean();
  if (clashProxy) {
    throw new ApiError(409, 'This teacher is already assigned another proxy during this period.');
  }

  // Conflict check: does substitute teach a regular period at the same day & period?
  const clashRegular = await Timetable.findOne({
    schoolId: req.schoolId,
    periods: {
      $elemMatch: {
        day,
        periodNumber: Number(periodNumber),
        isBreak: { $ne: true },
        teacherId: substituteTeacherId,
      },
    },
  }).lean();
  if (clashRegular) {
    throw new ApiError(409, 'This teacher already has a regular scheduled class during this period.');
  }

  const assignment = await SubstituteAssignment.findOneAndUpdate(
    { schoolId: req.schoolId, date, periodNumber: Number(periodNumber), sectionId },
    {
      $set: {
        day,
        startTime: startTime || '',
        endTime: endTime || '',
        classId,
        subjectId: subjectId || null,
        subjectName: subjectName || '',
        room: room || '',
        absentTeacherId,
        substituteTeacherId,
        leaveApplicationId: leaveApplicationId || null,
        note: note || '',
        assignedBy: req.user._id,
      },
    },
    { new: true, upsert: true }
  )
    .populate('substituteTeacherId', 'name email')
    .populate('absentTeacherId', 'name email')
    .populate('classId', 'name')
    .populate('sectionId', 'name');

  await logAudit({
    req,
    action: 'SUBSTITUTE_ASSIGNED',
    entityType: 'SubstituteAssignment',
    entityId: assignment._id,
    details: { date, periodNumber, sectionId, substituteTeacherId },
  });

  return sendSuccess(res, assignment, 'Substitute teacher assigned.', 201);
});

export const listSubstitutes = asyncHandler(async (req, res) => {
  const filter = { schoolId: req.schoolId };
  if (req.query.date) filter.date = req.query.date;
  if (req.user.role === 'teacher') {
    filter.$or = [{ substituteTeacherId: req.user._id }, { absentTeacherId: req.user._id }];
  }
  const items = await SubstituteAssignment.find(filter)
    .populate('classId', 'name')
    .populate('sectionId', 'name')
    .populate('absentTeacherId', 'name email')
    .populate('substituteTeacherId', 'name email')
    .sort({ date: -1, periodNumber: 1 })
    .limit(200)
    .lean();
  return sendSuccess(res, items);
});

export const deleteSubstitute = asyncHandler(async (req, res) => {
  const doc = await SubstituteAssignment.findOneAndDelete({ _id: req.params.id, schoolId: req.schoolId });
  if (!doc) throw new ApiError(404, 'Substitute assignment not found.');
  return sendSuccess(res, null, 'Substitute assignment removed.');
});

// ============================================================
// 2. LOW ATTENDANCE (< 75%) AUTO ALERT
// ============================================================

export const getLowAttendanceAlerts = asyncHandler(async (req, res) => {
  const threshold = Math.min(100, Math.max(1, Number(req.query.threshold || 75)));
  const attFilter = { schoolId: req.schoolId, subjectId: null };
  const studentFilter = { schoolId: req.schoolId, status: 'active' };

  if (req.user.role === 'teacher') {
    const allowed = getTeacherAssignedSectionIds(req.teacherProfile);
    if (req.query.sectionId) {
      if (!allowed.includes(String(req.query.sectionId))) {
        throw new ApiError(403, 'Not assigned to this section.');
      }
      attFilter.sectionId = req.query.sectionId;
      studentFilter.sectionId = req.query.sectionId;
    } else {
      attFilter.sectionId = { $in: allowed };
      studentFilter.sectionId = { $in: allowed };
    }
  } else {
    if (req.query.classId) {
      attFilter.classId = req.query.classId;
      studentFilter.classId = req.query.classId;
    }
    if (req.query.sectionId) {
      attFilter.sectionId = req.query.sectionId;
      studentFilter.sectionId = req.query.sectionId;
    }
  }

  if (req.query.month) {
    attFilter.date = { $regex: `^${req.query.month}` };
  }

  const [students, records, holidayEvents] = await Promise.all([
    Student.find(studentFilter)
      .populate('classId', 'name')
      .populate('sectionId', 'name')
      .select('fullName studentId admissionNumber rollNumber fatherName guardianName guardianPhone classId sectionId')
      .lean(),
    Attendance.find(attFilter).select('studentId date status').lean(),
    SchoolEvent.find({ schoolId: req.schoolId, eventType: 'Holiday' }).select('startDate endDate').lean(),
  ]);

  const holidayDates = new Set();
  holidayEvents.forEach((ev) => {
    const cur = new Date(ev.startDate);
    const end = new Date(ev.endDate || ev.startDate);
    while (cur <= end) {
      holidayDates.add(cur.toISOString().slice(0, 10));
      cur.setUTCDate(cur.getUTCDate() + 1);
    }
  });

  const statsMap = new Map();
  records.forEach((r) => {
    if (holidayDates.has(r.date)) return;
    const sid = String(r.studentId);
    if (!statsMap.has(sid)) statsMap.set(sid, { present: 0, absent: 0, leave: 0, total: 0 });
    const s = statsMap.get(sid);
    s.total += 1;
    if (r.status === 'Present') s.present += 1;
    else if (r.status === 'Absent') s.absent += 1;
    else if (r.status === 'Leave') s.leave += 1;
  });

  const alerts = [];
  students.forEach((stu) => {
    const st = statsMap.get(String(stu._id));
    if (!st || st.total === 0) return;
    const percentage = Number(((st.present / st.total) * 100).toFixed(1));
    if (percentage < threshold) {
      alerts.push({
        _id: stu._id,
        studentId: stu.studentId,
        fullName: stu.fullName,
        rollNumber: stu.rollNumber || '-',
        className: stu.classId?.name || '-',
        sectionName: stu.sectionId?.name || '-',
        fatherName: stu.fatherName || stu.guardianName || '',
        guardianPhone: stu.guardianPhone || '',
        present: st.present,
        absent: st.absent,
        leave: st.leave,
        total: st.total,
        percentage,
        severity: percentage < 60 ? 'critical' : 'warning',
      });
    }
  });

  alerts.sort((a, b) => a.percentage - b.percentage);

  return sendSuccess(res, {
    threshold,
    totalEvaluated: statsMap.size,
    alertCount: alerts.length,
    criticalCount: alerts.filter((a) => a.severity === 'critical').length,
    students: alerts,
  });
});

// ============================================================
// 3. EXAM ADMIT CARD PDF (SINGLE & BULK) + SEATING PLAN PDF
// ============================================================

async function drawAdmitCard(doc, { school, exam, student, subjects, seatInfo, x, y, w, h }) {
  if (!student.verificationToken) {
    student.verificationToken = crypto.randomBytes(16).toString('hex');
    await Student.updateOne({ _id: student._id }, { $set: { verificationToken: student.verificationToken } });
  }
  const siteBase = env.corsOrigin.split(',')[0].trim().replace(/\/+$/, '');
  const qrPng = await QRCode.toBuffer(`${siteBase}/track-application?studentToken=${student.verificationToken}`, {
    width: 100,
    margin: 1,
    color: { dark: '#0F2A4A', light: '#FFFFFF' },
  });

  // Outer card frame
  doc.roundedRect(x, y, w, h, 6).lineWidth(1.2).strokeColor('#0F2A4A').stroke();
  // Header band
  doc.rect(x, y, w, 46).fill('#0F2A4A');
  doc.rect(x, y + 44, w, 4).fill('#EA580C');
  doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(12).text(school?.name || 'ShikshaSetu School', x + 12, y + 9, { width: w - 24, align: 'center' });
  doc.fillColor('#FED7AA').font('Helvetica-Bold').fontSize(8.5).text(`ADMIT CARD / HALL TICKET  •  ${exam.name}`, x + 12, y + 26, { width: w - 24, align: 'center' });

  // Student info
  let sy = y + 58;
  const details = [
    ['Student Name', student.fullName],
    ['Student ID / Adm No', `${student.studentId} / ${student.admissionNumber}`],
    ['Class & Section', `${student.classId?.name || ''} - ${student.sectionId?.name || ''}`],
    ['Roll Number', student.rollNumber || 'TBD'],
    ['Father / Mother', `${student.fatherName || '-'} / ${student.motherName || '-'}`],
    ['Exam Room / Seat', seatInfo ? `${seatInfo.roomName}  |  Seat #${seatInfo.seatNumber}` : 'As per Notice Board'],
  ];
  details.forEach(([k, v]) => {
    doc.fillColor('#64748B').font('Helvetica-Bold').fontSize(7.5).text(`${k}:`, x + 14, sy, { width: 105 });
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(8.2).text(String(v), x + 122, sy, { width: w - 210 });
    sy += 14;
  });

  // QR on right
  doc.image(qrPng, x + w - 82, y + 58, { width: 68, height: 68 });
  doc.fillColor('#64748B').font('Helvetica').fontSize(6).text('Scan to Verify', x + w - 82, y + 128, { width: 68, align: 'center' });

  // Schedule mini-table
  let ty = y + 148;
  doc.rect(x + 12, ty, w - 24, 16).fill('#FFF7ED');
  doc.fillColor('#EA580C').font('Helvetica-Bold').fontSize(7.2).text('Subject', x + 18, ty + 4.5, { width: 200 });
  doc.text('Exam Date', x + 230, ty + 4.5, { width: 100 });
  doc.text('Max Marks', x + 340, ty + 4.5, { width: 80 });
  doc.text('Invigilator Sign', x + w - 108, ty + 4.5, { width: 88, align: 'right' });
  ty += 16;

  const list = subjects.slice(0, 7);
  if (list.length === 0) {
    doc.rect(x + 12, ty, w - 24, 18).strokeColor('#E2E8F0').lineWidth(0.5).stroke();
    doc.fillColor('#64748B').font('Helvetica').fontSize(7.2).text(
      `Exam Window: ${new Date(exam.startDate).toLocaleDateString('en-IN')} – ${new Date(exam.endDate).toLocaleDateString('en-IN')} (Subject schedule as notified by school)`,
      x + 18,
      ty + 5,
      { width: w - 36 }
    );
    ty += 18;
  } else {
    list.forEach((es, idx) => {
      doc.rect(x + 12, ty, w - 24, 15).fillAndStroke(idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC', '#E2E8F0');
      doc.fillColor('#0F172A').font('Helvetica').fontSize(7.2).text(es.subjectId?.name || 'Subject', x + 18, ty + 4, { width: 200 });
      doc.text(es.examDate ? new Date(es.examDate).toLocaleDateString('en-IN') : 'TBA', x + 230, ty + 4, { width: 100 });
      doc.text(String(es.maxMarks), x + 340, ty + 4, { width: 80 });
      doc.text('___________', x + w - 108, ty + 4, { width: 88, align: 'right' });
      ty += 15;
    });
  }

  // Footer instructions & signatures
  const fy = y + h - 46;
  doc.fillColor('#475569').font('Helvetica').fontSize(6.5).text(
    'Instructions: Carry this Admit Card daily. Arrive 15 mins before exam. Electronic gadgets are prohibited.',
    x + 14,
    fy,
    { width: w - 28 }
  );
  doc.moveTo(x + 18, y + h - 18).lineTo(x + 138, y + h - 18).lineWidth(0.6).strokeColor('#64748B').stroke();
  doc.fillColor('#0F2A4A').font('Helvetica-Bold').fontSize(7).text('Student Signature', x + 18, y + h - 15, { width: 120, align: 'center' });
  doc.moveTo(x + w - 148, y + h - 18).lineTo(x + w - 18, y + h - 18).stroke();
  doc.text('Headmaster / Controller', x + w - 148, y + h - 15, { width: 130, align: 'center' });
}

function buildSeatLookupMap(seatingPlan) {
  const map = new Map();
  if (!seatingPlan) return map;
  (seatingPlan.rooms || []).forEach((rm) => {
    (rm.seats || []).forEach((st) => {
      map.set(String(st.studentId), { roomName: rm.roomName, seatNumber: st.seatNumber });
    });
  });
  return map;
}

export const downloadSingleAdmitCardPdf = asyncHandler(async (req, res) => {
  const { examId, studentId } = req.params;
  const [exam, student, school, seatingPlan] = await Promise.all([
    Exam.findOne({ _id: examId, schoolId: req.schoolId }).lean(),
    Student.findOne({ _id: studentId, schoolId: req.schoolId })
      .populate('classId', 'name')
      .populate('sectionId', 'name')
      .lean(),
    School.findById(req.schoolId).lean(),
    ExamSeatingPlan.findOne({ schoolId: req.schoolId, examId }).lean(),
  ]);
  if (!exam) throw new ApiError(404, 'Exam not found.');
  if (!student) throw new ApiError(404, 'Student not found.');

  if (req.user.role === 'student' && String(student.userId) !== String(req.user._id)) {
    throw new ApiError(403, 'Not authorized.');
  }
  if (req.user.role === 'parent' && !isParentLinkedToStudent(req.user, req.parentProfile, student)) {
    throw new ApiError(403, 'Not authorized.');
  }

  const subjects = await ExamSubject.find({ schoolId: req.schoolId, examId, classId: student.classId?._id || student.classId })
    .populate('subjectId', 'name code')
    .sort({ examDate: 1 })
    .lean();
  const seatMap = buildSeatLookupMap(seatingPlan);

  const buf = await pdfToBuffer(async (doc) => {
    await drawAdmitCard(doc, {
      school,
      exam,
      student,
      subjects,
      seatInfo: seatMap.get(String(student._id)) || null,
      x: 28,
      y: 40,
      w: 539,
      h: 350,
    });
  });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="AdmitCard_${student.studentId}.pdf"`);
  res.send(buf);
});

export const downloadBulkAdmitCardsPdf = asyncHandler(async (req, res) => {
  const { examId } = req.params;
  const { classId, sectionId } = req.query;
  const exam = await Exam.findOne({ _id: examId, schoolId: req.schoolId }).lean();
  if (!exam) throw new ApiError(404, 'Exam not found.');

  const stuFilter = { schoolId: req.schoolId, status: 'active' };
  if (classId) stuFilter.classId = classId;
  else if (exam.classIds?.length) stuFilter.classId = { $in: exam.classIds };
  if (sectionId) stuFilter.sectionId = sectionId;

  const [students, school, seatingPlan, allExamSubjects] = await Promise.all([
    Student.find(stuFilter)
      .populate('classId', 'name')
      .populate('sectionId', 'name')
      .sort({ classId: 1, sectionId: 1, rollNumber: 1, fullName: 1 })
      .limit(400)
      .lean(),
    School.findById(req.schoolId).lean(),
    ExamSeatingPlan.findOne({ schoolId: req.schoolId, examId }).lean(),
    ExamSubject.find({ schoolId: req.schoolId, examId }).populate('subjectId', 'name code').sort({ examDate: 1 }).lean(),
  ]);
  if (students.length === 0) throw new ApiError(404, 'No active students found for selected filter.');

  const seatMap = buildSeatLookupMap(seatingPlan);
  const subjectsByClass = new Map();
  allExamSubjects.forEach((es) => {
    const cid = String(es.classId);
    if (!subjectsByClass.has(cid)) subjectsByClass.set(cid, []);
    subjectsByClass.get(cid).push(es);
  });

  // 2 Admit Cards per A4 portrait page
  const buf = await pdfToBuffer(async (doc) => {
    for (let i = 0; i < students.length; i++) {
      if (i > 0 && i % 2 === 0) doc.addPage();
      const slot = i % 2;
      const student = students[i];
      const subjects = subjectsByClass.get(String(student.classId?._id || student.classId)) || [];
      await drawAdmitCard(doc, {
        school,
        exam,
        student,
        subjects,
        seatInfo: seatMap.get(String(student._id)) || null,
        x: 28,
        y: slot === 0 ? 32 : 430,
        w: 539,
        h: 365,
      });
      if (slot === 0 && i + 1 < students.length) {
        doc.dash(5, { space: 5 }).moveTo(28, 414).lineTo(567, 414).lineWidth(0.5).strokeColor('#94A3B8').stroke().undash();
      }
    }
  });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="Bulk_AdmitCards_${exam.name.replace(/[^a-zA-Z0-9]+/g, '_')}.pdf"`);
  res.send(buf);
});

export const getSeatingPlan = asyncHandler(async (req, res) => {
  const plan = await ExamSeatingPlan.findOne({ schoolId: req.schoolId, examId: req.params.examId }).lean();
  return sendSuccess(res, plan);
});

export const generateSeatingPlan = asyncHandler(async (req, res) => {
  const { rooms = [], strategy = 'alternating', classIds } = req.body;
  const exam = await Exam.findOne({ _id: req.params.examId, schoolId: req.schoolId }).lean();
  if (!exam) throw new ApiError(404, 'Exam not found.');
  if (!Array.isArray(rooms) || rooms.length === 0) {
    throw new ApiError(400, 'Please provide at least one room with name and capacity.');
  }

  const targetClasses = Array.isArray(classIds) && classIds.length > 0 ? classIds : exam.classIds || [];
  const stuFilter = { schoolId: req.schoolId, status: 'active' };
  if (targetClasses.length > 0) stuFilter.classId = { $in: targetClasses };

  const students = await Student.find(stuFilter)
    .populate('classId', 'name')
    .populate('sectionId', 'name')
    .sort({ classId: 1, sectionId: 1, rollNumber: 1, fullName: 1 })
    .lean();

  // Order students: sequential or alternating across classes
  let ordered = [];
  if (strategy === 'alternating') {
    const groups = new Map();
    students.forEach((s) => {
      const k = `${s.classId?.name || ''}-${s.sectionId?.name || ''}`;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(s);
    });
    const buckets = Array.from(groups.values());
    let added = true;
    let idx = 0;
    while (added) {
      added = false;
      for (const b of buckets) {
        if (idx < b.length) {
          ordered.push(b[idx]);
          added = true;
        }
      }
      idx += 1;
    }
  } else {
    ordered = students;
  }

  let cursor = 0;
  const plannedRooms = rooms.map((r) => {
    const cap = Math.max(1, Number(r.capacity || 30));
    const seats = [];
    for (let s = 1; s <= cap && cursor < ordered.length; s++, cursor++) {
      const stu = ordered[cursor];
      seats.push({
        seatNumber: s,
        studentId: stu._id,
        studentCode: stu.studentId,
        studentName: stu.fullName,
        rollNumber: stu.rollNumber || '-',
        className: stu.classId?.name || '',
        sectionName: stu.sectionId?.name || '',
      });
    }
    return { roomName: String(r.roomName || 'Room').trim(), capacity: cap, seats };
  });

  const plan = await ExamSeatingPlan.findOneAndUpdate(
    { schoolId: req.schoolId, examId: exam._id },
    {
      $set: {
        strategy,
        rooms: plannedRooms,
        totalStudents: ordered.length,
        unassignedCount: Math.max(0, ordered.length - cursor),
        generatedBy: req.user._id,
        generatedAt: new Date(),
      },
    },
    { new: true, upsert: true }
  );

  await logAudit({
    req,
    action: 'SEATING_PLAN_GENERATED',
    entityType: 'ExamSeatingPlan',
    entityId: plan._id,
    details: { examId: exam._id, strategy, totalStudents: ordered.length, rooms: rooms.length },
  });

  return sendSuccess(res, plan, 'Seating plan generated successfully.');
});

export const downloadSeatingPlanPdf = asyncHandler(async (req, res) => {
  const [exam, plan, school] = await Promise.all([
    Exam.findOne({ _id: req.params.examId, schoolId: req.schoolId }).lean(),
    ExamSeatingPlan.findOne({ schoolId: req.schoolId, examId: req.params.examId }).lean(),
    School.findById(req.schoolId).lean(),
  ]);
  if (!exam || !plan) throw new ApiError(404, 'Seating plan not found. Generate one first.');

  const buf = await pdfToBuffer((doc) => {
    (plan.rooms || []).forEach((rm, rIdx) => {
      if (rIdx > 0) doc.addPage();
      doc.rect(28, 28, 539, 58).fill('#0F2A4A');
      doc.rect(28, 84, 539, 4).fill('#EA580C');
      doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(14).text(school?.name || 'ShikshaSetu School', 40, 40, { width: 515, align: 'center' });
      doc.fillColor('#FED7AA').font('Helvetica').fontSize(9.5).text(
        `SEATING PLAN  •  ${exam.name}  •  ${rm.roomName} (${rm.seats.length}/${rm.capacity} Seats)`,
        40,
        62,
        { width: 515, align: 'center' }
      );

      let y = 104;
      doc.rect(28, y, 539, 20).fill('#FFF7ED');
      doc.fillColor('#EA580C').font('Helvetica-Bold').fontSize(8.5).text('Seat', 36, y + 6, { width: 42 });
      doc.text('Roll No', 82, y + 6, { width: 65 });
      doc.text('Student Name', 152, y + 6, { width: 175 });
      doc.text('Student ID', 332, y + 6, { width: 110 });
      doc.text('Class / Sec', 446, y + 6, { width: 115 });
      y += 20;

      (rm.seats || []).forEach((st, idx) => {
        if (y > 760) {
          doc.addPage();
          y = 40;
        }
        doc.rect(28, y, 539, 18).fillAndStroke(idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC', '#E2E8F0');
        doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(8).text(String(st.seatNumber), 36, y + 5, { width: 42 });
        doc.font('Helvetica').text(st.rollNumber || '-', 82, y + 5, { width: 65 });
        doc.text(st.studentName || '-', 152, y + 5, { width: 175 });
        doc.text(st.studentCode || '-', 332, y + 5, { width: 110 });
        doc.text(`${st.className} - ${st.sectionName}`, 446, y + 5, { width: 115 });
        y += 18;
      });
    });
  });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="SeatingPlan_${exam.name.replace(/[^a-zA-Z0-9]+/g, '_')}.pdf"`);
  res.send(buf);
});

// ============================================================
// 4. BULK EXCEL/CSV IMPORT + BULK STUDENT ID CARDS PDF
// ============================================================

export const downloadBulkTemplate = asyncHandler(async (req, res) => {
  const { type } = req.params;
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Template');

  if (type === 'students') {
    ws.addRow([
      'fullName', 'dateOfBirth', 'gender', 'fatherName', 'motherName',
      'guardianPhone', 'guardianEmail', 'address', 'className', 'sectionName',
      'stream', 'rollNumber', 'admissionNumber', 'category', 'bloodGroup',
    ]);
    ws.addRow([
      'Rahul Kumar', '2011-05-14', 'Male', 'Rajesh Kumar', 'Sunita Devi',
      '9876543210', '', 'Village Rampur', 'Class 9', 'A',
      'General', '1', 'ADM-2026-101', 'OBC', 'B+',
    ]);
  } else if (type === 'teachers') {
    ws.addRow([
      'name', 'email', 'phone', 'designation', 'department',
      'qualification', 'experienceYears', 'gender', 'employeeId',
    ]);
    ws.addRow([
      'Priya Sharma', 'priya.sharma@school.edu', '9876500001', 'PGT Mathematics', 'Mathematics',
      'M.Sc, B.Ed', '5', 'Female', 'EMP-101',
    ]);
  } else if (type === 'questions') {
    ws.addRow([
      'chapter', 'difficulty', 'type', 'text', 'textHi',
      'optionA', 'optionB', 'optionC', 'optionD', 'correctAnswer', 'marks', 'explanation',
    ]);
    ws.addRow([
      'Number Systems', 'easy', 'mcq', 'What is the value of 2 + 2?', '2 + 2 का मान क्या है?',
      '3', '4', '5', '6', '4', '1', 'Basic addition',
    ]);
  } else {
    throw new ApiError(400, 'Unknown template type.');
  }

  ws.getRow(1).font = { bold: true };
  const buf = await wb.xlsx.writeBuffer();
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="ShikshaSetu_${type}_template.xlsx"`);
  res.send(Buffer.from(buf));
});

export const bulkImportStudents = asyncHandler(async (req, res) => {
  const rows = await parseSpreadsheetBuffer(req.file);
  const [classes, sections, activeSession] = await Promise.all([
    ClassModel.find({ schoolId: req.schoolId }).lean(),
    Section.find({ schoolId: req.schoolId }).lean(),
    AcademicSession.findOne({ schoolId: req.schoolId, isActive: true }).lean()
      || AcademicSession.findOne({ schoolId: req.schoolId }).sort({ startDate: -1 }).lean(),
  ]);

  if (!activeSession) throw new ApiError(400, 'No academic session found. Create one first.');

  const classByName = new Map();
  classes.forEach((c) => classByName.set(c.name.trim().toLowerCase(), c));

  let seq = await Student.countDocuments({ schoolId: req.schoolId });
  const year = new Date().getFullYear();
  let createdCount = 0;
  let skippedCount = 0;
  const errors = [];

  for (const row of rows) {
    try {
      const fullName = row.fullname || row.full_name || row.name;
      const clsRaw = (row.classname || row.class_name || row.class || '').toLowerCase();
      const secRaw = (row.sectionname || row.section_name || row.section || 'a').toLowerCase();
      if (!fullName || !clsRaw) {
        throw new Error('Missing fullName or className');
      }

      const cls = classByName.get(clsRaw) || classes.find((c) => c.name.toLowerCase().includes(clsRaw));
      if (!cls) throw new Error(`Class "${row.classname || row.class_name || row.class}" not found`);

      const sec = sections.find((s) => String(s.classId) === String(cls._id) && s.name.trim().toLowerCase() === secRaw);
      if (!sec) throw new Error(`Section "${secRaw.toUpperCase()}" not found under ${cls.name}`);

      seq += 1;
      const stuCode = `SS-STU-${year}-${String(seq).padStart(4, '0')}`;
      const admNo = row.admissionnumber || row.admission_number || `ADM-${year}-${String(seq).padStart(4, '0')}`;

      const dup = await Student.exists({ schoolId: req.schoolId, admissionNumber: admNo });
      if (dup) {
        skippedCount += 1;
        errors.push({ row: row._rowNumber, reason: `Duplicate admission number ${admNo}` });
        continue;
      }

      const genderVal = ['Male', 'Female', 'Other'].find((g) => g.toLowerCase() === String(row.gender || 'Male').toLowerCase()) || 'Male';
      const dobStr = row.dateofbirth || row.date_of_birth || row.dob || '2011-01-01';
      const dob = isNaN(Date.parse(dobStr)) ? new Date('2011-01-01') : new Date(dobStr);

      await Student.create({
        schoolId: req.schoolId,
        studentId: stuCode,
        admissionNumber: admNo,
        fullName,
        dateOfBirth: dob,
        gender: genderVal,
        fatherName: row.fathername || row.father_name || '-',
        motherName: row.mothername || row.mother_name || '-',
        guardianPhone: row.guardianphone || row.guardian_phone || row.phone || '0000000000',
        guardianEmail: row.guardianemail || row.guardian_email || '',
        address: row.address || '-',
        category: ['General', 'OBC', 'SC', 'ST', 'EWS', 'Other'].includes(row.category) ? row.category : 'General',
        bloodGroup: row.bloodgroup || row.blood_group || '',
        classId: cls._id,
        sectionId: sec._id,
        sessionId: activeSession._id,
        stream: row.stream || 'General',
        rollNumber: row.rollnumber || row.roll_number || '',
        status: 'active',
        verificationToken: crypto.randomBytes(16).toString('hex'),
        timeline: [{ action: 'BULK_IMPORTED', note: `Imported from ${req.file.originalname}`, actorId: req.user._id }],
      });
      createdCount += 1;
    } catch (err) {
      skippedCount += 1;
      errors.push({ row: row._rowNumber, reason: err.message });
    }
  }

  await logAudit({
    req,
    action: 'STUDENTS_BULK_IMPORTED',
    entityType: 'Student',
    details: { createdCount, skippedCount, file: req.file.originalname },
  });

  return sendSuccess(res, { createdCount, skippedCount, totalRows: rows.length, errors: errors.slice(0, 50) }, `Imported ${createdCount} students.`);
});

export const bulkImportTeachers = asyncHandler(async (req, res) => {
  const rows = await parseSpreadsheetBuffer(req.file);
  let seq = await TeacherProfile.countDocuments({ schoolId: req.schoolId });
  let createdCount = 0;
  let skippedCount = 0;
  const errors = [];
  const credentials = [];

  for (const row of rows) {
    try {
      const name = row.name || row.fullname || row.full_name;
      const email = String(row.email || '').trim().toLowerCase();
      if (!name || !email) throw new Error('Missing name or email');

      const exists = await User.exists({ email });
      if (exists) {
        skippedCount += 1;
        errors.push({ row: row._rowNumber, reason: `Email already exists: ${email}` });
        continue;
      }

      seq += 1;
      const tempPassword = `SS@${crypto.randomBytes(3).toString('hex').toUpperCase()}9`;
      const empId = row.employeeid || row.employee_id || `EMP-${String(seq).padStart(3, '0')}`;

      const user = await User.create({
        schoolId: req.schoolId,
        name,
        email,
        phone: row.phone || '',
        password: tempPassword,
        role: 'teacher',
        mustChangePassword: true,
        tempPasswordExpiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000),
        isActive: true,
      });

      await TeacherProfile.create({
        schoolId: req.schoolId,
        userId: user._id,
        employeeId: empId,
        designation: row.designation || 'Assistant Teacher',
        department: row.department || 'General',
        qualification: row.qualification || '',
        experienceYears: Number(row.experienceyears || row.experience_years || 0) || 0,
        gender: ['Male', 'Female', 'Other'].find((g) => g.toLowerCase() === String(row.gender || 'Male').toLowerCase()) || 'Male',
        isActive: true,
      });

      credentials.push({ name, email, employeeId: empId, temporaryPassword: tempPassword });
      createdCount += 1;
    } catch (err) {
      skippedCount += 1;
      errors.push({ row: row._rowNumber, reason: err.message });
    }
  }

  await logAudit({
    req,
    action: 'TEACHERS_BULK_IMPORTED',
    entityType: 'TeacherProfile',
    details: { createdCount, skippedCount, file: req.file.originalname },
  });

  return sendSuccess(
    res,
    { createdCount, skippedCount, totalRows: rows.length, credentials, errors: errors.slice(0, 50) },
    `Imported ${createdCount} teachers.`
  );
});

export const downloadBulkStudentIdCardsPdf = asyncHandler(async (req, res) => {
  const filter = { schoolId: req.schoolId, status: 'active' };
  if (req.query.classId) filter.classId = req.query.classId;
  if (req.query.sectionId) filter.sectionId = req.query.sectionId;

  const [students, school] = await Promise.all([
    Student.find(filter)
      .populate('classId', 'name')
      .populate('sectionId', 'name')
      .populate('sessionId', 'name')
      .sort({ classId: 1, sectionId: 1, rollNumber: 1, fullName: 1 })
      .limit(200)
      .lean(),
    School.findById(req.schoolId).lean(),
  ]);
  if (students.length === 0) throw new ApiError(404, 'No active students found.');

  const siteBase = env.corsOrigin.split(',')[0].trim().replace(/\/+$/, '');
  // 4 ID cards per A4 page (2x2 grid)
  const buf = await pdfToBuffer(async (doc) => {
    const positions = [
      [28, 70], [308, 70],
      [28, 300], [308, 300],
      [28, 530], [308, 530],
    ];
    const cw = 258;
    const ch = 165;

    for (let i = 0; i < students.length; i++) {
      const slot = i % 6;
      if (i > 0 && slot === 0) doc.addPage();
      if (slot === 0) {
        doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#475569').text(
          `BULK STUDENT ID CARDS — ${school?.name || 'ShikshaSetu School'} (Cut along dashed lines)`,
          28,
          34,
          { width: 539, align: 'center' }
        );
      }
      const stu = students[i];
      if (!stu.verificationToken) {
        stu.verificationToken = crypto.randomBytes(16).toString('hex');
        await Student.updateOne({ _id: stu._id }, { $set: { verificationToken: stu.verificationToken } });
      }
      const qrPng = await QRCode.toBuffer(`${siteBase}/track-application?studentToken=${stu.verificationToken}`, {
        width: 90,
        margin: 1,
        color: { dark: '#0F2A4A', light: '#FFFFFF' },
      });

      const [cx, cy] = positions[slot];
      doc.dash(3, { space: 3 }).rect(cx - 4, cy - 4, cw + 8, ch + 8).lineWidth(0.4).strokeColor('#94A3B8').stroke().undash();
      doc.roundedRect(cx, cy, cw, ch, 6).lineWidth(1).strokeColor('#0F2A4A').stroke();
      doc.roundedRect(cx, cy, cw, 38, 5).fill('#0F2A4A');
      doc.rect(cx, cy + 36, cw, 3).fill('#EA580C');
      doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8.5).text(school?.name || 'ShikshaSetu', cx + 8, cy + 8, { width: cw - 16, align: 'center' });
      doc.fillColor('#FED7AA').font('Helvetica').fontSize(6.2).text(`ID CARD  •  ${stu.sessionId?.name || ''}`, cx + 8, cy + 22, { width: cw - 16, align: 'center' });

      // Initials avatar
      doc.roundedRect(cx + 10, cy + 48, 44, 54, 4).fillAndStroke('#FFF7ED', '#EA580C');
      doc.fillColor('#EA580C').font('Helvetica-Bold').fontSize(17).text((stu.fullName || 'S').slice(0, 1).toUpperCase(), cx + 10, cy + 65, { width: 44, align: 'center' });

      // Details
      let y = cy + 49;
      const lines = [
        ['Name', stu.fullName],
        ['Class', `${stu.classId?.name || ''} - ${stu.sectionId?.name || ''}`],
        ['Roll', stu.rollNumber || '-'],
        ['Adm No', stu.admissionNumber],
        ['DOB', new Date(stu.dateOfBirth).toLocaleDateString('en-IN')],
      ];
      lines.forEach(([k, v]) => {
        doc.fillColor('#64748B').font('Helvetica-Bold').fontSize(6).text(`${k}:`, cx + 62, y, { width: 34 });
        doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(6.8).text(String(v || '-'), cx + 96, y, { width: 100, ellipsis: true });
        y += 12.5;
      });

      // QR
      doc.image(qrPng, cx + cw - 52, cy + 50, { width: 44, height: 44 });
      doc.fillColor('#64748B').font('Helvetica').fontSize(5).text('Verify', cx + cw - 52, cy + 96, { width: 44, align: 'center' });

      // Footer
      doc.rect(cx, cy + ch - 22, cw, 22).fill('#F8FAFC');
      doc.fillColor('#0F2A4A').font('Helvetica-Bold').fontSize(6).text(
        `Ph: ${school?.phone || '-'}  |  ${school?.city || ''}`,
        cx + 6,
        cy + ch - 14,
        { width: cw - 12, align: 'center' }
      );
    }
  });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="Bulk_Student_ID_Cards.pdf"');
  res.send(buf);
});
