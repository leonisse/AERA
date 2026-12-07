# PHP hosting setup (InfinityFree)

The site now serves its API through `api.php` and Apache rewrite rules in `.htaccess`. InfinityFree should use the project folder as the site document root (usually `htdocs` or `public_html`). Upload the frontend files, including `aeraSync.js`, together with the updated `api.php`, `.htaccess`, `router.php`, `resources-seed.json`, and `config.example.php`. The updated HTML references `aeraSync.js` and `/api/users/data`; deploying only the account API will sync account creation but will leave activities and feature data on each device.

## First admin login

The initial admin email is `admin@aera.com` and the initial password is `AeraAdmin#2026`. Sign in once, then change it in Account Settings. The PHP backend stores the new password hash and its signing secret under the protected, writable `data/` folder. That folder is created on first request. If the live site already has a Node-format `data/admin-auth.json`, PHP will not accept the old Node scrypt credential file; back up and remove that file to start with the initial PHP admin login.

## AI features

Copy `config.example.php` to `config.php` on the host and replace the placeholder with the server-side Gemini API key. Do not publish or commit `config.php`. The Chat, voice, and personalized tips endpoints need PHP cURL enabled and outbound HTTPS access to Google Gemini. Admin login, content editing, article photos, and the Calculations page do not need a Gemini key.

## Data and uploads

The deployed seed content comes from `resources-seed.json`. Admin edits are persisted in `data/resources.json`; photo uploads are stored in `data/uploads/`; regular account credentials and profiles are stored in `data/users.json`; synchronized per-account feature data is stored in `data/user-data.json`; admin-created community challenges are stored in `data/community-challenges.json`. This protected JSON database is keyed by authenticated account ID and stores activity logs, goals, community progress, AI chat history, and recommendation saves. The `.htaccess` rules deny web access to `data/`, environment files, configuration, and backend-only JavaScript. Ensure the host permits PHP to create and write the `data/` folder. Download/back up that folder to preserve accounts, synchronized data, admin edits, authentication secrets, and uploaded photos when moving hosting accounts.

## Upload and verify the hosted site

Upload the updated files into the website document root (`htdocs` on InfinityFree), preserving paths and overwriting older copies. Include `.htaccess`, `api.php`, `router.php`, `resources-seed.json`, `config.example.php`, and the updated HTML/JS files. The update ZIP includes these deployment files but intentionally excludes `config.php`, `.env`, and `data/`. Keep the existing `data/` folder to preserve accounts and admin content. Confirm `https://YOUR-DOMAIN/api/health` returns JSON containing `"backend":"php"`. A 404 or homepage response means `.htaccess` is missing, outside the document root, or URL rewriting is unavailable. Hard-refresh after uploading. AI voice processing also needs a valid private `config.php` key, PHP cURL, and microphone permission on the device.

Regular account registration and login use the PHP API. Signing in while online synchronizes that account’s saved feature data to `data/user-data.json`; the browser keeps a working cache and uploads changes as they happen. The Admin Dashboard reads synchronized member activity, goals, and community progress from the server. An existing account’s older local activity is uploaded on its first online sign-in from that browser. Keep the protected `data/` folder backed up and intact during deployment. For local development, the included launch scripts use PHP's built-in web server through `router.php`. InfinityFree uses `api.php` through Apache.

