import mongoose from 'mongoose';

const questionSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['mcq', 'true_false', 'short_answer', 'descriptive'],
      required: true,
    },
    text: { type: String, required: true },
    textHi: { type: String, default: '' },
    options: { type: [String], default: [] },
    correctAnswer: { type: String, default: '' }, // NEVER returned to students during attempts!
    marks: { type: Number, required: true, min: 0.5 },
    explanation: { type: String, default: '' },
  },
  { _id: true }
);

const onlineTestSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicSession', required: true },
    classId: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true, index: true },
    sectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Section', default: null }, // null = all sections of class
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', default: null }, // null for Super Admin Special Tests
    isSpecialTest: { type: Boolean, default: false },
    title: { type: String, required: true, trim: true },
    titleHi: { type: String, trim: true, default: '' },
    description: { type: String, default: '' },
    instructions: { type: String, default: 'Read all questions carefully. The test auto-submits when the timer ends.' },
    assignedTeacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'TeacherProfile', default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    startTime: { type: Date, required: true, index: true },
    endTime: { type: Date, required: true, index: true },
    durationMinutes: { type: Number, required: true, min: 1, max: 300 },
    totalMarks: { type: Number, required: true, min: 1 },
    passingMarks: { type: Number, required: true, min: 0 },
    negativeMarking: { type: Number, default: 0, min: 0 },
    publishMode: { type: String, enum: ['immediate', 'manual'], default: 'manual' },
    allowMultipleAttempts: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['draft', 'scheduled', 'published', 'archived', 'cancelled'],
      default: 'draft',
      index: true,
    },
    resultsPublished: { type: Boolean, default: false, index: true },
    resultsPublishedAt: { type: Date, default: null },
    resultsPublishedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    isFeaturedOnHomepage: { type: Boolean, default: true },
    questions: { type: [questionSchema], default: [] },
  },
  { timestamps: true }
);

export default mongoose.model('OnlineTest', onlineTestSchema);
