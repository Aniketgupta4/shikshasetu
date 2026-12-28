import crypto from 'crypto';
import {
  AdmissionApplication,
  StudentDocument,
  Student,
  Section,
  School,
  ClassModel,
  ParentProfile,
  User,
} from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess, getPagination, buildPaginationMeta } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../utils/audit.js';
import { notifyRole, notifyUsers } from '../utils/notify.js';
import { generateApplicationId, generateStudentId, generateAdmissionNumber } from '../utils/idGenerator.js';
import { getActiveAdmissionWindowForSchool } from './admissionSessionController.js';

export const createAdmission = asyncHandler(async (req, res) => {
  const school = req.user
    ? await School.findById(req.schoolId).lean()
    : await School.findOne({ isActive: true }).lean();
  if (!school) throw new ApiError(404, 'Active school not found.');

  // Enforce server-side seasonal admission window (never blocks existing applications!)
  const win = await getActiveAdmissionWindowForSchool(school);
  if (!win.canSubmitNew) {
    const reasonMap = {
      Upcoming: `Admissions for session ${win.sessionName || ''} have not opened yet.`,
      Closed: `Admissions are currently closed${win.sessionName ? ` for session ${win.sessionName}` : ''}.`,
      'Under Review': `New admissions are paused while submitted applications are under review.`,
      Completed: `Admissions for session ${win.sessionName || ''} have been completed.`,
    };
    throw new ApiError(403, reasonMap[win.status] || 'Online admissions are currently closed.');
  }

  const requestedClass = await ClassModel.findOne({ _id: req.body.requestedClassId, schoolId: school._id }).lean();
  if (!requestedClass) throw new ApiError(404, 'Requested class not found.');

  // Check per-class eligibility if configured in the seasonal admission session
  if (win.configured && win.eligibleClasses?.length > 0) {
    const rule = win.eligibleClasses.find(
      (c) =>
        (c.classId && String(c.classId) === String(requestedClass._id)) ||
        c.numericLevel === requestedClass.numericLevel
    );
    if (rule && rule.enabled === false) {
      throw new ApiError(400, `Admissions for ${requestedClass.name} are not open in session ${win.sessionName}.`);
    }
  }

  // Prevent duplicate submission for same student, DOB, session, and mobile
  const dob = new Date(req.body.dateOfBirth);
  const dup = await AdmissionApplication.findOne({
    schoolId: school._id,
    sessionId: req.body.sessionId,
    studentName: { $regex: `^${req.body.studentName.trim()}$`, $options: 'i' },
    mobileNumber: req.body.mobileNumber.trim(),
    dateOfBirth: dob,
    status: { $nin: ['Rejected'] },
  }).lean();
  if (dup) {
    throw new ApiError(
      409,
      `A similar admission application (${dup.applicationId}) already exists for this student in the selected session.`
    );
  }

  const status = req.body.status === 'Draft' ? 'Draft' : 'Submitted';
  const applicationId = await generateApplicationId(school._id);

  const application = await AdmissionApplication.create({
    ...req.body,
    schoolId: school._id,
    applicationId,
    parentUserId: req.user?.role === 'parent' ? req.user._id : null,
    dateOfBirth: dob,
    stream: req.body.stream || (requestedClass.numericLevel >= 11 ? 'Science' : 'General'),
    trackingToken: crypto.randomBytes(16).toString('hex'),
    status,
    submittedAt: status === 'Submitted' ? new Date() : null,
    history: [
      {
        status,
        remarks: status === 'Draft' ? 'Application saved as draft' : 'Application submitted online',
        changedBy: req.user?._id || null,
        changedByName: req.user?.name || req.body.fatherName || 'Applicant',
      },
    ],
  });

  if (status === 'Submitted') {
    await notifyRole({
      schoolId: school._id,
      role: 'super_admin',
      title: `New Admission Application: ${application.applicationId}`,
      message: `${application.studentName} applied for ${requestedClass.name}${application.stream !== 'General' ? ` (${application.stream})` : ''}.`,
      type: 'admission',
      link: `/admin/admissions/${application._id}`,
    });
  }

  await logAudit({
    req,
    schoolId: school._id,
    action: 'ADMISSION_CREATED',
    entityType: 'AdmissionApplication',
    entityId: application._id,
    details: { applicationId, status, studentName: application.studentName },
  });

  return sendSuccess(res, application, `Application ${status === 'Draft' ? 'saved as draft' : 'submitted'} successfully.`, 201);
});

export const listAdmissions = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query, 20);
  const filter = { schoolId: req.schoolId };

  if (req.user.role === 'parent') {
    filter.parentUserId = req.user._id;
  } else if (req.user.role !== 'super_admin' && req.user.role !== 'teacher') {
    throw new ApiError(403, 'Access denied.');
  }

  if (req.query.status) filter.status = req.query.status;
  if (req.query.classId) filter.requestedClassId = req.query.classId;
  if (req.query.sessionId) filter.sessionId = req.query.sessionId;
  if (req.query.search) {
    const r = new RegExp(req.query.search.trim(), 'i');
    filter.$or = [{ studentName: r }, { applicationId: r }, { mobileNumber: r }, { fatherName: r }];
  }
  if (req.query.fromDate || req.query.toDate) {
    filter.createdAt = {};
    if (req.query.fromDate) filter.createdAt.$gte = new Date(req.query.fromDate);
    if (req.query.toDate) filter.createdAt.$lte = new Date(`${req.query.toDate}T23:59:59.999Z`);
  }

  const [items, total, statsAgg] = await Promise.all([
    AdmissionApplication.find(filter)
      .populate('requestedClassId', 'name numericLevel')
      .populate('sessionId', 'name')
      .populate('enrolledStudentId', 'studentId admissionNumber')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    AdmissionApplication.countDocuments(filter),
    AdmissionApplication.aggregate([
      { $match: req.user.role === 'parent' ? { schoolId: req.schoolId, parentUserId: req.user._id } : { schoolId: req.schoolId } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
  ]);

  const byStatus = Object.fromEntries(statsAgg.map((s) => [s._id, s.count]));
  const appIds = items.map((a) => a._id);
  const docAgg = appIds.length
    ? await StudentDocument.aggregate([
        { $match: { schoolId: req.schoolId, admissionApplicationId: { $in: appIds } } },
        {
          $group: {
            _id: '$admissionApplicationId',
            total: { $sum: 1 },
            pending: { $sum: { $cond: [{ $eq: ['$verificationStatus', 'Pending'] }, 1, 0] } },
            verified: { $sum: { $cond: [{ $eq: ['$verificationStatus', 'Verified'] }, 1, 0] } },
          },
        },
      ])
    : [];
  const docMap = new Map(docAgg.map((d) => [String(d._id), d]));
  const enrichedItems = items.map((a) => ({
    ...a,
    documentCounts: docMap.get(String(a._id)) || { total: 0, pending: 0, verified: 0 },
  }));

  const stats = {
    total: Object.values(byStatus).reduce((a, b) => a + b, 0),
    newSubmitted: byStatus.Submitted || 0,
    pendingVerification: (byStatus.Submitted || 0) + (byStatus['Under Review'] || 0),
    documentsPending: byStatus['Documents Pending'] || 0,
    correctionRequested: byStatus['Correction Requested'] || 0,
    approved: byStatus.Approved || 0,
    rejected: byStatus.Rejected || 0,
    enrolled: byStatus.Enrolled || 0,
  };

  return sendSuccess(res, { items: enrichedItems, stats }, 'Success', 200, buildPaginationMeta(total, page, limit));
});

export const getAdmission = asyncHandler(async (req, res) => {
  const app = await AdmissionApplication.findOne({ _id: req.params.id, schoolId: req.schoolId })
    .populate('requestedClassId', 'name numericLevel streams')
    .populate('sessionId', 'name')
    .populate('enrolledStudentId', 'studentId admissionNumber classId sectionId')
    .populate('reviewedBy', 'name role')
    .lean();
  if (!app) throw new ApiError(404, 'Admission application not found.');

  if (req.user.role === 'parent' && String(app.parentUserId) !== String(req.user._id)) {
    throw new ApiError(403, 'You may only view your own admission applications.');
  }

  const documents = await StudentDocument.find({ schoolId: req.schoolId, admissionApplicationId: app._id })
    .select('-storageKey')
    .sort({ createdAt: -1 })
    .lean();

  return sendSuccess(res, { application: app, documents });
});

export const updateAdmissionByParent = asyncHandler(async (req, res) => {
  const app = await AdmissionApplication.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!app) throw new ApiError(404, 'Application not found.');
  if (req.user.role === 'parent' && String(app.parentUserId) !== String(req.user._id)) {
    throw new ApiError(403, 'Not authorized to edit this application.');
  }
  if (!['Draft', 'Correction Requested', 'Documents Pending'].includes(app.status)) {
    throw new ApiError(400, `Cannot modify application in "${app.status}" status.`);
  }

  const editable = [
    'studentName', 'dateOfBirth', 'gender', 'category', 'fatherName', 'motherName',
    'guardianName', 'mobileNumber', 'email', 'address', 'previousSchool', 'previousClass',
    'previousExamDetails', 'previousPercentage', 'stream', 'requestedClassId',
  ];
  for (const field of editable) {
    if (req.body[field] !== undefined) app[field] = req.body[field];
  }

  if (req.body.resubmit !== false) {
    app.status = 'Submitted';
    app.submittedAt = new Date();
    app.correctionMessage = '';
    app.history.push({
      status: 'Submitted',
      remarks: 'Updated and resubmitted by parent/guardian',
      changedBy: req.user._id,
      changedByName: req.user.name,
    });
    await notifyRole({
      schoolId: req.schoolId,
      role: 'super_admin',
      title: `Admission Resubmitted: ${app.applicationId}`,
      message: `${app.studentName}'s application has been updated and resubmitted for review.`,
      type: 'admission',
      link: `/admin/admissions/${app._id}`,
    });
  }
  await app.save();
  return sendSuccess(res, app, 'Application updated successfully.');
});

export const updateAdmissionStatus = asyncHandler(async (req, res) => {
  const { status, remarks, correctionMessage } = req.body;
  const app = await AdmissionApplication.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!app) throw new ApiError(404, 'Application not found.');
  if (app.status === 'Enrolled') {
    throw new ApiError(400, 'Enrolled applications cannot be changed back.');
  }

  app.status = status;
  app.remarks = remarks ?? app.remarks;
  app.correctionMessage = status === 'Correction Requested' ? (correctionMessage || remarks || '') : '';
  app.reviewedBy = req.user._id;
  app.reviewedAt = new Date();
  app.history.push({
    status,
    remarks: correctionMessage || remarks || `Status updated to ${status}`,
    changedBy: req.user._id,
    changedByName: req.user.name,
  });
  await app.save();

  if (app.parentUserId) {
    await notifyUsers({
      schoolId: req.schoolId,
      userIds: [app.parentUserId],
      title: `Admission ${status}: ${app.applicationId}`,
      message: correctionMessage || remarks || `Your application for ${app.studentName} is now ${status}.`,
      type: 'admission',
      link: `/parent/applications`,
    });
  }

  await logAudit({
    req,
    action: `ADMISSION_${status.toUpperCase().replace(/\s+/g, '_')}`,
    entityType: 'AdmissionApplication',
    entityId: app._id,
    details: { applicationId: app.applicationId, status, remarks },
  });

  return sendSuccess(res, app, `Application marked as ${status}.`);
});

export const enrollAdmission = asyncHandler(async (req, res) => {
  const { sectionId, rollNumber, approveFirst } = req.body;
  const app = await AdmissionApplication.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!app) throw new ApiError(404, 'Application not found.');
  if (app.enrolledStudentId) {
    throw new ApiError(409, 'This application has already been enrolled.');
  }
  if (app.status !== 'Approved' && approveFirst !== true) {
    throw new ApiError(400, 'Only Approved admission applications can be converted into enrolled students.');
  }

  // If 1-click Approve & Register is used, record approval first
  if (app.status !== 'Approved' && approveFirst === true) {
    app.status = 'Approved';
    app.reviewedBy = req.user._id;
    app.reviewedAt = new Date();
    app.history.push({
      status: 'Approved',
      remarks: req.body.remarks || 'Approved for immediate registration & enrollment',
      changedBy: req.user._id,
      changedByName: req.user.name,
    });
  }

  // Pick requested section OR automatically pick first available section of requested class
  const section = sectionId
    ? await Section.findOne({ _id: sectionId, schoolId: req.schoolId, classId: app.requestedClassId })
    : await Section.findOne({ schoolId: req.schoolId, classId: app.requestedClassId }).sort({ name: 1 });
  if (!section) throw new ApiError(404, 'No section found for the requested class. Please create a section first.');

  const classDoc = await ClassModel.findById(app.requestedClassId).select('name').lean();
  const studentId = await generateStudentId(req.schoolId);
  const admissionNumber = await generateAdmissionNumber(req.schoolId);

  // Auto-assign next sequential Roll Number if left blank
  let finalRoll = String(rollNumber || '').trim();
  if (!finalRoll) {
    const existingRolls = await Student.find({
      schoolId: req.schoolId,
      classId: app.requestedClassId,
      sectionId: section._id,
      sessionId: app.sessionId,
      status: 'active',
    })
      .select('rollNumber')
      .lean();
    let maxRoll = 0;
    for (const r of existingRolls) {
      const n = parseInt(String(r.rollNumber || '').replace(/\D/g, ''), 10);
      if (!Number.isNaN(n) && n > maxRoll) maxRoll = n;
    }
    finalRoll = String(maxRoll + 1);
  }

  // ALWAYS auto-create Student Login ID & Temporary Password (never requires email!)
  const loginEmail = `${studentId.toLowerCase()}@student.shikshasetu.edu`;
  const temporaryPassword = `SS@${crypto.randomBytes(3).toString('hex').toUpperCase()}9`;
  let studentUserId = null;
  let credentials = null;

  const existingLogin = await User.findOne({ email: loginEmail });
  if (!existingLogin) {
    const passwordHash = await User.hashPassword(temporaryPassword);
    const stuUser = await User.create({
      schoolId: req.schoolId,
      name: app.studentName,
      email: loginEmail,
      phone: app.mobileNumber,
      passwordHash,
      role: 'student',
      mustChangePassword: true,
      tempPasswordExpiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000),
    });
    studentUserId = stuUser._id;
    credentials = {
      email: loginEmail,
      temporaryPassword,
      studentId,
      admissionNumber,
      studentName: app.studentName,
      className: classDoc?.name || '',
      sectionName: section.name,
      rollNumber: finalRoll,
      guardianPhone: app.mobileNumber,
    };
  }

  const student = await Student.create({
    schoolId: req.schoolId,
    userId: studentUserId,
    parentUserId: app.parentUserId || null,
    studentId,
    admissionNumber,
    admissionApplicationId: app._id,
    fullName: app.studentName,
    dateOfBirth: app.dateOfBirth,
    gender: app.gender,
    category: app.category || 'General',
    fatherName: app.fatherName,
    motherName: app.motherName,
    guardianName: app.guardianName || app.fatherName,
    guardianPhone: app.mobileNumber,
    guardianEmail: app.email || '',
    address: app.address,
    classId: app.requestedClassId,
    sectionId: section._id,
    sessionId: app.sessionId,
    stream: app.stream || section.stream || 'General',
    rollNumber: finalRoll,
    previousSchool: app.previousSchool,
    previousClass: app.previousClass,
    verified: true,
    verificationToken: crypto.randomBytes(16).toString('hex'),
    academicHistory: [
      {
        sessionId: app.sessionId,
        classId: app.requestedClassId,
        sectionId: section._id,
        stream: app.stream || 'General',
        rollNumber: finalRoll,
        status: 'enrolled',
      },
    ],
    timeline: [
      {
        action: 'Enrolled from Online Admission',
        note: `Application ${app.applicationId} approved & enrolled into Section ${section.name} (Roll No: ${finalRoll})`,
        actorId: req.user._id,
      },
    ],
  });

  // Link uploaded admission documents to the new student record
  await StudentDocument.updateMany(
    { admissionApplicationId: app._id, schoolId: req.schoolId },
    { $set: { studentId: student._id } }
  );

  // Link student to parent profile
  if (app.parentUserId) {
    await ParentProfile.findOneAndUpdate(
      { userId: app.parentUserId, schoolId: req.schoolId },
      { $addToSet: { studentIds: student._id } }
    );
    await notifyUsers({
      schoolId: req.schoolId,
      userIds: [app.parentUserId],
      title: `Admission Confirmed & Enrolled!`,
      message: `${app.studentName} is officially enrolled. Student ID: ${studentId}, Roll No: ${finalRoll}, Admission No: ${admissionNumber}.`,
      type: 'admission',
      link: `/parent/child-profile`,
    });
  }

  app.status = 'Enrolled';
  app.enrolledStudentId = student._id;
  app.assignedSectionId = section._id;
  app.history.push({
    status: 'Enrolled',
    remarks: `Converted to Student ${studentId} (Section ${section.name}, Roll No: ${finalRoll})`,
    changedBy: req.user._id,
    changedByName: req.user.name,
  });
  await app.save();

  await logAudit({
    req,
    action: 'ADMISSION_ENROLLED',
    entityType: 'AdmissionApplication',
    entityId: app._id,
    details: { applicationId: app.applicationId, studentId, admissionNumber, sectionId: section._id, rollNumber: finalRoll },
  });

  return sendSuccess(
    res,
    { application: app, student, credentials },
    `Student registered! ID: ${studentId} • Roll No: ${finalRoll}`,
    201
  );
});
