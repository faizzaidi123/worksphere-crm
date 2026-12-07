import mongoose, { Schema, Document, Types } from 'mongoose';

export type AttachmentEntityType = 'TASK' | 'PROJECT' | 'CUSTOMER' | 'DEAL';

export interface IAttachment extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  entityType: AttachmentEntityType;
  entityId: Types.ObjectId;
  uploadedBy: Types.ObjectId;
  originalName: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
  createdAt: Date;
  updatedAt: Date;
}

const attachmentSchema = new Schema<IAttachment>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    entityType: {
      type: String,
      enum: ['TASK', 'PROJECT', 'CUSTOMER', 'DEAL'],
      required: true,
    },
    entityId: { type: Schema.Types.ObjectId, required: true },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    originalName: { type: String, required: true, trim: true },
    fileName: { type: String, required: true, trim: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true, min: 0 },
    url: { type: String, required: true },
  },
  { timestamps: true }
);

attachmentSchema.index({ organizationId: 1, entityType: 1, entityId: 1, createdAt: -1 });

export const Attachment = mongoose.model<IAttachment>('Attachment', attachmentSchema);
