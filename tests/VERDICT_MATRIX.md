# FocusLock verdict matrix (committed)

Source of truth: `policy.js` → `canonicalizeUrl() → classify → decide()`.
Executable matrix: `tests/verdict-matrix.test.js` (47 cases, 0 failures).
Migration companion: `tests/migration.test.js` (21 cases, 0 failures).

Run locally, no network and no browser:

```
node tests/verdict-matrix.test.js
node tests/migration.test.js
```

| # | Scenario | Verdict | Rule |
|---|----------|---------|------|
| 1 | `chrome-extension://` page | system | — |
| 2 | `chrome://settings/` | system | — |
| 3 | `about:blank` | system | — |
| 4 | `file://` page | open | — |
| 5 | No active session | open | — |
| 6 | Plain study page | open | — |
| 7 | `instagram.com` | blocked | blocklist |
| 8 | `www.instagram.com` | blocked | blocklist |
| 9 | `m.x.com` subdomain | blocked | blocklist |
| 10 | `notinstagram.com` lookalike | open | — |
| 11 | Blocklist entry written as `www.` | blocked | blocklist |
| 12–15 | Allowlist bare / `www.` / subdomain / beats blocklist | open | — |
| 16–18 | Emergency pass active / expired / wrong host | open / blocked / blocked | — / blocklist / blocklist |
| 19 | YouTube watch | open | — |
| 20–23 | `/shorts`, `/@h/shorts`, `/channel/UC…/shorts`, `/c/n/shorts` | blocked | youtube |
| 24–25 | `youtu.be/<id>` with and without `t=` | open | — |
| 26–27 | `music.youtube.com` watch / shorts | open / blocked | — / youtube |
| 28 | `m.youtube.com/watch` | open | — |
| 29 | YouTube home feed | blocked | youtube |
| 30 | Home with `?list=` (mix link) | open | — |
| 31–32 | `/feed`, `/trending` | blocked | youtube |
| 33–35 | `/results`, `/playlist`, `/@channel` | open | — |
| 36 | Unknown YouTube surface fails open | open | — |
| 37 | Guard off wrapper is applied in `background.js`, not here | blocked | youtube |

Shape checks: youtu.be/watch key identity, tracking-parameter stripping, `www`
allowlist normalization, `siteOf`, `ytSearchQuery`, direct `youtubeVerdict`,
extension pages having no canonical study URL, and both manifest shortcuts.

Migration checks: session/phase/tab/pin carry-over, numeric switch count, urge
site derivation, history carry-over, v1 key deletion, custom blocklist merge,
v1 users skip onboarding, fresh installs still see onboarding.
