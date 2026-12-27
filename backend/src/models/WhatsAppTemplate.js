import mongoose from 'mongoose';

export const WHATSAPP_EVENTS = [
  'admission_submitted',
  'admission_correction',
  'admission_approved',
  'student_enrolled',
  'faculty_created',
  'exam_scheduled',
  'result_declared',
  'leave_decision',
];

export const DEFAULT_WHATSAPP_TEMPLATES = [
  {
    eventKey: 'admission_submitted',
    label: 'Admission Application Submitted',
    labelHi: 'प्रवेश आवेदन जमा होने पर',
    bodyEn:
      'Namaste {{parentName}}, your admission application for {{studentName}} ({{className}}) has been submitted to {{schoolName}}. Application ID: {{applicationId}}. Track status: {{link}}',
    bodyHi:
      'नमस्ते {{parentName}}, {{schoolName}} में {{studentName}} ({{className}}) का प्रवेश आवेदन जमा हो गया है। आवेदन संख्या: {{applicationId}}। स्थिति देखें: {{link}}',
  },
  {
    eventKey: 'admission_correction',
    label: 'Document Correction Requested',
    labelHi: 'दस्तावेज़ सुधार हेतु सूचना',
    bodyEn:
      'Namaste {{parentName}}, correction is requested for {{studentName}}\'s admission application ({{applicationId}}). Note: {{remarks}}. Please update via {{link}}',
    bodyHi:
      'नमस्ते {{parentName}}, {{studentName}} के प्रवेश आवेदन ({{applicationId}}) में सुधार की आवश्यकता है। टिप्पणी: {{remarks}}। पोर्टल पर अपडेट करें: {{link}}',
  },
  {
    eventKey: 'admission_approved',
    label: 'Admission Approved',
    labelHi: 'प्रवेश स्वीकृति सूचना',
    bodyEn:
      'Congratulations {{parentName}}! {{studentName}}\'s admission ({{applicationId}}) for {{className}} at {{schoolName}} has been APPROVED. Please visit the school office to complete enrollment.',
    bodyHi:
      'बधाई {{parentName}}! {{schoolName}} में {{studentName}} ({{className}}) का प्रवेश आवेदन ({{applicationId}}) स्वीकृत हो गया है। कृपया नामांकन पूर्ण करने हेतु विद्यालय कार्यालय से संपर्क करें।',
  },
  {
    eventKey: 'student_enrolled',
    label: 'Student Enrolled Confirmation',
    labelHi: 'विद्यार्थी नामांकन पुष्टि',
    bodyEn:
      'Welcome to {{schoolName}}! {{studentName}} is now officially enrolled in {{className}} ({{sectionName}}). Student ID: {{studentId}} | Admission No: {{admissionNumber}}.',
    bodyHi:
      '{{schoolName}} में स्वागत है! {{studentName}} का नामांकन {{className}} ({{sectionName}}) में पूर्ण हो गया है। विद्यार्थी आईडी: {{studentId}} | प्रवेश संख्या: {{admissionNumber}}।',
  },
  {
    eventKey: 'faculty_created',
    label: 'Faculty Account Created',
    labelHi: 'शिक्षक खाता तैयार होने पर',
    bodyEn:
      'Namaste {{name}}, your faculty account at {{schoolName}} has been created. Login email: {{email}}. Please sign in at {{link}} and change your temporary password on first login.',
    bodyHi:
      'नमस्ते {{name}}, {{schoolName}} पोर्टल पर आपका शिक्षक खाता बन गया है। लॉगिन ईमेल: {{email}}। कृपया {{link}} पर लॉगिन करके नया पासवर्ड सेट करें।',
  },
  {
    eventKey: 'exam_scheduled',
    label: 'Examination Scheduled',
    labelHi: 'परीक्षा तिथि सूचना',
    bodyEn:
      'Notice from {{schoolName}}: Examination "{{examTitle}}" for {{className}} is scheduled on {{date}}. Instructions: {{remarks}}. Check portal: {{link}}',
    bodyHi:
      '{{schoolName}} की सूचना: {{className}} की परीक्षा "{{examTitle}}" तिथि {{date}} को निर्धारित है। निर्देश: {{remarks}}। पोर्टल देखें: {{link}}',
  },
  {
    eventKey: 'result_declared',
    label: 'Examination Result Declared',
    labelHi: 'परीक्षा परिणाम घोषणा',
    bodyEn:
      'Notice from {{schoolName}}: Results for "{{examTitle}}" ({{className}}) have been declared! Log in securely to view your report card: {{link}}',
    bodyHi:
      '{{schoolName}} की सूचना: {{className}} की "{{examTitle}}" का परिणाम घोषित हो गया है! सुरक्षित पोर्टल में लॉगिन करके रिपोर्ट कार्ड देखें: {{link}}',
  },
  {
    eventKey: 'leave_decision',
    label: 'Leave Application Decision',
    labelHi: 'अवकाश आवेदन निर्णय',
    bodyEn:
      'Namaste {{name}}, your leave application ({{date}}) at {{schoolName}} has been {{status}}. Remarks: {{remarks}}.',
    bodyHi:
      'नमस्ते {{name}}, {{schoolName}} में आपका अवकाश आवेदन ({{date}}) {{status}} किया गया है। टिप्पणी: {{remarks}}।',
  },
];

const whatsAppTemplateSchema = new mongoose.Schema(
  {
    schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    eventKey: { type: String, enum: WHATSAPP_EVENTS, required: true },
    label: { type: String, required: true },
    labelHi: { type: String, default: '' },
    bodyEn: { type: String, required: true },
    bodyHi: { type: String, required: true },
    isActive: { type: Boolean, default: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

whatsAppTemplateSchema.index({ schoolId: 1, eventKey: 1 }, { unique: true });

export default mongoose.model('WhatsAppTemplate', whatsAppTemplateSchema);
