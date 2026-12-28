import crypto from 'crypto';
import PDFDocument from 'pdfkit';
import { Student, StudentDocument, Attendance, Result, School, ParentProfile, User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess, getPagination, buildPaginationMeta } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../utils/audit.js';
import { generateStudentId, generateAdmissionNumber } from '../utils/idGenerator.js';
import { generateStudentProfilePdf } from '../utils/pdfExcel.js';
import { env } from '../config/env.js';
import { round2 } from '../utils/grading.js';
import {
  getTeacherAssignedSectionIds,
  teacherHasSectionAccess,
  isParentLinkedToStudent,
} from '../middleware/auth.js';

function assertCanReadStudent(req, student) {
  if (req.user.role === 'super_admin') return;
  if (req.user.role === 'teacher') {
    if (!teacherHasSectionAccess(req.teacherProfile, student.classId?._id || student.classId, student.sectionId?._id || student.sectionId)) {
      throw new ApiError(403, 'You are not assigned to this student\'s class/section.');
    }
    return;
  }
  if (req.user.role === 'parent') {
    if (!isParentLinkedToStudent(req.user, req.parentProfile, student)) {
      throw new ApiError(403, 'You may only access your linked child\'s records.');
    }
    return;
  }
  if (req.user.role === 'student') {
    if (!student.userId || String(student.userId) !== String(req.user._id)) {
      throw new ApiError(403, 'You may only access your own profile.');
    }
    return;
  }
  throw new ApiError(403, 'Access denied.');
}

export const listStudents = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query, 20);
  const filter = { schoolId: req.schoolId };

  if (req.user.role === 'teacher') {
    const allowedSections = getTeacherAssignedSectionIds(req.teacherProfile);
    if (!allowedSections.length) {
      return sendSuccess(res, [], 'Success', 200, buildPaginationMeta(0, page, limit));
    }
    filter.sectionId = { $in: allowedSections };
  } else if (req.user.role === 'parent') {
    filter.$or = [
      { parentUserId: req.user._id },
      { _id: { $in: req.parentProfile?.studentIds || [] } },
    ];
  } else if (req.user.role === 'student') {
    filter.userId = req.user._id;
  }

  if (req.query.classId) filter.classId = req.query.classId;
  if (req.query.sectionId) {
    if (req.user.role === 'teacher' && !teacherHasSectionAccess(req.teacherProfile, req.query.classId, req.query.sectionId)) {
      throw new ApiError(403, 'You are not assigned to this section.');
    }
    filter.sectionId = req.query.sectionId;
  }
  if (req.query.sessionId) filter.sessionId = req.query.sessionId;
  if (req.query.status) filter.status = req.query.status;
  if (req.query.stream) filter.stream = req.query.stream;
  if (req.query.search) {
    const regex = new RegExp(req.query.search.trim(), 'i');
    filter.$and = (filter.$and || []).concat([
      {
        $or: [
          { fullName: regex },
          { studentId: regex },
          { admissionNumber: regex },
          { fatherName: regex },
          { guardianPhone: regex },
        ],
      },
    ]);
  }

  const sortField = ['fullName', 'createdAt', 'studentId', 'rollNumber'].includes(req.query.sortBy)
    ? req.query.sortBy
    : 'createdAt';
  const sortDir = req.query.sortOrder === 'asc' ? 1 : -1;

  const [items, total] = await Promise.all([
    Student.find(filter)
      .populate('classId', 'name numericLevel')
      .populate('sectionId', 'name stream')
      .populate('sessionId', 'name isCurrent')
      .populate('userId', 'email mustChangePassword isActive')
      .sort({ [sortField]: sortDir })
      .skip(skip)
      .limit(limit)
      .lean(),
    Student.countDocuments(filter),
  ]);

  return sendSuccess(res, items, 'Success', 200, buildPaginationMeta(total, page, limit));
});

export const getStudent = asyncHandler(async (req, res) => {
  const student = await Student.findOne({ _id: req.params.id, schoolId: req.schoolId })
    .populate('classId', 'name numericLevel streams')
    .populate('sectionId', 'name stream')
    .populate('sessionId', 'name isCurrent')
    .populate('userId', 'email mustChangePassword isActive')
    .populate('academicHistory.classId', 'name')
    .populate('academicHistory.sectionId', 'name')
    .populate('academicHistory.sessionId', 'name')
    .lean();
  if (!student) throw new ApiError(404, 'Student not found.');
  assertCanReadStudent(req, student);

  const [documents, attendanceAgg, results] = await Promise.all([
    StudentDocument.find({
      schoolId: req.schoolId,
      $or: [
        { studentId: student._id },
        ...(student.admissionApplicationId ? [{ admissionApplicationId: student.admissionApplicationId }] : []),
      ],
    })
      .select('-storageKey')
      .lean(),
    Attendance.aggregate([
      { $match: { schoolId: req.schoolId, studentId: student._id, subjectId: null } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Result.find({
      schoolId: req.schoolId,
      studentId: student._id,
      ...(req.user.role === 'parent' || req.user.role === 'student' ? { isPublished: true } : {}),
    })
      .populate('examId', 'name examType startDate')
      .populate('sessionId', 'name')
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  const counts = Object.fromEntries(attendanceAgg.map((a) => [a._id, a.count]));
  const present = counts.Present || 0;
  const absent = counts.Absent || 0;
  const leave = counts.Leave || 0;
  const total = present + absent + leave;
  const attendanceSummary = {
    total,
    present,
    absent,
    leave,
    percentage: total > 0 ? round2((present / total) * 100) : 0,
  };

  return sendSuccess(res, { student, documents, attendanceSummary, results });
});

export const createStudent = asyncHandler(async (req, res) => {
  const {
    fullName,
    dateOfBirth,
    gender,
    fatherName,
    motherName,
    guardianName,
    guardianPhone,
    guardianEmail,
    address,
    classId,
    sectionId,
    sessionId,
    stream,
    rollNumber,
    category,
    bloodGroup,
    previousSchool,
    previousClass,
    parentUserId,
  } = req.body;

  if (req.user.role === 'teacher' && !teacherHasSectionAccess(req.teacherProfile, classId, sectionId)) {
    throw new ApiError(403, 'You can only add students to your assigned classes/sections.');
  }

  const studentId = await generateStudentId(req.schoolId);
  const admissionNumber = await generateAdmissionNumber(req.schoolId);

  const student = await Student.create({
    schoolId: req.schoolId,
    studentId,
    admissionNumber,
    fullName,
    dateOfBirth,
    gender,
    fatherName,
    motherName,
    guardianName: guardianName || fatherName,
    guardianPhone,
    guardianEmail: guardianEmail || '',
    address,
    classId,
    sectionId,
    sessionId,
    stream: stream || 'General',
    rollNumber: rollNumber || '',
    category: category || 'General',
    bloodGroup: bloodGroup || '',
    previousSchool: previousSchool || '',
    previousClass: previousClass || '',
    parentUserId: parentUserId || null,
    academicHistory: [
      { sessionId, classId, sectionId, stream: stream || 'General', rollNumber: rollNumber || '', status: 'enrolled' },
    ],
    timeline: [{ action: 'Student Enrolled', note: `Added directly with ID ${studentId}`, actorId: req.user._id }],
  });

  if (parentUserId) {
    await ParentProfile.findOneAndUpdate(
      { userId: parentUserId, schoolId: req.schoolId },
      { $addToSet: { studentIds: student._id } }
    );
  }

  await logAudit({ req, action: 'STUDENT_CREATED', entityType: 'Student', entityId: student._id, details: { studentId, fullName } });
  return sendSuccess(res, student, 'Student created successfully.', 201);
});

export const updateStudent = asyncHandler(async (req, res) => {
  const student = await Student.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!student) throw new ApiError(404, 'Student not found.');
  if (req.user.role === 'teacher' && !teacherHasSectionAccess(req.teacherProfile, student.classId, student.sectionId)) {
    throw new ApiError(403, 'Not authorized to update this student.');
  }

  const allowed =
    req.user.role === 'super_admin'
      ? [
          'fullName', 'dateOfBirth', 'gender', 'fatherName', 'motherName', 'guardianName',
          'guardianPhone', 'guardianEmail', 'address', 'bloodGroup', 'category', 'classId',
          'sectionId', 'sessionId', 'stream', 'rollNumber', 'previousSchool', 'previousClass',
          'status', 'leavingDate', 'leavingReason', 'verified', 'parentUserId',
        ]
      : ['fullName', 'guardianPhone', 'guardianEmail', 'address', 'bloodGroup', 'rollNumber', 'verified'];

  for (const field of allowed) {
    if (req.body[field] !== undefined) student[field] = req.body[field];
  }
  student.timeline.push({
    action: req.body.status === 'archived' ? 'Archived' : req.body.status === 'transferred' ? 'Transferred' : 'Profile Updated',
    note: `Updated by ${req.user.name} (${req.user.role})`,
    actorId: req.user._id,
  });
  await student.save();

  await logAudit({ req, action: 'STUDENT_UPDATED', entityType: 'Student', entityId: student._id, details: { fields: Object.keys(req.body) } });
  return sendSuccess(res, student, 'Student record updated.');
});

export const downloadStudentPdf = asyncHandler(async (req, res) => {
  const student = await Student.findOne({ _id: req.params.id, schoolId: req.schoolId })
    .populate('classId', 'name')
    .populate('sectionId', 'name')
    .populate('sessionId', 'name')
    .lean();
  if (!student) throw new ApiError(404, 'Student not found.');
  assertCanReadStudent(req, student);

  const [school, attendanceAgg, results] = await Promise.all([
    School.findById(req.schoolId).lean(),
    Attendance.aggregate([
      { $match: { schoolId: req.schoolId, studentId: student._id, subjectId: null } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Result.find({ schoolId: req.schoolId, studentId: student._id, isPublished: true })
      .populate('examId', 'name')
      .lean(),
  ]);

  const counts = Object.fromEntries(attendanceAgg.map((a) => [a._id, a.count]));
  const present = counts.Present || 0;
  const absent = counts.Absent || 0;
  const leave = counts.Leave || 0;
  const total = present + absent + leave;
  const buffer = await generateStudentProfilePdf({
    school,
    student,
    attendanceSummary: { total, present, absent, leave, percentage: total ? round2((present / total) * 100) : 0 },
    results,
  });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${student.studentId}-profile.pdf"`);
  return res.send(buffer);
});

export const issueStudentCredentials = asyncHandler(async (req, res) => {
  const student = await Student.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!student) throw new ApiError(404, 'Student not found.');

  const defaultEmail = `${student.studentId.toLowerCase()}@student.shikshasetu.edu`;
  const email = String(req.body.email || defaultEmail).trim().toLowerCase();
  if (!email.includes('@')) throw new ApiError(400, 'Please enter a valid login email address.');

  const rawTempPassword =
    req.body.temporaryPassword && String(req.body.temporaryPassword).trim().length >= 8
      ? String(req.body.temporaryPassword).trim()
      : `Stu@${crypto.randomBytes(3).toString('hex').toUpperCase()}9`;

  const passwordHash = await User.hashPassword(rawTempPassword);
  const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000); // 72 hours validity

  let loginUser = student.userId ? await User.findById(student.userId) : null;

  if (loginUser) {
    // Check email collision with another user
    const clash = await User.findOne({ schoolId: req.schoolId, email, _id: { $ne: loginUser._id } }).lean();
    if (clash) throw new ApiError(409, 'This email is already used by another account.');
    loginUser.email = email;
    loginUser.passwordHash = passwordHash;
    loginUser.mustChangePassword = true;
    loginUser.tempPasswordExpiresAt = expiresAt;
    loginUser.isActive = true;
    await loginUser.save();
  } else {
    const clash = await User.findOne({ schoolId: req.schoolId, email }).lean();
    if (clash) throw new ApiError(409, 'This email is already used by another account.');
    loginUser = await User.create({
      schoolId: req.schoolId,
      name: student.fullName,
      email,
      phone: student.guardianPhone || '',
      passwordHash,
      role: 'student',
      mustChangePassword: true,
      tempPasswordExpiresAt: expiresAt,
      isActive: true,
    });
    student.userId = loginUser._id;
    student.timeline.push({
      action: 'Student Login Issued',
      note: `Portal login created by ${req.user.name} (${email})`,
      actorId: req.user._id,
    });
    await student.save();
  }

  await logAudit({
    req,
    action: 'STUDENT_CREDENTIALS_ISSUED',
    entityType: 'Student',
    entityId: student._id,
    details: { studentId: student.studentId, email, reset: Boolean(req.body.email) },
  });

  // Returned ONCE so Headmaster can hand credentials to student/parent; never stored in plaintext!
  return sendSuccess(
    res,
    {
      email,
      temporaryPassword: rawTempPassword,
      mustChangePassword: true,
      expiresAt,
      note: 'Share these credentials securely. The student must change this temporary password on first login.',
    },
    'Student login credentials generated successfully.',
    201
  );
});

export const autoAssignRollNumbers = asyncHandler(async (req, res) => {
  const { classId, sectionId, prefix = '', padDigits = 0, sortBy = 'name' } = req.body;
  const filter = { schoolId: req.schoolId, status: 'active' };
  if (classId) filter.classId = classId;
  if (sectionId) filter.sectionId = sectionId;

  const students = await Student.find(filter).sort({ classId: 1, sectionId: 1, ...(sortBy === 'studentId' ? { studentId: 1 } : { fullName: 1 }) });
  if (students.length === 0) {
    throw new ApiError(404, 'No active students found for selected class/section.');
  }

  // Group by classId + sectionId so each section starts at 1
  const counters = new Map();
  let updatedCount = 0;
  for (const stu of students) {
    const key = `${stu.classId}:${stu.sectionId}`;
    const next = (counters.get(key) || 0) + 1;
    counters.set(key, next);
    const numStr = padDigits > 0 ? String(next).padStart(Number(padDigits), '0') : String(next);
    stu.rollNumber = `${prefix}${numStr}`;
    stu.timeline.push({
      action: 'Roll Number Assigned',
      note: `Auto-assigned Roll No: ${stu.rollNumber}`,
      actorId: req.user._id,
    });
    await stu.save();
    updatedCount += 1;
  }

  await logAudit({
    req,
    action: 'ROLL_NUMBERS_AUTO_ASSIGNED',
    entityType: 'Student',
    details: { classId: classId || 'all', sectionId: sectionId || 'all', updatedCount },
  });

  return sendSuccess(res, { updatedCount, groups: counters.size }, `Assigned roll numbers to ${updatedCount} student(s).`);
});

export const downloadCredentialsSlipPdf = asyncHandler(async (req, res) => {
  const { studentName, studentId, admissionNumber, className, sectionName, rollNumber, email, temporaryPassword } = req.body;
  if (!email || !temporaryPassword) {
    throw new ApiError(400, 'Login email and temporary password are required to print the slip.');
  }
  const school = await School.findById(req.schoolId).lean();
  const portalUrl = `${env.corsOrigin.split(',')[0].trim().replace(/\/+$/, '')}/login`;

  const buf = await new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 36 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Outer frame
    doc.roundedRect(36, 42, 523, 380, 10).lineWidth(1.5).strokeColor('#0F2A4A').stroke();
    // Header band
    doc.rect(36, 42, 523, 68).fill('#0F2A4A');
    doc.rect(36, 108, 523, 5).fill('#EA580C');
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(16).text(school?.name || 'ShikshaSetu School', 50, 56, { width: 495, align: 'center' });
    doc.fillColor('#FED7AA').font('Helvetica-Bold').fontSize(9.5).text('STUDENT PORTAL REGISTRATION & LOGIN CREDENTIALS SLIP', 50, 82, { width: 495, align: 'center' });

    // Student details grid
    let y = 132;
    const rows = [
      ['Student Name', studentName || '-'],
      ['Student ID / Admission No', `${studentId || '-'}  /  ${admissionNumber || '-'}`],
      ['Class & Section', `${className || '-'} ${sectionName ? `- Section ${sectionName}` : ''}`],
      ['Roll Number', rollNumber || '-'],
    ];
    rows.forEach(([k, v], i) => {
      doc.rect(56, y, 483, 24).fillAndStroke(i % 2 === 0 ? '#FFFFFF' : '#F8FAFC', '#E2E8F0');
      doc.fillColor('#64748B').font('Helvetica-Bold').fontSize(9).text(k, 68, y + 7, { width: 160 });
      doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(9.5).text(String(v), 235, y + 7, { width: 290 });
      y += 24;
    });

    // Highlighted Login Box
    y += 18;
    doc.roundedRect(56, y, 483, 86, 8).fillAndStroke('#FFF7ED', '#F97316');
    doc.fillColor('#EA580C').font('Helvetica-Bold').fontSize(9.5).text('CONFIDENTIAL LOGIN DETAILS (CHANGE PASSWORD ON FIRST LOGIN)', 70, y + 12, { width: 455 });
    doc.fillColor('#0F2A4A').font('Helvetica-Bold').fontSize(10).text('Portal URL:', 70, y + 32, { width: 110 });
    doc.font('Helvetica').text(portalUrl, 185, y + 32, { width: 340 });
    doc.font('Helvetica-Bold').text('Login ID (Email):', 70, y + 50, { width: 110 });
    doc.font('Helvetica-Bold').fillColor('#0F2A4A').text(email, 185, y + 50, { width: 340 });
    doc.font('Helvetica-Bold').fillColor('#0F2A4A').text('Temp Password:', 70, y + 68, { width: 110 });
    doc.font('Helvetica-Bold').fillColor('#EA580C').fontSize(11).text(temporaryPassword, 185, y + 67, { width: 340 });

    // Instructions
    y += 104;
    doc.fillColor('#475569').font('Helvetica').fontSize(8.5).text(
      '1. Visit the Portal URL above and log in using your Login ID and Temporary Password.\n' +
        '2. You will be prompted to set a new private password immediately on first login.\n' +
        '3. Keep this slip confidential. Generated on ' + new Date().toLocaleString('en-IN') + '.',
      56,
      y,
      { width: 483, lineGap: 3 }
    );

    doc.end();
  });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="LoginSlip_${studentId || 'Student'}.pdf"`);
  return res.send(buf);
});
