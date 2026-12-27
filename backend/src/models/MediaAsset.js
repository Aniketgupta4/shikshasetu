import mongoose from 'mongoose';

const mediaAssetSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    category: {
      type: String,
      enum: ['logo', 'favicon', 'hero', 'principal', 'faculty', 'facility', 'gallery', 'achievement', 'notice', 'general'],
      default: 'general',
    },
    storageDriver: { type: String, default: 'local_cms' }, // local_cms | cloudinary
    storageKey: { type: String, required: true },
    publicUrl: { type: String, default: '' }, // populated if Cloudinary configured or `/api/cms/media/:id`
    altText: { type: String, default: '' },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export default mongoose.model('MediaAsset', mediaAssetSchema);
