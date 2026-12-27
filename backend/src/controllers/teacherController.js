import crypto from 'crypto';
import { User, TeacherProfile, Section, Student, ClassModel, AcademicSession } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../utils/audit.js';
import { generateEmployeeId } from '../utils/idGenerator.js';
import { sendEmail } from '../utils/mailer.js';
import { env } from '../config/env.js';

export const listTeachers = asyncHandler(async (req, res) => {
  const filter = { schoolId: req.schoolId };
  if (req.query.isActive !== undefined && req.query.isActive !== '') {
    filter.isActive = req.query.isActive === 'true';
  }
  const teachers = await TeacherProfile.find(filter)
    .populate('userId', 'name email phone isActive lastLoginAt')
    .populate('assignments.classId', 'name numericLevel')
    .populate('assignments.sectionId', 'name stream')
    .populate('assignments.subjectId', 'name code')
    .populate('assignments.sessionId', 'name')
    .sort({ createdAt: -1 })
    .lean();

  // Compute assigned student count per teacher
  const results = await Promise.all(
    teachers.map(async (t) => {
      const sectionIds = [...new Set((t.assignments || []).map((a) => a.sectionId?._id).filter(Boolean))];
      const assignedStudentCount = sectionIds.length
        ? await Student.countDocuments({ schoolId: req.schoolId, sectionId: { $in: sectionIds }, status: 'active' })
        : 0;
      if (req.query.search) {
        const q = req.query.search.toLowerCase();
        const hay = `${t.userId?.name || ''} ${t.userId?.email || ''} ${t.employeeId} ${t.department}`.toLowerCase();
        if (!hay.includes(q)) return null;
      }
      return { ...t, assignedStudentCount, workloadCount: (t.assignments || []).length };
    })
  );

  return sendSuccess(res, results.filter(Boolean));
});

export const getTeacher = asyncHandler(async (req, res) => {
  const teacher = await TeacherProfile.findOne({ _id: req.params.id, schoolId: req.schoolId })
    .populate('userId', 'name email phone isActive lastLoginAt')
    .populate('assignments.classId', 'name numericLevel')
    .populate('assignments.sectionId', 'name stream')
    .populate('assignments.subjectId', 'name code')
    .populate('assignments.sessionId', 'name')
    .lean();
  if (!teacher) throw new ApiError(404, 'Teacher not found.');
  return sendSuccess(res, teacher);
});

export const createTeacher = asyncHandler(async (req, res) => {
  const {
    name,
    email,
    phone,
    password,
    designation,
    designationHi,
    department,
    qualification,
    experienceYears,
    gender,
    specialization,
    bio,
    address,
  } = req.body;

  if (!name || !email) throw new ApiError(400, 'Name and email are required.');
  const existing = await User.findOne({ schoolId: req.schoolId, email: email.toLowerCase() });
  if (existing) throw new ApiError(409, 'A user with this email already exists.');

  const generatedPassword = password || `Shiksha@${crypto.randomInt(1000, 9999)}`;
  const passwordHash = await User.hashPassword(generatedPassword);
  const tempPasswordExpiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000); // 72h expiry
  const user = await User.create({
    schoolId: req.schoolId,
    name,
    email: email.toLowerCase(),
    phone: phone || '',
    passwordHash,
    role: 'teacher',
    isActive: true,
    mustChangePassword: true,
    tempPasswordExpiresAt,
  });

  const employeeId = await generateEmployeeId(req.schoolId);
  const profile = await TeacherProfile.create({
    schoolId: req.schoolId,
    userId: user._id,
    employeeId,
    designation: designation || 'Assistant Teacher',
    designationHi: designationHi || 'सहायक शिक्षक',
    department: department || 'General',
    qualification: qualification || '',
    experienceYears: Number(experienceYears) || 0,
    gender: gender || 'Male',
    specialization: specialization || '',
    bio: bio || '',
    address: address || '',
  });

  const loginUrl = `${(env.corsOrigin.split(',')[0] || 'http://localhost:5173').trim()}/login`;
  const emailStatus = await sendEmail({
    to: user.email,
    subject: 'Welcome to ShikshaSetu — Your Faculty Account Credentials',
    text: `Hello ${user.name}, your ShikshaSetu faculty account (${employeeId}) is ready. Email: ${user.email}, Temporary Password: ${generatedPassword} (expires in 72 hours). Login at ${loginUrl} and change your password on first login.`,
    html: `<p>Hello <strong>${user.name}</strong>,</p><p>Your faculty account has been created by the Headmaster.</p><p><strong>Employee ID:</strong> ${employeeId}<br/><strong>Email:</strong> ${user.email}<br/><strong>Temporary Password:</strong> ${generatedPassword} (expires in 72 hours)</p><p><a href="${loginUrl}" style="background:#EA580C;color:#fff;padding:10px 20px;border-radius:8px;text-decoration:none;font-weight:bold;">Login &amp; Set Password</a></p>`,
  });

  await logAudit({
    req,
    action: 'TEACHER_CREATED',
    entityType: 'TeacherProfile',
    entityId: profile._id,
    details: { name, email, employeeId, emailSent: emailStatus.sent },
  });

  return sendSuccess(
    res,
    {
      teacher: { ...profile.toObject(), userId: { _id: user._id, name: user.name, email: user.email, phone: user.phone, isActive: user.isActive } },
      temporaryPassword: generatedPassword,
      tempPasswordExpiresAt,
      emailStatus,
    },
    emailStatus.sent
      ? 'Faculty account created and credentials emailed.'
      : 'Faculty account created. Email service (SMTP) is not configured — share temporary credentials securely.',
    201
  );
});

export const updateTeacher = asyncHandler(async (req, res) => {
  const teacher = await TeacherProfile.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!teacher) throw new ApiError(404, 'Teacher not found.');

  const profileFields = ['designation', 'designationHi', 'department', 'qualification', 'experienceYears', 'gender', 'specialization', 'bio', 'address', 'isPublicVisible', 'isActive'];
  for (const f of profileFields) {
    if (req.body[f] !== undefined) teacher[f] = req.body[f];
  }
  await teacher.save();

  const userUpdate = {};
  if (req.body.name !== undefined) userUpdate.name = req.body.name;
  if (req.body.phone !== undefined) userUpdate.phone = req.body.phone;
  if (req.body.isActive !== undefined) userUpdate.isActive = req.body.isActive;
  if (Object.keys(userUpdate).length) {
    await User.findByIdAndUpdate(teacher.userId, userUpdate);
  }

  await logAudit({
    req,
    action: 'TEACHER_UPDATED',
    entityType: 'TeacherProfile',
    entityId: teacher._id,
    details: { updated: Object.keys(req.body) },
  });
  return sendSuccess(res, teacher, 'Teacher updated.');
});

export const updateTeacherAssignments = asyncHandler(async (req, res) => {
  const teacher = await TeacherProfile.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!teacher) throw new ApiError(404, 'Teacher not found.');

  const { assignments } = req.body;
  if (!Array.isArray(assignments)) throw new ApiError(400, 'Assignments array is required.');

  teacher.assignments = assignments;
  await teacher.save();

  // Keep Section.classTeacherId in sync for assignments marked isClassTeacher
  for (const a of assignments) {
    if (a.isClassTeacher) {
      await Section.findOneAndUpdate(
        { _id: a.sectionId, schoolId: req.schoolId },
        { classTeacherId: teacher._id }
      );
    }
  }

  const populated = await TeacherProfile.findById(teacher._id)
    .populate('userId', 'name email phone isActive')
    .populate('assignments.classId', 'name numericLevel')
    .populate('assignments.sectionId', 'name stream')
    .populate('assignments.subjectId', 'name code')
    .populate('assignments.sessionId', 'name')
    .lean();

  await logAudit({
    req,
    action: 'TEACHER_ASSIGNMENTS_UPDATED',
    entityType: 'TeacherProfile',
    entityId: teacher._id,
    details: { assignmentCount: assignments.length },
  });
  return sendSuccess(res, populated, 'Teacher assignments updated.');
});

export const getMyTeacherClasses = asyncHandler(async (req, res) => {
  if (req.user.role !== 'teacher') throw new ApiError(403, 'Teacher access only.');
  const teacher = await TeacherProfile.findOne({ userId: req.user._id, schoolId: req.schoolId })
    .populate('assignments.classId', 'name numericLevel streams')
    .populate('assignments.sectionId', 'name stream roomNumber capacity')
    .populate('assignments.subjectId', 'name code maxMarks passingMarks')
    .populate('assignments.sessionId', 'name isCurrent')
    .lean();

  if (!teacher) return sendSuccess(res, { assignments: [], sections: [] });

  const sectionIds = [...new Set(teacher.assignments.map((a) => String(a.sectionId?._id)).filter(Boolean))];
  const counts = await Student.aggregate([
    { $match: { schoolId: req.schoolId, status: 'active', sectionId: { $in: sectionIds.map((id) => teacher.assignments.find((a) => String(a.sectionId?._id) === id).sectionId._id) } } },
    { $group: { _id: '$sectionId', count: { $sum: 1 } } },
  ]);
  const countMap = Object.fromEntries(counts.map((c) => [String(c._id), c.count]));

  const assignments = teacher.assignments.map((a) => ({
    ...a,
    studentCount: countMap[String(a.sectionId?._id)] || 0,
  }));

  return sendSuccess(res, { teacher, assignments });
});
