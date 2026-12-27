import { AlumniTopper, School } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../utils/audit.js';

export const getPublicAlumni = asyncHandler(async (req, res) => {
  const school = await School.findOne({ isActive: true }).select('_id').lean();
  if (!school) return sendSuccess(res, []);
  const filter = {
    schoolId: school._id,
    isPublished: true,
    isArchived: false,
    consentConfirmed: true,
  };
  if (req.query.category) filter.category = req.query.category;
  if (req.query.academicYear) filter.academicYear = req.query.academicYear;
  if (req.query.className) filter.className = req.query.className;

  // Public privacy: NEVER include contact details, addresses, or student IDs
  const items = await AlumniTopper.find(filter)
    .select('fullName category academicYear className percentage showPercentage achievement achievementHi description descriptionHi photoUrl order')
    .sort({ order: 1, academicYear: -1, createdAt: -1 })
    .lean();

  return sendSuccess(
    res,
    items.map((x) => ({
      ...x,
      percentage: x.showPercentage ? x.percentage : null,
    }))
  );
});

export const listAdminAlumni = asyncHandler(async (req, res) => {
  const items = await AlumniTopper.find({ schoolId: req.schoolId }).sort({ order: 1, academicYear: -1, createdAt: -1 }).lean();
  return sendSuccess(res, items);
});

export const createAlumni = asyncHandler(async (req, res) => {
  const { isPublished, consentConfirmed } = req.body;
  if (isPublished && !consentConfirmed) {
    throw new ApiError(400, 'Parent/alumni consent must be confirmed before publishing publicly.');
  }
  const doc = await AlumniTopper.create({ ...req.body, schoolId: req.schoolId, updatedBy: req.user._id });
  await logAudit({ req, action: 'ALUMNI_CREATED', entityType: 'AlumniTopper', entityId: doc._id, details: { fullName: doc.fullName, category: doc.category, isPublished } });
  return sendSuccess(res, doc, 'Profile created.', 201);
});

export const updateAlumni = asyncHandler(async (req, res) => {
  if (req.body.isPublished === true && req.body.consentConfirmed === false) {
    throw new ApiError(400, 'Consent is required before publishing publicly.');
  }
  const doc = await AlumniTopper.findOneAndUpdate(
    { _id: req.params.id, schoolId: req.schoolId },
    { $set: { ...req.body, updatedBy: req.user._id } },
    { new: true }
  );
  if (!doc) throw new ApiError(404, 'Profile not found.');
  await logAudit({ req, action: 'ALUMNI_UPDATED', entityType: 'AlumniTopper', entityId: doc._id, details: { fullName: doc.fullName, isPublished: doc.isPublished } });
  return sendSuccess(res, doc, 'Profile updated.');
});

export const deleteAlumni = asyncHandler(async (req, res) => {
  await AlumniTopper.findOneAndDelete({ _id: req.params.id, schoolId: req.schoolId });
  return sendSuccess(res, null, 'Profile deleted.');
});
