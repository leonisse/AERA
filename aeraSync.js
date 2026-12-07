(() => {
  const PENDING_KEY = "aera.sync.pending.v1";
  const adminDataPage = /(?:^|\/)(?:admin|leaderboard)\.html$/i.test(location.pathname);
  const originalSet = Storage.prototype.setItem;
  const originalRemove = Storage.prototype.removeItem;
  let applying = false;
  let paused = false;
  let timer = 0;
  let pollTimer = 0;
  let activeId = "";
  let activeToken = "";
  let lastError = "";
  let statusBanner = null;
  const pending = (() => { try { return JSON.parse(localStorage.getItem(PENDING_KEY) || "{}"); } catch { return {}; } })();

  const sessionId = () => { try { return sessionStorage.getItem("aera_session") || localStorage.getItem("aera_session") || ""; } catch { return ""; } };
  const token = () => { try { return sessionStorage.getItem("aera_user_token") || localStorage.getItem("aera_user_token") || ""; } catch { return ""; } };
  const adminToken = () => { try { return sessionStorage.getItem("aera_admin_token") || localStorage.getItem("aera_admin_token") || ""; } catch { return ""; } };
  const userId = () => {
    try {
      const id = sessionId();
      const users = JSON.parse(localStorage.getItem("aera_users") || "{}");
      const user = users[id] || Object.values(users).find((item) => item?.id === id || item?.email === id);
      return user?.role === "user" ? String(user.id || id) : "";
    } catch { return ""; }
  };
  const isAccountKey = (key, id = activeId || userId()) => {
    if (!id || typeof key !== "string" || !key.endsWith(`.${id}`)) return false;
    return /^aera\.(?:(?:activities|goals|community|voice)\.v1|chat\.conversations\.v1|ai\.recommendations\.(?:saved|progress)\.v1)\.[a-f0-9-]{36}$/i.test(key);
  };
  const parseStored = (raw) => { try { return JSON.parse(raw); } catch { return raw; } };
  const refreshViewWhenSafe = () => {
    if (document.hidden || window.__aeraFormDirty) { window.__aeraSyncReloadPending = true; return; }
    window.__aeraSyncReloadPending = false;
    setTimeout(() => { if (!document.hidden && !window.__aeraFormDirty) location.reload(); }, 350);
  };
  const persistPending = () => { try { originalSet.call(localStorage, PENDING_KEY, JSON.stringify(pending)); } catch {} };
  const reportError = (message) => {
    lastError = message || "Account sync failed.";
    window.dispatchEvent(new CustomEvent("aera:sync-error", { detail: { message: lastError } }));
  };
  const headers = () => ({ "Content-Type": "application/json", Authorization: `Bearer ${activeToken}` });
  async function put(key, item) {
    const response = await fetch("/api/users/data", { method: "PUT", cache: "no-store", headers: headers(), body: JSON.stringify({ key, value: item.value, updatedAt: item.updatedAt, deleted: item.deleted === true }) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Account sync failed.");
    return data;
  }
  function queue(key, value, deleted = false) {
    if (paused || applying || !isAccountKey(key) || !token()) return;
    pending[key] = { value: deleted ? null : parseStored(String(value)), deleted, updatedAt: Date.now() };
    persistPending();
    clearTimeout(timer);
    timer = setTimeout(flush, 180);
  }
  async function flush() {
    if (paused || !activeToken || !activeId) return;
    for (const [key, item] of Object.entries(pending)) {
      if (!isAccountKey(key, activeId)) continue;
      try {
        const sentAt = item.updatedAt;
        const result = await put(key, item);
        lastError = "";
        if (pending[key]?.updatedAt === sentAt) delete pending[key];
        if (!result.applied) await pull(true);
      } catch (error) { reportError(error?.message); break; }
      persistPending();
    }
    if (!Object.keys(pending).length && !lastError) window.dispatchEvent(new CustomEvent("aera:sync-success"));
  }
  async function pull(applyChanges = true) {
    if (!activeToken || !activeId || paused) return false;
    const response = await fetch("/api/users/data", { headers: { Authorization: `Bearer ${activeToken}` }, cache: "no-store" });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Could not load account data.");
    const remote = result.data && typeof result.data === "object" ? result.data : {};
    let changed = false;
    applying = true;
    try {
      for (const [key, record] of Object.entries(remote)) {
        if (!isAccountKey(key, activeId) || !record || !Object.hasOwn(record, "value")) continue;
        const localPending = pending[key];
        if (localPending && localPending.updatedAt >= Number(record.updatedAt || 0)) continue;
        const next = JSON.stringify(record.value);
        if (localStorage.getItem(key) !== next) {
          originalSet.call(localStorage, key, next);
          changed = true;
        }
      }
    } finally { applying = false; }
    if (applyChanges && changed) {
      window.dispatchEvent(new CustomEvent("aera:sync-updated", { detail: { source: "server" } }));
      refreshViewWhenSafe();
    }
    return changed;
  }
  async function refreshProfile() {
    if (!activeToken || !activeId) return false;
    const response = await fetch("/api/users/profile", { headers: { Authorization: `Bearer ${activeToken}` }, cache: "no-store" });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.user) throw new Error(result.error || "Could not refresh the account profile.");
    let users = {};
    try { users = JSON.parse(localStorage.getItem("aera_users") || "{}"); } catch {}
    const current = users[activeId] || {};
    const next = { ...current, ...result.user, role: "user" };
    const changed = JSON.stringify(current) !== JSON.stringify(next);
    if (changed) {
      originalSet.call(localStorage, "aera_users", JSON.stringify({ ...users, [activeId]: next }));
      refreshViewWhenSafe();
    }
    return changed;
  }
  async function refreshAdmin() {
    const bearer = adminToken();
    if (!bearer) return false;
    const response = await fetch("/api/admin/users", { headers: { Authorization: `Bearer ${bearer}` }, cache: "no-store" });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Could not refresh synchronized member data.");
    const usersValue = JSON.stringify(result.users || []);
    const dataValue = JSON.stringify(result.memberData || {});
    const changed = localStorage.getItem("aera.admin.remote-users.v1") !== usersValue || localStorage.getItem("aera.admin.remote-data.v1") !== dataValue;
    originalSet.call(localStorage, "aera.admin.remote-users.v1", usersValue);
    originalSet.call(localStorage, "aera.admin.remote-data.v1", dataValue);
    window.Core?.setRemoteMemberSnapshot(result.users || [], result.memberData || {});
    if (changed && document.readyState !== "loading") {
      if (document.hidden || window.__aeraFormDirty) window.__aeraSyncReloadPending = true;
      else if (!window.__aeraAdminReloadScheduled) { window.__aeraAdminReloadScheduled = true; setTimeout(() => location.reload(), 350); }
    }
    return true;
  }
  async function bootstrap(nextToken = token(), options = {}) {
    const id = userId();
    if (!id || !nextToken || location.protocol === "file:") return false;
    activeId = id;
    activeToken = nextToken;
                                                                          
    for (const [key, item] of Object.entries(pending)) {
      if (!isAccountKey(key, id)) continue;
      try {
        const result = await put(key, item);
        if (result.applied || Number(result.updatedAt) >= Number(item.updatedAt)) delete pending[key];
      } catch { break; }
    }
    persistPending();
    const response = await fetch("/api/users/data", { headers: { Authorization: `Bearer ${activeToken}` }, cache: "no-store" });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Could not load account data.");
    const remote = result.data && typeof result.data === "object" ? result.data : {};
    const local = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (isAccountKey(key, id)) local[key] = localStorage.getItem(key);
    }
    let changed = false;
    applying = true;
    try {
      for (const [key, raw] of Object.entries(local)) {
        if (pending[key]) continue;
        if (!Object.hasOwn(remote, key)) {
          const item = { value: parseStored(raw), updatedAt: Date.now(), deleted: false };
          pending[key] = item;
        }
      }
      persistPending();
      for (const [key, record] of Object.entries(remote)) {
        if (!isAccountKey(key, id) || !record || !Object.hasOwn(record, "value")) continue;
        if (pending[key] && pending[key].updatedAt >= Number(record.updatedAt || 0)) continue;
        const next = JSON.stringify(record.value);
        if (localStorage.getItem(key) !== next) {
          originalSet.call(localStorage, key, next);
          changed = true;
        }
      }
    } finally { applying = false; }
    await flush();
    await refreshProfile().catch(() => {});
    if (!lastError) window.dispatchEvent(new CustomEvent("aera:sync-success"));
    if (changed && options.reloadOnChange !== false && document.readyState !== "loading") refreshViewWhenSafe();
    if (!pollTimer) pollTimer = setInterval(() => {
      if (document.visibilityState === "visible") flush().then(() => Promise.all([pull(true), refreshProfile()])).catch(() => {});
    }, 30000);
    return true;
  }

  Storage.prototype.setItem = function(key, value) {
    originalSet.call(this, key, value);
    if (this === localStorage) queue(String(key), String(value));
  };
  Storage.prototype.removeItem = function(key) {
    originalRemove.call(this, key);
    if (this === localStorage) queue(String(key), null, true);
  };
  window.addEventListener("storage", (event) => {
    if (event.storageArea === localStorage && isAccountKey(event.key)) {
      if (event.newValue === null) queue(event.key, null, true);
      else queue(event.key, event.newValue);
      refreshViewWhenSafe();
    }
  });
  document.addEventListener("input", (event) => { if (event.target.matches("input,textarea,select")) window.__aeraFormDirty = true; }, true);
  document.addEventListener("submit", () => { window.__aeraFormDirty = false; }, true);
  window.addEventListener("aera:sync-error", (event) => {
    if (!document.body) return;
    if (!statusBanner) {
      statusBanner = document.createElement("div");
      statusBanner.setAttribute("role", "status");
      statusBanner.style.cssText = "position:fixed;z-index:99999;left:16px;right:16px;bottom:16px;max-width:620px;margin:auto;padding:12px 16px;border-radius:12px;background:#7b2d28;color:#fff;font:500 14px/1.45 system-ui,sans-serif;box-shadow:0 8px 28px #0003";
      document.body.append(statusBanner);
    }
    statusBanner.textContent = `Your changes are saved on this device, but account sync needs attention: ${event.detail?.message || "check your connection"}`;
    statusBanner.hidden = false;
  });
  window.addEventListener("aera:sync-success", () => { if (statusBanner) statusBanner.hidden = true; });
  window.addEventListener("focus", () => { if (activeToken) Promise.all([flush(), pull(true), refreshProfile()]).catch(() => {}); });
  window.AeraSync = {
    ready: Promise.resolve().then(() => userId() ? bootstrap() : adminDataPage ? refreshAdmin() : false).catch((error) => { reportError(error?.message); return false; }),
    bootstrap,
    save(key, value) { queue(String(key), String(value)); return true; },
    refresh: () => pull(false),
    refreshProfile,
    refreshAdmin,
    flush,
    status() { return { accountId: activeId, pending: Object.keys(pending).length, lastError }; },
    pause() { paused = true; },
  };
  if (token()) window.AeraSync.ready.then((ok) => { if (!ok) document.documentElement.dataset.syncOffline = "true"; });
  if (adminToken() && adminDataPage) {
    window.AeraSync.ready.then((ok) => { if (!ok) document.documentElement.dataset.syncOffline = "true"; });
    setInterval(() => { if (document.visibilityState === "visible") refreshAdmin().catch(() => {}); }, 30000);
  }
  window.addEventListener("online", () => { flush().catch(() => {}); if (adminToken()) refreshAdmin().catch(() => {}); });
  window.addEventListener("pagehide", () => { clearTimeout(timer); flush().catch(() => {}); });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && window.__aeraSyncReloadPending && !window.__aeraFormDirty) refreshViewWhenSafe();
    if (!document.hidden && activeToken) { flush().catch(() => {}); pull(true).catch(() => {}); refreshProfile().catch(() => {}); }
  });
  document.addEventListener("focusout", () => {
    setTimeout(() => {
      if (!document.activeElement?.matches?.("input,textarea,select")) {
        window.__aeraFormDirty = false;
        if (window.__aeraSyncReloadPending && !document.hidden) refreshViewWhenSafe();
      }
    }, 0);
  }, true);
})();
