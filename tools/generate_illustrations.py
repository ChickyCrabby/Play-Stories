#!/usr/bin/env python3
"""
Play Stories - illustration generator for "The Three Little Pigs".

Generates ORIGINAL, LAYERED vector illustrations (SVG, 800x600, 4:3) from shared
character and scenery components so every character looks identical on every
page. Every movable part (eyes, ears, head, arms, tail, legs, house pieces,
clouds, flowers ...) is a separate named layer with its own pivot so the
animation engine (js/animation.js) can move it. Draft artwork v0.2 - to be reviewed (and optionally replaced by a
professional illustrator) before release.

Usage:  python3 tools/generate_illustrations.py
Output: assets/images/three-little-pigs/*.svg
"""
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "assets" / "images" / "three-little-pigs"
W, H = 800, 600

# ---------- palette (kept in sync with css/styles.css) ----------
INK = "#4A3F63"
PIG = "#FFC2D1"
PIG_DARK = "#EE97B0"
SNOUT = "#FFA3BC"
CHEEK = "#FF86A6"
WOLF = "#B8B3CF"
WOLF_DARK = "#8F89AD"
WOLF_LIGHT = "#E6E2F2"
OUTFIT = {"yellow": "#FFD66B", "green": "#8FD6A6", "blue": "#8CC4F2"}


def defs():
    return f"""
<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#BFE3FF"/><stop offset="1" stop-color="#F2FAFF"/>
  </linearGradient>
  <radialGradient id="sunglow"><stop offset="0" stop-color="#FFF3B0"/><stop offset="1" stop-color="#FFF3B0" stop-opacity="0"/></radialGradient>
  <pattern id="bricks" width="40" height="24" patternUnits="userSpaceOnUse">
    <rect width="40" height="24" fill="#F29A86"/>
    <path d="M0 12H40M0 24H40M20 0V12M0 12V24M40 12V24" stroke="#D9775F" stroke-width="2.5"/>
  </pattern>
  <pattern id="straw" width="18" height="18" patternUnits="userSpaceOnUse">
    <rect width="18" height="18" fill="#FFE08A"/>
    <path d="M2 18L6 0M10 18L13 0M15 18L18 4" stroke="#E7BE52" stroke-width="2" stroke-linecap="round"/>
  </pattern>
  <pattern id="sticks" width="22" height="40" patternUnits="userSpaceOnUse">
    <rect width="22" height="40" fill="#D9A877"/>
    <rect x="1" y="0" width="9" height="40" rx="4" fill="#C99364"/>
    <circle cx="5.5" cy="14" r="1.6" fill="#A8744A"/>
  </pattern>
</defs>"""


def svg(body, title):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" role="img">'
            f'<title>{title}</title>{defs()}{body}</svg>\n')


# ---------- layering helpers ----------
# Layer naming contract (used by js/animation.js and css/animation.css):
#   data-id   unique target on the page (pig-yellow, wolf, brick-house, flower-2 ...)
#   data-tap  what a child tapped (pig, wolf, flower, sun ...) -> tap action + vocabulary word
#   class c-* character body parts, env-* scenery, fx-* effects, piece = building piece (--i = order)
# A part that rotates/scales is wrapped by pv(): its pivot becomes the local origin (0,0),
# so CSS transforms turn it around the right point (shoulder, neck, stem ...).

def pv(cls, px, py, inner, attrs=""):
    return (f'<g transform="translate({px} {py})"><g class="{cls}"{attrs}>'
            f'<g transform="translate({-px} {-py})">{inner}</g></g></g>')


def piece(inner, i, kind="pop"):
    return f'<g class="piece" data-in="{kind}" style="--i:{i}">{inner}</g>'


_counter = {}
def uid(prefix):
    _counter[prefix] = _counter.get(prefix, 0) + 1
    return f"{prefix}-{_counter[prefix]}"


# ---------- scenery ----------
def sky():
    return f'<rect class="layer-bg" width="{W}" height="{H}" fill="url(#sky)"/>'


def sun(x=680, y=95):
    face = (f'<circle cx="{x}" cy="{y}" r="44" fill="#FFE07A"/>'
            f'<g class="c-eyes-wrap">{pv("c-eyes", x, y-6, f"<circle cx=\"{x-14}\" cy=\"{y-6}\" r=\"4\" fill=\"{INK}\"/><circle cx=\"{x+14}\" cy=\"{y-6}\" r=\"4\" fill=\"{INK}\"/>")}</g>'
            f'<path d="M{x-12} {y+10} Q{x} {y+22} {x+12} {y+10}" stroke="{INK}" stroke-width="3.5" fill="none" stroke-linecap="round"/>')
    return (f'<g class="env-sun" data-id="sun" data-tap="sun">'
            f'{pv("env-sunglow", x, y, f"<circle cx=\"{x}\" cy=\"{y}\" r=\"90\" fill=\"url(#sunglow)\"/>")}'
            f'{pv("c-pop", x, y, face)}</g>')


def cloud(x, y, s=1.0, dur=48):
    body = ('<ellipse cx="0" cy="0" rx="46" ry="26"/><ellipse cx="38" cy="6" rx="34" ry="22"/>'
            '<ellipse cx="-36" cy="8" rx="30" ry="18"/><ellipse cx="6" cy="-18" rx="30" ry="22"/>')
    return (f'<g transform="translate({x} {y}) scale({s})" data-id="{uid("cloud")}" data-tap="cloud">'
            f'<g class="env-cloud" style="--dur:{dur}s"><g class="c-pop" fill="#FFFFFF" opacity=".95">{body}</g></g></g>')


def hills(ground_y=430):
    return ('<g class="layer-bg">'
            f'<path d="M0 {ground_y-70} Q160 {ground_y-160} 330 {ground_y-80} T800 {ground_y-90} V{H} H0Z" fill="#CDEDC9"/>'
            f'<path d="M0 {ground_y-20} Q220 {ground_y-90} 470 {ground_y-30} T800 {ground_y-40} V{H} H0Z" fill="#B3E2B5"/>'
            f'<rect y="{ground_y}" width="{W}" height="{H-ground_y}" fill="#9FD8A4"/>'
            f'<path d="M0 {ground_y} Q400 {ground_y-18} 800 {ground_y}" fill="#9FD8A4"/></g>')


def flower(x, y, color="#FF9EC0", i=0):
    petals = "".join(f'<circle cx="{x+dx}" cy="{y+dy}" r="6" fill="{color}"/>'
                     for dx, dy in [(0, -8), (8, 0), (0, 8), (-8, 0)])
    head = pv("c-pop", x, y, f'{petals}<circle cx="{x}" cy="{y}" r="5" fill="#FFE07A"/>')
    inner = f'<path d="M{x} {y+8} V{y+26}" stroke="#6DBF7A" stroke-width="3"/>{head}'
    return f'<g data-id="{uid("flower")}" data-tap="flower">{pv("env-flower", x, y+26, inner, f" style=\"--i:{i}\"")}</g>'


def flowers(points):
    cols = ["#FF9EC0", "#C7B3FF", "#FFB27A", "#8CC4F2"]
    return "".join(flower(x, y, cols[i % 4], i) for i, (x, y) in enumerate(points))


def grass_tufts(points):
    return "".join(pv("env-grass", x, y,
                      f'<path d="M{x-8} {y} Q{x-6} {y-14} {x-2} {y} Q{x} {y-18} {x+3} {y} Q{x+6} {y-13} {x+9} {y}" fill="#7FCB8A"/>',
                      f' style="--i:{i}"') for i, (x, y) in enumerate(points))


def path_road(ground_y=430):
    return (f'<path class="layer-bg" d="M-20 {H} Q200 {ground_y+60} 360 {ground_y+20} T820 {ground_y+10} V{ground_y+46} '
            f'Q600 {ground_y+60} 420 {ground_y+80} T60 {H}Z" fill="#F6E3C2" opacity=".9"/>')


def rainbow(cx=400, cy=430, r=330):
    cols = ["#FFB3B3", "#FFD6A5", "#FDFFB6", "#CAFFBF", "#A0C4FF", "#C9B6FF"]
    arcs = "".join(f'<path d="M{cx-r+i*16} {cy} A{r-i*16} {r-i*16} 0 0 1 {cx+r-i*16} {cy}" '
                   f'stroke="{c}" stroke-width="16" fill="none" opacity=".75"/>' for i, c in enumerate(cols))
    return f'<g class="env-rainbow" data-id="rainbow" data-tap="rainbow">{arcs}</g>'


def tree(x, y, s=1.0):
    crown = (f'<circle cx="0" cy="-118" r="44" fill="#8FD6A6"/><circle cx="-34" cy="-92" r="32" fill="#7FCB8A"/>'
             f'<circle cx="34" cy="-94" r="34" fill="#7FCB8A"/><circle cx="-10" cy="-150" r="28" fill="#A5E0B5"/>'
             f'<circle cx="18" cy="-128" r="6" fill="#FF9EC0"/><circle cx="-22" cy="-104" r="5" fill="#FF9EC0"/>')
    leaves = "".join(f'<g class="env-leaf" style="--i:{i}"><path d="M{lx} {ly} q6 -8 12 0 q-6 8 -12 0z" fill="#7FCB8A"/></g>'
                     for i, (lx, ly) in enumerate([(-30, -70), (24, -76)]))
    return (f'<g transform="translate({x} {y}) scale({s})" data-id="{uid("tree")}" data-tap="tree">'
            f'<rect x="-10" y="-70" width="20" height="72" rx="8" fill="#C99364"/>'
            f'{pv("env-tree", 0, -60, crown)}{leaves}</g>')


def butterfly(x, y, color="#C7B3FF", i=0):
    wing = (f'<ellipse cx="-9" cy="-6" rx="9" ry="11" fill="{color}"/><ellipse cx="-7" cy="8" rx="6" ry="7" fill="{color}"/>')
    wing_r = (f'<ellipse cx="9" cy="-6" rx="9" ry="11" fill="{color}"/><ellipse cx="7" cy="8" rx="6" ry="7" fill="{color}"/>')
    return (f'<g transform="translate({x} {y})" data-id="{uid("butterfly")}" data-tap="butterfly">'
            f'<g class="env-butterfly" style="--i:{i}"><circle r="22" fill="#fff" opacity="0"/>'
            f'<g class="c-wing c-wing-l">{wing}</g><g class="c-wing c-wing-r">{wing_r}</g>'
            f'<rect x="-2.5" y="-12" width="5" height="24" rx="2.5" fill="{INK}"/></g></g>')


# ---------- characters ----------
def hat(kind):
    if kind == "yellow":   # straw sun hat
        return ('<ellipse cx="0" cy="-112" rx="38" ry="9" fill="#F7CF5E" stroke="#DDAE3C" stroke-width="2"/>'
                '<path d="M-20 -113 Q-18 -138 0 -138 Q18 -138 20 -113Z" fill="#FFDD7A" stroke="#DDAE3C" stroke-width="2"/>'
                '<path d="M-19 -118 H19" stroke="#FF9EC0" stroke-width="5"/>')
    if kind == "green":    # knitted beanie
        return ('<path d="M-27 -108 Q-26 -140 0 -141 Q26 -140 27 -108Z" fill="#8FD6A6" stroke="#5FB57E" stroke-width="2"/>'
                '<rect x="-29" y="-113" width="58" height="10" rx="5" fill="#6CC48C"/>'
                '<circle cx="0" cy="-144" r="7" fill="#6CC48C"/>')
    # blue builder cap
    return ('<path d="M-26 -108 Q-25 -138 0 -139 Q25 -138 26 -108Z" fill="#8CC4F2" stroke="#5E9FD6" stroke-width="2"/>'
            '<path d="M8 -110 Q40 -112 44 -104 L10 -104Z" fill="#5E9FD6"/>'
            '<circle cx="0" cy="-139" r="4" fill="#5E9FD6"/>')


def pig_face():
    eyes = (f'<circle cx="-12" cy="-103" r="4.5" fill="{INK}"/><circle cx="12" cy="-103" r="4.5" fill="{INK}"/>'
            f'<circle cx="-10.5" cy="-104.5" r="1.6" fill="#fff"/><circle cx="13.5" cy="-104.5" r="1.6" fill="#fff"/>')
    mouth = f'<path d="M-7 -75 Q0 -69 7 -75" stroke="{INK}" stroke-width="2.8" fill="none" stroke-linecap="round"/>'
    return (f'<ellipse cx="0" cy="-88" rx="13" ry="10" fill="{SNOUT}" stroke="{PIG_DARK}" stroke-width="2"/>'
            f'<ellipse cx="-4.5" cy="-88" rx="2.4" ry="3.4" fill="#D46F8E"/><ellipse cx="4.5" cy="-88" rx="2.4" ry="3.4" fill="#D46F8E"/>'
            + pv("c-eyes", 0, -103, eyes)
            + f'<ellipse cx="-22" cy="-88" rx="6" ry="4" fill="{CHEEK}" opacity=".55"/><ellipse cx="22" cy="-88" rx="6" ry="4" fill="{CHEEK}" opacity=".55"/>'
            + pv("c-mouth", 0, -73, mouth))


def pig_head(kind):
    ear_l = f'<path d="M-26 -116 L-30 -138 L-10 -122Z" fill="{PIG}" stroke="{PIG_DARK}" stroke-width="3" stroke-linejoin="round"/>'
    ear_r = f'<path d="M26 -116 L30 -138 L10 -122Z" fill="{PIG}" stroke="{PIG_DARK}" stroke-width="3" stroke-linejoin="round"/>'
    return (pv("c-ear c-ear-l", -18, -120, ear_l) + pv("c-ear c-ear-r", 18, -120, ear_r)
            + f'<circle cx="0" cy="-96" r="32" fill="{PIG}" stroke="{PIG_DARK}" stroke-width="3"/>'
            + hat(kind) + pig_face())


def pig(x, y, kind="yellow", s=1.0, wave=False, flip=False, holding=None):
    """A little pig. (x, y) = point between the feet. ~150px tall at s=1."""
    o = OUTFIT[kind]
    fx = -1 if flip else 1
    arm = (f'<ellipse cx="38" cy="-72" rx="9" ry="16" transform="rotate(35 38 -72)" fill="{PIG}" stroke="{PIG_DARK}" stroke-width="2.5"/>'
           if wave else
           f'<ellipse cx="36" cy="-44" rx="9" ry="15" transform="rotate(-25 36 -44)" fill="{PIG}" stroke="{PIG_DARK}" stroke-width="2.5"/>')
    pose = "up" if wave else ("hold" if holding else "down")
    hold = ""
    if holding == "brick":
        hold = '<rect x="26" y="-46" width="30" height="18" rx="3" fill="#F29A86" stroke="#D9775F" stroke-width="2.5"/>'
    elif holding == "straw":
        hold = ('<g stroke="#E7BE52" stroke-width="3" stroke-linecap="round"><path d="M30 -30 L52 -70"/><path d="M36 -30 L58 -66"/>'
                '<path d="M42 -30 L60 -60"/></g><rect x="32" y="-48" width="20" height="7" rx="3" fill="#FF9EC0" transform="rotate(-58 42 -45)"/>')
    elif holding == "stick":
        hold = '<rect x="38" y="-82" width="9" height="60" rx="4" fill="#C99364" transform="rotate(18 42 -52)"/>'
    tail = f'<path d="M-34 -50 q-14 -6 -10 -16 q4 -8 10 -2" stroke="{PIG_DARK}" stroke-width="3" fill="none" stroke-linecap="round"/>'
    body = f"""
    <rect x="-20" y="-16" width="13" height="18" rx="6" fill="{PIG_DARK}"/>
    <rect x="7" y="-16" width="13" height="18" rx="6" fill="{PIG_DARK}"/>
    {pv("c-tail", -32, -52, tail)}
    <ellipse cx="0" cy="-44" rx="34" ry="32" fill="{PIG}" stroke="{PIG_DARK}" stroke-width="3"/>
    <path d="M-28 -52 H28 V-34 Q28 -12 0 -12 Q-28 -12 -28 -34Z" fill="{o}"/>
    <path d="M-18 -52 L-22 -70 M18 -52 L22 -70" stroke="{o}" stroke-width="6" stroke-linecap="round"/>
    <circle cx="-14" cy="-44" r="3" fill="#FFFFFF" opacity=".9"/><circle cx="14" cy="-44" r="3" fill="#FFFFFF" opacity=".9"/>
    <ellipse cx="-36" cy="-44" rx="9" ry="15" transform="rotate(25 -36 -44)" fill="{PIG}" stroke="{PIG_DARK}" stroke-width="2.5"/>
    {pv("c-arm", 30, -58, arm + (hold if holding else ""), f' data-pose="{pose}"')}
    {pv("c-head", 0, -66, pig_head(kind))}"""
    return (f'<g class="char pig" data-id="pig-{kind}" data-tap="pig" transform="translate({x} {y}) scale({s*fx} {s})">'
            f'<g class="c-move"><g class="c-sway"><g class="c-breathe">{body}</g></g></g></g>')


def peeking_pig(x, y, kind, s=0.55):
    """Pig head only, used in the brick-house window. Same face parts as the full pig."""
    return (f'<g class="char pig" data-id="pig-{kind}" data-tap="pig" transform="translate({x} {y}) scale({s})">'
            f'<g class="c-move"><g transform="translate(0 96)">{pv("c-head", 0, -66, pig_head(kind))}</g></g></g>')


def wolf(x, y, s=1.0, blowing=False, flip=False, walking=False):
    """A soft, friendly wolf (no teeth, no claws). ~200px tall at s=1."""
    fx = -1 if flip else 1
    mouth = ('<ellipse cx="38" cy="-128" rx="6" ry="7" fill="#7A5C86"/>' if blowing else
             '<path d="M26 -124 Q34 -118 42 -124" stroke="' + INK + '" stroke-width="2.8" fill="none" stroke-linecap="round"/>')
    cheeks = ('<circle cx="18" cy="-128" r="11" fill="#D9D3EC" stroke="' + WOLF_DARK + '" stroke-width="2"/>' if blowing else
              '<ellipse cx="12" cy="-130" rx="6" ry="4" fill="#FFB3C6" opacity=".7"/>')
    leg_back = 'rotate(12 -14 -14)' if walking else 'rotate(0)'
    tail = (f'<path d="M-34 -60 Q-80 -70 -78 -110 Q-60 -96 -40 -88Z" fill="{WOLF}" stroke="{WOLF_DARK}" stroke-width="3" stroke-linejoin="round"/>'
            '<path d="M-74 -104 Q-66 -100 -62 -96" stroke="#fff" stroke-width="5" stroke-linecap="round"/>')
    eyes = (f'<circle cx="-6" cy="-150" r="6" fill="#fff"/><circle cx="16" cy="-152" r="6" fill="#fff"/>'
            f'<circle cx="-4" cy="-149" r="3.8" fill="{INK}"/><circle cx="18" cy="-151" r="3.8" fill="{INK}"/>')
    ear_l = (f'<path d="M-26 -150 L-32 -186 L-6 -164Z" fill="{WOLF}" stroke="{WOLF_DARK}" stroke-width="3" stroke-linejoin="round"/>'
             '<path d="M-22 -156 L-26 -176 L-12 -164Z" fill="#FFC9D6"/>')
    ear_r = (f'<path d="M20 -160 L24 -194 L40 -164Z" fill="{WOLF}" stroke="{WOLF_DARK}" stroke-width="3" stroke-linejoin="round"/>'
             '<path d="M23 -164 L25 -184 L34 -166Z" fill="#FFC9D6"/>')
    head = (pv("c-ear c-ear-l", -16, -158, ear_l) + pv("c-ear c-ear-r", 28, -164, ear_r)
            + f'<circle cx="0" cy="-138" r="36" fill="{WOLF}" stroke="{WOLF_DARK}" stroke-width="3"/>'
            + f'<ellipse cx="30" cy="-132" rx="22" ry="15" fill="{WOLF_LIGHT}" stroke="{WOLF_DARK}" stroke-width="2.5"/>'
            + f'<ellipse cx="48" cy="-138" rx="8" ry="6" fill="{INK}"/>'
            + pv("c-cheeks", 18, -128, cheeks)
            + pv("c-eyes", 6, -150, eyes)
            + f'<path d="M-14 -162 Q-6 -166 2 -162 M10 -164 Q18 -168 26 -164" stroke="{WOLF_DARK}" stroke-width="2.5" fill="none" stroke-linecap="round"/>'
            + pv("c-mouth", 36, -126, mouth))
    body = f"""
    {pv("c-tail", -36, -70, tail)}
    {pv("c-leg c-leg-b", -14, -22, f'<rect x="-22" y="-26" width="15" height="28" rx="7" fill="{WOLF_DARK}" transform="{leg_back}"/>')}
    {pv("c-leg c-leg-f", 15, -22, f'<rect x="8" y="-26" width="15" height="28" rx="7" fill="{WOLF_DARK}"/>')}
    <ellipse cx="0" cy="-60" rx="38" ry="44" fill="{WOLF}" stroke="{WOLF_DARK}" stroke-width="3"/>
    <ellipse cx="4" cy="-54" rx="22" ry="30" fill="{WOLF_LIGHT}"/>
    <ellipse cx="-34" cy="-62" rx="10" ry="20" transform="rotate(20 -34 -62)" fill="{WOLF}" stroke="{WOLF_DARK}" stroke-width="2.5"/>
    <ellipse cx="36" cy="-62" rx="10" ry="20" transform="rotate(-20 36 -62)" fill="{WOLF}" stroke="{WOLF_DARK}" stroke-width="2.5"/>
    <path d="M-26 -98 Q0 -84 28 -98 L26 -88 Q0 -76 -24 -88Z" fill="#C7B3FF"/>
    <path d="M10 -86 L18 -64 L4 -66Z" fill="#B39BFF"/>
    {pv("c-head", 0, -100, head)}"""
    return (f'<g class="char wolf" data-id="wolf" data-tap="wolf" transform="translate({x} {y}) scale({s*fx} {s})">'
            f'<g class="c-move"><g class="c-sway"><g class="c-breathe">{body}</g></g></g></g>')


# ---------- houses (pieces appear in order --i when the engine "builds" them) ----------
def sparkles(points):
    star = lambda x, y: f'<path d="M{x} {y-10} L{x+3} {y-3} L{x+10} {y} L{x+3} {y+3} L{x} {y+10} L{x-3} {y+3} L{x-10} {y} L{x-3} {y-3}Z" fill="#FFE07A"/>'
    return "".join(f'<g class="fx-sparkle" style="--i:{i}" opacity="0">{pv("c-pop", x, y, star(x, y))}</g>'
                   for i, (x, y) in enumerate(points))


def straw_house(x, y, s=1.0):
    strands = [("M-80 -130 Q-70 -190 -40 -208"), ("M-40 -116 Q-34 -180 -8 -220"), ("M0 -112 Q6 -170 26 -218"),
               ("M40 -116 Q46 -170 64 -200"), ("M76 -124 Q84 -160 90 -170")]
    parts = [
        piece('<rect x="-80" y="-60" width="160" height="60" rx="10" fill="url(#straw)" stroke="#DDAE3C" stroke-width="3"/>', 0, "rise"),
        piece('<rect x="-80" y="-120" width="160" height="64" rx="10" fill="url(#straw)" stroke="#DDAE3C" stroke-width="3"/>', 1, "rise"),
        piece('<path d="M-104 -112 Q-96 -220 0 -228 Q96 -220 104 -112 Q60 -100 0 -104 Q-60 -100 -104 -112Z" fill="#FFD56B" stroke="#DDAE3C" stroke-width="3"/>', 2, "drop"),
    ] + [piece(f'<path d="{d}" stroke="#E7BE52" stroke-width="3" fill="none" stroke-linecap="round"/>', 3 + i, "pop")
         for i, d in enumerate(strands)] + [
        piece('<path d="M-24 0 V-58 Q0 -80 24 -58 V0Z" fill="#E0A85C" stroke="#C48B45" stroke-width="3"/><circle cx="14" cy="-30" r="3.5" fill="#8C5E2E"/>', 8, "pop"),
        piece('<circle cx="-52" cy="-70" r="16" fill="#BFE3FF" stroke="#DDAE3C" stroke-width="3"/>', 9, "pop"),
    ]
    return (f'<g class="house" data-id="straw-house" data-tap="straw-house" transform="translate({x} {y}) scale({s})">'
            f'<g class="c-move">{"".join(parts)}</g></g>')


def stick_house(x, y, s=1.0):
    sticks = "".join(piece(f'<rect x="{-80 + i*22.86:.1f}" y="-120" width="22.9" height="120" rx="7" '
                           f'fill="{"#C99364" if i % 2 else "#D9A877"}" stroke="#A8744A" stroke-width="2.5"/>'
                           f'<circle cx="{-80 + i*22.86 + 11:.1f}" cy="{-90 + (i % 3)*24}" r="2" fill="#A8744A"/>', i, "drop")
                     for i in range(7))
    rest = (piece('<path d="M-100 -116 L0 -206 L100 -116Z" fill="#C99364" stroke="#A8744A" stroke-width="3" stroke-linejoin="round"/>'
                  '<path d="M-70 -126 L0 -190 M-40 -122 L4 -164 M70 -126 L4 -188 M40 -122 L0 -160" stroke="#A8744A" stroke-width="3" stroke-linecap="round"/>', 7, "drop")
            + piece('<rect x="-24" y="-64" width="48" height="64" rx="8" fill="#9C6B43" stroke="#7E5333" stroke-width="3"/><circle cx="14" cy="-32" r="3.5" fill="#FFE07A"/>', 8, "pop")
            + piece('<rect x="34" y="-92" width="34" height="30" rx="6" fill="#BFE3FF" stroke="#A8744A" stroke-width="3"/>', 9, "pop"))
    return (f'<g class="house" data-id="stick-house" data-tap="stick-house" transform="translate({x} {y}) scale({s})">'
            f'<g class="c-move">{sticks}{rest}</g></g>')


def brick_house(x, y, s=1.0, faces=False, build=False, shine=False):
    win = ('<rect x="-84" y="-112" width="84" height="64" rx="12" fill="#FFF6D6" stroke="#B5644F" stroke-width="3"/>'
           if faces else
           '<rect x="-70" y="-94" width="46" height="40" rx="8" fill="#BFE3FF" stroke="#B5644F" stroke-width="3"/>'
           '<path d="M-47 -94 V-54 M-70 -74 H-24" stroke="#B5644F" stroke-width="3"/>')
    door = ('<path d="M8 0 V-72 Q36 -96 64 -72 V0Z" fill="#8CC4F2" stroke="#5E9FD6" stroke-width="3"/>'
            '<circle cx="52" cy="-36" r="4" fill="#FFE07A"/>')
    roof = ('<path d="M-112 -130 L0 -224 L112 -130Z" fill="#A99BC6" stroke="#8576A8" stroke-width="3" stroke-linejoin="round"/>'
            '<path d="M-80 -150 H80 M-50 -176 H50" stroke="#8576A8" stroke-width="3" stroke-linecap="round" opacity=".6"/>')
    chimney = ('<rect x="44" y="-218" width="30" height="56" fill="url(#bricks)" stroke="#B5644F" stroke-width="3"/>'
               '<rect x="40" y="-226" width="38" height="12" rx="4" fill="#9E8FB8"/>')
    if build:
        # 6 rows x 6 bricks, laid bottom-up, one by one
        bricks, n = "", 0
        for r in range(6):
            y0 = -136 + (5 - r) * 22.67
            off = 0 if r % 2 == 0 else -15
            for c in range(7):
                bx = -90 + off + c * 30
                x0, x1 = max(bx, -90), min(bx + 30, 90)
                if x1 - x0 < 6:
                    continue
                bricks += piece(f'<rect x="{x0:.1f}" y="{y0:.1f}" width="{x1-x0:.1f}" height="22.7" rx="3" fill="#F29A86" stroke="#D9775F" stroke-width="2.5"/>', n, "drop")
                n += 1
        body = (bricks + piece(chimney, n, "drop") + piece(roof, n + 1, "drop")
                + piece(win, n + 2, "pop") + piece(door, n + 3, "pop")
                + piece('<rect x="-6" y="-6" width="84" height="8" rx="4" fill="#D9775F"/>', n + 3, "pop"))
    else:
        body = (chimney + '<rect x="-90" y="-136" width="180" height="136" rx="6" fill="url(#bricks)" stroke="#B5644F" stroke-width="3"/>'
                + roof + win + door + '<rect x="-6" y="-6" width="84" height="8" rx="4" fill="#D9775F"/>')
    sp = sparkles([(-120, -150), (118, -120), (-60, -250), (100, -40), (0, -260)]) if shine else ""
    return (f'<g class="house" data-id="brick-house" data-tap="brick-house" transform="translate({x} {y}) scale({s})">'
            f'<g class="c-move">{body}</g>{sp}</g>')


def straw_bundle(x, y, s=1.0):
    return f"""
<g class="prop" data-id="straw" data-tap="straw" transform="translate({x} {y}) scale({s})"><g class="c-move">
  <path d="M-34 0 L-20 -70 L20 -70 L34 0Z" fill="#FFE08A" stroke="#DDAE3C" stroke-width="3" stroke-linejoin="round"/>
  <path d="M-24 0 L-12 -66 M-8 0 L-4 -70 M8 0 L6 -70 M24 0 L14 -66" stroke="#E7BE52" stroke-width="3"/>
  <rect x="-28" y="-40" width="56" height="9" rx="4" fill="#FF9EC0"/>
</g></g>"""


def stick_pile(x, y, s=1.0):
    sticks = [(-40, -6, -8), (-30, -18, 6), (-36, -30, -4), (-26, -42, 10)]
    out = "".join(f'<rect x="{dx}" y="{dy}" width="80" height="12" rx="6" fill="#C99364" stroke="#A8744A" '
                  f'stroke-width="2.5" transform="rotate({r} {dx+40} {dy+6})"/>' for dx, dy, r in sticks)
    return f'<g class="prop" data-id="sticks" data-tap="sticks" transform="translate({x} {y}) scale({s})"><g class="c-move">{out}</g></g>'


def brick_stack(x, y, s=1.0):
    rows = [(-45, -20, 3), (-30, -40, 2), (-15, -60, 1)]
    out = ""
    for x0, y0, n in rows:
        for i in range(n):
            out += (f'<rect x="{x0+i*30}" y="{y0}" width="30" height="20" rx="3" fill="#F29A86" '
                    f'stroke="#D9775F" stroke-width="2.5"/>')
    return f'<g class="prop" data-id="bricks" data-tap="bricks" transform="translate({x} {y}) scale({s})"><g class="c-move">{out}</g></g>'


def wind(x, y, s=1.0):
    return f"""
<g class="fx-wind" data-id="wind" data-tap="wind" transform="translate({x} {y}) scale({s})" stroke="#8EC3F0" stroke-width="9" fill="none" stroke-linecap="round">
  <path class="fx-gust" style="--i:0" pathLength="100" d="M0 -30 H90 Q120 -30 116 -54 Q112 -72 94 -66"/>
  <path class="fx-gust" style="--i:1" pathLength="100" d="M10 0 H130"/>
  <path class="fx-gust" style="--i:2" pathLength="100" d="M0 30 H80 Q110 30 106 52 Q102 70 84 64"/>
</g>"""


def debris(points):
    """Loose bits of straw and sticks that float in the wolf's breath."""
    out = ""
    for i, (x, y, kind) in enumerate(points):
        shape = (f'<path d="M{x-13} {y+6} L{x+13} {y-6}" stroke="#E7BE52" stroke-width="5" stroke-linecap="round"/>' if kind == "straw"
                 else f'<rect x="{x-14}" y="{y-4}" width="28" height="8" rx="4" fill="#C99364"/>')
        out += f'<g class="fx-debris" style="--i:{i}">{pv("c-spin", x, y, shape)}</g>'
    return f'<g data-id="debris">{out}</g>'


# ---------- pages ----------
GY = 430  # ground line

def base(extra_clouds=True):
    return sky() + sun() + (cloud(150, 90, 1, 52) + cloud(420, 60, .8, 64) if extra_clouds else "") + hills(GY)


def page(name, title, *layers):
    """Group the scene into the standard layer stack: background, characters & objects, foreground."""
    bg, mid, fg = layers
    pages[name] = (f'<g class="layer layer-back">{bg}</g><g class="layer layer-main">{mid}</g>'
                   f'<g class="layer layer-front">{fg}</g>', title)
    _counter.clear()          # ids restart on every page: flower-1, cloud-1 ...


pages = {}

page("cover", "Three little pigs in front of a brick house",
     base(), brick_house(560, 455, 1.15)
     + pig(170, 500, "yellow", 1.2) + pig(320, 515, "green", 1.25) + pig(455, 505, "blue", 1.2, wave=True),
     flowers([(60, 520), (700, 530), (760, 500), (240, 560)]) + grass_tufts([(110, 560), (640, 575), (380, 585)]))

page("p01", "Three little pigs standing together in a meadow",
     base() + tree(735, 432, .9) + butterfly(110, 330, "#C7B3FF", 0),
     pig(215, 520, "yellow", 1.7) + pig(400, 535, "green", 1.75) + pig(585, 520, "blue", 1.7),
     flowers([(70, 470), (720, 480), (650, 540), (130, 560), (760, 560)]) + grass_tufts([(320, 560), (480, 570), (90, 520)]))

page("p02", "A little pig in a yellow hat next to a straw house and a bundle of straw",
     base() + butterfly(330, 250, "#FFB27A", 1),
     straw_house(470, 455, 1.2) + straw_bundle(690, 540, 1.6) + pig(200, 535, "yellow", 1.8, holding="straw"),
     flowers([(80, 540), (360, 560)]))

page("p03", "A little pig in a green hat next to a stick house and a pile of sticks",
     base() + butterfly(640, 280, "#8CC4F2", 2),
     stick_house(470, 455, 1.2) + stick_pile(680, 545, 1.5) + pig(200, 535, "green", 1.8, holding="stick"),
     flowers([(80, 540), (360, 560)]))

page("p04", "A little pig in a blue cap carrying a brick next to a brick house",
     base(),
     brick_house(470, 455, 1.15, build=True) + brick_stack(700, 555, 1.6) + pig(200, 535, "blue", 1.8, holding="brick"),
     flowers([(80, 540), (360, 560)]))

page("p05", "A friendly-looking wolf walking along a path towards three little houses",
     base() + path_road(GY) + tree(70, 440, .8)
     + straw_house(470, 400, .55) + stick_house(590, 400, .55) + brick_house(715, 400, .55),
     wolf(220, 545, 1.45, walking=True),
     flowers([(420, 560), (760, 560)]))

page("p06", "The wolf puffing out his cheeks and blowing at the strong brick house",
     base(),
     brick_house(560, 470, 1.2) + wind(270, 300, 1.0)
     + debris([(300, 250, "straw"), (360, 340, "stick"), (420, 280, "straw"), (330, 370, "straw"), (400, 230, "stick")])
     + wolf(160, 555, 1.45, blowing=True),
     flowers([(380, 560), (760, 560)]))

page("p07", "Three little pigs smiling safely through the window of the brick house",
     base(),
     brick_house(420, 530, 1.75, faces=True, shine=True)
     + peeking_pig(298, 412, "yellow", .62) + peeking_pig(345, 404, "green", .62) + peeking_pig(392, 412, "blue", .62),
     flowers([(120, 540), (200, 560), (640, 545), (720, 565)]) + grass_tufts([(80, 500), (700, 500)]))

page("p08", "Three happy little pigs waving goodbye under a rainbow",
     sky() + rainbow(400, 440, 340) + sun() + cloud(140, 100, 1, 56) + hills(GY) + butterfly(95, 300, "#FF9EC0", 3),
     brick_house(660, 440, .8)
     + pig(170, 530, "yellow", 1.6, wave=True) + pig(340, 545, "green", 1.65, wave=True) + pig(510, 530, "blue", 1.6, wave=True),
     flowers([(70, 540), (590, 560), (760, 545)]))


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name, (body, title) in pages.items():
        (OUT / f"{name}.svg").write_text(svg(body, title), encoding="utf-8")
        print("wrote", OUT / f"{name}.svg")


if __name__ == "__main__":
    main()
