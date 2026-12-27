import mongoose from 'mongoose';

const midDayMealRecordSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    mealDate: { type: Date, required: true, index: true },
    menu: { type: String, required: true, trim: true },
    menuHi: { type: String, default: '' },
    eligibleStudents: { type: Number, required: true, min: 0 },
    mealsServed: { type: Number, required: true, min: 0 },
    stockUsedKg: { type: Number, default: 0, min: 0 },
    stockNotes: { type: String, default: '' },
    remarks: { type: String, default: '' },
    auditTrail: {
      type: [
        {
          changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
          changedByName: String,
          changedAt: { type: Date, default: Date.now },
          note: String,
        },
      ],
      default: [],
    },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

midDayMealRecordSchema.index({ schoolId: 1, mealDate: 1 }, { unique: true });

export default mongoose.model('MidDayMealRecord', midDayMealRecordSchema);
