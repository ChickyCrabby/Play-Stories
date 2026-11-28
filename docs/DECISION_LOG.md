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
| D26 | 2026-11-28 | Story rewritten: 2–3 sentences per page, dialogue, happy ending (wolf says sorry and leaves; no house falls) | v0.3 brief §2; toddler-safe | Proposed — please review the English and Mandarin |
| D27 | 2026-11-28 | **Narration recorded one file per sentence** (46 files) | Exact sentence highlighting and subtitles; simpler cue timing; easy re-takes | Proposed |
| D28 | 2026-11-28 | Story actions now run in **Gentle** (default); touch reactions stay Interactive (Read & Play/games always allow taps) | v0.3 brief §3 (supersedes D18) | Per brief |
| D29 | 2026-11-28 | Idle animations run a few cycles then rest; breathing/blinking stay | "Avoid excessive looping" | Proposed |
| D30 | 2026-11-28 | Pause/resume: MP3 resumes in place; device voice restarts the current sentence | Browsers can't reliably resume speech | Proposed |
| D31 | 2026-11-28 | Preview voice gets per-character pitch/rate (wolf lower, pigs higher) | Distinguishable characters until real recordings | Proposed |
| D32 | 2026-11-28 | Narration MP3s **not produced**; recording script + cue-timer tool provided instead | No natural-voice TTS in the build environment; spec forbids low-quality substitutes | Open — needs a narrator or approved TTS service |
| D33 | 2026-11-28 | Sound effects synthesised in-house (draft), Web Audio at 35 %, one at a time, setting on by default; no music | Original, licence-free, quieter than narration | Proposed — listen and approve |
| D34 | 2026-11-28 | Story Cinema: real full-screen where supported, simulated elsewhere (iPhone), screen kept awake, subtitles follow narration by default | v0.3 brief §5 | Proposed |
| D35 | 2026-11-28 | Read & Play choices placed beside/below the picture (never over it) | Counting needs the pigs visible | Proposed |
| D36 | 2026-11-28 | Learning games: 7 questions, stars instead of scores, auto-advance after praise | No rankings/penalties | Proposed |
| D37 | 2026-11-28 | Illustrations v0.3: shading/shadows/details added in the generator, layers unchanged; wolf added to p08 | Brief §1 without losing animation | Proposed — a professional illustrator remains an option |
| D38 | 2026-11-28 | **Edge TTS** (free) for narration, run in **GitHub Actions** (the dev environment can't install it) | Owner's cost-free workflow; real MP3s + word timings | Adopted — supersedes D32 |
| D39 | 2026-11-28 | Default voices: en-GB-SoniaNeural / zh-CN-XiaoxiaoNeural for everyone; characters by pitch/rate (pigs higher, wolf lower). Alternatives in auditions | Keeps one consistent British/Mandarin accent; owner chooses after listening | Proposed — listen to auditions |
| D40 | 2026-11-28 | Cue `"at"` times filled automatically from Edge TTS word boundaries | Exact sync without manual timing (cue-timer still available for human recordings) | Adopted |
| D41 | 2026-11-28 | Edge TTS output kept at its native 24 kHz / 48 kbps mono | Clear speech, small files (~20 KB/sentence) | Proposed |
| D42 | 2026-11-28 | Illustrations come from the owner's **ChatGPT** image generation; Claude provides prompts, layer spec and integration (`js/raster.js`) | Claude can't operate ChatGPT; no paid services | Adopted |
| D43 | 2026-11-28 | Raster scenes reuse the vector layer contract: characters as a body + same-size blink/talk overlays (+ optional arm); houses assembled from horizontal bands | Animations, taps and activities unchanged; realistic for ChatGPT image editing | Proposed |
| D44 | 2026-11-28 | Vector SVG art stays as the fallback for any page whose raster scene isn't enabled | Nothing breaks while art arrives page by page | Adopted |
| D45 | 2026-11-28 | Third-party terms: Edge TTS (Microsoft) and ChatGPT images (OpenAI) must be checked before commercial release or App Store | Owner instruction | Open |
| D46 | 2026-11-28 | Voices chosen by owner after auditions: pigs Libby (EN) / Xiaoxiao +30 Hz (ZH); wolf Ryan (EN) / Yunxi (ZH); narrator Sonia / Xiaoxiao | Owner listening choice (resolves D39) | Agreed |
| D47 | 2026-11-28 | All 170 spoken clips generated with Edge TTS as draft; approval requires listening review | Spec: review audio before release | Adopted |
| D48 | 2026-11-28 | ChatGPT originals stored unchanged in `art-source/`; the app uses processed WebP layers | Permanent record + small fast files | Adopted |
| D49 | 2026-11-28 | Blink overlay = only the eye area of the eyes-closed image, kept inside the outline | ChatGPT edits shift other pixels slightly; this keeps perfect alignment | Adopted |
| D50 | 2026-11-28 | Painted characters: wave/talk/nod shown as gentle whole-body moves unless arm/mouth layers are supplied | Fewer images needed from ChatGPT | Proposed |
| D51 | 2026-11-28 | Pages switch to painted art one at a time (`scene.enabled`); others keep the vector art meanwhile | Nothing breaks during the transition | Adopted |
| D52 | 2026-11-28 | ChatGPT images go to Claude in bulk via chat; ChatGPT's GitHub connector is not used for images | The connector can only send base64 text that ChatGPT must type (millions of characters per image) | Adopted |
| D53 | 2026-11-28 | Pig blinks are drawn onto the original art (inpaint eyes + closed-eye arcs); wolf blinks use the aligned eyes-closed sheet | Redrawn eyes-closed pigs were shifted up to 76 px | Adopted |
| D54 | 2026-11-28 | Only soft-style (no outline) art in story scenes; the outlined variants are kept but not used | One consistent look on each page | Adopted |
| D55 | 2026-11-28 | Page 7 shows the pigs at the brick house door until a full-size "pigs in the window" image arrives | The only copy was a small, hazy thumbnail | Interim |
| D56 | 2026-11-28 | Character cut-out removes the floor shadow only by growing it from the background through warm beige (pig pink is never shadow-coloured) | iPhone test showed holes in the legs and white patches between them | Adopted |
| D57 | 2026-11-28 | `data/artwork.json` is the single source of truth for approved art; the validator rejects unknown names, retired vector art in games and hard-coded character paths | Old pictures had survived in two mini-game questions | Adopted |
| D58 | 2026-11-28 | Cache versioning with `?v=<version>` on every asset and module; `tools/bump_version.py` | iPhone Safari kept old files | Adopted |
| D59 | 2026-11-28 | Pause freezes the whole scene and its timers; background pauses instead of stopping | Brief: shared playback state | Adopted |
| D60 | 2026-11-28 | Random JS-driven blinking (3–7 s, 120–180 ms) replaces fixed CSS loops | Brief §4 | Adopted |
| D61 | 2026-11-28 | Alternative poses are positioned by eye anchors (`eyes` in artwork.json) so the head never jumps | Different ChatGPT drawings have different framing | Adopted |
| D62 | 2026-11-28 | Landscape Cinema subtitles at the top (sky) of the picture | The bottom covers the characters' bodies and feet | Proposed — owner to confirm |
| D63 | 2026-11-28 | Page 8 rainbow separated from the painted sky to fade in | Brief: rainbow appears gradually; no new image needed | Adopted |
| D64 | 2026-11-28 | Bedtime uses separate recordings: one female narrator reads every line (incl. the wolf), slower (−20 % / −22 %, −2 Hz) | Spec: gentle female narration and slower speed; a male wolf voice is not calming | Adopted — listen and approve |
| D65 | 2026-11-28 | Bedtime: calm animation profile only, no sound effects, no activities; dimmed pictures | Spec §8 | Adopted |
| D66 | 2026-11-28 | Sleep timer finishes the current sentence, says good night, then dims (never cuts mid-word; iOS ignores volume fades) | Gentle ending | Adopted |
| D67 | 2026-11-28 | "Listen only" may keep playing while the page is hidden; picture mode pauses in the background like the rest of the app | Audio-only bedtime is meant for a locked/dark screen | Superseded by D68 |
| D68 | 2026-11-28 | Bedtime (both modes) keeps reading when the screen locks: silent keep-alive in gaps, auto-continue on unlock, lock-screen controls | Owner's iPhone test: locking showed "paused" | Confirmed on iPhone by owner |
| D69 | 2026-11-28 | Offline via a service worker; the whole story (7.2 MB) downloads automatically in the background after the first visit | Owner: works without internet; small enough to store fully | Adopted |
| D70 | 2026-11-28 | Files cached by content fingerprint (`data/offline.json`), pages internet-first | Updates download only what changed; no stale app | Adopted |
| D71 | 2026-11-28 | Service worker off on the local test server unless asked for | Development always sees fresh files | Adopted |
| D72 | 2026-11-28 | Stories are downloaded for offline use only when a parent taps Download; the small app shell is kept automatically; changed files auto-update only after opting in | Owner: don't download automatically, let parents decide | Agreed |
| D73 | 2026-11-28 | Parents' "Add to Home Screen" tip on the home page in the browser only, dismissible | iOS keeps the Home Screen app's storage separate from Safari | Agreed |
| D74 | 2026-11-28 | Phase 3.3 sprite code lives in `js/sprites/` and `css/sprites/` (not directly in `js/` / `css/`) | `build_offline.py` lists every `js/*.js` and `css/*.css`; files there would make `validate.py` fail unless `sw.js` / `offline.json` changed, which Phase 3.3 forbids. Subfolders keep the offline list and CI untouched. Note: `bump_version.py` does not rewrite `?v=` inside `js/sprites/` | Agreed |
| D75 | 2026-11-28 | Actions with `suggestedScale: null` play at scale 1.0 and Sprite Lab shows "needs scene review"; 08 (static) uses the static anchor at scale 1.0 (0.9314 is candidate-only) | 12 actions have no measured scale; never invent one | Agreed |
| D76 | 2026-11-28 | Sprite player draws on `<canvas>` (one cell per frame, cleared every frame, one uniform scale, fixed per-action bottom anchor); no GIFs, no CSS background-position | Exact cell cropping, no neighbouring-cell bleed, aspect ratio preserved, pixel-identical output at 1:1 | Adopted |
| D77 | 2026-11-28 | Shared image cache bounded to ≈21 MB decoded (4 sheets + 4 statics); only the current and one preloaded "next" action are held; nothing is precached | Memory safety on older iPhones | Adopted |
| D78 | 2026-11-28 | On load/decode failure show the same character's static picture; if that fails, a bilingual accessible message (role="status"); never an old candidate | Phase 3.2F instructions | Adopted |
| D79 | 2026-11-28 | Reduce Motion: loops show frame 0, one-shots show their final frame and still report completion once; clock pauses when hidden/offscreen and resumes without skipping time | Accessibility and battery; story flows waiting for completion never hang | Adopted |
| D80 | 2026-11-28 | Sprite Lab (`tools/sprite-lab.html`) is a grown-up QA page with no link from the app; all Three Little Bears assets stay `productionApproved: false` | Phase 3.3 scope: isolated player, no story integration | Agreed |
| D81 | 2026-11-28 | Sprite image budget is enforced by reserving estimated bytes at load start; in-use images are never evicted; required loads that do not fit fall back to the static picture; optional preloads are skipped and retried when memory frees | Four characters on one screen must stay within a known memory ceiling on older iPhones | Adopted (3.3D) |
| D82 | 2026-11-28 | Canvas backing stores are counted separately from decoded images and capped at 2× pixel ratio | Sheets have 384 px per cell; a 3× canvas costs ≈2.25× memory without more detail | Adopted (3.3D) |
| D83 | 2026-11-28 | `SpriteScene` owns a screen's players; destroying the scene releases all unused cached images | Explicit scene-level cleanup on route change | Adopted (3.3D) |
| D84 | 2026-11-28 | `stop()`/`pause()` during loading cancel autoplay; the picture still appears (stopped/paused) | A grown-up or story step that stops a character before its picture arrives must not see it start playing later | Adopted (3.3D) |
| D85 | 2026-11-28 | Asset defects found in enlarged QA are recorded in a separate register (AD-01…AD-16) for scene review; supplied PNGs stay unchanged | Owner decides on re-matting / redraws; no image generation in this phase | Agreed (3.3D) |
