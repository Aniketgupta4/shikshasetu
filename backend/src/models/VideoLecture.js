import mongoose from 'mongoose';

const videoLectureSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    uploadedByName: { type: String, default: '' },
    title: { type: String, required: true, trim: true },
    titleHi: { type: String, default: '', trim: true },
    description: { type: String, default: '', trim: true },
    youtubeUrl: { type: String, required: true, trim: true },
    youtubeId: { type: String, required: true, trim: true },
    classId: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', default: null, index: true },
    stream: {
      type: String,
      enum: ['General', 'Science', 'Commerce', 'Arts'],
      default: 'General',
    },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', default: null, index: true },
    chapter: { type: String, default: 'General', trim: true },
    category: {
      type: String,
      enum: ['Lecture', 'One-Shot Revision', 'Exam Tips', 'Practical', 'Motivation', 'Other'],
      default: 'Lecture',
      index: true,
    },
    medium: {
      type: String,
      enum: ['Hindi', 'English', 'Bilingual'],
      default: 'Bilingual',
    },
    durationLabel: { type: String, default: '', trim: true },
    isPublished: { type: Boolean, default: true, index: true },
    isFeaturedOnHomepage: { type: Boolean, default: true, index: true },
    isRecommended: { type: Boolean, default: false },
    viewCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

videoLectureSchema.index({ schoolId: 1, isPublished: 1, classId: 1, subjectId: 1 });

export default mongoose.model('VideoLecture', videoLectureSchema);
