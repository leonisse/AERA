document.addEventListener("DOMContentLoaded", () => {
  const T = Tracker,
    $ = (id) => document.getElementById(id);
  let category = "Transportation";
  const editId = new URLSearchParams(location.search).get("edit");
  const editing = editId ? T.read().find((r) => r.id === editId) : null;
  const isAdmin = currentUser()?.role === "admin";
  applyRole(document);
  $("activityDate").max = T.today();
  function types() {
    $("activityType").innerHTML = '<option value=""></option>' + T.options[category]
      .map((o) => `<option>${T.escape(o[0])}</option>`)
      .join("");
    units();
  }
  function units() {
    const available = $("activityType").value ? T.units(category, $("activityType").value) : [];
    const itemBasedShopping = category === "Shopping" && available.length === 1 && available[0] === "items";
    $("unit").innerHTML = '<option value=""></option>' + available
      .map((u) => `<option>${u}</option>`)
      .join("");
    $("unit").closest(".field").hidden = itemBasedShopping;
    if (itemBasedShopping) $("unit").value = "items";
  }
  function extras() {
    return {
      trips: Number($("trips").value),
      passengers: Number($("passengers").value),
      servingGrams: Number($("servingGrams").value),
    };
  }
  function visibility() {
    for (const [field, id, show] of [
      ["tripsField", "trips", category === "Transportation"],
      [
        "passengersField",
        "passengers",
        category === "Transportation",
      ],
      ["servingField", "servingGrams", $("unit").value === "servings"],
    ]) {
      $(field).hidden = !show;
      $(id).disabled = !show;
    }
    $("quantity").min = $("unit").value === "items" ? "1" : "0.01";
    $("quantity").step = $("unit").value === "items" ? "1" : "any";
    $("quantityLabel").textContent =
      category === "Transportation"
        ? "Distance"
        : category === "Shopping" && $("activityType").value && T.units(category, $("activityType").value).some((unit) => ["kg", "g"].includes(unit))
          ? "Weight"
        : $("unit").value === "servings"
          ? "Number of servings"
          : $("unit").value === "items"
            ? "Number of items"
            : category === "Energy"
              ? "Electricity (kWh)"
              : ["L", "mL"].includes($("unit").value) || $("activityType").value === "Beverages"
                ? "Volume"
                  : category === "Shopping"
                    ? ["kg", "g"].includes($("unit").value)
                      ? "Weight"
                      : "Number of items"
                    : "Weight";
  }

  function choose(c) {
    category = c;
    T.tabs($("activityTabs"), c, choose);
    $("logTitle").textContent = isAdmin ? `${c} inputs` : `${editing ? "Edit" : "Log"} ${c.toLowerCase()}`;
    $("typeLabel").textContent = c === "Transportation" ? "Travel mode" : "Activity type";
    $("quantityLabel").textContent = c === "Transportation" ? "Distance" : "Quantity";
    $("logDescription").textContent =
      c === "Transportation"
        ? "Where did today take you?"
        : "Add the details of your everyday activity.";
    types();
    resetInputs();
    update();
  }
  function resetInputs() {
    $("quantity").value = "";
    $("activityNote").value = "";
    $("trips").value = "";
    $("passengers").value = category === "Transportation" ? "1" : "";
    $("servingGrams").value = "";
  }
  function update() {
    visibility();
    const q = Number($("quantity").value),
      type = $("activityType").value;
    try {
      $("activityImpact").textContent =
        q === 0
          ? "0.000"
          : T.formatKg(T.estimate(category, type, q, $("unit").value, extras()));
    } catch {
      $("activityImpact").textContent = "—";
    }
    $("impactDescription").textContent = T.inputFormula(category, type, q, $("unit").value, extras());
    $("impactTip").textContent = T.formula(category, type);
  }

  function recent() {
    const rows = T.read()
      .filter((r) => r.date === T.today())
      .slice(0, 5);
    $("recentActivities").innerHTML = rows.length
      ? rows
          .map(
            (r) =>
              `<tr><td>${T.escape(r.note || r.type)}<span class="act-detail">${T.escape(r.quantity)} ${T.escape(r.unit)} · ${T.escape(r.type)}${r.category === "Transportation" ? ` · ${T.escape(r.passengers || 1)} passenger(s)` : ""}</span></td><td>${T.escape(r.category)}</td><td>${T.date(r.date)}</td><td>${T.formatKg(r.emissions)} kg CO₂e</td><td class="recent-actions"><button type="button" data-view="${T.escape(r.id)}">View</button> · <a href="ActivityTracking.html?edit=${encodeURIComponent(r.id)}">Edit</a> · <button type="button" data-delete="${T.escape(r.id)}">Delete</button></td></tr>`,
          )
          .join("")
      : '<tr><td colspan="5" class="empty">No activities yet today. Your first entry starts here.</td></tr>';
    const dates = new Set(T.read().map((r) => r.date));
    let streak = 0;
    const cursor = new Date(T.today() + "T12:00:00");
    const iso = () =>
      cursor.getFullYear() +
      "-" +
      String(cursor.getMonth() + 1).padStart(2, "0") +
      "-" +
      String(cursor.getDate()).padStart(2, "0");
    if (!dates.has(iso())) cursor.setDate(cursor.getDate() - 1);
    while (dates.has(iso())) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    }
    $("habitText").textContent = streak
      ? `You’ve logged ${streak} ${streak === 1 ? "day" : "days"} in a row. Keep your streak growing.`
      : "Log an activity today to start your streak.";
  }
  const draft = editing ? null : T.draft.take();
  const draftReady =
    draft &&
    T.options[draft.category]?.some((o) => o[0] === draft.type) &&
    T.units(draft.category, draft.type).includes(draft.unit);
  choose(editing?.category || (draftReady ? draft.category : category));
  if (draftReady) {
    $("activityType").value = draft.type;
    units();
    $("unit").value = draft.unit;
    $("quantity").value = draft.quantity;
    $("activityDate").value = draft.date;
    if (draft.category === "Transportation") {
      $("trips").value = 1;
      $("passengers").value = draft.passengers || 1;
    }
    update();
    $("logNotice").textContent = "Your activity from the home page is ready. Review it, then press Log activity.";
  }
  if (editing) {
    $("activityDate").value = editing.date;
    if (T.options[category].some((o) => o[0] === editing.type)) {
      $("activityType").value = editing.type;
    } else {
      $("activityType").insertAdjacentHTML(
        "afterbegin",
        '<option value="" selected disabled>Choose an updated category</option>',
      );
      $("activityType").value = "";
      $("logNotice").textContent =
        "This record used older factors. Choose a current category and review the inputs before saving.";
    }
    units();
                                                                                      
    const wanted = category === "Food" && $("activityType").value === "Beverages" ? { kg: "L", g: "mL" }[editing.unit] || editing.unit : editing.unit;
    if (T.units(category, $("activityType").value).includes(wanted))
      $("unit").value = wanted;
    $("trips").value = editing.trips || 1;
    $("passengers").value = editing.passengers || 1;
    $("servingGrams").value = editing.servingGrams || "";
    $("quantity").value = editing.quantity;
    $("activityNote").value = editing.note;
    $("logButton").textContent = "Save changes";
    update();
  }
  if (editId && !editing) {
    $("logNotice").textContent = "That record was not found. You can log a new activity.";
  }
  $("activityType").onchange = () => {
    units();
    resetInputs();
    update();
  };
  $("quantity").oninput = update;
  $("activityDate").oninput = update;
  $("unit").onchange = update;
  ["trips", "passengers", "servingGrams"].forEach((id) => ($(id).oninput = update));
  $("activityForm").onsubmit = (e) => {
    e.preventDefault();
    if (isAdmin || !$("activityForm").reportValidity()) return;
    const quantity = Number($("quantity").value);
    if (!Number.isFinite(quantity) || quantity <= 0) return;
    const fail = (message) => {
      $("logNotice").dataset.kind = "error";
      $("logNotice").textContent = message;
    };
    let row;
    try {
      row = T.entry(
        {
          category,
          type: $("activityType").value,
          quantity,
          unit: $("unit").value,
          date: $("activityDate").value,
          note: $("activityNote").value.trim(),
          ...extras(),
        },
        editing?.id,
      );
    } catch (error) {
      return fail(error.message);
    }
    try {
      T.save(row);
    } catch {
      return fail("Could not save. Browser storage may be full or disabled.");
    }
    if (editing) {
      (window.AeraTransition ? AeraTransition.go("ActivityHistory.html") : (location.href = "ActivityHistory.html"));
      return;
    }
    $("logNotice").textContent = "";
    $("activityDate").value = "";
    $("activityDate").max = T.today();
    choose("Transportation");
    recent();
    $("loggedDialog").showModal();
  };
  $("loggedDialog").addEventListener("close", () => $("activityType").focus());
  let pendingDelete;
  $("recentActivities").addEventListener("click", event => {
    const action = event.target.closest("[data-view], [data-delete]");
    if (!action) return;
    const row = T.read().find(r => r.id === (action.dataset.view || action.dataset.delete));
    if (!row) { recent(); return; }
    if (action.dataset.view) {
      $("recentDetails").innerHTML = `<h2>Activity details</h2><p><strong>${T.escape(row.note || row.type)}</strong></p><p>${T.escape(row.category)} · ${T.date(row.date)}</p><p>${T.escape(row.quantity)} ${T.escape(row.unit)} · ${T.escape(row.type)}</p>${row.category === "Transportation" ? `<p>${T.escape(row.trips || 1)} trips · ${T.escape(row.passengers || 1)} passenger(s)</p>` : ""}<p>${T.formatKg(row.emissions)} kg CO₂e</p>`;
      $("recentViewDialog").showModal();
    } else {
      pendingDelete = row.id;
      $("recentDeleteDialog").returnValue = "cancel";
      $("recentDeleteDialog").showModal();
    }
  });
  $("recentDeleteDialog").addEventListener("close", () => {
    if ($("recentDeleteDialog").returnValue !== "delete" || !pendingDelete) return;
    try {
      T.remove(pendingDelete);
      if (editing?.id === pendingDelete) { window.AeraTransition ? AeraTransition.go("ActivityTracking.html") : (location.href = "ActivityTracking.html"); return; }
      recent();
      delete $("logNotice").dataset.kind;
      $("logNotice").textContent = "Activity deleted.";
    } catch {
      $("logNotice").dataset.kind = "error";
      $("logNotice").textContent = "Unable to delete this activity. Please try again.";
    }
    pendingDelete = undefined;
  });
  if (!isAdmin) {
    window.addEventListener("storage", recent);
    recent();
  }
});
