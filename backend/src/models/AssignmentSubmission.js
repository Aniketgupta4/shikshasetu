import mongoose from 'mongoose';

const assignmentSubmissionSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    materialId: { type: mongoose.Schema.Types.ObjectId, ref: 'StudyMaterial', required: true, index: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    note: { type: String, default: '' },
    fileName: { type: String, default: '' },
    mimeType: { type: String, default: '' },
    storageDriver: { type: String, enum: ['cloudinary', 'local_cms', 'none'], default: 'none' },
    storageKey: { type: String, default: '' },
    fileUrl: { type: String, default: '' },
    submittedAt: { type: Date, default: Date.now },
    status: { type: String, enum: ['submitted', 'graded', 'resubmit'], default: 'submitted' },
    marksObtained: { type: Number, default: null },
    feedback: { type: String, default: '' },
    gradedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    gradedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

assignmentSubmissionSchema.index({ materialId: 1, studentId: 1 }, { unique: true });

export default mongoose.model('AssignmentSubmission', assignmentSubmissionSchema);
