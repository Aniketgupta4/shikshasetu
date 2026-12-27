import mongoose from 'mongoose';

const examSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicSession', required: true, index: true },
    name: { type: String, required: true, trim: true }, // e.g., "Half-Yearly Examination 2026"
    examType: {
      type: String,
      enum: ['Unit Test', 'Half-Yearly', 'Pre-Board', 'Annual', 'Practical', 'Other'],
      default: 'Half-Yearly',
    },
    classIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Class' }],
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    description: { type: String, default: '' },
    status: {
      type: String,
      enum: ['Draft', 'Scheduled', 'Marks Entry', 'Under Review', 'Published'],
      default: 'Scheduled',
      index: true,
    },
    publishedAt: { type: Date },
    publishedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

examSchema.index({ schoolId: 1, sessionId: 1, name: 1 }, { unique: true });

export default mongoose.model('Exam', examSchema);
