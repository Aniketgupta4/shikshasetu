import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, getApiError } from '../../services/api';
import { useLanguage } from '../../i18n/LanguageContext';
import { Button, Card, Field, inputCls, StatusBadge } from '../../components/ui';
import { formatDateTime } from '../../utils/format';
import { Search, AlertCircle, CheckCircle2, QrCode } from 'lucide-react';

export const TrackApplicationPage: React.FC = () => {
  const { tr, lang } = useLanguage();
  const [params] = useSearchParams();
  const [qrResult, setQrResult] = useState<any>(null);
  const [qrType, setQrType] = useState<'admission' | 'student' | null>(null);

  useEffect(() => {
    const token = params.get('token');
    const studentToken = params.get('studentToken');
    if (token) {
      api.get(`/public/admissions/verify/${token}`).then((r) => { setQrType('admission'); setQrResult(r.data.data); }).catch(() => {});
    } else if (studentToken) {
      api.get(`/public/students/verify/${studentToken}`).then((r) => { setQrType('student'); setQrResult(r.data.data); }).catch(() => {});
    }
  }, [params]);
  const [applicationId, setApplicationId] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const { data } = await api.get('/public/admissions/track', { params: { applicationId, mobileNumber } });
      setResult(data.data);
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="bg-gradient-to-br from-orange-50 via-white to-orange-50/70 border-b border-orange-100 py-12 px-4">
        <div className="max-w-3xl mx-auto dock-safe">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-100 text-orange-700 text-[10px] font-bold uppercase tracking-widest mb-3">
            {tr('applicationStatus')}
          </span>
          <h1 className="text-3xl font-extrabold text-navy-900">{tr('admission.trackBtn')}</h1>
          <p className="text-sm text-slate-600 mt-1.5">{lang === 'hi' ? 'आवेदन संख्या और पंजीकृत मोबाइल नंबर डालकर अपने आवेदन की ताज़ा स्थिति देखें।' : 'Enter your Application ID and registered mobile number to check real-time verification status.'}</p>
          <div className="orange-accent-bar w-24 rounded-full mt-4" />
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 py-10 space-y-6 dock-safe">
        {qrResult && (
          <Card className="p-6 border-2 border-emerald-200 bg-emerald-50/40 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-700 uppercase">
                <QrCode className="w-4 h-4" /> {lang === 'hi' ? 'QR सत्यापित स्थिति' : 'QR Verified Status'}
              </span>
              <StatusBadge status={qrResult.status} />
            </div>
            {qrType === 'admission' ? (
              <div className="text-sm space-y-1">
                <p className="font-extrabold text-navy-900 text-lg">{qrResult.studentName}</p>
                <p className="text-slate-600">{qrResult.applicationId} • {qrResult.className} • {lang === 'hi' ? 'सत्र' : 'Session'} {qrResult.sessionName}</p>
                {qrResult.correctionPending && (
                  <p className="text-xs font-bold text-amber-700 mt-1">{lang === 'hi' ? 'विद्यालय द्वारा दस्तावेज़ सुधार मांगा गया है।' : 'Document correction requested — log in to update.'}</p>
                )}
              </div>
            ) : (
              <div className="text-sm space-y-1">
                <p className="font-extrabold text-navy-900 text-lg">{qrResult.fullName}</p>
                <p className="text-slate-600">{qrResult.className} • {lang === 'hi' ? 'सत्र' : 'Session'} {qrResult.sessionName}</p>
                <p className="text-xs font-bold text-emerald-700">{lang === 'hi' ? 'सत्यापित विद्यालय विद्यार्थी' : 'Verified Enrolled Student'}</p>
              </div>
            )}
          </Card>
        )}
        <Card className="p-6">
          <form onSubmit={handleTrack} className="grid sm:grid-cols-12 gap-4 items-end">
            <div className="sm:col-span-5">
              <Field label={lang === 'hi' ? 'आवेदन संख्या (Application ID)' : 'Application ID'} htmlFor="tr-id" required>
                <input id="tr-id" className={inputCls} value={applicationId} onChange={(e) => setApplicationId(e.target.value)} placeholder="SS-ADM-2026-0001" required />
              </Field>
            </div>
            <div className="sm:col-span-4">
              <Field label={tr('phone')} htmlFor="tr-mob" required>
                <input id="tr-mob" className={inputCls} value={mobileNumber} onChange={(e) => setMobileNumber(e.target.value)} placeholder="98XXXXXXXX" required />
              </Field>
            </div>
            <div className="sm:col-span-3">
              <Button type="submit" className="w-full" disabled={loading}>
                <Search className="w-4 h-4" /> {loading ? tr('loading') : tr('search')}
              </Button>
            </div>
          </form>
          {error && (
            <div role="alert" className="mt-4 flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-200 p-3 rounded-lg">
              <AlertCircle className="w-4 h-4 shrink-0" /> {error}
            </div>
          )}
        </Card>

        {result && (
          <Card className="p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <p className="text-xs font-semibold text-slate-500">{result.applicationId}</p>
                <h2 className="text-xl font-bold text-navy-900">{result.studentName}</h2>
                <p className="text-sm text-slate-600">
                  {result.requestedClassId?.name} ({result.stream}) • Session {result.sessionId?.name}
                </p>
              </div>
              <StatusBadge status={result.status} />
            </div>

            {result.correctionMessage && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-900">
                <strong className="block mb-1">Correction Requested by School:</strong>
                {result.correctionMessage}
              </div>
            )}
            {result.remarks && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm text-slate-700">
                <strong>Remarks:</strong> {result.remarks}
              </div>
            )}

            <div>
              <h3 className="text-sm font-bold text-navy-900 mb-3">Application Timeline</h3>
              <ol className="space-y-3 border-l-2 border-blue-200 pl-4 ml-2">
                {(result.history || []).map((h: any, i: number) => (
                  <li key={i} className="relative">
                    <CheckCircle2 className="w-4 h-4 text-portal-blue bg-white absolute -left-[25px] top-0.5 rounded-full" />
                    <p className="text-sm font-semibold text-slate-900">{h.status}</p>
                    <p className="text-xs text-slate-600">{h.remarks}</p>
                    <p className="text-[11px] text-slate-400">{formatDateTime(h.changedAt)} • {h.changedByName}</p>
                  </li>
                ))}
              </ol>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
};
