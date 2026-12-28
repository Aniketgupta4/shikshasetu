import multer from 'multer';
import { env } from '../config/env.js';
import { matchesMagicBytes } from '../config/storage.js';
import { ApiError } from '../utils/ApiError.js';

const ALLOWED_MIMES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);
const maxBytes = env.maxFileSizeMb * 1024 * 1024;

const storage = multer.memoryStorage();

export const uploadSingle = multer({
  storage,
  limits: { fileSize: maxBytes, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIMES.has(file.mimetype)) {
      return cb(new ApiError(400, 'Invalid file type. Only PDF, JPG, PNG, and WebP files are allowed.'));
    }
    cb(null, true);
  },
}).single('file');

export function verifyUploadedFileBuffer(file) {
  if (!file) throw new ApiError(400, 'No file uploaded.');
  if (!ALLOWED_MIMES.has(file.mimetype)) {
    throw new ApiError(400, 'Only PDF, JPG, PNG, and WebP files are permitted.');
  }
  if (!matchesMagicBytes(file.buffer, file.mimetype)) {
    throw new ApiError(400, 'File contents do not match the declared file type.');
  }
}

const SHEET_EXT_RE = /\.(xlsx|csv)$/i;
export const uploadSpreadsheet = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (SHEET_EXT_RE.test(file.originalname || '')) {
      return cb(null, true);
    }
    return cb(new ApiError(400, 'Invalid file type. Please upload an Excel (.xlsx) or CSV (.csv) file.'));
  },
}).single('file');
