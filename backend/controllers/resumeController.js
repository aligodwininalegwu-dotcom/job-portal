const fs = require("fs");
const store = require("../data/store");
const { explainMatch, extractSkillsFromText, toList } = require("../utils/matchingEngine");
const { extractText, analyzeResumeText } = require("../utils/resumeParser");

/**
 * Upload a resume, read its real text, detect skills, and save it as this
 * user's profile. Returns the analysis in the same response.
 */
exports.uploadResume = async (req, res) => {
  if (!req.file) return res.status(400).json({ message: "No file uploaded" });
  try {
    const text = (await extractText(req.file.path, req.file.originalname)).trim();
    if (text.length < 40) {
      return res.status(422).json({ message: "We could not read any text from that file. If it is a scanned image, upload a text-based PDF or a DOCX instead." });
    }
    const skills = extractSkillsFromText(text);
    const analysis = analyzeResumeText(text, skills);
    store.profiles.set(req.user.id, {
      filename: req.file.originalname, uploaded_at: new Date().toISOString().split("T")[0],
      skills, text, analysis
    });
    res.json({ message: "Resume uploaded and analysed", filename: req.file.originalname, extractedSkills: skills, ...analysis });
  } catch (err) {
    res.status(422).json({ message: err.message || "Could not read that resume" });
  } finally {
    // The text is saved; no need to keep the raw file.
    fs.unlink(req.file.path, () => {});
  }
};

// Lets a seeker correct or add skills by hand after the upload.
exports.saveSkills = (req, res) => {
  const skills = toList(req.body.skills);
  const profile = store.profiles.get(req.user.id) || { filename: "Skills added manually", text: "", analysis: null };
  profile.skills = skills;
  profile.uploaded_at = profile.uploaded_at || new Date().toISOString().split("T")[0];
  store.profiles.set(req.user.id, profile);
  res.json({ message: "Skills saved", skills });
};

exports.getMyResume = (req, res) => {
  const p = store.profiles.get(req.user.id);
  if (!p) return res.json({ hasResume: false });
  res.json({
    hasResume: true, filename: p.filename, uploaded_at: p.uploaded_at, skills: p.skills,
    analysis: p.analysis || analyzeResumeText(p.text, p.skills)
  });
};

// Ranked, explained matches against every open job.
exports.matchResume = (req, res) => {
  const p = store.profiles.get(req.user.id);
  if (!p) return res.json({ hasResume: false, matches: [], bestMatch: null });

  const matches = store.jobs
    .filter(j => j.status === "open")
    .map(job => ({ job, ...explainMatch({ skills: p.skills, text: p.text }, job) }))
    .sort((a, b) => b.percent - a.percent);
  const applied = new Set(store.applications.filter(a => a.seeker_id === req.user.id).map(a => a.job_id));
  matches.forEach(m => { m.applied = applied.has(m.job.id); });

  res.json({ hasResume: true, userSkills: p.skills, matches, bestMatch: matches[0] || null, totalMatched: matches.length });
};

// Kept for the "paste your skills" box on the analysis page.
exports.analyzeResume = (req, res) => {
  const { skills_text } = req.body;
  if (!skills_text || skills_text.trim().length < 10) return res.status(400).json({ message: "Paste some resume text first" });
  const skills = extractSkillsFromText(skills_text);
  res.json({ extractedSkills: skills, ...analyzeResumeText(skills_text, skills) });
};
