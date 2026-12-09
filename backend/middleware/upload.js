const multer = require("multer");
const path = require("path");

// Kept in memory: the file is read for its text and then discarded.
const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  if ([".pdf", ".docx", ".txt"].includes(ext)) return cb(null, true);
  cb(new Error("Only PDF, DOCX and TXT resumes are supported."), false);
};

module.exports = multer({ storage: multer.memoryStorage(), fileFilter, limits: { fileSize: 5 * 1024 * 1024 } });
