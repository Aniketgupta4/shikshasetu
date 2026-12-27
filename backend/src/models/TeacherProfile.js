import mongoose from 'mongoose';

const assignmentSchema = new mongoose.Schema(
  {
    classId: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true },
    sectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Section', required: true },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
    sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicSession', required: true },
    isClassTeacher: { type: Boolean, default: false },
  },
  { _id: true }
);

const teacherProfileSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    employeeId: { type: String, required: true, trim: true },
    designation: { type: String, default: 'Assistant Teacher' },
    designationHi: { type: String, default: 'सहायक शिक्षक' },
    department: { type: String, default: 'General' },
    qualification: { type: String, default: '' },
    experienceYears: { type: Number, default: 0, min: 0 },
    joiningDate: { type: Date, default: Date.now },
    gender: { type: String, enum: ['Male', 'Female', 'Other'], default: 'Male' },
    dateOfBirth: { type: Date },
    address: { type: String, default: '' },
    bio: { type: String, default: '' },
    specialization: { type: String, default: '' },
    assignments: { type: [assignmentSchema], default: [] },
    isPublicVisible: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

teacherProfileSchema.index({ schoolId: 1, employeeId: 1 }, { unique: true });

export default mongoose.model('TeacherProfile', teacherProfileSchema);
