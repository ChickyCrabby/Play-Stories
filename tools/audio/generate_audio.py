#!/usr/bin/env python3
"""
Play Stories - narration generator (Edge TTS, no API key, no paid service).

Generates real MP3 files for narration (one per sentence), vocabulary, activity prompts,
learning-game prompts, feedback, titles and the Bedtime narration (type "bedtime"), in English (en-GB) and Mandarin (zh-CN),
using the voices in tools/audio/voices.json. It also records Edge TTS word boundaries and:

  * writes word timings to data/timings/<story>.json
  * fills each animation cue's "at" (seconds into the sentence) in the story JSON,
    so pictures move exactly when the narrator says the cue word.

Generated files are DRAFTS until someone listens and approves them in data/audio-manifest.json.

Usage (needs internet + `pip install edge-tts`):
  python3 tools/audio/generate_audio.py --request tools/audio/request.json
  python3 tools/audio/generate_audio.py --story three-little-pigs --pages p04 --types narration,vocab --langs en,zh
  python3 tools/audio/generate_audio.py --pages all --types narration,vocab,glossary,activity,learn,feedback,title --force

In GitHub: edit tools/audio/request.json and push (or run the "Generate audio" workflow manually).

Note: Edge TTS uses Microsoft's online read-aloud service. Check Microsoft's terms before any
commercial release or App Store submission (see docs/DECISION_LOG.md).
"""
import argparse
import asyncio
import hashlib
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
END_TEXT = {"en": "The end!", "zh": "故事讲完啦！"}
TICKS = 10_000_000          # Edge TTS offsets are in 100-ns units
BYTES_PER_SEC = 48_000 / 8  # audio-24khz-48kbitrate-mono-mp3


def load(p):
    return json.loads(Path(p).read_text("utf-8"))


def save(p, data):
    Path(p).write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", "utf-8")


# ---------------------------------------------------------------- clip list
def bedtime_file(path, sid):
    """assets/audio/en/<story>/page-01-s1.mp3 -> assets/audio/en/<story>/bedtime/page-01-s1.mp3"""
    return path.replace(f"/{sid}/", f"/{sid}/bedtime/", 1)


def collect(story, phrases, pages, types, langs):
    """Return [{file, lang, text, speaker, kind, page, sentence}] for the requested selection."""
    sid = story["id"]
    sel = story["pages"] if pages == ["all"] else [p for p in story["pages"] if p["id"] in pages]
    clips = []
    for lang in langs:
        if "title" in types:
            clips.append(dict(file=story["audio"]["title"][lang], lang=lang, text=story["title"][lang], speaker="narrator", kind="title"))
            clips.append(dict(file=story["audio"]["theEnd"][lang], lang=lang, text=END_TEXT[lang], speaker="narrator", kind="title"))
        for p in sel:
            n = int(p["id"][1:])
            if "narration" in types:
                for s in p["sentences"]:
                    clips.append(dict(file=s["audio"][lang], lang=lang, text=s["text"][lang], speaker=s["speaker"],
                                      kind="narration", page=p["id"], sentence=s["id"]))
            if "vocab" in types:
                for v in p.get("vocab", []):
                    clips.append(dict(file=f"assets/audio/{lang}/vocab/{v['id']}.mp3", lang=lang, text=v["word"][lang],
                                      speaker="narrator", kind="vocab"))
            if "activity" in types and p.get("activity"):
                for part in ("prompt", "praise", "hint"):
                    if part in p["activity"]:
                        clips.append(dict(file=f"assets/audio/{lang}/{sid}/activity-{n:02d}-{part}.mp3", lang=lang,
                                          text=p["activity"][part][lang], speaker="narrator", kind="prompt"))
            if "bedtime" in types:                  # bedtime: the narrator reads every line, slower
                for s in p["sentences"]:
                    clips.append(dict(file=bedtime_file(s["audio"][lang], sid), lang=lang, text=s["text"][lang],
                                      speaker="bedtime", kind="bedtime", page=p["id"], sentence=s["id"]))
        if "bedtime" in types and story.get("bedtime"):
            for part in ("intro", "goodnight"):
                clips.append(dict(file=f"assets/audio/{lang}/{sid}/bedtime/{part}.mp3", lang=lang,
                                  text=story["bedtime"][part][lang], speaker="bedtime", kind="bedtime"))
        if "glossary" in types:
            for gid, g in story.get("glossary", {}).items():
                clips.append(dict(file=f"assets/audio/{lang}/vocab/{gid}.mp3", lang=lang, text=g[lang], speaker="narrator", kind="vocab"))
        if "learn" in types:
            for q in story.get("learn", []):
                clips.append(dict(file=f"assets/audio/{lang}/{sid}/learn-{q['id']}.mp3", lang=lang, text=q["prompt"][lang],
                                  speaker="narrator", kind="prompt"))
        if "feedback" in types:
            for ph in phrases:
                clips.append(dict(file=f"assets/audio/{lang}/feedback/{ph['id']}.mp3", lang=lang, text=ph["text"][lang],
                                  speaker="narrator", kind="feedback"))
    seen, out = set(), []
    for c in clips:                      # same word on several pages -> one file
        if c["file"] not in seen:
            seen.add(c["file"])
            out.append(c)
    return out


# ---------------------------------------------------------------- TTS
async def synth(edge_tts, text, voice, rate, pitch, tries=4):
    """Return (mp3 bytes, [(word, start_s, end_s)])."""
    last = None
    for attempt in range(tries):
        try:
            try:
                com = edge_tts.Communicate(text, voice, rate=rate, pitch=pitch, boundary="WordBoundary")
            except TypeError:                                     # edge-tts < 7 always sends word boundaries
                com = edge_tts.Communicate(text, voice, rate=rate, pitch=pitch)
            audio, words = bytearray(), []
            async for chunk in com.stream():
                if chunk["type"] == "audio":
                    audio += chunk["data"]
                elif chunk["type"] == "WordBoundary":
                    s = chunk["offset"] / TICKS
                    words.append((chunk["text"], round(s, 3), round(s + chunk["duration"] / TICKS, 3)))
            if not audio:
                raise RuntimeError("no audio received")
            return bytes(audio), words
        except Exception as e:                                    # network hiccups: back off and retry
            last = e
            await asyncio.sleep(2 * (attempt + 1))
    raise RuntimeError(f"Edge TTS failed for {voice}: {last}")


def locate_words(text, words):
    """Attach the character index in `text` to each boundary word."""
    out, cursor = [], 0
    for w, s, e in words:
        idx = text.find(w, cursor)
        if idx < 0:
            idx = text.find(w)
        out.append({"text": w, "start": s, "end": e, "char": idx})
        if idx >= 0:
            cursor = idx + len(w)
    return out


def time_of(text, timing_words, word):
    """Seconds into the clip when `word` begins (None if unknown)."""
    i = text.find(word)
    if i < 0:
        return None
    for w in timing_words:
        c = w["char"]
        if c is None or c < 0:
            continue
        if c <= i < c + len(w["text"]) or c >= i:
            return w["start"]
    return None


def voice_for(voices, lang, speaker):
    v = voices[lang].get(speaker) or voices[lang]["narrator"]
    return v["voice"], v.get("rate", "+0%"), v.get("pitch", "+0Hz")


# ---------------------------------------------------------------- main
async def run(args):
    try:
        import edge_tts
    except ImportError:
        sys.exit("edge-tts is not installed. Run:  pip install edge-tts")

    req = load(args.request) if args.request else {}
    story_id = args.story or req.get("story", "three-little-pigs")
    pages = (args.pages.split(",") if args.pages else req.get("pages", ["all"]))
    types = (args.types.split(",") if args.types else req.get("types", ["narration"]))
    langs = (args.langs.split(",") if args.langs else req.get("langs", ["en", "zh"]))
    force = args.force or req.get("force", False)
    auditions = args.auditions or req.get("auditions", False)

    lib = load(ROOT / "data" / "stories.json")
    entry = next(s for s in lib["stories"] if s["id"] == story_id)
    story_path = ROOT / entry["file"]
    story = load(story_path)
    phrases = load(ROOT / "data" / "phrases.json")["phrases"]
    voices = load(ROOT / "tools" / "audio" / "voices.json")
    timings_path = ROOT / "data" / "timings" / f"{story_id}.json"
    timings = load(timings_path) if timings_path.exists() else {"note": "Edge TTS word boundaries (seconds). Generated - do not edit.", "files": {}}

    available = {v["ShortName"] for v in await edge_tts.list_voices()}
    print(f"{len(available)} Edge voices available")

    clips = collect(story, phrases, pages, types, langs)
    made = skipped = 0
    for c in clips:
        voice, rate, pitch = voice_for(voices, c["lang"], c["speaker"])
        if voice not in available:
            print(f"  ! {voice} unavailable, using narrator voice")
            voice, rate, pitch = voice_for(voices, c["lang"], "narrator")
        key = hashlib.sha1(f"{c['text']}|{voice}|{rate}|{pitch}".encode()).hexdigest()[:12]
        out = ROOT / c["file"]
        old = timings["files"].get(c["file"])
        if out.exists() and old and old.get("hash") == key and not force:
            skipped += 1
            continue
        audio, words = await synth(edge_tts, c["text"], voice, rate, pitch)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_bytes(audio)
        timings["files"][c["file"]] = {
            "hash": key, "voice": voice, "rate": rate, "pitch": pitch, "text": c["text"],
            "duration": round(len(audio) / BYTES_PER_SEC, 2), "words": locate_words(c["text"], words)}
        made += 1
        print(f"  + {c['file']}  [{voice} {rate} {pitch}]  {len(words)} words")

    # Fill cue times from the word boundaries (each language separately).
    cue_updates = 0
    for p in story["pages"]:
        for cue in p.get("animation", {}).get("cues", []):
            if "word" not in cue:
                continue
            sen = next((s for s in p["sentences"] if s["id"] == cue["sentence"]), None)
            if not sen:
                continue
            for lang in ("en", "zh"):
                t = timings["files"].get(sen["audio"][lang])
                if not t:
                    continue
                at = time_of(sen["text"][lang], t["words"], cue["word"][lang])
                if at is not None:
                    cue.setdefault("at", {})
                    if cue["at"].get(lang) != at:
                        cue["at"][lang] = at
                        cue_updates += 1

    if auditions:
        aud = voices["auditions"]
        adir = ROOT / "assets" / "audio" / "auditions"
        adir.mkdir(parents=True, exist_ok=True)
        for line_id, line in aud["lines"].items():
            for voice, rate, pitch in aud["candidates"].get(line_id, []):
                if voice not in available:
                    print(f"  ! audition voice {voice} unavailable")
                    continue
                tag = lambda v: v.replace("%", "pct").replace("+", "plus").replace("-", "minus")
                f = adir / f"{line_id}__{voice}__rate{tag(rate)}_pitch{tag(pitch)}.mp3"
                if f.exists() and not force:
                    continue
                audio, _ = await synth(edge_tts, line["text"], voice, rate, pitch)
                f.write_bytes(audio)
                print(f"  ♪ audition {f.name}")

    timings_path.parent.mkdir(parents=True, exist_ok=True)
    save(timings_path, timings)
    save(story_path, story)
    print(f"done: {made} generated, {skipped} unchanged, {cue_updates} cue times set")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--request", help="JSON request file (tools/audio/request.json)")
    ap.add_argument("--story")
    ap.add_argument("--pages", help="comma list of page ids, or 'all'")
    ap.add_argument("--types", help="narration,vocab,glossary,activity,learn,feedback,title")
    ap.add_argument("--langs", help="en,zh")
    ap.add_argument("--force", action="store_true", help="regenerate even if unchanged")
    ap.add_argument("--auditions", action="store_true", help="also write voice comparison files")
    asyncio.run(run(ap.parse_args()))


if __name__ == "__main__":
    main()
