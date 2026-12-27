import mongoose from 'mongoose';

const noticeSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    title: { type: String, required: true, trim: true },
    titleHi: { type: String, trim: true, default: '' },
    content: { type: String, required: true },
    contentHi: { type: String, default: '' },
    category: {
      type: String,
      enum: [
        'General Announcement',
        'Admission Notice',
        'Examination Notice',
        'Holiday Notice',
        'Result Announcement',
        'Events',
        'Important Instructions',
      ],
      default: 'General Announcement',
    },
    targetAudience: {
      type: [String],
      enum: ['public', 'all', 'students', 'parents', 'teachers'],
      default: ['all', 'public'],
    },
    targetClassIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Class' }], // empty = all classes
    isPinned: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['draft', 'published', 'archived'],
      default: 'published',
      index: true,
    },
    publishDate: { type: Date, default: Date.now },
    expiryDate: { type: Date, default: null },
    attachmentDocumentId: { type: mongoose.Schema.Types.ObjectId, ref: 'StudentDocument', default: null },
    attachmentName: { type: String, default: '' },
    attachmentKey: { type: String, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    createdByRole: { type: String, default: 'super_admin' },
  },
  { timestamps: true }
);

noticeSchema.index({ schoolId: 1, status: 1, isPinned: -1, publishDate: -1 });

export default mongoose.model('Notice', noticeSchema);
