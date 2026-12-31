// What a drone's camera sees: FPV drone, scout drone, land drone and one-way drone (kinds: ui/flyers.js), as the whole picture while the player steers it (game.mode.k === 'fpv', ui/pilot.js) and in the small window beside the map (livecam.js).
//   const dc = new DroneCam(gfx, game);
//   dc.update(dt)       before gfx.render(): sets gfx.fpv, the sky and the numbers the shaders need, and gives the normal camera back when the flight is over
//   dc.after()          after gfx.render(): draws the picture once more the way it arrives
//   dc.live             the small window beside the map (livecam.js), drawn from ghosts.js after()
//   new Eye(game)       one camera: eye.look(thing, mode or null, dt, aspect) puts it where the drone is, with the lens, the tremble and the lean of its kind;  eye.use(gfx, pixels of height) hands it to the renderer
//   new Link(gfx, game, pass, rows)   the way from there to the screen: haze, round lens, glare of the sun, then either a cheap analogue radio link (lines, drop-outs, snow) or, for the scout drone, a digital one (blocks that stay behind), and the letters of the flight computer
//   LENS[kind]          numbers of each camera;   lens(x, y, asp, kind)   where a place of the flat picture (-1..1, y up) ends up behind its round lens
//   new Osd(game, rows) the letters as a small canvas: osd.paint(thing, mode, aspect) -> true when they have changed (ui/overlay.js shows osd.c on pages without WebGL)
// The body itself is left out by render/view.js (game.pilot = its id, set by ui/pilot.js). What is drawn sharp over the picture (marks, crosshair and instruments of the scout drone, help) comes from ui/goggles.js.
import * as THREE from 'three';
import { Pass } from './outline.js';
import { Thermal } from './thermal.js';
import { LiveCam } from './livecam.js';
import { kindOf, facts } from '../ui/flyers.js';
import { t, nameOfKind, addText } from '../ui/text.js';
const { sin, cos, tan, atan2, exp, sqrt, max, min, round, floor, PI } = Math, mix = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => atan2(sin(a), cos(a));
addText({ 'act.fpv.hand': 'Manual', 'act.fpv.self': 'Autopilot', 'act.fpv.home': 'Home', 'act.fpv.alt': 'Alt', 'act.fpv.spd': 'Spd', 'act.fpv.goal': 'Target', 'act.fpv.low': 'LOW BATTERY' });

// fov: degrees from top to bottom without zoom;  in, out: how much a round lens enlarges the middle and leaves the corners where they are;  nose, up: metres from the middle of the body to the lens;  haze: metres after which two thirds of the colours are gone
// roll: how much of the lean of the body gets into the picture;  shake: tremble;  dig: 1 = digital link;  fan: blades of its own propellers at the rim;  vig: dark corners;  near: metres for which the detail of the models is chosen
export const LENS = {
  fpv:   { fov: 92, in: .80, out: .20, nose: .22, up: .04,  haze: 240, roll: .75, shake: 1,   dig: 0, fan: 1, vig: 1,   near: 16 },
  recon: { fov: 58, in: 1,   out: 0,   nose: .10, up: -.12, haze: 820, roll: 0,   shake: .10, dig: 1, fan: 0, vig: .22, near: 26 },
  land:  { fov: 78, in: .90, out: .10, nose: -.62, up: 1.02, haze: 320, roll: 1,   shake: .30, dig: 0, fan: 0, vig: .60, near: 12 },
  wing:  { fov: 70, in: .94, out: .06, nose: 1.3, up: .10,  haze: 560, roll: .9,  shake: .45, dig: 0, fan: 0, vig: .55, near: 34 },
};
const HAZE = 240; // metres after which two thirds of a thing have gone in the haze. It grows with the square of the way, so that what is near stays clear
export function lens(x, y, asp, kind = 'fpv') { const { in: IN, out: OUT } = LENS[kind] || LENS.fpv, n = asp * asp + 1, q = sqrt((x * x * asp * asp + y * y) / n); if (q < 1e-5 || !OUT) return [x / IN, y / IN]; let r = q / IN; for (let i = 0; i < 5; i++) r -= (r * (IN + OUT * r * r) - q) / (IN + 3 * OUT * r * r); return [x * r / q, y * r / q]; }

// ---------------------------------------------------------------- letters: five by seven dots, seven signs for seven rows after each letter
const FONT = "AEHHVHHHBUHHUHHUCEHGGGHEDUHHHHHUEVGGUGGVFVGGUGGGGEHGNHHEHHHHVHHHIE44444EJ72222ICKHIKOKIHLGGGGGGVMHRLLHHHNHPPLJJHOEHHHHHEPUHHUGGGQEHHHLIDRUHHUKIHSFGGE11UTV444444UHHHHHHEVHHHHHA4WHHHLLRHXHHA4AHHYHHA4444ZV1248GV0EHJLPHE14C4444E2EH168GV3EH161HE426AIV225VGU11HE668GUHHE7V1248888EHHEHHE9EHHF12C.00000CC:0CC0CC0-000E000+044V440%OP248J3/01248G0'4480000!4444404*0EVVVE0", STEP = 8;
export class Osd {
  constructor(game, rows = 270) { this.game = game; this.H = rows; this.c = document.createElement('canvas'); this.c.height = rows; this.G = new Map(); this.sig = ''; this.bits = {}; for (let i = 0; i < FONT.length; i += 8) this.bits[FONT[i]] = [...FONT.slice(i + 1, i + 8)].map(c => parseInt(c, 32)); }
  // One letter with its dark rim. Signs that are not in the table (Chinese, Cyrillic) are taken from the normal font and cut into dots
  glyph(ch) {
    let g = this.G.get(ch); if (g) return g; const B = this.bits[ch] || this.bits[ch.normalize('NFD')[0]], P = []; let w = 5, h = 7; if (B) B.forEach((r, y) => { for (let x = 0; x < 5; x++) if (r >> (4 - x) & 1) P.push([x, y]); }); else { w = h = 12; const q = document.createElement('canvas'); q.width = q.height = 12; const c = q.getContext('2d', { willReadFrequently: true }); c.font = '12px "Noto Sans SC", "Microsoft YaHei", sans-serif'; c.textBaseline = 'middle'; c.fillText(ch, 0, 6.5); w = clamp(Math.ceil(c.measureText(ch).width), 4, 12); const d = c.getImageData(0, 0, 12, 12).data; for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) if (d[(y * 12 + x) * 4 + 3] > 105) P.push([x, y]); }
    const q = document.createElement('canvas'); q.width = w + 2; q.height = h + 2; const c = q.getContext('2d'); c.fillStyle = 'rgba(0,0,0,.8)'; const rim = new Set(); for (const [x, y] of P) for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) rim.add((y + b) * 64 + x + a); for (const v of rim) c.fillRect(v % 64, v >> 6, 1, 1); c.fillStyle = '#ffffff'; for (const [x, y] of P) { c.clearRect(x + 1, y + 1, 1, 1); c.fillRect(x + 1, y + 1, 1, 1); } g = { q, w, h, step: B ? STEP : w + 1 }; this.G.set(ch, g); return g;
  }
  text(s, x, y, at = 0) { const L = [...String(s).toUpperCase()].map(c => c === ' ' ? { step: STEP - 1 } : this.glyph(c)); let W = -2; for (const g of L) W += g.step; x = round(at < 0 ? x : at > 0 ? x - W : x - W / 2); for (const g of L) { if (g.q) this.x.drawImage(g.q, x - 1, round(y - (g.h - 7) / 2) - 1); x += g.step; } return W; }
  // What stands in the picture. A window (few rows) only gets the numbers that count
  words(e, m, W, H) {
    const g = this.game, F = facts(g, e), k = F.k, T = performance.now(), on = floor(T / 260) % 2 || g.cam.reduced, small = H < 200, L = [], f = g.nameOf || g.ui?.nameOf, R = W - (small ? 8 : 14), lq = round(F.lq * 104), hand = m ? m.loose || !m.mine ? 'self' : k === 'wing' && !e.rc?.near ? 'self' : 'hand' : e.m === 'man' || e.rc ? 'hand' : 'self', s = floor(k === 'land' ? m?.took ? (T - m.took) / 1000 : 0 : F.t), time = floor(s / 60) + ':' + String(s % 60).padStart(2, '0'), bad = F.jam > .12 ? 'jam' : F.lq < .3 ? 'weak' : F.bat !== null && F.bat < .15 ? 'low' : '';
    if (small) { L.push([t('act.fpv.' + hand), 8, 7, -1], ['LQ ' + min(99, lq), R, 7, 1]); if (F.bat !== null) L.push([round(F.bat * 100) + '%', 21, H - 15, -1]); L.push([k === 'land' ? t('act.fpv.spd') + ' ' + round(F.spd * 3.6) : t('act.fpv.alt') + ' ' + round(F.alt) + 'M', R, H - 15, 1]); if (F.goal !== null && k === 'wing') L.push([t('act.fpv.goal') + ' ' + round(F.goal) + 'M', W / 2, H - 15, 0]); if (bad && on) L.push([t('act.fpv.' + bad), W / 2, round(H * .27), 0]); return [L, F]; }
    if (F.q?.kind) L.push([nameOfKind(F.q.kind), W / 2, 10, 0]); else L.push([nameOfKind(k === 'land' ? e.kind : 'shahed'), W / 2, 10, 0]); if (F.op && f) L.push(['* ' + f(F.op), W / 2, 23, 0]); L.push(['LQ ' + min(99, lq), R, 10, 1], ['-' + round(51 + (1 - F.lq) * 47), R, 23, 1], [t('act.fpv.' + hand), 22, 160, -1]); if (F.bat !== null) L.push([(3.3 + .87 * F.bat).toFixed(2) + 'V', 22, 181, -1], [round(F.bat * 100) + '%', 22, 202, -1]); L.push([time, 22, 223, -1]);
    if (F.home !== null) L.push([t('act.fpv.home') + ' ' + round(F.home) + 'M', R, 190, 1]); else if (F.goal !== null) L.push([t('act.fpv.goal') + ' ' + round(F.goal) + 'M', R, 190, 1]); L.push([t('act.fpv.spd') + ' ' + round(F.spd * 3.6), R, 206, 1]); if (k !== 'land') L.push([t('act.fpv.alt') + ' ' + round(F.alt) + 'M', R, 222, 1]); if (bad && on) L.push([t('act.fpv.' + bad), W / 2, 74, 0]); return [L, F];
  }
  paint(e, m, asp, out = m?.out) {
    const H = this.H, W = round(H * clamp(asp, 1, 3.6)); if (this.c.width !== W) { this.c.width = W; this.x = this.c.getContext('2d'); this.sig = ''; } const [L, F] = out || !e ? [out ? [[t('act.fpv.lost'), W / 2, H / 2 - 3, 0]] : [], null] : kindOf(e) === 'recon' && H > 200 ? [[], null] /* its picture is sharp, so are its instruments: goggles.js */ : this.words(e, m, W, H);
    const s = L.join('|') + (F ? round((F.bat ?? 0) * 40) : ''); if (s === this.sig) return false; this.sig = s; const c = this.x; c.clearRect(0, 0, W, H); for (const l of L) this.text(...l); if (F) this.gauge(F, W, H); return true;
  }
  // Battery and crosshair
  gauge(F, W, H) {
    const c = this.x, small = H < 200, px = small ? 9 : 10, y = small ? H - 15 : 181; if (F.bat !== null) { const n = round(clamp(F.bat, 0, 1) * 6); c.fillStyle = 'rgba(0,0,0,.8)'; c.fillRect(px, y - 2, 8, 11); c.fillStyle = '#ffffff'; c.fillRect(px + 3, y - 1, 2, 1); c.fillRect(px + 1, y, 6, 8); c.clearRect(px + 2, y + 1, 4, 6); c.fillRect(px + 2, y + 7 - n, 4, n); }
    const X = round(W / 2), Y = round(H / 2), k = small ? .6 : 1; for (const [col, o] of [['rgba(0,0,0,.62)', 1], ['#ffffff', 0]]) { c.fillStyle = col; for (const [a, b, w, h] of [[-14 * k, 0, 7 * k, 1], [7 * k + 1, 0, 7 * k, 1], [0, 4 * k, 1, 4 * k], [0, 0, 1, 1]]) c.fillRect(round(X + a) - o, round(Y + b) - o, round(w) + 2 * o, round(h) + 2 * o); }
  }
}

// ---------------------------------------------------------------- shaders
export const AIR = /* glsl */`
uniform vec3 uSunDir, uSunCol, uSkyCol, uGndCol, uEye; uniform sampler2D uNoise; uniform float uStorm; // uStorm: how thick the sand flies round the camera
// Colour of the air in a direction: pale at the horizon, bluer upwards, bright towards the sun; a low sun lights the lower sky from one side
vec3 air(vec3 d){ float u = max(d.y, 0.0), s = max(dot(d, uSunDir), 0.0), low = 1.0 - smoothstep(0.24, 0.42, uSunDir.y); vec3 c = mix(uSkyCol * 1.45 + uSunCol * 0.11, uSkyCol * vec3(0.78, 0.96, 1.20) + uSunCol * 0.04, 1.0 - exp(-u * 2.4)) * mix(0.80, 0.46, low); c += uSunCol * (0.05 * pow(s, 5.0) + 0.14 * pow(s, 48.0)); if (low > 0.0) { float a = 0.5 + 0.5 * dot(normalize(d.xz + 1e-5), normalize(uSunDir.xz)); c += uSunCol * vec3(1.0, 0.76, 0.42) * low * (0.05 + 0.27 * a * a * a * a) * exp(-u * 6.0); } return mix(c, vec3(0.62, 0.42, 0.25) * (uSkyCol * 0.42 + uSunCol * 0.17), min(1.0, uStorm * 1.6)); }
`;
const SKY = AIR + /* glsl */`
uniform vec3 uR, uU, uF; uniform float uHeat, uHaze, uTime; uniform vec2 uWind; in vec2 vP; out vec4 o;
float cl(vec2 p){ return texture(uNoise, p).r * 0.54 + texture(uNoise, p * 2.71 + 0.37).g * 0.27 + texture(uNoise, p * 7.3 + 0.11).b * 0.13 + texture(uNoise, p * 19.0 + 0.71).r * 0.06; }
// Above the horizon: the blue gets deeper upwards. Two layers of cloud drift with the wind: thin streaks high up, below them broken heaps, bright on the side of the sun and grey underneath
vec3 heaven(vec3 d){
  float low = 1.0 - smoothstep(0.24, 0.42, uSunDir.y), s = max(dot(d, uSunDir), 0.0), u = d.y, k = smoothstep(0.010, 0.11, u), up = 1.0 - exp(-u * 3.6); vec2 sd = normalize(uSunDir.xz), dr = uWind * uTime * 0.00022;
  vec3 c = mix(air(d), uSkyCol * mix(vec3(0.26, 0.46, 0.80), vec3(0.24, 0.29, 0.50), low) + uSunCol * 0.006, up * 0.95); c += uSunCol * mix(0.05, 0.10, low) * pow(s, 10.0) * vec3(1.0, 0.85, 0.7);
  vec3 glow = uSunCol * (0.035 * pow(s, 3.0) + 0.36 * pow(s, 30.0));
  vec2 q = d.xz / (u + 0.17), r = vec2(dot(q, vec2(0.86, 0.51)), dot(q, vec2(-0.51, 0.86))); float ci = smoothstep(0.42, 0.84, cl(r * vec2(0.016, 0.062) + dr * 0.6 + 0.13)) * k; c = mix(c, uSkyCol * mix(0.95, 0.52, low) + uSunCol * mix(0.13, 0.20, low) * vec3(1.0, 0.86, 0.78) + glow, ci * 0.60);
  vec2 p = d.xz / (u + 0.12) * 0.052 + dr; p += (vec2(texture(uNoise, p * 1.3 + 0.2).r, texture(uNoise, p * 1.3 + 0.7).g) - 0.5) * 0.060; vec2 e = p * 3.3 + 0.19; float n = cl(p), h = cl(e), n2 = n - cl(p + sd * 0.016), n3 = h - cl(e + sd * 0.020), m = smoothstep(0.500, 0.590, n + (h - 0.5) * 0.10), th = smoothstep(0.50, 0.74, n + (h - 0.5) * 0.22), lit = clamp(0.40 + n2 * 4.2 + n3 * 3.4, 0.0, 1.0);
  vec3 dark = uSkyCol * mix(vec3(0.50, 0.54, 0.62), vec3(0.27, 0.25, 0.35), low) + uSunCol * 0.018, bright = uSkyCol * mix(0.85, 0.45, low) + uSunCol * mix(vec3(0.27), vec3(0.44, 0.30, 0.20), low); vec3 cc = mix(bright, dark, clamp(th * 1.15 + 0.22 - lit * 0.80, 0.0, 1.0)) + glow * (1.0 - th * 0.85);
  float veil = m * k * 0.95; c = mix(c, cc, veil); c += uSunCol * (4.0 * smoothstep(0.99985, 0.99995, dot(d, uSunDir)) + 0.6 * pow(s, 900.0)) * (1.0 - veil * 0.85); return c;
}
void main(){
  vec3 d = normalize(uF + uR * vP.x + uU * vP.y), c = air(d); if (uHeat > 0.5) { o = vec4(d.y > 0.0 ? 0.030 + 0.055 * exp(-d.y * 6.0) : 0.145 - 0.05 * exp(d.y * 40.0), 0.0, 0.0, 1.0); return; } // thermal picture: the sky is cold, least so low down
  if (d.y > 0.0) c = mix(heaven(d), c, min(1.0, uStorm * 2.2));
  else { float L = max(uEye.y + 1.0, 2.0) / max(-d.y, 0.002); vec2 p = uEye.xz + d.xz * L; float n = texture(uNoise, p * 0.004).r * 0.6 + texture(uNoise, p * 0.03).g * 0.4; c = mix(uGndCol * (1.5 + 1.3 * n) + uSunCol * vec3(0.030, 0.034, 0.012), c, 1.0 - exp(-pow(L / uHaze, 2.0))); } // the country goes on behind the edge of the map
  o = vec4(c, 1.0);
}`;
const VIDEO = AIR + /* glsl */`
uniform sampler2D tC, tB, tD, tO; uniform mat4 uInv; uniform vec2 uRes; uniform float uExposure, uTick, uBad, uLost, uRoll, uCalm, uHot, uHaze, uDig; uniform vec4 uLens, uSun; // uLens: enlargement of the middle, of the rim, propellers, dark corners.  uSun: where the sun stands in the flat picture (0..1), how much it blinds
float h1(float n){ return fract(sin(n * 127.1 + 1.7) * 43758.5453); }
float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 aces(vec3 v){ v = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * v; vec3 a = v * (v + 0.0245786) - 0.000090537, b = v * (0.983729 * v + 0.4329510) + 0.238081; return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * (a / b), 0.0, 1.0); }
// the scene at one point, with the haze between lens and ground; fire shines through it
vec3 scene(vec2 uv){ if (uHot > 0.5) return texture(tC, uv).rgb; /* thermal.js has finished the picture already */ vec3 c = texture(tC, uv).rgb + texture(tB, uv).rgb * 0.5; float z = texture(tD, uv).r; if (z < 1.0) { vec4 p = uInv * vec4(vec3(uv, z) * 2.0 - 1.0, 1.0); vec3 w = p.xyz / p.w - uEye; float L = length(w), k = 1.0 - exp(-pow(L / uHaze, 2.0)), hot = smoothstep(2.4, 6.0, max(c.r, max(c.g, c.b))); c = mix(c, air(normalize(vec3(w.x, 0.02 * L, w.z))), k * (1.0 - hot * 0.85)); } c = aces(c * uExposure * mix(1.6, 1.25, uDig)); return pow(c, vec3(1.0 / 2.2)); }
// the sun in a cheap lens: a wide glow that lifts the dark parts, rays, and pale rings on the line through the middle. Five looks at the depth tell how much of it is hidden
vec3 glare(vec2 uv, float asp){
  if (uSun.z <= 0.0 || uHot > 0.5) return vec3(0.0); vec2 p = uSun.xy, q = clamp(p, 0.004, 0.996); float see = 0.0; for (int i = 0; i < 5; i++) { float a = float(i) * 1.2566; see += step(0.999999, texture(tD, clamp(q + vec2(cos(a) / asp, sin(a)) * 0.010 * float(i > 0), 0.002, 0.998)).r) * 0.2; }
  see *= uSun.z; if (see <= 0.0) return vec3(0.0); vec2 d = (uv - p) * vec2(asp, 1.0); float r = length(d), a = atan(d.y, d.x); vec3 g = vec3(1.0, 0.94, 0.82) * (0.62 * exp(-r * 8.0) + 0.17 * exp(-r * 1.7) * (0.84 + 0.16 * sin(a * 9.0 + 1.3) * sin(a * 5.0 + 0.4)));
  for (int i = 0; i < 4; i++) { float k = float(i) * 0.34 + 0.42, s = 0.020 + 0.022 * h1(float(i) + 3.0); vec2 e = (uv - mix(p, 1.0 - p, k)) * vec2(asp, 1.0); float l = length(e); g += mix(vec3(0.50, 0.75, 0.62), vec3(0.72, 0.55, 0.80), h1(float(i))) * 0.050 * smoothstep(s, s * 0.82, l) * (0.45 + 0.55 * smoothstep(s * 0.4, s, l)); }
  return g * see; }
// letters: every dot of the small canvas becomes a square with sharp edges, in every size of picture
vec4 dots(vec2 uv){ vec2 n = vec2(textureSize(tO, 0)), p = uv * n - 0.5, i = floor(p), f = clamp((p - i - 0.5) * uRes.y / n.y + 0.5, 0.0, 1.0); return texture(tO, (i + f + 0.5) / n); }
// own propellers at the rim: soft streaks, bent because the sensor reads line by line. p from the hub, a = direction of the blade, R = its length
float blade(vec2 p, float a, float R){ float r = length(p), t = atan(p.y, p.x) - a - 0.30 * r * r / (R * R), w = 0.034 - 0.016 * r / R; return (1.0 - smoothstep(w * 0.30, w, abs(sin(t)) * r)) * step(0.0, cos(t)) * (1.0 - smoothstep(R * 0.97, R * 1.03, r)); }
// digital link: a weak signal loses whole blocks of the picture. They stay behind, come in coarse steps or keep an old place, and a broken one often drags the rest of its row along
vec3 blocks(vec2 u0, float asp, float bad, float f){
  float n = 27.0; vec2 N = vec2(floor(n * asp), n), b = floor(u0 * N); float p = smoothstep(0.22, 1.0, bad), row = h2(vec2(b.y, floor(f * 0.34))), from = h2(vec2(b.y + 3.0, floor(f * 0.34))); bool hit = h2(b + floor(f * 0.5) * 3.1) > 1.0 - p * 0.42 || row > 1.0 - p * 0.55 && b.x / N.x > from; if (!hit) return vec3(-1.0);
  float r = h2(b.yx * 1.7 + floor(f * 0.25) * 5.3); vec2 u = u0 + (vec2(h2(vec2(b.y, floor(f * 0.25))), r) - 0.5) * vec2(0.16, 0.05) * p, M = N * (r > 0.55 ? 1.0 : 4.0); u = (floor(u * M) + 0.5) / M; vec3 c = scene(clamp(u * 0.999, 0.001, 0.999)); return floor(c * 9.0 + 0.5) / 9.0 * mix(vec3(1.0), vec3(0.86, 1.06, 0.92), step(0.8, r)); }
void main(){
  vec2 u0 = vUv, s0 = u0 * 2.0 - 1.0; float asp = uRes.x / uRes.y, bad = uBad, f = uTick, line = floor(u0.y * 243.0), an = 1.0 - uDig;
  // lines out of step, whole bands of them when the link gets weak; the picture rolls through once at the start
  float band = step(1.0 - bad * 0.30, h2(vec2(floor(u0.y * 17.0 + h1(f) * 3.0), f))), slip = (h2(vec2(line, f)) - 0.5) * (0.0012 + 0.010 * bad * bad + 0.055 * bad * band) * an; u0.x += slip; float roll = uRoll * uRoll * an, y1 = u0.y + roll * 0.95, seam = roll > 0.002 ? 1.0 - smoothstep(0.0, 0.035, abs(fract(y1 + 0.5) - 0.5)) : 0.0; u0.y = fract(y1); vec2 s = u0 * 2.0 - 1.0;
  vec2 q = s * vec2(asp, 1.0); float r2 = dot(q, q) / (asp * asp + 1.0); vec2 uv = s * (uLens.x + uLens.y * r2) * 0.5 + 0.5; vec3 c;
  if (uDig > 0.5) { c = bad > 0.22 ? blocks(uv, asp, bad, f) : vec3(-1.0); if (c.r < 0.0) { vec2 e = 1.0 / uRes; c = scene(uv); if (uHot < 0.5) { vec3 m = (scene(uv + vec2(e.x, 0.0)) + scene(uv - vec2(e.x, 0.0)) + scene(uv + vec2(0.0, e.y)) + scene(uv - vec2(0.0, e.y))) * 0.25; c = clamp(c + (c - m) * 0.45, 0.0, 1.0); } } if (uHot < 0.5) { float Y = dot(c, vec3(0.30, 0.59, 0.11)); c = mix(vec3(Y), c, 1.03); c = clamp((c - 0.5) * 1.03 + 0.512, 0.0, 1.0); } }
  else { float e = (0.25 + 4.6 * bad) / 1920.0; /* sharp as long as the link is good */ vec3 a = scene(uv), l = scene(uv - vec2(e, 0.0)), r = scene(uv + vec2(e, 0.0)); c = vec3(mix(a.r, r.r, 0.6), (a.g * 2.0 + l.g + r.g) * 0.25, mix(a.b, l.b, 0.6));
    // cheap sensor: little contrast, pale colours, nothing really black; less colour with every step the link loses
    if (uHot < 0.5) { float Y = dot(c, vec3(0.30, 0.59, 0.11)); c = mix(vec3(Y), c, mix(0.86, 0.12, smoothstep(0.25, 0.95, bad))); c = (c * 0.80 + 0.105) * vec3(0.965, 1.0, 0.915); } }
  c = 1.0 - (1.0 - c) * (1.0 - glare(uv, asp));
  float v = length(s * vec2(0.86, 0.90)); c = mix(c, vec3(0.040, 0.046, 0.036), smoothstep(0.72, 1.15, v) * uLens.w);
  if (uLens.z > 0.5) { float sd = s.x < 0.0 ? 1.0 : -1.0, j = uCalm > 0.5 ? 0.5 : h1(f + sd * 0.37), a = 0.36 + (j - 0.5) * 0.16; vec2 p = vec2((s.x + 1.09 * sd) * asp * sd, s.y - 0.40); c = mix(c, uHot > 0.5 ? vec3(0.42) : vec3(0.60, 0.62, 0.57), max(blade(p, a, 0.86) * 0.30, blade(p, a + 0.13 + j * 0.05, 0.86) * 0.15)); }
  vec4 T = dots(u0); c = mix(c, vec3(0.86, 0.88, 0.84) * T.rgb, T.a * 0.94);
  // drop-outs: short bright dashes, more and longer ones the weaker the link is
  if (uDig < 0.5) { float p = h2(vec2(line, f + 3.0)), n = 0.004 + 0.62 * bad * bad; for (int i = 0; i < 2; i++) { float k = float(i) * 0.5, x = h2(vec2(line + k, f * 1.37)), w = 0.006 + 0.075 * h2(vec2(line + k, f * 0.71)) * (0.3 + bad); if (fract(p + k) < n && u0.x > x && u0.x < x + w) c = mix(c, vec3(0.86, 0.90, 0.85) * (0.75 + 0.35 * h2(vec2(line, k))), 0.72 * (1.0 - (u0.x - x) / w * 0.6)); } }
  // noise all over, coloured snow from the bottom upwards when hardly anything arrives, only snow when the link is gone. A digital picture stands still and dark instead
  vec2 g = floor(gl_FragCoord.xy / max(1.0, uRes.y / 540.0)); vec3 N = vec3(h2(g + f * 1.13), h2(g.yx + f * 1.71), h2(g + f * 2.93 + 7.0)); c += (N.x - 0.5) * mix(0.018, 0.060 + 0.20 * bad, an); float k = smoothstep(0.62, 1.0, bad) * an, S = k * smoothstep(k * 0.80, k * 0.80 - 0.16, vUv.y + (h2(vec2(floor(vUv.y * 40.0), f)) - 0.5) * 0.16) * 0.74; S = max(S, uLost * 0.93); c = mix(c, mix(vec3(N.x), N, 0.30 * (1.0 - uLost)) * 0.78 + 0.08, S);
  c = mix(c, vec3(0.03), seam * 0.9); if (uDig < 0.5) { c *= 0.965 + 0.035 * cos(vUv.y * 1130.97); if (uCalm < 0.5) c *= 1.0 + (h1(f + 0.5) - 0.5) * (0.016 + 0.07 * bad); }
  if (uLost > 0.0) { T = dots(vUv); c = mix(c, T.rgb * 0.95, T.a * uLost); }
  o = vec4(c, 1.0);
}`;
const TRI = new THREE.BufferGeometry(); TRI.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));


// Sky, sun, haze and the country beyond the edge of the map, for every camera with a perspective: sky.set(camera, f, u, s, h, aspect) before each picture (f, u, s: THREE.Vector3 forward, up, right of the camera, h = tan(half the angle from top to bottom)), sky.hide() when it is over
export class Sky {
  constructor(gfx) {
    const U = gfx.U, v3 = () => ({ value: new THREE.Vector3() }); this.u = { uSunDir: U.uSunDir, uSunCol: U.uSunCol, uSkyCol: U.uSkyCol, uGndCol: U.uGndCol, uNoise: U.uNoise, uTime: U.uTime, uWind: U.uWind, uHeat: U.uHeat, uHaze: { value: HAZE }, uStorm: { value: 0 }, uEye: v3(), uR: v3(), uU: v3(), uF: v3() };
    this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.u, vertexShader: 'out vec2 vP; void main(){ vP = position.xy; gl_Position = vec4(position.xy, 0.9999999, 1.0); }', fragmentShader: SKY, depthWrite: false }); const m = this.mesh = new THREE.Mesh(TRI, this.mat); m.frustumCulled = false; m.renderOrder = -1e4; m.visible = false; gfx.scene.add(m);
  }
  set(camera, f, u, s, h, asp, haze = HAZE, storm = 0) { const q = this.u; q.uHaze.value = haze; q.uStorm.value = storm; q.uEye.value.copy(camera.position); q.uR.value.copy(s).multiplyScalar(h * asp); q.uU.value.copy(u).multiplyScalar(h); q.uF.value.copy(f); this.mesh.visible = true; }
  hide() { this.mesh.visible = false; }
  dispose() { this.mesh.removeFromParent(); this.mat.dispose(); }
}

// One camera on one drone. Everything the simulation only says twenty times a second is smoothed here; who steers the scout drone himself looks where his hand points, without delay
export class Eye {
  constructor(game) { this.game = game; const c = this.cam = new THREE.PerspectiveCamera(60, 1.78, .1, 1500); c.matrixAutoUpdate = false; this.f = new THREE.Vector3(); this.u = new THREE.Vector3(); this.s = new THREE.Vector3(); this.b = new THREE.Vector3(); this.t = 0; this.id = 0; this.k = 'fpv'; this.L = LENS.fpv; this.bad = this.born = this.storm = 0; this.haze = HAZE; this.h = 1; this.gd = 40; }
  look(e, m, dt, asp) {
    const G = this.game, w = G.w, k = this.k = kindOf(e) || this.k, L = this.L = LENS[k], a = G.alpha ?? 1, fresh = this.id !== e.id, q = fresh ? 1 : 1 - exp(-dt * 13), S = w.map.size, H = (x, y) => w.map.hAt(clamp(x, 0, S), clamp(y, 0, S)); if (fresh) { this.id = e.id; this.born = performance.now(); this.bad = 0; } this.t += dt; const T = this.t, me = m && m.mine && !m.loose; let yaw = e.pdir + wrap(e.dir - e.pdir) * a, pit = e.look ?? 0, rol = e.roll || 0, z = 1, x = mix(e.px, e.x, a), y = mix(e.py, e.y, a), h = mix(e.ph ?? e.h, e.h, a);
    if (k === 'recon') { if (me && e.m === 'man') { yaw = m.yaw; this.pit = m.pitch; this.z = m.zoom; } else { this.pit = mix(this.pit ?? pit, pit, q); this.z = mix(fresh ? e.zm : this.z, e.zm || 1, q); } pit = fresh && !(me && e.m === 'man') ? e.look : this.pit; z = this.z = max(1, this.z || 1); }
    else if (k === 'land') { /* bolted to its hull: what is seen of it stands still in the picture */ const p = this.pit = mix(e.ppitch || 0, e.pitch || 0, a), r = this.lean = mix(e.proll || 0, e.roll || 0, a), hd = me ? m.head || 0 : 0; this.yaw0 = yaw; pit = p * cos(hd) - r * sin(hd) - .1 + (me ? m.pitch || 0 : 0); yaw += hd; rol = r * cos(hd) + p * sin(hd); }
    else { if (k === 'wing') pit = e.pitch || 0; this.pit = fresh ? pit : mix(this.pit, pit, q); pit = this.pit; } this.rol = fresh || k === 'land' ? rol : mix(this.rol, rol, q);
    // tremble: motors and wind, for the scout drone what is left of it behind its gimbal
    const sp = k === 'land' ? Math.abs(e.spd) * 2.2 : e.spd || 0, A = (.0015 + sp * .00022) * L.shake * (G.cam.reduced || G.paused ? 0 : 1) / sqrt(z), p = pit + A * (sin(T * 31) + sin(T * 47.3)), v = yaw + A * (sin(T * 27.1 + 1) + sin(T * 53)), r = this.rol * L.roll + A * sin(T * 38);
    const { f, u, s, cam: c } = this; f.set(cos(v) * cos(p), sin(p), sin(v) * cos(p)); u.set(-cos(v) * sin(p), cos(p), -sin(v) * sin(p)); s.crossVectors(f, u); u.multiplyScalar(cos(r)).addScaledVector(s, sin(r)); s.crossVectors(f, u); c.matrix.makeBasis(s, u, this.b); const M = c.matrix.elements; M[8] = -f.x; M[9] = -f.y; M[10] = -f.z;
    if (k === 'land') { const c0 = cos(this.yaw0), n0 = sin(this.yaw0), cp = cos(this.pit), sp = sin(this.pit), cl = cos(this.lean) * L.up, sl = sin(this.lean) * L.up; M[12] = x + c0 * cp * L.nose - c0 * sp * cl - n0 * sl; M[13] = h + sp * L.nose + cp * cl; M[14] = y + n0 * cp * L.nose - n0 * sp * cl + c0 * sl; } else { M[12] = x + f.x * L.nose; M[13] = h + max(0, f.y * L.nose) + L.up; M[14] = y + f.z * L.nose; } const low = H(M[12], M[14]) - (w.earth?.depth?.(M[12], M[14]) || 0) + .14; if (M[13] < low) M[13] = low; /* never below the ground, but down into a trench */ c.position.set(M[12], M[13], M[14]); c.quaternion.setFromRotationMatrix(c.matrix); c.matrixWorldNeedsUpdate = true; const fov = 2 * atan2(tan(L.fov * PI / 360) / z, 1) * 180 / PI; this.h = tan(fov * PI / 360); if (c.aspect !== asp || Math.abs(c.fov - fov) > 1e-4) { c.aspect = asp; c.fov = fov; c.near = k === 'land' ? .06 : .1; c.updateProjectionMatrix(); } c.updateMatrixWorld(true); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    const st = w.storm?.on ? w.storm.densityAt(e.x, e.y) * (w.storm.k ?? 1) : 0; this.storm = mix(fresh ? st : this.storm, st, 1 - exp(-dt * 2)); this.haze = mix(L.haze, 20, sqrt(clamp(this.storm, 0, 1)));
    // what the middle of the picture shows: how far off, and where on the ground
    let d = 6; if (f.y < -.03) { for (let i = 0; i < 4; i++) d = clamp((c.position.y - H(c.position.x + f.x * d, c.position.z + f.z * d)) / -f.y, 4, 900); } else d = 260; this.gd = d; this.gx = c.position.x + f.x * d; this.gy = c.position.z + f.z * d;
    const lq = e.lq === undefined ? facts(G, e).lq : clamp(e.lq, 0, 1); const bd = max(clamp((.82 - lq) / .68, 0, 1), e.jam > .05 ? .3 + .6 * e.jam : 0); this.bad = fresh ? bd : mix(this.bad, bd, 1 - exp(-dt * 5)); return this;
  }
  // From now on everything is drawn from here. px = height of the picture in real pixels
  use(g, px, sky) { const U = g.U, c = this.cam; g.fpv = c; U.uPersp.value = 1; U.uCamPos.value.copy(c.position); U.uViewDir.value.copy(this.f).negate(); U.uPxM.value = px / (2 * this.h) / (this.k === 'recon' ? max(this.L.near, this.gd * .8) : this.L.near); sky.set(c, this.f, this.u, this.s, this.h, c.aspect, this.haze, this.storm); }
  // Where the sun stands in the flat picture and how much it blinds, for Link
  sun(d, o) { const z = d.dot(this.f), k = clamp((z - .35) / .4, 0, 1) * clamp((d.y - .01) / .06, 0, 1); if (k <= 0) return o.set(0, 0, 0, 0); const x = d.dot(this.s) / z / (this.h * this.cam.aspect), y = d.dot(this.u) / z / this.h, off = max(Math.abs(x), Math.abs(y)); return o.set(x * .5 + .5, y * .5 + .5, k * clamp((1.7 - off) / .6, 0, 1), 0); }
}

const BLACK = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); BLACK.needsUpdate = true;
export class Link {
  constructor(gfx, game, pass = new Pass(gfx), rows = 270) {
    this.g = gfx; this.game = game; this.pass = pass; this.osd = new Osd(game, rows); this.tO = new THREE.CanvasTexture(this.osd.c); this.tO.minFilter = this.tO.magFilter = THREE.LinearFilter; this.tO.generateMipmaps = false; const U = gfx.U, v = x => ({ value: x });
    this.mat = pass.material(VIDEO, { uSunDir: U.uSunDir, uSunCol: U.uSunCol, uSkyCol: U.uSkyCol, uGndCol: U.uGndCol, uNoise: U.uNoise, uExposure: U.uExposure, uEye: v(new THREE.Vector3()), tC: v(null), tB: v(BLACK), tD: v(null), tO: v(this.tO), uInv: v(new THREE.Matrix4()), uRes: v(new THREE.Vector2()), uTick: v(0), uBad: v(0), uLost: v(0), uRoll: v(0), uCalm: v(0), uHot: v(0), uHaze: v(HAZE), uStorm: v(0), uDig: v(0), uLens: v(new THREE.Vector4(.8, .2, 1, 1)), uSun: v(new THREE.Vector4()) }, { transparent: false, blending: THREE.NoBlending });
  }
  // eye = the camera, e = its drone or null, m = the mode of the pilot or null, src, depth, bloom = what was drawn, w, h = size of the picture, hot = src is a finished thermal picture, out = when the signal was lost (ms, 0 = it is there), target null = screen
  draw(eye, e, m, { src, depth, bloom = null, w, h, hot = false, out = 0, target = null, veil = false }) {
    const u = this.mat.uniforms, T = performance.now(), c = eye.cam, L = eye.L, calm = this.game.cam.reduced, O = this.osd; if (O.paint(e, m, w / h, out)) this.tO.needsUpdate = true; if (this.wide !== O.c.width) { this.wide = O.c.width; this.tO.dispose(); this.tO.needsUpdate = true; } /* its place on the graphics card may have been made for another width: by warm.js, or while the scout drone was flown, which has no letters */
    u.tC.value = src; u.tB.value = bloom || BLACK; u.tD.value = depth; u.uEye.value.copy(c.position); u.uInv.value.copy(c.projectionMatrix).multiply(c.matrixWorldInverse).invert(); u.uRes.value.set(w, h); u.uTick.value = floor(T / (calm ? 420 : 40)) % 997; u.uBad.value = eye.bad; u.uLost.value = out ? clamp((T - out) / 160, 0, 1) : 0; u.uRoll.value = calm ? 0 : clamp(1 - (T - eye.born) / 480, 0, 1); u.uCalm.value = calm ? 1 : 0; u.uHot.value = hot ? 1 : 0; u.uStorm.value = eye.storm; u.uHaze.value = veil ? L.haze : eye.haze; /* veil: post.js has drawn the flying sand itself */ u.uDig.value = L.dig; u.uLens.value.set(L.in, L.out, L.fan, L.vig); eye.sun(this.g.U.uSunDir.value, u.uSun.value); this.pass.run(this.mat, target);
  }
  dispose() { this.mat.dispose(); this.tO.dispose(); }
}

export class DroneCam {
  constructor(gfx, game) { this.g = gfx; this.game = game; this.th = new Thermal(gfx, game); this.mh = this.th.mat; /* here warm.js finds it */ this.eye = new Eye(game); this.live = new LiveCam(this); }
  // Sky, picture pass and letters are only made for the first flight, or for the first look into the window
  build() { if (this.sky) return this; this.sky = new Sky(this.g); this.pass = new Pass(this.g); this.link = new Link(this.g, this.game, this.pass); this.mv = this.link.mat; return this; }
  update(dt) {
    const g = this.g, G = this.game, m = G.mode?.k === 'fpv' ? G.mode : null; this.th.track(G.w); if (!m) { if (g.fpv === this.eye.cam) { g.fpv = null; g.fpvBox = null; } this.sky?.hide(); this.eye.id = 0; return; } const e = m.body?.(); if (!e) return; // shot down or gone off: the last picture stays while the noise runs
    this.build(); const E = this.eye.look(e, m, dt, g.w / g.h); E.use(g, g.h * g.pixelRatio, this.sky); g.fpvBox = E.k === 'recon' ? box(E) : null;
  }
  after() {
    const g = this.g, m = this.game.mode, P = g.post, th = this.th; if (g.fpv !== this.eye.cam || m?.k !== 'fpv' || !P?.main || !this.link) return; const o = { src: P.main.texture, depth: P.dt, bloom: P.bl[0].texture, w: P.w, h: P.h, out: m.out, veil: true };
    if (th.active) { if (!this.rh || this.rh.width !== P.w || this.rh.height !== P.h) { this.rh?.dispose(); this.rh = new THREE.WebGLRenderTarget(P.w, P.h, { type: THREE.UnsignedByteType, depthBuffer: false }); } th.pass(P.main.texture, P.dt, this.eye.cam, this.rh, { w: P.w, h: P.h, pal: m.pal, t: performance.now() / 1000 }); o.src = this.rh.texture; o.hot = true; } this.link.draw(this.eye, m.body?.(), m, o);
  }
  dispose() { const g = this.g; if (g.fpv === this.eye.cam) { g.fpv = null; g.fpvBox = null; } this.live.dispose(); this.th.dispose(); if (this.sky) { this.sky.dispose(); this.link.dispose(); this.rh?.dispose(); this.sky = null; } }
}
// The part of the country that needs shadows when a camera looks down from high above: what it shows, not what lies round its own place
export const box = E => ({ x: E.gx, z: E.gy, ext: clamp(E.gd * E.h * E.cam.aspect * 1.5 + 22, 40, 210) });
