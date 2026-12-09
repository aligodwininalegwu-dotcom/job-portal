// Vercel build: copy the website into public/ so it is served as static files.
const fs = require("fs");
const path = require("path");
const from = path.join(__dirname, "../frontend");
const to = path.join(__dirname, "../public");
fs.rmSync(to, { recursive: true, force: true });
fs.cpSync(from, to, { recursive: true });
console.log("Copied frontend to public/");
