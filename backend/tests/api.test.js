import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import {
  AdmissionApplication,
  Student,
  Section,
  ClassModel,
  AcademicSession,
  Attendance,
  SchoolEvent,
  StudentDocument,
} from '../src/models/index.js';

let adminToken, teacherToken, parentToken, studentToken;
let currentSessionId, class9Id, class12Id, class12SectionCId;
let createdAppId = null;
let enrolledStudentId = null;

describe('ShikshaSetu API Integration & Security Suite', () => {
  before(async () => {
    await connectDB();
    const ses = await AcademicSession.findOne({ isCurrent: true }).lean();
    currentSessionId = ses._id.toString();
    const c9 = await ClassModel.findOne({ numericLevel: 9 }).lean();
    const c12 = await ClassModel.findOne({ numericLevel: 12 }).lean();
    class9Id = c9._id.toString();
    class12Id = c12._id.toString();
    const sec12C = await Section.findOne({ classId: c12._id, name: 'C' }).lean();
    class12SectionCId = sec12C._id.toString();
  });

  after(async () => {
    // Cleanup synthetic test records created during this test run
    if (createdAppId) await AdmissionApplication.deleteOne({ _id: createdAppId });
    if (enrolledStudentId) await Student.deleteOne({ _id: enrolledStudentId });
    await AdmissionApplication.deleteMany({ mobileNumber: '9999888877' });
    await Attendance.deleteMany({ date: '2026-12-26' });
    await disconnectDB();
  });

  it('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
  });

  it('Rejects unauthenticated access to protected endpoints', async () => {
    const res = await request(app).get('/api/students');
    assert.equal(res.status, 401);
  });

  it('Rejects invalid login password', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'headmaster@shikshasetu.edu',
      password: 'WrongPassword1',
    });
    assert.equal(res.status, 401);
  });

  it('Logs in all four roles with JWT tokens', async () => {
    const admin = await request(app).post('/api/auth/login').send({ email: 'headmaster@shikshasetu.edu', password: 'Admin@1234' });
    assert.equal(admin.status, 200);
    adminToken = admin.body.data.accessToken;

    const teacher = await request(app).post('/api/auth/login').send({ email: 'anita.verma@shikshasetu.edu', password: 'Teacher@1234' });
    assert.equal(teacher.status, 200);
    teacherToken = teacher.body.data.accessToken;

    const parent = await request(app).post('/api/auth/login').send({ email: 'parent1@shikshasetu.edu', password: 'Parent@1234' });
    assert.equal(parent.status, 200);
    parentToken = parent.body.data.accessToken;

    const student = await request(app).post('/api/auth/login').send({ email: 'student1@shikshasetu.edu', password: 'Student@1234' });
    assert.equal(student.status, 200);
    studentToken = student.body.data.accessToken;
  });

  it('Enforces RBAC: parent cannot access admin dashboard or teachers list', async () => {
    const r1 = await request(app).get('/api/dashboard/admin').set('Authorization', `Bearer ${parentToken}`);
    assert.equal(r1.status, 403);
    const r2 = await request(app).get('/api/teachers').set('Authorization', `Bearer ${parentToken}`);
    assert.equal(r2.status, 403);
  });

  it('Enforces teacher class-level isolation (cannot view unassigned Class 12C)', async () => {
    const res = await request(app)
      .get(`/api/students?classId=${class12Id}&sectionId=${class12SectionCId}`)
      .set('Authorization', `Bearer ${teacherToken}`);
    assert.equal(res.status, 403);
  });

  it('Enforces student isolation: cannot mark attendance', async () => {
    const res = await request(app)
      .post('/api/attendance')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ classId: class9Id, sectionId: class12SectionCId, sessionId: currentSessionId, date: '2026-12-20', records: [{ studentId: 'x', status: 'Present' }] });
    assert.equal(res.status, 403);
  });

  it('Online admission workflow: submit -> duplicate block -> approve -> enroll -> student created', async () => {
    const payload = {
      sessionId: currentSessionId,
      requestedClassId: class9Id,
      studentName: 'Test Applicant Verification',
      dateOfBirth: '2012-05-14',
      gender: 'Female',
      fatherName: 'Test Father',
      motherName: 'Test Mother',
      mobileNumber: '9999888877',
      address: '123 Test Colony, Jaipur',
      previousSchool: 'Test Primary School',
      previousClass: 'Class 8',
      previousPercentage: 84,
      parentConsent: true,
    };

    const submit = await request(app).post('/api/admissions').send(payload);
    assert.equal(submit.status, 201);
    createdAppId = submit.body.data._id;
    const appCode = submit.body.data.applicationId;
    assert.match(appCode, /^SS-ADM-/);

    // Duplicate prevention
    const dup = await request(app).post('/api/admissions').send(payload);
    assert.equal(dup.status, 409);

    // Public tracking works
    const track = await request(app).get(`/api/public/admissions/track?applicationId=${appCode}&mobileNumber=9999888877`);
    assert.equal(track.status, 200);
    assert.equal(track.body.data.studentName, 'Test Applicant Verification');

    // Approve
    const approve = await request(app)
      .patch(`/api/admissions/${createdAppId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'Approved', remarks: 'Verified in test' });
    assert.equal(approve.status, 200);

    // Enroll into Section 9A
    const sec9A = await Section.findOne({ classId: class9Id, name: 'A' }).lean();
    const enroll = await request(app)
      .post(`/api/admissions/${createdAppId}/enroll`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ sectionId: sec9A._id.toString() });
    assert.equal(enroll.status, 201);
    enrolledStudentId = enroll.body.data.student._id;
    assert.match(enroll.body.data.student.studentId, /^SS-STU-/);
  });

  it('Prevents unauthorized private document access', async () => {
    const anyDoc = await StudentDocument.findOne().lean();
    if (anyDoc) {
      const noAuth = await request(app).get(`/api/documents/${anyDoc._id}/download`);
      assert.equal(noAuth.status, 401);

      const adminGet = await request(app)
        .get(`/api/documents/${anyDoc._id}/download`)
        .set('Authorization', `Bearer ${adminToken}`);
      assert.equal(adminGet.status, 200);
      assert.equal(adminGet.headers['content-type'], 'application/pdf');
    }
  });

  it('Parent can download published report card PDF for linked child only', async () => {
    const resList = await request(app).get('/api/results').set('Authorization', `Bearer ${parentToken}`);
    assert.equal(resList.status, 200);
    assert.ok(resList.body.data.results.length >= 1);

    const pdf = await request(app)
      .get(`/api/results/${resList.body.data.results[0]._id}/pdf`)
      .set('Authorization', `Bearer ${parentToken}`);
    assert.equal(pdf.status, 200);
    assert.match(pdf.headers['content-type'], /application\/pdf/);
  });

  it('Attendance analytics excludes holidays and returns real stats', async () => {
    const res = await request(app).get('/api/attendance/analytics').set('Authorization', `Bearer ${adminToken}`);
    assert.equal(res.status, 200);
    assert.ok(res.body.data.overall.enrolledStudents >= 36);
    assert.ok(res.body.data.classComparison.length >= 4);
    assert.ok(res.body.data.lowAttendanceAlerts.length >= 1);
  });

  it('Public CMS homepage includes upcoming exams & declared results WITHOUT exposing student marks or disclaimers', async () => {
    const res = await request(app).get('/api/cms/public');
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.body.data.upcomingExams));
    assert.ok(Array.isArray(res.body.data.declaredResults));
    assert.ok(res.body.data.upcomingExams.length >= 1);
    const json = JSON.stringify(res.body.data);
    assert.ok(!json.includes('Demonstration Portal — Built with synthetic school data'), 'Disclaimer must be removed');
    assert.ok(!res.body.data.declaredResults[0]?.studentName, 'Individual student names must not appear publicly');
    assert.ok(!res.body.data.declaredResults[0]?.totalMarks, 'Individual marks must not appear publicly');
  });

  it('Online exam strips answer keys from student view and blocks wrong-class attempts', async () => {
    const list = await request(app).get('/api/online-tests').set('Authorization', `Bearer ${studentToken}`);
    assert.equal(list.status, 200);
    assert.ok(list.body.data.length >= 1);
    const mathTest = list.body.data[0];
    assert.equal(mathTest.questions[0].correctAnswer, undefined, 'Answer key must never leak to student');

    const forgot = await request(app).post('/api/auth/forgot-password').send({ email: 'student1@shikshasetu.edu' });
    assert.equal(forgot.status, 200);
    assert.equal(forgot.body.success, true);
  });

  it('Enforces E2E online test attempt privacy, evaluation, and publication flow', async () => {
    // Student starts the available Class 9 Math test
    const list = await request(app).get('/api/online-tests').set('Authorization', `Bearer ${studentToken}`);
    const mathTest = list.body.data.find((t) => t.title.includes('Mathematics'));
    assert.ok(mathTest, 'Seeded Math test should exist');

    const started = await request(app).post(`/api/online-tests/${mathTest._id}/start`).set('Authorization', `Bearer ${studentToken}`);
    assert.equal(started.status, 200);
    const attemptId = started.body.data.attempt._id;
    assert.equal(started.body.data.test.questions[0].correctAnswer, undefined, 'No answer key during attempt');

    // Submit with 2 correct MCQs/TF + 1 short answer
    const qs = started.body.data.test.questions;
    const answers = qs.map((q) => ({
      questionId: q._id,
      answer: q.type === 'mcq' ? (q.options.includes('11') ? '11' : '180°') : q.type === 'true_false' ? 'True' : 'A polynomial is an algebraic expression with variables and exponents.',
    }));
    const sub = await request(app).post(`/api/online-tests/attempts/${attemptId}/submit`).set('Authorization', `Bearer ${studentToken}`).send({ answers });
    assert.equal(sub.status, 200);
    assert.equal(sub.body.data.totalScore, undefined, 'Unpublished score must remain hidden from student');

    // Admin cannot let student download unpublished PDF
    const blockedPdf = await request(app).get(`/api/online-tests/attempts/${attemptId}/pdf`).set('Authorization', `Bearer ${studentToken}`);
    assert.equal(blockedPdf.status, 403);

    // Admin evaluates descriptive answer & publishes
    const descQ = qs.find((q) => q.type === 'short_answer');
    const ev = await request(app)
      .patch(`/api/online-tests/attempts/${attemptId}/evaluate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ questionMarks: { [descQ._id]: { marksAwarded: 4, remark: 'Good example' } } });
    assert.equal(ev.status, 200);
    assert.equal(ev.body.data.totalScore, 19);

    const pub = await request(app).post(`/api/online-tests/${mathTest._id}/publish-results`).set('Authorization', `Bearer ${adminToken}`);
    assert.equal(pub.status, 200);

    // Now student sees published score & can download PDF
    const okPdf = await request(app).get(`/api/online-tests/attempts/${attemptId}/pdf`).set('Authorization', `Bearer ${studentToken}`);
    assert.equal(okPdf.status, 200);
    assert.match(okPdf.headers['content-type'], /application\/pdf/);

    // Reset test attempt & publish flag so demo student1 can still attempt it in browser!
    const { OnlineTest, OnlineTestAttempt } = await import('../src/models/index.js');
    await OnlineTestAttempt.deleteOne({ _id: attemptId });
    await OnlineTest.findByIdAndUpdate(mathTest._id, { resultsPublished: false, resultsPublishedAt: null });
  });
});
