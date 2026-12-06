import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  ArrowRight,
  Award,
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  GraduationCap,
  Plus,
  TrendingUp,
  Wallet,
} from '../../components/icons';
import { useAuth } from '../../context/AuthContext';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  LoadingBlock,
  ProgressRing,
  StatCard,
  StatusBadge,
  useFetch,
} from '../../components/ui';
import { fmtDate, num, rwf, timeAgo } from '../../lib/format';
function OwnerDashboard({ d }) {
  const { t } = useTranslation();
  const contributions = d.contributions;
  const open = d.complaints.filter((c) => !['resolved', 'rejected'].includes(c.status)).reduce((s, c) => s + c.n, 0);
  return (
    <div className="space-y-6">
      {d.businesses.length === 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden rounded-3xl bg-navy-900 p-8 text-white"
        >
          <Building2 className="absolute -right-4 -top-4 h-40 w-40 text-white/5" />
          <div className="relative max-w-lg">
            <h2 className="text-2xl font-bold">{t('dashboard.registerFirst')}</h2>
            <p className="mt-2 text-ink-300">{t('dashboard.registerFirstSub')}</p>
            <Link to="/app/businesses/new">
              <Button variant="gold" size="lg" className="mt-6" icon={<Plus className="h-5 w-5" />}>
                {t('business.register')}
              </Button>
            </Link>
          </div>
        </motion.div>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        {contributions.map((c, i) => {
          const pct = (c.amount_paid / c.amount_due) * 100;
          return (
            <motion.div
              key={c.id}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
              className="lg:col-span-2"
            >
              <Card className="overflow-hidden">
                <div className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center">
                  <ProgressRing value={pct} size={132}>
                    <div>
                      <p className="text-2xl font-bold text-ink-900">{Math.round(pct)}%</p>
                      <p className="text-[11px] text-ink-400">{t('dashboard.paid')}</p>
                    </div>
                  </ProgressRing>
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm text-ink-400">{t('dashboard.contribution', { year: c.year })}</p>
                      <StatusBadge status={c.status} />
                    </div>
                    <p className="mt-1 text-xl font-bold text-ink-900">{c.business_name}</p>
                    <div className="mt-4 grid grid-cols-3 gap-3 text-sm">
                      <div>
                        <p className="text-ink-400">{t('contrib.due')}</p>
                        <p className="font-bold">{rwf(c.amount_due)}</p>
                      </div>
                      <div>
                        <p className="text-ink-400">{t('dashboard.paid')}</p>
                        <p className="font-bold text-brand-600">{rwf(c.amount_paid)}</p>
                      </div>
                      <div>
                        <p className="text-ink-400">{t('dashboard.remaining')}</p>
                        <p className="font-bold text-rose-600">{rwf(Math.max(0, c.amount_due - c.amount_paid))}</p>
                      </div>
                    </div>
                  </div>
                  {c.status !== 'paid' && (
                    <Link to="/app/contributions">
                      <Button size="lg" icon={<Wallet className="h-5 w-5" />}>
                        {t('dashboard.payNow')}
                      </Button>
                    </Link>
                  )}
                </div>
              </Card>
            </motion.div>
          );
        })}
        <div className={contributions.length ? '' : 'lg:col-span-3'}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            <StatCard label={t('dashboard.certificates')} value={d.certificates} icon={<Award className="h-5 w-5" />} accent="sun" />
            <StatCard
              label={t('dashboard.openComplaints')}
              value={open}
              icon={<ClipboardList className="h-5 w-5" />}
              accent="sky"
              delay={0.05}
            />
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader
            title={t('nav.myBusiness')}
            action={
              <Link to="/app/businesses" className="text-sm font-semibold text-brand-600">
                {t('common.seeAll')}
              </Link>
            }
          />
          {d.businesses.length === 0 ? (
            <EmptyState />
          ) : (
            <ul className="divide-y divide-ink-100">
              {d.businesses.map((b) => (
                <li key={b.id}>
                  <Link to={`/app/businesses/${b.id}`} className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-ink-50">
                    <div className="grid h-10 w-10 place-items-center rounded-xl bg-ink-100 text-ink-600">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <div className="flex-1">
                      <p className="font-semibold text-ink-800">{b.name}</p>
                      <p className="text-xs text-ink-400">
                        {t('common.level')} {b.level}
                      </p>
                    </div>
                    <StatusBadge status={b.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <CardHeader title={t('dashboard.upcoming')} />
          {d.upcoming.length === 0 ? (
            <EmptyState icon={<CalendarDays className="h-7 w-7" />} />
          ) : (
            <ul className="divide-y divide-ink-100">
              {d.upcoming.map((u) => (
                <li key={u.kind + u.id} className="flex items-center gap-4 px-5 py-3.5">
                  <div className="w-12 shrink-0 rounded-xl bg-brand-50 py-1.5 text-center text-brand-700">
                    <p className="text-[10px] font-bold uppercase">
                      {new Date(u.starts_at.replace(' ', 'T')).toLocaleString('en', { month: 'short' })}
                    </p>
                    <p className="text-lg font-bold leading-none">{new Date(u.starts_at.replace(' ', 'T')).getDate()}</p>
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-ink-800">{u.title}</p>
                    <p className="text-xs text-ink-400">{fmtDate(u.starts_at, true)}</p>
                  </div>
                  <Badge color={u.kind === 'training' ? 'violet' : 'blue'}>
                    {u.kind === 'training' ? <GraduationCap className="h-3 w-3" /> : <CalendarDays className="h-3 w-3" />}{' '}
                    {t(u.kind === 'training' ? 'ann.cat_training' : u.kind === 'meeting' ? 'events.meeting' : 'events.exhibition')}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card>
        <CardHeader title={t('dashboard.recent')} />
        {d.notifications.length === 0 ? (
          <EmptyState />
        ) : (
          <ul className="divide-y divide-ink-100">
            {d.notifications.map((n) => (
              <li key={n.id} className="flex items-start gap-3 px-5 py-3.5">
                <span className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-ink-50 text-ink-500">
                  <CheckCircle2 className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-ink-800">{n.title}</p>
                  <p className="text-sm text-ink-500">{n.body}</p>
                  <p className="mt-0.5 text-xs text-ink-400">{timeAgo(n.created_at)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
const PIE = { paid: '#10ad8c', partial: '#f5c542', unpaid: '#f43f5e' };
function StaffDashboard({ d }) {
  const { t } = useTranslation();
  const biz = d.businesses;
  const total = biz.reduce((s, r) => s + r.n, 0);
  const pending = biz.find((r) => r.status === 'pending')?.n || 0;
  const contrib = d.contributions;
  const due = contrib.reduce((s, r) => s + Number(r.due || 0), 0);
  const paid = contrib.reduce((s, r) => s + Number(r.paid || 0), 0);
  const monthly = d.monthlyPayments.map((x) => ({ ...x, total: Number(x.total) }));
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={t('dashboard.totalBusinesses')} value={num(total)} icon={<Building2 className="h-5 w-5" />} accent="ink" />
        <StatCard
          label={t('dashboard.pendingReview')}
          value={num(pending)}
          icon={<Clock className="h-5 w-5" />}
          accent="sun"
          delay={0.05}
        />
        <StatCard
          label={t('dashboard.collected')}
          value={rwf(paid)}
          icon={<Wallet className="h-5 w-5" />}
          accent="brand"
          delay={0.1}
          sub={`${t('contrib.totalDue')}: ${rwf(due)}`}
        />
        <StatCard
          label={t('dashboard.collectionRate')}
          value={`${due ? Math.round((paid / due) * 100) : 0}%`}
          icon={<TrendingUp className="h-5 w-5" />}
          accent="sky"
          delay={0.15}
          sub={`${num(d.certificates)} ${t('nav.certificates').toLowerCase()}`}
        />
      </div>
      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title={t('dashboard.monthly')} />
          <div className="h-72 p-4">
            {monthly.length === 0 ? (
              <EmptyState />
            ) : (
              <ResponsiveContainer>
                <AreaChart data={monthly} margin={{ left: 8, right: 8, top: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--ink-100))" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: 'rgb(var(--ink-400))' }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 12, fill: 'rgb(var(--ink-400))' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => (v >= 1000 ? `${v / 1000}k` : v)}
                  />
                  <Tooltip
                    formatter={(v) => rwf(Number(v))}
                    contentStyle={{
                      borderRadius: 12,
                      border: '1px solid rgb(var(--ink-100))',
                      background: 'rgb(var(--surface))',
                      color: 'rgb(var(--ink-900))',
                    }}
                  />
                  <Area type="monotone" dataKey="total" stroke="#0e7c66" strokeWidth={2.5} fill="#10ad8c" fillOpacity={0.12} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
        <Card>
          <CardHeader title={t('dashboard.contribStatus')} subtitle={String(d.year)} />
          <div className="h-52">
            {contrib.length === 0 ? (
              <EmptyState />
            ) : (
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={contrib} dataKey="n" nameKey="status" innerRadius={55} outerRadius={80} paddingAngle={3}>
                    {contrib.map((c) => (
                      <Cell key={c.status} fill={PIE[c.status] || '#9fb1cc'} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v, n) => [v, t(`status.${n}`)]} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="space-y-2 px-5 pb-5">
            {contrib.map((c) => (
              <div key={c.status} className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: PIE[c.status] }} />
                  {t(`status.${c.status}`)}
                </span>
                <b>{num(c.n)}</b>
              </div>
            ))}
          </div>
        </Card>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader
            title={t('dashboard.reviewQueue')}
            action={
              <Link to="/app/businesses?status=pending" className="text-sm font-semibold text-brand-600">
                {t('common.seeAll')}
              </Link>
            }
          />
          {d.pendingReviews.length === 0 ? (
            <EmptyState icon={<CheckCircle2 className="h-7 w-7" />} />
          ) : (
            <ul className="divide-y divide-ink-100">
              {d.pendingReviews.map((b) => (
                <li key={b.id} className="flex items-center gap-3 px-5 py-3.5">
                  <div className="flex-1">
                    <p className="font-semibold text-ink-800">{b.name}</p>
                    <p className="text-xs text-ink-400">
                      {b.district_name} · {timeAgo(b.created_at)}
                    </p>
                  </div>
                  <Link to={`/app/businesses/${b.id}`}>
                    <Button size="sm" variant="outline">
                      {t('dashboard.review')} <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <CardHeader
            title={t('dashboard.recentPayments')}
            action={
              <Link to="/app/payments" className="text-sm font-semibold text-brand-600">
                {t('common.seeAll')}
              </Link>
            }
          />
          {d.recentPayments.length === 0 ? (
            <EmptyState />
          ) : (
            <ul className="divide-y divide-ink-100">
              {d.recentPayments.map((p) => (
                <li key={p.reference_id}>
                  <Link to={`/app/payments/${p.reference_id}`} className="flex items-center gap-3 px-5 py-3.5 hover:bg-ink-50">
                    <div className="flex-1">
                      <p className="font-semibold text-ink-800">{p.business_name}</p>
                      <p className="font-mono text-xs text-ink-400">{p.reference_id}</p>
                    </div>
                    <p className="font-bold">{rwf(p.amount)}</p>
                    <StatusBadge status={p.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
export default function Dashboard() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const { data, loading } = useFetch('/dashboard');
  const year = new Date().getFullYear();
  const hour = new Date().getHours();
  return (
    <div>
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mb-7">
        <p className="text-sm font-semibold text-brand-600">
          {new Date().toLocaleDateString({ fr: 'fr-FR', en: 'en-GB', rw: 'en-GB' }[i18n.language] || 'en-GB', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          })}{' '}
          {hour < 12 ? '☀️' : hour < 18 ? '🌤️' : '🌙'}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink-900 sm:text-3xl">
          {t('dashboard.hello', { name: user?.full_name.split(' ')[0] })}
        </h1>
        <p className="mt-1 text-ink-500">
          {user?.role === 'business_owner' ? t('dashboard.ownerSub', { year }) : t('dashboard.staffSub', { year })}
        </p>
      </motion.div>
      {loading || !data ? (
        <Card>
          <LoadingBlock rows={5} />
        </Card>
      ) : data.role === 'owner' ? (
        <OwnerDashboard d={data} />
      ) : (
        <StaffDashboard d={data} />
      )}
    </div>
  );
}
