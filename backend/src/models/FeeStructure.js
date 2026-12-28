import mongoose from 'mongoose';

const feeHeadSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const installmentPlanSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true }, // e.g., "Installment 1 (Apr-Jun)"
    dueDate: { type: Date, required: true },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const feeStructureSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicSession', required: true, index: true },
    classId: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true, index: true },
    title: { type: String, required: true, trim: true },
    feeHeads: { type: [feeHeadSchema], default: [] },
    totalAnnualFee: { type: Number, required: true, min: 0 },
    installments: { type: [installmentPlanSchema], default: [] },
    lateFeePerDay: { type: Number, default: 0, min: 0 },
    remarks: { type: String, default: '' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

feeStructureSchema.index({ schoolId: 1, sessionId: 1, classId: 1 }, { unique: true });

export default mongoose.model('FeeStructure', feeStructureSchema);
