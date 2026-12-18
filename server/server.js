import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { connectDB, getStorageMode } from './config/db.js';
import { getActiveProviderInfo } from './services/aiProvider.js';
import userRoutes from './routes/userRoutes.js';
import projectRoutes from './routes/projectRoutes.js';
import voiceRoutes from './routes/voiceRoutes.js';
import billingRoutes from './routes/billingRoutes.js';

const app = express();
const PORT = parseInt(process.env.PORT || '5050', 10);
const ALLOWED_ORIGINS = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((item) => item.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (
        !origin ||
        ALLOWED_ORIGINS.includes(origin.replace(/\/+$/, '')) ||
        /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) ||
        (process.env.ALLOW_VERCEL_PREVIEWS !== 'false' &&
          /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin))
      ) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' }));
app.use(cookieParser());

let dbInitPromise = null;
function ensureDB() {
  if (!dbInitPromise) {
    dbInitPromise = connectDB();
  }
  return dbInitPromise;
}

app.use(async (_req, _res, next) => {
  try {
    await ensureDB();
    next();
  } catch (err) {
    next(err);
  }
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    storageMode: getStorageMode(),
    ai: getActiveProviderInfo(),
  });
});

app.use('/api/auth', userRoutes);
app.use('/api/project', projectRoutes);
app.use('/api/voice', voiceRoutes);
app.use('/api/billing', billingRoutes);

app.use((err, _req, res, _next) => {
  console.error('[Server] Unhandled error:', err);
  res.status(err.status || 500).json({
    message: err.message || 'Internal server error',
  });
});

async function start() {
  await ensureDB();
  const aiInfo = getActiveProviderInfo();
  const server = app.listen(PORT, '127.0.0.1', () => {
    console.log(`[Server] Voli API listening on http://127.0.0.1:${PORT}`);
    console.log(`[Server] Storage: ${getStorageMode()} | AI Provider: ${aiInfo.provider} (${aiInfo.model})`);
  });
  server.on('error', (err) => {
    console.error('[Server] Listen error:', err);
    process.exit(1);
  });
}

if (!process.env.VERCEL) {
  start();
}

export default app;
