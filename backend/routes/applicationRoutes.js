const express = require("express");
const router = express.Router();
const {
  applyJob, getUserApplications, getAllApplications,
  updateApplicationStatus, getJobApplicants, getApplicationStats
} = require("../controllers/applicationController");
const auth = require("../middleware/auth");

router.post("/apply", auth, applyJob);
router.get("/my", auth, getUserApplications);
router.get("/stats", auth, getApplicationStats);
router.get("/all", auth, getAllApplications);
router.get("/job/:jobId", auth, getJobApplicants);
router.put("/:id/status", auth, updateApplicationStatus);

module.exports = router;
