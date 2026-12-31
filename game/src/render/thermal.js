// The thermal picture: what is warm shines, all the rest is dark grey. For the second eye of the drones (dronecam.js, livecam.js) and for night sights.
//   const th = new Thermal(gfx, game)       one for the whole battle: every further `new` gives the same one back
//   th.on(1) ... th.on(0)                   BEFORE view.frame() fills the layers (e.g. in tick() of a mode). From then on every shader writes warmth instead of light (uHeat, shaders.js) and post.js stops after the effects:
//                                           red = how warm: 0 sky, .1 to .3 ground, .8 cloth, 1 skin, more = fire;  green = head and shoulders of a living enemy
//   th.track(w)                             once for every picture: remembers which engines have run and which guns have fired
//   th.pass(src, depth, camera, target, o)  the finished picture. src, depth: what was drawn (gfx.post.main.texture, gfx.post.dt), target: null = screen
//                                           o = { w, h: size in pixels, pal: 'white' | 'black' | 'green', zone: 0..1 mark living enemies red, grain: 0..1, t: seconds, near: 0..1 how far the foreground sinks into the dark }
// The men are drawn by the same call as always, at full size and with smooth edges, so they stay sharp in every enlargement.
import * as THREE from 'three';
import { Pass } from './outline.js';
const { exp, min, max, abs } = Math, PAL = { white: 0, black: 1, green: 2 };
const LONG = new Set(['m249', 'm240', 'pkm']); // barrels that fire long bursts get really hot
const GUN = /^(gun|barrels|rockets|launcher)/, BODY = /^(hull|main)$/;

const FRAG = /* glsl */`
uniform sampler2D tC; uniform highp sampler2D tD; uniform mat4 uInv; uniform vec3 uEye; uniform vec2 uRes; uniform float uT, uPal, uZone, uGrain, uNear;
float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float at(vec2 u){ return min(texture(tC, u).r, 1.1); }
void main(){
  vec4 c = texture(tC, vUv); float s = c.r, z = texture(tD, vUv).r;
  // the electronics of such a camera sharpen: round a warm thing runs a thin dark rim
  vec2 e = 1.0 / vec2(textureSize(tC, 0)), a = e * 1.6, b = e * 3.4; float m = (at(vUv + vec2(a.x, 0.0)) + at(vUv - vec2(a.x, 0.0)) + at(vUv + vec2(0.0, a.y)) + at(vUv - vec2(0.0, a.y)) + at(vUv + b) + at(vUv - b) + at(vUv + vec2(b.x, -b.y)) + at(vUv + vec2(-b.x, b.y))) * 0.125, cold = 1.0 - smoothstep(0.30, 0.62, s);
  s = max(s + (min(s, 1.1) - m) * 0.42, 0.0);
  if (z < 1.0) { vec4 p = uInv * vec4(vec3(vUv, z) * 2.0 - 1.0, 1.0); float L = length(p.xyz / p.w - uEye); s *= mix(1.0, mix(1.0 - 0.34 * uNear, 1.0, smoothstep(2.0, 42.0, L)), cold); s = mix(s, 0.15, cold * 0.55 * (1.0 - exp(-L / 420.0))); } // close by the ground is a little darker, far off it all gets the same grey
  float v = s * 1.32; v /= pow(1.0 + pow(v, 6.0), 1.0 / 6.0); vec2 g = floor(gl_FragCoord.xy / max(1.0, floor(uRes.y / 900.0 + 0.4)));
  v += ((h2(g + fract(uT * 7.13) * 311.0) - 0.5) * 0.050 + (h2(vec2(g.x, 7.0)) - 0.5) * 0.010) * uGrain * (1.1 - 0.6 * v); v = clamp(v, 0.0, 1.0);
  vec3 col = uPal < 0.5 ? vec3(v) * vec3(0.985, 1.0, 0.99) : uPal < 1.5 ? vec3(0.055 + 0.90 * (1.0 - v)) * vec3(1.0, 1.0, 0.985) : mix(vec3(0.004, 0.030, 0.010), mix(vec3(0.10, 0.78, 0.24), vec3(0.80, 1.0, 0.82), smoothstep(0.45, 1.0, v)), pow(v, 0.92));
  o = vec4(mix(col, vec3(1.0, 0.085, 0.045) * (0.42 + 0.72 * s), smoothstep(0.25, 0.75, c.g) * uZone), 1.0);
}`;

export class Thermal {
  constructor(gfx, game) {
    if (gfx.heat?.game === game) return gfx.heat; gfx.heat = this; this.g = gfx; this.game = game; this.m = new Map(); this.tick = -1; this.P = new Pass(gfx);
    this.mat = this.P.material(FRAG, { tC: { value: null }, tD: { value: null }, uInv: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector3() }, uRes: { value: new THREE.Vector2(1920, 1080) }, uT: { value: 0 }, uPal: { value: 0 }, uZone: { value: 0 }, uGrain: { value: 1 }, uNear: { value: 1 } }, { transparent: false, blending: THREE.NoBlending });
  }
  on(k) { this.g.U.uHeat.value = k ? 1 : 0; }
  get active() { return this.g.U.uHeat.value > .5; }

  // --- who is how warm ------------------------------------------------------------------------------------------------------------------------
  // An engine is hot after half a minute and cold again after some three, a barrel cools within one
  track(w) {
    const t = w.tick; if (t === this.tick) return; const dt = this.tick < 0 || t < this.tick ? 0 : min(5, (t - this.tick) * .05), M = this.m; this.tick = t;
    for (const v of w.veh) {
      const run = !v.dead && (abs(v.spd) > .3 || v.rot > .2), idle = !v.dead && v.crew.length > 0; let h = M.get(v.id); if (!h) M.set(v.id, h = { e: run ? .85 : idle ? .5 : 0, g: t - v.lastShot < 200 ? .5 : 0, shot: v.lastShot, t }); h.t = t;
      const to = run ? 1 : idle ? .5 : 0; h.e += (to - h.e) * (1 - exp(-dt / (to > h.e ? 16 : 70))); if (v.lastShot !== h.shot) { h.shot = v.lastShot; h.g = min(1, h.g + .2); } h.g *= exp(-dt / 26);
    }
    if (M.size > 60 && t % 200 < 2) for (const [id, h] of M) if (t - h.t > 400) M.delete(id);
  }
  // Numbers that go to the shader in place of the colour of uniform or side (iT, see shaders.js). A man: -(1 + how warm), 1 = living enemy, glow of the barrel
  man(s, tick, team, o) {
    const k = (tick - s.lastShot) * .05, W = s.w[s.wi]?.W.id; o[0] = -(1 + (s.state === 2 ? this.corpse(tick, s.deadT) : 1)); o[1] = team >= 0 && s.team !== team && !s.state && !s.captive ? 1 : 0; o[2] = k < 70 ? (LONG.has(W) ? 1.05 : .55) * exp(-k / 16) : 0; return o;
  }
  body(tick, deadT, o) { o[0] = -(1 + this.corpse(tick, deadT)); o[1] = o[2] = 0; return o; }
  corpse(tick, at) { return at === undefined ? 0 : exp(-max(0, tick - at) * .05 / 28); }
  // A machine: [engine, barrel, fire], each 0..1
  car(v, tick, o) { const h = this.m.get(v.id); o[0] = v.dead ? 0 : h?.e ?? .5; o[1] = h?.g ?? 0; o[2] = v.fireT > 0 && !v.dead ? .8 : v.dead ? exp(-max(0, tick - v.deadT) * .05 / 55) : 0; return o; }
  // ... and what one part of it gets: hull with the engine at x, y of its own axes; a barrel; a burning wreck glows all over
  part(t, H, P, m) {
    if (H[2] > .03) { t[0] = -(5 + H[2]); return; } if (GUN.test(P.name)) { t[0] = -(3 + H[1]); return; } if (!BODY.test(P.name)) { t[0] = -(1 + H[0] * .2); t[1] = -99; return; }
    const e = m.def.exhaust?.[0], d = m.def.dims; t[0] = -(1 + H[0]); if (e) { t[1] = e[0]; t[2] = e[1]; } else { t[1] = d ? -d.l * .28 : -1; t[2] = d ? d.h * .6 : 1; }
  }

  // --- the picture -----------------------------------------------------------------------------------------------------------------------------
  pass(src, depth, camera, target = null, { w, h, pal = 'white', zone = 0, grain = 1, t = 0, near = 1 } = {}) {
    const u = this.mat.uniforms; u.tC.value = src; u.tD.value = depth; u.uInv.value.copy(camera.projectionMatrix).multiply(camera.matrixWorldInverse).invert(); u.uEye.value.setFromMatrixPosition(camera.matrixWorld); u.uRes.value.set(w || target?.width || this.g.post.w, h || target?.height || this.g.post.h);
    u.uT.value = t % 1000; u.uPal.value = PAL[pal] ?? 0; u.uZone.value = +zone; u.uGrain.value = grain; u.uNear.value = near; this.P.run(this.mat, target);
  }
  dispose() { this.on(0); this.mat.dispose(); this.m.clear(); if (this.g.heat === this) this.g.heat = null; }
}
