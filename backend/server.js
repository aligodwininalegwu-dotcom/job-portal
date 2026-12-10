const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const path = require("path");

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const store = require("./data/store");
// Keep state in sync across serverless instances (no-op without DATABASE_URL).
app.use("/api", async (req, res, next) => {
  if (!store.persistent) return next();
  try {
    await store.load();
    if (req.method !== "GET") {
      const send = res.json.bind(res);
      res.json = body => {
        store.save().then(() => send(body), err => { console.error("save failed", err); res.status(500); send({ message: "Could not save your changes. Please try again." }); });
        return res;
      };
    }
    next();
  } catch (err) {
    console.error("load failed", err);
    res.status(503).json({ message: "Database unavailable. Please try again." });
  }
});

app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/jobs", require("./routes/jobRoutes"));
app.use("/api/resume", require("./routes/resumeRoutes"));
app.use("/api/notifications", require("./routes/notificationRoutes"));
app.use("/api/applications", require("./routes/applicationRoutes"));

app.get("/api/health", (req, res) => {
  res.json({ status: "OK", message: "JobPortal API is running", timestamp: new Date() });
});

app.use("/api/*", (req, res) => res.status(404).json({ message: "API route not found" }));

// Serve the website from the same server, so pages and API share one address.
const frontend = path.join(__dirname, "../frontend");
app.use(express.static(frontend));
app.get("/", (req, res) => res.sendFile(path.join(frontend, "LOGIN_PAGE.html")));

// Upload and other errors come back as clean JSON instead of an HTML stack trace.
app.use((err, req, res, next) => {
  const message = err.code === "LIMIT_FILE_SIZE" ? "That file is over 5 MB." : err.message || "Something went wrong";
  res.status(400).json({ message });
});

module.exports = app;

if (require.main === module) {
  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}
