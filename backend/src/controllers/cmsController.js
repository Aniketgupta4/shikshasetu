import fs from 'fs';
import {
  School,
  MediaAsset,
  PrincipalProfile,
  HeroBanner,
  HomepageContent,
  Facility,
  FacultyMember,
  GalleryItem,
  SchoolAchievement,
  NavigationItem,
  FooterSettings,
  ContactSettings,
  Notice,
  SchoolEvent,
  Student,
  TeacherProfile,
  ClassModel,
  AcademicSession,
  OnlineTest,
  Exam,
} from '../models/index.js';
import { matchesCmsMagicBytes, saveCmsFile, resolveCmsFilePath, deleteCmsFile } from '../config/cmsStorage.js';
import { isCloudinaryConfigured, uploadBufferToCloudinary, deleteFromCloudinary } from '../config/cloudinary.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../utils/audit.js';
import { getActiveAdmissionWindowForSchool } from './admissionSessionController.js';

// Aggregated public website CMS payload (zero hardcoded frontend content!)
export const getPublicCmsPayload = asyncHandler(async (_req, res) => {
  const school = await School.findOne({ isActive: true }).lean();
  if (!school) throw new ApiError(404, 'No active school configured.');
  const sid = school._id;

  // Strictly restrict public homepage tests & results to Headmaster (super_admin) only
  const { User } = await import('../models/index.js');
  const headmasterUsers = await User.find({ schoolId: sid, role: 'super_admin' }).select('_id').lean();
  const headmasterIds = headmasterUsers.map((u) => u._id);

  const [
    homepage,
    principal,
    heroBanners,
    facilities,
    faculty,
    gallery,
    achievements,
    navigation,
    footer,
    contact,
    notices,
    events,
    classes,
    sessions,
    totalStudents,
    totalTeachers,
    onlineTestsPublic,
    publishedExamsPublic,
    admissionWindow,
  ] = await Promise.all([
    HomepageContent.findOne({ schoolId: sid }).lean(),
    PrincipalProfile.findOne({ schoolId: sid }).lean(),
    HeroBanner.find({ schoolId: sid, isActive: true }).sort({ order: 1, createdAt: 1 }).lean(),
    Facility.find({ schoolId: sid, isActive: true }).sort({ order: 1, createdAt: 1 }).lean(),
    FacultyMember.find({ schoolId: sid, isActive: true }).sort({ order: 1, createdAt: 1 }).lean(),
    GalleryItem.find({ schoolId: sid, isActive: true }).sort({ order: 1, createdAt: -1 }).lean(),
    SchoolAchievement.find({ schoolId: sid, isActive: true }).sort({ order: 1, date: -1 }).lean(),
    NavigationItem.find({ schoolId: sid, isEnabled: true }).sort({ order: 1 }).lean(),
    FooterSettings.findOne({ schoolId: sid }).lean(),
    ContactSettings.findOne({ schoolId: sid }).lean(),
    Notice.find({
      schoolId: sid,
      status: 'published',
      targetAudience: { $in: ['public', 'all'] },
      $or: [{ expiryDate: null }, { expiryDate: { $gte: new Date() } }],
    })
      .sort({ isPinned: -1, publishDate: -1 })
      .limit(10)
      .select('title titleHi content contentHi category isPinned publishDate attachmentName attachmentKey')
      .lean(),
    SchoolEvent.find({ schoolId: sid, isPublic: true, endDate: { $gte: new Date(Date.now() - 86400000) } })
      .sort({ startDate: 1 })
      .limit(8)
      .lean(),
    ClassModel.find({ schoolId: sid, isActive: true }).sort({ numericLevel: 1 }).lean(),
    AcademicSession.find({ schoolId: sid }).sort({ startDate: -1 }).lean(),
    Student.countDocuments({ schoolId: sid, status: 'active' }),
    TeacherProfile.countDocuments({ schoolId: sid, isActive: true }),
    OnlineTest.find({
      schoolId: sid,
      status: { $in: ['scheduled', 'published'] },
      isFeaturedOnHomepage: true,
      createdBy: { $in: headmasterIds },
    })
      .populate('classId', 'name')
      .populate('subjectId', 'name')
      .select('title titleHi classId subjectId startTime endTime durationMinutes instructions status resultsPublished resultsPublishedAt')
      .sort({ startTime: 1 })
      .limit(10)
      .lean(),
    Exam.find({ schoolId: sid, status: 'Published' })
      .populate('classIds', 'name')
      .select('name examType classIds publishedAt startDate endDate')
      .sort({ publishedAt: -1 })
      .limit(6)
      .lean(),
    getActiveAdmissionWindowForSchool(school),
  ]);

  const now = Date.now();
  const upcomingExams = onlineTestsPublic
    .filter((t) => new Date(t.endTime).getTime() >= now - 86400000 * 2)
    .map((t) => ({
      _id: t._id,
      title: t.title,
      titleHi: t.titleHi,
      className: t.classId?.name || '',
      subjectName: t.subjectId?.name || 'Special Test',
      startTime: t.startTime,
      endTime: t.endTime,
      durationMinutes: t.durationMinutes,
      instructions: t.instructions,
      status:
        now < new Date(t.startTime).getTime()
          ? 'Upcoming'
          : now <= new Date(t.endTime).getTime()
          ? 'Available'
          : 'Completed',
    }));

  // Strictly public aggregate metadata ONLY — NEVER expose individual student names or marks!
  const declaredResults = [
    ...onlineTestsPublic
      .filter((t) => t.resultsPublished)
      .map((t) => ({
        _id: `ot-${t._id}`,
        title: t.title,
        className: t.classId?.name || '',
        subjectName: t.subjectId?.name || 'Special Test',
        declaredAt: t.resultsPublishedAt || t.endTime,
        type: 'Online Test',
      })),
    ...publishedExamsPublic.map((ex) => ({
      _id: `ex-${ex._id}`,
      title: ex.name,
      className: (ex.classIds || []).map((c) => c.name).join(', '),
      subjectName: ex.examType,
      declaredAt: ex.publishedAt || ex.endDate,
      type: 'Examination',
    })),
  ]
    .sort((a, b) => new Date(b.declaredAt).getTime() - new Date(a.declaredAt).getTime())
    .slice(0, 6);

  return sendSuccess(res, {
    school,
    homepage,
    principal,
    heroBanners,
    facilities,
    faculty,
    gallery,
    achievements,
    navigation,
    footer,
    contact,
    notices,
    events,
    classes,
    sessions,
    liveStats: { totalStudents, totalTeachers, totalClasses: classes.length },
    upcomingExams,
    declaredResults,
    admissionWindow,
  });
});

// CMS Overview Stats for Headmaster
export const getCmsOverview = asyncHandler(async (req, res) => {
  const sid = req.schoolId;
  const [banners, facilities, faculty, gallery, achievements, notices, media] = await Promise.all([
    HeroBanner.countDocuments({ schoolId: sid }),
    Facility.countDocuments({ schoolId: sid }),
    FacultyMember.countDocuments({ schoolId: sid }),
    GalleryItem.countDocuments({ schoolId: sid }),
    SchoolAchievement.countDocuments({ schoolId: sid }),
    Notice.countDocuments({ schoolId: sid }),
    MediaAsset.countDocuments({ schoolId: sid }),
  ]);
  return sendSuccess(res, { banners, facilities, faculty, gallery, achievements, notices, media });
});

// Media Upload / Serve / List / Delete
export const uploadCmsAsset = asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(400, 'Please choose an image (JPG/PNG/WebP) or PDF file.');
  if (!matchesCmsMagicBytes(req.file.buffer, req.file.mimetype)) {
    throw new ApiError(400, 'File contents do not match the declared file type.');
  }
  let storageDriver = 'local_cms';
  let storageKey = '';
  let publicUrl = '';

  if (isCloudinaryConfigured()) {
    const uploaded = await uploadBufferToCloudinary({
      buffer: req.file.buffer,
      mimeType: req.file.mimetype,
      folder: `shikshasetu/cms/${String(req.schoolId)}`,
      isPrivate: false,
    });
    storageDriver = 'cloudinary';
    storageKey = uploaded.publicId;
    publicUrl = uploaded.secureUrl;
  } else {
    const saved = await saveCmsFile({
      buffer: req.file.buffer,
      mimeType: req.file.mimetype,
      schoolId: req.schoolId,
    });
    storageDriver = saved.storageDriver;
    storageKey = saved.storageKey;
  }

  const asset = await MediaAsset.create({
    schoolId: req.schoolId,
    originalName: req.file.originalname.slice(0, 120),
    mimeType: req.file.mimetype,
    sizeBytes: req.file.size,
    category: req.body.category || 'general',
    storageDriver,
    storageKey,
    publicUrl,
    altText: req.body.altText || '',
    uploadedBy: req.user._id,
  });
  if (!asset.publicUrl) {
    asset.publicUrl = `/api/cms/media/${asset._id}`;
    await asset.save();
  }
  await logAudit({ req, action: 'CMS_MEDIA_UPLOADED', entityType: 'MediaAsset', entityId: asset._id, details: { category: asset.category, name: asset.originalName } });
  return sendSuccess(res, asset, 'Media uploaded successfully.', 201);
});

export const serveCmsAsset = asyncHandler(async (req, res) => {
  const asset = await MediaAsset.findById(req.params.id).lean();
  if (!asset) throw new ApiError(404, 'Media not found.');
  if (asset.storageDriver === 'cloudinary' && asset.publicUrl) {
    return res.redirect(302, asset.publicUrl);
  }
  const fullPath = resolveCmsFilePath(asset.storageKey);
  if (!fs.existsSync(fullPath)) throw new ApiError(404, 'File missing on disk.');
  res.setHeader('Content-Type', asset.mimeType);
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return fs.createReadStream(fullPath).pipe(res);
});

export const listMediaAssets = asyncHandler(async (req, res) => {
  const filter = { schoolId: req.schoolId };
  if (req.query.category) filter.category = req.query.category;
  const items = await MediaAsset.find(filter).sort({ createdAt: -1 }).limit(100).lean();
  return sendSuccess(res, items);
});

export const deleteMediaAsset = asyncHandler(async (req, res) => {
  const asset = await MediaAsset.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!asset) throw new ApiError(404, 'Media asset not found.');
  if (asset.storageDriver === 'cloudinary') {
    await deleteFromCloudinary({ publicId: asset.storageKey, isPrivate: false, mimeType: asset.mimeType });
  } else {
    await deleteCmsFile(asset.storageKey);
  }
  await asset.deleteOne();
  return sendSuccess(res, null, 'Media deleted.');
});

// Singleton helpers: HomepageContent, PrincipalProfile, FooterSettings, ContactSettings
const makeSingletonHandlers = (Model, label) => ({
  get: asyncHandler(async (req, res) => {
    const doc = await Model.findOne({ schoolId: req.schoolId }).lean();
    return sendSuccess(res, doc || {});
  }),
  upsert: asyncHandler(async (req, res) => {
    const body = { ...req.body };
    delete body._id;
    delete body.schoolId;
    if (label === 'PrincipalProfile') body.updatedBy = req.user._id;
    const doc = await Model.findOneAndUpdate(
      { schoolId: req.schoolId },
      { $set: { ...body, schoolId: req.schoolId } },
      { new: true, upsert: true }
    );
    await logAudit({ req, action: `CMS_${label.toUpperCase()}_UPDATED`, entityType: label, entityId: doc._id });
    return sendSuccess(res, doc, `${label} updated successfully.`);
  }),
});

export const homepageHandlers = makeSingletonHandlers(HomepageContent, 'HomepageContent');
export const principalHandlers = makeSingletonHandlers(PrincipalProfile, 'PrincipalProfile');
export const footerHandlers = makeSingletonHandlers(FooterSettings, 'FooterSettings');
export const contactHandlers = makeSingletonHandlers(ContactSettings, 'ContactSettings');

// Collection CRUD factory for HeroBanner, Facility, FacultyMember, GalleryItem, SchoolAchievement, NavigationItem
const makeCrudHandlers = (Model, label, sort = { order: 1, createdAt: -1 }) => ({
  list: asyncHandler(async (req, res) => {
    const items = await Model.find({ schoolId: req.schoolId }).sort(sort).lean();
    return sendSuccess(res, items);
  }),
  create: asyncHandler(async (req, res) => {
    const item = await Model.create({ ...req.body, schoolId: req.schoolId });
    await logAudit({ req, action: `CMS_${label.toUpperCase()}_CREATED`, entityType: label, entityId: item._id });
    return sendSuccess(res, item, `${label} created.`, 201);
  }),
  update: asyncHandler(async (req, res) => {
    const body = { ...req.body };
    delete body._id;
    delete body.schoolId;
    const item = await Model.findOneAndUpdate(
      { _id: req.params.id, schoolId: req.schoolId },
      { $set: body },
      { new: true }
    );
    if (!item) throw new ApiError(404, `${label} not found.`);
    await logAudit({ req, action: `CMS_${label.toUpperCase()}_UPDATED`, entityType: label, entityId: item._id });
    return sendSuccess(res, item, `${label} updated.`);
  }),
  remove: asyncHandler(async (req, res) => {
    const item = await Model.findOneAndDelete({ _id: req.params.id, schoolId: req.schoolId });
    if (!item) throw new ApiError(404, `${label} not found.`);
    await logAudit({ req, action: `CMS_${label.toUpperCase()}_DELETED`, entityType: label, entityId: req.params.id });
    return sendSuccess(res, null, `${label} deleted.`);
  }),
});

export const heroHandlers = makeCrudHandlers(HeroBanner, 'HeroBanner');
export const facilityHandlers = makeCrudHandlers(Facility, 'Facility');
export const facultyHandlers = makeCrudHandlers(FacultyMember, 'FacultyMember');
export const galleryHandlers = makeCrudHandlers(GalleryItem, 'GalleryItem');
export const achievementHandlers = makeCrudHandlers(SchoolAchievement, 'SchoolAchievement');
export const navigationHandlers = makeCrudHandlers(NavigationItem, 'NavigationItem', { location: 1, order: 1 });
