import React, { useEffect, useState, useCallback } from 'react';
import { MessageCircle, Save, History } from 'lucide-react';
import { api, getApiError } from '../../services/api';
import { useLanguage } from '../../i18n/LanguageContext';
import { useToast } from '../../components/ui/Toast';
import { Button, Card, Field, PageHeader, inputCls } from '../../components/ui';
import { formatDateTime } from '../../utils/format';

export const WhatsAppSettingsPage: React.FC = () => {
  const { lang } = useLanguage();
  const toast = useToast();
  const [templates, setTemplates] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [tRes, lRes] = await Promise.all([api.get('/whatsapp/templates'), api.get('/whatsapp/logs')]);
      setTemplates(tRes.data.data || []);
      setLogs(lRes.data.data || []);
    } catch (err) {
      toast.error(getApiError(err));
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const updateLocal = (eventKey: string, patch: any) => {
    setTemplates((prev) => prev.map((t) => (t.eventKey === eventKey ? { ...t, ...patch } : t)));
  };

  const saveTemplate = async (tpl: any) => {
    setSavingKey(tpl.eventKey);
    try {
      await api.put(`/whatsapp/templates/${tpl.eventKey}`, {
        bodyEn: tpl.bodyEn,
        bodyHi: tpl.bodyHi,
        isActive: tpl.isActive,
      });
      toast.success(lang === 'hi' ? 'टेम्प्लेट सहेजा गया।' : 'Template saved.');
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={lang === 'hi' ? 'WhatsApp संदेश टेम्प्लेट' : 'WhatsApp Click-to-Send Templates'}
        subtitle={
          lang === 'hi'
            ? 'निःशुल्क wa.me लिंक आधारित हिन्दी व अंग्रेज़ी संदेश टेम्प्लेट। संदेश WhatsApp में खोलकर स्वयं Send दबाना होता है।'
            : 'Free wa.me click-to-send templates in Hindi & English. Staff always confirm sending manually inside WhatsApp.'
        }
      />

      <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900">
        {lang === 'hi'
          ? 'उपयोगी शब्द (Placeholders): {{parentName}}, {{studentName}}, {{className}}, {{sectionName}}, {{applicationId}}, {{studentId}}, {{admissionNumber}}, {{schoolName}}, {{date}}, {{status}}, {{remarks}}, {{link}}'
          : 'Available placeholders: {{parentName}}, {{studentName}}, {{className}}, {{sectionName}}, {{applicationId}}, {{studentId}}, {{admissionNumber}}, {{schoolName}}, {{date}}, {{status}}, {{remarks}}, {{link}}'}
      </div>

      <div className="grid gap-4">
        {templates.map((tpl) => (
          <Card key={tpl.eventKey} className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MessageCircle className="w-5 h-5 text-emerald-600" />
                <div>
                  <h3 className="font-extrabold text-navy-900 text-sm">
                    {lang === 'hi' ? tpl.labelHi || tpl.label : tpl.label}
                  </h3>
                  <p className="text-[11px] font-mono text-slate-500">{tpl.eventKey}</p>
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={tpl.isActive !== false}
                  onChange={(e) => updateLocal(tpl.eventKey, { isActive: e.target.checked })}
                  className="accent-emerald-600"
                />
                {lang === 'hi' ? 'सक्रिय' : 'Active'}
              </label>
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              <Field label="English Message">
                <textarea
                  rows={3}
                  className={inputCls}
                  value={tpl.bodyEn}
                  onChange={(e) => updateLocal(tpl.eventKey, { bodyEn: e.target.value })}
                />
              </Field>
              <Field label="हिन्दी संदेश">
                <textarea
                  rows={3}
                  className={inputCls}
                  value={tpl.bodyHi}
                  onChange={(e) => updateLocal(tpl.eventKey, { bodyHi: e.target.value })}
                />
              </Field>
            </div>
            <div className="flex justify-end">
              <Button size="sm" disabled={savingKey === tpl.eventKey} onClick={() => saveTemplate(tpl)}>
                <Save className="w-3.5 h-3.5" />
                {savingKey === tpl.eventKey ? (lang === 'hi' ? 'सहेज रहा है...' : 'Saving...') : (lang === 'hi' ? 'सहेजें' : 'Save Template')}
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <Card className="p-5 space-y-3">
        <h3 className="font-extrabold text-navy-900 text-sm flex items-center gap-2">
          <History className="w-4 h-4 text-orange-600" />
          {lang === 'hi' ? 'हाल में बनाए गए WhatsApp लिंक (केवल लिंक ट्रैकिंग)' : 'Recent WhatsApp Link Log (Link Opens Only — Not Delivery)'}
        </h3>
        {logs.length === 0 ? (
          <p className="text-xs text-slate-500">{lang === 'hi' ? 'अभी कोई रिकॉर्ड नहीं है।' : 'No links generated yet.'}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 uppercase">
                <tr>
                  <th className="px-3 py-2">{lang === 'hi' ? 'घटना' : 'Event'}</th>
                  <th className="px-3 py-2">{lang === 'hi' ? 'फ़ोन' : 'Phone'}</th>
                  <th className="px-3 py-2">{lang === 'hi' ? 'स्थिति' : 'Action'}</th>
                  <th className="px-3 py-2">{lang === 'hi' ? 'द्वारा' : 'By'}</th>
                  <th className="px-3 py-2">{lang === 'hi' ? 'समय' : 'Time'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.slice(0, 30).map((lg) => (
                  <tr key={lg._id}>
                    <td className="px-3 py-2 font-mono">{lg.eventKey}</td>
                    <td className="px-3 py-2">{lg.recipientPhone}</td>
                    <td className="px-3 py-2">{lg.actionStatus === 'link_opened' ? (lang === 'hi' ? 'लिंक खोला गया' : 'Link Opened') : (lang === 'hi' ? 'लिंक बनाया गया' : 'Link Generated')}</td>
                    <td className="px-3 py-2">{lg.openedByName}</td>
                    <td className="px-3 py-2 text-slate-500">{formatDateTime(lg.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
};
