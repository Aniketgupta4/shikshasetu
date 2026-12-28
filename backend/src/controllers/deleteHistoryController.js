import {
  AdmissionApplication,
  AuditLog,
  Exam,
  ExamSeatingPlan,
  ExamSubject,
  LeaveApplication,
  Marks,
  ParentProfile,
  Result,
  Student,
  StudentDocument,
  TeacherProfile,
  Timetable,
  TransferCertificate,
  User,
} from '../models/index.js';
import { deletePrivateFile } from '../config/storage.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../utils/audit.js';

export const deleteTimetable = asyncHandler(async (req, res) => {
  const doc = await Timetable.findOneAndDelete({ _id: req.params.id, schoolId: req.schoolId });
  if (!doc) throw new ApiError(404, 'Timetable not found.');
  await logAudit({
    req,
    action: 'TIMETABLE_DELETED',
    entityType: 'Timetable',
    entityId: doc._id,
    details: { title: doc.title, version: doc.version },
  });
  return sendSuccess(res, null, 'Timetable deleted.');
});

export const deleteLeave = asyncHandler(async (req, res) => {
  const leave = await LeaveApplication.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!leave) throw new ApiError(404, 'Leave application not found.');
  const isOwner = String(leave.submittedByUserId) === String(req.user._id);
  if (req.user.role !== 'super_admin' && !(isOwner && ['Pending', 'Cancelled', 'Rejected'].includes(leave.status))) {
    throw new ApiError(403, 'You can only delete your own pending/rejected leave requests.');
  }
  await leave.deleteOne();
  await logAudit({
    req,
    action: 'LEAVE_DELETED',
    entityType: 'LeaveApplication',
    entityId: leave._id,
    details: { applicantType: leave.applicantType, status: leave.status },
  });
  return sendSuccess(res, null, 'Leave application deleted.');
});

export const deleteExam = asyncHandler(async (req, res) => {
  const exam = await Exam.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!exam) throw new ApiError(404, 'Examination not found.');
  await Promise.all([
    ExamSubject.deleteMany({ examId: exam._id }),
    ExamSeatingPlan.deleteMany({ examId: exam._id }),
    Marks.deleteMany({ examId: exam._id }),
    Result.deleteMany({ examId: exam._id }),
    exam.deleteOne(),
  ]);
  await logAudit({
    req,
    action: 'EXAM_DELETED',
    entityType: 'Exam',
    entityId: exam._id,
    details: { name: exam.name },
  });
  return sendSuccess(res, null, 'Examination and related records deleted.');
});

export const deleteAdmission = asyncHandler(async (req, res) => {
  const app = await AdmissionApplication.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!app) throw new ApiError(404, 'Admission application not found.');
  if (app.status === 'Enrolled') {
    throw new ApiError(400, 'Enrolled applications cannot be deleted directly. Archive or manage the student record instead.');
  }
  const docs = await StudentDocument.find({ schoolId: req.schoolId, admissionApplicationId: app._id });
  for (const d of docs) {
    await deletePrivateFile(d.storageKey, d.storageDriver, d.mimeType);
    await d.deleteOne();
  }
  await app.deleteOne();
  await logAudit({
    req,
    action: 'ADMISSION_DELETED',
    entityType: 'AdmissionApplication',
    entityId: app._id,
    details: { applicationId: app.applicationId, studentName: app.studentName },
  });
  return sendSuccess(res, null, 'Admission application deleted.');
});

export const deleteStudent = asyncHandler(async (req, res) => {
  const stu = await Student.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!stu) throw new ApiError(404, 'Student not found.');
  const docs = await StudentDocument.find({ schoolId: req.schoolId, studentId: stu._id });
  for (const d of docs) {
    await deletePrivateFile(d.storageKey, d.storageDriver, d.mimeType);
    await d.deleteOne();
  }
  if (stu.parentUserId) {
    await ParentProfile.updateOne({ userId: stu.parentUserId }, { $pull: { studentIds: stu._id } });
  }
  if (stu.userId) {
    await User.deleteOne({ _id: stu.userId, role: 'student' });
  }
  await stu.deleteOne();
  await logAudit({
    req,
    action: 'STUDENT_DELETED',
    entityType: 'Student',
    entityId: stu._id,
    details: { studentId: stu.studentId, fullName: stu.fullName },
  });
  return sendSuccess(res, null, 'Student record deleted.');
});

export const deleteTeacher = asyncHandler(async (req, res) => {
  const tp = await TeacherProfile.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!tp) throw new ApiError(404, 'Teacher profile not found.');
  const userId = tp.userId;
  await tp.deleteOne();
  if (userId) {
    await User.deleteOne({ _id: userId, role: 'teacher' });
  }
  await logAudit({
    req,
    action: 'TEACHER_DELETED',
    entityType: 'TeacherProfile',
    entityId: tp._id,
    details: { employeeId: tp.employeeId },
  });
  return sendSuccess(res, null, 'Teacher account deleted.');
});

export const deleteTc = asyncHandler(async (req, res) => {
  const tc = await TransferCertificate.findOneAndDelete({ _id: req.params.id, schoolId: req.schoolId });
  if (!tc) throw new ApiError(404, 'Transfer certificate not found.');
  await logAudit({
    req,
    action: 'TC_DELETED',
    entityType: 'TransferCertificate',
    entityId: tc._id,
    details: { tcNumber: tc.tcNumber },
  });
  return sendSuccess(res, null, 'Transfer certificate deleted.');
});

export const getEntityHistory = asyncHandler(async (req, res) => {
  const filter = { schoolId: req.schoolId };
  if (req.query.entityType) {
    filter.entityType = req.query.entityType;
  }
  if (req.query.entityId) {
    filter.entityId = req.query.entityId;
  }
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));
  const [items, total] = await Promise.all([
    AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    AuditLog.countDocuments(filter),
  ]);
  return sendSuccess(res, { items, total, page, totalPages: Math.max(1, Math.ceil(total / limit)) });
});
