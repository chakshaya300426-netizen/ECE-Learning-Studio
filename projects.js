const express = require('express');
const { db } = require('../db');
const { requireAuth } = require('../auth');

const router = express.Router();
const VALID_KINDS = new Set(['iot', 'electronics', 'vlsi']);
const MAX_JSON_BYTES = 512 * 1024; // 512 KB per saved workbench project

router.get('/', requireAuth, (req, res) => {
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

router.get('/:id', requireAuth, (req, res) => {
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

router.put('/:kind/:name', requireAuth, (req, res) => {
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

router.delete('/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const r = db.prepare('DELETE FROM projects WHERE id = ? AND user_id = ?').run(id, req.user.id);
  if (r.changes === 0) {
    return res.status(404).json({ error: 'Project not found.' });
  }
  res.json({ ok: true });
});

module.exports = router;

