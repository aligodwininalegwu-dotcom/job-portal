const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");

const { explainMatch, extractSkillsFromText, calculateMatchScore } = require("../utils/matchingEngine");
const { analyzeResumeText, extractText } = require("../utils/resumeParser");
const app = require("../server");

let server, base;
before(async () => {
  await new Promise(r => { server = app.listen(0, r); });
  base = `http://localhost:${server.address().port}`;
});
after(() => server.close());

async function call(method, url, body, token) {
  const res = await fetch(base + url, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  return { status: res.status, data: await res.json() };
}
const login = async (email, password) => (await call("POST", "/api/auth/login", { email, password })).data.token;

// ---- matching engine -------------------------------------------------------

test("a full skill match with matching wording scores very high", () => {
  const r = explainMatch(
    { skills: ["HTML", "CSS", "JavaScript", "React", "TypeScript"], text: "Frontend developer building web applications with React and TypeScript" },
    { title: "Frontend Developer", description: "Build web applications with React and TypeScript", skills: ["HTML", "CSS", "JavaScript", "React", "TypeScript"] }
  );
  assert.ok(r.percent >= 85, `got ${r.percent}`);
  assert.deepEqual(r.missingSkills, []);
});

test("missing skills are listed and explained", () => {
  const r = explainMatch({ skills: ["HTML", "CSS"] }, { title: "Dev", description: "", skills: ["HTML", "CSS", "React", "TypeScript"] });
  assert.deepEqual(r.missingSkills, ["React", "TypeScript"]);
  assert.match(r.reasons.join(" "), /Missing: React, TypeScript/);
});

test("score parts add up to the total and explain themselves", () => {
  const r = explainMatch({ skills: ["Node.js", "MySQL"], text: "Backend work" }, { title: "Backend Developer", description: "APIs", skills: ["Node.js", "MySQL", "AWS"] });
  const sum = r.breakdown.skills.earned + r.breakdown.relevance.earned + r.breakdown.depth.earned;
  assert.ok(Math.abs(sum - r.percent) <= 1);
  for (const part of Object.values(r.breakdown)) assert.ok(part.reason.length > 5);
});

test("aliases count as the same skill (JS = JavaScript, node = Node.js)", () => {
  const r = explainMatch({ skills: ["js", "node", "reactjs"] }, { title: "", description: "", skills: ["JavaScript", "Node.js", "React"] });
  assert.equal(r.totalMatched, 3);
});

test("short skills do not match inside longer words (R vs React)", () => {
  assert.deepEqual(extractSkillsFromText("Experienced with React and Redux"), ["React", "Redux"]);
  assert.ok(extractSkillsFromText("I use R and Python for analysis").includes("R"));
});

test("a job with no listed skills gives full skill credit", () => {
  const r = explainMatch({ skills: [] }, { title: "Helper", description: "", skills: [] });
  assert.equal(r.breakdown.skills.earned, 70);
});

test("unrelated skills earn no depth credit when nothing required is met", () => {
  const r = explainMatch({ skills: ["HTML", "CSS", "React", "Git", "MySQL"] }, { title: "Designer", description: "", skills: ["Figma", "Wireframing"] });
  assert.equal(r.breakdown.depth.earned, 0);
  assert.equal(r.percent, 0);
});

test("the simple wrapper scores on skill coverage alone", () => {
  assert.equal(calculateMatchScore(["HTML", "CSS"], ["HTML", "CSS", "React", "Vue"]).percent, 50);
});

// ---- resume reading --------------------------------------------------------

test("a TXT resume is read and analysed", async () => {
  const f = path.join(os.tmpdir(), `resume-${Date.now()}.txt`);
  fs.writeFileSync(f, "Jane. jane@mail.com. Summary: backend engineer. Experience: built Node.js APIs with MySQL. Education: BSc. Projects on GitHub.");
  const text = await extractText(f, "resume.txt");
  fs.unlinkSync(f);
  const skills = extractSkillsFromText(text);
  assert.ok(skills.includes("Node.js") && skills.includes("MySQL"));
  const a = analyzeResumeText(text, skills);
  assert.ok(a.sections.contact && a.sections.experience && a.sections.education);
});

test("old .doc files are refused with a helpful message", async () => {
  const f = path.join(os.tmpdir(), `old-${Date.now()}.doc`);
  fs.writeFileSync(f, "x");
  await assert.rejects(() => extractText(f, "old.doc"), /docx/);
  fs.unlinkSync(f);
});

// ---- access control --------------------------------------------------------

test("login works and bad passwords are rejected", async () => {
  assert.equal((await call("POST", "/api/auth/login", { email: "john@email.com", password: "password123" })).status, 200);
  assert.equal((await call("POST", "/api/auth/login", { email: "john@email.com", password: "nope" })).status, 401);
});

test("nobody can register themselves as admin", async () => {
  const r = await call("POST", "/api/auth/register", { fullname: "Sneaky", email: "sneaky@x.com", password: "secret1", role: "admin" });
  assert.equal(r.status, 400);
});

test("only admins can list users", async () => {
  const seeker = await login("john@email.com", "password123");
  const admin = await login("admin@jobportal.com", "admin123");
  assert.equal((await call("GET", "/api/auth/users", null, seeker)).status, 403);
  assert.equal((await call("GET", "/api/auth/users", null, admin)).status, 200);
});

test("job seekers cannot post jobs; employers can", async () => {
  const seeker = await login("john@email.com", "password123");
  const employer = await login("admin@abctech.com", "employer123");
  const job = { title: "QA Tester", location: "Lagos", skills: "Selenium, Jest" };
  assert.equal((await call("POST", "/api/jobs", job, seeker)).status, 403);
  assert.equal((await call("POST", "/api/jobs", job, employer)).status, 201);
});

test("an employer cannot edit another employer's job", async () => {
  const other = await login("hr@techsolutions.com", "employer123");
  // Job 1 belongs to ABC Technologies.
  assert.equal((await call("PUT", "/api/jobs/1", { title: "Hacked" }, other)).status, 403);
});

// ---- applying and ranking --------------------------------------------------

test("applying without a resume is refused", async () => {
  const reg = await call("POST", "/api/auth/register", { fullname: "New Person", email: `new${Date.now()}@x.com`, password: "secret1", role: "job_seeker" });
  const r = await call("POST", "/api/applications/apply", { job_id: 1 }, reg.data.token);
  assert.equal(r.status, 400);
  assert.equal(r.data.needsResume, true);
});

test("applying uses the saved resume, and duplicates are blocked", async () => {
  const amaka = await login("amaka@email.com", "password123");
  const first = await call("POST", "/api/applications/apply", { job_id: 3 }, amaka);
  assert.equal(first.status, 201);
  assert.ok(first.data.application.match_score > 50);
  assert.equal((await call("POST", "/api/applications/apply", { job_id: 3 }, amaka)).status, 409);
});

test("applicants are ranked best match first, and only the owner sees them", async () => {
  const employer = await login("admin@abctech.com", "employer123");
  const other = await login("hr@techsolutions.com", "employer123");
  const list = (await call("GET", "/api/applications/job/3", null, employer)).data;
  assert.ok(list.length >= 2);
  for (let i = 1; i < list.length; i++) assert.ok(list[i - 1].match_score >= list[i].match_score);
  assert.equal(list[0].rank, 1);
  assert.equal(list[0].seeker_name, "Amaka Obi");
  assert.equal((await call("GET", "/api/applications/job/3", null, other)).status, 403);
});

test("employers only see applications to their own jobs", async () => {
  const other = await login("hr@techsolutions.com", "employer123");
  const all = (await call("GET", "/api/applications/all", null, other)).data;
  assert.ok(all.every(a => a.job_id === 2 || a.job_id === 4));
});

// ---- password, saved jobs, fit check, notifications ----------------------------

test("changing a password needs the right current one and works", async () => {
  const reg = await call("POST", "/api/auth/register", { fullname: "Pw Test", email: `pw${Date.now()}@x.com`, password: "oldpass1", role: "job_seeker" });
  const t = reg.data.token, email = reg.data.user.email;
  assert.equal((await call("PUT", "/api/auth/password", { current: "wrong", next: "newpass123" }, t)).status, 401);
  assert.equal((await call("PUT", "/api/auth/password", { current: "oldpass1", next: "short" }, t)).status, 400);
  assert.equal((await call("PUT", "/api/auth/password", { current: "oldpass1", next: "newpass123" }, t)).status, 200);
  assert.equal((await call("POST", "/api/auth/login", { email, password: "oldpass1" })).status, 401);
  assert.equal((await call("POST", "/api/auth/login", { email, password: "newpass123" })).status, 200);
});

test("saving a job toggles and shows up in matches", async () => {
  const john = await login("john@email.com", "password123");
  assert.equal((await call("POST", "/api/resume/saved/2", null, john)).data.saved, true);
  const m = (await call("GET", "/api/resume/match", null, john)).data.matches.find(x => x.job.id === 2);
  assert.equal(m.saved, true);
  assert.equal((await call("POST", "/api/resume/saved/2", null, john)).data.saved, false);
  assert.equal((await call("POST", "/api/resume/saved/999", null, john)).status, 404);
});

test("pasting a job description explains how well you fit", async () => {
  const john = await login("john@email.com", "password123");
  const r = await call("POST", "/api/resume/check", { job_text: "Senior Frontend Engineer. You will build web apps with React, TypeScript and CSS, and deploy with Docker and AWS." }, john);
  assert.equal(r.status, 200);
  assert.ok(r.data.detectedSkills.includes("React") && r.data.detectedSkills.includes("Docker"));
  assert.ok(r.data.missingSkills.includes("Docker"));
  assert.ok(r.data.breakdown.skills.reason.length > 5);
  assert.equal((await call("POST", "/api/resume/check", { job_text: "too short" }, john)).status, 400);
});

test("employers are notified of applications and seekers of decisions", async () => {
  const employer = await login("hr@techsolutions.com", "employer123");
  const amaka = await login("amaka@email.com", "password123");
  await call("POST", "/api/applications/apply", { job_id: 2 }, amaka);
  const inbox = (await call("GET", "/api/notifications", null, employer)).data;
  assert.ok(inbox.unread >= 1);
  assert.match(inbox.notifications[0].text, /Amaka Obi applied for Backend Developer/);

  const apps = (await call("GET", "/api/applications/job/2", null, employer)).data;
  const mine = apps.find(a => a.seeker_name === "Amaka Obi");
  await call("PUT", `/api/applications/${mine.id}/status`, { status: "shortlisted" }, employer);
  const seekerInbox = (await call("GET", "/api/notifications", null, amaka)).data;
  assert.match(seekerInbox.notifications[0].text, /Backend Developer was marked shortlisted/);

  await call("POST", "/api/notifications/read", null, employer);
  assert.equal((await call("GET", "/api/notifications", null, employer)).data.unread, 0);
});

// ---- email alerts -------------------------------------------------------------

test("emails go to real accounts on apply and on decision, never to demo accounts", async () => {
  const mailer = require("../utils/mailer");
  const sent = [];
  mailer.setTransport({ sendMail: async m => { sent.push(m); } });
  try {
    const stamp = Date.now();
    const emp = await call("POST", "/api/auth/register", { fullname: "Mail Employer", email: `emp${stamp}@mail-test.com`, password: "secret12", role: "employer" });
    const seek = await call("POST", "/api/auth/register", { fullname: "Mail Seeker", email: `seek${stamp}@mail-test.com`, password: "secret12", role: "job_seeker" });
    const job = await call("POST", "/api/jobs", { title: "Mail Job", location: "Lagos", skills: "React, Git" }, emp.data.token);
    await call("PUT", "/api/resume/skills", { skills: "React, Git" }, seek.data.token);

    const ap = await call("POST", "/api/applications/apply", { job_id: job.data.job.id }, seek.data.token);
    assert.equal(ap.status, 201);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].to, `emp${stamp}@mail-test.com`);
    assert.match(sent[0].subject, /New applicant for Mail Job/);
    assert.match(sent[0].html, /Mail Seeker applied for Mail Job/);

    await call("PUT", `/api/applications/${ap.data.application.id}/status`, { status: "shortlisted" }, emp.data.token);
    assert.equal(sent.length, 2);
    assert.equal(sent[1].to, `seek${stamp}@mail-test.com`);
    assert.match(sent[1].subject, /shortlisted/);

    // The demo employer must not get real email.
    const before = sent.length;
    const amaka = await login("amaka@email.com", "password123");
    await call("POST", "/api/applications/apply", { job_id: 1 }, amaka);
    assert.equal(sent.length, before);
  } finally {
    mailer.setTransport(null);
  }
});

test("a failing mail server never breaks the request", async () => {
  const mailer = require("../utils/mailer");
  mailer.setTransport({ sendMail: async () => { throw new Error("SMTP down"); } });
  try {
    const t = await login("amaka@email.com", "password123");
    // Already applied to 3 and 2 earlier; a duplicate is a clean 409, not a crash.
    const r = await call("POST", "/api/applications/apply", { job_id: 3 }, t);
    assert.ok([201, 409].includes(r.status));
    const emp = await call("POST", "/api/auth/register", { fullname: "Down Employer", email: `down${Date.now()}@mail-test.com`, password: "secret12", role: "employer" });
    const seek = await call("POST", "/api/auth/register", { fullname: "Down Seeker", email: `dseek${Date.now()}@mail-test.com`, password: "secret12", role: "job_seeker" });
    const job = await call("POST", "/api/jobs", { title: "Down Job", location: "Lagos", skills: "Git" }, emp.data.token);
    await call("PUT", "/api/resume/skills", { skills: "Git" }, seek.data.token);
    assert.equal((await call("POST", "/api/applications/apply", { job_id: job.data.job.id }, seek.data.token)).status, 201);
  } finally {
    mailer.setTransport(null);
  }
});
