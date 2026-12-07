                                                             
                                                                                                         
window.Core = (() => {
  const T = window.Tracker;
  const pad = (n) => String(n).padStart(2, "0");
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (s) => new Date(s + "T12:00:00");
  const addDays = (s, n) => {
    const d = parse(s);
    d.setDate(d.getDate() + n);
    return ymd(d);
  };
  const diff = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);                    
  const today = () => ymd(new Date());
  const fmtDate = (s, o = { month: "short", day: "numeric", year: "numeric" }) => parse(s).toLocaleDateString("en-US", o);
  const monday = (s) => addDays(s, -((parse(s).getDay() + 6) % 7));
  const monthRange = (y, m) => [`${y}-${pad(m)}-01`, ymd(new Date(y, m, 0))];             
  const kg = (n) => (Math.round(n * 100) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const twoDecimal = (n) => Math.round(Number(n || 0) * 100) / 100;
  const esc = T.escape;
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

  const COMM_DEFAULT = { joined: {}, checkins: {}, privacy: { show: true, badges: true, progress: true, alias: "" } };
  let remoteMemberUsers = null;
  let remoteMemberData = null;
  const setRemoteMemberSnapshot = (users, data) => {
    remoteMemberUsers = Array.isArray(users) ? users : null;
    remoteMemberData = data && typeof data === "object" ? data : null;
  };
  const readJSON = (key, fallback) => {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  };
  const readList = (key) => {
    const v = readJSON(key, []);
    return Array.isArray(v) ? v : [];
  };

                                                                                                                                                       
  const store = (key, fallback) => {
    const clone = () => JSON.parse(JSON.stringify(fallback));
    const scopedKey = () => {
      const u = user();
      return u ? `${key}.${u.id}` : null;
    };
    return {
      get() {
        const scoped = scopedKey();
        if (!scoped) return clone();
        const own = readJSON(scoped, null);
        if (own !== null) return own;
        const legacy = readJSON(key, null);
        if (legacy === null) return clone();
        try {
          localStorage.setItem(scoped, JSON.stringify(legacy));
          localStorage.removeItem(key);
        } catch {}
        return legacy;
      },
      set(v) {
        const scoped = scopedKey();
        if (!scoped) return false;
        try {
          const serialized = JSON.stringify(v);
          localStorage.setItem(scoped, serialized);
          window.AeraSync?.save(scoped, serialized);
          return true;
        } catch {
          return false;
        }
      },
    };
  };
  const goalStore = store("aera.goals.v1", []);
  const commStore = store("aera.community.v1", COMM_DEFAULT);

                                        
                                                                                                           
  const valid = (r) =>
    r && T.options[r.category] && /^\d{4}-\d{2}-\d{2}$/.test(r.date) && Number(r.quantity) > 0 && Number.isFinite(Number(r.emissions)) && Number(r.emissions) >= 0;
  const rows = () => T.read().filter(valid).map((r) => ({ ...r, emissions: Number(r.emissions) }));
  const inRange = (rs, a, b) => rs.filter((r) => r.date >= a && r.date <= b);
  const sum = (rs) => rs.reduce((s, r) => s + r.emissions, 0);
  const byCat = (rs) => T.categories.map((c) => ({ cat: c, kg: sum(rs.filter((r) => r.category === c)) }));
  const daysOf = (rs) => [...new Set(rs.map((r) => r.date))].sort();
  const user = () => {
    try {
      const id = sessionStorage.getItem("aera_session") || localStorage.getItem("aera_session");
      const all = JSON.parse(localStorage.getItem("aera_users") || "{}");
      const list = Object.values(all);
      return (id && all[id]) || (id === "1" && list.length === 1 ? list[0] : null);
    } catch {
      return null;
    }
  };
  try {
    if (user()?.role === "admin") {
      remoteMemberUsers = JSON.parse(localStorage.getItem("aera.admin.remote-users.v1") || "null");
      remoteMemberData = JSON.parse(localStorage.getItem("aera.admin.remote-data.v1") || "null");
    }
  } catch {}
  const checkinDates = () => [];

                                   
                                                                                                             
                                                                                                                     
  function evalGoal(g, rs = rows(), now = today()) {
    const total = diff(g.start, g.end) + 1;
    const started = now >= g.start;
    const ended = now > g.end;
    const inWin = started ? inRange(rs, g.start, ended ? g.end : now) : [];
    const current = sum(inWin);
    const loggedDays = daysOf(inWin).length;
    const elapsed = started ? Math.min(total, diff(g.start, now) + 1) : 0;
    const minDays = Math.min(3, Math.max(1, Math.ceil(total * 0.25)));
    const verified = loggedDays >= minDays;                                                      
    const projected = elapsed ? (current * total) / elapsed : 0;
    const basis = ended ? current : projected;
    const progress = started && verified ? ((g.baseline - basis) / (g.baseline - g.target)) * 100 : null;
    let status, tone;
    if (!started) [status, tone] = ["Upcoming", "mute"];
    else if (!verified) [status, tone] = [ended ? "Not enough data" : "Needs more data", "mute"];
    else if (ended) [status, tone] = progress >= 100 ? ["Achieved", ""] : ["Missed", "bad"];
    else if (progress >= 60) [status, tone] = ["On track", ""];
    else if (progress >= 0) [status, tone] = ["Needs a push", "warn"];
    else [status, tone] = ["Behind", "bad"];
    return {
      goal: g, total, elapsed, current, projected, basis, loggedDays, minDays, verified, started, ended, progress, status, tone,
      shown: progress == null ? null : Math.min(100, twoDecimal(progress)),
      increase: verified && basis > g.baseline ? ((basis - g.baseline) / g.baseline) * 100 : 0,
      remaining: verified ? Math.max(0, basis - g.target) : Math.max(0, g.baseline - g.target),
      daysLeft: ended ? 0 : Math.max(0, diff(now, g.end)),
    };
  }

                                     
                                                       
  function streaks(rs = rows(), now = today()) {
    const set = new Set([...daysOf(rs), ...checkinDates()]);
    const dates = [...set].sort();
    let run = 0, longest = 0, prev = null;
    const hits = {};                                            
    for (const d of dates) {
      run = prev && diff(prev, d) === 1 ? run + 1 : 1;
      longest = Math.max(longest, run);
      for (const n of [7, 30]) if (run === n && !hits[n]) hits[n] = d;
      prev = d;
    }
    let current = 0;
    for (let d = set.has(now) ? now : addDays(now, -1); set.has(d); d = addDays(d, -1)) current++;
    const WEEK_MIN = 3;                                             
    const wk = {};
    dates.forEach((d) => (wk[monday(d)] = (wk[monday(d)] || 0) + 1));
    const good = Object.keys(wk).filter((w) => wk[w] >= WEEK_MIN).sort();
    let wLongest = 0, wRun = 0;
    good.forEach((w, i) => {
      wRun = i && diff(good[i - 1], w) === 7 ? wRun + 1 : 1;
      wLongest = Math.max(wLongest, wRun);
    });
    let wCurrent = 0;
    for (let w = (wk[monday(now)] || 0) >= WEEK_MIN ? monday(now) : addDays(monday(now), -7); (wk[w] || 0) >= WEEK_MIN; w = addDays(w, -7)) wCurrent++;
    return { set, dates, current, longest, hits, activeToday: set.has(now), weekly: { current: wCurrent, longest: wLongest, min: WEEK_MIN }, byWeek: wk };
  }

                                          
  function achievements(rs = rows(), now = today()) {
    const s = streaks(rs, now);
    const goalsDone = goalStore.get().map((g) => evalGoal(g, rs, now)).filter((e) => e.status === "Achieved").map((e) => e.goal.end).sort();
    const rec = Object.entries(commStore.get().joined).filter(([, r]) => r.completedAt);
    const first = daysOf(rs)[0] || null;
    const base = [
      { id: "first-log", icon: "🌱", title: "First step", desc: "Log your first activity.", earnedOn: first },
      { id: "streak-7", icon: "🔥", title: "7-day streak", desc: "Log on 7 days in a row.", earnedOn: s.hits[7] || null },
      { id: "streak-30", icon: "🏆", title: "30-day streak", desc: "Log on 30 days in a row.", earnedOn: s.hits[30] || null },
      { id: "goal-1", icon: "🎯", title: "Goal achieved", desc: "Reach a verified reduction goal.", earnedOn: goalsDone[0] || null },
      { id: "challenge-1", icon: "🏅", title: "Challenge finisher", desc: "Complete a community challenge.", earnedOn: rec.map(([, r]) => r.completedAt).sort()[0] || null },
    ];
    const extra = rec.map(([id, r]) => ({ id: "ch:" + id, icon: r.badge?.icon || "🏅", title: r.badge?.title || "Challenge badge", desc: "Completed " + (r.title || "a challenge"), earnedOn: r.completedAt }));
    return [...base, ...extra];
  }

                                                       
  const members = () => {
    if (user()?.role === "admin" && Array.isArray(remoteMemberUsers)) return remoteMemberUsers.filter((u) => u?.role !== "admin");
    return Object.entries(readJSON("aera_users", {}))
      .map(([id, u]) => ({ ...u, id: u.id || id }))
      .filter((u) => u.role !== "admin");
  };

  const memberData = (id) => {
    const synced = user()?.role === "admin" && remoteMemberData !== null ? (remoteMemberData[id] || {}) : null;
    if (synced) {
      const readSynced = (name, fallback) => synced[`aera.${name}.v1.${id}`] ?? fallback;
      const rows = readSynced("activities", []);
      const goals = readSynced("goals", []);
      const comm = readSynced("community", {});
      return {
        rows: (Array.isArray(rows) ? rows : []).filter(valid).map((r) => ({ ...r, emissions: Number(r.emissions) })),
        goals: Array.isArray(goals) ? goals : [],
        comm: { ...COMM_DEFAULT, ...(comm || {}), privacy: { ...COMM_DEFAULT.privacy, ...(comm?.privacy || {}) } },
      };
    }
    const comm = readJSON(`aera.community.v1.${id}`, {});
    return {
      rows: readList(`aera.activities.v1.${id}`).filter(valid).map((r) => ({ ...r, emissions: Number(r.emissions) })),
      goals: readList(`aera.goals.v1.${id}`),
      comm: { ...COMM_DEFAULT, ...comm, privacy: { ...COMM_DEFAULT.privacy, ...comm.privacy } },
    };
  };

  function points(rs, goals, comm, now = today()) {
    const events = [];
    Object.values(comm.joined || {}).forEach((r) => {
      if (r?.completedAt) events.push({ date: r.completedAt, pts: r.points || 0, why: `Challenge: ${r.title}` });
    });
    goals.forEach((g) => {
      if (evalGoal(g, rs, now).status === "Achieved") events.push({ date: g.end, pts: 100, why: `Goal achieved: ${g.name}` });
    });
    [...new Set(rs.map((r) => r.date.slice(0, 7)))].sort().forEach((m) => {
      const [y, mo] = m.split("-").map(Number);
      const [a, b] = monthRange(y, mo);
      const cur = inRange(rs, a, b);
      const days = daysOf(cur);
      events.push({
        date: days[days.length - 1],
        pts: Math.min(60, days.length * 2),
        why: `Logging consistency, ${days.length} day${days.length === 1 ? "" : "s"} in ${m}`,
      });
      const pd = new Date(y, mo - 2, 1);
      const [pa, pb] = monthRange(pd.getFullYear(), pd.getMonth() + 1);
      const prev = inRange(rs, pa, pb);
      if (b < now && days.length >= 3 && daysOf(prev).length >= 3) {
        const pct = ((sum(prev) - sum(cur)) / sum(prev)) * 100;
        if (pct > 0) events.push({ date: b, pts: Math.min(50, Math.floor(pct)), why: `Footprint ${Math.floor(pct)}% lower than the month before (${m})` });
      }
    });
    const mk = now.slice(0, 7);
    return {
      events,
      all: events.reduce((t, e) => t + e.pts, 0),
      month: events.filter((e) => e.date.slice(0, 7) === mk).reduce((t, e) => t + e.pts, 0),
    };
  }

  function memberStats(account, now = today()) {
    const { rows: rs, goals, comm } = memberData(account.id);
    return {
      account,
      comm,
      rows: rs,
      activities: rs.length,
      kg: sum(rs),
      monthKg: sum(rs.filter((r) => r.date.startsWith(now.slice(0, 7)))),
      lastActive: daysOf(rs).pop() || null,
      points: points(rs, goals, comm, now),
    };
  }

                                                                              
                                                                                                       
  const TONES = {
    Transportation: ["#cfe5d6", "#31694e"],
    "Energy Conservation": ["#f6e7b4", "#9a7a22"],
    "Food and Nutrition": ["#dcebc8", "#5f8f49"],
    "Sustainable Shopping": ["#f0e1c8", "#a07c4b"],
    "Waste Management": ["#d6e6dc", "#437a66"],
    "Climate Basics": ["#d3e7ee", "#3a7488"],
    "Sustainable Living": ["#e0ecd2", "#46784a"],
  };
  const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const art = (cat, id = "", big = false, image = "") => {
    const [bg, fg] = TONES[cat] || TONES["Climate Basics"];
    if (image) return `<div class="x-art${big ? " big" : ""}"><img src="${esc(image)}" alt="" loading="lazy" style="width:100%;height:100%;object-fit:cover" /></div>`;
    const h = hash(id || cat), a = 14 + (h % 18), b = 150 + (h % 40);
    return `<div class="x-art${big ? " big" : ""}" style="background:linear-gradient(180deg,${bg},#fbf6e3)"><svg class="s" viewBox="0 0 400 240" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <circle cx="${90 + (h % 120)}" cy="${60 + (h % 30)}" r="34" fill="#f4cf7a" opacity=".85"/>
      <path d="M0 ${b - 20}C90 ${b - 20 - a} 170 ${b - 20 + a} 260 ${b - 30}S380 ${b - 10} 400 ${b - 25}V240H0Z" fill="${fg}" opacity=".35"/>
      <path d="M0 ${b + 20}C110 ${b + 20 + a} 200 ${b - a} 300 ${b + 10}S390 ${b + 20} 400 ${b + 10}V240H0Z" fill="${fg}" opacity=".6"/>
      <path d="M0 ${b + 55}C100 ${b + 35} 220 ${b + 70} 400 ${b + 45}V240H0Z" fill="${fg}"/></svg></div>`;
  };

  const toast = (msg) => {
    const t = Object.assign(document.createElement("div"), { className: "x-toast", textContent: msg, role: "status" });
    document.body.append(t);
    setTimeout(() => t.remove(), 4200);
  };
  const subnav = (label, items, current) =>
    `<nav class="tracker-nav" aria-label="${label} navigation"><div class="tracker-nav-inner"><span class="tracker-label"><span class="tracker-dot" aria-hidden="true"></span>${label.toUpperCase()}</span>${items
      .map(([href, id, name, d]) => `<a href="${href}" data-page="${id}"${id === current ? ' aria-current="page"' : ""}><svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg><span>${name}</span></a>`)
      .join("")}</div></nav>`;

  return { T, COMM_DEFAULT, members, memberData, memberStats, setRemoteMemberSnapshot, pad, ymd, parse, addDays, diff, today, fmtDate, monday, monthRange, kg, twoDecimal, esc, clamp, store, goalStore, commStore, valid, rows, inRange, sum, byCat, daysOf, user, checkinDates, evalGoal, streaks, achievements, art, TONES, toast, subnav };
})();
