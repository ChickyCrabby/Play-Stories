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
      let body = img(l.src, -l.w / 2, -l.h, l.w, l.h);
      const over = (src, cls) => src ? `<g class="${cls}" opacity="0">${img(src, -l.w / 2, -l.h, l.w, l.h)}</g>` : "";
      const arm = l.arm ? pv("c-arm", l.arm.pivot[0] - l.w / 2, l.arm.pivot[1] - l.h,
        img(l.arm.src, -l.w / 2, -l.h, l.w, l.h)).replace('class="c-arm"', `class="c-arm" data-pose="${esc(l.arm.pose || "down")}"`) : "";
      const shadow = l.shadow === false ? "" : `<ellipse class="shadow" cx="0" cy="4" rx="${num(l.w * 0.32)}" ry="${num(l.w * 0.07)}" fill="url(#softShadow)"/>`;
      // Alternative poses (e.g. waving): placed so the EYES stay exactly where they are in the base
      // picture (same head position and size), shown briefly by the matching action.
      let poses = "", hasPose = "";
      for (const [name, pz] of Object.entries(l.poses || {})) {
        const be = l.eyes, pe = pz.eyes, ps = pz.size;
        if (!be || !pe || !ps) continue;
        const wp = (be[2] * l.w) / pe[2], hp = wp * ps[1] / ps[0];
        const x0 = -l.w / 2 + be[0] * l.w - pe[0] * wp, y0 = -l.h + be[1] * l.h - pe[1] * hp;
        const pover = pz.blink ? `<g class="c-blink" opacity="0">${img(pz.blink, x0, y0, wp, hp)}</g>` : "";
        poses += `<g class="c-pose pose-${esc(name)}" opacity="0">${img(pz.src, x0, y0, wp, hp)}${pover}</g>`;
        hasPose += ` has-${esc(name)}`;
      }
      const base = `<g class="c-base">${body}${arm}${over(l.blink, "c-blink")}${over(l.talk, "c-talk")}</g>`;
      return `<g class="char ${esc(l.kind || "")} raster${hasPose}"${attrs(l)} transform="translate(${num(fx)} ${num(fy)})">${shadow}
        <g class="c-move"><g class="c-sway"><g class="c-breathe">${base}${poses}</g></g></g></g>`;
    }
    if (l.type === "fx") return fx(l);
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

  // Small vector effects drawn on top of painted scenes (soft colours, hidden until used).
  const fx = l => {
    const at = `transform="translate(${num(l.x)} ${num(l.y)}) scale(${l.scale || 1})"`;
    if (l.preset === "wind") return `<g class="fx-wind raster-fx"${attrs(l)} ${at} stroke="#A9D4F5" stroke-width="8" fill="none" stroke-linecap="round" opacity=".9">
      <path class="fx-gust" style="--i:0" pathLength="100" d="M0 -30 H90 Q120 -30 116 -54 Q112 -72 94 -66"/>
      <path class="fx-gust" style="--i:1" pathLength="100" d="M10 0 H150"/>
      <path class="fx-gust" style="--i:2" pathLength="100" d="M0 30 H80 Q110 30 106 52 Q102 70 84 64"/></g>`;
    if (l.preset === "debris") {
      const bits = [[0, 0, "#E9C25A"], [40, 30, "#B07A45"], [70, -20, "#E9C25A"], [110, 18, "#B07A45"], [20, 50, "#E9C25A"]];
      return `<g class="raster-fx"${attrs(l)} ${at}>${bits.map(([x, y, c], i) => `<g class="fx-debris" style="--i:${i}"><g transform="translate(${x} ${y})"><g class="c-spin">
        <rect x="-12" y="-3" width="24" height="6" rx="3" fill="${c}" opacity=".9"/></g></g></g>`).join("")}</g>`;
    }
    if (l.preset === "sunglow") return `<g pointer-events="none" ${at}><g class="env-sunglow-soft"><circle r="${l.r || 70}" fill="url(#sunGlow)"/></g></g>`;
    if (l.preset === "butterfly") return `<g pointer-events="none" ${at}><g class="env-flyby" style="--fly-delay:${l.delay ?? 6}s"><g class="fly-path"><g class="c-wing-l"><ellipse cx="-7" cy="-4" rx="8" ry="6" fill="#F6B6CF"/><ellipse cx="-5" cy="5" rx="5" ry="4" fill="#F9CFE0"/></g>
      <g class="c-wing-r"><ellipse cx="7" cy="-4" rx="8" ry="6" fill="#F6B6CF"/><ellipse cx="5" cy="5" rx="5" ry="4" fill="#F9CFE0"/></g><rect x="-1.2" y="-7" width="2.4" height="14" rx="1.2" fill="#8E6A7B"/></g></g></g>`;
    return "";
  };
  defs.push(`<radialGradient id="sunGlow"><stop offset="0" stop-color="#FFF6C8" stop-opacity=".55"/><stop offset="1" stop-color="#FFF6C8" stop-opacity="0"/></radialGradient>`);

  const body = (scene.layers || []).map(layer).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}"><defs>${defs.join("")}</defs>${body}</svg>`;
}
