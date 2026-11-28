# ChatGPT Illustration Pack — The Three Little Pigs

Use your ChatGPT Plus image generation to create the artwork, then upload the files to GitHub.
The app already supports **layered PNG/WebP scenes** (`js/raster.js`), so blinking, breathing, swaying,
talking, building, tapping and narration sync keep working with this art.

**Sample first: page 4 (the brick house).** After you approve it, the same steps cover the other 7 pages.

---

## 0. How to work in ChatGPT
1. Start **one chat for the whole story**, so ChatGPT remembers the characters.
2. Paste the **Style block** (below) first, then create the **character sheets**, then the **page 4 layers**.
3. For each new image, attach the character sheet and say *"same character as the reference, same style"*.
4. For eyes-closed or mouth-open versions, use **Edit** on the finished character image: *"Change only the eyes to gently closed. Keep everything else identical: same pose, size, position, canvas and transparent background."*
5. Download each image as **PNG**, rename it exactly as listed, and upload (section 4).

> ⚠️ The pigs must **not** look like any existing cartoon character (for example, Peppa Pig). Keep our design: rounder bodies, overalls, a hat each, snouts drawn from the front, big shiny eyes.

---

## 1. Style block (paste first, reuse at the start of any new chat)

```
You are illustrating a premium bilingual picture book for children aged 2–4, "The Three Little Pigs".
Style: soft pastel children's picture-book illustration, gentle gouache-and-watercolour texture, rounded friendly
shapes, warm soft daylight from the upper left, subtle soft shadows, calm and cosy, simple uncluttered composition,
large clear characters, no outlines thicker than needed, no text, no letters, no logos, no watermark.
Palette: sky blue #BFE3FF, meadow greens #A8DDAA / #8CCB92, pig pink #FFC4D3, butter yellow #FFD66B,
mint green #8FD6A6, soft blue #8CC4F2, brick coral #F29A86, lilac roof #A99BC6, wolf lilac-grey #B8B3CF.
Everything must look gentle and never frightening. Characters must stay identical across all images.
Original designs only – must not resemble any existing cartoon, film or brand character.
```

## 2. Character reference sheets

**2a. The three little pigs**
```
Character reference sheet on a plain white background: three little pig siblings standing side by side, full body,
front view, plus a 3/4 view of each. Chubby round pink pigs with soft pink skin, round heads, small pointed ears,
a round snout with two nostrils, big shiny dark eyes with white highlights, rosy cheeks, small smile, curly tail.
Pig 1: yellow straw sun hat with a pink ribbon, yellow overalls with two white buttons.
Pig 2: green knitted beanie with a pom-pom, green overalls with two white buttons.
Pig 3: blue builder cap with a short peak, blue overalls with two white buttons.
Same height and body shape for all three. Friendly, cheerful expressions. No text.
```

**2b. The wolf**
```
Character reference sheet on a plain white background: a soft, friendly, slightly silly wolf for toddlers.
Full body front view and 3/4 view. Lilac-grey fluffy fur, lighter cream belly and muzzle, big round friendly eyes
with highlights, soft rounded ears with pink insides, small dark nose, a purple scarf, bushy tail.
Mouth closed or gently smiling – NO teeth, NO claws, nothing scary. Standing upright on two legs like the pigs.
Also show one pose with puffed-out cheeks (blowing). No text.
```

## 3. Page 4 layers (brick house)

Exact file names and sizes. **Transparent background** for everything except the background.

| # | File | Size (px) | Prompt (after the style block, attach the pig sheet) |
|---|---|---|---|
| 1 | `background.webp` (or `.png`) | 1600 × 1200 | *Landscape storybook background only, NO characters and NO house: bright morning meadow, gentle rolling hills, a few small round trees far away, soft clouds, a smiling sun in the upper right. Keep the centre-right area (where a house will stand) and the lower left (where a pig will stand) as open grass. No text.* |
| 2 | `house-brick.png` | 1240 × 1172 | *A cosy little brick house, front view, coral bricks, lilac roof, one chimney, a window with a flower box, a soft blue arched door. Transparent background, house fills the canvas, base of the house touching the bottom edge, no ground, no shadow.* |
| 3 | `bricks.png` | 1200 × 800 | *A small neat pyramid stack of coral bricks (3, 2, 1). Transparent background, touching the bottom edge.* |
| 4 | `pig-blue.png` | 1024 × 1280 | *Pig 3 from the reference (blue builder cap, blue overalls), full body, standing, facing slightly right, happily holding one brick in its right hand. Transparent background. Centred horizontally, feet touching the bottom edge, top of the cap near the top edge.* |
| 5 | `pig-blue-blink.png` | 1024 × 1280 | **Edit** image 4: *close only the eyes gently (happy closed eyes). Everything else identical.* |
| 6 | `pig-blue-talk.png` | 1024 × 1280 | **Edit** image 4: *open only the mouth a little, as if speaking happily. Everything else identical.* |
| 7 | `foreground.png` | 1600 × 1200 | *Only a few small flowers and grass tufts along the very bottom edge; the rest of the canvas fully transparent.* |

Optional (smoother waving): `pig-blue-arm.png`, the same 1024 × 1280 canvas with **only** the right arm, and `pig-blue.png` redrawn without that arm.

## 4. Upload
1. On GitHub, open **ChickyCrabby/Play-Stories** › `assets/images/three-little-pigs/` › **Add file › Upload files**.
2. In the file name box, type the folder `raster/p04/` and drop the 7 files with the exact names above. Commit.
3. Tell me "page 4 art uploaded". I'll check the images, fine-tune positions, set `"enabled": true` for page 4's scene in `data/stories/three-little-pigs.json`, and test.

(Or attach the images in this chat and I'll commit them.)

## 5. Rights and terms
- Check OpenAI's current terms for ownership and commercial use of generated images before public commercial release or App Store submission. Keep the chat history as a record.
- Edge TTS narration uses Microsoft's online read-aloud voices. Its terms for commercial redistribution aren't clear. Review them (or switch to a licensed voice) before a commercial release.

---

## Round 4 (optional): three replacements

All 8 pages already have painted art. These would make pages 7 and 8 closer to the story:

| # | File name | Page | What |
|---|---|---|---|
| 1 | house-brick-window-pigs | 7 | The full-size image again (not the overview sheet), white background |
| 2 | pig-blue-wave | 8 | EDIT pig-blue-front: wave one hand. Same soft style: **no dark outlines, no star on the cap** |
| 3 | wolf-goodbye | 8 | EDIT the wolf sheet front pose: waving. Same soft style: **no outlines, cream belly, no teeth** |

## Round 2: images still needed (after page 4)

Continue in the **same ChatGPT chat** (the character sheets must stay in that conversation). Ask for a **transparent background** on all character and object images. Save with these names:

| # | File name | For page | What |
|---|---|---|---|
| 1 | pig-yellow-front-eyes-closed | 1 | EDIT the yellow pig front image: only close the eyes |
| 2 | pig-green-front-eyes-closed | 1 | EDIT the green pig front image: only close the eyes |
| 3 | pig-blue-front-eyes-closed | 1 | EDIT the blue pig front image: only close the eyes |
| 4 | house-straw | 2, 5 | straw house, same style as the brick house |
| 5 | straw-bundle | 2 | bundle of straw tied with a pink ribbon |
| 6 | pig-yellow-straw | 2 | yellow pig holding some straw |
| 7 | pig-yellow-straw-eyes-closed | 2 | EDIT #6: only close the eyes |
| 8 | house-stick | 3, 5 | wooden stick house, same style |
| 9 | sticks-pile | 3 | small neat pile of sticks |
| 10 | pig-green-stick | 3 | green pig holding a stick |
| 11 | pig-green-stick-eyes-closed | 3 | EDIT #10: only close the eyes |
| 12 | background-path | 5 | same meadow with a winding path, no characters, no houses |
| 13 | wolf-walk | 5 | wolf walking, side view facing right |
| 14 | wolf-walk-eyes-closed | 5 | EDIT #13: only close the eyes |
| 15 | wolf-front-eyes-closed | 6 | EDIT the wolf front pose: only close the eyes |
| 16 | house-brick-window-pigs | 7 | EDIT the brick house: three happy pig faces in the window |
| 17 | background-rainbow | 8 | EDIT the meadow background: add a soft pastel rainbow |
| 18 | pig-yellow-wave / pig-green-wave / pig-blue-wave | 8 | each pig waving goodbye (3 images) |
| 19 | wolf-wave-away | 8 | wolf walking away to the left, looking back and waving |
| 20 | cover | Library | full scene: three pigs in front of the brick house (not transparent) |
