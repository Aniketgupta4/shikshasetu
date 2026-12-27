import mongoose from 'mongoose';

const distributionItemSchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    studentName: { type: String, required: true },
    quantity: { type: Number, default: 1, min: 1 },
    distributedDate: { type: Date, default: Date.now },
    remarks: { type: String, default: '' },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { _id: true }
);

const textbookRecordSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    sessionName: { type: String, required: true, trim: true },
    className: { type: String, required: true, trim: true },
    subject: { type: String, required: true, trim: true },
    bookTitle: { type: String, required: true, trim: true },
    quantityReceived: { type: Number, default: 0, min: 0 },
    quantityDistributed: { type: Number, default: 0, min: 0 },
    distributions: { type: [distributionItemSchema], default: [] },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export default mongoose.model('TextbookRecord', textbookRecordSchema);
