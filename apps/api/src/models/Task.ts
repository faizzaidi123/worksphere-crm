import mongoose, { Schema, Document, Types } from 'mongoose';
import { PRIORITIES, Priority, TASK_STATUSES, TaskStatus } from '@worksphere/shared';

export interface ISubtask {
  _id?: Types.ObjectId;
  title: string;
  completed: boolean;
}

export interface ITask extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  projectId: Types.ObjectId;
  taskKey: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: Priority;
  order: number;
  assignees: Types.ObjectId[];
  reporterId: Types.ObjectId;
  dueDate?: Date | null;
  completedAt?: Date | null;
  estimatedHours: number;
  labels: string[];
  subtasks: ISubtask[];
  dependencies: Types.ObjectId[];
  commentCount: number;
  attachmentCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const subtaskSubSchema = new Schema<ISubtask>(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    completed: { type: Boolean, default: false },
  },
  { _id: true }
);

const taskSchema = new Schema<ITask>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true },
    taskKey: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, default: '', maxlength: 4000 },
    status: { type: String, enum: TASK_STATUSES, default: 'TODO' },
    priority: { type: String, enum: PRIORITIES, default: 'MEDIUM' },
    order: { type: Number, default: 0 },
    assignees: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    reporterId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    dueDate: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    estimatedHours: { type: Number, default: 0, min: 0 },
    labels: [{ type: String, trim: true }],
    subtasks: [subtaskSubSchema],
    dependencies: [{ type: Schema.Types.ObjectId, ref: 'Task' }],
    commentCount: { type: Number, default: 0 },
    attachmentCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

taskSchema.index({ organizationId: 1, projectId: 1, status: 1, order: 1 });
taskSchema.index({ organizationId: 1, assignees: 1, status: 1 });
taskSchema.index({ organizationId: 1, dueDate: 1 });
taskSchema.index({ organizationId: 1, status: 1, priority: 1 });

export const Task = mongoose.model<ITask>('Task', taskSchema);
