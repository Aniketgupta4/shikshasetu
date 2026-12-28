import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, getApiError } from '../../services/api';
import { useToast } from '../../components/ui/Toast';
import { useAuth } from '../../context/AuthContext';
import { Button, Card, Field, inputCls } from '../../components/ui';
import { SeasonalAdmissionSection } from '../../components/ui/SeasonalAdmissionSection';
import { useLanguage } from '../../i18n/LanguageContext';
import { pickLang } from '../../utils/i18nHelpers';
import { CheckCircle2, Upload, FileCheck2, ArrowRight, ArrowLeft } from 'lucide-react';

export const OnlineAdmissionPage: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const toast = useToast();
  const { user } = useAuth();
  const { tr, lang } = useLanguage();
  const [meta, setMeta] = useState<any>(null);
  const [admissionWindow, setAdmissionWindow] = useState<any>(null);
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [submittedApp, setSubmittedApp] = useState<any>(null);
  const [files, setFiles] = useState<Record<string, File | null>>({});
  const [docStatuses, setDocStatuses] = useState<Record<string, { status: 'uploaded' | 'failed' | 'uploading'; error?: string; label: string; file: File }>>({});

  const [form, setForm] = useState({
    sessionId: '',
    requestedClassId: '',
    stream: 'General',
    studentName: '',
    dateOfBirth: '',
    gender: 'Male',
    category: 'General',
    fatherName: '',
    motherName: '',
    guardianName: '',
    mobileNumber: user?.phone || '',
    email: user?.email || '',
    address: '',
    previousSchool: '',
    previousClass: '',
    previousExamDetails: '',
    previousPercentage: '',
    parentConsent: true,
  });

  useEffect(() => {
    Promise.all([api.get('/public/school'), api.get('/public/admission-window')]).then(([schoolRes, winRes]) => {
      const d = schoolRes.data.data;
      setMeta(d);
      setAdmissionWindow(winRes.data.data);
      const currentSession = d.sessions?.find((s: any) => s.isCurrent) || d.sessions?.[0];
      if (currentSession) {
        setForm((prev) => ({ ...prev, sessionId: currentSession._id }));
      }
    }).catch(() => {});
  }, []);

  const selectedClass = meta?.classes?.find((c: any) => c._id === form.requestedClassId);
  const showStream = selectedClass && selectedClass.numericLevel >= 11;
  const requiredDocs = admissionWindow?.requiredDocuments?.length
    ? admissionWindow.requiredDocuments
    : meta?.school?.settings?.requiredDocuments || [];

  // Block new submissions cleanly when seasonal admission window is NOT open
  if (admissionWindow && admissionWindow.canSubmitNew === false) {
    return (
      <div className={embedded ? 'space-y-6' : 'max-w-4xl mx-auto px-4 py-12 space-y-6 dock-safe'}>
        <SeasonalAdmissionSection admissionWindow={admissionWindow} />
        <Card className="p-6 text-center space-y-2 bg-orange-50/40 border-orange-100">
          <p className="text-sm font-bold text-navy-900">{tr('admission.closedBannerTitle')}</p>
          <p className="text-xs text-slate-600">{tr('admission.closedBannerNote')}</p>
        </Card>
      </div>
    );
  }

  const normalizeDocType = (d: any): string => {
    const raw = String(d?.key || d?.label || '').trim().toLowerCase();
    const valid = ['student_photo', 'previous_marksheet', 'transfer_certificate', 'dob_proof', 'address_proof', 'other'];
    if (valid.includes(raw)) return raw;
    if (raw.includes('photo') || raw.includes('picture') || raw.includes('passport') || raw.includes('image')) return 'student_photo';
    if (raw.includes('marksheet') || raw.includes('mark sheet') || raw.includes('result') || raw.includes('report')) return 'previous_marksheet';
    if (raw.includes('transfer') || raw === 'tc' || raw.includes('(tc)')) return 'transfer_certificate';
    if (raw.includes('birth') || raw.includes('dob')) return 'dob_proof';
    if (raw.includes('address') || raw.includes('residence') || raw.includes('domicile') || raw.includes('aadhaar') || raw.includes('aadhar')) return 'address_proof';
    return 'other';
  };

  const uploadSingleDoc = async (app: any, docKey: string, docType: string, label: string, file: File) => {
    setDocStatuses((p) => ({ ...p, [docKey]: { status: 'uploading', label, file } }));
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('documentType', docType);
      fd.append('admissionApplicationId', app._id);
      fd.append('applicationCode', app.applicationId);
      fd.append('mobileNumber', app.mobileNumber || form.mobileNumber);
      await api.post('/documents/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setDocStatuses((p) => ({ ...p, [docKey]: { status: 'uploaded', label, file } }));
      return true;
    } catch (err) {
      const msg = getApiError(err);
      setDocStatuses((p) => ({ ...p, [docKey]: { status: 'failed', error: msg, label, file } }));
      return false;
    }
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const { data } = await api.post('/admissions', {
        ...form,
        stream: showStream ? form.stream : 'General',
        previousPercentage: form.previousPercentage ? Number(form.previousPercentage) : undefined,
      });
      const app = data.data;
      setSubmittedApp(app);

      // Upload each document independently so one error never blocks the application or triggers 409 duplicate!
      const entries = Object.entries(files).filter(([, f]) => f !== null) as [string, File][];
      let failedCount = 0;
      for (const [docKey, file] of entries) {
        const metaDoc = requiredDocs.find((d: any, idx: number) => (d.key || d.label || String(idx)) === docKey);
        const docType = normalizeDocType(metaDoc || { label: docKey });
        const label = metaDoc ? pickLang(metaDoc.label, metaDoc.labelHi, lang) : docKey;
        const ok = await uploadSingleDoc(app, docKey, docType, label, file);
        if (!ok) failedCount += 1;
      }

      if (failedCount > 0) {
        toast.error(
          lang === 'hi'
            ? `आवेदन ${app.applicationId} जमा हो गया, पर ${failedCount} दस्तावेज़ अपलोड नहीं हुए। कृपया नीचे Retry दबाएँ।`
            : `Application ${app.applicationId} submitted, but ${failedCount} document(s) failed to upload. Please retry below.`
        );
      } else {
        toast.success(
          lang === 'hi'
            ? `आवेदन और सभी दस्तावेज़ सफलतापूर्वक जमा हुए! ID: ${app.applicationId}`
            : `Application & all documents submitted! ID: ${app.applicationId}`
        );
      }
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedApp) {
    return (
      <div className={embedded ? '' : 'max-w-3xl mx-auto px-4 py-12'}>
        <Card className="p-8 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <h1 className="text-2xl font-bold text-navy-900">{lang === 'hi' ? 'प्रवेश आवेदन जमा हो गया!' : 'Admission Application Submitted!'}</h1>
          <p className="text-sm text-slate-600">
            {lang === 'hi' ? 'आवेदन की स्थिति और दस्तावेज़ सत्यापन देखने के लिए नीचे दी गई आवेदन संख्या संभालकर रखें।' : 'Save your unique Application ID below to track document verification and approval status.'}
          </p>
          <div className="bg-portal-sky border border-blue-200 rounded-xl p-5 max-w-md mx-auto">
            <p className="text-xs font-semibold uppercase text-slate-600">{lang === 'hi' ? 'आपकी आवेदन संख्या' : 'Unique Application ID'}</p>
            <p className="text-2xl font-extrabold text-navy-900 tracking-wide mt-1">{submittedApp.applicationId}</p>
            <p className="text-xs text-slate-600 mt-2">
              {tr('student')}: <strong>{submittedApp.studentName}</strong> • {tr('phone')}: <strong>{submittedApp.mobileNumber}</strong>
            </p>
          </div>
          {Object.keys(docStatuses).length > 0 && (
            <div className="max-w-md mx-auto text-left space-y-2 pt-2">
              <p className="text-xs font-bold uppercase text-slate-600">
                {lang === 'hi' ? 'दस्तावेज़ अपलोड स्थिति' : 'Document Upload Status'}
              </p>
              {Object.entries(docStatuses).map(([key, st]) => (
                <div key={key} className={`flex items-center justify-between gap-2 p-2.5 rounded-lg border text-xs ${
                  st.status === 'uploaded'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : st.status === 'failed'
                    ? 'bg-red-50 border-red-200 text-red-900'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}>
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{st.label}</p>
                    {st.error && <p className="text-[11px] text-red-700">{st.error}</p>}
                  </div>
                  {st.status === 'uploaded' && <span className="font-bold shrink-0">✓ {lang === 'hi' ? 'अपलोड हुआ' : 'Uploaded'}</span>}
                  {st.status === 'uploading' && <span className="font-semibold shrink-0">{lang === 'hi' ? 'अपलोड हो रहा है...' : 'Uploading...'}</span>}
                  {st.status === 'failed' && (
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        const metaDoc = requiredDocs.find((d: any, idx: number) => (d.key || d.label || String(idx)) === key);
                        uploadSingleDoc(submittedApp, key, normalizeDocType(metaDoc || { label: key }), st.label, st.file);
                      }}
                    >
                      {lang === 'hi' ? 'दोबारा प्रयास करें' : 'Retry'}
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
          <div className="flex flex-wrap justify-center gap-3 pt-4">
            {submittedApp.trackingToken && (
              <a
                href={`${(import.meta.env.VITE_API_URL || 'http://localhost:5000/api')}/public/admissions/receipt/${submittedApp.trackingToken}/pdf`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-bold"
              >
                {lang === 'hi' ? 'रसीद PDF डाउनलोड करें (QR सहित)' : 'Download Acknowledgement PDF (QR)'}
              </a>
            )}
            <Button variant="outline" onClick={() => window.print()}>
              {lang === 'hi' ? 'प्रिंट करें' : 'Print'}
            </Button>
            <Link to={user?.role === 'parent' ? '/parent/applications' : '/track-application'}>
              <Button variant="secondary">{tr('admission.trackBtn')}</Button>
            </Link>
            <Button variant="ghost" onClick={() => { setSubmittedApp(null); setStep(1); setFiles({}); setDocStatuses({}); }}>
              {lang === 'hi' ? 'नया आवेदन भरें' : 'Submit Another Application'}
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div>
      {!embedded && (
        <div className="bg-gradient-to-br from-orange-50 via-white to-orange-50/70 border-b border-orange-100 py-12 px-4">
          <div className="max-w-4xl mx-auto dock-safe">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-100 text-orange-700 text-[10px] font-bold uppercase tracking-widest mb-3">
              {admissionWindow?.sessionName ? `${tr('sessionLabel')} ${admissionWindow.sessionName}` : tr('admission.sectionBadge')}
            </span>
            <h1 className="text-3xl font-extrabold text-navy-900">{tr('admission.formTitle')}</h1>
            <p className="text-sm text-slate-600 mt-1.5">{tr('admission.formSubtitle')}</p>
            <div className="orange-accent-bar w-24 rounded-full mt-4" />
          </div>
        </div>
      )}

      <div className={embedded ? '' : 'max-w-4xl mx-auto px-4 py-8 dock-safe'}>
        {/* Progress Stepper */}
        <div className="grid grid-cols-4 gap-2 mb-6">
          {[tr('admission.stepStudent'), tr('admission.stepParent'), tr('admission.stepDocs'), tr('submitApplication')].map((label, i) => {
            const active = step === i + 1;
            const done = step > i + 1;
            return (
              <div
                key={i}
                className={`p-2.5 rounded-lg border text-center text-xs font-semibold transition ${
                  done
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : active
                    ? 'bg-navy-900 border-navy-900 text-white'
                    : 'bg-white border-slate-200 text-slate-500'
                }`}
              >
                <span className="block text-[10px] opacity-80">{lang === 'hi' ? `चरण ${i + 1}` : `Step ${i + 1}`}</span>
                <span className="truncate block">{label}</span>
              </div>
            );
          })}
        </div>

        <Card className="p-6 space-y-5">
          {step === 1 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-navy-900">1. {tr('admission.stepStudent')}</h2>
              <div className="grid sm:grid-cols-3 gap-4">
                <Field label={tr('sessionLabel')} htmlFor="adm-session" required>
                  <select id="adm-session" className={inputCls} value={form.sessionId} onChange={(e) => setForm({ ...form, sessionId: e.target.value })}>
                    <option value="">{lang === 'hi' ? 'सत्र चुनें' : 'Select Session'}</option>
                    {(meta?.sessions || []).map((s: any) => (
                      <option key={s._id} value={s._id}>{s.name} {s.isCurrent ? (lang === 'hi' ? '(वर्तमान)' : '(Current)') : ''}</option>
                    ))}
                  </select>
                </Field>
                <Field label={tr('classLabel')} htmlFor="adm-class" required>
                  <select
                    id="adm-class"
                    className={inputCls}
                    value={form.requestedClassId}
                    onChange={(e) => {
                      const c = meta?.classes?.find((x: any) => x._id === e.target.value);
                      setForm({ ...form, requestedClassId: e.target.value, stream: c?.numericLevel >= 11 ? 'Science' : 'General' });
                    }}
                  >
                    <option value="">{lang === 'hi' ? 'कक्षा चुनें' : 'Select Class'}</option>
                    {(meta?.classes || []).map((c: any) => (
                      <option key={c._id} value={c._id}>{c.name}</option>
                    ))}
                  </select>
                </Field>
                {showStream && (
                  <Field label={tr('streamLabel')} htmlFor="adm-stream" required>
                    <select id="adm-stream" className={inputCls} value={form.stream} onChange={(e) => setForm({ ...form, stream: e.target.value })}>
                      {(selectedClass.streams || ['Science', 'Commerce', 'Arts']).map((st: string) => (
                        <option key={st} value={st}>
                          {lang === 'hi' ? (st === 'Science' ? 'विज्ञान' : st === 'Commerce' ? 'वाणिज्य' : st === 'Arts' ? 'कला' : st) : st}
                        </option>
                      ))}
                    </select>
                  </Field>
                )}
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <Field label={lang === 'hi' ? 'विद्यार्थी का पूरा नाम' : 'Student Full Name'} htmlFor="adm-name" required>
                  <input id="adm-name" className={inputCls} value={form.studentName} onChange={(e) => setForm({ ...form, studentName: e.target.value })} placeholder={lang === 'hi' ? 'पिछली अंकतालिका के अनुसार' : 'As per previous school records'} />
                </Field>
                <Field label={lang === 'hi' ? 'जन्म तिथि' : 'Date of Birth'} htmlFor="adm-dob" required>
                  <input id="adm-dob" type="date" className={inputCls} value={form.dateOfBirth} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} />
                </Field>
                <Field label={lang === 'hi' ? 'लिंग' : 'Gender'} htmlFor="adm-gender" required>
                  <select id="adm-gender" className={inputCls} value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                    <option value="Male">{lang === 'hi' ? 'पुरुष' : 'Male'}</option>
                    <option value="Female">{lang === 'hi' ? 'महिला' : 'Female'}</option>
                    <option value="Other">{lang === 'hi' ? 'अन्य' : 'Other'}</option>
                  </select>
                </Field>
                <Field label={lang === 'hi' ? 'श्रेणी / वर्ग' : 'Category'} htmlFor="adm-cat">
                  <select id="adm-cat" className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                    {['General', 'OBC', 'SC', 'ST', 'EWS', 'Other'].map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </Field>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-navy-900">2. {tr('admission.stepParent')} &amp; {tr('admission.stepPrevSchool')}</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <Field label={lang === 'hi' ? 'पिता का नाम' : "Father's Name"} htmlFor="adm-father" required>
                  <input id="adm-father" className={inputCls} value={form.fatherName} onChange={(e) => setForm({ ...form, fatherName: e.target.value })} />
                </Field>
                <Field label={lang === 'hi' ? 'माता का नाम' : "Mother's Name"} htmlFor="adm-mother" required>
                  <input id="adm-mother" className={inputCls} value={form.motherName} onChange={(e) => setForm({ ...form, motherName: e.target.value })} />
                </Field>
                <Field label={lang === 'hi' ? 'अभिभावक का नाम (यदि अलग हो)' : 'Guardian Name (if different)'} htmlFor="adm-guardian">
                  <input id="adm-guardian" className={inputCls} value={form.guardianName} onChange={(e) => setForm({ ...form, guardianName: e.target.value })} />
                </Field>
                <Field label={lang === 'hi' ? 'मोबाइल नंबर' : 'Registered Mobile Number'} htmlFor="adm-phone" required hint={lang === 'hi' ? 'आवेदन स्थिति जाँचने के लिए ज़रूरी' : 'Used for status tracking & alerts'}>
                  <input id="adm-phone" type="tel" className={inputCls} value={form.mobileNumber} onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })} />
                </Field>
                <Field label={tr('email')} htmlFor="adm-email">
                  <input id="adm-email" type="email" className={inputCls} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                </Field>
                <Field label={lang === 'hi' ? 'पिछले विद्यालय का नाम' : 'Previous School Name'} htmlFor="adm-prevschool" required>
                  <input id="adm-prevschool" className={inputCls} value={form.previousSchool} onChange={(e) => setForm({ ...form, previousSchool: e.target.value })} />
                </Field>
                <Field label={lang === 'hi' ? 'पिछली उत्तीर्ण कक्षा' : 'Previous Class Passed'} htmlFor="adm-prevcls" required>
                  <input id="adm-prevcls" className={inputCls} placeholder={lang === 'hi' ? 'जैसे: कक्षा 8' : 'e.g., Class 8'} value={form.previousClass} onChange={(e) => setForm({ ...form, previousClass: e.target.value })} />
                </Field>
                <Field label={lang === 'hi' ? 'पिछली परीक्षा प्रतिशत (%)' : 'Previous Exam Percentage (%)'} htmlFor="adm-pct">
                  <input id="adm-pct" type="number" min="0" max="100" step="0.1" className={inputCls} value={form.previousPercentage} onChange={(e) => setForm({ ...form, previousPercentage: e.target.value })} />
                </Field>
              </div>
              <Field label={tr('address')} htmlFor="adm-addr" required>
                <textarea id="adm-addr" rows={3} className={inputCls} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              </Field>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-navy-900">3. {tr('admission.stepDocs')}</h2>
              <p className="text-xs text-slate-600">
                {tr('admission.uploadHint')}
              </p>
              <div className="grid sm:grid-cols-2 gap-4">
                {requiredDocs.map((d: any, idx: number) => {
                  const key = d.key || d.label || String(idx);
                  return (
                    <div key={key} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-navy-900">
                          {pickLang(d.label, d.labelHi, lang)} {d.required && <span className="text-red-600">*</span>}
                        </span>
                        {files[key] && <FileCheck2 className="w-4 h-4 text-emerald-600" />}
                      </div>
                      <label className="flex items-center gap-2 px-3 py-2.5 rounded-lg border border-dashed border-slate-400 bg-white text-xs text-slate-700 cursor-pointer hover:border-orange-500">
                        <Upload className="w-4 h-4 text-orange-600 shrink-0" />
                        <span className="truncate">{files[key]?.name || (lang === 'hi' ? 'फ़ाइल चुनें (PDF / JPG / PNG)' : 'Choose PDF / JPG / PNG')}</span>
                        <input
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png,.webp"
                          className="sr-only"
                          onChange={(e) => {
                            const file = e.target.files?.[0] || null;
                            if (file && file.size > 5 * 1024 * 1024) {
                              toast.error(lang === 'hi' ? 'फ़ाइल 5MB से बड़ी है।' : 'File exceeds 5MB limit.');
                              return;
                            }
                            setFiles((prev) => ({ ...prev, [key]: file }));
                          }}
                        />
                      </label>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-navy-900">4. {lang === 'hi' ? 'जानकारी जाँचें और जमा करें' : 'Review & Submit Application'}</h2>
              <div className="grid sm:grid-cols-2 gap-3 text-sm bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div><span className="text-xs text-slate-500 block">{lang === 'hi' ? 'विद्यार्थी का नाम' : 'Student Name'}</span><strong>{form.studentName}</strong></div>
                <div><span className="text-xs text-slate-500 block">{tr('classLabel')} / {tr('streamLabel')}</span><strong>{selectedClass?.name} {showStream ? `(${form.stream})` : ''}</strong></div>
                <div><span className="text-xs text-slate-500 block">{lang === 'hi' ? 'जन्म तिथि / लिंग' : 'Date of Birth / Gender'}</span><strong>{form.dateOfBirth} • {form.gender}</strong></div>
                <div><span className="text-xs text-slate-500 block">{lang === 'hi' ? 'पिता / माता' : 'Father / Mother'}</span><strong>{form.fatherName} / {form.motherName}</strong></div>
                <div><span className="text-xs text-slate-500 block">{tr('phone')} / {tr('email')}</span><strong>{form.mobileNumber} {form.email && `• ${form.email}`}</strong></div>
                <div><span className="text-xs text-slate-500 block">{lang === 'hi' ? 'पिछला विद्यालय' : 'Previous School'}</span><strong>{form.previousSchool} ({form.previousClass})</strong></div>
                <div className="sm:col-span-2"><span className="text-xs text-slate-500 block">{tr('admission.requiredDocs')}</span><strong>{Object.values(files).filter(Boolean).length} {lang === 'hi' ? 'फ़ाइल(ें) अपलोड के लिए तैयार' : 'file(s) ready for private upload'}</strong></div>
              </div>
              <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                <input type="checkbox" checked={form.parentConsent} onChange={(e) => setForm({ ...form, parentConsent: e.target.checked })} className="mt-0.5" />
                <span>{lang === 'hi' ? 'मैं पुष्टि करता/करती हूँ कि दी गई सभी जानकारी सही है और विद्यालय द्वारा सुरक्षित प्रवेश प्रक्रिया की सहमति देता/देती हूँ।' : "I confirm that the provided details are accurate and consent to the school securely processing this child's admission data in accordance with privacy guidelines."}</span>
              </label>
            </div>
          )}

          <div className="flex items-center justify-between pt-4 border-t border-slate-200">
            <Button variant="outline" disabled={step === 1} onClick={() => setStep((s) => s - 1)}>
              <ArrowLeft className="w-4 h-4" /> {tr('exam.previous')}
            </Button>
            {step < 4 ? (
              <Button
                onClick={() => {
                  if (step === 1 && (!form.sessionId || !form.requestedClassId || !form.studentName || !form.dateOfBirth)) {
                    toast.error(lang === 'hi' ? 'कृपया विद्यार्थी और कक्षा की सभी ज़रूरी जानकारी भरें।' : 'Please fill all required student & class fields.');
                    return;
                  }
                  if (step === 2 && (!form.fatherName || !form.motherName || !form.mobileNumber || !form.address || !form.previousSchool || !form.previousClass)) {
                    toast.error(lang === 'hi' ? 'कृपया अभिभावक, मोबाइल और पिछले विद्यालय की जानकारी भरें।' : 'Please complete parent, contact, and previous school fields.');
                    return;
                  }
                  setStep((s) => s + 1);
                }}
              >
                {tr('exam.next')} <ArrowRight className="w-4 h-4" />
              </Button>
            ) : (
              <Button variant="success" disabled={submitting || !form.parentConsent} onClick={handleSubmit}>
                {submitting ? (lang === 'hi' ? 'जमा हो रहा है...' : 'Submitting & Uploading...') : tr('submitApplication')}
              </Button>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
};
