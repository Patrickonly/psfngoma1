// Creates the database and all tables from database/schema.sql (also done automatically when the API starts)
//   npm run db:migrate              create / update (safe — never drops data)
//   npm run db:reset                DROP the database, recreate it and load demo data (development only)
const env = require('../config/env');
const db = require('../config/db');
const { applySchema, initDatabase } = require('../services/bootstrap');

(async () => {
  const fresh = process.argv.includes('--fresh');
  if (fresh && env.isProd) throw new Error('Refusing to drop the database in production');
  if (fresh) {
    await applySchema({ fresh: true });
    console.log(`↺ Database "${env.db.database}" recreated`);
    await initDatabase({ seed: true });
  } else {
    await initDatabase({ seed: true });
    console.log(`✔ Database "${env.db.database}" is ready`);
  }
})()
  .catch((e) => { console.error('✖', e.message || e); process.exitCode = 1; })
  .finally(() => setTimeout(() => db.end(), 1500));
