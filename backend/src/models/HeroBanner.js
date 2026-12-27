import mongoose from 'mongoose';

const heroBannerSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    eyebrow: { type: String, default: 'EDUCATION • DISCIPLINE • EXCELLENCE • VALUES' },
    eyebrowHi: { type: String, default: '' },
    titleLine1: { type: String, required: true },
    titleLine1Hi: { type: String, default: '' },
    titleHighlight: { type: String, default: '' }, // rendered in vibrant orange
    titleHighlightHi: { type: String, default: '' },
    titleLine2: { type: String, default: '' },
    titleLine2Hi: { type: String, default: '' },
    subtitle: { type: String, default: '' },
    subtitleHi: { type: String, default: '' },
    imageMediaId: { type: mongoose.Schema.Types.ObjectId, ref: 'MediaAsset', default: null },
    imageUrl: { type: String, default: '' },
    primaryCtaText: { type: String, default: 'Apply for Admission' },
    primaryCtaTextHi: { type: String, default: '' },
    primaryCtaLink: { type: String, default: '/online-admission' },
    secondaryCtaText: { type: String, default: 'Explore School' },
    secondaryCtaTextHi: { type: String, default: '' },
    secondaryCtaLink: { type: String, default: '/about' },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model('HeroBanner', heroBannerSchema);
