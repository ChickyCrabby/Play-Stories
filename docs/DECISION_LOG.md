# Decision Log

| # | Date | Decision | Reason | Status |
|---|---|---|---|---|
| D1 | 2026-11-27 | New independent repo **Play-Stories**; Play ABC untouched | Project instruction | Agreed |
| D2 | 2026-11-27 | Plain HTML/CSS/ES-module JS, no build step, no frameworks, no external fonts or CDNs | Simple GitHub Pages hosting; privacy; offline-ready later | Proposed |
| D3 | 2026-11-27 | Hash routes (`#/story/…`, `#/read/…/3`) | Works on GitHub Pages, direct links never 404 | Per spec |
| D4 | 2026-11-27 | Language modes EN / 中文 / EN+中; default **English**; bilingual speaks EN then 中文 | Spec defaults | Per spec |
| D5 | 2026-11-27 | English accent **British (en-GB)**; Mandarin **zh-CN Putonghua** | Spec proposed default | Proposed — confirm |
| D6 | 2026-11-27 | Chinese app name **故事乐园** ("Story Paradise") | Short, friendly; needs your approval | Proposed — confirm |
| D7 | 2026-11-27 | Original SVG illustrations generated from shared code parts (draft v0.1) | Guarantees identical characters on every page, tiny files, sharp on Retina, no copyright risk | Proposed — review art |
| D8 | 2026-11-27 | Pigs distinguished by hat + overall colour (yellow straw hat / green beanie / blue cap); wolf lilac, no teeth/claws | Consistency + toddler-safe | Proposed |
| D9 | 2026-11-27 | Retelling keeps all houses standing; wolf only "blows and blows" | Remove frightening content (spec) | Per spec |
| D10 | 2026-11-27 | MP3 first; when missing, **labelled** device "Preview voice" (parent can turn off) | Allows testing now without silent low-quality substitution | Proposed — remove or keep off by default at release |
| D11 | 2026-11-27 | Audio availability driven by `data/audio-manifest.json` status | No 404 errors, clear review workflow | Proposed |
| D12 | 2026-11-27 | Vocabulary audio shared across stories (`assets/audio/{lang}/vocab/{id}.mp3`) | Re-use, fewer recordings | Proposed |
| D13 | 2026-11-27 | Parents area behind 3-second press-and-hold gate | Toddler-proof, no reading needed by parent | Proposed |
| D14 | 2026-11-27 | Pause = stop; Play restarts the page narration | Simple for toddlers; pages are one sentence | Proposed |
| D15 | 2026-11-27 | Planned titles 小蝌蚪找妈妈, 小猫钓鱼, 小马过河 flagged "rights review needed" | Modern Chinese stories; may need original retellings or replacement | Open |
| D16 | 2026-11-28 | Illustrations become **layered inline SVG** (named groups with pivots), generated from the same shared parts (art v0.2) | Lets characters/objects move independently with tiny files and no video; looks identical to v0.1 | Done — review |
| D17 | 2026-11-28 | Animation levels Off / **Gentle (default)** / Interactive; device Reduce Motion forces Off | Your animation brief | Per brief |
| D18 | 2026-11-28 | Story actions (build, walk, blow, wave, hop…) run only at **Interactive**, as the brief specifies | Brief: Gentle = blinking, breathing, scenery only | Per brief — consider making Interactive the default for Read to Me |
| D19 | 2026-11-28 | Narration sync per language: MP3 cue seconds (`at`) → speech word-boundaries → word-position estimate | Works now with preview voice; becomes exact once MP3s and timings exist | Proposed |
| D20 | 2026-11-28 | Bilingual: actions reset and replay for the Mandarin clip | Brief | Per brief |
| D21 | 2026-11-28 | Pause freezes narration actions; if an action hadn't started, the full picture is restored | Never leave a half-built/empty scene for a toddler | Proposed |
| D22 | 2026-11-28 | Tap reactions built into the reader at Interactive level (reusable by Read & Play in Phase 2); every tap also says the word | Read & Play mode doesn't exist yet | Proposed |
| D23 | 2026-11-28 | Battery: scenery pauses after 60 s idle and in the background; only transform/opacity animated | Brief §9 | Proposed |
| D24 | 2026-11-28 | `calm` animation profile prepared for Bedtime (Phase 4) | Brief §8; Bedtime mode not built yet | Prepared |
| D25 | 2026-11-28 | 14 new tappable-picture words (flower 花, sun 太阳, butterfly 蝴蝶, cloud 云, tree 树, straw house 草房子 …) added to story `glossary` | Taps say what the child touched | Proposed — needs audio |
