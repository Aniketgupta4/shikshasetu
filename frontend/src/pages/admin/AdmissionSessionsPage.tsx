import React, { useEffect, useState, useCallback } from 'react';
import {
  CalendarClock,
  Plus,
  Edit3,
  Trash2,
  CheckCircle2,
  Clock,
  Lock,
  AlertTriangle,
  Bell,
  Users,
  CalendarPlus,
} from 'lucide-react';
import { api } from '../../services/api';
import { useCms } from '../../context/CmsContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { useToast } from '../../components/ui/Toast';
import { Button, Card, Field, Modal, PageHeader, inputCls } from '../../components/ui';
import { formatLocalizedDate } from '../../utils/i18nHelpers';

const STATUS_STYLES: Record<string, string> = {
  Open: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  'Closing Soon': 'bg-amber-100 text-amber-800 border-amber-200',
  Upcoming: 'bg-blue-100 text-blue-800 border-blue-200',
  Closed: 'bg-rose-100 text-rose-800 border-rose-200',
  'Under Review': 'bg-purple-100 text-purple-800 border-purple-200',
  Completed: 'bg-slate-200 text-slate-700 border-slate-300',
};

const defaultForm = () => ({
  sessionName: '2027-28',
  openingDate: '2027-03-01',
  closingDate: '2027-07-31',
  closingSoonDays: 14,
  timezone: 'Asia/Kolkata',
  manualOverride: 'auto',
  isFeatured: true,
  eligibilityCriteria: 'Students passing the previous class from a recognized school are eligible.',
  eligibilityCriteriaHi: 'मान्यता प्राप्त विद्यालय से पिछली कक्षा उत्तीर्ण विद्यार्थी आवेदन के पात्र हैं।',
  guidelines: 'Submit the online form carefully and upload clear photos or PDFs of required documents.',
  guidelinesHi: 'ऑनलाइन फ़ॉर्म ध्यान से भरें और सभी आवश्यक दस्तावेज़ों की साफ़ फ़ोटो या PDF अपलोड करें।',
  announcementTitle: 'Online Admissions for Session 2027–28',
  announcementTitleHi: 'शैक्षणिक सत्र 2027–28 हेतु ऑनलाइन प्रवेश',
  announcementBody: 'Apply online from home and track your admission verification status anytime.',
  announcementBodyHi: 'घर बैठे ऑनलाइन आवेदन करें और अपने आवेदन की स्थिति कभी भी देखें।',
  instructions: 'Keep marksheet, Transfer Certificate, student photo, and DOB proof ready before applying.',
  instructionsHi: 'आवेदन से पहले अंकतालिका, TC, विद्यार्थी फ़ोटो और जन्म तिथि प्रमाण तैयार रखें।',
  contactInfo: 'Contact the school office during working hours for admission assistance.',
  contactInfoHi: 'प्रवेश सहायता के लिए विद्यालय समय में कार्यालय से संपर्क करें।',
  eligibleClasses: [
    { className: 'Class 9', numericLevel: 9, enabled: true, seats: 0, streams: [] as string[] },
    { className: 'Class 10', numericLevel: 10, enabled: true, seats: 0, streams: [] as string[] },
    { className: 'Class 11', numericLevel: 11, enabled: true, seats: 0, streams: ['Science', 'Commerce', 'Arts'] },
    { className: 'Class 12', numericLevel: 12, enabled: true, seats: 0, streams: ['Science', 'Commerce', 'Arts'] },
  ],
  requiredDocuments: [
    { label: 'Previous School Marksheet', labelHi: 'पिछले विद्यालय की अंकतालिका', required: true },
    { label: 'Transfer Certificate (TC)', labelHi: 'स्थानांतरण प्रमाणपत्र (TC)', required: true },
    { label: 'Student Passport Photograph', labelHi: 'विद्यार्थी का पासपोर्ट फ़ोटो', required: true },
    { label: 'Date of Birth Proof', labelHi: 'जन्म तिथि प्रमाण', required: true },
    { label: 'Address Proof', labelHi: 'पते का प्रमाण', required: false },
  ],
});

export const AdmissionSessionsPage: React.FC = () => {
  const { tr, lang } = useLanguage();
  const { refreshCms } = useCms();
  const { showToast } = useToast();
  const [sessions, setSessions] = useState<any[]>([]);
  const [subscribers, setSubscribers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<any>(defaultForm());
  const [saving, setSaving] = useState(false);

  const [extendTarget, setExtendTarget] = useState<any | null>(null);
  const [extensionUntil, setExtensionUntil] = useState('');
  const [extensionReason, setExtensionReason] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admission-sessions');
      setSessions(data.data?.items || []);
      setSubscribers(data.data?.subscribers || []);
    } catch (e: any) {
      showToast(e?.response?.data?.message || tr('somethingWrong'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast, tr]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditingId(null);
    setForm(defaultForm());
    setModalOpen(true);
  };

  const openEdit = (s: any) => {
    setEditingId(s._id);
    setForm({
      sessionName: s.sessionName,
      openingDate: s.openingDate ? String(s.openingDate).slice(0, 10) : '',
      closingDate: s.closingDate ? String(s.closingDate).slice(0, 10) : '',
      closingSoonDays: s.closingSoonDays || 14,
      timezone: s.timezone || 'Asia/Kolkata',
      manualOverride: s.manualOverride || 'auto',
      isFeatured: s.isFeatured !== false,
      eligibilityCriteria: s.eligibilityCriteria || '',
      eligibilityCriteriaHi: s.eligibilityCriteriaHi || '',
      guidelines: s.guidelines || '',
      guidelinesHi: s.guidelinesHi || '',
      announcementTitle: s.announcementTitle || '',
      announcementTitleHi: s.announcementTitleHi || '',
      announcementBody: s.announcementBody || '',
      announcementBodyHi: s.announcementBodyHi || '',
      instructions: s.instructions || '',
      instructionsHi: s.instructionsHi || '',
      contactInfo: s.contactInfo || '',
      contactInfoHi: s.contactInfoHi || '',
      eligibleClasses: s.eligibleClasses?.length ? s.eligibleClasses : defaultForm().eligibleClasses,
      requiredDocuments: s.requiredDocuments?.length ? s.requiredDocuments : defaultForm().requiredDocuments,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        await api.put(`/admission-sessions/${editingId}`, form);
      } else {
        await api.post('/admission-sessions', form);
      }
      showToast(tr('savedSuccess'), 'success');
      setModalOpen(false);
      await Promise.all([load(), refreshCms()]);
    } catch (err: any) {
      showToast(err?.response?.data?.message || tr('somethingWrong'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleOverride = async (session: any, manualOverride: string) => {
    try {
      await api.patch(`/admission-sessions/${session._id}/override`, {
        manualOverride,
        reason: `Headmaster set override to ${manualOverride}`,
      });
      showToast(`${session.sessionName}: ${manualOverride.toUpperCase()}`, 'success');
      await Promise.all([load(), refreshCms()]);
    } catch (err: any) {
      showToast(err?.response?.data?.message || tr('somethingWrong'), 'error');
    }
  };

  const handleExtend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!extendTarget) return;
    setSaving(true);
    try {
      await api.patch(`/admission-sessions/${extendTarget._id}/extend`, {
        extensionUntil,
        extensionReason,
      });
      showToast(tr('savedSuccess'), 'success');
      setExtendTarget(null);
      await Promise.all([load(), refreshCms()]);
    } catch (err: any) {
      showToast(err?.response?.data?.message || tr('somethingWrong'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm(tr('confirmDelete'))) return;
    try {
      await api.delete(`/admission-sessions/${id}`);
      showToast(tr('savedSuccess'), 'success');
      await Promise.all([load(), refreshCms()]);
    } catch (err: any) {
      showToast(err?.response?.data?.message || tr('somethingWrong'), 'error');
    }
  };

  const addDocRow = () => {
    setForm((prev: any) => ({
      ...prev,
      requiredDocuments: [...prev.requiredDocuments, { label: '', labelHi: '', required: true }],
    }));
  };

  const updateClassRow = (idx: number, patch: any) => {
    setForm((prev: any) => ({
      ...prev,
      eligibleClasses: prev.eligibleClasses.map((c: any, i: number) => (i === idx ? { ...c, ...patch } : c)),
    }));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr('admission.manageTitle', 'Admission Session Management')}
        subtitle={tr(
          'admission.manageSub',
          'Control seasonal admission dates, manual open/close overrides, deadline extensions, classes, seats, and bilingual announcements.'
        )}
        actions={
          <Button onClick={openCreate}>
            <Plus className="w-4 h-4" /> {tr('admission.createSession', 'Create Admission Session')}
          </Button>
        }
      />

      {loading ? (
        <Card className="p-8 text-center text-sm text-slate-500">{tr('loading')}</Card>
      ) : sessions.length === 0 ? (
        <Card className="p-10 text-center space-y-4">
          <CalendarClock className="w-12 h-12 text-orange-400 mx-auto" />
          <div className="space-y-1">
            <h3 className="text-lg font-extrabold text-navy-900">
              {lang === 'hi' ? 'अभी कोई प्रवेश सत्र नहीं बना है' : 'No Admission Session Configured Yet'}
            </h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              {lang === 'hi'
                ? 'मार्च–जुलाई जैसी तिथियों के साथ 2027–28 प्रवेश सत्र बनाएँ ताकि वेबसाइट पर प्रवेश अपने आप खुले और बंद हो।'
                : 'Create your 2027–28 seasonal admission window (default suggestion: March 1 – July 31) so the homepage and admission form open and close automatically.'}
            </p>
          </div>
          <Button onClick={openCreate}>
            <Plus className="w-4 h-4" /> {tr('admission.createSession', 'Create Admission Session')}
          </Button>
        </Card>
      ) : (
        <div className="grid gap-5">
          {sessions.map((s) => {
            const win = s.computed || {};
            const status = win.status || 'Closed';
            return (
              <Card key={s._id} className="p-5 sm:p-6 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-xl font-extrabold text-navy-900">
                        {tr('sessionLabel')} {s.sessionName}
                      </h3>
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border ${
                          STATUS_STYLES[status] || STATUS_STYLES.Closed
                        }`}
                      >
                        {status === 'Open' && <CheckCircle2 className="w-3.5 h-3.5" />}
                        {status === 'Closing Soon' && <AlertTriangle className="w-3.5 h-3.5" />}
                        {status === 'Upcoming' && <Clock className="w-3.5 h-3.5" />}
                        {status === 'Closed' && <Lock className="w-3.5 h-3.5" />}
                        {tr(`admission.statusLabels.${status}`, status)}
                      </span>
                      {s.isFeatured && (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-orange-100 text-orange-700">
                          {lang === 'hi' ? 'मुख्य पृष्ठ पर सक्रिय' : 'Featured on Homepage'}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-600">
                      <strong>{tr('admission.openingDate')}:</strong> {formatLocalizedDate(s.openingDate, lang)} &nbsp;•&nbsp;
                      <strong>{tr('admission.lastDate')}:</strong> {formatLocalizedDate(win.effectiveClosingDate || s.closingDate, lang)}
                      {s.extensionUntil && (
                        <span className="ml-2 text-orange-600 font-semibold">
                          ({tr('admission.extendedNote', 'Extended to {{date}}', { date: formatLocalizedDate(s.extensionUntil, lang) })})
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-slate-500">
                      {lang === 'hi' ? 'सक्रिय कक्षाएँ:' : 'Enabled classes:'}{' '}
                      {(s.eligibleClasses || [])
                        .filter((c: any) => c.enabled !== false)
                        .map((c: any) => `${c.className}${c.seats > 0 ? ` (${c.seats})` : ''}`)
                        .join(', ') || 'Classes 9–12'}
                      {' '}• Override: <strong className="uppercase">{s.manualOverride || 'auto'}</strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={tr('admission.overrideStatus')}
                      value={s.manualOverride || 'auto'}
                      onChange={(e) => handleOverride(s, e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-navy-900"
                    >
                      <option value="auto">{lang === 'hi' ? 'ऑटो (तिथि अनुसार)' : 'Auto (By Dates)'}</option>
                      <option value="open">{lang === 'hi' ? 'जबरन खोलें (Open)' : 'Force Open'}</option>
                      <option value="closed">{lang === 'hi' ? 'जबरन बंद करें (Closed)' : 'Force Closed'}</option>
                      <option value="under_review">{lang === 'hi' ? 'जाँच जारी (Under Review)' : 'Under Review'}</option>
                      <option value="completed">{lang === 'hi' ? 'पूर्ण (Completed)' : 'Completed'}</option>
                    </select>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setExtendTarget(s);
                        setExtensionUntil(s.extensionUntil ? String(s.extensionUntil).slice(0, 10) : String(s.closingDate).slice(0, 10));
                        setExtensionReason(s.extensionReason || '');
                      }}
                    >
                      <CalendarPlus className="w-4 h-4" /> {tr('admission.extendDeadline')}
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => openEdit(s)}>
                      <Edit3 className="w-4 h-4" /> {tr('edit')}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => handleDelete(s._id)} aria-label={tr('delete')}>
                      <Trash2 className="w-4 h-4 text-rose-600" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Parent Admission Opening Alert Subscribers */}
      <Card className="p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Bell className="w-5 h-5 text-orange-600" />
            <h3 className="font-extrabold text-navy-900">
              {tr('admission.subscribersTitle', 'Admission Opening Alert Subscribers')} ({subscribers.length})
            </h3>
          </div>
          <Users className="w-4 h-4 text-slate-400" />
        </div>
        {subscribers.length === 0 ? (
          <p className="text-sm text-slate-500">{tr('noRecords')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                <tr>
                  <th className="px-3 py-2">{tr('parent')}</th>
                  <th className="px-3 py-2">{tr('phone')}</th>
                  <th className="px-3 py-2">{tr('classLabel')}</th>
                  <th className="px-3 py-2">{tr('sessionLabel')}</th>
                  <th className="px-3 py-2">{tr('date')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {subscribers.map((sub) => (
                  <tr key={sub._id}>
                    <td className="px-3 py-2.5 font-semibold text-navy-900">{sub.parentName}</td>
                    <td className="px-3 py-2.5">{sub.mobileNumber}</td>
                    <td className="px-3 py-2.5">{sub.targetClass}</td>
                    <td className="px-3 py-2.5">{sub.sessionName}</td>
                    <td className="px-3 py-2.5 text-slate-500">{formatLocalizedDate(sub.createdAt, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? tr('admission.editSession') : tr('admission.createSession')}
        maxWidthClass="max-w-4xl"
      >
        <form onSubmit={handleSave} className="space-y-5 max-h-[75vh] overflow-y-auto pr-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Field label={tr('sessionLabel')} required>
              <input
                className={inputCls}
                value={form.sessionName}
                onChange={(e) => setForm({ ...form, sessionName: e.target.value })}
                placeholder="2027-28"
                required
              />
            </Field>
            <Field label={tr('admission.openingDate')} required>
              <input
                type="date"
                className={inputCls}
                value={form.openingDate}
                onChange={(e) => setForm({ ...form, openingDate: e.target.value })}
                required
              />
            </Field>
            <Field label={tr('admission.lastDate')} required>
              <input
                type="date"
                className={inputCls}
                value={form.closingDate}
                onChange={(e) => setForm({ ...form, closingDate: e.target.value })}
                required
              />
            </Field>
            <Field label={lang === 'hi' ? 'जल्द बंद अलर्ट (दिन)' : 'Closing Soon Days'}>
              <input
                type="number"
                min={1}
                max={60}
                className={inputCls}
                value={form.closingSoonDays}
                onChange={(e) => setForm({ ...form, closingSoonDays: Number(e.target.value) })}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={tr('admission.overrideStatus')}>
              <select
                className={inputCls}
                value={form.manualOverride}
                onChange={(e) => setForm({ ...form, manualOverride: e.target.value })}
              >
                <option value="auto">{lang === 'hi' ? 'ऑटो (तिथि अनुसार)' : 'Auto (By Configured Dates)'}</option>
                <option value="open">Open</option>
                <option value="closed">Closed</option>
                <option value="under_review">Under Review</option>
                <option value="completed">Completed</option>
              </select>
            </Field>
            <label className="flex items-center gap-2.5 pt-6 text-sm font-semibold text-navy-900 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isFeatured}
                onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
                className="w-4 h-4 accent-orange-600"
              />
              {lang === 'hi' ? 'इस सत्र को मुख्य पृष्ठ पर दिखाएँ' : 'Show this session on the public homepage'}
            </label>
          </div>

          {/* Eligible Classes & Seats */}
          <div className="rounded-xl border border-slate-200 p-4 space-y-3">
            <h4 className="font-bold text-sm text-navy-900">{tr('admission.eligibleClasses')} &amp; {tr('admission.seatsAvailable')}</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {form.eligibleClasses.map((cls: any, idx: number) => (
                <div key={cls.numericLevel} className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2">
                  <label className="flex items-center gap-2 text-sm font-semibold text-navy-900">
                    <input
                      type="checkbox"
                      checked={cls.enabled !== false}
                      onChange={(e) => updateClassRow(idx, { enabled: e.target.checked })}
                      className="w-4 h-4 accent-orange-600"
                    />
                    {cls.className}
                  </label>
                  <input
                    type="number"
                    min={0}
                    placeholder="Seats (0=open)"
                    value={cls.seats || 0}
                    onChange={(e) => updateClassRow(idx, { seats: Number(e.target.value) })}
                    className="w-28 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Bilingual Announcements & Guidelines */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Announcement Title (English)">
              <input className={inputCls} value={form.announcementTitle} onChange={(e) => setForm({ ...form, announcementTitle: e.target.value })} />
            </Field>
            <Field label="घोषणा शीर्षक (हिन्दी)">
              <input className={inputCls} value={form.announcementTitleHi} onChange={(e) => setForm({ ...form, announcementTitleHi: e.target.value })} />
            </Field>
            <Field label="Announcement Body (English)">
              <textarea rows={2} className={inputCls} value={form.announcementBody} onChange={(e) => setForm({ ...form, announcementBody: e.target.value })} />
            </Field>
            <Field label="घोषणा विवरण (हिन्दी)">
              <textarea rows={2} className={inputCls} value={form.announcementBodyHi} onChange={(e) => setForm({ ...form, announcementBodyHi: e.target.value })} />
            </Field>
            <Field label="Admission Guidelines (English)">
              <textarea rows={2} className={inputCls} value={form.guidelines} onChange={(e) => setForm({ ...form, guidelines: e.target.value })} />
            </Field>
            <Field label="प्रवेश दिशा-निर्देश (हिन्दी)">
              <textarea rows={2} className={inputCls} value={form.guidelinesHi} onChange={(e) => setForm({ ...form, guidelinesHi: e.target.value })} />
            </Field>
            <Field label="Eligibility Criteria (English)">
              <textarea rows={2} className={inputCls} value={form.eligibilityCriteria} onChange={(e) => setForm({ ...form, eligibilityCriteria: e.target.value })} />
            </Field>
            <Field label="पात्रता शर्तें (हिन्दी)">
              <textarea rows={2} className={inputCls} value={form.eligibilityCriteriaHi} onChange={(e) => setForm({ ...form, eligibilityCriteriaHi: e.target.value })} />
            </Field>
            <Field label="Important Instructions (English)">
              <textarea rows={2} className={inputCls} value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} />
            </Field>
            <Field label="महत्वपूर्ण निर्देश (हिन्दी)">
              <textarea rows={2} className={inputCls} value={form.instructionsHi} onChange={(e) => setForm({ ...form, instructionsHi: e.target.value })} />
            </Field>
            <Field label="Admission Help Contact (English)">
              <input className={inputCls} value={form.contactInfo} onChange={(e) => setForm({ ...form, contactInfo: e.target.value })} />
            </Field>
            <Field label="सहायता संपर्क (हिन्दी)">
              <input className={inputCls} value={form.contactInfoHi} onChange={(e) => setForm({ ...form, contactInfoHi: e.target.value })} />
            </Field>
          </div>

          {/* Required Documents */}
          <div className="rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-sm text-navy-900">{tr('admission.requiredDocs')}</h4>
              <Button type="button" size="sm" variant="outline" onClick={addDocRow}>
                <Plus className="w-3.5 h-3.5" /> {tr('add')}
              </Button>
            </div>
            {form.requiredDocuments.map((doc: any, idx: number) => (
              <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <input
                  className={`${inputCls} sm:col-span-5`}
                  placeholder="English label"
                  value={doc.label}
                  onChange={(e) =>
                    setForm((prev: any) => ({
                      ...prev,
                      requiredDocuments: prev.requiredDocuments.map((d: any, i: number) =>
                        i === idx ? { ...d, label: e.target.value } : d
                      ),
                    }))
                  }
                />
                <input
                  className={`${inputCls} sm:col-span-5`}
                  placeholder="हिन्दी नाम"
                  value={doc.labelHi || ''}
                  onChange={(e) =>
                    setForm((prev: any) => ({
                      ...prev,
                      requiredDocuments: prev.requiredDocuments.map((d: any, i: number) =>
                        i === idx ? { ...d, labelHi: e.target.value } : d
                      ),
                    }))
                  }
                />
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev: any) => ({
                      ...prev,
                      requiredDocuments: prev.requiredDocuments.filter((_: any, i: number) => i !== idx),
                    }))
                  }
                  className="sm:col-span-2 text-xs font-semibold text-rose-600 hover:underline py-2"
                >
                  {tr('delete')}
                </button>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              {tr('cancel')}
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? tr('loading') : tr('savePublish')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Extend Deadline Modal */}
      <Modal
        open={Boolean(extendTarget)}
        onClose={() => setExtendTarget(null)}
        title={tr('admission.extendDeadline')}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleExtend} className="space-y-4">
          <Field label={lang === 'hi' ? 'नई अंतिम तिथि' : 'New Extended Closing Date'} required>
            <input
              type="date"
              className={inputCls}
              value={extensionUntil}
              onChange={(e) => setExtensionUntil(e.target.value)}
              required
            />
          </Field>
          <Field label={lang === 'hi' ? 'तिथि बढ़ाने का कारण' : 'Reason for Extension'} required>
            <textarea
              rows={3}
              className={inputCls}
              value={extensionReason}
              onChange={(e) => setExtensionReason(e.target.value)}
              placeholder={lang === 'hi' ? 'जैसे: अभिभावकों के अनुरोध पर समय बढ़ाया गया' : 'e.g. Extended on request of parents/guardians'}
              required
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setExtendTarget(null)}>
              {tr('cancel')}
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? tr('loading') : tr('save')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
