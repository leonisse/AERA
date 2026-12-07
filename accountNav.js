const accountNav = document.getElementById("account-navigation");
if (currentUser()?.role === "admin") accountNav.remove();
else {
  accountNav.innerHTML = `
    <nav class="tracker-nav" aria-label="Your account">
      <div class="tracker-nav-inner">
        <span class="tracker-label"><span class="tracker-dot" aria-hidden="true"></span>Your account</span>
        <a href="profile.html" data-section="profile">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></svg>
          Profile
        </a>
        <a href="account-settings.html" data-section="account">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h8m6 0h4M3 17h3m6 0h9"/><circle cx="14" cy="7" r="3"/><circle cx="9" cy="17" r="3"/></svg>
          Account settings
        </a>
        <a href="privacy-settings.html" data-section="privacy">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 8 3v5c0 5-4 8-8 10-4-2-8-5-8-10V6z"/><path d="m8 12 3 3 5-6"/></svg>
          Privacy settings
        </a>
      </div>
    </nav>`;

  const currentAccountTab = accountNav.querySelector(`[data-section="${document.body.dataset.page}"]`);
  currentAccountTab.setAttribute("aria-current", "page");
  const accountTabStrip = currentAccountTab.parentElement;
  accountTabStrip.scrollLeft = Math.max(
    0,
    currentAccountTab.offsetLeft - accountTabStrip.offsetLeft -
      (accountTabStrip.clientWidth - currentAccountTab.offsetWidth) / 2,
  );
}
