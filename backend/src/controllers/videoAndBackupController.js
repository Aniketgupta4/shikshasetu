import ExcelJS from 'exceljs';
import {
  AcademicSession,
  AdmissionApplication,
  Attendance,
  ClassModel,
  Exam,
  ExamSeatingPlan,
  LeaveApplication,
  Notice,
  OnlineTest,
  QuestionBankItem,
  QuestionPaper,
  Result,
  School,
  SchoolEvent,
  Section,
  Student,
  Subject,
  SubstituteAssignment,
  TeacherProfile,
  Timetable,
  TransferCertificate,
  VideoLecture,
} from '../models/index.js';
import { getTeacherAssignedSectionIds } from '../middleware/auth.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../utils/audit.js';

// ============================================================
// WHATSAPP BROADCAST QUEUE (Free wa.me Sequential Queue)
// ============================================================

function formatWaPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export const buildWhatsAppBroadcastQueue = asyncHandler(async (req, res) => {
  const { classId, sectionId, messageTemplate = '', onlyLowAttendance = false, threshold = 75 } = req.body;
  const studentFilter = { schoolId: req.schoolId, status: 'active' };

  if (req.user.role === 'teacher') {
    const allowed = getTeacherAssignedSectionIds(req.teacherProfile);
    if (sectionId) {
      studentFilter.sectionId = allowed.includes(String(sectionId)) ? sectionId : { $in: [] };
    } else {
      studentFilter.sectionId = { $in: allowed };
    }
    if (classId) studentFilter.classId = classId;
  } else {
    if (classId) studentFilter.classId = classId;
    if (sectionId) studentFilter.sectionId = sectionId;
  }

  let students = await Student.find(studentFilter)
    .populate('classId', 'name')
    .populate('sectionId', 'name')
    .select('fullName studentId fatherName guardianName guardianPhone classId sectionId')
    .sort({ classId: 1, sectionId: 1, fullName: 1 })
    .lean();

  if (onlyLowAttendance && students.length > 0) {
    const records = await Attendance.find({
      schoolId: req.schoolId,
      subjectId: null,
      studentId: { $in: students.map((s) => s._id) },
    }).select('studentId status').lean();
    const map = new Map();
    records.forEach((r) => {
      const k = String(r.studentId);
      const cur = map.get(k) || { p: 0, t: 0 };
      cur.t += 1;
      if (r.status === 'Present') cur.p += 1;
      map.set(k, cur);
    });
    students = students.filter((s) => {
      const st = map.get(String(s._id));
      if (!st || st.t === 0) return false;
      return (st.p / st.t) * 100 < Number(threshold || 75);
    });
  }

  const school = await School.findById(req.schoolId).select('name').lean();
  const seenPhones = new Set();
  const queue = [];

  students.forEach((s) => {
    const phone = formatWaPhone(s.guardianPhone);
    if (!phone || phone.length < 10 || seenPhones.has(phone)) return;
    seenPhones.add(phone);

    const clsLabel = `${s.classId?.name || ''}${s.sectionId?.name ? ` - ${s.sectionId.name}` : ''}`.trim();
    const message = String(messageTemplate || '')
      .replace(/\{studentName\}/g, s.fullName || '')
      .replace(/\{parentName\}/g, s.fatherName || s.guardianName || 'Parent')
      .replace(/\{class\}/g, clsLabel)
      .replace(/\{schoolName\}/g, school?.name || 'ShikshaSetu School');

    queue.push({
      id: String(s._id),
      studentName: s.fullName,
      studentCode: s.studentId,
      parentName: s.fatherName || s.guardianName || 'Parent',
      classLabel: clsLabel,
      phone,
      message,
      waUrl: `https://wa.me/${phone}?text=${encodeURIComponent(message)}`,
    });
  });

  await logAudit({
    req,
    action: 'WHATSAPP_BROADCAST_QUEUED',
    entityType: 'WhatsAppBroadcast',
    details: { recipients: queue.length, classId: classId || 'all', sectionId: sectionId || 'all' },
  });

  return sendSuccess(res, { totalRecipients: queue.length, queue });
});

// ============================================================
// ONE-CLICK FULL SCHOOL BACKUP (Excel Multi-Sheet & JSON)
// ============================================================

async function loadSchoolSnapshot(schoolId) {
  const [
    school, sessions, classes, sections, subjects, students, teachers,
    admissions, attendance, exams, results, onlineTests, seatingPlans,
    notices, events, timetables, substitutes, leaves, questionBank,
    papers, videos, tcs,
  ] = await Promise.all([
    School.findById(schoolId).lean(),
    AcademicSession.find({ schoolId }).lean(),
    ClassModel.find({ schoolId }).lean(),
    Section.find({ schoolId }).lean(),
    Subject.find({ schoolId }).lean(),
    Student.find({ schoolId }).select('-verificationToken').populate('classId', 'name').populate('sectionId', 'name').lean(),
    TeacherProfile.find({ schoolId }).populate('userId', 'name email phone isActive').lean(),
    AdmissionApplication.find({ schoolId }).select('-trackingToken').populate('requestedClassId', 'name').lean(),
    Attendance.find({ schoolId }).sort({ date: -1 }).limit(10000).lean(),
    Exam.find({ schoolId }).lean(),
    Result.find({ schoolId }).populate('studentId', 'fullName studentId').populate('examId', 'name').lean(),
    OnlineTest.find({ schoolId }).lean(),
    ExamSeatingPlan.find({ schoolId }).lean(),
    Notice.find({ schoolId }).lean(),
    SchoolEvent.find({ schoolId }).lean(),
    Timetable.find({ schoolId }).populate('classId', 'name').populate('sectionId', 'name').lean(),
    SubstituteAssignment.find({ schoolId }).lean(),
    LeaveApplication.find({ schoolId }).lean(),
    QuestionBankItem.find({ schoolId }).lean(),
    QuestionPaper.find({ schoolId }).select('-paperStorageKey -solutionStorageKey').lean(),
    VideoLecture.find({ schoolId }).lean(),
    TransferCertificate.find({ schoolId }).lean(),
  ]);

  return {
    exportedAt: new Date().toISOString(),
    school,
    sessions,
    classes,
    sections,
    subjects,
    students,
    teachers,
    admissions,
    attendance,
    exams,
    results,
    onlineTests,
    seatingPlans,
    notices,
    events,
    timetables,
    substitutes,
    leaves,
    questionBank,
    papers,
    videos,
    tcs,
  };
}

export const getBackupSummary = asyncHandler(async (req, res) => {
  const sid = req.schoolId;
  const [
    students, teachers, admissions, attendance, exams, results,
    notices, events, papers, videos, questionBank, leaves, timetables, tcs,
  ] = await Promise.all([
    Student.countDocuments({ schoolId: sid }),
    TeacherProfile.countDocuments({ schoolId: sid }),
    AdmissionApplication.countDocuments({ schoolId: sid }),
    Attendance.countDocuments({ schoolId: sid }),
    Exam.countDocuments({ schoolId: sid }),
    Result.countDocuments({ schoolId: sid }),
    Notice.countDocuments({ schoolId: sid }),
    SchoolEvent.countDocuments({ schoolId: sid }),
    QuestionPaper.countDocuments({ schoolId: sid }),
    VideoLecture.countDocuments({ schoolId: sid }),
    QuestionBankItem.countDocuments({ schoolId: sid }),
    LeaveApplication.countDocuments({ schoolId: sid }),
    Timetable.countDocuments({ schoolId: sid }),
    TransferCertificate.countDocuments({ schoolId: sid }),
  ]);

  return sendSuccess(res, {
    students, teachers, admissions, attendance, exams, results,
    notices, events, papers, videos, questionBank, leaves, timetables, tcs,
  });
});

export const downloadFullBackup = asyncHandler(async (req, res) => {
  const format = req.query.format === 'json' ? 'json' : 'excel';
  const snap = await loadSchoolSnapshot(req.schoolId);
  const stamp = new Date().toISOString().slice(0, 10);

  await logAudit({
    req,
    action: `SCHOOL_BACKUP_${format.toUpperCase()}`,
    entityType: 'SchoolBackup',
    details: {
      students: snap.students.length,
      teachers: snap.teachers.length,
      admissions: snap.admissions.length,
      papers: snap.papers.length,
      videos: snap.videos.length,
    },
  });

  if (format === 'json') {
    const json = JSON.stringify(snap, null, 2);
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="ShikshaSetu_Full_Backup_${stamp}.json"`);
    return res.send(json);
  }

  // Multi-sheet Excel Workbook
  const wb = new ExcelJS.Workbook();
  wb.creator = 'ShikshaSetu Portal';
  wb.created = new Date();

  const addSheet = (name, headers, rows) => {
    const ws = wb.addWorksheet(name.slice(0, 31));
    ws.addRow(headers);
    ws.getRow(1).font = { bold: true };
    rows.forEach((r) => ws.addRow(r));
  };

  addSheet('Students', ['StudentID', 'AdmNo', 'Name', 'Class', 'Section', 'Stream', 'Roll', 'Father', 'Phone', 'Status'],
    snap.students.map((s) => [s.studentId, s.admissionNumber, s.fullName, s.classId?.name || '', s.sectionId?.name || '', s.stream, s.rollNumber, s.fatherName, s.guardianPhone, s.status]));

  addSheet('Teachers', ['EmpID', 'Name', 'Email', 'Phone', 'Department', 'Designation', 'Active'],
    snap.teachers.map((t) => [t.employeeId, t.userId?.name || '', t.userId?.email || '', t.userId?.phone || '', t.department, t.designation, t.isActive ? 'Yes' : 'No']));

  addSheet('Admissions', ['AppID', 'StudentName', 'Class', 'Stream', 'Mobile', 'Status', 'SubmittedAt'],
    snap.admissions.map((a) => [a.applicationId, a.studentName, a.requestedClassId?.name || '', a.stream, a.mobileNumber, a.status, a.submittedAt ? new Date(a.submittedAt).toISOString().slice(0, 10) : '']));

  addSheet('Attendance', ['Date', 'StudentRef', 'Status', 'Remarks'],
    snap.attendance.map((a) => [a.date, String(a.studentId), a.status, a.remarks || '']));

  addSheet('Exams', ['Name', 'Type', 'Status', 'StartDate', 'EndDate'],
    snap.exams.map((e) => [e.name, e.examType, e.status, e.startDate ? new Date(e.startDate).toISOString().slice(0, 10) : '', e.endDate ? new Date(e.endDate).toISOString().slice(0, 10) : '']));

  addSheet('Results', ['Exam', 'StudentID', 'StudentName', 'Marks', 'MaxMarks', 'Percentage', 'Grade', 'Status'],
    snap.results.map((r) => [r.examId?.name || '', r.studentId?.studentId || '', r.studentId?.fullName || '', r.totalMarks, r.maxMarks, r.percentage, r.grade, r.overallStatus]));

  addSheet('Notices', ['Title', 'Category', 'PublishDate', 'Published'],
    snap.notices.map((n) => [n.title, n.category, n.publishDate ? new Date(n.publishDate).toISOString().slice(0, 10) : '', n.isPublished ? 'Yes' : 'No']));

  addSheet('Events', ['Title', 'Type', 'StartDate', 'EndDate'],
    snap.events.map((ev) => [ev.title, ev.eventType, ev.startDate ? new Date(ev.startDate).toISOString().slice(0, 10) : '', ev.endDate ? new Date(ev.endDate).toISOString().slice(0, 10) : '']));

  addSheet('PYQ_Papers', ['Title', 'Category', 'Year', 'Medium', 'Visibility', 'Downloads', 'Views'],
    snap.papers.map((p) => [p.title, p.category, p.examYear, p.medium, p.visibility, p.downloadCount || 0, p.viewCount || 0]));

  addSheet('Video_Lectures', ['Title', 'Category', 'Chapter', 'Medium', 'YouTubeURL', 'Views'],
    snap.videos.map((v) => [v.title, v.category, v.chapter, v.medium, v.youtubeUrl, v.viewCount || 0]));

  addSheet('Question_Bank', ['Chapter', 'Difficulty', 'Type', 'Question', 'CorrectAnswer', 'Marks'],
    snap.questionBank.map((q) => [q.chapter, q.difficulty, q.type, q.text, q.correctAnswer, q.marks]));

  addSheet('Leaves', ['Type', 'LeaveType', 'StartDate', 'EndDate', 'Status', 'Reason'],
    snap.leaves.map((l) => [l.applicantType, l.leaveType, new Date(l.startDate).toISOString().slice(0, 10), new Date(l.endDate).toISOString().slice(0, 10), l.status, l.reason]));

  addSheet('TCs', ['TCNumber', 'Reason', 'Status', 'IssueDate'],
    snap.tcs.map((t) => [t.tcNumber, t.reasonForLeaving, t.status, t.issueDate ? new Date(t.issueDate).toISOString().slice(0, 10) : '']));

  const buf = await wb.xlsx.writeBuffer();
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="ShikshaSetu_Full_Backup_${stamp}.xlsx"`);
  return res.send(Buffer.from(buf));
});
