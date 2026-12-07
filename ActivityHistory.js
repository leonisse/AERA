document.addEventListener("DOMContentLoaded", () => {
  const T = Tracker,
    $ = (id) => document.getElementById(id);
  let page = 1,
    filtered = [],
    pendingDelete;
  $("categoryFilter").insertAdjacentHTML(
    "beforeend",
    T.categories.map((c) => `<option>${c}</option>`).join(""),
  );
  function periods() {
    const selected = $("period").value;
    const months = [...new Set(T.read().map((r) => r.date.slice(0, 7)))]
      .sort()
      .reverse();
    $("period").innerHTML =
      '<option value="">All time</option>' +
      months
        .map(
          (m) =>
            `<option value="${m}">${new Date(m + "-01T12:00:00").toLocaleDateString("en-US", { month: "long", year: "numeric" })}</option>`,
        )
        .join("");
    $("period").value = months.includes(selected) ? selected : "";
    $("period").disabled = months.length === 0;
  }
  function render() {
    const rows = T.read(),
      period = $("period").value,
      query = $("searchActivities").value.toLowerCase(),
      category = $("categoryFilter").value;
    const periodRows = rows.filter((r) => !period || r.date.startsWith(period));
    $("activityCount").textContent = periodRows.length;
    $("periodFootprint").textContent =
      T.formatKg(periodRows.reduce((s, r) => s + Number(r.emissions), 0)) + " kg";
    $("daysLogged").textContent =
      new Set(periodRows.map((r) => r.date)).size +
      (period
        ? " / " + new Date(Number(period.slice(0, 4)), Number(period.slice(5, 7)), 0).getDate()
        : "");
    const trend = document.getElementById("periodTrend");
    if (period) {
      const previous = new Date(Number(period.slice(0, 4)), Number(period.slice(5, 7)) - 2, 1);
      const previousKey =
        previous.getFullYear() + "-" + String(previous.getMonth() + 1).padStart(2, "0");
      const prevTotal = rows
        .filter((r) => r.date.startsWith(previousKey))
        .reduce((s, r) => s + Number(r.emissions), 0);
      const total = periodRows.reduce((s, r) => s + Number(r.emissions), 0);
      trend.textContent =
        prevTotal > 0
          ? `${total <= prevTotal ? "↓" : "↑"} ${Math.abs(((total - prevTotal) / prevTotal) * 100).toFixed(2)}% compared with the previous month`
          : "No previous-month total to compare";
    } else trend.textContent = "Based on your logged activities";
    filtered = periodRows
      .filter(
        (r) =>
          (!category || r.category === category) &&
          `${r.note} ${r.type}`.toLowerCase().includes(query),
      )
      .sort((a, b) => b.date.localeCompare(a.date));
    const count = Math.max(1, Math.ceil(filtered.length / 7));
    page = Math.min(page, count);
    const start = (page - 1) * 7;
    $("historyRows").innerHTML =
      filtered
        .slice(start, start + 7)
        .map(
          (r) =>
            `<tr><td>${T.date(r.date)}</td><td>${T.escape(r.note || r.type)}<span class="act-detail">${T.escape(r.quantity)} ${T.escape(r.unit)} · ${T.escape(r.type)}</span></td><td>${T.escape(r.category)}</td><td>${T.formatKg(r.emissions)} kg</td><td><button data-view="${T.escape(r.id)}">View</button> · <a href="ActivityTracking.html?edit=${encodeURIComponent(r.id)}">Edit</a> · <button data-delete="${T.escape(r.id)}">Delete</button></td></tr>`,
        )
        .join("") ||
      '<tr><td colspan="5" class="empty">No matching activities. Log an activity to start your history.</td></tr>';
    $("pageSummary").textContent = filtered.length
      ? `Showing ${start + 1}–${Math.min(start + 7, filtered.length)} of ${filtered.length} activities`
      : "0 activities";
    $("pageButtons").innerHTML =
      `<button data-page="${page - 1}" ${page === 1 ? "disabled" : ""}>← Previous</button><button aria-current="page" disabled>${page} / ${count}</button><button data-page="${page + 1}" ${page === count ? "disabled" : ""}>Next →</button>`;
    $("exportCsv").disabled = !filtered.length;
  }
  ["period", "categoryFilter", "searchActivities"].forEach((id) =>
    $(id).addEventListener("input", () => {
      page = 1;
      render();
    }),
  );
  $("pageButtons").onclick = (e) => {
    if (e.target.dataset.page) {
      page = Number(e.target.dataset.page);
      render();
    }
  };
  $("historyRows").onclick = (e) => {
    const id = e.target.dataset.view || e.target.dataset.delete;
    if (!id) return;
    const row = T.read().find((r) => r.id === id);
    if (!row) return;
    if (e.target.dataset.view) {
      $("activityDetails").innerHTML =
        `<p><strong>${T.escape(row.note || row.type)}</strong></p><p>${T.escape(row.category)} · ${T.date(row.date)}</p><p>${T.escape(row.quantity)} ${T.escape(row.unit)} · ${T.escape(row.type)}</p><p>${row.factorVersion ? T.escape(T.formula(row.category, row.type)) : "Saved using earlier factors"}</p>${row.category === "Transportation" ? `<p>${T.escape(row.trips || 1)} trips · ${T.escape(row.passengers || 1)} passenger(s)</p>` : ""}${row.unit === "servings" ? `<p>${T.escape(row.servingGrams)} g per serving</p>` : ""}<p>${T.formatKg(row.emissions)} kg CO₂e (estimate)</p>`;
      $("activityDialog").showModal();
    } else {
      pendingDelete = id;
      $("deleteDialog").returnValue = "cancel";
      $("deleteDialog").showModal();
    }
  };
  $("deleteDialog").addEventListener("close", () => {
    if ($("deleteDialog").returnValue === "delete") {
      try {
        T.remove(pendingDelete);
        periods();
        render();
        $("historyNotice").textContent = "Activity deleted.";
      } catch {
        $("historyNotice").textContent = "Unable to delete. Browser storage may be disabled.";
      }
    }
  });
  $("exportCsv").onclick = () => {
    const cell = (v) =>
      '"' +
      String(v ?? "")
        .replace(/^[=+@-]/, "'$&")
        .replace(/"/g, '""') +
      '"';
    const csv = [
      [
        "Date",
        "Activity",
        "Category",
        "Quantity",
        "Unit",
        "Trips",
        "Passengers",
        "Serving weight (g)",
        "Factor version",
        "CO2e (kg)",
      ],
      ...filtered.map((r) => [
        r.date,
        r.note || r.type,
        r.category,
        r.quantity,
        r.unit,
        r.trips ?? "",
        r.passengers ?? "",
        r.servingGrams ?? "",
        r.factorVersion || "legacy",
        r.emissions,
      ]),
    ]
      .map((row) => row.map(cell).join(","))
      .join("\r\n");
    const url = URL.createObjectURL(
      new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "aera-activity-history.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  periods();
  render();
  window.addEventListener("storage", () => {
    periods();
    render();
  });
});
