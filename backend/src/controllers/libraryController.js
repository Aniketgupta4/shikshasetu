import { LibraryBook, LibraryIssue, Student } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../utils/audit.js';

export const getLibraryOverview = asyncHandler(async (req, res) => {
  const sid = req.schoolId;
  const now = new Date();
  const [books, issuedCount, overdueCount, returnedCount] = await Promise.all([
    LibraryBook.find({ schoolId: sid }).select('totalCopies availableCopies').lean(),
    LibraryIssue.countDocuments({ schoolId: sid, status: 'Issued' }),
    LibraryIssue.countDocuments({ schoolId: sid, status: 'Issued', dueDate: { $lt: now } }),
    LibraryIssue.countDocuments({ schoolId: sid, status: 'Returned' }),
  ]);

  const totalTitles = books.length;
  const totalCopies = books.reduce((s, b) => s + Number(b.totalCopies || 0), 0);
  const availableCopies = books.reduce((s, b) => s + Number(b.availableCopies || 0), 0);

  return sendSuccess(res, {
    totalTitles,
    totalCopies,
    availableCopies,
    issuedCount,
    overdueCount,
    returnedCount,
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
    .populate('bookId', 'title author isbn accessionNumber shelfLocation category')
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

  const now = Date.now();
  const enriched = issues.map((iss) => {
    const dueMs = new Date(iss.dueDate).getTime();
    const isOverdue = iss.status === 'Issued' && dueMs < now;
    const overdueDays = isOverdue ? Math.ceil((now - dueMs) / 86400000) : 0;
    return { ...iss, isOverdue, overdueDays };
  });

  return sendSuccess(res, enriched);
});

export const issueBook = asyncHandler(async (req, res) => {
  const { bookId, studentId, dueDate, remarks } = req.body;
  if (!bookId || !studentId) throw new ApiError(400, 'Please select both a book and a student.');

  const [book, student] = await Promise.all([
    LibraryBook.findOne({ _id: bookId, schoolId: req.schoolId }),
    Student.findOne({ _id: studentId, schoolId: req.schoolId, status: 'active' }).lean(),
  ]);
  if (!book) throw new ApiError(404, 'Book not found.');
  if (!student) throw new ApiError(404, 'Active student not found.');
  if (book.availableCopies <= 0) {
    throw new ApiError(400, 'No available copies left for this book.');
  }

  const already = await LibraryIssue.exists({ schoolId: req.schoolId, bookId, studentId, status: 'Issued' });
  if (already) {
    throw new ApiError(409, 'This student already has a copy of this book issued.');
  }

  const due = dueDate ? new Date(dueDate) : new Date(Date.now() + 14 * 86400000);
  const issue = await LibraryIssue.create({
    schoolId: req.schoolId,
    bookId: book._id,
    studentId: student._id,
    issueDate: new Date(),
    dueDate: due,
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
    details: { title: book.title, studentName: student.fullName, studentId: student.studentId },
  });

  return sendSuccess(res, issue, `"${book.title}" issued to ${student.fullName}.`, 201);
});

export const returnBook = asyncHandler(async (req, res) => {
  const { fineAmount = 0, finePaid = false, conditionOnReturn = 'Good', status = 'Returned', remarks = '' } = req.body;
  const issue = await LibraryIssue.findOne({ _id: req.params.id, schoolId: req.schoolId });
  if (!issue) throw new ApiError(404, 'Issue record not found.');
  if (issue.status !== 'Issued') {
    throw new ApiError(400, `Book is already marked as ${issue.status}.`);
  }

  const finalStatus = status === 'Lost' ? 'Lost' : 'Returned';
  issue.status = finalStatus;
  issue.returnedAt = new Date();
  issue.fineAmount = Math.max(0, Number(fineAmount || 0));
  issue.finePaid = Boolean(finePaid);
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
    details: { status: finalStatus, fineAmount: issue.fineAmount },
  });

  return sendSuccess(res, issue, finalStatus === 'Lost' ? 'Marked as lost.' : 'Book returned successfully.');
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
