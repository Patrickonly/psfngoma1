// Seeds the first admin (from .env) and — in development — realistic demo data for every module.
//   npm run db:seed          (demo data is added only once; use npm run db:reset to start over)
const bcrypt = require('bcryptjs');
const env = require('../config/env');
const db = require('../config/db');
const { query, one } = db;
const { receiptNumber, complaintNumber } = require('../utils/helpers');
const { invoiceNumber } = require('../services/invoices');
const { issueCertificate } = require('../services/certificates');

const PW = 'Demo@2026';
const Y = new Date().getFullYear();
let rseed = 7;
const rnd = () => ((rseed = (rseed * 16807) % 2147483647) / 2147483647);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const pad = (n) => String(n).padStart(2, '0');
const dt = (y, m, d, h = 10, mi = 0) => `${y}-${pad(m)}-${pad(d)} ${pad(h)}:${pad(mi)}:00`;
const daysFromNow = (d, h = 9) => { const x = new Date(Date.now() + d * 86400000); return dt(x.getFullYear(), x.getMonth() + 1, x.getDate(), h); };

async function upsertUser(u, hash) {
  const existing = await one('SELECT id FROM users WHERE email = ? OR (phone IS NOT NULL AND phone = ?)', [u.email, u.phone || '']);
  if (existing) {
    await query('UPDATE users SET full_name=?, email=?, password_hash=?, role=?, district_id=?, language=?, is_active=1 WHERE id=?',
      [u.full_name, u.email, hash, u.role, u.district_id || null, u.language || 'en', existing.id]);
    return existing.id;
  }
  const r = await query('INSERT INTO users (full_name,email,phone,password_hash,role,district_id,language,last_login_at,created_at) VALUES (?,?,?,?,?,?,?,?,?)',
    [u.full_name, u.email, u.phone || null, hash, u.role, u.district_id || null, u.language || 'en', u.last_login || null, u.created || dt(Y - 1, 11, 20)]);
  return r.insertId;
}

async function ensureAdmin() {
  const a = env.isProd ? env.admin : (env.devAdmin.email ? env.devAdmin : env.admin);
  if (!a.email || !a.password) throw new Error('ADMIN_EMAIL / ADMIN_PASSWORD missing in .env');
  const ex = await one('SELECT id FROM users WHERE email = ?', [a.email.toLowerCase()]);
  if (ex) return ex.id;
  return upsertUser({ full_name: a.name || 'System Administrator', email: a.email.toLowerCase(), role: 'admin', language: 'en' }, await bcrypt.hash(a.password, 12));
}

async function seed({ quiet = false } = {}) {
  const log = (...x) => !quiet && console.log(...x);
  // ---------------------------------------------------------------- admin
  const a = env.isProd ? env.admin : (env.devAdmin.email ? env.devAdmin : env.admin);
  if (!a.email || !a.password) throw new Error('ADMIN_EMAIL / ADMIN_PASSWORD missing in .env');
  const adminId = await upsertUser({ full_name: a.name || 'System Administrator', email: a.email.toLowerCase(), role: 'admin', language: 'en' }, await bcrypt.hash(a.password, 12));
  log(`✔ Admin ready: ${a.email}`);
  if (env.isProd) return;

  await query('UPDATE users SET email=? WHERE phone=? AND role=?', ['yumvagusenga2000@gmail.com', '+250788100001', 'president']);
  await query('UPDATE users SET email=? WHERE phone=? AND role=?', ['info@futureinnovatech.rw', '+250788100005', 'business_owner']);
  if (await one('SELECT id FROM users WHERE phone = ? AND role = ?', ['+250788100005', 'business_owner']) && await one('SELECT id FROM businesses LIMIT 1')) {
    log('ℹ Demo data already present — skipping (run npm run db:reset for a clean database).');
    return;
  }
  const hash = await bcrypt.hash(PW, 12);
  const D = Object.fromEntries((await query('SELECT id, name, province_id FROM districts')).map((d) => [d.name, d]));

  // ---------------------------------------------------------------- staff
  const staff = {
    president: await upsertUser({ full_name: 'Jean Bosco Mugabo', email: 'yumvagusenga2000@gmail.com', phone: '+250788100001', role: 'president', language: 'en', last_login: daysFromNow(-1) }, hash),
    vp1: await upsertUser({ full_name: 'Aline Uwase', email: 'vp1@psf.demo', phone: '+250788100002', role: 'vice_president', language: 'fr' }, hash),
    vp2: await upsertUser({ full_name: 'Didier Habineza', email: 'vp2@psf.demo', phone: '+250788100006', role: 'vice_president', language: 'rw' }, hash),
    coordinator: await upsertUser({ full_name: 'Eric Niyonzima', email: 'coordinator@psf.demo', phone: '+250788100003', role: 'coordinator', language: 'en', last_login: daysFromNow(0) }, hash),
    ngoma: await upsertUser({ full_name: 'Claudine Mukamana', email: 'district.ngoma@psf.demo', phone: '+250788100004', role: 'district_officer', district_id: D.Ngoma.id, language: 'rw' }, hash),
  };

  // ---------------------------------------------------------------- owners
  const ownerDefs = [
    ['Patrick Habimana', 'info@futureinnovatech.rw', '+250788100005', 'rw'],
    ['Grace Mukeshimana', 'grace@psf.demo', '+250788200011', 'en'],
    ['Emmanuel Ndayisaba', 'emmanuel@psf.demo', '+250732200012', 'rw'],
    ['Solange Uwimana', 'solange@psf.demo', '+250788200013', 'fr'],
    ['Jean Paul Kayitare', 'jeanpaul@psf.demo', '+250728200014', 'rw'],
    ['Diane Ingabire', 'diane@psf.demo', '+250788200015', 'en'],
    ['Innocent Mugisha', 'innocent@psf.demo', '+250738200016', 'rw'],
    ['Chantal Nyirahabimana', 'chantal@psf.demo', '+250788200017', 'fr'],
    ['Samuel Rwigema', 'samuel@psf.demo', '+250788200018', 'en'],
    ['Josiane Umutoni', 'josiane@psf.demo', '+250722200019', 'rw'],
    ['Fabrice Niyitegeka', 'fabrice@psf.demo', '+250788200020', 'en'],
    ['Esther Mukamurenzi', 'esther@psf.demo', '+250788200021', 'rw'],
  ];
  const owners = [];
  for (const [n, e, p, l] of ownerDefs) owners.push({ id: await upsertUser({ full_name: n, email: e, phone: p, role: 'business_owner', language: l, last_login: daysFromNow(-Math.floor(rnd() * 20)) }, hash), name: n, phone: p });

  // ---------------------------------------------------------------- businesses
  // [owner, name, cat, activity, level, district, sector, cell, village, status, paidRatioThisYear, rdb]
  const bizDefs = [
    [0, "Farmer's Agro Supplies Ltd", 1, 'Agro-veterinary inputs retail & wholesale', 3, 'Ngoma', 'Kibungo', 'Cyasemakamba', 'Gisenga', 'approved', 0.5],
    [0, 'Sake Fresh Vegetables', 1, 'Vegetable farming & sales', 1, 'Ngoma', 'Sake', 'Kibonde', 'Rwimpongo', 'pending', 0],
    [1, 'Inzozi Tech Solutions Ltd', 7, 'Software development & IT support', 5, 'Ngoma', 'Kibungo', 'Mahango', 'Rond Point', 'approved', 1],
    [2, 'Ubumwe Construction Co.', 4, 'Building construction & renovation', 6, 'Ngoma', 'Remera', 'Kinunga', 'Ubumwe', 'approved', 0.25],
    [3, 'Café Ikawa Nziza Kibungo', 6, 'Coffee shop & catering', 2, 'Ngoma', 'Kibungo', 'Karenge', 'Isangano', 'approved', 1],
    [4, 'Ngoma Express Transport', 5, 'Passenger & cargo transport', 4, 'Ngoma', 'Kazo', 'Kinyonzo', 'Umuganda', 'approved', 0],
    [5, 'Ingabire Fashion House', 11, 'Tailoring & Made-in-Rwanda garments', 2, 'Ngoma', 'Kibungo', 'Gahima', 'Amahoro', 'approved', 0.6],
    [6, 'Mugesera Lakeside Lodge', 6, 'Hotel & tourism services', 7, 'Ngoma', 'Mugesera', 'Akabungo', 'Nyange', 'approved', 1],
    [7, 'Kibungo Pharmacy Plus', 9, 'Retail pharmacy', 3, 'Ngoma', 'Kibungo', 'Gatonde', 'Ubumwe', 'approved', 0.75],
    [8, 'Ngoma Fresh Dairy Ltd', 3, 'Milk processing & distribution', 5, 'Ngoma', 'Rukira', 'Nyaruvumu', 'Rwinzovu', 'approved', 0.4],
    [9, 'Zaza Maize Millers', 1, 'Maize milling', 4, 'Ngoma', 'Zaza', 'Ruhinga', 'Zaza', 'approved', 1],
    [10, 'BrightPath Training Centre', 10, 'Vocational & ICT training', 2, 'Ngoma', 'Remera', 'Rujambara', 'Kabgayi', 'approved', 0],
    [11, 'Rukumberi Hardware Store', 2, 'Construction materials retail', 3, 'Ngoma', 'Rukumberi', 'Rubago', 'Nyarusange', 'approved', 1],
    [1, 'Inzozi Digital Marketing', 7, 'Digital marketing agency', 1, 'Ngoma', 'Kibungo', 'Cyasemakamba', 'Amajyambere', 'needs_correction', 0],
    [3, 'Ikawa Export Partners', 1, 'Coffee export', 6, 'Ngoma', 'Karembo', 'Nyamagana', 'Cyimana', 'pending', 0],
    [6, 'Mugesera Boat Tours', 6, 'Boat tours (duplicate registration)', 2, 'Ngoma', 'Mugesera', 'Akabungo', 'Kivu', 'rejected', 0],
  ];
  const levels = Object.fromEntries((await query('SELECT level, amount FROM contribution_levels')).map((l) => [l.level, l.amount]));
  const businesses = [];
  for (const [oi, name, cat, act, lvl, dist, sec, cell, vil, status, ratio] of bizDefs) {
    const o = owners[oi];
    const created = dt(Y - (status === 'approved' && rnd() > 0.4 ? 1 : 0), 1 + Math.floor(rnd() * 3), 2 + Math.floor(rnd() * 25));
    const note = status === 'needs_correction' ? 'The RDB certificate image is blurred. Please upload a clear PDF copy.' : status === 'rejected' ? 'Duplicate of an existing registration (Lake Kivu Tours Ltd).' : null;
    const r = await query(`INSERT INTO businesses (owner_id,name,representative_name,category_id,activity,phone,email,level,province_id,district_id,sector,cell,village,
      rdb_reg_number,status,review_note,reviewed_by,reviewed_at,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [o.id, name, o.name, cat, act, o.phone, ownerDefs[oi][1], lvl, D[dist].province_id, D[dist].id, sec, cell, vil, String(100000000 + Math.floor(rnd() * 899999999)),
      status, note, status === 'pending' ? null : staff.coordinator, status === 'pending' ? null : created, created]);
    if (status !== 'pending') await query('INSERT INTO business_reviews (business_id, reviewer_id, decision, note, created_at) VALUES (?,?,?,?,?)', [r.insertId, staff.coordinator, status, note, created]);
    businesses.push({ id: r.insertId, owner: o, name, lvl, status, ratio, dist });
  }

  // ---------------------------------------------------------------- contributions + payments
  const methods = ['MTN_MOMO_RWA', 'MTN_MOMO_RWA', 'MTN_MOMO_RWA', 'AIRTEL_MONEY_RWA', 'card'];
  let payN = 0;
  async function addPayment(b, cId, year, amount, status, when) {
    payN++;
    const method = pick(methods);
    const ref = `PSF-${when.slice(0, 10).replace(/-/g, '')}-${(0xA00000 + payN * 7919).toString(16).toUpperCase().slice(-6)}`;
    const phone = method === 'card' ? null : method === 'AIRTEL_MONEY_RWA' ? '+25073' + String(1000000 + payN).slice(-7) : b.owner.phone;
    const r = await query(`INSERT INTO payments (reference_id, contribution_id, business_id, user_id, amount, method, payer_phone, status, provider_txn_id,
      confirmation_source, confirmed_at, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    [ref, cId, b.id, b.owner.id, amount, method, phone, status, status === 'success' ? `TXN-${880000 + payN * 13}` : null,
      status === 'success' ? pick(['callback', 'callback', 'status_check']) : null, status === 'success' ? when : null, when]);
    if (status === 'success') await query('UPDATE payments SET receipt_number = ? WHERE id = ?', [receiptNumber(r.insertId).replace(/\d{4}-/, `${year}-`), r.insertId]);
    await query('INSERT INTO payment_status_logs (payment_id, old_status, new_status, source, created_at) VALUES (?,NULL,?,?,?), (?,?,?,?,?)',
      [r.insertId, 'pending', 'initiate', when, r.insertId, 'pending', status, status === 'success' ? 'callback' : 'callback', when]);
  }
  for (const b of businesses.filter((x) => x.status === 'approved')) {
    const due = levels[b.lvl];
    for (const year of [Y - 1, Y]) {
      const ratio = year === Y ? b.ratio : (rnd() > 0.2 ? 1 : 0.5);
      const paid = Math.round((due * ratio) / 100) * 100;
      const st = paid <= 0 ? 'unpaid' : paid >= due ? 'paid' : 'partial';
      const r = await query(`INSERT INTO contributions (business_id, year, level, amount_due, amount_paid, status, invoice_sent_at, last_reminder_at, reminder_count, created_at)
        VALUES (?,?,?,?,?,?,?,?,?,?)`, [b.id, year, b.lvl, due, paid, st, dt(year, 1, 3), st !== 'paid' && year === Y ? dt(Y, 5, 20) : null, st !== 'paid' && year === Y ? 3 : 0, dt(year, 1, 2)]);
      await query('UPDATE contributions SET invoice_number = ? WHERE id = ?', [invoiceNumber(r.insertId, year), r.insertId]);
      // split paid amount into 1–3 confirmed payments between January and May
      let left = paid; const parts = paid >= due && rnd() > 0.5 ? 1 : Math.min(3, Math.max(1, Math.ceil(paid / (due / 2))));
      for (let i = 0; i < parts && left > 0; i++) {
        const amt = i === parts - 1 ? left : Math.round(left / (parts - i) / 100) * 100;
        await addPayment(b, r.insertId, year, amt, 'success', dt(year, 1 + Math.min(4, i * 2 + Math.floor(rnd() * 2)), 3 + Math.floor(rnd() * 24), 8 + Math.floor(rnd() * 10), Math.floor(rnd() * 59)));
        left -= amt;
      }
      if (year === Y && st !== 'paid' && rnd() > 0.5) await addPayment(b, r.insertId, year, Math.min(due - paid, 5000), 'failed', dt(Y, 4, 10 + Math.floor(rnd() * 15), 14));
    }
  }

  // ---------------------------------------------------------------- announcements
  const ann = [
    ['deadline', staff.president, 1, null, 'PSF annual contributions: January–May', 'Annual PSF membership contributions can be paid in full or in parts from January to May via MTN MoMo, Airtel Money or card on PSF Ngoma. Receipts are issued automatically after confirmation.',
      { rw: ['Imisanzu ya PSF: Mutarama–Gicurasi', "Imisanzu y'abanyamuryango ba PSF yishyurwa yose cyangwa mu byiciro kuva Mutarama kugeza Gicurasi hakoreshejwe MTN MoMo, Airtel Money cyangwa ikarita kuri PSF Ngoma."],
        fr: ['Cotisations PSF : janvier–mai', 'Les cotisations annuelles PSF peuvent être payées en totalité ou en plusieurs fois de janvier à mai via MTN MoMo, Airtel Money ou carte sur PSF Ngoma.'] }],
    ['exhibition', staff.coordinator, 0, null, 'Rwanda International Trade Fair — exhibitor registration open', 'PSF members can book subsidised exhibition booths. Fully paid members get priority. Register under Opportunities.',
      { rw: ['Imurikagurisha Mpuzamahanga — kwiyandikisha birafunguye', "Abanyamuryango ba PSF bashobora kwiyandikisha ku myanya y'imurikagurisha ku giciro cyoroheje."], fr: ['Foire internationale du Rwanda — inscriptions ouvertes', 'Les membres PSF peuvent réserver un stand subventionné.'] }],
    ['training', staff.coordinator, 0, null, 'New training: Digital Bookkeeping & Tax Readiness', 'A two-day hands-on training on digital sales records and preparing accurate business reports. Seats are limited — register under Trainings.', null],
    ['meeting', staff.ngoma, 0, 'Ngoma', 'Ngoma business owners quarterly meeting', 'All Ngoma business owners are invited to the quarterly meeting with district leadership on market access and infrastructure.',
      { rw: ["Inama y'igihembwe ya ba nyir'ubucuruzi bo muri Ngoma", "Ba nyir'ubucuruzi bose bo muri Ngoma baratumiwe mu nama y'igihembwe n'ubuyobozi bw'akarere."] }],
    ['update', staff.president, 0, null, 'PSF Ngoma is live', 'Welcome to PSF Ngoma — register your business, pay contributions, receive trusted blockchain-secured certificates and stay informed in Kinyarwanda, English or French.', null],
  ];
  for (const [i, [cat, author, pin, dist, title, body, tr]] of ann.entries()) {
    const i18n = tr ? Object.fromEntries(Object.entries(tr).map(([k, [t, b]]) => [k, { title: t, body: b }])) : null;
    await query('INSERT INTO announcements (author_id, category, title, body, i18n, district_id, is_pinned, created_at) VALUES (?,?,?,?,?,?,?,?)',
      [author, cat, title, body, i18n ? JSON.stringify(i18n) : null, dist ? D[dist].id : null, pin, daysFromNow(-(i * 4 + 1))]);
  }

  // ---------------------------------------------------------------- events
  const events = [
    ['meeting', 'Ngoma business owners quarterly meeting', 'Market access, roads and electricity for SMEs in Eastern Province.', 'Ngoma District Hall, Kibungo', 'Ngoma', daysFromNow(1, 10)],
    ['exhibition', 'Rwanda International Trade Fair', 'Annual trade fair — subsidised PSF member booths.', 'Gikondo Expo Grounds, Kigali', null, daysFromNow(21, 9)],
    ['meeting', 'PSF Ngoma General Assembly', 'Annual general assembly: reports, contributions and advocacy priorities.', 'Ngoma District Hall, Kibungo', null, daysFromNow(-30, 9)],
  ];
  const eventIds = [];
  for (const [type, title, desc, venue, dist, at] of events) {
    const r = await query('INSERT INTO events (type,title,description,venue,district_id,starts_at,created_by) VALUES (?,?,?,?,?,?,?)', [type, title, desc, venue, dist ? D[dist].id : null, at, staff.coordinator]);
    eventIds.push(r.insertId);
  }
  for (const o of owners.slice(0, 8)) {
    await query('INSERT IGNORE INTO event_attendance (event_id, user_id, status) VALUES (?,?,?)', [eventIds[2], o.id, rnd() > 0.25 ? 'attended' : 'absent']);
    if (rnd() > 0.4) await query('INSERT IGNORE INTO event_attendance (event_id, user_id) VALUES (?,?)', [eventIds[1], o.id]);
  }
  await query('INSERT IGNORE INTO event_attendance (event_id, user_id) VALUES (?,?)', [eventIds[0], owners[0].id]);

  // ---------------------------------------------------------------- trainings + certificates
  const trainings = [
    ['Digital Bookkeeping for SMEs', 'Keep digital sales, stock and expense records and produce simple monthly reports.', 'Private Sector Federation (PSF)', 'in_person', 'Ngoma District Hall, Kibungo', 'Ngoma', daysFromNow(-40), 40, 'completed'],
    ['Export Readiness & Quality Standards', 'Understand RSB standards, certification and documents needed to export.', 'PSF & Rwanda Standards Board', 'hybrid', 'PSF Ngoma office, Kibungo', 'Ngoma', daysFromNow(-75), 80, 'completed'],
    ['Customer Service Excellence', 'Practical customer-care skills for hospitality and retail businesses.', 'Private Sector Federation (PSF)', 'online', 'Online (Zoom)', null, daysFromNow(1, 14), 100, 'open'],
    ['Access to Finance for SMEs', 'Preparing bankable business plans and working with banks and SACCOs.', 'PSF & BDF', 'in_person', 'Kibungo Business Centre', 'Ngoma', daysFromNow(12), 60, 'open'],
  ];
  const trainingIds = [];
  for (const [title, desc, prov, mode, venue, dist, at, cap, status] of trainings) {
    const r = await query('INSERT INTO trainings (title,description,provider,mode,venue,district_id,starts_at,capacity,status,created_by) VALUES (?,?,?,?,?,?,?,?,?,?)',
      [title, desc, prov, mode, venue, dist ? D[dist].id : null, at, cap, status, staff.coordinator]);
    trainingIds.push(r.insertId);
  }
  const completed = [[0, [0, 1, 3, 5, 8, 11]], [1, [0, 2, 6, 9]]];
  const toIssue = [];
  for (const [ti, idxs] of completed) for (const [k, oi] of idxs.entries()) {
    const st = k < idxs.length - 1 ? 'completed' : 'absent';
    const r = await query('INSERT INTO training_registrations (training_id, user_id, status, completed_at, confirmed_by) VALUES (?,?,?,?,?)',
      [trainingIds[ti], owners[oi].id, st, st === 'completed' ? (ti === 0 ? daysFromNow(-39) : daysFromNow(-74)) : null, staff.coordinator]);
    if (st === 'completed') toIssue.push(r.insertId);
  }
  for (const o of owners.slice(0, 7)) await query('INSERT IGNORE INTO training_registrations (training_id, user_id) VALUES (?,?)', [trainingIds[2], o.id]);
  for (const o of owners.slice(3, 9)) await query('INSERT IGNORE INTO training_registrations (training_id, user_id) VALUES (?,?)', [trainingIds[3], o.id]);
  let anchored = 0;
  for (const regId of toIssue) { const c = await issueCertificate(regId, staff.coordinator, { notify: false }); if (c.chain_status === 'anchored') anchored++; }
  log(`✔ ${toIssue.length} certificates issued (${anchored} anchored on blockchain${anchored < toIssue.length ? ' — the rest anchor automatically when the chain is running' : ''})`);

  // ---------------------------------------------------------------- discussions
  const disc = [
    [1, 'challenge', 'Delays in getting electricity connection for new workshops', 'Several of us in Eastern Province wait months for a three-phase connection. Can PSF raise this with REG?', 1,
      [[4, 'Same in Rukumberi — we waited 4 months.', 0], [staff.coordinator, 'Thank you. PSF has added this to the next advocacy meeting with REG and MININFRA. We will share feedback here.', 1]]],
    [2, 'idea', 'Shared cold-storage hubs for farmers and dairies', 'A cooperative model for cold rooms in each district would reduce post-harvest losses. Who is interested?', 0,
      [[8, 'Kigali Fresh Dairy is interested — we can share technical know-how.', 0], [0, 'Strongly support this for Ngoma vegetable farmers.', 0]]],
    [5, 'suggestion', 'Add Made-in-Rwanda fair twice a year', 'Small tailors benefit a lot from the expo. A second fair mid-year would help sales.', 0, [[staff.vp1, 'Good suggestion — we are discussing a mid-year edition with partners.', 1]]],
    [3, 'advocacy', 'Simplify trading licence renewal for small cafés', 'The renewal process requires several visits. A single online step would save time.', 1, []],
  ];
  for (const [i, [author, cat, title, body, flag, replies]] of disc.entries()) {
    const aId = typeof author === 'number' && author < 100 ? owners[author].id : author;
    const r = await query('INSERT INTO discussions (author_id,title,body,category,flagged_for_advocacy,created_at) VALUES (?,?,?,?,?,?)', [aId, title, body, cat, flag, daysFromNow(-(i * 5 + 3))]);
    for (const [j, [who, text, official]] of replies.entries()) {
      const wid = official ? who : owners[who].id;
      await query('INSERT INTO discussion_replies (discussion_id,author_id,body,is_official,created_at) VALUES (?,?,?,?,?)', [r.insertId, wid, text, official, daysFromNow(-(i * 5 + 2 - j * 0.3))]);
    }
  }

  // ---------------------------------------------------------------- complaints
  const cmps = [
    [0, 0, 'contribution', 'Payment deducted but not shown', 'I paid 5,000 RWF by MoMo but the contribution page still showed the old balance for a few minutes.', 'resolved', 'Payment was confirmed by the provider and credited. Thank you for your patience.'],
    [2, 3, 'infrastructure', 'Road access to construction site', 'Heavy trucks cannot reach our site in Remera during rainy season.', 'in_progress', null],
    [3, 4, 'market_access', 'Access to hotel supply tenders', 'Small cafés cannot meet tender requirements for hotel supply contracts.', 'under_review', null],
    [4, 5, 'policy', 'Fuel price impact on transport fares', 'We need guidance on adjusting fares after fuel price changes.', 'rejected', 'Fare regulation is outside PSF authority; referred to RURA.'],
    [7, 8, 'service', 'Request for training in Kibungo', 'Please organise a pharmacy management training in Kibungo.', 'submitted', null],
    [0, 0, 'service', 'Update business level', 'Our turnover grew; we want to move from level 3 to level 4 next year.', 'under_review', null],
  ];
  for (const [i, [oi, bi, cat, subj, desc, status, note]] of cmps.entries()) {
    const created = daysFromNow(-(i * 6 + 2));
    const r = await query(`INSERT INTO complaints (tracking_number,user_id,business_id,category,subject,description,status,assigned_to,resolution_note,referred_to,created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`, [`TMP-${i}`, owners[oi].id, businesses[bi].id, cat, subj, desc, status, staff.coordinator, note, status === 'rejected' ? 'RURA' : null, created]);
    await query('UPDATE complaints SET tracking_number = ? WHERE id = ?', [complaintNumber(r.insertId), r.insertId]);
    const flow = ['submitted', 'under_review', 'in_progress', 'resolved'];
    const steps = status === 'rejected' ? ['submitted', 'under_review', 'rejected'] : flow.slice(0, flow.indexOf(status) + 1);
    for (const [k, s] of steps.entries())
      await query('INSERT INTO complaint_updates (complaint_id, actor_id, status, note, created_at) VALUES (?,?,?,?,?)',
        [r.insertId, k === 0 ? owners[oi].id : staff.coordinator, s, k === 0 ? 'Complaint submitted' : s === status ? note : null, created]);
  }

  // ---------------------------------------------------------------- opportunities
  const opps = [
    ['exhibition', 'Rwanda International Trade Fair — exhibitor booths', 'Subsidised booths for PSF members at the annual trade fair in Gikondo.', 'Approved PSF member with fully paid contribution', 'PSF', 30],
    ['tender', 'Supply of agricultural inputs — Eastern Province', 'District tender for supply of certified seeds and fertilisers to cooperatives.', 'RDB certificate, tax clearance, 2 years experience', 'Ngoma District', 14],
    ['partnership', 'Made-in-Rwanda retail partnership', 'Supermarket chain seeking local suppliers of packaged foods and garments.', 'Consistent quality, RSB S-Mark preferred', 'Kibungo Retail Group', 45],
    ['investment', 'SME growth fund — call for applications', 'Matching grants and low-interest loans for agro-processing and manufacturing SMEs.', 'Business plan, 1 year of financial records', 'Business Development Fund', 60],
    ['market', 'Export market linkage: coffee & tea buyers', 'B2B matchmaking with regional coffee and tea buyers.', 'Export licence or intent to export', 'PSF Chamber of Agriculture', -5],
  ];
  for (const [type, title, desc, reqs, org, days] of opps) {
    const r = await query('INSERT INTO opportunities (type,title,description,requirements,organization,deadline,posted_by,created_at) VALUES (?,?,?,?,?,?,?,?)',
      [type, title, desc, reqs, org, daysFromNow(days).slice(0, 10), staff.coordinator, daysFromNow(-10)]);
    for (const o of owners) if (rnd() > 0.6) await query('INSERT IGNORE INTO opportunity_interests (opportunity_id, user_id) VALUES (?,?)', [r.insertId, o.id]);
  }

  // ---------------------------------------------------------------- notifications for demo owner
  const notes = [
    ['payment_confirmed', 'Ubwishyu bwemejwe', "PSF: Twakiriye 10,000 RWF bya Farmer's Agro Supplies Ltd. Hasigaye: 10,000 RWF. Murakoze!", '/app/contributions', 3],
    ['contribution_reminder', 'Kwibutsa umusanzu', "PSF irabibutsa: Farmer's Agro Supplies Ltd isigaje kwishyura 10,000 RWF. Itariki ntarengwa: 31 Gicurasi.", '/app/contributions', 1],
    ['certificate_issued', 'Icyemezo cyatanzwe', 'Icyemezo cyanyu cy\'amahugurwa "Digital Bookkeeping for SMEs" kiraboneka.', '/app/certificates', 2],
    ['training_reminder', 'Amahugurwa ni ejo', 'PSF irabibutsa: "Customer Service Excellence" azatangira ejo saa 14:00.', '/app/trainings', 0],
    ['announcement', 'Imisanzu ya PSF: Mutarama–Gicurasi', 'Imisanzu yishyurwa yose cyangwa mu byiciro.', '/app/announcements', 5],
  ];
  for (const [type, title, body, link, ago] of notes)
    await query('INSERT INTO notifications (user_id,type,title,body,link,is_read,created_at) VALUES (?,?,?,?,?,?,?)', [owners[0].id, type, title, body, link, ago > 2 ? 1 : 0, daysFromNow(-ago, 11)]);
  for (const sid of [staff.coordinator, staff.president])
    await query('INSERT INTO notifications (user_id,type,title,body,link,created_at) VALUES (?,?,?,?,?,?)', [sid, 'review', '2 businesses awaiting review', 'Sake Fresh Vegetables and Ikawa Export Partners submitted RDB certificates.', '/app/businesses?status=pending', daysFromNow(0, 8)]);

  // ---------------------------------------------------------------- audit trail samples
  const audits = [[staff.coordinator, 'business.approved', 'business', businesses[2].id], [staff.coordinator, 'business.needs_correction', 'business', businesses[13].id],
    [staff.president, 'announcement.publish', 'announcement', 1], [adminId, 'user.create', 'user', staff.ngoma], [staff.coordinator, 'training.create', 'training', trainingIds[3]]];
  for (const [i, [u, act, ent, id]] of audits.entries())
    await query('INSERT INTO audit_logs (user_id, action, entity, entity_id, ip_address, created_at) VALUES (?,?,?,?,?,?)', [u, act, ent, String(id), '127.0.0.1', daysFromNow(-(i + 1))]);

  log(`✔ Demo data: ${owners.length} owners · ${businesses.length} businesses · ${payN} payments · ${trainings.length} trainings · ${disc.length} discussions · ${cmps.length} complaints`);
  log(`  Demo logins — password for all: ${PW}  (yumvagusenga2000@gmail.com, coordinator@psf.demo, info@futureinnovatech.rw …)`);
}

module.exports = { seed, ensureAdmin, DEMO_PASSWORD: PW };

// CLI: npm run db:seed
if (require.main === module) {
  require('../services/bootstrap').initDatabase({ seed: false, quiet: true })
    .then(() => seed())
    .catch((e) => { console.error('✖ Seed failed:', e.message || e); process.exitCode = 1; })
    .finally(() => setTimeout(() => db.end(), 1500));
}
