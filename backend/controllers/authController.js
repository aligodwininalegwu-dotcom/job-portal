const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const store = require("../data/store");

// MySQL is optional. When it is configured and reachable it is used; otherwise
// the in-memory store keeps the portal fully working for demos.
async function tryDB(query, params) {
  if (process.env.USE_MYSQL !== "true") return null;
  try {
    const db = require("../config/db");
    return await db.query(query, params);
  } catch {
    return null;
  }
}

const sign = user =>
  jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET || "fallback_secret", { expiresIn: "1d" });

const publicUser = u => ({ id: u.id, fullname: u.fullname, email: u.email, role: u.role });

exports.register = async (req, res) => {
  try {
    const { fullname, email, password, role } = req.body;
    if (!fullname || !email || !password || !role) {
      return res.status(400).json({ message: "All fields are required" });
    }
    // Nobody can sign themselves up as an admin.
    if (!["job_seeker", "employer"].includes(role)) {
      return res.status(400).json({ message: "Role must be job_seeker or employer" });
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({ message: "Enter a valid email address" });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }
    const lower = email.toLowerCase();
    if (store.users.find(u => u.email.toLowerCase() === lower)) {
      return res.status(409).json({ message: "Email already registered" });
    }

    const hashed = await bcrypt.hash(password, 10);
    const user = { id: store.nextUserId++, fullname, email: lower, password: hashed, role, created_at: new Date().toISOString().split("T")[0] };
    store.users.push(user);
    await tryDB("INSERT INTO users (fullname, email, password, role) VALUES (?, ?, ?, ?)", [fullname, lower, hashed, role]);

    res.status(201).json({ message: "Registration successful", token: sign(user), user: publicUser(user) });
  } catch (error) {
    console.error("Register error:", error);
    res.status(500).json({ message: "Registration failed. Please try again." });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: "Email and password are required" });

    const lower = String(email).toLowerCase();
    const user = store.users.find(u => u.email.toLowerCase() === lower);
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: "Invalid email or password" });
    }
    res.json({ message: "Login successful", token: sign(user), user: publicUser(user) });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ message: "Login failed. Please try again." });
  }
};

exports.changePassword = async (req, res) => {
  const { current, next } = req.body;
  if (!current || !next) return res.status(400).json({ message: "Enter your current and new password" });
  if (String(next).length < 8) return res.status(400).json({ message: "New password must be at least 8 characters" });
  const user = store.users.find(u => u.id === req.user.id);
  if (!user || !(await bcrypt.compare(current, user.password))) {
    return res.status(401).json({ message: "Current password is wrong" });
  }
  user.password = await bcrypt.hash(next, 10);
  res.json({ message: "Password changed" });
};

exports.getProfile = (req, res) => {
  const user = store.users.find(u => u.id === req.user.id);
  if (!user) return res.status(404).json({ message: "User not found" });
  res.json(publicUser(user));
};

// Admin only (enforced in the route).
exports.getAllUsers = (req, res) => {
  res.json(store.users.map(u => ({ ...publicUser(u), created_at: u.created_at })));
};

exports.deleteUser = (req, res) => {
  const id = parseInt(req.params.id);
  if (id === req.user.id) return res.status(400).json({ message: "You cannot delete your own account." });
  const i = store.users.findIndex(u => u.id === id);
  if (i === -1) return res.status(404).json({ message: "User not found" });
  store.users.splice(i, 1);
  store.applications = store.applications.filter(a => a.seeker_id !== id);
  store.profiles.delete(id);
  res.json({ message: "User removed" });
};
