import mongoose from 'mongoose';

const answerSchema = new mongoose.Schema(
  {
    questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
    answer: { type: String, default: '' },
    markedForReview: { type: Boolean, default: false },
    marksAwarded: { type: Number, default: null },
    isCorrect: { type: Boolean, default: null },
    evaluatorRemark: { type: String, default: '' },
  },
  { _id: false }
);

const onlineTestAttemptSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    testId: { type: mongoose.Schema.Types.ObjectId, ref: 'OnlineTest', required: true, index: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    studentUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    startedAt: { type: Date, required: true, default: Date.now },
    expiresAt: { type: Date, required: true },
    submittedAt: { type: Date, default: null },
    answers: { type: [answerSchema], default: [] },
    objectiveScore: { type: Number, default: 0 },
    descriptiveScore: { type: Number, default: 0 },
    totalScore: { type: Number, default: 0 },
    totalMarks: { type: Number, required: true },
    percentage: { type: Number, default: 0 },
    grade: { type: String, default: '-' },
    passed: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['in_progress', 'submitted', 'auto_submitted', 'evaluated', 'published'],
      default: 'in_progress',
      index: true,
    },
    needsManualEvaluation: { type: Boolean, default: false },
    evaluatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    evaluatedAt: { type: Date, default: null },
    evaluationRemarks: { type: String, default: '' },
  },
  { timestamps: true }
);

onlineTestAttemptSchema.index({ testId: 1, studentId: 1 });

export default mongoose.model('OnlineTestAttempt', onlineTestAttemptSchema);
