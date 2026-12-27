import app from './app.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';
import { ensureUploadRoot } from './config/storage.js';

async function bootstrap() {
  console.log(`Starting ShikshaSetu API (Node ${process.version}, env=${env.nodeEnv})`);
  ensureUploadRoot();
  await connectDB();
  console.log('MongoDB connected successfully');
  app.listen(env.port, '0.0.0.0', () => {
    console.log(`ShikshaSetu API running on port ${env.port}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start ShikshaSetu server:', err.message || err);
  process.exit(1);
});
