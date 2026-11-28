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

## Adding audio later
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
