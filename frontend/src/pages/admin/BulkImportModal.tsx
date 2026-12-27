import React, { useState } from 'react';
import { Upload, Download, Copy } from 'lucide-react';
import { api, getApiError } from '../../services/api';
import { useLanguage } from '../../i18n/LanguageContext';
import { useToast } from '../../components/ui/Toast';
import { Button, Modal, Field, inputCls } from '../../components/ui';
import { downloadProtectedFile } from '../../utils/format';

interface BulkImportModalProps {
  open: boolean;
  onClose: () => void;
  type: 'students' | 'teachers';
  onSuccess: () => void;
}

export const BulkImportModal: React.FC<BulkImportModalProps> = ({ open, onClose, type, onSuccess }) => {
  const { lang } = useLanguage();
  const hi = lang === 'hi';
  const toast = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const { data } = await api.post(`/bulk/import/${type}`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setResult(data.data);
      toast.success(data.message || 'Bulk import completed.');
      onSuccess();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const copyCredentials = () => {
    if (!result?.credentials?.length) return;
    const text = result.credentials
      .map((c: any) => `${c.name} | ${c.email} | Temp Password: ${c.temporaryPassword}`)
      .join('\n');
    navigator.clipboard?.writeText(text);
    toast.success(hi ? 'सभी शिक्षक क्रेडेंशियल कॉपी हुए।' : 'All teacher credentials copied.');
  };

  const close = () => {
    setFile(null);
    setResult(null);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title={
        type === 'students'
          ? hi ? 'Excel / CSV से बल्क विद्यार्थी अपलोड' : 'Bulk Import Students (Excel / CSV)'
          : hi ? 'Excel / CSV से बल्क शिक्षक अपलोड' : 'Bulk Import Teachers (Excel / CSV)'
      }
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-xs text-slate-600">
          {type === 'students'
            ? hi
              ? 'टेम्पलेट डाउनलोड करें, कक्षा/सेक्शन (जैसे "Class 9", "A") सही भरें और .xlsx या .csv फ़ाइल अपलोड करें।'
              : 'Download the Excel template, fill exact class/section names (e.g. "Class 9", "A"), and upload .xlsx or .csv.'
            : hi
              ? 'टेम्पलेट डाउनलोड करें, शिक्षकों की जानकारी भरें। अपलोड के बाद हर शिक्षक का अस्थायी पासवर्ड तुरंत दिखेगा।'
              : 'Download the Excel template and upload teacher rows. Temporary first-login passwords are generated automatically.'}
        </p>

        <Field label={hi ? 'Excel (.xlsx) या CSV (.csv) फ़ाइल चुनें' : 'Select .xlsx or .csv File'} required>
          <input type="file" accept=".xlsx,.csv" className={inputCls} onChange={(e) => setFile(e.target.files?.[0] || null)} required />
        </Field>

        {result && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-2">
            <div className="flex items-center justify-between">
              <p className="font-bold text-navy-900">
                {hi ? 'सफल:' : 'Created:'} <span className="text-emerald-700">{result.createdCount}</span> •{' '}
                {hi ? 'छोड़े गए:' : 'Skipped:'} <span className="text-amber-700">{result.skippedCount}</span>
              </p>
              {result.credentials?.length > 0 && (
                <Button type="button" size="sm" variant="outline" onClick={copyCredentials}>
                  <Copy className="w-3.5 h-3.5" /> {hi ? 'कॉपी करें' : 'Copy Logins'}
                </Button>
              )}
            </div>

            {result.credentials?.length > 0 && (
              <div className="bg-white border border-orange-200 rounded p-2 max-h-36 overflow-auto font-mono text-[11px] space-y-1">
                {result.credentials.map((c: any) => (
                  <div key={c.email}>
                    <strong>{c.name}</strong> — {c.email} — <span className="text-orange-700 font-bold">{c.temporaryPassword}</span>
                  </div>
                ))}
              </div>
            )}

            {result.errors?.length > 0 && (
              <ul className="list-disc pl-4 text-red-700 max-h-28 overflow-auto">
                {result.errors.map((er: any, idx: number) => (
                  <li key={idx}>Row {er.row}: {er.reason}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => downloadProtectedFile(`/bulk/templates/${type}`, `ShikshaSetu_${type}_template.xlsx`)}
          >
            <Download className="w-3.5 h-3.5" /> {hi ? 'Excel टेम्पलेट' : 'Download Template'}
          </Button>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={close}>{hi ? 'बंद करें' : 'Close'}</Button>
            <Button type="submit" size="sm" disabled={loading || !file}>
              <Upload className="w-3.5 h-3.5" /> {loading ? (hi ? 'अपलोड हो रहा है...' : 'Importing...') : (hi ? 'अपलोड करें' : 'Import Now')}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
};
