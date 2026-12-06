/**
 * Trainings, attendance/completion and blockchain-secured certificates.
 */
const router = require('express').Router();
const fs = require('fs');
const path = require('path');
const { query, one } = require('../config/db');
const env = require('../config/env');
const { authenticate, authorize, optionalAuth } = require('../middleware/auth');
const { memoryUpload } = require('../middleware/upload');
const { ah, HttpError, requireFields, sha256, ROLES, LEADERS, STAFF } = require('../utils/helpers');
const audit = require('../utils/audit');
const { issueCertificate, anchor } = require('../services/certificates');
const blockchain = require('../services/blockchain');

const ISSUERS = [...LEADERS, ROLES.ADMIN];

/* =====================================================================
 * PUBLIC certificate verification (upload PDF or enter number) — no QR code
 * ===================================================================== */
router.post('/certificates/verify', optionalAuth, memoryUpload.single('file'), ah(async (req, res) => {
  const number = (req.body.certificate_number || '').trim().toUpperCase();
  const submittedHash = req.file ? sha256(req.file.buffer) : null;
  if (!number && !submittedHash) throw new HttpError(400, 'Upload the certificate PDF or enter its certificate number');

  let cert = null;
  if (number) cert = await one('SELECT * FROM certificates WHERE certificate_number = ?', [number]);
  if (!cert && submittedHash) cert = await one('SELECT * FROM certificates WHERE file_hash = ?', [submittedHash]);

  const log = (result) => query('INSERT INTO certificate_verifications (certificate_id, method, result, submitted_hash, verifier_id, ip_address) VALUES (?,?,?,?,?,?)',
    [cert?.id || null, req.file ? 'upload' : 'number', result, submittedHash, req.user?.id || null, req.ip]).catch(() => {});

  if (!cert) {
    await log('not_found');
    return res.json({ result: 'not_found', message: 'No certificate matches this file or number. It may be forged or modified.' });
  }

  // Read the Polygon record (source of truth for the hash)
  let chain = null; let chainError = null;
  try { chain = await blockchain.getRecord(cert.certificate_number); } catch (e) { chainError = e.message; }

  const onChainHash = chain?.exists ? chain.fileHash : null;
  const referenceHash = onChainHash || cert.file_hash;
  const dbMatchesChain = onChainHash ? onChainHash === cert.file_hash : null;

  let result;
  if (cert.status === 'revoked' || chain?.revokedAt) result = 'revoked';
  else if (submittedHash && submittedHash !== referenceHash) result = 'tampered';
  else if (onChainHash && dbMatchesChain === false) result = 'tampered'; // DB record itself altered
  else if (!onChainHash) result = 'unanchored';
  else result = 'authentic';
  await log(result);

  const messages = {
    authentic: submittedHash ? 'This file matches the issued certificate recorded on the blockchain.' : 'This certificate number is valid and recorded on the blockchain. Upload the PDF to also check the file has not been modified.',
    tampered: 'The file does NOT match the issued version. It has been modified and must be reviewed.',
    revoked: 'This certificate has been revoked by the issuer.',
    unanchored: submittedHash && submittedHash === cert.file_hash
      ? 'The file matches PSF records, but its blockchain record is not yet confirmed.'
      : 'Certificate exists in PSF records, but its blockchain record is not yet confirmed.',
  };

  res.json({
    result, message: messages[result],
    certificate: {
      certificate_number: cert.certificate_number, recipient_name: cert.recipient_name, training_title: cert.training_title,
      issuer_name: cert.issuer_name, completion_date: cert.completion_date, issued_at: cert.issued_at, status: cert.status,
      revoked_reason: cert.revoked_reason,
    },
    blockchain: {
      network: cert.chain_network || env.chain.network, status: cert.chain_status, tx_hash: cert.tx_hash,
      tx_url: blockchain.txUrl(cert.tx_hash), block_number: cert.block_number,
      on_chain_hash: onChainHash, recorded_at: chain?.issuedAt || null, error: chainError,
    },
    submitted_hash: submittedHash,
  });
}));

router.use(authenticate);

/* ================= Trainings ================= */
router.get('/trainings', ah(async (req, res) => {
  const rows = await query(`SELECT t.*, d.name district_name,
      (SELECT COUNT(*) FROM training_registrations r WHERE r.training_id=t.id) registered,
      (SELECT status FROM training_registrations r WHERE r.training_id=t.id AND r.user_id=?) my_status
    FROM trainings t LEFT JOIN districts d ON d.id=t.district_id ORDER BY t.starts_at DESC`, [req.user.id]);
  res.json(rows);
}));

router.post('/trainings', authorize(ISSUERS), ah(async (req, res) => {
  requireFields(req.body, ['title', 'starts_at']);
  const t = req.body;
  const r = await query(`INSERT INTO trainings (title,description,provider,mode,venue,district_id,starts_at,ends_at,capacity,created_by)
    VALUES (?,?,?,?,?,?,?,?,?,?)`, [t.title, t.description || null, t.provider || env.cert.issuerName, t.mode || 'in_person', t.venue || null,
    t.district_id || null, t.starts_at, t.ends_at || null, t.capacity || null, req.user.id]);
  const owners = await query("SELECT id FROM users WHERE role='business_owner' AND is_active=1");
  if (owners.length) await query('INSERT INTO notifications (user_id,type,title,body,link) VALUES ?',
    [owners.map((u) => [u.id, 'training', `New training: ${t.title}`, `Starts ${t.starts_at}`, '/app/trainings'])]);
  await audit(req, 'training.create', 'training', r.insertId, { title: t.title });
  res.status(201).json({ id: r.insertId });
}));

router.patch('/trainings/:id', authorize(ISSUERS), ah(async (req, res) => {
  const fields = ['title', 'description', 'provider', 'mode', 'venue', 'district_id', 'starts_at', 'ends_at', 'capacity', 'status'];
  const sets = fields.filter((f) => req.body[f] !== undefined);
  if (!sets.length) throw new HttpError(400, 'Nothing to update');
  await query(`UPDATE trainings SET ${sets.map((f) => `${f} = ?`).join(', ')} WHERE id = ?`, [...sets.map((f) => req.body[f]), req.params.id]);
  await audit(req, 'training.update', 'training', req.params.id, req.body);
  res.json({ message: 'Updated' });
}));

router.post('/trainings/:id/register', ah(async (req, res) => {
  const t = await one('SELECT * FROM trainings WHERE id = ?', [req.params.id]);
  if (!t || t.status !== 'open') throw new HttpError(400, 'Registration is closed');
  if (t.capacity) {
    const c = await one('SELECT COUNT(*) n FROM training_registrations WHERE training_id = ?', [t.id]);
    if (c.n >= t.capacity) throw new HttpError(400, 'This training is full');
  }
  await query('INSERT IGNORE INTO training_registrations (training_id, user_id) VALUES (?,?)', [t.id, req.user.id]);
  res.json({ message: 'Registered' });
}));

router.get('/trainings/:id/participants', authorize(ISSUERS, ROLES.DISTRICT), ah(async (req, res) => {
  res.json(await query(`SELECT r.*, u.full_name, u.phone, c.certificate_number, c.chain_status, c.status cert_status
    FROM training_registrations r JOIN users u ON u.id=r.user_id LEFT JOIN certificates c ON c.registration_id=r.id
    WHERE r.training_id = ? ORDER BY u.full_name`, [req.params.id]));
}));

// Record attendance / completion (authorised provider confirms)
router.post('/trainings/registrations/:regId/status', authorize(ISSUERS), ah(async (req, res) => {
  const { status } = req.body;
  if (!['registered', 'attended', 'completed', 'absent'].includes(status)) throw new HttpError(400, 'Invalid status');
  await query('UPDATE training_registrations SET status=?, completed_at=?, confirmed_by=? WHERE id=?',
    [status, status === 'completed' ? new Date() : null, req.user.id, req.params.regId]);
  await audit(req, 'training.attendance', 'training_registration', req.params.regId, { status });
  res.json({ message: 'Saved' });
}));

/* ================= Certificates ================= */

// Issue certificate for a completed registration (PDF → SHA-256 → Polygon)
router.post('/certificates/issue/:regId', authorize(ISSUERS), ah(async (req, res) => {
  try {
    const r = await issueCertificate(req.params.regId, req.user.id, { authorizedBy: req.body.authorized_by });
    await audit(req, 'certificate.issue', 'certificate', r.id, r);
    res.status(201).json(r);
  } catch (e) { throw new HttpError(e.status || 500, e.message); }
}));

// Blockchain status (network, contract, block height)
router.get('/blockchain/status', authorize(STAFF), ah(async (_req, res) => res.json(await blockchain.status())));

// Retry anchoring
router.post('/certificates/:id/anchor', authorize(ISSUERS), ah(async (req, res) => {
  const cert = await one('SELECT * FROM certificates WHERE id = ?', [req.params.id]);
  if (!cert) throw new HttpError(404, 'Not found');
  if (cert.chain_status === 'anchored') return res.json({ chain_status: 'anchored' });
  const s = await anchor(cert);
  await audit(req, 'certificate.anchor_retry', 'certificate', cert.id, { result: s });
  res.json({ chain_status: s });
}));

router.post('/certificates/:id/revoke', authorize(ISSUERS), ah(async (req, res) => {
  requireFields(req.body, ['reason']);
  const cert = await one('SELECT * FROM certificates WHERE id = ?', [req.params.id]);
  if (!cert) throw new HttpError(404, 'Not found');
  if (cert.status === 'revoked') throw new HttpError(400, 'Already revoked');
  let txHash = null;
  if (cert.chain_status === 'anchored') {
    try { txHash = (await blockchain.revokeCertificate(cert.certificate_number, req.body.reason)).txHash; }
    catch (e) { throw new HttpError(502, 'Could not record revocation on blockchain: ' + (e.shortMessage || e.message)); }
  }
  await query("UPDATE certificates SET status='revoked', revoked_reason=?, revoked_at=NOW(), revoke_tx_hash=? WHERE id=?", [req.body.reason, txHash, cert.id]);
  await audit(req, 'certificate.revoke', 'certificate', cert.id, { reason: req.body.reason, txHash });
  res.json({ message: 'Certificate revoked' });
}));

router.get('/certificates', ah(async (req, res) => {
  const staff = STAFF.includes(req.user.role);
  const rows = await query(`SELECT c.id, c.certificate_number, c.recipient_name, c.training_title, c.completion_date, c.file_hash,
      c.chain_status, c.chain_network, c.tx_hash, c.status, c.revoked_reason, c.issued_at FROM certificates c
      ${staff ? '' : 'WHERE c.user_id = ?'} ORDER BY c.id DESC LIMIT 500`, staff ? [] : [req.user.id]);
  res.json(rows.map((r) => ({ ...r, tx_url: blockchain.txUrl(r.tx_hash) })));
}));

router.get('/certificates/:id/download', ah(async (req, res) => {
  const cert = await one('SELECT * FROM certificates WHERE id = ?', [req.params.id]);
  if (!cert || (cert.user_id !== req.user.id && !STAFF.includes(req.user.role))) throw new HttpError(404, 'Not found');
  const file = path.join(env.uploadDir, cert.file_path);
  if (!fs.existsSync(file)) throw new HttpError(404, 'File missing');
  res.download(file, `${cert.certificate_number}.pdf`);
}));

module.exports = router;
