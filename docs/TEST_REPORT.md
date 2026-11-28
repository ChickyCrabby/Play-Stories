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
