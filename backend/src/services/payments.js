/**
 * Payment finalisation — the ONE place that credits a contribution.
 * Used by: gateway callback, status polling, and staff manual reconciliation,
 * so these paths can never drift apart (same idea as finalizeSuccessfulPayment in the PHP app).
 */
const { tx, one, query } = require('../config/db');
const { receiptNumber, formatRwf } = require('../utils/helpers');
const { notifyUser } = require('./notify');
const lmbtech = require('./lmbtech');
const { generateReceipt, channelName } = require('./pdf');

function contributionStatus(paid, due) {
  if (paid <= 0) return 'unpaid';
  if (paid >= due) return 'paid';
  return 'partial';
}

/**
 * Mark a payment successful and credit the contribution. Idempotent.
 * @returns {{payment:object, alreadyFinal:boolean}}
 */
async function finalizeSuccessfulPayment(paymentId, { txnId, source, actorId = null, payload = null, note = null }) {
  const result = await tx(async (conn) => {
    const [[p]] = await conn.query('SELECT * FROM payments WHERE id = ? FOR UPDATE', [paymentId]);
    if (!p) throw new Error('Payment not found');
    if (p.status === 'success') return { payment: p, alreadyFinal: true };

    // Prevent the same provider transaction crediting two payments
    if (txnId) {
      const [[dup]] = await conn.query('SELECT id FROM payments WHERE provider_txn_id = ? AND id <> ?', [txnId, p.id]);
      if (dup) throw new Error(`Duplicate transaction id ${txnId}`);
    }

    const [[c]] = await conn.query('SELECT * FROM contributions WHERE id = ? FOR UPDATE', [p.contribution_id]);
    const newPaid = c.amount_paid + p.amount;
    await conn.query('UPDATE contributions SET amount_paid = ?, status = ? WHERE id = ?',
      [newPaid, contributionStatus(newPaid, c.amount_due), c.id]);

    await conn.query(
      `UPDATE payments SET status='success', provider_txn_id = COALESCE(?, provider_txn_id),
         receipt_number = ?, confirmation_source = ?, confirmed_by = ?, confirmed_at = NOW(),
         reconciliation_note = COALESCE(?, reconciliation_note),
         provider_payload = COALESCE(?, provider_payload) WHERE id = ?`,
      [txnId || null, receiptNumber(p.id), source, actorId, note, payload ? JSON.stringify(payload) : null, p.id]);

    await conn.query(
      'INSERT INTO payment_status_logs (payment_id, old_status, new_status, source, actor_id, payload) VALUES (?,?,?,?,?,?)',
      [p.id, p.status, 'success', source, actorId, payload ? JSON.stringify(payload) : null]);
    await conn.query(
      'INSERT INTO audit_logs (user_id, action, entity, entity_id, details) VALUES (?,?,?,?,?)',
      [actorId, 'payment.confirmed', 'payment', p.id, JSON.stringify({ source, txnId, amount: p.amount })]);

    return { payment: { ...p, status: 'success' }, alreadyFinal: false, newPaid, due: c.amount_due, year: c.year };
  });

  if (!result.alreadyFinal) {
    const info = await one(
      `SELECT u.id, u.full_name, u.phone, u.email, u.language, b.name AS business_name, p.*, c.year, c.level, c.amount_due, c.amount_paid
         FROM payments p JOIN users u ON u.id = p.user_id JOIN businesses b ON b.id = p.business_id
         JOIN contributions c ON c.id = p.contribution_id WHERE p.id = ?`, [paymentId]);
    if (info) {
      const user = { id: info.user_id, full_name: info.full_name, phone: info.phone, email: info.email, language: info.language };
      let attachments = [];
      try { attachments = [{ filename: `${info.receipt_number}.pdf`, content: await generateReceipt(info) }]; } catch (e) { console.error('[receipt]', e.message); }
      const balance = formatRwf(Math.max(0, info.amount_due - info.amount_paid));
      notifyUser(user, 'payment_confirmed', {
        amount: formatRwf(info.amount), business: info.business_name, year: info.year,
        receipt: info.receipt_number, balance, channel: channelName(info.method),
      }, {
        link: '/app/contributions', attachments,
        rows: [['Receipt', info.receipt_number], ['Business', info.business_name], ['Amount paid', formatRwf(info.amount)],
          ['Channel', channelName(info.method)], ['Transaction', info.provider_txn_id || info.reference_id],
          ['Total paid ' + info.year, formatRwf(info.amount_paid)], ['Balance', balance]],
      });
    }
  }
  return result;
}

/** Mark a payment failed/cancelled (only from pending). */
async function markPaymentFailed(paymentId, { status = 'failed', source, actorId = null, payload = null }) {
  const p = await one('SELECT * FROM payments WHERE id = ?', [paymentId]);
  if (!p || p.status !== 'pending') return p;
  await query('UPDATE payments SET status = ?, provider_payload = COALESCE(?, provider_payload) WHERE id = ?',
    [status, payload ? JSON.stringify(payload) : null, p.id]);
  await query('INSERT INTO payment_status_logs (payment_id, old_status, new_status, source, actor_id, payload) VALUES (?,?,?,?,?,?)',
    [p.id, p.status, status, source, actorId, payload ? JSON.stringify(payload) : null]);
  const u = await one('SELECT id, full_name, phone, email, language FROM users WHERE id = ?', [p.user_id]);
  if (u) notifyUser(u, 'payment_failed', { amount: formatRwf(p.amount), ref: p.reference_id }, { email: false, link: '/app/contributions' });
  return { ...p, status };
}

/**
 * Ask LMBTech for the authoritative status and apply it.
 * This is what makes a callback trustworthy: we never credit on the callback body alone.
 */
async function syncWithGateway(payment, source = 'status_check') {
  const r = await lmbtech.checkStatus(payment.reference_id);
  const d = r.data || {};
  const status = lmbtech.normalizeStatus(d.status || r.status);
  if (status === 'success') {
    // Safety: the amount confirmed by the gateway must cover the expected amount
    if (d.amount && Math.round(Number(d.amount)) < payment.amount) {
      await query('INSERT INTO payment_status_logs (payment_id, old_status, new_status, source, payload) VALUES (?,?,?,?,?)',
        [payment.id, payment.status, 'pending', 'amount_mismatch', JSON.stringify(r)]);
      return { status: 'pending', gateway: r, warning: 'Amount mismatch — needs manual reconciliation' };
    }
    await finalizeSuccessfulPayment(payment.id, { txnId: d.transaction_id || null, source, payload: r });
    return { status: 'success', gateway: r };
  }
  if (status === 'failed' || status === 'cancelled') {
    await markPaymentFailed(payment.id, { status, source, payload: r });
    return { status, gateway: r };
  }
  return { status: 'pending', gateway: r };
}

module.exports = { finalizeSuccessfulPayment, markPaymentFailed, syncWithGateway, contributionStatus };
