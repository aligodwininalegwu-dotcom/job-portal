const express = require("express");
const router = express.Router();
const upload = require("../middleware/upload");
const { uploadResume, matchResume, analyzeResume } = require("../controllers/resumeController");
const auth = require("../middleware/auth");

router.post("/upload", auth, upload.single("resume"), uploadResume);
router.get("/match", auth, matchResume);
router.post("/analyze", auth, analyzeResume);

module.exports = router;
