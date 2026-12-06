import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Building2, Home, Layers, LogIn, Mail, MapPin, Menu, Phone, ShieldCheck, UserPlus, Wallet, X, Diagram } from '../components/icons';
import { LanguageSwitcher, Logo } from '../components/Brand';
import { ThemeToggle } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useGuide } from '../components/GuideChooser';
import { cn } from '../lib/format';

export const PUBLIC_LINKS = [
  { to: '/', key: 'home', icon: Home },
  { to: '/features', key: 'features', icon: Layers },
  { to: '/how-it-works', key: 'how', icon: Diagram },
  { to: '/membership', key: 'membership', icon: Wallet },
  { to: '/verify', key: 'verify', icon: ShieldCheck },
  { to: '/contact', key: 'contact', icon: Mail },
];

export default function PublicLayout() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { openGuide } = useGuide();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => {
    setOpen(false);
    window.scrollTo({ top: 0 });
  }, [loc.pathname]);

  return (
    <div className="flex min-h-screen flex-col bg-ink-50">
      {/* Fixed header */}
      <header className="fixed inset-x-0 top-0 z-40 border-b border-ink-100 bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6 lg:h-[72px]">
          <Link to="/" aria-label="PSF Ngoma home">
            <Logo />
          </Link>
          <nav className="ml-2 hidden items-center gap-0.5 whitespace-nowrap min-[1280px]:flex xl:ml-2 xl:gap-1">
            {PUBLIC_LINKS.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'relative whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-semibold transition xl:px-2.5',
                    isActive ? 'text-brand-600' : 'text-ink-600 hover:bg-ink-50 hover:text-ink-900',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {t(`pubnav.${l.key}`)}
                    {isActive && <motion.span layoutId="pubnav" className="absolute inset-x-3 -bottom-[17px] h-0.5 rounded bg-brand-600" />}
                  </>
                )}
              </NavLink>
            ))}
            <button
              onClick={openGuide}
              title={t('pubnav.guide')}
              className="flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-semibold text-ink-600 transition hover:bg-ink-50 hover:text-ink-900 xl:px-3"
            >
              <i className="bi bi-journal-bookmark" /> <span className="hidden xl:inline">{t('pubnav.guide')}</span>
            </button>
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <LanguageSwitcher compact />
            <ThemeToggle />
            {user ? (
              <Link
                to="/app"
                className="ml-1 hidden rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#0b6b59] min-[1280px]:inline-flex"
              >
                {t('nav.dashboard')}
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="ml-1 hidden items-center gap-2 whitespace-nowrap rounded-xl px-2.5 py-2.5 text-sm font-semibold text-ink-700 transition hover:bg-ink-50 min-[1280px]:inline-flex"
                >
                  <LogIn className="h-4" /> {t('nav.login')}
                </Link>
                <Link
                  to="/register"
                  className="hidden items-center gap-2 whitespace-nowrap rounded-xl bg-brand-600 px-3 py-2.5 text-sm font-bold text-white transition hover:bg-[#0b6b59] min-[1280px]:inline-flex"
                >
                  <UserPlus className="h-4" /> {t('nav.registerShort')}
                </Link>
              </>
            )}
            <button
              onClick={() => setOpen(true)}
              className="grid h-10 w-10 place-items-center rounded-xl text-ink-800 hover:bg-ink-100 min-[1280px]:hidden"
              aria-label="Menu"
            >
              <Menu className="h-6" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile menu — bottom sheet like a native app */}
      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-navy-950/60" onClick={() => setOpen(false)} />
            <motion.div
              className="pb-safe absolute inset-x-0 bottom-0 rounded-t-3xl bg-surface p-4 shadow-2xl"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 320 }}
            >
              <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-ink-200" />
              <div className="mb-2 flex items-center justify-between px-2">
                <Logo />
                <button
                  onClick={() => setOpen(false)}
                  className="grid h-10 w-10 place-items-center rounded-xl hover:bg-ink-100"
                  aria-label="Close"
                >
                  <X className="h-5" />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2 py-2">
                {PUBLIC_LINKS.map((l) => (
                  <NavLink
                    key={l.to}
                    to={l.to}
                    end={l.to === '/'}
                    className={({ isActive }) =>
                      cn(
                        'flex flex-col items-center gap-2 rounded-2xl border p-3 text-center text-xs font-semibold transition',
                        isActive ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-ink-100 text-ink-700',
                      )
                    }
                  >
                    <l.icon className="h-6" />
                    {t(`pubnav.${l.key}`)}
                  </NavLink>
                ))}
              </div>
              <button
                onClick={() => {
                  setOpen(false);
                  openGuide();
                }}
                className="mb-2 flex w-full items-center justify-center gap-2 rounded-2xl border border-ink-100 py-3 text-sm font-semibold text-ink-700"
              >
                <i className="bi bi-journal-bookmark text-lg text-brand-600" /> {t('pubnav.guide')}
              </button>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {user ? (
                  <Link to="/app" className="col-span-2 rounded-2xl bg-brand-600 py-3.5 text-center font-bold text-white">
                    {t('nav.dashboard')}
                  </Link>
                ) : (
                  <>
                    <Link to="/login" className="flex items-center justify-center gap-2 rounded-2xl border border-ink-200 py-3.5 text-center font-semibold text-ink-800">
                      <LogIn className="h-4" /> {t('nav.login')}
                    </Link>
                    <Link to="/register" className="flex items-center justify-center gap-2 rounded-2xl bg-brand-600 py-3.5 text-center font-bold text-white">
                      <UserPlus className="h-4" /> {t('nav.registerShort')}
                    </Link>
                  </>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="flex-1 pt-16 lg:pt-[72px]">
        <Outlet />
      </main>

      <footer className="bg-navy-950 text-navy-300">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <Logo light />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-navy-400">
              {t('auth.sidePanelTitle')}. {t('auth.sidePanelSub')}
            </p>
            <Link
              to="/register"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-sun-400 px-4 py-2.5 text-sm font-bold text-navy-950 hover:bg-sun-300"
            >
              {t('landing.cta')} <ArrowRight className="h-4" />
            </Link>
          </div>
          <div>
            <p className="mb-3 text-sm font-semibold text-white">{t('foot.product')}</p>
            <ul className="space-y-2 text-sm">
              {PUBLIC_LINKS.slice(1, 5).map((l) => (
                <li key={l.to}>
                  <Link to={l.to} className="hover:text-white">
                    {t(`pubnav.${l.key}`)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="mb-3 text-sm font-semibold text-white">{t('foot.support')}</p>
            <ul className="space-y-2 text-sm">
              <li>
                <button onClick={openGuide} className="hover:text-white">
                  {t('pubnav.guide')}
                </button>
              </li>
              <li>
                <Link to="/contact" className="hover:text-white">
                  {t('pubnav.contact')}
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-white">
                  {t('nav.login')}
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-white">
                  {t('nav.register')}
                </Link>
              </li>
              <li>
                <Link to="/forgot-password" className="hover:text-white">
                  {t('auth.forgot')}
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="mb-3 text-sm font-semibold text-white">Contact</p>
            <ul className="space-y-2.5 text-sm">
              <li className="flex items-center gap-2">
                <MapPin className="h-4" /> {import.meta.env.VITE_SUPPORT_ADDRESS || 'Kibungo, Ngoma District, Eastern Province'}
              </li>
              {import.meta.env.VITE_SUPPORT_PHONE && (
                <li className="flex items-center gap-2">
                  <Phone className="h-4" /> {import.meta.env.VITE_SUPPORT_PHONE}
                </li>
              )}
              {import.meta.env.VITE_SUPPORT_EMAIL && (
                <li className="flex items-center gap-2">
                  <Mail className="h-4" /> {import.meta.env.VITE_SUPPORT_EMAIL}
                </li>
              )}
              <li className="flex items-center gap-2">
                <Building2 className="h-4" /> {t('contact.hours')}
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 text-xs text-navy-400 sm:flex-row sm:justify-between sm:px-6">
            <span>
              © {new Date().getFullYear()} {t('landing.footer')} · {t('foot.rights')}
            </span>
            <span>{t('landing.notTax')}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
