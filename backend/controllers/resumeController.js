const { calculateMatchScore, extractSkillsFromText } = require("../utils/matchingEngine");
const { getJobsData } = require("./jobController");

exports.uploadResume = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: "No file uploaded" });
    res.json({
      message: "Resume uploaded successfully",
      file: req.file.filename,
      path: `/uploads/resumes/${req.file.filename}`,
      size: req.file.size,
      originalName: req.file.originalname
    });
  } catch {
    res.status(500).json({ message: "Upload failed" });
  }
};

exports.matchResume = async (req, res) => {
  try {
    const { resume_skills, job_id } = req.query;
    const userSkills = resume_skills
      ? resume_skills.split(",").map(s => s.trim()).filter(Boolean)
      : ["HTML", "CSS", "JavaScript", "React", "MySQL"];

    const jobs = getJobsData();
    let results = [];

    if (job_id) {
      const job = jobs.find(j => j.id === parseInt(job_id));
      if (!job) return res.status(404).json({ message: "Job not found" });
      results = [{ job, ...calculateMatchScore(userSkills, job.skills || []) }];
    } else {
      results = jobs
        .filter(j => j.status === "open")
        .map(job => ({ job, ...calculateMatchScore(userSkills, job.skills || []) }))
        .sort((a, b) => parseFloat(b.score) - parseFloat(a.score));
    }

    res.json({ userSkills, matches: results, bestMatch: results[0] || null, totalMatched: results.length });
  } catch {
    res.status(500).json({ message: "Matching failed" });
  }
};

exports.analyzeResume = async (req, res) => {
  try {
    const { skills_text } = req.body;
    const extractedSkills = skills_text
      ? extractSkillsFromText(skills_text)
      : ["HTML", "CSS", "JavaScript", "React", "Node.js", "MySQL"];

    const score = Math.min(100, 60 + (extractedSkills.length * 5));
    const sections = {
      contact: true,
      education: true,
      experience: extractedSkills.length > 3,
      skills: extractedSkills.length > 0,
      summary: skills_text ? skills_text.length > 100 : false,
      certifications: false
    };

    const sectionCount = Object.values(sections).filter(Boolean).length;
    const strengthScore = Math.round((sectionCount / 6) * 100);

    res.json({
      extractedSkills,
      resumeScore: score,
      strengthScore,
      sections,
      wordCount: skills_text ? skills_text.split(/\s+/).length : 412,
      atsScore: Math.min(100, score + 5),
      suggestions: [
        !sections.certifications && "Add professional certifications to boost your profile",
        !sections.summary && "Add a professional summary (2-3 lines)",
        extractedSkills.length < 5 && "Add more technical skills",
        "Link your GitHub/portfolio for recruiter visibility"
      ].filter(Boolean)
    });
  } catch {
    res.status(500).json({ message: "Analysis failed" });
  }
};
