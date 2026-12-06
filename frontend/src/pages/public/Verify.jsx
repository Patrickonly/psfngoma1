import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { AlertOctagon, BadgeCheck, Ban, Clock, ExternalLink, Fingerprint, SearchX, ShieldCheck } from '../../components/icons';
import { api, errMsg } from '../../lib/api';
import { Button, FileDrop, Input, ErrorNote } from '../../components/ui';
import { fmtDate } from '../../lib/format';
import { PageHero } from './parts';
const look = {
  authentic: { icon: BadgeCheck, ring: 'bg-[#0e7c66]', bg: 'bg-emerald-50', text: 'text-emerald-700' },
  unanchored: { icon: Clock, ring: 'bg-amber-500', bg: 'bg-amber-50', text: 'text-amber-700' },
  tampered: { icon: AlertOctagon, ring: 'bg-rose-600', bg: 'bg-rose-50', text: 'text-rose-700' },
  revoked: { icon: Ban, ring: 'bg-rose-600', bg: 'bg-rose-50', text: 'text-rose-700' },
  not_found: { icon: SearchX, ring: 'bg-navy-600', bg: 'bg-ink-50', text: 'text-ink-700' },
};
export function VerifyWidget() {
  const { t } = useTranslation();
  const [file, setFile] = useState(null);
  const [number, setNumber] = useState('');
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState(null);
  const [error, setError] = useState(null);
  const submit = async () => {
    setBusy(true);
    setError(null);
    setRes(null);
    try {
      const fd = new FormData();
      if (file) fd.append('file', file);
      if (number.trim()) fd.append('certificate_number', number.trim());
      const { data } = await api.post('/certificates/verify', fd);
      await new Promise((r) => setTimeout(r, 600)); // let the scan animation breathe
      setRes(data);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  const L = res ? look[res.result] : null;
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
      <div className="rounded-3xl border border-ink-100 bg-surface p-6 shadow-soft sm:p-7">
        <FileDrop file={file} onChange={setFile} accept=".pdf,application/pdf" label={t('verify.upload')} hint="PDF" />
        <div className="my-5 flex items-center gap-3 text-xs font-semibold uppercase text-navy-300">
          <span className="h-px flex-1 bg-ink-100" />
          {t('verify.or')}
          <span className="h-px flex-1 bg-ink-100" />
        </div>
        <Input
          value={number}
          onChange={(e) => setNumber(e.target.value.toUpperCase())}
          placeholder={t('verify.numberPh')}
          className="text-center font-mono tracking-wider"
        />
        <Button
          className="mt-5 w-full"
          size="lg"
          onClick={submit}
          loading={busy}
          disabled={!file && !number.trim()}
          icon={<ShieldCheck className="h-5 w-5" />}
        >
          {busy ? t('verify.checking') : t('verify.check')}
        </Button>
        <div className="mt-4">
          <ErrorNote message={error} />
        </div>
      </div>

      <div className="relative min-h-[340px]">
        <AnimatePresence mode="wait">
          {busy && (
            <motion.div
              key="scan"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="grid h-full min-h-[340px] place-items-center rounded-3xl bg-navy-900 text-white"
            >
              <div className="text-center">
                <div className="relative mx-auto h-28 w-28">
                  <motion.div
                    className="absolute inset-0 rounded-full border-2 border-brand-400/40"
                    animate={{ scale: [1, 1.5], opacity: [1, 0] }}
                    transition={{ duration: 1.4, repeat: Infinity }}
                  />
                  <motion.div
                    className="absolute inset-0 rounded-full border-2 border-sun-400/40"
                    animate={{ scale: [1, 1.5], opacity: [1, 0] }}
                    transition={{ duration: 1.4, repeat: Infinity, delay: 0.7 }}
                  />
                  <div className="absolute inset-0 grid place-items-center rounded-full bg-white/5">
                    <Fingerprint className="h-12 w-12 text-brand-300" />
                  </div>
                </div>
                <p className="mt-6 font-semibold">{t('verify.checking')}</p>
              </div>
            </motion.div>
          )}
          {!busy && res && L && (
            <motion.div
              key="res"
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0 }}
              className="overflow-hidden rounded-3xl border border-ink-100 bg-surface shadow-lift"
            >
              <div className={`${L.ring} px-6 py-6 text-white`}>
                <div className="flex items-center gap-4">
                  <motion.div
                    initial={{ scale: 0, rotate: -30 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: 'spring', delay: 0.1 }}
                    className="grid h-14 w-14 place-items-center rounded-2xl bg-white/20 backdrop-blur"
                  >
                    <L.icon className="h-8 w-8" />
                  </motion.div>
                  <div>
                    <p className="text-2xl font-bold">{t(`verify.${res.result}`)}</p>
                    <p className="mt-0.5 text-sm text-white/85">{res.message}</p>
                  </div>
                </div>
              </div>
              {res.certificate && (
                <dl className="grid gap-x-6 gap-y-4 px-6 py-5 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-navy-400">{t('cert.recipient')}</dt>
                    <dd className="font-semibold text-ink-900">{res.certificate.recipient_name}</dd>
                  </div>
                  <div>
                    <dt className="text-navy-400">{t('cert.number')}</dt>
                    <dd className="font-mono font-semibold text-ink-900">{res.certificate.certificate_number}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-navy-400">{t('cert.training')}</dt>
                    <dd className="font-semibold text-ink-900">{res.certificate.training_title}</dd>
                  </div>
                  <div>
                    <dt className="text-navy-400">{t('cert.completion')}</dt>
                    <dd className="font-semibold text-ink-900">{fmtDate(res.certificate.completion_date)}</dd>
                  </div>
                  <div>
                    <dt className="text-navy-400">{t('trn.provider')}</dt>
                    <dd className="font-semibold text-ink-900">{res.certificate.issuer_name}</dd>
                  </div>
                  {res.certificate.revoked_reason && (
                    <div className="sm:col-span-2">
                      <dt className="text-navy-400">{t('common.reason')}</dt>
                      <dd className="font-semibold text-rose-700">{res.certificate.revoked_reason}</dd>
                    </div>
                  )}
                </dl>
              )}
              {(res.submitted_hash || res.blockchain?.on_chain_hash) && (
                <div className="space-y-3 border-t border-ink-100 bg-ink-50/60 px-6 py-5 text-xs">
                  {res.submitted_hash && (
                    <div>
                      <p className="mb-1 font-semibold text-ink-500">{t('verify.submittedHash')}</p>
                      <p className="break-all font-mono text-ink-700">{res.submitted_hash}</p>
                    </div>
                  )}
                  {res.blockchain?.on_chain_hash && (
                    <div>
                      <p className="mb-1 font-semibold text-ink-500">
                        {t('verify.onChain')} · {res.blockchain.network}
                      </p>
                      <p className="break-all font-mono text-ink-700">{res.blockchain.on_chain_hash}</p>
                    </div>
                  )}
                  {res.blockchain?.tx_url && (
                    <a
                      href={res.blockchain.tx_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-brand-600 hover:underline"
                    >
                      {t('cert.tx')} <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              )}
            </motion.div>
          )}
          {!busy && !res && (
            <motion.div
              key="how"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="h-full rounded-3xl bg-navy-900 p-7 text-white"
            >
              <h3 className="text-lg font-semibold">{t('verify.howTitle')}</h3>
              <ul className="mt-5 space-y-4 text-sm text-navy-200">
                {[t('verify.how1'), t('verify.how2'), t('verify.how3')].map((x, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-white/10 text-xs font-bold text-sun-400">
                      {i + 1}
                    </span>
                    {x}
                  </li>
                ))}
              </ul>
              <p className="mt-6 rounded-2xl bg-white/5 p-4 text-xs leading-relaxed text-navy-300 ring-1 ring-white/10">
                {t('verify.disclaimer')}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
export default function Verify() {
  const { t } = useTranslation();
  return (
    <div className="bg-ink-50">
      <PageHero eyebrow={t('pubnav.verify')} icon={Fingerprint} title={t('verify.title')} sub={t('verify.sub')} />
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <VerifyWidget />
      </div>
    </div>
  );
}
