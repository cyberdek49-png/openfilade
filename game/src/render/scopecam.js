// What is seen through a lens: the scope of a sniper, the sight of a launcher or of a tank gun (game.mode.k === 'scope' | 'sight', ui/hand.js). Two pictures: daylight as in the normal view, only long and narrow, and warmth (thermal.js).
//   const sc = new ScopeCam(gfx, game);
//   sc.place()      camera, sky and what the layers of the scene have to know. The mode calls it before view.frame(), so that everything is chosen for the picture that is really drawn; update() once more when the world has moved on
//   sc.after()      after gfx.render(): the picture through the lens. What stands close by is out of focus, the rest stays as sharp as the screen allows; the black tube round it; after a shot the picture jumps
//   frame(w, h)     the shape of the picture on the screen: { x, y middle, r radius, b half height, k rounding of the corners }: a circle cut off at the top and at the bottom. The marks in the lens (ui/reticle.js) use the same numbers
// The mode says where to look, mode.eye = { x, y, z: the eye in metres (z = height), yaw, pitch, roll: radians, h: tan of half the angle from top to bottom, far: metres to what is in the cross-hair, near: metres in front of the lens that are left out,
//   heat: 1 = warmth, pal: colours of it, zone: 1 = head and shoulders of enemies marked, close: 1 = something stands so close that its edge has to be soft, kick: 0..1 shake after a shot, dark: 0..1 the eye is off the lens, sx, sy: how far the shadow of the tube has moved, tint: [r, g, b] of the glass }
// gfx.fpv.look = { x, y, z, r: the ground that is looked at, cx, cz, half: middle and half size of the square that holds everything up to there }: grass, crops, prints and the shadows of trees are made for it instead of for the place of the camera; gfx.fpv.lit = which part of it gets shadows; gfx.fpv.sees(x, z) = lies in front of the lens; gfx.U.uPersp = how many times nearer everything looks than from a drone: plants keep their detail as far out as the lens carries
import * as THREE from 'three';
import { Pass } from './outline.js';
import { Thermal } from './thermal.js';
import { Sky, AIR } from './dronecam.js';
const { sin, cos, tan, min, max, PI } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const LENS = new Set(['scope', 'sight']);
export function frame(w, h) { const r = min(h * .80, w * .462), b = min(h * .472, r * .92); return { x: w / 2, y: h / 2, r, b, k: h * .10 }; }

const FRAG = AIR + /* glsl */`
uniform sampler2D tC; uniform highp sampler2D tD; uniform mat4 uInv; uniform vec4 uShape; uniform vec2 uRes, uShift, uClip; uniform vec3 uTint; uniform float uFocus, uSoft, uClose, uKick, uDark, uHeat, uT, uExposure;
float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 aces(vec3 v){ v = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * v; vec3 a = v * (v + 0.0245786) - 0.000090537, b = v * (0.983729 * v + 0.4329510) + 0.238081; return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * (a / b), 0.0, 1.0); }
float away(vec2 u){ float z = texture(tD, u).r; return uClip.x * uClip.y / max(uClip.y - z * (uClip.y - uClip.x), 1e-4); }
// radius in pixels over which a point at this distance is spread: nothing behind the target, more and more in front of it
float soft(float L){ return clamp(uSoft * (1.0 / L - 1.0 / uFocus) - 1.2, 0.0, 30.0); }
// Daylight: haze between the lens and what is seen, fire shines through it
vec3 at(vec2 u){ vec3 c = texture(tC, u).rgb; if (uHeat > 0.5) return c; float z = texture(tD, u).r; if (z < 1.0) { vec4 p = uInv * vec4(vec3(u, z) * 2.0 - 1.0, 1.0); vec3 w = p.xyz / p.w - uEye; float L = length(w), k = 1.0 - exp(-pow(L / 950.0, 1.5)), l = max(c.r, max(c.g, c.b)); vec3 a = pow(aces(air(normalize(vec3(w.x, 0.02 * L, w.z))) * uExposure * 1.25), vec3(1.0 / 2.2)); c = mix(c, a, k * (1.0 - 0.7 * smoothstep(0.93, 1.0, l))); } return c; }
float tube(vec2 p){ vec2 q = vec2(length(p) - uShape.x, abs(p.y) - uShape.y) + uShape.z; return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - uShape.z; } // below 0 inside
void main(){
  vec2 px = 1.0 / uRes, uv = vUv, p = (uv - 0.5) * uRes; float d = tube(p); if (d > uShape.w) { o = vec4(0.0, 0.0, 0.0, 1.0); return; }
  float own = soft(away(uv)); vec3 c = at(uv);
  if (own > 0.4) { float w = 1.0; for (int i = 0; i < 18; i++) { float a = float(i) * 2.399963 + 0.7, r = sqrt((float(i) + 0.5) / 18.0) * own; vec2 u = uv + vec2(cos(a), sin(a)) * r * px; float k = smoothstep(0.25, 0.75, soft(away(u)) / own); c += at(u) * k; w += k; } c /= w; }
  if (uClose > 0.5) { // the edge of something close by has no line, it is laid over what is behind it
    vec3 s = vec3(0.0); float w = 0.0; const float R = 26.0; for (int i = 0; i < 30; i++) { float a = float(i) * 2.399963, r = sqrt((float(i) + 0.5) / 30.0) * R; vec2 u = uv + vec2(cos(a), sin(a)) * r * px; float q = soft(away(u)); if (q > own + 3.0) { float k = smoothstep(r - 2.0, r + 2.0, q) * min(1.0, R * R / (q * q)) / 30.0; s += at(u) * k; w += k; } } if (w > 0.0) c = mix(c, s / w, min(1.0, w * 1.15)); }
  if (uKick > 0.01) { float w = 1.0; for (int i = 1; i <= 8; i++) { float k = (float(i) / 8.0 - 0.5) * uKick * 0.055; c += at(uv + vec2(k * 0.25, k)); w += 1.0; } c /= w; }
  // glass: a little colour, a little darker towards the rim, where red and blue no longer meet
  float rim = smoothstep(-uShape.y * 0.55, 0.0, d); if (uHeat < 0.5) { vec2 n = p / max(length(p), 1.0) * px * uRes.y / 1080.0 * 1.6 * rim; if (rim > 0.05) { c.r = mix(c.r, at(uv - n).r, 0.8); c.b = mix(c.b, at(uv + n).b, 0.8); } c = c * uTint; c = clamp((c - 0.5) * 1.06 + 0.5, 0.0, 1.0); } c *= 1.0 - 0.34 * rim * rim;
  // the tube: a soft black edge, and the shadow that wanders in from one side when the eye is not right behind the lens
  float s = tube(p - uShift), edge = uHeat > 0.5 ? uShape.z * 1.05 : uShape.z * 0.42; c *= 1.0 - smoothstep(-edge, uShape.w * 0.6, max(d, s)); c *= 1.0 - uDark;
  o = vec4(max(c + (h2(gl_FragCoord.xy + fract(uT) * 97.0) - 0.5) * 0.006, 0.0), 1.0);
}`;

export class ScopeCam {
  constructor(gfx, game) { this.g = gfx; this.game = game; this.cam = new THREE.PerspectiveCamera(10, 1.78, 1, 1600); this.cam.matrixAutoUpdate = false; this.f = new THREE.Vector3(); this.u = new THREE.Vector3(); this.r = new THREE.Vector3(); this.b = new THREE.Vector3(); this.on = false; this.focus = { x: 0, y: 0, z: 0, r: 40 }; this.size = [0, 0]; this.lit = (a, b) => this.light(a, b); }
  // The shader is made behind the loading screen (render/warm.js finds this.mv), sky and picture store with the first look
  build() {
    const g = this.g, U = g.U; this.sky = new Sky(g); this.th = new Thermal(g, this.game); this.pass = new Pass(g); const v = (x, y) => ({ value: new THREE.Vector2(x, y) });
    this.mv = this.pass.material(FRAG, { uSunDir: U.uSunDir, uSunCol: U.uSunCol, uSkyCol: U.uSkyCol, uGndCol: U.uGndCol, uNoise: U.uNoise, uEye: { value: new THREE.Vector3() }, tC: { value: null }, tD: { value: null }, uInv: { value: new THREE.Matrix4() }, uShape: { value: new THREE.Vector4() }, uRes: v(1, 1), uShift: v(0, 0), uClip: v(1, 1000), uTint: { value: new THREE.Vector3(1, 1, 1) }, uFocus: { value: 100 }, uSoft: { value: 0 }, uClose: { value: 0 }, uKick: { value: 0 }, uDark: { value: 0 }, uHeat: { value: 0 }, uT: { value: 0 }, uExposure: U.uExposure }, { transparent: false, blending: THREE.NoBlending });
  }
  get eye() { const m = this.game.mode; return m && LENS.has(m.k) && m.eye || null; }
  place() {
    const e = this.eye, g = this.g; if (!e) { this.leave(); return false; } if (!this.sky) this.build(); const c = this.cam, U = g.U, asp = g.w / g.h, { f, u, r: s } = this, y = e.yaw, p = e.pitch, r = e.roll || 0;
    f.set(cos(y) * cos(p), sin(p), sin(y) * cos(p)); u.set(-cos(y) * sin(p), cos(p), -sin(y) * sin(p)); s.crossVectors(f, u); if (r) { u.multiplyScalar(cos(r)).addScaledVector(s, sin(r)); s.crossVectors(f, u); } c.matrix.makeBasis(s, u, this.b); const M = c.matrix.elements; M[8] = -f.x; M[9] = -f.y; M[10] = -f.z; M[12] = e.x; M[13] = e.z; M[14] = e.y; c.position.set(e.x, e.z, e.y); c.quaternion.setFromRotationMatrix(c.matrix); c.matrixWorldNeedsUpdate = true;
    const fov = Math.atan(e.h) * 360 / PI, near = clamp(e.near || 1.4, .3, 40); if (c.aspect !== asp || c.fov !== fov || c.near !== near) { c.aspect = asp; c.fov = fov; c.near = near; c.updateProjectionMatrix(); } c.updateMatrixWorld(true); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    const far = clamp(e.far || 150, 12, 900), F = this.focus, W = far * e.h * asp, R = clamp(far * 1.7 + 30, 90, 330); F.x = e.x + f.x * far; F.z = e.y + f.z * far; F.y = e.z + f.y * far; F.back = 26 + 3.2 * W; F.front = min(far * .8, 12 + 1.8 * W); F.r = clamp(max(F.back, F.front, W), 24, 160); F.cx = e.x + cos(y) * R / 2; F.cz = e.y + sin(y) * R / 2; F.half = R / 2 + 12; F.far = far; F.w = e.h * asp; F.yaw = y; g.fpv = c; c.look = F; c.lit = this.lit; c.sees = (x, z, q = 3) => { const dx = x - e.x, dz = z - e.y, on = dx * cos(e.yaw) + dz * sin(e.yaw), off = Math.abs(dz * cos(e.yaw) - dx * sin(e.yaw)); return on > -q && off < on * e.h * asp * 1.1 + q; };
    U.uPersp.value = max(1, 1.035 / e.h * .30); U.uCamPos.value.copy(c.position); U.uViewDir.value.copy(f).negate(); U.uPxM.value = g.h * g.pixelRatio / (2 * e.h) / clamp(far, 20, 160); this.sky.set(c, f, u, s, e.h, asp); this.th.on(e.heat ? 1 : 0); this.on = true; return true;
  }
  // Shadows: the strip of ground before and behind the place the lens rests on, seen from the sun: middle and half size along the two axes of its picture. As small as possible so that they are sharp, and in steps so that they do not tremble while the lens moves
  light(xAx, yAx) {
    const F = this.focus, c = cos(F.yaw), s = sin(F.yaw); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [d, w] of [[-F.front, (F.far - F.front) * F.w + 4], [F.back, (F.far + F.back) * F.w + 4]]) for (const k of [-w, w]) for (const h of [-3, 9]) { const x = F.x + c * d - s * k, z = F.z + s * d + c * k, y = F.y + h, a = x * xAx.x + y * xAx.y + z * xAx.z, b = x * yAx.x + y * yAx.y + z * yAx.z; x0 = min(x0, a); x1 = max(x1, a); y0 = min(y0, b); y1 = max(y1, b); }
    const fit = (i, d) => { const B = this.size; d = min(d / 2 + 2, 170); if (d > B[i] || d < B[i] * .78) B[i] = Math.pow(1.09, Math.ceil(Math.log(d) / Math.log(1.09))); return B[i]; }; return [(x0 + x1) / 2, (y0 + y1) / 2, fit(0, x1 - x0), fit(1, y1 - y0)];
  }
  leave() { if (!this.on) return; this.on = false; if (this.g.fpv === this.cam) this.g.fpv = null; this.sky?.hide(); this.th?.on(0); this.g.post.out = null; }
  update() { if (!this.eye) { this.leave(); return; } this.game.mode.look?.(); this.place(); const P = this.g.post; if (P?.main) { if (!this.rt || this.rt.width !== P.w || this.rt.height !== P.h) { this.rt?.dispose(); this.rt = new THREE.WebGLRenderTarget(P.w, P.h, { type: THREE.UnsignedByteType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); } P.out = this.rt; } }
  after() {
    const e = this.eye, g = this.g, P = g.post, c = this.cam; if (!e || !this.rt || g.fpv !== c || !P.main) return; const T = performance.now() / 1000, u = this.mv.uniforms, S = frame(P.w, P.h); if (e.heat) this.th.pass(P.main.texture, P.dt, c, this.rt, { w: P.w, h: P.h, pal: e.pal || 'white', zone: e.zone ?? 1, t: T, grain: this.game.cam.reduced ? .25 : .8, near: 1 });
    u.tC.value = this.rt.texture; u.tD.value = P.dt; u.uInv.value.copy(c.projectionMatrix).multiply(c.matrixWorldInverse).invert(); u.uEye.value.copy(c.position); u.uShape.value.set(S.r, S.b, S.k, P.h * .012); u.uRes.value.set(P.w, P.h); u.uShift.value.set((e.sx || 0) * P.h, (e.sy || 0) * P.h); u.uClip.value.set(c.near, c.far); if (e.tint) u.uTint.value.set(...e.tint); u.uFocus.value = clamp(e.far || 150, 12, 900); u.uSoft.value = .010 * P.h / (2 * e.h); u.uClose.value = e.close ? 1 : 0; u.uKick.value = this.game.cam.reduced ? 0 : e.kick || 0; u.uDark.value = clamp(e.dark || 0, 0, 1); u.uHeat.value = e.heat ? 1 : 0; u.uT.value = this.game.cam.reduced ? 0 : T % 61; this.pass.run(this.mv);
  }
  // Point of the world -> pixel of the page: [x, y, metres in front of the lens] or null when it lies behind it
  project(x, y, h) { const c = this.cam, V = c.matrixWorldInverse.elements, a = V[0] * x + V[4] * h + V[8] * y + V[12], b = V[1] * x + V[5] * h + V[9] * y + V[13], z = -(V[2] * x + V[6] * h + V[10] * y + V[14]); if (z < .5) return null; const k = this.g.h / (2 * tan(c.fov * PI / 360)) / z; return [this.g.w / 2 + a * k, this.g.h / 2 - b * k, z]; }
  dispose() { this.leave(); this.sky?.dispose(); this.mv?.dispose(); this.rt?.dispose(); this.sky = null; }
}
