/**
 * Discussions/advocacy, complaints, business opportunities.
 */
const router = require('express').Router();
const { query, one } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const { ah, HttpError, requireFields, paginate, complaintNumber, ROLES, LEADERS, STAFF } = require('../utils/helpers');
const audit = require('../utils/audit');
const { notifyUser } = require('../services/notify');

router.use(authenticate);
const MODERATORS = [...LEADERS, ROLES.ADMIN];
const OFFICIALS = [...LEADERS, ROLES.DISTRICT, ROLES.ADMIN];

/* ================= Discussions ================= */
router.get('/discussions', ah(async (req, res) => {
  const { page, limit, offset } = paginate(req.query);
  const mod = MODERATORS.includes(req.user.role);
  const where = [mod ? '1=1' : 'd.is_hidden = 0']; const params = [];
  if (req.query.category) { where.push('d.category = ?'); params.push(req.query.category); }
  if (req.query.advocacy) where.push('d.flagged_for_advocacy = 1');
  if (req.query.q) { where.push('(d.title LIKE ? OR d.body LIKE ?)'); params.push(`%${req.query.q}%`, `%${req.query.q}%`); }
  const rows = await query(`SELECT d.*, u.full_name author, u.role author_role,
      (SELECT COUNT(*) FROM discussion_replies r WHERE r.discussion_id=d.id AND r.is_hidden=0) replies,
      (SELECT COUNT(*) FROM discussion_reports x WHERE x.discussion_id=d.id AND x.resolved=0) open_reports
    FROM discussions d JOIN users u ON u.id=d.author_id WHERE ${where.join(' AND ')} ORDER BY d.id DESC LIMIT ? OFFSET ?`, [...params, limit, offset]);
  res.json({ data: rows, page, limit });
}));

router.get('/discussions/:id', ah(async (req, res) => {
  const d = await one('SELECT d.*, u.full_name author, u.role author_role FROM discussions d JOIN users u ON u.id=d.author_id WHERE d.id = ?', [req.params.id]);
  const mod = MODERATORS.includes(req.user.role);
  if (!d || (d.is_hidden && !mod)) throw new HttpError(404, 'Discussion not found');
  const replies = await query(`SELECT r.*, u.full_name author, u.role author_role FROM discussion_replies r JOIN users u ON u.id=r.author_id
    WHERE r.discussion_id = ? ${mod ? '' : 'AND r.is_hidden = 0'} ORDER BY r.id`, [d.id]);
  res.json({ ...d, replies });
}));

router.post('/discussions', ah(async (req, res) => {
  requireFields(req.body, ['title', 'body']);
  const cat = ['idea', 'challenge', 'suggestion', 'advocacy'].includes(req.body.category) ? req.body.category : 'idea';
  const r = await query('INSERT INTO discussions (author_id, title, body, category) VALUES (?,?,?,?)', [req.user.id, req.body.title, req.body.body, cat]);
  await audit(req, 'discussion.create', 'discussion', r.insertId);
  res.status(201).json({ id: r.insertId });
}));

router.post('/discussions/:id/replies', ah(async (req, res) => {
  requireFields(req.body, ['body']);
  const d = await one('SELECT * FROM discussions WHERE id = ?', [req.params.id]);
  if (!d || d.is_hidden) throw new HttpError(404, 'Discussion not found');
  if (d.is_locked) throw new HttpError(400, 'This discussion is locked');
  const official = OFFICIALS.includes(req.user.role) ? 1 : 0;
  const r = await query('INSERT INTO discussion_replies (discussion_id, author_id, body, is_official) VALUES (?,?,?,?)', [d.id, req.user.id, req.body.body, official]);
  if (d.author_id !== req.user.id)
    await query('INSERT INTO notifications (user_id,type,title,body,link) VALUES (?,?,?,?,?)',
      [d.author_id, 'discussion_reply', official ? 'Official response to your post' : 'New reply to your post', d.title, `/app/discussions/${d.id}`]);
  res.status(201).json({ id: r.insertId });
}));

router.post('/discussions/:id/report', ah(async (req, res) => {
  requireFields(req.body, ['reason']);
  await query('INSERT INTO discussion_reports (discussion_id, reply_id, reporter_id, reason) VALUES (?,?,?,?)',
    [req.params.id, req.body.reply_id || null, req.user.id, req.body.reason]);
  res.json({ message: 'Thank you. Moderators will review this.' });
}));

// Moderation: hide/unhide, lock, flag for advocacy
router.patch('/discussions/:id', authorize(MODERATORS), ah(async (req, res) => {
  const allowed = ['is_hidden', 'is_locked', 'flagged_for_advocacy'];
  const sets = allowed.filter((k) => req.body[k] !== undefined);
  if (!sets.length) throw new HttpError(400, 'Nothing to update');
  await query(`UPDATE discussions SET ${sets.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`, [...sets.map((k) => (req.body[k] ? 1 : 0)), req.params.id]);
  if (req.body.is_hidden !== undefined) await query('UPDATE discussion_reports SET resolved = 1 WHERE discussion_id = ?', [req.params.id]);
  await audit(req, 'discussion.moderate', 'discussion', req.params.id, req.body);
  res.json({ message: 'Updated' });
}));

router.patch('/discussions/replies/:replyId', authorize(MODERATORS), ah(async (req, res) => {
  await query('UPDATE discussion_replies SET is_hidden = ? WHERE id = ?', [req.body.is_hidden ? 1 : 0, req.params.replyId]);
  await query('UPDATE discussion_reports SET resolved = 1 WHERE reply_id = ?', [req.params.replyId]);
  await audit(req, 'discussion.moderate_reply', 'discussion_reply', req.params.replyId, req.body);
  res.json({ message: 'Updated' });
}));

/* ================= Complaints ================= */
const STATUS_ORDER = ['submitted', 'under_review', 'in_progress', 'resolved', 'rejected'];

router.get('/complaints', ah(async (req, res) => {
  const { page, limit, offset } = paginate(req.query);
  const where = []; const params = [];
  if (req.user.role === ROLES.OWNER) { where.push('c.user_id = ?'); params.push(req.user.id); }
  if (req.user.role === ROLES.DISTRICT) { where.push('b.district_id = ?'); params.push(req.user.district_id); }
  if (req.query.status) { where.push('c.status = ?'); params.push(req.query.status); }
  if (req.query.q) { where.push('(c.tracking_number LIKE ? OR c.subject LIKE ?)'); params.push(`%${req.query.q}%`, `%${req.query.q}%`); }
  const w = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const rows = await query(`SELECT c.*, u.full_name complainant, b.name business_name, a.full_name assignee FROM complaints c
    JOIN users u ON u.id=c.user_id LEFT JOIN businesses b ON b.id=c.business_id LEFT JOIN users a ON a.id=c.assigned_to
    ${w} ORDER BY c.id DESC LIMIT ? OFFSET ?`, [...params, limit, offset]);
  res.json({ data: rows, page, limit });
}));

router.get('/complaints/:id', ah(async (req, res) => {
  const c = await one(`SELECT c.*, u.full_name complainant, b.name business_name, b.district_id FROM complaints c JOIN users u ON u.id=c.user_id
    LEFT JOIN businesses b ON b.id=c.business_id WHERE c.id = ? OR c.tracking_number = ?`, [req.params.id, req.params.id]);
  if (!c) throw new HttpError(404, 'Complaint not found');
  const can = c.user_id === req.user.id || [...LEADERS, ROLES.ADMIN].includes(req.user.role) ||
    (req.user.role === ROLES.DISTRICT && c.district_id === req.user.district_id);
  if (!can) throw new HttpError(404, 'Complaint not found');
  const updates = await query('SELECT cu.*, u.full_name actor FROM complaint_updates cu JOIN users u ON u.id=cu.actor_id WHERE complaint_id = ? ORDER BY cu.id', [c.id]);
  res.json({ ...c, updates });
}));

router.post('/complaints', ah(async (req, res) => {
  requireFields(req.body, ['subject', 'description']);
  const { subject, description, category = 'other', business_id = null } = req.body;
  if (business_id && !(await one('SELECT id FROM businesses WHERE id = ? AND owner_id = ?', [business_id, req.user.id])))
    throw new HttpError(400, 'Invalid business');
  const r = await query('INSERT INTO complaints (tracking_number, user_id, business_id, category, subject, description) VALUES (?,?,?,?,?,?)',
    [`TMP-${Date.now()}-${req.user.id}`, req.user.id, business_id, category, subject, description]);
  const tracking = complaintNumber(r.insertId);
  await query('UPDATE complaints SET tracking_number = ? WHERE id = ?', [tracking, r.insertId]);
  await query("INSERT INTO complaint_updates (complaint_id, actor_id, status, note) VALUES (?,?, 'submitted', 'Complaint submitted')", [r.insertId, req.user.id]);
  await audit(req, 'complaint.submit', 'complaint', r.insertId, { tracking });
  res.status(201).json({ id: r.insertId, tracking_number: tracking });
}));

router.post('/complaints/:id/update', authorize(OFFICIALS), ah(async (req, res) => {
  const { status, note, referred_to, assigned_to } = req.body;
  if (!STATUS_ORDER.includes(status)) throw new HttpError(400, 'Invalid status');
  if (status === 'rejected' && !note) throw new HttpError(400, 'Rejection requires an explanation');
  const c = await one('SELECT c.*, b.district_id FROM complaints c LEFT JOIN businesses b ON b.id=c.business_id WHERE c.id = ?', [req.params.id]);
  if (!c) throw new HttpError(404, 'Complaint not found');
  if (req.user.role === ROLES.DISTRICT && c.district_id !== req.user.district_id) throw new HttpError(403, 'Outside your district');
  await query(`UPDATE complaints SET status=?, resolution_note=COALESCE(?, resolution_note), referred_to=COALESCE(?, referred_to),
    assigned_to=COALESCE(?, assigned_to) WHERE id=?`, [status, ['resolved', 'rejected'].includes(status) ? note : null, referred_to || null, assigned_to || null, c.id]);
  await query('INSERT INTO complaint_updates (complaint_id, actor_id, status, note) VALUES (?,?,?,?)', [c.id, req.user.id, status, note || null]);
  await audit(req, 'complaint.update', 'complaint', c.id, { status, note, referred_to });
  const u = await one('SELECT * FROM users WHERE id = ?', [c.user_id]);
  notifyUser(u, 'complaint_update', { tracking: c.tracking_number, status: status.replace('_', ' '), note }, { email: true, link: `/app/complaints/${c.id}` });
  res.json({ message: 'Complaint updated' });
}));

/* ================= Opportunities ================= */
router.get('/opportunities', ah(async (req, res) => {
  const where = ['o.is_active = 1']; const params = [req.user.id];
  if (req.query.type) { where.push('o.type = ?'); params.push(req.query.type); }
  const rows = await query(`SELECT o.*, u.full_name posted_by_name,
      (SELECT COUNT(*) FROM opportunity_interests i WHERE i.opportunity_id=o.id) interested,
      EXISTS(SELECT 1 FROM opportunity_interests i WHERE i.opportunity_id=o.id AND i.user_id=?) i_am_interested
    FROM opportunities o JOIN users u ON u.id=o.posted_by WHERE ${where.join(' AND ')} ORDER BY (o.deadline IS NULL), o.deadline, o.id DESC`, params);
  res.json(rows);
}));

router.post('/opportunities', authorize(OFFICIALS), ah(async (req, res) => {
  requireFields(req.body, ['type', 'title', 'description']);
  const o = req.body;
  const r = await query('INSERT INTO opportunities (type,title,description,requirements,organization,deadline,link,posted_by) VALUES (?,?,?,?,?,?,?,?)',
    [o.type, o.title, o.description, o.requirements || null, o.organization || null, o.deadline || null, o.link || null, req.user.id]);
  const owners = await query("SELECT id FROM users WHERE role='business_owner' AND is_active=1");
  if (owners.length) await query('INSERT INTO notifications (user_id,type,title,body,link) VALUES ?',
    [owners.map((u) => [u.id, 'opportunity', `New opportunity: ${o.title}`, (o.organization || '') + (o.deadline ? ` · Deadline ${o.deadline}` : ''), '/app/opportunities'])]);
  await audit(req, 'opportunity.create', 'opportunity', r.insertId, { title: o.title });
  res.status(201).json({ id: r.insertId });
}));

router.patch('/opportunities/:id', authorize(OFFICIALS), ah(async (req, res) => {
  await query('UPDATE opportunities SET is_active = ? WHERE id = ?', [req.body.is_active ? 1 : 0, req.params.id]);
  await audit(req, 'opportunity.toggle', 'opportunity', req.params.id, req.body);
  res.json({ message: 'Updated' });
}));

router.post('/opportunities/:id/interest', ah(async (req, res) => {
  await query('INSERT IGNORE INTO opportunity_interests (opportunity_id, user_id, message) VALUES (?,?,?)', [req.params.id, req.user.id, req.body.message || null]);
  res.json({ message: 'Interest recorded' });
}));

router.get('/opportunities/:id/interests', authorize(STAFF), ah(async (req, res) => {
  res.json(await query(`SELECT i.*, u.full_name, u.phone, u.email FROM opportunity_interests i JOIN users u ON u.id=i.user_id WHERE opportunity_id=?`, [req.params.id]));
}));

module.exports = router;
