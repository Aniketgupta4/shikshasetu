import mongoose from 'mongoose';

const heroBannerSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    eyebrow: { type: String, default: 'EDUCATION • DISCIPLINE • EXCELLENCE • VALUES' },
    titleLine1: { type: String, required: true },
    titleHighlight: { type: String, default: '' }, // rendered in vibrant orange
    titleLine2: { type: String, default: '' },
    subtitle: { type: String, default: '' },
    imageMediaId: { type: mongoose.Schema.Types.ObjectId, ref: 'MediaAsset', default: null },
    imageUrl: { type: String, default: '' },
    primaryCtaText: { type: String, default: 'Apply for Admission' },
    primaryCtaLink: { type: String, default: '/online-admission' },
    secondaryCtaText: { type: String, default: 'Explore School' },
    secondaryCtaLink: { type: String, default: '/about' },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model('HeroBanner', heroBannerSchema);
