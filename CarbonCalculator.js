document.addEventListener("DOMContentLoaded", () => {
  const T = Tracker,
    $ = (id) => document.getElementById(id);
  let step = 0,
    logged = false;
  const draft = Object.fromEntries(
    T.categories.map((c) => [
      c,
      {
        type: "",
        quantity: "",
        unit: "",
        trips: "",
        passengers: "",
        servingGrams: "",
      },
    ]),
  );
  const days = 31;
  function totals() {
    if (logged) {
      const rows = T.read().filter((r) => r.date.startsWith(T.today().slice(0, 7)));
      return T.categories.map((c) =>
        rows.filter((r) => r.category === c).reduce((s, r) => s + Number(r.emissions), 0),
      );
    }
    return T.categories.map((c, i) => {
      if (i !== step) return 0;
      const d = draft[c];
      return T.estimate(c, d.type, d.quantity, d.unit, d) * days;
    });
  }
  function preview() {
    const values = totals(),
      total = values.reduce((s, v) => s + v, 0),
      max = Math.max(...values, 1);
    $("monthlyTotal").textContent = T.formatKg(total);
    $("breakdown").innerHTML = T.categories
      .map((c, i) =>
        !logged && i !== step
          ? ""
          : `<div class="breakdown-item"><div class="breakdown-label"><span>${c}</span><span>${T.formatKg(values[i])} kg</span></div><div class="bar"><span style="width:${(values[i] / max) * 100}%"></span></div></div>`,
      )
      .join("");
    $("estimateBadge").textContent = logged ? "LOGGED THIS MONTH" : "ESTIMATE PREVIEW";
    $("estimateCaption").textContent = logged
      ? "Total logged this month (not a projection)"
      : `Estimated monthly footprint · ${T.categories[step]}`;
  }

  function render() {
    const c = T.categories[step],
      d = draft[c];
    const availableUnits = d.type ? T.units(c, d.type) : [];
    const itemBasedShopping = c === "Shopping" && availableUnits.length === 1 && availableUnits[0] === "items";
    if (itemBasedShopping) d.unit = "items";
    T.tabs($("calculatorTabs"), c, (next) => {
      step = T.categories.indexOf(next);
      logged = false;
      $("calculatorNotice").textContent = "";
      render();
    });
    $("stepTitle").textContent = c;
    $("stepDescription").textContent =
      "This category’s monthly preview uses 31 days.";
    const select = (id, label, values, value) =>
      `<div class="field"><label for="${id}">${label}</label><select id="${id}" data-key="${id}" required><option value=""></option>${values.map((v) => `<option value="${T.escape(v)}" ${String(v) === String(value) ? "selected" : ""}>${T.escape(v)}</option>`).join("")}</select></div>`;
    const number = (id, label, value, min = 0, increment = "any") =>
      `<div class="field"><label for="${id}">${label}</label><input id="${id}" data-key="${id}" type="number" min="${min}" max="1000000" step="${increment}" required value="${T.escape(value)}"></div>`;
    $("calculatorFields").innerHTML =
      select(
        "type",
        c === "Transportation"
          ? "Vehicle category"
          : c === "Energy"
            ? "Electricity method"
            : "Category",
        T.options[c].map((o) => o[0]),
        d.type,
      ) +
      number(
        "quantity",
        c === "Transportation"
          ? "Distance per trip"
          : c === "Energy"
            ? "Daily electricity used (kWh)"
            : c === "Shopping" && availableUnits.some((unit) => ["kg", "g"].includes(unit))
              ? "Weight per day"
            : c === "Shopping" && d.unit === "items"
              ? "Number of items"
            : d.unit === "servings"
              ? "Servings per day"
              : d.unit === "items"
                ? "Items per day"
                : d.type === "Beverages" || ["L", "mL"].includes(d.unit)
                  ? "Volume per day"
                  : c === "Shopping"
                    ? "Number of items"
                    : "Weight per day",
        d.quantity,
        d.unit === "items" ? 1 : 0.000001,
        d.unit === "items" ? "1" : "any",
      ) +
      (itemBasedShopping ? "" : select("unit", "Unit", availableUnits, d.unit)) +
      (c === "Transportation" ? number("trips", "Trips per day", d.trips, 1, "1") : "") +
      (c === "Transportation"
        ? number("passengers", "People sharing the trip (including you)", d.passengers, 1, "1")
        : "") +
      (d.unit === "servings"
        ? number("servingGrams", "Weight per serving (g)", d.servingGrams, 0.01)
        : "") +
      `<p class="small field full" id="calculatorFormula">${T.inputFormula(c, d.type, d.quantity, d.unit, d)}</p>`;
    safePreview();
  }
  function safePreview() {
    const formula = $("calculatorFormula");
    if (formula) formula.textContent = T.inputFormula(T.categories[step], draft[T.categories[step]].type, draft[T.categories[step]].quantity, draft[T.categories[step]].unit, draft[T.categories[step]]);
    try {
      if (!logged && $("calculatorForm").querySelector(":invalid")) {
        $("estimateBadge").textContent = "ESTIMATE PREVIEW";
        $("estimateCaption").textContent = "Estimated monthly footprint";
        $("monthlyTotal").textContent = "—";
        $("breakdown").replaceChildren();
        return;
      }
      preview();
    } catch {
      $("monthlyTotal").textContent = "—";
      $("breakdown").innerHTML =
        '<p class="small">Complete the amount and serving weight to calculate.</p>';
    }
  }
  $("calculatorFields").oninput = (e) => {
    const k = e.target.dataset.key;
    if (!k) return;
    const c = T.categories[step],
      d = draft[c];
    d[k] = e.target.value;
    logged = false;
    if (k === "type") {
      Object.assign(d, { unit: "", quantity: "", trips: "", passengers: "", servingGrams: "" });
    }
    if (k === "type" || k === "unit") render();
    else safePreview();
  };
  $("calculatorForm").onsubmit = (e) => {
    e.preventDefault();
    if (!$("calculatorForm").reportValidity()) return;
    const category = T.categories[step],
      d = draft[category];
    if (Number(d.quantity) <= 0) {
      $("calculatorNotice").textContent = "Enter an amount greater than zero to log this category.";
      return;
    }
    try {
      const emissions = T.estimate(category, d.type, d.quantity, d.unit, d);
      T.save({
        id: crypto.randomUUID(),
        category,
        type: d.type,
        quantity: Number(d.quantity),
        unit: d.unit,
        trips: Number(d.trips),
        passengers: Number(d.passengers),
        servingGrams: Number(d.servingGrams),
        date: T.today(),
        note: "",
        factorVersion: T.version,
        factor: T.options[category].find((o) => o[0] === d.type)[1],
        emissions,
      });
      for (const key of Object.keys(d)) d[key] = "";
      logged = false;
      render();
      delete $("calculatorNotice").dataset.kind;
      $("calculatorNotice").textContent =
        category +
        " logged for today (" +
        T.formatKg(emissions) +
        " kg CO₂e). No other categories were logged.";
    } catch {
      $("calculatorNotice").dataset.kind = "error";
      $("calculatorNotice").textContent =
        "Unable to log. Check this category’s inputs and browser storage.";
    }
  };
  $("useLogged").onclick = () => {
    logged = true;
    delete $("calculatorNotice").dataset.kind;
    safePreview();
    $("calculatorNotice").textContent =
      "This month’s saved activity totals. Older records retain their original factors.";
  };
  render();
});
