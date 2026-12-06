# JobPortal / SELUMUN — Job Portal with Resume Matching

A full-stack job portal with a working skill-matching engine. Frontend and backend are now fully wired together — every button calls a real API endpoint, every page loads real data.

## What was fixed

Your original zip had the frontend and backend built separately with no connection between them — pages used hardcoded sample data, forms had no submit handlers, and the backend routes had some file mix-ups (e.g. job routes were pointing at the auth controller). This version:

- Wires every page to the real backend via `fetch()` calls (see the `<script>` block at the bottom of each HTML file)
- Fixes the job/auth controller mismatch in the routes
- Adds an in-memory data fallback, so the whole thing runs and can be demoed **without installing MySQL**
- Adds real JWT auth checks on every protected page (you get redirected to login if your token is missing/expired)
- Implements the actual skill-matching algorithm (`backend/utils/matchingEngine.js`) instead of random/fake percentages

## Folder structure

```
backend/
  server.js                 — Express app entry point
  .env                       — config (PORT, DB credentials, JWT secret)
  config/db.js               — MySQL pool (optional — app works without it)
  middleware/auth.js         — JWT verification
  middleware/upload.js       — multer file upload config
  controllers/               — business logic for auth, jobs, applications, resume
  routes/                    — Express route definitions
  utils/matchingEngine.js    — skill-matching scoring logic
  uploads/resumes/           — uploaded resume files land here

frontend/
  LOGIN_PAGE.html             — login + register (tabbed)
  job_seeker_dashboard.html   — job seeker home: stats, recommended jobs, recent applications
  job_matching_system.html    — searchable/filterable job board with live match scoring
  applications.html           — job seeker's application history + status timeline
  resume_upload_analysis.html — resume upload, ATS scoring, skill extraction, best matches
  admin-dashboard.html        — admin overview: users, jobs, system reports
  manage-jobs.html            — full CRUD for job postings (create/edit/delete)
```

## Running it

**1. Backend**
```bash
cd backend
npm install
npm run dev        # or: npm start
```
Server starts at `http://localhost:5000`. You'll see in the console whether MySQL connected — if it didn't, that's fine, it automatically falls back to in-memory demo data covering users, jobs, and applications.

**2. Frontend**
Just open `frontend/LOGIN_PAGE.html` directly in your browser (double-click it, or use a simple static server like VS Code's "Live Server" extension). No build step needed — it's plain HTML/CSS/JS.

> The frontend calls `http://localhost:5000/api/...`, so the backend must be running first.

## Demo accounts (work immediately, no DB needed)

| Role        | Email                  | Password      |
|-------------|------------------------|----------------|
| Job Seeker  | john@email.com         | password123    |
| Employer    | admin@abctech.com      | employer123    |
| Admin       | admin@jobportal.com    | admin123        |

## Connecting real MySQL (optional)

The app runs fine on in-memory data for demos. To persist data properly, set up MySQL and create a `users` table matching the shape in `authController.js` (`id, fullname, email, password, role, created_at`), then fill in `backend/.env` with your DB credentials. The code already tries the DB first and only falls back to memory if the query fails — no code changes needed.

## How the resume matching works

`backend/utils/matchingEngine.js` does case-insensitive, substring-tolerant comparison between a candidate's skill list and a job's required skills:

```
score = (number of job skills the candidate has) / (total job skills required) × 100
```

This feeds both the job-matching page (ranks jobs by fit) and the resume-analysis page (ranks the candidate's best-fit jobs after upload).

## API quick reference

| Method | Endpoint                          | Auth | Purpose |
|--------|-----------------------------------|------|---------|
| POST   | /api/auth/register                | No   | Create account |
| POST   | /api/auth/login                   | No   | Login, get JWT |
| GET    | /api/auth/profile                 | Yes  | Current user info |
| GET    | /api/auth/users                   | Yes  | List all users (admin) |
| GET    | /api/jobs                         | No   | List jobs (supports ?search, ?type, ?status) |
| GET    | /api/jobs/:id                     | No   | Single job |
| POST   | /api/jobs                         | Yes  | Create job |
| PUT    | /api/jobs/:id                     | Yes  | Update job |
| DELETE | /api/jobs/:id                     | Yes  | Delete job |
| GET    | /api/jobs/stats                   | No   | Job counts |
| POST   | /api/applications/apply           | Yes  | Apply to a job |
| GET    | /api/applications/my              | Yes  | Logged-in user's applications |
| GET    | /api/applications/stats           | Yes  | Logged-in user's application stats |
| GET    | /api/applications/all             | Yes  | All applications (admin) |
| GET    | /api/applications/job/:jobId       | Yes  | Applicants for one job, ranked by match |
| PUT    | /api/applications/:id/status      | Yes  | Update application status |
| POST   | /api/resume/upload                | Yes  | Upload resume file |
| POST   | /api/resume/analyze               | Yes  | Score + extract skills from resume text |
| GET    | /api/resume/match                 | Yes  | Rank jobs against given skills |

## Tested

The backend was started and hit directly with curl before packaging: health check, job listing, login, authenticated stats, and resume matching all returned correct, real data (not placeholders).
