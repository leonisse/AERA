document.addEventListener("DOMContentLoaded", () => {
  const form = document.querySelector("#activityForm, #calculatorForm");
  const notice = document.querySelector("#logNotice, #calculatorNotice");
  if (!form || !notice) return;
  form.addEventListener(
    "invalid",
    (event) => {
      const field = event.target;
      if (field !== form.querySelector(":invalid")) return;
      notice.dataset.kind = "error";
      notice.textContent = field.labels[0].textContent.trim() + " — " + field.validationMessage;
    },
    true,
  );
  form.addEventListener(
    "input",
    () => {
      notice.textContent = "";
      delete notice.dataset.kind;
    },
    true,
  );
});

document.addEventListener("DOMContentLoaded", async () => {
  const headerHost = document.getElementById("header-placeholder");
  const navHost = document.getElementById("tracker-nav-placeholder");
  if (!headerHost || !navHost) return;

  const trackerKey = "aera_tracker_nav_v3";

  const apply = (headerHtml, trackerHtml) => {
    mountHeaderHtml(headerHost, headerHtml);
    if (currentUser()?.role === "admin") return;
    navHost.innerHTML = trackerHtml;
    const activeTab = document.querySelector(
      `.tracker-nav [data-page="${document.body.dataset.page}"]`,
    );
    activeTab?.setAttribute("aria-current", "page");
    if (activeTab) {
      const strip = activeTab.parentElement;
      strip.scrollLeft = Math.max(
        0,
        activeTab.offsetLeft - strip.offsetLeft - (strip.clientWidth - activeTab.offsetWidth) / 2,
      );
    }
  };

  const cachedHeader = sessionStorage.getItem(HEADER_CACHE_KEY);
  const cachedTracker = sessionStorage.getItem(trackerKey);
  if (cachedHeader && cachedTracker) {
    apply(cachedHeader, cachedTracker);
    return;
  }

  try {
    const load = async (name) => {
      const response = await fetch(name);
      if (!response.ok) throw new Error("Could not load navigation. Please refresh.");
      return response.text();
    };
    const [headerHtml, trackerHtml] = await Promise.all([
      load("HeaderNav.html"),
      load("trackerNav.html"),
    ]);
    sessionStorage.setItem(HEADER_CACHE_KEY, headerHtml);
    sessionStorage.setItem(trackerKey, trackerHtml);
    apply(headerHtml, trackerHtml);
  } catch (error) {
    headerHost.textContent = error.message;
  }
});
