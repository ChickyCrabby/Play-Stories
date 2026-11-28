// Play Stories – local preferences and reading progress (localStorage only, no personal data).
const KEY = "playStories.v1";

const DEFAULTS = {
  prefs: {
    lang: "en",          // "en" | "zh" | "both"
    speed: "normal",     // "slow" | "normal"
    autoTurn: false,     // turn page after narration ends
    previewVoice: true,  // temporary device voice when an MP3 is missing (clearly labelled in the reader)
    animLevel: "gentle", // "off" | "gentle" | "interactive"  (device reduced-motion setting always wins)
    sfx: true,           // gentle sound effects (always quieter than narration)
    music: false,        // background music: optional, off by default (no music yet)
    subtitles: "auto",   // Story Cinema: "auto" (same as narration) | "en" | "zh" | "both" | "off"
    // Bedtime mode
    bedListen: false,    // true = listen only (dark screen, no pictures)
    bedAutoTurn: true,   // turn pages by itself after the narration
    bedTimer: 0,         // sleep timer in minutes; 0 = stop at the end of the story
    bedSubs: false       // words on screen
  },
  progress: {}           // { [storyId]: { page: 1-based number, completed: bool, updated: ISO date } }
};

let state = load();

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "{}");
    return { prefs: { ...DEFAULTS.prefs, ...(raw.prefs || {}) }, progress: { ...(raw.progress || {}) } };
  } catch {
    return structuredClone(DEFAULTS);
  }
}

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode / storage full: keep in memory */ }
}

export const getPrefs = () => ({ ...state.prefs });
export function setPref(key, value) { state.prefs[key] = value; save(); }

export const getProgress = id => state.progress[id] || null;
export function setProgress(id, page, completed) {
  const prev = state.progress[id] || {};
  state.progress[id] = { page, completed: completed ?? prev.completed ?? false, updated: new Date().toISOString() };
  save();
}
export function resetProgress() { state.progress = {}; save(); }
