import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, CalendarDays, CashStack, FileText, ShieldCheck, Wallet } from '../../components/icons';
import { useAuth } from '../../context/AuthContext';
import { cn, num } from '../../lib/format';
import { FAQ, PageHero, PayChips, Reveal, SectionTitle } from './parts';

export default function Membership() {
  const { t, i18n } = useTranslation();
  const { meta } = useAuth();
  const locale = i18n.language === 'fr' ? 'fr-FR' : 'en-GB';
  const months = Array.from({ length: 12 }, (_, m) =>
    new Date(2026, m, 1).toLocaleString(i18n.language === 'rw' ? 'en-GB' : locale, { month: 'short' }),
  );
  const now = new Date().getMonth();
  return (
    <div>
      <PageHero eyebrow={t('pubnav.membership')} icon={Wallet} title={t('mem.title')} sub={t('mem.sub')} />

      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionTitle title={t('landing.levelsTitle')} sub={t('landing.levelsSub')} />
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(meta?.levels || []).map((l, i) => (
              <Reveal key={l.level} delay={i * 0.03} className="rounded-2xl border border-ink-100 bg-surface p-5 shadow-soft">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-ink-400">
                    {t('mem.level')} {l.level}
                  </span>
                  <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-sm font-bold text-brand-700">{l.level}</span>
                </div>
                <p className="mt-3 text-2xl font-extrabold text-ink-900">{num(l.amount)}</p>
                <p className="text-xs text-ink-400">RWF {t('mem.perYear')}</p>
              </Reveal>
            ))}
          </div>

          <Reveal className="mt-12 rounded-3xl border border-ink-100 bg-surface p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-navy-900 text-sun-400">
                <CalendarDays className="h-5" />
              </span>
              <div>
                <h3 className="text-lg font-bold text-ink-900">{t('mem.windowTitle')}</h3>
                <p className="text-sm text-ink-500">{t('mem.windowSub')}</p>
              </div>
            </div>
            <div className="mt-6 grid grid-cols-6 gap-1.5 sm:grid-cols-12">
              {months.map((m, i) => (
                <div
                  key={m}
                  className={cn(
                    'rounded-xl py-3 text-center text-xs font-bold',
                    i < 5 ? 'bg-brand-600 text-white' : 'bg-ink-100 text-ink-400',
                    i === now && 'ring-2 ring-sun-400 ring-offset-2 ring-offset-surface',
                  )}
                >
                  {m}
                </div>
              ))}
            </div>
            <div className="mt-4 flex gap-4 text-xs font-semibold text-ink-500">
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded bg-brand-600" /> {t('mem.open')}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded bg-ink-100" /> {t('mem.closed')}
              </span>
            </div>
          </Reveal>

          <div className="mt-6 grid gap-5 md:grid-cols-3">
            {[
              [CashStack, 'bg-sun-500', t('mem.partialTitle'), t('mem.partialD')],
              [ShieldCheck, 'bg-brand-600', t('mem.methodsTitle'), t('mem.methodsD')],
              [FileText, 'bg-sky-600', t('mem.docsTitle'), t('mem.docsD')],
            ].map(([I, c, title, d], i) => (
              <Reveal key={title} delay={i * 0.06} className="rounded-3xl border border-ink-100 bg-surface p-6">
                <span className={`grid h-11 w-11 place-items-center rounded-2xl text-white ${c}`}>
                  <I className="h-5" />
                </span>
                <h3 className="mt-4 font-bold text-ink-900">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-ink-500">{d}</p>
                {i === 1 && <PayChips className="mt-4" />}
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-surface py-16 sm:py-20">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <SectionTitle title={t('mem.faqTitle')} sub={t('landing.notTax')} />
            <Link
              to="/register"
              className="mt-8 inline-flex items-center gap-2 rounded-2xl bg-brand-600 px-6 py-3.5 font-bold text-white hover:bg-[#0b6b59]"
            >
              {t('landing.cta')} <ArrowRight className="h-4" />
            </Link>
          </div>
          <FAQ items={[1, 2, 3, 4, 5].map((n) => [t(`mem.q${n}`), t(`mem.a${n}`)])} />
        </div>
      </section>
    </div>
  );
}
