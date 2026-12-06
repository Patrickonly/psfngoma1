const router = require('express').Router();
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const rateLimit = require('express-rate-limit');
const { query, one } = require('../config/db');
const { sign, authenticate } = require('../middleware/auth');
const { ah, HttpError, requireFields, normalizePhone, assertStrongPassword } = require('../utils/helpers');
const audit = require('../utils/audit');
const { notifyUser } = require('../services/notify');
const { sendEmail, layout, esc } = require('../services/email');

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false });
const verifyLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10, standardHeaders: true, legacyHeaders: false });
const resendLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: 5, standardHeaders: true, legacyHeaders: false });
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL_CODE_ATTEMPTS = 5;

const publicUser = (u) => ({
  id: u.id, full_name: u.full_name, email: u.email, phone: u.phone, role: u.role,
  district_id: u.district_id, language: u.language, email_verified: Boolean(u.email_verified),
});

function verificationEmail(user, code) {
  const copy = {
    en: { subject: 'Confirm your PSF Ngoma email', greeting: 'Hello', instruction: 'Use this one-time code to confirm your email address:', expires: 'This code expires in 10 minutes.', footer: 'Never share this code. If you did not create this account, you can ignore this email.' },
    rw: { subject: 'Emeza imeyili yawe ya PSF Ngoma', greeting: 'Muraho', instruction: 'Koresha iyi kode y\'inshuro imwe wemeze imeyili yawe:', expires: 'Iyi kode irarangira mu minota 10.', footer: 'Ntugire uwo uha iyi kode. Niba utarafunguye iyi konti, wirengagize ubu butumwa.' },
    fr: { subject: 'Confirmez votre e-mail PSF Ngoma', greeting: 'Bonjour', instruction: 'Utilisez ce code à usage unique pour confirmer votre adresse e-mail :', expires: 'Ce code expire dans 10 minutes.', footer: 'Ne partagez jamais ce code. Si vous n’avez pas créé ce compte, ignorez cet e-mail.' },
  }[user.language] || { subject: 'Confirm your PSF Ngoma email', greeting: 'Hello', instruction: 'Use this one-time code to confirm your email address:', expires: 'This code expires in 10 minutes.', footer: 'Never share this code. If you did not create this account, you can ignore this email.' };
  const html = layout({
    title: copy.subject,
    intro: `<p>${copy.greeting} ${esc(user.full_name)},</p><p>${copy.instruction}</p><p style="margin:22px 0;padding:16px;text-align:center;border-radius:12px;background:#f1f5f9;font-size:30px;font-weight:800;letter-spacing:10px;color:#0b1f3a">${code}</p><p>${copy.expires}</p>`,
    footer: copy.footer,
  });
  return sendEmail(user.email, copy.subject, html);
}

async function issueEmailVerification(user) {
  const code = String(crypto.randomInt(100000, 1000000));
  const codeHash = await bcrypt.hash(code, 10);
  await query(
    `INSERT INTO email_verifications (user_id, code_hash, attempts, expires_at, last_sent_at)
     VALUES (?, ?, 0, DATE_ADD(NOW(), INTERVAL 10 MINUTE), NOW())
     ON DUPLICATE KEY UPDATE code_hash=VALUES(code_hash), attempts=0,
       expires_at=VALUES(expires_at), last_sent_at=NOW()`,
    [user.id, codeHash]);
  if (!(await verificationEmail(user, code))) {
    await query('DELETE FROM email_verifications WHERE user_id = ?', [user.id]);
    throw new HttpError(503, 'We could not send the verification email. Please try again later.');
  }
}

// Register (business owners self-register; staff accounts are created by admins)
router.post('/register', limiter, ah(async (req, res) => {
  requireFields(req.body, ['full_name', 'phone', 'password']);
  const { full_name, password, language = 'rw' } = req.body;
  const email = String(req.body.email || '').trim().toLowerCase();
  const phone = normalizePhone(req.body.phone);
  if (!phone) throw new HttpError(400, 'Enter a valid Rwandan phone number (e.g. 0788123456)');
  if (!EMAIL_PATTERN.test(email) || email.length > 160) throw new HttpError(400, 'Enter a valid email address');
  assertStrongPassword(password);
  if (await one('SELECT id FROM users WHERE phone = ? OR email = ?', [phone, email]))
    throw new HttpError(409, 'An account with this phone or email already exists');

  const hash = await bcrypt.hash(password, 12);
  const r = await query(
    'INSERT INTO users (full_name, email, phone, password_hash, role, language, email_verified) VALUES (?,?,?,?,?,?,0)',
    [String(full_name).trim(), email, phone, hash, 'business_owner',
      ['rw', 'en', 'fr'].includes(language) ? language : 'rw']);
  const user = await one('SELECT * FROM users WHERE id = ?', [r.insertId]);
  try {
    await issueEmailVerification(user);
  } catch (error) {
    await query('DELETE FROM users WHERE id = ? AND email_verified = 0', [user.id]);
    throw error;
  }
  req.user = user;
  await audit(req, 'user.register', 'user', user.id);
  res.status(201).json({ message: 'Verification code sent to your email.' });
}));

router.post('/verify-email', verifyLimiter, ah(async (req, res) => {
  requireFields(req.body, ['email', 'code']);
  const email = String(req.body.email).trim().toLowerCase();
  const code = String(req.body.code).trim();
  if (!EMAIL_PATTERN.test(email) || !/^\d{6}$/.test(code)) throw new HttpError(400, 'Enter a valid email and 6-digit code');
  const user = await one('SELECT * FROM users WHERE email = ?', [email]);
  if (!user || user.email_verified) throw new HttpError(400, 'Invalid or expired verification code');
  const verification = await one('SELECT * FROM email_verifications WHERE user_id = ? AND expires_at > NOW()', [user.id]);
  if (!verification) throw new HttpError(400, 'Invalid or expired verification code');
  if (verification.attempts >= MAX_EMAIL_CODE_ATTEMPTS) throw new HttpError(429, 'Too many incorrect codes. Request a new code.');
  if (!(await bcrypt.compare(code, verification.code_hash))) {
    await query('UPDATE email_verifications SET attempts = attempts + 1 WHERE user_id = ? AND attempts < ?',
      [user.id, MAX_EMAIL_CODE_ATTEMPTS]);
    throw new HttpError(400, 'Invalid or expired verification code');
  }
  await query('UPDATE users SET email_verified = 1 WHERE id = ?', [user.id]);
  await query('DELETE FROM email_verifications WHERE user_id = ?', [user.id]);
  user.email_verified = 1;
  req.user = user;
  await audit(req, 'user.email_verified', 'user', user.id);
  notifyUser(user, 'welcome', { name: user.full_name }, { link: '/app/business' });
  res.json({ token: sign(user), user: publicUser(user) });
}));

router.post('/resend-verification', resendLimiter, ah(async (req, res) => {
  requireFields(req.body, ['email']);
  const email = String(req.body.email).trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email) || email.length > 160) throw new HttpError(400, 'Enter a valid email address');
  const user = await one('SELECT * FROM users WHERE email = ?', [email]);
  if (user && !user.email_verified) {
    const recentlySent = await one(
      'SELECT user_id FROM email_verifications WHERE user_id = ? AND last_sent_at > DATE_SUB(NOW(), INTERVAL 60 SECOND)',
      [user.id]);
    if (recentlySent) throw new HttpError(429, 'Please wait before requesting another code.');
    await issueEmailVerification(user);
  }
  res.json({ message: 'If the account needs verification, a code has been sent.' });
}));

// Login with phone or email
router.post('/login', limiter, ah(async (req, res) => {
  requireFields(req.body, ['identifier', 'password']);
  const id = String(req.body.identifier).trim();
  const phone = normalizePhone(id);
  const user = await one('SELECT * FROM users WHERE email = ? OR phone = ?', [id.toLowerCase(), phone || id]);
  if (!user || !(await bcrypt.compare(req.body.password, user.password_hash)))
    throw new HttpError(401, 'Incorrect phone/email or password');
  if (!user.is_active) throw new HttpError(403, 'This account has been disabled');
  if (!user.email_verified) throw new HttpError(403, 'Please verify your email before signing in');
  await query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [user.id]);
  req.user = user;
  await audit(req, 'user.login', 'user', user.id);
  res.json({ token: sign(user), user: publicUser(user) });
}));

router.get('/me', authenticate, ah(async (req, res) => {
  const businesses = await query('SELECT id, name, status, level FROM businesses WHERE owner_id = ?', [req.user.id]);
  const unread = await one('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND is_read = 0', [req.user.id]);
  res.json({ user: publicUser(req.user), businesses, unreadNotifications: unread.n });
}));

router.patch('/me', authenticate, ah(async (req, res) => {
  const { full_name, email, language } = req.body;
  await query('UPDATE users SET full_name = COALESCE(?, full_name), email = COALESCE(?, email), language = COALESCE(?, language) WHERE id = ?',
    [full_name || null, email || null, ['rw', 'en', 'fr'].includes(language) ? language : null, req.user.id]);
  await audit(req, 'user.profile_update', 'user', req.user.id, { full_name, email, language });
  const u = await one('SELECT * FROM users WHERE id = ?', [req.user.id]);
  res.json({ user: publicUser(u) });
}));

router.post('/change-password', authenticate, ah(async (req, res) => {
  requireFields(req.body, ['current_password', 'new_password']);
  const u = await one('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
  if (!(await bcrypt.compare(req.body.current_password, u.password_hash))) throw new HttpError(400, 'Current password is incorrect');
  assertStrongPassword(req.body.new_password);
  await query('UPDATE users SET password_hash = ? WHERE id = ?', [await bcrypt.hash(req.body.new_password, 12), req.user.id]);
  await audit(req, 'user.password_change', 'user', req.user.id);
  res.json({ message: 'Password updated' });
}));

// Forgot password → 6-digit code by SMS + email
router.post('/forgot-password', limiter, ah(async (req, res) => {
  requireFields(req.body, ['identifier']);
  const id = String(req.body.identifier).trim();
  const user = await one('SELECT * FROM users WHERE email = ? OR phone = ?', [id.toLowerCase(), normalizePhone(id) || id]);
  if (user) {
    const code = String(crypto.randomInt(100000, 999999));
    await query('INSERT INTO password_resets (user_id, code_hash, expires_at) VALUES (?,?, DATE_ADD(NOW(), INTERVAL 15 MINUTE))',
      [user.id, await bcrypt.hash(code, 10)]);
    notifyUser(user, 'password_reset', { code });
  }
  res.json({ message: 'If the account exists, a reset code has been sent by SMS and email.' });
}));

router.post('/reset-password', limiter, ah(async (req, res) => {
  requireFields(req.body, ['identifier', 'code', 'new_password']);
  const id = String(req.body.identifier).trim();
  const user = await one('SELECT * FROM users WHERE email = ? OR phone = ?', [id.toLowerCase(), normalizePhone(id) || id]);
  if (!user) throw new HttpError(400, 'Invalid code');
  const resets = await query('SELECT * FROM password_resets WHERE user_id = ? AND used_at IS NULL AND expires_at > NOW() ORDER BY id DESC LIMIT 3', [user.id]);
  let match = null;
  for (const r of resets) if (await bcrypt.compare(String(req.body.code), r.code_hash)) { match = r; break; }
  if (!match) throw new HttpError(400, 'Invalid or expired code');
  assertStrongPassword(req.body.new_password);
  await query('UPDATE users SET password_hash = ? WHERE id = ?', [await bcrypt.hash(req.body.new_password, 12), user.id]);
  await query('UPDATE password_resets SET used_at = NOW() WHERE id = ?', [match.id]);
  req.user = user;
  await audit(req, 'user.password_reset', 'user', user.id);
  res.json({ message: 'Password reset. You can now sign in.' });
}));

module.exports = router;
