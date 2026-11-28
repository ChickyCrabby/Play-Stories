# Play Stories · 故事乐园

Bilingual (English / 简体中文) interactive picture stories for children aged 2–4. No ads, no accounts, no tracking.

**Version:** 0.2.0 (Phase 1 + living picture book animations) — see `CHANGELOG.md`.

## Run locally
ES modules need a web server:
```bash
cd Play-Stories
python3 -m http.server 8000
# open http://localhost:8000  (on a phone: http://<your-computer-ip>:8000 on the same Wi-Fi)
```

## Deploy to GitHub Pages
1. Create a **new** repository named `Play-Stories` (do not reuse Play ABC).
2. Upload the contents of this folder to the `main` branch (keep `.nojekyll`).
3. Settings › Pages › Source: *Deploy from a branch* › `main` / root.
4. The site will be at `https://<username>.github.io/Play-Stories/`. All paths are relative, so it works in a sub-folder.

## Add narration audio
See `docs/ASSET_CHECKLIST.md`. Drop MP3s in `assets/audio/…`, then run `python3 tools/build_audio_manifest.py`.

## Edit or add a story
Story content is JSON in `data/stories/`. Add the story to `data/stories.json` with `"status": "available"`. The same reader is used for every story.

## Docs
- `docs/PLAN.md` — structure, design, language system, file layout, roadmap
- `docs/ANIMATION.md` — animation levels, layer contract, narration sync, taps
- `docs/ASSET_CHECKLIST.md` — illustrations and audio needed
- `docs/DECISION_LOG.md` — decisions and open questions
- `docs/TEST_REPORT.md` — what was tested and known issues
