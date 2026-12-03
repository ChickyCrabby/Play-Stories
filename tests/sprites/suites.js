// Play Stories – sprite player unit / behaviour suites (Phase 3.3E CP2-RB-1 R3).
// Persistent version of the R1 developer checks, plus shared-cache isolation and D100.
// Loaded by harness.html; run with `node tests/sprites/run_all.mjs`. Returns [{suite, id, pass, detail}].
// Test pictures are generated in the page (OffscreenCanvas → blob URLs); no files are written.
const MB = 1048576;
const out = [];
const rec = (suite, id, pass, detail = "") => out.push({ suite, id, pass: !!pass, detail: typeof detail === "string" ? detail : JSON.stringify(detail) });
const tickMs = () => new Promise(r => setTimeout(r, 0));
const settle = async (n = 6) => { for (let i = 0; i < n; i++) await tickMs(); };

async function pngURL(w, h, color = "#c84") {
  const c = new OffscreenCanvas(w, h); const x = c.getContext("2d");
  x.fillStyle = color; x.fillRect(0, 0, w, h);
  for (let i = 0; i < Math.min(8, Math.floor(w / 4)); i++) { x.fillStyle = `hsl(${i * 40},70%,50%)`; x.fillRect(i * (w / 8), 0, 2, h); }
  return URL.createObjectURL(await c.convertToBlob({ type: "image/png" }));
}
const corruptURL = () => URL.createObjectURL(new Blob([new Uint8Array([137, 80, 78, 71, 1, 2, 3, 4, 5])], { type: "image/png" }));

function manualScheduler() {
  let id = 0; const q = new Map();
  return { request: cb => { q.set(++id, cb); return id; }, cancel: i => q.delete(i), pending: () => q.size,
    run(ts) { const l = [...q.values()]; q.clear(); l.forEach(cb => cb(ts)); } };
}
async function drive(sch, p, maxTicks = 400, step = 50) {
  let ts = 1000;
  for (let i = 0; i < maxTicks && sch.pending(); i++) { sch.run(ts); ts += step; await tickMs(); }
}

export async function run(mod, realReg) {
  const { SpriteImageCache, SpritePlayer, SpriteScene } = mod;
  const isNew = typeof mod.SpriteGeometryError === "function";

  // ---------- assets made in-page ----------
  const SHEET = { columns: 4, rows: 2, frameWidth: 32, frameHeight: 32 };         // small valid sheet 128×64
  const urls = {
    sheet: await pngURL(128, 64, "#48c"), sheet2: await pngURL(128, 64, "#4c8"),
    badSheet: await pngURL(100, 50), corrupt: corruptURL(),
    static384: await pngURL(384, 384, "#ccc"), static1024: await pngURL(1024, 1024, "#aaa"),
    static2048: await pngURL(2048, 2048), s768: [], fb: await pngURL(384, 384, "#eee")
  };
  for (let i = 0; i < 5; i++) urls.s768.push(await pngURL(768, 768, `hsl(${i * 60},60%,60%)`));
  const sprite = (id, url, o = {}) => ({ type: "sprite", id, requestedId: id, character: "test", file: id + ".png", url, ...SHEET,
    frameCount: 8, durations: Array(8).fill(100), loop: false, holdLastFrame: true, anchorPx: [16, 30], scale: 1,
    fallback: { type: "static", file: "fb.png", url: urls.fb, anchorPx: [192, 366], scale: 1, durations: [], frameCount: 1, columns: 1, rows: 1 }, ...o });
  const staticD = (url, o = {}) => ({ type: "static", character: "test", file: "s.png", url, anchorPx: null, scale: 1, durations: [], frameCount: 1, columns: 1, rows: 1, ...o });
  const fakeReg = descs => ({ resolve(id) { if (!descs[id]) throw new Error("unknown " + id); return { ...descs[id], requestedId: id }; } });
  const host = () => { const h = document.createElement("div"); h.style.cssText = "width:200px;height:200px"; document.body.append(h); return h; };
  const audit = c => (c.audit ? c.audit() : { ok: null, problems: ["no audit()"] });
  const sheetBytes = 128 * 64 * 4, s768 = 768 * 768 * 4;

  // ================= CR01 / QA01 — geometry first, then post-decode budget =================
  {
    const c = new SpriteImageCache(64 * MB);
    const h = c.acquire(urls.badSheet, { bytes: sheetBytes, expect: { width: 128, height: 64 } });
    let err; try { await h.promise; } catch (e) { err = e; }
    const s = c.stats();
    rec("cache", "G1 malformed sheet → geometry error", err?.code === "geometry" && s.geometry === 1 && s.refusedAfterDecode === 0 && s.entries === 0 && s.bytes === 0 && audit(c).ok,
      { code: err?.code, geometry: s.geometry, rad: s.refusedAfterDecode, entries: s.entries, bytes: s.bytes });
    h.release();
  }
  {
    const c = new SpriteImageCache(64 * MB);
    const h = c.acquire(urls.corrupt, { bytes: sheetBytes, expect: { width: 128, height: 64 } });
    let err; try { await h.promise; } catch (e) { err = e; }
    const s = c.stats();
    rec("cache", "G2 corrupt bytes → load/decode failure, not geometry/budget", !!err && err.code !== "geometry" && err.code !== "budget" && s.failed === 1 && (s.geometry ?? 0) === 0 && s.entries === 0,
      { msg: err?.message, failed: s.failed, geometry: s.geometry });
  }
  {
    const c = new SpriteImageCache(2 * MB);                       // valid 1024² static (4 MiB) reserved as 0.56 MiB
    const h = c.acquire(urls.static1024, { bytes: 384 * 384 * 4, expect: { maxWidth: 1536, maxHeight: 1536 } });
    let err; try { await h.promise; } catch (e) { err = e; }
    const s = c.stats();
    rec("cache", "B1 valid over-budget static → SpriteBudgetError after decode", err?.code === "budget" && err?.name === "SpriteBudgetError" && s.refusedAfterDecode === 1 && (s.geometry ?? 0) === 0 && s.entries === 0 && s.bytes === 0 && audit(c).ok,
      { code: err?.code, rad: s.refusedAfterDecode, geometry: s.geometry, bytes: s.bytes, inUse: s.inUseBytes });
    h.release();
  }
  {
    const c = new SpriteImageCache(2 * MB);                       // malformed AND over budget → geometry wins
    const h = c.acquire(urls.static2048, { bytes: 384 * 384 * 4, expect: { maxWidth: 1536, maxHeight: 1536 } });
    let err; try { await h.promise; } catch (e) { err = e; }
    const s = c.stats();
    rec("cache", "B2 malformed + over budget → geometry path only", err?.code === "geometry" && s.geometry === 1 && s.refusedAfterDecode === 0 && s.entries === 0,
      { code: err?.code, geometry: s.geometry, rad: s.refusedAfterDecode });
  }
  {
    const c = new SpriteImageCache(5 * MB);                       // 4 concurrent valid 768² statics, 2 fit
    const hs = urls.s768.slice(0, 4).map(u => c.acquire(u, { bytes: 384 * 384 * 4, expect: { maxWidth: 1536, maxHeight: 1536 } }));
    const r = await Promise.allSettled(hs.map(h => h.promise));
    const ok = r.filter(x => x.status === "fulfilled").length, budget = r.filter(x => x.reason?.code === "budget").length;
    const s = c.stats();
    rec("cache", "C1 concurrent admissions: 2 loaded, 2 refused after decode, accounting balanced", ok === 2 && budget === 2 && s.refusedAfterDecode === 2 && s.bytes === 2 * s768 && s.entries === 2 && s.inUseBytes <= c.maxBytes && audit(c).ok,
      { ok, budget, rad: s.refusedAfterDecode, bytesMiB: s.bytes / MB, entries: s.entries, audit: audit(c) });
    hs.forEach(h => h.release());
    const s2 = c.stats();
    rec("cache", "C2 released → retained (not leaked), refs 0", s2.refs === 0 && s2.retained === 2 && s2.retainedBytes === 2 * s768, { refs: s2.refs, retained: s2.retained, retainedBytes: s2.retainedBytes });
    const freed = c.clearUnused(); const s3 = c.stats();
    rec("cache", "C3 explicit cleanup → 0 entries / bytes", freed === 2 * s768 && s3.entries === 0 && s3.bytes === 0, { freed, entries: s3.entries });
  }
  {
    const c = new SpriteImageCache(5.1 * MB);                     // eviction: unused only, never in use (headroom so the 4th is admitted, then refused after decode)
    const ex = { bytes: 384 * 384 * 4, expect: { maxWidth: 1536, maxHeight: 1536 } };
    const a = c.acquire(urls.s768[0], ex); await a.promise; a.release();                     // retained
    const b = c.acquire(urls.s768[1], ex); await b.promise;                                  // in use
    const cc = c.acquire(urls.s768[2], ex); let e1; try { await cc.promise; } catch (e) { e1 = e; }
    const s = c.stats();
    rec("cache", "E1 reconcile evicts the unused entry, keeps the in-use one", !e1 && s.evicted === 1 && !c.entries.has(urls.s768[0]) && c.entries.get(urls.s768[1])?.state === "ready" && s.inUse === 2 && audit(c).ok,
      { err: e1?.message, evicted: s.evicted, inUse: s.inUse });
    const d = c.acquire(urls.s768[3], ex); let e2; try { await d.promise; } catch (e) { e2 = e; }
    const s2 = c.stats();
    rec("cache", "E2 nothing evictable → refused after decode, in-use entries intact", e2?.code === "budget" && s2.refusedAfterDecode === 1 && s2.inUse === 2 && c.entries.get(urls.s768[1])?.state === "ready" && c.entries.get(urls.s768[2])?.state === "ready" && audit(c).ok,
      { code: e2?.code, rad: s2.refusedAfterDecode, inUse: s2.inUse });
    [b, cc, d].forEach(h => h.release());
  }

  // ================= CR02 — commit before notify; failed entries removed first =================
  {
    const c = new SpriteImageCache(64 * MB);
    const h1 = c.acquire(urls.sheet, { bytes: 1, expect: { width: 128, height: 64 } });     // estimate deliberately wrong
    const h2 = c.acquire(urls.sheet, { bytes: 1, expect: { width: 128, height: 64 } });     // joins while loading
    const seen = [];
    const look = () => { const e = c.entries.get(urls.sheet); seen.push({ state: e?.state, bytes: e?.bytes, audit: audit(c).ok }); };
    await Promise.all([h1.promise.then(look), h2.promise.then(look)]);
    rec("cache", "N1 waiters see ready entry with real bytes and balanced accounting", seen.length === 2 && seen.every(x => x.state === "ready" && x.bytes === sheetBytes && x.audit), seen);
    h1.release(); h2.release();
  }
  {
    const c = new SpriteImageCache(64 * MB);
    let inCallback = null, sync = true;
    const h = c.acquire(urls.badSheet, { bytes: sheetBytes, expect: { width: 128, height: 64 } });
    c.onRoom(() => { inCallback = { entries: c.entries.size, bytes: c.bytes(), sync, audit: audit(c).ok }; });
    try { await h.promise; } catch {}
    sync = false; await settle(2);
    rec("cache", "N2 failure: entry removed + bytes released before notification (microtask)", inCallback && inCallback.entries === 0 && inCallback.bytes === 0 && inCallback.audit, inCallback);
  }
  {
    const c = new SpriteImageCache(2 * MB);
    let inCallback = null;
    const h = c.acquire(urls.static1024, { bytes: 384 * 384 * 4, expect: { maxWidth: 1536, maxHeight: 1536 } });
    c.onRoom(() => { inCallback = { entries: c.entries.size, bytes: c.bytes() }; });
    try { await h.promise; } catch {}
    await settle(2);
    rec("cache", "N3 refusal after decode: entry removed + bytes released before notification", inCallback && inCallback.entries === 0 && inCallback.bytes === 0, inCallback);
  }

  // ================= player fallback + cleanup (QA01) =================
  {
    const c = new SpriteImageCache(64 * MB);
    const reg = fakeReg({ bad: sprite("bad", urls.badSheet) });
    const p = new SpritePlayer(host(), { registry: reg, cache: c, reducedMotion: false });
    await p.setAction("bad");
    const i = p.info();
    rec("player", "F1 malformed sheet → static fallback, error code geometry", i.usingFallback && i.state !== "error" && p.lastError?.code === "geometry",
      { usingFallback: i.usingFallback, state: i.state, code: p.lastError?.code });
    p.destroy();
    const s = c.stats();
    rec("player", "F2 destroy → refs 0; fallback retained only", s.refs === 0 && s.retained === 1 && audit(c).ok, { refs: s.refs, retained: s.retained });
  }
  {
    const c = new SpriteImageCache(2 * MB);
    const reg = fakeReg({ big: staticD(urls.static1024, { fallback: { ...staticD(urls.fb) } }) });
    const p = new SpritePlayer(host(), { registry: reg, cache: c, reducedMotion: false });
    await p.setAction("big");
    const i = p.info();
    rec("player", "F3 valid static over budget after decode → fallback, code budget", i.usingFallback && p.lastError?.code === "budget" && c.stats().refusedAfterDecode === 1,
      { usingFallback: i.usingFallback, code: p.lastError?.code, rad: c.stats().refusedAfterDecode });
    p.destroy();
  }
  {
    const c = new SpriteImageCache(64 * MB);
    const reg = fakeReg({ bad: sprite("bad", urls.badSheet, { fallback: staticD(urls.corrupt) }) });
    const p = new SpritePlayer(host(), { registry: reg, cache: c });
    await p.setAction("bad");
    rec("player", "F4 sheet + fallback both fail → accessible error, nothing held", p.state === "error" && !p.errorEl.hidden && c.stats().refs === 0 && c.stats().entries === 0,
      { state: p.state, refs: c.stats().refs, entries: c.stats().entries });
    p.destroy();
  }

  // ================= preload uses the same geometry validation =================
  {
    const c = new SpriteImageCache(64 * MB);
    const reg = fakeReg({ a: sprite("a", urls.sheet), badpre: sprite("badpre", urls.badSheet) });
    const p = new SpritePlayer(host(), { registry: reg, cache: c, reducedMotion: true });
    await p.setAction("a");
    const ev = []; p.on("*", (t, d) => { if (t.startsWith("preload")) ev.push([t, d.code ?? null]); });
    const before = c.stats();
    p.preload("badpre");
    const during = c.stats();
    await settle(8);
    const s = c.stats();
    rec("preload", "P1 malformed preload → preload-error code geometry, never success", ev.length === 1 && ev[0][0] === "preload-error" && ev[0][1] === "geometry" && !ev.some(x => x[0] === "preload"), ev);
    rec("preload", "P2 malformed preload releases entry, reserved bytes and handle", during.reservedBytes === sheetBytes && !c.entries.has(urls.badSheet) && s.bytes === before.bytes && s.refs === before.refs && s.geometry === 1 && (s.refusedAfterDecode ?? 0) === 0 && p._preloadId === null && p._preloadHandle === null && audit(c).ok,
      { reservedDuring: during.reservedBytes, bytes: [before.bytes, s.bytes], refs: [before.refs, s.refs], geometry: s.geometry, preloadId: p._preloadId });
    p.destroy();
  }
  {
    const c = new SpriteImageCache(64 * MB);
    const reg = fakeReg({ a: sprite("a", urls.sheet), good: sprite("good", urls.sheet2) });
    const p = new SpritePlayer(host(), { registry: reg, cache: c, reducedMotion: true });
    await p.setAction("a");
    const ev = []; p.on("*", t => { if (t.startsWith("preload")) ev.push(t); });
    p.preload("good"); await settle(8);
    const s = c.stats();
    rec("preload", "P3 valid preload → success, held once, then reused by setAction", ev.join() === "preload" && s.refs === 2 && c.entries.get(urls.sheet2)?.state === "ready", { ev, refs: s.refs });
    const hits = c.stats().hits; await p.setAction("good");
    rec("preload", "P4 setAction reuses the preloaded image (cache hit, no second load)", c.stats().hits === hits + 1 && c.stats().loads === 2 && !p.usingFallback && c.stats().refs === 1, { hits: c.stats().hits, loads: c.stats().loads, refs: c.stats().refs });
    p.destroy();
  }
  {
    const c = new SpriteImageCache(64 * MB);                     // URL already cached under a static bound, then preloaded as a sheet
    const other = c.acquire(urls.badSheet, { bytes: 384 * 384 * 4, expect: { maxWidth: 1536, maxHeight: 1536 } }); await other.promise;
    const reg = fakeReg({ a: sprite("a", urls.sheet), badpre: sprite("badpre", urls.badSheet) });
    const p = new SpritePlayer(host(), { registry: reg, cache: c, reducedMotion: true });
    await p.setAction("a");
    const ev = []; p.on("*", (t, d) => { if (t.startsWith("preload")) ev.push([t, d.code ?? null]); });
    p.preload("badpre"); await settle(8);
    const s = c.stats();
    rec("preload", "P5 cached URL with wrong geometry for this sheet → geometry error, handle released, other holder intact", ev.length === 1 && ev[0][1] === "geometry" && c.entries.get(urls.badSheet)?.refs === 1 && p._preloadHandle === null && audit(c).ok,
      { ev, refsOnEntry: c.entries.get(urls.badSheet)?.refs });
    p.destroy(); other.release();
  }

  // ================= QA02 — end states / Reduce Motion Option A =================
  for (const hold of [true, false]) {
    const c = new SpriteImageCache(64 * MB), sch = manualScheduler();
    const reg = fakeReg({ one: sprite("one", urls.sheet, { holdLastFrame: hold }), lp: sprite("lp", urls.sheet, { loop: true }) });
    const p = new SpritePlayer(host(), { registry: reg, cache: c, scheduler: sch, reducedMotion: false, pauseWhenOffscreen: false, pauseWhenHidden: false });
    let completes = 0; p.on("complete", () => completes++);
    await p.setAction("one"); await drive(sch, p);
    rec("endstate", `M1 motion one-shot hold=${hold}: frame ${hold ? 7 : 0}, complete once`, p.frame === (hold ? 7 : 0) && p.state === "complete" && completes === 1, { frame: p.frame, state: p.state, completes });
    p.setOptions({ reducedMotion: true });
    p.replay();
    rec("endstate", `R1 RM one-shot hold=${hold}: final frame 7, complete once per run`, p.frame === 7 && p.state === "complete" && completes === 2, { frame: p.frame, completes });
    for (let k = 0; k < 3; k++) p.replay();
    rec("endstate", `R2 RM replay ×3 hold=${hold}: one completion per run`, completes === 5 && p.frame === 7 && sch.pending() === 0, { completes, frame: p.frame, timers: sch.pending() });
    p.setOptions({ reducedMotion: false }); p.replay();
    p.setOptions({ reducedMotion: true });                    // live toggle while playing
    rec("endstate", `R3 live toggle on while playing hold=${hold}: final frame, single completion`, p.frame === 7 && p.state === "complete" && completes === 6 && sch.pending() === 0, { frame: p.frame, completes });
    await p.setAction("lp");
    rec("endstate", `R4 RM loop: frame 0, still, no completion, no timer`, p.frame === 0 && p.state === "still" && completes === 6 && sch.pending() === 0, { frame: p.frame, state: p.state });
    p.setOptions({ reducedMotion: false });
    rec("endstate", `R5 live toggle off on a loop: plays again`, p.state === "playing" && sch.pending() === 1, { state: p.state, timers: sch.pending() });
    p.destroy();
    rec("endstate", `R6 destroy: no timer, no refs`, sch.pending() === 0 || p._raf === null, { raf: p._raf });
  }
  {
    const c = new SpriteImageCache(64 * MB), sch = manualScheduler();
    const reg = fakeReg({ one: sprite("one", urls.sheet) });
    const p = new SpritePlayer(host(), { registry: reg, cache: c, scheduler: sch, reducedMotion: false, pauseWhenOffscreen: false, pauseWhenHidden: false });
    let completes = 0; p.on("complete", () => completes++);
    await p.setAction("one");
    for (let k = 0; k < 20; k++) p.replay();
    await drive(sch, p);
    rec("lifecycle", "L6 replay ×20 → exactly one completion", completes === 1 && p.state === "complete", { completes });
    p.destroy();
    p.play(); p.replay(); p.resume(); p.stop(); p.seekFrame(2); await p.setAction("one"); p.setOptions({ reducedMotion: true });
    rec("lifecycle", "L7 destroyed player cannot be revived", p.state === "destroyed" && p._raf === null && completes === 1 && c.stats().refs === 0, { state: p.state, refs: c.stats().refs });
  }

  // ================= QA03 / CR03 — listener re-entrancy =================
  const events = ["resolve", "load", "frame", "state", "complete", "fallback", "error", "failed"];
  const actions = ["destroy", "setAction", "replay", "stop"];
  for (const ev of events) for (const act of actions) {
    const c = new SpriteImageCache(64 * MB), sch = manualScheduler();
    const needFail = ev === "fallback" || ev === "error";
    const reg = fakeReg({
      a: needFail ? sprite("a", urls.badSheet) : sprite("a", urls.sheet),
      f: sprite("f", urls.badSheet, { fallback: staticD(urls.corrupt) }),
      other: sprite("other", urls.sheet2)
    });
    const p = new SpritePlayer(host(), { registry: reg, cache: c, scheduler: sch, reducedMotion: false, pauseWhenOffscreen: false, pauseWhenHidden: false });
    const log = []; let fired = false, destroyedAt = -1;
    const completeRuns = [];
    p.on("*", (t, d) => { log.push(t); if (t === "destroy") destroyedAt = log.length; });
    p.on("complete", () => completeRuns.push(`${p._gen}:${p._run ?? "?"}`));
    p.on(ev, () => {
      if (fired) return; fired = true;
      if (act === "destroy") p.destroy();
      else if (act === "setAction") p.setAction("other");
      else if (act === "replay") p.replay();
      else p.stop();
    });
    const start = ev === "failed" ? "f" : "a";
    await p.setAction(start); await settle(4); await drive(sch, p); await settle(4); await drive(sch, p);
    const problems = [];
    if (!fired) problems.push("event never fired");
    if (destroyedAt >= 0 && log.length > destroyedAt) problems.push(`events after destroy: ${log.slice(destroyedAt).join(",")}`);
    if (new Set(completeRuns).size !== completeRuns.length) problems.push(`duplicate completion ${completeRuns}`);
    if (p.state === "destroyed" && (p._raf !== null || sch.pending())) problems.push("timer after destroy");
    if (act === "destroy" && p.state !== "destroyed") problems.push("not destroyed");
    if (act === "stop" && fired && !["stopped", "error", "destroyed"].includes(p.state) && ev !== "failed") problems.push(`after stop state=${p.state}`);
    if (act === "stop" && p.state === "stopped" && sch.pending()) problems.push("timer after stop");
    if (act === "setAction" && fired && p.desc?.requestedId !== "other") problems.push(`final action ${p.desc?.requestedId}`);
    if (act === "setAction" && fired && p.state !== "complete") problems.push(`other not complete: ${p.state}`);
    if (act === "setAction" && fired && completeRuns.filter(x => x.startsWith(String(p._gen) + ":")).length !== 1) problems.push(`other completions ${completeRuns}`);
    if (act === "replay" && fired && !["complete", "error"].includes(p.state) && ev !== "failed") problems.push(`after replay state=${p.state}`);
    if (act === "replay" && fired && ev !== "failed" && ev !== "error" && completeRuns.length < 1) problems.push("replayed run never completed");
    p.destroy(); await settle(2);
    if (c.stats().refs !== 0) problems.push(`refs left ${c.stats().refs}`);
    rec("reentrancy", `${ev} × ${act}`, problems.length === 0, problems.join("; ") || "ok");
  }
  // seek × action (state emitted by pause inside seekFrame)
  for (const act of ["replay", "stop", "setAction", "destroy"]) {
    const c = new SpriteImageCache(64 * MB), sch = manualScheduler();
    const reg = fakeReg({ a: sprite("a", urls.sheet), other: sprite("other", urls.sheet2) });
    const p = new SpritePlayer(host(), { registry: reg, cache: c, scheduler: sch, reducedMotion: false, pauseWhenOffscreen: false, pauseWhenHidden: false });
    await p.setAction("a"); sch.run(1000); sch.run(1100);
    let fired = false, pending = null;
    p.on("state", d => { if (fired || d.state !== "paused") return; fired = true;
      if (act === "destroy") p.destroy(); else if (act === "setAction") pending = p.setAction("other"); else if (act === "replay") p.replay(); else p.stop(); });
    p.seekFrame(5);
    const problems = [];
    if (act === "replay" && !(p.state === "playing" && p.frame === 0 && p.elapsed === 0)) problems.push(`replay lost: ${p.state} f${p.frame} e${p.elapsed}`);
    if (act === "stop" && !(p.state === "stopped" && p.frame === 0 && sch.pending() === 0)) problems.push(`stop lost: ${p.state} f${p.frame}`);
    if (act === "setAction") { await pending; if (p.desc?.requestedId !== "other" || p.state !== "playing") problems.push(`setAction lost: ${p.desc?.requestedId} ${p.state}`); }
    if (act === "destroy" && !(p.state === "destroyed" && sch.pending() === 0)) problems.push(`destroy lost: ${p.state}`);
    p.destroy();
    rec("reentrancy", `seekFrame × ${act}`, problems.length === 0, problems.join("; ") || "ok");
  }

  // ================= shared-cache isolation =================
  {
    const c = new SpriteImageCache(64 * MB), sch = manualScheduler();
    const reg = fakeReg({ a: sprite("a", urls.sheet, { loop: true }) });
    const o = { registry: reg, cache: c, scheduler: sch, reducedMotion: false, pauseWhenOffscreen: false, pauseWhenHidden: false };
    const A = new SpritePlayer(host(), o), B = new SpritePlayer(host(), o);
    await A.setAction("a"); await B.setAction("a");
    const shared = c.stats();
    A.destroy();
    let frames = 0; B.on("frame", () => frames++);
    for (let t = 0; t < 6; t++) { sch.run(1000 + t * 120); await tickMs(); }
    const s = c.stats();
    rec("isolation", "S1 two players share one entry; destroying one keeps the other playing", shared.entries === 1 && shared.refs === 2 && s.refs === 1 && c.entries.get(urls.sheet)?.state === "ready" && B.state === "playing" && frames > 0 && audit(c).ok,
      { sharedRefs: shared.refs, refsAfter: s.refs, bState: B.state, frames });
    B.destroy();
  }
  {
    const c = new SpriteImageCache(64 * MB), sch = manualScheduler();
    const reg = fakeReg({ a: sprite("a", urls.badSheet, { columns: 1, rows: 1, frameWidth: 100, frameHeight: 50, frameCount: 1, durations: [100] }),
                          wrong: sprite("wrong", urls.badSheet) });   // same URL, sheet geometry that does not match
    const o = { registry: reg, cache: c, scheduler: sch, reducedMotion: false, pauseWhenOffscreen: false, pauseWhenHidden: false };
    const A = new SpritePlayer(host(), o), B = new SpritePlayer(host(), o);
    await A.setAction("a");
    const ev = []; B.on("*", (t, d) => { if (t.startsWith("preload")) ev.push([t, d.code ?? null]); });
    B.preload("wrong"); await settle(8);
    const e = c.entries.get(urls.badSheet);
    rec("isolation", "S2 another player's preload with mismatched geometry leaves the valid shared entry intact", ev.length === 1 && ev[0][0] === "preload-error" && ev[0][1] === "geometry" && e?.state === "ready" && e?.refs === 1 && !A.usingFallback && A.state !== "error" && B._preloadHandle === null && audit(c).ok,
      { ev, entryRefs: e?.refs, aState: A.state });
    A.destroy(); B.destroy();
  }
  {
    const c1 = new SpriteImageCache(64 * MB), c2 = new SpriteImageCache(64 * MB);
    const reg = fakeReg({ a: sprite("a", urls.sheet) });
    const A = new SpritePlayer(host(), { registry: reg, cache: c1, reducedMotion: true });
    await A.setAction("a");
    rec("isolation", "S3 separate caches keep separate accounting", c1.stats().refs === 1 && c2.stats().entries === 0 && c2.stats().bytes === 0, { c1: c1.stats().refs, c2: c2.stats().entries });
    A.destroy();
  }

  // ================= D100 — completion of a superseded run =================
  for (const act of ["none", "replay", "stop", "setAction", "destroy"]) {
    const c = new SpriteImageCache(64 * MB), sch = manualScheduler();
    const reg = fakeReg({ a: sprite("a", urls.sheet), other: sprite("other", urls.sheet2) });
    let onCompleteCalls = 0;
    const p = new SpritePlayer(host(), { registry: reg, cache: c, scheduler: sch, reducedMotion: false, pauseWhenOffscreen: false, pauseWhenHidden: false, onComplete: () => onCompleteCalls++ });
    const completes = []; let fired = false, pending = null, afterDestroy = 0, destroyed = false;
    p.on("*", t => { if (destroyed && t !== "destroy") afterDestroy++; if (t === "destroy") destroyed = true; });
    p.on("complete", () => completes.push(p.desc?.requestedId));
    p.on("state", d => {
      if (fired || d.state !== "complete" || act === "none") return; fired = true;
      if (act === "replay") p.replay(); else if (act === "stop") p.stop();
      else if (act === "setAction") pending = p.setAction("other"); else p.destroy();
    });
    await p.setAction("a"); await drive(sch, p); if (pending) { await pending; await drive(sch, p); }
    const exp = { none: ["a"], replay: ["a"], stop: [], setAction: ["other"], destroy: [] }[act];
    const okState = { none: "complete", replay: "complete", stop: "stopped", setAction: "complete", destroy: "destroyed" }[act];
    const pass = JSON.stringify(completes) === JSON.stringify(exp) && onCompleteCalls === exp.length && p.state === okState && afterDestroy === 0 && (act === "destroy" || p.completions === exp.length);
    rec("d100", `D100 final state listener → ${act}: superseded run's complete not delivered`, pass, { completes, onCompleteCalls, state: p.state, completions: p.completions });
    if (p.state !== "destroyed") p.destroy();
  }
  {
    const c = new SpriteImageCache(64 * MB);
    const reg = fakeReg({ a: sprite("a", urls.sheet) });
    const p = new SpritePlayer(host(), { registry: reg, cache: c, reducedMotion: true });
    let n = 0, fired = false; p.on("complete", () => n++);
    p.on("state", d => { if (!fired && d.state === "complete") { fired = true; p.stop(); } });
    await p.setAction("a");
    rec("d100", "D100 Reduce Motion: superseded still run reports no completion", n === 0 && p.state === "stopped" && p.frame === 0, { n, state: p.state, frame: p.frame });
    p.destroy();
  }

  // ================= CR04 / real assets =================
  if (realReg) {
    const c = new SpriteImageCache();
    const p = new SpritePlayer(host(), { registry: realReg, cache: c, reducedMotion: true });
    const ids = Object.keys(realReg.animations); let bad = [];
    for (const id of ids) { await p.setAction(id); if (p.state === "error" || p.usingFallback) bad.push(id); }
    const s = c.stats();
    rec("real", `RA1 all ${ids.length} real actions load without fallback; geometry 0; refused 0; peak ≤ budget`, bad.length === 0 && (s.geometry ?? 0) === 0 && (s.refusedAfterDecode ?? 0) === 0 && s.refused === 0 && s.peakBytes <= c.maxBytes,
      { n: ids.length, bad, peakMiB: +(s.peakBytes / MB).toFixed(2), budgetMiB: +(c.maxBytes / MB).toFixed(2), evicted: s.evicted });
    p.destroy(); c.clearUnused();
  }
  return out;
}
