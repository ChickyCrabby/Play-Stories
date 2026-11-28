// Play Stories – reusable story reader ("Read to Me").
// One renderer for every story: reads pages from the story JSON.
// Illustrations are inlined as layered SVG so the animation engine can move characters and objects.
import { T, t, L, esc, activeLangs, HTML_LANG } from "./i18n.js";
import { getPrefs, setProgress } from "./storage.js";
import { audio } from "./audio.js";
import { icons } from "./icons.js";
import { getStory, langSwitcher, navigate } from "./app.js";
import { notFoundView } from "./views.js";
import { SceneAnimator, loadSVG, makeSVG } from "./animation.js";

const END_TEXT = { en: "The end!", zh: "故事讲完啦！" };

const vocabSrc = (lang, id) => `assets/audio/${lang}/vocab/${id}.mp3`;

export async function readerView(root, id, pageParam) {
  const story = await getStory(id);
  if (!story) return notFoundView(root);
  const total = story.pages.length;

  if (pageParam === "end") return endView(root, story);

  const n = parseInt(pageParam, 10);
  if (!(n >= 1 && n <= total)) { location.replace(`#/read/${id}/1`); return null; }
  const page = story.pages[n - 1];
  setProgress(id, n);
  const svgText = await loadSVG(page.image).catch(() => null);

  let autoTimer = null, bubbleTimer = null, swipeX = null, alive = true, animator = null;
  const href = p => (p > total ? `#/read/${id}/end` : `#/read/${id}/${p}`);

  // ---------- render ----------
  const render = () => {
    const dots = story.pages.map((_, i) =>
      `<span class="dot ${i + 1 === n ? "on" : ""} ${i + 1 < n ? "seen" : ""}"></span>`).join("");
    const hotspots = (page.vocab || []).filter(v => v.hotspot).map(v =>
      `<button class="hotspot" data-vocab="${v.id}" style="left:${v.hotspot.x}%;top:${v.hotspot.y}%;--r:${v.hotspot.r}"
        aria-label="${esc(activeLangs().map(l => v.word[l]).join(" · "))}"></button>`).join("");
    const chips = (page.vocab || []).map(v =>
      `<button class="chip" data-vocab="${v.id}">${icons.sound}${L(v.word, { cls: "chip-word" })}</button>`).join("");

    root.innerHTML = `
    <div class="reader" style="--card:${story.theme.color}">
      <div class="reader-top">
        <a class="icon-btn" href="#/" aria-label="${t("home")}">${icons.home}</a>
        <div class="progress" role="img" aria-label="${t("pageOf", { n, t: total })}">${dots}</div>
        ${langSwitcher(true)}
      </div>
      <div class="reader-body">
        <figure class="stage" data-stage>
          <div class="scene" data-scene></div>
          ${hotspots}
          <div class="bubble" data-bubble hidden></div>
          <p class="audio-status" data-status hidden></p>
          ${audio.unlocked ? "" : `<button class="listen-overlay" data-listen>${icons.play}<span>${T("tapToListen")}</span></button>`}
        </figure>
        <div class="reader-side">
          <div class="text-card">
            <p class="story-text">${L(page.text, { cls: "line" })}</p>
            ${chips ? `<div class="vocab-row" aria-label="${t("words")}">${chips}</div>` : ""}
          </div>
          <div class="controls">
            ${n > 1 ? `<a class="ctrl" href="${href(n - 1)}" aria-label="${t("previous")}">${icons.back}</a>`
                    : `<a class="ctrl" href="#/story/${id}" aria-label="${t("back")}">${icons.back}</a>`}
            <button class="ctrl" data-replay aria-label="${t("replay")}">${icons.replay}</button>
            <button class="ctrl play" data-toggle aria-label="${t("play")}">${icons.play}</button>
            <a class="ctrl next" href="${href(n + 1)}" aria-label="${t("next")}">${icons.next}</a>
          </div>
        </div>
      </div>
    </div>`;
    mountScene();
    updateAudioUI(audio.state);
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
      animator = new SceneAnimator(root.querySelector("[data-stage]"), svg, page, getPrefs().animLevel);
    } else {                                   // fallback: plain picture, story still works
      scene.innerHTML = `<img src="${page.image}" alt="${esc(altText())}" width="800" height="600" draggable="false">`;
    }
  };

  // ---------- audio ----------
  const updateAudioUI = st => {
    const toggle = root.querySelector("[data-toggle]");
    if (toggle) {
      toggle.innerHTML = st.playing ? icons.pause : icons.play;
      toggle.setAttribute("aria-label", t(st.playing ? "pause" : "play"));
      toggle.classList.toggle("is-playing", !!st.playing);
    }
    const status = root.querySelector("[data-status]");
    if (status) {
      const key = st.source === "preview" ? "previewVoice" : st.source === "missing" ? "noAudioYet" : null;
      status.hidden = !key;
      status.className = `audio-status ${st.source || ""}`;
      if (key) status.innerHTML = `${icons.sound}${T(key)}`;
    }
  };
  const off = audio.onChange(updateAudioUI);

  const narrate = async () => {
    clearTimeout(autoTimer);
    const clips = activeLangs().map(l => ({ lang: l, text: page.text[l], src: page.audio?.[l] }));
    const finished = await audio.play(clips, { kind: "narration" });
    if (finished && alive && getPrefs().autoTurn) {
      autoTimer = setTimeout(() => { if (alive) navigate(href(n + 1)); }, 1500);
    }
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

  // ---------- events ----------
  const onClick = e => {
    const el = e.target;
    if (el.closest("[data-listen]")) { el.closest("[data-listen]").remove(); narrate(); return; }
    if (el.closest("[data-replay]")) { narrate(); return; }
    if (el.closest("[data-toggle]")) {
      if (audio.state.playing) { clearTimeout(autoTimer); audio.stop(); } else narrate();
      return;
    }
    const v = el.closest("[data-vocab]");
    if (v) { sayWord(v.dataset.vocab, v); return; }
    const layer = el.closest("[data-scene] [data-tap]");
    if (layer) { tapLayer(layer, e); return; }
    if (el.closest("a.ctrl, a.icon-btn")) clearTimeout(autoTimer);
  };
  // Child tapped part of the picture: gentle reaction (Interactive level) + say what it is.
  const tapLayer = (layer, e) => {
    animator?.tap(layer);
    const type = layer.dataset.tap, lid = layer.dataset.id;
    const v = (page.vocab || []).find(x => x.target === lid) || (page.vocab || []).find(x => x.id === type);
    const g = story.glossary?.[type];
    const r = root.querySelector("[data-stage]").getBoundingClientRect();
    const pos = { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 };
    if (v) speakWord(v.id, v.word, v.pinyin, pos);
    else if (g) speakWord(type, g, g.pinyin, pos);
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

  render();
  root.addEventListener("click", onClick);
  root.addEventListener("pointerdown", onDown);
  root.addEventListener("pointerup", onUp);
  document.addEventListener("keydown", onKey);

  // Preload neighbours for instant page turns.
  [n, n + 1].forEach(p => { if (story.pages[p]) loadSVG(story.pages[p].image).catch(() => {}); });

  if (audio.unlocked) narrate();

  return {
    unmount() {
      alive = false;
      clearTimeout(autoTimer); clearTimeout(bubbleTimer);
      animator?.destroy();
      off();
      root.removeEventListener("click", onClick);
      root.removeEventListener("pointerdown", onDown);
      root.removeEventListener("pointerup", onUp);
      document.removeEventListener("keydown", onKey);
    },
    // Keep the same page, stop old audio (already done by app), re-render and read in the new language.
    onLangChange() { clearTimeout(autoTimer); render(); if (audio.unlocked) narrate(); }
  };
}

// ---------- "The End" ----------
async function endView(root, story) {
  setProgress(story.id, story.pages.length, true);
  const render = () => {
    root.innerHTML = `
    <div class="reader end" style="--card:${story.theme.color}">
      <div class="reader-top">
        <a class="icon-btn" href="#/" aria-label="${t("home")}">${icons.home}</a>
        <div></div>${langSwitcher(true)}
      </div>
      <main class="end-body">
        <div class="end-cover"><img src="${story.cover}" alt="" width="800" height="600"></div>
        <h1 class="end-title"><span class="stars" aria-hidden="true">${icons.star}${icons.star}${icons.star}</span>${T("theEnd")}</h1>
        <div class="end-actions">
          <a class="mode-btn primary" href="#/read/${story.id}/1">${icons.replay}<span class="mode-label">${T("readAgain")}</span></a>
          <a class="mode-btn" href="#/">${icons.book}<span class="mode-label">${T("moreStories")}</span></a>
        </div>
      </main>
    </div>`;
  };
  const say = () => audio.play(activeLangs().map(l => ({ lang: l, text: END_TEXT[l], src: story.audio?.theEnd?.[l] })));
  render();
  if (audio.unlocked) say();
  return { onLangChange() { render(); say(); } };
}
