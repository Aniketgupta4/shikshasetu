import { Attendance, Student, SchoolEvent, School } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../utils/audit.js';
import { notifyUsers } from '../utils/notify.js';
import { round2 } from '../utils/grading.js';
import {
  teacherHasSectionAccess,
  getTeacherAssignedSectionIds,
  isParentLinkedToStudent,
} from '../middleware/auth.js';

async function getHolidayDates(schoolId, startDate, endDate) {
  const query = { schoolId, isHoliday: true };
  if (startDate || endDate) {
    query.startDate = { $lte: endDate ? new Date(`${endDate}T23:59:59Z`) : new Date('2099-12-31') };
    query.endDate = { $gte: startDate ? new Date(`${startDate}T00:00:00Z`) : new Date('2000-01-01') };
  }
  const holidays = await SchoolEvent.find(query).lean();
  const set = new Set();
  for (const h of holidays) {
    const cur = new Date(h.startDate);
    const end = new Date(h.endDate);
    while (cur <= end) {
      set.add(cur.toISOString().slice(0, 10));
      cur.setUTCDate(cur.getUTCDate() + 1);
    }
  }
  return set;
}

export const markAttendance = asyncHandler(async (req, res) => {
  const { classId, sectionId, sessionId, subjectId = null, date, records } = req.body;

  if (req.user.role === 'teacher' && !teacherHasSectionAccess(req.teacherProfile, classId, sectionId)) {
    throw new ApiError(403, 'You are not assigned to mark attendance for this class/section.');
  }

  // Check holiday calendar
  const holidays = await getHolidayDates(req.schoolId, date, date);
  if (holidays.has(date)) {
    throw new ApiError(400, `${date} is marked as a school holiday. Attendance cannot be recorded.`);
  }

  // Duplicate prevention: check if attendance already submitted for this class/section/date
  const existingCount = await Attendance.countDocuments({
    schoolId: req.schoolId,
    classId,
    sectionId,
    subjectId: subjectId || null,
    date,
  });
  if (existingCount > 0) {
    throw new ApiError(
      409,
      `Attendance has already been submitted for ${date}. Use the edit action with a mandatory reason to modify individual entries.`
    );
  }

  const docs = records.map((r) => ({
    schoolId: req.schoolId,
    sessionId,
    classId,
    sectionId,
    subjectId: subjectId || null,
    studentId: r.studentId,
    date,
    status: r.status,
    remarks: r.remarks || '',
    markedBy: req.user._id,
  }));

  await Attendance.insertMany(docs);

  const summary = {
    total: docs.length,
    present: docs.filter((d) => d.status === 'Present').length,
    absent: docs.filter((d) => d.status === 'Absent').length,
    leave: docs.filter((d) => d.status === 'Leave').length,
  };
  summary.percentage = summary.total ? round2((summary.present / summary.total) * 100) : 0;

  // Notify parents of absent students
  const absentIds = docs.filter((d) => d.status === 'Absent').map((d) => d.studentId);
  if (absentIds.length) {
    const absentStudents = await Student.find({ _id: { $in: absentIds }, parentUserId: { $ne: null } })
      .select('fullName parentUserId')
      .lean();
    for (const s of absentStudents) {
      await notifyUsers({
        schoolId: req.schoolId,
        userIds: [s.parentUserId],
        title: `Attendance Alert: ${s.fullName}`,
        message: `${s.fullName} was marked Absent on ${date}.`,
        type: 'attendance',
        link: '/parent/attendance',
      });
    }
  }

  await logAudit({
    req,
    action: 'ATTENDANCE_MARKED',
    entityType: 'Attendance',
    details: { classId, sectionId, subjectId: subjectId || null, date, summary },
  });

  return sendSuccess(res, summary, 'Attendance submitted successfully.', 201);
});

export const editAttendance = asyncHandler(async (req, res) => {
  const { status, reason, remarks } = req.body;
  const record = await Attendance.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!record) throw new ApiError(404, 'Attendance record not found.');

  if (req.user.role === 'teacher' && !teacherHasSectionAccess(req.teacherProfile, record.classId, record.sectionId)) {
    throw new ApiError(403, 'Not authorized to edit attendance for this section.');
  }

  const previousStatus = record.status;
  record.editHistory.push({
    previousStatus,
    newStatus: status,
    reason,
    editedBy: req.user._id,
    editedAt: new Date(),
  });
  record.status = status;
  if (remarks !== undefined) record.remarks = remarks;
  await record.save();

  await logAudit({
    req,
    action: 'ATTENDANCE_EDITED',
    entityType: 'Attendance',
    entityId: record._id,
    details: { date: record.date, previousStatus, newStatus: status, reason },
  });

  return sendSuccess(res, record, 'Attendance updated with audit trail.');
});

export const getAttendanceRecords = asyncHandler(async (req, res) => {
  const filter = { schoolId: req.schoolId, subjectId: req.query.subjectId || null };

  if (req.user.role === 'teacher') {
    const allowed = getTeacherAssignedSectionIds(req.teacherProfile);
    if (req.query.sectionId) {
      if (!allowed.includes(String(req.query.sectionId))) {
        throw new ApiError(403, 'Not assigned to this section.');
      }
      filter.sectionId = req.query.sectionId;
    } else {
      filter.sectionId = { $in: allowed };
    }
  } else if (req.user.role === 'parent') {
    const children = await Student.find({
      schoolId: req.schoolId,
      $or: [{ parentUserId: req.user._id }, { _id: { $in: req.parentProfile?.studentIds || [] } }],
    }).select('_id').lean();
    if (req.query.studentId) {
      if (!children.some((c) => String(c._id) === String(req.query.studentId))) {
        throw new ApiError(403, 'Access denied to this student attendance.');
      }
      filter.studentId = req.query.studentId;
    } else {
      filter.studentId = { $in: children.map((c) => c._id) };
    }
  } else if (req.user.role === 'student') {
    if (!req.studentRecord) return sendSuccess(res, []);
    filter.studentId = req.studentRecord._id;
  } else {
    if (req.query.classId) filter.classId = req.query.classId;
    if (req.query.sectionId) filter.sectionId = req.query.sectionId;
    if (req.query.studentId) filter.studentId = req.query.studentId;
  }

  if (req.query.date) filter.date = req.query.date;
  if (req.query.month) filter.date = { $regex: `^${req.query.month}` }; // YYYY-MM
  if (req.query.fromDate || req.query.toDate) {
    filter.date = {};
    if (req.query.fromDate) filter.date.$gte = req.query.fromDate;
    if (req.query.toDate) filter.date.$lte = req.query.toDate;
  }

  const records = await Attendance.find(filter)
    .populate('studentId', 'fullName studentId rollNumber')
    .populate('classId', 'name')
    .populate('sectionId', 'name')
    .sort({ date: -1 })
    .limit(1500)
    .lean();

  const holidays = await getHolidayDates(req.schoolId, req.query.fromDate, req.query.toDate);
  const effective = records.filter((r) => !holidays.has(r.date));

  const counts = { Present: 0, Absent: 0, Leave: 0 };
  effective.forEach((r) => {
    if (counts[r.status] !== undefined) counts[r.status] += 1;
  });
  const total = counts.Present + counts.Absent + counts.Leave;
  const summary = {
    total,
    present: counts.Present,
    absent: counts.Absent,
    leave: counts.Leave,
    percentage: total ? round2((counts.Present / total) * 100) : 0,
    isHoliday: req.query.date ? holidays.has(req.query.date) : false,
  };

  return sendSuccess(res, { records, summary });
});

export const getAttendanceAnalytics = asyncHandler(async (req, res) => {
  const school = await School.findById(req.schoolId).select('settings.lowAttendanceThreshold').lean();
  const threshold = Number(req.query.threshold) || school?.settings?.lowAttendanceThreshold || 75;

  const match = { schoolId: req.schoolId, subjectId: null };
  if (req.user.role === 'teacher') {
    const allowed = (req.teacherProfile?.assignments || []).map((a) => a.sectionId);
    match.sectionId = { $in: allowed };
  }
  if (req.query.classId) {
    const mongoose = (await import('mongoose')).default;
    match.classId = new mongoose.Types.ObjectId(req.query.classId);
  }
  if (req.query.sectionId) {
    const mongoose = (await import('mongoose')).default;
    match.sectionId = new mongoose.Types.ObjectId(req.query.sectionId);
  }
  if (req.query.month) {
    match.date = { $regex: `^${req.query.month}` };
  }

  const holidaySet = await getHolidayDates(req.schoolId);
  if (holidaySet.size) {
    match.date = typeof match.date === 'string'
      ? { $eq: match.date, $nin: [...holidaySet] }
      : { ...(match.date || {}), $nin: [...holidaySet] };
  }

  const [overallAgg, dateTrendAgg, classCompareAgg, studentAgg, enrolledCount] = await Promise.all([
    Attendance.aggregate([
      { $match: match },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Attendance.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$date',
          present: { $sum: { $cond: [{ $eq: ['$status', 'Present'] }, 1, 0] } },
          absent: { $sum: { $cond: [{ $eq: ['$status', 'Absent'] }, 1, 0] } },
          leave: { $sum: { $cond: [{ $eq: ['$status', 'Leave'] }, 1, 0] } },
          total: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      { $limit: 31 },
    ]),
    Attendance.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$classId',
          present: { $sum: { $cond: [{ $eq: ['$status', 'Present'] }, 1, 0] } },
          absent: { $sum: { $cond: [{ $eq: ['$status', 'Absent'] }, 1, 0] } },
          leave: { $sum: { $cond: [{ $eq: ['$status', 'Leave'] }, 1, 0] } },
          total: { $sum: 1 },
        },
      },
      { $lookup: { from: 'classes', localField: '_id', foreignField: '_id', as: 'cls' } },
      { $unwind: { path: '$cls', preserveNullAndEmptyArrays: true } },
      { $sort: { 'cls.numericLevel': 1 } },
    ]),
    Attendance.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$studentId',
          present: { $sum: { $cond: [{ $eq: ['$status', 'Present'] }, 1, 0] } },
          absent: { $sum: { $cond: [{ $eq: ['$status', 'Absent'] }, 1, 0] } },
          leave: { $sum: { $cond: [{ $eq: ['$status', 'Leave'] }, 1, 0] } },
          total: { $sum: 1 },
        },
      },
      { $lookup: { from: 'students', localField: '_id', foreignField: '_id', as: 'student' } },
      { $unwind: '$student' },
      { $lookup: { from: 'classes', localField: 'student.classId', foreignField: '_id', as: 'cls' } },
      { $unwind: { path: '$cls', preserveNullAndEmptyArrays: true } },
      { $lookup: { from: 'sections', localField: 'student.sectionId', foreignField: '_id', as: 'sec' } },
      { $unwind: { path: '$sec', preserveNullAndEmptyArrays: true } },
    ]),
    Student.countDocuments({
      schoolId: req.schoolId,
      status: 'active',
      ...(req.user.role === 'teacher' ? { sectionId: { $in: getTeacherAssignedSectionIds(req.teacherProfile) } } : {}),
    }),
  ]);

  const ov = Object.fromEntries(overallAgg.map((o) => [o._id, o.count]));
  const totalMarks = (ov.Present || 0) + (ov.Absent || 0) + (ov.Leave || 0);
  const overall = {
    enrolledStudents: enrolledCount,
    totalRecords: totalMarks,
    present: ov.Present || 0,
    absent: ov.Absent || 0,
    leave: ov.Leave || 0,
    percentage: totalMarks ? round2(((ov.Present || 0) / totalMarks) * 100) : 0,
    threshold,
  };

  const dateTrend = dateTrendAgg.map((d) => ({
    date: d._id,
    present: d.present,
    absent: d.absent,
    leave: d.leave,
    percentage: d.total ? round2((d.present / d.total) * 100) : 0,
  }));

  const classComparison = classCompareAgg.map((c) => ({
    classId: c._id,
    className: c.cls?.name || 'Class',
    present: c.present,
    absent: c.absent,
    leave: c.leave,
    percentage: c.total ? round2((c.present / c.total) * 100) : 0,
  }));

  const studentStats = studentAgg.map((s) => ({
    studentId: s._id,
    studentCode: s.student.studentId,
    fullName: s.student.fullName,
    className: s.cls?.name || '',
    sectionName: s.sec?.name || '',
    present: s.present,
    absent: s.absent,
    leave: s.leave,
    total: s.total,
    percentage: s.total ? round2((s.present / s.total) * 100) : 0,
  }));

  const lowAttendanceAlerts = studentStats
    .filter((s) => s.percentage < threshold)
    .sort((a, b) => a.percentage - b.percentage);

  const frequentlyAbsent = [...studentStats]
    .sort((a, b) => b.absent - a.absent)
    .slice(0, 10);

  return sendSuccess(res, {
    overall,
    dateTrend,
    classComparison,
    lowAttendanceAlerts,
    frequentlyAbsent,
    holidaysExcludedCount: holidaySet.size,
  });
});

export const markQrAttendance = asyncHandler(async (req, res) => {
  const { qrValue, date, subjectId = null, status = 'Present' } = req.body;
  const raw = String(qrValue || '').trim();
  if (!raw) throw new ApiError(400, 'Empty QR code / Student ID.');

  // Extract token if scanned value is a full verification URL
  let token = raw;
  const match = raw.match(/[?&]studentToken=([^&#]+)/i);
  if (match && match[1]) {
    token = decodeURIComponent(match[1]).trim();
  }

  const upperRaw = raw.toUpperCase();
  const student = await Student.findOne({
    schoolId: req.schoolId,
    status: 'active',
    $or: [
      { verificationToken: token },
      { verificationToken: raw },
      { studentId: upperRaw },
      { admissionNumber: upperRaw },
    ],
  })
    .populate('classId', 'name')
    .populate('sectionId', 'name')
    .lean();

  if (!student) {
    throw new ApiError(
      404,
      `No active student found for "${raw.slice(0, 42)}". Scan a valid ShikshaSetu Student ID Card QR or enter Student ID (e.g. SS-STU-...).`
    );
  }

  const cId = student.classId?._id || student.classId;
  const secId = student.sectionId?._id || student.sectionId;

  if (req.user.role === 'teacher' && !teacherHasSectionAccess(req.teacherProfile, cId, secId)) {
    throw new ApiError(
      403,
      `${student.fullName} belongs to ${student.classId?.name || ''} - ${student.sectionId?.name || ''}, which is not assigned to you.`
    );
  }

  const attDate = date || new Date().toISOString().slice(0, 10);
  const holidays = await getHolidayDates(req.schoolId, attDate, attDate);
  if (holidays.has(attDate)) {
    throw new ApiError(400, `${attDate} is marked as a school holiday.`);
  }

  const cleanSubjectId = subjectId && String(subjectId).trim() ? subjectId : null;
  const existing = await Attendance.findOne({
    schoolId: req.schoolId,
    classId: cId,
    sectionId: secId,
    subjectId: cleanSubjectId,
    studentId: student._id,
    date: attDate,
  }).lean();

  if (existing) {
    return sendSuccess(
      res,
      { alreadyMarked: true, student, status: existing.status, date: attDate },
      `${student.fullName} (${student.studentId}) is already marked ${existing.status} for ${attDate}.`
    );
  }

  const finalStatus = ['Present', 'Absent', 'Leave'].includes(status) ? status : 'Present';
  await Attendance.create({
    schoolId: req.schoolId,
    sessionId: student.sessionId,
    classId: cId,
    sectionId: secId,
    subjectId: cleanSubjectId,
    studentId: student._id,
    date: attDate,
    status: finalStatus,
    remarks: 'Marked via QR ID Scanner',
    markedBy: req.user._id,
  });

  await logAudit({
    req,
    action: 'ATTENDANCE_QR_MARKED',
    entityType: 'Attendance',
    details: { studentId: student.studentId, studentName: student.fullName, date: attDate, status: finalStatus },
  });

  return sendSuccess(
    res,
    { alreadyMarked: false, student, status: finalStatus, date: attDate },
    `✓ ${student.fullName} (${student.classId?.name || ''}-${student.sectionId?.name || ''}) marked ${finalStatus}!`,
    201
  );
});
