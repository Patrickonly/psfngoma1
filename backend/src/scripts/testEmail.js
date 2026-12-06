// npm run test:email -- you@example.com
const { sendEmail } = require('../services/email');
const db = require('../config/db');
const to = process.argv[2];
if (!to) { console.log('Usage: npm run test:email -- you@example.com'); process.exit(1); }
sendEmail(to, 'PSF Ngoma test email', '<p>Your Resend email configuration works.</p>')
  .then((ok) => console.log(ok ? '✔ Email sent' : '✖ Email failed — see email_logs table'))
  .finally(() => db.end());
