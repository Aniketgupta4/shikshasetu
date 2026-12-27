import mongoose from 'mongoose';

const periodSlotSchema = new mongoose.Schema(
  {
    day: {
      type: String,
      enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
      required: true,
    },
    periodNumber: { type: Number, required: true, min: 1, max: 12 },
    startTime: { type: String, required: true }, // e.g., "08:00"
    endTime: { type: String, required: true },   // e.g., "08:40"
    isBreak: { type: Boolean, default: false },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', default: null },
    subjectName: { type: String, default: '' },
    teacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    teacherName: { type: String, default: '' },
    room: { type: String, default: '' },
  },
  { _id: true }
);

const timetableSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicSession', required: true },
    classId: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true },
    sectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Section', required: true },
    title: { type: String, default: 'Weekly Class Timetable' },
    workingDays: {
      type: [String],
      default: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    },
    periods: { type: [periodSlotSchema], default: [] },
    isPublished: { type: Boolean, default: false },
    version: { type: Number, default: 1 },
    history: {
      type: [
        {
          version: Number,
          updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
          updatedAt: { type: Date, default: Date.now },
          note: String,
        },
      ],
      default: [],
    },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

timetableSchema.index({ schoolId: 1, sessionId: 1, classId: 1, sectionId: 1 }, { unique: true });

export default mongoose.model('Timetable', timetableSchema);
