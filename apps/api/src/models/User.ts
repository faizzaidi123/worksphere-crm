import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IUser extends Document {
  _id: Types.ObjectId;
  firstName: string;
  lastName: string;
  email: string;
  passwordHash: string;
  avatarUrl: string;
  phone: string;
  isEmailVerified: boolean;
  emailVerifiedAt?: Date | null;
  emailVerificationTokenHash?: string | null;
  emailVerificationOtpHash?: string | null;
  emailVerificationExpiresAt?: Date | null;
  passwordResetTokenHash?: string | null;
  passwordResetExpiresAt?: Date | null;
  passwordChangedAt?: Date | null;
  mfaEnabled: boolean;
  mfaSecret?: string | null;
  mfaTempSecret?: string | null;
  mfaRecoveryCodeHashes: string[];
  isSuperAdmin: boolean;
  lastLoginAt?: Date | null;
  lastLoginIp?: string;
  failedLoginAttempts: number;
  lockedUntil?: Date | null;
  notificationPreferences: {
    emailNotifications: boolean;
    inAppNotifications: boolean;
    taskAssignments: boolean;
    dealUpdates: boolean;
    projectUpdates: boolean;
    dailyDigest: boolean;
  };
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    firstName: { type: String, required: true, trim: true, maxlength: 60 },
    lastName: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    avatarUrl: { type: String, default: '' },
    phone: { type: String, default: '', trim: true },
    isEmailVerified: { type: Boolean, default: true },
    emailVerifiedAt: { type: Date, default: Date.now },
    emailVerificationTokenHash: { type: String, default: null, select: false },
    emailVerificationOtpHash: { type: String, default: null, select: false },
    emailVerificationExpiresAt: { type: Date, default: null, select: false },
    passwordResetTokenHash: { type: String, default: null, select: false },
    passwordResetExpiresAt: { type: Date, default: null, select: false },
    passwordChangedAt: { type: Date, default: Date.now },
    mfaEnabled: { type: Boolean, default: false },
    mfaSecret: { type: String, default: null, select: false },
    mfaTempSecret: { type: String, default: null, select: false },
    mfaRecoveryCodeHashes: { type: [String], default: [], select: false },
    isSuperAdmin: { type: Boolean, default: false },
    lastLoginAt: { type: Date, default: null },
    lastLoginIp: { type: String, default: '' },
    failedLoginAttempts: { type: Number, default: 0 },
    lockedUntil: { type: Date, default: null },
    notificationPreferences: {
      emailNotifications: { type: Boolean, default: true },
      inAppNotifications: { type: Boolean, default: true },
      taskAssignments: { type: Boolean, default: true },
      dealUpdates: { type: Boolean, default: true },
      projectUpdates: { type: Boolean, default: true },
      dailyDigest: { type: Boolean, default: false },
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.passwordHash;
        delete ret.emailVerificationTokenHash;
        delete ret.emailVerificationOtpHash;
        delete ret.passwordResetTokenHash;
        delete ret.mfaSecret;
        delete ret.mfaTempSecret;
        delete ret.mfaRecoveryCodeHashes;
        return ret;
      },
    },
  }
);

userSchema.virtual('fullName').get(function (this: IUser) {
  return `${this.firstName} ${this.lastName}`.trim();
});

export const User = mongoose.model<IUser>('User', userSchema);
