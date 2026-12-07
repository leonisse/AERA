(async () => {
  const C = Core;
  const { esc, kg, fmtDate, today } = C;

  if (C.user()?.role !== "admin") {
    location.replace("index.html");
    return;
  }
  document.title = "Admin dashboard | AERA";

  const now = today();
  const month = now.slice(0, 7);
  const DAY_MS = 86400000;
  const localAccounts = C.members();
  const adminToken = sessionStorage.getItem("aera_admin_token") || localStorage.getItem("aera_admin_token");
  let accounts = localAccounts;
  let serverNotice = "";
  try {
    const response = await fetch("/api/admin/users", { headers: { Authorization: `Bearer ${adminToken || ""}` }, cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Could not load server accounts.");
    accounts = Array.isArray(data.users) ? data.users : [];
    C.setRemoteMemberSnapshot(accounts, data.memberData || {});
  } catch { serverNotice = "Server account list could not be loaded. Showing accounts saved in this browser only."; }
  const members = accounts.map((account) => C.memberStats(account, now));
  const allRows = members.flatMap((m) => m.rows);
  const monthRows = allRows.filter((r) => r.date.startsWith(month));

  const name = (m) => (m.account.name || "").trim() || "Member";
  const initials = (m) =>
    name(m)
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase();
  const where = (m) => [m.account.province || m.account.city, m.account.country].filter(Boolean).join(", ") || "—";
  const joined = (m) => (m.account.created ? new Date(m.account.created).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—");
  const privateChip = (m) => (m.comm.privacy.show === false ? ' <span class="x-chip mute">Private</span>' : "");
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

  const recent = members.filter((m) => Date.now() - (m.account.created || 0) < 30 * DAY_MS).length;
  const activeNow = members.filter((m) => m.rows.some((r) => r.date.startsWith(month))).length;
  const totalKg = C.sum(allRows);
  const ranking = [...members].sort((a, b) => b.points.all - a.points.all).slice(0, 5);

  const rankingList = ranking.length
    ? ranking
        .map(
          (m, i) => `<li>
            <span class="rk">${i + 1}</span>
            <div class="x-who">
              <span class="x-av">${esc(initials(m))}</span>
              <div><b>${esc(name(m))}${privateChip(m)}</b><span>${esc(where(m))}</span></div>
            </div>
            <span class="x-pts">${m.points.all}<small> pts</small></span>
          </li>`,
        )
        .join("")
    : '<li class="ad-none">No members yet.</li>';

  const years = [...new Set([now.slice(0, 4), ...allRows.map((r) => r.date.slice(0, 4))])].sort((a, b) => b.localeCompare(a));

  document.getElementById("app").innerHTML = `
    <p class="eyebrow">Admin / Dashboard</p>
    <div class="x-head">
      <div>
        <h1>Admin dashboard</h1>
        <p class="subtitle">Member accounts, activity, goals and community progress synchronized from the account database.</p>
      </div>
      <a class="btn" href="leaderboard.html">Open full community ranking</a>
    </div>
    ${serverNotice ? `<p class="ad-none">${esc(serverNotice)}</p>` : ""}

    <div class="x-stats">
      <div class="card x-stat hl">
        <small>Members</small>
        <b>${members.length}</b>
        <span>${recent} joined in the last 30 days</span>
      </div>
      <div class="card x-stat">
        <small>Active this month</small>
        <b>${activeNow}</b>
        <span>of ${plural(members.length, "member")}</span>
      </div>
      <div class="card x-stat">
        <small>Activities logged</small>
        <b>${allRows.length.toLocaleString("en-US")}</b>
        <span>${monthRows.length.toLocaleString("en-US")} this month</span>
      </div>
      <div class="card x-stat">
        <small>CO₂e logged</small>
        <b>${kg(totalKg)} kg</b>
        <span>${kg(C.sum(monthRows))} kg this month</span>
      </div>
    </div>

    <div class="ad-grid">
      <section class="card">
        <div class="ad-card-head">
          <h2>Community ranking</h2>
          <span class="x-chip">All names visible</span>
        </div>
        <ol class="x-board compact">${rankingList}</ol>
      </section>
      <section class="card">
        <div class="ad-card-head ad-emissions-head">
          <h2>Emissions by category</h2>
          <div class="ad-emission-filters">
            <div class="field ad-emission-filter"><label for="emissionRange">Show</label><select id="emissionRange"><option value="today">Today</option><option value="month">Month</option><option value="year">Year</option></select></div>
            <div class="field ad-emission-filter" id="emissionMonthWrap" hidden><label for="emissionMonth">Month</label><input id="emissionMonth" type="month" value="${month}" max="${month}" /></div>
            <div class="field ad-emission-filter" id="emissionYearWrap" hidden><label for="emissionYear">Year</label><select id="emissionYear">${years.map((year) => `<option value="${year}" ${year === now.slice(0, 4) ? "selected" : ""}>${year}</option>`).join("")}</select></div>
          </div>
        </div>
        <div class="ad-donut-layout">
          <div class="ad-donut" id="emissionsDonut" role="img" aria-label="Emissions by category"></div>
          <div class="ad-donut-center" aria-live="polite"><b id="emissionsDonutTotal">0 kg</b><span>CO₂e</span></div>
          <ul class="ad-donut-legend" id="emissionsDonutLegend"></ul>
        </div>
        <p class="ad-none ad-donut-empty" id="emissionsDonutEmpty" hidden>Nothing has been logged for this period.</p>
      </section>
    </div>

    <section class="card ad-content">
      <div class="ad-card-head">
        <h2>Resources content</h2>
        <span class="x-chip">Changes apply to every user</span>
      </div>
      <div class="ad-links">
        <a href="articles.html"><b>Articles</b><span id="countArticles">Publish, edit or remove articles.</span></a>
        <a href="calculations.html"><b>Calculation text</b><span>Edit the methodology wording.</span></a>
      </div>
    </section>

    <section class="card ad-members">
      <div class="ad-card-head">
        <h2>All members</h2>
        <input id="search" type="search" placeholder="Search by name or email" aria-label="Search members" />
      </div>
      <div class="ad-scroll">
        <table class="ad-table">
          <thead>
            <tr>
              <th>Member</th>
              <th>Location</th>
              <th>Joined</th>
              <th class="num">Activities</th>
              <th class="num">CO₂e (kg)</th>
              <th>Last active</th>
              <th class="num">Points</th>
            </tr>
          </thead>
          <tbody id="rows"></tbody>
        </table>
      </div>
      <p class="ad-none" id="none" hidden>No members match your search.</p>
    </section>
    <div class="ad-member-detail" id="memberDetail" hidden>
      <section class="ad-member-detail-dialog" role="dialog" aria-modal="true" aria-labelledby="memberDetailTitle">
        <div class="ad-card-head">
          <div><h2 id="memberDetailTitle">Member emissions</h2><p class="ad-detail-subtitle" id="memberDetailSubtitle"></p></div>
          <button class="btn s" id="closeMemberDetail" type="button">Close</button>
        </div>
        <div class="ad-emission-filters ad-detail-filters">
          <div class="field ad-emission-filter"><label for="memberEmissionRange">Show</label><select id="memberEmissionRange"><option value="today">Today</option><option value="month">Month</option><option value="year">Year</option></select></div>
          <div class="field ad-emission-filter" id="memberEmissionMonthWrap" hidden><label for="memberEmissionMonth">Month</label><input id="memberEmissionMonth" type="month" value="${month}" max="${month}" /></div>
          <div class="field ad-emission-filter" id="memberEmissionYearWrap" hidden><label for="memberEmissionYear">Year</label><select id="memberEmissionYear"></select></div>
        </div>
        <div class="ad-donut-layout ad-detail-donut-layout">
          <div class="ad-donut" id="memberEmissionsDonut" role="img" aria-label="Member emissions by category"></div>
          <div class="ad-donut-center"><b id="memberEmissionsTotal">0 kg</b><span>CO₂e</span></div>
          <ul class="ad-donut-legend" id="memberEmissionsLegend"></ul>
        </div>
        <p class="ad-none ad-donut-empty" id="memberEmissionsEmpty" hidden>No activity was logged in this period.</p>
      </section>
    </div>`;

  const donutPalette = {
    Transportation: "#31694e",
    Waste: "#d8d5c7",
    Energy: "#b5c99b",
    Food: "#83a477",
    Shopping: "#c6ac82",
  };
  const rangeSelect = document.getElementById("emissionRange");
  const monthSelect = document.getElementById("emissionMonth");
  const yearSelect = document.getElementById("emissionYear");
  const renderEmissionsDonut = () => {
    const range = rangeSelect.value;
    const monthValue = monthSelect.value || month;
    const yearValue = yearSelect.value || now.slice(0, 4);
    document.getElementById("emissionMonthWrap").hidden = range !== "month";
    document.getElementById("emissionYearWrap").hidden = range !== "year";
    const selectedRows = allRows.filter((row) => {
      if (range === "today") return row.date === now;
      if (range === "month") return row.date.startsWith(monthValue);
      return row.date.startsWith(yearValue);
    });
    const total = C.sum(selectedRows);
    const slices = C.byCat(selectedRows).filter((item) => item.kg > 0);
    let offset = 0;
    const stops = slices.map((item) => {
      const start = offset;
      offset += (item.kg / total) * 100;
      return `${donutPalette[item.cat]} ${start}% ${offset}%`;
    });
    const donut = document.getElementById("emissionsDonut");
    donut.style.background = total ? `conic-gradient(${stops.join(", ")})` : "#e8ece7";
    const periodLabel = range === "today" ? `Today, ${now}` : range === "month" ? monthValue : yearValue;
    donut.setAttribute("aria-label", total
      ? `Emissions by category for ${periodLabel}: ${slices.map((item) => `${item.cat}, ${kg(item.kg)} kilograms`).join("; ")}`
      : `No emissions recorded for ${periodLabel}`);
    document.getElementById("emissionsDonutTotal").textContent = `${kg(total)} kg`;
    document.getElementById("emissionsDonutLegend").innerHTML = slices.length
      ? slices.map((item) => {
        const color = donutPalette[item.cat];
        const share = total ? (item.kg / total) * 100 : 0;
        return `<li><i style="--category-color:${color}"></i><span>${esc(item.cat)}</span><b>${kg(item.kg)} kg <small>${C.twoDecimal(share).toFixed(2)}%</small></b></li>`;
      }).join("")
      : "";
    document.getElementById("emissionsDonutEmpty").hidden = slices.length > 0;
  };
  rangeSelect.addEventListener("change", renderEmissionsDonut);
  monthSelect.addEventListener("input", renderEmissionsDonut);
  yearSelect.addEventListener("change", renderEmissionsDonut);
  renderEmissionsDonut();

  const tbody = document.getElementById("rows");
  const none = document.getElementById("none");
  const draw = (query = "") => {
    const q = query.trim().toLowerCase();
    const shown = members
      .filter((m) => !q || name(m).toLowerCase().includes(q) || (m.account.email || "").toLowerCase().includes(q))
      .sort((a, b) => b.points.all - a.points.all);
    tbody.innerHTML = shown
      .map(
        (m) => `<tr data-member-id="${esc(m.account.id)}" tabindex="0" role="button" aria-label="View ${esc(name(m))} emissions">
          <td>
            <div class="x-who">
              <span class="x-av">${esc(initials(m))}</span>
              <div><b>${esc(name(m))}${privateChip(m)}</b><span>${esc(m.account.email || "")}</span></div>
            </div>
          </td>
          <td>${esc(where(m))}</td>
          <td>${joined(m)}</td>
          <td class="num">${m.activities}</td>
          <td class="num">${kg(m.kg)}</td>
          <td>${m.lastActive ? fmtDate(m.lastActive) : "—"}</td>
          <td class="num">${m.points.all}</td>
        </tr>`,
      )
      .join("");
    none.hidden = shown.length > 0 || !members.length;
    if (!members.length) tbody.innerHTML = '<tr><td colspan="7" class="ad-none">No member accounts yet. Registered accounts and their synchronized activity appear here.</td></tr>';
  };

  const memberDetail = document.getElementById("memberDetail");
  const detailRange = document.getElementById("memberEmissionRange");
  const detailMonth = document.getElementById("memberEmissionMonth");
  const detailYear = document.getElementById("memberEmissionYear");
  const renderMemberEmissions = () => {
    const accountId = memberDetail.dataset.accountId;
    const member = members.find((item) => String(item.account.id) === accountId);
    if (!member) return;
    const range = detailRange.value;
    document.getElementById("memberEmissionMonthWrap").hidden = range !== "month";
    document.getElementById("memberEmissionYearWrap").hidden = range !== "year";
    const monthValue = detailMonth.value || month;
    const yearValue = detailYear.value || now.slice(0, 4);
    const rowsForRange = member.rows.filter((row) => range === "today" ? row.date === now : range === "month" ? row.date.startsWith(monthValue) : row.date.startsWith(yearValue));
    const slices = C.byCat(rowsForRange).filter((item) => item.kg > 0);
    const total = C.sum(rowsForRange);
    let offset = 0;
    const stops = slices.map((item) => {
      const start = offset;
      offset += (item.kg / total) * 100;
      return `${donutPalette[item.cat]} ${start}% ${offset}%`;
    });
    const donut = document.getElementById("memberEmissionsDonut");
    donut.style.background = total ? `conic-gradient(${stops.join(", ")})` : "#e8ece7";
    document.getElementById("memberEmissionsTotal").textContent = `${kg(total)} kg`;
    document.getElementById("memberEmissionsLegend").innerHTML = slices.map((item) => {
      const color = donutPalette[item.cat];
      const share = total ? (item.kg / total) * 100 : 0;
      return `<li><i style="--category-color:${color}"></i><span>${esc(item.cat)}</span><b>${kg(item.kg)} kg <small>${C.twoDecimal(share).toFixed(2)}%</small></b></li>`;
    }).join("");
    document.getElementById("memberEmissionsEmpty").hidden = slices.length > 0;
    const period = range === "today" ? `today (${now})` : range === "month" ? monthValue : yearValue;
    donut.setAttribute("aria-label", `Emissions by category for ${name(member)} in ${period}`);
  };
  const openMemberDetail = (accountId) => {
    const member = members.find((item) => String(item.account.id) === String(accountId));
    if (!member) return;
    memberDetail.dataset.accountId = String(accountId);
    document.getElementById("memberDetailTitle").textContent = `${name(member)} · emissions by category`;
    document.getElementById("memberDetailSubtitle").textContent = where(member);
    const memberYears = [...new Set([now.slice(0, 4), ...member.rows.map((row) => row.date.slice(0, 4))])].sort((a, b) => b.localeCompare(a));
    detailYear.innerHTML = memberYears.map((year) => `<option value="${esc(year)}" ${year === now.slice(0, 4) ? "selected" : ""}>${esc(year)}</option>`).join("");
    detailRange.value = "today";
    detailMonth.value = month;
    memberDetail.hidden = false;
    document.getElementById("closeMemberDetail").focus();
    renderMemberEmissions();
  };
  const closeMemberDetail = () => { memberDetail.hidden = true; };
  tbody.addEventListener("click", (event) => {
    const row = event.target.closest("tr[data-member-id]");
    if (row) openMemberDetail(row.dataset.memberId);
  });
  tbody.addEventListener("keydown", (event) => {
    const row = event.target.closest("tr[data-member-id]");
    if (row && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); openMemberDetail(row.dataset.memberId); }
  });
  detailRange.addEventListener("change", renderMemberEmissions);
  detailMonth.addEventListener("input", renderMemberEmissions);
  detailYear.addEventListener("change", renderMemberEmissions);
  document.getElementById("closeMemberDetail").addEventListener("click", closeMemberDetail);
  memberDetail.addEventListener("click", (event) => { if (event.target === memberDetail) closeMemberDetail(); });
  document.addEventListener("keydown", (event) => { if (event.key === "Escape" && !memberDetail.hidden) closeMemberDetail(); });

  document.getElementById("search").addEventListener("input", (e) => draw(e.target.value));
  draw();

  fetch("/api/resources", { cache: "no-store" })
    .then((response) => (response.ok ? response.json() : Promise.reject()))
    .then(({ articles }) => {
      document.getElementById("countArticles").textContent = plural(articles.length, "article") + " published";
    })
    .catch(() => {});
})();
