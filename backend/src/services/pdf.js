/**
 * PDF generation (PDFKit): training certificates and payment receipts.
 * Certificates carry NO QR code (per proposal) — integrity is by file hash on Polygon.
 */
const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');
const env = require('../config/env');

const NAVY = '#0b1f3a';
const EMERALD = '#0e7c66';
const GOLD = '#c99a1e';

function toBuffer(doc) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.end();
  });
}

function drawEmblem(doc, x, y, s = 1) {
  doc.save();
  doc.translate(x, y).scale(s);
  doc.roundedRect(0, 0, 44, 44, 12).fill(NAVY);
  doc.polygon([22, 8], [34, 15], [34, 29], [22, 36], [10, 29], [10, 15]).lineWidth(2.5).stroke('#f5c542');
  doc.circle(22, 22, 5).fill(EMERALD);
  doc.restore();
}

/**
 * Create the certificate PDF, write it to disk and return {buffer, filePath}.
 * Metadata dates are fixed to the issue date so the stored file is the canonical version.
 */
async function generateCertificate(cert) {
  const issued = new Date(cert.issued_at || Date.now());
  const doc = new PDFDocument({
    size: 'A4', layout: 'landscape', margin: 0,
    info: { Title: `PSF Certificate ${cert.certificate_number}`, Author: cert.issuer_name, CreationDate: issued, ModDate: issued },
  });
  const W = doc.page.width, H = doc.page.height;

  // Background & borders
  doc.rect(0, 0, W, H).fill('#fbfaf6');
  doc.rect(18, 18, W - 36, H - 36).lineWidth(3).stroke(NAVY);
  doc.rect(28, 28, W - 56, H - 56).lineWidth(1).stroke(GOLD);
  doc.save().rect(0, 0, W, 10).fill(EMERALD).restore();
  doc.save().rect(0, H - 10, W, 10).fill(EMERALD).restore();

  drawEmblem(doc, W / 2 - 33, 52, 1.5);
  doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(14).text('PRIVATE SECTOR FEDERATION · NGOMA DISTRICT', 0, 128, { align: 'center', characterSpacing: 2.5 });
  doc.fillColor('#64748b').font('Helvetica').fontSize(10).text('Eastern Province · Rwanda · PSF Ngoma Digital Platform', { align: 'center' });

  doc.fillColor(GOLD).font('Times-BoldItalic').fontSize(40).text('Certificate of Completion', 0, 180, { align: 'center' });
  doc.fillColor('#475569').font('Helvetica').fontSize(13).text('This is to certify that', 0, 238, { align: 'center' });
  doc.fillColor(NAVY).font('Times-Bold').fontSize(34).text(cert.recipient_name, 0, 262, { align: 'center' });
  doc.moveTo(W / 2 - 180, 306).lineTo(W / 2 + 180, 306).lineWidth(1).stroke(GOLD);
  doc.fillColor('#475569').font('Helvetica').fontSize(13)
    .text('has successfully completed the training programme', 0, 322, { align: 'center' });
  doc.fillColor(EMERALD).font('Helvetica-Bold').fontSize(20).text(cert.training_title, 80, 346, { align: 'center', width: W - 160 });

  const dateStr = new Date(cert.completion_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const y = H - 150;
  doc.font('Helvetica').fontSize(10).fillColor('#64748b');
  doc.text('Completion date', 90, y).font('Helvetica-Bold').fillColor(NAVY).fontSize(12).text(dateStr, 90, y + 14);
  doc.font('Helvetica').fontSize(10).fillColor('#64748b').text('Certificate No.', W / 2 - 90, y, { width: 180, align: 'center' })
    .font('Helvetica-Bold').fillColor(NAVY).fontSize(12).text(cert.certificate_number, W / 2 - 90, y + 14, { width: 180, align: 'center' });
  doc.moveTo(W - 290, y + 8).lineTo(W - 90, y + 8).lineWidth(0.8).stroke(NAVY);
  doc.font('Helvetica-Bold').fontSize(12).fillColor(NAVY).text(cert.authorized_by, W - 290, y + 14, { width: 200, align: 'center' });
  doc.font('Helvetica').fontSize(10).fillColor('#64748b').text(cert.issuer_name, W - 290, y + 30, { width: 200, align: 'center' });

  doc.font('Helvetica').fontSize(8).fillColor('#94a3b8').text(
    'Authenticity: verify this file or its certificate number on PSF Ngoma > Verify Certificate. ' +
    'The digital fingerprint of this document is recorded on the Polygon blockchain.',
    80, H - 62, { width: W - 160, align: 'center' });

  const buffer = await toBuffer(doc);
  const dir = path.join(env.uploadDir, 'certificates');
  fs.mkdirSync(dir, { recursive: true });
  const filePath = path.join('certificates', `${cert.certificate_number}.pdf`);
  fs.writeFileSync(path.join(env.uploadDir, filePath), buffer);
  return { buffer, filePath };
}

/** Payment receipt PDF (generated on demand, only for confirmed payments). */
async function generateReceipt(p) {
  const doc = new PDFDocument({ size: 'A5', margin: 36, info: { Title: `Receipt ${p.receipt_number}` } });
  const W = doc.page.width;
  doc.rect(0, 0, W, 86).fill(NAVY);
  drawEmblem(doc, 36, 21, 1);
  doc.fillColor('#fff').font('Helvetica-Bold').fontSize(16).text('PSF Ngoma', 90, 26);
  doc.font('Helvetica').fontSize(9).fillColor('#cbd5e1').text('Official PSF Ngoma Contribution Receipt', 90, 46);
  doc.fillColor('#f5c542').font('Helvetica-Bold').fontSize(10).text('PAID', W - 80, 34, { width: 44, align: 'right' });

  let y = 110;
  const row = (k, v) => {
    doc.font('Helvetica').fontSize(9).fillColor('#64748b').text(k, 36, y);
    doc.font('Helvetica-Bold').fontSize(10).fillColor(NAVY).text(String(v ?? '—'), 170, y, { width: W - 206, align: 'right' });
    y += 22;
    doc.moveTo(36, y - 6).lineTo(W - 36, y - 6).lineWidth(0.3).stroke('#e2e8f0');
  };
  row('Receipt number', p.receipt_number);
  row('Business', p.business_name);
  row('Contribution year', p.year);
  row('Level', `Level ${p.level}`);
  row('Amount paid', `${Number(p.amount).toLocaleString('en-US')} RWF`);
  row('Payment channel', channelName(p.method));
  row('Transaction reference', p.provider_txn_id || p.reference_id);
  row('Confirmed at', p.confirmed_at);
  row('Total paid this year', `${Number(p.amount_paid).toLocaleString('en-US')} RWF`);
  row('Remaining balance', `${Math.max(0, p.amount_due - p.amount_paid).toLocaleString('en-US')} RWF`);

  doc.font('Helvetica').fontSize(8).fillColor('#94a3b8')
    .text('This receipt was generated after verified confirmation from the payment provider. PSF contributions are membership contributions and are not government taxes.',
      36, y + 14, { width: W - 72, align: 'center' });
  return toBuffer(doc);
}

const channelName = (m) =>
  ({ MTN_MOMO_RWA: 'MTN Mobile Money', AIRTEL_MONEY_RWA: 'Airtel Money', card: 'Visa / Mastercard', manual: 'Manual reconciliation' })[m] || m;

/** Annual contribution invoice (A4). */
async function generateInvoice(c) {
  const doc = new PDFDocument({ size: 'A4', margin: 50, info: { Title: `Invoice ${c.invoice_number}` } });
  const W = doc.page.width;
  doc.rect(0, 0, W, 120).fill(NAVY);
  doc.save().rect(0, 120, W, 4).fill(EMERALD).restore();
  drawEmblem(doc, 50, 38, 1.1);
  doc.fillColor('#fff').font('Helvetica-Bold').fontSize(20).text('PSF Ngoma', 112, 42);
  doc.font('Helvetica').fontSize(10).fillColor('#cbd5e1').text('Private Sector Federation · Ngoma District', 112, 66);
  doc.font('Helvetica-Bold').fontSize(24).fillColor('#f5c542').text('INVOICE', W - 250, 40, { width: 200, align: 'right' });
  doc.font('Helvetica').fontSize(10).fillColor('#cbd5e1').text(c.invoice_number, W - 250, 72, { width: 200, align: 'right' });

  let y = 150;
  doc.fillColor('#64748b').fontSize(9).text('BILLED TO', 50, y).text('INVOICE DETAILS', W - 250, y, { width: 200, align: 'right' });
  y += 14;
  doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(13).text(c.business_name, 50, y, { width: 260 });
  doc.font('Helvetica').fontSize(10).fillColor('#334155')
    .text(`${c.representative_name}`, 50, y + 18).text(`${c.phone || ''}${c.email ? ' · ' + c.email : ''}`, 50, y + 32)
    .text(`${c.village}, ${c.cell}, ${c.sector}, ${c.district_name}`, 50, y + 46, { width: 260 });
  const right = (k, v, yy) => {
    doc.font('Helvetica').fontSize(10).fillColor('#64748b').text(k, W - 300, yy, { width: 130 });
    doc.font('Helvetica-Bold').fillColor(NAVY).text(v, W - 170, yy, { width: 120, align: 'right' });
  };
  right('Issue date', new Date(c.issued || Date.now()).toLocaleDateString('en-GB'), y);
  right('Contribution year', String(c.year), y + 16);
  right('Payment window', `1 Jan – 31 May ${c.year}`, y + 32);
  right('Status', { paid: 'PAID', partial: 'PARTIALLY PAID', unpaid: 'UNPAID' }[c.status], y + 48);

  y += 95;
  doc.roundedRect(50, y, W - 100, 30, 6).fill('#f1f5f9');
  doc.fillColor('#475569').font('Helvetica-Bold').fontSize(9)
    .text('DESCRIPTION', 64, y + 11).text('LEVEL', 330, y + 11).text('AMOUNT (RWF)', W - 200, y + 11, { width: 136, align: 'right' });
  y += 42;
  doc.fillColor(NAVY).font('Helvetica').fontSize(11)
    .text(`PSF annual membership contribution ${c.year}`, 64, y, { width: 250 })
    .text(`Level ${c.level}`, 330, y)
    .text(Number(c.amount_due).toLocaleString('en-US'), W - 200, y, { width: 136, align: 'right' });
  y += 30;
  doc.moveTo(50, y).lineTo(W - 50, y).lineWidth(0.5).stroke('#e2e8f0');
  y += 14;
  const tot = (k, v, bold, color) => {
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 13 : 11).fillColor('#475569').text(k, W - 330, y, { width: 150 });
    doc.fillColor(color || NAVY).text(v, W - 200, y, { width: 136, align: 'right' });
    y += bold ? 24 : 20;
  };
  tot('Total due', `${Number(c.amount_due).toLocaleString('en-US')} RWF`);
  tot('Paid (confirmed)', `${Number(c.amount_paid).toLocaleString('en-US')} RWF`, false, EMERALD);
  tot('Balance', `${Math.max(0, c.amount_due - c.amount_paid).toLocaleString('en-US')} RWF`, true, c.amount_due > c.amount_paid ? '#e11d48' : EMERALD);

  y += 20;
  doc.roundedRect(50, y, W - 100, 92, 10).lineWidth(1).stroke('#e2e8f0');
  doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(11).text('How to pay', 66, y + 14);
  doc.font('Helvetica').fontSize(10).fillColor('#334155')
    .text('Sign in to PSF Ngoma > Contributions > Make a payment. Choose MTN Mobile Money, Airtel Money or Visa/Mastercard.', 66, y + 32, { width: W - 132 })
    .text('You may pay in full or in parts between January and May. A receipt is issued automatically after the payment provider confirms.', 66, y + 58, { width: W - 132 });

  doc.font('Helvetica').fontSize(8).fillColor('#94a3b8')
    .text('PSF contributions are membership contributions. They do not replace or change government taxes. Generated by PSF Ngoma.', 50, doc.page.height - 70, { width: W - 100, align: 'center' });
  return toBuffer(doc);
}

module.exports = { generateCertificate, generateReceipt, generateInvoice, channelName };
