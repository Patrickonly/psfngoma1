/**
 * User guide — one content source for the website and the PDF, filtered by role:
 * visitors get the public edition, signed-in users get only the chapters for what their role can do.
 *   GET /api/guide                    available languages (+ edition for the caller)
 *   GET /api/guide/:lang              guide content (JSON)
 *   GET /api/guide/:lang/pdf          PDF (inline) · ?download=1 → attachment
 *   GET /api/guide/img/:lang/:file    screenshots
 * Send the usual "Authorization: Bearer <token>" header to get the role edition.
 */
const router = require('express').Router();
const path = require('path');
const fs = require('fs');
const { ah, HttpError } = require('../utils/helpers');
const { optionalAuth } = require('../middleware/auth');
const { guidePdf } = require('../services/guidePdf');
const { forRole } = require('../guide/access');

const GUIDES = { en: require('../guide/en'), rw: require('../guide/rw'), fr: require('../guide/fr') };
const NAMES = { en: 'English', rw: 'Kinyarwanda', fr: 'Français' };
const IMG_DIR = path.join(__dirname, '../guide/img');

const roleOf = (req) => req.user?.role || 'guest';
const edition = (req) => {
  const g = GUIDES[req.params.lang];
  if (!g) throw new HttpError(404, 'Guide language not found (use rw, en or fr)');
  return forRole(g, roleOf(req));
};
const personal = (res) => res.set({ 'Cache-Control': 'private, no-store', Vary: 'Authorization' });

router.get('/guide', optionalAuth, (req, res) => {
  personal(res).json(Object.entries(GUIDES).map(([lang, base]) => {
    const g = forRole(base, roleOf(req));
    return { lang, name: NAMES[lang], title: g.title, subtitle: g.subtitle, chapters: g.sections.length, version: g.version, edition: g.edition };
  }));
});

router.get('/guide/img/:lang/:file', (req, res) => {
  const file = path.join(IMG_DIR, path.basename(req.params.lang), path.basename(req.params.file));
  if (!file.startsWith(IMG_DIR) || !fs.existsSync(file)) return res.status(404).end();
  res.set('Cache-Control', 'public, max-age=86400');
  res.sendFile(file);
});

router.get('/guide/:lang', optionalAuth, (req, res) => {
  const g = edition(req);
  const sections = g.sections.map((s) => ({
    ...s,
    imageUrl: s.image && fs.existsSync(path.join(IMG_DIR, g.lang, `${s.image}.jpg`)) ? `/api/guide/img/${g.lang}/${s.image}.jpg` : null,
  }));
  personal(res).json({ ...g, sections, languageName: NAMES[g.lang] });
});

router.get('/guide/:lang/pdf', optionalAuth, ah(async (req, res) => {
  const g = edition(req);
  const pdf = await guidePdf(g, NAMES[g.lang]);
  const name = `PSF-Ngoma-User-Guide-${g.lang.toUpperCase()}-${g.edition.file}.pdf`;
  personal(res);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `${req.query.download ? 'attachment' : 'inline'}; filename="${name}"`);
  res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');
  res.setHeader('Content-Length', pdf.length);
  res.send(pdf);
}));

module.exports = router;
