import { Notification } from '../models/index.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listNotifications = asyncHandler(async (req, res) => {
  const [items, unreadCount] = await Promise.all([
    Notification.find({ schoolId: req.schoolId, userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean(),
    Notification.countDocuments({ schoolId: req.schoolId, userId: req.user._id, isRead: false }),
  ]);
  return sendSuccess(res, { items, unreadCount });
});

export const markRead = asyncHandler(async (req, res) => {
  await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id },
    { isRead: true, readAt: new Date() }
  );
  return sendSuccess(res, null, 'Marked as read.');
});

export const markAllRead = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    { userId: req.user._id, isRead: false },
    { isRead: true, readAt: new Date() }
  );
  return sendSuccess(res, null, 'All notifications marked as read.');
});

export const deleteNotification = asyncHandler(async (req, res) => {
  const doc = await Notification.findOneAndDelete({
    _id: req.params.id,
    schoolId: req.schoolId,
    userId: req.user._id,
  });
  if (!doc) return sendSuccess(res, null, 'Notification already removed.');
  return sendSuccess(res, null, 'Notification deleted.');
});

export const clearNotifications = asyncHandler(async (req, res) => {
  const filter = { schoolId: req.schoolId, userId: req.user._id };
  if (req.query.readOnly === 'true') filter.isRead = true;
  const result = await Notification.deleteMany(filter);
  return sendSuccess(res, { deletedCount: result.deletedCount }, 'Notifications cleared.');
});
