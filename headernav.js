const HEADER_CACHE_KEY = "aera_header_html_v11";
const SESSION_KEYS = ["aera_session", "aera_admin_token", "aera_user_token"];
const ADMIN_PAGES = new Set([
  "",
  "index.html",
  "activitytracking.html",
  "resources.html",
  "articles.html",
  "article.html",
  "calculations.html",
  "leaderboard.html",
  "challenges.html",
  "challenge.html",
  "admin.html",
  "account-settings.html",
]);

function readUsers() {
  try {
    return JSON.parse(localStorage.getItem("aera_users") || "{}");
  } catch {
    return {};
  }
}

function currentUser(users = readUsers()) {
  try {
    const id = sessionStorage.getItem("aera_session") || localStorage.getItem("aera_session");
    if (!id) return null;
    return users[id] || Object.values(users).find((u) => u.email === id || u.id === id) || null;
  } catch {
    return null;
  }
}

function applyRole(root, user = currentUser()) {
  const isAdmin = user?.role === "admin";
  const isMember = user?.role === "user";
  root.querySelectorAll("[data-member-only]").forEach((el) => (el.hidden = isAdmin));
  root.querySelectorAll("[data-admin-only]").forEach((el) => (el.hidden = !isAdmin));
  root.querySelectorAll("[data-user-only]").forEach((el) => (el.hidden = !isMember));
}

function clearSession() {
  try {
    for (const key of SESSION_KEYS) {
      sessionStorage.removeItem(key);
      localStorage.removeItem(key);
    }
  } catch {}
}

function checkTermsConsent(user, users) {
  if (!user || user.role === "admin" || user.termsAcceptedVersion === "2026-11") return;
  try {
    if (localStorage.getItem("aera_terms_pending_v1") === "2026-11") {
      user.termsAcceptedVersion = "2026-11";
      user.termsAcceptedAt = new Date().toISOString();
      localStorage.setItem("aera_users", JSON.stringify(users));
      localStorage.removeItem("aera_terms_pending_v1");
      return;
    }
    if (window.__aeraTermsPrompted) return;
    window.__aeraTermsPrompted = true;

    const showGate = () =>
      window.AeraTerms?.open({
        tab: "terms",
        mode: "gate",
        onAccept: () => window.AeraTerms.recordAcceptanceForCurrentUser(),
        onDecline: () => {
          clearSession();
          location.assign("index.html");
        },
      });

    if (window.AeraTerms) {
      showGate();
    } else {
      const s = document.createElement("script");
      s.src = "termsModal.js?v=20261204-account-sync2";
      s.onload = showGate;
      document.head.appendChild(s);
    }
  } catch {}
}

function applyHeaderProfile(header) {
  if (!header) return;
  const users = readUsers();
  const user = currentUser(users);
  const isAdmin = user?.role === "admin";
  const avatar = header.querySelector(".profile-avatar");
  const nameEl = header.querySelector(".profile-name");
  const parts = (user?.name || "").trim().split(/\s+/).filter(Boolean);

  if (avatar) {
    avatar.textContent = user
      ? ((parts[0]?.[0] || "") + (parts.length > 1 ? parts.at(-1)[0] : "")).toUpperCase() || "A"
      : "G";
  }
  if (nameEl && parts.length) nameEl.textContent = parts[0];

  applyRole(header, user);
  const community = header.querySelector('.nav-link[href="leaderboard.html"]');
  const resources = header.querySelector('.nav-link[href="resources.html"]');
  if (community && resources) {
    if (isAdmin) resources.before(community);
    else community.before(resources);
  }

  const out = header.querySelector(".logout-link");
  if (!user && out) {
    out.textContent = "Log in";
    out.href = "login.html";
    out.removeAttribute("data-out");
    out.classList.add("login-link");
  }

  checkTermsConsent(user, users);
}

function initializeHeaderNav() {
  const header = document.querySelector(".navbar");
  if (!header) return;

  applyHeaderProfile(header);

  if (header.dataset.initialized) return;
  header.dataset.initialized = "true";

  const navLinks = header.querySelectorAll(".nav-link");
  const navbarCenter = document.getElementById("navbarCenter");
  const hamburgerBtn = document.getElementById("hamburgerBtn");
  const profileMenu = document.getElementById("profileMenu");
  const dropdownContent = document.getElementById("dropdownContent");

  const file = location.pathname.split("/").pop().toLowerCase();
  const page = (document.body.dataset.page || "").toLowerCase();

  let activeLabel = "";
  if (
    ["carboncalculator.html", "activitytracking.html", "activityhistory.html"].includes(file) ||
    ["calculator", "tracking", "history"].includes(page)
  ) {
    activeLabel = "tracker";
  } else if (
    ["overview.html", "categbreakdown.html", "emissiontrends.html", "footprinthistory.html"].includes(file) ||
    ["overview", "category-breakdown", "emission-trends", "footprint-history"].includes(page)
  ) {
    activeLabel = "analytics";
  }

  if (!file || file === "index.html") activeLabel = "home";

  const section = (document.body.dataset.section || "").toLowerCase();
  if (section) activeLabel = section;

  navLinks.forEach((link) => {
    const label = link.textContent.trim().toLowerCase();
    link.classList.toggle("active", Boolean(activeLabel) && label === activeLabel);
  });

  header.querySelector(".logout-link[data-out]")?.addEventListener("click", (e) => {
    e.preventDefault();
    clearSession();
    if (window.AeraTransition) AeraTransition.go("index.html");
    else location.assign("index.html");
  });

  navLinks.forEach((link) => {
    link.addEventListener("click", function () {
      if (navbarCenter && navbarCenter.classList.contains("mobile-active")) {
        navbarCenter.classList.remove("mobile-active");
        if (hamburgerBtn) hamburgerBtn.classList.remove("active");
      }
    });
  });

  if (hamburgerBtn && navbarCenter) {
    hamburgerBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      hamburgerBtn.classList.toggle("active");
      navbarCenter.classList.toggle("mobile-active");
      if (dropdownContent && dropdownContent.classList.contains("show")) {
        dropdownContent.classList.remove("show");
      }
    });
  }

  if (profileMenu && dropdownContent) {
    profileMenu.addEventListener("click", (e) => {
      if (dropdownContent.contains(e.target)) return;
      e.stopPropagation();
      dropdownContent.classList.toggle("show");
    });
  }

  window.addEventListener("click", (e) => {
    if (dropdownContent?.classList.contains("show") && !profileMenu.contains(e.target)) {
      dropdownContent.classList.remove("show");
    }
    if (navbarCenter && navbarCenter.classList.contains("mobile-active")) {
      if (!e.target.closest(".navbar")) {
        navbarCenter.classList.remove("mobile-active");
        if (hamburgerBtn) hamburgerBtn.classList.remove("active");
      }
    }
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 768) {
      navbarCenter?.classList.remove("mobile-active");
      hamburgerBtn?.classList.remove("active");
    }
  });
}

const sharedFooterHtml = () =>
  `<span>AERA<i>/</i>Breathe easy.</span><span>Estimates, not exact measurements. · <a href="resources.html">Help center</a>${
    currentUser()?.role === "admin" ? "" : ' · <a href="privacy-settings.html">Privacy</a>'
  }</span>`;

function ensureSharedFooter() {
  const file = location.pathname.split("/").pop().toLowerCase();
  if (!file || file === "index.html") return;

  document.querySelectorAll("footer:not(.pf)").forEach((el) => el.remove());

  let footer = document.querySelector("footer.pf");
  if (!footer) {
    footer = document.createElement("footer");
    footer.className = "pf";
    document.body.appendChild(footer);
  }
  const html = sharedFooterHtml();
  if (footer.innerHTML !== html) footer.innerHTML = html;
}

function mountHeaderHtml(host, html) {
  const parsed = new DOMParser().parseFromString(html, "text/html");
  const nav = parsed.querySelector(".navbar");
  const ai = parsed.getElementById("ai-assistant-placeholder");
  if (!nav) return;
  host.replaceChildren(nav);
  if (ai && !document.getElementById("ai-assistant-placeholder") && currentUser()?.role !== "admin") {
    host.insertAdjacentElement("afterend", ai);
  }
  initializeHeaderNav();
  document.dispatchEvent(new Event("aera:header-ready"));
}

(() => {
  const host = document.querySelector("[data-load-header]");
  if (!host) return;

  const cached = sessionStorage.getItem(HEADER_CACHE_KEY);
  if (cached) {
    mountHeaderHtml(host, cached);
    return;
  }

  fetch("HeaderNav.html?v=20261205-challenge-crud-nav")
    .then((response) => {
      if (!response.ok) throw new Error("Header could not load");
      return response.text();
    })
    .then((html) => {
      sessionStorage.setItem(HEADER_CACHE_KEY, html);
      mountHeaderHtml(host, html);
    })
    .catch(() => {
      const link = document.createElement("a");
      link.href = "ActivityTracking.html";
      link.textContent = "AERA · Back to tracker";
      link.className = "header-fallback";
      host.replaceChildren(link);
    });
})();

document.addEventListener("DOMContentLoaded", () => {
  initializeHeaderNav();
  ensureSharedFooter();
});
document.addEventListener("aera:header-ready", () => {
  initializeHeaderNav();
  ensureSharedFooter();
});
window.addEventListener("pageshow", () => applyHeaderProfile(document.querySelector(".navbar")));
window.addEventListener("storage", () => applyHeaderProfile(document.querySelector(".navbar")));

(() => {
  const PUBLIC_PAGES = new Set([
    "",
    "index.html",
    "login.html",
    "register.html",
    "resources.html",
    "articles.html",
    "article.html",
    "calculations.html",
  ]);

  const currentFile = location.pathname.split("/").pop().toLowerCase();
  if (currentUser()?.role === "admin" && !ADMIN_PAGES.has(currentFile)) {
    location.replace("admin.html");
    return;
  }
  let authModal = null;
  let hardGate = false;

  const ensureAuthModal = () => {
    if (authModal) return;
    const style = document.createElement("style");
    style.textContent = `
      .aera-auth-backdrop {
        position: fixed;
        inset: 0;
        z-index: 10000;
        display: grid;
        place-items: center;
        padding: 20px;
        background: rgba(22, 55, 43, 0.42);
        backdrop-filter: blur(5px);
        font-family: "DM Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        opacity: 0;
        visibility: hidden;
        pointer-events: none;
        transition: opacity 0.22s ease, visibility 0.22s ease;
      }
      .aera-auth-backdrop.is-open {
        opacity: 1;
        visibility: visible;
        pointer-events: auto;
      }
      .aera-auth-dialog {
        width: 100%;
        max-width: 420px;
        padding: 26px;
        border-radius: 20px;
        background: #ffffff;
        border: 1px solid #dce3d7;
        box-shadow: 0 28px 60px -20px rgba(22, 55, 43, 0.38);
        opacity: 0;
        transform: translateY(14px) scale(0.97);
        transition: opacity 0.22s cubic-bezier(0.22, 1, 0.36, 1), transform 0.26s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .aera-auth-backdrop.is-open .aera-auth-dialog {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
      .aera-auth-badge {
        display: inline-block;
        padding: 4px 10px;
        border-radius: 99px;
        background: #eaf0e3;
        color: #2b5b43;
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.05em;
        text-transform: uppercase;
        margin-bottom: 10px;
      }
      .aera-auth-dialog h3 {
        margin: 0 0 8px;
        font-family: "Plus Jakarta Sans", "DM Sans", sans-serif;
        font-size: 20px;
        font-weight: 700;
        color: #1e3629;
      }
      .aera-auth-dialog p {
        margin: 0 0 22px;
        font-size: 14px;
        line-height: 1.55;
        color: #556b60;
      }
      .aera-auth-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        justify-content: flex-end;
      }
      .aera-auth-btn {
        padding: 10px 16px;
        border-radius: 10px;
        border: 1px solid #dce3d7;
        background: #ffffff;
        color: #485e53;
        font: 600 13.5px "DM Sans", sans-serif;
        text-decoration: none;
        cursor: pointer;
        transition: background-color 0.18s ease, border-color 0.18s ease, color 0.18s ease;
      }
      .aera-auth-btn:hover { background: #f2f6ef; color: #1e3629; }
      .aera-auth-btn.primary {
        background: #31694e;
        border-color: #31694e;
        color: #ffffff;
      }
      .aera-auth-btn.primary:hover { background: #27583f; border-color: #27583f; }
    `;
    document.head.appendChild(style);

    authModal = document.createElement("div");
    authModal.className = "aera-auth-backdrop";
    authModal.setAttribute("aria-hidden", "true");
    authModal.innerHTML = `
      <div class="aera-auth-dialog" role="dialog" aria-modal="true" aria-labelledby="aeraAuthTitle">
        <span class="aera-auth-badge">Account Required</span>
        <h3 id="aeraAuthTitle">Log in or sign up to continue</h3>
        <p>Create a free AERA account or log in to track activities, view your analytics, join the community, and use AERA AI.</p>
        <div class="aera-auth-actions">
          <button type="button" class="aera-auth-btn" id="aeraAuthCancel">Cancel</button>
          <a class="aera-auth-btn" id="aeraAuthRegister" href="register.html">Sign up</a>
          <a class="aera-auth-btn primary" id="aeraAuthLogin" href="login.html">Log in</a>
        </div>
      </div>
    `;
    document.body.appendChild(authModal);

    const closeModal = () => {
      if (hardGate) {
        location.replace("index.html");
        return;
      }
      authModal.classList.remove("is-open");
      authModal.setAttribute("aria-hidden", "true");
    };

    authModal.querySelector("#aeraAuthCancel").addEventListener("click", closeModal);
    authModal.addEventListener("click", (e) => {
      if (e.target === authModal) closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && authModal.classList.contains("is-open")) closeModal();
    });
  };

  const openAuthModal = (isHardGate = false) => {
    ensureAuthModal();
    hardGate = isHardGate;
    authModal.querySelector("#aeraAuthCancel").textContent = isHardGate ? "Back to Home" : "Cancel";
    authModal.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => authModal.classList.add("is-open"));
  };

                                                                                      
  document.addEventListener(
    "click",
    (e) => {
      if (currentUser()) return;

                                                   
      const aiTrigger = e.target.closest("#ai-assistant-placeholder, .ai-fab, .ai-bubble-btn");
      if (aiTrigger) {
        e.preventDefault();
        e.stopPropagation();
        openAuthModal();
        return;
      }

      const link = e.target.closest("a[href]");
      if (!link) return;
      const rawHref = link.getAttribute("href") || "";
      if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("javascript:")) return;

      try {
        const url = new URL(link.href, location.href);
        if (url.origin !== location.origin) return;
        const targetFile = url.pathname.split("/").pop().toLowerCase();
        if (!PUBLIC_PAGES.has(targetFile)) {
          e.preventDefault();
          e.stopPropagation();
          openAuthModal();
        }
      } catch {}
    },
    true,
  );

                                                                                             
  document.addEventListener("DOMContentLoaded", () => {
    if (!currentUser() && !PUBLIC_PAGES.has(currentFile)) {
      openAuthModal(true);
    }
  });
})();
