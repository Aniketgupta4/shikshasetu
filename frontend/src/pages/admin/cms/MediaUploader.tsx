import React, { useState } from 'react';
import { Upload, X, Loader2, Image as ImageIcon } from 'lucide-react';
import { api, getApiError } from '../../../services/api';
import { resolveMediaUrl } from '../../../context/CmsContext';
import { useToast } from '../../../components/ui/Toast';

export const MediaUploader: React.FC<{
  label: string;
  value: string;
  category: string;
  onChange: (url: string, mediaId?: string) => void;
  accept?: string;
  hint?: string;
}> = ({ label, value, category, onChange, accept = 'image/jpeg,image/png,image/webp', hint = 'JPG, PNG or WebP • Max 8MB' }) => {
  const toast = useToast();
  const [uploading, setUploading] = useState(false);

  const handleFile = async (file?: File | null) => {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      toast.error('File exceeds 8MB limit.');
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('category', category);
      const { data } = await api.post('/cms/media', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      onChange(data.data.publicUrl, data.data._id);
      toast.success('Image uploaded successfully.');
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-slate-700">{label}</p>
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 p-3 rounded-xl border border-dashed border-orange-300 bg-orange-50/40">
        {value ? (
          <div className="relative w-28 h-20 rounded-lg overflow-hidden border border-orange-200 bg-white shrink-0">
            <img src={resolveMediaUrl(value)} alt={label} className="w-full h-full object-cover" />
            <button
              type="button"
              onClick={() => onChange('', undefined)}
              aria-label="Remove image"
              className="absolute top-1 right-1 w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center cursor-pointer hover:bg-red-700"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        ) : (
          <div className="w-28 h-20 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-orange-300 shrink-0">
            <ImageIcon className="w-6 h-6" />
          </div>
        )}
        <div className="space-y-1.5 flex-1">
          <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-orange-300 text-orange-700 hover:bg-orange-600 hover:text-white text-xs font-bold cursor-pointer transition">
            {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
            {uploading ? 'Uploading...' : value ? 'Replace Image' : 'Upload Image'}
            <input type="file" accept={accept} className="sr-only" onChange={(e) => handleFile(e.target.files?.[0])} />
          </label>
          <p className="text-[11px] text-slate-500">{hint}</p>
        </div>
      </div>
    </div>
  );
};
