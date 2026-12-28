import {
  AcademicSession,
  AlumniTopper,
  ClassModel,
  PromotionBatch,
  Section,
  Student,
} from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../utils/audit.js';
import { generatePaymentId } from '../utils/paymentId.js';

export const previewPromotion = asyncHandler(async (req, res) => {
  const { fromSessionId } = req.query;
  const [sessions, classes, sections] = await Promise.all([
    AcademicSession.find({ schoolId: req.schoolId }).sort({ startDate: -1 }).lean(),
    ClassModel.find({ schoolId: req.schoolId }).sort({ numericLevel: 1 }).lean(),
    Section.find({ schoolId: req.schoolId }).sort({ name: 1 }).lean(),
  ]);

  const sourceSession =
    (fromSessionId && sessions.find((s) => String(s._id) === String(fromSessionId))) ||
    sessions.find((s) => s.isCurrent) ||
    sessions[0];

  if (!sourceSession) {
    return sendSuccess(res, { sessions, classes, sections, sourceSession: null, groups: [] });
  }

  const students = await Student.find({
    schoolId: req.schoolId,
    sessionId: sourceSession._id,
    status: 'active',
  })
    .select('fullName studentId rollNumber classId sectionId stream gender')
    .populate('classId', 'name numericLevel')
    .populate('sectionId', 'name stream')
    .sort({ 'classId.numericLevel': 1, rollNumber: 1, fullName: 1 })
    .lean();

  const groups = classes.map((cls, idx) => {
    const nextCls = classes[idx + 1] || null;
    const isGraduating = !nextCls || Number(cls.numericLevel) >= 12;
    const clsStudents = students.filter((s) => String(s.classId?._id || s.classId) === String(cls._id));
    return {
      classId: cls._id,
      className: cls.name,
      numericLevel: cls.numericLevel,
      defaultAction: isGraduating ? 'graduated' : 'promoted',
      targetClassId: isGraduating ? null : nextCls?._id || null,
      targetClassName: isGraduating ? 'Alumni (Graduated)' : nextCls?.name || '',
      students: clsStudents,
    };
  });

  return sendSuccess(res, { sessions, classes, sections, sourceSession, groups });
});

export const executePromotion = asyncHandler(async (req, res) => {
  const { fromSessionId, toSessionId, decisions = [], remarks = '' } = req.body;
  if (!fromSessionId || !toSessionId) {
    throw new ApiError(400, 'Please select both Source Session and Target Session.');
  }
  if (String(fromSessionId) === String(toSessionId)) {
    throw new ApiError(400, 'Source and Target session must be different.');
  }
  if (!Array.isArray(decisions) || decisions.length === 0) {
    throw new ApiError(400, 'No student promotion decisions selected.');
  }

  const [fromSession, toSession, allClasses, allSections] = await Promise.all([
    AcademicSession.findOne({ _id: fromSessionId, schoolId: req.schoolId }).lean(),
    AcademicSession.findOne({ _id: toSessionId, schoolId: req.schoolId }).lean(),
    ClassModel.find({ schoolId: req.schoolId }).lean(),
    Section.find({ schoolId: req.schoolId }).lean(),
  ]);
  if (!fromSession || !toSession) throw new ApiError(404, 'Selected academic session not found.');

  const classMap = new Map(allClasses.map((c) => [String(c._id), c]));
  const batchCode = generatePaymentId('PROM');
  const entries = [];
  let promotedCount = 0;
  let retainedCount = 0;
  let graduatedCount = 0;

  for (const d of decisions) {
    const stu = await Student.findOne({ _id: d.studentId, schoolId: req.schoolId, status: 'active' });
    if (!stu) continue;

    const action = ['promoted', 'retained', 'graduated'].includes(d.action) ? d.action : 'promoted';
    const prevSnapshot = {
      studentId: stu._id,
      studentCode: stu.studentId,
      studentName: stu.fullName,
      action,
      prevClassId: stu.classId,
      prevSectionId: stu.sectionId,
      prevSessionId: stu.sessionId,
      prevStatus: stu.status,
      prevRollNumber: stu.rollNumber || '',
    };

    // Archive current year in academicHistory
    stu.academicHistory.push({
      sessionId: stu.sessionId,
      classId: stu.classId,
      sectionId: stu.sectionId,
      stream: stu.stream || 'General',
      rollNumber: stu.rollNumber || '',
      status: action,
      promotedAt: new Date(),
      remarks: `Batch ${batchCode}: ${fromSession.name} → ${toSession.name}`,
    });

    if (action === 'graduated') {
      const clsName = classMap.get(String(stu.classId))?.name || 'Class 12';
      const alumni = await AlumniTopper.create({
        schoolId: req.schoolId,
        fullName: stu.fullName,
        category: 'Alumni',
        academicYear: fromSession.name,
        className: clsName,
        achievement: `Graduated from ${clsName} (${fromSession.name})`,
        consentConfirmed: false,
        isPublished: false,
        updatedBy: req.user._id,
      });

      stu.status = 'graduated';
      stu.leavingDate = new Date();
      stu.leavingReason = `Graduated / Completed ${clsName} (${fromSession.name})`;
      stu.timeline.push({
        action: 'GRADUATED_TO_ALUMNI',
        note: `Batch ${batchCode} (${fromSession.name})`,
        actorId: req.user._id,
      });
      await stu.save();

      entries.push({ ...prevSnapshot, nextStatus: 'graduated', alumniRecordId: alumni._id });
      graduatedCount += 1;
    } else if (action === 'retained') {
      stu.sessionId = toSession._id;
      stu.timeline.push({
        action: 'RETAINED_NEXT_SESSION',
        note: `Stayed in same class for ${toSession.name} (Batch ${batchCode})`,
        actorId: req.user._id,
      });
      await stu.save();
      entries.push({
        ...prevSnapshot,
        nextClassId: stu.classId,
        nextSectionId: stu.sectionId,
        nextSessionId: toSession._id,
        nextStatus: 'active',
      });
      retainedCount += 1;
    } else {
      const targetClassId = d.nextClassId || stu.classId;
      let targetSectionId = d.nextSectionId || null;
      if (!targetSectionId) {
        const matchSec = allSections.find((s) => String(s.classId) === String(targetClassId));
        targetSectionId = matchSec?._id || stu.sectionId;
      }

      stu.classId = targetClassId;
      stu.sectionId = targetSectionId;
      stu.sessionId = toSession._id;
      stu.rollNumber = '';
      stu.timeline.push({
        action: 'PROMOTED',
        note: `Promoted to ${classMap.get(String(targetClassId))?.name || 'Next Class'} (${toSession.name}) • Batch ${batchCode}`,
        actorId: req.user._id,
      });
      await stu.save();

      entries.push({
        ...prevSnapshot,
        nextClassId: targetClassId,
        nextSectionId: targetSectionId,
        nextSessionId: toSession._id,
        nextStatus: 'active',
      });
      promotedCount += 1;
    }
  }

  const batch = await PromotionBatch.create({
    schoolId: req.schoolId,
    batchCode,
    fromSessionId: fromSession._id,
    toSessionId: toSession._id,
    fromSessionName: fromSession.name,
    toSessionName: toSession.name,
    status: 'Completed',
    promotedCount,
    retainedCount,
    graduatedCount,
    entries,
    executedBy: req.user._id,
    executedByName: req.user.name || '',
    remarks: String(remarks || '').trim(),
  });

  await logAudit({
    req,
    action: 'YEAR_END_PROMOTION_EXECUTED',
    entityType: 'PromotionBatch',
    entityId: batch._id,
    details: { batchCode, fromSession: fromSession.name, toSession: toSession.name, promotedCount, retainedCount, graduatedCount },
  });

  return sendSuccess(
    res,
    batch,
    `Promotion complete (${batchCode})! Promoted: ${promotedCount}, Retained: ${retainedCount}, Graduated: ${graduatedCount}.`,
    201
  );
});

export const listPromotionBatches = asyncHandler(async (req, res) => {
  const batches = await PromotionBatch.find({ schoolId: req.schoolId })
    .select('-entries')
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();
  return sendSuccess(res, batches);
});

export const rollbackPromotionBatch = asyncHandler(async (req, res) => {
  const batch = await PromotionBatch.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!batch) throw new ApiError(404, 'Promotion batch not found.');
  if (batch.status === 'Rolled Back') throw new ApiError(400, 'This batch has already been rolled back.');

  let restoredCount = 0;
  for (const e of batch.entries || []) {
    const stu = await Student.findOne({ _id: e.studentId, schoolId: req.schoolId });
    if (!stu) continue;
    stu.classId = e.prevClassId;
    stu.sectionId = e.prevSectionId;
    stu.sessionId = e.prevSessionId;
    stu.status = e.prevStatus || 'active';
    stu.rollNumber = e.prevRollNumber || '';
    if (e.action === 'graduated') {
      stu.leavingDate = undefined;
      stu.leavingReason = '';
      if (e.alumniRecordId) {
        await AlumniTopper.deleteOne({ _id: e.alumniRecordId, schoolId: req.schoolId });
      }
    }
    stu.timeline.push({
      action: 'PROMOTION_ROLLED_BACK',
      note: `Restored from batch ${batch.batchCode}`,
      actorId: req.user._id,
    });
    await stu.save();
    restoredCount += 1;
  }

  batch.status = 'Rolled Back';
  batch.rolledBackAt = new Date();
  batch.rolledBackBy = req.user._id;
  await batch.save();

  await logAudit({
    req,
    action: 'YEAR_END_PROMOTION_ROLLED_BACK',
    entityType: 'PromotionBatch',
    entityId: batch._id,
    details: { batchCode: batch.batchCode, restoredCount },
  });

  return sendSuccess(res, batch, `Rollback complete! Restored ${restoredCount} student(s) to previous session/class.`);
});
