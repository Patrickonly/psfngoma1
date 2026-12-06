const router = require('express').Router();
// The 14 administrative sectors of Ngoma District (Eastern Province)
const NGOMA_SECTORS = ['Gashanda', 'Jarama', 'Karembo', 'Kazo', 'Kibungo', 'Mugesera', 'Murama', 'Mutenderi', 'Remera', 'Rukira', 'Rukumberi', 'Rurenge', 'Sake', 'Zaza'];
const { query } = require('../config/db');
const { ah } = require('../utils/helpers');
const env = require('../config/env');
const blockchain = require('../services/blockchain');

router.get('/meta', ah(async (_req, res) => {
  const [provinces, districts, levels, categories] = await Promise.all([
    query('SELECT * FROM provinces ORDER BY id'),
    query('SELECT * FROM districts ORDER BY name'),
    query('SELECT * FROM contribution_levels ORDER BY level'),
    query('SELECT * FROM business_categories ORDER BY id'),
  ]);
  const m = new Date().getMonth() + 1;
  res.json({
    provinces, districts, levels, categories,
    contributionWindow: { open: !env.contributionWindowEnforced || (m >= 1 && m <= 5), enforced: env.contributionWindowEnforced, months: 'January–May' },
    blockchain: { enabled: blockchain.isConfigured(), network: env.chain.network },
    homeDistrict: env.homeDistrict,
    ngomaSectors: NGOMA_SECTORS,
    paymentMethods: ['MTN_MOMO_RWA', ...(env.lmbtech.airtelEnabled ? ['AIRTEL_MONEY_RWA'] : []), 'card'],
  });
}));

router.get('/public/stats', ah(async (_req, res) => {
  try {
    const [[b], [c], [t], [p]] = await Promise.all([
      query("SELECT COUNT(*) n FROM businesses WHERE status='approved'"),
      query("SELECT COUNT(*) n FROM certificates WHERE status='valid'"),
      query('SELECT COUNT(*) n FROM trainings'),
      query("SELECT COUNT(DISTINCT sector) n FROM businesses WHERE status='approved'"),
    ]);
    res.json({ businesses: b.n, certificates: c.n, trainings: t.n, sectors: 14, activeSectors: p.n });
  } catch (e) {
    console.error('[public/stats]', e.message);
    res.json({ businesses: 0, certificates: 0, trainings: 0, sectors: 14, activeSectors: 0 });
  }
}));

// Public contact form → stored + emailed to the administrator
const rateLimit = require('express-rate-limit');
const contactLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: 10, standardHeaders: true, legacyHeaders: false });
router.post('/public/contact', contactLimiter, ah(async (req, res) => {
  const { name, email, phone, subject, message } = req.body || {};
  if (!name || !message || (!email && !phone)) return res.status(400).json({ message: 'Name, message and an email or phone are required' });
  if (String(message).length > 3000) return res.status(400).json({ message: 'Message is too long' });
  await query('INSERT INTO contact_messages (name, email, phone, subject, message) VALUES (?,?,?,?,?)',
    [String(name).slice(0, 120), email || null, phone || null, String(subject || 'General').slice(0, 160), message]);
  const { sendEmail, layout, esc } = require('../services/email');
  if (env.admin.email) sendEmail(env.admin.email, `PSF Ngoma contact: ${subject || 'General'}`, layout({
    title: 'New message from the website', intro: `<p>${esc(message).replace(/\n/g, '<br/>')}</p>`,
    rows: [['Name', name], ['Email', email || '—'], ['Phone', phone || '—'], ['Subject', subject || 'General']],
  }));
  res.status(201).json({ message: 'Message received. We will get back to you soon.' });
}));

module.exports = router;
