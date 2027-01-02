const express = require('express');
const path = require('node:path');
const { ROOT } = require('./db');
const { attachUser } = require('./auth');

const {
  authRoutes,
  settingsRoutes,
  progressRoutes,
  assignmentRoutes,
  facultyRoutes,
  questionRoutes,
  projectRoutes
} = require('./routes');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const IS_CLOUD = Boolean(
  process.env.RENDER ||
  process.env.RAILWAY_ENVIRONMENT ||
  process.env.FLY_APP_NAME ||
  process.env.NODE_ENV === 'production'
);
if (IS_CLOUD) app.set('trust proxy', 1);

app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

// Basic security headers for same-origin app.
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(attachUser);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'wavelength-backend', time: new Date().toISOString() });
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/progress', progressRoutes);
app.use('/api/assignments', assignmentRoutes);
app.use('/api/faculty', facultyRoutes);
app.use('/api/questions', questionRoutes);
app.use('/api/projects', projectRoutes);

// Explicitly block direct HTTP access to server internals, DB, uploads, and configs.
const BLOCKED_PREFIXES = ['/server', '/data', '/uploads', '/node_modules', '/.git', '/package.json', '/package-lock.json', '/.gitignore', '/README.md', '/dockerfile'];
app.use((req, res, next) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'API endpoint not found.' });
  }
  const normalized = req.path.toLowerCase();
  if (BLOCKED_PREFIXES.some((p) => normalized === p || normalized.startsWith(p + '/'))) {
    return res.status(404).send('Not found');
  }
  next();
});

// Serve static frontend files from workspace root.
app.use(express.static(ROOT, {
  dotfiles: 'deny',
  index: 'index.html'
}));

// Global error handler
app.use((err, _req, res, _next) => {
  console.error('[server error]', err);
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }
  res.status(500).json({ error: 'Internal server error.' });
});

const HOST = process.env.HOST || '0.0.0.0';
app.listen(PORT, HOST, () => {
  console.log(`Wavelength server running at http://localhost:${PORT}`);
});

