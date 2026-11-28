# Test Report — v0.9.2 (2026-11-28) · Manual offline download
Chrome with the service worker: 11/11 ✅
- First visit and browsing online store only the app (36 files).
- Parents: Download → 302/302 → pictures and narration work offline.
- After opting in, missing files are fetched on the next online start.
- Remove → back to 36 files, and no re-download.
- The app still opens offline without the download.
- The tip appears in the browser and stays closed once closed.

**iPhone:** v0.9.1 offline confirmed by the owner from the Home Screen app; v0.9.2 flow not yet tested on iPhone.

---

# Test Report — v0.9.1 (2026-11-28)
- Chrome: install stores all 302 files; offline suite 10/10 ✅
- Interrupted download simulated (150 pictures/voices removed): opening with internet re-fetched them (home note 67% → 84% → ✓), then page 1 offline showed 11/11 pictures ✅
- **iPhone (owner, v0.9.0): failed – no pictures/sound offline.** Fixed above; needs the owner's re-test.

---

# Test Report — v0.9.0 (2026-11-28) · Offline

Headless Chrome with the service worker enabled. **Not tested on iPhone Safari / home-screen app yet.**

| Check | Result |
|---|---|
| First visit stores all 302 files (7.2 MB) | ✅ ~1 s on the local server |
| Parents shows "Ready: works without internet (7.2 MB on this device)" | ✅ |
| Internet off: home, story page, Read to Me, Read & Play, games, Bedtime open | ✅ |
| Internet off: all 11 pictures on page 6 load; narration MP3 plays (Range answered) | ✅ |
| Internet off: Story Cinema plays; Bedtime plays its own recordings; refresh works | ✅ |
| Internet off: no failed requests, no page errors | ✅ |
| Update: one file changed → only that file downloaded again, old copy removed | ✅ |
| v0.7 suite 19/19 · layouts OK · validate 0 errors | ✅ |

---

# Test Report — v0.8.1 (2026-11-28) · Bedtime with a locked screen
- Chrome with the page hidden (simulated lock), picture mode: narration continued, silence filled the gaps, page 2 → page 3 turned by itself ✅
- Sentence paused by the system, then the page shown again: playback continued by itself ✅
- Media Session title "The Three Little Pigs", state "playing" ✅ · bedtime suite unchanged (19/21, the 2 are test-hook artefacts) ✅
- **Not done:** real iPhone screen lock. This is the check that matters and needs the owner's test.

---

# Test Report — v0.8.0 (2026-11-28) · Bedtime mode

**Environment:** headless desktop Chrome (iPad landscape size) and Chrome emulating iPhone screens (844×390, 390×844). **No real iPhone / Safari.**

| Check | Result |
|---|---|
| GitHub Actions: 50 bedtime clips generated (EN + 中文), all draft | ✅ |
| Story page Bedtime button opens the player; start-screen settings remembered | ✅ |
| Calm profile + dimmed picture; bedtime files at normal speed (parent "slow" restored on exit) | ✅ |
| Intro, then bedtime narration only, all MP3, narrator voice | ✅ |
| Auto page turn (4 s) and address update | ✅ |
| No sound effects, no story actions, no blinking, no quizzes during bedtime | ✅ 0 / 0 / 0 |
| Pause holds (no page turn), resume | ✅ |
| Sleep timer (clock advanced 6 min): sentence finishes, "Good night", no new page | ✅ |
| Listen only: no picture, moon screen; keeps reading when the page is hidden (simulated) | ✅ in Chrome; **iPhone screen-lock behaviour untested** |
| Last page → good-night screen | ✅ |
| Auto turn off: waits, next arrow glows, Play goes on | ✅ |
| Leaving Bedtime: normal colours back | ✅ |
| v0.7 checks 19/19 · feature suite 53/54 · regression 12/13 · layouts OK | ✅ The two "fails" are the old checks that Bedtime shows "coming soon" (intended change) |

**Not done:** real iPhone/iPad; listening review of the 50 bedtime recordings.

---

# Test Report — v0.7.0 (2026-11-28)

**How it was tested:** automated browser tests in **desktop Chrome (headless)** at iPad landscape size, plus Chrome **emulating iPhone screens** (844×390 landscape and 390×844 portrait, 3× pixels, touch, iPhone user agent). **No real iPhone or iPad and no Safari/WebKit were available**, so Safari-specific behaviour (audio unlock, toolbars, safe areas, background audio) is unverified and needs a real-device check.

| Check | Result |
|---|---|
| Character feet: all 6 re-cut characters composited on a dark background and on the meadow at full resolution (visual) | ✅ no holes, no white patches, buttons intact; wolf keeps a faint contact shadow |
| Every mini-game question (7) + completion screen: picture requests | ✅ only painted WebP art, all with `?v=0.7.0`; no `.svg` character art |
| Validator (artwork names, files, retired art, hard-coded paths) | ✅ 0 errors |
| Random blinking (22 s on page 1) | ✅ all 3 pigs blink independently; 121–178 ms; gaps 3.1–6.4 s |
| Waving pose alignment (eye centre, SVG geometry) | ✅ within 0.07 px of the standing pose |
| Cinema pause / resume | ✅ narration paused, 0 running scene animations, no page turn in 4 s, resumes at the same second |
| Pause during the wait before a page turn, then Play | ✅ turn suspended; Play goes to the next page |
| Address follows the page; refresh reopens it | ✅ |
| Rapid "next" ×4 | ✅ one scene, the right page's narration, address in step |
| App hidden (simulated) | ✅ narration paused (not lost), no page turn in 9 s |
| Language switch while playing | ✅ narration restarts in 中文, one voice |
| Controls hide after 5 s of playback | ✅ |
| Landscape subtitles in the top quarter of the picture | ✅ |
| Page 8 rainbow hidden until "happily", visible at the end | ✅ |
| Whole story with MP3s (EN+中): every word-cued action incl. new ones | ✅ 58/58 within 0.017 s |
| v0.3 feature suite / regression / layouts (5 sizes) | ✅ 54/54 · 13/13 · no overflow |
| iPhone-size screenshots: Cinema, Read to Me, games (landscape + portrait) | ✅ feet visible, no cropping; games side-by-side in landscape |

**Not done:** real iPhone/iPad Safari testing; listening review of the new sound timings.

---

# Test Report — v0.6.0 (2026-11-28) · All pages painted, blinks

- All 8 pages render the painted scenes; no missing files (no HTTP errors) ✅
- Blink frames checked visually for all 3 pigs (front and waving) and 3 wolf poses: same face, no jump or rim ✅
- Whole story in EN+中 with the MP3s: every word-cued action, including the new page 7 wolf nod and page 8 wolf leave, starts within 0.02 s of its word ✅. Page 6 wind gusts have no target in the painted scene (the wind is painted on the wolf). This was already the case in v0.5.1 ❕
- Feature suite 54/54 · regression 13/13 · layouts at 5 sizes, no overflow ✅
- **Not done:** real iPhone/iPad; owner review of the new pages in motion.

---

# Test Report — v0.5.0 (2026-11-28) · ChatGPT art on page 4

- Page 4 painted scene renders on iPad and iPhone sizes; no missing files (no HTTP errors) ✅
- Whole story with MP3s: page 4 build at +0.002 s (EN) / +0.006 s (中文) after the word; shine within 0.015 s ✅
- Blink overlay: both eyes close, no rim around the head (visual check) ✅
- Feature suite 54/54 · regression 13/13 · layouts at 5 sizes, no overflow ✅
- **Not done:** real iPhone/iPad; the owner's review of the art in motion.

---

# Test Report — v0.4.1 (2026-11-28) · Full narration

- GitHub Actions run *Generate audio (Edge TTS)*: 156 generated + 14 unchanged = 170 clips; 36 cue times set; validate 0 errors ✅
- Every narration file has word timings; durations 1.9–6.2 s ✅
- Whole story in EN+中, automatic page turns, real MP3s (desktop Chrome, iPad landscape size): only MP3s used (no device voice); all 38 word-cued actions (both languages) start **0.001–0.017 s** after the word time ✅ (page 6's second "blew" checked separately: 0.639 s against 0.633 s ✅)
- No duplicate actions and no leaked listeners after page turns, language switches and Cinema navigation ✅
- Device-voice fallback (audio files hidden): v0.3 feature suite 54/54 ✅ · regression 13/13 ✅ · layouts no overflow ✅
- **Not done:** listening review of pronunciation and tone (all files draft); real iPhone/iPad testing.

---

# Test Report — v0.4.0 (2026-11-28) · Free media workflow + page 4 sample

**Environment:** GitHub Actions (ubuntu, edge-tts 7.3.1) for audio generation; headless Chrome (Playwright) for the app.

## Audio generation (real run on GitHub)
- Run *Generate audio (Edge TTS)* (push trigger): 318 Edge voices available; 16 page-4 clips + 16 auditions generated; 4 cue times set; `validate.py` 0 errors; assets committed back by the workflow ✅
- Files: MP3 24 kHz / 48 kbps mono. English sentences 2.9–3.5 s, Mandarin 3.4–4.4 s ✅
- Word timings look sensible (e.g. "built" at 1.619 s, 盖 at 2.550 s) ✅
- **Not done:** no person has listened to the audio yet (pronunciation, tone, character voices). All files are `draft`.

## App with real page 4 audio (desktop Chrome, iPad landscape size)
- Page 4 plays MP3s sentence by sentence (EN → 中文), highlight follows each sentence, no "Preview voice" badge ✅
- Brick build starts at 1.634 s (word 1.619 s) in English and 2.562 s (word 2.550 s) in Mandarin ✅
- Vocabulary word and Read & Play prompt play their MP3s ✅

## Layered raster scene (stand-in PNG/WebP made from the current art, not committed)
- 8/8: image layers render; same layer contract; blink overlay animates in Gentle; house hidden before "built" and building after it (MP3 cue); house complete at the end; Read & Play brick building works; Cinema renders it ✅

## Regression
- v0.3 feature suite 54/54 ✅ · regression 13/13 ✅ · layouts (5 sizes, EN and EN+中) no overflow ✅

## Known issues / limits
1. ChatGPT artwork isn't created yet (needs the owner). Page 4's raster scene is switched off until it's uploaded.
2. Only page 4 has real audio; other pages still use the labelled device voice.
3. Edge TTS needs internet at generation time (GitHub Actions); the app itself only plays the stored MP3s.
4. Real iPhone/iPad testing still pending.

---

# Test Report — v0.3.0 (2026-11-28) · Storytelling experience

**Environment:** headless Google Chrome (Playwright) served locally, with touch emulation at iPhone (390×844), iPhone SE (375×667), iPhone landscape (844×390), iPad (820×1180) and iPad landscape (1180×820) sizes. The narrator was simulated with a mock device voice that sends word-boundary events, so timing and order could be checked. MP3 pause/resume and MP3 cue timing were checked with temporary test tones, which were removed afterwards.

**NOT tested yet:** real iPhone Safari, iPad Safari or Android Chrome; real narration recordings (none exist); real device voices; how the draft sound effects actually sound; Web Audio with the iPhone silent switch; real browser full-screen on iPad.

## Feature checks: 54/54 passing
- Story page: Read to Me, Read & Play, Story Cinema and Games active; Bedtime still "coming soon" ✅
- Narration plays sentence by sentence in order; the current sentence is highlighted, and the highlight clears at the end ✅
- Story actions run in **Gentle** (default): waves, nods for each colour word in order, hops ✅
- Pause freezes actions and keeps the highlight; Resume continues the same sentence (not the start of the page); the build finishes; build sounds play ✅
- Bilingual: 3 English sentences, then 3 Mandarin; the brick build replays for Mandarin ✅
- Character voices: wolf lower and pigs higher than the narrator (preview pitch); wolf walk + footsteps ✅
- Gentle: tap says the word without a tap animation · Interactive: tap pig → wave + pig sound · Off: no animations, house complete ✅
- Sound-effects setting applied ✅
- Read & Play, all 8 pages complete (count with a wrong answer first, find straw with a miss first, find sticks, build 5 taps, find wolf, blow 3 taps, choose house, wave to all pigs); Next pulses; praise + chime ✅
- Learning games: wrong answers never advance; all 7 questions → "All done", 7 stars, no scores or timers shown ✅
- Story Cinema: picture fills the screen; narration starts automatically; subtitle = current sentence; controls fade after 3 s and return on tap; subtitles can be hidden or switched to 中文; pause/resume; next page; automatic page turn 7 → 8; The End card; exit returns to the story page ✅

## Other checks
- MP3 pause at 1.29 s → resume at 1.29 s (continues in place); "Preview voice" badge hidden for MP3 ✅
- MP3 cue time (`at`) fires at the recorded second ✅ (v0.2 check, same code path)
- Regression, 13/13: home → story, language switch keeps the page and reads Mandarin, `<html lang>`, language saved, next page, continue from page, end screen offers games, invalid page, unknown route, bedtime placeholder, parents gate, new settings, swipe ✅
- Reduce Motion: reader and cinema fully still, nothing hidden ✅ · Background: scene animations paused ✅
- Layout: no horizontal scrolling and **no text scrolling** on any tested size in English and EN+中 (pages 1 and 8, the longest). Smallest iPhone in bilingual mode hides the duplicate word buttons to fit ✅
- No console errors from the app ✅

## Known issues / limits
1. **No recorded narration.** The device voice is used and labelled; quality varies by device.
2. Device-voice resume restarts the current sentence (browser limitation); recorded MP3 resumes exactly.
3. Draft sound effects haven't been listened to by a person. Web Audio may be muted by the iPhone silent switch on older iOS (iOS 16.4+ is asked to use "playback" mode).
4. iPhone Safari has no real full-screen for pages, so Story Cinema uses a full-window layout there. "Add to Home Screen" gives the cleanest view.
5. Cue timings in the story are word-position estimates until real MP3s are timed with `tools/cue-timer.html`.
6. Illustrations are refined generated art, not hand-painted.

---

# Test Report — v0.2.0 (2026-11-28) · Animations

**Environment:** headless Google Chrome (Playwright), local web server, iPhone (390×844, touch) and iPad (820×1180) sizes. The narrator was simulated with a mock device voice that sends word-boundary events, so timing could be checked. The MP3 timing path was checked with a temporary 2-second test tone (removed afterwards).
**Not yet tested on real iPhone/iPad/Android hardware.** Smoothness, battery use and Safari's handling of SVG animation must still be checked by hand.

## Animation checks — 32/32 passing, no console errors
- Pictures load as layered SVG; default level is Gentle; focus characters marked; ambient animations running ✅
- Gentle: no story actions during narration; tapping a pig says "pig" with no animation ✅
- Interactive, all 8 pages: expected actions fire during narration (waves, straw/stick/brick builds, wolf walk, blow + wind + floating bits, sparkles + window bob, hop + wave) ✅
- Page 4: house is hidden at the start and the build waits for the word "built"; all bricks visible at the end ✅
- Bilingual: build replays for the Mandarin clip; English narrated before Mandarin ✅
- Pause freezes actions; pausing before the cue shows the complete house; Replay restarts actions ✅
- Page change: no leftover actions, previous narration cancelled ✅
- Taps: pig waves, flower blooms, sun glows, word bubble shown; tapping bricks builds the house; vocabulary hotspot animates its character ✅
- Off: no animations running at all ✅ · Reduce Motion forces Off and never hides the house ✅
- Parents: Animation setting has 3 levels and is saved ✅ · Background: scene animations paused ✅
- MP3 with recorded cue time (`at` = 1.2 s): the wolf started walking between 1.1 s and 1.5 s of playback ✅

## Regression — Phase 1 checks still pass
- 29/29 behaviour checks (navigation, language switching, audio, progress, parents gate, swipe, auto-turn) ✅
- No horizontal scrolling at iPhone and iPad sizes in portrait and landscape ✅

## Visual check
Mid-animation frames were reviewed. Arms pivot at the shoulder, bricks stack row by row, the wolf walks in from the left, and pigs hop and wave.

## Known issues / limits (v0.2.0)
1. Story actions need the **Interactive** level. The default (Gentle, per the brief) shows only blinking, breathing and scenery.
2. Until MP3 narration with cue times exists, sync uses speech word-boundaries (device voice) or an estimate. iOS voices support boundaries, but timing may be slightly early or late on some devices.
3. Pig sound effects ("oink") aren't included. There are no sound-effect files yet, and effects are planned with the Phase 4 sound settings.
4. 60-second idle sleep was not tested automatically (timer length).
5. Bedtime `calm` profile is prepared but not visible until Bedtime mode (Phase 4) exists.
6. Read & Play mode (activities, counting, choosing) is still Phase 2. Tap reactions currently live in the reader at Interactive level.

---

# Test Report — v0.1.0 (2026-11-27)

**Environment:** automated tests in headless Google Chrome (Playwright) served from a local web server, with touch emulation at iPhone and iPad sizes. Speech was simulated with a mock to check order/language/speed.
**Not yet tested on real devices** (iPhone Safari, iPad Safari, Android Chrome). Real Safari behaviour, real voices and real MP3 playback on iOS must still be checked by hand.

## Layout (no horizontal scrolling, no console errors)
| Viewport | Home | Detail | Reader EN | Reader EN+中 | Reader 中文 |
|---|---|---|---|---|---|
| iPhone portrait 390×844 | ✅ | ✅ | ✅ | ✅ | ✅ |
| iPhone landscape 844×390 | ✅ | ✅ | ✅ | ✅ | ✅ |
| iPad portrait 820×1180 | ✅ | ✅ | ✅ | ✅ | ✅ |
| iPad landscape 1180×820 | ✅ | ✅ | ✅ | ✅ | ✅ |

## Behaviour (28 automated checks, all passing)
- Direct link to page 3 opens page 3; "Tap to listen" shown and no sound before the first tap ✅
- Narration in English after tap, en-GB voice chosen, "Preview voice" label visible ✅
- Switch to 中文 keeps page 3, stops old audio, reads in zh-CN; `<html lang>` = zh-CN ✅
- Bilingual mode speaks English, then Mandarin, never together ✅
- Hotspot shows word + pinyin bubble and speaks the word ✅
- Pause stops audio; next / previous pages ✅; swipe left (touch and mouse) → next page ✅
- Language saved after reload; story detail offers "continue from page 3" ✅
- Page 8 → The End; completed story restarts at page 1 ✅
- Invalid page number → page 1; unknown story / route → friendly screen; Games / Bedtime placeholders ✅
- Parents gate: short tap does not open; 3-second hold opens ✅
- Auto page-turn after narration; slow speed applied ✅
- When an MP3 exists and is marked `draft`, it plays and the device voice is not used ✅ (tested with a temporary test tone, then removed)

## Known issues / limits
1. No recorded narration yet — all 48 MP3s missing (see ASSET_CHECKLIST.md). Preview voice quality depends on the device and is unreviewed.
2. iOS device voices: zh-CN and en-GB voices may need downloading on some devices (Settings › Accessibility › Spoken Content).
3. Pause does not resume mid-sentence; Play restarts the page (pages are one sentence).
4. No text highlighting (no timing metadata yet — per spec, only when available).
5. Not yet installable/offline (Phase 4). App icon is SVG only.
6. Illustrations are draft v0.1 and need your review.
7. ES modules need a web server (GitHub Pages is fine); opening `index.html` directly from disk will not work.
