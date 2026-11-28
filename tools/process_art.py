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


if __name__ == "__main__":
    main()
