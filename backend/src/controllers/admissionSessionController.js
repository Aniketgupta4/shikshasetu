import {
  AdmissionSession,
  AdmissionAlertSubscriber,
  AcademicSession,
  ClassModel,
  School,
  PopupNotification,
} from '../models/index.js';
import { computeAdmissionWindow } from '../utils/admissionWindow.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../utils/audit.js';

export async function getActiveAdmissionWindowForSchool(school) {
  const doc =
    (await AdmissionSession.findOne({ schoolId: school._id, isFeatured: true }).sort({ openingDate: -1 }).lean()) ||
    (await AdmissionSession.findOne({ schoolId: school._id }).sort({ openingDate: -1 }).lean());
  return computeAdmissionWindow(doc, school.settings?.admissionsOpen !== false);
}

async function syncAdmissionPopup(schoolId, sessionDoc, win, actorId) {
  const sourceKey = `admission-session:${sessionDoc._id}`;
  if (win.status === 'Open' || win.status === 'Closing Soon') {
    const isSoon = win.status === 'Closing Soon';
    const closeDateStr = new Date(win.effectiveClosingDate).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const title = isSoon
      ? `Admissions Closing Soon — Session ${sessionDoc.sessionName}`
      : `Admissions Open — Session ${sessionDoc.sessionName}`;
    const titleHi = isSoon
      ? `प्रवेश जल्द बंद — सत्र ${sessionDoc.sessionName}`
      : `प्रवेश प्रारंभ — सत्र ${sessionDoc.sessionName}`;
    const description =
      sessionDoc.announcementBody ||
      `Online admissions for Academic Session ${sessionDoc.sessionName} are open until ${closeDateStr}. Apply online and track your application status easily.`;
    const descriptionHi =
      sessionDoc.announcementBodyHi ||
      `शैक्षणिक सत्र ${sessionDoc.sessionName} के लिए ऑनलाइन प्रवेश ${closeDateStr} तक खुले हैं। ऑनलाइन आवेदन करें और स्थिति की जाँच करें।`;

    await PopupNotification.findOneAndUpdate(
      { schoolId, sourceKey },
      {
        $set: {
          category: isSoon ? 'Admission Deadline' : 'Admission Open',
          title,
          titleHi,
          description,
          descriptionHi,
          priority: isSoon ? 'Urgent' : 'Important',
          metaInfo: `Session ${sessionDoc.sessionName} • Last Date: ${closeDateStr}`,
          eventDate: win.effectiveClosingDate,
          actionLabel: 'Apply for Admission',
          actionLink: '/online-admission',
          status: 'published',
          showAsPopup: true,
          showInCenter: true,
          expiresAt: win.effectiveClosingDate,
          createdBy: actorId || null,
        },
      },
      { upsert: true, new: true }
    );
  } else {
    // Archive the open-admission popup when session is closed/upcoming/completed
    await PopupNotification.findOneAndUpdate(
      { schoolId, sourceKey },
      { $set: { status: 'archived', showAsPopup: false } }
    );
  }
}

export const getPublicAdmissionWindow = asyncHandler(async (_req, res) => {
  const school = await School.findOne({ isActive: true }).lean();
  if (!school) throw new ApiError(404, 'Active school not found.');
  const windowInfo = await getActiveAdmissionWindowForSchool(school);
  return sendSuccess(res, windowInfo);
});

export const subscribeAdmissionAlert = asyncHandler(async (req, res) => {
  const { parentName, mobileNumber, email, targetClass, preferredLanguage, consentGiven, sessionName } = req.body;
  if (!consentGiven) {
    throw new ApiError(400, 'Parental consent is required before saving notification contact details.');
  }
  if (!parentName || !String(parentName).trim()) {
    throw new ApiError(400, 'Parent/Guardian name is required.');
  }
  const cleanMobile = String(mobileNumber || '').replace(/\D/g, '');
  if (cleanMobile.length < 10) {
    throw new ApiError(400, 'Please enter a valid 10-digit mobile number.');
  }

  const school = await School.findOne({ isActive: true }).select('_id').lean();
  if (!school) throw new ApiError(404, 'Active school not found.');

  const featured = await AdmissionSession.findOne({ schoolId: school._id, isFeatured: true }).select('_id sessionName').lean();
  const sName = sessionName || featured?.sessionName || 'Next Session';

  const record = await AdmissionAlertSubscriber.findOneAndUpdate(
    { schoolId: school._id, mobileNumber: cleanMobile, sessionName: sName },
    {
      $set: {
        admissionSessionId: featured?._id || null,
        parentName: String(parentName).trim(),
        email: String(email || '').trim().toLowerCase(),
        targetClass: targetClass || 'Class 9',
        preferredLanguage: preferredLanguage === 'hi' ? 'hi' : 'en',
        consentGiven: true,
        consentAt: new Date(),
        status: 'active',
      },
    },
    { upsert: true, new: true }
  );

  return sendSuccess(res, record, 'You will be notified when admissions open.', 201);
});

export const listAdmissionSessions = asyncHandler(async (req, res) => {
  const school = await School.findById(req.schoolId).lean();
  const sessions = await AdmissionSession.find({ schoolId: req.schoolId }).sort({ openingDate: -1 }).lean();
  const subscribers = await AdmissionAlertSubscriber.find({ schoolId: req.schoolId })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  const items = sessions.map((s) => ({
    ...s,
    computed: computeAdmissionWindow(s, school?.settings?.admissionsOpen !== false),
  }));
  return sendSuccess(res, { items, subscribers });
});

export const createAdmissionSession = asyncHandler(async (req, res) => {
  const {
    sessionName,
    openingDate,
    closingDate,
    closingSoonDays = 14,
    timezone = 'Asia/Kolkata',
    manualOverride = 'auto',
    eligibleClasses,
    requiredDocuments,
    eligibilityCriteria,
    eligibilityCriteriaHi,
    guidelines,
    guidelinesHi,
    announcementTitle,
    announcementTitleHi,
    announcementBody,
    announcementBodyHi,
    instructions,
    instructionsHi,
    contactInfo,
    contactInfoHi,
    isFeatured = true,
  } = req.body;

  if (!sessionName || !openingDate || !closingDate) {
    throw new ApiError(400, 'Session name, opening date, and closing date are required.');
  }
  const open = new Date(openingDate);
  const close = new Date(closingDate);
  if (Number.isNaN(open.getTime()) || Number.isNaN(close.getTime()) || close <= open) {
    throw new ApiError(400, 'Closing date must be after the opening date.');
  }

  let classesList = eligibleClasses;
  if (!Array.isArray(classesList) || classesList.length === 0) {
    const dbClasses = await ClassModel.find({ schoolId: req.schoolId, isActive: true }).sort({ numericLevel: 1 }).lean();
    classesList = dbClasses.map((c) => ({
      classId: c._id,
      className: c.name,
      numericLevel: c.numericLevel,
      enabled: true,
      seats: 0,
      streams: c.numericLevel >= 11 ? (c.streams?.length ? c.streams : ['Science', 'Commerce', 'Arts']) : [],
    }));
  }

  // Ensure matching AcademicSession exists or link it
  let academicSession = await AcademicSession.findOne({ schoolId: req.schoolId, name: String(sessionName).trim() });
  if (!academicSession) {
    academicSession = await AcademicSession.create({
      schoolId: req.schoolId,
      name: String(sessionName).trim(),
      startDate: open,
      endDate: new Date(close.getFullYear() + 1, 2, 31),
      status: 'upcoming',
    });
  }

  if (isFeatured) {
    await AdmissionSession.updateMany({ schoolId: req.schoolId }, { $set: { isFeatured: false } });
  }

  const doc = await AdmissionSession.create({
    schoolId: req.schoolId,
    sessionName: String(sessionName).trim(),
    academicSessionId: academicSession._id,
    openingDate: open,
    closingDate: close,
    closingSoonDays: Number(closingSoonDays) || 14,
    timezone,
    manualOverride,
    eligibleClasses: classesList,
    ...(requiredDocuments ? { requiredDocuments } : {}),
    eligibilityCriteria: eligibilityCriteria || '',
    eligibilityCriteriaHi: eligibilityCriteriaHi || '',
    guidelines: guidelines || '',
    guidelinesHi: guidelinesHi || '',
    announcementTitle: announcementTitle || '',
    announcementTitleHi: announcementTitleHi || '',
    announcementBody: announcementBody || '',
    announcementBodyHi: announcementBodyHi || '',
    instructions: instructions || '',
    instructionsHi: instructionsHi || '',
    contactInfo: contactInfo || '',
    contactInfoHi: contactInfoHi || '',
    isFeatured: Boolean(isFeatured),
    updatedBy: req.user._id,
  });

  const win = computeAdmissionWindow(doc);
  if (doc.isFeatured) {
    await syncAdmissionPopup(req.schoolId, doc, win, req.user._id);
  }

  await logAudit({
    req,
    action: 'ADMISSION_SESSION_CREATED',
    entityType: 'AdmissionSession',
    entityId: doc._id,
    details: { sessionName: doc.sessionName, openingDate: doc.openingDate, closingDate: doc.closingDate, manualOverride },
  });

  return sendSuccess(res, { ...doc.toObject(), computed: win }, 'Admission session created successfully.', 201);
});

export const updateAdmissionSession = asyncHandler(async (req, res) => {
  const doc = await AdmissionSession.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!doc) throw new ApiError(404, 'Admission session not found.');

  const prev = {
    openingDate: doc.openingDate,
    closingDate: doc.closingDate,
    manualOverride: doc.manualOverride,
    extensionUntil: doc.extensionUntil,
  };

  const fields = [
    'sessionName', 'openingDate', 'closingDate', 'closingSoonDays', 'timezone',
    'manualOverride', 'eligibleClasses', 'requiredDocuments',
    'eligibilityCriteria', 'eligibilityCriteriaHi', 'guidelines', 'guidelinesHi',
    'announcementTitle', 'announcementTitleHi', 'announcementBody', 'announcementBodyHi',
    'instructions', 'instructionsHi', 'contactInfo', 'contactInfoHi', 'isFeatured',
  ];
  for (const f of fields) {
    if (req.body[f] !== undefined) doc[f] = req.body[f];
  }
  if (doc.closingDate <= doc.openingDate) {
    throw new ApiError(400, 'Closing date must be after opening date.');
  }
  if (req.body.isFeatured === true) {
    await AdmissionSession.updateMany({ schoolId: req.schoolId, _id: { $ne: doc._id } }, { $set: { isFeatured: false } });
  }
  doc.updatedBy = req.user._id;
  await doc.save();

  const win = computeAdmissionWindow(doc);
  if (doc.isFeatured) {
    await syncAdmissionPopup(req.schoolId, doc, win, req.user._id);
  }

  await logAudit({
    req,
    action: 'ADMISSION_SESSION_UPDATED',
    entityType: 'AdmissionSession',
    entityId: doc._id,
    details: { sessionName: doc.sessionName, previous: prev, updated: { openingDate: doc.openingDate, closingDate: doc.closingDate, manualOverride: doc.manualOverride } },
  });

  return sendSuccess(res, { ...doc.toObject(), computed: win }, 'Admission session updated.');
});

export const overrideAdmissionSession = asyncHandler(async (req, res) => {
  const { manualOverride, reason } = req.body;
  if (!['auto', 'open', 'closed', 'under_review', 'completed'].includes(manualOverride)) {
    throw new ApiError(400, 'Invalid override value.');
  }
  const doc = await AdmissionSession.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!doc) throw new ApiError(404, 'Admission session not found.');

  const prev = doc.manualOverride;
  doc.manualOverride = manualOverride;
  doc.updatedBy = req.user._id;
  await doc.save();

  const win = computeAdmissionWindow(doc);
  if (doc.isFeatured) {
    await syncAdmissionPopup(req.schoolId, doc, win, req.user._id);
  }

  await logAudit({
    req,
    action: 'ADMISSION_WINDOW_OVERRIDE',
    entityType: 'AdmissionSession',
    entityId: doc._id,
    details: { sessionName: doc.sessionName, from: prev, to: manualOverride, reason: reason || '' },
  });

  return sendSuccess(res, { ...doc.toObject(), computed: win }, `Admission status override set to ${manualOverride}.`);
});

export const extendAdmissionSession = asyncHandler(async (req, res) => {
  const { extensionUntil, extensionReason } = req.body;
  if (!extensionUntil) throw new ApiError(400, 'New extension date is required.');
  const ext = new Date(extensionUntil);
  if (Number.isNaN(ext.getTime())) throw new ApiError(400, 'Invalid extension date.');

  const doc = await AdmissionSession.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!doc) throw new ApiError(404, 'Admission session not found.');
  if (ext <= doc.openingDate) throw new ApiError(400, 'Extension date must be after opening date.');

  doc.extensionUntil = ext;
  doc.extensionReason = String(extensionReason || 'Authorized deadline extension by Headmaster').trim();
  if (doc.manualOverride === 'closed') doc.manualOverride = 'auto';
  doc.updatedBy = req.user._id;
  await doc.save();

  const win = computeAdmissionWindow(doc);
  if (doc.isFeatured) {
    await syncAdmissionPopup(req.schoolId, doc, win, req.user._id);
  }

  await logAudit({
    req,
    action: 'ADMISSION_DEADLINE_EXTENDED',
    entityType: 'AdmissionSession',
    entityId: doc._id,
    details: { sessionName: doc.sessionName, extensionUntil: ext, reason: doc.extensionReason },
  });

  return sendSuccess(res, { ...doc.toObject(), computed: win }, 'Admission deadline extended successfully.');
});

export const deleteAdmissionSession = asyncHandler(async (req, res) => {
  const doc = await AdmissionSession.findOneAndDelete({ _id: req.params.id, schoolId: req.schoolId });
  if (!doc) throw new ApiError(404, 'Admission session not found.');
  await logAudit({
    req,
    action: 'ADMISSION_SESSION_DELETED',
    entityType: 'AdmissionSession',
    entityId: doc._id,
    details: { sessionName: doc.sessionName },
  });
  return sendSuccess(res, null, 'Admission session deleted.');
});
