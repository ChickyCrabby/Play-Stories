// Play Stories – offline support (app side).
// Registers the service worker (sw.js). The app itself (≈0.3 MB) is kept automatically so it opens
// without internet; the pictures and voices (≈7 MB) are downloaded ONLY when a parent taps
// "Download" in Parents settings. After that, files that change in an update are fetched when the
// app opens with internet. The page drives the download (iPhone Safari may stop a worker's background
// work). Status for the home page and Parents settings:
//   { supported, state: "off" | "working" | "ready" | "partial" | "error", done, total, bytes }
// Nothing here collects or sends any personal data.
const CACHE = "play-stories-files";
const META = "play-stories-meta";
const listeners = new Set();
let status = { supported: "serviceWorker" in navigator && "caches" in window, state: "off", done: 0, total: 0, bytes: 0, wanted: false };
const set = patch => { status = { ...status, ...patch }; listeners.forEach(fn => fn(status)); };
let running = null;

export const offlineStatus = () => status;
export function onOfflineStatus(fn) { listeners.add(fn); return () => listeners.delete(fn); }

const base = () => new URL("./", document.baseURI).href;
const key = (path, hash) => `${base()}${path}?h=${hash}`;

/** The file list the service worker is using (stored by it at install). */
async function currentList() {
  const meta = await caches.open(META);
  const hit = await meta.match(`${base()}offline.json`);
  return hit ? hit.json() : null;
}

const FLAG = () => `${base()}offline-on`;      // stored in the meta cache, so the worker sees it too
async function setWanted(on) {
  const meta = await caches.open(META);
  if (on) await meta.put(FLAG(), new Response("1")); else await meta.delete(FLAG());
  try { on ? localStorage.setItem("ps.offline", "1") : localStorage.removeItem("ps.offline"); } catch { /* ignore */ }
  set({ wanted: on });
}
async function isWanted() { return !!(await (await caches.open(META)).match(FLAG())); }

/** Parents tapped "Download": remember the choice and fetch everything. */
export async function downloadOffline() { await setWanted(true); return syncOffline(); }

/** Parents tapped "Remove": delete the stored pictures and voices (the app itself stays). */
export async function removeOffline() {
  await setWanted(false);
  const list = await currentList();
  const cache = await caches.open(CACHE);
  if (list) for (const [p, h] of Object.entries(list.media)) await cache.delete(key(p, h));
  await refreshStatus();
}

/** Count what is stored (no downloading). */
export async function refreshStatus() {
  const list = await currentList().catch(() => null);
  if (!list) return set({ state: "off" });
  const cache = await caches.open(CACHE);
  const all = [...Object.entries(list.shell), ...Object.entries(list.media)];
  let done = 0;
  for (const [p, h] of all) if (await cache.match(key(p, h))) done++;
  const wanted = await isWanted();
  set({ wanted, done, total: all.length, bytes: list.bytes,
        state: done === all.length ? "ready" : wanted ? "partial" : "off" });
}

/** Check every file; fetch the missing ones (through the worker, which stores them). */
export function syncOffline() {
  if (!status.supported) return Promise.resolve();
  if (running) return running;
  running = (async () => {
    try { await navigator.storage?.persist?.(); } catch { /* not supported */ }
    if (!navigator.serviceWorker.controller) await waitForController(15000);
    const list = await currentList();
    if (!list || !navigator.serviceWorker.controller) { set({ state: "error" }); return; }
    const cache = await caches.open(CACHE);
    const all = [...Object.entries(list.shell), ...Object.entries(list.media)];
    const missing = [];
    for (const [p, h] of all) if (!(await cache.match(key(p, h)))) missing.push([p, h]);
    let done = all.length - missing.length, failed = 0;
    set({ state: missing.length ? "working" : "ready", done, total: all.length, bytes: list.bytes });
    if (!missing.length) return;
    const queue = missing.slice();
    const worker = async () => {
      while (queue.length) {
        const [p, h] = queue.shift();
        try {
          const res = await fetch(`${p}?v=${list.version}&h=${h}`);
          if (!res.ok) throw new Error(res.status);
          await res.arrayBuffer();                       // read it fully so the worker stores it
          if (await cache.match(key(p, h))) done++; else failed++;
        } catch { failed++; }
        set({ state: "working", done, total: all.length });
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    set({ state: failed ? "partial" : "ready", done, total: all.length });
  })().catch(() => set({ state: "error" })).finally(() => { running = null; });
  return running;
}

function waitForController(ms) {
  return new Promise(resolve => {
    if (navigator.serviceWorker.controller) return resolve();
    const t = setTimeout(resolve, ms);
    navigator.serviceWorker.addEventListener("controllerchange", () => { clearTimeout(t); resolve(); }, { once: true });
  });
}

export function initOffline() {
  if (!status.supported) return;
  // Not on the local test server unless asked for (?sw=1), so development always sees fresh files.
  if (/^(localhost|127\.)/.test(location.hostname) && !/[?&]sw=1/.test(location.search) && !localStorage.getItem("ps.sw")) return;
  navigator.serviceWorker.register("sw.js", { scope: "./" }).then(async () => {
    await navigator.serviceWorker.ready;
    await refreshStatus().catch(() => {});
    // Only after a parent chose offline use: keep it complete (e.g. files changed by an update).
    if (status.wanted && navigator.onLine !== false && status.state !== "ready") syncOffline();
  }).catch(() => set({ state: "error" }));
  window.addEventListener("online", () => { if (status.wanted) syncOffline(); });
}
