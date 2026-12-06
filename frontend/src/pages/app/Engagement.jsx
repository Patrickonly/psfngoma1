import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  BadgeCheck,
  Building2,
  ClipboardList,
  Copy,
  EyeOff,
  Flag,
  Lightbulb,
  Lock,
  Megaphone,
  MessageCircle,
  MessagesSquare,
  Plus,
  Send,
  Sparkles,
  ExternalLink,
  Search,
} from '../../components/icons';
import { api, errMsg } from '../../lib/api';
import { useAuth, LEADERS } from '../../context/AuthContext';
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
  Segmented,
  Select,
  StatusBadge,
  Table,
  Td,
  Textarea,
  useFetch,
} from '../../components/ui';
import { cn, daysUntil, fmtDate, initials, timeAgo } from '../../lib/format';
/* eslint-disable @typescript-eslint/no-explicit-any */
const MODS = [...LEADERS, 'admin'];
const OFFICIALS = [...LEADERS, 'district_officer', 'admin'];
/* ============================== DISCUSSIONS ============================== */
const DCAT = ['idea', 'challenge', 'suggestion', 'advocacy'];
const dIcon = { idea: Lightbulb, challenge: Flag, suggestion: MessageCircle, advocacy: Megaphone };
export function Discussions() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [cat, setCat] = useState('');
  const [q, setQ] = useState('');
  const { data, loading, reload } = useFetch(
    `/discussions?${new URLSearchParams({ ...(cat === 'flagged' ? { advocacy: '1' } : cat ? { category: cat } : {}), ...(q ? { q } : {}) })}`,
    [cat, q],
  );
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ title: '', body: '', category: 'idea' });
  const nav = useNavigate();
  const create = async () => {
    try {
      const { data } = await api.post('/discussions', f);
      setOpen(false);
      nav(`/app/discussions/${data.id}`);
    } catch (e) {
      toast.error(errMsg(e));
    }
  };
  const mod = user && MODS.includes(user.role);
  return (
    <div>
      <PageHeader
        icon={<MessagesSquare />}
        title={t('disc.title')}
        subtitle={t('disc.sub')}
        action={
          <Button icon={<Plus className="h-4 w-4" />} onClick={() => setOpen(true)}>
            {t('disc.new')}
          </Button>
        }
      />
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <Segmented
          value={cat}
          onChange={setCat}
          options={[
            { value: '', label: t('common.all') },
            ...DCAT.map((c) => ({ value: c, label: t(`disc.${c}`) })),
            ...(mod ? [{ value: 'flagged', label: `⚑ ${t('disc.advocacy')}` }] : []),
          ]}
        />
        <div className="relative sm:ml-auto sm:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-300" />
          <Input placeholder={t('common.search')} onKeyDown={(e) => e.key === 'Enter' && setQ(e.target.value)} className="pl-10" />
        </div>
      </div>
      {loading ? (
        <Card>
          <LoadingBlock />
        </Card>
      ) : !data?.data.length ? (
        <Card>
          <EmptyState
            icon={<MessagesSquare className="h-7 w-7" />}
            action={<Button onClick={() => setOpen(true)}>{t('disc.new')}</Button>}
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {data.data.map((d, i) => {
            const Icon = dIcon[d.category];
            return (
              <motion.div key={d.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
                <Link to={`/app/discussions/${d.id}`}>
                  <Card hover className={cn('flex gap-4 p-5', d.is_hidden && 'opacity-60')}>
                    <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-navy-700 text-sm font-bold text-white">
                      {initials(d.author)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <Badge color="violet">
                          <Icon className="h-3 w-3" />
                          {t(`disc.${d.category}`)}
                        </Badge>
                        {d.flagged_for_advocacy ? <Badge color="amber">⚑ {t('disc.advocacy')}</Badge> : null}
                        {d.is_locked ? (
                          <Badge>
                            <Lock className="h-3 w-3" />
                          </Badge>
                        ) : null}
                        {d.is_hidden ? (
                          <Badge color="red">
                            <EyeOff className="h-3 w-3" />
                            {t('disc.hidden')}
                          </Badge>
                        ) : null}
                        {mod && d.open_reports > 0 && (
                          <Badge color="red">
                            <Flag className="h-3 w-3" />
                            {d.open_reports}
                          </Badge>
                        )}
                        <span className="text-ink-400">
                          {d.author} · {timeAgo(d.created_at)}
                        </span>
                      </div>
                      <h3 className="mt-1.5 font-bold text-ink-900">{d.title}</h3>
                      <p className="mt-1 line-clamp-2 text-sm text-ink-500">{d.body}</p>
                    </div>
                    <div className="hidden flex-col items-center justify-center rounded-xl bg-ink-50 px-4 sm:flex">
                      <p className="text-lg font-bold text-ink-800">{d.replies}</p>
                      <p className="text-[10px] uppercase text-ink-400">{t('disc.replies')}</p>
                    </div>
                  </Card>
                </Link>
              </motion.div>
            );
          })}
        </div>
      )}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={t('disc.new')}
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button disabled={!f.title || !f.body} onClick={create}>
              {t('common.publish')}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {DCAT.map((c) => {
              const I = dIcon[c];
              return (
                <button
                  key={c}
                  onClick={() => setF({ ...f, category: c })}
                  className={cn(
                    'flex flex-col items-center gap-1.5 rounded-2xl border-2 p-3 text-xs font-semibold transition',
                    f.category === c ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-ink-100 text-ink-500',
                  )}
                >
                  <I className="h-5 w-5" />
                  {t(`disc.${c}`)}
                </button>
              );
            })}
          </div>
          <Field label={t('common.title')} required>
            <Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
          </Field>
          <Field label={t('common.description')} required>
            <Textarea rows={5} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
export function DiscussionDetail() {
  const { t } = useTranslation();
  const { id } = useParams();
  const { user } = useAuth();
  const { data: d, loading, reload } = useFetch(`/discussions/${id}`, [id]);
  const [reply, setReply] = useState('');
  const [report, setReport] = useState(null);
  const [reason, setReason] = useState('');
  const mod = user && MODS.includes(user.role);
  const send = async () => {
    try {
      await api.post(`/discussions/${id}/replies`, { body: reply });
      setReply('');
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };
  const moderate = async (body) => {
    await api.patch(`/discussions/${id}`, body);
    reload();
  };
  const sendReport = async () => {
    await api.post(`/discussions/${id}/report`, { reason, ...report });
    setReport(null);
    setReason('');
    toast.success(t('disc.reported'));
  };
  if (loading || !d)
    return (
      <Card>
        <LoadingBlock />
      </Card>
    );
  return (
    <div className="mx-auto max-w-3xl">
      <Link
        to="/app/discussions"
        className="mb-4 hidden items-center gap-1.5 text-sm font-semibold text-ink-500 hover:text-ink-800 md:inline-flex"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('common.back')}
      </Link>
      <Card className="p-6">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge color="violet">{t(`disc.${d.category}`)}</Badge>
          {d.flagged_for_advocacy ? <Badge color="amber">⚑ {t('disc.advocacy')}</Badge> : null}
          <span className="text-ink-400">
            {d.author} · {fmtDate(d.created_at, true)}
          </span>
        </div>
        <h1 className="mt-3 text-2xl font-bold text-ink-900">{d.title}</h1>
        <p className="mt-3 whitespace-pre-line leading-relaxed text-ink-700">{d.body}</p>
        <div className="mt-5 flex flex-wrap gap-2 border-t border-ink-100 pt-4">
          <Button size="sm" variant="ghost" icon={<Flag className="h-3.5 w-3.5" />} onClick={() => setReport({})}>
            {t('disc.report')}
          </Button>
          {mod && (
            <>
              <Button size="sm" variant="outline" onClick={() => moderate({ flagged_for_advocacy: !d.flagged_for_advocacy })}>
                {d.flagged_for_advocacy ? t('disc.unflag') : t('disc.flag')}
              </Button>
              <Button size="sm" variant="outline" onClick={() => moderate({ is_locked: !d.is_locked })}>
                {d.is_locked ? t('disc.unlock') : t('disc.lock')}
              </Button>
              <Button size="sm" variant="outline" onClick={() => moderate({ is_hidden: !d.is_hidden })}>
                {d.is_hidden ? t('disc.unhide') : t('disc.hide')}
              </Button>
            </>
          )}
        </div>
      </Card>
      <div className="mt-5 space-y-3">
        {d.replies.map((r, i) => (
          <motion.div
            key={r.id}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.03 }}
            className={cn(
              'rounded-2xl border p-4',
              r.is_official ? 'border-brand-200 bg-brand-50/60' : 'border-ink-100 bg-surface',
              r.is_hidden && 'opacity-50',
            )}
          >
            <div className="flex items-center gap-2 text-sm">
              <span
                className={cn(
                  'grid h-8 w-8 place-items-center rounded-full text-xs font-bold',
                  r.is_official ? 'bg-brand-600 text-white' : 'bg-ink-100 text-ink-600',
                )}
              >
                {initials(r.author)}
              </span>
              <b>{r.author}</b>
              {r.is_official ? (
                <Badge color="green">
                  <BadgeCheck className="h-3 w-3" />
                  {t('disc.official')}
                </Badge>
              ) : null}
              <span className="text-xs text-ink-400">{timeAgo(r.created_at)}</span>
              <div className="ml-auto flex gap-1">
                <button onClick={() => setReport({ reply_id: r.id })} className="rounded p-1 text-ink-300 hover:text-rose-500">
                  <Flag className="h-3.5 w-3.5" />
                </button>
                {mod && (
                  <button
                    onClick={async () => {
                      await api.patch(`/discussions/replies/${r.id}`, { is_hidden: !r.is_hidden });
                      reload();
                    }}
                    className="rounded p-1 text-ink-300 hover:text-ink-700"
                  >
                    <EyeOff className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
            <p className="mt-2 whitespace-pre-line pl-10 text-sm text-ink-700">{r.body}</p>
          </motion.div>
        ))}
      </div>
      {d.is_locked ? (
        <p className="mt-5 flex items-center justify-center gap-2 rounded-2xl bg-ink-100 p-4 text-sm text-ink-500">
          <Lock className="h-4 w-4" />
          {t('disc.locked')}
        </p>
      ) : (
        <Card className="mt-5 p-3">
          <div className="flex items-end gap-2">
            <Textarea
              rows={2}
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              placeholder={t('disc.writeReply')}
              className="border-0 shadow-none focus:ring-0"
            />
            <Button disabled={!reply.trim()} onClick={send} icon={<Send className="h-4 w-4" />}>
              {t('disc.reply')}
            </Button>
          </div>
        </Card>
      )}
      <Modal
        open={!!report}
        onClose={() => setReport(null)}
        title={t('disc.report')}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setReport(null)}>
              {t('common.cancel')}
            </Button>
            <Button variant="danger" disabled={!reason} onClick={sendReport}>
              {t('common.submit')}
            </Button>
          </>
        }
      >
        <Field label={t('disc.reportReason')}>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </Modal>
    </div>
  );
}
/* ============================== COMPLAINTS ============================== */
const CCAT = ['service', 'contribution', 'market_access', 'infrastructure', 'policy', 'other'];
const STEPS = ['submitted', 'under_review', 'in_progress', 'resolved'];
export function Complaints() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const owner = user?.role === 'business_owner';
  const [status, setStatus] = useState('');
  const { data, loading, reload } = useFetch(`/complaints${status ? `?status=${status}` : ''}`, [status]);
  const { data: biz } = useFetch(owner ? '/businesses' : null);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ subject: '', description: '', category: 'service', business_id: '' });
  const [done, setDone] = useState(null);
  const submit = async () => {
    try {
      const { data } = await api.post('/complaints', { ...f, business_id: f.business_id || null });
      setDone(data.tracking_number);
      setF({ subject: '', description: '', category: 'service', business_id: '' });
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };
  return (
    <div>
      <PageHeader
        icon={<ClipboardList />}
        title={t('cmp.title')}
        subtitle={t('cmp.sub')}
        action={
          <Button
            icon={<Plus className="h-4 w-4" />}
            onClick={() => {
              setDone(null);
              setOpen(true);
            }}
          >
            {t('cmp.new')}
          </Button>
        }
      />
      <div className="mb-5">
        <Segmented
          value={status}
          onChange={setStatus}
          options={[{ value: '', label: t('common.all') }, ...[...STEPS, 'rejected'].map((s) => ({ value: s, label: t(`status.${s}`) }))]}
        />
      </div>
      <Card>
        {loading ? (
          <LoadingBlock />
        ) : !data?.data.length ? (
          <EmptyState icon={<ClipboardList className="h-7 w-7" />} />
        ) : (
          <Table
            head={[
              t('cmp.tracking'),
              t('cmp.subject'),
              t('common.category'),
              ...(owner ? [] : [t('business.owner')]),
              t('common.date'),
              t('common.status'),
              '',
            ]}
          >
            {data.data.map((c) => (
              <tr key={c.id} className="hover:bg-ink-50/60">
                <Td className="font-mono text-xs font-semibold">{c.tracking_number}</Td>
                <Td>
                  <p className="font-semibold text-ink-900">{c.subject}</p>
                  {c.business_name && <p className="text-xs text-ink-400">{c.business_name}</p>}
                </Td>
                <Td className="text-xs">{t(`cmp.cat_${c.category}`)}</Td>
                {!owner && <Td>{c.complainant}</Td>}
                <Td className="text-xs">{fmtDate(c.created_at)}</Td>
                <Td>
                  <StatusBadge status={c.status} />
                </Td>
                <Td>
                  <Link to={`/app/complaints/${c.id}`}>
                    <Button size="sm" variant="outline">
                      {t('common.view')}
                    </Button>
                  </Link>
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={t('cmp.new')}
        footer={
          !done && (
            <>
              <Button variant="outline" onClick={() => setOpen(false)}>
                {t('common.cancel')}
              </Button>
              <Button disabled={!f.subject || !f.description} onClick={submit}>
                {t('common.submit')}
              </Button>
            </>
          )
        }
      >
        {done ? (
          <div className="py-6 text-center">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-brand-500 text-white"
            >
              <BadgeCheck className="h-8 w-8" />
            </motion.div>
            <p className="mt-4 font-semibold">{t('cmp.submittedOk', { n: '' })}</p>
            <button
              onClick={() => {
                navigator.clipboard?.writeText(done);
                toast.success('Copied');
              }}
              className="mx-auto mt-3 flex items-center gap-2 rounded-xl bg-navy-900 px-5 py-3 font-mono text-lg font-bold tracking-wider text-white"
            >
              {done}
              <Copy className="h-4 w-4 opacity-60" />
            </button>
            <Button className="mt-6" variant="outline" onClick={() => setOpen(false)}>
              {t('common.close')}
            </Button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('common.category')}>
              <Select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
                {CCAT.map((c) => (
                  <option key={c} value={c}>
                    {t(`cmp.cat_${c}`)}
                  </option>
                ))}
              </Select>
            </Field>
            {owner && (
              <Field label={t('cmp.business')}>
                <Select value={f.business_id} onChange={(e) => setF({ ...f, business_id: e.target.value })}>
                  <option value="">—</option>
                  {biz?.data.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            <Field label={t('cmp.subject')} required className="sm:col-span-2">
              <Input value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} />
            </Field>
            <Field label={t('common.description')} required className="sm:col-span-2">
              <Textarea rows={5} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
            </Field>
            <p className="rounded-xl bg-sky-50 p-3 text-xs text-sky-800 sm:col-span-2">{t('cmp.taxNote')}</p>
          </div>
        )}
      </Modal>
    </div>
  );
}
export function ComplaintDetail() {
  const { t } = useTranslation();
  const { id } = useParams();
  const { user } = useAuth();
  const { data: c, loading, reload } = useFetch(`/complaints/${id}`, [id]);
  const [f, setF] = useState({ status: '', note: '', referred_to: '' });
  const [busy, setBusy] = useState(false);
  const official = user && OFFICIALS.includes(user.role);
  const update = async () => {
    setBusy(true);
    try {
      await api.post(`/complaints/${id}/update`, f);
      setF({ status: '', note: '', referred_to: '' });
      reload();
      toast.success(t('settings.saved'));
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  if (loading || !c)
    return (
      <Card>
        <LoadingBlock />
      </Card>
    );
  const idx = c.status === 'rejected' ? -1 : STEPS.indexOf(c.status);
  return (
    <div className="mx-auto max-w-4xl">
      <Link
        to="/app/complaints"
        className="mb-4 hidden items-center gap-1.5 text-sm font-semibold text-ink-500 hover:text-ink-800 md:inline-flex"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('common.back')}
      </Link>
      <Card className="p-6">
        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-lg bg-navy-900 px-3 py-1 font-mono text-sm font-bold text-white">{c.tracking_number}</span>
          <StatusBadge status={c.status} />
          <Badge>{t(`cmp.cat_${c.category}`)}</Badge>
        </div>
        <h1 className="mt-4 text-2xl font-bold">{c.subject}</h1>
        <p className="mt-1 text-sm text-ink-400">
          {c.complainant}
          {c.business_name ? ` · ${c.business_name}` : ''} · {fmtDate(c.created_at, true)}
        </p>
        <p className="mt-4 whitespace-pre-line text-ink-700">{c.description}</p>
        {c.status !== 'rejected' && (
          <div className="mt-8 flex items-center">
            {STEPS.map((s, i) => (
              <div key={s} className="flex flex-1 items-center last:flex-none">
                <div className="flex flex-col items-center gap-1.5">
                  <motion.div
                    initial={{ scale: 0.6 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: i * 0.1 }}
                    className={cn(
                      'grid h-9 w-9 place-items-center rounded-full text-xs font-bold',
                      i <= idx ? 'bg-brand-600 text-white' : 'bg-ink-100 text-ink-400',
                    )}
                  >
                    {i + 1}
                  </motion.div>
                  <span className={cn('hidden text-center text-[11px] font-semibold sm:block', i <= idx ? 'text-ink-800' : 'text-ink-400')}>
                    {t(`status.${s}`)}
                  </span>
                </div>
                {i < STEPS.length - 1 && (
                  <div className="mx-2 h-1 flex-1 rounded bg-ink-100">
                    <motion.div
                      className="h-full rounded bg-brand-500"
                      initial={{ width: 0 }}
                      animate={{ width: i < idx ? '100%' : '0%' }}
                      transition={{ delay: 0.2 + i * 0.1 }}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
        {(c.resolution_note || c.referred_to) && (
          <div
            className={cn(
              'mt-6 rounded-2xl p-4 text-sm',
              c.status === 'rejected' ? 'bg-rose-50 text-rose-800' : 'bg-brand-50 text-brand-800',
            )}
          >
            {c.resolution_note}
            {c.referred_to && <p className="mt-1 font-semibold">→ {c.referred_to}</p>}
          </div>
        )}
      </Card>
      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_340px]">
        <Card>
          <CardHeader title={t('cmp.timeline')} />
          <ol className="relative space-y-5 p-5 before:absolute before:bottom-6 before:left-[27px] before:top-6 before:w-px before:bg-ink-100">
            {c.updates.map((u) => (
              <li key={u.id} className="relative pl-8">
                <span className="absolute left-0 top-1 h-3.5 w-3.5 rounded-full border-2 border-white bg-brand-500 ring-2 ring-brand-100" />
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={u.status} />
                  <span className="text-xs text-ink-400">
                    {u.actor} · {fmtDate(u.created_at, true)}
                  </span>
                </div>
                {u.note && <p className="mt-1 text-sm text-ink-600">{u.note}</p>}
              </li>
            ))}
          </ol>
        </Card>
        {official && (
          <Card className="h-fit">
            <CardHeader title={t('cmp.update')} />
            <div className="space-y-4 p-5">
              <Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
                <option value="">—</option>
                {[...STEPS.slice(1), 'rejected'].map((s) => (
                  <option key={s} value={s}>
                    {t(`status.${s}`)}
                  </option>
                ))}
              </Select>
              <Textarea rows={3} placeholder={t('common.note')} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
              <Input placeholder={t('cmp.referred')} value={f.referred_to} onChange={(e) => setF({ ...f, referred_to: e.target.value })} />
              <Button className="w-full" loading={busy} disabled={!f.status || (f.status === 'rejected' && !f.note)} onClick={update}>
                {t('common.save')}
              </Button>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
/* ============================== OPPORTUNITIES ============================== */
const OTYPES = ['tender', 'partnership', 'investment', 'exhibition', 'market', 'other'];
const oColor = {
  tender: 'bg-sky-500',
  partnership: 'bg-violet-500',
  investment: 'bg-brand-500',
  exhibition: 'bg-sun-500',
  market: 'bg-rose-500',
  other: 'bg-ink-500',
};
export function Opportunities() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [type, setType] = useState('');
  const { data, loading, reload } = useFetch(`/opportunities${type ? `?type=${type}` : ''}`, [type]);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ type: 'tender', title: '', description: '', requirements: '', organization: '', deadline: '', link: '' });
  const official = user && OFFICIALS.includes(user.role);
  const create = async () => {
    try {
      await api.post('/opportunities', f);
      setOpen(false);
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };
  const interest = async (id) => {
    await api.post(`/opportunities/${id}/interest`);
    toast.success(t('opp.interestSent'));
    reload();
  };
  return (
    <div>
      <PageHeader
        icon={<Sparkles />}
        title={t('opp.title')}
        subtitle={t('opp.sub')}
        action={
          official && (
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => setOpen(true)}>
              {t('opp.new')}
            </Button>
          )
        }
      />
      <div className="mb-5">
        <Segmented
          value={type}
          onChange={setType}
          options={[{ value: '', label: t('common.all') }, ...OTYPES.map((o) => ({ value: o, label: t(`opp.${o}`) }))]}
        />
      </div>
      {loading ? (
        <Card>
          <LoadingBlock />
        </Card>
      ) : !data?.length ? (
        <Card>
          <EmptyState icon={<Sparkles className="h-7 w-7" />} />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.map((o, i) => {
            const days = daysUntil(o.deadline);
            return (
              <motion.div key={o.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                <Card hover className="flex h-full flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <span className={cn('rounded-lg px-2.5 py-1 text-xs font-bold text-white', oColor[o.type])}>{t(`opp.${o.type}`)}</span>
                    {days !== null && (
                      <Badge color={days < 0 ? 'gray' : days <= 7 ? 'red' : 'green'}>
                        {days < 0 ? t('opp.closed') : t('opp.daysLeft', { n: days })}
                      </Badge>
                    )}
                  </div>
                  <h3 className="mt-3 text-lg font-bold text-ink-900">{o.title}</h3>
                  {o.organization && (
                    <p className="mt-0.5 flex items-center gap-1.5 text-sm text-ink-500">
                      <Building2 className="h-3.5 w-3.5" />
                      {o.organization}
                    </p>
                  )}
                  <p className="mt-3 text-sm text-ink-600">{o.description}</p>
                  {o.requirements && (
                    <div className="mt-3 rounded-xl bg-ink-50 p-3 text-xs text-ink-600">
                      <b>{t('opp.requirements')}:</b> {o.requirements}
                    </div>
                  )}
                  <div className="mt-auto flex items-center gap-2 pt-4">
                    {o.i_am_interested ? (
                      <Badge color="green">
                        <BadgeCheck className="h-3 w-3" />
                        {t('opp.interestSent')}
                      </Badge>
                    ) : (
                      <Button size="sm" onClick={() => interest(o.id)} disabled={days !== null && days < 0}>
                        {t('opp.interested')}
                      </Button>
                    )}
                    {o.link && (
                      <a href={o.link} target="_blank" rel="noreferrer">
                        <Button size="sm" variant="ghost" icon={<ExternalLink className="h-3.5 w-3.5" />}>
                          {t('opp.link')}
                        </Button>
                      </a>
                    )}
                    <span className="ml-auto text-xs text-ink-400">
                      {t('opp.people', { n: o.interested })}
                      {o.deadline && ` · ${fmtDate(o.deadline)}`}
                    </span>
                  </div>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={t('opp.new')}
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button disabled={!f.title || !f.description} onClick={create}>
              {t('common.publish')}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('common.category')}>
            <Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>
              {OTYPES.map((o) => (
                <option key={o} value={o}>
                  {t(`opp.${o}`)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('opp.organization')}>
            <Input value={f.organization} onChange={(e) => setF({ ...f, organization: e.target.value })} />
          </Field>
          <Field label={t('common.title')} required className="sm:col-span-2">
            <Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
          </Field>
          <Field label={t('common.description')} required className="sm:col-span-2">
            <Textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
          </Field>
          <Field label={t('opp.requirements')} className="sm:col-span-2">
            <Textarea rows={2} value={f.requirements} onChange={(e) => setF({ ...f, requirements: e.target.value })} />
          </Field>
          <Field label={t('common.deadline')}>
            <Input type="date" value={f.deadline} onChange={(e) => setF({ ...f, deadline: e.target.value })} />
          </Field>
          <Field label={t('opp.link')}>
            <Input type="url" value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} placeholder="https://" />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
