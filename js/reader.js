// Play Stories – reusable story reader: "Read to Me" and "Read & Play".
// One renderer for every story. Illustrations are inlined as layered SVG so the animation
// engine can move characters and objects in time with the narration.
import { ver } from "./version.js?v=0.8.0";
import { T, t, L, esc, activeLangs, HTML_LANG } from "./i18n.js?v=0.8.0";
import { getPrefs, setProgress } from "./storage.js?v=0.8.0";
import { audio } from "./audio.js?v=0.8.0";
import { sfx } from "./sfx.js?v=0.8.0";
import { icons } from "./icons.js?v=0.8.0";
import { getStory, langSwitcher, navigate } from "./app.js?v=0.8.0";
import { notFoundView } from "./views.js?v=0.8.0";
import { SceneAnimator, loadSVG, makeSVG } from "./animation.js?v=0.8.0";
import { clipsFor, sentencesHTML, bindHighlight, fitText, preloadPage, vocabSrc, sceneText, pageImagesReady } from "./story-helpers.js?v=0.8.0";
import { createActivity } from "./activities.js?v=0.8.0";

const END_TEXT = { en: "The end!", zh: "故事讲完啦！" };

/** mode: "read" (Read to Me) | "play" (Read & Play) */
export async function readerView(root, id, pageParam, mode = "read") {
  const story = await getStory(id);
  if (!story) return notFoundView(root);
  const total = story.pages.length;
  const base = mode === "play" ? "play" : "read";

  if (pageParam === "end") return endView(root, story, base);

  const n = parseInt(pageParam, 10);
  if (!(n >= 1 && n <= total)) { location.replace(`#/${base}/${id}/1`); return null; }
  const page = story.pages[n - 1];
  setProgress(id, n);
  // Picture files first (max 1.2 s; usually already preloaded by the previous page) – no half-loaded scenes.
  const [svgText] = await Promise.all([sceneText(page).catch(() => null), pageImagesReady(page, 1200)]);

  let autoTimer = null, bubbleTimer = null, swipeX = null, alive = true, animator = null, activity = null;
  const href = p => (p > total ? `#/${base}/${id}/end` : `#/${base}/${id}/${p}`);

  // ---------- render ----------
  const render = () => {
    const dots = story.pages.map((_, i) =>
      `<span class="dot ${i + 1 === n ? "on" : ""} ${i + 1 < n ? "seen" : ""}"></span>`).join("");
    const hotspots = mode === "play" ? "" : (page.vocab || []).filter(v => v.hotspot).map(v =>
      `<button class="hotspot" data-vocab="${v.id}" style="left:${v.hotspot.x}%;top:${v.hotspot.y}%;--r:${v.hotspot.r}"
        aria-label="${esc(activeLangs().map(l => v.word[l]).join(" · "))}"></button>`).join("");
    const chips = (page.vocab || []).map(v =>
      `<button class="chip" data-vocab="${v.id}">${icons.sound}${L(v.word, { cls: "chip-word" })}</button>`).join("");

    root.innerHTML = `
    <div class="reader mode-${mode}" style="--card:${story.theme.color}">
      <div class="reader-top">
        <a class="icon-btn" href="#/story/${id}" aria-label="${t("back")}">${icons.home}</a>
        <div class="progress" role="img" aria-label="${t("pageOf", { n, t: total })}">${dots}</div>
        ${langSwitcher(true)}
      </div>
      <div class="reader-body">
        <figure class="stage" data-stage>
          <div class="scene" data-scene></div>
          ${hotspots}
          <div class="bubble" data-bubble hidden></div>
          <p class="audio-status" data-status hidden></p>
          ${mode === "play" && page.activity ? `<button class="play-star" data-start-activity aria-label="${t("readAndPlay")}">${icons.star}</button>` : ""}
          ${audio.unlocked ? "" : `<button class="listen-overlay" data-listen>${icons.play}<span>${T("tapToListen")}</span></button>`}
        </figure>
        <div class="reader-side">
          <div class="text-card" data-text-card>
            <div class="story-text" data-story-text>${sentencesHTML(page)}</div>
            ${chips ? `<div class="vocab-row" aria-label="${t("words")}">${chips}</div>` : ""}
          </div>
          <div class="controls">
            ${n > 1 ? `<a class="ctrl" href="${href(n - 1)}" aria-label="${t("previous")}">${icons.back}</a>`
                    : `<a class="ctrl" href="#/story/${id}" aria-label="${t("back")}">${icons.back}</a>`}
            <button class="ctrl" data-replay aria-label="${t("replay")}">${icons.replay}</button>
            <button class="ctrl play" data-toggle aria-label="${t("play")}">${icons.play}</button>
            <a class="ctrl next" data-next href="${href(n + 1)}" aria-label="${t("next")}">${icons.next}</a>
          </div>
        </div>
      </div>
    </div>`;
    mountScene();
    updateAudioUI(audio.state);
    requestAnimationFrame(fit);
  };

  // Fit the words without scrolling; on very small screens drop the word buttons (the picture spots remain).
  const fit = () => {
    const card = root.querySelector("[data-text-card]"), text = root.querySelector("[data-story-text]");
    if (!card) return;
    card.classList.remove("compact");
    fitText(card, text, { min: 16 });
    if (card.scrollHeight > card.clientHeight + 1 && card.querySelector(".vocab-row")) {
      card.classList.add("compact");
      fitText(card, text, { min: 14 });
    }
  };

  // ---------- picture + animation ----------
  const altText = () => activeLangs().map(l => page.alt[l]).join(" ");
  const mountScene = () => {
    animator?.destroy();
    animator = null;
    const scene = root.querySelector("[data-scene]");
    const svg = svgText && makeSVG(svgText, altText());
    if (svg) {
      scene.appendChild(svg);
      animator = new SceneAnimator(root.querySelector("[data-stage]"), svg, page, getPrefs().animLevel, { touch: mode === "play" });
    } else {                                   // fallback: plain picture, story still works
      scene.innerHTML = `<img src="${page.image}" alt="${esc(altText())}" width="800" height="600" draggable="false">`;
    }
    const wasStarted = activity?.started, wasDone = activity?.done;
    activity?.destroy();
    activity = mode === "play" ? createActivity({
      stage: root.querySelector("[data-stage]"), choicesHost: root.querySelector("[data-text-card]"), story, page, animator,
      onDone: () => root.querySelector("[data-next]")?.classList.add("pulse")
    }) : null;
    if (activity && wasStarted && !wasDone) activity.start();
  };

  // ---------- audio ----------
  const updateAudioUI = st => {
    const toggle = root.querySelector("[data-toggle]");
    if (toggle) {
      toggle.innerHTML = st.playing ? icons.pause : icons.play;
      toggle.setAttribute("aria-label", t(st.playing ? "pause" : st.paused ? "resume" : "play"));
      toggle.classList.toggle("is-playing", !!st.playing);
      toggle.classList.toggle("is-paused", !!st.paused);
    }
    const status = root.querySelector("[data-status]");
    if (status) {
      const key = st.source === "preview" ? "previewVoice" : st.source === "missing" ? "noAudioYet" : null;
      status.hidden = !key;
      status.className = `audio-status ${st.source || ""}`;
      if (key) status.innerHTML = `${icons.sound}${T(key)}`;
    }
  };
  const offState = audio.onChange(updateAudioUI);
  const offHighlight = bindHighlight(root, page.id);

  const narrate = async () => {
    clearTimeout(autoTimer);
    const finished = await audio.play(clipsFor(story, page), { kind: "narration" });
    if (!finished || !alive) return;
    if (mode === "play") { if (activity && !activity.started) activity.start(); return; }
    if (getPrefs().autoTurn) autoTimer = setTimeout(() => { if (alive && !document.hidden) navigate(href(n + 1)); }, 2800);
  };

  // Speak a word and show its bubble. `pos` = {x, y} in % of the picture.
  const speakWord = (wid, word, pinyin, pos) => {
    clearTimeout(autoTimer);
    audio.play(activeLangs().map(l => ({ lang: l, text: word[l], src: vocabSrc(l, wid) })), { kind: "word" });
    const bubble = root.querySelector("[data-bubble]");
    if (bubble && pos) {
      bubble.innerHTML = activeLangs().map(l =>
        `<span class="bw txt-${l}" lang="${HTML_LANG[l]}">${esc(word[l])}${l === "zh" && pinyin ? `<small>${esc(pinyin)}</small>` : ""}</span>`).join("");
      bubble.style.left = `${Math.min(Math.max(pos.x, 16), 84)}%`;
      bubble.style.top = `${pos.y}%`;
      bubble.classList.toggle("below", pos.y < 35);
      bubble.hidden = false;
      bubble.classList.remove("pop"); void bubble.offsetWidth; bubble.classList.add("pop");
      clearTimeout(bubbleTimer);
      bubbleTimer = setTimeout(() => { bubble.hidden = true; }, 2600);
    }
  };

  const sayWord = (vid, anchor) => {
    const v = page.vocab.find(x => x.id === vid);
    if (!v) return;
    speakWord(v.id, v.word, v.pinyin, v.hotspot);
    if (v.target) animator?.tapId(v.target);
    root.querySelectorAll(`[data-vocab="${vid}"]`).forEach(el => {
      el.classList.remove("boing"); void el.offsetWidth; el.classList.add("boing");
    });
    anchor?.blur?.();
  };

  // Child tapped part of the picture.
  const tapLayer = (layer, e) => {
    if (activity?.onTap(layer)) return;          // Read & Play activity first
    animator?.tap(layer);                         // reaction (Interactive level / Read & Play)
    const type = layer.dataset.tap, lid = layer.dataset.id;
    const v = (page.vocab || []).find(x => x.target === lid) || (page.vocab || []).find(x => x.id === type);
    const g = story.glossary?.[type];
    const r = root.querySelector("[data-stage]").getBoundingClientRect();
    const pos = { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 };
    if (v) speakWord(v.id, v.word, v.pinyin, pos);
    else if (g) speakWord(type, g, g.pinyin, pos);
  };

  // ---------- events ----------
  const onClick = e => {
    const el = e.target;
    if (el.closest("[data-listen]")) { el.closest("[data-listen]").remove(); narrate(); return; }
    if (el.closest("[data-replay]")) { narrate(); return; }
    if (el.closest("[data-toggle]")) {
      if (audio.state.playing) { clearTimeout(autoTimer); audio.pause(); }
      else if (audio.state.paused) audio.resume();
      else narrate();
      return;
    }
    if (el.closest("[data-start-activity]")) { audio.stop(); activity?.started ? activity.replayPrompt() : activity?.start(); return; }
    if (activity && activity.onClick(e)) return;
    const v = el.closest("[data-vocab]");
    if (v) { sayWord(v.dataset.vocab, v); return; }
    const layer = el.closest("[data-scene] [data-tap]");
    if (layer) { tapLayer(layer, e); return; }
    if (el.closest("a.ctrl, a.icon-btn")) clearTimeout(autoTimer);
  };
  const onDown = e => {
    clearTimeout(autoTimer);
    if (e.target.closest("[data-stage]") && !e.target.closest("button:not([data-listen])")) swipeX = e.clientX; else swipeX = null;
  };
  const onUp = e => {
    if (swipeX === null) return;
    const dx = e.clientX - swipeX;
    swipeX = null;
    if (Math.abs(dx) > 60) navigate(dx < 0 ? href(n + 1) : (n > 1 ? href(n - 1) : `#/story/${id}`));
  };
  const onKey = e => {
    if (e.key === "ArrowRight") navigate(href(n + 1));
    else if (e.key === "ArrowLeft" && n > 1) navigate(href(n - 1));
    else if (e.key === " ") { e.preventDefault(); root.querySelector("[data-toggle]")?.click(); }
  };
  const onResize = () => fit();
  const onHidden = () => { if (document.hidden) clearTimeout(autoTimer); };   // never turn pages in the background

  render();
  root.addEventListener("click", onClick);
  root.addEventListener("pointerdown", onDown);
  root.addEventListener("pointerup", onUp);
  document.addEventListener("keydown", onKey);
  window.addEventListener("resize", onResize);
  document.addEventListener("visibilitychange", onHidden);
  preloadPage(story, story.pages[n]);            // next page: picture, narration, sounds

  if (audio.unlocked) narrate();

  return {
    unmount() {
      alive = false;
      clearTimeout(autoTimer); clearTimeout(bubbleTimer);
      animator?.destroy();
      activity?.destroy();
      sfx.stop();
      offState(); offHighlight();
      root.removeEventListener("click", onClick);
      root.removeEventListener("pointerdown", onDown);
      root.removeEventListener("pointerup", onUp);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onHidden);
    },
    // Keep the same page, stop old audio (already done by app), re-render and read in the new language.
    onLangChange() {
      clearTimeout(autoTimer); render();
      if (activity?.started) activity.replayPrompt(); else if (audio.unlocked) narrate();
    }
  };
}

// ---------- "The End" ----------
async function endView(root, story, base) {
  setProgress(story.id, story.pages.length, true);
  const render = () => {
    root.innerHTML = `
    <div class="reader end" style="--card:${story.theme.color}">
      <div class="reader-top">
        <a class="icon-btn" href="#/story/${story.id}" aria-label="${t("back")}">${icons.home}</a>
        <div></div>${langSwitcher(true)}
      </div>
      <main class="end-body">
        <div class="end-cover"><img src="${ver(story.cover)}" alt="" width="800" height="600"></div>
        <h1 class="end-title"><span class="stars" aria-hidden="true">${icons.star}${icons.star}${icons.star}</span>${T("theEnd")}</h1>
        <div class="end-actions three">
          <a class="mode-btn primary" href="#/${base}/${story.id}/1">${icons.replay}<span class="mode-label">${T("readAgain")}</span></a>
          ${story.learn ? `<a class="mode-btn m-games" href="#/learn/${story.id}">${icons.puzzle}<span class="mode-label">${T("miniGames")}</span></a>` : ""}
          <a class="mode-btn" href="#/">${icons.book}<span class="mode-label">${T("moreStories")}</span></a>
        </div>
      </main>
    </div>`;
  };
  const sayEnd = () => {
    sfx.play("chime", { volume: 0.8 });
    audio.play(activeLangs().map(l => ({ lang: l, text: END_TEXT[l], src: story.audio?.theEnd?.[l] })), { kind: "prompt" });
  };
  render();
  if (audio.unlocked) sayEnd();
  return { onLangChange() { render(); sayEnd(); } };
}
