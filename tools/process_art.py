#!/usr/bin/env python3
"""
Prepare ChatGPT artwork for Play Stories (no paid tools: Pillow + numpy + scipy).

  * keeps the untouched originals in art-source/<story>/  (permanent record)
  * removes plain white backgrounds (flood fill from the edges, soft anti-aliased edge)
  * trims transparent margins (variants of one character share the same crop, so they stay aligned)
  * makes "blink" / "talk" overlays that contain ONLY the changed face area (perfect alignment)
  * crops backgrounds to the 4:3 page format
  * writes compact WebP files to assets/images/<story>/raster/... and items/

Usage: python3 tools/process_art.py            (edit JOBS below for new pages)
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

try:                       # OpenCV is only needed for drawn blinks (inpainting the open eyes)
    import cv2
except ImportError:        # pragma: no cover
    cv2 = None

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "art-source" / "three-little-pigs"
OUT = ROOT / "assets" / "images" / "three-little-pigs"


def rgba(path):
    return Image.open(path).convert("RGBA")


def remove_white(im, thresh=236, soft=38, floor=0.80):
    """Make the white background connected to the image edges transparent, with a soft edge.
    Below `floor` (fraction of height) a looser test also removes the pale ground shadow."""
    a = np.asarray(im).astype(np.int16)
    if a[..., 3].min() < 250:                  # already transparent
        return im
    lum_min = a[..., :3].min(axis=2)
    lum_max = a[..., :3].max(axis=2)
    sat = lum_max - lum_min
    near_white = (lum_min > thresh) & (sat < 22)
    rows = np.arange(a.shape[0])[:, None] >= int(a.shape[0] * floor)
    near_white |= rows & (lum_max > 228) & (lum_min > 190) & (sat < 60)   # soft beige floor shadow
    lab, _ = ndimage.label(near_white)
    edge_labels = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(edge_labels))
    band = ndimage.binary_dilation(bg, iterations=3) & ~bg       # anti-aliased rim
    alpha = np.full(lum_min.shape, 255, np.float32)
    alpha[bg] = 0
    rim = np.clip((255 - lum_min[band]) / soft, 0, 1) * 255
    alpha[band] = np.minimum(alpha[band], rim)
    out = a.copy()
    out[..., 3] = alpha.astype(np.int16)
    return Image.fromarray(out.astype(np.uint8), "RGBA")


# ---------------------------------------------------------------- v0.7: clean feet
# The v0.5 remove_white() also removed a "pale floor" band; on iPhone that showed holes in the
# pigs' pink legs, white patches between the legs and a beige floor shadow. clean_cutout():
#   * removes pure white, including enclosed white gaps between legs,
#   * removes the floor shadow only by growing it from the background through warm beige
#     (green clearly above blue - pig pink has green ~= blue, so legs are never touched),
#   * removes pale slivers next to the background and tiny specks, un-mixes white from the rim.
# Wolf: narrower band and colour test, because his cream paws are shadow-coloured.
CLEAN = {"pig": {}, "wolf": {"band": .965, "gb_max": 30, "mn_min": 165, "pale_sat": 12}}

def clean_cutout(im, band=0.94, gb_max=48, mn_min=150, pale_sat=34):
    if np.asarray(im)[..., 3].min() < 250:
        return im
    a = np.asarray(im.convert("RGB")).astype(np.int16)
    H, W = a.shape[:2]
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mn, mx = a.min(axis=2), a.max(axis=2)
    white = (mn > 236) & (mx - mn < 16)
    lab, n = ndimage.label(white)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    sizes = ndimage.sum(white, lab, range(1, n + 1))
    content = ~white
    ys = np.where(content.any(axis=1))[0]
    top, bot = ys.min(), ys.max()
    yb = top + (bot - top) * band
    # enclosed white gaps (between legs / arms) in the lower part
    cy = ndimage.center_of_mass(white, lab, range(1, n + 1))
    keep_bg = [i + 1 for i in range(n) if (i + 1) in edge or (sizes[i] > 150 and cy[i][0] > top + (bot - top) * .80)]
    bg = np.isin(lab, keep_bg)
    # floor shadow: warm beige (green clearly above blue; pig pink has green ~= blue), grown from the background
    rows = np.arange(H)[:, None] >= yb
    shadow_c = rows & (mn >= mn_min) & (g - b >= 7) & (g - b <= gb_max) & (r - g >= 4) & (r - b <= 95)
    grown = ndimage.binary_propagation(bg & rows, mask=shadow_c | (bg & rows))
    bg |= grown
    # pale slivers left between the legs (near-white, touching the background) in the lower part
    low = np.arange(H)[:, None] >= top + (bot - top) * .75
    pale = low & (mn > 222) & (mx - mn < pale_sat)
    bg |= ndimage.binary_propagation(bg & low, mask=pale | (bg & low))
    bg = ndimage.binary_opening(bg, iterations=1) | (bg & white)
    # drop specks: keep only foreground pieces bigger than 0.2 % of the largest
    flab, fn = ndimage.label(~bg)
    if fn > 1:
        fs = ndimage.sum(~bg, flab, range(1, fn + 1))
        bg |= ~np.isin(flab, [i + 1 for i, v in enumerate(fs) if v >= fs.max() * .002])
    fg = ~bg
    # soft edge: alpha from distance + white unmixing on the rim
    alpha = ndimage.gaussian_filter(fg.astype(np.float32), 0.8)
    alpha = np.clip((alpha - 0.15) / 0.7, 0, 1)
    out = a.astype(np.float32)
    rim = (alpha > 0) & (alpha < 1)
    near_white_rim = rim & ndimage.binary_dilation(bg & white, iterations=2)
    av = alpha[near_white_rim][:, None]
    out[near_white_rim] = np.clip((out[near_white_rim] - (1 - av) * 255) / np.maximum(av, .2), 0, 255)
    res = np.dstack([out, alpha * 255]).astype(np.uint8)
    return Image.fromarray(res, "RGBA")


def bbox(*ims, pad=6):
    boxes = [im.getchannel("A").point(lambda v: 255 if v > 12 else 0).getbbox() for im in ims]
    x0 = min(b[0] for b in boxes) - pad
    y0 = min(b[1] for b in boxes) - pad
    x1 = max(b[2] for b in boxes) + pad
    y1 = max(b[3] for b in boxes) + 1
    w, h = ims[0].size
    return max(0, x0), max(0, y0), min(w, x1), min(h, y1)


def face_overlay(base, variant, region, min_diff=70, margin=18, blur=8):
    """Overlay = the variant's pixels inside the box around everything that changed in `region`
    (e.g. both eyes), with a soft feathered edge. Outside it the overlay is transparent, so the
    base image shows through and stays perfectly aligned."""
    b = np.asarray(base).astype(np.int16)
    v = np.asarray(variant).astype(np.int16)
    diff = np.abs(b[..., :3] - v[..., :3]).sum(axis=2)
    x0, y0, x1, y1 = region
    sub = (diff[y0:y1, x0:x1] > min_diff) & (b[y0:y1, x0:x1, 3] > 200) & (v[y0:y1, x0:x1, 3] > 200)
    sub = ndimage.binary_opening(sub, iterations=2)
    ys, xs = np.where(sub)
    mask = np.zeros(diff.shape, bool)
    if len(ys):
        mask[max(0, y0 + ys.min() - margin): y0 + ys.max() + margin, max(0, x0 + xs.min() - margin): x0 + xs.max() + margin] = True
    inside = ndimage.binary_erosion(b[..., 3] > 250, iterations=4)      # never touch the outline
    mask &= inside
    m = Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(blur))
    out = variant.copy()
    out.putalpha(Image.fromarray((np.asarray(m).astype(np.float32) / 255 * np.asarray(variant.getchannel("A"))).astype(np.uint8)))
    return out


def save(im, path, max_w=None, quality=90):
    path.parent.mkdir(parents=True, exist_ok=True)
    if max_w and im.width > max_w:
        im = im.resize((max_w, round(im.height * max_w / im.width)), Image.LANCZOS)
    im.save(path, "WEBP", quality=quality, method=6)
    print(f"  {path.relative_to(ROOT)}  {im.size}  {path.stat().st_size // 1024} KB")
    return im


def background(name, out, x_offset=110):
    """3:2 -> 4:3 crop."""
    bg = Image.open(SRC / name).convert("RGB")
    w43 = round(bg.height * 4 / 3)
    x0 = min(bg.width - w43, x_offset)
    return save(bg.crop((x0, 0, x0 + w43, bg.height)), out, quality=86)


def cutout(name, out, max_w=700):
    """Transparent, trimmed object or character."""
    im = remove_white(rgba(SRC / name))
    return save(im.crop(bbox(im)), out, max_w=max_w)


def main():
    p04 = OUT / "raster" / "p04"
    shared = OUT / "raster" / "shared"
    background("background-meadow.png", shared / "background-meadow.webp")
    background("background-path.png", shared / "background-path.webp", x_offset=171)
    # houses and props (round 2)
    cutout("house-straw.png", shared / "house-straw.webp", 900)
    cutout("house-stick.png", shared / "house-stick.webp", 900)
    cutout("straw-bundle.png", shared / "straw-bundle.webp", 500)
    cutout("sticks-pile.png", shared / "sticks-pile.webp", 700)
    cutout("house-brick.png", shared / "house-brick.webp", 900)
    # characters (front poses from the character sheets, the lilac wolf)
    chars = OUT / "raster" / "characters"
    for name in ("pig-yellow", "pig-green", "pig-blue"):
        cutout(f"{name}-front.png", chars / f"{name}-front.webp", 560)

    # --- pig in the blue cap holding a brick + eyes-closed overlay (same crop)
    base = remove_white(rgba(SRC / "pig-blue-brick.png"))
    happy = remove_white(rgba(SRC / "pig-blue-brick-eyes-closed.png"))
    box = bbox(base, happy)
    base_c, happy_c = base.crop(box), happy.crop(box)
    eye_region = (int(base_c.width * .25), int(base_c.height * .22), int(base_c.width * .85), int(base_c.height * .46))
    blink = face_overlay(base_c, happy_c, region=eye_region)
    save(base_c, p04 / "pig-blue.webp", max_w=640)
    save(blink, p04 / "pig-blue-blink.webp", max_w=640)

    # --- props
    bricks = remove_white(rgba(SRC / "bricks.png"))
    save(bricks.crop(bbox(bricks)), p04 / "bricks.webp", max_w=700)

    # --- picture-choice items (games) from the character sheets
    items = OUT / "items"
    for name in ("pig-yellow", "pig-green", "pig-blue"):
        im = remove_white(rgba(SRC / f"{name}-front.png"))
        save(im.crop(bbox(im)), items / f"{name}.webp", max_w=420)
    sheet = remove_white(rgba(SRC / "wolf-sheet.png"))
    a = np.asarray(sheet.getchannel("A")) > 12
    cols = a.any(axis=0)
    # split the sheet at empty columns into poses
    poses, inside, start = [], False, 0
    for x, c in enumerate(cols):
        if c and not inside:
            inside, start = True, x
        elif not c and inside:
            inside = False
            if x - start > 120:
                poses.append((start, x))
    if inside:
        poses.append((start, len(cols)))
    names = ["wolf", "wolf-34", "wolf-blow"]
    for (sx, ex), name in zip(poses, names):
        part = sheet.crop((sx, 0, ex, sheet.height))
        save(part.crop(bbox(part)), (items if name == "wolf" else OUT / "raster" / "characters") / f"{name}.webp", max_w=480)


def find_eyes(im, region, dark=95):
    """The two largest dark blobs (pupils) inside `region` = the eyes, as boxes, left to right."""
    a = np.asarray(im).astype(np.int16)
    x0, y0, x1, y1 = region
    sub = a[y0:y1, x0:x1]
    mask = (sub[..., :3].max(axis=2) < dark) & (sub[..., 3] > 200)
    lab, n = ndimage.label(mask)
    if n < 2:
        raise ValueError("could not find two eyes")
    sizes = ndimage.sum(mask, lab, range(1, n + 1))
    eyes = []
    for k in np.argsort(sizes)[::-1][:2]:
        ys, xs = np.where(lab == k + 1)
        eyes.append((x0 + xs.min(), y0 + ys.min(), x0 + xs.max(), y0 + ys.max()))
    return sorted(eyes)


def drawn_blink(im, region, color=(58, 36, 26), grow=0.45):
    """Blink overlay drawn onto the character itself: the open eyes are painted over with the
    surrounding skin (inpainting) and replaced by soft closed-eye arcs in the artwork's style.
    Used when ChatGPT's eyes-closed version was redrawn and does not line up with the original."""
    from PIL import ImageDraw
    eyes = find_eyes(im, region)
    a = np.asarray(im).copy()
    H, W = a.shape[:2]
    mask = np.zeros((H, W), np.uint8)
    for ex0, ey0, ex1, ey1 in eyes:
        cx, cy, rx, ry = (ex0 + ex1) / 2, (ey0 + ey1) / 2, (ex1 - ex0) / 2, (ey1 - ey0) / 2
        cv2.ellipse(mask, (int(cx), int(cy)), (int(rx * (1 + grow) + 3), int(ry * (1 + grow) + 3)), 0, 0, 360, 255, -1)
    rgb = cv2.inpaint(np.ascontiguousarray(a[..., :3]), mask, 9, cv2.INPAINT_TELEA)
    S = 4
    arcs = Image.new("RGBA", (W * S, H * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(arcs)
    for ex0, ey0, ex1, ey1 in eyes:
        w = (ex1 - ex0) * 1.3
        cx, cy = (ex0 + ex1) / 2, (ey0 + ey1) / 2 + (ey1 - ey0) * 0.08
        h, t = w * 0.45, max(3, w * 0.16)
        d.arc([(cx - w / 2) * S, (cy - h / 2) * S, (cx + w / 2) * S, (cy + h * 1.1) * S], 200, 340, fill=color + (255,), width=int(t * S))
    arcs = arcs.resize((W, H), Image.LANCZOS)
    out = Image.alpha_composite(Image.fromarray(np.dstack([rgb, a[..., 3]]), "RGBA"), arcs)
    m = cv2.GaussianBlur(cv2.dilate(mask, np.ones((9, 9), np.uint8)), (0, 0), 3)
    o = np.asarray(out).copy()
    o[..., 3] = np.minimum(m, a[..., 3])
    return Image.fromarray(o, "RGBA")


def char_with_blink(base, out_dir, name, max_w, region=(.2, .22, .8, .48), variant=None):
    """Write <name>.webp and <name>-blink.webp with the SAME crop and size.
    region = fraction box (x0, y0, x1, y1) where the eyes are.
    variant = an aligned eyes-closed image (face swap); otherwise the blink is drawn."""
    box = bbox(base, variant) if variant is not None else bbox(base)
    b = base.crop(box)
    r = (int(b.width * region[0]), int(b.height * region[1]), int(b.width * region[2]), int(b.height * region[3]))
    blink = face_overlay(b, variant.crop(box), region=r) if variant is not None else drawn_blink(b, r)
    save(b, out_dir / f"{name}.webp", max_w=max_w)
    save(blink, out_dir / f"{name}-blink.webp", max_w=max_w)
    return b


def split_sheet(sheet, min_w=120):
    """Column ranges of the separate poses on a character sheet (split at empty columns)."""
    cols = (np.asarray(sheet.getchannel("A")) > 12).any(axis=0)
    poses, inside, start = [], False, 0
    for x, c in enumerate(cols):
        if c and not inside:
            inside, start = True, x
        elif not c and inside:
            inside = False
            if x - start > min_w:
                poses.append((start, x))
    if inside:
        poses.append((start, len(cols)))
    return poses


def round3():
    """Round 3 (v0.6): blinks for every character, waving pigs, rainbow, cover."""
    chars = OUT / "raster" / "characters"
    shared = OUT / "raster" / "shared"
    # pigs: drawn blinks (ChatGPT's eyes-closed redraws are shifted up to 76 px)
    for name in ("pig-yellow-front", "pig-green-front", "pig-blue-front", "pig-yellow-wave", "pig-green-wave"):
        char_with_blink(remove_white(rgba(SRC / f"{name}.png")), chars, name, 560)
    # wolf: the eyes-closed sheet lines up (shift 0-1 px), so its real closed eyes are used
    sheet = remove_white(rgba(SRC / "wolf-sheet.png"))
    closed = remove_white(rgba(SRC / "wolf-sheet-eyes-closed.png"))
    for (sx, ex), name in zip(split_sheet(sheet), ["wolf-front", "wolf-34", "wolf-blow"]):
        char_with_blink(sheet.crop((sx, 0, ex, sheet.height)), chars, name, 480,
                        region=(.1, .1, .95, .4), variant=closed.crop((sx, 0, ex, closed.height)))
    background("background-rainbow.png", shared / "background-rainbow.webp", x_offset=171)
    rainbow_band(shared / "rainbow.webp")
    cover = Image.open(SRC / "cover.png").convert("RGB")
    w43 = round(cover.height * 4 / 3)
    cover = cover.crop((171, 0, 171 + w43, cover.height)).resize((1200, 900), Image.LANCZOS)
    save(cover, OUT / "cover.webp", quality=84)
    round4()          # v0.7: clean feet for the pigs and the wolf (replaces the cut-outs made above)


def rainbow_band(out):
    """Just the rainbow arc from the rainbow background (feathered), so it can glow when tapped."""
    bg = Image.open(out.parent / "background-rainbow.webp").convert("RGBA")
    a = np.asarray(bg).astype(np.int16)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    sky = (b > r + 25) & (g > r - 5)                               # blue sky (violet has red > green)
    cloud = (a[..., :3].min(axis=2) > 225)
    yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]
    keep = ~sky & ~cloud & (yy < a.shape[0] * .42) & (xx > a.shape[1] * .14) & (xx < a.shape[1] * .98)
    keep = ndimage.binary_opening(keep, iterations=2)
    lab, n = ndimage.label(keep)
    sizes = ndimage.sum(keep, lab, range(1, n + 1))
    keep = np.isin(lab, [i + 1 for i, v in enumerate(sizes) if v > sizes.max() * .05])   # the arc bands
    keep = ndimage.binary_closing(keep, iterations=6)
    m = Image.fromarray((keep * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(4))
    bg.putalpha(m)
    box = m.point(lambda v: 255 if v > 8 else 0).getbbox()
    out_im = bg.crop(box)
    save(out_im, out)
    print("  rainbow box (in the 4:3 background):", box, "of", bg.size)



def round4():
    """v0.7: re-cut every character from the white-background originals with clean_cutout().
    The left/right crop (and so the on-page scale) stays as before; only the bottom changes."""
    chars = OUT / "raster" / "characters"
    items = OUT / "items"
    for name in ("pig-yellow-front", "pig-green-front", "pig-blue-front"):
        src = rgba(SRC / f"{name}.png")
        old = bbox(remove_white(src))
        new_im = clean_cutout(src, **CLEAN["pig"])
        nb = bbox(new_im)
        box = (old[0], old[1], old[2], nb[3])
        crop_blink(new_im, box, chars, name, 560)
        save(new_im.crop(box), items / f"{name.replace('-front', '')}.webp", max_w=420)
    sheet_old = remove_white(rgba(SRC / "wolf-sheet.png"))
    sheet = clean_cutout(rgba(SRC / "wolf-sheet.png"), **CLEAN["wolf"])
    closed = clean_cutout(rgba(SRC / "wolf-sheet-eyes-closed.png"), **CLEAN["wolf"])
    for (sx, ex), name in zip(split_sheet(sheet_old), ["wolf-front", "wolf-34", "wolf-blow"]):
        part_old = sheet_old.crop((sx, 0, ex, sheet_old.height))
        part = sheet.crop((sx, 0, ex, sheet.height))
        ob, nb = bbox(part_old, closed.crop((sx, 0, ex, closed.height))), bbox(part)
        box = (sx + ob[0], ob[1], sx + ob[2], nb[3])
        crop_blink(sheet, box, chars, name, 480, region=(.1, .1, .95, .4), variant=closed)
        if name == "wolf-front":
            save(sheet.crop(box), items / "wolf.webp", max_w=480)


def crop_blink(im, box, out_dir, name, max_w, region=(.2, .22, .8, .48), variant=None):
    """Like char_with_blink(), with an explicit crop box."""
    b = im.crop(box)
    r = (int(b.width * region[0]), int(b.height * region[1]), int(b.width * region[2]), int(b.height * region[3]))
    blink = face_overlay(b, variant.crop(box), region=r) if variant is not None else drawn_blink(b, r)
    save(b, out_dir / f"{name}.webp", max_w=max_w)
    save(blink, out_dir / f"{name}-blink.webp", max_w=max_w)


def anchors():
    """Write eye anchors (centre between the eyes and eye distance, as fractions of the picture) and
    sizes for the pig poses into data/artwork.json, so a waving pose can replace the standing pose
    with the head in exactly the same place (no jump)."""
    import json
    reg_path = ROOT / "data" / "artwork.json"
    reg = json.loads(reg_path.read_text("utf-8"))
    for cid in ("pig-yellow", "pig-green", "pig-blue"):
        for pose, e in reg["characters"][cid].items():
            if not isinstance(e, dict) or pose == "card" or "src" not in e:
                continue
            im = Image.open(ROOT / e["src"]).convert("RGBA")
            W, H = im.size
            (a0, a1, a2, a3), (b0, b1, b2, b3) = find_eyes(im, (int(W * .15), int(H * .2), int(W * .85), int(H * .5)))
            mx, my = (a0 + a2 + b0 + b2) / 4, (a1 + a3 + b1 + b3) / 4
            dist = abs((b0 + b2) / 2 - (a0 + a2) / 2)
            e["eyes"] = [round(mx / W, 4), round(my / H, 4), round(dist / W, 4)]
            e["size"] = [W, H]
            print(f"  {cid}/{pose}: eyes {e['eyes']}")
    reg_path.write_text(json.dumps(reg, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    import sys
    {"round3": round3, "round4": round4, "anchors": anchors}.get(sys.argv[1] if len(sys.argv) > 1 else "", main)()
