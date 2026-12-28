import mongoose from 'mongoose';

const staffPayrollSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    month: { type: String, required: true, index: true }, // YYYY-MM
    staffName: { type: String, required: true, trim: true },
    staffRole: { type: String, required: true, trim: true },
    designation: { type: String, default: '' },
    baseSalary: { type: Number, required: true, min: 0 },
    allowances: { type: Number, default: 0, min: 0 },
    deductions: { type: Number, default: 0, min: 0 },
    workingDays: { type: Number, default: 26, min: 1 },
    presentDays: { type: Number, default: 0, min: 0 },
    halfDays: { type: Number, default: 0, min: 0 },
    absentDays: { type: Number, default: 0, min: 0 },
    leaveDays: { type: Number, default: 0, min: 0 },
    attendanceDeduction: { type: Number, default: 0, min: 0 },
    netSalary: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['Draft', 'Paid'], default: 'Draft', index: true },
    paymentId: { type: String, default: '', trim: true },
    paymentMode: {
      type: String,
      enum: ['Bank Transfer', 'Cash', 'UPI', 'Cheque'],
      default: 'Bank Transfer',
    },
    referenceNo: { type: String, default: '' },
    paidAt: { type: Date, default: null },
    remarks: { type: String, default: '' },
    generatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    paidBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    paidByName: { type: String, default: '' },
  },
  { timestamps: true }
);

staffPayrollSchema.index({ schoolId: 1, userId: 1, month: 1 }, { unique: true });
staffPayrollSchema.index(
  { paymentId: 1 },
  { unique: true, partialFilterExpression: { paymentId: { $gt: '' } } }
);

export default mongoose.model('StaffPayroll', staffPayrollSchema);
