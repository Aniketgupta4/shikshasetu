import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, CheckCircle2, XCircle, ExternalLink, Search, RefreshCw, Trash2, History } from 'lucide-react';
import { api, getApiError } from '../../services/api';
import { useLanguage } from '../../i18n/LanguageContext';
import { useToast } from '../../components/ui/Toast';
import { Card, PageHeader, StatusBadge, Button, EmptyState, Modal, Field, Pagination, inputCls } from '../../components/ui';
import { HistoryModal, useClientPagination } from '../../components/ui/DataExtras';
import { DocumentPreviewModal } from '../../components/ui/DocumentPreviewModal';
import { formatDate } from '../../utils/format';

const DOC_TYPE_LABELS: Record<string, { en: string; hi: string }> = {
  student_photo: { en: 'Student Photo', hi: 'विद्यार्थी फोटो' },
  previous_marksheet: { en: 'Previous Marksheet', hi: 'पिछली अंकतालिका' },
  transfer_certificate: { en: 'Transfer Certificate (TC)', hi: 'स्थानांतरण प्रमाण-पत्र (TC)' },
  dob_proof: { en: 'Date of Birth Proof', hi: 'जन्म तिथि प्रमाण' },
  address_proof: { en: 'Address Proof', hi: 'पता प्रमाण' },
  aadhaar_card: { en: 'Aadhaar Card', hi: 'आधार कार्ड' },
  caste_certificate: { en: 'Caste Certificate', hi: 'जाति प्रमाण-पत्र' },
  income_certificate: { en: 'Income Certificate', hi: 'आय प्रमाण-पत्र' },
  other: { en: 'Other Document', hi: 'अन्य दस्तावेज़' },
};

const formatDocType = (type: string, hi: boolean) => {
  const mapped = DOC_TYPE_LABELS[type];
  if (mapped) return hi ? mapped.hi : mapped.en;
  return (type || 'document').replace(/_/g, ' ');
};

export const AdminDocVerificationPage: React.FC = () => {
  const { lang } = useLanguage();
  const hi = lang === 'hi';
  const toast = useToast();

  const [docs, setDocs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Pending' | 'Verified' | 'Rejected'>('ALL');
  const [search, setSearch] = useState('');
  const [previewDoc, setPreviewDoc] = useState<any | null>(null);
  const [rejectTarget, setRejectTarget] = useState<any | null>(null);
  const [remarks, setRemarks] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);

  const handleDeleteDoc = async (id: string) => {
    if (!confirm(hi ? 'इस दस्तावेज़ को स्थायी रूप से हटाएँ?' : 'Delete this document permanently?')) return;
    try {
      await api.delete(`/documents/${id}`);
      toast.success(hi ? 'दस्तावेज़ हटा दिया गया।' : 'Document deleted.');
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/documents');
      setDocs(data.data || []);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const counts = useMemo(() => {
    return {
      ALL: docs.length,
      Pending: docs.filter((d) => d.verificationStatus === 'Pending').length,
      Verified: docs.filter((d) => d.verificationStatus === 'Verified').length,
      Rejected: docs.filter((d) => d.verificationStatus === 'Rejected').length,
    };
  }, [docs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return docs.filter((d) => {
      if (statusFilter !== 'ALL' && d.verificationStatus !== statusFilter) return false;
      if (!q) return true;
      const app = d.admissionApplicationId;
      return (
        String(d.originalName || '').toLowerCase().includes(q) ||
        String(d.documentType || '').toLowerCase().includes(q) ||
        String(app?.studentName || '').toLowerCase().includes(q) ||
        String(app?.applicationId || '').toLowerCase().includes(q)
      );
    });
  }, [docs, statusFilter, search]);

  const docPage = useClientPagination(filtered, 12);

  const verify = async (id: string, status: 'Verified' | 'Rejected', verificationRemarks = '') => {
    setSavingId(id);
    try {
      await api.patch(`/documents/${id}/verify`, {
        verificationStatus: status,
        verificationRemarks,
      });
      toast.success(
        hi
          ? status === 'Verified'
            ? 'दस्तावेज़ सत्यापित कर दिया गया।'
            : 'दस्तावेज़ अस्वीकार कर दिया गया।'
          : `Document marked as ${status}.`
      );
      setRejectTarget(null);
      setRemarks('');
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSavingId(null);
    }
  };

  const tabs: Array<{ key: 'ALL' | 'Pending' | 'Verified' | 'Rejected'; label: string }> = [
    { key: 'ALL', label: hi ? 'सभी' : 'All' },
    { key: 'Pending', label: hi ? 'लंबित' : 'Pending' },
    { key: 'Verified', label: hi ? 'सत्यापित' : 'Verified' },
    { key: 'Rejected', label: hi ? 'अस्वीकृत' : 'Rejected' },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title={hi ? 'नए प्रवेश दस्तावेज़ जाँच' : 'Admission Document Verification'}
        subtitle={
          hi
            ? 'केवल प्रधानाध्यापक के लिए — नए प्रवेश आवेदनों के अपलोड किए गए दस्तावेज़ों की जाँच और सत्यापन करें'
            : 'Headmaster only — review and verify documents submitted with new admission applications'
        }
        actions={
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => setHistoryOpen(true)}>
              <History className="w-3.5 h-3.5" />
              {hi ? 'इतिहास' : 'History'}
            </Button>
            <Button size="sm" variant="outline" onClick={load}>
              <RefreshCw className="w-3.5 h-3.5" />
              {hi ? 'रिफ्रेश' : 'Refresh'}
            </Button>
            <Link to="/admin/admissions">
              <Button size="sm" variant="outline">
                <ExternalLink className="w-3.5 h-3.5" />
                {hi ? 'प्रवेश आवेदन देखें' : 'View Admissions'}
              </Button>
            </Link>
          </div>
        }
      />

      <Card className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setStatusFilter(t.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition border ${
                statusFilter === t.key
                  ? 'bg-orange-600 text-white border-orange-600'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-orange-50 hover:border-orange-200'
              }`}
            >
              {t.label} ({counts[t.key]})
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={hi ? 'नाम, आवेदन आईडी या दस्तावेज़ खोजें...' : 'Search name, App ID, or file...'}
            className={`${inputCls} pl-9`}
          />
        </div>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {hi ? 'दस्तावेज़ लोड हो रहे हैं...' : 'Loading admission documents...'}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            title={hi ? 'सत्यापन के लिए कोई नए प्रवेश दस्तावेज़ नहीं मिले' : 'No new admission documents found'}
            description={
              hi
                ? 'यहाँ केवल सक्रिय नए प्रवेश आवेदनों के दस्तावेज़ दिखाए जाते हैं।'
                : 'Only documents from active new admission applications appear here.'
            }
          />
        ) : (
          <div className="ss-table-wrap">
            <table className="ss-table">
              <thead>
                <tr>
                  <th>{hi ? 'आवेदक / आवेदन आईडी' : 'Applicant / App ID'}</th>
                  <th>{hi ? 'कक्षा' : 'Class'}</th>
                  <th>{hi ? 'दस्तावेज़ प्रकार' : 'Document Type'}</th>
                  <th>{hi ? 'फ़ाइल' : 'File'}</th>
                  <th>{hi ? 'स्थिति' : 'Status'}</th>
                  <th>{hi ? 'कार्य' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody>
                {docPage.pageItems.map((d) => {
                  const app = d.admissionApplicationId;
                  return (
                    <tr key={d._id}>
                      <td>
                        <div className="text-xs">
                          <p className="font-semibold text-navy-900">{app?.studentName || '-'}</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="font-mono text-[11px] text-orange-700 bg-orange-50 px-1.5 py-0.5 rounded">
                              {app?.applicationId || '-'}
                            </span>
                            {app?.status && (
                              <span className="text-[10px] text-slate-500">{app.status}</span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="text-xs font-medium text-slate-700">
                        {app?.requestedClassId?.name || '-'}
                      </td>
                      <td className="text-xs font-medium text-slate-800">
                        {formatDocType(d.documentType, hi)}
                      </td>
                      <td className="text-xs">
                        <p className="font-medium text-slate-800 truncate max-w-[180px]" title={d.originalName}>
                          {d.originalName}
                        </p>
                        <p className="text-[11px] text-slate-400">{formatDate(d.createdAt)}</p>
                      </td>
                      <td>
                        <div className="space-y-1">
                          <StatusBadge status={d.verificationStatus} />
                          {d.verificationRemarks && (
                            <p className="text-[10px] text-slate-500 max-w-[160px] truncate" title={d.verificationRemarks}>
                              {d.verificationRemarks}
                            </p>
                          )}
                        </div>
                      </td>
                      <td>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Button size="sm" variant="outline" onClick={() => setPreviewDoc(d)}>
                            <Eye className="w-3.5 h-3.5" />
                            {hi ? 'देखें' : 'View'}
                          </Button>
                          {d.verificationStatus !== 'Verified' && (
                            <Button
                              size="sm"
                              variant="success"
                              disabled={savingId === d._id}
                              onClick={() => verify(d._id, 'Verified')}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {hi ? 'सत्यापित' : 'Verify'}
                            </Button>
                          )}
                          {d.verificationStatus !== 'Rejected' && (
                            <Button
                              size="sm"
                              variant="danger"
                              disabled={savingId === d._id}
                              onClick={() => {
                                setRejectTarget(d);
                                setRemarks(d.verificationRemarks || '');
                              }}
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              {hi ? 'अस्वीकार' : 'Reject'}
                            </Button>
                          )}
                          {app?._id && (
                            <Link
                              to={`/admin/admissions/${app._id}`}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-orange-600 hover:underline px-1.5"
                              title={hi ? 'आवेदन खोलें' : 'Open Application'}
                            >
                              <ExternalLink className="w-3 h-3" />
                            </Link>
                          )}
                          <Button size="sm" variant="outline" onClick={() => handleDeleteDoc(d._id)} title={hi ? 'हटाएँ' : 'Delete'}>
                            <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={docPage.page} totalPages={docPage.totalPages} total={docPage.total} onPageChange={docPage.setPage} />
      </Card>
      <HistoryModal open={historyOpen} onClose={() => setHistoryOpen(false)} entityType="StudentDocument" title={hi ? 'दस्तावेज़ सत्यापन इतिहास' : 'Document Verification History'} />

      <DocumentPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => {
          setRejectTarget(null);
          setRemarks('');
        }}
        title={hi ? 'दस्तावेज़ अस्वीकार करें' : 'Reject Admission Document'}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600">
            {hi
              ? `आवेदक ${rejectTarget?.admissionApplicationId?.studentName || ''} (${rejectTarget?.admissionApplicationId?.applicationId || ''}) का "${formatDocType(rejectTarget?.documentType, hi)}" अस्वीकार करने का कारण लिखें।`
              : `Add a reason for rejecting "${formatDocType(rejectTarget?.documentType, false)}" for ${rejectTarget?.admissionApplicationId?.studentName || ''} (${rejectTarget?.admissionApplicationId?.applicationId || ''}).`}
          </p>
          <Field label={hi ? 'टिप्पणी / कारण' : 'Remarks / Reason'}>
            <textarea
              rows={3}
              className={inputCls}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder={hi ? 'जैसे: दस्तावेज़ धुंधला है, कृपया साफ प्रति अपलोड करें।' : 'e.g. Document is blurry, please upload a clear copy.'}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setRejectTarget(null);
                setRemarks('');
              }}
            >
              {hi ? 'रद्द करें' : 'Cancel'}
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={Boolean(savingId)}
              onClick={() => rejectTarget && verify(rejectTarget._id, 'Rejected', remarks.trim())}
            >
              {hi ? 'अस्वीकार करें' : 'Confirm Reject'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
