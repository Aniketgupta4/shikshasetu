import mongoose from 'mongoose';

const feeRecordSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicSession', required: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    title: { type: String, required: true, trim: true }, // e.g., "Laboratory / Development Fund"
    category: { type: String, default: 'Tuition' },
    amount: { type: Number, required: true, min: 0 },
    paidAmount: { type: Number, default: 0, min: 0 },
    dueDate: { type: Date },
    status: { type: String, enum: ['Pending', 'Partial', 'Paid', 'Waived'], default: 'Pending' },
    receiptNumber: { type: String, default: '' },
    paidAt: { type: Date },
    paymentMethod: { type: String, default: '' },
    remarks: { type: String, default: '' },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export default mongoose.model('FeeRecord', feeRecordSchema);
