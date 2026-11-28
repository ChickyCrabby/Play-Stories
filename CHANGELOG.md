# Changelog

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
