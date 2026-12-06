/**
 * Announcements, events (meetings / exhibitions) and in-app notifications.
 */
const router = require('express').Router();
const { query, one } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const { ah, HttpError, requireFields, paginate, ROLES, LEADERS } = require('../utils/helpers');
const audit = require('../utils/audit');
const { sendSms } = require('../services/sms');

router.use(authenticate);
const PUBLISHERS = [...LEADERS, ROLES.DISTRICT, ROLES.ADMIN];

/* ---------------- Announcements ---------------- */
router.get('/announcements', ah(async (req, res) => {
  const { page, limit, offset } = paginate(req.query);
  // Users see global announcements + their district's
  let districtIds = [];
  if (req.user.district_id) districtIds.push(req.user.district_id);
  const own = await query('SELECT DISTINCT district_id FROM businesses WHERE owner_id = ?', [req.user.id]);
  districtIds = [...new Set([...districtIds, ...own.map((r) => r.district_id)])];
  const staffAll = [...LEADERS, ROLES.ADMIN].includes(req.user.role);
  const where = staffAll ? '1=1' : `(a.district_id IS NULL${districtIds.length ? ` OR a.district_id IN (${districtIds.map(() => '?').join(',')})` : ''})`;
  const params = staffAll ? [] : districtIds;
  const catW = req.query.category ? ' AND a.category = ?' : '';
  if (req.query.category) params.push(req.query.category);
  const rows = await query(`SELECT a.*, u.full_name author, d.name district_name FROM announcements a JOIN users u ON u.id=a.author_id
    LEFT JOIN districts d ON d.id=a.district_id WHERE ${where}${catW} ORDER BY a.is_pinned DESC, a.id DESC LIMIT ? OFFSET ?`, [...params, limit, offset]);
  res.json({ data: rows, page, limit });
}));

router.post('/announcements', authorize(PUBLISHERS), ah(async (req, res) => {
  requireFields(req.body, ['title', 'body']);
  const { title, body, category = 'update', i18n = null, send_sms = false, is_pinned = false } = req.body;
  // District officers can only publish to their own district
  const districtId = req.user.role === ROLES.DISTRICT ? req.user.district_id : (req.body.district_id || null);
  const r = await query('INSERT INTO announcements (author_id, category, title, body, i18n, district_id, send_sms, is_pinned) VALUES (?,?,?,?,?,?,?,?)',
    [req.user.id, category, title, body, i18n ? JSON.stringify(i18n) : null, districtId, send_sms ? 1 : 0, is_pinned ? 1 : 0]);

  // Fan-out: in-app notification for all target users, SMS if requested
  const target = districtId
    ? await query(`SELECT DISTINCT u.id, u.phone, u.language, u.full_name FROM users u LEFT JOIN businesses b ON b.owner_id=u.id
        WHERE u.is_active=1 AND (b.district_id = ? OR u.district_id = ?)`, [districtId, districtId])
    : await query('SELECT id, phone, language, full_name FROM users WHERE is_active=1');
  if (target.length) {
    const values = target.map((u) => {
      const loc = (i18n && i18n[u.language]) || {};
      return [u.id, 'announcement', loc.title || title, (loc.body || body).slice(0, 500), '/app/announcements'];
    });
    await query('INSERT INTO notifications (user_id, type, title, body, link) VALUES ?', [values]);
    if (send_sms) {
      (async () => {
        for (const u of target) {
          const loc = (i18n && i18n[u.language]) || {};
          await sendSms(u.phone, `PSF: ${loc.title || title}. ${(loc.body || body).slice(0, 300)}`, u.full_name);
        }
      })();
    }
  }
  await audit(req, 'announcement.publish', 'announcement', r.insertId, { title, recipients: target.length, send_sms });
  res.status(201).json({ id: r.insertId, recipients: target.length });
}));

router.delete('/announcements/:id', authorize(PUBLISHERS), ah(async (req, res) => {
  const a = await one('SELECT * FROM announcements WHERE id = ?', [req.params.id]);
  if (!a) throw new HttpError(404, 'Not found');
  if (req.user.role === ROLES.DISTRICT && a.author_id !== req.user.id) throw new HttpError(403, 'Not allowed');
  await query('DELETE FROM announcements WHERE id = ?', [a.id]);
  await audit(req, 'announcement.delete', 'announcement', a.id, { title: a.title });
  res.json({ message: 'Deleted' });
}));

/* ---------------- Events: meetings & exhibitions ---------------- */
router.get('/events', ah(async (req, res) => {
  const rows = await query(`SELECT e.*, d.name district_name,
      (SELECT COUNT(*) FROM event_attendance ea WHERE ea.event_id=e.id) registered,
      (SELECT status FROM event_attendance ea WHERE ea.event_id=e.id AND ea.user_id=?) my_status
    FROM events e LEFT JOIN districts d ON d.id=e.district_id ORDER BY e.starts_at DESC LIMIT 100`, [req.user.id]);
  res.json(rows);
}));

router.post('/events', authorize(PUBLISHERS), ah(async (req, res) => {
  requireFields(req.body, ['type', 'title', 'starts_at']);
  const { type, title, description, venue, starts_at, ends_at } = req.body;
  const districtId = req.user.role === ROLES.DISTRICT ? req.user.district_id : (req.body.district_id || null);
  const r = await query('INSERT INTO events (type,title,description,venue,district_id,starts_at,ends_at,created_by) VALUES (?,?,?,?,?,?,?,?)',
    [type, title, description || null, venue || null, districtId, starts_at, ends_at || null, req.user.id]);
  await audit(req, 'event.create', 'event', r.insertId, { title });
  res.status(201).json({ id: r.insertId });
}));

router.post('/events/:id/register', ah(async (req, res) => {
  await query('INSERT IGNORE INTO event_attendance (event_id, user_id) VALUES (?,?)', [req.params.id, req.user.id]);
  res.json({ message: 'Registered' });
}));

router.get('/events/:id/attendance', authorize(PUBLISHERS), ah(async (req, res) => {
  res.json(await query(`SELECT ea.*, u.full_name, u.phone FROM event_attendance ea JOIN users u ON u.id=ea.user_id WHERE event_id=?`, [req.params.id]));
}));

router.post('/events/:id/attendance', authorize(PUBLISHERS), ah(async (req, res) => {
  const { user_id, status } = req.body;
  if (!['registered', 'attended', 'absent'].includes(status)) throw new HttpError(400, 'Invalid status');
  await query('INSERT INTO event_attendance (event_id,user_id,status) VALUES (?,?,?) ON DUPLICATE KEY UPDATE status=VALUES(status)', [req.params.id, user_id, status]);
  await audit(req, 'event.attendance', 'event', req.params.id, { user_id, status });
  res.json({ message: 'Saved' });
}));

/* ---------------- Notifications ---------------- */
router.get('/notifications', ah(async (req, res) => {
  res.json(await query('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 50', [req.user.id]));
}));
router.post('/notifications/read-all', ah(async (req, res) => {
  await query('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [req.user.id]);
  res.json({ message: 'ok' });
}));
router.post('/notifications/:id/read', ah(async (req, res) => {
  await query('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
  res.json({ message: 'ok' });
}));

module.exports = router;
