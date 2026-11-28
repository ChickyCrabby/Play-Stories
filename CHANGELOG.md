# Changelog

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
