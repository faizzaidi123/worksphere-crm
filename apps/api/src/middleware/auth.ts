import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import {
  hasMinimumRole,
  hasPermission,
  Permission,
  UserRole,
} from '@worksphere/shared';
import { env } from '../config/env.js';
import { ApiKey, Organization, OrganizationMembership, User } from '../models/index.js';
import { hashSha256 } from '../utils/cryptoSecurity.js';
import { AppError } from '../utils/errors.js';

export interface AuthContext {
  userId: string;
  organizationId: string;
  role: UserRole;
  email: string;
  firstName: string;
  lastName: string;
  isSuperAdmin: boolean;
  authMethod?: 'JWT' | 'API_KEY';
  apiKeyScopes?: string[];
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

interface JwtAccessPayload {
  sub: string;
  orgId: string;
  role: UserRole;
  email: string;
}

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const rawApiKey = req.headers['x-api-key'];
    if (rawApiKey && typeof rawApiKey === 'string') {
      const keyHash = hashSha256(rawApiKey.trim());
      const apiKeyDoc = await ApiKey.findOne({ keyHash, revokedAt: null });

      if (!apiKeyDoc) {
        throw AppError.unauthorized('Invalid or revoked API key', 'INVALID_API_KEY');
      }
      if (apiKeyDoc.expiresAt && apiKeyDoc.expiresAt < new Date()) {
        throw AppError.unauthorized('API key has expired', 'API_KEY_EXPIRED');
      }

      const [user, organization, membership] = await Promise.all([
        User.findById(apiKeyDoc.createdBy).lean(),
        Organization.findById(apiKeyDoc.organizationId).lean(),
        OrganizationMembership.findOne({
          userId: apiKeyDoc.createdBy,
          organizationId: apiKeyDoc.organizationId,
          status: 'ACTIVE',
        }).lean(),
      ]);

      if (!user || !organization || organization.status === 'SUSPENDED' || !membership) {
        throw AppError.forbidden('API key owner or organization is inactive');
      }

      apiKeyDoc.lastUsedAt = new Date();
      await apiKeyDoc.save();

      req.auth = {
        userId: String(user._id),
        organizationId: String(organization._id),
        role: membership.role,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        isSuperAdmin: Boolean(user.isSuperAdmin),
        authMethod: 'API_KEY',
        apiKeyScopes: apiKeyDoc.scopes,
      };
      return next();
    }

    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw AppError.unauthorized('Access token is missing or malformed');
    }

    const token = authHeader.slice(7).trim();
    let decoded: JwtAccessPayload;
    try {
      decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as JwtAccessPayload;
    } catch {
      throw AppError.unauthorized('Access token is invalid or expired', 'TOKEN_EXPIRED');
    }

    const [user, membership, organization] = await Promise.all([
      User.findById(decoded.sub).lean(),
      OrganizationMembership.findOne({
        userId: decoded.sub,
        organizationId: decoded.orgId,
        status: 'ACTIVE',
      }).lean(),
      Organization.findById(decoded.orgId).lean(),
    ]);

    if (!user) {
      throw AppError.unauthorized('User account no longer exists');
    }

    if (!organization || organization.status === 'SUSPENDED') {
      throw AppError.forbidden('Organization account is suspended or unavailable', 'ORG_SUSPENDED');
    }

    if (!membership && !user.isSuperAdmin) {
      throw AppError.forbidden('You are not an active member of this organization');
    }

    // Optional Organization IP Allowlist Check
    const allowlist = organization.securityPolicy?.ipAllowlist || [];
    if (allowlist.length > 0) {
      const clientIp = String(req.ip || '').replace('::ffff:', '');
      const isLocalLoopback =
        clientIp === '127.0.0.1' || clientIp === '::1' || clientIp === 'localhost';
      if (!isLocalLoopback && !allowlist.includes(clientIp) && !allowlist.includes('*')) {
        throw AppError.forbidden(
          `Access denied by organization IP allowlist policy for IP ${clientIp}`,
          'IP_NOT_ALLOWED'
        );
      }
    }

    const effectiveRole: UserRole = user.isSuperAdmin
      ? 'SUPER_ADMIN'
      : membership?.role || 'EMPLOYEE';

    req.auth = {
      userId: String(user._id),
      organizationId: String(organization._id),
      role: effectiveRole,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      isSuperAdmin: Boolean(user.isSuperAdmin),
      authMethod: 'JWT',
    };

    next();
  } catch (error) {
    next(error);
  }
}

export function requirePermission(permission: Permission) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) {
      return next(AppError.unauthorized());
    }

    if (req.auth.authMethod === 'API_KEY') {
      const allowedScopes = req.auth.apiKeyScopes || [];
      if (!allowedScopes.includes(permission) && !allowedScopes.includes('*')) {
        return next(
          AppError.forbidden(
            `API key is missing required scope: ${permission}`,
            'INSUFFICIENT_API_KEY_SCOPE'
          )
        );
      }
    }

    if (!hasPermission(req.auth.role, permission)) {
      return next(
        AppError.forbidden(`Missing required permission: ${permission}`, 'INSUFFICIENT_PERMISSIONS')
      );
    }
    next();
  };
}

export function requireRole(minimumRole: UserRole) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) {
      return next(AppError.unauthorized());
    }
    if (!hasMinimumRole(req.auth.role, minimumRole)) {
      return next(
        AppError.forbidden(`Requires minimum role of ${minimumRole}`, 'INSUFFICIENT_ROLE')
      );
    }
    next();
  };
}

export function requireSuperAdmin(req: Request, _res: Response, next: NextFunction) {
  if (!req.auth) {
    return next(AppError.unauthorized());
  }
  if (!req.auth.isSuperAdmin && req.auth.role !== 'SUPER_ADMIN') {
    return next(
      AppError.forbidden('Platform Super Admin privileges required', 'SUPER_ADMIN_REQUIRED')
    );
  }
  next();
}
