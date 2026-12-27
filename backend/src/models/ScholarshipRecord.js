import mongoose from 'mongoose';

const scholarshipRecordSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    sessionName: { type: String, required: true, trim: true },
    schemeName: { type: String, required: true, trim: true },
    schemeNameHi: { type: String, default: '' },
    eligibilityCriteria: { type: String, default: '' },
    amount: { type: Number, default: 0, min: 0 },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', default: null, index: true },
    classId: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', default: null },
    applicationStatus: {
      type: String,
      enum: ['Scheme Only', 'Identified', 'Applied', 'Document Verified', 'Approved', 'Disbursed', 'Rejected'],
      default: 'Identified',
      index: true,
    },
    documentVerified: { type: Boolean, default: false },
    disbursedDate: { type: Date, default: null },
    remarks: { type: String, default: '' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export default mongoose.model('ScholarshipRecord', scholarshipRecordSchema);
