import mongoose, { Schema, Document, Types } from 'mongoose';
import { DEAL_STAGES, DealStage } from '@worksphere/shared';

export interface IDealStageHistory {
  fromStage?: DealStage | null;
  toStage: DealStage;
  changedBy: Types.ObjectId;
  changedAt: Date;
  reason?: string;
}

export interface IDeal extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  title: string;
  value: number;
  currency: string;
  stage: DealStage;
  probability: number;
  order: number;
  customerId?: Types.ObjectId | null;
  leadId?: Types.ObjectId | null;
  ownerId?: Types.ObjectId | null;
  expectedCloseDate?: Date | null;
  closedAt?: Date | null;
  winLossReason: string;
  notes: string;
  tags: string[];
  stageHistory: IDealStageHistory[];
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const stageHistorySchema = new Schema<IDealStageHistory>(
  {
    fromStage: { type: String, enum: [...DEAL_STAGES, null], default: null },
    toStage: { type: String, enum: DEAL_STAGES, required: true },
    changedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    changedAt: { type: Date, default: Date.now },
    reason: { type: String, default: '' },
  },
  { _id: false }
);

const dealSchema = new Schema<IDeal>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    title: { type: String, required: true, trim: true, maxlength: 150 },
    value: { type: Number, required: true, min: 0, default: 0 },
    currency: { type: String, default: 'USD' },
    stage: { type: String, enum: DEAL_STAGES, default: 'NEW' },
    probability: { type: Number, min: 0, max: 100, default: 20 },
    order: { type: Number, default: 0 },
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer', default: null },
    leadId: { type: Schema.Types.ObjectId, ref: 'Lead', default: null },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    expectedCloseDate: { type: Date, default: null },
    closedAt: { type: Date, default: null },
    winLossReason: { type: String, default: '', maxlength: 500 },
    notes: { type: String, default: '', maxlength: 2000 },
    tags: [{ type: String, trim: true }],
    stageHistory: [stageHistorySchema],
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

dealSchema.index({ organizationId: 1, stage: 1, order: 1 });
dealSchema.index({ organizationId: 1, ownerId: 1, stage: 1 });
dealSchema.index({ organizationId: 1, customerId: 1 });
dealSchema.index({ organizationId: 1, createdAt: -1 });

export const Deal = mongoose.model<IDeal>('Deal', dealSchema);
