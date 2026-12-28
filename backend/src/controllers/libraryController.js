import PDFDocument from 'pdfkit';
import { LibraryBook, LibraryIssue, School, Student } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../utils/audit.js';
import { generatePaymentId } from '../utils/paymentId.js';

const DEFAULT_POLICY = {
  defaultBorrowDays: 14,
  penaltyPerDay: 5,
  graceDays: 0,
  maxBooksPerStudent: 3,
  maxPenaltyCap: 500,
};

async function getSchoolPolicy(schoolId) {
  const school = await School.findById(schoolId).select('settings.libraryPolicy').lean();
  const p = school?.settings?.libraryPolicy || {};
  return {
    defaultBorrowDays: Number(p.defaultBorrowDays ?? DEFAULT_POLICY.defaultBorrowDays),
    penaltyPerDay: Number(p.penaltyPerDay ?? DEFAULT_POLICY.penaltyPerDay),
    graceDays: Number(p.graceDays ?? DEFAULT_POLICY.graceDays),
    maxBooksPerStudent: Number(p.maxBooksPerStudent ?? DEFAULT_POLICY.maxBooksPerStudent),
    maxPenaltyCap: Number(p.maxPenaltyCap ?? DEFAULT_POLICY.maxPenaltyCap),
  };
}

function startOfUtcDay(d) {
  const dt = new Date(d);
  return Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate());
}

function computePenalty(issue, policy) {
  const todayMs = startOfUtcDay(new Date());
  const dueMs = startOfUtcDay(issue.dueDate);
  const compareMs = issue.status === 'Issued' ? todayMs : startOfUtcDay(issue.returnedAt || new Date());

  const diffDays = Math.round((compareMs - dueMs) / 86400000);
  const isOverdue = issue.status === 'Issued' && diffDays > 0;
  const overdueDays = Math.max(0, diffDays);
  const daysRemaining = issue.status === 'Issued' ? Math.max(0, -diffDays) : 0;
  const billableDays = Math.max(0, overdueDays - policy.graceDays);
  let calculatedFine = billableDays * policy.penaltyPerDay;
  if (policy.maxPenaltyCap > 0) calculatedFine = Math.min(calculatedFine, policy.maxPenaltyCap);

  return {
    isOverdue,
    overdueDays,
    billableDays,
    daysRemaining,
    calculatedFine: issue.status === 'Issued' ? calculatedFine : Number(issue.fineAmount || calculatedFine),
    penaltyPerDay: policy.penaltyPerDay,
    graceDays: policy.graceDays,
  };
}

export const getLibraryPolicy = asyncHandler(async (req, res) => {
  const policy = await getSchoolPolicy(req.schoolId);
  return sendSuccess(res, policy);
});

export const updateLibraryPolicy = asyncHandler(async (req, res) => {
  const school = await School.findById(req.schoolId);
  if (!school) throw new ApiError(404, 'School not found.');
  school.settings = school.settings || {};
  school.settings.libraryPolicy = {
    defaultBorrowDays: Math.min(180, Math.max(1, Number(req.body.defaultBorrowDays ?? 14))),
    penaltyPerDay: Math.max(0, Number(req.body.penaltyPerDay ?? 5)),
    graceDays: Math.min(30, Math.max(0, Number(req.body.graceDays ?? 0))),
    maxBooksPerStudent: Math.min(20, Math.max(1, Number(req.body.maxBooksPerStudent ?? 3))),
    maxPenaltyCap: Math.max(0, Number(req.body.maxPenaltyCap ?? 500)),
  };
  school.markModified('settings.libraryPolicy');
  await school.save();
  await logAudit({
    req,
    action: 'LIBRARY_POLICY_UPDATED',
    entityType: 'LibraryPolicy',
    details: school.settings.libraryPolicy,
  });
  return sendSuccess(res, school.settings.libraryPolicy, 'Library policy & penalty rules updated.');
});

export const getLibraryOverview = asyncHandler(async (req, res) => {
  const sid = req.schoolId;
  const [books, allIssues, policy] = await Promise.all([
    LibraryBook.find({ schoolId: sid }).select('totalCopies availableCopies').lean(),
    LibraryIssue.find({ schoolId: sid }).select('status dueDate returnedAt fineAmount finePaid').lean(),
    getSchoolPolicy(sid),
  ]);

  const totalTitles = books.length;
  const totalCopies = books.reduce((s, b) => s + Number(b.totalCopies || 0), 0);
  const availableCopies = books.reduce((s, b) => s + Number(b.availableCopies || 0), 0);

  let issuedCount = 0;
  let overdueCount = 0;
  let returnedCount = 0;
  let pendingFineTotal = 0;
  let collectedFineTotal = 0;

  allIssues.forEach((iss) => {
    const p = computePenalty(iss, policy);
    if (iss.status === 'Issued') {
      issuedCount += 1;
      if (p.isOverdue) {
        overdueCount += 1;
        pendingFineTotal += p.calculatedFine;
      }
    } else if (iss.status === 'Returned') {
      returnedCount += 1;
      if (iss.fineAmount > 0) {
        if (iss.finePaid) collectedFineTotal += Number(iss.fineAmount);
        else pendingFineTotal += Number(iss.fineAmount);
      }
    } else if (iss.status === 'Lost' && iss.fineAmount > 0) {
      if (iss.finePaid) collectedFineTotal += Number(iss.fineAmount);
      else pendingFineTotal += Number(iss.fineAmount);
    }
  });

  return sendSuccess(res, {
    totalTitles,
    totalCopies,
    availableCopies,
    issuedCount,
    overdueCount,
    returnedCount,
    pendingFineTotal,
    collectedFineTotal,
    policy,
  });
});

export const lookupStudentsForLibrary = asyncHandler(async (req, res) => {
  const students = await Student.find({ schoolId: req.schoolId, status: 'active' })
    .populate('classId', 'name')
    .populate('sectionId', 'name')
    .select('fullName studentId admissionNumber rollNumber guardianPhone classId sectionId')
    .sort({ classId: 1, fullName: 1 })
    .limit(500)
    .lean();
  return sendSuccess(res, students);
});

export const listBooks = asyncHandler(async (req, res) => {
  const filter = { schoolId: req.schoolId };
  if (req.query.category && req.query.category !== 'All') filter.category = req.query.category;
  if (req.query.search) {
    filter.$or = [
      { title: { $regex: req.query.search, $options: 'i' } },
      { author: { $regex: req.query.search, $options: 'i' } },
      { isbn: { $regex: req.query.search, $options: 'i' } },
      { accessionNumber: { $regex: req.query.search, $options: 'i' } },
    ];
  }
  const books = await LibraryBook.find(filter).sort({ createdAt: -1 }).limit(500).lean();
  return sendSuccess(res, books);
});

export const createBook = asyncHandler(async (req, res) => {
  const { title, author, isbn, accessionNumber, category, publisher, classLevel, shelfLocation, totalCopies, price, remarks } = req.body;
  if (!title || !String(title).trim()) throw new ApiError(400, 'Book title is required.');
  const copies = Math.max(1, Number(totalCopies || 1));

  const book = await LibraryBook.create({
    schoolId: req.schoolId,
    title: String(title).trim(),
    author: String(author || '').trim(),
    isbn: String(isbn || '').trim(),
    accessionNumber: String(accessionNumber || '').trim(),
    category: category || 'General',
    publisher: String(publisher || '').trim(),
    classLevel: String(classLevel || 'All Classes').trim(),
    shelfLocation: String(shelfLocation || '').trim(),
    totalCopies: copies,
    availableCopies: copies,
    price: Math.max(0, Number(price || 0)),
    remarks: String(remarks || '').trim(),
    addedBy: req.user._id,
  });
  await logAudit({ req, action: 'LIBRARY_BOOK_ADDED', entityType: 'LibraryBook', entityId: book._id, details: { title: book.title, totalCopies: copies } });
  return sendSuccess(res, book, 'Book added to library catalog.', 201);
});

export const updateBook = asyncHandler(async (req, res) => {
  const book = await LibraryBook.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!book) throw new ApiError(404, 'Book not found.');

  const issuedNow = Math.max(0, book.totalCopies - book.availableCopies);
  const fields = ['title', 'author', 'isbn', 'accessionNumber', 'category', 'publisher', 'classLevel', 'shelfLocation', 'price', 'remarks'];
  fields.forEach((f) => {
    if (req.body[f] !== undefined) book[f] = req.body[f];
  });
  if (req.body.totalCopies !== undefined) {
    const newTotal = Math.max(issuedNow, Number(req.body.totalCopies) || 1);
    book.totalCopies = newTotal;
    book.availableCopies = Math.max(0, newTotal - issuedNow);
  }
  await book.save();
  await logAudit({ req, action: 'LIBRARY_BOOK_UPDATED', entityType: 'LibraryBook', entityId: book._id, details: { title: book.title } });
  return sendSuccess(res, book, 'Book updated.');
});

export const deleteBook = asyncHandler(async (req, res) => {
  const activeIssues = await LibraryIssue.countDocuments({ schoolId: req.schoolId, bookId: req.params.id, status: 'Issued' });
  if (activeIssues > 0) {
    throw new ApiError(400, `Cannot delete book: ${activeIssues} copy/copies are currently issued to students.`);
  }
  const book = await LibraryBook.findOneAndDelete({ _id: req.params.id, schoolId: req.schoolId });
  if (!book) throw new ApiError(404, 'Book not found.');
  await LibraryIssue.deleteMany({ schoolId: req.schoolId, bookId: book._id });
  await logAudit({ req, action: 'LIBRARY_BOOK_DELETED', entityType: 'LibraryBook', entityId: book._id, details: { title: book.title } });
  return sendSuccess(res, null, 'Book deleted.');
});

export const listIssues = asyncHandler(async (req, res) => {
  const policy = await getSchoolPolicy(req.schoolId);
  const filter = { schoolId: req.schoolId };

  if (req.user.role === 'student') {
    const stu = await Student.findOne({ userId: req.user._id, schoolId: req.schoolId }).select('_id').lean();
    if (!stu) return sendSuccess(res, []);
    filter.studentId = stu._id;
  } else if (req.user.role === 'parent') {
    const kids = await Student.find({
      schoolId: req.schoolId,
      $or: [{ parentUserId: req.user._id }, { _id: { $in: req.parentProfile?.studentIds || [] } }],
    }).select('_id').lean();
    filter.studentId = { $in: kids.map((k) => k._id) };
  }

  if (req.query.status === 'Overdue') {
    filter.status = 'Issued';
    filter.dueDate = { $lt: new Date() };
  } else if (req.query.status && req.query.status !== 'All') {
    filter.status = req.query.status;
  }
  if (req.query.studentId) filter.studentId = req.query.studentId;

  const issues = await LibraryIssue.find(filter)
    .populate('bookId', 'title author isbn accessionNumber shelfLocation category price')
    .populate({
      path: 'studentId',
      select: 'fullName studentId admissionNumber rollNumber guardianPhone fatherName classId sectionId',
      populate: [
        { path: 'classId', select: 'name' },
        { path: 'sectionId', select: 'name' },
      ],
    })
    .sort({ issueDate: -1 })
    .limit(500)
    .lean();

  const enriched = issues.map((iss) => ({ ...iss, ...computePenalty(iss, policy) }));
  return sendSuccess(res, enriched);
});

export const issueBook = asyncHandler(async (req, res) => {
  const { bookId, studentId, issueDate, dueDate, remarks } = req.body;
  if (!bookId || !studentId) throw new ApiError(400, 'Please select both a book and a student.');

  const policy = await getSchoolPolicy(req.schoolId);
  const [book, student, activeCount] = await Promise.all([
    LibraryBook.findOne({ _id: bookId, schoolId: req.schoolId }),
    Student.findOne({ _id: studentId, schoolId: req.schoolId, status: 'active' }).lean(),
    LibraryIssue.countDocuments({ schoolId: req.schoolId, studentId, status: 'Issued' }),
  ]);
  if (!book) throw new ApiError(404, 'Book not found.');
  if (!student) throw new ApiError(404, 'Active student not found.');
  if (book.availableCopies <= 0) throw new ApiError(400, 'No available copies left for this book.');
  if (activeCount >= policy.maxBooksPerStudent) {
    throw new ApiError(400, `${student.fullName} already holds ${activeCount} book(s). Library limit is ${policy.maxBooksPerStudent} book(s) per student.`);
  }

  const already = await LibraryIssue.exists({ schoolId: req.schoolId, bookId, studentId, status: 'Issued' });
  if (already) throw new ApiError(409, 'This student already has a copy of this book issued.');

  const issueDt = issueDate ? new Date(issueDate) : new Date();
  const dueDt = dueDate ? new Date(dueDate) : new Date(issueDt.getTime() + policy.defaultBorrowDays * 86400000);
  if (startOfUtcDay(dueDt) < startOfUtcDay(issueDt)) {
    throw new ApiError(400, 'Return due date cannot be earlier than the issue date.');
  }

  const issue = await LibraryIssue.create({
    schoolId: req.schoolId,
    bookId: book._id,
    studentId: student._id,
    issueDate: issueDt,
    dueDate: dueDt,
    status: 'Issued',
    remarks: String(remarks || '').trim(),
    issuedBy: req.user._id,
    issuedByName: req.user.name || '',
  });

  book.availableCopies = Math.max(0, book.availableCopies - 1);
  await book.save();

  await logAudit({
    req,
    action: 'LIBRARY_BOOK_ISSUED',
    entityType: 'LibraryIssue',
    entityId: issue._id,
    details: { title: book.title, studentName: student.fullName, dueDate: dueDt.toISOString().slice(0, 10) },
  });

  return sendSuccess(res, issue, `"${book.title}" issued to ${student.fullName}. Return due: ${dueDt.toLocaleDateString('en-IN')}.`, 201);
});

export const renewIssue = asyncHandler(async (req, res) => {
  const policy = await getSchoolPolicy(req.schoolId);
  const issue = await LibraryIssue.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!issue) throw new ApiError(404, 'Issue record not found.');
  if (issue.status !== 'Issued') throw new ApiError(400, 'Only currently issued books can be renewed.');

  const extendDays = Math.min(60, Math.max(1, Number(req.body.days || policy.defaultBorrowDays)));
  const base = new Date(Math.max(new Date(issue.dueDate).getTime(), Date.now()));
  issue.dueDate = new Date(base.getTime() + extendDays * 86400000);
  await issue.save();

  await logAudit({
    req,
    action: 'LIBRARY_BOOK_RENEWED',
    entityType: 'LibraryIssue',
    entityId: issue._id,
    details: { newDueDate: issue.dueDate.toISOString().slice(0, 10), extendDays },
  });
  return sendSuccess(res, issue, `Due date extended to ${issue.dueDate.toLocaleDateString('en-IN')}.`);
});

export const returnBook = asyncHandler(async (req, res) => {
  const policy = await getSchoolPolicy(req.schoolId);
  const { fineAmount, finePaid = false, conditionOnReturn = 'Good', status = 'Returned', remarks = '' } = req.body;
  const issue = await LibraryIssue.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!issue) throw new ApiError(404, 'Issue record not found.');
  if (issue.status !== 'Issued') throw new ApiError(400, `Book is already marked as ${issue.status}.`);

  const autoCalc = computePenalty(issue, policy);
  const finalStatus = status === 'Lost' ? 'Lost' : 'Returned';
  const resolvedFine =
    fineAmount !== undefined && fineAmount !== ''
      ? Math.max(0, Number(fineAmount))
      : autoCalc.calculatedFine;

  issue.status = finalStatus;
  issue.returnedAt = new Date();
  issue.fineAmount = resolvedFine;
  issue.finePaid = resolvedFine === 0 ? true : Boolean(finePaid);
  if (resolvedFine > 0 && issue.finePaid && !issue.finePaymentId) {
    issue.finePaymentId = generatePaymentId('LIBPAY');
    issue.finePaidAt = new Date();
  }
  issue.conditionOnReturn = conditionOnReturn;
  issue.remarks = remarks || issue.remarks;
  issue.returnedTo = req.user._id;
  await issue.save();

  if (finalStatus === 'Returned') {
    const book = await LibraryBook.findById(issue.bookId);
    if (book) {
      book.availableCopies = Math.min(book.totalCopies, book.availableCopies + 1);
      await book.save();
    }
  }

  await logAudit({
    req,
    action: finalStatus === 'Lost' ? 'LIBRARY_BOOK_LOST' : 'LIBRARY_BOOK_RETURNED',
    entityType: 'LibraryIssue',
    entityId: issue._id,
    details: { status: finalStatus, fineAmount: resolvedFine, finePaid: issue.finePaid, overdueDays: autoCalc.overdueDays },
  });

  return sendSuccess(res, issue, finalStatus === 'Lost' ? 'Marked as lost.' : `Book returned. Penalty: ₹${resolvedFine}.`);
});

export const markFinePaid = asyncHandler(async (req, res) => {
  const issue = await LibraryIssue.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!issue) throw new ApiError(404, 'Issue record not found.');
  issue.finePaid = true;
  if (!issue.finePaymentId) {
    issue.finePaymentId = generatePaymentId('LIBPAY');
    issue.finePaidAt = new Date();
  }
  await issue.save();
  await logAudit({
    req,
    action: 'LIBRARY_FINE_PAID',
    entityType: 'LibraryIssue',
    entityId: issue._id,
    details: { fineAmount: issue.fineAmount, finePaymentId: issue.finePaymentId },
  });
  return sendSuccess(res, issue, `Penalty of ₹${issue.fineAmount} marked as PAID (ID: ${issue.finePaymentId}).`);
});

export const deleteIssueRecord = asyncHandler(async (req, res) => {
  const issue = await LibraryIssue.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!issue) throw new ApiError(404, 'Issue record not found.');
  if (issue.status === 'Issued') {
    const book = await LibraryBook.findById(issue.bookId);
    if (book) {
      book.availableCopies = Math.min(book.totalCopies, book.availableCopies + 1);
      await book.save();
    }
  }
  await issue.deleteOne();
  await logAudit({ req, action: 'LIBRARY_ISSUE_DELETED', entityType: 'LibraryIssue', entityId: issue._id });
  return sendSuccess(res, null, 'Issue record deleted.');
});

export const downloadLibrarySlipPdf = asyncHandler(async (req, res) => {
  const policy = await getSchoolPolicy(req.schoolId);
  const issue = await LibraryIssue.findOne({ _id: req.params.id, schoolId: req.schoolId })
    .populate('bookId', 'title author isbn accessionNumber shelfLocation')
    .populate({
      path: 'studentId',
      select: 'fullName studentId rollNumber guardianPhone classId sectionId',
      populate: [
        { path: 'classId', select: 'name' },
        { path: 'sectionId', select: 'name' },
      ],
    })
    .lean();
  if (!issue) throw new ApiError(404, 'Library record not found.');

  const school = await School.findById(req.schoolId).lean();
  const pen = computePenalty(issue, policy);

  const buf = await new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 36 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.roundedRect(36, 36, 523, 410, 10).lineWidth(1.5).strokeColor('#0F2A4A').stroke();
    doc.rect(36, 36, 523, 68).fill('#0F2A4A');
    doc.rect(36, 102, 523, 5).fill('#EA580C');
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(16).text(school?.name || 'ShikshaSetu School', 50, 50, { width: 495, align: 'center' });
    doc.fillColor('#FED7AA').font('Helvetica-Bold').fontSize(9.5).text('LIBRARY BOOK ISSUE / RETURN & PENALTY SLIP', 50, 76, { width: 495, align: 'center' });

    let y = 128;
    const rows = [
      ['Student Name', issue.studentId?.fullName || '-'],
      ['Student ID / Class / Roll', `${issue.studentId?.studentId || '-'}  |  ${issue.studentId?.classId?.name || ''}-${issue.studentId?.sectionId?.name || ''} (Roll #${issue.studentId?.rollNumber || '-'})`],
      ['Book Title & Author', `${issue.bookId?.title || '-'} (${issue.bookId?.author || '-'})`],
      ['Issue Date', new Date(issue.issueDate).toLocaleDateString('en-IN')],
      ['Return Due Date', new Date(issue.dueDate).toLocaleDateString('en-IN')],
      ['Actual Return Date', issue.returnedAt ? new Date(issue.returnedAt).toLocaleDateString('en-IN') : 'Not yet returned'],
      ['Status', pen.isOverdue ? `OVERDUE (${pen.overdueDays} days late)` : issue.status],
      ['Penalty Rate', `INR ${policy.penaltyPerDay}/day (Grace: ${policy.graceDays} day(s))`],
    ];
    rows.forEach(([k, v], i) => {
      doc.rect(56, y, 483, 24).fillAndStroke(i % 2 === 0 ? '#FFFFFF' : '#F8FAFC', '#E2E8F0');
      doc.fillColor('#64748B').font('Helvetica-Bold').fontSize(9).text(k, 68, y + 7, { width: 160 });
      doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(9.2).text(String(v), 235, y + 7, { width: 290 });
      y += 24;
    });

    y += 18;
    doc.roundedRect(56, y, 483, 52, 8).fillAndStroke(pen.calculatedFine > 0 && !issue.finePaid ? '#FEF2F2' : '#ECFDF5', pen.calculatedFine > 0 && !issue.finePaid ? '#EF4444' : '#10B981');
    doc.fillColor('#0F2A4A').font('Helvetica-Bold').fontSize(10).text('TOTAL PENALTY AMOUNT', 72, y + 12);
    doc.fontSize(18).text(`INR ${pen.calculatedFine}/-`, 72, y + 26);
    doc.fontSize(10).text(
      pen.calculatedFine === 0
        ? 'NO PENALTY'
        : issue.finePaid
        ? `STATUS: PAID${issue.finePaymentId ? `\nID: ${issue.finePaymentId}` : ''}`
        : 'STATUS: DUE',
      300,
      y + 14,
      { width: 225, align: 'right' }
    );

    y += 78;
    doc.moveTo(380, y + 18).lineTo(525, y + 18).lineWidth(0.7).strokeColor('#64748B').stroke();
    doc.fillColor('#0F2A4A').font('Helvetica-Bold').fontSize(8.5).text('Librarian Signature', 380, y + 22, { width: 145, align: 'center' });
    doc.end();
  });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="LibrarySlip_${issue.studentId?.studentId || 'Book'}.pdf"`);
  return res.send(buf);
});
