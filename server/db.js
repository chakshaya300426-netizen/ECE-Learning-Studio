const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(ROOT, 'data'));
const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || path.join(ROOT, 'uploads'));

const DB_PATH = path.resolve(process.env.DB_PATH || path.join(DATA_DIR, 'wavelength.db'));
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = DELETE;');

function hashPasswordSync(password, saltHex) {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return { salt, hash };
}

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'faculty')),
      theme TEXT NOT NULL DEFAULT 'light' CHECK (theme IN ('light', 'dark')),
      calm_mode INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT UNIQUE NOT NULL,
      expires_at INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS lesson_progress (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      lesson_id TEXT NOT NULL,
      completed INTEGER NOT NULL DEFAULT 0,
      quiz_answer TEXT,
      quiz_correct INTEGER,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (user_id, lesson_id)
    );

    CREATE TABLE IF NOT EXISTS assignments (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      tag TEXT NOT NULL,
      description TEXT NOT NULL,
      due_label TEXT NOT NULL,
      max_points INTEGER NOT NULL DEFAULT 20,
      rubric_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      assignment_id TEXT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('in_progress', 'submitted', 'graded', 'revision_requested')),
      notes TEXT NOT NULL DEFAULT '',
      confirmed_own_work INTEGER NOT NULL DEFAULT 1,
      score REAL,
      feedback TEXT NOT NULL DEFAULT '',
      graded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      submitted_at TEXT,
      graded_at TEXT,
      updated_at TEXT NOT NULL,
      UNIQUE (assignment_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS submission_files (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      submission_id INTEGER NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
      original_name TEXT NOT NULL,
      stored_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      uploaded_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      text TEXT NOT NULL,
      answer TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL CHECK (kind IN ('iot', 'electronics', 'vlsi')),
      name TEXT NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (user_id, kind, name)
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT UNIQUE NOT NULL,
      expires_at INTEGER NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
    CREATE INDEX IF NOT EXISTS idx_submissions_assignment ON submissions(assignment_id);
    CREATE INDEX IF NOT EXISTS idx_questions_user ON questions(user_id);
    CREATE INDEX IF NOT EXISTS idx_projects_user ON projects(user_id);
  `);
}

function seedData() {
  const now = new Date().toISOString();

  const existingAssignment = db.prepare('SELECT id FROM assignments WHERE id = ?').get('voltage-divider');
  if (!existingAssignment) {
    const rubric = [
      { criterion: 'Circuit is correctly built and labelled', points: 5 },
      { criterion: 'Calculation and units are correct', points: 5 },
      { criterion: 'Simulation evidence is clear', points: 5 },
      { criterion: 'Explanation compares expected and measured output', points: 5 }
    ];
    db.prepare(`
      INSERT INTO assignments (id, title, tag, description, due_label, max_points, rubric_json)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      'voltage-divider',
      'Build and analyse a voltage divider',
      'CIRCUIT FUNDAMENTALS · FOUNDATION',
      'Use a circuit simulator to build a voltage divider. Calculate the expected output voltage, simulate the circuit, then compare your calculated value with the simulated result.',
      '26 December · 11:59 PM',
      20,
      JSON.stringify(rubric)
    );
  }

  const ensureUser = (email, name, password, role) => {
    const found = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (found) return found.id;
    const { salt, hash } = hashPasswordSync(password);
    const res = db.prepare(`
      INSERT INTO users (email, name, password_salt, password_hash, role, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(email, name, salt, hash, role, now);
    return Number(res.lastInsertRowid);
  };

  ensureUser('ananya@wavelength.edu', 'Ananya Sharma', 'student123', 'student');
  ensureUser('faculty@wavelength.edu', 'Dr. Rao', 'faculty123', 'faculty');
  const rohanId = ensureUser('rohan@wavelength.edu', 'Rohan Mehta', 'student123', 'student');

  const rohanSub = db.prepare('SELECT id FROM submissions WHERE assignment_id = ? AND user_id = ?').get('voltage-divider', rohanId);
  if (!rohanSub) {
    db.prepare(`
      INSERT INTO submissions (assignment_id, user_id, status, notes, confirmed_own_work, submitted_at, updated_at)
      VALUES (?, ?, 'submitted', ?, 1, ?, ?)
    `).run(
      'voltage-divider',
      rohanId,
      'Built a 9 V divider with two 1 kΩ resistors. Calculated Vout = 4.50 V; simulated Vout = 4.49 V.',
      now,
      now
    );
  }
}

initSchema();
seedData();

// Clean up expired sessions periodically on startup.
db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now());

module.exports = { db, ROOT, DATA_DIR, UPLOAD_DIR, hashPasswordSync };

