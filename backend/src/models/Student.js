import mongoose from 'mongoose';

const academicHistorySchema = new mongoose.Schema(
  {
    sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicSession', required: true },
    classId: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true },
    sectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Section', required: true },
    stream: { type: String, default: 'General' },
    rollNumber: { type: String, default: '' },
    status: { type: String, enum: ['enrolled', 'promoted', 'retained', 'transferred', 'graduated'], default: 'enrolled' },
    promotedAt: { type: Date },
    remarks: { type: String, default: '' },
  },
  { _id: true, timestamps: true }
);

const studentSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    parentUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    studentId: { type: String, required: true, trim: true }, // e.g., SS-STU-2026-0001
    admissionNumber: { type: String, required: true, trim: true },
    admissionApplicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'AdmissionApplication', default: null },
    fullName: { type: String, required: true, trim: true },
    dateOfBirth: { type: Date, required: true },
    gender: { type: String, enum: ['Male', 'Female', 'Other'], required: true },
    photoDocumentId: { type: mongoose.Schema.Types.ObjectId, ref: 'StudentDocument', default: null },
    fatherName: { type: String, required: true, trim: true },
    motherName: { type: String, required: true, trim: true },
    guardianName: { type: String, default: '', trim: true },
    guardianPhone: { type: String, required: true, trim: true },
    guardianEmail: { type: String, default: '', lowercase: true, trim: true },
    address: { type: String, required: true },
    bloodGroup: { type: String, default: '' },
    category: { type: String, enum: ['General', 'OBC', 'SC', 'ST', 'EWS', 'Other'], default: 'General' },
    classId: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true, index: true },
    sectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Section', required: true, index: true },
    sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicSession', required: true, index: true },
    stream: { type: String, default: 'General' },
    rollNumber: { type: String, default: '' },
    admissionDate: { type: Date, default: Date.now },
    previousSchool: { type: String, default: '' },
    previousClass: { type: String, default: '' },
    status: {
      type: String,
      enum: ['active', 'transferred', 'archived', 'graduated'],
      default: 'active',
      index: true,
    },
    leavingDate: { type: Date },
    leavingReason: { type: String, default: '' },
    academicHistory: { type: [academicHistorySchema], default: [] },
    timeline: {
      type: [
        {
          date: { type: Date, default: Date.now },
          action: { type: String, required: true },
          note: { type: String, default: '' },
          actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        },
      ],
      default: [],
    },
    verified: { type: Boolean, default: false },
    verificationToken: { type: String, default: null, index: true, sparse: true },
  },
  { timestamps: true }
);

studentSchema.index({ schoolId: 1, studentId: 1 }, { unique: true });
studentSchema.index({ schoolId: 1, admissionNumber: 1 }, { unique: true });
studentSchema.index({ schoolId: 1, classId: 1, sectionId: 1, sessionId: 1, status: 1 });
studentSchema.index({ fullName: 'text', studentId: 'text', admissionNumber: 'text', fatherName: 'text' });

export default mongoose.model('Student', studentSchema);
