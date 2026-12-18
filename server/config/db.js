import mongoose from 'mongoose';

let storageMode = 'local-file';

export function getStorageMode() {
  return storageMode;
}

export async function connectDB() {
  const uri = (process.env.MONGODB_URI || '').trim();

  if (!uri) {
    storageMode = 'local-file';
    console.log('[DB] MONGODB_URI not set — using automatic local file storage (server/data/db.json).');
    return storageMode;
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });
    storageMode = 'mongodb';
    console.log(`[DB] Connected to MongoDB (${mongoose.connection.name})`);
    return storageMode;
  } catch (err) {
    storageMode = 'local-file';
    console.warn(`[DB] MongoDB connection failed (${err.message}) — falling back to local file storage (server/data/db.json).`);
    return storageMode;
  }
}
