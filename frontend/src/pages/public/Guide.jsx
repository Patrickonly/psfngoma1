import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Download,
  Lightbulb,
  Mail,
  Printer,
  Search,
  X,
  Layers,
} from '../../components/icons';
import { Icon } from '../../components/icons';
import { api, API_URL, downloadFile } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { cn } from '../../lib/format';
import { FAQ } from './parts';

const LANGS = [
  { code: 'rw', short: 'RW', flag: '🇷🇼' },
  { code: 'en', short: 'EN', flag: '🇬🇧' },
  { code: 'fr', short: 'FR', flag: '🇫🇷' },
];
const audColor = {
  all: 'bg-brand-50 text-brand-700',
  owner: 'bg-sky-50 text-sky-700',
  staff: 'bg-violet-50 text-violet-700',
  public: 'bg-amber-50 text-amber-700',
};

function Chapter({ s, n, L, onZoom }) {
  const aud = { all: L.forAll, owner: L.forOwners, staff: L.forStaff, public: L.forPublic }[s.audience];
  return (
    <section
      id={s.id}
      className="scroll-mt-28 rounded-3xl border border-ink-100 bg-surface p-6 shadow-soft sm:p-8 print:break-before-page print:border-0 print:shadow-none"
    >
      <div className="flex items-start gap-4">
        <span
          className={cn(
            'grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-lg font-extrabold text-white',
            s.audience === 'staff' ? 'bg-navy-900' : 'bg-brand-600',
          )}
        >
          {String(n).padStart(2, '0')}
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider">
            <span className="text-ink-400">
              {L.chapter} {n}
            </span>
            <span className={cn('rounded-full px-2 py-0.5 normal-case tracking-normal', audColor[s.audience])}>
              {L.audience}: {aud}
            </span>
          </div>
          <h2 className="mt-1 font-display text-2xl font-semibold text-ink-900 sm:text-[1.7rem]">{s.title}</h2>
        </div>
        <Icon name={s.icon} className="ml-auto hidden h-6 text-ink-300 sm:inline-flex" />
      </div>

      {s.intro && <p className="mt-5 leading-relaxed text-ink-600">{s.intro}</p>}

      {s.imageUrl && (
        <figure className="mt-6">
          <button
            onClick={() => onZoom(s.imageUrl)}
            className="block w-full overflow-hidden rounded-2xl border border-ink-100 bg-ink-50 p-2 transition hover:border-brand-300"
          >
            <img src={`${API_URL}${s.imageUrl}`} alt={s.title} loading="lazy" className="w-full rounded-xl" />
          </button>
          <figcaption className="mt-2 text-center text-xs text-ink-400">
            {L.screen}: {s.title}
          </figcaption>
        </figure>
      )}

      {s.bullets && (
        <ul className="mt-5 space-y-2.5">
          {s.bullets.map((b) => (
            <li key={b} className="flex gap-3 text-ink-700">
              <CheckCircle2 className="mt-0.5 h-4 text-brand-600" /> <span>{b}</span>
            </li>
          ))}
        </ul>
      )}

      {s.steps && (
        <ol className="relative mt-6 space-y-5 before:absolute before:bottom-4 before:left-[17px] before:top-4 before:w-0.5 before:bg-ink-100">
          {s.steps.map((st, i) => (
            <li key={st.t} className="relative flex gap-4">
              <span className="z-10 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-navy-900 text-sm font-bold text-sun-400 ring-4 ring-surface">
                {i + 1}
              </span>
              <div className="pt-1">
                <p className="text-xs font-bold uppercase tracking-wider text-ink-400">
                  {L.step} {i + 1}
                </p>
                <h3 className="font-bold text-ink-900">{st.t}</h3>
                <p className="mt-1 text-sm leading-relaxed text-ink-600">{st.d}</p>
              </div>
            </li>
          ))}
        </ol>
      )}

      {s.table && (
        <div className="mt-6 overflow-hidden rounded-2xl border border-ink-100">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-navy-900 text-white">
                {s.table.head.map((h) => (
                  <th key={h} className="px-4 py-3 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {s.table.rows.map((r, i) => (
                <tr key={i} className={i % 2 ? 'bg-surface' : 'bg-ink-50'}>
                  {r.map((c, j) => (
                    <td key={j} className={cn('px-4 py-3 align-top', j === 0 ? 'font-semibold text-ink-900' : 'text-ink-600')}>
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {s.warn && (
        <div className="mt-6 flex gap-3 rounded-2xl border-l-4 border-amber-500 bg-amber-50 p-4">
          <AlertTriangle className="h-5 shrink-0 text-amber-700" />
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-amber-800">{L.important}</p>
            <p className="mt-1 text-sm text-ink-700">{s.warn}</p>
          </div>
        </div>
      )}
      {(s.tips || []).map((tp) => (
        <div key={tp} className="mt-4 flex gap-3 rounded-2xl border-l-4 border-brand-600 bg-brand-50 p-4">
          <Lightbulb className="h-5 shrink-0 text-brand-700" />
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-brand-700">{L.tip}</p>
            <p className="mt-1 text-sm text-ink-700">{tp}</p>
          </div>
        </div>
      ))}
      {s.faq && (
        <div className="mt-6">
          <FAQ items={s.faq} />
        </div>
      )}
    </section>
  );
}

export default function Guide() {
  const { lang = 'en' } = useParams();
  const nav = useNavigate();
  const [g, setG] = useState(null);
  const [error, setError] = useState(false);
  const [q, setQ] = useState('');
  const [active, setActive] = useState('');
  const [tocOpen, setTocOpen] = useState(false);
  const [zoom, setZoom] = useState(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const { user } = useAuth();
  const role = user?.role || 'guest';

  useEffect(() => {
    setG(null);
    setError(false);
    api
      .get(`/guide/${lang}`)
      .then((r) => setG(r.data))
      .catch(() => setError(true));
    window.scrollTo({ top: 0 });
  }, [lang, role]);
  useEffect(() => {
    if (g) document.title = `${g.subtitle} · PSF Ngoma`;
  }, [g]);

  // Scroll-spy for the contents list
  useEffect(() => {
    if (!g) return;
    const obs = new IntersectionObserver(
      (entries) => {
        const v = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (v) setActive(v.target.id);
      },
      { rootMargin: '-120px 0px -60% 0px' },
    );
    g.sections.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, [g]);

  const filtered = useMemo(() => {
    if (!g) return [];
    const t = q.trim().toLowerCase();
    return g.sections.map((s, i) => ({ ...s, n: i + 1 })).filter((s) => !t || JSON.stringify(s).toLowerCase().includes(t));
  }, [g, q]);

  // The PDF is the same edition as this page: the request carries the session token
  const downloadPdf = async () => {
    setPdfBusy(true);
    try {
      await downloadFile(`/guide/${lang}/pdf?download=1`, `PSF-Ngoma-User-Guide-${lang.toUpperCase()}-${g?.edition?.file || 'Public'}.pdf`);
    } finally {
      setPdfBusy(false);
    }
  };
  const openPdf = async () => {
    const w = window.open('', '_blank');
    const r = await api.get(`/guide/${lang}/pdf`, { responseType: 'blob' });
    const url = URL.createObjectURL(new Blob([r.data], { type: 'application/pdf' }));
    if (w) w.location.href = url;
    else window.location.href = url;
  };
  const goto = (id) => {
    setTocOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  if (error)
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center text-ink-500">
        Guide not available.{' '}
        <Link className="font-semibold text-brand-600" to="/guide/en">
          English
        </Link>
      </div>
    );
  if (!g)
    return (
      <div className="grid min-h-[60vh] place-items-center">
        <i className="bi bi-arrow-repeat animate-spin text-3xl text-brand-600" />
      </div>
    );
  const L = g.labels;

  const toc = (
    <nav className="space-y-0.5">
      {filtered.length === 0 && <p className="px-3 py-4 text-sm text-ink-400">{L.search}</p>}
      {filtered.map((s, i) => (
        <div key={s.id}>
          {s.audience === 'staff' && filtered[i - 1]?.audience !== 'staff' && (
            <p className="px-3 pb-1 pt-4 text-[10px] font-bold uppercase tracking-[.16em] text-violet-600">{L.forStaff}</p>
          )}
          <button
            onClick={() => goto(s.id)}
            className={cn(
              'flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm transition',
              active === s.id ? 'bg-brand-50 font-semibold text-brand-700' : 'text-ink-600 hover:bg-ink-50 hover:text-ink-900',
            )}
          >
            <span className={cn('w-6 shrink-0 text-xs font-bold', active === s.id ? 'text-brand-600' : 'text-ink-300')}>
              {String(s.n).padStart(2, '0')}
            </span>
            <span className="truncate">{s.title}</span>
          </button>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="bg-ink-50 print:bg-white">
      {/* Hero */}
      <section className="bg-navy-900 text-white print:bg-white print:text-ink-900">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-[.14em] text-sun-400">
            <Layers className="h-3.5" /> {g.tagline}
          </p>
          <h1 className="mt-5 font-display text-4xl font-semibold sm:text-5xl">{g.subtitle}</h1>
          <p className="mt-2 text-xl font-semibold text-navy-200">
            {g.title} · {g.version}
          </p>
          <p className="mt-4 max-w-3xl leading-relaxed text-navy-200">{g.intro}</p>
          {g.edition && (
            <div className="mt-6 flex max-w-3xl flex-col gap-3 rounded-2xl border border-white/10 bg-white/5 p-4 sm:flex-row sm:items-center">
              <span className="inline-flex shrink-0 items-center gap-2 self-start rounded-xl bg-brand-600 px-3 py-2 text-sm font-bold">
                <i className={cn('bi', g.edition.role === 'guest' ? 'bi-globe2' : 'bi-person-badge')} />
                {g.edition.label}: {g.edition.name}
              </span>
              <p className="text-sm text-navy-200">
                {g.edition.note}{' '}
                <span className="font-semibold text-white">
                  · {g.sections.length} {g.edition.chapters}
                </span>
                {g.edition.role === 'guest' && (
                  <Link to="/login" className="ml-2 font-semibold text-sun-400 hover:underline">
                    → {g.edition.signIn}
                  </Link>
                )}
              </p>
            </div>
          )}
          <div className="no-print mt-8 flex flex-wrap items-center gap-3">
            <button
              onClick={downloadPdf}
              disabled={pdfBusy}
              className="inline-flex items-center gap-2 rounded-2xl bg-sun-400 px-5 py-3 font-bold text-navy-950 hover:bg-sun-300 disabled:opacity-70"
            >
              {pdfBusy ? <i className="bi bi-arrow-repeat animate-spin" /> : <Download className="h-4" />} {L.download}
            </button>
            <button
              onClick={openPdf}
              className="inline-flex items-center gap-2 rounded-2xl border border-white/25 px-5 py-3 font-semibold text-white hover:bg-white/10"
            >
              <i className="bi bi-file-earmark-pdf" /> PDF
            </button>
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-2xl border border-white/25 px-5 py-3 font-semibold text-white hover:bg-white/10"
            >
              <Printer className="h-4" /> {L.print}
            </button>
            <div className="flex rounded-2xl bg-white/10 p-1">
              {LANGS.map((l) => (
                <button
                  key={l.code}
                  onClick={() => nav(`/guide/${l.code}`)}
                  className={cn(
                    'rounded-xl px-3 py-2 text-sm font-bold transition',
                    l.code === lang ? 'bg-white text-navy-900' : 'text-white/80 hover:text-white',
                  )}
                >
                  {l.flag} {l.short}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Mobile chapter bar */}
      <div className="no-print sticky top-16 z-20 border-b border-ink-100 bg-surface px-4 py-2 lg:hidden">
        <button
          onClick={() => setTocOpen(true)}
          className="flex w-full items-center justify-between rounded-xl bg-ink-50 px-4 py-3 text-sm font-semibold text-ink-800"
        >
          <span className="truncate">
            {L.contents}
            {active ? ` · ${g.sections.find((s) => s.id === active)?.title || ''}` : ''}
          </span>
          <ChevronDown className="h-4" />
        </button>
      </div>

      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[280px_1fr]">
        <aside className="no-print hidden lg:block">
          <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto rounded-3xl border border-ink-100 bg-surface p-4">
            <p className="px-3 pb-3 font-display text-lg font-semibold text-ink-900">{L.contents}</p>
            <div className="relative mb-3">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 -translate-y-1/2 text-ink-400" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={L.search}
                className="w-full rounded-xl border-0 bg-ink-50 py-2 pl-9 pr-3 text-sm ring-1 ring-ink-100 focus:ring-2 focus:ring-brand-500"
              />
            </div>
            {toc}
          </div>
        </aside>

        <div className="min-w-0 space-y-6">
          {filtered.map((s) => (
            <Chapter key={s.id} s={s} n={s.n} L={L} onZoom={setZoom} />
          ))}
          <div className="no-print flex flex-col items-center justify-between gap-5 rounded-3xl bg-brand-600 p-8 text-white sm:flex-row">
            <div className="flex items-center gap-4">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/15">
                <Mail className="h-6" />
              </span>
              <p className="text-lg font-semibold">{L.support} · PSF Ngoma</p>
            </div>
            <div className="flex gap-3">
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-3 font-bold text-navy-900 hover:bg-sun-100"
              >
                {L.support} <ArrowRight className="h-4" />
              </Link>
              <Link
                to="/"
                className="inline-flex items-center gap-2 rounded-2xl border border-white/30 px-5 py-3 font-semibold hover:bg-white/10"
              >
                {L.back}
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile contents sheet */}
      <AnimatePresence>
        {tocOpen && (
          <motion.div className="fixed inset-0 z-50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-navy-950/60" onClick={() => setTocOpen(false)} />
            <motion.div
              className="pb-safe absolute inset-x-0 bottom-0 max-h-[80vh] overflow-y-auto rounded-t-3xl bg-surface p-4"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 320 }}
            >
              <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-ink-200" />
              <div className="mb-3 flex items-center justify-between px-2">
                <p className="font-display text-lg font-semibold text-ink-900">{L.contents}</p>
                <button onClick={() => setTocOpen(false)} className="grid h-9 w-9 place-items-center rounded-xl hover:bg-ink-100">
                  <X className="h-4" />
                </button>
              </div>
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={L.search}
                className="mb-3 w-full rounded-xl border-0 bg-ink-50 px-4 py-2.5 text-sm ring-1 ring-ink-100 focus:ring-2 focus:ring-brand-500"
              />
              {toc}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Screenshot zoom */}
      <AnimatePresence>
        {zoom && (
          <motion.div
            className="fixed inset-0 z-[80] grid place-items-center bg-navy-950/90 p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setZoom(null)}
          >
            <motion.img
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              src={`${API_URL}${zoom}`}
              alt=""
              className="max-h-[90vh] max-w-full rounded-2xl shadow-2xl"
            />
            <button className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white/15 text-white">
              <X className="h-5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
