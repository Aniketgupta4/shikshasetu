import { connectDB, disconnectDB } from '../config/db.js';
import {
  School,
  FooterSettings,
  HomepageContent,
  AcademicSession,
  ClassModel,
  Section,
  Subject,
  User,
  TeacherProfile,
  OnlineTest,
  OnlineTestAttempt,
} from '../models/index.js';

async function run() {
  await connectDB();

  // Remove all demonstration disclaimers cleanly
  await School.updateMany({}, { $set: { affiliationNote: '', board: 'State Board of Secondary Education' } });
  await FooterSettings.updateMany({}, { $set: { disclaimerText: '' } });
  await HomepageContent.updateMany({}, { $set: { registrationDetails: 'School Code: SS-MODEL-01' } });

  const school = await School.findOne({ isActive: true });
  const ses = await AcademicSession.findOne({ schoolId: school._id, isCurrent: true });
  const c9 = await ClassModel.findOne({ schoolId: school._id, numericLevel: 9 });
  const c10 = await ClassModel.findOne({ schoolId: school._id, numericLevel: 10 });
  const sec9A = await Section.findOne({ schoolId: school._id, classId: c9._id, name: 'A' });
  const math = await Subject.findOne({ schoolId: school._id, code: 'MATH' });
  const sci = await Subject.findOne({ schoolId: school._id, code: 'SCI' });
  const admin = await User.findOne({ role: 'super_admin' });
  const teacher = await TeacherProfile.findOne({ schoolId: school._id });

  await OnlineTest.deleteMany({ schoolId: school._id });
  await OnlineTestAttempt.deleteMany({ schoolId: school._id });

  const now = Date.now();
  await OnlineTest.insertMany([
    {
      schoolId: school._id,
      sessionId: ses._id,
      classId: c9._id,
      sectionId: sec9A._id,
      subjectId: math._id,
      title: 'Class 9 Mathematics Unit Test',
      titleHi: 'कक्षा 9 गणित इकाई परीक्षा',
      description: 'Algebra, Linear Equations and Number Systems assessment.',
      instructions: 'Attempt all questions carefully. Objective questions are auto-graded; short answers are reviewed by your teacher.',
      assignedTeacherId: teacher?._id || null,
      createdBy: admin._id,
      startTime: new Date(now - 30 * 60 * 1000),
      endTime: new Date(now + 7 * 24 * 60 * 60 * 1000),
      durationMinutes: 25,
      totalMarks: 20,
      passingMarks: 7,
      negativeMarking: 0,
      publishMode: 'manual',
      status: 'published',
      isFeaturedOnHomepage: true,
      questions: [
        { type: 'mcq', text: 'What is the value of 2x + 3 when x = 4?', textHi: 'जब x = 4 हो तो 2x + 3 का मान क्या होगा?', options: ['8', '10', '11', '14'], correctAnswer: '11', marks: 5 },
        { type: 'true_false', text: 'Every irrational number is a real number.', textHi: 'प्रत्येक अपरिमेय संख्या एक वास्तविक संख्या होती है।', options: ['True', 'False'], correctAnswer: 'True', marks: 5 },
        { type: 'mcq', text: 'The sum of interior angles of a triangle is:', textHi: 'त्रिभुज के अंतः कोणों का योग होता है:', options: ['90°', '180°', '270°', '360°'], correctAnswer: '180°', marks: 5 },
        { type: 'short_answer', text: 'Briefly define a polynomial with one example.', textHi: 'बहुपद को एक उदाहरण सहित संक्षेप में परिभाषित करें।', marks: 5 },
      ],
    },
    {
      schoolId: school._id,
      sessionId: ses._id,
      classId: c10._id,
      sectionId: null,
      subjectId: sci._id,
      title: 'Class 10 Science Chapter Quiz',
      titleHi: 'कक्षा 10 विज्ञान अध्याय प्रश्नोत्तरी',
      description: 'Chemical Reactions, Electricity and Light reflection quiz.',
      instructions: 'Login 5 minutes before start time. Auto-submits when countdown expires.',
      assignedTeacherId: teacher?._id || null,
      createdBy: admin._id,
      startTime: new Date(now + 3 * 24 * 60 * 60 * 1000),
      endTime: new Date(now + 5 * 24 * 60 * 60 * 1000),
      durationMinutes: 30,
      totalMarks: 15,
      passingMarks: 5,
      negativeMarking: 0.5,
      publishMode: 'immediate',
      status: 'scheduled',
      isFeaturedOnHomepage: true,
      questions: [
        { type: 'mcq', text: 'What is the SI unit of electric current?', options: ['Volt', 'Ampere', 'Ohm', 'Watt'], correctAnswer: 'Ampere', marks: 5 },
        { type: 'true_false', text: 'A concave mirror can form a real inverted image.', options: ['True', 'False'], correctAnswer: 'True', marks: 5 },
        { type: 'mcq', text: 'Which gas is evolved when zinc reacts with dilute HCl?', options: ['Oxygen', 'Nitrogen', 'Hydrogen', 'CO2'], correctAnswer: 'Hydrogen', marks: 5 },
      ],
    },
  ]);

  console.log('✅ Disclaimers removed from DB & Online Examinations seeded!');
  await disconnectDB();
}

run().catch((e) => { console.error(e); process.exit(1); });
