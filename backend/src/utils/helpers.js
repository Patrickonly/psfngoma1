const crypto = require('crypto');

class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

/** Wrap async route handlers so errors reach the error middleware. */
const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/** Throw 400 if any of the listed body fields is empty. */
function requireFields(body, fields) {
  const missing = fields.filter((f) => body[f] === undefined || body[f] === null || String(body[f]).trim() === '');
  if (missing.length) throw new HttpError(400, `Missing required fields: ${missing.join(', ')}`, { missing });
}

/** Normalise Rwandan phone numbers to +2507XXXXXXXX. Returns null if invalid. */
function normalizePhone(input) {
  if (!input) return null;
  let p = String(input).replace(/[\s\-()]/g, '');
  if (p.startsWith('00')) p = '+' + p.slice(2);
  if (/^07\d{8}$/.test(p)) p = '+25' + p;
  if (/^2507\d{8}$/.test(p)) p = '+' + p;
  return /^\+2507\d{8}$/.test(p) ? p : null;
}

/** Strong password policy: 8+ chars with upper, lower, number and symbol. Returns an error message or null. */
function passwordProblem(pw) {
  const p = String(pw || '');
  if (p.length < 8) return 'Password must be at least 8 characters';
  if (!/[a-z]/.test(p) || !/[A-Z]/.test(p)) return 'Password must contain upper- and lower-case letters';
  if (!/\d/.test(p)) return 'Password must contain a number';
  if (!/[^A-Za-z0-9]/.test(p)) return 'Password must contain a symbol (e.g. @ # $ !)';
  return null;
}
function assertStrongPassword(pw) {
  const e = passwordProblem(pw);
  if (e) throw new HttpError(400, e);
}

const pad = (n, len) => String(n).padStart(len, '0');
const ymd = (d = new Date()) => `${d.getFullYear()}${pad(d.getMonth() + 1, 2)}${pad(d.getDate(), 2)}`;

/** LMBTech format: PREFIX-DATE-RANDOM */
const paymentReference = () => `PSF-${ymd()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
const receiptNumber = (id) => `RCP-${new Date().getFullYear()}-${pad(id, 6)}`;
const complaintNumber = (id) => `CMP-${new Date().getFullYear()}-${pad(id, 6)}`;
const certificateNumber = (id) => `PSF-CERT-${new Date().getFullYear()}-${pad(id, 6)}`;

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

const formatRwf = (n) => `${Number(n || 0).toLocaleString('en-US')} RWF`;

/** Parse pagination from query string. */
function paginate(q) {
  const page = Math.max(1, parseInt(q.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(q.limit, 10) || 20));
  return { page, limit, offset: (page - 1) * limit };
}

const ROLES = {
  PRESIDENT: 'president',
  VICE: 'vice_president',
  COORDINATOR: 'coordinator',
  OWNER: 'business_owner',
  DISTRICT: 'district_officer',
  ADMIN: 'admin',
};
const LEADERS = [ROLES.PRESIDENT, ROLES.VICE, ROLES.COORDINATOR];
const STAFF = [...LEADERS, ROLES.DISTRICT, ROLES.ADMIN];

module.exports = {
  passwordProblem, assertStrongPassword,
  HttpError, ah, requireFields, normalizePhone, paymentReference, receiptNumber,
  complaintNumber, certificateNumber, sha256, formatRwf, paginate, ROLES, LEADERS, STAFF, ymd,
};
