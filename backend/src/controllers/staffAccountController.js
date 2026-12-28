import crypto from 'crypto';
import { User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../utils/audit.js';

const STAFF_ROLES = ['librarian', 'accountant'];

export const listStaffAccounts = asyncHandler(async (req, res) => {
  const filter = { schoolId: req.schoolId, role: { $in: STAFF_ROLES } };
  if (req.query.role && STAFF_ROLES.includes(req.query.role)) filter.role = req.query.role;
  const users = await User.find(filter)
    .select('name email phone role isActive mustChangePassword lastLoginAt createdAt')
    .sort({ createdAt: -1 })
    .lean();
  return sendSuccess(res, users);
});

export const createStaffAccount = asyncHandler(async (req, res) => {
  const { name, email, phone = '', role, password } = req.body;
  if (!name || !email || !STAFF_ROLES.includes(role)) {
    throw new ApiError(400, 'Name, email, and role (librarian or accountant) are required.');
  }
  const cleanEmail = String(email).trim().toLowerCase();
  const exists = await User.findOne({ schoolId: req.schoolId, email: cleanEmail }).lean();
  if (exists) {
    throw new ApiError(409, `An account with email "${cleanEmail}" already exists.`);
  }

  const rawTempPassword =
    password && String(password).trim().length >= 8
      ? String(password).trim()
      : `${role === 'librarian' ? 'LIB' : 'FEE'}@${crypto.randomBytes(3).toString('hex').toUpperCase()}9`;

  const passwordHash = await User.hashPassword(rawTempPassword);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  const user = await User.create({
    schoolId: req.schoolId,
    name: String(name).trim(),
    email: cleanEmail,
    phone: String(phone || '').trim(),
    passwordHash,
    role,
    isActive: true,
    mustChangePassword: true,
    tempPasswordExpiresAt: expiresAt,
  });

  await logAudit({
    req,
    action: 'STAFF_ACCOUNT_CREATED',
    entityType: 'User',
    entityId: user._id,
    details: { name: user.name, email: cleanEmail, role },
  });

  return sendSuccess(
    res,
    {
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        isActive: user.isActive,
      },
      temporaryPassword: rawTempPassword,
    },
    `${role === 'librarian' ? 'Librarian' : 'Fees Officer / Accountant'} login created!`,
    201
  );
});

export const resetStaffPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({
    _id: req.params.id,
    schoolId: req.schoolId,
    role: { $in: STAFF_ROLES },
  });
  if (!user) throw new ApiError(404, 'Staff account not found.');

  const customPw = req.body.password;
  const rawTempPassword =
    customPw && String(customPw).trim().length >= 8
      ? String(customPw).trim()
      : `${user.role === 'librarian' ? 'LIB' : 'FEE'}@${crypto.randomBytes(3).toString('hex').toUpperCase()}9`;

  user.passwordHash = await User.hashPassword(rawTempPassword);
  user.mustChangePassword = true;
  user.tempPasswordExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  user.isActive = true;
  await user.save();

  await logAudit({
    req,
    action: 'STAFF_PASSWORD_RESET',
    entityType: 'User',
    entityId: user._id,
    details: { email: user.email, role: user.role },
  });

  return sendSuccess(
    res,
    { email: user.email, name: user.name, role: user.role, temporaryPassword: rawTempPassword },
    'Password reset successfully.'
  );
});

export const toggleStaffAccount = asyncHandler(async (req, res) => {
  const user = await User.findOne({
    _id: req.params.id,
    schoolId: req.schoolId,
    role: { $in: STAFF_ROLES },
  });
  if (!user) throw new ApiError(404, 'Staff account not found.');
  user.isActive = !user.isActive;
  await user.save();
  await logAudit({
    req,
    action: user.isActive ? 'STAFF_ACCOUNT_ACTIVATED' : 'STAFF_ACCOUNT_DEACTIVATED',
    entityType: 'User',
    entityId: user._id,
    details: { email: user.email, role: user.role },
  });
  return sendSuccess(res, { isActive: user.isActive }, `Account ${user.isActive ? 'activated' : 'deactivated'}.`);
});

export const deleteStaffAccount = asyncHandler(async (req, res) => {
  const user = await User.findOneAndDelete({
    _id: req.params.id,
    schoolId: req.schoolId,
    role: { $in: STAFF_ROLES },
  });
  if (!user) throw new ApiError(404, 'Staff account not found.');
  await logAudit({
    req,
    action: 'STAFF_ACCOUNT_DELETED',
    entityType: 'User',
    entityId: user._id,
    details: { email: user.email, role: user.role },
  });
  return sendSuccess(res, null, 'Staff account deleted.');
});
