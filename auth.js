const express = require('express');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { db, UPLOAD_DIR } = require('../db');
const {
  hashPassword,
  verifyPassword,
  hashToken,
  createSession,
  clearSession,
  publicUser,
  requireAuth
} = require('../auth');

const router = express.Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.get('/me', (req, res) => {
  res.json({ user: req.user });
});

router.post('/signup', async (req, res) => {
  const name = String(req.body?.name ?? '').trim();
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');
  const keepLoggedIn = req.body?.keepLoggedIn !== false;

  if (!name || name.length > 100) {
    return res.status(400).json({ error: 'Enter your name (up to 100 characters).' });
  }
  if (!EMAIL_RE.test(email) || email.length > 160) {
    return res.status(400).json({ error: 'Enter a valid email address.' });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: 'Use at least 8 characters for your password.' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    return res.status(409).json({ error: 'That email already has an account. Log in instead.' });
  }

  const { salt, hash } = await hashPassword(password);
  const now = new Date().toISOString();
  const result = db.prepare(`
    INSERT INTO users (email, name, password_salt, password_hash, role, created_at)
    VALUES (?, ?, ?, ?, 'student', ?)
  `).run(email, name, salt, hash, now);

  const userId = Number(result.lastInsertRowid);
  createSession(res, userId, keepLoggedIn);

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  res.status(201).json({ user: publicUser(user) });
});

router.post('/login', async (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');
  const keepLoggedIn = req.body?.keepLoggedIn !== false;

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user) {
    return res.status(401).json({ error: 'Email or password is wrong.' });
  }

  const ok = await verifyPassword(password, user.password_salt, user.password_hash);
  if (!ok) {
    return res.status(401).json({ error: 'Email or password is wrong.' });
  }

  createSession(res, user.id, keepLoggedIn);
  res.json({ user: publicUser(user) });
});

router.post('/logout', (req, res) => {
  clearSession(req, res);
  res.json({ ok: true });
});

router.patch('/profile', requireAuth, (req, res) => {
  const name = String(req.body?.name ?? '').trim();
  if (!name || name.length > 100) {
    return res.status(400).json({ error: 'Enter your name (up to 100 characters).' });
  }

  db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name, req.user.id);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ user: publicUser(user) });
});

router.post('/password', requireAuth, async (req, res) => {
  const oldPassword = String(req.body?.oldPassword ?? '');
  const newPassword = String(req.body?.newPassword ?? '');

  if (newPassword.length < 8) {
    return res.status(400).json({ error: 'Use at least 8 characters for the new password.' });
  }

  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  const ok = await verifyPassword(oldPassword, row.password_salt, row.password_hash);
  if (!ok) {
    return res.status(401).json({ error: 'Current password is wrong.' });
  }

  const { salt, hash } = await hashPassword(newPassword);
  db.prepare('UPDATE users SET password_salt = ?, password_hash = ? WHERE id = ?').run(salt, hash, req.user.id);

  // Rotate sessions so old tokens cannot be reused.
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(req.user.id);
  createSession(res, req.user.id, true);
  res.json({ ok: true });
});

router.post('/forgot', (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const user = db.prepare('SELECT id FROM users WHERE email = ?').get(email);

  // Generic message to prevent account enumeration in production.
  const message = 'If that email is registered, a password reset token has been generated.';
  if (!user) {
    return res.json({ ok: true, message });
  }

  const rawToken = crypto.randomBytes(24).toString('hex');
  const expiresAt = Date.now() + 15 * 60 * 1000;
  db.prepare('DELETE FROM password_resets WHERE user_id = ? OR expires_at <= ?').run(user.id, Date.now());
  db.prepare(`
    INSERT INTO password_resets (user_id, token_hash, expires_at, used, created_at)
    VALUES (?, ?, ?, 0, ?)
  `).run(user.id, hashToken(rawToken), expiresAt, new Date().toISOString());

  const payload = { ok: true, message };
  if (process.env.NODE_ENV !== 'production') {
    payload.resetToken = rawToken;
    payload.note = 'Local dev mode: no email server configured, so the reset token is returned directly.';
  }
  res.json(payload);
});

router.post('/reset', async (req, res) => {
  const token = String(req.body?.token ?? '').trim();
  const newPassword = String(req.body?.newPassword ?? '');

  if (!token) {
    return res.status(400).json({ error: 'Reset token is required.' });
  }
  if (newPassword.length < 8) {
    return res.status(400).json({ error: 'Use at least 8 characters for the new password.' });
  }

  const rec = db.prepare(`
    SELECT * FROM password_resets WHERE token_hash = ? AND used = 0
  `).get(hashToken(token));

  if (!rec || rec.expires_at <= Date.now()) {
    return res.status(400).json({ error: 'Reset token is invalid or expired.' });
  }

  const { salt, hash } = await hashPassword(newPassword);
  db.prepare('UPDATE users SET password_salt = ?, password_hash = ? WHERE id = ?').run(salt, hash, rec.user_id);
  db.prepare('UPDATE password_resets SET used = 1 WHERE id = ?').run(rec.id);
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(rec.user_id);

  res.json({ ok: true, message: 'Password updated. You can now log in.' });
});

router.delete('/account', requireAuth, (req, res) => {
  const files = db.prepare(`
    SELECT sf.stored_name
    FROM submission_files sf
    JOIN submissions s ON s.id = sf.submission_id
    WHERE s.user_id = ?
  `).all(req.user.id);

  db.prepare('DELETE FROM users WHERE id = ?').run(req.user.id);
  clearSession(req, res);

  for (const f of files) {
    const target = path.join(UPLOAD_DIR, path.basename(f.stored_name));
    fs.unlink(target, () => {});
  }

  res.json({ ok: true });
});

module.exports = router;

