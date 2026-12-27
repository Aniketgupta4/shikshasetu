import { AdmissionApplication, Student, TransferCertificate, TeacherProfile } from '../models/index.js';

function pad(num, size = 4) {
  return String(num).padStart(size, '0');
}

export async function generateApplicationId(schoolId, year = new Date().getFullYear()) {
  const prefix = `SS-ADM-${year}-`;
  const count = await AdmissionApplication.countDocuments({
    schoolId,
    applicationId: { $regex: `^${prefix}` },
  });
  let seq = count + 1;
  while (await AdmissionApplication.exists({ schoolId, applicationId: `${prefix}${pad(seq)}` })) {
    seq += 1;
  }
  return `${prefix}${pad(seq)}`;
}

export async function generateStudentId(schoolId, year = new Date().getFullYear()) {
  const prefix = `SS-STU-${year}-`;
  const count = await Student.countDocuments({
    schoolId,
    studentId: { $regex: `^${prefix}` },
  });
  let seq = count + 1;
  while (await Student.exists({ schoolId, studentId: `${prefix}${pad(seq)}` })) {
    seq += 1;
  }
  return `${prefix}${pad(seq)}`;
}

export async function generateAdmissionNumber(schoolId, year = new Date().getFullYear()) {
  const prefix = `ADM/${year}/`;
  const count = await Student.countDocuments({
    schoolId,
    admissionNumber: { $regex: `^${prefix}` },
  });
  let seq = count + 1;
  while (await Student.exists({ schoolId, admissionNumber: `${prefix}${pad(seq)}` })) {
    seq += 1;
  }
  return `${prefix}${pad(seq)}`;
}

export async function generateTcNumber(schoolId, year = new Date().getFullYear()) {
  const prefix = `SS-TC-${year}-`;
  const count = await TransferCertificate.countDocuments({
    schoolId,
    tcNumber: { $regex: `^${prefix}` },
  });
  let seq = count + 1;
  while (await TransferCertificate.exists({ schoolId, tcNumber: `${prefix}${pad(seq)}` })) {
    seq += 1;
  }
  return `${prefix}${pad(seq)}`;
}

export async function generateEmployeeId(schoolId) {
  const prefix = 'SS-TCH-';
  const count = await TeacherProfile.countDocuments({ schoolId });
  let seq = count + 1;
  while (await TeacherProfile.exists({ schoolId, employeeId: `${prefix}${pad(seq, 3)}` })) {
    seq += 1;
  }
  return `${prefix}${pad(seq, 3)}`;
}
