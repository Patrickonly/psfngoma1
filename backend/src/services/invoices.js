/**
 * Contribution invoices — PDF + email (Resend attachment) + SMS + in-app.
 */
const { query, one } = require('../config/db');
const { generateInvoice } = require('./pdf');
const { notifyUser } = require('./notify');
const { formatRwf } = require('../utils/helpers');

const invoiceNumber = (id, year) => `INV-${year}-${String(id).padStart(6, '0')}`;

async function loadInvoice(contributionId) {
  const c = await one(`SELECT c.*, b.name business_name, b.representative_name, b.phone, b.email, b.sector, b.cell, b.village,
      b.owner_id, d.name district_name FROM contributions c JOIN businesses b ON b.id=c.business_id
      JOIN districts d ON d.id=b.district_id WHERE c.id = ?`, [contributionId]);
  if (!c) return null;
  if (!c.invoice_number) {
    c.invoice_number = invoiceNumber(c.id, c.year);
    await query('UPDATE contributions SET invoice_number = ? WHERE id = ?', [c.invoice_number, c.id]);
  }
  return c;
}

async function invoicePdf(contributionId) {
  const c = await loadInvoice(contributionId);
  if (!c) return null;
  return { c, pdf: await generateInvoice({ ...c, issued: c.created_at?.replace(' ', 'T') }) };
}

/** Email the invoice PDF + SMS summary to the business owner. */
async function sendInvoice(contributionId) {
  const r = await invoicePdf(contributionId);
  if (!r) return false;
  const { c, pdf } = r;
  const owner = await one('SELECT id, full_name, phone, email, language FROM users WHERE id = ?', [c.owner_id]);
  await notifyUser(owner, 'invoice', { year: c.year, invoice: c.invoice_number, business: c.business_name, amount: formatRwf(c.amount_due) }, {
    link: '/app/contributions',
    attachments: [{ filename: `${c.invoice_number}.pdf`, content: pdf }],
    rows: [['Invoice', c.invoice_number], ['Business', c.business_name], ['Year', c.year], ['Level', `Level ${c.level}`],
      ['Amount due', formatRwf(c.amount_due)], ['Payment window', `1 January – 31 May ${c.year}`]],
  });
  await query('UPDATE contributions SET invoice_sent_at = NOW() WHERE id = ?', [c.id]);
  return true;
}

module.exports = { loadInvoice, invoicePdf, sendInvoice, invoiceNumber };
