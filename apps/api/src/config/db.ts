import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import path from 'path';
import fs from 'fs';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

let memoryServer: MongoMemoryServer | null = null;
let activeMode: 'external' | 'embedded' | 'disconnected' = 'disconnected';

export function getDatabaseStatus() {
  return {
    readyState: mongoose.connection.readyState,
    status: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    mode: activeMode,
    host: mongoose.connection.host || 'embedded-mongod',
    name: mongoose.connection.name || 'worksphere',
  };
}

export async function connectDatabase(customUri?: string): Promise<string> {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection.getClient().options?.srvHost || 'connected';
  }

  const targetUri = customUri ?? env.MONGODB_URI;

  if (targetUri) {
    try {
      await mongoose.connect(targetUri, {
        serverSelectionTimeoutMS: 3000,
      });
      activeMode = 'external';
      logger.info('Connected to external MongoDB instance', { uri: targetUri.replace(/\/\/.*@/, '//***@') });
      return targetUri;
    } catch (err) {
      if (!env.USE_EMBEDDED_MONGO) {
        throw err;
      }
      logger.warn('External MongoDB unavailable; starting embedded MongoDB server fallback', {
        reason: err instanceof Error ? err.message : String(err),
      });
    }
  }

  if (env.NODE_ENV === 'test' || process.env.VERCEL) {
    memoryServer = await MongoMemoryServer.create();
  } else {
    const dbPath = path.resolve(process.cwd(), '.mongodb-data');
    if (!fs.existsSync(dbPath)) {
      fs.mkdirSync(dbPath, { recursive: true });
    }
    try {
      memoryServer = await MongoMemoryServer.create({
        instance: {
          dbName: 'worksphere',
          dbPath,
          storageEngine: 'wiredTiger',
        },
      });
    } catch {
      // Fallback to ephemeral instance if lockfile exists from another process
      memoryServer = await MongoMemoryServer.create({
        instance: {
          dbName: 'worksphere',
        },
      });
    }
  }

  const uri = memoryServer.getUri('worksphere');
  await mongoose.connect(uri);
  activeMode = 'embedded';
  logger.info('Connected to embedded MongoDB server', { uri });
  return uri;
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
  activeMode = 'disconnected';
}
