// Play Stories – service worker: makes the app work without internet (and on the home screen).
// • Install: stores the app itself (page, styles, code, data, icons) from data/offline.json.
// • Install also stores the pictures and narration (best effort), and every time the app opens with
//   internet the page itself fetches anything still missing through this worker (iPhone Safari may
//   stop a worker's background work, so the page drives it; progress shows on the home page).
// • Files are stored by content fingerprint, so an update downloads only what changed.
// • Pages: internet first (to get updates), stored copy when offline. Files: stored copy first.
// • Audio: answers "Range" requests with partial content (iPhone Safari needs this to play).
// BUILD is stamped by tools/build_offline.py; any change to any file changes it, so the browser
// installs the new version automatically.
const BUILD = "88210a69368c";
const CACHE = "play-stories-files";          // one cache, keys are "<path>?h=<hash>"
const META = "play-stories-meta";            // the current offline.json
const BASE = new URL("./", self.location).href;

let listPromise = null;
const relPath = url => {
  const u = new URL(url);
  if (!u.href.startsWith(BASE)) return null;
  const p = decodeURIComponent(u.pathname.slice(new URL(BASE).pathname.length));
  return p === "" ? "index.html" : p;
};
const keyFor = (path, hash) => `${BASE}${path}?h=${hash}`;

async function fetchList() {
  const res = await fetch(`${BASE}data/offline.json?build=${BUILD}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`offline.json ${res.status}`);
  return res.json();
}
async function getList() {
  if (!listPromise) {
    listPromise = (async () => {
      const meta = await caches.open(META);
      const hit = await meta.match("offline.json");
      if (hit) return hit.json();
      const list = await fetchList();
      await meta.put("offline.json", new Response(JSON.stringify(list)));
      return list;
    })().catch(e => { listPromise = null; throw e; });
  }
  return listPromise;
}
const hashOf = (list, path) => list.shell[path] || list.media[path] || null;

async function store(cache, list, path, hash) {
  const res = await fetch(`${BASE}${path}?v=${list.version}&h=${hash}`, { cache: "no-cache" });
  if (!res.ok || res.status !== 200) throw new Error(`${path} ${res.status}`);
  await cache.put(keyFor(path, hash), res);
}

// ---------- install: the app itself ----------
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const list = await fetchList();
    const cache = await caches.open(CACHE);
    for (const [path, hash] of Object.entries(list.shell)) {
      if (!(await cache.match(keyFor(path, hash)))) await store(cache, list, path, hash);
    }
    const meta = await caches.open(META);
    await meta.put("offline.json", new Response(JSON.stringify(list)));
    listPromise = Promise.resolve(list);
    // Pictures and voices too (best effort: a missing file is fetched again later by the page).
    const queue = Object.entries(list.media);
    const worker = async () => {
      while (queue.length) {
        const [path, hash] = queue.shift();
        try { if (!(await cache.match(keyFor(path, hash)))) await store(cache, list, path, hash); } catch { /* later */ }
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    await self.skipWaiting();
  })());
});

// ---------- activate: take over, remove files that are no longer used ----------
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const list = await getList();
    const keep = new Set([...Object.entries(list.shell), ...Object.entries(list.media)].map(([p, h]) => keyFor(p, h)));
    const cache = await caches.open(CACHE);
    for (const req of await cache.keys()) if (!keep.has(req.url)) await cache.delete(req);
    for (const name of await caches.keys()) if (![CACHE, META].includes(name)) await caches.delete(name);
    await self.clients.claim();
  })());
});

// ---------- background download of pictures and narration ----------
let syncing = null;
async function broadcast(msg) {
  for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage(msg);
}
async function syncAll() {
  const list = await getList();
  const cache = await caches.open(CACHE);
  const all = [...Object.entries(list.shell), ...Object.entries(list.media)];
  const todo = [];
  for (const [p, hsh] of all) if (!(await cache.match(keyFor(p, hsh)))) todo.push([p, hsh]);
  let done = all.length - todo.length, failed = 0;
  await broadcast({ type: "offline-progress", done, total: all.length, bytes: list.bytes, build: list.build });
  const queue = todo.slice();
  const worker = async () => {
    while (queue.length) {
      const [p, hsh] = queue.shift();
      try { await store(cache, list, p, hsh); done++; } catch { failed++; }
      if ((done + failed) % 8 === 0 || !queue.length) await broadcast({ type: "offline-progress", done, total: all.length, bytes: list.bytes, build: list.build });
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  await broadcast({ type: "offline-done", done, total: all.length, failed, bytes: list.bytes, build: list.build });
}
self.addEventListener("message", event => {
  if (event.data?.type === "offline-sync") {
    if (!syncing) syncing = syncAll().catch(() => broadcast({ type: "offline-done", failed: -1 })).finally(() => { syncing = null; });
    event.waitUntil(syncing);
  }
});

// ---------- serving ----------
async function partial(response, rangeHeader) {
  const buf = await response.arrayBuffer();
  const m = /bytes=(\d*)-(\d*)/.exec(rangeHeader || "");
  const size = buf.byteLength;
  let start = m && m[1] !== "" ? +m[1] : 0, end = m && m[2] !== "" ? +m[2] : size - 1;
  if (m && m[1] === "" && m[2] !== "") { start = Math.max(0, size - +m[2]); end = size - 1; }
  end = Math.min(end, size - 1);
  if (start > end || start >= size) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
  const type = response.headers.get("Content-Type") || "audio/mpeg";
  return new Response(buf.slice(start, end + 1), {
    status: 206, statusText: "Partial Content",
    headers: { "Content-Type": type, "Content-Length": String(end - start + 1), "Content-Range": `bytes ${start}-${end}/${size}`, "Accept-Ranges": "bytes" }
  });
}

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const path = relPath(req.url);
  if (path === null || path === "sw.js") return;

  // The page itself: internet first (updates), stored copy when offline.
  if (req.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 4000);
        const res = await fetch(req, { signal: ctrl.signal });
        clearTimeout(t);
        if (res.ok) return res;
        throw new Error(res.status);
      } catch {
        const list = await getList().catch(() => null);
        const cache = await caches.open(CACHE);
        const hit = list && await cache.match(keyFor("index.html", list.shell["index.html"]));
        return hit || new Response("<h1>Offline</h1><p>Please connect to the internet once to download Play Stories.</p>",
          { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } });
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const list = await getList().catch(() => null);
    const hash = list && hashOf(list, path);
    const cache = await caches.open(CACHE);
    const range = req.headers.get("range");
    if (hash) {
      let hit = await cache.match(keyFor(path, hash));
      if (!hit) {
        try {                                     // not downloaded yet: get it now and keep it
          const res = await fetch(`${BASE}${path}?v=${list.version}&h=${hash}`);
          if (res.ok && res.status === 200) { await cache.put(keyFor(path, hash), res.clone()); hit = res; }
          else return res;
        } catch {
          return new Response("", { status: 504, statusText: "Offline" });
        }
      }
      return range ? partial(hit.clone(), range) : hit;
    }
    // Anything else (e.g. files added after this version): internet, then any stored copy.
    try { return await fetch(req); }
    catch { return (await cache.match(req.url, { ignoreSearch: true })) || new Response("", { status: 504, statusText: "Offline" }); }
  })());
});
