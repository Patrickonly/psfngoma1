// npm run test:sms -- 0788123456
const { sendSms } = require('../services/sms');
const db = require('../config/db');
const phone = process.argv[2];
if (!phone) { console.log('Usage: npm run test:sms -- 07XXXXXXXX'); process.exit(1); }
sendSms(phone, 'PSF Ngoma: test SMS from the platform. Murakoze!')
  .then((ok) => console.log(ok ? '✔ SMS sent' : '✖ SMS failed — see sms_logs table'))
  .finally(() => db.end());
