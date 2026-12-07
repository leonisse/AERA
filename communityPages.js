                                                                                                  
(() => {
  const C = Core;
  const isAdmin = C.user()?.role === "admin";
  const { esc, fmtDate, addDays, diff, today, monday, parse, subnav, toast, clamp, commStore } = C;
  const page = document.body.dataset.page;
  const app = document.getElementById("app");
  document.getElementById("subnav").innerHTML = subnav(
    "Community",
    [
      [
        "leaderboard.html",
        "leaderboard",
        "Leaderboard",
        '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4v1a4 4 0 0 0 4 4M16 6h4v1a4 4 0 0 1-4 4M12 13v4M8 21h8M10 17h4"/>',
      ],
      [
        "challenges.html",
        "challenges",
        "Challenges",
        '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
      ],
    ],
    page === "challenge" ? "challenges" : page,
  );

                                                      
  const CUSTOM_CH_KEY = "aera.community.challenges.v1";

  const readCustomChallenges = () => {
    try {
      const raw = JSON.parse(localStorage.getItem(CUSTOM_CH_KEY) || "[]");
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  };

  const saveCustomChallenges = (list) => {
    try {
      localStorage.setItem(CUSTOM_CH_KEY, JSON.stringify(list));
    } catch {}
    if (!isAdmin) return;
    const token = sessionStorage.getItem("aera_admin_token") || localStorage.getItem("aera_admin_token");
    fetch("/api/community/challenges", {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token || ""}` },
      body: JSON.stringify({ challenges: list }),
    }).then(async (response) => {
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        toast(data.error || "The challenge was saved on this device but could not be synchronized.");
      }
    }).catch(() => toast("The challenge was saved on this device but could not be synchronized."));
  };
  let remoteParticipantCounts = null;
  let remoteParticipation = null;

  const syncCustomChallenges = async () => {
    try {
      const token = isAdmin
        ? sessionStorage.getItem("aera_admin_token") || localStorage.getItem("aera_admin_token")
        : sessionStorage.getItem("aera_user_token") || localStorage.getItem("aera_user_token");
      const response = await fetch("/api/community/challenges", { headers: { Authorization: `Bearer ${token || ""}` }, cache: "no-store" });
      if (!response.ok) return;
      const payload = await response.json();
      const remote = payload.challenges || [];
      const nextCounts = payload.participants && typeof payload.participants === "object" ? payload.participants : {};
      const nextParticipation = payload.participation && typeof payload.participation === "object" ? payload.participation : {};
      const countsChanged = JSON.stringify(remoteParticipantCounts) !== JSON.stringify(nextCounts) || JSON.stringify(remoteParticipation) !== JSON.stringify(nextParticipation);
      remoteParticipantCounts = nextCounts;
      remoteParticipation = nextParticipation;
      if (countsChanged) window.dispatchEvent(new CustomEvent("aera:participant-counts-updated"));
      const local = readCustomChallenges();
      if (JSON.stringify(local) !== JSON.stringify(remote)) {
        try { localStorage.setItem(CUSTOM_CH_KEY, JSON.stringify(remote)); } catch {}
        if (document.readyState !== "loading") setTimeout(() => location.reload(), 350);
      }
    } catch {}
  };
  syncCustomChallenges();
  setInterval(() => { if (document.visibilityState === "visible") syncCustomChallenges(); }, 30000);

  const normalizeProvince = (c) =>
    String(c || "")
      .split(",")[0]
      .trim()
      .toLowerCase();

  const normalizeCountry = (c) =>
    String(c || "")
      .trim()
      .toLowerCase();

  const scopeBadgeLabel = (ch) => {
    if (ch.scope === "local") return `Local · ${aeraProfileProvince(ch) || "Province"}, ${ch.country || "Country"}`;
    if (ch.scope === "national") return `National · ${ch.country || "Country"}`;
    return "Global";
  };

  const isChallengeVisibleToUser = (ch, user) => {
    if (!ch.scope || ch.scope === "global") return true;
    const uCountry = normalizeCountry(user?.country || "Philippines");
    const uProvince = normalizeProvince(aeraProfileProvince(user));
    if (ch.scope === "national") {
      return normalizeCountry(ch.country || "Philippines") === uCountry;
    }
    if (ch.scope === "local") {
      return normalizeCountry(ch.country || "") === uCountry && !!uProvince && normalizeProvince(aeraProfileProvince(ch)) === uProvince;
    }
    return true;
  };

  const countParticipants = (instanceId, defId) => {
    const localCount = C.members().filter((acc) => {
      const { joined } = C.memberData(acc.id).comm;
      return joined[instanceId] || Object.values(joined).some((r) => r?.defId === defId);
    }).length;
    return remoteParticipantCounts ? Number(remoteParticipantCounts[defId] || 0) : localCount;
  };
  const participationFor = (defId) => remoteParticipation?.[defId] || null;

                                                   
  const MEAT = [
    "High-Impact Meat (Beef)",
    "Medium-Impact Meat (Pork)",
    "Low-Impact Meat (Chicken)",
  ];
  const BUILTIN_DEFS = [];

  const hydrateCustomDef = (raw) => {
    const storedType = typeof raw.type === "string" ? raw.type : "activity_days";
    const rawType = storedType === "checkin" ? "activity_days" : storedType || "activity_days";
    const avoidPreset = rawType === "avoid_plastic"
      ? { category: "Waste", type: "Plastic" }
      : rawType === "avoid_car"
        ? { category: "Transportation", type: "Car" }
        : null;
    const avoidCategory = avoidPreset?.category || raw.avoidCategory || "";
    const avoidType = avoidPreset?.type || raw.avoidType || "";
    const type = rawType.startsWith("avoid_") ? "avoid_days" : rawType;
    const match =
      type === "activity_days"
        ? () => true
        : type === "transport_days"
        ? (r) => r.category === "Transportation"
        : type === "waste_days"
          ? (r) => r.category === "Waste" && r.type !== "Mixed/General Waste"
          : type === "energy_days"
            ? (r) => r.category === "Energy"
            : null;
    const evalType = type === "meatfree" ? "meatfree" : type === "reduction" ? "reduction" : "days";

    return {
      ...raw,
      type: type === "avoid_days" ? "avoid_days" : evalType,
      avoidCategory,
      avoidType,
      forbiddenMatch: (r) => r.category === avoidCategory && (!avoidType || r.type === avoidType),
      match,
      win: () => [raw.start, raw.end],
    };
  };

  const allDefs = () => [...readCustomChallenges().map(hydrateCustomDef), ...BUILTIN_DEFS];
  const defOf = (id) => allDefs().find((d) => d.id === id);
  const current = (def, now) => {
    const [start, end] = def.win(now);
    return { id: `${def.id}:${start}`, start, end };
  };
  const statusOf = (i, now) => (now < i.start ? "Upcoming" : now > i.end ? "Ended" : "Active");

                                               
  function evalCh(def, ins, rec, rs, now) {
    const started = now >= ins.start,
      ended = now > ins.end,
      upto = now < ins.end ? now : ins.end;
    const from = rec && rec.joinedAt > ins.start ? rec.joinedAt : ins.start;
    const win = started && upto >= from ? C.inRange(rs, from, upto) : [];
    let value = 0,
      note = "";
    if (def.type === "days") {
      value = new Set(win.filter(def.match).map((r) => r.date)).size;
    } else if (def.type === "avoid_days") {
      const loggedDates = new Set(win.map((r) => r.date));
      const avoidedDates = new Set(win.filter(def.forbiddenMatch).map((r) => r.date));
      value = [...loggedDates].filter((date) => !avoidedDates.has(date)).length;
    } else if (def.type === "meatfree") {
      const by = {};
      win.filter((r) => r.category === "Food").forEach((r) => (by[r.date] ||= []).push(r));
      value = Object.values(by).filter((l) => !l.some((r) => MEAT.includes(r.type))).length;
    } else {
      const pd = parse(addDays(ins.start, -1)),
        [pa, pb] = C.monthRange(pd.getFullYear(), pd.getMonth() + 1);
      const prev = C.sum(C.inRange(rs, pa, pb).filter((r) => r.category === "Energy"));
      const cur = win.filter((r) => r.category === "Energy"),
        logged = C.daysOf(cur).length;
      if (!rec) {
        value = null;
        note = "Join to start tracking.";
      } else if (prev <= 0) {
        value = null;
        note = "Needs last month's Energy data. Log your kWh in the Tracker.";
      } else if (logged < 3) {
        value = null;
        note = `Log electricity on at least 3 different days (${logged} so far).`;
      } else {
        value = (1 - C.sum(cur) / (diff(from, upto) + 1) / (prev / (diff(pa, pb) + 1))) * 100;
      }
    }
    const pct = value == null ? 0 : clamp((value / def.target) * 100, 0, 100);
    const done =
      def.type === "reduction"
        ? ended && value != null && value >= def.target
        : value >= def.target;
    return {
      value,
      pct,
      done,
      started,
      ended,
      note,
      text:
        def.type === "reduction"
          ? value == null
            ? "—"
            : `${(Math.round(value * 100) / 100).toFixed(2)}% lower (target ${def.target}%)`
          : def.type === "avoid_days"
            ? `${value} of ${def.target} activity days without the selected activity`
            : `${value} of ${def.target} verified activity days`,
    };
  }

  function sync(now = today()) {
    const st = commStore.get(),
      rs = C.rows(),
      won = [];
    let changed = false;
    for (const [id, rec] of Object.entries(st.joined)) {
      const def = defOf(rec.defId);
      if (!def) continue;
      const ev = evalCh(def, { id, start: rec.start, end: rec.end }, rec, rs, now);
      const requiresActivityVerification = rec.defId === "plastic-free-week" || readCustomChallenges().some((raw) => raw.id === rec.defId && raw.type === "checkin");
      if (rec.completedAt) {
        if (requiresActivityVerification && (!Number.isFinite(Number(rec.verifiedActivityDays)) || Number(rec.verifiedActivityDays) < def.target)) {
          if (ev.done) rec.verifiedActivityDays = ev.value;
          else {
            delete rec.completedAt;
            delete rec.points;
            delete rec.badge;
            changed = true;
            continue;
          }
          changed = true;
        }
        continue;
      }
      if (ev.done) {
        Object.assign(rec, {
          completedAt: now,
          points: def.points,
          badge: def.badge,
          title: def.title,
          verifiedActivityDays: ev.value,
        });
        changed = true;
        won.push(def);
      }
    }
    if (changed) commStore.set(st);
    if (won.length) {
      won.forEach((d) =>
        toast(`Challenge complete: ${d.title}. +${d.points} points and the ${d.badge.title} badge!`),
      );
    }
  }

  function paceChange(now = today()) {
    const rs = C.rows(),
      d = parse(now),
      [a, b] = C.monthRange(d.getFullYear(), d.getMonth() + 1),
      pd = new Date(d.getFullYear(), d.getMonth() - 1, 1);
    const [pa, pb] = C.monthRange(pd.getFullYear(), pd.getMonth() + 1),
      cur = C.inRange(rs, a, now),
      prev = C.inRange(rs, pa, pb);
    if (C.daysOf(cur).length < 3 || C.daysOf(prev).length < 3 || C.sum(prev) <= 0) return null;
    return (1 - ((C.sum(cur) / (diff(a, now) + 1)) * (diff(a, b) + 1)) / C.sum(prev)) * 100;
  }

  const chip = (s) =>
    `<span class="x-chip ${s === "Upcoming" ? "warn" : s === "Ended" ? "mute" : ""}">${s}</span>`;
  const initials = (n) =>
    n
      .split(/\s+/)
      .map((w) => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();

                                                               
  if (page === "leaderboard") {
    document.title = "Leaderboard | AERA";
    sync();

    const viewer = C.user();
    const $ = (id) => document.getElementById(id);
    let communityMembers = null;
    let scope = "global",
      period = "month",
      adminScope = "global",
      adminCountry = AERA_CITIES_BY_COUNTRY[viewer?.country] ? viewer.country : "Philippines",
      adminProvince = "";
    const viewerCountryLabel = String(viewer?.country || "Philippines");
    const viewerProvince = aeraProfileProvince(viewer);
    const viewerProvinceLabel = String(viewerProvince || "Set province in Profile");

    app.innerHTML = `<p class="eyebrow">Community / ${isAdmin ? "Ranking" : "Leaderboard"}</p>
      <div class="x-head">
        <div>
          <h1>${isAdmin ? "Community ranking" : "Rise together."}</h1>
          <p class="subtitle">${
            isAdmin
              ? "Every member is listed by name, including members who chose to stay off the public board. Ranked by Impact Points."
              : "Ranked by Impact Points from verified actions: completed challenges, achieved goals, steady logging and month-over-month reductions. Never by who has the lowest total, because households and transport options differ."
          }</p>
        </div>
        <div class="x-filter-row leaderboard-controls">
          ${isAdmin ? `<div class="x-filter-row leaderboard-dropdowns" id="adminFilters">
            <div class="field x-filter-field x-scope-size"><label for="adminScope">Scope</label><select id="adminScope"><option value="global">Global</option><option value="national">National</option><option value="local">Local</option></select></div>
            <div class="field x-filter-field x-location-size" id="adminCountryWrap"><label for="adminCountry">Country</label><select id="adminCountry"></select></div>
            <div class="field x-filter-field x-location-size" id="adminProvinceWrap"><label for="adminProvince">Province</label><select id="adminProvince"></select></div>
          </div>` : `<div class="x-filter-row leaderboard-dropdowns"><div class="field x-filter-field x-profile-scope-size"><label for="scopeSelect">Scope</label><select id="scopeSelect"><option value="global">Global</option><option value="national">National · ${esc(viewerCountryLabel)}</option><option value="local" ${viewerProvince ? "" : "disabled"}>Local · ${esc(viewerProvinceLabel)}</option></select></div></div>`}
          <div class="x-seg leaderboard-period" id="period"></div>
        </div>
      </div>
      <div class="x-stats" id="stats"></div>
      <div class="x-two">
        <section class="card">
          <h2 style="margin:0 0 6px" id="bt"></h2>
          <ol class="x-board" id="board"></ol>
        </section>
        <aside id="side"></aside>
      </div>`;

    const buildEntries = (privacy, earned) => {
      const useServerMembers = !isAdmin && Array.isArray(communityMembers);
      const accounts = isAdmin ? C.members() : useServerMembers ? communityMembers : viewer ? [viewer] : [];
      return accounts.flatMap((acc) => {
        const stats = useServerMembers ? null : C.memberStats(acc);
        const you = useServerMembers ? acc.you === true : acc.id === viewer?.id;
        const hidden = useServerMembers ? acc.hidden === true : stats.comm.privacy.show === false;
        if (hidden && !you && !isAdmin) return [];
        const showBadges = you ? privacy.badges !== false : isAdmin ? stats.comm.privacy.badges !== false : acc.badgesVisible !== false;
        return [
          {
            id: acc.id,
            you,
            hidden,
            name: you ? (viewer?.name || "You").trim() : isAdmin ? (acc.name || "").trim() || "Member" : "",
            province: aeraProfileProvince(acc) || "Local",
            country: acc.country || "Philippines",
            pts: useServerMembers ? Number(acc.points?.[period] || 0) : period === "month" ? stats.points.month : stats.points.all,
            red: you ? paceChange() : null,
            badges: !showBadges ? "" : you ? earned.slice(0, 3).map((b) => b.icon).join("") : "🌱",
          },
        ];
      });
    };

    const pointsCard = (extra = "") => `<section class="card">
          <h2 style="margin:0 0 8px">How points work</h2>
          <ul class="x-refs" style="color:var(--ink)">
            <li>Completed challenge: its reward points</li>
            <li>Verified goal achieved: 100</li>
            <li>Logging: 2 per active day, up to 60 a month</li>
            <li>Footprint lower than last month: 1 per % (up to 50), once the month ends</li>
          </ul>${extra}
        </section>`;

    const draw = () => {
      const privacy = commStore.get().privacy;
      const earned = isAdmin ? [] : C.achievements().filter((a) => a.earnedOn);
      const myCountry = normalizeCountry(viewer?.country || "Philippines");
      const myProvince = normalizeProvince(viewerProvince);
      const entries = buildEntries(privacy, earned);

      const filtered = entries.filter((item) => {
        if (isAdmin) {
          if (adminScope === "global") return true;
          if (normalizeCountry(item.country) !== normalizeCountry(adminCountry)) return false;
          return adminScope !== "local" || (adminProvince && normalizeProvince(item.province) === normalizeProvince(adminProvince));
        }
        if (scope === "global") return true;
        if (scope === "national") return normalizeCountry(item.country) === myCountry;
        return myProvince
          ? normalizeCountry(item.country) === myCountry && normalizeProvince(item.province) === myProvince
          : item.you;
      });
      const ranked = [...filtered].sort((a, b) => b.pts - a.pts);
      const mine = ranked.find((r) => r.you);
      const myRank = mine ? ranked.indexOf(mine) + 1 : 0;
      const shown = ranked.filter((r) => !(r.you && r.hidden));
      const myPoints = viewer ? C.memberStats(viewer).points : { events: [] };
      const scopeLabel = scope === "national" ? `National · ${viewerCountryLabel}` : scope === "local" ? `Local · ${viewerProvinceLabel}` : "Global";
      const adminScopeLabel = adminScope === "local" ? `Local · ${adminProvince || "Choose a province"}, ${adminCountry}` : adminScope === "national" ? `National · ${adminCountry}` : "Global";
      const periodLabel = period === "month" ? "this month" : "all time";

      if (isAdmin) {
        const countrySelect = $("adminCountry");
        const provinceSelect = $("adminProvince");
        const countries = typeof AERA_COUNTRIES !== "undefined" ? AERA_COUNTRIES : Object.keys(AERA_CITIES_BY_COUNTRY).sort((a, b) => a.localeCompare(b));
        countrySelect.innerHTML = countries.map((country) => `<option value="${esc(country)}" ${country === adminCountry ? "selected" : ""}>${esc(country)}</option>`).join("");
        const provinces = [...(AERA_PROVINCES_BY_COUNTRY[adminCountry] || [])].sort((a, b) => a.localeCompare(b));
        provinceSelect.innerHTML = `<option value="">Select province</option>` + provinces.map((province) => `<option value="${esc(province)}" ${province === adminProvince ? "selected" : ""}>${esc(province)}</option>`).join("");
        $("adminScope").value = adminScope;
        $("adminCountryWrap").hidden = adminScope === "global";
        $("adminProvinceWrap").hidden = adminScope !== "local";
      }
      $("period").innerHTML = [
        ["month", "This month"],
        ["all", "All time"],
      ]
        .map(([k, l]) => `<button type="button" data-p="${k}" aria-pressed="${period === k}">${l}</button>`)
        .join("");

      if (isAdmin) {
        const top = ranked[0];
        $("stats").innerHTML = `<div class="card x-stat hl">
          <small>Members ranked</small>
          <b>${ranked.length}</b>
          <span>${ranked.filter((r) => r.hidden).length} hidden from the public board</span>
        </div>
        <div class="card x-stat">
          <small>Impact Points · ${periodLabel}</small>
          <b>${ranked.reduce((total, r) => total + r.pts, 0)}</b>
          <span>${esc(adminScopeLabel)}</span>
        </div>
        <div class="card x-stat">
          <small>Top member</small>
          <b style="font-size:22px">${top ? esc(top.name) : "—"}</b>
          <span>${top ? `${top.pts} pts` : "No members yet"}</span>
        </div>`;
        $("bt").textContent = `${adminScopeLabel} · ${period === "month" ? "Monthly" : "All-time"} ranking`;
      } else {
        $("stats").innerHTML = `<div class="card x-stat hl">
          <small>Your ${scopeLabel.toLowerCase()} rank${mine?.hidden ? " (private)" : ""}</small>
          <b>${myRank > 0 ? `#${myRank}` : "—"}</b>
          <span>of ${ranked.length} ${scopeLabel.toLowerCase()} account${ranked.length === 1 ? "" : "s"}</span>
        </div>
        <div class="card x-stat">
          <small>Impact Points · ${periodLabel}</small>
          <b>${mine ? mine.pts : 0}</b>
          <span>${myPoints.events.length} scoring event${myPoints.events.length === 1 ? "" : "s"}</span>
        </div>
        <div class="card x-stat">
          <small>Badges earned</small>
          <b>${earned.length}</b>
          <span>${earned.slice(0, 5).map((b) => b.icon).join(" ") || "Earn your first badge"}</span>
        </div>
        <div class="card x-stat">
          <small>Ranking scope</small>
          <b>${scopeLabel}</b>
          <span>${scope === "local" ? viewerProvinceLabel : scope === "national" ? viewerCountryLabel : "All accounts"}</span>
        </div>`;
        $("bt").textContent = `${scopeLabel} · ${period === "month" ? "Monthly" : "All-time"} ranking`;
      }

      $("board").innerHTML = shown.length
        ? shown
            .map((r, i) => {
              const displayName = isAdmin ? r.name : r.you ? (r.name || "Member") : `Anonymous #${i + 1}`;
              const displayScope = isAdmin ? adminScope : scope;
              const locMeta =
                displayScope === "local"
                  ? r.province
                  : displayScope === "national"
                    ? r.province || r.country
                    : [r.province, r.country].filter(Boolean).join(", ");
              const trend =
                r.you && r.red != null
                  ? ` · <span class="${r.red >= 0 ? "x-up" : "x-down"}">${r.red >= 0 ? "↓" : "↑"}${C.twoDecimal(Math.abs(r.red)).toFixed(2)}% vs last month</span>`
                  : "";
              return `<li class="${r.you ? "you" : ""}">
                <span class="rk">${i + 1}</span>
                <div class="x-who">
                  <span class="x-av">${esc(r.you || isAdmin ? initials(displayName) : "AN")}</span>
                  <div>
                    <b>${esc(displayName)}${r.you ? " (you)" : ""}</b>
                    <span>${esc(locMeta)}${trend}</span>
                  </div>
                </div>
                <span class="x-pts">${r.pts}<small> pts</small></span>
                <span class="x-badges hide-s">${isAdmin && r.hidden ? '<span class="x-chip mute">Private</span>' : r.badges}</span>
              </li>`;
            })
            .join("")
        : `<li style="display:block">
            <div class="x-empty" style="border:0">${
              !isAdmin && scope === "local" && !myProvince
                ? "Add your province in Profile to compare with local accounts."
                : "No visible accounts in this ranking yet."
            }</div>
          </li>`;

      if (isAdmin) {
        $("side").innerHTML = `<section class="card" style="margin-bottom:18px">
          <h2 style="margin:0 0 4px">Admin view</h2>
          <p class="muted" style="margin:0 0 12px;font-size:13px">Members see each other as anonymous. You see every member by name, with a Private tag for anyone hidden from the public board.</p>
          <a class="btn s" href="admin.html">Back to dashboard</a>
        </section>${pointsCard()}`;
        return;
      }

      const events = [...myPoints.events].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10);
      $("side").innerHTML = `<section class="card" style="margin-bottom:18px">
          <h2 style="margin:0 0 4px">Privacy</h2>
          <p class="muted" style="margin:0 0 6px;font-size:13px">Other accounts appear anonymous. You see your name.</p>
          <label class="x-switch">
            <input type="checkbox" data-k="show" ${privacy.show !== false ? "checked" : ""}>
            <span>Show me on leaderboards<small>Otherwise you stay hidden from the board list.</small></span>
          </label>
          <label class="x-switch">
            <input type="checkbox" data-k="badges" ${privacy.badges !== false ? "checked" : ""}>
            <span>Show my badges<small>Visible next to your name when you are on the board.</small></span>
          </label>
          <label class="x-switch">
            <input type="checkbox" data-k="progress" ${privacy.progress !== false ? "checked" : ""}>
            <span>Show my challenge progress<small>Default for challenges you join.</small></span>
          </label>
        </section>${pointsCard(`
          <details style="margin-top:10px">
            <summary style="cursor:pointer;font-weight:600;font-size:14px">Your scoring events</summary>
            <ul class="x-refs">
              ${
                events.length
                  ? events.map((e) => `<li>${fmtDate(e.date, { month: "short", day: "numeric" })}: +${e.pts}, ${esc(e.why)}</li>`).join("")
                  : "<li>Nothing yet. Log activities or join a challenge.</li>"
              }
            </ul>
          </details>`)}`;
    };

    app.addEventListener("change", (e) => {
      if (!isAdmin && e.target.id === "scopeSelect") {
        if (["global", "national", "local"].includes(e.target.value)) {
          scope = e.target.value;
          draw();
        }
        return;
      }
      if (isAdmin && e.target.id === "adminScope") {
        const nextScope = e.target.value;
        if (["global", "national", "local"].includes(nextScope) && nextScope !== adminScope) {
          adminScope = nextScope;
          draw();
        }
        return;
      }
      if (isAdmin && e.target.id === "adminCountry") {
        adminCountry = e.target.value;
        adminProvince = "";
        draw();
        return;
      }
      if (isAdmin && e.target.id === "adminProvince") {
        adminProvince = e.target.value;
        draw();
        return;
      }
      const k = e.target.dataset.k;
      if (!k) return;
      const st = commStore.get();
      st.privacy[k] = e.target.checked;
      commStore.set(st);
      draw();
    });

    app.addEventListener("click", (e) => {
      const button = e.target.closest("button[data-p]");
      if (!button) return;
      period = button.dataset.p;
      draw();
    });

    if (!isAdmin) {
      const refreshPublicLeaderboard = async () => {
        const token = sessionStorage.getItem("aera_user_token") || localStorage.getItem("aera_user_token");
        try {
          const response = await fetch(`/api/community/leaderboard?today=${encodeURIComponent(today())}`, { headers: { Authorization: `Bearer ${token || ""}` }, cache: "no-store" });
          if (!response.ok) return;
          const data = await response.json();
          const next = Array.isArray(data.members) ? data.members : [];
          if (JSON.stringify(next) !== JSON.stringify(communityMembers)) { communityMembers = next; draw(); }
        } catch {}
      };
      refreshPublicLeaderboard();
      setInterval(refreshPublicLeaderboard, 30000);
    }

    draw();
  }

                                                                   
  if (page === "challenges") {
    document.title = "Challenges | AERA";
    sync();
    let now = today();
    let scopeFilter = "all";
    let adminChallengeTab = "active";
    const challengeCountries = typeof AERA_COUNTRIES !== "undefined" ? AERA_COUNTRIES : Object.keys(AERA_CITIES_BY_COUNTRY).sort((a, b) => a.localeCompare(b));
    let adminChallengeScope = "global";
    let adminChallengeCountry = challengeCountries.includes(String(C.user()?.country || "")) ? C.user().country : "Philippines";
    let adminChallengeProvince = "";
    const profileCountryLabel = String(C.user()?.country || "Philippines");
    const profileProvince = aeraProfileProvince(C.user());
    const profileProvinceLabel = String(profileProvince || "Set province in Profile");

    const matchesChallengeScope = (def, user) => {
      if (isAdmin) {
        if ((def.scope || "global") !== adminChallengeScope) return false;
        if (adminChallengeScope === "global") return true;
        if (normalizeCountry(def.country) !== normalizeCountry(adminChallengeCountry)) return false;
        return adminChallengeScope !== "local" || (adminChallengeProvince && normalizeProvince(aeraProfileProvince(def)) === normalizeProvince(adminChallengeProvince));
      }
      if (!isChallengeVisibleToUser(def, user)) return false;
      return scopeFilter === "all" || (def.scope || "global") === scopeFilter;
    };

    const renderPage = () => {
      now = today();
      const st = commStore.get();
      const u = C.user();

      const card = (def, ins) => {
        const rec = st.joined[ins.id];
        const status = statusOf(ins, now);
        const ev = rec ? evalCh(def, ins, rec, C.rows(), now) : null;
        const count = countParticipants(ins.id, def.id);
        const participation = participationFor(def.id);
        const adminCanEdit = isAdmin && Boolean(def.creatorId);
        return `<article class="x-card x-ch lift">
          <div class="x-row" style="justify-content:space-between">
            <span class="ico" aria-hidden="true">${def.icon}</span>
            <div class="x-row" style="gap:6px">
              <span class="x-scope-pill">${esc(scopeBadgeLabel(def))}</span>
              ${rec?.completedAt ? '<span class="x-chip">Completed ✓</span>' : chip(status)}
            </div>
          </div>
          <span class="x-tag">${esc(def.cat)}</span>
          <h3>${esc(def.title)}</h3>
          <p style="margin:0;font-size:14px;color:var(--muted)">${esc(def.desc)}</p>
          ${def.type === "avoid_days" ? `<p class="x-fine" style="margin:0">Condition: no ${esc(def.avoidCategory)}${def.avoidType ? ` · ${esc(def.avoidType)}` : ""} logged on activity days.</p>` : ""}
          <div class="x-facts">
            <div><small>Dates</small>${fmtDate(ins.start, { month: "short", day: "numeric" })} – ${fmtDate(ins.end, { month: "short", day: "numeric" })}</div>
            <div><small>Reward</small>${def.points} pts · ${def.badge.icon} ${esc(def.badge.title)}</div>
            ${isAdmin
              ? `<div><small>Participation</small>${participation ? `${participation.percent}% · ${participation.joined} of ${participation.eligible} users` : "Calculating…"}</div>`
              : `<div><small>Participants</small>${count} ${count === 1 ? "member" : "members"}</div><div><small>Your progress</small>${rec ? esc(ev.text) : "Not joined"}</div>`}
          </div>
          ${rec && !isAdmin ? `<div class="x-bar"><i style="width:${ev.pct}%"></i></div>` : ""}
          <div class="x-row" style="margin-top:auto;padding-top:6px">
            ${!rec && status !== "Ended" && !isAdmin ? `<button class="x-btn p sm" type="button" data-join="${esc(def.id)}">Join challenge</button>` : rec ? '<span class="x-fine" style="margin:0">Joined ✓</span>' : ""}
            ${adminCanEdit ? `<button class="x-btn sm" type="button" data-edit-challenge="${esc(def.id)}">Edit</button><button class="x-btn d sm" type="button" data-delete-challenge="${esc(def.id)}">Delete</button>` : ""}
          </div>
        </article>`;
      };

      const visibleDefs = allDefs().filter((d) => matchesChallengeScope(d, u));

      const insts = visibleDefs.map((d) => [d, current(d, now)]);
      const active = insts.filter(([, i]) => statusOf(i, now) === "Active" && (isAdmin || !st.joined[i.id]));
      const upcoming = insts.filter(([, i]) => statusOf(i, now) === "Upcoming" && (isAdmin || !st.joined[i.id]));
      const inactive = insts.filter(([, i]) => statusOf(i, now) === "Ended");
      const joinedEntries = Object.entries(st.joined)
        .map(([id, record]) => ({ id, record, def: defOf(record.defId), ins: { id, start: record.start, end: record.end } }))
        .filter((entry) => entry.def)
        .sort((a, b) => b.ins.end.localeCompare(a.ins.end));
      const joinedActive = joinedEntries.filter(({ ins }) => statusOf(ins, now) !== "Ended");
      const joinedExpired = joinedEntries.filter(({ ins }) => statusOf(ins, now) === "Ended");

      app.innerHTML = `<p class="eyebrow">Community / Challenges</p>
        <div class="x-head">
          <div>
            <h1>Take on a challenge.</h1>
            <p class="subtitle">Join community challenges and track your progress with members near you or around the world.</p>
          </div>
          ${isAdmin ? `<div class="leaderboard-controls challenge-admin-controls">
            <div class="leaderboard-dropdowns" id="challengeAdminFilters">
              <div class="field x-filter-field x-scope-size"><label for="challengeAdminScope">Scope</label><select id="challengeAdminScope"><option value="global">Global</option><option value="national">National</option><option value="local">Local</option></select></div>
              <div class="field x-filter-field x-location-size" id="challengeAdminCountryWrap"><label for="challengeAdminCountry">Country</label><select id="challengeAdminCountry"></select></div>
              <div class="field x-filter-field x-location-size" id="challengeAdminProvinceWrap"><label for="challengeAdminProvince">Province</label><select id="challengeAdminProvince"></select></div>
            </div>
            <button class="x-btn p" type="button" id="openCreateCh">+ Post a challenge</button>
          </div>` : `<div class="x-filter-row"><div class="field x-filter-field x-profile-scope-size"><label for="challengeUserScope">Scope</label><select id="challengeUserScope"><option value="all">All available</option><option value="global">Global</option><option value="national">National · ${esc(profileCountryLabel)}</option><option value="local" ${profileProvince ? "" : "disabled"}>Local · ${esc(profileProvinceLabel)}</option></select></div></div>`}
        </div>
        ${isAdmin
          ? `<div class="challenge-tabs" role="tablist" aria-label="Challenge status">
              <button type="button" role="tab" aria-selected="${adminChallengeTab === "active"}" data-challenge-tab="active">Active Challenges (${active.length + upcoming.length})</button>
              <button type="button" role="tab" aria-selected="${adminChallengeTab === "inactive"}" data-challenge-tab="inactive">Inactive/Past Challenges (${inactive.length})</button>
            </div>
            <section role="tabpanel" ${adminChallengeTab === "active" ? "" : "hidden"}>
              <h2 style="margin:0 0 14px">Active now</h2>
              <div class="x-grid wide" style="margin-bottom:28px">${active.map(([d, i]) => card(d, i)).join("") || '<div class="x-empty">No active challenges in this scope.</div>'}</div>
              <h2 style="margin:0 0 14px">Upcoming</h2>
              <div class="x-grid wide" style="margin-bottom:28px">${upcoming.map(([d, i]) => card(d, i)).join("") || '<div class="x-empty">Nothing scheduled yet.</div>'}</div>
            </section>
            <section role="tabpanel" ${adminChallengeTab === "inactive" ? "" : "hidden"}>
              <div class="x-grid wide">${inactive.map(([d, i]) => card(d, i)).join("") || '<div class="x-empty">No expired challenges in this scope.</div>'}</div>
            </section>`
          : `<h2 style="margin:0 0 14px">Available now</h2>
            <div class="x-grid wide" style="margin-bottom:28px">${active.map(([d, i]) => card(d, i)).join("") || '<div class="x-empty">No active challenges in this scope right now.</div>'}</div>
            <h2 style="margin:0 0 14px">Upcoming</h2>
            <div class="x-grid wide" style="margin-bottom:28px">${upcoming.map(([d, i]) => card(d, i)).join("") || '<div class="x-empty">Nothing scheduled yet.</div>'}</div>
            <h2 style="margin:0 0 14px">Active Joined Challenges</h2>
            <div class="x-grid wide" style="margin-bottom:28px">${joinedActive.map(({ def, ins }) => card(def, ins)).join("") || '<div class="x-empty">You have no active joined challenges.</div>'}</div>
            <h2 style="margin:0 0 14px">Expired Joined Challenges</h2>
            <div class="x-grid wide">${joinedExpired.map(({ def, ins }) => card(def, ins)).join("") || '<div class="x-empty">Your expired joined challenges will appear here.</div>'}</div>`}`;

      if (isAdmin) {
        const scopeSelect = document.getElementById("challengeAdminScope");
        const countryWrap = document.getElementById("challengeAdminCountryWrap");
        const provinceWrap = document.getElementById("challengeAdminProvinceWrap");
        const countrySelect = document.getElementById("challengeAdminCountry");
        const provinceSelect = document.getElementById("challengeAdminProvince");
        scopeSelect.value = adminChallengeScope;
        countrySelect.innerHTML = challengeCountries.map((country) => `<option value="${esc(country)}" ${country === adminChallengeCountry ? "selected" : ""}>${esc(country)}</option>`).join("");
        const provinces = [...(AERA_PROVINCES_BY_COUNTRY[adminChallengeCountry] || [])].sort((a, b) => a.localeCompare(b));
        provinceSelect.innerHTML = `<option value="">Select province</option>` + provinces.map((province) => `<option value="${esc(province)}" ${province === adminChallengeProvince ? "selected" : ""}>${esc(province)}</option>`).join("");
        countryWrap.hidden = adminChallengeScope === "global";
        provinceWrap.hidden = adminChallengeScope !== "local";
      } else {
        document.getElementById("challengeUserScope").value = scopeFilter;
      }
    };

                           
    const modal = document.createElement("div");
    modal.className = "ch-modal-backdrop";
    modal.setAttribute("aria-hidden", "true");
    modal.innerHTML = `
      <div class="ch-modal-dialog" role="dialog" aria-modal="true" aria-labelledby="chModalTitle">
        <div class="ch-modal-head">
          <div>
            <span class="x-tag">Community Challenge</span>
            <h2 id="chModalTitle" style="margin:6px 0 0">Post a challenge</h2>
          </div>
          <button type="button" class="x-btn sm" id="closeCreateCh">✕</button>
        </div>
        <form id="createChForm" class="ch-form">
          <div class="ch-field">
            <label for="chTitle">Challenge title</label>
            <input id="chTitle" required maxlength="64" placeholder="e.g., 7-Day Jeepney & Bike Commute" />
          </div>
          <div class="ch-two">
            <div class="ch-field">
              <label for="chCat">Category</label>
              <select id="chCat">
                <option value="Transportation">Transportation</option>
                <option value="Shopping">Shopping</option>
                <option value="Waste Management">Waste Management</option>
                <option value="Energy Conservation">Energy Conservation</option>
                <option value="Food and Nutrition">Food and Nutrition</option>
              </select>
            </div>
            <div class="ch-field">
              <label for="chScopeSel">Reach / Scope</label>
              <select id="chScopeSel">
                <option value="global">Global (Everyone)</option>
                <option value="national">National</option>
                <option value="local">Local</option>
              </select>
            </div>
          </div>
          <div class="ch-two" id="chLocationFields" hidden>
            <div class="ch-field" id="chCountryWrap"><label for="chCountry">Country</label><select id="chCountry"></select></div>
            <div class="ch-field" id="chProvinceWrap"><label for="chProvince">Province</label><select id="chProvince"></select></div>
          </div>
          <div class="ch-two">
            <div class="ch-field">
              <label for="chType">How progress is tracked</label>
              <select id="chType">
                <option value="activity_days">Tracker activity days</option>
                <option value="transport_days">Days with Transportation logged</option>
                <option value="meatfree">Plant-forward (meat-free) days</option>
                <option value="waste_days">Days with segregated Waste logged</option>
                <option value="energy_days">Days with Energy logged</option>
                <option value="avoid_plastic">No plastic waste logged</option>
                <option value="avoid_car">No car transportation logged</option>
                <option value="avoid_activity">No other specified activity logged</option>
              </select>
            </div>
            <div class="ch-field">
              <label id="chTargetLabel" for="chTarget">Target verified activity days</label>
              <input id="chTarget" type="number" min="1" max="30" value="5" required />
            </div>
          </div>
          <div class="ch-two" id="chConditionFields" hidden>
            <div class="ch-field"><label for="chConditionCategory">Category to avoid</label><select id="chConditionCategory"></select></div>
            <div class="ch-field"><label for="chConditionType">Activity to avoid</label><select id="chConditionType"></select></div>
          </div>
          <div class="ch-field">
            <label for="chBadge">Badge participants can earn</label>
            <select id="chBadge">
              <option value="plasticfree">♻️ Plastic-Free Protector</option>
              <option value="carfree">🚗 Car-Free Champion</option>
              <option value="mindful">🌿 Mindful Choice</option>
              <option value="plastic">♻️ Plastic-Free Pioneer</option>
              <option value="commuter">🚌 Commuter Champion</option>
              <option value="energy">⚡ Power Saver</option>
              <option value="plant">🥦 Plant Power</option>
              <option value="sorting">🗂️ Sorting Star</option>
              <option value="green">🌱 Green Habit Builder</option>
            </select>
          </div>
          <div class="ch-two">
            <div class="ch-field">
              <label for="chDays">Duration (days from start date)</label>
              <select id="chDays">
                <option value="7">7 days (1 week)</option>
                <option value="14">14 days (2 weeks)</option>
                <option value="30">30 days (1 month)</option>
              </select>
            </div>
            <div class="ch-field">
              <label for="chPoints">Reward points</label>
              <select id="chPoints">
                <option value="100">100 pts</option>
                <option value="150" selected>150 pts</option>
                <option value="200">200 pts</option>
                <option value="250">250 pts</option>
              </select>
            </div>
          </div>
          <div class="ch-field">
            <label for="chDesc">Description & goal</label>
            <textarea id="chDesc" rows="3" required maxlength="240" placeholder="Explain what participants will do and why it helps lower emissions."></textarea>
          </div>
          <div class="ch-modal-actions">
            <button type="button" class="x-btn" id="cancelCreateCh">Cancel</button>
            <button type="submit" class="x-btn p" id="chPublishBtn">Publish challenge</button>
          </div>
        </form>
      </div>`;
    document.body.appendChild(modal);

    const scopeSel = modal.querySelector("#chScopeSel");
    const typeSel = modal.querySelector("#chType");
    const publishBtn = modal.querySelector("#chPublishBtn");
    const countrySel = modal.querySelector("#chCountry");
    const provinceSel = modal.querySelector("#chProvince");
    const conditionCategorySel = modal.querySelector("#chConditionCategory");
    const conditionTypeSel = modal.querySelector("#chConditionType");
    const badgeChoices = {
      plasticfree: { icon: "♻️", title: "Plastic-Free Protector" },
      carfree: { icon: "🚗", title: "Car-Free Champion" },
      mindful: { icon: "🌿", title: "Mindful Choice" },
      plastic: { icon: "♻️", title: "Plastic-Free Pioneer" },
      commuter: { icon: "🚌", title: "Commuter Champion" },
      energy: { icon: "⚡", title: "Power Saver" },
      plant: { icon: "🥦", title: "Plant Power" },
      sorting: { icon: "🗂️", title: "Sorting Star" },
      green: { icon: "🌱", title: "Green Habit Builder" },
    };
    const trackerOptions = window.Tracker?.options || {};
    const trackerCategories = Object.keys(trackerOptions);
    conditionCategorySel.innerHTML = trackerCategories.map((category) => `<option value="${esc(category)}">${esc(category)}</option>`).join("");
    const fillConditionTypes = (selected = "") => {
      const types = (trackerOptions[conditionCategorySel.value] || []).map((item) => item[0]);
      conditionTypeSel.innerHTML = types.map((typeName) => `<option value="${esc(typeName)}" ${typeName === selected ? "selected" : ""}>${esc(typeName)}</option>`).join("");
    };
    const syncConditionUI = (recommendBadge = false) => {
      const avoid = typeSel.value.startsWith("avoid_");
      const custom = typeSel.value === "avoid_activity";
      modal.querySelector("#chConditionFields").hidden = !custom;
      modal.querySelector("#chTargetLabel").textContent = avoid ? "Target activity days without the selected activity" : "Target verified activity days";
      conditionCategorySel.disabled = !custom;
      conditionTypeSel.disabled = !custom;
      modal.querySelector("#chBadge").disabled = avoid;
      const recommended = typeSel.value === "avoid_plastic" ? "plasticfree" : typeSel.value === "avoid_car" ? "carfree" : avoid ? "mindful" : "green";
      if (recommendBadge) modal.querySelector("#chBadge").value = recommended;
    };
    fillConditionTypes();
    const sortedCountries = typeof AERA_COUNTRIES !== "undefined" ? AERA_COUNTRIES : Object.keys(AERA_CITIES_BY_COUNTRY).sort((a, b) => a.localeCompare(b));
    countrySel.innerHTML = `<option value="">Select country</option>` + sortedCountries.map((country) => `<option value="${esc(country)}">${esc(country)}</option>`).join("");

    const fillProvinceOptions = (selected = "") => {
      const provinces = [...(AERA_PROVINCES_BY_COUNTRY[countrySel.value] || [])].sort((a, b) => a.localeCompare(b));
      provinceSel.innerHTML = `<option value="">Select province</option>` + provinces.map((province) => `<option value="${esc(province)}" ${province === selected ? "selected" : ""}>${esc(province)}</option>`).join("");
    };

    const syncScopeUI = () => {
      const u = C.user();
      const chosen = scopeSel.value;
      const fields = modal.querySelector("#chLocationFields");
      const countryWrap = modal.querySelector("#chCountryWrap");
      const provinceWrap = modal.querySelector("#chProvinceWrap");
      fields.hidden = chosen === "global";
      countryWrap.hidden = chosen === "global";
      provinceWrap.hidden = chosen !== "local";
      const profileCountry = sortedCountries.includes(String(u?.country || "")) ? u.country : "Philippines";
      if (!countrySel.value) countrySel.value = profileCountry;
      if (!provinceSel.options.length) fillProvinceOptions(aeraProfileProvince(u));
      const valid = chosen === "global" || Boolean(countrySel.value) && (chosen !== "local" || Boolean(provinceSel.value));
      publishBtn.disabled = !valid;
      return valid;
    };

    scopeSel.addEventListener("change", syncScopeUI);
    typeSel.addEventListener("change", () => syncConditionUI(true));
    conditionCategorySel.addEventListener("change", () => fillConditionTypes());
    countrySel.addEventListener("change", () => { fillProvinceOptions(); syncScopeUI(); });
    provinceSel.addEventListener("change", syncScopeUI);

    const closeModal = () => {
      modal.classList.remove("is-open");
      modal.setAttribute("aria-hidden", "true");
    };
    let editingChallenge = null;
    const openModal = (challenge = null) => {
      const u = C.user();
      editingChallenge = challenge;
      const form = modal.querySelector("#createChForm");
      form.reset();
      modal.querySelector("#chModalTitle").textContent = challenge ? "Edit community challenge" : "Post a challenge";
      publishBtn.textContent = challenge ? "Save changes" : "Publish challenge";
      countrySel.value = sortedCountries.includes(String(u?.country || "")) ? u.country : "Philippines";
      if (challenge) {
        modal.querySelector("#chTitle").value = challenge.title || "";
        modal.querySelector("#chCat").value = challenge.cat || "Transportation";
        scopeSel.value = challenge.scope || "global";
        typeSel.value = challenge.type || "activity_days";
        modal.querySelector("#chTarget").value = challenge.target || 5;
        modal.querySelector("#chPoints").value = String(challenge.points || 150);
        modal.querySelector("#chDesc").value = challenge.desc || "";
        const badgeKey = Object.keys(badgeChoices).find((key) => badgeChoices[key].title === challenge.badge?.title) || "green";
        modal.querySelector("#chBadge").value = badgeKey;
        const duration = Math.max(1, diff(challenge.start, challenge.end) + 1);
        const daysSelect = modal.querySelector("#chDays");
        if (![...daysSelect.options].some((option) => Number(option.value) === duration)) {
          daysSelect.add(new Option(`${duration} days`, String(duration)));
        }
        daysSelect.value = String(duration);
        countrySel.value = sortedCountries.includes(String(challenge.country || "")) ? challenge.country : countrySel.value;
        conditionCategorySel.value = challenge.avoidCategory || trackerCategories[0] || "";
        fillConditionTypes(challenge.avoidType || "");
      } else {
        scopeSel.value = "global";
        typeSel.value = "activity_days";
        countrySel.value = sortedCountries.includes(String(u?.country || "")) ? u.country : "Philippines";
        conditionCategorySel.value = trackerCategories[0] || "";
        fillConditionTypes();
      }
      fillProvinceOptions(challenge?.province || aeraProfileProvince(u));
      syncScopeUI();
      syncConditionUI(!challenge);
      modal.setAttribute("aria-hidden", "false");
      requestAnimationFrame(() => modal.classList.add("is-open"));
    };

    modal.querySelector("#closeCreateCh").addEventListener("click", closeModal);
    modal.querySelector("#cancelCreateCh").addEventListener("click", closeModal);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeModal();
    });

    modal.querySelector("#createChForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const u = C.user();
      if (!isAdmin || C.user()?.role !== "admin") {
        closeModal();
        toast("Only admins can post community challenges.");
        return;
      }
      if (!u) {
        toast("Please log in to post a challenge.");
        return;
      }
      if (!syncScopeUI()) return;

      const title = modal.querySelector("#chTitle").value.trim();
      const cat = modal.querySelector("#chCat").value;
      const scope = scopeSel.value;
      const type = modal.querySelector("#chType").value;
      const avoidCategory = type === "avoid_plastic" ? "Waste" : type === "avoid_car" ? "Transportation" : type === "avoid_activity" ? conditionCategorySel.value : "";
      const avoidType = type === "avoid_plastic" ? "Plastic" : type === "avoid_car" ? "Car" : type === "avoid_activity" ? conditionTypeSel.value : "";
      const target = clamp(Number(modal.querySelector("#chTarget").value) || 5, 1, 30);
      const durationDays = Number(modal.querySelector("#chDays").value) || 7;
      const points = Number(modal.querySelector("#chPoints").value) || 150;
      const desc = modal.querySelector("#chDesc").value.trim();
      const userCountry = scope === "global" ? "" : countrySel.value;
      const userProvince = scope === "local" ? provinceSel.value : "";

      const icons = {
        Transportation: "🚲",
        Shopping: "🛍️",
        "Waste Management": "♻️",
        "Energy Conservation": "⚡",
        "Food and Nutrition": "🥗",
      };
      const start = editingChallenge?.start || now;
      const end = addDays(start, durationDays - 1);
      const id = editingChallenge?.id || "ch-" + Date.now();

      const newDef = {
        id,
        title,
        icon: icons[cat] || "🌱",
        cat,
        scope,
        country: scope === "global" ? "" : userCountry,
        province: scope === "local" ? userProvince : "",
        creatorId: editingChallenge?.creatorId || u.id,
        type,
        avoidCategory,
        avoidType,
        target,
        points,
        badge: badgeChoices[modal.querySelector("#chBadge").value] || badgeChoices.green,
        start,
        end,
        desc,
        rules: [
          type.startsWith("avoid_")
            ? `On each day you log activity, avoid ${avoidCategory}${avoidType ? ` · ${avoidType}` : ""}; days with no activity log do not count.`
            : "Log qualifying activities in the Tracker on or after the day you join.",
          `Reach ${target} ${type.startsWith("avoid_") ? "activity days without the selected activity" : "verified activity days"} between ${fmtDate(start)} and ${fmtDate(end)}.`,
          "Open to " +
            (scope === "local"
              ? `${userProvince}, ${userCountry}`
              : scope === "national"
                ? userCountry
                : "all AERA members") +
            ".",
        ],
      };

      const existing = readCustomChallenges();
      const existingIndex = existing.findIndex((challenge) => challenge.id === id);
      if (existingIndex >= 0) existing[existingIndex] = newDef;
      else existing.unshift(newDef);
      saveCustomChallenges(existing);

      closeModal();
      const wasEditing = Boolean(editingChallenge);
      editingChallenge = null;
      if (scope === "global") adminChallengeScope = "global";
      else {
        adminChallengeScope = scope;
        adminChallengeCountry = userCountry;
        adminChallengeProvince = scope === "local" ? userProvince : "";
      }
      toast(wasEditing ? `Saved changes to "${title}".` : `Published "${title}" (${scopeBadgeLabel(newDef)})!`);
      renderPage();
    });

    app.addEventListener("change", (e) => {
      if (isAdmin && e.target.id === "challengeAdminScope") {
        if (["global", "national", "local"].includes(e.target.value)) adminChallengeScope = e.target.value;
        renderPage();
        return;
      }
      if (isAdmin && e.target.id === "challengeAdminCountry") {
        adminChallengeCountry = e.target.value;
        adminChallengeProvince = "";
        renderPage();
        return;
      }
      if (isAdmin && e.target.id === "challengeAdminProvince") {
        adminChallengeProvince = e.target.value;
        renderPage();
        return;
      }
      if (!isAdmin && e.target.id === "challengeUserScope") {
        if (["all", "global", "national", "local"].includes(e.target.value)) scopeFilter = e.target.value;
        renderPage();
      }
    });

    app.addEventListener("click", (e) => {
      const challengeTab = e.target.closest("[data-challenge-tab]");
      if (challengeTab && isAdmin) {
        adminChallengeTab = challengeTab.dataset.challengeTab === "inactive" ? "inactive" : "active";
        renderPage();
        return;
      }
      const editChallengeButton = e.target.closest("[data-edit-challenge]");
      if (editChallengeButton) {
        if (!isAdmin || C.user()?.role !== "admin") return;
        const challenge = readCustomChallenges().find((item) => item.id === editChallengeButton.dataset.editChallenge);
        if (challenge) openModal(challenge);
        return;
      }
      const deleteChallengeButton = e.target.closest("[data-delete-challenge]");
      if (deleteChallengeButton) {
        if (!isAdmin || C.user()?.role !== "admin") return;
        const challengeId = deleteChallengeButton.dataset.deleteChallenge;
        const challenge = readCustomChallenges().find((item) => item.id === challengeId);
        if (!challenge || !confirm(`Delete "${challenge.title}"? Members will no longer see or join this challenge.`)) return;
        saveCustomChallenges(readCustomChallenges().filter((item) => item.id !== challengeId));
        toast(`Deleted "${challenge.title}".`);
        renderPage();
        return;
      }
      if (e.target.closest("#openCreateCh")) {
        if (!isAdmin || C.user()?.role !== "admin") return;
        openModal();
        return;
      }
      const b = e.target.closest("[data-join]");
      if (!b) return;
      const def = defOf(b.dataset.join);
      const ins = current(def, now);
      const s = commStore.get();
      s.joined[ins.id] = {
        defId: def.id,
        title: def.title,
        start: ins.start,
        end: ins.end,
        joinedAt: now,
        showProgress: s.privacy.progress !== false,
      };
      commStore.set(s);
      toast(`You joined ${def.title}. Log activities to make progress.`);
      setTimeout(syncCustomChallenges, 700);
      renderPage();
    });

    window.addEventListener("aera:participant-counts-updated", renderPage);
    setInterval(() => { now = today(); sync(now); renderPage(); }, 60000);
    renderPage();
  }

                                                                    
  if (page === "challenge") {
    const q = new URLSearchParams(location.search),
      def = defOf(q.get("id")),
      requestedStart = q.get("s"),
      historicalJoined = !!(requestedStart && commStore.get().joined[`${q.get("id")}:${requestedStart}`]);
    if (!def || (!isAdmin && !historicalJoined && !isChallengeVisibleToUser(def, C.user()))) {
      app.innerHTML =
        '<div class="x-empty">That challenge could not be found or is not available for your profile location. <a href="challenges.html">Browse challenges</a>.</div>';
    } else {
      document.title = def.title + " | AERA";
      sync();
      let now = today();
      const draw = () => {
        now = today();
        sync(now);
        const st = commStore.get();
        const cur = current(def, now);
        const s = q.get("s");
        const ins =
          s && st.joined[`${def.id}:${s}`]
            ? { id: `${def.id}:${s}`, start: s, end: st.joined[`${def.id}:${s}`].end }
            : cur;
        const rec = st.joined[ins.id];
        const status = statusOf(ins, now);
        const ev = evalCh(def, ins, rec, C.rows(), now);
        const count = countParticipants(ins.id, def.id);
        const stage = !rec
          ? "Join to start tracking your progress."
          : rec.completedAt
            ? `Completed on ${fmtDate(rec.completedAt)}. ${rec.points} points and the ${rec.badge.title} badge are yours.`
            : status === "Upcoming"
              ? `You are in. Tracking starts on ${fmtDate(ins.start)}.`
              : status === "Ended"
                ? "This challenge ended before the requirement was met."
                : ev.note ||
                  (def.type === "reduction"
                    ? "Result is verified when the challenge ends."
                    : "Keep going. Progress updates as you log activities.");

        app.innerHTML = `<p class="x-crumb"><a href="challenges.html">Challenges</a> / ${esc(def.title)}</p>
          <div class="x-head">
            <div>
              <div class="x-row" style="gap:8px">
                <span class="x-tag">${esc(def.cat)}</span>
                <span class="x-scope-pill">${esc(scopeBadgeLabel(def))}</span>
              </div>
              <h1 style="margin:10px 0 6px">${def.icon} ${esc(def.title)}</h1>
              <p class="subtitle">${esc(def.desc)}</p>
            </div>
            <div class="x-row">
              ${rec?.completedAt ? '<span class="x-chip">Completed ✓</span>' : chip(status)}
              ${!rec && status !== "Ended" && !isAdmin ? '<button class="x-btn p" id="join" type="button">Join challenge</button>' : ""}
            </div>
          </div>
          <div class="x-two">
            <div>
              ${isAdmin
                ? `<section class="card" style="margin-bottom:18px"><h2 style="margin:0 0 12px">Participation</h2><div class="x-pct">${participationFor(def.id)?.percent ?? 0}%<small> of eligible users</small></div><p style="margin:14px 0 0;font-size:14px">${participationFor(def.id) ? `${participationFor(def.id).joined} of ${participationFor(def.id).eligible} users in this scope have joined.` : "Participation totals are loading."}</p></section>`
                : `<section class="card" style="margin-bottom:18px">
                    <h2 style="margin:0 0 12px">Progress tracker</h2>
                    <div class="x-pct">${rec ? C.twoDecimal(ev.pct).toFixed(2) : "0.00"}%<small> ${rec ? esc(ev.text) : "of the requirement"}</small></div>
                    <div class="x-bar"><i style="width:${rec ? ev.pct : 0}%"></i></div>
                    <p style="margin:14px 0 0;font-size:14px"><b>${esc(stage)}</b></p>
                    ${rec && !rec.completedAt ? '<div class="x-row" style="margin-top:16px"><button class="x-btn d sm" id="leave" type="button">Leave challenge</button></div>' : ""}
                  </section>`}
              <section class="card">
                <h2 style="margin:0 0 10px">Rules and requirements</h2>
                <ul class="x-refs" style="color:var(--ink);font-size:14px">${def.rules.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>
              </section>
            </div>
            <aside>
              <section class="card" style="margin-bottom:18px">
                <h2 style="margin:0 0 12px">Details</h2>
                <div class="x-facts">
                  <div><small>Starts</small>${fmtDate(ins.start)}</div>
                  <div><small>Ends</small>${fmtDate(ins.end)}</div>
                  <div><small>Reward</small>${def.points} points</div>
                  <div><small>Badge</small>${def.badge.icon} ${esc(def.badge.title)}</div>
                  <div><small>Participants</small>${count} ${count === 1 ? "member" : "members"}</div>
                  <div><small>Scope</small>${esc(scopeBadgeLabel(def))}</div>
                </div>
              </section>
              ${
                isAdmin
                  ? ""
                  : `<section class="card">
                <h2 style="margin:0 0 6px">Privacy</h2>
                <label class="x-switch">
                  <input type="checkbox" id="vis" ${rec && rec.showProgress ? "checked" : ""} ${rec ? "" : "disabled"}>
                  <span>Show my progress to other members<small>${rec ? "Only applies when your profile is visible on the leaderboard." : "Join the challenge to set this."}</small></span>
                </label>
              </section>`
              }
            </aside>
          </div>`;

        const on = (id, fn) => document.getElementById(id)?.addEventListener("click", fn);
        on("join", () => {
          const s2 = commStore.get();
          s2.joined[ins.id] = {
            defId: def.id,
            title: def.title,
            start: ins.start,
            end: ins.end,
            joinedAt: now,
            showProgress: s2.privacy.progress !== false,
          };
          commStore.set(s2);
          toast("You joined. Log activities to make progress.");
          setTimeout(syncCustomChallenges, 700);
          draw();
        });
        on("leave", () => {
          if (!confirm("Leave this challenge? Your progress for it will be removed.")) return;
          const s2 = commStore.get();
          delete s2.joined[ins.id];
          delete s2.checkins[ins.id];
          commStore.set(s2);
          draw();
        });
        document.getElementById("vis")?.addEventListener("change", (e) => {
          const s2 = commStore.get();
          s2.joined[ins.id].showProgress = e.target.checked;
          commStore.set(s2);
          toast("Preference saved.");
        });
      };
      window.addEventListener("aera:participant-counts-updated", draw);
      setInterval(draw, 60000);
      draw();
    }
  }
})();
