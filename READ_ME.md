# AERA — READ_ME

Hi, I built AERA to make everyday carbon choices easier to understand and act on. It estimates the footprint of common activities, then gives people a clear place to review their habits and choose practical next steps.

## What AERA does

AERA is a carbon-footprint tracking website for guests, members, and administrators.

- Guests can explore the homepage and try the sample calculator.
- Members can record activities across transportation, energy, food, waste, and shopping; review their history and reports; set goals; and take part in community challenges.
- The AI coach and voice assistant can offer personalized guidance. AI features require a private Gemini API key on the server.
- Administrators can review synchronized member activity, manage resources and community challenges, and use the admin dashboard.

AERA provides estimates from its built-in factors. Those estimates are intended to guide reflection and are not audited measurements.

## How the site is put together

I built the interface with HTML, CSS, and JavaScript. PHP handles account and data APIs. On Apache hosting, `.htaccess` routes `/api/...` requests to `api.php`; `router.php` supports PHP’s built-in server during local development.

When members sign in online, AERA synchronizes account data with the server and keeps a browser-side cache for a responsive experience. The server stores protected JSON data under `data/`, including account information, activity history, goals, community progress, and administrator edits.

## Run it locally

You’ll need PHP 8.1 or newer.

- On Windows, run `StartAera.cmd`.
- On macOS or Linux, run `start.command` from the project folder.

The launcher starts PHP’s built-in server at `http://127.0.0.1:4317/`. Keep its terminal window open while using the site. Stop the server with Ctrl+C.

## Configure AI features

I keep the Gemini key on the server so it is never shipped to the browser.

1. Copy `config.example.php` to `config.php` in the server’s project folder.
2. Add the Gemini API key to the private server configuration.
3. Keep `config.php` and `.env` out of GitHub. Never place a real key in HTML or JavaScript.
4. If a key has been exposed, revoke it with the provider and replace it with a new one.

The Chat, voice, and personalized tips features also need PHP cURL and outbound HTTPS access to Google Gemini. Other site features do not require the Gemini key.

## Deploy to InfinityFree

1. Upload the site files to the document root for the correct domain, usually `/htdocs` on InfinityFree. Keep the folder structure and exact filename capitalization.
2. Include the frontend files, `.htaccess`, `api.php`, `router.php`, `resources-seed.json`, and `config.example.php`.
3. Configure `config.php` privately on the host. Do not upload `.env` or publish `config.php`.
4. Preserve the existing `data/` folder when updating the site. Back it up before moving hosts; it contains accounts, synchronized activity, admin edits, and uploaded resources.
5. Open `https://YOUR-DOMAIN/api/health`. A working PHP API responds with JSON that includes `"backend":"php"`.

If a page returns 404, I first check that its HTML file is directly inside the domain’s document root and that its name matches the link exactly. If `/api/health` returns a 404 or the homepage instead, I check that `.htaccess` is in the document root and that Apache rewrites are enabled.

## A few important files

- `index.html` — homepage
- `ActivityTracking.html` — activity tracker
- `CarbonCalculator.html` — carbon calculator
- `admin.html` — administration dashboard
- `leaderboard.html` and `challenges.html` — community features
- `api.php` — PHP API for hosted use
- `router.php` — local PHP development router
- `.htaccess` — Apache API routing and protection rules
- `config.example.php` — safe configuration template
- `data/` — protected account and application data

Thanks for using AERA. I hope it helps make lower-impact choices feel clear, manageable, and worth repeating.
