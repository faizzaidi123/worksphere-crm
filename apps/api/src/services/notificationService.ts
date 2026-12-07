import { Types } from 'mongoose';
import { NotificationType } from '@worksphere/shared';
import { ActivityLog, AuditLog, Notification, User } from '../models/index.js';
import { emitToOrganization, emitToUser } from '../sockets/socketServer.js';
import { hashSha256 } from '../utils/cryptoSecurity.js';

export interface CreateNotificationParams {
  organizationId: string | Types.ObjectId;
  recipientId: string | Types.ObjectId;
  actorId?: string | Types.ObjectId | null;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  entityType?: string;
  entityId?: string | Types.ObjectId | null;
}

export async function createAndEmitNotification(params: CreateNotificationParams) {
  const recipient = await User.findById(params.recipientId).select('notificationPreferences').lean();
  if (recipient?.notificationPreferences && !recipient.notificationPreferences.inAppNotifications) {
    return null;
  }

  const notification = await Notification.create({
    organizationId: params.organizationId,
    recipientId: params.recipientId,
    actorId: params.actorId || null,
    type: params.type,
    title: params.title,
    message: params.message,
    link: params.link || '/dashboard',
    entityType: params.entityType || '',
    entityId: params.entityId || null,
    isRead: false,
  });

  const populated = await Notification.findById(notification._id)
    .populate('actorId', 'firstName lastName email avatarUrl')
    .lean();

  const unreadCount = await Notification.countDocuments({
    organizationId: params.organizationId,
    recipientId: params.recipientId,
    isRead: false,
  });

  emitToUser(String(params.recipientId), 'notification:new', {
    notification: populated,
    unreadCount,
  });

  return populated;
}

export async function logActivity(params: {
  organizationId: string | Types.ObjectId;
  actorId: string | Types.ObjectId;
  entityType: 'LEAD' | 'CUSTOMER' | 'DEAL' | 'PROJECT' | 'TASK' | 'TEAM' | 'ORGANIZATION';
  entityId: string | Types.ObjectId;
  action: string;
  description: string;
  metadata?: Record<string, unknown>;
}) {
  const entry = await ActivityLog.create({
    organizationId: params.organizationId,
    actorId: params.actorId,
    entityType: params.entityType,
    entityId: params.entityId,
    action: params.action,
    description: params.description,
    metadata: params.metadata || {},
  });

  emitToOrganization(String(params.organizationId), 'activity:new', {
    entityType: params.entityType,
    entityId: String(params.entityId),
    action: params.action,
    description: params.description,
    createdAt: entry.createdAt,
  });

  return entry;
}

function computeAuditHash(payload: {
  previousHash: string;
  organizationId: string;
  actorEmail: string;
  category: string;
  action: string;
  status: string;
}): string {
  return hashSha256(
    `${payload.previousHash}|${payload.organizationId}|${payload.actorEmail}|${payload.category}|${payload.action}|${payload.status}`
  );
}

export async function logAudit(params: {
  organizationId?: string | Types.ObjectId | null;
  actorId?: string | Types.ObjectId | null;
  actorEmail?: string;
  category: 'AUTH' | 'SECURITY' | 'RBAC' | 'DATA' | 'SETTINGS' | 'PLATFORM' | 'INTEGRATION';
  action: string;
  status?: 'SUCCESS' | 'FAILURE';
  severity?: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  ipAddress?: string;
  userAgent?: string;
  details?: Record<string, unknown>;
}) {
  const orgIdStr = params.organizationId ? String(params.organizationId) : 'GLOBAL';
  const actorEmail = params.actorEmail || 'anonymous';
  const status = params.status || 'SUCCESS';
  const severity =
    params.severity ||
    (status === 'FAILURE' || params.category === 'SECURITY' ? 'HIGH' : 'LOW');

  const lastEntry = await AuditLog.findOne({
    organizationId: params.organizationId || null,
  })
    .sort({ createdAt: -1, _id: -1 })
    .select('integrityHash')
    .lean();

  const previousHash = lastEntry?.integrityHash || 'GENESIS';
  const integrityHash = computeAuditHash({
    previousHash,
    organizationId: orgIdStr,
    actorEmail,
    category: params.category,
    action: params.action,
    status,
  });

  return AuditLog.create({
    organizationId: params.organizationId || null,
    actorId: params.actorId || null,
    actorEmail,
    category: params.category,
    action: params.action,
    status,
    severity,
    ipAddress: params.ipAddress || '',
    userAgent: params.userAgent || '',
    details: params.details || {},
    previousHash,
    integrityHash,
  });
}

export async function verifyAuditLogChain(organizationId: string | Types.ObjectId) {
  const logs = await AuditLog.find({ organizationId })
    .sort({ createdAt: 1, _id: 1 })
    .lean();

  let expectedPrev = 'GENESIS';
  let verifiedCount = 0;

  for (const entry of logs) {
    const recomputed = computeAuditHash({
      previousHash: entry.previousHash || 'GENESIS',
      organizationId: String(organizationId),
      actorEmail: entry.actorEmail,
      category: entry.category,
      action: entry.action,
      status: entry.status,
    });

    if (entry.integrityHash !== recomputed || (verifiedCount > 0 && entry.previousHash !== expectedPrev)) {
      return {
        valid: false,
        totalEntries: logs.length,
        verifiedCount,
        brokenAtLogId: String(entry._id),
      };
    }
    expectedPrev = entry.integrityHash;
    verifiedCount++;
  }

  return {
    valid: true,
    totalEntries: logs.length,
    verifiedCount,
    headHash: expectedPrev,
  };
}
