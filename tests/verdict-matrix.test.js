/* FocusLock verdict matrix — every row is an observable decision from the
 * shared policy engine. Run: node tests/verdict-matrix.test.js
 * No network, no Chrome: policy.js is pure and loads straight into Node.
 */
"use strict";
const assert = require("node:assert/strict");
const P = require("../policy.js");
const manifest = require("../manifest.json");

const base = () => ({
  sessionActive: true,
  blocklist: P.DEFAULT_BLOCKLIST,
  whitelist: [],
  passUntil: 0,
  passHost: "",
});

// id | scenario | URL | context override | verdict | rule
const matrix = [
  [1, "extension page is system", "chrome-extension://abc/popup.html", {}, "system", ""],
  [2, "browser internal is system", "chrome://settings/", {}, "system", ""],
  [3, "about page is system", "about:blank", {}, "system", ""],
  [4, "non-http file is left alone", "file:///C:/study.pdf", {}, "open", ""],
  [5, "no session means open", "https://instagram.com/p/1", { sessionActive: false }, "open", ""],
  [6, "plain study page", "https://lecture.example/os", {}, "open", ""],
  [7, "blocklist host", "https://instagram.com/", {}, "blocked", "blocklist"],
  [8, "blocklist host with www", "https://www.instagram.com/p/1", {}, "blocked", "blocklist"],
  [9, "blocklist subdomain", "https://m.x.com/status/1", {}, "blocked", "blocklist"],
  [10, "lookalike host is not blocked", "https://notinstagram.com/", {}, "open", ""],
  [11, "blocklist entry normalized from www", "https://instagram.com/", { blocklist: ["www.instagram.com"] }, "blocked", "blocklist"],
  [12, "allowlist bare host", "https://www.instagram.com/", { whitelist: ["instagram.com"] }, "open", ""],
  [13, "allowlist www entry", "https://www.instagram.com/", { whitelist: ["www.instagram.com"] }, "open", ""],
  [14, "allowlist www entry matches subdomain", "https://m.instagram.com/", { whitelist: ["www.instagram.com"] }, "open", ""],
  [15, "allowlist beats blocklist", "https://facebook.com/", { whitelist: ["facebook.com"] }, "open", ""],
  [16, "active emergency pass", "https://instagram.com/", { passUntil: Date.now() + 60000, passHost: "instagram.com" }, "open", ""],
  [17, "expired emergency pass", "https://instagram.com/", { passUntil: Date.now() - 1000, passHost: "instagram.com" }, "blocked", "blocklist"],
  [18, "pass is host-scoped", "https://instagram.com/", { passUntil: Date.now() + 60000, passHost: "x.com" }, "blocked", "blocklist"],
  [19, "youtube watch page", "https://www.youtube.com/watch?v=abc", {}, "open", ""],
  [20, "youtube shorts", "https://www.youtube.com/shorts/abc", {}, "blocked", "youtube"],
  [21, "channel shorts", "https://www.youtube.com/@teacher/shorts", {}, "blocked", "youtube"],
  [22, "legacy channel shorts", "https://www.youtube.com/channel/UC123/shorts", {}, "blocked", "youtube"],
  [23, "c-handle shorts", "https://www.youtube.com/c/teacher/shorts", {}, "blocked", "youtube"],
  [24, "youtu.be share link", "https://youtu.be/abc", {}, "open", ""],
  [25, "youtu.be with start time", "https://youtu.be/abc?t=30", {}, "open", ""],
  [26, "music.youtube watch", "https://music.youtube.com/watch?v=abc", {}, "open", ""],
  [27, "music.youtube shorts", "https://music.youtube.com/shorts/abc", {}, "blocked", "youtube"],
  [28, "m.youtube watch", "https://m.youtube.com/watch?v=abc", {}, "open", ""],
  [29, "youtube home feed", "https://www.youtube.com/", {}, "blocked", "youtube"],
  [30, "home with playlist link stays open", "https://www.youtube.com/?list=PL123", {}, "open", ""],
  [31, "youtube feed tab", "https://www.youtube.com/feed/subscriptions", {}, "blocked", "youtube"],
  [32, "youtube trending", "https://www.youtube.com/trending", {}, "blocked", "youtube"],
  [33, "youtube search stays open", "https://www.youtube.com/results?search_query=os+notes", {}, "open", ""],
  [34, "youtube playlist stays open", "https://www.youtube.com/playlist?list=PL123", {}, "open", ""],
  [35, "youtube channel stays open", "https://www.youtube.com/@teacher/videos", {}, "open", ""],
  [36, "unknown youtube surface fails open", "https://www.youtube.com/new-surface", {}, "open", ""],
  [37, "youtube guard off still blocks when called directly", "https://www.youtube.com/shorts/abc", {}, "blocked", "youtube"],
];

let failed = 0;
for (const [id, name, url, override, want, wantRule] of matrix) {
  const got = P.decide(url, Object.assign(base(), override));
  let error = "";
  try {
    assert.equal(got.verdict, want, `verdict for ${url}`);
    if (wantRule) assert.equal(got.rule, wantRule, `rule for ${url}`);
  } catch (e) { error = e.message; failed++; }
  console.log(`${error ? "FAIL" : "PASS"} ${String(id).padStart(2)} ${name}${error ? " :: " + error + " :: got " + JSON.stringify(got) : ""}`);
}

// Shape assertions: canonical identity, helpers used by the rest of the app.
const shapes = [
  ["youtu.be equals watch key", () => assert.equal(P.studyKey("https://youtu.be/abc"), P.studyKey("https://www.youtube.com/watch?v=abc"))],
  ["tracking params dropped", () => assert.equal(P.canonicalizeUrl("https://example.com/p?utm_source=x&v=abc").canon, "https://example.com/p?v=abc")],
  ["www allowlist matches bare", () => assert.equal(P.matchesList("www.example.com", ["example.com"]), "example.com")],
  ["siteOf extracts a domain", () => assert.equal(P.siteOf("check instagram.com now"), "instagram.com")],
  ["yt search query extracted", () => assert.equal(P.ytSearchQuery("https://www.youtube.com/results?search_query=os+notes"), "os notes")],
  ["non-youtube results gives no query", () => assert.equal(P.ytSearchQuery("https://example.com/results?search_query=x"), "")],
  ["shorts verdict direct", () => assert.equal(P.youtubeVerdict(P.canonicalizeUrl("https://www.youtube.com/@x/shorts/y")), "blocked")],
  ["extension page cannot be a study tab", () => assert.equal(P.canonicalizeUrl("chrome-extension://abc/popup.html"), null)],
  ["manifest declares popup shortcut", () => assert.ok(manifest.commands._execute_action.suggested_key.default)],
  ["manifest declares start-focus shortcut", () => assert.equal(manifest.commands["start-focus"].suggested_key.default, "Ctrl+Shift+S")],
];
for (const [name, fn] of shapes) {
  let error = "";
  try { fn(); } catch (e) { error = e.message; failed++; }
  console.log(`${error ? "FAIL" : "PASS"} SHAPE ${name}${error ? " :: " + error : ""}`);
}

console.log(`\nverdict matrix: ${matrix.length + shapes.length} cases, ${failed} failed`);
if (failed) process.exit(1);
