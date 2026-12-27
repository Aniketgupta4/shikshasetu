import mongoose from 'mongoose';

const navigationItemSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    label: { type: String, required: true, trim: true },
    labelHi: { type: String, default: '' },
    path: { type: String, required: true, trim: true },
    location: { type: String, enum: ['header', 'topbar'], default: 'header' },
    order: { type: Number, default: 0 },
    isEnabled: { type: Boolean, default: true },
    openInNewTab: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default mongoose.model('NavigationItem', navigationItemSchema);
