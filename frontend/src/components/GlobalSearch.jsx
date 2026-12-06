import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  Award,
  Building2,
  ChevronRight,
  ClipboardList,
  CreditCard,
  GraduationCap,
  Megaphone,
  Search,
  Sparkles,
  Users,
  X,
} from './icons';
import { api } from '../lib/api';
import { cn } from '../lib/format';

const groupIcon = {
  businesses: Building2,
  payments: CreditCard,
  complaints: ClipboardList,
  trainings: GraduationCap,
  certificates: Award,
  opportunities: Sparkles,
  announcements: Megaphone,
  users: Users,
};

/**
 * Global search: pages + live records from /api/search (role-scoped on the server).
 * Desktop: inline box with dropdown. Mobile: full-screen sheet (`mobileOpen`).
 */
export default function GlobalSearch({ navItems = [], mobileOpen, onMobileClose }) {
  const { t } = useTranslation();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);
  const mobileRef = useRef(null);
  const boxRef = useRef(null);

  // Ctrl/⌘ + K focuses search
  useEffect(() => {
    const h = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);
  useEffect(() => {
    const h = (e) => boxRef.current && !boxRef.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  useEffect(() => {
    if (mobileOpen) setTimeout(() => mobileRef.current?.focus(), 150);
  }, [mobileOpen]);

  // Debounced server search
  useEffect(() => {
    if (q.trim().length < 2) {
      setResults([]);
      return;
    }
    setLoading(true);
    const id = setTimeout(async () => {
      try {
        setResults((await api.get('/search', { params: { q } })).data.results || []);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => clearTimeout(id);
  }, [q]);

  const pages = useMemo(
    () => (q.trim() ? navItems.filter((n) => n.label.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 5) : navItems.slice(0, 6)),
    [q, navItems],
  );
  const flat = useMemo(() => [...pages.map((p) => ({ link: p.to, title: p.label })), ...results.flatMap((g) => g.items)], [pages, results]);

  const go = (link) => {
    setOpen(false);
    setQ('');
    onMobileClose?.();
    nav(link);
  };
  const onKey = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, flat.length - 1));
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    }
    if (e.key === 'Enter' && flat[active]) go(flat[active].link);
    if (e.key === 'Escape') {
      setOpen(false);
      onMobileClose?.();
    }
  };

  const list = (
    <div className="max-h-[70vh] overflow-y-auto py-2">
      {q.trim().length > 0 && q.trim().length < 2 && <p className="px-4 py-3 text-sm text-ink-400">{t('search.hint')}</p>}
      {pages.length > 0 && (
        <div>
          <p className="px-4 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wider text-ink-400">{t('search.pages')}</p>
          {pages.map((p, i) => (
            <button
              key={p.to}
              onMouseEnter={() => setActive(i)}
              onClick={() => go(p.to)}
              className={cn(
                'flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm',
                active === i ? 'bg-brand-50 text-brand-700' : 'text-ink-700 hover:bg-ink-50',
              )}
            >
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-ink-100 text-ink-600 [&>i]:text-[15px]">{p.icon}</span>
              <span className="flex-1 font-semibold">{p.label}</span>
              <ChevronRight className="h-3.5 text-ink-300" />
            </button>
          ))}
        </div>
      )}
      {results.map((g) => {
        const I = groupIcon[g.group] || Search;
        return (
          <div key={g.group}>
            <p className="px-4 pb-1 pt-3 text-[11px] font-bold uppercase tracking-wider text-ink-400">{t(`search.${g.group}`)}</p>
            {g.items.map((r) => {
              const idx = flat.indexOf(r);
              return (
                <button
                  key={g.group + r.id}
                  onMouseEnter={() => setActive(idx)}
                  onClick={() => go(r.link)}
                  className={cn('flex w-full items-center gap-3 px-4 py-2.5 text-left', active === idx ? 'bg-brand-50' : 'hover:bg-ink-50')}
                >
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600">
                    <I className="h-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink-800">{r.title}</span>
                    {r.sub && <span className="block truncate text-xs text-ink-400">{r.sub}</span>}
                  </span>
                </button>
              );
            })}
          </div>
        );
      })}
      {q.trim().length >= 2 && !loading && !results.length && !pages.length && (
        <p className="px-4 py-8 text-center text-sm text-ink-400">
          {t('search.noResults')} “{q}”
        </p>
      )}
      {loading && <p className="px-4 py-3 text-xs text-ink-400">{t('common.loading')}</p>}
    </div>
  );

  return (
    <>
      {/* Desktop inline search */}
      <div ref={boxRef} className="relative hidden w-full max-w-xl md:block">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 -translate-y-1/2 text-ink-400" />
        <input
          ref={inputRef}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
            setActive(0);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKey}
          placeholder={t('search.placeholder')}
          className="h-11 w-full rounded-xl border-0 bg-ink-50 pl-10 pr-16 text-sm text-ink-900 ring-1 ring-ink-100 transition placeholder:text-ink-400 focus:bg-surface focus:ring-2 focus:ring-brand-500"
        />
        <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-md border border-ink-200 bg-surface px-1.5 py-0.5 text-[10px] font-bold text-ink-400">
          Ctrl K
        </kbd>
        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-ink-100 bg-surface shadow-lift"
            >
              {list}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Mobile full-screen search */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            className="fixed inset-0 z-[55] flex flex-col bg-surface md:hidden"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
          >
            <div
              className="flex items-center gap-2 border-b border-ink-100 px-3 py-2"
              style={{ paddingTop: 'max(env(safe-area-inset-top), 8px)' }}
            >
              <button onClick={onMobileClose} className="grid h-11 w-11 place-items-center rounded-xl text-ink-700" aria-label="Back">
                <ArrowLeft className="h-5" />
              </button>
              <input
                ref={mobileRef}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={onKey}
                placeholder={t('search.placeholder')}
                className="h-11 flex-1 rounded-xl border-0 bg-ink-50 px-4 text-base text-ink-900 ring-0 focus:ring-2 focus:ring-brand-500"
              />
              {q && (
                <button onClick={() => setQ('')} className="grid h-11 w-11 place-items-center text-ink-400" aria-label="Clear">
                  <X className="h-4" />
                </button>
              )}
            </div>
            <div className="flex-1 overflow-y-auto">{list}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
