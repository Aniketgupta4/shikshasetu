import mongoose from 'mongoose';

const parentProfileSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    alternatePhone: { type: String, default: '' },
    occupation: { type: String, default: '' },
    address: { type: String, default: '' },
    city: { type: String, default: '' },
    state: { type: String, default: '' },
    pincode: { type: String, default: '' },
    relationship: { type: String, enum: ['Father', 'Mother', 'Guardian'], default: 'Father' },
    studentIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Student' }],
    consentAcceptedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export default mongoose.model('ParentProfile', parentProfileSchema);
