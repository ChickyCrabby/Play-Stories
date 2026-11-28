// Play Stories – scene animation engine ("living picture book"). Reusable for every story.
//
// Levels:   off | gentle (default) | interactive | calm (bedtime)
//   gentle      ambient life + story actions synced to the narration (+ their sound effects)
//   interactive gentle + touch reactions in Read to Me
//   (Read & Play and games always allow touch: they are interactive modes chosen by the parent)
//
// Story JSON, per page:
//   animation.focus:    characters that breathe / sway (others only blink)
//   animation.cues:     [{ sentence, word?: {en, zh}, at?: {en: s, zh: s}, action, target, stagger?, delay?, duration?, sfx? }]
//   animation.taps:     { "<data-tap>": { action, target? } }
//   animation.ambience: sound played softly once when the page opens (e.g. "birds")
//
// Cue timing inside its sentence (each language separately):
//   1. recorded MP3 + `at` seconds   2. device-voice word boundary   3. word position × sentence length
import { ver } from "./version.js?v=0.9.2";
import { audio } from "./audio.js?v=0.9.2";
import { sfx } from "./sfx.js?v=0.9.2";

export const ANIM_LEVELS = ["off", "gentle", "interactive"];

// action → duration (ms), whether the target starts hidden/off-stage, and its default sound.
const ACTIONS = {
  wave: { ms: 2300 }, hop: { ms: 1550, sfx: "boing" }, bob: { ms: 1700 }, nod: { ms: 1450 }, talk: { ms: 1700 },
  build: { prep: true }, walk: { ms: 3100, prep: true, sfx: "footsteps" },
  leave: { ms: 4300, sfx: "footsteps" },
  blow: { ms: 2950, sfx: "wind" }, gust: { ms: 3400 }, shine: { ms: 2800, sfx: "sparkle" },
  wiggle: { ms: 1250, sfx: "boing" }, bloom: { ms: 1050, sfx: "pop" }, glow: { ms: 1550, sfx: "sparkle" },
  flutter: { ms: 1650, sfx: "pop" }, puff: { ms: 1050, sfx: "pop" }, shake: { ms: 1250, sfx: "straw" },
  bounce: { ms: 850, sfx: "tap" }, hint: { ms: 2400 }, cheer: { ms: 1550, sfx: "boing" },
  // v0.7: gentle extras for painted scenes
  wobble: { ms: 2900 },                       // a house sways a little in the wind (never falls)
  rustle: { ms: 1900, sfx: "straw" },         // straw / sticks / bricks move gently as they are used
  appear: { ms: 2700, prep: true, sfx: "chime" }  // something fades in slowly (the rainbow)
};
const BUILD_SFX = { "straw-house": "straw", "stick-house": "stick", "brick-house": "brick" };

// Default touch reactions by what was tapped (pages can override in `taps`).
const TAP_DEFAULTS = {
  pig: "wave", wolf: "wiggle", flower: "bloom", sun: "glow", butterfly: "flutter", cloud: "puff",
  tree: "shake", rainbow: "glow", wind: "gust",
  "straw-house": "bounce", "stick-house": "bounce", "brick-house": "bounce",
  straw: "bounce", sticks: "bounce", bricks: "bounce"
};
const TAP_SFX = { pig: "pig" };

const IDLE_SLEEP_MS = 60000;
const BLINK_EVERY = [3000, 7000];     // natural blinking: a random gap of 3–7 s per character …
const BLINK_FOR = [120, 180];         // … and a quick 120–180 ms blink (sometimes a double blink)
const rand = ([a, b]) => a + Math.random() * (b - a);          // freeze scenery after a minute without touches or narration (battery)
const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Effective level: the device's reduced-motion setting always wins. */
export function effectiveLevel(level) {
  if (reducedMotion()) return "off";
  return ["off", "gentle", "interactive", "calm"].includes(level) ? level : "gentle";
}

export class SceneAnimator {
  /** opts.touch: allow touch reactions regardless of level (Read & Play, games). */
  constructor(stage, svg, page, level, opts = {}) {
    this.stage = stage;
    this.svg = svg;
    this.cfg = page.animation || {};
    this.pageId = page.id;
    this.level = effectiveLevel(level);
    this.touch = !!opts.touch || this.level === "interactive";
    this.quiet = !!opts.quiet;              // Bedtime: no ambience and no sound effects at all
    this.timers = new Set();
    this.raf = 0;
    this.pending = [];
    this.fired = new Set();
    this.passKey = null;          // session + language currently being narrated
    this.clipId = null;
    this.destroyed = false;

    stage.classList.remove("anim-off", "anim-gentle", "anim-interactive", "anim-calm", "anim-paused", "anim-sleep", "anim-held");
    stage.classList.add(`anim-${this.level}`);
    if (this.level === "interactive") stage.classList.add("anim-gentle");
    stage.classList.toggle("touch-on", this.touch);

    this.offClip = audio.onClip(e => this.onClip(e));
    this.wake = this.wake.bind(this);
    stage.addEventListener("pointerdown", this.wake);

    if (this.level !== "off") {
      for (const id of this.cfg.focus || []) this.$$(id).forEach(el => el.classList.add("is-focus"));
      this.blinkTimers = new Map();
      if (this.level !== "calm") svg.querySelectorAll(".char").forEach(ch => this.scheduleBlink(ch, rand([600, 4000])));
      this.wake();
    }
    if (this.cfg.ambience && !this.quiet) this.later(() => sfx.play(this.cfg.ambience, { volume: 0.55 }), 900);
  }

  get storyActions() { return this.level === "gentle" || this.level === "interactive"; }
  $$(id) { return [...this.svg.querySelectorAll(`[data-id="${CSS.escape(id)}"]`)]; }
  /** Timers that pause with the narration (so an action is never cut short after resume). */
  later(fn, ms) {
    const t = { fn, due: performance.now() + ms, left: ms, id: 0 };
    const arm = () => { t.id = setTimeout(() => { this.timers.delete(t); if (!this.destroyed) fn(); }, t.left); t.due = performance.now() + t.left; };
    t.arm = arm;
    if (!this.held) arm();
    this.timers.add(t);
    return t;
  }
  holdTimers() { for (const t of this.timers) { clearTimeout(t.id); t.left = Math.max(0, t.due - performance.now()); } }
  releaseTimers() { for (const t of this.timers) t.arm(); }
  clearTimers() { for (const t of this.timers) clearTimeout(t.id); this.timers.clear(); }

  // ---------- natural blinking (each character on its own random rhythm) ----------
  scheduleBlink(ch, ms) {
    clearTimeout(this.blinkTimers.get(ch));
    this.blinkTimers.set(ch, setTimeout(() => {
      if (this.destroyed) return;
      const asleep = this.held || document.hidden || this.stage.classList.contains("anim-sleep");
      if (!asleep) {
        const blink = (after) => {
          ch.classList.add("is-blinking");
          setTimeout(() => { ch.classList.remove("is-blinking"); after?.(); }, rand(BLINK_FOR));
        };
        Math.random() < 0.12 ? blink(() => setTimeout(() => !this.destroyed && blink(), 140)) : blink();
      }
      this.scheduleBlink(ch, rand(BLINK_EVERY));
    }, ms));
  }

  // ---------- battery saving ----------
  wake() {
    if (this.level === "off" || this.destroyed) return;
    this.stage.classList.remove("anim-sleep");
    clearTimeout(this.sleepTimer);
    this.sleepTimer = setTimeout(() => {
      if (!audio.state.playing) this.stage.classList.add("anim-sleep"); else this.wake();
    }, IDLE_SLEEP_MS);
  }

  // ---------- narration sync ----------
  onClip({ type, clip }) {
    if (this.destroyed || clip.kind !== "narration" || clip.pageId !== this.pageId) return;
    if (type === "start") return this.startClip(clip);
    if (clip.id !== this.clipId) return;
    if (type === "end") this.endClip();
    else if (type === "pause") this.pause(false);
    else if (type === "resume") this.resume();
    else if (type === "stop") this.pause(true);
  }

  startClip(clip) {
    this.wake();
    if (!this.storyActions) return;
    const pass = `${clip.session}:${clip.lang}`;
    if (pass !== this.passKey) {               // new narration, or the next language in bilingual mode
      this.passKey = pass;
      this.resetActions();
      this.fired.clear();
      for (const cue of this.cfg.cues || []) {  // houses start empty, the wolf off-stage
        if (ACTIONS[cue.action]?.prep) this.targets(cue).forEach(el => el.classList.add("is-prep", "is-cue"));
      }
    }
    this.stage.classList.remove("anim-paused");
    this.clipId = clip.id;
    const text = clip.text || "";
    this.pending = (this.cfg.cues || []).map((cue, i) => ({ cue, key: `${i}` }))
      .filter(p => p.cue.sentence === clip.sentence && !this.fired.has(p.key))
      .map(p => {
        const word = p.cue.word?.[clip.lang];
        const idx = word ? Math.max(0, text.indexOf(word)) : 0;
        return { ...p, idx, frac: idx / Math.max(1, text.length), at: p.cue.at?.[clip.lang] };
      });
    this.tick(clip.id);
  }

  tick(id) {
    cancelAnimationFrame(this.raf);
    const loop = () => {
      if (this.destroyed || this.clipId !== id) return;
      const pr = audio.progress();
      if (!pr || pr.id !== id || pr.paused) return;
      for (const p of this.pending) if (!p.done && this.isDue(p, pr)) this.fire(p);
      this.pending = this.pending.filter(p => !p.done);
      if (this.pending.length) this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  isDue(p, pr) {
    if (p.idx === 0 && typeof p.at !== "number") return true;          // no word → sentence start
    if (pr.source === "mp3" && typeof p.at === "number") return pr.t >= p.at;
    if (pr.charIndex != null && pr.charIndex >= p.idx) return true;
    return pr.frac >= p.frac;
  }

  fire(p) {
    p.done = true;
    this.fired.add(p.key);
    const { cue } = p;
    const go = () => {
      const els = this.targets(cue);
      els.forEach((el, i) => (i && cue.stagger)
        ? this.later(() => this.run(el, cue.action, { cue: true, duration: cue.duration, silent: true }), i * cue.stagger)
        : this.run(el, cue.action, { cue: true, duration: cue.duration, silent: true }));
      this.sound(cue.action, els[0], cue.sfx);
    };
    cue.delay ? this.later(go, cue.delay) : go();
  }

  /** Sentence finished: anything not reached yet still plays. */
  endClip() {
    cancelAnimationFrame(this.raf);
    for (const p of this.pending) if (!p.done) this.fire(p);
    this.pending = [];
    this.clipId = null;
  }

  /** Paused (keep place) or stopped (narration abandoned). Never leave the picture half-empty when stopped. */
  pause(stopped) {
    cancelAnimationFrame(this.raf);
    this.stage.classList.add("anim-paused");
    if (!stopped) {                       // user pause: freeze the whole scene and its timers, stop effects
      this.held = true;
      this.stage.classList.add("anim-held");
      this.holdTimers();
      sfx.stop();
    } else this.unhold();
    if (stopped) {
      this.pending = [];
      this.clipId = null;
      this.passKey = null;
      this.svg.querySelectorAll(".is-prep").forEach(el => {
        if (![...el.classList].some(c => c.startsWith("act-"))) el.classList.remove("is-prep", "is-cue");
      });
    }
  }

  unhold() {
    if (!this.held) return;
    this.held = false;
    this.stage.classList.remove("anim-held");
    this.releaseTimers();
  }

  resume() {
    this.unhold();
    this.stage.classList.remove("anim-paused");
    if (this.clipId) this.tick(this.clipId);
  }

  resetActions() {
    this.unhold();
    this.clearTimers();
    this.stage.classList.remove("anim-paused");
    this.svg.querySelectorAll(".is-acting, .is-prep, .is-built, .piece.is-shown").forEach(el => {
      [...el.classList].filter(c => c.startsWith("act-")).forEach(c => el.classList.remove(c));
      el.classList.remove("is-acting", "is-prep", "is-built", "is-cue", "is-shown");
    });
  }

  targets(cue) {
    const ids = Array.isArray(cue.target) ? cue.target : [cue.target];
    return ids.flatMap(id => this.$$(id));
  }

  sound(action, el, override) {
    if (this.quiet) return;
    let name = override || ACTIONS[action]?.sfx;
    if (action === "build") name = override || BUILD_SFX[el?.dataset.id];
    if (action === "build") return;                 // build sounds are played per piece in run()
    if (name) sfx.play(name, { volume: 0.8 });
  }

  /** Start one action on one element. opts: { cue, duration, silent } */
  run(el, action, opts = {}) {
    if (!ACTIONS[action] || !el) return;
    if (this.level === "off") {                    // still pictures: only make sure built things are visible
      if (action === "build") el.classList.remove("is-prep");
      return;
    }
    const cls = `act-${action}`;
    el.classList.remove(cls, "is-built");
    void el.getBoundingClientRect();               // restart the CSS animation
    el.classList.add(cls, "is-acting");
    el.classList.toggle("is-cue", !!opts.cue);
    if (!opts.silent && !opts.cue) this.sound(action, el);
    if (action === "build") {
      el.classList.remove("is-prep");
      const pieces = el.querySelectorAll(".piece").length;
      const total = opts.duration || 2600;
      const step = Math.max(60, Math.min(320, Math.round(total / Math.max(1, pieces))));
      el.style.setProperty("--step", `${step}ms`);
      const snd = BUILD_SFX[el.dataset.id];
      const every = Math.max(1, Math.round(pieces / 10));
      if (snd) for (let i = 0; i < pieces; i += every) this.later(() => sfx.play(snd, { volume: 0.7, rate: 0.95 + Math.random() * 0.1, overlap: true }), i * step + 120);
      this.later(() => { el.classList.remove(cls, "is-acting", "is-cue"); el.classList.add("is-built"); }, pieces * step + 600);
      return;
    }
    if (action === "walk" || action === "appear") el.classList.remove("is-prep");
    this.later(() => el.classList.remove(cls, "is-acting", "is-cue"), ACTIONS[action].ms);
  }

  // ---------- Read & Play helpers ----------
  /** Show the first `shown` of `total` building steps (progressive build by taps). */
  buildTo(id, shown, total) {
    const el = this.$$(id)[0];
    if (!el) return;
    const pieces = [...el.querySelectorAll(".piece")];
    if (shown <= 0) { el.classList.add("is-prep"); el.classList.remove("is-built"); pieces.forEach(p => p.classList.remove("is-shown")); return; }
    const upto = Math.round(pieces.length * Math.min(1, shown / total));
    const snd = BUILD_SFX[id];
    pieces.forEach((p, i) => {
      if (i < upto && !p.classList.contains("is-shown")) {
        p.style.setProperty("--d", `${(i % 8) * 70}ms`);
        p.classList.add("is-shown");
      }
    });
    if (snd) sfx.play(snd, { volume: 0.8 });
    if (shown >= total) this.later(() => { el.classList.remove("is-prep"); pieces.forEach(p => p.classList.remove("is-shown")); el.classList.add("is-built"); }, 900);
  }

  /** Gently highlight something the child should tap. */
  hint(id) { this.$$(id).forEach(el => this.run(el, "hint", { silent: true })); }

  // ---------- touch ----------
  /** Child tapped a layer. Returns true if something animated. */
  tap(el) {
    this.wake();
    if (!this.touch || !el) return false;
    const type = el.dataset.tap;
    const o = this.cfg.taps?.[type] || {};
    const action = o.action || TAP_DEFAULTS[type];
    if (!action) return false;
    const targets = o.target ? this.$$(o.target) : [el];
    targets.forEach(t => this.run(t, action, { silent: true }));
    const snd = TAP_SFX[type] || (action === "build" ? null : ACTIONS[action]?.sfx);
    if (snd) sfx.play(snd, { volume: 0.8 });
    return true;
  }

  /** Animate a layer by id (vocabulary hotspots). */
  tapId(id) { const el = this.$$(id)[0]; return el ? this.tap(el) : false; }

  destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    clearTimeout(this.sleepTimer);
    this.clearTimers();
    for (const t of this.blinkTimers?.values() || []) clearTimeout(t);
    this.offClip?.();
    this.stage.removeEventListener("pointerdown", this.wake);
  }
}

/** Load an illustration as inline SVG (needed to move its layers). Cached; scripts stripped. */
const svgCache = new Map();
export function loadSVG(url) {
  if (!svgCache.has(url)) {
    svgCache.set(url, fetch(ver(url)).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })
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
