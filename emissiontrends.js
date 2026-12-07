document.addEventListener("DOMContentLoaded", () => {
  const T = window.Tracker;
  const $ = (id) => document.getElementById(id);

  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const LABEL = { daily: "Daily", weekly: "Weekly", monthly: "Monthly", yearly: "Yearly" };
  const downSvg =
    '<svg class="ic" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/></svg>';
  const upSvg =
    '<svg class="ic" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>';

  const tip = $("tip");
  let mode = "monthly";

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

  function monthShort(ym) {
    const idx = Number(ym.slice(5, 7)) - 1;
    return MON[idx] || ym;
  }

  function isoFromDate(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;
  }

  function moveTip(e) {
    const left = Math.min(e.clientX + 14, window.innerWidth - tip.offsetWidth - 10);
    const top = Math.min(e.clientY + 14, window.innerHeight - tip.offsetHeight - 10);
    tip.style.left = `${Math.max(8, left)}px`;
    tip.style.top = `${Math.max(8, top)}px`;
  }

  function getMonthlySeries(rows) {
    const map = new Map();
    rows.forEach((r) => {
      const ym = String(r.date || "").slice(0, 7);
      if (!ym || ym.length !== 7) return;
      map.set(ym, (map.get(ym) || 0) + (Number(r.emissions) || 0));
    });
    return [...map.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([ym, kg]) => ({
        ym,
        kg,
        m: monthShort(ym),
        full: monthFull(ym),
        year: Number(ym.slice(0, 4)),
      }));
  }

  function buildSeries(rows, monthlyData) {
    if (rows.length === 0) {
      return { values: [], labels: [], full: [], every: 1, dec: 1, note: "kg CO₂e · No logged activities yet" };
    }

    if (mode === "daily") {
      const latestDateStr = rows.map((r) => r.date).filter(Boolean).sort().pop() || T.today();
      const end = new Date(`${latestDateStr}T12:00:00`);
      const byDay = new Map();
      rows.forEach((r) => {
        if (!r.date) return;
        byDay.set(r.date, (byDay.get(r.date) || 0) + (Number(r.emissions) || 0));
      });

      const values = [];
      const labels = [];
      const full = [];
      for (let i = 29; i >= 0; i--) {
        const d = new Date(end);
        d.setDate(end.getDate() - i);
        const iso = isoFromDate(d);
        values.push(byDay.get(iso) || 0);
        labels.push(`${MON[d.getMonth()]} ${d.getDate()}`);
        full.push(
          d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
        );
      }
      return {
        values,
        labels,
        full,
        every: 5,
        dec: 2,
        note: "kg CO₂e · Daily totals (last 30 days)",
      };
    }

    if (mode === "weekly") {
      const latestDateStr = rows.map((r) => r.date).filter(Boolean).sort().pop() || T.today();
      const end = new Date(`${latestDateStr}T12:00:00`);
      const values = [];
      const labels = [];
      const full = [];

      for (let w = 11; w >= 0; w--) {
        const weekEnd = new Date(end);
        weekEnd.setDate(end.getDate() - w * 7);
        const weekStart = new Date(weekEnd);
        weekStart.setDate(weekEnd.getDate() - 6);
        const startIso = isoFromDate(weekStart);
        const endIso = isoFromDate(weekEnd);

        const total = rows
          .filter((r) => r.date >= startIso && r.date <= endIso)
          .reduce((s, r) => s + (Number(r.emissions) || 0), 0);

        values.push(total);
        labels.push(`${MON[weekStart.getMonth()]} ${weekStart.getDate()}`);
        full.push(
          `${MON[weekStart.getMonth()]} ${weekStart.getDate()} – ${MON[weekEnd.getMonth()]} ${weekEnd.getDate()}`
        );
      }
      return {
        values,
        labels,
        full,
        every: 2,
        dec: 1,
        note: "kg CO₂e · Weekly totals (last 12 weeks)",
      };
    }

    if (mode === "yearly") {
      const byYear = new Map();
      rows.forEach((r) => {
        const y = String(r.date || "").slice(0, 4);
        if (!y || y.length !== 4) return;
        byYear.set(y, (byYear.get(y) || 0) + (Number(r.emissions) || 0));
      });
      const sorted = [...byYear.entries()].sort((a, b) => a[0].localeCompare(b[0]));
      return {
        values: sorted.map(([, kg]) => kg),
        labels: sorted.map(([y]) => y),
        full: sorted.map(([y]) => y),
        every: 1,
        dec: 1,
        note: "kg CO₂e · Logged calendar years",
      };
    }

    return {
      values: monthlyData.map((h) => h.kg),
      labels: monthlyData.map((h) => `${h.m} ${String(h.year).slice(2)}`),
      full: monthlyData.map((h) => h.full),
      every: monthlyData.length > 8 ? 2 : 1,
      dec: 1,
      note: "kg CO₂e · Logged calendar months",
    };
  }

  function renderSummaries(rows, monthlyData) {
    const n = monthlyData.length;

    if (n === 0) {
      $("range").textContent = "No logs yet";
      $("sTotalLabel").textContent = "Latest month";
      $("sTotal").textContent = "0.00 kg CO₂e";
      $("sTotalNote").textContent = "Log activities to see your monthly total";
      $("sTotalNote").className = "stat-note";
      $("sAvgLabel").textContent = "Monthly average";
      $("sAvg").textContent = "0.00 kg";
      $("sAvgNote").textContent = "Based on 0 logged months";
      $("sLow").textContent = "—";
      $("sLowNote").textContent = "Your lightest month so far";

      $("bigChip").textContent = "Getting started";
      $("bigKg").textContent = "—";
      $("bigText").textContent = "Log activities across multiple months to track your long-term shift.";
      $("bigPct").textContent = "—";
      $("bigStreak").textContent = "Your month-over-month streak will appear here.";

      $("insightTitle").textContent = "What changed?";
      $("insightBody").textContent =
        "Once you have activities across two months, AERA will highlight which category shifted most.";
      return;
    }

    const first = monthlyData[0];
    const last = monthlyData[n - 1];
    const prev = n >= 2 ? monthlyData[n - 2] : null;
    const avg = monthlyData.reduce((s, h) => s + h.kg, 0) / n;
    const low = monthlyData.reduce((a, b) => (b.kg < a.kg ? b : a));

    $("range").textContent = n === 1 ? last.full : `${first.m} ${first.year} – ${last.m} ${last.year}`;
    $("sTotalLabel").textContent = `${last.full.split(" ")[0]} total`;
    $("sTotal").textContent = `${fmt(last.kg, 1)} kg CO₂e`;

    const totalNote = $("sTotalNote");
    if (prev && prev.kg > 0) {
      const pct = ((last.kg - prev.kg) / prev.kg) * 100;
      if (pct <= 0) {
        totalNote.innerHTML = `${downSvg} ${fmt(Math.abs(pct), 1)}% vs. ${prev.full.split(" ")[0]}`;
        totalNote.className = "stat-note down";
      } else {
        totalNote.innerHTML = `${upSvg} ${fmt(pct, 1)}% vs. ${prev.full.split(" ")[0]}`;
        totalNote.className = "stat-note up";
      }
    } else {
      totalNote.textContent = "First logged month";
      totalNote.className = "stat-note";
    }

    $("sAvgLabel").textContent = n === 1 ? "Monthly average" : `${n}-month average`;
    $("sAvg").textContent = `${fmt(avg, 1)} kg`;
    $("sAvgNote").textContent = `Based on ${n} logged ${n === 1 ? "month" : "months"}`;
    $("sLow").textContent = low.full.split(" ")[0];
    $("sLowNote").textContent = `${fmt(low.kg, 1)} kg CO₂e · lightest month`;

    if (n === 1) {
      $("bigChip").textContent = "Baseline set";
      $("bigKg").textContent = `${fmt(last.kg, 1)} kg`;
      $("bigText").textContent = `Logged in ${last.full}. Add next month's activities to see your trend.`;
      $("bigPct").textContent = "1 month logged";
      $("bigStreak").textContent = "Keep logging to build a reduction streak.";
    } else {
      const diff = first.kg - last.kg;
      const absDiff = Math.abs(diff);
      const pct = first.kg > 0 ? (absDiff / first.kg) * 100 : 0;

      let streak = 0;
      for (let i = n - 1; i > 0 && monthlyData[i].kg < monthlyData[i - 1].kg; i--) streak++;

      $("bigChip").textContent = diff > 0 ? "A steady shift" : diff < 0 ? "Trending higher" : "Holding steady";
      $("bigKg").textContent = `${fmt(absDiff, 1)} kg`;
      $("bigText").textContent =
        diff >= 0
          ? `less CO₂e in ${last.full.split(" ")[0]} than in ${first.full.split(" ")[0]}.`
          : `more CO₂e in ${last.full.split(" ")[0]} than in ${first.full.split(" ")[0]}.`;
      $("bigPct").textContent =
        diff > 0 ? `${pct}% reduction` : diff < 0 ? `+${pct}% increase` : "No net change";
      $("bigStreak").textContent =
        streak > 0
          ? `Your footprint has decreased for ${streak} consecutive ${streak === 1 ? "month" : "months"}.`
          : "Log lighter choices this month to start a downward streak.";
    }

    if (prev) {
      const cats = T ? T.categories : ["Transportation", "Waste", "Energy", "Food", "Shopping"];
      const deltas = cats.map((cat) => {
        const curKg = rows
          .filter((r) => r.category === cat && String(r.date || "").startsWith(last.ym))
          .reduce((s, r) => s + (Number(r.emissions) || 0), 0);
        const prevKg = rows
          .filter((r) => r.category === cat && String(r.date || "").startsWith(prev.ym))
          .reduce((s, r) => s + (Number(r.emissions) || 0), 0);
        return { cat, diff: curKg - prevKg };
      });
      deltas.sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));
      const biggest = deltas[0];

      if (biggest && Math.abs(biggest.diff) > 0.01) {
        $("insightTitle").textContent = "What changed?";
        $("insightBody").textContent =
          biggest.diff < 0
            ? `${biggest.cat} dropped by ${fmt(Math.abs(biggest.diff), 1)} kg CO₂e compared to ${prev.full.split(" ")[0]}, helping bring ${last.full.split(" ")[0]} down.`
            : `${biggest.cat} rose by ${fmt(biggest.diff, 1)} kg CO₂e compared to ${prev.full.split(" ")[0]}. Reviewing that category is a good next step.`;
      } else {
        $("insightTitle").textContent = "What changed?";
        $("insightBody").textContent = `Your category totals stayed close to ${prev.full.split(" ")[0]}.`;
      }
    } else {
      $("insightTitle").textContent = "What changed?";
      $("insightBody").textContent =
        "Log activities across a second month to see which category drove the biggest shift.";
    }
  }

  function renderControls() {
    $("tabs").innerHTML = Object.keys(LABEL)
      .map(
        (k) =>
          `<button class="tab${k === mode ? " on" : ""}" data-mode="${k}" role="tab" aria-selected="${
            k === mode
          }" type="button">${LABEL[k]}</button>`
      )
      .join("");

  }

  const W = 780;
  const HT = 300;
  const L = 54;
  const RT = 18;
  const TOP = 18;
  const B = 38;
  const pw = W - L - RT;
  const ph = HT - TOP - B;

  function niceStep(max) {
    if (!max || max <= 0) return 10;
    const raw = max / 3;
    const p = Math.pow(10, Math.floor(Math.log10(raw)));
    const f = raw / p;
    return ([1, 1.5, 2, 2.5, 3, 5, 10].find((x) => f <= x) || 10) * p;
  }

  function draw(rows, monthlyData) {
    const chart = $("chart");
    const d = buildSeries(rows, monthlyData);
    const v = d.values;
    const m = v.length;

    $("note").textContent = d.note;

    if (m === 0) {
      chart.classList.remove("drawn", "hover");
      chart.innerHTML =
        '<div class="chart-empty">No activities logged yet. <a href="ActivityTracking.html">Log your first activity</a> to see your emission trend.</div>';
      return;
    }

    const maxVal = Math.max(...v, 0);
    const step = niceStep(maxVal);
    const MAX = step * 3;
    const X = (i) => (m === 1 ? L + pw / 2 : L + (i * pw) / (m - 1));
    const Y = (val) => TOP + (1 - val / MAX) * ph;

    let s = `<svg viewBox="0 0 ${W} ${HT}" role="img" aria-label="${LABEL[mode]} emissions line chart">`;
    [0, 1, 2, 3].forEach((k) => {
      const val = k * step;
      s += `<line class="grid-line" x1="${L}" x2="${W - RT}" y1="${Y(val)}" y2="${Y(val)}"/>`;
      s += `<text x="${L - 12}" y="${Y(val) + 4}" text-anchor="end">${fmt(val, 1)}</text>`;
    });

    d.labels.forEach((lbl, i) => {
      if (m === 1 || i % d.every === 0 || (i === m - 1 && d.every === 1)) {
        s += `<text x="${X(i)}" y="${HT - 10}" text-anchor="middle">${T.escape(lbl)}</text>`;
      }
    });

    if (m > 1) {
      const pts = v.map((val, i) => `${X(i)} ${Y(val)}`);
      const line = "M " + pts.join(" L ");
      const area = `${line} L ${X(m - 1)} ${TOP + ph} L ${X(0)} ${TOP + ph} Z`;
      s += `<path class="area" d="${area}"/><path class="line" pathLength="1" d="${line}"/>`;
    }

    if (m <= 14) {
      v.forEach((val, i) => {
        s += `<circle class="dot" cx="${X(i)}" cy="${Y(val)}" r="${m === 1 ? 5.5 : 3.5}"/>`;
      });
    }

    s += `<line class="guide" y1="${TOP}" y2="${TOP + ph}"/><circle class="hdot" r="6.5"/>`;
    s += `<rect x="${L - 20}" y="0" width="${pw + 40}" height="${HT}" fill="transparent"/></svg>`;

    chart.classList.remove("drawn", "hover");
    chart.innerHTML = s;
    requestAnimationFrame(() => setTimeout(() => chart.classList.add("drawn"), 40));

    const svg = chart.querySelector("svg");
    const guide = chart.querySelector(".guide");
    const hdot = chart.querySelector(".hdot");

    svg.addEventListener("mousemove", (e) => {
      const rect = svg.getBoundingClientRect();
      const x = (e.clientX - rect.left) * (W / rect.width);
      const i =
        m === 1
          ? 0
          : Math.max(0, Math.min(m - 1, Math.round(((x - L) / pw) * (m - 1))));

      guide.setAttribute("x1", X(i));
      guide.setAttribute("x2", X(i));
      hdot.setAttribute("cx", X(i));
      hdot.setAttribute("cy", Y(v[i]));
      chart.classList.add("hover");

      let change = "";
      if (i > 0 && v[i - 1] > 0) {
        const pct = ((v[i] - v[i - 1]) / v[i - 1]) * 100;
        change = `<br>${pct <= 0 ? downSvg : upSvg} ${fmt(Math.abs(pct), 0)}% vs. previous`;
      }
      tip.innerHTML = `<b>${T.escape(d.full[i])}</b><br>${fmt(v[i], d.dec)} kg CO₂e${change}`;
      tip.style.opacity = "1";
      moveTip(e);
    });

    svg.addEventListener("mouseleave", () => {
      chart.classList.remove("hover");
      tip.style.opacity = "0";
    });
  }

  function renderAll() {
    const rows = T ? T.read() : [];
    const monthlyData = getMonthlySeries(rows);
    renderControls();
    renderSummaries(rows, monthlyData);
    draw(rows, monthlyData);
  }

  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-mode]");
    if (btn && btn.dataset.mode !== mode) {
      mode = btn.dataset.mode;
      renderAll();
    }
  });

  window.addEventListener("storage", (e) => {
    if (e.key === "aera.activities.v1") renderAll();
  });

  renderAll();
});
