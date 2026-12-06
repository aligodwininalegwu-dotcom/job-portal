/**
 * Explainable matching engine.
 *
 * Every score is built from named parts, and every part comes with a plain
 * sentence saying why. Nothing is random and nothing is a black box:
 *
 *   skills      70%  how many of the job's required skills the resume shows
 *   relevance   20%  how much the resume's wording overlaps the job title/description
 *   depth       10%  extra credit for related skills beyond the job's list
 */

const KNOWN_SKILLS = [
  "HTML", "CSS", "JavaScript", "TypeScript", "React", "Vue", "Angular", "Next.js", "Nuxt.js",
  "Node.js", "Express.js", "Python", "Django", "Flask", "PHP", "Laravel",
  "Java", "Spring", "C#", ".NET", "C++", "Go", "Rust", "Ruby", "Rails",
  "MySQL", "PostgreSQL", "MongoDB", "Redis", "SQLite", "Oracle", "Firebase",
  "AWS", "Azure", "GCP", "Docker", "Kubernetes", "CI/CD", "Git", "GitHub",
  "Figma", "Adobe XD", "Sketch", "Wireframing", "Prototyping",
  "R", "Tableau", "Power BI", "Excel", "SQL", "Machine Learning",
  "TensorFlow", "PyTorch", "Pandas", "NumPy", "Data Analysis",
  "REST API", "GraphQL", "gRPC", "WebSocket", "Microservices",
  "Linux", "Bash", "PowerShell", "Agile", "Scrum", "JIRA",
  "Tailwind", "Bootstrap", "Sass", "Redux", "Jest", "Cypress", "Selenium",
  "Photoshop", "Illustrator", "User Research", "Accessibility", "Cybersecurity",
  "Networking", "Penetration Testing", "Wireshark", "Suricata", "Project Management"
];

// Different spellings that mean the same thing.
const ALIASES = {
  js: "javascript", "java script": "javascript", ecmascript: "javascript",
  ts: "typescript",
  reactjs: "react", "react.js": "react", "react js": "react",
  vuejs: "vue", "vue.js": "vue", angularjs: "angular",
  node: "node.js", nodejs: "node.js", "node js": "node.js",
  express: "express.js", expressjs: "express.js",
  nextjs: "next.js", nuxtjs: "nuxt.js",
  postgres: "postgresql", psql: "postgresql", mongo: "mongodb",
  "ms excel": "excel", "microsoft excel": "excel",
  "amazon web services": "aws", "google cloud": "gcp", "google cloud platform": "gcp",
  k8s: "kubernetes", cicd: "ci/cd", "ci cd": "ci/cd",
  xd: "adobe xd",
  rest: "rest api", "restful api": "rest api", "restful apis": "rest api", "rest apis": "rest api",
  ml: "machine learning", powerbi: "power bi", "power-bi": "power bi",
  "wire framing": "wireframing", "wire-framing": "wireframing",
  dotnet: ".net", "dot net": ".net", csharp: "c#", cpp: "c++",
  tailwindcss: "tailwind", "tailwind css": "tailwind",
  "pen testing": "penetration testing", pentesting: "penetration testing"
};

const STOP_WORDS = new Set((
  "a an the and or of to in for with on at by from as is are be we you our your their this that " +
  "will can has have had it its who which what looking join build building skilled team work " +
  "working experience years year role company strong ability using use new great good able " +
  "across within into more most other such than then there these those them they about over"
).split(" "));

function canon(skill) {
  const s = String(skill || "").toLowerCase().trim().replace(/\s+/g, " ");
  return ALIASES[s] || s;
}

function toList(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value.map(v => String(v).trim()).filter(Boolean);
  return String(value).split(",").map(v => v.trim()).filter(Boolean);
}

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&");
}

/** Does `text` mention `skill` as a whole word (so "R" does not match "React")? */
function mentions(text, skill) {
  const lower = String(text || "").toLowerCase();
  const target = canon(skill);
  const forms = [String(skill).toLowerCase(), target];
  for (const [alias, to] of Object.entries(ALIASES)) {
    if (to === target) forms.push(alias);
  }
  return forms.some(f => {
    const re = new RegExp("(^|[^a-z0-9+#.])" + escapeRegex(f) + "(?![a-z0-9+#])", "i");
    return re.test(lower);
  });
}

/** Pull every recognised skill out of free text (a resume). */
function extractSkillsFromText(text) {
  if (!text) return [];
  return KNOWN_SKILLS.filter(skill => mentions(text, skill));
}

function words(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s]/g, " ")
    .split(/\s+/)
    .map(w => w.replace(/^\.+|\.+$/g, ""))
    .filter(w => w.length > 2 && !STOP_WORDS.has(w));
}

function labelFor(percent) {
  if (percent >= 90) return "Excellent Match";
  if (percent >= 75) return "Very Good Match";
  if (percent >= 60) return "Good Match";
  if (percent >= 40) return "Average Match";
  return "Low Match";
}

/**
 * Compare a candidate with a job and explain the result.
 *   candidate: { skills: string[], text?: string }
 *   job:       { title, description, skills: string[] }
 */
function explainMatch(candidate, job) {
  const candidateSkills = toList(candidate && candidate.skills);
  const text = (candidate && candidate.text) || "";
  const required = toList(job && job.skills);

  const have = new Set(candidateSkills.map(canon));
  const matched = [];
  const missing = [];
  for (const skill of required) {
    const found = have.has(canon(skill)) || (text && mentions(text, skill));
    (found ? matched : missing).push(skill);
  }

  const skillRatio = required.length ? matched.length / required.length : 1;

  // Relevance: share of the job's title+description words that the resume also uses.
  const jobWords = new Set(words(`${(job && job.title) || ""} ${(job && job.title) || ""} ${(job && job.description) || ""}`));
  const resumeWords = new Set(words(`${candidateSkills.join(" ")} ${text}`));
  let overlap = 0;
  for (const w of jobWords) if (resumeWords.has(w)) overlap++;
  const relevanceRatio = jobWords.size && resumeWords.size ? Math.min(1, (overlap / jobWords.size) * 2.5) : 0;

  // Depth: related skills beyond the ones the job asked for.
  const requiredCanon = new Set(required.map(canon));
  const extras = candidateSkills.filter(s => !requiredCanon.has(canon(s)));
  // Extra skills only count once you meet at least one requirement; otherwise
  // an unrelated person would get free points for the wrong skills.
  const depthRatio = required.length && matched.length === 0 ? 0 : Math.min(1, extras.length / 5);

  const round1 = n => Math.round(n * 10) / 10;
  const parts = {
    skills: { weight: 70, earned: round1(skillRatio * 70) },
    relevance: { weight: 20, earned: round1(relevanceRatio * 20) },
    depth: { weight: 10, earned: round1(depthRatio * 10) }
  };
  const total = parts.skills.earned + parts.relevance.earned + parts.depth.earned;
  const percent = Math.max(0, Math.min(100, Math.round(total)));

  parts.skills.reason = required.length
    ? `You show ${matched.length} of the ${required.length} skills this job asks for.`
    : "This job lists no required skills, so every candidate gets full skill credit.";
  parts.relevance.reason = relevanceRatio >= 0.6
    ? "Your resume uses much of the same language as the job description."
    : relevanceRatio > 0
      ? "Your resume shares some wording with the job description."
      : "Your resume shares little wording with the job description.";
  parts.depth.reason = required.length && matched.length === 0
    ? "Extra skills only earn credit once at least one required skill is met."
    : extras.length
    ? `You bring ${extras.length} extra skill${extras.length === 1 ? "" : "s"} beyond the list (${extras.slice(0, 4).join(", ")}${extras.length > 4 ? ", ..." : ""}).`
    : "No extra skills beyond the job's list were found.";

  const reasons = [];
  if (matched.length) reasons.push(`Matches: ${matched.join(", ")}.`);
  if (missing.length) reasons.push(`Missing: ${missing.join(", ")}. Adding ${missing.length === 1 ? "it" : "these"} would raise the score by up to ${Math.round((missing.length / required.length) * 70)} points.`);
  if (!missing.length && required.length) reasons.push("Every required skill is covered.");

  return {
    percent,
    score: percent.toFixed(2),
    label: labelFor(percent),
    matchedSkills: matched,
    missingSkills: missing,
    extraSkills: extras,
    totalJobSkills: required.length,
    totalMatched: matched.length,
    breakdown: parts,
    reasons
  };
}

/** Simple version: two plain skill lists in, score from skill coverage alone. */
function calculateMatchScore(resumeSkills, jobSkills) {
  const r = explainMatch({ skills: resumeSkills }, { title: "", description: "", skills: jobSkills });
  const percent = r.totalJobSkills ? Math.round((r.totalMatched / r.totalJobSkills) * 100) : 100;
  return { ...r, percent, matchPercent: percent, score: percent.toFixed(2), label: labelFor(percent) };
}

function getMatchLabel(score) {
  return labelFor(parseFloat(score));
}

module.exports = {
  KNOWN_SKILLS, canon, toList, mentions,
  explainMatch, calculateMatchScore, extractSkillsFromText, getMatchLabel
};
