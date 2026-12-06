import { useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { Check, Copy, Eye, EyeOff, Lock, Shuffle, X } from './icons';
import { cn } from '../lib/format';

/** Same rules as the backend (helpers.passwordProblem). */
export const passwordRules = (p = '') => [
  { key: 'len', ok: p.length >= 8 },
  { key: 'case', ok: /[a-z]/.test(p) && /[A-Z]/.test(p) },
  { key: 'num', ok: /\d/.test(p) },
  { key: 'sym', ok: /[^A-Za-z0-9]/.test(p) },
];
export const isStrongPassword = (p) => passwordRules(p).every((r) => r.ok);

/** Cryptographically random, easy-to-type strong password, e.g. "Kivu-Tiger-58#Qx". */
export function generatePassword() {
  const words = [
    'Kivu',
    'Imena',
    'Ubumwe',
    'Akagera',
    'Tiger',
    'Sunrise',
    'Coffee',
    'Harvest',
    'Umurava',
    'Rugwiro',
    'Inyange',
    'Amahoro',
    'Ikaze',
    'Agaciro',
    'Bridge',
    'Falcon',
  ];
  const sym = '@#$%&!?*';
  const up = 'ABCDEFGHJKLMNPQRSTUVWXYZ',
    low = 'abcdefghijkmnopqrstuvwxyz';
  const r = (n) => {
    const a = new Uint32Array(1);
    crypto.getRandomValues(a);
    return a[0] % n;
  };
  return `${words[r(words.length)]}-${words[r(words.length)]}-${10 + r(90)}${sym[r(sym.length)]}${up[r(up.length)]}${low[r(low.length)]}`;
}

/**
 * Password input with show/hide, strength meter, live rule checklist and a "suggest" button.
 * Set `withStrength={false}` for sign-in fields.
 */
export default function PasswordField({
  value,
  onChange,
  onSuggest,
  withStrength = true,
  autoComplete = 'new-password',
  placeholder,
  required,
  id,
}) {
  const { t } = useTranslation();
  const [show, setShow] = useState(false);
  const rules = passwordRules(value);
  const score = rules.filter((x) => x.ok).length;
  const level = !value ? 0 : score <= 1 ? 1 : score === 2 ? 2 : score === 3 ? 3 : 4;
  const colors = ['bg-ink-100', 'bg-rose-500', 'bg-amber-500', 'bg-sky-500', 'bg-brand-500'];
  const labels = ['', t('pw.weak'), t('pw.fair'), t('pw.good'), t('pw.strong')];

  const suggest = () => {
    const p = generatePassword();
    onChange(p);
    onSuggest?.(p);
    setShow(true);
    navigator.clipboard?.writeText(p).then(
      () => toast.success(t('pw.copied')),
      () => {},
    );
  };

  return (
    <div>
      <div className="relative">
        <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 -translate-y-1/2 text-ink-300" />
        <input
          id={id}
          type={show ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          placeholder={placeholder}
          required={required}
          className="w-full rounded-xl border-ink-200 bg-surface py-2.5 pl-10 pr-20 text-sm text-ink-900 shadow-sm transition placeholder:text-ink-300 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15"
        />
        <div className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center">
          {withStrength && (
            <button type="button" onClick={suggest} title={t('pw.suggest')} className="rounded-lg p-2 text-brand-600 hover:bg-brand-50">
              <Shuffle className="h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            title={show ? 'Hide' : 'Show'}
            className="rounded-lg p-2 text-ink-400 hover:text-ink-700"
          >
            {show ? <EyeOff className="h-4" /> : <Eye className="h-4" />}
          </button>
        </div>
      </div>
      {withStrength && (
        <div className="mt-2.5 space-y-2">
          <div className="flex items-center gap-2">
            <div className="grid flex-1 grid-cols-4 gap-1">
              {[1, 2, 3, 4].map((i) => (
                <motion.span key={i} className={cn('h-1.5 rounded-full transition-colors', i <= level ? colors[level] : 'bg-ink-100')} />
              ))}
            </div>
            <span
              className={cn(
                'w-14 text-right text-xs font-bold',
                ['', 'text-rose-600', 'text-amber-600', 'text-sky-600', 'text-brand-600'][level],
              )}
            >
              {labels[level]}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1">
            {rules.map((r) => (
              <span key={r.key} className={cn('flex items-center gap-1.5 text-xs', r.ok ? 'text-brand-700' : 'text-ink-400')}>
                {r.ok ? <Check className="h-3" /> : <X className="h-3" />} {t(`pw.rule_${r.key}`)}
              </span>
            ))}
          </div>
          {!value && (
            <button
              type="button"
              onClick={suggest}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:underline"
            >
              <Shuffle className="h-3" /> {t('pw.suggest')}
            </button>
          )}
          {value && show && (
            <button
              type="button"
              onClick={() => navigator.clipboard?.writeText(value).then(() => toast.success(t('pw.copied')))}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-500 hover:text-ink-800"
            >
              <Copy className="h-3" /> {t('pw.copy')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
