import mongoose from 'mongoose';

const alumniTopperSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    fullName: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['Alumni', 'Class 10 Topper', 'Class 12 Topper', 'School Award'],
      default: 'Class 10 Topper',
      index: true,
    },
    academicYear: { type: String, required: true, trim: true }, // e.g., "2025-26"
    className: { type: String, default: '' },
    percentage: { type: Number, default: null, min: 0, max: 100 },
    showPercentage: { type: Boolean, default: true },
    achievement: { type: String, required: true, trim: true },
    achievementHi: { type: String, default: '' },
    description: { type: String, default: '' },
    descriptionHi: { type: String, default: '' },
    photoMediaId: { type: mongoose.Schema.Types.ObjectId, ref: 'MediaAsset', default: null },
    photoUrl: { type: String, default: '' },
    // Privacy gate: must confirm consent before publishing publicly!
    consentConfirmed: { type: Boolean, default: false },
    isPublished: { type: Boolean, default: false, index: true },
    isArchived: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export default mongoose.model('AlumniTopper', alumniTopperSchema);
