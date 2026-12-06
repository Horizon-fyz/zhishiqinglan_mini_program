const crypto = require('crypto');
const config = require('../config');

const DEFAULT_TTL = 7 * 24 * 60 * 60 * 1000;

function signPath(relativePath, ttlMs) {
  const ttl = typeof ttlMs === 'number' ? ttlMs : DEFAULT_TTL;
  const exp = Date.now() + ttl;
  const sig = crypto
    .createHmac('sha256', config.jwtSecret)
    .update(relativePath + '|' + exp)
    .digest('hex');
  return `${config.publicBaseUrl}${relativePath}?exp=${exp}&sig=${sig}`;
}

function verifySignature(relativePath, exp, sig) {
  if (!relativePath || !exp || !sig) return false;
  const expNum = Number(exp);
  if (!Number.isFinite(expNum) || expNum < Date.now()) return false;
  const expected = crypto
    .createHmac('sha256', config.jwtSecret)
    .update(relativePath + '|' + exp)
    .digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(String(sig));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function toSignedUrl(value) {
  if (typeof value !== 'string' || !value) return value || '';
  if (value.startsWith('cloud://')) return value;
  const marker = '/uploads/';
  const index = value.indexOf(marker);
  const relative = index >= 0 ? value.slice(index) : value;
  if (!relative.startsWith(marker)) return value;
  return signPath(relative.split('?')[0]);
}

function normalizeMediaPath(value) {
  if (typeof value !== 'string' || !value) return '';
  if (value.startsWith('cloud://')) return value;
  const marker = '/uploads/';
  const index = value.indexOf(marker);
  if (index === -1) return value;
  return value.slice(index).split('?')[0];
}

module.exports = { signPath, verifySignature, toSignedUrl, normalizeMediaPath };
