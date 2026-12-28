import { Router } from 'express';
import { authenticate, authorize, optionalAuth } from '../middleware/auth.js';
import { authLimiter, admissionPublicLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { uploadSingle, uploadSpreadsheet } from '../middleware/upload.js';
import {
  loginSchema,
  registerParentSchema,
  admissionSubmitSchema,
  admissionStatusSchema,
  attendanceMarkSchema,
  attendanceEditSchema,
  marksEntrySchema,
  noticeSchema,
  eventSchema,
} from '../validators/schemas.js';

import * as authCtrl from '../controllers/authController.js';
import * as pubCtrl from '../controllers/publicController.js';
import * as schoolCtrl from '../controllers/schoolController.js';
import * as acadCtrl from '../controllers/academicController.js';
import * as teacherCtrl from '../controllers/teacherController.js';
import * as studentCtrl from '../controllers/studentController.js';
import * as admCtrl from '../controllers/admissionController.js';
import * as docCtrl from '../controllers/documentController.js';
import * as attCtrl from '../controllers/attendanceController.js';
import * as examCtrl from '../controllers/examController.js';
import * as noticeCtrl from '../controllers/noticeController.js';
import * as eventCtrl from '../controllers/eventController.js';
import * as tcCtrl from '../controllers/tcController.js';
import * as feeCtrl from '../controllers/feeController.js';
import * as notifCtrl from '../controllers/notificationController.js';
import * as reportCtrl from '../controllers/reportController.js';
import * as auditCtrl from '../controllers/auditController.js';
import * as dashCtrl from '../controllers/dashboardController.js';
import * as cmsCtrl from '../controllers/cmsController.js';
import * as admSessionCtrl from '../controllers/admissionSessionController.js';
import * as popupCtrl from '../controllers/popupController.js';
import * as onlineTestCtrl from '../controllers/onlineTestController.js';
import * as phase1Ctrl from '../controllers/phase1Controller.js';
import * as phase2Ctrl from '../controllers/phase2Controller.js';
import * as welfareCtrl from '../controllers/welfareController.js';
import * as alumniCtrl from '../controllers/alumniController.js';
import * as opsCtrl from '../controllers/opsController.js';
import * as qbCtrl from '../controllers/questionBankController.js';
import * as qpCtrl from '../controllers/questionPaperController.js';
import * as dhCtrl from '../controllers/deleteHistoryController.js';
import * as vlCtrl from '../controllers/videoLectureController.js';
import * as vbCtrl from '../controllers/videoAndBackupController.js';
import * as libCtrl from '../controllers/libraryController.js';
import * as feeSysCtrl from '../controllers/feeSystemController.js';
import * as staffAccCtrl from '../controllers/staffAccountController.js';
import * as payrollCtrl from '../controllers/staffPayrollController.js';
import * as cashbookCtrl from '../controllers/cashbookController.js';
import * as promoCtrl from '../controllers/promotionController.js';
import { uploadCmsMedia } from '../config/cmsStorage.js';

const router = Router();

// Health check
router.get('/health', (_req, res) => {
  res.json({ success: true, status: 'ok', service: 'ShikshaSetu API', timestamp: new Date().toISOString() });
});

// Public Website Routes
router.get('/public/school', pubCtrl.getPublicSchoolInfo);
router.get('/public/faculty', pubCtrl.getPublicFaculty);
router.get('/public/notices', pubCtrl.getPublicNotices);
router.get('/public/events', pubCtrl.getPublicEvents);
router.get('/public/admissions/track', admissionPublicLimiter, pubCtrl.trackPublicApplication);
router.get('/public/admissions/verify/:token', admissionPublicLimiter, phase1Ctrl.verifyAdmissionByToken);
router.get('/public/admissions/receipt/:token/pdf', admissionPublicLimiter, phase1Ctrl.downloadPublicAdmissionReceiptPdf);
router.get('/public/students/verify/:token', admissionPublicLimiter, phase1Ctrl.verifyStudentByToken);
router.get('/public/alumni', alumniCtrl.getPublicAlumni);
router.get('/public/papers', qpCtrl.listPublicPapers);
router.get('/public/papers/:id/file', qpCtrl.servePublicPaperFile);
router.get('/public/videos', vlCtrl.listPublicVideos);
router.post('/public/videos/:id/view', vlCtrl.trackPublicVideoView);
router.get('/public/admission-window', admSessionCtrl.getPublicAdmissionWindow);
router.post('/public/admission-alerts', admissionPublicLimiter, admSessionCtrl.subscribeAdmissionAlert);
router.post('/public/contact', admissionPublicLimiter, pubCtrl.submitContactInquiry);

// Auth Routes
router.post('/auth/login', authLimiter, validate(loginSchema), authCtrl.login);
router.post('/auth/register-parent', authLimiter, validate(registerParentSchema), authCtrl.registerParent);
router.post('/auth/refresh', authCtrl.refresh);
router.post('/auth/logout', authCtrl.logout);
router.get('/auth/me', authenticate, authCtrl.me);
router.patch('/auth/preferences', authenticate, authCtrl.updatePreferences);
router.post('/auth/change-password', authenticate, authCtrl.changePassword);
router.post('/auth/forgot-password', authLimiter, authCtrl.forgotPassword);
router.post('/auth/reset-password', authLimiter, authCtrl.resetPassword);

// Dashboards
router.get('/dashboard/admin', authenticate, authorize('super_admin'), dashCtrl.getAdminDashboard);
router.get('/dashboard/teacher', authenticate, authorize('teacher'), dashCtrl.getTeacherDashboard);
router.get('/dashboard/parent', authenticate, authorize('parent'), dashCtrl.getParentDashboard);
router.get('/dashboard/student', authenticate, authorize('student'), dashCtrl.getStudentDashboard);

// School Profile & Settings
router.get('/school/settings', authenticate, schoolCtrl.getSchoolSettings);
router.put('/school/settings', authenticate, authorize('super_admin'), schoolCtrl.updateSchoolSettings);

// Academics (Sessions, Classes, Sections, Subjects, Promotion)
router.get('/academic/sessions', authenticate, acadCtrl.listSessions);
router.post('/academic/sessions', authenticate, authorize('super_admin'), acadCtrl.createSession);
router.put('/academic/sessions/:id', authenticate, authorize('super_admin'), acadCtrl.updateSession);

router.get('/academic/classes', authenticate, acadCtrl.listClasses);
router.post('/academic/classes', authenticate, authorize('super_admin'), acadCtrl.createClass);
router.put('/academic/classes/:id', authenticate, authorize('super_admin'), acadCtrl.updateClass);

router.get('/academic/sections', authenticate, acadCtrl.listSections);
router.post('/academic/sections', authenticate, authorize('super_admin'), acadCtrl.createSection);
router.put('/academic/sections/:id', authenticate, authorize('super_admin'), acadCtrl.updateSection);

router.get('/academic/subjects', authenticate, acadCtrl.listSubjects);
router.post('/academic/subjects', authenticate, authorize('super_admin'), acadCtrl.createSubject);
router.put('/academic/subjects/:id', authenticate, authorize('super_admin'), acadCtrl.updateSubject);

router.post('/academic/promote', authenticate, authorize('super_admin'), acadCtrl.promoteStudents);

// Teachers
router.get('/teachers/me/classes', authenticate, authorize('teacher'), teacherCtrl.getMyTeacherClasses);
router.get('/teachers', authenticate, authorize('super_admin'), teacherCtrl.listTeachers);
router.get('/teachers/:id', authenticate, authorize('super_admin'), teacherCtrl.getTeacher);
router.post('/teachers', authenticate, authorize('super_admin'), teacherCtrl.createTeacher);
router.put('/teachers/:id', authenticate, authorize('super_admin'), teacherCtrl.updateTeacher);
router.put('/teachers/:id/assignments', authenticate, authorize('super_admin'), teacherCtrl.updateTeacherAssignments);
router.delete('/teachers/:id', authenticate, authorize('super_admin'), dhCtrl.deleteTeacher);

// Students
router.get('/students/bulk/id-cards-pdf', authenticate, authorize('super_admin', 'teacher'), opsCtrl.downloadBulkStudentIdCardsPdf);
router.post('/students/auto-roll-numbers', authenticate, authorize('super_admin'), studentCtrl.autoAssignRollNumbers);
router.post('/students/credentials-slip-pdf', authenticate, authorize('super_admin'), studentCtrl.downloadCredentialsSlipPdf);
router.get('/students', authenticate, authorize('super_admin', 'teacher', 'parent', 'student'), studentCtrl.listStudents);
router.get('/students/:id', authenticate, authorize('super_admin', 'teacher', 'parent', 'student'), studentCtrl.getStudent);
router.get('/students/:id/pdf', authenticate, authorize('super_admin', 'teacher', 'parent', 'student'), studentCtrl.downloadStudentPdf);
router.post('/students', authenticate, authorize('super_admin', 'teacher'), studentCtrl.createStudent);
router.put('/students/:id', authenticate, authorize('super_admin', 'teacher'), studentCtrl.updateStudent);
router.delete('/students/:id', authenticate, authorize('super_admin'), dhCtrl.deleteStudent);

// Admissions (public submit supported via optionalAuth so parents can apply from public website OR logged-in portal)
router.post('/admissions', admissionPublicLimiter, optionalAuth, validate(admissionSubmitSchema), admCtrl.createAdmission);
router.get('/admissions', authenticate, authorize('super_admin', 'teacher', 'parent'), admCtrl.listAdmissions);
router.get('/admissions/:id', authenticate, authorize('super_admin', 'teacher', 'parent'), admCtrl.getAdmission);
router.put('/admissions/:id', authenticate, authorize('parent', 'super_admin'), admCtrl.updateAdmissionByParent);
router.patch('/admissions/:id/status', authenticate, authorize('super_admin'), validate(admissionStatusSchema), admCtrl.updateAdmissionStatus);
router.post('/admissions/:id/enroll', authenticate, authorize('super_admin'), admCtrl.enrollAdmission);
router.delete('/admissions/:id', authenticate, authorize('super_admin'), dhCtrl.deleteAdmission);
router.get('/admissions/:id/receipt-pdf', authenticate, authorize('super_admin', 'teacher', 'parent'), phase1Ctrl.downloadAdmissionReceiptPdf);
router.get('/students/:id/id-card-pdf', authenticate, authorize('super_admin', 'teacher', 'parent', 'student'), phase1Ctrl.downloadStudentIdCardPdf);
router.post('/students/:id/credentials', authenticate, authorize('super_admin'), studentCtrl.issueStudentCredentials);

// Phase 1: WhatsApp Click-to-Send Templates & Logs
router.get('/whatsapp/templates', authenticate, authorize('super_admin', 'teacher'), phase1Ctrl.listWhatsAppTemplates);
router.put('/whatsapp/templates/:eventKey', authenticate, authorize('super_admin'), phase1Ctrl.updateWhatsAppTemplate);
router.post('/whatsapp/build-link', authenticate, authorize('super_admin', 'teacher'), phase1Ctrl.buildWhatsAppLink);
router.patch('/whatsapp/logs/:id/opened', authenticate, authorize('super_admin', 'teacher'), phase1Ctrl.markWhatsAppOpened);
router.get('/whatsapp/logs', authenticate, authorize('super_admin'), phase1Ctrl.listWhatsAppLogs);
router.post('/whatsapp/broadcast-queue', authenticate, authorize('super_admin', 'teacher'), vbCtrl.buildWhatsAppBroadcastQueue);

// One-Click Full School Backup (Excel Multi-Sheet & JSON)
router.get('/backup/summary', authenticate, authorize('super_admin'), vbCtrl.getBackupSummary);
router.get('/backup/download', authenticate, authorize('super_admin'), vbCtrl.downloadFullBackup);

// Phase 2: Timetable Management
router.get('/timetables', authenticate, phase2Ctrl.getTimetables);
router.post('/timetables', authenticate, authorize('super_admin'), phase2Ctrl.upsertTimetable);
router.get('/timetables/:id/pdf', authenticate, phase2Ctrl.downloadTimetablePdf);
router.delete('/timetables/:id', authenticate, authorize('super_admin'), dhCtrl.deleteTimetable);

// Phase 2: Homework & Study Material Library
router.get('/study-materials', authenticate, phase2Ctrl.listStudyMaterials);
router.post('/study-materials', authenticate, authorize('super_admin', 'teacher'), uploadSingle, phase2Ctrl.createStudyMaterial);
router.delete('/study-materials/:id', authenticate, authorize('super_admin', 'teacher'), phase2Ctrl.deleteStudyMaterial);
router.post('/study-materials/:id/submit', authenticate, authorize('student'), uploadSingle, phase2Ctrl.submitAssignment);
router.get('/study-materials/:id/submissions', authenticate, authorize('super_admin', 'teacher'), phase2Ctrl.listSubmissionsForMaterial);
router.patch('/study-materials/submissions/:subId/grade', authenticate, authorize('super_admin', 'teacher'), phase2Ctrl.gradeSubmission);

// Phase 2: Leave Applications (with Attendance Auto-Sync)
router.get('/leaves', authenticate, phase2Ctrl.listLeaves);
router.post('/leaves', authenticate, authorize('parent', 'student', 'teacher'), phase2Ctrl.createLeave);
router.patch('/leaves/:id/decision', authenticate, authorize('super_admin', 'teacher', 'parent', 'student'), phase2Ctrl.decideLeave);
router.delete('/leaves/:id', authenticate, dhCtrl.deleteLeave);

// Phase 3: Government School Welfare & Distribution Management
router.get('/welfare', authenticate, authorize('super_admin', 'teacher'), welfareCtrl.getWelfareOverview);
router.post('/welfare/scholarships', authenticate, authorize('super_admin'), welfareCtrl.createScholarship);
router.put('/welfare/scholarships/:id', authenticate, authorize('super_admin'), welfareCtrl.updateScholarship);
router.delete('/welfare/scholarships/:id', authenticate, authorize('super_admin'), welfareCtrl.deleteScholarship);
router.post('/welfare/textbooks', authenticate, authorize('super_admin'), welfareCtrl.createTextbookStock);
router.post('/welfare/textbooks/:id/distribute', authenticate, authorize('super_admin'), welfareCtrl.distributeTextbook);
router.post('/welfare/uniforms', authenticate, authorize('super_admin'), welfareCtrl.createUniformStock);
router.post('/welfare/uniforms/:id/distribute', authenticate, authorize('super_admin'), welfareCtrl.distributeUniform);
router.post('/welfare/midday-meals', authenticate, authorize('super_admin'), welfareCtrl.upsertMidDayMeal);

// Phase 4: Alumni & Toppers Showcase (Admin CMS)
router.get('/cms/alumni', authenticate, authorize('super_admin'), alumniCtrl.listAdminAlumni);
router.post('/cms/alumni', authenticate, authorize('super_admin'), alumniCtrl.createAlumni);
router.put('/cms/alumni/:id', authenticate, authorize('super_admin'), alumniCtrl.updateAlumni);
router.delete('/cms/alumni/:id', authenticate, authorize('super_admin'), alumniCtrl.deleteAlumni);

// Seasonal Admission Session Management (Headmaster)
router.get('/admission-sessions', authenticate, authorize('super_admin'), admSessionCtrl.listAdmissionSessions);
router.post('/admission-sessions', authenticate, authorize('super_admin'), admSessionCtrl.createAdmissionSession);
router.put('/admission-sessions/:id', authenticate, authorize('super_admin'), admSessionCtrl.updateAdmissionSession);
router.patch('/admission-sessions/:id/override', authenticate, authorize('super_admin'), admSessionCtrl.overrideAdmissionSession);
router.patch('/admission-sessions/:id/extend', authenticate, authorize('super_admin'), admSessionCtrl.extendAdmissionSession);
router.delete('/admission-sessions/:id', authenticate, authorize('super_admin'), admSessionCtrl.deleteAdmissionSession);

// Documents (Secure private storage — never exposed publicly)
router.post('/documents/upload', optionalAuth, uploadSingle, docCtrl.uploadDocument);
router.get('/documents', authenticate, authorize('super_admin'), docCtrl.listPendingDocuments);
router.get('/documents/:id/download', authenticate, docCtrl.downloadDocument);
router.patch('/documents/:id/verify', authenticate, authorize('super_admin'), docCtrl.verifyDocument);
router.delete('/documents/:id', authenticate, authorize('super_admin'), docCtrl.deleteDocument);

// Attendance
router.post('/attendance', authenticate, authorize('super_admin', 'teacher'), validate(attendanceMarkSchema), attCtrl.markAttendance);
router.post('/attendance/qr-mark', authenticate, authorize('super_admin', 'teacher'), attCtrl.markQrAttendance);
router.patch('/attendance/:id', authenticate, authorize('super_admin', 'teacher'), validate(attendanceEditSchema), attCtrl.editAttendance);
router.get('/attendance/low-attendance', authenticate, authorize('super_admin', 'teacher'), opsCtrl.getLowAttendanceAlerts);
router.get('/attendance', authenticate, attCtrl.getAttendanceRecords);
router.get('/attendance/analytics', authenticate, authorize('super_admin', 'teacher'), attCtrl.getAttendanceAnalytics);

// Examinations, Marks & Results
router.get('/exams', authenticate, examCtrl.listExams);
router.post('/exams', authenticate, authorize('super_admin'), examCtrl.createExam);
router.delete('/exams/:id', authenticate, authorize('super_admin'), dhCtrl.deleteExam);
router.get('/exams/:examId/admit-cards/bulk-pdf', authenticate, authorize('super_admin', 'teacher'), opsCtrl.downloadBulkAdmitCardsPdf);
router.get('/exams/:examId/admit-card/:studentId/pdf', authenticate, opsCtrl.downloadSingleAdmitCardPdf);
router.get('/exams/:examId/seating-plan', authenticate, authorize('super_admin', 'teacher'), opsCtrl.getSeatingPlan);
router.post('/exams/:examId/seating-plan/generate', authenticate, authorize('super_admin'), opsCtrl.generateSeatingPlan);
router.get('/exams/:examId/seating-plan/pdf', authenticate, authorize('super_admin', 'teacher'), opsCtrl.downloadSeatingPlanPdf);
router.get('/exams/:examId/subjects', authenticate, authorize('super_admin', 'teacher'), examCtrl.getExamSubjects);
router.post('/exams/:examId/subjects', authenticate, authorize('super_admin'), examCtrl.addExamSubject);
router.get('/marks', authenticate, authorize('super_admin', 'teacher'), examCtrl.getMarksForSubject);
router.post('/marks', authenticate, authorize('super_admin', 'teacher'), validate(marksEntrySchema), examCtrl.saveMarks);
router.post('/exams/:examId/approve-marks', authenticate, authorize('super_admin'), examCtrl.approveExamMarks);
router.post('/exams/:examId/publish', authenticate, authorize('super_admin'), examCtrl.publishExamResults);
router.get('/results', authenticate, examCtrl.listResults);
router.get('/results/:resultId/pdf', authenticate, examCtrl.downloadReportCardPdf);

// Notices
router.get('/notices', authenticate, noticeCtrl.listNotices);
router.post('/notices', authenticate, authorize('super_admin', 'teacher'), uploadSingle, noticeCtrl.createNotice);
router.put('/notices/:id', authenticate, authorize('super_admin', 'teacher'), noticeCtrl.updateNotice);
router.delete('/notices/:id', authenticate, authorize('super_admin', 'teacher'), noticeCtrl.deleteNotice);
router.get('/notices/:id/attachment', authenticate, noticeCtrl.downloadNoticeAttachment);

// Calendar & Events
router.get('/events', authenticate, eventCtrl.listEvents);
router.post('/events', authenticate, authorize('super_admin'), validate(eventSchema), eventCtrl.createEvent);
router.put('/events/:id', authenticate, authorize('super_admin'), eventCtrl.updateEvent);
router.delete('/events/:id', authenticate, authorize('super_admin'), eventCtrl.deleteEvent);

// Transfer Certificates
router.get('/tcs', authenticate, tcCtrl.listTcs);
router.post('/tcs', authenticate, authorize('super_admin', 'parent'), tcCtrl.requestTc);
router.patch('/tcs/:id/status', authenticate, authorize('super_admin'), tcCtrl.updateTcStatus);
router.get('/tcs/:id/pdf', authenticate, tcCtrl.downloadTcPdf);
router.delete('/tcs/:id', authenticate, authorize('super_admin'), dhCtrl.deleteTc);

// Dedicated Staff Logins (Librarian & Fees Accountant — Super Admin ONLY)
router.get('/staff-accounts', authenticate, authorize('super_admin'), staffAccCtrl.listStaffAccounts);
router.post('/staff-accounts', authenticate, authorize('super_admin'), staffAccCtrl.createStaffAccount);
router.patch('/staff-accounts/:id/reset-password', authenticate, authorize('super_admin'), staffAccCtrl.resetStaffPassword);
router.patch('/staff-accounts/:id/toggle', authenticate, authorize('super_admin'), staffAccCtrl.toggleStaffAccount);
router.delete('/staff-accounts/:id', authenticate, authorize('super_admin'), staffAccCtrl.deleteStaffAccount);

// Full Library Management System (STRICT: Super Admin + Dedicated Librarian ID ONLY)
router.get('/library/overview', authenticate, authorize('super_admin', 'librarian'), libCtrl.getLibraryOverview);
router.get('/library/policy', authenticate, authorize('super_admin', 'librarian', 'student', 'parent'), libCtrl.getLibraryPolicy);
router.put('/library/policy', authenticate, authorize('super_admin', 'librarian'), libCtrl.updateLibraryPolicy);
router.get('/library/students-lookup', authenticate, authorize('super_admin', 'librarian'), libCtrl.lookupStudentsForLibrary);
router.get('/library/books', authenticate, authorize('super_admin', 'librarian', 'student', 'parent'), libCtrl.listBooks);
router.post('/library/books', authenticate, authorize('super_admin', 'librarian'), libCtrl.createBook);
router.put('/library/books/:id', authenticate, authorize('super_admin', 'librarian'), libCtrl.updateBook);
router.delete('/library/books/:id', authenticate, authorize('super_admin', 'librarian'), libCtrl.deleteBook);
router.get('/library/issues', authenticate, authorize('super_admin', 'librarian', 'student', 'parent'), libCtrl.listIssues);
router.post('/library/issues', authenticate, authorize('super_admin', 'librarian'), libCtrl.issueBook);
router.patch('/library/issues/:id/renew', authenticate, authorize('super_admin', 'librarian'), libCtrl.renewIssue);
router.patch('/library/issues/:id/return', authenticate, authorize('super_admin', 'librarian'), libCtrl.returnBook);
router.patch('/library/issues/:id/pay-fine', authenticate, authorize('super_admin', 'librarian'), libCtrl.markFinePaid);
router.get('/library/issues/:id/slip-pdf', authenticate, authorize('super_admin', 'librarian'), libCtrl.downloadLibrarySlipPdf);
router.delete('/library/issues/:id', authenticate, authorize('super_admin', 'librarian'), libCtrl.deleteIssueRecord);

// Full Fees Structure & Installment Payment System (STRICT: Super Admin + Dedicated Accountant ID ONLY)
router.get('/fee-system/structures', authenticate, authorize('super_admin', 'accountant'), feeSysCtrl.listFeeStructures);
router.post('/fee-system/structures', authenticate, authorize('super_admin', 'accountant'), feeSysCtrl.upsertFeeStructure);
router.put('/fee-system/structures/:id', authenticate, authorize('super_admin', 'accountant'), feeSysCtrl.updateFeeStructure);
router.delete('/fee-system/structures/:id', authenticate, authorize('super_admin', 'accountant'), feeSysCtrl.deleteFeeStructure);
router.post('/fee-system/structures/:id/generate-ledgers', authenticate, authorize('super_admin', 'accountant'), feeSysCtrl.generateClassLedgers);
router.get('/fee-system/ledgers', authenticate, authorize('super_admin', 'accountant', 'student', 'parent'), feeSysCtrl.listFeeLedgers);
router.get('/fee-system/transactions', authenticate, authorize('super_admin', 'accountant'), feeSysCtrl.listAllTransactions);
router.get('/fee-system/verify-payment/:code', authenticate, authorize('super_admin', 'accountant', 'librarian'), feeSysCtrl.verifyPaymentById);
router.get('/fee-system/export-excel', authenticate, authorize('super_admin', 'accountant'), feeSysCtrl.exportFeeReportExcel);
router.post('/fee-system/ledgers/:id/pay', authenticate, authorize('super_admin', 'accountant'), feeSysCtrl.recordInstallmentPayment);
router.patch('/fee-system/ledgers/:id/discount', authenticate, authorize('super_admin', 'accountant'), feeSysCtrl.updateLedgerDiscount);
router.delete('/fee-system/ledgers/:id/payments/:paymentId', authenticate, authorize('super_admin', 'accountant'), feeSysCtrl.reversePayment);
router.delete('/fee-system/ledgers/:id', authenticate, authorize('super_admin', 'accountant'), feeSysCtrl.deleteFeeLedger);
router.get('/fee-system/ledgers/:id/receipt/:paymentId/pdf', authenticate, authorize('super_admin', 'accountant', 'student', 'parent'), feeSysCtrl.downloadFeeReceiptPdf);

// Staff Attendance & Monthly Salary / Payroll (Super Admin + Accountant)
router.get('/staff-payroll/staff', authenticate, authorize('super_admin', 'accountant'), payrollCtrl.listStaffMembers);
router.patch('/staff-payroll/staff/:id', authenticate, authorize('super_admin', 'accountant'), payrollCtrl.updateStaffSalaryProfile);
router.get('/staff-payroll/attendance', authenticate, authorize('super_admin', 'accountant'), payrollCtrl.getStaffAttendance);
router.post('/staff-payroll/attendance', authenticate, authorize('super_admin', 'accountant'), payrollCtrl.markStaffAttendance);
router.get('/staff-payroll/payroll', authenticate, authorize('super_admin', 'accountant'), payrollCtrl.listPayroll);
router.post('/staff-payroll/payroll/generate', authenticate, authorize('super_admin', 'accountant'), payrollCtrl.generateMonthlyPayroll);
router.patch('/staff-payroll/payroll/:id', authenticate, authorize('super_admin', 'accountant'), payrollCtrl.updatePayrollItem);
router.patch('/staff-payroll/payroll/:id/pay', authenticate, authorize('super_admin', 'accountant'), payrollCtrl.markPayrollPaid);
router.delete('/staff-payroll/payroll/:id', authenticate, authorize('super_admin', 'accountant'), payrollCtrl.deletePayrollItem);
router.get('/staff-payroll/payroll/:id/slip-pdf', authenticate, authorize('super_admin', 'accountant'), payrollCtrl.downloadSalarySlipPdf);

// School Expenses & Income Cashbook / Balance Sheet (Super Admin + Accountant)
router.get('/cashbook', authenticate, authorize('super_admin', 'accountant'), cashbookCtrl.getCashbookSummary);
router.post('/cashbook', authenticate, authorize('super_admin', 'accountant'), cashbookCtrl.createCashbookEntry);
router.delete('/cashbook/:id', authenticate, authorize('super_admin', 'accountant'), cashbookCtrl.deleteCashbookEntry);
router.get('/cashbook/export-excel', authenticate, authorize('super_admin', 'accountant'), cashbookCtrl.exportCashbookExcel);
router.get('/cashbook/export-pdf', authenticate, authorize('super_admin', 'accountant'), cashbookCtrl.exportCashbookPdf);

// Auto Year-End Student Promotion Wizard with Rollback (Super Admin ONLY)
router.get('/promotions/preview', authenticate, authorize('super_admin'), promoCtrl.previewPromotion);
router.post('/promotions/execute', authenticate, authorize('super_admin'), promoCtrl.executePromotion);
router.get('/promotions/batches', authenticate, authorize('super_admin'), promoCtrl.listPromotionBatches);
router.post('/promotions/batches/:id/rollback', authenticate, authorize('super_admin'), promoCtrl.rollbackPromotionBatch);

// Optional Fee Module (Legacy)
router.get('/fees', authenticate, authorize('super_admin'), feeCtrl.listFees);
router.post('/fees', authenticate, authorize('super_admin'), feeCtrl.createFeeRecord);
router.post('/fees/:id/pay', authenticate, authorize('super_admin'), feeCtrl.recordFeePayment);

// Notifications
router.get('/notifications', authenticate, notifCtrl.listNotifications);
router.patch('/notifications/read-all', authenticate, notifCtrl.markAllRead);
router.patch('/notifications/:id/read', authenticate, notifCtrl.markRead);
router.delete('/notifications/:id', authenticate, notifCtrl.deleteNotification);
router.delete('/notifications', authenticate, notifCtrl.clearNotifications);

// Universal History / Audit Trail by Module or Record
router.get('/history', authenticate, authorize('super_admin'), dhCtrl.getEntityHistory);

// Reports (PDF & Excel)
router.get('/reports/:type/export', authenticate, authorize('super_admin', 'teacher'), reportCtrl.exportReport);

// Online Examinations & Test Portal
router.get('/online-tests', authenticate, onlineTestCtrl.listOnlineTests);

// Substitute / Proxy Teacher Management (Auto-linked with Approved Teacher Leaves & Timetable)
router.get('/substitutes/needed', authenticate, authorize('super_admin'), opsCtrl.getNeededSubstitutes);
router.get('/substitutes', authenticate, authorize('super_admin', 'teacher'), opsCtrl.listSubstitutes);
router.post('/substitutes', authenticate, authorize('super_admin'), opsCtrl.assignSubstitute);
router.delete('/substitutes/:id', authenticate, authorize('super_admin'), opsCtrl.deleteSubstitute);

// Bulk Excel/CSV Templates & Imports
router.get('/bulk/templates/:type', authenticate, authorize('super_admin', 'teacher'), opsCtrl.downloadBulkTemplate);
router.post('/bulk/import/students', authenticate, authorize('super_admin'), uploadSpreadsheet, opsCtrl.bulkImportStudents);
router.post('/bulk/import/teachers', authenticate, authorize('super_admin'), uploadSpreadsheet, opsCtrl.bulkImportTeachers);

// Reusable Question Bank & Bulk MCQ Import
router.get('/question-bank', authenticate, authorize('super_admin', 'teacher'), qbCtrl.listQuestions);
router.post('/question-bank', authenticate, authorize('super_admin', 'teacher'), qbCtrl.createQuestion);
router.put('/question-bank/:id', authenticate, authorize('super_admin', 'teacher'), qbCtrl.updateQuestion);
router.delete('/question-bank/:id', authenticate, authorize('super_admin', 'teacher'), qbCtrl.deleteQuestion);
router.post('/question-bank/random', authenticate, authorize('super_admin', 'teacher'), qbCtrl.pickRandomQuestions);
router.post('/question-bank/import', authenticate, authorize('super_admin', 'teacher'), uploadSpreadsheet, qbCtrl.bulkImportQuestions);

// PYQ & Model Question Papers Library
router.get('/papers', authenticate, qpCtrl.listPapers);
router.get('/papers/:id/file', authenticate, qpCtrl.serveAuthPaperFile);
router.post('/papers', authenticate, authorize('super_admin', 'teacher'), qpCtrl.uploadPaperFiles, qpCtrl.createPaper);
router.put('/papers/:id', authenticate, authorize('super_admin', 'teacher'), qpCtrl.uploadPaperFiles, qpCtrl.updatePaper);
router.delete('/papers/:id', authenticate, authorize('super_admin', 'teacher'), qpCtrl.deletePaper);

// Video Lectures / Study Channel Hub (YouTube Embeds — Zero Storage Cost)
router.get('/videos', authenticate, vlCtrl.listVideos);
router.post('/videos', authenticate, authorize('super_admin', 'teacher'), vlCtrl.createVideo);
router.put('/videos/:id', authenticate, authorize('super_admin', 'teacher'), vlCtrl.updateVideo);
router.delete('/videos/:id', authenticate, authorize('super_admin', 'teacher'), vlCtrl.deleteVideo);
router.get('/online-tests/my-results', authenticate, authorize('student', 'parent'), onlineTestCtrl.listMyPublishedResults);
router.post('/online-tests', authenticate, authorize('super_admin', 'teacher'), onlineTestCtrl.createOnlineTest);
router.put('/online-tests/:id', authenticate, authorize('super_admin', 'teacher'), onlineTestCtrl.updateOnlineTest);
router.delete('/online-tests/:id', authenticate, authorize('super_admin', 'teacher'), onlineTestCtrl.deleteOnlineTest);
router.post('/online-tests/:id/start', authenticate, authorize('student'), onlineTestCtrl.startTestAttempt);
router.put('/online-tests/attempts/:attemptId/save', authenticate, authorize('student'), onlineTestCtrl.saveAttemptAnswers);
router.post('/online-tests/attempts/:attemptId/submit', authenticate, authorize('student'), onlineTestCtrl.submitTestAttempt);
router.get('/online-tests/:id/attempts', authenticate, authorize('super_admin', 'teacher'), onlineTestCtrl.listTestAttempts);
router.patch('/online-tests/attempts/:attemptId/evaluate', authenticate, authorize('super_admin', 'teacher'), onlineTestCtrl.evaluateAttempt);
router.post('/online-tests/:id/publish-results', authenticate, authorize('super_admin', 'teacher'), onlineTestCtrl.publishTestResults);
router.get('/online-tests/attempts/:attemptId/pdf', authenticate, onlineTestCtrl.downloadAttemptPdf);

// Audit Logs
router.get('/audit-logs', authenticate, authorize('super_admin'), auditCtrl.listAuditLogs);

// Website CMS (Public read + Headmaster/Super Admin write)
router.get('/cms/public', cmsCtrl.getPublicCmsPayload);
router.get('/cms/notifications/active', popupCtrl.getActivePublicPopups);
router.get('/cms/popups', authenticate, authorize('super_admin'), popupCtrl.listAllPopups);
router.post('/cms/popups', authenticate, authorize('super_admin'), popupCtrl.createPopup);
router.put('/cms/popups/:id', authenticate, authorize('super_admin'), popupCtrl.updatePopup);
router.delete('/cms/popups/:id', authenticate, authorize('super_admin'), popupCtrl.deletePopup);
router.get('/cms/media/:id', cmsCtrl.serveCmsAsset);
router.get('/cms/overview', authenticate, authorize('super_admin'), cmsCtrl.getCmsOverview);
router.get('/cms/media', authenticate, authorize('super_admin'), cmsCtrl.listMediaAssets);
router.post('/cms/media', authenticate, authorize('super_admin'), uploadCmsMedia, cmsCtrl.uploadCmsAsset);
router.delete('/cms/media/:id', authenticate, authorize('super_admin'), cmsCtrl.deleteMediaAsset);

router.get('/cms/homepage', authenticate, authorize('super_admin'), cmsCtrl.homepageHandlers.get);
router.put('/cms/homepage', authenticate, authorize('super_admin'), cmsCtrl.homepageHandlers.upsert);
router.get('/cms/principal', authenticate, authorize('super_admin'), cmsCtrl.principalHandlers.get);
router.put('/cms/principal', authenticate, authorize('super_admin'), cmsCtrl.principalHandlers.upsert);
router.get('/cms/footer', authenticate, authorize('super_admin'), cmsCtrl.footerHandlers.get);
router.put('/cms/footer', authenticate, authorize('super_admin'), cmsCtrl.footerHandlers.upsert);
router.get('/cms/contact', authenticate, authorize('super_admin'), cmsCtrl.contactHandlers.get);
router.put('/cms/contact', authenticate, authorize('super_admin'), cmsCtrl.contactHandlers.upsert);

for (const [slug, h] of [
  ['banners', cmsCtrl.heroHandlers],
  ['facilities', cmsCtrl.facilityHandlers],
  ['faculty', cmsCtrl.facultyHandlers],
  ['gallery', cmsCtrl.galleryHandlers],
  ['achievements', cmsCtrl.achievementHandlers],
  ['navigation', cmsCtrl.navigationHandlers],
]) {
  router.get(`/cms/${slug}`, authenticate, authorize('super_admin'), h.list);
  router.post(`/cms/${slug}`, authenticate, authorize('super_admin'), h.create);
  router.put(`/cms/${slug}/:id`, authenticate, authorize('super_admin'), h.update);
  router.delete(`/cms/${slug}/:id`, authenticate, authorize('super_admin'), h.remove);
}

export default router;
