import {
  ScholarshipRecord,
  TextbookRecord,
  UniformRecord,
  MidDayMealRecord,
  Student,
} from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../utils/audit.js';

export const getWelfareOverview = asyncHandler(async (req, res) => {
  const sid = req.schoolId;
  const [scholarships, textbooks, uniforms, meals] = await Promise.all([
    ScholarshipRecord.find({ schoolId: sid }).populate('studentId', 'fullName studentId').populate('classId', 'name').sort({ createdAt: -1 }).lean(),
    TextbookRecord.find({ schoolId: sid }).sort({ createdAt: -1 }).lean(),
    UniformRecord.find({ schoolId: sid }).sort({ createdAt: -1 }).lean(),
    MidDayMealRecord.find({ schoolId: sid }).sort({ mealDate: -1 }).limit(60).lean(),
  ]);
  return sendSuccess(res, { scholarships, textbooks, uniforms, meals });
});

// Scholarships
export const createScholarship = asyncHandler(async (req, res) => {
  const doc = await ScholarshipRecord.create({ ...req.body, schoolId: req.schoolId, updatedBy: req.user._id });
  await logAudit({ req, action: 'SCHOLARSHIP_CREATED', entityType: 'ScholarshipRecord', entityId: doc._id, details: { schemeName: doc.schemeName } });
  return sendSuccess(res, doc, 'Scholarship record created.', 201);
});

export const updateScholarship = asyncHandler(async (req, res) => {
  const doc = await ScholarshipRecord.findOneAndUpdate(
    { _id: req.params.id, schoolId: req.schoolId },
    { $set: { ...req.body, updatedBy: req.user._id } },
    { new: true }
  );
  if (!doc) throw new ApiError(404, 'Scholarship record not found.');
  await logAudit({ req, action: 'SCHOLARSHIP_UPDATED', entityType: 'ScholarshipRecord', entityId: doc._id, details: { status: doc.applicationStatus } });
  return sendSuccess(res, doc, 'Scholarship updated.');
});

export const deleteScholarship = asyncHandler(async (req, res) => {
  await ScholarshipRecord.findOneAndDelete({ _id: req.params.id, schoolId: req.schoolId });
  return sendSuccess(res, null, 'Deleted.');
});

// Free Textbooks
export const createTextbookStock = asyncHandler(async (req, res) => {
  const doc = await TextbookRecord.create({ ...req.body, schoolId: req.schoolId, updatedBy: req.user._id });
  await logAudit({ req, action: 'TEXTBOOK_STOCK_ADDED', entityType: 'TextbookRecord', entityId: doc._id, details: { bookTitle: doc.bookTitle } });
  return sendSuccess(res, doc, 'Textbook stock added.', 201);
});

export const distributeTextbook = asyncHandler(async (req, res) => {
  const { studentId, quantity = 1, remarks = '' } = req.body;
  const [book, stu] = await Promise.all([
    TextbookRecord.findOne({ _id: req.params.id, schoolId: req.schoolId }),
    Student.findOne({ _id: studentId, schoolId: req.schoolId }).lean(),
  ]);
  if (!book) throw new ApiError(404, 'Textbook record not found.');
  if (!stu) throw new ApiError(404, 'Student not found.');
  const qty = Math.max(1, Number(quantity) || 1);
  if (book.quantityDistributed + qty > book.quantityReceived) {
    throw new ApiError(400, 'Insufficient textbook stock available.');
  }
  book.distributions.push({ studentId: stu._id, studentName: stu.fullName, quantity: qty, remarks, recordedBy: req.user._id });
  book.quantityDistributed += qty;
  book.updatedBy = req.user._id;
  await book.save();
  await logAudit({ req, action: 'TEXTBOOK_DISTRIBUTED', entityType: 'TextbookRecord', entityId: book._id, details: { studentName: stu.fullName, qty } });
  return sendSuccess(res, book, 'Textbook distribution recorded.');
});

// Uniform Distribution
export const createUniformStock = asyncHandler(async (req, res) => {
  const doc = await UniformRecord.create({ ...req.body, schoolId: req.schoolId, updatedBy: req.user._id });
  await logAudit({ req, action: 'UNIFORM_STOCK_ADDED', entityType: 'UniformRecord', entityId: doc._id, details: { itemName: doc.itemName, size: doc.size } });
  return sendSuccess(res, doc, 'Uniform stock added.', 201);
});

export const distributeUniform = asyncHandler(async (req, res) => {
  const { studentId, quantity = 1, remarks = '' } = req.body;
  const [item, stu] = await Promise.all([
    UniformRecord.findOne({ _id: req.params.id, schoolId: req.schoolId }),
    Student.findOne({ _id: studentId, schoolId: req.schoolId }).lean(),
  ]);
  if (!item) throw new ApiError(404, 'Uniform item not found.');
  if (!stu) throw new ApiError(404, 'Student not found.');
  const qty = Math.max(1, Number(quantity) || 1);
  if (item.stockDistributed + qty > item.stockReceived) {
    throw new ApiError(400, 'Insufficient uniform stock available.');
  }
  item.distributions.push({ studentId: stu._id, studentName: stu.fullName, size: item.size, quantity: qty, remarks, recordedBy: req.user._id });
  item.stockDistributed += qty;
  item.updatedBy = req.user._id;
  await item.save();
  await logAudit({ req, action: 'UNIFORM_DISTRIBUTED', entityType: 'UniformRecord', entityId: item._id, details: { studentName: stu.fullName, size: item.size, qty } });
  return sendSuccess(res, item, 'Uniform distribution recorded.');
});

// Mid-Day Meal Daily Records
export const upsertMidDayMeal = asyncHandler(async (req, res) => {
  const { mealDate, menu, menuHi, eligibleStudents, mealsServed, stockUsedKg, stockNotes, remarks } = req.body;
  if (!mealDate || !menu) throw new ApiError(400, 'Date and menu are required.');
  const dayKey = String(mealDate).slice(0, 10);
  const dt = new Date(`${dayKey}T00:00:00.000Z`);

  const existing = await MidDayMealRecord.findOne({ schoolId: req.schoolId, mealDate: dt });
  if (existing) {
    existing.menu = menu;
    existing.menuHi = menuHi || '';
    existing.eligibleStudents = Number(eligibleStudents) || 0;
    existing.mealsServed = Number(mealsServed) || 0;
    existing.stockUsedKg = Number(stockUsedKg) || 0;
    existing.stockNotes = stockNotes || '';
    existing.remarks = remarks || '';
    existing.auditTrail.push({ changedBy: req.user._id, changedByName: req.user.name, note: `Updated: served ${mealsServed}/${eligibleStudents}` });
    await existing.save();
    await logAudit({ req, action: 'MDM_RECORD_UPDATED', entityType: 'MidDayMealRecord', entityId: existing._id, details: { dayKey, mealsServed } });
    return sendSuccess(res, existing, 'Mid-Day Meal record updated.');
  }

  const doc = await MidDayMealRecord.create({
    schoolId: req.schoolId,
    mealDate: dt,
    menu,
    menuHi: menuHi || '',
    eligibleStudents: Number(eligibleStudents) || 0,
    mealsServed: Number(mealsServed) || 0,
    stockUsedKg: Number(stockUsedKg) || 0,
    stockNotes: stockNotes || '',
    remarks: remarks || '',
    recordedBy: req.user._id,
    auditTrail: [{ changedBy: req.user._id, changedByName: req.user.name, note: `Recorded: served ${mealsServed}/${eligibleStudents}` }],
  });
  await logAudit({ req, action: 'MDM_RECORD_CREATED', entityType: 'MidDayMealRecord', entityId: doc._id, details: { dayKey, mealsServed } });
  return sendSuccess(res, doc, 'Mid-Day Meal record saved.', 201);
});
