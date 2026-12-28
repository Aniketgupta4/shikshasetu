export type UserRole = 'super_admin' | 'teacher' | 'parent' | 'student' | 'librarian' | 'accountant';

export interface SchoolSettings {
  feeModuleEnabled: boolean;
  studentPortalEnabled: boolean;
  admissionsOpen: boolean;
  lowAttendanceThreshold: number;
  passingPercentage: number;
  requiredDocuments: { key: string; label: string; labelHi?: string; required: boolean }[];
  gradingRules: { grade: string; minPercent: number; maxPercent: number; remark: string }[];
}

export interface SchoolInfo {
  _id: string;
  name: string;
  nameHi?: string;
  code: string;
  tagline?: string;
  taglineHi?: string;
  board?: string;
  affiliationNote?: string;
  address: string;
  city: string;
  district?: string;
  state: string;
  pincode?: string;
  phone?: string;
  email?: string;
  officeHours?: string;
  establishedYear?: number;
  headmasterName?: string;
  headmasterNameHi?: string;
  headmasterQualification?: string;
  headmasterMessage?: string;
  headmasterMessageHi?: string;
  aboutText?: string;
  aboutTextHi?: string;
  vision?: string;
  mission?: string;
  facilities?: { title: string; titleHi?: string; description: string; descriptionHi?: string; icon?: string }[];
  settings: SchoolSettings;
}

export interface AuthUser {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  schoolId: string;
  preferredLanguage: 'en' | 'hi';
  mustChangePassword?: boolean;
  school?: SchoolInfo;
  teacherProfile?: any;
  parentProfile?: any;
  studentRecord?: any;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
