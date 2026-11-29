# Photo Sim — learn photography by doing

A browser camera simulator. Stand in a small 3D park, choose where to stand, which lens and focal length, and set aperture, shutter, ISO and focus like on a real camera. Press the shutter and the photo "develops" with physically based depth of field, exposure, sensor noise and camera shake. Then compare it with the target photo of the practice card.

The point is cause and effect: why aperture, shutter speed, ISO, distance and focal length change the picture.

![Photo Sim: the "Blur the background" practice card](docs/screenshot.png)

## What's in it

- **Practice cards** with a target photo and layered help (hint → reveal setup + why → other ways). Built so far: *Blur the background* (with the 85mm f/1.4, and again with the kit lens only), *Compress the background*, *Wide-angle close-up*, and free mode.
- **Camera-style controls:** P/A/S/M mode dial, Auto ISO, exposure compensation, AF (eye / tap) and MF with focus peaking, matrix and spot metering, white balance, picture styles. Every setting is a scrolling command wheel.
- **A lens bag** of five generic lenses (16–35 f/4 to 70–200 f/2.8), each limited to its real widest aperture and closest focus.
- **Physics, not filters:** thin-lens accumulation for depth of field and bokeh, exposure from f-number / shutter / ISO, shot and read noise, handheld shake over the shutter time.
- **Compare in the viewfinder:** ghost the target over the live view, and review your shot against it with a draggable split.

## Run it

It's static files with ES modules, so serve the folder instead of opening `index.html` directly:

```
python tools/serve.py 8000
# open http://localhost:8000
```

`tools/serve.py` sends `Cache-Control: no-store` so edits show up on reload. Any static server works (`python -m http.server 8000 --directory photo-sim`).

More detail on the engine and files: [`photo-sim/README.md`](photo-sim/README.md). Design decisions, physics model and the card roadmap: [`CLAUDE.md`](CLAUDE.md).

## Status

Proof of concept: one scene, four practice cards. Next up: port to Vite + TypeScript, a realism pass on assets, and more scenes (river at dusk, night street and stars, indoor, concert hall).

## License

Code: [MIT](LICENSE). three.js and the Poly Haven sky keep their own licenses, and the character "mango" is not covered by the MIT license; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
