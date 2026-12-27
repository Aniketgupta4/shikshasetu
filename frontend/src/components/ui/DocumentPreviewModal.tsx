import React, { useEffect, useState } from 'react';
import { Modal, Button } from './index';
import { fetchProtectedBlobUrl, downloadProtectedFile } from '../../utils/format';
import { Download, Loader2 } from 'lucide-react';

export const DocumentPreviewModal: React.FC<{
  doc: any | null;
  onClose: () => void;
}> = ({ doc, onClose }) => {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [mime, setMime] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!doc) {
      setBlobUrl(null);
      return;
    }
    let active = true;
    let created: string | null = null;
    setLoading(true);
    setErr('');
    fetchProtectedBlobUrl(`/documents/${doc._id}/download`)
      .then((res) => {
        if (!active) {
          URL.revokeObjectURL(res.url);
          return;
        }
        created = res.url;
        setBlobUrl(res.url);
        setMime(res.contentType || doc.mimeType || '');
      })
      .catch(() => {
        if (active) setErr('Unable to load document securely. You may lack permission.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      if (created) URL.revokeObjectURL(created);
    };
  }, [doc]);

  return (
    <Modal open={Boolean(doc)} onClose={onClose} title={doc?.originalName || 'Document Preview'} maxWidthClass="max-w-4xl">
      {loading && (
        <div className="flex flex-col items-center justify-center py-16 text-slate-500 gap-2">
          <Loader2 className="w-6 h-6 animate-spin" />
          <span className="text-sm">Decrypting and fetching private document...</span>
        </div>
      )}
      {err && <p className="text-sm text-red-600 py-8 text-center">{err}</p>}
      {!loading && !err && blobUrl && (
        <div className="space-y-3">
          {mime.includes('pdf') ? (
            <iframe src={blobUrl} title={doc?.originalName} className="w-full h-[60vh] rounded-lg border border-slate-200" />
          ) : (
            <img src={blobUrl} alt={doc?.originalName} className="max-h-[60vh] mx-auto rounded-lg border border-slate-200 object-contain" />
          )}
          <div className="flex justify-end">
            <Button size="sm" onClick={() => downloadProtectedFile(`/documents/${doc._id}/download`, doc.originalName)}>
              <Download className="w-4 h-4" /> Download Copy
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
};
