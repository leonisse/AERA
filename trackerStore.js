                                                                                             
                                                                                        
(typeof window !== "undefined" ? window : module.exports).Tracker = (() => {
  const key = "aera.activities.v1";
  const categories = ["Transportation", "Waste", "Energy", "Food", "Shopping"];
  const options = {
    Transportation: [
      ["Motorcycle", 0.266, "km"],
      ["Tricycle", 0.266, "km"],
      ["Car", 0.319, "km"],
      ["Taxi", 0.292, "km"],
      ["Jeepney", 0.415, "km"],
      ["Bus", 1.097, "km"],
      ["UV/Van", 0.415, "km"],
      ["Bicycle", 0, "km"],
      ["Walking", 0, "km"],
    ],
    Energy: [["Daily Electricity Usage", 0.7, "kWh"]],
    Food: [
      ["High-Impact Meat (Beef)", 27, "kg"],
      ["Medium-Impact Meat (Pork)", 8, "kg"],
      ["Low-Impact Meat (Chicken)", 6, "kg"],
      ["Seafood", 5, "kg"],
      ["Dairy & Eggs", 4, "kg"],
      ["Grains & Staples", 2.5, "kg"],
      ["Fruits & Vegetables", 0.9, "kg"],
      ["Legumes & Plant-Based", 1, "kg"],
      ["Processed & Packaged Foods", 2.5, "kg"],
      ["Sweets & Desserts", 5, "kg"],
      ["Beverages", 1.5, "L"],
    ],
    Shopping: [
      ["Clothing & Footwear", 15, "items"],
      ["Electronics", 100, "items"],
      ["Furniture", 50, "items"],
      ["Household Products", 5, "items"],
      ["Personal Care", 2, "items"],
      ["Paper Products", 1.5, "kg"],
      ["Plastic Products", 3, "kg"],
      ["Other Retail Goods", 5, "items"],
    ],
    Waste: [
      ["Food Waste", 0.5, "kg"],
      ["Paper & Cardboard", 1.5, "kg"],
      ["Plastic", 3, "kg"],
      ["Glass", 0.9, "kg"],
      ["Metal", 2, "kg"],
      ["Textiles", 5, "kg"],
      ["Electronic Waste", 20, "kg"],
      ["Mixed/General Waste", 2, "kg"],
    ],
  };
  const privateVehicles = ["Motorcycle", "Car", "Taxi"];
  const version = "aera-factors-v2";
  const formatKg = (value) => (Number(value) || 0).toFixed(2);

  const units = (category, type) => {
    const base = options[category]?.find((o) => o[0] === type)?.[2];
    return base === "km"
      ? ["km", "miles"]
      : base === "L"
        ? ["L", "mL"]
        : base === "kg"
          ? category === "Food"
            ? ["kg", "g", "servings"]
            : ["kg", "g"]
          : [base || "kg"];
  };

  function estimate(category, type, quantity, unit, extra = {}) {
    const option = options[category]?.find((o) => o[0] === type);
                                                                                                           
    const legacyDrink =
      category === "Food" && type === "Beverages" && ["kg", "g", "servings"].includes(unit);
    if (!option || !(units(category, type).includes(unit) || legacyDrink))
      throw new Error("Choose a category and matching unit.");
    let amount = Number(quantity);
    if (!Number.isFinite(amount) || amount < 0) throw new Error("Enter a valid amount.");
    if (unit === "items" && !Number.isInteger(amount))
      throw new Error("Enter a whole number of items.");
    if (unit === "miles") amount *= 1.609344;
    if (unit === "g" || unit === "mL") amount /= 1000;
    if (unit === "servings") {
      const grams = Number(extra.servingGrams);
      if (!Number.isFinite(grams) || grams <= 0)
        throw new Error("Enter the weight of one serving in grams.");
      amount *= grams / 1000;
    }
    if (category === "Transportation") {
      const trips = Number(extra.trips ?? 1);
      if (!Number.isInteger(trips) || trips < 1)
        throw new Error("Trips must be a positive whole number.");
      const p = Number(extra.passengers ?? 1);
      if (!Number.isInteger(p) || p < 1)
        throw new Error("Passengers must be a positive whole number.");
      amount *= trips;
      if (privateVehicles.includes(type)) {
        amount /= p;
      }
    }
    return Number((amount * option[1]).toFixed(2));
  }

  function entry(fields, id = crypto.randomUUID()) {
    const { category, type, quantity, unit, date, note = "", trips = 1, passengers = 1, servingGrams = 0 } = fields;
    const option = options[category]?.find((o) => o[0] === type);
    return {
      id,
      category,
      type,
      quantity,
      unit,
      date,
      note,
      trips,
      passengers,
      servingGrams,
      factorVersion: version,
      factor: option?.[1],
      emissions: estimate(category, type, quantity, unit, { trips, passengers, servingGrams }),
    };
  }

  function formula(category, type) {
    const option = options[category]?.find((o) => o[0] === type);
    if (!option) return "";
    if (category === "Transportation")
      return privateVehicles.includes(type)
        ? "Distance (km) × trips × " + option[1] + " ÷ passengers"
        : "Distance (km) × trips × " + option[1] + " (per-passenger factor; no further division)";
    return (
      (option[2] === "items"
        ? "Items"
        : option[2] === "kWh"
          ? "kWh"
          : option[2] === "L"
            ? "Volume (L)"
            : "Weight (kg)") +
      " × " +
      option[1] +
      " = kg CO₂e"
    );
  }

  function inputFormula(category, type, quantity, unit, extra = {}) {
    const option = options[category]?.find((o) => o[0] === type);
    const amount = Number(quantity);
    if (!option || !Number.isFinite(amount) || amount <= 0 || !unit) return formula(category, type);
    const shown = (value) => String(Number(value));
    const factor = shown(option[1]);
    if (category === "Transportation") {
      const trips = Number(extra.trips);
      const passengers = Number(extra.passengers);
      if (!Number.isInteger(trips) || trips < 1 || !Number.isInteger(passengers) || passengers < 1) return formula(category, type);
      const pieces = [`${shown(amount)} ${unit}`];
      if (unit === "miles") pieces.push("× 1.609344 km/mile");
      pieces.push(`× ${shown(trips)} trips`, `× ${factor} kg CO₂e/km`);
      if (privateVehicles.includes(type)) pieces.push(`÷ ${shown(passengers)} passenger(s)`);
      else pieces.push(`(${shown(passengers)} passenger(s) recorded; factor is per passenger)`);
      return pieces.join(" ");
    }
    const unitLabel = unit === "items" ? "item(s)" : unit;
    const pieces = [`${shown(amount)} ${unitLabel}`];
    if (unit === "g" || unit === "mL") pieces.push("÷ 1,000");
    if (unit === "servings") {
      const grams = Number(extra.servingGrams);
      if (!Number.isFinite(grams) || grams <= 0) return formula(category, type);
      pieces.push(`× ${shown(grams)} g ÷ 1,000`);
    }
    pieces.push(`× ${factor} kg CO₂e/${option[2] === "items" ? "item" : option[2]}`);
    return pieces.join(" ");
  }

  const paths = [
    '<rect x="6" y="3" width="12" height="15" rx="5"/><path d="M8 21l2-3m6 3-2-3M8 9h8M9 14h.01M15 14h.01"/>',
    '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6"/>',
    '<path d="m13 2-9 12h7l-1 8 10-12h-8z"/>',
    '<path d="M4 3v7q3 4 6 0V3M7 3v19M17 22V3q-5 2-4 11h4"/>',
    '<rect x="4" y="3" width="16" height="19" rx="3"/><path d="M8 7q4 7 8 0"/>',
  ];

  const icon = (index) =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[index]}</svg>`;

  const getActiveUserKey = () => {
    try {
      const sessionId =
        sessionStorage.getItem("aera_session") || localStorage.getItem("aera_session");
      if (!sessionId) return null;
      const users = JSON.parse(localStorage.getItem("aera_users") || "{}");
      if (users[sessionId]) return `${key}.${sessionId}`;
      const match = Object.keys(users).find(
        (k) => users[k]?.email === sessionId || users[k]?.id === sessionId,
      );
      return match ? `${key}.${match}` : null;
    } catch {
      return null;
    }
  };

  const read = () => {
    const userKey = getActiveUserKey();
    if (!userKey) return [];
    try {
      const current = JSON.parse(localStorage.getItem(userKey) || "[]");
      const legacyRaw = localStorage.getItem(key);
      if (legacyRaw) {
        const legacy = JSON.parse(legacyRaw);
        if (Array.isArray(legacy) && legacy.length) {
          const seen = new Set(current.map((r) => r.id));
          const merged = [...current, ...legacy.filter((r) => !seen.has(r.id))];
          localStorage.setItem(userKey, JSON.stringify(merged));
          localStorage.removeItem(key);
          return merged;
        }
        localStorage.removeItem(key);
      }
      return current;
    } catch {
      return [];
    }
  };

  const write = (rows) => {
    const userKey = getActiveUserKey();
    if (!userKey) return;
    const serialized = JSON.stringify(rows);
    localStorage.setItem(userKey, serialized);
    window.AeraSync?.save(userKey, serialized);
  };

  const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };

                                                                                                     
  const draftKey = "aera.tryit.draft";
  const draft = {
    save(fields) {
      try {
        sessionStorage.setItem(draftKey, JSON.stringify(fields));
      } catch {}
    },
    exists() {
      try {
        return sessionStorage.getItem(draftKey) !== null;
      } catch {
        return false;
      }
    },
    take() {
      try {
        const raw = sessionStorage.getItem(draftKey);
        sessionStorage.removeItem(draftKey);
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    },
  };

  const escape = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );

  const date = (value) =>
    new Date(`${value}T12:00:00`).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });

  const tabs = (host, active, change) => {
    host.innerHTML = categories
      .map(
        (c, i) =>
          `<button type="button" class="category-tab" role="tab" aria-selected="${c === active}" data-category="${c}">${icon(i)}<span>${c}</span></button>`,
      )
      .join("");
    host.querySelectorAll("button").forEach((b) => (b.onclick = () => change(b.dataset.category)));
  };

  return {
    categories,
    options,
    units,
    privateVehicles,
    version,
    estimate,
    formatKg,
    entry,
    draft,
    formula,
    inputFormula,
    icon,
    read,
    write,
    today,
    escape,
    date,
    tabs,
    save(row) {
      const rows = read();
      const i = rows.findIndex((r) => r.id === row.id);
      if (i < 0) rows.unshift(row);
      else rows[i] = row;
      write(rows);
    },
    remove(id) {
      write(read().filter((r) => r.id !== id));
    },
  };
})();
