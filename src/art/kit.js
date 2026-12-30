// Mini modeller: builds game models from code. Pure JavaScript (no DOM, no three), so it also runs in Node.
// Axes for models: X = forward, Y = up, Z = right. Metres. Every face gets a material layer (see mats.js), a tint and texture coordinates in metres.
// Edges are bevelled with face-weighted normals, so big faces stay flat-lit and edges catch the light like real plate.
import { SOLID, M, PAINT, CLOTH, ACCENT } from './mats.js';

const REP = new Map(SOLID.map((s, i) => [i, s[1]]));
REP.set(PAINT, 5.0); REP.set(CLOTH, 0.8); REP.set(ACCENT, 1.0);
export const { M: MAT } = { M };
export { M, PAINT, CLOTH, ACCENT };

// --- small vector helpers -------------------------------------------------------------------------------------------
export const v3 = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  mad: (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]),
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
};
// 3x4 affine matrices stored as 12 numbers, row major
const ID = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
const mulM = (a, b) => {
  const r = new Array(12);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++)
    r[i * 4 + j] = a[i * 4] * b[j] + a[i * 4 + 1] * b[4 + j] + a[i * 4 + 2] * b[8 + j] + (j === 3 ? a[i * 4 + 3] : 0);
  return r;
};
const xfP = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3], m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7], m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]];
const det3 = m => m[0] * (m[5] * m[10] - m[6] * m[9]) - m[1] * (m[4] * m[10] - m[6] * m[8]) + m[2] * (m[4] * m[9] - m[5] * m[8]);
const xfN = (m, n) => { // inverse transpose via cofactors
  const c = [m[5] * m[10] - m[6] * m[9], m[6] * m[8] - m[4] * m[10], m[4] * m[9] - m[5] * m[8],
    m[2] * m[9] - m[1] * m[10], m[0] * m[10] - m[2] * m[8], m[1] * m[8] - m[0] * m[9],
    m[1] * m[6] - m[2] * m[5], m[2] * m[4] - m[0] * m[6], m[0] * m[5] - m[1] * m[4]];
  const s = det3(m) < 0 ? -1 : 1;
  return v3.norm([(c[0] * n[0] + c[1] * n[1] + c[2] * n[2]) * s, (c[3] * n[0] + c[4] * n[1] + c[5] * n[2]) * s, (c[6] * n[0] + c[7] * n[1] + c[8] * n[2]) * s]);
};

// Deterministic random for art: same seed, same model.
export function rng(seed = 1) {
  let s = (seed * 2654435761) >>> 0 || 1;
  const f = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  f(); f();
  f.range = (a, b) => a + (b - a) * f();
  f.int = (a, b) => Math.floor(a + (b - a + 1) * f());
  f.pick = a => a[Math.floor(f() * a.length)];
  f.chance = p => f() < p;
  return f;
}
export const hex = h => { const n = typeof h === 'string' ? parseInt(h.replace('#', ''), 16) : h; return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };

export class Model {
  constructor() {
    this.pos = []; this.nor = []; this.uv = []; this.col = []; this.lay = []; this.thin = 0; this.piv = []; this.bone = []; this.idx = [];
    this.m = ID; this.stack = [];
    this.st = { mat: M.metal_paint, tint: [1, 1, 1], piv: null, bone: null, uvs: 1, uvo: [0, 0], ao: 1 };
    this.sst = [];
    this.hasPiv = false; this.hasBone = false;
  }
  get tris() { return this.idx.length / 3; }
  get verts() { return this.pos.length / 3; }

  // --- state -------------------------------------------------------------------------------------------------------
  // mat(M.concrete, '#a0a0a0') : material layer and tint (hex string/number or [r,g,b] in sRGB 0..1; values above 1 brighten)
  mat(layer, tint = [1, 1, 1]) { this.st = { ...this.st, mat: layer, tint: Array.isArray(tint) ? tint : hex(tint) }; return this; }
  tint(t) { this.st = { ...this.st, tint: Array.isArray(t) ? t : hex(t) }; return this; }
  // Texture scale multiplier and offset (in metres) for the faces that follow.
  tex(scale = 1, off = [0, 0]) { this.st = { ...this.st, uvs: scale, uvo: off }; return this; }
  shade(ao) { this.st = { ...this.st, ao }; return this; }
  // Marks vertices as animated in the vertex shader. kind: 'wheel' (rolls), 'steer' (rolls + steers), 'rotorY' (spins about Y), 'rotorZ' (spins about Z), 'rotorX', 'track' (belt scroll)
  pivot(kind, x = 0, y = 0, z = 0) {
    const k = { none: 0, wheel: 1, steer: 2, rotorY: 3, rotorZ: 4, rotorX: 5, track: 6 }[kind || 'none'];
    this.st = { ...this.st, piv: k ? [x, y, z, k] : null }; if (k) this.hasPiv = true; return this;
  }
  // Skin binding for soldiers: bone index a, optional second bone b with weight wb.
  bind(a, b = a, wb = 0) { this.st = { ...this.st, bone: [a, b, wb] }; this.hasBone = true; return this; }
  save() { this.stack.push(this.m); this.sst.push(this.st); return this; }
  restore() { this.m = this.stack.pop(); this.st = this.sst.pop(); return this; }
  // Runs fn with the current transform saved and restored.
  group(fn) { this.save(); fn(this); return this.restore(); }
  move(x, y = 0, z = 0) { this.m = mulM(this.m, [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z]); return this; }
  scale(x, y = x, z = x) { this.m = mulM(this.m, [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0]); return this; }
  // Rotations in degrees. rotY(+90) turns +X toward -Z (counter-clockwise seen from above).
  rotX(d) { const a = d * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); this.m = mulM(this.m, [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]); return this; }
  rotY(d) { const a = d * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); this.m = mulM(this.m, [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]); return this; }
  rotZ(d) { const a = d * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); this.m = mulM(this.m, [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]); return this; }
  // Calls fn twice, the second time mirrored to the other side (Z -> -Z).
  mirror(fn) { this.group(fn); this.save(); this.scale(1, 1, -1); this.flipZ = !this.flipZ; fn(this); this.flipZ = !this.flipZ; return this.restore(); }

  // --- low level ---------------------------------------------------------------------------------------------------
  _v(p, n, uv, ao = 1) {
    const q = xfP(this.m, p), k = xfN(this.m, n), s = this.st, i = this.pos.length / 3;
    if (this.thin > 0) { const h = .45 + 8 * Math.min(.05, this.thin); k[0] *= h; k[1] *= h; k[2] *= h; } // thin line: its radius travels in the length of the normal, the shader keeps it from breaking up into dots
    this.pos.push(q[0], q[1], q[2]); this.nor.push(k[0], k[1], k[2]); this.uv.push(uv[0], uv[1]);
    this.col.push(s.tint[0], s.tint[1], s.tint[2], s.ao * ao); this.lay.push(s.mat);
    if (s.piv) { const c = xfP(this.m, s.piv); this.piv.push(c[0], c[1], c[2], s.piv[3]); } else this.piv.push(0, 0, 0, 0);
    if (s.bone) this.bone.push(s.bone[0], s.bone[1], s.bone[2]); else this.bone.push(0, 0, 0);
    return i;
  }
  _t(a, b, c) { if (det3(this.m) < 0) this.idx.push(a, c, b); else this.idx.push(a, b, c); }
  // texture coordinates: box projection along the dominant normal axis, in texture repeats
  _uv(p, n) {
    const r = (REP.get(this.st.mat) || 1) / this.st.uvs, o = this.st.uvo, ax = Math.abs(n[0]), ay = Math.abs(n[1]), az = Math.abs(n[2]);
    if (ay >= ax && ay >= az) return [(p[0] + o[0]) / r, (p[2] + o[1]) / r];
    if (az >= ax) return [(p[0] + o[0]) / r, (p[1] + o[1]) / r];
    return [(p[2] + o[0]) / r, (p[1] + o[1]) / r];
  }

  // Flat polygon (convex, counter-clockwise seen from outside). Optional explicit uv list in metres.
  face(pts, { uv = null, n = null, two = false } = {}) {
    if (!n) { n = [0, 0, 0]; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); } n = v3.norm(n); }
    const r = (REP.get(this.st.mat) || 1) / this.st.uvs, o = this.st.uvo;
    const ids = pts.map((p, i) => this._v(p, n, uv ? [(uv[i][0] + o[0]) / r, (uv[i][1] + o[1]) / r] : this._uv(p, n)));
    for (let i = 1; i < ids.length - 1; i++) this._t(ids[0], ids[i], ids[i + 1]);
    if (two) { const m = v3.mul(n, -1); const jd = pts.map((p, i) => this._v(p, m, uv ? [(uv[i][0] + o[0]) / r, (uv[i][1] + o[1]) / r] : this._uv(p, m))); for (let i = 1; i < jd.length - 1; i++) this._t(jd[0], jd[i + 1], jd[i]); }
    return this;
  }
  // Raw triangle/quad with given normals per corner and uv in metres: for organic surfaces (cloth, earth, skin).
  quadN(p, n, uv) {
    const r = (REP.get(this.st.mat) || 1) / this.st.uvs;
    const ids = p.map((q, i) => this._v(q, v3.norm(n[i] || n[0]), uv ? [uv[i][0] / r, uv[i][1] / r] : this._uv(q, n[i] || n[0])));
    for (let i = 1; i < ids.length - 1; i++) this._t(ids[0], ids[i], ids[i + 1]);
    return this;
  }

  // Closed polyhedron: v = corner points, f = faces (corner indices, counter-clockwise from outside). Edges bevelled by `bevel` metres.
  poly(v, f, { bevel = 0, skip = [] } = {}) {
    const N = f.map(face => { let n = [0, 0, 0]; for (let i = 0; i < face.length; i++) { const a = v[face[i]], b = v[face[(i + 1) % face.length]]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); } return v3.norm(n); });
    if (bevel <= 0) { f.forEach((face, i) => { if (!skip.includes(i)) this.face(face.map(k => v[k]), { n: N[i] }); }); return this; }
    // inset every face, then stitch edges and corners
    const inset = f.map((face, fi) => face.map((k, i) => {
      const p = v[k], a = v[face[(i + face.length - 1) % face.length]], b = v[face[(i + 1) % face.length]];
      const e0 = v3.norm(v3.sub(p, a)), e1 = v3.norm(v3.sub(b, p));
      const i0 = v3.cross(N[fi], e0), i1 = v3.cross(N[fi], e1); // inward directions of the two edges
      const c = Math.max(0.25, 1 + v3.dot(i0, i1)), lim = Math.min(v3.len(v3.sub(p, a)), v3.len(v3.sub(b, p))) * 0.45;
      const d = Math.min(bevel, lim);
      return v3.mad(p, v3.add(i0, i1), d / c);
    }));
    const vid = f.map((face, fi) => skip.includes(fi) ? null : inset[fi].map(p => this._v(p, N[fi], this._uv(p, N[fi]))));
    vid.forEach(ids => { if (ids) for (let i = 1; i < ids.length - 1; i++) this._t(ids[0], ids[i], ids[i + 1]); });
    const edges = new Map(), around = new Map();
    f.forEach((face, fi) => face.forEach((k, i) => {
      const k2 = face[(i + 1) % face.length]; edges.set(k + ',' + k2, [fi, i, (i + 1) % face.length]);
      if (!around.has(k)) around.set(k, []); around.get(k).push([fi, i]);
    }));
    for (const [key, [fa, a0, a1]] of edges) {
      const [k, k2] = key.split(',').map(Number); if (k > k2) continue;
      const o = edges.get(k2 + ',' + k); if (!o) continue; const [fb, b1, b0] = o;
      if (skip.includes(fa) || skip.includes(fb)) continue;
      // quad: a1,a0 on face A; b0,b1 on face B. Texture continues from face A.
      const nA = N[fa], uvn = nA;
      const q = [this._v(inset[fa][a1], nA, this._uv(inset[fa][a1], uvn), 1.0), this._v(inset[fa][a0], nA, this._uv(inset[fa][a0], uvn), 1.0),
        this._v(inset[fb][b0], N[fb], this._uv(inset[fb][b0], uvn), 1.0), this._v(inset[fb][b1], N[fb], this._uv(inset[fb][b1], uvn), 1.0)];
      this._t(q[0], q[1], q[2]); this._t(q[0], q[2], q[3]);
    }
    for (const [k, list] of around) {
      if (list.length < 3 || list.some(([fi]) => skip.includes(fi))) continue;
      const n = v3.norm(list.reduce((s, [fi]) => v3.add(s, N[fi]), [0, 0, 0]));
      // order the faces around the corner
      const c = list.reduce((s, [fi, i]) => v3.add(s, inset[fi][i]), [0, 0, 0]).map(x => x / list.length);
      const ax = v3.norm(v3.cross(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), ay = v3.cross(n, ax);
      const pts = list.map(([fi, i]) => ({ p: inset[fi][i], n: N[fi], a: Math.atan2(v3.dot(v3.sub(inset[fi][i], c), ay), v3.dot(v3.sub(inset[fi][i], c), ax)) })).sort((a, b) => a.a - b.a);
      const ids = pts.map(q => this._v(q.p, q.n, this._uv(q.p, n)));
      for (let i = 1; i < ids.length - 1; i++) this._t(ids[0], ids[i], ids[i + 1]);
    }
    return this;
  }
  // Box centred on (x, z), standing on y. sx along X, sy up, sz along Z.
  box(x, y, z, sx, sy, sz, { bevel = 0.02, skip = [] } = {}) { return this.hexa(x - sx / 2, x + sx / 2, x - sx / 2, x + sx / 2, y, y + sy, z, sz, sz, { bevel, skip }); }
  // Tapered box: bottom from x0..x1, top from tx0..tx1, width wz at the bottom and tz at the top, centred on z.
  hexa(x0, x1, tx0, tx1, y0, y1, z, wz, tz = wz, { bevel = 0.02, skip = [], tz0 = 0 } = {}) {
    const a = wz / 2, b = tz / 2;
    const v = [[x0, y0, z - a], [x1, y0, z - a], [x1, y0, z + a], [x0, y0, z + a], [tx0, y1, z + tz0 - b], [tx1, y1, z + tz0 - b], [tx1, y1, z + tz0 + b], [tx0, y1, z + tz0 + b]];
    const F = { bottom: [0, 1, 2, 3], top: [7, 6, 5, 4], front: [1, 5, 6, 2], back: [0, 3, 7, 4], right: [3, 2, 6, 7], left: [0, 4, 5, 1] };
    const names = Object.keys(F);
    return this.poly(v, names.map(k => F[k]), { bevel, skip: skip.map(s => typeof s === 'number' ? s : names.indexOf(s)) });
  }
  // Any 8 corners: bottom ring then top ring, each counter-clockwise seen from below/above as in hexa: [x0z-, x1z-, x1z+, x0z+]
  hex8(v, { bevel = 0.02 } = {}) { return this.poly(v, [[0, 1, 2, 3], [7, 6, 5, 4], [1, 5, 6, 2], [0, 3, 7, 4], [3, 2, 6, 7], [0, 4, 5, 1]], { bevel }); }
  // Side profile (list of [x, y], any winding, may be concave) extruded across Z from z0 to z1. Good for hulls, brackets, wings.
  extrude(profile, z0, z1, { bevel = 0.02, caps = true, smooth = false } = {}) {
    let area = 0; const n = profile.length;
    for (let i = 0; i < n; i++) { const a = profile[i], b = profile[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
    const P = area < 0 ? profile.slice().reverse() : profile.slice(); if (z0 > z1) [z0, z1] = [z1, z0];
    const b = bevel, off = (i, d) => {
      const p = P[i], a = P[(i + n - 1) % n], c = P[(i + 1) % n];
      const e0 = norm2(p[0] - a[0], p[1] - a[1]), e1 = norm2(c[0] - p[0], c[1] - p[1]);
      const n0 = [-e0[1], e0[0]], n1 = [-e1[1], e1[0]], k = Math.max(0.3, 1 + n0[0] * n1[0] + n0[1] * n1[1]);
      return [p[0] + (n0[0] + n1[0]) * d / k, p[1] + (n0[1] + n1[1]) * d / k];
    };
    const outN = i => { const p = P[i], c = P[(i + 1) % n], e = norm2(c[0] - p[0], c[1] - p[1]); return [e[1], -e[0], 0]; };
    // side walls; edges between them are softened by insetting each wall along its length
    let run = 0;
    for (let i = 0; i < n; i++) {
      const p = P[i], q = P[(i + 1) % n], L = Math.hypot(q[0] - p[0], q[1] - p[1]), e = norm2(q[0] - p[0], q[1] - p[1]), N = outN(i);
      const nPrev = outN((i + n - 1) % n), nNext = outN((i + 1) % n);
      const d = smooth ? 0 : Math.min(b, L * 0.3);
      const a0 = [p[0] + e[0] * d, p[1] + e[1] * d], a1 = [q[0] - e[0] * d, q[1] - e[1] * d];
      const za = z0 + (caps ? b : 0), zb = z1 - (caps ? b : 0), r = (REP.get(this.st.mat) || 1) / this.st.uvs;
      const nA = smooth ? v3.norm(v3.add(N, nPrev)) : N, nB = smooth ? v3.norm(v3.add(N, nNext)) : N;
      const flat = Math.abs(N[1]) > 0.7;
      const uv = (pt, z, s) => smooth ? [z / r, (run + s) / r] : flat ? [(pt[0] + this.st.uvo[0]) / r, (z + this.st.uvo[1]) / r] : [(z + this.st.uvo[0]) / r, (pt[1] + this.st.uvo[1]) / r];
      const A = this._v([a0[0], a0[1], za], nA, uv(a0, za, d)), B = this._v([a1[0], a1[1], za], nB, uv(a1, za, L - d)), C = this._v([a1[0], a1[1], zb], nB, uv(a1, zb, L - d)), D = this._v([a0[0], a0[1], zb], nA, uv(a0, zb, d));
      this._t(A, B, C); this._t(A, C, D);
      if (!smooth && d > 0) { // corner strip to the next wall
        const q2 = P[(i + 2) % n], e2 = norm2(q2[0] - q[0], q2[1] - q[1]), d2 = Math.min(b, Math.hypot(q2[0] - q[0], q2[1] - q[1]) * 0.3), b0 = [q[0] + e2[0] * d2, q[1] + e2[1] * d2];
        const E1 = this._v([a1[0], a1[1], za], N, uv(a1, za, L)), F1 = this._v([b0[0], b0[1], za], nNext, uv(b0, za, L)), G1 = this._v([b0[0], b0[1], zb], nNext, uv(b0, zb, L)), H1 = this._v([a1[0], a1[1], zb], N, uv(a1, zb, L));
        this._t(E1, F1, G1); this._t(E1, G1, H1);
      }
      run += L;
    }
    if (caps) for (const [z, s, zi] of [[z0, -1, z0 + b], [z1, 1, z1 - b]]) {
      const ring = P.map((_, i) => off(i, b)), nn = [0, 0, s];
      const ids = ring.map(p => this._v([p[0], p[1], z], nn, this._uv([p[0], p[1], z], nn)));
      for (const [a, c, d] of triangulate(ring)) if (s > 0) this._t(ids[a], ids[c], ids[d]); else this._t(ids[a], ids[d], ids[c]);
      if (b > 0) for (let i = 0; i < n; i++) { // bevel strip between cap and wall
        const j = (i + 1) % n, N = outN(i), A = this._v([ring[i][0], ring[i][1], z], nn, this._uv([ring[i][0], ring[i][1], z], nn)), B = this._v([ring[j][0], ring[j][1], z], nn, this._uv([ring[j][0], ring[j][1], z], nn));
        const C = this._v([P[j][0], P[j][1], zi], N, this._uv([P[j][0], P[j][1], z], nn)), D = this._v([P[i][0], P[i][1], zi], N, this._uv([P[i][0], P[i][1], z], nn));
        if (s > 0) { this._t(A, D, C); this._t(A, C, B); } else { this._t(A, C, D); this._t(A, B, C); }
      }
    }
    return this;
  }
  // Top-view outline (list of [x, z]) extruded up from y0 to y1.
  slab(outline, y0, y1, opt = {}) { this.save(); this.rotX(90); this.extrude(outline, -y1, -y0, opt); return this.restore(); }

  // Cylinder or cone between two points. caps: draw ends; bevel rounds the rims.
  cyl(a, b, r0, r1 = r0, { seg = 12, caps = true, bevel = 0, smooth = true, arc = 360, start = 0 } = {}) {
    const d = v3.sub(b, a), L = v3.len(d), w = v3.norm(d), u = v3.norm(v3.cross(w, Math.abs(w[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0])), t = v3.cross(w, u);
    const rep = (REP.get(this.st.mat) || 1) / this.st.uvs, sl = (r0 - r1) / (L || 1), full = arc >= 360;
    const rings = [];
    if (bevel > 0) rings.push([0, r0 - bevel, -1], [bevel, r0, 0], [L - bevel, r1, 0], [L, r1 - bevel, 1]); else rings.push([0, r0, 0], [L, r1, 0]);
    const at = (k, h, r) => { const g = (start + arc * k / seg) * Math.PI / 180, c = Math.cos(g), s = Math.sin(g); return { p: v3.add(v3.mad(a, w, h), v3.add(v3.mul(u, c * r), v3.mul(t, s * r))), n: v3.add(v3.mul(u, c), v3.mul(t, s)) }; };
    const dir = (h, k) => h[2] ? h[2] * 0.7 : sl;
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < seg; k++) {
      const A = rings[i], B = rings[i + 1], c = 2 * Math.PI * Math.max(r0, r1);
      const f = (R, kk) => { this.thin = R[1] < .03 ? R[1] : 0; const o = at(kk, R[0], R[1]); let n = o.n; if (!smooth) n = at(k + 0.5, 0, 1).n; return this._v(o.p, v3.norm(v3.mad(n, w, dir(R))), [kk / seg * c / rep, R[0] / rep]); };
      const q = [f(A, k), f(A, k + 1), f(B, k + 1), f(B, k)]; this._t(q[0], q[1], q[2]); this._t(q[0], q[2], q[3]);
    }
    this.thin = 0; if (caps && full) for (const [h, r, s] of [[0, r0 - bevel, -1], [L, r1 - bevel, 1]]) {
      if (r <= 1e-4) continue; const n = v3.mul(w, s), ids = [];
      for (let k = 0; k < seg; k++) { const p = at(k, h, r).p; ids.push(this._v(p, n, this._uv(p, n))); }
      for (let k = 1; k < seg - 1; k++) if (s > 0) this._t(ids[0], ids[k], ids[k + 1]); else this._t(ids[0], ids[k + 1], ids[k]);
    }
    return this;
  }
  // Surface of revolution around a vertical axis at (x, z). profile = [[radius, y], ...] from bottom to top. Smooth unless hard = true.
  lathe(x, z, profile, { seg = 16, hard = false, arc = 360, start = 0 } = {}) {
    const rep = (REP.get(this.st.mat) || 1) / this.st.uvs, n = profile.length, segN = [];
    for (let i = 0; i < n - 1; i++) { const a = profile[i], b = profile[i + 1], e = norm2(b[0] - a[0], b[1] - a[1]); segN.push([e[1], -e[0]]); }
    let run = 0;
    for (let i = 0; i < n - 1; i++) {
      const a = profile[i], b = profile[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let na = segN[i], nb = segN[i];
      if (!hard) { if (i > 0 && segN[i - 1][0] * segN[i][0] + segN[i - 1][1] * segN[i][1] > 0.4) na = norm2(segN[i - 1][0] + segN[i][0], segN[i - 1][1] + segN[i][1]); if (i < n - 2 && segN[i + 1][0] * segN[i][0] + segN[i + 1][1] * segN[i][1] > 0.4) nb = norm2(segN[i + 1][0] + segN[i][0], segN[i + 1][1] + segN[i][1]); }
      const circ = 2 * Math.PI * Math.max(a[0], b[0], 0.05);
      for (let k = 0; k < seg; k++) {
        const g = q => (start + arc * q / seg) * Math.PI / 180, f = (P, nn, q, s) => { const c = Math.cos(g(q)), t = -Math.sin(g(q)); return this._v([x + c * P[0], P[1], z + t * P[0]], [c * nn[0], nn[1], t * nn[0]], [q / seg * circ / rep, (run + s) / rep]); };
        const A = f(a, na, k, 0), B = f(a, na, k + 1, 0), C = f(b, nb, k + 1, L), D = f(b, nb, k, L);
        if (a[0] > 1e-5) this._t(A, B, C); if (b[0] > 1e-5) this._t(A, C, D);
      }
      run += L;
    }
    return this;
  }
  sphere(x, y, z, r, { seg = 12, rings = 8, sy = 1, sx = 1, sz = 1, from = 0, to = 180 } = {}) {
    const prof = []; for (let i = 0; i <= rings; i++) { const a = (180 - (from + (to - from) * (1 - i / rings))) * Math.PI / 180; prof.push([Math.sin(a) * r, -Math.cos(a) * -1 * -r]); }
    prof.sort((a, b) => a[1] - b[1]);
    this.save(); this.move(x, y, z); this.scale(sx, sy, sz); this.lathe(0, 0, prof, { seg }); return this.restore();
  }
  // Round bar along a polyline: pipes, rails, hoses, cables, tree branches. r may be a number or a list per point.
  tube(pts, r = 0.03, { seg = 6, caps = true, closed = false } = {}) {
    const n = pts.length, rr = i => Array.isArray(r) ? r[Math.min(i, r.length - 1)] : r, rep = (REP.get(this.st.mat) || 1) / this.st.uvs;
    let up = null, prev = null, run = 0; const rings = [];
    for (let i = 0; i < n + (closed ? 1 : 0); i++) {
      const p = pts[i % n], a = pts[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
      const w = v3.norm(v3.sub(b, a)); if (!up) up = Math.abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      const u = v3.norm(v3.cross(w, up)), t = v3.cross(u, w); up = v3.norm(t);
      if (prev) run += v3.len(v3.sub(p, prev)); prev = p;
      rings.push({ p, u, t, run, r: rr(i % n), w });
    }
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < seg; k++) {
      const f = (R, q) => { this.thin = R.r < .03 ? R.r : 0; const g = q / seg * 2 * Math.PI, d = v3.add(v3.mul(R.u, Math.cos(g)), v3.mul(R.t, Math.sin(g))); return this._v(v3.mad(R.p, d, R.r), d, [q / seg * 2 * Math.PI * R.r / rep, R.run / rep]); };
      const A = f(rings[i], k), B = f(rings[i], k + 1), C = f(rings[i + 1], k + 1), D = f(rings[i + 1], k); this._t(A, C, B); this._t(A, D, C);
    }
    this.thin = 0; if (caps && !closed) for (const [R, s] of [[rings[0], -1], [rings[rings.length - 1], 1]]) {
      const nn = v3.mul(R.w, s), ids = []; for (let k = 0; k < seg; k++) { const g = k / seg * 2 * Math.PI, d = v3.add(v3.mul(R.u, Math.cos(g)), v3.mul(R.t, Math.sin(g))), p = v3.mad(R.p, d, R.r); ids.push(this._v(p, nn, this._uv(p, nn))); }
      for (let k = 1; k < seg - 1; k++) if (s > 0) this._t(ids[0], ids[k + 1], ids[k]); else this._t(ids[0], ids[k], ids[k + 1]);
    }
    return this;
  }
  // Skin through cross-sections: sections = [{ring: [[x,y,z],...]}, ...], all with the same point count. Smooth shading. For fuselages, noses, body parts.
  loft(sections, { closed = true, capA = true, capB = true, hard = false } = {}) {
    const S = sections.map(s => s.ring || s), n = S[0].length, rep = (REP.get(this.st.mat) || 1) / this.st.uvs, m = S.length;
    const nrm = (i, k) => {
      const a = S[Math.max(0, i - 1)][k], b = S[Math.min(m - 1, i + 1)][k], c = S[i][closed ? (k + n - 1) % n : Math.max(0, k - 1)], d = S[i][closed ? (k + 1) % n : Math.min(n - 1, k + 1)];
      return v3.norm(v3.cross(v3.sub(d, c), v3.sub(b, a)));
    };
    const cen = S.map(r => r.reduce((s, p) => v3.add(s, p), [0, 0, 0]).map(x => x / n));
    const q0 = v3.sub(S[0][0], cen[0]), flip = v3.dot(nrm(0, 0), q0) < 0 && v3.dot(nrm(Math.min(1, m - 1), 0), v3.sub(S[Math.min(1, m - 1)][0], cen[Math.min(1, m - 1)])) < 0 ? -1 : 1;
    let run = 0;
    for (let i = 0; i < m - 1; i++) {
      const L = v3.len(v3.sub(cen[i + 1], cen[i])); let per = 0;
      for (let k = 0; k < (closed ? n : n - 1); k++) {
        const k2 = (k + 1) % n, w = v3.len(v3.sub(S[i][k2], S[i][k]));
        const P = [S[i][k], S[i][k2], S[i + 1][k2], S[i + 1][k]], hn = hard ? v3.mul(v3.norm(v3.cross(v3.sub(P[1], P[0]), v3.sub(P[3], P[0]))), flip) : null;
        const f = (ii, kk, pr, ru) => this._v(S[ii][kk], hn || v3.mul(nrm(ii, kk), flip), [pr / rep, ru / rep]);
        const A = f(i, k, per, run), B = f(i, k2, per + w, run), C = f(i + 1, k2, per + w, run + L), D = f(i + 1, k, per, run + L);
        if (flip > 0) { this._t(A, B, C); this._t(A, C, D); } else { this._t(A, C, B); this._t(A, D, C); }
        per += w;
      }
      run += L;
    }
    for (const [on, i, o] of [[capA, 0, 1], [capB, m - 1, m - 2]]) if (on && closed) {
      const nn = v3.norm(v3.sub(cen[i], cen[o])), ids = S[i].map(p => this._v(p, nn, this._uv(p, nn)));
      const t = v3.dot(v3.cross(v3.sub(S[i][1], S[i][0]), v3.sub(S[i][2], S[i][0])), nn) > 0;
      for (let k = 1; k < n - 1; k++) if (t) this._t(ids[0], ids[k], ids[k + 1]); else this._t(ids[0], ids[k + 1], ids[k]);
    }
    return this;
  }
  // Elliptic ring in the plane across X, for loft(): centre (x, y, z), half sizes ry, rz, power p (2 = ellipse, 4 = rounded box)
  static ring(x, y, z, ry, rz, n = 12, p = 2) { const r = []; for (let k = 0; k < n; k++) { const a = k / n * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), f = Math.pow(Math.pow(Math.abs(c), p) + Math.pow(Math.abs(s), p), -1 / p); r.push([x, y + s * f * ry, z + c * f * rz]); } return r; }

  // Appends another model with the current transform; optional tint multiplier.
  add(o, { tint = null } = {}) {
    const base = this.pos.length / 3, fl = det3(this.m) < 0;
    for (let i = 0; i < o.pos.length; i += 3) {
      const p = xfP(this.m, [o.pos[i], o.pos[i + 1], o.pos[i + 2]]), n = xfN(this.m, [o.nor[i], o.nor[i + 1], o.nor[i + 2]]), h = Math.hypot(o.nor[i], o.nor[i + 1], o.nor[i + 2]); if (h > .3 && h < .9) for (const e of [0, 1, 2]) n[e] *= h; this.pos.push(...p); this.nor.push(...n);
      const j = i / 3; this.uv.push(o.uv[j * 2], o.uv[j * 2 + 1]); this.lay.push(o.lay[j]);
      this.col.push(o.col[j * 4] * (tint ? tint[0] : 1), o.col[j * 4 + 1] * (tint ? tint[1] : 1), o.col[j * 4 + 2] * (tint ? tint[2] : 1), o.col[j * 4 + 3]);
      if (o.piv[j * 4 + 3]) { const c = xfP(this.m, [o.piv[j * 4], o.piv[j * 4 + 1], o.piv[j * 4 + 2]]); this.piv.push(...c, o.piv[j * 4 + 3]); this.hasPiv = true; } else this.piv.push(0, 0, 0, 0);
      if (o.hasBone) { this.bone.push(o.bone[j * 3], o.bone[j * 3 + 1], o.bone[j * 3 + 2]); this.hasBone = true; } else this.bone.push(...(this.st.bone || [0, 0, 0]));
    }
    for (let i = 0; i < o.idx.length; i += 3) if (fl) this.idx.push(base + o.idx[i], base + o.idx[i + 2], base + o.idx[i + 1]); else this.idx.push(base + o.idx[i], base + o.idx[i + 1], base + o.idx[i + 2]);
    return this;
  }
  bounds() { const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = 0; i < this.pos.length; i++) { const k = i % 3; if (this.pos[i] < a[k]) a[k] = this.pos[i]; if (this.pos[i] > b[k]) b[k] = this.pos[i]; } return { min: a, max: b, size: v3.sub(b, a) }; }

  // Bakes ambient occlusion into the vertex colours: rays against the model itself and the ground plane. Slow; used by the offline baker.
  bakeAO({ rays = 24, dist = 1.2, ground = true, strength = 1, extra = null } = {}) { bakeAO([this], { rays, dist, ground, strength, extra }); return this; }

  // Compact typed arrays for the GPU.
  arrays() {
    const n = this.verts, pos = new Float32Array(this.pos), nor = new Int8Array(n * 4), col = new Uint8Array(n * 4), lay = new Uint8Array(n), uv = new Float32Array(this.uv);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) { nor[i * 4 + k] = Math.round(this.nor[i * 3 + k] * 127); col[i * 4 + k] = Math.max(0, Math.min(255, Math.round(this.col[i * 4 + k] * 127.5))); } // tint range 0..2
      col[i * 4 + 3] = Math.max(0, Math.min(255, Math.round(this.col[i * 4 + 3] * 255))); lay[i] = this.lay[i];
    }
    const idx = n > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx);
    return { pos, nor, uv, col, lay, idx, piv: this.hasPiv ? new Float32Array(this.piv) : null, bone: this.hasBone ? new Float32Array(this.bone) : null };
  }
}

function norm2(x, y) { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; }
// Ear clipping for simple polygons given counter-clockwise.
export function triangulate(P) {
  const n = P.length, ix = [...Array(n).keys()], out = [];
  const cr = (a, b, c) => (P[b][0] - P[a][0]) * (P[c][1] - P[a][1]) - (P[b][1] - P[a][1]) * (P[c][0] - P[a][0]);
  let guard = n * n;
  while (ix.length > 3 && guard-- > 0) {
    let done = false;
    for (let i = 0; i < ix.length; i++) {
      const a = ix[(i + ix.length - 1) % ix.length], b = ix[i], c = ix[(i + 1) % ix.length];
      if (cr(a, b, c) <= 1e-12) continue;
      if (ix.some(p => p !== a && p !== b && p !== c && cr(a, b, p) >= 0 && cr(b, c, p) >= 0 && cr(c, a, p) >= 0)) continue;
      out.push([a, b, c]); ix.splice(i, 1); done = true; break;
    }
    if (!done) { ix.splice(0, 1); }
  }
  if (ix.length === 3) out.push([ix[0], ix[1], ix[2]]);
  return out;
}

// Vertex AO for a set of models placed together (e.g. hull + turret at its mount: [{model, at:[x,y,z]}]).
export function bakeAO(list, { rays = 24, dist = 1.2, ground = true, strength = 1, extra = null } = {}) {
  const items = list.map(o => o.model ? o : { model: o, at: [0, 0, 0] }), T = [];
  for (const { model: m, at } of extra ? items.concat(extra) : items) for (let i = 0; i < m.idx.length; i += 3) {
    const g = k => { const j = m.idx[i + k] * 3; return [m.pos[j] + at[0], m.pos[j + 1] + at[1], m.pos[j + 2] + at[2]]; }; const a = g(0), b = g(1), c = g(2); T.push(a, v3.sub(b, a), v3.sub(c, a));
  }
  // uniform grid over triangles
  const nT = T.length / 3; if (!nT) return; let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < nT; i++) { const a = T[i * 3], b = v3.add(a, T[i * 3 + 1]), c = v3.add(a, T[i * 3 + 2]); for (const p of [a, b, c]) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); } }
  const cs = Math.max(0.12, Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 48), D = [0, 1, 2].map(k => Math.max(1, Math.ceil((hi[k] - lo[k]) / cs) + 1)), cells = new Map();
  for (let i = 0; i < nT; i++) {
    const a = T[i * 3], b = v3.add(a, T[i * 3 + 1]), c = v3.add(a, T[i * 3 + 2]), l = [0, 1, 2].map(k => Math.floor((Math.min(a[k], b[k], c[k]) - lo[k]) / cs)), h = [0, 1, 2].map(k => Math.floor((Math.max(a[k], b[k], c[k]) - lo[k]) / cs));
    for (let x = l[0]; x <= h[0]; x++) for (let y = l[1]; y <= h[1]; y++) for (let z = l[2]; z <= h[2]; z++) { const q = x + D[0] * (y + D[1] * z); let e = cells.get(q); if (!e) cells.set(q, e = []); e.push(i); }
  }
  const stamp = new Int32Array(nT).fill(-1); let ray = 0;
  const hit = (o, d) => { // nearest hit distance within dist
    ray++; let best = dist; const steps = Math.ceil(dist / (cs * 0.5));
    let last = -1;
    for (let s = 0; s <= steps; s++) {
      const t = s * cs * 0.5; if (t > best) break;
      const x = Math.floor((o[0] + d[0] * t - lo[0]) / cs), y = Math.floor((o[1] + d[1] * t - lo[1]) / cs), z = Math.floor((o[2] + d[2] * t - lo[2]) / cs);
      if (x < 0 || y < 0 || z < 0 || x >= D[0] || y >= D[1] || z >= D[2]) continue; const q = x + D[0] * (y + D[1] * z); if (q === last) continue; last = q;
      const e = cells.get(q); if (!e) continue;
      for (const i of e) { if (stamp[i] === ray) continue; stamp[i] = ray;
        const A = T[i * 3], e1 = T[i * 3 + 1], e2 = T[i * 3 + 2], p = v3.cross(d, e2), det = v3.dot(e1, p); if (Math.abs(det) < 1e-9) continue;
        const inv = 1 / det, s0 = v3.sub(o, A), u = v3.dot(s0, p) * inv; if (u < -1e-4 || u > 1.0001) continue; const qv = v3.cross(s0, e1), w = v3.dot(d, qv) * inv; if (w < -1e-4 || u + w > 1.0001) continue; const tt = v3.dot(e2, qv) * inv; if (tt > 1e-3 && tt < best) best = tt; }
    }
    if (ground && d[1] < -1e-3) { const t = -o[1] / d[1]; if (t > 0 && t < best) best = t; }
    return best;
  };
  const dirs = []; for (let i = 0; i < rays; i++) { const u = (i + 0.5) / rays, r = Math.sqrt(u), a = i * 2.399963; dirs.push([r * Math.cos(a), Math.sqrt(1 - u), r * Math.sin(a)]); }
  for (const { model: m, at } of items) {
    const memo = new Map();
    for (let i = 0; i < m.pos.length; i += 3) {
      const p = [m.pos[i] + at[0], m.pos[i + 1] + at[1], m.pos[i + 2] + at[2]], n = [m.nor[i], m.nor[i + 1], m.nor[i + 2]];
      const key = p.map(x => Math.round(x * 100)).join() + '|' + n.map(x => Math.round(x * 6)).join();
      let ao = memo.get(key);
      if (ao === undefined) {
        const t = v3.norm(v3.cross(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), b = v3.cross(n, t), o = v3.mad(p, n, 0.012); let s = 0;
        for (const d of dirs) { const w = [t[0] * d[0] + n[0] * d[1] + b[0] * d[2], t[1] * d[0] + n[1] * d[1] + b[1] * d[2], t[2] * d[0] + n[2] * d[1] + b[2] * d[2]], h = hit(o, w); s += h >= dist ? 1 : Math.pow(h / dist, 0.7) * 0.85; }
        ao = Math.pow(s / rays, 1.15 * strength); memo.set(key, ao);
      }
      m.col[i / 3 * 4 + 3] *= 0.12 + 0.88 * ao;
    }
  }
}
