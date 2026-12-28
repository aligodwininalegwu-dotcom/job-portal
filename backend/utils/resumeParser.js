const fs = require("fs");
const path = require("path");

/** Read the real text out of an uploaded resume (PDF, DOCX or TXT). */
async function extractText(input, originalName) {
  const ext = path.extname(originalName || String(input)).toLowerCase();
  const buffer = Buffer.isBuffer(input) ? input : fs.readFileSync(input);

  if (ext === ".pdf") {
    const pdf = require("pdf-parse/lib/pdf-parse.js");
    // Copy first: small uploads share a pooled memory block, which this older PDF
    // reader can misread ("bad XRef entry").
    const bytes = new Uint8Array(buffer.length);
    bytes.set(buffer);
    return (await pdf(bytes)).text || "";
  }
  if (ext === ".docx") {
    const mammoth = require("mammoth");
    return (await mammoth.extractRawText({ buffer })).value || "";
  }
  if (ext === ".txt") return buffer.toString("utf8");
  if (ext === ".doc") {
    throw new Error("Old .doc files cannot be read. Please save the resume as .docx, .pdf or .txt.");
  }
  throw new Error("Unsupported file type.");
}

/** Score the resume itself: which sections exist, how long it is, how ATS-friendly. */
function analyzeResumeText(text, skills) {
  const t = text || "";
  const lower = t.toLowerCase();
  const wordCount = t.split(/\s+/).filter(Boolean).length;

  const sections = {
    contact: /[\w.+-]+@[\w-]+\.[\w.]+/.test(t) || /(\+?\d[\d\s().-]{8,})/.test(t),
    summary: /\b(summary|profile|objective|about me)\b/.test(lower),
    experience: /\b(experience|employment|work history|internship)\b/.test(lower),
    education: /\b(education|university|college|degree|b\.?sc|bachelor|diploma)\b/.test(lower),
    skills: skills.length > 0 || /\bskills\b/.test(lower),
    certifications: /\b(certification|certificate|certified)\b/.test(lower),
    projects: /\b(projects?|portfolio|github)\b/.test(lower)
  };
  const present = Object.values(sections).filter(Boolean).length;
  const strengthScore = Math.round((present / Object.keys(sections).length) * 100);

  let atsScore = 40;
  atsScore += Math.min(25, skills.length * 3);
  atsScore += Math.round((present / Object.keys(sections).length) * 25);
  if (wordCount >= 250 && wordCount <= 900) atsScore += 10;
  atsScore = Math.min(100, atsScore);

  const suggestions = [];
  if (!sections.contact) suggestions.push("Add an email address and phone number near the top.");
  if (!sections.summary) suggestions.push("Add a 2-3 line professional summary.");
  if (!sections.experience) suggestions.push("Add an experience or internship section.");
  if (!sections.education) suggestions.push("Add your education.");
  if (!sections.certifications) suggestions.push("List any certifications you hold.");
  if (!sections.projects) suggestions.push("Link a portfolio or GitHub so recruiters can see real work.");
  if (skills.length < 6) suggestions.push("Name more specific technical skills. Recruiters search for exact words.");
  if (wordCount < 200) suggestions.push("Your resume is quite short. Add detail on what you achieved, with numbers where you can.");
  if (wordCount > 1000) suggestions.push("Your resume is long. Aim for one or two pages.");

  return { wordCount, sections, strengthScore, atsScore, resumeScore: Math.round((strengthScore + atsScore) / 2), suggestions };
}

module.exports = { extractText, analyzeResumeText };
