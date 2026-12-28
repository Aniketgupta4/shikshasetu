import mongoose from 'mongoose';

const promotionEntrySchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    studentCode: { type: String, default: '' },
    studentName: { type: String, default: '' },
    action: { type: String, enum: ['promoted', 'retained', 'graduated'], required: true },
    prevClassId: { type: mongoose.Schema.Types.ObjectId, ref: 'Class' },
    prevSectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Section' },
    prevSessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicSession' },
    prevStatus: { type: String, default: 'active' },
    prevRollNumber: { type: String, default: '' },
    nextClassId: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', default: null },
    nextSectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Section', default: null },
    nextSessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicSession', default: null },
    nextStatus: { type: String, default: 'active' },
    alumniRecordId: { type: mongoose.Schema.Types.ObjectId, ref: 'AlumniTopper', default: null },
  },
  { _id: false }
);

const promotionBatchSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    batchCode: { type: String, required: true, trim: true },
    fromSessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicSession', required: true },
    toSessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicSession', required: true },
    fromSessionName: { type: String, default: '' },
    toSessionName: { type: String, default: '' },
    status: { type: String, enum: ['Completed', 'Rolled Back'], default: 'Completed' },
    promotedCount: { type: Number, default: 0 },
    retainedCount: { type: Number, default: 0 },
    graduatedCount: { type: Number, default: 0 },
    entries: { type: [promotionEntrySchema], default: [] },
    executedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    executedByName: { type: String, default: '' },
    rolledBackAt: { type: Date, default: null },
    rolledBackBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    remarks: { type: String, default: '' },
  },
  { timestamps: true }
);

promotionBatchSchema.index({ schoolId: 1, createdAt: -1 });
promotionBatchSchema.index({ batchCode: 1 }, { unique: true });

export default mongoose.model('PromotionBatch', promotionBatchSchema);
