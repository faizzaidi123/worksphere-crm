import type { Request, Response } from 'express';
import { createApp } from './app.js';
import { connectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { seedDemoEnvironment } from './utils/seedDemo.js';

const app = createApp();
let initPromise: Promise<void> | null = null;

async function ensureInitialized(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      await connectDatabase();
      if (env.AUTO_SEED_DEMO && env.NODE_ENV !== 'test') {
        await seedDemoEnvironment(false);
      }
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

export default async function vercelServerlessHandler(req: Request, res: Response) {
  await ensureInitialized();
  return app(req, res);
}
