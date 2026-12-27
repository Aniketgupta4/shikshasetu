import app from './app.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';
import { ensureUploadRoot } from './config/storage.js';

async function bootstrap() {
  ensureUploadRoot();
  await connectDB();
  console.log(`MongoDB connected: ${env.mongoUri}`);
  app.listen(env.port, () => {
    console.log(`ShikshaSetu API running on http://localhost:${env.port}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start ShikshaSetu server:', err);
  process.exit(1);
});
