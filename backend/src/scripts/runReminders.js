// Run the scheduler jobs once (invoices, contribution/training/event reminders, blockchain retries).
//   npm run reminders:run
const { runAll } = require('../services/reminders');
const db = require('../config/db');

runAll()
  .then((out) => console.log('✔ Done', out))
  .catch((e) => console.error('✖', e.message))
  .finally(() => setTimeout(() => db.end(), 3000)); // let fire-and-forget SMS/email finish
