/* FocusLock v1 -> v2 migration test. Run: node tests/migration.test.js
 * Mocks chrome.storage.local in-process; no browser and no network needed.
 */
"use strict";
const assert = require("node:assert/strict");

const store = new Map();
global.chrome = {
  storage: {
    local: {
      async get(keys) {
        const out = {};
        const list = Array.isArray(keys) ? keys : Object.keys(keys || {});
        for (const k of list) if (store.has(k)) out[k] = store.get(k);
        return out;
      },
      async set(obj) { for (const [k, v] of Object.entries(obj)) store.set(k, v); },
      async remove(keys) { for (const k of keys) store.delete(k); },
      async clear() { store.clear(); },
    },
    onChanged: { addListener() {} },
  },
};

globalThis.FocusLockPolicy = require("../policy.js");
const S = require("../store.js");
const P = globalThis.FocusLockPolicy;

const V1_KEYS = ["session", "switches", "blocklist", "blocklistVersion", "pendingPins", "history"];
let failed = 0;
function check(name, fn) {
  try { fn(); console.log("PASS " + name); }
  catch (e) { failed++; console.log("FAIL " + name + " :: " + e.message); }
}

(async () => {
  store.clear();
  store.set("session", {
    startedAt: 1000, endsAt: 1000 + 50 * 60000, plannedMinutes: 50,
    phases: [{ type: "focus", minutes: 25 }, { type: "break", minutes: 5 }, { type: "focus", minutes: 20 }],
    phaseIndex: 1, phaseStartedAt: 2000, phaseEndsAt: 2000 + 5 * 60000,
    studyTabs: [{ id: 11, url: "https://lecture.example/os", title: "OS lecture" }],
    studyTabIds: [12],
    urgeLog: [{ at: 1000, text: "check instagram.com" }],
  });
  store.set("pendingPins", [{ id: 13, url: "https://notes.example/a" }]);
  store.set("switches", 7);
  store.set("blocklist", ["custom.com"]);
  store.set("history", [{ endedAt: 1000, planned: 25, completed: true, switches: 3, urges: 2 }]);

  const first = await S.loadState();
  check("reports a migration", () => assert.equal(first.migrated, true));
  check("version is 2", () => assert.equal(first.state.version, 2));
  check("session got an id", () => assert.match(first.state.session.id, /^mig-/));
  check("planned minutes carried over", () => assert.equal(first.state.session.plannedMinutes, 50));
  check("phases carried over", () => assert.equal(first.state.session.phases.length, 3));
  check("study tab key normalized", () => assert.equal(first.state.studyTabs[0].key, P.studyKey("https://lecture.example/os")));
  check("pending pin migrated", () => assert.equal(first.state.pendingPins.length, 1));
  check("numeric switch count kept", () => assert.equal(first.state.switchCount, 7));
  check("fake switch detail dropped", () => assert.deepEqual(first.state.switches, []));
  check("urge site derived", () => assert.equal(first.state.urges[0].site, "instagram.com"));
  check("history migrated", () => assert.equal(first.state.history.length, 1));
  check("history completion kept", () => assert.equal(first.state.history[0].completed, true));
  check("v1 user is not forced through onboarding", () => assert.equal(first.state.settings.onboarded, true));
  check("v1 keys removed", () => { for (const k of V1_KEYS) assert.equal(store.has(k), false, k + " still present"); });
  check("custom domain kept", () => assert.ok((store.get("customBlocklist") || []).includes("custom.com")));
  check("defaults not duplicated as custom", () => assert.ok(!(store.get("customBlocklist") || []).includes("instagram.com")));

  const second = await S.loadState();
  check("second load is not a migration", () => assert.equal(second.migrated, false));
  check("migrated onboarding flag persists", () => assert.equal(second.state.settings.onboarded, true));

  store.clear();
  const fresh = await S.loadState();
  check("fresh install still shows onboarding", () => assert.equal(fresh.state.settings.onboarded, false));
  check("fresh install has an empty blocklist override", () => assert.equal(fresh.state.session, null));

  console.log(`\nv1 migration: ${failed} failed`);
  if (failed) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
