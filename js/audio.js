// Play Stories – audio manager.
// • One audio channel: starting anything new stops whatever was playing (no overlaps).
// • Pre-generated MP3 is the primary source. data/audio-manifest.json says which files exist.
// • If an MP3 is missing, a clearly-labelled temporary device voice can be used (parent setting),
//   otherwise the reader shows "Audio coming soon". It is never substituted silently.
// • Mobile browsers only allow sound after a tap, so unlock() runs on the first touch.

const SILENT_WAV = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
const PLAYABLE = new Set(["draft", "review", "approved"]);
const RATE = { normal: 1.0, slow: 0.85 };                 // MP3 playbackRate
const TTS_RATE = { en: 0.9, zh: 0.85 };                   // device-voice base rate (toddler pace)
const PREFERRED_VOICES = {
  en: ["Serena", "Kate", "Stephanie", "Martha", "Libby", "Sonia", "Google UK English Female", "Karen", "Samantha"],
  zh: ["Tingting", "Ting-Ting", "Xiaoxiao", "Huihui", "Yaoyao", "Google 普通话", "Lili", "Meijia"]
};
const LOCALE = { en: "en-GB", zh: "zh-CN" };

class AudioManager {
  constructor() {
    this.el = new Audio();
    this.el.preload = "auto";
    this.manifest = {};
    this.token = 0;
    this.unlocked = false;
    this.speed = "normal";
    this.previewVoice = true;
    this.listeners = new Set();
    this.clipListeners = new Set();                  // narration timeline events for the animation engine
    this.clip = null;                                 // { id, lang, text, source, kind, startedAt, est, charIndex }
    this.clipSeq = 0;
    this.state = { playing: false, source: null };   // source: "mp3" | "preview" | "missing"
    this.voices = [];
    this._utter = null;                               // keep a reference (iOS garbage-collects utterances)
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
    try {
      this.el.src = SILENT_WAV;
      const p = this.el.play();
      if (p && p.catch) p.catch(() => {});
    } catch { /* ignore */ }
    if ("speechSynthesis" in window) {
      try { const u = new SpeechSynthesisUtterance(" "); u.volume = 0; speechSynthesis.speak(u); } catch { /* ignore */ }
    }
  }

  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  _set(patch) { this.state = { ...this.state, ...patch }; this.listeners.forEach(fn => fn(this.state)); }

  /** Timeline events: { type: "start" | "end" | "stop", clip }. */
  onClip(fn) { this.clipListeners.add(fn); return () => this.clipListeners.delete(fn); }
  _emitClip(type) { const clip = this.clip; if (clip) this.clipListeners.forEach(fn => fn({ type, clip })); }

  /** Estimated spoken length in seconds (used when there is no MP3 timing). */
  estimate(text, lang) {
    const perSec = lang === "zh" ? 4.2 : 13;
    return (0.5 + (text || "").length / perSec) / (this.speed === "slow" ? 0.82 : 1);
  }

  /** Where the current clip is right now: { id, lang, source, t (s), frac (0–1), charIndex }. */
  progress() {
    const c = this.clip;
    if (!c) return null;
    let t = (performance.now() - c.startedAt) / 1000, dur = c.est;
    if (c.source === "mp3") {
      t = this.el.currentTime || 0;
      if (isFinite(this.el.duration) && this.el.duration > 0) dur = this.el.duration;
    }
    return { id: c.id, lang: c.lang, source: c.source, kind: c.kind, t, frac: Math.min(1, t / dur), charIndex: c.charIndex };
  }

  hasFile(src) { return !!src && PLAYABLE.has(this.manifest[src]?.status); }

  /** Stop everything immediately. */
  stop() {
    this.token++;
    if (this.clip) { this._emitClip("stop"); this.clip = null; }
    try { this.el.pause(); this.el.removeAttribute("src"); this.el.load(); } catch { /* ignore */ }
    if ("speechSynthesis" in window) { try { speechSynthesis.cancel(); } catch { /* ignore */ } }
    this._utter = null;
    this._set({ playing: false });
  }

  /**
   * Play clips one after another: [{ src, text, lang }]. Resolves true when all finished,
   * false if interrupted by stop() / another play().
   */
  async play(clips, meta = {}) {
    this.stop();
    const my = this.token;
    this._set({ playing: true, source: null });
    for (let i = 0; i < clips.length; i++) {
      if (my !== this.token) return false;
      if (i > 0) await wait(450);                    // short gap between English and Mandarin
      if (my !== this.token) return false;
      await this._playOne(clips[i], my, meta.kind || "other");
    }
    if (my !== this.token) return false;
    this._set({ playing: false });
    return true;
  }

  async _playOne({ src, text, lang }, my, kind) {
    const source = this.hasFile(src) ? "mp3"
      : (this.previewVoice && text && "speechSynthesis" in window) ? "preview" : "missing";
    this._set({ source });
    this.clip = { id: ++this.clipSeq, lang, text: text || "", source, kind,
                  startedAt: performance.now(), est: this.estimate(text, lang), charIndex: null };
    this._emitClip("start");
    if (source === "mp3") await this._playFile(src, my);
    else if (source === "preview") await this._speak(text, lang, my);
    else await wait(this.clip.est * 1000);           // no audio: keep pictures & page-turn timing natural
    if (my === this.token && this.clip) { this._emitClip("end"); this.clip = null; }
  }

  _playFile(src, my) {
    return new Promise(resolve => {
      const el = this.el;
      const done = () => { el.onended = el.onerror = null; resolve(); };
      el.onended = done;
      el.onerror = done;
      el.src = src;
      el.playbackRate = RATE[this.speed] || 1;
      if ("preservesPitch" in el) el.preservesPitch = true;
      const p = el.play();
      if (p && p.catch) p.catch(done);
      if (my !== this.token) done();
    });
  }

  _pickVoice(lang) {
    const locale = LOCALE[lang];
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

  _speak(text, lang, my) {
    return new Promise(resolve => {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = LOCALE[lang];
      const v = this._pickVoice(lang);
      if (v) u.voice = v;
      u.rate = TTS_RATE[lang] * (this.speed === "slow" ? 0.82 : 1);
      u.pitch = 1.08;
      let finished = false;
      const done = () => { if (finished) return; finished = true; clearTimeout(guard); resolve(); };
      // Safety net: some mobile browsers never fire onend.
      const guard = setTimeout(done, 2500 + text.length * (lang === "zh" ? 420 : 160));
      u.onend = done;
      u.onerror = done;
      u.onboundary = e => { if (this.clip && typeof e.charIndex === "number") this.clip.charIndex = e.charIndex; };
      u.onstart = () => { if (this.clip) this.clip.startedAt = performance.now(); };
      this._utter = u;
      if (my !== this.token) return done();
      speechSynthesis.speak(u);
    });
  }
}

const wait = ms => new Promise(r => setTimeout(r, ms));

export const audio = new AudioManager();
