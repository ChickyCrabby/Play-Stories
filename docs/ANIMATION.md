# Living Picture Book — Animation System (v0.2.0)

Goal: gentle, slow movement that helps a 2–4-year-old follow the story and notice vocabulary. It's a picture book that comes alive, not a cartoon. Applied to *The Three Little Pigs* first, and built to be reused for every story.

## 1. Animation levels (Parents › Animation)

| Level | What moves | Default |
|---|---|---|
| **Off** | Nothing. Still pictures; everything else works (narration, words, navigation). | |
| **Gentle** | Blinking (all characters, random timing), breathing, slow sway and head-tilt, ear/tail flicks (only characters in the scene's `focus`), drifting clouds, swaying flowers/grass/trees, falling leaves, fluttering butterflies, soft sun glow, rainbow shimmer. | ✅ |
| **Interactive** | Gentle + story actions synced to the narration + tap reactions on characters/objects. | |
| *calm* (internal) | Bedtime mode: breathing, slow clouds, star twinkle, moon glow, water only. No blinking, jumping, flashing or celebrations. Ready for Phase 4. | |

The device's **Reduce Motion** setting always wins (forces Off). Saved in `localStorage` (`prefs.animLevel`).

## 2. How a page is built (layer contract)

Illustrations are SVG files that the reader inlines so each layer can move. `tools/generate_illustrations.py` draws them from shared parts, so characters are identical on every page.

- Layer stack per page: `layer-back` (sky, sun, clouds, hills, trees) → `layer-main` (characters, houses, props, effects) → `layer-front` (flowers, grass).
- `data-id` — unique animation target on the page: `pig-yellow`, `pig-green`, `pig-blue`, `wolf`, `straw-house`, `stick-house`, `brick-house`, `straw`, `sticks`, `bricks`, `wind`, `debris`, `sun`, `rainbow`, `cloud-1`, `flower-1`, `tree-1`, `butterfly-1` …
- `data-tap` — what the child touched (`pig`, `wolf`, `flower` …) → tap reaction + spoken word from the story `glossary`.
- Body parts: `c-move` (walk/hop) › `c-sway` › `c-breathe` › `c-head` (`c-ear-l`, `c-ear-r`, `c-eyes`, `c-mouth`, `c-cheeks`), `c-arm` (`data-pose` up/down/hold), `c-tail`, `c-leg-b`, `c-leg-f`.
- Scenery: `env-cloud`, `env-flower`, `env-grass`, `env-tree`, `env-leaf`, `env-sun`/`env-sunglow`, `env-rainbow`, `env-butterfly` (+ `c-wing`). Bedtime-ready: `env-star`, `env-moon`, `env-water`.
- Effects: `fx-wind`/`fx-gust`, `fx-debris`, `fx-sparkle`.
- Building pieces: `.piece` with `--i` (order) and `data-in` (`drop` / `pop` / `rise`).
- **Pivots:** every part that turns or scales is wrapped so its pivot (shoulder, neck, stem base, ear base) is its local origin, so CSS `rotate()/scale()` turns it naturally. If an illustrator replaces the art, they must keep these group names and pivots. See section 7.

## 3. Story actions synced to narration (Interactive)

Defined per page in the story JSON:

```json
"animation": {
  "focus": ["pig-blue"],
  "cues": [
    { "word": { "en": "pig",   "zh": "小猪" }, "action": "wave",  "target": "pig-blue" },
    { "word": { "en": "built", "zh": "盖"  }, "action": "build", "target": "brick-house",
      "at": { "en": 1.35, "zh": 1.10 } }
  ],
  "taps": { "bricks": { "action": "build", "target": "brick-house" } }
}
```

Timing is worked out separately for each language and each clip:
1. **Recorded MP3 + `at` seconds** → the action fires at that exact second (most accurate; fill in after recording).
2. **Device voice** → fires when the narrator reaches the word (speech word-boundary events).
3. **Otherwise** → fires at the word's position in the sentence × clip length (estimate).

Rules implemented:
- Bilingual mode: actions reset and **replay for the Mandarin clip**.
- Pause → narration actions freeze. If the action hadn't started yet, the full picture is restored (never a half-empty page).
- Replay / Play → actions restart from the beginning.
- Page change → the old scene, its timers and its audio are destroyed. Nothing carries over between pages.
- Narration ends before a cue was reached → the remaining actions still play.

| Page | Narration word (EN / 中文) | Action |
|---|---|---|
| 1 | three / 三 | the three pigs wave one after another (+ blink, breathe, sway) |
| 2 | pig / 小猪 · built / 盖 | yellow pig lifts the straw; straw house appears piece by piece |
| 3 | pig / 小猪 · built / 盖 | green pig lifts the stick; sticks drop into place one by one, then roof |
| 4 | pig / 小猪 · built / 盖 | blue pig lifts the brick; bricks stack row by row, then chimney, roof, window, door |
| 5 | wolf / 狼 | wolf walks in gently (legs swing, body bobs, tail wags) |
| 6 | blew / 吹 | wolf puffs cheeks and leans; wind streams flow; straw and stick bits float. **The brick house doesn't move.** |
| 7 | brick house / 砖房子 · safe / 安全 | sparkles around the strong house; pigs bob happily in the window |
| 8 | happy / 开心 · together / 在一起 | pigs hop gently, then wave goodbye |

Action library (reusable): `wave, hop, bob, nod, talk, build, walk, blow, gust, shine, wiggle, bloom, glow, flutter, puff, shake, bounce`.

## 4. Touch (Interactive)

Tap a **pig** → waves (or lifts what it's holding) · **wolf** → giggly head wiggle and tail wag · **flower** → blooms · **sun** → glows · **butterfly** → flutters away and back · **cloud** → puffs · **tree** → rustles · **house/prop** → gentle squash · **bricks / sticks / straw** → help build the house (pages 2–4) · **brick house** (pages 6–7) → sparkles · **pigs in the window** → bob.
Every tap also says the word (English, 中文 or both) and shows a word bubble with pinyin. Tapping works anywhere on the character, with no precision, timing or gestures needed. Vocabulary hotspots also animate their character. At Gentle/Off, tapping still says the word, without the animation.

## 5. Performance and battery

- Only `transform` and `opacity` are animated (GPU-friendly on iPhone/iPad/Android). There's no video; each page is about 10–17 KB of SVG.
- Scenery animations pause after **60 s** without touches or narration, and whenever the app is in the background.
- Only the current page exists in memory; leaving a page removes its scene, listeners, timers and animation loop.

## 6. Bedtime (Phase 4)

The engine and CSS already contain the `calm` level. When Bedtime mode is built, it will use night versions of the scenes (stars, moon, water), slower narration and `calm` animations only.

## 7. Requirements for future or replacement artwork
- Deliver **layered SVG** (preferred) using the group names above, or separate transparent PNG/WebP layers per character/object if painted.
- Keep each movable part separate: eyes, mouth, head, ears, arms, tail, legs, wings, house pieces, effects.
- Keep character designs identical across pages (same colours, hats, proportions).
- Nothing frightening; the wolf stays soft (no teeth/claws).
