import mongoose from 'mongoose';

const cashbookEntrySchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    voucherId: { type: String, required: true, trim: true },
    type: { type: String, enum: ['Income', 'Expense'], required: true, index: true },
    category: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 1 },
    date: { type: String, required: true, index: true }, // YYYY-MM-DD
    paymentMode: {
      type: String,
      enum: ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Online'],
      default: 'Cash',
    },
    referenceNo: { type: String, default: '' },
    remarks: { type: String, default: '' },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    recordedByName: { type: String, default: '' },
  },
  { timestamps: true }
);

cashbookEntrySchema.index({ schoolId: 1, date: -1 });
cashbookEntrySchema.index({ voucherId: 1 }, { unique: true });

export default mongoose.model('CashbookEntry', cashbookEntrySchema);
