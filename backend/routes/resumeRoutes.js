const express = require("express");
const router = express.Router();
const upload = require("../middleware/upload");
const { uploadResume, saveSkills, getMyResume, matchResume, analyzeResume, toggleSaved, getSaved, checkFit } = require("../controllers/resumeController");
const { auth, requireRole } = require("../middleware/auth");

const seeker = requireRole("job_seeker");

router.post("/upload", auth, seeker, upload.single("resume"), uploadResume);
router.put("/skills", auth, seeker, saveSkills);
router.get("/me", auth, seeker, getMyResume);
router.get("/match", auth, seeker, matchResume);
router.post("/analyze", auth, seeker, analyzeResume);
router.post("/check", auth, seeker, checkFit);
router.get("/saved", auth, seeker, getSaved);
router.post("/saved/:jobId", auth, seeker, toggleSaved);

module.exports = router;
