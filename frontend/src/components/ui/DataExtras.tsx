import React, { useEffect, useMemo, useState } from 'react';
import { History, Clock } from 'lucide-react';
import { api } from '../../services/api';
import { useLanguage } from '../../i18n/LanguageContext';
import { Modal, Pagination } from './index';
import { formatDateTime } from '../../utils/format';

export function useClientPagination<T>(items: T[], pageSize = 10) {
  const [page, setPage] = useState(1);
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const pageItems = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return items.slice(start, start + pageSize);
  }, [items, safePage, pageSize]);

  return { page: safePage, setPage, pageItems, total, totalPages };
}

export const HistoryModal: React.FC<{
  open: boolean;
  onClose: () => void;
  title?: string;
  entityType?: string;
  entityId?: string;
  inlineEntries?: Array<{ label: string; meta?: string; timestamp?: string }>;
}> = ({ open, onClose, title, entityType, entityId, inlineEntries }) => {
  const { lang } = useLanguage();
  const hi = lang === 'hi';
  const [logs, setLogs] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || inlineEntries) return;
    setLoading(true);
    api
      .get('/history', {
        params: { entityType, entityId, page, limit: 15 },
      })
      .then((r) => {
        setLogs(r.data.data?.items || []);
        setMeta({
          total: r.data.data?.total || 0,
          totalPages: r.data.data?.totalPages || 1,
        });
      })
      .catch(() => setLogs([]))
      .finally(() => setLoading(false));
  }, [open, entityType, entityId, page, inlineEntries]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title || (hi ? 'गतिविधि इतिहास (History)' : 'Activity History')}
      maxWidthClass="max-w-2xl"
    >
      {inlineEntries ? (
        inlineEntries.length === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center">
            {hi ? 'अभी कोई इतिहास उपलब्ध नहीं है।' : 'No version history recorded yet.'}
          </p>
        ) : (
          <div className="space-y-3 border-l-2 border-orange-200 pl-4 max-h-96 overflow-y-auto">
            {inlineEntries.map((ev, idx) => (
              <div key={idx} className="text-xs space-y-0.5">
                <p className="font-bold text-navy-900">{ev.label}</p>
                {ev.meta && <p className="text-slate-600">{ev.meta}</p>}
                {ev.timestamp && (
                  <p className="text-[11px] text-slate-400 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {formatDateTime(ev.timestamp)}
                  </p>
                )}
              </div>
            ))}
          </div>
        )
      ) : loading ? (
        <p className="text-xs text-slate-500 py-8 text-center">{hi ? 'इतिहास लोड हो रहा है...' : 'Loading history...'}</p>
      ) : logs.length === 0 ? (
        <div className="py-10 text-center text-slate-500 space-y-2">
          <History className="w-8 h-8 text-orange-300 mx-auto" />
          <p className="text-xs">{hi ? 'इस अनुभाग का कोई इतिहास नहीं मिला।' : 'No activity history found yet.'}</p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="space-y-2.5 border-l-2 border-orange-200 pl-4 max-h-96 overflow-y-auto">
            {logs.map((l) => (
              <div key={l._id} className="text-xs space-y-0.5 bg-slate-50/70 rounded-lg p-2.5 border border-slate-100">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-navy-900">{String(l.action || '').replace(/_/g, ' ')}</span>
                  <span className="text-[10px] text-slate-400">{formatDateTime(l.createdAt)}</span>
                </div>
                <p className="text-[11px] text-slate-600">
                  {l.userName || l.userRole || 'System'}
                  {l.details?.title ? ` • ${l.details.title}` : ''}
                  {l.details?.name ? ` • ${l.details.name}` : ''}
                  {l.details?.studentName ? ` • ${l.details.studentName}` : ''}
                  {l.details?.applicationId ? ` • ${l.details.applicationId}` : ''}
                  {l.details?.tcNumber ? ` • ${l.details.tcNumber}` : ''}
                </p>
              </div>
            ))}
          </div>
          <Pagination page={page} totalPages={meta.totalPages} total={meta.total} onPageChange={setPage} />
        </div>
      )}
    </Modal>
  );
};
