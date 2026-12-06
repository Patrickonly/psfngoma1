/**
 * Checks that every role gets only its own user-guide edition (web JSON + PDF).
 *   npm run test:guide        (API must be running)
 */
const env = require('../config/env');
const BASE = `http://localhost:${env.port || 4000}/api`;
const PW = 'Demo@2026';
const USERS = {
  guest: null,
  business_owner: ['info@futureinnovatech.rw', PW],
  president: ['yumvagusenga2000@gmail.com', PW],
  vice_president: ['vp1@psf.demo', PW],
  coordinator: ['coordinator@psf.demo', PW],
  district_officer: ['district.ngoma@psf.demo', PW],
  admin: [[env.devAdmin?.email, env.devAdmin?.password], [env.admin?.email, env.admin?.password]],
};
// Chapters a role must NOT receive
const FORBIDDEN = {
  guest: ['dashboard', 'business', 'contributions', 'documents', 'trainings', 'engage', 'settings', 'announcements', 'staff-'],
  business_owner: ['staff-'],
  district_officer: ['staff-review', 'dashboard', 'business', 'contributions'],
  admin: ['staff-review', 'dashboard', 'business', 'contributions'],
  president: ['dashboard', 'business'], vice_president: ['dashboard', 'business'], coordinator: ['dashboard', 'business'],
};

(async () => {
  let fail = 0;
  for (const [role, cred] of Object.entries(USERS)) {
    const headers = {};
    if (cred) {
      let j = {};
      for (const [identifier, password] of Array.isArray(cred[0]) ? cred : [cred]) {
        if (!identifier || !password || j.token) continue;
        const r = await fetch(`${BASE}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ identifier, password }) });
        j = await r.json();
      }
      if (!j.token) { console.log(`✖ ${role}: login failed`); fail++; continue; }
      headers.Authorization = `Bearer ${j.token}`;
    }
    for (const lang of ['rw', 'en', 'fr']) {
      const g = await (await fetch(`${BASE}/guide/${lang}`, { headers })).json();
      const ids = g.sections.map((s) => s.id);
      const bad = ids.filter((id) => FORBIDDEN[role].some((f) => id.startsWith(f)));
      const pdf = await fetch(`${BASE}/guide/${lang}/pdf`, { headers });
      const ok = g.edition.role === role && !bad.length && pdf.ok && (pdf.headers.get('content-type') || '').includes('pdf');
      if (!ok) fail++;
      if (lang === 'en' || !ok) console.log(`${ok ? '✔' : '✖'} ${role.padEnd(17)} ${lang}  ${String(ids.length).padStart(2)} chapters  ${g.edition.name}${bad.length ? '  LEAKED: ' + bad.join(',') : ''}`);
    }
  }
  console.log(fail ? `\n✖ ${fail} guide check(s) failed` : '\n✔ Every role receives only its own guide edition (web + PDF, rw/en/fr)');
  process.exit(fail ? 1 : 0);
})();
