import mongoose from 'mongoose';

const schoolAchievementSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    title: { type: String, required: true, trim: true },
    titleHi: { type: String, default: '' },
    description: { type: String, required: true },
    descriptionHi: { type: String, default: '' },
    category: { type: String, default: 'Academic Excellence' },
    badgeText: { type: String, default: 'ACHIEVEMENT • 2026' },
    date: { type: Date, default: Date.now },
    imageMediaId: { type: mongoose.Schema.Types.ObjectId, ref: 'MediaAsset', default: null },
    imageUrl: { type: String, default: '' },
    isFeatured: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model('SchoolAchievement', schoolAchievementSchema);
