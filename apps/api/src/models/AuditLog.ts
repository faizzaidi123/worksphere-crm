import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IAuditLog extends Document {
  _id: Types.ObjectId;
  organizationId?: Types.ObjectId | null;
  actorId?: Types.ObjectId | null;
  actorEmail: string;
  category: 'AUTH' | 'SECURITY' | 'RBAC' | 'DATA' | 'SETTINGS' | 'PLATFORM' | 'INTEGRATION';
  action: string;
  status: 'SUCCESS' | 'FAILURE';
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  ipAddress: string;
  userAgent: string;
  details?: Record<string, unknown>;
  previousHash: string;
  integrityHash: string;
  createdAt: Date;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', default: null },
    actorId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    actorEmail: { type: String, default: 'anonymous', trim: true },
    category: {
      type: String,
      enum: ['AUTH', 'SECURITY', 'RBAC', 'DATA', 'SETTINGS', 'PLATFORM', 'INTEGRATION'],
      default: 'AUTH',
    },
    action: { type: String, required: true, trim: true },
    status: { type: String, enum: ['SUCCESS', 'FAILURE'], default: 'SUCCESS' },
    severity: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'], default: 'LOW' },
    ipAddress: { type: String, default: '' },
    userAgent: { type: String, default: '' },
    details: { type: Schema.Types.Mixed, default: {} },
    previousHash: { type: String, default: 'GENESIS' },
    integrityHash: { type: String, required: true, index: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

auditLogSchema.index({ organizationId: 1, category: 1, createdAt: -1 });
auditLogSchema.index({ organizationId: 1, createdAt: 1 });
auditLogSchema.index({ actorId: 1, createdAt: -1 });

export const AuditLog = mongoose.model<IAuditLog>('AuditLog', auditLogSchema);
