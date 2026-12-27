import mongoose from 'mongoose';
import { env } from './env.js';

function sanitizeMongoHost(uri) {
  try {
    const scheme = uri.startsWith('mongodb+srv://') ? 'mongodb+srv' : 'mongodb';
    const match = uri.match(/@([^/?]+)/);
    return match ? `${scheme}://${match[1]}` : scheme;
  } catch {
    return 'mongodb';
  }
}

function logShardErrors(err) {
  const servers = err?.reason?.servers || err?.cause?.servers;
  if (servers && typeof servers.entries === 'function') {
    for (const [addr, desc] of servers.entries()) {
      if (desc?.error?.message) {
        console.error(`  Shard ${addr}: ${desc.error.message}`);
      }
    }
  }
}

export async function connectDB(uri = env.mongoUri, { retries = 3, retryDelayMs = 3000 } = {}) {
  const cleanUri = String(uri || '').trim().replace(/^['"]|['"]$/g, '');
  if (!cleanUri) {
    throw new Error('MONGODB_URI is empty. Set it in Render Environment Variables.');
  }
  mongoose.set('strictQuery', true);

  let lastErr;
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      await mongoose.connect(cleanUri, {
        family: 4,
        serverSelectionTimeoutMS: 30000,
        connectTimeoutMS: 30000,
        socketTimeoutMS: 45000,
      });
      return mongoose.connection;
    } catch (err) {
      lastErr = err;
      console.error(
        `MongoDB connect attempt ${attempt}/${retries} failed (${sanitizeMongoHost(cleanUri)}): ${err.message}`
      );
      logShardErrors(err);
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, retryDelayMs));
      }
    }
  }
  throw lastErr;
}

export async function disconnectDB() {
  await mongoose.disconnect();
}
