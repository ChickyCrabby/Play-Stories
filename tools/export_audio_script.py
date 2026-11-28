#!/usr/bin/env python3
"""
Export the recording script (docs/AUDIO_SCRIPT.md) from the story JSON, so the script the
narrator reads is always exactly the text the app shows and highlights.

Usage: python3 tools/export_audio_script.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "AUDIO_SCRIPT.md"


def main():
    lib = json.loads((ROOT / "data" / "stories.json").read_text("utf-8"))
    phrases = json.loads((ROOT / "data" / "phrases.json").read_text("utf-8"))["phrases"]
    man = {f["file"]: f for f in json.loads((ROOT / "data" / "audio-manifest.json").read_text("utf-8"))["files"]}
    st = lambda f: {"missing": "⬜ missing", "draft": "🟡 draft", "review": "🟠 review", "approved": "✅ approved"}.get(man.get(f, {}).get("status", "missing"))
    out = ["# Audio Recording Script — Play Stories",
           "",
           "_Generated from the story JSON by `tools/export_audio_script.py` – do not edit by hand._",
           "",
           "## Recording specification",
           "- **Narrator:** warm, natural, youthful **female** voice. English: **British English (en-GB)**. Chinese: **standard Mandarin (Putonghua, zh-CN)**.",
           "- **Pronunciation first:** never trade accuracy for a 'childlike' sound. A fluent speaker of each language must review every file before it is marked `approved`.",
           "- **One file per sentence** (exact file names below). Character lines are read by the same narrator using the gentle character voice described.",
           "- **Format:** MP3, mono, 44.1 kHz, 128 kbps; loudness ≈ −16 LUFS (narration), 0.25 s silence at start and end, no music, no reverb, no mouth clicks.",
           "- **Pace:** unhurried, toddler-friendly (≈ 2.3 words/s English, ≈ 3.5 characters/s Mandarin). Mandarin tones fully pronounced; 一 and 不 tone sandhi as spoken naturally.",
           "- After recording: put files in place → `python3 tools/build_audio_manifest.py` → open `tools/cue-timer.html` to mark the cue words (animation timing) → save the updated story JSON.",
           ""]
    for s in lib["stories"]:
        if s.get("status") != "available":
            continue
        story = json.loads((ROOT / s["file"]).read_text("utf-8"))
        sid = story["id"]
        out += [f"## {story['title']['en']} · {story['title']['zh']}", "", "### Voices", "| Speaker | Direction |", "|---|---|"]
        for k, v in story["voices"].items():
            out.append(f"| {v['name']['en']} · {v['name']['zh']} | {v['direction']} |")
        out += ["", "### Title and ending",
                "| File (en / zh) | English | 中文 | Status en / zh |", "|---|---|---|---|",
                f"| `{sid}/title.mp3` | {story['title']['en']} | {story['title']['zh']} ({story.get('titlePinyin','')}) | {st(story['audio']['title']['en'])} / {st(story['audio']['title']['zh'])} |",
                f"| `{sid}/the-end.mp3` | The end! | 故事讲完啦！ | {st(story['audio']['theEnd']['en'])} / {st(story['audio']['theEnd']['zh'])} |", ""]
        for p in story["pages"]:
            n = int(p["id"][1:])
            out += [f"### Page {n}", "| File | Speaker | English | 中文 | Cue words (mark these) | Status en / zh |", "|---|---|---|---|---|---|"]
            for sen in p["sentences"]:
                cues = [c for c in p["animation"]["cues"] if c["sentence"] == sen["id"] and "word" in c]
                cw = "; ".join(sorted({f"{c['word']['en']} / {c['word']['zh']}" for c in cues})) or "—"
                spk = story["voices"][sen["speaker"]]["name"]["en"]
                out.append(f"| `page-{n:02d}-{sen['id']}.mp3` | {spk} | {sen['text']['en']} | {sen['text']['zh']} | {cw} | "
                           f"{st(sen['audio']['en'])} / {st(sen['audio']['zh'])} |")
            out.append("")
        out += ["### Vocabulary words (`assets/audio/{en|zh}/vocab/`)", "| File | English | 中文 | Pinyin |", "|---|---|---|---|"]
        seen = set()
        words = [(v["id"], v["word"], v.get("pinyin", "")) for p in story["pages"] for v in p.get("vocab", [])]
        words += [(k, {"en": g["en"], "zh": g["zh"]}, g.get("pinyin", "")) for k, g in story.get("glossary", {}).items()]
        for wid, w, py in words:
            if wid in seen:
                continue
            seen.add(wid)
            out.append(f"| `{wid}.mp3` | {w['en']} | {w['zh']} | {py} |")
        out += ["", f"### Read & Play prompts (`assets/audio/{{en|zh}}/{sid}/`)", "| File | English | 中文 |", "|---|---|---|"]
        for p in story["pages"]:
            a = p.get("activity") or {}
            n = int(p["id"][1:])
            for part in ("prompt", "praise", "hint"):
                if part in a:
                    out.append(f"| `activity-{n:02d}-{part}.mp3` | {a[part]['en']} | {a[part]['zh']} |")
        out += ["", f"### Learning games prompts (`assets/audio/{{en|zh}}/{sid}/`)", "| File | English | 中文 |", "|---|---|---|"]
        for q in story.get("learn", []):
            out.append(f"| `learn-{q['id']}.mp3` | {q['prompt']['en']} | {q['prompt']['zh']} |")
        out.append("")
    out += ["## Shared encouragement (`assets/audio/{en|zh}/feedback/`)", "Always warm and encouraging – never disappointed.", "",
            "| File | English | 中文 |", "|---|---|---|"]
    for ph in phrases:
        out.append(f"| `{ph['id']}.mp3` | {ph['text']['en']} | {ph['text']['zh']} |")
    out.append("")
    OUT.write_text("\n".join(out), "utf-8")
    print("wrote", OUT.relative_to(ROOT))


if __name__ == "__main__":
    main()
