import mongoose, { Schema, Document, Types } from 'mongoose';
import { USER_ROLES, UserRole } from '@worksphere/shared';

export interface IOrganizationMembership extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  userId: Types.ObjectId;
  role: UserRole;
  department: string;
  jobTitle: string;
  status: 'ACTIVE' | 'INACTIVE';
  teamIds: Types.ObjectId[];
  joinedAt: Date;
  invitedBy?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const membershipSchema = new Schema<IOrganizationMembership>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: USER_ROLES, default: 'EMPLOYEE', required: true },
    department: { type: String, default: 'Engineering', trim: true },
    jobTitle: { type: String, default: 'Specialist', trim: true },
    status: { type: String, enum: ['ACTIVE', 'INACTIVE'], default: 'ACTIVE' },
    teamIds: [{ type: Schema.Types.ObjectId, ref: 'Team' }],
    joinedAt: { type: Date, default: Date.now },
    invitedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

membershipSchema.index({ organizationId: 1, userId: 1 }, { unique: true });
membershipSchema.index({ organizationId: 1, role: 1, status: 1 });
membershipSchema.index({ userId: 1, status: 1 });

export const OrganizationMembership = mongoose.model<IOrganizationMembership>(
  'OrganizationMembership',
  membershipSchema
);
