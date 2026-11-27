// Arda Kurucu — "Now live" launch film. 1080×1920, 30 fps, ~18 s.
// Every frame is a pure function of time: renderFrame(f) is deterministic.
import * as THREE from './vendor/three.module.js';

export const W = 1080, H = 1920, FPS = 30, DUR = 19.5;
const T_SWAP = 18.3; // the end card fills the frame and the film leaves 3D
export const FRAMES = Math.round(DUR * FPS);
const Q = new URLSearchParams(location.search);
const POINTS = +(Q.get('points') || 1600000);
const SUB = +(Q.get('sub') || 12);          // motion-blur subframes per frame
const SHUTTER = 0.5;                         // 180° shutter

// ───────────────────────── helpers
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const s5 = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };
const easeOut = (t, p = 3) => 1 - Math.pow(1 - clamp(t), p);
const easeIn = (t, p = 3) => Math.pow(clamp(t), p);
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// Catmull-Rom through [x,y] keys (sorted by x), clamped at the ends.
function spline(keys) {
  return (x) => {
    if (x <= keys[0][0]) return keys[0][1];
    const n = keys.length; if (x >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0; while (keys[i + 1][0] < x) i++;
    const p0 = keys[Math.max(0, i - 1)], p1 = keys[i], p2 = keys[i + 1], p3 = keys[Math.min(n - 1, i + 2)];
    const t = (x - p1[0]) / (p2[0] - p1[0]);
    const m1 = (p2[1] - p0[1]) / (p2[0] - p0[0]) * (p2[0] - p1[0]);
    const m2 = (p3[1] - p1[1]) / (p3[0] - p1[0]) * (p2[0] - p1[0]);
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[1] + (t3 - t2) * m2;
  };
}
// value noise
function hash2(x, y) { let h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); }
function vnoise(x, y) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi; const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), u), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v); }
function fbm(x, y) { let a = 0.5, s = 0; for (let i = 0; i < 5; i++) { s += a * vnoise(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.2; a *= 0.5; } return s; }
function ridged(x, y) { let a = 0.5, s = 0; for (let i = 0; i < 4; i++) { s += a * (1 - Math.abs(vnoise(x, y) * 2 - 1)) ** 2; x = x * 2.1 + 3.3; y = y * 2.1 + 7.7; a *= 0.5; } return s; }

// The site's road formula (src/WorkJourney.jsx) — same valley, same bends.
export const pathX = (z) => Math.sin(z * 0.046) * 3.15 + Math.sin(z * 0.018 + 1.2) * 1.55;

// ───────────────────────── timeline
// Speed (world units / s). Never zero: the camera never stops.
const speed = spline([[0, 27], [1.2, 25], [2.0, 17], [2.7, 10], [3.4, 7.5], [4.2, 9.5], [5.0, 12.5], [6.25, 15.5], [7.25, 18.5], [8.0, 21], [8.5, 22.5], [9.2, 17], [10.1, 10], [10.9, 5.2], [11.6, 2.6], [12.5, 1.2]]);
const Z0 = 52, ZT = []; // integrated z(t) table, 1 ms steps
{ let z = Z0; for (let i = 0; i <= 13000; i++) { ZT.push(z); z -= speed(i / 1000) / 1000; } }
const Zt = (t) => { if (t < 0) return Z0 - speed(0) * t; const i = clamp(t * 1000, 0, 13000); const a = Math.floor(i), f = i - a; return lerp(ZT[a], ZT[Math.min(13000, a + 1)], f); };

const T_CREST = 2.7;
const Z_RIDGE = Zt(T_CREST);
const T_FOCUS = 11.6, D_FOCUS = 3.05;

const CARDS = [
  { key: 'vasiyet', clip: 'vasiyet', ratio: 1276 / 718, side: 1, tp: 5.0, title: 'VASİYET.', eyebrow: 'VIDEO / SHORT FILM' },
  { key: 'prewedding', clip: 'prewedding', ratio: 1280 / 536, side: -1, tp: 6.25, title: 'PRE-WEDDING', eyebrow: 'VIDEO / FILM & PORTRAIT' },
  { key: 'society', clip: 'society', ratio: 1276 / 718, side: 1, tp: 7.25, title: 'İSTİKBAL × SOCIETY', eyebrow: 'VIDEO / BEHIND THE SCENES' },
  { key: 'lubemak', clip: 'lubemak', ratio: 576 / 1024, side: -1, tp: 8.0, title: 'SPORTS LOUNGE', eyebrow: 'VIDEO / PROMO FILM' },
  { key: 'dance', img: 'dance', ratio: 1200 / 674, side: 1, tp: 8.55, title: 'DANCE', eyebrow: 'PHOTOGRAPHY / DANCESPORT' },
  { key: 'focus', img: 'framebyframe', ratio: 1344 / 1800, side: 0, tp: T_FOCUS, title: 'GENERATIVE POSTERS', eyebrow: 'AI-GENERATED / DISCLOSED' },
];
for (const c of CARDS) {
  if (c.side) {
    c.h = Math.sqrt(9.6 / c.ratio); c.w = c.h * c.ratio;
    c.z = Zt(c.tp) - 0.0;
    c.x = pathX(c.z) + c.side * (0.55 + c.w / 2);
    c.y = 0.6 + c.h / 2;
    c.passX = c.x + c.side * (c.w / 2 + 0.95);
  } else {
    c.h = 3.0; c.w = c.h * c.ratio;
    c.z = Zt(T_FOCUS) - D_FOCUS;
    c.x = pathX(c.z); c.y = 7.4;
  }
}
const FOCUS = CARDS[5];
// Phone screen whose Focus-poster rectangle sits exactly on the Focus card.
const PR = { u0: 208 / 390, u1: 368 / 390, v0: 297 / 844, v1: 511 / 844 }; // poster rect in the mobile screenshot
const PHONE_W = FOCUS.w / (PR.u1 - PR.u0), PHONE_H = PHONE_W * 844 / 390;
const PHONE = { w: PHONE_W, h: PHONE_H,
  x: FOCUS.x - ((PR.u0 + PR.u1) / 2 - 0.5) * PHONE_W,
  y: FOCUS.y + ((PR.v0 + PR.v1) / 2 - 0.5) * PHONE_H,
  z: FOCUS.z + 0.004 };

// Lateral camera offset from the road, keyed on z.
const offKeys = [[Zt(0), 0], [Zt(2.0), 0], [Zt(3.9), 0]];
for (const c of CARDS.slice(0, 5)) offKeys.push([c.z, c.passX - pathX(c.z)]);
offKeys.push([Zt(9.7), (FOCUS.x - pathX(Zt(9.7))) * 0.6], [Zt(T_FOCUS), FOCUS.x - pathX(Zt(T_FOCUS))], [Zt(12.5), FOCUS.x - pathX(Zt(12.5))]);
offKeys.sort((a, b) => a[0] - b[0]);
const offZ = spline(offKeys);
const camY = spline([[0, 2.3], [1.0, 2.1], [1.85, 4.6], [T_CREST, 10.6], [3.4, 7.6], [4.35, 2.5], [5.0, 1.95], [8.55, 1.95], [9.5, 3.4], [10.6, 6.3], [T_FOCUS, FOCUS.y], [12.5, FOCUS.y]]);
const lookY = spline([[0, 2.0], [1.6, 3.4], [T_CREST, 6.2], [3.6, 3.0], [4.6, 1.7], [8.6, 1.8], [9.6, 4.2], [10.7, FOCUS.y], [12.5, FOCUS.y]]);

function pathCam(t) {
  const z = Zt(t), x = pathX(z) + offZ(z), y = camY(t);
  const L = 15, za = z - L;
  let tx = pathX(za) + offZ(za) * 0.35 + offZ(z) * 0.25, ty = lookY(t), tz = za;
  for (const c of CARDS.slice(0, 5)) { // glance at each card just before passing it
    const a = 0.16 * Math.exp(-(((t - (c.tp - 0.55)) / 0.55) ** 2));
    tx = lerp(tx, c.x, a); ty = lerp(ty, c.y, a); tz = lerp(tz, c.z, a);
  }
  const f = s5(9.6, 11.0, t); // lock onto the Focus card
  tx = lerp(tx, FOCUS.x, f); ty = lerp(ty, FOCUS.y, f); tz = lerp(tz, FOCUS.z, f);
  return { p: new THREE.Vector3(x, y, z), q: new THREE.Vector3(tx, ty, tz) };
}
// ── The site becomes a road. The phone screen tips back on its bottom edge and the
// page keeps flowing toward the camera while the camera rides it uphill.
const KPX = PHONE_W / 390; // world units per css px of the mobile site
const TILES = [
  { key: 'journey-frame', css: 844, bright: 1.0 },
  { key: 'full-approach', css: 1231, bright: 0.72 },
  { key: 'full-about', css: 809, bright: 0.72 },
  { key: 'full-contact', css: 1032, bright: 1.0 },
  { key: 'endcard', css: 844, bright: 0.84 },
];
{ let a = 0; for (const tl of TILES) { tl.c0 = a; tl.len = tl.css * KPX; a += tl.len; } }
const C_END = TILES.at(-1).c0 + TILES.at(-1).len;
const C_ECARD = TILES.at(-1).c0 + TILES.at(-1).len / 2;
const PIVOT = new THREE.Vector3(PHONE.x, PHONE.y - PHONE_H / 2, PHONE.z);
const S0 = FOCUS.y - PIVOT.y; // the Focus poster's height on the screen
const camS = spline([[11.0, S0 - 0.6], [11.6, S0], [12.2, S0 + 0.85], [12.9, S0 + 2.1], [13.6, S0 + 4.8], [14.4, S0 + 9.8], [15.2, S0 + 16.8], [16.0, S0 + 24.3], [16.7, S0 + 29.3], [17.4, S0 + 31.8], [18.0, S0 + 32.5], [18.3, S0 + 32.7], [18.9, S0 + 32.7], [19.5, S0 + 32.7]]);
const S_END = camS(T_SWAP);
const SCROLL_TOTAL = C_ECARD - S_END;
const scrollAt = (t) => SCROLL_TOTAL * s5(12.4, 17.75, t);
const tipAt = (t) => s5(12.5, 13.9, t);
const slopeAt = (s) => THREE.MathUtils.degToRad(4 + 27 * sstep(0, 13, s)) * (1 - sstep(S_END - 15, S_END - 6, s));
const RN = 420, RDS = C_END / RN;
const frameCache = new Map();
function ribbonFrame(t) { // node positions (y,z) and angles along s
  const key = t.toFixed(5); if (frameCache.has(key)) return frameCache.get(key);
  const m = tipAt(t), y = new Float64Array(RN + 1), z = new Float64Array(RN + 1), a = new Float64Array(RN + 1);
  y[0] = PIVOT.y; z[0] = PIVOT.z;
  for (let i = 0; i <= RN; i++) {
    a[i] = lerp(Math.PI / 2, slopeAt(i * RDS), m);
    if (i < RN) { const am = lerp(Math.PI / 2, slopeAt((i + 0.5) * RDS), m); y[i + 1] = y[i] + Math.sin(am) * RDS; z[i + 1] = z[i] - Math.cos(am) * RDS; }
  }
  const f = { y, z, a }; frameCache.set(key, f); if (frameCache.size > 64) frameCache.delete(frameCache.keys().next().value);
  return f;
}
function ribbonAt(f, s) {
  const u = clamp(s / RDS, 0, RN - 1e-6), i = Math.floor(u), k = u - i;
  const y = lerp(f.y[i], f.y[i + 1], k), z = lerp(f.z[i], f.z[i + 1], k), a = lerp(f.a[i], f.a[i + 1], k);
  return { P: new THREE.Vector3(PIVOT.x, y, z), d: new THREE.Vector3(0, Math.sin(a), -Math.cos(a)), n: new THREE.Vector3(0, Math.cos(a), Math.sin(a)) };
}
const H_FILL = 0.985 * PHONE_W / (2 * Math.tan(THREE.MathUtils.degToRad(33)) * (W / H)); // card exactly as wide as the frame
const camH = spline([[11.0, 5.6], [11.6, 3.05], [12.0, 2.8], [12.6, 5.6], [13.15, 8.0], [13.8, 4.9], [14.4, 3.3], [16.2, 3.2], [17.0, 5.9], [17.35, 8.6], [17.8, 8.25], [T_SWAP, H_FILL], [19.5, H_FILL - 0.33]]);
const camBs = spline([[11.0, 0], [12.85, 0], [13.95, 0.98], [16.25, 0.98], [17.35, 0.0], [17.9, 0], [19.5, 0]]);
const camB = (t) => (t > 17.35 ? 0 : Math.max(0, camBs(t))); // 0 = facing the page, 1 = looking along it
const swayPh = (t) => 2 * Math.PI * (t - 13.5) / 3.1;
const swayEnv = (t) => sstep(13.2, 14.2, t) * (1 - sstep(15.8, 16.9, t));
function ribbonCam(t) {
  const f = ribbonFrame(t), r = ribbonAt(f, camS(t)), h = camH(t), b = camB(t);
  const x = lerp(FOCUS.x - PHONE.x, 0, s5(11.6, 12.9, t)) + 1.05 * Math.sin(swayPh(t)) * swayEnv(t);
  const p = r.P.clone().addScaledVector(r.n, h); p.x += x;
  const fwd = r.n.clone().multiplyScalar(-Math.cos(b)).addScaledVector(r.d, Math.sin(b));
  const up = r.d.clone().multiplyScalar(Math.cos(b)).addScaledVector(r.n, Math.sin(b));
  return { p, q: p.clone().addScaledVector(fwd, 10), up, roll: 0.085 * Math.sin(swayPh(t)) * swayEnv(t) };
}
// Slalom bank: lateral acceleration, smoothed over ~1 s so the whole slalom is one soft wave.
function rollRaw(t) { const e = 0.06; const acc = (pathCam(t + e).p.x - 2 * pathCam(t).p.x + pathCam(t - e).p.x) / (e * e); return -acc * 0.0062; }
function pathRoll(t) {
  let s = 0, w = 0;
  for (let k = -10; k <= 10; k++) { const dt = k * 0.12, g = Math.exp(-((dt / 0.8) ** 2)); s += g * rollRaw(t + dt); w += g; }
  const wave = 0.1 * Math.sin(2 * Math.PI * (t - 4.3) / 4.2) * sstep(3.8, 4.8, t) * (1 - sstep(9.6, 10.8, t)); // one slow sway
  return wave + 0.05 * Math.tanh((s / w) / 0.12);
}
function pathCamSmooth(t) { // average the look direction over ~0.5 s: no whip-pans in the slalom
  const a = pathCam(t), dir = new THREE.Vector3(); let w = 0;
  for (let k = -6; k <= 6; k++) { const dt = k * 0.07, g = Math.exp(-((dt / 0.32) ** 2)), c = pathCam(t + dt); dir.addScaledVector(c.q.clone().sub(c.p).normalize(), g); w += g; }
  dir.normalize(); return { p: a.p, q: a.p.clone().addScaledVector(dir, 10) };
}
function cameraAt(t) {
  const w = s5(11.25, 11.95, t);
  const a = pathCamSmooth(t), b = ribbonCam(t);
  const p = a.p.clone().lerp(b.p, w), q = a.q.clone().lerp(b.q, w);
  const up = new THREE.Vector3(0, 1, 0).lerp(b.up, w).normalize();
  let roll = pathRoll(t) * (1 - w) + b.roll * w;
  const wob = (0.006 * Math.sin(t * 1.7 + 0.3) + 0.004 * Math.sin(t * 3.1 + 1.1)) * (1 - 0.6 * w) * (1 - sstep(16.9, 17.8, t));
  q.x += wob * 6;
  return { p, q, up, roll: roll + wob };
}
export const debug = { ribbonCam, ribbonAt, ribbonFrame, camS, camH, scrollAt, C_ECARD, H_FILL, rollRaw, pathRoll, pathCam, CARDS, PHONE, Zt, cameraAt, Z_RIDGE, S_END, SCROLL_TOTAL, C_END, TILES };

// ───────────────────────── terrain
function heightAt(x, z) {
  const d = x - pathX(z), ad = Math.abs(d);
  let h = 0.18 * (fbm(x * 0.35, z * 0.35) - 0.5);
  const wall = sstep(5.5, 30, ad);
  h += Math.pow(wall, 1.6) * (22 + 20 * fbm(x * 0.028 + 4, z * 0.028)) + wall * 4.5 * ridged(x * 0.1, z * 0.1);
  const r = Math.exp(-(((z - Z_RIDGE) / 8.5) ** 2));
  h += r * (8.2 - 3.6 * Math.exp(-((d / 5.5) ** 2))) * (0.85 + 0.3 * fbm(x * 0.2, z * 0.2));
  return h;
}

const VERT_PTS = /* glsl */`
precision highp float;
attribute vec3 position; attribute vec4 aData; // seed, kind, side, size
uniform mat4 modelViewMatrix, projectionMatrix; uniform vec3 uCam; uniform float uTime, uPx, uFocusDist;
uniform vec4 uL[8]; uniform vec3 uLC[8]; uniform vec4 uShadow[6];
varying vec3 vCol; varying float vA; varying float vSoft;
void main(){
  vec3 p = position; float seed=aData.x, kind=aData.y, side=aData.z;
  if(kind>1.5){ // dust: slow drift
    p.y += sin(uTime*0.6+seed*40.)*0.25; p.x += sin(uTime*0.4+seed*90.)*0.3;
  }
  vec4 mv = modelViewMatrix*vec4(p,1.); float dist = -mv.z;
  gl_Position = projectionMatrix*mv;
  float world = kind>1.5 ? 0.035 : (kind>0.5 ? 0.026 : 0.04*aData.w);
  float sz = world*uPx/max(dist,0.05);
  // bokeh: grow + dim the closest points
  float coc = clamp((uFocusDist*0.32 - dist)/(uFocusDist*0.32),0.,1.);
  float big = 1. + coc*coc*9.;
  sz *= big; vSoft = coc;
  gl_PointSize = clamp(sz, 1.0, 90.);
  float cover = (world*uPx/max(dist,0.05))/max(gl_PointSize,1.);
  vec3 paper = vec3(0.70,0.66,0.59);
  vec3 cyan = vec3(0.0,0.67,0.82), orange=vec3(1.0,0.26,0.07);
  vec3 col = paper*(0.75+0.5*fract(seed*13.7));
  float alt = clamp(p.y/26.,0.,1.); col *= 0.8+0.7*alt; col = mix(col, col*vec3(0.85,0.95,1.1), alt);
  if(kind>0.5 && kind<1.5){ col = side< -0.5 ? vec3(0.10,0.65,0.77) : (side>0.5 ? vec3(0.91,0.29,0.13) : paper*0.9); }
  // reactive glints close to the drone (the site's pointer reaction, driven by the camera)
  float near = exp(-dist*0.16)*step(0.82,fract(seed*71.3));
  col = mix(col, mix(cyan,orange,step(0.,side)), near*0.85);
  if(kind>1.5) col = mix(paper, mix(cyan,orange,fract(seed*3.1)), 0.35)*0.9;
  // light from cards & screens
  vec3 light=vec3(0.);
  for(int i=0;i<8;i++){ vec3 d=p-uL[i].xyz; float d2=dot(d,d); light += uLC[i]*uL[i].w/(1.+d2*0.35); }
  col += light*1.6;
  // soft shadows under floating cards
  float sh=1.;
  for(int i=0;i<6;i++){ vec4 s=uShadow[i]; vec2 q=(p.xz-s.xy)/vec2(s.z,0.9+s.z*0.2); sh*= 1.-s.w*exp(-dot(q,q)*1.6); }
  col *= sh;
  float fog = exp(-dist*0.0115) * (kind>1.5?0.8:1.0);
  float horizon = smoothstep(220.,40.,dist);
  vA = fog*horizon*cover*cover*(kind>0.5&&kind<1.5 ? (abs(side)<0.5?0.16:0.34) : 0.62)*(1.-coc*0.55);
  vCol = col;
}`;
const FRAG_PTS = /* glsl */`
precision highp float; varying vec3 vCol; varying float vA; varying float vSoft;
void main(){ vec2 c=gl_PointCoord*2.-1.; float r=dot(c,c); if(r>1.) discard;
  float a = vSoft>0.02 ? smoothstep(1.,0.55,r)*(0.6+0.4*smoothstep(0.5,0.95,r)) : smoothstep(1.,0.15,r);
  gl_FragColor=vec4(vCol*vA*a,1.); }`;

function buildPoints(scene, uniforms) {
  const r = rng(1907);
  const zFar = FOCUS.z - 150, zNear = Z0 + 25;
  const NT = POINTS, NL = 42000, ND = 70000, N = NT + NL + ND;
  const pos = new Float32Array(N * 3), dat = new Float32Array(N * 4);
  let k = 0;
  for (let i = 0; i < NT; i++, k++) {
    const z = lerp(zNear, zFar, r());
    const sgn = r() < 0.5 ? -1 : 1;
    const d = sgn * (r() < 0.3 ? Math.pow(r(), 1.3) * 12 : 5 + Math.pow(r(), 1.1) * 85);
    const x = pathX(z) + d;
    pos.set([x, heightAt(x, z) + (r() - 0.5) * 0.06, z], k * 3);
    dat.set([r(), 0, Math.sign(d), 0.7 + r() * 0.8], k * 4);
  }
  // the three road lines: cyan / paper / orange
  for (let i = 0; i < NL; i++, k++) {
    const l = i % 3, z = lerp(Z_RIDGE + 6, zFar + 40, r());
    const x = pathX(z) + (l - 1) * 0.85 + (r() - 0.5) * 0.02;
    pos.set([x, heightAt(x, z) + 0.03, z], k * 3);
    dat.set([r(), 1, l - 1, 1], k * 4);
  }
  // dust in the air
  for (let i = 0; i < ND; i++, k++) {
    const z = lerp(zNear, FOCUS.z - 30, r());
    const x = pathX(z) + (r() - 0.5) * 22;
    pos.set([x, heightAt(x, z) + 0.3 + Math.pow(r(), 1.4) * 12, z], k * 3);
    dat.set([r(), 2, 0, 1], k * 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aData', new THREE.BufferAttribute(dat, 4));
  const m = new THREE.RawShaderMaterial({ vertexShader: VERT_PTS, fragmentShader: FRAG_PTS, uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 2;
  scene.add(pts);
}

// ───────────────────────── screens (cards, phone, pages)
const VERT_SCR = `precision highp float; attribute vec3 position; attribute vec2 uv; uniform mat4 modelViewMatrix, projectionMatrix; varying vec2 vUv; varying float vD;
void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`;
const FRAG_SCR = `precision highp float; varying vec2 vUv; varying float vD;
uniform sampler2D uMap; uniform vec4 uCrop; uniform float uOpacity, uRadius, uAspect, uBorder, uSat, uBright, uMode;
uniform vec4 uHole; uniform float uReveal; uniform vec4 uInset; uniform sampler2D uInsetMap; uniform float uInsetOn;
float sdBox(vec2 p, vec2 b){ vec2 d=abs(p)-b; return length(max(d,0.))+min(max(d.x,d.y),0.); }
void main(){
  vec2 uv=vUv; vec2 p=(uv-0.5)*vec2(uAspect,1.);
  float rr=uRadius; float sd=sdBox(p, vec2(uAspect*0.5-rr,0.5-rr))-rr;
  float aa=0.0016; float mask=1.-smoothstep(-aa,aa,sd);
  vec2 tuv = uCrop.xy + uv*uCrop.zw;
  vec3 col=texture2D(uMap,tuv).rgb;
  if(uInsetOn>0.5){ vec2 iu=(uv-uInset.xy)/uInset.zw; if(iu.x>0.&&iu.x<1.&&iu.y>0.&&iu.y<1.){ col=texture2D(uInsetMap, iu).rgb; } }
  float l=dot(col,vec3(0.299,0.587,0.114)); col=mix(vec3(l),col,uSat)*uBright;
  // thin paper border like the site's journey cards
  float edge = 1.-smoothstep(0.,aa*1.5+uBorder, abs(sd+uBorder*0.5));
  col = mix(col, vec3(0.95,0.93,0.9), edge*0.45);
  float a = mask*uOpacity;
  if(uMode>0.5){ // phone reveal: grows out of the poster rectangle
    vec2 c=(uHole.xy+uHole.zw*0.5); vec2 hp=(uv-c)*vec2(uAspect,1.); vec2 hb=uHole.zw*0.5*vec2(uAspect,1.);
    float hd=sdBox(hp,hb);
    float front = uReveal*1.25;
    float rv = 1.-smoothstep(front-0.035, front, hd);
    float inHole = step(hd,0.);
    float line = exp(-pow((hd-front)/0.006,2.))*step(0.001,uReveal)*(1.-step(1.2,uReveal*1.25));
    a *= max(rv, inHole*clamp(uReveal*6.,0.,1.));
    col += vec3(1.0,0.75,0.55)*line*1.6; a = max(a, line*mask*0.9);
  }
  if(a<0.002) discard;
  gl_FragColor=vec4(col*a,a);
}`;
function screenMesh(w, h, opts = {}) {
  const u = {
    uMap: { value: opts.map || null }, uCrop: { value: new THREE.Vector4(0, 0, 1, 1) }, uOpacity: { value: 1 },
    uRadius: { value: opts.radius ?? 0.004 }, uAspect: { value: w / h }, uBorder: { value: opts.border ?? 0.004 },
    uSat: { value: opts.sat ?? 0.9 }, uBright: { value: opts.bright ?? 1 }, uMode: { value: opts.mode || 0 },
    uHole: { value: new THREE.Vector4(0, 0, 0, 0) }, uReveal: { value: 0 },
    uInset: { value: new THREE.Vector4(0, 0, 0, 0) }, uInsetMap: { value: null }, uInsetOn: { value: 0 },
  };
  const m = new THREE.RawShaderMaterial({ vertexShader: VERT_SCR, fragmentShader: FRAG_SCR, uniforms: u, transparent: true, depthWrite: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  mesh.renderOrder = 1;
  return mesh;
}

// ───────────────────────── assets
const imgCache = new Map();
function loadImg(src) {
  if (!imgCache.has(src)) imgCache.set(src, new Promise((res, rej) => { const i = new Image(); i.onload = () => i.decode().then(() => res(i), () => res(i)); i.onerror = rej; i.src = src; }));
  return imgCache.get(src);
}
const clipSrc = (name, i) => `assets/clips/${name}/${String(clamp(i, 1, name === 'showreel' ? 120 : 90)).padStart(3, '0')}.jpg`;
function tex(img) { const t = new THREE.Texture(img); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t; }
const avgCanvas = document.createElement('canvas'); avgCanvas.width = avgCanvas.height = 4;
const avgCtx = avgCanvas.getContext('2d', { willReadFrequently: true });
function avgColor(img) { avgCtx.drawImage(img, 0, 0, 4, 4); const d = avgCtx.getImageData(0, 0, 4, 4).data; let r = 0, g = 0, b = 0; for (let i = 0; i < 64; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; } return new THREE.Color(r / 4080, g / 4080, b / 4080); }

// ───────────────────────── renderer / scene
let renderer, scene, camera, ptsU, rtScene, rtAccum, accumScene, accumMat, finalScene, finalMat, hud, hudCtx, hudTex, orthoCam, bgMesh;
const cardMeshes = [];
let phone, ribbon, ribbonU, endCanvas, endCtx, endTex;


export async function init() {
  const canvas = document.getElementById('c');
  canvas.width = W; canvas.height = H;
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(66, W / H, 0.05, 600);

  ptsU = {
    uCam: { value: new THREE.Vector3() }, uTime: { value: 0 }, uPx: { value: H / (2 * Math.tan(THREE.MathUtils.degToRad(66 / 2))) }, uFocusDist: { value: 9 },
    uL: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uLC: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) },
    uShadow: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) },
  };
  buildPoints(scene, ptsU);

  // sky / horizon background
  bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.RawShaderMaterial({
    vertexShader: `precision highp float; attribute vec3 position; varying vec2 vP; void main(){ vP=position.xy; gl_Position=vec4(position.xy,0.9999,1.); }`,
    fragmentShader: `precision highp float; varying vec2 vP; uniform float uPitch;
      void main(){ float y=vP.y*0.5+0.5+uPitch; vec3 top=vec3(0.018,0.026,0.032), hor=vec3(0.05,0.055,0.06);
      vec3 c=mix(hor,top,smoothstep(0.35,1.0,y));
      c += vec3(0.07,0.035,0.02)*exp(-pow((y-0.42)/0.10,2.))*0.9;
      c += vec3(0.0,0.05,0.07)*exp(-pow((vP.x-0.35)/0.6,2.)-pow((y-0.5)/0.16,2.))*0.7;
      gl_FragColor=vec4(c,1.); }`,
    uniforms: { uPitch: { value: 0 } }, depthWrite: false, depthTest: false }));
  bgMesh.frustumCulled = false; bgMesh.renderOrder = -1; scene.add(bgMesh);

  // cards
  for (const c of CARDS) {
    const first = await loadImg(c.clip ? clipSrc(c.clip, 1) : `assets/img/${c.img}.jpg`);
    const m = screenMesh(c.w, c.h, { map: tex(first), radius: 0.0, border: 0.006, sat: 0.92 });
    m.position.set(c.x, c.y, c.z);
    if (c.side) m.rotation.y = -c.side * 0.12; // turned slightly toward the road
    scene.add(m); cardMeshes.push(m); c.mesh = m; c.col = avgColor(first);
  }
  // phone (the live site)
  const phoneImg = await loadImg('assets/site/journey-frame.jpg');
  phone = screenMesh(PHONE.w, PHONE.h, { map: tex(phoneImg), radius: 0.055, border: 0.0065, sat: 1, mode: 1 });
  phone.material.uniforms.uHole.value.set(PR.u0, 1 - PR.v1, PR.u1 - PR.u0, PR.v1 - PR.v0);
  phone.position.set(PHONE.x, PHONE.y, PHONE.z); scene.add(phone);
  // the road: the whole mobile page as one ribbon
  endCanvas = document.createElement('canvas'); endCanvas.width = 780; endCanvas.height = 1688; endCtx = endCanvas.getContext('2d');
  endTex = new THREE.CanvasTexture(endCanvas); endTex.colorSpace = THREE.NoColorSpace; endTex.anisotropy = 8;
  const tiles = [];
  for (const tl of TILES) tiles.push(tl.key === 'endcard' ? endTex : tex(await loadImg(`assets/site/${tl.key}.jpg`)));
  ribbonU = {
    uT0: { value: tiles[0] }, uT1: { value: tiles[1] }, uT2: { value: tiles[2] }, uT3: { value: tiles[3] }, uT4: { value: tiles[4] },
    uC: { value: [...TILES.map((t) => t.c0), C_END] }, uB: { value: TILES.map((t) => t.bright) },
    uScroll: { value: 0 }, uVis: { value: PHONE.h }, uW: { value: PHONE.w }, uR: { value: 0.055 * PHONE.h }, uCend: { value: C_END },
  };
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array((RN + 1) * 2 * 3), sx = new Float32Array((RN + 1) * 2 * 2), idx = [];
  for (let k = 0; k <= RN; k++) { sx.set([k * RDS, -0.5, k * RDS, 0.5], k * 4); if (k < RN) { const a = k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aSX', new THREE.BufferAttribute(sx, 2)); g.setIndex(idx);
  ribbon = new THREE.Mesh(g, new THREE.RawShaderMaterial({ uniforms: ribbonU, transparent: true, depthWrite: true, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `precision highp float; attribute vec3 position; attribute vec2 aSX; uniform mat4 modelViewMatrix, projectionMatrix; varying vec2 vSX;
      void main(){ vSX=aSX; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `precision highp float; varying vec2 vSX;
      uniform sampler2D uT0,uT1,uT2,uT3,uT4; uniform float uC[6]; uniform float uB[5]; uniform float uScroll,uVis,uW,uR,uCend;
      void main(){
        float s=vSX.x, c=s+uScroll, u=vSX.y+0.5;
        float top=min(uVis, uCend-uScroll); if(s>top) discard;
        vec3 col; float b;
        if(c<uC[1]){ col=texture2D(uT0,vec2(u,(c-uC[0])/(uC[1]-uC[0]))).rgb; b=uB[0]; }
        else if(c<uC[2]){ col=texture2D(uT1,vec2(u,(c-uC[1])/(uC[2]-uC[1]))).rgb; b=uB[1]; }
        else if(c<uC[3]){ col=texture2D(uT2,vec2(u,(c-uC[2])/(uC[3]-uC[2]))).rgb; b=uB[2]; }
        else if(c<uC[4]){ col=texture2D(uT3,vec2(u,(c-uC[3])/(uC[4]-uC[3]))).rgb; b=uB[3]; }
        else { col=texture2D(uT4,vec2(u,(c-uC[4])/(uC[5]-uC[4]))).rgb; b=uB[4]; }
        col*=b;
        // rounded screen corners at both visible ends, paper hairline on the long edges
        float px=(u-0.5)*uW; float dx=abs(px)-(uW*0.5-uR);
        float dyT=s-(top-uR), dyB=uR-s; float dy=max(dyT,dyB);
        float sd = (dx>0. && dy>0.) ? length(vec2(dx,dy))-uR : max(abs(px)-uW*0.5, max(s-top, -s));
        float a=1.-smoothstep(-0.012,0.012,sd);
        float edge=exp(-pow((sd+0.016)/0.012,2.));
        col=mix(col, vec3(0.95,0.93,0.9), edge*0.75);
        if(a<0.002) discard;
        gl_FragColor=vec4(col*a,a);
      }` }));
  ribbon.frustumCulled = false; ribbon.renderOrder = 1; ribbon.visible = false; scene.add(ribbon);

  // render targets
  const rtOpt = { type: THREE.HalfFloatType, depthBuffer: true, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  rtScene = new THREE.WebGLRenderTarget(W, H, rtOpt);
  rtAccum = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  accumMat = new THREE.RawShaderMaterial({
    vertexShader: `precision highp float; attribute vec3 position; varying vec2 vUv; void main(){ vUv=position.xy*0.5+0.5; gl_Position=vec4(position.xy,0.,1.);} `,
    fragmentShader: `precision highp float; varying vec2 vUv; uniform sampler2D uTex; uniform float uW; void main(){ gl_FragColor=vec4(texture2D(uTex,vUv).rgb*uW,1.);} `,
    uniforms: { uTex: { value: rtScene.texture }, uW: { value: 1 } }, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, transparent: true });
  accumScene = new THREE.Scene(); accumScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), accumMat));

  hud = document.createElement('canvas'); hud.width = W; hud.height = H; hudCtx = hud.getContext('2d');
  hudTex = new THREE.CanvasTexture(hud); hudTex.colorSpace = THREE.NoColorSpace; hudTex.minFilter = THREE.LinearFilter; hudTex.generateMipmaps = false;
  finalMat = new THREE.RawShaderMaterial({
    vertexShader: `precision highp float; attribute vec3 position; varying vec2 vUv; void main(){ vUv=position.xy*0.5+0.5; gl_Position=vec4(position.xy,0.,1.);} `,
    fragmentShader: `precision highp float; varying vec2 vUv; uniform sampler2D uTex, uHud; uniform float uFrame, uFlash;
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){
        vec2 uv=vUv; vec2 c=uv-0.5; float r=length(c*vec2(0.5625,1.));
        // gentle chromatic halo toward the edges
        vec2 off=c*0.0042*r*2.;
        vec3 col=vec3(texture2D(uTex,uv+off).r, texture2D(uTex,uv).g, texture2D(uTex,uv-off).b);
        // halation / bloom from the mip chain
        vec3 b = texture2D(uTex,uv,3.).rgb*0.35 + texture2D(uTex,uv,5.).rgb*0.45 + texture2D(uTex,uv,7.).rgb*0.55;
        col += max(b-0.10,0.)*vec3(1.0,0.82,0.70)*0.5;
        col = col/(1.+col*0.18); // soft shoulder
        col *= mix(1.0, 0.55, smoothstep(0.32,0.95,r)); // vignette
        vec4 hd=texture2D(uHud, uv);
        col = col*(1.-hd.a)+hd.rgb*hd.a;
        col += uFlash;
        float g = h(uv*vec2(1080.,1920.)+fract(uFrame*0.6180339)*vec2(311.,173.)) - 0.5;
        float g2 = h(floor(uv*vec2(540.,960.))+fract(uFrame*0.37)*vec2(91.,57.)) - 0.5;
        col += (g*0.045+g2*0.03)*(0.55+0.45*(1.-dot(col,vec3(0.33))));
        gl_FragColor=vec4(clamp(col,0.,1.),1.);
      }`,
    uniforms: { uTex: { value: rtAccum.texture }, uHud: { value: hudTex }, uFrame: { value: 0 }, uFlash: { value: 0 } }, depthTest: false, depthWrite: false });
  finalScene = new THREE.Scene(); finalScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), finalMat));

  const ff = [['Switzer', 'switzer-800.woff2', '800'], ['Switzer', 'switzer-700.woff2', '700'], ['Switzer', 'switzer-500.woff2', '500'],
    ['Newsreader', 'newsreader-italic-latin.woff2', '400', 'italic'], ['Plex', 'plexmono-500.woff2', '500']];
  for (const [fam, file, weight, style] of ff) { const f = new FontFace(fam, `url(assets/fonts/${file})`, { weight, style: style || 'normal' }); await f.load(); document.fonts.add(f); }
  // the ext subsets carry İ and other Turkish letters
  for (const [fam, file, weight, style] of [['Plex', 'plexmono-500-ext.woff2', '500'], ['Newsreader', 'newsreader-italic-latin-ext.woff2', '400', 'italic']]) { const f = new FontFace(fam, `url(assets/fonts/${file})`, { weight, style: style || 'normal', unicodeRange: 'U+0100-024F' }); await f.load(); document.fonts.add(f); }
  return { FRAMES, W, H, FPS };
}

// ───────────────────────── per-frame state
async function prepare(t) {
  const lights = ptsU.uL.value, lcols = ptsU.uLC.value, shadows = ptsU.uShadow.value;
  for (let i = 0; i < CARDS.length; i++) {
    const c = CARDS[i], m = c.mesh;
    let img;
    if (c.clip) { const fi = Math.round((t - (c.tp - 2.6)) * 30) + 1; img = await loadImg(clipSrc(c.clip, fi)); m.material.uniforms.uMap.value.image = img; m.material.uniforms.uMap.value.needsUpdate = true; c.col = avgColor(img); }
    else if (c.key === 'dance') { // slow push-in on the still
      const k = clamp((t - (c.tp - 2.6)) / 3); const s = 1 - 0.08 * k; m.material.uniforms.uCrop.value.set((1 - s) * 0.55, (1 - s) * 0.4, s, s);
    }
    const vis = c.side ? sstep(c.tp - 3.6, c.tp - 2.2, t) : sstep(8.0, 9.6, t) * (1 - sstep(11.7, 11.95, t));
    m.material.uniforms.uOpacity.value = vis;
    m.visible = vis > 0.001;
    lights[i].set(c.x, c.y, c.z + 0.3, vis * (c.side ? 1.0 : 1.6));
    lcols[i].set(c.col.r, c.col.g, c.col.b);
    shadows[i].set(c.x, c.z, c.w * 0.55, c.side ? 0.55 * vis : 0.0);
  }
  // phone reveal → road
  const rev = clamp((t - 11.55) / 0.85);
  phone.material.uniforms.uReveal.value = easeOut(rev, 2.2);
  phone.visible = t > 11.4 && t < 12.42;
  ribbon.visible = t >= 12.38;
  const cs = camS(t), rf = ribbonAt(ribbonFrame(t), cs);
  lights[6].set(PIVOT.x, rf.P.y + rf.n.y * 0.8, rf.P.z + rf.n.z * 0.8, 1.5 * sstep(11.6, 12.4, t)); lcols[6].set(0.55, 0.5, 0.47);
  const re = ribbonAt(ribbonFrame(t), clamp(C_ECARD - scrollAt(t), 0, C_END));
  lights[7].set(PIVOT.x, re.P.y + 1.2, re.P.z, 1.1 * sstep(14.5, 16.5, t)); lcols[7].set(0.62, 0.6, 0.56);
  drawEndCard(t); endTex.needsUpdate = true;
}
function updateRibbon(t) {
  const f = ribbonFrame(t), pos = ribbon.geometry.attributes.position.array, hw = PHONE.w / 2;
  for (let k = 0; k <= RN; k++) { const o = k * 6; pos[o] = PIVOT.x - hw; pos[o + 1] = f.y[k]; pos[o + 2] = f.z[k]; pos[o + 3] = PIVOT.x + hw; pos[o + 4] = f.y[k]; pos[o + 5] = f.z[k]; }
  ribbon.geometry.attributes.position.needsUpdate = true;
  ribbonU.uScroll.value = scrollAt(t);
  ribbonU.uVis.value = lerp(PHONE.h, C_END, s5(12.45, 13.5, t));
}
function placeCamera(t, jx = 0, jy = 0) {
  const { p, q, up, roll } = cameraAt(t);
  if (ribbon.visible) updateRibbon(t);
  camera.position.copy(p);
  camera.up.copy(up);
  camera.lookAt(q);
  // tilt the up vector in camera space for roll
  camera.rotateZ(roll);
  camera.setViewOffset(W, H, jx, jy, W, H);
  camera.updateMatrixWorld();
  ptsU.uCam.value.copy(p); ptsU.uTime.value = t;
  const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
  bgMesh.material.uniforms.uPitch.value = -dir.y * 0.9;
  ptsU.uFocusDist.value = 9;
}

// ───────────────────────── HUD (motion graphics)
const PAD = 64, INK = '#f1eee8', MUTED = 'rgba(175,179,177,0.95)';
function txt(ctx, s, x, y, font, color, align = 'left', track = 0) { ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.letterSpacing = track + 'px'; ctx.fillText(s, x, y); }
function logo(ctx, x, y, hgt, color, dot = '#871101') { // akv mark (src/brand.js)
  const p = new Path2D('M301 719L408 499L509 705V374H554V597L646 499H731L792 624L851 499H899L791 721L691 516L610 602L707 719H649L554 603V719H468L408 597L349 719Z');
  ctx.save(); const s = hgt / 433; ctx.translate(x, y); ctx.scale(s, s); ctx.translate(-300, -290); ctx.fillStyle = color; ctx.fill(p); ctx.beginPath(); ctx.arc(869, 331, 39, 0, Math.PI * 2); ctx.fillStyle = dot; ctx.fill(); ctx.restore();
}
// masked line reveal: k in [0,1] in, o in [0,1] out
function maskedLine(ctx, draw, x, y, w, h, k, o) {
  if (k <= 0 || o >= 1) return;
  ctx.save(); ctx.beginPath(); ctx.rect(x - 20, y - h, w + 40, h * 1.28); ctx.clip();
  const dy = (1 - easeOut(k, 3.2)) * h * 1.05 - easeIn(o, 2.4) * h * 1.1;
  ctx.globalAlpha = clamp(k * 2.5) * (1 - o);
  ctx.translate(0, dy); draw(); ctx.restore();
}
function drawHud(t) {
  const ctx = hudCtx; ctx.clearRect(0, 0, W, H);
  // chrome (site's journey chrome)
  const chrome = sstep(0.05, 0.5, t) * (1 - sstep(16.2, 16.7, t));
  if (chrome > 0) {
    ctx.globalAlpha = chrome;
    txt(ctx, 'ARDA KURUCU', PAD, 118, '800 34px Switzer', INK, 'left', -1.2);
    ctx.fillStyle = 'rgba(241,238,232,0.35)'; ctx.fillRect(PAD + 236, 90, 2, 34);
    logo(ctx, PAD + 256, 89, 33, INK, '#c4382b');
    let idx = 0; for (const c of CARDS) if (t > (c.side ? c.tp - 0.95 : 9.9)) idx++;
    const label = t < 12.2 ? `${String(Math.max(idx, 0)).padStart(2, '0')} / 06` : 'LIVE';
    txt(ctx, label, W - PAD, 116, '500 24px Plex', MUTED, 'right', 2.5);
    txt(ctx, t < 12.2 ? 'SCROLL TO TRAVEL' : 'ARDAKURUCU.COM', PAD, 168, '500 20px Plex', MUTED, 'left', 2.5);
    txt(ctx, 'LIVE TERRAIN', W - PAD, 168, '500 20px Plex', 'rgba(226,168,75,0.95)', 'right', 2.5);
    // progress line
    ctx.fillStyle = 'rgba(241,238,232,0.22)'; ctx.fillRect(PAD, H - 92, W - 2 * PAD, 2);
    ctx.fillStyle = INK; ctx.fillRect(PAD, H - 92, (W - 2 * PAD) * clamp(t / 16.4), 2);
    ctx.globalAlpha = 1;
  }
  // hook: NOW live.
  { const k1 = clamp((t - 0.12) / 0.55), k2 = clamp((t - 0.3) / 0.55), o = clamp((t - 1.55) / 0.35);
    maskedLine(ctx, () => txt(ctx, 'NOW', PAD - 8, 900, '800 330px Switzer', INK, 'left', -15), PAD, 900, 900, 260, k1, o);
    maskedLine(ctx, () => { txt(ctx, 'live.', 300, 1150, 'italic 400 300px Newsreader', INK, 'left', -4); }, 260, 1150, 760, 250, k2, o);
    maskedLine(ctx, () => { ctx.fillStyle = '#c4382b'; ctx.beginPath(); ctx.arc(PAD + 12, 620, 12, 0, 7); ctx.fill();
      txt(ctx, 'NEW WEBSITE', PAD + 40, 629, '500 26px Plex', INK, 'left', 3.5); }, PAD, 629, 500, 40, k1, o); }
  // crest: SELECTED work.
  { const k1 = clamp((t - 2.25) / 0.5), k2 = clamp((t - 2.42) / 0.5), o = clamp((t - 3.55) / 0.35);
    maskedLine(ctx, () => txt(ctx, '01 / THE WORK', PAD, 640, '500 24px Plex', MUTED, 'left', 3), PAD, 640, 400, 40, k1, o);
    maskedLine(ctx, () => txt(ctx, 'SELECTED', PAD - 6, 820, '800 196px Switzer', INK, 'left', -8), PAD, 820, 960, 170, k1, o);
    maskedLine(ctx, () => txt(ctx, 'work.', PAD + 300, 990, 'italic 400 200px Newsreader', INK, 'left', -3), PAD + 280, 990, 640, 170, k2, o); }
  // card captions
  for (const c of CARDS) {
    const T0 = { vasiyet: 0.92, prewedding: 0.86, society: 0.66, lubemak: 0.62, dance: 0.5 }, T1 = { vasiyet: 0.2, prewedding: 0.4, society: 0.36, lubemak: 0.38, dance: 0.0 };
    const t0 = c.side ? c.tp - T0[c.key] : 9.9, t1 = c.side ? c.tp - T1[c.key] : 11.2;
    const k = clamp((t - t0) / 0.32), o = clamp((t - t1) / 0.26);
    if (k <= 0 || o >= 1) continue;
    const right = c.side === -1; // caption opposite the card
    const x = right ? W - PAD : PAD, al = right ? 'right' : 'left';
    const lines = c.side ? [c.title] : ['GENERATIVE', 'POSTERS'];
    ctx.font = '800 100px Switzer'; ctx.letterSpacing = '-4px';
    const mw = Math.max(...lines.map((l) => ctx.measureText(l).width));
    const size = Math.min(132, Math.floor(100 * (W - 2 * PAD) / mw));
    const yb = c.side ? (CARDS.indexOf(c) % 2 ? 1330 : 1560) : 1490;
    maskedLine(ctx, () => txt(ctx, c.eyebrow, x, yb - (lines.length) * size * 0.9 - 26, '500 24px Plex', MUTED, al, 3), right ? x - 600 : x, yb - lines.length * size * 0.9 - 26, 600, 40, k, o);
    lines.forEach((ln, i) => maskedLine(ctx, () => txt(ctx, ln, x, yb - (lines.length - 1 - i) * size * 0.88, `800 ${size}px Switzer`, INK, al, -size * 0.04), right ? x - 960 : x, yb - (lines.length - 1 - i) * size * 0.88, 960, size * 0.95, clamp(k - i * 0.15), o));
  }
  if (t > T_SWAP - 0.05) { // leave 3D: the flat graphic takes over the frame
    ctx.globalAlpha = s5(T_SWAP - 0.05, T_SWAP + 0.35, t); ctx.drawImage(drawFlatEnd(t), 0, 0); ctx.globalAlpha = 1;
  }
  hudTex.needsUpdate = true;
}


// End card layout on the 1080×1920 grid. Drawn on the last stretch of the road (scaled into the
// 780×1688 phone-screen texture) and, once the card fills the frame, as the flat full-screen graphic.
// At H_FILL the two land on the same pixels, so the hand-off is invisible.
function endLayout(ctx, t) {
  const ink = '#171817', mut = '#656861';
  const a = (d) => clamp((t - 16.3 - d) / 0.45);
  const fin = easeOut(clamp((t - T_SWAP - 0.15) / 0.9), 3); // closing accent once flat
  ctx.fillStyle = '#d2cec5'; ctx.fillRect(PAD, 630, W - 2 * PAD, 2); ctx.fillRect(PAD, H - 300, W - 2 * PAD, 2);
  ctx.fillStyle = ink; ctx.fillRect(PAD, 630, (W - 2 * PAD) * fin, 2);
  maskedLine(ctx, () => { ctx.fillStyle = '#c4382b'; ctx.beginPath(); ctx.arc(PAD + 12, 585, 12 * (1 + 0.35 * Math.sin(Math.PI * fin)), 0, 7); ctx.fill(); txt(ctx, 'NOW LIVE', PAD + 40, 594, '500 28px Plex', ink, 'left', 3.5); }, PAD, 594, 500, 44, Math.max(a(0), sstep(13, 14, t)), 0);
  ctx.font = '800 100px Switzer'; ctx.letterSpacing = '-4.5px'; const fs = Math.floor(100 * (W - 2 * PAD + 6) / ctx.measureText('ARDAKURUCU').width);
  maskedLine(ctx, () => txt(ctx, 'ARDAKURUCU', PAD - 6, 880, `800 ${fs}px Switzer`, ink, 'left', -fs * 0.045), PAD, 880, 960, fs * 0.9, a(0.08), 0);
  maskedLine(ctx, () => txt(ctx, '.com', PAD + 430, 1060, 'italic 400 196px Newsreader', ink, 'left', -3), PAD + 400, 1060, 600, 175, a(0.22), 0);
  maskedLine(ctx, () => txt(ctx, 'Video, photography & generative work —', PAD, 1230, '500 34px Switzer', mut, 'left', -0.3), PAD, 1230, 960, 44, a(0.4), 0);
  maskedLine(ctx, () => txt(ctx, 'come watch it move.', PAD, 1276, '500 34px Switzer', mut, 'left', -0.3), PAD, 1276, 960, 44, a(0.48), 0);
  logo(ctx, PAD, H - 262, 64, ink, '#871101');
  txt(ctx, 'LINK IN BIO ↗', W - PAD, H - 214, '500 26px Plex', ink, 'right', 3);
}
function drawEndCard(t) {
  const ctx = endCtx; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#f1eee8'; ctx.fillRect(0, 0, 780, 1688);
  const k = 780 / 1080; ctx.scale(k, k); ctx.translate(0, 844 / k - H / 2); // card centre = grid centre
  endLayout(ctx, t); ctx.restore();
}
let flatCanvas, flatCtx;
function drawFlatEnd(t) { // full-screen graphic after leaving 3D; a slow push keeps it alive
  if (!flatCanvas) { flatCanvas = document.createElement('canvas'); flatCanvas.width = W; flatCanvas.height = H; flatCtx = flatCanvas.getContext('2d'); }
  const ctx = flatCtx; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#f1eee8'; ctx.fillRect(0, 0, W, H);
  // continue the camera's last motion (descending = slow zoom-in), easing out
  // track the 3D card exactly: same scale (from camera height) and same offset (camera vs card centre)
  const h = camH(t), z = (H_FILL / 0.985) / h;
  const dy = (camS(t) - S_END) * H / (2 * h * Math.tan(THREE.MathUtils.degToRad(33)));
  ctx.translate(W / 2, H / 2 + dy); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2);
  endLayout(ctx, t); ctx.restore();
  return flatCanvas;
}

// ───────────────────────── frame
export async function renderFrame(f, opts = {}) {
  const sub = opts.sub || SUB;
  const t = f / FPS;
  await prepare(t);
  renderer.setRenderTarget(rtAccum); renderer.setClearColor(0x000000, 1); renderer.clear();
  const jit = rng(f * 7 + 3);
  for (let s = 0; s < sub; s++) {
    const ts = t + ((s + 0.5) / sub - 0.5) * SHUTTER / FPS;
    placeCamera(ts, (jit() - 0.5) * 0.9, (jit() - 0.5) * 0.9);
    renderer.setRenderTarget(rtScene); renderer.setClearColor(0x060809, 1); renderer.clear();
    renderer.render(scene, camera);
    accumMat.uniforms.uW.value = 1 / sub;
    renderer.setRenderTarget(rtAccum); renderer.autoClear = false; renderer.render(accumScene, orthoCam); renderer.autoClear = true;
  }
  drawHud(t);
  finalMat.uniforms.uFrame.value = f;
  renderer.setRenderTarget(null); renderer.render(finalScene, orthoCam);
}
