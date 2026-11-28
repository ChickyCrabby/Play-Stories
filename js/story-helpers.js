// Play Stories – helpers shared by the reader, Read & Play and Story Cinema.
import { ver } from "./version.js?v=0.8.1";
import { activeLangs, esc, HTML_LANG } from "./i18n.js?v=0.8.1";
import { audio } from "./audio.js?v=0.8.1";
import { sfx } from "./sfx.js?v=0.8.1";
import { loadSVG } from "./animation.js?v=0.8.1";
import { rasterSceneSVG } from "./raster.js?v=0.8.1";

/** Scene markup for a page: layered raster artwork when enabled, otherwise the vector SVG. */
export async function sceneText(page, label = "") {
  if (page.scene?.enabled) return rasterSceneSVG(page.scene, label);
  return loadSVG(page.image);
}

/** Narration clips for a page: every sentence, English first then Mandarin in bilingual mode. */
export function clipsFor(story, page, langs = activeLangs()) {
  const voices = story.voices || {};
  return langs.flatMap(lang => page.sentences.map(s => ({
    lang, text: s.text[lang], src: s.audio?.[lang], sentence: s.id, speaker: s.speaker, pageId: page.id,
    pitch: voices[s.speaker]?.preview?.pitch, rate: voices[s.speaker]?.preview?.rate
  })));
}

/** Story text as sentence spans (for highlighting), one paragraph per language. */
export function sentencesHTML(page, langs = activeLangs()) {
  return langs.map(l => `<p class="line txt-${l}" lang="${HTML_LANG[l]}">${page.sentences.map(s =>
    `<span class="sent" data-s="${s.id}" data-speaker="${esc(s.speaker)}">${esc(s.text[l])}</span>`).join(l === "en" ? " " : "")}</p>`).join("");
}

/** Highlight the sentence being narrated inside `scope`. Returns an unsubscribe function. */
export function bindHighlight(scope, pageId) {
  const clear = () => scope.querySelectorAll(".sent.is-speaking").forEach(el => el.classList.remove("is-speaking"));
  return audio.onClip(({ type, clip }) => {
    if (clip.kind !== "narration" || clip.pageId !== pageId) return;
    if (type === "start") {
      clear();
      scope.querySelector(`.txt-${clip.lang} .sent[data-s="${clip.sentence}"]`)?.classList.add("is-speaking");
    } else if (type === "end" || type === "stop") clear();
  });
}

/** Shrink story text until it fits its box (no scrolling during storytelling). */
export function fitText(box, target, { max = 42, min = 15 } = {}) {
  if (!box || !target) return;
  target.style.fontSize = "";
  let size = Math.min(max, parseFloat(getComputedStyle(target).fontSize) || max);
  let guard = 40;
  while (box.scrollHeight > box.clientHeight + 1 && size > min && guard--) {
    size -= 1;
    target.style.fontSize = `${size}px`;
  }
}

// Keep preloaded pictures referenced (and decoded) so the next page appears without a blank flash.
const warm = new Map();
export function warmImage(src) {
  const url = ver(src);
  if (warm.has(url)) return warm.get(url);
  const img = new Image();
  img.decoding = "async";
  img.src = url;
  const ready = (img.decode ? img.decode() : Promise.resolve()).catch(() => {}).then(() => img);
  warm.set(url, ready);
  if (warm.size > 60) warm.delete(warm.keys().next().value);
  return ready;
}
/** Resolves when every picture of a painted page is loaded (or after `maxMs`). */
export function pageImagesReady(page, maxMs = 1500) {
  const srcs = page?.scene?.enabled ? (page.scene.layers || []).flatMap(l => [l.src, l.blink, l.talk, l.arm?.src]).filter(Boolean) : [];
  return Promise.race([Promise.all(srcs.map(warmImage)), new Promise(r => setTimeout(r, maxMs))]);
}

/** Preload the next page: illustration, narration files that exist and the sounds it uses. */
export function preloadPage(story, page) {
  if (!page) return;
  if (page.scene?.enabled) (page.scene.layers || []).forEach(l => [l.src, l.blink, l.talk, l.arm?.src].filter(Boolean).forEach(warmImage));
  else loadSVG(page.image).catch(() => {});
  audio.preload(clipsFor(story, page).map(c => c.src));
  const names = new Set([page.animation?.ambience, "chime", "sparkle", "boing", "pop", "pig", "straw", "stick", "brick", "wind", "footsteps"]);
  sfx.preload([...names].filter(Boolean));
}

export const vocabSrc = (lang, id) => `assets/audio/${lang}/vocab/${id}.mp3`;
