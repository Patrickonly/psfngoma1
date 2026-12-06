/**
 * LMBTech Payment Gateway client
 * Docs: Base URL https://pay.lmbtech.rw/pay/config/api.php
 * Auth: Authorization: Basic base64(app_key:secret_key)
 */
const env = require('../config/env');

const authHeader = () =>
  'Basic ' + Buffer.from(`${env.lmbtech.appKey}:${env.lmbtech.secretKey}`).toString('base64');

async function call(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: { Authorization: authHeader(), 'Content-Type': 'application/json', Accept: 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(30000),
  });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = { status: 'fail', message: text.slice(0, 300) || `HTTP ${res.status}` }; }
  data.httpStatus = res.status;
  return data;
}

/** Map our internal method to the LMBTech payment_method code (configurable in .env). */
function gatewayMethod(m) {
  if (m === 'MTN_MOMO_RWA') return env.lmbtech.mtnMethod;
  if (m === 'AIRTEL_MONEY_RWA') return env.lmbtech.airtelMethod;
  return 'card';
}

/**
 * Collect money (MTN MoMo or card).
 * @returns {Promise<{status:string,data?:object,message?:string}>}
 */
function collect({ email, name, method, amount, phone, servicePaid, referenceId, callbackUrl, cardRedirectUrl }) {
  const body = {
    email: email || 'no-email@psf.rw',
    name,
    payment_method: gatewayMethod(method), // MTN_MOMO_RWA | AIRTEL code | card
    amount: Number(amount),
    service_paid: servicePaid,
    reference_id: referenceId,
    callback_url: callbackUrl,
    action: 'pay',
  };
  if (method !== 'card') body.payer_phone = phone;
  if (method === 'card') body.card_redirect_url = cardRedirectUrl;
  return call('POST', env.lmbtech.baseUrl, body);
}

/** Check a payment status by reference id. */
function checkStatus(referenceId) {
  const url = `${env.lmbtech.baseUrl}?reference_id=${encodeURIComponent(referenceId)}`;
  return call('GET', url);
}

/** SMS through LMBTech (used as fallback when the primary SMS provider fails). */
function sendSms({ name, tel, message }) {
  return call('POST', env.lmbtech.baseUrl, { name, tel, message, action: 'sms' });
}

/** Map LMBTech statuses to ours. */
function normalizeStatus(s) {
  const v = String(s || '').toLowerCase();
  if (['success', 'successful', 'completed', 'paid'].includes(v)) return 'success';
  if (['fail', 'failed', 'error', 'rejected'].includes(v)) return 'failed';
  if (['cancelled', 'canceled'].includes(v)) return 'cancelled';
  return 'pending';
}

module.exports = { collect, checkStatus, sendSms, normalizeStatus };
