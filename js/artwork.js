// Play Stories – shared artwork registry (data/artwork.json): the single source of truth for the
// approved character, object, background and cover pictures. Story scenes, Read & Play choices,
// learning games and covers refer to entries by path ("characters/pig-yellow/front",
// "objects/brick-house", "covers/three-little-pigs") and are resolved here when a story loads,
// so an outdated file can't be hard-coded in one screen and missed in another.
import { ver } from "./version.js?v=0.9.2";

let registry = null;
export function loadArtwork(getJSON) {
  if (!registry) registry = getJSON("data/artwork.json").catch(e => { registry = null; throw e; });
  return registry;
}

/** "characters/pig-yellow/front" → { src, blink? } (null if unknown). Plain file paths pass through. */
export function artEntry(reg, ref) {
  if (!ref) return null;
  if (/[./]\w+$/.test(ref) && /\.(webp|png|svg|jpe?g)$/.test(ref)) return { src: ref };
  const parts = ref.split("/");
  let node = reg;
  for (const p of parts) node = node?.[p];
  return node && node.src ? node : null;
}

const resolveSrc = (reg, ref) => artEntry(reg, ref)?.src || ref;

/** Fill src / blink of every scene layer, items, cover; mark the story as resolved (idempotent). */
export function resolveStory(story, reg) {
  if (!story || story._art) return story;
  for (const p of story.pages || []) {
    for (const l of p.scene?.layers || []) {
      if (!l.art) continue;
      const e = artEntry(reg, l.art);
      if (!e) { console.warn("Unknown artwork", l.art); continue; }
      l.src = e.src;
      if (l.blink !== false && e.blink && !l.blink) l.blink = e.blink;
      if (l.blink === false) delete l.blink;
      if (e.eyes) l.eyes = e.eyes;
      // alternative poses ("wave": "characters/pig-yellow/wave") → { src, blink, eyes, size }
      if (l.poses) l.poses = Object.fromEntries(Object.entries(l.poses)
        .map(([k, ref]) => [k, typeof ref === "string" ? artEntry(reg, ref) : ref]).filter(([, v]) => v && v.src));
    }
  }
  if (story.items) story.items = Object.fromEntries(Object.entries(story.items).map(([k, v]) => [k, resolveSrc(reg, v)]));
  if (story.cover) story.cover = resolveSrc(reg, story.cover);
  story._art = true;
  return story;
}

export function resolveLibrary(lib, reg) {
  if (!lib || lib._art) return lib;
  for (const s of lib.stories || []) if (s.cover) s.cover = resolveSrc(reg, s.cover);
  lib._art = true;
  return lib;
}

export { ver };
