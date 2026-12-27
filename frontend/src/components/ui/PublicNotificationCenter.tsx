import React, { useEffect, useState, useCallback, createContext, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  X,
  ChevronLeft,
  ChevronRight,
  Calendar,
  Award,
  BookOpenCheck,
  AlertTriangle,
  Megaphone,
  FileDown,
  CheckCheck,
  ArrowRight,
  Clock,
} from 'lucide-react';
import { api } from '../../services/api';
import { useLanguage } from '../../i18n/LanguageContext';
import { resolveMediaUrl } from '../../context/CmsContext';
import { Modal, Button, StatusBadge } from './index';
import { formatDate } from '../../utils/format';

const DISMISSED_KEY = 'ss_dismissed_popups_v1';
const READ_KEY = 'ss_read_popups_v1';

function readIds(key: string): string[] {
  try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; }
}
function saveIds(key: string, ids: string[]) {
  try { localStorage.setItem(key, JSON.stringify([...new Set(ids)])); } catch { /* ignore */ }
}

function categoryIcon(cat: string) {
  if (cat.includes('Result')) return <Award className="w-5 h-5" />;
  if (cat.includes('Exam') || cat.includes('Test')) return <BookOpenCheck className="w-5 h-5" />;
  if (cat.includes('Holiday')) return <Calendar className="w-5 h-5" />;
  if (cat.includes('Emergency')) return <AlertTriangle className="w-5 h-5" />;
  return <Megaphone className="w-5 h-5" />;
}

function priorityStyle(priority: string) {
  if (priority === 'Urgent') return 'bg-red-600 text-white';
  if (priority === 'Important') return 'bg-orange-600 text-white';
  return 'bg-navy-900 text-white';
}

interface NotifContextValue {
  items: any[];
  unreadCount: number;
  openCenter: () => void;
  openDetail: (item: any) => void;
  refresh: () => void;
}

const PublicNotifContext = createContext<NotifContextValue | null>(null);

export function usePublicNotifications() {
  return useContext(PublicNotifContext);
}

export const PublicNotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { lang, tr } = useLanguage();
  const navigate = useNavigate();
  const [items, setItems] = useState<any[]>([]);
  const [dismissedIds, setDismissedIds] = useState<string[]>(() => readIds(DISMISSED_KEY));
  const [readIdsState, setReadIdsState] = useState<string[]>(() => readIds(READ_KEY));
  const [queueIdx, setQueueIdx] = useState(0);
  const [detailItem, setDetailItem] = useState<any | null>(null);
  const [centerOpen, setCenterOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/cms/notifications/active', { params: { _t: Date.now() } });
      setItems(data.data || []);
    } catch {
      // ignore transient network errors
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [load]);

  const popupQueue = items.filter((n) => n.showAsPopup && !dismissedIds.includes(n._id));
  const centerItems = items.filter((n) => n.showInCenter !== false);
  const unreadCount = centerItems.filter((n) => !readIdsState.includes(n._id)).length;
  const currentPopup = popupQueue.length ? popupQueue[queueIdx % popupQueue.length] : null;

  const markRead = (id: string) => {
    const next = [...new Set([...readIdsState, id])];
    setReadIdsState(next);
    saveIds(READ_KEY, next);
  };

  const markAllRead = () => {
    const next = [...new Set([...readIdsState, ...centerItems.map((i) => i._id)])];
    setReadIdsState(next);
    saveIds(READ_KEY, next);
  };

  const dismissPopup = (id: string) => {
    const next = [...new Set([...dismissedIds, id])];
    setDismissedIds(next);
    saveIds(DISMISSED_KEY, next);
    setQueueIdx(0);
  };

  const openDetail = (item: any) => {
    markRead(item._id);
    setDetailItem(item);
    setCenterOpen(false);
  };

  const handleAction = (item: any) => {
    setDetailItem(null);
    dismissPopup(item._id);
    if (item.actionLink) {
      if (item.actionLink.startsWith('http')) window.open(item.actionLink, '_blank', 'noopener,noreferrer');
      else navigate(item.actionLink);
    }
  };

  return (
    <PublicNotifContext.Provider value={{ items: centerItems, unreadCount, openCenter: () => setCenterOpen(true), openDetail, refresh: load }}>
      {children}

      {/* Floating Prominent Popup Preview Card (Bottom-Right, Above Fold, Non-Blocking) */}
      {currentPopup && !detailItem && !centerOpen && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-3 sm:right-5 bottom-4 z-50 w-[min(92vw,375px)] bg-white rounded-2xl border border-orange-200 shadow-[0_20px_50px_rgba(11,31,58,0.22)] overflow-hidden animate-in"
        >
          <div className="orange-accent-bar" />
          <div className="px-4 py-2.5 flex items-center justify-between gap-2 bg-orange-50/70 border-b border-orange-100">
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${priorityStyle(currentPopup.priority)}`}>
              {categoryIcon(currentPopup.category)}
              <span className="truncate max-w-[180px]">{tr(`popupCategories.${currentPopup.category}`, currentPopup.category)}</span>
            </span>
            <button
              type="button"
              onClick={() => dismissPopup(currentPopup._id)}
              aria-label="Dismiss notification"
              className="p-1 rounded-full text-slate-500 hover:bg-orange-100 hover:text-orange-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 space-y-2.5">
            <h3 className="font-extrabold text-navy-900 text-sm sm:text-[15px] leading-snug">
              {lang === 'hi' && currentPopup.titleHi ? currentPopup.titleHi : currentPopup.title}
            </h3>
            <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
              {lang === 'hi' && currentPopup.descriptionHi ? currentPopup.descriptionHi : currentPopup.description}
            </p>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-slate-500">
              <span className="inline-flex items-center gap-1"><Clock className="w-3 h-3 text-orange-500" /> {formatDate(currentPopup.eventDate || currentPopup.publishAt)}</span>
              {currentPopup.metaInfo && <span className="text-orange-700 font-semibold truncate">{currentPopup.metaInfo}</span>}
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => openDetail(currentPopup)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold transition cursor-pointer"
              >
                {tr('viewDetails')} <ArrowRight className="w-3 h-3" />
              </button>
              <div className="flex items-center gap-1.5">
                {popupQueue.length > 1 && (
                  <>
                    <span className="text-[10px] font-bold text-slate-500">{(queueIdx % popupQueue.length) + 1}/{popupQueue.length}</span>
                    <button type="button" onClick={() => setQueueIdx((i) => (i - 1 + popupQueue.length) % popupQueue.length)} aria-label="Previous announcement" className="p-1 rounded-full border border-slate-200 hover:border-orange-300 cursor-pointer"><ChevronLeft className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => setQueueIdx((i) => (i + 1) % popupQueue.length)} aria-label="Next announcement" className="p-1 rounded-full border border-slate-200 hover:border-orange-300 cursor-pointer"><ChevronRight className="w-3.5 h-3.5" /></button>
                  </>
                )}
                <button type="button" onClick={() => setCenterOpen(true)} className="text-[11px] font-semibold text-orange-600 hover:underline ml-1 cursor-pointer">
                  {tr('all')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Persistent Reopen Bell Button (Bottom-Right when popup dismissed) */}
      {(!currentPopup || detailItem || centerOpen) && centerItems.length > 0 && (
        <button
          type="button"
          onClick={() => setCenterOpen(true)}
          aria-label={`Open notifications (${unreadCount} unread)`}
          className="fixed right-4 bottom-4 z-40 w-12 h-12 rounded-full bg-orange-600 hover:bg-orange-700 text-white shadow-[0_8px_24px_rgba(234,88,12,0.38)] flex items-center justify-center transition cursor-pointer"
        >
          <Bell className="w-5 h-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-navy-900 text-white text-[10px] font-extrabold flex items-center justify-center border-2 border-white">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>
      )}

      {/* Full Announcement Detail Modal */}
      <Modal
        open={Boolean(detailItem)}
        onClose={() => { if (detailItem) dismissPopup(detailItem._id); setDetailItem(null); }}
        title={detailItem?.category ? tr(`popupCategories.${detailItem.category}`, detailItem.category) : tr('importantNotice')}
        maxWidthClass="max-w-lg"
      >
        {detailItem && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${priorityStyle(detailItem.priority)}`}>
                {lang === 'hi' ? (detailItem.priority === 'Urgent' ? 'अति आवश्यक' : detailItem.priority === 'Important' ? 'महत्वपूर्ण' : 'सामान्य') : detailItem.priority}
              </span>
              <span className="text-xs text-slate-500">{lang === 'hi' ? 'प्रकाशित:' : 'Published:'} {formatDate(detailItem.publishAt)}</span>
              {detailItem.expiresAt && <span className="text-xs text-amber-700 font-medium">{lang === 'hi' ? 'वैध:' : 'Valid till:'} {formatDate(detailItem.expiresAt)}</span>}
            </div>
            <h2 className="text-xl font-extrabold text-navy-900">
              {lang === 'hi' && detailItem.titleHi ? detailItem.titleHi : detailItem.title}
            </h2>
            {detailItem.metaInfo && (
              <div className="px-3.5 py-2.5 rounded-xl bg-orange-50 border border-orange-200 text-xs font-bold text-orange-800">
                {detailItem.metaInfo}
              </div>
            )}
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
              {lang === 'hi' && detailItem.descriptionHi ? detailItem.descriptionHi : detailItem.description}
            </p>
            {detailItem.attachmentUrl && (
              <a
                href={resolveMediaUrl(detailItem.attachmentUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-orange-300 bg-orange-50 text-orange-700 text-xs font-bold hover:bg-orange-100"
              >
                <FileDown className="w-4 h-4" /> {detailItem.attachmentName || tr('downloadPdf')}
              </a>
            )}
            <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-slate-100">
              <Button variant="outline" size="sm" onClick={() => { dismissPopup(detailItem._id); setDetailItem(null); }}>
                {tr('close')}
              </Button>
              {detailItem.actionLink && (
                <Button size="sm" onClick={() => handleAction(detailItem)}>
                  {tr('viewDetails')} <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Notification Center Drawer (Reopen Dismissed Announcements Anytime!) */}
      <Modal open={centerOpen} onClose={() => setCenterOpen(false)} title={lang === 'hi' ? 'विद्यालय सूचना केंद्र' : 'School Notification Center'} maxWidthClass="max-w-xl">
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs pb-2 border-b border-slate-100">
            <span className="font-semibold text-slate-600">
              {lang === 'hi'
                ? `${centerItems.length} सक्रिय सूचनाएँ • ${unreadCount} अपठित`
                : `${centerItems.length} active announcement(s) • ${unreadCount} unread`}
            </span>
            <button type="button" onClick={markAllRead} className="inline-flex items-center gap-1 font-bold text-orange-600 hover:underline cursor-pointer">
              <CheckCheck className="w-3.5 h-3.5" /> {tr('markAllRead')}
            </button>
          </div>
          {centerItems.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">{tr('noNotifications')}</p>
          ) : (
            <div className="space-y-2.5 max-h-[60vh] overflow-y-auto pr-1">
              {centerItems.map((n) => {
                const isRead = readIdsState.includes(n._id);
                return (
                  <button
                    key={n._id}
                    type="button"
                    onClick={() => openDetail(n)}
                    className={`w-full text-left p-3.5 rounded-xl border transition cursor-pointer ${isRead ? 'bg-white border-slate-200 hover:border-orange-300' : 'bg-orange-50/80 border-orange-200 hover:border-orange-400'}`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <StatusBadge status={tr(`popupCategories.${n.category}`, n.category)} />
                      <span className="text-[10px] font-bold text-slate-500">{formatDate(n.publishAt)}</span>
                    </div>
                    <p className="font-bold text-navy-900 text-sm">{lang === 'hi' && n.titleHi ? n.titleHi : n.title}</p>
                    <p className="text-xs text-slate-600 line-clamp-2 mt-0.5">{lang === 'hi' && n.descriptionHi ? n.descriptionHi : n.description}</p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </Modal>
    </PublicNotifContext.Provider>
  );
};
