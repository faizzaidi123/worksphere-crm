import mongoose, { Schema, Document, Types } from 'mongoose';
import { CUSTOMER_STATUSES, CustomerStatus } from '@worksphere/shared';

export interface ICustomerInteraction {
  _id?: Types.ObjectId;
  type: 'CALL' | 'EMAIL' | 'MEETING' | 'NOTE';
  summary: string;
  loggedBy: Types.ObjectId;
  createdAt: Date;
}

export interface ICustomer extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  companyName: string;
  contactName: string;
  email: string;
  phone: string;
  website: string;
  industry: string;
  status: CustomerStatus;
  ownerId?: Types.ObjectId | null;
  annualRevenue: number;
  address: string;
  tags: string[];
  notes: string;
  sourceLeadId?: Types.ObjectId | null;
  interactions: ICustomerInteraction[];
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const interactionSchema = new Schema<ICustomerInteraction>(
  {
    type: { type: String, enum: ['CALL', 'EMAIL', 'MEETING', 'NOTE'], default: 'NOTE' },
    summary: { type: String, required: true, trim: true, maxlength: 1500 },
    loggedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const customerSchema = new Schema<ICustomer>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    companyName: { type: String, required: true, trim: true, maxlength: 120 },
    contactName: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, default: '', trim: true },
    website: { type: String, default: '', trim: true },
    industry: { type: String, default: 'Technology', trim: true },
    status: { type: String, enum: CUSTOMER_STATUSES, default: 'ACTIVE' },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    annualRevenue: { type: Number, default: 0, min: 0 },
    address: { type: String, default: '', trim: true },
    tags: [{ type: String, trim: true }],
    notes: { type: String, default: '', maxlength: 2000 },
    sourceLeadId: { type: Schema.Types.ObjectId, ref: 'Lead', default: null },
    interactions: [interactionSchema],
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

customerSchema.index({ organizationId: 1, status: 1, createdAt: -1 });
customerSchema.index({ organizationId: 1, ownerId: 1 });
customerSchema.index({ organizationId: 1, companyName: 1 });

export const Customer = mongoose.model<ICustomer>('Customer', customerSchema);
