const router = require('express').Router();
const { query, one } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const { ah, paginate, HttpError, ROLES, LEADERS, STAFF } = require('../utils/helpers');
const audit = require('../utils/audit');
const { invoicePdf, sendInvoice } = require('../services/invoices');
const { sendContributionReminders } = require('../services/reminders');

router.use(authenticate);

/** Make sure every approved business has a contribution row for the year. */
async function ensureYear(year, businessFilterSql = '', params = []) {
  await query(`INSERT IGNORE INTO contributions (business_id, year, level, amount_due)
    SELECT b.id, ?, b.level, l.amount FROM businesses b JOIN contribution_levels l ON l.level=b.level
    WHERE b.status='approved' ${businessFilterSql}`, [year, ...params]);
}

// Business owner: my contributions (current year auto-created)
router.get('/mine', ah(async (req, res) => {
  const year = new Date().getFullYear();
  await ensureYear(year, 'AND b.owner_id = ?', [req.user.id]);
  const rows = await query(`SELECT c.*, b.name business_name, b.status business_status FROM contributions c
    JOIN businesses b ON b.id=c.business_id WHERE b.owner_id = ? ORDER BY c.year DESC, b.name`, [req.user.id]);
  res.json(rows);
}));

// Staff: list contributions with filters
router.get('/', ah(async (req, res) => {
  const { page, limit, offset } = paginate(req.query);
  const year = Number(req.query.year) || new Date().getFullYear();
  await ensureYear(year);
  const where = ['c.year = ?']; const params = [year];
  if (req.user.role === ROLES.OWNER) { where.push('b.owner_id = ?'); params.push(req.user.id); }
  if (req.user.role === ROLES.DISTRICT) { where.push('b.district_id = ?'); params.push(req.user.district_id); }
  if (req.query.status) { where.push('c.status = ?'); params.push(req.query.status); }
  if (req.query.district_id) { where.push('b.district_id = ?'); params.push(req.query.district_id); }
  if (req.query.level) { where.push('c.level = ?'); params.push(req.query.level); }
  if (req.query.q) { where.push('b.name LIKE ?'); params.push(`%${req.query.q}%`); }
  const w = 'WHERE ' + where.join(' AND ');
  const rows = await query(`SELECT c.*, b.name business_name, d.name district_name FROM contributions c
    JOIN businesses b ON b.id=c.business_id JOIN districts d ON d.id=b.district_id ${w} ORDER BY b.name LIMIT ? OFFSET ?`, [...params, limit, offset]);
  const [sum] = await query(`SELECT COUNT(*) total, COALESCE(SUM(c.amount_due),0) due, COALESCE(SUM(c.amount_paid),0) paid FROM contributions c
    JOIN businesses b ON b.id=c.business_id ${w}`, params);
  res.json({ data: rows, total: sum.total, summary: { due: sum.due, paid: sum.paid }, page, limit });
}));

// Invoice PDF for one contribution (owner or staff)
router.get('/:id/invoice', ah(async (req, res) => {
  const c = await one('SELECT c.id, b.owner_id, b.district_id FROM contributions c JOIN businesses b ON b.id=c.business_id WHERE c.id = ?', [req.params.id]);
  if (!c) throw new HttpError(404, 'Invoice not found');
  const can = c.owner_id === req.user.id || [...LEADERS, ROLES.ADMIN].includes(req.user.role) ||
    (req.user.role === ROLES.DISTRICT && req.user.district_id === c.district_id);
  if (!can) throw new HttpError(404, 'Invoice not found');
  const { c: inv, pdf } = await invoicePdf(c.id);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${inv.invoice_number}.pdf"`);
  res.send(pdf);
}));

// Re-send the invoice by email + SMS
router.post('/:id/send-invoice', authorize(STAFF), ah(async (req, res) => {
  if (!(await sendInvoice(req.params.id))) throw new HttpError(404, 'Contribution not found');
  await audit(req, 'contribution.invoice_sent', 'contribution', req.params.id);
  res.json({ message: 'Invoice sent' });
}));

// Staff: send contribution reminders now (SMS + email + in-app) to every unpaid / partially paid business
router.post('/reminders', authorize(STAFF), ah(async (req, res) => {
  const districtId = req.user.role === ROLES.DISTRICT ? req.user.district_id : (req.body.district_id || null);
  const sent = await sendContributionReminders({ force: true, districtId });
  await audit(req, 'contribution.reminders_sent', 'contribution', null, { sent, districtId });
  res.json({ sent });
}));

module.exports = router;
