const express = require('express');
const { db } = require('../db');
const { requireAuth, requireFaculty } = require('../auth');

const router = express.Router();

router.get('/', requireAuth, (req, res) => {
  const wantAll = req.query.all === '1' && req.user.role === 'faculty';
  const rows = wantAll
    ? db.prepare(`
        SELECT q.id, q.user_id AS userId, u.name AS authorName, u.email AS authorEmail, q.text, q.answer, q.created_at AS createdAt
        FROM questions q
        JOIN users u ON u.id = q.user_id
        ORDER BY q.id DESC
      `).all()
    : db.prepare(`
        SELECT id, user_id AS userId, text, answer, created_at AS createdAt
        FROM questions
        WHERE user_id = ?
        ORDER BY id DESC
      `).all(req.user.id);

  res.json({ questions: rows });
});

router.post('/', requireAuth, (req, res) => {
  const text = String(req.body?.text ?? '').trim();
  if (!text) {
    return res.status(400).json({ error: 'Enter a question first.' });
  }
  if (text.length > 500) {
    return res.status(400).json({ error: 'Questions must be 500 characters or fewer.' });
  }

  const now = new Date().toISOString();
  const r = db.prepare(`
    INSERT INTO questions (user_id, text, answer, created_at)
    VALUES (?, ?, '', ?)
  `).run(req.user.id, text, now);

  res.status(201).json({
    question: {
      id: Number(r.lastInsertRowid),
      userId: req.user.id,
      text,
      answer: '',
      createdAt: now
    }
  });
});

router.post('/:id/answer', requireFaculty, (req, res) => {
  const id = Number(req.params.id);
  const answer = String(req.body?.answer ?? '').trim().slice(0, 2000);
  if (!answer) {
    return res.status(400).json({ error: 'Enter an answer first.' });
  }
  const r = db.prepare('UPDATE questions SET answer = ? WHERE id = ?').run(answer, id);
  if (r.changes === 0) {
    return res.status(404).json({ error: 'Question not found.' });
  }
  res.json({ ok: true });
});

router.delete('/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT user_id FROM questions WHERE id = ?').get(id);
  if (!row) {
    return res.status(404).json({ error: 'Question not found.' });
  }
  if (row.user_id !== req.user.id && req.user.role !== 'faculty') {
    return res.status(403).json({ error: 'Not allowed to delete this question.' });
  }
  db.prepare('DELETE FROM questions WHERE id = ?').run(id);
  res.json({ ok: true });
});

module.exports = router;

