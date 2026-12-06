/**
 * Database bootstrap — runs automatically every time the API starts.
 *
 *  1. Connects to the MySQL server in .env (DB_HOST / DB_USER / DB_PASSWORD).
 *     If none is running (development only) it starts a built-in MySQL 8 automatically.
 *  2. Creates the database + all tables if they are missing (safe — never drops data).
 *  3. Loads the demo data if the database is empty (development only).
 *
 *  To use your real database: set DB_* in backend/.env (and NODE_ENV=production to skip demo data).
 */
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const env = require('../config/env');
const db = require('../config/db');

let embedded = null;

async function canConnect() {
  try {
    const c = await mysql.createConnection({ host: env.db.host, port: env.db.port, user: env.db.user, password: env.db.password, connectTimeout: 4000 });
    await c.end();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e };
  }
}

/** Start a built-in MySQL server (downloads MySQL once, then cached). Development fallback only. */
async function startEmbedded() {
  let createDB;
  try { ({ createDB } = require('mysql-memory-server')); } catch { throw new Error('Built-in database package missing — run npm install in backend/'); }
  console.log('  ⏳ No MySQL server found — starting the built-in development database (first run downloads MySQL, ~1–3 min)…');
  embedded = await createDB({ dbName: env.db.database, logLevel: 'ERROR', downloadRetries: 3, ignoreUnsupportedSystemVersion: true });
  Object.assign(env.db, { host: '127.0.0.1', port: embedded.port, user: embedded.username, password: '' });
  env.db.embedded = true;
  const stop = async () => { try { await embedded.stop(); } catch { /* ignore */ } process.exit(0); };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
  return embedded;
}

/** Create database + tables (idempotent: CREATE ... IF NOT EXISTS, INSERT IGNORE reference data). */
async function applySchema({ fresh = false } = {}) {
  const sql = fs.readFileSync(path.join(__dirname, '../../database/schema.sql'), 'utf8').replace(/psf_connect/g, env.db.database);
  const conn = await mysql.createConnection({ host: env.db.host, port: env.db.port, user: env.db.user, password: env.db.password, multipleStatements: true });
  try {
    if (fresh) await conn.query(`DROP DATABASE IF EXISTS \`${env.db.database}\``);
    await conn.query(sql);
    const [emailVerifiedColumn] = await conn.query("SHOW COLUMNS FROM users LIKE 'email_verified'");
    if (!emailVerifiedColumn.length) {
      await conn.query('ALTER TABLE users ADD COLUMN email_verified TINYINT(1) NOT NULL DEFAULT 1 AFTER email');
    }
  } finally { await conn.end(); }
}

async function hasData() {
  const r = await db.one('SELECT COUNT(*) n FROM users');
  return r.n > 0;
}

/**
 * @param {{seed?:boolean, quiet?:boolean}} opts
 * @returns {{mode:'mysql'|'embedded', seeded:boolean}}
 */
async function initDatabase({ seed = true, quiet = false } = {}) {
  const log = (...a) => !quiet && console.log(...a);
  let mode = 'mysql';
  const reach = await canConnect();
  if (!reach.ok) {
    const wantEmbedded = env.db.mode === 'embedded' || (env.db.mode === 'auto' && !env.isProd && ['ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT'].includes(reach.error.code));
    if (!wantEmbedded) {
      const hint = reach.error.code === 'ER_ACCESS_DENIED_ERROR' ? 'Wrong DB_USER / DB_PASSWORD in backend/.env' : `Is MySQL running on ${env.db.host}:${env.db.port}?`;
      throw new Error(`Cannot connect to MySQL (${reach.error.code || reach.error.message}). ${hint}`);
    }
    await startEmbedded();
    mode = 'embedded';
  }
  await applySchema();
  db.createPool();
  let seeded = false;
  if (seed && !(await hasData())) {
    log('  🌱 Empty database — loading demo data…');
    await require('../scripts/seed').seed({ quiet });
    seeded = true;
  } else if (seed && !env.isProd) {
    await require('../scripts/seed').ensureAdmin();
  }
  log(`  🗄  Database      →  ${mode === 'embedded' ? 'built-in MySQL (resets when the API stops)' : `MySQL ${env.db.host}:${env.db.port}`} · "${env.db.database}"${seeded ? ' · demo data loaded' : ''}`);
  return { mode, seeded };
}

module.exports = { initDatabase, applySchema };
