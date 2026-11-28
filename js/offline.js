// Play Stories – offline support (app side).
// Registers the service worker (sw.js), asks it to download all pictures and narration in the
// background, and keeps a small status that Parents settings shows:
//   { supported, state: "off" | "working" | "ready" | "partial" | "error", done, total, bytes }
// Nothing here collects or sends any personal data.
const listeners = new Set();
let status = { supported: "serviceWorker" in navigator && "caches" in window, state: "off", done: 0, total: 0, bytes: 0 };
const set = patch => { status = { ...status, ...patch }; listeners.forEach(fn => fn(status)); };

export const offlineStatus = () => status;
export function onOfflineStatus(fn) { listeners.add(fn); return () => listeners.delete(fn); }

/** Ask the service worker to (re)check and download everything that's missing. */
export async function syncOffline() {
  if (!status.supported) return;
  const reg = await navigator.serviceWorker.ready;
  set({ state: "working" });
  reg.active?.postMessage({ type: "offline-sync" });
}

export function initOffline() {
  if (!status.supported) return;
  // Not on the local test server unless asked for (?sw=1), so development always sees fresh files.
  if (/^(localhost|127\.)/.test(location.hostname) && !/[?&]sw=1/.test(location.search) && !localStorage.getItem("ps.sw")) return;
  navigator.serviceWorker.addEventListener("message", e => {
    const d = e.data || {};
    if (d.type === "offline-progress") set({ state: "working", done: d.done, total: d.total, bytes: d.bytes });
    if (d.type === "offline-done") set({ state: d.failed === -1 ? "error" : d.failed ? "partial" : "ready", done: d.done ?? status.done, total: d.total ?? status.total, bytes: d.bytes ?? status.bytes });
  });
  navigator.serviceWorker.register("sw.js", { scope: "./" }).then(async () => {
    try { await navigator.storage?.persist?.(); } catch { /* not supported */ }
    syncOffline();
  }).catch(() => set({ state: "error" }));
}
