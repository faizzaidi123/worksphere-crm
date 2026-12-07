import mongoose, { Schema, Document, Types } from 'mongoose';
import {
  LEAD_SOURCES,
  LEAD_STATUSES,
  LeadSource,
  LeadStatus,
  PRIORITIES,
  Priority,
} from '@worksphere/shared';

export interface ILead extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  company: string;
  jobTitle: string;
  source: LeadSource;
  status: LeadStatus;
  priority: Priority;
  estimatedValue: number;
  assignedTo?: Types.ObjectId | null;
  followUpDate?: Date | null;
  tags: string[];
  notes: string;
  isArchived: boolean;
  convertedAt?: Date | null;
  convertedCustomerId?: Types.ObjectId | null;
  convertedDealId?: Types.ObjectId | null;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const leadSchema = new Schema<ILead>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    firstName: { type: String, required: true, trim: true, maxlength: 60 },
    lastName: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, default: '', trim: true },
    company: { type: String, required: true, trim: true, maxlength: 120 },
    jobTitle: { type: String, default: '', trim: true },
    source: { type: String, enum: LEAD_SOURCES, default: 'WEBSITE' },
    status: { type: String, enum: LEAD_STATUSES, default: 'NEW' },
    priority: { type: String, enum: PRIORITIES, default: 'MEDIUM' },
    estimatedValue: { type: Number, default: 0, min: 0 },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    followUpDate: { type: Date, default: null },
    tags: [{ type: String, trim: true }],
    notes: { type: String, default: '', maxlength: 2000 },
    isArchived: { type: Boolean, default: false },
    convertedAt: { type: Date, default: null },
    convertedCustomerId: { type: Schema.Types.ObjectId, ref: 'Customer', default: null },
    convertedDealId: { type: Schema.Types.ObjectId, ref: 'Deal', default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

leadSchema.index({ organizationId: 1, isArchived: 1, status: 1, priority: 1 });
leadSchema.index({ organizationId: 1, assignedTo: 1, status: 1 });
leadSchema.index({ organizationId: 1, createdAt: -1 });
leadSchema.index({ organizationId: 1, company: 1, email: 1 });

export const Lead = mongoose.model<ILead>('Lead', leadSchema);
