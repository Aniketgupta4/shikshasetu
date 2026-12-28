import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { env } from './env.js';
import { isCloudinaryConfigured, uploadBufferToCloudinary, deleteFromCloudinary } from './cloudinary.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const resolvedUploadRoot = path.resolve(__dirname, '../../uploads/private');

export function ensureUploadRoot() {
  if (!fs.existsSync(resolvedUploadRoot)) {
    fs.mkdirSync(resolvedUploadRoot, { recursive: true });
  }
  return resolvedUploadRoot;
}

export function matchesMagicBytes(buffer, mimeType) {
  if (!buffer || buffer.length < 4) return false;
  if (mimeType === 'application/pdf') {
    return buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46;
  }
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  if (mimeType === 'image/webp') {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

const MIME_TO_EXT = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

export async function savePrivateFile({ buffer, mimeType, schoolId }) {
  if (isCloudinaryConfigured()) {
    const uploaded = await uploadBufferToCloudinary({
      buffer,
      mimeType,
      folder: `shikshasetu/private/${String(schoolId || 'common')}`,
      isPrivate: true,
    });
    return {
      storageDriver: 'cloudinary',
      storageKey: uploaded.publicId,
    };
  }

  ensureUploadRoot();
  const ext = MIME_TO_EXT[mimeType] || '';
  const folder = path.join(resolvedUploadRoot, String(schoolId || 'common'));
  if (!fs.existsSync(folder)) {
    fs.mkdirSync(folder, { recursive: true });
  }
  const key = `${crypto.randomUUID()}${ext}`;
  await fs.promises.writeFile(path.join(folder, key), buffer);
  return {
    storageDriver: env.uploadStorageDriver || 'local_private',
    storageKey: path.join(String(schoolId || 'common'), key).replace(/\\/g, '/'),
  };
}

export function resolvePrivateFilePath(storageKey) {
  const normalized = path.normalize(storageKey).replace(/^(\.\.(\/|\\|$))+/, '');
  const fullPath = path.resolve(resolvedUploadRoot, normalized);
  if (!fullPath.startsWith(resolvedUploadRoot)) {
    throw new Error('Invalid storage key path traversal attempt');
  }
  return fullPath;
}

export async function deletePrivateFile(storageKey, storageDriver = 'local_private', mimeType = 'application/pdf') {
  if (storageDriver === 'cloudinary') {
    await deleteFromCloudinary({ publicId: storageKey, isPrivate: true, mimeType });
    return;
  }
  try {
    const fullPath = resolvePrivateFilePath(storageKey);
    if (fs.existsSync(fullPath)) {
      await fs.promises.unlink(fullPath);
    }
  } catch {
    // ignore cleanup failure
  }
}
