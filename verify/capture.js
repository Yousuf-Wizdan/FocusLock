/* FocusLock verify runner. Drives each generated state in headless Chrome,
 * checks the rendered DOM, and writes screenshots to screenshots/<state>.png.
 * All page scripts are the real extension scripts; chrome is an in-memory
 * mock. Chrome runs with background networking disabled.
 * Run: node verify/capture.js
 */
"use strict";
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const root = path.resolve(__dirname, "..");
const shots = path.join(root, "screenshots");
const tempBase = "C:/Users/yousu/AppData/Local/Temp/opencode";
const tmp = fs.existsSync(tempBase) ? tempBase : os.tmpdir();
fs.mkdirSync(shots, { recursive: true });

const states = [
  { name: "idle", expect: ["Ready to focus?", "Start session", "Recent"] },
  { name: "active", expect: ["Operating Systems — scheduling", "Focus", "OS — Scheduling", "Pause"] },
  { name: "debrief", expect: ["Session complete", "What pulled your attention?", "instagram.com", "Urges you parked", "check instagram.com", "Save &amp; finish"] },
  // A paused focus block must show endsAt - pausedAt (27:00), not the old
  // phaseEndsAt - pausedAt (07:00). No screenshot requested for this state.
  { name: "paused", domOnly: true, expect: ["Paused", "27:00", "Resume"] },
  { name: "blocked", expect: ["Outside your study session", "Back to study", "instagram.com", "Emergency access"] },
  { name: "jail", expect: ["Take a breath", "Back to study", "instagram.com", "3 switches this session."] },
  { name: "break", expect: ["Step away for", 'id="bMins">5<', "Look away from the screen", "20m focus"] },
  { name: "settings", expect: ["FocusLock settings", "Keyboard shortcuts", "Blocked sites", "YouTube study guard"] },
];

let failed = 0;
for (const s of states) {
  const harness = path.join(root, "verify-" + s.name + ".html");
  const url = "file:///" + harness.replace(/\\/g, "/");
  const userData = fs.mkdtempSync(path.join(tmp, "fl-verify-"));
  const common = [
    "--headless=new", "--disable-gpu", "--no-sandbox", "--disable-dev-shm-usage",
    "--disable-background-networking", "--disable-sync", "--disable-default-apps",
    "--no-first-run", "--no-default-browser-check", "--hide-scrollbars",
    "--force-device-scale-factor=1", "--window-size=1000,900",
    "--virtual-time-budget=2500", "--user-data-dir=" + userData,
  ];

  const dom = spawnSync(CHROME, [...common, "--dump-dom", url], { encoding: "utf8", maxBuffer: 8 * 1024 * 1024 });
  const html = dom.stdout || "";
  const missing = s.expect.filter((t) => !html.includes(t));
  const domOk = dom.status === 0 && missing.length === 0;
  console.log(`${domOk ? "PASS" : "FAIL"} dom    ${s.name}${missing.length ? " missing: " + missing.join(" | ") : ""}`);
  if (!domOk) failed++;

  if (s.domOnly) {
    try { fs.rmSync(userData, { recursive: true, force: true }); } catch { /* ignore */ }
    continue;
  }

  const png = path.join(shots, s.name + ".png").replace(/\\/g, "/");
  const shot = spawnSync(CHROME, [...common, "--screenshot=" + png, url], { encoding: "utf8", maxBuffer: 8 * 1024 * 1024 });
  const ok = shot.status === 0 && fs.existsSync(png);
  const bytes = ok ? fs.statSync(png).size : 0;
  console.log(`${ok ? "PASS" : "FAIL"} shot   ${s.name}.png (${bytes} bytes)`);
  if (!ok) failed++;
  try { fs.rmSync(userData, { recursive: true, force: true }); } catch { /* ignore */ }
}

console.log(`\nverify capture: ${states.length} states, ${failed} failures`);
if (failed) process.exit(1);
