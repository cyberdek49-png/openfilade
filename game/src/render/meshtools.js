// Mesh work on plain typed arrays, fast enough to run while the game loads: soft shading in corners (ambient occlusion by voxels), merging of equal corners, coarser copies for far zooms.
// A mesh is what Model.arrays() returns: { pos Float32 x3, nor Int8 x4, uv Float32 x2, col Uint8 x4 (a = brightness of the ambient light), lay Uint8, idx, piv Float32 x4 | null, bone Float32 x3 | null }.
const { floor, ceil, max, min, sqrt, round, imul, cos, sin } = Math;

// Grid that knows where the surface of a group of models is. items: [{ a: mesh, at: [x, y, z], yaw (radians, turn about Y), solid: false = casts no shade }]
function voxels(items, cell, pad, limit, fill = true) {
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; const W = [];
  for (const it of items) {
    const p = it.a.pos, n = p.length, q = new Float32Array(n), [ax, ay, az] = it.at || [0, 0, 0], c = cos(it.yaw || 0), s = sin(it.yaw || 0);
    for (let i = 0; i < n; i += 3) { const x = p[i], z = p[i + 2], X = q[i] = c * x + s * z + ax, Y = q[i + 1] = p[i + 1] + ay, Z = q[i + 2] = -s * x + c * z + az; if (X < lo[0]) lo[0] = X; if (Y < lo[1]) lo[1] = Y; if (Z < lo[2]) lo[2] = Z; if (X > hi[0]) hi[0] = X; if (Y > hi[1]) hi[1] = Y; if (Z > hi[2]) hi[2] = Z; }
    W.push(q);
  }
  let D; for (;;) { D = [0, 1, 2].map(k => ceil((hi[k] - lo[k]) / cell) + 2 * pad + 3); if (D[0] * D[1] * D[2] <= limit) break; cell *= 1.12; }
  const O = lo.map(v => v - (pad + 1) * cell), g = new Uint8Array(D[0] * D[1] * D[2]), sx = 1, sy = D[0], sz = D[0] * D[1], k = 1 / cell;
  const mark = (m, from, to) => {
    const it = items[m]; if (it.solid === false) return; const q = W[m], ix = it.a.idx, st = .7 * cell;
    for (let t = from; t < to; t += 3) {
      const a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3, ux = q[b] - q[a], uy = q[b + 1] - q[a + 1], uz = q[b + 2] - q[a + 2], vx = q[c] - q[a], vy = q[c + 1] - q[a + 1], vz = q[c + 2] - q[a + 2], wx = vx - ux, wy = vy - uy, wz = vz - uz;
      const n = min(400, max(1, ceil(sqrt(max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz, wx * wx + wy * wy + wz * wz)) / st))), f = 1 / n, X = (q[a] - O[0]) * k, Y = (q[a + 1] - O[1]) * k, Z = (q[a + 2] - O[2]) * k, fk = f * k;
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) g[floor(X + (ux * i + vx * j) * fk) + sy * floor(Y + (uy * i + vy * j) * fk) + sz * floor(Z + (uz * i + vz * j) * fk)] = 1;
    }
  };
  if (fill) items.forEach((it, m) => mark(m, 0, it.a.idx.length));
  return { g, D, O, cell, sx, sy, sz, W, mark };
}

// Directions spread evenly over the sphere
const DIRS = n => { const o = []; for (let i = 0; i < n; i++) { const y = 1 - (i + .5) * 2 / n, r = sqrt(1 - y * y), a = i * 2.399963; o.push([r * cos(a), y, r * sin(a)]); } return o; };
const DIR = DIRS(44);

// Darkens the ambient light of every corner by what stands around it. dist = reach in metres, ground = the plane y = 0 counts as well, dark = darkest value.
// ends (first item only): index counts of the storeys of a building. Each storey is shaded only by itself and what lies below, because the game takes the upper floors away to look inside.
export function shade(items, { cell = .07, dist = 1.2, ground = true, strength = 1, dark = .12, limit = 5e6, ends = null } = {}) {
  if (!items.length) return; const pad = ceil(dist / cell) + 2, V = voxels(items, cell, pad, limit, !ends), { g, D, O, sy, sz } = V, c = V.cell, k = 1 / c;
  if (ground) { const y = min(D[1], max(0, floor((0 - O[1]) * k))); for (let z = 0; z < D[2]; z++) g.fill(1, z * sz, z * sz + y * sy); }
  const n = min(pad - 1, max(3, ceil(dist / c))), ND = DIR.length, off = new Int32Array(ND * n), val = new Float32Array(n + 1); for (let s = 0; s < n; s++) val[s] = Math.pow((s + 1.2) * c / dist, .7) * .85; val[n] = 1;
  for (let d = 0; d < ND; d++) for (let s = 0; s < n; s++) off[d * n + s] = round(DIR[d][0] * (s + .6)) + sy * round(DIR[d][1] * (s + .6)) + sz * round(DIR[d][2] * (s + .6));
  const light = (m, pick) => {
    const it = items[m]; if (it.light === false) return; const { nor, col } = it.a, q = V.W[m], N = q.length / 3, cy = cos(it.yaw || 0), si = sin(it.yaw || 0), e = 1.45 * k * c;
    for (let i = 0; i < N; i++) {
      if (pick && !pick(i)) continue; const x0 = nor[i * 4] / 127, y0 = nor[i * 4 + 1] / 127, z0 = nor[i * 4 + 2] / 127, nx = cy * x0 + si * z0, ny = y0, nz = -si * x0 + cy * z0;
      const X = (q[i * 3] - O[0]) * k + nx * e, Y = (q[i * 3 + 1] - O[1]) * k + ny * e, Z = (q[i * 3 + 2] - O[2]) * k + nz * e, b = floor(X) + sy * floor(Y) + sz * floor(Z); let sum = 0, tot = 0;
      for (let d = 0; d < ND; d++) { const w = nx * DIR[d][0] + ny * DIR[d][1] + nz * DIR[d][2]; if (w < .12) continue; tot += w; let s = 0; const o = d * n; while (s < n && !g[b + off[o + s]]) s++; sum += w * val[s]; }
      const ao = tot ? Math.pow(sum / tot, 1.15 * strength) : 1; col[i * 4 + 3] = max(0, min(255, round(col[i * 4 + 3] * (dark + (1 - dark) * ao))));
    }
  };
  if (!ends) { for (let m = 0; m < items.length; m++) light(m); return; }
  const ix = items[0].a.idx, lv = new Uint8Array(items[0].a.pos.length / 3); let from = 0; for (let m = 1; m < items.length; m++) V.mark(m, 0, items[m].a.idx.length);
  for (let s = 0; s < ends.length; s++) { const to = ends[s]; for (let i = from; i < to; i++) if (!lv[ix[i]]) lv[ix[i]] = s + 1; V.mark(0, from, to); light(0, i => lv[i] === s + 1); from = to; } for (let m = 1; m < items.length; m++) light(m);
}

const hash = (K, i, n) => { let h = 0x9e3779b9; for (let j = 0; j < n; j++) h = imul(h ^ K[i + j], 0x85ebca6b) ^ (h >>> 13); return (h ^ h >>> 16) >>> 0; };
const same = (K, a, b, n) => { for (let j = 0; j < n; j++) if (K[a + j] !== K[b + j]) return false; return true; };
// groups equal rows of K (n numbers each) -> [row -> group, number of groups, first row of each group]
function group(K, n) {
  const N = K.length / n; let size = 16; while (size < N * 2) size *= 2; const T = new Int32Array(size).fill(-1), to = new Uint32Array(N), first = new Uint32Array(N); let c = 0;
  for (let i = 0; i < N; i++) { let h = hash(K, i * n, n) & (size - 1); for (;;) { const t = T[h]; if (t < 0) { T[h] = c; first[c] = i; to[i] = c++; break; } if (same(K, first[t] * n, i * n, n)) { to[i] = t; break; } h = (h + 1) & (size - 1); } }
  return [to, c, first];
}
const index = (a, n) => n > 65535 ? new Uint32Array(a) : new Uint16Array(a);

// Merges corners that are equal in everything: less memory, nothing changes to the eye.
export function weld(a) {
  const N = a.pos.length / 3, B = 11, K = new Int32Array(N * B), { pos, nor, uv, col, lay, piv, bone } = a;
  for (let i = 0; i < N; i++) { const k = i * B; K[k] = round(pos[i * 3] * 2000); K[k + 1] = round(pos[i * 3 + 1] * 2000); K[k + 2] = round(pos[i * 3 + 2] * 2000); K[k + 3] = nor[i * 4] << 16 ^ (nor[i * 4 + 1] & 255) << 8 ^ (nor[i * 4 + 2] & 255); K[k + 4] = round(uv[i * 2] * 1000); K[k + 5] = round(uv[i * 2 + 1] * 1000); K[k + 6] = col[i * 4] << 16 | col[i * 4 + 1] << 8 | col[i * 4 + 2]; K[k + 7] = lay[i] << 8 | col[i * 4 + 3];
    if (piv) { K[k + 8] = piv[i * 4 + 3] * 100000 + round(piv[i * 4] * 500); K[k + 9] = round(piv[i * 4 + 1] * 500); K[k + 10] = round(piv[i * 4 + 2] * 500); } else if (bone) { K[k + 8] = bone[i * 3] * 1000 + bone[i * 3 + 1]; K[k + 9] = round(bone[i * 3 + 2] * 200); } }
  const [to, c, first] = group(K, B), take = (s, n, T) => { const o = new T(c * n); for (let i = 0; i < c; i++) for (let j = 0, f = first[i] * n; j < n; j++) o[i * n + j] = s[f + j]; return o; }, ix = index(a.idx.length, c); for (let i = 0; i < ix.length; i++) ix[i] = to[a.idx[i]];
  return { ...a, pos: take(pos, 3, Float32Array), nor: take(nor, 4, Int8Array), uv: take(uv, 2, Float32Array), col: take(col, 4, Uint8Array), lay: take(lay, 1, Uint8Array), piv: piv ? take(piv, 4, Float32Array) : null, bone: bone ? take(bone, 3, Float32Array) : null, idx: ix };
}

// Coarser copy: all corners inside one little cube that look the same way and wear the same material become one. cell = size of the cube in metres.
// ends (optional): index counts that must stay valid cuts (storeys of a building) -> returned as `ends` for the new mesh.
export function coarse(a, cell, ends = null) {
  const N = a.pos.length / 3, B = 6, K = new Int32Array(N * B), { pos, nor, uv, col, lay, piv, bone } = a, k = 1 / cell;
  for (let i = 0; i < N; i++) { const j = i * B; K[j] = floor(pos[i * 3] * k + .5); K[j + 1] = floor(pos[i * 3 + 1] * k + .5); K[j + 2] = floor(pos[i * 3 + 2] * k + .5); K[j + 3] = round(nor[i * 4] / 105) * 9 + round(nor[i * 4 + 1] / 105) * 3 + round(nor[i * 4 + 2] / 105); K[j + 4] = lay[i];
    if (piv && piv[i * 4 + 3]) K[j + 5] = piv[i * 4 + 3] * 1e6 + round(piv[i * 4] * 20) * 400 + round(piv[i * 4 + 1] * 20) + round(piv[i * 4 + 2] * 20) * 7; else if (bone) K[j + 5] = bone[i * 3]; }
  const [to, c, first] = group(K, B), n = new Float32Array(c), P = new Float32Array(c * 3), S = new Float32Array(c * 3), C = new Float32Array(c * 4);
  for (let i = 0; i < N; i++) { const t = to[i]; n[t]++; for (let j = 0; j < 3; j++) { P[t * 3 + j] += pos[i * 3 + j]; S[t * 3 + j] += nor[i * 4 + j]; } for (let j = 0; j < 4; j++) C[t * 4 + j] += col[i * 4 + j]; }
  const o = { ...a, pos: P, nor: new Int8Array(c * 4), uv: new Float32Array(c * 2), col: new Uint8Array(c * 4), lay: new Uint8Array(c), piv: piv ? new Float32Array(c * 4) : null, bone: bone ? new Float32Array(c * 3) : null };
  for (let i = 0; i < c; i++) {
    const m = 1 / n[i], f = first[i], l = sqrt(S[i * 3] ** 2 + S[i * 3 + 1] ** 2 + S[i * 3 + 2] ** 2) || 1; for (let j = 0; j < 3; j++) { P[i * 3 + j] *= m; o.nor[i * 4 + j] = round(S[i * 3 + j] / l * 127); } for (let j = 0; j < 4; j++) o.col[i * 4 + j] = round(C[i * 4 + j] * m);
    o.uv[i * 2] = uv[f * 2]; o.uv[i * 2 + 1] = uv[f * 2 + 1]; o.lay[i] = lay[f]; if (piv) for (let j = 0; j < 4; j++) o.piv[i * 4 + j] = piv[f * 4 + j]; if (bone) for (let j = 0; j < 3; j++) o.bone[i * 3 + j] = bone[f * 3 + j];
  }
  // triangles that still have three different corners, each only once
  const X = a.idx, T = X.length / 3, R = new Int32Array(T * 3), keep = []; let r = 0;
  for (let t = 0; t < T; t++) { let p = to[X[t * 3]], q = to[X[t * 3 + 1]], s = to[X[t * 3 + 2]]; if (p === q || q === s || p === s) continue; if (q < p && q < s) [p, q, s] = [q, s, p]; else if (s < p && s < q) [p, q, s] = [s, p, q]; R[r * 3] = p; R[r * 3 + 1] = q; R[r * 3 + 2] = s; keep.push(t); r++; }
  const [, m, fst] = group(R.subarray(0, r * 3), 3), ix = index(m * 3, c), E = ends ? ends.slice() : null; let e = 0;
  for (let i = 0; i < m; i++) { const f = fst[i]; if (E) while (e < ends.length && keep[f] * 3 >= ends[e]) E[e++] = i * 3; ix[i * 3] = R[f * 3]; ix[i * 3 + 1] = R[f * 3 + 1]; ix[i * 3 + 2] = R[f * 3 + 2]; }
  if (E) { while (e < E.length) E[e++] = m * 3; o.ends = E; } o.idx = ix; return o;
}

// Joins meshes into one: list = [{ a, at: [x, y, z], yaw (radians) }]
export function join(list) {
  let n = 0, t = 0, piv = false, bone = false; for (const { a } of list) { n += a.pos.length / 3; t += a.idx.length; piv ||= !!a.piv; bone ||= !!a.bone; }
  const o = { pos: new Float32Array(n * 3), nor: new Int8Array(n * 4), uv: new Float32Array(n * 2), col: new Uint8Array(n * 4), lay: new Uint8Array(n), piv: piv ? new Float32Array(n * 4) : null, bone: bone ? new Float32Array(n * 3) : null, idx: index(t, n) }; let v = 0, i = 0;
  for (const { a, at = [0, 0, 0], yaw = 0 } of list) {
    const N = a.pos.length / 3, c = cos(yaw), s = sin(yaw); o.uv.set(a.uv, v * 2); o.col.set(a.col, v * 4); o.lay.set(a.lay, v); if (a.bone) o.bone.set(a.bone, v * 3);
    for (let k = 0; k < N; k++) { const x = a.pos[k * 3], z = a.pos[k * 3 + 2], X = a.nor[k * 4], Z = a.nor[k * 4 + 2], j = (v + k) * 3, q = (v + k) * 4; o.pos[j] = c * x + s * z + at[0]; o.pos[j + 1] = a.pos[k * 3 + 1] + at[1]; o.pos[j + 2] = -s * x + c * z + at[2]; o.nor[q] = round(c * X + s * Z); o.nor[q + 1] = a.nor[k * 4 + 1]; o.nor[q + 2] = round(-s * X + c * Z);
      if (a.piv && a.piv[k * 4 + 3]) { const px = a.piv[k * 4], pz = a.piv[k * 4 + 2]; o.piv[q] = c * px + s * pz + at[0]; o.piv[q + 1] = a.piv[k * 4 + 1] + at[1]; o.piv[q + 2] = -s * px + c * pz + at[2]; o.piv[q + 3] = a.piv[k * 4 + 3]; } }
    for (let k = 0; k < a.idx.length; k++) o.idx[i++] = a.idx[k] + v; v += N;
  }
  return o;
}
export const buffers = (a, out = []) => { for (const k of ['pos', 'nor', 'uv', 'col', 'lay', 'idx', 'piv', 'bone', 'ends']) if (a[k]?.buffer) out.push(a[k].buffer); return out; };

