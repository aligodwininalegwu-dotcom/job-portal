const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

// In-memory store used automatically when MySQL isn't configured/reachable.
// This lets the whole app run and be demoed with zero database setup.
let users = [
  { id: 1, fullname: "John Doe", email: "john@email.com", password: bcrypt.hashSync("password123", 10), role: "job_seeker" },
  { id: 2, fullname: "ABC Technologies", email: "admin@abctech.com", password: bcrypt.hashSync("employer123", 10), role: "employer" },
  { id: 3, fullname: "Admin User", email: "admin@jobportal.com", password: bcrypt.hashSync("admin123", 10), role: "admin" }
];
let nextId = 4;

async function tryDB(query, params) {
  try {
    const db = require("../config/db");
    return await db.query(query, params);
  } catch {
    return null;
  }
}

exports.register = async (req, res) => {
  try {
    const { fullname, email, password, role } = req.body;

    if (!fullname || !email || !password || !role) {
      return res.status(400).json({ message: "All fields are required" });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }
    if (users.find(u => u.email === email)) {
      return res.status(409).json({ message: "Email already registered" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const dbResult = await tryDB(
      "INSERT INTO users (fullname, email, password, role) VALUES (?, ?, ?, ?)",
      [fullname, email, hashedPassword, role]
    );

    const newUser = { id: nextId++, fullname, email, password: hashedPassword, role };
    if (!dbResult) users.push(newUser);

    const token = jwt.sign(
      { id: newUser.id, role: newUser.role },
      process.env.JWT_SECRET || "fallback_secret",
      { expiresIn: "1d" }
    );

    res.status(201).json({
      message: "Registration successful",
      token,
      user: { id: newUser.id, fullname, email, role }
    });
  } catch (error) {
    console.error("Register error:", error);
    res.status(500).json({ message: "Registration failed. Please try again." });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    let user = null;
    const dbResult = await tryDB("SELECT * FROM users WHERE email = ?", [email]);
    if (dbResult && dbResult[0] && dbResult[0].length > 0) {
      user = dbResult[0][0];
    } else {
      user = users.find(u => u.email === email);
    }

    if (!user) return res.status(401).json({ message: "Invalid email or password" });

    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) return res.status(401).json({ message: "Invalid email or password" });

    const token = jwt.sign(
      { id: user.id, role: user.role },
      process.env.JWT_SECRET || "fallback_secret",
      { expiresIn: "1d" }
    );

    res.json({
      message: "Login successful",
      token,
      user: { id: user.id, fullname: user.fullname, email: user.email, role: user.role }
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ message: "Login failed. Please try again." });
  }
};

exports.getProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    let user = null;
    const dbResult = await tryDB("SELECT id, fullname, email, role FROM users WHERE id = ?", [userId]);
    if (dbResult && dbResult[0] && dbResult[0].length > 0) {
      user = dbResult[0][0];
    } else {
      const u = users.find(u => u.id === userId);
      if (u) user = { id: u.id, fullname: u.fullname, email: u.email, role: u.role };
    }
    if (!user) return res.status(404).json({ message: "User not found" });
    res.json(user);
  } catch {
    res.status(500).json({ message: "Failed to get profile" });
  }
};

exports.getAllUsers = async (req, res) => {
  try {
    const dbResult = await tryDB("SELECT id, fullname, email, role, created_at FROM users ORDER BY created_at DESC", []);
    if (dbResult && dbResult[0]) return res.json(dbResult[0]);
    res.json(users.map(u => ({ id: u.id, fullname: u.fullname, email: u.email, role: u.role })));
  } catch {
    res.status(500).json({ message: "Failed to fetch users" });
  }
};
