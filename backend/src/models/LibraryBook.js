import mongoose from 'mongoose';

const libraryBookSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    title: { type: String, required: true, trim: true },
    author: { type: String, default: '', trim: true },
    isbn: { type: String, default: '', trim: true },
    accessionNumber: { type: String, default: '', trim: true },
    category: {
      type: String,
      enum: ['Textbook', 'Reference', 'Science', 'Mathematics', 'Literature', 'History', 'Competitive Exam', 'Magazine', 'General'],
      default: 'General',
      index: true,
    },
    publisher: { type: String, default: '', trim: true },
    classLevel: { type: String, default: 'All Classes', trim: true },
    shelfLocation: { type: String, default: '', trim: true },
    totalCopies: { type: Number, required: true, min: 1, default: 1 },
    availableCopies: { type: Number, required: true, min: 0, default: 1 },
    price: { type: Number, default: 0, min: 0 },
    remarks: { type: String, default: '' },
    addedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

libraryBookSchema.index({ schoolId: 1, title: 1, author: 1 });

export default mongoose.model('LibraryBook', libraryBookSchema);
