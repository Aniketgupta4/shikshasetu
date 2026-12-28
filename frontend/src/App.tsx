import React, { useLayoutEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  ClipboardList,
  Building2,
  CalendarCheck,
  BarChart3,
  BookOpenCheck,
  Award,
  Bell,
  Calendar,
  FileBadge2,
  FileSpreadsheet,
  ShieldCheck,
  Settings,
  UserCircle,
  FileCheck2,
  ClipboardEdit,
  PlusCircle,
  Search,
  Globe,
} from 'lucide-react';
import { AuthProvider, useAuth, getRoleHome } from './context/AuthContext';
import { CmsProvider } from './context/CmsContext';
import { LanguageProvider } from './i18n/LanguageContext';
import { ToastProvider } from './components/ui/Toast';
import { PublicLayout } from './components/layout/PublicLayout';
import { DashboardLayout, NavItem } from './components/layout/DashboardLayout';
import { SplashPreloader } from './components/ui/SplashPreloader';

// Public Pages (100% Dynamic from MongoDB CMS)
import { HomePage } from './pages/public/HomePage';
import {
  AboutPage,
  HeadmasterMessagePage,
  FacultyPage,
  ClassesFacilitiesPage,
  GalleryPage,
  AdmissionGuidelinesPage,
  PublicNoticesPage,
  PublicCalendarPage,
  ContactPage,
} from './pages/public/PublicInfoPages';
import { OnlineAdmissionPage } from './pages/public/OnlineAdmissionPage';
import { TrackApplicationPage } from './pages/public/TrackApplicationPage';
import { LoginPage } from './pages/public/LoginPage';
import { ForgotPasswordPage, ResetPasswordPage } from './pages/public/ForgotResetPasswordPages';
import { OnlineExamsPage } from './pages/shared/OnlineExamsPage';

// Admin ERP Pages
import { AdminOverview } from './pages/admin/AdminOverview';
import { AdmissionsPage } from './pages/admin/AdmissionsPage';
import { AdmissionSessionsPage } from './pages/admin/AdmissionSessionsPage';
import { AdminDocVerificationPage } from './pages/admin/AdminDocVerificationPage';
import { SubstitutesPage } from './pages/admin/SubstitutesPage';
import { QuestionBankPage } from './pages/shared/QuestionBankPage';
import { QuestionPapersPage } from './pages/public/QuestionPapersPage';
import { QuestionPapersManagePage } from './pages/shared/QuestionPapersManagePage';
import { VideoLecturesPage } from './pages/public/VideoLecturesPage';
import { VideoLecturesManagePage } from './pages/shared/VideoLecturesManagePage';
import { WhatsAppBroadcastPage } from './pages/shared/WhatsAppBroadcastPage';
import { BackupCenterPage } from './pages/admin/BackupCenterPage';
import { LibraryPage } from './pages/shared/LibraryPage';
import { FeesManagementPage } from './pages/shared/FeesManagementPage';
import { StaffPayrollPage } from './pages/shared/StaffPayrollPage';
import { CashbookPage } from './pages/shared/CashbookPage';
import { PromotionWizardPage } from './pages/admin/PromotionWizardPage';
import { StaffAccountsPage } from './pages/admin/StaffAccountsPage';
import { StudentsPage } from './pages/admin/StudentsPage';
import { TeachersPage } from './pages/admin/TeachersPage';
import { ClassesSectionsPage } from './pages/admin/ClassesSectionsPage';
import {
  TransferCertificatesPage,
  ReportsPage,
  AuditLogsPage,
  SettingsPage,
} from './pages/admin/AdminUtilityPages';

// Admin Website Management CMS Pages
import {
  CmsOverviewPage,
  CmsGeneralSettingsPage,
  CmsHomepageEditorPage,
  CmsPrincipalPage,
  CmsAboutEditorPage,
  CmsContactSettingsPage,
  CmsFooterSettingsPage,
} from './pages/admin/cms/CmsOverviewAndSingletons';
import {
  CmsBannersPage,
  CmsFacilitiesPage,
  CmsFacultyPage,
  CmsGalleryPage,
  CmsAchievementsPage,
  CmsNavigationPage,
} from './pages/admin/cms/CmsCollections';
import { CmsPopupsPage, CmsSocialMediaPage } from './pages/admin/cms/CmsPopupsAndSocialPages';
import { CmsAlumniPage } from './pages/admin/cms/CmsAlumniPage';
import { WhatsAppSettingsPage } from './pages/admin/WhatsAppSettingsPage';
import { WelfarePage } from './pages/admin/WelfarePage';
import { AlumniPage } from './pages/public/AlumniPage';
import { TimetablePage } from './pages/shared/TimetablePage';
import { StudyMaterialsPage } from './pages/shared/StudyMaterialsPage';
import { LeaveApplicationsPage } from './pages/shared/LeaveApplicationsPage';

// Shared Modules
import { AttendancePage } from './pages/shared/AttendancePage';
import { AttendanceAnalyticsPage } from './pages/shared/AttendanceAnalyticsPage';
import { ExamsResultsPage } from './pages/shared/ExamsResultsPage';
import { NoticesManagePage, CalendarManagePage } from './pages/shared/NoticesCalendarPages';

// Teacher Pages
import {
  TeacherOverview,
  TeacherMyClassesPage,
  TeacherProfilePage,
} from './pages/teacher/TeacherPages';

// Parent & Student Pages
import {
  ParentOverview,
  ParentApplicationsPage,
  FamilyChildProfilePage,
  FamilyAttendancePage,
  FamilyResultsPage,
  StudentOverview,
} from './pages/family/FamilyPages';

const ProtectedRoute: React.FC<{ roles: string[]; children: React.ReactNode }> = ({ roles, children }) => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white text-orange-600 font-bold">
        Loading ShikshaSetu Portal...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) return <Navigate to={getRoleHome(user.role)} replace />;
  return <>{children}</>;
};

const adminNav: NavItem[] = [
  { to: '/admin', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" />, end: true },
  {
    label: 'Website Management',
    icon: <Globe className="w-4 h-4" />,
    children: [
      { to: '/admin/cms', label: 'Website Overview' },
      { to: '/admin/cms/settings', label: 'General Settings' },
      { to: '/admin/cms/homepage', label: 'Homepage Editor' },
      { to: '/admin/cms/banners', label: 'Hero Banners' },
      { to: '/admin/cms/principal', label: 'Principal Profile' },
      { to: '/admin/cms/faculty', label: 'Faculty Management' },
      { to: '/admin/cms/about', label: 'About School Editor' },
      { to: '/admin/cms/facilities', label: 'Facilities Management' },
      { to: '/admin/cms/gallery', label: 'Photo Gallery' },
      { to: '/admin/notices', label: 'Notice Board Management' },
      { to: '/admin/cms/popups', label: 'Popup Notifications' },
      { to: '/admin/cms/achievements', label: 'Achievements' },
      { to: '/admin/cms/alumni', label: 'Alumni & Toppers' },
      { to: '/admin/cms/contact', label: 'Contact Settings' },
      { to: '/admin/cms/social', label: 'Social Media Settings' },
      { to: '/admin/cms/navigation', label: 'Navigation Menu' },
      { to: '/admin/cms/footer', label: 'Footer Management' },
    ],
  },
  { to: '/admin/admission-sessions', label: 'Admission Sessions', icon: <Calendar className="w-4 h-4" /> },
  { to: '/admin/admissions', label: 'Admissions', icon: <ClipboardList className="w-4 h-4" /> },
  { to: '/admin/documents', label: 'Document Verification', icon: <FileCheck2 className="w-4 h-4" /> },
  { to: '/admin/students', label: 'Student Management', icon: <Users className="w-4 h-4" /> },
  { to: '/admin/teachers', label: 'Teacher Management', icon: <GraduationCap className="w-4 h-4" /> },
  { to: '/admin/classes', label: 'Classes & Sections', icon: <Building2 className="w-4 h-4" /> },
  { to: '/admin/timetable', label: 'Timetable', icon: <Calendar className="w-4 h-4" /> },
  { to: '/admin/substitutes', label: 'Proxy / Substitutes', icon: <Users className="w-4 h-4" /> },
  { to: '/admin/study-materials', label: 'Homework & Materials', icon: <BookOpenCheck className="w-4 h-4" /> },
  { to: '/admin/leaves', label: 'Leave Applications', icon: <FileCheck2 className="w-4 h-4" /> },
  { to: '/admin/welfare', label: 'Welfare & Distribution', icon: <Award className="w-4 h-4" /> },
  { to: '/admin/library', label: 'Library Management', icon: <BookOpenCheck className="w-4 h-4" /> },
  { to: '/admin/fees', label: 'Fees & Installments', icon: <FileSpreadsheet className="w-4 h-4" /> },
  { to: '/admin/staff-payroll', label: 'Staff & Payroll', icon: <GraduationCap className="w-4 h-4" /> },
  { to: '/admin/cashbook', label: 'Cashbook / Balance Sheet', icon: <BarChart3 className="w-4 h-4" /> },
  { to: '/admin/promotions', label: 'Year-End Promotions', icon: <Award className="w-4 h-4" /> },
  { to: '/admin/staff-accounts', label: 'Staff Logins', icon: <ShieldCheck className="w-4 h-4" /> },
  { to: '/admin/whatsapp-templates', label: 'WhatsApp Templates', icon: <ClipboardList className="w-4 h-4" /> },
  { to: '/admin/whatsapp-broadcast', label: 'WhatsApp Broadcast', icon: <Bell className="w-4 h-4" /> },
  { to: '/admin/attendance', label: 'Attendance', icon: <CalendarCheck className="w-4 h-4" /> },
  { to: '/admin/attendance-analytics', label: 'Attendance Analytics', icon: <BarChart3 className="w-4 h-4" /> },
  { to: '/admin/exams', label: 'Examinations', icon: <BookOpenCheck className="w-4 h-4" /> },
  { to: '/admin/online-exams', label: 'Online Examinations', icon: <ClipboardEdit className="w-4 h-4" /> },
  { to: '/admin/question-bank', label: 'Question Bank', icon: <BookOpenCheck className="w-4 h-4" /> },
  { to: '/admin/papers', label: 'PYQ & Papers', icon: <FileCheck2 className="w-4 h-4" /> },
  { to: '/admin/videos', label: 'Video Lectures', icon: <Globe className="w-4 h-4" /> },
  { to: '/admin/results', label: 'Results', icon: <Award className="w-4 h-4" /> },
  { to: '/admin/calendar', label: 'School Calendar', icon: <Calendar className="w-4 h-4" /> },
  { to: '/admin/tcs', label: 'Transfer Certificates', icon: <FileBadge2 className="w-4 h-4" /> },
  { to: '/admin/reports', label: 'Reports', icon: <FileSpreadsheet className="w-4 h-4" /> },
  { to: '/admin/backup', label: 'School Backup', icon: <FileBadge2 className="w-4 h-4" /> },
  { to: '/admin/audit-logs', label: 'Audit Logs', icon: <ShieldCheck className="w-4 h-4" /> },
  { to: '/admin/settings', label: 'ERP Settings', icon: <Settings className="w-4 h-4" /> },
];

const teacherNav: NavItem[] = [
  { to: '/teacher', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" />, end: true },
  { to: '/teacher/classes', label: 'My Classes', icon: <Building2 className="w-4 h-4" /> },
  { to: '/teacher/timetable', label: 'Timetable', icon: <Calendar className="w-4 h-4" /> },
  { to: '/teacher/substitutes', label: 'Proxy Duties', icon: <Users className="w-4 h-4" /> },
  { to: '/teacher/study-materials', label: 'Homework & Materials', icon: <BookOpenCheck className="w-4 h-4" /> },
  { to: '/teacher/leaves', label: 'Leave Applications', icon: <FileCheck2 className="w-4 h-4" /> },
  { to: '/teacher/students', label: 'My Students', icon: <Users className="w-4 h-4" /> },
  { to: '/teacher/attendance', label: 'Attendance', icon: <CalendarCheck className="w-4 h-4" /> },
  { to: '/teacher/attendance-analytics', label: 'Attendance Analytics', icon: <BarChart3 className="w-4 h-4" /> },
  { to: '/teacher/exams', label: 'Examinations', icon: <BookOpenCheck className="w-4 h-4" /> },
  { to: '/teacher/online-exams', label: 'Online Examinations', icon: <ClipboardEdit className="w-4 h-4" /> },
  { to: '/teacher/question-bank', label: 'Question Bank', icon: <BookOpenCheck className="w-4 h-4" /> },
  { to: '/teacher/papers', label: 'PYQ & Papers', icon: <FileCheck2 className="w-4 h-4" /> },
  { to: '/teacher/videos', label: 'Video Lectures', icon: <Globe className="w-4 h-4" /> },
  { to: '/teacher/whatsapp-broadcast', label: 'WhatsApp Broadcast', icon: <Bell className="w-4 h-4" /> },
  { to: '/teacher/marks', label: 'Marks Entry', icon: <ClipboardEdit className="w-4 h-4" /> },
  { to: '/teacher/notices', label: 'Class Notices', icon: <Bell className="w-4 h-4" /> },
  { to: '/teacher/calendar', label: 'School Calendar', icon: <Calendar className="w-4 h-4" /> },
  { to: '/teacher/profile', label: 'My Profile', icon: <UserCircle className="w-4 h-4" /> },
];

const parentNav: NavItem[] = [
  { to: '/parent', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" />, end: true },
  { to: '/parent/new-admission', label: 'New Admission', icon: <PlusCircle className="w-4 h-4" /> },
  { to: '/parent/applications', label: 'My Applications', icon: <ClipboardList className="w-4 h-4" /> },
  { to: '/parent/track', label: 'Application Tracking', icon: <Search className="w-4 h-4" /> },
  { to: '/parent/child-profile', label: "My Child's Profile", icon: <Users className="w-4 h-4" /> },
  { to: '/parent/timetable', label: 'Timetable', icon: <Calendar className="w-4 h-4" /> },
  { to: '/parent/study-materials', label: 'Homework & Materials', icon: <BookOpenCheck className="w-4 h-4" /> },
  { to: '/parent/library', label: 'Library', icon: <BookOpenCheck className="w-4 h-4" /> },
  { to: '/parent/fees', label: 'Fees & Payments', icon: <FileSpreadsheet className="w-4 h-4" /> },
  { to: '/parent/leaves', label: 'Leave Applications', icon: <FileCheck2 className="w-4 h-4" /> },
  { to: '/parent/attendance', label: 'Attendance', icon: <CalendarCheck className="w-4 h-4" /> },
  { to: '/parent/online-exams', label: 'Online Examinations', icon: <ClipboardEdit className="w-4 h-4" /> },
  { to: '/parent/papers', label: 'PYQ & Papers', icon: <FileCheck2 className="w-4 h-4" /> },
  { to: '/parent/videos', label: 'Video Lectures', icon: <Globe className="w-4 h-4" /> },
  { to: '/parent/results', label: 'Results & Report Cards', icon: <Award className="w-4 h-4" /> },
  { to: '/parent/notices', label: 'Notices', icon: <Bell className="w-4 h-4" /> },
  { to: '/parent/calendar', label: 'School Calendar', icon: <Calendar className="w-4 h-4" /> },
];

const studentNav: NavItem[] = [
  { to: '/student', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" />, end: true },
  { to: '/student/profile', label: 'My Profile', icon: <UserCircle className="w-4 h-4" /> },
  { to: '/student/timetable', label: 'Timetable', icon: <Calendar className="w-4 h-4" /> },
  { to: '/student/study-materials', label: 'Homework & Materials', icon: <BookOpenCheck className="w-4 h-4" /> },
  { to: '/student/library', label: 'Library', icon: <BookOpenCheck className="w-4 h-4" /> },
  { to: '/student/fees', label: 'Fees & Payments', icon: <FileSpreadsheet className="w-4 h-4" /> },
  { to: '/student/leaves', label: 'Leave Applications', icon: <FileCheck2 className="w-4 h-4" /> },
  { to: '/student/attendance', label: 'Attendance', icon: <CalendarCheck className="w-4 h-4" /> },
  { to: '/student/online-exams', label: 'Online Examinations', icon: <ClipboardEdit className="w-4 h-4" /> },
  { to: '/student/papers', label: 'PYQ & Papers', icon: <FileCheck2 className="w-4 h-4" /> },
  { to: '/student/videos', label: 'Video Lectures', icon: <Globe className="w-4 h-4" /> },
  { to: '/student/results', label: 'Results & Report Cards', icon: <Award className="w-4 h-4" /> },
  { to: '/student/notices', label: 'Notice Board', icon: <Bell className="w-4 h-4" /> },
  { to: '/student/calendar', label: 'School Calendar', icon: <Calendar className="w-4 h-4" /> },
];

const ScrollToTop: React.FC = () => {
  const { pathname, hash } = useLocation();

  useLayoutEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    const mainEl = document.querySelector('main');
    if (mainEl) mainEl.scrollTop = 0;
  }, [pathname, hash]);

  return null;
};

const libraryNav: NavItem[] = [
  { to: '/library-portal', label: 'Library Management', icon: <BookOpenCheck className="w-4 h-4" />, end: true },
];

const feesNav: NavItem[] = [
  { to: '/fees-portal', label: 'Fees & Installments', icon: <FileSpreadsheet className="w-4 h-4" />, end: true },
  { to: '/fees-portal/staff-payroll', label: 'Staff & Payroll', icon: <GraduationCap className="w-4 h-4" /> },
  { to: '/fees-portal/cashbook', label: 'Cashbook / Balance Sheet', icon: <BarChart3 className="w-4 h-4" /> },
];

export default function App() {
  return (
    <LanguageProvider>
      <ToastProvider>
        <AuthProvider>
          <CmsProvider>
            <SplashPreloader />
            <BrowserRouter>
              <ScrollToTop />
              <Routes>
                {/* Dynamic Public Website */}
                <Route element={<PublicLayout />}>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/about" element={<AboutPage />} />
                  <Route path="/headmaster-message" element={<HeadmasterMessagePage />} />
                  <Route path="/faculty" element={<FacultyPage />} />
                  <Route path="/classes-facilities" element={<ClassesFacilitiesPage />} />
                  <Route path="/gallery" element={<GalleryPage />} />
                  <Route path="/alumni" element={<AlumniPage />} />
                  <Route path="/papers" element={<QuestionPapersPage />} />
                  <Route path="/videos" element={<VideoLecturesPage />} />
                  <Route path="/admission-guidelines" element={<AdmissionGuidelinesPage />} />
                  <Route path="/online-admission" element={<OnlineAdmissionPage />} />
                  <Route path="/track-application" element={<TrackApplicationPage />} />
                  <Route path="/notices" element={<PublicNoticesPage />} />
                  <Route path="/calendar" element={<PublicCalendarPage />} />
                  <Route path="/contact" element={<ContactPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/reset-password" element={<ResetPasswordPage />} />
                </Route>

                {/* Headmaster / Super Admin ERP + CMS */}
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute roles={['super_admin']}>
                      <DashboardLayout title="Headmaster Admin & Website CMS" roleLabel="Super Admin" navItems={adminNav} />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<AdminOverview />} />
                  <Route path="cms" element={<CmsOverviewPage />} />
                  <Route path="cms/settings" element={<CmsGeneralSettingsPage />} />
                  <Route path="cms/homepage" element={<CmsHomepageEditorPage />} />
                  <Route path="cms/banners" element={<CmsBannersPage />} />
                  <Route path="cms/principal" element={<CmsPrincipalPage />} />
                  <Route path="cms/faculty" element={<CmsFacultyPage />} />
                  <Route path="cms/about" element={<CmsAboutEditorPage />} />
                  <Route path="cms/facilities" element={<CmsFacilitiesPage />} />
                  <Route path="cms/gallery" element={<CmsGalleryPage />} />
                  <Route path="cms/achievements" element={<CmsAchievementsPage />} />
                  <Route path="cms/alumni" element={<CmsAlumniPage />} />
                  <Route path="cms/contact" element={<CmsContactSettingsPage />} />
                  <Route path="cms/popups" element={<CmsPopupsPage />} />
                  <Route path="cms/social" element={<CmsSocialMediaPage />} />
                  <Route path="cms/navigation" element={<CmsNavigationPage />} />
                  <Route path="cms/footer" element={<CmsFooterSettingsPage />} />

                  <Route path="teachers" element={<TeachersPage />} />
                  <Route path="students" element={<StudentsPage />} />
                  <Route path="admission-sessions" element={<AdmissionSessionsPage />} />
                  <Route path="admissions" element={<AdmissionsPage />} />
                  <Route path="admissions/:id" element={<AdmissionsPage />} />
                  <Route path="documents" element={<AdminDocVerificationPage />} />
                  <Route path="classes" element={<ClassesSectionsPage />} />
                  <Route path="timetable" element={<TimetablePage />} />
                  <Route path="substitutes" element={<SubstitutesPage />} />
                  <Route path="study-materials" element={<StudyMaterialsPage />} />
                  <Route path="leaves" element={<LeaveApplicationsPage />} />
                  <Route path="welfare" element={<WelfarePage />} />
                  <Route path="library" element={<LibraryPage />} />
                  <Route path="fees" element={<FeesManagementPage />} />
                  <Route path="staff-payroll" element={<StaffPayrollPage />} />
                  <Route path="cashbook" element={<CashbookPage />} />
                  <Route path="promotions" element={<PromotionWizardPage />} />
                  <Route path="staff-accounts" element={<StaffAccountsPage />} />
                  <Route path="whatsapp-templates" element={<WhatsAppSettingsPage />} />
                  <Route path="whatsapp-broadcast" element={<WhatsAppBroadcastPage />} />
                  <Route path="backup" element={<BackupCenterPage />} />
                  <Route path="attendance" element={<AttendancePage />} />
                  <Route path="attendance-analytics" element={<AttendanceAnalyticsPage />} />
                  <Route path="exams" element={<ExamsResultsPage initialTab="exams" />} />
                  <Route path="online-exams" element={<OnlineExamsPage />} />
                  <Route path="question-bank" element={<QuestionBankPage />} />
                  <Route path="papers" element={<QuestionPapersManagePage />} />
                  <Route path="videos" element={<VideoLecturesManagePage />} />
                  <Route path="results" element={<ExamsResultsPage initialTab="results" />} />
                  <Route path="notices" element={<NoticesManagePage />} />
                  <Route path="calendar" element={<CalendarManagePage />} />
                  <Route path="tcs" element={<TransferCertificatesPage />} />
                  <Route path="reports" element={<ReportsPage />} />
                  <Route path="audit-logs" element={<AuditLogsPage />} />
                  <Route path="settings" element={<SettingsPage />} />
                </Route>

                {/* Teacher Portal */}
                <Route
                  path="/teacher"
                  element={
                    <ProtectedRoute roles={['teacher']}>
                      <DashboardLayout title="Teacher Academic Portal" roleLabel="Faculty" navItems={teacherNav} />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<TeacherOverview />} />
                  <Route path="classes" element={<TeacherMyClassesPage />} />
                  <Route path="timetable" element={<TimetablePage />} />
                  <Route path="substitutes" element={<SubstitutesPage />} />
                  <Route path="study-materials" element={<StudyMaterialsPage />} />
                  <Route path="leaves" element={<LeaveApplicationsPage />} />
                  <Route path="students" element={<StudentsPage />} />
                  <Route path="attendance" element={<AttendancePage />} />
                  <Route path="attendance-analytics" element={<AttendanceAnalyticsPage />} />
                  <Route path="exams" element={<ExamsResultsPage initialTab="exams" />} />
                  <Route path="online-exams" element={<OnlineExamsPage />} />
                  <Route path="question-bank" element={<QuestionBankPage />} />
                  <Route path="papers" element={<QuestionPapersManagePage />} />
                  <Route path="videos" element={<VideoLecturesManagePage />} />
                  <Route path="whatsapp-broadcast" element={<WhatsAppBroadcastPage />} />
                  <Route path="marks" element={<ExamsResultsPage initialTab="marks" />} />
                  <Route path="notices" element={<NoticesManagePage />} />
                  <Route path="calendar" element={<CalendarManagePage />} />
                  <Route path="profile" element={<TeacherProfilePage />} />
                </Route>

                {/* Parent Portal */}
                <Route
                  path="/parent"
                  element={
                    <ProtectedRoute roles={['parent']}>
                      <DashboardLayout title="Parent & Guardian Portal" roleLabel="Parent" navItems={parentNav} />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<ParentOverview />} />
                  <Route path="new-admission" element={<OnlineAdmissionPage embedded />} />
                  <Route path="applications" element={<ParentApplicationsPage />} />
                  <Route path="track" element={<TrackApplicationPage />} />
                  <Route path="child-profile" element={<FamilyChildProfilePage />} />
                  <Route path="timetable" element={<TimetablePage />} />
                  <Route path="study-materials" element={<StudyMaterialsPage />} />
                  <Route path="library" element={<LibraryPage />} />
                  <Route path="leaves" element={<LeaveApplicationsPage />} />
                  <Route path="attendance" element={<FamilyAttendancePage />} />
                  <Route path="online-exams" element={<OnlineExamsPage />} />
                  <Route path="papers" element={<QuestionPapersPage authenticated />} />
                  <Route path="videos" element={<VideoLecturesPage authenticated />} />
                  <Route path="results" element={<FamilyResultsPage />} />
                  <Route path="fees" element={<FeesManagementPage />} />
                  <Route path="notices" element={<NoticesManagePage />} />
                  <Route path="calendar" element={<CalendarManagePage />} />
                </Route>

                {/* Student Portal */}
                <Route
                  path="/student"
                  element={
                    <ProtectedRoute roles={['student']}>
                      <DashboardLayout title="Student Portal" roleLabel="Student" navItems={studentNav} />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<StudentOverview />} />
                  <Route path="profile" element={<FamilyChildProfilePage />} />
                  <Route path="timetable" element={<TimetablePage />} />
                  <Route path="study-materials" element={<StudyMaterialsPage />} />
                  <Route path="library" element={<LibraryPage />} />
                  <Route path="leaves" element={<LeaveApplicationsPage />} />
                  <Route path="attendance" element={<FamilyAttendancePage />} />
                  <Route path="online-exams" element={<OnlineExamsPage />} />
                  <Route path="papers" element={<QuestionPapersPage authenticated />} />
                  <Route path="videos" element={<VideoLecturesPage authenticated />} />
                  <Route path="results" element={<FamilyResultsPage />} />
                  <Route path="fees" element={<FeesManagementPage />} />
                  <Route path="notices" element={<NoticesManagePage />} />
                  <Route path="calendar" element={<CalendarManagePage />} />
                </Route>

                {/* Isolated Dedicated Librarian Portal */}
                <Route
                  path="/library-portal"
                  element={
                    <ProtectedRoute roles={['librarian', 'super_admin']}>
                      <DashboardLayout title="Library Management Portal" roleLabel="Librarian" navItems={libraryNav} />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<LibraryPage />} />
                </Route>

                {/* Isolated Dedicated Fees & Accounts Portal */}
                <Route
                  path="/fees-portal"
                  element={
                    <ProtectedRoute roles={['accountant', 'super_admin']}>
                      <DashboardLayout title="Fees & Accounts Portal" roleLabel="Accountant" navItems={feesNav} />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<FeesManagementPage />} />
                  <Route path="staff-payroll" element={<StaffPayrollPage />} />
                  <Route path="cashbook" element={<CashbookPage />} />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </CmsProvider>
        </AuthProvider>
      </ToastProvider>
    </LanguageProvider>
  );
}
