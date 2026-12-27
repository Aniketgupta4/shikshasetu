import mongoose from 'mongoose';

const facultyMemberSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    fullName: { type: String, required: true, trim: true },
    designation: { type: String, required: true, trim: true },
    designationHi: { type: String, default: '' },
    subject: { type: String, required: true, trim: true },
    subjectHi: { type: String, default: '' },
    qualification: { type: String, default: '' },
    experience: { type: String, default: '' },
    shortBio: { type: String, default: '' },
    shortBioHi: { type: String, default: '' },
    phone: { type: String, default: '' },
    email: { type: String, default: '' },
    showContact: { type: Boolean, default: false },
    photoMediaId: { type: mongoose.Schema.Types.ObjectId, ref: 'MediaAsset', default: null },
    photoUrl: { type: String, default: '' },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model('FacultyMember', facultyMemberSchema);
