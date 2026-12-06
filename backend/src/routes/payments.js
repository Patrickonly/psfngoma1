const router = require('express').Router();
const express = require('express');
const { query, one } = require('../config/db');
const env = require('../config/env');
const { authenticate, authorize } = require('../middleware/auth');
const { ah, HttpError, normalizePhone, paymentReference, paginate, ROLES, LEADERS, STAFF } = require('../utils/helpers');
const audit = require('../utils/audit');
const lmbtech = require('../services/lmbtech');
const { syncWithGateway, finalizeSuccessfulPayment, markPaymentFailed } = require('../services/payments');
const { generateReceipt } = require('../services/pdf');

/* =====================================================================
 * PUBLIC — LMBTech callback  (POST /api/payments/callback)
 * Handles JSON (MoMo) and form-data (card). Never trusts the body alone:
 * it re-queries LMBTech for the authoritative status before crediting.
 * ===================================================================== */
router.post('/callback', express.urlencoded({ extended: true }), ah(async (req, res) => {
  const data = { ...req.query, ...req.body };
  const ref = data.reference_id || data.referenceId || data.OrderMerchantReference;
  console.log('[lmbtech:callback]', JSON.stringify(data));
  if (!ref) return res.status(400).json({ status: false, message: 'Invalid callback data' });

  const payment = await one('SELECT * FROM payments WHERE reference_id = ?', [ref]);
  if (!payment) return res.status(404).json({ status: false, message: 'Reference not found' });

  await query('INSERT INTO payment_status_logs (payment_id, old_status, new_status, source, payload) VALUES (?,?,?,?,?)',
    [payment.id, payment.status, String(data.status || 'callback'), 'callback_received', JSON.stringify(data)]);

  let outcome;
  if (env.lmbtech.verifyCallback) {
    outcome = await syncWithGateway(payment, 'callback');
  } else {
    const s = lmbtech.normalizeStatus(data.status);
    if (s === 'success') await finalizeSuccessfulPayment(payment.id, { txnId: data.transaction_id, source: 'callback', payload: data });
    else if (s !== 'pending') await markPaymentFailed(payment.id, { status: s, source: 'callback', payload: data });
    outcome = { status: s };
  }

  const siteUrl = `${env.appUrl}/app/payments/${payment.reference_id}`;
  // Card payments land here through a browser redirect → send the user back to the app
  if (req.is('application/x-www-form-urlencoded') && req.accepts(['json', 'html']) === 'html')
    return res.redirect(siteUrl);
  res.json({ status: true, message: 'Callback received and processed', data: { reference_id: ref, status: outcome.status }, site_url: siteUrl });
}));

// Card return (browser redirect after Pesapal) → bounce to frontend
router.get('/card-return', ah(async (req, res) => {
  const ref = req.query.reference_id || req.query.OrderMerchantReference || '';
  res.redirect(`${env.appUrl}/app/payments/${encodeURIComponent(ref)}`);
}));

/* =====================================================================
 * AUTHENTICATED
 * ===================================================================== */
router.use(authenticate);

// Initiate a contribution payment (full or partial)
router.post('/initiate', authorize(ROLES.OWNER), ah(async (req, res) => {
  const { business_id, method } = req.body;
  const amount = Math.round(Number(req.body.amount));
  const allowed = ['MTN_MOMO_RWA', 'card', ...(env.lmbtech.airtelEnabled ? ['AIRTEL_MONEY_RWA'] : [])];
  if (!allowed.includes(method)) throw new HttpError(400, 'Choose MTN Mobile Money, Airtel Money or Card');

  const m = new Date().getMonth() + 1;
  if (env.contributionWindowEnforced && (m < 1 || m > 5))
    throw new HttpError(400, 'PSF contributions are paid between January and May');

  const b = await one('SELECT * FROM businesses WHERE id = ? AND owner_id = ?', [business_id, req.user.id]);
  if (!b) throw new HttpError(404, 'Business not found');
  if (b.status !== 'approved') throw new HttpError(400, 'Your business must be approved before paying contributions');

  const year = new Date().getFullYear();
  const lvl = await one('SELECT amount FROM contribution_levels WHERE level = ?', [b.level]);
  await query('INSERT IGNORE INTO contributions (business_id, year, level, amount_due) VALUES (?,?,?,?)', [b.id, year, b.level, lvl.amount]);
  const c = await one('SELECT * FROM contributions WHERE business_id = ? AND year = ?', [b.id, year]);

  // Pending payments count against the balance so users cannot overpay by double-clicking
  const pend = await one("SELECT COALESCE(SUM(amount),0) s FROM payments WHERE contribution_id = ? AND status = 'pending' AND created_at > DATE_SUB(NOW(), INTERVAL 30 MINUTE)", [c.id]);
  const remaining = c.amount_due - c.amount_paid - Number(pend.s);
  if (remaining <= 0) throw new HttpError(400, c.amount_paid >= c.amount_due ? 'This year\'s contribution is already fully paid' : 'You have a payment in progress. Please wait for it to complete.');
  if (!(amount >= env.minPaymentAmount)) throw new HttpError(400, `Minimum payment is ${env.minPaymentAmount} RWF`);
  if (amount > remaining) throw new HttpError(400, `Amount exceeds remaining balance (${remaining.toLocaleString()} RWF)`);

  let phone = null;
  if (method !== 'card') {
    phone = normalizePhone(req.body.phone || req.user.phone);
    if (!phone) throw new HttpError(400, 'Enter a valid mobile money number (e.g. 0788123456)');
    // Rwanda prefixes: MTN 078/079, Airtel 072/073
    if (method === 'MTN_MOMO_RWA' && !/^\+2507[89]/.test(phone)) throw new HttpError(400, 'This is not an MTN number (078 / 079)');
    if (method === 'AIRTEL_MONEY_RWA' && !/^\+2507[23]/.test(phone)) throw new HttpError(400, 'This is not an Airtel number (072 / 073)');
  }

  const ref = paymentReference();
  const r = await query(
    'INSERT INTO payments (reference_id, contribution_id, business_id, user_id, amount, method, payer_phone) VALUES (?,?,?,?,?,?,?)',
    [ref, c.id, b.id, req.user.id, amount, method, phone]);
  await query("INSERT INTO payment_status_logs (payment_id, new_status, source, actor_id) VALUES (?, 'pending', 'initiate', ?)", [r.insertId, req.user.id]);
  await audit(req, 'payment.initiate', 'payment', r.insertId, { ref, amount, method });

  let gw;
  try {
    gw = await lmbtech.collect({
      email: req.user.email || b.email, name: req.user.full_name, method, amount, phone,
      servicePaid: `PSF contribution ${year} - ${b.name}`.slice(0, 100), referenceId: ref,
      callbackUrl: `${env.publicApiUrl}/api/payments/callback`,
      cardRedirectUrl: `${env.publicApiUrl}/api/payments/card-return?reference_id=${ref}`,
    });
  } catch (e) {
    await markPaymentFailed(r.insertId, { source: 'initiate', payload: { error: e.message } });
    throw new HttpError(502, 'Payment provider is not reachable. Please try again shortly.');
  }
  await query('UPDATE payments SET provider_payload = ?, redirect_url = ? WHERE id = ?',
    [JSON.stringify(gw), gw?.data?.redirect_url || null, r.insertId]);

  const st = lmbtech.normalizeStatus(gw.status);
  if (st === 'failed' || gw.httpStatus >= 400) {
    await markPaymentFailed(r.insertId, { source: 'initiate', payload: gw });
    throw new HttpError(400, gw.message || 'Payment could not be started');
  }
  // Even if LMBTech says "success" on initiation we still verify via status check
  if (st === 'success') await syncWithGateway({ id: r.insertId, reference_id: ref, amount, status: 'pending' }, 'status_check');

  res.status(201).json({
    reference_id: ref, status: 'pending', redirect_url: gw?.data?.redirect_url || null,
    message: method === 'card' ? 'Continue to the secure card page' : 'Approve the payment on your phone by entering your Mobile Money PIN',
  });
}));

// Payment detail + live status (polled by frontend)
router.get('/:ref', ah(async (req, res) => {
  let p = await one(`SELECT p.*, b.name business_name, b.district_id, c.year, c.amount_due, c.amount_paid, c.status contribution_status
    FROM payments p JOIN businesses b ON b.id=p.business_id JOIN contributions c ON c.id=p.contribution_id WHERE p.reference_id = ?`, [req.params.ref]);
  if (!p) throw new HttpError(404, 'Payment not found');
  const staff = [...LEADERS, ROLES.ADMIN].includes(req.user.role) || (req.user.role === ROLES.DISTRICT && req.user.district_id === p.district_id);
  if (p.user_id !== req.user.id && !staff) throw new HttpError(404, 'Payment not found');

  // If still pending after ~20s, ask the gateway (covers missed callbacks)
  if (p.status === 'pending' && req.query.sync !== '0' && Date.now() - new Date(p.created_at.replace(' ', 'T') + '+02:00').getTime() > 20000) {
    try { await syncWithGateway(p, 'status_check'); } catch (e) { console.warn('[sync]', e.message); }
    p = await one(`SELECT p.*, b.name business_name, c.year, c.amount_due, c.amount_paid, c.status contribution_status
      FROM payments p JOIN businesses b ON b.id=p.business_id JOIN contributions c ON c.id=p.contribution_id WHERE p.id = ?`, [p.id]);
  }
  const logs = staff ? await query('SELECT * FROM payment_status_logs WHERE payment_id = ? ORDER BY id', [p.id]) : [];
  delete p.provider_payload;
  res.json({ ...p, logs });
}));

// Receipt PDF — only after verified confirmation
router.get('/:ref/receipt', ah(async (req, res) => {
  const p = await one(`SELECT p.*, b.name business_name, b.district_id, c.year, c.level, c.amount_due, c.amount_paid
    FROM payments p JOIN businesses b ON b.id=p.business_id JOIN contributions c ON c.id=p.contribution_id WHERE p.reference_id = ?`, [req.params.ref]);
  if (!p) throw new HttpError(404, 'Payment not found');
  const staff = STAFF.includes(req.user.role);
  if (p.user_id !== req.user.id && !staff) throw new HttpError(404, 'Payment not found');
  if (p.status !== 'success') throw new HttpError(400, 'A receipt is only available after the payment is confirmed');
  const pdf = await generateReceipt(p);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${p.receipt_number}.pdf"`);
  res.send(pdf);
}));

// List payments (owner: own; staff: all/district)
router.get('/', ah(async (req, res) => {
  const { page, limit, offset } = paginate(req.query);
  const where = []; const params = [];
  if (req.user.role === ROLES.OWNER) { where.push('p.user_id = ?'); params.push(req.user.id); }
  else if (req.user.role === ROLES.DISTRICT) { where.push('b.district_id = ?'); params.push(req.user.district_id); }
  if (req.query.status) { where.push('p.status = ?'); params.push(req.query.status); }
  if (req.query.business_id) { where.push('p.business_id = ?'); params.push(req.query.business_id); }
  if (req.query.q) { where.push('(p.reference_id LIKE ? OR b.name LIKE ? OR p.provider_txn_id LIKE ?)'); params.push(`%${req.query.q}%`, `%${req.query.q}%`, `%${req.query.q}%`); }
  const w = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const rows = await query(`SELECT p.id, p.reference_id, p.amount, p.method, p.status, p.receipt_number, p.provider_txn_id, p.confirmation_source,
      p.created_at, p.confirmed_at, b.name business_name, c.year FROM payments p JOIN businesses b ON b.id=p.business_id
      JOIN contributions c ON c.id=p.contribution_id ${w} ORDER BY p.id DESC LIMIT ? OFFSET ?`, [...params, limit, offset]);
  const [{ total }] = await query(`SELECT COUNT(*) total FROM payments p JOIN businesses b ON b.id=p.business_id ${w}`, params);
  res.json({ data: rows, total, page, limit });
}));

// Staff: force a status re-check with LMBTech
router.post('/:ref/check', authorize(LEADERS, ROLES.ADMIN), ah(async (req, res) => {
  const p = await one('SELECT * FROM payments WHERE reference_id = ?', [req.params.ref]);
  if (!p) throw new HttpError(404, 'Payment not found');
  const r = await syncWithGateway(p, 'status_check');
  await audit(req, 'payment.status_check', 'payment', p.id, { result: r.status });
  res.json(r);
}));

// Staff: manual reconciliation (system admin excluded — separation of duties)
// Staff: manual reconciliation (needs provider transaction reference + note)
router.post('/:ref/reconcile', authorize(ROLES.COORDINATOR, ROLES.PRESIDENT), ah(async (req, res) => {
  const { decision, transaction_id, note } = req.body;
  if (!note) throw new HttpError(400, 'A reconciliation note is required');
  const p = await one('SELECT * FROM payments WHERE reference_id = ?', [req.params.ref]);
  if (!p) throw new HttpError(404, 'Payment not found');
  if (p.status !== 'pending') throw new HttpError(400, 'Only pending payments can be reconciled');
  if (decision === 'confirm') {
    if (!transaction_id) throw new HttpError(400, 'Provider transaction reference is required to confirm');
    await finalizeSuccessfulPayment(p.id, { txnId: transaction_id, source: 'manual', actorId: req.user.id, note, payload: { manual: true, note } });
  } else if (decision === 'fail') {
    await markPaymentFailed(p.id, { source: 'manual', actorId: req.user.id, payload: { note } });
    await query('UPDATE payments SET reconciliation_note = ? WHERE id = ?', [note, p.id]);
  } else throw new HttpError(400, 'decision must be confirm or fail');
  await audit(req, `payment.reconcile_${decision}`, 'payment', p.id, { transaction_id, note });
  res.json({ message: 'Payment reconciled' });
}));

module.exports = router;
