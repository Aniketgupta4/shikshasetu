import {
  Student,
  TeacherProfile,
  ClassModel,
  AdmissionApplication,
  Attendance,
  Exam,
  Notice,
  SchoolEvent,
  AuditLog,
  Result,
} from '../models/index.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { round2 } from '../utils/grading.js';
import { getTeacherAssignedSectionIds } from '../middleware/auth.js';

export const getAdminDashboard = asyncHandler(async (req, res) => {
  const schoolId = req.schoolId;
  const today = new Date().toISOString().slice(0, 10);

  const [
    totalStudents,
    totalTeachers,
    totalClasses,
    admissionStatsAgg,
    recentAdmissions,
    todayAttendanceAgg,
    overallAttAgg,
    classDistAgg,
    upcomingExams,
    recentNotices,
    upcomingEvents,
    recentActivities,
    attTrendAgg,
  ] = await Promise.all([
    Student.countDocuments({ schoolId, status: 'active' }),
    TeacherProfile.countDocuments({ schoolId, isActive: true }),
    ClassModel.countDocuments({ schoolId, isActive: true }),
    AdmissionApplication.aggregate([
      { $match: { schoolId } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    AdmissionApplication.find({ schoolId })
      .populate('requestedClassId', 'name')
      .sort({ createdAt: -1 })
      .limit(6)
      .lean(),
    Attendance.aggregate([
      { $match: { schoolId, date: today, subjectId: null } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Attendance.aggregate([
      { $match: { schoolId, subjectId: null } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Student.aggregate([
      { $match: { schoolId, status: 'active' } },
      { $group: { _id: '$classId', count: { $sum: 1 } } },
      { $lookup: { from: 'classes', localField: '_id', foreignField: '_id', as: 'cls' } },
      { $unwind: { path: '$cls', preserveNullAndEmptyArrays: true } },
      { $sort: { 'cls.numericLevel': 1 } },
    ]),
    Exam.find({ schoolId, endDate: { $gte: new Date(Date.now() - 7 * 86400000) } })
      .sort({ startDate: 1 })
      .limit(5)
      .lean(),
    Notice.find({ schoolId, status: 'published' })
      .sort({ isPinned: -1, publishDate: -1 })
      .limit(5)
      .lean(),
    SchoolEvent.find({ schoolId, endDate: { $gte: new Date(Date.now() - 86400000) } })
      .sort({ startDate: 1 })
      .limit(5)
      .lean(),
    AuditLog.find({ schoolId }).sort({ createdAt: -1 }).limit(8).lean(),
    Attendance.aggregate([
      { $match: { schoolId, subjectId: null } },
      {
        $group: {
          _id: '$date',
          present: { $sum: { $cond: [{ $eq: ['$status', 'Present'] }, 1, 0] } },
          total: { $sum: 1 },
        },
      },
      { $sort: { _id: -1 } },
      { $limit: 14 },
      { $sort: { _id: 1 } },
    ]),
  ]);

  const admMap = Object.fromEntries(admissionStatsAgg.map((a) => [a._id, a.count]));
  const newAdmissions = admMap.Submitted || 0;
  const pendingApplications = (admMap.Submitted || 0) + (admMap['Under Review'] || 0) + (admMap['Documents Pending'] || 0);

  const todayMap = Object.fromEntries(todayAttendanceAgg.map((a) => [a._id, a.count]));
  const todayTotal = (todayMap.Present || 0) + (todayMap.Absent || 0) + (todayMap.Leave || 0);

  const ovMap = Object.fromEntries(overallAttAgg.map((a) => [a._id, a.count]));
  const ovTotal = (ovMap.Present || 0) + (ovMap.Absent || 0) + (ovMap.Leave || 0);

  return sendSuccess(res, {
    cards: {
      totalStudents,
      totalTeachers,
      totalClasses,
      newAdmissions,
      pendingApplications,
      todayAttendancePresent: todayMap.Present || 0,
      todayAttendanceTotal: todayTotal,
      attendancePercentage: ovTotal ? round2(((ovMap.Present || 0) / ovTotal) * 100) : 0,
      upcomingExamsCount: upcomingExams.length,
    },
    classDistribution: classDistAgg.map((c) => ({
      name: c.cls?.name || 'Class',
      students: c.count,
    })),
    admissionBreakdown: Object.entries(admMap).map(([status, count]) => ({ status, count })),
    attendanceTrend: attTrendAgg.map((d) => ({
      date: d._id.slice(5),
      percentage: d.total ? round2((d.present / d.total) * 100) : 0,
      present: d.present,
      total: d.total,
    })),
    recentAdmissions,
    upcomingExams,
    recentNotices,
    upcomingEvents,
    recentActivities,
  });
});

export const getTeacherDashboard = asyncHandler(async (req, res) => {
  const schoolId = req.schoolId;
  const sectionIds = getTeacherAssignedSectionIds(req.teacherProfile);
  const rawSectionIds = (req.teacherProfile?.assignments || []).map((a) => a.sectionId);

  const [myStudentsCount, attAgg, notices, upcomingEvents, exams] = await Promise.all([
    rawSectionIds.length ? Student.countDocuments({ schoolId, sectionId: { $in: rawSectionIds }, status: 'active' }) : 0,
    rawSectionIds.length
      ? Attendance.aggregate([
          { $match: { schoolId, sectionId: { $in: rawSectionIds }, subjectId: null } },
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ])
      : [],
    Notice.find({ schoolId, status: 'published', targetAudience: { $in: ['all', 'teachers', 'public'] } })
      .sort({ isPinned: -1, publishDate: -1 })
      .limit(5)
      .lean(),
    SchoolEvent.find({ schoolId, endDate: { $gte: new Date(Date.now() - 86400000) } })
      .sort({ startDate: 1 })
      .limit(5)
      .lean(),
    Exam.find({ schoolId, status: { $in: ['Scheduled', 'Marks Entry', 'Under Review'] } })
      .sort({ startDate: 1 })
      .limit(5)
      .lean(),
  ]);

  const attMap = Object.fromEntries(attAgg.map((a) => [a._id, a.count]));
  const totalAtt = (attMap.Present || 0) + (attMap.Absent || 0) + (attMap.Leave || 0);

  return sendSuccess(res, {
    cards: {
      assignedClasses: sectionIds.length,
      assignedSubjects: (req.teacherProfile?.assignments || []).length,
      myStudents: myStudentsCount,
      attendancePercentage: totalAtt ? round2(((attMap.Present || 0) / totalAtt) * 100) : 0,
      activeExams: exams.length,
    },
    recentNotices: notices,
    upcomingEvents,
    upcomingExams: exams,
  });
});

export const getParentDashboard = asyncHandler(async (req, res) => {
  const schoolId = req.schoolId;
  const [applications, children, notices, upcomingEvents] = await Promise.all([
    AdmissionApplication.find({ schoolId, parentUserId: req.user._id })
      .populate('requestedClassId', 'name')
      .populate('sessionId', 'name')
      .sort({ createdAt: -1 })
      .lean(),
    Student.find({
      schoolId,
      $or: [{ parentUserId: req.user._id }, { _id: { $in: req.parentProfile?.studentIds || [] } }],
    })
      .populate('classId', 'name')
      .populate('sectionId', 'name')
      .populate('sessionId', 'name')
      .lean(),
    Notice.find({ schoolId, status: 'published', targetAudience: { $in: ['all', 'parents', 'public'] } })
      .sort({ isPinned: -1, publishDate: -1 })
      .limit(5)
      .lean(),
    SchoolEvent.find({ schoolId, endDate: { $gte: new Date(Date.now() - 86400000) } })
      .sort({ startDate: 1 })
      .limit(5)
      .lean(),
  ]);

  const childrenSummary = await Promise.all(
    children.map(async (c) => {
      const attAgg = await Attendance.aggregate([
        { $match: { schoolId, studentId: c._id, subjectId: null } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]);
      const m = Object.fromEntries(attAgg.map((a) => [a._id, a.count]));
      const tot = (m.Present || 0) + (m.Absent || 0) + (m.Leave || 0);
      const latestResult = await Result.findOne({ schoolId, studentId: c._id, isPublished: true })
        .populate('examId', 'name')
        .sort({ publishedAt: -1 })
        .lean();
      return {
        student: c,
        attendance: { total: tot, present: m.Present || 0, absent: m.Absent || 0, leave: m.Leave || 0, percentage: tot ? round2(((m.Present || 0) / tot) * 100) : 0 },
        latestResult,
      };
    })
  );

  return sendSuccess(res, { applications, childrenSummary, recentNotices: notices, upcomingEvents });
});

export const getStudentDashboard = asyncHandler(async (req, res) => {
  const schoolId = req.schoolId;
  const student = req.studentRecord
    ? await Student.findById(req.studentRecord._id)
        .populate('classId', 'name')
        .populate('sectionId', 'name')
        .populate('sessionId', 'name')
        .lean()
    : null;

  const [attAgg, results, notices, upcomingEvents] = await Promise.all([
    student
      ? Attendance.aggregate([
          { $match: { schoolId, studentId: student._id, subjectId: null } },
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ])
      : [],
    student
      ? Result.find({ schoolId, studentId: student._id, isPublished: true })
          .populate('examId', 'name examType')
          .sort({ publishedAt: -1 })
          .lean()
      : [],
    Notice.find({ schoolId, status: 'published', targetAudience: { $in: ['all', 'students', 'public'] } })
      .sort({ isPinned: -1, publishDate: -1 })
      .limit(5)
      .lean(),
    SchoolEvent.find({ schoolId, endDate: { $gte: new Date(Date.now() - 86400000) } })
      .sort({ startDate: 1 })
      .limit(5)
      .lean(),
  ]);

  const m = Object.fromEntries(attAgg.map((a) => [a._id, a.count]));
  const tot = (m.Present || 0) + (m.Absent || 0) + (m.Leave || 0);

  return sendSuccess(res, {
    student,
    attendance: { total: tot, present: m.Present || 0, absent: m.Absent || 0, leave: m.Leave || 0, percentage: tot ? round2(((m.Present || 0) / tot) * 100) : 0 },
    results,
    recentNotices: notices,
    upcomingEvents,
  });
});
