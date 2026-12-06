const express = require("express");
const router = express.Router();
const {
  getAllJobs, getJobById, createJob,
  updateJob, deleteJob, getJobStats
} = require("../controllers/jobController");
const auth = require("../middleware/auth");

router.get("/", getAllJobs);
router.get("/stats", getJobStats);
router.get("/:id", getJobById);
router.post("/", auth, createJob);
router.put("/:id", auth, updateJob);
router.delete("/:id", auth, deleteJob);

module.exports = router;
