import {
  School,
  AcademicSession,
  ClassModel,
  Subject,
  TeacherProfile,
  Student,
  Notice,
  SchoolEvent,
  AdmissionApplication,
} from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getPublicSchoolInfo = asyncHandler(async (_req, res) => {
  const school = await School.findOne({ isActive: true }).lean();
  if (!school) throw new ApiError(404, 'School profile not found.');

  const [sessions, classes, subjects, studentCount, teacherCount, notices, upcomingEvents] =
    await Promise.all([
      AcademicSession.find({ schoolId: school._id }).sort({ startDate: -1 }).lean(),
      ClassModel.find({ schoolId: school._id, isActive: true }).sort({ numericLevel: 1 }).lean(),
      Subject.find({ schoolId: school._id, isActive: true }).sort({ name: 1 }).lean(),
      Student.countDocuments({ schoolId: school._id, status: 'active' }),
      TeacherProfile.countDocuments({ schoolId: school._id, isActive: true }),
      Notice.find({
        schoolId: school._id,
        status: 'published',
        targetAudience: { $in: ['public', 'all'] },
        $or: [{ expiryDate: null }, { expiryDate: { $gte: new Date() } }],
      })
        .sort({ isPinned: -1, publishDate: -1 })
        .limit(6)
        .select('title titleHi content contentHi category isPinned publishDate attachmentName')
        .lean(),
      SchoolEvent.find({
        schoolId: school._id,
        isPublic: true,
        endDate: { $gte: new Date(Date.now() - 86400000) },
      })
        .sort({ startDate: 1 })
        .limit(6)
        .lean(),
    ]);

  return sendSuccess(res, {
    school,
    sessions,
    classes,
    subjects,
    stats: {
      totalStudents: studentCount,
      totalTeachers: teacherCount,
      totalClasses: classes.length,
    },
    latestNotices: notices,
    upcomingEvents,
  });
});

export const getPublicFaculty = asyncHandler(async (_req, res) => {
  const school = await School.findOne({ isActive: true }).select('_id').lean();
  if (!school) throw new ApiError(404, 'School not found.');
  const faculty = await TeacherProfile.find({
    schoolId: school._id,
    isActive: true,
    isPublicVisible: true,
  })
    .populate('userId', 'name')
    .select('designation designationHi department qualification experienceYears specialization bio gender employeeId userId')
    .sort({ experienceYears: -1 })
    .lean();

  return sendSuccess(
    res,
    faculty.map((f) => ({
      _id: f._id,
      name: f.userId?.name || 'Faculty Member',
      designation: f.designation,
      designationHi: f.designationHi,
      department: f.department,
      qualification: f.qualification,
      experienceYears: f.experienceYears,
      specialization: f.specialization,
      bio: f.bio,
    }))
  );
});

export const getPublicNotices = asyncHandler(async (req, res) => {
  const school = await School.findOne({ isActive: true }).select('_id').lean();
  if (!school) throw new ApiError(404, 'School not found.');
  const filter = {
    schoolId: school._id,
    status: 'published',
    targetAudience: { $in: ['public', 'all'] },
    $or: [{ expiryDate: null }, { expiryDate: { $gte: new Date() } }],
  };
  if (req.query.category) filter.category = req.query.category;
  if (req.query.search) {
    filter.$and = [
      {
        $or: [
          { title: { $regex: req.query.search, $options: 'i' } },
          { content: { $regex: req.query.search, $options: 'i' } },
        ],
      },
    ];
  }
  const notices = await Notice.find(filter)
    .sort({ isPinned: -1, publishDate: -1 })
    .select('title titleHi content contentHi category isPinned publishDate expiryDate attachmentName')
    .lean();
  return sendSuccess(res, notices);
});

export const getPublicEvents = asyncHandler(async (req, res) => {
  const school = await School.findOne({ isActive: true }).select('_id').lean();
  if (!school) throw new ApiError(404, 'School not found.');
  const filter = { schoolId: school._id, isPublic: true };
  if (req.query.eventType) filter.eventType = req.query.eventType;
  const events = await SchoolEvent.find(filter).sort({ startDate: 1 }).lean();
  return sendSuccess(res, events);
});

export const trackPublicApplication = asyncHandler(async (req, res) => {
  const { applicationId, mobileNumber } = req.query;
  if (!applicationId || !mobileNumber) {
    throw new ApiError(400, 'Both Application ID and registered mobile number are required.');
  }
  const app = await AdmissionApplication.findOne({
    applicationId: String(applicationId).trim().toUpperCase(),
    mobileNumber: String(mobileNumber).trim(),
  })
    .populate('requestedClassId', 'name')
    .populate('sessionId', 'name')
    .select('applicationId studentName status stream requestedClassId sessionId submittedAt remarks correctionMessage history updatedAt')
    .lean();

  if (!app) throw new ApiError(404, 'No matching admission application found. Verify Application ID and mobile number.');
  return sendSuccess(res, app);
});

export const submitContactInquiry = asyncHandler(async (req, res) => {
  const { name, email, phone, subject, message } = req.body;
  if (!name || !message) throw new ApiError(400, 'Name and message are required.');
  const school = await School.findOne({ isActive: true }).select('_id').lean();
  if (school) {
    const { notifyRole } = await import('../utils/notify.js');
    await notifyRole({
      schoolId: school._id,
      role: 'super_admin',
      title: `Public Inquiry: ${subject || 'General'}`,
      message: `From ${name} (${phone || email || 'No contact'}): ${String(message).slice(0, 220)}`,
      type: 'system',
      link: '/admin/audit-logs',
    });
  }
  return sendSuccess(res, { received: true }, 'Your message has been submitted to the school office.');
});
