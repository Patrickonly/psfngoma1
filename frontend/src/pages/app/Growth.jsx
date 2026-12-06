import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import {
  Award,
  Ban,
  CalendarDays,
  Check,
  Download,
  ExternalLink,
  Fingerprint,
  GraduationCap,
  Link2,
  MapPin,
  Plus,
  RefreshCw,
  ShieldCheck,
  Users,
} from '../../components/icons';
import { api, downloadFile, errMsg } from '../../lib/api';
import { useAuth, LEADERS } from '../../context/AuthContext';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  LoadingBlock,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  Table,
  Td,
  Textarea,
  useFetch,
} from '../../components/ui';
import { VerifyWidget } from '../public/Verify';
import { cn, fmtDate } from '../../lib/format';
/* eslint-disable @typescript-eslint/no-explicit-any */
const ISSUERS = [...LEADERS, 'admin'];
export function Trainings() {
  const { t } = useTranslation();
  const { user, meta } = useAuth();
  const { data, loading, reload } = useFetch('/trainings');
  const issuer = user && ISSUERS.includes(user.role);
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState(null);
  const { data: parts, reload: reloadParts } = useFetch(sel ? `/trainings/${sel.id}/participants` : null, [sel?.id]);
  const [f, setF] = useState({
    title: '',
    description: '',
    provider: '',
    mode: 'in_person',
    venue: '',
    district_id: '',
    starts_at: '',
    ends_at: '',
    capacity: '',
  });
  const [busy, setBusy] = useState(null);
  const create = async () => {
    setBusy('new');
    try {
      await api.post('/trainings', { ...f, capacity: f.capacity || null, district_id: f.district_id || null });
      setOpen(false);
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(null);
    }
  };
  const register = async (id) => {
    try {
      await api.post(`/trainings/${id}/register`);
      toast.success(t('common.registered'));
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };
  const setStatus = async (regId, status) => {
    await api.post(`/trainings/registrations/${regId}/status`, { status });
    reloadParts();
  };
  const issue = async (regId) => {
    setBusy(regId);
    try {
      const { data } = await api.post(`/certificates/issue/${regId}`);
      toast.success(`${data.certificate_number} · ${t(`status.${data.chain_status}`)}`);
      reloadParts();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(null);
    }
  };
  return (
    <div>
      <PageHeader
        icon={<GraduationCap />}
        title={t('trn.title')}
        subtitle={t('trn.sub')}
        action={
          issuer && (
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => setOpen(true)}>
              {t('trn.new')}
            </Button>
          )
        }
      />
      {loading ? (
        <Card>
          <LoadingBlock />
        </Card>
      ) : !data?.length ? (
        <Card>
          <EmptyState icon={<GraduationCap className="h-7 w-7" />} />
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {data.map((tr, i) => {
            const full = tr.capacity && tr.registered >= tr.capacity;
            return (
              <motion.div key={tr.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                <Card hover className="flex h-full flex-col overflow-hidden">
                  <div className="relative h-28 overflow-hidden bg-violet-600 to-[#0b6b59] p-5 text-white">
                    <GraduationCap className="absolute -bottom-4 -right-4 h-28 w-28 text-white/10" />
                    <div className="relative flex gap-2">
                      <Badge className="!bg-white/15 !text-white !ring-white/25">{t(`trn.${tr.mode}`)}</Badge>
                      <StatusBadge status={tr.status} />
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <h3 className="text-lg font-bold leading-snug text-ink-900">{tr.title}</h3>
                    <p className="mt-1 text-xs font-medium text-brand-700">{tr.provider}</p>
                    {tr.description && <p className="mt-2 line-clamp-3 text-sm text-ink-500">{tr.description}</p>}
                    <div className="mt-3 space-y-1.5 text-sm text-ink-500">
                      <p className="flex items-center gap-2">
                        <CalendarDays className="h-4 w-4" />
                        {fmtDate(tr.starts_at, true)}
                      </p>
                      {tr.venue && (
                        <p className="flex items-center gap-2">
                          <MapPin className="h-4 w-4" />
                          {tr.venue}
                        </p>
                      )}
                      <p className="flex items-center gap-2">
                        <Users className="h-4 w-4" />
                        {t('trn.seats', { n: tr.registered })}
                        {tr.capacity ? ` / ${tr.capacity}` : ''}
                      </p>
                    </div>
                    {tr.capacity && (
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink-100">
                        <motion.div
                          className="h-full bg-violet-500"
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.min(100, (tr.registered / tr.capacity) * 100)}%` }}
                        />
                      </div>
                    )}
                    <div className="mt-auto flex flex-wrap gap-2 pt-4">
                      {tr.my_status ? (
                        <Badge color="green">
                          <Check className="h-3 w-3" />
                          {t(`status.${tr.my_status}`)}
                        </Badge>
                      ) : (
                        tr.status === 'open' && (
                          <Button size="sm" disabled={!!full} onClick={() => register(tr.id)}>
                            {full ? t('trn.full') : t('common.register')}
                          </Button>
                        )
                      )}
                      {issuer && (
                        <Button size="sm" variant="outline" onClick={() => setSel(tr)}>
                          {t('trn.participants')}
                        </Button>
                      )}
                    </div>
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
        title={t('trn.new')}
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button loading={busy === 'new'} disabled={!f.title || !f.starts_at} onClick={create}>
              {t('common.create')}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('common.title')} required className="sm:col-span-2">
            <Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
          </Field>
          <Field label={t('common.description')} className="sm:col-span-2">
            <Textarea rows={3} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
          </Field>
          <Field label={t('trn.provider')}>
            <Input
              placeholder="Private Sector Federation (PSF)"
              value={f.provider}
              onChange={(e) => setF({ ...f, provider: e.target.value })}
            />
          </Field>
          <Field label={t('trn.mode')}>
            <Select value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })}>
              {['in_person', 'online', 'hybrid'].map((m) => (
                <option key={m} value={m}>
                  {t(`trn.${m}`)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('common.venue')}>
            <Input value={f.venue} onChange={(e) => setF({ ...f, venue: e.target.value })} />
          </Field>
          <Field label={t('common.district')}>
            <Select value={f.district_id} onChange={(e) => setF({ ...f, district_id: e.target.value })}>
              <option value="">{t('ann.everyone')}</option>
              {meta?.districts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('common.starts')} required>
            <Input type="datetime-local" value={f.starts_at} onChange={(e) => setF({ ...f, starts_at: e.target.value })} />
          </Field>
          <Field label={t('trn.ends')}>
            <Input type="datetime-local" value={f.ends_at} onChange={(e) => setF({ ...f, ends_at: e.target.value })} />
          </Field>
          <Field label={t('trn.capacity')}>
            <Input type="number" value={f.capacity} onChange={(e) => setF({ ...f, capacity: e.target.value })} />
          </Field>
        </div>
      </Modal>

      <Modal open={!!sel} onClose={() => setSel(null)} title={`${t('trn.participants')} · ${sel?.title || ''}`} size="lg">
        <p className="mb-4 rounded-xl bg-violet-50 p-3 text-xs text-violet-800">{t('trn.completionNote')}</p>
        {!parts?.length ? (
          <EmptyState />
        ) : (
          <ul className="divide-y divide-ink-100">
            {parts.map((p) => (
              <li key={p.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center">
                <div className="flex-1">
                  <p className="font-semibold">{p.full_name}</p>
                  <p className="text-xs text-ink-400">{p.phone}</p>
                </div>
                {p.certificate_number ? (
                  <div className="flex items-center gap-2">
                    <Badge color="green">
                      <Award className="h-3 w-3" />
                      {p.certificate_number}
                    </Badge>
                    <StatusBadge status={p.chain_status} />
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {['attended', 'completed', 'absent'].map((s) => (
                      <button
                        key={s}
                        onClick={() => setStatus(p.id, s)}
                        className={cn(
                          'rounded-lg px-2.5 py-1 text-xs font-semibold ring-1 transition',
                          p.status === s ? 'bg-navy-900 text-white ring-navy-900' : 'text-ink-600 ring-ink-200 hover:bg-ink-50',
                        )}
                      >
                        {t(`status.${s}`)}
                      </button>
                    ))}
                    <Button
                      size="sm"
                      disabled={p.status !== 'completed'}
                      loading={busy === p.id}
                      onClick={() => issue(p.id)}
                      icon={<Award className="h-3.5 w-3.5" />}
                    >
                      {t('trn.issue')}
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </div>
  );
}
export function Certificates() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { data, loading, reload } = useFetch('/certificates');
  const issuer = user && ISSUERS.includes(user.role);
  const [revoke, setRevoke] = useState(null);
  const [reason, setReason] = useState('');
  const [verify, setVerify] = useState(false);
  const owner = user?.role === 'business_owner';
  const { data: chain } = useFetch(owner ? null : '/blockchain/status');
  const retry = async (id) => {
    try {
      const { data } = await api.post(`/certificates/${id}/anchor`);
      toast(t(`status.${data.chain_status}`));
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };
  const doRevoke = async () => {
    try {
      await api.post(`/certificates/${revoke.id}/revoke`, { reason });
      setRevoke(null);
      setReason('');
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };
  return (
    <div>
      <PageHeader
        icon={<Award />}
        title={t('cert.title')}
        subtitle={t('cert.sub')}
        action={
          <Button variant="outline" icon={<ShieldCheck className="h-4 w-4" />} onClick={() => setVerify(true)}>
            {t('nav.verify')}
          </Button>
        }
      />
      {chain && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative mb-5 overflow-hidden rounded-2xl bg-navy-900 to-[#0b5548] p-5 text-white"
        >
          <div className="relative flex flex-wrap items-center gap-x-8 gap-y-3 text-sm">
            <div className="flex items-center gap-3">
              <span className={cn('relative flex h-3 w-3')}>
                {chain.connected && <span className="absolute h-full w-full animate-ping rounded-full bg-brand-400 opacity-75" />}
                <span className={cn('relative h-3 w-3 rounded-full', chain.connected ? 'bg-brand-400' : 'bg-rose-400')} />
              </span>
              <div>
                <p className="text-xs text-navy-300">{t('cert.chain')}</p>
                <p className="font-bold">{chain.connected ? `Polygon · ${chain.network}` : chain.enabled ? 'Offline' : 'Disabled'}</p>
              </div>
            </div>
            {chain.connected && (
              <>
                <div>
                  <p className="text-xs text-navy-300">Contract</p>
                  <p className="font-mono text-xs">{chain.contract}</p>
                </div>
                <div>
                  <p className="text-xs text-navy-300">Block</p>
                  <p className="font-bold">#{chain.block}</p>
                </div>
                <div>
                  <p className="text-xs text-navy-300">On-chain</p>
                  <p className="font-bold">{chain.certificatesOnChain}</p>
                </div>
              </>
            )}
            {!chain.connected && chain.error && <p className="text-xs text-rose-200">{chain.error}</p>}
          </div>
        </motion.div>
      )}
      {loading ? (
        <Card>
          <LoadingBlock />
        </Card>
      ) : !data?.length ? (
        <Card>
          <EmptyState
            icon={<Award className="h-7 w-7" />}
            action={
              <Link to="/app/trainings">
                <Button>{t('nav.trainings')}</Button>
              </Link>
            }
          />
        </Card>
      ) : owner ? (
        <div className="grid gap-5 md:grid-cols-2">
          {data.map((c, i) => (
            <motion.div
              key={c.id}
              initial={{ opacity: 0, rotateX: -10, y: 20 }}
              animate={{ opacity: 1, rotateX: 0, y: 0 }}
              transition={{ delay: i * 0.08 }}
            >
              <div className="relative overflow-hidden rounded-3xl bg-sun-50 p-1 shadow-lift ring-1 ring-sun-300/40">
                <div className="rounded-[20px] border border-sun-300/50 p-6">
                  <div className="flex items-start justify-between">
                    <div className="grid h-12 w-12 place-items-center rounded-2xl bg-navy-900 text-sun-400">
                      <Award className="h-6 w-6" />
                    </div>
                    <StatusBadge status={c.status} />
                  </div>
                  <p className="mt-5 font-display text-sm italic text-sun-600">Certificate of Completion</p>
                  <h3 className="mt-1 text-xl font-bold text-ink-900">{c.training_title}</h3>
                  <p className="mt-1 text-sm text-ink-500">
                    {c.recipient_name} · {fmtDate(c.completion_date)}
                  </p>
                  <div className="mt-4 rounded-xl bg-ink-50 p-3">
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-400">
                      <Fingerprint className="h-3.5 w-3.5" />
                      {t('cert.hash')}
                    </p>
                    <p className="mt-1 truncate font-mono text-xs text-ink-700">{c.file_hash}</p>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      icon={<Download className="h-3.5 w-3.5" />}
                      onClick={() => downloadFile(`/certificates/${c.id}/download`, `${c.certificate_number}.pdf`)}
                    >
                      PDF
                    </Button>
                    <Badge color={c.chain_status === 'anchored' ? 'green' : 'amber'}>
                      <Link2 className="h-3 w-3" />
                      {t(`status.${c.chain_status}`, { defaultValue: c.chain_status })}
                    </Badge>
                    {c.tx_url && (
                      <a
                        href={c.tx_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline"
                      >
                        {t('cert.tx')}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    <span className="ml-auto font-mono text-xs text-ink-400">{c.certificate_number}</span>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      ) : (
        <Card>
          <Table head={[t('cert.number'), t('cert.recipient'), t('cert.training'), t('cert.chain'), t('common.status'), '']}>
            {data.map((c) => (
              <tr key={c.id} className="hover:bg-ink-50/60">
                <Td className="font-mono text-xs font-semibold">
                  {c.certificate_number}
                  <p className="font-normal text-ink-400">{fmtDate(c.issued_at)}</p>
                </Td>
                <Td>{c.recipient_name}</Td>
                <Td className="max-w-[220px] truncate">{c.training_title}</Td>
                <Td>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={c.chain_status} />
                    {c.tx_url && (
                      <a href={c.tx_url} target="_blank" rel="noreferrer" className="text-brand-600">
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                </Td>
                <Td>
                  <StatusBadge status={c.status} />
                </Td>
                <Td>
                  <div className="flex gap-1.5">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => downloadFile(`/certificates/${c.id}/download`, `${c.certificate_number}.pdf`)}
                    >
                      <Download className="h-4 w-4" />
                    </Button>
                    {issuer && c.chain_status !== 'anchored' && (
                      <Button size="sm" variant="outline" onClick={() => retry(c.id)} icon={<RefreshCw className="h-3.5 w-3.5" />}>
                        {t('cert.retry')}
                      </Button>
                    )}
                    {issuer && c.status === 'valid' && (
                      <Button size="sm" variant="ghost" onClick={() => setRevoke(c)}>
                        <Ban className="h-4 w-4 text-rose-500" />
                      </Button>
                    )}
                  </div>
                </Td>
              </tr>
            ))}
          </Table>
        </Card>
      )}
      <Modal
        open={!!revoke}
        onClose={() => setRevoke(null)}
        title={`${t('cert.revoke')} · ${revoke?.certificate_number || ''}`}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setRevoke(null)}>
              {t('common.cancel')}
            </Button>
            <Button variant="danger" disabled={!reason} onClick={doRevoke}>
              {t('cert.revoke')}
            </Button>
          </>
        }
      >
        <Field label={t('cert.revokeReason')} required>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </Modal>
      <Modal open={verify} onClose={() => setVerify(false)} title={t('verify.title')} size="lg">
        <VerifyWidget />
      </Modal>
    </div>
  );
}
