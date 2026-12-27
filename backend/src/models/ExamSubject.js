import mongoose from 'mongoose';

const examSubjectSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    examId: { type: mongoose.Schema.Types.ObjectId, ref: 'Exam', required: true, index: true },
    classId: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true, index: true },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
    examDate: { type: Date },
    maxMarks: { type: Number, required: true, min: 1 },
    passingMarks: { type: Number, required: true, min: 0 },
    assignedTeacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'TeacherProfile', default: null },
  },
  { timestamps: true }
);

examSubjectSchema.index({ examId: 1, classId: 1, subjectId: 1 }, { unique: true });

export default mongoose.model('ExamSubject', examSubjectSchema);
