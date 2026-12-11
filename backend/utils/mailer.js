/**
 * Email sending over SMTP (works with Gmail app passwords, Resend, Brevo, etc).
 * Switched on only when SMTP_HOST, SMTP_USER and SMTP_PASS are set; otherwise
 * every call quietly does nothing, so the portal runs fine without email.
 */
let transport = null;
let injected = false;

const configured = () => injected || !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

function getTransport() {
  if (transport) return transport;
  const nodemailer = require("nodemailer");
  const port = parseInt(process.env.SMTP_PORT || "465");
  transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST, port, secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  });
  return transport;
}

// For tests: swap in a fake transport that records messages.
function setTransport(fake) { transport = fake; injected = !!fake; }

const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function siteUrl() {
  return (process.env.PUBLIC_URL || "https://job-portal-eta-lemon.vercel.app").replace(/\/$/, "");
}

function render(text, link) {
  const url = link ? `${siteUrl()}/${link.replace(/^\//, "")}` : siteUrl();
  return {
    text: `${text}\n\nOpen JobPortal: ${url}\n\nYou get these emails because you have a JobPortal account.`,
    html: `<div style="font-family:Segoe UI,Arial,sans-serif;max-width:520px;margin:auto;padding:28px;background:#0d1326;color:#eaf0ff;border-radius:16px">
      <div style="font-weight:800;font-size:18px;margin-bottom:18px">JobPortal</div>
      <p style="font-size:16px;line-height:1.5;margin:0 0 22px">${esc(text)}</p>
      <a href="${esc(url)}" style="display:inline-block;padding:12px 22px;border-radius:12px;background:linear-gradient(135deg,#6d7cff,#22d3ee);color:#06101f;font-weight:700;text-decoration:none">Open JobPortal</a>
      <p style="color:#8e9bbd;font-size:12px;margin:24px 0 0">You get these emails because you have a JobPortal account.</p></div>`
  };
}

/** Send one email. Never throws; gives up after 6 seconds so a request cannot hang. */
async function sendMail({ to, subject, text, link }) {
  if (!configured() || !to) return false;
  try {
    const body = render(text, link);
    const send = getTransport().sendMail({
      from: process.env.MAIL_FROM || `JobPortal <${process.env.SMTP_USER}>`,
      to, subject, ...body
    });
    await Promise.race([send, new Promise((_, rej) => setTimeout(() => rej(new Error("mail timeout")), 6000))]);
    return true;
  } catch (err) {
    console.error("Email failed:", err.message);
    return false;
  }
}

module.exports = { sendMail, setTransport, configured };
