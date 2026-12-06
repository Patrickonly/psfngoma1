const { query } = require('../config/db');

/**
 * Record who did what, when. Never throws — audit failures are logged, not fatal.
 */
async function audit(req, action, entity, entityId, details = null, conn = null) {
  try {
    const sql = 'INSERT INTO audit_logs (user_id, action, entity, entity_id, details, ip_address) VALUES (?,?,?,?,?,?)';
    const params = [req?.user?.id || null, action, entity, entityId != null ? String(entityId) : null,
      details ? JSON.stringify(details) : null, req?.ip || null];
    if (conn) await conn.query(sql, params);
    else await query(sql, params);
  } catch (e) {
    console.error('[audit] failed:', e.message);
  }
}

module.exports = audit;
