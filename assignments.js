const express = require('express');
const multer = require('multer');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { db, UPLOAD_DIR } = require('../db');
const { requireAuth } = require('../auth');

const router = express.Router();

const ALLOWED_EXTS = new Set([
  '.pdf', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg',
  '.txt', '.md', '.csv', '.json', '.ino', '.c', '.cpp', '.h',
  '.v', '.sv', '.asc', '.spice', '.cir', '.zip'
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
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

router.get('/files/:fileId', requireAuth, (req, res) => {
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

router.get('/', (req, res) => {
  const rows = db.prepare('SELECT * FROM assignments ORDER BY title ASC').all();
  res.json({
    assignments: rows.map((r) => formatAssignment(r, req.user?.id || null))
  });
});

router.get('/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM assignments WHERE id = ?').get(req.params.id);
  if (!row) {
    return res.status(404).json({ error: 'Assignment not found.' });
  }
  res.json({ assignment: formatAssignment(row, req.user?.id || null) });
});

router.post('/:id/submit', requireAuth, (req, res, next) => {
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

module.exports = router;

