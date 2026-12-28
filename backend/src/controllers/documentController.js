import fs from 'fs';
import { StudentDocument, AdmissionApplication, Student, School } from '../models/index.js';
import { savePrivateFile, resolvePrivateFilePath, deletePrivateFile } from '../config/storage.js';
import { getSignedPrivateUrl, getAuthenticatedDeliveryUrl } from '../config/cloudinary.js';
import { verifyUploadedFileBuffer } from '../middleware/upload.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../utils/audit.js';
import { teacherHasSectionAccess, isParentLinkedToStudent } from '../middleware/auth.js';

function normalizeDocumentType(raw) {
  const s = String(raw || '').trim().toLowerCase();
  const valid = ['student_photo', 'previous_marksheet', 'transfer_certificate', 'dob_proof', 'address_proof', 'other'];
  if (valid.includes(s)) return s;
  if (s.includes('photo') || s.includes('picture') || s.includes('passport') || s.includes('image')) return 'student_photo';
  if (s.includes('marksheet') || s.includes('mark sheet') || s.includes('result') || s.includes('report')) return 'previous_marksheet';
  if (s.includes('transfer') || s === 'tc' || s.includes('(tc)')) return 'transfer_certificate';
  if (s.includes('birth') || s.includes('dob')) return 'dob_proof';
  if (s.includes('address') || s.includes('residence') || s.includes('domicile') || s.includes('aadhaar') || s.includes('aadhar')) return 'address_proof';
  return 'other';
}

export const uploadDocument = asyncHandler(async (req, res) => {
  verifyUploadedFileBuffer(req.file);

  const { admissionApplicationId, studentId, documentType: rawDocType, applicationCode, mobileNumber } = req.body;
  if (!rawDocType) throw new ApiError(400, 'Document type is required.');
  const documentType = normalizeDocumentType(rawDocType);

  let targetSchoolId = req.schoolId;
  let linkedApp = null;
  let linkedStudent = null;

  if (admissionApplicationId) {
    linkedApp = await AdmissionApplication.findById(admissionApplicationId);
    if (!linkedApp) throw new ApiError(404, 'Admission application not found.');

    if (req.user) {
      if (req.user.role === 'parent') {
        const ownsApp = linkedApp.parentUserId && String(linkedApp.parentUserId) === String(req.user._id);
        const matchesCreds =
          applicationCode &&
          mobileNumber &&
          String(linkedApp.applicationId || '').trim() === String(applicationCode).trim() &&
          String(linkedApp.mobileNumber || '').trim() === String(mobileNumber).trim();
        if (!ownsApp && !matchesCreds) {
          throw new ApiError(403, 'You may only upload documents for your own application.');
        }
      }
      targetSchoolId = req.schoolId;
    } else {
      // Allow immediate upload right after public admission submission by matching applicationCode + mobileNumber
      if (
        !applicationCode ||
        !mobileNumber ||
        String(linkedApp.applicationId || '').trim() !== String(applicationCode).trim() ||
        String(linkedApp.mobileNumber || '').trim() !== String(mobileNumber).trim()
      ) {
        throw new ApiError(401, 'Authentication or matching application credentials required to upload documents.');
      }
      targetSchoolId = linkedApp.schoolId;
    }
  } else if (studentId) {
    if (!req.user) throw new ApiError(401, 'Authentication required.');
    linkedStudent = await Student.findOne({ _id: studentId, schoolId: req.schoolId });
    if (!linkedStudent) throw new ApiError(404, 'Student not found.');
    if (req.user.role === 'teacher' && !teacherHasSectionAccess(req.teacherProfile, linkedStudent.classId, linkedStudent.sectionId)) {
      throw new ApiError(403, 'Not authorized for this student.');
    }
    if (req.user.role === 'parent' && !isParentLinkedToStudent(req.user, req.parentProfile, linkedStudent)) {
      throw new ApiError(403, 'Not authorized for this student.');
    }
  } else {
    throw new ApiError(400, 'Either admissionApplicationId or studentId is required.');
  }

  const saved = await savePrivateFile({
    buffer: req.file.buffer,
    mimeType: req.file.mimetype,
    schoolId: targetSchoolId,
  });

  const doc = await StudentDocument.create({
    schoolId: targetSchoolId,
    admissionApplicationId: linkedApp?._id || null,
    studentId: linkedStudent?._id || linkedApp?.enrolledStudentId || null,
    uploadedBy: req.user?._id || null,
    documentType,
    originalName: req.file.originalname.slice(0, 120),
    mimeType: req.file.mimetype,
    sizeBytes: req.file.size,
    storageDriver: saved.storageDriver,
    storageKey: saved.storageKey,
    verificationStatus: 'Pending',
  });

  if (linkedStudent && documentType === 'student_photo') {
    linkedStudent.photoDocumentId = doc._id;
    await linkedStudent.save();
  }

  const sanitized = doc.toObject();
  delete sanitized.storageKey;
  return sendSuccess(res, sanitized, 'Document uploaded securely.', 201);
});

export const downloadDocument = asyncHandler(async (req, res) => {
  const doc = await StudentDocument.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!doc) throw new ApiError(404, 'Document not found.');

  // Strict server-side authorization before streaming private file
  if (req.user.role === 'parent') {
    let allowed = false;
    if (doc.admissionApplicationId) {
      const app = await AdmissionApplication.findById(doc.admissionApplicationId).select('parentUserId').lean();
      if (app && String(app.parentUserId) === String(req.user._id)) allowed = true;
    }
    if (!allowed && doc.studentId) {
      const stu = await Student.findById(doc.studentId).select('parentUserId').lean();
      if (stu && isParentLinkedToStudent(req.user, req.parentProfile, stu)) allowed = true;
    }
    if (!allowed) throw new ApiError(403, 'You are not authorized to access this document.');
  } else if (req.user.role === 'student') {
    const stu = doc.studentId ? await Student.findById(doc.studentId).select('userId').lean() : null;
    if (!stu || String(stu.userId) !== String(req.user._id)) {
      throw new ApiError(403, 'You are not authorized to access this document.');
    }
  } else if (req.user.role === 'teacher') {
    if (!doc.studentId) {
      throw new ApiError(403, 'Only Headmaster / Super Admin can access admission documents.');
    }
    const stu = await Student.findById(doc.studentId).select('classId sectionId').lean();
    if (!stu || !teacherHasSectionAccess(req.teacherProfile, stu.classId, stu.sectionId)) {
      throw new ApiError(403, 'Not authorized to view this student\'s document.');
    }
  }

  if (doc.storageDriver === 'cloudinary') {
    const resourceType = doc.mimeType === 'application/pdf' ? 'raw' : 'image';
    const formatMap = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': '' };
    const signedUrl = getSignedPrivateUrl({
      publicId: doc.storageKey,
      resourceType,
      format: formatMap[doc.mimeType] || '',
    });
    let upstream = await fetch(signedUrl);
    if (!upstream.ok) {
      const fallbackUrl = getAuthenticatedDeliveryUrl({ publicId: doc.storageKey, resourceType });
      upstream = await fetch(fallbackUrl);
    }
    if (!upstream.ok) throw new ApiError(502, 'Failed to fetch private document from Cloudinary.');
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${doc.originalName.replace(/[^a-zA-Z0-9._-]/g, '_')}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.send(buf);
  }

  const fullPath = resolvePrivateFilePath(doc.storageKey);
  if (!fs.existsSync(fullPath)) {
    throw new ApiError(404, 'Stored file not found on server.');
  }

  res.setHeader('Content-Type', doc.mimeType);
  res.setHeader('Content-Disposition', `inline; filename="${doc.originalName.replace(/[^a-zA-Z0-9._-]/g, '_')}"`);
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return fs.createReadStream(fullPath).pipe(res);
});

export const verifyDocument = asyncHandler(async (req, res) => {
  if (req.user.role !== 'super_admin') {
    throw new ApiError(403, 'Only Headmaster / Super Admin can verify documents.');
  }

  const { verificationStatus, verificationRemarks } = req.body;
  if (!['Pending', 'Verified', 'Rejected'].includes(verificationStatus)) {
    throw new ApiError(400, 'Invalid verification status.');
  }

  const doc = await StudentDocument.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!doc) throw new ApiError(404, 'Document not found.');

  doc.verificationStatus = verificationStatus;
  doc.verificationRemarks = verificationRemarks || '';
  doc.verifiedBy = req.user._id;
  doc.verifiedAt = new Date();
  await doc.save();

  await logAudit({
    req,
    action: `DOCUMENT_${verificationStatus.toUpperCase()}`,
    entityType: 'StudentDocument',
    entityId: doc._id,
    details: { documentType: doc.documentType, remarks: verificationRemarks },
  });

  const out = doc.toObject();
  delete out.storageKey;
  return sendSuccess(res, out, `Document marked as ${verificationStatus}.`);
});

export const listPendingDocuments = asyncHandler(async (req, res) => {
  if (req.user.role !== 'super_admin') {
    throw new ApiError(403, 'Only Headmaster / Super Admin can access document verification.');
  }

  // Show ONLY documents uploaded for new admission applications
  const appFilter = { schoolId: req.schoolId };
  if (req.query.includeAll !== 'true') {
    appFilter.status = { $nin: ['Enrolled', 'Rejected'] };
  }
  const applications = await AdmissionApplication.find(appFilter).select('_id').lean();
  const appIds = applications.map((a) => a._id);

  if (appIds.length === 0) {
    return sendSuccess(res, []);
  }

  const filter = {
    schoolId: req.schoolId,
    admissionApplicationId: { $in: appIds },
  };
  if (req.query.status && ['Pending', 'Verified', 'Rejected'].includes(req.query.status)) {
    filter.verificationStatus = req.query.status;
  }

  const docs = await StudentDocument.find(filter)
    .populate({
      path: 'admissionApplicationId',
      select: 'applicationId studentName status requestedClassId mobileNumber submittedAt createdAt',
      populate: { path: 'requestedClassId', select: 'name' },
    })
    .select('-storageKey')
    .sort({ createdAt: -1 })
    .limit(200)
    .lean();
  return sendSuccess(res, docs);
});

export const deleteDocument = asyncHandler(async (req, res) => {
  const doc = await StudentDocument.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!doc) throw new ApiError(404, 'Document not found.');
  await deletePrivateFile(doc.storageKey, doc.storageDriver, doc.mimeType);
  await doc.deleteOne();
  return sendSuccess(res, null, 'Document deleted.');
});
