# Sprite tests (Phase 3.3E CP2-RB-1 R3)

Grown-up / CI checks for `js/sprites/sprite-player.js`. Nothing here is loaded by the app, the
service worker or the offline list (`tools/build_offline.py` only collects `js/*.js` and `css/*.css`).

```sh
node tests/sprites/run_all.mjs              # everything (≈2–3 min)
node tests/sprites/run_all.mjs --baseline   # also run the behaviour suites on the 77aca8f player
```

Needs Node 18+ and an existing Playwright + Chromium (looked up from the project, then the global
npm folder). Nothing is installed. Python 3 is used for `tools/validate.py` and
`tools/build_offline.py --check`. Results go to `tests/sprites/results/` (git-ignored).

Exit status: `0` PASS, `1` FAIL, `2` BLOCKED (a required Chromium suite could not run, for example
Playwright or Chromium is missing). WebKit / Safari and physical-device rows are NOT RUN and do not block.
`acceptance.js` fails unless exactly 33 actions per motion mode and 248 sprite frames are checked.

| File | What it checks |
|---|---|
| `scope.mjs` | CR05 / X-1: cumulative diff from `77aca8f` only touches the allowed paths, no deletions; R3-only diff from `67e0ff2` is test-only; protected files unchanged (vs `77aca8f` and vs `main`); no `productionApproved: true`; offline isolation |
| `suites.js` | cache geometry / budget / eviction / ordering, player fallback, preload geometry, shared-cache isolation, Reduce Motion end states, lifecycle, listener re-entrancy (incl. `seekFrame`), D100 superseded-run completion |
| `acceptance.js` | 33-action matrix (motion and Reduce Motion) and 1:1 frame rendering of every sprite frame |
| `run_all.mjs` | local server, Chromium runs, canvas memory on five emulated profiles, story routes compared with `main`, Lab pages, validators |
| `harness.html` | page the suites run in |

Chromium only: WebKit / Safari and physical iPhone / iPad remain manual (see `docs/sprite-system.md` §4).
