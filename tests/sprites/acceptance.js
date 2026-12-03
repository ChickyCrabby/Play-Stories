// Play Stories – sprite acceptance checks on the real Three Little Bears pack (Phase 3.3E CP2-RB-1 R3).
//   matrix(): every one of the 33 actions resolves, loads without fallback and ends correctly,
//             with motion and with Reduce Motion (manual clock, no timers left behind)
//   frames(): every frame of every sprite sheet is drawn pixel-identical to its source cell at 1:1,
//             with nothing drawn outside the cell (no neighbouring-cell bleed)
// Run in a page with devicePixelRatio 1 (run_all.mjs does this). Returns [{suite, id, pass, detail}].
// Coverage is pinned: the suites fail unless exactly these many actions / frames were checked.
export const EXPECTED_ACTIONS = 33;   // per motion mode
export const EXPECTED_FRAMES = 248;   // every frame of every sprite sheet

function manualScheduler() {
  let id = 0; const q = new Map();
  return { request: cb => { q.set(++id, cb); return id; }, cancel: i => q.delete(i), pending: () => q.size,
    run(ts) { const l = [...q.values()]; q.clear(); l.forEach(cb => cb(ts)); } };
}
const tick = () => new Promise(r => setTimeout(r, 0));
function host(w, h) {
  const el = document.createElement("div");
  el.style.cssText = `width:${w}px;height:${h}px;position:relative`;
  document.body.append(el); return el;
}

export async function matrix(mod, reg) {
  const { SpritePlayer, SpriteImageCache } = mod;
  const out = [];
  const cache = new SpriteImageCache();
  const ids = Object.keys(reg.animations);
  for (const reduced of [false, true]) {
    const sch = manualScheduler();
    const p = new SpritePlayer(host(240, 240), { registry: reg, cache, scheduler: sch, reducedMotion: reduced,
      pauseWhenHidden: false, pauseWhenOffscreen: false });
    let completes = 0; p.on("complete", () => completes++);
    let checked = 0;
    for (const id of ids) {
      completes = 0;
      checked++;
      const d = reg.resolve(id);
      await p.setAction(id);
      let ts = 1000;
      const ticks = d.loop ? Math.ceil((d.totalMs * 2) / 50) : 400;
      for (let i = 0; i < ticks && sch.pending(); i++) { sch.run(ts); ts += 50; await tick(); }
      const n = d.frameCount || 1;
      const problems = [];
      if (p.usingFallback || p.state === "error") problems.push(`fallback/error ${p.lastError?.code || ""}`);
      if (d.type === "static" || n <= 1) {
        if (p.state !== "complete" || completes !== 1 || sch.pending()) problems.push(`static: ${p.state} completes=${completes}`);
      } else if (d.loop) {
        const want = reduced ? "still" : "playing";
        if (p.state !== want || completes !== 0) problems.push(`loop: ${p.state} completes=${completes}`);
        if (reduced && (p.frame !== 0 || sch.pending())) problems.push(`loop still frame ${p.frame}`);
      } else {
        const last = reduced || d.holdLastFrame ? n - 1 : 0;
        if (p.state !== "complete" || completes !== 1 || p.frame !== last || sch.pending()) problems.push(`one-shot: ${p.state} completes=${completes} frame=${p.frame} want ${last}`);
      }
      out.push({ suite: reduced ? "matrix-rm" : "matrix", id: `${id} (${d.type}${d.loop ? ", loop" : d.type === "sprite" ? `, one-shot hold=${d.holdLastFrame}` : ""})`,
        pass: problems.length === 0, detail: problems.join("; ") || `frames ${n}, ${d.totalMs} ms` });
    }
    out.push({ suite: reduced ? "matrix-rm" : "matrix", id: `coverage: exactly ${EXPECTED_ACTIONS} actions checked${reduced ? " with Reduce Motion" : ""}`,
      pass: checked === EXPECTED_ACTIONS, detail: `${checked} checked` });
    p.destroy();
  }
  const s = cache.stats();
  out.push({ suite: "matrix", id: `cache after ${2 * EXPECTED_ACTIONS} loads: geometry 0, refused 0, peak within budget, audit ok`,
    pass: s.geometry === 0 && s.refused === 0 && s.refusedAfterDecode === 0 && s.peakBytes <= s.maxBytes && cache.audit().ok,
    detail: JSON.stringify({ loads: s.loads, evicted: s.evicted, peakMiB: +(s.peakBytes / 1048576).toFixed(2), budgetMiB: +(s.maxBytes / 1048576).toFixed(2) }) });
  cache.clearUnused();
  return out;
}

export async function frames(mod, reg) {
  const { SpritePlayer, SpriteImageCache } = mod;
  const out = [];
  const PAD = 8;
  let total = 0, identical = 0, clean = 0;
  const bad = [];
  for (const id of Object.keys(reg.animations)) {
    const d = reg.resolve(id);
    if (d.type !== "sprite" || d.id !== id) continue;                  // static and alias drawn via their targets
    const cache = new SpriteImageCache();
    const W = d.frameWidth + 2 * PAD, H = d.frameHeight + 2 * PAD;
    const p = new SpritePlayer(host(W, H), { registry: reg, cache, reducedMotion: true, maxPixelRatio: 1,
      cellSize: 384, applyActionScale: false, pauseWhenHidden: false, pauseWhenOffscreen: false,
      anchorAt: [(PAD + d.anchorPx[0]) / W, (PAD + d.anchorPx[1]) / H] });
    await p.setAction(id, { autoplay: false });
    const src = document.createElement("canvas"); src.width = d.frameWidth; src.height = d.frameHeight;
    const sx = src.getContext("2d", { willReadFrequently: true });
    for (let f = 0; f < d.frameCount; f++) {
      p.seekFrame(f);
      total++;
      const g = p.geometry();
      const ctx = p.canvas.getContext("2d");
      const all = ctx.getImageData(0, 0, p.canvas.width, p.canvas.height).data;
      const x0 = Math.round(g.x), y0 = Math.round(g.y);
      sx.clearRect(0, 0, src.width, src.height);
      sx.drawImage(p.img, (f % d.columns) * d.frameWidth, Math.floor(f / d.columns) * d.frameHeight, d.frameWidth, d.frameHeight, 0, 0, d.frameWidth, d.frameHeight);
      const ref = sx.getImageData(0, 0, d.frameWidth, d.frameHeight).data;
      let diff = 0, outside = 0;
      for (let y = 0; y < p.canvas.height; y++) for (let x = 0; x < p.canvas.width; x++) {
        const i = (y * p.canvas.width + x) * 4;
        const inside = x >= x0 && x < x0 + d.frameWidth && y >= y0 && y < y0 + d.frameHeight;
        if (inside) {
          const j = ((y - y0) * d.frameWidth + (x - x0)) * 4;
          if (all[i] !== ref[j] || all[i + 1] !== ref[j + 1] || all[i + 2] !== ref[j + 2] || all[i + 3] !== ref[j + 3]) diff++;
        } else if (all[i + 3] !== 0) outside++;
      }
      if (diff === 0) identical++;
      if (outside === 0) clean++;
      if (diff || outside || p.canvas.width !== W || x0 !== PAD || y0 !== PAD) bad.push(`${id}#${f}: diff ${diff}, outside ${outside}, canvas ${p.canvas.width}, at ${x0},${y0}`);
    }
    p.destroy(); cache.clearUnused();
  }
  out.push({ suite: "frames", id: `pixel identity at 1:1 (${identical}/${total} frames)`, pass: total === EXPECTED_FRAMES && identical === total && bad.length === 0, detail: bad.slice(0, 5).join(" | ") || `${total} frames` });
  out.push({ suite: "frames", id: `no neighbouring-cell bleed (${clean}/${total} frames)`, pass: total === EXPECTED_FRAMES && clean === total, detail: `${total} frames` });
  out.push({ suite: "frames", id: `coverage: exactly ${EXPECTED_FRAMES} frames checked`, pass: total === EXPECTED_FRAMES, detail: `${total} checked` });
  return out;
}
