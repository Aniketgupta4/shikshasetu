import { Exam, ExamSubject, Marks, Result, Student, School, Subject } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../utils/audit.js';
import { notifyUsers } from '../utils/notify.js';
import { upsertAutoPopup } from './popupController.js';
import { computeGrade, round2 } from '../utils/grading.js';
import { generateReportCardPdf } from '../utils/pdfExcel.js';
import { teacherHasSubjectAccess, isParentLinkedToStudent } from '../middleware/auth.js';

export const listExams = asyncHandler(async (req, res) => {
  const filter = { schoolId: req.schoolId };
  if (req.query.sessionId) filter.sessionId = req.query.sessionId;
  if (req.query.status) filter.status = req.query.status;
  if (req.user.role === 'parent' || req.user.role === 'student') {
    filter.status = { $in: ['Scheduled', 'Marks Entry', 'Under Review', 'Published'] };
  }
  const exams = await Exam.find(filter)
    .populate('sessionId', 'name isCurrent')
    .populate('classIds', 'name numericLevel')
    .sort({ startDate: -1 })
    .lean();

  const withSubjects = await Promise.all(
    exams.map(async (ex) => {
      const subjectCount = await ExamSubject.countDocuments({ examId: ex._id });
      const resultCount = await Result.countDocuments({ examId: ex._id, isPublished: true });
      return { ...ex, subjectCount, publishedResultCount: resultCount };
    })
  );
  return sendSuccess(res, withSubjects);
});

export const createExam = asyncHandler(async (req, res) => {
  const { name, examType, sessionId, classIds, startDate, endDate, description, subjects } = req.body;
  const exam = await Exam.create({
    schoolId: req.schoolId,
    sessionId,
    name,
    examType: examType || 'Half-Yearly',
    classIds: classIds || [],
    startDate,
    endDate,
    description: description || '',
    status: 'Scheduled',
    createdBy: req.user._id,
  });

  if (Array.isArray(subjects) && subjects.length) {
    await ExamSubject.insertMany(
      subjects.map((s) => ({
        schoolId: req.schoolId,
        examId: exam._id,
        classId: s.classId,
        subjectId: s.subjectId,
        examDate: s.examDate || startDate,
        maxMarks: Number(s.maxMarks) || 100,
        passingMarks: Number(s.passingMarks) || 33,
        assignedTeacherId: s.assignedTeacherId || null,
      }))
    );
  }

  await logAudit({ req, action: 'EXAM_CREATED', entityType: 'Exam', entityId: exam._id, details: { name } });
  return sendSuccess(res, exam, 'Examination created successfully.', 201);
});

export const getExamSubjects = asyncHandler(async (req, res) => {
  const filter = { schoolId: req.schoolId, examId: req.params.examId };
  if (req.query.classId) filter.classId = req.query.classId;
  let items = await ExamSubject.find(filter)
    .populate('classId', 'name numericLevel')
    .populate('subjectId', 'name code stream')
    .populate({ path: 'assignedTeacherId', populate: { path: 'userId', select: 'name' } })
    .sort({ examDate: 1 })
    .lean();

  if (req.user.role === 'teacher') {
    const teacherId = String(req.teacherProfile?._id || '');
    const assignedSubjectIds = new Set((req.teacherProfile?.assignments || []).map((a) => `${a.classId}:${a.subjectId}`));
    items = items.filter(
      (es) =>
        String(es.assignedTeacherId?._id || '') === teacherId ||
        assignedSubjectIds.has(`${es.classId?._id}:${es.subjectId?._id}`)
    );
  }
  return sendSuccess(res, items);
});

export const addExamSubject = asyncHandler(async (req, res) => {
  const { classId, subjectId, maxMarks, passingMarks, examDate, assignedTeacherId } = req.body;
  if (Number(passingMarks) > Number(maxMarks)) {
    throw new ApiError(400, 'Passing marks cannot exceed maximum marks.');
  }
  const es = await ExamSubject.findOneAndUpdate(
    { examId: req.params.examId, classId, subjectId },
    {
      schoolId: req.schoolId,
      examId: req.params.examId,
      classId,
      subjectId,
      maxMarks: Number(maxMarks),
      passingMarks: Number(passingMarks),
      examDate: examDate || null,
      assignedTeacherId: assignedTeacherId || null,
    },
    { new: true, upsert: true }
  );
  return sendSuccess(res, es, 'Exam subject configured.', 201);
});

export const getMarksForSubject = asyncHandler(async (req, res) => {
  const { examSubjectId, sectionId } = req.query;
  if (!examSubjectId || !sectionId) throw new ApiError(400, 'examSubjectId and sectionId are required.');

  const es = await ExamSubject.findOne({ _id: examSubjectId, schoolId: req.schoolId })
    .populate('subjectId', 'name code')
    .populate('classId', 'name')
    .lean();
  if (!es) throw new ApiError(404, 'Exam subject not found.');

  if (req.user.role === 'teacher') {
    const isDirectlyAssigned = String(es.assignedTeacherId || '') === String(req.teacherProfile?._id || '');
    const hasAssign = teacherHasSubjectAccess(req.teacherProfile, es.classId?._id, sectionId, es.subjectId?._id);
    if (!isDirectlyAssigned && !hasAssign) {
      throw new ApiError(403, 'You are not assigned to enter marks for this subject/section.');
    }
  }

  const [students, existingMarks] = await Promise.all([
    Student.find({ schoolId: req.schoolId, classId: es.classId._id, sectionId, status: 'active' })
      .sort({ rollNumber: 1, fullName: 1 })
      .select('fullName studentId rollNumber')
      .lean(),
    Marks.find({ schoolId: req.schoolId, examSubjectId, sectionId }).lean(),
  ]);

  const marksMap = Object.fromEntries(existingMarks.map((m) => [String(m.studentId), m]));
  const rows = students.map((s) => ({
    student: s,
    marks: marksMap[String(s._id)] || null,
  }));
  return sendSuccess(res, { examSubject: es, rows });
});

export const saveMarks = asyncHandler(async (req, res) => {
  const { examId, examSubjectId, sectionId, submitForVerification, entries } = req.body;
  const es = await ExamSubject.findOne({ _id: examSubjectId, schoolId: req.schoolId });
  if (!es) throw new ApiError(404, 'Exam subject not found.');

  if (req.user.role === 'teacher') {
    const isDirectlyAssigned = String(es.assignedTeacherId || '') === String(req.teacherProfile?._id || '');
    const hasAssign = teacherHasSubjectAccess(req.teacherProfile, es.classId, sectionId, es.subjectId);
    if (!isDirectlyAssigned && !hasAssign) {
      throw new ApiError(403, 'You are not authorized to enter marks for this subject.');
    }
  }

  const exam = await Exam.findOne({ _id: examId, schoolId: req.schoolId });
  if (!exam) throw new ApiError(404, 'Exam not found.');
  if (exam.status === 'Published') {
    throw new ApiError(400, 'Cannot modify marks after results have been published.');
  }

  for (const entry of entries) {
    if (!entry.isAbsent && entry.marksObtained > es.maxMarks) {
      throw new ApiError(400, `Marks cannot exceed maximum marks (${es.maxMarks}).`);
    }
    if (!entry.isAbsent && entry.marksObtained < 0) {
      throw new ApiError(400, 'Marks cannot be negative.');
    }
  }

  const nextStatus = submitForVerification ? 'Submitted' : 'Draft';
  const ops = entries.map((e) => ({
    updateOne: {
      filter: { examSubjectId: es._id, studentId: e.studentId },
      update: {
        $set: {
          schoolId: req.schoolId,
          examId: exam._id,
          examSubjectId: es._id,
          classId: es.classId,
          sectionId,
          subjectId: es.subjectId,
          studentId: e.studentId,
          marksObtained: e.isAbsent ? 0 : e.marksObtained,
          isAbsent: Boolean(e.isAbsent),
          remarks: e.remarks || '',
          status: req.user.role === 'super_admin' && submitForVerification ? 'Approved' : nextStatus,
          enteredBy: req.user._id,
          ...(req.user.role === 'super_admin' && submitForVerification
            ? { verifiedBy: req.user._id, verifiedAt: new Date() }
            : {}),
        },
      },
      upsert: true,
    },
  }));

  await Marks.bulkWrite(ops);
  if (exam.status === 'Scheduled') {
    exam.status = submitForVerification ? 'Under Review' : 'Marks Entry';
    await exam.save();
  }

  await logAudit({
    req,
    action: submitForVerification ? 'MARKS_SUBMITTED' : 'MARKS_SAVED_DRAFT',
    entityType: 'Marks',
    entityId: es._id,
    details: { examId, count: entries.length },
  });

  return sendSuccess(res, { count: entries.length, status: nextStatus }, `Marks ${submitForVerification ? 'submitted for verification' : 'saved as draft'}.`);
});

export const approveExamMarks = asyncHandler(async (req, res) => {
  const { examId } = req.params;
  const result = await Marks.updateMany(
    { schoolId: req.schoolId, examId, status: { $in: ['Draft', 'Submitted', 'Verified'] } },
    { $set: { status: 'Approved', verifiedBy: req.user._id, verifiedAt: new Date() } }
  );
  await Exam.findOneAndUpdate({ _id: examId, schoolId: req.schoolId }, { status: 'Under Review' });
  await logAudit({ req, action: 'MARKS_APPROVED', entityType: 'Exam', entityId: examId, details: { modified: result.modifiedCount } });
  return sendSuccess(res, { approvedCount: result.modifiedCount }, 'Marks verified and approved.');
});

export const publishExamResults = asyncHandler(async (req, res) => {
  const { examId } = req.params;
  const exam = await Exam.findOne({ _id: examId, schoolId: req.schoolId });
  if (!exam) throw new ApiError(404, 'Examination not found.');

  const school = await School.findById(req.schoolId).lean();
  const gradingRules = school?.settings?.gradingRules;

  const allMarks = await Marks.find({ schoolId: req.schoolId, examId: exam._id })
    .populate('examSubjectId', 'maxMarks passingMarks')
    .populate('subjectId', 'name code')
    .lean();

  if (!allMarks.length) {
    throw new ApiError(400, 'No marks entered for this examination yet.');
  }

  // Group marks by student
  const byStudent = new Map();
  for (const m of allMarks) {
    const sid = String(m.studentId);
    if (!byStudent.has(sid)) byStudent.set(sid, []);
    byStudent.get(sid).push(m);
  }

  const computedResults = [];
  for (const [studentId, mList] of byStudent.entries()) {
    const subjects = mList.map((m) => {
      const maxM = m.examSubjectId?.maxMarks || 100;
      const passM = m.examSubjectId?.passingMarks || 33;
      const pct = maxM ? round2((m.marksObtained / maxM) * 100) : 0;
      const passed = !m.isAbsent && m.marksObtained >= passM;
      return {
        subjectId: m.subjectId._id,
        subjectName: m.subjectId.name,
        subjectCode: m.subjectId.code,
        marksObtained: m.marksObtained,
        maxMarks: maxM,
        passingMarks: passM,
        isAbsent: m.isAbsent,
        grade: m.isAbsent ? 'AB' : computeGrade(pct, gradingRules),
        passed,
      };
    });
    const totalMarks = subjects.reduce((s, x) => s + x.marksObtained, 0);
    const maxMarks = subjects.reduce((s, x) => s + x.maxMarks, 0);
    const percentage = maxMarks ? round2((totalMarks / maxMarks) * 100) : 0;
    const overallStatus = subjects.every((x) => x.passed) ? 'Pass' : 'Fail';
    const grade = computeGrade(percentage, gradingRules);
    computedResults.push({
      studentId,
      classId: mList[0].classId,
      sectionId: mList[0].sectionId,
      subjects,
      totalMarks,
      maxMarks,
      percentage,
      grade,
      overallStatus,
    });
  }

  // Compute rank within each class
  const byClass = new Map();
  for (const r of computedResults) {
    const cid = String(r.classId);
    if (!byClass.has(cid)) byClass.set(cid, []);
    byClass.get(cid).push(r);
  }
  for (const list of byClass.values()) {
    list.sort((a, b) => b.percentage - a.percentage);
    list.forEach((r, idx) => {
      r.rank = r.overallStatus === 'Pass' ? idx + 1 : null;
    });
  }

  const now = new Date();
  await Result.bulkWrite(
    computedResults.map((r) => ({
      updateOne: {
        filter: { examId: exam._id, studentId: r.studentId },
        update: {
          $set: {
            ...r,
            schoolId: req.schoolId,
            sessionId: exam.sessionId,
            examId: exam._id,
            isPublished: true,
            publishedAt: now,
          },
        },
        upsert: true,
      },
    }))
  );

  await Marks.updateMany({ schoolId: req.schoolId, examId: exam._id }, { $set: { status: 'Published' } });
  exam.status = 'Published';
  exam.publishedAt = now;
  exam.publishedBy = req.user._id;
  await exam.save();

  // Notify parents & students
  const stuRecords = await Student.find({
    _id: { $in: computedResults.map((r) => r.studentId) },
  }).select('parentUserId userId').lean();
  const targetUsers = stuRecords.flatMap((s) => [s.parentUserId, s.userId]).filter(Boolean);
  await notifyUsers({
    schoolId: req.schoolId,
    userIds: targetUsers,
    title: `Results Published: ${exam.name}`,
    message: `Examination results for ${exam.name} are now available. View and download the report card.`,
    type: 'result',
    link: '/parent/results',
  });

  await logAudit({
    req,
    action: 'RESULTS_PUBLISHED',
    entityType: 'Exam',
    entityId: exam._id,
    details: { examName: exam.name, studentCount: computedResults.length },
  });

  await upsertAutoPopup({
    schoolId: req.schoolId,
    sourceKey: `exam_result:${exam._id}`,
    data: {
      category: 'Examination Result Declared',
      title: `Results Declared: ${exam.name}`,
      description: `Official examination results for ${exam.name} are now published. Students and parents can log in securely to check individual report cards and download PDFs.`,
      priority: 'Important',
      metaInfo: `${exam.examType} • Declared ${new Date().toLocaleDateString('en-IN')}`,
      eventDate: new Date(),
      actionLabel: 'Check Your Result',
      actionLink: '/login',
      expiresAt: new Date(Date.now() + 21 * 86400000),
      createdBy: req.user._id,
    },
  });

  return sendSuccess(res, { publishedCount: computedResults.length }, `Published results for ${computedResults.length} students.`);
});

export const listResults = asyncHandler(async (req, res) => {
  const filter = { schoolId: req.schoolId };
  if (req.query.examId) filter.examId = req.query.examId;
  if (req.query.classId) filter.classId = req.query.classId;
  if (req.query.sectionId) filter.sectionId = req.query.sectionId;

  if (req.user.role === 'parent') {
    const children = await Student.find({
      schoolId: req.schoolId,
      $or: [{ parentUserId: req.user._id }, { _id: { $in: req.parentProfile?.studentIds || [] } }],
    }).select('_id').lean();
    filter.studentId = { $in: children.map((c) => c._id) };
    filter.isPublished = true;
  } else if (req.user.role === 'student') {
    if (!req.studentRecord) return sendSuccess(res, { results: [], analytics: null });
    filter.studentId = req.studentRecord._id;
    filter.isPublished = true;
  } else if (req.user.role === 'teacher') {
    const sectionIds = (req.teacherProfile?.assignments || []).map((a) => a.sectionId);
    filter.sectionId = { $in: sectionIds };
  }

  const results = await Result.find(filter)
    .populate('studentId', 'fullName studentId admissionNumber rollNumber fatherName')
    .populate('examId', 'name examType startDate')
    .populate('classId', 'name numericLevel')
    .populate('sectionId', 'name stream')
    .populate('sessionId', 'name')
    .sort({ percentage: -1 })
    .lean();

  // Compute analytics summary
  const total = results.length;
  const passed = results.filter((r) => r.overallStatus === 'Pass').length;
  const avgPct = total ? round2(results.reduce((s, r) => s + r.percentage, 0) / total) : 0;

  const subjectTotals = {};
  for (const r of results) {
    for (const sub of r.subjects || []) {
      const k = sub.subjectName;
      if (!subjectTotals[k]) subjectTotals[k] = { subject: k, totalPct: 0, count: 0, passed: 0 };
      subjectTotals[k].totalPct += sub.maxMarks ? (sub.marksObtained / sub.maxMarks) * 100 : 0;
      subjectTotals[k].count += 1;
      if (sub.passed) subjectTotals[k].passed += 1;
    }
  }
  const subjectPerformance = Object.values(subjectTotals).map((x) => ({
    subject: x.subject,
    averagePercentage: x.count ? round2(x.totalPct / x.count) : 0,
    passPercentage: x.count ? round2((x.passed / x.count) * 100) : 0,
  }));

  const gradeDistribution = {};
  results.forEach((r) => {
    gradeDistribution[r.grade] = (gradeDistribution[r.grade] || 0) + 1;
  });

  return sendSuccess(res, {
    results,
    analytics: {
      total,
      passed,
      failed: total - passed,
      passRate: total ? round2((passed / total) * 100) : 0,
      averagePercentage: avgPct,
      subjectPerformance,
      gradeDistribution: Object.entries(gradeDistribution).map(([grade, count]) => ({ grade, count })),
    },
  });
});

export const downloadReportCardPdf = asyncHandler(async (req, res) => {
  const result = await Result.findOne({ _id: req.params.resultId, schoolId: req.schoolId })
    .populate('studentId')
    .populate('examId')
    .populate('classId', 'name')
    .populate('sectionId', 'name')
    .populate('sessionId', 'name')
    .lean();
  if (!result) throw new ApiError(404, 'Result not found.');

  if (req.user.role === 'parent') {
    if (!result.isPublished || !isParentLinkedToStudent(req.user, req.parentProfile, result.studentId)) {
      throw new ApiError(403, 'Not authorized to download this report card.');
    }
  } else if (req.user.role === 'student') {
    if (!result.isPublished || String(result.studentId?.userId) !== String(req.user._id)) {
      throw new ApiError(403, 'Not authorized to download this report card.');
    }
  }

  const school = await School.findById(req.schoolId).lean();
  const buffer = await generateReportCardPdf({ school, result });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="ReportCard-${result.studentId?.studentId || 'student'}.pdf"`);
  return res.send(buffer);
});
