import mongoose from 'mongoose';

const libraryIssueSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    bookId: { type: mongoose.Schema.Types.ObjectId, ref: 'LibraryBook', required: true, index: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    issueDate: { type: Date, default: Date.now },
    dueDate: { type: Date, required: true, index: true },
    returnedAt: { type: Date, default: null },
    status: {
      type: String,
      enum: ['Issued', 'Returned', 'Lost'],
      default: 'Issued',
      index: true,
    },
    fineAmount: { type: Number, default: 0, min: 0 },
    finePaid: { type: Boolean, default: false },
    finePaymentId: { type: String, default: '', trim: true },
    finePaidAt: { type: Date, default: null },
    conditionOnReturn: { type: String, default: 'Good' },
    remarks: { type: String, default: '' },
    issuedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    issuedByName: { type: String, default: '' },
    returnedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

libraryIssueSchema.index({ schoolId: 1, status: 1, dueDate: 1 });
libraryIssueSchema.index({ finePaymentId: 1 }, { sparse: true });

export default mongoose.model('LibraryIssue', libraryIssueSchema);
