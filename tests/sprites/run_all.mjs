// Play Stories – sprite test runner (Phase 3.3E CP2-RB-1 R3). Grown-up / CI only.
//   node tests/sprites/run_all.mjs [--baseline]
// Uses an existing Playwright + Chromium (nothing is installed). Writes tests/sprites/results/results.json.
// Status: PASS (exit 0) · FAIL (exit 1) · BLOCKED (exit 2) when any required Chromium suite could not run.
// WebKit / Safari and physical-device checks are optional here and are reported as NOT RUN.
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import * as scope from "./scope.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const BASELINE = process.argv.includes("--baseline");
const git = (...a) => execFileSync("git", a, { cwd: ROOT, encoding: "utf8" }).trim();

function loadPlaywright() {
  const tries = [path.join(ROOT, "package.json")];
  try { tries.push(path.join(execFileSync("npm", ["root", "-g"], { encoding: "utf8" }).trim(), "noop.js")); } catch {}
  for (const t of tries) { try { return createRequire(t)("playwright"); } catch {} }
  return null;
}

// ---- static server: the working tree, plus /__ref__/<sha>/<path> served from git (read-only) ----
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json",
  ".png": "image/png", ".css": "text/css", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json",
  ".mp3": "audio/mpeg", ".webp": "image/webp", ".jpg": "image/jpeg", ".woff2": "font/woff2" };
const server = http.createServer((q, r) => {
  const p = decodeURIComponent(new URL(q.url, "http://x").pathname);
  const send = (b, file) => { r.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream", "cache-control": "no-store" }); r.end(b); };
  const ref = p.match(/^\/__ref__\/([0-9a-f]{40})\/(.*)$/);
  if (ref) {
    const rel = ref[2].endsWith("/") || ref[2] === "" ? ref[2] + "index.html" : ref[2];
    try { return send(execFileSync("git", ["show", `${ref[1]}:${rel}`], { cwd: ROOT, maxBuffer: 64 << 20 }), rel); }
    catch { r.writeHead(404); return r.end(); }
  }
  const file = path.join(ROOT, p.endsWith("/") ? p + "index.html" : p);
  if (!file.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  fs.readFile(file, (e, b) => { if (e) { r.writeHead(404); return r.end(); } send(b, file); });
});

const results = [];
const add = rows => rows.forEach(x => results.push(x));
const meta = {
  started: new Date().toISOString(), head: git("rev-parse", "HEAD"),
  dirty: git("status", "--porcelain") !== "", node: process.version, browser: null
};

// 1. scope / protected / offline isolation (git only)
add(scope.run());

// 2. validators (existing tools)
for (const [id, args] of [["tools/validate.py", ["tools/validate.py"]], ["tools/build_offline.py --check", ["tools/build_offline.py", "--check"]]]) {
  try { const o = execFileSync("python3", args, { cwd: ROOT, encoding: "utf8" }); results.push({ suite: "validators", id, pass: true, detail: o.trim().split("\n").pop() }); }
  catch (e) { results.push({ suite: "validators", id, pass: false, detail: (e.stdout || e.message).toString().trim().split("\n").pop() }); }
}

// Chromium suites that must run for a PASS (a missing one makes the whole run BLOCKED)
const REQUIRED_CHROMIUM = ["suites", "matrix", "matrix-rm", "frames", "canvas", "story", "labs"];
let blockedWhy = null, browser = null;
const pw = loadPlaywright();
if (!pw) blockedWhy = "Playwright not found (nothing is installed by this script)";
else {
  try { browser = await pw.chromium.launch(); }
  catch (e) { blockedWhy = `Chromium could not be launched: ${String(e.message).split("\n")[0]}`; }
}
if (browser) try {
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  meta.browser = `chromium ${browser.version()}`;
  const H = `${base}/tests/sprites/harness.html`;
  const openHarness = async (ctxOpts = {}, q = "") => {
    const ctx = await browser.newContext(ctxOpts); const page = await ctx.newPage(); const errs = [];
    page.on("pageerror", e => errs.push(e.message));
    await page.goto(H + q); await page.waitForFunction("window.ready === true");
    return { ctx, page, errs };
  };

  // 3. behaviour suites (current player; optional 77aca8f comparison)
  for (const which of BASELINE ? ["current", "baseline"] : ["current"]) {
    const { ctx, page, errs } = await openHarness({}, which === "baseline" ? "?player=baseline" : "");
    const rows = await page.evaluate(async () => { const s = await import("./suites.js"); const reg = await window.regmod.SpriteRegistry.load(); return s.run(window.mod, reg); });
    rows.push({ suite: "suites", id: "no page errors", pass: errs.length === 0, detail: errs.join(" | ") || "0" });
    if (which === "baseline") meta.baseline = { pass: rows.filter(x => x.pass).length, fail: rows.filter(x => !x.pass).length, failed: rows.filter(x => !x.pass).map(x => `${x.suite}: ${x.id}`) };
    else add(rows);
    await ctx.close();
  }

  // 4. 33-action matrix and 1:1 frame rendering (devicePixelRatio 1)
  {
    const { ctx, page, errs } = await openHarness({ viewport: { width: 800, height: 600 }, deviceScaleFactor: 1 });
    add(await page.evaluate(async () => { const a = await import("./acceptance.js"); const reg = await window.regmod.SpriteRegistry.load(); return [...await a.matrix(window.mod, reg), ...await a.frames(window.mod, reg)]; }));
    results.push({ suite: "frames", id: "no page errors", pass: errs.length === 0, detail: errs.join(" | ") || "0" });
    await ctx.close();
  }

  // 5. canvas memory, four walking characters, five emulated profiles (measured only, D97)
  const profiles = [["iPhone SE", 320, 568, 2], ["iPhone 13", 390, 664, 3], ["iPad Mini", 768, 1024, 2], ["iPad Pro 11", 834, 1194, 2], ["iPad Pro 12.9", 1024, 1366, 2]];
  meta.canvas = [];
  for (const [name, w, h, dpr] of profiles) {
    const { ctx, page, errs } = await openHarness({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
    await page.evaluate(async () => {
      const { SpriteScene, spriteMemoryReport } = window.mod; const reg = await window.regmod.SpriteRegistry.load();
      const g = document.createElement("div"); g.className = "g"; document.body.append(g);
      const scene = new SpriteScene({ registry: reg, reducedMotion: false });
      const ids = ["papa-bear", "mama-bear", "baby-bear", "goldilocks"].map(c => c + "-walking");
      const ps = ids.map(() => { const d = document.createElement("div"); g.append(d); return scene.add(d); });
      await Promise.all(ps.map((p, i) => p.setAction(ids[i])));
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      window.S = { scene, ps, rep: spriteMemoryReport, cache: scene.cache };
    });
    const snap = () => page.evaluate(() => { const r = S.rep(S.cache), d = r.decoded;
      return { canvasMiB: +(r.canvasBytes / 1048576).toFixed(2), decodedMiB: +(d.decodedBytes / 1048576).toFixed(2), refs: d.refs, retained: d.retained, entries: d.entries, dpr: S.ps[0]._size?.dpr, audit: S.cache.audit().ok }; });
    const atLoad = await snap(); let peak = atLoad.canvasMiB;
    for (let i = 0; i < 10; i++) { await page.setViewportSize(i % 2 ? { width: w, height: h } : { width: h, height: w }); await page.waitForTimeout(80); peak = Math.max(peak, (await snap()).canvasMiB); }
    await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(80);
    await page.evaluate(() => S.ps[0].destroy()); const afterOne = await snap();
    const zero = await page.evaluate(() => S.ps[0].canvas.width === 0 && S.ps[0].canvas.height === 0);
    await page.evaluate(() => S.scene.destroy()); const afterScene = await snap();
    meta.canvas.push({ name, viewport: [w, h], deviceDpr: dpr, atLoad, peakCanvasMiB: peak, afterOne, afterScene });
    const ok = atLoad.dpr <= 2 && atLoad.refs === 4 && afterOne.refs === 3 && afterOne.retained === 1 && zero && afterScene.refs === 0 && afterScene.entries === 0 && afterScene.canvasMiB === 0 && atLoad.audit && errs.length === 0;
    results.push({ suite: "canvas", id: `${name}: 4 characters, rotation ×10, destroy one, destroy scene (measured)`, pass: ok,
      detail: `DPR ${atLoad.dpr}; canvas ${atLoad.canvasMiB}/${peak}/${afterOne.canvasMiB}/${afterScene.canvasMiB} MiB; decoded ${atLoad.decodedMiB} MiB; refs ${atLoad.refs}→${afterOne.refs}→${afterScene.refs}` });
    await ctx.close();
  }

  // 6. Three Little Pigs story routes in EN / 中文 / both: same text as production main, no errors
  const MAIN = scope.MAIN;
  const routes = ["#/", "#/story/three-little-pigs", "#/read/three-little-pigs/1", "#/read/three-little-pigs/4", "#/read/three-little-pigs/8",
    "#/play/three-little-pigs/1", "#/cinema/three-little-pigs/1", "#/learn/three-little-pigs", "#/games", "#/bedtime", "#/bedtime/three-little-pigs", "#/parents"];
  for (const lang of ["en", "zh", "both"]) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    await ctx.addInitScript(l => { try { localStorage.setItem("playStories.v1", JSON.stringify({ lang: l })); } catch {} }, lang);
    const page = await ctx.newPage(); const errs = [];
    page.on("pageerror", e => errs.push(e.message)); page.on("console", m => { if (m.type() === "error") errs.push("console: " + m.text()); });
    const text = async url => { await page.goto(url); await page.waitForTimeout(700); return page.evaluate(() => document.body.innerText.replace(/\s+/g, " ").trim()); };
    let same = 0; const diffs = [];
    for (const r of routes) {
      const a = await text(`${base}/index.html${r}`), b = await text(`${base}/__ref__/${MAIN}/index.html${r}`);
      if (a === b && a.length > 0) same++; else diffs.push(r);
    }
    results.push({ suite: "story", id: `Three Little Pigs, ${routes.length} routes, lang=${lang}: identical to main, no errors`, pass: same === routes.length && errs.length === 0,
      detail: `${same}/${routes.length} identical${diffs.length ? "; differ: " + diffs.join(", ") : ""}; errors ${errs.length}${errs.length ? ": " + errs.slice(0, 2).join(" | ") : ""}` });
    await ctx.close();
  }

  // 7. Lab pages (protected code using the player API) load without errors
  for (const lab of ["tools/sprite-lab.html", "tools/sprite-scene-lab.html"]) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); const page = await ctx.newPage(); const errs = [];
    page.on("pageerror", e => errs.push(e.message)); page.on("console", m => { if (m.type() === "error") errs.push("console: " + m.text()); });
    const resp = await page.goto(`${base}/${lab}`); await page.waitForTimeout(2500);
    results.push({ suite: "labs", id: `${lab} loads without errors`, pass: resp.status() === 200 && errs.length === 0, detail: `HTTP ${resp.status()}; errors ${errs.length}${errs.length ? ": " + errs[0] : ""}` });
    await ctx.close();
  }
} catch (e) {
  results.push({ suite: "browser", id: "Chromium run aborted", pass: false, detail: String(e.message).split("\n")[0] });
} finally {
  if (browser) await browser.close().catch(() => {});
  server.close();
}

// Required Chromium coverage: every required suite must have run
for (const suite of REQUIRED_CHROMIUM) {
  if (results.some(x => x.suite === suite && !x.blocked)) continue;
  results.push({ suite, id: `required Chromium suite "${suite}"`, pass: false, blocked: true, required: true,
    status: "BLOCKED", detail: `BLOCKED: ${blockedWhy || "suite did not run"}` });
}

// Optional here (not required for PASS)
for (const [id, why] of [["WebKit / Safari engine", "NOT RUN: WebKit is not installed; installs are not allowed"],
                         ["Physical iPhone / iPad, real device memory, screen lock, real sound", "NOT RUN: physical device only"]]) {
  results.push({ suite: "open", id, pass: false, blocked: true, required: false, status: "NOT RUN", detail: why });
}
for (const x of results) x.status ||= x.pass ? "PASS" : "FAIL";

meta.finished = new Date().toISOString();
const ran = results.filter(x => !x.blocked);
meta.summary = { pass: ran.filter(x => x.pass).length, fail: ran.filter(x => !x.pass).length,
  blocked: results.filter(x => x.status === "BLOCKED").length, notRun: results.filter(x => x.status === "NOT RUN").length };
meta.status = meta.summary.blocked ? "BLOCKED" : meta.summary.fail ? "FAIL" : "PASS";
fs.mkdirSync(path.join(HERE, "results"), { recursive: true });
fs.writeFileSync(path.join(HERE, "results", "results.json"), JSON.stringify({ meta, results }, null, 1));
const bySuite = {};
for (const x of results) { const s = (bySuite[x.suite] ||= { pass: 0, fail: 0, blocked: 0, notRun: 0 }); s[{ PASS: "pass", FAIL: "fail", BLOCKED: "blocked", "NOT RUN": "notRun" }[x.status]]++; }
console.log(`HEAD ${meta.head}${meta.dirty ? " (working tree has changes)" : ""} · ${meta.browser || "no browser"} · ${meta.started}`);
for (const [s, c] of Object.entries(bySuite)) console.log(`  ${s.padEnd(11)} ${c.pass} pass · ${c.fail} fail${c.blocked ? ` · ${c.blocked} blocked` : ""}${c.notRun ? ` · ${c.notRun} not run` : ""}`);
for (const x of results.filter(x => !x.pass)) console.log(`${x.status}  ${x.suite} · ${x.id} — ${x.detail}`);
if (meta.baseline) console.log(`baseline 77aca8f player: ${meta.baseline.pass} pass · ${meta.baseline.fail} fail`);
console.log(`TOTAL ${meta.summary.pass} pass · ${meta.summary.fail} fail · ${meta.summary.blocked} blocked · ${meta.summary.notRun} not run`);
console.log(`STATUS ${meta.status}`);
process.exit(meta.status === "BLOCKED" ? 2 : meta.status === "FAIL" ? 1 : 0);
