import { v2 as cloudinary } from 'cloudinary';

export function isCloudinaryConfigured() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

let configured = false;
function ensureConfig() {
  if (!configured && isCloudinaryConfigured()) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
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
        if (error) return reject(error);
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

export function getSignedPrivateUrl({ publicId, resourceType = 'image' }) {
  ensureConfig();
  const expiresAt = Math.floor(Date.now() / 1000) + 5 * 60; // 5-minute signed link
  return cloudinary.utils.private_download_url(publicId, '', {
    resource_type: resourceType,
    type: 'authenticated',
    expires_at: expiresAt,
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
