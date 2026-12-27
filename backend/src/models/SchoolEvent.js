import mongoose from 'mongoose';

const schoolEventSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicSession', default: null },
    title: { type: String, required: true, trim: true },
    titleHi: { type: String, trim: true, default: '' },
    description: { type: String, default: '' },
    eventType: {
      type: String,
      enum: ['Holiday', 'Exam', 'Admission', 'PTM', 'Event', 'Deadline'],
      default: 'Event',
      index: true,
    },
    startDate: { type: Date, required: true, index: true },
    endDate: { type: Date, required: true },
    isHoliday: { type: Boolean, default: false }, // excluded from attendance calculation!
    isPublic: { type: Boolean, default: true },
    location: { type: String, default: 'School Campus' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

schoolEventSchema.index({ schoolId: 1, startDate: 1, endDate: 1 });

export default mongoose.model('SchoolEvent', schoolEventSchema);
