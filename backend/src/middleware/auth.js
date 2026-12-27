import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { env } from '../config/env.js';
import { User, TeacherProfile, ParentProfile, Student } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function signAccessToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role, schoolId: user.schoolId.toString() },
    env.jwtAccessSecret,
    { expiresIn: env.jwtAccessExpires }
  );
}

export function signRefreshToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role, schoolId: user.schoolId.toString(), jti: crypto.randomUUID() },
    env.jwtRefreshSecret,
    { expiresIn: env.jwtRefreshExpires }
  );
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export const authenticate = asyncHandler(async (req, _res, next) => {
  let token = null;
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7);
  } else if (req.cookies?.ss_access_token) {
    token = req.cookies.ss_access_token;
  }

  if (!token) {
    throw new ApiError(401, 'Authentication required. Please log in.');
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtAccessSecret);
  } catch {
    throw new ApiError(401, 'Session expired or invalid token.');
  }

  const user = await User.findById(decoded.sub).lean();
  if (!user || !user.isActive) {
    throw new ApiError(401, 'Account not found or deactivated.');
  }

  req.user = user;
  req.schoolId = user.schoolId;

  // Attach role-specific profile context lazily for authorization checks
  if (user.role === 'teacher') {
    req.teacherProfile = await TeacherProfile.findOne({ userId: user._id, schoolId: user.schoolId }).lean();
  } else if (user.role === 'parent') {
    req.parentProfile = await ParentProfile.findOne({ userId: user._id, schoolId: user.schoolId }).lean();
  } else if (user.role === 'student') {
    req.studentRecord = await Student.findOne({ userId: user._id, schoolId: user.schoolId }).lean();
  }

  next();
});

export function optionalAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ') && !req.cookies?.ss_access_token) {
    return next();
  }
  return authenticate(req, res, next);
}

export const authorize = (...roles) => (req, _res, next) => {
  if (!req.user) {
    return next(new ApiError(401, 'Authentication required.'));
  }
  if (!roles.includes(req.user.role)) {
    return next(new ApiError(403, 'You do not have permission to perform this action.'));
  }
  return next();
};

export function teacherHasSectionAccess(teacherProfile, classId, sectionId) {
  if (!teacherProfile || !teacherProfile.assignments?.length) return false;
  return teacherProfile.assignments.some((a) => {
    const classMatch = classId ? String(a.classId) === String(classId) : true;
    const sectionMatch = sectionId ? String(a.sectionId) === String(sectionId) : true;
    return classMatch && sectionMatch;
  });
}

export function teacherHasSubjectAccess(teacherProfile, classId, sectionId, subjectId) {
  if (!teacherProfile || !teacherProfile.assignments?.length) return false;
  return teacherProfile.assignments.some((a) => {
    const classMatch = classId ? String(a.classId) === String(classId) : true;
    const sectionMatch = sectionId ? String(a.sectionId) === String(sectionId) : true;
    const subjectMatch = subjectId ? String(a.subjectId) === String(subjectId) : true;
    return classMatch && sectionMatch && subjectMatch;
  });
}

export function getTeacherAssignedSectionIds(teacherProfile) {
  if (!teacherProfile?.assignments?.length) return [];
  return [...new Set(teacherProfile.assignments.map((a) => String(a.sectionId)))];
}

export function getTeacherAssignedClassIds(teacherProfile) {
  if (!teacherProfile?.assignments?.length) return [];
  return [...new Set(teacherProfile.assignments.map((a) => String(a.classId)))];
}

export function isParentLinkedToStudent(user, parentProfile, student) {
  if (!student) return false;
  if (student.parentUserId && String(student.parentUserId) === String(user._id)) return true;
  if (parentProfile?.studentIds?.some((id) => String(id) === String(student._id))) return true;
  return false;
}
