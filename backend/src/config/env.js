const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

const bool = (v, d = false) => (v === undefined ? d : ['1', 'true', 'yes'].includes(String(v).toLowerCase()));

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT || 4000),
  appName: process.env.APP_NAME || 'PSF Ngoma',
  appUrl: process.env.APP_URL || 'http://localhost:3000',
  apiUrl: process.env.API_URL || 'http://localhost:4000',
  publicApiUrl: process.env.PUBLIC_API_URL || process.env.API_URL || 'http://localhost:4000',
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:3000').split(',').map((s) => s.trim()),

  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'psf_connect',
    // auto = use your MySQL; if none is running (development) start a built-in one · mysql · embedded
    mode: (process.env.DB_MODE || 'auto').toLowerCase(),
  },

  jwtSecret: process.env.JWT_SECRET || 'dev-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',

  mail: {
    driver: process.env.MAIL_DRIVER || 'resend',
    resendKey: process.env.RESEND_API_KEY || '',
    fromAddress: process.env.MAIL_FROM_ADDRESS || 'no-reply@example.com',
    fromName: process.env.MAIL_FROM_NAME || 'PSF Ngoma',
  },

  sms: {
    driver: process.env.SMS_DRIVER || 'hdev',
    hdevBaseUrl: process.env.HDEV_SMS_BASE_URL || 'https://sms-api.hdev.rw/v1/api',
    hdevApiId: process.env.HDEV_SMS_API_ID || '',
    hdevApiKey: process.env.HDEV_SMS_API_KEY || '',
    senderId: process.env.HDEV_SMS_SENDER_ID || 'N-SMS',
  },

  lmbtech: {
    baseUrl: process.env.LMBTECH_BASE_URL || 'https://pay.lmbtech.rw/pay/config/api.php',
    appKey: process.env.LMBTECH_APP_KEY || '',
    secretKey: process.env.LMBTECH_SECRET_KEY || '',
    verifyCallback: bool(process.env.LMBTECH_VERIFY_CALLBACK, true),
    mtnMethod: process.env.LMBTECH_MTN_METHOD || 'MTN_MOMO_RWA',
    airtelMethod: process.env.LMBTECH_AIRTEL_METHOD || 'AIRTEL_MONEY_RWA',
    airtelEnabled: bool(process.env.LMBTECH_AIRTEL_ENABLED, true),
  },
  contributionWindowEnforced: bool(process.env.CONTRIBUTION_WINDOW_ENFORCED, true),
  minPaymentAmount: Number(process.env.MIN_PAYMENT_AMOUNT || 100),
  demoSafeMode: bool(process.env.DEMO_SAFE_MODE, true),
  reminders: {
    enabled: bool(process.env.REMINDERS_ENABLED, true),
    intervalDays: Number(process.env.REMINDER_INTERVAL_DAYS || 7),
    hour: Number(process.env.REMINDER_HOUR || 8),
  },

  chain: {
    enabled: bool(process.env.BLOCKCHAIN_ENABLED, false),
    network: process.env.BLOCKCHAIN_NETWORK || 'localhost',
    rpcUrl: process.env.POLYGON_RPC_URL || 'http://127.0.0.1:8545',
    // Hardhat's well-known local test account #0 — only ever used on the local chain
    privateKey: process.env.BLOCKCHAIN_PRIVATE_KEY ||
      ((process.env.BLOCKCHAIN_NETWORK || 'localhost') === 'localhost' ? '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80' : ''),
    contractAddress: process.env.CERT_CONTRACT_ADDRESS || '',
    explorerUrl: process.env.BLOCKCHAIN_EXPLORER_URL || 'https://amoy.polygonscan.com',
  },
  homeDistrict: process.env.HOME_DISTRICT || 'Ngoma',
  cert: {
    issuerName: process.env.CERT_ISSUER_NAME || 'PSF Ngoma — Private Sector Federation, Ngoma District',
    authorizedBy: process.env.CERT_AUTHORIZED_BY || 'Chairperson, PSF Ngoma',
  },

  devAdmin: { name: process.env.DEV_ADMIN_NAME, email: process.env.DEV_ADMIN_EMAIL, password: process.env.DEV_ADMIN_PASSWORD },
  admin: { name: process.env.ADMIN_NAME, email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD },

  uploadDir: path.resolve(__dirname, '../..', process.env.UPLOAD_DIR || 'uploads'),
  maxUploadMb: Number(process.env.MAX_UPLOAD_MB || 8),
};

module.exports = env;
