import mongoose from 'mongoose';

const principalProfileSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, unique: true },
    fullName: { type: String, required: true, trim: true },
    fullNameHi: { type: String, default: '' },
    designation: { type: String, default: 'Principal / Headmaster' },
    designationHi: { type: String, default: '' },
    qualification: { type: String, default: '' },
    shortBio: { type: String, default: '' },
    shortBioHi: { type: String, default: '' },
    welcomeMessage: { type: String, default: '' },
    welcomeMessageHi: { type: String, default: '' },
    photoMediaId: { type: mongoose.Schema.Types.ObjectId, ref: 'MediaAsset', default: null },
    photoUrl: { type: String, default: '' },
    signatureMediaId: { type: mongoose.Schema.Types.ObjectId, ref: 'MediaAsset', default: null },
    signatureUrl: { type: String, default: '' },
    eyebrow: { type: String, default: 'SCHOOL LEADERSHIP' },
    eyebrowHi: { type: String, default: '' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export default mongoose.model('PrincipalProfile', principalProfileSchema);
