import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../services/api';

const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');

export function resolveMediaUrl(url?: string | null): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) return url;
  if (url.startsWith('/api/')) return `${API_ORIGIN}${url}`;
  return url;
}

export interface CmsContextValue {
  data: any | null;
  loading: boolean;
  error: string;
  refreshCms: () => Promise<void>;
}

const CmsContext = createContext<CmsContextValue | null>(null);

export const CmsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refreshCms = useCallback(async () => {
    try {
      const res = await api.get('/cms/public', { params: { _t: Date.now() } });
      setData(res.data.data);
      setError('');
      // Dynamically update document title & favicon from CMS
      const schoolName = res.data.data?.school?.name;
      if (schoolName) document.title = `${schoolName} — ShikshaSetu`;
      const fav = resolveMediaUrl(res.data.data?.homepage?.faviconUrl);
      if (fav) {
        let link = document.querySelector("link[rel~='icon']") as HTMLLinkElement | null;
        if (!link) {
          link = document.createElement('link');
          link.rel = 'icon';
          document.head.appendChild(link);
        }
        link.href = fav;
      }
    } catch {
      setError('Unable to load school website data from server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshCms();
  }, [refreshCms]);

  return (
    <CmsContext.Provider value={{ data, loading, error, refreshCms }}>
      {children}
    </CmsContext.Provider>
  );
};

export function useCms() {
  const ctx = useContext(CmsContext);
  if (!ctx) throw new Error('useCms must be used inside CmsProvider');
  return ctx;
}
