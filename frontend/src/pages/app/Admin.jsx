import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  Award,
  Building2,
  ClipboardList,
  FileBarChart,
  KeyRound,
  Lock,
  Plus,
  Printer,
  ScrollText,
  Search,
  SettingsIcon,
  ShieldCheck,
  Sparkles,
  UserCog,
  Wallet,
  Envelope,
} from '../../components/icons';
import { api, errMsg } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { LANGUAGES } from '../../i18n';
import { ThemePicker } from '../../context/ThemeContext';
import PasswordField, { isStrongPassword } from '../../components/PasswordField';
import { useGuide } from '../../components/GuideChooser';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Field,
  Input,
  LoadingBlock,
  Modal,
  PageHeader,
  Pagination,
  Select,
  StatCard,
  StatusBadge,
  Table,
  Td,
  useFetch,
} from '../../components/ui';
import { cn, fmtDate, num, rwf, timeAgo } from '../../lib/format';
/* eslint-disable @typescript-eslint/no-explicit-any */
const COLORS = ['#0e7c66', '#f5c542', '#1e88e5', '#8b5cf6', '#f43f5e', '#46608a', '#10ad8c', '#e0a91c', '#9fb1cc'];
const tip = {
  contentStyle: {
    borderRadius: 12,
    border: '1px solid rgb(var(--ink-100))',
    background: 'rgb(var(--surface))',
    color: 'rgb(var(--ink-900))',
    fontSize: 12,
  },
};
function ChartCard({ title, children, empty }) {
  return (
    <Card className="break-inside-avoid">
      <CardHeader title={title} />
      <div className="h-72 p-4">{empty ? <EmptyState /> : <ResponsiveContainer>{children}</ResponsiveContainer>}</div>
    </Card>
  );
}
export function Reports() {
  const { t } = useTranslation();
  const y = new Date().getFullYear();
  const [f, setF] = useState({ year: String(y), from: `${y}-01-01`, to: `${y}-12-31` });
  const { data: r, loading } = useFetch(`/reports?${new URLSearchParams(f)}`, [f.year, f.from, f.to]);
  const n = (a, k = 'n') => a.map((x) => ({ ...x, [k]: Number(x[k]), label: String(x.label) }));
  return (
    <div>
      <PageHeader
        icon={<FileBarChart />}
        title={t('rep.title')}
        subtitle={t('rep.sub')}
        action={
          <Button variant="outline" icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
            {t('rep.print')}
          </Button>
        }
      />
      <Card className="no-print mb-5 grid gap-3 p-4 sm:grid-cols-3">
        <Field label={t('common.year')}>
          <Select
            value={f.year}
            onChange={(e) => setF({ year: e.target.value, from: `${e.target.value}-01-01`, to: `${e.target.value}-12-31` })}
          >
            {[0, 1, 2].map((d) => (
              <option key={d}>{y - d}</option>
            ))}
          </Select>
        </Field>
        <Field label={t('rep.from')}>
          <Input type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} />
        </Field>
        <Field label={t('rep.to')}>
          <Input type="date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} />
        </Field>
      </Card>
      {loading || !r ? (
        <Card>
          <LoadingBlock rows={6} />
        </Card>
      ) : (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label={t('rep.collected')}
              value={rwf(r.totals.total)}
              sub={`${num(r.totals.n)} ${t('nav.payments').toLowerCase()}`}
              icon={<Wallet className="h-5 w-5" />}
            />
            <StatCard
              label={t('dashboard.totalBusinesses')}
              value={num(r.byDistrict.reduce((s, x) => s + Number(x.businesses), 0))}
              icon={<Building2 className="h-5 w-5" />}
              accent="ink"
              delay={0.05}
            />
            <StatCard
              label={t('rep.certs')}
              value={num(r.certs.reduce((s, x) => s + Number(x.n), 0))}
              icon={<Award className="h-5 w-5" />}
              accent="sun"
              delay={0.1}
            />
            <StatCard
              label={t('nav.complaints')}
              value={num(r.complaints.reduce((s, x) => s + Number(x.n), 0))}
              icon={<ClipboardList className="h-5 w-5" />}
              accent="rose"
              delay={0.15}
            />
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <ChartCard title={t('rep.byDistrict')} empty={!r.byDistrict.length}>
              <BarChart data={n(r.byDistrict, 'businesses').map((x) => ({ ...x, approved: Number(x.approved) }))}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--ink-100))" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip {...tip} />
                <Legend />
                <Bar dataKey="businesses" fill="#46608a" radius={[6, 6, 0, 0]} />
                <Bar dataKey="approved" fill="#0e7c66" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ChartCard>
            <ChartCard title={t('rep.contrib')} empty={!r.contribStatus.length}>
              <PieChart>
                <Pie
                  data={n(r.contribStatus)}
                  dataKey="n"
                  nameKey="label"
                  innerRadius={60}
                  outerRadius={95}
                  paddingAngle={3}
                  label={({ name }) => t(`status.${name}`)}
                >
                  {r.contribStatus.map((c) => (
                    <Cell key={c.label} fill={{ paid: '#10ad8c', partial: '#f5c542', unpaid: '#f43f5e' }[c.label] || '#9fb1cc'} />
                  ))}
                </Pie>
                <Tooltip {...tip} />
              </PieChart>
            </ChartCard>
            <ChartCard title={t('rep.byCategory')} empty={!r.byCategory.length}>
              <BarChart data={n(r.byCategory)} layout="vertical" margin={{ left: 30 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--ink-100))" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="label" width={150} tick={{ fontSize: 11 }} />
                <Tooltip {...tip} />
                <Bar dataKey="n" fill="#1e88e5" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ChartCard>
            <ChartCard title={t('rep.byLevel')} empty={!r.byLevel.length}>
              <BarChart data={n(r.byLevel)}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--ink-100))" vertical={false} />
                <XAxis dataKey="label" tickFormatter={(v) => `L${v}`} />
                <YAxis allowDecimals={false} />
                <Tooltip {...tip} />
                <Bar dataKey="n" radius={[6, 6, 0, 0]}>
                  {r.byLevel.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ChartCard>
            <ChartCard title={t('rep.training')} empty={!r.training.length}>
              <BarChart
                data={r.training.map((x) => ({
                  label: x.label.slice(0, 22),
                  registered: Number(x.registered),
                  attended: Number(x.attended || 0),
                  completed: Number(x.completed || 0),
                }))}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--ink-100))" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} />
                <Tooltip {...tip} />
                <Legend />
                <Bar dataKey="registered" fill="#9fb1cc" radius={[4, 4, 0, 0]} />
                <Bar dataKey="attended" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="completed" fill="#0e7c66" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ChartCard>
            <ChartCard title={t('rep.complaints')} empty={!r.complaints.length}>
              <PieChart>
                <Pie data={n(r.complaints)} dataKey="n" nameKey="label" outerRadius={95} label={({ name }) => t(`status.${name}`)}>
                  {r.complaints.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip {...tip} />
              </PieChart>
            </ChartCard>
          </div>
          <div className="grid gap-5 lg:grid-cols-3">
            {[
              [t('rep.events'), r.events, ['events', 'registered', 'attended']],
              [t('rep.verifications'), r.verifications, ['n']],
              [t('rep.opps'), r.opportunities, ['published', 'interests']],
            ].map(([title, rows, cols]) => (
              <Card key={title}>
                <CardHeader title={title} />
                {!rows.length ? (
                  <EmptyState />
                ) : (
                  <ul className="divide-y divide-ink-100">
                    {rows.map((x) => (
                      <li key={x.label} className="flex items-center justify-between px-5 py-3 text-sm">
                        <StatusBadge status={x.label} />
                        <span className="flex gap-3">
                          {cols.map((c) => (
                            <b key={c}>{num(x[c])}</b>
                          ))}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
const ROLES = ['president', 'vice_president', 'coordinator', 'district_officer', 'admin', 'business_owner'];
export function Users() {
  const { t } = useTranslation();
  const { meta, hasRole, user: me } = useAuth();
  const [q, setQ] = useState({ q: '', role: '' });
  const [page, setPage] = useState(1);
  const qs = new URLSearchParams({ ...Object.fromEntries(Object.entries(q).filter(([, v]) => v)), page: String(page) }).toString();
  const { data, loading, reload } = useFetch(`/users?${qs}`, [qs]);
  const [open, setOpen] = useState(false);
  const [pw, setPw] = useState(null);
  const [newPw, setNewPw] = useState('');
  const [f, setF] = useState({ full_name: '', email: '', phone: '', role: 'coordinator', district_id: '', language: 'rw', password: '' });
  const admin = hasRole('admin');
  const create = async () => {
    try {
      await api.post('/users', f);
      toast.success(t('settings.saved'));
      setOpen(false);
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };
  const patch = async (id, body) => {
    try {
      await api.patch(`/users/${id}`, body);
      reload();
      toast.success(t('settings.saved'));
    } catch (e) {
      toast.error(errMsg(e));
    }
  };
  return (
    <div>
      <PageHeader
        icon={<UserCog />}
        title={t('users.title')}
        subtitle={t('users.sub')}
        action={
          admin && (
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => setOpen(true)}>
              {t('users.new')}
            </Button>
          )
        }
      />
      <Card>
        <div className="flex flex-col gap-3 border-b border-ink-100 p-4 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-300" />
            <Input placeholder={t('common.search')} value={q.q} onChange={(e) => setQ({ ...q, q: e.target.value })} className="pl-10" />
          </div>
          <Select value={q.role} onChange={(e) => setQ({ ...q, role: e.target.value })} className="sm:w-56">
            <option value="">
              {t('common.role')}: {t('common.all')}
            </option>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {t(`roles.${r}`)}
              </option>
            ))}
          </Select>
        </div>
        {loading ? (
          <LoadingBlock />
        ) : !data?.data.length ? (
          <EmptyState />
        ) : (
          <Table head={[t('common.name'), t('common.role'), t('common.district'), t('users.lastLogin'), t('common.status'), '']}>
            {data.data.map((u) => (
              <tr key={u.id} className="hover:bg-ink-50/60">
                <Td>
                  <p className="font-semibold text-ink-900">{u.full_name}</p>
                  <p className="text-xs text-ink-400">{u.email || u.phone}</p>
                </Td>
                <Td>
                  {admin && u.id !== me?.id ? (
                    <Select value={u.role} onChange={(e) => patch(u.id, { role: e.target.value })} className="!py-1.5 text-xs">
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {t(`roles.${r}`)}
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <Badge color="blue">{t(`roles.${u.role}`)}</Badge>
                  )}
                </Td>
                <Td className="text-xs">{u.district_name || '—'}</Td>
                <Td className="text-xs">{u.last_login_at ? timeAgo(u.last_login_at) : '—'}</Td>
                <Td>
                  <StatusBadge status={u.is_active ? 'active' : 'inactive'} />
                </Td>
                <Td>
                  {admin && u.id !== me?.id && (
                    <div className="flex gap-1.5">
                      <Button size="sm" variant="outline" onClick={() => patch(u.id, { is_active: !u.is_active })}>
                        {u.is_active ? t('users.disable') : t('users.enable')}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setPw(u)}>
                        <KeyRound className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </Td>
              </tr>
            ))}
          </Table>
        )}
        <Pagination page={page} total={data?.total} limit={20} onPage={setPage} />
      </Card>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={t('users.new')}
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button disabled={!f.full_name || !isStrongPassword(f.password) || (!f.email && !f.phone)} onClick={create}>
              {t('common.create')}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('auth.fullName')} required className="sm:col-span-2">
            <Input value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} />
          </Field>
          <Field label={t('common.email')}>
            <Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
          </Field>
          <Field label={t('common.phone')}>
            <Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
          </Field>
          <Field label={t('common.role')}>
            <Select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {t(`roles.${r}`)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('common.district')} required={f.role === 'district_officer'}>
            <Select value={f.district_id} onChange={(e) => setF({ ...f, district_id: e.target.value })}>
              <option value="">—</option>
              {meta?.districts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('settings.language')}>
            <Select value={f.language} onChange={(e) => setF({ ...f, language: e.target.value })}>
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('auth.password')} required hint={t('auth.passwordHint')}>
            <PasswordField value={f.password} onChange={(v) => setF({ ...f, password: v })} />
          </Field>
        </div>
      </Modal>
      <Modal
        open={!!pw}
        onClose={() => setPw(null)}
        title={`${t('users.resetPw')} · ${pw?.full_name || ''}`}
        size="sm"
        footer={
          <Button
            disabled={!isStrongPassword(newPw)}
            onClick={async () => {
              await patch(pw.id, { password: newPw });
              setPw(null);
              setNewPw('');
            }}
          >
            {t('common.save')}
          </Button>
        }
      >
        <Field label={t('auth.newPassword')} hint={t('auth.passwordHint')}>
          <PasswordField value={newPw} onChange={setNewPw} />
        </Field>
      </Modal>
    </div>
  );
}
export function AuditLogs() {
  const { t } = useTranslation();
  const [q, setQ] = useState({ action: '', entity: '' });
  const [page, setPage] = useState(1);
  const qs = new URLSearchParams({
    ...Object.fromEntries(Object.entries(q).filter(([, v]) => v)),
    page: String(page),
    limit: '30',
  }).toString();
  const { data, loading } = useFetch(`/audit-logs?${qs}`, [qs]);
  const entityColor = { payment: 'green', business: 'blue', certificate: 'amber', user: 'violet', complaint: 'red' };
  return (
    <div>
      <PageHeader icon={<ScrollText />} title={t('audit.title')} subtitle={t('audit.sub')} />
      <Card>
        <div className="flex flex-col gap-3 border-b border-ink-100 p-4 sm:flex-row">
          <Input
            placeholder={`${t('audit.action')} (e.g. payment.confirmed)`}
            value={q.action}
            onChange={(e) => setQ({ ...q, action: e.target.value })}
          />
          <Select value={q.entity} onChange={(e) => setQ({ ...q, entity: e.target.value })} className="sm:w-56">
            <option value="">
              {t('audit.entity')}: {t('common.all')}
            </option>
            {[
              'payment',
              'business',
              'certificate',
              'user',
              'complaint',
              'announcement',
              'training',
              'discussion',
              'opportunity',
              'event',
            ].map((e) => (
              <option key={e}>{e}</option>
            ))}
          </Select>
        </div>
        {loading ? (
          <LoadingBlock />
        ) : !data?.data.length ? (
          <EmptyState />
        ) : (
          <Table head={[t('common.date'), t('audit.user'), t('audit.action'), t('audit.entity'), t('common.details'), t('audit.ip')]}>
            {data.data.map((a) => (
              <tr key={a.id} className="align-top hover:bg-ink-50/60">
                <Td className="whitespace-nowrap text-xs">{fmtDate(a.created_at, true)}</Td>
                <Td>
                  <p className="text-sm font-semibold">{a.user_name || 'System / gateway'}</p>
                  {a.user_role && <p className="text-xs text-ink-400">{t(`roles.${a.user_role}`)}</p>}
                </Td>
                <Td className="font-mono text-xs">{a.action}</Td>
                <Td>
                  <Badge color={entityColor[a.entity] || 'gray'}>
                    {a.entity} #{a.entity_id}
                  </Badge>
                </Td>
                <Td className="max-w-xs">
                  <code className="line-clamp-2 break-all text-[11px] text-ink-500">
                    {a.details ? (typeof a.details === 'string' ? a.details : JSON.stringify(a.details)) : '—'}
                  </code>
                </Td>
                <Td className="font-mono text-xs">{a.ip_address || '—'}</Td>
              </tr>
            ))}
          </Table>
        )}
        <Pagination page={page} total={data?.total} limit={30} onPage={setPage} />
      </Card>
    </div>
  );
}
export function Settings() {
  const { t, i18n } = useTranslation();
  const { user, setUser } = useAuth();
  const [p, setP] = useState({ full_name: user?.full_name || '', email: user?.email || '' });
  const [pw, setPw] = useState({ current_password: '', new_password: '' });
  const save = async (body) => {
    try {
      const { data } = await api.patch('/auth/me', body);
      setUser(data.user);
      toast.success(t('settings.saved'));
    } catch (e) {
      toast.error(errMsg(e));
    }
  };
  const changePw = async () => {
    try {
      await api.post('/auth/change-password', pw);
      setPw({ current_password: '', new_password: '' });
      toast.success(t('settings.saved'));
    } catch (e) {
      toast.error(errMsg(e));
    }
  };
  const { openGuide } = useGuide();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader icon={<SettingsIcon />} title={t('settings.title')} />
      <div className="space-y-5">
        <Card>
          <CardHeader title={t('settings.profile')} subtitle={`${t(`roles.${user?.role}`)} · ${user?.phone || ''}`} />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field label={t('auth.fullName')}>
              <Input value={p.full_name} onChange={(e) => setP({ ...p, full_name: e.target.value })} />
            </Field>
            <Field label={t('common.email')}>
              <Input type="email" value={p.email} onChange={(e) => setP({ ...p, email: e.target.value })} />
            </Field>
            <div className="sm:col-span-2">
              <Button onClick={() => save(p)}>{t('common.save')}</Button>
            </div>
          </div>
        </Card>
        <Card className="flex flex-col items-start gap-4 p-5 sm:flex-row sm:items-center">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600">
            <i className="bi bi-journal-bookmark text-xl" />
          </span>
          <div className="flex-1">
            <p className="font-bold text-ink-900">{t('guideUi.help')}</p>
            <p className="text-sm text-ink-500">
              {t('guideUi.webD')} · {t('guideUi.pdfD')}
            </p>
          </div>
          <Button onClick={openGuide}>{t('guideUi.open')}</Button>
        </Card>
        <Card>
          <CardHeader title={t('settings.theme')} />
          <div className="p-5">
            <ThemePicker labels={{ light: t('settings.light'), dark: t('settings.dark'), system: t('settings.system') }} />
          </div>
        </Card>
        <Card>
          <CardHeader title={t('settings.language')} />
          <div className="grid gap-3 p-5 sm:grid-cols-3">
            {LANGUAGES.map((l) => (
              <button
                key={l.code}
                onClick={() => {
                  i18n.changeLanguage(l.code);
                  localStorage.setItem('psf_lang_manual', '1');
                  save({ language: l.code });
                }}
                className={cn(
                  'flex items-center gap-3 rounded-2xl border-2 p-4 text-left transition',
                  i18n.language === l.code ? 'border-brand-500 bg-brand-50' : 'border-ink-100 hover:border-ink-200',
                )}
              >
                <span className="text-2xl">{l.flag}</span>
                <span className="font-semibold">{l.label}</span>
              </button>
            ))}
          </div>
        </Card>
        <Card>
          <CardHeader title={t('settings.security')} subtitle={t('settings.changePassword')} />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field label={t('settings.current')}>
              <PasswordField
                withStrength={false}
                autoComplete="current-password"
                value={pw.current_password}
                onChange={(v) => setPw({ ...pw, current_password: v })}
              />
            </Field>
            <Field label={t('auth.newPassword')} hint={t('auth.passwordHint')}>
              <PasswordField value={pw.new_password} onChange={(v) => setPw({ ...pw, new_password: v })} />
            </Field>
            <div className="sm:col-span-2">
              <Button
                variant="secondary"
                icon={<Lock className="h-4 w-4" />}
                disabled={!pw.current_password || !isStrongPassword(pw.new_password)}
                onClick={changePw}
              >
                {t('settings.changePassword')}
              </Button>
            </div>
          </div>
        </Card>
        <p className="flex items-center justify-center gap-2 text-xs text-ink-400">
          <ShieldCheck className="h-4 w-4" />
          PSF Ngoma · <Sparkles className="h-3 w-3" /> Future Innovatech Ltd
        </p>
      </div>
    </div>
  );
}

export function Messages() {
  const { t } = useTranslation();
  const { data, loading, reload } = useFetch('/contact-messages');
  const toggle = async (m) => {
    await api.patch(`/contact-messages/${m.id}`, { handled: !m.handled });
    reload();
  };
  return (
    <div>
      <PageHeader icon={<Envelope />} title={t('nav.messages')} subtitle={t('contact.sub')} />
      <Card>
        {loading ? (
          <LoadingBlock />
        ) : !data?.length ? (
          <EmptyState icon={<Envelope className="h-7" />} />
        ) : (
          <ul className="divide-y divide-ink-100">
            {data.map((m) => (
              <li key={m.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start">
                <span className={cn('mt-1 hidden h-2.5 w-2.5 shrink-0 rounded-full sm:block', m.handled ? 'bg-ink-200' : 'bg-brand-500')} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-bold text-ink-900">{m.name}</p>
                    <Badge color="blue">{m.subject}</Badge>
                    <span className="text-xs text-ink-400">{timeAgo(m.created_at)}</span>
                  </div>
                  <p className="mt-1 text-xs text-ink-500">{[m.email, m.phone].filter(Boolean).join(' · ')}</p>
                  <p className="mt-2 whitespace-pre-line text-sm text-ink-700">{m.message}</p>
                </div>
                <div className="flex gap-2">
                  {m.email && (
                    <a href={`mailto:${m.email}?subject=Re: ${encodeURIComponent(m.subject)}`}>
                      <Button size="sm" variant="outline">
                        {t('disc.reply')}
                      </Button>
                    </a>
                  )}
                  <Button size="sm" variant={m.handled ? 'ghost' : 'primary'} onClick={() => toggle(m)}>
                    {m.handled ? t('status.open') : t('status.resolved')}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
