import React, { useEffect, useState } from 'react';
import { Database, Download, FileSpreadsheet, FileJson, History, ShieldCheck } from 'lucide-react';
import { api, getApiError } from '../../services/api';
import { useLanguage } from '../../i18n/LanguageContext';
import { useToast } from '../../components/ui/Toast';
import { Button, Card, PageHeader } from '../../components/ui';
import { HistoryModal } from '../../components/ui/DataExtras';
import { downloadProtectedFile } from '../../utils/format';

export const BackupCenterPage: React.FC = () => {
  const { lang } = useLanguage();
  const hi = lang === 'hi';
  const toast = useToast();
  const [summary, setSummary] = useState<Record<string, number> | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);

  useEffect(() => {
    api.get('/backup/summary').then((r) => setSummary(r.data.data || {})).catch(() => {});
  }, []);

  const triggerDownload = async (format: 'excel' | 'json') => {
    setDownloading(format);
    try {
      const stamp = new Date().toISOString().slice(0, 10);
      await downloadProtectedFile(
        `/backup/download?format=${format}`,
        `ShikshaSetu_Full_Backup_${stamp}.${format === 'json' ? 'json' : 'xlsx'}`
      );
      toast.success(
        hi
          ? `पूरा स्कूल बैकअप (${format.toUpperCase()}) डाउनलोड हो गया!`
          : `Full school backup (${format.toUpperCase()}) downloaded!`
      );
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setDownloading(null);
    }
  };

  const rows: Array<[string, string, string]> = [
    ['students', 'Students', 'विद्यार्थी'],
    ['teachers', 'Teachers', 'शिक्षक'],
    ['admissions', 'Admissions', 'प्रवेश आवेदन'],
    ['attendance', 'Attendance Marks', 'उपस्थिति रिकॉर्ड'],
    ['exams', 'Examinations', 'परीक्षाएँ'],
    ['results', 'Published Results', 'परिणाम'],
    ['notices', 'Notices', 'सूचनाएँ'],
    ['events', 'Events & Holidays', 'कार्यक्रम व अवकाश'],
    ['papers', 'PYQ & Papers', 'प्रश्न-पत्र'],
    ['videos', 'Video Lectures', 'वीडियो लेक्चर्स'],
    ['questionBank', 'Question Bank', 'प्रश्न बैंक'],
    ['leaves', 'Leave Applications', 'अवकाश आवेदन'],
    ['timetables', 'Timetables', 'समय-सारणी'],
    ['tcs', 'Transfer Certificates', 'स्थानांतरण प्रमाणपत्र'],
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={hi ? 'वन-क्लिक पूर्ण विद्यालय बैकअप' : 'One-Click Full School Backup'}
        subtitle={
          hi
            ? 'पूरे विद्यालय का डेटा अपने कंप्यूटर पर Excel (.xlsx) या JSON फ़ाइल में सुरक्षित डाउनलोड करें'
            : 'Download a complete school snapshot to your computer in multi-sheet Excel (.xlsx) or raw JSON format'
        }
        actions={
          <Button size="sm" variant="outline" onClick={() => setHistoryOpen(true)}>
            <History className="w-4 h-4" /> {hi ? 'बैकअप इतिहास' : 'Backup History'}
          </Button>
        }
      />

      <div className="grid md:grid-cols-2 gap-5">
        <Card className="p-6 space-y-4 border-t-4 border-t-emerald-600">
          <div className="flex items-start gap-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-navy-900">
                {hi ? 'पूर्ण Excel बैकअप (.xlsx)' : 'Multi-Sheet Excel Backup (.xlsx)'}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {hi
                  ? 'प्रिंटिंग और कार्यालय रिकॉर्ड के लिए एक ही Excel फ़ाइल में सभी मॉड्यूल की अलग-अलग शीट्स।'
                  : 'Best for office records, audits, and spreadsheets — every module gets its own formatted worksheet.'}
              </p>
            </div>
          </div>
          <Button variant="success" disabled={downloading !== null} onClick={() => triggerDownload('excel')} className="w-full">
            <Download className="w-4 h-4" />
            {downloading === 'excel' ? (hi ? 'बैकअप बन रहा है...' : 'Preparing Excel...') : (hi ? 'Excel बैकअप डाउनलोड करें' : 'Download Full Excel (.xlsx)')}
          </Button>
        </Card>

        <Card className="p-6 space-y-4 border-t-4 border-t-navy-900">
          <div className="flex items-start gap-3">
            <div className="w-12 h-12 rounded-2xl bg-navy-900/10 text-navy-900 flex items-center justify-center shrink-0">
              <FileJson className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-navy-900">
                {hi ? 'संपूर्ण JSON डेटाबेस बैकअप (.json)' : 'Complete JSON Snapshot (.json)'}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {hi
                  ? 'तकनीकी आर्काइव और डेटा सुरक्षा के लिए पासवर्ड-रहित सुरक्षित संपूर्ण डेटाबेस स्नैपशॉट।'
                  : 'Complete raw database archive excluding password hashes & private tokens for safe archiving.'}
              </p>
            </div>
          </div>
          <Button disabled={downloading !== null} onClick={() => triggerDownload('json')} className="w-full">
            <Download className="w-4 h-4" />
            {downloading === 'json' ? (hi ? 'बैकअप बन रहा है...' : 'Preparing JSON...') : (hi ? 'JSON बैकअप डाउनलोड करें' : 'Download Full JSON (.json)')}
          </Button>
        </Card>
      </div>

      <Card className="p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-navy-900 flex items-center gap-2">
            <Database className="w-4 h-4 text-orange-600" />
            {hi ? 'बैकअप में शामिल रिकॉर्ड्स' : 'Records Included in Backup'}
          </h3>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
            <ShieldCheck className="w-3.5 h-3.5" /> {hi ? 'केवल प्रधानाध्यापक' : 'Super Admin Only'}
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
          {rows.map(([key, en, hiLabel]) => (
            <div key={key} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-center">
              <p className="text-xl font-extrabold text-navy-900 tabular-nums">{summary ? (summary[key] ?? 0) : '-'}</p>
              <p className="text-[11px] font-semibold text-slate-600 mt-0.5">{hi ? hiLabel : en}</p>
            </div>
          ))}
        </div>
      </Card>

      <HistoryModal open={historyOpen} onClose={() => setHistoryOpen(false)} entityType="SchoolBackup" title={hi ? 'बैकअप डाउनलोड इतिहास' : 'Backup Download History'} />
    </div>
  );
};
