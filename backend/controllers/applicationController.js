const store = require("../data/store");
const { explainMatch } = require("../utils/matchingEngine");
const { notify } = require("../utils/notify");

const STATUSES = ["pending", "reviewed", "shortlisted", "rejected"];

const userById = id => store.users.find(u => u.id === id);
const jobById = id => store.jobs.find(j => j.id === id);
const canManage = (user, job) => user.role === "admin" || (job && job.owner_id === user.id);

/** Score this seeker against this job using their saved resume. */
function matchFor(seekerId, job) {
  const profile = store.profiles.get(seekerId);
  if (!profile) return null;
  return explainMatch({ skills: profile.skills, text: profile.text }, job);
}

function shape(app) {
  const job = jobById(app.job_id);
  const seeker = userById(app.seeker_id);
  const match = job ? matchFor(app.seeker_id, job) : null;
  return {
    id: app.id,
    job_id: app.job_id,
    seeker_id: app.seeker_id,
    seeker_name: seeker ? seeker.fullname : "Removed user",
    seeker_email: seeker ? seeker.email : "",
    job_title: job ? job.title : "Removed job",
    company: job ? job.company : "",
    status: app.status,
    applied_at: app.applied_at,
    match_score: match ? match.percent : 0,
    match
  };
}

exports.applyJob = async (req, res) => {
  const jobId = parseInt(req.body.job_id);
  const job = jobById(jobId);
  if (!job) return res.status(404).json({ message: "Job not found" });
  if (job.status !== "open") return res.status(400).json({ message: "This job is no longer accepting applications" });
  if (!store.profiles.get(req.user.id)) {
    return res.status(400).json({ message: "Upload your resume first so we can match you to this job.", needsResume: true });
  }
  if (store.applications.some(a => a.job_id === jobId && a.seeker_id === req.user.id)) {
    return res.status(409).json({ message: "You have already applied for this job" });
  }

  const app = {
    id: store.nextAppId++, job_id: jobId, seeker_id: req.user.id,
    status: "pending", applied_at: new Date().toISOString().split("T")[0]
  };
  store.applications.push(app);
  const me = userById(req.user.id);
  const m = matchFor(req.user.id, job);
  await notify(job.owner_id, `${me ? me.fullname : "A candidate"} applied for ${job.title}${m ? ` (${m.percent}% match)` : ""}.`, "manage-jobs.html", `New applicant for ${job.title}`);
  res.status(201).json({ message: "Application submitted successfully", application: shape(app) });
};

exports.getUserApplications = (req, res) => {
  res.json(store.applications
    .filter(a => a.seeker_id === req.user.id)
    .map(shape)
    .sort((a, b) => b.id - a.id));
};

// Admin: everything. Employer: only applications to their own jobs.
exports.getAllApplications = (req, res) => {
  const list = store.applications.filter(a => {
    if (req.user.role === "admin") return true;
    const job = jobById(a.job_id);
    return job && job.owner_id === req.user.id;
  });
  res.json(list.map(shape).sort((a, b) => b.id - a.id));
};

exports.updateApplicationStatus = async (req, res) => {
  const { status } = req.body;
  if (!STATUSES.includes(status)) return res.status(400).json({ message: "Invalid status" });

  const app = store.applications.find(a => a.id === parseInt(req.params.id));
  if (!app) return res.status(404).json({ message: "Application not found" });
  if (!canManage(req.user, jobById(app.job_id))) {
    return res.status(403).json({ message: "You can only review applications to your own jobs." });
  }
  app.status = status;
  const job = jobById(app.job_id);
  if (status !== "pending") await notify(app.seeker_id, `Your application for ${job ? job.title : "a job"} was marked ${status}.`, "applications.html", `Your application was ${status}`);
  res.json({ message: `Application ${status}`, application: shape(app) });
};

// Applicants for one job, best match first.
exports.getJobApplicants = (req, res) => {
  const job = jobById(parseInt(req.params.jobId));
  if (!job) return res.status(404).json({ message: "Job not found" });
  if (!canManage(req.user, job)) return res.status(403).json({ message: "You can only see applicants for your own jobs." });

  const ranked = store.applications
    .filter(a => a.job_id === job.id)
    .map(shape)
    .sort((a, b) => b.match_score - a.match_score)
    .map((a, i) => ({ ...a, rank: i + 1 }));
  res.json(ranked);
};

exports.getApplicationStats = (req, res) => {
  const mine = store.applications.filter(a => a.seeker_id === req.user.id);
  const count = s => mine.filter(a => a.status === s).length;
  res.json({ total: mine.length, pending: count("pending"), reviewed: count("reviewed"), shortlisted: count("shortlisted"), rejected: count("rejected") });
};

exports.matchFor = matchFor;
