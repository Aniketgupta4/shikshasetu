import mongoose from 'mongoose';

const footerSettingsSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, unique: true },
    description: { type: String, default: '' },
    descriptionHi: { type: String, default: '' },
    copyrightText: { type: String, default: '© 2026 ShikshaSetu Model Senior Secondary School. All rights reserved.' },
    copyrightTextHi: { type: String, default: '' },
    disclaimerText: { type: String, default: '' },
    columns: {
      type: [
        {
          heading: String,
          headingHi: String,
          links: [{ label: String, labelHi: String, path: String }],
        },
      ],
      default: [],
    },
    socialLinks: {
      whatsapp: { type: String, default: '' },
      facebook: { type: String, default: '' },
      instagram: { type: String, default: '' },
      youtube: { type: String, default: '' },
      twitter: { type: String, default: '' },
      linkedin: { type: String, default: '' },
    },
    socialEnabled: {
      whatsapp: { type: Boolean, default: true },
      instagram: { type: Boolean, default: true },
      facebook: { type: Boolean, default: true },
      youtube: { type: Boolean, default: true },
      linkedin: { type: Boolean, default: true },
    },
  },
  { timestamps: true }
);

export default mongoose.model('FooterSettings', footerSettingsSchema);
