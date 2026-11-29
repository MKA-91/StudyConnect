// StudyConnect – Shared UI helpers: auth guard, navbar, toasts, time-slot picker

import { watchAuth, getUserProfile, logoutUser } from "./auth.js";
import { isConfigured } from "./firebase-config.js";
import { DAYS, HOURS, formatSlots } from "./matching.js";

const LOGO = `<svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
  <circle cx="12" cy="16" r="9" fill="var(--primary)"/>
  <circle cx="20" cy="16" r="9" fill="var(--accent)" fill-opacity=".85"/>
</svg>`;

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

export function $(selector, root = document) {
  return root.querySelector(selector);
}

// ---------- Auth guard ----------

// Resolves with { user, profile } or redirects to login.html.
export function requireAuth() {
  showConfigWarning();
  return new Promise(resolve => {
    const stop = watchAuth(async user => {
      stop();
      if (!user) {
        window.location.replace("login.html");
        return;
      }
      const profile = (await getUserProfile(user.uid)) || {
        name: user.displayName, email: user.email, courses: [], availability: []
      };
      renderNavbar(profile.name || user.displayName);
      resolve({ user, profile });
    });
  });
}

// For login/register/index: send signed-in users straight to the dashboard.
export function redirectIfLoggedIn(target = "dashboard.html") {
  showConfigWarning();
  const stop = watchAuth(user => {
    stop();
    if (user) window.location.replace(target);
  });
}

// ---------- Layout ----------

export function renderNavbar(name = "") {
  const page = location.pathname.split("/").pop() || "index.html";
  const links = [
    ["dashboard.html", "Dashboard"],
    ["create-request.html", "New Request"],
    ["browse.html", "Browse"],
    ["matches.html", "Matches"],
    ["connections.html", "Connections"],
    ["profile.html", "Profile"]
  ];
  const nav = document.getElementById("navbar");
  if (!nav) return;
  nav.innerHTML = `
    <div class="nav-inner">
      <a class="brand" href="dashboard.html">${LOGO}<span>StudyConnect</span></a>
      <button class="nav-toggle" aria-label="Menu" aria-expanded="false">☰</button>
      <div class="nav-links">
        ${links.map(([href, label]) =>
          `<a href="${href}" class="${page === href ? "active" : ""}">${label}</a>`).join("")}
        <span class="nav-user">${escapeHtml(firstName(name))}</span>
        <button class="btn btn-ghost btn-sm" id="logoutBtn">Log out</button>
      </div>
    </div>`;
  const toggle = nav.querySelector(".nav-toggle");
  toggle.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
  });
  nav.querySelector("#logoutBtn").addEventListener("click", async () => {
    await logoutUser();
    window.location.replace("login.html");
  });
}

export function brandLogo() {
  return LOGO;
}

function firstName(name) {
  return String(name || "").split(" ")[0];
}

function showConfigWarning() {
  if (isConfigured || document.getElementById("configWarning")) return;
  const bar = document.createElement("div");
  bar.id = "configWarning";
  bar.className = "config-warning";
  bar.textContent = "Firebase is not connected yet. Paste your keys into js/firebase-config.js.";
  document.body.prepend(bar);
}

// ---------- Feedback ----------

export function toast(message, type = "success") {
  let box = document.getElementById("toasts");
  if (!box) {
    box = document.createElement("div");
    box.id = "toasts";
    document.body.appendChild(box);
  }
  const el = document.createElement("div");
  el.className = `toast toast-${type}`;
  el.textContent = message;
  box.appendChild(el);
  setTimeout(() => el.classList.add("hide"), 3200);
  setTimeout(() => el.remove(), 3600);
}

export function showError(el, message) {
  el.textContent = message;
  el.hidden = !message;
}

export async function withLoading(button, task) {
  const label = button.textContent;
  button.disabled = true;
  button.textContent = "Please wait…";
  try {
    return await task();
  } finally {
    button.disabled = false;
    button.textContent = label;
  }
}

export function emptyState(title, text, actionHref, actionLabel) {
  return `<div class="empty">
    <p class="empty-title">${escapeHtml(title)}</p>
    <p>${escapeHtml(text)}</p>
    ${actionHref ? `<a class="btn btn-primary btn-sm" href="${actionHref}">${escapeHtml(actionLabel)}</a>` : ""}
  </div>`;
}

// ---------- Time slots ----------

export function slotChips(slots, highlight = []) {
  const hl = new Set(formatSlots(highlight));
  const list = formatSlots(slots);
  if (!list.length) return `<span class="muted">No times set</span>`;
  return list.map(s => `<span class="chip ${hl.has(s) ? "chip-hl" : ""}">${s}</span>`).join("");
}

// Clickable weekly grid. Returns { getSlots(), setSlots(arr) }.
export function createSlotPicker(container, initial = []) {
  const selected = new Set(initial);
  let dragging = false;
  let dragValue = true;

  container.classList.add("slot-picker");
  container.innerHTML = `
    <div class="slot-grid" style="--cols:${DAYS.length}">
      <div class="slot-corner"></div>
      ${DAYS.map(d => `<div class="slot-day">${d}</div>`).join("")}
      ${HOURS.map(h => `
        <div class="slot-hour">${String(h).padStart(2, "0")}:00</div>
        ${DAYS.map(d => `<button type="button" class="slot" data-slot="${d}-${h}" aria-label="${d} ${h}:00"></button>`).join("")}
      `).join("")}
    </div>
    <div class="slot-summary"></div>`;

  const summary = container.querySelector(".slot-summary");

  const paint = () => {
    container.querySelectorAll(".slot").forEach(b => {
      b.classList.toggle("on", selected.has(b.dataset.slot));
    });
    const text = formatSlots([...selected]);
    summary.innerHTML = text.length
      ? text.map(t => `<span class="chip">${t}</span>`).join("")
      : `<span class="muted">Click or drag on the grid to select your free hours.</span>`;
  };

  const apply = btn => {
    if (dragValue) selected.add(btn.dataset.slot);
    else selected.delete(btn.dataset.slot);
    paint();
  };

  container.addEventListener("pointerdown", e => {
    const btn = e.target.closest(".slot");
    if (!btn) return;
    e.preventDefault();
    dragging = true;
    dragValue = !selected.has(btn.dataset.slot);
    apply(btn);
  });
  container.addEventListener("pointerover", e => {
    const btn = e.target.closest(".slot");
    if (dragging && btn) apply(btn);
  });
  window.addEventListener("pointerup", () => { dragging = false; });

  paint();
  return {
    getSlots: () => [...selected],
    setSlots: arr => { selected.clear(); arr.forEach(s => selected.add(s)); paint(); }
  };
}

// ---------- Study request card (browse + matches) ----------

// state: "mine" | "pending" | "accepted" | "declined" | "none"
export function requestCard(req, { state = "none", overlap = [] } = {}) {
  let action;
  if (state === "mine") action = `<span class="badge">Your request</span>`;
  else if (state === "pending") action = `<span class="badge badge-pending">Request sent</span>`;
  else if (state === "accepted") action = `<a class="btn btn-ghost btn-sm" href="connections.html">Connected ✓</a>`;
  else if (state === "declined") action = `<span class="badge badge-declined">Declined</span>`;
  else action = `<button class="btn btn-primary btn-sm" data-connect="${escapeHtml(req.id)}">Request to study</button>`;

  return `<article class="card request-card">
    <div class="spread">
      <span class="badge badge-course">${escapeHtml(req.courseCode)}</span>
      ${overlap.length ? `<span class="badge badge-pending">${overlap.length}h overlap</span>` : ""}
    </div>
    <span class="topic">${escapeHtml(req.topic)}</span>
    <div class="meta">
      <span>👤 ${escapeHtml(req.ownerName)}</span>
      <span>📍 ${escapeHtml(req.location)}</span>
    </div>
    <div>${slotChips(req.slots, overlap)}</div>
    <div class="actions">${action}</div>
  </article>`;
}

// ---------- Dialog (used for "send connection request") ----------

export function askMessage(title, placeholder) {
  return new Promise(resolve => {
    const dlg = document.createElement("dialog");
    dlg.className = "dialog";
    dlg.innerHTML = `
      <form method="dialog">
        <h3>${escapeHtml(title)}</h3>
        <label class="field">
          <span>Message (optional)</span>
          <textarea rows="3" maxlength="300" placeholder="${escapeHtml(placeholder)}"></textarea>
        </label>
        <div class="row-end">
          <button value="cancel" class="btn btn-ghost">Cancel</button>
          <button value="send" class="btn btn-primary">Send request</button>
        </div>
      </form>`;
    document.body.appendChild(dlg);
    dlg.addEventListener("close", () => {
      const value = dlg.returnValue === "send" ? dlg.querySelector("textarea").value : null;
      dlg.remove();
      resolve(value);
    });
    dlg.showModal();
  });
}
