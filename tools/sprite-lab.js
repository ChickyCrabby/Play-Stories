// Play Stories – Sprite Lab (Phase 3.3). A grown-up / QA page for the sprite player.
// Open tools/sprite-lab.html over HTTP (local server or GitHub Pages). Not linked from the app.
// URL options: ?id=baby-bear-jump&bg=dark&overlay=1&scale=0&size=90&speed=1&motion=on&miss=sprite|static|both
import { SpriteRegistry, EXPECTED_3_2F } from "../js/sprites/sprite-registry.js";
import { SpritePlayer, sharedSpriteCache, spriteMemoryReport } from "../js/sprites/sprite-player.js";

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const t0 = performance.now();
const els = {
  stage: $("stage"), character: $("character"), action: $("action"), diag: $("diag"), log: $("log"),
  strip: $("strip"), review: $("review"), validation: $("validation"),
  bId: $("b-id"), bFrame: $("b-frame"), bState: $("b-state")
};

const logLines = [];
function log(msg) {
  const line = `${((performance.now() - t0) / 1000).toFixed(2).padStart(7)}s  ${msg}`;
  logLines.push(line);
  if (logLines.length > 200) logLines.shift();
  els.log.textContent = logLines.slice().reverse().join("\n");
}

const sim = { sprite: false, static: false };
let registry, player, allIds = [];

async function init() {
  try {
    registry = await SpriteRegistry.load(undefined, {
      urlTransform: (url, info) => ((sim.sprite && info.kind === "sprite") || (sim.static && info.kind === "static"))
        ? url.replace(/\.png(\?|$)/, ".simulated-missing.png$1") : url
    });
  } catch (e) {
    els.validation.textContent = `Could not load the sprite pack: ${e.message}`;
    els.validation.classList.add("bad");
    return;
  }
  const v = registry.validate(EXPECTED_3_2F);
  els.validation.textContent = `Registry: ${v.counts.total} IDs (${v.counts.sprite} sprite, ${v.counts.static} static, ${v.counts.alias} alias) · `
    + (v.ok ? "✓ valid" : `✗ ${v.errors.length} error(s): ${v.errors.join("; ")}`)
    + (v.warnings.length ? ` · ${v.warnings.length} warning(s): ${v.warnings.join("; ")}` : "");
  els.validation.classList.toggle("bad", !v.ok);
  allIds = registry.ids();

  // restore options from the address
  const miss = params.get("miss");
  sim.sprite = miss === "sprite" || miss === "both";
  sim.static = miss === "static" || miss === "both";
  $("miss-sprite").checked = sim.sprite; $("miss-static").checked = sim.static;
  if (params.get("bg")) $("bg").value = params.get("bg");
  $("overlay").checked = params.get("overlay") === "1";
  $("scale").checked = params.get("scale") !== "0";
  if (params.get("size")) $("size").value = params.get("size");
  if (params.get("speed")) $("speed").value = params.get("speed");
  if (params.get("motion")) $("motion").value = params.get("motion");
  applyBackground();
  $("size-out").textContent = `${$("size").value}%`;

  player = new SpritePlayer(els.stage, {
    registry,
    overlay: $("overlay").checked,
    applyActionScale: $("scale").checked,
    cellFraction: +$("size").value / 100,
    playbackRate: +$("speed").value,
    reducedMotion: motionOpt()
  });
  player.on("*", onEvent);
  window.spriteLab = { registry, player, cache: sharedSpriteCache, SpritePlayer, SpriteRegistry, log, sim, setSim };

  fillActions();
  const start = params.get("id");
  if (start && allIds.includes(start)) els.action.value = start;
  bind();
  await select(els.action.value);
  document.documentElement.dataset.labReady = "1";
}

function motionOpt() { const m = $("motion").value; return m === "on" ? true : m === "off" ? false : "auto"; }

function visibleIds() {
  const ch = els.character.value;
  return ch ? allIds.filter(id => registry.characterOf(id) === ch) : allIds;
}

function fillActions() {
  const keep = els.action.value;
  els.action.innerHTML = "";
  for (const id of visibleIds()) {
    const e = registry.animations[id];
    const o = document.createElement("option");
    o.value = id;
    o.textContent = `${String(e.number).padStart(2, "0")} ${id} · ${e.type}${e.type === "alias" ? ` → ${e.target}` : ""}`;
    els.action.append(o);
  }
  if (visibleIds().includes(keep)) els.action.value = keep;
}

async function select(id) {
  if (!id) return;
  const url = new URL(location.href);
  url.searchParams.set("id", id);
  history.replaceState(null, "", url);
  const info = await player.setAction(id);
  // keep the "next" action warm, as a story scene would
  const list = visibleIds();
  const next = list[(list.indexOf(id) + 1) % list.length];
  if (next && next !== id && player.state !== "destroyed") player.preload(next);
  update();
  return info;
}

function step(delta) {
  const list = visibleIds();
  const i = list.indexOf(els.action.value);
  const id = list[(i + delta + list.length) % list.length];
  els.action.value = id;
  return select(id);
}

function applyBackground() {
  const bg = $("bg").value;
  for (const el of [els.stage, els.strip]) {
    el.className = el.className.replace(/\bbg-\w+/g, "").trim() + ` bg-${bg}`;
  }
}

function setSim(kind, on) {
  sim[kind] = on;
  $(`miss-${kind}`).checked = on;
  return select(els.action.value);
}

function bind() {
  els.character.addEventListener("change", () => { fillActions(); select(els.action.value); });
  els.action.addEventListener("change", () => select(els.action.value));
  $("prev").onclick = () => step(-1);
  $("next").onclick = () => step(1);
  $("play").onclick = () => { player.state === "paused" ? player.resume() : player.play(); update(); };
  $("pause").onclick = () => { player.pause(); update(); };
  $("replay").onclick = () => { player.replay(); update(); };
  $("stop").onclick = () => { player.stop(); update(); };
  $("back").onclick = () => { player.step(-1); update(); };
  $("fwd").onclick = () => { player.step(1); update(); };
  $("speed").onchange = () => { player.setPlaybackRate(+$("speed").value); update(); };
  $("motion").onchange = () => { player.setOptions({ reducedMotion: motionOpt() }); log(`reduce motion: ${$("motion").value}`); update(); };
  $("bg").onchange = () => { applyBackground(); drawStrip(); };
  $("overlay").onchange = () => player.setOptions({ overlay: $("overlay").checked });
  $("scale").onchange = () => { player.setOptions({ applyActionScale: $("scale").checked }); update(); };
  $("size").oninput = () => { $("size-out").textContent = `${$("size").value}%`; player.setOptions({ cellFraction: +$("size").value / 100 }); };
  $("miss-sprite").onchange = e => setSim("sprite", e.target.checked);
  $("miss-static").onchange = e => setSim("static", e.target.checked);
  $("t-rapid").onclick = rapidTest;
  $("t-replay").onclick = replayTest;
  $("t-all").onclick = loadAllTest;
  $("clear-log").onclick = () => { logLines.length = 0; els.log.textContent = ""; };
  document.addEventListener("keydown", e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(e.target.tagName) && e.key === " ") return;   // let controls handle Space
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    const k = e.key;
    if (k === " ") { e.preventDefault(); player.state === "playing" ? player.pause() : (player.state === "paused" ? player.resume() : player.play()); }
    else if (k === "r" || k === "R") player.replay();
    else if (k === "s" || k === "S") player.stop();
    else if (k === "ArrowLeft") { e.preventDefault(); player.step(-1); }
    else if (k === "ArrowRight") { e.preventDefault(); player.step(1); }
    else if (k === "ArrowUp") { e.preventDefault(); step(-1); }
    else if (k === "ArrowDown") { e.preventDefault(); step(1); }
    else if (k === "o" || k === "O") { $("overlay").checked = !$("overlay").checked; player.setOptions({ overlay: $("overlay").checked }); }
    else if (k === "b" || k === "B") { const s = $("bg"); s.selectedIndex = (s.selectedIndex + 1) % s.options.length; applyBackground(); drawStrip(); }
    else return;
    update();
  });
}

function onEvent(type, d) {
  if (type === "frame") { updateBadges(); markStrip(); return; }
  if (type === "load") { drawStrip(); }
  const brief = {
    resolve: () => `resolve ${d.requestedId}${d.chain.length > 1 ? ` (alias → ${d.resolvedId})` : ""} · ${d.type}`,
    load: () => `loaded ${d.file}${d.usingFallback ? "  ⚠ FALLBACK (same-character static)" : ""}`,
    error: () => `load error [${d.stage}] ${d.file || d.url}: ${d.message}`,
    fallback: () => `using fallback ${d.file}`,
    failed: () => `✗ nothing could be shown for ${d.requestedId} — accessible error message displayed`,
    complete: () => `complete ✓ ${d.requestedId} (completions: ${d.completions})`,
    state: () => `state → ${d.state}`,
    visibility: () => d.suspended ? `clock paused (hidden=${d.hidden}, onscreen=${d.onscreen})` : "clock resumed (no time skipped)",
    preload: () => `preloaded next: ${d.id}`,
    "preload-skipped": () => `preload ${d.id} skipped (memory budget) — retried when memory is freed`,
    "preload-error": () => `preload failed: ${d.id} (${d.message})`
  }[type];
  if (brief) log(brief());
  update();
}

function updateBadges() {
  const i = player.info();
  els.bId.textContent = i.requestedId || "—";
  els.bFrame.textContent = `frame ${i.frame < 0 ? "–" : i.frame}/${i.frameCount ? i.frameCount - 1 : "–"}`;
  els.bState.textContent = i.state + (i.usingFallback ? " · fallback" : "");
  els.bState.className = "badge" + (i.state === "error" ? " err" : i.usingFallback ? " warn" : "");
}

function update() {
  if (!player) return;
  updateBadges();
  const i = player.info();
  const s = sharedSpriteCache.stats();
  const rows = [
    ["requested", i.requestedId],
    ["resolved", `${i.resolvedId ?? "—"}${i.chain.length > 1 ? `  (alias: ${i.chain.join(" → ")})` : ""}`],
    ["type", `${i.type ?? "—"}${i.usingFallback ? " (static fallback)" : ""}`],
    ["file", i.drawnFile ?? "—"],
    ["state", `${i.state}${i.suspended ? " · clock paused" : ""}${i.reducedMotion ? " · reduced motion" : ""}`],
    ["frame", `${i.frame < 0 ? "–" : i.frame} of 0–${Math.max(0, i.frameCount - 1)}${i.frame >= 0 && i.durations[i.frame] ? ` · ${i.durations[i.frame]} ms` : ""}`],
    ["durations", i.durations.length ? `${i.durations.join(", ")} (total ${i.totalMs} ms)` : "—"],
    ["elapsed", `${i.elapsed} ms · speed ${player.opts.playbackRate}×`],
    ["loop / hold", `${i.loop} / ${i.holdLastFrame}`],
    ["anchorPx", i.anchorPx ? i.anchorPx.join(", ") : "—"],
    ["scale", i.scale == null ? (i.scaleNeedsReview ? "— · ⚠ needs scene review" : "—") : `${i.scale}${player.opts.applyActionScale ? "" : " (not applied)"} · ${i.scaleSource}${i.scaleNeedsReview ? " · ⚠ needs scene review" : ""}`],
    ["completions", String(i.completions)],
    ["load error", i.error ? `[${i.error.stage}] ${i.error.message}` : "none"],
    ["QA status", `${i.qaStatus ?? "—"} · productionApproved: ${i.productionApproved}`],
    ["preloaded", i.preloadId ?? "—"],
    ["timer", i.timerActive ? "running" : "idle"],
    ["decoded images", `${(s.decodedBytes / 1048576).toFixed(1)} MB in ${s.ready} images (${s.inUse} in use) + ${(s.reservedBytes / 1048576).toFixed(1)} MB loading · budget ${(s.maxBytes / 1048576).toFixed(1)} MB · peak ${(s.peakBytes / 1048576).toFixed(1)} MB`],
    ["canvas memory", `${(spriteMemoryReport().canvasBytes / 1048576).toFixed(2)} MB (${i.canvas.join("×")} px, separate from the budget)`],
    ["cache counters", `loads ${s.loads}, hits ${s.hits}, cancelled ${s.aborted}, evicted ${s.evicted}, refused ${s.refused}, preloads skipped ${s.skipped}`]
  ];
  els.diag.innerHTML = "";
  for (const [k, v] of rows) {
    const dt = document.createElement("dt"); dt.textContent = k;
    const dd = document.createElement("dd"); dd.textContent = v;
    els.diag.append(dt, dd);
  }
  const notes = [];
  if (i.scaleNeedsReview) notes.push(`⚠ Scale ${String(i.scaleSource || "").startsWith("default") ? "is a 1.0 placeholder (suggestedScale is null)" : "is provisional"} — needs scene review.`);
  if (i.sceneReview) notes.push(`⚠ ${i.sceneReview}`);
  if (i.usingFallback) notes.push("⚠ The animation could not load; the same character's static picture is shown.");
  els.review.textContent = notes.join(" ");
  els.review.hidden = !notes.length;
}

// ---------- frame strip ----------
let stripFor = null;
function drawStrip() {
  const d = player.drawDesc, img = player.img;
  els.strip.innerHTML = "";
  stripFor = d ? d.url : null;
  if (!d || !img) return;
  const dpr = Math.max(1, devicePixelRatio || 1);
  for (let i = 0; i < d.frameCount; i++) {
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("aria-label", `Show frame ${i}`);
    const c = document.createElement("canvas");
    const px = Math.round(96 * dpr);
    c.width = px; c.height = px;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    const col = i % d.columns, row = Math.floor(i / d.columns);
    ctx.drawImage(img, col * d.frameWidth, row * d.frameHeight, d.frameWidth, d.frameHeight, 0, 0, px, px);
    const s = document.createElement("span");
    s.textContent = `${i}${d.durations[i] ? ` · ${d.durations[i]}` : ""}`;
    b.append(c, s);
    b.onclick = () => { player.seekFrame(i); update(); };
    els.strip.append(b);
  }
  markStrip();
}
function markStrip() {
  [...els.strip.children].forEach((b, i) => b.setAttribute("aria-current", String(i === player.frame)));
}

// ---------- built-in stress tests ----------
const wait = ms => new Promise(r => setTimeout(r, ms));

async function rapidTest() {
  const before = sharedSpriteCache.stats();
  let loads = 0;
  const off = player.on("load", () => loads++);
  let last;
  const all = [];
  for (let k = 0; k < 50; k++) {
    last = allIds[(Math.random() * allIds.length) | 0];
    all.push(player.setAction(last));
  }
  await Promise.all(all);
  off();
  const i = player.info(), s = sharedSpriteCache.stats();
  const ok = i.requestedId === last && loads === 1 && s.inUse <= 2 && s.loading === 0;
  els.action.value = visibleIds().includes(last) ? last : els.action.value;
  log(`${ok ? "PASS" : "FAIL"} rapid switch ×50: last=${last}, showing=${i.requestedId}, pictures shown=${loads} (expect 1), `
    + `images in use=${s.inUse} (≤2), still loading=${s.loading}, cancelled loads=${s.aborted - before.aborted}, cache ${(s.bytes / 1048576).toFixed(1)} MB`);
  update();
  return { ok, last, showing: i.requestedId, loads, stats: s };
}

async function replayTest() {
  const i0 = player.info();
  const before = i0.completions;
  for (let k = 0; k < 20; k++) { player.replay(); await wait(20); }
  const oneShot = i0.loop === false;
  if (oneShot) await wait((i0.totalMs || 0) / player.opts.playbackRate + 400);
  const i = player.info();
  const got = i.completions - before;
  const expect = !oneShot ? 0 : i0.type === "static" ? 20 : 1;
  // one-shots and statics must end with no timer; loops must still be running (exactly one timer)
  const timerOk = oneShot ? !i.timerActive : (i.reducedMotion ? !i.timerActive : i.timerActive);
  const ok = got === expect && timerOk;
  log(`${ok ? "PASS" : "FAIL"} replay ×20 on ${i.requestedId}: completions +${got} (expect ${expect}), timer ${i.timerActive ? "running" : "stopped"}`
    + ` (expect ${oneShot || i.reducedMotion ? "stopped" : "running"}), state=${i.state}`);
  update();
  return { ok, got, expect };
}

async function loadAllTest() {
  const keep = els.action.value;
  const res = [];
  for (const id of allIds) {
    const i = await player.setAction(id, { autoplay: false });
    res.push({ id, state: i.state, fallback: i.usingFallback, type: i.type, error: i.error?.message || null });
  }
  const shown = res.filter(r => r.state !== "error").length;
  const fb = res.filter(r => r.fallback).map(r => r.id);
  log(`load all: ${shown}/${res.length} shown, ${fb.length} via fallback${fb.length ? ` (${fb.join(", ")})` : ""}, `
    + `${res.length - shown} error(s); cache ${(sharedSpriteCache.bytes() / 1048576).toFixed(1)} MB (budget ${(sharedSpriteCache.maxBytes / 1048576).toFixed(1)} MB)`);
  els.action.value = keep;
  await select(keep);
  return res;
}

init();
