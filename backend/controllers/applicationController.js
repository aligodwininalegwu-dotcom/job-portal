const { getJobsData } = require("./jobController");
const { calculateMatchScore } = require("../utils/matchingEngine");

let applications = [
  { id: 1, job_id: 1, seeker_id: 1, seeker_name: "John Doe", seeker_email: "john@email.com", status: "shortlisted", match_score: 92, applied_at: "2026-06-02" },
  { id: 2, job_id: 3, seeker_id: 1, seeker_name: "John Doe", seeker_email: "john@email.com", status: "reviewed", match_score: 85, applied_at: "2026-05-30" },
  { id: 3, job_id: 2, seeker_id: 1, seeker_name: "John Doe", seeker_email: "john@email.com", status: "pending", match_score: 68, applied_at: "2026-05-25" }
];
let nextAppId = 4;

exports.applyJob = async (req, res) => {
  try {
    const { job_id, seeker_id, seeker_name, seeker_email, resume_skills } = req.body;
    if (!job_id || !seeker_id) {
      return res.status(400).json({ message: "job_id and seeker_id are required" });
    }

    const existing = applications.find(a => a.job_id === parseInt(job_id) && a.seeker_id === parseInt(seeker_id));
    if (existing) {
      return res.status(409).json({ message: "You have already applied for this job" });
    }

    const jobs = getJobsData();
    const job = jobs.find(j => j.id === parseInt(job_id));
    let matchScore = 75;
    if (job && resume_skills) {
      const skills = Array.isArray(resume_skills) ? resume_skills : resume_skills.split(",").map(s => s.trim());
      const result = calculateMatchScore(skills, job.skills || []);
      matchScore = parseFloat(result.score);
    }

    const newApp = {
      id: nextAppId++,
      job_id: parseInt(job_id),
      seeker_id: parseInt(seeker_id),
      seeker_name: seeker_name || "Anonymous",
      seeker_email: seeker_email || "",
      status: "pending",
      match_score: matchScore,
      applied_at: new Date().toISOString().split("T")[0],
      job_title: job ? job.title : "Unknown",
      company: job ? job.company : "Unknown"
    };

    applications.push(newApp);

    const jobRef = jobs.find(j => j.id === parseInt(job_id));
    if (jobRef) jobRef.applicants = (jobRef.applicants || 0) + 1;

    res.status(201).json({ message: "Application submitted successfully", application: newApp });
  } catch (error) {
    console.error("Apply error:", error);
    res.status(500).json({ message: "Failed to submit application" });
  }
};

exports.getUserApplications = async (req, res) => {
  try {
    const userId = req.user.id;
    const jobs = getJobsData();
    const userApps = applications
      .filter(a => a.seeker_id === userId)
      .map(a => {
        const job = jobs.find(j => j.id === a.job_id);
        return { ...a, job_title: job ? job.title : a.job_title, company: job ? job.company : a.company };
      });
    res.json(userApps);
  } catch {
    res.status(500).json({ message: "Failed to get applications" });
  }
};

exports.getAllApplications = async (req, res) => {
  try {
    const jobs = getJobsData();
    const enriched = applications.map(a => {
      const job = jobs.find(j => j.id === a.job_id);
      return { ...a, job_title: job ? job.title : a.job_title, company: job ? job.company : a.company };
    });
    res.json(enriched);
  } catch {
    res.status(500).json({ message: "Failed to get applications" });
  }
};

exports.updateApplicationStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ["pending", "reviewed", "shortlisted", "rejected"];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const appIndex = applications.findIndex(a => a.id === parseInt(req.params.id));
    if (appIndex === -1) return res.status(404).json({ message: "Application not found" });

    applications[appIndex].status = status;
    res.json({ message: `Application ${status}`, application: applications[appIndex] });
  } catch {
    res.status(500).json({ message: "Failed to update application" });
  }
};

exports.getJobApplicants = async (req, res) => {
  try {
    const jobId = parseInt(req.params.jobId);
    const jobApplicants = applications
      .filter(a => a.job_id === jobId)
      .sort((a, b) => b.match_score - a.match_score)
      .map((a, i) => ({ ...a, rank: i + 1 }));
    res.json(jobApplicants);
  } catch {
    res.status(500).json({ message: "Failed to get applicants" });
  }
};

exports.getApplicationStats = async (req, res) => {
  try {
    const userId = req.user.id;
    const userApps = applications.filter(a => a.seeker_id === userId);
    res.json({
      total: userApps.length,
      pending: userApps.filter(a => a.status === "pending").length,
      reviewed: userApps.filter(a => a.status === "reviewed").length,
      shortlisted: userApps.filter(a => a.status === "shortlisted").length,
      rejected: userApps.filter(a => a.status === "rejected").length
    });
  } catch {
    res.status(500).json({ message: "Failed to get stats" });
  }
};
