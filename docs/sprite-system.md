# Sprite system — Three Little Bears (Phase 3.3)

Status: **isolated** (Phase 3.3 + 3.3D corrections + 3.3E CP2-RB-1 R1). The player and the two lab pages exist, but no story, game or bedtime screen uses them yet. All assets are candidates (`productionApproved: false`).

## 1. Files

| File | Role |
|---|---|
| `assets/three-little-bears/animations.json` | Runtime list of 33 actions (31 `sprite`, 1 `static`, 1 `alias`) |
| `assets/three-little-bears/anchor-config.json` | Per-action bottom anchor, suggested scale, frame bounds; static anchors |
| `assets/three-little-bears/manifest.json` | Provenance / QA record (not read at runtime) |
| `assets/three-little-bears/sprites/*.png` | 31 sheets, RGBA 1536 × 768, 4 × 2 cells of 384 × 384 |
| `assets/three-little-bears/static/*.png` | 4 official static pictures, RGBA 384 × 384 (fallbacks; 08 uses Goldilocks) |
| `js/sprites/sprite-registry.js` | Loads + validates the pack, resolves aliases and paths |
| `js/sprites/sprite-player.js` | Canvas player + shared image cache |
| `css/sprites/sprite-player.css` | Player box and error message |
| `tools/sprite-lab.html`, `tools/sprite-lab.js` | Grown-up QA page, one action at a time (no link from the app) |
| `tools/sprite-scene-lab.html`, `tools/sprite-scene-lab.js` | Grown-up QA page, four characters at once: memory and lifecycle (no link from the app) |

The assets are byte-identical to the Phase 3.2F packages (SHA-256 checked). GIF previews, the README and the ZIP archives are **not** in the repository and are never loaded.

**Why `js/sprites/` and `css/sprites/`:** `tools/build_offline.py` adds every `js/*.js` and `css/*.css` to the offline list, and `validate.py` fails if that list is out of date. Subfolders keep `sw.js` / `data/offline.json` unchanged in this phase (decision D74).

## 2. Registry

```js
import { SpriteRegistry, EXPECTED_3_2F } from "./sprites/sprite-registry.js";
const reg = await SpriteRegistry.load();             // default: ../../assets/three-little-bears/animations.json from the module
reg.validate(EXPECTED_3_2F);                         // { ok, errors, warnings, counts }
reg.resolve("goldilocks-running");                   // → plays goldilocks-walking with ITS anchor
```

- **Paths:** `animations.json` is resolved against the module URL (or a URL you pass); `anchor-config.json` and every PNG are resolved against `animations.json`. Nothing is root-relative, so it works at `http://localhost:8000/` and at `https://<user>.github.io/Play-Stories/`. Pass `{ cacheKey: APP_VERSION }` to add `?v=` when integrating.
- **Alias:** resolved first (cycle and unknown-target detection), then the file and anchor of the target are used. 31 `goldilocks-running` → 04 `goldilocks-walking`.
- **Static:** 08 `goldilocks-waving` → `static/goldilocks.png`, static anchor `[192, 366]`, scale 1.0, one frame, no timer.
- **Scale:** `suggestedScale`, or **1.0** when it is `null`, flagged `scaleNeedsReview` (decision D75). The scale is fixed per action, never per frame. Current files (D101): **11** `null` entries — 13, 14, 15, 16, 25, 27, 28, 29, 31, 32, 33, all `scaleNeedsSceneReview: true`. Ten sprite actions play at 1.0; alias 31 uses its target 04's scale (1.0) and keeps the flag; static 08 plays at 1.0 (0.9314 is candidate-only). The earlier count of 12 is not reproduced by the files. All eleven remain unresolved.
- **Frame order:** row-major 0–7. `sourceFrameOrder` (provenance) is never applied — it is not present in the 3.2F files anyway.
- **Scene review notes** (`SCENE_REVIEW`): 27 sitting and 33 repair (chair alignment, scale), 32 baby-bear repair, 31 alias, 08 static.

## 3. Player

```js
import { SpritePlayer } from "./sprites/sprite-player.js";
const p = new SpritePlayer(hostEl, { registry: reg, onComplete: info => nextStep() });
await p.setAction("baby-bear-jump");     // load (cancels any older load) + play
p.preload("baby-bear-happy");            // optional: the next action this scene needs
p.pause(); p.resume(); p.replay(); p.stop(); p.seekFrame(3); p.destroy();
p.on("complete" | "load" | "error" | "fallback" | "failed" | "frame" | "state" | "visibility", fn);
```

| Behaviour | Rule |
|---|---|
| Clock | `requestAnimationFrame` + elapsed time, `frameDurationsMs` (else `frameDurationMs`); a step is capped at 250 ms |
| Loop | wraps; never fires completion |
| One-shot | fires `complete` **once per play**; holds the last frame (`holdLastFrame`) or returns to frame 0 |
| Static | drawn once, no timer, `complete` once |
| Drawing | canvas cleared before every frame; one scale for x and y (aspect never changes); bottom anchor fixed per action; never mirrored; drawn on whole device pixels |
| Hidden / offscreen | clock stops (`visibilitychange`, `IntersectionObserver`); on return the first tick counts 0 ms, so nothing is skipped |
| Reduce Motion | loops show frame 0; a one-shot shows its **final** frame (whatever `holdLastFrame` says) and emits completion once if the run remains current (D98, D100); live switch when the setting changes |
| Failure | same-character static picture → else bilingual message (`role="status"`), canvas `aria-hidden`. `lastError.code`: `geometry` (malformed picture), `budget` (memory), else load/decode error |
| Memory | see §3.1 |
| Lifecycle | `stop()` / `pause()` while loading cancel the pending autoplay (the picture appears stopped / paused); `play()` / `resume()` / `replay()` while loading re-arm it. A newer `setAction()` or `destroy()` cancels older loads; a destroyed or superseded player never reports `load`, `complete` or errors again |
| Listeners (re-entrancy) | Listeners run synchronously and may call `setAction`, `replay`, `stop` or `destroy`. The player tracks the action (`_gen`) and the playback run (`_run`); the newer action wins, with no stale timer, no duplicate completion and no revival after `destroy()` (D99). Checks happen at the continuation points: `setAction()` after `resolve`, `fallback`, the first `frame` and `load`; `play()` after the static `frame` and after `state`; `resume()` after `state`; `replay()` and `stop()` after their frame-0 `frame`; `seekFrame()` after its internal `pause()`; each clock tick after `frame`; `_finish()` after `state` and after `complete` (before `onComplete`); the Reduce Motion still after `frame`. A run is marked complete before listeners run; if a final `state` listener starts a newer run, the old run's `complete` is not delivered (D100, pending owner review) |
| Event delivery | Type listeners run first, then wildcard (`"*"`) listeners, then `opts.onEvent`. The type list and the wildcard list are copied separately, each when its turn starts. Destroying the player during any non-`destroy` event stops the remaining delivery. Event details describe the moment of emission; read `p.state` / `p.info()` for the current state |

### 3.1 Memory (Phase 3.3D)
- **Decoded images** live in one shared `SpriteImageCache` with an **enforced** budget (default 20.25 MiB = 4 sheets + 4 statics). Memory is reserved at admission: a new load reserves its estimated size (sheet 4.5 MiB, static 0.56 MiB) and is refused if in-use + estimate would exceed the budget.
- **After decoding (D93):** (1) geometry first — a sheet must be exactly columns × frameWidth by rows × frameHeight, a static at most **1536 px per side** (D94); otherwise `SpriteGeometryError` (code `geometry`, counter `geometry`); (2) only a valid picture is reconciled with its real size, evicting unused pictures if needed; if it still does not fit, `SpriteBudgetError` (code `budget`, counter `refusedAfterDecode`); (3) the real bytes and the ready state are committed; (4) the load resolves. A failed load removes its entry and releases its reserved bytes before room waiters are notified (microtask). A successful reconciliation that shrinks the reservation also wakes room waiters.
- **Preloads** use the same geometry check (D95). A rejected preload reports `preload-error` with its code — never `preload` — and releases its handle. If the cache load failed, the entry and its reserved bytes are already gone; if the picture was already cached by another request and only fails this preload's check, only this preload's handle is released and the other request's valid entry stays.
- **Never evicted while in use.** Unused images are evicted oldest-first only when room is needed.
- **Required load that cannot fit** (in-use + loading + new > budget) is refused with code `budget` → the same-character static picture → otherwise the error message.
- **Optional preload that cannot fit** is skipped (`preload-skipped`) and retried automatically when another player releases an image.
- Each player holds at most **one current image + one preload**. On `setAction()` the old image is released first; the canvas keeps its last pixels until the new picture is drawn.
- **Accounting (D96):** `cache.stats()` gives `refs` / `inUse` (live references), `retained` / `retainedBytes` (unused pictures kept for reuse — legitimate retention, not a leak), `bytes` (accounted decoded bytes), and counters `refused` (at admission), `refusedAfterDecode`, `geometry`, `failed`; `cache.audit()` checks consistency. These are page-level accounting figures; the browser's real memory use cannot be measured from page code.
- **Canvas backing stores** are reported separately (`spriteMemoryReport()`, `player.canvasBytes()`) and capped by `maxPixelRatio` (default 2 — the sheets have 384 px per cell, so a 3× canvas adds memory but no detail). They are measured only; there is no canvas budget (D97).
- **Scene cleanup:** `const scene = new SpriteScene({ registry }); scene.add(host, opts); … scene.destroy();` destroys every player of the scene and then releases all unused cached images (`cache.clearUnused()`). Destroying one player only releases that player's references; others keep playing.
- With the default budget, four characters can each play a sheet (18 MiB); preloads are then skipped until memory frees. A screen that needs more must create its own cache with an explicit budget.

### 3.2 Verification status (Phase 3.3E R1)
Evidence for the R1 code (`js/sprites/sprite-player.js` at `da48900`): **developer-run** 74/74 targeted checks PASS in headless Chromium 158 (Playwright), run 2026-12-03 12:19 UTC on a tree identical to `da48900` — cache geometry / budget / eviction / ordering 12, player fallback 4, preload 5, end states and Reduce Motion 14, lifecycle 2, listener re-entrancy 36 (8 events × 4 actions + `seekFrame` × 4), all 33 real actions 1. The temporary harness is not in the repository (results file SHA-256 `e30b92b41ef504b5ed3296dcf6d2705fa0ca88e3f3c5718ea7528aa253575d03`); a persistent suite is R3 and needs separate approval. **Independently verified:** three focused preload checks with mocked image decoding (independent review, 2026-12-03); not a browser or device run.

Four walking characters, Chromium device emulation, canvas memory (measured, D97): iPhone SE 2.77 MiB · iPhone 13 3.95 MiB (DPR 3 capped to 2) · iPad Mini 12.0 MiB · iPad Pro 11 15.19 MiB · iPad Pro 12.9 21.34 MiB; unchanged over 10 rotations; 0 after `scene.destroy()`. Decoded images 18.0 MiB on every profile; references 4 → 3 → 0 when one player and then the scene are destroyed.

**Open (not PASS):** WebKit / Safari, physical iPhone / iPad, actual device memory, screen lock, real sound output, the 11 unresolved scales, and recovery / independent integrity of the original CP2 artefacts (BLOCKED).

Placement: `anchorAt` (default `[0.5, 0.94]` of the box) is where the character's anchor lands; `cellSize` (CSS px of one 384 cell at scale 1.0) or `cellFraction` (default 0.9 × the smaller side).

## 4. Sprite Lab

Open `tools/sprite-lab.html` (one action) or `tools/sprite-scene-lab.html` (four characters: play / pause / replay / switch all, rapid ×20, preload, destroy one, destroy scene, memory budget 10.1 / 20.2 / 38.3 MB, decoded vs canvas memory panel) over HTTP (not `file://`). Address options: `?id=baby-bear-jump&bg=dark&overlay=1&scale=0&size=90&speed=0.5&motion=on&miss=sprite|static|both`.

Controls: character / action pickers (all 33), play, pause, replay, stop, frame step, speed, Reduce Motion (device / simulated on / off), backgrounds (white, cream, scene, dark, black, checker, magenta), anchor overlay (cell box, baseline, anchor), suggested scale on/off, size, an 8-frame strip (tap to inspect), diagnostics, built-in tests (missing sprite, missing static, rapid switch ×50, replay ×20, load all 33) and an event log. Keys: Space, R, S, ← →, ↑ ↓, O, B.

### Testing on a physical iPhone / iPad
The simplest route is a standalone preview folder made with `make-sprite-lab-preview.sh` (delivered with the Phase 3.3D report; it only copies files). Serve that folder on your Wi-Fi, or — only after approval — publish it as a separate temporary GitHub Pages repository. The steps below serve the full repository instead.

1. **Same Wi-Fi:** on the computer, in the repository folder, run `python3 -m http.server 8000 --bind 0.0.0.0` and find the computer's IP address (macOS: System Settings › Wi-Fi › Details).
2. On the iPhone/iPad open Safari at `http://<computer-ip>:8000/tools/sprite-lab.html`.
3. Optional sub-path test: in an empty folder run `ln -s /path/to/Play-Stories Play-Stories` and `python3 -m http.server 8001 --bind 0.0.0.0`, then open `http://<computer-ip>:8001/Play-Stories/tools/sprite-lab.html`.
4. For each device + orientation, record: device model, iOS/iPadOS version, Safari, orientation, commit, and pass/fail with a screenshot of any failure (see the release `Mobile-QA-Checklist`).
5. Check: all 33 actions on white **and** dark (look closely at gaps between feet, under arms and in hair; white socks, collars, aprons must stay); overlay — feet on the pink baseline, no sideways jumps between frames; jump keeps its height; 27/33 chair position; tap Replay many times; lock the screen during a walk and unlock (log: "clock paused / resumed", no jump); Settings › Accessibility › Motion › Reduce Motion on, then reload; rotate during playback; "Load all 33" and watch the cache stay ≤ 20.2 MB.

Note: `http://` from another device is not a secure context; the lab and player do not need one.

## 5. Future integration (Phase 3.4+, not done)
1. **Offline:** add `assets/three-little-bears/**` to `tools/build_offline.py` *media* (only for stories marked available) and the `js/sprites/*` + `css/sprites/*` files to *shell* (the collector currently only globs one level). Then run `build_offline.py` (stamps `sw.js`).
2. **Versioning:** extend `bump_version.py` to `js/sprites/*.js`, and pass `cacheKey: APP_VERSION` to the registry.
3. **Story data:** a Three Little Bears story JSON with per-page `sprites: [{ id, action, at, next }]`; validate those action IDs in `tools/validate.py` using the registry rules.
4. **Reader / Cinema / Bedtime:** mount one player per character layer; call `preload()` for the next page's actions only; `destroy()` on unmount / route change; Bedtime uses Reduce-Motion-style stills or slow loops only.
5. **Repair game:** assembly by taps; play the repair one-shot once on completion, then hold the final pose; no automatic progression.
6. **Before release:** scene review of 27 / 32 / 33, real scales for the 11 `null` actions (D101), owner approval of every candidate, physical iPhone/iPad results.
