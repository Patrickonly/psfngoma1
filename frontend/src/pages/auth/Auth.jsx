import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { ArrowLeft, Fingerprint, KeyRound, Phone, ShieldCheck, User as UserIcon, Wallet } from '../../components/icons';
import { api, errMsg } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { Button, ErrorNote, Field, Input } from '../../components/ui';
import { LanguageSwitcher, Logo } from '../../components/Brand';
import { ThemeToggle } from '../../context/ThemeContext';
import PasswordField, { isStrongPassword } from '../../components/PasswordField';
import { useGuide } from '../../components/GuideChooser';

function Shell({ title, subtitle, children }) {
  const { t } = useTranslation();
  const { openGuide } = useGuide();
  const points = [
    { i: Wallet, x: t('landing.f2t'), d: t('home.p2d') },
    { i: Fingerprint, x: t('landing.f3t'), d: t('home.p3d') },
    { i: ShieldCheck, x: t('landing.f1t'), d: t('home.p1d') },
  ];
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.05fr]">
      <aside className="relative hidden flex-col bg-navy-900 p-12 text-white lg:flex">
        <Link to="/">
          <Logo light />
        </Link>
        <div className="mt-auto max-w-md">
          <h2 className="font-display text-4xl font-semibold leading-tight">{t('auth.sidePanelTitle')}</h2>
          <p className="mt-4 text-navy-300">{t('auth.sidePanelSub')}</p>
          <div className="mt-10 space-y-3">
            {points.map((f, k) => (
              <motion.div
                key={k}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.15 + k * 0.1 }}
                className="flex gap-4 rounded-2xl bg-white/5 p-4 ring-1 ring-white/10"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-600 text-white">
                  <f.i className="h-5" />
                </span>
                <div>
                  <p className="font-semibold">{f.x}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-navy-300">{f.d}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </aside>
      <div className="flex flex-col bg-surface">
        <div className="flex items-center justify-between p-4 sm:p-6">
          <Link to="/" className="flex items-center gap-2 text-sm font-semibold text-ink-500 hover:text-ink-900 lg:hidden">
            <ArrowLeft className="h-4" />
            <Logo compact />
          </Link>
          <Link to="/" className="hidden items-center gap-2 text-sm font-semibold text-ink-500 hover:text-ink-900 lg:flex">
            <ArrowLeft className="h-4" /> {t('pubnav.home')}
          </Link>
          <div className="flex items-center gap-1">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </div>
        <div className="flex flex-1 items-start justify-center px-5 pb-12 pt-4 sm:items-center sm:px-8">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
            <h1 className="text-3xl font-bold tracking-tight text-ink-900">{title}</h1>
            <p className="mt-2 text-ink-500">{subtitle}</p>
            <div className="mt-8">{children}</div>
            <button
              onClick={openGuide}
              className="mx-auto mt-8 flex items-center gap-2 text-sm font-semibold text-ink-500 hover:text-brand-600"
            >
              <i className="bi bi-journal-bookmark" /> {t('guideUi.help')}
            </button>
          </motion.div>
        </div>
      </div>
    </div>
  );
}

export function Login() {
  const { t } = useTranslation();
  const { login } = useAuth();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const [f, setF] = useState({ identifier: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(sp.get('expired') ? 'Your session expired. Please sign in again.' : null);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { data } = await api.post('/auth/login', f);
      login(data.token, data.user);
      nav(sp.get('next') || '/app');
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Shell title={t('auth.welcome')} subtitle={t('auth.welcomeSub')}>
      <form onSubmit={submit} className="space-y-5">
        <ErrorNote message={error} />
        <Field label={t('auth.identifier')}>
          <div className="relative">
            <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 -translate-y-1/2 text-ink-300" />
            <Input
              autoFocus
              required
              value={f.identifier}
              onChange={(e) => setF({ ...f, identifier: e.target.value })}
              placeholder="07XX XXX XXX / email"
              className="pl-10"
              autoComplete="username"
            />
          </div>
        </Field>
        <Field
          label={
            <span className="flex justify-between">
              {t('auth.password')}
              <Link to="/forgot-password" className="text-sm font-semibold text-brand-600 hover:underline">
                {t('auth.forgot')}
              </Link>
            </span>
          }
        >
          <PasswordField
            withStrength={false}
            value={f.password}
            onChange={(v) => setF({ ...f, password: v })}
            autoComplete="current-password"
            required
          />
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          {t('auth.signin')}
        </Button>
        <p className="text-center text-sm text-ink-500">
          {t('auth.noAccount')}{' '}
          <Link to="/register" className="font-semibold text-brand-600 hover:underline">
            {t('nav.register')}
          </Link>
        </p>
      </form>
    </Shell>
  );
}

export function Register() {
  const { t, i18n } = useTranslation();
  const { login } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ full_name: '', phone: '', email: '', password: '', confirm: '' });
  const [step, setStep] = useState('details');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!isStrongPassword(f.password)) return setError(t('pw.notStrong'));
    if (f.password !== f.confirm) return setError(t('auth.mismatch'));
    setBusy(true);
    try {
      await api.post('/auth/register', { ...f, language: i18n.language });
      setStep('verify');
      toast.success(t('auth.verificationSent'));
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  const verify = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { data } = await api.post('/auth/verify-email', { email: f.email, code });
      login(data.token, data.user);
      toast.success(t('auth.emailVerified'));
      nav('/app/businesses/new');
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  const resend = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.post('/auth/resend-verification', { email: f.email });
      toast.success(t('auth.verificationResent'));
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Shell
      title={step === 'verify' ? t('auth.verifyEmailTitle') : t('auth.createTitle')}
      subtitle={step === 'verify' ? t('auth.verifyEmailSub', { email: f.email }) : t('auth.createSub')}
    >
      <ErrorNote message={error} />
      {step === 'verify' ? (
        <form onSubmit={verify} className="space-y-5">
          <div className="rounded-2xl border border-brand-100 bg-brand-50 p-4 text-sm text-ink-700">
            <p className="font-semibold">{f.email}</p>
            <p className="mt-1">{t('auth.verifyEmailHint')}</p>
          </div>
          <Field label={t('auth.code')} required>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 -translate-y-1/2 text-ink-300" />
              <Input
                autoFocus
                required
                inputMode="numeric"
                autoComplete="one-time-code"
                minLength={6}
                maxLength={6}
                pattern="[0-9]{6}"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                className="pl-10 font-mono text-lg tracking-[.5em]"
              />
            </div>
          </Field>
          <Button type="submit" size="lg" className="w-full" loading={busy}>
            {t('auth.verifyEmail')}
          </Button>
          <button type="button" onClick={resend} disabled={busy} className="w-full text-sm font-semibold text-brand-600 hover:underline disabled:opacity-50">
            {t('auth.resendCode')}
          </button>
        </form>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field label={t('auth.fullName')} required>
            <div className="relative">
              <UserIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 -translate-y-1/2 text-ink-300" />
              <Input required value={f.full_name} onChange={set('full_name')} className="pl-10" autoComplete="name" />
            </div>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('common.phone')} required>
              <Input required value={f.phone} onChange={set('phone')} placeholder="0788 123 456" inputMode="tel" autoComplete="tel" />
            </Field>
            <Field label={t('common.email')} required>
              <Input type="email" required value={f.email} onChange={set('email')} autoComplete="email" />
            </Field>
          </div>
          <Field label={t('auth.password')} required>
            <PasswordField
              value={f.password}
              onChange={(v) => setF((x) => ({ ...x, password: v }))}
              onSuggest={(v) => setF((x) => ({ ...x, password: v, confirm: v }))}
              required
            />
          </Field>
          <Field label={t('auth.confirmPassword')} required error={f.confirm && f.confirm !== f.password ? t('auth.mismatch') : undefined}>
            <PasswordField withStrength={false} value={f.confirm} onChange={(v) => setF({ ...f, confirm: v })} required />
          </Field>
          <Button type="submit" size="lg" className="w-full" loading={busy}>
            {t('auth.create')}
          </Button>
          <p className="text-center text-sm text-ink-500">
            {t('auth.haveAccount')}{' '}
            <Link to="/login" className="font-semibold text-brand-600 hover:underline">
              {t('auth.signin')}
            </Link>
          </p>
        </form>
      )}
    </Shell>
  );
}

export function ForgotPassword() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const [step, setStep] = useState(1);
  const [f, setF] = useState({ identifier: '', code: '', new_password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const send = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.post('/auth/forgot-password', { identifier: f.identifier });
      toast.success(t('auth.codeSent'));
      setStep(2);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  const reset = async (e) => {
    e.preventDefault();
    if (!isStrongPassword(f.new_password)) return setError(t('pw.notStrong'));
    setBusy(true);
    setError(null);
    try {
      const { data } = await api.post('/auth/reset-password', f);
      toast.success(data.message);
      nav('/login');
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Shell title={t('auth.resetTitle')} subtitle={t('auth.resetSub')}>
      <ErrorNote message={error} />
      {step === 1 ? (
        <form onSubmit={send} className="mt-4 space-y-5">
          <Field label={t('auth.identifier')}>
            <Input required value={f.identifier} onChange={(e) => setF({ ...f, identifier: e.target.value })} />
          </Field>
          <Button type="submit" size="lg" className="w-full" loading={busy}>
            {t('auth.sendCode')}
          </Button>
        </form>
      ) : (
        <form onSubmit={reset} className="mt-4 space-y-5">
          <Field label={t('auth.code')}>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 -translate-y-1/2 text-ink-300" />
              <Input
                required
                inputMode="numeric"
                maxLength={6}
                value={f.code}
                onChange={(e) => setF({ ...f, code: e.target.value.replace(/\D/g, '') })}
                className="pl-10 font-mono text-lg tracking-[.5em]"
              />
            </div>
          </Field>
          <Field label={t('auth.newPassword')}>
            <PasswordField value={f.new_password} onChange={(v) => setF({ ...f, new_password: v })} required />
          </Field>
          <Button type="submit" size="lg" className="w-full" loading={busy}>
            {t('auth.resetBtn')}
          </Button>
        </form>
      )}
      <p className="mt-6 text-center text-sm">
        <Link to="/login" className="font-semibold text-brand-600 hover:underline">
          {t('common.back')}
        </Link>
      </p>
    </Shell>
  );
}
