// Play Stories – Sprite Scene Lab (Phase 3.3D). Four players at once on one shared cache:
// simultaneous playback, switching, preloading, budget enforcement, destroy one / destroy scene.
// URL options: ?bg=dark&budget=10616832&overlay=1&actions=papa-bear-waving,mama-bear-eating,baby-bear-jump,goldilocks-repair
import { SpriteRegistry, EXPECTED_3_2F } from "../js/sprites/sprite-registry.js";
import { SpriteScene, sharedSpriteCache, spriteMemoryReport } from "../js/sprites/sprite-player.js";

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const CHARS = [
  ["papa-bear", "Papa Bear · 熊爸爸"], ["mama-bear", "Mama Bear · 熊妈妈"],
  ["baby-bear", "Baby Bear · 熊宝宝"], ["goldilocks", "Goldilocks · 金发姑娘"]
];
const cache = sharedSpriteCache;
const t0 = performance.now();
const lines = [];
const log = m => { lines.push(`${((performance.now() - t0) / 1000).toFixed(2).padStart(7)}s  ${m}`); if (lines.length > 300) lines.shift(); $("log").textContent = lines.slice().reverse().join("\n"); };
const MB = b => `${(b / 1048576).toFixed(2)} MB`;

let registry, scene = null;
const slots = [];   // { ch, card, host, select, status, player }

async function init() {
  registry = await SpriteRegistry.load();
  const v = registry.validate(EXPECTED_3_2F);
  log(`registry: ${v.counts.total} IDs ${v.ok ? "✓ valid" : "✗ " + v.errors.join("; ")}`);
  if (params.get("bg")) $("bg").value = params.get("bg");
  if (params.get("budget")) { const o = [...$("budget").options].find(x => x.value === params.get("budget")); if (o) $("budget").value = o.value; }
  $("overlay").checked = params.get("overlay") === "1";
  applyBg();
  cache.maxBytes = +$("budget").value;
  const start = (params.get("actions") || "").split(",").filter(Boolean);
  for (const [ch, name] of CHARS) {
    const ids = registry.ids().filter(id => registry.characterOf(id) === ch);
    const card = document.createElement("section");
    card.className = "card";
    card.setAttribute("aria-label", name);
    card.innerHTML = `<h2>${name}</h2><div class="stage"></div>
      <select aria-label="${name} action">${ids.map(id => `<option value="${id}">${String(registry.animations[id].number).padStart(2, "0")} ${id.slice(ch.length + 1)}${registry.animations[id].type !== "sprite" ? ` (${registry.animations[id].type})` : ""}</option>`).join("")}</select>
      <div class="row"><button data-a="play" aria-label="Play ${name}">▶</button><button data-a="pause" aria-label="Pause ${name}">⏸</button>
      <button data-a="replay" aria-label="Replay ${name}">↻</button><button data-a="stop" aria-label="Stop ${name}">■</button></div>
      <div class="row"><button data-a="next" aria-label="Next action for ${name}">Next ▸</button><button data-a="destroy" class="danger" aria-label="Destroy ${name} player">Destroy</button>
      <button data-a="create" aria-label="Create ${name} player">Create</button></div>
      <div class="status" aria-live="off"></div>`;
    $("grid").append(card);
    const slot = { ch, ids, card, host: card.querySelector(".stage"), select: card.querySelector("select"), status: card.querySelector(".status"), player: null };
    const want = start.find(id => ids.includes(id));
    slot.select.value = want || ids.find(id => id.endsWith("-waving")) || ids[0];
    slots.push(slot);
    slot.select.addEventListener("change", () => slot.player?.setAction(slot.select.value));
    card.querySelectorAll("button").forEach(b => b.addEventListener("click", () => act(slot, b.dataset.a)));
  }
  bind();
  createScene();
  await Promise.all(slots.map(s => s.ready));
  document.documentElement.dataset.labReady = "1";
  setInterval(renderMem, 500);
}

function applyBg() { document.body.className = `bg-${$("bg").value}`; }

function createScene() {
  if (scene && !scene.destroyed) return;
  scene = new SpriteScene({ registry, cache, overlay: $("overlay").checked });
  for (const s of slots) createPlayer(s);
  log("scene created (4 players)");
  window.sceneLab.scene = scene;
}

function createPlayer(s) {
  if (s.player && s.player.state !== "destroyed") return s.ready;
  if (!scene || scene.destroyed) { scene = new SpriteScene({ registry, cache, overlay: $("overlay").checked }); window.sceneLab.scene = scene; }
  s.completions = 0;
  s.player = scene.add(s.host, { label: s.ch });
  s.player.on("*", (type, d) => onEvent(s, type, d));
  s.ready = s.player.setAction(s.select.value).then(() => status(s));
  return s.ready;
}

function onEvent(s, type, d) {
  if (type === "frame") return status(s);
  const msg = {
    load: () => `loaded ${d.file}${d.usingFallback ? " ⚠ static fallback" : ""}`,
    error: () => `load error [${d.stage}${d.code ? ", " + d.code : ""}] ${d.message}`,
    failed: () => "✗ nothing could be shown — error message displayed",
    complete: () => `complete ✓ ${d.requestedId}`,
    preload: () => `preloaded ${d.id}`,
    "preload-skipped": () => `preload ${d.id} skipped (memory budget) — will retry when memory is freed`,
    "preload-error": () => `preload failed ${d.id}: ${d.message}`,
    destroy: () => "player destroyed"
  }[type];
  if (msg) log(`${s.ch}: ${msg()}`);
  status(s);
}

function status(s) {
  const p = s.player;
  if (!p || p.state === "destroyed") { s.status.textContent = "destroyed"; s.status.className = "status"; return; }
  const i = p.info();
  s.status.className = "status" + (i.state === "error" ? " err" : "");
  s.status.textContent = `${i.requestedId ?? "—"}${i.chain.length > 1 ? " → " + i.resolvedId : ""} · ${i.state}${i.usingFallback ? " (fallback)" : ""}\n`
    + `frame ${i.frame}/${Math.max(0, i.frameCount - 1)} · done ×${i.completions}${i.preloadId ? " · next: " + i.preloadId : ""}${i.preloadDeferred ? " · next deferred: " + i.preloadDeferred : ""}\n`
    + `canvas ${i.canvas[0]}×${i.canvas[1]} = ${MB(i.canvasBytes)}${i.error ? " · " + (i.error.code || i.error.stage) : ""}`;
}

function nextId(s) { return s.ids[(s.ids.indexOf(s.select.value) + 1) % s.ids.length]; }

function act(s, a) {
  const p = s.player;
  if (a === "create") return createPlayer(s);
  if (!p || p.state === "destroyed") return;
  if (a === "destroy") { p.destroy(); s.player = null; status(s); return log(`${s.ch}: destroyed — other players keep playing`); }
  if (a === "next") { s.select.value = nextId(s); return p.setAction(s.select.value); }
  if (a === "play") p.state === "paused" ? p.resume() : p.play();
  else p[a]();
  status(s);
}

function live() { return slots.filter(s => s.player && s.player.state !== "destroyed"); }

function bind() {
  $("all-play").onclick = () => live().forEach(s => act(s, "play"));
  $("all-pause").onclick = () => live().forEach(s => act(s, "pause"));
  $("all-replay").onclick = () => live().forEach(s => act(s, "replay"));
  $("all-switch").onclick = () => live().forEach(s => { s.select.value = s.ids[(Math.random() * s.ids.length) | 0]; s.player.setAction(s.select.value); });
  $("all-preload").onclick = () => live().forEach(s => s.player.preload(nextId(s)));
  $("all-rapid").onclick = rapidAll;
  $("scene-destroy").onclick = () => {
    if (!scene || scene.destroyed) return;
    const before = cache.stats();
    const r = scene.destroy();
    slots.forEach(s => { s.player = null; status(s); });
    log(`scene destroyed: released ${MB(r.released)} of unused images; decoded now ${MB(r.after.decoded.decodedBytes)}, in use ${r.after.decoded.inUse}, canvas ${MB(spriteMemoryReport().canvasBytes)} (before: decoded ${MB(before.decodedBytes)}, in use ${before.inUse})`);
    renderMem();
  };
  $("scene-create").onclick = () => { createScene(); renderMem(); };
  $("bg").onchange = applyBg;
  $("budget").onchange = () => { cache.maxBytes = +$("budget").value; log(`budget set to ${MB(cache.maxBytes)} (applies to new loads)`); renderMem(); };
  $("overlay").onchange = () => live().forEach(s => s.player.setOptions({ overlay: $("overlay").checked }));
}

async function rapidAll() {
  const before = cache.stats();
  const loads = new Map(live().map(s => [s, 0]));
  const offs = live().map(s => s.player.on("load", () => loads.set(s, loads.get(s) + 1)));
  const all = [];
  const last = new Map();
  for (let k = 0; k < 20; k++) for (const s of live()) {
    const id = s.ids[(Math.random() * s.ids.length) | 0];
    last.set(s, id); all.push(s.player.setAction(id));
  }
  await Promise.all(all);
  offs.forEach(f => f());
  const st = cache.stats();
  let ok = st.loading === 0 && st.bytes <= st.maxBytes;
  for (const s of live()) {
    s.select.value = last.get(s);
    const good = s.player.info().requestedId === last.get(s) && loads.get(s) <= 1;
    ok = ok && good;
  }
  log(`${ok ? "PASS" : "FAIL"} rapid ×20 on ${live().length} players: each shows only its last action; decoded ${MB(st.bytes)} ≤ ${MB(st.maxBytes)}; `
    + `cancelled ${st.aborted - before.aborted}, refused ${st.refused - before.refused}, evicted ${st.evicted - before.evicted}`);
  renderMem();
  return { ok, stats: st };
}

function renderMem() {
  const m = spriteMemoryReport(cache), d = m.decoded;
  const pct = b => `${Math.min(100, (b / d.maxBytes) * 100).toFixed(1)}%`;
  const rows = [
    ["players", String(m.players)],
    ["budget", `${MB(d.maxBytes)} decoded (enforced; in-use images never evicted)`],
    ["decoded images", `${MB(d.decodedBytes)} in ${d.ready} images · in use ${MB(d.inUseBytes)} (${d.inUse} images) · unused ${MB(d.unusedBytes)}`],
    ["reserved (loading)", `${MB(d.reservedBytes)} in ${d.loading} loads`],
    ["peak decoded", MB(d.peakBytes)],
    ["canvas backing stores", `${MB(m.canvasBytes)} (separate from the budget; capped at 2× pixel ratio)`],
    ["counters", `loads ${d.loads} · hits ${d.hits} · cancelled ${d.aborted} · evicted ${d.evicted} · refused ${d.refused} · preloads skipped ${d.skipped} · waiting ${d.waiting}`]
  ];
  $("mem").innerHTML = "";
  for (const [k, v] of rows) { const dt = document.createElement("dt"); dt.textContent = k; const dd = document.createElement("dd"); dd.textContent = v; $("mem").append(dt, dd); }
  const dt = document.createElement("dt"); dt.textContent = "budget use";
  const dd = document.createElement("dd");
  dd.innerHTML = `<div class="meter" role="img" aria-label="in use ${pct(d.inUseBytes)}, unused ${pct(d.unusedBytes)}, loading ${pct(d.reservedBytes)}">
    <span style="width:${pct(d.inUseBytes)};background:#7BC47F"></span><span style="width:${pct(d.unusedBytes)};background:#C9C2E0"></span><span style="width:${pct(d.reservedBytes)};background:#F2C46D"></span></div>`;
  $("mem").append(dt, dd);
  slots.forEach(status);
}

window.sceneLab = { slots, cache, spriteMemoryReport, rapidAll, createScene, get registry() { return registry; }, scene: null, log };
init().catch(e => log(`init failed: ${e.message}`));
