import mongoose from 'mongoose';

const classSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    name: { type: String, required: true, trim: true }, // "Class 9", "Class 10", "Class 11", "Class 12"
    numericLevel: { type: Number, required: true, min: 1, max: 12 },
    streams: {
      type: [String],
      default: [], // e.g. ['Science', 'Commerce', 'Arts'] for 11 & 12
    },
    description: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

classSchema.index({ schoolId: 1, numericLevel: 1 }, { unique: true });

export default mongoose.model('Class', classSchema);
