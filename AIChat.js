document.addEventListener("DOMContentLoaded", () => {
  const CHAT_API = location.protocol === "file:" ? "http://localhost:4317/api/chat" : "/api/chat";
  const accountId = (() => {
    try {
      const id = sessionStorage.getItem("aera_session") || localStorage.getItem("aera_session");
      const users = JSON.parse(localStorage.getItem("aera_users") || "{}");
      const user = users[id];
      return user?.role === "user" ? user.id : "guest";
    } catch { return "guest"; }
  })();
  const STORAGE_KEY = `aera.chat.conversations.v1.${accountId}`;
  const $ = (id) => document.getElementById(id);
  const esc = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
    );

  const chatSvg =
    '<svg class="ic" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
  const pinSvg =
    '<svg class="ic pin-ic" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>';
  const renameSvg =
    '<svg class="ic" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
  const trashSvg =
    '<svg class="ic" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>';
  const extSvg =
    '<svg class="ic" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg>';
  const sparkleSvg =
    '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4l1.8 4.7L15.5 10.5 10.8 12.3 9 17l-1.8-4.7L2.5 10.5l4.7-1.8zM18 3v4M16 5h4M18 15v4M16 17h4"/></svg>';

  const WELCOME_MESSAGES = [
    {
      title: "Ready for a lighter day?",
      body: "Ask about your logged footprint, explore practical habit swaps, or start wherever you are today.",
    },
    {
      title: "What would you like to explore?",
      body: "Whether it is daily commutes, home energy, or meal choices, we can figure out one realistic next step together.",
    },
    {
      title: "Start a fresh conversation.",
      body: "Share a routine you want to improve or ask a question about your emissions—no change is too small to look into.",
    },
    {
      title: "Let’s take a closer look.",
      body: "Curious which habits matter most this month? Ask anything below and I’ll tailor ideas to your logged activities.",
    },
    {
      title: "Small steps add up.",
      body: "Tell me about your schedule, budget, or everyday choices, and we’ll find low-effort ways to trim your footprint.",
    },
    {
      title: "Good to see you here.",
      body: "Ask a sustainability question, review your recent numbers, or brainstorm an easy swap to try this week.",
    },
  ];

  const STARTER_PROMPTS = [
    "How can I lower my footprint this week?",
    "Review my logged activities this month",
    "Suggest an easy low-carbon habit swap",
  ];

  let lastWelcomeIndex = -1;

  function pickWelcome() {
    let idx = Math.floor(Math.random() * WELCOME_MESSAGES.length);
    if (WELCOME_MESSAGES.length > 1 && idx === lastWelcomeIndex) {
      idx = (idx + 1) % WELCOME_MESSAGES.length;
    }
    lastWelcomeIndex = idx;
    return WELCOME_MESSAGES[idx];
  }

  const formatTime = (d) =>
    new Date(d || Date.now()).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const formatText = (t) =>
    esc(t)
      .split(/\n{2,}/)
      .map((p) => `<p>${p.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>")}</p>`)
      .join("");

  function syncHeaderNav() {
    const header = document.querySelector(".navbar");
    if (!header) return;

    header.querySelectorAll(".nav-link").forEach((link) => {
      const label = link.textContent.trim().toLowerCase();
      link.classList.remove("active");
      if (label === "analytics") {
        link.removeAttribute("aria-disabled");
        link.removeAttribute("data-n");
        link.href = "overview.html";
      }
    });

    const avatar = header.querySelector(".profile-avatar");
    if (avatar) {
      try {
        const sessionId = localStorage.getItem("aera_session");
        const users = JSON.parse(localStorage.getItem("aera_users") || "{}");
        const user = sessionId ? users[sessionId] : null;
        if (user && user.name) {
          const parts = user.name.trim().split(/\s+/);
          const initials =
            ((parts[0]?.[0] || "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() ||
            "A";
          avatar.textContent = initials;
        }
      } catch {}
    }
  }

  document.addEventListener("aera:header-ready", syncHeaderNav);
  syncHeaderNav();

  function loadConversations() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((c) => c && typeof c.id === "string" && Array.isArray(c.messages))
        .map((c) => ({
          id: c.id,
          title: typeof c.title === "string" ? c.title : "Untitled",
          pinned: Boolean(c.pinned),
          updatedAt: Number(c.updatedAt) || Number(c.id) || Date.now(),
          messages: c.messages,
        }));
    } catch {
      return [];
    }
  }

  function saveConversations() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.conversations));
    } catch {}
  }

  function sortConversations() {
    state.conversations.sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });
  }

  let state = {
    conversations: loadConversations(),
    activeId: null,
    busy: false,
  };
  sortConversations();

  const voiceLink = document.querySelector('.composer a[href^="voice-command.html"]');

  function syncVoiceLink() {
    if (!voiceLink) return;
    voiceLink.href = state.activeId
      ? `voice-command.html?conv=${encodeURIComponent(state.activeId)}`
      : "voice-command.html";
  }

  const ctxMenu = document.createElement("div");
  ctxMenu.className = "conv-menu";
  ctxMenu.setAttribute("role", "menu");
  ctxMenu.hidden = true;
  document.body.appendChild(ctxMenu);

  let menuTargetId = null;

  function closeContextMenu() {
    ctxMenu.hidden = true;
    menuTargetId = null;
  }

  function openContextMenu(x, y, id) {
    const conv = state.conversations.find((c) => String(c.id) === String(id));
    if (!conv) return;
    menuTargetId = conv.id;
    ctxMenu.innerHTML = `
      <button type="button" class="conv-menu-item" data-menu-action="rename" role="menuitem">
        ${renameSvg}
        <span>Rename conversation</span>
      </button>
      <button type="button" class="conv-menu-item" data-menu-action="pin" role="menuitem">
        ${pinSvg}
        <span>${conv.pinned ? "Unpin conversation" : "Pin conversation"}</span>
      </button>
      <button type="button" class="conv-menu-item danger" data-menu-action="delete" role="menuitem">
        ${trashSvg}
        <span>Delete conversation</span>
      </button>`;
    ctxMenu.hidden = false;
    const rect = ctxMenu.getBoundingClientRect();
    const left = Math.min(x, window.innerWidth - rect.width - 10);
    const top = Math.min(y, window.innerHeight - rect.height - 10);
    ctxMenu.style.left = `${Math.max(10, left)}px`;
    ctxMenu.style.top = `${Math.max(10, top)}px`;
  }

const renameModal = document.createElement("div");
  renameModal.className = "rename-backdrop";
  renameModal.hidden = true;
  renameModal.innerHTML = `
    <div class="rename-dialog" role="dialog" aria-modal="true" aria-labelledby="renameDialogTitle">
      <h3 id="renameDialogTitle">Rename conversation</h3>
      <p class="rename-sub">Give this thread a clear title so it’s easy to find later.</p>
      <form id="renameForm">
        <input type="text" id="renameInput" maxlength="60" autocomplete="off" required />
        <div class="rename-actions">
          <button type="button" class="rename-btn" id="renameCancel">Cancel</button>
          <button type="submit" class="rename-btn primary">Save</button>
        </div>
      </form>
    </div>`;
  document.body.appendChild(renameModal);

  const renameForm = renameModal.querySelector("#renameForm");
  const renameInput = renameModal.querySelector("#renameInput");
  const renameCancel = renameModal.querySelector("#renameCancel");
  let renameTargetId = null;

  function closeRenameModal() {
    renameModal.hidden = true;
    renameTargetId = null;
  }

  function renameConversation(id) {
    const conv = state.conversations.find((c) => String(c.id) === String(id));
    if (!conv) return;
    renameTargetId = conv.id;
    renameInput.value = conv.title;
    renameModal.hidden = false;
    renameInput.focus();
    renameInput.select();
  }

  renameForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const trimmed = renameInput.value.trim();
    const conv = state.conversations.find((c) => String(c.id) === String(renameTargetId));
    if (conv && trimmed) {
      conv.title = trimmed.slice(0, 60);
      saveConversations();
      renderSidebar();
    }
    closeRenameModal();
  });

  renameCancel.addEventListener("click", closeRenameModal);

  renameModal.addEventListener("click", (e) => {
    if (e.target === renameModal) closeRenameModal();
  });
  function togglePin(id) {
    const conv = state.conversations.find((c) => String(c.id) === String(id));
    if (!conv) return;
    conv.pinned = !conv.pinned;
    sortConversations();
    saveConversations();
    renderSidebar();
  }

  function deleteConversation(id) {
    state.conversations = state.conversations.filter((c) => String(c.id) !== String(id));
    if (String(state.activeId) === String(id)) {
      state.activeId = null;
      renderEmptyChat();
      syncVoiceLink();
    }
    saveConversations();
    renderSidebar();
  }

  function getActivityContext() {
    if (!window.Tracker || typeof Tracker.read !== "function") return null;
    const rows = Tracker.read();
    if (!rows.length) return null;
    const monthPrefix = Tracker.today().slice(0, 7);
    const monthRows = rows.filter((r) => String(r.date || "").startsWith(monthPrefix));
    const total = monthRows.reduce((s, r) => s + Number(r.emissions || 0), 0);
    const byCategory = {};
    monthRows.forEach((r) => {
      byCategory[r.category] = (byCategory[r.category] || 0) + Number(r.emissions || 0);
    });
    const monthLabel = new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" });
    return {
      monthLabel,
      total: Number(total.toFixed(2)),
      activities: monthRows.length,
      byCategory,
    };
  }

  function renderContext() {
    const ctx = getActivityContext();
    if (!ctx) {
      $("ctx").innerHTML = "";
      return;
    }
    $("ctx").innerHTML = `
      <div class="sidebar-label">Your ${esc(ctx.monthLabel)} context</div>
      <div class="big">${esc(ctx.total)} kg CO₂e</div>
      <span class="chip">${esc(ctx.activities)} logged ${
        ctx.activities === 1 ? "activity" : "activities"
      }</span>`;
  }

  function scrollBottom() {
    const m = $("msgs");
    m.scrollTop = m.scrollHeight;
  }

  function renderUserMsg(text, timestamp) {
    $("msgs").insertAdjacentHTML(
      "beforeend",
      `<div class="ub"><div>${esc(text)}</div><small>${formatTime(timestamp)}</small></div>`
    );
    scrollBottom();
  }

  function renderBotMsg(text) {
    $("msgs").insertAdjacentHTML(
      "beforeend",
      `<div class="am">${formatText(text)}<div class="afoot"><a href="ActivityTracking.html">Log an activity ${extSvg}</a></div></div>`
    );
    scrollBottom();
  }

  function renderEmptyChat() {
    const welcome = pickWelcome();
    $("msgs").innerHTML = `
      <div class="chat-welcome">
        <div class="welcome-badge">${sparkleSvg}</div>
        <h3 class="welcome-title">${esc(welcome.title)}</h3>
        <p class="welcome-text">${esc(welcome.body)}</p>
        <div class="welcome-prompts">
          ${STARTER_PROMPTS.map(
            (prompt) =>
              `<button type="button" class="welcome-prompt" data-starter="${esc(prompt)}">${esc(
                prompt
              )}</button>`
          ).join("")}
        </div>
      </div>`;
  }

  function renderSidebar() {
    sortConversations();
    if (!state.conversations.length) {
      $("convs").innerHTML = '<p class="empty-note">No conversations yet.</p>';
      return;
    }
    $("convs").innerHTML = state.conversations
      .map(
        (c) =>
          `<button class="conv${c.id === state.activeId ? " on" : ""}${
            c.pinned ? " pinned" : ""
          }" data-id="${esc(c.id)}" type="button" title="Right-click to pin or delete">${chatSvg}<span class="conv-title">${esc(
            c.title
          )}</span>${c.pinned ? pinSvg : ""}</button>`
      )
      .join("");
  }

  function openConversation(id) {
    const conv = state.conversations.find((c) => String(c.id) === String(id));
    if (!conv) return;
    state.activeId = conv.id;
    $("msgs").innerHTML = "";
    conv.messages.forEach((m) => {
      if (m.role === "user") renderUserMsg(m.text, m.timestamp);
      else renderBotMsg(m.text);
    });
    renderSidebar();
    syncVoiceLink();
  }

  async function sendMessage(text) {
    text = text.trim();
    if (state.busy || !text) return;

    state.busy = true;
    $("send").disabled = true;
    $("msg").value = "";
    $("msgs").querySelector(".chat-welcome")?.remove();

    let conv = state.conversations.find((c) => c.id === state.activeId);
    if (!conv) {
      conv = {
        id: String(Date.now()),
        title: text.slice(0, 40),
        pinned: false,
        updatedAt: Date.now(),
        messages: [],
      };
      state.conversations.unshift(conv);
      state.activeId = conv.id;
      syncVoiceLink();
    }

    const now = new Date().toISOString();
    conv.messages.push({ role: "user", text, timestamp: now });
    conv.updatedAt = Date.now();
    saveConversations();
    renderSidebar();
    renderUserMsg(text, now);

    $("msgs").insertAdjacentHTML("beforeend", '<div class="am typing" id="typing">AERA AI is thinking…</div>');
    scrollBottom();

    try {
      const res = await fetch(CHAT_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: conv.messages.map((m) => ({ role: m.role, text: m.text })),
          activityContext: getActivityContext(),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Server error (${res.status})`);

      $("typing")?.remove();
      const reply = data.reply || "No response received.";
      conv.messages.push({ role: "model", text: reply, timestamp: new Date().toISOString() });
      conv.updatedAt = Date.now();
      saveConversations();
      renderSidebar();
      renderBotMsg(reply);
    } catch (err) {
      $("typing")?.remove();
      $("msgs").insertAdjacentHTML(
        "beforeend",
        `<div class="am"><p class="err">${esc(err.message || "Unable to reach AERA AI server.")}</p></div>`
      );
      scrollBottom();
    } finally {
      state.busy = false;
      $("send").disabled = false;
      $("msg").focus();
    }
  }

  $("form").addEventListener("submit", (e) => {
    e.preventDefault();
    sendMessage($("msg").value);
  });

  $("newChat").addEventListener("click", () => {
    state.activeId = null;
    renderEmptyChat();
    renderSidebar();
    syncVoiceLink();
    $("msg").focus();
  });

  $("msgs").addEventListener("click", (e) => {
    const starter = e.target.closest("[data-starter]");
    if (!starter) return;
    sendMessage(starter.dataset.starter);
  });

  $("convs").addEventListener("contextmenu", (e) => {
    const c = e.target.closest(".conv");
    if (!c) return;
    e.preventDefault();
    openContextMenu(e.clientX, e.clientY, c.dataset.id);
  });

  ctxMenu.addEventListener("click", (e) => {
    const item = e.target.closest("[data-menu-action]");
    if (!item || !menuTargetId) return;
    const action = item.dataset.menuAction;
    const id = menuTargetId;
    closeContextMenu();
    if (action === "rename") renameConversation(id);
    else if (action === "pin") togglePin(id);
    else if (action === "delete") deleteConversation(id);
  });

  document.addEventListener("click", (e) => {
    if (!ctxMenu.hidden && !ctxMenu.contains(e.target)) closeContextMenu();
    const c = e.target.closest(".conv");
    if (c) openConversation(c.dataset.id);
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeContextMenu();
      closeRenameModal();
    }
  });
  
  window.addEventListener("resize", closeContextMenu);
  window.addEventListener("scroll", closeContextMenu, true);

  window.addEventListener("storage", (e) => {
    if (e.key === "aera.activities.v1") renderContext();
    if (e.key === STORAGE_KEY) {
      state.conversations = loadConversations();
      if (state.activeId && !state.conversations.some((c) => c.id === state.activeId)) {
        state.activeId = null;
        renderEmptyChat();
        syncVoiceLink();
      }
      renderSidebar();
    }
  });

  const initialConvId = new URLSearchParams(location.search).get("conv");
  if (initialConvId && state.conversations.some((c) => String(c.id) === String(initialConvId))) {
    openConversation(initialConvId);
  } else {
    renderEmptyChat();
    renderSidebar();
    syncVoiceLink();
  }
  renderContext();
});
