const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { one } = require('../config/db');
const { HttpError } = require('../utils/helpers');

function sign(user) {
  return jwt.sign({ sub: user.id, role: user.role }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

async function loadUser(token) {
  const payload = jwt.verify(token, env.jwtSecret);
  const user = await one(
    'SELECT id, full_name, email, phone, role, district_id, language, is_active FROM users WHERE id = ?',
    [payload.sub]
  );
  if (!user || !user.is_active) throw new HttpError(401, 'Account not found or disabled');
  return user;
}

/** Require a valid Bearer token. */
async function authenticate(req, _res, next) {
  if (req.user && req.authenticated) return next(); // already done by an earlier router
  try {
    const h = req.headers.authorization || '';
    const token = h.startsWith('Bearer ') ? h.slice(7) : null;
    if (!token) throw new HttpError(401, 'Authentication required');
    req.user = await loadUser(token);
    req.authenticated = true;
    next();
  } catch (e) {
    next(e.status ? e : new HttpError(401, 'Invalid or expired session'));
  }
}

/** Attach user if a token is present, otherwise continue anonymously. */
async function optionalAuth(req, _res, next) {
  const h = req.headers.authorization || '';
  if (h.startsWith('Bearer ')) {
    try { req.user = await loadUser(h.slice(7)); } catch { /* anonymous */ }
  }
  next();
}

/** Role-based access control. */
const authorize = (...roles) => (req, _res, next) => {
  const allowed = roles.flat();
  if (!req.user) return next(new HttpError(401, 'Authentication required'));
  if (!allowed.includes(req.user.role)) return next(new HttpError(403, 'You do not have permission for this action'));
  next();
};

module.exports = { sign, authenticate, optionalAuth, authorize };
