import { v2 as cloudinary } from 'cloudinary';

const clean = (v) =>
  String(v || '')
    .trim()
    .replace(/^['"]|['"]$/g, '');

export function isCloudinaryConfigured() {
  return Boolean(
    clean(process.env.CLOUDINARY_CLOUD_NAME) &&
      clean(process.env.CLOUDINARY_API_KEY) &&
      clean(process.env.CLOUDINARY_API_SECRET)
  );
}

let configured = false;
function ensureConfig() {
  if (!configured && isCloudinaryConfigured()) {
    cloudinary.config({
      cloud_name: clean(process.env.CLOUDINARY_CLOUD_NAME),
      api_key: clean(process.env.CLOUDINARY_API_KEY),
      api_secret: clean(process.env.CLOUDINARY_API_SECRET),
      secure: true,
    });
    configured = true;
  }
}

export async function uploadBufferToCloudinary({ buffer, mimeType, folder, isPrivate = false }) {
  ensureConfig();
  const isPdf = mimeType === 'application/pdf';
  const resourceType = isPdf ? 'raw' : 'image';

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: resourceType,
        type: isPrivate ? 'authenticated' : 'upload',
      },
      (error, result) => {
        if (error) {
          const httpCode = Number(error.http_code) || 502;
          const wrapped = new Error(
            httpCode === 403
              ? 'Cloudinary rejected upload (403): API key lacks upload/create permission. Enable create permission or generate a new full-access API key in Cloudinary Console.'
              : `Cloudinary upload failed (${httpCode}): ${error.message || 'Unknown error'}`
          );
          wrapped.statusCode = httpCode === 403 ? 403 : 502;
          return reject(wrapped);
        }
        resolve({
          publicId: result.public_id,
          secureUrl: result.secure_url,
          resourceType: result.resource_type,
          format: result.format,
        });
      }
    );
    stream.end(buffer);
  });
}

export function getSignedPrivateUrl({ publicId, resourceType = 'image', format = '' }) {
  ensureConfig();
  const expiresAt = Math.floor(Date.now() / 1000) + 5 * 60; // 5-minute signed link
  return cloudinary.utils.private_download_url(publicId, format, {
    resource_type: resourceType,
    type: 'authenticated',
    expires_at: expiresAt,
  });
}

export function getAuthenticatedDeliveryUrl({ publicId, resourceType = 'image' }) {
  ensureConfig();
  return cloudinary.url(publicId, {
    resource_type: resourceType,
    type: 'authenticated',
    sign_url: true,
    secure: true,
  });
}

export async function deleteFromCloudinary({ publicId, isPrivate = false, mimeType = 'image/jpeg' }) {
  if (!isCloudinaryConfigured() || !publicId) return;
  ensureConfig();
  try {
    await cloudinary.uploader.destroy(publicId, {
      resource_type: mimeType === 'application/pdf' ? 'raw' : 'image',
      type: isPrivate ? 'authenticated' : 'upload',
    });
  } catch {
    // ignore cleanup failures
  }
}
