// What the pilot of an FPV drone gets to see while he flies it himself (game.mode.k === 'fpv'): a wide lens that leans with the body and trembles in the wind, sky and haze, and a cheap analogue radio link that spoils the picture the weaker it gets.
//   const dc = new DroneCam(gfx, game);
//   dc.update(dt)       before gfx.render(): sets gfx.fpv, the sky and the numbers the shaders need, and gives the normal camera back when the flight is over
//   dc.after()          after gfx.render(): draws the picture once more the way it arrives: haze, round lens, pale colours, lines, drop-outs, snow, and the letters of the flight computer
//   lens(x, y, asp)     where a place of the flat picture (-1..1, y up) ends up behind the round lens
//   new Osd(game)       those letters as a small canvas: osd.paint(drone, mode, aspect) -> true when they have changed (ui/overlay.js shows osd.c on pages without WebGL)
// The body itself is left out by render/view.js (game.pilot = its id, set by the mode in ui/modes.js). The red squares around enemy drones are drawn by ui/overlay.js.
import * as THREE from 'three';
import { Pass } from './outline.js';
import { t, nameOfKind, addText } from '../ui/text.js';
const { sin, cos, tan, atan2, exp, sqrt, hypot, max, min, round, floor, PI } = Math, mix = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => atan2(sin(a), cos(a));
const FOV = 92, NOSE = .22, HAZE = 210; // degrees from top to bottom (about 118 from left to right on a wide screen); metres from the middle of the body to the lens; metres after which two thirds of the colours are gone
addText({ 'act.fpv.hand': 'Manual', 'act.fpv.home': 'Home', 'act.fpv.alt': 'Alt', 'act.fpv.spd': 'Spd', 'act.fpv.low': 'LOW BATTERY' });

// ---------------------------------------------------------------- lens
const IN = .80, OUT = .20; // the middle is enlarged, the corners stay where they are
export function lens(x, y, asp) { const n = asp * asp + 1, q = sqrt((x * x * asp * asp + y * y) / n); if (q < 1e-5) return [x / IN, y / IN]; let r = q / IN; for (let i = 0; i < 5; i++) r -= (r * (IN + OUT * r * r) - q) / (IN + 3 * OUT * r * r); return [x * r / q, y * r / q]; }

// ---------------------------------------------------------------- letters: five by seven dots, seven signs for seven rows after each letter
const FONT = "AEHHVHHHBUHHUHHUCEHGGGHEDUHHHHHUEVGGUGGVFVGGUGGGGEHGNHHEHHHHVHHHIE44444EJ72222ICKHIKOKIHLGGGGGGVMHRLLHHHNHPPLJJHOEHHHHHEPUHHUGGGQEHHHLIDRUHHUKIHSFGGE11UTV444444UHHHHHHEVHHHHHA4WHHHLLRHXHHA4AHHYHHA4444ZV1248GV0EHJLPHE14C4444E2EH168GV3EH161HE426AIV225VGU11HE668GUHHE7V1248888EHHEHHE9EHHF12C.00000CC:0CC0CC0-000E000+044V440%OP248J3/01248G0'4480000!4444404*0EVVVE0", H = 270, STEP = 8;
export class Osd {
  constructor(game) { this.game = game; this.c = document.createElement('canvas'); this.c.height = H; this.G = new Map(); this.sig = ''; this.bits = {}; for (let i = 0; i < FONT.length; i += 8) this.bits[FONT[i]] = [...FONT.slice(i + 1, i + 8)].map(c => parseInt(c, 32)); }
  // One letter with its dark rim. Signs that are not in the table (Chinese, Cyrillic) are taken from the normal font and cut into dots
  glyph(ch) {
    let g = this.G.get(ch); if (g) return g; const B = this.bits[ch] || this.bits[ch.normalize('NFD')[0]], P = []; let w = 5, h = 7; if (B) B.forEach((r, y) => { for (let x = 0; x < 5; x++) if (r >> (4 - x) & 1) P.push([x, y]); }); else { w = h = 12; const q = document.createElement('canvas'); q.width = q.height = 12; const c = q.getContext('2d', { willReadFrequently: true }); c.font = '12px "Noto Sans SC", "Microsoft YaHei", sans-serif'; c.textBaseline = 'middle'; c.fillText(ch, 0, 6.5); w = clamp(Math.ceil(c.measureText(ch).width), 4, 12); const d = c.getImageData(0, 0, 12, 12).data; for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) if (d[(y * 12 + x) * 4 + 3] > 105) P.push([x, y]); }
    const q = document.createElement('canvas'); q.width = w + 2; q.height = h + 2; const c = q.getContext('2d'); c.fillStyle = 'rgba(0,0,0,.8)'; const rim = new Set(); for (const [x, y] of P) for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) rim.add((y + b) * 64 + x + a); for (const v of rim) c.fillRect(v % 64, v >> 6, 1, 1); c.fillStyle = '#ffffff'; for (const [x, y] of P) { c.clearRect(x + 1, y + 1, 1, 1); c.fillRect(x + 1, y + 1, 1, 1); } g = { q, w, h, step: B ? STEP : w + 1 }; this.G.set(ch, g); return g;
  }
  text(s, x, y, at = 0) { const L = [...String(s).toUpperCase()].map(c => c === ' ' ? { step: STEP - 1 } : this.glyph(c)); let W = -2; for (const g of L) W += g.step; x = round(at < 0 ? x : at > 0 ? x - W : x - W / 2); for (const g of L) { if (g.q) this.x.drawImage(g.q, x - 1, round(y - (g.h - 7) / 2) - 1); x += g.step; } return W; }
  paint(d, m, asp) {
    const g = this.game, w = g.w, W = round(H * clamp(asp, 1, 3.6)), T = performance.now(), on = floor(T / 260) % 2 || g.cam.reduced, L = []; let bat = -1; if (this.c.width !== W) { this.c.width = W; this.x = this.c.getContext('2d'); this.sig = ''; }
    if (m?.out) L.push([t('act.fpv.lost'), W / 2, H / 2 - 3, 0]); else if (d) {
      const op = w.byId.get(d.op), sq = op?.sq || w.byId.get(d.sq), f = g.nameOf || g.ui?.nameOf, S = w.map.size, lq = clamp(d.lq ?? 1, 0, 1), alt = max(0, d.h - w.map.hAt(clamp(d.x, 0, S), clamp(d.y, 0, S))), v = clamp(d.bat ?? 1, 0, 1), s = floor(d.t || 0), bad = d.jam > .12 ? 'jam' : lq < .3 ? 'weak' : v < .15 ? 'low' : ''; bat = v;
      if (sq?.kind) L.push([nameOfKind(sq.kind), W / 2, 10, 0]); if (op && f) L.push(['* ' + f(op), W / 2, 23, 0]); L.push(['LQ ' + min(99, round(lq * 104)), W - 14, 10, 1], ['-' + round(51 + (1 - lq) * 47), W - 14, 23, 1], [t('act.fpv.hand'), 22, 160, -1], [(3.3 + .87 * v).toFixed(2) + 'V', 22, 181, -1], [round(v * 100) + '%', 22, 202, -1], [floor(s / 60) + ':' + String(s % 60).padStart(2, '0'), 22, 223, -1]);
      if (op) L.push([t('act.fpv.home') + ' ' + round(hypot(d.x - op.x, d.y - op.y)) + 'M', W - 14, 190, 1]); L.push([t('act.fpv.spd') + ' ' + round((d.spd || 0) * 3.6), W - 14, 206, 1], [t('act.fpv.alt') + ' ' + round(alt) + 'M', W - 14, 222, 1]); if (bad && on) L.push([t('act.fpv.' + bad), W / 2, 74, 0]);
    }
    const s = L.join('|'); if (s === this.sig) return false; this.sig = s; const c = this.x; c.clearRect(0, 0, W, H); for (const l of L) this.text(...l); if (bat >= 0) { /* battery and cross-hair */ const y = 181, n = round(clamp(bat, 0, 1) * 4); c.fillStyle = 'rgba(0,0,0,.8)'; c.fillRect(10, y - 2, 8, 11); c.fillStyle = '#ffffff'; c.fillRect(13, y - 1, 2, 1); c.fillRect(11, y, 6, 8); c.clearRect(12, y + 1, 4, 6); c.fillStyle = '#ffffff'; c.fillRect(12, y + 1 + 6 - round(n * 1.5), 4, round(n * 1.5)); const X = round(W / 2), Y = H / 2; for (const [col, o] of [['rgba(0,0,0,.62)', 1], ['#ffffff', 0]]) { c.fillStyle = col; for (const [a, b, e, f] of [[-14, 0, 7, 1], [7, 0, 7, 1], [0, 4, 1, 4], [0, 0, 1, 1]]) c.fillRect(X + a - o, Y + b - o, e + 2 * o, f + 2 * o); } } return true;
  }
}

// ---------------------------------------------------------------- shaders
const AIR = /* glsl */`
uniform vec3 uSunDir, uSunCol, uSkyCol, uGndCol, uEye; uniform sampler2D uNoise;
vec3 air(vec3 d){ float u = max(d.y, 0.0), s = max(dot(d, uSunDir), 0.0); vec3 c = mix(uSkyCol * 1.45 + uSunCol * 0.11, uSkyCol * vec3(0.78, 0.96, 1.20) + uSunCol * 0.04, 1.0 - exp(-u * 2.4)); return c + uSunCol * (0.05 * pow(s, 5.0) + 0.14 * pow(s, 48.0)); }
`;
const SKY = AIR + /* glsl */`
uniform vec3 uR, uU, uF; in vec2 vP; out vec4 o;
void main(){
  vec3 d = normalize(uF + uR * vP.x + uU * vP.y), c = air(d);
  if (d.y > 0.0) { vec2 q = d.xz / (d.y + 0.10); float n = texture(uNoise, q * 0.045 + 0.3).r * 0.62 + texture(uNoise, q * 0.13).g * 0.38; c = mix(c, uSkyCol * 1.5 + uSunCol * 0.17, smoothstep(0.46, 0.74, n) * smoothstep(0.02, 0.22, d.y) * 0.5); }
  else { float L = max(uEye.y + 1.0, 2.0) / max(-d.y, 0.002); vec2 p = uEye.xz + d.xz * L; float n = texture(uNoise, p * 0.004).r * 0.6 + texture(uNoise, p * 0.03).g * 0.4; c = mix(uGndCol * (1.5 + 1.3 * n) + uSunCol * vec3(0.030, 0.034, 0.012), c, 1.0 - exp(-pow(L / ${HAZE}.0, 1.5))); } // the country goes on behind the edge of the map
  o = vec4(c, 1.0);
}`;
const VIDEO = AIR + /* glsl */`
uniform sampler2D tC, tB, tD, tO; uniform mat4 uInv; uniform vec2 uRes; uniform float uExposure, uTick, uBad, uLost, uRoll, uCalm;
float h1(float n){ return fract(sin(n * 127.1 + 1.7) * 43758.5453); }
float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 aces(vec3 v){ v = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * v; vec3 a = v * (v + 0.0245786) - 0.000090537, b = v * (0.983729 * v + 0.4329510) + 0.238081; return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * (a / b), 0.0, 1.0); }
// the scene at one point, with the haze between lens and ground; fire shines through it
vec3 scene(vec2 uv){ vec3 c = texture(tC, uv).rgb + texture(tB, uv).rgb * 0.5; float z = texture(tD, uv).r; if (z < 1.0) { vec4 p = uInv * vec4(vec3(uv, z) * 2.0 - 1.0, 1.0); vec3 w = p.xyz / p.w - uEye; float L = length(w), k = 1.0 - exp(-pow(L / ${HAZE}.0, 1.5)), hot = smoothstep(2.4, 6.0, max(c.r, max(c.g, c.b))); c = mix(c, air(normalize(vec3(w.x, 0.02 * L, w.z))), k * (1.0 - hot * 0.85)); } c = aces(c * uExposure * 1.6); return pow(c, vec3(1.0 / 2.2)); }
// letters: every dot of the small canvas becomes a square with sharp edges, in every size of picture
vec4 dots(vec2 uv){ vec2 n = vec2(textureSize(tO, 0)), p = uv * n - 0.5, i = floor(p), f = clamp((p - i - 0.5) * uRes.y / n.y + 0.5, 0.0, 1.0); return texture(tO, (i + f + 0.5) / n); }
// blade of a propeller at the rim of the picture
float blade(vec2 p, vec2 a, vec2 b){ vec2 q = b - a; float k = clamp(dot(p - a, q) / dot(q, q), 0.0, 1.0), w = mix(0.0046, 0.0014, k), d = length(p - a - q * k); return (1.0 - smoothstep(w * 0.5, w * 1.6, d)) * mix(0.50, 0.62, k); }
void main(){
  vec2 u0 = vUv, s0 = u0 * 2.0 - 1.0; float asp = uRes.x / uRes.y, bad = uBad, f = uTick, line = floor(u0.y * 243.0);
  // lines out of step, whole bands of them when the link gets weak; the picture rolls through once at the start
  float band = step(1.0 - bad * 0.30, h2(vec2(floor(u0.y * 17.0 + h1(f) * 3.0), f))), slip = (h2(vec2(line, f)) - 0.5) * (0.0012 + 0.010 * bad * bad + 0.055 * bad * band); u0.x += slip; float roll = uRoll * uRoll, y1 = u0.y + roll * 0.95, seam = roll > 0.002 ? 1.0 - smoothstep(0.0, 0.035, abs(fract(y1 + 0.5) - 0.5)) : 0.0; u0.y = fract(y1); vec2 s = u0 * 2.0 - 1.0;
  vec2 q = s * vec2(asp, 1.0); float r2 = dot(q, q) / (asp * asp + 1.0); vec2 uv = s * (${IN} + ${OUT} * r2) * 0.5 + 0.5;
  float e = (0.25 + 4.6 * bad) / 1920.0; /* sharp as long as the link is good */ vec3 a = scene(uv), l = scene(uv - vec2(e, 0.0)), r = scene(uv + vec2(e, 0.0)), c = vec3(mix(a.r, r.r, 0.6), (a.g * 2.0 + l.g + r.g) * 0.25, mix(a.b, l.b, 0.6));
  // cheap sensor: little contrast, pale colours, nothing really black; less colour with every step the link loses
  float Y = dot(c, vec3(0.30, 0.59, 0.11)); c = mix(vec3(Y), c, mix(0.86, 0.12, smoothstep(0.25, 0.95, bad))); c = (c * 0.80 + 0.105) * vec3(0.965, 1.0, 0.915);
  float v = length(s * vec2(0.86, 0.90)); c = mix(c, vec3(0.040, 0.046, 0.036), smoothstep(0.72, 1.15, v));
  float j = uCalm > 0.5 ? 0.0 : (h1(f) - 0.5) * 0.006; c = mix(c, vec3(0.80, 0.83, 0.78), max(blade(s * vec2(asp, 1.0), vec2(-asp * 1.02, 0.53 + j), vec2(-asp * 0.67, 0.72 + j)), blade(s * vec2(asp, 1.0), vec2(asp * 1.02, 0.50 - j), vec2(asp * 0.70, 0.70 - j))));
  vec4 T = dots(u0); c = mix(c, vec3(0.86, 0.88, 0.84) * T.rgb, T.a * 0.94);
  // drop-outs: short bright dashes, more and longer ones the weaker the link is
  float p = h2(vec2(line, f + 3.0)), n = 0.004 + 0.62 * bad * bad; for (int i = 0; i < 2; i++) { float k = float(i) * 0.5, x = h2(vec2(line + k, f * 1.37)), w = 0.006 + 0.075 * h2(vec2(line + k, f * 0.71)) * (0.3 + bad); if (fract(p + k) < n && u0.x > x && u0.x < x + w) c = mix(c, vec3(0.86, 0.90, 0.85) * (0.75 + 0.35 * h2(vec2(line, k))), 0.72 * (1.0 - (u0.x - x) / w * 0.6)); }
  // noise all over, coloured snow from the bottom upwards when hardly anything arrives, only snow when the link is gone
  vec2 g = floor(gl_FragCoord.xy / max(1.0, uRes.y / 540.0)); vec3 N = vec3(h2(g + f * 1.13), h2(g.yx + f * 1.71), h2(g + f * 2.93 + 7.0)); c += (N.x - 0.5) * (0.060 + 0.20 * bad); float k = smoothstep(0.62, 1.0, bad), S = k * smoothstep(k * 0.80, k * 0.80 - 0.16, vUv.y + (h2(vec2(floor(vUv.y * 40.0), f)) - 0.5) * 0.16) * 0.74; S = max(S, uLost * 0.93); c = mix(c, mix(vec3(N.x), N, 0.30 * (1.0 - uLost)) * 0.78 + 0.08, S);
  c = mix(c, vec3(0.03), seam * 0.9); c *= 0.965 + 0.035 * cos(vUv.y * 1130.97); if (uCalm < 0.5) c *= 1.0 + (h1(f + 0.5) - 0.5) * (0.016 + 0.07 * bad);
  if (uLost > 0.0) { T = dots(vUv); c = mix(c, T.rgb * 0.95, T.a * uLost); }
  o = vec4(c, 1.0);
}`;
const TRI = new THREE.BufferGeometry(); TRI.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));

export class DroneCam {
  constructor(gfx, game) { this.g = gfx; this.game = game; this.cam = new THREE.PerspectiveCamera(FOV, 1.78, .1, 1500); this.cam.matrixAutoUpdate = false; this.t = 0; this.id = 0; this.f = new THREE.Vector3(); this.u = new THREE.Vector3(); this.r = new THREE.Vector3(); }
  // Sky, picture pass and letters are only made for the first flight
  build() {
    const g = this.g, U = g.U, v3 = () => ({ value: new THREE.Vector3() }), A = this.A = { uSunDir: U.uSunDir, uSunCol: U.uSunCol, uSkyCol: U.uSkyCol, uGndCol: U.uGndCol, uNoise: U.uNoise, uEye: v3() };
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...A, uR: v3(), uU: v3(), uF: v3() }, vertexShader: 'out vec2 vP; void main(){ vP = position.xy; gl_Position = vec4(position.xy, 0.9999999, 1.0); }', fragmentShader: SKY, depthWrite: false }); this.sky = new THREE.Mesh(TRI, m); this.sky.frustumCulled = false; this.sky.renderOrder = -1e4; this.sky.visible = false; g.scene.add(this.sky);
    this.osd = new Osd(this.game); this.tO = new THREE.CanvasTexture(this.osd.c); this.tO.minFilter = this.tO.magFilter = THREE.LinearFilter; this.tO.generateMipmaps = false; this.pass = new Pass(g);
    this.mv = this.pass.material(VIDEO, { ...A, tC: { value: null }, tB: { value: null }, tD: { value: null }, tO: { value: this.tO }, uInv: { value: new THREE.Matrix4() }, uRes: { value: new THREE.Vector2() }, uExposure: U.uExposure, uTick: { value: 0 }, uBad: { value: 0 }, uLost: { value: 0 }, uRoll: { value: 0 }, uCalm: { value: 0 } }, { transparent: false, blending: THREE.NoBlending });
  }
  update(dt) {
    const g = this.g, G = this.game, m = G.mode?.k === 'fpv' ? G.mode : null; if (!m) { if (g.fpv === this.cam) g.fpv = null; if (this.sky) this.sky.visible = false; this.id = 0; return; } const d = m.body?.(); if (!d) return; // shot down or gone off: the last picture stays while the noise runs
    if (!this.sky) this.build(); if (this.id !== d.id) { this.born = performance.now(); this.bad = 0; }
    const c = this.cam, a = G.alpha ?? 1, yaw = d.pdir + wrap(d.dir - d.pdir) * a, k = this.id === d.id ? 1 - exp(-dt * 13) : 1; this.id = d.id; this.look = mix(this.look ?? d.look, d.look, k); this.roll = mix(this.roll ?? d.roll, d.roll, k); this.t += dt; const w = (.0015 + d.spd * .00022) * (G.cam.reduced ? 0 : 1), T = this.t, p = this.look + w * (sin(T * 31) + sin(T * 47.3)), y = yaw + w * (sin(T * 27.1 + 1) + sin(T * 53)), r = this.roll * .75 + w * sin(T * 38);
    const { f, u, r: s } = this; f.set(cos(y) * cos(p), sin(p), sin(y) * cos(p)); u.set(-cos(y) * sin(p), cos(p), -sin(y) * sin(p)); s.crossVectors(f, u); u.multiplyScalar(cos(r)).addScaledVector(s, sin(r)); s.crossVectors(f, u); c.matrix.makeBasis(s, u, this.b ||= new THREE.Vector3()); const M = c.matrix.elements; M[8] = -f.x; M[9] = -f.y; M[10] = -f.z; M[12] = mix(d.px, d.x, a) + f.x * NOSE; M[13] = mix(d.ph, d.h, a) + max(0, f.y * NOSE) + .04; M[14] = mix(d.py, d.y, a) + f.z * NOSE; c.position.set(M[12], M[13], M[14]); c.quaternion.setFromRotationMatrix(c.matrix); c.matrixWorldNeedsUpdate = true;
    const asp = g.w / g.h, h = tan(FOV * PI / 360); if (c.aspect !== asp) { c.aspect = asp; c.updateProjectionMatrix(); } c.updateMatrixWorld(true); c.matrixWorldInverse.copy(c.matrixWorld).invert(); const U = g.U; g.fpv = c; U.uPersp.value = 1; U.uCamPos.value.copy(c.position); U.uViewDir.value.copy(f).negate(); U.uPxM.value = g.h * g.pixelRatio / (2 * h) / 16; // detail as for things 16 m away
    const q = this.sky.material.uniforms; this.sky.visible = true; q.uR.value.copy(s).multiplyScalar(h * asp); q.uU.value.copy(u).multiplyScalar(h); q.uF.value.copy(f); this.A.uEye.value.copy(c.position); const lq = clamp(d.lq ?? 1, 0, 1); this.bad = mix(this.bad, max(clamp((.82 - lq) / .68, 0, 1), d.jam > .05 ? .3 + .6 * d.jam : 0), 1 - exp(-dt * 5));
  }
  after() {
    const g = this.g, G = this.game, P = g.post, m = G.mode; if (g.fpv !== this.cam || m?.k !== 'fpv' || !P?.main || !this.mv) return; const T = performance.now(), u = this.mv.uniforms, c = this.cam, calm = G.cam.reduced, W = this.osd.c.width; if (this.osd.paint(m.body?.(), m, g.w / g.h)) { if (this.osd.c.width !== W) this.tO.dispose(); this.tO.needsUpdate = true; }
    u.tC.value = P.main.texture; u.tB.value = P.bl[0].texture; u.tD.value = P.dt; u.uInv.value.copy(c.projectionMatrix).multiply(c.matrixWorldInverse).invert(); u.uRes.value.set(P.w, P.h); u.uTick.value = floor(T / (calm ? 420 : 40)) % 997; u.uBad.value = this.bad; u.uLost.value = m.out ? clamp((T - m.out) / 160, 0, 1) : 0; u.uRoll.value = calm ? 0 : clamp(1 - (T - this.born) / 480, 0, 1); u.uCalm.value = calm ? 1 : 0; this.pass.run(this.mv);
  }
  dispose() { if (this.g.fpv === this.cam) this.g.fpv = null; if (this.sky) { this.g.scene.remove(this.sky); this.sky.material.dispose(); this.mv.dispose(); this.tO.dispose(); this.sky = null; } }
}
