# Changelog

## Unreleased — Phase 3.3 — Sprite player (isolated, not yet in any story)
No app version change; the app, Three Little Pigs, `sw.js` and `data/offline.json` are unchanged.
- **Sprite player** (`js/sprites/sprite-player.js`, `css/sprites/sprite-player.css`): plays one character action from a 4 × 2 sprite sheet on a canvas, with per-frame durations, loop / hold-last-frame, one completion callback per one-shot, play / pause / resume / replay / stop / destroy, static-picture fallback and an accessible error message. Pauses when the page is hidden or the player is offscreen, follows Reduce Motion, and keeps memory bounded (≈21 MB image cache, current + next action only).
- **Sprite registry** (`js/sprites/sprite-registry.js`): reads `animations.json` + `anchor-config.json`, checks all 33 actions (31 sprite, 1 static, 1 alias), resolves the alias with cycle detection, and resolves files relative to `animations.json` (works locally and under `/Play-Stories/`).
- **Three Little Bears candidate assets** (`assets/three-little-bears/`): 31 sprite sheets, 4 static pictures and 3 JSON files from Phase 3.2F, copied unchanged (SHA-256 verified). Previews and archives are not included. All `productionApproved: false`.
- **Sprite Lab** (`tools/sprite-lab.html`): grown-up test page for all 33 actions — not linked from the app.
- **Docs:** `docs/sprite-system.md`; decisions D74–D80.
- **Phase 3.3D corrections:**
  - Memory: the image cache budget is now enforced (bytes reserved when a load starts; in-use images never evicted; a required load that does not fit falls back to the static picture; an optional preload that does not fit is skipped and retried when memory frees). Decoded-image and canvas memory are reported separately; canvas pixel ratio capped at 2.
  - `SpriteScene` groups players; `scene.destroy()` destroys them and releases unused images. Destroying one player no longer affects others.
  - Lifecycle: `stop()` / `pause()` during loading cancel the pending autoplay; switching action releases the old image first; a player destroyed while its picture fails no longer starts loading the fallback.
  - New grown-up page `tools/sprite-scene-lab.html` (four characters at once; not linked from the app).
  - Decisions D81–D85.
- **Phase 3.3E CP2-RB-1 R1** (branch `feature/phase-3.3e-qa-fixes-r2`; only `js/sprites/sprite-player.js` changed; app, assets, Labs, `sw.js`, offline list and audio unchanged):
  - Image cache: memory is reserved when a load is admitted (estimated size, within the 20.25 MiB budget). After decoding, the picture's size is checked first (static at most 1536 px per side); only a valid picture is then reconciled with its real size against the budget. A failed load removes its cache entry and releases its reserved memory before anyone is told; a reconciliation that shrinks the reservation wakes requests waiting for room. Preloads use the same check and never report success for a rejected picture; if an already-cached picture fails a preload's check, only that preload's hold is released and the other request's valid entry stays.
  - Memory report: live references, retained (reusable) pictures and accounted bytes are reported separately; canvas memory is still reported on its own and is measured only, with no new limit.
  - Reduce Motion: a one-shot action shows its final frame and reports completion once, if that run is still current (decision D100, pending owner review).
  - Listeners that switch, replay, stop or destroy a character mid-event (including during frame stepping) no longer cause stale playback, a second completion or a revived player.
  - Docs: `docs/sprite-system.md` §2, §3, §3.1, §3.2; decisions D93–D101; scale count corrected to 11. Checks: 74/74 Chromium checks are developer-run; three focused preload checks with mocked image decoding were independently verified; Safari and physical devices still open.

## v0.9.2 — 2026-11-28 — Offline download only when a parent chooses it
- **No automatic download** of pictures and voices (≈7.2 MB). Only the app itself (≈0.3 MB) is kept automatically, so it still opens without internet.
- **Parents settings › Use without internet:**
  - Status (not downloaded / downloading % / "Ready … 302/302").
  - **Download for offline (7.2 MB)** and **Remove downloaded stories**.
  - After a download, files changed by an update are fetched automatically when the app opens with internet. After Remove, nothing downloads again.
  - Note that on iPhone / iPad the Home Screen app keeps its own copy, separate from Safari.
- **Parents' tip on the home page** (browser only, never in the Home Screen app; can be closed): Share › Add to Home Screen › open from the icon › Settings › Use without internet › Download.

## v0.9.1 — 2026-11-28 — Offline download made reliable on iPhone
- Owner's iPhone test (airplane mode): the app opened, but no pictures or voices had been saved. The background download relied on the service worker staying alive, which iPhone Safari doesn't guarantee, and nothing showed that the download wasn't finished.
- Pictures and voices are now stored **while the app installs** (best effort), and **every time the app opens with internet the page itself fetches anything still missing**. It also retries when the connection comes back.
- **Home page note for grown-ups:** "Saving the stories for use without internet… 67%", then "✓ Ready to use without internet". Parents settings show the file count (e.g. 302/302).

## v0.9.0 — 2026-11-28 — Works without internet (home-screen app)
- **Offline:** a service worker (`sw.js`) stores the whole app and story on the device: page, code, data, all pictures, all playable narration (normal + bedtime) and sounds. That's 302 files, 7.2 MB.
  - The app itself is stored when the service worker installs; pictures and voices download in the background.
  - Read to Me, Read & Play, Story Cinema, mini-games and Bedtime all work with no internet.
  - Audio "Range" requests get partial answers, as iPhone Safari needs.
- **Updates by themselves:** every file is stored under a content fingerprint (`data/offline.json`, made by `tools/build_offline.py`). A new version is noticed automatically, only changed files are downloaded again, and old copies are removed. Pages are fetched internet-first, so updates arrive as soon as there is a connection.
- **Parents settings › Use without internet:** status (downloading %, "Ready … 7.2 MB on this device", or what to do) and a "Check again" button. The app asks the browser to keep the stored files (persistent storage).
- **Home-screen app:** `manifest.webmanifest` (name, colours, standalone), app icons (180 / 192 / 512 px and a maskable icon) from the Play Stories logo.
- Tools: `bump_version.py` also rebuilds the offline list; the audio workflow rebuilds it after new recordings; `validate.py` fails if the offline list is out of date.

## v0.8.1 — 2026-11-28 — Bedtime keeps reading when the screen locks
- Owner's iPhone test: after locking the screen, Bedtime showed "paused" and needed Play. Causes: picture mode paused on purpose in the background, and iOS can end a web page's audio in the silent gaps between sentences.
- Bedtime (pictures **and** listen only) now keeps reading while the screen is locked:
  - a quiet 1-second silence loop (`assets/audio/silence-1s.wav`) fills the gaps between sentences and pages while the page is hidden;
  - pages keep turning;
  - if iOS pauses a sentence anyway, it continues by itself when the screen is unlocked.
- Lock screen / Control Centre (Media Session): story title and cover, with play, pause, previous and next.
- Read to Me, Read & Play and Story Cinema still pause in the background, as before.

## v0.8.0 — 2026-11-28 — Bedtime mode
- **New Bedtime mode** (home page moon tile, or "Bedtime Story" on the story page). Two parts:
  - **Start screen** `#/bedtime`: pick a story and set the parent options, remembered on this device:
    - **Pictures / Listen only**
    - **Turn pages by itself:** on / off. When off, the next arrow glows softly.
    - **Sleep timer:** end of story, 5, 10, 15 or 20 min.
    - **Words on screen:** on / off (default off).
  - **Player** `#/bedtime/<story>/<page>`:
    - Dark night colours; dimmed, slightly blue pictures; 1.3 s cross-fades.
    - The calm animation profile only: slow breathing, no blinking, no story actions.
    - No sound effects, no quizzes, no games, no celebrations.
    - Pause / resume / previous / next; controls fade after 5 s and come back on a touch.
    - The address follows the page; 4 s viewing time before each page turn.
- **Bedtime narration:** 50 new Edge TTS recordings (draft), generated by GitHub Actions (`type: bedtime`).
  - One gentle female narrator reads every line, including the wolf: Sonia −20 % / Xiaoxiao −22 %, −2 Hz.
  - Includes an intro ("It's time for a bedtime story…") and a good-night message ("Good night, little one. Sweet dreams.").
  - Played at normal speed because the recordings are already slow; the parent's speed setting is restored afterwards.
  - Falls back to the normal narration if a bedtime file is missing.
- **Sleep timer:** when the time is up, the current sentence finishes, then "Good night" is said and the screen fades to a dark moon screen. The screen then dims further, and the screen-awake lock is released.
- **Listen only:** a dark moon screen with no picture. Narration is allowed to continue when the page is hidden or the screen locks. This depends on the browser and is **not yet tested on a real iPhone**.
- Tools: `generate_audio.py` and `build_audio_manifest.py` know the `bedtime` type; `voices.json` has the bedtime voices.

## v0.7.0 — 2026-11-28 — Animated Story Cinema & artwork consistency
**Priority 1 – artwork fixes (from the owner's iPhone test)**
- **Character feet re-cut** from the original ChatGPT pictures (`tools/process_art.py`, new `clean_cutout`). The v0.5 background removal had taken away parts of the pink legs (holes near the hooves), left white patches between the legs and kept a beige floor shadow. Now: white gaps between legs are transparent, legs and hooves are complete, the floor shadow is removed (pigs) or reduced to a faint contact shadow (wolf, whose cream paws are shadow-coloured), white rims are un-mixed, and buttons stay white. Width and on-page scale unchanged; open- and closed-eye pictures share the same crop.
- **Corrected assets:** `pig-yellow-front`, `pig-green-front`, `pig-blue-front`, `wolf-front`, `wolf-34`, `wolf-blow` (+ all six `-blink` files) and the game cards `items/pig-yellow`, `items/pig-green`, `items/pig-blue`, `items/wolf`. Checked and already fine: waving pigs, pig with brick (page 4), houses and props.
- **Mini-games:** two questions still drew the retired vector pictures. Now both use the painted story pages:
  - **"How many little pigs?"**: was `p01.svg`, now painted page 1.
  - **"Find the bricks"**: was `p04.svg`, now painted page 4.
  All 7 questions and the completion screen now use only the approved art (checked by loading every question: no `.svg` requests). The completion screen shows the three pigs and the wolf and has a Home button.
- **One artwork list:** `data/artwork.json` (characters with poses and cards, objects, backgrounds, covers; retired vector files listed). Story scenes, picture choices, games and covers refer to it by name, and `js/artwork.js` resolves the names. `tools/validate.py` fails the build on an unknown name, a missing file, a game using retired vector art, or a hard-coded character picture in the code.
- **Cache versioning:** every image, sound, data file, module, stylesheet and icon is loaded with `?v=0.7.0`, so iPhone Safari picks up new artwork after an update. `tools/bump_version.py X.Y.Z` changes the number everywhere.

**Priority 2 – playback**
- **One shared playback state in Story Cinema** (narration, scene timeline, sound effects, subtitles, page turns):
  - **Pause:** freezes the narration and the whole scene, including the timers that end each action (so nothing is cut short on resume); sound effects stop; no page turns.
  - **Pause while waiting to turn the page:** the turn is suspended; Play continues to the next page.
  - **Resume:** continues from the same place in the sentence.
  - **Replay:** restarts the narration and resets the scene timeline.
- **Background:** narration is paused instead of stopped, and no page turns happen while the app is hidden (Cinema and Read to Me).
- **Page changes:**
  - Rapid taps: only the newest page wins; old callbacks and sounds are cancelled.
  - The page appears only when its pictures are loaded (max 1.5 s), fading in over the old page in 0.75 s, with no dark dip.
  - About **2.8 s** of viewing time after the narration (Read to Me auto-turn too).
- **Address and refresh:** the Cinema address follows the page (`#/cinema/…/N`, without reloading), so a refresh reopens the same page.
- **Controls** hide after **5 s** of playback, stay visible while paused, and come back on a tap. Before, every sentence or page change brought them back.
- **iPhone layout:**
  - The Cinema picture is sized to the stable viewport (`svh`), so it doesn't jump when Safari's toolbars move.
  - Landscape subtitles sit in the sky at the top of the picture, away from faces and feet; the last sentence stays until the next scene appears.
  - Picture games on phones in landscape put the picture beside the question.

**Priority 3 – storytelling**
- **Natural blinking:** each character on its own random 3–7 s rhythm, 120–180 ms per blink, sometimes a double blink. No blinking in Bedtime's calm profile.
- **Waving:** the yellow and green pigs switch to their painted waving pictures, placed by eye position so the head doesn't move. The blue pig, which has no soft-style waving picture, rocks gently. The old hop is gone (less bouncing).
- **Page 2–4:** the straw, sticks and bricks rustle as they are used ("straw / Swish", "sticks / Tap", "bricks / Brick by brick"), and the houses still build piece by piece.
- **Page 6:** soft wind lines and floating straw bits when the wolf puffs, and distant straw and stick houses that sway (never fall). The brick house shines.
- **Page 8:** the rainbow fades in on "happily" / 开开心心. The rainbow was separated from the painted sky with `tools/rainbow_split.py`, with no new image needed. The ending is calmer (gentle bob instead of hops).
- **Background:** soft pulsing sunlight on meadow pages and an occasional pastel butterfly (pages 1, 3, 8). The painted backgrounds themselves are not distorted.
- **Sound effects:** straw/brick sounds on the new movements, chime as the rainbow appears. All other sounds unchanged, and all respect the parent setting.

## v0.6.0 — 2026-11-28 — All 8 pages painted, every character blinks
- **Pages 7 and 8 now use painted art.** Page 7: the three pigs safe at the strong brick house and a tired wolf who nods when he is "all out of puff". Page 8: the rainbow meadow, two pigs waving, the blue-cap pig and the brick house, and the wolf saying goodbye.
- **Every pig and the wolf blink** on all pages. Pig blinks are drawn onto the original art: the open eyes are painted over with skin and soft closed-eye lines are added. ChatGPT's eyes-closed versions were redrawn up to 76 px off, so swapping them in would make the face jump. The wolf uses ChatGPT's own eyes-closed sheet, which lines up exactly.
- New action **leave**: the wolf takes a few steps away, fades, then comes back to his spot. It runs on "Goodbye" / 再见 (before, he walked in).
- The painted **rainbow** swells and brightens when tapped.
- New **cover** (three pigs with straw, sticks and a brick in front of the brick house) for the library, story page and end screen.
- `tools/process_art.py round3` and `tools/audio/fill_cue_times.py` (sets cue times from the existing word timings without regenerating audio).
- Not used: the blue-pig waving pictures, wolf-goodbye, the pig with straw and the pig with sticks (outlined style, a star on the cap, a small fang); the titled cover (frowning wolf); the window-pigs house (only in the small overview sheet, with a coloured haze). Originals kept in `art-source/`.
- Removed the ChatGPT upload test file.

## v0.5.1 — 2026-11-28 — Pages 1–6 painted (ChatGPT art)
- Painted scenes now on **pages 1, 2, 3, 4, 5 and 6**: meadow and path backgrounds, straw / stick / brick houses (built band by band in time with the narration), straw bundle, stick pile, brick stack, the three pigs (from the character sheet) and the lilac wolf (3/4 view walking in, blowing pose).
- Game picture choices now all use the painted art (houses, straw, sticks, bricks, pigs, wolf).
- Painted wolf: whole-body blow, wiggle and bob motions.
- Not used (inconsistent with the character sheets): yellow pig in a cap, pigs with bricks in caps, the grey wolf with a red bandana, the collapsing stick house. Pages 7–8 keep the vector art until their images arrive.

## v0.5.0 — 2026-11-28 — First ChatGPT artwork (page 4)
- **Page 4 now uses the owner's ChatGPT illustrations** as a layered scene: meadow background, brick house (built band by band in time with "built" / 盖), brick stack, and the pig in the blue cap (breathing, swaying, **blinking** with the eyes-closed version).
- `tools/process_art.py`: keeps originals in `art-source/`, removes white backgrounds (including pale floor shadows), trims, makes face-only blink overlays that line up exactly, crops backgrounds to 4:3, writes compact WebP.
- Game picture choices now use the new art for the three pigs and the wolf.
- Painted characters without separate arms or mouths use whole-body versions of wave, talk and nod. Painted houses get sparkles for "shine".
- Tests: feature 54/54, regression 13/13, layouts OK, MP3 sync on page 4 within 0.015 s.

## v0.4.1 — 2026-11-28 — Full Edge TTS narration (draft)
- Character voices chosen by the owner: pigs **en-GB-LibbyNeural** (−4 %, +20 Hz) / **zh-CN-XiaoxiaoNeural** (−6 %, +30 Hz); wolf **en-GB-RyanNeural** (−12 %, −4 Hz) / **zh-CN-YunxiNeural** (−12 %, −4 Hz). Narrator stays Sonia / Xiaoxiao. The three pigs vary slightly in speed and pitch around the chosen settings.
- GitHub Actions generated **all 170 spoken clips** (46 narration sentences, 42 words, 62 activity and game prompts, 16 encouragements, title and ending) with word timings; **all 36 word cues timed** in both languages.
- Whole story tested with the MP3s: every story action starts within **0.02 s** of its word.
- All audio is **draft** until someone listens and approves it.

## v0.4.0 — 2026-11-28 — Free media workflow + page 4 sample
**Completed and tested:**
- **Edge TTS narration pipeline:** `tools/audio/generate_audio.py` (voices in `tools/audio/voices.json`) makes MP3s and records word timings. Each animation cue's `"at"` is set automatically per language.
- **GitHub Actions:** *Generate audio (Edge TTS)* runs when `tools/audio/request.json` is pushed (or manually) and commits the MP3s back; *Validate story data* runs on every push.
- **Page 4 sample, real audio:** 6 narration sentences (EN Sonia + 中文 Xiaoxiao), 4 vocabulary words, 6 activity prompts = 16 MP3s (draft, not yet listened to by a person). Brick build starts within 0.02 s of the narrator saying "built" / "盖".
- 16 **voice auditions** (`assets/audio/auditions/`) to compare narrator, pig and wolf voices (Sonia, Libby, Ana, Maisie, Ryan, Thomas, Xiaoxiao, Xiaoyi, Yunxi, Yunxia).
- **Layered raster scenes** (`js/raster.js`) for ChatGPT PNG/WebP artwork, using the same layer contract: blinking and talking overlays, bodies that breathe and sway, houses that build band by band, taps, Read & Play, Cinema. Tested with stand-in images; page 4 is configured but **off** until the real art is uploaded.
- **ChatGPT illustration pack:** `docs/ILLUSTRATION_PROMPTS.md` (style block, character sheets, page 4 layers, sizes, names, upload steps).

**Missing:** ChatGPT artwork (can't be generated from this environment). Audio for pages 1–3 and 5–8, the words, games and feedback (waiting for your approval of the sample voices).
**Untested:** real devices; a person listening to the MP3s.

## v0.3.0 — 2026-11-28 — Storytelling experience
**Completed (code, tested in desktop Chrome at iPhone/iPad sizes):**
- Story rewritten: 23 sentences with dialogue across 8 pages, natural Mandarin, happy ending.
- One narration clip per sentence; **sentence highlighting**; true **pause/resume** (MP3 resumes in place); per-character preview voices; next page preloaded.
- Story actions synced to the narration now run in **Gentle** (default); fewer looping animations.
- **Story Cinema** mode: full-screen or simulated, automatic narration and page turns, prev/next/replay/pause, fading controls, subtitles (follow / EN / 中文 / both / off), screen stays awake.
- **Sound effects** (separate setting, quieter than narration, synced to actions).
- **Read & Play**: an activity on every page (count, find, build, tap-to-blow, choose, wave).
- **Learning games** after the story (7 questions: Listen & Tap, Count & Tap, Find the Object, Find the Colour, Match & Learn, story questions); games hub.
- Text auto-fits without scrolling; tiny screens hide the duplicate word buttons.
- Tools: `export_audio_script.py`, `make_sfx.py`, `cue-timer.html`; manifest covers 182 clips.

**Draft assets:** illustrations v0.3 (refined, layered), 12 synthesised sound effects, picture-choice items.
**Missing assets:** all 170 spoken clips (narration, words, prompts, feedback).
**Untested:** real iPhone/iPad/Android devices, real narration MP3s, real device voices, Web Audio on iOS with the silent switch.

## v0.2.0 — 2026-11-28 — Living picture book animations (not yet deployed)
- Illustrations rebuilt as layered SVG (art v0.2): every movable part is a named layer with its own pivot; same look as v0.1. Added butterflies, trees and floating straw/stick bits.
- New animation engine `js/animation.js` + `css/animation.css`, reusable for every story.
- Animation levels in Parents: Off / Gentle (default) / Interactive; Reduce Motion respected.
- Gentle: blinking, breathing, sway, head tilt, ear/tail flicks, drifting clouds, swaying flowers/grass/trees, falling leaves, butterflies, sun glow.
- Interactive: story actions for all 8 pages synced to the narrator's words, per language; replay in bilingual mode; pause/replay/page-change handling.
- Tap reactions on characters and objects (wave, wiggle, bloom, glow, flutter, help build …) + spoken word bubble with pinyin.
- Audio manager now publishes a narration timeline (MP3 time, speech word boundaries, estimates). Missing audio now waits a natural length instead of 0.9 s.
- Story JSON: `animation` block per page, `target` on vocabulary, story `glossary`. Audio manifest now 62 clips.
- Battery: scenery pauses after 60 s idle and in the background.
- Docs: `docs/ANIMATION.md`.

## v0.1.0 — 2026-11-27 — Phase 1 prototype (not yet deployed)
- Project structure, app shell, hash router.
- Home / Story Library with 10 story cards (1 available, 9 "coming soon" with rights notes).
- Language system: English, 简体中文, English + 中文; saved locally; switching keeps the current page.
- Story detail with four modes (Read to Me active; Read & Play, Mini Games, Bedtime Story marked "coming soon").
- Reusable reader: 8-page *The Three Little Pigs*, vocabulary hotspots + word chips with pinyin bubbles, progress dots, back/next/replay/play-pause/home, swipe and keyboard, auto page-turn option, The End screen, reading progress saved.
- Audio manager: MP3 first via audio manifest, no overlapping sound, labelled temporary preview voice when MP3 missing, slow/normal speed.
- Parents area (press-and-hold gate): language, speed, auto-turn, preview voice, reset progress, privacy note.
- Original draft illustrations (cover + 8 pages) and generator script.
- Docs: plan, asset checklist, decision log, test report.
