import mongoose from 'mongoose';

const attendanceSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicSession', required: true, index: true },
    classId: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true, index: true },
    sectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Section', required: true, index: true },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', default: null }, // null = daily homeroom attendance
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ }, // YYYY-MM-DD normalized school date
    status: {
      type: String,
      enum: ['Present', 'Absent', 'Leave'],
      required: true,
    },
    remarks: { type: String, default: '' },
    markedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    editHistory: {
      type: [
        {
          previousStatus: String,
          newStatus: String,
          reason: { type: String, required: true },
          editedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
          editedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
  },
  { timestamps: true }
);

// Prevent duplicate attendance entries for same student, date, and optional subject
attendanceSchema.index(
  { schoolId: 1, studentId: 1, date: 1, subjectId: 1 },
  { unique: true }
);
attendanceSchema.index({ schoolId: 1, classId: 1, sectionId: 1, date: 1 });

export default mongoose.model('Attendance', attendanceSchema);
