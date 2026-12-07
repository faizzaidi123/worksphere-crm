import mongoose, { Schema, Document, Types } from 'mongoose';
import { PRIORITIES, Priority, PROJECT_STATUSES, ProjectStatus } from '@worksphere/shared';

export interface IMilestone {
  _id?: Types.ObjectId;
  title: string;
  dueDate?: Date | null;
  completed: boolean;
}

export interface IProject extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  name: string;
  code: string;
  description: string;
  status: ProjectStatus;
  priority: Priority;
  progress: number;
  ownerId: Types.ObjectId;
  customerId?: Types.ObjectId | null;
  teamId?: Types.ObjectId | null;
  members: Types.ObjectId[];
  startDate?: Date | null;
  dueDate?: Date | null;
  budget: number;
  milestones: IMilestone[];
  tags: string[];
  isArchived: boolean;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const milestoneSubSchema = new Schema<IMilestone>(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    dueDate: { type: Date, default: null },
    completed: { type: Boolean, default: false },
  },
  { _id: true }
);

const projectSchema = new Schema<IProject>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    code: { type: String, required: true, trim: true, uppercase: true, maxlength: 16 },
    description: { type: String, default: '', maxlength: 3000 },
    status: { type: String, enum: PROJECT_STATUSES, default: 'ACTIVE' },
    priority: { type: String, enum: PRIORITIES, default: 'MEDIUM' },
    progress: { type: Number, min: 0, max: 100, default: 0 },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer', default: null },
    teamId: { type: Schema.Types.ObjectId, ref: 'Team', default: null },
    members: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    startDate: { type: Date, default: null },
    dueDate: { type: Date, default: null },
    budget: { type: Number, default: 0, min: 0 },
    milestones: [milestoneSubSchema],
    tags: [{ type: String, trim: true }],
    isArchived: { type: Boolean, default: false },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

projectSchema.index({ organizationId: 1, isArchived: 1, status: 1 });
projectSchema.index({ organizationId: 1, ownerId: 1 });
projectSchema.index({ organizationId: 1, members: 1 });
projectSchema.index({ organizationId: 1, customerId: 1 });

export const Project = mongoose.model<IProject>('Project', projectSchema);
