                                                                                   
(() => {
  if (location.protocol !== "file:") return;

  const PORT = 4317;
  const origin = "http://127.0.0.1:" + PORT;
  const file = decodeURIComponent(location.pathname.split("/").pop() || "");
  const skip = ["", "index.html", "OpenAera.html"];
  const destination = origin + "/" + (skip.includes(file) ? "" : file) + location.search + location.hash;

  try {
    window.stop();                                                                             
  } catch (e) {}

                                                                                                  
  const ping = (done) => {
    const img = new Image();
    img.onload = () => done(true);
    img.onerror = () => done(false);
    img.src = origin + "/AeraIcon.png?ping=" + Date.now();
  };

  const css =
    "*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;" +
    "background:linear-gradient(180deg,#e4efe2,#f7f8f3 60%);color:#213f34;" +
    "font:16px/1.55 'DM Sans',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}" +
    ".c{max-width:520px;background:#fff;border:1px solid #dce3d7;border-radius:24px;padding:36px;" +
    "box-shadow:0 24px 60px -24px rgba(33,63,52,.35)}" +
    ".m{width:48px;height:48px;border-radius:14px;background:#31694e;display:grid;place-items:center;margin-bottom:18px}" +
    "h1{font:400 30px/1.15 'Instrument Serif',Georgia,serif;margin:0 0 8px}" +
    "p{margin:0 0 14px;color:#4d6358}ol{margin:0 0 18px;padding-left:20px;color:#213f34}li{margin:6px 0}" +
    "code{background:#eaf0e3;border-radius:6px;padding:2px 7px;font-size:.92em}" +
    ".s{display:flex;align-items:center;gap:10px;font-size:14px;color:#627269}" +
    ".d{width:10px;height:10px;border-radius:50%;background:#31694e;animation:p 1.4s ease-in-out infinite}" +
    "@keyframes p{50%{opacity:.25;transform:scale(.7)}}";

  document.documentElement.innerHTML =
    '<head><meta charset="utf-8"><title>Start AERA</title><meta name="viewport" content="width=device-width,initial-scale=1">' +
    "<style>" + css + "</style></head>" +
    '<body><main class="c"><div class="m"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" ' +
    'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19C5 10 10 5 20 4c0 10-5 15-15 15z"/>' +
    '<path d="M5 19 13 11"/></svg></div>' +
    "<h1>AERA needs to be started first</h1>" +
    "<p>AERA needs a PHP-enabled web server, so it cannot run by double-clicking this file.</p>" +
    "<ol><li><b>Windows:</b> double-click <code>StartAera.cmd</code></li>" +
    "<li><b>Mac:</b> double-click <code>start.command</code></li>" +
    "<li>Or run <code>php -S 127.0.0.1:4317 router.php</code> in the AERA folder</li></ol>" +
    '<div class="s"><span class="d"></span><span>Waiting for AERA\u2026 this page opens by itself once it\u2019s running.</span></div>' +
    "</main></body>";

  const check = () =>
    ping((up) => {
      if (up) location.replace(destination);
      else setTimeout(check, 1500);
    });
  check();
})();
