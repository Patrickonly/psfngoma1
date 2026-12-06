/**
 * Role & permission self-test — logs in as every demo role and checks what each one may do.
 *   npm run test:permissions        (the API must be running on PORT, demo data loaded)
 */
const env = require('../config/env');
const B = `http://localhost:${env.port}/api`;
const PW = 'Demo@2026';
const ROLES = {
  president: 'yumvagusenga2000@gmail.com', vice_president: 'vp1@psf.demo', coordinator: 'coordinator@psf.demo',
  district_officer: 'district.ngoma@psf.demo', business_owner: 'info@futureinnovatech.rw', admin: null, anonymous: null,
};

async function req(method, path, token, body) {
  const r = await fetch(B + path, {
    method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null; try { data = await r.json(); } catch { /* binary */ }
  return { status: r.status, data };
}

const LEAD = ['president', 'vice_president', 'coordinator'];
const STAFF = [...LEAD, 'district_officer', 'admin'];
const MANAGERS = ['admin', 'president', 'coordinator'];
const LOGGED = [...STAFF, 'business_owner'];

(async () => {
  const tokens = {};
  for (const [role, email] of Object.entries(ROLES)) {
    if (role === 'anonymous') continue;
    const id = role === 'admin' ? (env.isProd ? env.admin.email : env.devAdmin.email || env.admin.email) : email;
    const pw = role === 'admin' ? (env.isProd ? env.admin.password : env.devAdmin.password || env.admin.password) : PW;
    const r = await req('POST', '/auth/login', null, { identifier: id, password: pw });
    if (r.status !== 200) { console.error(`✖ cannot log in as ${role} (${id}): ${r.data?.message}`); process.exit(1); }
    tokens[role] = r.data.token;
  }
  const otherBiz = (await req('GET', '/businesses?limit=100', tokens.coordinator)).data.data.find((b) => b.owner_email !== 'info@futureinnovatech.rw' && true);
  const pendingBiz = (await req('GET', '/businesses?status=pending&limit=50', tokens.coordinator)).data.data[0];

  // [label, method, path, allowedRoles, body?, okStatuses?]
  const checks = [
    ['Dashboard', 'GET', '/dashboard', LOGGED],
    ['Business list', 'GET', '/businesses', LOGGED],
    ['Contributions', 'GET', '/contributions', LOGGED],
    ['Payments', 'GET', '/payments', LOGGED],
    ['Announcements', 'GET', '/announcements', LOGGED],
    ['Events', 'GET', '/events', LOGGED],
    ['Discussions', 'GET', '/discussions', LOGGED],
    ['Complaints', 'GET', '/complaints', LOGGED],
    ['Trainings', 'GET', '/trainings', LOGGED],
    ['Certificates', 'GET', '/certificates', LOGGED],
    ['Opportunities', 'GET', '/opportunities', LOGGED],
    ['Notifications', 'GET', '/notifications', LOGGED],
    ['Search', 'GET', '/search?q=ka', LOGGED],
    ['Reports', 'GET', '/reports', STAFF],
    ['Blockchain status', 'GET', '/blockchain/status', STAFF],
    ['Users', 'GET', '/users', MANAGERS],
    ['Audit logs', 'GET', '/audit-logs', MANAGERS],
    ['Contact messages', 'GET', '/contact-messages', MANAGERS],
    ['Public stats (no login)', 'GET', '/public/stats', [...LOGGED, 'anonymous']],
    ['Meta (no login)', 'GET', '/meta', [...LOGGED, 'anonymous']],
    ['Send reminders', 'POST', '/contributions/reminders', STAFF],
    ['Publish announcement', 'POST', '/announcements', [...LEAD, 'district_officer', 'admin'], { title: 'Permission test', body: 'Automated check — safe to delete' }],
    ['Create training', 'POST', '/trainings', [...LEAD, 'admin'], { title: 'Permission test training', starts_at: '2027-01-15 09:00:00' }],
    ['Create user', 'POST', '/users', ['admin'], { full_name: 'Perm Test', email: `perm${Date.now()}@example.com`, role: 'coordinator', password: 'Strong@2026x' }],
    ['Review business', 'POST', `/businesses/${pendingBiz?.id || 0}/review`, LEAD, { decision: 'needs_correction', note: 'Permission test' }],
    ['Start payment', 'POST', '/payments/initiate', ['business_owner'], { business_id: 1, method: 'MTN_MOMO_RWA', amount: 100, phone: '0788100005' }, [201, 400, 502]],
    ['Owner reads another business', 'GET', `/businesses/${otherBiz?.id || 0}`, [...MANAGERS, 'vice_president', 'district_officer'], null, [200]],
  ];

  const roles = Object.keys(ROLES);
  let fail = 0;
  const rows = [];
  for (const [label, method, path, allowed, body, okStatuses] of checks) {
    const row = [label.padEnd(30)];
    for (const role of roles) {
      const r = await req(method, path, tokens[role], body);
      const shouldPass = allowed.includes(role);
      const passed = (okStatuses || [200, 201]).includes(r.status);
      const ok = shouldPass ? passed : [401, 403, 404].includes(r.status);
      if (!ok) { fail++; console.log(`  ✖ ${label} as ${role}: got ${r.status} ${r.data?.message || ''}`); }
      if (r.status >= 500 && !(okStatuses || []).includes(r.status)) { fail++; console.log(`  ✖ SERVER ERROR ${label} as ${role}: ${r.status} ${r.data?.message || ''}`); }
      row.push((ok ? (shouldPass ? '✔ ' : '⛔') : '✖ ') + String(r.status).padEnd(4));
    }
    rows.push(row.join(' '));
  }
  // Data scoping
  const dist = await req('GET', '/businesses?limit=100', tokens.district_officer);
  const scopedOk = dist.data.data.every((b) => b.district_name === 'Ngoma');
  const own = await req('GET', '/businesses?limit=100', tokens.business_owner);
  const ownOk = own.data.data.every((b) => b.owner_name === 'Patrick Habimana');
  if (!scopedOk) { fail++; console.log('  ✖ District officer sees businesses outside Ngoma'); }
  if (!ownOk) { fail++; console.log('  ✖ Business owner sees other owners’ businesses'); }

  console.log(`\n${'Check'.padEnd(30)} ${roles.map((r) => r.slice(0, 6).padEnd(6)).join(' ')}`);
  console.log(rows.join('\n'));
  console.log(`\nDistrict scoping: ${scopedOk ? '✔' : '✖'}   Owner scoping: ${ownOk ? '✔' : '✖'}`);
  console.log(fail ? `\n✖ ${fail} problem(s) found` : '\n✔ All permission checks passed (✔ allowed · ⛔ correctly blocked)');
  console.log('  (Start payment → 502 just means the LMBTech gateway is not reachable from this machine.)');
  // Clean up test records so demo data stays tidy
  const db = require('../config/db');
  await db.query("DELETE FROM notifications WHERE title LIKE 'Permission test%' OR title LIKE 'New training: Permission test%'");
  await db.query("DELETE FROM announcements WHERE title = 'Permission test'");
  await db.query("DELETE FROM trainings WHERE title = 'Permission test training'");
  await db.query("DELETE FROM users WHERE email LIKE 'perm%@example.com'");
  if (pendingBiz) {
    await db.query("UPDATE businesses SET status='pending', review_note=NULL, reviewed_by=NULL, reviewed_at=NULL WHERE id = ?", [pendingBiz.id]);
    await db.query("DELETE FROM business_reviews WHERE business_id = ? AND note = 'Permission test'", [pendingBiz.id]);
  }
  await db.query("DELETE FROM payment_status_logs WHERE payment_id IN (SELECT id FROM payments WHERE amount = 100 AND status <> 'success')");
  await db.query("DELETE FROM payments WHERE amount = 100 AND status <> 'success'");
  await db.end();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
