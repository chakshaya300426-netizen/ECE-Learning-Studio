const express = require('express');
const { db } = require('../db');
const { requireAuth } = require('../auth');

const router = express.Router();

router.get('/', requireAuth, (req, res) => {
  res.json({
    theme: req.user.theme,
    calmMode: req.user.calmMode
  });
});

router.put('/', requireAuth, (req, res) => {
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

module.exports = router;

