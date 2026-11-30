import * as THREE from 'three';
import { Engine, LENSES, APERTURES, SHUTTERS, ISOS, SENSOR, WORLD, fmtShutter, nearest, wbGains } from './engine.js';

const $ = id => document.getElementById(id);
const FOCALS = [16, 18, 20, 24, 28, 35, 40, 50, 60, 70, 85, 100, 120, 135, 150, 170, 200];
const COMPS = []; for (let i = -9; i <= 9; i++) COMPS.push(i / 3);

const CARDS = [
  {
    id: 'bokeh', title: 'Blur the background', zh: '背景虚化',
    goal: 'A half-body portrait with a soft background and round bokeh from the string lights.',
    lenses: ['z2470', 'p50', 'p85'],
    start: { lens: 'z2470', f: 35, x: -1, z: 7, mode: 'A', N: 8, iso: 100, isoAuto: false },
    target: { lens: 'p85', f: 85, x: -1.6, z: 3.4, yaw: 0, pitch: 3, mode: 'A', N: 1.4, iso: 100, isoAuto: false },
    hints: ['Blur grows with a wider aperture (smaller f-number), a longer lens, and getting closer to her.', 'Move so the string lights are behind her — they’re among the trees to her right.'],
    reveal: '<b>85mm f/1.4</b> · about <b>3.8 m</b> from her, a couple of steps toward the path, so the lights line up behind her.',
    why: 'Background blur depends on the physical size of the aperture opening (focal length ÷ f-number: 85 ÷ 1.4 ≈ 61 mm, versus 35 ÷ 4 ≈ 9 mm on the kit lens), and on how far the background is behind her compared with how far she is from you. Bright little lights turn into discs the shape of the aperture.',
    alts: ['50mm f/1.8 from ~3 m: a bit less blur and more background in the frame.', 'Kit lens at 70mm f/4 from ~2.8 m: noticeable blur even without a fast lens (try the next card).', 'Stop down to f/8 on the 85mm and compare: same framing, background suddenly sharp.'],
  },
  {
    // the catalog's "same card, different gear" pattern: first with the kit lens only
    id: 'bokeh-kit', title: 'Blur the background — kit lens only', zh: '背景虚化',
    goal: 'Same portrait, but you only have the 24–70mm f/4. Get the background as soft as you can.',
    lenses: ['z2470'],
    start: { lens: 'z2470', f: 35, x: -1, z: 7, mode: 'A', N: 8, iso: 100, isoAuto: false },
    target: { lens: 'z2470', f: 70, x: -1.1, z: 2.6, yaw: 0, pitch: 6, mode: 'A', N: 4, iso: 100, isoAuto: false },
    hints: ['f/4 is as wide as this lens opens, so open it all the way. The rest has to come from focal length and distance.', 'Zoom to 70mm and walk in until she fills the frame from the waist up, with the string lights behind her.'],
    reveal: '<b>70mm f/4</b> · about <b>2.8 m</b> from her · tilt up a little so the lights are in the frame.',
    why: 'The aperture opening is 70 ÷ 4 = 17.5 mm, a third of the 85mm f/1.4’s 61 mm, so the blur is smaller (watch "BG blur" in the display: ~17 px here versus ~46 px with the 85mm). You make up some of it by using the long end and standing close: the background is then much farther behind her than she is from you.',
    alts: ['At 24mm f/4 the background stays almost sharp from any distance where she fits in the frame: the opening is only 6 mm.', 'Step back to 5 m at 70mm: same lens, same f-number, less blur.', 'Now try the 85mm f/1.4 card and compare the "BG blur" number. That difference is what a fast prime is for.'],
  },
  {
    id: 'compress', title: 'Compress the background', zh: '长焦压缩',
    goal: 'Make the distant clock tower look huge, right behind her.',
    lenses: ['z2470', 'z70200'],
    start: { lens: 'z2470', f: 24, x: 0, z: 5, mode: 'A', N: 8, iso: 100, isoAuto: false },
    target: { lens: 'z70200', f: 200, x: 0, z: 45, yaw: 0, pitch: 1.4, mode: 'A', N: 8, iso: 100, isoAuto: false },
    hints: ['The tower is 600 m away. Walking closer to her won’t make it any bigger.', 'Step far back so she and the tower are at more similar distances, then zoom in until she fills the frame again.'],
    reveal: 'Stand <b>~45 m</b> back from her · <b>200mm</b> · f/8 · ISO 100 · tilt up a little.',
    why: 'Compression comes from <b>where you stand</b>, not the lens. From 5 m, the tower is ~120× farther away than she is, so it looks tiny. From 45 m it’s only ~14× farther, so their sizes in the frame get much closer. The 200mm lens just fills the frame with her from that far away.',
    alts: ['135mm from ~30 m: the same idea, a bit less extreme.', 'Stand 45 m back with the 24mm and crop later: the perspective is identical to the 200mm shot, but you throw away most of the pixels.', 'Lamp posts are a good tell: watch how their spacing seems to shrink as you step back and zoom in.'],
  },
  {
    id: 'wide', title: 'Wide-angle close-up', zh: '广角近拍',
    goal: 'An environmental portrait: her big in the frame, and the whole park around her.',
    lenses: ['z1635', 'z2470'],
    start: { lens: 'z2470', f: 35, x: 0, z: 6, mode: 'A', N: 8, iso: 100, isoAuto: false },
    target: { lens: 'z1635', f: 16, x: 0.45, z: 0.95, yaw: 0, pitch: 0, mode: 'A', N: 8, iso: 100, isoAuto: false },
    hints: ['Zooming out from 6 m just makes her smaller. A wide lens needs you to walk in.', 'Go to 16mm and get closer than feels comfortable: about one metre, a little to one side.'],
    reveal: '<b>16mm</b> · about <b>1 m</b> from her · f/8. Focused on her, depth of field runs ~0.5–6 m and the far park is only slightly soft.',
    why: 'Like compression, this is about <b>distance</b>, run the other way. From 1 m, her head is much closer to you than her feet, so it renders bigger, and anything near the lens is exaggerated. Meanwhile the wide angle takes in the whole park, so the path pulls away into the distance and the clock tower shrinks to a speck. That mix of a dominant subject and a lot of place is what makes an environmental portrait.',
    alts: ['24mm from ~1.5 m: the same idea, milder distortion. A good "everyday" environmental portrait.', 'Stay at 16mm but step back to 4 m: she becomes small in a big scene. Wide lenses only feel dramatic up close.', 'Drag the viewfinder to tilt down: her legs shrink and her head grows. Wide angles exaggerate whatever is nearest.'],
  },
  {
    id: 'free', title: 'Free mode', zh: '', goal: 'Every lens, every setting. No target — just explore.',
    lenses: ['z1635', 'z2470', 'p50', 'p85', 'z70200'],
    start: { lens: 'z2470', f: 35, x: 0, z: 6, mode: 'A', N: 5.6, iso: 100, isoAuto: false },
  },
];

const eng = new Engine($('gl'));
window.eng = eng;
const S = {
  card: CARDS[0], mode: 'A', lens: 'z2470', f: 24, N: 8, t: 1 / 125, iso: 100, isoAuto: false, comp: 0,
  x: 0, z: 5, yaw: 0, pitch: 0, af: true, afPoint: null, mfDist: 5, tripod: false, metering: 'matrix', wb: 'auto', style: 0,
  meterEV: 13, meterRGB: [1, 1, 1], focus: 5, clampWarn: '', review: false, mapZoom: 'near', shooting: false, shakeSeed: 1.3,
  ghost: false, peek: false,
};
const targets = {}; // card id -> canvas
let lastShot = null;
let geomDirty = true;

// ---------------- exposure logic ----------------
function handheldLimit() { return S.tripod ? 30 : 1 / Math.max(60, S.f); }
function sOf(N, t, iso) { return Math.log2(N * N / t) - Math.log2(iso / 100); }
function solveExposure() {
  const L = LENSES[S.lens]; const nmin = L.nmin; const target = S.meterEV - (S.mode === 'M' ? 0 : S.comp);
  S.clampWarn = '';
  const snapT = t => { const c = Math.min(30, Math.max(1 / 8000, t)); if (c !== t) S.clampWarn = 'sh'; return nearest(SHUTTERS, c); };
  const snapN = n => { const c = Math.min(22, Math.max(nmin, n)); if (Math.abs(Math.log(c / n)) > 0.05) S.clampWarn = 'ap'; return nearest(APERTURES.filter(a => a >= nmin - 1e-6), c); };
  const snapISO = i => { const c = Math.min(25600, Math.max(100, i)); return nearest(ISOS, c); };
  if (S.mode === 'A') {
    if (S.isoAuto) {
      S.iso = 100; let t = S.N * S.N / (Math.pow(2, target) * S.iso / 100);
      if (t > handheldLimit()) { S.iso = snapISO(100 * t / handheldLimit()); }
    }
    S.t = snapT(S.N * S.N / (Math.pow(2, target) * S.iso / 100));
  } else if (S.mode === 'S') {
    if (S.isoAuto) {
      S.iso = 100; const n = Math.sqrt(S.t * Math.pow(2, target)); if (n < nmin) S.iso = snapISO(100 * (nmin * nmin) / (n * n));
    }
    S.N = snapN(Math.sqrt(S.t * Math.pow(2, target) * S.iso / 100));
  } else if (S.mode === 'P') {
    if (S.isoAuto) S.iso = 100;
    const Av = Math.min(Math.max((target - 4) / 2.3, Math.log2(nmin * nmin)), Math.log2(11 * 11));
    let N = Math.sqrt(Math.pow(2, Av));
    let t = N * N / (Math.pow(2, target) * S.iso / 100);
    if (t > handheldLimit()) {
      N = nmin; t = N * N / (Math.pow(2, target) * S.iso / 100);
      if (t > handheldLimit() && S.isoAuto) { S.iso = snapISO(100 * t / handheldLimit()); t = N * N / (Math.pow(2, target) * S.iso / 100); }
    }
    S.N = snapN(N); S.t = snapT(S.N * S.N / (Math.pow(2, target) * S.iso / 100));
  } else if (S.mode === 'M') {
    if (S.isoAuto) S.iso = snapISO(100 * Math.pow(2, Math.log2(S.N * S.N / S.t) - target));
  }
}
function meterOffset() { return S.meterEV - sOf(S.N, S.t, S.iso); } // + = overexposed

// ---------------- spec ----------------
function spec() {
  return { x: S.x, z: S.z, f: S.f, N: S.N, t: S.t, iso: S.iso, focus: S.focus, yaw: S.yaw, pitch: S.pitch, shakeOn: !S.tripod, shakeSeed: S.shakeSeed };
}
function updateFocus() {
  const L = LENSES[S.lens];
  let D;
  if (S.af) {
    const p = S.afPoint ? S.afPoint : eng.subjectFacePoint();
    D = eng.focusDistanceTo(spec(), p);
  } else D = S.mfDist;
  S.focusTooClose = D < L.mfd;
  S.focus = Math.max(L.mfd, Math.min(D, 1e4));
}
function devParams(seed) {
  let wb = [1, 1, 1];
  if (S.wb === 'auto') {
    const [r, g, b] = S.meterRGB; const m = (r + g + b) / 3;
    wb = [Math.pow(m / r, 0.6), Math.pow(m / g, 0.6), Math.pow(m / b, 0.6)]; const k = wb[1]; wb = wb.map(v => v / k);
  } else wb = wbGains(+S.wb);
  return { wb, style: +S.style, seed: seed ?? 0.37, peaking: !S.af };
}

// ---------------- card handling ----------------
function loadCard(c, applyStart = true) {
  S.card = c;
  $('ctitle').textContent = c.title; $('czh').textContent = c.zh; $('cgoal').textContent = c.goal;
  if (applyStart) applySetup(c.start);
  buildLensBag();
  $('hintBox').innerHTML = ''; hintLevel = 0;
  const hasT = !!c.target;
  $('tbody').style.display = hasT ? '' : 'none'; $('freeinfo').style.display = hasT ? 'none' : '';
  $('bGhost').style.display = $('bCompare').style.display = hasT ? '' : 'none';
  drawTargetThumb();
}
function applySetup(st) {
  Object.assign(S, { lens: st.lens, f: st.f, x: st.x, z: st.z, yaw: st.yaw || 0, pitch: st.pitch || 0, mode: st.mode, N: st.N, iso: st.iso, isoAuto: !!st.isoAuto, comp: 0, af: true, afPoint: null });
  S.review = false; buildLensBag(); markGeom(); syncUI(); // "Apply target setup" can switch lens
}
let hintLevel = 0;
function showHelp(kind) {
  const c = S.card; const box = $('hintBox'); if (!c.target) return;
  if (kind === 'hint') { hintLevel = Math.min(c.hints.length, hintLevel + 1); box.innerHTML = c.hints.slice(0, hintLevel).map(h => `<p>💡 ${h}</p>`).join(''); }
  if (kind === 'reveal') box.innerHTML = `<div class="box"><p>${c.reveal}</p><p style="color:var(--mut)">${c.why}</p></div>`;
  if (kind === 'alts') box.innerHTML = `<div class="box">${c.alts.map(a => `<p>• ${a}</p>`).join('')}</div>`;
}

// ---------------- UI ----------------
// Side view of a lens, all drawn at the same mm scale so sizes compare honestly (mount on the left).
const LENS_PX_PER_MM = 0.3, LENS_BOX_H = 92; // tallest lens is ~89 mm across
function lensSVG(L) {
  const { len, dia } = L, y0 = (LENS_BOX_H - dia) / 2, zoom = L.fmin !== L.fmax, fast = L.nmin <= 2.8;
  const body = L.white ? '#d8d4ca' : '#26282a', ring = L.white ? '#2b2b2b' : '#151617', edge = L.white ? '#9b978e' : '#4a4d50';
  const rib = (x0, w) => { let s = ''; for (let x = x0 + 1.5; x < x0 + w - 1; x += 3) s += `<line x1="${x}" y1="${y0 + 1}" x2="${x}" y2="${y0 + dia - 1}" stroke="#000" stroke-opacity=".35" stroke-width="1"/>`; return s; };
  const zr = zoom ? [len * 0.36, len * 0.24] : null, fr = [len * (zoom ? 0.68 : 0.5), len * (zoom ? 0.14 : 0.26)];
  return `<svg width="${Math.round(len * LENS_PX_PER_MM)}" height="${Math.round(LENS_BOX_H * LENS_PX_PER_MM)}" viewBox="0 0 ${len} ${LENS_BOX_H}" aria-hidden="true">
    <rect x="0" y="${y0 + dia * 0.14}" width="5" height="${dia * 0.72}" fill="#8a8d90"/>
    <rect x="4" y="${y0}" width="${len - 4}" height="${dia}" rx="3" fill="${body}" stroke="${edge}" stroke-width="1"/>
    ${zr ? `<rect x="${zr[0]}" y="${y0}" width="${zr[1]}" height="${dia}" fill="${ring}"/>${rib(zr[0], zr[1])}` : ''}
    <rect x="${fr[0]}" y="${y0}" width="${fr[1]}" height="${dia}" fill="${ring}"/>${rib(fr[0], fr[1])}
    ${fast ? `<rect x="${len - 9}" y="${y0}" width="2.2" height="${dia}" fill="#c9a24a"/>` : ''}
    ${L.white ? `<rect x="${len * 0.3}" y="${y0 + dia}" width="${len * 0.12}" height="5" rx="1.5" fill="#3a3a3a"/>` : ''}
    <rect x="${len - 3}" y="${y0 + 1}" width="3" height="${dia - 2}" rx="1" fill="#3b4b5a"/>
  </svg>`;
}
function buildLensBag() {
  const bag = $('lensbag'); bag.innerHTML = '';
  for (const id of S.card.lenses) {
    const L = LENSES[id], b = document.createElement('button'); b.className = id === S.lens ? 'on' : '';
    const range = L.fmin === L.fmax ? `${L.fmin}mm` : `${L.fmin}–${L.fmax}mm`;
    b.innerHTML = `${lensSVG(L)}<span>${range}<br>f/${L.nmin}</span>`;
    b.title = `${L.name} · widest aperture f/${L.nmin} · closest focus ${L.mfd} m · about ${L.len}×${L.dia} mm, ${L.g} g`;
    b.onclick = () => { setLens(id); };
    bag.appendChild(b);
  }
  const L = LENSES[S.lens];
  $('lensinfo').textContent = `${L.name} · closest focus ${L.mfd} m · ~${L.g >= 1000 ? (L.g / 1000).toFixed(2) + ' kg' : L.g + ' g'}`;
}
function setLens(id) {
  const L = LENSES[id]; S.lens = id;
  S.f = Math.min(L.fmax, Math.max(L.fmin, S.f));
  if (S.N < L.nmin) S.N = L.nmin;
  S.review = false; buildLensBag(); markGeom(); syncUI();
}
function focalList() { const L = LENSES[S.lens]; return FOCALS.filter(f => f >= L.fmin && f <= L.fmax); }
// position of v in a value list: exact match, else nearest (log distance only for all-positive lists;
// the old log-only lookup broke on 0 / negative exposure-comp values and always restarted at −3)
function idxOf(list, v) {
  const i = list.indexOf(v); if (i >= 0) return i;
  const logOK = typeof v === 'number' && v > 0 && list.every(a => a > 0);
  let bi = 0, bd = Infinity;
  list.forEach((a, k) => { const d = logOK ? Math.abs(Math.log(a / v)) : Math.abs(a - v); if (d < bd) { bd = d; bi = k; } });
  return bi;
}
function step(arr, v, d) { return arr[Math.min(arr.length - 1, Math.max(0, idxOf(arr, v) + d))]; }
// MF scale: 3% steps from 25 cm to 200 m, then ∞ (fine enough for f/1.4 portraits, DOF ≈ 15 cm)
const FOCUS_STEPS = (() => { const a = []; for (let d = 0.25; d < 200; d *= 1.03) a.push(+d.toPrecision(3)); a.push(1e4); return a; })();
// labelled marks: scale step → the round distance it stands for (3% steps don't land on round numbers)
const FOCUS_MAJ = new Map([0.3, 0.5, 0.7, 1, 1.5, 2, 3, 5, 7, 10, 15, 20, 30, 50, 100, 1e4].map(m => [FOCUS_STEPS[idxOf(FOCUS_STEPS, m)], m > 500 ? '∞' : String(m)]));

const fmtDist = d => d > 500 ? '∞' : d >= 10 ? d.toFixed(0) + ' m' : d.toFixed(2) + ' m';
function syncUI() {
  const autoAp = S.mode === 'S' || S.mode === 'P', autoSh = S.mode === 'A' || S.mode === 'P';
  $('v-mode').textContent = S.mode;
  $('v-focal').textContent = S.f + 'mm';
  $('v-ap').textContent = 'f/' + S.N; $('v-ap').classList.toggle('auto', autoAp);
  $('v-sh').textContent = fmtShutter(S.t); $('v-sh').classList.toggle('auto', autoSh);
  $('v-iso').textContent = S.iso; $('v-iso').classList.toggle('auto', S.isoAuto);
  $('isoauto').classList.toggle('on', S.isoAuto);
  $('v-comp').textContent = (S.comp > 0 ? '+' : S.comp < 0 ? '−' : '±') + Math.abs(S.comp).toFixed(1);
  $('afmf').textContent = S.af ? 'AF' : 'MF'; $('afmf').classList.toggle('on', !S.af);
  $('v-focus').textContent = fmtDist(S.focus);
  document.querySelectorAll('#support button').forEach(b => b.classList.toggle('on', (b.dataset.v === 'tripod') === S.tripod));
  $('metering').value = S.metering; $('wb').value = S.wb; $('style').value = String(S.style);
  $('dist').textContent = Math.hypot(S.x, S.z).toFixed(1) + ' m';
  $('mapzoom').textContent = S.mapZoom === 'near' ? 'Zoom out' : 'Zoom in';
  $('bGhost').classList.toggle('on', S.ghost);
  applyVfClasses();
  wheels.forEach(w => w.update());
  drawMap(); drawOSD();
}

function dofRange() {
  const f = S.f, N = S.N, c = SENSOR.coc, D = S.focus * 1000;
  const H = f * f / (N * c) + f;
  const near = D * (H - f) / (H + D - 2 * f);
  const far = D < H ? D * (H - f) / (H - D) : Infinity;
  const fm = v => v === Infinity ? '∞' : v >= 10000 ? (v / 1000).toFixed(0) + ' m' : (v / 1000).toFixed(2) + ' m';
  return fm(near) + ' – ' + fm(far);
}
// Background blur readout: blur-disc diameter of the typical background, in pixels on the
// 1500×1000 shot. Makes small changes visible (e.g. 24mm f/4 → f/16 is 1.2 → 0.3 px: real, but invisible).
function bgBlurText() {
  if (S.bgDist == null) return 'BG —';
  const px = eng.cocPx(spec(), S.bgDist, 1000);
  const word = px < 1.5 ? 'sharp' : px < 5 ? 'slight' : px < 15 ? 'soft' : 'strong';
  return `BG blur ${px < 10 ? px.toFixed(1) : Math.round(px)} px · ${word}`;
}
function drawOSD() {
  const off = S.mode === 'M' ? meterOffset() : (S.clampWarn ? meterOffset() : S.comp);
  let ticks = '';
  for (let i = -9; i <= 9; i++) ticks += `<i class="${i % 3 === 0 ? 'mj' : ''} ${Math.round(Math.max(-9, Math.min(9, off * 3))) === i ? 'cur' : ''}"></i>`;
  const shBlink = S.clampWarn === 'sh' ? 'blink' : '', apBlink = S.clampWarn === 'ap' ? 'blink' : '';
  const shake = !S.tripod && S.t > 1 / Math.max(60, S.f) * 1.01 ? ' <span class="blink">⚠ shake</span>' : '';
  $('osd').innerHTML = `<b>${S.mode}</b><span class="${shBlink}">${fmtShutter(S.t)}</span><span class="${apBlink}">f/${S.N}</span><span>ISO ${S.iso}</span>
    <span class="meter">${ticks}</span><span>${off > 0.05 ? '+' : off < -0.05 ? '−' : ''}${Math.abs(off).toFixed(1)} EV</span>${shake}<span class="sp"></span>
    <span>${S.f}mm</span><span>DOF ${dofRange()}</span><span>${bgBlurText()}</span>`;
  const shot = curShot();
  $('osdtop').innerHTML = S.review && shot
    ? `REVIEW · ${curTarget() ? 'drag or click to move the split · Compare / C / Esc for live view' : 'click or change a setting to go back'}<div class="exif">${shot.exif}</div>`
    : (S.af ? (S.afPoint ? 'AF · point' : 'AF · eye') : 'MF · focus peaking (red = in focus)') + (S.focusTooClose ? ' · <span style="color:#ff6b5b">too close to focus</span>' : '');
}

// ---------------- map ----------------
const map = $('map'), mg = map.getContext('2d');
function mapView() {
  // near view spans ~±10 m vertically; centre it so the subject (z = 0) sits below the tower label row
  return S.mapZoom === 'near' ? { cx: 0, cz: 7, sc: map.width / 34 } : { cx: 0, cz: 30, sc: map.width / 130 };
}
function w2m(x, z) { const v = mapView(); return [map.width / 2 + (x - v.cx) * v.sc, map.height / 2 + (z - v.cz) * v.sc]; }
function m2w(px, py) { const v = mapView(); return [(px - map.width / 2) / v.sc + v.cx, (py - map.height / 2) / v.sc + v.cz]; }
function drawMap() {
  const g = mg, W = map.width, H = map.height, v = mapView();
  g.fillStyle = '#34442a'; g.fillRect(0, 0, W, H);
  // grid
  g.strokeStyle = 'rgba(255,255,255,0.05)'; g.lineWidth = 1;
  const stepM = S.mapZoom === 'near' ? 2 : 10;
  for (let x = Math.floor(m2w(0, 0)[0] / stepM) * stepM; x < m2w(W, 0)[0]; x += stepM) { const [px] = w2m(x, 0); g.beginPath(); g.moveTo(px, 0); g.lineTo(px, H); g.stroke(); }
  for (let z = Math.floor(m2w(0, 0)[1] / stepM) * stepM; z < m2w(0, H)[1]; z += stepM) { const [, py] = w2m(0, z); g.beginPath(); g.moveTo(0, py); g.lineTo(W, py); g.stroke(); }
  // path
  const [p0x, p0y] = w2m(eng.path.x - 1.3, -300), [p1x, p1y] = w2m(eng.path.x + 1.3, 200);
  g.fillStyle = '#9b9180'; g.fillRect(p0x, p0y, p1x - p0x, p1y - p0y);
  // tower direction
  const sp = w2m(0, 0);
  const tdir = new THREE.Vector2(WORLD.tower.x, WORLD.tower.z).normalize();
  g.setLineDash([6, 5]); g.strokeStyle = 'rgba(255,230,180,.55)'; g.beginPath(); g.moveTo(...w2m(S.x, S.z)); g.lineTo(...w2m(WORLD.tower.x * 0.2, WORLD.tower.z * 0.2)); g.stroke(); g.setLineDash([]);
  // arrow label at top edge toward tower
  const ty = 14, tx = sp[0] + (tdir.x / -tdir.y) * (sp[1] - ty);
  g.fillStyle = '#f0d9a8'; g.font = '600 20px sans-serif'; g.textAlign = 'center'; g.fillText('▲ clock tower · 600 m', Math.max(110, Math.min(W - 110, tx)), ty + 8);
  // lamps
  g.fillStyle = '#ddd'; for (const [x, z] of eng.lamps) { const [px, py] = w2m(x, z); g.beginPath(); g.arc(px, py, S.mapZoom === 'near' ? 4 : 2.5, 0, 6.28); g.fill(); }
  // trees
  for (const [x, z, r] of eng.trees) { const [px, py] = w2m(x, z); g.fillStyle = 'rgba(30,70,25,.85)'; g.beginPath(); g.arc(px, py, Math.max(3, r * v.sc), 0, 6.28); g.fill(); }
  // string lights
  g.fillStyle = '#ffd36b'; for (const b of eng.bulbs) { const [px, py] = w2m(b.x, b.z); g.beginPath(); g.arc(px, py, 1.6, 0, 6.28); g.fill(); }
  // FOV wedge
  const cam = [S.x, S.z]; const [cx, cy] = w2m(...cam);
  // use the real camera direction (yaw/pitch nudges are local rotations; re-deriving the angle got the sign wrong)
  eng.baseCamera(spec(), 3, 2); const fwd = eng.cam.getWorldDirection(new THREE.Vector3());
  const base = Math.atan2(fwd.x, fwd.z);
  const hf = Math.atan(SENSOR.w / 2 / S.f);
  g.fillStyle = 'rgba(232,176,74,.18)'; g.strokeStyle = 'rgba(232,176,74,.8)'; g.lineWidth = 1.5;
  const R = 2000; g.beginPath(); g.moveTo(cx, cy);
  g.lineTo(...w2m(S.x + Math.sin(base - hf) * R, S.z + Math.cos(base - hf) * R)); g.lineTo(...w2m(S.x + Math.sin(base + hf) * R, S.z + Math.cos(base + hf) * R)); g.closePath(); g.fill(); g.stroke();
  // subject
  g.fillStyle = '#ffcf4a'; g.beginPath(); g.arc(sp[0], sp[1], 7, 0, 6.28); g.fill(); g.strokeStyle = '#000'; g.lineWidth = 2; g.stroke();
  g.fillStyle = '#fff'; g.font = '600 18px sans-serif'; g.textAlign = 'left'; g.fillText('her', sp[0] + 11, sp[1] + 6);
  // camera
  g.fillStyle = '#e8b04a'; g.beginPath(); g.arc(cx, cy, 9, 0, 6.28); g.fill(); g.strokeStyle = '#000'; g.stroke();
  g.fillStyle = '#111'; g.font = '700 11px sans-serif'; g.textAlign = 'center'; g.fillText('you', cx, cy + 4);
  // scale bar
  const sbm = S.mapZoom === 'near' ? 5 : 20; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(14, H - 14); g.lineTo(14 + sbm * v.sc, H - 14); g.stroke();
  g.fillStyle = '#fff'; g.font = '16px sans-serif'; g.textAlign = 'left'; g.fillText(sbm + ' m', 18 + sbm * v.sc, H - 9);
}
function clampPos() {
  const A = WORLD.area; S.x = Math.min(A.xmax, Math.max(A.xmin, S.x)); S.z = Math.min(A.zmax, Math.max(A.zmin, S.z));
  const d = Math.hypot(S.x, S.z); if (d < 0.9) { S.x *= 0.9 / d; S.z *= 0.9 / d; }
}
let mapDrag = false;
const mapEvt = e => { const r = map.getBoundingClientRect(); const px = (e.clientX - r.left) * map.width / r.width, py = (e.clientY - r.top) * map.height / r.height; const [x, z] = m2w(px, py); S.x = x; S.z = z; clampPos(); S.review = false; markGeom(); syncUI(); };
map.addEventListener('pointerdown', e => { mapDrag = true; map.setPointerCapture(e.pointerId); mapEvt(e); });
map.addEventListener('pointermove', e => { if (mapDrag) mapEvt(e); });
map.addEventListener('pointerup', () => { mapDrag = false; });

// ---------------- viewfinder interaction ----------------
const vf = $('vf');
let vdrag = null;
vf.addEventListener('pointerdown', e => {
  vdrag = { x: e.clientX, y: e.clientY, yaw: S.yaw, pitch: S.pitch, moved: false, review: S.review }; vf.setPointerCapture(e.pointerId);
});
vf.addEventListener('pointermove', e => {
  if (!vdrag) return; const r = vf.getBoundingClientRect();
  const dx = e.clientX - vdrag.x, dy = e.clientY - vdrag.y; if (Math.abs(dx) + Math.abs(dy) > 4) vdrag.moved = true;
  if (!vdrag.moved) return;
  if (vdrag.review) { // review: dragging moves the shot | target split
    if (curTarget()) setSplit(e);
    return;
  }
  const hfov = 2 * Math.atan(SENSOR.w / 2 / S.f) * 180 / Math.PI, vfov = 2 * Math.atan(SENSOR.h / 2 / S.f) * 180 / Math.PI;
  S.yaw = Math.max(-35, Math.min(35, vdrag.yaw + dx / r.width * hfov));
  S.pitch = Math.max(-25, Math.min(35, vdrag.pitch + dy / r.height * vfov));
  markGeom(); drawMap(); drawOSD();
});
vf.addEventListener('pointerup', e => {
  if (!vdrag) return; const { moved, review } = vdrag; vdrag = null;
  if (moved) return;
  // Compare is a toggle (like Ghost): while it's on, a click just moves the split; the Compare
  // button (or C / Esc) turns it off. Plain review without a target still exits on a click.
  if (review) { if (curTarget()) setSplit(e); else exitReview(); return; }
  if (!S.af) return;
  const r = vf.getBoundingClientRect(); const nx = (e.clientX - r.left) / r.width * 2 - 1, ny = -((e.clientY - r.top) / r.height * 2 - 1);
  const sp = spec(); eng.baseCamera(sp, eng.preview.w, eng.preview.h);
  const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(nx, ny), eng.cam);
  const hits = rc.intersectObjects(eng.scene.children, true);
  // nothing hit = sky: focus at infinity rather than silently falling back to eye AF
  S.afPoint = hits.length ? hits[0].point.clone() : rc.ray.at(5000, new THREE.Vector3()); // inside the 6 km far plane so the AF box still projects
  S.review = false;
  markGeom(); syncUI();
});
vf.addEventListener('wheel', e => { e.preventDefault(); const fl = focalList(); if (fl.length < 2) return; S.f = step(fl, S.f, e.deltaY > 0 ? -1 : 1); S.review = false; markGeom(); syncUI(); }, { passive: false });

// ---------------- command wheels (the camera's command dials) ----------------
// Each dial is a scale that scrolls under a fixed centre mark: mouse wheel / trackpad over the dial,
// drag it sideways, click a value, or focus it and use the arrow keys. Full stops get labels,
// third stops get ticks.
const wheels = [];
function makeWheel(dialId, o) {
  const dial = $(dialId), el = dial.querySelector('.wheel');
  const strip = document.createElement('div'); strip.className = 'strip'; el.appendChild(strip);
  const cell = o.cell || 15; let key = '', list = [];
  const off = () => dial.classList.contains('disabled');
  const cur = () => idxOf(list, o.get());
  const w = {
    update() {
      list = o.list(); const k = list.join('|');
      if (k !== key) { // rebuild the scale (e.g. a lens change alters the aperture / focal range)
        key = k;
        strip.innerHTML = list.map((v, i) => { const mj = o.major ? o.major(v, i) : true;
          return `<span class="c${mj ? ' mj' : ''}" style="left:${i * cell}px;width:${cell}px"><i></i>${mj ? `<b>${o.label(v)}</b>` : ''}</span>`; }).join('');
        strip.classList.add('nodelay'); requestAnimationFrame(() => strip.classList.remove('nodelay'));
      }
      const i = cur();
      strip.style.transform = `translateX(${el.clientWidth / 2 - (i + 0.5) * cell}px)`;
      strip.querySelector('.cur')?.classList.remove('cur'); strip.children[i]?.classList.add('cur');
      dial.classList.toggle('disabled', !!(o.disabled && o.disabled()));
    },
  };
  const go = i => {
    if (off()) return; const v = list[Math.min(list.length - 1, Math.max(0, i))];
    if (v === o.get()) return; o.set(v); S.review = false; syncUI();
  };
  let acc = 0;
  dial.addEventListener('wheel', e => {
    e.preventDefault();
    const d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? -e.deltaY : e.deltaX; // scroll up / right = +1 click
    if (e.deltaMode === 1 || Math.abs(d) >= 50) { go(cur() + Math.sign(d)); return; } // mouse wheel notch
    acc += d; if (Math.abs(acc) >= 30) { go(cur() + Math.sign(acc)); acc = 0; }       // trackpad
  }, { passive: false });
  let drag = null;
  el.addEventListener('pointerdown', e => { if (off()) return; drag = { x: e.clientX, i: cur(), moved: false }; el.setPointerCapture(e.pointerId); strip.classList.add('nodelay'); });
  el.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x; if (Math.abs(dx) > 3) drag.moved = true; if (drag.moved) go(drag.i - Math.round(dx / cell)); });
  el.addEventListener('pointerup', e => {
    if (!drag) return; strip.classList.remove('nodelay');
    if (!drag.moved) { const r = el.getBoundingClientRect(); go(cur() + Math.round((e.clientX - r.left - r.width / 2) / cell)); } // click a value
    drag = null;
  });
  el.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); go(cur() + d); } });
  wheels.push(w); return w;
}
const near = (a, b) => Math.abs(Math.log(a / b)) < 0.01;
const FULL_N = [1.4, 2, 2.8, 4, 5.6, 8, 11, 16, 22];
const FULL_T = [30, 15, 8, 4, 2, 1, 1 / 2, 1 / 4, 1 / 8, 1 / 15, 1 / 30, 1 / 60, 1 / 125, 1 / 250, 1 / 500, 1 / 1000, 1 / 2000, 1 / 4000, 1 / 8000];
const isAutoAp = () => S.mode === 'S' || S.mode === 'P', isAutoSh = () => S.mode === 'A' || S.mode === 'P';
makeWheel('d-mode', { list: () => ['P', 'A', 'S', 'M'], get: () => S.mode, label: v => v, cell: 22,
  set: m => { S.mode = m; if (m === 'M') S.comp = 0; solveExposure(); markGeom(); } });
makeWheel('d-focal', { list: focalList, get: () => S.f, label: v => v, cell: 30, disabled: () => focalList().length < 2,
  set: v => { S.f = v; markGeom(); } });
makeWheel('d-ap', { list: () => APERTURES.filter(a => a >= LENSES[S.lens].nmin - 1e-6), get: () => S.N, label: v => v,
  major: (v, i) => i === 0 || FULL_N.some(n => near(n, v)), disabled: isAutoAp, set: v => { S.N = v; markGeom(); } });
makeWheel('d-sh', { list: () => SHUTTERS, get: () => S.t, label: fmtShutter, major: v => FULL_T.some(t => near(t, v)),
  disabled: isAutoSh, set: v => { S.t = v; solveExposure(); } });
makeWheel('d-iso', { list: () => ISOS, get: () => S.iso, label: v => v, major: v => Number.isInteger(Math.log2(v / 100)),
  disabled: () => S.isoAuto, set: v => { S.iso = v; solveExposure(); } });
makeWheel('d-comp', { list: () => COMPS, get: () => S.comp, label: v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v),
  major: v => Math.abs(v - Math.round(v)) < 1e-6, disabled: () => S.mode === 'M', set: v => { S.comp = v; solveExposure(); } });
makeWheel('d-focus', { list: () => FOCUS_STEPS, get: () => (S.af ? S.focus : S.mfDist), label: v => FOCUS_MAJ.get(v), cell: 7,
  major: v => FOCUS_MAJ.has(v), disabled: () => S.af, set: v => { S.mfDist = v; markGeom(); } });

$('isoauto').onclick = () => { S.isoAuto = !S.isoAuto; S.review = false; solveExposure(); syncUI(); };
$('afmf').onclick = () => { S.af = !S.af; if (!S.af) S.mfDist = S.focus; S.review = false; markGeom(); syncUI(); };
document.querySelectorAll('#support button').forEach(b => b.onclick = () => { S.tripod = b.dataset.v === 'tripod'; S.review = false; solveExposure(); syncUI(); });
$('metering').onchange = e => { S.metering = e.target.value; S.review = false; markGeom(); syncUI(); };
$('wb').onchange = e => { S.wb = e.target.value; S.review = false; syncUI(); };
$('style').onchange = e => { S.style = +e.target.value; S.review = false; syncUI(); };
$('mapzoom').onclick = () => { S.mapZoom = S.mapZoom === 'near' ? 'far' : 'near'; drawMap(); syncUI(); };
$('recenter').onclick = () => { S.yaw = 0; S.pitch = 0; S.review = false; markGeom(); syncUI(); };
$('bHint').onclick = () => showHelp('hint'); $('bReveal').onclick = () => showHelp('reveal'); $('bAlts').onclick = () => showHelp('alts');
$('bApply').onclick = () => { if (S.card.target) applySetup(S.card.target); };
$('shoot').onclick = () => shoot();
const toggleGhost = () => { if (!S.card.target) return; S.ghost = !S.ghost; syncUI(); };
$('bGhost').onclick = toggleGhost;
const toggleCompare = () => { if (S.review) exitReview(); else enterReview(); };
$('bCompare').onclick = toggleCompare;
// hold the target image to see it full size in the viewfinder
const timg = $('timg');
timg.addEventListener('pointerdown', e => { if (!curTarget()) return; S.peek = true; applyVfClasses(); timg.setPointerCapture(e.pointerId); });
for (const ev of ['pointerup', 'pointercancel']) timg.addEventListener(ev, () => { S.peek = false; applyVfClasses(); });
window.addEventListener('keydown', e => {
  if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') return;
  const k = e.key.toLowerCase(); const st = e.shiftKey ? 2 : (S.mapZoom === 'near' ? 0.25 : 1);
  if (k === ' ') { e.preventDefault(); shoot(); return; }
  if (k === 'g') { toggleGhost(); return; }
  if (k === 'c') { toggleCompare(); return; }
  if (k === 'escape' && S.review) { exitReview(); return; }
  const mv = { w: [0, -st], s: [0, st], a: [-st, 0], d: [st, 0] }[k];
  if (mv) { S.x += mv[0]; S.z += mv[1]; clampPos(); S.review = false; markGeom(); syncUI(); }
});
// English UI; the Chinese photography term (zh) is only a small gloss next to the card title
for (const c of CARDS) { const o = document.createElement('option'); o.value = c.id; o.textContent = c.title; $('cardsel').appendChild(o); }
$('cardsel').onchange = e => loadCard(CARDS.find(c => c.id === e.target.value));

// ---------------- target, ghost overlay, review / compare ----------------
// The comparison happens in the viewfinder itself: after a shot, review shows your shot | target
// with a draggable split. Ghost overlays the target on the live view to match framing.
let cmpSplit = 0.5;
function curTarget() { return targets[S.card.id] || null; }
function curShot() { return lastShot && lastShot.card === S.card.id ? lastShot : null; }
function drawTargetThumb() {
  const cv = $('tgtthumb'), g = cv.getContext('2d'); g.fillStyle = '#111'; g.fillRect(0, 0, cv.width, cv.height);
  const T = curTarget();
  if (T) g.drawImage(T, 0, 0, cv.width, cv.height);
  else if (S.card.target) { g.fillStyle = '#888'; g.font = '22px sans-serif'; g.textAlign = 'center'; g.fillText('rendering target…', cv.width / 2, cv.height / 2); }
  const gh = $('ghost').getContext('2d'); gh.clearRect(0, 0, 900, 600); if (T) gh.drawImage(T, 0, 0, 900, 600);
  $('bCompare').disabled = !(T && curShot());
}
function drawReview() {
  const shot = curShot(); if (!shot) return;
  const rv = $('review'), T = curTarget();
  if (rv.width !== shot.canvas.width) { rv.width = shot.canvas.width; rv.height = shot.canvas.height; }
  const g = rv.getContext('2d'); g.drawImage(shot.canvas, 0, 0);
  if (T) {
    const x = rv.width * cmpSplit;
    g.save(); g.beginPath(); g.rect(x, 0, rv.width - x, rv.height); g.clip(); g.drawImage(T, 0, 0, rv.width, rv.height); g.restore();
    $('cmpLine').style.left = (cmpSplit * 100) + '%';
  }
}
function enterReview() { if (!curShot()) return; S.review = true; drawReview(); drawOSD(); applyVfClasses(); }
function exitReview() { S.review = false; drawOSD(); applyVfClasses(); }
function setSplit(e) { const r = vf.getBoundingClientRect(); cmpSplit = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); drawReview(); }
// viewfinder modes as CSS classes; applied on every state change and every frame
function applyVfClasses() {
  const v = $('vf'), hasT = !!curTarget();
  v.classList.toggle('reviewing', S.review);
  v.classList.toggle('comparing', S.review && hasT);
  $('bCompare').classList.toggle('on', S.review && hasT);
  v.classList.toggle('ghost', S.ghost && hasT);
  v.classList.toggle('peek', S.peek && hasT);
  v.classList.toggle('spotm', S.metering === 'spot');
}

// ---------------- render loop ----------------
function markGeom() { geomDirty = true; }
let perFrame = 2, prevMax = 64;
function frame() {
  requestAnimationFrame(frame);
  if (S.shooting || !eng.preview) return;
  applyVfClasses();
  if (S.review) return;
  const set = eng.preview;
  if (geomDirty) {
    geomDirty = false;
    // base pinhole render → meter → solve exposure → focus
    const sp0 = spec(); eng.renderBase(set, sp0);
    const m = eng.meter(set, S.metering); S.meterEV = eng.correctEV(m.Lavg); S.meterRGB = m.rgb;
    solveExposure(); updateFocus();
    eng.renderBase(set, spec());
    S.bgDist = eng.backgroundDistance(set, S.focus);
    eng.resetAccum(set);
    prevMax = Math.min(160, eng.samplesFor({ ...spec(), shakeOn: false }, set.h));
    eng.postDOF(set, spec());
    syncUI(); positionAF();
  }
  const sp = { ...spec(), shakeOn: false };
  if (set.count < prevMax) {
    const t0 = performance.now();
    eng.accumulate(set, sp, perFrame, { total: prevMax, rot: 0.7 });
    const dt = performance.now() - t0;
    perFrame = Math.max(1, Math.min(16, Math.round(perFrame * (dt < 10 ? 1.25 : dt > 22 ? 0.7 : 1))));
  }
  eng.develop(set, sp, devParams(0.37), null, set.count >= Math.min(prevMax, 12));
}
function positionAF() {
  const box = $('afbox'); box.classList.toggle('mf', !S.af);
  if (!S.af) return;
  const p = S.afPoint || eng.subjectFacePoint();
  const v = eng.projectToNDC(spec(), p, eng.preview.w, eng.preview.h);
  const vis = v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1;
  box.style.display = vis ? '' : 'none';
  box.style.left = ((v.x + 1) / 2 * 100) + '%'; box.style.top = ((1 - v.y) / 2 * 100) + '%';
  const sz = S.afPoint ? 30 : Math.max(18, Math.min(120, 0.25 / S.focus * S.f / SENSOR.h * vf.clientHeight));
  box.style.width = box.style.height = sz + 'px';
}

async function shoot() {
  if (S.shooting) return;
  S.shooting = true; $('shoot').disabled = true;
  const sp = spec(); sp.shakeSeed = Math.random() * 6.28;
  const W = 1500, H = 1000;
  const n = eng.samplesFor(sp, H);
  const banner = $('banner'); banner.style.display = 'block'; banner.textContent = 'Exposing…';
  const dev = devParams(Math.random());
  // capture settings at shutter press: the dials stay live while the shot develops
  const L = LENSES[S.lens], cardId = S.card.id;
  const exif0 = `${L.name} @ ${S.f}mm · f/${S.N} · ${fmtShutter(S.t)} · ISO ${S.iso} · ${S.mode} · ${Math.hypot(S.x, S.z).toFixed(1)} m from her · focus ${S.focus > 500 ? '∞' : S.focus.toFixed(2) + ' m'}${S.tripod ? ' · tripod' : ''}`;
  const t0 = performance.now();
  const c = await eng.shoot(sp, dev, W, H, n, (p) => { $('prog').style.width = (p * 100) + '%'; banner.textContent = `Developing… ${Math.round(p * 100)}%`; }, Math.max(2, perFrame));
  $('prog').style.width = '0'; banner.style.display = 'none';
  lastShot = { card: cardId, canvas: c, exif: `${exif0} · ${n} samples, ${((performance.now() - t0) / 1000).toFixed(1)} s` };
  S.shooting = false; $('shoot').disabled = false;
  if (S.card.id === cardId) { cmpSplit = 0.5; enterReview(); }
  drawTargetThumb(); // enables Compare
  markGeom();
}

// ---------------- boot ----------------
async function renderTarget(card) {
  const st = card.target; const L = LENSES[st.lens];
  const sp = { x: st.x, z: st.z, f: st.f, N: st.N, t: 1 / 125, iso: st.iso, yaw: st.yaw || 0, pitch: st.pitch || 0, focus: 5, shakeOn: false };
  const set = eng.makeSet(300, 200); eng.renderBase(set, sp); const m = eng.meter(set, 'matrix'); set.dispose();
  const ev = eng.correctEV(m.Lavg);
  sp.t = nearest(SHUTTERS, sp.N * sp.N / (Math.pow(2, ev) * sp.iso / 100));
  sp.focus = Math.max(L.mfd, eng.focusDistanceTo(sp, eng.subjectFacePoint()));
  const [r, g, b] = m.rgb; const mm = (r + g + b) / 3; let wb = [Math.pow(mm / r, 0.6), Math.pow(mm / g, 0.6), Math.pow(mm / b, 0.6)]; wb = wb.map(v => v / wb[1]);
  const n = Math.min(160, eng.samplesFor(sp, 600));
  return eng.shoot(sp, { wb, style: 0, seed: 0.5 }, 900, 600, n, () => {}, 4);
}
function sizeCanvas() {
  const r = vf.getBoundingClientRect(); const dpr = Math.min(1.5, window.devicePixelRatio || 1);
  let w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
  const cap = 1500; if (w > cap) { h = Math.round(h * cap / w); w = cap; }
  eng.resize(w, h); markGeom();
}
async function boot() {
  try {
    await eng.load(m => $('loadmsg').textContent = m);
  } catch (e) { $('loadmsg').textContent = 'Failed to load: ' + e.message; throw e; }
  eng.renderer.shadowMap.autoUpdate = false; eng.renderer.shadowMap.needsUpdate = true;
  sizeCanvas();
  // calibrate: the reference view of the sunlit meadow meters at EV 13 (early-morning sun)
  const ref = { x: 0, z: 5, f: 35, N: 8, t: 1 / 125, iso: 100, focus: 5, yaw: 0, pitch: 0 };
  eng.renderBase(eng.preview, ref); const m0 = eng.meter(eng.preview); eng.K = 0.18 * Math.pow(2, 13) / m0.Lavg;
  loadCard(CARDS[0]);
  $('loading').style.display = 'none';
  window.addEventListener('resize', () => { sizeCanvas(); });
  requestAnimationFrame(frame);
  window.appReady = true;
  for (const c of CARDS) if (c.target) {
    targets[c.id] = await renderTarget(c);
    if (S.card === c) drawTargetThumb();
  }
  window.targetsReady = true;
}
window.S = S; window.shootNow = shoot; window.TGT = targets;
boot();
