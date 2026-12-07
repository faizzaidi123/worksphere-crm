import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IActivityLog extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  actorId: Types.ObjectId;
  entityType: 'LEAD' | 'CUSTOMER' | 'DEAL' | 'PROJECT' | 'TASK' | 'TEAM' | 'ORGANIZATION';
  entityId: Types.ObjectId;
  action: string;
  description: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const activityLogSchema = new Schema<IActivityLog>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    entityType: {
      type: String,
      enum: ['LEAD', 'CUSTOMER', 'DEAL', 'PROJECT', 'TASK', 'TEAM', 'ORGANIZATION'],
      required: true,
    },
    entityId: { type: Schema.Types.ObjectId, required: true },
    action: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

activityLogSchema.index({ organizationId: 1, entityType: 1, entityId: 1, createdAt: -1 });
activityLogSchema.index({ organizationId: 1, createdAt: -1 });

export const ActivityLog = mongoose.model<IActivityLog>('ActivityLog', activityLogSchema);
