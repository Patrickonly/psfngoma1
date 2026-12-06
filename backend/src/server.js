const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const env = require('./config/env');
const db = require('./config/db');
const { initDatabase } = require('./services/bootstrap');
const blockchain = require('./services/blockchain');

const app = express();
app.set('trust proxy', 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: env.corsOrigins, credentials: true, exposedHeaders: ['Content-Disposition'] }));
app.use(compression());
app.use(express.json({ limit: '2mb' }));
app.use(morgan(env.isProd ? 'combined' : 'dev'));

app.get('/api/health', async (_req, res) => {
  let db = 'down';
  try { await require('./config/db').query('SELECT 1'); db = 'up'; } catch { /* down */ }
  res.json({ status: 'ok', db, blockchain: await blockchain.status(), time: new Date().toISOString() });
});

app.use('/api', require('./routes/meta'));
app.use('/api', require('./routes/guide')); // public user guide (web + PDF)
app.use('/api/auth', require('./routes/auth'));
app.use('/api/payments', require('./routes/payments'));        // includes public /callback
app.use('/api', require('./routes/trainings'));                // includes public /certificates/verify
app.use('/api/businesses', require('./routes/businesses'));
app.use('/api/contributions', require('./routes/contributions'));
app.use('/api', require('./routes/communication'));
app.use('/api', require('./routes/engagement'));
app.use('/api', require('./routes/admin'));
app.use('/api', require('./routes/search'));

app.use('/api', (_req, res) => res.status(404).json({ message: 'Endpoint not found' }));

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  const status = err.status || (err.code === 'LIMIT_FILE_SIZE' ? 400 : 500);
  if (status >= 500) console.error(err);
  const message = status >= 500 && env.isProd ? 'Something went wrong. Please try again.'
    : err.code === 'LIMIT_FILE_SIZE' ? `File is too large (max ${env.maxUploadMb} MB)` : err.message;
  res.status(status).json({ message, details: err.details });
});

(async () => {
  console.log('\n  PSF Ngoma API starting…');
  try {
    await initDatabase();
  } catch (e) {
    console.error('\n  ✖ Database error:', e.message || e, '\n');
    process.exit(1);
  }
  app.listen(env.port, async () => {
    console.log(`  🚀 API           →  http://localhost:${env.port}/api`);
    console.log(`  💳 Pay callback  →  ${env.publicApiUrl}/api/payments/callback`);
    const bc = await blockchain.status();
    console.log(`  ⛓  Blockchain    →  ${bc.connected ? `${bc.network} · contract ${bc.contract}` : bc.enabled ? `${bc.network} not reachable — run "npm run chain" (certificates will anchor automatically later)` : 'disabled'}`);
    console.log(`  🔔 Reminders     →  ${env.reminders.enabled ? 'on' : 'off'} · demo-safe mode ${env.demoSafeMode ? 'on' : 'off'}\n`);
    require('./services/reminders').startScheduler();
  }).on('error', (e) => {
    console.error(e.code === 'EADDRINUSE' ? `  ✖ Port ${env.port} is already in use — stop the other process or change PORT in .env` : e);
    process.exit(1);
  });
})();
