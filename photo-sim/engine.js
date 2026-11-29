import * as THREE from 'three';
import { GLTFLoader } from './jsm/loaders/GLTFLoader.js';

// ---------- camera tables ----------
export const APERTURES = [1.4,1.6,1.8,2,2.2,2.5,2.8,3.2,3.5,4,4.5,5,5.6,6.3,7.1,8,9,10,11,13,14,16,18,20,22];
export const SHUTTERS = [30,25,20,15,13,10,8,6,5,4,3.2,2.5,2,1.6,1.3,1,0.8,0.6,0.5,0.4,0.3,1/4,1/5,1/6,1/8,1/10,1/13,1/15,1/20,1/25,1/30,1/40,1/50,1/60,1/80,1/100,1/125,1/160,1/200,1/250,1/320,1/400,1/500,1/640,1/800,1/1000,1/1250,1/1600,1/2000,1/2500,1/3200,1/4000,1/5000,1/6400,1/8000];
export const ISOS = [100,125,160,200,250,320,400,500,640,800,1000,1250,1600,2000,2500,3200,4000,5000,6400,8000,10000,12800,16000,20000,25600];
// len / dia (mm) and g (grams): typical full-frame lenses of each kind, for the lens-bag pictures
export const LENSES = {
  z1635: { name: '16–35mm f/4', fmin: 16, fmax: 35, nmin: 4, mfd: 0.28, len: 100, dia: 80, g: 520 },
  z2470: { name: '24–70mm f/4', fmin: 24, fmax: 70, nmin: 4, mfd: 0.38, len: 95, dia: 78, g: 500 },
  p50: { name: '50mm f/1.8', fmin: 50, fmax: 50, nmin: 1.8, mfd: 0.45, len: 50, dia: 70, g: 170 },
  p85: { name: '85mm f/1.4', fmin: 85, fmax: 85, nmin: 1.4, mfd: 0.85, len: 108, dia: 89, g: 820 },
  z70200: { name: '70–200mm f/2.8', fmin: 70, fmax: 200, nmin: 2.8, mfd: 1.0, len: 200, dia: 88, g: 1450, white: true },
};
export const SENSOR = { w: 36, h: 24, coc: 0.03 };
export const fmtShutter = t => t >= 0.3 ? (Math.round(t * 10) / 10) + '″' : '1/' + Math.round(1 / t);
export const nearest = (arr, v, log = true) => {
  let bi = 0, bd = Infinity;
  arr.forEach((a, i) => { const d = log ? Math.abs(Math.log(a / v)) : Math.abs(a - v); if (d < bd) { bd = d; bi = i; } });
  return arr[bi];
};

// The figure standing at the origin. Swap models here: `module` = glTF JSON string in a JS module
// (artifact-host safe), or `url` = .glb/.gltf/.vrm loaded directly (local only). Rig and animation
// are optional; if there is no "…head" bone, the eye-AF point comes from the bounding box.
//   height: scale the figure to this many metres (null = keep the file's own size)
//   center: move the figure's footprint onto the origin (for files with an odd pivot)
//   eye:    eye-AF point = head bone + [up, forward] metres (default [0.06, 0])
//   pose:   world-space bone rotations [boneName, axis, degrees] applied after loading (e.g. lower
//           a T-pose's arms); axis is 'x' | 'y' | 'z' in the figure's frame (she faces +z)
const SUBJECTS = {
  michelle: { module: './assets/michelle.js', height: 1.68, clip: 'SambaDance', poseT: 17.47, rotY: 0, center: false },
  // VRoid export (VRM 1.0 faces +z; a VRM 0.x file is turned around automatically)
  mango: {
    url: 'assets/source/mango.vrm', height: null, rotY: 0, center: true, eye: [0.06, 0.08],
    pose: [
      ['J_Bip_L_UpperArm', 'z', -68], ['J_Bip_R_UpperArm', 'z', 68],
      ['J_Bip_L_LowerArm', 'y', 18], ['J_Bip_R_LowerArm', 'y', -18],
      ['J_Bip_L_Hand', 'z', -6], ['J_Bip_R_Hand', 'z', 6],
    ],
  },
};
export const SUBJECT = SUBJECTS.mango;

export const WORLD = {
  subject: new THREE.Vector3(0, 0, 0),
  tower: new THREE.Vector3(-18, 0, -600),
  eye: 1.55,
  area: { xmin: -25, xmax: 25, zmin: 0.6, zmax: 90 },
};

// ---------- shaders ----------
const quadVS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const dofFS = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tColor; uniform sampler2D tDepth;
uniform float near, far, focusDist, cocScale, maxCoc; uniform vec2 texel;
float linDepth(vec2 uv){ float z = texture2D(tDepth, uv).x; if (z >= 0.99999) return 1e6; float ndc = z*2.0-1.0; return (2.0*near*far)/(far+near-ndc*(far-near)); }
float coc(float d){ return min(maxCoc, cocScale * abs(d - focusDist) / d); }
void main(){
  float d0 = linDepth(vUv); float c0 = coc(d0);
  vec3 acc = texture2D(tColor, vUv).rgb; float w = 1.0;
  const int N = 64;
  for (int i = 1; i < N; i++){
    float r = sqrt(float(i)/float(N)) * maxCoc; float a = float(i) * 2.39996323;
    vec2 off = vec2(cos(a), sin(a)) * r;
    vec2 uv = vUv + off * texel;
    float d = linDepth(uv); float c = coc(d);
    float cc = (d < d0) ? c : min(c, c0);
    float wt = smoothstep(r - 1.0, r + 1.0, cc + 0.5);
    acc += texture2D(tColor, uv).rgb * wt; w += wt;
  }
  gl_FragColor = vec4(acc / w, 1.0);
}`;

const developFS = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tSrc; uniform float srcScale;
uniform float expMul, iso, seed, clipLevel; uniform vec3 wbGain;
uniform int style; uniform float noiseOn;
uniform sampler2D tDepth; uniform float peaking, near, far, focusDist, cocScale; uniform vec2 texel;
float hash(vec2 p){ p = fract(p*vec2(443.897,441.423)+seed); p += dot(p, p.yx+19.19); return fract((p.x+p.y)*p.x); }
float gauss(vec2 p){ float u1 = max(hash(p), 1e-6); float u2 = hash(p+17.3); return sqrt(-2.0*log(u1))*cos(6.2831853*u2); }
vec3 srgb(vec3 c){ return mix(c*12.92, 1.055*pow(c, vec3(1.0/2.4))-0.055, step(0.0031308, c)); }
float linDepth(vec2 uv){ float z = texture2D(tDepth, uv).x; if (z >= 0.99999) return 1e6; float ndc = z*2.0-1.0; return (2.0*near*far)/(far+near-ndc*(far-near)); }
float lum(vec3 c){ return dot(c, vec3(0.2126,0.7152,0.0722)); }
void main(){
  vec3 v = texture2D(tSrc, vUv).rgb * srcScale * expMul;
  if (noiseOn > 0.5) {
    float fwc = 60000.0 / (iso/100.0);
    vec2 px = gl_FragCoord.xy;
    float gl = gauss(px), gr = gauss(px+3.1), gb = gauss(px+7.7);
    vec3 e = max(v,0.0)/clipLevel*fwc;
    vec3 sig = sqrt(e + 9.0) / fwc * clipLevel;
    vec3 n = vec3(gl*0.75 + gr*0.45, gl*0.75 + (gr+gb)*0.3, gl*0.75 + gb*0.45);
    v += sig * n;
  }
  v = clamp(v, 0.0, clipLevel);
  v *= wbGain;
  vec3 t = v * (1.0 + v/(clipLevel*clipLevel)) / (1.0 + v);
  t = clamp(t, 0.0, 1.0);
  float L = lum(t);
  if (style == 1) { t = mix(vec3(L), t, 1.35); t = clamp(t,0.0,1.0); t = t*t*(3.0-2.0*t)*0.35 + t*0.65; }
  else if (style == 2) { t = mix(vec3(L), t, 0.85); t = pow(t, vec3(0.92)); }
  else if (style == 3) { t = vec3(L); t = t*t*(3.0-2.0*t)*0.25 + t*0.75; }
  else { t = t*t*(3.0-2.0*t)*0.18 + t*0.82; }
  vec3 o = srgb(clamp(t,0.0,1.0));
  if (peaking > 0.5) {
    float d = linDepth(vUv); float c = cocScale*abs(d-focusDist)/d;
    float g = abs(lum(texture2D(tSrc, vUv+vec2(texel.x,0.0)).rgb) - lum(texture2D(tSrc, vUv-vec2(texel.x,0.0)).rgb))
            + abs(lum(texture2D(tSrc, vUv+vec2(0.0,texel.y)).rgb) - lum(texture2D(tSrc, vUv-vec2(0.0,texel.y)).rgb));
    float base = lum(texture2D(tSrc, vUv).rgb) + 1e-3;
    if (c < 0.7 && g/base > 0.35) o = mix(o, vec3(1.0,0.1,0.1), 0.85);
  }
  o += (hash(gl_FragCoord.xy+1.7)-0.5)/255.0;
  gl_FragColor = vec4(o, 1.0);
}`;

// linear view depth (m) of the base render, for the background-blur readout; sky = 1e6
const depthFS = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tDepth; uniform float near, far;
void main(){
  float z = texture2D(tDepth, vUv).x;
  float d = z >= 0.99999 ? 1e6 : (2.0*near*far)/(far+near-(z*2.0-1.0)*(far-near));
  gl_FragColor = vec4(d, 0.0, 0.0, 1.0);
}`;

// ---------- helpers ----------
function kelvinRGB(T) {
  T /= 100; let r, g, b;
  if (T <= 66) { r = 255; g = 99.47 * Math.log(T) - 161.12; b = T <= 19 ? 0 : 138.52 * Math.log(T - 10) - 305.04; }
  else { r = 329.7 * Math.pow(T - 60, -0.1332); g = 288.12 * Math.pow(T - 60, -0.0755); b = 255; }
  const c = [r, g, b].map(x => Math.pow(Math.min(255, Math.max(0, x)) / 255, 2.2));
  return c;
}
export function wbGains(setK, sceneK = 5600) {
  const s = kelvinRGB(sceneK), c = kelvinRGB(setK);
  const g = [s[0] / c[0], s[1] / c[1], s[2] / c[2]].map(x => x);
  const m = g[1]; return g.map(x => x / m);
}

function canvasTex(w, h, draw, srgb = true, repeat = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// ---------- Engine ----------
export class Engine {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(1);
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.autoClear = true;
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(40, 1.5, 0.1, 6000);
    this.quadScene = new THREE.Scene();
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);
    this.dofMat = new THREE.ShaderMaterial({ vertexShader: quadVS, fragmentShader: dofFS, uniforms: { tColor: { value: null }, tDepth: { value: null }, near: { value: 0.1 }, far: { value: 6000 }, focusDist: { value: 5 }, cocScale: { value: 1 }, maxCoc: { value: 1 }, texel: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false });
    this.devMat = new THREE.ShaderMaterial({ vertexShader: quadVS, fragmentShader: developFS, uniforms: { tSrc: { value: null }, srcScale: { value: 1 }, expMul: { value: 1 }, iso: { value: 100 }, seed: { value: 0.1 }, clipLevel: { value: 1.44 }, wbGain: { value: new THREE.Vector3(1, 1, 1) }, style: { value: 0 }, noiseOn: { value: 1 }, tDepth: { value: null }, peaking: { value: 0 }, near: { value: 0.1 }, far: { value: 6000 }, focusDist: { value: 5 }, cocScale: { value: 1 }, texel: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false });
    this.addMat = new THREE.MeshBasicMaterial({ map: null, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, transparent: true });
    this.copyMat = new THREE.MeshBasicMaterial({ map: null, depthTest: false, depthWrite: false });
    this.meterRT = new THREE.WebGLRenderTarget(48, 32, { type: THREE.FloatType, depthBuffer: false });
    this.meterBuf = new Float32Array(48 * 32 * 4);
    this.depthMat = new THREE.ShaderMaterial({ vertexShader: quadVS, fragmentShader: depthFS, uniforms: { tDepth: { value: null }, near: { value: 0.1 }, far: { value: 6000 } }, depthTest: false, depthWrite: false });
    this.depthRT = new THREE.WebGLRenderTarget(48, 32, { type: THREE.FloatType, depthBuffer: false });
    this.depthBuf = new Float32Array(48 * 32 * 4);
    this.K = 1;
    this.preview = null;
  }

  makeSet(w, h) {
    const base = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType });
    base.depthTexture = new THREE.DepthTexture(w, h, THREE.FloatType);
    return {
      w, h, count: 0,
      base,
      sample: new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType }),
      accum: new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, depthBuffer: false }),
      dof: new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false }),
      dispose() { [this.base, this.sample, this.accum, this.dof].forEach(r => r.dispose()); },
    };
  }

  resize(w, h) {
    if (this.preview && this.preview.w === w && this.preview.h === h) return;
    if (this.preview) this.preview.dispose();
    this.preview = this.makeSet(w, h);
    this.renderer.setSize(w, h, false);
  }

  async load(onProgress = () => {}) {
    onProgress('Loading sky');
    const hdr = await loadRGBEPng('assets/sky_rgb.png', 'assets/sky_exp.png');
    this.setupSky(hdr);
    onProgress('Loading model');
    let gltf;
    if (SUBJECT.module) { // glTF JSON string in a JS module (works on the artifact host)
      const gltfText = (await import(SUBJECT.module)).default;
      gltf = await new Promise((res, rej) => new GLTFLoader().parse(gltfText, 'assets/', res, rej));
    } else gltf = await new GLTFLoader().loadAsync(SUBJECT.url); // .glb / .gltf / .vrm, local only
    const ext = gltf.parser.json.extensions || {};
    if (ext.VRMC_vrm || ext.VRM) prepareVRM(gltf, !!ext.VRM);
    this.setupSubject(gltf);
    onProgress('Building park');
    await this.buildPark();
    this.scene.updateMatrixWorld(true);
  }

  setupSky(hdr) {
    const { width: W, height: H, data } = hdr.image;
    // find sun
    let mi = 0, mv = 0;
    for (let i = 0; i < W * H; i++) { const l = data[i * 4] * 0.2126 + data[i * 4 + 1] * 0.7152 + data[i * 4 + 2] * 0.0722; if (l > mv) { mv = l; mi = i; } }
    const sx = mi % W, sy = Math.floor(mi / W);
    const dirOf = (x, y) => {
      const u = (x + 0.5) / W, v = 1 - (y + 0.5) / H;
      const lat = (v - 0.5) * Math.PI, az = (u - 0.5) * 2 * Math.PI;
      return new THREE.Vector3(Math.cos(az) * Math.cos(lat), Math.sin(lat), Math.sin(az) * Math.cos(lat));
    };
    const sunDir = dirOf(sx, sy);
    // sky level around sun, remove sun disc into a separate light
    const env = new Float32Array(data);
    const thr = 60;
    let E = [0, 0, 0];
    const dA = (2 * Math.PI / W) * (Math.PI / H);
    const R = Math.ceil(W * 0.03);
    // sky reference = median-ish ring value
    let ref = [0, 0, 0], rn = 0;
    for (let dy = -R * 2; dy <= R * 2; dy++) for (let dx = -R * 2; dx <= R * 2; dx++) {
      const r2 = dx * dx + dy * dy; if (r2 < R * R * 2.5 || r2 > R * R * 4) continue;
      const x = (sx + dx + W) % W, y = Math.min(H - 1, Math.max(0, sy + dy)); const i = (y * W + x) * 4;
      ref[0] += data[i]; ref[1] += data[i + 1]; ref[2] += data[i + 2]; rn++;
    }
    ref = ref.map(v => v / rn);
    const refL = ref[0] * 0.2126 + ref[1] * 0.7152 + ref[2] * 0.0722;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const x = (sx + dx + W) % W, y = Math.min(H - 1, Math.max(0, sy + dy)); const i = (y * W + x) * 4;
      const l = data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722;
      if (l > refL * thr / 10) {
        const lat = ((1 - (y + 0.5) / H) - 0.5) * Math.PI; const w = dA * Math.cos(lat);
        for (let c = 0; c < 3; c++) { E[c] += Math.max(0, data[i + c] - ref[c]) * w; env[i + c] = ref[c]; }
      }
    }
    // rotate so the sun sits to the right and slightly behind the subject (camera looks toward -z)
    const sunAz = Math.atan2(sunDir.z, sunDir.x);
    const wantAz = Math.atan2(-0.45, 1.0);
    const rot = sunAz - wantAz; // rotate world dir by +rot around y to undo
    this.skyRotY = rot;
    const rotY = new THREE.Euler(0, rot, 0);
    const bg = hdr; bg.mapping = THREE.EquirectangularReflectionMapping; bg.needsUpdate = true;
    const envTex = new THREE.DataTexture(env, W, H, THREE.RGBAFormat, THREE.FloatType);
    envTex.mapping = THREE.EquirectangularReflectionMapping; envTex.flipY = hdr.flipY; envTex.magFilter = THREE.LinearFilter; envTex.minFilter = THREE.LinearFilter; envTex.needsUpdate = true;
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envRT = pmrem.fromEquirectangular(envTex);
    this.scene.background = bg;
    this.scene.environment = envRT.texture;
    this.scene.backgroundRotation.copy(rotY);
    this.scene.environmentRotation.copy(rotY);
    // three samples equirect with dir rotated by inverse? compute sun dir in world: apply rotation matrix inverse
    const m = new THREE.Matrix4().makeRotationY(rot);
    const sunW = sunDir.clone().applyMatrix4(m).normalize();
    this.sunDirRaw = sunDir.clone();
    this.sunE = E;
    const sun = new THREE.DirectionalLight(0xffffff, 1);
    const Emax = Math.max(...E);
    sun.color.setRGB(E[0] / Emax, E[1] / Emax, E[2] / Emax, THREE.LinearSRGBColorSpace);
    sun.intensity = Emax;
    sun.position.copy(sunW).multiplyScalar(300);
    sun.target.position.set(0, 0, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096);
    const sc = sun.shadow.camera; sc.left = -70; sc.right = 70; sc.top = 70; sc.bottom = -70; sc.near = 1; sc.far = 800;
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
    this.scene.add(sun, sun.target);
    this.sun = sun; this.sunW = sunW;
    // haze color: average horizon radiance
    let hz = [0, 0, 0], hn = 0; const hy0 = Math.floor(H * 0.47), hy1 = Math.floor(H * 0.5);
    for (let y = hy0; y < hy1; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; hz[0] += env[i]; hz[1] += env[i + 1]; hz[2] += env[i + 2]; hn++; }
    hz = hz.map(v => v / hn);
    this.scene.fog = new THREE.FogExp2(new THREE.Color().setRGB(hz[0], hz[1], hz[2], THREE.LinearSRGBColorSpace), 0.0006);
    this.skyInfo = { sunPix: [sx, sy], E, ref, hz, sunW: sunW.toArray() };
  }

  setupSubject(gltf) {
    const root = gltf.scene;
    root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; if (o.material) { o.material.envMapIntensity = 1; } } });
    // animation is optional: a static, already-posed figure works too (the pose is frozen anyway)
    const clip = gltf.animations.find(a => a.name === SUBJECT.clip) || gltf.animations[0];
    if (clip) { this.mixer = new THREE.AnimationMixer(root); this.clip = clip; this.action = this.mixer.clipAction(clip); this.action.play(); }
    root.rotation.y = (SUBJECT.rotY || 0) + (gltf.userData.vrm0 ? Math.PI : 0); // figure must face +z (toward the camera area)
    this.subjectRoot = root;
    this.scene.add(root);
    this.setPose(0.0);
    let box = new THREE.Box3().setFromObject(root);
    if (SUBJECT.height) root.scale.setScalar(SUBJECT.height / (box.max.y - box.min.y));
    this.setPose(SUBJECT.poseT || 0);
    if (SUBJECT.pose) applyPose(root, SUBJECT.pose);
    if (SUBJECT.center) { // stand on the ground at the origin whatever the source file's pivot
      box = new THREE.Box3().setFromObject(root);
      root.position.x -= (box.min.x + box.max.x) / 2; root.position.z -= (box.min.z + box.max.z) / 2; root.position.y -= box.min.y;
    }
    root.updateMatrixWorld(true);
    let head = null; root.traverse(o => { if (o.isBone && /head$/i.test(o.name) && !head) head = o; });
    this.headBone = head;
    box = new THREE.Box3().setFromObject(root);
    this.subjectTop = box.max.y;
  }
  setPose(t) {
    this.poseT = t;
    if (this.mixer) this.mixer.setTime(t);
    this.subjectRoot.updateMatrixWorld(true);
  }
  subjectFacePoint() {
    const p = new THREE.Vector3();
    if (this.headBone) {
      // eye = head bone + [up, forward] metres; forward matters at f/1.4, where DOF is a few cm
      const [up, fwd] = SUBJECT.eye || [0.06, 0];
      this.headBone.getWorldPosition(p); p.y += up;
      if (fwd) p.add(new THREE.Vector3(0, 0, fwd).applyQuaternion(this.subjectRoot.quaternion));
    }
    else p.set(0, this.subjectTop - 0.12, 0.08); // no rig: eyes ≈ 12 cm below the top of the head
    return p;
  }
  subjectAimPoint() { const p = this.subjectFacePoint(); p.y -= 0.35; return p; }

  async buildPark() {
    const S = this.scene;
    const R = rng(7);
    // ground
    const tl = new THREE.TextureLoader();
    const grass = await tl.loadAsync('assets/grass.jpg');
    grass.colorSpace = THREE.SRGBColorSpace; grass.wrapS = grass.wrapT = THREE.RepeatWrapping; grass.anisotropy = 16;
    const macro = canvasTex(256, 256, (g, w, h) => {
      const img = g.createImageData(w, h); const r = rng(3);
      const grid = []; for (let i = 0; i < 17 * 17; i++) grid.push(r());
      const at = (x, y) => grid[(y % 16) * 17 + (x % 16)];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let v = 0, amp = 0.5, fr = 1 / 32;
        for (let o = 0; o < 4; o++) { const fx = x * fr, fy = y * fr; const ix = Math.floor(fx), iy = Math.floor(fy); const tx = fx - ix, ty = fy - iy; const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          const a = at(ix, iy), b = at(ix + 1, iy), c = at(ix, iy + 1), d = at(ix + 1, iy + 1); v += amp * (a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy); amp *= 0.5; fr *= 2; }
        const k = Math.floor(v * 255); const i = (y * w + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = k; img.data[i + 3] = 255;
      }
      g.putImageData(img, 0, 0);
    }, false);
    const groundMat = new THREE.MeshStandardMaterial({ map: grass, roughness: 0.95, metalness: 0, color: new THREE.Color(0.82, 0.86, 0.72) });
    groundMat.onBeforeCompile = sh => {
      sh.uniforms.tMacro = { value: macro };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix*vec4(transformed,1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform sampler2D tMacro;')
        .replace('#include <map_fragment>', `
          vec4 g1 = texture2D(map, vWP.xz/3.1);
          vec4 g2 = texture2D(map, vWP.xz/11.7 + 0.37);
          float m1 = texture2D(tMacro, vWP.xz/90.0).r; float m2 = texture2D(tMacro, vWP.xz/23.0 + 0.5).r;
          vec3 gc = mix(g1.rgb, g2.rgb, 0.45);
          gc *= mix(0.7, 1.2, m1) * mix(0.85, 1.1, m2);
          gc = mix(gc, gc*vec3(1.15,1.05,0.7), smoothstep(0.55,0.8,m1)*0.6);
          diffuseColor.rgb *= gc;`);
    };
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000, 1, 1).rotateX(-Math.PI / 2), groundMat);
    ground.receiveShadow = true; S.add(ground);

    // gravel path toward the tower direction
    const gravel = canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = '#9c9282'; g.fillRect(0, 0, w, h); const r = rng(11);
      for (let i = 0; i < 9000; i++) { const v = 110 + r() * 90; g.fillStyle = `rgb(${v},${v * 0.95},${v * 0.86})`; const s = 1 + r() * 3.5; g.fillRect(r() * w, r() * h, s, s); }
    });
    const pathDir = new THREE.Vector2(WORLD.tower.x, WORLD.tower.z).normalize();
    const pathMat = new THREE.MeshStandardMaterial({ map: gravel, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    gravel.repeat.set(1, 120);
    const path = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 300).rotateX(-Math.PI / 2), pathMat);
    path.position.set(-3.2, 0.005, -60); path.receiveShadow = true; S.add(path);
    this.path = { x: -3.2, z0: 90, z1: -210 };

    // lamp posts along the path
    const metal = new THREE.MeshStandardMaterial({ color: 0x23272a, roughness: 0.45, metalness: 0.8 });
    const glass = new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.2, emissive: 0x000000 });
    const post = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 3.6, 12), metal); pole.position.y = 1.8; post.add(pole);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.35, 12), metal); base.position.y = 0.17; post.add(base);
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.42, 6), glass); lamp.position.y = 3.75; post.add(lamp);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.22, 6), metal); cap.position.y = 4.07; post.add(cap);
    post.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    this.lamps = [];
    for (let z = 80; z >= -200; z -= 12) { const p = post.clone(); p.position.set(-4.9, 0, z); S.add(p); this.lamps.push([-4.9, z]); }

    // bench
    const wood = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#7a5434'; g.fillRect(0, 0, w, h); const r = rng(5); for (let i = 0; i < 120; i++) { g.strokeStyle = `rgba(${40 + r() * 40},${25 + r() * 20},10,0.35)`; g.beginPath(); const y = r() * h; g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + r() * 4 - 2, w * 0.6, y + r() * 4 - 2, w, y + r() * 3); g.stroke(); } });
    const woodMat = new THREE.MeshStandardMaterial({ map: wood, roughness: 0.8 });
    const bench = new THREE.Group();
    for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.04, 0.12), woodMat); s.position.set(0, 0.45, -0.15 + i * 0.15); bench.add(s); }
    for (let i = 0; i < 2; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.1, 0.04), woodMat); s.position.set(0, 0.62 + i * 0.16, -0.24); s.rotation.x = -0.15; bench.add(s); }
    for (const x of [-0.8, 0.8]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.5), metal); l.position.set(x, 0.22, -0.05); bench.add(l); }
    bench.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    bench.position.set(-6.2, 0, -7); bench.rotation.y = Math.PI / 2; S.add(bench);

    // trees
    this.trees = [];
    const bark = canvasTex(256, 512, (g, w, h) => { g.fillStyle = '#4a4038'; g.fillRect(0, 0, w, h); const r = rng(21); for (let i = 0; i < 400; i++) { const v = 40 + r() * 50; g.strokeStyle = `rgba(${v},${v * 0.9},${v * 0.8},0.7)`; g.lineWidth = 1 + r() * 4; g.beginPath(); const x = r() * w; g.moveTo(x, 0); g.lineTo(x + r() * 14 - 7, h); g.stroke(); } });
    bark.repeat.set(2, 3);
    const barkMat = new THREE.MeshStandardMaterial({ map: bark, roughness: 0.95, color: 0x8a8076 });
    const leafTex = canvasTex(256, 256, (g, w, h) => {
      g.clearRect(0, 0, w, h); const r = rng(33);
      for (let i = 0; i < 70; i++) {
        const x = w / 2 + (r() - 0.5) * w * 0.8, y = h / 2 + (r() - 0.5) * h * 0.8;
        if ((x - w / 2) ** 2 + (y - h / 2) ** 2 > (w * 0.42) ** 2) continue;
        const gg = 70 + r() * 70, rr = gg * (0.45 + r() * 0.3), bb = gg * (0.25 + r() * 0.15);
        g.fillStyle = `rgb(${rr | 0},${gg | 0},${bb | 0})`; g.save(); g.translate(x, y); g.rotate(r() * 6.28); g.beginPath(); g.ellipse(0, 0, 9 + r() * 6, 4 + r() * 3, 0, 0, 6.28); g.fill(); g.restore();
      }
    }, true, false);
    const leafMat = new THREE.MeshPhysicalMaterial({ map: leafTex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85, specularIntensity: 0.12, color: 0xb9c98f });
    const leafGeo = new THREE.PlaneGeometry(1.1, 1.1);
    const treeSpots = [];
    // background grove behind-right of subject (bokeh target), keep line to tower open on the left
    const grove = [[4, -14], [9, -17], [14, -13], [6.5, -24], [12, -27], [18, -21], [2.5, -32], [20, -33], [24, -10], [16, -40], [8, -40], [27, -27]];
    grove.forEach(([x, z]) => treeSpots.push([x, z, 7 + R() * 5]));
    // scattered trees around the meadow
    for (let i = 0; i < 26; i++) {
      const x = (R() < 0.5 ? -1 : 1) * (14 + R() * 70), z = -80 + R() * 170;
      if (x < 0 && x > -14) continue;
      treeSpots.push([x, z, 8 + R() * 7]);
    }
    let leafCount = 0; const leafPlan = [];
    for (const [x, z, hgt] of treeSpots) {
      const trunkH = hgt * 0.45, rr = 0.18 + hgt * 0.015;
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(rr * 0.6, rr, trunkH + 1.5, 9), barkMat); tr.position.set(x, (trunkH + 1.5) / 2, z); tr.castShadow = true; tr.receiveShadow = true; S.add(tr);
      const crownR = hgt * 0.32, cy = trunkH + crownR * 0.9;
      const n = Math.floor(260 + hgt * 25);
      leafPlan.push([x, cy, z, crownR, n]); leafCount += n;
      for (let b = 0; b < 4; b++) { const br = new THREE.Mesh(new THREE.CylinderGeometry(rr * 0.25, rr * 0.45, crownR * 1.2, 6), barkMat); const a = b * 1.7 + R(); br.position.set(x + Math.cos(a) * crownR * 0.3, cy - crownR * 0.2, z + Math.sin(a) * crownR * 0.3); br.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7); br.castShadow = true; S.add(br); }
      this.trees.push([x, z, crownR]);
    }
    const leaves = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sv = new THREE.Vector3(), pv = new THREE.Vector3();
    const col = new THREE.Color(); let k = 0;
    for (const [x, cy, z, cr, n] of leafPlan) {
      for (let i = 0; i < n; i++) {
        let dx, dy, dz; do { dx = R() * 2 - 1; dy = R() * 2 - 1; dz = R() * 2 - 1; } while (dx * dx + dy * dy + dz * dz > 1);
        const rad = Math.pow(dx * dx + dy * dy + dz * dz, 0.5);
        pv.set(x + dx * cr * 1.05, cy + dy * cr * 0.85, z + dz * cr * 1.05);
        e.set(R() * 6.28, R() * 6.28, R() * 6.28); q.setFromEuler(e);
        const s = 0.8 + R() * 0.9; sv.set(s, s, s);
        mtx.compose(pv, q, sv); leaves.setMatrixAt(k, mtx);
        const shade = 0.55 + 0.45 * rad + (R() - 0.5) * 0.2; col.setRGB(shade * (0.9 + R() * 0.2), shade, shade * (0.85 + R() * 0.15)); leaves.setColorAt(k, col);
        k++;
      }
    }
    leaves.castShadow = true; leaves.receiveShadow = true; S.add(leaves);

    // string lights between grove trees (bokeh source)
    const bulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(260, 150, 55, THREE.LinearSRGBColorSpace), fog: false });
    const bulbGeo = new THREE.SphereGeometry(0.045, 8, 6);
    const wireMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
    const strings = [[[4, -14], [9, -17]], [[9, -17], [14, -13]], [[4, -14], [6.5, -24]], [[14, -13], [18, -21]]];
    const bulbs = [];
    for (const [[x0, z0], [x1, z1]] of strings) {
      const n = 9; const pts = [];
      for (let i = 0; i <= n; i++) { const t = i / n; const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; const y = 2.3 - Math.sin(t * Math.PI) * 0.55; pts.push(new THREE.Vector3(x, y, z)); if (i > 0 && i < n) bulbs.push(new THREE.Vector3(x, y - 0.05, z)); }
      const wire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.006, 4), wireMat); S.add(wire);
    }
    const bulbMesh = new THREE.InstancedMesh(bulbGeo, bulbMat, bulbs.length);
    bulbs.forEach((p, i) => { mtx.makeTranslation(p.x, p.y, p.z); bulbMesh.setMatrixAt(i, mtx); });
    S.add(bulbMesh);
    this.bulbs = bulbs;

    // distant + mid trees as leaf-card crowns (hide the low-res photo horizon, add depth)
    const towerAz = Math.atan2(WORLD.tower.z, WORLD.tower.x);
    const distTrees = [];
    for (let i = 0; i < 1500; i++) { const a = R() * Math.PI * 2, d = 900 + R() * 500; distTrees.push([Math.cos(a) * d, Math.sin(a) * d, 12 + R() * 14, 30, 5.0]); }
    for (let i = 0; i < 260; i++) {
      let a, d; do { a = R() * Math.PI * 2; d = 120 + R() * 400; } while (Math.abs(((a - towerAz + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.1);
      distTrees.push([Math.cos(a) * d, Math.sin(a) * d, 9 + R() * 9, 110, 2.6]);
    }
    let dCount = 0; distTrees.forEach(t => dCount += t[3]);
    const clumpTex = canvasTex(128, 128, (g, w, h) => {
      g.clearRect(0, 0, w, h); const r = rng(77);
      for (let i = 0; i < 260; i++) { const a = r() * 6.28, rr = Math.sqrt(r()) * w * 0.44; const x = w / 2 + Math.cos(a) * rr, y = h / 2 + Math.sin(a) * rr;
        const gg = 60 + r() * 70; g.fillStyle = `rgb(${(gg * 0.55) | 0},${gg | 0},${(gg * 0.32) | 0})`; g.beginPath(); g.ellipse(x, y, 5 + r() * 4, 3 + r() * 2, r() * 6, 0, 6.28); g.fill(); }
    }, true, false);
    clumpTex.generateMipmaps = false; clumpTex.minFilter = THREE.LinearFilter;
    const farLeafMat = new THREE.MeshPhysicalMaterial({ map: clumpTex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9, specularIntensity: 0.05, color: 0x7d8a5c });
    const dLeaves = new THREE.InstancedMesh(leafGeo, farLeafMat, dCount);
    const trunkGeo = new THREE.CylinderGeometry(0.25, 0.4, 1, 5);
    const dTrunks = new THREE.InstancedMesh(trunkGeo, barkMat, distTrees.length);
    k = 0;
    distTrees.forEach(([x, z, h, n, cs], ti) => {
      const cr = h * 0.33, cy = h * 0.58;
      mtx.compose(pv.set(x, h * 0.25, z), q.identity(), sv.set(1 + h * 0.02, h * 0.5, 1 + h * 0.02)); dTrunks.setMatrixAt(ti, mtx);
      const tint = 0.75 + R() * 0.35, hueR = 0.85 + R() * 0.3;
      for (let i = 0; i < n; i++) {
        let dx, dy, dz; do { dx = R() * 2 - 1; dy = R() * 2 - 1; dz = R() * 2 - 1; } while (dx * dx + dy * dy + dz * dz > 1);
        pv.set(x + dx * cr, cy + dy * cr * 0.9, z + dz * cr);
        e.set(R() * 6.28, R() * 6.28, R() * 6.28); q.setFromEuler(e);
        const s = cs * (h / 15) * (0.8 + R() * 0.6); sv.set(s, s, s);
        mtx.compose(pv, q, sv); dLeaves.setMatrixAt(k, mtx);
        const sh = tint * (0.6 + 0.4 * (dy * 0.5 + 0.5)); col.setRGB(sh * hueR, sh, sh * 0.9); dLeaves.setColorAt(k, col);
        k++;
      }
    });
    dLeaves.receiveShadow = false; S.add(dLeaves, dTrunks);

    // clock tower
    this.buildTower();
  }

  buildTower() {
    const stone = canvasTex(512, 1024, (g, w, h) => {
      const r = rng(41); g.fillStyle = '#9c8f7b'; g.fillRect(0, 0, w, h);
      const bh = 24; for (let y = 0; y < h; y += bh) { const off = (y / bh) % 2 ? 0 : 30; for (let x = -off; x < w; x += 60) { const v = 120 + r() * 60; g.fillStyle = `rgb(${v},${v * 0.92},${v * 0.8})`; g.fillRect(x + 1, y + 1, 58, bh - 2); } }
      for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(60,50,40,${r() * 0.15})`; g.fillRect(r() * w, r() * h, 2, 2); }
      const grd = g.createLinearGradient(0, h, 0, h * 0.6); grd.addColorStop(0, 'rgba(70,60,45,0.35)'); grd.addColorStop(1, 'rgba(70,60,45,0)'); g.fillStyle = grd; g.fillRect(0, 0, w, h);
    });
    const stoneMat = new THREE.MeshStandardMaterial({ map: stone, roughness: 0.9 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x2b3532, roughness: 0.5, metalness: 0.3 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x15130f, roughness: 1 });
    const faceTex = canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = '#ece6d6'; g.beginPath(); g.arc(256, 256, 250, 0, 6.28); g.fill();
      g.strokeStyle = '#2a2a2a'; g.lineWidth = 14; g.stroke();
      g.fillStyle = '#1e1e1e'; for (let i = 0; i < 12; i++) { g.save(); g.translate(256, 256); g.rotate(i * Math.PI / 6); g.fillRect(-8, -230, 16, 50); g.restore(); }
      g.save(); g.translate(256, 256); g.rotate(-0.6); g.fillRect(-9, -150, 18, 160); g.rotate(2.1); g.fillRect(-7, -205, 14, 215); g.restore();
    }, true, false);
    const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.6, transparent: false, alphaTest: 0.5 });
    const T = new THREE.Group();
    const W = 8, H1 = 30;
    stone.repeat.set(1.5, 4);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(W, H1, W), stoneMat); shaft.position.y = H1 / 2; T.add(shaft);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(W + 1.2, 4, W + 1.2), stoneMat); plinth.position.y = 2; T.add(plinth);
    const band = new THREE.Mesh(new THREE.BoxGeometry(W + 0.8, 0.8, W + 0.8), stoneMat); band.position.y = H1 - 8.5; T.add(band);
    const belfry = new THREE.Mesh(new THREE.BoxGeometry(W - 0.6, 6, W - 0.6), stoneMat); belfry.position.y = H1 + 3; T.add(belfry);
    for (let s = 0; s < 4; s++) {
      const a = s * Math.PI / 2; const nx = Math.sin(a), nz = Math.cos(a);
      for (const o of [-1.6, 1.6]) { const op = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3.8, 0.3), darkMat); op.position.set(nx * (W / 2 - 0.25) + nz * o, H1 + 3.2, nz * (W / 2 - 0.25) - nx * o); op.rotation.y = a; T.add(op); }
      const face = new THREE.Mesh(new THREE.CircleGeometry(2.6, 48), faceMat); face.position.set(nx * (W / 2 + 0.03), H1 - 4.5, nz * (W / 2 + 0.03)); face.rotation.y = a; T.add(face);
      for (let k = 0; k < 4; k++) { const win = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.2, 0.2), darkMat); win.position.set(nx * (W / 2 + 0.02), 7 + k * 4.6, nz * (W / 2 + 0.02)); win.rotation.y = a; T.add(win); }
    }
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(W + 0.6, 0.7, W + 0.6), stoneMat); cornice.position.y = H1 + 6.3; T.add(cornice);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(W * 0.72, 15, 4), roofMat); spire.rotation.y = Math.PI / 4; spire.position.y = H1 + 6.6 + 7.5; T.add(spire);
    const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3), roofMat); fin.position.y = H1 + 6.6 + 15 + 1.2; T.add(fin);
    T.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    T.position.copy(WORLD.tower);
    // face the subject
    T.rotation.y = Math.atan2(-WORLD.tower.x, -WORLD.tower.z);
    this.scene.add(T);
    this.towerHeight = H1 + 6.6 + 15 + 2.7;
  }

  // ---------- camera ----------
  // spec: {x,z,f,N,t,iso,focus(D), yaw, pitch (nudge deg), shakeOn}
  baseCamera(spec, w, h) {
    const cam = this.cam;
    cam.position.set(spec.x, WORLD.eye, spec.z);
    cam.up.set(0, 1, 0);
    cam.lookAt(this.subjectAimPoint());
    cam.rotateY(THREE.MathUtils.degToRad(spec.yaw || 0));
    cam.rotateX(THREE.MathUtils.degToRad(spec.pitch || 0));
    cam.updateMatrixWorld(true);
    this.applyProjection(spec, w, h, 0, 0, 0, 0);
    return cam;
  }
  vfovDeg(f) { return THREE.MathUtils.radToDeg(2 * Math.atan(SENSOR.h / 2 / f)); }
  applyProjection(spec, w, h, lx, ly, jx, jy) {
    const cam = this.cam; const near = 0.1, far = 6000;
    const top0 = near * (SENSOR.h / 2) / spec.f, right0 = top0 * (w / h);
    const D = Math.max(spec.focus, 0.2);
    const sx = -lx * near / D, sy = -ly * near / D;
    const px = (2 * right0) / w, py = (2 * top0) / h;
    cam.near = near; cam.far = far;
    cam.projectionMatrix.makePerspective(-right0 + sx + jx * px, right0 + sx + jx * px, top0 + sy + jy * py, -top0 + sy + jy * py, near, far);
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  }
  cocPx(spec, d, hPx) {
    const A = spec.f / spec.N; // mm
    const D = spec.focus * 1000, dd = d * 1000;
    const c = A * spec.f * Math.abs(dd - D) / (dd * (D - spec.f)); // mm on sensor (diameter)
    return c / SENSOR.h * hPx;
  }
  cocScale(spec, hPx) { // coc(d) = scale*|d-D|/d  (diameter px)
    const A = spec.f / spec.N; const D = spec.focus * 1000;
    return A * spec.f / (D - spec.f) / SENSOR.h * hPx;
  }

  renderBase(set, spec) {
    this.baseCamera(spec, set.w, set.h);
    this.renderer.setRenderTarget(set.base);
    this.renderer.render(this.scene, this.cam);
    this.renderer.setRenderTarget(null);
  }

  meter(set, mode = 'matrix') {
    this.copyMat.map = set.base.texture; this.quad.material = this.copyMat;
    this.renderer.setRenderTarget(this.meterRT); this.renderer.render(this.quadScene, this.quadCam);
    this.renderer.readRenderTargetPixels(this.meterRT, 0, 0, 48, 32, this.meterBuf);
    this.renderer.setRenderTarget(null);
    let s = 0, ws = 0, rgb = [0, 0, 0];
    for (let y = 0; y < 32; y++) for (let x = 0; x < 48; x++) {
      const i = (y * 48 + x) * 4; const r = this.meterBuf[i], g = this.meterBuf[i + 1], b = this.meterBuf[i + 2];
      const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const dx = (x + 0.5) / 48 - 0.5, dy = (y + 0.5) / 32 - 0.5; const rr = Math.sqrt(dx * dx * 2.25 + dy * dy);
      let w = mode === 'spot' ? (rr < 0.05 ? 1 : 0) : (1 + 2.5 * Math.exp(-rr * rr / 0.04));
      s += w * Math.log(Math.max(L, 1e-6)); ws += w; rgb[0] += r; rgb[1] += g; rgb[2] += b;
    }
    const Lavg = Math.exp(s / ws);
    return { Lavg, rgb };
  }

  // Typical background distance in the current frame: median depth of the 48×32 grid cells that lie
  // clearly behind the focus plane (sky counts as infinity). null if nothing is behind the subject.
  backgroundDistance(set, focus) {
    const u = this.depthMat.uniforms; u.tDepth.value = set.base.depthTexture;
    this.quad.material = this.depthMat;
    this.renderer.setRenderTarget(this.depthRT); this.renderer.render(this.quadScene, this.quadCam);
    this.renderer.readRenderTargetPixels(this.depthRT, 0, 0, 48, 32, this.depthBuf);
    this.renderer.setRenderTarget(null);
    const behind = [];
    for (let i = 0; i < 48 * 32; i++) { const d = this.depthBuf[i * 4]; if (d > focus * 1.3 + 0.5) behind.push(d); }
    if (behind.length < 20) return null; // subject (or foreground) fills the frame
    behind.sort((a, b) => a - b);
    return behind[behind.length >> 1];
  }

  // exposure multiplier from settings
  expMul(spec) { return this.K * spec.t * (spec.iso / 100) / (spec.N * spec.N); }
  correctEV(Lavg) { return Math.log2(this.K * Lavg / 0.18); }

  // camera shake path (angles, rad) at normalized time u in [0,1]
  shakeAt(spec, u) {
    if (!spec.shakeOn) return [0, 0];
    const w = 0.022; // rad/s typical handheld drift
    const T = spec.t; const a = spec.shakeSeed || 1.3;
    const dx = Math.cos(a), dy = Math.sin(a);
    const tt = (u - 0.5) * T;
    const curve = Math.sin(u * 3.1 + a) * 0.25;
    return [w * tt * (dx + curve * dy), w * tt * (dy - curve * dx)];
  }

  resetAccum(set) {
    set.count = 0;
    this.renderer.setRenderTarget(set.accum); this.renderer.setClearColor(0x000000, 0); this.renderer.clear(); this.renderer.setRenderTarget(null);
  }

  accumulate(set, spec, n, seq) {
    const r = this.renderer;
    for (let k = 0; k < n; k++) {
      const i = set.count; const total = seq.total;
      // aperture: Vogel disk with random rotation per shot
      const rad = Math.sqrt((i + 0.5) / total), ang = i * 2.39996323 + seq.rot;
      const A = spec.f / spec.N / 1000 / 2; // aperture radius m
      const lx = Math.cos(ang) * rad * A, ly = Math.sin(ang) * rad * A;
      const jx = (fract(i * 0.7548776662) - 0.5), jy = (fract(i * 0.5698402909) - 0.5);
      const u = fract(i * 0.618034 + seq.rot);
      this.baseCamera(spec, set.w, set.h);
      const [sh, sv] = this.shakeAt(spec, u);
      if (sh || sv) { this.cam.rotateY(sh); this.cam.rotateX(sv); }
      this.cam.translateX(lx); this.cam.translateY(ly);
      this.cam.updateMatrixWorld(true);
      this.applyProjection(spec, set.w, set.h, lx, ly, jx, jy);
      r.setRenderTarget(set.sample); r.render(this.scene, this.cam);
      this.addMat.map = set.sample.texture; this.quad.material = this.addMat;
      r.setRenderTarget(set.accum); r.autoClear = false; r.render(this.quadScene, this.quadCam); r.autoClear = true;
      set.count++;
    }
    r.setRenderTarget(null);
  }

  postDOF(set, spec) {
    const u = this.dofMat.uniforms;
    u.tColor.value = set.base.texture; u.tDepth.value = set.base.depthTexture;
    u.near.value = 0.1; u.far.value = 6000; u.focusDist.value = spec.focus;
    u.cocScale.value = this.cocScale(spec, set.h) / 2; // radius
    u.maxCoc.value = Math.min(40, Math.max(1, u.cocScale.value * 1.2));
    u.texel.value.set(1 / set.w, 1 / set.h);
    this.quad.material = this.dofMat;
    this.renderer.setRenderTarget(set.dof); this.renderer.render(this.quadScene, this.quadCam); this.renderer.setRenderTarget(null);
  }

  develop(set, spec, dev, target = null, useAccum = true) {
    const u = this.devMat.uniforms;
    if (useAccum) { u.tSrc.value = set.accum.texture; u.srcScale.value = 1 / Math.max(1, set.count); }
    else { u.tSrc.value = set.dof.texture; u.srcScale.value = 1; }
    u.expMul.value = this.expMul(spec); u.iso.value = spec.iso; u.seed.value = dev.seed ?? 0.37;
    u.wbGain.value.set(...dev.wb); u.style.value = dev.style; u.noiseOn.value = 1;
    u.tDepth.value = set.base.depthTexture; u.peaking.value = dev.peaking ? 1 : 0; u.focusDist.value = spec.focus;
    u.cocScale.value = this.cocScale(spec, set.h) / 2; u.texel.value.set(1 / set.w, 1 / set.h);
    this.quad.material = this.devMat;
    this.renderer.setRenderTarget(target); this.renderer.render(this.quadScene, this.quadCam); this.renderer.setRenderTarget(null);
  }

  raycastDistance(spec, ndcX, ndcY, w, h) {
    this.baseCamera(spec, w, h);
    const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.cam);
    const hits = rc.intersectObjects(this.scene.children, true).filter(hh => hh.object.visible && !(hh.object.material && hh.object.material.alphaTest > 0 && false));
    if (!hits.length) return Infinity;
    const p = hits[0].point; const fwd = new THREE.Vector3(); this.cam.getWorldDirection(fwd);
    return p.clone().sub(this.cam.position).dot(fwd);
  }
  focusDistanceTo(spec, p) {
    this.baseCamera(spec, 10, 10);
    const fwd = new THREE.Vector3(); this.cam.getWorldDirection(fwd);
    return p.clone().sub(this.cam.position).dot(fwd);
  }
  projectToNDC(spec, p, w, h) { this.baseCamera(spec, w, h); return p.clone().project(this.cam); }

  // full offline shot into a 2D canvas
  async shoot(spec, dev, w, h, samples, onProgress = () => {}, perFrame = 8) {
    const set = this.makeSet(w, h);
    this.renderBase(set, spec);
    this.resetAccum(set);
    const seq = { total: samples, rot: Math.random() * 6.28 };
    while (set.count < samples) {
      this.accumulate(set, spec, Math.min(perFrame, samples - set.count), seq);
      onProgress(set.count / samples, set);
      await new Promise(r => requestAnimationFrame(r));
    }
    const out = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, depthBuffer: false });
    this.develop(set, spec, { ...dev, peaking: false }, out, true);
    const buf = new Uint8Array(w * h * 4);
    this.renderer.readRenderTargetPixels(out, 0, 0, w, h, buf);
    out.dispose(); set.dispose();
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); const img = g.createImageData(w, h);
    for (let y = 0; y < h; y++) img.data.set(buf.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    g.putImageData(img, 0, 0);
    return c;
  }

  samplesFor(spec, hPx) {
    const bg = this.cocPx(spec, 1e5, hPx), fg = this.cocPx(spec, Math.max(0.3, spec.focus * 0.5), hPx);
    const c = Math.max(bg, Math.min(fg, 80));
    const shake = spec.shakeOn ? 0.022 * spec.t * spec.f / SENSOR.h * hPx : 0;
    const n = Math.ceil(Math.PI * (c / 2) * (c / 2) / 3 + shake * 2 + 24);
    return Math.min(320, Math.max(32, n));
  }
}
function fract(x) { return x - Math.floor(x); }

// VRM (VRoid) files load as plain glTF, but their MToon / unlit materials ignore scene light. In this
// engine's physical exposure pipeline that renders them near-black (unlit = fixed ~0.5 radiance vs a
// sunlit scene), so swap every material for a lit MeshStandardMaterial with the same textures.
function prepareVRM(gltf, isVrm0) {
  gltf.userData.vrm0 = isVrm0; // VRM 0.x faces -z, VRM 1.0 faces +z
  const conv = new Map();
  const toStd = m => {
    if (conv.has(m)) return conv.get(m);
    const s = new THREE.MeshStandardMaterial({
      name: m.name, map: m.map || null, color: m.color ? m.color.clone() : new THREE.Color(1, 1, 1),
      normalMap: m.normalMap || null, emissiveMap: null, emissive: new THREE.Color(0, 0, 0),
      roughness: 0.75, metalness: 0, side: m.side, transparent: m.transparent,
      alphaTest: m.alphaTest, depthWrite: m.depthWrite,
    });
    s.envMapIntensity = 1;
    conv.set(m, s); return s;
  };
  gltf.scene.traverse(o => {
    if (!o.isMesh) return;
    o.material = Array.isArray(o.material) ? o.material.map(toStd) : toStd(o.material);
  });
}

// Rotate named bones about world-frame axes (robust to whatever local bone axes the file uses).
function applyPose(root, pose) {
  root.updateMatrixWorld(true);
  const axes = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };
  const qr = new THREE.Quaternion(), rootQ = new THREE.Quaternion(), pw = new THREE.Quaternion();
  root.getWorldQuaternion(rootQ);
  for (const [name, axis, deg] of pose) {
    const bone = root.getObjectByName(name);
    if (!bone) { console.warn('pose: no bone', name); continue; }
    const a = axes[axis].clone().applyQuaternion(rootQ); // figure frame → world
    qr.setFromAxisAngle(a, THREE.MathUtils.degToRad(deg));
    bone.parent.getWorldQuaternion(pw);
    // local' = parentWorld⁻¹ · R · parentWorld · local
    bone.quaternion.premultiply(pw.clone().invert().multiply(qr).multiply(pw));
    bone.updateMatrixWorld(true);
  }
}

// Radiance HDR stored losslessly as RGBE split across two PNGs (mantissa RGB, exponent gray)
async function loadRGBEPng(rgbUrl, expUrl) {
  const px = async url => {
    const img = new Image(); img.src = url; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const g = c.getContext('2d', { colorSpace: 'srgb', willReadFrequently: true }); g.drawImage(img, 0, 0);
    return { w: img.width, h: img.height, d: g.getImageData(0, 0, img.width, img.height).data };
  };
  const [a, b] = await Promise.all([px(rgbUrl), px(expUrl)]);
  const W = a.w, H = a.h, data = new Float32Array(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    const e = b.d[i * 4]; const f = e ? Math.pow(2, e - 136) : 0;
    data[i * 4] = a.d[i * 4] * f; data[i * 4 + 1] = a.d[i * 4 + 1] * f; data[i * 4 + 2] = a.d[i * 4 + 2] * f; data[i * 4 + 3] = 1;
  }
  const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.FloatType);
  t.flipY = true; t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false;
  t.colorSpace = THREE.LinearSRGBColorSpace; t.needsUpdate = true;
  return t;
}
