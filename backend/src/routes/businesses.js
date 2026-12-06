const router = require('express').Router();
const path = require('path');
const fs = require('fs');
const { query, one } = require('../config/db');
const env = require('../config/env');
const { authenticate, authorize } = require('../middleware/auth');
const { diskUpload } = require('../middleware/upload');
const { ah, HttpError, requireFields, normalizePhone, paginate, ROLES, STAFF, LEADERS } = require('../utils/helpers');
const audit = require('../utils/audit');
const { notifyUser } = require('../services/notify');
const { sendInvoice } = require('../services/invoices');

const upload = diskUpload('rdb');
router.use(authenticate);

const SELECT = `SELECT b.*, d.name AS district_name, p.name AS province_name, c.name_en AS category_en,
  c.name_rw AS category_rw, c.name_fr AS category_fr, l.amount AS level_amount, u.full_name AS owner_name
  FROM businesses b JOIN districts d ON d.id=b.district_id JOIN provinces p ON p.id=b.province_id
  LEFT JOIN business_categories c ON c.id=b.category_id JOIN contribution_levels l ON l.level=b.level
  JOIN users u ON u.id=b.owner_id`;

/** Only owner, leaders/admin, or officer of the same district may view. */
function canView(user, b) {
  if (b.owner_id === user.id) return true;
  if ([...LEADERS, ROLES.ADMIN].includes(user.role)) return true;
  return user.role === ROLES.DISTRICT && user.district_id === b.district_id;
}

// Directory / list with filters
router.get('/', ah(async (req, res) => {
  const { page, limit, offset } = paginate(req.query);
  const where = [];
  const params = [];
  if (req.user.role === ROLES.OWNER) { where.push('b.owner_id = ?'); params.push(req.user.id); }
  if (req.user.role === ROLES.DISTRICT) { where.push('b.district_id = ?'); params.push(req.user.district_id); }
  const f = req.query;
  if (f.q) { where.push('(b.name LIKE ? OR b.activity LIKE ? OR b.rdb_reg_number LIKE ?)'); params.push(`%${f.q}%`, `%${f.q}%`, `%${f.q}%`); }
  for (const [k, col] of [['district_id', 'b.district_id'], ['province_id', 'b.province_id'], ['category_id', 'b.category_id'], ['level', 'b.level'], ['status', 'b.status']])
    if (f[k]) { where.push(`${col} = ?`); params.push(f[k]); }
  for (const k of ['sector', 'cell', 'village']) if (f[k]) { where.push(`b.${k} LIKE ?`); params.push(`%${f[k]}%`); }
  const year = Number(f.year) || new Date().getFullYear();
  let join = '';
  if (f.payment_status) {
    join = ' LEFT JOIN contributions ct ON ct.business_id=b.id AND ct.year=' + Number(year);
    where.push("COALESCE(ct.status,'unpaid') = ?"); params.push(f.payment_status);
  }
  const w = where.length ? ' WHERE ' + where.join(' AND ') : '';
  const base = SELECT + join + w;
  const [rows, [{ total }]] = await Promise.all([
    query(`${base} ORDER BY b.created_at DESC LIMIT ? OFFSET ?`, [...params, limit, offset]),
    query(`SELECT COUNT(*) total FROM businesses b${join}${w}`, params),
  ]);
  // Hide contact/financial details from roles that should not see them
  const isStaff = STAFF.includes(req.user.role);
  res.json({ data: rows.map((r) => (isStaff || r.owner_id === req.user.id ? r : { ...r, phone: null, email: null })), total, page, limit });
}));

router.get('/:id', ah(async (req, res) => {
  const b = await one(`${SELECT} WHERE b.id = ?`, [req.params.id]);
  if (!b || !canView(req.user, b)) throw new HttpError(404, 'Business not found');
  const [reviews, contributions] = await Promise.all([
    query('SELECT r.*, u.full_name reviewer FROM business_reviews r JOIN users u ON u.id=r.reviewer_id WHERE business_id=? ORDER BY r.id DESC', [b.id]),
    query('SELECT * FROM contributions WHERE business_id=? ORDER BY year DESC', [b.id]),
  ]);
  res.json({ ...b, reviews, contributions });
}));

// Register a business with RDB certificate
router.post('/', authorize(ROLES.OWNER, ROLES.ADMIN, ROLES.COORDINATOR), upload.single('rdb_certificate'), ah(async (req, res) => {
  requireFields(req.body, ['name', 'representative_name', 'phone', 'level', 'province_id', 'district_id', 'sector', 'cell', 'village']);
  if (!req.file) throw new HttpError(400, 'Please upload your RDB registration certificate');
  const phone = normalizePhone(req.body.phone);
  if (!phone) throw new HttpError(400, 'Invalid business phone number');
  const lvl = Number(req.body.level);
  if (!(lvl >= 1 && lvl <= 8)) throw new HttpError(400, 'Invalid contribution level');
  const b = req.body;
  const r = await query(
    `INSERT INTO businesses (owner_id,name,representative_name,category_id,activity,phone,email,level,province_id,district_id,
      sector,cell,village,rdb_reg_number,rdb_certificate_path) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [req.user.id, b.name.trim(), b.representative_name.trim(), b.category_id || null, b.activity || null, phone, b.email || null, lvl,
      b.province_id, b.district_id, b.sector, b.cell, b.village, b.rdb_reg_number || null, path.join('rdb', req.file.filename)]);
  await audit(req, 'business.register', 'business', r.insertId, { name: b.name });
  res.status(201).json({ id: r.insertId, message: 'Business submitted for review' });
}));

// Owner corrects details (only while pending / needs_correction)
router.put('/:id', upload.single('rdb_certificate'), ah(async (req, res) => {
  const b = await one('SELECT * FROM businesses WHERE id = ?', [req.params.id]);
  if (!b) throw new HttpError(404, 'Business not found');
  const isOwner = b.owner_id === req.user.id;
  const isAdmin = [ROLES.ADMIN, ROLES.COORDINATOR].includes(req.user.role);
  if (!isOwner && !isAdmin) throw new HttpError(403, 'Not allowed');
  if (isOwner && !isAdmin && !['pending', 'needs_correction'].includes(b.status))
    throw new HttpError(400, 'Approved businesses can only be changed by the coordinator');
  const fields = ['name', 'representative_name', 'category_id', 'activity', 'email', 'level', 'province_id', 'district_id', 'sector', 'cell', 'village', 'rdb_reg_number'];
  const sets = []; const params = [];
  for (const f of fields) if (req.body[f] !== undefined && req.body[f] !== '') { sets.push(`${f} = ?`); params.push(req.body[f]); }
  if (req.body.phone) { const p = normalizePhone(req.body.phone); if (!p) throw new HttpError(400, 'Invalid phone'); sets.push('phone = ?'); params.push(p); }
  if (req.file) { sets.push('rdb_certificate_path = ?'); params.push(path.join('rdb', req.file.filename)); }
  if (isOwner && b.status === 'needs_correction') sets.push("status = 'pending'");
  if (sets.length) await query(`UPDATE businesses SET ${sets.join(', ')} WHERE id = ?`, [...params, b.id]);
  await audit(req, 'business.update', 'business', b.id, { changed: Object.keys(req.body) });
  res.json({ message: 'Business updated' });
}));

// Review: approve / needs_correction / reject (coordinator + leaders)
router.post('/:id/review', authorize(LEADERS), ah(async (req, res) => {
  const { decision, note } = req.body;
  if (!['approved', 'needs_correction', 'rejected'].includes(decision)) throw new HttpError(400, 'Invalid decision');
  if (decision !== 'approved' && !note) throw new HttpError(400, 'A reason is required for corrections or rejections');
  const b = await one('SELECT * FROM businesses WHERE id = ?', [req.params.id]);
  if (!b) throw new HttpError(404, 'Business not found');
  await query('UPDATE businesses SET status=?, review_note=?, reviewed_by=?, reviewed_at=NOW() WHERE id=?', [decision, note || null, req.user.id, b.id]);
  await query('INSERT INTO business_reviews (business_id, reviewer_id, decision, note) VALUES (?,?,?,?)', [b.id, req.user.id, decision, note || null]);
  if (decision === 'approved') {
    const lvl = await one('SELECT amount FROM contribution_levels WHERE level = ?', [b.level]);
    await query('INSERT IGNORE INTO contributions (business_id, year, level, amount_due) VALUES (?,?,?,?)', [b.id, new Date().getFullYear(), b.level, lvl.amount]);
    const c = await one('SELECT id, invoice_sent_at FROM contributions WHERE business_id = ? AND year = ?', [b.id, new Date().getFullYear()]);
    if (c && !c.invoice_sent_at) setTimeout(() => sendInvoice(c.id).catch((e) => console.error('[invoice]', e.message)), 1500);
  }
  await audit(req, `business.${decision}`, 'business', b.id, { note });
  const owner = await one('SELECT * FROM users WHERE id = ?', [b.owner_id]);
  const decisionText = {
    approved: { en: 'approved', rw: 'bwemejwe', fr: 'approuvée' },
    needs_correction: { en: 'returned for correction', rw: 'bukeneye gukosorwa', fr: 'renvoyée pour correction' },
    rejected: { en: 'rejected', rw: 'bwanzwe', fr: 'rejetée' },
  }[decision];
  notifyUser(owner, 'business_review', { business: b.name, decisionText, note }, { link: `/app/businesses/${b.id}` });
  res.json({ message: `Business ${decision}` });
}));

// Serve RDB certificate (auth + permission checked)
router.get('/:id/rdb-certificate', ah(async (req, res) => {
  const b = await one('SELECT * FROM businesses WHERE id = ?', [req.params.id]);
  if (!b || !canView(req.user, b) || !b.rdb_certificate_path) throw new HttpError(404, 'File not found');
  const file = path.join(env.uploadDir, b.rdb_certificate_path);
  if (!file.startsWith(env.uploadDir) || !fs.existsSync(file)) throw new HttpError(404, 'File not found');
  res.sendFile(file);
}));

module.exports = router;
