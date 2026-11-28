# Play Stories — Plan (v0.4.0)

Master spec: `Play_Stories_Project.docx`. This repository is independent of Play ABC; nothing in Play ABC is touched.

## 1. Website structure (hash routes)

| Route | Screen | Phase |
|---|---|---|
| `#/` | **Home / Story Library**: language selector, Stories · Games · Bedtime tiles, story cards (cover, title, duration), Parents (gear) | 1 ✅ |
| `#/story/:id` | **Story detail**: cover, title (tap 🔊 to hear it), description, duration, modes: Read to Me · Read & Play · Mini Games · Bedtime Story, "continue from page n" | 1 ✅ (other modes show "Coming soon") |
| `#/read/:id/:page` | **Reader (Read to Me)**: full-width picture, 1–2 sentences, vocabulary hotspots + word chips, progress dots, Home · Back · Replay · Play/Pause · Next, swipe | 1 ✅ |
| `#/read/:id/end` | **The End**: Read again · More stories | 1 ✅ |
| `#/parents` | **Parents** behind a 3-second press-and-hold gate: language, narration speed, auto page-turn, temporary preview voice, reset progress, privacy | 1 (basic) ✅ → full in 4 |
| `#/play/:id/:page` | **Read & Play**: narration, then a gentle activity on every page | 0.3 ✅ |
| `#/cinema/:id/:page` | **Story Cinema**: full-screen, automatic narration and page turns, subtitles, fading controls | 0.3 ✅ |
| `#/learn/:id` | **Learning games** after the story: Listen & Tap, Count & Tap, Find the Object, Find the Colour, Match & Learn, story questions | 0.3 ✅ |
| `#/games` | Games hub (lists each story's learning games) | 0.3 ✅ |
| `#/bedtime` | Bedtime mode | 4 (placeholder now) |
| `tools/cue-timer.html` | Grown-up tool: mark animation cue times in recorded MP3s | 0.3 ✅ |

Hash routes work on GitHub Pages without server config, and every screen can be opened by a direct link.

## 2. Visual design

- **Feel:** soft pastel, rounded, friendly; no ads, no timers, no red "wrong" states.
- **Palette:** cream background `#FFF8F0`, ink `#4A3F63` (9.6:1 contrast), pink `#FFD6E0`, peach `#FFE0CC`, butter `#FFF1B8`, mint `#D6F2DC`, sky `#D9ECFF`, lilac `#E6DEFF`, coral accent `#F29A86`. Mandarin text in bilingual mode uses plum `#7A4FA0` so the two languages are easy to tell apart.
- **Type:** system rounded fonts (SF Pro Rounded on Apple) + PingFang SC / Noto Sans SC for Chinese. No web-font downloads (privacy + offline). Story text 24–42 px, bold.
- **Touch:** every control ≥ 48 px (most 56–96 px); reader buttons 72–96 px; double-tap zoom, text selection and long-press menus disabled for little fingers.
- **Characters (consistent on every page):** three pink pigs told apart by hat and overall colour — yellow straw hat (straw house), green beanie (stick house), blue builder cap (brick house); a soft lilac wolf with purple scarf, big round eyes and **no teeth or claws**.
- **Layouts:** portrait = picture on top, words + buttons below; landscape = picture left, words + buttons right. Respects iPhone notch/home-bar safe areas. No horizontal scrolling at any size (tested).
- **Motion:** gentle only (soft glowing hotspots, small "boing", wiggle on "coming soon"). All animation off when the device asks for reduced motion.

## 3. Bilingual language system

- Modes: **EN**, **中文**, **EN+中**. Selector is always visible (header and reader) and saved in `localStorage`.
- All UI strings live in `js/i18n.js` (`{en, zh}` pairs); all story content lives in the story JSON (`{en, zh}` pairs). Nothing is hard-coded in views.
- Bilingual mode shows English then 中文 stacked, and **speaks English first, then Mandarin — never at the same time**.
- Switching language: stops current audio immediately, keeps the same story and page, re-renders, and reads the page in the new language.
- `<html lang>` switches between `en-GB` and `zh-CN`; every text span carries its own `lang` attribute so screen readers and fonts pick the right language.
- Vocabulary bubbles show pinyin under the Chinese word (for parents).

## 4. Audio system

- **Primary source: pre-generated MP3** (`assets/audio/{en|zh}/…`). `data/audio-manifest.json` lists every clip with text, language, voice, duration and review status. Only `draft`/`review`/`approved` files are played.
- **Missing MP3:** the reader shows a visible badge. If the parent setting "temporary device voice" is on (default on during development), the device's own en-GB / zh-CN voice reads the text and the badge says **"Preview voice · 临时语音"** — never silent substitution. If off, the badge says **"Audio coming soon · 音频即将加入"**.
- One audio channel; anything new stops the old clip (no overlaps). Audio stops on navigation, language change and when the app goes to the background.
- Sound starts only after a tap (iOS/Android rule). A direct link shows a big "Tap to listen" button.
- Speed: Normal / Slow (MP3 `playbackRate` 0.85 with pitch preserved).

## 5. Repository structure

```
Play-Stories/
├── index.html                 App shell (one page)
├── .nojekyll                  Serve files as-is on GitHub Pages
├── css/styles.css             All styles (mobile-first)
├── css/animation.css          Living-picture-book animations (by level)
├── css/features.css           Highlighting, Read & Play, Cinema, games
├── js/
│   ├── app.js                 Router, shared header, language switching, data loading
│   ├── i18n.js                Language modes + every UI string (EN / 中文)
│   ├── audio.js               Audio manager (MP3 first, labelled preview voice, no overlaps)
│   ├── storage.js             Preferences + reading progress (localStorage)
│   ├── reader.js              Reusable story reader + The End screen
│   ├── animation.js           Scene animation engine (levels, per-sentence narration sync, taps, battery saving)
│   ├── sfx.js                 Gentle sound effects (Web Audio, quieter than narration, one at a time)
│   ├── story-helpers.js       Sentence clips, highlighting, text fitting, preloading
│   ├── activities.js          Read & Play activities + shared encouragement
│   ├── learn.js               Post-story learning games
│   ├── cinema.js              Story Cinema (full-screen / simulated full-screen)
│   ├── raster.js              Layered PNG/WebP scenes (ChatGPT artwork) using the same layer contract
│   ├── views.js               Home/Library, Story detail, Parents, Coming soon
│   └── icons.js               Inline SVG icons
├── data/
│   ├── stories.json           Library index (10 stories; 1 available, 9 planned + rights notes)
│   ├── stories/three-little-pigs.json   Complete 8-page story
│   ├── phrases.json           Shared spoken encouragement (EN / 中文)
│   └── audio-manifest.json    Generated list of every audio clip + status (182)
├── assets/
│   ├── icons/logo.svg
│   ├── images/three-little-pigs/  cover.svg, p01–p08.svg (layered, draft v0.3) + items/ (picture choices)
│   └── audio/
│       ├── en/three-little-pigs/  page-NN-sN.mp3 (per sentence), activity-*, learn-*, title, the-end (to be supplied)
│       ├── en/feedback/            praise / try-again … (to be supplied)
│       ├── sfx/                    12 draft sound effects
│       ├── en/vocab/              pig.mp3, straw.mp3 … (shared across stories)
│       ├── zh/three-little-pigs/
│       └── zh/vocab/
├── tools/
│   ├── generate_illustrations.py  Rebuilds the SVG artwork from shared character parts
│   ├── build_audio_manifest.py    Rebuilds data/audio-manifest.json from story JSON
│   ├── export_audio_script.py     Writes docs/AUDIO_SCRIPT.md (recording script)
│   ├── make_sfx.py                Synthesises the draft sound effects
│   ├── cue-timer.html             Marks cue times in recorded narration
│   ├── validate.py                Data/asset checks (GitHub Actions)
│   └── audio/                     generate_audio.py (Edge TTS), voices.json, request.json
├── .github/workflows/  generate-audio.yml · validate.yml
├── docs/  PLAN.md · ANIMATION.md · AUDIO_SCRIPT.md · ASSET_CHECKLIST.md · DECISION_LOG.md · TEST_REPORT.md · DEPLOYMENT.md
├── CHANGELOG.md
└── README.md
```

Later phases add `js/games.js`, `manifest.webmanifest`, `sw.js` and PNG app icons.

## 6. Story data schema (summary)

`id`, `title{en,zh}`, `description{en,zh}`, `durationMin`, `cover`, `theme`, `audio.title/theEnd{en,zh}`, `rights`, `characters[]`, and `pages[]` with: stable `id`, `image`, `alt{en,zh}`, `text{en,zh}`, `audio{en,zh}`, `vocab[]` (`id`, `word{en,zh}`, `pinyin`, optional `hotspot{x,y,r}` in % of the picture), and `interaction` (type, target, answer/choices, prompt{en,zh}; used from Phase 2). Vocabulary audio path is derived: `assets/audio/{lang}/vocab/{id}.mp3`.

## 7. Story content (v0.3)
Every page now has 2–3 short sentences with simple dialogue (pigs and wolf), natural Mandarin, and a clear beginning, middle and happy ending (the wolf says sorry and goes home). Story data: `pages[].sentences[]` (`id`, `speaker`, `text{en,zh}`, `audio{en,zh}`), `voices`, `activity`, `learn`, `items`.

## 7b. Animations
See `docs/ANIMATION.md`: Off / Gentle (default) / Interactive levels, narration-synced story actions, tap reactions, calm profile for Bedtime.

## 8. Roadmap

1. **Phase 1 (this release):** home, language system, library, story detail, 8-page reader, audio playback, basic parents settings.
2. **Phase 2:** Read & Play interactions from the JSON (count pigs, tap straw/sticks, build with bricks, find the wolf, tap to blow, choose the brick house, wave) + reusable game engine.
3. **Phase 3:** Listen & Tap, Count & Tap, Match & Learn; next stories after review.
4. **Phase 4:** Bedtime mode, full parent controls, PWA/offline, device testing.
5. **Phase 5:** optional Play ABC link, iOS packaging assessment.
