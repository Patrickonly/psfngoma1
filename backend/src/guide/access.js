/**
 * Who sees what in the user guide — mirrors the real API permissions
 * (see utils/helpers.js ROLES/LEADERS/STAFF and the authorize() calls in routes/).
 *
 * Each rule: roles (chapter visible to) + optional per-item filters by index:
 *   steps / bullets / rows / faq : { index: [roles] }   (items not listed are visible to everyone who sees the chapter)
 *   warn / tips / image          : [roles]
 *   title                        : { role: { en, rw, fr } }  edition-specific chapter title
 * "guest" = a visitor who is not signed in.
 */
const OWNER = 'business_owner';
const LEAD = ['president', 'vice_president', 'coordinator'];
const STAFF = [...LEAD, 'district_officer', 'admin'];
const ISSUERS = [...LEAD, 'admin'];
const MANAGERS = ['admin', 'president', 'coordinator']; // users, messages, activity logs
const SIGNED_IN = [OWNER, ...STAFF];
const EVERYONE = ['guest', ...SIGNED_IN];
const ROLE_ORDER = ['guest', OWNER, 'president', 'vice_president', 'coordinator', 'district_officer', 'admin'];

const ACCESS = {
  welcome: { roles: EVERYONE },
  'getting-started': { roles: EVERYONE },
  account: { roles: EVERYONE, steps: { 0: ['guest', OWNER], 1: ['guest', OWNER] }, image: ['guest', OWNER] },
  dashboard: { roles: [OWNER] },
  business: { roles: [OWNER] },
  contributions: { roles: [OWNER] },
  documents: { roles: [OWNER] },
  announcements: { roles: SIGNED_IN, steps: { 1: [OWNER] } },
  trainings: { roles: [OWNER] },
  verify: { roles: EVERYONE },
  engage: { roles: [OWNER] },
  settings: { roles: SIGNED_IN },
  // Staff: the roles table shows every role to managers, otherwise only the reader's own role
  'staff-roles': { roles: STAFF, rows: { 0: [...MANAGERS, 'president'], 1: [...MANAGERS, 'vice_president'], 2: MANAGERS, 3: [...MANAGERS, 'district_officer'], 4: MANAGERS } },
  'staff-review': { roles: LEAD }, // POST /businesses/:id/review → LEADERS
  'staff-payments': {
    roles: STAFF,
    steps: { 1: ISSUERS, 2: ['coordinator', 'president'] }, // /payments/:ref/check → LEADERS+admin · /reconcile → coordinator, president
    warn: ['coordinator', 'president'],
  },
  'staff-communication': {
    roles: STAFF, // announcements + events → PUBLISHERS (all staff)
    steps: { 2: ISSUERS, 3: ISSUERS, 4: ISSUERS, 5: ISSUERS }, // trainings, attendance, certificates → ISSUERS
    title: { district_officer: { en: 'Announcements, meetings and exhibitions', rw: 'Amatangazo, inama n’imurikagurisha', fr: 'Annonces, réunions et expositions' } },
  },
  'staff-admin': {
    roles: STAFF,
    bullets: { 2: ['admin'], 3: MANAGERS, 4: MANAGERS }, // POST /admin/users → admin · messages & logs → managers
    title: {
      vice_president: { en: 'Complaints and reports', rw: 'Ibirego na raporo', fr: 'Plaintes et rapports' },
      district_officer: { en: 'Complaints and reports', rw: 'Ibirego na raporo', fr: 'Plaintes et rapports' },
    },
  },
  help: { roles: EVERYONE, faq: { 1: [OWNER], 2: [OWNER], 3: [OWNER] } },
};

const EDITIONS = {
  en: {
    label: 'Edition', chapters: 'chapters', signIn: 'Sign in',
    names: { guest: 'Public edition', business_owner: 'Business owner', president: 'President', vice_president: 'Vice President', coordinator: 'Coordinator', district_officer: 'District officer', admin: 'System administrator' },
    note: 'This edition contains only the chapters for the features your account can use.',
    guestNote: 'You are reading the public edition. Sign in to get the guide for your own role.',
  },
  rw: {
    label: 'Kigenewe', chapters: 'ibice', signIn: 'Injira',
    names: { guest: 'Rubanda', business_owner: 'Nyir’ubucuruzi', president: 'Perezida', vice_president: 'Visi Perezida', coordinator: 'Umuhuzabikorwa', district_officer: 'Ushinzwe akarere', admin: 'Umuyobozi wa sisitemu' },
    note: 'Iki gitabo kirimo gusa ibice bijyanye n’ibyo konti yawe yemerewe gukoresha.',
    guestNote: 'Urasoma igitabo kigenewe rubanda. Injira kugira ngo ubone igitabo kijyanye n’inshingano zawe.',
  },
  fr: {
    label: 'Édition', chapters: 'chapitres', signIn: 'Se connecter',
    names: { guest: 'Édition publique', business_owner: 'Propriétaire d’entreprise', president: 'Président(e)', vice_president: 'Vice-président(e)', coordinator: 'Coordinateur', district_officer: 'Agent de district', admin: 'Administrateur système' },
    note: 'Cette édition ne contient que les chapitres des fonctions accessibles à votre compte.',
    guestNote: 'Vous lisez l’édition publique. Connectez-vous pour obtenir le guide de votre rôle.',
  },
};
const FILE_SLUG = { guest: 'Public', business_owner: 'Business-Owner', president: 'President', vice_president: 'Vice-President', coordinator: 'Coordinator', district_officer: 'District-Officer', admin: 'Administrator' };

// Introduction per edition: members/visitors get the first part only; staff get a staff introduction
const INTRO_SPLIT = { en: ' A separate part', rw: ' Igice cyihariye', fr: ' Une partie distincte' };
const STAFF_INTRO = {
  en: 'This guide explains, step by step, how PSF Ngoma staff use the platform — following members, contributions and payments, communicating with members, handling complaints and producing reports — according to the permissions of your role.',
  rw: 'Iki gitabo gisobanura intambwe ku yindi uko abakozi ba PSF Ngoma bakoresha urubuga — gukurikirana abanyamuryango, imisanzu n’ubwishyu, itumanaho, ibirego na raporo — hakurikijwe uburenganzira bw’inshingano zawe.',
  fr: 'Ce guide explique pas à pas comment le personnel de PSF Ngoma utilise la plateforme — suivi des membres, des cotisations et des paiements, communication, plaintes et rapports — selon les autorisations de votre rôle.',
};

const keep = (rule, role) => (_, i) => !rule || !rule[i] || rule[i].includes(role);

/** Returns a copy of the guide containing only what `role` can use. */
function forRole(g, role) {
  const r = ROLE_ORDER.includes(role) ? role : 'guest';
  const sections = g.sections
    .filter((s) => (ACCESS[s.id]?.roles || EVERYONE).includes(r))
    .map((s) => {
      const a = ACCESS[s.id] || {};
      const out = { ...s };
      if (s.steps) out.steps = s.steps.filter(keep(a.steps, r));
      if (s.bullets) out.bullets = s.bullets.filter(keep(a.bullets, r));
      if (s.faq) out.faq = s.faq.filter(keep(a.faq, r));
      if (s.table) out.table = { ...s.table, rows: s.table.rows.filter(keep(a.rows, r)) };
      if (a.warn && !a.warn.includes(r)) delete out.warn;
      if (a.tips && !a.tips.includes(r)) delete out.tips;
      if (a.image && !a.image.includes(r)) delete out.image;
      if (a.title?.[r]?.[g.lang]) out.title = a.title[r][g.lang];
      return out;
    });
  const E = EDITIONS[g.lang] || EDITIONS.en;
  const intro = STAFF.includes(r) ? STAFF_INTRO[g.lang] || g.intro : g.intro.split(INTRO_SPLIT[g.lang] || '\u0000')[0];
  return { ...g, intro, sections, edition: { role: r, label: E.label, chapters: E.chapters, signIn: E.signIn, name: E.names[r], note: r === 'guest' ? E.guestNote : E.note, file: FILE_SLUG[r] } };
}

module.exports = { forRole, ACCESS, ROLE_ORDER };
