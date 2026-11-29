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
- **Possible later:** an RPG layer (earn money, buy lenses) and a "guess the settings" quick-quiz mode. Not in scope now.

## Physics model (keep it correct; this is the product)

- Scene radiance is linear HDR. The exposure multiplier is `K · t · (ISO/100) / N²`. `K` is calibrated so the reference view meters EV 13 (early-morning sun).
- Thin lens: each accumulated sample offsets the camera within an aperture disk of radius `f/(2N)`, with an off-axis frustum that keeps the focus plane fixed. Sample counts scale with the largest circle of confusion (`samplesFor`).
- Motion: camera shake is a rotation drift (~0.022 rad/s, handheld) over the shutter interval. A tripod disables it.
- Sensor: full well 60000 e⁻ at ISO 100, scaled by 100/ISO, plus Poisson shot noise and ~3 e⁻ read noise. Clipping at `clipLevel` 1.44 (~3 stops above 18% gray).
- Sensor is full frame (36×24 mm). Circle of confusion for the DOF readout: 0.03 mm.

## Verification checklist (run after any engine change)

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

## Roadmap

1. Port to Vite + TypeScript and split `engine.js` (scene / camera / develop / meter).
2. Measure shot render time on a real GPU and tune sample counts and resolution.
3. Realism pass: higher-res HDRI (4k+), scanned models and textures, better person.
4. More scenes and cards (agreed list):
   - Park: portrait blur, compression, wide-angle close-up, freeze the cyclist, panning, group at different depths
   - River and waterfall at dusk: landscape sharp front to back (hyperfocal), silky water (slow shutter, ND filter), sunset silhouette (metering and exposure compensation)
   - Night street and sky: light trails (long is good), point stars (500 rule, high ISO, MF at ∞), star trails (Bulb)
   - Indoor: museum (no flash or tripod, handheld limit), window-light portrait, food under warm lamps (WB), kids and pets indoors
   - Concert hall: the final challenge. Telephoto, ~1/250, high ISO, colored stage light, spot metering; choosing a seat is a position choice.
5. Optional later: macro, diffraction (f/22), ND and polarizer approximations, rolling shutter.
