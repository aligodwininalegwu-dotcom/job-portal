// In-memory job store — works immediately without MySQL.
let jobs = [
  {
    id: 1, title: "Frontend Developer", company: "ABC Technologies",
    location: "Lagos, Nigeria", salary: "₦500,000/month", job_type: "Full Time",
    description: "We are looking for a skilled Frontend Developer to build beautiful web applications.",
    skills: ["HTML", "CSS", "JavaScript", "React", "TypeScript"],
    status: "open", applicants: 45, posted_at: "2026-06-01"
  },
  {
    id: 2, title: "Backend Developer", company: "Tech Solutions",
    location: "Port Harcourt, Nigeria", salary: "₦650,000/month", job_type: "Full Time",
    description: "Join our backend team to build scalable APIs and database systems.",
    skills: ["Node.js", "Express.js", "MySQL", "MongoDB", "AWS"],
    status: "open", applicants: 30, posted_at: "2026-06-02"
  },
  {
    id: 3, title: "UI/UX Designer", company: "Creative Studio",
    location: "Abuja, Nigeria", salary: "₦400,000/month", job_type: "Contract",
    description: "Design beautiful, user-centered interfaces for our products.",
    skills: ["Figma", "Adobe XD", "Wireframing", "Prototyping"],
    status: "open", applicants: 28, posted_at: "2026-06-03"
  },
  {
    id: 4, title: "Data Analyst", company: "DataCorp Nigeria",
    location: "Lagos, Nigeria", salary: "₦450,000/month", job_type: "Full Time",
    description: "Analyze business data and provide actionable insights.",
    skills: ["Python", "SQL", "Tableau", "Excel", "Power BI"],
    status: "closed", applicants: 52, posted_at: "2026-05-15"
  }
];
let nextJobId = 5;

exports.getAllJobs = async (req, res) => {
  try {
    const { search, type, status } = req.query;
    let filtered = [...jobs];

    if (search) {
      const s = search.toLowerCase();
      filtered = filtered.filter(j =>
        j.title.toLowerCase().includes(s) ||
        j.company.toLowerCase().includes(s) ||
        j.location.toLowerCase().includes(s) ||
        j.skills.some(sk => sk.toLowerCase().includes(s))
      );
    }
    if (type) filtered = filtered.filter(j => j.job_type === type);
    if (status) filtered = filtered.filter(j => j.status === status);

    res.json({ jobs: filtered, total: filtered.length });
  } catch {
    res.status(500).json({ message: "Failed to fetch jobs" });
  }
};

exports.getJobById = async (req, res) => {
  try {
    const job = jobs.find(j => j.id === parseInt(req.params.id));
    if (!job) return res.status(404).json({ message: "Job not found" });
    res.json(job);
  } catch {
    res.status(500).json({ message: "Failed to fetch job" });
  }
};

exports.createJob = async (req, res) => {
  try {
    const { title, company, location, salary, job_type, description, skills } = req.body;
    if (!title || !company || !location) {
      return res.status(400).json({ message: "Title, company, and location are required" });
    }

    const newJob = {
      id: nextJobId++,
      title, company, location,
      salary: salary || "Negotiable",
      job_type: job_type || "Full Time",
      description: description || "",
      skills: Array.isArray(skills) ? skills : (skills ? skills.split(",").map(s => s.trim()) : []),
      status: "open",
      applicants: 0,
      posted_at: new Date().toISOString().split("T")[0]
    };

    jobs.push(newJob);
    res.status(201).json({ message: "Job posted successfully", job: newJob });
  } catch {
    res.status(500).json({ message: "Failed to create job" });
  }
};

exports.updateJob = async (req, res) => {
  try {
    const jobIndex = jobs.findIndex(j => j.id === parseInt(req.params.id));
    if (jobIndex === -1) return res.status(404).json({ message: "Job not found" });

    const { title, company, location, salary, job_type, description, skills, status } = req.body;
    jobs[jobIndex] = {
      ...jobs[jobIndex],
      title: title || jobs[jobIndex].title,
      company: company || jobs[jobIndex].company,
      location: location || jobs[jobIndex].location,
      salary: salary || jobs[jobIndex].salary,
      job_type: job_type || jobs[jobIndex].job_type,
      description: description || jobs[jobIndex].description,
      skills: skills ? (Array.isArray(skills) ? skills : skills.split(",").map(s => s.trim())) : jobs[jobIndex].skills,
      status: status || jobs[jobIndex].status
    };

    res.json({ message: "Job updated successfully", job: jobs[jobIndex] });
  } catch {
    res.status(500).json({ message: "Failed to update job" });
  }
};

exports.deleteJob = async (req, res) => {
  try {
    const jobIndex = jobs.findIndex(j => j.id === parseInt(req.params.id));
    if (jobIndex === -1) return res.status(404).json({ message: "Job not found" });
    jobs.splice(jobIndex, 1);
    res.json({ message: "Job deleted successfully" });
  } catch {
    res.status(500).json({ message: "Failed to delete job" });
  }
};

exports.getJobStats = async (req, res) => {
  try {
    const total = jobs.length;
    const open = jobs.filter(j => j.status === "open").length;
    const closed = jobs.filter(j => j.status === "closed").length;
    const totalApplicants = jobs.reduce((sum, j) => sum + (j.applicants || 0), 0);
    res.json({ total, open, closed, totalApplicants });
  } catch {
    res.status(500).json({ message: "Failed to get stats" });
  }
};

// Used internally by applicationController / resumeController
exports.getJobsData = () => jobs;
