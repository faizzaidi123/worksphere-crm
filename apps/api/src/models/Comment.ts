import mongoose, { Schema, Document, Types } from 'mongoose';

export type CommentEntityType = 'TASK' | 'PROJECT' | 'LEAD' | 'CUSTOMER' | 'DEAL';

export interface IComment extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  entityType: CommentEntityType;
  entityId: Types.ObjectId;
  authorId: Types.ObjectId;
  content: string;
  createdAt: Date;
  updatedAt: Date;
}

const commentSchema = new Schema<IComment>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    entityType: {
      type: String,
      enum: ['TASK', 'PROJECT', 'LEAD', 'CUSTOMER', 'DEAL'],
      required: true,
    },
    entityId: { type: Schema.Types.ObjectId, required: true },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    content: { type: String, required: true, trim: true, maxlength: 3000 },
  },
  { timestamps: true }
);

commentSchema.index({ organizationId: 1, entityType: 1, entityId: 1, createdAt: 1 });

export const Comment = mongoose.model<IComment>('Comment', commentSchema);
