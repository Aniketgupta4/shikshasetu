import mongoose from 'mongoose';

const substituteAssignmentSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    date: { type: String, required: true, index: true }, // YYYY-MM-DD
    day: {
      type: String,
      enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
      required: true,
    },
    periodNumber: { type: Number, required: true, min: 1, max: 12 },
    startTime: { type: String, default: '' },
    endTime: { type: String, default: '' },
    classId: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true },
    sectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Section', required: true },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', default: null },
    subjectName: { type: String, default: '' },
    room: { type: String, default: '' },
    absentTeacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    substituteTeacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    leaveApplicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'LeaveApplication', default: null },
    note: { type: String, default: '' },
    assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

substituteAssignmentSchema.index({ schoolId: 1, date: 1, periodNumber: 1, sectionId: 1 }, { unique: true });

export default mongoose.model('SubstituteAssignment', substituteAssignmentSchema);
