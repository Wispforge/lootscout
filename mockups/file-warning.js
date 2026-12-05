// Opened straight from disk (file://), browsers block the module scripts and data fetches the mockups need,
// so the page would sit on its loading text forever. Say what to do instead.
if (location.protocol === "file:") {
  const box = document.getElementById("app") || document.getElementById("grid") || document.body;
  box.innerHTML = `<div style="max-width:620px;margin:60px auto;padding:24px 28px;font:15px/1.55 system-ui,sans-serif;color:#eee;background:#1c1c1f;border:1px solid #444;border-radius:12px">
    <h2 style="margin:0 0 10px;font-size:20px">Open this through a local web server</h2>
    <p style="margin:0 0 12px">This page was opened as a file, so the browser blocks the scripts and price data it loads.</p>
    <p style="margin:0 0 6px"><b>Easiest:</b> double-click <code>mockups\\open-mockups.cmd</code>. It starts a server and opens the gallery.</p>
    <p style="margin:0 0 6px"><b>Or</b> run this in the project folder, then go to <code>http://localhost:8123/mockups/</code>:</p>
    <pre style="background:#000;padding:10px 12px;border-radius:8px;margin:0">python -m http.server 8123</pre></div>`;
}
