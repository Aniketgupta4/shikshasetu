import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectDB, disconnectDB } from '../config/db.js';
import {
  School,
  User,
  AcademicSession,
  ClassModel,
  Section,
  Subject,
  TeacherProfile,
  ParentProfile,
  Student,
  AdmissionApplication,
  StudentDocument,
  Attendance,
  Exam,
  ExamSubject,
  Marks,
  Result,
  OnlineTest,
  OnlineTestAttempt,
  Notice,
  SchoolEvent,
  PopupNotification,
  TransferCertificate,
  FeeRecord,
  Notification,
  AuditLog,
  FacultyMember,
  Facility,
  GalleryItem,
  SchoolAchievement,
  HeroBanner,
  HomepageContent,
  PrincipalProfile,
  NavigationItem,
  FooterSettings,
  ContactSettings,
  MediaAsset,
} from '../models/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PRIVATE_DIR = path.resolve(__dirname, '../../uploads/private');
const CMS_DIR = path.resolve(__dirname, '../../uploads/cms');

function clearDirContents(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir)) {
    if (entry === '.gitkeep') continue;
    fs.rmSync(path.join(dir, entry), { recursive: true, force: true });
  }
}

async function bootstrapProduction() {
  const adminEmail = (process.env.HEADMASTER_EMAIL || 'headmaster@shikshasetu.edu').toLowerCase();
  const adminPassword = process.env.HEADMASTER_PASSWORD || 'Admin@1234';
  const adminName = process.env.HEADMASTER_NAME || 'Headmaster';

  await connectDB();

  // Wipe all synthetic / demo records
  await Promise.all([
    Student.deleteMany({}),
    TeacherProfile.deleteMany({}),
    ParentProfile.deleteMany({}),
    AdmissionApplication.deleteMany({}),
    StudentDocument.deleteMany({}),
    Attendance.deleteMany({}),
    Exam.deleteMany({}),
    ExamSubject.deleteMany({}),
    Marks.deleteMany({}),
    Result.deleteMany({}),
    OnlineTest.deleteMany({}),
    OnlineTestAttempt.deleteMany({}),
    Notice.deleteMany({}),
    SchoolEvent.deleteMany({}),
    PopupNotification.deleteMany({}),
    TransferCertificate.deleteMany({}),
    FeeRecord.deleteMany({}),
    Notification.deleteMany({}),
    AuditLog.deleteMany({}),
    FacultyMember.deleteMany({}),
    Facility.deleteMany({}),
    GalleryItem.deleteMany({}),
    SchoolAchievement.deleteMany({}),
    HeroBanner.deleteMany({}),
    MediaAsset.deleteMany({}),
    Section.deleteMany({}),
    Subject.deleteMany({}),
    ClassModel.deleteMany({}),
    AcademicSession.deleteMany({}),
    User.deleteMany({}),
    School.deleteMany({}),
    HomepageContent.deleteMany({}),
    PrincipalProfile.deleteMany({}),
    NavigationItem.deleteMany({}),
    FooterSettings.deleteMany({}),
    ContactSettings.deleteMany({}),
  ]);

  clearDirContents(PRIVATE_DIR);
  clearDirContents(CMS_DIR);

  // Create clean blank School shell (customize via Headmaster > Website Management)
  const school = await School.create({
    name: 'ShikshaSetu School',
    code: 'SS-001',
    tagline: 'Quality Education & Transparent Administration',
    board: 'State Board of Secondary Education',
    affiliationNote: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    phone: '',
    email: adminEmail,
    establishedYear: new Date().getFullYear(),
    headmasterName: adminName,
    settings: {
      feeModuleEnabled: false,
      studentPortalEnabled: true,
      admissionsOpen: true,
      lowAttendanceThreshold: 75,
      passingPercentage: 33,
    },
    isActive: true,
  });

  // Base Academic Session + Classes 9–12 structure (empty rosters — zero fake students)
  await AcademicSession.create({
    schoolId: school._id,
    name: '2026-27',
    startDate: new Date('2026-04-01'),
    endDate: new Date('2027-03-31'),
    isCurrent: true,
    status: 'active',
  });

  await ClassModel.insertMany([
    { schoolId: school._id, name: 'Class 9', numericLevel: 9, streams: ['General'] },
    { schoolId: school._id, name: 'Class 10', numericLevel: 10, streams: ['General'] },
    { schoolId: school._id, name: 'Class 11', numericLevel: 11, streams: ['Science', 'Commerce', 'Arts'] },
    { schoolId: school._id, name: 'Class 12', numericLevel: 12, streams: ['Science', 'Commerce', 'Arts'] },
  ]);

  // Clean CMS Navigation shell + Empty Contact/Footer/Principal/Homepage shells
  await NavigationItem.insertMany([
    { schoolId: school._id, label: 'Home', path: '/', location: 'header', order: 1, isEnabled: true },
    { schoolId: school._id, label: 'About', path: '/about', location: 'header', order: 2, isEnabled: true },
    { schoolId: school._id, label: 'Principal', path: '/headmaster-message', location: 'header', order: 3, isEnabled: true },
    { schoolId: school._id, label: 'Faculty', path: '/faculty', location: 'header', order: 4, isEnabled: true },
    { schoolId: school._id, label: 'Facilities', path: '/classes-facilities', location: 'header', order: 5, isEnabled: true },
    { schoolId: school._id, label: 'Gallery', path: '/gallery', location: 'header', order: 6, isEnabled: true },
    { schoolId: school._id, label: 'Notices', path: '/notices', location: 'header', order: 7, isEnabled: true },
    { schoolId: school._id, label: 'Calendar', path: '/calendar', location: 'header', order: 8, isEnabled: true },
    { schoolId: school._id, label: 'Contact', path: '/contact', location: 'header', order: 9, isEnabled: true },
  ]);

  await HomepageContent.create({ schoolId: school._id });
  await PrincipalProfile.create({ schoolId: school._id, fullName: adminName, designation: 'Principal / Headmaster' });
  await ContactSettings.create({ schoolId: school._id, email: adminEmail });
  await FooterSettings.create({
    schoolId: school._id,
    copyrightText: `© ${new Date().getFullYear()} ShikshaSetu. All rights reserved.`,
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
        ],
      },
      {
        heading: 'ADMISSIONS & PORTALS',
        links: [
          { label: 'Online Admission', path: '/online-admission' },
          { label: 'Admission Guidelines', path: '/admission-guidelines' },
          { label: 'Track Application', path: '/track-application' },
          { label: 'Notice Board', path: '/notices' },
          { label: 'Portal Login', path: '/login' },
        ],
      },
    ],
    socialLinks: {},
    socialEnabled: { whatsapp: false, instagram: false, facebook: false, youtube: false, linkedin: false },
  });

  // Create ONLY the Headmaster / Super Admin account (force password change recommended after deploy!)
  const passwordHash = await User.hashPassword(adminPassword);
  await User.create({
    schoolId: school._id,
    name: adminName,
    email: adminEmail,
    passwordHash,
    role: 'super_admin',
    isActive: true,
    mustChangePassword: false,
  });

  console.log('✅ Production database cleaned & bootstrapped.');
  console.log(`   Headmaster Email: ${adminEmail}`);
  console.log('   All fake students, teachers, parents, admissions, marks, notices, galleries & uploads removed.');
  await disconnectDB();
}

bootstrapProduction().catch((err) => {
  console.error('Bootstrap failed:', err);
  process.exit(1);
});
