import { useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Clock, Envelope, Mail, MapPin, Send } from '../../components/icons';
import { api, errMsg } from '../../lib/api';
import { Button, ErrorNote, Field, Input, Select, Textarea } from '../../components/ui';
import { FAQ, PageHero, Reveal } from './parts';

export default function Contact() {
  const { t } = useTranslation();
  const [f, setF] = useState({ name: '', email: '', phone: '', subject: 'general', message: '' });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.post('/public/contact', { ...f, subject: t(`contact.${f.subject}`) });
      setDone(true);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const info = [
    [MapPin, t('contact.officeTitle'), import.meta.env.VITE_SUPPORT_ADDRESS || 'Kibungo, Ngoma District, Eastern Province'],
    [Clock, t('contact.hoursTitle'), t('contact.hours')],
    [Mail, t('contact.emailTitle'), import.meta.env.VITE_SUPPORT_EMAIL || '—'],
    [CheckCircle2, t('contact.responseTitle'), t('contact.response')],
  ];

  return (
    <div>
      <PageHero eyebrow={t('pubnav.contact')} icon={Envelope} title={t('contact.title')} sub={t('contact.sub')} />
      <section className="py-16 sm:py-20">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-[1.3fr_1fr]">
          <Reveal className="rounded-3xl border border-ink-100 bg-surface p-6 shadow-soft sm:p-8">
            {done ? (
              <div className="py-12 text-center">
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-brand-600 text-white"
                >
                  <CheckCircle2 className="h-8" />
                </motion.span>
                <p className="mt-5 text-lg font-bold text-ink-900">{t('contact.sent')}</p>
              </div>
            ) : (
              <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
                <Field label={t('contact.name')} required className="sm:col-span-2">
                  <Input required value={f.name} onChange={set('name')} />
                </Field>
                <Field label={t('contact.email')}>
                  <Input type="email" value={f.email} onChange={set('email')} />
                </Field>
                <Field label={t('contact.phone')}>
                  <Input value={f.phone} onChange={set('phone')} inputMode="tel" />
                </Field>
                <Field label={t('contact.subject')} className="sm:col-span-2">
                  <Select value={f.subject} onChange={set('subject')}>
                    {['general', 'payment', 'registration', 'certificate', 'other'].map((s) => (
                      <option key={s} value={s}>
                        {t(`contact.${s}`)}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={t('contact.message')} required className="sm:col-span-2">
                  <Textarea rows={6} required value={f.message} onChange={set('message')} />
                </Field>
                <div className="sm:col-span-2">
                  <ErrorNote message={error} />
                </div>
                <Button
                  type="submit"
                  size="lg"
                  loading={busy}
                  disabled={!f.name || !f.message || (!f.email && !f.phone)}
                  icon={<Send className="h-4" />}
                  className="sm:col-span-2"
                >
                  {t('contact.send')}
                </Button>
              </form>
            )}
          </Reveal>
          <div className="space-y-5">
            <Reveal className="grid grid-cols-2 gap-3">
              {info.map(([I, title, v]) => (
                <div key={title} className="rounded-2xl border border-ink-100 bg-surface p-5">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600">
                    <I className="h-5" />
                  </span>
                  <p className="mt-3 text-xs font-bold uppercase tracking-wider text-ink-400">{title}</p>
                  <p className="mt-0.5 text-sm font-semibold text-ink-900">{v}</p>
                </div>
              ))}
            </Reveal>
            <Reveal delay={0.1}>
              <h3 className="mb-3 text-lg font-bold text-ink-900">{t('contact.faqTitle')}</h3>
              <FAQ items={[1, 2, 3].map((n) => [t(`contact.q${n}`), t(`contact.a${n}`)])} />
            </Reveal>
          </div>
        </div>
      </section>
    </div>
  );
}
