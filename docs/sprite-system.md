# Sprite system — Three Little Bears (Phase 3.3)

Status: **isolated** (Phase 3.3 + 3.3D corrections). The player and the two lab pages exist, but no story, game or bedtime screen uses them yet. All assets are candidates (`productionApproved: false`).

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
- **Scale:** `suggestedScale`, or **1.0** when it is `null` (12 actions), flagged `scaleNeedsReview` (decision D75). The scale is fixed per action, never per frame.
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
| Reduce Motion | loops show frame 0; one-shots show their final frame and complete once; live switch when the setting changes |
| Failure | same-character static picture → else bilingual message (`role="status"`), canvas `aria-hidden` |
| Memory | see §3.1 |
| Lifecycle | `stop()` / `pause()` while loading cancel the pending autoplay (the picture appears stopped / paused); `play()` / `resume()` / `replay()` while loading re-arm it. A newer `setAction()` or `destroy()` cancels older loads; a destroyed or superseded player never reports `load`, `complete` or errors again |

### 3.1 Memory (Phase 3.3D)
- **Decoded images** live in one shared `SpriteImageCache` with an **enforced** budget (default 20.25 MiB = 4 sheets + 4 statics). A load reserves its estimated size when it starts (sheet 4.5 MiB, static 0.56 MiB); the real size replaces it after decoding.
- **Never evicted while in use.** Unused images are evicted oldest-first only when room is needed.
- **Required load that cannot fit** (in-use + loading + new > budget) is refused with code `budget` → the same-character static picture → otherwise the error message.
- **Optional preload that cannot fit** is skipped (`preload-skipped`) and retried automatically when another player releases an image.
- Each player holds at most **one current image + one preload**. On `setAction()` the old image is released first; the canvas keeps its last pixels until the new picture is drawn.
- **Canvas backing stores** are reported separately (`spriteMemoryReport()`, `player.canvasBytes()`) and capped by `maxPixelRatio` (default 2 — the sheets have 384 px per cell, so a 3× canvas adds memory but no detail).
- **Scene cleanup:** `const scene = new SpriteScene({ registry }); scene.add(host, opts); … scene.destroy();` destroys every player of the scene and then releases all unused cached images (`cache.clearUnused()`). Destroying one player only releases that player's references; others keep playing.
- With the default budget, four characters can each play a sheet (18 MiB); preloads are then skipped until memory frees. A screen that needs more must create its own cache with an explicit budget.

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
6. **Before release:** scene review of 27 / 32 / 33, real scales for the 12 `null` actions, owner approval of every candidate, physical iPhone/iPad results.
