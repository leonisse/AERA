(() => {
  const TERMS_VERSION = "2026-11";
  const PENDING_KEY = "aera_terms_pending_v1";

  const STYLE = `
    .terms-trigger {
      display: inline;
      padding: 0;
      margin: 0;
      border: 0;
      background: transparent;
      color: #31694e;
      font: inherit;
      font-weight: 600;
      text-decoration: underline;
      text-underline-offset: 3px;
      cursor: pointer;
      transition: color 0.18s ease;
    }
    .terms-trigger:hover { color: #1e3629; }

    .aera-terms-backdrop {
      position: fixed;
      inset: 0;
      z-index: 9999;
      display: grid;
      place-items: center;
      padding: 20px;
      background: rgba(22, 55, 43, 0.42);
      backdrop-filter: blur(5px);
      font-family: "DM Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      opacity: 0;
      visibility: hidden;
      pointer-events: none;
      transition: opacity 0.24s ease, visibility 0.24s ease;
    }
    .aera-terms-backdrop.is-open {
      opacity: 1;
      visibility: visible;
      pointer-events: auto;
    }

    .aera-terms-dialog {
      width: 100%;
      max-width: 560px;
      max-height: min(86vh, 680px);
      display: flex;
      flex-direction: column;
      background: #ffffff;
      border: 1px solid #dce3d7;
      border-radius: 20px;
      box-shadow: 0 28px 60px -20px rgba(22, 55, 43, 0.38);
      overflow: hidden;
      opacity: 0;
      transform: translateY(16px) scale(0.97);
      transition:
        opacity 0.24s cubic-bezier(0.22, 1, 0.36, 1),
        transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
    }
    .aera-terms-backdrop.is-open .aera-terms-dialog {
      opacity: 1;
      transform: translateY(0) scale(1);
    }

    .aera-terms-head {
      padding: 22px 24px 16px;
      border-bottom: 1px solid #e6ece0;
    }
    .aera-terms-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
    }
    .aera-terms-badge {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 99px;
      background: #eaf0e3;
      color: #2b5b43;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      margin-bottom: 8px;
    }
    .aera-terms-head h2 {
      margin: 0;
      font-family: "Plus Jakarta Sans", "DM Sans", sans-serif;
      font-size: 21px;
      font-weight: 700;
      color: #1e3629;
    }
    .aera-terms-sub {
      margin: 4px 0 0;
      font-size: 13.5px;
      color: #556b60;
    }
    .aera-terms-close {
      border: 0;
      background: transparent;
      color: #556b60;
      width: 32px;
      height: 32px;
      border-radius: 8px;
      font-size: 20px;
      line-height: 1;
      cursor: pointer;
      transition: background-color 0.18s ease, color 0.18s ease;
    }
    .aera-terms-close:hover { background: #f2f6ef; color: #1e3629; }
    .aera-terms-tabs {
      display: flex;
      gap: 8px;
      margin-top: 14px;
    }
    .aera-terms-tab {
      padding: 7px 14px;
      border-radius: 10px;
      border: 1px solid #dce3d7;
      background: #ffffff;
      color: #556b60;
      font: 600 13px "DM Sans", sans-serif;
      cursor: pointer;
      transition: background-color 0.2s ease, color 0.2s ease, border-color 0.2s ease;
    }
    .aera-terms-tab[aria-selected="true"] {
      background: #31694e;
      border-color: #31694e;
      color: #ffffff;
    }
    .aera-terms-body {
      padding: 18px 24px;
      overflow-y: auto;
      font-size: 14px;
      line-height: 1.6;
      color: #354c41;
      transition: opacity 0.16s ease;
    }
    .aera-terms-body.is-switching { opacity: 0; }
    .aera-terms-body h3 {
      margin: 14px 0 6px;
      font-family: "Plus Jakarta Sans", "DM Sans", sans-serif;
      font-size: 14.5px;
      font-weight: 700;
      color: #1e3629;
    }
    .aera-terms-body h3:first-child { margin-top: 0; }
    .aera-terms-body p { margin: 0 0 10px; }
    .aera-terms-body ul { margin: 0 0 10px; padding-left: 18px; }
    .aera-terms-body li { margin: 4px 0; }
    .aera-terms-foot {
      padding: 16px 24px;
      border-top: 1px solid #e6ece0;
      background: #f9fbf7;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }
    .aera-terms-ver {
      font-size: 12px;
      color: #627269;
    }
    .aera-terms-actions {
      display: flex;
      gap: 10px;
      margin-left: auto;
    }
    .aera-tbtn {
      padding: 10px 16px;
      border-radius: 10px;
      border: 1px solid #dce3d7;
      background: #ffffff;
      color: #485e53;
      font: 600 13.5px "DM Sans", sans-serif;
      cursor: pointer;
      transition: background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease;
    }
    .aera-tbtn:hover { background: #eef3ea; color: #1e3629; }
    .aera-tbtn.primary {
      background: #31694e;
      border-color: #31694e;
      color: #ffffff;
    }
    .aera-tbtn.primary:hover { background: #27583f; border-color: #27583f; }
    .aera-tbtn.danger { color: #8a3b2e; }
    .aera-tbtn.danger:hover { background: #fdf3f2; border-color: #ecc9c5; }

    @media (prefers-reduced-motion: reduce) {
      .aera-terms-backdrop,
      .aera-terms-dialog,
      .aera-terms-body {
        transition: none;
      }
    }

    body[data-page="register"] #f button[type="submit"]:disabled {
      opacity: 0.48;
      cursor: not-allowed;
      pointer-events: none;
    }
  `;

  const TERMS_HTML = `
    <h3>1. Purpose &amp; Estimates</h3>
    <p>AERA helps you track everyday carbon emissions across transportation, energy, food, shopping, and waste. All CO₂e figures are standardized estimates for personal guidance, not certified carbon audits.</p>
    <h3>2. Your Account</h3>
    <p>You are responsible for keeping your login details accurate and secure. Please log genuine activities when participating in community leaderboards or challenges.</p>
    <h3>3. AI Assistant Features</h3>
    <p>AERA AI (Chat and Voice Command) provides practical sustainability suggestions. AI responses and estimates may occasionally be imperfect and should be reviewed before relying on them.</p>
    <h3>4. Acceptable Use</h3>
    <p>Do not upload unlawful content, attempt to disrupt the application, or misuse community features.</p>
  `;

  const PRIVACY_HTML = `
    <h3>1. Local-First Storage</h3>
    <p>Your profile, logged activities, goals, community progress, and chat threads are saved to your account on AERA’s server so they are available across devices. Your data stays associated with your account. Administrators can review profile and activity, goal, and community data in the Admin Dashboard. We never sell your personal information.</p>
    <h3>2. What We Process</h3>
    <ul>
      <li><strong>Account &amp; Profile:</strong> Name, email, province or region, country and preferences.</li>
      <li><strong>Activity Data:</strong> Logged trips, energy use, meals, purchases, and waste entries.</li>
      <li><strong>Optional AI Inputs:</strong> Text prompts and voice transcripts you explicitly submit to AERA AI are sent to the configured AI endpoint only to generate your response.</li>
    </ul>
    <h3>3. Your Controls (RA 10173 Aligned)</h3>
    <p>You can update visibility settings, export your data as CSV, or permanently delete your account at any time in <strong>Privacy settings</strong> and <strong>Account settings</strong>.</p>
  `;

  function injectStyle() {
    if (document.getElementById("aera-terms-style")) return;
    const styleEl = document.createElement("style");
    styleEl.id = "aera-terms-style";
    styleEl.textContent = STYLE;
    document.head.appendChild(styleEl);
  }

  injectStyle();

  let backdrop = null;
  let activeMode = "preview";
  let onAcceptCb = null;
  let onDeclineCb = null;
  let tabTimer = null;

  function ensureMounted() {
    if (backdrop) return;
    injectStyle();

    backdrop = document.createElement("div");
    backdrop.className = "aera-terms-backdrop";
    backdrop.setAttribute("aria-hidden", "true");
    backdrop.innerHTML = `
      <div class="aera-terms-dialog" role="dialog" aria-modal="true" aria-labelledby="aeraTermsTitle">
        <div class="aera-terms-head">
          <div class="aera-terms-top">
            <div>
              <span class="aera-terms-badge">AERA Agreement</span>
              <h2 id="aeraTermsTitle">Terms of Service &amp; Privacy Policy</h2>
              <p class="aera-terms-sub">Please review how AERA handles your data and footprint estimates.</p>
            </div>
            <button type="button" class="aera-terms-close" id="aeraTermsClose" aria-label="Close">&times;</button>
          </div>
          <div class="aera-terms-tabs" role="tablist">
            <button type="button" class="aera-terms-tab" role="tab" data-tab="terms" aria-selected="true">Terms of Service</button>
            <button type="button" class="aera-terms-tab" role="tab" data-tab="privacy" aria-selected="false">Privacy Policy</button>
          </div>
        </div>
        <div class="aera-terms-body" id="aeraTermsBody"></div>
        <div class="aera-terms-foot">
          <span class="aera-terms-ver">Updated November 2026</span>
          <div class="aera-terms-actions">
            <button type="button" class="aera-tbtn" id="aeraTermsDecline">Close</button>
            <button type="button" class="aera-tbtn primary" id="aeraTermsAccept">I Agree</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(backdrop);

    const tabs = backdrop.querySelectorAll(".aera-terms-tab");
    const body = backdrop.querySelector("#aeraTermsBody");
    const setTab = (name, animate = false) => {
      tabs.forEach((t) => t.setAttribute("aria-selected", String(t.dataset.tab === name)));
      const html = name === "privacy" ? PRIVACY_HTML : TERMS_HTML;
      if (!animate) {
        body.innerHTML = html;
        body.scrollTop = 0;
        return;
      }
      clearTimeout(tabTimer);
      body.classList.add("is-switching");
      tabTimer = setTimeout(() => {
        body.innerHTML = html;
        body.scrollTop = 0;
        body.classList.remove("is-switching");
      }, 140);
    };
    backdrop._setTab = setTab;
    setTab("terms", false);

    tabs.forEach((t) => t.addEventListener("click", () => setTab(t.dataset.tab, true)));

    backdrop.querySelector("#aeraTermsClose").addEventListener("click", () => {
      if (activeMode !== "gate") close();
    });

    backdrop.querySelector("#aeraTermsDecline").addEventListener("click", () => {
      const cb = onDeclineCb;
      close();
      if (typeof cb === "function") cb();
    });

    backdrop.querySelector("#aeraTermsAccept").addEventListener("click", () => {
      const cb = onAcceptCb;
      close();
      if (typeof cb === "function") cb();
    });

    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop && activeMode !== "gate") close();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && backdrop.classList.contains("is-open") && activeMode !== "gate") {
        close();
      }
    });
  }

  function close() {
    if (!backdrop) return;
    backdrop.classList.remove("is-open");
    backdrop.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  function open({ tab = "terms", mode = "preview", onAccept = null, onDecline = null } = {}) {
    ensureMounted();
    activeMode = mode;
    onAcceptCb = onAccept;
    onDeclineCb = onDecline;

    const closeBtn = backdrop.querySelector("#aeraTermsClose");
    const declineBtn = backdrop.querySelector("#aeraTermsDecline");
    const acceptBtn = backdrop.querySelector("#aeraTermsAccept");

    if (mode === "gate") {
      closeBtn.hidden = true;
      declineBtn.textContent = "Decline & Log out";
      declineBtn.classList.add("danger");
      acceptBtn.textContent = "I Agree & Continue";
    } else {
      closeBtn.hidden = false;
      declineBtn.textContent = "Close";
      declineBtn.classList.remove("danger");
      acceptBtn.textContent = "I Agree";
    }

    backdrop._setTab(tab, false);
    backdrop.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    requestAnimationFrame(() => backdrop.classList.add("is-open"));
  }

  function recordAcceptanceForCurrentUser() {
    try {
      const sessionId = sessionStorage.getItem("aera_session") || localStorage.getItem("aera_session");
      const users = JSON.parse(localStorage.getItem("aera_users") || "{}");
      const key =
        sessionId && users[sessionId]
          ? sessionId
          : sessionId === "1" && Object.keys(users).length === 1
            ? Object.keys(users)[0]
            : null;
      if (key && users[key]) {
        users[key].termsAcceptedVersion = TERMS_VERSION;
        users[key].termsAcceptedAt = new Date().toISOString();
        localStorage.setItem("aera_users", JSON.stringify(users));
        const token = sessionStorage.getItem("aera_user_token") || localStorage.getItem("aera_user_token");
        if (users[key].role === "user" && token) {
          fetch("/api/users/profile", {
            method: "PUT",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
            body: JSON.stringify({ termsAcceptedVersion: users[key].termsAcceptedVersion, termsAcceptedAt: users[key].termsAcceptedAt }),
          }).catch(() => {});
        }
      }
      localStorage.removeItem(PENDING_KEY);
    } catch {}
  }

  window.AeraTerms = {
    version: TERMS_VERSION,
    pendingKey: PENDING_KEY,
    open,
    recordAcceptanceForCurrentUser,
  };

document.addEventListener("DOMContentLoaded", () => {
    const checkbox = document.getElementById("tc");
    const form = document.getElementById("f");
    const submitBtn = form?.querySelector('button[type="submit"]');

    const isRegisterFormReady = () => {
      if (!form || !checkbox) return true;
      const inputs = [...form.querySelectorAll('input:not([type="checkbox"]):not([type="hidden"])')];
      const allFilled = inputs.every((el) => el.value.trim().length > 0);
      const emailInput = form.querySelector('input[type="email"]');
      const emailValid = !emailInput || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailInput.value.trim());
      const pwdInput = form.querySelector('#p, input[autocomplete="new-password"], input[type="password"]');
      const pwdVal = pwdInput ? pwdInput.value : "";
      const pwdValid = !pwdInput || (pwdVal.length >= 12 && /\d/.test(pwdVal));
      return allFilled && emailValid && pwdValid && checkbox.checked;
    };

    const syncSubmitState = () => {
      if (document.body.dataset.page !== "register" || !submitBtn) return;
      submitBtn.disabled = !isRegisterFormReady();
    };

    document.querySelectorAll("[data-open-terms]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        open({
          tab: btn.dataset.openTerms === "privacy" ? "privacy" : "terms",
          mode: "preview",
          onAccept: () => {
            if (checkbox) {
              checkbox.checked = true;
              syncSubmitState();
            }
          },
        });
      });
    });

    if (document.body.dataset.page === "register" && form && checkbox) {
      form.addEventListener("input", syncSubmitState);
      form.addEventListener("change", syncSubmitState);
      syncSubmitState();

      form.addEventListener(
        "submit",
        (e) => {
          if (!isRegisterFormReady()) {
            e.preventDefault();
            e.stopImmediatePropagation();
            syncSubmitState();
            return;
          }
          try {
            localStorage.setItem(PENDING_KEY, TERMS_VERSION);
          } catch {}
        },
        true,
      );
    }
  });
})();
