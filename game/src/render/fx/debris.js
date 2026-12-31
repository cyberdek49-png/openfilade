// Hard things that fly: crumbs and clods of earth, lumps of snow, stones, bricks, bent sheet metal, planks, wheels, shell cases. They fall, tumble, bounce, kick up
// dust where they land, cast shadows and stay lying around for a while. One instanced draw call for each shape, only while there are any.
import * as THREE from 'three';

const G = 9.81, TOTAL = { low: 260, medium: 640, high: 1500, ultra: 2400 };
const CAP = { crumb: 1500, clod: 620, box: 520, plate: 180, plank: 220, wheel: 24, road: 24, link: 40 }, MAT = { crumb: 0, clod: 0, box: 1, plate: 2, plank: 3, wheel: 4, road: 6, link: 7 }; // material: 0 earth, 1 stone and brick, 2 metal, 3 wood, 4 tyre, 5 snow, 6 road wheel of a tank, 7 link of its track

const VERT = /* glsl */`
in vec4 iP, iQ, iS, iC; out vec3 vW, vL; flat out vec4 vC; flat out vec4 vM; // place, seed | turn | size, material | colour, heat
vec3 rot(vec3 v, vec4 q){ return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
float h3(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p), e = vec3(1.0, 0.0, 0.0); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h3(i), h3(i + e.xyy), f.x), mix(h3(i + e.yxy), h3(i + e.xxy), f.x), f.y), mix(mix(h3(i + e.yyx), h3(i + e.xyx), f.x), mix(h3(i + e.yxx), h3(i + e.xxx), f.x), f.y), f.z); }
void main(){
  vec3 p = position; float m = iS.w, s = iP.w * 61.0;
  if (LUMP > 0) p *= 0.52 + 0.62 * vn(p * 2.6 + s) + 0.30 * vn(p * 6.1 + s * 1.7); // every lump has its own shape
  else if (SHEET > 0) { // torn out of a car: bent over once, buckled, its edge in rags
    float e = max(abs(position.x), abs(position.y)) * 2.0, b = (h3(vec3(s, 1.0, 2.0)) - 0.35) * 2.6, w = vn(vec3(position.xy * 3.4, 0.0) + s); p.xy *= 1.0 - smoothstep(0.7, 1.0, e) * 0.50 * h3(vec3(position.xy * 7.0, s)); p.z += b * p.x * p.x + 0.34 * (w - 0.5) + 0.5 * (h3(vec3(s, 4.0, 3.0)) - 0.5) * p.x * p.y; }
  else if (m > 0.5 && m < 2.5) { // broken off along flat faces: a leaning block whose corners and edges are knocked away; not crumpled like paper
    p.xz += (vec2(h3(vec3(s, 1.0, 5.0)), h3(vec3(s, 2.0, 5.0))) - 0.5) * 0.5 * p.y; p.y += (h3(vec3(s, 3.0, 5.0)) - 0.5) * 0.4 * p.x;
    for (int i = 0; i < 7; i++) { float k = float(i); vec3 n = normalize(vec3(h3(vec3(s, k, 1.0)), h3(vec3(s, k, 2.0)), h3(vec3(s, k, 3.0))) - 0.5); p -= n * max(dot(p, n) - mix(0.30, 0.55, h3(vec3(s, k, 4.0))), 0.0); } }
  else if (m > 2.5 && m < 3.5) { p.x += sign(p.x) * (h3(vec3(position.yz, sign(p.x)) + s) - 0.75) * 0.34; p.y += 0.6 * (h3(vec3(sign(p.x), s, 1.0)) - 0.5) * p.x; } // splintered ends
  vL = p * iS.xyz; vW = rot(vL, iQ) + iP.xyz; vC = iC; vM = vec4(m, s, min(iS.x, min(iS.y, iS.z)), iS.x); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}`;
const FRAG = /* glsl */`
in vec3 vW, vL; flat in vec4 vC; flat in vec4 vM; out vec4 o;
void main(){
  vec3 V = uPersp > 0.5 ? normalize(uCamPos - vW) : uViewDir, T = dFdx(vW), B = dFdy(vW), N = normalize(cross(T, B)); if (dot(N, V) < 0.0) N = -N; float m = vM.x, px = length(T), metal = 0.0, rough = 0.95; vec3 c = vC.rgb;
  // skin: crumbly earth, rough brick, rust, grain of wood
  vec2 q = m > 2.5 && m < 3.5 ? vec2(vL.x * 0.6, vL.z * 9.0 + vL.y * 5.0) : (vL.xy + vL.zx * vec2(0.71, -0.63)) * (m < 0.5 ? 3.1 : 1.9); q += vM.y; vec4 n = texture(uNoise, q), k = texture(uNoise, q * 3.7 + 0.37); float h = n.r * 0.62 + k.g * 0.38, near = clamp(0.035 / px - 0.6, 0.0, 1.0);
  vec3 R1 = cross(B, N), R2 = cross(N, T); float det = dot(T, R1); vec3 g = sign(det) * (dFdx(h) * R1 + dFdy(h) * R2); N = normalize(abs(det) * N - g * near * (m < 0.5 ? 0.075 : m < 1.5 ? 0.03 : 0.008) );
  if (m < 0.5) c *= mix(1.0, 0.30 + 1.45 * h, 0.35 + 0.65 * near) + step(0.72, k.b) * near * 0.5; else if (m < 1.5) c *= 0.72 + 0.56 * h; else if (m < 2.5) { float r = smoothstep(0.45, 0.62, h); metal = 0.45 * (1.0 - r); rough = mix(0.45, 0.9, r); c = mix(c, vec3(0.13, 0.065, 0.035), r * 0.6); } else if (m < 3.5) c *= 0.55 + 0.9 * h; else if (m > 6.5) { c = mix(vec3(0.075, 0.068, 0.060), vec3(0.20, 0.10, 0.055), smoothstep(0.42, 0.66, h)); metal = 0.4 * (1.0 - h); rough = 0.55; } // forged steel, rusty
  else if (m > 5.5) { // dished disc in the paint of the tank, chipped and sooty, a thin rim of rubber, a ring of bolts round the hub
    float r = length(vL.xz) / vM.w, a = atan(vL.z, vL.x), rub = smoothstep(0.428, 0.434, r), chip = smoothstep(0.60, 0.66, h) * (1.0 - rub); vec2 e = vec2(cos(mod(a, 0.6283) - 0.3142), sin(mod(a, 0.6283) - 0.3142)) * r - vec2(0.165, 0.0); float nut = 1.0 - smoothstep(0.013, 0.020, length(e));
    c = mix(mix(c * (0.62 + 0.62 * h), vec3(0.24, 0.22, 0.20), chip) * (1.0 - 0.45 * smoothstep(0.35, 0.6, k.r)) * (1.0 - 0.7 * nut), vec3(0.030, 0.028, 0.027) * (0.7 + 0.6 * h), rub); metal = 0.4 * chip; rough = mix(0.62, 0.95, rub); }
  else if (m > 4.5) c *= 0.86 + 0.22 * h; else { // wheel: burnt tyre with lugs, steel rim with six holes
    float r = length(vL.xz) / vM.w, a = atan(vL.z, vL.x), rim = 1.0 - smoothstep(0.335, 0.345, r); vec2 e = vec2(cos(mod(a, 1.0472) - 0.5236), sin(mod(a, 1.0472) - 0.5236)) * r - vec2(0.225, 0.0); float hole = 1.0 - smoothstep(0.040, 0.052, length(e)), lug = smoothstep(0.455, 0.47, r) * step(0.42, fract(a * 4.4563 + 0.5 * step(0.0, vL.y)));
    c = mix(c * (0.7 + 0.6 * h) * (1.0 - 0.6 * lug), mix(vec3(0.20, 0.19, 0.17), vec3(0.16, 0.075, 0.035), smoothstep(0.40, 0.62, h)), rim) * (1.0 - 0.95 * hole * rim); metal = 0.35 * rim * (1.0 - hole); rough = mix(0.95, 0.6, rim); }
  vec3 l = shade(c, N, V, vW, rough, metal, mix(0.72, 1.0, h), shadowAt(vW, N), m > 4.5 && m < 5.5 ? 0.25 : 0.0); float e = vC.a; l += vec3(9.0, 2.1, 0.25) * e * e + vec3(1.2, 0.1, 0.0) * e; o = vec4(uHeat > 0.5 ? vec3(l.r, 0.0, 0.0) : l, 1.0);
}`;

function shapes() {
  const S = {}, put = (n, g, ...more) => { g = g.index ? g.toNonIndexed() : g; const L = [g, ...more.map(m => m.index ? m.toNonIndexed() : m)], P = []; for (const q of L) P.push(...q.attributes.position.array); const o = new THREE.InstancedBufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); S[n] = o; };
  put('crumb', new THREE.IcosahedronGeometry(.62, 0)); put('clod', new THREE.IcosahedronGeometry(.62, 2)); put('box', new THREE.BoxGeometry(1, 1, 1, 3, 3, 3)); put('plank', new THREE.BoxGeometry(1, 1, 1, 1, 1, 5)); put('wheel', new THREE.LatheGeometry([[.001, -.14], [.09, -.15], [.11, -.26], [.30, -.20], [.335, -.40], [.37, -.48], [.44, -.5], [.485, -.42], [.5, -.24], [.5, .24], [.485, .42], [.44, .5], [.37, .48], [.335, .40], [.30, .20], [.11, .26], [.09, .15], [.001, .14]].map(p => new THREE.Vector2(p[0], p[1])), 30));
  put('road', new THREE.LatheGeometry([[.001, -.5], [.10, -.5], [.115, -.36], [.13, -.30], [.36, -.20], [.40, -.42], [.425, -.46], [.435, -.5], [.5, -.48], [.5, -.07], [.40, -.06], [.40, .06], [.5, .07], [.5, .48], [.435, .5], [.425, .46], [.40, .42], [.36, .20], [.13, .30], [.115, .36], [.10, .5], [.001, .5]].map(p => new THREE.Vector2(p[0], p[1])), 32)); // two discs side by side, the horns of the track run between them
  const bar = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z); put('link', bar(1, .7, .40, 0, 0, -.25), bar(1, .7, .40, 0, .06, .25), bar(1.08, .42, .12, 0, 0, 0), bar(1.08, .42, .12, 0, .05, .5), bar(1.08, .42, .12, 0, 0, -.5), bar(.15, 1.7, .22, 0, .9, -.25), bar(.15, 1.7, .22, 0, .96, .25), bar(.34, .4, .3, -.28, -.5, -.25), bar(.34, .4, .3, .28, -.5, -.25), bar(.34, .4, .3, -.28, -.44, .25), bar(.34, .4, .3, .28, -.44, .25));
  put('plate', new THREE.PlaneGeometry(1, 1, 8, 6)); return S;
}

export class Debris {
  constructor(fx) {
    this.fx = fx; this.n = 0; const S = shapes(), g = fx.g; this.K = {}; this.parts = []; for (const k in S) {
      const geo = S[k], buf = new THREE.InstancedInterleavedBuffer(new Float32Array(CAP[k] * 16), 16); buf.setUsage(THREE.DynamicDrawUsage);['iP', 'iQ', 'iS', 'iC'].forEach((a, i) => geo.setAttribute(a, new THREE.InterleavedBufferAttribute(buf, 4, i * 4))); geo.instanceCount = 0;
      const m = new THREE.Mesh(geo, g.custom({ vertex: VERT, fragment: FRAG, depthFragment: 'out vec4 o; void main(){ o = vec4(1.0); }', side: THREE.DoubleSide, defines: { LUMP: k === 'crumb' || k === 'clod' ? 1 : 0, SHEET: k === 'plate' ? 1 : 0 } })); m.frustumCulled = false; m.visible = false; g.scene.add(m); if (k !== 'crumb') g.cast(m); this.parts.push(m); this.K[k] = { L: [], geo, buf, mesh: m, cap: CAP[k], next: 0 };
    } this.mesh = this.parts[0];
  }
  get L() { return Object.values(this.K).flatMap(k => k.L); }
  // kind: crumb | clod | box | plate | plank | wheel | road | link; size: [x, y, z] in m; v: speed; c: colour; heat: glowing 0..1; life: s on the ground; trail: smoke ribbon; puff: size of the dust where it lands
  add({ kind = 'clod', x, y, z, v, size = [.2, .2, .2], c = [.2, .15, .1], spin = 9, heat = 0, cool = 1.2, life = 6, metal = false, mat, bounce = .28, trail = null, drag = .08, onRest = null, puff = 0, delay = 0 }) {
    const f = this.fx, K = this.K[kind] || this.K.clod, L = K.L, max = TOTAL[f.quality] || 1500; if (L.length >= K.cap || this.n >= max) { // full: the oldest piece that lies still makes room
      let j = -1; for (let i = 0; i < L.length; i++) { const q = (K.next + i) % L.length; if (L[q].rest) { j = q; break; } } if (j < 0) { trail?.end(); return null; } K.next = j; L[j] = L[L.length - 1]; L.pop(); this.n--; }
    const r = () => f.r() - .5, a = [r(), r(), r()], l = Math.hypot(...a) || 1, sp = spin * (.4 + f.r()) / l;
    const p = { x, y, z, vx: v[0], vy: v[1], vz: v[2], s: size, c, q: norm([r(), r(), r(), r()]), w: [a[0] * sp, a[1] * sp, a[2] * sp], heat, cool, life, age: -delay, id: f.r(), m: mat ?? (metal ? 2 : MAT[kind] ?? 1), bounce, trail, drag, rest: 0, r: Math.min(...size) * .42, onRest, puff }; L.push(p); this.n++; return p;
  }
  clear() { for (const k in this.K) { const K = this.K[k]; K.L.length = 0; K.mesh.visible = false; } this.n = 0; }
  update(dt) {
    const f = this.fx; let all = 0; for (const k in this.K) {
      const K = this.K[k], L = K.L, A = K.buf.array; let n = 0, o = 0; for (let i = 0; i < L.length; i++) {
        const p = L[i]; p.age += dt; if (p.age < 0) { L[n++] = p; o += 16; A[o - 5] = 0; A[o - 6] = 0; A[o - 7] = 0; A[o - 8] = 0; continue; } if (!p.rest) {
          p.vy -= G * dt; const q = Math.exp(-p.drag * dt); p.vx *= q; p.vy *= q; p.vz *= q; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; spin(p.q, p.w, dt); const h = f.ground(p.x, p.z) + p.r; if (p.trail) p.trail.add(p.x, p.y, p.z);
          if (p.y < h && p.vy < 0) { const hit = -p.vy; p.y = h; p.vy = hit * p.bounce; p.vx *= .5; p.vz *= .5; for (let j = 0; j < 3; j++) p.w[j] *= -.5; if (p.trail) { p.trail.end(); p.trail = null; } if (p.puff && hit > 3) { f.land(p.x, h - p.r, p.z, p.puff); p.puff *= .5; } if (hit < 1.3) { p.rest = p.age; p.onRest?.(p); } }
        } else if (p.age - p.rest > p.life) p.y -= dt * Math.max(.05, p.s[1] * .7);
        if (p.rest && p.age - p.rest > p.life + 1.6) continue; L[n++] = p; const s = p.s; A[o] = p.x; A[o + 1] = p.y; A[o + 2] = p.z; A[o + 3] = p.id; A[o + 4] = p.q[0]; A[o + 5] = p.q[1]; A[o + 6] = p.q[2]; A[o + 7] = p.q[3]; A[o + 8] = s[0]; A[o + 9] = s[1]; A[o + 10] = s[2]; A[o + 11] = p.m; A[o + 12] = p.c[0]; A[o + 13] = p.c[1]; A[o + 14] = p.c[2]; A[o + 15] = p.heat ? p.heat * Math.exp(-p.age / p.cool) : 0; o += 16;
      } L.length = n; all += n; K.geo.instanceCount = n; K.mesh.visible = n > 0; if (n) { K.buf.clearUpdateRanges(); K.buf.addUpdateRange(0, o); K.buf.needsUpdate = true; }
    } this.n = all;
  }
}
function norm(q) { const l = Math.hypot(...q) || 1; return q.map(v => v / l); }
function spin(q, w, dt) { const [x, y, z, a] = q, h = dt * .5; q[0] += h * (w[0] * a + w[1] * z - w[2] * y); q[1] += h * (w[1] * a + w[2] * x - w[0] * z); q[2] += h * (w[2] * a + w[0] * y - w[1] * x); q[3] += h * (-w[0] * x - w[1] * y - w[2] * z); const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; q[0] /= l; q[1] /= l; q[2] /= l; q[3] /= l; }
