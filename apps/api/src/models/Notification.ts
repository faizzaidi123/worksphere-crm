import mongoose, { Schema, Document, Types } from 'mongoose';
import { NOTIFICATION_TYPES, NotificationType } from '@worksphere/shared';

export interface INotification extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  recipientId: Types.ObjectId;
  actorId?: Types.ObjectId | null;
  type: NotificationType;
  title: string;
  message: string;
  link: string;
  entityType?: string;
  entityId?: Types.ObjectId | null;
  isRead: boolean;
  readAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    recipientId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    actorId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    message: { type: String, required: true, trim: true, maxlength: 500 },
    link: { type: String, default: '/dashboard' },
    entityType: { type: String, default: '' },
    entityId: { type: Schema.Types.ObjectId, default: null },
    isRead: { type: Boolean, default: false },
    readAt: { type: Date, default: null },
  },
  { timestamps: true }
);

notificationSchema.index({ organizationId: 1, recipientId: 1, isRead: 1, createdAt: -1 });

export const Notification = mongoose.model<INotification>('Notification', notificationSchema);
