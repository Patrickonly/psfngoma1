/**
 * Automatic reminders + invoices + blockchain retries.
 *  - Invoices for new contribution rows (email with PDF + SMS)
 *  - Contribution reminders every REMINDER_INTERVAL_DAYS for unpaid/partial businesses (January–May)
 *  - Training and meeting/exhibition reminders ~24h before they start
 *  - Re-anchors certificates that could not reach the blockchain
 */
const env = require('../config/env');
const { query, one } = require('../config/db');
const { notifyUser } = require('./notify');
const { sendInvoice } = require('./invoices');
const { anchorPending } = require('./certificates');
const { formatRwf } = require('../utils/helpers');

const inWindow = () => { const m = new Date().getMonth() + 1; return m >= 1 && m <= 5; };

async function issuePendingInvoices(limit = 50) {
  const year = new Date().getFullYear();
  const rows = await query(`SELECT c.id FROM contributions c JOIN businesses b ON b.id=c.business_id
    WHERE c.year = ? AND c.invoice_sent_at IS NULL AND b.status='approved' ORDER BY c.id LIMIT ?`, [year, limit]);
  for (const r of rows) await sendInvoice(r.id);
  return rows.length;
}

/**
 * @param {{force?:boolean, districtId?:number}} opts  force = staff pressed "Send reminders now" (ignores interval)
 */
async function sendContributionReminders({ force = false, districtId = null } = {}) {
  if (!force && env.contributionWindowEnforced && !inWindow()) return 0;
  const year = new Date().getFullYear();
  const params = [year];
  let where = "c.year = ? AND c.status <> 'paid' AND b.status = 'approved'";
  if (!force) { where += ' AND (c.last_reminder_at IS NULL OR c.last_reminder_at < DATE_SUB(NOW(), INTERVAL ? DAY))'; params.push(env.reminders.intervalDays); }
  if (districtId) { where += ' AND b.district_id = ?'; params.push(districtId); }
  const rows = await query(`SELECT c.*, b.name business, u.id uid, u.full_name, u.phone, u.email, u.language
    FROM contributions c JOIN businesses b ON b.id=c.business_id JOIN users u ON u.id=b.owner_id WHERE ${where} LIMIT 500`, params);
  for (const r of rows) {
    await notifyUser({ id: r.uid, full_name: r.full_name, phone: r.phone, email: r.email, language: r.language }, 'contribution_reminder', {
      business: r.business, year: r.year, balance: formatRwf(r.amount_due - r.amount_paid), paid: formatRwf(r.amount_paid),
    }, { link: '/app/contributions', rows: [['Business', r.business], ['Year', r.year], ['Paid', formatRwf(r.amount_paid)], ['Balance', formatRwf(r.amount_due - r.amount_paid)], ['Deadline', `31 May ${r.year}`]] });
    await query('UPDATE contributions SET last_reminder_at = NOW(), reminder_count = reminder_count + 1 WHERE id = ?', [r.id]);
  }
  return rows.length;
}

const when = (d) => new Date(String(d).replace(' ', 'T')).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

async function sendTrainingReminders() {
  const rows = await query(`SELECT r.id rid, t.title, t.starts_at, t.venue, u.id, u.full_name, u.phone, u.email, u.language
    FROM training_registrations r JOIN trainings t ON t.id=r.training_id JOIN users u ON u.id=r.user_id
    WHERE r.reminder_sent_at IS NULL AND r.status='registered' AND t.status IN ('open','closed')
      AND t.starts_at BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL 26 HOUR)`);
  for (const r of rows) {
    await notifyUser(r, 'training_reminder', { title: r.title, when: when(r.starts_at), venue: r.venue }, { link: '/app/trainings' });
    await query('UPDATE training_registrations SET reminder_sent_at = NOW() WHERE id = ?', [r.rid]);
  }
  return rows.length;
}

async function sendEventReminders() {
  const rows = await query(`SELECT a.id aid, e.title, e.starts_at, e.venue, u.id, u.full_name, u.phone, u.email, u.language
    FROM event_attendance a JOIN events e ON e.id=a.event_id JOIN users u ON u.id=a.user_id
    WHERE a.reminder_sent_at IS NULL AND a.status='registered' AND e.starts_at BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL 26 HOUR)`);
  for (const r of rows) {
    await notifyUser(r, 'event_reminder', { title: r.title, when: when(r.starts_at), venue: r.venue }, { link: '/app/events' });
    await query('UPDATE event_attendance SET reminder_sent_at = NOW() WHERE id = ?', [r.aid]);
  }
  return rows.length;
}

let running = false;
async function runAll() {
  if (running) return;
  running = true;
  const out = {};
  try {
    out.anchored = await anchorPending();
    if (env.reminders.enabled && new Date().getHours() >= env.reminders.hour) {
      out.invoices = await issuePendingInvoices();
      out.contribution = await sendContributionReminders();
      out.training = await sendTrainingReminders();
      out.events = await sendEventReminders();
    }
    if (Object.values(out).some(Boolean)) console.log('[scheduler]', JSON.stringify(out));
  } catch (e) {
    console.error('[scheduler]', e.message);
  } finally { running = false; }
  return out;
}

/** Start the background scheduler (every 30 minutes, first run 15s after boot). */
function startScheduler() {
  setTimeout(runAll, 15000);
  setInterval(runAll, 30 * 60 * 1000);
}

module.exports = { startScheduler, runAll, sendContributionReminders, sendTrainingReminders, sendEventReminders, issuePendingInvoices };
