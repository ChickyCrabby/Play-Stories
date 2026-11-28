#!/usr/bin/env python3
"""
Validate Play Stories data and assets (runs in GitHub Actions on every push).

Checks: JSON files parse; every story page has sentences with audio paths; animation cues point to
real sentences and their cue words appear in the text (both languages); referenced images exist and
SVGs are well-formed; audio manifest entries marked draft/review/approved exist on disk; approved
entries name a reviewer; raster scene layers (if enabled) exist; every artwork reference resolves
through data/artwork.json (the single source of truth) and no screen uses retired vector characters.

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


def art(reg, ref):
    """Resolve "characters/pig-yellow/front" via the registry; plain file paths pass through."""
    if not ref:
        return None
    if ref.endswith((".webp", ".png", ".svg", ".jpg")):
        return {"src": ref}
    node = reg
    for part in ref.split("/"):
        node = node.get(part) if isinstance(node, dict) else None
    return node if isinstance(node, dict) and "src" in node else None


def check_registry(reg):
    for grp in ("characters", "objects", "backgrounds", "covers"):
        for key, val in reg.get(grp, {}).items():
            entries = val.items() if grp == "characters" else [("", val)]
            for pose, e in entries:
                if not isinstance(e, dict) or "src" not in e:
                    continue
                for k in ("src", "blink"):
                    if e.get(k) and not (ROOT / e[k]).exists():
                        err(f"artwork.json: {grp}/{key}/{pose} {k} missing file {e[k]}")
    # no code may hard-code character pictures or retired vector art
    for f in sorted((ROOT / "js").glob("*.js")):
        t = f.read_text("utf-8")
        for bad in ("items/pig", "items/wolf", "/p01.svg", "/p04.svg", "raster/characters/"):
            if bad in t:
                err(f"{f.name}: hard-coded artwork reference '{bad}' (use data/artwork.json)")


def main():
    reg = load("data/artwork.json") or {}
    check_registry(reg)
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
            e = art(reg, f)
            if not e:
                err(f"{sid}: unknown artwork {f}")
            elif not (ROOT / e["src"]).exists():
                err(f"{sid}: missing image {e['src']}")
            elif e["src"].endswith(".svg") and "items/" in e["src"]:
                err(f"{sid}: picture choice uses retired vector art {e['src']}")
        page_ids = {p["id"] for p in story["pages"]}
        for q in story.get("learn", []):
            for k in ("picture", "scene"):
                if str(q.get(k, "")).endswith(".svg"):
                    err(f"{sid}: game {q['id']} uses retired vector art {q[k]} (use \"page\")")
            if q.get("page") and q["page"] not in page_ids:
                err(f"{sid}: game {q['id']} refers to unknown page {q['page']}")
            for c in q.get("choices", []):
                if isinstance(c, str) and c not in story.get("items", {}):
                    err(f"{sid}: game {q['id']} choice {c} has no picture")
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
                    if layer.get("art"):
                        e = art(reg, layer["art"])
                        if not e:
                            err(f"{sid}/{pid}: unknown artwork {layer['art']}")
                        else:
                            for k in ("src", "blink"):
                                if e.get(k) and not (ROOT / e[k]).exists():
                                    err(f"{sid}/{pid}: artwork file missing {e[k]}")
                    elif not layer.get("src") and layer.get("type") != "fx":
                        err(f"{sid}/{pid}: scene layer without art or src")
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
    import subprocess
    r = subprocess.run([sys.executable, str(ROOT / "tools" / "build_offline.py"), "--check"], capture_output=True, text=True)
    if r.returncode:
        err((r.stdout + r.stderr).strip() or "offline list out of date")
    for w in warnings:
        print("warning:", w)
    for e in errors:
        print("ERROR:", e)
    print(f"validate: {len(errors)} error(s), {len(warnings)} warning(s)")
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main()
