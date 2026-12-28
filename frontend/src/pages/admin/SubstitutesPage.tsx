import React, { useEffect, useState, useCallback } from 'react';
import { Calendar, UserCheck, Trash2, RefreshCw, AlertCircle, History } from 'lucide-react';
import { api, getApiError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { useToast } from '../../components/ui/Toast';
import { Button, Card, PageHeader, EmptyState, Pagination, StatusBadge, inputCls } from '../../components/ui';
import { HistoryModal, useClientPagination } from '../../components/ui/DataExtras';

export const SubstitutesPage: React.FC = () => {
  const { user } = useAuth();
  const { lang } = useLanguage();
  const hi = lang === 'hi';
  const toast = useToast();
  const isAdmin = user?.role === 'super_admin';

  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(true);
  const [neededData, setNeededData] = useState<any>(null);
  const [mySubs, setMySubs] = useState<any[]>([]);
  const [selectedTeacher, setSelectedTeacher] = useState<Record<string, string>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const mySubPage = useClientPagination(mySubs, 10);
  const slotList = neededData?.slots || [];
  const slotPage = useClientPagination(slotList, 10);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (isAdmin) {
        const { data } = await api.get('/substitutes/needed', { params: { date } });
        setNeededData(data.data);
      } else {
        const { data } = await api.get('/substitutes', { params: { date: date || undefined } });
        setMySubs(data.data || []);
      }
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
  }, [isAdmin, date, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAssign = async (slot: any) => {
    const key = `${slot.periodNumber}:${slot.sectionId}`;
    const subId = selectedTeacher[key] || slot.freeTeachers?.[0]?._id;
    if (!subId) {
      toast.error(hi ? 'कृपया उपलब्ध शिक्षक चुनें।' : 'Please select an available teacher.');
      return;
    }
    setSavingKey(key);
    try {
      await api.post('/substitutes', {
        date: slot.date,
        periodNumber: slot.periodNumber,
        startTime: slot.startTime,
        endTime: slot.endTime,
        classId: slot.classId,
        sectionId: slot.sectionId,
        subjectId: slot.subjectId,
        subjectName: slot.subjectName,
        room: slot.room,
        absentTeacherId: slot.absentTeacherId,
        substituteTeacherId: subId,
        leaveApplicationId: slot.leaveApplicationId,
      });
      toast.success(hi ? 'प्रॉक्सी शिक्षक नियुक्त कर दिया गया।' : 'Substitute teacher assigned.');
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSavingKey(null);
    }
  };

  const handleRemove = async (id: string) => {
    try {
      await api.delete(`/substitutes/${id}`);
      toast.success(hi ? 'प्रॉक्सी ड्यूटी हटा दी गई।' : 'Substitute assignment removed.');
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  if (!isAdmin) {
    return (
      <div className="space-y-5">
        <PageHeader
          title={hi ? 'मेरी प्रॉक्सी / वैकल्पिक पीरियड ड्यूटी' : 'My Substitute / Proxy Duties'}
          subtitle={hi ? 'अन्य शिक्षक की छुट्टी पर आपको सौंपे गए पीरियड' : 'Periods assigned to you when another teacher is on approved leave'}
          actions={
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={`${inputCls} w-44`}
            />
          }
        />
        <Card className="overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">{hi ? 'लोड हो रहा है...' : 'Loading...'}</div>
          ) : mySubs.length === 0 ? (
            <EmptyState
              title={hi ? 'इस तारीख पर कोई प्रॉक्सी ड्यूटी नहीं है' : 'No substitute duties for this date'}
            />
          ) : (
            <div className="ss-table-wrap">
              <table className="ss-table">
                <thead>
                  <tr>
                    <th>{hi ? 'पीरियड / समय' : 'Period / Time'}</th>
                    <th>{hi ? 'कक्षा / सेक्शन' : 'Class / Section'}</th>
                    <th>{hi ? 'विषय' : 'Subject'}</th>
                    <th>{hi ? 'कक्ष' : 'Room'}</th>
                    <th>{hi ? 'अनुपस्थित शिक्षक' : 'Covering For'}</th>
                    <th>{hi ? 'प्रॉक्सी शिक्षक' : 'Assigned Teacher'}</th>
                  </tr>
                </thead>
                <tbody>
                  {mySubPage.pageItems.map((s) => (
                    <tr key={s._id}>
                      <td className="text-xs font-semibold">
                        P{s.periodNumber} ({s.startTime}–{s.endTime})
                      </td>
                      <td className="text-xs font-semibold text-navy-900">
                        {s.classId?.name} - {s.sectionId?.name}
                      </td>
                      <td className="text-xs">{s.subjectName || '-'}</td>
                      <td className="text-xs">{s.room || '-'}</td>
                      <td className="text-xs">{s.absentTeacherId?.name || '-'}</td>
                      <td className="text-xs font-semibold text-orange-700">{s.substituteTeacherId?.name || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pagination page={mySubPage.page} totalPages={mySubPage.totalPages} total={mySubPage.total} onPageChange={mySubPage.setPage} />
        </Card>
      </div>
    );
  }

  const absent = neededData?.absentTeachers || [];
  const slots = neededData?.slots || [];

  return (
    <div className="space-y-5">
      <PageHeader
        title={hi ? 'ऑटो प्रॉक्सी / वैकल्पिक शिक्षक व्यवस्था' : 'Auto Proxy / Substitute Teacher Assignment'}
        subtitle={
          hi
            ? 'स्वीकृत अवकाश और टाइमटेबल के आधार पर खाली पीरियड में 1-क्लिक में उपलब्ध शिक्षक नियुक्त करें'
            : 'Automatically detects affected Timetable periods for teachers on approved leave and lists only free teachers'
        }
        actions={
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 bg-white border border-slate-300 rounded-lg px-2.5 py-1">
              <Calendar className="w-4 h-4 text-orange-600" />
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="text-xs font-semibold outline-none bg-transparent"
              />
            </div>
            <Button size="sm" variant="outline" onClick={() => setHistoryOpen(true)}>
              <History className="w-3.5 h-3.5" /> {hi ? 'इतिहास' : 'History'}
            </Button>
            <Button size="sm" variant="outline" onClick={load}>
              <RefreshCw className="w-3.5 h-3.5" /> {hi ? 'रिफ्रेश' : 'Refresh'}
            </Button>
          </div>
        }
      />

      {/* Absent Teachers Strip */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <h2 className="text-xs font-bold uppercase tracking-wide text-slate-600">
            {hi
              ? `इस दिन (${date} • ${neededData?.day || ''}) अवकाश पर शिक्षक (${absent.length})`
              : `Teachers on Approved Leave (${date} • ${neededData?.day || ''}) — ${absent.length}`}
          </h2>
        </div>
        {absent.length === 0 ? (
          <p className="text-xs text-emerald-700 font-medium">
            {hi ? 'इस तारीख पर कोई भी शिक्षक स्वीकृत अवकाश पर नहीं है।' : 'No teachers are on approved leave for this date.'}
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {absent.map((t: any) => (
              <div key={t.leaveId} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-red-50 border border-red-200 text-xs">
                <AlertCircle className="w-3.5 h-3.5 text-red-600" />
                <span className="font-bold text-red-900">{t.name}</span>
                <span className="text-red-700">({t.leaveType})</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Affected Timetable Periods */}
      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">{hi ? 'लोड हो रहा है...' : 'Checking timetables & leaves...'}</div>
        ) : slots.length === 0 ? (
          <EmptyState
            title={hi ? 'कोई प्रॉक्सी पीरियड आवश्यक नहीं है' : 'No substitute periods required'}
            description={
              hi
                ? 'यदि कोई शिक्षक स्वीकृत अवकाश पर हो और उसका टाइमटेबल सेट हो, तो उसके पीरियड यहाँ स्वतः दिखेंगे।'
                : 'When a teacher has an approved leave matching scheduled Timetable periods, they appear automatically here.'
            }
          />
        ) : (
          <div className="ss-table-wrap">
            <table className="ss-table">
              <thead>
                <tr>
                  <th>{hi ? 'पीरियड' : 'Period'}</th>
                  <th>{hi ? 'कक्षा / विषय' : 'Class / Subject'}</th>
                  <th>{hi ? 'अनुपस्थित शिक्षक' : 'Absent Teacher'}</th>
                  <th>{hi ? 'स्थिति' : 'Status'}</th>
                  <th>{hi ? 'उपलब्ध (खाली) शिक्षक चुनें' : 'Assign Free Teacher'}</th>
                  <th>{hi ? 'कार्य' : 'Action'}</th>
                </tr>
              </thead>
              <tbody>
                {slotPage.pageItems.map((slot: any) => {
                  const key = `${slot.periodNumber}:${slot.sectionId}`;
                  const assigned = slot.assigned;
                  const freeList = slot.freeTeachers || [];
                  const pickVal = selectedTeacher[key] ?? assigned?.substituteTeacherId?._id ?? freeList[0]?._id ?? '';
                  return (
                    <tr key={key}>
                      <td className="text-xs">
                        <p className="font-bold text-navy-900">P{slot.periodNumber}</p>
                        <p className="text-[11px] text-slate-500">{slot.startTime}–{slot.endTime}</p>
                      </td>
                      <td className="text-xs">
                        <p className="font-semibold text-navy-900">{slot.className} - {slot.sectionName}</p>
                        <p className="text-[11px] text-slate-500">{slot.subjectName || '-'} {slot.room ? `• ${slot.room}` : ''}</p>
                      </td>
                      <td className="text-xs font-medium text-red-700">{slot.absentTeacherName}</td>
                      <td>
                        {assigned ? (
                          <div className="space-y-0.5">
                            <StatusBadge status="Approved" />
                            <p className="text-[11px] font-semibold text-emerald-800">{assigned.substituteTeacherId?.name}</p>
                          </div>
                        ) : (
                          <StatusBadge status="Pending" />
                        )}
                      </td>
                      <td>
                        {freeList.length === 0 ? (
                          <span className="text-[11px] text-red-600 font-semibold">
                            {hi ? 'कोई खाली शिक्षक उपलब्ध नहीं' : 'No free teachers available'}
                          </span>
                        ) : (
                          <select
                            className={`${inputCls} max-w-[230px]`}
                            value={pickVal}
                            onChange={(e) => setSelectedTeacher((p) => ({ ...p, [key]: e.target.value }))}
                          >
                            {freeList.map((t: any) => (
                              <option key={t._id} value={t._id}>
                                {t.name} ({t.department || 'Staff'})
                              </option>
                            ))}
                          </select>
                        )}
                      </td>
                      <td>
                        <div className="flex items-center gap-1.5">
                          <Button
                            size="sm"
                            disabled={freeList.length === 0 || savingKey === key}
                            onClick={() => handleAssign(slot)}
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            {assigned ? (hi ? 'बदलें' : 'Update') : (hi ? 'नियुक्त करें' : 'Assign')}
                          </Button>
                          {assigned && (
                            <Button size="sm" variant="danger" onClick={() => handleRemove(assigned._id)}>
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={slotPage.page} totalPages={slotPage.totalPages} total={slotPage.total} onPageChange={slotPage.setPage} />
      </Card>
      <HistoryModal open={historyOpen} onClose={() => setHistoryOpen(false)} entityType="SubstituteAssignment" title={hi ? 'प्रॉक्सी शिक्षक इतिहास' : 'Substitute Assignment History'} />
    </div>
  );
};
