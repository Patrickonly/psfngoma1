import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Check, ChevronDown, Globe } from './icons';
import { LANGUAGES } from '../i18n';
import { api } from '../lib/api';
import { cn } from '../lib/format';
import { useAuth } from '../context/AuthContext';

/** PSF Ngoma mark: a hexagon "block" with three connected nodes (members · PSF · districts). Solid colours only. */
export function LogoMark({ size = 40, className }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="#0b1f3a" />
      <path d="M32 11 50 21.5v21L32 53 14 42.5v-21Z" fill="none" stroke="#f5c542" strokeWidth="4" strokeLinejoin="round" />
      <path d="M32 32 32 19M32 32 43 38.5M32 32 21 38.5" stroke="#30c9a6" strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="32" r="6" fill="#10ad8c" />
      <circle cx="32" cy="19" r="3.2" fill="#fff" />
      <circle cx="43" cy="38.5" r="3.2" fill="#fff" />
      <circle cx="21" cy="38.5" r="3.2" fill="#fff" />
    </svg>
  );
}

export function Logo({ light, compact }) {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark size={36} className={light ? 'ring-1 ring-white/15 rounded-[10px]' : ''} />
      {!compact && (
        <div className="leading-none">
          <p className={cn('text-[1.05rem] font-extrabold tracking-tight', light ? 'text-white' : 'text-ink-900')}>
            PSF <span className={light ? 'text-sun-400' : 'text-brand-600'}>Ngoma</span>
          </p>
          <p
            className={cn(
              'mt-1 hidden whitespace-nowrap text-[10px] font-semibold uppercase tracking-[.14em] sm:block',
              light ? 'text-navy-300' : 'text-ink-400',
            )}
          >
            Ngoma District · Rwanda
          </p>
        </div>
      )}
    </div>
  );
}

export function LanguageSwitcher({ light, compact }) {
  const { i18n } = useTranslation();
  const { user, setUser } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const current = LANGUAGES.find((l) => l.code === i18n.language) || LANGUAGES[0];

  useEffect(() => {
    const h = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  const choose = async (code) => {
    i18n.changeLanguage(code);
    localStorage.setItem('psf_lang_manual', '1');
    setOpen(false);
    if (user) {
      try {
        const { data } = await api.patch('/auth/me', { language: code });
        setUser(data.user);
      } catch {
        /* ignore */
      }
    }
  };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label="Language"
        className={cn(
          'flex h-10 items-center gap-1.5 rounded-xl px-2.5 text-sm font-semibold transition',
          light ? 'text-white/90 hover:bg-white/10' : 'text-ink-700 hover:bg-ink-100',
        )}
      >
        <Globe className="h-4" /> {compact ? current.short : current.label} <ChevronDown className="h-3 opacity-60" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6 }}
            className="absolute right-0 z-50 mt-2 w-48 overflow-hidden rounded-2xl border border-ink-100 bg-surface p-1.5 shadow-lift"
          >
            {LANGUAGES.map((l) => (
              <button
                key={l.code}
                onClick={() => choose(l.code)}
                className={cn(
                  'flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm transition hover:bg-ink-50',
                  l.code === current.code ? 'font-semibold text-ink-900' : 'text-ink-600',
                )}
              >
                <span className="text-lg">{l.flag}</span>
                <span className="flex-1">{l.label}</span>
                {l.code === current.code && <Check className="h-4 text-brand-600" />}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** First-use language picker (proposal §11). */
export function LanguageGate({ onDone }) {
  const { i18n, t } = useTranslation();
  const [sel, setSel] = useState(i18n.language || 'rw');
  const greet = { rw: 'Murakaza neza', en: 'Welcome', fr: 'Bienvenue' };
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-navy-950/80 p-4 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className="w-full max-w-md overflow-hidden rounded-3xl bg-surface shadow-2xl"
      >
        <div className="bg-navy-900 px-7 pb-7 pt-8 text-white">
          <LogoMark size={52} />
          <AnimatePresence mode="wait">
            <motion.h2
              key={sel}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="mt-5 font-display text-3xl font-semibold"
            >
              {greet[sel]}
            </motion.h2>
          </AnimatePresence>
          <p className="mt-1 text-sm text-navy-300">{t('lang.choose')}</p>
        </div>
        <div className="space-y-2.5 p-6">
          {LANGUAGES.map((l) => (
            <button
              key={l.code}
              onClick={() => {
                setSel(l.code);
                i18n.changeLanguage(l.code);
              }}
              className={cn(
                'flex w-full items-center gap-4 rounded-2xl border-2 px-4 py-3.5 text-left transition',
                sel === l.code ? 'border-brand-500 bg-brand-50' : 'border-ink-100 hover:border-ink-200',
              )}
            >
              <span className="text-2xl">{l.flag}</span>
              <span className="flex-1 font-semibold text-ink-900">{l.label}</span>
              <span
                className={cn(
                  'grid h-5 w-5 place-items-center rounded-full border-2',
                  sel === l.code ? 'border-brand-500 bg-brand-500' : 'border-ink-200',
                )}
              >
                {sel === l.code && <Check className="h-3 text-white" />}
              </span>
            </button>
          ))}
          <p className="pt-1 text-center text-xs text-ink-400">{t('lang.chooseSub')}</p>
          <button
            onClick={() => {
              localStorage.setItem('psf_lang', sel);
              localStorage.setItem('psf_lang_manual', '1');
              onDone();
            }}
            className="mt-2 w-full rounded-2xl bg-brand-600 py-3.5 font-semibold text-white transition hover:bg-[#0b6b59]"
          >
            {t('lang.continue')}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
