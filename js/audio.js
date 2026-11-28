// Play Stories – narration audio manager.
// • One voice channel: narration, vocabulary and prompts never overlap (anything new stops the old).
// • Pre-recorded MP3 first (one file per sentence); data/audio-manifest.json says which files exist.
// • Missing MP3 → clearly labelled temporary device voice (parent setting) or "Audio coming soon".
// • True pause / resume: MP3 resumes from the same moment; the device voice restarts the
//   current sentence (browsers cannot resume speech reliably).
// • Publishes a timeline (start / pause / resume / end / stop per sentence) for text highlighting
//   and animation sync.
// • Mobile browsers only allow sound after a tap: unlock() runs on the first touch.
import { ver } from "./version.js?v=0.9.1";
import { sfx } from "./sfx.js?v=0.9.1";

const SILENCE = "assets/audio/silence-1s.wav";   // looped quietly in gaps so iOS keeps the audio session (Bedtime)
const SILENT_WAV = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
const PLAYABLE = new Set(["draft", "review", "approved"]);
const RATE = { normal: 1.0, slow: 0.85 };                 // MP3 playbackRate (pitch preserved)
const TTS_RATE = { en: 0.9, zh: 0.85 };                   // device-voice base rate (toddler pace)
const PREFERRED_VOICES = {
  en: ["Serena", "Kate", "Stephanie", "Martha", "Libby", "Sonia", "Google UK English Female", "Karen", "Samantha"],
  zh: ["Tingting", "Ting-Ting", "Xiaoxiao", "Huihui", "Yaoyao", "Google 普通话", "Lili", "Meijia"]
};
const LOCALE = { en: "en-GB", zh: "zh-CN" };
const GAP_SAME_LANG = 300, GAP_NEW_LANG = 550;            // pauses between sentences (ms)

class AudioManager {
  constructor() {
    this.el = new Audio();
    this.el.preload = "auto";
    this.manifest = {};
    this.token = 0;
    this.unlocked = false;
    this.speed = "normal";
    this.keepInBackground = false;   // Bedtime: keep reading when the page is hidden / the screen locks
    this._quiet = false;             // true while the silent keep-alive loop plays
    this.previewVoice = true;
    this.listeners = new Set();
    this.clipListeners = new Set();
    this.state = { playing: false, paused: false, source: null };
    this.clip = null;
    this.clipSeq = 0;
    this.session = 0;
    this.voices = [];
    this._utter = null;
    this._resume = null;          // resolves when resume() is called
    this._preloaded = new Map();
    if ("speechSynthesis" in window) {
      const load = () => { this.voices = speechSynthesis.getVoices(); };
      load();
      speechSynthesis.addEventListener?.("voiceschanged", load);
    }
  }

  async loadManifest(url = "data/audio-manifest.json") {
    try {
      const res = await fetch(url, { cache: "no-cache" });
      const data = await res.json();
      for (const f of data.files || []) this.manifest[f.file] = f;
    } catch { /* no manifest: everything counts as missing */ }
  }

  configure({ speed, previewVoice }) {
    if (speed) this.speed = speed;
    if (previewVoice !== undefined) this.previewVoice = previewVoice;
    this.el.playbackRate = RATE[this.speed] || 1;
  }

  /** Must be called inside a user gesture (first tap). */
  unlock() {
    if (this.unlocked) return;
    this.unlocked = true;
    try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch { /* Safari 16.4+ only */ }
    try {
      this.el.src = SILENT_WAV;
      const p = this.el.play();
      if (p && p.catch) p.catch(() => {});
    } catch { /* ignore */ }
    if ("speechSynthesis" in window) {
      try { const u = new SpeechSynthesisUtterance(" "); u.volume = 0; speechSynthesis.speak(u); } catch { /* ignore */ }
    }
    sfx.unlock();
  }

  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  _set(patch) { this.state = { ...this.state, ...patch }; this.listeners.forEach(fn => fn(this.state)); }

  /** Timeline events: { type: "start" | "pause" | "resume" | "end" | "stop", clip }. */
  onClip(fn) { this.clipListeners.add(fn); return () => this.clipListeners.delete(fn); }
  _emit(type) { const clip = this.clip; if (clip) this.clipListeners.forEach(fn => fn({ type, clip })); }

  hasFile(src) { return !!src && PLAYABLE.has(this.manifest[src]?.status); }

  /** Estimated spoken length in seconds (used when there is no MP3). */
  estimate(text, lang) {
    const perSec = lang === "zh" ? 3.6 : 12;
    return (0.6 + (text || "").length / perSec) / (this.speed === "slow" ? 0.82 : 1);
  }

  /** Where the current clip is: { id, lang, sentence, source, kind, t (s), frac (0–1), charIndex, paused }. */
  progress() {
    const c = this.clip;
    if (!c) return null;
    let t, dur = c.est;
    if (c.source === "mp3") {
      t = this.el.currentTime || 0;
      if (isFinite(this.el.duration) && this.el.duration > 0) dur = this.el.duration;
    } else {
      const now = c.pausedAt ?? performance.now();
      t = Math.max(0, (now - c.startedAt - c.pausedTotal) / 1000);
    }
    return { id: c.id, lang: c.lang, sentence: c.sentence, source: c.source, kind: c.kind,
             t, frac: Math.min(1, t / dur), charIndex: c.charIndex, paused: !!c.pausedAt };
  }

  /** Warm the cache for the next page's sentences (only files that exist). */
  preload(srcs) {
    for (const src of srcs) {
      if (!this.hasFile(src) || this._preloaded.has(src)) continue;
      const a = new Audio();
      a.preload = "auto";
      a.src = ver(src);
      this._preloaded.set(src, a);
      if (this._preloaded.size > 16) this._preloaded.delete(this._preloaded.keys().next().value);
    }
  }

  /** Bedtime: play near-silence (looped) between sentences and pages, so iOS doesn't end the audio
   *  session while the screen is locked. Replaced by the next sentence automatically. */
  keepAlive() {
    if (!this.keepInBackground || !this.unlocked) return;
    const el = this.el;
    el.onended = el.onerror = null;
    el.loop = true;
    el.src = ver(SILENCE);
    this._quiet = true;
    const p = el.play();
    if (p && p.catch) p.catch(() => {});
  }

  /** After the screen is unlocked: if iOS paused our sentence by itself, continue it. */
  recover() {
    const el = this.el, c = this.clip;
    if (!this.state.playing || this.state.paused) return;
    if (el.paused && !el.ended && (this._quiet || c?.source === "mp3")) {
      const p = el.play();
      if (p && p.catch) p.catch(() => {});
    }
  }

  /** Stop everything immediately. */
  stop() {
    this.token++;
    this._quiet = false;
    this.el.loop = false;
    if (this.clip) { this._emit("stop"); this.clip = null; }
    this._resume?.(false);
    this._resume = null;
    this._fileDone?.();
    try { this.el.pause(); this.el.removeAttribute("src"); this.el.load(); } catch { /* ignore */ }
    if ("speechSynthesis" in window) { try { speechSynthesis.cancel(); } catch { /* ignore */ } }
    this._utter = null;
    this._set({ playing: false, paused: false });
  }

  /** Pause the current narration (keeps the place). */
  pause() {
    if (!this.state.playing || this.state.paused) return;
    const c = this.clip;
    this._set({ playing: false, paused: true });
    if (c) {
      c.pausedAt = performance.now();
      if (c.source === "mp3") { try { this.el.pause(); } catch { /* ignore */ } }
      if (c.source === "preview") {
        c.restart = true;
        try { speechSynthesis.cancel(); } catch { /* ignore */ }
        c._abort?.();                      // some browsers never report the cancel: finish the attempt ourselves
      }
      this._emit("pause");
    }
  }

  /** Continue after pause(). */
  resume() {
    if (!this.state.paused) return false;
    const c = this.clip;
    this._set({ playing: true, paused: false });
    if (c) {
      if (c.source === "preview") {           // speech restarts the sentence
        c.startedAt = performance.now(); c.pausedTotal = 0; c.charIndex = null;
      } else {
        c.pausedTotal += performance.now() - c.pausedAt;
      }
      c.pausedAt = null;
      if (c.source === "mp3") { const p = this.el.play(); if (p && p.catch) p.catch(() => {}); }
      this._emit("resume");
    }
    const r = this._resume; this._resume = null; r?.(true);
    return true;
  }

  togglePause() { if (this.state.paused) this.resume(); else this.pause(); }

  _waitResume() { return new Promise(r => { this._resume = r; }); }

  /**
   * Play clips one after another: [{ src, text, lang, sentence?, speaker?, pitch?, rate? }].
   * meta.kind: "narration" | "word" | "prompt". Resolves true when all finished, false if stopped.
   */
  async play(clips, meta = {}) {
    this.stop();
    const my = this.token;
    const session = ++this.session;
    this._set({ playing: true, paused: false, source: null });
    for (let i = 0; i < clips.length; i++) {
      if (my !== this.token) return false;
      if (i > 0) await this._gap(clips[i].lang !== clips[i - 1].lang ? GAP_NEW_LANG : GAP_SAME_LANG, my);
      if (my !== this.token) return false;
      await this._playOne(clips[i], my, meta.kind || "other", session, i);
    }
    if (my !== this.token) return false;
    this._set({ playing: false });
    return true;
  }

  async _gap(ms, my) {
    if (this.keepInBackground && document.hidden) this.keepAlive();
    let left = ms;
    while (left > 0 && my === this.token) {
      if (this.state.paused && !(await this._waitResume())) return;
      const step = Math.min(left, 50);
      await wait(step);
      if (!this.state.paused) left -= step;
    }
  }

  async _playOne(clipIn, my, kind, session, index) {
    const { src, text, lang } = clipIn;
    const source = this.hasFile(src) ? "mp3"
      : (this.previewVoice && text && "speechSynthesis" in window) ? "preview" : "missing";
    this._set({ source });
    this.clip = { ...clipIn, id: ++this.clipSeq, session, index, text: text || "", source, kind,
                  startedAt: performance.now(), pausedAt: null, pausedTotal: 0,
                  est: this.estimate(text, lang), charIndex: null };
    this._emit("start");
    if (source === "mp3") await this._playFile(src, my);
    else if (source === "preview") await this._speak(this.clip, my);
    else await this._timer(this.clip.est * 1000, my);
    if (my === this.token && this.clip) { this._emit("end"); this.clip = null; }
  }

  async _timer(ms, my) {                       // "no audio" clips still take natural time (pausable)
    let left = ms;
    while (left > 0 && my === this.token) {
      if (this.state.paused && !(await this._waitResume())) return;
      const step = Math.min(left, 50);
      await wait(step);
      if (!this.state.paused) left -= step;
    }
  }

  _playFile(src, my) {
    return new Promise(resolve => {
      const el = this.el;
      const done = () => { el.onended = el.onerror = null; this._fileDone = null; resolve(); };
      this._fileDone = done;
      el.onended = done;
      el.onerror = done;
      el.loop = false;
      this._quiet = false;
      el.src = ver(src);
      el.playbackRate = RATE[this.speed] || 1;
      if ("preservesPitch" in el) el.preservesPitch = true;
      const p = el.play();
      if (p && p.catch) p.catch(err => { if (err?.name !== "AbortError") done(); });
      if (my !== this.token) done();
    });
  }

  _pickVoice(lang) {
    const all = this.voices.length ? this.voices : (speechSynthesis.getVoices?.() || []);
    const matches = all.filter(v => v.lang && v.lang.replace("_", "-").toLowerCase().startsWith(lang === "zh" ? "zh-cn" : "en-gb"));
    const pool = matches.length ? matches
      : all.filter(v => v.lang && v.lang.toLowerCase().startsWith(lang === "zh" ? "zh" : "en") && !/hk|tw/i.test(v.lang));
    for (const name of PREFERRED_VOICES[lang]) {
      const v = pool.find(v => v.name.includes(name));
      if (v) return v;
    }
    return pool[0] || null;
  }

  /** Device voice for one sentence; survives pause (restarts the sentence on resume). */
  async _speak(clip, my) {
    while (my === this.token) {
      const finished = await new Promise(resolve => {
        const u = new SpeechSynthesisUtterance(clip.text);
        u.lang = LOCALE[clip.lang];
        const v = this._pickVoice(clip.lang);
        if (v) u.voice = v;
        u.rate = TTS_RATE[clip.lang] * (clip.rate || 1) * (this.speed === "slow" ? 0.82 : 1);
        u.pitch = Math.min(2, clip.pitch || 1.08);
        let settled = false;
        const done = ok => { if (settled) return; settled = true; clearTimeout(guard); resolve(ok); };
        // Safety net: some mobile browsers never fire onend.
        const guard = setTimeout(() => done(true), 2500 + clip.text.length * (clip.lang === "zh" ? 420 : 160));
        clip._abort = () => done(false);
        u.onend = () => done(!clip.restart);
        u.onerror = () => done(!clip.restart);
        u.onboundary = e => { if (this.clip === clip && typeof e.charIndex === "number") clip.charIndex = e.charIndex; };
        u.onstart = () => { if (this.clip === clip && !clip.pausedAt) { clip.startedAt = performance.now(); clip.pausedTotal = 0; } };
        this._utter = u;
        if (my !== this.token) return done(true);
        speechSynthesis.speak(u);
      });
      if (finished || my !== this.token) return;
      // Paused mid-sentence: wait, then say the sentence again.
      clip.restart = false;
      if (this.state.paused && !(await this._waitResume())) return;
    }
  }
}

const wait = ms => new Promise(r => setTimeout(r, ms));

export const audio = new AudioManager();
