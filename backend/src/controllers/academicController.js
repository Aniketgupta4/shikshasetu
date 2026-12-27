import { AcademicSession, ClassModel, Section, Subject, Student } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../utils/audit.js';

// Sessions
export const listSessions = asyncHandler(async (req, res) => {
  const sessions = await AcademicSession.find({ schoolId: req.schoolId }).sort({ startDate: -1 }).lean();
  return sendSuccess(res, sessions);
});

export const createSession = asyncHandler(async (req, res) => {
  const { name, startDate, endDate, isCurrent, status } = req.body;
  if (isCurrent) {
    await AcademicSession.updateMany({ schoolId: req.schoolId }, { isCurrent: false });
  }
  const session = await AcademicSession.create({
    schoolId: req.schoolId,
    name,
    startDate,
    endDate,
    isCurrent: Boolean(isCurrent),
    status: status || (isCurrent ? 'active' : 'upcoming'),
  });
  await logAudit({ req, action: 'SESSION_CREATED', entityType: 'AcademicSession', entityId: session._id, details: { name } });
  return sendSuccess(res, session, 'Academic session created.', 201);
});

export const updateSession = asyncHandler(async (req, res) => {
  const { isCurrent } = req.body;
  if (isCurrent) {
    await AcademicSession.updateMany({ schoolId: req.schoolId }, { isCurrent: false });
  }
  const session = await AcademicSession.findOneAndUpdate(
    { _id: req.params.id, schoolId: req.schoolId },
    req.body,
    { new: true }
  );
  if (!session) throw new ApiError(404, 'Session not found.');
  await logAudit({ req, action: 'SESSION_UPDATED', entityType: 'AcademicSession', entityId: session._id, details: req.body });
  return sendSuccess(res, session, 'Academic session updated.');
});

// Classes
export const listClasses = asyncHandler(async (req, res) => {
  const classes = await ClassModel.find({ schoolId: req.schoolId }).sort({ numericLevel: 1 }).lean();
  const sectionCounts = await Section.aggregate([
    { $match: { schoolId: req.schoolId, isActive: true } },
    { $group: { _id: '$classId', count: { $sum: 1 } } },
  ]);
  const studentCounts = await Student.aggregate([
    { $match: { schoolId: req.schoolId, status: 'active' } },
    { $group: { _id: '$classId', count: { $sum: 1 } } },
  ]);
  const secMap = Object.fromEntries(sectionCounts.map((s) => [String(s._id), s.count]));
  const stuMap = Object.fromEntries(studentCounts.map((s) => [String(s._id), s.count]));
  return sendSuccess(
    res,
    classes.map((c) => ({
      ...c,
      sectionCount: secMap[String(c._id)] || 0,
      studentCount: stuMap[String(c._id)] || 0,
    }))
  );
});

export const createClass = asyncHandler(async (req, res) => {
  const cls = await ClassModel.create({ ...req.body, schoolId: req.schoolId });
  await logAudit({ req, action: 'CLASS_CREATED', entityType: 'Class', entityId: cls._id, details: { name: cls.name } });
  return sendSuccess(res, cls, 'Class created.', 201);
});

export const updateClass = asyncHandler(async (req, res) => {
  const cls = await ClassModel.findOneAndUpdate(
    { _id: req.params.id, schoolId: req.schoolId },
    req.body,
    { new: true }
  );
  if (!cls) throw new ApiError(404, 'Class not found.');
  return sendSuccess(res, cls, 'Class updated.');
});

// Sections
export const listSections = asyncHandler(async (req, res) => {
  const filter = { schoolId: req.schoolId };
  if (req.query.classId) filter.classId = req.query.classId;
  if (req.query.sessionId) filter.sessionId = req.query.sessionId;
  const sections = await Section.find(filter)
    .populate('classId', 'name numericLevel streams')
    .populate('sessionId', 'name isCurrent')
    .populate({ path: 'classTeacherId', populate: { path: 'userId', select: 'name email' } })
    .sort({ name: 1 })
    .lean();

  const studentCounts = await Student.aggregate([
    { $match: { schoolId: req.schoolId, status: 'active' } },
    { $group: { _id: '$sectionId', count: { $sum: 1 } } },
  ]);
  const map = Object.fromEntries(studentCounts.map((s) => [String(s._id), s.count]));
  return sendSuccess(res, sections.map((s) => ({ ...s, studentCount: map[String(s._id)] || 0 })));
});

export const createSection = asyncHandler(async (req, res) => {
  const sec = await Section.create({ ...req.body, schoolId: req.schoolId });
  await logAudit({ req, action: 'SECTION_CREATED', entityType: 'Section', entityId: sec._id, details: { name: sec.name } });
  return sendSuccess(res, sec, 'Section created.', 201);
});

export const updateSection = asyncHandler(async (req, res) => {
  const sec = await Section.findOneAndUpdate(
    { _id: req.params.id, schoolId: req.schoolId },
    req.body,
    { new: true }
  );
  if (!sec) throw new ApiError(404, 'Section not found.');
  return sendSuccess(res, sec, 'Section updated.');
});

// Subjects
export const listSubjects = asyncHandler(async (req, res) => {
  const filter = { schoolId: req.schoolId };
  if (req.query.classId) filter.classIds = req.query.classId;
  if (req.query.stream && req.query.stream !== 'All') {
    filter.stream = { $in: [req.query.stream, 'All', 'General'] };
  }
  const subjects = await Subject.find(filter)
    .populate('classIds', 'name numericLevel')
    .sort({ name: 1 })
    .lean();
  return sendSuccess(res, subjects);
});

export const createSubject = asyncHandler(async (req, res) => {
  const sub = await Subject.create({ ...req.body, schoolId: req.schoolId });
  await logAudit({ req, action: 'SUBJECT_CREATED', entityType: 'Subject', entityId: sub._id, details: { name: sub.name, code: sub.code } });
  return sendSuccess(res, sub, 'Subject created.', 201);
});

export const updateSubject = asyncHandler(async (req, res) => {
  const sub = await Subject.findOneAndUpdate(
    { _id: req.params.id, schoolId: req.schoolId },
    req.body,
    { new: true }
  );
  if (!sub) throw new ApiError(404, 'Subject not found.');
  return sendSuccess(res, sub, 'Subject updated.');
});

// Student Promotion
export const promoteStudents = asyncHandler(async (req, res) => {
  const { studentIds, targetSessionId, targetClassId, targetSectionId, stream, remarks } = req.body;
  if (!Array.isArray(studentIds) || !studentIds.length || !targetSessionId || !targetClassId || !targetSectionId) {
    throw new ApiError(400, 'Students, target session, class, and section are required.');
  }

  const students = await Student.find({ _id: { $in: studentIds }, schoolId: req.schoolId, status: 'active' });
  const targetClass = await ClassModel.findOne({ _id: targetClassId, schoolId: req.schoolId });
  if (!targetClass) throw new ApiError(404, 'Target class not found.');

  for (const stu of students) {
    // Archive current history entry as promoted
    stu.academicHistory.push({
      sessionId: stu.sessionId,
      classId: stu.classId,
      sectionId: stu.sectionId,
      stream: stu.stream,
      rollNumber: stu.rollNumber,
      status: 'promoted',
      promotedAt: new Date(),
      remarks: remarks || `Promoted to ${targetClass.name}`,
    });
    stu.sessionId = targetSessionId;
    stu.classId = targetClassId;
    stu.sectionId = targetSectionId;
    if (stream) stu.stream = stream;
    stu.timeline.push({
      action: 'Promoted',
      note: remarks || `Promoted to ${targetClass.name}`,
      actorId: req.user._id,
    });
    await stu.save();
  }

  await logAudit({
    req,
    action: 'STUDENTS_PROMOTED',
    entityType: 'Student',
    details: { count: students.length, targetClassId, targetSectionId, targetSessionId },
  });
  return sendSuccess(res, { promotedCount: students.length }, `${students.length} student(s) promoted successfully.`);
});
