const express = require('express');
const { db } = require('../db');
const { requireFaculty } = require('../auth');

const router = express.Router();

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

router.get('/submissions', requireFaculty, (req, res) => {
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

router.post('/submissions/:submissionId/grade', requireFaculty, (req, res) => {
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

router.post('/submissions/:submissionId/request-revision', requireFaculty, (req, res) => {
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

module.exports = router;

