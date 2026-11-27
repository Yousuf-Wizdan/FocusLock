/* FocusLock verify harness — a local, in-memory chrome API. No network calls.
 * Each generated verify-*.html sets window.__FL_STATE__ before this loads.
 * The real page scripts (ui.js, popup.js, blocked.js, ...) run unmodified.
 */
(function () {
  "use strict";

  // Let harness fixtures supply a query string to pages that read
  // location.search without having to navigate a file:// URL.
  const RealURLSearchParams = window.URLSearchParams;
  window.URLSearchParams = function (init) {
    if (typeof window.__FL_QUERY__ === "string" && init === location.search) {
      init = window.__FL_QUERY__;
    }
    return new RealURLSearchParams(init);
  };
  window.URLSearchParams.prototype = RealURLSearchParams.prototype;

  const state = window.__FL_STATE__ || "idle";
  const now = Date.now();
  const settings = {
    onboarded: true, defaultMinutes: 25, theme: "light",
    youtubeGuard: true, emergencyPass: true, reduceMotion: false,
    sessionAllowlist: ["docs.google.com", "www.coursera.org"], nextGoal: "",
  };
  const base = () => ({
    session: null, studyTabs: [], pendingPins: [],
    switches: 0, switchLog: [], urges: [], urgeCount: 0, blocked: 0,
    history: [], settings: Object.assign({}, settings), jail: null, inBreak: false,
  });

  const older = {
    id: "s-old", endedAt: now - 86400000, goal: "Databases — normal forms",
    planned: 25, completed: true, switches: 2, urges: 1, blocked: 1,
    focusedMinutes: 25, top: [{ site: "reddit.com", count: 2 }], urgeNotes: [],
  };
  const finished = {
    id: "s-done", endedAt: now - 60000, goal: "Operating Systems — scheduling",
    planned: 25, completed: true, switches: 4, urges: 3, blocked: 5,
    focusedMinutes: 25, breakSkipped: false,
    top: [
      { site: "instagram.com", count: 3 },
      { site: "x.com", count: 1 },
    ],
    urgeNotes: ["check instagram.com", "open reddit before the lecture", "youtube shorts"],
  };

  const fixtures = {
    idle: Object.assign(base(), {
      pendingPins: [{ id: 13, key: "notes.example/", url: "https://notes.example/a", host: "notes.example", title: "Lecture notes", favIcon: "", lastSeenAt: now }],
      history: [older],
    }),
    active: Object.assign(base(), {
      session: {
        id: "s-live", goal: "Operating Systems — scheduling",
        startedAt: now - 5 * 60000, endsAt: now + 20 * 60000, plannedMinutes: 25,
        phases: [{ type: "focus", minutes: 25 }], phaseIndex: 0,
        phaseStartedAt: now - 5 * 60000, phaseEndsAt: now + 20 * 60000,
        whitelist: ["docs.google.com"], breakTabId: null, searchLog: [],
        pausedAt: 0, breakSkipped: false,
      },
      studyTabs: [
        { id: 11, key: "lecture.example/os", url: "https://lecture.example/os?unit=3", host: "lecture.example", title: "OS — Scheduling", favIcon: "", lastSeenAt: now },
        { id: 12, key: "docs.google.com/", url: "https://docs.google.com/document/d/abc", host: "docs.google.com", title: "Scheduling notes", favIcon: "", lastSeenAt: now - 1000 },
      ],
      switches: 2, blocked: 3, urgeCount: 1,
      urges: [{ at: now - 120000, text: "check instagram.com", site: "instagram.com" }],
      history: [older],
    }),
    paused: Object.assign(base(), {
      session: {
        id: "s-paused", goal: "Operating Systems — scheduling",
        startedAt: now - 5 * 60000, endsAt: now + 25 * 60000,
        plannedMinutes: 50,
        phases: [
          { type: "focus", minutes: 25 },
          { type: "break", minutes: 5 },
          { type: "focus", minutes: 20 },
        ],
        phaseIndex: 0, phaseStartedAt: now - 5 * 60000,
        phaseEndsAt: now + 5 * 60000, pausedAt: now - 2 * 60000,
      },
      studyTabs: [{ id: 11, key: "lecture.example/os", url: "https://lecture.example/os", host: "lecture.example", title: "OS — Scheduling", favIcon: "" }],
      history: [older],
    }),
    debrief: Object.assign(base(), { history: [older] }),
    blocked: Object.assign(base(), {
      session: {
        id: "s-live", goal: "Operating Systems — scheduling",
        startedAt: now - 5 * 60000, endsAt: now + 20 * 60000, plannedMinutes: 25,
        phases: [{ type: "focus", minutes: 25 }], phaseIndex: 0,
        phaseStartedAt: now - 5 * 60000, phaseEndsAt: now + 20 * 60000,
        whitelist: [], pausedAt: 0,
      },
      studyTabs: [{ id: 11, key: "lecture.example/os", url: "https://lecture.example/os", host: "lecture.example", title: "OS — Scheduling", favIcon: "" }],
      blocked: 4,
    }),
    jail: Object.assign(base(), {
      session: {
        id: "s-live", goal: "Operating Systems — scheduling",
        startedAt: now - 5 * 60000, endsAt: now + 20 * 60000, plannedMinutes: 25,
        phases: [{ type: "focus", minutes: 25 }], phaseIndex: 0,
        phaseEndsAt: now + 20 * 60000, pausedAt: 0,
      },
      studyTabs: [{ id: 11, key: "lecture.example/os", url: "https://lecture.example/os", host: "lecture.example", title: "OS — Scheduling", favIcon: "" }],
      switches: 3, jail: { n: 3, until: now + 180000 },
    }),
    break: Object.assign(base(), {
      session: {
        id: "s-live", goal: "Operating Systems — scheduling",
        startedAt: now - 25 * 60000, endsAt: now + 25 * 60000, plannedMinutes: 50,
        phases: [
          { type: "focus", minutes: 25 },
          { type: "break", minutes: 5 },
          { type: "focus", minutes: 20 },
        ],
        phaseIndex: 1, phaseStartedAt: now - 60000, phaseEndsAt: now + 4 * 60000,
        pausedAt: 0,
      },
      inBreak: true,
    }),
    settings: Object.assign(base(), {
      settings: Object.assign({}, settings, { sessionAllowlist: ["docs.google.com", "www.coursera.org"] }),
      history: [older, finished],
    }),
  };

  let statusCalls = 0;
  function status() {
    statusCalls += 1;
    // The popup establishes lastHistoryLen on its first two reads, then sees
    // the finished session appear on the third — the real debrief path.
    if (state === "debrief") {
      const snap = Object.assign(base(), { history: statusCalls <= 2 ? [older] : [older, finished] });
      return snap;
    }
    return fixtures[state] || base();
  }

  const responses = {
    GET_STATUS: () => status(),
    GET_BLOCKLIST: () => ({
      defaults: ["instagram.com", "x.com", "reddit.com", "youtube.com"],
      customs: ["distract.example"],
      removed: [],
      allDefaults: ["instagram.com", "x.com", "reddit.com", "youtube.com", "facebook.com"],
    }),
    SAVE_SETTINGS: (msg) => ({ ok: true, settings: Object.assign(fixtures[state].settings, msg.settings) }),
    SET_BLOCKLIST: () => ({ ok: true }),
    SAVE_NEXT_GOAL: () => ({ ok: true }),
    COMPLETE_ONBOARDING: () => ({ ok: true }),
    PARK_URGE: () => ({ ok: true }),
    PIN_STUDY_TAB: () => ({ ok: true, pending: true }),
    START_SESSION: () => ({ ok: true, pinned: 1 }),
    END_SESSION: () => ({ ok: true }),
    SKIP_BREAK: () => ({ ok: true }),
    CLEAR_HISTORY: () => ({ ok: true }),
  };

  const tabsFor = () => (fixtures[state] && fixtures[state].studyTabs
    ? fixtures[state].studyTabs.map((t) => ({
        id: t.id, title: t.title, url: t.url, favIconUrl: t.favIcon || "",
      }))
    : []);

  const listeners = { onChanged: null };
  window.chrome = {
    runtime: {
      sendMessage(msg) {
        const fn = responses[msg && msg.type];
        const value = fn ? fn(msg) : { ok: false, reason: "unknown" };
        return Promise.resolve(value);
      },
      getURL(p) { return "chrome-extension://focuslock-verify/" + (p || ""); },
      getManifest() { return { version: "2.1.0" }; },
      openOptionsPage() { location.href = "verify-settings.html"; },
      onMessage: { addListener() {} },
      onInstalled: { addListener() {} },
    },
    storage: {
      local: {
        get() { return Promise.resolve({}); },
        set() { return Promise.resolve(); },
        remove() { return Promise.resolve(); },
        clear() { return Promise.resolve(); },
      },
      onChanged: { addListener(fn) { listeners.onChanged = fn; } },
    },
    tabs: {
      query() { return Promise.resolve(tabsFor()); },
      get(id) {
        const t = tabsFor().find((x) => x.id === id);
        return Promise.resolve(t || { id, title: "Study tab", url: "https://lecture.example/os" });
      },
      update() { return Promise.resolve({}); },
      remove() { return Promise.resolve(); },
      create() { return Promise.resolve({ id: 99 }); },
      onUpdated: { addListener() {} },
      onActivated: { addListener() {} },
    },
    action: {
      setBadgeText() { return Promise.resolve(); },
      setBadgeBackgroundColor() { return Promise.resolve(); },
    },
    alarms: {
      create() {}, clearAll() { return Promise.resolve(); },
      onAlarm: { addListener() {} },
    },
    notifications: { create() { return Promise.resolve(); } },
    commands: { onCommand: { addListener() {} } },
    webNavigation: {
      onCommitted: { addListener() {} },
      onHistoryStateUpdated: { addListener() {} },
    },
  };

  window.__FL_VERIFY__ = { state, status, listeners };
})();
