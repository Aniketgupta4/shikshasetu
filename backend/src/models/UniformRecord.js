import mongoose from 'mongoose';

const uniformDistSchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    studentName: { type: String, required: true },
    size: { type: String, default: 'M' },
    quantity: { type: Number, default: 1, min: 1 },
    distributedDate: { type: Date, default: Date.now },
    remarks: { type: String, default: '' },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { _id: true }
);

const uniformRecordSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    sessionName: { type: String, required: true, trim: true },
    itemName: { type: String, required: true, trim: true }, // e.g., Summer Shirt Set, Winter Sweater
    size: { type: String, required: true, trim: true },
    stockReceived: { type: Number, default: 0, min: 0 },
    stockDistributed: { type: Number, default: 0, min: 0 },
    distributions: { type: [uniformDistSchema], default: [] },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export default mongoose.model('UniformRecord', uniformRecordSchema);
