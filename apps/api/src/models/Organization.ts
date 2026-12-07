import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IOrganization extends Document {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  industry: string;
  size: string;
  website: string;
  logoUrl: string;
  timezone: string;
  currency: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'TRIAL';
  plan: 'STARTER' | 'GROWTH' | 'ENTERPRISE';
  ownerId: Types.ObjectId;
  securityPolicy: {
    mfaRequired: boolean;
    sessionTimeoutMinutes: number;
    allowGuestInvites: boolean;
    ipAllowlist: string[];
    passwordMinLength: number;
    requireEmailVerification: boolean;
    webhookUrl: string;
    webhookSecret: string;
    webhookEvents: string[];
  };
  createdAt: Date;
  updatedAt: Date;
}

const organizationSchema = new Schema<IOrganization>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    industry: { type: String, default: 'Technology', trim: true },
    size: { type: String, default: '11-50' },
    website: { type: String, default: '', trim: true },
    logoUrl: { type: String, default: '' },
    timezone: { type: String, default: 'UTC' },
    currency: { type: String, default: 'USD' },
    status: { type: String, enum: ['ACTIVE', 'SUSPENDED', 'TRIAL'], default: 'ACTIVE', index: true },
    plan: { type: String, enum: ['STARTER', 'GROWTH', 'ENTERPRISE'], default: 'ENTERPRISE' },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    securityPolicy: {
      mfaRequired: { type: Boolean, default: false },
      sessionTimeoutMinutes: { type: Number, default: 1440 },
      allowGuestInvites: { type: Boolean, default: true },
      ipAllowlist: { type: [String], default: [] },
      passwordMinLength: { type: Number, default: 8 },
      requireEmailVerification: { type: Boolean, default: false },
      webhookUrl: { type: String, default: '' },
      webhookSecret: { type: String, default: '' },
      webhookEvents: {
        type: [String],
        default: ['AUTH_SECURITY', 'LEAD_CONVERTED', 'DEAL_WON', 'PROJECT_COMPLETED'],
      },
    },
  },
  { timestamps: true }
);

export const Organization = mongoose.model<IOrganization>('Organization', organizationSchema);
