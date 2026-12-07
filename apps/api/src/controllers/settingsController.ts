import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { UpdateOrgSettingsInput } from '@worksphere/shared';
import {
  ActivityLog,
  ApiKey,
  AuditLog,
  Organization,
  OrganizationMembership,
  User,
} from '../models/index.js';
import { logAudit, verifyAuditLogChain } from '../services/notificationService.js';
import { hashSha256, signHmacWebhookPayload } from '../utils/cryptoSecurity.js';
import { AppError } from '../utils/errors.js';

export async function getOrganizationSettings(req: Request, res: Response, next: NextFunction) {
  try {
    const { organizationId } = req.auth!;
    const organization = await Organization.findById(organizationId)
      .populate('ownerId', 'firstName lastName email')
      .lean();

    if (!organization) {
      throw AppError.notFound('Organization not found');
    }

    return res.status(200).json({
      success: true,
      data: organization,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateOrganizationSettings(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const input = req.body as UpdateOrgSettingsInput;

    const organization = await Organization.findById(auth.organizationId);
    if (!organization) {
      throw AppError.notFound('Organization not found');
    }

    if (input.name) organization.name = input.name;
    if (input.industry) organization.industry = input.industry;
    if (input.size) organization.size = input.size;
    if (input.website !== undefined) organization.website = input.website;
    if (input.timezone) organization.timezone = input.timezone;
    if (input.currency) organization.currency = input.currency;
    if (input.securityPolicy) {
      organization.securityPolicy = {
        ...organization.securityPolicy,
        ...input.securityPolicy,
      };
    }

    await organization.save();

    await logAudit({
      organizationId: auth.organizationId,
      actorId: auth.userId,
      actorEmail: auth.email,
      category: 'SETTINGS',
      action: 'ORGANIZATION_SETTINGS_UPDATED',
      ipAddress: req.ip,
      userAgent: String(req.headers['user-agent'] || ''),
      details: input as Record<string, unknown>,
    });

    return res.status(200).json({
      success: true,
      data: organization,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateUserProfile(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const { firstName, lastName, phone, jobTitle, department, currentPassword, newPassword } =
      req.body as {
        firstName?: string;
        lastName?: string;
        phone?: string;
        jobTitle?: string;
        department?: string;
        currentPassword?: string;
        newPassword?: string;
      };

    const user = await User.findById(auth.userId).select('+passwordHash');
    if (!user) {
      throw AppError.notFound('User not found');
    }

    if (firstName) user.firstName = firstName.trim();
    if (lastName) user.lastName = lastName.trim();
    if (phone !== undefined) user.phone = phone.trim();

    if (newPassword) {
      if (!currentPassword) {
        throw AppError.validation('Current password is required to set a new password');
      }
      const matches = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!matches) {
        throw AppError.unauthorized('Current password is incorrect');
      }
      user.passwordHash = await bcrypt.hash(newPassword, 12);
      user.passwordChangedAt = new Date();

      await logAudit({
        organizationId: auth.organizationId,
        actorId: auth.userId,
        actorEmail: auth.email,
        category: 'SECURITY',
        action: 'USER_PASSWORD_CHANGED',
        ipAddress: req.ip,
        userAgent: String(req.headers['user-agent'] || ''),
      });
    }

    await user.save();

    if (jobTitle || department) {
      await OrganizationMembership.findOneAndUpdate(
        { userId: auth.userId, organizationId: auth.organizationId },
        {
          $set: {
            ...(jobTitle ? { jobTitle: jobTitle.trim() } : {}),
            ...(department ? { department: department.trim() } : {}),
          },
        }
      );
    }

    return res.status(200).json({
      success: true,
      data: {
        id: String(user._id),
        firstName: user.firstName,
        lastName: user.lastName,
        fullName: `${user.firstName} ${user.lastName}`,
        email: user.email,
        phone: user.phone,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function listAuditAndActivityLogs(req: Request, res: Response, next: NextFunction) {
  try {
    const { organizationId } = req.auth!;
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));

    const [auditLogs, activityLogs, integrityReport] = await Promise.all([
      AuditLog.find({ organizationId })
        .populate('actorId', 'firstName lastName email')
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean(),
      ActivityLog.find({ organizationId })
        .populate('actorId', 'firstName lastName email')
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean(),
      verifyAuditLogChain(organizationId),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        auditLogs,
        activityLogs,
        integrityReport,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function verifyAuditIntegrityEndpoint(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const { organizationId } = req.auth!;
    const report = await verifyAuditLogChain(organizationId);
    return res.status(200).json({
      success: true,
      data: report,
    });
  } catch (error) {
    next(error);
  }
}

export async function listApiKeys(req: Request, res: Response, next: NextFunction) {
  try {
    const { organizationId } = req.auth!;
    const keys = await ApiKey.find({ organizationId, revokedAt: null })
      .populate('createdBy', 'firstName lastName email')
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      data: keys,
    });
  } catch (error) {
    next(error);
  }
}

export async function createApiKey(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const { name, scopes, expiresInDays } = req.body as {
      name: string;
      scopes?: string[];
      expiresInDays?: number;
    };

    if (!name || !name.trim()) {
      throw AppError.validation('API key name is required');
    }

    const rawSecret = crypto.randomBytes(24).toString('hex');
    const rawKey = `ws_live_${rawSecret}`;
    const keyPrefix = `ws_live_${rawSecret.slice(0, 8)}...`;
    const keyHash = hashSha256(rawKey);

    const expiresAt =
      expiresInDays && expiresInDays > 0
        ? new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000)
        : null;

    const apiKey = await ApiKey.create({
      organizationId: auth.organizationId,
      createdBy: auth.userId,
      name: name.trim(),
      keyPrefix,
      keyHash,
      scopes:
        Array.isArray(scopes) && scopes.length > 0
          ? scopes
          : ['lead:read', 'customer:read', 'deal:read', 'project:read', 'task:read', 'analytics:read'],
      expiresAt,
    });

    await logAudit({
      organizationId: auth.organizationId,
      actorId: auth.userId,
      actorEmail: auth.email,
      category: 'INTEGRATION',
      action: 'API_KEY_CREATED',
      ipAddress: req.ip,
      details: { name: apiKey.name, keyPrefix, scopes: apiKey.scopes },
    });

    return res.status(201).json({
      success: true,
      data: {
        id: String(apiKey._id),
        name: apiKey.name,
        keyPrefix: apiKey.keyPrefix,
        rawKey, // Shown only once at creation time
        scopes: apiKey.scopes,
        expiresAt: apiKey.expiresAt,
        createdAt: apiKey.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function revokeApiKey(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const apiKey = await ApiKey.findOneAndUpdate(
      { _id: req.params.id, organizationId: auth.organizationId },
      { $set: { revokedAt: new Date() } },
      { new: true }
    ).lean();

    if (!apiKey) {
      throw AppError.notFound('API key not found');
    }

    await logAudit({
      organizationId: auth.organizationId,
      actorId: auth.userId,
      actorEmail: auth.email,
      category: 'INTEGRATION',
      action: 'API_KEY_REVOKED',
      ipAddress: req.ip,
      details: { name: apiKey.name, keyPrefix: apiKey.keyPrefix },
    });

    return res.status(200).json({
      success: true,
      data: { id: String(apiKey._id), revoked: true },
    });
  } catch (error) {
    next(error);
  }
}

export async function testSecurityWebhook(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const organization = await Organization.findById(auth.organizationId).lean();
    if (!organization) {
      throw AppError.notFound('Organization not found');
    }

    const secret =
      organization.securityPolicy?.webhookSecret ||
      `whsec_${crypto.randomBytes(16).toString('hex')}`;
    const timestamp = String(Math.floor(Date.now() / 1000));
    const eventPayload = JSON.stringify({
      eventId: crypto.randomUUID(),
      event: 'security.webhook.verification',
      organizationId: String(organization._id),
      organizationSlug: organization.slug,
      triggeredBy: auth.email,
      timestamp: new Date().toISOString(),
    });

    const signature = signHmacWebhookPayload(secret, eventPayload, timestamp);

    await logAudit({
      organizationId: auth.organizationId,
      actorId: auth.userId,
      actorEmail: auth.email,
      category: 'INTEGRATION',
      action: 'WEBHOOK_SIGNATURE_VERIFIED',
      ipAddress: req.ip,
      details: {
        webhookUrl: organization.securityPolicy?.webhookUrl || 'local-inspector',
        signatureHeader: `sha256=${signature}`,
      },
    });

    return res.status(200).json({
      success: true,
      data: {
        headers: {
          'X-WorkSphere-Timestamp': timestamp,
          'X-WorkSphere-Signature': `sha256=${signature}`,
          'Content-Type': 'application/json',
        },
        payload: JSON.parse(eventPayload),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function listPlatformOrganizations(req: Request, res: Response, next: NextFunction) {
  try {
    const organizations = await Organization.find()
      .populate('ownerId', 'firstName lastName email')
      .sort({ createdAt: -1 })
      .lean();

    const memberCounts = await OrganizationMembership.aggregate([
      { $group: { _id: '$organizationId', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(memberCounts.map((c) => [String(c._id), c.count]));

    const data = organizations.map((org) => ({
      ...org,
      memberCount: countMap.get(String(org._id)) || 1,
    }));

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    next(error);
  }
}

export async function updatePlatformOrganizationStatus(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const auth = req.auth!;
    const { status } = req.body as { status: 'ACTIVE' | 'SUSPENDED' | 'TRIAL' };

    const org = await Organization.findByIdAndUpdate(
      req.params.id,
      { $set: { status } },
      { new: true }
    ).lean();

    if (!org) {
      throw AppError.notFound('Organization not found');
    }

    await logAudit({
      organizationId: org._id,
      actorId: auth.userId,
      actorEmail: auth.email,
      category: 'PLATFORM',
      action: 'PLATFORM_ORG_STATUS_CHANGED',
      details: { status },
    });

    return res.status(200).json({
      success: true,
      data: org,
    });
  } catch (error) {
    next(error);
  }
}
