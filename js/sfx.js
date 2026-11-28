// Play Stories – gentle sound effects (separate from narration).
// • Optional (Parents › Sound effects), quieter than narration (master gain 0.35).
// • One effect at a time: a new effect fades out the previous one (no pile-ups).
// • Web Audio when available (low latency, mixing under narration); HTMLAudio fallback.
// • Only files marked playable in data/audio-manifest.json are used.
import { ver } from "./version.js?v=0.9.1";
const PLAYABLE = new Set(["draft", "review", "approved"]);
const MASTER = 0.35;
const path = name => ver(`assets/audio/sfx/${name}.mp3`);

class SfxManager {
  constructor() {
    this.enabled = true;
    this.ctx = null;
    this.gain = null;
    this.buffers = new Map();     // name -> Promise<AudioBuffer|null>
    this.current = null;          // { src, gain } currently playing
    this.manifest = null;
    this.fallback = null;
  }

  setManifest(manifest) { this.manifest = manifest; }
  configure({ sfx }) { if (sfx !== undefined) this.enabled = !!sfx; if (!this.enabled) this.stop(); }
  available(name) { return !!this.manifest && PLAYABLE.has(this.manifest[path(name)]?.status); }

  /** Call inside a user gesture. */
  unlock() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC && !this.ctx) {
        this.ctx = new AC();
        this.gain = this.ctx.createGain();
        this.gain.gain.value = MASTER;
        this.gain.connect(this.ctx.destination);
      }
      if (this.ctx?.state === "suspended") this.ctx.resume();
    } catch { this.ctx = null; }
  }

  load(name) {
    if (!this.ctx || !this.available(name)) return Promise.resolve(null);
    if (!this.buffers.has(name)) {
      this.buffers.set(name, fetch(path(name)).then(r => r.arrayBuffer())
        .then(b => new Promise((res, rej) => this.ctx.decodeAudioData(b, res, rej))).catch(() => null));
    }
    return this.buffers.get(name);
  }

  preload(names) { names.forEach(n => this.load(n)); }

  /** Play one effect. opts.volume 0–1 (relative), opts.rate for slight variety. */
  async play(name, opts = {}) {
    if (!this.enabled || !name || !this.available(name) || document.hidden) return;
    if (!this.ctx) return this._fallback(name, opts);
    if (this.ctx.state === "suspended") { try { await this.ctx.resume(); } catch { return; } }
    const buf = await this.load(name);
    if (!buf || !this.enabled) return;
    this._fadeCurrent(opts.overlap ? 0.12 : 0.06);
    const src = this.ctx.createBufferSource();
    const g = this.ctx.createGain();
    g.gain.value = opts.volume ?? 1;
    src.buffer = buf;
    src.playbackRate.value = opts.rate ?? 1;
    src.connect(g).connect(this.gain);
    src.start();
    const cur = { src, gain: g };
    this.current = cur;
    src.onended = () => { if (this.current === cur) this.current = null; };
  }

  _fadeCurrent(sec) {
    const c = this.current;
    if (!c || !this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      c.gain.gain.setValueAtTime(c.gain.gain.value, t);
      c.gain.gain.linearRampToValueAtTime(0, t + sec);
      c.src.stop(t + sec + 0.02);
    } catch { /* already stopped */ }
    this.current = null;
  }

  _fallback(name, opts) {
    try {
      if (!this.fallback) this.fallback = new Audio();
      this.fallback.pause();
      this.fallback.src = path(name);
      this.fallback.volume = MASTER * (opts.volume ?? 1);
      const p = this.fallback.play();
      if (p && p.catch) p.catch(() => {});
    } catch { /* ignore */ }
  }

  stop() {
    this._fadeCurrent(0.08);
    try { this.fallback?.pause(); } catch { /* ignore */ }
  }
}

export const sfx = new SfxManager();
