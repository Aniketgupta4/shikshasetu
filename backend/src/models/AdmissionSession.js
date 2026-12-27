import mongoose from 'mongoose';

const eligibleClassSchema = new mongoose.Schema(
  {
    classId: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', default: null },
    className: { type: String, required: true, trim: true },
    numericLevel: { type: Number, required: true },
    enabled: { type: Boolean, default: true },
    seats: { type: Number, default: 0, min: 0 }, // 0 means seat limit not publicly enforced
    streams: { type: [String], default: [] },
  },
  { _id: false }
);

const requiredDocSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true },
    labelHi: { type: String, default: '' },
    required: { type: Boolean, default: true },
  },
  { _id: false }
);

const admissionSessionSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    sessionName: { type: String, required: true, trim: true }, // e.g., "2027-28"
    academicSessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicSession', default: null },
    openingDate: { type: Date, required: true },
    closingDate: { type: Date, required: true },
    closingSoonDays: { type: Number, default: 14, min: 1, max: 60 },
    timezone: { type: String, default: 'Asia/Kolkata' },
    manualOverride: {
      type: String,
      enum: ['auto', 'open', 'closed', 'under_review', 'completed'],
      default: 'auto',
    },
    extensionUntil: { type: Date, default: null },
    extensionReason: { type: String, default: '' },
    eligibleClasses: { type: [eligibleClassSchema], default: [] },
    requiredDocuments: {
      type: [requiredDocSchema],
      default: [
        { label: 'Previous School Marksheet', labelHi: 'पिछले विद्यालय की अंकतालिका', required: true },
        { label: 'Transfer Certificate (TC)', labelHi: 'स्थानांतरण प्रमाणपत्र (TC)', required: true },
        { label: 'Student Passport Photograph', labelHi: 'विद्यार्थी का पासपोर्ट फ़ोटो', required: true },
        { label: 'Date of Birth Proof', labelHi: 'जन्म तिथि प्रमाण', required: true },
        { label: 'Address Proof', labelHi: 'पते का प्रमाण', required: false },
      ],
    },
    eligibilityCriteria: { type: String, default: '' },
    eligibilityCriteriaHi: { type: String, default: '' },
    guidelines: { type: String, default: '' },
    guidelinesHi: { type: String, default: '' },
    announcementTitle: { type: String, default: '' },
    announcementTitleHi: { type: String, default: '' },
    announcementBody: { type: String, default: '' },
    announcementBodyHi: { type: String, default: '' },
    instructions: { type: String, default: '' },
    instructionsHi: { type: String, default: '' },
    contactInfo: { type: String, default: '' },
    contactInfoHi: { type: String, default: '' },
    isFeatured: { type: Boolean, default: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

admissionSessionSchema.index({ schoolId: 1, sessionName: 1 }, { unique: true });

export default mongoose.model('AdmissionSession', admissionSessionSchema);
