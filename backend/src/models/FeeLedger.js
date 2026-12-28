import mongoose from 'mongoose';

const ledgerInstallmentSchema = new mongoose.Schema(
  {
    label: { type: String, required: true },
    dueDate: { type: Date, required: true },
    amount: { type: Number, required: true, min: 0 },
    paidAmount: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: ['Pending', 'Partial', 'Paid'], default: 'Pending' },
  },
  { _id: true }
);

const paymentTxnSchema = new mongoose.Schema(
  {
    paymentId: { type: String, required: true, trim: true },
    receiptNumber: { type: String, required: true, trim: true },
    installmentLabel: { type: String, default: 'General' },
    amount: { type: Number, required: true, min: 1 },
    paymentMode: {
      type: String,
      enum: ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Online'],
      default: 'Cash',
    },
    referenceNo: { type: String, default: '' },
    paidAt: { type: Date, default: Date.now },
    remarks: { type: String, default: '' },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    recordedByName: { type: String, default: '' },
  },
  { _id: true }
);

const feeLedgerSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicSession', required: true, index: true },
    classId: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true, index: true },
    sectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Section', default: null },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    feeStructureId: { type: mongoose.Schema.Types.ObjectId, ref: 'FeeStructure', default: null },
    feeHeads: {
      type: [{ name: String, amount: Number }],
      default: [],
    },
    totalFee: { type: Number, required: true, min: 0 },
    discountAmount: { type: Number, default: 0, min: 0 },
    netPayable: { type: Number, required: true, min: 0 },
    paidAmount: { type: Number, default: 0, min: 0 },
    balanceAmount: { type: Number, required: true, min: 0 },
    lateFeePerDay: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: ['Pending', 'Partial', 'Paid'], default: 'Pending', index: true },
    installments: { type: [ledgerInstallmentSchema], default: [] },
    payments: { type: [paymentTxnSchema], default: [] },
    remarks: { type: String, default: '' },
  },
  { timestamps: true }
);

feeLedgerSchema.index({ schoolId: 1, sessionId: 1, studentId: 1 }, { unique: true });
feeLedgerSchema.index({ 'payments.paymentId': 1 }, { unique: true, sparse: true });

export default mongoose.model('FeeLedger', feeLedgerSchema);
