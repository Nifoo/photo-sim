# Photo Sim: project context for Claude Code

## What this is

A browser-based photography learning tool. The user stands in a small 3D scene, chooses where to stand, which lens, focal length, focus, aperture, shutter and ISO, and presses the shutter. The result should look the way a real camera would render it. The goal is to teach cause and effect: why 光圈/快门/感光度, distance and focal length change the photo.

The owner is a software engineer building this as a side product. The current code is a single-scene proof of concept, built quickly in a chat session.

## Product decisions (already agreed, don't re-litigate)

- **Practice cards, not graded puzzles.** Each card is a real use case (长焦压缩 compression, 背景虚化 background blur, …) with a target photo. The user tries until satisfied. No similarity score. Help is layered: Hint → Reveal setup + why → Other ways → Apply target setup. A side-by-side compare slider takes the place of grading.
- **Each card limits the lens bag** so users focus on the lesson, not on gear. Free mode allows all lenses.
- **Modes:** P, A (光圈优先), S (快门优先), M, plus Auto ISO (M + Auto ISO is a deliberate step before full M). In the auto modes, the auto-chosen value is shown in blue.
- **Position:** a top-down map plus WASD. The camera auto-aims at the subject, and dragging in the viewfinder nudges yaw and pitch. Eye height is fixed at 1.55 m.
- **Focus:** tap-to-focus AF (default is eye AF on the subject) and MF with focus peaking. Minimum focus distance is enforced per lens.
- **Post-processing is in-camera only:** white balance, picture style (Standard/Vivid/Neutral/Mono). No Lightroom-style editing.
- **Rendering approach:** a cheap live preview and an expensive render on shutter press (the photo "develops" over a few seconds). That is the trick that makes this feasible in a browser.
- **Assets:** prefer real, license-clean assets (Poly Haven CC0, own Gaussian-splat captures). Use a stylized or generic person, never real-person scans without a release.
- **Mode learning order** (for tutorials): P → A → S → M + Auto ISO → M. In free and practice mode the user picks any mode; M always shows the meter needle.
- **Free mode** may allow free aim (WASD + mouse) instead of auto-aim.
- **Layout (revised 2026-11-29):** viewfinder is the main element, with a camera-style display (mode, exposure, meter, DOF range, background blur) at the bottom. Under it, the camera body: a mode dial (P/A/S/M) + command wheels (focal, aperture, shutter, ISO + Auto, exposure comp, focus AF/MF) + shutter button, and an Fn row (support, metering, WB, style). Side panel, same height as the left column: a large target card with the help (Hint / Reveal + why / Other ways / Apply setup), the top-down map with the field-of-view wedge, the lens bag. The card list lives in a dropdown so the main screen stays clean.
- **Controls feel like a camera:** every setting is a scrolling scale (波轮) — mouse wheel, drag, click a value, or arrow keys; full stops labelled, thirds as ticks. No +/− buttons.
- **Target and compare happen in the viewfinder:** hold the target image to see it full size, Ghost (G) overlays it on the live view to match framing, and after a shot review shows shot | target with a draggable split. No separate compare panel.
- **Language (revised 2026-11-29):** UI and docs are fully English. Chinese appears only as a small, muted gloss after a photography term (a card's technique, e.g. "Compress the background 长焦压缩", or a mode in a tooltip, e.g. "Spot (点测光)"), never mixed into sentences, never first, and not on non-terms like "Free mode". The README has no Chinese.
- **Possible later:** an RPG layer (earn money, buy lenses) and a "guess the settings" quick-quiz mode. Not in scope now.

## Physics model (keep it correct; this is the product)

- Scene radiance is linear HDR. The exposure multiplier is `K · t · (ISO/100) / N²`. `K` is calibrated so the reference view meters EV 13 (early-morning sun).
- Thin lens: each accumulated sample offsets the camera within an aperture disk of radius `f/(2N)`, with an off-axis frustum that keeps the focus plane fixed. Sample counts scale with the largest circle of confusion (`samplesFor`).
- Motion: camera shake is a rotation drift (~0.022 rad/s, handheld) over the shutter interval. A tripod disables it.
- Sensor: full well 60000 e⁻ at ISO 100, scaled by 100/ISO, plus Poisson shot noise and ~3 e⁻ read noise. Clipping at `clipLevel` 1.44 (~3 stops above 18% gray).
- Sensor is full frame (36×24 mm). Circle of confusion for the DOF readout: 0.03 mm.

## Calibration plan (main correctness risk, not the algorithms)

The math only teaches correctly if scene brightness is in real units. Right now `K` is a single relative calibration (the reference park view = EV 13). Before adding scenes:
- Move to absolute units: sun ~100,000 lux, overcast ~10,000, indoor ~200, a streetlight-lit street ~10–20, moonlight ~0.1. Emissive values in real units.
- Check against known references: Sunny 16 (f/16, 1/ISO at noon), standard EV tables (indoor EV 5–7, night street EV 2–4, starry sky EV −6 or so).
- HDRI and splat scenes have baked relative brightness. Calibrate each scene by hand against those references.

 (run after any engine change)

1. **Exposure equivalence:** f/8 1/125 ISO100 ≈ f/5.6 1/250 ISO100 ≈ f/8 1/250 ISO200 (same mean brightness, within 1/3 stop).
2. **Metering:** in A, P and S mode with 0 compensation, the subject area comes out near mid-gray. In M mode, the meter needle matches the brightness difference.
3. **DOF:** the rendered blur of a point light matches `cocPx()` (85mm f/1.4 at 3.8 m: background discs ≈ the predicted diameter). The DOF readout's near and far limits look sharp in the render.
4. **Compression:** at the same subject size, the tower is ~10× larger at 200mm from 45 m than at 24mm from 5 m. Perspective depends only on position: a 24mm shot from 45 m cropped equals the 200mm shot.
5. **Noise:** ISO 6400 is visibly noisier than ISO 100, mostly in the shadows.
6. **Shake:** handheld at 1/15 s with 200mm is visibly blurred, on a tripod it's sharp, and at 1/focal-length it's acceptable.
7. **Lens limits:** the aperture can't go below the lens's widest f-number, the S mode warning blinks when exposure is out of range, and "too close to focus" shows below the minimum focus distance.
8. **Preview and final shot look consistent** (same exposure and tone pipeline, only the DOF method differs).
9. **UI:** no console errors, the map is draggable, compare works, cards switch cleanly, targets render.

Test headlessly with Playwright + Chrome (`--use-angle=swiftshader`) and screenshot. It's slow, but it works.

## Engine work needed before the planned cards

- **Time-dependent scene:** subject motion during the shutter (cyclist, walking people, water, cars, star rotation). Currently only camera shake is sampled over time. Sample scene time per accumulation sample, like the shake.
- **Very long exposures** (Bulb, 30 min star trails): extend the shutter table past 30 s with a B mode. Many sub-frames are needed, but sim time ≠ wall time.
- **ND filter** (multiply light, stops shown) and a **flash** (point light, inverse square, sync speed limit).
- **Bokeh shape:** aperture blades (polygon instead of disk), optional.
- **Diffraction** (Airy disk convolution scaled by N) and **vignetting** (radial falloff, stronger wide open).
- **Histogram** and a highlight-clipping warning in review.
- **Optional live readout overlay** in free mode (EV, DOF range, subject/background blur in px).

## Known issues in the POC

- The character ("mango", VRoid Studio built-in presets, `photo-sim/assets/source/mango.vrm`) is anime-style, with toon materials converted to lit PBR at load. Still the weakest part for realism. (The earlier Mixamo "Michelle" was removed from the repo and its history so the repo can be public.)
- The sky is a 1k HDRI: fine at wide angles, blurry at 200mm. Its photographed horizon trees show as pale, misty shapes behind the 3D tree line at long focal lengths.
- Trees, tower and props are procedural and look game-like up close. The tower looks a bit washed out by haze.
- The string-light bokeh discs clip to white, which is realistic but could be warmer.
- The live preview ignores camera shake on purpose (as a viewfinder would). Only the shot shows it.
- P, S and M modes are implemented but less tested than A. Auto WB is a partial gray-world estimate.
- Not yet timed on a real GPU: headless software rendering took ~20 s for a 1500×1000 shot with 32 samples.

## Performance targets

- Live preview: 60 fps for the base render and single-pass DOF; accumulation converges in the background when the camera is still.
- Shot: about 64–256 samples at ~1500×1000 (more for big blur or long shake), within ~1–5 s on integrated GPUs for small scenes. If too slow: lower resolution during development, compute samples adaptively, move to the WebGPU renderer.
- Scenes small and compact: baked lighting where possible, KTX2/Basis textures, Draco/meshopt meshes, tens of MB per scene.

## Tech stack plan

- Now: three.js r170, WebGL2, plain JS modules, custom shader passes (no post-processing library: the camera math must be exact).
- Next: Vite + TypeScript. UI in React or Svelte with three.js alongside (React Three Fiber is an option). WebGPU renderer later if accumulation speed needs it. Keep a WebGL2 fallback for the preview.
- Realism options: scanned glTF assets, or Gaussian splats (static only; moving subjects stay meshes; splat depth is fuzzy so DOF needs care; brightness must be calibrated).
- Cloud rendering (Pixel Streaming) was considered and rejected: per-hour cost and latency for a free learning tool.

## Assets and licensing

- Poly Haven: CC0 HDR skies, scanned textures and models (no attribution needed). ambientCG: CC0 textures.
- Kenney / Quaternius: CC0 low-poly packs if we ever go stylized.
- Sketchfab: filter for CC0 / CC-BY; CC-BY needs a credits line, check each model's license.
- People: stylized or generic; no real-person scans without a release. Mixamo characters are fine to use inside the product but not to redistribute on their own.
- The claude.ai artifact host only serves certain file types (no `.hdr`, `.glb`, or large `.json` fetches). See README for the workaround. Locally there's no such limit.

## Roadmap

1. Port to Vite + TypeScript and split `engine.js` (scene / camera / develop / meter).
2. Measure shot render time on a real GPU and tune sample counts and resolution.
3. Realism pass: higher-res HDRI (4k+), scanned models and textures, better person.
4. Build out the card catalog below, scene by scene (park first, concert hall last).
5. Optional later: ND and polarizer approximations (fake the polarizer by darkening the sky by sun angle and cutting reflections), rolling shutter, flicker, camera bodies with different sensor sizes (APS-C, phone).

## Card catalog (agreed)

Each card = scene + goal + target photo + allowed lenses + hints / reveal + why / other ways. "Position" means moving yourself is part of the lesson, not just framing.

### Lens bag (generic, unbranded)

| id | Lens | Role |
|---|---|---|
| z1635 | 16–35mm f/4 | wide, landscape; stars (f/4 makes them hard, a lesson in itself) |
| z2470 | 24–70mm f/4 "kit" | default all-rounder, limited blur |
| p50 | 50mm f/1.8 | cheap fast prime, blur and low light |
| p85 | 85mm f/1.4 | portrait |
| z70200 | 70–200mm f/2.8 | compression, sports, concert |
| m100 | 100mm f/2.8 macro | very close focus (planned) |
| p14 | 14mm f/1.8 | astro (planned) |

A recurring pattern: do the same card twice with different gear ("kit lens f/4 only" → "now with the 50mm f/1.8") so users feel why the gear exists.

### Scene 1: Park, sunrise (built)

| # | Card | Lesson | Lenses | Position | Status |
|---|---|---|---|---|---|
| 1 | 背景虚化 Blur the background | aperture, focal length, distance; bokeh from string lights | kit, 50, 85 | yes | **built** |
| 1b | 背景虚化 Blur the background — kit lens only | same card with the kit lens: open up, long end, get close; compare the "BG blur" number with card 1 | kit | yes | **built** |
| 2 | 长焦压缩 Compress the background | compression comes from distance; the lens only keeps the framing | kit, 70–200 | yes (core) | **built** |
| 3 | 广角近拍 Wide-angle close-up / environmental portrait | distortion and exaggeration from closeness | 16–35, kit | yes | **built** |
| 6 | Freeze the cyclist | fast shutter vs ISO | kit, 70–200 | little | planned (needs a moving cyclist) |
| 7 | Panning the cyclist | ~1/30 s while tracking; sharp subject, streaked background | kit, 70–200 | little (needs free aim) | planned |
| 13 | Group at different depths | aperture vs which person you focus on | kit, 50 | some | planned (needs more people) |

### Scene 2: River + waterfall at dusk

| # | Card | Lesson | Position | Status |
|---|---|---|---|---|
| 4 | Landscape sharp front to back | f/8–11, focus distance, hyperfocal; a foreground rock | somewhat | planned |
| 5 | Silky water | slow shutter, tripod, ND filter (variant: noon without ND, then with ND) | little | planned |
| 10 | Sunset silhouette / backlight | metering is fooled by backlight; exposure compensation, spot metering | some | planned |

### Scene 3: Night street + open sky

| # | Card | Lesson | Status |
|---|---|---|---|
| 9 | Car light trails | long shutter is the *goal*: tripod, 5–30 s, ISO 100, f/8–11; viewpoint over the road | planned |
| 14a | Point stars | long shutter is the *enemy*: 500 rule (~20 s at 24mm), wide open, ISO 3200–6400, MF at ∞ (AF fails in the dark) | planned |
| 14b | Star trails (星轨) | Bulb (B 门), 30 min+, low ISO; rotate the sky dome over the exposure | planned |

Teaching point: "long exposure" is not one technique.

### Scene 4: Indoor (small museum + café in one building)

| # | Card | Lesson | Status |
|---|---|---|---|
| 16 | Museum | no flash, no tripod: handheld limit (1/focal length), push ISO, open up; angle yourself to avoid glass reflections (position). Run with "kit f/4 only", then "50mm f/1.8" | planned |
| 17 | Window-light portrait | meter the face, not the room; backlight; soft light | planned |
| 18 | Restaurant food / object under warm lamps | white balance (tungsten looks orange), shallow DOF on a small object, close focus | planned |
| 11 | Mixed indoor lighting | white balance with daylight + tungsten in one frame | planned |
| 19 | Kids / pets indoors | fast shutter needed but no light: choose between noise, blur and wide aperture | planned |

### Scene 5: Concert hall (final challenge)

| # | Card | Lesson | Status |
|---|---|---|---|
| 20 | Live concert | combines everything: 70–200 f/2.8 from the audience, ~1/250 for a moving performer → ISO 3200–6400 wide open; colored LED stage light breaks auto WB; spotlit face on a black stage fools matrix metering → spot meter or −EV; no flash. **Seat choice is the position mechanic**: front row (shorter lens, busy background), back (200mm, compressed stage), side (different light angle). | planned |

### Extra cards (any scene)

| # | Card | Lesson | Status |
|---|---|---|---|
| 12 | Macro flower | razor-thin DOF, millimeters matter, MF; macro lens | planned |
| 15 | The f/22 trap | diffraction softness: convolve with an Airy disk ~2.44·λ·N | planned |

### Free mode

All lenses, all settings, no target. Optional overlay of live readouts (EV, DOF range, blur in px). Built.
