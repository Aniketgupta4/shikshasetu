import fs from 'fs';
import { Notice } from '../models/index.js';
import { savePrivateFile, resolvePrivateFilePath } from '../config/storage.js';
import { verifyUploadedFileBuffer } from '../middleware/upload.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../utils/audit.js';
import { notifyRole } from '../utils/notify.js';

export const listNotices = asyncHandler(async (req, res) => {
  const filter = { schoolId: req.schoolId };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.category) filter.category = req.query.category;

  if (req.user.role === 'parent') {
    filter.status = 'published';
    filter.targetAudience = { $in: ['all', 'parents', 'public'] };
  } else if (req.user.role === 'student') {
    filter.status = 'published';
    filter.targetAudience = { $in: ['all', 'students', 'public'] };
    if (req.studentRecord?.classId) {
      filter.$or = [{ targetClassIds: { $size: 0 } }, { targetClassIds: req.studentRecord.classId }];
    }
  } else if (req.user.role === 'teacher') {
    filter.$or = [
      { createdBy: req.user._id },
      { status: 'published', targetAudience: { $in: ['all', 'teachers', 'public'] } },
    ];
  }

  if (req.query.search) {
    filter.title = { $regex: req.query.search.trim(), $options: 'i' };
  }

  const notices = await Notice.find(filter)
    .populate('createdBy', 'name role')
    .populate('targetClassIds', 'name')
    .sort({ isPinned: -1, publishDate: -1 })
    .lean();
  return sendSuccess(res, notices);
});

export const createNotice = asyncHandler(async (req, res) => {
  const data = { ...req.body };
  if (req.user.role === 'teacher') {
    // Teachers can only publish class-specific notices (no public school-wide announcements)
    data.targetAudience = ['students', 'parents'];
    const teacherClassIds = [...new Set((req.teacherProfile?.assignments || []).map((a) => String(a.classId)))];
    data.targetClassIds = (data.targetClassIds || []).filter((id) => teacherClassIds.includes(String(id)));
    if (!data.targetClassIds.length) data.targetClassIds = teacherClassIds;
    data.isPinned = false;
  }

  let attachmentName = '';
  let attachmentKey = '';
  if (req.file) {
    verifyUploadedFileBuffer(req.file);
    const saved = await savePrivateFile({ buffer: req.file.buffer, mimeType: req.file.mimetype, schoolId: req.schoolId });
    attachmentName = req.file.originalname;
    attachmentKey = saved.storageKey;
  }

  const notice = await Notice.create({
    ...data,
    schoolId: req.schoolId,
    attachmentName,
    attachmentKey,
    createdBy: req.user._id,
    createdByRole: req.user.role,
  });

  if (notice.status === 'published') {
    const rolesToNotify = ['teacher', 'parent', 'student'].filter((r) => {
      const aud = notice.targetAudience || ['all'];
      return aud.includes('all') || aud.includes(`${r}s`);
    });
    for (const r of rolesToNotify) {
      await notifyRole({
        schoolId: req.schoolId,
        role: r,
        title: `New Notice: ${notice.title}`,
        message: `${notice.category} — ${notice.content.slice(0, 120)}`,
        type: 'notice',
        link: r === 'parent' ? '/parent/notices' : r === 'student' ? '/student/notices' : '/teacher/notices',
      });
    }
  }

  await logAudit({ req, action: 'NOTICE_CREATED', entityType: 'Notice', entityId: notice._id, details: { title: notice.title, status: notice.status } });
  return sendSuccess(res, notice, 'Notice created successfully.', 201);
});

export const updateNotice = asyncHandler(async (req, res) => {
  const notice = await Notice.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!notice) throw new ApiError(404, 'Notice not found.');
  if (req.user.role === 'teacher' && String(notice.createdBy) !== String(req.user._id)) {
    throw new ApiError(403, 'You can only edit your own notices.');
  }
  Object.assign(notice, req.body);
  await notice.save();
  await logAudit({ req, action: 'NOTICE_UPDATED', entityType: 'Notice', entityId: notice._id, details: { title: notice.title } });
  return sendSuccess(res, notice, 'Notice updated.');
});

export const deleteNotice = asyncHandler(async (req, res) => {
  const notice = await Notice.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!notice) throw new ApiError(404, 'Notice not found.');
  if (req.user.role === 'teacher' && String(notice.createdBy) !== String(req.user._id)) {
    throw new ApiError(403, 'You can only delete your own notices.');
  }
  await notice.deleteOne();
  await logAudit({ req, action: 'NOTICE_DELETED', entityType: 'Notice', entityId: req.params.id });
  return sendSuccess(res, null, 'Notice deleted.');
});

export const downloadNoticeAttachment = asyncHandler(async (req, res) => {
  const notice = await Notice.findOne({ _id: req.params.id, schoolId: req.schoolId }).lean();
  if (!notice || !notice.attachmentKey) throw new ApiError(404, 'Attachment not found.');
  const fullPath = resolvePrivateFilePath(notice.attachmentKey);
  if (!fs.existsSync(fullPath)) throw new ApiError(404, 'File missing.');
  res.setHeader('Content-Disposition', `attachment; filename="${(notice.attachmentName || 'notice.pdf').replace(/[^a-zA-Z0-9._-]/g, '_')}"`);
  return fs.createReadStream(fullPath).pipe(res);
});
