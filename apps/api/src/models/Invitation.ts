import mongoose, { Schema, Document, Types } from 'mongoose';
import { USER_ROLES, UserRole } from '@worksphere/shared';

export interface IInvitation extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  department: string;
  jobTitle: string;
  teamId?: Types.ObjectId | null;
  tokenHash: string;
  rawTokenPreview?: string;
  status: 'PENDING' | 'ACCEPTED' | 'EXPIRED' | 'REVOKED';
  invitedBy: Types.ObjectId;
  expiresAt: Date;
  acceptedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const invitationSchema = new Schema<IInvitation>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    firstName: { type: String, default: '', trim: true },
    lastName: { type: String, default: '', trim: true },
    role: { type: String, enum: USER_ROLES, default: 'EMPLOYEE' },
    department: { type: String, default: 'Engineering', trim: true },
    jobTitle: { type: String, default: 'Specialist', trim: true },
    teamId: { type: Schema.Types.ObjectId, ref: 'Team', default: null },
    tokenHash: { type: String, required: true, unique: true },
    rawTokenPreview: { type: String, default: '' },
    status: {
      type: String,
      enum: ['PENDING', 'ACCEPTED', 'EXPIRED', 'REVOKED'],
      default: 'PENDING',
    },
    invitedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    expiresAt: { type: Date, required: true },
    acceptedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

invitationSchema.index({ organizationId: 1, email: 1, status: 1 });

export const Invitation = mongoose.model<IInvitation>('Invitation', invitationSchema);
