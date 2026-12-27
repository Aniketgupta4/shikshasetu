import mongoose from 'mongoose';

const subjectSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    name: { type: String, required: true, trim: true },
    nameHi: { type: String, trim: true, default: '' },
    code: { type: String, required: true, uppercase: true, trim: true },
    classIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Class' }],
    stream: { type: String, default: 'All' }, // All, General, Science, Commerce, Arts
    type: { type: String, enum: ['core', 'elective', 'practical', 'language'], default: 'core' },
    maxMarks: { type: Number, default: 100 },
    passingMarks: { type: Number, default: 33 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

subjectSchema.index({ schoolId: 1, code: 1 }, { unique: true });

export default mongoose.model('Subject', subjectSchema);
