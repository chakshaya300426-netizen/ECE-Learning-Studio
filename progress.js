const express = require('express');
const { db } = require('../db');
const { requireAuth } = require('../auth');

const router = express.Router();

const QUIZ_ANSWERS = {
  'ohms-law': {
    correct: '6',
    explanation: 'Correct. I = 12 V ÷ 2,000 Ω = 0.006 A, or 6 mA.',
    hint: 'Not quite. Try I = V ÷ R, and remember 2 kΩ = 2,000 Ω.'
  }
};

function buildProgressSummary(userId) {
  const lessons = db.prepare(`
    SELECT lesson_id AS lessonId, completed, quiz_answer AS quizAnswer, quiz_correct AS quizCorrect, updated_at AS updatedAt
    FROM lesson_progress
    WHERE user_id = ?
  `).all(userId).map((r) => ({
    lessonId: r.lessonId,
    completed: Boolean(r.completed),
    quizAnswer: r.quizAnswer,
    quizCorrect: r.quizCorrect === null ? null : Boolean(r.quizCorrect),
    updatedAt: r.updatedAt
  }));

  const completedCount = lessons.filter((l) => l.completed).length;
  const ohmsDone = lessons.some((l) => l.lessonId === 'ohms-law' && l.completed);
  return {
    lessons,
    completedCount,
    ohmsLawCompleted: ohmsDone,
    topicsMastered: 8 + completedCount,
    foundationPct: ohmsDone ? 58 : 46
  };
}

router.get('/', requireAuth, (req, res) => {
  res.json(buildProgressSummary(req.user.id));
});

router.post('/lessons/:lessonId', requireAuth, (req, res) => {
  const lessonId = String(req.params.lessonId || '').trim();
  if (!/^[a-z0-9-]{2,60}$/.test(lessonId)) {
    return res.status(400).json({ error: 'Invalid lesson ID.' });
  }

  const existing = db.prepare(`
    SELECT completed, quiz_answer, quiz_correct FROM lesson_progress
    WHERE user_id = ? AND lesson_id = ?
  `).get(req.user.id, lessonId);

  const completed = req.body?.completed !== undefined
    ? (req.body.completed ? 1 : 0)
    : (existing?.completed ?? 0);

  let quizAnswer = existing?.quiz_answer ?? null;
  let quizCorrect = existing?.quiz_correct ?? null;
  let feedback = null;

  if (req.body?.quizAnswer !== undefined) {
    quizAnswer = String(req.body.quizAnswer).trim().slice(0, 64);
    const key = QUIZ_ANSWERS[lessonId];
    if (key) {
      const ok = quizAnswer === key.correct;
      quizCorrect = ok ? 1 : 0;
      feedback = { correct: ok, message: ok ? key.explanation : key.hint };
    }
  }

  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO lesson_progress (user_id, lesson_id, completed, quiz_answer, quiz_correct, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT (user_id, lesson_id) DO UPDATE SET
      completed = excluded.completed,
      quiz_answer = excluded.quiz_answer,
      quiz_correct = excluded.quiz_correct,
      updated_at = excluded.updated_at
  `).run(req.user.id, lessonId, completed, quizAnswer, quizCorrect, now);

  res.json({
    ...buildProgressSummary(req.user.id),
    ...(feedback ? { feedback } : {})
  });
});

router.delete('/', requireAuth, (req, res) => {
  db.prepare('DELETE FROM lesson_progress WHERE user_id = ?').run(req.user.id);
  db.prepare('DELETE FROM submissions WHERE user_id = ?').run(req.user.id);
  res.json({ ok: true, ...buildProgressSummary(req.user.id) });
});

module.exports = router;

