/**
 * Certificate issuance + blockchain anchoring (shared by API routes, seed and scheduler).
 */
const { query, one } = require('../config/db');
const env = require('../config/env');
const { certificateNumber, sha256 } = require('../utils/helpers');
const { generateCertificate } = require('./pdf');
const blockchain = require('./blockchain');
const { notifyUser } = require('./notify');

/** Try to anchor on Polygon; record the outcome on the row. */
async function anchor(cert) {
  if (!blockchain.isConfigured()) {
    await query("UPDATE certificates SET chain_status='disabled', chain_error='Blockchain not configured' WHERE id=?", [cert.id]);
    return 'disabled';
  }
  try {
    const r = await blockchain.anchorCertificate(cert.certificate_number, cert.file_hash);
    await query("UPDATE certificates SET chain_status='anchored', tx_hash=?, block_number=?, chain_network=?, chain_error=NULL WHERE id=?",
      [r.txHash, r.blockNumber, env.chain.network, cert.id]);
    return 'anchored';
  } catch (e) {
    const msg = String(e.shortMessage || e.message);
    // Already on chain (e.g. after a DB restore) → read it back instead of failing
    if (/Already issued/i.test(msg)) {
      const rec = await blockchain.getRecord(cert.certificate_number).catch(() => null);
      if (rec?.exists && rec.fileHash === cert.file_hash) {
        await query("UPDATE certificates SET chain_status='anchored', chain_network=?, chain_error=NULL WHERE id=?", [env.chain.network, cert.id]);
        return 'anchored';
      }
    }
    await query("UPDATE certificates SET chain_status='failed', chain_error=? WHERE id=?", [msg.slice(0, 500), cert.id]);
    return 'failed';
  }
}

/** Issue a certificate for a completed registration. */
async function issueCertificate(regId, issuerId, { authorizedBy, notify = true } = {}) {
  const reg = await one(`SELECT r.*, t.title, t.provider, u.full_name, u.id uid FROM training_registrations r
    JOIN trainings t ON t.id=r.training_id JOIN users u ON u.id=r.user_id WHERE r.id = ?`, [regId]);
  if (!reg) { const e = new Error('Registration not found'); e.status = 404; throw e; }
  if (reg.status !== 'completed') { const e = new Error('Completion must be confirmed before a certificate is issued'); e.status = 400; throw e; }
  if (await one('SELECT id FROM certificates WHERE registration_id = ?', [reg.id])) { const e = new Error('Certificate already issued'); e.status = 409; throw e; }

  const placeholder = await query(`INSERT INTO certificates (certificate_number, registration_id, user_id, training_id, recipient_name, training_title,
    issuer_name, authorized_by, completion_date, file_path, file_hash, issued_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
  [`TMP-${Date.now()}-${reg.id}`, reg.id, reg.uid, reg.training_id, reg.full_name, reg.title, reg.provider || env.cert.issuerName,
    authorizedBy || env.cert.authorizedBy, reg.completed_at ? String(reg.completed_at).slice(0, 10) : new Date().toISOString().slice(0, 10),
    '', '0'.repeat(64), issuerId]);
  const id = placeholder.insertId;
  const number = certificateNumber(id);
  const base = await one('SELECT * FROM certificates WHERE id = ?', [id]);
  const { buffer, filePath } = await generateCertificate({ ...base, certificate_number: number });
  const fileHash = sha256(buffer);
  await query('UPDATE certificates SET certificate_number=?, file_path=?, file_hash=? WHERE id=?', [number, filePath, fileHash, id]);
  const cert = await one('SELECT * FROM certificates WHERE id = ?', [id]);
  const chainStatus = await anchor(cert);
  if (notify) {
    const user = await one('SELECT * FROM users WHERE id = ?', [reg.uid]);
    notifyUser(user, 'certificate_issued', { number, training: reg.title }, {
      link: '/app/certificates', attachments: [{ filename: `${number}.pdf`, content: buffer }],
      rows: [['Certificate', number], ['Training', reg.title], ['Blockchain', chainStatus === 'anchored' ? `Recorded (${env.chain.network})` : 'Pending']],
    });
  }
  return { id, certificate_number: number, file_hash: fileHash, chain_status: chainStatus };
}

/** Retry anchoring for certificates that are not on chain yet. */
async function anchorPending(limit = 20) {
  if (!blockchain.isConfigured()) return 0;
  const rows = await query("SELECT * FROM certificates WHERE chain_status IN ('pending','failed','disabled') AND status='valid' ORDER BY id LIMIT ?", [limit]);
  let ok = 0;
  for (const c of rows) if ((await anchor(c)) === 'anchored') ok++; else break; // stop early if chain is down
  return ok;
}

module.exports = { anchor, issueCertificate, anchorPending };
