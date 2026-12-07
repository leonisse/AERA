# READ_ME - AERA Carbon Footprint Tracker

## Project overview

We built AERA to help people understand how everyday activities contribute to their carbon footprint and identify practical ways to reduce it. Many people want to make more sustainable choices but lack a simple way to measure their habits, see patterns over time, and decide what to change. AERA brings activity logging, carbon estimates, personal progress, and guidance together in one website.

AERA is intended for guests who want to explore the project, members who want to track and improve their habits, and administrators who manage community content and review shared project activity.

## How AERA works

Members record everyday activities in categories such as transportation, energy, food, waste, and shopping. The website applies built-in emission factors to estimate the resulting footprint. Members can review their activity history, reports, goals, streaks, and community progress. The calculator also lets visitors explore estimated impacts before logging in.

The system uses a browser-based interface built with HTML, CSS, and JavaScript. JavaScript handles page interactions, calculator previews, visualizations, and communication with the backend. PHP provides the API for accounts and synchronized data. On Apache hosting, `.htaccess` routes `/api/...` requests to `api.php`; during local development, `router.php` runs the site through PHP’s built-in web server.

When members sign in online, the site synchronizes their saved activity and feature data with the server. The browser maintains a working cache so the interface remains responsive. The PHP backend stores protected application data as JSON files in the `data/` directory. Administrators can use the dashboard to review synchronized activity and manage resources and community challenges.

## Main features

- **Carbon calculator:** estimates emissions across the supported activity categories.
- **Activity tracker and history:** records activities and lets members review past entries.
- **Analytics and reports:** presents category breakdowns and changes over time.
- **Goals and streaks:** helps members set targets and maintain sustainable habits.
- **Community:** supports shared challenges and a community leaderboard.
- **AI coach and voice assistant:** offers personalized recommendations and voice-based activity logging when AI services are configured.
- **Admin dashboard:** supports administration of resources and challenges and review of synchronized member progress.

## Users and roles

- **Guest:** explores the homepage, project information, and sample calculator.
- **Member:** creates an account, logs activities, reviews progress, sets goals, and participates in community features.
- **Administrator:** manages selected website content and reviews aggregated member progress through the admin tools.

## Technology and data

We use HTML, CSS, and JavaScript for the website interface, PHP for backend API requests, and JSON files for protected server-side storage. The Gemini API powers the AI chat, voice, and personalized recommendation features when enabled. AI requests are sent through the PHP backend so the API key can remain on the server.

AERA’s carbon values are estimates based on its built-in emission factors. They are designed for awareness and habit tracking, not as audited greenhouse-gas measurements. AI features depend on a valid private Gemini API key, PHP cURL support, and outbound HTTPS access from the host.

## Running the project locally

We use PHP 8.1 or newer for local development.

- On Windows, run `StartAera.cmd` from the project folder.
- On macOS or Linux, run `start.command` from the project folder.

The scripts start PHP’s built-in server at `http://127.0.0.1:4317/`. Keep the terminal window open while using the site, and stop the server with Ctrl+C.

## Hosting and security notes

For InfinityFree, the site files should be uploaded directly into the domain’s document root, usually `/htdocs`, with the existing folder structure and filename capitalization preserved. The `.htaccess` file must be present there for API routing. The endpoint `https://YOUR-DOMAIN/api/health` can be used to check that the hosted PHP API is responding.

The `data/` directory contains account and application data, so it should be preserved and backed up during hosting changes. To avoid exposing the Gemini API key, we removed `.env`, `config.php`, and the exposed `api.php` copy from our public GitHub repository. The hosted website still needs its PHP API, so we keep a secure `api.php` deployment copy on the server with no key embedded in it. We keep the Gemini key only in private server configuration, such as the host-only `config.php` or a server environment variable. We never put API keys in browser code or public commits.

## Suggested review flow

We recommend reviewing AERA in this order: explore the guest homepage and sample calculator; sign in as a member to review activity logging, history, goals, and reports; then review the administrator dashboard and community management features. This demonstrates how AERA supports individual tracking as well as shared administration.

We created AERA to make sustainability data easier to understand and everyday improvements easier to practice.
