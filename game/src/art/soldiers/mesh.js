// Finished meshes of soldiers, their gear and hand weapons: shape, folds, dirt, equal vertices joined, shade in the corners. Uses nothing of the browser, so it may run in a worker thread.
//   soldierMesh('body' | 'gear' | 'item', name, lod) -> { pos, nor, uv, col, lay, bone, piv: null, idx, tris }        lod 3 = finest, 0 = close-up, 1 = normal, 2 = far
//   steps(kind, name, lod)                           -> generator that does the same in pieces of a few milliseconds and returns the mesh, for a page that has to go on drawing
import { BODIES, GEAR } from './body.js';
import { WEAPONS } from './weapons.js';
import { wear } from './detail.js';
import { ACCENT } from '../kit.js';

const TABLE = { body: BODIES, gear: GEAR, item: WEAPONS }, FLAT = new Set(['cord', 'beam']), store = new Map();

// Joins equal vertices: fewer vertices to skin. Compares position and picture to a quarter of a millimetre, direction, colour, layer and bones; the shade is not compared.
function weld(a) {
  const n = a.pos.length / 3, W = 9, Q = new Int32Array(n * W); let size = 1024; while (size < n * 2) size *= 2; const table = new Int32Array(size).fill(-1), remap = new Uint32Array(n), keep = new Uint32Array(n); let c = 0; const r = Math.round;
  for (let i = 0; i < n; i++) {
    const o = i * W, v = i * 4, p = i * 3; Q[o] = r(a.pos[p] * 4096); Q[o + 1] = r(a.pos[p + 1] * 4096); Q[o + 2] = r(a.pos[p + 2] * 4096); Q[o + 3] = (a.nor[v] >> 2 & 255) << 16 | (a.nor[v + 1] >> 2 & 255) << 8 | a.nor[v + 2] >> 2 & 255; Q[o + 4] = r(a.uv[i * 2] * 4096); Q[o + 5] = r(a.uv[i * 2 + 1] * 4096); Q[o + 6] = a.col[v] << 16 | a.col[v + 1] << 8 | a.col[v + 2];
    if (a.bone) { Q[o + 7] = r(a.bone[p] * 512) * 32768 + r(a.bone[p + 1] * 512); Q[o + 8] = r(a.bone[p + 2] * 4096) * 256 + a.lay[i]; } else Q[o + 8] = a.lay[i];
    let h = 0; for (let k = 0; k < W; k++) h = Math.imul(h ^ Q[o + k], 0x9E3779B1) ^ h >>> 13; let s = (h ^ h >>> 16) & size - 1;
    for (;; s = s + 1 & size - 1) { const j = table[s]; if (j < 0) { table[s] = c; keep[c] = i; remap[i] = c++; break; } const e = keep[j] * W; let same = true; for (let k = 0; k < W; k++) if (Q[e + k] !== Q[o + k]) { same = false; break; } if (same) { remap[i] = j; break; } }
  }
  const pick = (src, w) => { if (!src) return src; const o = new src.constructor(c * w); for (let j = 0; j < c; j++) for (let k = 0; k < w; k++) o[j * w + k] = src[keep[j] * w + k]; return o; }, m = a.idx.length, idx = c < 65536 ? new Uint16Array(m) : new Uint32Array(m); for (let i = 0; i < m; i++) idx[i] = remap[a.idx[i]];
  return { pos: pick(a.pos, 3), nor: pick(a.nor, 4), uv: pick(a.uv, 2), col: pick(a.col, 4), lay: pick(a.lay, 1), bone: pick(a.bone, 3), piv: null, idx, tris: m / 3 };
}

// Shade in the corners, the same sum as bakeAO of kit.js for one thing of a man's size, about eight times as fast: plain number arrays, small cells, steps exactly from cell to cell
function corners(m, { rays, dist, strength }) {
  const X = m.idx, P = m.pos, N = m.nor, nT = X.length / 3, T = new Float64Array(nT * 9), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; if (!nT) return; const { floor, min, max, abs, round, sqrt } = Math;
  for (let i = 0; i < nT; i++) for (let k = 0; k < 3; k++) { const o = i * 9 + k, a = P[X[i * 3] * 3 + k], b = P[X[i * 3 + 1] * 3 + k], c = P[X[i * 3 + 2] * 3 + k]; T[o] = a; T[o + 3] = b - a; T[o + 6] = c - a; lo[k] = min(lo[k], a, b, c); hi[k] = max(hi[k], a, b, c); }
  const cs = max(.045, (hi[0] - lo[0]) / 60, (hi[1] - lo[1]) / 60, (hi[2] - lo[2]) / 60), D0 = floor((hi[0] - lo[0]) / cs) + 1, D1 = floor((hi[1] - lo[1]) / cs) + 1, D2 = floor((hi[2] - lo[2]) / cs) + 1, first = new Int32Array(D0 * D1 * D2 + 1), box = new Int16Array(nT * 6); let list = null;
  for (let i = 0; i < nT; i++) for (let k = 0; k < 3; k++) { const o = i * 9 + k, a = T[o], b = a + T[o + 3], c = a + T[o + 6]; box[i * 6 + k] = floor((min(a, b, c) - lo[k]) / cs); box[i * 6 + 3 + k] = floor((max(a, b, c) - lo[k]) / cs); }
  for (let turn = 0; turn < 2; turn++) { // counts first, then fills
    for (let i = 0; i < nT; i++) { const o = i * 6; for (let z = box[o + 2]; z <= box[o + 5]; z++) for (let y = box[o + 1]; y <= box[o + 4]; y++) for (let x = box[o]; x <= box[o + 3]; x++) { const q = x + D0 * (y + D1 * z); if (turn) list[--first[q]] = i; else first[q]++; } }
    if (!turn) { for (let q = 1; q < first.length; q++) first[q] += first[q - 1]; list = new Int32Array(first[first.length - 1]); }
  }
  const stamp = new Int32Array(nT).fill(-1), dirs = new Float64Array(rays * 3); let ray = 0; for (let i = 0; i < rays; i++) { const u = (i + .5) / rays, r = sqrt(u), a = i * 2.399963; dirs[i * 3] = r * Math.cos(a); dirs[i * 3 + 1] = sqrt(1 - u); dirs[i * 3 + 2] = r * Math.sin(a); }
  const hit = (ox, oy, oz, dx, dy, dz) => { // nearest surface within dist
    ray++; let best = dist, x = floor((ox - lo[0]) / cs), y = floor((oy - lo[1]) / cs), z = floor((oz - lo[2]) / cs); const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1, ix = abs(dx) > 1e-9 ? 1 / dx : 1e9, iy = abs(dy) > 1e-9 ? 1 / dy : 1e9, iz = abs(dz) > 1e-9 ? 1 / dz : 1e9; let tx = abs(dx) > 1e-9 ? (lo[0] + (x + (dx > 0 ? 1 : 0)) * cs - ox) * ix : 1e9, ty = abs(dy) > 1e-9 ? (lo[1] + (y + (dy > 0 ? 1 : 0)) * cs - oy) * iy : 1e9, tz = abs(dz) > 1e-9 ? (lo[2] + (z + (dz > 0 ? 1 : 0)) * cs - oz) * iz : 1e9, t = 0;
    while (t <= best) {
      if (x >= 0 && y >= 0 && z >= 0 && x < D0 && y < D1 && z < D2) { const q = x + D0 * (y + D1 * z); for (let e = first[q]; e < first[q + 1]; e++) {
        const i = list[e]; if (stamp[i] === ray) continue; stamp[i] = ray; const o = i * 9, ax = T[o + 3], ay = T[o + 4], az = T[o + 5], bx = T[o + 6], by = T[o + 7], bz = T[o + 8], px = dy * bz - dz * by, py = dz * bx - dx * bz, pz = dx * by - dy * bx, det = ax * px + ay * py + az * pz; if (abs(det) < 1e-9) continue;
        const inv = 1 / det, qx = ox - T[o], qy = oy - T[o + 1], qz = oz - T[o + 2], u = (qx * px + qy * py + qz * pz) * inv; if (u < -1e-4 || u > 1.0001) continue; const vx = qy * az - qz * ay, vy = qz * ax - qx * az, vz = qx * ay - qy * ax, w = (dx * vx + dy * vy + dz * vz) * inv; if (w < -1e-4 || u + w > 1.0001) continue; const d = (bx * vx + by * vy + bz * vz) * inv; if (d > 1e-3 && d < best) best = d; } }
      if (tx < ty && tx < tz) { t = tx; tx += cs * abs(ix); x += sx; } else if (ty < tz) { t = ty; ty += cs * abs(iy); y += sy; } else { t = tz; tz += cs * abs(iz); z += sz; }
    }
    return best;
  };
  const memo = new Map(), n = P.length / 3; for (let i = 0; i < n; i++) {
    const p = i * 3, x = P[p], y = P[p + 1], z = P[p + 2], a = N[p], b = N[p + 1], c = N[p + 2], key = ((((round(x * 100) + 512) * 1024 + round(y * 100) + 512) * 1024 + round(z * 100) + 512) * 16 + round(a * 6) + 8) * 256 + (round(b * 6) + 8) * 16 + round(c * 6) + 8; let ao = memo.get(key);
    if (ao === undefined) {
      let ux, uy, uz; if (abs(b) < .9) { ux = -c; uy = 0; uz = a; } else { ux = 0; uy = c; uz = -b; } const l = sqrt(ux * ux + uy * uy + uz * uz) || 1; ux /= l; uy /= l; uz /= l; const vx = b * uz - c * uy, vy = c * ux - a * uz, vz = a * uy - b * ux; let s = 0;
      for (let k = 0; k < rays; k++) { const e = dirs[k * 3], f = dirs[k * 3 + 1], g = dirs[k * 3 + 2], h = hit(x + a * .012, y + b * .012, z + c * .012, ux * e + a * f + vx * g, uy * e + b * f + vy * g, uz * e + c * f + vz * g); s += h >= dist ? 1 : (h / dist) ** .7 * .85; }
      ao = (s / rays) ** (1.15 * strength); memo.set(key, ao);
    }
    m.col[i * 4 + 3] *= .12 + .88 * ao;
  }
}

// Shade of a finest model, taken over from the points of the close-up model near by that look the same way. s = size of the cells in which they are looked up
function* borrow(g, a) {
  const s = .05, n = a.pos.length / 3, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < n * 3; i++) { const k = i % 3, v = a.pos[i]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
  const D = lo.map((v, k) => Math.floor((hi[k] - v) / s) + 3), cell = (x, y, z) => ((Math.floor((x - lo[0]) / s) + 1) * D[1] + Math.floor((y - lo[1]) / s) + 1) * D[2] + Math.floor((z - lo[2]) / s) + 1, first = new Int32Array(D[0] * D[1] * D[2] + 1), of = new Int32Array(n), list = new Int32Array(n);
  for (let i = 0; i < n; i++) first[(of[i] = cell(a.pos[i * 3], a.pos[i * 3 + 1], a.pos[i * 3 + 2])) + 1]++; for (let i = 1; i < first.length; i++) first[i] += first[i - 1]; { const at = first.slice(); for (let i = 0; i < n; i++) list[at[of[i]]++] = i; }
  for (let i = 0; i < g.pos.length / 3; i++) {
    if (i % 3000 === 2999) yield; const x = g.pos[i * 3], y = g.pos[i * 3 + 1], z = g.pos[i * 3 + 2], u = g.nor[i * 4], v = g.nor[i * 4 + 1], w = g.nor[i * 4 + 2], X = Math.floor((x - lo[0]) / s) + 1, Y = Math.floor((y - lo[1]) / s) + 1, Z = Math.floor((z - lo[2]) / s) + 1; let t = 1e-6, q = t;
    for (let A = Math.max(0, X - 1); A <= Math.min(D[0] - 1, X + 1); A++) for (let B = Math.max(0, Y - 1); B <= Math.min(D[1] - 1, Y + 1); B++) { const c = (A * D[1] + B) * D[2], z0 = Math.max(0, Z - 1), z1 = Math.min(D[2] - 1, Z + 1); if (z0 > z1) continue; for (let e = first[c + z0]; e < first[c + z1 + 1]; e++) { const j = list[e], d = (a.nor[j * 4] * u + a.nor[j * 4 + 1] * v + a.nor[j * 4 + 2] * w) / 16129; if (d < .3) continue; const l = (a.pos[j * 3] - x) ** 2 + (a.pos[j * 3 + 1] - y) ** 2 + (a.pos[j * 3 + 2] - z) ** 2, k = d * d / (l * l * 1e6 + .02); t += k; q += k * a.col[j * 4 + 3] / 255; } }
    g.col[i * 4 + 3] = g.col[i * 4 + 3] * q / t;
  }
}

export function* steps(kind, name, lod, shade = true) {
  const T = TABLE[kind]; if (!T?.[name]) throw new Error(`soldiers: no ${kind} "${name}", have ${Object.keys(T || TABLE).join(' ')}`);
  const m = kind === 'body' && lod === 3 ? yield* T[name]({ lod, steps: true }) : T[name]({ lod }); yield; const g = m.arrays();
  if (shade && lod < 3 && !FLAT.has(name) && (kind !== 'item' || !lod)) { corners(m, { rays: lod ? 6 : 8, dist: kind === 'item' ? .12 : .3, strength: .8 }); for (let i = 0; i < m.verts; i++) g.col[i * 4 + 3] = Math.max(0, Math.min(255, Math.round(m.col[i * 4 + 3] * 255))); }
  if (kind === 'body' && lod && lod < 3) for (let i = 0; i < m.verts; i++) if (g.lay[i] !== ACCENT) for (let k = 0; k < 3; k++) g.col[i * 4 + k] *= .965; // no modelled folds that shade themselves: without this the light bodies are 4 % brighter
  if (g.bone) wear(g, m, kind); yield; const a = weld(g); if (shade && lod === 3 && !FLAT.has(name)) { yield; yield* borrow(a, soldierMesh(kind, name, 0)); } return a;
}
export function soldierMesh(kind, name, lod, shade = true) { const k = `${kind}/${name}/${lod}/${shade}`; let a = store.get(k); if (!a) { const it = steps(kind, name, lod, shade); let r; do r = it.next(); while (!r.done); store.set(k, a = r.value); } return a; }
export const keep = (kind, name, lod, a, shade = true) => { store.set(`${kind}/${name}/${lod}/${shade}`, a); return a; }; // a mesh that came from elsewhere (steps() on the page, a worker)
export const transfers = a => [a.pos, a.nor, a.uv, a.col, a.lay, a.bone, a.idx].filter(Boolean).map(x => x.buffer); // for postMessage
