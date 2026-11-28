# Play Stories · 故事乐园

Bilingual (English / 简体中文) interactive picture stories for children aged 2–4. No ads, no accounts, no tracking.

**Version:** 0.4.0 — free media workflow (Edge TTS via GitHub Actions, ChatGPT art pipeline) (see `CHANGELOG.md`). **Live:** https://chickycrabby.github.io/Play-Stories/

| | Status |
|---|---|
| Story Library, Read to Me (sentence highlighting, pause/resume), Read & Play, Story Cinema, learning games, animations, sound-effect system | ✅ built, tested in desktop Chrome at phone/tablet sizes |
| Illustrations (layered SVG v0.3), 12 sound effects | 🟡 draft — needs review |
| Narration (Edge TTS) | 🟡 page 4 sample generated (16 MP3, draft); other pages ⬜ — generate with *Actions › Generate audio* |
| ChatGPT illustrations | ⬜ prompts ready (`docs/ILLUSTRATION_PROMPTS.md`); raster scene support built |
| Real iPhone / iPad / Android testing | ⬜ not done yet |
| Bedtime mode, offline/PWA | ⬜ Phase 4 |

## Run locally
ES modules need a web server:
```bash
cd Play-Stories
python3 -m http.server 8000
# open http://localhost:8000  (on a phone: http://<your-computer-ip>:8000 on the same Wi-Fi)
```

## Deploy to GitHub Pages
See `docs/DEPLOYMENT.md` (already set up). Summary:
1. Create a **new** repository named `Play-Stories` (do not reuse Play ABC).
2. Upload the contents of this folder to the `main` branch (keep `.nojekyll`).
3. Settings › Pages › Source: *Deploy from a branch* › `main` / root.
4. The site will be at `https://<username>.github.io/Play-Stories/`. All paths are relative, so it works in a sub-folder.

## Add narration audio
Recording script: `docs/AUDIO_SCRIPT.md`. Drop MP3s in `assets/audio/…`, run `python3 tools/build_audio_manifest.py`, then time the cue words with `tools/cue-timer.html`.

## Edit or add a story
Story content is JSON in `data/stories/`. Add the story to `data/stories.json` with `"status": "available"`. The same reader is used for every story.

## Docs
- `docs/PLAN.md` — structure, design, language system, file layout, roadmap
- `docs/ANIMATION.md` — animation levels, narration sync, sound effects, Read & Play
- `docs/AUDIO_SCRIPT.md` — recording script (EN + 中文, voices, cue words)
- `docs/DEPLOYMENT.md` — GitHub Pages, audio generation, uploading art
- `docs/ILLUSTRATION_PROMPTS.md` — ChatGPT prompts and layer specs
- `docs/ASSET_CHECKLIST.md` — illustrations and audio needed
- `docs/DECISION_LOG.md` — decisions and open questions
- `docs/TEST_REPORT.md` — what was tested and known issues
