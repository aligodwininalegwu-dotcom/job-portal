/**
 * In-memory data store. Seeded with demo data so the whole portal runs and can
 * be demonstrated with no database. (MySQL is still used for users when it is
 * configured and reachable; see controllers/authController.js.)
 */
const bcrypt = require("bcryptjs");

const day = n => new Date(Date.now() - n * 864e5).toISOString().split("T")[0];

const store = {
  users: [
    { id: 1, fullname: "John Doe", email: "john@email.com", password: bcrypt.hashSync("password123", 10), role: "job_seeker", created_at: day(30) },
    { id: 2, fullname: "ABC Technologies", email: "admin@abctech.com", password: bcrypt.hashSync("employer123", 10), role: "employer", created_at: day(60) },
    { id: 3, fullname: "Admin User", email: "admin@jobportal.com", password: bcrypt.hashSync("admin123", 10), role: "admin", created_at: day(90) },
    { id: 4, fullname: "Tech Solutions", email: "hr@techsolutions.com", password: bcrypt.hashSync("employer123", 10), role: "employer", created_at: day(45) },
    { id: 5, fullname: "Amaka Obi", email: "amaka@email.com", password: bcrypt.hashSync("password123", 10), role: "job_seeker", created_at: day(12) }
  ],
  nextUserId: 6,

  jobs: [
    { id: 1, owner_id: 2, title: "Frontend Developer", company: "ABC Technologies", location: "Lagos, Nigeria", salary: "₦500,000/month", job_type: "Full Time", description: "We are looking for a skilled Frontend Developer to build beautiful, fast web applications with React and TypeScript.", skills: ["HTML", "CSS", "JavaScript", "React", "TypeScript"], status: "open", posted_at: day(5) },
    { id: 2, owner_id: 4, title: "Backend Developer", company: "Tech Solutions", location: "Port Harcourt, Nigeria", salary: "₦650,000/month", job_type: "Full Time", description: "Join our backend team to build scalable REST APIs and database systems on Node.js.", skills: ["Node.js", "Express.js", "MySQL", "MongoDB", "AWS"], status: "open", posted_at: day(4) },
    { id: 3, owner_id: 2, title: "UI/UX Designer", company: "ABC Technologies", location: "Abuja, Nigeria", salary: "₦400,000/month", job_type: "Contract", description: "Design beautiful, user-centered interfaces. You will run user research, wireframe and prototype in Figma.", skills: ["Figma", "Adobe XD", "Wireframing", "Prototyping"], status: "open", posted_at: day(3) },
    { id: 4, owner_id: 4, title: "Data Analyst", company: "Tech Solutions", location: "Lagos, Nigeria", salary: "₦450,000/month", job_type: "Full Time", description: "Analyze business data and provide actionable insights with dashboards and SQL.", skills: ["Python", "SQL", "Tableau", "Excel", "Power BI"], status: "closed", posted_at: day(20) }
  ],
  nextJobId: 5,

  applications: [
    { id: 1, job_id: 1, seeker_id: 1, status: "shortlisted", match: null, applied_at: day(4) },
    { id: 2, job_id: 3, seeker_id: 1, status: "reviewed", match: null, applied_at: day(2) }
  ],
  nextAppId: 3,

  saved: [],           // { user_id, job_id }
  notifications: [],   // { id, user_id, text, link, read, created_at }
  nextNotifId: 1,

  // userId -> { skills, text, filename, uploaded_at, analysis }
  profiles: new Map()
};

// Seed resumes so the demo shows real, differing match scores.
store.profiles.set(1, {
  filename: "john-doe-resume.txt",
  uploaded_at: day(6),
  skills: ["HTML", "CSS", "JavaScript", "React", "Git", "MySQL"],
  text: "John Doe. Frontend developer experienced building responsive React web applications with HTML, CSS and JavaScript. Uses Git daily and MySQL for data. BSc Computer Science.",
  analysis: null
});
store.profiles.set(5, {
  filename: "amaka-obi-resume.txt",
  uploaded_at: day(3),
  skills: ["Figma", "Wireframing", "Prototyping", "User Research"],
  text: "Amaka Obi. Product designer focused on user research, wireframing and prototyping in Figma. Designs accessible, user-centered interfaces.",
  analysis: null
});

/**
 * Persistence (only when DATABASE_URL is set, e.g. on Vercel + Neon).
 * The whole portal state is kept as one JSON document in a Postgres table.
 * It is loaded at the start of every request and saved before a changing
 * request answers, so separate serverless instances always agree.
 */
const FIELDS = ["users", "nextUserId", "jobs", "nextJobId", "applications", "nextAppId", "saved", "notifications", "nextNotifId"];
const DEFAULTS = { saved: [], notifications: [], nextNotifId: 1 };
store.persistent = !!process.env.DATABASE_URL;

let pool;
const getPool = () => {
  if (!pool) {
    const { Pool } = require("pg");
    pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1, idleTimeoutMillis: 10000 });
  }
  return pool;
};

const snapshot = () => {
  const out = {};
  for (const f of FIELDS) out[f] = store[f];
  out.profiles = [...store.profiles.entries()];
  return out;
};

store.load = async () => {
  if (!store.persistent) return;
  const db = getPool();
  await db.query("CREATE TABLE IF NOT EXISTS jp_state (id INT PRIMARY KEY, data JSONB NOT NULL)");
  const { rows } = await db.query("SELECT data FROM jp_state WHERE id = 1");
  if (!rows.length) {
    // First ever run: store the demo data.
    await db.query("INSERT INTO jp_state (id, data) VALUES (1, $1) ON CONFLICT (id) DO NOTHING", [JSON.stringify(snapshot())]);
    return;
  }
  const data = rows[0].data;
  for (const f of FIELDS) store[f] = data[f] ?? DEFAULTS[f];
  store.profiles = new Map(data.profiles || []);
};

store.save = async () => {
  if (!store.persistent) return;
  await getPool().query(
    "INSERT INTO jp_state (id, data) VALUES (1, $1) ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data",
    [JSON.stringify(snapshot())]);
};

module.exports = store;
