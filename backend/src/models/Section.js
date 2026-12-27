import mongoose from 'mongoose';

const sectionSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    classId: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true, index: true },
    sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicSession', required: true, index: true },
    name: { type: String, required: true, trim: true, uppercase: true }, // A, B, C
    stream: { type: String, default: 'General' }, // General, Science, Commerce, Arts
    roomNumber: { type: String, default: '' },
    capacity: { type: Number, default: 45, min: 1 },
    classTeacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'TeacherProfile', default: null },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

sectionSchema.index({ schoolId: 1, classId: 1, sessionId: 1, name: 1 }, { unique: true });

export default mongoose.model('Section', sectionSchema);
