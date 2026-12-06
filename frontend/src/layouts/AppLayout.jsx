import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  Award,
  Bell,
  Building2,
  CalendarDays,
  ClipboardList,
  CreditCard,
  FileBarChart,
  GraduationCap,
  Home,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessagesSquare,
  MoreHorizontal,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  UserCog,
  Wallet,
  X,
  Envelope,
  ChevronDown,
  User,
} from '../components/icons';
import { LanguageSwitcher, Logo } from '../components/Brand';
import GlobalSearch from '../components/GlobalSearch';
import { useGuide } from '../components/GuideChooser';
import { ThemeToggle } from '../context/ThemeContext';
import { useAuth, STAFF } from '../context/AuthContext';
import { api } from '../lib/api';
import { cn, initials, timeAgo } from '../lib/format';

const MANAGERS = ['admin', 'president', 'coordinator'];

export function useNav() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const owner = user?.role === 'business_owner';
  const items = [
    { to: '/app', label: t('nav.dashboard'), icon: <LayoutDashboard />, group: 'main' },
    { to: '/app/businesses', label: owner ? t('nav.myBusiness') : t('nav.directory'), icon: <Building2 />, group: 'main' },
    { to: '/app/contributions', label: t('nav.contributions'), icon: <Wallet />, group: 'main' },
    { to: '/app/payments', label: t('nav.payments'), icon: <CreditCard />, group: 'main', roles: STAFF },
    { to: '/app/announcements', label: t('nav.announcements'), icon: <Megaphone />, group: 'engage' },
    { to: '/app/events', label: t('nav.events'), icon: <CalendarDays />, group: 'engage' },
    { to: '/app/discussions', label: t('nav.discussions'), icon: <MessagesSquare />, group: 'engage' },
    { to: '/app/complaints', label: t('nav.complaints'), icon: <ClipboardList />, group: 'engage' },
    { to: '/app/trainings', label: t('nav.trainings'), icon: <GraduationCap />, group: 'grow' },
    { to: '/app/certificates', label: t('nav.certificates'), icon: <Award />, group: 'grow' },
    { to: '/app/opportunities', label: t('nav.opportunities'), icon: <Sparkles />, group: 'grow' },
    { to: '/app/reports', label: t('nav.reports'), icon: <FileBarChart />, group: 'admin', roles: STAFF },
    { to: '/app/users', label: t('nav.users'), icon: <UserCog />, group: 'admin', roles: MANAGERS },
    { to: '/app/messages', label: t('nav.messages'), icon: <Envelope />, group: 'admin', roles: MANAGERS },
    { to: '/app/audit', label: t('nav.audit'), icon: <ScrollText />, group: 'admin', roles: MANAGERS },
    { to: '/app/settings', label: t('nav.settings'), icon: <Settings />, group: 'admin' },
  ];
  return items.filter((i) => !i.roles || (user && i.roles.includes(user.role)));
}

/** Title for the current route (mobile app bar + desktop header). */
function usePageTitle(items) {
  const { pathname } = useLocation();
  const { t } = useTranslation();
  const exact = items.find((i) => i.to === pathname);
  if (exact) return { title: exact.label, sub: false };
  const parent = [...items].sort((a, b) => b.to.length - a.to.length).find((i) => i.to !== '/app' && pathname.startsWith(i.to));
  if (pathname.endsWith('/new')) return { title: t('business.register'), sub: true, back: parent?.to };
  return { title: parent?.label || 'PSF Ngoma', sub: true, back: parent?.to || '/app' };
}

function SideNav({ onNavigate }) {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const items = useNav();
  const groups = [
    ['main', t('nav.groupMain')],
    ['engage', t('nav.groupEngage')],
    ['grow', t('nav.groupGrow')],
    ['admin', t('nav.groupAdmin')],
  ];
  return (
    <div className="flex h-full flex-col bg-navy-900 text-navy-200">
      <div className="flex h-16 shrink-0 items-center border-b border-white/10 px-5">
        <Link to="/app" onClick={onNavigate}>
          <Logo light />
        </Link>
      </div>
      <nav className="scroll-thin flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {groups.map(([g, label]) => {
          const list = items.filter((i) => i.group === g);
          if (!list.length) return null;
          return (
            <div key={g}>
              <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-[.16em] text-navy-400">{label}</p>
              <div className="space-y-0.5">
                {list.map((i) => (
                  <NavLink
                    key={i.to}
                    to={i.to}
                    end={i.to === '/app'}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        'relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
                        isActive ? 'text-white' : 'text-navy-300 hover:bg-white/5 hover:text-white',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && (
                          <motion.span
                            layoutId="nav-active"
                            className="absolute inset-0 rounded-xl bg-brand-600"
                            transition={{ type: 'spring', damping: 30, stiffness: 380 }}
                          />
                        )}
                        <span className="relative [&>i]:text-[17px]">{i.icon}</span>
                        <span className="relative">{i.label}</span>
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          );
        })}
      </nav>
      <div className="shrink-0 border-t border-white/10 p-3">
        <GuideButton onNavigate={onNavigate} />
        <div className="flex items-center gap-3 rounded-xl bg-white/5 p-2.5">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-sun-400 text-sm font-bold text-navy-900">
            {initials(user?.full_name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">{user?.full_name}</p>
            <p className="truncate text-xs text-navy-400">{t(`roles.${user?.role}`)}</p>
          </div>
          <button
            onClick={logout}
            title={t('common.logout')}
            className="grid h-9 w-9 place-items-center rounded-lg text-navy-300 hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

function HelpButton() {
  const { t } = useTranslation();
  const { openGuide } = useGuide();
  return (
    <button
      onClick={openGuide}
      title={t('guideUi.help')}
      aria-label={t('guideUi.help')}
      className="hidden h-10 w-10 place-items-center rounded-xl text-ink-600 transition hover:bg-ink-100 sm:grid"
    >
      <i className="bi bi-question-circle text-[19px]" />
    </button>
  );
}

function GuideButton({ onNavigate }) {
  const { t } = useTranslation();
  const { openGuide } = useGuide();
  return (
    <button
      onClick={() => {
        onNavigate?.();
        openGuide();
      }}
      className="mb-2 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-navy-200 transition hover:bg-white/5 hover:text-white"
    >
      <i className="bi bi-journal-bookmark text-[17px] text-sun-400" /> {t('guideUi.help')}
    </button>
  );
}

function NotificationBell() {
  const { t } = useTranslation();
  const { unread, setUnread } = useAuth();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const ref = useRef(null);
  const nav = useNavigate();
  useEffect(() => {
    if (open)
      api
        .get('/notifications')
        .then((r) => setItems(r.data))
        .catch(() => {});
  }, [open]);
  useEffect(() => {
    const h = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  const readAll = async () => {
    await api.post('/notifications/read-all');
    setUnread(0);
    setItems((x) => x.map((n) => ({ ...n, is_read: 1 })));
  };
  const openItem = async (n) => {
    if (!n.is_read) {
      api.post(`/notifications/${n.id}/read`);
      setUnread(Math.max(0, unread - 1));
    }
    setOpen(false);
    if (n.link) nav(n.link);
  };
  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative grid h-10 w-10 place-items-center rounded-xl text-ink-600 transition hover:bg-ink-100"
        aria-label={t('nav.notifications')}
      >
        <Bell className="h-5" />
        {unread > 0 && (
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white ring-2 ring-surface"
          >
            {unread > 9 ? '9+' : unread}
          </motion.span>
        )}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="fixed inset-x-3 top-16 z-50 overflow-hidden rounded-2xl border border-ink-100 bg-surface shadow-lift sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-96"
          >
            <div className="flex items-center justify-between border-b border-ink-100 px-4 py-3">
              <p className="font-semibold text-ink-900">{t('nav.notifications')}</p>
              <button onClick={readAll} className="text-xs font-semibold text-brand-600 hover:underline">
                {t('nav.markAllRead')}
              </button>
            </div>
            <div className="max-h-[60vh] overflow-y-auto">
              {items.length === 0 && <p className="px-4 py-10 text-center text-sm text-ink-400">{t('common.noData')}</p>}
              {items.map((n) => (
                <button
                  key={n.id}
                  onClick={() => openItem(n)}
                  className={cn(
                    'flex w-full gap-3 border-b border-ink-50 px-4 py-3 text-left transition hover:bg-ink-50',
                    !n.is_read && 'bg-brand-50/50',
                  )}
                >
                  <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.is_read ? 'bg-transparent' : 'bg-brand-500')} />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-ink-800">{n.title}</span>
                    {n.body && <span className="mt-0.5 line-clamp-2 block text-xs text-ink-500">{n.body}</span>}
                    <span className="mt-1 block text-[11px] text-ink-400">{timeAgo(n.created_at)}</span>
                  </span>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function UserMenu() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const { openGuide } = useGuide();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const h = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-xl py-1 pl-1 pr-2 transition hover:bg-ink-100">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-sun-400 text-xs font-bold text-navy-900">
          {initials(user?.full_name)}
        </span>
        <span className="hidden text-left xl:block">
          <span className="block max-w-[140px] truncate text-sm font-semibold leading-tight text-ink-900">{user?.full_name}</span>
          <span className="block text-[11px] text-ink-400">{t(`roles.${user?.role}`)}</span>
        </span>
        <ChevronDown className="h-3 text-ink-400" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="absolute right-0 z-50 mt-2 w-60 overflow-hidden rounded-2xl border border-ink-100 bg-surface p-1.5 shadow-lift"
          >
            <div className="px-3 py-2.5">
              <p className="truncate text-sm font-bold text-ink-900">{user?.full_name}</p>
              <p className="truncate text-xs text-ink-400">{user?.email || user?.phone}</p>
            </div>
            <Link
              to="/app/settings"
              onClick={() => setOpen(false)}
              className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-ink-700 hover:bg-ink-50"
            >
              <User className="h-4" /> {t('settings.profile')}
            </Link>
            <button
              onClick={() => {
                setOpen(false);
                openGuide();
              }}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-ink-700 hover:bg-ink-50"
            >
              <i className="bi bi-journal-bookmark text-base" /> {t('pubnav.guide')}
            </button>
            <Link
              to="/"
              onClick={() => setOpen(false)}
              className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-ink-700 hover:bg-ink-50"
            >
              <Home className="h-4" /> {t('pubnav.home')}
            </Link>
            <button onClick={logout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-rose-600 hover:bg-rose-50">
              <LogOut className="h-4" /> {t('common.logout')}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function BottomNav({ onMore }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const owner = user?.role === 'business_owner';
  const items = [
    { to: '/app', icon: <LayoutDashboard />, label: t('nav.dashboard') },
    { to: '/app/contributions', icon: <Wallet />, label: t('nav.contributions') },
    owner
      ? { to: '/app/trainings', icon: <GraduationCap />, label: t('nav.trainings') }
      : { to: '/app/businesses', icon: <Building2 />, label: t('nav.businesses') },
    { to: '/app/announcements', icon: <Megaphone />, label: t('nav.announcements') },
  ];
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-ink-100 bg-surface lg:hidden">
      <div className="grid grid-cols-5">
        {items.map((i) => (
          <NavLink
            key={i.to}
            to={i.to}
            end={i.to === '/app'}
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center gap-0.5 pb-1 pt-2 text-[10px] font-semibold transition active:scale-95',
                isActive ? 'text-brand-600' : 'text-ink-400',
              )
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={cn('grid h-8 w-14 place-items-center rounded-full transition [&>i]:text-[19px]', isActive && 'bg-brand-50')}
                >
                  {i.icon}
                </span>
                <span className="max-w-[72px] truncate">{i.label}</span>
              </>
            )}
          </NavLink>
        ))}
        <button
          onClick={onMore}
          className="flex flex-col items-center gap-0.5 pb-1 pt-2 text-[10px] font-semibold text-ink-400 active:scale-95"
        >
          <span className="grid h-8 w-14 place-items-center">
            <MoreHorizontal className="h-5" />
          </span>
          {t('nav.more')}
        </button>
      </div>
    </nav>
  );
}

export default function AppLayout() {
  const [drawer, setDrawer] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const loc = useLocation();
  const nav = useNavigate();
  const { user } = useAuth();
  const { t } = useTranslation();
  const items = useNav();
  const page = usePageTitle(items);
  useEffect(() => {
    setDrawer(false);
    setSearchOpen(false);
    window.scrollTo({ top: 0 });
  }, [loc.pathname]);
  const searchItems = useMemo(() => items, [items]);

  return (
    <div className="min-h-screen bg-ink-50">
      {/* Fixed sidebar (desktop) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] lg:block">
        <SideNav />
      </aside>

      {/* Drawer (mobile "More") */}
      <AnimatePresence>
        {drawer && (
          <motion.div className="fixed inset-0 z-50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-navy-950/60" onClick={() => setDrawer(false)} />
            <motion.div
              className="absolute inset-y-0 left-0 w-[84%] max-w-[300px]"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            >
              <SideNav onNavigate={() => setDrawer(false)} />
              <button
                onClick={() => setDrawer(false)}
                className="absolute -right-12 top-3 grid h-10 w-10 place-items-center rounded-full bg-white/15 text-white"
                aria-label="Close"
              >
                <X className="h-5" />
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Fixed header */}
      <header
        className="fixed inset-x-0 top-0 z-30 border-b border-ink-100 bg-surface lg:left-[264px]"
        style={{ paddingTop: 'env(safe-area-inset-top)' }}
      >
        <div className="flex h-14 items-center gap-2 px-2 sm:px-4 lg:h-16 lg:gap-4 lg:px-6">
          {/* Mobile app bar: back or menu + page title */}
          <div className="flex min-w-0 flex-1 items-center gap-1 md:hidden">
            {page.sub ? (
              <button
                onClick={() => (window.history.length > 1 ? nav(-1) : nav(page.back || '/app'))}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-ink-800 active:bg-ink-100"
                aria-label="Back"
              >
                <ArrowLeft className="h-5" />
              </button>
            ) : (
              <button
                onClick={() => setDrawer(true)}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-ink-800 active:bg-ink-100"
                aria-label="Menu"
              >
                <Menu className="h-5" />
              </button>
            )}
            <h1 className="truncate text-[17px] font-bold text-ink-900">{page.title}</h1>
          </div>
          {/* Tablet: menu button */}
          <button
            onClick={() => setDrawer(true)}
            className="hidden h-10 w-10 place-items-center rounded-xl text-ink-700 hover:bg-ink-100 md:grid lg:hidden"
            aria-label="Menu"
          >
            <Menu className="h-5" />
          </button>
          {/* Desktop/tablet search */}
          <GlobalSearch navItems={searchItems} mobileOpen={searchOpen} onMobileClose={() => setSearchOpen(false)} />
          <div className="ml-auto flex shrink-0 items-center gap-0.5 sm:gap-1">
            <button
              onClick={() => setSearchOpen(true)}
              className="grid h-10 w-10 place-items-center rounded-xl text-ink-600 active:bg-ink-100 md:hidden"
              aria-label={t('search.short')}
            >
              <Search className="h-5" />
            </button>
            {user && STAFF.includes(user.role) && (
              <span className="mr-1 hidden items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 2xl:inline-flex">
                <ShieldCheck className="h-3.5" /> {t(`roles.${user.role}`)}
              </span>
            )}
            <div className="hidden sm:block">
              <LanguageSwitcher compact />
            </div>
            <ThemeToggle />
            <HelpButton />
            <NotificationBell />
            <div className="hidden md:block">
              <UserMenu />
            </div>
          </div>
        </div>
      </header>

      {/* Content */}
      <div className="lg:pl-[264px]">
        <main className="mx-auto max-w-[1400px] px-4 pb-28 pt-[72px] sm:px-6 lg:px-8 lg:pb-20 lg:pt-[88px]">
          <AnimatePresence mode="wait">
            <motion.div
              key={loc.pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Fixed footer (desktop) */}
      <footer className="fixed bottom-0 left-[264px] right-0 z-20 hidden h-10 items-center justify-between border-t border-ink-100 bg-surface px-6 text-xs text-ink-400 lg:flex">
        <span>
          © {new Date().getFullYear()} PSF Ngoma · {t('landing.footer')}
        </span>
        <span className="flex items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-brand-500" /> {t('foot.status')}
          </span>
          <Link to="/contact" className="hover:text-ink-700">
            {t('foot.help')}
          </Link>
          <span>{t('foot.version')} 2.1</span>
        </span>
      </footer>

      <BottomNav onMore={() => setDrawer(true)} />
    </div>
  );
}
