import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  BookOpen,
  Plus,
  Search,
  Trash2,
  Edit2,
  RotateCcw,
  AlertTriangle,
  MessageCircle,
  History,
  UserCheck,
} from 'lucide-react';
import { api, getApiError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { useToast } from '../../components/ui/Toast';
import {
  Button,
  Card,
  PageHeader,
  StatCard,
  StatusBadge,
  Modal,
  Field,
  Pagination,
  EmptyState,
  inputCls,
} from '../../components/ui';
import { HistoryModal, useClientPagination } from '../../components/ui/DataExtras';
import { formatDate } from '../../utils/format';

const CATEGORIES = ['Textbook', 'Reference', 'Science', 'Mathematics', 'Literature', 'History', 'Competitive Exam', 'Magazine', 'General'];

export const LibraryPage: React.FC = () => {
  const { user } = useAuth();
  const { lang } = useLanguage();
  const hi = lang === 'hi';
  const toast = useToast();
  const isStaff = user?.role === 'super_admin' || user?.role === 'librarian';
  const isAdmin = user?.role === 'super_admin' || user?.role === 'librarian';

  const [tab, setTab] = useState<'catalog' | 'issues' | 'overdue'>(isStaff ? 'issues' : 'issues');
  const [overview, setOverview] = useState<any>({});
  const [books, setBooks] = useState<any[]>([]);
  const [issues, setIssues] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [historyOpen, setHistoryOpen] = useState(false);

  // Add/Edit Book Modal
  const [bookModal, setBookModal] = useState(false);
  const [editBook, setEditBook] = useState<any | null>(null);
  const [bookForm, setBookForm] = useState({
    title: '', author: '', isbn: '', accessionNumber: '', category: 'General',
    publisher: '', classLevel: 'All Classes', shelfLocation: '', totalCopies: '1', price: '0', remarks: '',
  });

  // Issue Book Modal
  const [issueModal, setIssueModal] = useState(false);
  const [issueForm, setIssueForm] = useState({
    bookId: '', studentId: '',
    dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    remarks: '',
  });

  // Return Book Modal
  const [returnTarget, setReturnTarget] = useState<any | null>(null);
  const [returnForm, setReturnForm] = useState({ fineAmount: '0', finePaid: false, conditionOnReturn: 'Good', status: 'Returned', remarks: '' });

  const load = useCallback(async () => {
    try {
      const [bRes, iRes] = await Promise.all([
        api.get('/library/books', { params: { category, search: search || undefined } }),
        api.get('/library/issues', { params: { status: tab === 'overdue' ? 'Overdue' : 'All' } }),
      ]);
      setBooks(bRes.data.data || []);
      setIssues(iRes.data.data || []);
      if (isStaff) {
        const [ovRes, stRes] = await Promise.all([
          api.get('/library/overview'),
          api.get('/library/students-lookup'),
        ]);
        setOverview(ovRes.data.data || {});
        setStudents(stRes.data.data || []);
      }
    } catch (err) {
      toast.error(getApiError(err));
    }
  }, [category, search, tab, isStaff, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const filteredIssues = useMemo(() => {
    const q = search.trim().toLowerCase();
    const base = tab === 'overdue' ? issues.filter((i) => i.isOverdue) : issues;
    if (!q) return base;
    return base.filter((i) =>
      String(i.bookId?.title || '').toLowerCase().includes(q) ||
      String(i.studentId?.fullName || '').toLowerCase().includes(q) ||
      String(i.studentId?.studentId || '').toLowerCase().includes(q) ||
      String(i.studentId?.rollNumber || '').toLowerCase().includes(q)
    );
  }, [issues, tab, search]);

  const bookPage = useClientPagination(books, 12);
  const issuePage = useClientPagination(filteredIssues, 12);

  const openAddBook = () => {
    setEditBook(null);
    setBookForm({ title: '', author: '', isbn: '', accessionNumber: '', category: 'General', publisher: '', classLevel: 'All Classes', shelfLocation: '', totalCopies: '1', price: '0', remarks: '' });
    setBookModal(true);
  };

  const openEditBook = (b: any) => {
    setEditBook(b);
    setBookForm({
      title: b.title || '', author: b.author || '', isbn: b.isbn || '', accessionNumber: b.accessionNumber || '',
      category: b.category || 'General', publisher: b.publisher || '', classLevel: b.classLevel || 'All Classes',
      shelfLocation: b.shelfLocation || '', totalCopies: String(b.totalCopies || 1), price: String(b.price || 0), remarks: b.remarks || '',
    });
    setBookModal(true);
  };

  const saveBook = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = { ...bookForm, totalCopies: Number(bookForm.totalCopies) || 1, price: Number(bookForm.price) || 0 };
      if (editBook) {
        await api.put(`/library/books/${editBook._id}`, payload);
        toast.success(hi ? 'पुस्तक अपडेट हुई।' : 'Book updated.');
      } else {
        await api.post('/library/books', payload);
        toast.success(hi ? 'पुस्तक कैटलॉग में जोड़ी गई।' : 'Book added to catalog.');
      }
      setBookModal(false);
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const deleteBook = async (b: any) => {
    if (!confirm(hi ? `"${b.title}" पुस्तक हटाएँ?` : `Delete "${b.title}" from catalog?`)) return;
    try {
      await api.delete(`/library/books/${b._id}`);
      toast.success(hi ? 'पुस्तक हटाई गई।' : 'Book deleted.');
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const submitIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/library/issues', issueForm);
      toast.success(data.message || 'Book issued.');
      setIssueModal(false);
      setIssueForm({ bookId: '', studentId: '', dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10), remarks: '' });
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const submitReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnTarget) return;
    try {
      await api.patch(`/library/issues/${returnTarget._id}/return`, {
        ...returnForm,
        fineAmount: Number(returnForm.fineAmount) || 0,
      });
      toast.success(hi ? 'पुस्तक वापसी दर्ज हो गई।' : 'Book return recorded.');
      setReturnTarget(null);
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const deleteIssue = async (id: string) => {
    if (!confirm(hi ? 'यह रिकॉर्ड हटाएँ?' : 'Delete this issue record?')) return;
    try {
      await api.delete(`/library/issues/${id}`);
      toast.success(hi ? 'रिकॉर्ड हटाया गया।' : 'Record deleted.');
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const sendOverdueWa = (iss: any) => {
    const stu = iss.studentId;
    const ph = String(stu?.guardianPhone || '').replace(/\D/g, '').replace(/^(\d{10})$/, '91$1');
    const msg = hi
      ? `नमस्ते अभिभावक,\nपुस्तकालय अनुस्मारक: ${stu?.fullName} (${stu?.classId?.name || ''}) द्वारा ली गई पुस्तक "${iss.bookId?.title}" की वापसी तिथि ${formatDate(iss.dueDate)} निकल चुकी है (${iss.overdueDays} दिन विलंब)। कृपया शीघ्र जमा करें।\n— ShikshaSetu पुस्तकालय`
      : `Library Reminder:\nThe book "${iss.bookId?.title}" issued to ${stu?.fullName} (${stu?.classId?.name || ''}) was due on ${formatDate(iss.dueDate)} (${iss.overdueDays} day(s) overdue). Please return it promptly.\n— ShikshaSetu Library`;
    window.open(`https://wa.me/${ph}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={hi ? 'पुस्तकालय प्रबंधन प्रणाली (Library)' : 'Library Management System'}
        subtitle={
          isStaff
            ? (hi ? 'पुस्तक सूची, विद्यार्थियों को जारी/वापसी विवरण, रोल नंबर और विलंबित पुस्तकों का पूर्ण प्रबंधन' : 'Manage book catalog, view complete student details for every issued book, returns, fines & overdue alerts')
            : (hi ? 'विद्यालय पुस्तकालय की पुस्तकें और आपकी जारी की गई पुस्तकों का विवरण' : 'Browse available library books and track your issued books & return due dates')
        }
        actions={
          isStaff ? (
            <div className="flex flex-wrap gap-2">
              {isAdmin && (
                <Button size="sm" variant="outline" onClick={() => setHistoryOpen(true)}>
                  <History className="w-4 h-4" /> {hi ? 'इतिहास' : 'History'}
                </Button>
              )}
              <Button size="sm" variant="outline" onClick={() => { setIssueForm({ bookId: books.find((b) => b.availableCopies > 0)?._id || '', studentId: '', dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10), remarks: '' }); setIssueModal(true); }}>
                <UserCheck className="w-4 h-4" /> {hi ? 'पुस्तक जारी करें' : 'Issue Book'}
              </Button>
              <Button size="sm" onClick={openAddBook}>
                <Plus className="w-4 h-4" /> {hi ? 'नई पुस्तक' : 'Add Book'}
              </Button>
            </div>
          ) : undefined
        }
      />

      {isStaff && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label={hi ? 'कुल शीर्षक' : 'Total Titles'} value={overview.totalTitles ?? 0} icon={<BookOpen className="w-5 h-5" />} accent="navy" />
          <StatCard label={hi ? 'उपलब्ध प्रतियाँ' : 'Available Copies'} value={`${overview.availableCopies ?? 0} / ${overview.totalCopies ?? 0}`} icon={<BookOpen className="w-5 h-5" />} accent="emerald" />
          <StatCard label={hi ? 'जारी पुस्तकें' : 'Currently Issued'} value={overview.issuedCount ?? 0} icon={<UserCheck className="w-5 h-5" />} accent="blue" />
          <StatCard label={hi ? 'विलंबित (Overdue)' : 'Overdue Books'} value={overview.overdueCount ?? 0} icon={<AlertTriangle className="w-5 h-5" />} accent="red" />
        </div>
      )}

      {/* Tabs + Search */}
      <Card className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            ['issues', isStaff ? (hi ? 'जारी व छात्र रिकॉर्ड' : 'Issued & Student Records') : (hi ? 'मेरी जारी पुस्तकें' : 'My Issued Books')],
            ['catalog', hi ? 'पुस्तक कैटलॉग' : 'Book Catalog'],
            ...(isStaff ? [['overdue', `${hi ? 'विलंबित' : 'Overdue'} (${overview.overdueCount ?? 0})`]] : []),
          ].map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k as any)}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold border transition cursor-pointer ${
                tab === k ? 'bg-orange-600 text-white border-orange-600' : 'bg-white text-slate-700 border-slate-200 hover:bg-orange-50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          {tab === 'catalog' && (
            <select className={`${inputCls} w-40`} value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="All">{hi ? 'सभी श्रेणियाँ' : 'All Categories'}</option>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          )}
          <div className="relative w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input className={`${inputCls} pl-9`} value={search} onChange={(e) => setSearch(e.target.value)} placeholder={hi ? 'पुस्तक, छात्र या ID खोजें...' : 'Search book, student, ID...'} />
          </div>
        </div>
      </Card>

      {/* Catalog Tab */}
      {tab === 'catalog' && (
        <Card className="overflow-hidden">
          {books.length === 0 ? (
            <EmptyState title={hi ? 'पुस्तकालय में अभी कोई पुस्तक नहीं है' : 'No books in catalog yet'} />
          ) : (
            <div className="ss-table-wrap">
              <table className="ss-table">
                <thead>
                  <tr>
                    <th>{hi ? 'पुस्तक / लेखक' : 'Book / Author'}</th>
                    <th>{hi ? 'श्रेणी / कक्षा' : 'Category / Class'}</th>
                    <th>ISBN / Shelf</th>
                    <th>{hi ? 'प्रतियाँ' : 'Copies'}</th>
                    {isStaff && <th>{hi ? 'कार्य' : 'Actions'}</th>}
                  </tr>
                </thead>
                <tbody>
                  {bookPage.pageItems.map((b) => (
                    <tr key={b._id}>
                      <td className="text-xs">
                        <p className="font-bold text-navy-900">{b.title}</p>
                        <p className="text-[11px] text-slate-500">{b.author || '-'} {b.publisher ? `• ${b.publisher}` : ''}</p>
                      </td>
                      <td className="text-xs">
                        <span className="px-2 py-0.5 rounded bg-orange-50 text-orange-800 text-[10px] font-bold">{b.category}</span>
                        <p className="text-[11px] text-slate-500 mt-0.5">{b.classLevel}</p>
                      </td>
                      <td className="text-xs font-mono">
                        <p>{b.isbn || '-'}</p>
                        <p className="text-[11px] text-slate-500 font-sans">{b.shelfLocation || '-'}</p>
                      </td>
                      <td className="text-xs">
                        <span className={`font-bold px-2 py-0.5 rounded-full ${b.availableCopies > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
                          {b.availableCopies} / {b.totalCopies}
                        </span>
                      </td>
                      {isStaff && (
                        <td>
                          <div className="flex gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={b.availableCopies <= 0}
                              onClick={() => {
                                setIssueForm({ bookId: b._id, studentId: '', dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10), remarks: '' });
                                setIssueModal(true);
                              }}
                            >
                              {hi ? 'जारी करें' : 'Issue'}
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => openEditBook(b)}><Edit2 className="w-3.5 h-3.5" /></Button>
                            {isAdmin && <Button size="sm" variant="danger" onClick={() => deleteBook(b)}><Trash2 className="w-3.5 h-3.5" /></Button>}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pagination page={bookPage.page} totalPages={bookPage.totalPages} total={bookPage.total} onPageChange={bookPage.setPage} />
        </Card>
      )}

      {/* Issued & Overdue Student Records Tab */}
      {(tab === 'issues' || tab === 'overdue') && (
        <Card className="overflow-hidden">
          {filteredIssues.length === 0 ? (
            <EmptyState title={tab === 'overdue' ? (hi ? 'कोई विलंबित पुस्तक नहीं है!' : 'No overdue books!') : (hi ? 'कोई जारी पुस्तक रिकॉर्ड नहीं है' : 'No issued book records yet')} />
          ) : (
            <div className="ss-table-wrap">
              <table className="ss-table">
                <thead>
                  <tr>
                    <th>{hi ? 'विद्यार्थी विवरण (ID / कक्षा / रोल)' : 'Student Details (ID / Class / Roll)'}</th>
                    <th>{hi ? 'पुस्तक' : 'Book Issued'}</th>
                    <th>{hi ? 'जारी / अंतिम तिथि' : 'Issued / Due Date'}</th>
                    <th>{hi ? 'स्थिति / जुर्माना' : 'Status / Fine'}</th>
                    {isStaff && <th>{hi ? 'कार्य' : 'Actions'}</th>}
                  </tr>
                </thead>
                <tbody>
                  {issuePage.pageItems.map((iss) => {
                    const stu = iss.studentId;
                    return (
                      <tr key={iss._id} className={iss.isOverdue ? 'bg-red-50/40' : ''}>
                        <td className="text-xs">
                          <p className="font-bold text-navy-900">{stu?.fullName || '-'}</p>
                          <p className="text-[11px] text-slate-600">
                            <span className="font-mono font-semibold text-orange-700">{stu?.studentId}</span> •{' '}
                            {stu?.classId?.name || '-'} - {stu?.sectionId?.name || '-'} {stu?.rollNumber ? `(Roll #${stu.rollNumber})` : ''}
                          </p>
                          {stu?.guardianPhone && <p className="text-[10px] text-slate-500">Ph: {stu.guardianPhone}</p>}
                        </td>
                        <td className="text-xs">
                          <p className="font-bold text-navy-900">{iss.bookId?.title || '-'}</p>
                          <p className="text-[11px] text-slate-500">{iss.bookId?.author || ''} {iss.bookId?.shelfLocation ? `• ${iss.bookId.shelfLocation}` : ''}</p>
                        </td>
                        <td className="text-xs">
                          <p>{formatDate(iss.issueDate)}</p>
                          <p className={`text-[11px] font-semibold ${iss.isOverdue ? 'text-red-700' : 'text-slate-500'}`}>
                            Due: {formatDate(iss.dueDate)} {iss.isOverdue ? `(${iss.overdueDays}d late)` : ''}
                          </p>
                        </td>
                        <td className="text-xs">
                          <StatusBadge status={iss.isOverdue ? 'Overdue' : iss.status} />
                          {iss.fineAmount > 0 && (
                            <p className="text-[10px] font-bold text-red-700 mt-0.5">
                              Fine: ₹{iss.fineAmount} ({iss.finePaid ? 'Paid' : 'Due'})
                            </p>
                          )}
                        </td>
                        {isStaff && (
                          <td>
                            <div className="flex flex-wrap gap-1.5">
                              {iss.status === 'Issued' && (
                                <Button
                                  size="sm"
                                  variant="success"
                                  onClick={() => {
                                    setReturnTarget(iss);
                                    setReturnForm({
                                      fineAmount: String(iss.isOverdue ? iss.overdueDays * 5 : 0),
                                      finePaid: false,
                                      conditionOnReturn: 'Good',
                                      status: 'Returned',
                                      remarks: '',
                                    });
                                  }}
                                >
                                  <RotateCcw className="w-3.5 h-3.5" /> {hi ? 'वापस लें' : 'Return'}
                                </Button>
                              )}
                              {iss.isOverdue && stu?.guardianPhone && (
                                <button
                                  type="button"
                                  onClick={() => sendOverdueWa(iss)}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                                >
                                  <MessageCircle className="w-3 h-3" /> WA
                                </button>
                              )}
                              {isAdmin && (
                                <Button size="sm" variant="outline" onClick={() => deleteIssue(iss._id)}>
                                  <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                                </Button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <Pagination page={issuePage.page} totalPages={issuePage.totalPages} total={issuePage.total} onPageChange={issuePage.setPage} />
        </Card>
      )}

      {/* Add/Edit Book Modal */}
      <Modal open={bookModal} onClose={() => setBookModal(false)} title={editBook ? (hi ? 'पुस्तक संपादित करें' : 'Edit Book') : (hi ? 'नई पुस्तक जोड़ें' : 'Add New Book')} maxWidthClass="max-w-xl">
        <form onSubmit={saveBook} className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label={hi ? 'पुस्तक का नाम' : 'Book Title'} required><input className={inputCls} required value={bookForm.title} onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })} /></Field>
            <Field label={hi ? 'लेखक' : 'Author'}><input className={inputCls} value={bookForm.author} onChange={(e) => setBookForm({ ...bookForm, author: e.target.value })} /></Field>
            <Field label="ISBN"><input className={inputCls} value={bookForm.isbn} onChange={(e) => setBookForm({ ...bookForm, isbn: e.target.value })} /></Field>
            <Field label={hi ? 'श्रेणी' : 'Category'}>
              <select className={inputCls} value={bookForm.category} onChange={(e) => setBookForm({ ...bookForm, category: e.target.value })}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
            <Field label={hi ? 'कुल प्रतियाँ' : 'Total Copies'} required><input type="number" min={1} className={inputCls} required value={bookForm.totalCopies} onChange={(e) => setBookForm({ ...bookForm, totalCopies: e.target.value })} /></Field>
            <Field label={hi ? 'रैक / शेल्फ' : 'Shelf Location'}><input className={inputCls} placeholder="e.g. Rack A-2" value={bookForm.shelfLocation} onChange={(e) => setBookForm({ ...bookForm, shelfLocation: e.target.value })} /></Field>
            <Field label={hi ? 'कक्षा स्तर' : 'Class Suitability'}><input className={inputCls} value={bookForm.classLevel} onChange={(e) => setBookForm({ ...bookForm, classLevel: e.target.value })} /></Field>
            <Field label={hi ? 'मूल्य (₹)' : 'Price (₹)'}><input type="number" min={0} className={inputCls} value={bookForm.price} onChange={(e) => setBookForm({ ...bookForm, price: e.target.value })} /></Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setBookModal(false)}>{hi ? 'रद्द करें' : 'Cancel'}</Button>
            <Button type="submit" size="sm">{hi ? 'सुरक्षित करें' : 'Save Book'}</Button>
          </div>
        </form>
      </Modal>

      {/* Issue Book Modal */}
      <Modal open={issueModal} onClose={() => setIssueModal(false)} title={hi ? 'विद्यार्थी को पुस्तक जारी करें' : 'Issue Book to Student'} maxWidthClass="max-w-md">
        <form onSubmit={submitIssue} className="space-y-4">
          <Field label={hi ? 'पुस्तक चुनें' : 'Select Book'} required>
            <select className={inputCls} required value={issueForm.bookId} onChange={(e) => setIssueForm({ ...issueForm, bookId: e.target.value })}>
              <option value="">Choose available book...</option>
              {books.filter((b) => b.availableCopies > 0).map((b) => (
                <option key={b._id} value={b._id}>{b.title} ({b.availableCopies} avail)</option>
              ))}
            </select>
          </Field>
          <Field label={hi ? 'विद्यार्थी चुनें' : 'Select Student'} required>
            <select className={inputCls} required value={issueForm.studentId} onChange={(e) => setIssueForm({ ...issueForm, studentId: e.target.value })}>
              <option value="">Choose student...</option>
              {students.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.fullName} — {s.classId?.name || ''}-{s.sectionId?.name || ''} {s.rollNumber ? `(Roll ${s.rollNumber})` : ''} [{s.studentId}]
                </option>
              ))}
            </select>
          </Field>
          <Field label={hi ? 'वापसी की अंतिम तिथि' : 'Due Date'} required>
            <input type="date" className={inputCls} required value={issueForm.dueDate} onChange={(e) => setIssueForm({ ...issueForm, dueDate: e.target.value })} />
          </Field>
          <Field label={hi ? 'टिप्पणी' : 'Remarks'}><input className={inputCls} value={issueForm.remarks} onChange={(e) => setIssueForm({ ...issueForm, remarks: e.target.value })} /></Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setIssueModal(false)}>Cancel</Button>
            <Button type="submit" size="sm">Issue Book</Button>
          </div>
        </form>
      </Modal>

      {/* Return Book Modal */}
      <Modal open={Boolean(returnTarget)} onClose={() => setReturnTarget(null)} title={hi ? 'पुस्तक वापसी दर्ज करें' : 'Record Book Return'} maxWidthClass="max-w-md">
        {returnTarget && (
          <form onSubmit={submitReturn} className="space-y-3">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
              <p className="font-bold text-navy-900">{returnTarget.bookId?.title}</p>
              <p className="text-slate-600">{returnTarget.studentId?.fullName} ({returnTarget.studentId?.studentId})</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label={hi ? 'स्थिति' : 'Return Status'}>
                <select className={inputCls} value={returnForm.status} onChange={(e) => setReturnForm({ ...returnForm, status: e.target.value })}>
                  <option value="Returned">Returned</option>
                  <option value="Lost">Lost</option>
                </select>
              </Field>
              <Field label={hi ? 'किताब की हालत' : 'Condition'}>
                <select className={inputCls} value={returnForm.conditionOnReturn} onChange={(e) => setReturnForm({ ...returnForm, conditionOnReturn: e.target.value })}>
                  <option>Good</option><option>Fair</option><option>Damaged</option>
                </select>
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3 items-end">
              <Field label={hi ? 'जुर्माना (₹)' : 'Late Fine (₹)'}>
                <input type="number" min={0} className={inputCls} value={returnForm.fineAmount} onChange={(e) => setReturnForm({ ...returnForm, fineAmount: e.target.value })} />
              </Field>
              <label className="flex items-center gap-2 text-xs font-bold pb-2.5 cursor-pointer">
                <input type="checkbox" checked={returnForm.finePaid} onChange={(e) => setReturnForm({ ...returnForm, finePaid: e.target.checked })} />
                Fine Paid
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setReturnTarget(null)}>Cancel</Button>
              <Button type="submit" size="sm" variant="success">Confirm Return</Button>
            </div>
          </form>
        )}
      </Modal>

      <HistoryModal open={historyOpen} onClose={() => setHistoryOpen(false)} entityType="LibraryIssue" title={hi ? 'पुस्तकालय इतिहास' : 'Library Issue History'} />
    </div>
  );
};
