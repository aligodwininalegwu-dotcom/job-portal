const mysql = require("mysql2");

const db = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "job_portal",
  connectionLimit: 10,
  waitForConnections: true,
  queueLimit: 0
});

// Test connection on startup — app still works without MySQL (in-memory fallback)
db.getConnection((err, connection) => {
  if (err) {
    console.error("❌ Database connection failed:", err.message);
    console.log("⚠️  Running in demo mode (in-memory data, no MySQL needed)");
  } else {
    console.log("✅ Database connected successfully");
    connection.release();
  }
});

module.exports = db.promise();
