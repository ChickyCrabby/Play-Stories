// Play Stories – offline support (app side).
// Registers the service worker (sw.js) and, every time the app opens with internet, makes sure every
// picture and voice is stored on the device: anything missing is fetched through the worker, which
// keeps it. The page drives this (not only the worker), because iPhone Safari may stop a worker's
// background work. Status for the home page and Parents settings:
//   { supported, state: "off" | "working" | "ready" | "partial" | "error", done, total, bytes }
// Nothing here collects or sends any personal data.
const CACHE = "play-stories-files";
const META = "play-stories-meta";
const listeners = new Set();
let status = { supported: "serviceWorker" in navigator && "caches" in window, state: "off", done: 0, total: 0, bytes: 0 };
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

/** Check every file; fetch the missing ones (through the worker, which stores them). */
export function syncOffline() {
  if (!status.supported) return Promise.resolve();
  if (running) return running;
  running = (async () => {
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
    try { await navigator.storage?.persist?.(); } catch { /* not supported */ }
    if (navigator.onLine === false) {             // offline: just report what is stored
      const list = await currentList().catch(() => null);
      if (list) {
        const cache = await caches.open(CACHE);
        const all = [...Object.entries(list.shell), ...Object.entries(list.media)];
        let done = 0;
        for (const [p, h] of all) if (await cache.match(key(p, h))) done++;
        set({ state: done === all.length ? "ready" : "partial", done, total: all.length, bytes: list.bytes });
      }
      return;
    }
    syncOffline();
  }).catch(() => set({ state: "error" }));
  window.addEventListener("online", () => syncOffline());
}
