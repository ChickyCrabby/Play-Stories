// Play Stories – layered raster scenes (PNG / WebP artwork, e.g. made with ChatGPT image generation).
// Builds an SVG that follows the SAME layer contract as the generated vector scenes
// (data-id, data-tap, c-move › c-sway › c-breathe, c-arm, env-*, .piece), so the animation
// engine, narration sync, taps and activities work unchanged.
//
// page.scene = {
//   enabled: true, size: [1600, 1200],
//   layers: [
//     { type: "image", src, x, y, w, h, class?: "env-cloud", id?, tap? },              // background, scenery, foreground
//     { type: "char", id: "pig-blue", tap: "pig", kind: "pig", src, feet: [x, y], w, h,  // full character (feet = bottom-centre)
//       blink?: src, talk?: src, arm?: { src, pivot: [x, y] }, shadow?: true },          //   optional same-size overlays / arm part
//     { type: "build", id: "brick-house", tap: "brick-house", src, x, y, w, h, bands: 7 } // assembles bottom-up in bands
//   ]
// }
// Character overlays (blink, talk, arm) must use the SAME canvas size as the body image.
import { ver } from "./version.js?v=0.7.0";
import { esc } from "./i18n.js?v=0.7.0";

const num = v => Math.round(v * 10) / 10;

export function rasterSceneSVG(scene, label = "") {
  const [W, H] = scene.size || [1600, 1200];
  let clipN = 0;
  const defs = [`<radialGradient id="softShadow"><stop offset="0" stop-color="#3E6B4A" stop-opacity=".3"/><stop offset="1" stop-color="#3E6B4A" stop-opacity="0"/></radialGradient>`];
  const img = (src, x, y, w, h, extra = "") =>
    `<image href="${esc(ver(src))}" x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}" preserveAspectRatio="xMidYMid meet"${extra}/>`;
  const pv = (cls, px, py, inner) =>
    `<g transform="translate(${num(px)} ${num(py)})"><g class="${cls}"><g transform="translate(${num(-px)} ${num(-py)})">${inner}</g></g></g>`;
  const attrs = l => `${l.id ? ` data-id="${esc(l.id)}"` : ""}${l.tap ? ` data-tap="${esc(l.tap)}"` : ""}`;

  const layer = l => {
    if (l.type === "char") {
      // Local coordinates: feet at (0,0); image spans x -w/2..w/2, y -h..0.
      const [fx, fy] = l.feet;
      const body = img(l.src, -l.w / 2, -l.h, l.w, l.h);
      const over = (src, cls) => src ? `<g class="${cls}" opacity="0">${img(src, -l.w / 2, -l.h, l.w, l.h)}</g>` : "";
      const arm = l.arm ? pv("c-arm", l.arm.pivot[0] - l.w / 2, l.arm.pivot[1] - l.h,
        img(l.arm.src, -l.w / 2, -l.h, l.w, l.h)).replace('class="c-arm"', `class="c-arm" data-pose="${esc(l.arm.pose || "down")}"`) : "";
      const shadow = l.shadow === false ? "" : `<ellipse class="shadow" cx="0" cy="4" rx="${num(l.w * 0.32)}" ry="${num(l.w * 0.07)}" fill="url(#softShadow)"/>`;
      return `<g class="char ${esc(l.kind || "")} raster"${attrs(l)} transform="translate(${num(fx)} ${num(fy)})">${shadow}
        <g class="c-move"><g class="c-sway"><g class="c-breathe">${body}${arm}${over(l.blink, "c-blink")}${over(l.talk, "c-talk")}</g></g></g></g>`;
    }
    if (l.type === "build") {
      // The finished building, cut into horizontal bands that drop in bottom-up (same .piece animation as vector houses).
      const n = l.bands || 6;
      const bandH = l.h / n;
      let pieces = "";
      for (let i = 0; i < n; i++) {
        const y0 = l.y + l.h - (i + 1) * bandH;
        const id = `band${++clipN}`;
        defs.push(`<clipPath id="${id}"><rect x="${num(l.x - 2)}" y="${num(y0 - 1)}" width="${num(l.w + 4)}" height="${num(bandH + 2)}"/></clipPath>`);
        pieces += `<g class="piece" data-in="drop" style="--i:${i}"><g clip-path="url(#${id})">${img(l.src, l.x, l.y, l.w, l.h)}</g></g>`;
      }
      const shadow = `<ellipse cx="${num(l.x + l.w / 2)}" cy="${num(l.y + l.h - 6)}" rx="${num(l.w * 0.52)}" ry="${num(l.h * 0.05)}" fill="url(#softShadow)"/>`;
      // Sparkles around the building for the "shine" action (hidden until used).
      const star = (x, y, s) => `<path d="M${num(x)} ${num(y - s)} L${num(x + s * .3)} ${num(y - s * .3)} L${num(x + s)} ${num(y)} L${num(x + s * .3)} ${num(y + s * .3)} L${num(x)} ${num(y + s)} L${num(x - s * .3)} ${num(y + s * .3)} L${num(x - s)} ${num(y)} L${num(x - s * .3)} ${num(y - s * .3)}Z" fill="#FFE07A"/>`;
      const spots = [[l.x - 8, l.y + l.h * .35], [l.x + l.w + 6, l.y + l.h * .5], [l.x + l.w * .3, l.y - 6], [l.x + l.w * .85, l.y + l.h * .1], [l.x + l.w * .55, l.y + l.h + 2]];
      const sparkles = spots.map(([x, y], i) => `<g class="fx-sparkle" style="--i:${i}" opacity="0">${pv("c-pop", x, y, star(x, y, 11))}</g>`).join("");
      // Wrap so the house's own origin is its base centre (for squash/bounce reactions).
      const bx = l.x + l.w / 2, by = l.y + l.h;
      return `<g class="house raster"${attrs(l)} transform="translate(${num(bx)} ${num(by)})">${`<g transform="translate(${num(-bx)} ${num(-by)})">${shadow}</g>`}
        <g class="c-move"><g transform="translate(${num(-bx)} ${num(-by)})">${pieces}</g></g><g transform="translate(${num(-bx)} ${num(-by)})">${sparkles}</g></g>`;
    }
    // Plain image layer (background, prop, scenery, foreground).
    const cls = l.class ? ` class="${esc(l.class)}"` : "";
    const cx = l.x + l.w / 2, cy = l.y + l.h;
    if (l.tap || l.id) {                // props keep a base-centre origin for bounce / hint
      return `<g${attrs(l)}${l.kind ? ` class="${esc(l.kind)}"` : ""} transform="translate(${num(cx)} ${num(cy)})"><g class="c-move"><g transform="translate(${num(-cx)} ${num(-cy)})"><g${cls}>${img(l.src, l.x, l.y, l.w, l.h)}</g></g></g></g>`;
    }
    return `<g${cls}${l.front ? ' pointer-events="none"' : ""}>${img(l.src, l.x, l.y, l.w, l.h)}</g>`;
  };

  const body = (scene.layers || []).map(layer).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}"><defs>${defs.join("")}</defs>${body}</svg>`;
}
