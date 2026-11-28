// Play Stories – app shell: hash router, language switching, shared header.
import { setMode, getMode, T, t, LANG_MODES } from "./i18n.js";
import { getPrefs, setPref } from "./storage.js";
import { audio } from "./audio.js";
import { icons } from "./icons.js";
import { homeView, storyView, parentsView, soonView, notFoundView } from "./views.js";
import { readerView } from "./reader.js";
import { cinemaView, enterFullscreen } from "./cinema.js";
import { learnView } from "./learn.js";
import { gamesView } from "./views.js";
import { sfx } from "./sfx.js";

export const APP_VERSION = "0.4.1";
const root = document.getElementById("app");
let current = null;      // { unmount?, onLangChange? }

// ---------- data ----------
const cache = new Map();
export async function getJSON(url) {
  if (!cache.has(url)) {
    cache.set(url, fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .catch(e => { cache.delete(url); throw e; }));
  }
  return cache.get(url);
}
export const getLibrary = () => getJSON("data/stories.json");
export async function getStory(id) {
  const lib = await getLibrary();
  const entry = lib.stories.find(s => s.id === id && s.status === "available");
  if (!entry) return null;
  return getJSON(entry.file);
}

// ---------- shared UI ----------
export function langSwitcher(compact = false) {
  const labels = { en: "EN", zh: "中文", both: "EN+中" };
  const names = { en: "English", zh: "简体中文", both: "English + 中文" };
  return `<div class="lang-switch ${compact ? "compact" : ""}" role="group" aria-label="${t("language")}">
    ${LANG_MODES.map(m => `<button class="lang-btn" data-set-lang="${m}" aria-pressed="${getMode() === m}"
       aria-label="${names[m]}"><span lang="${m === "zh" ? "zh-CN" : "en-GB"}">${labels[m]}</span></button>`).join("")}
  </div>`;
}

export function header({ backHref = null } = {}) {
  return `<header class="topbar">
    ${backHref ? `<a class="icon-btn" href="${backHref}" aria-label="${t("back")}">${icons.back}</a>`
               : `<a class="brand" href="#/" aria-label="${t("appName")}"><img src="assets/icons/logo.svg" alt="" class="brand-logo"><span class="brand-name">${T("appName")}</span></a>`}
    <div class="topbar-right">${langSwitcher()}
      <a class="icon-btn small" href="#/parents" aria-label="${t("parents")}">${icons.gear}</a>
    </div>
  </header>`;
}

export function navigate(hash) {
  if (location.hash === hash) route(); else location.hash = hash;
}

// ---------- language ----------
function changeLanguage(m) {
  if (m === getMode()) return;
  setPref("lang", m);
  setMode(m);
  audio.stop();                       // never let the old language keep talking
  document.querySelectorAll(".lang-btn").forEach(b => b.setAttribute("aria-pressed", b.dataset.setLang === m));
  if (current?.onLangChange) current.onLangChange(m); else route();
}

// ---------- router ----------
async function route() {
  audio.stop();
  if (current?.unmount) current.unmount();
  current = null;
  const parts = (location.hash.replace(/^#\/?/, "") || "").split("/").filter(Boolean);
  const [name, a, b] = parts;
  let view;
  try {
    if (!name) view = homeView;
    else if (name === "story" && a) view = r => storyView(r, a);
    else if (name === "read" && a) view = r => readerView(r, a, b, "read");
    else if (name === "play" && a) view = r => readerView(r, a, b, "play");
    else if (name === "cinema" && a) view = r => cinemaView(r, a, b);
    else if (name === "learn" && a) view = r => learnView(r, a);
    else if (name === "parents") view = parentsView;
    else if (name === "games") view = gamesView;
    else if (name === "bedtime") view = r => soonView(r, "bedtime");
    else view = notFoundView;
    current = (await view(root)) || null;
  } catch (e) {
    console.warn("Route failed", e);
    current = (await notFoundView(root, true)) || null;
  }
  window.scrollTo(0, 0);
}

// ---------- boot ----------
async function boot() {
  const prefs = getPrefs();
  setMode(prefs.lang);
  audio.configure(prefs);
  sfx.configure(prefs);
  await audio.loadManifest();
  sfx.setManifest(audio.manifest);

  // First touch anywhere unlocks audio on iOS / Android.
  const unlock = () => audio.unlock();
  document.addEventListener("pointerdown", unlock, { once: true, capture: true });
  document.addEventListener("keydown", unlock, { once: true, capture: true });

  document.addEventListener("click", e => {
    if (e.target.closest("[data-cinema-link]")) enterFullscreen();
    const btn = e.target.closest("[data-set-lang]");
    if (btn) { e.preventDefault(); changeLanguage(btn.dataset.setLang); }
  });

  // Stop sound when the app goes to the background.
  // Stop sound and freeze animations when the app goes to the background (battery).
  document.addEventListener("visibilitychange", () => {
    document.documentElement.classList.toggle("app-hidden", document.hidden);
    if (document.hidden) audio.stop();
  });

  window.addEventListener("hashchange", route);
  route();
}

boot();
