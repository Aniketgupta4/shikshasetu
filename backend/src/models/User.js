import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, trim: true, default: '' },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ['super_admin', 'teacher', 'parent', 'student', 'librarian', 'accountant'],
      required: true,
      index: true,
    },
    isActive: { type: Boolean, default: true },
    monthlySalary: { type: Number, default: 0, min: 0 },
    designation: { type: String, default: '', trim: true },
    lastLoginAt: { type: Date },
    preferredLanguage: { type: String, enum: ['en', 'hi'], default: 'en' },
    refreshTokenHashes: {
      type: [{ hash: String, expiresAt: Date }],
      default: [],
      select: false,
    },
    mustChangePassword: { type: Boolean, default: false },
    tempPasswordExpiresAt: { type: Date, default: null },
    passwordResetTokenHash: { type: String, default: null, select: false },
    passwordResetExpiresAt: { type: Date, default: null, select: false },
  },
  { timestamps: true }
);

userSchema.index({ schoolId: 1, email: 1 }, { unique: true });

userSchema.methods.comparePassword = async function (plain) {
  return bcrypt.compare(plain, this.passwordHash);
};

userSchema.statics.hashPassword = async function (plain) {
  return bcrypt.hash(plain, 10);
};

export default mongoose.model('User', userSchema);
