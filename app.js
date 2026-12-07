const $ = (s, e = document) => e.querySelector(s);
const $$ = (s, e = document) => [...e.querySelectorAll(s)];
const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const page = document.body.dataset.page;
const valid = (v) => /^\S+@\S+\.\S+$/.test(v);

const ADMIN = { id: "admin", name: "AERA Admin", email: "admin@aera.com" };
const ADMIN_TOKEN = "aera_admin_token";
const USER_TOKEN = "aera_user_token";

const goTo = (url) => (window.AeraTransition ? AeraTransition.go(url) : location.assign(url));
const landingPage = () => (Tracker.draft.exists() ? "ActivityTracking.html" : "index.html");

(() => {
  const panel = $(".hero .forest");
  if (!panel || !window.AeraForest) return;
  const tall = AeraForest.build({ width: 520, edge: 110, leaves: 9 });
  const wide = AeraForest.build({ width: 1600, edge: 380, leaves: 0 });
  $(".scene", panel).innerHTML = tall.scene;
  $(".leaves", panel).innerHTML = tall.leaves;
  const banner = document.createElement("div");
  banner.className = "scene wide";
  banner.innerHTML = wide.scene;
  $(".leaves", panel).before(banner);
  AeraForest.follow(panel.parentElement);
})();

function syncProvincesForCountry(countryName, preferredProvince = "") {
  const provinceSelect = $('select[data-k="province"]');
  if (!provinceSelect) return;

  const country = countryName || $('[data-k="country"]')?.value || "Philippines";
  const list = [...(AERA_PROVINCES_BY_COUNTRY[country] || [])].sort((a, b) => a.localeCompare(b));
  provinceSelect.innerHTML =
    `<option value="">Select your province</option>` +
    list.map((province) => `<option value="${escapeHTML(province)}">${escapeHTML(province)}</option>`).join("");
  const matched = list.find((province) => province.toLocaleLowerCase() === String(preferredProvince).toLocaleLowerCase());
  provinceSelect.value = matched || "";
}

function toast(m) {
  $(".toast")?.remove();
  const d = document.createElement("div");
  d.className = "toast";
  d.setAttribute("role", "status");
  d.textContent = m;
  document.body.append(d);
  setTimeout(() => d.remove(), 2600);
}
const err = (m) => {
  const e = $("#err");
  e ? (e.textContent = m) : toast(m);
};
const ini = (n) => {
  const w = (n || "").trim().split(/\s+/);
  return ((w[0] ? w[0][0] : "") + (w.length > 1 ? w[w.length - 1][0] : "")).toUpperCase() || "A";
};
const first = (n) => (n || "").trim().split(/\s+/)[0];
const hash = async (p, s) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s + p)))]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

function dev() {
  const u = navigator.userAgent || "",
    tp = navigator.maxTouchPoints > 1;
  const os = /Windows/.test(u)
    ? "Windows"
    : /Android/.test(u)
      ? "Android"
      : /iPhone|iPod/.test(u)
        ? "iOS"
        : /iPad/.test(u)
          ? "iPadOS"
          : /CrOS/.test(u)
            ? "ChromeOS"
            : /Mac/.test(u)
              ? tp
                ? "iPadOS"
                : "macOS"
              : /Linux/.test(u)
                ? "Linux"
                : "your device";
  const label =
    {
      Windows: "Windows PC",
      macOS: "Mac",
      iOS: "iPhone",
      iPadOS: "iPad",
      ChromeOS: "Chromebook",
      Linux: "Linux PC",
    }[os] ||
    (os === "Android" ? (/Mobile/.test(u) ? "Android phone" : "Android tablet") : "This device");
  const browser = /EdgA?\/|EdgiOS/.test(u)
    ? "Edge"
    : /OPR\/|Opera/.test(u)
      ? "Opera"
      : /SamsungBrowser/.test(u)
        ? "Samsung Internet"
        : /Firefox|FxiOS/.test(u)
          ? "Firefox"
          : /Chrome|CriOS/.test(u)
            ? "Chrome"
            : /Safari/.test(u)
              ? "Safari"
              : "Browser";
  return { os, label, browser };
}

const UKEY = "aera_users",
  SES = "aera_session";
const users = {
  all() {
    try {
      return JSON.parse(localStorage.getItem(UKEY) || "{}");
    } catch {
      return {};
    }
  },
  byEmail(email) {
    const e = email.toLowerCase();
    return Object.values(this.all()).find((u) => u.email.toLowerCase() === e) || null;
  },
  put(u) {
    try {
      localStorage.setItem(UKEY, JSON.stringify({ ...this.all(), [u.id]: u }));
    } catch {}
  },
  remove(id) {
    const all = this.all();
    delete all[id];
    try {
      localStorage.setItem(UKEY, JSON.stringify(all));
    } catch {}
  },
};

const sessionId = () => {
  try {
    return sessionStorage.getItem(SES) || localStorage.getItem(SES);
  } catch {
    return null;
  }
};
const signIn = (id, remember, adminToken, userToken) => {
  try {
    for (const key of [SES, ADMIN_TOKEN, USER_TOKEN]) { sessionStorage.removeItem(key); localStorage.removeItem(key); }
    sessionStorage.setItem(SES, id);
    if (remember) localStorage.setItem(SES, id);
    const tokenKey = adminToken ? ADMIN_TOKEN : userToken ? USER_TOKEN : null;
    const token = adminToken || userToken;
    if (tokenKey && token) { sessionStorage.setItem(tokenKey, token); if (remember) localStorage.setItem(tokenKey, token); }
  } catch {}
};

async function adminLogin(email, password) {
  let response;
  try {
    response = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
  } catch {
    throw new Error("Admin sign-in needs the AERA server. Make sure it is running, then try again.");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Admin sign-in failed. Please try again.");
  return data.token;
}
async function userRequest(path, method, payload, token) {
  let response;
  try {
    response = await fetch(path, { method, cache: "no-store", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(payload ? { body: JSON.stringify(payload) } : {}) });
  } catch { const error = new Error("Could not reach the AERA account server. Check your connection and try again."); error.status = 0; throw error; }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) { const error = new Error(data.error || "The account request failed."); error.status = response.status; throw error; }
  return data;
}
function cacheServerUser(remote, legacy = null) {
  const user = { ...profileDefaults(), ...(legacy || {}), ...remote, role: "user" };
  delete user.salt; delete user.pwHash; users.put(user); return user;
}
function authToken(key) { try { return sessionStorage.getItem(key) || localStorage.getItem(key); } catch { return null; } }
async function regularLogin(email, password, remember) {
  const legacy = users.byEmail(email);
  let data;
  try { data = await userRequest("/api/users/login", "POST", { email, password }); }
  catch (error) {
    if (error.status !== 401 || !legacy?.salt || !legacy?.pwHash || (await hash(password, legacy.salt)) !== legacy.pwHash) throw error;
    try {
      data = await userRequest("/api/users/register", "POST", { ...legacy, id: legacy.id, name: legacy.name, email: legacy.email, password });
    } catch (migrationError) {
      if (migrationError.status === 409) throw new Error("This account is already registered on the server with a different password. Use the password currently set for this account.");
      throw migrationError;
    }
  }
  const user = cacheServerUser(data.user, legacy);
  signIn(user.id, remember, null, data.token);
  await window.AeraSync?.bootstrap(data.token, { reloadOnChange: false }).catch(() => false);
}
let USER = null;

const loadUser = () => {
  const id = sessionId();
  return id ? users.all()[id] || null : null;
};

const profileDefaults = () => ({
  created: Date.now(),
  pwChanged: Date.now(),
  city: "",
  province: "",
  country: "Philippines",
  focus: ["Low-carbon travel", "Plant-forward eating"],
  household: "1 person",
  units: "Metric (kg, km)",
  report: true,
  reminders: true,
  community: false,
  lang: "English",
  tz: "Philippine Time (UTC+08:00)",
  board: true,
  ach: true,
  hist: false,
  guide: true,
  anon: false,
});

async function newUser(name, email, pw) {
  const salt = crypto.randomUUID();
  return { id: crypto.randomUUID(), name, email, salt, pwHash: await hash(pw, salt), ...profileDefaults() };
}

const isReserved = (email) => email.toLowerCase() === ADMIN.email;

function bind(u) {
  syncProvincesForCountry(u.country, aeraProfileProvince(u));
  const set = (k, v) => $$(`[data-bind="${k}"]`).forEach((e) => (e.textContent = v));
  set("name", u.name);
  set("email", u.email);
  set("initials", ini(u.name));
  set("first", first(u.name));
  const fmt = (t, o) => new Date(t || Date.now()).toLocaleDateString("en-US", o);
  set("since", fmt(u.created, { month: "long", year: "numeric" }));
  set("changed", fmt(u.pwChanged, { month: "long", day: "numeric", year: "numeric" }));
  $$("[data-k]").forEach((i) => {
    const v = u[i.dataset.k];
    if (v === undefined) return;
    if (i.type === "checkbox") i.checked = !!v;
    else if (i.tagName !== "SELECT" || [...i.options].some((o) => o.value === String(v)))
      i.value = v;
  });
  if ($("#ue")) $("#ue").value = u.email;
  $$(".pill").forEach((b) => {
    const on = (u.focus || []).includes(b.dataset.f);
    b.classList.toggle("on", on);
    b.textContent = (on ? "✓ " : "") + b.dataset.f;
  });
  $$(".seg button").forEach((b) => b.classList.toggle("on", b.textContent === u.vis));
  const d = dev(),
    t = $('[data-dev="title"]');
  if (t) {
    const province = aeraProfileProvince(u);
    t.textContent = d.label + (province ? " · " + province : "");
    $('[data-dev="browser"]').textContent = d.browser;
    $('[data-dev="os"]').textContent = d.os;
  }
}

function fields() {
  const o = {};
  $$("[data-k]").forEach((i) => (o[i.dataset.k] = i.type === "checkbox" ? i.checked : i.value));
  if (o.email !== undefined && !valid(o.email)) delete o.email;
  if ($(".pill")) o.focus = $$(".pill.on").map((b) => b.dataset.f);
  return Object.fromEntries(Object.entries(o).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(USER?.[key])));
}

async function saveSettings(patch, message) {
  if (patch.email && isReserved(patch.email)) return toast("That email address is reserved.");
  const other = patch.email && users.byEmail(patch.email);
  if (other && other.id !== USER.id) return toast("That email already belongs to another account.");
  const next = { ...USER, ...patch };
  if (USER.role !== "admin") {
    try {
      const data = await userRequest("/api/users/profile", "PUT", patch, authToken(USER_TOKEN));
      USER = cacheServerUser(data.user);
    } catch (error) { return toast(error.message); }
  } else { USER = next; users.put(USER); }
  bind(USER); toast(message);
}

function bindStats() {
  if (!$('[data-bind="streak"]')) return;
  const T = window.Tracker;
  const rows = T.read();
  const days = new Set(rows.map((r) => r.date));
  const cursor = new Date(T.today() + "T12:00:00");
  const iso = () => cursor.toLocaleDateString("en-CA");
  if (!days.has(iso())) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (days.has(iso())) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  const carFactor = T.options.Transportation.find((o) => o[0] === "Car")[1];
  const month = T.today().slice(0, 7);
  const saved = rows
    .filter((r) => r.category === "Transportation" && r.date.startsWith(month))
    .reduce((total, r) => {
      const km = r.quantity * (r.unit === "miles" ? 1.609344 : 1) * (r.trips || 1);
      return total + Math.max(0, km * carFactor - r.emissions);
    }, 0);
  $$('[data-bind="streak"]').forEach((e) => (e.textContent = streak));
  $$('[data-bind="daysword"]').forEach((e) => (e.textContent = streak === 1 ? "day" : "days"));
  $$('[data-bind="saved"]').forEach((e) => (e.textContent = T.formatKg(saved)));
  $$('[data-bind="month"]').forEach(
    (e) => (e.textContent = new Date().toLocaleDateString("en-US", { month: "long" })),
  );
}

document.addEventListener("click", (e) => {
  const q = (s) => e.target.closest(s);
  let t;
  if ((t = q("[data-eye]"))) {
    const i = t.parentElement.querySelector("input");
    i.type = i.type === "password" ? "text" : "password";
  }
  if ((t = q(".pill"))) {
    t.classList.toggle("on");
    t.textContent = (t.classList.contains("on") ? "✓ " : "") + t.dataset.f;
  }
});

function init() {
  if (page === "login") {
    $("#forgot").onclick = (e) => {
      e.preventDefault();
      openResetPasswordModal($("#em").value.trim(), true);
    };
    $("#f").onsubmit = async (e) => {
      e.preventDefault();
      const em = $("#em").value.trim(), pw = $("#pw").value;
      if (!valid(em)) return err("Enter a valid email address.");
      if (!pw) return err("Enter your password.");
      if (isReserved(em)) {
        let token;
        try { token = await adminLogin(em, pw); } catch (error) { return err(error.message); }
        if (!users.all()[ADMIN.id]) users.put({ ...profileDefaults(), id: ADMIN.id, role: "admin", name: ADMIN.name, email: ADMIN.email });
        signIn(ADMIN.id, $("#rem").checked, token);
      } else {
        try { await regularLogin(em, pw, $("#rem").checked); } catch (error) { return err(error.message); }
      }
      goTo(landingPage());
    };
  }

  if (page === "register") {
    const pw = $("#pw");
    const countrySelect = $("#regCountry");
    const provinceSelect = $("#regProvince");
    const countryList = typeof AERA_COUNTRIES !== "undefined" ? AERA_COUNTRIES : Object.keys(AERA_PROVINCES_BY_COUNTRY).sort((a, b) => a.localeCompare(b));
    countrySelect.innerHTML = '<option value="">Select your country</option>' + countryList.map((country) => `<option value="${escapeHTML(country)}">${escapeHTML(country)}</option>`).join("");
    countrySelect.value = "Philippines";
    syncProvincesForCountry(countrySelect.value);
    countrySelect.addEventListener("change", () => syncProvincesForCountry(countrySelect.value));
    const meter = () => {
      const v = pw.value,
        n = [v.length >= 8, v.length >= 12, /\d/.test(v), /[A-Z\W]/.test(v)].filter(Boolean).length;
      $$(".meter i").forEach((b, i) => b.classList.toggle("on", i < n));
      $("#sl").textContent = v
        ? ["Weak password", "Weak password", "Fair password", "Strong password", "Very strong password"][n]
        : "";
    };
    pw.oninput = meter;
    meter();
    $("#f").onsubmit = async (e) => {
      e.preventDefault();
      const name = $("#nm").value.trim(), em = $("#em").value.trim(), password = pw.value;
      if (!name) return err("Enter your name.");
      if (!valid(em)) return err("Enter a valid email address.");
      if (!countrySelect.value || !provinceSelect.value) return err("Choose your country and province or region.");
      if (password.length < 12 || !/\d/.test(password)) return err("Use at least 12 characters, including a number.");
      if (!$("#tc").checked) return err("Agree to the Terms of Service and Privacy Policy to continue.");
      if (isReserved(em)) return err("That email address is reserved. Use a different email.");
      const staleLocal = users.byEmail(em);
      try {
        const data = await userRequest("/api/users/register", "POST", {
          name,
          email: em,
          password,
          ...profileDefaults(),
          country: countrySelect.value,
          province: provinceSelect.value,
        });
        if (staleLocal && staleLocal.id !== data.user.id) {
          users.remove(staleLocal.id);
        }
        const user = cacheServerUser(data.user);
        signIn(user.id, false, null, data.token);
        await window.AeraSync?.bootstrap(data.token, { reloadOnChange: false }).catch(() => false);
        goTo(landingPage());
      } catch (error) { err(error.message); }
    };
  }

  if (page === "profile") initProfile();

  if (page === "privacy") {
    $("#save").onclick = () => saveSettings(fields(), "Privacy settings saved.");
    $("#exp").onclick = exportData;
  }

  if (page === "account") {
    applyRole(document, USER);
    if (USER.role === "admin") $("#ue").setAttribute("readonly", "");
    if (USER.role !== "admin" && !authToken(USER_TOKEN)) $("#accountSyncNote").hidden = false;
    $("#so").onclick = async () => {
      try {
        const data = await userRequest("/api/users/signout-others", "PUT", null, authToken(USER_TOKEN));
        sessionStorage.setItem(USER_TOKEN, data.token);
        if (localStorage.getItem(USER_TOKEN)) localStorage.setItem(USER_TOKEN, data.token);
        toast("Other devices have been signed out.");
      } catch (error) { toast(error.message); }
    };
    $("#save").onclick = () => saveSettings(fields(), "Preferences saved.");
    $("#ub").onclick = updateEmail;
    if (USER.role === "admin") $("#adminChangePassword").onclick = changeAdminPassword;
    else $("#cp").onclick = changePassword;
    if (USER.role === "user") {
      $("#del").onclick = (e) => {
        e.preventDefault();
        deleteAccount();
      };
    }
  }
}

function openResetPasswordModal(initialEmail = "", autoNotify = false) {
  if (!document.getElementById("aera-reset-modal-css")) {
    const style = document.createElement("style");
    style.id = "aera-reset-modal-css";
    style.textContent = `
      .aera-rm-backdrop {
        position: fixed; inset: 0; z-index: 120;
        display: grid; place-items: center; padding: 16px;
        background: rgba(16, 28, 22, 0.52);
        backdrop-filter: blur(4px);
        animation: aeraRmFade .16s ease-out;
      }
      @keyframes aeraRmFade { from { opacity: 0; } to { opacity: 1; } }
      .aera-rm-card {
        width: min(440px, 100%);
        background: #fafaf7; color: #1b2a22;
        border: 1px solid #dce3dc; border-radius: 18px;
        padding: 26px 26px 24px;
        box-shadow: 0 24px 60px rgba(16, 28, 22, 0.24);
        font-family: inherit;
      }
      .aera-rm-head {
        display: flex; align-items: flex-start; justify-content: space-between; gap: 12px;
        margin-bottom: 16px;
      }
      .aera-rm-pill {
        display: inline-block; padding: 4px 10px; border-radius: 999px;
        background: #e6f0e9; color: #2a5a42;
        font-size: 11.5px; font-weight: 600; margin-bottom: 8px;
      }
      .aera-rm-head h2 { margin: 0 0 4px; font-size: 22px; line-height: 1.2; letter-spacing: -0.02em; }
      .aera-rm-sub { margin: 0; font-size: 13.5px; color: #5c6b63; line-height: 1.45; }
      .aera-rm-close {
        flex: 0 0 auto; width: 34px; height: 34px;
        display: grid; place-items: center;
        border: 1px solid #dce3dc; border-radius: 10px;
        background: #fff; color: #44554c; cursor: pointer;
      }
      .aera-rm-close:hover { background: #eef3ef; color: #1b2a22; }
      .aera-rm-form { display: grid; gap: 14px; }
      .aera-rm-field { display: grid; gap: 6px; }
      .aera-rm-field label { font-size: 13px; font-weight: 600; color: #24362c; }
      .aera-rm-email-row { display: flex; gap: 8px; }
      .aera-rm-email-row input { flex: 1; }
      .aera-rm-notify-btn {
        flex: 0 0 auto; height: 44px; padding: 0 13px; border-radius: 10px;
        border: 1px solid #c3d9cb; background: #eaf3ed; color: #24533c;
        font: inherit; font-size: 13px; font-weight: 600; cursor: pointer;
        white-space: nowrap;
      }
      .aera-rm-notify-btn:hover { background: #dcece1; }
      .aera-rm-notify-btn:disabled { opacity: 0.6; cursor: not-allowed; }
      .aera-rm-notice {
        margin: 0; padding: 10px 12px; border-radius: 10px;
        background: #eaf3ed; border: 1px solid #c5dccb;
        color: #1f4b36; font-size: 12.5px; line-height: 1.4;
      }
      .aera-rm-input-wrap { position: relative; display: flex; align-items: center; }
      .aera-rm-field input {
        width: 100%; box-sizing: border-box;
        height: 44px; padding: 0 13px;
        border: 1px solid #cfd9d1; border-radius: 10px;
        background: #fff; color: #1b2a22;
        font: inherit; font-size: 14px;
        transition: border-color .15s, box-shadow .15s;
      }
      .aera-rm-field input:focus {
        outline: none; border-color: #31694e;
        box-shadow: 0 0 0 3px rgba(49, 105, 78, 0.14);
      }
      .aera-rm-field input.code-input {
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        letter-spacing: 0.08em; text-transform: uppercase; font-weight: 600;
      }
      .aera-rm-input-wrap input { padding-right: 42px; }
      .aera-rm-eye {
        position: absolute; right: 6px; width: 32px; height: 32px;
        display: grid; place-items: center;
        border: 0; background: transparent; color: #5c6b63;
        border-radius: 8px; cursor: pointer;
      }
      .aera-rm-eye:hover { background: #eef3ef; color: #1b2a22; }
      .aera-rm-meter { display: grid; grid-template-columns: repeat(4, 1fr); gap: 5px; margin-top: 2px; }
      .aera-rm-meter i { height: 4px; border-radius: 99px; background: #dde4de; transition: background .15s; }
      .aera-rm-meter i.on { background: #31694e; }
      .aera-rm-hint { font-size: 12px; color: #5c6b63; }
      .aera-rm-err {
        margin: 0; font-size: 13px; font-weight: 500; color: #b42318;
        min-height: 0; margin-top: -6px;
      }
      .aera-rm-actions {
        display: flex; justify-content: flex-end; gap: 10px; margin-top: 0;
      }
      .aera-rm-btn {
        height: 42px; padding: 0 18px; border-radius: 10px;
        font: inherit; font-size: 14px; font-weight: 600;
        cursor: pointer; border: 1px solid transparent;
        display: inline-flex; align-items: center; justify-content: center; gap: 6px;
      }
      .aera-rm-btn.ghost { background: #fff; border-color: #cfd9d1; color: #24362c; }
      .aera-rm-btn.ghost:hover { background: #eef3ef; }
      .aera-rm-btn.primary { background: #31694e; color: #fff; }
      .aera-rm-btn.primary:hover { background: #26543e; }
      .aera-rm-btn:disabled { opacity: 0.6; cursor: not-allowed; }
    `;
    document.head.appendChild(style);
  }

  document.querySelector(".aera-rm-backdrop")?.remove();

  const eyeSvg = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>`;
  const closeSvg = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;

  const backdrop = document.createElement("div");
  backdrop.className = "aera-rm-backdrop";
  backdrop.innerHTML = `
    <div class="aera-rm-card" role="dialog" aria-modal="true" aria-labelledby="aeraRmTitle">
      <div class="aera-rm-head">
        <div>
          <h2 id="aeraRmTitle">Reset your password</h2>
          <p class="aera-rm-sub">Request a 15-minute reset code for your email, then set a new password below.</p>
        </div>
        <button type="button" class="aera-rm-close" id="rmClose" aria-label="Close dialog">${closeSvg}</button>
      </div>
      <form class="aera-rm-form" id="rmForm" novalidate>
        <div class="aera-rm-field">
          <label for="rmEmail">Email address</label>
          <div class="aera-rm-email-row">
            <input id="rmEmail" type="email" autocomplete="email" placeholder="you@example.com" value="${escapeHTML(initialEmail)}" required />
            <button type="button" class="aera-rm-notify-btn" id="rmNotifyBtn">Send code</button>
          </div>
          <p class="aera-rm-notice" id="rmNotice" hidden></p>
        </div>
        <div class="aera-rm-field">
          <label for="rmCode">Reset code</label>
          <input id="rmCode" class="code-input" type="text" autocomplete="one-time-code" placeholder="AERA-XXXX-XXXX" maxlength="20" required />
        </div>
        <div class="aera-rm-field">
          <label for="rmNewPw">New password</label>
          <div class="aera-rm-input-wrap">
            <input id="rmNewPw" type="password" autocomplete="new-password" placeholder="At least 12 characters, including a number" required />
            <button type="button" class="aera-rm-eye" data-rm-eye aria-label="Toggle password visibility">${eyeSvg}</button>
          </div>
          <div class="aera-rm-meter" id="rmMeter"><i></i><i></i><i></i><i></i></div>
          <span class="aera-rm-hint" id="rmStrength">Use at least 12 characters, including a number.</span>
        </div>
        <div class="aera-rm-field">
          <label for="rmConfirmPw">Confirm new password</label>
          <div class="aera-rm-input-wrap">
            <input id="rmConfirmPw" type="password" autocomplete="new-password" placeholder="Re-enter your new password" required />
            <button type="button" class="aera-rm-eye" data-rm-eye aria-label="Toggle confirm password visibility">${eyeSvg}</button>
          </div>
        </div>
        <p class="aera-rm-err" id="rmErr" role="alert"></p>
        <div class="aera-rm-actions">
          <button type="button" class="aera-rm-btn ghost" id="rmCancel">Cancel</button>
          <button type="submit" class="aera-rm-btn primary" id="rmSubmit">Reset password</button>
        </div>
      </form>
    </div>
  `;

  document.body.appendChild(backdrop);

  const emailEl = backdrop.querySelector("#rmEmail");
  const codeEl = backdrop.querySelector("#rmCode");
  const newPwEl = backdrop.querySelector("#rmNewPw");
  const confirmEl = backdrop.querySelector("#rmConfirmPw");
  const errEl = backdrop.querySelector("#rmErr");
  const submitBtn = backdrop.querySelector("#rmSubmit");
  const notifyBtn = backdrop.querySelector("#rmNotifyBtn");
  const noticeEl = backdrop.querySelector("#rmNotice");
  const meterBars = [...backdrop.querySelectorAll("#rmMeter i")];
  const strengthEl = backdrop.querySelector("#rmStrength");

  const close = () => {
    document.removeEventListener("keydown", onKey);
    backdrop.remove();
  };
  const onKey = (e) => {
    if (e.key === "Escape") close();
  };
  document.addEventListener("keydown", onKey);

  backdrop.querySelector("#rmClose").onclick = close;
  backdrop.querySelector("#rmCancel").onclick = close;
  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) close();
    const eye = e.target.closest("[data-rm-eye]");
    if (eye) {
      const inp = eye.parentElement.querySelector("input");
      inp.type = inp.type === "password" ? "text" : "password";
    }
  });

  codeEl.addEventListener("input", () => {
    codeEl.value = codeEl.value.toUpperCase().replace(/[^A-Z0-9-]/g, "");
  });

  newPwEl.addEventListener("input", () => {
    const v = newPwEl.value;
    const score = [v.length >= 8, v.length >= 12, /\d/.test(v), /[A-Z\W]/.test(v)].filter(Boolean).length;
    meterBars.forEach((b, i) => b.classList.toggle("on", i < score));
    strengthEl.textContent = v
      ? ["Weak password", "Weak password", "Fair password", "Strong password", "Very strong password"][score]
      : "Use at least 12 characters, including a number.";
  });

  const notifyAdmin = async (email) => {
    if (!valid(email)) {
      errEl.textContent = "Enter your email address first to request a reset code.";
      emailEl.focus();
      return;
    }
    errEl.textContent = "";
    notifyBtn.disabled = true;
    notifyBtn.textContent = "Sending…";
    try {
      const res = await userRequest("/api/users/forgot-password-request", "POST", { email });
      noticeEl.hidden = false;
      noticeEl.textContent = res.emailed
        ? `If ${email} is registered, a 15-minute reset code is on its way. Check your inbox (and spam folder), then enter it below.`
        : `If ${email} is registered, a 15-minute reset code is on its way. If nothing arrives, your Admin can also send you one.`;
      notifyBtn.textContent = "Code sent";
    } catch (error) {
      errEl.textContent = error.message;
      notifyBtn.textContent = "Send code";
    } finally {
      setTimeout(() => {
        notifyBtn.disabled = false;
        if (notifyBtn.textContent === "Code sent") {
          notifyBtn.textContent = "Resend";
        }
      }, 3000);
    }
  };

  notifyBtn.onclick = () => notifyAdmin(emailEl.value.trim());
  if (autoNotify && valid(initialEmail)) notifyAdmin(initialEmail);

  backdrop.querySelector("#rmForm").onsubmit = async (e) => {
    e.preventDefault();
    errEl.textContent = "";
    const email = emailEl.value.trim();
    const code = codeEl.value.trim().toUpperCase();
    const newPassword = newPwEl.value;
    const confirmPassword = confirmEl.value;

    if (!valid(email)) return (errEl.textContent = "Enter a valid email address.");
    if (!code) return (errEl.textContent = "Enter your 15-minute reset code.");
    if (newPassword.length < 12 || !/\d/.test(newPassword)) {
      return (errEl.textContent = "Use at least 12 characters, including a number.");
    }
    if (newPassword !== confirmPassword) {
      return (errEl.textContent = "Passwords do not match.");
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Updating…";
    try {
      await userRequest("/api/users/reset-password", "POST", { email, code, newPassword });
      $("#em").value = email;
      $("#pw").value = "";
      err("");
      close();
      toast("Password updated. You can now log in with your new password.");
      $("#pw").focus();
    } catch (error) {
      errEl.textContent = error.message;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Reset password";
    }
  };

  (initialEmail ? codeEl : emailEl).focus();
}

async function changeAdminPassword() {
  const currentPassword = $("#adminCur").value;
  const newPassword = $("#adminNew").value;
  const status = $("#adminPasswordStatus");
  status.textContent = "";
  if (!currentPassword) return (status.textContent = "Enter your current password.");
  if (newPassword.length < 12 || newPassword.length > 128 || !/\d/.test(newPassword)) return (status.textContent = "Use 12 to 128 characters, including a number.");
  const token = sessionStorage.getItem(ADMIN_TOKEN) || localStorage.getItem(ADMIN_TOKEN);
  const button = $("#adminChangePassword");
  button.disabled = true;
  try {
    const response = await fetch("/api/admin/password", {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token || ""}` },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "The password could not be changed.");
    sessionStorage.removeItem(ADMIN_TOKEN);
    localStorage.removeItem(ADMIN_TOKEN);
    sessionStorage.removeItem(USER_TOKEN);
    localStorage.removeItem(USER_TOKEN);
    sessionStorage.removeItem(SES);
    localStorage.removeItem(SES);
    $("#adminCur").value = $("#adminNew").value = "";
    status.textContent = "Password changed. Sign in again with your new password.";
    setTimeout(() => goTo("login.html"), 1200);
  } catch (error) {
    status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
}

function updateEmail() {
  const email = $("#ue").value.trim();
  if (!valid(email)) return toast("Enter a valid email address.");
  if (email.toLowerCase() === USER.email.toLowerCase()) return toast("That is already your email address.");
  saveSettings({ email }, "Email updated.");
}

async function changePassword() {
  const current = $("#cur").value, next = $("#new").value;
  if (next.length < 12 || !/\d/.test(next)) return toast("Use at least 12 characters, including a number.");
  try {
    const data = await userRequest("/api/users/password", "PUT", { currentPassword: current, newPassword: next }, authToken(USER_TOKEN));
    USER = cacheServerUser(data.user, USER);
    sessionStorage.setItem(USER_TOKEN, data.token);
    if (localStorage.getItem(USER_TOKEN)) localStorage.setItem(USER_TOKEN, data.token);
    users.put(USER); bind(USER); $("#cur").value = $("#new").value = ""; toast("Password updated.");
  } catch (error) { toast(error.message); }
}

async function deleteAccount() {
  if (USER.role !== "user" || !authToken(USER_TOKEN)) return toast("Account deletion is available only for signed-in member accounts.");
  if (!confirm("Permanently delete your AERA account? This cannot be undone.")) return;
  const button = $("#del");
  if (button) button.disabled = true;
  try { await userRequest("/api/users/account", "DELETE", null, authToken(USER_TOKEN)); }
  catch (error) {
    if (button) button.disabled = false;
    return toast(error.message);
  }
  window.AeraSync?.pause();
  users.remove(USER.id);
  Object.keys(localStorage)
    .filter((key) => key.endsWith(`.${USER.id}`))
    .forEach((key) => localStorage.removeItem(key));
  try {
    Object.keys(sessionStorage)
      .filter((key) => key.endsWith(`.${USER.id}`))
      .forEach((key) => sessionStorage.removeItem(key));
    sessionStorage.removeItem(SES);
    localStorage.removeItem(SES);
    sessionStorage.removeItem(USER_TOKEN);
    localStorage.removeItem(USER_TOKEN);
  } catch {}
  goTo("index.html");
}

function initProfile() {
  const countryInput = $("#countrySearch");
  const countryMenu = $("#countryMenu");
  const ALL_COUNTRIES = Object.keys(AERA_CITIES_BY_COUNTRY).sort((a, b) => a.localeCompare(b));
  let lastValidCountry = countryInput?.value || "Philippines";

  const renderCountryMenu = (query = "") => {
    if (!countryMenu) return;
    const q = query.trim().toLowerCase();
    const matches = q
      ? ALL_COUNTRIES.filter((c) => c.toLowerCase().includes(q))
      : ALL_COUNTRIES;

    countryMenu.innerHTML = matches.length
      ? matches
          .map(
            (c) =>
              `<li role="option" data-country="${c}" aria-selected="${c === lastValidCountry}">${c}</li>`,
          )
          .join("")
      : `<li class="empty">No matching country</li>`;
    countryMenu.hidden = false;
  };

  const pickCountry = (country) => {
    lastValidCountry = country;
    if (countryInput) countryInput.value = country;
    if (countryMenu) countryMenu.hidden = true;
    syncProvincesForCountry(country, "");
    countryInput?.dispatchEvent(new Event("change", { bubbles: true }));
  };

  countryInput?.addEventListener("focus", () => {
    lastValidCountry = ALL_COUNTRIES.includes(countryInput.value)
      ? countryInput.value
      : lastValidCountry;
    countryInput.select();
    renderCountryMenu("");
  });

  countryInput?.addEventListener("input", () => {
    renderCountryMenu(countryInput.value);
  });

  countryMenu?.addEventListener("mousedown", (e) => {
    const item = e.target.closest("li[data-country]");
    if (!item) return;
    e.preventDefault();
    pickCountry(item.dataset.country);
  });

  countryInput?.addEventListener("blur", () => {
    setTimeout(() => {
      if (!countryMenu) return;
      countryMenu.hidden = true;
      const exact = ALL_COUNTRIES.find(
        (c) => c.toLowerCase() === countryInput.value.trim().toLowerCase(),
      );
      if (exact) {
        if (exact !== lastValidCountry) pickCountry(exact);
        else countryInput.value = exact;
      } else {
        countryInput.value = lastValidCountry;
      }
    }, 120);
  });

  $("#save").onclick = () => saveSettings(fields(), "Profile saved.");
}

function exportData() {
  const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const profile = Object.entries(USER)
    .filter(([k]) => !["pwHash", "salt", "avatar", "role"].includes(k))
    .map(([k, v]) => q(k) + "," + q(Array.isArray(v) ? v.join("; ") : v));
  const activities = Tracker.read().map((r) =>
    [r.date, r.category, r.type, r.quantity, r.unit, r.emissions, r.note].map(q).join(","),
  );
  const csv = [
    "field,value",
    ...profile,
    "",
    "Date,Category,Activity,Quantity,Unit,CO2e_kg,Note",
    ...activities,
  ].join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = "aera-data.csv";
  a.click();
  URL.revokeObjectURL(a.href);
}

window.aeraReady = (() => {
  USER = loadUser();
  if (!USER && ["profile", "account", "privacy"].includes(page)) {
    const guestLabels = { name: "Guest", initials: "G", since: "—", changed: "—" };
    for (const [key, label] of Object.entries(guestLabels)) {
      $$('[data-bind="' + key + '"]').forEach((element) => {
        element.textContent = label;
      });
    }
    $$("main input, main select, main button").forEach((control) => {
      control.disabled = true;
      if (control.matches('input[type="text"], input[type="email"]')) control.value = "";
    });
    $("#del")?.closest("section")?.remove();
    $("#so")?.closest("section")?.remove();
    const login = document.createElement("a");
    login.href = "login.html";
    login.className = "btn";
    login.textContent = "Log in to edit";
    $("#save").replaceWith(login);
    return Promise.resolve(false);
  }
  if (USER) bind(USER);
  init();
  bindStats();
  return Promise.resolve(Boolean(USER));
})();
