import { useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { CalendarDays, Check, MapPin, Megaphone, MessageSquareText, Pin, Plus, Trash2, Users } from '../../components/icons';
import { api, errMsg } from '../../lib/api';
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
  Segmented,
  Select,
  Textarea,
  useFetch,
} from '../../components/ui';
import { cn, fmtDate, timeAgo } from '../../lib/format';
/* eslint-disable @typescript-eslint/no-explicit-any */
const CATS = ['meeting', 'training', 'exhibition', 'deadline', 'update', 'district'];
const catColor = {
  meeting: 'from-sky-500 to-sky-600',
  training: 'from-violet-500 to-violet-600',
  exhibition: 'from-sun-400 to-sun-600',
  deadline: 'from-rose-500 to-rose-600',
  update: 'from-brand-500 to-[#0b6b59]',
  district: 'from-navy-600 to-navy-800',
};
export function Announcements() {
  const { t, i18n } = useTranslation();
  const { user, meta } = useAuth();
  const [cat, setCat] = useState('');
  const { data, loading, reload } = useFetch(`/announcements${cat ? `?category=${cat}` : ''}`, [cat]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({
    title: '',
    body: '',
    category: 'update',
    district_id: '',
    send_sms: false,
    is_pinned: false,
    rw_title: '',
    rw_body: '',
    fr_title: '',
    fr_body: '',
    en_title: '',
    en_body: '',
  });
  const canPublish = user && [...LEADERS, 'district_officer', 'admin'].includes(user.role);
  const publish = async () => {
    setBusy(true);
    try {
      const i18nObj = {};
      ['rw', 'fr', 'en'].forEach((l) => {
        if (f[`${l}_title`]) i18nObj[l] = { title: f[`${l}_title`], body: f[`${l}_body`] || f.body };
      });
      const { data } = await api.post('/announcements', {
        title: f.title,
        body: f.body,
        category: f.category,
        district_id: f.district_id || null,
        send_sms: f.send_sms,
        is_pinned: f.is_pinned,
        i18n: Object.keys(i18nObj).length ? i18nObj : null,
      });
      toast.success(t('ann.sent', { n: data.recipients }));
      setOpen(false);
      setF({ ...f, title: '', body: '', rw_title: '', rw_body: '', fr_title: '', fr_body: '', en_title: '', en_body: '' });
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  const del = async (id) => {
    if (!confirm(t('common.delete') + '?')) return;
    await api.delete(`/announcements/${id}`);
    reload();
  };
  const loc = (a) => {
    let tr = null;
    try {
      tr = (typeof a.i18n === 'string' ? JSON.parse(a.i18n) : a.i18n)?.[i18n.language];
    } catch {
      /* ignore */
    }
    return { title: tr?.title || a.title, body: tr?.body || a.body };
  };
  return (
    <div>
      <PageHeader
        icon={<Megaphone />}
        title={t('ann.title')}
        subtitle={t('ann.sub')}
        action={
          canPublish && (
            <Button onClick={() => setOpen(true)} icon={<Plus className="h-4 w-4" />}>
              {t('ann.new')}
            </Button>
          )
        }
      />
      <div className="mb-5">
        <Segmented
          value={cat}
          onChange={setCat}
          options={[{ value: '', label: t('common.all') }, ...CATS.map((c) => ({ value: c, label: t(`ann.cat_${c}`) }))]}
        />
      </div>
      {loading ? (
        <Card>
          <LoadingBlock />
        </Card>
      ) : !data?.data.length ? (
        <Card>
          <EmptyState icon={<Megaphone className="h-7 w-7" />} />
        </Card>
      ) : (
        <div className="space-y-4">
          {data.data.map((a, i) => {
            const l = loc(a);
            return (
              <motion.div key={a.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
                <Card className="flex gap-4 p-5 sm:gap-5" hover>
                  <div
                    className={cn(
                      'grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-navy-900 text-white shadow',
                      catColor[a.category],
                    )}
                  >
                    <Megaphone className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge color="gray">{t(`ann.cat_${a.category}`)}</Badge>
                      {a.is_pinned ? (
                        <Badge color="amber">
                          <Pin className="h-3 w-3" /> Pinned
                        </Badge>
                      ) : null}
                      {a.district_name && (
                        <Badge color="blue">
                          <MapPin className="h-3 w-3" />
                          {a.district_name}
                        </Badge>
                      )}
                      <span className="text-xs text-ink-400">
                        {timeAgo(a.created_at)} · {a.author}
                      </span>
                    </div>
                    <h3 className="mt-2 text-lg font-bold text-ink-900">{l.title}</h3>
                    <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-ink-600">{l.body}</p>
                  </div>
                  {canPublish && (user?.role !== 'district_officer' || a.author_id === user.id) && (
                    <button
                      onClick={() => del(a.id)}
                      className="self-start rounded-lg p-2 text-ink-300 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={t('ann.new')}
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button loading={busy} disabled={!f.title || !f.body} onClick={publish}>
              {t('common.publish')}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('common.title')} required className="sm:col-span-2">
            <Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
          </Field>
          <Field label={t('ann.body')} required className="sm:col-span-2">
            <Textarea value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} />
          </Field>
          <Field label={t('common.category')}>
            <Select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
              {CATS.map((c) => (
                <option key={c} value={c}>
                  {t(`ann.cat_${c}`)}
                </option>
              ))}
            </Select>
          </Field>
          {user?.role !== 'district_officer' && (
            <Field label={t('ann.audience')}>
              <Select value={f.district_id} onChange={(e) => setF({ ...f, district_id: e.target.value })}>
                <option value="">{t('ann.everyone')}</option>
                {meta?.districts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              className="rounded text-brand-600"
              checked={f.send_sms}
              onChange={(e) => setF({ ...f, send_sms: e.target.checked })}
            />
            <MessageSquareText className="h-4 w-4 text-ink-400" />
            {t('ann.sendSms')}
          </label>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              className="rounded text-brand-600"
              checked={f.is_pinned}
              onChange={(e) => setF({ ...f, is_pinned: e.target.checked })}
            />
            <Pin className="h-4 w-4 text-ink-400" />
            {t('ann.pin')}
          </label>
        </div>
        <details className="mt-5 rounded-2xl border border-ink-100 p-4">
          <summary className="cursor-pointer text-sm font-semibold text-ink-700">{t('ann.translations')}</summary>
          <div className="mt-4 grid gap-4">
            {['rw', 'en', 'fr'].map((l) => (
              <div key={l} className="grid gap-2 sm:grid-cols-[60px_1fr]">
                <span className="pt-2 text-xs font-bold uppercase text-ink-400">{l}</span>
                <div className="space-y-2">
                  <Input
                    placeholder={t('common.title')}
                    value={f[`${l}_title`]}
                    onChange={(e) => setF({ ...f, [`${l}_title`]: e.target.value })}
                  />
                  <Textarea
                    rows={2}
                    placeholder={t('ann.body')}
                    value={f[`${l}_body`]}
                    onChange={(e) => setF({ ...f, [`${l}_body`]: e.target.value })}
                  />
                </div>
              </div>
            ))}
          </div>
        </details>
      </Modal>
    </div>
  );
}
export function Events() {
  const { t } = useTranslation();
  const { user, meta } = useAuth();
  const { data, loading, reload } = useFetch('/events');
  const [open, setOpen] = useState(false);
  const [att, setAtt] = useState(null);
  const { data: attendees, reload: reloadAtt } = useFetch(att ? `/events/${att.id}/attendance` : null, [att?.id]);
  const [f, setF] = useState({ type: 'meeting', title: '', description: '', venue: '', starts_at: '', ends_at: '', district_id: '' });
  const [busy, setBusy] = useState(false);
  const staff = user && [...LEADERS, 'district_officer', 'admin'].includes(user.role);
  const create = async () => {
    setBusy(true);
    try {
      await api.post('/events', f);
      setOpen(false);
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  const register = async (id) => {
    await api.post(`/events/${id}/register`);
    toast.success(t('common.registered'));
    reload();
  };
  const mark = async (uid, status) => {
    await api.post(`/events/${att.id}/attendance`, { user_id: uid, status });
    reloadAtt();
  };
  return (
    <div>
      <PageHeader
        icon={<CalendarDays />}
        title={t('events.title')}
        subtitle={t('events.sub')}
        action={
          staff && (
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => setOpen(true)}>
              {t('events.new')}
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
          <EmptyState icon={<CalendarDays className="h-7 w-7" />} />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.map((e, i) => {
            const d = new Date(e.starts_at.replace(' ', 'T'));
            const past = d < new Date();
            return (
              <motion.div key={e.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
                <Card hover className={cn('flex h-full flex-col overflow-hidden', past && 'opacity-70')}>
                  <div className={cn('flex items-center gap-4 p-5 text-white', e.type === 'meeting' ? 'bg-sky-600' : 'bg-sun-500')}>
                    <div className="rounded-xl bg-white/15 px-3 py-2 text-center backdrop-blur">
                      <p className="text-[10px] font-bold uppercase">{d.toLocaleString('en', { month: 'short' })}</p>
                      <p className="text-2xl font-bold leading-none">{d.getDate()}</p>
                    </div>
                    <div>
                      <Badge className="!bg-white/20 !text-white !ring-white/30">{t(`events.${e.type}`)}</Badge>
                      <h3 className="mt-1.5 font-bold leading-snug">{e.title}</h3>
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col p-5 text-sm">
                    {e.description && <p className="text-ink-600">{e.description}</p>}
                    <div className="mt-3 space-y-1.5 text-ink-500">
                      <p className="flex items-center gap-2">
                        <CalendarDays className="h-4 w-4" />
                        {fmtDate(e.starts_at, true)}
                      </p>
                      {e.venue && (
                        <p className="flex items-center gap-2">
                          <MapPin className="h-4 w-4" />
                          {e.venue}
                          {e.district_name ? ` · ${e.district_name}` : ''}
                        </p>
                      )}
                      <p className="flex items-center gap-2">
                        <Users className="h-4 w-4" />
                        {t('trn.seats', { n: e.registered })}
                      </p>
                    </div>
                    <div className="mt-auto flex gap-2 pt-4">
                      {e.my_status ? (
                        <Badge color="green">
                          <Check className="h-3 w-3" />
                          {t(`status.${e.my_status}`)}
                        </Badge>
                      ) : (
                        !past && (
                          <Button size="sm" onClick={() => register(e.id)}>
                            {t('common.register')}
                          </Button>
                        )
                      )}
                      {staff && (
                        <Button size="sm" variant="outline" onClick={() => setAtt(e)}>
                          {t('events.attendees')}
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
        title={t('events.new')}
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button loading={busy} disabled={!f.title || !f.starts_at} onClick={create}>
              {t('common.create')}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('common.category')}>
            <Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>
              <option value="meeting">{t('events.meeting')}</option>
              <option value="exhibition">{t('events.exhibition')}</option>
            </Select>
          </Field>
          {user?.role !== 'district_officer' && (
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
          )}
          <Field label={t('common.title')} required className="sm:col-span-2">
            <Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
          </Field>
          <Field label={t('common.description')} className="sm:col-span-2">
            <Textarea rows={3} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
          </Field>
          <Field label={t('common.venue')} className="sm:col-span-2">
            <Input value={f.venue} onChange={(e) => setF({ ...f, venue: e.target.value })} />
          </Field>
          <Field label={t('common.starts')} required>
            <Input type="datetime-local" value={f.starts_at} onChange={(e) => setF({ ...f, starts_at: e.target.value })} />
          </Field>
          <Field label={t('trn.ends')}>
            <Input type="datetime-local" value={f.ends_at} onChange={(e) => setF({ ...f, ends_at: e.target.value })} />
          </Field>
        </div>
      </Modal>
      <Modal open={!!att} onClose={() => setAtt(null)} title={`${t('events.attendees')} · ${att?.title || ''}`}>
        {!attendees?.length ? (
          <EmptyState />
        ) : (
          <ul className="divide-y divide-ink-100">
            {attendees.map((a) => (
              <li key={a.id} className="flex items-center gap-3 py-3">
                <div className="flex-1">
                  <p className="font-semibold">{a.full_name}</p>
                  <p className="text-xs text-ink-400">{a.phone}</p>
                </div>
                <Button size="sm" variant={a.status === 'attended' ? 'primary' : 'outline'} onClick={() => mark(a.user_id, 'attended')}>
                  {t('events.markAttended')}
                </Button>
                <Button size="sm" variant={a.status === 'absent' ? 'danger' : 'outline'} onClick={() => mark(a.user_id, 'absent')}>
                  {t('events.markAbsent')}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </div>
  );
}
