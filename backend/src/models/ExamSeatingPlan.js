import mongoose from 'mongoose';

const seatSchema = new mongoose.Schema(
  {
    seatNumber: { type: Number, required: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    studentCode: { type: String, default: '' },
    studentName: { type: String, default: '' },
    rollNumber: { type: String, default: '' },
    className: { type: String, default: '' },
    sectionName: { type: String, default: '' },
  },
  { _id: false }
);

const roomPlanSchema = new mongoose.Schema(
  {
    roomName: { type: String, required: true, trim: true },
    capacity: { type: Number, required: true, min: 1 },
    seats: { type: [seatSchema], default: [] },
  },
  { _id: false }
);

const examSeatingPlanSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    examId: { type: mongoose.Schema.Types.ObjectId, ref: 'Exam', required: true },
    strategy: { type: String, enum: ['sequential', 'alternating'], default: 'alternating' },
    rooms: { type: [roomPlanSchema], default: [] },
    unassignedCount: { type: Number, default: 0 },
    totalStudents: { type: Number, default: 0 },
    generatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    generatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

examSeatingPlanSchema.index({ schoolId: 1, examId: 1 }, { unique: true });

export default mongoose.model('ExamSeatingPlan', examSeatingPlanSchema);
