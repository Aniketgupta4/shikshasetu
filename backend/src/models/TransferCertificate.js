import mongoose from 'mongoose';

const transferCertificateSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    tcNumber: { type: String, required: true, trim: true }, // SS-TC-2026-0001
    reasonForLeaving: { type: String, required: true, trim: true },
    conduct: { type: String, default: 'Good' },
    lastClassStudied: { type: String, required: true },
    promotionStatus: { type: String, default: 'Qualified for promotion' },
    duesCleared: { type: Boolean, default: true },
    remarks: { type: String, default: '' },
    status: {
      type: String,
      enum: ['Requested', 'Approved', 'Issued', 'Rejected'],
      default: 'Requested',
      index: true,
    },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    issueDate: { type: Date },
  },
  { timestamps: true }
);

transferCertificateSchema.index({ schoolId: 1, tcNumber: 1 }, { unique: true });

export default mongoose.model('TransferCertificate', transferCertificateSchema);
