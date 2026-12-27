import mongoose from 'mongoose';

const contactSettingsSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, unique: true },
    address: { type: String, default: '' },
    addressHi: { type: String, default: '' },
    phone: { type: String, default: '' },
    whatsapp: { type: String, default: '' },
    email: { type: String, default: '' },
    openingHours: { type: String, default: 'Monday – Saturday, 8:00 AM – 2:30 PM' },
    openingHoursHi: { type: String, default: '' },
    helplineText: { type: String, default: 'Contact / Helpline' },
    helplineTextHi: { type: String, default: '' },
    mapEmbedUrl: { type: String, default: '' },
    contactFormEnabled: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model('ContactSettings', contactSettingsSchema);
