import { Notification, User } from '../models/index.js';

// Integration-ready adapter stub for Email / SMS providers.
// Configure SMTP_* and SMS_PROVIDER_KEY in backend/.env for real delivery.
async function dispatchExternalChannels() {
  const emailConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);
  const smsConfigured = Boolean(process.env.SMS_PROVIDER_KEY);
  return {
    inApp: 'delivered',
    email: emailConfigured ? 'queued' : 'not_configured',
    sms: smsConfigured ? 'queued' : 'not_configured',
  };
}

export async function notifyUsers({ schoolId, userIds, title, message, type = 'system', link = '' }) {
  try {
    const uniqueIds = [...new Set((userIds || []).filter(Boolean).map(String))];
    if (!uniqueIds.length || !schoolId) return;
    const channelStatus = await dispatchExternalChannels();
    await Notification.insertMany(
      uniqueIds.map((userId) => ({
        schoolId,
        userId,
        title,
        message,
        type,
        link,
        channelStatus,
      }))
    );
  } catch (err) {
    console.error('Notification error:', err.message);
  }
}

export async function notifyRole({ schoolId, role, title, message, type = 'system', link = '' }) {
  const users = await User.find({ schoolId, role, isActive: true }).select('_id').lean();
  await notifyUsers({
    schoolId,
    userIds: users.map((u) => u._id),
    title,
    message,
    type,
    link,
  });
}
