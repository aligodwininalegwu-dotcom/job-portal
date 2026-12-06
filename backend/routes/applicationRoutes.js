const express = require("express");
const router = express.Router();
const {
  applyJob, getUserApplications, getAllApplications,
  updateApplicationStatus, getJobApplicants, getApplicationStats
} = require("../controllers/applicationController");
const { auth, requireRole } = require("../middleware/auth");

router.post("/apply", auth, requireRole("job_seeker"), applyJob);
router.get("/my", auth, requireRole("job_seeker"), getUserApplications);
router.get("/stats", auth, requireRole("job_seeker"), getApplicationStats);
router.get("/all", auth, requireRole("employer", "admin"), getAllApplications);
router.get("/job/:jobId", auth, requireRole("employer", "admin"), getJobApplicants);
router.put("/:id/status", auth, requireRole("employer", "admin"), updateApplicationStatus);

module.exports = router;
