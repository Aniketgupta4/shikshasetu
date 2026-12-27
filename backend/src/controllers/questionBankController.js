import { Readable } from 'stream';
import ExcelJS from 'exceljs';
import { QuestionBankItem } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listQuestions = asyncHandler(async (req, res) => {
  const filter = { schoolId: req.schoolId };
  // Teachers strictly manage their own question bank; Super Admin sees all (or ?mine=true)
  if (req.user.role === 'teacher' || req.query.mine === 'true') {
    filter.createdBy = req.user._id;
  }
  if (req.query.classId) filter.classId = req.query.classId;
  if (req.query.subjectId) filter.subjectId = req.query.subjectId;
  if (req.query.chapter) filter.chapter = req.query.chapter;
  if (req.query.difficulty) filter.difficulty = req.query.difficulty;
  if (req.query.type) filter.type = req.query.type;
  if (req.query.search) {
    filter.$or = [
      { text: { $regex: req.query.search, $options: 'i' } },
      { textHi: { $regex: req.query.search, $options: 'i' } },
      { chapter: { $regex: req.query.search, $options: 'i' } },
    ];
  }

  const [items, chapters] = await Promise.all([
    QuestionBankItem.find(filter)
      .populate('classId', 'name')
      .populate('subjectId', 'name code')
      .sort({ createdAt: -1 })
      .limit(500)
      .lean(),
    QuestionBankItem.distinct('chapter', req.user.role === 'teacher' ? { schoolId: req.schoolId, createdBy: req.user._id } : { schoolId: req.schoolId }),
  ]);

  return sendSuccess(res, { items, chapters: chapters.filter(Boolean).sort() });
});

export const createQuestion = asyncHandler(async (req, res) => {
  const { classId, subjectId, chapter, topic, difficulty, type, text, textHi, options, correctAnswer, marks, explanation } = req.body;
  if (!text || !String(text).trim()) throw new ApiError(400, 'Question text is required.');

  const cleanOptions = Array.isArray(options)
    ? options.map((o) => String(o).trim()).filter(Boolean)
    : [];

  const q = await QuestionBankItem.create({
    schoolId: req.schoolId,
    createdBy: req.user._id,
    classId: classId || null,
    subjectId: subjectId || null,
    chapter: String(chapter || 'General').trim(),
    topic: String(topic || '').trim(),
    difficulty: ['easy', 'medium', 'hard'].includes(difficulty) ? difficulty : 'medium',
    type: ['mcq', 'true_false', 'short_answer', 'descriptive'].includes(type) ? type : 'mcq',
    text: String(text).trim(),
    textHi: String(textHi || '').trim(),
    options: cleanOptions,
    correctAnswer: String(correctAnswer || '').trim(),
    marks: Math.max(0.5, Number(marks || 1)),
    explanation: String(explanation || '').trim(),
  });
  return sendSuccess(res, q, 'Question added to bank.', 201);
});

export const updateQuestion = asyncHandler(async (req, res) => {
  const q = await QuestionBankItem.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!q) throw new ApiError(404, 'Question not found.');
  if (req.user.role === 'teacher' && String(q.createdBy) !== String(req.user._id)) {
    throw new ApiError(403, 'You can only edit your own questions.');
  }

  const allowed = ['classId', 'subjectId', 'chapter', 'topic', 'difficulty', 'type', 'text', 'textHi', 'options', 'correctAnswer', 'marks', 'explanation'];
  allowed.forEach((field) => {
    if (req.body[field] !== undefined) {
      q[field] = req.body[field] === '' && (field === 'classId' || field === 'subjectId') ? null : req.body[field];
    }
  });
  await q.save();
  return sendSuccess(res, q, 'Question updated.');
});

export const deleteQuestion = asyncHandler(async (req, res) => {
  const q = await QuestionBankItem.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!q) throw new ApiError(404, 'Question not found.');
  if (req.user.role === 'teacher' && String(q.createdBy) !== String(req.user._id)) {
    throw new ApiError(403, 'You can only delete your own questions.');
  }
  await q.deleteOne();
  return sendSuccess(res, null, 'Question deleted.');
});

export const pickRandomQuestions = asyncHandler(async (req, res) => {
  const { classId, subjectId, chapter, difficulty, type, count = 10, excludeIds = [] } = req.body;
  const match = { schoolId: req.schoolId };
  if (req.user.role === 'teacher') match.createdBy = req.user._id;
  if (classId) match.classId = classId;
  if (subjectId) match.subjectId = subjectId;
  if (chapter) match.chapter = chapter;
  if (difficulty) match.difficulty = difficulty;
  if (type) match.type = type;

  const limit = Math.min(100, Math.max(1, Number(count || 10)));
  const pool = await QuestionBankItem.find(match).lean();
  const excluded = new Set((excludeIds || []).map(String));
  const filtered = pool.filter((q) => !excluded.has(String(q._id)));

  // Fisher-Yates shuffle
  for (let i = filtered.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [filtered[i], filtered[j]] = [filtered[j], filtered[i]];
  }

  return sendSuccess(res, filtered.slice(0, limit));
});

export const bulkImportQuestions = asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(400, 'Please upload an .xlsx or .csv file.');
  const { classId, subjectId } = req.body;

  const wb = new ExcelJS.Workbook();
  if (/\.csv$/i.test(req.file.originalname || '')) {
    await wb.csv.read(Readable.from(req.file.buffer));
  } else {
    await wb.xlsx.load(req.file.buffer);
  }
  const sheet = wb.worksheets[0];
  if (!sheet || sheet.rowCount < 2) {
    throw new ApiError(400, 'Spreadsheet is empty.');
  }

  const headers = [];
  sheet.getRow(1).eachCell({ includeEmpty: true }, (cell, colNumber) => {
    headers[colNumber] = String(cell.value ?? '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
  });

  const docs = [];
  const errors = [];
  for (let r = 2; r <= sheet.rowCount; r++) {
    const row = {};
    let hasValue = false;
    headers.forEach((h, col) => {
      if (!h) return;
      const raw = sheet.getRow(r).getCell(col).value;
      const v = raw && typeof raw === 'object' ? (raw.text ?? raw.result ?? '') : (raw ?? '');
      const s = String(v).trim();
      if (s) hasValue = true;
      row[h] = s;
    });
    if (!hasValue) continue;

    const text = row.text || row.question || row.question_text;
    if (!text) {
      errors.push({ row: r, reason: 'Missing question text' });
      continue;
    }

    const typeRaw = String(row.type || 'mcq').toLowerCase().replace(/\s+/g, '_');
    const type = ['mcq', 'true_false', 'short_answer', 'descriptive'].includes(typeRaw) ? typeRaw : 'mcq';
    const diffRaw = String(row.difficulty || 'medium').toLowerCase();
    const difficulty = ['easy', 'medium', 'hard'].includes(diffRaw) ? diffRaw : 'medium';

    const options = type === 'true_false'
      ? ['True', 'False']
      : [row.optiona || row.option_a || row.a, row.optionb || row.option_b || row.b, row.optionc || row.option_c || row.c, row.optiond || row.option_d || row.d]
          .filter(Boolean);

    docs.push({
      schoolId: req.schoolId,
      createdBy: req.user._id,
      classId: classId || null,
      subjectId: subjectId || null,
      chapter: row.chapter || 'General',
      topic: row.topic || '',
      difficulty,
      type,
      text,
      textHi: row.texthi || row.text_hi || row.question_hi || '',
      options,
      correctAnswer: row.correctanswer || row.correct_answer || row.answer || '',
      marks: Math.max(0.5, Number(row.marks || 1) || 1),
      explanation: row.explanation || '',
    });
  }

  if (docs.length > 0) {
    await QuestionBankItem.insertMany(docs);
  }

  return sendSuccess(
    res,
    { createdCount: docs.length, skippedCount: errors.length, errors: errors.slice(0, 50) },
    `Imported ${docs.length} questions into Question Bank.`
  );
});
