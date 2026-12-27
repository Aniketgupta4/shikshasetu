import { TransferCertificate, Student, School } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../utils/audit.js';
import { notifyUsers } from '../utils/notify.js';
import { generateTcNumber } from '../utils/idGenerator.js';
import { generateTransferCertificatePdf } from '../utils/pdfExcel.js';
import { isParentLinkedToStudent } from '../middleware/auth.js';

export const listTcs = asyncHandler(async (req, res) => {
  const filter = { schoolId: req.schoolId };
  if (req.user.role === 'parent') {
    const children = await Student.find({
      schoolId: req.schoolId,
      $or: [{ parentUserId: req.user._id }, { _id: { $in: req.parentProfile?.studentIds || [] } }],
    }).select('_id').lean();
    filter.studentId = { $in: children.map((c) => c._id) };
  } else if (req.user.role === 'student') {
    if (!req.studentRecord) return sendSuccess(res, []);
    filter.studentId = req.studentRecord._id;
  }
  if (req.query.status) filter.status = req.query.status;

  const tcs = await TransferCertificate.find(filter)
    .populate({ path: 'studentId', select: 'fullName studentId admissionNumber fatherName classId sectionId status', populate: [{ path: 'classId', select: 'name' }, { path: 'sectionId', select: 'name' }] })
    .populate('approvedBy', 'name')
    .sort({ createdAt: -1 })
    .lean();
  return sendSuccess(res, tcs);
});

export const requestTc = asyncHandler(async (req, res) => {
  const { studentId, reasonForLeaving, conduct, promotionStatus, duesCleared, remarks } = req.body;
  const student = await Student.findOne({ _id: studentId, schoolId: req.schoolId }).populate('classId', 'name');
  if (!student) throw new ApiError(404, 'Student not found.');

  if (req.user.role === 'parent' && !isParentLinkedToStudent(req.user, req.parentProfile, student)) {
    throw new ApiError(403, 'You may only request a TC for your own child.');
  }

  const tcNumber = await generateTcNumber(req.schoolId);
  const tc = await TransferCertificate.create({
    schoolId: req.schoolId,
    studentId: student._id,
    tcNumber,
    reasonForLeaving,
    conduct: conduct || 'Good',
    lastClassStudied: student.classId?.name || 'Class 10',
    promotionStatus: promotionStatus || 'Qualified for promotion',
    duesCleared: duesCleared !== false,
    remarks: remarks || '',
    status: req.user.role === 'super_admin' ? 'Approved' : 'Requested',
    requestedBy: req.user._id,
    approvedBy: req.user.role === 'super_admin' ? req.user._id : null,
  });

  await logAudit({ req, action: 'TC_REQUESTED', entityType: 'TransferCertificate', entityId: tc._id, details: { tcNumber, studentId: student.studentId } });
  return sendSuccess(res, tc, 'Transfer Certificate request created.', 201);
});

export const updateTcStatus = asyncHandler(async (req, res) => {
  const { status, remarks, duesCleared, conduct, promotionStatus } = req.body;
  if (!['Approved', 'Issued', 'Rejected'].includes(status)) {
    throw new ApiError(400, 'Invalid TC status.');
  }
  const tc = await TransferCertificate.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!tc) throw new ApiError(404, 'Transfer Certificate not found.');

  tc.status = status;
  if (remarks !== undefined) tc.remarks = remarks;
  if (duesCleared !== undefined) tc.duesCleared = duesCleared;
  if (conduct !== undefined) tc.conduct = conduct;
  if (promotionStatus !== undefined) tc.promotionStatus = promotionStatus;
  tc.approvedBy = req.user._id;
  if (status === 'Issued') {
    tc.issueDate = new Date();
    const student = await Student.findById(tc.studentId);
    if (student) {
      student.status = 'transferred';
      student.leavingDate = tc.issueDate;
      student.leavingReason = tc.reasonForLeaving;
      student.timeline.push({ action: 'TC Issued', note: `TC ${tc.tcNumber} issued`, actorId: req.user._id });
      await student.save();
      if (student.parentUserId) {
        await notifyUsers({
          schoolId: req.schoolId,
          userIds: [student.parentUserId],
          title: `Transfer Certificate Issued: ${tc.tcNumber}`,
          message: `The Transfer Certificate for ${student.fullName} has been issued and is available to download.`,
          type: 'tc',
          link: '/parent/child-profile',
        });
      }
    }
  }
  await tc.save();

  await logAudit({ req, action: `TC_${status.toUpperCase()}`, entityType: 'TransferCertificate', entityId: tc._id, details: { tcNumber: tc.tcNumber } });
  return sendSuccess(res, tc, `Transfer Certificate marked as ${status}.`);
});

export const downloadTcPdf = asyncHandler(async (req, res) => {
  const tc = await TransferCertificate.findOne({ _id: req.params.id, schoolId: req.schoolId }).lean();
  if (!tc) throw new ApiError(404, 'Transfer Certificate not found.');
  if (tc.status !== 'Issued' && tc.status !== 'Approved' && req.user.role !== 'super_admin') {
    throw new ApiError(400, 'TC PDF is only available after approval/issuance.');
  }

  const student = await Student.findById(tc.studentId).lean();
  if (req.user.role === 'parent' && !isParentLinkedToStudent(req.user, req.parentProfile, student)) {
    throw new ApiError(403, 'Not authorized.');
  }

  const school = await School.findById(req.schoolId).lean();
  const buffer = await generateTransferCertificatePdf({ school, tc, student });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${tc.tcNumber}.pdf"`);
  return res.send(buffer);
});
