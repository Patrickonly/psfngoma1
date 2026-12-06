/**
 * SMS sending — HDEV primary, LMBTech fallback.
 * HDEV request: POST {HDEV_SMS_BASE_URL}/{API_ID}/{API_KEY}
 *   form fields: ref=sms, sender_id, tel, message
 * (Confirm the exact endpoint with HDEV; it is configurable in .env.)
 */
const env = require('../config/env');
const { query } = require('../config/db');
const lmbtech = require('./lmbtech');
const { normalizePhone } = require('../utils/helpers');

async function log(phone, message, provider, success, response, purpose = null) {
  try {
    await query('INSERT INTO sms_logs (phone, message, provider, purpose, success, response) VALUES (?,?,?,?,?,?)',
      [phone, message, provider, purpose, success ? 1 : 0, String(response).slice(0, 2000)]);
  } catch { /* ignore */ }
}

async function sendViaHdev(tel, message) {
  const url = `${env.sms.hdevBaseUrl}/${env.sms.hdevApiId}/${env.sms.hdevApiKey}`;
  const form = new URLSearchParams({ ref: 'sms', sender_id: env.sms.senderId, tel, message });
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form,
    signal: AbortSignal.timeout(20000),
  });
  const text = await res.text();
  let ok = res.ok;
  try {
    const j = JSON.parse(text);
    if (j.status !== undefined) ok = ok && ['success', 'ok', true, 200, '200'].includes(j.status);
  } catch { /* plain text */ }
  return { ok, text };
}

/**
 * Send an SMS. Never throws — returns true/false.
 */
async function sendSms(phone, message, name = 'PSF Member', purpose = null) {
  const tel = normalizePhone(phone);
  if (!tel) return false;
  const msg = String(message).slice(0, 459); // max 3 SMS segments

  if (env.sms.hdevApiId && env.sms.hdevApiKey) {
    try {
      const r = await sendViaHdev(tel, msg);
      await log(tel, msg, 'hdev', r.ok, r.text, purpose);
      if (r.ok) return true;
    } catch (e) {
      await log(tel, msg, 'hdev', false, e.message, purpose);
    }
  }
  // Fallback: LMBTech SMS (action=sms)
  try {
    const r = await lmbtech.sendSms({ name, tel, message: msg });
    const ok = r.status === 'success' || r.status === true;
    await log(tel, msg, 'lmbtech', ok, JSON.stringify(r), purpose);
    return ok;
  } catch (e) {
    await log(tel, msg, 'lmbtech', false, e.message, purpose);
    return false;
  }
}

module.exports = { sendSms };
