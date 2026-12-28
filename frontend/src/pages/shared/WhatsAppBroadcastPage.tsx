import React, { useEffect, useState } from 'react';
import { MessageCircle, Send, Copy, CheckCircle2, RotateCcw, Users } from 'lucide-react';
import { api, getApiError } from '../../services/api';
import { useLanguage } from '../../i18n/LanguageContext';
import { useToast } from '../../components/ui/Toast';
import { Button, Card, PageHeader, Field, Pagination, inputCls, EmptyState } from '../../components/ui';
import { useClientPagination } from '../../components/ui/DataExtras';

const PRESETS = [
  {
    key: 'holiday',
    labelEn: 'Holiday Notice',
    labelHi: 'अवकाश सूचना',
    en: 'Dear {parentName},\nPlease note that {schoolName} will remain closed on [DATE] due to [REASON]. Regular classes resume on [NEXT DATE].\n— {schoolName}',
    hi: 'नमस्ते {parentName},\nसूचित किया जाता है कि {schoolName} दिनांक [DATE] को [REASON] के कारण बंद रहेगा। विद्यालय पुनः [NEXT DATE] को खुलेगा।\n— {schoolName}',
  },
  {
    key: 'exam',
    labelEn: 'Exam Date Reminder',
    labelHi: 'परीक्षा तिथि सूचना',
    en: 'Dear {parentName},\nUpcoming examination for {studentName} ({class}) begins on [DATE]. Please ensure timely arrival with Admit Card.\n— {schoolName}',
    hi: 'नमस्ते {parentName},\n{studentName} ({class}) की परीक्षा दिनांक [DATE] से प्रारंभ होगी। कृपया बच्चे को समय पर और प्रवेश-पत्र के साथ भेजें।\n— {schoolName}',
  },
  {
    key: 'ptm',
    labelEn: 'PTM Reminder',
    labelHi: 'PTM बैठक सूचना',
    en: 'Dear {parentName},\nYou are invited for the Parent-Teacher Meeting for {class} on [DATE] from [TIME]. Your presence is important for {studentName}.\n— {schoolName}',
    hi: 'नमस्ते {parentName},\n{class} के लिए अभिभावक-शिक्षक बैठक (PTM) दिनांक [DATE] को समय [TIME] बजे आयोजित है। कृपया अवश्य पधारें।\n— {schoolName}',
  },
  {
    key: 'low_att',
    labelEn: 'Low Attendance Warning',
    labelHi: 'कम उपस्थिति चेतावनी',
    en: 'Dear {parentName},\nAttendance for {studentName} ({class}) is currently below 75%. Please ensure regular attendance to appear in board/annual exams.\n— {schoolName}',
    hi: 'नमस्ते {parentName},\n{studentName} ({class}) की उपस्थिति 75% से कम हो गई है। कृपया नियमित रूप से विद्यालय भेजें।\n— {schoolName}',
  },
];

export const WhatsAppBroadcastPage: React.FC = () => {
  const { lang } = useLanguage();
  const hi = lang === 'hi';
  const toast = useToast();

  const [classes, setClasses] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>([]);
  const [classId, setClassId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [onlyLowAtt, setOnlyLowAtt] = useState(false);
  const [message, setMessage] = useState(hi ? PRESETS[0].hi : PRESETS[0].en);

  const [queue, setQueue] = useState<any[]>([]);
  const [openedIds, setOpenedIds] = useState<Set<string>>(new Set());
  const [generating, setGenerating] = useState(false);
  const qPage = useClientPagination(queue, 15);

  useEffect(() => {
    Promise.all([api.get('/academic/classes'), api.get('/academic/sections')]).then(([c, s]) => {
      setClasses(c.data.data || []);
      setSections(s.data.data || []);
    });
  }, []);

  const handleGenerate = async () => {
    if (!message.trim()) {
      toast.error(hi ? 'कृपया संदेश लिखें।' : 'Please enter a message.');
      return;
    }
    setGenerating(true);
    try {
      const { data } = await api.post('/whatsapp/broadcast-queue', {
        classId: classId || undefined,
        sectionId: sectionId || undefined,
        onlyLowAttendance: onlyLowAtt,
        messageTemplate: message,
      });
      setQueue(data.data?.queue || []);
      setOpenedIds(new Set());
      toast.success(
        hi
          ? `${data.data?.totalRecipients || 0} अभिभावकों की WhatsApp कतार तैयार है!`
          : `Prepared queue for ${data.data?.totalRecipients || 0} unique parent phone(s)!`
      );
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setGenerating(false);
    }
  };

  const openOne = (item: any) => {
    window.open(item.waUrl, '_blank', 'noopener,noreferrer');
    setOpenedIds((prev) => new Set(prev).add(item.id));
  };

  const openNext = () => {
    const next = queue.find((x) => !openedIds.has(x.id));
    if (!next) {
      toast.success(hi ? 'सभी अभिभावकों के WhatsApp लिंक खुल चुके हैं!' : 'All queued WhatsApp links have been opened!');
      return;
    }
    openOne(next);
  };

  const copyAllNumbers = () => {
    const nums = queue.map((q) => q.phone).join(', ');
    navigator.clipboard?.writeText(nums);
    toast.success(hi ? 'सभी नंबर कॉपी हो गए।' : 'All phone numbers copied.');
  };

  const doneCount = openedIds.size;
  const pct = queue.length ? Math.round((doneCount / queue.length) * 100) : 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title={hi ? 'क्लास WhatsApp ब्रॉडकास्ट पैक' : 'Class WhatsApp Broadcast Pack'}
        subtitle={
          hi
            ? 'अवकाश, परीक्षा तिथि या PTM के लिए पूरी कक्षा के अभिभावकों की निःशुल्क wa.me कतार तैयार करें (बिना किसी Paid API के)'
            : 'Queue prefilled wa.me links for an entire class in 1 click. Staff review and press Send manually in WhatsApp.'
        }
      />

      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => {
                setMessage(hi ? p.hi : p.en);
                if (p.key === 'low_att') setOnlyLowAtt(true);
              }}
              className="px-3 py-1.5 rounded-full text-xs font-bold bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 transition cursor-pointer"
            >
              {hi ? p.labelHi : p.labelEn}
            </button>
          ))}
        </div>

        <div className="grid sm:grid-cols-3 gap-3 items-end">
          <Field label={hi ? 'कक्षा चुनें' : 'Target Class'}>
            <select className={inputCls} value={classId} onChange={(e) => { setClassId(e.target.value); setSectionId(''); }}>
              <option value="">{hi ? 'सभी सक्रिय कक्षाएँ' : 'All Active Classes'}</option>
              {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label={hi ? 'सेक्शन (वैकल्पिक)' : 'Section (optional)'}>
            <select className={inputCls} value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
              <option value="">{hi ? 'सभी सेक्शन' : 'All Sections'}</option>
              {sections.filter((s) => !classId || String(s.classId?._id || s.classId) === classId).map((s) => (
                <option key={s._id} value={s._id}>Sec {s.name}</option>
              ))}
            </select>
          </Field>
          <label className="flex items-center gap-2 text-xs font-bold text-red-700 pb-2 cursor-pointer">
            <input type="checkbox" checked={onlyLowAtt} onChange={(e) => setOnlyLowAtt(e.target.checked)} className="accent-red-600" />
            {hi ? 'केवल < 75% उपस्थिति वाले छात्र' : 'Only Low Attendance (< 75%)'}
          </label>
        </div>

        <Field
          label={hi ? 'संदेश टेम्पलेट' : 'Message Template'}
          hint={hi ? 'उपलब्ध वेरिएबल्स: {studentName}, {parentName}, {class}, {schoolName}' : 'Placeholders: {studentName}, {parentName}, {class}, {schoolName}'}
        >
          <textarea rows={4} className={inputCls} value={message} onChange={(e) => setMessage(e.target.value)} />
        </Field>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-slate-500">
            {hi
              ? 'नोट: यह निःशुल्क click-to-send सिस्टम है — प्रत्येक संदेश WhatsApp में प्रीफ़िल होकर खुलेगा, Send आपको दबाना होगा।'
              : 'Free click-to-send workflow: each link opens WhatsApp prefilled for manual review and send.'}
          </p>
          <Button onClick={handleGenerate} disabled={generating}>
            <Users className="w-4 h-4" />
            {generating ? (hi ? 'तैयार हो रहा है...' : 'Building...') : (hi ? 'ब्रॉडकास्ट कतार बनाएँ' : 'Generate Broadcast Queue')}
          </Button>
        </div>
      </Card>

      {queue.length > 0 && (
        <Card className="overflow-hidden">
          <div className="p-4 bg-emerald-50 border-b border-emerald-200 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1 flex-1 min-w-[200px]">
              <p className="text-xs font-bold text-emerald-900">
                {hi ? `प्रगति: ${doneCount} / ${queue.length} लिंक खोले गए (${pct}%)` : `Progress: ${doneCount} / ${queue.length} opened (${pct}%)`}
              </p>
              <div className="w-full max-w-sm h-2 rounded-full bg-emerald-200 overflow-hidden">
                <div className="h-full bg-emerald-600 transition-all" style={{ width: `${pct}%` }} />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={copyAllNumbers}><Copy className="w-3.5 h-3.5" /> {hi ? 'सभी नंबर कॉपी' : 'Copy Numbers'}</Button>
              <Button size="sm" variant="outline" onClick={() => setOpenedIds(new Set())}><RotateCcw className="w-3.5 h-3.5" /> {hi ? 'रीसेट' : 'Reset'}</Button>
              <Button size="sm" variant="success" onClick={openNext}>
                <Send className="w-3.5 h-3.5" /> {hi ? 'अगला WhatsApp खोलें →' : 'Open Next WhatsApp →'}
              </Button>
            </div>
          </div>

          <div className="ss-table-wrap">
            <table className="ss-table">
              <thead>
                <tr>
                  <th>{hi ? 'छात्र / कक्षा' : 'Student / Class'}</th>
                  <th>{hi ? 'अभिभावक' : 'Parent'}</th>
                  <th>{hi ? 'मोबाइल' : 'Phone'}</th>
                  <th>{hi ? 'स्थिति' : 'Status'}</th>
                  <th>{hi ? 'भेजें' : 'Action'}</th>
                </tr>
              </thead>
              <tbody>
                {qPage.pageItems.map((item) => {
                  const done = openedIds.has(item.id);
                  return (
                    <tr key={item.id} className={done ? 'bg-emerald-50/40' : ''}>
                      <td className="text-xs">
                        <p className="font-bold text-navy-900">{item.studentName}</p>
                        <p className="text-[11px] text-slate-500">{item.classLabel} • {item.studentCode}</p>
                      </td>
                      <td className="text-xs">{item.parentName}</td>
                      <td className="font-mono text-xs">{item.phone}</td>
                      <td>
                        {done ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" /> {hi ? 'खोला गया' : 'Opened'}
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-500">{hi ? 'शेष' : 'Pending'}</span>
                        )}
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => openOne(item)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination page={qPage.page} totalPages={qPage.totalPages} total={qPage.total} onPageChange={qPage.setPage} />
        </Card>
      )}

      {queue.length === 0 && (
        <Card>
          <EmptyState
            title={hi ? 'ऊपर फ़िल्टर चुनकर कतार तैयार करें' : 'Configure recipients above and generate queue'}
            description={hi ? 'एक ही फ़ोन नंबर डुप्लीकेट होने से अपने आप हटा दिया जाएगा।' : 'Duplicate parent phone numbers are automatically deduplicated.'}
          />
        </Card>
      )}
    </div>
  );
};
