import mongoose from 'mongoose';

const admissionHistorySchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    remarks: { type: String, default: '' },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    changedByName: { type: String, default: 'System' },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const admissionApplicationSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    applicationId: { type: String, required: true, trim: true }, // SS-ADM-2026-0001
    parentUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicSession', required: true, index: true },
    requestedClassId: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true, index: true },
    stream: { type: String, default: 'General' }, // Science, Commerce, Arts, General
    // Student info
    studentName: { type: String, required: true, trim: true },
    dateOfBirth: { type: Date, required: true },
    gender: { type: String, enum: ['Male', 'Female', 'Other'], required: true },
    category: { type: String, enum: ['General', 'OBC', 'SC', 'ST', 'EWS', 'Other'], default: 'General' },
    // Parent / guardian info
    fatherName: { type: String, required: true, trim: true },
    motherName: { type: String, required: true, trim: true },
    guardianName: { type: String, default: '', trim: true },
    mobileNumber: { type: String, required: true, trim: true },
    email: { type: String, default: '', lowercase: true, trim: true },
    address: { type: String, required: true },
    // Previous school
    previousSchool: { type: String, required: true, trim: true },
    previousClass: { type: String, required: true, trim: true },
    previousExamDetails: { type: String, default: '' },
    previousPercentage: { type: Number, min: 0, max: 100 },
    // Consent
    parentConsent: { type: Boolean, default: true },
    // Status workflow
    status: {
      type: String,
      enum: [
        'Draft',
        'Submitted',
        'Under Review',
        'Documents Pending',
        'Correction Requested',
        'Approved',
        'Rejected',
        'Enrolled',
      ],
      default: 'Submitted',
      index: true,
    },
    remarks: { type: String, default: '' },
    correctionMessage: { type: String, default: '' },
    submittedAt: { type: Date },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date },
    enrolledStudentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', default: null },
    assignedSectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Section', default: null },
    trackingToken: { type: String, default: null, index: true, sparse: true },
    history: { type: [admissionHistorySchema], default: [] },
  },
  { timestamps: true }
);

admissionApplicationSchema.index({ schoolId: 1, applicationId: 1 }, { unique: true });
admissionApplicationSchema.index({ schoolId: 1, sessionId: 1, status: 1 });
admissionApplicationSchema.index({
  schoolId: 1,
  sessionId: 1,
  studentName: 1,
  dateOfBirth: 1,
  mobileNumber: 1,
});

export default mongoose.model('AdmissionApplication', admissionApplicationSchema);
