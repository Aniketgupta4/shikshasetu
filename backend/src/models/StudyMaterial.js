import mongoose from 'mongoose';

const studyMaterialSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    classId: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true, index: true },
    sectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Section', default: null }, // null = all sections of class
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
    materialType: {
      type: String,
      enum: ['notes', 'assignment', 'worksheet', 'model_paper'],
      default: 'notes',
      index: true,
    },
    medium: { type: String, enum: ['en', 'hi', 'both'], default: 'both' },
    title: { type: String, required: true, trim: true },
    titleHi: { type: String, default: '' },
    chapter: { type: String, default: '', trim: true },
    description: { type: String, default: '' },
    descriptionHi: { type: String, default: '' },
    publishDate: { type: Date, default: Date.now },
    deadline: { type: Date, default: null },
    maxMarks: { type: Number, default: 0, min: 0 },
    allowSubmissions: { type: Boolean, default: false },
    fileName: { type: String, default: '' },
    mimeType: { type: String, default: '' },
    sizeBytes: { type: Number, default: 0 },
    storageDriver: { type: String, enum: ['cloudinary', 'local_cms', 'none'], default: 'none' },
    storageKey: { type: String, default: '' },
    fileUrl: { type: String, default: '' },
    isPublished: { type: Boolean, default: true },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

export default mongoose.model('StudyMaterial', studyMaterialSchema);
