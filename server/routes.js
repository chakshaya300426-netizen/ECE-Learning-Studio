const express = require('express');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const multer = require('multer');
const { db, UPLOAD_DIR } = require('./db');
const {
  hashPassword,
  verifyPassword,
  hashToken,
  createSession,
  clearSession,
  publicUser,
  requireAuth,
  requireFaculty
} = require('./auth');

// --- Auth routes (/api/auth) ---
const authRoutes = express.Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

authRoutes.get('/me', (req, res) => {
  res.json({ user: req.user });
});

authRoutes.post('/signup', async (req, res) => {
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

authRoutes.post('/login', async (req, res) => {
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

authRoutes.post('/logout', (req, res) => {
  clearSession(req, res);
  res.json({ ok: true });
});

authRoutes.patch('/profile', requireAuth, (req, res) => {
  const name = String(req.body?.name ?? '').trim();
  if (!name || name.length > 100) {
    return res.status(400).json({ error: 'Enter your name (up to 100 characters).' });
  }

  db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name, req.user.id);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ user: publicUser(user) });
});

authRoutes.post('/password', requireAuth, async (req, res) => {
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

authRoutes.post('/forgot', (req, res) => {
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

authRoutes.post('/reset', async (req, res) => {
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

authRoutes.delete('/account', requireAuth, (req, res) => {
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

// --- Settings routes (/api/settings) ---
const settingsRoutes = express.Router();

settingsRoutes.get('/', requireAuth, (req, res) => {
  res.json({
    theme: req.user.theme,
    calmMode: req.user.calmMode
  });
});

settingsRoutes.put('/', requireAuth, (req, res) => {
  let theme = req.user.theme;
  let calmMode = req.user.calmMode ? 1 : 0;

  if (req.body?.theme !== undefined) {
    if (req.body.theme !== 'light' && req.body.theme !== 'dark') {
      return res.status(400).json({ error: 'Theme must be "light" or "dark".' });
    }
    theme = req.body.theme;
  }
  if (req.body?.calmMode !== undefined) {
    calmMode = req.body.calmMode ? 1 : 0;
  }

  db.prepare('UPDATE users SET theme = ?, calm_mode = ? WHERE id = ?').run(theme, calmMode, req.user.id);
  res.json({ theme, calmMode: Boolean(calmMode) });
});

// --- Learning progress routes (/api/progress) ---
const progressRoutes = express.Router();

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

progressRoutes.get('/', requireAuth, (req, res) => {
  res.json(buildProgressSummary(req.user.id));
});

progressRoutes.post('/lessons/:lessonId', requireAuth, (req, res) => {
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

progressRoutes.delete('/', requireAuth, (req, res) => {
  db.prepare('DELETE FROM lesson_progress WHERE user_id = ?').run(req.user.id);
  db.prepare('DELETE FROM submissions WHERE user_id = ?').run(req.user.id);
  res.json({ ok: true, ...buildProgressSummary(req.user.id) });
});

// --- Assignment & upload routes (/api/assignments) ---
const assignmentRoutes = express.Router();

const ALLOWED_EXTS = new Set([
  '.pdf', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg',
  '.txt', '.md', '.csv', '.json', '.ino', '.c', '.cpp', '.h',
  '.v', '.sv', '.asc', '.spice', '.cir', '.zip'
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    try {
      fs.mkdirSync(UPLOAD_DIR, { recursive: true });
      cb(null, UPLOAD_DIR);
    } catch (err) {
      cb(err);
    }
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ALLOWED_EXTS.has(ext) ? ext : '.bin';
    cb(null, `${Date.now()}-${crypto.randomBytes(12).toString('hex')}${safeExt}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024, files: 5 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_EXTS.has(ext)) {
      return cb(new Error(`File type "${ext || 'unknown'}" is not allowed.`));
    }
    cb(null, true);
  }
});

function formatSubmission(row) {
  if (!row) return null;
  const files = db.prepare(`
    SELECT id, original_name AS originalName, mime_type AS mimeType, size_bytes AS sizeBytes, uploaded_at AS uploadedAt
    FROM submission_files
    WHERE submission_id = ?
    ORDER BY id ASC
  `).all(row.id);

  return {
    id: row.id,
    assignmentId: row.assignment_id,
    status: row.status,
    notes: row.notes,
    confirmedOwnWork: Boolean(row.confirmed_own_work),
    score: row.score,
    feedback: row.feedback,
    submittedAt: row.submitted_at,
    gradedAt: row.graded_at,
    updatedAt: row.updated_at,
    files
  };
}

function formatAssignment(row, userId) {
  const submission = userId
    ? formatSubmission(db.prepare('SELECT * FROM submissions WHERE assignment_id = ? AND user_id = ?').get(row.id, userId))
    : null;
  return {
    id: row.id,
    title: row.title,
    tag: row.tag,
    description: row.description,
    dueLabel: row.due_label,
    maxPoints: row.max_points,
    rubric: JSON.parse(row.rubric_json),
    submission
  };
}

assignmentRoutes.get('/files/:fileId', requireAuth, (req, res) => {
  const fileId = Number(req.params.fileId);
  if (!Number.isInteger(fileId) || fileId <= 0) {
    return res.status(400).json({ error: 'Invalid file ID.' });
  }

  const row = db.prepare(`
    SELECT sf.*, s.user_id
    FROM submission_files sf
    JOIN submissions s ON s.id = sf.submission_id
    WHERE sf.id = ?
  `).get(fileId);

  if (!row) {
    return res.status(404).json({ error: 'File not found.' });
  }
  if (row.user_id !== req.user.id && req.user.role !== 'faculty') {
    return res.status(403).json({ error: 'You do not have permission to download this file.' });
  }

  const resolved = path.join(UPLOAD_DIR, path.basename(row.stored_name));
  if (!fs.existsSync(resolved)) {
    return res.status(404).json({ error: 'Stored file is missing on disk.' });
  }
  res.download(resolved, path.basename(row.original_name));
});

assignmentRoutes.get('/', (req, res) => {
  const rows = db.prepare('SELECT * FROM assignments ORDER BY title ASC').all();
  res.json({
    assignments: rows.map((r) => formatAssignment(r, req.user?.id || null))
  });
});

assignmentRoutes.get('/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM assignments WHERE id = ?').get(req.params.id);
  if (!row) {
    return res.status(404).json({ error: 'Assignment not found.' });
  }
  res.json({ assignment: formatAssignment(row, req.user?.id || null) });
});

assignmentRoutes.post('/:id/submit', requireAuth, (req, res, next) => {
  upload.array('files', 5)(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message || 'File upload failed.' });
    next();
  });
}, (req, res) => {
  const assignment = db.prepare('SELECT * FROM assignments WHERE id = ?').get(req.params.id);
  if (!assignment) {
    for (const f of req.files || []) fs.unlink(f.path, () => {});
    return res.status(404).json({ error: 'Assignment not found.' });
  }

  const existing = db.prepare('SELECT * FROM submissions WHERE assignment_id = ? AND user_id = ?').get(assignment.id, req.user.id);
  const confirmed = req.body?.confirmOwnWork === 'true' || req.body?.confirmOwnWork === '1' || req.body?.confirmOwnWork === true;
  if (!existing && !confirmed) {
    for (const f of req.files || []) fs.unlink(f.path, () => {});
    return res.status(400).json({ error: 'Please confirm this is your own work before submitting.' });
  }

  const notes = String(req.body?.notes ?? existing?.notes ?? '').trim().slice(0, 4000);
  const now = new Date().toISOString();

  let submissionId;
  if (existing) {
    db.prepare(`
      UPDATE submissions
      SET status = CASE WHEN status = 'graded' THEN 'graded' ELSE 'submitted' END,
          notes = ?,
          confirmed_own_work = 1,
          submitted_at = ?,
          updated_at = ?
      WHERE id = ?
    `).run(notes, now, now, existing.id);
    submissionId = existing.id;
  } else {
    const r = db.prepare(`
      INSERT INTO submissions (assignment_id, user_id, status, notes, confirmed_own_work, submitted_at, updated_at)
      VALUES (?, ?, 'submitted', ?, 1, ?, ?)
    `).run(assignment.id, req.user.id, notes, now, now);
    submissionId = Number(r.lastInsertRowid);
  }

  const insertFile = db.prepare(`
    INSERT INTO submission_files (submission_id, original_name, stored_name, mime_type, size_bytes, uploaded_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  for (const file of req.files || []) {
    insertFile.run(
      submissionId,
      path.basename(file.originalname || file.filename),
      file.filename,
      file.mimetype || 'application/octet-stream',
      file.size || 0,
      now
    );
  }

  const updated = db.prepare('SELECT * FROM submissions WHERE id = ?').get(submissionId);
  res.json({ submission: formatSubmission(updated) });
});

// --- Faculty routes (/api/faculty) ---
const facultyRoutes = express.Router();

function listSubmissions(assignmentId) {
  const rows = db.prepare(`
    SELECT s.*, u.name AS student_name, u.email AS student_email, a.title AS assignment_title, a.max_points
    FROM submissions s
    JOIN users u ON u.id = s.user_id
    JOIN assignments a ON a.id = s.assignment_id
    WHERE (? IS NULL OR s.assignment_id = ?)
    ORDER BY s.updated_at DESC
  `).all(assignmentId || null, assignmentId || null);

  return rows.map((row) => {
    const files = db.prepare(`
      SELECT id, original_name AS originalName, mime_type AS mimeType, size_bytes AS sizeBytes, uploaded_at AS uploadedAt
      FROM submission_files
      WHERE submission_id = ?
      ORDER BY id ASC
    `).all(row.id);

    return {
      id: row.id,
      assignmentId: row.assignment_id,
      assignmentTitle: row.assignment_title,
      maxPoints: row.max_points,
      studentId: row.user_id,
      studentName: row.student_name,
      studentEmail: row.student_email,
      status: row.status,
      notes: row.notes,
      score: row.score,
      feedback: row.feedback,
      submittedAt: row.submitted_at,
      gradedAt: row.graded_at,
      updatedAt: row.updated_at,
      files
    };
  });
}

facultyRoutes.get('/submissions', requireFaculty, (req, res) => {
  const assignmentId = req.query.assignmentId ? String(req.query.assignmentId) : null;
  const submissions = listSubmissions(assignmentId);
  const totalStudents = db.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'student'").get().count;
  const awaitingReview = submissions.filter((s) => s.status === 'submitted').length;
  const graded = submissions.filter((s) => s.status === 'graded' && s.score !== null);
  const avgScore = graded.length
    ? +(graded.reduce((acc, s) => acc + s.score, 0) / graded.length).toFixed(1)
    : null;
  const completionPct = totalStudents > 0
    ? Math.round((submissions.filter((s) => s.status === 'submitted' || s.status === 'graded').length / totalStudents) * 100)
    : 0;
  const assignmentCount = db.prepare('SELECT COUNT(*) AS count FROM assignments').get().count;

  res.json({
    stats: {
      awaitingReview,
      assignmentsCreated: assignmentCount,
      completionPct,
      averageScore: avgScore,
      totalStudents
    },
    submissions
  });
});

facultyRoutes.post('/submissions/:submissionId/grade', requireFaculty, (req, res) => {
  const submissionId = Number(req.params.submissionId);
  const sub = db.prepare(`
    SELECT s.*, a.max_points
    FROM submissions s
    JOIN assignments a ON a.id = s.assignment_id
    WHERE s.id = ?
  `).get(submissionId);

  if (!sub) {
    return res.status(404).json({ error: 'Submission not found.' });
  }

  const score = Number(req.body?.score);
  if (!Number.isFinite(score) || score < 0 || score > sub.max_points) {
    return res.status(400).json({ error: `Enter a score between 0 and ${sub.max_points}.` });
  }

  const feedback = String(req.body?.feedback ?? '').trim().slice(0, 4000) || 'Good effort. Review the rubric and continue practicing.';
  const now = new Date().toISOString();

  db.prepare(`
    UPDATE submissions
    SET status = 'graded', score = ?, feedback = ?, graded_by = ?, graded_at = ?, updated_at = ?
    WHERE id = ?
  `).run(score, feedback, req.user.id, now, now, submissionId);

  res.json({ ok: true, submissions: listSubmissions(null) });
});

facultyRoutes.post('/submissions/:submissionId/request-revision', requireFaculty, (req, res) => {
  const submissionId = Number(req.params.submissionId);
  const sub = db.prepare('SELECT id FROM submissions WHERE id = ?').get(submissionId);
  if (!sub) {
    return res.status(404).json({ error: 'Submission not found.' });
  }

  const feedback = String(req.body?.feedback ?? '').trim().slice(0, 4000) || 'Please review the feedback and resubmit your work.';
  const now = new Date().toISOString();

  db.prepare(`
    UPDATE submissions
    SET status = 'revision_requested', feedback = ?, graded_by = ?, updated_at = ?
    WHERE id = ?
  `).run(feedback, req.user.id, now, submissionId);

  res.json({ ok: true, submissions: listSubmissions(null) });
});

// --- Question routes (/api/questions) ---
const questionRoutes = express.Router();

questionRoutes.get('/', requireAuth, (req, res) => {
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

questionRoutes.post('/', requireAuth, (req, res) => {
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

questionRoutes.post('/:id/answer', requireFaculty, (req, res) => {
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

questionRoutes.delete('/:id', requireAuth, (req, res) => {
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

// --- Workbench project routes (/api/projects) ---
const projectRoutes = express.Router();
const VALID_KINDS = new Set(['iot', 'electronics', 'vlsi']);
const MAX_JSON_BYTES = 512 * 1024; // 512 KB per saved workbench project

projectRoutes.get('/', requireAuth, (req, res) => {
  const kind = req.query.kind ? String(req.query.kind) : null;
  if (kind && !VALID_KINDS.has(kind)) {
    return res.status(400).json({ error: 'Invalid project kind.' });
  }

  const rows = kind
    ? db.prepare(`
        SELECT id, kind, name, data_json AS dataJson, updated_at AS updatedAt
        FROM projects
        WHERE user_id = ? AND kind = ?
        ORDER BY updated_at DESC
      `).all(req.user.id, kind)
    : db.prepare(`
        SELECT id, kind, name, data_json AS dataJson, updated_at AS updatedAt
        FROM projects
        WHERE user_id = ?
        ORDER BY updated_at DESC
      `).all(req.user.id);

  res.json({
    projects: rows.map((r) => ({
      id: r.id,
      kind: r.kind,
      name: r.name,
      data: JSON.parse(r.dataJson),
      updatedAt: r.updatedAt
    }))
  });
});

projectRoutes.get('/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare(`
    SELECT id, kind, name, data_json AS dataJson, updated_at AS updatedAt
    FROM projects
    WHERE id = ? AND user_id = ?
  `).get(id, req.user.id);

  if (!row) {
    return res.status(404).json({ error: 'Project not found.' });
  }

  res.json({
    project: {
      id: row.id,
      kind: row.kind,
      name: row.name,
      data: JSON.parse(row.dataJson),
      updatedAt: row.updatedAt
    }
  });
});

projectRoutes.put('/:kind/:name', requireAuth, (req, res) => {
  const kind = String(req.params.kind || '').trim();
  const name = String(req.params.name || '').trim().slice(0, 80);

  if (!VALID_KINDS.has(kind)) {
    return res.status(400).json({ error: 'Project kind must be iot, electronics, or vlsi.' });
  }
  if (!name) {
    return res.status(400).json({ error: 'Project name is required.' });
  }

  const data = req.body?.data;
  if (data === undefined || data === null || typeof data !== 'object') {
    return res.status(400).json({ error: 'Project data object is required.' });
  }

  const serialized = JSON.stringify(data);
  if (Buffer.byteLength(serialized, 'utf8') > MAX_JSON_BYTES) {
    return res.status(413).json({ error: 'Project data exceeds 512 KB limit.' });
  }

  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO projects (user_id, kind, name, data_json, updated_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (user_id, kind, name) DO UPDATE SET
      data_json = excluded.data_json,
      updated_at = excluded.updated_at
  `).run(req.user.id, kind, name, serialized, now);

  const row = db.prepare(`
    SELECT id, kind, name, updated_at AS updatedAt
    FROM projects WHERE user_id = ? AND kind = ? AND name = ?
  `).get(req.user.id, kind, name);

  res.json({ project: { ...row, data } });
});

projectRoutes.delete('/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const r = db.prepare('DELETE FROM projects WHERE id = ? AND user_id = ?').run(id, req.user.id);
  if (r.changes === 0) {
    return res.status(404).json({ error: 'Project not found.' });
  }
  res.json({ ok: true });
});

module.exports = {
  authRoutes,
  settingsRoutes,
  progressRoutes,
  assignmentRoutes,
  facultyRoutes,
  questionRoutes,
  projectRoutes
};
