const store = require("../data/store");
const { sendMail } = require("./mailer");

// Sample accounts must never receive real email.
const DEMO_EMAILS = new Set(["john@email.com", "admin@abctech.com", "admin@jobportal.com", "hr@techsolutions.com", "amaka@email.com"]);

/**
 * Add an in-app notification and, if email is set up, email the person too.
 * Await this: on serverless hosting the function may stop right after replying.
 */
async function notify(userId, text, link, subject) {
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

  const user = store.users.find(u => u.id === userId);
  if (user && !DEMO_EMAILS.has(user.email.toLowerCase())) {
    await sendMail({ to: user.email, subject: subject || "JobPortal update", text, link });
  }
}

module.exports = { notify };
