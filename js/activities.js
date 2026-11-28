// Play Stories – Read & Play page activities (count, find, build, tap-repeat, choose, tap-all).
// Gentle by design: spoken instructions, big targets, unlimited retries, no timers, no "wrong" sounds.
import { ver } from "./version.js?v=0.9.1";
import { activeLangs, esc, L, T, HTML_LANG } from "./i18n.js?v=0.9.1";
import { audio } from "./audio.js?v=0.9.1";
import { sfx } from "./sfx.js?v=0.9.1";
import { icons } from "./icons.js?v=0.9.1";

let phrases = null;
export async function loadPhrases() {
  if (!phrases) phrases = fetch(ver("data/phrases.json")).then(r => r.json()).then(d => Object.fromEntries(d.phrases.map(p => [p.id, p.text]))).catch(() => ({}));
  return phrases;
}

/** Say a localised text (+ optional second text) through the voice channel. */
export function say(parts, kind = "prompt") {
  const clips = activeLangs().flatMap(l => parts.filter(Boolean).map(p => ({ lang: l, text: p.text[l], src: p.src?.(l) })));
  return audio.play(clips, { kind });
}

const praiseIds = ["praise-1", "praise-2", "praise-3"];
let praiseTurn = 0;
export async function encourage(ok) {
  const ph = await loadPhrases();
  const id = ok ? praiseIds[praiseTurn++ % praiseIds.length] : "try-again";
  return { text: ph[id] || { en: ok ? "Well done!" : "Let's try again!", zh: ok ? "真棒！" : "我们再试一次吧！" },
           src: l => `assets/audio/${l}/feedback/${id}.mp3` };
}

/** Image for a choice item (pig, house, prop) – plain <img>, cached by the browser. */
export const itemImg = (story, id) =>
  `<img src="${ver(story.items[id])}" alt="${esc(activeLangs().map(l => story.items_label?.[id]?.[l] || id).join(" · "))}" draggable="false">`;

export const numberCard = n =>
  `<span class="num-dots" aria-hidden="true">${"<i></i>".repeat(n)}</span><span class="num">${n}</span>`;

/** choicesHost: where picture/number choices go (the text card), so they never cover the picture. */
export function createActivity({ stage, choicesHost, story, page, animator, onDone }) {
  const a = page.activity;
  if (!a) return null;
  const n = String(parseInt(page.id.slice(1), 10)).padStart(2, "0");
  const src = part => l => `assets/audio/${l}/${story.id}/activity-${n}-${part}.mp3`;
  const part = p => a[p] && { text: a[p], src: src(p) };
  let misses = 0, count = 0, done = false, started = false;
  const tapped = new Set();

  const panel = document.createElement("div");
  panel.className = "act-ui";
  stage.appendChild(panel);
  const choicesEl = document.createElement("div");
  choicesEl.className = "act-choices-host";
  (choicesHost || panel).appendChild(choicesEl);

  const render = () => {
    const choices = a.type === "count" ? a.choices.map(c => `<button class="choice" data-choice="${c}" aria-label="${c}">${numberCard(c)}</button>`)
      : a.type === "choose" ? a.choices.map(c => `<button class="choice" data-choice="${c}">${itemImg(story, c)}</button>`) : [];
    panel.innerHTML = `
      <div class="act-prompt ${done ? "is-done" : ""}">
        <button class="act-say" data-act-say aria-label="${esc(activeLangs().map(l => a.prompt[l]).join(" "))}">${icons.sound}</button>
        <span class="act-text">${L(done ? a.praise : a.prompt, { cls: "act-line" })}</span>
        ${done ? `<span class="act-star" aria-hidden="true">${icons.star}</span>` : ""}
      </div>
      ${["build", "tap-repeat"].includes(a.type) && !done ? `<div class="act-progress" aria-hidden="true">${Array.from({ length: a.taps }, (_, i) => `<i class="${i < count ? "on" : ""}"></i>`).join("")}</div>` : ""}`;
    choicesEl.innerHTML = choices.length ? `<div class="act-choices">${choices.join("")}</div>` : "";
    choicesHost?.classList.toggle("activity-on", started && choices.length > 0);
  };

  const success = async () => {
    const chosen = choicesEl.querySelector(".is-right")?.outerHTML;
    done = true;
    render();
    if (chosen) choicesEl.innerHTML = `<div class="act-choices">${chosen}</div>`;
    sfx.play("chime", { volume: 0.9 });
    const targets = a.targets || [a.target];
    if (a.type === "count") targets.forEach((id, i) => setTimeout(() => animator?.$$(id).forEach(el => animator.run(el, "cheer", { silent: true })), i * 180));
    if (a.type === "find" || a.type === "choose") animator?.$$(a.answer || a.target).forEach(el => animator.run(el, a.action || "cheer", { silent: true }));
    onDone?.();
    const p = await encourage(true);
    await say([p, part("praise")]);
  };

  const miss = async el => {
    misses++;
    if (el) { el.classList.remove("wiggle"); void el.offsetWidth; el.classList.add("wiggle"); }
    const p = await encourage(false);
    if (a.type === "count" && misses >= 1) {
      (a.targets || []).forEach((id, i) => setTimeout(() => animator?.$$(id).forEach(t => animator.run(t, "nod", { silent: true })), 1300 + i * 750));
    }
    if (misses >= 2) {
      const id = a.answer || a.target || a.source;
      if (typeof id === "string") animator?.hint(id);
      choicesEl.querySelector(`[data-choice="${a.answer}"]`)?.classList.add("hint-glow");
    }
    say([p, part("hint")]);
  };

  return {
    start() {
      started = true;
      if (a.type === "build") animator?.buildTo(a.target, 0, a.taps);
      render();
      say([part("prompt")]);
    },
    get started() { return started; },
    get done() { return done; },
    relang() { render(); },
    replayPrompt() { say([part(done ? "praise" : "prompt")]); },

    /** Choice buttons inside the panel. */
    onClick(e) {
      if (!e.target.closest(".act-ui, .act-choices-host")) return false;
      if (e.target.closest("[data-act-say]")) { this.replayPrompt(); return true; }
      const c = e.target.closest("[data-choice]");
      if (!c || done) return !!c;
      const val = a.type === "count" ? Number(c.dataset.choice) : c.dataset.choice;
      if (val === a.answer) { c.classList.add("is-right"); success(); } else miss(c);
      return true;
    },

    /** Taps on picture layers. Returns true when the activity used the tap. */
    onTap(layer) {
      if (!started || done) return false;
      const id = layer.dataset.id, type = layer.dataset.tap;
      if (a.type === "find") {
        if (id === a.target || type === a.target) { success(); return true; }
        miss(null); return true;
      }
      if (a.type === "build" && (id === a.source || id === a.target)) {
        count++;
        animator?.buildTo(a.target, count, a.taps);
        render();
        if (count >= a.taps) success();
        return true;
      }
      if (a.type === "tap-repeat" && id === a.target) {
        count++;
        animator?.$$(a.target).forEach(el => animator.run(el, a.action));
        if (a.also) [].concat(a.also.target).forEach(tid => animator?.$$(tid).forEach(el => animator.run(el, a.also.action, { silent: true })));
        render();
        if (count >= a.taps) setTimeout(success, 1400);
        return true;
      }
      if (a.type === "tap-all" && a.targets.includes(id)) {
        tapped.add(id);
        animator?.$$(id).forEach(el => animator.run(el, a.action, { silent: true }));
        sfx.play("pig", { volume: 0.8 });
        if (tapped.size >= a.targets.length) setTimeout(success, 900);
        return true;
      }
      return false;
    },

    destroy() { panel.remove(); choicesEl.remove(); choicesHost?.classList.remove("activity-on"); }
  };
}

export { HTML_LANG, T };
