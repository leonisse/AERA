document.addEventListener("DOMContentLoaded", () => {
  const T = window.Tracker;
  const $ = (id) => document.getElementById(id);

  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const CATEGORY_COLORS = {
    Transportation: "#31694e",
    Waste: "#d8d5c7",
    Energy: "#b5c99b",
    Food: "#83a477",
    Shopping: "#c6ac82",
  };

  const STEPS = {
    Transportation: "Try replacing one short car trip with public transit or a shared ride this week.",
    Food: "Try swapping one high-impact meal for a plant-based option this week.",
    Energy: "Try switching off idle devices and trimming standby power before bed.",
    Shopping: "Try repairing or buying secondhand before picking up a new item.",
    Waste: "Try separating recyclables and composting food scraps this week.",
  };

  const downSvg =
    '<svg class="ic" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/></svg>';
  const upSvg =
    '<svg class="ic" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>';

  const tip = $("tip");

  function getSignedInUser() {
    try {
      const sessionId = localStorage.getItem("aera_session");
      const users = JSON.parse(localStorage.getItem("aera_users") || "{}");
      return sessionId ? users[sessionId] || null : null;
    } catch {
      return null;
    }
  }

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

    const user = getSignedInUser();
    const avatar = header.querySelector(".profile-avatar");
    if (avatar && user && user.name) {
      const parts = user.name.trim().split(/\s+/);
      const initials =
        ((parts[0]?.[0] || "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() ||
        "A";
      avatar.textContent = initials;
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

  function monthShort(ym) {
    return MON[Number(ym.slice(5, 7)) - 1] || ym;
  }

  function daysInMonth(ym) {
    return new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0).getDate();
  }

  function moveTip(e) {
    const left = Math.min(e.clientX + 14, window.innerWidth - tip.offsetWidth - 10);
    const top = Math.min(e.clientY + 14, window.innerHeight - tip.offsetHeight - 10);
    tip.style.left = `${Math.max(8, left)}px`;
    tip.style.top = `${Math.max(8, top)}px`;
  }

  function niceStep(max) {
    if (!max || max <= 0) return 10;
    const raw = max / 3;
    const p = Math.pow(10, Math.floor(Math.log10(raw)));
    const f = raw / p;
    return ([1, 1.5, 2, 2.5, 3, 5, 10].find((x) => f <= x) || 10) * p;
  }

  function getMonthlySeries(rows) {
    const map = new Map();
    rows.forEach((r) => {
      const ym = String(r.date || "").slice(0, 7);
      if (!ym || ym.length !== 7) return;
      const entry = map.get(ym) || { ym, kg: 0, acts: 0, dates: new Set() };
      entry.kg += Number(r.emissions) || 0;
      entry.acts += 1;
      if (r.date) entry.dates.add(r.date);
      map.set(ym, entry);
    });
    return [...map.values()]
      .sort((a, b) => a.ym.localeCompare(b.ym))
      .map((item) => ({
        ...item,
        kg: item.kg,
        days: daysInMonth(item.ym),
        m: monthShort(item.ym),
        full: monthFull(item.ym),
      }));
  }

  function renderLineChart(history) {
    const chart = $("chart");
    const n = history.length;

    if (n === 0) {
      $("chartMeta").textContent = "Monthly emissions";
      $("chipChange").textContent = "No trend yet";
      $("chartFine").textContent = "Log activities across months to see your footprint over time.";
      chart.classList.remove("drawn", "hover");
      chart.innerHTML =
        '<div class="chart-empty">No activities logged yet. <a href="ActivityTracking.html">Log your first activity</a> to start tracking.</div>';
      return;
    }

    const first = history[0];
    const last = history[n - 1];
    $("chartMeta").textContent =
      n === 1 ? `Monthly emissions · ${last.full}` : `Monthly emissions · ${first.m} – ${last.full}`;
    $("chartFine").textContent = `${n} ${n === 1 ? "month" : "months"} of progress, one everyday choice at a time.`;

    if (n >= 2 && first.kg > 0) {
      const pct = ((last.kg - first.kg) / first.kg) * 100;
      $("chipChange").innerHTML =
        pct <= 0
          ? `${downSvg} ${fmt(Math.abs(pct), 1)}% since ${first.m}`
          : `${upSvg} ${fmt(pct, 1)}% since ${first.m}`;
    } else {
      $("chipChange").textContent = `${fmt(last.kg, 1)} kg in ${last.m}`;
    }

    const W = 780;
    const HT = 280;
    const L = 50;
    const RT = 16;
    const TOP = 16;
    const B = 36;
    const pw = W - L - RT;
    const ph = HT - TOP - B;

    const maxVal = Math.max(...history.map((h) => h.kg), 0);
    const step = niceStep(maxVal);
    const MAX = step * 3;
    const X = (i) => (n === 1 ? L + pw / 2 : L + (i * pw) / (n - 1));
    const Y = (v) => TOP + (1 - v / MAX) * ph;

    let svg = `<svg viewBox="0 0 ${W} ${HT}" role="img" aria-label="Monthly emissions line chart">`;
    [0, 1, 2, 3].forEach((k) => {
      const v = k * step;
      svg += `<line class="grid-line" x1="${L}" x2="${W - RT}" y1="${Y(v)}" y2="${Y(v)}"/>`;
      svg += `<text x="${L - 12}" y="${Y(v) + 4}" text-anchor="end">${fmt(v, 1)}</text>`;
    });
    history.forEach((p, i) => {
      svg += `<text x="${X(i)}" y="${HT - 10}" text-anchor="middle">${T.escape(p.m)}</text>`;
    });

    if (n > 1) {
      const pts = history.map((p, i) => `${X(i)} ${Y(p.kg)}`);
      const linePath = "M " + pts.join(" L ");
      const areaPath = `${linePath} L ${X(n - 1)} ${TOP + ph} L ${X(0)} ${TOP + ph} Z`;
      svg += `<path class="area" d="${areaPath}"/><path class="line" pathLength="1" d="${linePath}"/>`;
    }

    history.forEach((p, i) => {
      svg += `<circle class="dot" cx="${X(i)}" cy="${Y(p.kg)}" r="${n === 1 ? 5 : 3.5}"/>`;
    });

    svg += `<line class="guide" y1="${TOP}" y2="${TOP + ph}"/><circle class="hdot" r="6.5"/>`;
    svg += `<rect x="${L - 20}" y="0" width="${pw + 40}" height="${HT}" fill="transparent"/></svg>`;

    chart.classList.remove("drawn", "hover");
    chart.innerHTML = svg;
    requestAnimationFrame(() => setTimeout(() => chart.classList.add("drawn"), 50));

    const s = chart.querySelector("svg");
    const guide = chart.querySelector(".guide");
    const hdot = chart.querySelector(".hdot");

    s.addEventListener("mousemove", (e) => {
      const rect = s.getBoundingClientRect();
      const x = (e.clientX - rect.left) * (W / rect.width);
      const i =
        n === 1 ? 0 : Math.max(0, Math.min(n - 1, Math.round(((x - L) / pw) * (n - 1))));
      guide.setAttribute("x1", X(i));
      guide.setAttribute("x2", X(i));
      hdot.setAttribute("cx", X(i));
      hdot.setAttribute("cy", Y(history[i].kg));
      chart.classList.add("hover");

      let change = "";
      if (i > 0 && history[i - 1].kg > 0) {
        const c = ((history[i].kg - history[i - 1].kg) / history[i - 1].kg) * 100;
        change = `<br>${c <= 0 ? downSvg : upSvg} ${fmt(Math.abs(c), 1)}% vs. ${history[i - 1].m}`;
      }
      tip.innerHTML = `<b>${T.escape(history[i].full)}</b><br>${fmt(history[i].kg, 1)} kg CO₂e${change}`;
      tip.style.opacity = "1";
      moveTip(e);
    });

    s.addEventListener("mouseleave", () => {
      chart.classList.remove("hover");
      tip.style.opacity = "0";
    });
  }

  function renderDonut(latestRows, latestLabel) {
    const svgD = $("svg");
    const legend = $("legend");
    const donut = $("donut");
    const cNum = $("cNum");
    const cLbl = $("cLbl");

    const categories = T ? T.categories : ["Transportation", "Waste", "Energy", "Food", "Shopping"];
    const totals = categories.map((name) => {
      const kg = latestRows
        .filter((r) => r.category === name)
        .reduce((s, r) => s + (Number(r.emissions) || 0), 0);
      return { name, kg, color: CATEGORY_COLORS[name] || "#31694e" };
    });

    const total = totals.reduce((s, item) => s + item.kg, 0);
    const data = totals.map((item) => {
      const p = total > 0 ? (item.kg / total) * 100 : 0;
      return {
        ...item,
        p,
        pLabel: fmt(p, 1),
      };
    });

    $("impactMeta").textContent = latestLabel
      ? `${latestLabel} · All five categories`
      : "All five categories";
    cNum.textContent = fmt(total, 1);
    cLbl.textContent = "kg CO₂e";

    svgD.replaceChildren();
    legend.replaceChildren();
    donut.classList.remove("hl");

    const R = 100;
    const CX = 130;
    const CY = 130;
    const GAP = 0.03;
    const LIFT = 10;
    let angle = -Math.PI / 2;
    const nonZero = data.filter((d) => d.kg > 0);
    const items = [];

    if (nonZero.length === 0) {
      const emptyCircle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      emptyCircle.setAttribute("cx", CX);
      emptyCircle.setAttribute("cy", CY);
      emptyCircle.setAttribute("r", R);
      emptyCircle.setAttribute("class", "donut-empty");
      svgD.appendChild(emptyCircle);
    }

    data.forEach((d) => {
      let ring = null;
      if (d.kg > 0) {
        if (nonZero.length === 1) {
          ring = document.createElementNS("http://www.w3.org/2000/svg", "circle");
          ring.setAttribute("cx", CX);
          ring.setAttribute("cy", CY);
          ring.setAttribute("r", R);
          ring.setAttribute("stroke", d.color);
          ring.setAttribute("class", "donut-ring");
          ring.style.setProperty("--dx", "0px");
          ring.style.setProperty("--dy", "0px");
          svgD.appendChild(ring);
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
            svgD.appendChild(ring);
          }
        }
      }

      const lg = document.createElement("div");
      lg.className = "legend-item";
      lg.innerHTML = `<i style="background:${d.color}"></i><span>${T.escape(d.name)}</span><em>${d.pLabel}%</em>`;
      legend.appendChild(lg);
      items.push({ ring, lg, d });
    });

    function setActive(index, e) {
      items.forEach((x, j) => {
        const on = index === j;
        if (x.ring) x.ring.classList.toggle("act", on);
        x.lg.classList.toggle("act", on);
      });
      donut.classList.add("hl");
      const d = items[index].d;
      cNum.textContent = fmt(d.kg, 1);
      cLbl.textContent = `kg CO₂e · ${d.pLabel}%`;
      tip.innerHTML = `<b>${T.escape(d.name)}</b><br>${fmt(d.kg, 1)} kg CO₂e · ${d.pLabel}% of total`;
      tip.style.opacity = "1";
      if (e) moveTip(e);
    }

    function clearActive() {
      items.forEach((x) => {
        if (x.ring) x.ring.classList.remove("act");
        x.lg.classList.remove("act");
      });
      donut.classList.remove("hl");
      cNum.textContent = fmt(total, 1);
      cLbl.textContent = "kg CO₂e";
      tip.style.opacity = "0";
    }

    items.forEach((x, i) => {
      if (x.d.kg <= 0) return;
      [x.ring, x.lg].filter(Boolean).forEach((el) => {
        el.addEventListener("mouseenter", (e) => setActive(i, e));
        el.addEventListener("mousemove", moveTip);
        el.addEventListener("mouseleave", clearActive);
      });
    });

    if (total > 0) {
      const top = [...data].sort((a, b) => b.kg - a.kg)[0];
      $("nextText").textContent = `${top.name} is ${top.pLabel}% of your footprint. ${
        STEPS[top.name] || "Small changes add up."
      }`;
    } else {
      $("nextText").textContent =
        "Log your first activity in the Tracker to get a tailored next step.";
    }
  }

  function renderAll() {
    const user = getSignedInUser();
    const firstName = user && user.name ? user.name.trim().split(/\s+/)[0] : "";
    const rows = T ? T.read() : [];
    const history = getMonthlySeries(rows);
    const n = history.length;

    if (n === 0) {
      $("heroTitle").textContent = firstName ? `Welcome back, ${firstName}.` : "Your footprint at a glance.";
      $("heroSub").textContent =
        "Your everyday choices are adding up. Log activities to see your monthly summary.";
      $("sTotal").textContent = "0.00 kg CO₂e";
      $("sActs").textContent = "0 activities recorded";
      $("sRed").textContent = "—";
      $("sRedNote").textContent = "Needs two logged months";
      $("sRedNote").className = "stat-note";
      $("sAvg").textContent = "0.00 kg";
      $("sAvgNote").textContent = "Across the latest month";
      $("sAvgNote").className = "stat-note";
      $("sDays").textContent = "0";
      $("sDaysNote").textContent = "Start your logging streak";
      $("dVal").textContent = "—";
      $("dSub").textContent = "Compare once you have two logged months";
      $("dPill").textContent = "Waiting for comparison";
      renderLineChart([]);
      renderDonut([], "");
      return;
    }

    const last = history[n - 1];
    const prev = n >= 2 ? history[n - 2] : null;
    const lastMonthName = last.full.split(" ")[0];
    const avg = last.kg / last.days;

    $("heroTitle").textContent = firstName
      ? prev && last.kg < prev.kg
        ? `A lighter month, ${firstName}.`
        : `Your ${lastMonthName} overview, ${firstName}.`
      : prev && last.kg < prev.kg
      ? "A lighter month."
      : `Your ${lastMonthName} overview.`;
    $("heroSub").textContent = `Your everyday choices are adding up. Here’s your ${lastMonthName} at a glance.`;

    $("sTotal").textContent = `${fmt(last.kg, 1)} kg CO₂e`;
    $("sActs").textContent = `${last.acts} ${last.acts === 1 ? "activity" : "activities"} recorded`;

    const redNote = $("sRedNote");
    const avgNote = $("sAvgNote");

    if (prev && prev.kg > 0) {
      const diff = prev.kg - last.kg;
      const pct = (Math.abs(diff) / prev.kg) * 100;
      const prevMonthName = prev.full.split(" ")[0];

      $("sRed").textContent = diff > 0 ? `−${pct}%` : diff < 0 ? `+${pct}%` : "0%";
      if (diff >= 0) {
        redNote.innerHTML = `${downSvg} ${fmt(diff, 1)} kg compared with ${prevMonthName}`;
        redNote.className = "stat-note down";
      } else {
        redNote.innerHTML = `${upSvg} ${fmt(Math.abs(diff), 1)} kg compared with ${prevMonthName}`;
        redNote.className = "stat-note up";
      }

      const prevAvg = prev.kg / prev.days;
      const avgDiff = prevAvg - avg;
      if (avgDiff >= 0) {
        avgNote.innerHTML = `${downSvg} ${fmt(avgDiff, 1)} kg from ${prevMonthName}`;
        avgNote.className = "stat-note down";
      } else {
        avgNote.innerHTML = `${upSvg} ${fmt(Math.abs(avgDiff), 1)} kg from ${prevMonthName}`;
        avgNote.className = "stat-note up";
      }

      const km = Math.abs(diff) / 0.319;
      $("dVal").textContent = `${fmt(Math.abs(diff), 1)} kg CO₂e`;
      $("dSub").textContent =
        diff >= 0
          ? `avoided compared with ${prevMonthName}`
          : `higher compared with ${prevMonthName}`;
      $("dPill").textContent = `That’s about ${fmt(km, 1)} km of driving`;
    } else {
      $("sRed").textContent = "Baseline";
      redNote.textContent = `First logged month (${lastMonthName})`;
      redNote.className = "stat-note";
      avgNote.textContent = `Based on ${last.days} days in ${lastMonthName}`;
      avgNote.className = "stat-note";
      $("dVal").textContent = `${fmt(last.kg, 1)} kg CO₂e`;
      $("dSub").textContent = `logged in ${last.full}`;
      $("dPill").textContent = `About ${fmt(last.kg / 0.319, 1)} km of driving`;
    }

    $("sAvg").textContent = `${fmt(avg, 1)} kg`;
    $("sDays").textContent = `${last.dates.size} / ${last.days}`;
    $("sDaysNote").textContent = `Active days in ${lastMonthName}`;

    const latestRows = rows.filter((r) => String(r.date || "").startsWith(last.ym));
    renderLineChart(history);
    renderDonut(latestRows, last.full);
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

  updateDate();
  setInterval(updateDate, 60 * 1000);

  window.addEventListener("storage", (e) => {
    if (e.key === "aera.activities.v1" || e.key === "aera_session" || e.key === "aera_users") {
      syncHeaderNav();
      renderAll();
    }
  });

  renderAll();
});
