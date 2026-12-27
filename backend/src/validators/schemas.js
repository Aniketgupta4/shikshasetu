import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const registerParentSchema = z.object({
  name: z.string().min(2, 'Full name is required').max(120),
  email: z.string().email('Valid email is required'),
  phone: z.string().min(10, 'Valid 10-digit mobile number required').max(15),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  relationship: z.enum(['Father', 'Mother', 'Guardian']).optional(),
  address: z.string().optional(),
  consentAccepted: z.boolean().refine((v) => v === true, 'Parental privacy consent is required'),
});

export const admissionSubmitSchema = z.object({
  sessionId: z.string().min(1, 'Academic session is required'),
  requestedClassId: z.string().min(1, 'Class is required'),
  stream: z.string().optional(),
  studentName: z.string().min(2, 'Student full name is required'),
  dateOfBirth: z.string().min(1, 'Date of birth is required'),
  gender: z.enum(['Male', 'Female', 'Other']),
  category: z.enum(['General', 'OBC', 'SC', 'ST', 'EWS', 'Other']).optional(),
  fatherName: z.string().min(2, "Father's name is required"),
  motherName: z.string().min(2, "Mother's name is required"),
  guardianName: z.string().optional(),
  mobileNumber: z.string().min(10, 'Valid mobile number required').max(15),
  email: z.string().email('Valid email required').or(z.literal('')).optional(),
  address: z.string().min(5, 'Complete address is required'),
  previousSchool: z.string().min(2, 'Previous school name is required'),
  previousClass: z.string().min(1, 'Previous class is required'),
  previousExamDetails: z.string().optional(),
  previousPercentage: z.preprocess(
    (v) => (v === '' || v === null || v === undefined ? undefined : Number(v)),
    z.number().min(0).max(100).optional()
  ),
  parentConsent: z.boolean().default(true),
  status: z.enum(['Draft', 'Submitted']).optional(),
});

export const admissionStatusSchema = z.object({
  status: z.enum(['Under Review', 'Documents Pending', 'Correction Requested', 'Approved', 'Rejected']),
  remarks: z.string().optional(),
  correctionMessage: z.string().optional(),
});

export const attendanceMarkSchema = z.object({
  classId: z.string().min(1),
  sectionId: z.string().min(1),
  sessionId: z.string().min(1),
  subjectId: z.string().nullable().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  records: z.array(
    z.object({
      studentId: z.string().min(1),
      status: z.enum(['Present', 'Absent', 'Leave']),
      remarks: z.string().optional(),
    })
  ).min(1, 'At least one attendance record required'),
});

export const attendanceEditSchema = z.object({
  status: z.enum(['Present', 'Absent', 'Leave']),
  reason: z.string().min(5, 'Mandatory reason (at least 5 characters) is required for editing attendance'),
  remarks: z.string().optional(),
});

export const marksEntrySchema = z.object({
  examId: z.string().min(1),
  examSubjectId: z.string().min(1),
  sectionId: z.string().min(1),
  submitForVerification: z.boolean().optional(),
  entries: z.array(
    z.object({
      studentId: z.string().min(1),
      marksObtained: z.number().min(0),
      isAbsent: z.boolean().optional(),
      remarks: z.string().optional(),
    })
  ).min(1),
});

export const noticeSchema = z.object({
  title: z.string().min(3, 'Title is required'),
  titleHi: z.string().optional(),
  content: z.string().min(5, 'Content is required'),
  contentHi: z.string().optional(),
  category: z.enum([
    'General Announcement',
    'Admission Notice',
    'Examination Notice',
    'Holiday Notice',
    'Result Announcement',
    'Events',
    'Important Instructions',
  ]),
  targetAudience: z.array(z.enum(['public', 'all', 'students', 'parents', 'teachers'])).optional(),
  targetClassIds: z.array(z.string()).optional(),
  isPinned: z.boolean().optional(),
  status: z.enum(['draft', 'published', 'archived']).optional(),
  publishDate: z.string().optional(),
  expiryDate: z.string().nullable().optional(),
});

export const eventSchema = z.object({
  title: z.string().min(2),
  titleHi: z.string().optional(),
  description: z.string().optional(),
  eventType: z.enum(['Holiday', 'Exam', 'Admission', 'PTM', 'Event', 'Deadline']),
  startDate: z.string().min(1),
  endDate: z.string().min(1),
  isHoliday: z.boolean().optional(),
  isPublic: z.boolean().optional(),
  location: z.string().optional(),
  sessionId: z.string().optional(),
});
