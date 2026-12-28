import { FeeRecord, School } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { generateReceiptNumber } from '../utils/paymentId.js';

async function ensureFeeEnabled(schoolId) {
  const school = await School.findById(schoolId).select('settings.feeModuleEnabled').lean();
  if (!school?.settings?.feeModuleEnabled) {
    throw new ApiError(403, 'Fee management module is disabled in School Settings.');
  }
}

export const listFees = asyncHandler(async (req, res) => {
  await ensureFeeEnabled(req.schoolId);
  const filter = { schoolId: req.schoolId };
  if (req.query.studentId) filter.studentId = req.query.studentId;
  if (req.query.status) filter.status = req.query.status;
  const records = await FeeRecord.find(filter)
    .populate('studentId', 'fullName studentId')
    .populate('sessionId', 'name')
    .sort({ createdAt: -1 })
    .lean();
  return sendSuccess(res, records);
});

export const createFeeRecord = asyncHandler(async (req, res) => {
  await ensureFeeEnabled(req.schoolId);
  const record = await FeeRecord.create({
    ...req.body,
    schoolId: req.schoolId,
    recordedBy: req.user._id,
  });
  return sendSuccess(res, record, 'Fee record created.', 201);
});

export const recordFeePayment = asyncHandler(async (req, res) => {
  await ensureFeeEnabled(req.schoolId);
  const rec = await FeeRecord.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!rec) throw new ApiError(404, 'Fee record not found.');
  rec.paidAmount = Math.min(rec.amount, (rec.paidAmount || 0) + Number(req.body.amount || 0));
  rec.paymentMethod = req.body.paymentMethod || 'Cash';
  rec.receiptNumber = generateReceiptNumber('RCP');
  rec.paidAt = new Date();
  rec.status = rec.paidAmount >= rec.amount ? 'Paid' : 'Partial';
  await rec.save();
  return sendSuccess(res, rec, 'Payment recorded.');
});
