const jwt = require("jsonwebtoken");

const SECRET = () => process.env.JWT_SECRET || "fallback_secret";

/** Requires a valid token. Puts { id, role } on req.user. */
function auth(req, res, next) {
  const header = req.header("Authorization");
  if (!header) return res.status(401).json({ message: "Access denied. No token provided." });

  const token = header.startsWith("Bearer ") ? header.slice(7) : header;
  try {
    req.user = jwt.verify(token, SECRET());
    next();
  } catch (err) {
    const message = err.name === "TokenExpiredError" ? "Token expired. Please login again." : "Invalid token.";
    res.status(401).json({ message });
  }
}

/** Only lets the listed roles through, e.g. requireRole("admin", "employer"). */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: "You do not have permission to do that." });
    }
    next();
  };
}

module.exports = auth;
module.exports.auth = auth;
module.exports.requireRole = requireRole;
