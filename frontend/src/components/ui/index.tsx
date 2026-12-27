import React, { useEffect, useRef, useId } from 'react';
import { X, AlertTriangle, Inbox } from 'lucide-react';

export const Button: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'success' | 'ghost' | 'navy' | 'accent';
    size?: 'sm' | 'md' | 'lg';
  }
> = ({ variant = 'primary', size = 'md', className = '', type = 'button', ...props }) => {
  const styles = {
    primary: 'bg-orange-600 text-white hover:bg-orange-700 active:bg-orange-800 focus-visible:ring-orange-500 shadow-[0_2px_8px_rgba(234,88,12,0.22)]',
    accent: 'bg-orange-500 text-white hover:bg-orange-600 focus-visible:ring-orange-500 shadow-[0_2px_8px_rgba(249,115,22,0.22)]',
    secondary: 'bg-orange-50 text-orange-700 border border-orange-200 hover:bg-orange-100 focus-visible:ring-orange-500',
    navy: 'bg-navy-900 text-white hover:bg-navy-800 focus-visible:ring-navy-700 shadow-sm',
    outline: 'bg-white text-slate-800 border border-slate-300 hover:border-orange-400 hover:text-orange-700 hover:bg-orange-50/40 focus-visible:ring-orange-500',
    danger: 'bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-500',
    success: 'bg-emerald-600 text-white hover:bg-emerald-700 focus-visible:ring-emerald-500',
    ghost: 'text-slate-700 hover:bg-orange-50 hover:text-orange-700 focus-visible:ring-orange-500',
  };
  const sizes = {
    sm: 'px-3.5 py-1.5 text-xs min-h-[34px]',
    md: 'px-4 py-2 text-sm min-h-[40px]',
    lg: 'px-6 py-2.5 text-sm sm:text-base min-h-[46px]',
  };
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 font-semibold rounded-full transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${styles[variant]} ${sizes[size]} ${className}`}
      {...props}
    />
  );
};

export const Card: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <div className={`bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_12px_rgba(15,23,42,0.04)] ${className}`}>
    {children}
  </div>
);

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const s = (status || '').toLowerCase();
  let cls = 'bg-slate-100 text-slate-700 border-slate-200';
  let dot = 'bg-slate-400';
  if (['approved', 'enrolled', 'active', 'present', 'pass', 'published', 'verified', 'issued', 'paid'].includes(s)) {
    cls = 'bg-emerald-50 text-emerald-800 border-emerald-200';
    dot = 'bg-emerald-500';
  } else if (['rejected', 'absent', 'fail', 'deactivated', 'inactive', 'archived', 'transferred', 'holiday'].includes(s)) {
    cls = 'bg-red-50 text-red-800 border-red-200';
    dot = 'bg-red-500';
  } else if (['submitted', 'under review', 'scheduled', 'marks entry', 'requested', 'partial', 'exam', 'ptm'].includes(s)) {
    cls = 'bg-orange-50 text-orange-800 border-orange-200';
    dot = 'bg-orange-500';
  } else if (['documents pending', 'correction requested', 'pending', 'leave', 'draft', 'deadline'].includes(s)) {
    cls = 'bg-amber-50 text-amber-800 border-amber-200';
    dot = 'bg-amber-500';
  }
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${cls}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${dot}`} aria-hidden="true" />
      {status}
    </span>
  );
};

export const StatCard: React.FC<{
  label: string;
  value: string | number;
  sub?: string;
  icon: React.ReactNode;
  accent?: 'navy' | 'blue' | 'emerald' | 'amber' | 'red' | 'orange';
}> = ({ label, value, sub, icon, accent = 'orange' }) => {
  const palette = {
    orange: { bar: 'bg-orange-500', iconBg: 'bg-orange-50 text-orange-600' },
    amber: { bar: 'bg-amber-500', iconBg: 'bg-amber-50 text-amber-600' },
    navy: { bar: 'bg-navy-900', iconBg: 'bg-slate-100 text-navy-900' },
    blue: { bar: 'bg-sky-500', iconBg: 'bg-sky-50 text-sky-600' },
    emerald: { bar: 'bg-emerald-500', iconBg: 'bg-emerald-50 text-emerald-600' },
    red: { bar: 'bg-rose-500', iconBg: 'bg-rose-50 text-rose-600' },
  };
  return (
    <Card className="p-5 hover:shadow-[0_8px_24px_rgba(234,88,12,0.08)] hover:border-orange-200 transition-all relative overflow-hidden">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{label}</p>
          <p className="text-2xl sm:text-[28px] font-extrabold text-navy-900 mt-1.5 tabular-nums tracking-tight leading-none">{value}</p>
          {sub && <p className="text-xs text-slate-500 mt-2">{sub}</p>}
        </div>
        <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${palette[accent].iconBg}`}>
          {icon}
        </div>
      </div>
      <div className={`h-1 w-10 rounded-full mt-4 ${palette[accent].bar}`} />
    </Card>
  );
};

export const PageHeader: React.FC<{
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}> = ({ title, subtitle, actions }) => (
  <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 pb-4 mb-6 border-b border-orange-100">
    <div className="min-w-0">
      <h1 className="text-xl sm:text-2xl font-extrabold text-navy-900 tracking-tight leading-tight">{title}</h1>
      {subtitle && <p className="text-xs sm:text-sm text-slate-600 mt-1">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
  </div>
);

export const EmptyState: React.FC<{ title?: string; description?: string; action?: React.ReactNode }> = ({
  title = 'No records found',
  description = 'Try adjusting your filters or create a new record.',
  action,
}) => (
  <div className="flex flex-col items-center justify-center py-14 px-4 text-center">
    <div className="w-12 h-12 rounded-xl bg-orange-50 border border-orange-100 flex items-center justify-center text-orange-500 mb-3">
      <Inbox className="w-5 h-5" />
    </div>
    <p className="text-sm font-bold text-navy-900">{title}</p>
    <p className="text-xs text-slate-500 mt-1 max-w-sm leading-relaxed">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const SkeletonCards: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="bg-white rounded-2xl border border-slate-200 p-5 animate-pulse">
        <div className="h-3 w-24 bg-slate-200 rounded mb-3" />
        <div className="h-7 w-16 bg-slate-200 rounded mb-2" />
        <div className="h-3 w-32 bg-orange-50 rounded" />
      </div>
    ))}
  </div>
);

export const TableSkeleton: React.FC<{ rows?: number; cols?: number }> = ({ rows = 5, cols = 5 }) => (
  <div className="p-5 space-y-3 animate-pulse">
    {Array.from({ length: rows }).map((_, r) => (
      <div key={r} className="grid gap-3" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
        {Array.from({ length: cols }).map((__, c) => (
          <div key={c} className="h-4 bg-slate-200/80 rounded" />
        ))}
      </div>
    ))}
  </div>
);

export const Pagination: React.FC<{
  page: number;
  totalPages: number;
  total: number;
  onPageChange: (p: number) => void;
}> = ({ page, totalPages, total, onPageChange }) => {
  if (totalPages <= 1 && total <= 20) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t border-slate-100 bg-orange-50/40 text-xs text-slate-600">
      <span>
        Page <strong className="text-navy-900">{page}</strong> of <strong className="text-navy-900">{totalPages}</strong> • {total} records
      </span>
      <div className="flex gap-1.5">
        <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>Previous</Button>
        <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>Next</Button>
      </div>
    </div>
  );
};

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}> = ({ open, onClose, title, children, maxWidthClass = 'max-w-2xl' }) => {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog ref={ref} aria-labelledby={titleId} onClose={() => { if (open) onClose(); }} className={maxWidthClass}>
      {open && (
        <div className="bg-white rounded-2xl shadow-2xl border border-orange-100 overflow-hidden flex flex-col max-h-[90vh]">
          <div className="orange-accent-bar shrink-0" />
          <div className="flex items-center justify-between px-5 py-3.5 bg-white border-b border-slate-100 shrink-0">
            <h1 id={titleId} className="text-sm sm:text-base font-bold text-navy-900">{title}</h1>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="p-1.5 rounded-full text-slate-500 hover:bg-orange-50 hover:text-orange-600 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-5 sm:p-6 overflow-y-auto flex-1">{children}</div>
        </div>
      )}
    </dialog>
  );
};

export const ConfirmDialog: React.FC<{
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
}> = ({ open, onClose, onConfirm, title, message, confirmLabel = 'Confirm', danger = true }) => (
  <Modal open={open} onClose={onClose} title={title} maxWidthClass="max-w-md">
    <div className="flex items-start gap-3">
      <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${danger ? 'bg-red-100 text-red-600' : 'bg-orange-100 text-orange-600'}`}>
        <AlertTriangle className="w-5 h-5" />
      </div>
      <p className="text-sm text-slate-700 leading-relaxed">{message}</p>
    </div>
    <div className="flex justify-end gap-2 mt-6">
      <Button variant="outline" onClick={onClose} autoFocus>Cancel</Button>
      <Button variant={danger ? 'danger' : 'primary'} onClick={() => { onConfirm(); onClose(); }}>{confirmLabel}</Button>
    </div>
  </Modal>
);

export const Field: React.FC<{
  label: string;
  htmlFor?: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}> = ({ label, htmlFor, required, error, hint, children }) => (
  <div className="flex flex-col gap-1.5">
    <label htmlFor={htmlFor} className="text-xs font-semibold text-slate-700">
      {label}
      {required && <span className="text-orange-600 ml-0.5" aria-hidden="true">*</span>}
    </label>
    {children}
    {hint && !error && <p className="text-[11px] text-slate-500">{hint}</p>}
    {error && <p role="alert" className="text-xs text-red-600 font-medium">{error}</p>}
  </div>
);

export const inputCls =
  'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-orange-500/25 focus:border-orange-500 disabled:bg-slate-100 disabled:text-slate-500';
