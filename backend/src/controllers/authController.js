import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { School, User, ParentProfile, TeacherProfile, Student } from '../models/index.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../utils/audit.js';
import { sendEmail } from '../utils/mailer.js';
import { hashToken, signAccessToken, signRefreshToken } from '../middleware/auth.js';

function getCookieOptions(extra = {}) {
  const isProd = env.nodeEnv === 'production';
  return {
    httpOnly: true,
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd,
    ...extra,
  };
}

function setAuthCookies(res, accessToken, refreshToken) {
  res.cookie('ss_access_token', accessToken, getCookieOptions({ maxAge: 30 * 60 * 1000 }));
  res.cookie(
    'ss_refresh_token',
    refreshToken,
    getCookieOptions({ maxAge: 7 * 24 * 60 * 60 * 1000, path: '/api/auth' })
  );
}

async function sanitizeUserPayload(user) {
  const school = await School.findById(user.schoolId).select('name nameHi code settings').lean();
  const base = {
    _id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    schoolId: user.schoolId,
    preferredLanguage: user.preferredLanguage,
    mustChangePassword: user.mustChangePassword,
    school,
  };
  if (user.role === 'teacher') {
    base.teacherProfile = await TeacherProfile.findOne({ userId: user._id })
      .populate('assignments.classId', 'name numericLevel')
      .populate('assignments.sectionId', 'name stream')
      .populate('assignments.subjectId', 'name code')
      .populate('assignments.sessionId', 'name isCurrent')
      .lean();
  } else if (user.role === 'parent') {
    base.parentProfile = await ParentProfile.findOne({ userId: user._id }).lean();
  } else if (user.role === 'student') {
    base.studentRecord = await Student.findOne({ userId: user._id })
      .populate('classId', 'name numericLevel')
      .populate('sectionId', 'name stream')
      .populate('sessionId', 'name')
      .lean();
  }
  return base;
}

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash +refreshTokenHashes');
  if (!user) throw new ApiError(401, 'Invalid email or password.');
  if (!user.isActive) throw new ApiError(403, 'Your account has been deactivated. Contact school administration.');

  const ok = await user.comparePassword(password);
  if (!ok) throw new ApiError(401, 'Invalid email or password.');

  if (user.mustChangePassword && user.tempPasswordExpiresAt && user.tempPasswordExpiresAt < new Date()) {
    throw new ApiError(403, 'Your temporary password has expired. Please use Forgot Password or contact the Headmaster.');
  }

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);

  const now = new Date();
  user.refreshTokenHashes = (user.refreshTokenHashes || [])
    .filter((t) => t.expiresAt > now)
    .slice(-4);
  user.refreshTokenHashes.push({
    hash: hashToken(refreshToken),
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });
  user.lastLoginAt = now;
  await user.save();

  setAuthCookies(res, accessToken, refreshToken);
  await logAudit({
    req,
    schoolId: user.schoolId,
    actor: user,
    action: 'USER_LOGIN',
    entityType: 'User',
    entityId: user._id,
  });

  const payload = await sanitizeUserPayload(user);
  return sendSuccess(res, { user: payload, accessToken, refreshToken }, 'Login successful');
});

export const registerParent = asyncHandler(async (req, res) => {
  const { name, email, phone, password, relationship, address } = req.body;
  const school = await School.findOne({ isActive: true });
  if (!school) throw new ApiError(500, 'No active school configured.');

  const existing = await User.findOne({ schoolId: school._id, email: email.toLowerCase() });
  if (existing) throw new ApiError(409, 'An account with this email already exists.');

  const passwordHash = await User.hashPassword(password);
  const user = await User.create({
    schoolId: school._id,
    name,
    email: email.toLowerCase(),
    phone,
    passwordHash,
    role: 'parent',
    isActive: true,
  });

  await ParentProfile.create({
    schoolId: school._id,
    userId: user._id,
    relationship: relationship || 'Father',
    address: address || '',
    consentAcceptedAt: new Date(),
  });

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  user.refreshTokenHashes = [
    { hash: hashToken(refreshToken), expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) },
  ];
  await user.save();

  setAuthCookies(res, accessToken, refreshToken);
  await logAudit({
    req,
    schoolId: school._id,
    actor: user,
    action: 'PARENT_REGISTERED',
    entityType: 'User',
    entityId: user._id,
  });

  const payload = await sanitizeUserPayload(user);
  return sendSuccess(res, { user: payload, accessToken, refreshToken }, 'Parent account created successfully', 201);
});

export const refresh = asyncHandler(async (req, res) => {
  const token = req.cookies?.ss_refresh_token || req.body?.refreshToken;
  if (!token) throw new ApiError(401, 'Refresh token missing.');

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtRefreshSecret);
  } catch {
    throw new ApiError(401, 'Refresh token invalid or expired.');
  }

  const user = await User.findById(decoded.sub).select('+refreshTokenHashes');
  if (!user || !user.isActive) throw new ApiError(401, 'User unavailable.');

  const incomingHash = hashToken(token);
  const matchIdx = (user.refreshTokenHashes || []).findIndex(
    (t) => t.hash === incomingHash && t.expiresAt > new Date()
  );
  if (matchIdx === -1) throw new ApiError(401, 'Refresh token revoked.');

  // Rotate refresh token
  user.refreshTokenHashes.splice(matchIdx, 1);
  const newAccessToken = signAccessToken(user);
  const newRefreshToken = signRefreshToken(user);
  user.refreshTokenHashes.push({
    hash: hashToken(newRefreshToken),
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });
  await user.save();

  setAuthCookies(res, newAccessToken, newRefreshToken);
  return sendSuccess(res, { accessToken: newAccessToken, refreshToken: newRefreshToken }, 'Token refreshed');
});

export const logout = asyncHandler(async (req, res) => {
  const token = req.cookies?.ss_refresh_token || req.body?.refreshToken;
  if (token) {
    try {
      const decoded = jwt.verify(token, env.jwtRefreshSecret);
      const user = await User.findById(decoded.sub).select('+refreshTokenHashes');
      if (user) {
        const h = hashToken(token);
        user.refreshTokenHashes = (user.refreshTokenHashes || []).filter((t) => t.hash !== h);
        await user.save();
      }
    } catch {
      // ignore invalid token on logout
    }
  }
  res.clearCookie('ss_access_token', getCookieOptions());
  res.clearCookie('ss_refresh_token', getCookieOptions({ path: '/api/auth' }));
  return sendSuccess(res, null, 'Logged out successfully');
});

export const me = asyncHandler(async (req, res) => {
  const payload = await sanitizeUserPayload(req.user);
  return sendSuccess(res, payload);
});

export const updatePreferences = asyncHandler(async (req, res) => {
  const { preferredLanguage, phone, name } = req.body;
  const update = {};
  if (preferredLanguage && ['en', 'hi'].includes(preferredLanguage)) update.preferredLanguage = preferredLanguage;
  if (phone) update.phone = String(phone).trim();
  if (name) update.name = String(name).trim();
  const user = await User.findByIdAndUpdate(req.user._id, update, { new: true }).lean();
  const payload = await sanitizeUserPayload(user);
  return sendSuccess(res, payload, 'Profile updated');
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword || newPassword.length < 8) {
    throw new ApiError(400, 'Current password and a new password (min 8 chars) are required.');
  }
  const user = await User.findById(req.user._id).select('+passwordHash');
  const ok = await user.comparePassword(currentPassword);
  if (!ok) throw new ApiError(400, 'Current password is incorrect.');
  user.passwordHash = await User.hashPassword(newPassword);
  user.mustChangePassword = false;
  user.tempPasswordExpiresAt = null;
  await user.save();
  await logAudit({ req, action: 'PASSWORD_CHANGED', entityType: 'User', entityId: user._id });
  return sendSuccess(res, null, 'Password updated successfully');
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!email) throw new ApiError(400, 'Please enter your registered email address.');
  const user = await User.findOne({ email, isActive: true }).select('+passwordResetTokenHash +passwordResetExpiresAt');
  if (!user) {
    return sendSuccess(res, { emailStatus: { sent: false, configured: false } }, 'If that email is registered, a password reset link has been sent.');
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  user.passwordResetTokenHash = hashToken(rawToken);
  user.passwordResetExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
  await user.save();

  const frontendBase = (env.corsOrigin.split(',')[0] || 'http://localhost:5173').trim();
  const resetUrl = `${frontendBase}/reset-password?token=${rawToken}&email=${encodeURIComponent(user.email)}`;
  const emailStatus = await sendEmail({
    to: user.email,
    subject: 'ShikshaSetu — Password Reset Request',
    text: `Reset your ShikshaSetu password using this single-use link (valid for 30 minutes): ${resetUrl}`,
    html: `<p>Hello ${user.name},</p><p>Click below to reset your ShikshaSetu password. This link expires in 30 minutes and can be used once.</p><p><a href="${resetUrl}" style="background:#EA580C;color:#fff;padding:10px 20px;border-radius:8px;text-decoration:none;font-weight:bold;">Reset Password</a></p>`,
  });

  await logAudit({ req, schoolId: user.schoolId, actor: user, action: 'PASSWORD_RESET_REQUESTED', entityType: 'User', entityId: user._id, details: { emailSent: emailStatus.sent } });
  return sendSuccess(
    res,
    {
      emailStatus,
      ...(env.nodeEnv !== 'production' && !emailStatus.configured ? { devSetupNotice: 'SMTP is not configured in backend/.env. Set SMTP_HOST, SMTP_USER, and SMTP_PASS to deliver reset emails.' } : {}),
    },
    emailStatus.sent
      ? 'Password reset link has been sent to your registered email.'
      : 'Reset link generated, but email delivery (SMTP) is not yet configured on this server.'
  );
});

export const resetPassword = asyncHandler(async (req, res) => {
  const { email, token, newPassword } = req.body;
  if (!email || !token || !newPassword || String(newPassword).length < 8) {
    throw new ApiError(400, 'Email, valid reset token, and a new password (min 8 chars) are required.');
  }
  const user = await User.findOne({
    email: String(email).trim().toLowerCase(),
    passwordResetTokenHash: hashToken(String(token)),
    passwordResetExpiresAt: { $gt: new Date() },
  }).select('+passwordResetTokenHash +passwordResetExpiresAt +refreshTokenHashes');

  if (!user) throw new ApiError(400, 'Password reset link is invalid or has expired.');

  user.passwordHash = await User.hashPassword(newPassword);
  user.mustChangePassword = false;
  user.tempPasswordExpiresAt = null;
  user.passwordResetTokenHash = null;
  user.passwordResetExpiresAt = null;
  user.refreshTokenHashes = [];
  await user.save();

  await logAudit({ req, schoolId: user.schoolId, actor: user, action: 'PASSWORD_RESET_COMPLETED', entityType: 'User', entityId: user._id });
  return sendSuccess(res, null, 'Password reset successful. You may now sign in with your new password.');
});
