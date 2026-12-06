/**
 * MySQL connection pool (created by initDatabase() in services/bootstrap.js).
 * query()/one()/tx() can be used anywhere after the server has started.
 */
const mysql = require('mysql2/promise');
const env = require('./env');

let pool = null;

function createPool() {
  if (pool) return pool;
  pool = mysql.createPool({
    host: env.db.host, port: env.db.port, user: env.db.user, password: env.db.password, database: env.db.database,
    waitForConnections: true,
    connectionLimit: 15,
    dateStrings: true,
    decimalNumbers: true,
    timezone: '+02:00', // Africa/Kigali
  });
  // Keep NOW()/CURRENT_TIMESTAMP in Kigali time for every connection
  pool.on('connection', (conn) => { conn.query("SET time_zone = '+02:00'"); });
  return pool;
}

const getPool = () => pool || createPool();

/** Run a query and return rows. */
async function query(sql, params = []) {
  const [rows] = await getPool().query(sql, params);
  return rows;
}

/** Return the first row or null. */
async function one(sql, params = []) {
  const rows = await query(sql, params);
  return rows[0] || null;
}

/** Run fn(conn) inside a transaction. */
async function tx(fn) {
  const conn = await getPool().getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

async function end() {
  if (pool) { await pool.end(); pool = null; }
}

module.exports = { query, one, tx, getPool, createPool, end };
