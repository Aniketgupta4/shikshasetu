import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const cleanEnv = (value, fallback = '') =>
  String(value ?? fallback)
    .trim()
    .replace(/^['"]|['"]$/g, '');

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: cleanEnv(process.env.NODE_ENV, 'development'),
  mongoUri: cleanEnv(process.env.MONGODB_URI, 'mongodb://127.0.0.1:27017/shikshasetu'),
  jwtAccessSecret: cleanEnv(process.env.JWT_ACCESS_SECRET, 'dev-access-secret-change-in-prod-min-32-chars'),
  jwtRefreshSecret: cleanEnv(process.env.JWT_REFRESH_SECRET, 'dev-refresh-secret-change-in-prod-min-32-chars'),
  jwtAccessExpires: cleanEnv(process.env.JWT_ACCESS_EXPIRES, '30m'),
  jwtRefreshExpires: cleanEnv(process.env.JWT_REFRESH_EXPIRES, '7d'),
  corsOrigin: cleanEnv(process.env.CORS_ORIGIN, 'http://localhost:5173'),
  maxFileSizeMb: Number(process.env.MAX_FILE_SIZE_MB) || 5,
  uploadStorageDriver: cleanEnv(process.env.UPLOAD_STORAGE_DRIVER, 'local_private'),
  uploadDir: cleanEnv(process.env.UPLOAD_DIR, './uploads/private'),
};
