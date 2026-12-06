/**
 * Email via Resend REST API — POST https://api.resend.com/emails (supports PDF attachments).
 */
const env = require('../config/env');
const { query } = require('../config/db');

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Branded responsive email layout. `rows` renders an optional key/value table. */
function layout({ title, intro, rows = [], cta, footer }) {
  const table = rows.length
    ? `<table width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0;border:1px solid #e4eaf3;border-radius:12px;border-collapse:separate;overflow:hidden">
        ${rows.map(([k, v], i) => `<tr style="background:${i % 2 ? '#f8fafc' : '#fff'}"><td style="padding:10px 14px;font-size:13px;color:#64748b">${esc(k)}</td><td style="padding:10px 14px;font-size:14px;font-weight:600;color:#0b1f3a;text-align:right">${esc(v)}</td></tr>`).join('')}
      </table>` : '';
  const button = cta ? `<a href="${cta.url}" style="display:inline-block;margin-top:8px;background:#0e7c66;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:600;font-size:14px">${esc(cta.label)}</a>` : '';
  return `<!doctype html><html><body style="margin:0;background:#f3f6fb;font-family:'Segoe UI',Arial,sans-serif;color:#0b1f3a">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:28px 12px"><tr><td align="center">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;background:#fff;border-radius:18px;overflow:hidden;box-shadow:0 6px 30px rgba(11,31,58,.08)">
   <tr><td style="background:#0b1f3a;background-image:linear-gradient(135deg,#0b1f3a,#0e7c66);padding:24px 30px;color:#fff">
     <div style="font-size:21px;font-weight:800;letter-spacing:.2px">PSF <span style="color:#f5c542">Ngoma</span></div>
     <div style="font-size:12px;opacity:.8;margin-top:2px">Private Sector Digital Platform · Rwanda</div></td></tr>
   <tr><td style="padding:30px">
     <h2 style="margin:0 0 10px;font-size:20px;color:#0b1f3a">${esc(title)}</h2>
     <div style="font-size:15px;line-height:1.65;color:#334155">${intro}</div>
     ${table}${button}
   </td></tr>
   <tr><td style="padding:16px 30px;background:#f8fafc;font-size:12px;color:#64748b;line-height:1.5">
     ${footer || 'PSF contributions are membership contributions and do not replace government taxes.'}<br/>This is an automated message from PSF Ngoma.</td></tr>
  </table></td></tr></table></body></html>`;
}

/**
 * Send an email. Never throws — returns true/false.
 * @param {string} to
 * @param {string} subject
 * @param {string} html  full HTML (use layout())
 * @param {{filename:string, content:Buffer}[]} attachments
 */
async function sendEmail(to, subject, html, attachments = []) {
  if (!to) return false;
  const attName = attachments.map((a) => a.filename).join(', ') || null;
  if (env.mail.driver !== 'resend' || !env.mail.resendKey) {
    console.log(`[email:disabled] to=${to} subject=${subject}`);
    return false;
  }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.mail.resendKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: `${env.mail.fromName} <${env.mail.fromAddress}>`,
        to: [to],
        subject,
        html: html.startsWith('<!doctype') ? html : layout({ title: subject, intro: html }),
        attachments: attachments.map((a) => ({ filename: a.filename, content: Buffer.from(a.content).toString('base64') })),
      }),
      signal: AbortSignal.timeout(25000),
    });
    const text = await res.text();
    await query('INSERT INTO email_logs (recipient, subject, attachment, success, response) VALUES (?,?,?,?,?)',
      [to, subject, attName, res.ok ? 1 : 0, text.slice(0, 2000)]).catch(() => {});
    if (!res.ok) console.warn('[email] Resend error', res.status, text.slice(0, 200));
    return res.ok;
  } catch (e) {
    await query('INSERT INTO email_logs (recipient, subject, attachment, success, response) VALUES (?,?,?,?,?)',
      [to, subject, attName, 0, e.message]).catch(() => {});
    return false;
  }
}

module.exports = { sendEmail, layout, esc };
