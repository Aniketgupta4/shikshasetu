import mongoose from 'mongoose';

export const POPUP_CATEGORIES = [
  'Examination Scheduled',
  'Online Test Available',
  'Examination Starting Soon',
  'Examination Result Declared',
  'School Holiday',
  'Admission Open',
  'Admission Deadline',
  'Important School Notice',
  'Parent-Teacher Meeting',
  'School Event',
  'Emergency Notice',
];

const popupNotificationSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    category: { type: String, enum: POPUP_CATEGORIES, default: 'Important School Notice', index: true },
    title: { type: String, required: true, trim: true },
    titleHi: { type: String, default: '' },
    description: { type: String, required: true },
    descriptionHi: { type: String, default: '' },
    priority: { type: String, enum: ['Normal', 'Important', 'Urgent'], default: 'Important', index: true },
    metaInfo: { type: String, default: '' }, // e.g., "Class 9 • Mathematics • 25 mins"
    eventDate: { type: Date, default: null },
    actionLabel: { type: String, default: '' },
    actionLink: { type: String, default: '' },
    attachmentUrl: { type: String, default: '' },
    attachmentName: { type: String, default: '' },
    targetAudience: { type: [String], default: ['public', 'all'] },
    publishAt: { type: Date, default: Date.now, index: true },
    expiresAt: { type: Date, default: null, index: true },
    status: { type: String, enum: ['draft', 'published', 'archived'], default: 'published', index: true },
    showAsPopup: { type: Boolean, default: true },
    showInCenter: { type: Boolean, default: true },
    displayMode: { type: String, enum: ['once', 'until_dismissed'], default: 'until_dismissed' },
    sourceKey: { type: String, default: null }, // deduplication key for auto-generated alerts
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

popupNotificationSchema.index({ schoolId: 1, sourceKey: 1 }, { unique: true, sparse: true });

export default mongoose.model('PopupNotification', popupNotificationSchema);
