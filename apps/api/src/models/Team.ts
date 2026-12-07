import mongoose, { Schema, Document, Types } from 'mongoose';

export interface ITeam extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  name: string;
  description: string;
  department: string;
  color: string;
  leadId?: Types.ObjectId | null;
  members: Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

const teamSchema = new Schema<ITeam>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, default: '', trim: true, maxlength: 500 },
    department: { type: String, default: 'Engineering', trim: true },
    color: { type: String, default: '#4F46E5' },
    leadId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    members: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true }
);

teamSchema.index({ organizationId: 1, name: 1 }, { unique: true });

export const Team = mongoose.model<ITeam>('Team', teamSchema);
