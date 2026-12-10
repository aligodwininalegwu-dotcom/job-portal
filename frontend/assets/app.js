/* Shared helpers for every page: API calls, session, layout, rings, toasts. */
const API = "/api";
const App = {};

App.token = () => localStorage.getItem("jp_token");
App.user = () => { try { return JSON.parse(localStorage.getItem("jp_user") || "null"); } catch { return null; } };
App.home = role => role === "admin" ? "admin-dashboard.html" : role === "employer" ? "manage-jobs.html" : "job_seeker_dashboard.html";
App.logout = () => { localStorage.clear(); location.href = "LOGIN_PAGE.html"; };

App.esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** Call the API. Throws an Error whose message is safe to show the user. */
App.api = async (path, opts = {}) => {
  const headers = { ...(opts.headers || {}) };
  if (App.token()) headers.Authorization = "Bearer " + App.token();
  if (opts.body && !(opts.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
    opts = { ...opts, body: JSON.stringify(opts.body) };
  }
  let res;
  try { res = await fetch(API + path, { ...opts, headers }); }
  catch { throw new Error("Cannot reach the server. Is it running?"); }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) { localStorage.clear(); location.href = "LOGIN_PAGE.html"; throw new Error("Please sign in again."); }
  if (!res.ok) { const e = new Error(data.message || "Something went wrong"); e.data = data; e.status = res.status; throw e; }
  return data;
};

App.toast = (msg, kind = "ok") => {
  let box = document.querySelector(".toasts");
  if (!box) { box = document.createElement("div"); box.className = "toasts"; document.body.appendChild(box); }
  const t = document.createElement("div");
  t.className = "toast " + kind; t.textContent = msg; box.appendChild(t);
  setTimeout(() => { t.style.opacity = 0; t.style.transition = ".4s"; setTimeout(() => t.remove(), 400); }, 3800);
};

const ICON = {
  grid: '<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  brief: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M17 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M16 7l3 3"/>',
  mark: '<path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1z"/>',
  out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  up: '<path d="M12 16V4m0 0L7 9m5-5 5 5M4 20h16"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>'
};
App.icon = (n, cls = "") => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${ICON[n]}</svg>`;

const NAV = {
  job_seeker: [["job_seeker_dashboard.html", "Dashboard", "grid"], ["job_matching_system.html", "Find jobs", "search"], ["resume_upload_analysis.html", "My resume", "file"], ["applications.html", "Applications", "list"]],
  employer: [["manage-jobs.html", "Manage jobs", "brief"]],
  admin: [["admin-dashboard.html", "Overview", "grid"], ["manage-jobs.html", "Manage jobs", "brief"]]
};

/**
 * Guard a page and draw the sidebar. Call first on every signed-in page.
 * `roles` lists who may see the page; anyone else is sent to their own home.
 */
App.start = (roles) => {
  const user = App.user();
  if (!App.token() || !user) { location.href = "LOGIN_PAGE.html"; return null; }
  if (roles && !roles.includes(user.role)) { location.href = App.home(user.role); return null; }

  const here = location.pathname.split("/").pop() || "";
  const links = (NAV[user.role] || []).map(([href, label, ic]) =>
    `<a href="${href}" class="${href === here ? "on" : ""}">${App.icon(ic)}${label}</a>`).join("");
  const initials = user.fullname.split(/\s+/).map(w => w[0]).slice(0, 2).join("").toUpperCase();

  document.body.insertAdjacentHTML("afterbegin", `
    <div class="aurora"><i></i><i></i><i></i></div>
    <button class="menu-btn" aria-label="Menu" id="menuBtn">${App.icon("list")}</button>
    <aside class="side" id="side">
      <div class="brand"><span class="logo">${App.icon("bolt").replace("<svg", '<svg style="color:#06101f"')}</span>JobPortal</div>
      <nav class="nav">${links}</nav>
      <div class="me"><span class="avatar">${App.esc(initials)}</span>
        <div><b>${App.esc(user.fullname)}</b><small>${App.esc(user.role.replace("_", " "))}</small></div>
        <button class="logout" title="Notifications" id="bellBtn" style="position:relative">${App.icon("bell")}<span class="dot" id="bellDot"></span></button>
        <button class="logout" style="margin-left:0" title="Change password" id="pwBtn">${App.icon("key")}</button>
        <button class="logout" style="margin-left:0" title="Sign out" id="logoutBtn">${App.icon("out")}</button></div>
    </aside>
    <div class="panel" id="bellPanel"><div class="ph"><b>Notifications</b></div><div id="bellList"></div></div>
    <div class="modal-bg" id="pwBg"><div class="modal" style="width:min(420px,100%)">
      <button class="x" id="pwX">&times;</button><h2>Change password</h2><br>
      <form id="pwForm">
        <div class="field"><label>Current password</label><input class="inp" type="password" id="pwCur" required></div>
        <div class="field"><label>New password (8+ characters)</label><input class="inp" type="password" id="pwNew" minlength="8" required></div>
        <button class="btn pri" style="width:100%">Save new password</button>
      </form></div></div>`);
  App.wireTools();
  // Put the sidebar and the page's <main> side by side.
  const shell = document.createElement("div");
  shell.className = "shell";
  shell.append(document.getElementById("side"), document.querySelector("main"));
  document.body.appendChild(shell);
  document.getElementById("logoutBtn").onclick = App.logout;
  document.getElementById("menuBtn").onclick = () => document.getElementById("side").classList.toggle("open");
  return user;
};

/** Notification bell and change-password dialog (both live in the sidebar). */
App.wireTools = () => {
  const $ = id => document.getElementById(id);
  const paint = d => {
    $("bellDot").style.display = d.unread ? "block" : "none";
    $("bellList").innerHTML = d.notifications.length
      ? d.notifications.map(n => `<a class="note ${n.read ? "" : "new"}" href="${App.esc(n.link || "#")}"><span>${App.esc(n.text)}</span><small>${App.fmtDate(n.created_at)}</small></a>`).join("")
      : '<div class="empty" style="padding:22px"><b>All quiet</b>Updates will show up here.</div>';
  };
  App.api("/notifications").then(paint).catch(() => {});
  $("bellBtn").onclick = async e => {
    e.stopPropagation();
    const p = $("bellPanel"); p.classList.toggle("open");
    if (p.classList.contains("open") && $("bellDot").style.display === "block") {
      await App.api("/notifications/read", { method: "POST" }).catch(() => {});
      $("bellDot").style.display = "none";
    }
  };
  document.addEventListener("click", e => { if (!e.target.closest("#bellPanel")) $("bellPanel").classList.remove("open"); });
  $("pwBtn").onclick = () => $("pwBg").classList.add("open");
  $("pwX").onclick = () => $("pwBg").classList.remove("open");
  $("pwForm").onsubmit = async e => {
    e.preventDefault();
    try {
      await App.api("/auth/password", { method: "PUT", body: { current: $("pwCur").value, next: $("pwNew").value } });
      $("pwBg").classList.remove("open"); $("pwForm").reset(); App.toast("Password changed");
    } catch (err) { App.toast(err.message, "err"); }
  };
};

/** Score colour: green good, amber middling, red low. */
App.tone = p => p >= 75 ? "var(--good)" : p >= 50 ? "var(--warn)" : "var(--bad)";

/** Circular score ring. Animates in on the next frame. */
App.ring = (percent, size = 64) => {
  const r = 38, len = 2 * Math.PI * r;
  const off = len * (1 - Math.max(0, Math.min(100, percent)) / 100);
  return `<div class="ring" style="--s:${size}px;--c:${App.tone(percent)};--len:${len}" data-off="${off}">
    <svg viewBox="0 0 100 100"><circle class="tr" cx="50" cy="50" r="${r}"/><circle class="fg" cx="50" cy="50" r="${r}"/></svg>
    <b>${Math.round(percent)}%</b></div>`;
};

/** Run the entrance animations for rings and bars inside `root`. */
App.animate = (root = document) => requestAnimationFrame(() => requestAnimationFrame(() => {
  root.querySelectorAll(".ring .fg").forEach(c => { c.style.strokeDashoffset = c.closest(".ring").dataset.off; });
  root.querySelectorAll(".bar .fg").forEach(b => { b.style.width = b.dataset.w + "%"; });
}));

App.countUp = (el, to) => {
  const t0 = performance.now(), dur = 900;
  const tick = now => {
    const k = Math.min(1, (now - t0) / dur);
    el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3)));
    if (k < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};

App.chips = (list, cls = "") => (list || []).map(s => `<span class="chip ${cls}">${App.esc(s)}</span>`).join("");

/** The "why this score" panel: three weighted bars plus the plain-English reasons. */
App.explain = m => {
  const names = { skills: "Skills", relevance: "Relevance", depth: "Extra depth" };
  const bars = Object.entries(m.breakdown).map(([k, p]) => `
    <div class="bar"><div class="bt"><span>${names[k]}</span><span>${p.earned} / ${p.weight}</span></div>
      <div class="tr"><div class="fg" data-w="${(p.earned / p.weight) * 100}"></div></div><small>${App.esc(p.reason)}</small></div>`).join("");
  return `${bars}
    <div class="chips" style="margin-top:14px">${App.chips(m.matchedSkills, "ok")}${App.chips(m.missingSkills, "no")}${App.chips(m.extraSkills.slice(0, 6), "extra")}</div>
    <p class="sub" style="margin-top:12px;font-size:.84rem">${m.reasons.map(App.esc).join(" ")}</p>`;
};

App.fmtDate = d => d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
App.skeleton = (n = 3) => Array.from({ length: n }, () => '<div class="skel"></div>').join("");
