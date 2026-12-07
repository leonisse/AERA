(() => {
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
  const iconPaths = [
    '<rect x="6" y="3" width="12" height="15" rx="5"/><path d="M8 21l2-3m6 3-2-3M8 9h8"/>',
    '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    '<path d="m13 2-9 12h7l-1 8 10-12h-8z"/>',
    '<path d="M4 3v7q3 4 6 0V3M7 3v19M17 22V3q-5 2-4 11h4"/>',
    '<rect x="4" y="3" width="16" height="19" rx="3"/><path d="M8 7q4 7 8 0"/>',
  ];
  const categoryIndex = { Transportation: 0, Waste: 1, Energy: 2, Food: 3, Shopping: 4 };
  const bookmarkIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M6 4h12v17l-6-4-6 4z"/></svg>';

  const start = () => {
    const grid = document.getElementById("recGrid");
    if (!grid || !window.Tracker) return;
    const user = typeof window.currentUser === "function" ? window.currentUser() : null;
    const toast = document.getElementById("recToast");
    const savedKey = `aera.ai.recommendations.saved.v1.${user?.id || "guest"}`;
    const progressKey = `aera.ai.recommendations.progress.v1.${user?.id || "guest"}`;
    const readSet = (key) => {
      try { const value = JSON.parse(localStorage.getItem(key) || "[]"); return new Set(Array.isArray(value) ? value : []); }
      catch { return new Set(); }
    };
    const saved = readSet(savedKey);
    const progress = readSet(progressKey);
    let tips = [];
    let filter = "all";
    let busy = false;

    const notify = (message) => {
      if (!toast) return;
      toast.textContent = message;
      toast.classList.add("show");
      clearTimeout(notify.timer);
      notify.timer = setTimeout(() => toast.classList.remove("show"), 2300);
    };
    const storeSet = (key, set) => {
      try { localStorage.setItem(key, JSON.stringify([...set])); }
      catch { notify("This change could not be saved on this device."); }
    };
    const idFor = (tip) => `${tip.category}:${tip.title}`;
    const iconFor = (tip) => {
      const path = iconPaths[categoryIndex[tip.category] ?? 2];
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
    };
    const updateCounts = () => {
      document.getElementById("savedCount").textContent = saved.size ? `(${saved.size})` : "";
      document.getElementById("progressCount").textContent = progress.size ? `(${progress.size})` : "";
    };
    const empty = (message, action = "") => {
      grid.innerHTML = `<div class="rec-empty"><p>${esc(message)}</p>${action}</div>`;
    };
    const visibleTips = () => tips.filter((tip) => {
      const id = idFor(tip);
      return filter === "saved" ? saved.has(id) : filter === "progress" ? progress.has(id) : true;
    });
    const draw = () => {
      updateCounts();
      const list = visibleTips();
      if (!list.length) {
        empty(filter === "saved" ? "You have not saved any recommendations yet." : filter === "progress" ? "No recommendations are in progress yet." : "AERA could not find any recommendations for this activity summary.");
        return;
      }
      grid.innerHTML = list.map((tip) => {
        const id = idFor(tip);
        const isSaved = saved.has(id);
        const isProgress = progress.has(id);
        return `<article class="card rec-card">
          <div class="rec-top"><span class="rec-icon">${iconFor(tip)}</span><span class="effort-pill">${isProgress ? "In progress" : "Try this week"}</span></div>
          <p class="rec-cat">${esc(tip.category)}</p>
          <h2>${esc(tip.title)}</h2>
          <p class="rec-saving">${esc(tip.impact || "A practical step toward a lighter footprint")}</p>
          <hr class="rec-divider" />
          <div class="rec-block"><h3>Your next step</h3><p>${esc(tip.desc)}</p></div>
          <div class="rec-block"><h3>Why this fits</h3><p>${esc(tip.reason || "Based on your logged activities.")}</p></div>
          <div class="rec-actions">
            <button type="button" class="btn rec-action-btn" data-action="progress" data-id="${esc(id)}">${isProgress ? "Mark complete" : "Start this step"}</button>
            <button type="button" class="thumb-btn${isSaved ? " liked" : ""}" data-action="save" data-id="${esc(id)}" aria-label="${isSaved ? "Remove saved recommendation" : "Save recommendation"}" aria-pressed="${isSaved}">${bookmarkIcon}</button>
          </div>
        </article>`;
      }).join("");
    };
    const setFilter = (next) => {
      filter = next;
      document.querySelectorAll("#filterTabs [data-filter]").forEach((button) => {
        const active = button.dataset.filter === filter;
        button.classList.toggle("active", active);
        button.setAttribute("aria-selected", String(active));
      });
      draw();
    };
    const load = async () => {
      if (busy) return;
      if (!user) {
        document.getElementById("bannerTitle").textContent = "Sign in to get recommendations";
        document.getElementById("bannerBody").textContent = "Your account keeps your recommendations connected to your own logged activities.";
        document.getElementById("recMeta").textContent = "Account required";
        empty("Log in to see recommendations tailored to your activity.", '<a class="btn" href="login.html">Log in</a>');
        return;
      }
      const rows = window.Tracker.read().filter((row) => Number.isFinite(Number(row.emissions)) && Number(row.emissions) >= 0);
      if (!rows.length) {
        document.getElementById("bannerTitle").textContent = "Your lighter routine starts here";
        document.getElementById("bannerBody").textContent = "Log an activity first. AERA AI will use it to tailor recommendations to your habits.";
        document.getElementById("recMeta").textContent = "Based on 0 activities";
        empty("Log your first activity to unlock personalized AI recommendations.", '<a class="btn" href="ActivityTracking.html">Log an activity</a>');
        return;
      }

      const byCategory = {};
      const byType = {};
      let totalKg = 0;
      rows.forEach((row) => {
        const kg = Number(row.emissions) || 0;
        totalKg += kg;
        byCategory[row.category] = (byCategory[row.category] || 0) + kg;
        const key = `${row.category}: ${row.type}`;
        byType[key] = (byType[key] || 0) + kg;
      });
      const summary = {
        totalActivities: rows.length,
        totalKg: Number(totalKg.toFixed(2)),
        topCategories: Object.entries(byCategory).sort((a, b) => b[1] - a[1]).map(([category, kg]) => ({ category, kg: Number(kg.toFixed(2)) })),
        topTypes: Object.entries(byType).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([item, kg]) => ({ item, kg: Number(kg.toFixed(2)) })),
        recentEntries: [...rows].sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 6).map((row) => ({
          date: row.date, category: row.category, type: row.type, quantity: row.quantity, unit: row.unit, emissions: Number(row.emissions) || 0,
        })),
      };
      document.getElementById("bannerTitle").textContent = "Your activity, turned into next steps";
      document.getElementById("bannerBody").textContent = "Recommendations are generated from your logged footprint and profile preferences.";
      document.getElementById("recMeta").textContent = `Based on ${rows.length} activit${rows.length === 1 ? "y" : "ies"}`;
      busy = true;
      const refresh = document.getElementById("refreshBtn");
      refresh.disabled = true;
      refresh.setAttribute("aria-busy", "true");
      refresh.textContent = "Generating…";
      empty("AERA AI is reviewing your activities…");
      try {
        const response = await fetch("/api/personalized-tips", {
          method: "POST",
          cache: "no-store",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ activitySummary: summary, profile: { province: user.province || "", city: user.city || "", focus: user.focus || [], household: user.household || "" } }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || `AERA AI request failed (${response.status}).`);
        if (!Array.isArray(data.tips) || !data.tips.length) throw new Error("AERA AI returned no recommendations. Try refreshing.");
        tips = data.tips.filter((tip) => tip && tip.category && tip.title && tip.desc);
        if (!tips.length) throw new Error("AERA AI returned recommendations in an unexpected format.");
        document.getElementById("recSubtitle").textContent = "Practical ideas generated from your activities and profile.";
        draw();
      } catch (error) {
        empty(`${error.message || "AERA AI could not load recommendations."}`, '<button type="button" class="btn" id="retryRecommendations">Try again</button>');
        document.getElementById("retryRecommendations")?.addEventListener("click", load, { once: true });
      } finally {
        busy = false;
        refresh.disabled = false;
        refresh.removeAttribute("aria-busy");
        refresh.innerHTML = '<svg class="ic" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg> Refresh suggestions';
      }
    };

    document.getElementById("refreshBtn")?.addEventListener("click", load);
    document.getElementById("filterTabs")?.addEventListener("click", (event) => {
      const button = event.target.closest("[data-filter]");
      if (button) setFilter(button.dataset.filter);
    });
    grid.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-action]");
      if (!button) return;
      const id = button.dataset.id;
      const target = button.dataset.action === "save" ? saved : progress;
      if (target.has(id)) target.delete(id); else target.add(id);
      storeSet(button.dataset.action === "save" ? savedKey : progressKey, target);
      draw();
      notify(button.dataset.action === "save" ? (saved.has(id) ? "Recommendation saved." : "Recommendation removed from saved.") : (progress.has(id) ? "Recommendation added to your in-progress list." : "Recommendation marked complete."));
    });
    load();
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();
