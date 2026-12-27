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

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const { data } = await api.post('/admissions', {
        ...form,
        stream: showStream ? form.stream : 'General',
        previousPercentage: form.previousPercentage ? Number(form.previousPercentage) : undefined,
      });
      const app = data.data;

      // Upload attached documents privately right after creating application
      const entries = Object.entries(files).filter(([, f]) => f !== null) as [string, File][];
      for (const [docType, file] of entries) {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('documentType', docType);
        fd.append('admissionApplicationId', app._id);
        fd.append('applicationCode', app.applicationId);
        fd.append('mobileNumber', form.mobileNumber);
        await api.post('/documents/upload', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      }

      setSubmittedApp(app);
      toast.success(`Application submitted! ID: ${app.applicationId}`);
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
          <h1 className="text-2xl font-bold text-navy-900">Admission Application Submitted!</h1>
          <p className="text-sm text-slate-600">
            Save your unique Application ID below to track document verification and approval status.
          </p>
          <div className="bg-portal-sky border border-blue-200 rounded-xl p-5 max-w-md mx-auto">
            <p className="text-xs font-semibold uppercase text-slate-600">Unique Application ID</p>
            <p className="text-2xl font-extrabold text-navy-900 tracking-wide mt-1">{submittedApp.applicationId}</p>
            <p className="text-xs text-slate-600 mt-2">
              Student: <strong>{submittedApp.studentName}</strong> • Registered Mobile: <strong>{submittedApp.mobileNumber}</strong>
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-4">
            <Link to={user?.role === 'parent' ? '/parent/applications' : '/track-application'}>
              <Button>Track Application Status</Button>
            </Link>
            <Button variant="outline" onClick={() => { setSubmittedApp(null); setStep(1); setFiles({}); }}>
              Submit Another Application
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
              Session 2026–27 Admissions
            </span>
            <h1 className="text-3xl font-extrabold text-navy-900">Online Admission Portal (Classes IX – XII)</h1>
            <p className="text-sm text-slate-600 mt-1.5">Submit your application digitally and upload supporting documents securely.</p>
            <div className="orange-accent-bar w-24 rounded-full mt-4" />
          </div>
        </div>
      )}

      <div className={embedded ? '' : 'max-w-4xl mx-auto px-4 py-8 dock-safe'}>
        {/* Progress Stepper */}
        <div className="grid grid-cols-4 gap-2 mb-6">
          {['Student Info', 'Parent & School', 'Documents', 'Review & Submit'].map((label, i) => {
            const active = step === i + 1;
            const done = step > i + 1;
            return (
              <div
                key={label}
                className={`p-2.5 rounded-lg border text-center text-xs font-semibold transition ${
                  done
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : active
                    ? 'bg-navy-900 border-navy-900 text-white'
                    : 'bg-white border-slate-200 text-slate-500'
                }`}
              >
                <span className="block text-[10px] opacity-80">Step {i + 1}</span>
                <span className="truncate block">{label}</span>
              </div>
            );
          })}
        </div>

        <Card className="p-6 space-y-5">
          {step === 1 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-navy-900">1. Session, Class & Student Details</h2>
              <div className="grid sm:grid-cols-3 gap-4">
                <Field label="Academic Session" htmlFor="adm-session" required>
                  <select id="adm-session" className={inputCls} value={form.sessionId} onChange={(e) => setForm({ ...form, sessionId: e.target.value })}>
                    <option value="">Select Session</option>
                    {(meta?.sessions || []).map((s: any) => (
                      <option key={s._id} value={s._id}>{s.name} {s.isCurrent ? '(Current)' : ''}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Admission Class" htmlFor="adm-class" required>
                  <select
                    id="adm-class"
                    className={inputCls}
                    value={form.requestedClassId}
                    onChange={(e) => {
                      const c = meta?.classes?.find((x: any) => x._id === e.target.value);
                      setForm({ ...form, requestedClassId: e.target.value, stream: c?.numericLevel >= 11 ? 'Science' : 'General' });
                    }}
                  >
                    <option value="">Select Class</option>
                    {(meta?.classes || []).map((c: any) => (
                      <option key={c._id} value={c._id}>{c.name}</option>
                    ))}
                  </select>
                </Field>
                {showStream && (
                  <Field label="Preferred Stream" htmlFor="adm-stream" required>
                    <select id="adm-stream" className={inputCls} value={form.stream} onChange={(e) => setForm({ ...form, stream: e.target.value })}>
                      {(selectedClass.streams || ['Science', 'Commerce', 'Arts']).map((st: string) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </Field>
                )}
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <Field label="Student Full Name" htmlFor="adm-name" required>
                  <input id="adm-name" className={inputCls} value={form.studentName} onChange={(e) => setForm({ ...form, studentName: e.target.value })} placeholder="As per previous school records" />
                </Field>
                <Field label="Date of Birth" htmlFor="adm-dob" required>
                  <input id="adm-dob" type="date" className={inputCls} value={form.dateOfBirth} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} />
                </Field>
                <Field label="Gender" htmlFor="adm-gender" required>
                  <select id="adm-gender" className={inputCls} value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </Field>
                <Field label="Category" htmlFor="adm-cat">
                  <select id="adm-cat" className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                    {['General', 'OBC', 'SC', 'ST', 'EWS', 'Other'].map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </Field>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-navy-900">2. Parent / Guardian & Previous School</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <Field label="Father's Name" htmlFor="adm-father" required>
                  <input id="adm-father" className={inputCls} value={form.fatherName} onChange={(e) => setForm({ ...form, fatherName: e.target.value })} />
                </Field>
                <Field label="Mother's Name" htmlFor="adm-mother" required>
                  <input id="adm-mother" className={inputCls} value={form.motherName} onChange={(e) => setForm({ ...form, motherName: e.target.value })} />
                </Field>
                <Field label="Guardian Name (if different)" htmlFor="adm-guardian">
                  <input id="adm-guardian" className={inputCls} value={form.guardianName} onChange={(e) => setForm({ ...form, guardianName: e.target.value })} />
                </Field>
                <Field label="Registered Mobile Number" htmlFor="adm-phone" required hint="Used for status tracking & alerts">
                  <input id="adm-phone" type="tel" className={inputCls} value={form.mobileNumber} onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })} />
                </Field>
                <Field label="Email Address" htmlFor="adm-email">
                  <input id="adm-email" type="email" className={inputCls} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                </Field>
                <Field label="Previous School Name" htmlFor="adm-prevschool" required>
                  <input id="adm-prevschool" className={inputCls} value={form.previousSchool} onChange={(e) => setForm({ ...form, previousSchool: e.target.value })} />
                </Field>
                <Field label="Previous Class Passed" htmlFor="adm-prevcls" required>
                  <input id="adm-prevcls" className={inputCls} placeholder="e.g., Class 8" value={form.previousClass} onChange={(e) => setForm({ ...form, previousClass: e.target.value })} />
                </Field>
                <Field label="Previous Exam Percentage (%)" htmlFor="adm-pct">
                  <input id="adm-pct" type="number" min="0" max="100" step="0.1" className={inputCls} value={form.previousPercentage} onChange={(e) => setForm({ ...form, previousPercentage: e.target.value })} />
                </Field>
              </div>
              <Field label="Residential Address" htmlFor="adm-addr" required>
                <textarea id="adm-addr" rows={3} className={inputCls} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              </Field>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-navy-900">3. Upload Required Documents (Private Storage)</h2>
              <p className="text-xs text-slate-600">
                Accepted formats: PDF, JPG, PNG (Max 5MB each). Uploaded documents are stored privately and visible only to authorized school staff and you.
              </p>
              <div className="grid sm:grid-cols-2 gap-4">
                {requiredDocs.map((d: any) => (
                  <div key={d.key} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-navy-900">
                        {d.label} {d.required && <span className="text-red-600">*</span>}
                      </span>
                      {files[d.key] && <FileCheck2 className="w-4 h-4 text-emerald-600" />}
                    </div>
                    <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-slate-400 bg-white text-xs text-slate-700 cursor-pointer hover:border-navy-700">
                      <Upload className="w-4 h-4 text-portal-blue shrink-0" />
                      <span className="truncate">{files[d.key]?.name || 'Choose PDF / JPG / PNG'}</span>
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png"
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0] || null;
                          if (file && file.size > 5 * 1024 * 1024) {
                            toast.error('File exceeds 5MB limit.');
                            return;
                          }
                          setFiles((prev) => ({ ...prev, [d.key]: file }));
                        }}
                      />
                    </label>
                  </div>
                ))}
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-navy-900">4. Review & Submit Application</h2>
              <div className="grid sm:grid-cols-2 gap-3 text-sm bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div><span className="text-xs text-slate-500 block">Student Name</span><strong>{form.studentName}</strong></div>
                <div><span className="text-xs text-slate-500 block">Class / Stream</span><strong>{selectedClass?.name} {showStream ? `(${form.stream})` : ''}</strong></div>
                <div><span className="text-xs text-slate-500 block">Date of Birth / Gender</span><strong>{form.dateOfBirth} • {form.gender}</strong></div>
                <div><span className="text-xs text-slate-500 block">Father / Mother</span><strong>{form.fatherName} / {form.motherName}</strong></div>
                <div><span className="text-xs text-slate-500 block">Mobile / Email</span><strong>{form.mobileNumber} {form.email && `• ${form.email}`}</strong></div>
                <div><span className="text-xs text-slate-500 block">Previous School</span><strong>{form.previousSchool} ({form.previousClass})</strong></div>
                <div className="sm:col-span-2"><span className="text-xs text-slate-500 block">Documents Attached</span><strong>{Object.values(files).filter(Boolean).length} file(s) ready for private upload</strong></div>
              </div>
              <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                <input type="checkbox" checked={form.parentConsent} onChange={(e) => setForm({ ...form, parentConsent: e.target.checked })} className="mt-0.5" />
                <span>I confirm that the provided details are accurate and consent to the school securely processing this child's admission data in accordance with privacy guidelines.</span>
              </label>
            </div>
          )}

          <div className="flex items-center justify-between pt-4 border-t border-slate-200">
            <Button variant="outline" disabled={step === 1} onClick={() => setStep((s) => s - 1)}>
              <ArrowLeft className="w-4 h-4" /> Previous
            </Button>
            {step < 4 ? (
              <Button
                onClick={() => {
                  if (step === 1 && (!form.sessionId || !form.requestedClassId || !form.studentName || !form.dateOfBirth)) {
                    toast.error('Please fill all required student & class fields.');
                    return;
                  }
                  if (step === 2 && (!form.fatherName || !form.motherName || !form.mobileNumber || !form.address || !form.previousSchool || !form.previousClass)) {
                    toast.error('Please complete parent, contact, and previous school fields.');
                    return;
                  }
                  setStep((s) => s + 1);
                }}
              >
                Next Step <ArrowRight className="w-4 h-4" />
              </Button>
            ) : (
              <Button variant="success" disabled={submitting || !form.parentConsent} onClick={handleSubmit}>
                {submitting ? 'Submitting & Uploading...' : 'Submit Admission Application'}
              </Button>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
};
