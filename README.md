# Wavelength — ECE Learning Studio (Full-Stack)

Node.js + Express + SQLite backend serving the Wavelength frontend and persisting all data server-side.

## Requirements
- Node.js **22.5+** (uses the built-in `node:sqlite` module — no native compiler needed)

## Setup & Run
```bash
npm install
npm start
```

For auto-reload during development:
```bash
npm run dev
```

Open **http://127.0.0.1:3000** in your browser.

## Demo Accounts (seeded automatically on first run)
| Role | Email | Password |
|------|-------|----------|
| Student | `ananya@wavelength.edu` | `student123` |
| Faculty | `faculty@wavelength.edu` | `faculty123` |

## Storage Paths
- SQLite database: `data/wavelength.db`
- Uploaded assignment files: `uploads/`

Both folders are ignored by git (`data/` is created on startup and `uploads/` is created on the first file upload). Direct HTTP access to `/server`, `/data`, `/uploads`, and config files is blocked.

## REST API Endpoints
### Auth & Account
- `GET /api/auth/me` — Get current signed-in user
- `POST /api/auth/signup` — Create student account `{ name, email, password, keepLoggedIn }`
- `POST /api/auth/login` — Sign in `{ email, password, keepLoggedIn }`
- `POST /api/auth/logout` — Clear session
- `PATCH /api/auth/profile` — Update display name `{ name }`
- `POST /api/auth/password` — Change password `{ oldPassword, newPassword }`
- `POST /api/auth/forgot` — Generate 15-min password reset token `{ email }` (returned in dev mode)
- `POST /api/auth/reset` — Reset password `{ token, newPassword }`
- `DELETE /api/auth/account` — Delete account and uploaded files

### Settings
- `GET /api/settings` — Fetch theme and calm mode
- `PUT /api/settings` — Update `{ theme, calmMode }`

### Learning Progress
- `GET /api/progress` — Fetch lesson completion and stats
- `POST /api/progress/lessons/:lessonId` — Mark complete and/or check `{ quizAnswer, completed }`
- `DELETE /api/progress` — Reset learning progress and submissions

### Assignments & Uploads
- `GET /api/assignments` — List assignments (plus current user's submission if signed in)
- `GET /api/assignments/:id` — Get single assignment
- `POST /api/assignments/:id/submit` — Submit/update with `multipart/form-data` (`files`, `notes`, `confirmOwnWork`)
- `GET /api/assignments/files/:fileId` — Authorized file download (owner or faculty)

### Faculty Review (faculty role required)
- `GET /api/faculty/submissions` — Queue & aggregate class stats
- `POST /api/faculty/submissions/:submissionId/grade` — Grade submission `{ score, feedback }`
- `POST /api/faculty/submissions/:submissionId/request-revision` — Request revision `{ feedback }`

### Questions
- `GET /api/questions` — Current user's questions (`?all=1` for faculty)
- `POST /api/questions` — Ask/save a question `{ text }`
- `POST /api/questions/:id/answer` — Faculty answer `{ answer }`
- `DELETE /api/questions/:id` — Delete question

### Workbench Projects
- `GET /api/projects?kind=iot|electronics|vlsi` — List saved projects
- `GET /api/projects/:id` — Load single project
- `PUT /api/projects/:kind/:name` — Save/overwrite project `{ data }`
- `DELETE /api/projects/:id` — Delete project

