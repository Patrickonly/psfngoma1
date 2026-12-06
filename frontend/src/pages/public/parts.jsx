import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown } from '../../components/icons';
import { cn } from '../../lib/format';

export const fadeUp = {
  hidden: { opacity: 0, y: 22 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } },
};
export const stagger = { show: { transition: { staggerChildren: 0.08 } } };

/** Reveal children when scrolled into view. */
export function Reveal({ children, className, delay = 0 }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.5, delay }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/** Solid-colour page header used by every inner public page. */
export function PageHero({ eyebrow, title, sub, icon: Icon, children }) {
  return (
    <section className="bg-navy-900 text-white">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20">
        <motion.div initial="hidden" animate="show" variants={stagger} className="max-w-3xl">
          {eyebrow && (
            <motion.p
              variants={fadeUp}
              className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-[.14em] text-sun-400"
            >
              {Icon && <Icon className="h-3.5" />} {eyebrow}
            </motion.p>
          )}
          <motion.h1 variants={fadeUp} className="mt-5 font-display text-4xl font-semibold leading-tight sm:text-5xl">
            {title}
          </motion.h1>
          {sub && (
            <motion.p variants={fadeUp} className="mt-4 text-lg leading-relaxed text-navy-200">
              {sub}
            </motion.p>
          )}
          {children && <motion.div variants={fadeUp}>{children}</motion.div>}
        </motion.div>
      </div>
    </section>
  );
}

export function SectionTitle({ eyebrow, title, sub, center }) {
  return (
    <Reveal className={cn('max-w-2xl', center && 'mx-auto text-center')}>
      {eyebrow && <p className="text-xs font-bold uppercase tracking-[.18em] text-brand-600">{eyebrow}</p>}
      <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink-900 sm:text-4xl">{title}</h2>
      {sub && <p className="mt-3 text-ink-500">{sub}</p>}
    </Reveal>
  );
}

export function FAQ({ items }) {
  const [open, setOpen] = useState(0);
  return (
    <div className="divide-y divide-ink-100 overflow-hidden rounded-2xl border border-ink-100 bg-surface">
      {items.map(([q, a], i) => (
        <div key={q}>
          <button
            onClick={() => setOpen(open === i ? -1 : i)}
            className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-semibold text-ink-900 hover:bg-ink-50"
          >
            {q}
            <ChevronDown className={cn('h-4 text-ink-400 transition', open === i && 'rotate-180')} />
          </button>
          <AnimatePresence initial={false}>
            {open === i && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <p className="px-5 pb-5 text-sm leading-relaxed text-ink-600">{a}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ))}
    </div>
  );
}

/** Payment method chips (text-based brand chips, no logos). */
export function PayChips({ className }) {
  return (
    <div className={cn('flex flex-wrap gap-2', className)}>
      <span className="inline-flex items-center gap-2 rounded-xl bg-[#ffcb05] px-3 py-2 text-xs font-extrabold text-navy-950">
        <i className="bi bi-phone" /> MTN MoMo
      </span>
      <span className="inline-flex items-center gap-2 rounded-xl bg-[#e40000] px-3 py-2 text-xs font-extrabold text-white">
        <i className="bi bi-phone" /> Airtel Money
      </span>
      <span className="inline-flex items-center gap-2 rounded-xl bg-[#1a1f71] px-3 py-2 text-xs font-extrabold text-white">
        <i className="bi bi-credit-card" /> Visa
      </span>
      <span className="inline-flex items-center gap-2 rounded-xl bg-[#252525] px-3 py-2 text-xs font-extrabold text-white">
        <i className="bi bi-credit-card-2-front" /> Mastercard
      </span>
    </div>
  );
}
