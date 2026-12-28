import fs from 'fs';
import multer from 'multer';
import { ClassModel, QuestionPaper, School, Subject } from '../models/index.js';
import {
  savePrivateFile,
  resolvePrivateFilePath,
  deletePrivateFile,
  matchesMagicBytes,
} from '../config/storage.js';
import { getSignedPrivateUrl } from '../config/cloudinary.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../utils/audit.js';

export const uploadPaperFiles = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024, files: 2 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype !== 'application/pdf') {
      return cb(new ApiError(400, 'Only PDF files are allowed for Question Papers & Solutions.'));
    }
    cb(null, true);
  },
}).fields([
  { name: 'paperFile', maxCount: 1 },
  { name: 'solutionFile', maxCount: 1 },
]);

function sanitizePaper(doc) {
  const o = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  delete o.paperStorageKey;
  delete o.solutionStorageKey;
  o.hasSolution = Boolean(o.solutionOriginalName);
  return o;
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
  if (query.examYear) filter.examYear = Number(query.examYear);
  if (query.featured === 'true') filter.isFeaturedOnHomepage = true;
  if (query.recommended === 'true') filter.isRecommended = true;
  if (query.search) {
    filter.$or = [
      { title: { $regex: query.search, $options: 'i' } },
      { titleHi: { $regex: query.search, $options: 'i' } },
      { description: { $regex: query.search, $options: 'i' } },
    ];
  }
  return filter;
}

async function streamStoredPdf(res, { storageDriver, storageKey, originalName, mode }) {
  const safeName = String(originalName || 'paper.pdf').replace(/[^a-zA-Z0-9._-]/g, '_');
  const disp = mode === 'attachment' ? 'attachment' : 'inline';

  if (storageDriver === 'cloudinary') {
    const signedUrl = getSignedPrivateUrl({ publicId: storageKey, resourceType: 'raw' });
    const upstream = await fetch(signedUrl);
    if (!upstream.ok) throw new ApiError(502, 'Failed to fetch PDF from Cloudinary.');
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `${disp}; filename="${safeName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=300');
    return res.send(buf);
  }

  const fullPath = resolvePrivateFilePath(storageKey);
  if (!fs.existsSync(fullPath)) throw new ApiError(404, 'PDF file not found on server.');
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `${disp}; filename="${safeName}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return fs.createReadStream(fullPath).pipe(res);
}

// ============================================================
// PUBLIC ENDPOINTS (No Login Required)
// ============================================================

export const listPublicPapers = asyncHandler(async (req, res) => {
  const schoolId = await resolveDefaultSchoolId(req);
  const filter = buildFilter(req.query, {
    schoolId,
    isPublished: true,
    visibility: 'public',
  });
  const limit = Math.min(100, Math.max(1, Number(req.query.limit || 60)));

  const [papers, classes, subjects, years] = await Promise.all([
    QuestionPaper.find(filter)
      .populate('classId', 'name')
      .populate('subjectId', 'name code')
      .select('-paperStorageKey -solutionStorageKey')
      .sort({ isRecommended: -1, examYear: -1, downloadCount: -1, createdAt: -1 })
      .limit(limit)
      .lean(),
    ClassModel.find({ schoolId }).sort({ name: 1 }).select('name').lean(),
    Subject.find({ schoolId }).sort({ name: 1 }).select('name code').lean(),
    QuestionPaper.distinct('examYear', { schoolId, isPublished: true, visibility: 'public' }),
  ]);

  return sendSuccess(res, {
    papers: papers.map((p) => ({ ...p, hasSolution: Boolean(p.solutionOriginalName) })),
    classes,
    subjects,
    years: years.sort((a, b) => b - a),
  });
});

export const servePublicPaperFile = asyncHandler(async (req, res) => {
  const schoolId = await resolveDefaultSchoolId(req);
  const paper = await QuestionPaper.findOne({
    _id: req.params.id,
    schoolId,
    isPublished: true,
    visibility: 'public',
  });
  if (!paper) throw new ApiError(404, 'Question paper not found.');

  const kind = req.query.kind === 'solution' ? 'solution' : 'paper';
  const mode = req.query.mode === 'attachment' ? 'attachment' : 'inline';

  if (kind === 'solution' && !paper.solutionStorageKey) {
    throw new ApiError(404, 'No solution PDF attached for this paper.');
  }

  // Track counters asynchronously
  const incField = mode === 'attachment' ? 'downloadCount' : 'viewCount';
  await QuestionPaper.updateOne({ _id: paper._id }, { $inc: { [incField]: 1 } });

  return streamStoredPdf(res, {
    storageDriver: kind === 'solution' ? paper.solutionStorageDriver : paper.paperStorageDriver,
    storageKey: kind === 'solution' ? paper.solutionStorageKey : paper.paperStorageKey,
    originalName: kind === 'solution' ? paper.solutionOriginalName : paper.paperOriginalName,
    mode,
  });
});

// ============================================================
// AUTHENTICATED ENDPOINTS (Admin / Teacher / Student / Parent)
// ============================================================

export const listPapers = asyncHandler(async (req, res) => {
  const base = { schoolId: req.schoolId };
  if (req.user.role === 'student' || req.user.role === 'parent') {
    base.isPublished = true;
  } else if (req.user.role === 'teacher' && req.query.mine === 'true') {
    base.uploadedBy = req.user._id;
  }

  const filter = buildFilter(req.query, base);
  const [papers, years] = await Promise.all([
    QuestionPaper.find(filter)
      .populate('classId', 'name')
      .populate('subjectId', 'name code')
      .select('-paperStorageKey -solutionStorageKey')
      .sort({ isRecommended: -1, examYear: -1, createdAt: -1 })
      .limit(200)
      .lean(),
    QuestionPaper.distinct('examYear', { schoolId: req.schoolId }),
  ]);

  return sendSuccess(res, {
    papers: papers.map((p) => ({ ...p, hasSolution: Boolean(p.solutionOriginalName) })),
    years: years.sort((a, b) => b - a),
  });
});

export const serveAuthPaperFile = asyncHandler(async (req, res) => {
  const paper = await QuestionPaper.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!paper) throw new ApiError(404, 'Question paper not found.');
  if ((req.user.role === 'student' || req.user.role === 'parent') && !paper.isPublished) {
    throw new ApiError(403, 'This paper is not published yet.');
  }

  const kind = req.query.kind === 'solution' ? 'solution' : 'paper';
  const mode = req.query.mode === 'attachment' ? 'attachment' : 'inline';

  if (kind === 'solution' && !paper.solutionStorageKey) {
    throw new ApiError(404, 'No solution PDF attached for this paper.');
  }

  const incField = mode === 'attachment' ? 'downloadCount' : 'viewCount';
  await QuestionPaper.updateOne({ _id: paper._id }, { $inc: { [incField]: 1 } });

  return streamStoredPdf(res, {
    storageDriver: kind === 'solution' ? paper.solutionStorageDriver : paper.paperStorageDriver,
    storageKey: kind === 'solution' ? paper.solutionStorageKey : paper.paperStorageKey,
    originalName: kind === 'solution' ? paper.solutionOriginalName : paper.paperOriginalName,
    mode,
  });
});

export const createPaper = asyncHandler(async (req, res) => {
  const paperFile = req.files?.paperFile?.[0];
  const solutionFile = req.files?.solutionFile?.[0];
  if (!paperFile) throw new ApiError(400, 'Question paper PDF file is required.');
  if (!matchesMagicBytes(paperFile.buffer, 'application/pdf')) {
    throw new ApiError(400, 'Uploaded question paper is not a valid PDF file.');
  }
  if (solutionFile && !matchesMagicBytes(solutionFile.buffer, 'application/pdf')) {
    throw new ApiError(400, 'Uploaded solution file is not a valid PDF file.');
  }

  const {
    title,
    titleHi,
    description,
    descriptionHi,
    classId,
    stream,
    subjectId,
    category,
    examYear,
    medium,
    visibility,
    isPublished,
    isFeaturedOnHomepage,
    isRecommended,
    linkedOnlineTestId,
  } = req.body;

  if (!title || !classId || !examYear) {
    throw new ApiError(400, 'Title, Class, and Exam Year are required.');
  }

  const savedPaper = await savePrivateFile({
    buffer: paperFile.buffer,
    mimeType: 'application/pdf',
    schoolId: req.schoolId,
  });

  let savedSolution = null;
  if (solutionFile) {
    savedSolution = await savePrivateFile({
      buffer: solutionFile.buffer,
      mimeType: 'application/pdf',
      schoolId: req.schoolId,
    });
  }

  const doc = await QuestionPaper.create({
    schoolId: req.schoolId,
    uploadedBy: req.user._id,
    uploadedByName: req.user.name || '',
    title: String(title).trim(),
    titleHi: String(titleHi || '').trim(),
    description: String(description || '').trim(),
    descriptionHi: String(descriptionHi || '').trim(),
    classId,
    stream: ['General', 'Science', 'Commerce', 'Arts'].includes(stream) ? stream : 'General',
    subjectId: subjectId || null,
    category: ['PYQ', 'Model Paper', 'Pre-Board', 'Half-Yearly', 'Blueprint', 'Marking Scheme', 'Other'].includes(category) ? category : 'PYQ',
    examYear: Number(examYear),
    medium: ['Hindi', 'English', 'Bilingual'].includes(medium) ? medium : 'Bilingual',
    visibility: visibility === 'students_only' ? 'students_only' : 'public',
    isPublished: isPublished !== 'false' && isPublished !== false,
    isFeaturedOnHomepage: isFeaturedOnHomepage !== 'false' && isFeaturedOnHomepage !== false,
    isRecommended: isRecommended === 'true' || isRecommended === true,
    linkedOnlineTestId: linkedOnlineTestId || null,
    paperStorageDriver: savedPaper.storageDriver,
    paperStorageKey: savedPaper.storageKey,
    paperOriginalName: paperFile.originalname.slice(0, 140),
    paperSizeBytes: paperFile.size,
    solutionStorageDriver: savedSolution?.storageDriver || '',
    solutionStorageKey: savedSolution?.storageKey || '',
    solutionOriginalName: solutionFile ? solutionFile.originalname.slice(0, 140) : '',
    solutionSizeBytes: solutionFile?.size || 0,
  });

  await logAudit({
    req,
    action: 'QUESTION_PAPER_UPLOADED',
    entityType: 'QuestionPaper',
    entityId: doc._id,
    details: { title: doc.title, category: doc.category, examYear: doc.examYear },
  });

  return sendSuccess(res, sanitizePaper(doc), 'Question paper uploaded successfully.', 201);
});

export const updatePaper = asyncHandler(async (req, res) => {
  const paper = await QuestionPaper.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!paper) throw new ApiError(404, 'Question paper not found.');
  if (req.user.role === 'teacher' && String(paper.uploadedBy) !== String(req.user._id)) {
    throw new ApiError(403, 'You can only edit papers uploaded by you.');
  }

  const fields = [
    'title', 'titleHi', 'description', 'descriptionHi', 'classId', 'stream',
    'subjectId', 'category', 'examYear', 'medium', 'visibility',
    'isPublished', 'isFeaturedOnHomepage', 'isRecommended', 'linkedOnlineTestId',
  ];
  fields.forEach((f) => {
    if (req.body[f] === undefined) return;
    if (f === 'subjectId' || f === 'linkedOnlineTestId') {
      paper[f] = req.body[f] || null;
    } else if (f === 'examYear') {
      paper[f] = Number(req.body[f]);
    } else if (['isPublished', 'isFeaturedOnHomepage', 'isRecommended'].includes(f)) {
      paper[f] = req.body[f] === true || req.body[f] === 'true';
    } else {
      paper[f] = req.body[f];
    }
  });

  const newPaper = req.files?.paperFile?.[0];
  if (newPaper) {
    if (!matchesMagicBytes(newPaper.buffer, 'application/pdf')) {
      throw new ApiError(400, 'Invalid PDF file.');
    }
    const oldKey = paper.paperStorageKey;
    const oldDriver = paper.paperStorageDriver;
    const saved = await savePrivateFile({ buffer: newPaper.buffer, mimeType: 'application/pdf', schoolId: req.schoolId });
    paper.paperStorageDriver = saved.storageDriver;
    paper.paperStorageKey = saved.storageKey;
    paper.paperOriginalName = newPaper.originalname.slice(0, 140);
    paper.paperSizeBytes = newPaper.size;
    await deletePrivateFile(oldKey, oldDriver, 'application/pdf');
  }

  const newSolution = req.files?.solutionFile?.[0];
  if (newSolution) {
    if (!matchesMagicBytes(newSolution.buffer, 'application/pdf')) {
      throw new ApiError(400, 'Invalid solution PDF file.');
    }
    if (paper.solutionStorageKey) {
      await deletePrivateFile(paper.solutionStorageKey, paper.solutionStorageDriver, 'application/pdf');
    }
    const savedSol = await savePrivateFile({ buffer: newSolution.buffer, mimeType: 'application/pdf', schoolId: req.schoolId });
    paper.solutionStorageDriver = savedSol.storageDriver;
    paper.solutionStorageKey = savedSol.storageKey;
    paper.solutionOriginalName = newSolution.originalname.slice(0, 140);
    paper.solutionSizeBytes = newSolution.size;
  }

  await paper.save();
  return sendSuccess(res, sanitizePaper(paper), 'Question paper updated.');
});

export const deletePaper = asyncHandler(async (req, res) => {
  const paper = await QuestionPaper.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!paper) throw new ApiError(404, 'Question paper not found.');
  if (req.user.role === 'teacher' && String(paper.uploadedBy) !== String(req.user._id)) {
    throw new ApiError(403, 'You can only delete papers uploaded by you.');
  }

  await deletePrivateFile(paper.paperStorageKey, paper.paperStorageDriver, 'application/pdf');
  if (paper.solutionStorageKey) {
    await deletePrivateFile(paper.solutionStorageKey, paper.solutionStorageDriver, 'application/pdf');
  }
  await paper.deleteOne();
  return sendSuccess(res, null, 'Question paper deleted.');
});
