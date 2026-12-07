document.addEventListener("DOMContentLoaded", () => {
  const T = window.Tracker;
  const $ = (id) => document.getElementById(id);

  const CATEGORY_COLORS = {
    Transportation: "#31694e",
    Waste: "#d8d5c7",
    Energy: "#b5c99b",
    Food: "#83a477",
    Shopping: "#c6ac82",
  };

  const CATEGORY_TIPS = {
    Transportation: {
      title: "Your biggest opportunity is getting around",
      advice: "Even one car-free or shared trip a week is a meaningful place to start.",
    },
    Food: {
      title: "Your meals are shaping most of your footprint",
      advice: "Swapping even one high-impact meat meal a week for a plant-based option adds up quickly.",
    },
    Energy: {
      title: "Home electricity is leading your emissions",
      advice: "Trimming standby loads and raising cooling setpoints slightly can steadily lower monthly kWh.",
    },
    Shopping: {
      title: "Purchases are your largest share right now",
      advice: "Choosing secondhand, repairing, or spacing out new retail items helps keep this category lighter.",
    },
    Waste: {
      title: "Waste makes up the largest part of this period",
      advice: "Composting food scraps and separating recyclables directly cuts landfill emissions.",
    },
  };

  const downSvg =
    '<svg class="ic" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/></svg>';
  const upSvg =
    '<svg class="ic" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>';

  const svg = $("svg");
  const legend = $("legend");
  const bars = $("bars");
  const rowsEl = $("rows");
  const donut = $("donut");
  const cNum = $("cNum");
  const cLbl = $("cLbl");
  const mixMeta = $("mixMeta");
  const barsMeta = $("barsMeta");
  const periodSelect = $("periodSelect");
  const insightTitle = $("insightTitle");
  const insightBody = $("insightBody");
  const tip = $("tip");
  const compareHeader = document.querySelector(".details-card thead th:nth-child(4)");

                                                                                 
  if (!document.getElementById("aera-cb-picker-css")) {
    const style = document.createElement("style");
    style.id = "aera-cb-picker-css";
    style.textContent = `
      .aera-cb-controls { display: inline-flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .aera-cb-subpicker {
        height: 40px; padding: 0 12px; border-radius: 10px;
        border: 1px solid var(--line, #d5ddd6);
        background: var(--surface, #fff); color: var(--ink, #1b2a22);
        font: inherit; font-size: 14px; font-weight: 500;
      }
      .aera-cb-subpicker[hidden] { display: none; }
    `;
    document.head.appendChild(style);
  }

  const controlsWrap = document.createElement("span");
  controlsWrap.className = "aera-cb-controls";
  periodSelect.parentNode.insertBefore(controlsWrap, periodSelect);
  controlsWrap.appendChild(periodSelect);

  const monthInput = document.createElement("input");
  monthInput.type = "month";
  monthInput.id = "periodMonthInput";
  monthInput.className = "aera-cb-subpicker";
  monthInput.setAttribute("aria-label", "Select month and year");
  monthInput.hidden = true;

  const yearSelect = document.createElement("select");
  yearSelect.id = "periodYearSelect";
  yearSelect.className = "aera-cb-subpicker";
  yearSelect.setAttribute("aria-label", "Select year");
  yearSelect.hidden = true;

  controlsWrap.append(monthInput, yearSelect);

  let activeTotal = 0;
  let activeItems = [];
  let initializedDefaults = false;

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
        const sessionId =
          sessionStorage.getItem("aera_session") || localStorage.getItem("aera_session");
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

  function getTodayKey() {
    if (T && typeof T.today === "function") return T.today();
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  }

  function getYesterdayKey(ymd) {
    const d = new Date(`${ymd}T12:00:00`);
    d.setDate(d.getDate() - 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function formatMonthLabel(ym) {
    if (!ym) return "All time";
    return new Date(`${ym}-01T12:00:00`).toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
  }

  function formatDayShort(ymd) {
    return new Date(`${ymd}T12:00:00`).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  function getPreviousMonthKey(ym) {
    const year = Number(ym.slice(0, 4));
    const month = Number(ym.slice(5, 7));
    const prev = new Date(year, month - 2, 1);
    return `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, "0")}`;
  }

  function syncSubPickers() {
    const mode = periodSelect.value;
    monthInput.hidden = mode !== "month";
    yearSelect.hidden = mode !== "year";
  }

  function populateControls() {
    const allRows = T ? T.read() : [];
    const todayKey = getTodayKey();
    const thisMonth = todayKey.slice(0, 7);
    const thisYear = todayKey.slice(0, 4);

    const yearSet = new Set([thisYear]);
    let earliestMonth = thisMonth;

    allRows.forEach((r) => {
      const d = String(r.date || "");
      if (/^\d{4}-\d{2}/.test(d)) {
        const ym = d.slice(0, 7);
        yearSet.add(d.slice(0, 4));
        if (ym < earliestMonth) earliestMonth = ym;
      }
    });

    const years = [...yearSet].sort().reverse();
    const prevYearVal = yearSelect.value;
    yearSelect.innerHTML = years.map((y) => `<option value="${y}">${y}</option>`).join("");
    yearSelect.value = years.includes(prevYearVal) ? prevYearVal : thisYear;

    monthInput.max = thisMonth;
    if (earliestMonth < thisMonth) monthInput.min = earliestMonth;
    else monthInput.removeAttribute("min");

    if (!initializedDefaults) {
      periodSelect.innerHTML = `
        <option value="all">All time</option>
        <option value="today">Today (${formatDayShort(todayKey)})</option>
        <option value="month">Month &amp; Year</option>
        <option value="year">Year</option>
      `;

      const hasThisMonth = allRows.some((r) => String(r.date || "").startsWith(thisMonth));
      if (hasThisMonth) {
        periodSelect.value = "month";
        monthInput.value = thisMonth;
      } else if (allRows.length > 0) {
        const latestMonth = [...new Set(allRows.map((r) => String(r.date || "").slice(0, 7)).filter(Boolean))]
          .sort()
          .reverse()[0];
        periodSelect.value = latestMonth ? "month" : "all";
        monthInput.value = latestMonth || thisMonth;
      } else {
        periodSelect.value = "all";
        monthInput.value = thisMonth;
      }
      initializedDefaults = true;
    } else if (!monthInput.value) {
      monthInput.value = thisMonth;
    }

    syncSubPickers();
  }

  function getPeriodInfo() {
    const todayKey = getTodayKey();
    const mode = periodSelect.value || "all";

    if (mode === "today") {
      const yest = getYesterdayKey(todayKey);
      return {
        mode: "today",
        label: `Today (${formatDayShort(todayKey)})`,
        prevLabel: "Yesterday",
        headerLabel: "vs. Yesterday",
        noPriorLabel: "No prior day",
        matches: (r) => String(r.date || "") === todayKey,
        matchesPrev: (r) => String(r.date || "") === yest,
      };
    }

    if (mode === "month") {
      const ym = monthInput.value || todayKey.slice(0, 7);
      const prevYm = getPreviousMonthKey(ym);
      return {
        mode: "month",
        label: formatMonthLabel(ym),
        prevLabel: formatMonthLabel(prevYm).split(" ")[0],
        headerLabel: "vs. Previous Month",
        noPriorLabel: "No prior month",
        matches: (r) => String(r.date || "").startsWith(ym),
        matchesPrev: (r) => String(r.date || "").startsWith(prevYm),
      };
    }

    if (mode === "year") {
      const yr = yearSelect.value || todayKey.slice(0, 4);
      const prevYr = String(Number(yr) - 1);
      return {
        mode: "year",
        label: `Year ${yr}`,
        prevLabel: prevYr,
        headerLabel: "vs. Previous Year",
        noPriorLabel: "No prior year",
        matches: (r) => String(r.date || "").startsWith(yr),
        matchesPrev: (r) => String(r.date || "").startsWith(prevYr),
      };
    }

    return {
      mode: "all",
      label: "All time",
      prevLabel: "",
      headerLabel: "vs. Previous Period",
      noPriorLabel: "—",
      matches: () => true,
      matchesPrev: () => false,
    };
  }

  function formatKg(value) {
    return value.toFixed(2);
  }
  const formatPercent = (value) => value.toFixed(2);

  function moveTip(e) {
    if (!tip) return;
    const left = Math.min(e.clientX + 14, window.innerWidth - tip.offsetWidth - 10);
    const top = Math.min(e.clientY + 14, window.innerHeight - tip.offsetHeight - 10);
    tip.style.left = `${Math.max(8, left)}px`;
    tip.style.top = `${Math.max(8, top)}px`;
  }

  function setActive(index, e) {
    const item = activeItems[index];
    if (!item || activeTotal <= 0) return;

    activeItems.forEach((x, j) => {
      const on = index === j;
      if (x.ring) x.ring.classList.toggle("act", on);
      if (x.lg) x.lg.classList.toggle("act", on);
      if (x.bar) x.bar.classList.toggle("act", on);
      if (x.tr) x.tr.classList.toggle("act", on);
    });

    donut.classList.add("hl");
    const d = item.d;
    cNum.textContent = formatKg(d.kg);
    cLbl.textContent = `kg CO₂e · ${d.pLabel}%`;

    const info = getPeriodInfo();
    let deltaLine = `${d.count} ${d.count === 1 ? "activity" : "activities"}`;
    if (info.mode !== "all" && d.delta !== null) {
      deltaLine =
        d.delta <= 0
          ? `${downSvg} ${formatPercent(Math.abs(d.delta))}% vs. ${info.prevLabel}`
          : `${upSvg} ${formatPercent(d.delta)}% vs. ${info.prevLabel}`;
    }

    tip.innerHTML = `<b>${T.escape(d.name)}</b><br>${formatKg(d.kg)} kg CO₂e · ${d.pLabel}% of total<br>${deltaLine}`;
    tip.style.opacity = "1";
    if (e) moveTip(e);
  }

  function clearActive() {
    activeItems.forEach((x) => {
      if (x.ring) x.ring.classList.remove("act");
      if (x.lg) x.lg.classList.remove("act");
      if (x.bar) x.bar.classList.remove("act");
      if (x.tr) x.tr.classList.remove("act");
    });
    donut.classList.remove("hl");
    cNum.textContent = formatKg(activeTotal);
    cLbl.textContent = "kg CO₂e";
    tip.style.opacity = "0";
  }

  function render() {
    syncSubPickers();
    const allRows = T ? T.read() : [];
    const info = getPeriodInfo();
    const periodRows = allRows.filter(info.matches);
    const prevRows = info.mode !== "all" ? allRows.filter(info.matchesPrev) : [];

    if (compareHeader) {
      compareHeader.textContent = info.headerLabel;
    }

    const categories = T ? T.categories : ["Transportation", "Waste", "Energy", "Food", "Shopping"];

    const rawTotals = categories.map((name) => {
      const catRows = periodRows.filter((r) => r.category === name);
      const kg = catRows.reduce((sum, r) => sum + (Number(r.emissions) || 0), 0);
      const prevKg = prevRows
        .filter((r) => r.category === name)
        .reduce((sum, r) => sum + (Number(r.emissions) || 0), 0);
      const delta = info.mode !== "all" && prevKg > 0 ? ((kg - prevKg) / prevKg) * 100 : null;

      return {
        name,
        kg,
        prevKg,
        delta,
        count: catRows.length,
        color: CATEGORY_COLORS[name] || "#31694e",
      };
    });

    activeTotal = rawTotals.reduce((sum, item) => sum + item.kg, 0);

    const data = rawTotals.map((item) => {
      const p = activeTotal > 0 ? (item.kg / activeTotal) * 100 : 0;
      return {
        ...item,
        p,
        pLabel: formatPercent(p),
      };
    });

    mixMeta.textContent = `${formatKg(activeTotal)} kg CO₂e · ${info.label}`;
    barsMeta.textContent =
      info.mode !== "all"
        ? `Share of ${info.label} emissions · %`
        : "Share of all-time emissions · %";
    cNum.textContent = formatKg(activeTotal);
    cLbl.textContent = "kg CO₂e";

    svg.replaceChildren();
    legend.replaceChildren();
    bars.replaceChildren();
    rowsEl.replaceChildren();
    donut.classList.remove("hl");
    tip.style.opacity = "0";
    activeItems = [];

    const R = 100;
    const CX = 130;
    const CY = 130;
    const GAP = 0.03;
    const LIFT = 10;
    let angle = -Math.PI / 2;

    const nonZeroCategories = data.filter((d) => d.kg > 0);
    const maxPct = Math.max(...data.map((d) => d.p), 1);

    if (nonZeroCategories.length === 0) {
      const emptyCircle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      emptyCircle.setAttribute("cx", CX);
      emptyCircle.setAttribute("cy", CY);
      emptyCircle.setAttribute("r", R);
      emptyCircle.setAttribute("class", "donut-empty");
      svg.appendChild(emptyCircle);
    }

    data.forEach((d) => {
      let ring = null;

      if (d.kg > 0) {
        if (nonZeroCategories.length === 1) {
          ring = document.createElementNS("http://www.w3.org/2000/svg", "circle");
          ring.setAttribute("cx", CX);
          ring.setAttribute("cy", CY);
          ring.setAttribute("r", R);
          ring.setAttribute("stroke", d.color);
          ring.setAttribute("class", "donut-ring");
          ring.style.setProperty("--dx", "0px");
          ring.style.setProperty("--dy", "0px");
          svg.appendChild(ring);
        } else {
          const sweep = (2 * Math.PI * d.p) / 100;
          const a0 = angle + GAP / 2;
          const a1 = angle + sweep - GAP / 2;
          const mid = angle + sweep / 2;
          angle += sweep;

          if (a1 > a0) {
            const pt = (a) => `${CX + R * Math.cos(a)} ${CY + R * Math.sin(a)}`;
            ring = document.createElementNS("http://www.w3.org/2000/svg", "path");
            ring.setAttribute(
              "d",
              `M ${pt(a0)} A ${R} ${R} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${pt(a1)}`
            );
            ring.setAttribute("stroke", d.color);
            ring.style.setProperty("--dx", `${Math.cos(mid) * LIFT}px`);
            ring.style.setProperty("--dy", `${Math.sin(mid) * LIFT}px`);
            svg.appendChild(ring);
          }
        }
      }

      const lg = document.createElement("div");
      lg.className = "legend-item";
      lg.innerHTML = `<i style="background:${d.color}"></i><span>${T.escape(d.name)}</span><em>${d.pLabel}%</em>`;
      legend.appendChild(lg);

      const bar = document.createElement("div");
      bar.className = "bar-row";
      const widthPct = activeTotal > 0 ? (d.p / maxPct) * 100 : 0;
      bar.innerHTML = `<span>${T.escape(d.name)}</span>
        <span class="bar-track"><span class="bar-fill" style="background:${d.color}" data-w="${widthPct.toFixed(1)}"></span></span>
        <span>${d.pLabel}%</span>`;
      bars.appendChild(bar);

      let tr = null;
      if (periodRows.length > 0) {
        tr = document.createElement("tr");
        if (d.kg > 0) tr.className = "has-data";

        let deltaCell = '<span class="trend-flat">—</span>';
        if (info.mode !== "all" && d.delta !== null) {
          if (d.delta < 0) {
            deltaCell = `<span class="trend-down">${downSvg} ${formatPercent(Math.abs(d.delta))}%</span>`;
          } else if (d.delta > 0) {
            deltaCell = `<span class="trend-up">${upSvg} ${formatPercent(d.delta)}%</span>`;
          } else {
            deltaCell = '<span class="trend-flat">0%</span>';
          }
        } else if (info.mode !== "all" && d.kg > 0 && d.prevKg === 0) {
          deltaCell = `<span class="trend-flat">${info.noPriorLabel}</span>`;
        }

        tr.innerHTML = `<td><span class="cat-cell"><i class="cat-dot" style="background:${d.color}"></i>${T.escape(d.name)}</span></td>
          <td>${formatKg(d.kg)} kg CO₂e</td>
          <td>${d.pLabel}%</td>
          <td>${deltaCell}</td>
          <td>${d.count} ${d.count === 1 ? "activity" : "activities"}</td>`;
        rowsEl.appendChild(tr);
      }

      activeItems.push({ ring, lg, bar, tr, d });
    });

    if (periodRows.length === 0) {
      rowsEl.innerHTML = `<tr><td colspan="5" class="empty">No activities logged for ${T.escape(info.label)} yet. <a href="ActivityTracking.html">Log an activity</a> to see your category breakdown.</td></tr>`;
    }

    activeItems.forEach((x, i) => {
      if (x.d.kg <= 0) return;
      [x.ring, x.lg, x.bar, x.tr].filter(Boolean).forEach((el) => {
        el.addEventListener("mouseenter", (e) => setActive(i, e));
        el.addEventListener("mousemove", moveTip);
        el.addEventListener("mouseleave", clearActive);
      });
    });

    requestAnimationFrame(() =>
      setTimeout(() => {
        bars.querySelectorAll(".bar-fill").forEach((fill) => {
          fill.style.width = `${fill.dataset.w}%`;
        });
      }, 60)
    );

    if (activeTotal <= 0) {
      insightTitle.textContent = "Start logging to unlock category insights";
      insightBody.textContent =
        "Once you log activities in the Tracker, AERA will highlight which category shapes your footprint most.";
    } else {
      const top = [...data].sort((a, b) => b.kg - a.kg)[0];
      const copy = CATEGORY_TIPS[top.name] || {
        title: `${top.name} leads your footprint`,
        advice: "Small, steady adjustments in this category will have the clearest impact.",
      };
      insightTitle.textContent = copy.title;
      insightBody.textContent = `${top.name} contributes ${top.pLabel}% (${formatKg(top.kg)} kg CO₂e) of your ${info.mode !== "all" ? info.label : "all-time"} footprint. ${copy.advice}`;
    }
  }

  const todayEl = $("today");
  function updateDate() {
    if (!todayEl) return;
    const now = new Date();
    todayEl.textContent = now.toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
    todayEl.dateTime = now.toISOString().slice(0, 10);
  }

  periodSelect.addEventListener("change", render);
  monthInput.addEventListener("input", render);
  monthInput.addEventListener("change", render);
  yearSelect.addEventListener("change", render);

  window.addEventListener("storage", (e) => {
    if (e.key && e.key.startsWith("aera.activities.v1")) {
      populateControls();
      render();
    }
  });
  document.addEventListener("aera:synced", () => {
    populateControls();
    render();
  });

  updateDate();
  setInterval(updateDate, 60 * 1000);
  populateControls();
  render();
});
