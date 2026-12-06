const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const env = require('../config/env');
const { HttpError } = require('../utils/helpers');

const ALLOWED = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

function diskUpload(subdir) {
  const dir = path.join(env.uploadDir, subdir);
  fs.mkdirSync(dir, { recursive: true });
  return multer({
    storage: multer.diskStorage({
      destination: dir,
      filename: (_req, file, cb) =>
        cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${path.extname(file.originalname).toLowerCase()}`),
    }),
    limits: { fileSize: env.maxUploadMb * 1024 * 1024 },
    fileFilter: (_req, file, cb) =>
      ALLOWED.includes(file.mimetype) ? cb(null, true) : cb(new HttpError(400, 'Only PDF, JPG, PNG or WEBP files are allowed')),
  });
}

/** In-memory upload (used for certificate verification — file is hashed, never stored). */
const memoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxUploadMb * 1024 * 1024 },
  fileFilter: (_req, file, cb) =>
    file.mimetype === 'application/pdf' ? cb(null, true) : cb(new HttpError(400, 'Please upload the certificate PDF')),
});

module.exports = { diskUpload, memoryUpload };
