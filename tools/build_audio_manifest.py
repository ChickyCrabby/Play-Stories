#!/usr/bin/env python3
"""
Build / refresh data/audio-manifest.json from the story JSON files and data/phrases.json.

Every spoken clip is one entry: file, lang, type, story, page, sentence, speaker, text,
pinyin (vocabulary), voice direction, durationSec, status, reviewer, notes.

Types: title | narration (one file per sentence) | vocab | prompt (activities & games) | feedback | sfx

Status values:
  missing  - not recorded yet (the app shows "Audio coming soon" or the labelled preview voice)
  draft    - file present, not yet reviewed (the app WILL play it)
  review   - being checked by a fluent speaker (the app will play it)
  approved - checked and approved for release (only set this after a real listening review)

Existing statuses/notes are preserved. If a file now exists on disk and the entry was
"missing", it becomes "draft" automatically. durationSec is filled from the file when ffprobe exists.

Usage: python3 tools/build_audio_manifest.py
"""
import json
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MANIFEST = ROOT / "data" / "audio-manifest.json"
END_TEXT = {"en": "The end!", "zh": "故事讲完啦！"}
SFX = {   # draft, synthesised by tools/make_sfx.py - replace with reviewed recordings if preferred
    "pig": "Soft, cute pig snort", "footsteps": "Gentle padded footsteps",
    "straw": "Straw rustle (one piece)", "stick": "Light wooden tock (one piece)", "brick": "Soft brick clack (one piece)",
    "wind": "Soft whoosh of wind", "chime": "Completion chime", "sparkle": "Tiny sparkle", "pop": "Soft pop",
    "boing": "Gentle hop", "birds": "Distant birdsong (short)", "tap": "Soft tap for buttons",
}


def duration(path):
    if not shutil.which("ffprobe") or not path.exists():
        return None
    try:
        out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
                             capture_output=True, text=True, timeout=20).stdout.strip()
        return round(float(out), 2)
    except Exception:
        return None


def main():
    old = {}
    if MANIFEST.exists():
        old = {f["file"]: f for f in json.loads(MANIFEST.read_text("utf-8")).get("files", [])}
    entries, seen = [], set()

    def add(file, lang, typ, text, voice="", **extra):
        if not file or file in seen:
            return
        seen.add(file)
        prev = old.get(file, {})
        status = prev.get("status", "missing")
        on_disk = (ROOT / file).exists()
        if status == "missing" and on_disk:
            status = "draft"
        if not on_disk:
            status = "missing"
        entries.append({"file": file, "lang": lang, "type": typ, **{k: v for k, v in extra.items() if v is not None},
                        "text": text, "voice": voice,
                        "durationSec": duration(ROOT / file) or prev.get("durationSec"),
                        "status": status, "reviewer": prev.get("reviewer"), "notes": prev.get("notes", "")})

    lib = json.loads((ROOT / "data" / "stories.json").read_text("utf-8"))
    phrases = json.loads((ROOT / "data" / "phrases.json").read_text("utf-8"))["phrases"]
    for s in lib["stories"]:
        if s.get("status") != "available":
            continue
        story = json.loads((ROOT / s["file"]).read_text("utf-8"))
        sid = story["id"]
        voices = story.get("voices", {})
        vdir = lambda spk: voices.get(spk, {}).get("direction", "")
        for lang in ("en", "zh"):
            add(story["audio"]["title"][lang], lang, "title", story["title"][lang], vdir("narrator"), story=sid,
                pinyin=story.get("titlePinyin") if lang == "zh" else None)
            for p in story["pages"]:
                for sen in p["sentences"]:
                    add(sen["audio"][lang], lang, "narration", sen["text"][lang], vdir(sen["speaker"]),
                        story=sid, page=p["id"], sentence=sen["id"], speaker=sen["speaker"])
            add(story["audio"]["theEnd"][lang], lang, "feedback", END_TEXT[lang], vdir("narrator"), story=sid)
            for p in story["pages"]:
                for v in p.get("vocab", []):
                    add(f"assets/audio/{lang}/vocab/{v['id']}.mp3", lang, "vocab", v["word"][lang], vdir("narrator"),
                        pinyin=v.get("pinyin") if lang == "zh" else None)
            for gid, g in story.get("glossary", {}).items():
                add(f"assets/audio/{lang}/vocab/{gid}.mp3", lang, "vocab", g[lang], vdir("narrator"),
                    pinyin=g.get("pinyin") if lang == "zh" else None)
            for p in story["pages"]:
                a = p.get("activity")
                if not a:
                    continue
                n = int(p["id"][1:])
                for part in ("prompt", "praise", "hint"):
                    if part in a:
                        add(f"assets/audio/{lang}/{sid}/activity-{n:02d}-{part}.mp3", lang, "prompt", a[part][lang],
                            vdir("narrator"), story=sid, page=p["id"])
            if story.get("bedtime"):
                for p in story["pages"]:
                    for sen in p["sentences"]:
                        add(sen["audio"][lang].replace(f"/{sid}/", f"/{sid}/bedtime/", 1), lang, "bedtime", sen["text"][lang],
                            "Bedtime: one soft, slow narrator for every line", story=sid, page=p["id"], sentence=sen["id"])
                for part in ("intro", "goodnight"):
                    add(f"assets/audio/{lang}/{sid}/bedtime/{part}.mp3", lang, "bedtime", story["bedtime"][part][lang],
                        "Bedtime: soft and slow", story=sid)
            for q in story.get("learn", []):
                add(f"assets/audio/{lang}/{sid}/learn-{q['id']}.mp3", lang, "prompt", q["prompt"][lang], vdir("narrator"), story=sid)
    for lang in ("en", "zh"):
        for ph in phrases:
            add(f"assets/audio/{lang}/feedback/{ph['id']}.mp3", lang, "feedback", ph["text"][lang],
                "Warm, gentle, encouraging. Never disappointed.")
    for name, desc in SFX.items():
        add(f"assets/audio/sfx/{name}.mp3", "none", "sfx", desc, "Quiet, soft, never startling")

    data = {"schemaVersion": 2,
            "note": "Generated by tools/build_audio_manifest.py. Only files with status draft/review/approved are played.",
            "files": entries}
    MANIFEST.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", "utf-8")
    counts = {}
    for e in entries:
        key = f"{e['type']}:{e['status']}"
        counts[key] = counts.get(key, 0) + 1
    print(f"{len(entries)} audio entries -> {MANIFEST.relative_to(ROOT)}")
    for k in sorted(counts):
        print(f"  {k:24s} {counts[k]}")


if __name__ == "__main__":
    main()
