import mongoose from 'mongoose';

const questionPaperSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    uploadedByName: { type: String, default: '' },
    title: { type: String, required: true, trim: true },
    titleHi: { type: String, default: '', trim: true },
    description: { type: String, default: '', trim: true },
    descriptionHi: { type: String, default: '', trim: true },
    classId: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true, index: true },
    stream: {
      type: String,
      enum: ['General', 'Science', 'Commerce', 'Arts'],
      default: 'General',
      index: true,
    },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', default: null, index: true },
    category: {
      type: String,
      enum: ['PYQ', 'Model Paper', 'Pre-Board', 'Half-Yearly', 'Blueprint', 'Marking Scheme', 'Other'],
      default: 'PYQ',
      index: true,
    },
    examYear: { type: Number, required: true, min: 2010, max: 2035, index: true },
    medium: {
      type: String,
      enum: ['Hindi', 'English', 'Bilingual'],
      default: 'Bilingual',
    },
    visibility: {
      type: String,
      enum: ['public', 'students_only'],
      default: 'public',
      index: true,
    },
    isPublished: { type: Boolean, default: true, index: true },
    isFeaturedOnHomepage: { type: Boolean, default: true, index: true },
    isRecommended: { type: Boolean, default: false, index: true },
    linkedOnlineTestId: { type: mongoose.Schema.Types.ObjectId, ref: 'OnlineTest', default: null },
    // Question Paper PDF
    paperStorageDriver: { type: String, default: 'local_private' },
    paperStorageKey: { type: String, required: true },
    paperOriginalName: { type: String, required: true },
    paperSizeBytes: { type: Number, default: 0 },
    // Optional Solution / Answer Key PDF
    solutionStorageDriver: { type: String, default: '' },
    solutionStorageKey: { type: String, default: '' },
    solutionOriginalName: { type: String, default: '' },
    solutionSizeBytes: { type: Number, default: 0 },
    viewCount: { type: Number, default: 0 },
    downloadCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

questionPaperSchema.index({ schoolId: 1, isPublished: 1, visibility: 1, classId: 1, examYear: -1 });

export default mongoose.model('QuestionPaper', questionPaperSchema);
