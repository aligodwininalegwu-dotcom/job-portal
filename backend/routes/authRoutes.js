const express = require("express");
const router = express.Router();
const { register, login, getProfile, getAllUsers, deleteUser, changePassword } = require("../controllers/authController");
const { auth, requireRole } = require("../middleware/auth");

router.post("/register", register);
router.post("/login", login);
router.put("/password", auth, changePassword);
router.get("/profile", auth, getProfile);
router.get("/users", auth, requireRole("admin"), getAllUsers);
router.delete("/users/:id", auth, requireRole("admin"), deleteUser);

module.exports = router;
