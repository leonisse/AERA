document.addEventListener("DOMContentLoaded", () => {
  const T = window.Tracker;
  const $ = (id) => document.getElementById(id);

  const downSvg =
    '<svg class="ic" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/></svg>';
  const upSvg =
    '<svg class="ic" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>';
  const extSvg =
    '<svg class="ic" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg>';

  let monthlyRows = [];
  let toastTimer;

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
        link.classList.add("active");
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

  const fmt = (n) => Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function monthFull(ym) {
    return new Date(`${ym}-01T12:00:00`).toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
  }

  function daysInMonth(ym) {
    const year = Number(ym.slice(0, 4));
    const month = Number(ym.slice(5, 7));
    return new Date(year, month, 0).getDate();
  }

  function showToast(msg) {
    const t = $("toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 2400);
  }

  function buildMonthlyRecords() {
    const raw = T ? T.read() : [];
    const byMonth = new Map();

    raw.forEach((r) => {
      const ym = String(r.date || "").slice(0, 7);
      if (!ym || ym.length !== 7) return;
      const entry = byMonth.get(ym) || { ym, kg: 0, acts: 0 };
      entry.kg += Number(r.emissions) || 0;
      entry.acts += 1;
      byMonth.set(ym, entry);
    });

    const sorted = [...byMonth.values()].sort((a, b) => a.ym.localeCompare(b.ym));
    return sorted.map((item, idx, all) => {
      const days = daysInMonth(item.ym);
      const prev = idx > 0 ? all[idx - 1] : null;
      const change = prev && prev.kg > 0 ? ((item.kg - prev.kg) / prev.kg) * 100 : null;
      return {
        idx,
        ym: item.ym,
        full: monthFull(item.ym),
        kg: item.kg,
        acts: item.acts,
        days,
        avg: item.kg / days,
        change,
      };
    });
  }

  function renderCompare() {
    const cards = $("cards");
    if (monthlyRows.length === 0) {
      cards.innerHTML = `
        <div class="stat-card featured">
          <p class="stat-label">Compare period</p>
          <strong class="stat-value">0.00 kg CO₂e</strong>
          <span class="stat-note">No logged activities yet</span>
        </div>
        <div class="stat-card">
          <p class="stat-label">Baseline period</p>
          <strong class="stat-value">0.00 kg CO₂e</strong>
          <span class="stat-note">Log activities to compare months</span>
        </div>
        <div class="stat-card">
          <p class="stat-label">The difference</p>
          <strong class="stat-value">—</strong>
          <span class="stat-note">Waiting for monthly records</span>
        </div>`;
      return;
    }

    const a = monthlyRows[Number($("cmp").value)] || monthlyRows[monthlyRows.length - 1];
    const b = monthlyRows[Number($("base").value)] || monthlyRows[0];
    const diff = a.kg - b.kg;
    const same = a.idx === b.idx;
    const pct = b.kg > 0 ? (Math.abs(diff) / b.kg) * 100 : 0;
    const sign = diff < 0 ? "−" : diff > 0 ? "+" : "";
    const diffClass = same || diff === 0 ? "stat-note" : diff < 0 ? "stat-note down" : "stat-note up";
    const diffText = same
      ? "Choose two different periods"
      : diff === 0
      ? "No change"
      : `${fmt(pct, 1)}% ${diff < 0 ? "lighter" : "heavier"} than ${b.full.split(" ")[0]}`;

    cards.innerHTML = `
      <div class="stat-card featured">
        <p class="stat-label">${T.escape(a.full)}</p>
        <strong class="stat-value">${fmt(a.kg, 1)} kg CO₂e</strong>
        <span class="stat-note">${a.acts} ${a.acts === 1 ? "activity" : "activities"} · ${fmt(a.avg, 1)} kg daily average</span>
      </div>
      <div class="stat-card">
        <p class="stat-label">${T.escape(b.full)}</p>
        <strong class="stat-value">${fmt(b.kg, 1)} kg CO₂e</strong>
        <span class="stat-note">${b.acts} ${b.acts === 1 ? "activity" : "activities"} · ${fmt(b.avg, 1)} kg daily average</span>
      </div>
      <div class="stat-card">
        <p class="stat-label">The difference</p>
        <strong class="stat-value">${same ? "0.00" : sign + fmt(Math.abs(diff), 2)} kg CO₂e</strong>
        <span class="${diffClass}">${T.escape(diffText)}</span>
      </div>`;
  }

  function renderAll() {
    monthlyRows = buildMonthlyRecords();
    const newest = monthlyRows.slice().reverse();

    const cmp = $("cmp");
    const base = $("base");
    const go = $("go");
    const exportBtn = $("export");

    if (monthlyRows.length === 0) {
      cmp.innerHTML = '<option value="">No periods available</option>';
      base.innerHTML = '<option value="">No periods available</option>';
      cmp.disabled = true;
      base.disabled = true;
      go.disabled = true;
      exportBtn.disabled = true;

      $("rows").innerHTML =
        '<tr><td colspan="5" class="empty">No monthly records yet. <a href="ActivityTracking.html">Log an activity</a> to start building your footprint archive.</td></tr>';
      $("count").textContent = "0 monthly records";
      $("statusChip").textContent = "Waiting for logs";
    } else {
      const prevCmp = cmp.value;
      const prevBase = base.value;
      const options = newest
        .map((r) => `<option value="${r.idx}">${T.escape(r.full)}</option>`)
        .join("");

      cmp.innerHTML = options;
      base.innerHTML = options;
      cmp.disabled = false;
      base.disabled = false;
      go.disabled = false;
      exportBtn.disabled = false;

      cmp.value =
        prevCmp !== "" && monthlyRows[Number(prevCmp)] ? prevCmp : String(monthlyRows.length - 1);
      base.value =
        prevBase !== "" && monthlyRows[Number(prevBase)]
          ? prevBase
          : String(Math.max(0, monthlyRows.length - 2));

      $("rows").innerHTML = newest
        .map((r) => {
          let changeHtml = '<span class="trend-flat">Baseline month</span>';
          if (r.change !== null) {
            if (r.change < 0) {
              changeHtml = `<span class="trend-down">${downSvg} ${fmt(Math.abs(r.change), 1)}%</span>`;
            } else if (r.change > 0) {
              changeHtml = `<span class="trend-up">${upSvg} ${fmt(r.change, 1)}%</span>`;
            } else {
              changeHtml = '<span class="trend-flat">0.00%</span>';
            }
          }
          return `
            <tr>
              <td>${T.escape(r.full)}</td>
              <td>${fmt(r.kg, 1)} kg CO₂e</td>
              <td>${fmt(r.avg, 1)} kg</td>
              <td>${changeHtml}</td>
              <td><a class="rec-link" href="#" data-i="${r.idx}">View record ${extSvg}</a></td>
            </tr>`;
        })
        .join("");

      const todayLabel = new Date().toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
      $("count").textContent = `${monthlyRows.length} monthly ${
        monthlyRows.length === 1 ? "record" : "records"
      } · Updated ${todayLabel}`;
      $("statusChip").textContent = "All records up to date";
    }

    renderCompare();
  }

  $("go").addEventListener("click", renderCompare);
  ["cmp", "base"].forEach((id) => $(id).addEventListener("change", renderCompare));

  document.addEventListener("click", (e) => {
    const link = e.target.closest(".rec-link");
    if (!link) return;
    e.preventDefault();
    const r = monthlyRows[Number(link.dataset.i)];
    if (!r) return;

    let changeText = "Baseline month";
    if (r.change !== null) {
      changeText =
        r.change < 0
          ? `${downSvg} ${fmt(Math.abs(r.change), 1)}%`
          : r.change > 0
          ? `${upSvg} ${fmt(r.change, 1)}%`
          : "0.00%";
    }

    $("dTitle").textContent = r.full;
    $("dBody").innerHTML = [
      ["Total footprint", `${fmt(r.kg, 1)} kg CO₂e`],
      ["Daily average", `${fmt(r.avg, 1)} kg`],
      ["Days in month", String(r.days)],
      ["Activities recorded", String(r.acts)],
      ["Change vs. prior month", changeText],
    ]
      .map(([k, v]) => `<div class="dl"><span>${k}</span><b>${v}</b></div>`)
      .join("");

    $("dLink").hidden = false;
    $("dlg").showModal();
  });

  $("dClose").addEventListener("click", () => $("dlg").close());

  $("export").addEventListener("click", () => {
    if (monthlyRows.length === 0) return;
    const newest = monthlyRows.slice().reverse();
    const head =
      "Period,Total footprint (kg CO2e),Daily average (kg),Change vs prior month (%),Activities";
    const body = newest.map((r) =>
      [
        `"${r.full}"`,
        fmt(r.kg, 1),
        fmt(r.avg, 1),
        r.change === null ? "Baseline" : fmt(r.change, 1),
        r.acts,
      ].join(",")
    );
    const url = URL.createObjectURL(
      new Blob([[head, ...body].join("\n")], { type: "text/csv;charset=utf-8" })
    );
    const a = Object.assign(document.createElement("a"), {
      href: url,
      download: "aera-footprint-history.csv",
    });
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("Records exported");
  });

  window.addEventListener("storage", (e) => {
    if (e.key === "aera.activities.v1") renderAll();
  });

  renderAll();
});
