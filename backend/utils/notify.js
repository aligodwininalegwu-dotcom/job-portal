const store = require("../data/store");

/** Add an in-app notification for one user. */
function notify(userId, text, link) {
  store.notifications.push({
    id: store.nextNotifId++, user_id: userId, text, link: link || "",
    read: false, created_at: new Date().toISOString()
  });
  // Keep each list small.
  const mine = store.notifications.filter(n => n.user_id === userId);
  if (mine.length > 50) {
    const drop = new Set(mine.slice(0, mine.length - 50).map(n => n.id));
    store.notifications = store.notifications.filter(n => !drop.has(n.id));
  }
}

module.exports = { notify };
