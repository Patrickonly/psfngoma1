import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import {
  BellRing,
  FileText,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Download,
  Loader2,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  Wallet,
  XCircle,
} from '../../components/icons';
import { api, downloadFile, errMsg } from '../../lib/api';
import { useAuth, LEADERS } from '../../context/AuthContext';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorNote,
  Field,
  Input,
  LoadingBlock,
  Modal,
  PageHeader,
  Pagination,
  ProgressRing,
  Select,
  StatCard,
  StatusBadge,
  Table,
  Td,
  Textarea,
  useFetch,
} from '../../components/ui';
import { cn, fmtDate, num, rwf } from '../../lib/format';

export const methodLabel = (m) => ({ MTN_MOMO_RWA: 'MTN MoMo', AIRTEL_MONEY_RWA: 'Airtel Money', card: 'Card', manual: 'Manual' })[m] || m;
/* ============================== PAY MODAL ============================== */
function PayModal({ c, onClose }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [method, setMethod] = useState('MTN_MOMO_RWA');
  const [phone, setPhone] = useState(user?.phone?.replace('+250', '0') || '');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [ref, setRef] = useState(null);
  const balance = c ? c.amount_due - c.amount_paid : 0;
  useEffect(() => {
    if (c) {
      setAmount(String(balance));
      setRef(null);
      setError(null);
    }
  }, [c, balance]);
  const pay = async () => {
    setBusy(true);
    setError(null);
    try {
      const { data } = await api.post('/payments/initiate', { business_id: c.business_id, method, amount: Number(amount), phone });
      if (data.redirect_url) {
        toast(t('contrib.redirecting'));
        window.location.href = data.redirect_url;
        return;
      }
      setRef(data.reference_id);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={!!c} onClose={onClose} title={t('contrib.pay')}>
      {ref ? (
        <PaymentTracker reference={ref} onDone={onClose} />
      ) : (
        c && (
          <div className="space-y-5">
            <div className="flex items-center justify-between rounded-2xl bg-ink-50 p-4">
              <div>
                <p className="text-xs text-ink-400">
                  {c.business_name} · {c.year}
                </p>
                <p className="mt-0.5 text-lg font-bold">
                  {t('contrib.balance')}: {rwf(balance)}
                </p>
              </div>
              <StatusBadge status={c.status} />
            </div>
            <div>
              <p className="mb-2 text-sm font-medium text-ink-700">{t('contrib.method')}</p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {[
                  ['MTN_MOMO_RWA', <Smartphone key="m" className="h-5 w-5" />, t('contrib.momo'), 'bg-[#ffcb05] text-navy-900'],
                  ['AIRTEL_MONEY_RWA', <Smartphone key="a" className="h-5 w-5" />, t('contrib.airtel'), 'bg-[#e40000] text-white'],
                  ['card', <CreditCard key="c" className="h-5 w-5" />, t('contrib.card'), 'bg-navy-900 text-white'],
                ].map(([v, icon, label, chip]) => (
                  <button
                    key={v}
                    onClick={() => setMethod(v)}
                    className={cn(
                      'relative flex items-center gap-3 rounded-2xl border-2 p-3.5 text-left transition',
                      method === v ? 'border-brand-500 bg-brand-50/50' : 'border-ink-100 hover:border-ink-200',
                    )}
                  >
                    <span className={cn('grid h-10 w-10 place-items-center rounded-xl', chip)}>{icon}</span>
                    <span className="text-sm font-semibold leading-tight">{label}</span>
                    {method === v && (
                      <motion.span layoutId="pm" className="absolute right-2.5 top-2.5">
                        <CheckCircle2 className="h-4 w-4 text-brand-600" />
                      </motion.span>
                    )}
                  </button>
                ))}
              </div>
            </div>
            {method !== 'card' && (
              <Field label={method === 'AIRTEL_MONEY_RWA' ? t('contrib.airtelNumber') : t('contrib.momoNumber')}>
                <Input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  inputMode="tel"
                  placeholder={method === 'AIRTEL_MONEY_RWA' ? '073X XXX XXX' : '078X XXX XXX'}
                />
              </Field>
            )}
            <Field
              label={t('contrib.amountToPay')}
              hint={
                <button type="button" className="font-semibold text-brand-600" onClick={() => setAmount(String(balance))}>
                  {t('contrib.payFull')} ({rwf(balance)})
                </button>
              }
            >
              <div className="relative">
                <Input
                  type="number"
                  min={100}
                  max={balance}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="pr-14 text-lg font-bold"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-ink-400">RWF</span>
              </div>
            </Field>
            <div className="flex flex-wrap gap-2">
              {[0.25, 0.5, 1].map((p) => (
                <button
                  key={p}
                  onClick={() => setAmount(String(Math.max(100, Math.round(balance * p))))}
                  className="rounded-full bg-ink-100 px-3 py-1 text-xs font-semibold text-ink-600 hover:bg-ink-200"
                >
                  {p * 100}%
                </button>
              ))}
            </div>
            <ErrorNote message={error} />
            <Button
              size="lg"
              className="w-full"
              loading={busy}
              onClick={pay}
              disabled={!amount || Number(amount) < 100 || Number(amount) > balance}
              icon={<Lock className="h-4 w-4" />}
            >
              {t('contrib.pay')} · {rwf(amount)}
            </Button>
            <p className="flex items-start gap-2 text-xs text-ink-400">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
              {t('contrib.secure')}
            </p>
          </div>
        )
      )}
    </Modal>
  );
}
/* ============================== LIVE PAYMENT TRACKER ============================== */
export function PaymentTracker({ reference, onDone }) {
  const { t } = useTranslation();
  const [p, setP] = useState(null);
  const timer = useRef();
  const [notFound, setNotFound] = useState(false);
  useEffect(() => {
    let alive = true;
    let n = 0;
    const poll = async () => {
      try {
        const { data } = await api.get(`/payments/${reference}`);
        if (!alive) return;
        setP(data);
        if (data.status !== 'pending') return;
      } catch (e) {
        if (e?.response?.status === 404 || e?.response?.status === 403) {
          if (alive) setNotFound(true);
          return;
        }
      }
      n++;
      if (n < 60) timer.current = window.setTimeout(poll, n < 10 ? 3000 : 6000);
    };
    poll();
    return () => {
      alive = false;
      clearTimeout(timer.current);
    };
  }, [reference]);
  const s = p?.status || 'pending';
  if (notFound)
    return (
      <div className="py-10 text-center">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-ink-100 text-ink-400">
          <XCircle className="h-8" />
        </span>
        <p className="mt-4 font-bold text-ink-900">{t('common.noData')}</p>
        <p className="mt-1 text-sm text-ink-500">{reference}</p>
        {onDone && (
          <Button className="mt-6" variant="outline" onClick={onDone}>
            {t('common.close')}
          </Button>
        )}
      </div>
    );
  return (
    <div className="py-4 text-center">
      <AnimatePresence mode="wait">
        <motion.div
          key={s}
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', damping: 14 }}
          className="mx-auto mb-5 grid h-24 w-24 place-items-center"
        >
          {s === 'pending' && (
            <div className="relative grid h-24 w-24 place-items-center">
              <motion.span
                className="absolute inset-0 rounded-full bg-sun-300/40"
                animate={{ scale: [1, 1.35], opacity: [0.8, 0] }}
                transition={{ duration: 1.5, repeat: Infinity }}
              />
              <span className="relative grid h-20 w-20 place-items-center rounded-full bg-sun-400 text-navy-900">
                <Smartphone className="h-9 w-9" />
              </span>
            </div>
          )}
          {s === 'success' && (
            <span className="grid h-24 w-24 place-items-center rounded-full bg-brand-500 text-white shadow-xl shadow-brand-500/30">
              <CheckCircle2 className="h-12 w-12" />
            </span>
          )}
          {(s === 'failed' || s === 'cancelled') && (
            <span className="grid h-24 w-24 place-items-center rounded-full bg-rose-500 text-white">
              <XCircle className="h-12 w-12" />
            </span>
          )}
        </motion.div>
      </AnimatePresence>
      <h3 className="text-xl font-bold text-ink-900">
        {s === 'success' ? t('contrib.confirmed') : s === 'pending' ? t('contrib.waiting') : t('contrib.failed')}
      </h3>
      {s === 'pending' && <p className="mx-auto mt-2 max-w-sm text-sm text-ink-500">{t('contrib.momoPrompt')}</p>}
      {p && (
        <div className="mx-auto mt-5 max-w-xs space-y-1.5 rounded-2xl bg-ink-50 p-4 text-left text-sm">
          <div className="flex justify-between">
            <span className="text-ink-400">{t('common.amount')}</span>
            <b>{rwf(p.amount)}</b>
          </div>
          <div className="flex justify-between">
            <span className="text-ink-400">{t('contrib.reference')}</span>
            <span className="font-mono text-xs">{p.reference_id}</span>
          </div>
          {p.receipt_number && (
            <div className="flex justify-between">
              <span className="text-ink-400">Receipt</span>
              <span className="font-mono text-xs">{p.receipt_number}</span>
            </div>
          )}
        </div>
      )}
      {s === 'pending' && (
        <p className="mt-4 flex items-center justify-center gap-2 text-xs text-ink-400">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          {t('common.loading')}
        </p>
      )}
      <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
        {s === 'success' && (
          <Button
            icon={<Download className="h-4 w-4" />}
            onClick={() => downloadFile(`/payments/${reference}/receipt`, `${p?.receipt_number}.pdf`)}
          >
            {t('contrib.receipt')}
          </Button>
        )}
        {onDone && (
          <Button variant="outline" onClick={onDone}>
            {t('common.close')}
          </Button>
        )}
      </div>
    </div>
  );
}
export function PaymentStatusPage() {
  const { t } = useTranslation();
  const { ref } = useParams();
  const { hasRole } = useAuth();
  const { data: p, reload } = useFetch(hasRole(...LEADERS, 'admin', 'district_officer') ? `/payments/${ref}?sync=0` : null);
  const [rec, setRec] = useState(null);
  const [form, setForm] = useState({ transaction_id: '', note: '' });
  const [busy, setBusy] = useState(false);
  const staff = hasRole(...LEADERS, 'admin');
  const act = async (fn) => {
    setBusy(true);
    try {
      await fn();
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mx-auto max-w-2xl">
      <Link
        to={staff ? '/app/payments' : '/app/contributions'}
        className="mb-4 hidden items-center gap-1.5 text-sm font-semibold text-ink-500 hover:text-ink-800 md:inline-flex"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('common.back')}
      </Link>
      <Card className="p-6">
        <PaymentTracker reference={ref} />
      </Card>
      {staff && p && (
        <Card className="mt-5">
          <CardHeader
            title={t('payments.timeline')}
            action={
              p.status === 'pending' && (
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    loading={busy}
                    icon={<RefreshCw className="h-3.5 w-3.5" />}
                    onClick={() => act(() => api.post(`/payments/${ref}/check`))}
                  >
                    {t('payments.check')}
                  </Button>
                  {hasRole('coordinator', 'president') && (
                    <Button size="sm" onClick={() => setRec('confirm')}>
                      {t('payments.reconcile')}
                    </Button>
                  )}
                </div>
              )
            }
          />
          <ol className="space-y-3 p-5">
            {p.logs?.map((l) => (
              <li key={l.id} className="flex items-center gap-3 text-sm">
                <StatusBadge status={l.new_status} />
                <span className="text-ink-500">{l.source.replace(/_/g, ' ')}</span>
                <span className="ml-auto text-xs text-ink-400">{fmtDate(l.created_at, true)}</span>
              </li>
            ))}
          </ol>
        </Card>
      )}
      <Modal
        open={!!rec}
        onClose={() => setRec(null)}
        title={t('payments.reconcileTitle')}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setRec('fail')} className={rec === 'fail' ? 'ring-2 ring-rose-400' : ''}>
              {t('payments.markFailed')}
            </Button>
            <Button
              loading={busy}
              disabled={!form.note || (rec === 'confirm' && !form.transaction_id)}
              variant={rec === 'fail' ? 'danger' : 'primary'}
              onClick={() =>
                act(async () => {
                  await api.post(`/payments/${ref}/reconcile`, { decision: rec, ...form });
                  setRec(null);
                  toast.success(t('settings.saved'));
                })
              }
            >
              {rec === 'fail' ? t('payments.markFailed') : t('payments.confirm')}
            </Button>
          </>
        }
      >
        <p className="mb-4 rounded-xl bg-amber-50 p-3 text-xs text-amber-800">{t('payments.reconcileSub')}</p>
        {rec === 'confirm' && (
          <Field label={t('payments.txn')} required>
            <Input value={form.transaction_id} onChange={(e) => setForm({ ...form, transaction_id: e.target.value })} />
          </Field>
        )}
        <Field label={t('common.note')} required className="mt-4">
          <Textarea value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
        </Field>
      </Modal>
    </div>
  );
}
/* ============================== CONTRIBUTIONS PAGE ============================== */
function OwnerContributions() {
  const { t } = useTranslation();
  const { meta } = useAuth();
  const { data, loading, reload } = useFetch('/contributions/mine');
  const { data: pays, reload: reloadPays } = useFetch('/payments?limit=50');
  const [paying, setPaying] = useState(null);
  const year = new Date().getFullYear();
  const current = (data || []).filter((c) => c.year === year);
  const windowOpen = meta?.contributionWindow.open !== false;
  return (
    <div>
      <PageHeader icon={<Wallet />} title={t('contrib.title')} subtitle={t('contrib.sub')} />
      {!windowOpen && (
        <div className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">{t('contrib.windowClosed')}</div>
      )}
      {loading ? (
        <Card>
          <LoadingBlock />
        </Card>
      ) : current.length === 0 ? (
        <Card>
          <EmptyState
            title={t('contrib.notApproved')}
            action={
              <Link to="/app/businesses">
                <Button variant="outline">{t('nav.myBusiness')}</Button>
              </Link>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {current.map((c, i) => {
            const pct = (c.amount_paid / c.amount_due) * 100;
            return (
              <motion.div key={c.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}>
                <Card className="relative overflow-hidden">
                  <div
                    className={cn(
                      'absolute inset-x-0 top-0 h-1',
                      c.status === 'paid' ? 'bg-brand-500' : c.status === 'partial' ? 'bg-sun-400' : 'bg-rose-400',
                    )}
                  />
                  <div className="flex flex-col items-center gap-5 p-5 sm:flex-row sm:gap-6 sm:p-6">
                    <ProgressRing value={pct} size={118} />
                    <div className="w-full min-w-0 flex-1">
                      <p className="text-lg sm:truncate font-bold text-ink-900">{c.business_name}</p>
                      <div className="mt-1 flex items-center gap-2">
                        <Badge color="blue">
                          {t('common.level')} {c.level}
                        </Badge>
                        <StatusBadge status={c.status} />
                      </div>
                      <div className="mt-3 space-y-1 text-sm">
                        <div className="flex justify-between">
                          <span className="text-ink-400">{t('contrib.due')}</span>
                          <b>{rwf(c.amount_due)}</b>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-ink-400">{t('contrib.paid')}</span>
                          <b className="text-brand-600">{rwf(c.amount_paid)}</b>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-ink-400">{t('contrib.balance')}</span>
                          <b className="text-rose-600">{rwf(c.amount_due - c.amount_paid)}</b>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="border-t border-ink-100 bg-ink-50/50 px-6 py-4">
                    {c.status === 'paid' ? (
                      <p className="flex items-center gap-2 text-sm font-semibold text-brand-700">
                        <CheckCircle2 className="h-5 w-5" />
                        {t('contrib.fullyPaid', { year: c.year })}
                      </p>
                    ) : (
                      <Button
                        className="w-full"
                        size="lg"
                        disabled={!windowOpen}
                        onClick={() => setPaying(c)}
                        icon={<Wallet className="h-5 w-5" />}
                      >
                        {t('contrib.pay')}
                      </Button>
                    )}
                    <button
                      onClick={() => downloadFile(`/contributions/${c.id}/invoice`, `PSF-Invoice-${c.year}-${c.business_id}.pdf`)}
                      className="mt-3 flex w-full items-center justify-center gap-2 text-sm font-semibold text-brand-600 hover:underline"
                    >
                      <FileText className="h-4 w-4" /> {t('contrib.invoice')}
                    </button>
                  </div>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}

      <Card className="mt-6">
        <CardHeader title={t('contrib.history')} />
        {!pays?.data.length ? (
          <EmptyState />
        ) : (
          <Table head={[t('common.date'), t('business.name'), t('common.amount'), t('contrib.method'), t('common.status'), '']}>
            {pays.data.map((p) => (
              <tr key={p.id}>
                <Td>
                  {fmtDate(p.created_at, true)}
                  <p className="font-mono text-[11px] text-ink-400">{p.reference_id}</p>
                </Td>
                <Td>{p.business_name}</Td>
                <Td className="font-bold">{rwf(p.amount)}</Td>
                <Td>{methodLabel(p.method)}</Td>
                <Td>
                  <StatusBadge status={p.status} />
                </Td>
                <Td>
                  {p.status === 'success' ? (
                    <Button
                      size="sm"
                      variant="outline"
                      icon={<Download className="h-3.5 w-3.5" />}
                      onClick={() => downloadFile(`/payments/${p.reference_id}/receipt`, `${p.receipt_number}.pdf`)}
                    >
                      PDF
                    </Button>
                  ) : (
                    p.status === 'pending' && (
                      <Link to={`/app/payments/${p.reference_id}`}>
                        <Button size="sm" variant="ghost">
                          {t('common.view')}
                        </Button>
                      </Link>
                    )
                  )}
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      <PayModal
        c={paying}
        onClose={() => {
          setPaying(null);
          reload();
          reloadPays();
        }}
      />
    </div>
  );
}
function StaffContributions() {
  const { t } = useTranslation();
  const { meta, user, hasRole } = useAuth();
  const [sending, setSending] = useState(false);
  const sendReminders = async () => {
    setSending(true);
    try {
      const { data } = await api.post('/contributions/reminders');
      toast.success(t('contrib.remindersSent', { n: data.sent }));
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setSending(false);
    }
  };
  const [f, setF] = useState({ year: String(new Date().getFullYear()), status: '', district_id: '', level: '', q: '' });
  const [page, setPage] = useState(1);
  const qs = new URLSearchParams({ ...Object.fromEntries(Object.entries(f).filter(([, v]) => v)), page: String(page) }).toString();
  const { data, loading } = useFetch(`/contributions?${qs}`, [qs]);
  const set = (k) => (e) => {
    setF({ ...f, [k]: e.target.value });
    setPage(1);
  };
  return (
    <div>
      <PageHeader
        icon={<Wallet />}
        title={t('contrib.title')}
        subtitle={t('contrib.sub')}
        action={
          hasRole('president', 'vice_president', 'coordinator', 'admin', 'district_officer') && (
            <Button variant="gold" loading={sending} icon={<BellRing className="h-4 w-4" />} onClick={sendReminders}>
              {t('contrib.sendReminders')}
            </Button>
          )
        }
      />
      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <StatCard label={t('contrib.totalDue')} value={rwf(data?.summary.due)} icon={<Wallet className="h-5 w-5" />} accent="ink" />
        <StatCard
          label={t('contrib.totalPaid')}
          value={rwf(data?.summary.paid)}
          icon={<CheckCircle2 className="h-5 w-5" />}
          accent="brand"
          delay={0.05}
        />
        <StatCard
          label={t('dashboard.collectionRate')}
          value={`${data?.summary.due ? Math.round((data.summary.paid / data.summary.due) * 100) : 0}%`}
          icon={<ShieldCheck className="h-5 w-5" />}
          accent="sun"
          delay={0.1}
        />
      </div>
      <Card>
        <div className="grid gap-3 border-b border-ink-100 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-300" />
            <Input placeholder={t('common.search')} value={f.q} onChange={set('q')} className="pl-10" />
          </div>
          <Select value={f.year} onChange={set('year')}>
            {[0, 1, 2].map((d) => {
              const y = new Date().getFullYear() - d;
              return <option key={y}>{y}</option>;
            })}
          </Select>
          <Select value={f.status} onChange={set('status')}>
            <option value="">
              {t('common.status')}: {t('common.all')}
            </option>
            {['paid', 'partial', 'unpaid'].map((s) => (
              <option key={s} value={s}>
                {t(`status.${s}`)}
              </option>
            ))}
          </Select>
          {user?.role !== 'district_officer' ? (
            <Select value={f.district_id} onChange={set('district_id')}>
              <option value="">{t('common.allDistricts')}</option>
              {meta?.districts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
          ) : (
            <Select value={f.level} onChange={set('level')}>
              <option value="">{t('common.level')}</option>
              {meta?.levels.map((l) => (
                <option key={l.level}>{l.level}</option>
              ))}
            </Select>
          )}
        </div>
        {loading ? (
          <LoadingBlock />
        ) : !data?.data.length ? (
          <EmptyState />
        ) : (
          <Table
            head={[
              t('business.name'),
              t('common.district'),
              t('common.level'),
              t('contrib.due'),
              t('contrib.paid'),
              t('contrib.balance'),
              t('common.status'),
            ]}
          >
            {data.data.map((c) => (
              <tr key={c.id} className="hover:bg-ink-50/60">
                <Td>
                  <Link to={`/app/businesses/${c.business_id}`} className="font-semibold text-ink-900 hover:text-brand-600">
                    {c.business_name}
                  </Link>
                </Td>
                <Td>{c.district_name}</Td>
                <Td>{c.level}</Td>
                <Td>{num(c.amount_due)}</Td>
                <Td className="font-semibold text-brand-700">{num(c.amount_paid)}</Td>
                <Td className="text-rose-600">{num(c.amount_due - c.amount_paid)}</Td>
                <Td>
                  <StatusBadge status={c.status} />
                </Td>
              </tr>
            ))}
          </Table>
        )}
        <Pagination page={page} total={data?.total} limit={20} onPage={setPage} />
      </Card>
    </div>
  );
}
export default function Contributions() {
  const { user } = useAuth();
  return user?.role === 'business_owner' ? <OwnerContributions /> : <StaffContributions />;
}
/* ============================== STAFF PAYMENTS LIST ============================== */
export function PaymentsPage() {
  const { t } = useTranslation();
  const [f, setF] = useState({ status: '', q: '' });
  const [page, setPage] = useState(1);
  const qs = new URLSearchParams({ ...Object.fromEntries(Object.entries(f).filter(([, v]) => v)), page: String(page) }).toString();
  const { data, loading } = useFetch(`/payments?${qs}`, [qs]);
  return (
    <div>
      <PageHeader icon={<CreditCard />} title={t('payments.title')} subtitle={t('payments.sub')} />
      <Card>
        <div className="flex flex-col gap-3 border-b border-ink-100 p-4 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-300" />
            <Input
              placeholder={`${t('contrib.reference')}, ${t('business.name')}…`}
              value={f.q}
              onChange={(e) => {
                setF({ ...f, q: e.target.value });
                setPage(1);
              }}
              className="pl-10"
            />
          </div>
          <Select
            value={f.status}
            onChange={(e) => {
              setF({ ...f, status: e.target.value });
              setPage(1);
            }}
            className="sm:w-52"
          >
            <option value="">
              {t('common.status')}: {t('common.all')}
            </option>
            {['pending', 'success', 'failed', 'cancelled'].map((s) => (
              <option key={s} value={s}>
                {t(`status.${s}`)}
              </option>
            ))}
          </Select>
        </div>
        {loading ? (
          <LoadingBlock />
        ) : !data?.data.length ? (
          <EmptyState />
        ) : (
          <Table
            head={[
              t('contrib.reference'),
              t('business.name'),
              t('common.amount'),
              t('contrib.method'),
              t('payments.source'),
              t('common.status'),
              '',
            ]}
          >
            {data.data.map((p) => (
              <tr key={p.id} className="hover:bg-ink-50/60">
                <Td>
                  <p className="font-mono text-xs">{p.reference_id}</p>
                  <p className="text-xs text-ink-400">{fmtDate(p.created_at, true)}</p>
                </Td>
                <Td>
                  {p.business_name}
                  <p className="text-xs text-ink-400">{p.year}</p>
                </Td>
                <Td className="font-bold">{rwf(p.amount)}</Td>
                <Td>{methodLabel(p.method)}</Td>
                <Td className="text-xs">
                  {p.confirmation_source || '—'}
                  {p.provider_txn_id && <p className="font-mono text-[11px] text-ink-400">{p.provider_txn_id}</p>}
                </Td>
                <Td>
                  <StatusBadge status={p.status} />
                </Td>
                <Td>
                  <Link to={`/app/payments/${p.reference_id}`}>
                    <Button size="sm" variant="outline">
                      {t('common.view')}
                    </Button>
                  </Link>
                </Td>
              </tr>
            ))}
          </Table>
        )}
        <Pagination page={page} total={data?.total} limit={20} onPage={setPage} />
      </Card>
    </div>
  );
}
