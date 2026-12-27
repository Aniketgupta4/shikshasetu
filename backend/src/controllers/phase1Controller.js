import crypto from 'crypto';
import QRCode from 'qrcode';
import PDFDocument from 'pdfkit';
import {
  School,
  AdmissionApplication,
  Student,
  StudentDocument,
  WhatsAppTemplate,
  WhatsAppLog,
} from '../models/index.js';
import { DEFAULT_WHATSAPP_TEMPLATES } from '../models/WhatsAppTemplate.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../utils/audit.js';

function formatIndianPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length >= 11 && digits.length <= 15) return digits;
  return '';
}

function interpolateTemplate(tpl, vars = {}) {
  return String(tpl || '').replace(/\{\{(\w+)\}\}/g, (_, k) => String(vars[k] ?? ''));
}

function pdfBuffer(buildFn, opts = { size: 'A4', margin: 36 }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument(opts);
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    buildFn(doc);
    doc.end();
  });
}

async function ensureTemplates(schoolId) {
  const existing = await WhatsAppTemplate.find({ schoolId }).lean();
  const haveKeys = new Set(existing.map((e) => e.eventKey));
  const missing = DEFAULT_WHATSAPP_TEMPLATES.filter((t) => !haveKeys.has(t.eventKey));
  if (missing.length) {
    await WhatsAppTemplate.insertMany(missing.map((t) => ({ ...t, schoolId })));
  }
  return WhatsAppTemplate.find({ schoolId }).sort({ eventKey: 1 }).lean();
}

// ---------- WhatsApp Click-to-Send ----------

export const listWhatsAppTemplates = asyncHandler(async (req, res) => {
  const templates = await ensureTemplates(req.schoolId);
  return sendSuccess(res, templates);
});

export const updateWhatsAppTemplate = asyncHandler(async (req, res) => {
  const { eventKey } = req.params;
  const { bodyEn, bodyHi, isActive, label, labelHi } = req.body;
  const tpl = await WhatsAppTemplate.findOneAndUpdate(
    { schoolId: req.schoolId, eventKey },
    {
      $set: {
        ...(bodyEn !== undefined ? { bodyEn } : {}),
        ...(bodyHi !== undefined ? { bodyHi } : {}),
        ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
        ...(label ? { label } : {}),
        ...(labelHi !== undefined ? { labelHi } : {}),
        updatedBy: req.user._id,
      },
    },
    { new: true }
  );
  if (!tpl) throw new ApiError(404, 'WhatsApp template not found.');
  await logAudit({
    req,
    action: 'WHATSAPP_TEMPLATE_UPDATED',
    entityType: 'WhatsAppTemplate',
    entityId: tpl._id,
    details: { eventKey },
  });
  return sendSuccess(res, tpl, 'WhatsApp template saved.');
});

export const buildWhatsAppLink = asyncHandler(async (req, res) => {
  const { eventKey, recipientPhone, recipientName, language = 'hi', variables = {}, entityType = '', entityId = null, consentConfirmed = true } = req.body;
  const formattedPhone = formatIndianPhone(recipientPhone);
  if (!formattedPhone) {
    throw new ApiError(400, 'Please provide a valid 10-digit mobile number.');
  }
  if (!consentConfirmed) {
    throw new ApiError(400, 'Please confirm consent before generating a WhatsApp link.');
  }

  const templates = await ensureTemplates(req.schoolId);
  const tpl = templates.find((t) => t.eventKey === eventKey);
  if (!tpl || !tpl.isActive) {
    throw new ApiError(404, 'Active WhatsApp template not found for this event.');
  }

  const school = await School.findById(req.schoolId).select('name nameHi').lean();
  const siteBase = env.corsOrigin.split(',')[0].trim().replace(/\/+$/, '');
  const mergedVars = {
    schoolName: language === 'hi' && school?.nameHi ? school.nameHi : school?.name || 'ShikshaSetu School',
    link: `${siteBase}/track-application`,
    ...variables,
  };
  const message = interpolateTemplate(language === 'hi' ? tpl.bodyHi : tpl.bodyEn, mergedVars);
  const waUrl = `https://wa.me/${formattedPhone}?text=${encodeURIComponent(message)}`;

  const log = await WhatsAppLog.create({
    schoolId: req.schoolId,
    eventKey,
    recipientPhone: formattedPhone,
    recipientName: recipientName || '',
    language: language === 'hi' ? 'hi' : 'en',
    entityType,
    entityId: entityId || null,
    messagePreview: message.slice(0, 500),
    consentConfirmed: true,
    openedBy: req.user._id,
    openedByName: req.user.name,
    actionStatus: 'link_generated',
  });

  return sendSuccess(res, {
    waUrl,
    message,
    phone: formattedPhone,
    logId: log._id,
    notice: 'Click-to-send link generated. Please review and press Send inside WhatsApp manually.',
  });
});

export const markWhatsAppOpened = asyncHandler(async (req, res) => {
  await WhatsAppLog.findOneAndUpdate(
    { _id: req.params.id, schoolId: req.schoolId },
    { $set: { actionStatus: 'link_opened' } }
  );
  return sendSuccess(res, { recorded: true });
});

export const listWhatsAppLogs = asyncHandler(async (req, res) => {
  const logs = await WhatsAppLog.find({ schoolId: req.schoolId }).sort({ createdAt: -1 }).limit(100).lean();
  return sendSuccess(res, logs);
});

// ---------- Admission Acknowledgement PDF with QR Code ----------

async function buildAdmissionReceiptPdfBuffer(app, school, docsCount) {
  const siteBase = env.corsOrigin.split(',')[0].trim().replace(/\/+$/, '');
  const verifyUrl = `${siteBase}/track-application?token=${app.trackingToken}`;
  const qrPng = await QRCode.toBuffer(verifyUrl, { width: 140, margin: 1, color: { dark: '#0F2A4A', light: '#FFFFFF' } });

  return pdfBuffer((doc) => {
    // Border
    doc.rect(24, 24, 547, 794).lineWidth(1.5).strokeColor('#EA580C').stroke();

    // Header Band
    doc.rect(24, 24, 547, 86).fill('#0F2A4A');
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(18).text(school?.name || 'ShikshaSetu School', 40, 42, { width: 515, align: 'center' });
    doc.font('Helvetica').fontSize(9.5).fillColor('#FED7AA').text(`${school?.address || ''} ${school?.city || ''} ${school?.state || ''}`, 40, 68, { width: 515, align: 'center' });
    doc.fontSize(9).fillColor('#E2E8F0').text(`School Code: ${school?.code || 'SS-001'}  |  Phone: ${school?.phone || '-'}  |  Email: ${school?.email || '-'}`, 40, 84, { width: 515, align: 'center' });

    // Title
    doc.fillColor('#EA580C').font('Helvetica-Bold').fontSize(14).text('ADMISSION ACKNOWLEDGEMENT SLIP', 40, 128, { width: 515, align: 'center' });
    doc.moveTo(160, 148).lineTo(435, 148).lineWidth(1.5).strokeColor('#F97316').stroke();

    // Reference Box + QR
    doc.rect(40, 162, 375, 76).fillAndStroke('#FFF7ED', '#FDBA74');
    doc.fillColor('#0F2A4A').font('Helvetica-Bold').fontSize(10).text('APPLICATION / REFERENCE ID', 55, 174);
    doc.fillColor('#EA580C').font('Helvetica-Bold').fontSize(18).text(app.applicationId, 55, 190);
    doc.fillColor('#475569').font('Helvetica').fontSize(9.5).text(`Status: ${app.status}   |   Submitted: ${app.submittedAt ? new Date(app.submittedAt).toLocaleDateString('en-IN') : new Date(app.createdAt).toLocaleDateString('en-IN')}`, 55, 217);

    doc.image(qrPng, 435, 156, { width: 112, height: 112 });
    doc.fontSize(7.5).fillColor('#475569').text('Scan to track status', 435, 268, { width: 112, align: 'center' });

    // Applicant Details Table
    let y = 290;
    doc.fillColor('#0F2A4A').font('Helvetica-Bold').fontSize(11.5).text('Applicant Summary', 42, y);
    y += 18;
    const rows = [
      ['Student Name', app.studentName],
      ['Applied Class / Stream', `${app.requestedClassId?.name || '-'} ${app.stream && app.stream !== 'General' ? `(${app.stream})` : ''}`],
      ['Academic Session', app.sessionId?.name || '-'],
      ['Date of Birth / Gender', `${new Date(app.dateOfBirth).toLocaleDateString('en-IN')} / ${app.gender}`],
      ['Father / Mother Name', `${app.fatherName} / ${app.motherName}`],
      ['Registered Mobile', app.mobileNumber],
      ['Previous School', `${app.previousSchool} (${app.previousClass})`],
      ['Uploaded Documents', `${docsCount} file(s) submitted securely`],
    ];
    rows.forEach(([k, v], i) => {
      doc.rect(40, y, 515, 26).fillAndStroke(i % 2 === 0 ? '#FFFFFF' : '#F8FAFC', '#E2E8F0');
      doc.fillColor('#475569').font('Helvetica-Bold').fontSize(9.5).text(k, 52, y + 8, { width: 170 });
      doc.fillColor('#0F172A').font('Helvetica').fontSize(9.5).text(String(v || '-'), 230, y + 8, { width: 315 });
      y += 26;
    });

    // Instructions
    y += 20;
    doc.rect(40, y, 515, 92).fillAndStroke('#F8FAFC', '#CBD5E1');
    doc.fillColor('#0F2A4A').font('Helvetica-Bold').fontSize(10).text('Important Instructions', 52, y + 12);
    doc.fillColor('#334155').font('Helvetica').fontSize(9).text(
      '1. Keep this Acknowledgement Slip and Application ID safe for future verification.\n' +
        '2. Scan the QR code above anytime to check real-time admission status.\n' +
        '3. If the school requests document corrections, update them from the online portal before final approval.\n' +
        '4. This slip confirms application submission only — final admission is subject to document verification.',
      52,
      y + 30,
      { width: 490, lineGap: 4 }
    );

    doc.fontSize(8).fillColor('#64748B').text(
      `Generated on ${new Date().toLocaleString('en-IN')} • ShikshaSetu Official School Portal`,
      40,
      780,
      { width: 515, align: 'center' }
    );
  });
}

export const downloadAdmissionReceiptPdf = asyncHandler(async (req, res) => {
  const app = await AdmissionApplication.findOne({ _id: req.params.id, schoolId: req.schoolId })
    .populate('requestedClassId', 'name')
    .populate('sessionId', 'name');
  if (!app) throw new ApiError(404, 'Admission application not found.');
  if (req.user.role === 'parent' && String(app.parentUserId) !== String(req.user._id)) {
    throw new ApiError(403, 'Not authorized.');
  }
  if (!app.trackingToken) {
    app.trackingToken = crypto.randomBytes(16).toString('hex');
    await app.save();
  }
  const [school, docsCount] = await Promise.all([
    School.findById(req.schoolId).lean(),
    StudentDocument.countDocuments({ schoolId: req.schoolId, admissionApplicationId: app._id }),
  ]);
  const buf = await buildAdmissionReceiptPdfBuffer(app, school, docsCount);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="Acknowledgement_${app.applicationId}.pdf"`);
  res.send(buf);
});

export const verifyAdmissionByToken = asyncHandler(async (req, res) => {
  const app = await AdmissionApplication.findOne({ trackingToken: req.params.token })
    .populate('requestedClassId', 'name')
    .populate('sessionId', 'name')
    .select('applicationId studentName status stream requestedClassId sessionId submittedAt updatedAt correctionMessage history')
    .lean();
  if (!app) throw new ApiError(404, 'Invalid or expired tracking token.');
  // Public privacy: expose ONLY non-sensitive status fields!
  return sendSuccess(res, {
    applicationId: app.applicationId,
    studentName: app.studentName,
    className: app.requestedClassId?.name || '',
    stream: app.stream,
    sessionName: app.sessionId?.name || '',
    status: app.status,
    submittedAt: app.submittedAt,
    updatedAt: app.updatedAt,
    correctionPending: app.status === 'Correction Requested',
  });
});

export const downloadPublicAdmissionReceiptPdf = asyncHandler(async (req, res) => {
  const app = await AdmissionApplication.findOne({ trackingToken: req.params.token })
    .populate('requestedClassId', 'name')
    .populate('sessionId', 'name');
  if (!app) throw new ApiError(404, 'Invalid tracking token.');
  const [school, docsCount] = await Promise.all([
    School.findById(app.schoolId).lean(),
    StudentDocument.countDocuments({ schoolId: app.schoolId, admissionApplicationId: app._id }),
  ]);
  const buf = await buildAdmissionReceiptPdfBuffer(app, school, docsCount);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="Acknowledgement_${app.applicationId}.pdf"`);
  res.send(buf);
});

// ---------- Printable Student ID Card PDF with QR Code ----------

export const downloadStudentIdCardPdf = asyncHandler(async (req, res) => {
  const student = await Student.findOne({ _id: req.params.id, schoolId: req.schoolId })
    .populate('classId', 'name')
    .populate('sectionId', 'name')
    .populate('sessionId', 'name');
  if (!student) throw new ApiError(404, 'Student not found.');
  if (req.user.role === 'parent' && String(student.parentUserId) !== String(req.user._id)) {
    throw new ApiError(403, 'Not authorized.');
  }
  if (req.user.role === 'student' && String(student.userId) !== String(req.user._id)) {
    throw new ApiError(403, 'Not authorized.');
  }
  if (!student.verificationToken) {
    student.verificationToken = crypto.randomBytes(16).toString('hex');
    await student.save();
  }
  const school = await School.findById(req.schoolId).lean();
  const siteBase = env.corsOrigin.split(',')[0].trim().replace(/\/+$/, '');
  const verifyUrl = `${siteBase}/track-application?studentToken=${student.verificationToken}`;
  const qrPng = await QRCode.toBuffer(verifyUrl, { width: 120, margin: 1, color: { dark: '#0F2A4A', light: '#FFFFFF' } });

  // CR80-proportioned landscape ID card centered nicely on an A4 printable sheet
  const buf = await pdfBuffer((doc) => {
    const cx = 140;
    const cy = 120;
    const cw = 315;
    const ch = 198;

    doc.font('Helvetica-Bold').fontSize(11).fillColor('#475569').text('PRINTABLE STUDENT IDENTITY CARD (CUT ALONG BORDER)', 40, 82, { width: 515, align: 'center' });

    // Card outer border
    doc.roundedRect(cx, cy, cw, ch, 10).lineWidth(1.5).strokeColor('#0F2A4A').stroke();
    // Orange top stripe + Navy header
    doc.roundedRect(cx, cy, cw, 48, 8).fill('#0F2A4A');
    doc.rect(cx, cy + 44, cw, 5).fill('#EA580C');
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(11.5).text(school?.name || 'ShikshaSetu School', cx + 10, cy + 10, { width: cw - 20, align: 'center' });
    doc.font('Helvetica').fontSize(7.5).fillColor('#FED7AA').text(`STUDENT IDENTITY CARD  •  SESSION ${student.sessionId?.name || ''}`, cx + 10, cy + 29, { width: cw - 20, align: 'center' });

    // Avatar box (placeholder initials — safe offline)
    doc.roundedRect(cx + 14, cy + 62, 62, 74, 6).fillAndStroke('#FFF7ED', '#EA580C');
    doc.fillColor('#EA580C').font('Helvetica-Bold').fontSize(22).text(
      (student.fullName || 'S').slice(0, 1).toUpperCase(),
      cx + 14,
      cy + 85,
      { width: 62, align: 'center' }
    );

    // Details
    let y = cy + 62;
    const info = [
      ['Name', student.fullName],
      ['Class / Sec', `${student.classId?.name || ''} - ${student.sectionId?.name || ''}`],
      ['Admission No', student.admissionNumber],
      ['Roll No', student.rollNumber || '-'],
      ['DOB', new Date(student.dateOfBirth).toLocaleDateString('en-IN')],
    ];
    info.forEach(([k, v]) => {
      doc.fillColor('#64748B').font('Helvetica-Bold').fontSize(7).text(`${k}:`, cx + 88, y, { width: 58 });
      doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(8.2).text(String(v || '-'), cx + 144, y, { width: 100 });
      y += 15;
    });

    // QR Code
    doc.image(qrPng, cx + cw - 66, cy + 64, { width: 54, height: 54 });
    doc.fillColor('#64748B').font('Helvetica').fontSize(5.5).text('Verify ID', cx + cw - 66, cy + 120, { width: 54, align: 'center' });

    // Footer strip
    doc.rect(cx, cy + ch - 30, cw, 30).fill('#F8FAFC');
    doc.moveTo(cx, cy + ch - 30).lineTo(cx + cw, cy + ch - 30).lineWidth(0.5).strokeColor('#CBD5E1').stroke();
    doc.fillColor('#0F2A4A').font('Helvetica-Bold').fontSize(6.8).text(
      `Phone: ${school?.phone || '-'}  |  ${school?.city || ''}, ${school?.state || ''}`,
      cx + 12,
      cy + ch - 19,
      { width: cw - 24, align: 'center' }
    );

    // Cut guide
    doc.dash(4, { space: 4 }).rect(cx - 8, cy - 8, cw + 16, ch + 16).lineWidth(0.5).strokeColor('#94A3B8').stroke().undash();
    doc.fillColor('#64748B').font('Helvetica').fontSize(8.5).text(
      `Official ID generated via ShikshaSetu on ${new Date().toLocaleDateString('en-IN')}.`,
      40,
      cy + ch + 30,
      { width: 515, align: 'center' }
    );
  });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="StudentID_${student.studentId}.pdf"`);
  res.send(buf);
});

export const verifyStudentByToken = asyncHandler(async (req, res) => {
  const student = await Student.findOne({ verificationToken: req.params.token })
    .populate('classId', 'name')
    .populate('sectionId', 'name')
    .populate('sessionId', 'name')
    .select('fullName classId sectionId sessionId status admissionNumber')
    .lean();
  if (!student) throw new ApiError(404, 'Invalid student verification QR.');
  return sendSuccess(res, {
    verified: true,
    fullName: student.fullName,
    className: `${student.classId?.name || ''} - ${student.sectionId?.name || ''}`,
    sessionName: student.sessionId?.name || '',
    status: student.status,
  });
});
