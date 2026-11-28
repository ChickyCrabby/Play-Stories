#!/usr/bin/env python3
"""Fill animation cue times ("at") from the recorded Edge TTS word boundaries, without
re-generating any audio. Run after adding or changing a cue's "word":

    python3 tools/audio/fill_cue_times.py [story-id]
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from generate_audio import time_of  # noqa: E402  (same matching rule as the generator)

ROOT = Path(__file__).resolve().parents[2]


def main(story_id="three-little-pigs"):
    path = ROOT / "data" / "stories" / f"{story_id}.json"
    story = json.loads(path.read_text(encoding="utf-8"))
    timings = json.loads((ROOT / "data" / "timings" / f"{story_id}.json").read_text(encoding="utf-8"))
    changed = missing = 0
    for p in story["pages"]:
        for cue in p.get("animation", {}).get("cues", []):
            if "word" not in cue:
                continue
            sen = next((s for s in p["sentences"] if s["id"] == cue["sentence"]), None)
            for lang in ("en", "zh"):
                t = sen and timings["files"].get(sen["audio"][lang])
                at = t and time_of(sen["text"][lang], t["words"], cue["word"][lang])
                if at is None:
                    missing += 1
                    print(f"  ? {p['id']} {cue['sentence']} {lang}: no time for {cue['word'][lang]!r}")
                elif cue.setdefault("at", {}).get(lang) != at:
                    cue["at"][lang] = at
                    changed += 1
                    print(f"  + {p['id']} {cue['sentence']} {cue['action']} {lang} {cue['word'][lang]!r} at {at}s")
    path.write_text(json.dumps(story, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{changed} cue time(s) updated, {missing} missing")


if __name__ == "__main__":
    main(*sys.argv[1:])
