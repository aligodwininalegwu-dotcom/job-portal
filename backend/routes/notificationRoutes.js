const express = require("express");
const router = express.Router();
const store = require("../data/store");
const { auth } = require("../middleware/auth");

router.get("/", auth, (req, res) => {
  const mine = store.notifications.filter(n => n.user_id === req.user.id).sort((a, b) => b.id - a.id).slice(0, 20);
  res.json({ notifications: mine, unread: mine.filter(n => !n.read).length });
});

router.post("/read", auth, (req, res) => {
  store.notifications.forEach(n => { if (n.user_id === req.user.id) n.read = true; });
  res.json({ message: "ok" });
});

module.exports = router;
