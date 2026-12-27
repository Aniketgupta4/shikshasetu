import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectDB, disconnectDB } from '../config/db.js';
import { saveCmsFile, ensureCmsUploadRoot } from '../config/cmsStorage.js';
import {
  School,
  MediaAsset,
  PrincipalProfile,
  HeroBanner,
  HomepageContent,
  Facility,
  FacultyMember,
  GalleryItem,
  SchoolAchievement,
  NavigationItem,
  FooterSettings,
  ContactSettings,
  TeacherProfile,
} from '../models/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const IMG_DIR = path.resolve(__dirname, '../../../frontend/public/images');

async function importLocalImage(filename, schoolId, category, altText) {
  const filePath = path.join(IMG_DIR, filename);
  if (!fs.existsSync(filePath)) return null;
  const buffer = await fs.promises.readFile(filePath);
  const saved = await saveCmsFile({ buffer, mimeType: 'image/jpeg', schoolId });
  const asset = await MediaAsset.create({
    schoolId,
    originalName: filename,
    mimeType: 'image/jpeg',
    sizeBytes: buffer.length,
    category,
    storageDriver: saved.storageDriver,
    storageKey: saved.storageKey,
    altText,
  });
  asset.publicUrl = `/api/cms/media/${asset._id}`;
  await asset.save();
  return asset;
}

async function seedCms() {
  ensureCmsUploadRoot();
  await connectDB();
  const school = await School.findOne({ isActive: true });
  if (!school) throw new Error('Run base seed first (`npm run seed`).');
  const sid = school._id;

  // Reset only CMS collections (preserve all ERP records!)
  await Promise.all([
    MediaAsset.deleteMany({ schoolId: sid }),
    PrincipalProfile.deleteMany({ schoolId: sid }),
    HeroBanner.deleteMany({ schoolId: sid }),
    HomepageContent.deleteMany({ schoolId: sid }),
    Facility.deleteMany({ schoolId: sid }),
    FacultyMember.deleteMany({ schoolId: sid }),
    GalleryItem.deleteMany({ schoolId: sid }),
    SchoolAchievement.deleteMany({ schoolId: sid }),
    NavigationItem.deleteMany({ schoolId: sid }),
    FooterSettings.deleteMany({ schoolId: sid }),
    ContactSettings.deleteMany({ schoolId: sid }),
  ]);

  const heroAsset = await importLocalImage('hero-campus.jpg', sid, 'hero', 'ShikshaSetu School Campus Exterior');
  const labAsset = await importLocalImage('academic-life.jpg', sid, 'facility', 'Science Laboratory & Library');
  const principalAsset = await importLocalImage('headmaster-portrait.jpg', sid, 'principal', 'Dr. Arvind Kumar Sharma — Headmaster');

  const heroUrl = heroAsset?.publicUrl || '';
  const labUrl = labAsset?.publicUrl || '';
  const principalUrl = principalAsset?.publicUrl || '';

  // 1. Principal Profile
  await PrincipalProfile.create({
    schoolId: sid,
    fullName: 'Dr. Arvind Kumar Sharma',
    designation: 'Principal / Headmaster',
    qualification: 'M.Sc. (Physics), M.Ed., Ph.D.',
    eyebrow: 'SCHOOL LEADERSHIP',
    shortBio: 'Dedicated educator with over 22 years of academic leadership across senior secondary schools.',
    welcomeMessage:
      'Welcome to ShikshaSetu Model Senior Secondary School. Our commitment is to nurture every learner from Class 9 to Class 12 with academic rigor, moral discipline, and transparent digital administration. Parents can now apply online, track admission reviews, monitor daily attendance, and download verified report cards seamlessly.',
    photoMediaId: principalAsset?._id || null,
    photoUrl: principalUrl,
  });

  // 2. Hero Banners (multiple slides supported)
  await HeroBanner.insertMany([
    {
      schoolId: sid,
      eyebrow: 'EDUCATION • DISCIPLINE • EXCELLENCE • VALUES',
      titleLine1: 'Building a Brighter,',
      titleHighlight: 'Stronger and',
      titleLine2: 'Educated India',
      subtitle:
        'ShikshaSetu Model Senior Secondary School delivers inclusive, transparent, and digitally empowered education for Classes 9 to 12 across Science, Commerce, and Arts streams.',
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
      eyebrow: 'ACADEMIC SESSION 2026–27 • ONLINE ADMISSIONS OPEN',
      titleLine1: 'Modern Labs,',
      titleHighlight: 'Smart Classrooms &',
      titleLine2: 'Holistic Growth',
      subtitle:
        'Apply online with secure private document verification, instant Application ID tracking, and real-time admission status updates from the school office.',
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

  // 3. Homepage Content & About Page Editor
  await HomepageContent.create({
    schoolId: sid,
    topBarTagline: 'Senior Secondary Education • Classes IX – XII',
    topBarSubTagline: 'Digital School Governance Portal',
    whoWeAreHeading: 'Who We Are',
    whoWeAreText:
      'ShikshaSetu Model Senior Secondary School is a public-oriented educational institution established in 1988, dedicated to empowering learners across Classes 9, 10, 11, and 12 with Science, Commerce, and Arts streams — supported by modern laboratories, digital attendance, and transparent family engagement.',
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
      'Quality schooling transforms families and communities. Through disciplined instruction, digital transparency, laboratory learning, and inclusive values, we prepare every student for higher education, competitive careers, and responsible citizenship.',
    missionCtaText: 'Our Vision & Facilities',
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
    achievementsSubtext:
      'Consistent board performance, district science exhibitions, sports representation, and full digital transparency across academic sessions.',
    impactStats: [
      { value: '96.4%', label: 'Class 12 Board Pass Rate', tone: 'orange' },
      { value: '1200+', label: 'Alumni in Higher Education', tone: 'blue' },
      { value: '35+', label: 'District & State Awards', tone: 'emerald' },
      { value: '100%', label: 'Digital Admission Workflow', tone: 'rose' },
    ],
    aboutHistory:
      'Founded in 1988, ShikshaSetu Model Senior Secondary School has grown from a modest secondary campus into a comprehensive senior secondary institution equipped with Science, Commerce, and Arts wings.',
    aboutMission:
      'To deliver equitable, disciplined, and technology-enabled secondary education that keeps parents, teachers, and students connected transparently.',
    aboutVision:
      'To nurture knowledgeable, ethical, and future-ready citizens through accessible school governance and strong foundational academics.',
    aboutObjectives:
      'Maintain high daily attendance, strengthen practical laboratory exposure, support board exam readiness, and ensure every family experiences paperless admissions and clear communication.',
    aboutInfrastructure:
      'Dedicated Physics, Chemistry & Biology laboratories, 40-seat Computer Lab, Central Library with 8,500+ books, Smart Classrooms, clean RO drinking water, accessible ramps, and sports grounds.',
    aboutAcademics:
      'Structured curriculum for Classes 9 & 10 (General) and Classes 11 & 12 with Science, Commerce, and Arts streams, assessed through Unit Tests, Half-Yearly, Pre-Board, and Annual examinations.',
    registrationDetails: 'School Code: SS-MODEL-01',
  });

  // 4. Facilities
  await Facility.insertMany([
    { schoolId: sid, title: 'Smart Classrooms', description: 'Digital projector-enabled classrooms supporting interactive Science, Maths, and Humanities lessons.', category: 'Academic', icon: 'Presentation', imageMediaId: labAsset?._id, imageUrl: labUrl, order: 1 },
    { schoolId: sid, title: 'Science Laboratories', description: 'Dedicated Physics, Chemistry, and Biology labs fully equipped for senior secondary practicals.', category: 'Laboratory', icon: 'FlaskConical', imageMediaId: labAsset?._id, imageUrl: labUrl, order: 2 },
    { schoolId: sid, title: 'Computer Laboratory', description: '40-system modern computer lab supporting IT literacy, coding basics, and digital assessments.', category: 'Technology', icon: 'Monitor', imageMediaId: heroAsset?._id, imageUrl: heroUrl, order: 3 },
    { schoolId: sid, title: 'Central Library', description: 'Over 8,500 textbooks, reference volumes, Hindi & English newspapers, and a quiet reading hall.', category: 'Library', icon: 'BookOpen', imageMediaId: labAsset?._id, imageUrl: labUrl, order: 4 },
    { schoolId: sid, title: 'Sports & Playground', description: 'Athletics track, volleyball, kabaddi, badminton, and annual inter-school sports tournaments.', category: 'Sports', icon: 'Trophy', imageMediaId: heroAsset?._id, imageUrl: heroUrl, order: 5 },
    { schoolId: sid, title: 'Safe & Accessible Campus', description: 'Clean RO drinking water, monitored entry gates, separate washrooms, and barrier-free ramps.', category: 'Campus', icon: 'ShieldCheck', imageMediaId: heroAsset?._id, imageUrl: heroUrl, order: 6 },
  ]);

  // 5. Faculty Members (synced from seeded teachers for rich CMS directory)
  const existingTeachers = await TeacherProfile.find({ schoolId: sid }).populate('userId', 'name email phone').lean();
  await FacultyMember.insertMany(
    existingTeachers.map((t, idx) => ({
      schoolId: sid,
      fullName: t.userId?.name || `Faculty ${idx + 1}`,
      designation: t.designation,
      subject: t.department,
      qualification: t.qualification,
      experience: `${t.experienceYears} Years`,
      shortBio: t.bio || `Experienced educator specializing in ${t.department}.`,
      email: t.userId?.email || '',
      showContact: false,
      photoMediaId: null,
      photoUrl: '',
      order: idx + 1,
      isActive: true,
    }))
  );

  // 6. Gallery Items
  await GalleryItem.insertMany([
    { schoolId: sid, title: 'Morning Campus View', description: 'Main academic block and landscaped courtyard at ShikshaSetu.', category: 'Campus', imageMediaId: heroAsset?._id, imageUrl: heroUrl, order: 1 },
    { schoolId: sid, title: 'Senior Secondary Science Lab', description: 'Students performing guided experiments with faculty supervision.', category: 'Academics', imageMediaId: labAsset?._id, imageUrl: labUrl, order: 2 },
    { schoolId: sid, title: 'Principal Office & Library', description: 'Leadership desk committed to transparent academic governance.', category: 'Events', imageMediaId: principalAsset?._id, imageUrl: principalUrl, order: 3 },
  ]);

  // 7. School Achievements
  await SchoolAchievement.insertMany([
    { schoolId: sid, title: 'District Science Exhibition First Prize', description: 'Class 11 & 12 Science wing won top honors for sustainable solar water purification prototype.', category: 'Science & Innovation', badgeText: 'DISTRICT HONOR • 2026', date: new Date('2026-08-18'), imageMediaId: labAsset?._id, imageUrl: labUrl, isFeatured: true, order: 1 },
    { schoolId: sid, title: '96.4% Senior Secondary Board Result', description: 'Over 42 students achieved Distinction across Science, Commerce, and Arts streams.', category: 'Board Results', badgeText: 'ACADEMIC • 2026', date: new Date('2026-05-20'), imageMediaId: heroAsset?._id, imageUrl: heroUrl, isFeatured: false, order: 2 },
    { schoolId: sid, title: 'Model Digital Attendance Campus', description: 'Recognized for 100% online admissions, daily attendance tracking, and parent communication.', category: 'Digital Governance', badgeText: 'EXCELLENCE • 2026', date: new Date('2026-09-10'), imageMediaId: principalAsset?._id, imageUrl: principalUrl, isFeatured: false, order: 3 },
  ]);

  // 8. Navigation Items
  await NavigationItem.insertMany([
    { schoolId: sid, label: 'Home', path: '/', location: 'header', order: 1, isEnabled: true },
    { schoolId: sid, label: 'About', path: '/about', location: 'header', order: 2, isEnabled: true },
    { schoolId: sid, label: 'Principal', path: '/headmaster-message', location: 'header', order: 3, isEnabled: true },
    { schoolId: sid, label: 'Faculty', path: '/faculty', location: 'header', order: 4, isEnabled: true },
    { schoolId: sid, label: 'Facilities', path: '/classes-facilities', location: 'header', order: 5, isEnabled: true },
    { schoolId: sid, label: 'Gallery', path: '/gallery', location: 'header', order: 6, isEnabled: true },
    { schoolId: sid, label: 'Notices', path: '/notices', location: 'header', order: 7, isEnabled: true },
    { schoolId: sid, label: 'Calendar', path: '/calendar', location: 'header', order: 8, isEnabled: true },
    { schoolId: sid, label: 'Contact', path: '/contact', location: 'header', order: 9, isEnabled: true },
  ]);

  // 9. Contact Settings
  await ContactSettings.create({
    schoolId: sid,
    address: 'Sector 14, Vidya Nagar Road, Jaipur, Rajasthan – 302017',
    phone: '+91-141-250-0199',
    whatsapp: '+91-98290-00199',
    email: 'office@shikshasetu.edu',
    openingHours: 'Monday – Saturday, 8:00 AM – 2:30 PM',
    helplineText: 'Contact / Helpline',
    mapEmbedUrl: '',
    contactFormEnabled: true,
  });

  // 10. Footer Settings
  await FooterSettings.create({
    schoolId: sid,
    description:
      'Dedicated to accessible secondary education, transparent school governance, and nurturing responsible future citizens across Classes 9 to 12.',
    copyrightText: '© 2026 ShikshaSetu Model Senior Secondary School. All rights reserved.',
    disclaimerText: '',
    columns: [
      {
        heading: 'ABOUT & ACADEMICS',
        links: [
          { label: 'About School', path: '/about' },
          { label: "Principal's Message", path: '/headmaster-message' },
          { label: 'Faculty Directory', path: '/faculty' },
          { label: 'Classes & Facilities', path: '/classes-facilities' },
          { label: 'Photo Gallery', path: '/gallery' },
          { label: 'Academic Calendar', path: '/calendar' },
        ],
      },
      {
        heading: 'ADMISSIONS & PORTALS',
        links: [
          { label: 'Online Admission Form', path: '/online-admission' },
          { label: 'Admission Guidelines', path: '/admission-guidelines' },
          { label: 'Track Application', path: '/track-application' },
          { label: 'Digital Notice Board', path: '/notices' },
          { label: 'Role Login Portal', path: '/login' },
          { label: 'Contact School Office', path: '/contact' },
        ],
      },
    ],
    socialLinks: {
      facebook: 'https://facebook.com',
      instagram: 'https://instagram.com',
      youtube: 'https://youtube.com',
      linkedin: 'https://linkedin.com',
    },
  });

  console.log('✅ ShikshaSetu CMS seeded successfully with database-backed media assets!');
  await disconnectDB();
}

seedCms().catch((err) => {
  console.error('CMS seed failed:', err);
  process.exit(1);
});
