export type AppLang = 'en' | 'hi';

/**
 * Pick localized CMS content cleanly:
 * - When language is 'hi' and Hindi value is non-empty, return Hindi.
 * - Otherwise fall back to English (never blank or raw translation key).
 */
export function pickLang(
  enValue: string | null | undefined,
  hiValue: string | null | undefined,
  lang: AppLang
): string {
  const en = typeof enValue === 'string' ? enValue.trim() : '';
  const hi = typeof hiValue === 'string' ? hiValue.trim() : '';
  if (lang === 'hi' && hi) return hi;
  return en || hi || '';
}

export function formatLocalizedDate(
  dateInput: string | Date | null | undefined,
  lang: AppLang,
  options?: Intl.DateTimeFormatOptions
): string {
  if (!dateInput) return '—';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(
    lang === 'hi' ? 'hi-IN' : 'en-IN',
    options || { day: '2-digit', month: 'short', year: 'numeric' }
  );
}
