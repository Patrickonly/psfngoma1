import { createContext, useContext, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Monitor, Moon, Sun } from '../components/icons';

const ThemeCtx = createContext({ theme: 'system', resolved: 'light', setTheme: () => {} });

const systemDark = () => window.matchMedia?.('(prefers-color-scheme: dark)').matches;

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(() => {
    try {
      return localStorage.getItem('psf_theme') || 'system';
    } catch {
      return 'system';
    }
  });
  const [resolved, setResolved] = useState(theme === 'system' ? (systemDark() ? 'dark' : 'light') : theme);

  useEffect(() => {
    const apply = () => {
      const r = theme === 'system' ? (systemDark() ? 'dark' : 'light') : theme;
      setResolved(r);
      document.documentElement.classList.toggle('dark', r === 'dark');
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', r === 'dark' ? '#081120' : '#0b1f3a');
    };
    apply();
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    mq?.addEventListener?.('change', apply);
    return () => mq?.removeEventListener?.('change', apply);
  }, [theme]);

  const setTheme = (t) => {
    try {
      localStorage.setItem('psf_theme', t);
    } catch {
      /* ignore */
    }
    setThemeState(t);
  };
  return <ThemeCtx.Provider value={{ theme, resolved, setTheme }}>{children}</ThemeCtx.Provider>;
}

export const useTheme = () => useContext(ThemeCtx);

/** One-tap light/dark switch (long-press-free: cycles light → dark). */
export function ThemeToggle({ light }) {
  const { resolved, setTheme } = useTheme();
  const isDark = resolved === 'dark';
  return (
    <button
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Light mode' : 'Dark mode'}
      className={`relative grid h-10 w-10 place-items-center overflow-hidden rounded-xl transition ${light ? 'text-white/90 hover:bg-white/10' : 'text-ink-600 hover:bg-ink-100'}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={isDark ? 'moon' : 'sun'}
          initial={{ y: 18, rotate: -90, opacity: 0 }}
          animate={{ y: 0, rotate: 0, opacity: 1 }}
          exit={{ y: -18, rotate: 90, opacity: 0 }}
          transition={{ duration: 0.22 }}
        >
          {isDark ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}

/** Three-way picker used on the Settings page. */
export function ThemePicker({ labels }) {
  const { theme, setTheme } = useTheme();
  const opts = [
    ['light', Sun, labels.light],
    ['dark', Moon, labels.dark],
    ['system', Monitor, labels.system],
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {opts.map(([v, Icon, label]) => (
        <button
          key={v}
          onClick={() => setTheme(v)}
          className={`flex items-center gap-3 rounded-2xl border-2 p-4 text-left font-semibold transition ${theme === v ? 'border-brand-500 bg-brand-50' : 'border-ink-100 hover:border-ink-200'}`}
        >
          <span
            className={`grid h-10 w-10 place-items-center rounded-xl ${v === 'dark' ? 'bg-navy-900 text-sun-400' : v === 'light' ? 'bg-sun-100 text-sun-700' : 'bg-ink-100 text-ink-600'}`}
          >
            <Icon className="h-5 w-5" />
          </span>
          {label}
        </button>
      ))}
    </div>
  );
}
