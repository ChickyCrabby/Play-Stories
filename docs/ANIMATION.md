# Living Picture Book — Animation & Sound System (v0.3.0)

Goal: gentle, slow movement that helps a 2–4-year-old follow the story and notice words. It should feel like a picture book that comes alive, not a cartoon or a slideshow.

## 1. Levels (Parents › Animation)

| Level | What moves | Default |
|---|---|---|
| **Off** | Nothing. Still pictures; narration, highlighting, words and activities all still work. | |
| **Gentle** | Breathing and blinking; a little sway, head tilt and ear/tail flicks (a few times, then they rest); drifting clouds; flowers, trees and butterflies (a few times, then rest). **Plus the story actions, in time with the narrator** (houses being built, the wolf walking, blowing, waving, hopping…). | ✅ |
| **Interactive** | Gentle + touch reactions on characters and objects in Read to Me. | |
| *calm* (Bedtime, Phase 4) | Breathing, slow clouds, stars, moon, water only. | |

- Read & Play and the learning games always allow taps, because they're interactive modes the parent chose.
- The device's Reduce Motion setting always forces Off.
- **v0.3 change:** story actions now run in Gentle (the default), so parents don't need to turn anything on.

## 2. Layer contract (unchanged from v0.2)
`data-id` = target (`pig-yellow`, `wolf`, `brick-house`, …), `data-tap` = what was touched, `c-*` = body parts with pivots, `env-*` = scenery, `fx-*` = effects, `.piece` (`--i`, `data-in`) = building pieces. Illustration v0.3 adds only static decoration (gradients, ground shadows, details), so every pivot and id is the same.

## 3. Narration sync, one sentence at a time

Narration is now **one clip per sentence**. Cues name their sentence:

```json
{ "sentence": "s1", "word": { "en": "built", "zh": "盖" }, "action": "build", "target": "brick-house",
  "duration": 6500, "at": { "en": 1.35, "zh": 1.10 } }
```

- No `word` → the action starts when the sentence starts (used for character lines: `talk`, `hop`…).
- Timing order: recorded MP3 + `at` (seconds into that sentence, set with `tools/cue-timer.html`) → device-voice word boundary → word position × sentence length.
- **Sentence highlighting:** the sentence being read is highlighted in the text (English or Mandarin line). In Story Cinema it becomes the subtitle.
- **Bilingual:** after the English sentences, the scene resets and the actions replay with the Mandarin sentences.
- **Pause:** freezes narration actions and keeps the highlight. **Resume:** MP3 continues from the same moment; the device voice restarts the current sentence. Actions that already happened aren't repeated.
- **Stop / page change:** everything from the old page is removed. A house that was still waiting to be built is shown complete, never half-empty.

| Page | When | Action (+ sound) |
|---|---|---|
| 1 | "three" / 三 | pigs wave one by one |
| | "yellow / green / blue" · 黄 / 绿 / 蓝 | each pig nods as its colour is named |
| | pigs' line | pigs talk and hop (boing) |
| 2 | "built" / 盖 | straw house builds over about 4 s (straw rustles) |
| | pig's line | yellow pig talks and lifts the straw |
| 3 | "built" / 盖 | sticks drop in one by one (wooden tocks) |
| 4 | "built" / 盖 | bricks stack row by row over about 6.5 s, through "brick by brick" (soft clacks) |
| | "strong" / 结实 | sparkles around the house |
| 5 | "wolf" / 狼 | wolf walks in (footsteps) |
| | wolf's line / pigs' "No, no, no!" | wolf talks / houses give a little bounce |
| 6 | "puff" / 吹 · "blew" / 吹 | wolf puffs and leans, wind streams, straw and stick bits float (wind) |
| | "did not move" / 一动也不动 | sparkles: the brick house is strong |
| 7 | "brick house" / 砖房子 · "safe" / 安全 | sparkles, pigs bob in the window |
| 8 | wolf's line · "Goodbye" / 再见 | wolf talks, then walks away |
| | "waved" / 挥挥手 · "happily" / 开开心心 | pigs wave, then hop |

Pages 1–4 and 8 also play soft birdsong once when the page opens.

## 4. Sound effects (Parents › Sound effects)
- Separate setting, on by default, always quieter than the narrator (35 % volume), one effect at a time, never during the background.
- Story actions bring their own sounds (table above). Taps: pig → soft snort, flower/cloud → pop, sun → sparkle, wolf → boing.
- Completion chime: end of story, finished activities and games.
- Background music: none (optional and off by default if ever added).
- Files are **drafts** (`tools/make_sfx.py`). See ASSET_CHECKLIST.

## 5. Read & Play activities (after each page's narration)

| Page | Activity | How |
|---|---|---|
| 1 | Count & Tap | How many pigs? Big number cards 2 / 3 (with dots). A wrong answer gets "Let's count together" and the pigs nod one by one. |
| 2 / 3 | Find the object | Tap the straw / the sticks in the picture |
| 4 | Build | Tap the bricks 5 times; the house grows with every tap |
| 5 | Find | Tap the wolf |
| 6 | Tap to blow | Tap the wolf 3 times, and the wind blows each time |
| 7 | Choose | Which house kept the pigs safe? (straw / brick picture cards) |
| 8 | Tap all | Tap each pig to wave goodbye |

Spoken prompt, praise and hint. Unlimited retries. After two misses the right answer glows softly. No timers, no "wrong" sounds. Choice cards sit beside or below the picture so they never cover it.

## 6. Performance and battery
Only `transform` and `opacity` animate. Idle loops stop after a few cycles. Scenery freezes after 60 s without touches or narration, and whenever the app is in the background. The next page's picture, narration files and sounds are preloaded.
