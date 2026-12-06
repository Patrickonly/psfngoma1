import i18n from '../i18n';
const locale = () => (i18n.language === 'fr' ? 'fr-FR' : i18n.language === 'rw' ? 'rw-RW' : 'en-GB');
export const rwf = (n) => `${Number(n || 0).toLocaleString('en-US')} RWF`;
export const num = (n) => Number(n || 0).toLocaleString('en-US');
const parse = (d) => new Date(d.includes('T') ? d : d.replace(' ', 'T'));
export function fmtDate(d, withTime = false) {
  if (!d) return '—';
  try {
    return parse(d).toLocaleDateString(locale(), {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
    });
  } catch {
    return d;
  }
}
export function timeAgo(d) {
  if (!d) return '';
  const s = Math.round((Date.now() - parse(d).getTime()) / 1000);
  const rtf = new Intl.RelativeTimeFormat(i18n.language === 'rw' ? 'en' : i18n.language, { numeric: 'auto' });
  if (Math.abs(s) < 60) return rtf.format(-s, 'second');
  if (Math.abs(s) < 3600) return rtf.format(-Math.round(s / 60), 'minute');
  if (Math.abs(s) < 86400) return rtf.format(-Math.round(s / 3600), 'hour');
  if (Math.abs(s) < 86400 * 30) return rtf.format(-Math.round(s / 86400), 'day');
  return fmtDate(d);
}
export const daysUntil = (d) => (d ? Math.ceil((parse(d).getTime() - Date.now()) / 86400000) : null);
export const initials = (name) =>
  (name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');
export const categoryName = (c) => (!c ? '' : i18n.language === 'rw' ? c.name_rw : i18n.language === 'fr' ? c.name_fr : c.name_en);
export const cn = (...a) => a.filter(Boolean).join(' ');
