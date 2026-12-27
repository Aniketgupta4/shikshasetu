import mongoose from 'mongoose';

const studentDocumentSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    admissionApplicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'AdmissionApplication', default: null, index: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', default: null, index: true },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    documentType: {
      type: String,
      enum: [
        'student_photo',
        'previous_marksheet',
        'transfer_certificate',
        'dob_proof',
        'address_proof',
        'other',
      ],
      required: true,
    },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    storageDriver: { type: String, default: 'local_private' },
    storageKey: { type: String, required: true }, // private key, never a public URL
    verificationStatus: {
      type: String,
      enum: ['Pending', 'Verified', 'Rejected'],
      default: 'Pending',
    },
    verificationRemarks: { type: String, default: '' },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    verifiedAt: { type: Date },
  },
  { timestamps: true }
);

export default mongoose.model('StudentDocument', studentDocumentSchema);
