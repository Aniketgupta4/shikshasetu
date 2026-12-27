import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  LineChart,
  Line,
} from 'recharts';
import { Users, CheckCircle2, XCircle, AlertTriangle, Download, FileDown } from 'lucide-react';
import { api } from '../../services/api';
import { Card, PageHeader, StatCard, Button, SkeletonCards } from '../../components/ui';
import { downloadProtectedFile } from '../../utils/format';

export const AttendanceAnalyticsPage: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [month, setMonth] = useState('');

  useEffect(() => {
    setLoading(true);
    api
      .get('/attendance/analytics', { params: { month: month || undefined } })
      .then((r) => setData(r.data.data))
      .finally(() => setLoading(false));
  }, [month]);

  if (loading && !data) {
    return (
      <div className="space-y-5">
        <PageHeader title="Attendance Analytics" />
        <SkeletonCards count={4} />
      </div>
    );
  }

  const ov = data?.overall || {};

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance Analytics & Alerts"
        subtitle={`Excludes ${data?.holidaysExcludedCount || 0} configured holiday date(s) • Low-attendance alert threshold: ${ov.threshold || 75}%`}
        actions={
          <>
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              aria-label="Filter by month"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
            />
            <Button size="sm" variant="outline" onClick={() => downloadProtectedFile(`/reports/attendance/export?format=excel${month ? `&month=${month}` : ''}`, 'attendance-report.xlsx')}>
              <Download className="w-4 h-4" /> Excel
            </Button>
            <Button size="sm" variant="outline" onClick={() => downloadProtectedFile(`/reports/attendance/export?format=pdf${month ? `&month=${month}` : ''}`, 'attendance-report.pdf')}>
              <FileDown className="w-4 h-4" /> PDF
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Enrolled Students" value={ov.enrolledStudents ?? 0} icon={<Users className="w-5 h-5" />} accent="navy" />
        <StatCard label="Overall Attendance" value={`${ov.percentage ?? 0}%`} sub={`${ov.present ?? 0} / ${ov.totalRecords ?? 0} marks`} icon={<CheckCircle2 className="w-5 h-5" />} accent="emerald" />
        <StatCard label="Total Absences" value={ov.absent ?? 0} sub={`Approved Leave: ${ov.leave ?? 0}`} icon={<XCircle className="w-5 h-5" />} accent="red" />
        <StatCard label="Low-Attendance Alerts" value={(data?.lowAttendanceAlerts || []).length} sub={`Below ${ov.threshold || 75}% threshold`} icon={<AlertTriangle className="w-5 h-5" />} accent="amber" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7 p-5">
          <h2 className="text-sm font-bold text-navy-900 mb-4">Date-wise Attendance Percentage</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data?.dateTrend || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E9F0" />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#475569' }} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #D5DCE6', fontSize: 12 }} formatter={(v: any) => [`${v}%`, 'Attendance']} />
                <Line type="monotone" dataKey="percentage" stroke="#EA580C" strokeWidth={2.5} dot={{ r: 3, fill: '#0B1F3A' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-5 p-5">
          <h2 className="text-sm font-bold text-navy-900 mb-4">Class-wise Comparison (%)</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.classComparison || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E9F0" />
                <XAxis dataKey="className" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #D5DCE6', fontSize: 12 }} formatter={(v: any) => [`${v}%`, 'Attendance']} />
                <Bar dataKey="percentage" fill="#F97316" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="overflow-hidden">
          <div className="px-5 py-3.5 bg-red-50 border-b border-red-200">
            <h2 className="text-sm font-bold text-red-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" /> Low Attendance Alerts (&lt; {ov.threshold || 75}%)
            </h2>
          </div>
          <div className="ss-table-wrap">
            <table className="ss-table">
              <thead><tr><th>Student</th><th>Class</th><th>Present/Total</th><th>%</th></tr></thead>
              <tbody>
                {(data?.lowAttendanceAlerts || []).length === 0 ? (
                  <tr><td colSpan={4} className="text-center text-slate-500 text-xs py-6">No students below threshold!</td></tr>
                ) : (
                  (data?.lowAttendanceAlerts || []).map((s: any) => (
                    <tr key={s.studentId}>
                      <td><p className="font-semibold">{s.fullName}</p><p className="text-[11px] text-slate-500">{s.studentCode}</p></td>
                      <td>{s.className} - {s.sectionName}</td>
                      <td>{s.present}/{s.total}</td>
                      <td className="font-bold text-red-700">{s.percentage}%</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200">
            <h2 className="text-sm font-bold text-navy-900">Frequently Absent Students</h2>
          </div>
          <div className="ss-table-wrap">
            <table className="ss-table">
              <thead><tr><th>Student</th><th>Class</th><th>Absent Days</th><th>Rate</th></tr></thead>
              <tbody>
                {(data?.frequentlyAbsent || []).slice(0, 8).map((s: any) => (
                  <tr key={s.studentId}>
                    <td><p className="font-semibold">{s.fullName}</p><p className="text-[11px] text-slate-500">{s.studentCode}</p></td>
                    <td>{s.className} - {s.sectionName}</td>
                    <td className="font-bold text-amber-700">{s.absent}</td>
                    <td>{s.percentage}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
};
