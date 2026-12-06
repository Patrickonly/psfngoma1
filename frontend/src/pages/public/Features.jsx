import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ClipboardList,
  FileBarChart,
  Fingerprint,
  Globe,
  Layers,
  Megaphone,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
  Bank,
  PersonBadge,
} from '../../components/icons';
import { PageHero, Reveal, SectionTitle } from './parts';

export default function Features() {
  const { t } = useTranslation();
  const list = (k) => (Array.isArray(t(k)) ? t(k) : []);
  const features = [
    {
      icon: Building2,
      color: 'bg-sky-600',
      title: t('landing.f1t'),
      desc: t('landing.f1d'),
      bullets: list('features.f1b'),
      to: '/how-it-works',
    },
    {
      icon: Wallet,
      color: 'bg-brand-600',
      title: t('landing.f2t'),
      desc: t('landing.f2d'),
      bullets: list('features.f2b'),
      to: '/membership',
    },
    {
      icon: Fingerprint,
      color: 'bg-violet-600',
      title: t('landing.f3t'),
      desc: t('landing.f3d'),
      bullets: list('features.f3b'),
      to: '/verify',
    },
    { icon: Megaphone, color: 'bg-sun-500', title: t('landing.f4t'), desc: t('landing.f4d'), bullets: list('features.f4b') },
    { icon: ClipboardList, color: 'bg-rose-600', title: t('landing.f5t'), desc: t('landing.f5d'), bullets: list('features.f5b') },
    { icon: Sparkles, color: 'bg-navy-700', title: t('landing.f6t'), desc: t('landing.f6d'), bullets: list('features.f6b') },
    { icon: FileBarChart, color: 'bg-teal-600', title: t('features.f7t'), desc: t('features.f7d'), bullets: list('features.f7b') },
    { icon: Globe, color: 'bg-indigo-600', title: t('features.f8t'), desc: t('features.f8d'), bullets: list('features.f8b') },
  ];
  const roles = [
    { icon: Users, t: t('features.owners'), d: t('features.ownersD') },
    { icon: Bank, t: t('features.leaders'), d: t('features.leadersD') },
    { icon: PersonBadge, t: t('features.districts'), d: t('features.districtsD') },
  ];
  return (
    <div>
      <PageHero eyebrow={t('pubnav.features')} icon={Layers} title={t('features.title')} sub={t('features.sub')} />

      <section className="py-16 sm:py-20">
        <div className="mx-auto grid max-w-7xl gap-5 px-4 sm:px-6 md:grid-cols-2">
          {features.map((f, i) => (
            <Reveal key={f.title} delay={(i % 2) * 0.06}>
              <article className="flex h-full flex-col gap-5 rounded-3xl border border-ink-100 bg-surface p-7 shadow-soft sm:flex-row">
                <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-white ${f.color}`}>
                  <f.icon className="h-7" />
                </span>
                <div className="flex-1">
                  <h3 className="text-xl font-bold text-ink-900">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-500">{f.desc}</p>
                  <ul className="mt-4 space-y-2">
                    {f.bullets.map((b) => (
                      <li key={b} className="flex items-start gap-2 text-sm text-ink-700">
                        <CheckCircle2 className="mt-0.5 h-4 text-brand-600" /> {b}
                      </li>
                    ))}
                  </ul>
                  {f.to && (
                    <Link to={f.to} className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-brand-600 hover:underline">
                      {t('home.learnMore')} <ArrowRight className="h-4" />
                    </Link>
                  )}
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="bg-surface py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionTitle title={t('features.forWho')} center />
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {roles.map((r, i) => (
              <Reveal key={r.t} delay={i * 0.08} className="rounded-3xl border border-ink-100 bg-ink-50 p-7 text-center">
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-navy-900 text-sun-400">
                  <r.icon className="h-6" />
                </span>
                <h3 className="mt-4 text-lg font-bold text-ink-900">{r.t}</h3>
                <p className="mt-1 text-sm text-ink-500">{r.d}</p>
              </Reveal>
            ))}
          </div>
          <Reveal className="mt-12 flex flex-col items-center justify-between gap-6 rounded-3xl bg-navy-900 p-8 text-white sm:flex-row sm:p-10">
            <div className="flex items-center gap-4">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/10 text-sun-400">
                <ShieldCheck className="h-6" />
              </span>
              <p className="max-w-xl text-lg font-semibold">{t('landing.notTax')}</p>
            </div>
            <Link
              to="/register"
              className="inline-flex shrink-0 items-center gap-2 rounded-2xl bg-sun-400 px-6 py-3.5 font-bold text-navy-950 hover:bg-sun-300"
            >
              {t('landing.cta')} <ArrowRight className="h-4" />
            </Link>
          </Reveal>
        </div>
      </section>
    </div>
  );
}
