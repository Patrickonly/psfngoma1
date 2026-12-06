import { Children, cloneElement, isValidElement, forwardRef, useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Inbox, Loader2, UploadCloud, X, FileText } from '../../components/icons';
import { api, errMsg } from '../../lib/api';
import { cn } from '../../lib/format';
const btnStyles = {
  primary: 'bg-brand-600 text-white hover:bg-[#0b6b59] shadow-sm shadow-brand-600/20',
  secondary: 'bg-navy-900 text-white hover:bg-navy-800',
  ghost: 'text-ink-700 hover:bg-ink-100',
  danger: 'bg-rose-600 text-white hover:bg-rose-700',
  gold: 'bg-sun-400 text-navy-900 hover:bg-sun-300 shadow-sm shadow-sun-500/30',
  outline: 'border border-ink-200 bg-surface text-ink-800 hover:border-ink-300 hover:bg-ink-50',
};
export const Button = forwardRef(({ variant = 'primary', size = 'md', loading, icon, className, children, disabled, ...rest }, ref) => (
  <button
    ref={ref}
    disabled={disabled || loading}
    className={cn(
      'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-200 active:scale-[.98] disabled:opacity-60 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
      size === 'sm' ? 'px-3 py-1.5 text-sm' : size === 'lg' ? 'px-6 py-3.5 text-base' : 'px-4 py-2.5 text-sm',
      btnStyles[variant],
      className,
    )}
    {...rest}
  >
    {icon && <span className={cn('inline-flex items-center', loading && 'hidden')}>{icon}</span>}
    <span className={cn('inline-flex items-center', !loading && 'hidden')} aria-hidden={!loading}>
      <Loader2 className="h-4 w-4 animate-spin" />
    </span>
    {children}
  </button>
));
/* ---------------- Form fields ---------------- */
const fieldBase =
  'w-full rounded-xl border-ink-200 bg-surface px-3.5 py-2.5 text-sm text-ink-900 placeholder:text-ink-300 shadow-sm transition focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 disabled:bg-ink-50';
export function Field({ label, hint, error, children, required, className }) {
  return (
    <label className={cn('block', className)}>
      {label && (
        <span className="mb-1.5 block text-sm font-medium text-ink-700">
          {label}
          {required && <span className="text-rose-500"> *</span>}
        </span>
      )}
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-ink-400">{hint}</span>}
      {error && <span className="mt-1 block text-xs text-rose-600">{error}</span>}
    </label>
  );
}
export const Input = forwardRef(({ className, ...p }, ref) => <input ref={ref} className={cn(fieldBase, className)} {...p} />);
export const Select = forwardRef(({ className, children, ...p }, ref) => (
  <select ref={ref} className={cn(fieldBase, 'pr-9', className)} {...p}>
    {children}
  </select>
));
export const Textarea = forwardRef(({ className, ...p }, ref) => (
  <textarea ref={ref} rows={4} className={cn(fieldBase, 'resize-y', className)} {...p} />
));
/* ---------------- Card ---------------- */
export function Card({ children, className, hover }) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-ink-100 bg-surface shadow-soft',
        hover && 'transition hover:-translate-y-0.5 hover:shadow-lift',
        className,
      )}
    >
      {children}
    </div>
  );
}
export function CardHeader({ title, subtitle, action }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-ink-100 px-5 py-4">
      <div>
        <h3 className="font-semibold text-ink-900">{title}</h3>
        {subtitle && <p className="mt-0.5 text-sm text-ink-400">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
/* ---------------- Badges ---------------- */
const tone = {
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  amber: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  red: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  blue: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  gray: 'bg-ink-50 text-ink-600 ring-ink-500/20',
  violet: 'bg-violet-50 text-violet-700 ring-violet-600/20',
};
export function Badge({ children, color = 'gray', dot, className }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset',
        tone[color],
        className,
      )}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}
const statusColor = {
  approved: 'green',
  paid: 'green',
  success: 'green',
  resolved: 'green',
  completed: 'green',
  valid: 'green',
  anchored: 'green',
  attended: 'green',
  open: 'green',
  active: 'green',
  authentic: 'green',
  pending: 'amber',
  partial: 'amber',
  under_review: 'amber',
  needs_correction: 'amber',
  registered: 'blue',
  submitted: 'blue',
  in_progress: 'violet',
  unanchored: 'amber',
  rejected: 'red',
  failed: 'red',
  cancelled: 'red',
  unpaid: 'red',
  revoked: 'red',
  absent: 'red',
  tampered: 'red',
  not_found: 'red',
  inactive: 'red',
  closed: 'gray',
  disabled: 'gray',
};
export function StatusBadge({ status }) {
  const { t } = useTranslation();
  return (
    <Badge color={statusColor[status] || 'gray'} dot>
      {t(`status.${status}`, { defaultValue: status.replace(/_/g, ' ') })}
    </Badge>
  );
}
/* ---------------- Layout helpers ---------------- */
export function PageHeader({ title, subtitle, action, icon }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
    >
      <div className="flex items-start gap-3">
        {icon && <div className="hidden h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 sm:grid">{icon}</div>}
        <div>
          <h1 className="hidden text-2xl font-bold tracking-tight text-ink-900 sm:text-[1.7rem] md:block">{title}</h1>
          {subtitle && <p className="mt-1 max-w-2xl text-sm text-ink-500">{subtitle}</p>}
        </div>
      </div>
      {action && <div className="flex flex-wrap gap-2">{action}</div>}
    </motion.div>
  );
}
export function StatCard({ label, value, icon, accent = 'brand', sub, delay = 0 }) {
  const acc = {
    brand: 'bg-brand-50 text-brand-600',
    sun: 'bg-sun-100 text-sun-700',
    ink: 'bg-ink-100 text-ink-700',
    rose: 'bg-rose-50 text-rose-600',
    sky: 'bg-sky-50 text-sky-600',
  }[accent];
  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay }}>
      <Card className="relative overflow-hidden p-5" hover>
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm font-medium text-ink-500">{label}</p>
            <p className="mt-2 text-2xl font-bold tracking-tight text-ink-900">{value}</p>
            {sub && <p className="mt-1 text-xs text-ink-400">{sub}</p>}
          </div>
          <div className={cn('grid h-11 w-11 place-items-center rounded-xl', acc)}>{icon}</div>
        </div>
      </Card>
    </motion.div>
  );
}
export function EmptyState({ title, subtitle, action, icon }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-ink-50 text-ink-400">
        {icon || <Inbox className="h-7 w-7" />}
      </div>
      <p className="font-semibold text-ink-800">{title || t('common.noData')}</p>
      <p className="mt-1 max-w-sm text-sm text-ink-400">{subtitle || t('common.noDataSub')}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
export function Spinner({ className }) {
  return <Loader2 className={cn('h-5 w-5 animate-spin text-brand-600', className)} />;
}
export function Skeleton({ className }) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-xl bg-ink-100 before:absolute before:inset-0 before:-translate-x-full before:animate-shimmer before:bg-transparent before: before:/60 before:',
        className,
      )}
    />
  );
}
export function LoadingBlock({ rows = 4 }) {
  return (
    <div className="space-y-3 p-5">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-12" />
      ))}
    </div>
  );
}
/* ---------------- Progress ring ---------------- */
export function ProgressRing({ value, size = 120, stroke = 11, children }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} className="fill-none stroke-ink-100" />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={stroke}
          strokeLinecap="round"
          className={cn('fill-none', v >= 100 ? 'stroke-brand-500' : v > 0 ? 'stroke-sun-400' : 'stroke-rose-400')}
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c - (v / 100) * c }}
          transition={{ duration: 1.1, ease: 'easeOut' }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        {children ?? <span className="text-xl font-bold text-ink-900">{Math.round(v)}%</span>}
      </div>
    </div>
  );
}
/* ---------------- Modal ---------------- */
export function Modal({ open, onClose, title, children, footer, size = 'md' }) {
  useEffect(() => {
    if (!open) return;
    const h = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', h);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="absolute inset-0 bg-navy-950/50 backdrop-blur-sm" onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            className={cn(
              'relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl bg-surface shadow-2xl sm:rounded-3xl',
              size === 'sm' ? 'sm:max-w-md' : size === 'lg' ? 'sm:max-w-3xl' : 'sm:max-w-xl',
            )}
            initial={{ y: 40, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: 'spring', damping: 26, stiffness: 320 }}
          >
            <div className="flex items-center justify-between border-b border-ink-100 px-6 py-4">
              <h2 className="text-lg font-semibold text-ink-900">{title}</h2>
              <button onClick={onClose} className="rounded-lg p-1.5 text-ink-400 hover:bg-ink-50 hover:text-ink-700" aria-label="Close">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="overflow-y-auto px-6 py-5">{children}</div>
            {footer && (
              <div className="flex flex-col-reverse gap-2 border-t border-ink-100 bg-ink-50/50 px-6 py-4 sm:flex-row sm:justify-end">
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
/* ---------------- File drop ---------------- */
export function FileDrop({ file, onChange, accept = '.pdf,.jpg,.jpeg,.png,.webp', label, hint }) {
  const ref = useRef(null);
  const [drag, setDrag] = useState(false);
  return (
    <div
      onClick={() => ref.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        if (e.dataTransfer.files[0]) onChange(e.dataTransfer.files[0]);
      }}
      className={cn(
        'cursor-pointer rounded-2xl border-2 border-dashed p-6 text-center transition',
        drag ? 'border-brand-500 bg-brand-50' : 'border-ink-200 bg-ink-50/50 hover:border-brand-400 hover:bg-brand-50/40',
      )}
    >
      <input ref={ref} type="file" accept={accept} className="hidden" onChange={(e) => onChange(e.target.files?.[0] || null)} />
      {file ? (
        <div className="flex items-center justify-center gap-3">
          <FileText className="h-8 w-8 text-brand-600" />
          <div className="text-left">
            <p className="max-w-[220px] truncate text-sm font-semibold text-ink-800">{file.name}</p>
            <p className="text-xs text-ink-400">{(file.size / 1024).toFixed(0)} KB</p>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChange(null);
            }}
            className="rounded-lg p-1 text-ink-400 hover:bg-surface hover:text-rose-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <>
          <UploadCloud className="mx-auto h-9 w-9 text-brand-500" />
          <p className="mt-2 text-sm font-medium text-ink-700">{label}</p>
          {hint && <p className="mt-1 text-xs text-ink-400">{hint}</p>}
        </>
      )}
    </div>
  );
}
/* ---------------- Segmented tabs ---------------- */
export function Segmented({ value, onChange, options }) {
  return (
    <div className="flex gap-1 overflow-x-auto rounded-xl bg-ink-100/70 p-1 no-scrollbar">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'relative whitespace-nowrap rounded-lg px-3.5 py-1.5 text-sm font-medium transition',
            value === o.value ? 'text-ink-900' : 'text-ink-500 hover:text-ink-800',
          )}
        >
          {value === o.value && (
            <motion.span
              layoutId={`seg-${options.map((x) => x.value).join('')}`}
              className="absolute inset-0 rounded-lg bg-surface shadow-sm"
              transition={{ type: 'spring', damping: 30, stiffness: 400 }}
            />
          )}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}
/* ---------------- Pagination ---------------- */
export function Pagination({ page, total, limit, onPage }) {
  const { t } = useTranslation();
  if (!total || total <= limit) return null;
  const pages = Math.ceil(total / limit);
  return (
    <div className="flex items-center justify-between border-t border-ink-100 px-5 py-3 text-sm text-ink-500">
      <span>
        {t('common.page')} {page} {t('common.of')} {pages}
      </span>
      <div className="flex gap-2">
        <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          {t('common.prev')}
        </Button>
        <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          {t('common.next')}
        </Button>
      </div>
    </div>
  );
}
/* ---------------- Data hook ---------------- */
export function useFetch(url, deps = []) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(!!url);
  const [error, setError] = useState(null);
  const load = useCallback(async () => {
    if (!url) return;
    setLoading(true);
    try {
      setData((await api.get(url)).data);
      setError(null);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, ...deps]);
  useEffect(() => {
    load();
  }, [load]);
  return { data, loading, error, reload: load, setData };
}
/* ---------------- Table ---------------- */
/**
 * Responsive table: a normal table on tablets/desktop, stacked "cards" on phones
 * (each cell shows its column name — see .rtable in index.css).
 */
export function Table({ head, children }) {
  const rows = Children.toArray(children).map((row) => {
    if (!isValidElement(row)) return row;
    let col = 0;
    const cells = Children.toArray(row.props.children).map((cell) => {
      if (!isValidElement(cell)) return cell;
      const label = typeof head[col] === 'string' ? head[col] : '';
      col++;
      return cloneElement(cell, { label });
    });
    return cloneElement(row, {}, cells);
  });
  return (
    <div className="sm:overflow-x-auto">
      <table className="rtable w-full text-left text-sm sm:min-w-[640px]">
        <thead>
          <tr className="border-b border-ink-100 bg-ink-50/60 text-xs uppercase tracking-wide text-ink-400">
            {head.map((h, i) => (
              <th key={i} className="whitespace-nowrap px-5 py-3 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-ink-100">{rows}</tbody>
      </table>
    </div>
  );
}
export const Td = ({ children, className, label }) => (
  <td data-label={label || undefined} className={cn('px-5 py-3.5 align-middle text-ink-700', className)}>
    {children}
  </td>
);
export function ErrorNote({ message }) {
  if (!message) return null;
  return <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{message}</div>;
}
