(() => {
  const $ = (s, e = document) => e.querySelector(s);
  const $$ = (s, e = document) => [...e.querySelectorAll(s)];
  const T = window.Tracker;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

                                                                                                                           
  const user = window.__aeraUser || null;
  const first = (user?.name || "").trim().split(/\s+/)[0];
  const isAdmin = user?.role === "admin";
  if (user) {
                                                                                                            
                                                                     
    $("#header-placeholder").setAttribute("data-load-header", "");
    $("#eyebrow").textContent = isAdmin ? "Admin console" : "Welcome back, " + first;
    const [primary, secondary] = isAdmin
      ? [["admin.html", "Open admin dashboard"], ["leaderboard.html", "View community ranking"]]
      : [["ActivityTracking.html", "Open my tracker"], ["overview.html", "View analytics"]];
    $("#cta").innerHTML = `<a class="btn solid lg" href="${primary[0]}">${primary[1]}</a><a class="btn ghost lg" href="${secondary[0]}">${secondary[1]}</a>`;
    $("#cta2").innerHTML = `<a class="btn light lg" href="${primary[0]}">${primary[1]}</a><a class="btn ghost-l lg" href="${secondary[0]}">${secondary[1]}</a>`;
    $("#logitGuest").hidden = true;
    $("#logit").hidden = isAdmin;
    $("#dwrap").hidden = isAdmin;
    if (isAdmin) document.querySelectorAll("[data-member-only]").forEach((el) => (el.hidden = true));
  }

                                                            
  const nav = $("#nav"), burger = $("#burger");
  burger.onclick = (e) => {
    e.stopPropagation();
    burger.setAttribute("aria-expanded", String(nav.classList.toggle("open")));
  };
  const closeMenu = () => {
    nav.classList.remove("open");
    burger.setAttribute("aria-expanded", "false");
  };
  document.addEventListener("click", closeMenu);
  document.addEventListener("keydown", (e) => e.key === "Escape" && closeMenu());
  $("#yr").textContent = new Date().getFullYear();

                                   
  const IC = {
    calc: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01"/>',
    pulse: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
    goal: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8"/>',
    chat: '<path d="M21 15a3 3 0 0 1-3 3H8l-5 4V6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3z"/><path d="M7 10h10M7 14h6"/>',
  };
  $$("[data-ic]").forEach((e) => {
    e.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[e.dataset.ic]}</svg>`;
  });

                                                                         
  const forest = AeraForest.build();
  $("#scene").innerHTML = forest.scene;
  $("#leaves").innerHTML = forest.leaves;
  $("#track").innerHTML += $("#track").innerHTML;                                          

                                                                           
  const hero = $("#top"), hdr = $("#hdr"), steps = $("#steps");
  let sy = 0, px = 0, tx = 0, frame = 0;
  const tick = () => {
    frame = 0;
    px += (tx - px) * 0.08;
    hero.style.setProperty("--px", px.toFixed(3));
    hero.style.setProperty("--sy", Math.min(sy, hero.offsetHeight));
    if (Math.abs(tx - px) > 0.002) frame = requestAnimationFrame(tick);
  };
  const kick = () => !frame && !still && (frame = requestAnimationFrame(tick));
  const onScroll = () => {
    sy = scrollY;
    hdr.classList.toggle("sc", sy > 20);
    const r = steps.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (innerHeight * 0.85 - r.top) / (r.height + 120)));
    steps.style.setProperty("--p", p.toFixed(3));
    $$("li", steps).forEach((li, i) => li.classList.toggle("on", p >= i * 0.4 + 0.1));
    kick();
  };
  addEventListener("scroll", onScroll, { passive: true });
  hero.addEventListener("pointermove", (e) => {
    tx = (e.clientX / innerWidth - 0.5) * 2;
    kick();
  });
  onScroll();

  const io = new IntersectionObserver(
    (list) => list.forEach((e) => e.isIntersecting && (e.target.classList.add("in"), io.unobserve(e.target))),
    { threshold: 0.12 },
  );
  $$(".rv").forEach((el, i) => {
    el.style.transitionDelay = (i % 3) * 90 + "ms";
    io.observe(el);
  });
  $$(".card").forEach((c) =>
    c.addEventListener("pointermove", (e) => {
      const b = c.getBoundingClientRect();
      c.style.setProperty("--mx", e.clientX - b.left + "px");
      c.style.setProperty("--my", e.clientY - b.top + "px");
    }),
  );

                                                                                                                    
  if (!T) return;
  const defaults = { Transportation: 10, Energy: 5, Food: 0.5, Waste: 1, Shopping: 1 };
  const type = $("#type"), qty = $("#qty"), pax = $("#pax"), unitSel = $("#unit"), dateEl = $("#adate"), out = $("#kg"), msg = $("#logMsg");
  let cat = T.categories[0], shown = 0, lastId = null;
  const fmt = (v) => T.formatKg(v);
  const show = (v) => {
    const from = shown, t0 = performance.now();
    shown = v;
    if (still) return void (out.textContent = fmt(v));
    const step = (t) => {
      const k = Math.min(1, (t - t0) / 450);
      out.textContent = fmt(from + (v - from) * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const isShared = () => cat === "Transportation";
  const people = () => (isShared() ? Math.max(1, Math.round(pax.value) || 1) : 1);
  const say = (html, bad) => {
    msg.className = "logmsg" + (bad ? " err" : "");
    msg.innerHTML = html;
  };
  const update = () => {
    const t = type.value, unit = unitSel.value;
    $("#pwrap").hidden = !isShared();
    $("#qlab").textContent = cat === "Transportation" ? "Distance" : cat === "Energy" ? "Electricity used" : unit === "items" ? "Number of items" : ["L", "mL"].includes(unit) ? "Volume" : "Weight";
    qty.step = unit === "items" ? "1" : "any";
    try {
      show(T.estimate(cat, t, unit === "items" ? Math.round(qty.value) : qty.value, unit, { trips: 1, passengers: people() }));
      $("#formula").textContent = T.formula(cat, t);
    } catch {}
  };
  const fillUnits = () => {
                                                                                      
    unitSel.innerHTML = T.units(cat, type.value).filter((u) => u !== "servings").map((u) => `<option>${u}</option>`).join("");
  };
  const load = () => {
    type.innerHTML = T.options[cat].map((o) => `<option>${o[0]}</option>`).join("");
    fillUnits();
    qty.value = defaults[cat];
    update();
  };
  $("#tabs").innerHTML = T.categories
    .map((c, i) => `<button type="button" role="tab" aria-selected="${i === 0}" data-c="${c}">${T.icon(i)}${c}</button>`)
    .join("");
  $("#tabs").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    cat = b.dataset.c;
    $$("#tabs button").forEach((x) => x.setAttribute("aria-selected", String(x === b)));
    load();
  };
  type.onchange = () => {
    fillUnits();
    update();
  };
  unitSel.onchange = update;
  qty.oninput = update;
  pax.oninput = update;
  dateEl.max = dateEl.value = T.today();

  const collect = () => {
    const unit = unitSel.value, q = Number(qty.value), date = dateEl.value || T.today();
    if (!(q > 0)) return say("Enter an amount greater than 0 to log it.", true);
    if (unit === "items" && !Number.isInteger(q)) return say("Enter a whole number of items.", true);
    if (date > T.today()) return say("Choose today or an earlier date.", true);
    return { category: cat, type: type.value, quantity: q, unit, date, passengers: people() };
  };

  $("#logitGuest").onclick = (e) => {
    const fields = collect();
    if (!fields) return e.preventDefault();
    T.draft.save(fields);
  };

  $("#logit").onclick = (e) => {
    const fields = collect();
    if (!fields) return;
    let row;
    try {
      row = T.entry(fields);
    } catch (err) {
      return say(T.escape(err.message), true);
    }
    try {
      T.save(row);
    } catch {
      return say("Could not save. Browser storage may be full or disabled.", true);
    }
    lastId = row.id;
    const btn = e.currentTarget;
    btn.disabled = true;
    setTimeout(() => (btn.disabled = false), 700);
    say(`Logged ✓ ${T.escape(row.quantity)} ${row.unit} · ${T.escape(row.type)} (${T.formatKg(row.emissions)} kg CO₂e) on ${T.date(row.date)}. <a href="ActivityHistory.html">View in history</a> · <button type="button" id="undo">Undo</button>`);
  };
  msg.addEventListener("click", (e) => {
    if (e.target.id !== "undo" || !lastId) return;
    try {
      T.remove(lastId);
    } catch {}
    lastId = null;
    say("Entry removed.");
  });
  load();
})();
