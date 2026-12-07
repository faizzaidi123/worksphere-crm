import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import {
  AcceptInvitationInput,
  LoginInput,
  RegisterOrgInput,
  ROLE_PERMISSIONS,
  UserRole,
} from '@worksphere/shared';
import { env } from '../config/env.js';
import {
  Invitation,
  Organization,
  OrganizationMembership,
  RefreshSession,
  Team,
  User,
} from '../models/index.js';
import { createAndEmitNotification, logActivity, logAudit } from '../services/notificationService.js';
import {
  generateBase32Secret,
  generateOtp6,
  generateRecoveryCodes,
  generateTotpCode,
  hashSha256,
  verifyTotpCode,
} from '../utils/cryptoSecurity.js';
import { AppError } from '../utils/errors.js';
import { sendTransactionalEmail } from '../utils/email.js';

export const REFRESH_COOKIE_NAME = 'ws_refresh_token';

function hashToken(raw: string): string {
  return hashSha256(raw);
}

function generateSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const suffix = crypto.randomBytes(2).toString('hex');
  return `${base || 'org'}-${suffix}`;
}

function signAccessToken(payload: {
  sub: string;
  orgId: string;
  role: UserRole;
  email: string;
}): string {
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

function setRefreshCookie(res: Response, rawToken: string) {
  const maxAgeMs = env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000;
  res.cookie(REFRESH_COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: env.COOKIE_SECURE || env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: maxAgeMs,
  });
}

function clearRefreshCookie(res: Response) {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.COOKIE_SECURE || env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  });
}

async function createRefreshSession(params: {
  userId: string;
  organizationId: string;
  familyId?: string;
  req: Request;
}) {
  const rawToken = crypto.randomBytes(48).toString('hex');
  const tokenHash = hashToken(rawToken);
  const familyId = params.familyId || crypto.randomUUID();
  const expiresAt = new Date(Date.now() + env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000);

  await RefreshSession.create({
    userId: params.userId,
    organizationId: params.organizationId,
    tokenHash,
    familyId,
    ipAddress: params.req.ip || '127.0.0.1',
    userAgent: String(params.req.headers['user-agent'] || 'WorkSphere Client'),
    expiresAt,
  });

  return { rawToken, tokenHash, familyId };
}

export async function registerOrganization(req: Request, res: Response, next: NextFunction) {
  try {
    const input = req.body as RegisterOrgInput;

    const existingUser = await User.findOne({ email: input.email });
    if (existingUser) {
      throw AppError.conflict('An account with this email address already exists', 'EMAIL_EXISTS');
    }

    const passwordHash = await bcrypt.hash(input.password, 12);
    const verificationOtp = generateOtp6();

    const user = await User.create({
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email,
      passwordHash,
      isEmailVerified: true,
      emailVerifiedAt: new Date(),
      emailVerificationOtpHash: hashToken(verificationOtp),
      emailVerificationExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
      lastLoginAt: new Date(),
      lastLoginIp: req.ip || '127.0.0.1',
    });

    const slug = generateSlug(input.organizationName);
    const organization = await Organization.create({
      name: input.organizationName,
      slug,
      industry: input.industry || 'Technology',
      size: input.size || '11-50',
      ownerId: user._id,
    });

    const defaultTeam = await Team.create({
      organizationId: organization._id,
      name: 'Core Leadership',
      department: 'Executive',
      description: 'Default organization leadership and operations team',
      leadId: user._id,
      members: [user._id],
      color: '#4F46E5',
    });

    const membership = await OrganizationMembership.create({
      organizationId: organization._id,
      userId: user._id,
      role: 'ORG_ADMIN',
      department: 'Executive',
      jobTitle: input.jobTitle || 'Founder & CEO',
      status: 'ACTIVE',
      teamIds: [defaultTeam._id],
    });

    const { rawToken } = await createRefreshSession({
      userId: String(user._id),
      organizationId: String(organization._id),
      req,
    });

    const accessToken = signAccessToken({
      sub: String(user._id),
      orgId: String(organization._id),
      role: membership.role,
      email: user.email,
    });

    await Promise.all([
      logAudit({
        organizationId: organization._id,
        actorId: user._id,
        actorEmail: user.email,
        category: 'AUTH',
        action: 'ORGANIZATION_REGISTERED',
        ipAddress: req.ip,
        userAgent: String(req.headers['user-agent'] || ''),
        details: { organizationName: organization.name, slug: organization.slug },
      }),
      logActivity({
        organizationId: organization._id,
        actorId: user._id,
        entityType: 'ORGANIZATION',
        entityId: organization._id,
        action: 'CREATED',
        description: `${user.firstName} ${user.lastName} registered organization ${organization.name}`,
      }),
      sendTransactionalEmail({
        to: user.email,
        subject: `Welcome to WorkSphere — ${organization.name} is ready`,
        html: `<p>Hi ${user.firstName},</p><p>Your organization workspace <strong>${organization.name}</strong> has been created on WorkSphere. Security verification code: <strong>${verificationOtp}</strong></p>`,
      }),
    ]);

    setRefreshCookie(res, rawToken);

    return res.status(201).json({
      success: true,
      data: {
        accessToken,
        user: {
          id: String(user._id),
          firstName: user.firstName,
          lastName: user.lastName,
          fullName: `${user.firstName} ${user.lastName}`,
          email: user.email,
          avatarUrl: user.avatarUrl,
          isEmailVerified: user.isEmailVerified,
          mfaEnabled: user.mfaEnabled,
          isSuperAdmin: user.isSuperAdmin,
          notificationPreferences: user.notificationPreferences,
        },
        organization: {
          id: String(organization._id),
          name: organization.name,
          slug: organization.slug,
          industry: organization.industry,
          size: organization.size,
          plan: organization.plan,
          currency: organization.currency,
          timezone: organization.timezone,
        },
        membership: {
          id: String(membership._id),
          role: membership.role,
          department: membership.department,
          jobTitle: membership.jobTitle,
          permissions: ROLE_PERMISSIONS[membership.role],
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const input = req.body as LoginInput;

    const user = await User.findOne({ email: input.email }).select('+passwordHash +mfaSecret');
    if (!user) {
      await logAudit({
        actorEmail: input.email,
        category: 'AUTH',
        action: 'LOGIN_FAILED_UNKNOWN_USER',
        status: 'FAILURE',
        severity: 'MEDIUM',
        ipAddress: req.ip,
        userAgent: String(req.headers['user-agent'] || ''),
      });
      throw AppError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const remainingSeconds = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 1000);
      throw AppError.forbidden(
        `Account is temporarily locked due to repeated failed login attempts. Try again in ${remainingSeconds}s.`,
        'ACCOUNT_LOCKED'
      );
    }

    const isPasswordValid = await bcrypt.compare(input.password, user.passwordHash);
    if (!isPasswordValid) {
      user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
      if (user.failedLoginAttempts >= 5) {
        user.lockedUntil = new Date(Date.now() + 10 * 60 * 1000);
      }
      await user.save();

      await logAudit({
        actorId: user._id,
        actorEmail: user.email,
        category: 'SECURITY',
        action: 'LOGIN_FAILED_BAD_PASSWORD',
        status: 'FAILURE',
        severity: user.failedLoginAttempts >= 3 ? 'HIGH' : 'MEDIUM',
        ipAddress: req.ip,
        userAgent: String(req.headers['user-agent'] || ''),
        details: { failedAttempts: user.failedLoginAttempts },
      });

      throw AppError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const memberships = await OrganizationMembership.find({
      userId: user._id,
      status: 'ACTIVE',
    }).populate('organizationId');

    if (memberships.length === 0) {
      throw AppError.forbidden('Your account has no active organization membership');
    }

    let selectedMembership = memberships[0];
    if (input.organizationSlug) {
      const matched = memberships.find((m) => {
        const org = m.organizationId as unknown as { slug?: string };
        return org?.slug === input.organizationSlug;
      });
      if (!matched) {
        throw AppError.forbidden('You do not belong to the specified organization');
      }
      selectedMembership = matched;
    }

    const activeOrg = selectedMembership.organizationId as unknown as {
      _id: string;
      name: string;
      slug: string;
      industry: string;
      size: string;
      plan: string;
      currency: string;
      timezone: string;
      status: string;
    };

    if (!activeOrg || activeOrg.status === 'SUSPENDED') {
      throw AppError.forbidden('This organization workspace is currently suspended');
    }

    // Check if MFA (2FA TOTP) is enabled on this account
    if (user.mfaEnabled && user.mfaSecret) {
      const mfaChallengeToken = jwt.sign(
        {
          sub: String(user._id),
          orgId: String(activeOrg._id),
          purpose: 'mfa_challenge',
        },
        env.JWT_ACCESS_SECRET,
        { expiresIn: '5m' }
      );

      await logAudit({
        organizationId: activeOrg._id,
        actorId: user._id,
        actorEmail: user.email,
        category: 'AUTH',
        action: 'MFA_CHALLENGE_ISSUED',
        ipAddress: req.ip,
        userAgent: String(req.headers['user-agent'] || ''),
      });

      return res.status(200).json({
        success: true,
        data: {
          mfaRequired: true,
          mfaChallengeToken,
          email: user.email,
          ...(env.NODE_ENV !== 'production'
            ? { demoCurrentTotpCode: generateTotpCode(user.mfaSecret) }
            : {}),
        },
      });
    }

    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    user.lastLoginAt = new Date();
    user.lastLoginIp = req.ip || '127.0.0.1';
    await user.save();

    const effectiveRole: UserRole = user.isSuperAdmin ? 'SUPER_ADMIN' : selectedMembership.role;

    const { rawToken } = await createRefreshSession({
      userId: String(user._id),
      organizationId: String(activeOrg._id),
      req,
    });

    const accessToken = signAccessToken({
      sub: String(user._id),
      orgId: String(activeOrg._id),
      role: effectiveRole,
      email: user.email,
    });

    await logAudit({
      organizationId: activeOrg._id,
      actorId: user._id,
      actorEmail: user.email,
      category: 'AUTH',
      action: 'USER_LOGIN_SUCCESS',
      ipAddress: req.ip,
      userAgent: String(req.headers['user-agent'] || ''),
    });

    setRefreshCookie(res, rawToken);

    return res.status(200).json({
      success: true,
      data: {
        accessToken,
        user: {
          id: String(user._id),
          firstName: user.firstName,
          lastName: user.lastName,
          fullName: `${user.firstName} ${user.lastName}`,
          email: user.email,
          avatarUrl: user.avatarUrl,
          isEmailVerified: user.isEmailVerified,
          mfaEnabled: user.mfaEnabled,
          isSuperAdmin: user.isSuperAdmin,
          notificationPreferences: user.notificationPreferences,
        },
        organization: {
          id: String(activeOrg._id),
          name: activeOrg.name,
          slug: activeOrg.slug,
          industry: activeOrg.industry,
          size: activeOrg.size,
          plan: activeOrg.plan,
          currency: activeOrg.currency,
          timezone: activeOrg.timezone,
        },
        membership: {
          id: String(selectedMembership._id),
          role: effectiveRole,
          department: selectedMembership.department,
          jobTitle: selectedMembership.jobTitle,
          permissions: ROLE_PERMISSIONS[effectiveRole],
        },
        organizations: memberships.map((m) => {
          const org = m.organizationId as unknown as { _id: string; name: string; slug: string };
          return {
            id: String(org._id),
            name: org.name,
            slug: org.slug,
            role: m.role,
          };
        }),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function verifyMfaLoginChallenge(req: Request, res: Response, next: NextFunction) {
  try {
    const { mfaChallengeToken, code } = req.body as {
      mfaChallengeToken: string;
      code: string;
    };

    if (!mfaChallengeToken || !code) {
      throw AppError.validation('MFA challenge token and verification code are required');
    }

    let decoded: { sub: string; orgId: string; purpose: string };
    try {
      decoded = jwt.verify(mfaChallengeToken, env.JWT_ACCESS_SECRET) as {
        sub: string;
        orgId: string;
        purpose: string;
      };
    } catch {
      throw AppError.unauthorized('MFA challenge has expired. Please sign in again.');
    }

    if (decoded.purpose !== 'mfa_challenge') {
      throw AppError.unauthorized('Invalid MFA challenge token');
    }

    const user = await User.findById(decoded.sub).select('+mfaSecret +mfaRecoveryCodeHashes');
    if (!user || !user.mfaEnabled || !user.mfaSecret) {
      throw AppError.unauthorized('MFA is not configured for this account');
    }

    const cleanedCode = code.trim().toUpperCase();
    let isVerified = verifyTotpCode(user.mfaSecret, cleanedCode);
    let usedRecoveryCode = false;

    if (!isVerified) {
      const codeHash = hashToken(cleanedCode);
      const recoveryIdx = (user.mfaRecoveryCodeHashes || []).indexOf(codeHash);
      if (recoveryIdx !== -1) {
        isVerified = true;
        usedRecoveryCode = true;
        user.mfaRecoveryCodeHashes.splice(recoveryIdx, 1);
      }
    }

    if (!isVerified) {
      await logAudit({
        organizationId: decoded.orgId,
        actorId: user._id,
        actorEmail: user.email,
        category: 'SECURITY',
        action: 'MFA_CHALLENGE_FAILED',
        status: 'FAILURE',
        severity: 'HIGH',
        ipAddress: req.ip,
        userAgent: String(req.headers['user-agent'] || ''),
      });
      throw AppError.unauthorized('Invalid 2FA verification code or recovery code', 'INVALID_MFA_CODE');
    }

    const [membership, activeOrg] = await Promise.all([
      OrganizationMembership.findOne({
        userId: user._id,
        organizationId: decoded.orgId,
        status: 'ACTIVE',
      }),
      Organization.findById(decoded.orgId),
    ]);

    if (!activeOrg || (!membership && !user.isSuperAdmin)) {
      throw AppError.forbidden('Organization membership is unavailable');
    }

    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    user.lastLoginAt = new Date();
    user.lastLoginIp = req.ip || '127.0.0.1';
    await user.save();

    const effectiveRole: UserRole = user.isSuperAdmin
      ? 'SUPER_ADMIN'
      : membership?.role || 'EMPLOYEE';

    const { rawToken } = await createRefreshSession({
      userId: String(user._id),
      organizationId: String(activeOrg._id),
      req,
    });

    const accessToken = signAccessToken({
      sub: String(user._id),
      orgId: String(activeOrg._id),
      role: effectiveRole,
      email: user.email,
    });

    await logAudit({
      organizationId: activeOrg._id,
      actorId: user._id,
      actorEmail: user.email,
      category: 'SECURITY',
      action: usedRecoveryCode ? 'MFA_RECOVERY_CODE_LOGIN_SUCCESS' : 'MFA_TOTP_LOGIN_SUCCESS',
      ipAddress: req.ip,
      userAgent: String(req.headers['user-agent'] || ''),
    });

    setRefreshCookie(res, rawToken);

    return res.status(200).json({
      success: true,
      data: {
        accessToken,
        user: {
          id: String(user._id),
          firstName: user.firstName,
          lastName: user.lastName,
          fullName: `${user.firstName} ${user.lastName}`,
          email: user.email,
          avatarUrl: user.avatarUrl,
          isEmailVerified: user.isEmailVerified,
          mfaEnabled: user.mfaEnabled,
          isSuperAdmin: user.isSuperAdmin,
          notificationPreferences: user.notificationPreferences,
        },
        organization: {
          id: String(activeOrg._id),
          name: activeOrg.name,
          slug: activeOrg.slug,
          industry: activeOrg.industry,
          size: activeOrg.size,
          plan: activeOrg.plan,
          currency: activeOrg.currency,
          timezone: activeOrg.timezone,
        },
        membership: {
          id: String(membership?._id || ''),
          role: effectiveRole,
          department: membership?.department || 'Executive',
          jobTitle: membership?.jobTitle || 'Administrator',
          permissions: ROLE_PERMISSIONS[effectiveRole],
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function setupMfaTotp(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const user = await User.findById(auth.userId).select('+mfaTempSecret');
    if (!user) {
      throw AppError.notFound('User not found');
    }

    const secret = generateBase32Secret(20);
    user.mfaTempSecret = secret;
    await user.save();

    const issuer = encodeURIComponent('WorkSphere');
    const account = encodeURIComponent(user.email);
    const otpauthUrl = `otpauth://totp/${issuer}:${account}?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`;
    const currentTotpCode = generateTotpCode(secret);

    return res.status(200).json({
      success: true,
      data: {
        secret,
        otpauthUrl,
        currentTotpCode,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function verifyAndEnableMfaTotp(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const { code } = req.body as { code: string };

    const user = await User.findById(auth.userId).select(
      '+mfaTempSecret +mfaSecret +mfaRecoveryCodeHashes'
    );
    if (!user || !user.mfaTempSecret) {
      throw AppError.validation('Initiate MFA setup first before verifying');
    }

    const isValid = verifyTotpCode(user.mfaTempSecret, code);
    if (!isValid) {
      throw AppError.validation('Invalid 6-digit TOTP authenticator code');
    }

    const recoveryCodes = generateRecoveryCodes(8);
    user.mfaSecret = user.mfaTempSecret;
    user.mfaTempSecret = null;
    user.mfaEnabled = true;
    user.mfaRecoveryCodeHashes = recoveryCodes.map(hashToken);
    await user.save();

    await logAudit({
      organizationId: auth.organizationId,
      actorId: user._id,
      actorEmail: user.email,
      category: 'SECURITY',
      action: 'MFA_TOTP_ENABLED',
      ipAddress: req.ip,
      userAgent: String(req.headers['user-agent'] || ''),
    });

    return res.status(200).json({
      success: true,
      data: {
        mfaEnabled: true,
        recoveryCodes,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function disableMfaTotp(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const user = await User.findById(auth.userId).select(
      '+mfaSecret +mfaTempSecret +mfaRecoveryCodeHashes'
    );
    if (!user) {
      throw AppError.notFound('User not found');
    }

    user.mfaEnabled = false;
    user.mfaSecret = null;
    user.mfaTempSecret = null;
    user.mfaRecoveryCodeHashes = [];
    await user.save();

    await logAudit({
      organizationId: auth.organizationId,
      actorId: user._id,
      actorEmail: user.email,
      category: 'SECURITY',
      action: 'MFA_TOTP_DISABLED',
      severity: 'MEDIUM',
      ipAddress: req.ip,
      userAgent: String(req.headers['user-agent'] || ''),
    });

    return res.status(200).json({
      success: true,
      data: { mfaEnabled: false },
    });
  } catch (error) {
    next(error);
  }
}

export async function sendEmailVerificationOtp(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const user = await User.findById(auth.userId).select(
      '+emailVerificationOtpHash +emailVerificationExpiresAt'
    );
    if (!user) {
      throw AppError.notFound('User not found');
    }

    const otp = generateOtp6();
    user.emailVerificationOtpHash = hashToken(otp);
    user.emailVerificationExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    await sendTransactionalEmail({
      to: user.email,
      subject: 'WorkSphere Security — Verify Your Email Address',
      html: `<p>Hi ${user.firstName},</p><p>Your 6-digit email verification code is: <strong>${otp}</strong> (valid for 15 minutes).</p>`,
    });

    await logAudit({
      organizationId: auth.organizationId,
      actorId: user._id,
      actorEmail: user.email,
      category: 'SECURITY',
      action: 'EMAIL_VERIFICATION_OTP_SENT',
      ipAddress: req.ip,
    });

    return res.status(200).json({
      success: true,
      data: {
        message: `Verification OTP sent to ${user.email}`,
        ...(env.NODE_ENV !== 'production' ? { otpPreview: otp } : {}),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function verifyEmailOtp(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const { otp } = req.body as { otp: string };

    if (!otp || typeof otp !== 'string') {
      throw AppError.validation('6-digit verification OTP code is required');
    }

    const user = await User.findById(auth.userId).select(
      '+emailVerificationOtpHash +emailVerificationExpiresAt'
    );
    if (!user) {
      throw AppError.notFound('User not found');
    }

    if (
      !user.emailVerificationOtpHash ||
      !user.emailVerificationExpiresAt ||
      user.emailVerificationExpiresAt < new Date()
    ) {
      throw AppError.validation('Verification OTP has expired. Request a new code.');
    }

    if (hashToken(otp.trim()) !== user.emailVerificationOtpHash) {
      throw AppError.validation('Invalid 6-digit email verification code');
    }

    user.isEmailVerified = true;
    user.emailVerifiedAt = new Date();
    user.emailVerificationOtpHash = null;
    user.emailVerificationExpiresAt = null;
    await user.save();

    await logAudit({
      organizationId: auth.organizationId,
      actorId: user._id,
      actorEmail: user.email,
      category: 'SECURITY',
      action: 'EMAIL_VERIFIED_SUCCESS',
      ipAddress: req.ip,
    });

    return res.status(200).json({
      success: true,
      data: {
        isEmailVerified: true,
        emailVerifiedAt: user.emailVerifiedAt,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function listActiveSessions(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const rawCookie = req.cookies?.[REFRESH_COOKIE_NAME];
    const currentHash = rawCookie ? hashToken(rawCookie) : '';

    const sessions = await RefreshSession.find({
      userId: auth.userId,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    })
      .sort({ createdAt: -1 })
      .lean();

    const formatted = sessions.map((s) => ({
      id: String(s._id),
      ipAddress: s.ipAddress || '127.0.0.1',
      userAgent: s.userAgent || 'Browser Session',
      createdAt: s.createdAt,
      expiresAt: s.expiresAt,
      isCurrent: s.tokenHash === currentHash,
    }));

    return res.status(200).json({
      success: true,
      data: formatted,
    });
  } catch (error) {
    next(error);
  }
}

export async function revokeSessionById(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const session = await RefreshSession.findOne({
      _id: req.params.sessionId,
      userId: auth.userId,
    });

    if (!session) {
      throw AppError.notFound('Session not found');
    }

    session.revokedAt = new Date();
    await session.save();

    await logAudit({
      organizationId: auth.organizationId,
      actorId: auth.userId,
      actorEmail: auth.email,
      category: 'SECURITY',
      action: 'DEVICE_SESSION_REVOKED',
      ipAddress: req.ip,
      details: { sessionId: String(session._id), targetIp: session.ipAddress },
    });

    return res.status(200).json({
      success: true,
      data: { id: String(session._id), revoked: true },
    });
  } catch (error) {
    next(error);
  }
}

export async function revokeAllOtherSessions(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const rawCookie = req.cookies?.[REFRESH_COOKIE_NAME];
    const currentHash = rawCookie ? hashToken(rawCookie) : '';

    const filter: Record<string, unknown> = {
      userId: auth.userId,
      revokedAt: null,
    };
    if (currentHash) {
      filter.tokenHash = { $ne: currentHash };
    }

    const result = await RefreshSession.updateMany(filter, {
      $set: { revokedAt: new Date() },
    });

    await logAudit({
      organizationId: auth.organizationId,
      actorId: auth.userId,
      actorEmail: auth.email,
      category: 'SECURITY',
      action: 'ALL_OTHER_SESSIONS_REVOKED',
      ipAddress: req.ip,
      details: { revokedCount: result.modifiedCount },
    });

    return res.status(200).json({
      success: true,
      data: { revokedCount: result.modifiedCount },
    });
  } catch (error) {
    next(error);
  }
}

export async function refreshAccessToken(req: Request, res: Response, next: NextFunction) {
  try {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;
    if (!rawToken || typeof rawToken !== 'string') {
      throw AppError.unauthorized('Refresh token not provided', 'REFRESH_TOKEN_MISSING');
    }

    const tokenHash = hashToken(rawToken);
    const existingSession = await RefreshSession.findOne({ tokenHash });

    if (!existingSession) {
      clearRefreshCookie(res);
      throw AppError.unauthorized('Invalid refresh session', 'INVALID_REFRESH_TOKEN');
    }

    // Reuse detection: if token was already rotated/revoked, invalidate the entire session family
    if (existingSession.revokedAt) {
      await RefreshSession.updateMany(
        { familyId: existingSession.familyId, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
      await logAudit({
        organizationId: existingSession.organizationId,
        actorId: existingSession.userId,
        category: 'SECURITY',
        action: 'REFRESH_TOKEN_REUSE_DETECTED_FAMILY_REVOKED',
        status: 'FAILURE',
        severity: 'CRITICAL',
        ipAddress: req.ip,
        userAgent: String(req.headers['user-agent'] || ''),
        details: { familyId: existingSession.familyId },
      });
      clearRefreshCookie(res);
      throw AppError.unauthorized(
        'Security alert: Refresh token reuse detected. Session revoked.',
        'REFRESH_TOKEN_REUSED'
      );
    }

    if (existingSession.expiresAt < new Date()) {
      existingSession.revokedAt = new Date();
      await existingSession.save();
      clearRefreshCookie(res);
      throw AppError.unauthorized('Refresh session has expired', 'REFRESH_TOKEN_EXPIRED');
    }

    const [user, membership, organization] = await Promise.all([
      User.findById(existingSession.userId),
      OrganizationMembership.findOne({
        userId: existingSession.userId,
        organizationId: existingSession.organizationId,
        status: 'ACTIVE',
      }),
      Organization.findById(existingSession.organizationId),
    ]);

    if (!user || !organization || (!membership && !user.isSuperAdmin)) {
      existingSession.revokedAt = new Date();
      await existingSession.save();
      clearRefreshCookie(res);
      throw AppError.unauthorized('Account or organization membership is no longer active');
    }

    // Rotate refresh token atomically
    const { rawToken: newRawToken, tokenHash: newTokenHash } = await createRefreshSession({
      userId: String(user._id),
      organizationId: String(organization._id),
      familyId: existingSession.familyId,
      req,
    });

    existingSession.revokedAt = new Date();
    existingSession.replacedByTokenHash = newTokenHash;
    await existingSession.save();

    const effectiveRole: UserRole = user.isSuperAdmin
      ? 'SUPER_ADMIN'
      : membership?.role || 'EMPLOYEE';

    const accessToken = signAccessToken({
      sub: String(user._id),
      orgId: String(organization._id),
      role: effectiveRole,
      email: user.email,
    });

    setRefreshCookie(res, newRawToken);

    return res.status(200).json({
      success: true,
      data: {
        accessToken,
        user: {
          id: String(user._id),
          firstName: user.firstName,
          lastName: user.lastName,
          fullName: `${user.firstName} ${user.lastName}`,
          email: user.email,
          avatarUrl: user.avatarUrl,
          isEmailVerified: user.isEmailVerified,
          mfaEnabled: user.mfaEnabled,
          isSuperAdmin: user.isSuperAdmin,
          notificationPreferences: user.notificationPreferences,
        },
        organization: {
          id: String(organization._id),
          name: organization.name,
          slug: organization.slug,
          industry: organization.industry,
          size: organization.size,
          plan: organization.plan,
          currency: organization.currency,
          timezone: organization.timezone,
        },
        membership: {
          id: String(membership?._id || ''),
          role: effectiveRole,
          department: membership?.department || 'Platform',
          jobTitle: membership?.jobTitle || 'Super Admin',
          permissions: ROLE_PERMISSIONS[effectiveRole],
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction) {
  try {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;
    if (rawToken && typeof rawToken === 'string') {
      const tokenHash = hashToken(rawToken);
      const session = await RefreshSession.findOne({ tokenHash });
      if (session && !session.revokedAt) {
        session.revokedAt = new Date();
        await session.save();
        await logAudit({
          organizationId: session.organizationId,
          actorId: session.userId,
          category: 'AUTH',
          action: 'USER_LOGOUT',
          ipAddress: req.ip,
          userAgent: String(req.headers['user-agent'] || ''),
        });
      }
    }

    clearRefreshCookie(res);
    return res.status(200).json({
      success: true,
      data: { message: 'Logged out successfully' },
    });
  } catch (error) {
    next(error);
  }
}

export async function forgotPassword(req: Request, res: Response, next: NextFunction) {
  try {
    const { email } = req.body as { email: string };
    const user = await User.findOne({ email });

    let devResetToken: string | undefined;
    if (user) {
      const rawResetToken = crypto.randomBytes(32).toString('hex');
      user.passwordResetTokenHash = hashToken(rawResetToken);
      user.passwordResetExpiresAt = new Date(Date.now() + 60 * 60 * 1000);
      await user.save();

      if (env.NODE_ENV !== 'production') {
        devResetToken = rawResetToken;
      }

      await sendTransactionalEmail({
        to: user.email,
        subject: 'WorkSphere Password Reset Request',
        html: `<p>Hi ${user.firstName},</p><p>Use token <code>${rawResetToken}</code> or visit <code>/reset-password?token=${rawResetToken}</code> within 60 minutes to reset your password.</p>`,
      });

      await logAudit({
        actorId: user._id,
        actorEmail: user.email,
        category: 'SECURITY',
        action: 'PASSWORD_RESET_REQUESTED',
        ipAddress: req.ip,
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        message: 'If an account matches that email, password reset instructions have been sent.',
        ...(devResetToken ? { resetTokenPreview: devResetToken } : {}),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function resetPassword(req: Request, res: Response, next: NextFunction) {
  try {
    const { token, password } = req.body as { token: string; password: string };
    const tokenHash = hashToken(token);

    const user = await User.findOne({
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: { $gt: new Date() },
    }).select('+passwordResetTokenHash +passwordResetExpiresAt');

    if (!user) {
      throw AppError.unauthorized('Password reset token is invalid or has expired', 'INVALID_RESET_TOKEN');
    }

    user.passwordHash = await bcrypt.hash(password, 12);
    user.passwordResetTokenHash = null;
    user.passwordResetExpiresAt = null;
    user.passwordChangedAt = new Date();
    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    await user.save();

    // Revoke all active refresh sessions for security
    await RefreshSession.updateMany(
      { userId: user._id, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );

    await logAudit({
      actorId: user._id,
      actorEmail: user.email,
      category: 'SECURITY',
      action: 'PASSWORD_RESET_COMPLETED',
      ipAddress: req.ip,
    });

    return res.status(200).json({
      success: true,
      data: { message: 'Password has been reset successfully. You may now sign in.' },
    });
  } catch (error) {
    next(error);
  }
}

export async function acceptInvitation(req: Request, res: Response, next: NextFunction) {
  try {
    const input = req.body as AcceptInvitationInput;
    const tokenHash = hashToken(input.token);

    const invitation = await Invitation.findOne({
      $or: [{ tokenHash }, { rawTokenPreview: input.token }],
      status: 'PENDING',
    });

    if (!invitation || invitation.expiresAt < new Date()) {
      throw AppError.notFound('Invitation token is invalid or has expired');
    }

    const organization = await Organization.findById(invitation.organizationId);
    if (!organization || organization.status === 'SUSPENDED') {
      throw AppError.forbidden('Target organization is unavailable');
    }

    let user = await User.findOne({ email: invitation.email });
    const passwordHash = await bcrypt.hash(input.password, 12);

    if (!user) {
      user = await User.create({
        firstName: input.firstName,
        lastName: input.lastName,
        email: invitation.email,
        passwordHash,
        isEmailVerified: true,
        emailVerifiedAt: new Date(),
        lastLoginAt: new Date(),
      });
    } else {
      user.firstName = input.firstName || user.firstName;
      user.lastName = input.lastName || user.lastName;
      user.passwordHash = passwordHash;
      user.lastLoginAt = new Date();
      await user.save();
    }

    const existingMembership = await OrganizationMembership.findOne({
      organizationId: organization._id,
      userId: user._id,
    });

    let membership;
    if (existingMembership) {
      existingMembership.status = 'ACTIVE';
      existingMembership.role = invitation.role;
      existingMembership.department = invitation.department;
      existingMembership.jobTitle = invitation.jobTitle;
      membership = await existingMembership.save();
    } else {
      membership = await OrganizationMembership.create({
        organizationId: organization._id,
        userId: user._id,
        role: invitation.role,
        department: invitation.department,
        jobTitle: invitation.jobTitle,
        status: 'ACTIVE',
        teamIds: invitation.teamId ? [invitation.teamId] : [],
        invitedBy: invitation.invitedBy,
      });
    }

    if (invitation.teamId) {
      await Team.findByIdAndUpdate(invitation.teamId, {
        $addToSet: { members: user._id },
      });
    }

    invitation.status = 'ACCEPTED';
    invitation.acceptedAt = new Date();
    await invitation.save();

    await createAndEmitNotification({
      organizationId: organization._id,
      recipientId: invitation.invitedBy,
      actorId: user._id,
      type: 'ORG_INVITATION',
      title: 'Team Invitation Accepted',
      message: `${user.firstName} ${user.lastName} (${user.email}) joined ${organization.name} as ${invitation.role}.`,
      link: '/team',
      entityType: 'TEAM',
      entityId: membership._id,
    });

    const { rawToken } = await createRefreshSession({
      userId: String(user._id),
      organizationId: String(organization._id),
      req,
    });

    const accessToken = signAccessToken({
      sub: String(user._id),
      orgId: String(organization._id),
      role: membership.role,
      email: user.email,
    });

    setRefreshCookie(res, rawToken);

    return res.status(200).json({
      success: true,
      data: {
        accessToken,
        user: {
          id: String(user._id),
          firstName: user.firstName,
          lastName: user.lastName,
          fullName: `${user.firstName} ${user.lastName}`,
          email: user.email,
          avatarUrl: user.avatarUrl,
          isEmailVerified: user.isEmailVerified,
          mfaEnabled: user.mfaEnabled,
          isSuperAdmin: user.isSuperAdmin,
        },
        organization: {
          id: String(organization._id),
          name: organization.name,
          slug: organization.slug,
          industry: organization.industry,
          size: organization.size,
          plan: organization.plan,
          currency: organization.currency,
          timezone: organization.timezone,
        },
        membership: {
          id: String(membership._id),
          role: membership.role,
          department: membership.department,
          jobTitle: membership.jobTitle,
          permissions: ROLE_PERMISSIONS[membership.role],
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getCurrentSession(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const [user, organization, membership, allMemberships] = await Promise.all([
      User.findById(auth.userId).lean(),
      Organization.findById(auth.organizationId).lean(),
      OrganizationMembership.findOne({
        userId: auth.userId,
        organizationId: auth.organizationId,
      }).lean(),
      OrganizationMembership.find({
        userId: auth.userId,
        status: 'ACTIVE',
      })
        .populate('organizationId', 'name slug industry plan')
        .lean(),
    ]);

    if (!user || !organization) {
      throw AppError.unauthorized('Session no longer valid');
    }

    return res.status(200).json({
      success: true,
      data: {
        user: {
          id: String(user._id),
          firstName: user.firstName,
          lastName: user.lastName,
          fullName: `${user.firstName} ${user.lastName}`,
          email: user.email,
          phone: user.phone,
          avatarUrl: user.avatarUrl,
          isEmailVerified: user.isEmailVerified,
          emailVerifiedAt: user.emailVerifiedAt,
          mfaEnabled: user.mfaEnabled,
          isSuperAdmin: user.isSuperAdmin,
          notificationPreferences: user.notificationPreferences,
        },
        organization: {
          id: String(organization._id),
          name: organization.name,
          slug: organization.slug,
          industry: organization.industry,
          size: organization.size,
          website: organization.website,
          plan: organization.plan,
          currency: organization.currency,
          timezone: organization.timezone,
          securityPolicy: organization.securityPolicy,
        },
        membership: {
          id: String(membership?._id || ''),
          role: auth.role,
          department: membership?.department || 'Executive',
          jobTitle: membership?.jobTitle || 'Administrator',
          permissions: ROLE_PERMISSIONS[auth.role],
        },
        organizations: allMemberships
          .filter((m) => m.organizationId)
          .map((m) => {
            const org = m.organizationId as unknown as {
              _id: string;
              name: string;
              slug: string;
            };
            return {
              id: String(org._id),
              name: org.name,
              slug: org.slug,
              role: m.role,
            };
          }),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function switchOrganization(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const { organizationId } = req.body as { organizationId: string };

    const [user, targetOrg, membership] = await Promise.all([
      User.findById(auth.userId),
      Organization.findById(organizationId),
      OrganizationMembership.findOne({
        userId: auth.userId,
        organizationId,
        status: 'ACTIVE',
      }),
    ]);

    if (!user || !targetOrg) {
      throw AppError.notFound('Target organization not found');
    }

    if (!membership && !user.isSuperAdmin) {
      throw AppError.forbidden('You do not have access to this organization');
    }

    const effectiveRole: UserRole = user.isSuperAdmin
      ? 'SUPER_ADMIN'
      : membership?.role || 'EMPLOYEE';

    const { rawToken } = await createRefreshSession({
      userId: String(user._id),
      organizationId: String(targetOrg._id),
      req,
    });

    const accessToken = signAccessToken({
      sub: String(user._id),
      orgId: String(targetOrg._id),
      role: effectiveRole,
      email: user.email,
    });

    setRefreshCookie(res, rawToken);

    return res.status(200).json({
      success: true,
      data: {
        accessToken,
        organization: {
          id: String(targetOrg._id),
          name: targetOrg.name,
          slug: targetOrg.slug,
          industry: targetOrg.industry,
          size: targetOrg.size,
          plan: targetOrg.plan,
          currency: targetOrg.currency,
          timezone: targetOrg.timezone,
        },
        membership: {
          id: String(membership?._id || ''),
          role: effectiveRole,
          department: membership?.department || 'Platform',
          jobTitle: membership?.jobTitle || 'Super Admin',
          permissions: ROLE_PERMISSIONS[effectiveRole],
        },
      },
    });
  } catch (error) {
    next(error);
  }
}
