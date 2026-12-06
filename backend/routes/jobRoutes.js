const express = require("express");
const router = express.Router();
const { getAllJobs, getJobById, createJob, updateJob, deleteJob, getJobStats } = require("../controllers/jobController");
const { auth, requireRole } = require("../middleware/auth");

const staff = requireRole("employer", "admin");

router.get("/", getAllJobs);
router.get("/stats", getJobStats);
// Jobs owned by the signed-in employer (admins see every job).
router.get("/mine", auth, staff, (req, res) => {
  if (req.user.role === "employer") req.query.mine = "1";
  getAllJobs(req, res);
});
router.get("/:id", getJobById);
router.post("/", auth, staff, createJob);
router.put("/:id", auth, staff, updateJob);
router.delete("/:id", auth, staff, deleteJob);

module.exports = router;
