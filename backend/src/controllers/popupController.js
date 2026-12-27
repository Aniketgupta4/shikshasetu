import { PopupNotification, School } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../utils/audit.js';

const PRIORITY_RANK = { Urgent: 3, Important: 2, Normal: 1 };

// Deduplicated helper for auto-generating popups from Exams, Online Tests, Results & Holidays
export async function upsertAutoPopup({ schoolId, sourceKey, data }) {
  try {
    if (!schoolId || !sourceKey) return null;
    return await PopupNotification.findOneAndUpdate(
      { schoolId, sourceKey },
      {
        $set: {
          ...data,
          schoolId,
          sourceKey,
          status: 'published',
          showAsPopup: true,
          showInCenter: true,
        },
      },
      { new: true, upsert: true }
    );
  } catch (err) {
    console.error('Auto popup error:', err.message);
    return null;
  }
}

// Public: return active, non-expired, published announcements sorted by priority then recency
export const getActivePublicPopups = asyncHandler(async (_req, res) => {
  const school = await School.findOne({ isActive: true }).select('_id').lean();
  if (!school) return sendSuccess(res, []);

  const now = new Date();
  const items = await PopupNotification.find({
    schoolId: school._id,
    status: 'published',
    publishAt: { $lte: now },
    $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
    $and: [{ $or: [{ showAsPopup: true }, { showInCenter: true }] }],
  })
    .sort({ publishAt: -1, createdAt: -1 })
    .limit(30)
    .lean();

  items.sort((a, b) => {
    const diff = (PRIORITY_RANK[b.priority] || 1) - (PRIORITY_RANK[a.priority] || 1);
    if (diff !== 0) return diff;
    return new Date(b.publishAt).getTime() - new Date(a.publishAt).getTime();
  });

  return sendSuccess(res, items);
});

// Admin CRUD
export const listAllPopups = asyncHandler(async (req, res) => {
  const filter = { schoolId: req.schoolId };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.category) filter.category = req.query.category;
  const items = await PopupNotification.find(filter).sort({ createdAt: -1 }).lean();
  return sendSuccess(res, items);
});

export const createPopup = asyncHandler(async (req, res) => {
  const item = await PopupNotification.create({
    ...req.body,
    schoolId: req.schoolId,
    publishAt: req.body.publishAt ? new Date(req.body.publishAt) : new Date(),
    expiresAt: req.body.expiresAt ? new Date(req.body.expiresAt) : null,
    eventDate: req.body.eventDate ? new Date(req.body.eventDate) : null,
    createdBy: req.user._id,
  });
  await logAudit({ req, action: 'POPUP_CREATED', entityType: 'PopupNotification', entityId: item._id, details: { title: item.title, category: item.category } });
  return sendSuccess(res, item, 'Notification popup created.', 201);
});

export const updatePopup = asyncHandler(async (req, res) => {
  const body = { ...req.body };
  delete body._id;
  delete body.schoolId;
  if (body.publishAt) body.publishAt = new Date(body.publishAt);
  if (body.expiresAt === '') body.expiresAt = null;
  else if (body.expiresAt) body.expiresAt = new Date(body.expiresAt);
  const item = await PopupNotification.findOneAndUpdate(
    { _id: req.params.id, schoolId: req.schoolId },
    { $set: body },
    { new: true }
  );
  if (!item) throw new ApiError(404, 'Notification not found.');
  await logAudit({ req, action: 'POPUP_UPDATED', entityType: 'PopupNotification', entityId: item._id });
  return sendSuccess(res, item, 'Notification updated.');
});

export const deletePopup = asyncHandler(async (req, res) => {
  const item = await PopupNotification.findOneAndDelete({ _id: req.params.id, schoolId: req.schoolId });
  if (!item) throw new ApiError(404, 'Notification not found.');
  await logAudit({ req, action: 'POPUP_DELETED', entityType: 'PopupNotification', entityId: req.params.id });
  return sendSuccess(res, null, 'Notification deleted.');
});
