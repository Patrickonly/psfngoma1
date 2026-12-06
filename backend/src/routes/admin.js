/**
 * Reports/dashboards, user management and audit logs.
 */
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { query, one } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const { ah, HttpError, requireFields, normalizePhone, paginate, assertStrongPassword, ROLES, LEADERS, STAFF } = require('../utils/helpers');
const audit = require('../utils/audit');

router.use(authenticate);

/* ================= Dashboard ================= */
router.get('/dashboard', ah(async (req, res) => {
  const year = new Date().getFullYear();
  if (req.user.role === ROLES.OWNER) {
    const [businesses, contributions, complaints, certs, notifications] = await Promise.all([
      query('SELECT id, name, status, level FROM businesses WHERE owner_id = ?', [req.user.id]),
      query('SELECT c.*, b.name business_name FROM contributions c JOIN businesses b ON b.id=c.business_id WHERE b.owner_id=? AND c.year=?', [req.user.id, year]),
      query("SELECT status, COUNT(*) n FROM complaints WHERE user_id=? GROUP BY status", [req.user.id]),
      one("SELECT COUNT(*) n FROM certificates WHERE user_id=? AND status='valid'", [req.user.id]),
      query('SELECT * FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 5', [req.user.id]),
    ]);
    const upcoming = await query("SELECT id, title, starts_at, 'training' kind FROM trainings WHERE starts_at >= NOW() AND status='open' UNION ALL SELECT id, title, starts_at, type kind FROM events WHERE starts_at >= NOW() ORDER BY starts_at LIMIT 5");
    return res.json({ role: 'owner', year, businesses, contributions, complaints, certificates: certs.n, notifications, upcoming });
  }
  const dW = req.user.role === ROLES.DISTRICT ? 'AND b.district_id = ' + Number(req.user.district_id) : '';
  const [biz, contrib, pay, cmp, certs, recentPayments, pendingReviews] = await Promise.all([
    query(`SELECT status, COUNT(*) n FROM businesses b WHERE 1=1 ${dW} GROUP BY status`),
    query(`SELECT c.status, COUNT(*) n, SUM(c.amount_due) due, SUM(c.amount_paid) paid FROM contributions c JOIN businesses b ON b.id=c.business_id WHERE c.year=? ${dW} GROUP BY c.status`, [year]),
    query(`SELECT DATE_FORMAT(p.confirmed_at,'%Y-%m') m, SUM(p.amount) total FROM payments p JOIN businesses b ON b.id=p.business_id
           WHERE p.status='success' AND p.confirmed_at >= DATE_SUB(CURDATE(), INTERVAL 12 MONTH) ${dW} GROUP BY m ORDER BY m`),
    query(`SELECT c.status, COUNT(*) n FROM complaints c LEFT JOIN businesses b ON b.id=c.business_id WHERE 1=1 ${dW} GROUP BY c.status`),
    one("SELECT COUNT(*) n FROM certificates WHERE status='valid'"),
    query(`SELECT p.reference_id, p.amount, p.method, p.status, p.created_at, b.name business_name FROM payments p JOIN businesses b ON b.id=p.business_id WHERE 1=1 ${dW} ORDER BY p.id DESC LIMIT 6`),
    query(`SELECT b.id, b.name, b.created_at, d.name district_name FROM businesses b JOIN districts d ON d.id=b.district_id WHERE b.status='pending' ${dW} ORDER BY b.id LIMIT 6`),
  ]);
  // Fill every month of the last 12 so the chart never skips a month
  const byMonth = Object.fromEntries(pay.map((r) => [r.m, Number(r.total)]));
  const months = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    months.push({ m: key, label: d.toLocaleString('en', { month: 'short' }), total: byMonth[key] || 0 });
  }
  res.json({ role: 'staff', year, businesses: biz, contributions: contrib, monthlyPayments: months, complaints: cmp, certificates: certs.n, recentPayments, pendingReviews });
}));

/* ================= Reports ================= */
router.get('/reports', authorize(STAFF), ah(async (req, res) => {
  const year = Number(req.query.year) || new Date().getFullYear();
  const from = req.query.from || `${year}-01-01`;
  const to = req.query.to || `${year}-12-31`;
  const dW = req.user.role === ROLES.DISTRICT ? 'AND b.district_id = ' + Number(req.user.district_id) : '';
  const [byDistrict, byCategory, byLevel, contribStatus, totals, training, events, certs, verifications, complaints, opps] = await Promise.all([
    query(`SELECT d.name label, COUNT(b.id) businesses, SUM(b.status='approved') approved FROM districts d LEFT JOIN businesses b ON b.district_id=d.id ${dW} GROUP BY d.id HAVING businesses > 0 ORDER BY businesses DESC`),
    query(`SELECT COALESCE(c.name_en,'Uncategorised') label, COUNT(*) n FROM businesses b LEFT JOIN business_categories c ON c.id=b.category_id WHERE b.status='approved' ${dW} GROUP BY label ORDER BY n DESC`),
    query(`SELECT b.level label, COUNT(*) n FROM businesses b WHERE b.status='approved' ${dW} GROUP BY b.level ORDER BY b.level`),
    query(`SELECT c.status label, COUNT(*) n, SUM(c.amount_due) due, SUM(c.amount_paid) paid FROM contributions c JOIN businesses b ON b.id=c.business_id WHERE c.year=? ${dW} GROUP BY c.status`, [year]),
    one(`SELECT COALESCE(SUM(p.amount),0) total, COUNT(*) n FROM payments p JOIN businesses b ON b.id=p.business_id WHERE p.status='success' AND DATE(p.confirmed_at) BETWEEN ? AND ? ${dW}`, [from, to]),
    query(`SELECT t.title label, COUNT(r.id) registered, SUM(r.status IN ('attended','completed')) attended, SUM(r.status='completed') completed
           FROM trainings t LEFT JOIN training_registrations r ON r.training_id=t.id GROUP BY t.id ORDER BY t.starts_at DESC LIMIT 12`),
    query(`SELECT e.type label, COUNT(DISTINCT e.id) events, COUNT(a.id) registered, SUM(a.status='attended') attended FROM events e LEFT JOIN event_attendance a ON a.event_id=e.id GROUP BY e.type`),
    query(`SELECT status label, chain_status, COUNT(*) n FROM certificates GROUP BY status, chain_status`),
    query(`SELECT result label, COUNT(*) n FROM certificate_verifications GROUP BY result`),
    query(`SELECT c.status label, COUNT(*) n FROM complaints c LEFT JOIN businesses b ON b.id=c.business_id WHERE 1=1 ${dW} GROUP BY c.status`),
    query(`SELECT o.type label, COUNT(DISTINCT o.id) published, COUNT(i.id) interests FROM opportunities o LEFT JOIN opportunity_interests i ON i.opportunity_id=o.id GROUP BY o.type`),
  ]);
  res.json({ year, from, to, byDistrict, byCategory, byLevel, contribStatus, totals, training, events, certs, verifications, complaints, opportunities: opps });
}));

/* ================= Users (system administrator) ================= */
router.get('/users', authorize(ROLES.ADMIN, ROLES.PRESIDENT, ROLES.COORDINATOR), ah(async (req, res) => {
  const { page, limit, offset } = paginate(req.query);
  const where = []; const params = [];
  if (req.query.role) { where.push('u.role = ?'); params.push(req.query.role); }
  if (req.query.q) { where.push('(u.full_name LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)'); params.push(`%${req.query.q}%`, `%${req.query.q}%`, `%${req.query.q}%`); }
  const w = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const rows = await query(`SELECT u.id, u.full_name, u.email, u.phone, u.role, u.district_id, d.name district_name, u.language, u.is_active,
      u.last_login_at, u.created_at FROM users u LEFT JOIN districts d ON d.id=u.district_id ${w} ORDER BY u.id DESC LIMIT ? OFFSET ?`, [...params, limit, offset]);
  const [{ total }] = await query(`SELECT COUNT(*) total FROM users u ${w}`, params);
  res.json({ data: rows, total, page, limit });
}));

router.post('/users', authorize(ROLES.ADMIN), ah(async (req, res) => {
  requireFields(req.body, ['full_name', 'role', 'password']);
  const { full_name, email, role, district_id, language = 'en', password } = req.body;
  if (!Object.values(ROLES).includes(role)) throw new HttpError(400, 'Invalid role');
  if (role === ROLES.DISTRICT && !district_id) throw new HttpError(400, 'District officers need a district');
  const phone = req.body.phone ? normalizePhone(req.body.phone) : null;
  if (req.body.phone && !phone) throw new HttpError(400, 'Invalid phone');
  if (!email && !phone) throw new HttpError(400, 'Email or phone is required');
  assertStrongPassword(password);
  if (role === ROLES.VICE) {
    const c = await one("SELECT COUNT(*) n FROM users WHERE role='vice_president' AND is_active=1");
    if (c.n >= 2) throw new HttpError(400, 'There can only be two Vice Presidents');
  }
  const r = await query('INSERT INTO users (full_name,email,phone,password_hash,role,district_id,language) VALUES (?,?,?,?,?,?,?)',
    [full_name, email || null, phone, await bcrypt.hash(password, 12), role, district_id || null, language]);
  await audit(req, 'user.create', 'user', r.insertId, { role, email, phone });
  res.status(201).json({ id: r.insertId });
}));

// Admin may change role/district/active — but never payments or approvals (separation of duties)
router.patch('/users/:id', authorize(ROLES.ADMIN), ah(async (req, res) => {
  if (Number(req.params.id) === req.user.id && req.body.is_active === false) throw new HttpError(400, 'You cannot disable your own account');
  const fields = ['full_name', 'role', 'district_id', 'is_active', 'language'];
  const sets = fields.filter((f) => req.body[f] !== undefined);
  if (req.body.password) {
    assertStrongPassword(req.body.password);
    sets.push('password_hash');
    req.body.password_hash = await bcrypt.hash(req.body.password, 12);
  }
  if (!sets.length) throw new HttpError(400, 'Nothing to update');
  await query(`UPDATE users SET ${sets.map((f) => `${f} = ?`).join(', ')} WHERE id = ?`,
    [...sets.map((f) => (f === 'is_active' ? (req.body[f] ? 1 : 0) : req.body[f])), req.params.id]);
  const { password, password_hash, ...logged } = req.body;
  await audit(req, 'user.update', 'user', req.params.id, { ...logged, password_changed: !!password });
  res.json({ message: 'User updated' });
}));

/* ================= Contact messages (from the public Contact page) ================= */
router.get('/contact-messages', authorize(ROLES.ADMIN, ROLES.PRESIDENT, ROLES.COORDINATOR), ah(async (_req, res) => {
  res.json(await query('SELECT * FROM contact_messages ORDER BY id DESC LIMIT 200'));
}));
router.patch('/contact-messages/:id', authorize(ROLES.ADMIN, ROLES.PRESIDENT, ROLES.COORDINATOR), ah(async (req, res) => {
  await query('UPDATE contact_messages SET handled = ? WHERE id = ?', [req.body.handled ? 1 : 0, req.params.id]);
  res.json({ message: 'Updated' });
}));

/* ================= Audit logs ================= */
router.get('/audit-logs', authorize(ROLES.ADMIN, ROLES.PRESIDENT, ROLES.COORDINATOR), ah(async (req, res) => {
  const { page, limit, offset } = paginate(req.query);
  const where = []; const params = [];
  if (req.query.entity) { where.push('a.entity = ?'); params.push(req.query.entity); }
  if (req.query.action) { where.push('a.action LIKE ?'); params.push(`%${req.query.action}%`); }
  const w = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const rows = await query(`SELECT a.*, u.full_name user_name, u.role user_role FROM audit_logs a LEFT JOIN users u ON u.id=a.user_id
    ${w} ORDER BY a.id DESC LIMIT ? OFFSET ?`, [...params, limit, offset]);
  const [{ total }] = await query(`SELECT COUNT(*) total FROM audit_logs a ${w}`, params);
  res.json({ data: rows, total, page, limit });
}));

module.exports = router;
