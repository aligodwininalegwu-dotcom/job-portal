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
  "Linux", "Bash", "PowerShell", "Agile", "Scrum", "JIRA"
];

/**
 * Calculate match score between resume skills and job requirements.
 * Case-insensitive, substring-tolerant matching.
 */
function calculateMatchScore(resumeSkills, jobSkills) {
  if (!jobSkills || jobSkills.length === 0) {
    return { score: "100.00", matchPercent: 100, matchedSkills: resumeSkills, missingSkills: [] };
  }

  const normalizedResume = resumeSkills.map(s => s.toLowerCase().trim());

  const matched = jobSkills.filter(skill => {
    const js = skill.toLowerCase().trim();
    return normalizedResume.some(rs => rs === js || rs.includes(js) || js.includes(rs));
  });

  const missing = jobSkills.filter(skill => !matched.includes(skill));

  const score = (matched.length / jobSkills.length) * 100;

  return {
    score: score.toFixed(2),
    matchPercent: Math.round(score),
    matchedSkills: matched,
    missingSkills: missing,
    totalJobSkills: jobSkills.length,
    totalMatched: matched.length
  };
}

/** Extract recognizable skills from free-text resume content */
function extractSkillsFromText(text) {
  if (!text) return [];
  const upperText = text.toUpperCase();
  return KNOWN_SKILLS.filter(skill => upperText.includes(skill.toUpperCase()));
}

/** Human-readable label for a match score */
function getMatchLabel(score) {
  const s = parseFloat(score);
  if (s >= 90) return "Excellent Match";
  if (s >= 75) return "Very Good Match";
  if (s >= 60) return "Good Match";
  if (s >= 40) return "Average Match";
  return "Low Match";
}

module.exports = { calculateMatchScore, extractSkillsFromText, getMatchLabel };
