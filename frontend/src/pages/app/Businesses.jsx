import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  FileText,
  MapPin,
  Phone,
  Plus,
  Search,
  SlidersHorizontal,
  XCircle,
} from '../../components/icons';
import { api, errMsg, openFile } from '../../lib/api';
import { useAuth, LEADERS } from '../../context/AuthContext';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorNote,
  Field,
  FileDrop,
  Input,
  LoadingBlock,
  Modal,
  PageHeader,
  Pagination,
  Select,
  StatusBadge,
  Table,
  Td,
  Textarea,
  useFetch,
} from '../../components/ui';
import { categoryName, cn, fmtDate, rwf, timeAgo } from '../../lib/format';
/* ============================== LIST / DIRECTORY ============================== */
export function BusinessList() {
  const { t } = useTranslation();
  const { user, meta } = useAuth();
  const owner = user?.role === 'business_owner';
  const [sp, setSp] = useSearchParams();
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(1);
  const q = Object.fromEntries(sp.entries());
  const qs = new URLSearchParams({ ...q, page: String(page), limit: '20' }).toString();
  const { data, loading } = useFetch(`/businesses?${qs}`, [qs]);
  const setQ = (k, v) => {
    const n = new URLSearchParams(sp);
    v ? n.set(k, v) : n.delete(k);
    setSp(n);
    setPage(1);
  };
  return (
    <div>
      <PageHeader
        icon={<Building2 />}
        title={owner ? t('nav.myBusiness') : t('nav.directory')}
        subtitle={owner ? t('business.registerSub') : t('landing.f1d')}
        action={
          owner && (
            <Link to="/app/businesses/new">
              <Button icon={<Plus className="h-4 w-4" />}>{t('business.register')}</Button>
            </Link>
          )
        }
      />

      {!owner && (
        <Card className="mb-5 p-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-300" />
              <Input
                placeholder={`${t('common.search')}…`}
                defaultValue={q.q || ''}
                onKeyDown={(e) => e.key === 'Enter' && setQ('q', e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={q.status || ''} onChange={(e) => setQ('status', e.target.value)} className="sm:w-48">
              <option value="">
                {t('common.status')}: {t('common.all')}
              </option>
              {['pending', 'needs_correction', 'approved', 'rejected'].map((s) => (
                <option key={s} value={s}>
                  {t(`status.${s}`)}
                </option>
              ))}
            </Select>
            <Button variant="outline" onClick={() => setShowFilters((s) => !s)} icon={<SlidersHorizontal className="h-4 w-4" />}>
              {t('business.filters')}
            </Button>
          </div>
          <AnimatePresence>
            {showFilters && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="mt-3 grid gap-3 border-t border-ink-100 pt-3 sm:grid-cols-2 lg:grid-cols-4">
                  {user?.role !== 'district_officer' && (
                    <Select value={q.district_id || ''} onChange={(e) => setQ('district_id', e.target.value)}>
                      <option value="">{t('common.allDistricts')}</option>
                      {meta?.districts.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </Select>
                  )}
                  <Input placeholder={t('common.sector')} defaultValue={q.sector || ''} onBlur={(e) => setQ('sector', e.target.value)} />
                  <Input placeholder={t('common.cell')} defaultValue={q.cell || ''} onBlur={(e) => setQ('cell', e.target.value)} />
                  <Input placeholder={t('common.village')} defaultValue={q.village || ''} onBlur={(e) => setQ('village', e.target.value)} />
                  <Select value={q.category_id || ''} onChange={(e) => setQ('category_id', e.target.value)}>
                    <option value="">
                      {t('common.category')}: {t('common.all')}
                    </option>
                    {meta?.categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {categoryName(c)}
                      </option>
                    ))}
                  </Select>
                  <Select value={q.level || ''} onChange={(e) => setQ('level', e.target.value)}>
                    <option value="">
                      {t('common.level')}: {t('common.all')}
                    </option>
                    {meta?.levels.map((l) => (
                      <option key={l.level} value={l.level}>
                        {t('common.level')} {l.level}
                      </option>
                    ))}
                  </Select>
                  <Select value={q.payment_status || ''} onChange={(e) => setQ('payment_status', e.target.value)}>
                    <option value="">
                      {t('business.paymentStatus')}: {t('common.all')}
                    </option>
                    {['paid', 'partial', 'unpaid'].map((s) => (
                      <option key={s} value={s}>
                        {t(`status.${s}`)}
                      </option>
                    ))}
                  </Select>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setSp(new URLSearchParams());
                      setPage(1);
                    }}
                  >
                    {t('common.cancel')}
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </Card>
      )}

      {loading ? (
        <Card>
          <LoadingBlock />
        </Card>
      ) : !data?.data.length ? (
        <Card>
          <EmptyState
            icon={<Building2 className="h-7 w-7" />}
            title={owner ? t('dashboard.registerFirst') : t('business.empty')}
            action={
              owner && (
                <Link to="/app/businesses/new">
                  <Button icon={<Plus className="h-4 w-4" />}>{t('business.register')}</Button>
                </Link>
              )
            }
          />
        </Card>
      ) : owner ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.data.map((b, i) => (
            <motion.div key={b.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
              <Link to={`/app/businesses/${b.id}`}>
                <Card hover className="h-full p-5">
                  <div className="flex items-start justify-between">
                    <div className="grid h-12 w-12 place-items-center rounded-2xl bg-navy-800 text-white">
                      <Building2 className="h-6 w-6" />
                    </div>
                    <StatusBadge status={b.status} />
                  </div>
                  <h3 className="mt-4 text-lg font-bold text-ink-900">{b.name}</h3>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-500">
                    <MapPin className="h-3.5 w-3.5" />
                    {b.sector}, {b.district_name}
                  </p>
                  <div className="mt-4 flex items-center justify-between border-t border-ink-100 pt-3 text-sm">
                    <span className="text-ink-400">
                      {t('common.level')} {b.level}
                    </span>
                    <b>{rwf(b.level_amount)}</b>
                  </div>
                  {b.status === 'needs_correction' && (
                    <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">{b.review_note}</p>
                  )}
                </Card>
              </Link>
            </motion.div>
          ))}
        </div>
      ) : (
        <Card>
          <Table head={[t('business.name'), t('common.district'), t('common.category'), t('common.level'), t('common.status'), '']}>
            {data.data.map((b) => (
              <tr key={b.id} className="transition hover:bg-ink-50/60">
                <Td>
                  <p className="font-semibold text-ink-900">{b.name}</p>
                  <p className="text-xs text-ink-400">
                    {b.representative_name}
                    {b.phone ? ` · ${b.phone}` : ''}
                  </p>
                </Td>
                <Td>
                  <p>{b.district_name}</p>
                  <p className="text-xs text-ink-400">
                    {b.sector} · {b.cell}
                  </p>
                </Td>
                <Td className="text-xs">{categoryName(meta?.categories.find((c) => c.id === b.category_id))}</Td>
                <Td>
                  <Badge color="blue">{b.level}</Badge>
                </Td>
                <Td>
                  <StatusBadge status={b.status} />
                </Td>
                <Td>
                  <Link to={`/app/businesses/${b.id}`}>
                    <Button size="sm" variant="outline">
                      {t('common.view')}
                    </Button>
                  </Link>
                </Td>
              </tr>
            ))}
          </Table>
          <Pagination page={page} total={data.total} limit={20} onPage={setPage} />
        </Card>
      )}
    </div>
  );
}
/* ============================== REGISTRATION WIZARD ============================== */
export function BusinessForm() {
  const { t } = useTranslation();
  const { meta, user } = useAuth();
  const { id } = useParams();
  const nav = useNavigate();
  const editing = !!id;
  const [step, setStep] = useState(0);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [f, setF] = useState({
    name: '',
    representative_name: user?.full_name || '',
    category_id: '',
    activity: '',
    phone: user?.phone || '',
    email: user?.email || '',
    rdb_reg_number: '',
    province_id: '',
    district_id: '',
    sector: '',
    cell: '',
    village: '',
    level: '',
  });
  useEffect(() => {
    if (!id) return;
    api
      .get(`/businesses/${id}`)
      .then(({ data }) => setF((p) => Object.fromEntries(Object.keys(p).map((k) => [k, data[k] == null ? '' : String(data[k])]))));
  }, [id]);
  // PSF Ngoma: pre-select Eastern Province / Ngoma District for new registrations
  useEffect(() => {
    if (id || !meta) return;
    const home = meta.districts.find((d) => d.name === (meta.homeDistrict || 'Ngoma'));
    if (home) setF((p) => (p.district_id ? p : { ...p, province_id: String(home.province_id), district_id: String(home.id) }));
  }, [id, meta]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const isHome = meta && meta.districts.find((d) => String(d.id) === String(f.district_id))?.name === (meta.homeDistrict || 'Ngoma');
  const districts = useMemo(
    () => meta?.districts.filter((d) => !f.province_id || d.province_id === Number(f.province_id)) || [],
    [meta, f.province_id],
  );
  const steps = [t('business.stepDetails'), t('business.stepLocation'), t('business.stepDocs')];
  const valid = [
    f.name && f.representative_name && f.phone,
    f.province_id && f.district_id && f.sector && f.cell && f.village,
    f.level && (file || editing),
  ];
  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const fd = new FormData();
      Object.entries(f).forEach(([k, v]) => v !== '' && fd.append(k, v));
      if (file) fd.append('rdb_certificate', file);
      if (editing) await api.put(`/businesses/${id}`, fd);
      else await api.post('/businesses', fd);
      toast.success(t('business.submitted'));
      nav('/app/businesses');
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mx-auto max-w-3xl">
      <button
        onClick={() => nav(-1)}
        className="mb-4 hidden items-center gap-1.5 text-sm font-semibold text-ink-500 hover:text-ink-800 md:inline-flex"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('common.back')}
      </button>
      <PageHeader title={editing ? t('business.resubmit') : t('business.register')} subtitle={t('business.registerSub')} />
      <div className="mb-6 flex items-center gap-2">
        {steps.map((s, i) => (
          <div key={s} className="flex flex-1 items-center gap-2">
            <button
              onClick={() => i < step && setStep(i)}
              className={cn(
                'grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-bold transition',
                i < step
                  ? 'bg-brand-600 text-white'
                  : i === step
                    ? 'bg-navy-900 text-white ring-4 ring-navy-900/10'
                    : 'bg-ink-100 text-ink-400',
              )}
            >
              {i < step ? <Check className="h-4 w-4" /> : i + 1}
            </button>
            <span className={cn('hidden text-sm font-semibold sm:block', i === step ? 'text-ink-900' : 'text-ink-400')}>{s}</span>
            {i < steps.length - 1 && (
              <div className="h-0.5 flex-1 rounded bg-ink-100">
                <motion.div className="h-full rounded bg-brand-500" animate={{ width: i < step ? '100%' : '0%' }} />
              </div>
            )}
          </div>
        ))}
      </div>
      <Card className="p-6 sm:p-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.2 }}
            className="grid gap-5 sm:grid-cols-2"
          >
            {step === 0 && (
              <>
                <Field label={t('business.name')} required className="sm:col-span-2">
                  <Input value={f.name} onChange={set('name')} />
                </Field>
                <Field label={t('business.representative')} required>
                  <Input value={f.representative_name} onChange={set('representative_name')} />
                </Field>
                <Field label={t('business.rdbNumber')}>
                  <Input value={f.rdb_reg_number} onChange={set('rdb_reg_number')} />
                </Field>
                <Field label={t('common.category')}>
                  <Select value={f.category_id} onChange={set('category_id')}>
                    <option value="">—</option>
                    {meta?.categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {categoryName(c)}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={t('business.activity')}>
                  <Input value={f.activity} onChange={set('activity')} />
                </Field>
                <Field label={t('common.phone')} required>
                  <Input value={f.phone} onChange={set('phone')} inputMode="tel" />
                </Field>
                <Field
                  label={
                    <>
                      {t('common.email')} <span className="font-normal text-ink-400">({t('common.optional')})</span>
                    </>
                  }
                >
                  <Input type="email" value={f.email} onChange={set('email')} />
                </Field>
              </>
            )}
            {step === 1 && (
              <>
                <Field label={t('common.province')} required>
                  <Select value={f.province_id} onChange={(e) => setF({ ...f, province_id: e.target.value, district_id: '' })}>
                    <option value="">—</option>
                    {meta?.provinces.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={t('common.district')} required>
                  <Select value={f.district_id} onChange={set('district_id')} disabled={!f.province_id}>
                    <option value="">—</option>
                    {districts.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={t('common.sector')} required>
                  {isHome && meta?.ngomaSectors ? (
                    <Select value={f.sector} onChange={set('sector')}>
                      <option value="">—</option>
                      {meta.ngomaSectors.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <Input value={f.sector} onChange={set('sector')} />
                  )}
                </Field>
                <Field label={t('common.cell')} required>
                  <Input value={f.cell} onChange={set('cell')} />
                </Field>
                <Field label={t('common.village')} required className="sm:col-span-2">
                  <Input value={f.village} onChange={set('village')} />
                </Field>
              </>
            )}
            {step === 2 && (
              <>
                <div className="sm:col-span-2">
                  <p className="mb-1.5 text-sm font-medium text-ink-700">
                    {t('business.contributionLevel')} <span className="text-rose-500">*</span>
                  </p>
                  <p className="mb-3 text-xs text-ink-400">{t('business.levelHint')}</p>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {meta?.levels.map((l) => (
                      <button
                        type="button"
                        key={l.level}
                        onClick={() => setF({ ...f, level: String(l.level) })}
                        className={cn(
                          'rounded-2xl border-2 p-3 text-left transition',
                          f.level === String(l.level) ? 'border-brand-500 bg-brand-50 shadow-sm' : 'border-ink-100 hover:border-ink-200',
                        )}
                      >
                        <p className="text-xs font-semibold text-ink-400">
                          {t('common.level')} {l.level}
                        </p>
                        <p className="mt-0.5 font-bold text-ink-900">{rwf(l.amount)}</p>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <p className="mb-1.5 text-sm font-medium text-ink-700">
                    {t('business.rdbCertificate')} {!editing && <span className="text-rose-500">*</span>}
                  </p>
                  <FileDrop file={file} onChange={setFile} label={t('business.rdbCertificate')} hint={t('business.rdbHint')} />
                </div>
              </>
            )}
          </motion.div>
        </AnimatePresence>
        <div className="mt-6">
          <ErrorNote message={error} />
        </div>
        <div className="mt-6 flex justify-between gap-3 border-t border-ink-100 pt-6">
          <Button variant="outline" onClick={() => setStep((s) => s - 1)} disabled={step === 0} icon={<ArrowLeft className="h-4 w-4" />}>
            {t('common.back')}
          </Button>
          {step < 2 ? (
            <Button onClick={() => setStep((s) => s + 1)} disabled={!valid[step]}>
              {t('common.next')} <ArrowRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button onClick={submit} loading={busy} disabled={!valid[2]} icon={<Check className="h-4 w-4" />}>
              {t('common.submit')}
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}
export function BusinessDetail() {
  const { t } = useTranslation();
  const { id } = useParams();
  const { user, meta } = useAuth();
  const { data: b, loading, reload } = useFetch(`/businesses/${id}`, [id]);
  const [decision, setDecision] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const canReview = user && LEADERS.includes(user.role);
  const review = async () => {
    setBusy(true);
    try {
      await api.post(`/businesses/${id}/review`, { decision, note });
      toast.success(t(`status.${decision}`));
      setDecision(null);
      setNote('');
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  if (loading || !b)
    return (
      <Card>
        <LoadingBlock rows={6} />
      </Card>
    );
  const info = [
    [t('business.representative'), b.representative_name],
    [t('business.owner'), b.owner_name],
    [t('common.phone'), b.phone],
    [t('common.email'), b.email || '—'],
    [t('common.category'), categoryName(meta?.categories.find((c) => c.id === b.category_id)) || '—'],
    [t('business.activity'), b.activity || '—'],
    [t('business.rdbNumber'), b.rdb_reg_number || '—'],
    [t('common.level'), `${b.level} · ${rwf(b.level_amount)}`],
    [t('business.location'), `${b.village}, ${b.cell}, ${b.sector}, ${b.district_name}, ${b.province_name}`],
  ];
  return (
    <div>
      <Link
        to="/app/businesses"
        className="mb-4 hidden items-center gap-1.5 text-sm font-semibold text-ink-500 hover:text-ink-800 md:inline-flex"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('common.back')}
      </Link>
      <div className="relative mb-6 overflow-hidden rounded-3xl bg-navy-900 to-[#0b5548] p-6 text-white sm:p-8">
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="grid h-14 w-14 place-items-center rounded-2xl bg-white/10 ring-1 ring-white/20">
              <Building2 className="h-7 w-7" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">{b.name}</h1>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-300">
                <MapPin className="h-3.5 w-3.5" />
                {b.district_name} · {fmtDate(b.created_at)}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-surface px-1 py-0.5">
              <StatusBadge status={b.status} />
            </span>
            {b.rdb_certificate_path && (
              <Button
                variant="gold"
                size="sm"
                icon={<FileText className="h-4 w-4" />}
                onClick={() => openFile(`/businesses/${b.id}/rdb-certificate`)}
              >
                {t('business.viewCertificate')}
              </Button>
            )}
            {b.owner_id === user?.id && ['pending', 'needs_correction'].includes(b.status) && (
              <Link to={`/app/businesses/${b.id}/edit`}>
                <Button size="sm" variant="outline">
                  {t('common.edit')}
                </Button>
              </Link>
            )}
          </div>
        </div>
      </div>

      {b.status === 'needs_correction' && b.review_note && (
        <div className="mb-5 flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <div>
            <b>{t('status.needs_correction')}:</b> {b.review_note}
          </div>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title={t('common.details')} />
          <dl className="grid gap-x-6 gap-y-4 p-5 sm:grid-cols-2">
            {info.map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs font-medium uppercase tracking-wide text-ink-400">{k}</dt>
                <dd className="mt-0.5 font-medium text-ink-800">{v}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <div className="space-y-5">
          {canReview && (
            <Card>
              <CardHeader title={t('business.reviewTitle')} />
              <div className="space-y-3 p-5">
                <p className="rounded-xl bg-sky-50 p-3 text-xs leading-relaxed text-sky-800">{t('business.reviewWarning')}</p>
                <Button
                  className="w-full"
                  onClick={() => setDecision('approved')}
                  icon={<Check className="h-4 w-4" />}
                  disabled={b.status === 'approved'}
                >
                  {t('business.approve')}
                </Button>
                <Button
                  className="w-full"
                  variant="outline"
                  onClick={() => setDecision('needs_correction')}
                  icon={<AlertTriangle className="h-4 w-4" />}
                >
                  {t('business.requestCorrection')}
                </Button>
                <Button
                  className="w-full"
                  variant="ghost"
                  onClick={() => setDecision('rejected')}
                  icon={<XCircle className="h-4 w-4 text-rose-500" />}
                >
                  {t('business.reject')}
                </Button>
              </div>
            </Card>
          )}
          <Card>
            <CardHeader title={t('nav.contributions')} />
            {b.contributions.length === 0 ? (
              <EmptyState />
            ) : (
              <ul className="divide-y divide-ink-100">
                {b.contributions.map((c) => (
                  <li key={c.id} className="px-5 py-3">
                    <div className="flex items-center justify-between">
                      <b>{c.year}</b>
                      <StatusBadge status={c.status} />
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-ink-100">
                      <motion.div
                        className="h-full rounded-full bg-brand-500"
                        initial={{ width: 0 }}
                        animate={{ width: `${(c.amount_paid / c.amount_due) * 100}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-xs text-ink-500">
                      {rwf(c.amount_paid)} / {rwf(c.amount_due)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card>
            <CardHeader title={t('business.history')} />
            {b.reviews.length === 0 ? (
              <p className="p-5 text-sm text-ink-400">—</p>
            ) : (
              <ol className="relative space-y-4 p-5 before:absolute before:bottom-5 before:left-[27px] before:top-5 before:w-px before:bg-ink-100">
                {b.reviews.map((r) => (
                  <li key={r.id} className="relative pl-8">
                    <span className="absolute left-0 top-1 h-3.5 w-3.5 rounded-full border-2 border-white bg-brand-500 ring-2 ring-brand-100" />
                    <div className="flex items-center gap-2">
                      <StatusBadge status={r.decision} />
                      <span className="text-xs text-ink-400">{timeAgo(r.created_at)}</span>
                    </div>
                    <p className="mt-1 text-sm text-ink-600">
                      {r.reviewer}
                      {r.note ? ` — ${r.note}` : ''}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>
      </div>

      <Modal
        open={!!decision}
        onClose={() => setDecision(null)}
        title={decision ? t(`status.${decision}`) : ''}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setDecision(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant={decision === 'rejected' ? 'danger' : 'primary'}
              loading={busy}
              onClick={review}
              disabled={decision !== 'approved' && !note.trim()}
            >
              {t('common.submit')}
            </Button>
          </>
        }
      >
        <Field label={t('business.reviewNote')} required={decision !== 'approved'}>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <p className="mt-3 flex items-center gap-2 text-xs text-ink-400">
          <Phone className="h-3.5 w-3.5" />
          SMS + email → {b.owner_name}
        </p>
      </Modal>
    </div>
  );
}
