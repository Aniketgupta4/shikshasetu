import React, { useEffect, useState, useCallback } from 'react';
import { CalendarOff, Plus, CheckCircle2, XCircle } from 'lucide-react';
import { api, getApiError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { useToast } from '../../components/ui/Toast';
import { Button, Card, Field, Modal, PageHeader, StatusBadge, inputCls } from '../../components/ui';
import { WhatsAppButton } from '../../components/ui/WhatsAppButton';
import { formatDate } from '../../utils/format';

export const LeaveApplicationsPage: React.FC = () => {
  const { user } = useAuth();
  const { lang } = useLanguage();
  const toast = useToast();
  const canApply = user?.role === 'parent' || user?.role === 'student' || user?.role === 'teacher';
  const canApprove = user?.role === 'super_admin' || user?.role === 'teacher';

  const [items, setItems] = useState<any[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ leaveType: 'Medical', startDate: '', endDate: '', reason: '', remarks: '' });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/leaves');
      setItems(data.data || []);
    } catch (err) {
      toast.error(getApiError(err));
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/leaves', form);
      toast.success(lang === 'hi' ? 'अवकाश आवेदन जमा हो गया!' : 'Leave application submitted!');
      setModalOpen(false);
      setForm({ leaveType: 'Medical', startDate: '', endDate: '', reason: '', remarks: '' });
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const decide = async (id: string, status: 'Approved' | 'Rejected') => {
    const decisionRemarks = window.prompt(lang === 'hi' ? 'टिप्पणी लिखें (वैकल्पिक):' : 'Remarks (optional):') || '';
    try {
      await api.patch(`/leaves/${id}/decision`, { status, decisionRemarks });
      toast.success(
        status === 'Approved'
          ? (lang === 'hi' ? 'अवकाश स्वीकृत और उपस्थिति में दर्ज!' : 'Leave approved & synced to attendance!')
          : (lang === 'hi' ? 'अवकाश अस्वीकृत।' : 'Leave rejected.')
      );
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={lang === 'hi' ? 'अवकाश आवेदन (छुट्टी प्रबंधन)' : 'Leave Applications'}
        subtitle={
          lang === 'hi'
            ? 'विद्यार्थी और शिक्षक अवकाश आवेदन। स्वीकृति मिलने पर विद्यार्थी उपस्थिति में स्वतः "अवकाश" दर्ज हो जाता है।'
            : 'Student & teacher leave requests. Approved student leaves auto-sync to attendance as "Leave".'
        }
        actions={
          canApply ? (
            <Button onClick={() => setModalOpen(true)}>
              <Plus className="w-4 h-4" /> {lang === 'hi' ? 'अवकाश आवेदन करें' : 'Apply for Leave'}
            </Button>
          ) : undefined
        }
      />

      {items.length === 0 ? (
        <Card className="p-10 text-center text-slate-500 space-y-2">
          <CalendarOff className="w-10 h-10 text-orange-300 mx-auto" />
          <p className="text-sm">{lang === 'hi' ? 'अभी कोई अवकाश आवेदन नहीं है।' : 'No leave applications yet.'}</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((lv) => {
            const name = lv.applicantType === 'teacher' ? lv.teacherUserId?.name : lv.studentId?.fullName;
            const phone = lv.applicantType === 'teacher' ? '' : lv.studentId?.guardianPhone || '';
            const allowDecide =
              lv.status === 'Pending' &&
              canApprove &&
              (user?.role === 'super_admin' || lv.applicantType === 'student');
            return (
              <Card key={lv._id} className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-navy-900">{name || (lang === 'hi' ? 'आवेदक' : 'Applicant')}</span>
                    <StatusBadge status={lv.status} />
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-orange-50 text-orange-700">
                      {lv.applicantType === 'teacher' ? (lang === 'hi' ? 'शिक्षक' : 'Teacher') : (lang === 'hi' ? 'विद्यार्थी' : 'Student')} • {lv.leaveType}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">
                    {formatDate(lv.startDate)} → {formatDate(lv.endDate)} • {lv.reason}
                  </p>
                  {lv.attendanceSyncedDates?.length > 0 && (
                    <p className="text-[11px] font-semibold text-emerald-700">
                      {lang === 'hi'
                        ? `उपस्थिति में ${lv.attendanceSyncedDates.length} दिन "अवकाश" दर्ज किया गया।`
                        : `Auto-synced ${lv.attendanceSyncedDates.length} day(s) as Leave in Attendance.`}
                    </p>
                  )}
                  {lv.decisionRemarks && <p className="text-xs text-slate-500">{lang === 'hi' ? 'निर्णय टिप्पणी:' : 'Remarks:'} {lv.decisionRemarks}</p>}
                </div>

                <div className="flex flex-wrap gap-2">
                  {allowDecide && (
                    <>
                      <Button size="sm" variant="success" onClick={() => decide(lv._id, 'Approved')}>
                        <CheckCircle2 className="w-3.5 h-3.5" /> {lang === 'hi' ? 'स्वीकृत करें' : 'Approve'}
                      </Button>
                      <Button size="sm" variant="danger" onClick={() => decide(lv._id, 'Rejected')}>
                        <XCircle className="w-3.5 h-3.5" /> {lang === 'hi' ? 'अस्वीकृत' : 'Reject'}
                      </Button>
                    </>
                  )}
                  {phone && lv.status !== 'Pending' && (
                    <WhatsAppButton
                      eventKey="leave_decision"
                      recipientPhone={phone}
                      recipientName={name}
                      entityType="LeaveApplication"
                      entityId={lv._id}
                      variables={{
                        name: name || '',
                        date: `${formatDate(lv.startDate)} - ${formatDate(lv.endDate)}`,
                        status: lv.status,
                        remarks: lv.decisionRemarks || '-',
                      }}
                    />
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={lang === 'hi' ? 'नया अवकाश आवेदन' : 'Apply for Leave'} maxWidthClass="max-w-md">
        <form onSubmit={handleApply} className="space-y-4">
          <Field label={lang === 'hi' ? 'अवकाश का प्रकार' : 'Leave Type'}>
            <select className={inputCls} value={form.leaveType} onChange={(e) => setForm({ ...form, leaveType: e.target.value })}>
              {['Medical', 'Personal', 'Family', 'Emergency', 'Casual', 'Official', 'Other'].map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={lang === 'hi' ? 'प्रारंभ तिथि' : 'Start Date'} required>
              <input type="date" className={inputCls} required value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
            </Field>
            <Field label={lang === 'hi' ? 'अंतिम तिथि' : 'End Date'} required>
              <input type="date" className={inputCls} required value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
            </Field>
          </div>
          <Field label={lang === 'hi' ? 'कारण' : 'Reason'} required>
            <textarea rows={3} className={inputCls} required value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>{lang === 'hi' ? 'रद्द करें' : 'Cancel'}</Button>
            <Button type="submit" disabled={saving}>{saving ? (lang === 'hi' ? 'भेज रहा है...' : 'Submitting...') : (lang === 'hi' ? 'आवेदन भेजें' : 'Submit Leave')}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
