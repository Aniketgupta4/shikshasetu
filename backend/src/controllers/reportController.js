import { School, Student, TeacherProfile, AdmissionApplication, Attendance, Result } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { generateExcelBuffer, generateTablePdf } from '../utils/pdfExcel.js';
import { round2 } from '../utils/grading.js';

async function buildReportData(type, schoolId, query) {
  if (type === 'students') {
    const filter = { schoolId };
    if (query.classId) filter.classId = query.classId;
    if (query.sessionId) filter.sessionId = query.sessionId;
    if (query.status) filter.status = query.status;
    const students = await Student.find(filter)
      .populate('classId', 'name')
      .populate('sectionId', 'name')
      .populate('sessionId', 'name')
      .sort({ fullName: 1 })
      .lean();
    return {
      title: 'Student Enrollment Report',
      columns: [
        { key: 'studentId', label: 'Student ID', width: 18 },
        { key: 'admissionNumber', label: 'Admission No.', width: 18 },
        { key: 'fullName', label: 'Full Name', width: 24 },
        { key: 'classSection', label: 'Class/Sec', width: 16 },
        { key: 'stream', label: 'Stream', width: 12 },
        { key: 'guardianPhone', label: 'Phone', width: 15 },
        { key: 'status', label: 'Status', width: 12 },
      ],
      rows: students.map((s) => ({
        studentId: s.studentId,
        admissionNumber: s.admissionNumber,
        fullName: s.fullName,
        classSection: `${s.classId?.name || ''} - ${s.sectionId?.name || ''}`,
        stream: s.stream,
        guardianPhone: s.guardianPhone,
        status: s.status,
      })),
    };
  }

  if (type === 'admissions') {
    const filter = { schoolId };
    if (query.status) filter.status = query.status;
    if (query.classId) filter.requestedClassId = query.classId;
    const apps = await AdmissionApplication.find(filter)
      .populate('requestedClassId', 'name')
      .populate('sessionId', 'name')
      .sort({ createdAt: -1 })
      .lean();
    return {
      title: 'Admission Applications Report',
      columns: [
        { key: 'applicationId', label: 'Application ID', width: 18 },
        { key: 'studentName', label: 'Student Name', width: 22 },
        { key: 'className', label: 'Class', width: 12 },
        { key: 'stream', label: 'Stream', width: 12 },
        { key: 'mobileNumber', label: 'Mobile', width: 15 },
        { key: 'status', label: 'Status', width: 18 },
      ],
      rows: apps.map((a) => ({
        applicationId: a.applicationId,
        studentName: a.studentName,
        className: a.requestedClassId?.name || '',
        stream: a.stream,
        mobileNumber: a.mobileNumber,
        status: a.status,
      })),
    };
  }

  if (type === 'attendance') {
    const filter = { schoolId, subjectId: null };
    if (query.classId) {
      const mongoose = (await import('mongoose')).default;
      filter.classId = new mongoose.Types.ObjectId(query.classId);
    }
    if (query.month) filter.date = { $regex: `^${query.month}` };
    const agg = await Attendance.aggregate([
      { $match: filter },
      {
        $group: {
          _id: '$studentId',
          present: { $sum: { $cond: [{ $eq: ['$status', 'Present'] }, 1, 0] } },
          absent: { $sum: { $cond: [{ $eq: ['$status', 'Absent'] }, 1, 0] } },
          leave: { $sum: { $cond: [{ $eq: ['$status', 'Leave'] }, 1, 0] } },
          total: { $sum: 1 },
        },
      },
      { $lookup: { from: 'students', localField: '_id', foreignField: '_id', as: 'stu' } },
      { $unwind: '$stu' },
      { $lookup: { from: 'classes', localField: 'stu.classId', foreignField: '_id', as: 'cls' } },
      { $unwind: { path: '$cls', preserveNullAndEmptyArrays: true } },
    ]);
    return {
      title: `Attendance Summary Report${query.month ? ` (${query.month})` : ''}`,
      columns: [
        { key: 'studentId', label: 'Student ID', width: 18 },
        { key: 'fullName', label: 'Full Name', width: 22 },
        { key: 'className', label: 'Class', width: 12 },
        { key: 'present', label: 'Present', width: 10 },
        { key: 'absent', label: 'Absent', width: 10 },
        { key: 'leave', label: 'Leave', width: 10 },
        { key: 'percentage', label: 'Percentage %', width: 14 },
      ],
      rows: agg.map((r) => ({
        studentId: r.stu.studentId,
        fullName: r.stu.fullName,
        className: r.cls?.name || '',
        present: r.present,
        absent: r.absent,
        leave: r.leave,
        percentage: r.total ? round2((r.present / r.total) * 100) : 0,
      })),
    };
  }

  if (type === 'results') {
    const filter = { schoolId, isPublished: true };
    if (query.examId) filter.examId = query.examId;
    if (query.classId) filter.classId = query.classId;
    const results = await Result.find(filter)
      .populate('studentId', 'studentId fullName')
      .populate('examId', 'name')
      .populate('classId', 'name')
      .sort({ percentage: -1 })
      .lean();
    return {
      title: 'Examination Results Report',
      columns: [
        { key: 'studentId', label: 'Student ID', width: 18 },
        { key: 'fullName', label: 'Student Name', width: 22 },
        { key: 'className', label: 'Class', width: 12 },
        { key: 'examName', label: 'Exam', width: 22 },
        { key: 'score', label: 'Score', width: 14 },
        { key: 'percentage', label: 'Percent %', width: 12 },
        { key: 'grade', label: 'Grade', width: 8 },
        { key: 'status', label: 'Result', width: 10 },
      ],
      rows: results.map((r) => ({
        studentId: r.studentId?.studentId || '',
        fullName: r.studentId?.fullName || '',
        className: r.classId?.name || '',
        examName: r.examId?.name || '',
        score: `${r.totalMarks}/${r.maxMarks}`,
        percentage: r.percentage,
        grade: r.grade,
        status: r.overallStatus,
      })),
    };
  }

  if (type === 'teachers') {
    const teachers = await TeacherProfile.find({ schoolId })
      .populate('userId', 'name email phone isActive')
      .lean();
    return {
      title: 'Faculty & Staff Report',
      columns: [
        { key: 'employeeId', label: 'Employee ID', width: 15 },
        { key: 'name', label: 'Name', width: 22 },
        { key: 'designation', label: 'Designation', width: 20 },
        { key: 'department', label: 'Department', width: 16 },
        { key: 'email', label: 'Email', width: 26 },
        { key: 'status', label: 'Status', width: 10 },
      ],
      rows: teachers.map((t) => ({
        employeeId: t.employeeId,
        name: t.userId?.name || '',
        designation: t.designation,
        department: t.department,
        email: t.userId?.email || '',
        status: t.isActive ? 'Active' : 'Inactive',
      })),
    };
  }

  throw new ApiError(400, 'Invalid report type.');
}

export const exportReport = asyncHandler(async (req, res) => {
  const { type } = req.params;
  const format = (req.query.format || 'pdf').toLowerCase();
  const data = await buildReportData(type, req.schoolId, req.query);
  const school = await School.findById(req.schoolId).lean();

  if (format === 'excel' || format === 'xlsx') {
    const buffer = await generateExcelBuffer({ sheetName: type.toUpperCase(), columns: data.columns, rows: data.rows });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="ShikshaSetu-${type}-report.xlsx"`);
    return res.send(buffer);
  }

  const buffer = await generateTablePdf({
    school,
    title: data.title,
    subtitle: 'OFFICIAL SCHOOL ANALYTICS EXPORT',
    columns: data.columns,
    rows: data.rows,
  });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="ShikshaSetu-${type}-report.pdf"`);
  return res.send(buffer);
});
