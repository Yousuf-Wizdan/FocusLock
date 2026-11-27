/* FocusLock break page — the countdown follows the persisted session clock
 * (session.phaseEndsAt / phaseStartedAt / pausedAt) read from the service
 * worker. ?wait= is only a fallback when no worker answers. Pausing freezes
 * the display at pausedAt; resuming re-syncs from storage. No network calls.
 */
(function () {
  "use strict";
  const { initTheme } = window.FL;
  initTheme();

  const q = new URLSearchParams(location.search);
  const mins = parseInt(q.get("wait"), 10) || 10;
  document.getElementById("bMins").textContent = mins;
  const el = document.getElementById("bClock");
  const pad = (n) => String(n).padStart(2, "0");

  // Fallback stopwatch, replaced as soon as the worker replies.
  const started = Date.now();
  let clock = { anchor: started + mins * 60000, pausedAt: 0 };

  function draw() {
    const left = Math.max(0, Math.ceil((clock.anchor - (clock.pausedAt || Date.now())) / 1000));
    el.textContent = left > 0 ? `${Math.floor(left / 60)}:${pad(left % 60)}` : "Back to study";
  }

  async function sync() {
    try {
      const st = await chrome.runtime.sendMessage({ type: "GET_STATUS" });
      const s = st && st.session;
      if (!s || !Array.isArray(s.phases)) return;
      const phase = s.phases[s.phaseIndex];
      if (!phase || phase.type !== "break") return;
      clock = {
        anchor: s.phaseEndsAt || s.phaseStartedAt + phase.minutes * 60000,
        pausedAt: s.pausedAt || 0,
      };
      const done = s.phases.slice(0, s.phaseIndex).filter((p) => p.type === "focus")
        .reduce((a, p) => a + p.minutes, 0);
      if (done > 0) document.getElementById("bDone").textContent = `You've completed ${done} minutes.`;
      const next = s.phases.slice(s.phaseIndex + 1).map((p) => `${p.minutes}m ${p.type}`).join(" · ");
      document.getElementById("bNext").textContent = next || "Your study tab is waiting.";
    } catch { /* standalone fallback keeps ticking */ }
  }

  draw();
  const tick = setInterval(draw, 1000);
  sync();
  const resync = setInterval(sync, 10000);
  if (chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === "local" && changes.fl_state_v2) sync();
    });
  }

  document.getElementById("bSkip").onclick = async () => {
    clearInterval(tick);
    clearInterval(resync);
    try { await chrome.runtime.sendMessage({ type: "SKIP_BREAK" }); } catch { /* worker asleep */ }
    window.close();
  };
})();
