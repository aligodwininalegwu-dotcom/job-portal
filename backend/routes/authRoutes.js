const express = require("express");
const router = express.Router();
const { register, login, getProfile, getAllUsers } = require("../controllers/authController");
const auth = require("../middleware/auth");

router.post("/register", register);
router.post("/login", login);
router.get("/profile", auth, getProfile);
router.get("/users", auth, getAllUsers); // restrict to admin role in production

module.exports = router;
