# psfngoma1 — PSF Ngoma: Private Sector Digital Platform (Ngoma District)

The platform connects **PSF, district authorities and business owners**. It covers:

- business registration with RDB certificate review
- annual PSF contributions, paid January–May in full or in parts, by **MTN MoMo, Airtel Money or card** (through LMBTech)
- a **PDF invoice and receipt emailed** with every bill and payment, plus **SMS confirmations and reminders**
- announcements, meetings and exhibitions, discussions, and complaints with tracking numbers
- trainings with **blockchain-secured certificates** (Polygon, no QR code)
- opportunities, reports and audit logs

It works in **Kinyarwanda, English and French**, has a **light and a dark theme**, and adapts to desktop and mobile.

```
psf-connect/
├── frontend/          React 19 + Vite 8 (JSX) + Tailwind + Bootstrap Icons + i18next  → http://localhost:3000
│   └── src/           pages, layouts, components, i18n (rw / en / fr), theme
└── backend/           Node.js + Express + MySQL + JWT/bcrypt + PDFKit + ethers.js   → http://localhost:4000/api
    ├── src/           routes, services (payments, SMS, email, invoices, reminders, blockchain)
    ├── database/      schema.sql (full schema; demo records are generated on startup)
    └── blockchain/    CertificateRegistry.sol + tests (Hardhat)
```

---

## 1. Quick start (about 3 minutes)

You need **Node.js 18+**. MySQL is optional for testing.

```bash
cd psf-connect
npm run setup        # installs everything (frontend + backend)
npm run dev          # starts the blockchain (8545), the API (4000) and the website (3000)
```
Open **http://localhost:3000**.

**The database creates itself.** Every time the API starts, it:
1. connects to the MySQL server in `backend/.env` (XAMPP/WAMP/MySQL 8 with default `root` and an empty password work as they are);
2. creates the `psf_connect` database and all tables if they are missing (it never deletes your data);
3. loads the **demo data** if the database is empty.

**No MySQL installed?** With `DB_MODE=auto` (the default) the API starts a **built-in MySQL** automatically. It downloads MySQL once, about 1–3 minutes on first run. This built-in database is for testing only and resets when the API stops.

**Using your real database:** put its `DB_HOST`, `DB_USER`, `DB_PASSWORD` and `DB_NAME` in `backend/.env`, set `NODE_ENV=production` (no demo data, strong admin from `ADMIN_*`), and restart. The tables are created automatically.
The API generates demo data automatically on first startup. **Start over with clean demo data:** `npm run db:reset`.
New business-owner registrations require a valid email address and a 6-digit confirmation code before sign-in. Codes expire after 10 minutes; set `MAIL_DRIVER=resend`, `RESEND_API_KEY`, and a verified `MAIL_FROM_ADDRESS` in `backend/.env` to deliver them.

## 2. Demo logins

The password for every demo account is **`Demo@2026`**.

| Role | Email | What to try |
|---|---|---|
| Business owner (Kinyarwanda) | `info@futureinnovatech.rw` | Dashboard, pay contribution (MoMo/Airtel/card), invoice PDF, certificates |
| Business owner (English) | `grace@psf.demo` | Fully paid business, certificates |
| Business owner (French) | `solange@psf.demo` | French interface |
| Chairperson / President | `yumvagusenga2000@gmail.com` | Dashboards, reports, announcements |
| Vice President | `vp1@psf.demo`, `vp2@psf.demo` | Leadership views |
| Coordinator | `coordinator@psf.demo` | Review businesses, issue certificates, reconcile payments, send reminders |
| District officer – Ngoma | `district.ngoma@psf.demo` | District data, complaints, announcements |
| **System administrator** | `yumvagusengapatrick14@gmail.com` | Password = `DEV_ADMIN_PASSWORD` in `backend/.env` |

In development, the sign-in page also shows **one-click demo account buttons**.

> **Demo-safe mode** (`DEMO_SAFE_MODE=true`): accounts ending in `@psf.demo` get **in-app notifications only**. The configured admin, president, and primary business-owner accounts use real email addresses and may receive messages if email/SMS sending is enabled.
> **To test real SMS and email:** create an account with **your own phone and email** at `/register`, register a business, approve it as `coordinator@psf.demo`, then pay. You will receive the invoice email (PDF attached), SMS confirmations, the receipt email (PDF attached) and reminders.

## 3. Payments (LMBTech): MTN MoMo, Airtel Money and card
- The flow is **Initiate → LMBTech → callback**, and the callback is **re-verified** with LMBTech's status API before any money is credited. Crediting happens in one place only (`services/payments.js → finalizeSuccessfulPayment`), inside a DB transaction. It is idempotent, and duplicate transaction IDs are blocked.
- **Callback URL:** `PUBLIC_API_URL/api/payments/callback`. LMBTech must be able to reach it. Locally, run `ngrok http 4000` and put the https URL in `PUBLIC_API_URL`.
- Phone numbers are validated per network: MTN 078/079, Airtel 072/073.
- **Airtel:** LMBTech's documentation only lists `MTN_MOMO_RWA` and `card`. The Airtel code is set in `.env` (`LMBTECH_AIRTEL_METHOD`). **Confirm the exact code with LMBTech** (0795600354 / message@lmbtech.rw).
- Store LMBTech sandbox or live credentials only in `backend/.env`; never commit provider keys.
- `CONTRIBUTION_WINDOW_ENFORCED=false` lets you test payments in any month. Set it to `true` in production to allow January–May only.

## 4. SMS (HDEV) and email (Resend)
- **SMS** is sent after every payment, invoice, reminder, complaint update and certificate. HDEV is used first and LMBTech `action=sms` is the fallback. The sender ID is `N-SMS`. Test with `npm --prefix backend run test:sms -- 0788123456`.
  The HDEV endpoint (`HDEV_SMS_BASE_URL`) is a best guess because HDEV's API docs were not available. Confirm it with HDEV.
- **Email** goes through Resend from `no-reply@send.globetravel.rw` and uses branded HTML templates:
  - **email confirmation** with a single-use 6-digit code during account registration
  - **invoice** (PDF attached) when a business is approved or a new year starts
  - **receipt** (PDF attached) after every confirmed payment
  - **certificate** (PDF attached) when one is issued
  - reminders and complaint updates

  Test with `npm --prefix backend run test:email -- you@example.com`. The sending domain must be verified in Resend.
- Every message is logged in the `sms_logs` and `email_logs` tables.

## 5. Automatic reminders (built-in scheduler, runs every 30 minutes)
- **Contribution reminders** (SMS, email and in-app) go to unpaid and partially paid businesses every `REMINDER_INTERVAL_DAYS` (default 7), during January–May.
- **Training, meeting and exhibition reminders** go out about 24 hours before the start.
- **Invoices** are sent for any contribution that has not had one yet.
- Coordinators and leaders can also press **"Send reminders"** on the Contributions page.
- To run all jobs once: `npm --prefix backend run reminders:run`

## 6. Blockchain certificates (Polygon)
1. When a certificate is issued: PDF → **SHA-256 fingerprint** → stored on the `CertificateRegistry` contract as `keccak256(certificate_number) → hash`. No personal data goes on-chain.
2. Verification (`/verify`, public): upload the PDF and/or enter the number. The result is *Authentic*, *Modified*, *Revoked*, *Not found* or *Pending*.
3. **Development:** `npm run dev` starts a local Hardhat chain. The contract is **deployed automatically**, and certificates are **re-anchored automatically** if the chain restarts. The staff Certificates page shows live chain status (contract, block, records on chain).
4. **Production (Polygon Amoy testnet or mainnet):**
   ```env
   BLOCKCHAIN_NETWORK=amoy
   POLYGON_RPC_URL=https://rpc-amoy.polygon.technology
   BLOCKCHAIN_PRIVATE_KEY=0x...      # wallet funded with POL
   ```
   Then run `npm --prefix backend run chain:deploy` and restart. Contract tests: `npm --prefix backend run chain:test`.

## 7. Roles, permissions and security
| Role | Can do |
|---|---|
| President / Vice Presidents (max 2) / Coordinator | Review and approve businesses, publish, trainings and certificates, reports, reminders. President and Coordinator also manage users, messages and logs, and reconcile payments |
| District officer | Sees and acts **only on their own district**: businesses, contributions, complaints, announcements, reports |
| Business owner | Only their own businesses, payments, complaints and certificates |
| System administrator | Users, roles, logs, settings. **Cannot approve businesses or confirm payments** (separation of duties) |

- **Check all permissions yourself** (with the API running): `npm --prefix backend run test:permissions`. It logs in as every role, checks about 190 allowed and blocked actions plus district and owner data scoping, then removes its test data.
- Strong passwords are enforced on both frontend and backend: 8+ characters with upper- and lower-case letters, a number and a symbol. There is a strength meter and a **"Suggest a strong password"** generator.
- JWT + bcrypt, rate-limited login and contact form, Helmet, and upload checks. Every important change is written to **Activity logs**.

## 8. User guide (user manual): web and PDF
Clicking **User guide** opens a two-step chooser:
1. **Choose a language:** Kinyarwanda, English or Français.
2. **Choose how to read:** **Read online** (a web page) or **Download PDF** (A4, ready to print).

You'll find **User guide** in the public header, the footer and the mobile menu, on the sign-in and register pages, in the app sidebar, the ❔ icon in the app header, the user menu and Settings.

| | |
|---|---|
| Web guide | `http://localhost:3000/guide/rw` · `/guide/en` · `/guide/fr` |
| PDF (view) | `http://localhost:4000/api/guide/rw/pdf` |
| PDF (download) | `http://localhost:4000/api/guide/rw/pdf?download=1` → `PSF-Ngoma-User-Guide-RW-<Edition>.pdf` (send the `Authorization: Bearer` header to get your role's edition) |
| Guide data (JSON) | `http://localhost:4000/api/guide/rw` |

**Each person gets only their own guide (edition by role).** The web page and the PDF are filtered by the signed-in account, following the same permissions as the API:

| Who | Edition | Chapters | What it covers |
|---|---|---|---|
| Visitor (not signed in) | Public edition | 5 | Welcome, getting started, creating an account, verifying a certificate, FAQ |
| Business owner | Business owner | 13 | Dashboard, businesses, contributions and payment, invoices and receipts, trainings, certificates, complaints, settings |
| President, Coordinator | Their role | 12 | Business review, payments **including manual reconciliation**, announcements, trainings and certificates, complaints, reports, messages and logs |
| Vice President | Vice President | 12 | Business review, payments (no reconciliation), announcements, trainings and certificates, complaints and reports |
| District officer | District officer | 11 | Contributions and reminders for Ngoma, announcements, meetings and exhibitions, complaints and reports (no review, trainings or certificates) |
| System administrator | System administrator | 11 | Users and roles, messages, activity logs, trainings and certificates (no business review or payment confirmation) |

Within a chapter, steps, table rows and FAQ items are filtered too. For example, the roles table shows every role only to managers, and the "confirm a payment manually" step appears only for the Coordinator and President. The chooser shows the edition before you pick (for example "Edition: Coordinator, 12 chapters"). The PDF cover carries the edition, and the PDF file name includes it, for example `PSF-Ngoma-User-Guide-RW-Coordinator.pdf`. If the login is missing or has expired, the public edition is served.

The rules are in `backend/src/guide/access.js`. Run `npm run test:guide` (with the API running) to check that every role gets only its own edition in rw, en and fr, both on the web and as a PDF.

**To edit the text:** change `backend/src/guide/en.js`, `rw.js` and `fr.js`. Both the web page and the PDF are built from these files, so they always stay the same. Restart the API to rebuild the PDF.
**Screenshots:** `backend/src/guide/img/{rw,en,fr}/*.jpg`. Replace any image with a new file of the same name.

## 9. Design and screens
- **Public website:** Home · Features · How it works · Membership (levels and payment rules) · Verify certificate · Contact (the contact form is saved and emailed to the admin, and shows up in **Messages** inside the app).
- **Inside the app:** fixed header with **global search** (Ctrl/⌘ + K, results limited to your role), fixed sidebar, fixed footer.
- **Mobile:** works like a native app. It has an app bar with page title and back button, full-screen search, a bottom tab bar, tables shown as cards, and bottom-sheet dialogs. It can be installed to the home screen (PWA).
- **Theme:** follows the **device setting** (light or dark) by default. You can switch it with ☀/🌙 or choose Light, Dark or System in Settings.
- Flat, solid colours (no gradients), **Bootstrap Icons**, and the Plus Jakarta Sans and Fraunces fonts. Kinyarwanda, English and French.

## 10. Production
```bash
npm run build                          # frontend → frontend/dist
NODE_ENV=production npm start          # API on :4000
```
Serve `frontend/dist` with Nginx and proxy `/api` to `:4000`. Before going live:
- set a strong `JWT_SECRET`, live LMBTech keys, `PUBLIC_API_URL=https://your-domain`, `CORS_ORIGINS` and `CONTRIBUTION_WINDOW_ENFORCED=true`
- back up MySQL and `backend/uploads/` daily
- ⚠ **rotate the Resend key, HDEV keys and admin passwords**, which were shared in chat
