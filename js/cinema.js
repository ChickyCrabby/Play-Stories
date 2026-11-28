// Play Stories – Story Cinema: full-screen, hands-free storytelling.
// • Biggest possible picture (landscape phones and iPad first), automatic narration and page turns.
// • Previous / next / replay / pause & resume; controls fade away when not touched.
// • Optional subtitles: follow language, English, 中文, both, or off.
// • Real full-screen where the browser allows it (iPad, Android, desktop); everywhere else a
//   simulated full-screen layout (iPhone Safari). "Add to Home Screen" gives the cleanest view.
import { T, t, esc, activeLangs, HTML_LANG, getMode } from "./i18n.js?v=0.7.0";
import { getPrefs, setPref, setProgress } from "./storage.js?v=0.7.0";
import { audio } from "./audio.js?v=0.7.0";
import { sfx } from "./sfx.js?v=0.7.0";
import { icons } from "./icons.js?v=0.7.0";
import { getStory, langSwitcher, navigate } from "./app.js?v=0.7.0";
import { notFoundView } from "./views.js?v=0.7.0";
import { SceneAnimator, loadSVG, makeSVG } from "./animation.js?v=0.7.0";
import { clipsFor, preloadPage, sceneText } from "./story-helpers.js?v=0.7.0";

const HIDE_AFTER_MS = 3000;
const TURN_DELAY_MS = 1800;
const END_TEXT = { en: "The end!", zh: "故事讲完啦！" };

// ---------- full-screen helpers (call enterFullscreen inside a tap) ----------
export function canFullscreen() {
  const d = document.documentElement;
  return !!(d.requestFullscreen || d.webkitRequestFullscreen) && document.fullscreenEnabled !== false;
}
export function enterFullscreen() {
  const d = document.documentElement;
  try {
    const p = d.requestFullscreen ? d.requestFullscreen({ navigationUI: "hide" }) : d.webkitRequestFullscreen?.();
    if (p && p.catch) p.catch(() => {});
  } catch { /* simulated full-screen layout is used instead */ }
}
function exitFullscreen() {
  try {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else if (document.webkitFullscreenElement) document.webkitExitFullscreen?.();
  } catch { /* ignore */ }
}

const subLangs = mode => mode === "off" ? [] : mode === "both" ? ["en", "zh"] : mode === "en" || mode === "zh" ? [mode] : activeLangs();

export async function cinemaView(root, id, pageParam) {
  const story = await getStory(id);
  if (!story) return notFoundView(root);
  const total = story.pages.length;
  let index = Math.min(Math.max(parseInt(pageParam, 10) || 1, 1), total) - 1;
  let animator = null, alive = true, turnTimer = null, hideTimer = null, swipeX = null, wakeLock = null, atEnd = false;
  let subtitles = getPrefs().subtitles || "auto";

  document.documentElement.classList.add("in-cinema");
  root.innerHTML = `
  <div class="cinema" data-cinema>
    <div class="cin-frame"><figure class="stage cin-stage" data-stage><div class="scene" data-scene></div></figure>
      <div class="cin-sub" data-sub aria-live="polite"></div></div>
    <div class="cin-end" data-end hidden></div>
    <div class="cin-ui" data-ui>
      <div class="cin-top">
        <button class="cin-btn" data-exit aria-label="${t("exitCinema")}">${icons.close}</button>
        <div class="progress" data-progress></div>
        <div class="cin-top-right">
          <button class="cin-btn" data-cc aria-label="${t("subtitles")}">${icons.cc}</button>
          ${langSwitcher(true)}
        </div>
      </div>
      <div class="cin-menu" data-menu hidden></div>
      <div class="cin-bottom">
        <button class="cin-btn" data-prev aria-label="${t("previous")}">${icons.back}</button>
        <button class="cin-btn" data-replay aria-label="${t("replay")}">${icons.replay}</button>
        <button class="cin-btn big" data-toggle aria-label="${t("pause")}">${icons.pause}</button>
        <button class="cin-btn" data-next aria-label="${t("next")}">${icons.next}</button>
      </div>
    </div>
    <p class="cin-hint" data-rotate hidden>${icons.rotate}<span>${T("rotateHint")}</span></p>
    ${audio.unlocked ? "" : `<button class="listen-overlay" data-listen>${icons.play}<span>${T("tapToListen")}</span></button>`}
  </div>`;
  const $ = s => root.querySelector(s);
  const stage = $("[data-stage]");

  // ---------- controls that fade away ----------
  const showUI = () => {
    $("[data-cinema]").classList.remove("ui-hidden");
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      if (audio.state.playing && $("[data-menu]").hidden) $("[data-cinema]").classList.add("ui-hidden");
    }, HIDE_AFTER_MS);
  };

  // ---------- subtitles ----------
  const sub = $("[data-sub]");
  const showSentence = (sentenceId, lang) => {
    const page = story.pages[index];
    const s = page.sentences.find(x => x.id === sentenceId);
    const langs = subLangs(subtitles);
    if (!s || !langs.length) { sub.innerHTML = ""; return; }
    // Bilingual narration + matching subtitles: show the language being spoken; otherwise all chosen.
    const show = langs.length > 1 && subtitles === "auto" ? [lang] : langs;
    sub.innerHTML = show.map(l => `<span class="cin-line txt-${l}" lang="${HTML_LANG[l]}">${esc(s.text[l])}</span>`).join("");
  };
  const offClip = audio.onClip(({ type, clip }) => {
    if (clip.kind !== "narration" || clip.pageId !== story.pages[index].id) return;
    if (type === "start") showSentence(clip.sentence, clip.lang);
    if (type === "stop") sub.innerHTML = "";
  });

  const ccMenu = () => {
    const m = $("[data-menu]");
    const opts = [["auto", T("subAuto")], ["en", "English"], ["zh", "中文"], ["both", "EN + 中文"], ["off", T("subOff")]];
    m.innerHTML = `<p class="cin-menu-title">${T("subtitles")}</p>` + opts.map(([v, label]) =>
      `<button data-sub-mode="${v}" aria-pressed="${subtitles === v}">${label}</button>`).join("");
  };

  // ---------- pages ----------
  const updateProgress = () => {
    $("[data-progress]").innerHTML = story.pages.map((_, i) =>
      `<span class="dot ${i === index ? "on" : ""} ${i < index ? "seen" : ""}"></span>`).join("");
  };
  const updateToggle = st => {
    const b = $("[data-toggle]");
    if (!b) return;
    b.innerHTML = st.playing ? icons.pause : icons.play;
    b.setAttribute("aria-label", t(st.playing ? "pause" : st.paused ? "resume" : "play"));
    if (!st.playing) showUI();
  };
  const offState = audio.onChange(updateToggle);

  const showPage = async (i, { narrate = true } = {}) => {
    clearTimeout(turnTimer);
    audio.stop();
    sfx.stop();
    atEnd = false;
    $("[data-end]").hidden = true;
    index = i;
    setProgress(id, i + 1);
    updateProgress();
    sub.innerHTML = "";
    const page = story.pages[i];
    const text = await sceneText(page).catch(() => null);
    if (!alive || index !== i) return;
    animator?.destroy();
    const scene = $("[data-scene]");
    const fresh = document.createElement("div");
    fresh.className = "scene-layer entering";
    const svg = text && makeSVG(text, activeLangs().map(l => page.alt[l]).join(" "));
    if (svg) fresh.appendChild(svg);
    else fresh.innerHTML = `<img src="${page.image}" alt="" width="800" height="600">`;
    scene.querySelectorAll(".scene-layer").forEach(old => { old.classList.add("leaving"); setTimeout(() => old.remove(), 700); });
    scene.appendChild(fresh);
    requestAnimationFrame(() => fresh.classList.remove("entering"));
    animator = svg ? new SceneAnimator(stage, svg, page, getPrefs().animLevel) : null;
    preloadPage(story, story.pages[i + 1]);
    if (narrate && audio.unlocked) play();
  };

  const play = async () => {
    clearTimeout(turnTimer);
    const page = story.pages[index];
    const i = index;
    const finished = await audio.play(clipsFor(story, page), { kind: "narration" });
    if (!finished || !alive || i !== index) return;
    turnTimer = setTimeout(() => {
      if (!alive || i !== index) return;
      if (index + 1 < total) showPage(index + 1); else showEnd();
    }, TURN_DELAY_MS);
  };

  const showEnd = () => {
    atEnd = true;
    setProgress(id, total, true);
    sub.innerHTML = "";
    const end = $("[data-end]");
    end.innerHTML = `<div class="cin-end-card">
      <h2><span class="stars" aria-hidden="true">${icons.star}${icons.star}${icons.star}</span>${T("theEnd")}</h2>
      <div class="cin-end-actions">
        <button class="mode-btn primary" data-again>${icons.replay}<span class="mode-label">${T("watchAgain")}</span></button>
        <button class="mode-btn" data-exit>${icons.close}<span class="mode-label">${T("exitCinema")}</span></button>
      </div></div>`;
    end.hidden = false;
    $("[data-cinema]").classList.remove("ui-hidden");
    sfx.play("chime", { volume: 0.8 });
    audio.play(activeLangs().map(l => ({ lang: l, text: END_TEXT[l], src: story.audio?.theEnd?.[l] })), { kind: "prompt" });
  };

  const go = step => {
    if (atEnd && step < 0) return showPage(total - 1);
    const next = index + step;
    if (next < 0) return;
    if (next >= total) return showEnd();
    showPage(next);
  };

  const exit = () => {
    exitFullscreen();
    navigate(`#/story/${id}`);
  };

  // ---------- events ----------
  const onClick = e => {
    const el = e.target;
    showUI();
    if (el.closest("[data-listen]")) { el.closest("[data-listen]").remove(); play(); return; }
    if (el.closest("[data-exit]")) return exit();
    if (el.closest("[data-again]")) return showPage(0);
    if (el.closest("[data-prev]")) return go(-1);
    if (el.closest("[data-next]")) return go(1);
    if (el.closest("[data-replay]")) return atEnd ? showPage(0) : play();
    if (el.closest("[data-toggle]")) {
      clearTimeout(turnTimer);
      if (audio.state.playing) audio.pause(); else if (audio.state.paused) audio.resume(); else play();
      return;
    }
    if (el.closest("[data-cc]")) { const m = $("[data-menu]"); m.hidden = !m.hidden; ccMenu(); return; }
    const sm = el.closest("[data-sub-mode]");
    if (sm) {
      subtitles = sm.dataset.subMode;
      setPref("subtitles", subtitles);
      $("[data-menu]").hidden = true;
      const cur = audio.clip;
      if (cur?.kind === "narration") showSentence(cur.sentence, cur.lang); else sub.innerHTML = "";
      return;
    }
    if (!el.closest("[data-menu]")) $("[data-menu]").hidden = true;
  };
  const onDown = e => {
    showUI();
    swipeX = e.target.closest("button") ? null : e.clientX;
  };
  const onUp = e => {
    if (swipeX === null) return;
    const dx = e.clientX - swipeX;
    swipeX = null;
    if (Math.abs(dx) > 70) go(dx < 0 ? 1 : -1);
  };
  const onKey = e => {
    showUI();
    if (e.key === "Escape") exit();
    else if (e.key === "ArrowRight") go(1);
    else if (e.key === "ArrowLeft") go(-1);
    else if (e.key === " ") { e.preventDefault(); $("[data-toggle]")?.click(); }
  };
  const onVisible = async () => {
    if (!document.hidden && "wakeLock" in navigator && !wakeLock) {
      try { wakeLock = await navigator.wakeLock.request("screen"); wakeLock.addEventListener?.("release", () => { wakeLock = null; }); } catch { /* not allowed */ }
    }
  };

  root.addEventListener("click", onClick);
  root.addEventListener("pointerdown", onDown);
  root.addEventListener("pointerup", onUp);
  document.addEventListener("keydown", onKey);
  document.addEventListener("visibilitychange", onVisible);
  onVisible();                                    // keep the screen awake while watching

  // Gentle tip for phones held upright.
  if (matchMedia("(orientation: portrait) and (max-width: 700px)").matches) {
    const hint = $("[data-rotate]");
    hint.hidden = false;
    setTimeout(() => { hint.hidden = true; }, 4500);
  }

  showUI();
  showPage(index);

  return {
    unmount() {
      alive = false;
      clearTimeout(turnTimer); clearTimeout(hideTimer);
      animator?.destroy();
      sfx.stop();
      offClip(); offState();
      root.removeEventListener("click", onClick);
      root.removeEventListener("pointerdown", onDown);
      root.removeEventListener("pointerup", onUp);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", onVisible);
      try { wakeLock?.release(); } catch { /* ignore */ }
      document.documentElement.classList.remove("in-cinema");
      exitFullscreen();
    },
    onLangChange() {
      document.querySelectorAll("[data-cinema] .lang-btn").forEach(b => b.setAttribute("aria-pressed", b.dataset.setLang === getMode()));
      if (atEnd) showEnd(); else showPage(index);
    }
  };
}
