import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { animate, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight,
  Award,
  BadgeCheck,
  Bell,
  Building2,
  CheckCircle2,
  Fingerprint,
  GraduationCap,
  Mail,
  ShieldCheck,
  Wallet,
} from '../../components/icons';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { num } from '../../lib/format';
import { fadeUp, PayChips, Reveal, SectionTitle, stagger } from './parts';

function Counter({ to }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    const c = animate(0, to, { duration: 1.4, ease: 'easeOut', onUpdate: (x) => setV(Math.round(x)) });
    return () => c.stop();
  }, [to]);
  return <>{num(v)}</>;
}

/** Product preview card (flat, solid colours). */
function HeroPreview() {
  const { t } = useTranslation();
  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.25, duration: 0.6 }}
      className="relative mx-auto w-full max-w-md"
    >
      <div className="rounded-3xl border border-white/10 bg-navy-800 p-3 shadow-2xl">
        <div className="rounded-2xl bg-surface p-5 text-ink-900">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-ink-400">{t('dashboard.contribution', { year: new Date().getFullYear() })}</p>
              <p className="mt-1 text-lg font-bold">Kibungo Agro Ltd</p>
            </div>
            <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700">{t('status.partial')}</span>
          </div>
          <div className="mt-5 flex items-center gap-5">
            <div className="relative h-24 w-24 shrink-0">
              <svg viewBox="0 0 100 100" className="-rotate-90">
                <circle cx="50" cy="50" r="42" strokeWidth="10" className="fill-none stroke-ink-100" />
                <motion.circle
                  cx="50"
                  cy="50"
                  r="42"
                  strokeWidth="10"
                  strokeLinecap="round"
                  className="fill-none stroke-brand-500"
                  strokeDasharray="264"
                  initial={{ strokeDashoffset: 264 }}
                  animate={{ strokeDashoffset: 264 * 0.35 }}
                  transition={{ delay: 0.7, duration: 1.3 }}
                />
              </svg>
              <div className="absolute inset-0 grid place-items-center text-lg font-bold">65%</div>
            </div>
            <div className="space-y-2 text-sm">
              <p>
                <span className="text-ink-400">{t('dashboard.paid')}</span>
                <br />
                <b>13,000 RWF</b>
              </p>
              <p>
                <span className="text-ink-400">{t('dashboard.remaining')}</span>
                <br />
                <b className="text-rose-600">7,000 RWF</b>
              </p>
            </div>
          </div>
          <div className="mt-5 grid grid-cols-3 gap-2 text-center text-[11px] font-bold">
            <span className="rounded-xl bg-[#ffcb05] py-2.5 text-navy-950">MTN MoMo</span>
            <span className="rounded-xl bg-[#e40000] py-2.5 text-white">Airtel</span>
            <span className="rounded-xl bg-navy-900 py-2.5 text-white">Card</span>
          </div>
        </div>
      </div>
      <motion.div
        className="absolute -bottom-6 -left-4 hidden items-center gap-3 rounded-2xl bg-surface px-4 py-3 shadow-lift sm:flex"
        animate={{ y: [0, -6, 0] }}
        transition={{ duration: 5, repeat: Infinity }}
      >
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-50 text-brand-600">
          <BadgeCheck className="h-5" />
        </span>
        <div>
          <p className="text-xs font-bold text-ink-900">{t('verify.authentic')}</p>
          <p className="text-[10px] text-ink-400">Polygon · SHA-256</p>
        </div>
      </motion.div>
      <motion.div
        className="absolute -right-3 -top-5 hidden items-center gap-2 rounded-2xl bg-sun-400 px-4 py-2.5 text-navy-950 shadow-lift sm:flex"
        animate={{ y: [0, 6, 0] }}
        transition={{ duration: 6, repeat: Infinity }}
      >
        <Bell className="h-4" />
        <p className="text-xs font-bold">{t('contrib.confirmed')}</p>
      </motion.div>
    </motion.div>
  );
}

export default function Home() {
  const { t } = useTranslation();
  const { meta } = useAuth();
  const [stats, setStats] = useState({ businesses: 0, certificates: 0, trainings: 0, sectors: 14 });
  useEffect(() => {
    api
      .get('/public/stats')
      .then((r) => setStats(r.data))
      .catch(() => {});
  }, []);

  const pillars = [
    { icon: Building2, t: t('home.p1t'), d: t('home.p1d'), to: '/features', color: 'bg-sky-600' },
    { icon: Wallet, t: t('home.p2t'), d: t('home.p2d'), to: '/membership', color: 'bg-brand-600' },
    { icon: Fingerprint, t: t('home.p3t'), d: t('home.p3d'), to: '/verify', color: 'bg-violet-600' },
  ];
  const steps = [t('landing.h1'), t('landing.h2'), t('landing.h3'), t('landing.h4')];

  return (
    <div>
      {/* HERO — solid navy */}
      <section className="bg-navy-900 text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-14 px-4 pb-20 pt-14 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:pb-28 lg:pt-20">
          <motion.div initial="hidden" animate="show" variants={stagger}>
            <motion.span
              variants={fadeUp}
              className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-navy-100"
            >
              <span className="h-2 w-2 rounded-full bg-brand-400" /> {t('landing.badge')}
            </motion.span>
            <motion.h1
              variants={fadeUp}
              className="mt-6 font-display text-[2.5rem] font-semibold leading-[1.06] tracking-tight sm:text-6xl"
            >
              {t('landing.title1')} <span className="text-sun-400">{t('landing.title2')}</span>
            </motion.h1>
            <motion.p variants={fadeUp} className="mt-6 max-w-xl text-base leading-relaxed text-navy-200 sm:text-lg">
              {t('landing.subtitle')}
            </motion.p>
            <motion.div variants={fadeUp} className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link
                to="/register"
                className="group inline-flex items-center justify-center gap-2 rounded-2xl bg-sun-400 px-7 py-4 font-bold text-navy-950 transition hover:bg-sun-300"
              >
                {t('landing.cta')} <ArrowRight className="h-5 transition group-hover:translate-x-1" />
              </Link>
              <Link
                to="/verify"
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/25 px-7 py-4 font-semibold text-white transition hover:bg-white/10"
              >
                <ShieldCheck className="h-5" /> {t('landing.ctaVerify')}
              </Link>
            </motion.div>
            <motion.div variants={fadeUp} className="mt-10">
              <p className="mb-3 text-xs font-semibold uppercase tracking-[.14em] text-navy-400">{t('home.payWith')}</p>
              <PayChips />
            </motion.div>
          </motion.div>
          <HeroPreview />
        </div>
      </section>

      {/* STATS STRIP */}
      <section className="border-b border-ink-100 bg-surface">
        <div className="mx-auto grid max-w-7xl grid-cols-2 divide-ink-100 px-4 sm:px-6 md:grid-cols-4 md:divide-x">
          {[
            [stats.businesses, t('landing.statBusinesses'), Building2],
            [stats.certificates, t('landing.statCertificates'), Award],
            [stats.trainings, t('landing.statTrainings'), GraduationCap],
            [stats.sectors, t('landing.statDistricts'), ShieldCheck],
          ].map(([v, l, I]) => (
            <div key={l} className="flex items-center gap-4 px-2 py-7 md:px-8">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600">
                <I className="h-6" />
              </span>
              <div>
                <p className="text-3xl font-extrabold text-ink-900">
                  <Counter to={Number(v)} />
                </p>
                <p className="text-sm text-ink-500">{l}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* PILLARS */}
      <section className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionTitle eyebrow="PSF Ngoma" title={t('home.pillarsTitle')} sub={t('home.pillarsSub')} center />
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {pillars.map((p, i) => (
              <Reveal key={p.t} delay={i * 0.08}>
                <Link
                  to={p.to}
                  className="group flex h-full flex-col rounded-3xl border border-ink-100 bg-surface p-7 shadow-soft transition hover:-translate-y-1 hover:border-brand-200 hover:shadow-lift"
                >
                  <span className={`grid h-12 w-12 place-items-center rounded-2xl text-white ${p.color}`}>
                    <p.icon className="h-6" />
                  </span>
                  <h3 className="mt-5 text-xl font-bold text-ink-900">{p.t}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-500">{p.d}</p>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-brand-600">
                    {t('home.learnMore')} <ArrowRight className="h-4 transition group-hover:translate-x-1" />
                  </span>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* HOW + LEVELS */}
      <section className="bg-surface py-20">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-2">
          <Reveal className="rounded-3xl bg-navy-900 p-8 text-white sm:p-10">
            <h2 className="font-display text-3xl font-semibold">{t('landing.howTitle')}</h2>
            <ol className="mt-8 space-y-5">
              {steps.map((s, i) => (
                <li key={s} className="flex items-center gap-4">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white/10 font-bold text-sun-400">{i + 1}</span>
                  <span className="text-lg font-semibold">{s}</span>
                  {i === steps.length - 1 && <CheckCircle2 className="ml-auto h-6 text-brand-400" />}
                </li>
              ))}
            </ol>
            <Link
              to="/how-it-works"
              className="mt-9 inline-flex items-center gap-2 rounded-2xl bg-brand-500 px-6 py-3.5 font-semibold text-white hover:bg-brand-400"
            >
              {t('home.seeHow')} <ArrowRight className="h-4" />
            </Link>
          </Reveal>
          <Reveal delay={0.1}>
            <h2 className="font-display text-3xl font-semibold text-ink-900 sm:text-4xl">{t('landing.levelsTitle')}</h2>
            <p className="mt-3 text-ink-500">{t('landing.levelsSub')}</p>
            <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(meta?.levels || []).map((l) => (
                <div key={l.level} className="rounded-2xl border border-ink-100 bg-ink-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-ink-400">
                    {t('common.level')} {l.level}
                  </p>
                  <p className="mt-1 text-lg font-bold text-ink-900">{num(l.amount)}</p>
                  <p className="text-xs text-ink-400">RWF</p>
                </div>
              ))}
            </div>
            <Link to="/membership" className="mt-6 inline-flex items-center gap-1.5 text-sm font-bold text-brand-600 hover:underline">
              {t('home.seeLevels')} <ArrowRight className="h-4" />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* VERIFY + CONTACT BANDS */}
      <section className="py-20">
        <div className="mx-auto grid max-w-7xl gap-5 px-4 sm:px-6 lg:grid-cols-[1.6fr_1fr]">
          <Reveal className="flex flex-col justify-between gap-8 rounded-3xl bg-brand-600 p-9 text-white sm:p-12">
            <div>
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/15">
                <Fingerprint className="h-6" />
              </span>
              <h2 className="mt-5 font-display text-3xl font-semibold sm:text-4xl">{t('landing.verifyTitle')}</h2>
              <p className="mt-3 max-w-lg text-white/85">{t('landing.verifySub')}</p>
            </div>
            <Link
              to="/verify"
              className="inline-flex w-fit items-center gap-2 rounded-2xl bg-white px-7 py-4 font-bold text-navy-900 hover:bg-sun-100"
            >
              <ShieldCheck className="h-5 text-brand-600" /> {t('landing.ctaVerify')}
            </Link>
          </Reveal>
          <Reveal delay={0.1} className="flex flex-col justify-between gap-8 rounded-3xl border border-ink-100 bg-surface p-9 sm:p-12">
            <div>
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-sun-100 text-sun-700">
                <Mail className="h-6" />
              </span>
              <h2 className="mt-5 font-display text-3xl font-semibold text-ink-900">{t('home.faqTitle')}</h2>
              <p className="mt-3 text-ink-500">{t('home.faqSub')}</p>
            </div>
            <Link
              to="/contact"
              className="inline-flex w-fit items-center gap-2 rounded-2xl bg-navy-900 px-7 py-4 font-bold text-white hover:bg-navy-800"
            >
              {t('home.contactUs')} <ArrowRight className="h-4" />
            </Link>
          </Reveal>
        </div>
      </section>
    </div>
  );
}
