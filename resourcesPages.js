(async () => {
  const { esc, art, fmtDate, subnav, today, T } = Core;
  const page = document.body.dataset.page;
  const app = document.getElementById("app");
  const q = new URLSearchParams(location.search);
  const isAdmin = Core.user()?.role === "admin";
  const ICON = {
    hub: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    doc: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h7"/>',
    calc: '<rect x="4" y="2" width="16" height="20" rx="2"/><line x1="8" y1="6" x2="16" y2="6"/><line x1="8" y1="11" x2="10" y2="11"/><line x1="14" y1="11" x2="16" y2="11"/><line x1="8" y1="15" x2="10" y2="15"/><line x1="14" y1="15" x2="16" y2="15"/><line x1="8" y1="19" x2="16" y2="19"/>',
  };

  document.getElementById("subnav").innerHTML = subnav(
    "Resources",
    [
      ["resources.html", "resources", "Overview", ICON.hub],
      ["articles.html", "articles", "Articles", ICON.doc],
      ["calculations.html", "calculations", "Calculations", ICON.calc],
    ],
    page === "article" ? "articles" : page
  );

  let RES;
  const state = { articleCat: "All", term: "", calcCat: "All", draft: null };

  const articleLink = (id) => `article.html?id=${encodeURIComponent(id)}`;
  const byId = (id) => RES.articles.find((a) => a.id === id);
  const hydrateCalculations = (doc) => {
    doc.categories.forEach((d) => {
      d.sectionTitle ||= `${d.cat} emissions`;
      d.factorsTitle ||= "Emission factors used in AERA";
      d.referencesTitle ||= "Supporting references";
      if (!d.table) {
        d.table = {
          headers: ["Activity type", "Emission factor", "Allocation / unit basis"],
          rows: (T.options[d.cat] || []).map(([type, factor, unit]) => {
            const basis = d.cat === "Transportation"
              ? T.privateVehicles.includes(type) ? "Vehicle-km (÷ passengers)" : "Per passenger-km"
              : `Per ${unit === "items" ? "item" : unit}`;
            return [type, `${factor} kg CO₂e / ${unit === "items" ? "item" : unit}`, basis];
          }),
        };
      }
    });
    return doc;
  };
  const meta = (a) => `${fmtDate(a.date)} · ${esc(a.author)}`;
  const articleCard = (a) =>
    `<a class="x-card" href="${articleLink(a.id)}">${art(a.cat, a.id, false, a.image)}<div class="x-body"><span class="x-tag">${esc(a.cat)}</span><h3>${esc(a.title)}</h3><p>${esc(a.summary)}</p><span class="x-meta">${meta(a)}</span><span class="x-more">Read article →</span></div></a>`;
  const featured = (a) =>
    `<a class="x-card x-feature" href="${articleLink(a.id)}">${art(a.cat, a.id, false, a.image)}<div class="x-body"><span class="x-tag">Featured · ${esc(a.cat)}</span><h2>${esc(a.title)}</h2><p>${esc(a.summary)}</p><span class="x-meta">${meta(a)}</span><span class="x-more">Read article →</span></div></a>`;
  const head = (eyebrow, title, sub, actions = "", attrs = ["", ""]) =>
    `<p class="eyebrow">${eyebrow}</p><div class="x-head"><div><h1${attrs[0]}>${title}</h1><p class="subtitle"${attrs[1]}>${sub}</p></div>${actions}</div>`;
  const chips = (list, active, counts) =>
    `<div class="x-chips" role="group" aria-label="Filter by category">${["All", ...list]
      .map(
        (c) =>
          `<button type="button" data-c="${esc(c)}" aria-pressed="${c === active}">${esc(c)}${counts ? ` (${c === "All" ? counts.total : counts[c] || 0})` : ""}</button>`
      )
      .join("")}</div>`;

  const adminButton = (action, kind, label, extra = "") =>
    `<button type="button" class="btn ${extra}" data-adm="${action}" data-kind="${kind}">${label}</button>`;
  const managed = (kind, item, html) =>
    isAdmin
      ? `<div class="adm-wrap">${html}<div class="adm-tools"><button type="button" data-adm="edit" data-kind="${kind}" data-id="${esc(item.id)}">Edit</button><button type="button" class="danger" data-adm="delete" data-kind="${kind}" data-id="${esc(item.id)}">Delete</button></div></div>`
      : html;

  const renderResources = () => {
    const feat = RES.articles.find((a) => a.featured) || RES.articles[0];
    document.title = "Resources | AERA";
    app.innerHTML =
      head(
        "Resources / Overview",
        "Learn, then lighten your footprint.",
        "Plain-language resources about climate change, carbon emissions and everyday sustainable living."
      ) +
      (feat ? featured(feat) : "") +
      `<div class="x-grid" style="margin-bottom:26px">
        <a class="x-card" href="articles.html"><div class="x-body" style="padding:26px"><span class="x-tag">${RES.articles.length} articles</span><h3 style="font-size:22px">Environmental articles</h3><p>Longer reads with sources, written for everyday readers and grounded in the Philippine context.</p><span class="x-more">Browse articles →</span></div></a>
        <a class="x-card" href="calculations.html"><div class="x-body" style="padding:26px"><span class="x-tag">${RES.calculations.categories.length} categories</span><h3 style="font-size:22px">Calculations &amp; sources</h3><p>See every emission factor, formula, and peer-reviewed reference behind AERA's carbon estimates.</p><span class="x-more">View methodology →</span></div></a>
      </div>
      <h2 style="margin:0 0 14px">Explore by topic</h2><div class="x-grid">${RES.articleCategories.map((c) => `<a class="x-card" href="articles.html?cat=${encodeURIComponent(c)}">${art(c, c)}<div class="x-body"><h3>${esc(c)}</h3><span class="x-more">Browse articles →</span></div></a>`).join("")}</div>`;
  };

  const renderArticles = () => {
    document.title = "Environmental articles | AERA";
    app.innerHTML =
      head(
        "Resources / Articles",
        "Understand the why behind the what.",
        isAdmin
          ? "Educational articles on carbon emissions and sustainable living. Publish, edit or remove articles for everyone."
          : "Educational articles on carbon emissions and sustainable living, each with its sources.",
        isAdmin ? adminButton("new", "article", "New article", "primary") : "",
      ) +
      `<label class="x-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="s" type="search" placeholder="Search articles" aria-label="Search articles" value="${esc(state.term)}"></label><div id="chips"></div><div id="feat"></div><div class="x-grid" id="list"></div>`;
    const drawList = () => {
      const t = state.term.trim().toLowerCase();
      const list = RES.articles.filter(
        (a) =>
          (state.articleCat === "All" || a.cat === state.articleCat) &&
          (!t || [a.title, a.summary, a.cat, a.author].join(" ").toLowerCase().includes(t))
      );
      const feat = !t && state.articleCat === "All" ? RES.articles.find((a) => a.featured) : null;
      document.getElementById("chips").innerHTML = chips(RES.articleCategories, state.articleCat);
      document.getElementById("feat").innerHTML = feat ? managed("article", feat, featured(feat)) : "";
      const rest = list.filter((a) => a !== feat);
      document.getElementById("list").innerHTML = rest.length
        ? rest.map((a) => managed("article", a, articleCard(a))).join("")
        : feat
          ? ""
          : '<div class="x-empty" style="grid-column:1/-1">No articles match. Try a different word or category.</div>';
    };
    document.getElementById("s").addEventListener("input", (e) => {
      state.term = e.target.value;
      drawList();
    });
    document.getElementById("chips").addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (b) {
        state.articleCat = b.dataset.c;
        drawList();
      }
    });
    drawList();
  };

  const renderArticle = () => {
    const a = byId(q.get("id"));
    if (!a) {
      document.title = "Article not found | AERA";
      app.innerHTML =
        '<div class="x-empty">That article could not be found. <a href="articles.html">Browse all articles</a>.</div>';
      return;
    }
    document.title = a.title + " | AERA";
    const related = [
      ...RES.articles.filter((r) => r.id !== a.id && r.cat === a.cat),
      ...RES.articles.filter((r) => r.id !== a.id && r.cat !== a.cat),
    ].slice(0, 3);
    const body = a.body
      .map(([k, v]) =>
        k === "h"
          ? `<h2>${esc(v)}</h2>`
          : k === "p"
            ? `<p>${esc(v)}</p>`
            : `<ul>${v.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`
      )
      .join("");
    const adminBar = isAdmin
      ? `<div class="adm-bar"><span>Admin</span><button type="button" class="btn" data-adm="edit" data-kind="article" data-id="${esc(a.id)}">Edit article</button><button type="button" class="btn danger" data-adm="delete" data-kind="article" data-id="${esc(a.id)}">Delete article</button></div>`
      : "";
    app.innerHTML = `<p class="x-crumb"><a href="resources.html">Resources</a> / <a href="articles.html">Articles</a> / ${esc(a.cat)}</p>
      ${adminBar}<span class="x-tag">${esc(a.cat)}</span><h1 style="max-width:820px;margin:10px 0 8px">${esc(a.title)}</h1>
      <p class="x-meta" style="font-size:14px;margin:0 0 20px">By ${esc(a.author)} · ${fmtDate(a.date)}</p>
      ${art(a.cat, a.id, true, a.image)}
      <article class="x-prose" style="margin-top:26px">${body}
      <div class="x-note">This is an educational summary. Figures are approximate and drawn from the sources below.</div>
      ${
        a.refs.length
          ? `<h2>References and sources</h2><ol class="x-refs">${a.refs
              .map(
                (r) =>
                  `<li>${esc(r.t)}${r.u ? ` <a href="${esc(r.u)}" target="_blank" rel="noopener noreferrer">Open source ↗</a>` : ""}</li>`
              )
              .join("")}</ol>`
          : ""
      }
      </article>
      ${related.length ? `<h2 style="margin:40px 0 14px">Related articles</h2><div class="x-grid">${related.map(articleCard).join("")}</div>` : ""}`;
  };

  const renderCalculations = () => {
    document.title = "Calculations & References | AERA";
    const editing = Boolean(state.draft);
    const doc = state.draft || RES.calculations;
    const cats = doc.categories.map((d) => d.cat);
    const field = (path) =>
      editing ? ` contenteditable="true" spellcheck="true" data-path="${esc(JSON.stringify(path))}"` : "";
    const bold = (text) => esc(text).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");

    const renderCategory = (d, i) => {
      const rows = d.table.rows.map((row, j) => `<tr>
        <td><strong><span${field(["categories", i, "table", "rows", j, 0])}>${esc(row[0])}</span></strong></td>
        <td class="num"><span${field(["categories", i, "table", "rows", j, 1])}>${esc(row[1])}</span></td>
        <td><span${field(["categories", i, "table", "rows", j, 2])}>${esc(row[2])}</span></td>
      </tr>`).join("");

      return `<section class="x-card x-calc-card" id="calc-${esc(d.cat.toLowerCase())}">
        <div class="x-body x-calc-body">
          <div class="x-calc-top">
            <span class="x-tag">${esc(d.cat)}</span>
            <span class="x-meta">${(T.options[d.cat] || []).length} emission ${(T.options[d.cat] || []).length === 1 ? "factor" : "factors"}</span>
          </div>
          <h2${field(["categories", i, "sectionTitle"])}>${esc(d.sectionTitle)}</h2>
          <p class="x-calc-lead"${field(["categories", i, "summary"])}>${esc(d.summary)}</p>

          <div class="x-formula-grid">
            ${d.formulas
              .map(
                (f, j) => `<div class="x-formula-box">
                  <small${field(["categories", i, "formulas", j, "label"])}>${esc(f.label)}</small>
                  <code${field(["categories", i, "formulas", j, "eq"])}>${esc(f.eq)}</code>
                  <p${field(["categories", i, "formulas", j, "note"])}>${esc(f.note)}</p>
                </div>`
              )
              .join("")}
          </div>

          <h3 class="x-calc-sub"${field(["categories", i, "factorsTitle"])}>${esc(d.factorsTitle)}</h3>
          <div class="x-scroll">
            <table class="x-calc-table">
              <thead>
                <tr>
                  ${d.table.headers.map((value, j) => `<th${field(["categories", i, "table", "headers", j])}>${esc(value)}</th>`).join("")}
                </tr>
              </thead>
              <tbody>${rows}</tbody>
            </table>
          </div>

          ${
            d.notes.length
              ? `<div class="x-note x-calc-notes"><ul>${d.notes.map((n, j) => `<li${field(["categories", i, "notes", j])}>${esc(n)}</li>`).join("")}</ul></div>`
              : ""
          }

          <h3 class="x-calc-sub"${field(["categories", i, "referencesTitle"])}>${esc(d.referencesTitle)}</h3>
          <ol class="x-refs x-calc-refs">
            ${d.refs
              .map(
                (r, j) =>
                  `<li><span${field(["categories", i, "refs", j, "cite"])}>${esc(r.cite)}</span> <a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">View source ↗</a></li>`
              )
              .join("")}
          </ol>
        </div>
      </section>`;
    };

    app.innerHTML =
      (editing
        ? `<div class="adm-editbar" role="region" aria-label="Editing calculation text"><span>Editing text · changes apply to every user</span><span class="adm-msg" id="calcMsg" role="status"></span><button type="button" class="btn" data-calc="cancel">Cancel</button><button type="button" class="btn primary" data-calc="save">Save changes</button></div>`
        : "") +
      head(
        "Resources / Calculations",
        esc(doc.title),
        esc(doc.subtitle),
        isAdmin && !editing ? `<button type="button" class="btn primary" data-calc="edit">Edit text</button>` : "",
        [field(["title"]), field(["subtitle"])],
      ) +
      `<div class="x-note" style="margin:0 0 22px"><strong>Core methodology:</strong> <span${field(["methodology"])}>${editing ? esc(doc.methodology) : bold(doc.methodology)}</span>${editing ? '<small class="adm-hint">Wrap words in ** ** to make them bold.</small>' : ""}</div>` +
      (editing ? "" : `<div id="chips"></div>`) +
      `<div class="x-calc-stack" id="calcList"></div>`;

    const drawList = () => {
      if (!editing) document.getElementById("chips").innerHTML = chips(cats, state.calcCat);
      document.getElementById("calcList").innerHTML = doc.categories
        .map((d, i) => [d, i])
        .filter(([d]) => editing || state.calcCat === "All" || d.cat === state.calcCat)
        .map(([d, i]) => renderCategory(d, i))
        .join("");
    };
    document.getElementById("chips")?.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (b) {
        state.calcCat = b.dataset.c;
        drawList();
      }
    });
    drawList();
  };

  const views = {
    resources: renderResources,
    articles: renderArticles,
    article: renderArticle,
    calculations: renderCalculations,
  };
  const draw = () => views[page]();

  const load = async () => {
    const response = await fetch("/api/resources", { cache: "no-store" });
    if (!response.ok) throw new Error("Could not load resources.");
    RES = await response.json();
    hydrateCalculations(RES.calculations);
  };

  const goTo = (url) => (window.AeraTransition ? AeraTransition.go(url) : location.assign(url));

  const setPath = (target, path, value) => {
    const last = path.pop();
    path.reduce((node, key) => node[key], target)[last] = value;
  };

  const saveCalculationText = async (button) => {
    const draft = structuredClone(state.draft);
    app.querySelectorAll("[data-path]").forEach((el) => setPath(draft, JSON.parse(el.dataset.path), el.textContent.replace(/\s+/g, " ").trim()));
    button.disabled = true;
    try {
      RES.calculations = await ResourcesAdmin.saveCalculations(draft);
      state.draft = null;
      draw();
      Core.toast("Calculation text updated for everyone.");
    } catch (error) {
      document.getElementById("calcMsg").textContent = error.message;
      button.disabled = false;
    }
  };

  if (isAdmin) {
    app.addEventListener("click", async (e) => {
      const calc = e.target.closest("[data-calc]")?.dataset.calc;
      if (calc === "edit") state.draft = structuredClone(RES.calculations);
      if (calc === "cancel") state.draft = null;
      if (calc === "save") return saveCalculationText(e.target.closest("[data-calc]"));
      if (calc) return draw();

      const button = e.target.closest("[data-adm]");
      if (!button) return;
      const { adm, kind, id } = button.dataset;
      if (kind !== "article") return;
      const item = byId(id);
      if (!item && adm !== "new") {
        await load();
        return draw();
      }
      const changed =
        adm === "delete"
          ? await ResourcesAdmin.remove(kind, item)
          : await ResourcesAdmin.editArticle(RES, item);
      if (!changed) return;
      if (adm === "delete" && page === "article") return goTo("articles.html");
      await load();
      draw();
    });

    app.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && e.target.matches("[data-path]")) e.preventDefault();
    });
    app.addEventListener("paste", (e) => {
      if (!e.target.closest("[data-path]")) return;
      e.preventDefault();
      document.execCommand("insertText", false, e.clipboardData.getData("text/plain").replace(/\s+/g, " "));
    });
  }

  app.innerHTML = '<div class="x-empty">Loading…</div>';
  try {
    await load();
  } catch {
    app.innerHTML =
      '<div class="x-empty">Resources are unavailable right now. Make sure the AERA server is running, then refresh the page.</div>';
    return;
  }
  state.calcCat = RES.calculations.categories.some((d) => d.cat === q.get("cat")) ? q.get("cat") : "All";
  draw();
})();
