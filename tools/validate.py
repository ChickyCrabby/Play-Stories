#!/usr/bin/env python3
"""
Validate Play Stories data and assets (runs in GitHub Actions on every push).

Checks: JSON files parse; every story page has sentences with audio paths; animation cues point to
real sentences and their cue words appear in the text (both languages); referenced images exist and
SVGs are well-formed; audio manifest entries marked draft/review/approved exist on disk; approved
entries name a reviewer; raster scene layers (if enabled) exist.

Usage: python3 tools/validate.py      (exit code 1 on errors)
"""
import json
import sys
import xml.dom.minidom
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
errors, warnings = [], []


def err(msg):
    errors.append(msg)


def load(p):
    try:
        return json.loads((ROOT / p).read_text("utf-8"))
    except Exception as e:
        err(f"{p}: invalid JSON ({e})")
        return None


def main():
    for p in sorted((ROOT / "data").rglob("*.json")):
        load(p.relative_to(ROOT))
    lib = load("data/stories.json") or {"stories": []}
    for s in lib["stories"]:
        if s.get("status") != "available":
            continue
        story = load(s["file"])
        if not story:
            continue
        sid = story["id"]
        for f in [story["cover"], *story.get("items", {}).values()]:
            if not (ROOT / f).exists():
                err(f"{sid}: missing image {f}")
        for page in story["pages"]:
            pid = page["id"]
            img = ROOT / page["image"]
            if not img.exists():
                err(f"{sid}/{pid}: missing image {page['image']}")
            elif img.suffix == ".svg":
                try:
                    xml.dom.minidom.parse(str(img))
                except Exception as e:
                    err(f"{sid}/{pid}: SVG not well-formed ({e})")
            sents = {x["id"]: x for x in page.get("sentences", [])}
            if not sents:
                err(f"{sid}/{pid}: no sentences")
            for x in sents.values():
                for lang in ("en", "zh"):
                    if not x["text"].get(lang):
                        err(f"{sid}/{pid}/{x['id']}: missing {lang} text")
                    if not x.get("audio", {}).get(lang):
                        err(f"{sid}/{pid}/{x['id']}: missing {lang} audio path")
            for i, cue in enumerate(page.get("animation", {}).get("cues", [])):
                sen = sents.get(cue.get("sentence"))
                if not sen:
                    err(f"{sid}/{pid}: cue {i} points to unknown sentence {cue.get('sentence')}")
                    continue
                for lang in ("en", "zh"):
                    w = cue.get("word", {}).get(lang)
                    if w and w not in sen["text"][lang]:
                        err(f"{sid}/{pid}: cue word '{w}' not in {lang} sentence {sen['id']}")
            scene = page.get("scene")
            if scene and scene.get("enabled"):
                for layer in scene.get("layers", []):
                    for key in ("src", "blink", "talk", "arm"):
                        f = layer.get(key) if isinstance(layer.get(key), str) else (layer.get(key) or {}).get("src")
                        if f and not (ROOT / f).exists():
                            err(f"{sid}/{pid}: scene layer file missing {f}")
    man = load("data/audio-manifest.json") or {"files": []}
    for f in man["files"]:
        on_disk = (ROOT / f["file"]).exists()
        if f["status"] in ("draft", "review", "approved") and not on_disk:
            err(f"manifest: {f['file']} is '{f['status']}' but the file is missing")
        if f["status"] == "approved" and not f.get("reviewer"):
            err(f"manifest: {f['file']} approved without a reviewer")
        if f["status"] == "missing" and on_disk:
            warnings.append(f"manifest: {f['file']} exists but is marked missing (run tools/build_audio_manifest.py)")
    for w in warnings:
        print("warning:", w)
    for e in errors:
        print("ERROR:", e)
    print(f"validate: {len(errors)} error(s), {len(warnings)} warning(s)")
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main()
