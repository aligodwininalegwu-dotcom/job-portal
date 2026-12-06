# JobPortal

A job portal with an **explainable** resume-matching engine. Job seekers upload a real resume, employers post jobs and see applicants ranked by fit, and admins oversee everything.

## Run it

```
cd backend
npm install
npm start
```

Open http://localhost:5000. The server also serves the website, so there is nothing else to start.
MySQL is optional: with no database the portal runs on built-in demo data.

## Demo accounts

| Role | Email | Password |
|---|---|---|
| Job seeker | john@email.com | password123 |
| Employer | admin@abctech.com | employer123 |
| Admin | admin@jobportal.com | admin123 |

## What it does

- **Explainable matching.** Every score is 70% skills + 20% wording relevance + 10% extra depth, and the portal shows each part with a plain-English reason, the skills you have, and the ones you are missing.
- **Reads real resumes.** PDF, DOCX and TXT are parsed for text; skills are detected (with aliases such as JS = JavaScript) and the resume is checked for sections and ATS-readiness.
- **Ranked applicants.** Employers see applicants best-match-first with the reasons, and can mark them reviewed, shortlisted or rejected.
- **Role checks on the server.** Seekers, employers and admins can only reach their own routes; employers can only edit their own jobs; nobody can register as admin.

## Tests

```
cd backend
npm test
```

19 tests cover the matcher, resume reading, role permissions, applying and ranking.

## Structure

```
backend/   Express API (auth, jobs, resume, applications) + utils/matchingEngine.js
frontend/  7 pages + assets/app.css and assets/app.js (shared design system)
```
