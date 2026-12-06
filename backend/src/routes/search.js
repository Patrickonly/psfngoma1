/**
 * Global search (header search box). Results are limited to what the user's role may see.
 * GET /api/search?q=...
 */
const router = require('express').Router();
const { query } = require('../config/db');
const { authenticate } = require('../middleware/auth');
const { ah, ROLES, LEADERS, STAFF } = require('../utils/helpers');

router.get('/search', authenticate, ah(async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) return res.json({ results: [] });
  const like = `%${q}%`;
  const u = req.user;
  const isOwner = u.role === ROLES.OWNER;
  const isDistrict = u.role === ROLES.DISTRICT;
  const isStaff = STAFF.includes(u.role);
  const scope = (alias) => (isOwner ? ` AND ${alias}.owner_id = ${Number(u.id)}` : isDistrict ? ` AND ${alias}.district_id = ${Number(u.district_id)}` : '');

  const jobs = {
    businesses: query(`SELECT b.id, b.name title, CONCAT(d.name, ' · ', b.status) sub FROM businesses b JOIN districts d ON d.id=b.district_id
      WHERE (b.name LIKE ? OR b.rdb_reg_number LIKE ? OR b.representative_name LIKE ?)${scope('b')} ORDER BY b.name LIMIT 5`, [like, like, like]),
    payments: query(`SELECT p.reference_id id, CONCAT(p.reference_id, ' · ', FORMAT(p.amount,0), ' RWF') title, CONCAT(b.name, ' · ', p.status) sub
      FROM payments p JOIN businesses b ON b.id=p.business_id
      WHERE (p.reference_id LIKE ? OR p.receipt_number LIKE ? OR p.provider_txn_id LIKE ? OR b.name LIKE ?)
      ${isOwner ? ` AND p.user_id = ${Number(u.id)}` : isDistrict ? ` AND b.district_id = ${Number(u.district_id)}` : ''} ORDER BY p.id DESC LIMIT 5`, [like, like, like, like]),
    complaints: query(`SELECT c.id, CONCAT(c.tracking_number, ' · ', c.subject) title, c.status sub FROM complaints c LEFT JOIN businesses b ON b.id=c.business_id
      WHERE (c.tracking_number LIKE ? OR c.subject LIKE ?)
      ${isOwner ? ` AND c.user_id = ${Number(u.id)}` : isDistrict ? ` AND b.district_id = ${Number(u.district_id)}` : ''} ORDER BY c.id DESC LIMIT 5`, [like, like]),
    trainings: query('SELECT id, title, DATE_FORMAT(starts_at, "%d %b %Y") sub FROM trainings WHERE title LIKE ? ORDER BY starts_at DESC LIMIT 4', [like]),
    certificates: query(`SELECT id, CONCAT(certificate_number, ' · ', recipient_name) title, training_title sub FROM certificates
      WHERE (certificate_number LIKE ? OR recipient_name LIKE ? OR training_title LIKE ?)${isStaff ? '' : ` AND user_id = ${Number(u.id)}`} LIMIT 4`, [like, like, like]),
    opportunities: query('SELECT id, title, organization sub FROM opportunities WHERE is_active=1 AND (title LIKE ? OR organization LIKE ?) LIMIT 4', [like, like]),
    announcements: query('SELECT id, title, category sub FROM announcements WHERE title LIKE ? ORDER BY id DESC LIMIT 4', [like]),
  };
  if ([ROLES.ADMIN, ...LEADERS].includes(u.role))
    jobs.users = query('SELECT id, full_name title, CONCAT(role, " · ", COALESCE(email, phone)) sub FROM users WHERE full_name LIKE ? OR email LIKE ? OR phone LIKE ? LIMIT 4', [like, like, like]);

  const keys = Object.keys(jobs);
  const values = await Promise.all(keys.map((k) => jobs[k].catch(() => [])));
  const link = {
    businesses: (r) => `/app/businesses/${r.id}`, payments: (r) => `/app/payments/${r.id}`, complaints: (r) => `/app/complaints/${r.id}`,
    trainings: () => '/app/trainings', certificates: () => '/app/certificates', opportunities: () => '/app/opportunities',
    announcements: () => '/app/announcements', users: () => '/app/users',
  };
  const results = keys.map((k, i) => ({ group: k, items: values[i].map((r) => ({ ...r, link: link[k](r) })) })).filter((g) => g.items.length);
  res.json({ results });
}));

module.exports = router;
