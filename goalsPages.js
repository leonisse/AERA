                                                                                                
(() => {
  const C = Core;
  const { esc, kg, fmtDate, addDays, diff, today, parse, ymd, subnav, toast, clamp, twoDecimal } = C;
  const page = document.body.dataset.page;
  const app = document.getElementById("app");
  document.getElementById("subnav").innerHTML = subnav("Goals", [
    ["goals.html", "goals", "My goals", '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'],
    ["streaks.html", "streaks", "Streaks", '<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/>'],
  ], page);

                                                            
  if (page === "goals") {
    document.title = "My goals | AERA";
    let tab = "active";
    const PERIODS = { weekly: "Weekly", monthly: "Monthly", yearly: "Yearly" };
    const endFor = (start, period) => {
      const d = parse(start);
      if (period === "weekly") d.setDate(d.getDate() + 6);
      else {
        period === "monthly" ? d.setMonth(d.getMonth() + 1) : d.setFullYear(d.getFullYear() + 1);
        d.setDate(d.getDate() - 1);
      }
      return ymd(d);
    };
    app.innerHTML = `<p class="eyebrow">Goals / My goals</p>
      <div class="x-head"><div><h1>Set a target. Watch it move.</h1><p class="subtitle">For example: “Reduce my monthly carbon footprint by 20%.” Progress updates automatically as you log activities.</p></div><button class="x-btn p" id="newGoal" type="button">+ New goal</button></div>
      <div class="x-stats" id="stats"></div>
      <div class="x-seg" id="tabs" style="margin-bottom:20px"></div><div id="list"></div>
      <dialog class="x-dlg" id="dlg"><form id="form" novalidate><h2>New goal</h2><p class="muted" style="margin:0 0 18px">Pick a target and a period. AERA compares you against your own baseline.</p>
        <div class="x-field"><label for="gName">Goal name</label><input id="gName" maxlength="60" placeholder="Reduce my monthly footprint by 20%" required></div>
        <div class="x-fields">
          <div class="x-field"><label for="gMode">Goal type</label><select id="gMode"><option value="percent">Reduce by a percentage</option><option value="target">Reach a target amount</option></select></div>
          <div class="x-field"><label for="gVal" id="gValL">Reduction (%)</label><input id="gVal" type="number" min="1" step="any" value="20" required></div>
          <div class="x-field"><label for="gPeriod">Target period</label><select id="gPeriod"><option value="weekly">Weekly</option><option value="monthly" selected>Monthly</option><option value="yearly">Yearly</option></select></div>
          <div class="x-field"><label for="gStart">Start date</label><input id="gStart" type="date" required></div>
          <div class="x-field"><label for="gEnd">End date</label><input id="gEnd" type="date" required></div>
          <div class="x-field"><label for="gBase">Starting baseline (kg CO₂e)</label><input id="gBase" type="number" min="0.1" step="any" required></div>
        </div>
        <div class="x-row" style="margin-bottom:10px"><button class="x-btn sm" id="useBase" type="button">Use my previous period</button><span class="x-fine" id="baseMsg" style="margin:0"></span></div>
        <p class="x-fine" id="preview" style="margin:0 0 8px"></p><p class="notice" id="formMsg" role="alert" style="color:var(--bad);min-height:20px;font-size:13px"></p>
        <div class="x-row" style="justify-content:flex-end"><button class="x-btn" id="cancel" type="button">Cancel</button><button class="x-btn p" type="submit">Save goal</button></div>
      </form></dialog>`;
    const $ = (id) => document.getElementById(id);

    const render = () => {
      const evals = C.goalStore.get().map((g) => C.evalGoal(g)).sort((a, b) => a.goal.end.localeCompare(b.goal.end));
      const act = evals.filter((e) => !e.ended), done = evals.filter((e) => e.ended).reverse();
      const s = C.streaks();
      $("stats").innerHTML = `<div class="card x-stat hl"><small>Active goals</small><b>${act.length}</b><span>${act.filter((e) => e.status === "On track").length} on track</span></div>
        <div class="card x-stat"><small>Goals achieved</small><b>${done.filter((e) => e.status === "Achieved").length}</b><span>${done.length} completed in total</span></div>
        <a class="card x-stat" href="streaks.html" style="text-decoration:none;color:inherit"><small>Current streak</small><b>${s.current} day${s.current === 1 ? "" : "s"}</b><span>Longest: ${s.longest}. See streaks →</span></a>`;
      $("tabs").innerHTML = [["active", `Active (${act.length})`], ["done", `Completed (${done.length})`]].map(([k, l]) => `<button type="button" data-t="${k}" aria-pressed="${tab === k}">${l}</button>`).join("");
      const list = tab === "active" ? act : done;
      $("list").innerHTML = list.length ? list.map(card).join("") : `<div class="x-empty">${tab === "active" ? "No active goals yet. Create one to start tracking your progress." : "Completed goals will appear here once their end date passes."}</div>`;
    };

    const card = (e) => {
      const g = e.goal;
      const mode = g.mode === "percent" ? `Reduce by ${g.pct}%` : "Target amount";
      const pct = e.shown == null ? "—" : `${e.shown.toFixed(2)}%`;
      const neg = e.progress != null && e.progress < 0;
      const width = e.progress == null ? 0 : clamp(e.progress, 0, 100);
      const progressText = e.progress == null
        ? "Progress is unavailable until enough activity is logged."
        : neg
          ? `Emissions are ${twoDecimal(Math.abs(e.progress)).toFixed(2)}% above baseline.`
          : `${Math.max(0, Math.min(100, twoDecimal(e.progress))).toFixed(2)}% progress toward target.`;
      const live = e.started && !e.ended && e.elapsed < e.total && e.verified;
      let remain;
      if (e.status === "Achieved") remain = "Target reached. Nicely done.";
      else if (!e.started) remain = `Starts in ${diff(today(), g.start)} day${diff(today(), g.start) === 1 ? "" : "s"}.`;
      else if (!e.verified) remain = `Log activities on at least ${e.minDays} different days to start tracking (${e.loggedDays} so far).`;
      else remain = `${kg(e.remaining)} kg CO₂e still to cut${e.ended ? "" : " by " + fmtDate(g.end)}.`;
      const deadline = e.ended ? `Ended ${fmtDate(g.end)}` : `${e.daysLeft} day${e.daysLeft === 1 ? "" : "s"} left · ends ${fmtDate(g.end)}`;
      return `<article class="card x-goal"><header><div><h3>${esc(g.name)}</h3><span class="x-meta">${mode} · ${PERIODS[g.period]} · ${fmtDate(g.start)} – ${fmtDate(g.end)}</span></div><span class="x-chip ${e.tone}">${e.status}</span></header>
        <div class="x-pct" style="color:${neg ? "var(--bad)" : "inherit"}">${pct}<small> progress · target 100%</small></div>
        <div class="x-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${clamp(e.shown ?? 0, 0, 100)}" aria-valuetext="${progressText}" aria-label="Goal progress"><i style="width:${width}%"></i><em></em></div>
        ${e.increase > 0 ? `<p class="x-fine" style="color:var(--bad)">↑ Emissions are ${twoDecimal(e.increase).toFixed(2)}% above your baseline.</p>` : ""}
        <div class="x-tri"><div><small>Starting emissions</small><b>${kg(g.baseline)} kg CO₂e</b></div><div><small>Current emissions</small><b>${e.started ? kg(e.current) : "—"} kg CO₂e</b>${live ? `<small>Projected: ${kg(e.projected)} kg</small>` : ""}</div><div><small>Target emissions</small><b>${kg(g.target)} kg CO₂e</b></div></div>
        <p style="margin:16px 0 2px;font-size:14px"><b>${remain}</b></p><p class="x-meta" style="margin:0">${deadline}</p>
        <p class="x-fine">Progress = (baseline − current) ÷ (baseline − target). Mid-period, current emissions are projected to the full period so the comparison stays fair.</p>
        <div class="x-row" style="margin-top:10px"><button class="x-btn d sm" type="button" data-del="${esc(g.id)}">Delete goal</button></div></article>`;
    };

              
    const dlg = $("dlg"), form = $("form");
    const sync = () => {
      const m = $("gMode").value;
      $("gValL").textContent = m === "percent" ? "Reduction (%)" : "Target emissions (kg CO₂e)";
      const base = Number($("gBase").value), v = Number($("gVal").value);
      const t = m === "percent" ? base * (1 - v / 100) : v;
      $("preview").textContent = base > 0 && v > 0 ? `Target: ${kg(Math.max(t, 0))} kg CO₂e over ${$("gStart").value && $("gEnd").value ? diff($("gStart").value, $("gEnd").value) + 1 : "…"} days.` : "";
    };
    const autoEnd = () => { if ($("gStart").value) $("gEnd").value = endFor($("gStart").value, $("gPeriod").value); sync(); };
    $("newGoal").onclick = () => { form.reset(); $("gStart").value = today(); $("gPeriod").value = "monthly"; $("formMsg").textContent = ""; $("baseMsg").textContent = ""; autoEnd(); dlg.showModal(); $("gName").focus(); };
    $("cancel").onclick = () => dlg.close();
    ["gPeriod", "gStart"].forEach((id) => $(id).addEventListener("change", autoEnd));
    ["gMode", "gVal", "gBase", "gEnd"].forEach((id) => $(id).addEventListener("input", sync));
    $("useBase").onclick = () => {
      if (!$("gStart").value || !$("gEnd").value) return ($("baseMsg").textContent = "Choose the start and end dates first.");
      const len = diff($("gStart").value, $("gEnd").value) + 1, a = addDays($("gStart").value, -len), b = addDays($("gStart").value, -1);
      const prev = C.inRange(C.rows(), a, b), days = C.daysOf(prev).length;
      if (!prev.length) return ($("baseMsg").textContent = `No activity logged between ${fmtDate(a)} and ${fmtDate(b)}. Enter a baseline by hand.`);
      $("gBase").value = (Math.round(C.sum(prev) * 100) / 100).toString();
      $("baseMsg").textContent = `From ${prev.length} entries on ${days} day${days === 1 ? "" : "s"}, ${fmtDate(a)} – ${fmtDate(b)}.`;
      sync();
    };
    form.onsubmit = (ev) => {
      ev.preventDefault();
      const name = $("gName").value.trim(), mode = $("gMode").value, val = Number($("gVal").value), base = Number($("gBase").value), start = $("gStart").value, end = $("gEnd").value;
      const err = (m) => { $("formMsg").textContent = m; };
      if (name.length < 3) return err("Give your goal a name (at least 3 characters).");
      if (!start || !end || end < start) return err("Choose a start date and an end date that is on or after it.");
      if (!(base > 0)) return err("Enter a starting baseline above 0 kg CO₂e.");
      if (mode === "percent" && !(val >= 1 && val <= 90)) return err("Choose a reduction between 1% and 90%.");
      const target = mode === "percent" ? base * (1 - val / 100) : val;
      if (!(target >= 0) || target >= base) return err("The target must be lower than your baseline.");
      const goals = C.goalStore.get();
      goals.push({ id: crypto.randomUUID(), name, mode, pct: mode === "percent" ? val : null, baseline: Number(base.toFixed(2)), target: Number(target.toFixed(2)), period: $("gPeriod").value, start, end, created: today() });
      if (!C.goalStore.set(goals)) return err("Could not save. Browser storage may be full or disabled.");
      dlg.close();
      tab = "active";
      render();
      toast("Goal saved. Progress updates as you log activities.");
    };
    $("tabs").onclick = (e) => { const b = e.target.closest("button"); if (b) { tab = b.dataset.t; render(); } };
    $("list").onclick = (e) => {
      const b = e.target.closest("[data-del]");
      if (b && confirm("Delete this goal? Your logged activities are not affected.")) { C.goalStore.set(C.goalStore.get().filter((g) => g.id !== b.dataset.del)); render(); }
    };
    render();
  }

                                                           
  if (page === "streaks") {
    document.title = "Streaks | AERA";
    const rs = C.rows(), now = today(), s = C.streaks(rs, now);
    const nowD = parse(now);
    let cal = { y: nowD.getFullYear(), m: nowD.getMonth() };             
    const monday = C.monday(now);
    const wkDates = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
    const wkRows = C.inRange(rs, monday, addDays(monday, 6));
    const weeks = Array.from({ length: 8 }, (_, i) => addDays(monday, (i - 7) * 7));
    app.innerHTML = `<p class="eyebrow">Goals / Streaks</p>
      <div class="x-head"><div><h1>${s.current ? `${s.current}-day streak. Keep it going.` : "Start a streak today."}</h1><p class="subtitle">A day counts when you log at least one valid activity or check in to a challenge. Empty or repeated entries on the same day count once.</p></div>${s.activeToday ? '<span class="x-chip">Today is counted ✓</span>' : '<a class="x-btn p" href="ActivityTracking.html">Log an activity</a>'}</div>
      <div class="x-stats">
        <div class="card x-stat hl"><small>Current streak</small><b>${s.current} day${s.current === 1 ? "" : "s"}</b><span>${s.activeToday ? "Includes today" : s.current ? "Log today to keep it" : "Log today to begin"}</span></div>
        <div class="card x-stat"><small>Longest streak</small><b>${s.longest} day${s.longest === 1 ? "" : "s"}</b><span>Your personal best</span></div>
        <div class="card x-stat"><small>Weekly streak</small><b>${s.weekly.current} week${s.weekly.current === 1 ? "" : "s"}</b><span>Weeks with ${s.weekly.min}+ active days · best ${s.weekly.longest}</span></div>
        <div class="card x-stat"><small>This week</small><b>${wkDates.filter((d) => s.set.has(d)).length} / 7</b><span>Active days since Monday</span></div>
      </div>
      <div class="x-two">
        <section class="card"><div class="x-row" style="justify-content:space-between;margin-bottom:14px"><h2 id="calT" style="margin:0"></h2><div class="x-row"><button class="x-btn sm" id="prev" type="button" aria-label="Previous month">‹</button><button class="x-btn sm" id="next" type="button" aria-label="Next month">›</button></div></div><div class="x-cal" id="cal"></div><p class="x-fine">Green days have a logged activity or challenge check-in.</p></section>
        <aside class="card"><h2 style="margin:0 0 14px">Weekly summary</h2>
          <div class="x-days" aria-label="Days active this week">${wkDates.map((d, i) => `<span class="${s.set.has(d) ? "on" : ""}" title="${fmtDate(d)}">${"MTWTFSS"[i]}</span>`).join("")}</div>
          <p style="margin:16px 0 4px;font-size:14px"><b>${wkRows.length}</b> activit${wkRows.length === 1 ? "y" : "ies"} · <b>${kg(C.sum(wkRows))}</b> kg CO₂e this week</p>
          <h3 style="font-size:15px;margin:22px 0 12px">Last 8 weeks</h3>
          <div class="x-wk" role="img" aria-label="Active days per week for the last eight weeks">${weeks.map((w) => { const n = s.byWeek[w] || 0; return `<div class="${n >= s.weekly.min ? "ok" : ""}" title="Week of ${fmtDate(w)}: ${n} active day${n === 1 ? "" : "s"}">${n}<i style="height:${Math.max(4, (n / 7) * 100)}%"></i><span>${fmtDate(w, { month: "short", day: "numeric" })}</span></div>`; }).join("")}</div>
          <p class="x-fine">Green weeks have ${s.weekly.min}+ active days and extend your weekly streak.</p></aside>
      </div>`;
    const draw = () => {
      const first = new Date(cal.y, cal.m, 1), count = new Date(cal.y, cal.m + 1, 0).getDate(), pad = (first.getDay() + 6) % 7;
      document.getElementById("calT").textContent = first.toLocaleDateString("en-US", { month: "long", year: "numeric" });
      document.getElementById("cal").innerHTML = "MTWTFSS".split("").map((d) => `<b>${d}</b>`).join("") + '<i class="pad"></i>'.repeat(pad) +
        Array.from({ length: count }, (_, i) => { const d = `${cal.y}-${C.pad(cal.m + 1)}-${C.pad(i + 1)}`; return `<i class="${s.set.has(d) ? "on" : ""}${d === now ? " now" : ""}" title="${fmtDate(d)}${s.set.has(d) ? " · active" : ""}">${i + 1}</i>`; }).join("");
    };
    document.getElementById("prev").onclick = () => { cal.m--; if (cal.m < 0) { cal.m = 11; cal.y--; } draw(); };
    document.getElementById("next").onclick = () => { cal.m++; if (cal.m > 11) { cal.m = 0; cal.y++; } draw(); };
    draw();
  }
})();
