                                                                                                                  
(() => {
  const C = Core, T = C.T, P = window.PdfLite;
  const { esc, kg, fmtDate, addDays, diff, today, parse, monthRange, subnav, toast } = C;
  document.title = "Reports | AERA";
  document.getElementById("subnav").innerHTML = subnav("Analytics", [
    ["overview.html", "overview", "Overview", '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'],
    ["categbreakdown.html", "category-breakdown", "Category Breakdown", '<path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/>'],
    ["emissiontrends.html", "emission-trends", "Emission Trends", '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>'],
    ["footprinthistory.html", "footprint-history", "Footprint History", '<path d="M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l3 2"/>'],
    ["reports.html", "reports", "Reports", '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>'],
  ], "reports");
  const COLORS = { Transportation: "#31694e", Waste: "#d8d5c7", Energy: "#b5c99b", Food: "#83a477", Shopping: "#c6ac82" };
  const MONTHS = Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1).toLocaleDateString("en-US", { month: "long" }));
  const monthLabel = (y, m) => `${MONTHS[m - 1]} ${y}`;
  const insights = {};                                    
  const app = document.getElementById("app");

                                     
  const monthSel = (y, m) => {
    const [start, end] = monthRange(y, m), pd = new Date(y, m - 2, 1), [pa, pb] = monthRange(pd.getFullYear(), pd.getMonth() + 1);
    return { kind: "month", start, end, label: monthLabel(y, m), prev: [pa, pb, monthLabel(pd.getFullYear(), pd.getMonth() + 1)] };
  };
  const customSel = (a, b) => {
    const len = diff(a, b) + 1, pb = addDays(a, -1), pa = addDays(a, -len);
    return { kind: "custom", start: a, end: b, label: `${fmtDate(a)} – ${fmtDate(b)}`, prev: [pa, pb, `${fmtDate(pa)} – ${fmtDate(pb)}`] };
  };

                                               
  function build(s) {
    const rs = C.rows(), now = today(), asOf = s.end < now ? s.end : now;
    const cur = C.inRange(rs, s.start, s.end), prev = C.inRange(rs, s.prev[0], s.prev[1]);
    const total = C.sum(cur), prevTotal = C.sum(prev);
    const cats = C.byCat(cur).map((c) => ({ ...c, pct: total ? (c.kg / total) * 100 : 0 }));
    const used = {};
    cur.forEach((r) => {
      const o = T.options[r.category].find((x) => x[0] === r.type), k = r.category + "|" + r.type;
      const u = (used[k] ||= { cat: r.category, type: r.type, factor: r.factor ?? o?.[1], unit: o?.[2] || "", version: r.factorVersion || T.version, n: 0, kg: 0 });
      u.n++; u.kg += r.emissions;
    });
    const e = parse(s.end);
    const trend = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(e.getFullYear(), e.getMonth() - 5 + i, 1), [a, b] = monthRange(d.getFullYear(), d.getMonth() + 1);
      return { label: d.toLocaleDateString("en-US", { month: "short" }), kg: C.sum(C.inRange(rs, a, b)) };
    });
    return {
      s, user: C.user(), total, prevTotal, cats, count: cur.length, days: C.daysOf(cur).length, trend,
      delta: prevTotal > 0 ? ((total - prevTotal) / prevTotal) * 100 : null,
      highest: total ? [...cats].sort((a, b) => b.kg - a.kg)[0] : null,
      goals: C.goalStore.get().filter((g) => g.start <= s.end && g.end >= s.start).map((g) => C.evalGoal(g, rs, asOf)),
      ach: C.achievements(rs, asOf).filter((a) => a.earnedOn && a.earnedOn >= s.start && a.earnedOn <= s.end),
      used: Object.values(used).sort((a, b) => b.kg - a.kg), key: s.start + "_" + s.end, inProgress: s.end >= now,
    };
  }
  const changeText = (r) => r.delta == null ? "No logged activity in the previous period to compare." : `${C.twoDecimal(Math.abs(r.delta)).toFixed(2)}% ${r.delta <= 0 ? "lower" : "higher"} than the previous period (${kg(r.total)} kg vs ${kg(r.prevTotal)} kg CO₂e).`;

                                                    
  async function getInsights(r) {
    const ctx = { period: r.s.label, totalKgCO2e: r.total, previousPeriodKgCO2e: r.prevTotal, changePercent: r.delta, categories: r.cats.map((c) => ({ name: c.cat, kg: c.kg })), highestCategory: r.highest?.cat, goals: r.goals.map((g) => ({ name: g.goal.name, status: g.status, progressPercent: g.shown })) };
    const res = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: [{ role: "user", text: "Write exactly 3 short, practical insights (max 25 words each) for my footprint report. Use only the data given. Plain numbered list, no markdown." }], activityContext: ctx }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Could not reach AERA AI.");
    return String(data.reply || "").split("\n").map((l) => l.replace(/^\s*(?:\d+[.)]|[-*•])\s*/, "").replace(/[*_#`]/g, "").trim()).filter(Boolean).slice(0, 5);
  }

  async function makePdf(r) {
    const D = new P.Doc();
    const [logoResult, iconResult] = await Promise.allSettled([P.loadImage(new URL("AeraLogo.png", document.baseURI).href, 240), P.loadImage(new URL("AeraIcon.png", document.baseURI).href, 96)]);
    const lg = logoResult.status === "fulfilled" ? logoResult.value : null;
    const ic = iconResult.status === "fulfilled" ? iconResult.value : null;
    if (lg) D.addImage("Lg", lg);
    if (ic) D.addImage("Ic", ic);
    const M = 42, CW = P.W - 2 * M, INK = "#213f34", GREEN = "#31694e", MUTED = "#627269", PALE = "#eaf0e3", LINE = "#dce3d7";
    const name = r.user?.name || "AERA member";
    let y = 0;
    const header = () => {
      if (ic) D.image("Ic", M, 30, 22, 22);
      if (lg) D.image("Lg", M + 28, 35, (16 * lg.w) / lg.h, 16);
      else D.text("AERA", M + 28, 46, { size: 16, bold: true, color: GREEN });
      D.text("Carbon Footprint Report", P.W - M, 46, { size: 9, color: MUTED, align: "right" });
      D.line(M, 62, M + CW, 62, GREEN, 1.2);
    };
    const np = () => { D.page(); header(); y = 92; };
    const need = (h) => { if (y + h > P.H - 58) np(); };
    const h2 = (t, after = 50) => { need(26 + after); D.text(t, M, y, { size: 13, bold: true, color: GREEN }); D.line(M, y + 6, M + CW, y + 6); y += 26; };
    const para = (t, o = {}) => { const lh = (o.size || 9.5) * 1.45, n = D.wrap(t, o.w || CW, o.size || 9.5, o.bold).length; need(n * lh); y += D.para(t, o.x || M, y, o.w || CW, { size: 9.5, color: INK, ...o }) + (o.gap ?? 6); };

    header();
    D.text("Carbon Footprint Report", M, 106, { size: 26, bold: true, color: GREEN });
    D.text(r.s.label, M, 130, { size: 14, bold: true });
    D.text(`Prepared for ${name}${r.user?.email ? " · " + r.user.email : ""}`, M, 150, { size: 10, color: MUTED });
    D.text(`Reporting dates: ${fmtDate(r.s.start)} to ${fmtDate(r.s.end)} (${diff(r.s.start, r.s.end) + 1} days)${r.inProgress ? ", in progress" : ""} · Generated ${fmtDate(today())}`, M, 164, { size: 10, color: MUTED });
    y = 190;

    const tiles = [["Total emissions", kg(r.total) + " kg", "CO₂e"], ["Activities logged", String(r.count), `on ${r.days} day${r.days === 1 ? "" : "s"}`], ["Highest category", r.highest ? r.highest.cat : "-", r.highest ? `${C.twoDecimal(r.highest.pct).toFixed(2)}% of total` : "no data"], ["Vs previous period", r.delta == null ? "-" : `${r.delta > 0 ? "+" : ""}${C.twoDecimal(r.delta).toFixed(2)}%`, r.delta == null ? "no earlier data" : r.delta <= 0 ? "lower" : "higher"]];
    const tw = (CW - 30) / 4;
    tiles.forEach(([a, b, c], i) => { const x = M + i * (tw + 10); D.rect(x, y, tw, 60, PALE); D.text(a, x + 10, y + 16, { size: 8, color: MUTED }); D.text(b, x + 10, y + 36, { size: b.length > 11 ? 11 : 15, bold: true }); D.text(c, x + 10, y + 51, { size: 8, color: MUTED }); });
    y += 88;

    h2("Category breakdown");
    const max = Math.max(...r.cats.map((c) => c.kg), 0.0001), bw = CW - 250;
    r.cats.forEach((c) => {
      D.text(c.cat, M, y + 8, { size: 10 });
      D.rect(M + 100, y, bw, 11, "#f1f3ed");
      if (c.kg > 0) D.rect(M + 100, y, Math.max(2, (c.kg / max) * bw), 11, COLORS[c.cat]);
      D.text(`${kg(c.kg)} kg (${C.twoDecimal(c.pct).toFixed(2)}%)`, M + CW, y + 9, { size: 9.5, align: "right" });
      y += 22;
    });
    y += 16;

    h2("Comparison with the previous period");
    para(changeText(r) + ` Previous period: ${r.s.prev[2]}.`);
    const cmax = Math.max(r.total, r.prevTotal, 0.0001);
    [["This period", r.total, GREEN], ["Previous period", r.prevTotal, "#a9c59a"]].forEach(([l, v, col]) => { D.text(l, M, y + 8, { size: 10 }); D.rect(M + 100, y, Math.max(v > 0 ? 2 : 0, (v / cmax) * (CW - 220)), 11, col); D.text(kg(v) + " kg", M + CW, y + 9, { size: 9.5, align: "right" }); y += 20; });
    y += 14;

    need(56);
    D.rect(M, y, CW, 40, PALE);
    D.text("Highest emission category", M + 12, y + 16, { size: 8, color: MUTED });
    D.text(r.highest ? `${r.highest.cat}: ${kg(r.highest.kg)} kg CO₂e (${C.twoDecimal(r.highest.pct).toFixed(2)}% of the total)` : "No activities were logged in this period.", M + 12, y + 31, { size: 11, bold: true });
    y += 62;

    h2("Last six months (kg CO₂e)");
    need(130);
    const tmax = Math.max(...r.trend.map((t) => t.kg), 0.0001), slot = CW / 6;
    r.trend.forEach((t, i) => {
      const bh = Math.max(t.kg > 0 ? 2 : 0, (t.kg / tmax) * 80), x = M + i * slot + (slot - 30) / 2;
      D.rect(x, y + 90 - bh, 30, bh, i === 5 ? GREEN : "#a9c59a");
      D.text(kg(t.kg), x + 15, y + 86 - bh, { size: 8, align: "center", color: MUTED });
      D.text(t.label, x + 15, y + 104, { size: 8.5, align: "center" });
    });
    y += 126;

    h2("Goal progress");
    if (!r.goals.length) para("No goals overlapped this period. Create one on the Goals page to track a target.", { color: MUTED });
    r.goals.forEach((e) => {
      need(66);
      D.text(e.goal.name, M, y, { size: 10.5, bold: true });
      D.text(`${e.status}${e.shown == null ? "" : " · " + e.shown + "%"}`, M + CW, y, { size: 10, bold: true, color: e.tone === "bad" ? "#a4523f" : GREEN, align: "right" });
      D.rect(M, y + 8, CW, 8, "#f1f3ed");
      if (e.progress > 0) D.rect(M, y + 8, Math.min(100, e.progress) / 100 * CW, 8, GREEN);
      D.text(`Baseline ${kg(e.goal.baseline)} kg · Current ${kg(e.current)} kg${e.ended ? "" : " (projected " + kg(e.projected) + " kg)"} · Target ${kg(e.goal.target)} kg CO₂e · Ends ${fmtDate(e.goal.end)}`, M, y + 30, { size: 8.5, color: MUTED });
      y += 46;
    });
    y += 12;

    h2("Sustainability achievements");
    if (!r.ach.length) para("No new badges were earned in this period.", { color: MUTED });
    r.ach.forEach((a) => para(`•  ${a.title} (${fmtDate(a.earnedOn)}): ${a.desc}`, { gap: 3 }));
    y += 10;

    const ins = insights[r.key];
    if (ins?.length) {
      h2("AI-generated insights");
      ins.forEach((t, i) => para(`${i + 1}.  ${t}`, { gap: 3 }));
      para("Generated by AERA AI from the figures in this report. Review before relying on it.", { size: 8, color: MUTED });
    }

    h2("Calculation methodology");
    [
      "Each activity's emissions = amount x emission factor (kg CO2e per unit). Distances in miles are converted to kilometres (x 1.609344), grams to kilograms and millilitres to litres (/ 1000), and food servings to kilograms using the serving weight entered.",
      "Transportation: distance x number of trips. For private vehicles (motorcycle, car, taxi) the result is divided by the number of passengers. Public transport uses per-passenger factors with no further division.",
      "A period's total is the sum of all valid activities whose date falls within the reporting dates. Valid means a known category, a real date, a positive quantity and a non-negative result. The comparison is (current - previous) / previous, using the immediately preceding period of the same kind.",
      "Goal progress = (baseline - current) / (baseline - target) x 100, capped at 100% for display. Mid-period, current emissions are projected to the full period (current x period days / elapsed days) so the comparison is like for like. Periods with too few logged days are not scored.",
      "Units: kg CO2e = kilograms of carbon dioxide equivalent. All figures are estimates for personal awareness, not audited measurements.",
    ].forEach((t) => para(t, { gap: 5 }));

    h2("Emission factors used in this report");
    if (!r.used.length) para("No activities were logged in this period.", { color: MUTED });
    else {
      const col = [M + 6, M + 92, M + 300, M + 312, M + 440, M + CW - 6];
      need(40);
      D.rect(M, y - 11, CW, 18, PALE);
      ["Category", "Activity"].forEach((t, i) => D.text(t, col[i], y, { size: 8.5, bold: true }));
      D.text("Factor", col[2], y, { size: 8.5, bold: true, align: "right" });
      D.text("Unit", col[3], y, { size: 8.5, bold: true });
      D.text("Entries", col[4], y, { size: 8.5, bold: true, align: "right" });
      D.text("kg CO₂e", col[5], y, { size: 8.5, bold: true, align: "right" });
      y += 18;
      r.used.forEach((u) => {
        need(18);
        D.text(u.cat, col[0], y, { size: 8.5 });
        D.text(D.wrap(u.type, 195, 8.5)[0] + (D.wrap(u.type, 195, 8.5).length > 1 ? "..." : ""), col[1], y, { size: 8.5 });
        D.text(String(u.factor), col[2], y, { size: 8.5, align: "right" });
        D.text("kg CO₂e / " + (u.unit === "km" ? "km" : u.unit), col[3], y, { size: 8.5 });
        D.text(String(u.n), col[4], y, { size: 8.5, align: "right" });
        D.text(kg(u.kg), col[5], y, { size: 8.5, align: "right" });
        D.line(M, y + 5, M + CW, y + 5, "#eef1ea", 0.5);
        y += 17;
      });
    }
    y += 10;
    h2("Emission factor references");
    const versions = [...new Set(r.used.map((u) => u.version))].join(", ") || T.version;
    [
      `The factors above are AERA's built-in estimates (factor set ${versions}), applied as supplied to the AERA project. They are not audited and may differ from published regional factors.`,
      "For verified or regional factors, consult the IPCC Emission Factor Database (EFDB), the GHG Protocol calculation tools, and your national energy and environment agencies.",
    ].forEach((t, i) => para(`[${i + 1}]  ${t}`, { gap: 4 }));

    return D.build({ title: `AERA Carbon Footprint Report, ${r.s.label}`, author: name }, (i, n) => {
      D.line(M, P.H - 44, M + CW, P.H - 44, LINE);
      D.text(`Generated by AERA on ${fmtDate(today())} · Estimates, not audited measurements`, M, P.H - 30, { size: 8, color: MUTED });
      D.text(`Page ${i + 1} of ${n}`, M + CW, P.H - 30, { size: 8, color: MUTED, align: "right" });
    });
  }
  async function download(r, btn) {
    const old = btn?.textContent;
    if (btn) { btn.disabled = true; btn.textContent = "Preparing PDF…"; }
    try {
      const bytes = await makePdf(r), a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
      a.download = `AERA-Report-${r.s.kind === "month" ? r.s.start.slice(0, 7) : r.s.start + "_to_" + r.s.end}.pdf`;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      toast("Report downloaded.");
    } catch (err) { toast("Could not create the PDF: " + err.message); }
    if (btn) { btn.disabled = false; btn.textContent = old; }
  }

  const rs0 = C.rows();
  const monthsWithData = [...new Set(rs0.map((r) => r.date.slice(0, 7)))].sort().reverse();
  const firstDate = rs0.map((r) => r.date).sort()[0];
  const $ = (id) => document.getElementById(id);
  if (!monthsWithData.length) {
    app.innerHTML = `<p class="eyebrow">Analytics / Reports</p><div class="x-head"><div><h1>Your footprint, on paper.</h1><p class="subtitle">Monthly reports are prepared automatically from your logged activities.</p></div></div>
      <div class="x-empty"><h2 style="margin:0 0 8px;color:var(--ink)">No reports yet</h2><p style="margin:0 0 18px">Reports appear for every month you log an activity. Log your first one to get started.</p><a class="x-btn p" href="ActivityTracking.html">Log an activity</a></div>`;
    return;
  }
  let sel = monthSel(...monthsWithData[0].split("-").map(Number)), mode = "month", report = null;

  app.innerHTML = `<p class="eyebrow">Analytics / Reports</p>
    <div class="x-head"><div><h1>Your footprint, on paper.</h1><p class="subtitle">Monthly reports are prepared automatically from your logged activities. Preview one here, then download it as a branded PDF.</p></div></div>
    <div class="x-two"><div><section class="card" style="margin-bottom:18px"><h2 style="margin:0 0 14px">Choose a reporting period</h2>
      <div class="x-seg" id="mode" style="margin-bottom:14px"></div><div class="x-fields" id="pick"></div></section>
      <div id="rep"></div></div>
      <aside class="card"><h2 style="margin:0 0 4px">Monthly reports</h2><p class="muted" style="font-size:13px;margin:0 0 10px">Prepared automatically for every month with activity.</p><div id="months"></div></aside></div>`;

  const drawPicker = () => {
    $("mode").innerHTML = [["month", "Monthly"], ["custom", "Custom range"]].map(([k, l]) => `<button type="button" data-m="${k}" aria-pressed="${mode === k}">${l}</button>`).join("");
    $("pick").innerHTML = mode === "month"
      ? `<div class="x-field" style="grid-column:1/-1"><label for="selMonth">Month</label><select id="selMonth">${monthsWithData.map((k) => { const [y, m] = k.split("-").map(Number); return `<option value="${k}" ${k === sel.start.slice(0, 7) ? "selected" : ""}>${monthLabel(y, m)}</option>`; }).join("")}</select><small>Only months with logged activity are listed.</small></div>`
      : `<div class="x-field"><label for="from">From</label><input id="from" type="date" value="${sel.start}" min="${firstDate}" max="${today()}"></div><div class="x-field"><label for="to">To</label><input id="to" type="date" value="${sel.end}" min="${firstDate}" max="${today()}"></div>`;
  };
  const drawMonths = () => {
    $("months").innerHTML = monthsWithData.map((k) => {
      const [y, m] = k.split("-").map(Number), [a, b] = monthRange(y, m), rows = C.inRange(rs0, a, b), live = b >= today();
      return `<div class="x-switch" style="align-items:center;justify-content:space-between"><div><b style="font-size:14px">${monthLabel(y, m)}</b><small>${kg(C.sum(rows))} kg CO₂e · ${rows.length} entries · ${live ? "In progress" : "Ready"}</small></div><div class="x-row"><button class="x-btn sm p" type="button" data-pdf="${k}" ${rows.length ? "" : "disabled"}>PDF</button></div></div>`;
    }).join("");
  };
  const drawReport = () => {
    const r = (report = build(sel)), ins = insights[r.key], name = r.user?.name || "AERA member";
    const none = !r.count;
    $("rep").innerHTML = `<section class="card x-rep">
      <div class="x-row" style="justify-content:space-between;align-items:flex-start"><div><span class="x-tag">${r.inProgress ? "In progress" : "Monthly report"}</span><h2 style="font-size:26px;margin:10px 0 4px">${esc(r.s.label)}</h2><p class="muted" style="margin:0">Prepared for <b>${esc(name)}</b>${r.user?.email ? " · " + esc(r.user.email) : ""}<br>Reporting dates: ${fmtDate(r.s.start)} to ${fmtDate(r.s.end)}</p></div>
        <button class="x-btn p" id="dl" type="button" ${none ? "disabled" : ""}>⬇ Download PDF</button></div>
      ${none ? '<div class="x-empty" style="margin-top:20px">No activities were logged in this period. <a href="ActivityTracking.html">Log an activity</a> to generate a report.</div>' : `
      <div class="x-stats" style="margin:22px 0 0"><div class="card x-stat hl"><small>Total emissions</small><b>${kg(r.total)}</b><span>kg CO₂e</span></div><div class="card x-stat"><small>Activities</small><b>${r.count}</b><span>on ${r.days} day${r.days === 1 ? "" : "s"}</span></div><div class="card x-stat"><small>Highest category</small><b style="font-size:22px">${esc(r.highest.cat)}</b><span>${C.twoDecimal(r.highest.pct).toFixed(2)}% of total</span></div><div class="card x-stat"><small>Vs previous period</small><b>${r.delta == null ? "—" : (r.delta > 0 ? "+" : "") + C.twoDecimal(r.delta).toFixed(2) + "%"}</b><span>${esc(r.s.prev[2])}</span></div></div>
      <h2>Category breakdown</h2>${r.cats.map((c) => `<div class="x-cat"><span>${c.cat}</span><div class="x-bar"><i style="width:${(c.pct).toFixed(2)}%;background:${COLORS[c.cat]}"></i></div><span>${kg(c.kg)} kg · ${C.twoDecimal(c.pct).toFixed(2)}%</span></div>`).join("")}
      <h2>Comparison with the previous period</h2><p style="margin:0">${esc(changeText(r))}</p>
      <h2>Last six months</h2><div class="x-wk" role="img" aria-label="Monthly emissions for the last six months">${r.trend.map((t, i) => `<div class="${i === 5 ? "ok" : ""}">${kg(t.kg)}<i style="height:${Math.max(4, (t.kg / Math.max(...r.trend.map((x) => x.kg), 0.0001)) * 100)}%"></i><span>${t.label}</span></div>`).join("")}</div>
      <h2>Goal progress</h2>${r.goals.length ? r.goals.map((e) => `<div style="margin:10px 0"><div class="x-row" style="justify-content:space-between"><b>${esc(e.goal.name)}</b><span class="x-chip ${e.tone}">${e.status}${e.shown == null ? "" : " · " + e.shown + "%"}</span></div><div class="x-bar" style="margin:8px 0 4px"><i class="${e.progress < 0 ? "neg" : ""}" style="width:${C.clamp(Math.abs(e.progress || 0), e.progress ? 3 : 0, 100)}%"></i></div><span class="x-meta">Baseline ${kg(e.goal.baseline)} · Current ${kg(e.current)} · Target ${kg(e.goal.target)} kg CO₂e</span></div>`).join("") : '<p class="muted" style="margin:0">No goals overlapped this period. <a href="goals.html">Create a goal</a>.</p>'}
      <h2>Sustainability achievements</h2>${r.ach.length ? `<ul class="x-refs" style="color:var(--ink)">${r.ach.map((a) => `<li>${a.icon} <b>${esc(a.title)}</b> · ${fmtDate(a.earnedOn)}: ${esc(a.desc)}</li>`).join("")}</ul>` : '<p class="muted" style="margin:0">No new badges were earned in this period.</p>'}
      <h2>AI-generated insights <span class="x-chip mute" style="vertical-align:middle">Optional</span></h2>${ins ? `<ol class="x-refs" style="color:var(--ink)">${ins.map((t) => `<li>${esc(t)}</li>`).join("")}</ol><p class="x-fine">Generated by AERA AI from this report's figures. Review before relying on it.</p>` : '<p class="muted" style="margin:0 0 10px;font-size:13px">Ask AERA AI for three short insights about this period. They are added to the PDF too.</p><button class="x-btn" id="ai" type="button">Generate insights</button><span class="x-fine" id="aiMsg" style="margin-left:10px"></span>'}
      <details style="margin-top:22px"><summary style="cursor:pointer;font-weight:600">Methodology and emission factors</summary><p class="x-fine">Emissions = amount × emission factor (kg CO₂e per unit), summed over activities dated within the period. Private-vehicle trips are divided by passengers. Goal progress = (baseline − current) ÷ (baseline − target). The PDF includes the full methodology.</p>
      <div class="x-scroll"><table><thead><tr><th>Category</th><th>Activity</th><th>Factor</th><th>Entries</th><th>kg CO₂e</th></tr></thead><tbody>${r.used.map((u) => `<tr><td>${u.cat}</td><td>${esc(u.type)}</td><td>${u.factor} per ${u.unit}</td><td>${u.n}</td><td>${kg(u.kg)}</td></tr>`).join("")}</tbody></table></div></details>`}</section>`;
    $("dl")?.addEventListener("click", (e) => download(report, e.currentTarget));
    $("ai")?.addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true; $("aiMsg").textContent = "Thinking…";
      try { insights[report.key] = await getInsights(report); drawReport(); } catch (err) { $("aiMsg").textContent = err.message; btn.disabled = false; }
    });
  };
  const update = () => {
    if (mode === "month") sel = monthSel(...$("selMonth").value.split("-").map(Number));
    else if ($("from").value && $("to").value && $("to").value >= $("from").value) sel = customSel($("from").value, $("to").value);
    drawReport();
  };
  app.addEventListener("change", (e) => { if (["selMonth", "from", "to"].includes(e.target.id)) update(); });
  app.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.m) {
      mode = b.dataset.m;
      if (mode === "month") sel = monthSel(...(monthsWithData.includes(sel.end.slice(0, 7)) ? sel.end.slice(0, 7) : monthsWithData[0]).split("-").map(Number));
      else sel = customSel(sel.start, sel.end > today() ? today() : sel.end);
      drawPicker(); drawReport();
    }
    if (b.dataset.pdf) { const [y, m] = b.dataset.pdf.split("-").map(Number); download(build(monthSel(y, m)), b); }
  });
  drawPicker(); drawMonths(); drawReport();
})();
