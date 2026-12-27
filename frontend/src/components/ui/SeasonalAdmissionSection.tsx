import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Lock,
  AlertTriangle,
  FileText,
  ArrowRight,
  Bell,
  Search,
  BookOpen,
} from 'lucide-react';
import { api } from '../../services/api';
import { useLanguage } from '../../i18n/LanguageContext';
import { useToast } from './Toast';
import { formatLocalizedDate, pickLang } from '../../utils/i18nHelpers';

interface Props {
  admissionWindow: any;
  compact?: boolean;
}

const BADGE_CLASSES: Record<string, string> = {
  Open: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  'Closing Soon': 'bg-amber-100 text-amber-800 border-amber-300',
  Upcoming: 'bg-blue-100 text-blue-800 border-blue-200',
  Closed: 'bg-rose-100 text-rose-800 border-rose-200',
  'Under Review': 'bg-purple-100 text-purple-800 border-purple-200',
  Completed: 'bg-slate-200 text-slate-700 border-slate-300',
};

export const SeasonalAdmissionSection: React.FC<Props> = ({ admissionWindow, compact = false }) => {
  const { tr, lang } = useLanguage();
  const { showToast } = useToast();
  const [showAlertForm, setShowAlertForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [registered, setRegistered] = useState(false);
  const [alertForm, setAlertForm] = useState({
    parentName: '',
    mobileNumber: '',
    email: '',
    targetClass: 'Class 9',
    consentGiven: false,
  });

  if (!admissionWindow) return null;

  const status: string = admissionWindow.status || 'Closed';
  const canApply = Boolean(admissionWindow.canSubmitNew);
  const sessionLabel = admissionWindow.sessionName || '2027–28';
  const openDateStr = formatLocalizedDate(admissionWindow.openingDate, lang);
  const closeDateStr = formatLocalizedDate(
    admissionWindow.effectiveClosingDate || admissionWindow.closingDate,
    lang
  );

  const headingByStatus: Record<string, string> = {
    Open: tr('admission.openHeading', `Admissions Open for Academic Session ${sessionLabel}`, { session: sessionLabel }),
    'Closing Soon': tr('admission.closingSoonHeading', `Admissions Closing Soon — Session ${sessionLabel}`, { session: sessionLabel }),
    Upcoming: tr('admission.upcomingHeading', 'Admissions Opening Soon'),
    Closed: tr('admission.closedHeading', `Admissions Closed for Session ${sessionLabel}`, { session: sessionLabel }),
    'Under Review': tr('admission.underReviewHeading', `Applications Under Review — Session ${sessionLabel}`, { session: sessionLabel }),
    Completed: tr('admission.completedHeading', `Admission Process Completed — Session ${sessionLabel}`, { session: sessionLabel }),
  };

  const descByStatus: Record<string, string> = {
    Open: pickLang(admissionWindow.announcementBody, admissionWindow.announcementBodyHi, lang) || tr('admission.openDesc'),
    'Closing Soon': pickLang(admissionWindow.announcementBody, admissionWindow.announcementBodyHi, lang) || tr('admission.openDesc'),
    Upcoming: tr('admission.upcomingDesc', `Online admission applications will be available from ${openDateStr}.`, { date: openDateStr }),
    Closed: tr('admission.closedDesc'),
    'Under Review': tr('admission.underReviewDesc'),
    Completed: tr('admission.completedDesc'),
  };

  const enabledClasses = (admissionWindow.eligibleClasses || []).filter((c: any) => c.enabled !== false);
  const docs = admissionWindow.requiredDocuments || [];

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!alertForm.consentGiven) {
      showToast(
        lang === 'hi' ? 'कृपया सूचना प्राप्त करने की सहमति बॉक्स पर टिक करें।' : 'Please tick the consent box to receive notifications.',
        'error'
      );
      return;
    }
    setSubmitting(true);
    try {
      await api.post('/public/admission-alerts', {
        ...alertForm,
        preferredLanguage: lang,
        sessionName: admissionWindow.sessionName || '',
      });
      setRegistered(true);
      showToast(tr('admission.notifySuccess'), 'success');
    } catch (err: any) {
      showToast(err?.response?.data?.message || tr('somethingWrong'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      aria-label={tr('admission.sectionBadge')}
      className={`rounded-3xl border bg-white shadow-[0_12px_36px_rgba(11,31,58,0.08)] overflow-hidden ${
        canApply ? 'border-orange-300' : 'border-slate-200'
      }`}
    >
      <div
        className={`h-1.5 ${
          status === 'Open'
            ? 'bg-gradient-to-r from-emerald-500 via-orange-500 to-orange-600'
            : status === 'Closing Soon'
            ? 'bg-gradient-to-r from-amber-500 to-orange-600'
            : 'bg-gradient-to-r from-navy-900 to-orange-500'
        }`}
      />
      <div className={compact ? 'p-5 sm:p-6' : 'p-6 sm:p-8'}>
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
          {/* Left Content */}
          <div className="space-y-4 flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border ${
                  BADGE_CLASSES[status] || BADGE_CLASSES.Closed
                }`}
              >
                {status === 'Open' && <CheckCircle2 className="w-3.5 h-3.5" />}
                {status === 'Closing Soon' && <AlertTriangle className="w-3.5 h-3.5" />}
                {status === 'Upcoming' && <Clock className="w-3.5 h-3.5" />}
                {(status === 'Closed' || status === 'Completed') && <Lock className="w-3.5 h-3.5" />}
                {status === 'Under Review' && <Search className="w-3.5 h-3.5" />}
                {tr(`admission.statusLabels.${status}`, status)}
              </span>
              {admissionWindow.sessionName && (
                <span className="text-xs font-bold text-orange-600 uppercase tracking-wider">
                  {tr('sessionLabel')}: {admissionWindow.sessionName}
                </span>
              )}
              {canApply && typeof admissionWindow.daysUntilClose === 'number' && admissionWindow.daysUntilClose >= 0 && (
                <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
                  {tr('admission.daysLeft', `${admissionWindow.daysUntilClose} day(s) left`, {
                    count: admissionWindow.daysUntilClose,
                  })}
                </span>
              )}
            </div>

            <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-900 leading-tight">
              {headingByStatus[status] || headingByStatus.Closed}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
              {descByStatus[status] || descByStatus.Closed}
            </p>

            {/* Key Dates & Classes */}
            {admissionWindow.configured && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div className="rounded-xl bg-orange-50/70 border border-orange-100 px-3.5 py-2.5">
                  <p className="text-[11px] font-bold text-orange-700 uppercase flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" /> {tr('admission.openingDate')}
                  </p>
                  <p className="text-sm font-extrabold text-navy-900 mt-0.5">{openDateStr}</p>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5">
                  <p className="text-[11px] font-bold text-slate-600 uppercase flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" /> {tr('admission.lastDate')}
                  </p>
                  <p className="text-sm font-extrabold text-navy-900 mt-0.5">{closeDateStr}</p>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5">
                  <p className="text-[11px] font-bold text-slate-600 uppercase flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5" /> {tr('admission.eligibleClasses')}
                  </p>
                  <p className="text-sm font-extrabold text-navy-900 mt-0.5 truncate">
                    {enabledClasses.length > 0
                      ? enabledClasses.map((c: any) => c.className).join(', ')
                      : tr('classesRange')}
                  </p>
                </div>
              </div>
            )}

            {/* Required Docs Preview (when open) */}
            {!compact && canApply && docs.length > 0 && (
              <div className="pt-1">
                <p className="text-xs font-extrabold text-navy-900 uppercase tracking-wide flex items-center gap-1.5 mb-2">
                  <FileText className="w-3.5 h-3.5 text-orange-600" /> {tr('admission.requiredDocs')}
                </p>
                <div className="flex flex-wrap gap-2">
                  {docs.slice(0, 6).map((d: any, i: number) => (
                    <span
                      key={i}
                      className="text-xs font-semibold bg-slate-50 border border-slate-200 text-slate-700 px-2.5 py-1 rounded-full"
                    >
                      {pickLang(d.label, d.labelHi, lang)}
                      {d.required ? ' *' : ''}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Action Buttons (Large & Rural-Mobile Friendly) */}
          <div className="flex flex-col gap-3 shrink-0 lg:w-72">
            {canApply ? (
              <Link
                to="/online-admission"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-extrabold text-base px-5 py-3.5 shadow-sm transition-colors"
              >
                {tr('admission.applyBtn')} <ArrowRight className="w-5 h-5" />
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setShowAlertForm((v) => !v)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-navy-900 hover:bg-slate-800 text-white font-bold text-sm px-5 py-3.5 transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4 text-orange-400" /> {tr('admission.notifyTitle')}
              </button>
            )}

            <Link
              to="/admission-guidelines"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border-2 border-orange-200 bg-orange-50/50 hover:bg-orange-50 text-orange-700 font-bold text-sm px-5 py-3 transition-colors"
            >
              <FileText className="w-4 h-4" /> {tr('admission.guidelinesBtn')}
            </Link>

            <Link
              to="/track-application"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-sm px-5 py-2.5 transition-colors"
            >
              <Search className="w-4 h-4" /> {tr('admission.trackBtn')}
            </Link>
          </div>
        </div>

        {/* Consent-Gated Admission Alert Subscription Form (when closed/upcoming) */}
        {!canApply && showAlertForm && (
          <div className="mt-6 pt-6 border-t border-slate-200">
            {registered ? (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm font-semibold text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                {tr('admission.notifySuccess')}
              </div>
            ) : (
              <form onSubmit={handleSubscribe} className="space-y-4">
                <div>
                  <h3 className="text-base font-extrabold text-navy-900">{tr('admission.notifyTitle')}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">{tr('admission.notifySubtitle')}</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <input
                    required
                    placeholder={tr('admission.notifyName')}
                    value={alertForm.parentName}
                    onChange={(e) => setAlertForm({ ...alertForm, parentName: e.target.value })}
                    className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                  <input
                    required
                    type="tel"
                    placeholder={tr('admission.notifyMobile')}
                    value={alertForm.mobileNumber}
                    onChange={(e) => setAlertForm({ ...alertForm, mobileNumber: e.target.value })}
                    className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                  <input
                    type="email"
                    placeholder={tr('admission.notifyEmail')}
                    value={alertForm.email}
                    onChange={(e) => setAlertForm({ ...alertForm, email: e.target.value })}
                    className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                  <select
                    value={alertForm.targetClass}
                    onChange={(e) => setAlertForm({ ...alertForm, targetClass: e.target.value })}
                    className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white"
                  >
                    <option value="Class 9">{lang === 'hi' ? 'कक्षा 9' : 'Class 9'}</option>
                    <option value="Class 10">{lang === 'hi' ? 'कक्षा 10' : 'Class 10'}</option>
                    <option value="Class 11">{lang === 'hi' ? 'कक्षा 11' : 'Class 11'}</option>
                    <option value="Class 12">{lang === 'hi' ? 'कक्षा 12' : 'Class 12'}</option>
                  </select>
                </div>
                <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={alertForm.consentGiven}
                    onChange={(e) => setAlertForm({ ...alertForm, consentGiven: e.target.checked })}
                    className="w-4 h-4 mt-0.5 accent-orange-600 shrink-0"
                  />
                  <span>{tr('admission.notifyConsent')}</span>
                </label>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white font-bold text-sm px-6 py-2.5 cursor-pointer"
                >
                  <Bell className="w-4 h-4" />
                  {submitting ? tr('loading') : tr('admission.notifySubmit')}
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
