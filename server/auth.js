const crypto = require('node:crypto');
const { db } = require('./db');

const COOKIE_NAME = 'wl_session';
const SHORT_TTL_MS = 24 * 60 * 60 * 1000;       // 1 day when "Keep me logged in" is off
const LONG_TTL_MS = 30 * 24 * 60 * 60 * 1000;   // 30 days when checked

function hashPassword(password) {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString('hex');
    crypto.scrypt(String(password), salt, 64, (err, derived) => {
      if (err) return reject(err);
      resolve({ salt, hash: derived.toString('hex') });
    });
  });
}

function verifyPassword(password, salt, expectedHashHex) {
  return new Promise((resolve, reject) => {
    crypto.scrypt(String(password), String(salt), 64, (err, derived) => {
      if (err) return reject(err);
      const expected = Buffer.from(String(expectedHashHex), 'hex');
      if (expected.length !== derived.length) return resolve(false);
      resolve(crypto.timingSafeEqual(expected, derived));
    });
  });
}

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    try {
      out[k] = decodeURIComponent(v);
    } catch {
      out[k] = v;
    }
  }
  return out;
}

function createSession(res, userId, keepLoggedIn = true) {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(token);
  const ttl = keepLoggedIn ? LONG_TTL_MS : SHORT_TTL_MS;
  const expiresAt = Date.now() + ttl;
  db.prepare(`
    INSERT INTO sessions (user_id, token_hash, expires_at, created_at)
    VALUES (?, ?, ?, ?)
  `).run(userId, tokenHash, expiresAt, new Date().toISOString());

  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    ...(keepLoggedIn ? { maxAge: ttl } : {})
  });
}

function clearSession(req, res) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[COOKIE_NAME];
  if (token) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
  }
  res.clearCookie(COOKIE_NAME, { path: '/' });
}

function publicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    theme: row.theme,
    calmMode: Boolean(row.calm_mode),
    createdAt: row.created_at
  };
}

function attachUser(req, _res, next) {
  req.user = null;
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[COOKIE_NAME];
  if (!token) return next();

  const row = db.prepare(`
    SELECT u.id, u.email, u.name, u.role, u.theme, u.calm_mode, u.created_at, s.expires_at
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ?
  `).get(hashToken(token));

  if (!row || row.expires_at <= Date.now()) {
    if (row) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
    return next();
  }

  req.user = publicUser(row);
  next();
}

function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Please log in to continue.' });
  }
  next();
}

function requireFaculty(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Please log in to continue.' });
  }
  if (req.user.role !== 'faculty') {
    return res.status(403).json({ error: 'Faculty access required.' });
  }
  next();
}

module.exports = {
  hashPassword,
  verifyPassword,
  hashToken,
  createSession,
  clearSession,
  publicUser,
  attachUser,
  requireAuth,
  requireFaculty
};

