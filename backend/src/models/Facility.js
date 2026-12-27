import mongoose from 'mongoose';

const facilitySchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    title: { type: String, required: true, trim: true },
    titleHi: { type: String, default: '' },
    description: { type: String, required: true },
    descriptionHi: { type: String, default: '' },
    category: { type: String, default: 'Academic' },
    categoryHi: { type: String, default: '' },
    icon: { type: String, default: 'Building2' },
    imageMediaId: { type: mongoose.Schema.Types.ObjectId, ref: 'MediaAsset', default: null },
    imageUrl: { type: String, default: '' },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model('Facility', facilitySchema);
