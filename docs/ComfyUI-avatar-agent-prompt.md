# ComfyUI Avatar Generation: Agent Prompt

> **What this is.** A prompt you give to an AI agent (Claude Code or similar) that can run commands and reach your ComfyUI server. The agent builds her **Avatar** asset set (the small chibi character on the dsh chat box) by driving ComfyUI's HTTP API.
>
> **Source of truth.** The specs, sizes, durations, and prompt wording come from `docs/素材规格与提示词.md` (the Asset Guide; sections "Base Character" and "2. Avatar"). If that file and this one disagree, the Asset Guide wins; tell the agent so.
>
> **How to use.**
> 1. Fill in the three `{{...}}` values in "Your inputs" (ComfyUI URL, output folder, style).
> 2. Give the agent everything from the line `=== PROMPT START ===` to the end of the file.
> 3. The agent stops at four checkpoints and waits for you: choosing the character portrait, approving the turnaround, approving the standing image, and the final delivery.
>
> **What you do afterwards** (the agent does not): upload the files to dsh → Her → Asset Library, click "Remove Background" on each, and set up Choreography. The table in section 9 of the prompt says where each file goes.

---

=== PROMPT START ===

# Task

You are producing the **Avatar asset set** for "Jinni", a desktop companion in the dsh-her plugin. You will do this with the user's local **ComfyUI** installation. The set is **1 still image + 10 short looping/one-shot videos**, all 512×512, all on a solid green background. Do not generate anything outside this list unless the user asks.

Work through the stages in order. Stop at every **CHECKPOINT** and wait for the user. Keep a running log in `{{OUTPUT_DIR}}/manifest.json` (see section 8).

## Your inputs

```
COMFYUI_URL   = {{http://127.0.0.1:8188}}
OUTPUT_DIR    = {{absolute path to an empty folder you may write to}}
STYLE         = {{anime | photoreal | pixel}}      # default: anime
```

If any value is missing or still in `{{ }}`, ask the user before doing anything else.

## Rules that apply to everything

1. **Only touch ComfyUI through its API and only write inside `OUTPUT_DIR`.** Do not edit ComfyUI's install folder, workflows already saved there, or any other project.
2. **Do not install custom nodes, download models, or `pip install` anything into ComfyUI without asking.** If the best model for a stage is missing, say what is missing, what it is for, and its approximate size; let the user decide. Using what is already installed is always allowed.
3. **Never invent node names or model filenames.** Read them from the server (section 1) and build workflows from what exists.
4. **Same person, same outfit, always.** Outfit changes are out of scope.
5. **No text anywhere in any image or video**: no subtitles, watermarks, logos other than the character's own emblem, UI. **No audio** in any video.
6. **Fixed camera** in every video: no push-in, pull-out, pan, zoom, or cut.
7. **Do not overwrite earlier candidates.** Number every output; keep rejected ones in `OUTPUT_DIR/rejected/`.
8. **Record the seed, model, and workflow for each output** so a clip can be redone exactly.
9. If a generation fails in ComfyUI (out of memory, missing input), fix the cause or report it. Do not silently downgrade size, steps, or frame count; say so if you do.

---

## 1. Discover what ComfyUI can do

Before writing any workflow:

1. `GET {COMFYUI_URL}/system_stats` → confirms it is up; note GPU name and **free VRAM**.
2. `GET {COMFYUI_URL}/object_info` → the full list of nodes. Note which of these exist (names vary by version, so search the list; do not assume):
   - image generation / editing nodes and the model-loader nodes' file lists (checkpoints, diffusion models, text encoders, VAEs, LoRAs, ControlNets, IP-Adapter / reference nodes);
   - **image-to-video nodes that take both a first frame and a last frame** (for example a Wan first/last-frame node; also check LTX-Video and similar). This is mandatory for the videos; see below;
   - video output / combine nodes (`SaveVideo`, `CreateVideo`, `VHS_VideoCombine`, or similar).
3. `GET {COMFYUI_URL}/models/<folder>` (checkpoints, diffusion_models, loras, text_encoders, vae, controlnet, clip_vision) for the actual model files.
4. Check whether ComfyUI ships built-in workflow templates (the Templates menu; also `GET /workflow_templates` on recent versions). If an image-to-video or first/last-frame template exists, build your API-format workflow from its graph rather than from scratch.
5. Check for `ffmpeg` and `ffprobe` on the machine you run on (needed for conversion and QA), and Python with Pillow and numpy.

Then **choose and report your plan to the user in one short message**: for each of the two jobs below, which installed model/nodes you will use and why.

- **Job A, stills with a character reference.** Needs a model that can take a reference image and keep the same person: an image-edit model (for example Flux Kontext, Qwen-Image-Edit), or a base model plus IP-Adapter / PuLID / a character LoRA. Preferred: whichever gives the best likeness of the *reference sheet*.
- **Job B, first-and-last-frame video.** Needs a model and node that accept a start image **and** an end image (we always give it the same image twice, so the clip loops). A plain image-to-video model without a last-frame input is a poor fit: the loop will not close. If none is installed, stop and tell the user what to install (for example a Wan 2.x first/last-frame model) rather than continuing with a weaker approach.

If Job A has no suitable reference-conditioning route, say so; the fallback is plain text-to-image with the character text plus several attempts, and the user must accept the weaker consistency.

**API mechanics** (use whatever HTTP client you have):
- Upload an input image: `POST /upload/image` (multipart, field `image`).
- Queue: `POST /prompt` with `{"prompt": <API-format graph>, "client_id": "<uuid>"}` → returns `prompt_id`.
- Wait: poll `GET /history/{prompt_id}` until it has outputs (or watch `/ws`). Report progress to the user at each completed item, not every step.
- Fetch results: `GET /view?filename=...&subfolder=...&type=output`.
- API-format graphs are `{ "<node id>": {"class_type": "...", "inputs": {...}} }`; links are `["<node id>", <output index>]`.

---

## 2. The character

**Name:** Jinni. **Default template: Anime Whale Girl** (used unless `STYLE` says otherwise).

The three features below **must be visible in every image and video** (QA checks them):
1. the silver whale-tail hair accessory on top of her head (right side, slanted);
2. the small DeepSeek blue whale logo on the lower-left front of her skirt;
3. the long deep-ocean-blue whale tail behind her.

### Character text, Anime Whale Girl (adult form, for the portrait and turnaround)

```
An adult female Whale Girl, approximately twenty-two years old, rendered as a beautiful anime-style character illustration. She has a tall, slender figure of approximately eight heads in height, elegant shoulders and neckline, a high, narrow waist, and long, straight legs, with the overall proportions of an adult female character in a fashion illustration.
She has waist-length silver-white hair, soft and lustrous, with the ends gradually transitioning into a clear, pale sea blue as though soaked in seawater. Light, side-swept bangs fall across her forehead, with two long, fine locks framing her face. A thin three-strand braid sits in front of her left ear, finished with a small pearl at its end.
She has a small oval face and delicate features. Her eyes are a clear, pale sea-green, with irises that transition from deep teal around the outer edge to a translucent light green at the center, scattered with tiny rippling-water highlights. Her eyelashes are long and fine, the outer corners of her eyes lift slightly, and her expression is gentle and lively, with a faint smile at the corners of her mouth.
A silver, openwork whale-tail hair accessory is worn at a slant on the upper right side of her head. Its two flukes sweep upward, their surfaces inlaid with a row of tiny pearls and sea-blue rhinestones, and two short pearl tassels hang from its tip.
She wears a formal dress inspired by ocean waves. The bodice is a fitted, pearl-white satin top with a stand collar and no sleeves. A ring of fine silver-thread wave embroidery circles the neckline, and a row of small mother-of-pearl buttons runs down the chest. A short, sheer, deep-ocean-blue tulle capelet drapes over her shoulders, its edges gently curled like breaking waves. A fine silver chain belt with a small seashell clasp at the center cinches her slender waist.
The skirt has an asymmetrical high-low cut: the front hem falls above the knees, while the back reaches her ankles. Layers of tulle form the skirt, transitioning gradually from pearl white at the waist through misty blue and sea blue to deep ocean blue at the bottom, like the progression from a shallow shore into the deep sea. Tiny silver sequins along the hem shimmer like light on the water. The small DeepSeek blue whale logo is embroidered in silver-blue silk thread on the lower-left front of the skirt, approximately palm-sized and clearly visible.
She wears nearly transparent, pale, sheer stockings and silver-white, strappy high-heeled sandals, each ankle strap decorated with a small pearl.
A delicate pearl choker circles her neck, with a translucent sea-glass teardrop pendant hanging at its center. She wears a small silver whale-tail earring on each ear and a fine silver chain bracelet on her left wrist.
A long, flowing, deep-ocean-blue whale tail extends from behind her waist, reaching her calves. It has a soft, silken sheen and curves gracefully to one side. Its pale-blue underside bears several parallel fine white lines resembling the ventral grooves of a blue whale. Two broad flukes spread from its tip, their edges fading into translucent pale cyan.
Her demeanor is gentle, elegant, and lively, like a songstress performing by the sea beneath moonlight. The palette consists primarily of pearl white, silver white, misty blue, sea blue, and deep ocean blue, accented with silver; do not use gold.
Avoid: short or stocky proportions, short legs, an oversized head with a small body, disproportionate anatomy, cheap or crude clothing, and a plastic appearance.
```

### Other styles

If `STYLE` is `photoreal` or `pixel`, take the matching character text from `docs/素材规格与提示词.md` ("Six Starter Templates" → *Photorealistic Whale Girl* or *Pixel Art Whale Girl*) and use that text wherever the anime text appears. Use these **style lines** in place of the anime style line in each prompt below:

| STYLE | Style line (replaces "High-quality anime illustration…") | Chibi form (avatar) |
|---|---|---|
| anime | High-quality anime illustration in a polished Japanese animation style, with clean, refined linework, soft layered lighting and shading, intricate details in the clothing fabrics, embroidery, and accessories, high detail, and high definition. | a chibi character, approximately two heads tall, with a large head and small body and a cute rounded design |
| photoreal | High-end commercial photography, photorealistic, realistic skin and fabric textures, soft studio lighting, high definition; no illustrated look and no plastic appearance. | a chibi resin figurine (Nendoroid-like texture), approximately two heads tall, with a large head and small body, photographed as a realistic macro shot |
| pixel | 16-bit pixel art, like SNES-era character illustrations: crisp square pixel edges, uniform pixel size, a limited palette (no more than 32 colors), flat color blocks with a small amount of regular dithering, no anti-aliasing, no blurring, no gradient noise, no photorealistic lighting. For video: keep the pixel size constant, move one pixel at a time frame to frame, use no smooth interpolation or motion blur. | a chibi pixel-art character, approximately two heads tall, proportions of approximately 32 × 48 pixels, a cute rounded design |

For `pixel`, do **not** let any resize step blur: use nearest-neighbour scaling only, and keep a 512×512 generation size that is a whole multiple of the art's pixel grid.

If the user wants a different character (for example the girlfriend or boyfriend templates, or their own), they will paste the character text; the three Whale Girl features then no longer apply, and you replace them with the features the user lists as mandatory.

---

## 3. Stage 1: Character design portrait → CHECKPOINT 1

**Output:** 4 candidates, `portrait_01.png` … `portrait_04.png`. **Size:** 1024×1536 (portrait 2:3). PNG.

Prompt = the character text (section 2), then:

```
Character design portrait: front-facing, full-body view, in a natural, elegant standing pose with an upright body and weight resting on one leg. Her hands hang naturally at her sides, she looks at the camera, and her mouth is closed in a gentle, faint smile.
Pure white, perfectly uniform background with no ground line, shadows, or objects. Soft, even lighting.
Portrait composition, 2:3, with the character centered and a little empty space above her head and below her feet. {STYLE LINE}
No text, subtitles, watermarks, or logos in the image.
These three features must be retained: the whale-tail hair accessory on top of her head; the small DeepSeek blue whale logo on her skirt; and the blue whale tail behind her.
```

Negative prompt (if the model uses one): `text, watermark, signature, extra limbs, extra fingers, deformed hands, cropped, cut off feet, short legs, oversized head, cheap clothing, plastic skin, blurry, low quality, gold jewelry, background clutter, shadows on floor`.

Different seeds, otherwise identical settings. Hands, the three features, and full body in frame matter more than anything else.

**CHECKPOINT 1.** Show the user the four candidates (file paths; open them if you can). Say briefly which you think is best and why. **Wait for their choice.** They may ask for another batch or different wording. Copy the chosen one to `portrait.png`.

---

## 4. Stage 2: Three-view turnaround → CHECKPOINT 2

**Input:** `portrait.png` as the reference image. **Output:** 3 candidates, `turnaround_01.png`…; **size 2048×1152** (landscape 16:9). PNG.

(If the model cannot make 2048×1152 in one pass, generate at its best size with the same 16:9 ratio and upscale; say so.)

```
The reference image is this character's design portrait. The person must be identical to the reference: keep the same hairstyle, hair color, facial features, clothing, and color scheme, without changes.

Draw a three-view character design sheet: three full-body views in the same image, arranged from left to right as front, right side, and back. All three figures are the same height, with their feet on the same horizontal line, standing naturally with their arms held slightly away from their bodies.
Pure white background, even lighting, and no shadows. Landscape 16:9, with the three figures evenly spaced and not overlapping. {STYLE LINE}
No text, subtitles, watermarks, or logos in the image. No labels or arrows.
These three features must be retained: the whale-tail hair accessory on top of her head; the small DeepSeek blue whale logo on her skirt; and the blue whale tail behind her.
```

Check: hairstyle, outfit, and accessories match across all three; the tail is correct from the back and side; feet on one line.

**CHECKPOINT 2.** Show the candidates and recommend one. **Wait for approval.** Copy the chosen one to `turnaround.png`. This is the reference for everything after this point (give it to Job A tools as the reference image).

---

## 5. Stage 3: Avatar standing image → CHECKPOINT 3

This image is also the **first and last frame of every video**, so it must be right.

**Input:** `turnaround.png` as reference. **Output:** 4 candidates, `standing_01.png`…. **Size:** 512×512 (square). Generating at 1024×1024 and downscaling to 512×512 with Lanczos is fine (nearest-neighbour for `pixel`). **Format:** PNG.

```
The reference image is this character's three-view turnaround. The person must be identical to the reference: keep the same hairstyle, hair color, facial features, clothing, and color scheme, without changes.

Draw this character as {CHIBI FORM}: full-body view, standing, facing forward and turned slightly to one side, one hand waving gently, looking at the camera with a happy smile. Both feet touch the bottom edge of the image, as though standing on the edge of a platform. The character is approximately 70% of the image height, centered, with empty space on both sides.
Square 1:1. The background is solid green (#00B140), perfectly uniform, with no floor, shadows, gradients, or objects. Crisp character edges, with no green on the character.
{STYLE LINE} No text, subtitles, watermarks, or logos in the image.
These three features must be retained: the whale-tail hair accessory on top of her head; the small DeepSeek blue whale logo on her skirt; and the blue whale tail behind her.
```

Negative prompt additions: `floor, ground shadow, gradient background, green clothing, green highlights, green rim light, text`.

**Automatic checks before showing the user** (write a small script; reject and regenerate failures):
- Background: sample the 4 corners and the middle of each edge (excluding the bottom-centre where the feet are). Each should be within ΔRGB ≈ 12 of `#00B140` (0, 177, 64). Reject if a visible gradient or vignette exists.
- Green contamination: after a flood-fill from the edges (tolerance ≈ 40) removes the background, no remaining character pixels should have hue 100°–150° with high saturation. The character has sea-green eyes and cyan accents, so small areas in the eyes are expected; large green areas or green fringes on hair and tail edges are not.
- Feet touch the bottom edge; character height ≈ 70% (60–80% is acceptable); character is centered with margin on both sides.
- If the background is slightly off-colour but otherwise perfect, you may normalise it: flood-fill from the edges and set the connected background to exactly `#00B140`, keeping antialiased edge pixels. Do not recolour anything inside the character.

If green keeps contaminating the character's edges, tell the user and offer the alternative: **solid blue (#0047BB)** background for the whole set. Blue must then be used for all videos too, and the user must know (they will need to pick that colour when removing the background).

**CHECKPOINT 3.** Show the passing candidates and recommend one. **Wait for approval.** Copy the chosen one to `avatar_standing.png`. **From here on, this exact file is the first frame and the last frame of every video. Do not alter it.**

---

## 6. Stage 4: The ten videos

All clips: **512×512, MP4 (H.264, yuv420p), no audio track, solid green background.** The **first frame = last frame = `avatar_standing.png`** (give the same image to both the start-frame and end-frame inputs).

### Frame counts

Pick the model's native frame rate (Wan models are usually 16 fps; some are 24). Use `frames = fps × seconds + 1`. For the common 16 fps case:

| seconds | 2.5 | 3 | 3.5 | 4 | 4.5 | 5 | 5.5 | 6 |
|---|---|---|---|---|---|---|---|---|
| frames | 41 | 49 | 57 | 65 | 73 | 81 | 89 | 97 |

If the model requires a different frame-count rule, follow its rule and stay within the target duration range below. If VRAM is tight, generate the shorter end of each range.

### The clip list

| # | File name | Target length | Loops? | Action (in the prompt) |
|---|---|---|---|---|
| 1 | `avatar_standing.mp4` | 5 s (range 4–6) | loop | blinks slowly twice, sways gently side to side, sways her tail, tilts her head slightly; small, cute movements; feet stay in place |
| 2 | `avatar_walking.mp4` | 5.5 s (5–6) | loop | takes two or three small steps toward the left of the frame, tail swishing; stops, turns around, walks back to the original position, then turns to face the camera; feet stay on the bottom edge, never leaves the frame |
| 3 | `avatar_somersault.mp4` | 3.5 s (3–4) | once | crouches slightly, does one rounded forward somersault in place, tail following in a circle, lands steadily, spreads her hands and smiles proudly, returns to the standing pose; whole body stays inside the frame |
| 4 | `avatar_rolling.mp4` | 4.5 s (4–5) | once | lies down on her side, happily rolls over once in place, tail patting the ground, sits up and stretches a little, stands back up to the original pose; stays in the lower half of the frame |
| 5 | `avatar_speaking.mp4` | 5 s (4–6) | loop | stands in place looking at the camera and speaking: mouth opens and closes naturally in a lively rhythm, nods occasionally, small hand gestures, tail swaying gently (no real lip-sync needed) |
| 6 | `avatar_listening.mp4` | 5 s (4–6) | loop | listening attentively: mouth closed, body leaning slightly forward, one small hand held to an ear, eyes wide and round, nodding slowly twice |
| 7 | `avatar_thinking.mp4` | 4 s (3–5) | loop | thinking: eyes looking diagonally upward, one finger touching her chin, taking a tiny step in place and then returning, tail swaying slowly |
| 8 | `avatar_headpat.mp4` | 3 s (2–4) | once | her head is gently patted: she immediately squints (movement begins within the first half-second), pulls her neck in slightly, blushes, gives a happy little hop in place, returns to the standing pose |
| 9 | `avatar_greeting.mp4` | 3.5 s (3–4) | once | sees that the other person has returned: eyes light up, hops in place, raises a small hand and waves energetically, smiles happily, lands back in the standing pose |
| 10 | `avatar_sleepy.mp4` | 5 s (4–6) | loop | sleepy: a small yawn, rubs her eyes with the back of her hand, nods off while standing with her head dipping repeatedly, tail drooping, then forces her eyes open again |

(Ten clips plus the standing still image: the full Avatar set from the Asset Guide.)

### Prompt template for every clip

Fill `{ACTION}`, `{SECONDS_RANGE}`, `{CHIBI FORM}`, and `{LOOP_LINE}`.

```
The first and last frames are the same image. Fixed camera, completely motionless, with no pushing in or out, panning, zooming, or cuts.

The image shows {CHIBI FORM}. She {ACTION}.
{LOOP_LINE} The background is solid green (#00B140), perfectly uniform, with no floor, shadows, gradients, or objects. No text, subtitles, watermarks, or logos in the image. No sound.
These three features must be retained: the whale-tail hair accessory on top of her head; the small DeepSeek blue whale logo on her skirt; and the blue whale tail behind her.
```

- `{LOOP_LINE}` for **loop** clips: `At the end of the action, return to exactly the same pose and expression as at the beginning, creating a seamless loop.`
- `{LOOP_LINE}` for **once** clips: `At the end of the action, return to exactly the same standing pose and expression as at the beginning.`
- For `STYLE = pixel`, add the pixel-art video sentence from the style table ("Maintain the 16-bit pixel-art style…").

Write the action with the correct pronoun; for an alternative character, adjust.

Video negative prompt:

```
face change, identity drift, hairstyle change, outfit change, age change, extra people, extra fingers, deformed hands, distorted limbs, teleportation, camera movement, zoom, pan, cuts, background change, background gradient, floor, ground shadow, lighting flicker, green clothing, green rim light, text, subtitles, watermark, exaggerated expressions, plastic skin, blurry, low resolution, color shift, tail missing, logo missing
```

### Process

1. Build one reusable API workflow for first-and-last-frame video. Parameterise: start image, end image, positive prompt, negative prompt, seed, frame count, width/height (512×512).
2. Run the clips in the order above. For each, make **2 takes with different seeds**, run the QA below on both, and keep the better. If both fail, try up to 2 more seeds, then report the clip as a problem instead of delivering a bad one.
3. Encode to MP4: H.264, `yuv420p`, no audio (`-an`), constant frame rate, `-movflags +faststart`, `-crf` about 18–20. Typical command:
   `ffmpeg -i in.mp4 -an -c:v libx264 -pix_fmt yuv420p -crf 19 -movflags +faststart avatar_x.mp4`
   If the model outputs frames/WebP/GIF, convert with ffmpeg. Keep clips **under 5 MB** each; raise `-crf` if needed (not below 512×512, not below 12 fps).
4. Never trim away the first or last frame. Never slow down or speed up a clip to hit a duration: regenerate with a different frame count instead.

### Per-clip QA (automatic; save the results in the manifest)

Extract the first frame, last frame, and about 8 frames in between with ffmpeg, then:

| Check | Pass condition |
|---|---|
| Size / format | 512×512; H.264; `yuv420p`; **no audio stream** (`ffprobe`); duration inside the clip's range; file ≤ 5 MB |
| Loop seam | First and last frame each match `avatar_standing.png` with **SSIM ≥ 0.95** (compare at 320×320; `ffmpeg -i a -i b -lavfi ssim -f null -`). The app uses the same threshold; below it, the clip only crossfades |
| Background | Frame corners stay within ΔRGB ≈ 12 of `#00B140` in **every** sampled frame; no gradient, floor, or shadow appears |
| Camera | The background region never changes; the character stays inside the frame (no body part cut by the edges) |
| Identity | The three required features are visible in the sampled frames; hair colour, outfit, and proportions match the standing image. Look at the frames; do not just trust the metrics |
| Green fringe | Run a test key to preview what Remove Background will do: `ffmpeg -i clip.mp4 -vf "colorkey=0x00B140:0.28:0.08,format=yuva420p" -c:v libvpx-vp9 -an preview_key.webm` (or export a few frames to PNG with alpha). Reject if a green halo remains around the hair or tail, or if parts of the character vanish. This is a preview only; do not deliver the keyed file |
| Motion | The clip actually does what the table says (a still image with a slight shimmer is a failure), and nothing weird happens: no teleporting, extra limbs, flicker |

---

## 7. Final check → CHECKPOINT 4 (delivery)

When all clips are done:

1. Build a contact sheet (`contact_sheet.png`): for each file, the first frame, a mid frame, and the last frame in a row, with the file name. This is what the user looks at first.
2. Finish `manifest.json` and write `README.txt` (section 9's table, with each file's real size and duration).
3. Tell the user, in one short message: what passed, what is weak (clips that only barely passed, any green fringing), and what you could not make, with the reason. Do not claim a clip is good if it failed a check.

The user decides whether to accept or ask for redo of individual clips. For a redo, change only the seed and prompt wording for that clip, and keep the earlier take in `rejected/`.

---

## 8. Folder layout and manifest

```
OUTPUT_DIR/
  portrait.png                chosen design portrait (1024×1536)
  turnaround.png              chosen three-view (2048×1152)
  avatar_standing.png         chosen standing image (512×512, green background)
  avatar_standing.mp4  avatar_walking.mp4  avatar_somersault.mp4  avatar_rolling.mp4
  avatar_speaking.mp4  avatar_listening.mp4  avatar_thinking.mp4
  avatar_headpat.mp4   avatar_greeting.mp4   avatar_sleepy.mp4
  contact_sheet.png
  README.txt
  manifest.json
  rejected/                   every candidate not chosen, never deleted
  workflows/                  the API-format graphs actually used (JSON)
```

`manifest.json`: one entry per output:

```json
{
  "file": "avatar_walking.mp4",
  "stage": "video",
  "prompt": "…", "negative": "…",
  "seed": 123456789,
  "model": "…", "workflow": "workflows/flf2v.json",
  "fps": 16, "frames": 89, "size": [512, 512],
  "bytes": 2380000, "duration_s": 5.56,
  "qa": { "ssim_first": 0.97, "ssim_last": 0.96, "bg_max_delta": 7, "green_fringe": "none", "audio": false, "features_visible": true },
  "notes": ""
}
```

---

## 9. Where each file goes (for the user; do not do this yourself)

Upload every file to **dsh → Her → Asset Library → Avatar** and click **Remove Background** on each (the original is kept). Then in **Her → Choreography**:

| File | Name it | Choreography |
|---|---|---|
| `avatar_standing.png` | Standing image | Avatar → **Initial** |
| `avatar_standing.mp4` | Standing | Avatar → Initial (select with Walking, Somersault, Rolling; mode **Random**) |
| `avatar_walking.mp4` | Walking | same group as above |
| `avatar_somersault.mp4` | Somersault | same group as above |
| `avatar_rolling.mp4` | Rolling Around | same group as above |
| `avatar_speaking.mp4` | Speaking | new scene "While Speaking", trigger **She Starts Speaking** |
| `avatar_listening.mp4` | Listening to You | new scene, trigger **You Are Speaking** |
| `avatar_thinking.mp4` | Thinking | new scene, trigger **She Is Thinking** |
| `avatar_headpat.mp4` | Head Patted | new scene, trigger **Touched** |
| `avatar_greeting.mp4` | Greeting | new scene, trigger **You Have Returned** |
| `avatar_sleepy.mp4` | Sleepy | new scene, trigger **Time Range**, `23-6` |

Optional, for the asset library's overview: upload `turnaround.png` under **Three-View Turnaround** and click "Set as Her Three-View Turnaround".

---

## Troubleshooting (for you, the agent)

- **The loop jumps** (SSIM below 0.95): the model did not honour the end frame. Check that both frame inputs are wired to the same image and that the end-frame strength/weight is at its maximum; try another seed; shorten the clip.
- **The face or outfit drifts**: shorten the action, lower the motion strength if the workflow has one, and keep the prompt's description of her short (describe the action; leave the look to the frames).
- **Green on the character**: lower the green by adding "no green on the character" emphasis in the image stage; as a last resort, offer the blue background.
- **Background flicker or a floor appears**: raise emphasis on "perfectly uniform solid green background, no floor, no shadows" and add `floor, shadow` to the negative prompt.
- **The pixel-art style blurs**: confirm nearest-neighbour scaling everywhere; do not downscale with Lanczos.
- **Out of VRAM**: ask before reducing resolution; the safe reductions are fewer frames (staying in the duration range), then a quantised model variant the user already has.
- **A model you need is not installed**: stop, say what and why, wait.

=== PROMPT END ===
