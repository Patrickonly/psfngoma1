import { createContext, useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { ArrowLeft, Check, ChevronRight, Download, FileText, Globe, Layers, X } from './icons';
import { api, downloadFile } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { cn } from '../lib/format';

const LANGS = [
  { code: 'rw', name: 'Kinyarwanda', native: "Igitabo cy'umukoresha", flag: '🇷🇼' },
  { code: 'en', name: 'English', native: 'User Guide', flag: '🇬🇧' },
  { code: 'fr', name: 'Français', native: 'Guide de l’utilisateur', flag: '🇫🇷' },
];

const Ctx = createContext({ openGuide: () => {} });
export const useGuide = () => useContext(Ctx);

/** Wrap the app once; call useGuide().openGuide() from any "User guide" button. */
export function GuideProvider({ children }) {
  const [open, setOpen] = useState(false);
  return (
    <Ctx.Provider value={{ openGuide: () => setOpen(true) }}>
      {children}
      <GuideChooser open={open} onClose={() => setOpen(false)} />
    </Ctx.Provider>
  );
}

function GuideChooser({ open, onClose }) {
  const { t, i18n } = useTranslation();
  const nav = useNavigate();
  const [lang, setLang] = useState(null);
  const [busy, setBusy] = useState(false);
  const [editions, setEditions] = useState({});
  const { user } = useAuth();
  // Which edition (public or the user's role) will be served, per language
  useEffect(() => {
    if (!open) return;
    api
      .get('/guide')
      .then((r) => setEditions(Object.fromEntries(r.data.map((x) => [x.lang, x]))))
      .catch(() => {});
  }, [open, user?.role]);
  const ed = lang ? editions[lang] : null;
  const close = () => {
    onClose();
    setTimeout(() => setLang(null), 250);
  };
  // Labels follow the language being chosen, so the second step is already in the reader's language
  const tl = (k, o) => t(k, { lng: lang || i18n.language, ...o });

  const readOnline = () => {
    close();
    nav(`/guide/${lang}`);
  };
  const downloadPdf = async () => {
    setBusy(true);
    try {
      await downloadFile(
        `/guide/${lang}/pdf?download=1`,
        `PSF-Ngoma-User-Guide-${lang.toUpperCase()}-${ed?.edition?.file || 'Public'}.pdf`,
      );
      toast.success(tl('guideUi.downloaded'));
      close();
    } catch {
      toast.error('PDF');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="absolute inset-0 bg-navy-950/60" onClick={close} />
          <motion.div
            role="dialog"
            aria-modal="true"
            className="pb-safe relative w-full overflow-hidden rounded-t-3xl bg-surface shadow-2xl sm:max-w-lg sm:rounded-3xl"
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: 'spring', damping: 26, stiffness: 320 }}
          >
            <div className="flex items-center gap-3 bg-navy-900 px-6 py-5 text-white">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white/10 text-sun-400">
                <FileText className="h-5" />
              </span>
              <div className="flex-1">
                <p className="text-lg font-bold">{tl('guideUi.title')}</p>
                <p className="text-xs text-navy-300">
                  PSF Ngoma · {lang ? LANGS.find((l) => l.code === lang).name : 'Kinyarwanda · English · Français'}
                </p>
              </div>
              <button
                onClick={close}
                className="grid h-9 w-9 place-items-center rounded-xl text-navy-200 hover:bg-white/10"
                aria-label="Close"
              >
                <X className="h-4" />
              </button>
            </div>

            {/* Progress */}
            <div className="flex gap-1.5 px-6 pt-5">
              <span className="h-1.5 flex-1 rounded-full bg-brand-500" />
              <span className={cn('h-1.5 flex-1 rounded-full transition', lang ? 'bg-brand-500' : 'bg-ink-100')} />
            </div>

            <AnimatePresence mode="wait">
              {!lang ? (
                <motion.div
                  key="lang"
                  initial={{ opacity: 0, x: -16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -16 }}
                  className="space-y-2.5 p-6"
                >
                  <p className="mb-3 flex items-center gap-2 font-semibold text-ink-900">
                    <Globe className="h-4 text-brand-600" /> {t('guideUi.step1')}
                  </p>
                  {LANGS.map((l) => (
                    <button
                      key={l.code}
                      onClick={() => setLang(l.code)}
                      className="group flex w-full items-center gap-4 rounded-2xl border-2 border-ink-100 px-4 py-3.5 text-left transition hover:border-brand-500 hover:bg-brand-50"
                    >
                      <span className="text-3xl">{l.flag}</span>
                      <span className="flex-1">
                        <span className="block font-bold text-ink-900">{l.name}</span>
                        <span className="block text-xs text-ink-500">{l.native}</span>
                      </span>
                      {l.code === i18n.language && <Check className="h-4 text-brand-600" />}
                      <ChevronRight className="h-4 text-ink-300 transition group-hover:translate-x-1 group-hover:text-brand-600" />
                    </button>
                  ))}
                </motion.div>
              ) : (
                <motion.div
                  key="format"
                  initial={{ opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 16 }}
                  className="space-y-3 p-6"
                >
                  {ed?.edition && (
                    <div className="flex items-start gap-3 rounded-2xl bg-ink-50 p-3.5">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-navy-900 text-sun-400">
                        <i className={cn('bi', ed.edition.role === 'guest' ? 'bi-globe2' : 'bi-person-badge')} />
                      </span>
                      <div className="min-w-0 text-sm">
                        <p className="font-bold text-ink-900">
                          {ed.edition.label}: {ed.edition.name}{' '}
                          <span className="font-semibold text-brand-600">
                            · {ed.chapters} {ed.edition.chapters}
                          </span>
                        </p>
                        <p className="text-xs leading-relaxed text-ink-500">{ed.edition.note}</p>
                      </div>
                    </div>
                  )}
                  <p className="mb-1 pt-1 font-semibold text-ink-900">{tl('guideUi.step2')}</p>
                  <button
                    onClick={readOnline}
                    className="group flex w-full items-center gap-4 rounded-2xl border-2 border-ink-100 p-4 text-left transition hover:border-brand-500 hover:bg-brand-50"
                  >
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-600 text-white">
                      <Layers className="h-6" />
                    </span>
                    <span className="flex-1">
                      <span className="block font-bold text-ink-900">{tl('guideUi.web')}</span>
                      <span className="block text-xs text-ink-500">{tl('guideUi.webD')}</span>
                    </span>
                    <ChevronRight className="h-4 text-ink-300" />
                  </button>
                  <button
                    onClick={downloadPdf}
                    disabled={busy}
                    className="group flex w-full items-center gap-4 rounded-2xl border-2 border-ink-100 p-4 text-left transition hover:border-brand-500 hover:bg-brand-50 disabled:opacity-70"
                  >
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-rose-600 text-white">
                      {busy ? <i className="bi bi-arrow-repeat animate-spin text-xl" /> : <Download className="h-6" />}
                    </span>
                    <span className="flex-1">
                      <span className="block font-bold text-ink-900">{busy ? tl('guideUi.preparing') : tl('guideUi.pdf')}</span>
                      <span className="block text-xs text-ink-500">{tl('guideUi.pdfD')}</span>
                    </span>
                    <span className="rounded-lg bg-ink-100 px-2 py-1 text-[10px] font-bold text-ink-500">PDF</span>
                  </button>
                  <button
                    onClick={() => setLang(null)}
                    className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-500 hover:text-ink-900"
                  >
                    <ArrowLeft className="h-4" /> {tl('guideUi.change')}
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
