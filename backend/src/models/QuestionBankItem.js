import mongoose from 'mongoose';

const questionBankItemSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    classId: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', default: null, index: true },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', default: null, index: true },
    chapter: { type: String, default: 'General', trim: true, index: true },
    topic: { type: String, default: '', trim: true },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium', index: true },
    type: {
      type: String,
      enum: ['mcq', 'true_false', 'short_answer', 'descriptive'],
      default: 'mcq',
      index: true,
    },
    text: { type: String, required: true, trim: true },
    textHi: { type: String, default: '', trim: true },
    options: { type: [String], default: [] },
    correctAnswer: { type: String, default: '' },
    marks: { type: Number, default: 1, min: 0.5 },
    explanation: { type: String, default: '' },
  },
  { timestamps: true }
);

questionBankItemSchema.index({ schoolId: 1, createdBy: 1, subjectId: 1, chapter: 1 });

export default mongoose.model('QuestionBankItem', questionBankItemSchema);
