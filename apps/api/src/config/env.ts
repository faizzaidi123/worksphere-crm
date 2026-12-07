import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  MONGODB_URI: z.string().optional().default(''),
  USE_EMBEDDED_MONGO: z
    .string()
    .optional()
    .transform((v) => v !== 'false')
    .default('true'),
  AUTO_SEED_DEMO: z
    .string()
    .optional()
    .transform((v) => v !== 'false')
    .default('true'),
  JWT_ACCESS_SECRET: z
    .string()
    .min(16)
    .default('worksphere-dev-access-secret-key-2026-enterprise'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(16)
    .default('worksphere-dev-refresh-secret-key-2026-enterprise'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_DAYS: z.coerce.number().default(7),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:5173,http://localhost:4173,http://127.0.0.1:5173'),
  COOKIE_SECURE: z
    .string()
    .optional()
    .transform((v) => v === 'true')
    .default('false'),
  UPLOAD_DIR: z.string().default('./uploads'),
  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.coerce.number().optional().default(587),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  EMAIL_FROM: z.string().default('WorkSphere Notifications <no-reply@worksphere.local>'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = {
  ...parsed.data,
  corsOriginsList: parsed.data.CORS_ORIGINS.split(',').map((o) => o.trim()),
};
