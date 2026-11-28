// Play Stories – post-story learning games: Listen & Tap, Count & Tap, Find the Object,
// Find the Colour, Match & Learn and simple story questions.
// Two or three big picture choices, spoken instructions, gentle encouragement, unlimited retries.
// No timers, no scores, no rankings: each finished question simply lights up a star.
import { T, t, L, esc, activeLangs } from "./i18n.js?v=0.8.1";
import { getPrefs } from "./storage.js?v=0.8.1";
import { audio } from "./audio.js?v=0.8.1";
import { sfx } from "./sfx.js?v=0.8.1";
import { icons } from "./icons.js?v=0.8.1";
import { getStory, header } from "./app.js?v=0.8.1";
import { notFoundView } from "./views.js?v=0.8.1";
import { SceneAnimator, loadSVG, makeSVG } from "./animation.js?v=0.8.1";
import { encourage, itemImg, numberCard, loadPhrases, say } from "./activities.js?v=0.8.1";
import { vocabSrc, sceneText } from "./story-helpers.js?v=0.8.1";

export async function learnView(root, id) {
  const story = await getStory(id);
  if (!story?.learn) return notFoundView(root);
  const qs = story.learn;
  let qi = 0, misses = 0, solved = false, alive = true, animator = null, nextTimer = null, renderToken = 0;
  const ph = await loadPhrases();

  const promptPart = q => ({ text: q.prompt, src: l => `assets/audio/${l}/${story.id}/learn-${q.id}.mp3` });
  const speakQ = () => {
    const q = qs[qi];
    const parts = [promptPart(q)];
    if (q.type === "listen-tap") parts.push({ text: story.glossary[q.word], src: l => vocabSrc(l, q.word) });
    say(parts);
  };

  const stars = () => `<div class="learn-stars" aria-label="${qi + 1} / ${qs.length}">${qs.map((_, i) =>
    `<span class="${i < qi || (i === qi && solved) ? "on" : ""}">${icons.star}</span>`).join("")}</div>`;

  const render = async () => {
    const token = ++renderToken;          // a newer render wins (rapid taps / language switches)
    animator?.destroy(); animator = null;
    clearTimeout(nextTimer);
    if (qi >= qs.length) return renderDone();
    const q = qs[qi];
    const choiceBtn = c => `<button class="choice big" data-choice="${c}">${typeof c === "number" ? numberCard(c) : itemImg(story, c)}</button>`;
    let body = "";
    // Count and Find use the story's own painted page (same artwork as Read to Me / Cinema).
    if (q.type === "count") body = `<figure class="stage learn-picture" data-stage><div class="scene" data-scene></div></figure>`;
    if (q.type === "match") body = `<div class="learn-show">${itemImg(story, q.show)}<span class="learn-arrow">${icons.next}</span></div>`;
    if (q.type === "listen-tap") body = `<button class="learn-listen" data-say>${icons.ear}</button>`;
    if (q.type === "find-object") body = `<figure class="stage learn-scene" data-stage><div class="scene" data-scene></div></figure>`;
    root.innerHTML = `${header({ backHref: `#/story/${id}` })}
    <main class="learn type-${q.type}">
      ${stars()}
      <div class="act-prompt learn-prompt">
        <button class="act-say" data-say aria-label="${t("replay")}">${icons.sound}</button>
        <span class="act-text">${solved ? L(ph["praise-2"] || { en: "Yes!", zh: "对啦！" }, { cls: "act-line" }) : L(q.prompt, { cls: "act-line" })}</span>
      </div>
      ${body}
      ${q.choices && q.type !== "find-object" ? `<div class="learn-choices n${q.choices.length}">${q.choices.map(choiceBtn).join("")}</div>` : ""}
      ${solved ? `<button class="mode-btn primary learn-next" data-next>${icons.next}<span class="mode-label">${T("next")}</span></button>` : ""}
    </main>`;
    if (q.type === "find-object" || q.type === "count") {
      const page = story.pages.find(p => p.id === q.page);
      const text = page ? await sceneText(page).catch(() => null) : q.scene ? await loadSVG(q.scene).catch(() => null) : null;
      const host = root.querySelector("[data-scene]");
      const svg = text && makeSVG(text, "");
      if (svg && alive && token === renderToken && host && root.contains(host)) {
        host.appendChild(svg);
        animator = new SceneAnimator(root.querySelector("[data-stage]"), svg, { id: "learn", animation: {} }, getPrefs().animLevel,
          { touch: q.type === "find-object" });
      }
    }
  };

  const renderDone = () => {
    root.innerHTML = `${header({ backHref: `#/story/${id}` })}
    <main class="learn learn-done">
      ${stars()}
      <h1 class="end-title"><span class="stars" aria-hidden="true">${icons.star}${icons.star}${icons.star}</span>${L(ph["all-done"] || { en: "All done!", zh: "完成啦！" })}</h1>
      <div class="learn-cast" aria-hidden="true">${["pig-yellow", "pig-green", "pig-blue", "wolf"].filter(c => story.items?.[c])
        .map((c, i) => `<span class="cast" style="--i:${i}">${itemImg(story, c)}</span>`).join("")}</div>
      <div class="end-actions">
        <button class="mode-btn primary" data-again>${icons.replay}<span class="mode-label">${T("playAgain")}</span></button>
        <a class="mode-btn" href="#/story/${id}">${icons.book}<span class="mode-label">${T("backToStory")}</span></a>
        <a class="mode-btn" href="#/">${icons.home}<span class="mode-label">${T("home")}</span></a>
      </div>
    </main>`;
    sfx.play("chime", { volume: 0.9 });
    say([{ text: ph["all-done"], src: l => `assets/audio/${l}/feedback/all-done.mp3` }]);
  };

  const right = async el => {
    solved = true;
    el?.classList.add("is-right");
    sfx.play("chime", { volume: 0.85 });
    const p = await encourage(true);
    const keep = el?.dataset.choice;
    await render();
    if (keep) root.querySelector(`[data-choice="${CSS.escape(keep)}"]`)?.classList.add("is-right");
    const done = await say([p]);
    if (done && alive && solved) nextTimer = setTimeout(next, 1200);
  };
  const wrong = async el => {
    misses++;
    if (el) { el.classList.remove("wiggle"); void el.offsetWidth; el.classList.add("wiggle"); }
    const q = qs[qi];
    if (misses >= 2) {
      root.querySelector(`[data-choice="${q.answer}"]`)?.classList.add("hint-glow");
      if (q.type === "find-object") animator?.hint(q.target);
    }
    const p = await encourage(false);
    say([p, promptPart(q)]);
  };
  const next = () => { clearTimeout(nextTimer); qi++; misses = 0; solved = false; render().then(() => { if (qi < qs.length) speakQ(); }); };

  const onClick = e => {
    const el = e.target;
    if (el.closest("[data-say]")) return speakQ();
    if (el.closest("[data-next]")) return next();
    if (el.closest("[data-again]")) { qi = 0; misses = 0; solved = false; render().then(speakQ); return; }
    if (solved) return;
    const q = qs[qi];
    const c = el.closest("[data-choice]");
    if (c) {
      const val = typeof q.answer === "number" ? Number(c.dataset.choice) : c.dataset.choice;
      return val === q.answer ? right(c) : wrong(c);
    }
    const layer = el.closest("[data-scene] [data-tap]");
    if (layer && q.type === "find-object") {
      if (layer.dataset.id === q.target || layer.dataset.tap === q.target) { animator?.run(layer, "cheer", { silent: true }); right(null); }
      else { animator?.tap(layer); wrong(null); }
    }
  };
  root.addEventListener("click", onClick);
  await render();
  if (audio.unlocked) speakQ();
  else say([{ text: ph["lets-play"], src: l => `assets/audio/${l}/feedback/lets-play.mp3` }]);

  return {
    unmount() { alive = false; clearTimeout(nextTimer); animator?.destroy(); sfx.stop(); root.removeEventListener("click", onClick); },
    onLangChange() { render().then(speakQ); }
  };
}
