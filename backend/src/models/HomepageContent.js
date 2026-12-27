import mongoose from 'mongoose';

const homepageContentSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, unique: true },
    topBarTagline: { type: String, default: 'Senior Secondary Education • Classes IX – XII' },
    topBarTaglineHi: { type: String, default: '' },
    topBarSubTagline: { type: String, default: 'Digital School Governance Portal' },
    topBarSubTaglineHi: { type: String, default: '' },
    // "Who We Are" section
    whoWeAreHeading: { type: String, default: 'Who We Are' },
    whoWeAreHeadingHi: { type: String, default: '' },
    whoWeAreText: { type: String, default: '' },
    whoWeAreTextHi: { type: String, default: '' },
    whoWeAreCtaText: { type: String, default: 'More About Us' },
    whoWeAreCtaTextHi: { type: String, default: '' },
    whoWeAreCtaLink: { type: String, default: '/about' },
    whoWeAreImageMediaId: { type: mongoose.Schema.Types.ObjectId, ref: 'MediaAsset', default: null },
    whoWeAreImageUrl: { type: String, default: '' },
    // "Why We Educate / Mission" split section
    missionBadge: { type: String, default: 'LEARN • GROW • EXCEL' },
    missionBadgeHi: { type: String, default: '' },
    missionQuotePrefix: { type: String, default: 'Nurturing' },
    missionQuoteOrange: { type: String, default: "Tomorrow's" },
    missionQuoteSuffix: { type: String, default: 'Responsible Citizens' },
    missionHeading: { type: String, default: 'Our Vision &' },
    missionHeadingHi: { type: String, default: '' },
    missionHeadingOrange: { type: String, default: 'Commitment' },
    missionHeadingOrangeHi: { type: String, default: '' },
    missionText: { type: String, default: '' },
    missionTextHi: { type: String, default: '' },
    missionCtaText: { type: String, default: 'View Facilities' },
    missionCtaTextHi: { type: String, default: '' },
    missionCtaLink: { type: String, default: '/classes-facilities' },
    // Campus Banner section
    campusBannerTitle: { type: String, default: 'Campus &' },
    campusBannerTitleHi: { type: String, default: '' },
    campusBannerHighlight: { type: String, default: 'Facilities' },
    campusBannerHighlightHi: { type: String, default: '' },
    campusBannerCtaText: { type: String, default: 'Explore Facilities' },
    campusBannerCtaTextHi: { type: String, default: '' },
    campusBannerCtaLink: { type: String, default: '/classes-facilities' },
    campusBannerImageMediaId: { type: mongoose.Schema.Types.ObjectId, ref: 'MediaAsset', default: null },
    campusBannerImageUrl: { type: String, default: '' },
    // Achievements section header + stats
    achievementsEyebrow: { type: String, default: 'OUR IMPACT' },
    achievementsHeading: { type: String, default: 'Records &' },
    achievementsHeadingHi: { type: String, default: '' },
    achievementsHighlight: { type: String, default: 'Achievements' },
    achievementsHighlightHi: { type: String, default: '' },
    achievementsSubtext: { type: String, default: '' },
    achievementsSubtextHi: { type: String, default: '' },
    impactStats: {
      type: [
        {
          value: String,
          label: String,
          labelHi: String,
          tone: { type: String, enum: ['orange', 'blue', 'emerald', 'rose'], default: 'orange' },
        },
      ],
      default: [],
    },
    // About page dynamic fields
    aboutHistory: { type: String, default: '' },
    aboutHistoryHi: { type: String, default: '' },
    aboutMission: { type: String, default: '' },
    aboutMissionHi: { type: String, default: '' },
    aboutVision: { type: String, default: '' },
    aboutVisionHi: { type: String, default: '' },
    aboutObjectives: { type: String, default: '' },
    aboutObjectivesHi: { type: String, default: '' },
    aboutInfrastructure: { type: String, default: '' },
    aboutInfrastructureHi: { type: String, default: '' },
    aboutAcademics: { type: String, default: '' },
    aboutAcademicsHi: { type: String, default: '' },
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
