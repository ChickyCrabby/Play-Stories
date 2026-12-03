// CR05 / X-1 scope and protected-file checks (git only; no network). Usable alone:
//   node tests/sprites/scope.mjs
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

export const BASE = "77aca8f2fac40481d99e62dcc4628cc207d021a1";   // approved R1 baseline
export const R2_HEAD = "67e0ff2d73f2af7edb03754659a8ff1fae48349e"; // last reviewed commit before R3
export const MAIN = "e51c4f03f94627fae62fab9936cb605a762be7bb";    // production main
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const git = (...a) => execFileSync("git", a, { cwd: ROOT, encoding: "utf8" });

const ALLOWED = [/^js\/sprites\/sprite-player\.js$/, /^CHANGELOG\.md$/, /^docs\/DECISION_LOG\.md$/, /^docs\/sprite-system\.md$/, /^tests\/sprites\//];
const TEST_ONLY = [/^tests\/sprites\//];
const PROTECTED_VS_BASE = ["assets", "tools", "data", ".github", "sw.js", "index.html", "manifest.webmanifest", "css",
  "js/app.js", "js/reader.js", "js/cinema.js", "js/bedtime.js", "js/views.js", "js/audio.js", "js/offline.js", "js/sprites/sprite-registry.js"];
const PROTECTED_VS_MAIN = ["sw.js", "data/offline.json", "data/audio-manifest.json", ".github", "assets/audio", "tools/audio"];

/** Changes from `ref` to the working tree, including untracked (not ignored) files: [{status, path}] */
function changes(ref) {
  const tracked = git("diff", "--name-status", "--no-renames", ref).trim().split("\n").filter(Boolean)
    .map(l => { const [status, ...p] = l.split("\t"); return { status, path: p.join("\t") }; });
  const untracked = git("ls-files", "--others", "--exclude-standard").trim().split("\n").filter(Boolean)
    .map(p => ({ status: "A?", path: p }));
  return [...tracked, ...untracked];
}

export function run() {
  const out = [];
  const rec = (id, pass, detail) => out.push({ suite: "scope", id, pass: !!pass, detail: typeof detail === "string" ? detail : JSON.stringify(detail) });
  const head = git("rev-parse", "HEAD").trim();
  const isAncestor = ref => { try { git("merge-base", "--is-ancestor", ref, "HEAD"); return true; } catch { return false; } };
  rec("X-0 HEAD descends from 77aca8f and 67e0ff2", isAncestor(BASE) && isAncestor(R2_HEAD), { head });

  const cum = changes(BASE);
  const outside = cum.filter(c => !ALLOWED.some(r => r.test(c.path)));
  const deleted = cum.filter(c => c.status.startsWith("D"));
  rec("X-1 cumulative diff from 77aca8f within R1 runtime file + 3 R2 docs + tests/sprites/", outside.length === 0, outside.length ? outside : cum.map(c => `${c.status} ${c.path}`).join(", "));
  rec("X-1 no file deleted since 77aca8f", deleted.length === 0, deleted.length ? deleted : "none");
  const runtime = cum.filter(c => c.path.startsWith("js/") || c.path.startsWith("css/"));
  rec("X-1 only js/sprites/sprite-player.js changed among runtime files", runtime.every(c => c.path === "js/sprites/sprite-player.js"), runtime.map(c => c.path).join(", ") || "none");

  const r3 = changes(R2_HEAD);
  const r3out = r3.filter(c => !TEST_ONLY.some(r => r.test(c.path)) || c.status.startsWith("D"));
  rec("X-2 R3-only diff from 67e0ff2 is test-only (tests/sprites/, no deletions)", r3out.length === 0 && r3.length > 0, r3out.length ? r3out : r3.map(c => `${c.status} ${c.path}`).join(", "));

  const pv = git("diff", "--name-only", BASE, "--", ...PROTECTED_VS_BASE).trim();
  rec("P-1 protected paths identical to 77aca8f (assets, tools/Lab, data, workflows, sw.js, app/Reader, css, registry)", pv === "", pv || "0 changes");
  const pm = git("diff", "--name-only", MAIN, "--", ...PROTECTED_VS_MAIN).trim();
  rec("P-2 service worker, offline list, audio manifest/files/tools and workflows identical to main e51c4f0", pm === "", pm || "0 changes");
  let flags = "";                                                    // git grep exits 1 when nothing matches
  try { flags = git("grep", "-n", "-E", "\"productionApproved\"[[:space:]]*:[[:space:]]*true", "--", "assets").trim(); } catch (e) { if (e.status !== 1) throw e; }
  rec("P-3 no productionApproved: true in assets", flags === "", flags || "0");
  const offline = git("show", "HEAD:data/offline.json");
  const leaks = ["tests/", "three-little-bears", "js/sprites", "css/sprites"].filter(s => offline.includes(s));
  rec("O-1 offline list contains no sprite, Bears or test files", leaks.length === 0, leaks.join(", ") || "none");
  const sw = git("show", "HEAD:sw.js");
  rec("O-2 sw.js references no sprite or test files", !/tests\/|sprites|three-little-bears/.test(sw), "checked");
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = run(); r.forEach(x => console.log(x.pass ? "PASS" : "FAIL", x.id, "—", x.detail));
  process.exit(r.every(x => x.pass) ? 0 : 1);
}
