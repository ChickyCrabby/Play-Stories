# Deployment — GitHub Pages

**Live site:** https://chickycrabby.github.io/Play-Stories/
**Repository:** https://github.com/ChickyCrabby/Play-Stories (independent of Play ABC)

## One-time setup (done once, 2026-11-28)
1. Repository `Play-Stories`, public, branch `main`.
2. Settings › Pages › Build and deployment › Source: **Deploy from a branch** › Branch **main** / **(root)** › Save.
3. `.nojekyll` in the root makes GitHub serve every file as-is.

## Publishing an update
- Push to `main`. GitHub rebuilds the site automatically within 1–3 minutes (Actions tab shows "pages build and deployment").
- Phones may keep the old version for a short while: close and reopen the tab, or pull down to refresh.

## Generating narration (Edge TTS, free)
1. Edit `tools/audio/request.json` on GitHub (for example `"pages": ["all"]`, `"types": ["narration","vocab","glossary","activity","learn","feedback","title"]`, bump `"run"`), then commit. Or go to **Actions › Generate audio (Edge TTS) › Run workflow**.
2. Wait about 1–5 minutes. The workflow commits the MP3s, `data/timings/…`, the updated story cue times, the audio manifest and `docs/AUDIO_SCRIPT.md`.
3. Listen and review, then mark files `approved` (with `reviewer`) in `data/audio-manifest.json`.
4. To change voices, edit `tools/audio/voices.json` and run again with *force* on.
Locally: `pip install edge-tts && python3 tools/audio/generate_audio.py --request tools/audio/request.json`.

## Adding ChatGPT illustrations
Follow `docs/ILLUSTRATION_PROMPTS.md`. Upload to `assets/images/three-little-pigs/raster/pNN/`, then set that page's `scene.enabled` to `true` in the story JSON (or ask Claude to integrate and check it).

## Adding recorded audio (alternative)
1. Add MP3s under `assets/audio/…` (names in `docs/AUDIO_SCRIPT.md`).
2. Run `python3 tools/build_audio_manifest.py` and `python3 tools/export_audio_script.py`.
3. Use `https://chickycrabby.github.io/Play-Stories/tools/cue-timer.html` to mark cue times; replace `data/stories/three-little-pigs.json` with the downloaded file.
4. Commit and push.

## Testing locally
```bash
python3 -m http.server 8000     # then open http://localhost:8000 (or http://<computer-ip>:8000 on a phone, same Wi-Fi)
```
ES modules need a web server; opening `index.html` as a file won't work.

## On iPhone / iPad
Open the site in Safari › Share › **Add to Home Screen**. Story Cinema then fills the whole screen. Settings and progress are stored on each device separately.
