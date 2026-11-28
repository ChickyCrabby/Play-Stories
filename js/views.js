// Play Stories – Home (story library), Story detail, Parents, Coming-soon and Not-found screens.
import { ver } from "./version.js?v=0.9.2";
import { offlineStatus, onOfflineStatus, downloadOffline, removeOffline } from "./offline.js?v=0.9.2";
import { T, t, L, esc, activeLangs, getMode } from "./i18n.js?v=0.9.2";
import { getPrefs, setPref, getProgress, resetProgress } from "./storage.js?v=0.9.2";
import { audio } from "./audio.js?v=0.9.2";
import { sfx } from "./sfx.js?v=0.9.2";
import { icons } from "./icons.js?v=0.9.2";
import { header, getLibrary, getStory, langSwitcher, APP_VERSION } from "./app.js?v=0.9.2";

const metaLine = s => `${T("minutes", { n: s.durationMin }, { cls: "meta-part" })}`;

/** Speak a localised {en, zh} text using story audio paths when available. */
export function sayLocalized(textObj, srcObj) {
  return audio.play(activeLangs().map(l => ({ lang: l, text: textObj?.[l], src: srcObj?.[l] })));
}

function wiggle(el) {
  el.classList.remove("wiggle"); void el.offsetWidth; el.classList.add("wiggle");
}

// ---------------- Home / Story Library ----------------
/** Tip for parents, only in the browser (not in the Home Screen app), until closed. */
function installTip() {
  const standalone = window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone === true;
  let hidden = false;
  try { hidden = localStorage.getItem("ps.tipHidden") === "1"; } catch { /* ignore */ }
  if (standalone || hidden || !("serviceWorker" in navigator)) return "";
  return `<aside class="install-tip" data-install-tip>
    <button class="icon-btn small tip-close" data-tip-close aria-label="${t("close")}">${icons.close}</button>
    <h2>${T("installTitle")}</h2><p>${T("installBody")}</p></aside>`;
}

export async function homeView(root) {
  const lib = await getLibrary();
  const card = s => {
    const title = L(s.title, { cls: "card-title-line" });
    if (s.status === "available") {
      const p = getProgress(s.id);
      return `<a class="story-card" href="#/story/${s.id}" style="--card:${s.color}">
        <div class="card-cover"><img src="${ver(s.cover)}" alt="" loading="lazy" width="800" height="600"></div>
        <div class="card-body"><h3 class="card-title">${title}</h3>
          <p class="meta">${icons.ear}${metaLine(s)}${p?.completed ? `<span class="done-star" aria-hidden="true">${icons.star}</span>` : ""}</p></div>
      </a>`;
    }
    return `<button class="story-card soon" data-soon style="--card:${s.color}" aria-label="${esc(activeLangs().map(l => s.title[l]).join(" · "))} – ${t("comingSoon")}">
      <div class="card-cover emoji" aria-hidden="true"><span>${s.icon}</span></div>
      <div class="card-body"><h3 class="card-title">${title}</h3><p class="badge">${T("comingSoon")}</p></div>
    </button>`;
  };

  root.innerHTML = `${header()}
  <main class="home">
    <p class="tagline">${T("tagline")}</p>
    <nav class="main-nav" aria-label="${t("appName")}">
      <a class="nav-tile tile-stories" href="#/" aria-current="page">${icons.book}<span>${T("stories")}</span></a>
      <a class="nav-tile tile-games" href="#/games">${icons.puzzle}<span>${T("games")}</span></a>
      <a class="nav-tile tile-bed" href="#/bedtime">${icons.moon}<span>${T("bedtime")}</span></a>
    </nav>
    ${installTip()}
    <section aria-label="${t("stories")}">
      <div class="story-grid">${lib.stories.map(card).join("")}</div>
    </section>
    <p class="off-pill" data-offpill aria-live="polite" hidden></p>
  </main>`;

  // Small note for grown-ups while stories are being saved for use without internet.
  let wasWorking = false, pillTimer = null;
  const pill = st => {
    const el = root.querySelector("[data-offpill]");
    if (!el) return;
    const pct = st.total ? Math.round((st.done / st.total) * 100) : 0;
    if (st.state === "working") { wasWorking = true; el.hidden = false; el.className = "off-pill"; el.innerHTML = `${T("offSaving")} ${pct}%`; }
    else if (st.state === "ready" && wasWorking) {
      el.hidden = false; el.className = "off-pill ok"; el.innerHTML = `✓ ${T("offSaved")}`;
      clearTimeout(pillTimer); pillTimer = setTimeout(() => { el.hidden = true; }, 6000);
    } else if ((st.state === "partial" || st.state === "error") && wasWorking) { el.hidden = false; el.className = "off-pill warn"; el.innerHTML = T("offPartial"); }
  };
  pill(offlineStatus());
  const offPill = onOfflineStatus(pill);

  const onClick = e => {
    if (e.target.closest("[data-tip-close]")) {
      try { localStorage.setItem("ps.tipHidden", "1"); } catch { /* ignore */ }
      root.querySelector("[data-install-tip]")?.remove();
      return;
    }
    const soon = e.target.closest("[data-soon]");
    if (soon) wiggle(soon);
  };
  root.addEventListener("click", onClick);
  // No onLangChange: the router simply re-renders the home screen.
  return { unmount: () => { root.removeEventListener("click", onClick); offPill(); clearTimeout(pillTimer); } };
}

// ---------------- Story detail ----------------
export async function storyView(root, id) {
  const story = await getStory(id);
  if (!story) return notFoundView(root);
  const render = () => {
    const p = getProgress(id);
    const startPage = p && !p.completed && p.page > 1 ? Math.min(p.page, story.pages.length) : 1;
    const modeBtn = (href, icon, key, cls, extra = "") => `<a class="mode-btn ${cls}" href="${href}" ${extra}>${icon}<span class="mode-label">${T(key)}</span></a>`;
    const soonBtn = (icon, key, cls) => `<button class="mode-btn soon ${cls}" data-soon>
        ${icon}<span class="mode-label">${T(key)}</span><span class="badge">${T("comingSoon")}</span></button>`;
    root.innerHTML = `${header({ backHref: "#/" })}
    <main class="detail" style="--card:${story.theme.color}">
      <div class="detail-cover"><img src="${ver(story.cover)}" alt="${esc(story.title.en)}" width="800" height="600"></div>
      <div class="detail-info">
        <h1 class="detail-title">${L(story.title, { cls: "title-line" })}
          <button class="icon-btn small say-title" data-say-title aria-label="${t("replay")}">${icons.sound}</button></h1>
        <p class="detail-desc">${L(story.description, { cls: "desc-line" })}</p>
        <p class="meta">${icons.ear}${metaLine(story)} · ${T("pages", { n: story.pages.length }, { cls: "meta-part" })}</p>
        <div class="modes">
          <a class="mode-btn primary" href="#/read/${id}/${startPage}">
            ${icons.play}<span class="mode-label">${T("readToMe")}</span>
            ${startPage > 1 ? `<span class="badge">${T("continueFrom", { n: startPage })}</span>` : ""}</a>
          ${modeBtn(`#/play/${id}/1`, icons.hand, "readAndPlay", "m-play")}
          ${modeBtn(`#/cinema/${id}/1`, icons.film, "storyCinema", "m-cinema", "data-cinema-link")}
          ${story.learn ? modeBtn(`#/learn/${id}`, icons.puzzle, "miniGames", "m-games") : soonBtn(icons.puzzle, "miniGames", "m-games")}
          ${modeBtn(`#/bedtime/${id}/1`, icons.moon, "bedtimeStory", "m-bed")}
        </div>
        ${startPage > 1 ? `<a class="text-btn" href="#/read/${id}/1">${icons.replay}${T("startAgain")}</a>` : ""}
      </div>
    </main>`;
  };
  render();
  const sayTitle = () => sayLocalized(story.title, story.audio?.title);
  const onClick = e => {
    if (e.target.closest("[data-say-title]")) sayTitle();
    const soon = e.target.closest("[data-soon]");
    if (soon) wiggle(soon);
  };
  root.addEventListener("click", onClick);
  if (audio.unlocked) sayTitle();
  return {
    unmount: () => root.removeEventListener("click", onClick),
    onLangChange: () => { render(); sayTitle(); }
  };
}

// ---------------- Parents (behind a press-and-hold gate) ----------------
export async function parentsView(root) {
  let unlocked = false, timer = null, confirmReset = false;

  const seg = (key, options, value) => `<div class="seg" role="group">
    ${options.map(([v, label]) => `<button data-set="${key}" data-val="${v}" aria-pressed="${String(value) === String(v)}">${label}</button>`).join("")}</div>`;

  const renderGate = () => {
    root.innerHTML = `${header({ backHref: "#/" })}
    <main class="parents gate">
      <h1>${T("gateTitle")}</h1>
      <p>${T("gateHint")}</p>
      <button class="hold-btn" data-hold aria-label="${t("gateHold")}">
        <svg viewBox="0 0 100 100" class="hold-ring" aria-hidden="true"><circle cx="50" cy="50" r="44"/></svg>
        <span>${T("gateHold")}</span></button>
    </main>`;
  };

  const renderSettings = () => {
    const p = getPrefs();
    root.innerHTML = `${header({ backHref: "#/" })}
    <main class="parents">
      <h1>${T("settings")}</h1>
      <section class="setting"><h2>${T("language")}</h2>${langSwitcher()}</section>
      <section class="setting"><h2>${T("speed")}</h2>
        ${seg("speed", [["slow", T("speedSlow")], ["normal", T("speedNormal")]], p.speed)}</section>
      <section class="setting"><h2>${T("autoTurn")}</h2>
        ${seg("autoTurn", [[true, T("on")], [false, T("off")]], p.autoTurn)}</section>
      <section class="setting"><h2>${T("animLevel")}</h2>
        ${seg("animLevel", [["off", T("animOff")], ["gentle", T("animGentle")], ["interactive", T("animInteractive")]], p.animLevel)}
        <p class="note">${T("animNote")}</p>
        ${matchMedia("(prefers-reduced-motion: reduce)").matches ? `<p class="note">${T("reducedMotion")}</p>` : ""}</section>
      <section class="setting"><h2>${T("sfxSetting")}</h2>
        ${seg("sfx", [[true, T("on")], [false, T("off")]], p.sfx)}
        <p class="note">${T("sfxNote")}</p></section>
      <section class="setting"><h2>${T("musicSetting")}</h2>
        <p class="note">${T("musicNote")}</p></section>
      <section class="setting"><h2>${T("previewSetting")}</h2>
        ${seg("previewVoice", [[true, T("on")], [false, T("off")]], p.previewVoice)}
        <p class="note">${T("previewNote")}</p></section>
      <section class="setting"><button class="text-btn danger" data-reset>${confirmReset ? T("resetConfirm") : T("resetProgress")}</button>
        <p class="note" data-reset-msg aria-live="polite"></p></section>
      <section class="setting info"><h2>${T("privacyTitle")}</h2><p class="note">${T("privacyBody")}</p></section>
      <section class="setting offline" data-offline>${offlineHTML()}</section>
      <section class="setting info"><h2>${T("laterTitle")}</h2><p class="note">${T("laterBody")}</p></section>
      <p class="note version">${T("version")} ${APP_VERSION}</p>
    </main>`;
  };

  // Offline status (pictures + narration stored on this device)
  const offlineHTML = () => {
    const s = offlineStatus();
    const mb = s.bytes ? (s.bytes / 1e6).toFixed(1) : "";
    const pct = s.total ? Math.round((s.done / s.total) * 100) : 0;
    const line = !s.supported ? T("offNotSupported")
      : s.state === "ready" ? `✓ ${T("offReady", { mb })} · ${s.done}/${s.total}`
      : s.state === "working" ? `${T("offWorking")} ${pct}%`
      : s.state === "partial" ? `${T("offPartial")} (${s.done}/${s.total})`
      : s.state === "error" ? T("offError") : T("offNotYet", { mb: mb || "7" });
    const btn = !s.supported || s.state === "working" ? ""
      : s.state === "ready" ? `<button class="text-btn danger" data-offline-remove>${icons.close}${T("offRemove")}</button>`
      : `<button class="mode-btn primary off-dl" data-offline-sync>${icons.next}<span class="mode-label">${T("offDownload", { mb: mb || "7" })}</span></button>`;
    return `<h2>${T("offTitle")}</h2><p class="note">${line}</p>
      ${s.state === "working" ? `<div class="off-bar" aria-hidden="true"><span style="width:${pct}%"></span></div>` : ""}
      ${btn}<p class="note">${T("offHint")}</p>`;
  };
  const offOff = onOfflineStatus(() => { const el = root.querySelector("[data-offline]"); if (el) el.innerHTML = offlineHTML(); });

  renderGate();

  const startHold = e => {
    const btn = e.target.closest("[data-hold]");
    if (!btn) return;
    e.preventDefault();
    btn.classList.add("holding");
    timer = setTimeout(() => { unlocked = true; renderSettings(); }, 3000);
  };
  const endHold = () => {
    clearTimeout(timer);
    root.querySelector("[data-hold]")?.classList.remove("holding");
  };
  const onClick = e => {
    if (!unlocked) return;
    if (e.target.closest("[data-offline-sync]")) { downloadOffline(); return; }
    if (e.target.closest("[data-offline-remove]")) { removeOffline(); return; }
    const b = e.target.closest("[data-set]");
    if (b) {
      let v = b.dataset.val;
      if (v === "true" || v === "false") v = v === "true";
      setPref(b.dataset.set, v);
      audio.configure(getPrefs());
      sfx.configure(getPrefs());
      b.parentElement.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b));
      return;
    }
    if (e.target.closest("[data-reset]")) {
      if (!confirmReset) { confirmReset = true; renderSettings(); return; }
      resetProgress(); confirmReset = false; renderSettings();
      root.querySelector("[data-reset-msg]").innerHTML = T("resetDone");
    }
  };
  root.addEventListener("pointerdown", startHold);
  root.addEventListener("pointerup", endHold);
  root.addEventListener("pointerleave", endHold);
  root.addEventListener("pointercancel", endHold);
  root.addEventListener("contextmenu", e => { if (e.target.closest("[data-hold]")) e.preventDefault(); });
  root.addEventListener("click", onClick);
  return {
    unmount() {
      clearTimeout(timer);
      offOff();
      root.removeEventListener("pointerdown", startHold);
      root.removeEventListener("pointerup", endHold);
      root.removeEventListener("pointerleave", endHold);
      root.removeEventListener("pointercancel", endHold);
      root.removeEventListener("click", onClick);
    },
    onLangChange: () => (unlocked ? renderSettings() : renderGate())
  };
}

// ---------------- Coming soon (Games / Bedtime) ----------------
export async function soonView(root, which) {
  const render = () => {
    const isBed = which === "bedtime";
    root.innerHTML = `${header({ backHref: "#/" })}
    <main class="soon-screen ${isBed ? "is-bed" : ""}">
      <div class="soon-icon">${isBed ? icons.moon : icons.puzzle}</div>
      <h1>${T(isBed ? "soonTitleBed" : "soonTitleGames")}</h1>
      <p>${T("soonBody")}</p>
      <a class="mode-btn primary" href="#/">${icons.book}<span class="mode-label">${T("stories")}</span></a>
    </main>`;
  };
  render();
  return { onLangChange: render };
}

export async function notFoundView(root, isError = false) {
  const render = () => {
    root.innerHTML = `${header({ backHref: "#/" })}
    <main class="soon-screen"><div class="soon-icon">${icons.home}</div>
      <h1>${T(isError ? "loadError" : "notFound")}</h1>
      <a class="mode-btn primary" href="#/">${icons.home}<span class="mode-label">${T("home")}</span></a></main>`;
  };
  render();
  return { onLangChange: render };
}

export { getMode };

// ---------------- Games hub ----------------
export async function gamesView(root) {
  const lib = await getLibrary();
  const render = () => {
    const cards = lib.stories.map(s => s.status === "available"
      ? `<a class="story-card" href="#/learn/${s.id}" style="--card:${s.color}">
          <div class="card-cover"><img src="${ver(s.cover)}" alt="" loading="lazy" width="800" height="600"></div>
          <div class="card-body"><h3 class="card-title">${L(s.title, { cls: "card-title-line" })}</h3>
          <p class="meta">${icons.puzzle}${T("storyGames", {}, { cls: "meta-part" })}</p></div></a>`
      : "").join("");
    root.innerHTML = `${header({ backHref: "#/" })}
    <main class="home"><h1 class="page-title">${T("games")}</h1><div class="story-grid">${cards}</div></main>`;
  };
  render();
  return { onLangChange: render };
}
