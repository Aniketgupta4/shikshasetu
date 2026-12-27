import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import multer from 'multer';
import { ApiError } from '../utils/ApiError.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CMS_UPLOAD_ROOT = path.resolve(__dirname, '../../uploads/cms');
const ALLOWED_CMS_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

export function ensureCmsUploadRoot() {
  if (!fs.existsSync(CMS_UPLOAD_ROOT)) {
    fs.mkdirSync(CMS_UPLOAD_ROOT, { recursive: true });
  }
  return CMS_UPLOAD_ROOT;
}

export function matchesCmsMagicBytes(buffer, mimeType) {
  if (!buffer || buffer.length < 12) return false;
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  if (mimeType === 'image/webp') {
    return (
      buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46 &&
      buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50
    );
  }
  if (mimeType === 'application/pdf') {
    return buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46;
  }
  return false;
}

const MIME_TO_EXT = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

export const uploadCmsMedia = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_CMS_MIMES.has(file.mimetype)) {
      return cb(new ApiError(400, 'Only JPG, JPEG, PNG, WebP images and PDF files are allowed.'));
    }
    cb(null, true);
  },
}).single('file');

export async function saveCmsFile({ buffer, mimeType, schoolId }) {
  ensureCmsUploadRoot();
  const folder = path.join(CMS_UPLOAD_ROOT, String(schoolId || 'common'));
  if (!fs.existsSync(folder)) fs.mkdirSync(folder, { recursive: true });
  const filename = `${crypto.randomUUID()}${MIME_TO_EXT[mimeType] || ''}`;
  await fs.promises.writeFile(path.join(folder, filename), buffer);
  return {
    storageDriver: 'local_cms',
    storageKey: `${String(schoolId || 'common')}/${filename}`,
  };
}

export function resolveCmsFilePath(storageKey) {
  const normalized = path.normalize(storageKey).replace(/^(\.\.(\/|\\|$))+/, '');
  const fullPath = path.resolve(CMS_UPLOAD_ROOT, normalized);
  if (!fullPath.startsWith(CMS_UPLOAD_ROOT)) throw new Error('Invalid CMS storage key');
  return fullPath;
}

export async function deleteCmsFile(storageKey) {
  try {
    const full = resolveCmsFilePath(storageKey);
    if (fs.existsSync(full)) await fs.promises.unlink(full);
  } catch {
    // ignore missing file
  }
}
