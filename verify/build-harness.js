/* Generate verify-*.html from the real extension pages. Each harness loads
 * the real CSS and the real page scripts unmodified; only a local chrome mock
 * is injected first. Run: node verify/build-harness.js
 */
"use strict";
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const pages = {
  idle: { src: "popup.html", query: "" },
  active: { src: "popup.html", query: "" },
  debrief: { src: "popup.html", query: "" },
  paused: { src: "popup.html", query: "" },
  blocked: {
    src: "blocked.html",
    query: "?fl=blocked&rule=blocklist&from=" +
      encodeURIComponent("https://www.instagram.com/p/xyz") +
      "&entry=instagram.com&back=11",
  },
  jail: {
    src: "jail.html",
    query: "?fl=jail&n=3&until=" + (Date.now() + 180000) +
      "&from=instagram.com&curl=" + encodeURIComponent("https://instagram.com/") + "&back=11",
  },
  break: { src: "break.html", query: "?fl=break&wait=5" },
  settings: { src: "options.html", query: "" },
};

for (const [state, cfg] of Object.entries(pages)) {
  const html = fs.readFileSync(path.join(root, cfg.src), "utf8");
  const inject =
    `<style>body{margin:20px auto!important;box-shadow:0 12px 32px rgba(0,0,0,.14);border-radius:12px}</style>\n` +
    `<script>window.__FL_STATE__=${JSON.stringify(state)};window.__FL_QUERY__=${JSON.stringify(cfg.query)};</script>\n` +
    `<script src="verify/mock-chrome.js"></script>\n`;
  const marker = '<script src="ui.js"></script>';
  if (!html.includes(marker)) throw new Error(cfg.src + " has no ui.js marker");
  const out = html.replace(marker, inject + marker);
  const dest = path.join(root, "verify-" + state + ".html");
  fs.writeFileSync(dest, out);
  console.log("wrote " + path.relative(root, dest) + " (from " + cfg.src + ")");
}
