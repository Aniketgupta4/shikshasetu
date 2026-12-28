import React, { useEffect, useState, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { Eye, Search, Download, CheckCircle2, XCircle, AlertTriangle, UserCheck, Trash2, Copy, MessageCircle, FileDown } from 'lucide-react';
import { api, getApiError } from '../../services/api';
import { useToast } from '../../components/ui/Toast';
import {
  Button,
  Card,
  PageHeader,
  StatusBadge,
  Modal,
  Field,
  inputCls,
  EmptyState,
  TableSkeleton,
  Pagination,
} from '../../components/ui';
import { DocumentPreviewModal } from '../../components/ui/DocumentPreviewModal';
import { WhatsAppButton } from '../../components/ui/WhatsAppButton';
import { formatDate, formatDateTime, downloadProtectedFile } from '../../utils/format';

export const AdmissionsPage: React.FC = () => {
  const { id: routeAppId } = useParams();
  const toast = useToast();
  const [items, setItems] = useState<any[]>([]);
  const [stats, setStats] = useState<any>({});
  const [meta, setMeta] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [classes, setClasses] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>([]);
  const [filters, setFilters] = useState({ search: '', status: '', classId: '', page: 1 });

  const [detail, setDetail] = useState<any | null>(null);
  const [previewDoc, setPreviewDoc] = useState<any | null>(null);
  const [actionRemarks, setActionRemarks] = useState('');
  const [enrollSectionId, setEnrollSectionId] = useState('');
  const [enrollRoll, setEnrollRoll] = useState('');
  const [enrolledCreds, setEnrolledCreds] = useState<any | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admissions', { params: filters });
      setItems(data.data.items || []);
      setStats(data.data.stats || {});
      setMeta(data.meta || { total: 0, page: 1, totalPages: 1 });
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
  }, [filters, toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    api.get('/academic/classes').then((r) => setClasses(r.data.data || []));
  }, []);

  const openDetail = useCallback(async (id: string) => {
    try {
      const { data } = await api.get(`/admissions/${id}`);
      setDetail(data.data);
      setActionRemarks(data.data.application.remarks || '');
      const clsId = data.data.application.requestedClassId?._id;
      if (clsId) {
        const sr = await api.get('/academic/sections', { params: { classId: clsId } });
        setSections(sr.data.data || []);
        setEnrollSectionId(sr.data.data?.[0]?._id || '');
      }
    } catch (err) {
      toast.error(getApiError(err));
    }
  }, [toast]);

  useEffect(() => {
    if (routeAppId) openDetail(routeAppId);
  }, [routeAppId, openDetail]);

  const handleStatusUpdate = async (status: string) => {
    if (!detail) return;
    try {
      await api.patch(`/admissions/${detail.application._id}/status`, {
        status,
        remarks: actionRemarks,
        correctionMessage: status === 'Correction Requested' ? actionRemarks : undefined,
      });
      toast.success(`Application marked as ${status}.`);
      await openDetail(detail.application._id);
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleVerifyDoc = async (docId: string, verificationStatus: 'Verified' | 'Rejected') => {
    try {
      await api.patch(`/documents/${docId}/verify`, { verificationStatus });
      toast.success(`Document marked ${verificationStatus}.`);
      if (detail) await openDetail(detail.application._id);
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleDeleteApp = async (a: any) => {
    if (!confirm(`Delete admission application ${a.applicationId} (${a.studentName}) and its uploaded documents permanently?`)) return;
    try {
      await api.delete(`/admissions/${a._id}`);
      toast.success('Application deleted.');
      if (detail?.application?._id === a._id) setDetail(null);
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleEnroll = async (approveFirst = false) => {
    if (!detail) return;
    try {
      const { data } = await api.post(`/admissions/${detail.application._id}/enroll`, {
        sectionId: enrollSectionId || undefined,
        rollNumber: enrollRoll || undefined,
        approveFirst,
        remarks: actionRemarks || undefined,
      });
      toast.success(data.message);
      if (data.data?.credentials) {
        setEnrolledCreds({
          ...data.data.credentials,
          studentObjectId: data.data.student?._id,
        });
      }
      await openDetail(detail.application._id);
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const downloadEnrolledSlipPdf = async (creds: any) => {
    try {
      const res = await api.post('/students/credentials-slip-pdf', creds, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `LoginSlip_${creds.studentId || 'Student'}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Online Admissions Management"
        subtitle="Review applications, verify private documents, request corrections & enroll approved students"
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => downloadProtectedFile('/reports/admissions/export?format=excel', 'admissions-report.xlsx')}
          >
            <Download className="w-4 h-4" /> Export Excel
          </Button>
        }
      />

      {/* Stats Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {[
          ['Total', stats.total || 0, ''],
          ['New', stats.newSubmitted || 0, 'Submitted'],
          ['Pending Review', stats.pendingVerification || 0, 'Under Review'],
          ['Docs Pending', stats.documentsPending || 0, 'Documents Pending'],
          ['Approved', stats.approved || 0, 'Approved'],
          ['Rejected', stats.rejected || 0, 'Rejected'],
          ['Enrolled', stats.enrolled || 0, 'Enrolled'],
        ].map(([label, val, statusKey]) => (
          <button
            key={String(label)}
            type="button"
            onClick={() => setFilters((f) => ({ ...f, status: String(statusKey), page: 1 }))}
            className={`text-left p-3 rounded-xl border transition cursor-pointer ${
              filters.status === statusKey && statusKey !== ''
                ? 'bg-navy-900 text-white border-navy-900'
                : 'bg-white text-slate-900 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <p className="text-[11px] font-semibold opacity-75">{label}</p>
            <p className="text-xl font-extrabold tabular-nums mt-0.5">{val}</p>
          </button>
        ))}
      </div>

      {/* Filter Bar */}
      <Card className="p-4">
        <search>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-5 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="search"
                value={filters.search}
                onChange={(e) => setFilters({ ...filters, search: e.target.value, page: 1 })}
                placeholder="Search by student name, application ID, mobile..."
                className={`${inputCls} pl-9`}
              />
            </div>
            <div className="sm:col-span-3">
              <select
                value={filters.classId}
                onChange={(e) => setFilters({ ...filters, classId: e.target.value, page: 1 })}
                className={inputCls}
                aria-label="Filter by class"
              >
                <option value="">All Classes</option>
                {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
            </div>
            <div className="sm:col-span-3">
              <select
                value={filters.status}
                onChange={(e) => setFilters({ ...filters, status: e.target.value, page: 1 })}
                className={inputCls}
                aria-label="Filter by status"
              >
                <option value="">All Statuses</option>
                {['Draft', 'Submitted', 'Under Review', 'Documents Pending', 'Correction Requested', 'Approved', 'Rejected', 'Enrolled'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-1">
              <Button variant="outline" className="w-full" onClick={() => setFilters({ search: '', status: '', classId: '', page: 1 })}>
                Reset
              </Button>
            </div>
          </div>
        </search>
      </Card>

      {/* Applications Table */}
      <Card className="overflow-hidden">
        {loading ? (
          <TableSkeleton rows={6} cols={6} />
        ) : items.length === 0 ? (
          <EmptyState title="No admission applications found" />
        ) : (
          <div className="ss-table-wrap">
            <table className="ss-table">
              <thead>
                <tr>
                  <th>Application ID</th>
                  <th>Student Name</th>
                  <th>Class / Stream</th>
                  <th>Guardian Mobile</th>
                  <th>Submitted</th>
                  <th>Documents</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {items.map((a) => (
                  <tr key={a._id}>
                    <td className="font-mono text-xs font-bold text-navy-900">{a.applicationId}</td>
                    <td>
                      <p className="font-semibold text-slate-900">{a.studentName}</p>
                      <p className="text-xs text-slate-500">F: {a.fatherName}</p>
                    </td>
                    <td>{a.requestedClassId?.name} {a.stream !== 'General' ? `• ${a.stream}` : ''}</td>
                    <td>{a.mobileNumber}</td>
                    <td className="text-xs text-slate-600">{formatDate(a.submittedAt || a.createdAt)}</td>
                    <td className="text-xs">
                      {a.documentCounts?.total > 0 ? (
                        <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                          a.documentCounts.pending > 0
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}>
                          {a.documentCounts.verified}/{a.documentCounts.total} verified
                        </span>
                      ) : (
                        <span className="text-slate-400">0 docs</span>
                      )}
                    </td>
                    <td><StatusBadge status={a.status} /></td>
                    <td>
                      <div className="flex items-center gap-1.5">
                        <Button size="sm" variant="outline" onClick={() => openDetail(a._id)}>
                          <Eye className="w-3.5 h-3.5" /> Review
                        </Button>
                        {a.status !== 'Enrolled' && (
                          <Button size="sm" variant="danger" onClick={() => handleDeleteApp(a)} title="Delete application">
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={meta.page} totalPages={meta.totalPages} total={meta.total} onPageChange={(p) => setFilters((f) => ({ ...f, page: p }))} />
      </Card>

      {/* Detail & Verification Modal */}
      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail ? `Application Review — ${detail.application.applicationId}` : 'Application'}
        maxWidthClass="max-w-4xl"
      >
        {detail && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
              <div>
                <h2 className="text-lg font-bold text-navy-900">{detail.application.studentName}</h2>
                <p className="text-xs text-slate-600">
                  {detail.application.requestedClassId?.name} ({detail.application.stream}) • Session {detail.application.sessionId?.name}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={detail.application.status} />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => downloadProtectedFile(`/admissions/${detail.application._id}/receipt-pdf`, `Acknowledgement-${detail.application.applicationId}.pdf`)}
                >
                  <Download className="w-3.5 h-3.5" /> Receipt PDF (QR)
                </Button>
                {detail.application.mobileNumber && (
                  <WhatsAppButton
                    eventKey={
                      detail.application.status === 'Approved'
                        ? 'admission_approved'
                        : detail.application.status === 'Correction Requested'
                        ? 'admission_correction'
                        : 'admission_submitted'
                    }
                    recipientPhone={detail.application.mobileNumber}
                    recipientName={detail.application.fatherName || detail.application.studentName}
                    entityType="AdmissionApplication"
                    entityId={detail.application._id}
                    variables={{
                      parentName: detail.application.fatherName || '',
                      studentName: detail.application.studentName,
                      className: detail.application.requestedClassId?.name || '',
                      applicationId: detail.application.applicationId,
                      remarks: detail.application.correctionMessage || detail.application.remarks || '',
                    }}
                  />
                )}
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-3 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div><strong className="text-slate-500 block">Date of Birth</strong>{formatDate(detail.application.dateOfBirth)}</div>
              <div><strong className="text-slate-500 block">Gender / Category</strong>{detail.application.gender} / {detail.application.category}</div>
              <div><strong className="text-slate-500 block">Mobile</strong>{detail.application.mobileNumber}</div>
              <div><strong className="text-slate-500 block">Father Name</strong>{detail.application.fatherName}</div>
              <div><strong className="text-slate-500 block">Mother Name</strong>{detail.application.motherName}</div>
              <div><strong className="text-slate-500 block">Previous Result</strong>{detail.application.previousPercentage ? `${detail.application.previousPercentage}%` : '-'}</div>
              <div className="sm:col-span-2"><strong className="text-slate-500 block">Previous School</strong>{detail.application.previousSchool} ({detail.application.previousClass})</div>
              <div><strong className="text-slate-500 block">Email</strong>{detail.application.email || '-'}</div>
              <div className="sm:col-span-3"><strong className="text-slate-500 block">Address</strong>{detail.application.address}</div>
            </div>

            {/* Uploaded Private Documents */}
            <div>
              <h3 className="text-sm font-bold text-navy-900 mb-2">Uploaded Documents (Private Encrypted Access)</h3>
              <div className="space-y-2">
                {(detail.documents || []).length === 0 ? (
                  <p className="text-xs text-slate-500 italic">No documents uploaded yet.</p>
                ) : (
                  detail.documents.map((doc: any) => (
                    <div key={doc._id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg border border-slate-200 bg-white text-xs">
                      <div>
                        <p className="font-semibold text-slate-900">{doc.originalName}</p>
                        <p className="text-slate-500">{doc.documentType.replace(/_/g, ' ')} • {(doc.sizeBytes / 1024).toFixed(1)} KB</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={doc.verificationStatus} />
                        <Button size="sm" variant="outline" onClick={() => setPreviewDoc(doc)}>Preview</Button>
                        <Button size="sm" variant="success" onClick={() => handleVerifyDoc(doc._id, 'Verified')}>Verify</Button>
                        <Button size="sm" variant="danger" onClick={() => handleVerifyDoc(doc._id, 'Rejected')}>Reject</Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Review Controls */}
            {detail.application.status !== 'Enrolled' && (
              <div className="bg-portal-sky/50 p-4 rounded-xl border border-blue-200 space-y-3">
                <Field label="Remarks / Correction Instructions" htmlFor="adm-rem">
                  <textarea
                    id="adm-rem"
                    rows={2}
                    className={inputCls}
                    value={actionRemarks}
                    onChange={(e) => setActionRemarks(e.target.value)}
                    placeholder="Enter verification notes or exact correction needed..."
                  />
                </Field>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => handleStatusUpdate('Under Review')}>Mark Under Review</Button>
                  <Button size="sm" variant="outline" onClick={() => handleStatusUpdate('Documents Pending')}>Documents Pending</Button>
                  <Button size="sm" variant="secondary" onClick={() => handleStatusUpdate('Correction Requested')}>
                    <AlertTriangle className="w-3.5 h-3.5" /> Request Correction
                  </Button>
                  <Button size="sm" variant="success" onClick={() => handleStatusUpdate('Approved')}>
                    <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                  </Button>
                  {detail.application.status !== 'Approved' && (
                    <Button size="sm" onClick={() => handleEnroll(true)}>
                      <UserCheck className="w-3.5 h-3.5" /> Approve &amp; Register (Auto ID/Pass)
                    </Button>
                  )}
                  <Button size="sm" variant="danger" onClick={() => handleStatusUpdate('Rejected')}>
                    <XCircle className="w-3.5 h-3.5" /> Reject
                  </Button>
                </div>
              </div>
            )}

            {/* Convert Approved -> Enrolled Student */}
            {detail.application.status === 'Approved' && (
              <div className="bg-emerald-50 p-4 rounded-xl border border-emerald-200 space-y-3">
                <h3 className="text-sm font-bold text-emerald-900 flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4" /> Convert Approved Application to Enrolled Student
                </h3>
                <div className="grid sm:grid-cols-3 gap-3 items-end">
                  <Field label="Assign Section" htmlFor="enr-sec" required>
                    <select id="enr-sec" className={inputCls} value={enrollSectionId} onChange={(e) => setEnrollSectionId(e.target.value)}>
                      {sections.map((s) => (
                        <option key={s._id} value={s._id}>Section {s.name} ({s.stream})</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Roll Number (Optional)" htmlFor="enr-roll" hint="Leave blank to auto-assign next number">
                    <input id="enr-roll" className={inputCls} value={enrollRoll} onChange={(e) => setEnrollRoll(e.target.value)} placeholder="Auto-assign next" />
                  </Field>
                  <Button variant="success" onClick={() => handleEnroll(false)}>Confirm Enrollment &amp; Create ID</Button>
                </div>
              </div>
            )}

            {/* History */}
            <div>
              <h3 className="text-sm font-bold text-navy-900 mb-2">Status History</h3>
              <div className="space-y-2 border-l-2 border-slate-200 pl-3">
                {(detail.application.history || []).map((h: any, i: number) => (
                  <div key={i} className="text-xs">
                    <span className="font-bold text-navy-900">{h.status}</span> — <span className="text-slate-700">{h.remarks}</span>
                    <p className="text-[11px] text-slate-400">{h.changedByName} • {formatDateTime(h.changedAt)}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      <DocumentPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />

      {/* Registered Student Auto-Credentials Slip Modal */}
      <Modal
        open={Boolean(enrolledCreds)}
        onClose={() => setEnrolledCreds(null)}
        title="Student Registered & Login Credentials Ready!"
        maxWidthClass="max-w-lg"
      >
        {enrolledCreds && (
          <div className="space-y-4">
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 space-y-1.5 text-xs text-emerald-950">
              <p className="font-bold text-sm text-emerald-800">{enrolledCreds.studentName} is now officially registered!</p>
              <p><strong>Class / Section:</strong> {enrolledCreds.className} - Sec {enrolledCreds.sectionName}</p>
              <p><strong>Student ID:</strong> <span className="font-mono font-bold">{enrolledCreds.studentId}</span> • <strong>Adm No:</strong> {enrolledCreds.admissionNumber}</p>
              <p><strong>Assigned Roll No:</strong> <span className="font-bold text-orange-700">{enrolledCreds.rollNumber}</span></p>
            </div>

            <div className="rounded-xl bg-orange-50 border border-orange-200 p-4 space-y-2 text-xs">
              <p className="font-bold text-orange-800 uppercase tracking-wide">One-Time Login Credentials</p>
              <p><strong>Login ID (Email):</strong> <span className="font-mono font-bold text-navy-900">{enrolledCreds.email}</span></p>
              <p><strong>Temporary Password:</strong> <span className="font-mono font-bold text-orange-700 text-sm">{enrolledCreds.temporaryPassword}</span></p>
              <p className="text-[11px] text-slate-600">Student must change this temporary password on first login (valid 72 hours).</p>
            </div>

            <div className="flex flex-wrap gap-2 justify-end pt-1">
              <Button size="sm" variant="outline" onClick={() => downloadEnrolledSlipPdf(enrolledCreds)}>
                <FileDown className="w-3.5 h-3.5" /> Credentials Slip PDF
              </Button>
              {enrolledCreds.studentObjectId && (
                <Button size="sm" variant="outline" onClick={() => downloadProtectedFile(`/students/${enrolledCreds.studentObjectId}/id-card-pdf`, `StudentID-${enrolledCreds.studentId}.pdf`)}>
                  <Download className="w-3.5 h-3.5" /> ID Card PDF
                </Button>
              )}
              {enrolledCreds.guardianPhone && (
                <button
                  type="button"
                  onClick={() => {
                    const ph = String(enrolledCreds.guardianPhone).replace(/\D/g, '').replace(/^(\d{10})$/, '91$1');
                    const msg = `Congratulations! Admission confirmed at ShikshaSetu.\nStudent: ${enrolledCreds.studentName}\nClass: ${enrolledCreds.className} - Sec ${enrolledCreds.sectionName}\nRoll No: ${enrolledCreds.rollNumber}\nStudent ID: ${enrolledCreds.studentId}\nLogin URL: ${window.location.origin}/login\nLogin ID: ${enrolledCreds.email}\nTemp Password: ${enrolledCreds.temporaryPassword}\n(Change password on first login)`;
                    window.open(`https://wa.me/${ph}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                >
                  <MessageCircle className="w-3.5 h-3.5" /> Share on WhatsApp
                </button>
              )}
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  navigator.clipboard?.writeText(`Student ID: ${enrolledCreds.studentId}\nRoll No: ${enrolledCreds.rollNumber}\nEmail: ${enrolledCreds.email}\nTemp Password: ${enrolledCreds.temporaryPassword}`);
                  toast.success('Credentials copied!');
                }}
              >
                <Copy className="w-3.5 h-3.5" /> Copy
              </Button>
              <Button size="sm" onClick={() => setEnrolledCreds(null)}>Done</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
