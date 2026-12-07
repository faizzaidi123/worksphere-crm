import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';

export const CSRF_COOKIE_NAME = 'ws_csrf_token';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function sanitizeValue(val: unknown): unknown {
  if (typeof val === 'string') {
    return val
      .replace(/<\s*script[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi, '')
      .replace(/javascript\s*:/gi, '');
  }
  if (Array.isArray(val)) {
    return val.map(sanitizeValue);
  }
  if (val !== null && typeof val === 'object') {
    const cleaned: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(val as Record<string, unknown>)) {
      if (key.startsWith('$') || key.includes('.') || FORBIDDEN_KEYS.has(key)) {
        continue;
      }
      cleaned[key] = sanitizeValue(nested);
    }
    return cleaned;
  }
  return val;
}

export function securityHeadersAndRequestId(req: Request, res: Response, next: NextFunction) {
  const requestId =
    (typeof req.headers['x-request-id'] === 'string' && req.headers['x-request-id']) ||
    crypto.randomUUID();

  res.setHeader('X-Request-Id', requestId);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=(), usb=()'
  );
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');

  if (req.path.startsWith('/api/')) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
  }

  next();
}

export function sanitizeRequestMiddleware(req: Request, _res: Response, next: NextFunction) {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeValue(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    const sanitizedQuery = sanitizeValue(req.query) as Record<string, unknown>;
    for (const key of Object.keys(req.query)) {
      delete (req.query as Record<string, unknown>)[key];
    }
    Object.assign(req.query, sanitizedQuery);
  }
  if (req.params && typeof req.params === 'object') {
    req.params = sanitizeValue(req.params) as Record<string, string>;
  }
  next();
}

export function csrfProtectionMiddleware(req: Request, res: Response, next: NextFunction) {
  let csrfCookie = req.cookies?.[CSRF_COOKIE_NAME];
  if (!csrfCookie || typeof csrfCookie !== 'string') {
    csrfCookie = crypto.randomBytes(24).toString('hex');
    res.cookie(CSRF_COOKIE_NAME, csrfCookie, {
      httpOnly: false, // Readable by same-origin frontend JS for double-submit header
      secure: env.COOKIE_SECURE || env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
  }
  res.setHeader('X-CSRF-Token', csrfCookie);

  const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);
  if (safeMethods.has(req.method.toUpperCase())) {
    return next();
  }

  // Verify Origin header when present in production or browser environments
  const origin = req.headers.origin;
  if (
    origin &&
    env.NODE_ENV === 'production' &&
    !env.corsOriginsList.includes(origin) &&
    !origin.endsWith('.vercel.app')
  ) {
    return next(
      AppError.forbidden(`Cross-origin state mutation blocked for origin: ${origin}`, 'CSRF_ORIGIN_BLOCKED')
    );
  }

  // If double-submit header X-CSRF-Token is explicitly supplied and mismatches cookie, block immediately
  const headerToken = req.headers['x-csrf-token'];
  if (
    headerToken &&
    typeof headerToken === 'string' &&
    req.cookies?.[CSRF_COOKIE_NAME] &&
    headerToken !== req.cookies[CSRF_COOKIE_NAME]
  ) {
    return next(
      AppError.forbidden('CSRF token validation failed (double-submit mismatch)', 'CSRF_TOKEN_MISMATCH')
    );
  }

  next();
}
