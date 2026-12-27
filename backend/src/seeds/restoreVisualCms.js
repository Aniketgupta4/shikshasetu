import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectDB, disconnectDB } from '../config/db.js';
import { saveCmsFile, ensureCmsUploadRoot } from '../config/cmsStorage.js';
import { isCloudinaryConfigured, uploadBufferToCloudinary } from '../config/cloudinary.js';
import {
  School,
  MediaAsset,
  PrincipalProfile,
  HeroBanner,
  HomepageContent,
  Facility,
  GalleryItem,
  ContactSettings,
  FooterSettings,
} from '../models/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const IMG_DIR = path.resolve(__dirname, '../../../frontend/public/images');

async function importImg(filename, schoolId, category, altText, useLocalOnly = false) {
  const full = path.join(IMG_DIR, filename);
  if (!fs.existsSync(full)) return null;
  const buffer = await fs.promises.readFile(full);
  let storageDriver = 'local_cms';
  let storageKey = '';
  let publicUrl = '';
  if (!useLocalOnly && isCloudinaryConfigured()) {
    try {
      const uploaded = await uploadBufferToCloudinary({
        buffer,
        mimeType: 'image/jpeg',
        folder: `shikshasetu/cms/${String(schoolId)}`,
        isPrivate: false,
      });
      storageDriver = 'cloudinary';
      storageKey = uploaded.publicId;
      publicUrl = uploaded.secureUrl;
    } catch (err) {
      console.warn(`⚠️ Cloudinary upload failed for ${filename} (${err?.message || err}). Falling back to local_cms.`);
      const saved = await saveCmsFile({ buffer, mimeType: 'image/jpeg', schoolId });
      storageDriver = saved.storageDriver;
      storageKey = saved.storageKey;
    }
  } else {
    const saved = await saveCmsFile({ buffer, mimeType: 'image/jpeg', schoolId });
    storageDriver = saved.storageDriver;
    storageKey = saved.storageKey;
  }
  return {
    schoolId,
    originalName: filename,
    mimeType: 'image/jpeg',
    sizeBytes: buffer.length,
    category,
    storageDriver,
    storageKey,
    publicUrl,
    altText,
  };
}

async function restoreVisuals() {
  ensureCmsUploadRoot();
  await connectDB();

  const school = await School.findOne({ isActive: true });
  if (!school) throw new Error('Run bootstrapProd.js first.');
  const sid = school._id;

  const useLocalOnly = process.argv.includes('--local');

  // Upload/save all images FIRST so a failed upload never wipes existing CMS visuals!
  const heroDraft = await importImg('hero-campus.jpg', sid, 'hero', 'School Campus Exterior', useLocalOnly);
  const labDraft = await importImg('academic-life.jpg', sid, 'facility', 'Science Laboratory & Library', useLocalOnly);
  const principalDraft = await importImg('headmaster-portrait.jpg', sid, 'principal', 'Principal Portrait', useLocalOnly);

  // Keep ONLY visual CMS assets — zero fake students, teachers, exams, results, notices or popups!
  await Promise.all([
    MediaAsset.deleteMany({ schoolId: sid }),
    HeroBanner.deleteMany({ schoolId: sid }),
    Facility.deleteMany({ schoolId: sid }),
    GalleryItem.deleteMany({ schoolId: sid }),
  ]);

  const persistAsset = async (draft) => {
    if (!draft) return null;
    const asset = await MediaAsset.create(draft);
    if (!asset.publicUrl) {
      asset.publicUrl = `/api/cms/media/${asset._id}`;
      await asset.save();
    }
    return asset;
  };

  const heroAsset = await persistAsset(heroDraft);
  const labAsset = await persistAsset(labDraft);
  const principalAsset = await persistAsset(principalDraft);

  const heroUrl = heroAsset?.publicUrl || '';
  const labUrl = labAsset?.publicUrl || '';
  const principalUrl = principalAsset?.publicUrl || '';

  // Restore School branding info (editable in Website Management > General Settings)
  await School.findByIdAndUpdate(sid, {
    $set: {
      name: 'ShikshaSetu Model Senior Secondary School',
      nameHi: 'शिक्षासेतु मॉडल वरिष्ठ माध्यमिक विद्यालय',
      code: 'SS-001',
      tagline: 'Empowering Learners Through Quality Education & Digital Governance',
      taglineHi: 'गुणवत्तापूर्ण शिक्षा एवं डिजिटल प्रशासन',
      address: 'Update address in Website Management → Contact Settings',
      city: 'Jaipur',
      state: 'Rajasthan',
      establishedYear: 1988,
      headmasterName: 'Principal / Headmaster',
    },
  });

  // Restore Principal visual slot (photo editable/replaceable in CMS)
  await PrincipalProfile.findOneAndUpdate(
    { schoolId: sid },
    {
      $set: {
        fullName: 'Headmaster / Principal',
        designation: 'Principal / Headmaster',
        qualification: 'Update qualification in CMS',
        eyebrow: 'SCHOOL LEADERSHIP',
        shortBio: 'Committed to inclusive, disciplined, and technology-enabled education for Classes 9 to 12.',
        welcomeMessage:
          'Welcome to our school portal. Use Website Management → Principal Profile to update your name, photograph, qualifications, and message anytime.',
        photoMediaId: principalAsset?._id || null,
        photoUrl: principalUrl,
      },
    },
    { upsert: true }
  );

  // Restore Hero Banners with beautiful campus & academic images
  await HeroBanner.insertMany([
    {
      schoolId: sid,
      eyebrow: 'EDUCATION • DISCIPLINE • EXCELLENCE • VALUES',
      titleLine1: 'Building a Brighter,',
      titleHighlight: 'Stronger and',
      titleLine2: 'Educated India',
      subtitle:
        'Inclusive, transparent, and digitally empowered senior secondary education for Classes 9 to 12 across Science, Commerce, and Arts streams.',
      imageMediaId: heroAsset?._id || null,
      imageUrl: heroUrl,
      primaryCtaText: 'Apply for Admission',
      primaryCtaLink: '/online-admission',
      secondaryCtaText: 'Explore School',
      secondaryCtaLink: '/about',
      order: 1,
      isActive: true,
    },
    {
      schoolId: sid,
      eyebrow: 'MODERN LEARNING • CLASSES IX – XII',
      titleLine1: 'Modern Labs,',
      titleHighlight: 'Smart Classrooms &',
      titleLine2: 'Holistic Growth',
      subtitle:
        'Online admissions, secure document verification, attendance tracking, and digital academic records — all in one school portal.',
      imageMediaId: labAsset?._id || null,
      imageUrl: labUrl,
      primaryCtaText: 'Track Application',
      primaryCtaLink: '/track-application',
      secondaryCtaText: 'Admission Guidelines',
      secondaryCtaLink: '/admission-guidelines',
      order: 2,
      isActive: true,
    },
  ]);

  // Restore Homepage visual layout sections (no fake achievement stats or fake student numbers!)
  await HomepageContent.findOneAndUpdate(
    { schoolId: sid },
    {
      $set: {
        topBarTagline: 'Senior Secondary Education • Classes IX – XII',
        topBarSubTagline: 'Digital School Governance Portal',
        whoWeAreHeading: 'Who We Are',
        whoWeAreText:
          'A senior secondary school portal dedicated to empowering learners across Classes 9, 10, 11, and 12 with Science, Commerce, and Arts streams — supported by modern laboratories, digital attendance, and transparent family engagement.',
        whoWeAreCtaText: 'More About Us',
        whoWeAreCtaLink: '/about',
        whoWeAreImageMediaId: heroAsset?._id || null,
        whoWeAreImageUrl: heroUrl,
        missionBadge: 'FOUNDATION TO EXCELLENCE',
        missionQuotePrefix: 'Shaping',
        missionQuoteOrange: "India's Next",
        missionQuoteSuffix: 'Generation',
        missionHeading: 'Why We',
        missionHeadingOrange: 'Educate',
        missionText:
          'Quality schooling transforms families and communities. Through disciplined instruction, laboratory learning, and inclusive values, we prepare every student for higher education and responsible citizenship.',
        missionCtaText: 'Explore Facilities',
        missionCtaLink: '/classes-facilities',
        campusBannerTitle: 'Campus &',
        campusBannerHighlight: 'Facilities',
        campusBannerCtaText: 'Explore All Facilities',
        campusBannerCtaLink: '/classes-facilities',
        campusBannerImageMediaId: labAsset?._id || null,
        campusBannerImageUrl: labUrl,
        achievementsEyebrow: 'OUR IMPACT',
        achievementsHeading: 'Records &',
        achievementsHighlight: 'Achievements',
        achievementsSubtext: 'Add real school achievements, awards, and milestones from Headmaster → Website Management → Achievements.',
        impactStats: [],
        registrationDetails: 'School Code: SS-001',
      },
    },
    { upsert: true }
  );

  // Restore Campus Facilities WITH images (editable in CMS)
  await Facility.insertMany([
    { schoolId: sid, title: 'Smart Classrooms', description: 'Projector-enabled interactive classrooms supporting Science, Mathematics, and Humanities.', category: 'Academic', icon: 'Presentation', imageMediaId: labAsset?._id, imageUrl: labUrl, order: 1, isActive: true },
    { schoolId: sid, title: 'Science Laboratories', description: 'Dedicated Physics, Chemistry, and Biology labs equipped for senior secondary practicals.', category: 'Laboratory', icon: 'FlaskConical', imageMediaId: labAsset?._id, imageUrl: labUrl, order: 2, isActive: true },
    { schoolId: sid, title: 'Computer Laboratory', description: 'Modern computer lab supporting IT literacy, programming basics, and digital assessments.', category: 'Technology', icon: 'Monitor', imageMediaId: heroAsset?._id, imageUrl: heroUrl, order: 3, isActive: true },
    { schoolId: sid, title: 'Central Library', description: 'Textbooks, reference volumes, Hindi & English periodicals, and a calm reading hall.', category: 'Library', icon: 'BookOpen', imageMediaId: labAsset?._id, imageUrl: labUrl, order: 4, isActive: true },
    { schoolId: sid, title: 'Sports & Playground', description: 'Athletics track, team games, and annual inter-school sports activities.', category: 'Sports', icon: 'Trophy', imageMediaId: heroAsset?._id, imageUrl: heroUrl, order: 5, isActive: true },
    { schoolId: sid, title: 'Safe & Accessible Campus', description: 'Clean drinking water, monitored entry gates, and barrier-free campus walkways.', category: 'Campus', icon: 'ShieldCheck', imageMediaId: heroAsset?._id, imageUrl: heroUrl, order: 6, isActive: true },
  ]);

  // Restore Photo Gallery WITH campus images
  await GalleryItem.insertMany([
    { schoolId: sid, title: 'School Campus View', description: 'Main academic building and green courtyard.', category: 'Campus', imageMediaId: heroAsset?._id, imageUrl: heroUrl, order: 1, isActive: true },
    { schoolId: sid, title: 'Science Laboratory', description: 'Guided laboratory learning environment.', category: 'Academics', imageMediaId: labAsset?._id, imageUrl: labUrl, order: 2, isActive: true },
    { schoolId: sid, title: 'School Leadership Desk', description: 'Principal office and library space.', category: 'Campus', imageMediaId: principalAsset?._id, imageUrl: principalUrl, order: 3, isActive: true },
  ]);

  // Keep clean contact & footer social dock visible (update URLs in Website Management > Social Media Settings)
  await ContactSettings.findOneAndUpdate(
    { schoolId: sid },
    {
      $set: {
        openingHours: 'Monday – Saturday, 8:00 AM – 2:30 PM',
        helplineText: 'Contact / Helpline',
        contactFormEnabled: true,
      },
    },
    { upsert: true }
  );

  await FooterSettings.findOneAndUpdate(
    { schoolId: sid },
    {
      $set: {
        description: 'Dedicated to accessible secondary education and transparent digital school governance for Classes 9 to 12.',
        socialLinks: {
          whatsapp: 'https://wa.me/',
          instagram: 'https://instagram.com',
          facebook: 'https://facebook.com',
          youtube: 'https://youtube.com',
          linkedin: 'https://linkedin.com',
        },
        socialEnabled: { whatsapp: true, instagram: true, facebook: true, youtube: true, linkedin: true },
      },
    },
    { upsert: true }
  );

  console.log('✅ All website visuals & images restored! Fake operational records remain 0.');
  await disconnectDB();
}

restoreVisuals().catch((e) => { console.error(e); process.exit(1); });
