# Photo Sim — camera practice (POC)

A browser camera simulator: move around a 3D park, pick a lens, set P/A/S/M exposure and focus, and take a physically based shot. You then compare it against a target photo.

## Run

Any static file server works. The page uses ES modules, so opening `index.html` directly from disk won't work.

```
python3 -m http.server 8000
# open http://localhost:8000
```

While editing, prefer `python tools/serve.py 8000` from the repo root: it sends `Cache-Control: no-store`, so the browser doesn't keep serving stale copies of `app.js` / `engine.js`.

## Files

- `index.html`: layout and styles
- `app.js`: UI, cards, exposure modes (P/A/S/M, auto ISO, exposure compensation), AF/MF, map, compare view, render loop
- `engine.js`: the camera engine
  - scene: real HDR sky and sun light, park, tower, trees, string lights
  - thin-lens accumulation: each sample jitters the camera across the aperture disk with an off-axis projection that keeps the focus plane fixed, plus shutter-time shake and sub-pixel jitter
  - develop pass: exposure from N/t/ISO, Poisson + read noise, clipping, white balance, tone curve, picture styles
  - live preview: cheap single-pass DOF until the accumulation converges
  - metering: log-average luminance, matrix or spot
  - background-blur readout: median depth behind the focus plane (from a 48×32 depth readback), shown in the on-screen display as blur-disc px on the 1500×1000 shot
- `three.module.js`, `jsm/`: three.js r170 and the glTF loader
- `assets/`
  - `sky_rgb.png` + `sky_exp.png`: "Spruit Sunrise" HDRI (Poly Haven, CC0), stored losslessly as RGBE across two PNGs. The artifact host doesn't serve `.hdr` files.
  - `michelle.js`: Mixamo "Michelle" (from the three.js examples) as a self-contained glTF string in a JS module. The artifact host doesn't serve `.glb` files or large `.json` fetches.
  - `grass.jpg`: three.js examples texture
  - `source/`: the original `.hdr` and `.glb`. Locally you can load these directly with RGBELoader / GLTFLoader.

## Calibration

`eng.K` is set at boot so that the reference view (5 m from her, 35mm) meters EV 13, an early-morning sunlit scene. All exposure math is relative to that.

## Known gaps / next steps

- Realism: the character is stylized, and the trees, tower and props are procedural. Swap in scanned assets (Poly Haven models and textures) or a Gaussian-splat capture.
- Higher-res sky: the 1k HDRI is blurry at long focal lengths. Use a 4k–8k version locally.
- Move to Vite + TypeScript and split `engine.js` (scene, camera, develop, meter).
- P/S/M modes are implemented but less tested than A.
- More scenes: waterfall at dusk, night street and sky (light trails, point stars, star trails), indoor low light, concert hall.
