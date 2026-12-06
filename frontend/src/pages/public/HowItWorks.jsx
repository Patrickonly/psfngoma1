import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Diagram, Lock, Smartphone, ShieldCheck, Receipt, RefreshCw } from '../../components/icons';
import { Segmented } from '../../components/ui';
import { PageHero, Reveal, SectionTitle } from './parts';

export default function HowItWorks() {
  const { t } = useTranslation();
  const [tab, setTab] = useState('owner');
  const flows = {
    owner: ['o1', 'o2', 'o3', 'o4', 'o5', 'o6'],
    staff: ['s1', 's2', 's3', 's4', 's5'],
    verify: ['v1', 'v2', 'v3'],
  };
  const pay = [
    [Smartphone, t('how.pay1')],
    [Lock, t('how.pay2')],
    [RefreshCw, t('how.pay3')],
    [Receipt, t('how.pay4')],
  ];
  return (
    <div>
      <PageHero eyebrow={t('pubnav.how')} icon={Diagram} title={t('how.title')} sub={t('how.sub')} />

      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="flex justify-center">
            <Segmented
              value={tab}
              onChange={setTab}
              options={[
                { value: 'owner', label: t('how.tabOwner') },
                { value: 'staff', label: t('how.tabStaff') },
                { value: 'verify', label: t('how.tabVerify') },
              ]}
            />
          </div>
          <AnimatePresence mode="wait">
            <motion.ol
              key={tab}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="relative mt-10 space-y-4 before:absolute before:bottom-6 before:left-[27px] before:top-6 before:w-0.5 before:bg-ink-100"
            >
              {flows[tab].map((k, i) => (
                <motion.li
                  key={k}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.06 }}
                  className="relative flex gap-5"
                >
                  <span className="z-10 grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-navy-900 text-lg font-extrabold text-sun-400 ring-4 ring-ink-50">
                    {i + 1}
                  </span>
                  <div className="flex-1 rounded-2xl border border-ink-100 bg-surface p-5 shadow-soft">
                    <h3 className="font-bold text-ink-900">{t(`how.${k}t`)}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-ink-500">{t(`how.${k}d`)}</p>
                  </div>
                </motion.li>
              ))}
            </motion.ol>
          </AnimatePresence>
        </div>
      </section>

      <section className="bg-surface py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionTitle title={t('how.payTitle')} center />
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {pay.map(([I, label], i) => (
              <Reveal key={label} delay={i * 0.07} className="relative rounded-3xl border border-ink-100 bg-ink-50 p-6">
                <span className="text-xs font-bold text-ink-400">0{i + 1}</span>
                <span className="mt-3 grid h-12 w-12 place-items-center rounded-2xl bg-brand-600 text-white">
                  <I className="h-6" />
                </span>
                <p className="mt-4 font-semibold text-ink-900">{label}</p>
              </Reveal>
            ))}
          </div>
          <Reveal className="mt-8 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
            <ShieldCheck className="h-5 shrink-0" /> {t('how.secureNote')}
          </Reveal>
          <div className="mt-10 flex justify-center">
            <Link
              to="/register"
              className="inline-flex items-center gap-2 rounded-2xl bg-brand-600 px-7 py-4 font-bold text-white hover:bg-[#0b6b59]"
            >
              {t('landing.cta')} <ArrowRight className="h-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
