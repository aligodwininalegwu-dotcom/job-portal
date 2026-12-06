const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const path = require("path");

dotenv.config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve uploaded resume files statically
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// API Routes
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/jobs", require("./routes/jobRoutes"));
app.use("/api/resume", require("./routes/resumeRoutes"));
app.use("/api/applications", require("./routes/applicationRoutes"));

// Health check
app.get("/api/health", (req, res) => {
  res.json({ status: "OK", message: "JobPortal API is running", timestamp: new Date() });
});

// 404 handler for unknown API routes
app.use("/api/*", (req, res) => {
  res.status(404).json({ message: "API route not found" });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`✅ Server running on http://localhost:${PORT}`);
  console.log(`📋 API Health check: http://localhost:${PORT}/api/health`);
});
