// Play Stories – sprite player (Phase 3.3, isolated; not yet used by the story reader).
//
// Plays one character action from a sprite sheet onto a <canvas>:
//   • sheets are columns × rows cells (Phase 3.2F: 4 × 2 cells of 384 × 384), frames row-major 0…n-1
//   • elapsed-time clock on requestAnimationFrame, per-frame durations (frameDurationsMs);
//     loop → wraps; one-shot → completion callback ONCE per play, then holds the last frame
//     (holdLastFrame) or returns to frame 0
//   • the canvas is cleared before every frame (no ghosting); one uniform scale for x and y
//     (aspect ratio never changes); one fixed bottom anchor per action (never per frame), so jumps
//     keep their height and props (chairs, beds) stay where they were drawn; never mirrored
//   • clock pauses while the page is hidden or the player is offscreen and resumes WITHOUT
//     skipping ahead (time spent hidden is not counted)
//   • Reduce Motion: no clock; loops show frame 0, one-shots show their final frame (completion
//     still fires once)
//   • static type: drawn once, no timer; completion fires once
//   • load or decode failure → the same character's static picture; if that fails too → an
//     accessible error message. Old candidate pictures are never used.
//   • memory: a shared, byte-bounded image cache; only the current action and one preloaded
//     "next" action are held; everything is released on destroy(). Nothing is precached.
//
//   const reg = await SpriteRegistry.load();
//   const p = new SpritePlayer(hostElement, { registry: reg, onComplete: () => … });
//   await p.setAction("baby-bear-jump");       // loads + plays
//   p.preload("baby-bear-happy");              // optional: the next action the scene needs
//   p.pause(); p.resume(); p.replay(); p.stop(); p.destroy();

/** Reference cell height in source pixels: cellSize CSS px = one 384 px cell at scale 1.0. */
export const REF_CELL = 384;
/** Default cache budget: 4 decoded sheets (1536×768 RGBA) + 4 static pictures (384×384) ≈ 21 MB. */
export const DEFAULT_CACHE_BYTES = 4 * 1536 * 768 * 4 + 4 * 384 * 384 * 4;
/** Longest clock step counted in one animation frame (guards against stalls / throttling). */
const MAX_STEP_MS = 250;

// ---------------------------------------------------------------------------------------------
// Image cache – shared by all players. Entries in use are never evicted; unused ones are kept
// (least recently used first out) only while the decoded total stays within the byte budget.
// ---------------------------------------------------------------------------------------------
export class SpriteImageCache {
  constructor(maxBytes = DEFAULT_CACHE_BYTES) {
    this.maxBytes = maxBytes;
    this.entries = new Map();        // url → { url, img, promise, state, bytes, refs, abort }
    this.counters = { loads: 0, hits: 0, aborted: 0, evicted: 0, failed: 0 };
  }

  /** Get (or start loading) an image. Returns { promise, release() }; call release() exactly once. */
  acquire(url) {
    let e = this.entries.get(url);
    if (e) {
      this.counters.hits++;
      this.entries.delete(url); this.entries.set(url, e);          // mark as recently used
    } else {
      e = this._load(url);
      this.entries.set(url, e);
    }
    e.refs++;
    let released = false;
    return {
      url,
      promise: e.promise,
      release: () => {
        if (released) return;
        released = true;
        e.refs--;
        if (e.refs <= 0 && e.state === "loading") {                 // nobody waits any more → cancel
          this.counters.aborted++;
          e.abort();
        }
        this.trim();
      }
    };
  }

  _load(url) {
    this.counters.loads++;
    const img = new Image();
    img.decoding = "async";
    const e = { url, img, state: "loading", bytes: 0, refs: 0, abort: null, promise: null };
    e.promise = new Promise((resolve, reject) => {
      const fail = err => {
        img.onload = img.onerror = null;
        if (this.entries.get(url) === e) this.entries.delete(url);   // failed loads are never cached
        e.state = "error";
        reject(err);
      };
      e.abort = () => { img.src = ""; const a = new Error("aborted"); a.name = "AbortError"; fail(a); };
      img.onload = () => {
        img.onload = img.onerror = null;
        const done = () => {
          if (e.state !== "loading") return;                          // aborted meanwhile
          e.state = "ready";
          e.bytes = img.naturalWidth * img.naturalHeight * 4;
          resolve(img);
          this.trim();
        };
        if (img.decode) img.decode().then(done, () => { this.counters.failed++; fail(new Error(`decode error: ${url}`)); });
        else done();
      };
      img.onerror = () => { this.counters.failed++; fail(new Error(`load error: ${url}`)); };
    });
    e.promise.catch(() => {});                                        // waiters handle errors themselves
    img.src = url;
    return e;
  }

  /** Drop unused images (oldest first) until the decoded total fits the budget. */
  trim(maxBytes = this.maxBytes) {
    let total = this.bytes();
    for (const [url, e] of this.entries) {
      if (total <= maxBytes) break;
      if (e.refs > 0 || e.state !== "ready") continue;
      this._free(url, e);
      total -= e.bytes;
      this.counters.evicted++;
    }
  }

  _free(url, e) {
    this.entries.delete(url);
    e.img.src = "";                                                   // lets the browser drop the bitmap
    e.state = "freed";
  }

  /** Remove every unused image (e.g. when leaving a story). Images in use stay. */
  clearUnused() { this.trim(0); }

  bytes() { let b = 0; for (const e of this.entries.values()) b += e.bytes; return b; }

  stats() {
    let ready = 0, loading = 0, inUse = 0;
    for (const e of this.entries.values()) {
      if (e.state === "ready") ready++; else if (e.state === "loading") loading++;
      if (e.refs > 0) inUse++;
    }
    return { entries: this.entries.size, ready, loading, inUse, bytes: this.bytes(), maxBytes: this.maxBytes, ...this.counters };
  }
}

export const sharedSpriteCache = new SpriteImageCache();

const rafScheduler = {
  request: cb => requestAnimationFrame(cb),
  cancel: id => cancelAnimationFrame(id)
};

const ERROR_TEXT = { en: "This picture could not be shown.", zh: "这张图片无法显示。" };

// ---------------------------------------------------------------------------------------------
export class SpritePlayer {
  /**
   * @param {HTMLElement} host  element the player fills (give it a width and height)
   * @param {object} opts
   *   registry          SpriteRegistry (required)
   *   cellSize          CSS px for one 384 px cell at scale 1.0 (default: cellFraction × the smaller side)
   *   cellFraction      used when cellSize is not given (default 0.9)
   *   anchorAt          [x, y] fractions of the player box where the character's anchor sits ([0.5, 0.94])
   *   applyActionScale  use the per-action suggestedScale (default true)
   *   playbackRate      clock speed (default 1)
   *   reducedMotion     "auto" (device setting) | true | false
   *   pauseWhenHidden / pauseWhenOffscreen   default true
   *   overlay           draw cell box, baseline and anchor (Sprite Lab)
   *   label             accessible name (default "<character> <action>")
   *   lang              "en" | "zh" | "both" for the error text (default "both")
   *   cache, scheduler  injectable for tests
   *   onComplete(info), onEvent(type, detail)
   */
  constructor(host, opts = {}) {
    if (!opts.registry) throw new Error("SpritePlayer needs a registry");
    this.host = host;
    this.registry = opts.registry;
    this.opts = {
      cellSize: null, cellFraction: 0.9, anchorAt: [0.5, 0.94], applyActionScale: true, playbackRate: 1,
      reducedMotion: "auto", pauseWhenHidden: true, pauseWhenOffscreen: true, overlay: false,
      label: null, lang: "both", ...opts
    };
    this.cache = opts.cache || sharedSpriteCache;
    this.scheduler = opts.scheduler || rafScheduler;
    this._listeners = new Map();

    this.state = "idle";          // idle | loading | ready | playing | paused | still | complete | stopped | error | destroyed
    this.desc = null;             // resolved description of the requested action
    this.drawDesc = null;         // what is actually drawn (desc, or its static fallback)
    this.usingFallback = false;
    this.lastError = null;
    this.img = null;
    this.frame = -1;
    this.elapsed = 0;
    this.completions = 0;
    this._completedRun = false;
    this._lastTs = null;
    this._raf = null;
    this._gen = 0;
    this._handle = null; this._pendingHandle = null; this._preloadHandle = null; this._preloadId = null;
    this._hidden = typeof document !== "undefined" && document.hidden;
    this._onscreen = true;
    this._size = { w: 0, h: 0 };

    const root = document.createElement("div");
    root.className = "sprite-player";
    const canvas = document.createElement("canvas");
    canvas.className = "sprite-player__canvas";
    canvas.setAttribute("role", "img");
    const err = document.createElement("div");
    err.className = "sprite-player__error";
    err.setAttribute("role", "status");
    err.hidden = true;
    root.append(canvas, err);
    host.append(root);
    this.root = root; this.canvas = canvas; this.errorEl = err;
    this.ctx = canvas.getContext("2d");

    this._onVisibility = () => { this._hidden = document.hidden; this._suspendChanged(); };
    document.addEventListener("visibilitychange", this._onVisibility);
    if (typeof IntersectionObserver === "function") {
      this._io = new IntersectionObserver(list => {
        const last = list[list.length - 1];
        this._onscreen = last.isIntersecting;
        this._suspendChanged();
      });
      this._io.observe(root);
    }
    if (typeof ResizeObserver === "function") {
      this._ro = new ResizeObserver(() => { this._measure(); this._redraw(); });
      this._ro.observe(root);
    }
    this._mq = window.matchMedia?.("(prefers-reduced-motion: reduce)") || null;
    this._onMotion = () => this._motionChanged();
    this._mq?.addEventListener?.("change", this._onMotion);
    this._tick = this._tick.bind(this);
  }

  // ---------------- events ----------------
  on(type, fn) {
    if (!this._listeners.has(type)) this._listeners.set(type, new Set());
    this._listeners.get(type).add(fn);
    return () => this._listeners.get(type)?.delete(fn);
  }
  _emit(type, detail = {}) {
    for (const fn of this._listeners.get(type) || []) { try { fn(detail); } catch (e) { console.error(e); } }
    for (const fn of this._listeners.get("*") || []) { try { fn(type, detail); } catch (e) { console.error(e); } }
    try { this.opts.onEvent?.(type, detail); } catch (e) { console.error(e); }
  }

  // ---------------- status ----------------
  get reducedMotion() {
    const r = this.opts.reducedMotion;
    return r === true || (r === "auto" && !!this._mq?.matches);
  }
  /** True while the clock must not run (page hidden or player offscreen). */
  get suspended() {
    return (this.opts.pauseWhenHidden && this._hidden) || (this.opts.pauseWhenOffscreen && !this._onscreen);
  }
  get frameCount() { return this.drawDesc?.frameCount || 0; }

  info() {
    const d = this.drawDesc, r = this.desc;
    return {
      requestedId: r?.requestedId ?? null, resolvedId: r?.id ?? null, chain: r?.chain ?? [],
      type: d?.type ?? r?.type ?? null, drawnFile: d?.file ?? null, url: d?.url ?? null,
      character: r?.character ?? null, usingFallback: this.usingFallback,
      state: this.state, frame: this.frame, frameCount: this.frameCount,
      durations: d?.durations ?? [], totalMs: d?.totalMs ?? 0, elapsed: Math.round(this.elapsed),
      loop: d?.loop ?? null, holdLastFrame: d?.holdLastFrame ?? null,
      anchorPx: d?.anchorPx ?? null, scale: d?.scale ?? null, scaleSource: d?.scaleSource ?? null,
      scaleNeedsReview: r?.scaleNeedsReview ?? false, sceneReview: r?.sceneReview ?? null,
      qaStatus: r?.qaStatus ?? null, productionApproved: r?.productionApproved ?? false,
      completions: this.completions, reducedMotion: this.reducedMotion, suspended: this.suspended,
      hidden: this._hidden, onscreen: this._onscreen, error: this.lastError,
      preloadId: this._preloadId, timerActive: this._raf !== null
    };
  }

  // ---------------- loading ----------------
  /**
   * Switch to an action. Cancels the previous animation and any load still in progress.
   * Resolves with info() once the picture (or its fallback, or the error) is showing.
   */
  async setAction(id, { autoplay = true } = {}) {
    if (this.state === "destroyed") return null;
    const gen = ++this._gen;
    this._cancelTick();
    const oldPending = this._pendingHandle;
    this._pendingHandle = null;
    this.lastError = null;
    let desc;
    try {
      desc = this.registry.resolve(id);
    } catch (e) {
      oldPending?.release();
      this.desc = { requestedId: id, id: null, chain: [id] };
      this._showError({ stage: "resolve", message: e.message });
      return this.info();
    }
    this.desc = desc;
    this.state = "loading";
    this._emit("resolve", { requestedId: id, resolvedId: desc.id, type: desc.type, chain: desc.chain });
    // Take the new picture first, THEN let go of the stale load / preload, so a picture that
    // was already loading for the same file is reused instead of being cancelled and restarted.
    const loading = this._load(desc, "primary", gen);
    oldPending?.release();
    if (this._preloadId === id) this._releasePreload();               // it becomes the current one

    let got = await loading;
    if (got === STALE) return this.info();
    let usingFallback = false;
    if (!got && desc.fallback) {
      got = await this._load(desc.fallback, "fallback", gen);
      if (got === STALE) return this.info();
      usingFallback = !!got;
      if (got) this._emit("fallback", { requestedId: id, file: desc.fallback.file });
    }
    if (!got) {
      this._showError({ stage: desc.fallback ? "fallback" : "primary", message: this.lastError?.message || "load failed" });
      return this.info();
    }
    // swap in the new picture; let go of the old one
    if (this._handle && this._handle !== got.handle) this._handle.release();
    this._handle = got.handle;
    this.img = got.img;
    this.drawDesc = got.desc;
    this.usingFallback = usingFallback;
    this.errorEl.hidden = true;
    this.canvas.removeAttribute("aria-hidden");
    this.canvas.setAttribute("aria-label", this._label());
    this.elapsed = 0; this.frame = -1; this._completedRun = false;
    this.state = "ready";
    this._measure();
    this._render(0);
    this._emit("load", { requestedId: id, resolvedId: desc.id, file: got.desc.file, usingFallback });
    if (autoplay) this.play(); else this.state = "stopped";
    return this.info();
  }

  async _load(d, stage, gen) {
    const handle = this.cache.acquire(d.url);
    this._pendingHandle = handle;
    try {
      const img = await handle.promise;
      if (gen !== this._gen) { handle.release(); return STALE; }
      const w = img.naturalWidth, h = img.naturalHeight;
      let desc = d;
      if (d.type === "sprite") {
        if (w !== d.columns * d.frameWidth || h !== d.rows * d.frameHeight) {
          throw new Error(`unexpected size ${w}×${h} (expected ${d.columns * d.frameWidth}×${d.rows * d.frameHeight})`);
        }
      } else {
        desc = { ...d, frameWidth: w, frameHeight: h, totalMs: 0 };
        if (!desc.anchorPx) desc.anchorPx = [w / 2, h];
      }
      return { img, handle, desc: { ...desc, totalMs: (desc.durations || []).reduce((s, x) => s + x, 0) } };
    } catch (e) {
      handle.release();
      if (gen !== this._gen) return STALE;
      this.lastError = { stage, url: d.url, file: d.file, message: e.message };
      this._emit("error", this.lastError);
      return null;
    } finally {
      if (this._pendingHandle === handle) this._pendingHandle = null;
    }
  }

  /** Warm the cache for the action the scene needs next (only one is kept). */
  preload(id) {
    if (this.state === "destroyed" || !id || id === this._preloadId || id === this.desc?.requestedId) return;
    this._releasePreload();
    let d;
    try { d = this.registry.resolve(id); } catch (e) { this._emit("preload-error", { id, message: e.message }); return; }
    const h = this.cache.acquire(d.url);
    this._preloadHandle = h; this._preloadId = id;
    h.promise.then(() => this._emit("preload", { id }),
      e => { if (this._preloadHandle === h) this._emit("preload-error", { id, message: e.message }); });
  }

  _releasePending() { this._pendingHandle?.release(); this._pendingHandle = null; }
  _releasePreload() { this._preloadHandle?.release(); this._preloadHandle = null; this._preloadId = null; }

  _showError(err) {
    this.lastError = this.lastError || err;
    this._cancelTick();
    if (this._handle) { this._handle.release(); this._handle = null; }
    this.img = null; this.drawDesc = null; this.frame = -1;
    this._clear();
    this.state = "error";
    const t = this.opts.lang === "en" ? ERROR_TEXT.en : this.opts.lang === "zh" ? ERROR_TEXT.zh : `${ERROR_TEXT.en} ${ERROR_TEXT.zh}`;
    this.errorEl.textContent = t;
    this.errorEl.hidden = false;
    this.canvas.setAttribute("aria-hidden", "true");
    this._emit("failed", { ...err, requestedId: this.desc?.requestedId });
  }

  _label() {
    if (this.opts.label) return this.opts.label;
    const r = this.desc;
    return r ? `${r.character} ${(r.requestedId || "").slice(r.character.length + 1)}`.replace(/-/g, " ") : "";
  }

  // ---------------- playback ----------------
  play() {
    if (!this.img || ["destroyed", "error", "loading"].includes(this.state)) return;
    if (this.state === "complete" || this.state === "still") return this.replay();
    const d = this.drawDesc;
    if (d.type === "static" || d.frameCount <= 1) {                    // one picture, no timer
      this._render(0);
      return this._finish();
    }
    if (this.reducedMotion) return this._showStill();
    this.state = "playing";
    this._lastTs = null;
    this._emit("state", { state: this.state });
    this._schedule();
  }

  pause() {
    if (this.state !== "playing") return;
    this._cancelTick();
    this.state = "paused";
    this._emit("state", { state: this.state });
  }

  resume() {
    if (this.state !== "paused") return;
    if (this.reducedMotion) return this._showStill();
    this.state = "playing";
    this._lastTs = null;                     // first tick after resume counts 0 ms
    this._emit("state", { state: this.state });
    this._schedule();
  }

  replay() {
    if (!this.img || ["destroyed", "error", "loading"].includes(this.state)) return;
    this._cancelTick();
    this.elapsed = 0; this.frame = -1; this._completedRun = false;
    this.state = "ready";
    this._render(0);
    this.play();
  }

  stop() {
    if (!this.img || ["destroyed", "error", "loading"].includes(this.state)) return;
    this._cancelTick();
    this.elapsed = 0; this._completedRun = false;
    this.state = "stopped";
    this._render(0);
    this._emit("state", { state: this.state });
  }

  /** Show frame i and pause (frame stepping). */
  seekFrame(i) {
    const d = this.drawDesc;
    if (!d || !this.img) return;
    if (this.state === "playing") this.pause();
    const n = d.frameCount;
    i = ((i % n) + n) % n;
    let t = 0;
    for (let k = 0; k < i; k++) t += d.durations[k];
    this.elapsed = t;
    if (this.state !== "paused") this.state = "paused";
    this._render(i);
  }
  step(delta = 1) { this.seekFrame((this.frame < 0 ? 0 : this.frame) + delta); }

  setPlaybackRate(r) { this.opts.playbackRate = r > 0 ? r : 1; }
  setOptions(o) { Object.assign(this.opts, o); this._measure(); this._redraw(); if ("reducedMotion" in o) this._motionChanged(); }

  /** Frame shown at a given elapsed time (pure; exposed for tests). */
  frameAt(elapsed, d = this.drawDesc) {
    const n = d.frameCount, dur = d.durations, total = d.totalMs;
    if (n <= 1 || total <= 0) return 0;
    let t;
    if (d.loop) t = elapsed % total;
    else if (elapsed >= total) return d.holdLastFrame ? n - 1 : 0;
    else t = elapsed;
    for (let i = 0; i < n; i++) { if (t < dur[i]) return i; t -= dur[i]; }
    return n - 1;
  }

  _schedule() {
    if (this._raf !== null || this.state !== "playing" || this.suspended) return;
    this._raf = this.scheduler.request(this._tick);
  }
  _cancelTick() {
    if (this._raf !== null) { this.scheduler.cancel(this._raf); this._raf = null; }
  }

  _tick(ts) {
    this._raf = null;
    if (this.state !== "playing" || this.suspended) return;
    const dt = this._lastTs === null ? 0 : Math.max(0, Math.min(ts - this._lastTs, MAX_STEP_MS));
    this._lastTs = ts;
    this.elapsed += dt * this.opts.playbackRate;
    const d = this.drawDesc;
    if (!d.loop && this.elapsed >= d.totalMs) {
      this.elapsed = d.totalMs;
      this._render(this.frameAt(this.elapsed));
      return this._finish();
    }
    const f = this.frameAt(this.elapsed);
    if (f !== this.frame) this._render(f);
    this._schedule();
  }

  _finish() {
    this._cancelTick();
    this.state = "complete";
    this._emit("state", { state: this.state });
    if (this._completedRun) return;
    this._completedRun = true;
    this.completions++;
    const info = this.info();
    this._emit("complete", info);
    try { this.opts.onComplete?.(info); } catch (e) { console.error(e); }
  }

  /** Reduce Motion: no clock. Loops show frame 0; one-shots show their final frame and complete. */
  _showStill() {
    this._cancelTick();
    const d = this.drawDesc;
    if (d.loop) {
      this.elapsed = 0;
      this._render(0);
      this.state = "still";
      this._emit("state", { state: this.state });
    } else {
      this.elapsed = d.totalMs;
      this._render(this.frameAt(d.totalMs));
      this._finish();
    }
  }

  _suspendChanged() {
    this._emit("visibility", { hidden: this._hidden, onscreen: this._onscreen, suspended: this.suspended });
    if (this.suspended) { this._cancelTick(); return; }
    this._lastTs = null;                     // do not count the time spent hidden / offscreen
    this._schedule();
  }

  _motionChanged() {
    if (!this.img) return;
    if (this.reducedMotion && this.state === "playing") this._showStill();
    else if (!this.reducedMotion && this.state === "still") this.replay();
  }

  // ---------------- drawing ----------------
  _measure() {
    const r = this.root.getBoundingClientRect();
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    this._size = { cssW: r.width, cssH: r.height, dpr };
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
  }

  _clear() {
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  _redraw() { if (this.img && this.frame >= 0) this._render(this.frame); }

  /** Placement of the current cell in CSS px: { k, x, y, w, h, ax, ay } (exposed for tests). */
  geometry(d = this.drawDesc) {
    const { cssW = 0, cssH = 0 } = this._size;
    const base = this.opts.cellSize || Math.min(cssW, cssH) * this.opts.cellFraction;
    const scale = this.opts.applyActionScale ? (d.scale || 1) : 1;
    const k = (base / REF_CELL) * scale;                              // same factor for x and y
    const ax = Math.round(cssW * this.opts.anchorAt[0]);
    const ay = Math.round(cssH * this.opts.anchorAt[1]);
    return { k, ax, ay, x: ax - d.anchorPx[0] * k, y: ay - d.anchorPx[1] * k, w: d.frameWidth * k, h: d.frameHeight * k };
  }

  _render(i) {
    const d = this.drawDesc, img = this.img;
    if (!d || !img) return;
    if (!this._size.cssW) this._measure();
    const { dpr } = this._size;
    const ctx = this.ctx;
    this._clear();                                                    // never draw over the old frame
    const col = i % d.columns, row = Math.floor(i / d.columns);
    const g = this.geometry(d);
    const dx = Math.round(g.x * dpr), dy = Math.round(g.y * dpr);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, col * d.frameWidth, row * d.frameHeight, d.frameWidth, d.frameHeight,
      dx, dy, g.w * dpr, g.h * dpr);
    if (this.opts.overlay) this._drawOverlay(g, dpr, dx, dy);
    const changed = i !== this.frame;
    this.frame = i;
    if (changed) this._emit("frame", { frame: i, elapsed: Math.round(this.elapsed) });
  }

  _drawOverlay(g, dpr, dx, dy) {
    const ctx = this.ctx;
    ctx.save();
    ctx.lineWidth = Math.max(1, dpr);
    ctx.setLineDash([6 * dpr, 4 * dpr]);
    ctx.strokeStyle = "rgba(0, 170, 255, .9)";
    ctx.strokeRect(dx + .5, dy + .5, g.w * dpr - 1, g.h * dpr - 1);   // the 384 × 384 cell
    ctx.setLineDash([]);
    ctx.strokeStyle = "rgba(255, 0, 140, .9)";
    ctx.beginPath();                                                    // baseline + anchor cross
    ctx.moveTo(0, g.ay * dpr + .5); ctx.lineTo(this.canvas.width, g.ay * dpr + .5);
    ctx.moveTo(g.ax * dpr + .5, (g.ay - 14) * dpr); ctx.lineTo(g.ax * dpr + .5, (g.ay + 14) * dpr);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(g.ax * dpr, g.ay * dpr, 5 * dpr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // ---------------- teardown ----------------
  destroy() {
    if (this.state === "destroyed") return;
    this._gen++;                                                        // ignore loads still in flight
    this._cancelTick();
    this._releasePending();
    this._releasePreload();
    if (this._handle) { this._handle.release(); this._handle = null; }
    document.removeEventListener("visibilitychange", this._onVisibility);
    this._mq?.removeEventListener?.("change", this._onMotion);
    this._io?.disconnect(); this._ro?.disconnect();
    this.img = null; this.drawDesc = null;
    this.canvas.width = 0; this.canvas.height = 0;                     // frees the canvas memory (iOS)
    this.root.remove();
    this.state = "destroyed";
    this._emit("destroy", {});
    this._listeners.clear();
  }
}

const STALE = Symbol("stale");
