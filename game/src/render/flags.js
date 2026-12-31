// Flags: cloth that waves in the wind, on the masts of the bases, on outposts and on the capture points (with their poles).
//   const F = new FlagLayer(gfx, bank, { map }); await F.p;   every frame: F.begin(); F.add(x, y, z, side, { w, h, up, seen }); F.capture(w.game.flags, w); F.end();
import * as THREE from 'three';
import { Batch, lodOf, mat, pose } from './bank.js';
const { sin, cos, min, max, atan2 } = Math, SIDE = { west: 0, east: 1, rebel: 2 };
const CLOTH = [[.022, .092, .37], [.50, .075, .014], [.018, .20, .05], [.62, .60, .56]], TURN = .72, wrap = a => atan2(sin(a), cos(a));
const VERT = /* glsl */`
in vec4 iA, iB; // top of the hoist xyz, width | height, side (3 = white), phase, light
out vec3 vW, vN; out vec2 vF; flat out vec4 vB; uniform vec2 uWd;
vec3 cloth(vec2 f){ float t = uTime * 1.0 + iB.z * 6.28, l = f.x * iA.w, w = clamp(length(uWind) * 0.8 + 0.55, 0.5, 1.6), sag = (1.0 - min(w, 1.0)) * 0.45 + 0.10; vec2 d = uWd, s = vec2(-d.y, d.x);
  float a = f.x * (0.35 + 0.65 * f.x), z = (sin(l * 3.1 - t * 5.2 * w + f.y * 0.9) * 0.16 + sin(l * 6.3 - t * 8.1 * w + f.y * 2.6 + 1.7) * 0.05) * a * iA.w * 0.55, y = -f.y * iB.x - sag * f.x * f.x * iA.w - sin(l * 2.2 - t * 4.4 * w) * 0.045 * f.x * iA.w;
  float k = 0.96 - 0.05 * sin(l * 3.1 - t * 5.2 * w); return iA.xyz + vec3(d.x * l * k + s.x * z, y, d.y * l * k + s.y * z); }
void main(){ vec2 f = position.xy; vec3 p = cloth(f), a = cloth(f + vec2(0.02, 0.0)) - p, b = cloth(f + vec2(0.0, 0.02)) - p; vN = normalize(cross(b, a)); vW = p; vF = f; vB = iB; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;
const FRAG = /* glsl */`
in vec3 vW, vN; in vec2 vF; flat in vec4 vB; out vec4 o; uniform vec3 uTc[4];
float seg(vec2 p, vec2 a, vec2 b, float r){ vec2 q = p - a, d = b - a; float h = clamp(dot(q, d) / dot(d, d), 0.0, 1.0); return length(q - d * h) - r; }
void main(){ int s = int(vB.y + 0.5); vec3 c = uTc[s]; vec2 p = vec2(vF.x * 1.6 - 0.8, 0.5 - vF.y); float w = fwidth(p.x) + 0.004, m = 0.0; // own marks of the three sides, drawn as simple shapes
  if (s == 0) { m = 1.0 - smoothstep(0.0, w, min(seg(p, vec2(-0.30, -0.20), vec2(0.0, 0.10), 0.055), seg(p, vec2(0.0, 0.10), vec2(0.30, -0.20), 0.055))); m = max(m, 1.0 - smoothstep(0.0, w, min(seg(p, vec2(-0.30, 0.02), vec2(0.0, 0.32), 0.03), seg(p, vec2(0.0, 0.32), vec2(0.30, 0.02), 0.03)))); }
  else if (s == 1) { m = 1.0 - smoothstep(0.0, w, abs(abs(p.x) + abs(p.y) - 0.27) - 0.045); m = max(m, 1.0 - smoothstep(0.0, w, abs(p.x) + abs(p.y) - 0.10)); }
  else if (s == 2) { m = 1.0 - smoothstep(0.0, w, abs(p.y) - 0.045); m = max(m, 1.0 - smoothstep(0.0, w, seg(p, vec2(-0.30, -0.26), vec2(-0.30, 0.26), 0.035))); }
  c = mix(c, s == 3 ? c : vec3(0.80, 0.77, 0.70), m * 0.92); c *= 0.90 + 0.10 * step(0.03, min(min(vF.x, 1.0 - vF.x), min(vF.y, 1.0 - vF.y)));
  vec3 n = normalize(gl_FrontFacing ? vN : -vN); if (dot(n, uViewDir) < 0.0) n = -n; vec3 L = uSunDir; float d = dot(n, L), sh = shadowAt(vW, n), thru = max(-d, 0.0) * 0.45 + max(d, 0.0); // light also shines through the cloth
  vec3 col = c * (uSunCol * thru * sh + mix(uGndCol, uSkyCol, n.y * 0.5 + 0.5)) ; col += c * vB.w * 0.6; o = vec4(uHeat > 0.5 ? cold(col) : col, 1.0); }`;

export class FlagLayer {
  constructor(gfx, bank, { map, height = 8.6, cap = 24 } = {}) {
    this.g = gfx; this.map = map; this.H = height; this.cap = cap; this.n = 0; this.pole = null; this.m = mat(); this.p = [0, 0, 0, 0]; this.q = [0, 0, 0, 0]; this.t = [1, 1, 1, 1]; this.wd = new THREE.Vector2(1, 0); const NX = 16, NY = 9, P = [], I = []; for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { P.push(i / NX, j / NY, 0); if (i < NX && j < NY) { const a = j * (NX + 1) + i; I.push(a, a + 1, a + NX + 1, a + 1, a + NX + 2, a + NX + 1); } }
    const G = this.geo = new THREE.InstancedBufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setIndex(I); this.a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); for (const [k, v] of [['iA', this.a], ['iB', this.b]]) { v.setUsage(THREE.DynamicDrawUsage); G.setAttribute(k, v); } G.instanceCount = 0;
    const lin = c => new THREE.Vector3(...c), T = CLOTH.map(lin); /* dyed cloth: deep enough to stay blue, orange and green in the full sun */ this.mesh = new THREE.Mesh(G, gfx.custom({ vertex: VERT, fragment: FRAG, depthFragment: 'out vec4 o; void main(){ o = vec4(1.0); }', uniforms: { uWd: { value: this.wd }, uTc: { value: T } }, side: THREE.DoubleSide })); this.mesh.frustumCulled = false; gfx.scene.add(this.mesh); gfx.cast(this.mesh);
    this.p0 = bank.load({ kind: 'def', id: 'flagpole', args: { h: height }, lods: [0, .06, .14, .3] }, 5).then(r => { const q = r.parts.find(p => p.name === 'pole') || r.parts[0]; this.pole = new Batch(gfx, q.lods, 8, { dirt: 0 }); }).catch(e => console.warn('flagpole', e.message));
  }
  get p_() { return this.p0; }
  begin() { this.n = 0; this.pole?.begin(lodOf(this.g.U.uPxM.value)); this.turn(); }
  // A flag that flies straight at the viewer is a line. It follows the wind, but never more than 41 degrees out of the plane of the picture; when the camera turns it swings round within a second
  turn() { const w = this.g.U.uWind.value, T = this.g.U.uTime.value, dt = min(.1, max(0, T - (this.tl ?? T))), yaw = this.g.view.yaw * Math.PI / 180, r = atan2(-cos(yaw), sin(yaw)); this.tl = T; if (Math.hypot(w.x, w.y) > .02) this.wa = atan2(w.y, w.x); const a = this.wa ?? r, th = wrap(a - r); if (this.sd === undefined || Math.abs(wrap(th - this.sd)) > 1.92) this.sd = Math.abs(th) > Math.PI / 2 ? Math.PI : 0; const go = r + this.sd + max(-TURN, min(TURN, wrap(th - this.sd))); this.an = this.an === undefined ? go : this.an + wrap(go - this.an) * (1 - Math.exp(-dt * 3.2)); this.wd.set(cos(this.an), sin(this.an)); }
  // x, y, z = upper end of the hoist. up 0..1 how far it is raised over the length `run`
  add(x, y, z, side, { w = 2.4, h = 1.5, up = 1, run = 0, hl = 0, seed = 0 } = {}) { if (this.n >= this.cap) return; const i = this.n++ * 4; this.a.array.set([x, y - (1 - up) * run, z, w], i); this.b.array.set([h, SIDE[side] ?? 3, seed % 7 / 7, hl], i); }
  // Capture points: pole with the flag of the owner; it sinks while the other side drains it, then theirs rises
  capture(flags, w, see = () => true) {
    const v = this.g.view, R = v.span * 2 + 30; for (const f of flags) { if (Math.abs(f.x - v.x) > R || Math.abs(f.y - v.z) > R || !see(f)) continue; const h = this.map.hAt(f.x, f.y), sd = t => w.players[w.teams[t]?.players[0]]?.faction, own = f.owner >= 0, k = min(1, max(0, f.k ?? 0)); if (this.pole) { pose(this.m, f.x, h, f.y, 0); this.pole.add(this.m, this.p, this.q, this.t); }
      const up = own ? f.by >= 0 && f.by !== f.owner ? 1 - k : 1 : f.by >= 0 ? k : 1, s = own ? sd(f.owner) : f.by >= 0 && k > .02 ? sd(f.by) : 'none'; this.add(f.x + .06, h + this.H - .12, f.y, s, { w: 3, h: 1.85, up, run: this.H - 3, seed: f.id ?? 0 }); }
  }
  end() { this.pole?.end(); const n = this.n; this.geo.instanceCount = n; this.mesh.visible = n > 0; for (const a of [this.a, this.b]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } }
  dispose() { this.pole?.dispose(); this.g.uncast(this.mesh); this.mesh.removeFromParent(); this.geo.dispose(); this.mesh.material.dispose(); this.mesh.material.depth?.dispose(); }
}
