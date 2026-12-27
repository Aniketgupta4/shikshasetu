import mongoose from 'mongoose';

const homepageContentSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, unique: true },
    topBarTagline: { type: String, default: 'Senior Secondary Education • Classes IX – XII' },
    topBarSubTagline: { type: String, default: 'Digital School Governance Portal' },
    // "Who We Are" section
    whoWeAreHeading: { type: String, default: 'Who We Are' },
    whoWeAreText: { type: String, default: '' },
    whoWeAreCtaText: { type: String, default: 'More About Us' },
    whoWeAreCtaLink: { type: String, default: '/about' },
    whoWeAreImageMediaId: { type: mongoose.Schema.Types.ObjectId, ref: 'MediaAsset', default: null },
    whoWeAreImageUrl: { type: String, default: '' },
    // "Why We Educate / Mission" split section
    missionBadge: { type: String, default: 'LEARN • GROW • EXCEL' },
    missionQuotePrefix: { type: String, default: 'Nurturing' },
    missionQuoteOrange: { type: String, default: "Tomorrow's" },
    missionQuoteSuffix: { type: String, default: 'Responsible Citizens' },
    missionHeading: { type: String, default: 'Our Vision &' },
    missionHeadingOrange: { type: String, default: 'Commitment' },
    missionText: { type: String, default: '' },
    missionCtaText: { type: String, default: 'View Facilities' },
    missionCtaLink: { type: String, default: '/classes-facilities' },
    // Campus Banner section
    campusBannerTitle: { type: String, default: 'Campus &' },
    campusBannerHighlight: { type: String, default: 'Facilities' },
    campusBannerCtaText: { type: String, default: 'Explore Facilities' },
    campusBannerCtaLink: { type: String, default: '/classes-facilities' },
    campusBannerImageMediaId: { type: mongoose.Schema.Types.ObjectId, ref: 'MediaAsset', default: null },
    campusBannerImageUrl: { type: String, default: '' },
    // Achievements section header + stats
    achievementsEyebrow: { type: String, default: 'OUR IMPACT' },
    achievementsHeading: { type: String, default: 'Records &' },
    achievementsHighlight: { type: String, default: 'Achievements' },
    achievementsSubtext: { type: String, default: '' },
    impactStats: {
      type: [
        {
          value: String,
          label: String,
          tone: { type: String, enum: ['orange', 'blue', 'emerald', 'rose'], default: 'orange' },
        },
      ],
      default: [],
    },
    // About page dynamic fields
    aboutHistory: { type: String, default: '' },
    aboutMission: { type: String, default: '' },
    aboutVision: { type: String, default: '' },
    aboutObjectives: { type: String, default: '' },
    aboutInfrastructure: { type: String, default: '' },
    aboutAcademics: { type: String, default: '' },
    // General website branding stored here alongside School
    logoMediaId: { type: mongoose.Schema.Types.ObjectId, ref: 'MediaAsset', default: null },
    logoUrl: { type: String, default: '' },
    faviconMediaId: { type: mongoose.Schema.Types.ObjectId, ref: 'MediaAsset', default: null },
    faviconUrl: { type: String, default: '' },
    registrationDetails: { type: String, default: '' },
  },
  { timestamps: true }
);

export default mongoose.model('HomepageContent', homepageContentSchema);
