import mongoose from 'mongoose';

const marksSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    examId: { type: mongoose.Schema.Types.ObjectId, ref: 'Exam', required: true, index: true },
    examSubjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'ExamSubject', required: true, index: true },
    classId: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true },
    sectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Section', required: true },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    marksObtained: { type: Number, required: true, min: 0 },
    isAbsent: { type: Boolean, default: false },
    remarks: { type: String, default: '' },
    status: {
      type: String,
      enum: ['Draft', 'Submitted', 'Verified', 'Approved', 'Published'],
      default: 'Draft',
      index: true,
    },
    enteredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    verifiedAt: { type: Date },
  },
  { timestamps: true }
);

marksSchema.index({ examSubjectId: 1, studentId: 1 }, { unique: true });
marksSchema.index({ examId: 1, studentId: 1 });

export default mongoose.model('Marks', marksSchema);
