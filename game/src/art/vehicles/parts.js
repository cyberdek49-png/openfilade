// Reusable vehicle parts, shared by west.js, east.js and support.js. Every helper draws into model `m` with its current transform and restores it afterwards.
// Frame of a part: origin = where it is fixed, +Y = away from the surface, +X = forward. Put it anywhere with at(m, [x, y, z], fn, { ry, rz, rx }):
//   deck/roof {}   front plate { rz: -90 }   rear plate { rz: 90 }   right wall { rx: 90 }   left wall { rx: -90 }   glacis falling to the front by a degrees { rz: -a }
//   front plate with X running sideways { ry: 90, rx: 90 }   rear plate with X running sideways { ry: -90, rx: 90 }
// Wheels: axle along Z, the visible outer face looks to +Z; draw the right side inside both(m, fn) and the left side follows.
// Sheet of all parts: node tools/view.mjs art/vehicles/parts.js sheet --views close,close3,top --out x.png
// Note: m.pivot() is transformed when a vertex is drawn, so inside a wheel only turn about its centre, never move.
import { Model, M, PAINT, ACCENT, rng, v3 } from '../kit.js';

const D2R = Math.PI / 180;
// Shared tints (sRGB, multiplied with near-neutral layers).
export const TINT = {
  hole: '#23221f', gun: '#77766f', steel: '#c9c4b8', rubber: '#e6ded0', wood: '#b3a68c', olive: '#6a6d4c', tan: '#94835f', lens: '#d9dbd2', rust: '#b98a66',
  canvas: ['#6f7050', '#84795a', '#5b6047', '#93845f', '#666a58'],
};

// --- placing and basics ---------------------------------------------------------------------------------------------
// Vehicle paint slot, k = brightness of this panel (0.85 recessed ... 1.12 dusty top); small differences separate the plates.
export function paint(m, k = 1) { return m.mat(PAINT, [k, k, k]); }
// Runs fn in a frame at p, yawed by ry, pitched by rz, rolled by rx (degrees); shifts the camouflage so that no two parts show the same patch.
export function at(m, p, fn, { ry = 0, rz = 0, rx = 0, s = 1 } = {}) {
  m.save(); const o = m.st.uvo; m.tex(m.st.uvs, [o[0] + p[0], o[1] + p[2]]); m.move(p[0], p[1], p[2]);
  if (ry) m.rotY(ry); if (rz) m.rotZ(rz); if (rx) m.rotX(rx); if (s !== 1) m.scale(s); fn(m); return m.restore();
}
// Both sides (like m.mirror), but the left side gets another patch of the camouflage. m.flipZ is true during the left pass.
export function both(m, fn) { return m.mirror(q => { if (q.flipZ) q.tex(q.st.uvs, [q.st.uvo[0] + 2.35, q.st.uvo[1] + 1.55]); fn(q); }); }
// Bevelled box standing on y, without the hidden bottom face (30 triangles; plates up to 16 cm thick keep only the visible top chamfer: 18; bevel 0: 10).
export function boxOn(m, x, y, z, sx, sy, sz, { bevel = 0.02, skip = [] } = {}) {
  const b = Math.min(bevel, sx * 0.4, sy * 0.4, sz * 0.4); if (b <= 0 || sy > 0.16 || skip.length) return m.box(x, y - b, z, sx, sy + b, sz, { bevel: b, skip: ['bottom', ...skip] });
  const a = sx / 2, c = sz / 2, R = (d, h) => [[x - a + d, h, z + c - d], [x + a - d, h, z + c - d], [x + a - d, h, z - c + d], [x - a + d, h, z - c + d]]; return rim(m, R(b, y + sy), R(0, y + sy - b), R(0, y), [0, 1, 0]);
}
// Top face T, chamfer ring from T to S and walls from S down to B (rings counter-clockwise seen from the tip of n, all convex).
function rim(m, T, S, B, n) {
  m.face(T, { n }); const k = T.length; for (let i = 0; i < k; i++) { const j = (i + 1) % k, w = v3.norm(v3.cross(v3.sub(S[j], S[i]), n)); m.quadN([S[i], S[j], T[j], T[i]], [w, w, n, n]); m.quadN([B[i], B[j], S[j], S[i]], [w]); }
  return m;
}
// Plate on a right wall from a convex outline [[x, y], ...]: hidden back at z0 (left open), visible face at z1 with a bevelled edge. 5 n - 2 triangles. Skirts, doors, panels, side boxes; inside both() it also makes the left side.
export function panel(m, out, z0, z1, { bevel = 0.015 } = {}) {
  let a = 0; const n = out.length; for (let i = 0; i < n; i++) { const p = out[i], q = out[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; } const P = a < 0 ? out.slice().reverse() : out, b = Math.min(bevel, (z1 - z0) * 0.5);
  const T = P.map((p, i) => { const u = P[(i + n - 1) % n], v = P[(i + 1) % n], e0 = v3.norm([p[0] - u[0], p[1] - u[1], 0]), e1 = v3.norm([v[0] - p[0], v[1] - p[1], 0]), k = Math.max(0.35, 1 + e0[0] * e1[0] + e0[1] * e1[1]); return [p[0] - (e0[1] + e1[1]) * b / k, p[1] + (e0[0] + e1[0]) * b / k, z1]; });
  return rim(m, T, P.map(p => [p[0], p[1], z1 - b]), P.map(p => [p[0], p[1], z0]), [0, 0, 1]);
}
// Tapered box standing on y0 (arguments as m.hexa), without the bottom face.
export function hexOn(m, x0, x1, tx0, tx1, y0, y1, z, wz, tz = wz, { bevel = 0.02, skip = [], tz0 = 0 } = {}) { return m.hexa(x0, x1, tx0, tx1, y0 - bevel, y1, z, wz, tz, { bevel, tz0, skip: ['bottom', ...skip] }); }
// Convex solid from corner points and faces (corner indices in either direction): every face is turned outwards by itself. Hulls, turrets, wedges. skip = face numbers to leave out.
export function convex(m, v, f, { bevel = 0.02, skip = [] } = {}) {
  const c = v3.mul(v.reduce((a, b) => v3.add(a, b), [0, 0, 0]), 1 / v.length);
  return m.poly(v, f.map(q => { const n = [0, 0, 0]; for (let i = 0; i < q.length; i++) { const a = v[q[i]], b = v[q[(i + 1) % q.length]]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); } const mid = v3.mul(q.reduce((s, i) => v3.add(s, v[i]), [0, 0, 0]), 1 / q.length); return v3.dot(n, v3.sub(mid, c)) < 0 ? q.slice().reverse() : q; }), { bevel, skip });
}
// Flat rectangle facing +Y at height y: markings, dark holes, wear. 2 triangles.
export function decal(m, x, y, z, sx, sz) { const a = sx / 2, b = sz / 2; return m.face([[x - a, y, z - b], [x - a, y, z + b], [x + a, y, z + b], [x + a, y, z - b]], { n: [0, 1, 0] }); }
// Flat round plate at c facing dir: lids, lenses, tube ends. seg - 2 triangles.
export function disc(m, c, dir, r, seg = 8) { const w = v3.norm(dir), u = v3.norm(v3.cross(w, Math.abs(w[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0])), t = v3.cross(w, u), p = []; for (let i = 0; i < seg; i++) { const a = i / seg * 2 * Math.PI; p.push(v3.add(c, v3.add(v3.mul(u, Math.cos(a) * r), v3.mul(t, Math.sin(a) * r)))); } return m.face(p, { n: w }); }
// m.cyl and m.lathe always start at the corner of the texture, so every painted tube would show the same patch: these two move the camouflage by the current offset. Arguments as in the kit.
export function rod(m, a, b, r0, r1 = r0, opt = {}) { const v = m.lay.length; m.cyl(a, b, r0, r1, opt); return drift(m, v, a[0] + a[2]); }
export function turn(m, x, z, prof, opt = {}) { const v = m.lay.length; m.lathe(x, z, prof, opt); return drift(m, v, x + z); }
function drift(m, v, e) { if (m.st.mat === PAINT) { const o = m.st.uvo, s = m.st.uvs / 5, du = (o[0] * 1.13 + e * 0.7 + 0.9) * s, dv = (o[1] * 1.13 - e * 0.4 + 2.1) * s; for (let i = v; i < m.lay.length; i++) { m.uv[i * 2] += du; m.uv[i * 2 + 1] += dv; } } return m; }
// n bolt heads from a to b, standing out along dir: small rounded domes, 6 triangles each.
export function studs(m, a, b, n, dir = [0, 1, 0], r = 0.024) {
  const t = v3.norm(v3.cross(Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1], dir)), s = v3.cross(dir, t), R = [], N = [];
  for (let k = 0; k < 6; k++) { const g = k * Math.PI / 3, o = v3.add(v3.mul(t, Math.cos(g)), v3.mul(s, Math.sin(g))); R.push(v3.mul(o, r)); N.push(v3.norm(v3.mad(o, dir, 0.35))); }
  for (let i = 0; i < n; i++) { const c = v3.lerp(a, b, n > 1 ? i / (n - 1) : 0.5), tip = v3.mad(c, dir, r * 0.7); for (let k = 0; k < 6; k++) { const j = (k + 1) % 6; m.quadN([v3.add(c, R[k]), v3.add(c, R[j]), tip], [N[k], N[j], dir]); } }
  return m;
}
// Dark panel joint or weld line from a to b on a flat plate with normal n; w = width. 2 triangles.
export function seam(m, a, b, n = [0, 1, 0], w = 0.026, k = 0.5) {
  const d = v3.norm(v3.sub(b, a)), s = v3.mul(v3.cross(n, d), w / 2), o = v3.mul(n, 0.004), p = [v3.sub(a, s), v3.sub(b, s), v3.add(b, s), v3.add(a, s)].map(q => v3.add(q, o)); m.save(); paint(m, k); m.face(p, { n }); return m.restore();
}
// Thin bar between two points (square section, 8 triangles; 12 with ends).
export function bar(m, a, b, r = 0.018, ends = false) { return m.tube([a, b], r, { seg: 4, caps: ends }); }
// Grab handle: length l along X (or Z with along = 'z'), h above the surface.
export function handle(m, x, y, z, l = 0.24, h = 0.07, { along = 'x', r = 0.013 } = {}) {
  const p = along === 'x' ? (d, e) => [x + d, y + e, z] : (d, e) => [x, y + e, z + d]; return m.tube([p(-l / 2, -0.01), p(-l / 2, h), p(l / 2, h), p(l / 2, -0.01)], r, { seg: 4, caps: false });
}
// Turned part along X from a list of [x, radius]: gun barrels, tubes, bottles. bore = radius of the dark hole in the front end (0 = closed).
export function barrel(m, prof, { seg = 12, bore = 0, hard = false } = {}) {
  m.save(); m.rotZ(-90); const p = prof.map(([x, r]) => [r, x]), L = prof[prof.length - 1][0], rl = prof[prof.length - 1][1];
  if (bore) p.push([bore, L]); turn(m, 0, 0, p, { seg, hard });
  if (bore) { m.mat(M.metal_bare, TINT.hole).shade(0.35); m.lathe(0, 0, [[bore, L], [bore * 0.96, L - bore * 1.6], [0, L - bore * 1.6]], { seg, hard: true }); } else if (rl > 1e-4) turn(m, 0, 0, [[rl, L], [0, L]], { seg, hard: true });
  return m.restore();
}

// Round lid or dome over a vertical axis from [[radius, y], ...] bottom to top, with the texture laid on flat from above (m.lathe would swirl it). seg = corners.
export function dome(m, x, z, prof, { seg = 14 } = {}) {
  const n = prof.length, N = []; for (let i = 0; i < n - 1; i++) { const a = prof[i], b = prof[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; N.push([(b[1] - a[1]) / l, (a[0] - b[0]) / l]); }
  const at1 = (i, j) => { const a = N[i], b = N[j]; return b && a[0] * b[0] + a[1] * b[1] > 0.5 ? [a[0] + b[0], a[1] + b[1]] : a; };
  for (let i = 0; i < n - 1; i++) { const [ra, ya] = prof[i], [rb, yb] = prof[i + 1], na = at1(i, i - 1), nb = at1(i, i + 1); for (let k = 0; k < seg; k++) { const g = k / seg * 2 * Math.PI, h = (k + 1) / seg * 2 * Math.PI, P = (r, y, a) => [x + Math.cos(a) * r, y, z - Math.sin(a) * r], Q = (q, a) => [Math.cos(a) * q[0], q[1], -Math.sin(a) * q[0]], o = m.st.uvo, uv = L => L.map(c => [c[0] + o[0], c[2] + o[1]]); const L = rb > 1e-5 ? [P(ra, ya, g), P(ra, ya, h), P(rb, yb, h), P(rb, yb, g)] : [P(ra, ya, g), P(ra, ya, h), [x, yb, z]]; m.quadN(L, rb > 1e-5 ? [Q(na, g), Q(na, h), Q(nb, h), Q(nb, g)] : [Q(na, g), Q(na, h), [0, 1, 0]], uv(L)); } }
  return m;
}

// --- tracks ---------------------------------------------------------------------------------------------------------
// Centre line of a belt round circles [x, y, r], counter-clockwise seen from +Z: ground run forward, up round the front wheel, back over the rollers, down round the rear wheel.
function beltPath(road, front, rear, rollers, sag, step) {
  const top = rollers.slice().sort((a, b) => b[0] - a[0]), C = [road[0], road[road.length - 1], front, ...top, rear], n = C.length, P = [];
  const tang = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), q = (a[2] - b[2]) / L, s = Math.sqrt(Math.max(0, 1 - q * q)); return Math.atan2((dy * q - dx * s) / L, (dx * q + dy * s) / L); };
  const on = (c, a) => ({ x: c[0] + Math.cos(a) * c[2], y: c[1] + Math.sin(a) * c[2], nx: Math.cos(a), ny: Math.sin(a) });
  for (let i = 0; i < n; i++) {
    const c = C[i], a0 = tang(C[(i + n - 1) % n], c), a1 = tang(c, C[(i + 1) % n]); let sw = (a1 - a0) % (2 * Math.PI); if (sw < 0) sw += 2 * Math.PI; if (sw > 1.6 * Math.PI) sw = 0;
    const k = sw < 0.03 ? 0 : Math.max(1, Math.ceil(sw / (step * D2R))); for (let j = 0; j <= k; j++) P.push(on(c, a0 + sw * (k ? j / k : 0.5)));
    if (i >= 2 && i < n - 1) { // hanging run to the next roller
      const a = on(c, a1), b = on(C[i + 1], a1), len = Math.hypot(b.x - a.x, b.y - a.y), d = Math.min(sag, len * 0.09), q = 4;
      for (let j = 1; j < q; j++) { const t = j / q, sl = 4 * d * (1 - 2 * t) / len; P.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t - 4 * d * t * (1 - t), nx: a.nx - sl * a.ny, ny: a.ny + sl * a.nx }); }
    }
  }
  return P;
}
// Endless belt of ONE side. road/rollers: lists of [x, y, r]; front/rear: [x, y, r]; z = middle of the belt, w = width, t = thickness, sag = droop between rollers (m). inner = false leaves out the edge facing the hull when the hull covers it.
export function belt(m, { road, front, rear, rollers = [], z, w = 0.55, t = 0.06, sag = 0.05, step = 22, tint = '#cfc7ba', inner = true }) {
  const P = beltPath(road, front, rear, rollers, sag, step), n = P.length, a = z - w / 2, b = z + w / 2, U = [0];
  for (const p of P) { const l = Math.hypot(p.nx, p.ny); p.nx /= l; p.ny /= l; p.X = p.x + p.nx * t; p.Y = p.y + p.ny * t; }
  for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n]; U.push(U[i] + Math.hypot(q.X - p.X, q.Y - p.Y)); }
  // texture: 8 links per 1.2 m along U, pad rows 0.3 m wide along V with the connectors between them; the narrow edges show the end connectors
  const k = Math.max(1, Math.round(U[n] / 1.2)) * 1.2 / U[n], vw = Math.max(1, Math.round(w / 0.3)) * 0.3, e = t * 0.55; m.save(); m.pivot('track', 0, 0, 1); m.mat(M.track, tint);
  for (let i = 0; i < n; i++) {
    const p = P[i], q = P[(i + 1) % n], u0 = U[i] * k, u1 = U[i + 1] * k, N = [p.nx, p.ny, 0], O = [q.nx, q.ny, 0], neg = v => v3.mul(v, -1);
    m.quadN([[p.X, p.Y, a], [q.X, q.Y, a], [q.X, q.Y, b], [p.X, p.Y, b]], [N, O, O, N], [[u0, 0], [u1, 0], [u1, vw], [u0, vw]]);
    m.quadN([[p.x, p.y, b], [q.x, q.y, b], [q.x, q.y, a], [p.x, p.y, a]], [neg(N), neg(O), neg(O), neg(N)], [[u0, vw], [u1, vw], [u1, 0], [u0, 0]]);
    m.quadN([[p.X, p.Y, b], [q.X, q.Y, b], [q.x, q.y, b], [p.x, p.y, b]], [[0, 0, 1]], [[u0, -e], [u1, -e], [u1, e], [u0, e]]);
    if (inner) m.quadN([[p.x, p.y, a], [q.x, q.y, a], [q.X, q.Y, a], [p.X, p.Y, a]], [[0, 0, -1]], [[u0, e], [u1, e], [u1, -e], [u0, -e]]);
  }
  return m.restore();
}
// Patch of camouflage for the wheel at x, z: every wheel gets another one.
const wheelPatch = (x, z) => [x * 1.93 + z * 0.7 + 1.1, x * 0.87 - z * 1.3 + 0.4];
// Road wheel (or idler with rubber = 0) of a tracked vehicle, axle at height y. dish = how deep the disc lies, hub = hub radius / r, bolts = dark holes round the hub, nuts = raised bolts round the hub. About 220 triangles (seg 16), 6 more per nut.
export function roadWheel(m, x, y, z, r, { w = 0.38, rubber = 0.15, dish = 0.07, hub = 0.27, bolts = 6, nuts = 0, seg = 16, tint = 0.92 } = {}) {
  const h = w / 2, ri = r * (1 - rubber); m.save(); m.move(x, y, z); m.rotX(90); m.pivot('wheel', 0, 0, 0);
  if (rubber) m.mat(M.rubber, TINT.rubber); else m.mat(M.metal_bare, TINT.steel); m.lathe(0, 0, [[r, -h], [r, h - 0.006], [ri, h]], { seg, hard: true });
  m.tex(1, wheelPatch(x, z)); paint(m, tint); dome(m, 0, 0, [[ri + 0.002, h - 0.012], [ri - 0.02, h - 0.016], [r * 0.52, h - dish], [r * hub * 0.9, h - dish * 0.75]], { seg }); dome(m, 0, 0, [[r * hub, h - dish * 0.78], [r * hub * 0.93, h + 0.012], [r * hub * 0.78, h + 0.03], [0, h + 0.032]], { seg: 10 });
  m.mat(M.metal_bare, TINT.hole).shade(0.5); for (let i = 0; i < bolts; i++) { const a = i / bolts * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), e = r * 0.62, d = r * 0.085, y1 = h - dish * 0.62; m.face([[c * (e - d) + s * d, y1 - 0.012, -s * (e - d) + c * d], [c * (e + d) + s * d, y1 + 0.02, -s * (e + d) + c * d], [c * (e + d) - s * d, y1 + 0.02, -s * (e + d) - c * d], [c * (e - d) - s * d, y1 - 0.012, -s * (e - d) - c * d]]); }
  if (nuts) { m.shade(1); m.mat(M.metal_bare, TINT.steel); for (let i = 0; i < nuts; i++) { const a = (i + 0.5) / nuts * 2 * Math.PI, c = [Math.cos(a) * r * 0.42, h - dish * 0.9, -Math.sin(a) * r * 0.42]; studs(m, c, c, 1, [0, 1, 0], 0.02); } }
  return m.restore();
}
// Drive sprocket with real teeth; r = radius the belt lies on. The toothed ring stands at the outer edge of the belt.
export function sprocket(m, x, y, z, r, { w = 0.5, teeth = 11, tint = 0.9 } = {}) {
  const h = w / 2; m.save(); m.move(x, y, z); m.rotX(90); m.pivot('wheel', 0, 0, 0); m.mat(M.metal_bare, TINT.steel);
  for (let i = 0; i < teeth; i++) { // outer face, tips and flanks of each tooth
    const p = (a, q, yy) => { const g = (i + a) / teeth * 2 * Math.PI; return [Math.cos(g) * q, yy, -Math.sin(g) * q]; }, r0 = r * 0.93, r1 = r + 0.045, A = [p(0, r0, h), p(0.22, r1, h), p(0.5, r1, h), p(0.72, r0, h), p(1, r0, h)], B = [p(0, r0, h - 0.06), p(0.22, r1, h - 0.06), p(0.5, r1, h - 0.06), p(0.72, r0, h - 0.06), p(1, r0, h - 0.06)];
    m.face([A[0], A[1], A[2], A[3]], { n: [0, 1, 0] }); for (let k = 0; k < 3; k++) m.face([B[k], B[k + 1], A[k + 1], A[k]]);
    m.face([p(0, r * 0.7, h), A[0], A[3], A[4], p(1, r * 0.7, h)], { n: [0, 1, 0] });
  }
  m.lathe(0, 0, [[r * 0.8, -h], [r * 0.8, h - 0.06]], { seg: 12 }); for (let i = 0; i < teeth; i++) { const g = (i + 0.36) / teeth * 2 * Math.PI, c = [Math.cos(g) * r * 0.82, h, -Math.sin(g) * r * 0.82]; studs(m, c, c, 1, [0, 1, 0], 0.02); } m.tex(1, wheelPatch(x, z)); paint(m, tint); dome(m, 0, 0, [[r * 0.72, h], [r * 0.6, h - 0.07], [r * 0.4, h - 0.05], [r * 0.37, h + 0.02], [r * 0.3, h + 0.04], [0, h + 0.042]], { seg: 16 });
  return m.restore();
}
// Whole running gear, both sides. z, w, t = belt centre, width, thickness; r = road wheel radius; wheels = list of axle x; front/rear = { x, y, r, drive: true for the sprocket }; rollers = [[x, y, r], ...]; wheel = options of roadWheel.
export function tracks(m, { z, w = 0.55, t = 0.06, r = 0.33, wheels, front, rear, rollers = [], sag = 0.05, teeth = 11, wheel = {}, tint, inner = true }) {
  return both(m, q => {
    const y = r + t, xs = wheels.slice().sort((a, b) => a - b); belt(q, { road: xs.map(x => [x, y, r]), front: [front.x, front.y, front.r], rear: [rear.x, rear.y, rear.r], rollers, z, w, t, sag, inner, ...(tint ? { tint } : {}) });
    for (const x of xs) roadWheel(q, x, y, z, r, { w: w * 0.94, ...wheel });
    for (const e of [front, rear]) if (e.drive) sprocket(q, e.x, e.y, z, e.r, { w: w + 0.05, teeth }); else roadWheel(q, e.x, e.y, z, e.r, { w: w * 0.8, rubber: 0.08, dish: 0.1, ...wheel, ...(e.wheel || {}) });
    for (const [x, yy, rr] of rollers) { q.save(); q.pivot('wheel', x, yy, z); q.mat(M.metal_paint, '#6b6a60'); q.cyl([x, yy, z - w * 0.3], [x, yy, z + w * 0.36], rr, rr, { seg: 8 }); q.restore(); }
  });
}
// n spare track links lying side by side along X on a plate; pitch and width in metres. Tops carry the track texture (one link each), rubber pads stand out. About 40 triangles per link.
export function spareLinks(m, n = 3, { pitch = 0.18, w = 0.55, h = 0.06 } = {}) {
  const c = w / 2, q = h * 0.6; for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * pitch, a = x - pitch * 0.44, b = x + pitch * 0.44, u = i * 0.15; m.mat(M.track, [1.25, 1.2, 1.1]); m.quadN([[a, q, c], [b, q, c], [b, q, -c], [a, q, -c]], [[0, 1, 0]], [[u + 0.01, 0.6], [u + 0.14, 0.6], [u + 0.14, 0], [u + 0.01, 0]]);
    m.mat(M.metal_bare, '#a08c78'); for (const [p, r] of [[[a, c], [b, c]], [[b, c], [b, -c]], [[b, -c], [a, -c]], [[a, -c], [a, c]]]) m.face([[p[0], 0, p[1]], [r[0], 0, r[1]], [r[0], q, r[1]], [p[0], q, p[1]]]);
    m.mat(M.rubber, [1.7, 1.6, 1.42]); for (const s of [-1, 1]) boxOn(m, x, q, s * w * 0.25, pitch * 0.56, h * 0.5, w * 0.34, { bevel: 0.01 }); m.mat(M.metal_bare, TINT.steel); for (const s of [-1, 0, 1]) boxOn(m, x + pitch * 0.5, 0, s * w * 0.47, pitch * 0.34, h * 0.9, w * 0.06, { bevel: 0 });
  }
  return m;
}

// --- wheels with tyres ----------------------------------------------------------------------------------------------
// Off-road tyre with lugs, rim and hub; stands on the ground (axle at y = r), z = middle of the tyre. steer: turns with the steering. still: spare wheel that never rolls. About 510 triangles (lugs = 16).
export function tyre(m, x, r, z, { w = 0.34, steer = false, lugs = 16, rim = 0.56, hub = 0.2, nuts = 8, tint = 0.88, deep = 0.09, tread = 0.035, y = r, still = false } = {}) {
  const h = w / 2, ri = r - tread, P = 2 * Math.PI / lugs; m.save(); m.move(x, y, z); m.rotX(90); m.pivot(still ? 'none' : steer ? 'steer' : 'wheel', 0, 0, 0); m.mat(M.rubber, TINT.rubber);
  const p = (g, q, yy) => [Math.cos(g) * q, yy, -Math.sin(g) * q];
  for (const s of [1, -1]) for (let k = 0; k < lugs; k++) { // two rows of slanted blocks meeting in the middle (V tread)
    const g = k * P, c = 0.36 * P, y1 = s * h * 0.97, e = [[0, ri], [0.16, r], [0.62, r], [1, ri]];
    for (let j = 0; j < 3; j++) { const [a, qa] = e[j], [b, qb] = e[j + 1], q = [p(g + a * P, s > 0 ? qa : ri, y1), p(g + b * P, s > 0 ? qb : ri, y1), p(g + b * P + c, qb, 0), p(g + a * P + c, qa, 0)]; m.face(s > 0 ? [q[3], q[2], q[1], q[0]] : q); }
    if (s > 0) m.face(e.map(([a, q]) => p(g + a * P, q, y1)), { n: [0, 1, 0] });
  }
  m.lathe(0, 0, [[ri, h * 0.97], [r * 0.86, h + 0.012], [r * rim, h - 0.012]], { seg: lugs }); m.lathe(0, 0, [[r * 0.4, -h * 0.8], [ri, -h * 0.97]], { seg: lugs });
  m.mat(M.metal_paint, '#4a4a40'); disc(m, [0, -h * 0.8, 0], [0, -1, 0], r * 0.42, 8);
  m.tex(1, wheelPatch(x, z)); paint(m, tint); dome(m, 0, 0, [[r * rim, h - 0.012], [r * rim * 0.95, h - 0.004], [r * rim * 0.84, h - 0.03], [r * rim * 0.74, h - deep], [r * hub, h - deep * 0.7], [r * hub * 0.92, h + 0.012], [r * hub * 0.76, h + 0.03], [0, h + 0.033]], { seg: lugs });
  m.mat(M.metal_bare, TINT.steel); for (let i = 0; i < nuts; i++) { const a = i / nuts * 2 * Math.PI, c = [Math.cos(a) * r * rim * 0.58, h - deep * 0.82, -Math.sin(a) * r * rim * 0.58]; studs(m, c, c, 1, [0, 1, 0], 0.028); }
  return m.restore();
}

// --- hatches, optics, openings --------------------------------------------------------------------------------------
// Periscope / vision block on a roof, looking along yaw (degrees, 0 = forward, 90 = left): bevelled housing, glass in a frame, brow plate. 42 triangles.
export function periscope(m, x, y, z, yaw = 0, { w = 0.18, h = 0.1, d = 0.14, k = 0.95 } = {}) {
  return at(m, [x, y, z], q => {
    paint(q, k); const e = d / 2 - h * 0.4; q.hexa(-d / 2, d / 2, -d / 2, e, -0.01, h, 0, w, w * 0.94, { bevel: 0.01, skip: ['bottom'] }); q.hexa(e - 0.045, e + 0.03, e - 0.045, e + 0.026, h - 0.002, h + 0.013, 0, w * 1.02, w * 0.98, { bevel: 0, skip: ['bottom'] });
    q.mat(M.glass, [1.25, 1.3, 1.35]); const f = (t, s) => [d / 2 + (e - d / 2) * t + 0.007, h * t + 0.003, s * w * 0.4]; q.face([f(0.2, -1), f(0.86, -1), f(0.86, 1), f(0.2, 1)]);
  }, { ry: yaw });
}
// Round hatch: coaming, lid with bolts, two-armed hinge with pin, handle. scopes = number of periscopes round it (scopeArc degrees, centred on the front). hinge = direction of the hinge in degrees. open = lid standing up by the hinge. About 280 triangles.
export function hatch(m, x, y, z, r = 0.3, { h = 0.08, hinge = 180, scopes = 0, scopeArc = 300, seg = 18, open = false, k = 1.04 } = {}) {
  return at(m, [x, y, z], q => {
    paint(q, k * 0.94); turn(q, 0, 0, [[r + 0.075, 0], [r + 0.06, h * 0.62], [r + 0.004, h * 0.66], ...(open ? [[r + 0.002, h * 0.3]] : [])], { seg, hard: true });
    const lid = () => {
      paint(q, k); dome(q, 0, 0, [[r, h * 0.3], [r, h * 0.8], [r - 0.03, h], [0, h * 1.2]], { seg }); q.mat(M.metal_bare, TINT.steel); for (let i = 0; i < 6; i++) { const g = (i + 0.5) / 6 * 2 * Math.PI, c = [Math.cos(g) * r * 0.8, h * 1.03, Math.sin(g) * r * 0.8]; studs(q, c, c, 1, [0, 1, 0], 0.016); }
      paint(q, k * 0.9); for (const s of [-1, 1]) boxOn(q, r - 0.01, h * 0.5, s * r * 0.3, 0.2, h * 0.66, 0.055, { bevel: 0.01 }); q.mat(M.metal_bare, TINT.steel); q.cyl([r + 0.075, h * 0.72, -r * 0.45], [r + 0.075, h * 0.72, r * 0.45], 0.022, 0.022, { seg: 7 });
      q.mat(M.metal_paint, '#5d5c52'); handle(q, -r * 0.42, h * 1.05, 0, r * 0.6, 0.05, { along: 'z' });
    };
    if (open) { q.mat(M.metal_paint, '#5b5d50').shade(0.4); q.lathe(0, 0, [[r, h * 0.35], [0, h * 0.35]], { seg, hard: true }); q.shade(1); }
    q.group(() => { q.rotY(hinge); if (open) { q.move(r + 0.05, h * 0.7, 0); q.rotZ(-100); q.move(-r - 0.05, -h * 0.7, 0); } lid(); if (open) { q.mat(M.gear, '#8d8a72'); q.save(); q.rotX(180); dome(q, 0, 0, [[r, -h * 0.3], [r - 0.02, -h * 0.22], [0, -h * 0.2]], { seg }); q.restore(); } });
    for (let i = 0; i < scopes; i++) { const a = (scopes > 1 ? i / (scopes - (scopeArc >= 360 ? 0 : 1)) - 0.5 : 0) * scopeArc, g = a * D2R, d = r + 0.12; periscope(q, Math.cos(g) * d, 0, -Math.sin(g) * d, a); }
  });
}
// Rectangular hatch or access panel lying on a surface: l along X, w along Z, with hinges on side 'x-','x+','z-','z+' (null = none) and a handle.
export function hatchBox(m, x, y, z, l, w, { h = 0.05, hinge = 'x-', grab = true, bevel = 0.018, k = 1.04, bolts = 0 } = {}) {
  return at(m, [x, y, z], q => {
    paint(q, k); boxOn(q, 0, 0, 0, l, h, w, { bevel }); paint(q, k * 0.88);
    if (hinge) for (const s of [-1, 1]) { const e = hinge[1] === '+' ? 1 : -1, X = hinge[0] === 'x', c = X ? [e * (l / 2 + 0.012), h * 0.75, s * w * 0.3] : [s * l * 0.3, h * 0.75, e * (w / 2 + 0.012)], d = X ? [0, 0, 0.065] : [0.065, 0, 0]; q.cyl(v3.sub(c, d), v3.add(c, d), 0.024, 0.024, { seg: 6 }); if (X) boxOn(q, e * (l / 2 - 0.04), h, s * w * 0.3, 0.1, 0.012, 0.08, { bevel: 0 }); else boxOn(q, s * l * 0.3, h, e * (w / 2 - 0.04), 0.08, 0.012, 0.1, { bevel: 0 }); }
    if (grab) { q.mat(M.metal_paint, '#5d5c52'); if (!hinge || hinge[0] === 'x') handle(q, (hinge === 'x+' ? -1 : 1) * l * 0.34, h, 0, Math.min(0.28, w * 0.5), 0.05, { along: 'z' }); else handle(q, 0, h, (hinge === 'z+' ? -1 : 1) * w * 0.34, Math.min(0.28, l * 0.5), 0.05); }
    if (bolts) { q.mat(M.metal_bare, TINT.steel); for (const s of [-1, 1]) studs(q, [-l / 2 + 0.05, h, s * (w / 2 - 0.045)], [l / 2 - 0.05, h, s * (w / 2 - 0.045)], bolts); }
  });
}
// Louvred grille lying on a surface: l along X, w along Z, n slats; across = true turns the slats to run along X. Dark inside, raised frame.
export function grille(m, x, y, z, l, w, { n = 8, h = 0.05, across = false, frame = 0.05, k = 1, slat = 0.9 } = {}) {
  return at(m, [x, y, z], q => {
    if (across) { q.rotY(90); [l, w] = [w, l]; } q.mat(M.metal_bare, TINT.hole).shade(0.3); decal(q, 0, 0.006, 0, l - frame, w - frame); q.shade(1); paint(q, k);
    for (const s of [-1, 1]) { boxOn(q, 0, 0, s * (w - frame) / 2, l, h, frame, { bevel: 0.01 }); boxOn(q, s * (l - frame) / 2, 0, 0, frame, h, w - 2 * frame, { bevel: 0.01 }); }
    paint(q, k * slat); const a = -(l / 2 - frame), p = (l - 2 * frame) / n, b = w / 2 - frame;
    for (let i = 0; i < n; i++) { const x0 = a + p * i, x1 = x0 + p * 0.72, y1 = h * 0.92, y0 = h * 0.35; q.face([[x0, y1, -b], [x0, y1, b], [x1, y0, b], [x1, y0, -b]]); q.face([[x0, 0.01, -b], [x0, 0.01, b], [x0, y1, b], [x0, y1, -b]]); }
  });
}
// Round fan grille (engine decks): rim, tilted rings, spokes over a dark hole.
export function fanGrille(m, x, y, z, r = 0.42, { h = 0.06, rings = 3, spokes = 6, seg = 22, k = 1 } = {}) {
  return at(m, [x, y, z], q => {
    paint(q, k); turn(q, 0, 0, [[r + 0.02, 0], [r, h], [r - 0.06, h], [r - 0.07, 0.012]], { seg, hard: true }); q.mat(M.metal_bare, TINT.hole).shade(0.3); q.lathe(0, 0, [[r - 0.06, 0.012], [0, 0.012]], { seg, hard: true }); q.shade(1);
    paint(q, k * 0.92); const e = r - 0.07; for (let i = 0; i < rings; i++) { const a = e * (1 - (i + 0.12) / (rings + 0.35)), b = a - e / (rings + 0.35) * 0.72; turn(q, 0, 0, [[a, h * 0.3], [b, h * 0.85]], { seg: Math.max(10, seg - i * 3) }); }
    turn(q, 0, 0, [[r * 0.17, 0.01], [r * 0.15, h], [0, h * 1.1]], { seg: 10, hard: true }); for (let i = 0; i < spokes; i++) { q.save(); q.rotY(i * 360 / spokes); boxOn(q, r * 0.54, 0.01, 0, r * 0.76, h * 0.95, 0.035, { bevel: 0, skip: ['front', 'back'] }); q.restore(); }
  });
}
// Armoured window in a wall: four corners counter-clockwise from outside (start bottom left); frame width f, raised by d. 26 triangles.
export function pane(m, c, { f = 0.05, d = 0.025, k = 0.9, glass = [1, 1, 1] } = {}) {
  const n = v3.norm(v3.cross(v3.sub(c[1], c[0]), v3.sub(c[3], c[0]))), mid = v3.mul(v3.add(v3.add(c[0], c[1]), v3.add(c[2], c[3])), 0.25), up = p => v3.mad(p, n, d);
  const O = c.map(up), I = c.map((p, i) => { const a = c[(i + 3) % 4], b = c[(i + 1) % 4], u = v3.norm(v3.sub(a, p)), w = v3.norm(v3.sub(b, p)); return v3.add(p, v3.mul(v3.add(u, w), f)); }), J = I.map(up), G = I.map(p => v3.mad(p, n, d * 0.25)); void mid;
  paint(m, k); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; m.face([O[i], O[j], J[j], J[i]], { n }); m.face([c[i], c[j], O[j], O[i]]); m.face([J[i], J[j], G[j], G[i]]); }
  m.mat(M.glass, glass); m.face(G, { n }); return m;
}

// --- lights, antennas, launchers ------------------------------------------------------------------------------------
// Headlight looking to +X on a foot: round housing with rim, domed lens, brush guard (hoop in front with one stay to the back). r = lamp radius. About 170 triangles.
export function headlight(m, x, y, z, { r = 0.085, guard = true, foot = 0.05, k = 0.95 } = {}) {
  return at(m, [x, y, z], q => {
    const c = foot + r; paint(q, k); boxOn(q, -0.02, 0, 0, 0.1, foot + 0.02, 0.09, { bevel: 0.01 });
    q.group(() => { q.move(0, c, 0); barrel(q, [[-0.095, r * 0.3], [-0.065, r * 0.82], [0.03, r * 0.96], [0.034, r * 1.06], [0.06, r * 1.06]], { seg: 12, hard: true }); q.mat(M.plastic, TINT.lens); barrel(q, [[0.061, r * 0.9], [0.072, r * 0.5], [0.075, r * 0.02]], { seg: 12 }); });
    if (guard) { q.mat(M.metal_paint, '#55564a'); const e = r + 0.03, g = 0.1, t = c + r + 0.03; q.tube([[g - 0.03, 0, -e], [g, c, -e], [g, t, -e * 0.55], [g, t, e * 0.55], [g, c, e], [g - 0.03, 0, e]], 0.011, { seg: 5, caps: false }); q.tube([[g, t, 0], [-0.06, t + 0.004, 0], [-0.15, c * 0.7, 0], [-0.16, 0, 0]], 0.011, { seg: 5, caps: false }); }
  });
}
// Rear or marker lamp block facing +Y: red/orange lens on a small box.
export function lamp(m, x, y, z, l = 0.16, w = 0.09, { h = 0.05, tint = '#962f22' } = {}) { return at(m, [x, y, z], q => { q.mat(M.metal_paint, '#4d4e45'); boxOn(q, 0, 0, 0, l, h, w, { bevel: 0.006 }); q.mat(M.plastic, tint); boxOn(q, 0, h, 0, l * 0.8, 0.014, w * 0.72, { bevel: 0.006 }); }); }
// Cluster of round tail lights facing +Y in a row along X: housing with hood, one lens per tint. About 26 triangles per lens.
export function tailLamps(m, x, y, z, { r = 0.034, h = 0.06, tints = ['#962f22', '#a4682c', '#962f22'], ry = 0, rz = 0, rx = 0 } = {}) {
  return at(m, [x, y, z], q => { const n = tints.length, p = r * 2.5; q.mat(M.metal_paint, '#4d4e45'); boxOn(q, 0, 0, 0, p * n + 0.02, h, r * 2.8, { bevel: 0.01 }); tints.forEach((c, i) => { const X = (i - (n - 1) / 2) * p; q.mat(M.plastic, c); q.lathe(X, 0, [[r, h - 0.004], [r * 0.9, h + 0.012], [0, h + 0.02]], { seg: 8 }); }); }, { ry, rz, rx });
}
// Whip antenna: insulated foot and thin rod, height h, leaning back by lean degrees.
export function antenna(m, x, y, z, h = 2.4, { lean = 6, foot = 0.16 } = {}) {
  return at(m, [x, y, z], q => { q.mat(M.metal_paint, '#4a4b42'); q.lathe(0, 0, [[0.062, 0], [0.058, foot * 0.3], [0.036, foot * 0.4], [0.034, foot * 0.8], [0.022, foot]], { seg: 8, hard: true }); q.mat(M.metal_bare, '#55544e'); const b = Math.sin(lean * D2R); q.tube([[0, foot, 0], [-b * h * 0.35, h * 0.5, 0], [-b * h, h, 0]], [0.017, 0.014, 0.008], { seg: 3, caps: false }); });
}
// Smoke grenade launchers: n tubes per row fanned out by fan degrees, elev = elevation of the tubes; they point to +X.
export function smokeLauncher(m, x, y, z, { n = 4, rows = 1, r = 0.043, len = 0.26, gap = 0.115, fan = 24, elev = 35, k = 0.96, ry = 0, rz = 0, rx = 0 } = {}) {
  return at(m, [x, y, z], q => {
    paint(q, k); boxOn(q, -0.03, 0, 0, 0.1, 0.07 + (rows - 1) * gap * 0.7, gap * n, { bevel: 0.012 }); boxOn(q, -0.02, 0, 0, 0.16, 0.02, gap * n + 0.06, { bevel: 0.006 });
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
      const s = i - (n - 1) / 2, yaw = -s / Math.max(1, n - 1) * fan * D2R, e = elev * D2R, d = [Math.cos(e) * Math.cos(yaw), Math.sin(e), -Math.cos(e) * Math.sin(yaw)], o = [-0.01 - j * 0.05, 0.06 + j * gap, s * gap];
      paint(q, k); rod(q, o, v3.mad(o, d, len), r, r, { seg: 8, caps: false }); q.mat(M.rubber, TINT.rubber); q.cyl(v3.mad(o, d, len - 0.015), v3.mad(o, d, len + 0.012), r * 1.14, r * 1.0, { seg: 8, caps: false }); disc(q, v3.mad(o, d, len + 0.012), d, r, 8);
    }
  }, { ry, rz, rx });
}

// --- weapons --------------------------------------------------------------------------------------------------------
const MG = { // receiver [length, height, width], barrel length and radius, jacket length and radius, muzzle device length and radius, butt length
  m2: { rec: [0.56, 0.13, 0.1], bl: 1.02, br: 0.02, jl: 0.3, jr: 0.036, ml: 0.06, mr: 0.026, butt: 0 }, mg3: { rec: [0.42, 0.1, 0.075], bl: 0.6, br: 0.016, jl: 0.5, jr: 0.03, ml: 0.06, mr: 0.027, butt: 0.24 },
  m240: { rec: [0.42, 0.11, 0.075], bl: 0.6, br: 0.017, jl: 0.16, jr: 0.028, ml: 0.08, mr: 0.022, butt: 0.22 }, kord: { rec: [0.6, 0.14, 0.11], bl: 1.12, br: 0.021, jl: 0.2, jr: 0.034, ml: 0.16, mr: 0.036, butt: 0 },
  nsvt: { rec: [0.58, 0.13, 0.1], bl: 1.0, br: 0.021, jl: 0.12, jr: 0.03, ml: 0.14, mr: 0.034, butt: 0 }, dshk: { rec: [0.6, 0.14, 0.11], bl: 1.05, br: 0.022, jl: 0.62, jr: 0.033, ml: 0.14, mr: 0.042, butt: 0 }, pkm: { rec: [0.4, 0.1, 0.07], bl: 0.62, br: 0.016, jl: 0.1, jr: 0.024, ml: 0.08, mr: 0.02, butt: 0.24 },
};
// Machine gun along +X, origin = trunnion under the receiver. type: m2, mg3, m240, kord, nsvt, dshk, pkm. ammo = box on the left (-Z) side. Returns the muzzle point [x, y, 0].
export function machineGun(m, type = 'm2', { ammo = true, grips = true, s = 1 } = {}) {
  const g = MG[type], [rl, rh, rw] = g.rec, x1 = rl * 0.35, x0 = x1 - rl, by = rh * 0.62; m.save(); if (s !== 1) m.scale(s); m.mat(M.metal_bare, TINT.gun);
  boxOn(m, (x0 + x1) / 2, 0, 0, rl, rh, rw, { bevel: 0.012 }); boxOn(m, x0 + rl * 0.42, rh, 0, rl * 0.52, 0.03, rw * 0.86, { bevel: 0.008 }); boxOn(m, x0 + rl * 0.1, rh, 0, 0.03, 0.05, 0.05, { bevel: 0 }); m.cyl([x0 + rl * 0.55, rh * 0.45, rw / 2], [x0 + rl * 0.55, rh * 0.45, rw / 2 + 0.05], 0.013, 0.013, { seg: 5 }); m.mat(M.metal_paint, '#4f5046'); boxOn(m, x0 + rl * 0.55, -0.045, 0, rl * 0.8, 0.045, rw * 0.7, { bevel: 0.008 }); m.mat(M.metal_bare, TINT.gun);
  m.cyl([x1, by, 0], [x1 + g.jl, by, 0], g.jr, g.jr * 0.94, { seg: 8 }); m.cyl([x1 + g.jl, by, 0], [x1 + g.bl, by, 0], g.br * 1.15, g.br, { seg: 8, caps: false }); m.cyl([x1 + g.bl - g.ml, by, 0], [x1 + g.bl, by, 0], g.mr, g.mr, { seg: 8 });
  if (g.butt) { m.mat(M.plastic, '#45453d'); m.hexa(x0 - g.butt, x0, x0 - g.butt, x0, -0.02, rh * 0.8, 0, 0.045, 0.045, { bevel: 0 }); } else if (grips) { for (const z of [-0.07, 0.07]) bar(m, [x0 - 0.1, 0, z], [x0 - 0.1, rh, z], 0.018, true); bar(m, [x0 - 0.1, rh * 0.5, -0.07], [x0 - 0.1, rh * 0.5, 0.07], 0.014); bar(m, [x0 - 0.1, rh * 0.5, 0], [x0, rh * 0.5, 0], 0.016); }
  if (ammo) { m.mat(M.metal_paint, TINT.olive); m.box(x0 + rl * 0.55, -0.06, -rw / 2 - 0.11, 0.3, 0.19, 0.14, { bevel: 0.012 }); m.mat(M.metal_bare, '#b69a5c'); boxOn(m, x0 + rl * 0.55, 0.12, -rw / 2 - 0.03, 0.05, 0.03, 0.1, { bevel: 0 }); }
  m.restore(); return [(x1 + g.bl) * s, by * s, 0];
}
// Small remote weapon station (FLW 200 / Protector type) for a roof; everything fixed in one piece, turned by yaw. Returns nothing.
export function remoteStation(m, x, y, z, { type = 'm2', yaw = 0, elev = 4, k = 1 } = {}) {
  return at(m, [x, y, z], q => {
    paint(q, k * 0.92); rod(q, [0, 0, 0], [0, 0.09, 0], 0.27, 0.25, { seg: 18 }); paint(q, k); hexOn(q, -0.22, 0.2, -0.18, 0.12, 0.09, 0.24, 0, 0.42, 0.36, { bevel: 0.02 }); boxOn(q, -0.02, 0.2, -0.17, 0.26, 0.24, 0.07, { bevel: 0.015 }); boxOn(q, -0.02, 0.2, 0.17, 0.3, 0.26, 0.08, { bevel: 0.015 });
    boxOn(q, 0.02, 0.22, 0.34, 0.3, 0.24, 0.2, { bevel: 0.02 }); q.mat(M.glass); q.face([[0.175, 0.27, 0.42], [0.175, 0.27, 0.27], [0.175, 0.42, 0.27], [0.175, 0.42, 0.42]]);
    q.group(() => { q.move(0, 0.34, 0); q.rotZ(elev); machineGun(q, type, { grips: false }); });
  }, { ry: yaw });
}

// --- stowage and tools ----------------------------------------------------------------------------------------------
// Jerry can standing on y: 0.34 long (X), 0.46 high, 0.165 thick (Z), three handles and spout.
export function jerrycan(m, x, y, z, { ry = 0, tint = TINT.olive } = {}) { return at(m, [x, y, z], q => { q.mat(M.metal_paint, tint); boxOn(q, 0, 0, 0, 0.34, 0.41, 0.165, { bevel: 0.03 }); q.tint('#50523c'); for (const s of [-1, 0, 1]) bar(q, [-0.12, 0.445, s * 0.045], [0.06, 0.445, s * 0.045], 0.011); for (const s of [-0.12, 0.06]) boxOn(q, s, 0.41, 0, 0.022, 0.04, 0.11, { bevel: 0 }); q.cyl([0.11, 0.4, 0], [0.135, 0.455, 0], 0.03, 0.026, { seg: 7 }); decal2(q, 0.0835); }, { ry }); }
function decal2(q, z) { for (const s of [-1, 1]) { const a = [-0.1, 0.09], b = [0.1, 0.33], w = 0.012; for (const f of [1, -1]) { const p = [[a[0] * f - w, a[1], z * s], [a[0] * f + w, a[1], z * s], [b[0] * f + w, b[1], z * s], [b[0] * f - w, b[1], z * s]]; q.face(s > 0 ? p : p.reverse(), { n: [0, 0, s] }); } } }
// Rolled tarpaulin or sleeping mat with straps, lying along Z (or X with along = 'x'), l long, r radius, resting on y.
export function tarpRoll(m, x, y, z, l = 1.2, r = 0.12, { along = 'z', straps = 2, tint = TINT.canvas[0], ry = 0 } = {}) {
  return at(m, [x, y, z], q => {
    if (along === 'x') q.rotY(90); q.mat(M.canvas, tint); q.cyl([0, r * 0.94, -l / 2], [0, r * 0.94, l / 2], r, r * 0.95, { seg: 10, bevel: r * 0.22 }); q.shade(0.55); for (const e of [-1, 1]) disc(q, [r * 0.05, r * 0.98, e * (l / 2 + 0.003)], [0, 0, e], r * 0.42, 7); q.shade(1); q.mat(M.gear, '#4c4a3a');
    for (let i = 0; i < straps; i++) { const c = straps > 1 ? (i / (straps - 1) - 0.5) * l * 0.62 : 0; q.cyl([0, r * 0.94, c - 0.022], [0, r * 0.94, c + 0.022], r * 1.05, r * 1.05, { seg: 10, caps: false }); boxOn(q, 0, r * 1.95, c, 0.04, 0.02, 0.055, { bevel: 0 }); }
  }, { ry });
}
// Soft bag / rucksack standing on y (sx along X, sy up, sz along Z): body, lid flap, side pockets, two straps with buckles. About 100 triangles.
export function bag(m, x, y, z, sx, sy, sz, tint = TINT.canvas[1], { ry = 0, strap = true } = {}) {
  return at(m, [x, y, z], q => {
    const b = Math.min(sx, sy, sz) * 0.24, t = 0.9, zt = sz * t / 2, w = 0.02, e = 0.008; q.mat(M.canvas, tint); q.hexa(-sx / 2, sx / 2, -sx / 2 * t, sx / 2 * t, -b, sy, 0, sz, sz * t, { bevel: b, skip: ['bottom'] });
    if (!strap) return; const lo = q.st.tint.map(c => c * 0.84); q.tint(lo); boxOn(q, 0, sy - b * 0.6, 0, sx * 0.82, b * 0.6 + 0.014, sz * 0.94, { bevel: 0.016 });
    for (const s of [-1, 1]) { const zz = sz / 2 - 0.012, y0 = sy * 0.1, y1 = sy * 0.5, a = sx * 0.3, p = [[-a, y0], [a, y0], [a * 0.94, y1], [-a * 0.94, y1]]; if (s > 0) panel(q, p, zz - 0.02, zz + 0.045, { bevel: 0.014 }); else { q.save(); q.rotY(180); panel(q, p, zz - 0.02, zz + 0.045, { bevel: 0.014 }); q.restore(); } }
    q.mat(M.gear, '#5a5744'); const c = sx * 0.2, h = sy + 0.014 + e; for (const s of [-1, 1]) { const o = c * s; q.face([[o - w, h, -zt], [o - w, h, zt], [o + w, h, zt], [o + w, h, -zt]]); for (const f of [1, -1]) { const Q = [[o - w, sy * 0.3, f * (sz / 2 + 0.05)], [o + w, sy * 0.3, f * (sz / 2 + 0.05)], [o + w, h, f * zt], [o - w, h, f * zt]]; q.face(f > 0 ? Q : Q.reverse()); } }
  }, { ry });
}
// Ammunition box or equipment case standing on y.
export function crate(m, x, y, z, sx, sy, sz, { tint = '#6c6c4e', ry = 0, mat = M.metal_paint } = {}) { return at(m, [x, y, z], q => { q.mat(mat, tint); boxOn(q, 0, 0, 0, sx, sy, sz, { bevel: 0.014 }); q.mat(M.metal_paint, '#4e4f3c'); boxOn(q, 0, sy * 0.7, 0, sx + 0.016, 0.025, sz + 0.016, { bevel: 0, skip: ['top'] }); for (const s of [-1, 1]) { boxOn(q, s * sx * 0.28, sy * 0.52, sz / 2 + 0.008, 0.04, sy * 0.34, 0.02, { bevel: 0 }); boxOn(q, s * sx * 0.28, sy * 0.52, -sz / 2 - 0.008, 0.04, sy * 0.34, 0.02, { bevel: 0 }); } handle(q, 0, sy, 0, Math.min(0.16, sx * 0.4), 0.03); }, { ry }); }
// Pile of mixed stowage filling a strip: l along X (centred), w along Z, about h high. Same seed, same pile.
export function stowPile(m, x, y, z, l, w, h, seed = 1, { ry = 0, tints = TINT.canvas } = {}) {
  const r = rng(seed * 77 + 5); return at(m, [x, y, z], q => {
    let a = -l / 2; while (a < l / 2 - 0.12) {
      const s = Math.min(l / 2 - a, r.range(0.3, 0.52)), c = a + s / 2, k = r(), t = r.pick(tints), hh = h * r.range(0.72, 1.05);
      if (k < 0.5) bag(q, c, 0, r.range(-0.02, 0.02), s * 0.97, hh, w * r.range(0.86, 0.98), t, { ry: r.range(-5, 5) }); else if (k < 0.7) { crate(q, c, 0, 0, s * 0.9, hh * 0.62, w * 0.82, { tint: r.pick(['#6c6c4e', '#77694a', '#5a5d48']), ry: r.range(-4, 4) }); tarpRoll(q, c, hh * 0.6, 0, w * 0.94, Math.min(0.11, s * 0.36), { tint: r.pick(tints) }); }
      else if (k < 0.86) { const rr = Math.min(s / 2, hh * 0.5) * 0.98; tarpRoll(q, c, 0, 0, w * 0.98, rr, { tint: t }); if (hh > rr * 2.3) bag(q, c, rr * 1.7, 0, s * 0.8, hh - rr * 1.5, w * 0.7, r.pick(tints), { strap: false }); } else { for (let i = 0; i * 0.18 + 0.17 <= w + 0.02; i++) jerrycan(q, c, 0, -w / 2 + 0.09 + i * 0.18); a -= Math.max(0, s - 0.38); }
      a += s;
    }
  }, { ry });
}
// Open basket of bars: l along X, w along Z, h high; rails = number of horizontal rings, posts along the long side, floor = closed bottom plate, back = false leaves out the +X side.
export function basket(m, x, y, z, l, w, h, { rails = 2, posts = 3, r = 0.016, floor = true, k = 0.9, ry = 0 } = {}) {
  return at(m, [x, y, z], q => {
    const a = l / 2, b = w / 2; paint(q, k); for (let i = 0; i < rails; i++) { const yy = h * (rails > 1 ? i / (rails - 1) : 1) * 0.98 + 0.02; q.tube([[-a, yy, -b], [a, yy, -b], [a, yy, b], [-a, yy, b]], r, { seg: 4, closed: true }); }
    for (let i = 0; i < posts; i++) for (const s of [-1, 1]) { const c = (i / (posts - 1) * 2 - 1) * a; bar(q, [c, 0, s * b], [c, h, s * b], r); } if (w > 0.7) for (const s of [-1, 1]) bar(q, [s * a, 0, 0], [s * a, h, 0], r);
    if (floor) q.box(0, 0, 0, l, 0.02, w, { bevel: 0 });
  }, { ry });
}
// Steel tow cable along a list of points (y = cable centre) with eyes at both ends and a clamp at every inner point (clamps = false: none).
export function towCable(m, pts, { r = 0.022, eye = 0.065, tint = [1.5, 1.45, 1.34], clamps = true } = {}) {
  m.save(); m.mat(M.metal_bare, tint); m.tube(pts, r, { seg: 6 });
  for (const [e, f] of [[pts[0], pts[1]], [pts[pts.length - 1], pts[pts.length - 2]]]) { const d = v3.norm(v3.sub(e, f)), s = v3.norm(v3.cross(d, [0, 1, 0])), c = v3.mad(e, d, eye), ring = []; for (let i = 0; i < 8; i++) { const a = i / 8 * 2 * Math.PI; ring.push(v3.add(c, v3.add(v3.mul(d, Math.cos(a) * eye), v3.mul(s, Math.sin(a) * eye * 0.72)))); } m.tube(ring, r * 0.95, { seg: 4, closed: true }); m.cyl(v3.mad(e, d, -0.13), v3.mad(e, d, 0.02), r * 1.45, r * 1.45, { seg: 6 }); }
  if (clamps) { paint(m, 0.86); for (const i of Array.isArray(clamps) ? clamps : pts.slice(2).map((_, k) => k + 1)) boxOn(m, pts[i][0], pts[i][1] - r, pts[i][2], 0.045, r * 2.3, r * 4.4, { bevel: 0.006 }); }
  return m.restore();
}
// Single tools lying along X on a surface, origin in the middle. kind: shovel, axe, crowbar, sledge, pick. 60-110 triangles.
export function tool(m, kind = 'shovel', { l = 1.05 } = {}) {
  const a = l / 2, Y = 0.03, st = '#9b968c'; m.save(); if (kind !== 'crowbar') { m.mat(M.wood_old, TINT.wood); m.tube([[-a, Y, 0], [0, Y + 0.004, 0], [a * 0.74, Y, 0]], [0.018, 0.019, 0.021], { seg: 6 }); } m.mat(M.metal_bare, st);
  if (kind === 'shovel') { m.cyl([a * 0.3, Y, 0], [a * 0.56, Y, 0], 0.024, 0.03, { seg: 6 }); m.slab([[a * 0.5, -0.035], [a * 0.56, -0.1], [a * 0.82, -0.108], [a * 0.95, -0.06], [a, 0], [a * 0.95, 0.06], [a * 0.82, 0.108], [a * 0.56, 0.1], [a * 0.5, 0.035]], 0.016, 0.034, { bevel: 0.006 }); m.mat(M.wood_old, TINT.wood); m.cyl([-a, Y, -0.065], [-a, Y, 0.065], 0.017, 0.017, { seg: 6 }); }
  else if (kind === 'axe') { m.hexa(a * 0.62, a * 0.78, a * 0.62, a * 0.78, 0.006, 0.055, -0.005, 0.1, 0.1, { bevel: 0.008 }); m.hex8([[a * 0.62, 0.016, 0.045], [a * 0.78, 0.016, 0.045], [a * 0.84, 0.026, 0.17], [a * 0.56, 0.026, 0.17], [a * 0.62, 0.046, 0.045], [a * 0.78, 0.046, 0.045], [a * 0.84, 0.034, 0.17], [a * 0.56, 0.034, 0.17]], { bevel: 0.003 }); }
  else if (kind === 'sledge') { m.box(a * 0.72, 0.0, 0, 0.1, 0.085, 0.13, { bevel: 0.012 }); for (const s of [-1, 1]) m.box(a * 0.72, 0.006, s * 0.085, 0.075, 0.073, 0.06, { bevel: 0.014 }); }
  else if (kind === 'pick') m.tube([[a * 0.62, Y, -0.29], [a * 0.71, Y + 0.004, -0.14], [a * 0.74, Y + 0.006, 0], [a * 0.71, Y + 0.004, 0.14], [a * 0.62, Y, 0.29]], [0.008, 0.02, 0.03, 0.02, 0.008], { seg: 6 }); else m.tube([[-a, Y, 0], [a * 0.86, Y, 0], [a * 0.97, Y, 0.02], [a, Y, 0.075]], [0.015, 0.016, 0.016, 0.008], { seg: 6 });
  return m.restore();
}
// Row of tools strapped side by side (gap apart along Z) on a surface, with two clamps across.
export function toolRack(m, x, y, z, { items = ['shovel', 'axe', 'crowbar'], l = 1.05, gap = 0.17, ry = 0, rz = 0, rx = 0 } = {}) {
  return at(m, [x, y, z], q => {
    items.forEach((k, i) => q.group(() => { q.move(0, 0.01, (i - (items.length - 1) / 2) * gap); if (i % 2) q.rotY(180); tool(q, k, { l: k === 'sledge' ? l * 0.8 : l }); })); q.mat(M.metal_paint, '#4d4e42'); for (const s of [-1, 1]) { boxOn(q, s * l * 0.24, 0, 0, 0.045, 0.062, gap * items.length, { bevel: 0.008 }); boxOn(q, s * l * 0.24, 0.062, 0, 0.03, 0.018, 0.07, { bevel: 0 }); }
  }, { ry, rz, rx });
}
// Fire extinguisher / gas bottle lying along X in two brackets.
export function bottle(m, x, y, z, { l = 0.42, r = 0.07, tint = '#5e6148', ry = 0, rz = 0, rx = 0 } = {}) { return at(m, [x, y, z], q => { q.mat(M.metal_paint, tint); q.move(0, r + 0.012, 0); barrel(q, [[-l / 2, r * 0.5], [-l / 2 + 0.03, r], [l / 2 - 0.07, r], [l / 2 - 0.02, r * 0.35], [l / 2 + 0.03, r * 0.3]], { seg: 8 }); q.mat(M.metal_paint, '#46473c'); for (const s of [-1, 1]) boxOn(q, s * l * 0.22, -r - 0.012, 0, 0.04, r * 2 + 0.02, r * 2.1, { bevel: 0 }); }, { ry, rz, rx }); }

// --- armour, fittings -----------------------------------------------------------------------------------------------
// Reactive armour blocks on a plate: grid of nx (along X) by nz (along Z) boxes, each sx by sz and h thick, gap apart; skip(i, j) leaves some out, bolts = 0, 2 or 4 bolts per block. 30 triangles each.
export function eraField(m, x, y, z, nx, nz, { sx = 0.45, sz = 0.3, h = 0.12, gap = 0.02, bevel = 0.016, k = 1.03, seed = 3, skip = null, bolts = 2, ry = 0, rz = 0, rx = 0 } = {}) {
  const r = rng(seed); return at(m, [x, y, z], q => { for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const v = r.range(-0.05, 0.05); if (skip && skip(i, j)) continue; paint(q, k + v); const X = (i - (nx - 1) / 2) * (sx + gap), Z = (j - (nz - 1) / 2) * (sz + gap); boxOn(q, X, 0, Z, sx, h, sz, { bevel }); if (bolts) { q.mat(M.metal_bare, TINT.steel); for (const s of bolts > 2 ? [-1, 1] : [-1]) studs(q, [X - sx * 0.38, h, Z + s * sz * 0.36], [X + sx * 0.38, h, Z + s * sz * 0.36], 2, [0, 1, 0], 0.016); } } }, { ry, rz, rx });
}
// Towing shackle on a lug, standing out along +Y.
export function shackle(m, x, y, z, { s = 1, ry = 0, rz = 0, rx = 0 } = {}) { return at(m, [x, y, z], q => { paint(q, 0.85); boxOn(q, 0, 0, 0, 0.16 * s, 0.09 * s, 0.07 * s, { bevel: 0.012 * s }); q.mat(M.metal_bare, '#a79f90'); q.tube([[-0.05 * s, 0.05 * s, 0], [-0.066 * s, 0.12 * s, 0], [-0.04 * s, 0.185 * s, 0], [0.04 * s, 0.185 * s, 0], [0.066 * s, 0.12 * s, 0], [0.05 * s, 0.05 * s, 0]], 0.02 * s, { seg: 5, caps: false }); q.cyl([0, 0.055 * s, -0.055 * s], [0, 0.055 * s, 0.055 * s], 0.02 * s, 0.02 * s, { seg: 6 }); }, { ry, rz, rx }); }
// Number plate facing +Y: l along X. Light plate with dark characters.
export function plate(m, x, y, z, l = 0.5, w = 0.12, { tint = '#a9a699', ry = 0, rz = 0, rx = 0 } = {}) { return at(m, [x, y, z], q => { q.mat(M.plastic, tint); boxOn(q, 0, 0, 0, l, 0.014, w, { bevel: 0 }); q.mat(M.plastic, '#2b2b28'); const n = Math.max(3, Math.round(l / 0.085)); for (let i = 0; i < n; i++) if (i !== 1) decal(q, (i - (n - 1) / 2) * l * 0.86 / n, 0.018, 0, l * 0.5 / n, w * 0.6); }, { ry, rz, rx }); }
// Rubber mud flap hanging down from [x, y, z]: w wide along Z, h high, leaning back.
export function mudflap(m, x, y, z, w = 0.55, h = 0.4, { lean = 0.06 } = {}) { m.save(); m.mat(M.rubber, TINT.rubber); m.hexa(x - lean - 0.012, x - lean + 0.012, x - 0.012, x + 0.012, y - h, y, z, w, w, { bevel: 0 }); return m.restore(); }
// Wing mirror on an arm: stands out along +Z from [x, y, z].
export function mirrorArm(m, x, y, z, { out = 0.28, h = 0.34, w = 0.2 } = {}) { return at(m, [x, y, z], q => { q.mat(M.metal_paint, '#4b4c43'); bar(q, [0, 0, 0], [0.04, 0.05, out], 0.016); bar(q, [0, h * 0.8, 0], [0.04, h * 0.7, out], 0.016); boxOn(q, 0.04, -0.04, out, 0.06, h, w, { bevel: 0.015 }); q.mat(M.glass, [1.5, 1.5, 1.5]); q.face([[0.008, 0, out - w * 0.42], [0.008, 0, out + w * 0.42], [0.008, h * 0.9, out + w * 0.42], [0.008, h * 0.9, out - w * 0.42]]); }); }
// Step or ladder rungs down a wall: n rungs of width w (along Z), hanging from y downwards every gap metres, standing out along -X by d.
export function rungs(m, x, y, z, n = 3, { w = 0.4, gap = 0.3, d = 0.12, r = 0.016 } = {}) { m.save(); m.mat(M.metal_paint, '#55564b'); for (let i = 0; i < n; i++) m.tube([[x, y - i * gap, z - w / 2], [x - d, y - i * gap, z - w / 2], [x - d, y - i * gap, z + w / 2], [x, y - i * gap, z + w / 2]], r, { seg: 4, caps: false }); return m.restore(); }

// --- markings --------------------------------------------------------------------------------------------------------
// Recognition panel in the colour of the side (kit slot ACCENT) lying on a surface: l along X, w along Z, a bolt in each corner. 34 triangles.
export function teamPanel(m, x, y, z, { l = 0.5, w = 0.25, ry = 0, rz = 0, rx = 0 } = {}) {
  return at(m, [x, y, z], q => { q.mat(ACCENT, '#ffffff'); boxOn(q, 0, 0, 0, l, 0.012, w, { bevel: 0 }); q.mat(M.metal_bare, TINT.steel); for (const s of [-1, 1]) studs(q, [-l / 2 + 0.03, 0.012, s * (w / 2 - 0.03)], [l / 2 - 0.03, 0.012, s * (w / 2 - 0.03)], 2, [0, 1, 0], 0.012); }, { ry, rz, rx });
}
// Stroke font: points as hex pairs xy on a grid 8 wide and 12 high (y up), strokes separated by '|'; the small gaps are the bridges of a real stencil.
const GLYPH = { 0: '3c2c0a022030|5c6c8a826050', 1: '404c|3b19', 2: '0a2c6c8a87020080', 3: '0a2c6c8a88668482602002|3656', 4: '606c|5b050484', 5: '8c0c07678582602002', 6: '8a6c2c0a02206082856727', 7: '0c8c8a30', 8: '26080a2c6c8a886626|2604022060828466', 9: '022060828a6c2c0a072565', A: '00093c5c8980|2565', B: '000c6c8a886626|6684826000', C: '8a6c2c0a02206082', D: '2c6c8a826020|000c', E: '8c0c0080|2666', F: '8c0c00|2666', H: '000c|808c|2666', K: '000c|8b2681', L: '0c0080', P: '000c6c8a876525', U: '0c022060828c' };
// Stencilled number or code (0-9 A-F H K L P U) on a surface, h = height: reads along +X with its top towards -Z, 0.71 h per character. Right wall { rx: 90 }, left wall { ry: 180, rx: 90 }, rear { ry: -90, rx: 90 }; never inside a mirrored pass. 4-32 triangles per character.
export function stencil(m, text, h = 0.25, tint = '#b4b1a4') {
  const T = 1.9, u = h / (12 + T), t = T / 2 * u, step = h * 0.71, x0 = -(text.length - 1) / 2 * step; m.save(); m.mat(M.plastic, tint);
  [...text].forEach((c, i) => {
    for (const line of (GLYPH[c] || '').split('|')) {
      const g = (line.match(/../g) || []).map(q => [parseInt(q[0], 16), parseInt(q[1], 16)]), p = g.map(q => [x0 + i * step + (q[0] - 4) * u * 0.7, (6 - q[1]) * u]), d = p.slice(1).map((q, k) => { const x = q[0] - p[k][0], z = q[1] - p[k][1], l = Math.hypot(x, z); return [x / l, z / l]; });
      for (const [k, e, f] of [[0, d[0], -t], [p.length - 1, d[d.length - 1], t]]) if (Math.abs(e[0]) > Math.abs(e[1]) ? g[k][0] % 8 === 0 : g[k][1] % 12 === 0) p[k] = [p[k][0] + e[0] * f, p[k][1] + e[1] * f];
      const o = p.map((_, k) => { const a = d[Math.max(0, k - 1)], b = d[Math.min(k, d.length - 1)], x = -a[1] - b[1], z = a[0] + b[0], l = Math.hypot(x, z), r = t / Math.max(0.5, (z * a[0] - x * a[1]) / l) / l; return [x * r, z * r]; }), v = (k, s) => [p[k][0] + s * o[k][0], 0.004, p[k][1] + s * o[k][1]];
      for (let k = 0; k < d.length; k++) m.face([v(k, 1), v(k + 1, 1), v(k + 1, -1), v(k, -1)], { n: [0, 1, 0] });
    }
  });
  return m.restore();
}
// Makes the camouflage of a finished vehicle s times finer: smaller patches and a sharper texture at the nearest zoom. Call it once on the object a vehicle function returns.
export function fineCamo(v, s = 1.5) { for (const m of new Set(Object.values(v.parts))) for (let i = 0; i < m.lay.length; i++) if (m.lay[i] === PAINT) { m.uv[i * 2] *= s; m.uv[i * 2 + 1] *= s; } return v; }

// --- sample sheet for the viewer ------------------------------------------------------------------------------------
export const MODELS = {
  sheet: () => {
    const m = new Model(), y = 0.02; paint(m, 0.9); m.box(0, 0, 0, 12, y, 9, { bevel: 0 });
    at(m, [-0.5, y, -1.6], q => tracks(q, { z: 0.6, w: 0.55, r: 0.33, wheels: [-1.4, -0.7, 0, 0.7, 1.4], front: { x: 2.1, y: 0.62, r: 0.26 }, rear: { x: -2.1, y: 0.62, r: 0.28, drive: true }, rollers: [[-0.9, 0.98, 0.09], [0.4, 0.98, 0.09]] }));
    tyre(m, 3.6, 0.58, -2.4, { y: 0.6 }); tyre(m, 5, 0.5, -2.4, { y: 0.52, steer: true });
    hatch(m, -5, y, 1, 0.3); hatch(m, -4, y, 1, 0.3, { scopes: 7 }); hatch(m, -2.9, y, 1, 0.3, { open: true }); hatchBox(m, -1.8, y, 1, 0.7, 0.6); grille(m, -0.8, y, 1, 0.9, 0.7); grille(m, 0.3, y, 1, 0.9, 0.7, { across: true }); fanGrille(m, 1.5, y, 1);
    at(m, [2.6, y, 1], q => pane(q, [[0, 0, 0.35], [0, 0, -0.35], [0, 0.5, -0.3], [0, 0.5, 0.3]])); headlight(m, 3.3, y, 1); lamp(m, 3.9, y, 1); antenna(m, 4.4, y, 1); smokeLauncher(m, 5, y, 1, { rows: 2 });
    at(m, [-4.8, 0.3, 2.2], q => machineGun(q, 'm2')); at(m, [-3, 0.3, 2.2], q => machineGun(q, 'mg3')); at(m, [-1.5, 0.3, 2.2], q => machineGun(q, 'kord')); remoteStation(m, 0.3, y, 2.2); eraField(m, 2.4, y, 2.2, 3, 2); spareLinks(at2(m, 4, y, 2.2), 4); m.restore(); shackle(m, 5, y, 2.2);
    jerrycan(m, -5.2, y, 3.3); tarpRoll(m, -4.6, y, 3.3); bag(m, -4, y, 3.3, 0.5, 0.4, 0.4); crate(m, -3.3, y, 3.3, 0.5, 0.25, 0.3); basket(m, -1.7, y, 3.3, 1.8, 0.7, 0.35); stowPile(m, -1.7, 0.04, 3.3, 1.7, 0.6, 0.4, 4); toolRack(m, 0.2, y, 3.3); bottle(m, 1.3, y, 3.3); plate(m, 2, y, 3.3); towCable(m, [[2.6, 0.05, 3.5], [3.2, 0.05, 3.1], [3.9, 0.05, 3.5]]); mudflap(m, 4.5, 0.45, 3.3); at(m, [5.1, 0.3, 3.3], q => mirrorArm(q, 0, 0, 0)); return m;
  },
};
function at2(m, x, y, z) { m.save(); return m.move(x, y, z); }
