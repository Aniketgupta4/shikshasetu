import React, { useState } from 'react';
import { MessageCircle, ExternalLink } from 'lucide-react';
import { api, getApiError } from '../../services/api';
import { useLanguage } from '../../i18n/LanguageContext';
import { useToast } from './Toast';
import { Button, Modal } from './index';

interface WhatsAppButtonProps {
  eventKey:
    | 'admission_submitted'
    | 'admission_correction'
    | 'admission_approved'
    | 'student_enrolled'
    | 'faculty_created'
    | 'exam_scheduled'
    | 'result_declared'
    | 'leave_decision';
  recipientPhone: string;
  recipientName?: string;
  variables?: Record<string, string | number>;
  entityType?: string;
  entityId?: string;
  label?: string;
  size?: 'sm' | 'md';
}

export const WhatsAppButton: React.FC<WhatsAppButtonProps> = ({
  eventKey,
  recipientPhone,
  recipientName = '',
  variables = {},
  entityType = '',
  entityId,
  label,
  size = 'sm',
}) => {
  const { lang } = useLanguage();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [msgLang, setMsgLang] = useState<'hi' | 'en'>(lang);
  const [consent, setConsent] = useState(true);
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<{ waUrl: string; message: string; logId: string; phone: string } | null>(null);

  const generate = async (selectedLang: 'hi' | 'en') => {
    if (!recipientPhone) {
      toast.error(lang === 'hi' ? 'मोबाइल नंबर उपलब्ध नहीं है।' : 'Mobile number is missing.');
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.post('/whatsapp/build-link', {
        eventKey,
        recipientPhone,
        recipientName,
        language: selectedLang,
        variables,
        entityType,
        entityId,
        consentConfirmed: consent,
      });
      setPreview(data.data);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleOpenModal = () => {
    setMsgLang(lang);
    setOpen(true);
    generate(lang);
  };

  const openWhatsApp = async () => {
    if (!preview) return;
    window.open(preview.waUrl, '_blank', 'noopener,noreferrer');
    try {
      await api.patch(`/whatsapp/logs/${preview.logId}/opened`);
    } catch {
      // non-blocking
    }
    toast.info(
      lang === 'hi'
        ? 'WhatsApp खुल रहा है — कृपया संदेश जाँचकर स्वयं Send दबाएँ।'
        : 'Opening WhatsApp — review the prefilled message and press Send manually.'
    );
    setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpenModal}
        title={lang === 'hi' ? 'WhatsApp संदेश बनाएँ' : 'Generate WhatsApp message'}
        className={`inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition cursor-pointer ${
          size === 'sm' ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-sm'
        }`}
      >
        <MessageCircle className="w-3.5 h-3.5" />
        {label || (lang === 'hi' ? 'WhatsApp' : 'WhatsApp')}
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={lang === 'hi' ? 'WhatsApp संदेश पूर्ववलोकन' : 'WhatsApp Click-to-Send Preview'}
        maxWidthClass="max-w-lg"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-600">
              {lang === 'hi' ? 'प्राप्तकर्ता:' : 'Recipient:'} <strong>{recipientName || recipientPhone}</strong> ({recipientPhone})
            </span>
            <div className="inline-flex rounded-lg border border-slate-200 overflow-hidden">
              {(['hi', 'en'] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => {
                    setMsgLang(l);
                    generate(l);
                  }}
                  className={`px-2.5 py-1 text-xs font-bold cursor-pointer ${
                    msgLang === l ? 'bg-orange-600 text-white' : 'bg-white text-slate-600'
                  }`}
                >
                  {l === 'hi' ? 'हिन्दी' : 'English'}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-slate-800 whitespace-pre-line leading-relaxed min-h-[96px]">
            {loading ? (lang === 'hi' ? 'संदेश तैयार हो रहा है...' : 'Generating message...') : preview?.message || '—'}
          </div>

          <label className="flex items-start gap-2 text-xs text-slate-600 cursor-pointer">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 accent-emerald-600" />
            <span>
              {lang === 'hi'
                ? 'मैं पुष्टि करता/करती हूँ कि यह संदेश अभिभावक/शिक्षक की सहमति से भेजा जा रहा है।'
                : 'I confirm consent for sending this official update. (WhatsApp opens with a draft; you must press Send manually.)'}
            </span>
          </label>

          <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            {lang === 'hi'
              ? 'नोट: यह क्लिक-टू-सेंड लिंक है। संदेश अपने आप नहीं जाता — WhatsApp में जाँचकर खुद Send दबाएँ।'
              : 'Note: This is click-to-send via wa.me. Messages are never auto-delivered in the background.'}
          </p>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="outline" size="sm" onClick={() => setOpen(false)}>
              {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
            </Button>
            <Button variant="success" size="sm" disabled={loading || !preview || !consent} onClick={openWhatsApp}>
              <ExternalLink className="w-3.5 h-3.5" /> {lang === 'hi' ? 'WhatsApp खोलें' : 'Open in WhatsApp'}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
};
