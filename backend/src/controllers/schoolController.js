import { School } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../utils/audit.js';

export const getSchoolSettings = asyncHandler(async (req, res) => {
  const school = await School.findById(req.schoolId).lean();
  if (!school) throw new ApiError(404, 'School not found.');
  return sendSuccess(res, school);
});

export const updateSchoolSettings = asyncHandler(async (req, res) => {
  const allowedFields = [
    'name',
    'nameHi',
    'tagline',
    'taglineHi',
    'board',
    'address',
    'city',
    'district',
    'state',
    'pincode',
    'phone',
    'email',
    'officeHours',
    'headmasterName',
    'headmasterNameHi',
    'headmasterQualification',
    'headmasterMessage',
    'headmasterMessageHi',
    'aboutText',
    'aboutTextHi',
    'vision',
    'mission',
    'facilities',
    'settings',
  ];
  const update = {};
  for (const field of allowedFields) {
    if (req.body[field] !== undefined) update[field] = req.body[field];
  }
  const school = await School.findByIdAndUpdate(req.schoolId, { $set: update }, { new: true, runValidators: true }).lean();
  await logAudit({
    req,
    action: 'SCHOOL_SETTINGS_UPDATED',
    entityType: 'School',
    entityId: school._id,
    details: { updatedFields: Object.keys(update) },
  });
  return sendSuccess(res, school, 'School profile and settings updated.');
});
