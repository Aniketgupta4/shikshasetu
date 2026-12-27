import {
  Timetable,
  StudyMaterial,
  AssignmentSubmission,
  LeaveApplication,
  Attendance,
  Student,
  Section,
  TeacherProfile,
  AcademicSession,
  School,
} from '../models/index.js';
import { notifyUsers } from '../utils/notify.js';
import { isCloudinaryConfigured, uploadBufferToCloudinary, deleteFromCloudinary } from '../config/cloudinary.js';
import { saveCmsFile, deleteCmsFile } from '../config/cmsStorage.js';
import { generateTablePdf } from '../utils/pdfExcel.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../utils/audit.js';

// ================== TIMETABLE MANAGEMENT ==================

export const getTimetables = asyncHandler(async (req, res) => {
  const filter = { schoolId: req.schoolId };
  if (req.query.classId) filter.classId = req.query.classId;
  if (req.query.sectionId) filter.sectionId = req.query.sectionId;
  if (req.query.sessionId) filter.sessionId = req.query.sessionId;

  if (req.user.role === 'student') {
    const stu = await Student.findOne({ userId: req.user._id, schoolId: req.schoolId }).lean();
    if (!stu) return sendSuccess(res, []);
    filter.classId = stu.classId;
    filter.sectionId = stu.sectionId;
    filter.isPublished = true;
  } else if (req.user.role === 'parent') {
    const children = await Student.find({ parentUserId: req.user._id, schoolId: req.schoolId }).lean();
    if (!children.length) return sendSuccess(res, []);
    filter.$or = children.map((c) => ({ classId: c.classId, sectionId: c.sectionId }));
    filter.isPublished = true;
  } else if (req.user.role === 'teacher' && req.query.mine === 'true') {
    filter.isPublished = true;
  }

  const items = await Timetable.find(filter)
    .populate('classId', 'name numericLevel')
    .populate('sectionId', 'name')
    .populate('sessionId', 'name')
    .sort({ updatedAt: -1 })
    .lean();

  if (req.user.role === 'teacher' && req.query.mine === 'true') {
    const filtered = items.map((tt) => ({
      ...tt,
      periods: (tt.periods || []).filter((p) => String(p.teacherId) === String(req.user._id)),
    }));
    return sendSuccess(res, filtered);
  }

  return sendSuccess(res, items);
});

export const upsertTimetable = asyncHandler(async (req, res) => {
  const { sessionId, classId, sectionId, title, workingDays, periods = [], isPublished = false } = req.body;
  if (!classId || !sectionId) throw new ApiError(400, 'Class and section are required.');

  let sid = sessionId;
  if (!sid) {
    const cur = await AcademicSession.findOne({ schoolId: req.schoolId, isCurrent: true }).lean()
      || await AcademicSession.findOne({ schoolId: req.schoolId }).sort({ startDate: -1 }).lean();
    if (!cur) throw new ApiError(400, 'Please create an academic session first.');
    sid = cur._id;
  }

  // Conflict detection: same class/section + same day + periodNumber
  const slotSeen = new Set();
  for (const p of periods) {
    const key = `${p.day}:${p.periodNumber}`;
    if (slotSeen.has(key)) {
      throw new ApiError(409, `Class conflict detected on ${p.day}, Period ${p.periodNumber}.`);
    }
    slotSeen.add(key);
  }

  // Conflict detection: teacher double-booked across ANY other class/section
  const otherTts = await Timetable.find({
    schoolId: req.schoolId,
    sessionId: sid,
    $or: [{ classId: { $ne: classId } }, { sectionId: { $ne: sectionId } }],
  })
    .populate('classId', 'name')
    .populate('sectionId', 'name')
    .lean();

  for (const p of periods) {
    if (p.isBreak || !p.teacherId) continue;
    for (const other of otherTts) {
      const clash = (other.periods || []).find(
        (op) =>
          !op.isBreak &&
          String(op.teacherId) === String(p.teacherId) &&
          op.day === p.day &&
          Number(op.periodNumber) === Number(p.periodNumber)
      );
      if (clash) {
        throw new ApiError(
          409,
          `Teacher conflict: ${p.teacherName || 'Selected teacher'} is already assigned to ${other.classId?.name} - ${other.sectionId?.name} on ${p.day}, Period ${p.periodNumber}.`
        );
      }
    }
  }

  const existing = await Timetable.findOne({ schoolId: req.schoolId, sessionId: sid, classId, sectionId });
  let doc;
  if (existing) {
    existing.title = title || existing.title;
    existing.workingDays = workingDays || existing.workingDays;
    existing.periods = periods;
    existing.isPublished = Boolean(isPublished);
    existing.version += 1;
    existing.history.push({ version: existing.version, updatedBy: req.user._id, note: isPublished ? 'Published update' : 'Draft update' });
    existing.updatedBy = req.user._id;
    await existing.save();
    doc = existing;
  } else {
    doc = await Timetable.create({
      schoolId: req.schoolId,
      sessionId: sid,
      classId,
      sectionId,
      title: title || 'Weekly Class Timetable',
      workingDays: workingDays || ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
      periods,
      isPublished: Boolean(isPublished),
      history: [{ version: 1, updatedBy: req.user._id, note: 'Initial timetable' }],
      updatedBy: req.user._id,
    });
  }

  await logAudit({
    req,
    action: 'TIMETABLE_SAVED',
    entityType: 'Timetable',
    entityId: doc._id,
    details: { classId, sectionId, periodsCount: periods.length, isPublished },
  });

  return sendSuccess(res, doc, 'Timetable saved successfully.');
});

export const downloadTimetablePdf = asyncHandler(async (req, res) => {
  const tt = await Timetable.findOne({ _id: req.params.id, schoolId: req.schoolId })
    .populate('classId', 'name')
    .populate('sectionId', 'name')
    .populate('sessionId', 'name')
    .lean();
  if (!tt) throw new ApiError(404, 'Timetable not found.');
  const school = await School.findById(req.schoolId).lean();
  const rows = (tt.periods || [])
    .sort((a, b) => a.day.localeCompare(b.day) || a.periodNumber - b.periodNumber)
    .map((p) => ({
      day: p.day,
      period: `P${p.periodNumber} (${p.startTime}-${p.endTime})`,
      subject: p.isBreak ? 'BREAK' : p.subjectName || '-',
      teacher: p.isBreak ? '-' : p.teacherName || '-',
      room: p.room || '-',
    }));
  const buf = await generateTablePdf({
    school,
    title: `${tt.classId?.name || ''} - ${tt.sectionId?.name || ''} Timetable (${tt.sessionId?.name || ''})`,
    subtitle: 'WEEKLY CLASS TIMETABLE',
    columns: [
      { key: 'day', label: 'Day' },
      { key: 'period', label: 'Period & Time' },
      { key: 'subject', label: 'Subject' },
      { key: 'teacher', label: 'Teacher' },
      { key: 'room', label: 'Room' },
    ],
    rows,
  });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="Timetable_${tt.classId?.name || 'Class'}.pdf"`);
  res.send(buf);
});

// ================== HOMEWORK & STUDY MATERIAL LIBRARY ==================

export const listStudyMaterials = asyncHandler(async (req, res) => {
  const filter = { schoolId: req.schoolId };
  if (req.query.classId) filter.classId = req.query.classId;
  if (req.query.subjectId) filter.subjectId = req.query.subjectId;
  if (req.query.materialType) filter.materialType = req.query.materialType;

  if (req.user.role === 'student') {
    const stu = await Student.findOne({ userId: req.user._id, schoolId: req.schoolId }).lean();
    if (!stu) return sendSuccess(res, []);
    filter.classId = stu.classId;
    filter.$or = [{ sectionId: null }, { sectionId: stu.sectionId }];
    filter.isPublished = true;
  } else if (req.user.role === 'parent') {
    const children = await Student.find({ parentUserId: req.user._id, schoolId: req.schoolId }).lean();
    if (!children.length) return sendSuccess(res, []);
    filter.$or = children.map((c) => ({ classId: c.classId }));
    filter.isPublished = true;
  } else if (req.user.role === 'teacher') {
    const prof = req.teacherProfile || (await TeacherProfile.findOne({ userId: req.user._id, schoolId: req.schoolId }).lean());
    const classIds = (prof?.assignments || []).map((a) => a.classId);
    if (classIds.length) filter.$or = [{ uploadedBy: req.user._id }, { classId: { $in: classIds } }];
    else filter.uploadedBy = req.user._id;
  }

  const items = await StudyMaterial.find(filter)
    .populate('classId', 'name')
    .populate('sectionId', 'name')
    .populate('subjectId', 'name')
    .populate('uploadedBy', 'name')
    .sort({ createdAt: -1 })
    .lean();

  return sendSuccess(res, items);
});

export const createStudyMaterial = asyncHandler(async (req, res) => {
  const { classId, sectionId, subjectId, materialType, medium, title, titleHi, chapter, description, descriptionHi, deadline, maxMarks, allowSubmissions } = req.body;
  if (!classId || !subjectId || !title) {
    throw new ApiError(400, 'Class, subject, and title are required.');
  }

  let fileMeta = { fileName: '', mimeType: '', sizeBytes: 0, storageDriver: 'none', storageKey: '', fileUrl: '' };
  if (req.file) {
    if (isCloudinaryConfigured()) {
      const up = await uploadBufferToCloudinary({
        buffer: req.file.buffer,
        mimeType: req.file.mimetype,
        folder: `shikshasetu/materials/${String(req.schoolId)}`,
        isPrivate: false,
      });
      fileMeta = {
        fileName: req.file.originalname.slice(0, 120),
        mimeType: req.file.mimetype,
        sizeBytes: req.file.size,
        storageDriver: 'cloudinary',
        storageKey: up.publicId,
        fileUrl: up.secureUrl,
      };
    } else {
      const saved = await saveCmsFile({ buffer: req.file.buffer, mimeType: req.file.mimetype, schoolId: req.schoolId });
      fileMeta = {
        fileName: req.file.originalname.slice(0, 120),
        mimeType: req.file.mimetype,
        sizeBytes: req.file.size,
        storageDriver: saved.storageDriver,
        storageKey: saved.storageKey,
        fileUrl: '',
      };
    }
  }

  const doc = await StudyMaterial.create({
    schoolId: req.schoolId,
    classId,
    sectionId: sectionId || null,
    subjectId,
    materialType: materialType || 'notes',
    medium: medium || 'both',
    title,
    titleHi: titleHi || '',
    chapter: chapter || '',
    description: description || '',
    descriptionHi: descriptionHi || '',
    deadline: deadline ? new Date(deadline) : null,
    maxMarks: Number(maxMarks) || 0,
    allowSubmissions: allowSubmissions === true || allowSubmissions === 'true',
    ...fileMeta,
    uploadedBy: req.user._id,
  });

  await logAudit({ req, action: 'STUDY_MATERIAL_UPLOADED', entityType: 'StudyMaterial', entityId: doc._id, details: { title, materialType } });
  return sendSuccess(res, doc, 'Study material uploaded successfully.', 201);
});

export const deleteStudyMaterial = asyncHandler(async (req, res) => {
  const doc = await StudyMaterial.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!doc) throw new ApiError(404, 'Material not found.');
  if (req.user.role === 'teacher' && String(doc.uploadedBy) !== String(req.user._id)) {
    throw new ApiError(403, 'You can only delete materials you uploaded.');
  }
  if (doc.storageDriver === 'cloudinary' && doc.storageKey) {
    await deleteFromCloudinary({ publicId: doc.storageKey, mimeType: doc.mimeType });
  } else if (doc.storageDriver === 'local_cms' && doc.storageKey) {
    deleteCmsFile(doc.storageKey);
  }
  await doc.deleteOne();
  return sendSuccess(res, null, 'Material deleted.');
});

export const submitAssignment = asyncHandler(async (req, res) => {
  const stu = await Student.findOne({ userId: req.user._id, schoolId: req.schoolId }).lean();
  if (!stu) throw new ApiError(403, 'Only enrolled students can submit assignments.');
  const mat = await StudyMaterial.findOne({ _id: req.params.id, schoolId: req.schoolId, classId: stu.classId }).lean();
  if (!mat) throw new ApiError(404, 'Assignment not found for your class.');

  let fileMeta = {};
  if (req.file && isCloudinaryConfigured()) {
    const up = await uploadBufferToCloudinary({
      buffer: req.file.buffer,
      mimeType: req.file.mimetype,
      folder: `shikshasetu/submissions/${String(req.schoolId)}`,
      isPrivate: true,
    });
    fileMeta = {
      fileName: req.file.originalname.slice(0, 120),
      mimeType: req.file.mimetype,
      storageDriver: 'cloudinary',
      storageKey: up.publicId,
      fileUrl: up.secureUrl,
    };
  }

  const sub = await AssignmentSubmission.findOneAndUpdate(
    { schoolId: req.schoolId, materialId: mat._id, studentId: stu._id },
    { $set: { note: req.body.note || '', submittedAt: new Date(), status: 'submitted', ...fileMeta } },
    { upsert: true, new: true }
  );
  return sendSuccess(res, sub, 'Assignment submitted successfully.', 201);
});

export const listSubmissionsForMaterial = asyncHandler(async (req, res) => {
  const items = await AssignmentSubmission.find({ schoolId: req.schoolId, materialId: req.params.id })
    .populate('studentId', 'fullName studentId rollNumber')
    .sort({ submittedAt: -1 })
    .lean();
  return sendSuccess(res, items);
});

export const gradeSubmission = asyncHandler(async (req, res) => {
  const sub = await AssignmentSubmission.findOneAndUpdate(
    { _id: req.params.subId, schoolId: req.schoolId },
    {
      $set: {
        marksObtained: req.body.marksObtained !== undefined ? Number(req.body.marksObtained) : null,
        feedback: req.body.feedback || '',
        status: req.body.status || 'graded',
        gradedBy: req.user._id,
        gradedAt: new Date(),
      },
    },
    { new: true }
  );
  if (!sub) throw new ApiError(404, 'Submission not found.');
  return sendSuccess(res, sub, 'Submission evaluated.');
});

// ================== LEAVE APPLICATIONS & ATTENDANCE AUTO-SYNC ==================

export const listLeaves = asyncHandler(async (req, res) => {
  const filter = { schoolId: req.schoolId };
  if (req.user.role === 'super_admin') {
    // Student leave requests go strictly to the student's Class Teacher, NOT Super Admin!
    filter.applicantType = 'teacher';
  } else if (req.user.role === 'parent') {
    const children = await Student.find({ parentUserId: req.user._id, schoolId: req.schoolId }).select('_id').lean();
    filter.studentId = { $in: children.map((c) => c._id) };
  } else if (req.user.role === 'student') {
    const stu = await Student.findOne({ userId: req.user._id, schoolId: req.schoolId }).select('_id').lean();
    filter.studentId = stu?._id || null;
  } else if (req.user.role === 'teacher') {
    const prof = req.teacherProfile || (await TeacherProfile.findOne({ userId: req.user._id, schoolId: req.schoolId }).lean());
    const mySections = prof
      ? await Section.find({ schoolId: req.schoolId, classTeacherId: prof._id }).select('_id').lean()
      : [];
    const mySectionIds = mySections.map((s) => s._id);
    filter.$or = [
      { teacherUserId: req.user._id },
      { applicantType: 'student', assignedClassTeacherUserId: req.user._id },
      ...(mySectionIds.length ? [{ applicantType: 'student', sectionId: { $in: mySectionIds } }] : []),
    ];
  }

  const items = await LeaveApplication.find(filter)
    .populate('studentId', 'fullName studentId rollNumber guardianPhone')
    .populate('teacherUserId', 'name email')
    .populate('assignedClassTeacherUserId', 'name email')
    .populate('classId', 'name')
    .populate('sectionId', 'name')
    .sort({ createdAt: -1 })
    .lean();

  return sendSuccess(res, items);
});

export const createLeave = asyncHandler(async (req, res) => {
  const { startDate, endDate, reason, leaveType, remarks, studentId } = req.body;
  if (!startDate || !endDate || !reason) throw new ApiError(400, 'Start date, end date, and reason are required.');
  const sd = new Date(startDate);
  const ed = new Date(endDate);
  if (ed < sd) throw new ApiError(400, 'End date cannot be earlier than start date.');

  let payload = {
    schoolId: req.schoolId,
    submittedByUserId: req.user._id,
    startDate: sd,
    endDate: ed,
    reason: String(reason).trim(),
    leaveType: leaveType || 'Medical',
    remarks: remarks || '',
    status: 'Pending',
  };

  let notifyTeacherUserId = null;

  if (req.user.role === 'teacher') {
    payload.applicantType = 'teacher';
    payload.teacherUserId = req.user._id;
    const overlap = await LeaveApplication.findOne({
      schoolId: req.schoolId,
      teacherUserId: req.user._id,
      status: { $in: ['Pending', 'Approved'] },
      startDate: { $lte: ed },
      endDate: { $gte: sd },
    }).lean();
    if (overlap) throw new ApiError(409, 'You already have an overlapping leave application.');
  } else {
    let stu;
    if (req.user.role === 'student') {
      stu = await Student.findOne({ userId: req.user._id, schoolId: req.schoolId }).lean();
    } else if (req.user.role === 'parent') {
      stu = studentId
        ? await Student.findOne({ _id: studentId, parentUserId: req.user._id, schoolId: req.schoolId }).lean()
        : await Student.findOne({ parentUserId: req.user._id, schoolId: req.schoolId }).lean();
    }
    if (!stu) throw new ApiError(404, 'No linked student found for leave application.');

    // Route strictly to that student's Section Class Teacher!
    const section = await Section.findById(stu.sectionId)
      .populate({ path: 'classTeacherId', populate: { path: 'userId', select: '_id name' } })
      .lean();
    const classTeacherProfile = section?.classTeacherId;
    const classTeacherUserId = classTeacherProfile?.userId?._id || null;
    if (!classTeacherUserId) {
      throw new ApiError(
        400,
        'No Class Teacher is assigned to this class section yet. Please ask the Headmaster to assign a Class Teacher in Classes & Sections.'
      );
    }

    const overlap = await LeaveApplication.findOne({
      schoolId: req.schoolId,
      studentId: stu._id,
      status: { $in: ['Pending', 'Approved'] },
      startDate: { $lte: ed },
      endDate: { $gte: sd },
    }).lean();
    if (overlap) throw new ApiError(409, 'An overlapping leave request already exists for this student.');
    payload.applicantType = 'student';
    payload.studentId = stu._id;
    payload.classId = stu.classId;
    payload.sectionId = stu.sectionId;
    payload.assignedClassTeacherId = classTeacherProfile._id;
    payload.assignedClassTeacherUserId = classTeacherUserId;
    notifyTeacherUserId = classTeacherUserId;
  }

  const doc = await LeaveApplication.create(payload);

  if (notifyTeacherUserId) {
    await notifyUsers({
      schoolId: req.schoolId,
      userIds: [notifyTeacherUserId],
      title: 'New Student Leave Request',
      message: `A leave request (${String(startDate).slice(0, 10)} to ${String(endDate).slice(0, 10)}) has been submitted for your class.`,
      type: 'leave',
      link: '/teacher/leaves',
    });
  }

  await logAudit({ req, action: 'LEAVE_APPLIED', entityType: 'LeaveApplication', entityId: doc._id, details: { applicantType: doc.applicantType, startDate, endDate, routedToClassTeacher: Boolean(notifyTeacherUserId) } });
  return sendSuccess(res, doc, 'Leave application submitted to Class Teacher.', 201);
});

export const decideLeave = asyncHandler(async (req, res) => {
  const { status, decisionRemarks } = req.body;
  if (!['Approved', 'Rejected', 'Cancelled'].includes(status)) {
    throw new ApiError(400, 'Invalid leave decision status.');
  }
  const leave = await LeaveApplication.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!leave) throw new ApiError(404, 'Leave application not found.');

  // Only Headmaster can approve teacher leaves
  if (leave.applicantType === 'teacher' && req.user.role !== 'super_admin' && status !== 'Cancelled') {
    throw new ApiError(403, 'Only Headmaster can approve or reject teacher leave applications.');
  }
  // Only the student's assigned Class Teacher can approve/reject student leaves
  if (leave.applicantType === 'student' && status !== 'Cancelled') {
    if (req.user.role !== 'teacher') {
      throw new ApiError(403, 'Student leave requests are handled exclusively by the student\'s Class Teacher.');
    }
    const isAssigned =
      String(leave.assignedClassTeacherUserId) === String(req.user._id) ||
      Boolean(
        req.teacherProfile &&
          (await Section.exists({
            _id: leave.sectionId,
            schoolId: req.schoolId,
            classTeacherId: req.teacherProfile._id,
          }))
      );
    if (!isAssigned) {
      throw new ApiError(403, 'Only the assigned Class Teacher for this student\'s section may decide this leave request.');
    }
  }
  if (status === 'Cancelled' && String(leave.submittedByUserId) !== String(req.user._id) && req.user.role !== 'super_admin') {
    throw new ApiError(403, 'Not authorized to cancel this leave.');
  }

  leave.status = status;
  leave.decisionRemarks = decisionRemarks || '';
  leave.decidedBy = req.user._id;
  leave.decidedByName = req.user.name;
  leave.decidedAt = new Date();

  // Auto-sync approved STUDENT leave into Attendance as distinct 'Leave' status!
  const syncedDates = [];
  if (status === 'Approved' && leave.applicantType === 'student' && leave.studentId) {
    const stu = await Student.findById(leave.studentId).lean();
    if (stu) {
      let cursor = new Date(leave.startDate);
      const end = new Date(leave.endDate);
      let guard = 0;
      while (cursor <= end && guard < 31) {
        const dayKey = cursor.toISOString().slice(0, 10);
        const dayStart = new Date(`${dayKey}T00:00:00.000Z`);
        // Upsert only if attendance isn't already finalized as something else without duplicating
        const existingAtt = await Attendance.findOne({
          schoolId: req.schoolId,
          studentId: stu._id,
          date: dayStart,
        });
        if (!existingAtt) {
          await Attendance.create({
            schoolId: req.schoolId,
            sessionId: stu.sessionId,
            classId: stu.classId,
            sectionId: stu.sectionId,
            studentId: stu._id,
            date: dayStart,
            status: 'Leave',
            markedBy: req.user._id,
            remarks: `Approved Leave: ${leave.reason.slice(0, 80)}`,
          });
          syncedDates.push(dayKey);
        }
        cursor.setUTCDate(cursor.getUTCDate() + 1);
        guard += 1;
      }
      leave.attendanceSyncedDates = syncedDates;
    }
  }

  await leave.save();
  await logAudit({
    req,
    action: `LEAVE_${status.toUpperCase()}`,
    entityType: 'LeaveApplication',
    entityId: leave._id,
    details: { status, syncedAttendanceDays: syncedDates.length, decisionRemarks },
  });

  return sendSuccess(res, leave, `Leave marked as ${status}.`);
});
