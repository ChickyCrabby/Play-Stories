// Play Stories – scene animation engine ("living picture book").
// Reusable for every story. It reads the page's `animation` block from the story JSON:
//   focus: ["pig-yellow", ...]      characters that breathe / sway / tilt (others only blink)
//   cues:  [{ word: {en, zh}, at: {en: s, zh: s}?, action, target: id | [ids], stagger?, delay? }]
//   taps:  { "<data-tap>": { action, target? } }   overrides for touch reactions
// and syncs story actions to the narration timeline coming from audio.js.
//
// Timing per clip (each language has its own timing):
//   1. MP3 with recorded cue times (`at`)  → fire at that second.
//   2. Device voice with word-boundary events → fire when the narrator reaches the word.
//   3. Otherwise → fire at the word's position in the sentence × clip length.
import { audio } from "./audio.js";

export const ANIM_LEVELS = ["off", "gentle", "interactive"];

// action → duration (ms). `prep: true` = hidden/start position until the cue fires.
const ACTIONS = {
  wave: { ms: 2300 }, hop: { ms: 1550 }, bob: { ms: 1700 }, nod: { ms: 1450 }, talk: { ms: 1700 },
  build: { prep: true }, walk: { ms: 3100, prep: true },
  blow: { ms: 2950 }, gust: { ms: 3400 }, shine: { ms: 2800 },
  wiggle: { ms: 1250 }, bloom: { ms: 1050 }, glow: { ms: 1550 }, flutter: { ms: 1650 },
  puff: { ms: 1050 }, shake: { ms: 1250 }, bounce: { ms: 850 }
};

// Default touch reactions by what was tapped (pages can override in `taps`).
const TAP_DEFAULTS = {
  pig: "wave", wolf: "wiggle", flower: "bloom", sun: "glow", butterfly: "flutter", cloud: "puff",
  tree: "shake", rainbow: "glow", wind: "gust",
  "straw-house": "bounce", "stick-house": "bounce", "brick-house": "bounce",
  straw: "bounce", sticks: "bounce", bricks: "bounce"
};

const IDLE_SLEEP_MS = 60000;          // stop scenery after a minute without touches or narration (battery)
const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Effective level: the device's reduced-motion setting always wins. */
export function effectiveLevel(level) {
  if (reducedMotion()) return "off";
  return ["off", "gentle", "interactive", "calm"].includes(level) ? level : "gentle";
}

export class SceneAnimator {
  constructor(stage, svg, page, level) {
    this.stage = stage;
    this.svg = svg;
    this.cfg = page.animation || {};
    this.level = effectiveLevel(level);
    this.timers = new Set();
    this.raf = 0;
    this.clipId = null;
    this.pending = [];
    this.destroyed = false;

    stage.classList.remove("anim-off", "anim-gentle", "anim-interactive", "anim-calm", "anim-paused", "anim-sleep");
    stage.classList.add(`anim-${this.level}`);
    if (this.level === "interactive") stage.classList.add("anim-gentle");
    if (this.level === "off") return;

    for (const id of this.cfg.focus || []) this.$$(id).forEach(el => el.classList.add("is-focus"));
    // Natural, unsynchronised blinking.
    svg.querySelectorAll(".char .c-eyes").forEach(el => {
      el.style.setProperty("--blink", `${(4 + Math.random() * 3).toFixed(2)}s`);
      el.style.setProperty("--blink-delay", `${(-Math.random() * 5).toFixed(2)}s`);
    });

    this.offClip = audio.onClip(e => this.onClip(e));
    this.wake = this.wake.bind(this);
    stage.addEventListener("pointerdown", this.wake);
    this.wake();
  }

  $$(id) { return [...this.svg.querySelectorAll(`[data-id="${CSS.escape(id)}"]`)]; }
  later(fn, ms) { const t = setTimeout(() => { this.timers.delete(t); if (!this.destroyed) fn(); }, ms); this.timers.add(t); return t; }

  // ---------- battery saving ----------
  wake() {
    if (this.level === "off" || this.destroyed) return;
    this.stage.classList.remove("anim-sleep");
    clearTimeout(this.sleepTimer);
    this.sleepTimer = setTimeout(() => {
      if (!audio.state.playing) this.stage.classList.add("anim-sleep");
      else this.wake();
    }, IDLE_SLEEP_MS);
  }

  // ---------- narration sync ----------
  onClip({ type, clip }) {
    if (this.destroyed || clip.kind !== "narration") return;
    if (type === "start") return this.startClip(clip);
    if (clip.id !== this.clipId) return;
    if (type === "end") this.endClip();
    else if (type === "stop") this.pause();
  }

  startClip(clip) {
    this.wake();
    if (this.level !== "interactive") return;
    this.resetActions();                       // bilingual: actions replay for each language
    this.clipId = clip.id;
    const text = clip.text || "";
    this.pending = (this.cfg.cues || []).map(cue => {
      const word = cue.word?.[clip.lang];
      const idx = word ? text.indexOf(word) : -1;
      return { cue, idx: Math.max(0, idx), frac: idx > 0 ? idx / Math.max(1, text.length) : 0, at: cue.at?.[clip.lang] };
    });
    // Things that must start hidden / off-stage (house pieces, the wolf before he walks in).
    for (const p of this.pending) {
      if (ACTIONS[p.cue.action]?.prep) this.targets(p.cue).forEach(el => el.classList.add("is-prep", "is-cue"));
    }
    cancelAnimationFrame(this.raf);
    const tick = () => {
      if (this.destroyed || this.clipId !== clip.id) return;
      const pr = audio.progress();
      if (!pr || pr.id !== clip.id) return;
      for (const p of this.pending) if (!p.fired && this.isDue(p, pr)) this.fire(p);
      this.pending = this.pending.filter(p => !p.fired);
      if (this.pending.length) this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  isDue(p, pr) {
    if (pr.source === "mp3" && typeof p.at === "number") return pr.t >= p.at;
    if (pr.charIndex != null && pr.charIndex >= p.idx) return true;
    return pr.frac >= p.frac;
  }

  fire(p) {
    p.fired = true;
    const { cue } = p;
    const go = () => this.targets(cue).forEach((el, i) =>
      i && cue.stagger ? this.later(() => this.run(el, cue.action, true), i * cue.stagger) : this.run(el, cue.action, true));
    cue.delay ? this.later(go, cue.delay) : go();
  }

  /** Narration finished: play any cue not reached yet (e.g. word at the very end). */
  endClip() {
    cancelAnimationFrame(this.raf);
    for (const p of this.pending) if (!p.fired) this.fire(p);
    this.pending = [];
    this.clipId = null;
  }

  /** Narration paused/stopped: freeze narration actions; never leave the picture half-empty. */
  pause() {
    cancelAnimationFrame(this.raf);
    this.pending = [];
    this.clipId = null;
    this.stage.classList.add("anim-paused");
    this.svg.querySelectorAll(".is-prep").forEach(el => {
      if (![...el.classList].some(c => c.startsWith("act-"))) el.classList.remove("is-prep", "is-cue");
    });
  }

  resetActions() {
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    this.stage.classList.remove("anim-paused");
    this.svg.querySelectorAll(".is-acting, .is-prep, .is-built").forEach(el => {
      [...el.classList].filter(c => c.startsWith("act-")).forEach(c => el.classList.remove(c));
      el.classList.remove("is-acting", "is-prep", "is-built", "is-cue");
    });
  }

  targets(cue) {
    const ids = Array.isArray(cue.target) ? cue.target : [cue.target];
    return ids.flatMap(id => this.$$(id));
  }

  /** Start one action on one element. */
  run(el, action, fromCue = false) {
    if (!ACTIONS[action] || this.level === "off") return;
    const cls = `act-${action}`;
    el.classList.remove(cls, "is-built");
    void el.getBoundingClientRect();            // restart the CSS animation
    el.classList.add(cls, "is-acting");
    el.classList.toggle("is-cue", fromCue);
    if (action === "build") {
      el.classList.remove("is-prep");
      const n = el.querySelectorAll(".piece").length;
      const step = Math.max(70, Math.min(260, Math.round(2600 / Math.max(1, n))));   // whole build ≈ 2.6 s
      el.style.setProperty("--step", `${step}ms`);
      this.later(() => { el.classList.remove(cls, "is-acting", "is-cue"); el.classList.add("is-built"); }, n * step + 600);
      return;
    }
    if (action === "walk") el.classList.remove("is-prep");
    this.later(() => el.classList.remove(cls, "is-acting", "is-cue"), ACTIONS[action].ms);
  }

  // ---------- touch ----------
  /** Child tapped a layer. Returns true if something animated. */
  tap(el) {
    this.wake();
    if (this.level !== "interactive" || !el) return false;
    const type = el.dataset.tap;
    const o = this.cfg.taps?.[type] || {};
    const action = o.action || TAP_DEFAULTS[type];
    if (!action) return false;
    const targets = o.target ? this.$$(o.target) : [el];
    targets.forEach(t => this.run(t, action));
    return true;
  }

  /** Animate a layer by id (used by vocabulary hotspots). */
  tapId(id) { const el = this.$$(id)[0]; return el ? this.tap(el) : false; }

  destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    clearTimeout(this.sleepTimer);
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    this.offClip?.();
    this.stage.removeEventListener("pointerdown", this.wake);
  }
}

/** Load an illustration as inline SVG (needed to move its layers). Cached; scripts stripped. */
const svgCache = new Map();
export function loadSVG(url) {
  if (!svgCache.has(url)) {
    svgCache.set(url, fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })
      .catch(e => { svgCache.delete(url); throw e; }));
  }
  return svgCache.get(url);
}
export function makeSVG(text, label) {
  const doc = new DOMParser().parseFromString(text, "image/svg+xml");
  const svg = doc.documentElement;
  if (!svg || svg.nodeName !== "svg") return null;
  svg.querySelectorAll("script, foreignObject").forEach(n => n.remove());
  svg.querySelectorAll("*").forEach(n => [...n.attributes].forEach(a => { if (/^on/i.test(a.name)) n.removeAttribute(a.name); }));
  svg.setAttribute("aria-label", label);
  svg.setAttribute("preserveAspectRatio", "xMidYMid slice");
  svg.querySelector("title")?.remove();
  return document.importNode(svg, true);
}
