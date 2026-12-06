const store = require("../data/store");
const { toList } = require("../utils/matchingEngine");

const applicantCount = jobId => store.applications.filter(a => a.job_id === jobId).length;
const withCount = job => ({ ...job, applicants: applicantCount(job.id) });

// Admins can change any job; employers only their own.
const canManage = (user, job) => user.role === "admin" || job.owner_id === user.id;

exports.getAllJobs = (req, res) => {
  const { search, type, status, mine } = req.query;
  let list = [...store.jobs];

  if (search) {
    const s = String(search).toLowerCase();
    list = list.filter(j =>
      j.title.toLowerCase().includes(s) || j.company.toLowerCase().includes(s) ||
      j.location.toLowerCase().includes(s) || j.skills.some(k => k.toLowerCase().includes(s)));
  }
  if (type) list = list.filter(j => j.job_type === type);
  if (status) list = list.filter(j => j.status === status);
  if (mine && req.user) list = list.filter(j => j.owner_id === req.user.id);

  list.sort((a, b) => b.id - a.id);
  res.json({ jobs: list.map(withCount), total: list.length });
};

exports.getJobById = (req, res) => {
  const job = store.jobs.find(j => j.id === parseInt(req.params.id));
  if (!job) return res.status(404).json({ message: "Job not found" });
  res.json(withCount(job));
};

exports.createJob = (req, res) => {
  const { title, company, location, salary, job_type, description, skills } = req.body;
  if (!title || !location) return res.status(400).json({ message: "Title and location are required" });

  const owner = store.users.find(u => u.id === req.user.id);
  const job = {
    id: store.nextJobId++,
    owner_id: req.user.id,
    title: String(title).trim(),
    company: String(company || (owner && owner.fullname) || "Company").trim(),
    location: String(location).trim(),
    salary: salary || "Negotiable",
    job_type: job_type || "Full Time",
    description: description || "",
    skills: toList(skills),
    status: "open",
    posted_at: new Date().toISOString().split("T")[0]
  };
  store.jobs.push(job);
  res.status(201).json({ message: "Job posted successfully", job: withCount(job) });
};

exports.updateJob = (req, res) => {
  const job = store.jobs.find(j => j.id === parseInt(req.params.id));
  if (!job) return res.status(404).json({ message: "Job not found" });
  if (!canManage(req.user, job)) return res.status(403).json({ message: "You can only edit your own jobs." });

  const { title, company, location, salary, job_type, description, skills, status } = req.body;
  if (status && !["open", "closed"].includes(status)) return res.status(400).json({ message: "Invalid status" });
  if (title) job.title = title;
  if (company) job.company = company;
  if (location) job.location = location;
  if (salary) job.salary = salary;
  if (job_type) job.job_type = job_type;
  if (description !== undefined) job.description = description;
  if (skills !== undefined) job.skills = toList(skills);
  if (status) job.status = status;
  res.json({ message: "Job updated successfully", job: withCount(job) });
};

exports.deleteJob = (req, res) => {
  const i = store.jobs.findIndex(j => j.id === parseInt(req.params.id));
  if (i === -1) return res.status(404).json({ message: "Job not found" });
  if (!canManage(req.user, store.jobs[i])) return res.status(403).json({ message: "You can only delete your own jobs." });
  const [removed] = store.jobs.splice(i, 1);
  store.applications = store.applications.filter(a => a.job_id !== removed.id);
  res.json({ message: "Job deleted successfully" });
};

exports.getJobStats = (req, res) => {
  const total = store.jobs.length;
  const open = store.jobs.filter(j => j.status === "open").length;
  res.json({ total, open, closed: total - open, totalApplicants: store.applications.length });
};

// Used by the other controllers.
exports.getJobsData = () => store.jobs;
