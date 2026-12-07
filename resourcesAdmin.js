const ResourcesAdmin = (() => {
  const { esc } = Core;
  const TOKEN_KEY = "aera_admin_token";
  const MAX_IMPORT_BYTES = 200 * 1024;

  async function request(method, path, body) {
    const token = sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY);
    let response;
    try {
      response = await fetch(path, {
        method,
        headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new Error("Couldn’t reach the AERA server. Make sure it is running, then try again.");
    }
    const data = await response.json().catch(() => ({}));
    if (response.status === 401) {
      clearSession();
      setTimeout(() => (window.AeraTransition ? AeraTransition.go("login.html") : location.assign("login.html")), 1600);
      throw new Error("Your admin session expired. Taking you to the login page…");
    }
    if (!response.ok) throw new Error(data.error || "Something went wrong. Please try again.");
    return data;
  }

  function parseBody(text) {
    const blocks = [];
    let paragraph = [];
    let list = null;
    const flush = () => {
      if (paragraph.length) blocks.push(["p", paragraph.join(" ")]);
      paragraph = [];
    };
    for (const raw of text.replace(/\r\n/g, "\n").split("\n")) {
      const line = raw.trim();
      const bullet = /^[-*•]\s+(.+)$/.exec(line);
      const heading = /^#{1,6}\s+(.+)$/.exec(line);
      if (bullet) {
        flush();
        if (!list) blocks.push(["ul", (list = [])]);
        list.push(bullet[1]);
        continue;
      }
      list = null;
      if (heading) {
        flush();
        blocks.push(["h", heading[1]]);
      } else if (line) paragraph.push(line);
      else flush();
    }
    flush();
    return blocks;
  }

  const bodyToText = (blocks) =>
    blocks
      .map(([kind, value]) => (kind === "h" ? `## ${value}` : kind === "ul" ? value.map((item) => `- ${item}`).join("\n") : value))
      .join("\n\n");

  const parseRefs = (text) =>
    text
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const match = /^(.*?)\s*\|\s*(https?:\/\/\S+)$/.exec(line);
        return match ? { t: match[1], u: match[2] } : { t: line };
      });

  const refsToText = (refs) => refs.map((ref) => (ref.u ? `${ref.t} | ${ref.u}` : ref.t)).join("\n");

  const field = (label, control, hint = "") =>
    `<label class="adm-field"><span>${label}</span>${control}${hint ? `<small>${hint}</small>` : ""}</label>`;
  const photoField = (image) =>
    `<div class="adm-field"><span>Cover photo</span><input type="file" name="photo" accept="image/jpeg,image/png,image/webp" /><div data-photo-preview-wrap>${image ? `<img src="${esc(image)}" alt="Current cover photo" style="display:block;max-width:100%;max-height:180px;object-fit:cover;border-radius:12px;margin-top:8px" />` : '<div class="adm-photo-placeholder">The category graphic will be used as the cover until you add a photo.</div>'}</div><button type="button" class="adm-link" data-remove-photo${image ? "" : " hidden"}>Remove cover photo</button><small>Optional. JPG, PNG or WebP, up to 5 MB.</small></div>`;
  function bindPhoto(form, currentImage) {
    let remove = false;
    const input = form.elements.photo;
    const preview = form.querySelector("[data-photo-preview-wrap]");
    const removeButton = form.querySelector("[data-remove-photo]");
    const placeholder = '<div class="adm-photo-placeholder">The category graphic will be used as the cover until you add a photo.</div>';
    input.addEventListener("change", () => {
      const file = input.files[0];
      if (!file) return;
      if (file.size > 5 * 1024 * 1024 || !/^image\/(jpeg|png|webp)$/.test(file.type)) {
        form.querySelector(".adm-error").textContent = file.size > 5 * 1024 * 1024 ? "Photos must be 5 MB or smaller." : "Choose a JPG, PNG, or WebP photo.";
        form.querySelector(".adm-error").hidden = false;
        input.value = "";
        return;
      }
      remove = false;
      form.querySelector(".adm-error").hidden = true;
      preview.innerHTML = `<img src="${URL.createObjectURL(file)}" alt="Selected cover photo preview" style="display:block;max-width:100%;max-height:180px;object-fit:cover;border-radius:12px;margin-top:8px" />`;
      removeButton.hidden = false;
    });
    removeButton.addEventListener("click", () => {
      remove = true;
      input.value = "";
      preview.innerHTML = placeholder;
      removeButton.hidden = true;
    });
    return async () => {
      if (remove) return "";
      const file = input.files[0];
      if (!file) return currentImage || "";
      const token = sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY);
      const response = await fetch("/api/resources/images", { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": file.type }, body: file });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "The photo could not be uploaded.");
      return result.url;
    };
  }
  const options = (list, selected) =>
    list.map((item) => `<option value="${esc(item)}"${item === selected ? " selected" : ""}>${esc(item)}</option>`).join("");

  function dialog({ title, intro = "", fields = "", submitLabel, danger = false, submit, setup }) {
    return new Promise((resolve) => {
      const el = document.createElement("dialog");
      el.className = "adm-dialog";
      el.innerHTML = `<form>
        <h2>${esc(title)}</h2>
        ${intro ? `<p class="adm-intro">${intro}</p>` : ""}
        ${fields}
        <p class="adm-error" role="alert" hidden></p>
        <div class="adm-actions">
          <button type="button" class="btn" data-cancel>Cancel</button>
          <button type="submit" class="btn ${danger ? "danger solid" : "primary"}">${esc(submitLabel)}</button>
        </div>
      </form>`;
      document.body.append(el);

      const form = el.querySelector("form");
      const error = el.querySelector(".adm-error");
      const buttons = el.querySelectorAll(".adm-actions button");
      let saved = false;

      el.addEventListener("close", () => {
        el.remove();
        resolve(saved);
      });
      el.addEventListener("click", (e) => {
        if (e.target === el) el.close();
      });
      el.querySelector("[data-cancel]").addEventListener("click", () => el.close());
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        error.hidden = true;
        buttons.forEach((button) => (button.disabled = true));
        try {
          await submit(form);
          saved = true;
          el.close();
        } catch (failure) {
          error.textContent = failure.message;
          error.hidden = false;
          buttons.forEach((button) => (button.disabled = false));
        }
      });
      setup?.(form);
      el.showModal();
    });
  }

  function importFile(form) {
    const input = form.querySelector("[data-import]");
    input.addEventListener("change", async () => {
      const [file] = input.files;
      input.value = "";
      if (!file) return;
      if (file.size > MAX_IMPORT_BYTES) {
        form.querySelector(".adm-error").textContent = "That file is too large. Keep it under 200 KB.";
        form.querySelector(".adm-error").hidden = false;
        return;
      }
      let text = (await file.text()).replace(/\r\n/g, "\n").trim();
      const heading = /^#\s+(.+)\n?/.exec(text);
      if (heading && !form.elements.title.value.trim()) {
        form.elements.title.value = heading[1].trim();
        text = text.slice(heading[0].length).trim();
      }
      form.elements.body.value = text;
      form.querySelector(".adm-error").hidden = true;
    });
  }

  function editArticle(RES, article) {
    const a = article || {
      title: "",
      cat: RES.articleCategories[0],
      author: "AERA Editorial Team",
      date: Core.today(),
      summary: "",
      body: [],
      refs: [],
      image: "",
      featured: false,
    };
    return dialog({
      title: article ? "Edit article" : "New article",
      submitLabel: article ? "Save changes" : "Publish article",
      fields: [
        field("Title", `<input name="title" required minlength="3" maxlength="140" value="${esc(a.title)}" />`),
        `<div class="adm-row">${field("Category", `<select name="cat">${options(RES.articleCategories, a.cat)}</select>`)}${field("Date", `<input name="date" type="date" required value="${esc(a.date)}" />`)}</div>`,
        field("Author", `<input name="author" required maxlength="80" value="${esc(a.author)}" />`),
        field("Summary", `<textarea name="summary" rows="3" required minlength="10" maxlength="400">${esc(a.summary)}</textarea>`, "Shown on the article cards."),
        photoField(a.image),
        field(
          'Article text <button type="button" class="adm-link" data-upload>Upload a .txt or .md file</button><input type="file" data-import accept=".txt,.md,text/plain,text/markdown" hidden />',
          `<textarea name="body" rows="10" required>${esc(bodyToText(a.body))}</textarea>`,
          "Separate paragraphs with a blank line. Start a line with ## for a heading and with - for a bullet.",
        ),
        field("References", `<textarea name="refs" rows="4">${esc(refsToText(a.refs))}</textarea>`, "One per line. Add a link after a bar, like: IPCC (2023) | https://example.org"),
        `<label class="adm-check"><input type="checkbox" name="featured"${a.featured ? " checked" : ""} /> Feature this article on the Resources overview</label>`,
      ].join(""),
      setup: (form) => {
        importFile(form);
        form.querySelector("[data-upload]").addEventListener("click", () => form.querySelector("[data-import]").click());
        form.photoResult = bindPhoto(form, a.image);
      },
      submit: async (form) => {
        const f = new FormData(form);
        const image = await form.photoResult();
        const payload = {
          title: f.get("title"),
          cat: f.get("cat"),
          date: f.get("date"),
          author: f.get("author"),
          summary: f.get("summary"),
          image,
          body: parseBody(f.get("body")),
          refs: parseRefs(f.get("refs")),
          featured: f.has("featured"),
        };
        return request(article ? "PUT" : "POST", `/api/resources/articles${article ? `/${encodeURIComponent(article.id)}` : ""}`, payload);
      },
    });
  }

  const remove = (kind, item) =>
    dialog({
      title: `Delete this ${kind}?`,
      intro: `“${esc(item.title)}” will disappear for every user and can’t be recovered.`,
      submitLabel: "Delete",
      danger: true,
      submit: () => request("DELETE", `/api/resources/${kind}s/${encodeURIComponent(item.id)}`),
    });

  const saveCalculations = (doc) => request("PUT", "/api/resources/calculations", doc);

  return { editArticle, remove, saveCalculations };
})();
