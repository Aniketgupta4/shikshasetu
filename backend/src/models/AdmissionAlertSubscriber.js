import mongoose from 'mongoose';

const admissionAlertSubscriberSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    admissionSessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'AdmissionSession', default: null },
    sessionName: { type: String, default: '' },
    parentName: { type: String, required: true, trim: true },
    mobileNumber: { type: String, required: true, trim: true },
    email: { type: String, default: '', trim: true, lowercase: true },
    targetClass: { type: String, default: 'Class 9' },
    preferredLanguage: { type: String, enum: ['en', 'hi'], default: 'hi' },
    consentGiven: { type: Boolean, required: true },
    consentAt: { type: Date, default: Date.now },
    status: { type: String, enum: ['active', 'notified', 'unsubscribed'], default: 'active' },
  },
  { timestamps: true }
);

admissionAlertSubscriberSchema.index({ schoolId: 1, mobileNumber: 1, sessionName: 1 }, { unique: true });

export default mongoose.model('AdmissionAlertSubscriber', admissionAlertSubscriberSchema);
