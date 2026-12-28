import PDFDocument from 'pdfkit';
import { OnlineTest, OnlineTestAttempt, Student, School } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../utils/audit.js';
import { notifyUsers } from '../utils/notify.js';
import { upsertAutoPopup } from './popupController.js';
import { computeGrade, round2 } from '../utils/grading.js';
import { teacherHasSubjectAccess } from '../middleware/auth.js';

function stripAnswerKeys(testObj) {
  const copy = { ...testObj };
  if (Array.isArray(copy.questions)) {
    copy.questions = copy.questions.map((q) => {
      const { correctAnswer, explanation, ...safe } = q;
      return safe;
    });
  }
  return copy;
}

function getTestWindowState(test) {
  const now = Date.now();
  const start = new Date(test.startTime).getTime();
  const end = new Date(test.endTime).getTime();
  if (now < start) return 'Upcoming';
  if (now >= start && now <= end) return 'Available';
  return 'Completed';
}

function evaluateObjectiveAnswers(test, attempt) {
  const qMap = new Map(test.questions.map((q) => [String(q._id), q]));
  let objScore = 0;
  let needsManual = false;
  const updatedAnswers = (attempt.answers || []).map((a) => {
    const q = qMap.get(String(a.questionId));
    if (!q) return a;
    if (q.type === 'mcq' || q.type === 'true_false') {
      const given = String(a.answer || '').trim().toLowerCase();
      const expected = String(q.correctAnswer || '').trim().toLowerCase();
      if (!given) {
        return { ...a, isCorrect: false, marksAwarded: 0 };
      }
      if (given === expected) {
        objScore += q.marks;
        return { ...a, isCorrect: true, marksAwarded: q.marks };
      }
      const penalty = test.negativeMarking ? Number(test.negativeMarking) : 0;
      objScore -= penalty;
      return { ...a, isCorrect: false, marksAwarded: -penalty };
    }
    // short_answer or descriptive requires manual faculty evaluation
    needsManual = true;
    return { ...a, isCorrect: null, marksAwarded: a.marksAwarded ?? null };
  });

  // Check if any descriptive question wasn't answered at all
  if (test.questions.some((q) => q.type === 'short_answer' || q.type === 'descriptive')) {
    needsManual = true;
  }

  return {
    updatedAnswers,
    objectiveScore: Math.max(0, round2(objScore)),
    needsManual,
  };
}

// List Online Tests scoped strictly by role
export const listOnlineTests = asyncHandler(async (req, res) => {
  const filter = { schoolId: req.schoolId };

  if (req.user.role === 'student') {
    if (!req.studentRecord) return sendSuccess(res, []);
    filter.classId = req.studentRecord.classId;
    filter.$or = [{ sectionId: null }, { sectionId: req.studentRecord.sectionId }];
    filter.status = { $in: ['scheduled', 'published'] };
  } else if (req.user.role === 'parent') {
    const children = await Student.find({
      schoolId: req.schoolId,
      $or: [{ parentUserId: req.user._id }, { _id: { $in: req.parentProfile?.studentIds || [] } }],
    }).lean();
    if (!children.length) return sendSuccess(res, []);
    filter.classId = { $in: children.map((c) => c.classId) };
    filter.status = { $in: ['scheduled', 'published'] };
  } else if (req.user.role === 'teacher' || req.user.role === 'super_admin') {
    // Strict creator isolation: each Teacher & Super Admin sees ONLY the tests they created
    filter.createdBy = req.user._id;
  }

  if (req.query.status) filter.status = req.query.status;
  if (req.query.classId) filter.classId = req.query.classId;

  const tests = await OnlineTest.find(filter)
    .populate('classId', 'name numericLevel')
    .populate('sectionId', 'name stream')
    .populate('subjectId', 'name code')
    .populate('sessionId', 'name')
    .populate({ path: 'assignedTeacherId', populate: { path: 'userId', select: 'name' } })
    .sort({ startTime: -1 })
    .lean();

  const out = await Promise.all(
    tests.map(async (t) => {
      const windowState = getTestWindowState(t);
      const attemptCount = await OnlineTestAttempt.countDocuments({ testId: t._id });
      let myAttempt = null;
      if (req.user.role === 'student' && req.studentRecord) {
        myAttempt = await OnlineTestAttempt.findOne({ testId: t._id, studentId: req.studentRecord._id })
          .sort({ createdAt: -1 })
          .lean();
        if (myAttempt && myAttempt.status !== 'published') {
          // Hide unpublished score/marks from student!
          const { objectiveScore, descriptiveScore, totalScore, percentage, grade, passed, ...safeAttempt } = myAttempt;
          myAttempt = safeAttempt;
        }
      }
      const safe = req.user.role === 'student' || req.user.role === 'parent' ? stripAnswerKeys(t) : t;
      return { ...safe, windowState, attemptCount, questionCount: (t.questions || []).length, myAttempt };
    })
  );

  return sendSuccess(res, out);
});

export const createOnlineTest = asyncHandler(async (req, res) => {
  const {
    title, titleHi, description, instructions, sessionId, classId, sectionId,
    subjectId, assignedTeacherId, startTime, endTime, durationMinutes,
    totalMarks, passingMarks, negativeMarking, publishMode, status,
    isFeaturedOnHomepage, questions, isSpecialTest: reqSpecial,
  } = req.body;

  const cleanSectionId = sectionId && String(sectionId).trim() ? sectionId : null;
  const cleanSubjectId = subjectId && String(subjectId).trim() ? subjectId : null;

  if (req.user.role === 'teacher') {
    if (reqSpecial === true || !cleanSubjectId) {
      throw new ApiError(403, 'Only the Headmaster can create global / special tests. Teachers can create normal class-wise subject tests only.');
    }
    if (!classId || !cleanSectionId) {
      throw new ApiError(403, 'Only the Headmaster can create global / all-sections tests. Please select your assigned class and section.');
    }
    if (!teacherHasSubjectAccess(req.teacherProfile, classId, cleanSectionId, cleanSubjectId)) {
      throw new ApiError(403, 'You can only create tests for your assigned class, section, and subject.');
    }
  }

  const isSpecialTest = req.user.role === 'super_admin' && (!cleanSubjectId || reqSpecial === true);
  const finalFeatured = req.user.role === 'super_admin' ? isFeaturedOnHomepage !== false : false;

  const computedTotal = Array.isArray(questions) && questions.length
    ? questions.reduce((s, q) => s + Number(q.marks || 0), 0)
    : Number(totalMarks) || 100;

  if (Number(passingMarks) > computedTotal) {
    throw new ApiError(400, 'Passing marks cannot exceed total marks.');
  }
  if (new Date(endTime) <= new Date(startTime)) {
    throw new ApiError(400, 'End time must be after start time.');
  }

  const test = await OnlineTest.create({
    schoolId: req.schoolId,
    sessionId,
    classId,
    sectionId: cleanSectionId,
    subjectId: cleanSubjectId,
    isSpecialTest,
    title,
    titleHi: titleHi || '',
    description: description || '',
    instructions: instructions || 'Read all questions carefully. The test auto-submits when the timer ends.',
    assignedTeacherId: assignedTeacherId || (req.user.role === 'teacher' ? req.teacherProfile?._id : null),
    createdBy: req.user._id,
    startTime: new Date(startTime),
    endTime: new Date(endTime),
    durationMinutes: Number(durationMinutes) || 30,
    totalMarks: computedTotal,
    passingMarks: Number(passingMarks) || Math.ceil(computedTotal * 0.33),
    negativeMarking: Number(negativeMarking) || 0,
    publishMode: publishMode || 'manual',
    status: status || 'scheduled',
    isFeaturedOnHomepage: finalFeatured,
    questions: questions || [],
  });

  await logAudit({ req, action: 'ONLINE_TEST_CREATED', entityType: 'OnlineTest', entityId: test._id, details: { title: test.title, status: test.status } });
  // Only Headmaster global/featured tests create PUBLIC homepage popups
  if (req.user.role === 'super_admin' && test.isFeaturedOnHomepage && (test.status === 'published' || test.status === 'scheduled')) {
    const isLive = new Date(test.startTime) <= new Date() && new Date(test.endTime) >= new Date();
    await upsertAutoPopup({
      schoolId: req.schoolId,
      sourceKey: `online_test:${test._id}`,
      data: {
        category: isLive ? 'Online Test Available' : 'Examination Scheduled',
        title: test.title,
        titleHi: test.titleHi || '',
        description: test.instructions || test.description || 'Log in to the Student Portal to view instructions and attempt this examination.',
        priority: isLive ? 'Important' : 'Normal',
        metaInfo: `Duration: ${test.durationMinutes} mins • Total Marks: ${test.totalMarks}`,
        eventDate: test.startTime,
        actionLabel: isLive ? 'Attempt Online Test' : 'View Examination Details',
        actionLink: '/login',
        expiresAt: test.endTime,
        createdBy: req.user._id,
      },
    });
  }
  return sendSuccess(res, test, 'Online examination created.', 201);
});

export const updateOnlineTest = asyncHandler(async (req, res) => {
  const test = await OnlineTest.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!test) throw new ApiError(404, 'Online test not found.');
  if (String(test.createdBy) !== String(req.user._id)) {
    throw new ApiError(403, 'You can only modify tests created by you.');
  }
  const updates = { ...req.body };
  delete updates._id;
  delete updates.schoolId;
  if (req.user.role === 'teacher') {
    // Teachers cannot convert class-wise tests into global / homepage-featured special tests
    delete updates.isSpecialTest;
    delete updates.isFeaturedOnHomepage;
    if ('sectionId' in updates && !updates.sectionId) {
      throw new ApiError(403, 'Only the Headmaster can create global / all-sections tests.');
    }
    if ('subjectId' in updates && !updates.subjectId) {
      throw new ApiError(403, 'Only the Headmaster can create global / special tests without a subject.');
    }
  }
  if (Array.isArray(updates.questions) && updates.questions.length) {
    updates.totalMarks = updates.questions.reduce((s, q) => s + Number(q.marks || 0), 0);
  }
  Object.assign(test, updates);
  await test.save();
  await logAudit({ req, action: 'ONLINE_TEST_UPDATED', entityType: 'OnlineTest', entityId: test._id, details: { status: test.status } });
  return sendSuccess(res, test, 'Online examination updated.');
});

export const deleteOnlineTest = asyncHandler(async (req, res) => {
  const filter = { _id: req.params.id, schoolId: req.schoolId };
  if (req.user.role === 'teacher') {
    filter.createdBy = req.user._id;
  }
  const test = await OnlineTest.findOneAndDelete(filter);
  if (!test) throw new ApiError(404, 'Online test not found or you do not have permission to delete it.');
  await OnlineTestAttempt.deleteMany({ testId: test._id });
  await logAudit({ req, action: 'ONLINE_TEST_DELETED', entityType: 'OnlineTest', entityId: test._id, details: { title: test.title } });
  return sendSuccess(res, null, 'Online examination deleted.');
});

// Student: Start Test (Server enforces timing & strips answer keys!)
export const startTestAttempt = asyncHandler(async (req, res) => {
  if (req.user.role !== 'student' || !req.studentRecord) {
    throw new ApiError(403, 'Only enrolled students can attempt online examinations.');
  }
  const test = await OnlineTest.findOne({
    _id: req.params.id,
    schoolId: req.schoolId,
    status: { $in: ['scheduled', 'published'] },
  }).lean();
  if (!test) throw new ApiError(404, 'Online test not found or unavailable.');

  // Strict class/section authorization
  if (String(test.classId) !== String(req.studentRecord.classId)) {
    throw new ApiError(403, 'This examination is not assigned to your class.');
  }
  if (test.sectionId && String(test.sectionId) !== String(req.studentRecord.sectionId)) {
    throw new ApiError(403, 'This examination is not assigned to your section.');
  }

  const now = new Date();
  if (now < new Date(test.startTime)) {
    throw new ApiError(400, 'This examination has not started yet.');
  }
  if (now > new Date(test.endTime)) {
    throw new ApiError(400, 'This examination window has already closed.');
  }

  let attempt = await OnlineTestAttempt.findOne({ testId: test._id, studentId: req.studentRecord._id }).sort({ createdAt: -1 });
  if (attempt && attempt.status !== 'in_progress' && !test.allowMultipleAttempts) {
    throw new ApiError(409, 'You have already submitted this examination.');
  }

  if (!attempt || attempt.status !== 'in_progress') {
    const durationEnd = new Date(now.getTime() + test.durationMinutes * 60 * 1000);
    const hardEnd = new Date(test.endTime);
    const expiresAt = durationEnd < hardEnd ? durationEnd : hardEnd;
    attempt = await OnlineTestAttempt.create({
      schoolId: req.schoolId,
      testId: test._id,
      studentId: req.studentRecord._id,
      studentUserId: req.user._id,
      startedAt: now,
      expiresAt,
      totalMarks: test.totalMarks,
      answers: test.questions.map((q) => ({ questionId: q._id, answer: '', markedForReview: false })),
      status: 'in_progress',
    });
  }

  return sendSuccess(res, {
    attempt,
    test: stripAnswerKeys(test),
    serverNow: new Date().toISOString(),
  });
});

// Student: Auto-save progress safely during test
export const saveAttemptAnswers = asyncHandler(async (req, res) => {
  const attempt = await OnlineTestAttempt.findOne({
    _id: req.params.attemptId,
    studentId: req.studentRecord?._id,
    schoolId: req.schoolId,
  });
  if (!attempt) throw new ApiError(404, 'Attempt not found.');
  if (attempt.status !== 'in_progress') {
    throw new ApiError(400, 'This attempt has already been submitted.');
  }

  if (new Date() > new Date(attempt.expiresAt)) {
    // Auto-submit on expiry!
    const test = await OnlineTest.findById(attempt.testId).lean();
    if (Array.isArray(req.body.answers)) attempt.answers = req.body.answers;
    const { updatedAnswers, objectiveScore, needsManual } = evaluateObjectiveAnswers(test, attempt);
    attempt.answers = updatedAnswers;
    attempt.objectiveScore = objectiveScore;
    attempt.totalScore = objectiveScore;
    attempt.percentage = test.totalMarks ? round2((objectiveScore / test.totalMarks) * 100) : 0;
    attempt.needsManualEvaluation = needsManual;
    attempt.submittedAt = new Date();
    attempt.status = 'auto_submitted';
    await attempt.save();
    return sendSuccess(res, { autoSubmitted: true, status: attempt.status }, 'Time expired. Your test was auto-submitted.');
  }

  if (Array.isArray(req.body.answers)) {
    attempt.answers = req.body.answers.map((a) => ({
      questionId: a.questionId,
      answer: String(a.answer ?? ''),
      markedForReview: Boolean(a.markedForReview),
    }));
  }
  await attempt.save();
  return sendSuccess(res, { saved: true, expiresAt: attempt.expiresAt, serverNow: new Date().toISOString() });
});

// Student: Manual Submit (with automatic objective evaluation)
export const submitTestAttempt = asyncHandler(async (req, res) => {
  const attempt = await OnlineTestAttempt.findOne({
    _id: req.params.attemptId,
    studentId: req.studentRecord?._id,
    schoolId: req.schoolId,
  });
  if (!attempt) throw new ApiError(404, 'Attempt not found.');
  if (attempt.status !== 'in_progress') {
    throw new ApiError(409, 'Attempt already submitted.');
  }

  const test = await OnlineTest.findById(attempt.testId).lean();
  const school = await School.findById(req.schoolId).lean();

  if (Array.isArray(req.body.answers)) {
    attempt.answers = req.body.answers.map((a) => ({
      questionId: a.questionId,
      answer: String(a.answer ?? ''),
      markedForReview: Boolean(a.markedForReview),
    }));
  }

  const now = new Date();
  const isExpired = now > new Date(attempt.expiresAt.getTime() + 15000); // 15s network grace
  const { updatedAnswers, objectiveScore, needsManual } = evaluateObjectiveAnswers(test, attempt);
  attempt.answers = updatedAnswers;
  attempt.objectiveScore = objectiveScore;
  attempt.descriptiveScore = 0;
  attempt.totalScore = objectiveScore;
  attempt.totalMarks = test.totalMarks;
  attempt.percentage = test.totalMarks ? round2((objectiveScore / test.totalMarks) * 100) : 0;
  attempt.grade = computeGrade(attempt.percentage, school?.settings?.gradingRules);
  attempt.passed = attempt.totalScore >= test.passingMarks;
  attempt.needsManualEvaluation = needsManual;
  attempt.submittedAt = now;

  if (!needsManual && test.publishMode === 'immediate') {
    attempt.status = 'published';
  } else {
    attempt.status = isExpired ? 'auto_submitted' : 'submitted';
  }
  await attempt.save();

  await logAudit({ req, action: 'ONLINE_TEST_SUBMITTED', entityType: 'OnlineTestAttempt', entityId: attempt._id, details: { testId: test._id, status: attempt.status } });

  return sendSuccess(
    res,
    {
      attemptId: attempt._id,
      status: attempt.status,
      submittedAt: attempt.submittedAt,
      ...(attempt.status === 'published'
        ? { totalScore: attempt.totalScore, totalMarks: attempt.totalMarks, percentage: attempt.percentage, grade: attempt.grade, passed: attempt.passed }
        : {}),
    },
    attempt.status === 'published'
      ? 'Test submitted and evaluated! Result is now available.'
      : 'Test submitted successfully. Results will appear after faculty verification and publication.'
  );
});

// Admin / Teacher: View attempts for evaluation & monitoring
export const listTestAttempts = asyncHandler(async (req, res) => {
  const test = await OnlineTest.findOne({ _id: req.params.id, schoolId: req.schoolId }).lean();
  if (!test) throw new ApiError(404, 'Test not found.');
  if (String(test.createdBy) !== String(req.user._id)) {
    throw new ApiError(403, 'You can only view attempts for tests created by you.');
  }
  const attempts = await OnlineTestAttempt.find({ testId: test._id, schoolId: req.schoolId })
    .populate('studentId', 'fullName studentId rollNumber classId sectionId')
    .sort({ totalScore: -1, createdAt: -1 })
    .lean();
  return sendSuccess(res, { test, attempts });
});

// Admin / Teacher: Manual evaluation for descriptive answers
export const evaluateAttempt = asyncHandler(async (req, res) => {
  const attempt = await OnlineTestAttempt.findOne({ _id: req.params.attemptId, schoolId: req.schoolId });
  if (!attempt) throw new ApiError(404, 'Attempt not found.');
  const test = await OnlineTest.findById(attempt.testId).lean();
  if (!test || String(test.createdBy) !== String(req.user._id)) {
    throw new ApiError(403, 'You can only evaluate attempts for tests created by you.');
  }
  const school = await School.findById(req.schoolId).lean();

  let descScore = 0;
  const marksMap = req.body.questionMarks || {}; // { [questionId]: { marksAwarded, remark } }
  const qMap = new Map(test.questions.map((q) => [String(q._id), q]));

  attempt.answers = attempt.answers.map((a) => {
    const q = qMap.get(String(a.questionId));
    if (q && (q.type === 'short_answer' || q.type === 'descriptive')) {
      const entry = marksMap[String(a.questionId)];
      const awarded = entry !== undefined ? Math.min(q.marks, Math.max(0, Number(entry.marksAwarded) || 0)) : (a.marksAwarded || 0);
      descScore += awarded;
      return { ...a.toObject(), marksAwarded: awarded, evaluatorRemark: entry?.remark || '' };
    }
    return a;
  });

  attempt.descriptiveScore = round2(descScore);
  attempt.totalScore = round2(Math.min(test.totalMarks, (attempt.objectiveScore || 0) + descScore));
  attempt.percentage = test.totalMarks ? round2((attempt.totalScore / test.totalMarks) * 100) : 0;
  attempt.grade = computeGrade(attempt.percentage, school?.settings?.gradingRules);
  attempt.passed = attempt.totalScore >= test.passingMarks;
  attempt.needsManualEvaluation = false;
  attempt.status = 'evaluated';
  attempt.evaluatedBy = req.user._id;
  attempt.evaluatedAt = new Date();
  attempt.evaluationRemarks = req.body.evaluationRemarks || '';
  await attempt.save();

  await logAudit({ req, action: 'ONLINE_TEST_EVALUATED', entityType: 'OnlineTestAttempt', entityId: attempt._id, details: { totalScore: attempt.totalScore } });
  return sendSuccess(res, attempt, 'Attempt evaluated successfully.');
});

// Publish all evaluated attempts for a test (and show aggregate announcement on homepage!)
export const publishTestResults = asyncHandler(async (req, res) => {
  const test = await OnlineTest.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!test) throw new ApiError(404, 'Test not found.');
  if (String(test.createdBy) !== String(req.user._id)) {
    throw new ApiError(403, 'You can only publish results for tests created by you.');
  }

  const resUpd = await OnlineTestAttempt.updateMany(
    { testId: test._id, status: { $in: ['submitted', 'auto_submitted', 'evaluated', 'published'] } },
    { $set: { status: 'published' } }
  );
  test.resultsPublished = true;
  test.resultsPublishedAt = new Date();
  test.resultsPublishedBy = req.user._id;
  test.status = 'published';
  await test.save();

  const stuAttempts = await OnlineTestAttempt.find({ testId: test._id }).populate('studentId', 'userId parentUserId').lean();
  const userIds = stuAttempts.flatMap((a) => [a.studentId?.userId, a.studentId?.parentUserId]).filter(Boolean);
  await notifyUsers({
    schoolId: req.schoolId,
    userIds,
    title: `Online Test Results Declared: ${test.title}`,
    message: `Results for ${test.title} are now published. Log in to view your score and download the PDF report.`,
    type: 'result',
    link: '/student/online-exams',
  });

  await logAudit({ req, action: 'ONLINE_TEST_RESULTS_PUBLISHED', entityType: 'OnlineTest', entityId: test._id, details: { count: resUpd.modifiedCount } });
  // Only Headmaster global/featured tests announce results as PUBLIC homepage popups
  if (req.user.role === 'super_admin' && test.isFeaturedOnHomepage) {
    await upsertAutoPopup({
      schoolId: req.schoolId,
      sourceKey: `online_test_result:${test._id}`,
      data: {
        category: 'Examination Result Declared',
        title: `Result Declared: ${test.title}`,
        titleHi: test.titleHi ? `परिणाम घोषित: ${test.titleHi}` : '',
        description: `Results for "${test.title}" have been officially declared. Log in securely as a student or parent to check your marks and download the PDF report card.`,
        priority: 'Important',
        metaInfo: `Declared: ${new Date().toLocaleDateString('en-IN')}`,
        eventDate: new Date(),
        actionLabel: 'Check Your Result',
        actionLink: '/login',
        expiresAt: new Date(Date.now() + 14 * 86400000),
        createdBy: req.user._id,
      },
    });
  }
  return sendSuccess(res, { publishedCount: resUpd.modifiedCount }, 'Online examination results published!');
});

// Student / Parent: View published results only
export const listMyPublishedResults = asyncHandler(async (req, res) => {
  let studentIds = [];
  if (req.user.role === 'student' && req.studentRecord) {
    studentIds = [req.studentRecord._id];
  } else if (req.user.role === 'parent') {
    const kids = await Student.find({
      schoolId: req.schoolId,
      $or: [{ parentUserId: req.user._id }, { _id: { $in: req.parentProfile?.studentIds || [] } }],
    }).select('_id').lean();
    studentIds = kids.map((k) => k._id);
  }
  const attempts = await OnlineTestAttempt.find({
    schoolId: req.schoolId,
    studentId: { $in: studentIds },
    status: 'published',
  })
    .populate({ path: 'testId', select: 'title classId subjectId startTime totalMarks passingMarks', populate: [{ path: 'classId', select: 'name' }, { path: 'subjectId', select: 'name' }] })
    .populate('studentId', 'fullName studentId')
    .sort({ submittedAt: -1 })
    .lean();
  return sendSuccess(res, attempts);
});

// Download PDF Report Card for published online test attempt
export const downloadAttemptPdf = asyncHandler(async (req, res) => {
  const attempt = await OnlineTestAttempt.findOne({ _id: req.params.attemptId, schoolId: req.schoolId })
    .populate({ path: 'testId', populate: [{ path: 'classId', select: 'name' }, { path: 'subjectId', select: 'name' }] })
    .populate('studentId')
    .lean();
  if (!attempt) throw new ApiError(404, 'Result not found.');
  if ((req.user.role === 'student' || req.user.role === 'parent') && attempt.status !== 'published') {
    throw new ApiError(403, 'Result has not been published yet.');
  }
  if (req.user.role === 'student' && String(attempt.studentId?.userId) !== String(req.user._id)) {
    throw new ApiError(403, 'Access denied.');
  }
  const school = await School.findById(req.schoolId).lean();
  const doc = new PDFDocument({ size: 'A4', margin: 45 });
  const chunks = [];
  doc.on('data', (c) => chunks.push(c));
  doc.on('end', () => {
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="OnlineTestResult-${attempt.studentId?.studentId || 'student'}.pdf"`);
    res.send(Buffer.concat(chunks));
  });

  doc.rect(45, 40, 505, 68).fill('#EA580C');
  doc.fillColor('#FFFFFF').fontSize(17).font('Helvetica-Bold').text(school?.name || 'ShikshaSetu School', 55, 53, { width: 485, align: 'center' });
  doc.fontSize(10).font('Helvetica').text('ONLINE EXAMINATION RESULT CARD', 55, 80, { width: 485, align: 'center' });

  doc.fillColor('#0F172A').fontSize(12).font('Helvetica-Bold').text(attempt.testId?.title || 'Online Examination', 45, 130);
  doc.fontSize(10).font('Helvetica').fillColor('#334155');
  doc.text(`Student: ${attempt.studentId?.fullName} (${attempt.studentId?.studentId})`, 45, 155);
  doc.text(`Class: ${attempt.testId?.classId?.name || ''}   |   Subject: ${attempt.testId?.subjectId?.name || ''}`, 45, 173);
  doc.text(`Exam Date: ${attempt.testId?.startTime ? new Date(attempt.testId.startTime).toLocaleDateString('en-IN') : '-'}`, 45, 191);

  doc.rect(45, 222, 505, 90).fillAndStroke('#FFF7ED', '#FDBA74');
  doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(12);
  doc.text(`Marks Obtained: ${attempt.totalScore} / ${attempt.totalMarks}`, 65, 240);
  doc.text(`Percentage: ${attempt.percentage}%`, 310, 240);
  doc.text(`Grade: ${attempt.grade}`, 65, 268);
  doc.fillColor(attempt.passed ? '#15803D' : '#DC2626').text(`Status: ${attempt.passed ? 'PASS' : 'FAIL'}`, 310, 268);

  doc.fontSize(9).fillColor('#64748B').text(`Generated on ${new Date().toLocaleString('en-IN')} • Verified by School Administration`, 45, 760, { align: 'center', width: 505 });
  doc.end();
});
