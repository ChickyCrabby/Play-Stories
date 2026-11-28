// Play Stories – Bedtime mode: a calm, dark, hands-free story before sleep.
// • Start screen (#/bedtime): choose a story and the parent settings – pictures or listen only,
//   turn pages by itself, sleep timer, words on screen. Settings are remembered on this device.
// • Player (#/bedtime/<story>/<page>): one soft narrator for every line (separate slower bedtime
//   recordings; falls back to the normal narration while they are missing), dimmed pictures with the
//   "calm" animation profile only (slow breathing, no blinking, no story actions), slow cross-fades,
//   no sound effects, no quizzes, no games, no celebrations.
// • Listen only: a dark screen with a moon; narration may continue while the screen is locked
//   (where the browser allows it).
// • Sleep timer: when the time is up the current sentence finishes, then "Good night" is said and
//   the screen goes dark. Without a timer the story ends the same gentle way.
import { T, t, L, esc, activeLangs, HTML_LANG, getMode } from "./i18n.js?v=0.9.0";
import { getPrefs, setPref, setProgress } from "./storage.js?v=0.9.0";
import { audio } from "./audio.js?v=0.9.0";
import { sfx } from "./sfx.js?v=0.9.0";
import { icons } from "./icons.js?v=0.9.0";
import { getStory, getLibrary, header, langSwitcher, navigate } from "./app.js?v=0.9.0";
import { notFoundView } from "./views.js?v=0.9.0";
import { SceneAnimator, makeSVG } from "./animation.js?v=0.9.0";
import { clipsFor, sceneText, pageImagesReady, preloadPage } from "./story-helpers.js?v=0.9.0";
import { ver } from "./version.js?v=0.9.0";

const HIDE_AFTER_MS = 5000;
const TURN_DELAY_MS = 4000;          // a slower rhythm than Story Cinema
const TIMERS = [0, 5, 10, 15, 20];   // minutes; 0 = until the end of the story

/** Bedtime recording for a sentence (same name in a bedtime/ folder). */
const bedSrc = (src, sid) => src ? src.replace(`/${sid}/`, `/${sid}/bedtime/`) : src;

// ---------------------------------------------------------------- start screen
export async function bedtimeHomeView(root) {
  const lib = await getLibrary();
  document.documentElement.classList.add("in-bedtime");
  const render = () => {
    const p = getPrefs();
    const seg = (key, val, icon, label) =>
      `<button class="bed-opt" data-pref="${key}" data-val="${val}" aria-pressed="${String(p[key]) === String(val)}">${icon || ""}<span>${label}</span></button>`;
    const cards = lib.stories.filter(s => s.status === "available").map(s =>
      `<a class="bed-card" href="#/bedtime/${s.id}/1">
        <div class="bed-cover"><img src="${ver(s.cover)}" alt="" width="800" height="600"></div>
        <div class="bed-card-body"><h2>${L(s.title, { cls: "card-title-line" })}</h2>
          <span class="bed-go">${icons.moon}${T("bedStart")}</span></div></a>`).join("");
    root.innerHTML = `${header({ backHref: "#/" })}
    <main class="bed-home">
      <div class="bed-sky" aria-hidden="true">${stars(14)}</div>
      <h1 class="bed-h1">${icons.moon}${T("bedTitle")}</h1>
      <p class="bed-lead">${T("bedSub")}</p>
      <div class="bed-cards">${cards}</div>
      <section class="bed-settings" aria-label="${t("parents")}">
        <div class="bed-row">${seg("bedListen", false, icons.picture, T("bedPictures"))}${seg("bedListen", true, icons.headphones, T("bedListen"))}</div>
        <div class="bed-row"><span class="bed-label">${icons.next}${T("bedAutoTurn")}</span>
          ${seg("bedAutoTurn", true, "", T("on"))}${seg("bedAutoTurn", false, "", T("off"))}</div>
        <div class="bed-row"><span class="bed-label">${icons.timer}${T("bedTimer")}</span>
          ${TIMERS.map(m => seg("bedTimer", m, "", m ? T("minutes", { n: m }) : T("bedTimerOff"))).join("")}</div>
        <div class="bed-row"><span class="bed-label">${icons.cc}${T("bedSubtitles")}</span>
          ${seg("bedSubs", true, "", T("on"))}${seg("bedSubs", false, "", T("off"))}</div>
      </section>
    </main>`;
  };
  const onClick = e => {
    const b = e.target.closest("[data-pref]");
    if (!b) return;
    const v = b.dataset.val;
    setPref(b.dataset.pref, v === "true" ? true : v === "false" ? false : Number(v));
    render();
  };
  render();
  root.addEventListener("click", onClick);
  return {
    unmount() { root.removeEventListener("click", onClick); document.documentElement.classList.remove("in-bedtime"); },
    onLangChange: render
  };
}

const stars = n => Array.from({ length: n }, (_, i) =>
  `<span class="bed-star" style="--x:${(i * 37) % 100}%;--y:${(i * 23) % 60}%;--i:${i}"></span>`).join("");

// ---------------------------------------------------------------- player
export async function bedtimeView(root, id, pageParam) {
  const story = await getStory(id);
  if (!story) return notFoundView(root);
  const total = story.pages.length;
  const prefs = getPrefs();
  const listenOnly = !!prefs.bedListen, autoTurn = prefs.bedAutoTurn !== false, showSubs = !!prefs.bedSubs;
  let index = Math.min(Math.max(parseInt(pageParam, 10) || 1, 1), total) - 1;
  let animator = null, alive = true, turnTimer = null, hideTimer = null, tickTimer = null, wakeLock = null;
  let auto = false, gap = false, gapHeld = false, waitingNext = false, showToken = 0, atNight = false, sleepy = false;
  let introDone = index > 0;
  const timerMin = Number(prefs.bedTimer) || 0;
  const timerEnd = timerMin ? Date.now() + timerMin * 60000 : 0;

  // Bedtime recordings are already slow: play them at normal speed, restore the parent setting after.
  const prevSpeed = audio.speed;
  audio.configure({ speed: "normal" });
  audio.keepInBackground = true;                // bedtime: keep reading when the screen locks (both modes)
  sfx.stop();

  document.documentElement.classList.add("in-bedtime", "in-cinema");
  root.innerHTML = `
  <div class="bedtime ${listenOnly ? "listen-only" : ""}" data-bed>
    <div class="bed-frame">
      <figure class="stage bed-stage" data-stage ${listenOnly ? "hidden" : ""}><div class="scene" data-scene></div><div class="bed-veil"></div></figure>
      <div class="bed-listen" ${listenOnly ? "" : "hidden"}>
        <div class="bed-sky" aria-hidden="true">${stars(18)}</div>
        <div class="bed-moon" aria-hidden="true">${icons.moon}</div>
        <p class="bed-listen-title">${L(story.title, { cls: "title-line" })}</p>
        <p class="bed-listen-note">${T("bedListening")}</p>
      </div>
      <div class="bed-sub" data-sub aria-live="polite"></div>
    </div>
    <div class="bed-ui" data-ui>
      <div class="bed-top">
        <button class="bed-btn" data-exit aria-label="${t("exitCinema")}">${icons.close}</button>
        <div class="progress" data-progress></div>
        <span class="bed-timer" data-timer ${timerMin ? "" : "hidden"}>${icons.timer}<span data-timer-text></span></span>
        ${langSwitcher(true)}
      </div>
      <div class="bed-bottom">
        <button class="bed-btn" data-prev aria-label="${t("previous")}">${icons.back}</button>
        <button class="bed-btn big" data-toggle aria-label="${t("play")}">${icons.play}</button>
        <button class="bed-btn" data-next aria-label="${t("next")}">${icons.next}</button>
      </div>
    </div>
    <div class="bed-night" data-night hidden></div>
    ${audio.unlocked ? "" : `<button class="listen-overlay bed-start" data-listen>${icons.moon}<span>${T("tapToListen")}</span></button>`}
  </div>`;
  const $ = s => root.querySelector(s);
  const stage = $("[data-stage]");
  const sub = $("[data-sub]");

  // ---------- controls ----------
  const isPlaying = (st = audio.state) => st.playing || gap || (auto && !st.paused && !gapHeld);
  const showUI = () => {
    $("[data-bed]").classList.remove("ui-hidden");
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => { if (isPlaying() || listenOnly) $("[data-bed]")?.classList.add("ui-hidden"); }, HIDE_AFTER_MS);
  };
  const updateToggle = (st = audio.state) => {
    const b = $("[data-toggle]");
    if (!b) return;
    const playing = isPlaying(st);
    $("[data-bed]").dataset.state = atNight ? "night" : st.paused || gapHeld ? "paused" : gap ? "gap" : waitingNext ? "waiting" : playing ? "playing" : "idle";
    b.innerHTML = playing ? icons.pause : icons.play;
    b.setAttribute("aria-label", t(playing ? "pause" : st.paused || gapHeld ? "resume" : "play"));
    $("[data-next]")?.classList.toggle("glow", waitingNext);
    if (!playing) showUI();
  };
  const offState = audio.onChange(st => updateToggle(st));
  const updateProgress = () => {
    $("[data-progress]").innerHTML = story.pages.map((_, i) => `<span class="dot ${i === index ? "on" : ""} ${i < index ? "seen" : ""}"></span>`).join("");
  };
  const updateTimer = () => {
    if (!timerEnd) return;
    const left = Math.max(0, Math.ceil((timerEnd - Date.now()) / 60000));
    const el = $("[data-timer-text]");
    if (el) el.textContent = t("minutes", { n: left });
    if (Date.now() >= timerEnd && !sleepy && !atNight) {
      sleepy = true;                                  // finish the current sentence, then good night
      if (gap || gapHeld || waitingNext || !audio.state.playing) goodNight();
    }
  };

  // ---------- subtitles (spoken language only) ----------
  const offClip = audio.onClip(({ type, clip }) => {
    if (type === "end" && sleepy && !atNight && clip.kind === "narration") { audio.stop(); goodNight(); return; }
    if (!showSubs || clip.kind !== "narration" || clip.pageId !== story.pages[index].id) return;
    if (type === "start") {
      const s = story.pages[index].sentences.find(x => x.id === clip.sentence);
      sub.innerHTML = s ? `<span class="bed-line txt-${clip.lang}" lang="${HTML_LANG[clip.lang]}">${esc(s.text[clip.lang])}</span>` : "";
    }
  });

  // ---------- pages ----------
  const cancelTurn = () => { clearTimeout(turnTimer); gap = false; };
  const clips = page => clipsFor(story, page).map(c => {
    const b = bedSrc(c.src, story.id);
    return audio.hasFile(b) ? { ...c, src: b, speaker: "narrator", pitch: undefined, rate: undefined } : c;
  });
  const introClips = () => activeLangs().map(l => ({ lang: l, text: story.bedtime?.intro?.[l], src: `assets/audio/${l}/${story.id}/bedtime/intro.mp3` }))
    .filter(c => c.text && audio.hasFile(c.src));

  const showPage = async (i, { narrate = true } = {}) => {
    const token = ++showToken;
    cancelTurn(); gapHeld = false; waitingNext = false;
    audio.stop();
    index = i;
    setProgress(id, i + 1);
    const want = `#/bedtime/${id}/${i + 1}`;
    if (location.hash !== want) history.replaceState(history.state, "", want);
    updateProgress(); updateToggle();
    const page = story.pages[i];
    if (!listenOnly) {
      const [text] = await Promise.all([sceneText(page).catch(() => null), pageImagesReady(page)]);
      if (!alive || token !== showToken) return;
      animator?.destroy();
      const scene = $("[data-scene]");
      const fresh = document.createElement("div");
      fresh.className = "scene-layer entering";
      const svg = text && makeSVG(text, activeLangs().map(l => page.alt[l]).join(" "));
      if (svg) fresh.appendChild(svg);
      scene.querySelectorAll(".scene-layer").forEach(old => { old.classList.add("leaving"); setTimeout(() => old.remove(), 1400); });
      scene.appendChild(fresh);
      requestAnimationFrame(() => requestAnimationFrame(() => fresh.classList.remove("entering")));
      animator = svg ? new SceneAnimator(stage, svg, page, "calm", { quiet: true }) : null;
      preloadPage(story, story.pages[i + 1]);
    }
    if (!alive || token !== showToken) return;
    sub.innerHTML = "";
    if (narrate && audio.unlocked) play();
  };

  const play = async () => {
    cancelTurn(); gapHeld = false; waitingNext = false; auto = true;
    if (sleepy) return goodNight();
    const i = index, token = showToken;
    const list = [...(introDone ? [] : introClips()), ...clips(story.pages[i])];
    introDone = true;
    const finished = await audio.play(list, { kind: "narration" });
    if (!alive || i !== index || token !== showToken || atNight) return;
    if (!finished) { auto = false; updateToggle(); return; }
    if (sleepy) return goodNight();
    if (i + 1 >= total) return goodNight();
    if (autoTurn) {
      gap = true; updateToggle();
      if (document.hidden) audio.keepAlive();
      turnTimer = setTimeout(() => {
        gap = false;
        if (!alive || i !== index || token !== showToken) return;
        showPage(i + 1);
      }, TURN_DELAY_MS);
    } else { auto = false; waitingNext = true; updateToggle(); }
  };

  const pauseAll = () => {
    auto = false;
    if (gap) { cancelTurn(); gapHeld = true; animator?.pause(false); updateToggle(); return; }
    if (audio.state.playing) audio.pause();
  };

  // ---------- the end: good night ----------
  const goodNight = async () => {
    if (atNight) return;
    atNight = true; auto = false; sleepy = false;
    cancelTurn(); showToken++;
    audio.stop();
    setProgress(id, total, index + 1 >= total);
    sub.innerHTML = "";
    const night = $("[data-night]");
    night.innerHTML = `<div class="bed-sky" aria-hidden="true">${stars(22)}</div>
      <div class="bed-moon big" aria-hidden="true">${icons.moon}</div>
      <h2 class="bed-gn">${T("goodNight")}</h2><p class="bed-sd">${T("sweetDreams")}</p>
      <div class="bed-night-actions">
        <button class="bed-small" data-again>${icons.replay}<span>${T("readAgain")}</span></button>
        <button class="bed-small" data-exit>${icons.close}<span>${t("exitCinema")}</span></button>
      </div>`;
    night.hidden = false;
    requestAnimationFrame(() => night.classList.add("on"));
    updateToggle();
    try { await wakeLock?.release(); } catch { /* ignore */ }
    wakeLock = null;
    const gn = activeLangs().map(l => ({ lang: l, text: story.bedtime?.goodnight?.[l], src: `assets/audio/${l}/${story.id}/bedtime/goodnight.mp3` }))
      .filter(c => c.text);
    audio.play(gn, { kind: "prompt" });
    // After a while the night screen dims to almost black, so the screen can rest.
    setTimeout(() => { if (alive) night.classList.add("deep"); }, 12000);
  };

  const again = () => {
    const night = $("[data-night]");
    night.hidden = true; night.classList.remove("on", "deep");
    atNight = false; sleepy = false; introDone = false;
    showPage(0);
  };

  // ---------- events ----------
  const onClick = e => {
    const el = e.target;
    showUI();
    if (el.closest("[data-listen]")) { el.closest("[data-listen]").remove(); requestWake(); play(); return; }
    if (el.closest("[data-exit]")) return navigate("#/bedtime");
    if (el.closest("[data-again]")) return again();
    if (atNight) return;
    if (el.closest("[data-prev]")) return index > 0 && showPage(index - 1);
    if (el.closest("[data-next]")) return index + 1 < total ? showPage(index + 1) : goodNight();
    if (el.closest("[data-toggle]")) {
      if (audio.state.playing || gap) return pauseAll();
      if (audio.state.paused) { auto = true; return audio.resume(); }
      if (gapHeld) { gapHeld = false; animator?.resume(); return showPage(index + 1); }
      if (waitingNext) return index + 1 < total ? showPage(index + 1) : goodNight();
      return play();
    }
  };
  const requestWake = async () => {
    if (listenOnly || atNight || document.hidden || !("wakeLock" in navigator) || wakeLock) return;
    try { wakeLock = await navigator.wakeLock.request("screen"); wakeLock.addEventListener?.("release", () => { wakeLock = null; }); } catch { /* not allowed */ }
  };
  const onVisible = () => {
    if (document.hidden) { if (gap) audio.keepAlive(); return; }   // keep going while the screen is locked
    showUI(); requestWake(); updateTimer();
  };
  const onKey = e => {
    showUI();
    if (e.key === "Escape") navigate("#/bedtime");
    else if (e.key === " ") { e.preventDefault(); $("[data-toggle]")?.click(); }
  };

  const onDown = () => showUI();              // any touch brings the controls back
  root.addEventListener("pointerdown", onDown);

  // Lock screen / Control Centre: story title, cover and play / pause / previous / next.
  const ms = navigator.mediaSession;
  const setSession = () => {
    if (!ms) return;
    try {
      ms.metadata = new MediaMetadata({ title: story.title[getMode() === "zh" ? "zh" : "en"], artist: "Play Stories · 故事乐园",
        album: t("bedTitle"), artwork: [{ src: new URL(ver(story.cover), location.href).href, sizes: "1200x900", type: "image/webp" }] });
      const h = {
        play: () => { if (atNight) return; if (audio.state.paused) { auto = true; audio.resume(); } else if (gapHeld) { gapHeld = false; showPage(index + 1); } else if (!isPlaying()) play(); },
        pause: () => pauseAll(),
        previoustrack: () => { if (!atNight && index > 0) showPage(index - 1); },
        nexttrack: () => { if (!atNight) (index + 1 < total ? showPage(index + 1) : goodNight()); }
      };
      for (const [k, fn] of Object.entries(h)) { try { ms.setActionHandler(k, fn); } catch { /* not supported */ } }
    } catch { /* ignore */ }
  };
  const offSession = audio.onChange(st => { try { if (ms) ms.playbackState = isPlaying(st) ? "playing" : "paused"; } catch { /* ignore */ } });
  setSession();
  root.addEventListener("click", onClick);
  document.addEventListener("visibilitychange", onVisible);
  document.addEventListener("keydown", onKey);
  tickTimer = setInterval(updateTimer, 1000);
  updateTimer();
  requestWake();
  showUI();
  showPage(index);

  return {
    unmount() {
      alive = false;
      cancelTurn(); clearTimeout(hideTimer); clearInterval(tickTimer);
      animator?.destroy();
      offClip(); offState(); offSession();
      if (ms) { try { ms.metadata = null; ["play", "pause", "previoustrack", "nexttrack"].forEach(k => ms.setActionHandler(k, null)); } catch { /* ignore */ } }
      audio.keepInBackground = false;
      audio.configure({ speed: prevSpeed });
      root.removeEventListener("click", onClick);
      root.removeEventListener("pointerdown", onDown);
      document.removeEventListener("visibilitychange", onVisible);
      document.removeEventListener("keydown", onKey);
      try { wakeLock?.release(); } catch { /* ignore */ }
      document.documentElement.classList.remove("in-bedtime", "in-cinema");
    },
    onLangChange() {
      root.querySelectorAll("[data-bed] .lang-btn").forEach(b => b.setAttribute("aria-pressed", b.dataset.setLang === getMode()));
      if (!atNight) showPage(index);
    }
  };
}
