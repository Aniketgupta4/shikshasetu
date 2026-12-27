import mongoose from 'mongoose';

const whatsAppLogSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    eventKey: { type: String, required: true },
    recipientPhone: { type: String, required: true },
    recipientName: { type: String, default: '' },
    language: { type: String, enum: ['en', 'hi'], default: 'hi' },
    entityType: { type: String, default: '' },
    entityId: { type: mongoose.Schema.Types.ObjectId, default: null },
    messagePreview: { type: String, default: '' },
    consentConfirmed: { type: Boolean, default: false },
    openedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    openedByName: { type: String, default: '' },
    // Explicitly honest: records only that link was generated/opened, NOT delivery!
    actionStatus: { type: String, enum: ['link_generated', 'link_opened'], default: 'link_generated' },
  },
  { timestamps: true }
);

export default mongoose.model('WhatsAppLog', whatsAppLogSchema);
