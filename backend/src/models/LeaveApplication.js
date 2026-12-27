import mongoose from 'mongoose';

const leaveApplicationSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    applicantType: { type: String, enum: ['student', 'teacher'], required: true, index: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', default: null, index: true },
    teacherUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    submittedByUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    classId: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', default: null },
    sectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Section', default: null },
    assignedClassTeacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'TeacherProfile', default: null, index: true },
    assignedClassTeacherUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    leaveType: {
      type: String,
      enum: ['Medical', 'Personal', 'Family', 'Emergency', 'Casual', 'Official', 'Other'],
      default: 'Medical',
    },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    reason: { type: String, required: true },
    remarks: { type: String, default: '' },
    attachmentName: { type: String, default: '' },
    attachmentUrl: { type: String, default: '' },
    attachmentStorageKey: { type: String, default: '' },
    status: {
      type: String,
      enum: ['Pending', 'Approved', 'Rejected', 'Cancelled'],
      default: 'Pending',
      index: true,
    },
    decisionRemarks: { type: String, default: '' },
    decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    decidedByName: { type: String, default: '' },
    decidedAt: { type: Date, default: null },
    attendanceSyncedDates: { type: [String], default: [] },
  },
  { timestamps: true }
);

leaveApplicationSchema.index({ schoolId: 1, status: 1, startDate: -1 });

export default mongoose.model('LeaveApplication', leaveApplicationSchema);
