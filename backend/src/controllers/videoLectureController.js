import { ClassModel, School, Subject, VideoLecture } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../utils/audit.js';

export function extractYouTubeId(url) {
  const s = String(url || '').trim();
  const patterns = [
    /(?:youtube\.com\/watch\?.*v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
    /^([a-zA-Z0-9_-]{11})$/,
  ];
  for (const re of patterns) {
    const m = s.match(re);
    if (m?.[1]) return m[1];
  }
  return null;
}

async function resolveDefaultSchoolId(req) {
  if (req.schoolId) return req.schoolId;
  const school = await School.findOne().select('_id').lean();
  if (!school) throw new ApiError(404, 'School not configured.');
  return school._id;
}

function buildFilter(query, base) {
  const filter = { ...base };
  if (query.classId) filter.classId = query.classId;
  if (query.subjectId) filter.subjectId = query.subjectId;
  if (query.stream && query.stream !== 'All') filter.stream = query.stream;
  if (query.category && query.category !== 'All') filter.category = query.category;
  if (query.medium && query.medium !== 'All') filter.medium = query.medium;
  if (query.chapter && query.chapter !== 'All') filter.chapter = query.chapter;
  if (query.featured === 'true') filter.isFeaturedOnHomepage = true;
  if (query.recommended === 'true') filter.isRecommended = true;
  if (query.search) {
    filter.$or = [
      { title: { $regex: query.search, $options: 'i' } },
      { titleHi: { $regex: query.search, $options: 'i' } },
      { chapter: { $regex: query.search, $options: 'i' } },
    ];
  }
  return filter;
}

export const listPublicVideos = asyncHandler(async (req, res) => {
  const schoolId = await resolveDefaultSchoolId(req);
  const filter = buildFilter(req.query, { schoolId, isPublished: true });
  const limit = Math.min(100, Math.max(1, Number(req.query.limit || 60)));

  const [videos, classes, subjects, chapters] = await Promise.all([
    VideoLecture.find(filter)
      .populate('classId', 'name')
      .populate('subjectId', 'name code')
      .sort({ isRecommended: -1, createdAt: -1 })
      .limit(limit)
      .lean(),
    ClassModel.find({ schoolId }).sort({ name: 1 }).select('name').lean(),
    Subject.find({ schoolId }).sort({ name: 1 }).select('name code').lean(),
    VideoLecture.distinct('chapter', { schoolId, isPublished: true }),
  ]);

  return sendSuccess(res, {
    videos,
    classes,
    subjects,
    chapters: chapters.filter(Boolean).sort(),
  });
});

export const trackPublicVideoView = asyncHandler(async (req, res) => {
  await VideoLecture.updateOne({ _id: req.params.id, isPublished: true }, { $inc: { viewCount: 1 } });
  return sendSuccess(res, { ok: true });
});

export const listVideos = asyncHandler(async (req, res) => {
  const base = { schoolId: req.schoolId };
  if (req.user.role === 'student' || req.user.role === 'parent') {
    base.isPublished = true;
  }
  const filter = buildFilter(req.query, base);
  const videos = await VideoLecture.find(filter)
    .populate('classId', 'name')
    .populate('subjectId', 'name code')
    .sort({ isRecommended: -1, createdAt: -1 })
    .limit(200)
    .lean();
  return sendSuccess(res, videos);
});

export const createVideo = asyncHandler(async (req, res) => {
  const {
    title, titleHi, description, youtubeUrl, classId, stream, subjectId,
    chapter, category, medium, durationLabel, isPublished, isFeaturedOnHomepage, isRecommended,
  } = req.body;

  if (!title || !youtubeUrl) throw new ApiError(400, 'Title and YouTube URL are required.');
  const youtubeId = extractYouTubeId(youtubeUrl);
  if (!youtubeId) {
    throw new ApiError(400, 'Invalid YouTube URL. Please paste a valid YouTube video, Shorts, or youtu.be link.');
  }

  const doc = await VideoLecture.create({
    schoolId: req.schoolId,
    uploadedBy: req.user._id,
    uploadedByName: req.user.name || '',
    title: String(title).trim(),
    titleHi: String(titleHi || '').trim(),
    description: String(description || '').trim(),
    youtubeUrl: String(youtubeUrl).trim(),
    youtubeId,
    classId: classId || null,
    stream: ['General', 'Science', 'Commerce', 'Arts'].includes(stream) ? stream : 'General',
    subjectId: subjectId || null,
    chapter: String(chapter || 'General').trim(),
    category: ['Lecture', 'One-Shot Revision', 'Exam Tips', 'Practical', 'Motivation', 'Other'].includes(category) ? category : 'Lecture',
    medium: ['Hindi', 'English', 'Bilingual'].includes(medium) ? medium : 'Bilingual',
    durationLabel: String(durationLabel || '').trim(),
    isPublished: isPublished !== false && isPublished !== 'false',
    isFeaturedOnHomepage: isFeaturedOnHomepage !== false && isFeaturedOnHomepage !== 'false',
    isRecommended: isRecommended === true || isRecommended === 'true',
  });

  await logAudit({
    req,
    action: 'VIDEO_LECTURE_ADDED',
    entityType: 'VideoLecture',
    entityId: doc._id,
    details: { title: doc.title, youtubeId },
  });

  return sendSuccess(res, doc, 'Video lecture added.', 201);
});

export const updateVideo = asyncHandler(async (req, res) => {
  const doc = await VideoLecture.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!doc) throw new ApiError(404, 'Video lecture not found.');
  if (req.user.role === 'teacher' && String(doc.uploadedBy) !== String(req.user._id)) {
    throw new ApiError(403, 'You can only edit video lectures added by you.');
  }

  const allowed = [
    'title', 'titleHi', 'description', 'classId', 'stream', 'subjectId',
    'chapter', 'category', 'medium', 'durationLabel', 'isPublished', 'isFeaturedOnHomepage', 'isRecommended',
  ];
  allowed.forEach((f) => {
    if (req.body[f] === undefined) return;
    if (f === 'classId' || f === 'subjectId') doc[f] = req.body[f] || null;
    else doc[f] = req.body[f];
  });
  if (req.body.youtubeUrl) {
    const id = extractYouTubeId(req.body.youtubeUrl);
    if (!id) throw new ApiError(400, 'Invalid YouTube URL.');
    doc.youtubeUrl = String(req.body.youtubeUrl).trim();
    doc.youtubeId = id;
  }
  await doc.save();
  await logAudit({ req, action: 'VIDEO_LECTURE_UPDATED', entityType: 'VideoLecture', entityId: doc._id, details: { title: doc.title } });
  return sendSuccess(res, doc, 'Video lecture updated.');
});

export const deleteVideo = asyncHandler(async (req, res) => {
  const doc = await VideoLecture.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!doc) throw new ApiError(404, 'Video lecture not found.');
  if (req.user.role === 'teacher' && String(doc.uploadedBy) !== String(req.user._id)) {
    throw new ApiError(403, 'You can only delete video lectures added by you.');
  }
  await doc.deleteOne();
  await logAudit({ req, action: 'VIDEO_LECTURE_DELETED', entityType: 'VideoLecture', entityId: doc._id, details: { title: doc.title } });
  return sendSuccess(res, null, 'Video lecture deleted.');
});
