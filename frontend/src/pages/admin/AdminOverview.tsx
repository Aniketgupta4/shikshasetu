import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  GraduationCap,
  Building2,
  ClipboardList,
  Clock,
  CalendarCheck,
  TrendingUp,
  BookOpenCheck,
  ArrowRight,
  Plus,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  AreaChart,
  Area,
} from 'recharts';
import { api } from '../../services/api';
import { useLanguage } from '../../i18n/LanguageContext';
import { StatCard, Card, StatusBadge, SkeletonCards, PageHeader, Button } from '../../components/ui';
import { formatDate, formatDateTime } from '../../utils/format';

export const AdminOverview: React.FC = () => {
  const { tr, lang } = useLanguage();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/dashboard/admin')
      .then((r) => setData(r.data.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title={lang === 'hi' ? 'प्रधानाचार्य डैशबोर्ड' : 'Headmaster Overview'} subtitle={tr('loading')} />
        <SkeletonCards count={8} />
      </div>
    );
  }

  const c = data?.cards || {};

  return (
    <div className="space-y-6">
      <PageHeader
        title={lang === 'hi' ? 'प्रधानाचार्य डैशबोर्ड' : 'Headmaster Overview'}
        subtitle={lang === 'hi' ? 'प्रवेश, उपस्थिति, परीक्षा और विद्यालय प्रशासन की ताज़ा जानकारी' : 'Real-time school administration metrics, admissions, attendance & exams'}
        actions={
          <>
            <Link to="/admin/admissions">
              <Button variant="outline" size="sm">{lang === 'hi' ? 'प्रवेश आवेदन देखें' : 'Review Admissions'}</Button>
            </Link>
            <Link to="/admin/students">
              <Button size="sm"><Plus className="w-4 h-4" /> {tr('nav.Student Management')}</Button>
            </Link>
          </>
        }
      />

      {/* 8 Dashboard Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label={tr('dashboardLabels.totalStudents')} value={c.totalStudents ?? 0} sub={lang === 'hi' ? 'सक्रिय नामांकन' : 'Active enrollments'} icon={<Users className="w-5 h-5" />} accent="navy" />
        <StatCard label={tr('dashboardLabels.totalTeachers')} value={c.totalTeachers ?? 0} sub={lang === 'hi' ? 'सक्रिय शिक्षक' : 'Active faculty members'} icon={<GraduationCap className="w-5 h-5" />} accent="blue" />
        <StatCard label={tr('dashboardLabels.totalClasses')} value={c.totalClasses ?? 0} sub={tr('classesRange')} icon={<Building2 className="w-5 h-5" />} accent="navy" />
        <StatCard label={tr('dashboardLabels.newAdmissions')} value={c.newAdmissions ?? 0} sub={lang === 'hi' ? 'नए प्राप्त आवेदन' : 'Fresh submitted forms'} icon={<ClipboardList className="w-5 h-5" />} accent="amber" />
        <StatCard label={tr('dashboardLabels.pendingApplications')} value={c.pendingApplications ?? 0} sub={lang === 'hi' ? 'जाँच हेतु लंबित' : 'Verification required'} icon={<Clock className="w-5 h-5" />} accent="red" />
        <StatCard
          label={tr('dashboardLabels.todayAttendance')}
          value={c.todayAttendanceTotal ? `${c.todayAttendancePresent}/${c.todayAttendanceTotal}` : (lang === 'hi' ? 'दर्ज नहीं' : 'Not Marked')}
          sub={c.todayAttendanceTotal ? (lang === 'hi' ? 'आज उपस्थित विद्यार्थी' : 'Students present today') : (lang === 'hi' ? 'दैनिक उपस्थिति बाकी' : 'Awaiting daily submission')}
          icon={<CalendarCheck className="w-5 h-5" />}
          accent="emerald"
        />
        <StatCard label={tr('dashboardLabels.attendanceRate')} value={`${c.attendancePercentage ?? 0}%`} sub={lang === 'hi' ? 'सत्र औसत (अवकाश छोड़कर)' : 'Session average (excl. holidays)'} icon={<TrendingUp className="w-5 h-5" />} accent="emerald" />
        <StatCard label={tr('dashboardLabels.upcomingExamsCount')} value={c.upcomingExamsCount ?? 0} sub={lang === 'hi' ? 'सक्रिय / निर्धारित' : 'Active / Scheduled'} icon={<BookOpenCheck className="w-5 h-5" />} accent="blue" />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-navy-900">{lang === 'hi' ? 'पिछले 14 दिनों की उपस्थिति (%)' : 'Attendance Percentage Trend (Last 14 Days)'}</h2>
            <Link to="/admin/attendance-analytics" className="text-xs font-semibold text-portal-blue hover:underline">
              {tr('nav.Attendance Analytics')} →
            </Link>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data?.attendanceTrend || []}>
                <defs>
                  <linearGradient id="attGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#EA580C" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#EA580C" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#475569' }} unit="%" />
                <Tooltip
                  contentStyle={{ borderRadius: 12, border: '1px solid #FED7AA', fontSize: 12 }}
                  formatter={(v: any) => [`${v}%`, tr('attendance')]}
                />
                <Area type="monotone" dataKey="percentage" stroke="#EA580C" strokeWidth={2.5} fill="url(#attGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-5 p-5">
          <h2 className="text-sm font-bold text-navy-900 mb-4">{lang === 'hi' ? 'कक्षा अनुसार विद्यार्थी संख्या' : 'Class-wise Student Distribution'}</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.classDistribution || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #FED7AA', fontSize: 12 }} />
                <Bar dataKey="students" fill="#F97316" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Bottom Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-bold text-navy-900">{lang === 'hi' ? 'हाल के प्रवेश आवेदन' : 'Recent Admission Applications'}</h2>
            <Link to="/admin/admissions" className="text-xs font-semibold text-portal-blue flex items-center gap-1 hover:underline">
              {tr('viewAll')} <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="ss-table-wrap">
            <table className="ss-table">
              <thead>
                <tr>
                  <th>{lang === 'hi' ? 'आवेदन संख्या' : 'Application ID'}</th>
                  <th>{tr('student')}</th>
                  <th>{tr('classLabel')}</th>
                  <th>{tr('status')}</th>
                </tr>
              </thead>
              <tbody>
                {(data?.recentAdmissions || []).map((a: any) => (
                  <tr key={a._id}>
                    <td className="font-mono text-xs font-semibold text-navy-900">{a.applicationId}</td>
                    <td>{a.studentName}</td>
                    <td>{a.requestedClassId?.name} {a.stream !== 'General' ? `(${a.stream})` : ''}</td>
                    <td><StatusBadge status={a.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="lg:col-span-5 space-y-5">
          <Card className="p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-navy-900">{lang === 'hi' ? 'आगामी कार्यक्रम' : 'Upcoming Events'}</h2>
              <Link to="/admin/calendar" className="text-xs text-portal-blue font-semibold hover:underline">{tr('nav.Calendar')} →</Link>
            </div>
            <div className="space-y-2.5">
              {(data?.upcomingEvents || []).slice(0, 4).map((ev: any) => (
                <div key={ev._id} className="flex items-center justify-between gap-3 text-xs border-b border-slate-100 pb-2 last:border-0">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">{ev.title}</p>
                    <p className="text-slate-500">{formatDate(ev.startDate)}</p>
                  </div>
                  <StatusBadge status={ev.eventType} />
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-navy-900">{tr('dashboardLabels.recentActivity')}</h2>
              <Link to="/admin/audit-logs" className="text-xs text-portal-blue font-semibold hover:underline">{tr('nav.Audit Logs')} →</Link>
            </div>
            <div className="space-y-2.5">
              {(data?.recentActivities || []).slice(0, 4).map((log: any) => (
                <div key={log._id} className="text-xs border-b border-slate-100 pb-2 last:border-0">
                  <p className="font-semibold text-navy-900">{log.action.replace(/_/g, ' ')}</p>
                  <p className="text-slate-500">{log.actorName} • {formatDateTime(log.createdAt)}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
