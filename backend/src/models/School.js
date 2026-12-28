import mongoose from 'mongoose';

const gradeRuleSchema = new mongoose.Schema(
  {
    grade: { type: String, required: true },
    minPercent: { type: Number, required: true, min: 0, max: 100 },
    maxPercent: { type: Number, required: true, min: 0, max: 100 },
    remark: { type: String, default: '' },
  },
  { _id: false }
);

const schoolSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    nameHi: { type: String, trim: true, default: '' },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    tagline: { type: String, default: 'Empowering Young Minds Through Digital Governance' },
    taglineHi: { type: String, default: 'डिजिटल शासन के माध्यम से युवा मस्तिष्क का सशक्तिकरण' },
    board: { type: String, default: 'State Board of Secondary Education' },
    affiliationNote: {
      type: String,
      default: '',
    },
    address: { type: String, default: '' },
    city: { type: String, default: '' },
    district: { type: String, default: '' },
    state: { type: String, default: '' },
    pincode: { type: String, default: '' },
    phone: { type: String, default: '' },
    email: { type: String, default: '' },
    website: { type: String, default: '' },
    establishedYear: { type: Number, default: 1984 },
    headmasterName: { type: String, default: 'Dr. Arvind Kumar Sharma' },
    headmasterNameHi: { type: String, default: 'डॉ. अरविंद कुमार शर्मा' },
    headmasterQualification: { type: String, default: 'M.Sc., M.Ed., Ph.D. (Education)' },
    headmasterMessage: { type: String, default: '' },
    headmasterMessageHi: { type: String, default: '' },
    aboutText: { type: String, default: '' },
    aboutTextHi: { type: String, default: '' },
    vision: { type: String, default: '' },
    mission: { type: String, default: '' },
    officeHours: { type: String, default: 'Monday – Saturday, 8:00 AM – 2:30 PM' },
    facilities: [
      {
        title: String,
        titleHi: String,
        description: String,
        descriptionHi: String,
        icon: String,
      },
    ],
    settings: {
      feeModuleEnabled: { type: Boolean, default: false },
      studentPortalEnabled: { type: Boolean, default: true },
      admissionsOpen: { type: Boolean, default: true },
      lowAttendanceThreshold: { type: Number, default: 75, min: 0, max: 100 },
      passingPercentage: { type: Number, default: 33, min: 0, max: 100 },
      libraryPolicy: {
        defaultBorrowDays: { type: Number, default: 14, min: 1, max: 180 },
        penaltyPerDay: { type: Number, default: 5, min: 0 },
        graceDays: { type: Number, default: 0, min: 0, max: 30 },
        maxBooksPerStudent: { type: Number, default: 3, min: 1, max: 20 },
        maxPenaltyCap: { type: Number, default: 500, min: 0 },
      },
      requiredDocuments: {
        type: [
          {
            key: { type: String, required: true },
            label: { type: String, required: true },
            labelHi: { type: String, default: '' },
            required: { type: Boolean, default: true },
          },
        ],
        default: [
          { key: 'student_photo', label: 'Student Photograph', labelHi: 'छात्र की फोटो', required: true },
          { key: 'previous_marksheet', label: 'Previous School Marksheet', labelHi: 'पिछले विद्यालय की अंकतालिका', required: true },
          { key: 'transfer_certificate', label: 'Transfer Certificate (TC)', labelHi: 'स्थानांतरण प्रमाणपत्र (TC)', required: true },
          { key: 'dob_proof', label: 'Date of Birth Proof', labelHi: 'जन्म तिथि प्रमाणपत्र', required: true },
          { key: 'address_proof', label: 'Address Proof', labelHi: 'निवास प्रमाणपत्र', required: true },
          { key: 'other', label: 'Other Supporting Document', labelHi: 'अन्य सहायक दस्तावेज', required: false },
        ],
      },
      gradingRules: {
        type: [gradeRuleSchema],
        default: [
          { grade: 'A+', minPercent: 91, maxPercent: 100, remark: 'Outstanding' },
          { grade: 'A', minPercent: 81, maxPercent: 90.99, remark: 'Excellent' },
          { grade: 'B+', minPercent: 71, maxPercent: 80.99, remark: 'Very Good' },
          { grade: 'B', minPercent: 61, maxPercent: 70.99, remark: 'Good' },
          { grade: 'C', minPercent: 51, maxPercent: 60.99, remark: 'Satisfactory' },
          { grade: 'D', minPercent: 33, maxPercent: 50.99, remark: 'Pass' },
          { grade: 'F', minPercent: 0, maxPercent: 32.99, remark: 'Needs Improvement' },
        ],
      },
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model('School', schoolSchema);
