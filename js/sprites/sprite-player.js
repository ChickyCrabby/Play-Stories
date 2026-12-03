// Play Stories – sprite player (Phase 3.3 / 3.3D, isolated; not yet used by the story reader).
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
//
// Memory (3.3D, 3.3E R1):
//   • one shared image cache with an ENFORCED decoded-byte budget. Bytes are reserved when a load
//     starts (estimated from the sheet size). After decoding: (1) the decoded geometry is checked
//     first (SpriteGeometryError, code "geometry"); (2) only a valid picture is reconciled against
//     the budget with its real size (SpriteBudgetError, counted as refusedAfterDecode); (3) the real
//     bytes and the ready state are committed; (4) only then are waiters notified (microtask).
//     A failed entry is removed and its bytes released before anyone is notified.
//   • images in use are never evicted; unused ones are evicted (oldest first) only when room is needed
//   • a required load that cannot fit even after evicting every unused image is refused
//     (→ static fallback → error message); an optional preload that does not fit is skipped and
//     retried automatically when another player releases an image
//   • each player holds at most one current image + one preload; switching action releases the old
//     image first (the canvas keeps its last pixels until the new picture is drawn)
//   • canvas backing stores are counted separately (spriteMemoryReport) and capped by maxPixelRatio;
//     they are measured and reported, not budgeted
//   • stats(): refs / inUse = live references; retained / retainedBytes = unused pictures kept for
//     reuse (legitimate cache retention, not a leak); bytes = accounted decoded size. This is what
//     the page accounts for; the browser's real memory use cannot be measured from page code.
//   • SpriteScene groups players and releases unused images when the scene is destroyed
//
// Lifecycle (3.3E R1): two counters guard every continuation. _gen = action generation (setAction,
// destroy); _run = playback run (setAction, replay, stop, destroy). Listeners run synchronously and
// may switch, replay, stop or destroy; after each such emit the player re-checks both counters and
// stops the old continuation (the newer action wins). A run completes at most once; a destroyed
// player never becomes active again and stops delivering the event it was dispatching.
//
//   const scene = new SpriteScene({ registry });
//   const p = scene.add(hostElement, { onComplete: () => … });
//   await p.setAction("baby-bear-jump");       // loads + plays
//   p.preload("baby-bear-happy");              // optional: the next action the scene needs
//   p.pause(); p.resume(); p.replay(); p.stop(); p.destroy();
//   scene.destroy();                           // destroys its players + releases unused images

/** Reference cell height in source pixels: cellSize CSS px = one 384 px cell at scale 1.0. */
export const REF_CELL = 384;
/** Default cache budget: 4 decoded sheets (1536×768 RGBA) + 4 static pictures (384×384) ≈ 20.25 MiB. */
export const DEFAULT_CACHE_BYTES = 4 * 1536 * 768 * 4 + 4 * 384 * 384 * 4;
/** Longest clock step counted in one animation frame (guards against stalls / throttling). */
const MAX_STEP_MS = 250;
/** Largest accepted static picture side (a static is one 384 px cell; anything above is malformed). */
export const MAX_STATIC_SIDE = 1536;

export class SpriteBudgetError extends Error {
  constructor(message, { afterDecode = false } = {}) {
    super(message); this.name = "SpriteBudgetError"; this.code = "budget"; this.afterDecode = afterDecode;
  }
}

export class SpriteGeometryError extends Error {
  constructor(message) { super(message); this.name = "SpriteGeometryError"; this.code = "geometry"; }
}

/**
 * Decoded-geometry check (pure; exposed for tests). `expect` is { width, height } for an exact
 * size (sprite sheets) or { maxWidth, maxHeight } for a bounded one (static pictures).
 * Returns null when valid, else a message.
 */
export function geometryProblem(w, h, expect = {}) {
  if (!Number.isInteger(w) || !Number.isInteger(h) || w <= 0 || h <= 0) return `decoded size ${w}×${h} is not a picture`;
  if (expect.width != null && (w !== expect.width || h !== expect.height)) {
    return `unexpected size ${w}×${h} (expected ${expect.width}×${expect.height})`;
  }
  if (expect.maxWidth != null && (w > expect.maxWidth || h > expect.maxHeight)) {
    return `size ${w}×${h} exceeds ${expect.maxWidth}×${expect.maxHeight}`;
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
// Image cache – shared by players. "bytes" = decoded RGBA size (width × height × 4).
// ---------------------------------------------------------------------------------------------
export class SpriteImageCache {
  constructor(maxBytes = DEFAULT_CACHE_BYTES) {
    this.maxBytes = maxBytes;
    this.entries = new Map();        // url → { url, img, promise, state, bytes, refs, abort, expect }
    // refused = refused at admission (estimate); refusedAfterDecode = valid picture whose real size
    // does not fit; geometry = malformed decoded size; failed = network / decode errors
    this.counters = { loads: 0, hits: 0, aborted: 0, evicted: 0, failed: 0, refused: 0, skipped: 0,
                      geometry: 0, refusedAfterDecode: 0 };
    this.peakBytes = 0;
    this._waiters = new Set();
  }

  /**
   * Get (or start loading) an image.
   * @param {string} url
   * @param {object} [o] { bytes: estimated decoded size, optional: true for preloads,
   *                       expect: decoded geometry, see geometryProblem() }
   * @returns {{ url, promise, release() } | null}  null only for an optional request that does not fit
   */
  acquire(url, { bytes = 0, optional = false, expect = null } = {}) {
    let e = this.entries.get(url);
    if (e) {
      this.counters.hits++;
      this.entries.delete(url); this.entries.set(url, e);          // mark as recently used
    } else {
      if (!this._makeRoom(bytes)) {
        if (optional) { this.counters.skipped++; return null; }
        this.counters.refused++;
        const err = new SpriteBudgetError(`memory budget: ${fmtMB(bytes)} more would exceed ${fmtMB(this.maxBytes)} (in use ${fmtMB(this.inUseBytes())})`);
        const promise = Promise.reject(err); promise.catch(() => {});
        return { url, promise, release() {}, refused: true };
      }
      e = this._load(url, bytes, expect);
      this.entries.set(url, e);
      this._peak();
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
        if (e.refs <= 0) this._notify();                            // room may be available now
      }
    };
  }

  /** Evict unused images (oldest first) so that `extra` more bytes fit. False if they cannot. */
  _makeRoom(extra) {
    if (this.inUseBytes() + extra > this.maxBytes) return false;   // in-use images are never evicted
    let total = this.bytes();
    for (const [url, e] of this.entries) {
      if (total + extra <= this.maxBytes) break;
      if (e.refs > 0 || e.state !== "ready") continue;
      this._free(url, e);
      total -= e.bytes;
      this.counters.evicted++;
    }
    return total + extra <= this.maxBytes;
  }

  _load(url, estimate, expect) {
    this.counters.loads++;
    const img = new Image();
    img.decoding = "async";
    const e = { url, img, state: "loading", bytes: estimate, refs: 0, abort: null, promise: null, expect };
    e.promise = new Promise((resolve, reject) => {
      // Remove the entry and release its accounted bytes BEFORE anyone is notified (CR-02).
      const fail = err => {
        img.onload = img.onerror = null;
        if (this.entries.get(url) === e) this.entries.delete(url);   // failed loads are never cached
        e.state = "error";
        e.bytes = 0;
        this._notify();
        reject(err);
      };
      e.abort = () => { img.src = ""; const a = new Error("aborted"); a.name = "AbortError"; fail(a); };
      img.onload = () => {
        img.onload = img.onerror = null;
        const done = () => {
          if (e.state !== "loading") return;                          // aborted meanwhile
          const w = img.naturalWidth, h = img.naturalHeight;
          // 1. geometry first, alone: a malformed picture never reaches the budget check
          const bad = geometryProblem(w, h, e.expect || {});
          if (bad) {
            this.counters.geometry++;
            img.src = "";
            return fail(new SpriteGeometryError(`${bad}: ${url}`));
          }
          // 2. reconcile the reservation with the real decoded size (evicting unused pictures if needed)
          const actual = w * h * 4, extra = actual - e.bytes;
          if (extra > 0 && !this._makeRoom(extra)) {
            this.counters.refusedAfterDecode++;
            img.src = "";
            return fail(new SpriteBudgetError(
              `memory budget after decoding: ${fmtMB(actual)} (reserved ${fmtMB(e.bytes)}) would exceed ${fmtMB(this.maxBytes)}: ${url}`,
              { afterDecode: true }));
          }
          // 3. commit the real bytes and the ready state …
          e.bytes = actual;
          e.state = "ready";
          this._peak();
          // 4. … and only then notify (waiters run in a microtask and see the committed entry)
          if (extra < 0) this._notify();                              // reservation shrank: room freed
          resolve(img);
        };
        if (img.decode) img.decode().then(done, () => { if (e.state === "loading") { this.counters.failed++; fail(new Error(`decode error: ${url}`)); } });
        else done();
      };
      img.onerror = () => { this.counters.failed++; fail(new Error(`load error: ${url}`)); };
    });
    e.promise.catch(() => {});                                        // waiters handle errors themselves
    img.src = url;
    return e;
  }

  _free(url, e) {
    this.entries.delete(url);
    e.img.src = "";                                                   // lets the browser drop the bitmap
    e.state = "freed";
  }

  _peak() { this.peakBytes = Math.max(this.peakBytes, this.bytes()); }

  /** Called back (once each) when room may have become available. */
  onRoom(fn) { this._waiters.add(fn); return () => this._waiters.delete(fn); }
  _notify() {
    if (!this._waiters.size) return;
    const list = [...this._waiters];
    this._waiters.clear();
    queueMicrotask(() => list.forEach(fn => { try { fn(); } catch (err) { console.error(err); } }));
  }

  /** Remove every unused image (scene cleanup). Images in use stay. Returns bytes released. */
  clearUnused() {
    let freed = 0;
    for (const [url, e] of [...this.entries]) {
      if (e.refs > 0 || e.state !== "ready") continue;
      freed += e.bytes;
      this._free(url, e);
      this.counters.evicted++;
    }
    return freed;
  }

  bytes() { let b = 0; for (const e of this.entries.values()) b += e.bytes; return b; }
  inUseBytes() { let b = 0; for (const e of this.entries.values()) if (e.refs > 0) b += e.bytes; return b; }

  /**
   * Accounting snapshot (page-level accounting only; not the browser's real memory).
   *   refs           live references (handles not yet released)
   *   inUse          entries with at least one live reference
   *   retained       ready entries with no reference: kept for reuse, evictable (not a leak)
   *   retainedBytes  their decoded bytes
   *   bytes          accounted decoded bytes (ready + reserved for loads in progress)
   * Canvas backing stores are NOT included; see spriteMemoryReport().
   */
  stats() {
    let ready = 0, loading = 0, inUse = 0, refs = 0, retained = 0, retainedB = 0;
    let decoded = 0, reserved = 0, inUseB = 0, unusedB = 0;
    for (const e of this.entries.values()) {
      if (e.state === "ready") { ready++; decoded += e.bytes; } else if (e.state === "loading") { loading++; reserved += e.bytes; }
      refs += e.refs;
      if (e.refs > 0) { inUse++; inUseB += e.bytes; }
      else { unusedB += e.bytes; if (e.state === "ready") { retained++; retainedB += e.bytes; } }
    }
    return { entries: this.entries.size, ready, loading, inUse, refs, retained, retainedBytes: retainedB,
             bytes: decoded + reserved, decodedBytes: decoded,
             reservedBytes: reserved, inUseBytes: inUseB, unusedBytes: unusedB, maxBytes: this.maxBytes,
             peakBytes: this.peakBytes, waiting: this._waiters.size, ...this.counters };
  }

  /** Consistency check of the accounting (tests, Lab). Returns { ok, problems }. */
  audit() {
    const problems = [];
    let sum = 0;
    for (const [url, e] of this.entries) {
      if (e.url !== url) problems.push(`key mismatch ${url}`);
      if (!["loading", "ready"].includes(e.state)) problems.push(`${e.state} entry still cached: ${url}`);
      if (!(e.refs >= 0)) problems.push(`negative refs ${e.refs}: ${url}`);
      if (!(e.bytes >= 0)) problems.push(`bad bytes ${e.bytes}: ${url}`);
      if (e.state === "ready" && e.bytes !== e.img.naturalWidth * e.img.naturalHeight * 4) problems.push(`ready bytes ≠ decoded size: ${url}`);
      sum += e.bytes;
    }
    if (sum !== this.bytes()) problems.push("byte total mismatch");
    if (this.inUseBytes() > this.maxBytes) problems.push(`in-use ${this.inUseBytes()} > budget ${this.maxBytes}`);
    return { ok: problems.length === 0, problems };
  }
}

const fmtMB = b => `${(b / 1048576).toFixed(1)} MB`;

export const sharedSpriteCache = new SpriteImageCache();

/** Every live player (for memory reports). */
const livePlayers = new Set();

/** Decoded-image memory (cache) and canvas backing-store memory, reported separately. */
export function spriteMemoryReport(cache = sharedSpriteCache) {
  let canvasBytes = 0, players = 0;
  for (const p of livePlayers) { if (p.cache === cache) { canvasBytes += p.canvasBytes(); players++; } }
  return { players, canvasBytes, decoded: cache.stats() };
}

const rafScheduler = {
  request: cb => requestAnimationFrame(cb),
  cancel: id => cancelAnimationFrame(id)
};

const ERROR_TEXT = { en: "This picture could not be shown.", zh: "这张图片无法显示。" };

/** Estimated decoded size of what a description will load. */
const estimateBytes = d => d.type === "sprite"
  ? d.columns * d.frameWidth * d.rows * d.frameHeight * 4
  : (d.frameWidth || REF_CELL) * (d.frameHeight || REF_CELL) * 4;

/** Decoded geometry a description requires: exact for sheets, bounded for static pictures. */
const expectedGeometry = d => d.type === "sprite"
  ? { width: d.columns * d.frameWidth, height: d.rows * d.frameHeight }
  : { maxWidth: MAX_STATIC_SIDE, maxHeight: MAX_STATIC_SIDE };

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
   *   maxPixelRatio     cap for the canvas backing store (default 2; sheets are 384 px per cell, so a
   *                     higher ratio adds memory but no detail)
   *   reducedMotion     "auto" (device setting) | true | false
   *   pauseWhenHidden / pauseWhenOffscreen   default true
   *   overlay           draw cell box, baseline and anchor (Sprite Lab)
   *   label             accessible name (default "<character> <action>")
   *   lang              "en" | "zh" | "both" for the error text (default "both")
   *   cache, scheduler  injectable (scenes, tests)
   *   onComplete(info), onEvent(type, detail)
   */
  constructor(host, opts = {}) {
    if (!opts.registry) throw new Error("SpritePlayer needs a registry");
    this.host = host;
    this.registry = opts.registry;
    this.opts = {
      cellSize: null, cellFraction: 0.9, anchorAt: [0.5, 0.94], applyActionScale: true, playbackRate: 1,
      maxPixelRatio: 2, reducedMotion: "auto", pauseWhenHidden: true, pauseWhenOffscreen: true, overlay: false,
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
    this._gen = 0;                // action generation: setAction, destroy
    this._run = 0;                // playback run: setAction, replay, stop, destroy
    this._pendingPlay = false;    // play once the current load finishes
    this._afterLoad = "stopped";  // state after a load that will not autoplay
    this._handle = null; this._pendingHandle = null; this._preloadHandle = null; this._preloadId = null;
    this._deferredPreload = null; this._roomOff = null;
    this._hidden = typeof document !== "undefined" && document.hidden;
    this._onscreen = true;
    this._size = {};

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
    livePlayers.add(this);
  }

  // ---------------- events ----------------
  on(type, fn) {
    if (!this._listeners.has(type)) this._listeners.set(type, new Set());
    this._listeners.get(type).add(fn);
    return () => this._listeners.get(type)?.delete(fn);
  }
  /**
   * Synchronous delivery to a snapshot of the listeners (type listeners, then "*", then onEvent).
   * A destroyed player never reports; if a listener destroys the player, delivery of the current
   * event stops at once. Callers re-check _alive() afterwards before doing more work.
   */
  _emit(type, detail = {}) {
    if (this.state === "destroyed" && type !== "destroy") return;    // a destroyed player never reports
    const gone = () => type !== "destroy" && this.state === "destroyed";
    for (const fn of [...(this._listeners.get(type) || [])]) { if (gone()) return; try { fn(detail); } catch (e) { console.error(e); } }
    for (const fn of [...(this._listeners.get("*") || [])]) { if (gone()) return; try { fn(type, detail); } catch (e) { console.error(e); } }
    if (gone()) return;
    try { this.opts.onEvent?.(type, detail); } catch (e) { console.error(e); }
  }

  /** True while no newer action / run / destroy has superseded the continuation that captured gen, run. */
  _alive(gen, run = this._run) { return this.state !== "destroyed" && gen === this._gen && run === this._run; }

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
  canvasBytes() { return this.canvas.width * this.canvas.height * 4; }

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
      preloadId: this._preloadId, preloadDeferred: this._deferredPreload, timerActive: this._raf !== null,
      pendingPlay: this._pendingPlay, canvasBytes: this.canvasBytes(), canvas: [this.canvas.width, this.canvas.height]
    };
  }

  // ---------------- loading ----------------
  /**
   * Switch to an action. Cancels the previous animation, any load still in progress and any
   * pending autoplay. Resolves with info() once the picture (or fallback, or error) is showing.
   */
  async setAction(id, { autoplay = true } = {}) {
    if (this.state === "destroyed") return null;
    const gen = ++this._gen;
    this._run++;
    this._cancelTick();
    this._pendingPlay = autoplay;
    this._afterLoad = "stopped";
    this.lastError = null;
    // Let go of the previous picture and of any stale load now: the canvas keeps its last pixels,
    // and the cache may reuse that memory for the new picture (it stays cached while unused).
    this._releasePending();
    this._releaseCurrent();
    let desc;
    try {
      desc = this.registry.resolve(id);
    } catch (e) {
      this.desc = { requestedId: id, id: null, chain: [id] };
      this._showError({ stage: "resolve", message: e.message });
      return this.info();
    }
    this.desc = desc;
    this.state = "loading";
    this._emit("resolve", { requestedId: id, resolvedId: desc.id, type: desc.type, chain: desc.chain });
    if (!this._alive(gen, this._run)) return this.info();                // a listener switched or destroyed
    // the preloaded image for this action becomes the current one (take it before releasing it)
    const loading = this._load(desc, "primary", gen);
    if (this._preloadId === id) this._releasePreload();

    let got = await loading;
    // STALE, or replaced / destroyed while the error was being reported: start nothing new
    if (got === STALE || gen !== this._gen) return this.info();
    let usingFallback = false;
    if (!got && desc.fallback) {
      got = await this._load(desc.fallback, "fallback", gen);
      if (got === STALE || gen !== this._gen) return this.info();
      usingFallback = !!got;
      if (got) {
        this._emit("fallback", { requestedId: id, file: desc.fallback.file });
        if (gen !== this._gen) { got.handle.release(); return this.info(); }   // superseded by a listener
      }
    }
    if (!got) {
      this._showError({ stage: desc.fallback ? "fallback" : "primary", message: this.lastError?.message || "load failed" });
      return this.info();
    }
    this._handle = got.handle;
    this.img = got.img;
    this.drawDesc = got.desc;
    this.usingFallback = usingFallback;
    this.errorEl.hidden = true;
    this.canvas.removeAttribute("aria-hidden");
    this.canvas.setAttribute("aria-label", this._label());
    this.elapsed = 0; this.frame = -1; this._completedRun = false;
    this.state = "ready";
    const run = this._run;
    this._measure();
    this._render(0);                                                    // emits "frame"
    if (!this._alive(gen, run)) return this.info();
    this._emit("load", { requestedId: id, resolvedId: desc.id, file: got.desc.file, usingFallback });
    if (!this._alive(gen, run)) return this.info();                    // a load listener took over
    if (this._pendingPlay) { this._pendingPlay = false; this.play(); }
    else { this.state = this._afterLoad; this._emit("state", { state: this.state }); }
    return this.info();
  }

  async _load(d, stage, gen) {
    const expect = expectedGeometry(d);
    const handle = this.cache.acquire(d.url, { bytes: estimateBytes(d), expect });
    this._pendingHandle = handle;
    try {
      const img = await handle.promise;
      if (gen !== this._gen) { handle.release(); return STALE; }
      const w = img.naturalWidth, h = img.naturalHeight;
      let desc = d;
      // the cache checked the geometry of the request that loaded the URL; re-check for this one
      const bad = geometryProblem(w, h, expect);
      if (bad) throw new SpriteGeometryError(bad);
      if (d.type !== "sprite") {
        desc = { ...d, frameWidth: w, frameHeight: h };
        if (!desc.anchorPx) desc.anchorPx = [w / 2, h];
      }
      return { img, handle, desc: { ...desc, totalMs: (desc.durations || []).reduce((s, x) => s + x, 0) } };
    } catch (e) {
      handle.release();
      if (gen !== this._gen) return STALE;
      this.lastError = { stage, url: d.url, file: d.file, message: e.message, code: e.code || null };
      this._emit("error", this.lastError);
      return null;
    } finally {
      if (this._pendingHandle === handle) this._pendingHandle = null;
    }
  }

  /**
   * Warm the cache for the action the scene needs next (one per player). Optional: if it would
   * exceed the memory budget it is skipped, and retried when another player frees an image.
   */
  preload(id) {
    if (this.state === "destroyed" || !id || id === this._preloadId || id === this.desc?.requestedId) return;
    this._releasePreload();
    let d;
    try { d = this.registry.resolve(id); } catch (e) { this._emit("preload-error", { id, message: e.message }); return; }
    // same decoded-geometry rule as the primary load (the cache checks it before the budget)
    const expect = expectedGeometry(d);
    const h = this.cache.acquire(d.url, { bytes: estimateBytes(d), optional: true, expect });
    if (!h) {
      this._deferredPreload = id;
      this._roomOff = this.cache.onRoom(() => {
        this._roomOff = null;
        if (this.state === "destroyed" || this._deferredPreload !== id) return;
        this._deferredPreload = null;
        this.preload(id);
      });
      this._emit("preload-skipped", { id, reason: "budget", deferred: true });
      return;
    }
    this._preloadHandle = h; this._preloadId = id;
    // A failed preload never reports success and keeps nothing: the cache has already removed the
    // entry and its reserved bytes; the player releases its handle and forgets the preload.
    const failed = e => {
      if (this._preloadHandle !== h) return;
      this._releasePreload();
      this._emit("preload-error", { id, message: e.message, code: e.code || null });
    };
    h.promise.then(img => {
      if (this._preloadHandle !== h) return;
      // the URL may have been loaded earlier by another request: re-check against this description
      const bad = geometryProblem(img.naturalWidth, img.naturalHeight, expect);
      if (bad) return failed(new SpriteGeometryError(bad));
      this._emit("preload", { id });
    }, failed);
  }

  _releasePending() { this._pendingHandle?.release(); this._pendingHandle = null; }
  _releaseCurrent() { this._handle?.release(); this._handle = null; this.img = null; }
  _releasePreload() {
    this._preloadHandle?.release(); this._preloadHandle = null; this._preloadId = null;
    this._roomOff?.(); this._roomOff = null; this._deferredPreload = null;
  }

  _showError(err) {
    this.lastError = this.lastError || err;
    this._cancelTick();
    this._pendingPlay = false;
    this._releaseCurrent();
    this.drawDesc = null; this.frame = -1;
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
    if (this.state === "loading") { this._pendingPlay = true; return; }
    if (!this.img || ["destroyed", "error"].includes(this.state)) return;
    if (this.state === "complete" || this.state === "still") return this.replay();
    const d = this.drawDesc;
    const gen = this._gen, run = this._run;
    if (d.type === "static" || d.frameCount <= 1) {                    // one picture, no timer
      this._render(0);
      if (!this._alive(gen, run)) return;
      return this._finish();
    }
    if (this.reducedMotion) return this._showStill();
    this.state = "playing";
    this._lastTs = null;
    this._emit("state", { state: this.state });
    if (!this._alive(gen, run)) return;
    this._schedule();
  }

  pause() {
    if (this.state === "loading") { this._pendingPlay = false; this._afterLoad = "paused"; return; }
    if (this.state !== "playing") return;
    this._cancelTick();
    this.state = "paused";
    this._emit("state", { state: this.state });
  }

  resume() {
    if (this.state === "loading") { this._pendingPlay = true; return; }
    if (this.state !== "paused") return;
    if (this.reducedMotion) return this._showStill();
    const gen = this._gen, run = this._run;
    this.state = "playing";
    this._lastTs = null;                     // first tick after resume counts 0 ms
    this._emit("state", { state: this.state });
    if (!this._alive(gen, run)) return;
    this._schedule();
  }

  replay() {
    if (this.state === "loading") { this._pendingPlay = true; return; }
    if (!this.img || ["destroyed", "error"].includes(this.state)) return;
    this._cancelTick();
    const gen = this._gen, run = ++this._run;                           // a new playback run
    this.elapsed = 0; this.frame = -1; this._completedRun = false;
    this.state = "ready";
    this._render(0);
    if (!this._alive(gen, run)) return;                                 // a frame listener took over
    this.play();
  }

  /** Stop and show frame 0. While loading: cancels the pending autoplay (the picture still appears, stopped). */
  stop() {
    if (this.state === "loading") { this._pendingPlay = false; this._afterLoad = "stopped"; this._emit("state", { state: "loading", autoplay: false }); return; }
    if (!this.img || ["destroyed", "error"].includes(this.state)) return;
    this._cancelTick();
    const gen = this._gen, run = ++this._run;                           // ends the current run
    this.elapsed = 0; this._completedRun = false;
    this.state = "stopped";
    this._render(0);
    if (!this._alive(gen, run)) return;
    this._emit("state", { state: this.state });
  }

  /** Show frame i and pause (frame stepping). */
  seekFrame(i) {
    if (!this.drawDesc || !this.img || this.state === "destroyed") return;
    const gen = this._gen, run = this._run;
    if (this.state === "playing") {
      this.pause();                                                     // emits "state"
      if (!this._alive(gen, run) || !this.img) return;                  // a listener took over
    }
    const d = this.drawDesc;
    const n = d.frameCount;
    i = ((i % n) + n) % n;
    let t = 0;
    for (let k = 0; k < i; k++) t += d.durations[k];
    this.elapsed = t;
    this.state = "paused";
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
    const gen = this._gen, run = this._run;
    const dt = this._lastTs === null ? 0 : Math.max(0, Math.min(ts - this._lastTs, MAX_STEP_MS));
    this._lastTs = ts;
    this.elapsed += dt * this.opts.playbackRate;
    const d = this.drawDesc;
    if (!d.loop && this.elapsed >= d.totalMs) {
      this.elapsed = d.totalMs;
      this._render(this.frameAt(this.elapsed));
      if (!this._alive(gen, run) || this.state !== "playing") return;  // a frame listener took over
      return this._finish();
    }
    const f = this.frameAt(this.elapsed);
    if (f !== this.frame) this._render(f);
    if (!this._alive(gen, run)) return;
    this._schedule();
  }

  /**
   * End of a run. The run is marked complete BEFORE any listener runs, so a listener that calls
   * play() / _finish() again cannot produce a second completion. If a "state" listener starts a
   * newer run (replay, stop, setAction, destroy), the old run's "complete" is not delivered.
   */
  _finish() {
    this._cancelTick();
    if (this.state === "destroyed") return;
    const gen = this._gen, run = this._run;
    const first = !this._completedRun;
    this._completedRun = true;
    this.state = "complete";
    this._emit("state", { state: this.state });
    if (!first || !this._alive(gen, run)) return;
    this.completions++;
    const info = this.info();
    this._emit("complete", info);
    if (!this._alive(gen, run)) return;
    try { this.opts.onComplete?.(info); } catch (e) { console.error(e); }
  }

  /**
   * Reduce Motion (contract, Option A): no clock. Loops show frame 0; one-shots show their FINAL
   * frame (whatever holdLastFrame says — holdLastFrame only describes the animated ending) and
   * complete once per run.
   */
  _showStill() {
    this._cancelTick();
    const d = this.drawDesc;
    const gen = this._gen, run = this._run;
    if (d.loop) {
      this.elapsed = 0;
      this._render(0);
      if (!this._alive(gen, run)) return;
      this.state = "still";
      this._emit("state", { state: this.state });
    } else {
      this.elapsed = d.totalMs;
      this._render(Math.max(0, d.frameCount - 1));
      if (!this._alive(gen, run)) return;
      this._finish();
    }
  }

  _suspendChanged() {
    if (this.state === "destroyed") return;
    this._emit("visibility", { hidden: this._hidden, onscreen: this._onscreen, suspended: this.suspended });
    if (this.suspended) { this._cancelTick(); return; }
    this._lastTs = null;                     // do not count the time spent hidden / offscreen
    this._schedule();
  }

  _motionChanged() {
    if (!this.img || this.state === "destroyed") return;
    if (this.reducedMotion && this.state === "playing") this._showStill();
    else if (!this.reducedMotion && this.state === "still") this.replay();
  }

  // ---------------- drawing ----------------
  _measure() {
    if (this.state === "destroyed") return;
    const r = this.root.getBoundingClientRect();
    const dpr = Math.min(Math.max(1, window.devicePixelRatio || 1), Math.max(1, this.opts.maxPixelRatio || 1));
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
    if (!d || !img || this.state === "destroyed") return;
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
  /** Release everything this player holds. Other players (and their images) are not affected. */
  destroy() {
    if (this.state === "destroyed") return;
    this._gen++;                                                        // ignore loads still in flight
    this._run++;                                                        // and any continuation of the current run
    this._cancelTick();
    this._pendingPlay = false;
    this._releasePending();
    this._releasePreload();
    this._releaseCurrent();
    document.removeEventListener("visibilitychange", this._onVisibility);
    this._mq?.removeEventListener?.("change", this._onMotion);
    this._io?.disconnect(); this._ro?.disconnect();
    this.drawDesc = null;
    this.canvas.width = 0; this.canvas.height = 0;                     // frees the canvas memory (iOS)
    this.root.remove();
    this.state = "destroyed";
    livePlayers.delete(this);
    this._emit("destroy", {});
    this._listeners.clear();
  }
}

// ---------------------------------------------------------------------------------------------
/**
 * A group of players that belong to one screen (e.g. a story page with four characters).
 * destroy() destroys every player and then releases the cache's unused images.
 */
export class SpriteScene {
  constructor({ registry, cache = sharedSpriteCache, ...defaults } = {}) {
    if (!registry) throw new Error("SpriteScene needs a registry");
    this.registry = registry; this.cache = cache; this.defaults = defaults;
    this.players = new Set();
    this.destroyed = false;
  }
  add(host, opts = {}) {
    if (this.destroyed) throw new Error("scene destroyed");
    const p = new SpritePlayer(host, { registry: this.registry, cache: this.cache, ...this.defaults, ...opts });
    this.players.add(p);
    p.on("destroy", () => this.players.delete(p));
    return p;
  }
  /** Decoded memory (whole cache) and the canvas memory of this scene's players. */
  memory() {
    let canvasBytes = 0;
    for (const p of this.players) canvasBytes += p.canvasBytes();
    return { players: this.players.size, canvasBytes, decoded: this.cache.stats() };
  }
  /** Destroy all players, then release every unused cached image. Returns { released, after }. */
  destroy() {
    for (const p of [...this.players]) p.destroy();
    this.players.clear();
    this.destroyed = true;
    const released = this.cache.clearUnused();
    return { released, after: this.memory() };
  }
}

const STALE = Symbol("stale");
