// Play Stories – sprite registry (Phase 3.3, isolated; not yet used by the story reader).
//
// Reads a character pack's animations.json and anchor-config.json and turns an action ID
// ("goldilocks-running") into a ready-to-play description:
//   • validates every entry (types sprite | static | alias, sheet geometry, durations, anchors)
//   • resolves aliases (with cycle detection) BEFORE choosing the file or the anchor
//   • resolves every file path relative to animations.json, never to the site root, so the same
//     code works on a local HTTP server and on GitHub Pages under /Play-Stories/
//   • picks the fixed per-action anchor and scale (never per frame):
//       sprite → its own anchorPx and suggestedScale (null → 1.0 + "needs scene review")
//       alias  → the TARGET's anchorPx and scale
//       static → the character's static anchorPx, scale 1.0
//   • names the same-character static picture as the fallback for load / decode errors.
//
// Frames are always row-major 0…frameCount-1 in a columns × rows grid. Any "sourceFrameOrder"
// field is provenance only and is ignored on purpose (the sheets are already in play order).

/** Default pack location, relative to this module (js/sprites/ → assets/three-little-bears/). */
export const DEFAULT_PACK_URL = new URL("../../assets/three-little-bears/animations.json", import.meta.url).href;

/** What the Phase 3.2F pack must contain. */
export const EXPECTED_3_2F = { total: 33, sprite: 31, static: 1, alias: 1 };

const TYPES = new Set(["sprite", "static", "alias"]);

const isPosInt = n => Number.isInteger(n) && n > 0;
const isAnchor = a => Array.isArray(a) && a.length === 2 && a.every(Number.isFinite);

export class SpriteRegistryError extends Error {
  constructor(message, code) { super(message); this.name = "SpriteRegistryError"; this.code = code; }
}

export class SpriteRegistry {
  /**
   * @param {object} animations  parsed animations.json
   * @param {object} anchors     parsed anchor-config.json
   * @param {string} baseUrl     absolute URL of animations.json (files resolve against it)
   * @param {object} [opts]      { cacheKey?: string  – appended as ?v= to image URLs,
   *                               urlTransform?: (url, info) => url – used by Sprite Lab to simulate missing files }
   */
  constructor(animations, anchors, baseUrl, opts = {}) {
    if (!animations || typeof animations !== "object" || Array.isArray(animations)) {
      throw new SpriteRegistryError("animations.json must be an object keyed by action ID", "bad-animations");
    }
    this.animations = animations;
    this.anchorFile = anchors || {};
    this.baseUrl = baseUrl;
    this.cacheKey = opts.cacheKey || "";
    this.urlTransform = opts.urlTransform || null;
    this.anchors = new Map((this.anchorFile.animations || []).map(a => [a.id, a]));
    this.statics = this.anchorFile.static || {};
  }

  /** Fetch animations.json (+ anchor-config.json next to it) and build a registry. */
  static async load(animationsUrl = DEFAULT_PACK_URL, opts = {}) {
    const fetchImpl = opts.fetch || globalThis.fetch.bind(globalThis);
    const base = new URL(animationsUrl, opts.documentBase || globalThis.document?.baseURI || DEFAULT_PACK_URL).href;
    const anchorUrl = new URL(opts.anchorFile || "anchor-config.json", base).href;
    const get = async url => {
      const res = await fetchImpl(url, { cache: "no-cache" });
      if (!res.ok) throw new SpriteRegistryError(`${url}: HTTP ${res.status}`, "fetch");
      return res.json();
    };
    const [animations, anchors] = await Promise.all([get(base), get(anchorUrl)]);
    return new SpriteRegistry(animations, anchors, base, opts);
  }

  /** All action IDs in pack order (by "number", then name). */
  ids() {
    return Object.keys(this.animations).sort((a, b) =>
      (this.animations[a].number ?? 1e9) - (this.animations[b].number ?? 1e9) || a.localeCompare(b));
  }

  /** Character of an action (from anchor-config, else the ID prefix before the last "-"). */
  characterOf(id) {
    return this.anchors.get(id)?.character || id.replace(/-[^-]+$/, "");
  }

  /** Absolute URL of a pack-relative file. */
  fileUrl(rel, info = {}) {
    let url = new URL(rel, this.baseUrl).href;
    if (this.cacheKey) url += (url.includes("?") ? "&" : "?") + "v=" + encodeURIComponent(this.cacheKey);
    if (this.urlTransform) url = this.urlTransform(url, { rel, ...info });
    return url;
  }

  /** Follow alias links. Returns the chain [requested, …, final]. Throws on unknown IDs or cycles. */
  aliasChain(id) {
    const chain = [];
    const seen = new Set();
    let cur = id;
    for (;;) {
      if (seen.has(cur)) throw new SpriteRegistryError(`alias cycle: ${[...chain, cur].join(" → ")}`, "alias-cycle");
      seen.add(cur);
      chain.push(cur);
      const e = this.animations[cur];
      if (!e) throw new SpriteRegistryError(`unknown action "${cur}"${chain.length > 1 ? ` (alias of ${chain[0]})` : ""}`, "unknown-id");
      if (e.type !== "alias") return chain;
      if (!e.target) throw new SpriteRegistryError(`alias "${cur}" has no target`, "alias-target");
      cur = e.target;
    }
  }

  /** Frame durations: frameDurationsMs if present, otherwise frameDurationMs for every frame. */
  static durationsOf(e) {
    const n = e.frameCount ?? e.frames ?? 1;
    if (Array.isArray(e.frameDurationsMs)) return e.frameDurationsMs.slice();
    if (Number.isFinite(e.frameDurationMs)) return Array(n).fill(e.frameDurationMs);
    return null;
  }

  /** Static (same-character) picture description, or null. */
  staticFor(character) {
    const s = this.statics[character];
    if (!s?.file) return null;
    return {
      type: "static", character, file: s.file, url: this.fileUrl(s.file, { kind: "static", character }),
      columns: 1, rows: 1, frameCount: 1, frameWidth: null, frameHeight: null,  // taken from the image
      durations: [0], loop: false, holdLastFrame: true,
      anchorPx: isAnchor(s.anchorPx) ? s.anchorPx.slice() : null, scale: 1, scaleSource: "static-default",
      productionApproved: s.productionApproved === true
    };
  }

  /**
   * Resolve an action ID into everything the player needs.
   * Result: { requestedId, id, chain, type: "sprite"|"static", character, file, url, columns, rows,
   *           frameCount, frameWidth, frameHeight, durations, totalMs, loop, holdLastFrame, anchorPx,
   *           scale, scaleSource, scaleNeedsReview, sceneReview, qaStatus, productionApproved, fallback }
   */
  resolve(id) {
    const chain = this.aliasChain(id);
    const finalId = chain[chain.length - 1];
    const e = this.animations[finalId];
    const req = this.animations[id];
    const character = this.characterOf(finalId);
    const anchorEntry = this.anchors.get(finalId);         // alias → target anchor
    const reqAnchorEntry = this.anchors.get(id);
    const fallback = this.staticFor(character);
    let d;
    if (e.type === "static") {
      d = this.staticFor(character) || {};
      // the entry names its own file (08 → static/goldilocks.png); use it, keep the static anchor
      d = { ...d, file: e.file || d.file, url: this.fileUrl(e.file || d.file, { kind: "static", id: finalId }) };
      d.scaleNeedsReview = false;
    } else if (e.type === "sprite") {
      const raw = anchorEntry?.suggestedScale;
      const hasScale = Number.isFinite(raw) && raw > 0;
      d = {
        type: "sprite", file: e.file, url: this.fileUrl(e.file, { kind: "sprite", id: finalId }),
        columns: e.columns, rows: e.rows, frameCount: e.frameCount ?? e.frames,
        frameWidth: e.frameWidth, frameHeight: e.frameHeight,
        durations: SpriteRegistry.durationsOf(e), loop: e.loop === true, holdLastFrame: e.holdLastFrame === true,
        anchorPx: anchorEntry?.anchorPx?.slice() ?? null,
        scale: hasScale ? raw : 1, scaleSource: hasScale ? "suggestedScale" : "default-1.0 (suggestedScale null)",
        scaleNeedsReview: !hasScale || anchorEntry?.scaleNeedsSceneReview === true
      };
    } else {
      throw new SpriteRegistryError(`"${finalId}" has unsupported type "${e.type}"`, "bad-type");
    }
    // An alias that is itself flagged for review keeps that flag.
    if (reqAnchorEntry?.scaleNeedsSceneReview && id !== finalId) d.scaleNeedsReview = true;
    return {
      ...d,
      requestedId: id, id: finalId, chain, character,
      totalMs: (d.durations || []).reduce((s, x) => s + x, 0),
      sceneReview: SCENE_REVIEW[id] || SCENE_REVIEW[finalId] || null,
      qaStatus: req.qaStatus ?? e.qaStatus ?? null,
      productionApproved: req.productionApproved === true && e.productionApproved === true,
      fallback: e.type === "static" ? null : fallback
    };
  }

  /**
   * Check the whole pack. Returns { ok, errors[], warnings[], counts, ids }.
   * @param {object} [expected] e.g. EXPECTED_3_2F – exact counts that must match
   */
  validate(expected = null) {
    const errors = [], warnings = [];
    const counts = { total: 0, sprite: 0, static: 0, alias: 0 };
    for (const id of this.ids()) {
      const e = this.animations[id];
      counts.total++;
      if (!TYPES.has(e?.type)) { errors.push(`${id}: unknown type "${e?.type}"`); continue; }
      counts[e.type]++;
      if (e.productionApproved === true) warnings.push(`${id}: productionApproved is true (expected false in Phase 3.3)`);
      if (!this.anchors.has(id)) errors.push(`${id}: no entry in anchor-config.json`);
      if ("sourceFrameOrder" in e) warnings.push(`${id}: sourceFrameOrder present – ignored (provenance only)`);
      if (e.type === "alias") {
        try { this.aliasChain(id); } catch (err) { errors.push(`${id}: ${err.message}`); }
        continue;
      }
      if (!e.file) errors.push(`${id}: no file`);
      if (e.type === "static") {
        if (!this.statics[this.characterOf(id)]) errors.push(`${id}: no static entry for ${this.characterOf(id)}`);
        continue;
      }
      const n = e.frameCount ?? e.frames;
      if (![e.columns, e.rows, e.frameWidth, e.frameHeight, n].every(isPosInt)) errors.push(`${id}: bad sheet geometry`);
      else if (n > e.columns * e.rows) errors.push(`${id}: frameCount ${n} > ${e.columns}×${e.rows} cells`);
      if (e.frames != null && e.frameCount != null && e.frames !== e.frameCount) errors.push(`${id}: frames ≠ frameCount`);
      const dur = SpriteRegistry.durationsOf(e);
      if (!dur) errors.push(`${id}: no frame durations`);
      else if (dur.length !== n) errors.push(`${id}: ${dur.length} durations for ${n} frames`);
      else if (!dur.every(x => Number.isFinite(x) && x > 0)) errors.push(`${id}: durations must be > 0`);
      const a = this.anchors.get(id);
      if (a && !isAnchor(a.anchorPx)) errors.push(`${id}: bad anchorPx`);
      if (a && Array.isArray(a.frameDurationsMs) && dur && a.frameDurationsMs.join() !== dur.join()) {
        warnings.push(`${id}: anchor-config durations differ from animations.json (animations.json used)`);
      }
      if (!this.statics[this.characterOf(id)]) warnings.push(`${id}: no same-character static fallback`);
    }
    for (const [ch, s] of Object.entries(this.statics)) if (!isAnchor(s.anchorPx)) errors.push(`static ${ch}: bad anchorPx`);
    if (expected) {
      for (const k of Object.keys(expected)) {
        if (counts[k] !== expected[k]) errors.push(`expected ${expected[k]} ${k}, found ${counts[k]}`);
      }
    }
    return { ok: errors.length === 0, errors, warnings, counts, ids: this.ids() };
  }
}

/** Notes shown in Sprite Lab for actions whose props / pose still need scene review. */
export const SCENE_REVIEW = {
  "goldilocks-sitting": "Pose reads close to a squat; scale and chair alignment need scene review.",
  "goldilocks-repair": "V2: chair drifts slightly, kneel-to-stand is abrupt; scale and prop alignment need scene review.",
  "baby-bear-repair": "One repeated frame; chair-repair action needs scene review.",
  "goldilocks-running": "Alias of goldilocks-walking (running candidate rejected).",
  "goldilocks-waving": "Official static picture (waving candidate rejected)."
};
