// Eastern and rebel vehicles, built from code: T-90A, T-72, BMP-3, BTR-82A, Typhoon-type MRAP, technical, UAZ-469, tracked ground drone.
// X forward, Y up, Z right (seen from the driver), metres, real dimensions. Contract: docs/design/art-contracts.md.
import { Model as Base, M, PAINT, ACCENT, rng, v3 } from '../kit.js';

// =====================================================================================================================
// Helpers
// =====================================================================================================================
const { sub, cross, lerp, norm, mad, dot } = v3;
const RAD = Math.PI / 180, RUBBER = [1.12, 1.09, 1.0], STEEL = [1.02, 1.0, .84], GUNMETAL = [.70, .71, .60], DARK = [.42, .41, .40], PIT = [.15, .14, .13], GLASS = [1.30, 1.20, .98], BURNT = [.80, .66, .52], WIN = [.60, .70, .74], LENS_R = '#742a21', LENS_A = '#8e6432';
// Tint made darker or lighter: works for '#rrggbb' and [r, g, b].
const dim = (t, k) => typeof t === 'string' ? [1, 3, 5].map(i => parseInt(t.slice(i, i + 2), 16) / 255 * k) : t.map(c => c * k);
const g3 = k => [k, k, k], rust = k => [.82 * k, .96 * k, 1.06 * k];
// Paint wears off along edges: the bevels of painted parts are a little lighter than the faces beside them. Costs no triangles.
const EDGE = new Map([[PAINT, 1.17], [M.metal_paint, 1.15], [M.carpaint, 1.10], [M.metal_bare, 1.14]]);
class Model extends Base {
  poly(v, f, o = {}) {
    const at = this.verts, k = EDGE.get(this.st.mat); super.poly(v, f, o); if (!k || !(o.bevel > 0)) return this;
    const faces = f.reduce((n, q, i) => n + (o.skip?.includes(i) ? 0 : q.length), 0); for (let i = (at + faces) * 4; i < this.col.length; i++) if (i % 4 < 3) this.col[i] = Math.min(2, this.col[i] * k); return this;
  }
}
// Shades the last quad: first two corners times a, last two times b.
const ramp = (m, a, b) => { const c = m.col, i = c.length - 16; for (let k = 0; k < 16; k++) if (k % 4 < 3) c[i + k] = Math.min(2, c[i + k] * (k < 8 ? a : b)); };
// Both sides, the left one with another patch of the camouflage so that the pattern is not a mirror image.
const both = (m, fn) => m.mirror(q => { if (q.flipZ) q.tex(1, [2.35, 1.55]); fn(q); });

// Box given by its extents. nb = options for a box standing on something (no underside), nub = small box without bevels, 10 triangles.
const bx = (m, x0, x1, y0, y1, z0, z1, o) => m.hexa(x0, x1, x0, x1, y0, y1, (z0 + z1) / 2, Math.abs(z1 - z0), undefined, o);
const nb = (bevel, ...more) => ({ bevel, skip: ['bottom', ...more] });
const nub = (m, x0, x1, y0, y1, z0, z1) => bx(m, x0, x1, y0, y1, z0, z1, nb(0));
// Flat round face looking along the X, Y or Z axis (dir = +-1).
function disc(m, [x, y, z], r, ax = 'x', dir = 1, seg = 8) {
  const p = []; for (let k = 0; k < seg; k++) { const a = (k + .5) / seg * 2 * Math.PI * dir, c = Math.cos(a) * r, s = Math.sin(a) * r; p.push(ax === 'x' ? [x, y + c, z + s] : ax === 'y' ? [x + s, y, z + c] : [x + c, y + s, z]); } m.face(p);
}
// Full top-view outline from its right half (z >= 0), listed front to back.
const sym = h => [...h, ...h.slice().reverse().filter(p => Math.abs(p[1]) > 1e-6).map(p => [p[0], -p[1]])];

// Closed bevelled skin over polygon sections (loops of [x, y, z] with equal point counts). Repeated points collapse, winding is found automatically.
// drop(kind, section, side) hides faces that sit inside other parts: kind 'a' | 'b' (end caps) | 's' (side strip).
function skin(m, secs, { bevel = .02, drop = null } = {}) {
  const ids = new Map(), v = [], f = [], skip = [];
  const id = p => { const k = p.map(x => Math.round(x * 2000)).join(); if (!ids.has(k)) { ids.set(k, v.length); v.push(p); } return ids.get(k); };
  const S = secs.map(s => s.map(id)), n = S[0].length;
  const put = (a, hide) => { const q = a.filter((x, i) => x !== a[(i + 1) % a.length]); if (new Set(q).size > 2) { if (hide) skip.push(f.length); f.push(q); } };
  put(S[0].slice(), drop?.('a')); put(S[S.length - 1].slice().reverse(), drop?.('b'));
  for (let s = 0; s < S.length - 1; s++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; put([S[s][j], S[s][i], S[s + 1][i], S[s + 1][j]], drop?.('s', s, i)); }
  let vol = 0; for (const q of f) for (let i = 1; i < q.length - 1; i++) vol += dot(v[q[0]], cross(v[q[i]], v[q[i + 1]]));
  if (vol < 0) f.forEach(q => q.reverse());
  return m.poly(v, f, { bevel, skip });
}
// Profile of [x, y] between two z planes / of [z, y] between two x planes.
const slabZ = (m, prof, z0, z1, o) => skin(m, [z0, z1].map(z => prof.map(p => [p[0], p[1], z])), o);
const slabX = (m, prof, x0, x1, o) => skin(m, [x0, x1].map(x => prof.map(p => [x, p[1], p[0]])), o);
// Upright block between two outlines of [x, z]; y0 / y1 are heights or functions of the point.
function prism(m, lo, y0, hi, y1, { bevel = .02, skip = ['bottom'] } = {}) {
  const Y = (y, p) => typeof y === 'function' ? y(p) : y;
  return skin(m, [lo.map(p => [p[0], Y(y0, p), p[1]]), hi.map(p => [p[0], Y(y1, p), p[1]])], { bevel, drop: k => k === 'a' && skip.includes('bottom') || k === 'b' && skip.includes('top') });
}
const quadAt = (q, u, w) => lerp(lerp(q[0], q[1], u), lerp(q[3], q[2], u), w);
// Raised bricks on a quad: reactive armour, lids, access plates. 10 triangles each. `out` = rough outward direction.
function bricks(m, q, nu, nv, { gap = .02, h = .05, b = .014, vary = 0, R = null, keep = null, out = null } = {}) {
  let n = norm(cross(sub(q[1], q[0]), sub(q[3], q[0]))); if (out && dot(n, out) < 0) { q = [q[1], q[0], q[3], q[2]]; n = v3.mul(n, -1); }
  const line = EDGE.has(m.st.mat), Lu = v3.len(sub(q[1], q[0])), Lv = v3.len(sub(q[3], q[0])), gu = gap / 2 / Lu, gv = gap / 2 / Lv, bu = b / Lu, bv = b / Lv, st = m.st;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    if (keep && !keep(i, j)) continue;
    const u0 = i / nu + gu, u1 = (i + 1) / nu - gu, w0 = j / nv + gv, w1 = (j + 1) / nv - gv;
    if (R && vary) { const k = 1 + (R() - .5) * 2 * vary; m.tint(st.tint.map(x => x * k)); }
    const P = [[u0, w0], [u1, w0], [u1, w1], [u0, w1]].map(c => quadAt(q, c[0], c[1]));
    const T = [[u0 + bu, w0 + bv], [u1 - bu, w0 + bv], [u1 - bu, w1 - bv], [u0 + bu, w1 - bv]].map(c => mad(quadAt(q, c[0], c[1]), n, h));
    m.face(T); for (let k = 0; k < 4; k++) { m.face([P[k], P[(k + 1) % 4], T[(k + 1) % 4], T[k]]); if (line) ramp(m, .62, 1.24); } // dark gap at the foot, worn rim at the top
  }
  m.st = st; return m;
}
// Bricks lying on a level surface, or hanging on an upright one facing +Z.
const tiles = (m, x0, x1, y, z0, z1, nx, nz, o) => bricks(m, [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], nx, nz, o);
const wall = (m, x0, x1, y0, y1, z, nx, ny, o) => bricks(m, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], nx, ny, o);

// --- running gear -----------------------------------------------------------------------------------------------------
// Belt outline around circles [x, y, r] listed: front idler, road wheels front to rear, sprocket, return rollers rear to front. sag[i] = droop after circle i.
function beltPath(C, sag = {}) {
  const n = C.length, T = C.map((a, i) => { const b = C[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy), s = (a[2] - b[2]) / d, c = Math.sqrt(Math.max(0, 1 - s * s)); return [dx / d * s - dy / d * c, dy / d * s + dx / d * c]; });
  const P = [];
  C.forEach((c, i) => {
    const a = T[(i + n - 1) % n], b = T[i], e = C[(i + 1) % n], a0 = Math.atan2(a[1], a[0]); let da = a0 - Math.atan2(b[1], b[0]); while (da < -.05) da += 2 * Math.PI; while (da > 6.23) da -= 2 * Math.PI;
    const k = da < .05 ? 0 : Math.max(1, Math.round(da / .40)); for (let q = 0; q <= k; q++) { const g = a0 - (k ? da * q / k : 0); P.push([c[0] + Math.cos(g) * c[2], c[1] + Math.sin(g) * c[2]]); }
    if (sag[i]) { const p = P[P.length - 1], t = [e[0] + b[0] * e[2], e[1] + b[1] * e[2]]; for (let q = 1; q < 5; q++) { const u = q / 5; P.push([p[0] + (t[0] - p[0]) * u, p[1] + (t[1] - p[1]) * u - 4 * sag[i] * u * (1 - u)]); } }
  });
  return P;
}
function quadO(m, p, n, uv) { const g = cross(sub(p[1], p[0]), sub(p[2], p[0])); if (dot(g, n[0]) < 0) { p = p.slice().reverse(); n = n.slice().reverse(); uv = uv.slice().reverse(); } m.quadN(p, n, uv); }
// The belt: tread outside, outboard edge, and the part of the inner face that can be seen between the wheels. zi inboard, zo outboard edge.
function belt(m, P, zi, zo, t) {
  const n = P.length, N = P.map((_, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l, 0]; });
  const O = P.map((p, i) => [p[0] + N[i][0] * t, p[1] + N[i][1] * t]), s = [0]; for (let i = 0; i < n; i++) { const j = (i + 1) % n; s.push(s[i] + Math.hypot(O[j][0] - O[i][0], O[j][1] - O[i][1])); }
  const k = Math.round(s[n] / 1.2) * 1.2 / s[n], side = [0, 0, Math.sign(zo - zi)];
  m.mat(M.track, [1.05, 1, .95]).pivot('track', 0, 0, 1);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = s[i] * k, b = s[i + 1] * k, q = (A, B, za, zb) => [[...A, za], [...B, za], [...B, zb], [...A, zb]];
    quadO(m, q(O[i], O[j], zi, zo), [N[i], N[j], N[j], N[i]], [[a, 0], [b, 0], [b, 1.2], [a, 1.2]]);
    quadO(m, [[...P[i], zo], [...P[j], zo], [...O[j], zo], [...O[i], zo]], [side, side, side, side], [[a, .02], [b, .02], [b, .12], [a, .12]]);
    if (N[i][1] < .35 || N[j][1] < .35) { const a1 = v3.mul(N[i], -1), b1 = v3.mul(N[j], -1); quadO(m, q(P[i], P[j], zi, zo), [a1, b1, b1, a1], [[a, 0], [b, 0], [b, 1.2], [a, 1.2]]); }
  }
  m.pivot('none');
}
// Everything that turns about an axle along Z is drawn upright and laid over: local Y = outboard.
const axle = (m, x, y, z, kind, fn) => m.group(() => { m.move(x, y, z).rotX(90).pivot(kind, 0, 0, 0); fn(m); });
// Steel road wheel with rubber tyre: dished disc, raised ribs, hub cap with bolts. ribs = number of spokes.
function roadWheel(m, x, y, z, r, w, { seg = 16, tint = [1, 1, 1], hub = .30, rim = .78, ribs = 6, bolts = 6 } = {}) {
  axle(m, x, y, z, 'wheel', () => {
    m.tex(1, [x * 1.7 + (m.flipZ ? 1.3 : 0), x * .9 + 2.2]); // every wheel shows another patch of the paint
    const f = w / 2, d = Math.min(.075, r * .2); m.mat(M.rubber, RUBBER).lathe(0, 0, [[r, -f], [r, f - r * .02], [r * rim, f]], { seg, hard: true });
    m.mat(PAINT, tint.map(c => c * .86)).lathe(0, 0, [[r * rim, f - .002], [r * (rim - .07), f - d], [r * hub, f - d * .8]], { seg, hard: true });
    m.mat(PAINT, tint); for (let i = 0; i < ribs; i++) { const a = i / ribs * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), P = (q, e, h) => [c * q - s * e, h, s * q + c * e], r0 = r * hub, r1 = r * rim, e0 = r * .12, e1 = r * .085, h1 = f - .006, h0 = f - d * .1; m.face([P(r0, e0, h0), P(r1, e1, h1), P(r1, -e1, h1), P(r0, -e0, h0)]); m.face([P(r0, -e0, h0), P(r1, -e1, h1), P(r1, -e1 * 1.3, f - d), P(r0, -e0 * 1.2, f - d)]); m.face([P(r1, e1, h1), P(r0, e0, h0), P(r0, e0 * 1.2, f - d), P(r1, e1 * 1.3, f - d)]); }
    m.lathe(0, 0, [[r * hub * 1.22, f - d], [r * hub * 1.10, f + .014], [r * hub * .66, f + .022], [r * hub * .56, f + .055], [0, f + .062]], { seg: 10, hard: true });
    if (bolts) { m.mat(M.metal_bare, STEEL); studRing(m, r * hub * .89, f + .016, bolts, r * .032, r * .04); }
  });
}
function sprocket(m, x, y, z, r, w, teeth = 12) {
  axle(m, x, y, z, 'wheel', () => {
    const f = w / 2, ri = r - .05; m.mat(M.metal_bare, STEEL).lathe(0, 0, [[ri, f - .10], [ri, f], [r * .60, f]], { seg: teeth * 2, hard: true }); m.mat(PAINT, g3(.82)).lathe(0, 0, [[r * .60, f], [r * .52, f - .05], [r * .36, f - .03], [r * .32, f + .035], [r * .12, f + .05], [0, f + .05]], { seg: 12, hard: true }); m.mat(M.metal_bare, STEEL); studRing(m, r * .70, f, teeth, r * .035, r * .04);
    for (let k = 0; k < teeth; k++) { const a = (k + .5) / teeth * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), d = .045, P = (rr, q, e = 0) => [c * rr - s * q, f - e, s * rr + c * q]; m.face([P(ri - .01, d), P(r + .03, d * .45), P(r + .03, -d * .45), P(ri - .01, -d)]); m.face([P(r + .03, d * .45), P(r + .03, d * .45, .05), P(r + .03, -d * .45, .05), P(r + .03, -d * .45)]); m.face([P(ri - .01, d), P(ri - .01, d, .05), P(r + .03, d * .45, .05), P(r + .03, d * .45)]); m.face([P(r + .03, -d * .45), P(r + .03, -d * .45, .05), P(ri - .01, -d, .05), P(ri - .01, -d)]); }
  });
}
function idler(m, x, y, z, r, w, tint = [1, 1, 1]) {
  axle(m, x, y, z, 'wheel', () => {
    const f = w / 2, n = 8; m.mat(M.metal_bare, STEEL).lathe(0, 0, [[r, -f], [r, f], [r * .84, f]], { seg: 18, hard: true }); m.mat(PAINT, tint.map(c => c * .5)).lathe(0, 0, [[r * .84, f - .002], [r * .80, f - .06], [r * .3, f - .05]], { seg: 18, hard: true });
    m.mat(PAINT, tint); for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), P = (q, e, h) => [c * q - s * e, h, s * q + c * e], e = r * .10; m.face([P(r * .3, e * 1.2, f - .004), P(r * .85, e, f - .006), P(r * .85, -e, f - .006), P(r * .3, -e * 1.2, f - .004)]); m.face([P(r * .3, -e * 1.2, f - .004), P(r * .85, -e, f - .006), P(r * .85, -e, f - .06), P(r * .3, -e * 1.2, f - .05)]); m.face([P(r * .85, e, f - .006), P(r * .3, e * 1.2, f - .004), P(r * .3, e * 1.2, f - .05), P(r * .85, e, f - .06)]); }
    m.lathe(0, 0, [[r * .40, f - .05], [r * .36, f + .02], [r * .18, f + .035], [0, f + .035]], { seg: 10, hard: true });
  });
}
// Both sides of a tracked running gear.
function trackedGear(m, o) {
  const y = o.r + o.t, C = [o.idler, ...o.xs.map(x => [x, y, o.r]), o.sprocket, ...(o.rollers || [])], n = o.xs.length + 1, sag = {};
  if (o.sag) for (let i = n; i < C.length; i++) sag[i] = o.sag;
  const P = beltPath(C, sag);
  both(m, () => {
    belt(m, P, o.z - o.w / 2, o.z + o.w / 2, o.t);
    for (const x of o.xs) roadWheel(m, x, y, o.z, o.r, o.w * (o.ww || .8), o);
    if (o.showRollers) for (const [x, ry, r] of o.rollers) axle(m, x, ry, o.z, 'wheel', () => m.mat(M.rubber, RUBBER).lathe(0, 0, [[r, -.1], [r, .1], [0, .12]], { seg: 8, hard: true }));
    sprocket(m, ...o.sprocket.slice(0, 2), o.z, o.sprocket[2], o.w * .86, o.teeth); idler(m, ...o.idler.slice(0, 2), o.z, o.idler[2], o.w * .7, o.tint);
  });
}

// Off-road tyre with two rows of lugs, rim, hub and nuts. rows = 1 leaves out the inner row (wheels under a hull). style: 'combat' deep dish, 'steel' civilian disc wheel.
const tyre = (m, x, z, r, w, o = {}) => axle(m, x, r, z, o.steer ? 'steer' : 'wheel', () => tyreBody(m, r, w, o));
// The wheel itself around the local Y axis, outer face up.
function tyreBody(m, r, w, { lugs = 16, rim = .60, rows = 2, style = 'combat', mat = PAINT, tint = [1, 1, 1], tread = .035, rub = RUBBER, seg = 20, nuts = 10 } = {}) {
  {
    const h = w / 2, rb = r - tread, P = 2 * Math.PI / lugs, at = (g, q, y) => [Math.cos(g) * q, y, Math.sin(g) * q];
    m.mat(M.rubber, rub).lathe(0, 0, [[rb, -h * .96], [rb, h * .88], [r * .86, h + .012], [r * rim, h - .018]], { seg });
    for (let i = 0; i < lugs; i++) for (let s = 0; s < rows; s++) { // blocks: outer row wraps over the shoulder
      const g = (i + s * .5) * P, d = P * .31, y0 = s ? -h * .95 : .01, y1 = s ? -.01 : h * .93, a = [at(g + d, r, y0), at(g - d, r, y0), at(g - d, r, y1), at(g + d, r, y1)], b = [at(g + d * 1.15, rb - .01, y0), at(g - d * 1.15, rb - .01, y0), at(g - d * 1.15, rb - .01, y1), at(g + d * 1.15, rb - .01, y1)];
      m.face(a); m.face([b[0], a[0], a[3], b[3]]); m.face([a[1], b[1], b[2], a[2]]); if (s) { m.face([b[3], a[3], a[2], b[2]]); continue; } // inner row: closed towards the outside
      const c = at(g - d * .8, r * .85, h + .0125), e = at(g + d * .8, r * .85, h + .0125); m.face([a[3], a[2], c, e]); m.face([b[3], a[3], e]); m.face([a[2], b[2], c]);
    }
    const R = r * rim, deep = style === 'combat' ? .10 : .055; m.mat(mat, tint);
    if (style === 'combat') { m.lathe(0, 0, [[R * 1.025, h - .0205], [R * .89, h - .028]], { seg, hard: true }); m.mat(mat, dim(tint, .80)).lathe(0, 0, [[R * .89, h - .028], [R * .82, h - deep], [R * .46, h - deep * .75]], { seg, hard: true }); m.mat(mat, tint).lathe(0, 0, [[R * .53, h - deep * .82], [R * .44, h + .012], [R * .30, h + .040], [R * .24, h + .055], [0, h + .058]], { seg: 14, hard: true }); }
    else { m.lathe(0, 0, [[R * 1.025, h - .0205], [R * .91, h - .028], [R * .85, h - deep], [R * .55, h - deep * .30], [R * .32, h - deep * .75]], { seg, hard: true }); m.mat(mat, dim(tint, .86)).lathe(0, 0, [[R * .38, h - deep * .78], [R * .28, h + .006], [0, h + .016]], { seg: 10, hard: true }); m.mat(M.metal_bare, PIT); for (let i = 0; i < 8; i++) { const g = (i + .5) / 8 * 2 * Math.PI, y = h - deep * .62, c = at(g, R * .72, y + .004), u = [Math.cos(g) * R * .075, .012, Math.sin(g) * R * .075], v = [-Math.sin(g) * R * .075, 0, Math.cos(g) * R * .075]; m.face([v3.add(v3.add(c, u), v), v3.add(sub(c, u), v), sub(sub(c, u), v), sub(v3.add(c, u), v)].reverse(), { n: [0, 1, 0] }); } }
    m.mat(M.metal_bare, STEEL); studRing(m, R * (style === 'combat' ? .665 : .46), h - deep * (style === 'combat' ? .86 : .52), nuts, R * .045, .022);
  }
}

// Spare wheel around the local Y axis, outer face up; cover = colour of a canvas cover.
function tyreFlat(m, r, w, { cover = null, ...o } = {}) {
  const h = w / 2; if (!cover) return tyreBody(m, r, w, { rim: .58, lugs: 14, rows: 1, tint: g3(.85), ...o });
  m.mat(M.canvas, cover).lathe(0, 0, [[r * .90, -h], [r + .015, -h * .7], [r + .02, h * .6], [r * .90, h + .02], [0, h + .035]], { seg: 18 });
}

// Side panel facing +Z with wheel arches [x, y, r] cut out of its lower edge. y0, y1 = lower and upper edge (functions of x), z = depth (function of x and y).
// lip = depth of the turned-in edge of the arches, flare = width of a raised strip round them in the material given by flareMat.
function archPlate(m, x0, x1, y0, y1, z, arches, { lip = .06, n = 8, flare = 0, flareOut = .035, flareMat = null, rows = [0, 1] } = {}) {
  const f = q => typeof q === 'function' ? q : () => q; y0 = f(y0); y1 = f(y1); z = f(z);
  const B = [[x0, y0(x0)]], arcs = []; for (const [ax, ay, r] of arches.slice().sort((a, b) => a[0] - b[0])) {
    const g = Math.asin(Math.max(-1, Math.min(1, (y0(ax) - ay) / r))), A = []; for (let i = 0; i <= n; i++) { const a = Math.PI - g - (Math.PI - 2 * g) * i / n, x = ax + Math.cos(a) * r, y = ay + Math.sin(a) * r; if (x > x0 + .001 && x < x1 - .001) A.push([x, y, Math.cos(a), Math.sin(a)]); } B.push(...A); arcs.push([A, ax, ay]);
  } B.push([x1, y0(x1)]);
  const V = (x, y, o = 0) => [x, y, z(x, y) + o];
  for (let i = 0; i < B.length - 1; i++) for (let k = 0; k < rows.length - 1; k++) { const a = B[i], b = B[i + 1], at = (p, u) => V(p[0], p[1] + (y1(p[0]) - p[1]) * u); if (b[0] - a[0] > 1e-4) m.face([at(a, rows[k]), at(b, rows[k]), at(b, rows[k + 1]), at(a, rows[k + 1])]); }
  if (lip) for (let i = 0; i < B.length - 1; i++) { const a = B[i], b = B[i + 1]; m.face([V(a[0], a[1], -lip), V(b[0], b[1], -lip), V(b[0], b[1]), V(a[0], a[1])]); }
  if (flare) { m.save(); if (flareMat) m.mat(...flareMat); for (const [A] of arcs) for (let i = 0; i < A.length - 1; i++) { const a = A[i], b = A[i + 1], P = (p, d, o) => [p[0] + p[2] * d, p[1] + p[3] * d, z(p[0], p[1]) + o]; m.face([P(a, 0, flareOut), P(b, 0, flareOut), P(b, flare, 0), P(a, flare, 0)]); m.face([P(a, 0, -.02), P(b, 0, -.02), P(b, 0, flareOut), P(a, 0, flareOut)]); } m.restore(); }
}

// Dark lining of a wheel arch: half barrel open towards the wheel plus its inner wall. Works inside mirror().
function wheelWell(m, x, y, r, z0, z1, { n = 6, tint = [.30, .28, .26] } = {}) {
  m.save(); m.mat(M.metal_bare, tint); const P = Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * (1.08 - 1.16 * i / n); return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
  for (let i = 0; i < n; i++) { const a = P[i], b = P[i + 1]; m.face([[a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1]]); } m.face(P.slice().reverse().map(p => [p[0], p[1], z0])); m.restore();
}

// Row of n bolt heads from a to b standing out along dir: small pyramids, 4 triangles each.
function studs(m, a, b, n, dir, r = .016, h = .014) {
  const w = norm(dir), u = norm(cross(w, Math.abs(w[1]) < .9 ? [0, 1, 0] : [1, 0, 0])), t = cross(w, u);
  for (let i = 0; i < n; i++) { const c = lerp(a, b, n > 1 ? i / (n - 1) : .5), p = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(k => mad(mad(c, u, k[0] * r), t, k[1] * r)), top = mad(c, w, h); for (let k = 0; k < 4; k++) m.face([p[k], p[(k + 1) % 4], top]); }
}
// Ring of n bolt heads around the local Y axis at height y.
function studRing(m, r, y, n, e = .016, h = .014, a0 = 0) { for (let i = 0; i < n; i++) { const a = a0 + (i + .5) / n * 2 * Math.PI, c = [Math.cos(a) * r, y, Math.sin(a) * r]; studs(m, c, c, 1, [0, 1, 0], e, h); } }
// Panel gap or weld line: thin strip along points on a surface facing n. 2 triangles per piece.
function seam(m, pts, n, { w = .013, k = .42, h = .004, mat = PAINT } = {}) {
  m.save(); m.mat(mat, typeof k === 'number' ? g3(k) : k); const u = norm(n);
  for (let i = 0; i < pts.length - 1; i++) { const a = mad(pts[i], u, h), b = mad(pts[i + 1], u, h), t = v3.mul(norm(cross(u, norm(sub(b, a)))), w / 2); m.face([sub(a, t), sub(b, t), v3.add(b, t), v3.add(a, t)]); } m.restore();
}
// Closed panel outline between four corners of a quad, inset by e.
const panel = (m, q, n, o = {}) => { const e = o.inset || 0, c = [[e, e], [1 - e, e], [1 - e, 1 - e], [e, 1 - e]].map(p => quadAt(q, p[0], p[1])); seam(m, [...c, c[0]], n, o); };
// Small lashing eye standing on a surface: foot a, direction of the bar t, outward n.
const eye = (m, a, t, n, s = .045) => { const d = v3.mul(norm(t), s / 2), u = v3.mul(norm(n), s * .8); m.mat(M.metal_bare, DARK); bar(m, [sub(a, d), v3.add(sub(a, d), u), v3.add(v3.add(a, d), u), v3.add(a, d)], .008, 3); };
// Toggle latch on a surface facing n, long side along t.
const latch = (m, a, t, n, L = .07, w = .028, k = .7) => { const u = norm(n), l = v3.mul(norm(t), L / 2), s = v3.mul(cross(u, norm(t)), w / 2); m.save(); m.mat(PAINT, g3(k)); bricks(m, [sub(sub(a, l), s), sub(v3.add(a, l), s), v3.add(v3.add(a, l), s), v3.add(sub(a, l), s)], 1, 1, { h: .022, gap: 0, b: .006, out: n }); m.restore(); };
// Recognition panel: a rectangle in the colour of the side (slot ACCENT, coloured by the game). Bolts, ribs and hinges of the surface stick through the paint.
const flag = (m, q, n, h = .007, k = 1) => { const u = v3.mul(norm(n), h), p = q.map(c => v3.add(c, u)); m.save(); m.mat(ACCENT, g3(k)).face(dot(cross(sub(p[1], p[0]), sub(p[2], p[0])), n) > 0 ? p : p.reverse()); m.restore(); };
// Vehicle number in white paint: strokes of a simple stencil face. at = lower left corner, r = reading direction, u = up, n = outward, H = height of the digits.
const GLYPH = (o => ({ 0: [o], 1: [[[.15, .78], [.55, 1], [.55, 0]]], 2: [[[0, .8], [.2, 1], [.8, 1], [1, .8], [1, .62], [0, 0], [1, 0]]], 3: [[[0, .82], [.2, 1], [.8, 1], [1, .82], [1, .68], [.75, .52], [.35, .52]], [[.75, .52], [1, .36], [1, .18], [.8, 0], [.2, 0], [0, .18]]], 4: [[[.72, 0], [.72, 1], [0, .30], [1, .30]]], 5: [[[.95, 1], [.08, 1], [.04, .56], [.75, .58], [1, .42], [1, .18], [.8, 0], [.2, 0], [0, .16]]], 6: [[[.9, 1], [.45, .92], [0, .45], [0, .18], [.2, 0], [.8, 0], [1, .18], [1, .38], [.8, .55], [.1, .53]]], 7: [[[0, 1], [1, 1], [.35, 0]]], 8: [[[.22, .53], [.04, .69], [.04, .86], [.22, 1], [.78, 1], [.96, .86], [.96, .69], [.78, .53], [1, .35], [1, .16], [.8, 0], [.2, 0], [0, .16], [0, .35], [.22, .53], [.78, .53]]], 9: [[[.1, 0], [.55, .08], [1, .55], [1, .82], [.8, 1], [.2, 1], [0, .82], [0, .62], [.2, .45], [.9, .47]]] }))([[.2, 0], [.8, 0], [1, .2], [1, .8], [.8, 1], [.2, 1], [0, .8], [0, .2], [.2, 0]]);
function number(m, str, at, r, u, n, H, { t = .13, tint = [1.02, 1.0, .94], h = .006 } = {}) {
  r = v3.mul(norm(r), H * .46); u = v3.mul(norm(u), H); n = norm(n); m.save(); // dark outline first, white on top: readable on green and on whitewash
  for (const [w0, lift, c0] of [[t * 1.75, h, [.30, .30, .28]], [t, h + .003, tint]]) { m.mat(M.plastic, c0); [...str].forEach((c, i) => { for (const s of GLYPH[c]) for (let j = 0; j < s.length - 1; j++) {
    const [a, b] = [s[j], s[j + 1]].map(([x, y]) => v3.add(mad(at, n, lift), v3.add(v3.mul(r, x + i * 1.46), v3.mul(u, y)))), d = norm(sub(b, a)), e = v3.mul(d, H * w0 * .38), w = v3.mul(cross(n, d), H * w0 / 2), A = sub(a, e), B = v3.add(b, e); m.face([sub(A, w), sub(B, w), v3.add(B, w), v3.add(A, w)]); } }); }
  m.restore();
}
// Patch of rust, mud or soot: irregular outline of radii ra, rb around (a, b) on a surface given by at(a, b).
function blot(m, at, a, b, ra, rb, R, n = 11, up = [0, 1, 0]) {
  const c = at(a, b), p = Array.from({ length: n }, (_, i) => { const g = i / n * 2 * Math.PI, k = .62 + R() * .62; return at(a + Math.cos(g) * ra * k, b + Math.sin(g) * rb * k); });
  for (let i = 0; i < n; i++) { const t = [c, p[i], p[(i + 1) % n]]; m.face(dot(cross(sub(t[1], c), sub(t[2], c)), up) > 0 ? t : t.reverse()); }
}
// --- fittings ---------------------------------------------------------------------------------------------------------
const bar = (m, pts, r = .014, seg = 4) => m.tube(pts, r, { seg, caps: false });
// Grab handle between two points, standing off along d.
const grab = (m, a, b, d, r = .014) => bar(m, [a, v3.add(a, d), v3.add(b, d), b], r, 3);
// Round hatch with rim, bolted lid, handle and hinge arm. hinge = direction of the hinge in degrees (0 front, 90 left).
function hatch(m, x, y, z, r, { h = .05, seg = 16, hinge = 180, lid = .035, tint = [1, 1, 1], mat = PAINT, dome = .012 } = {}) {
  m.group(() => {
    m.move(x, y, z).rotY(hinge); m.mat(mat, dim(tint, .8)).lathe(0, 0, [[r + .055, -.01], [r + .045, h * .7], [r + .012, h * .8]], { seg, hard: true });
    m.mat(mat, tint).lathe(0, 0, [[r + .02, h - .003], [r + .012, h + lid * .7], [r - .018, h + lid], [0, h + lid + dome]], { seg, hard: true }); studRing(m, r * .80, h + lid, 8, .012, .013);
    m.mat(mat, dim(tint, .86)); for (const e of [-.085, .085]) nub(m, r * .45, r + .075, h + lid - .01, h + lid + .022, e - .02, e + .02); m.cyl([r + .06, h + .012, -.13], [r + .06, h + .012, .13], .024, .024, { seg: 6 });
    m.mat(M.metal_bare, DARK); grab(m, [-r * .5, h + lid, -.08], [-r * .5, h + lid, .08], [0, .05, 0]);
  });
}
// Open hatch: ring, dark hole, lid standing up on the side given by `hinge`.
function openHatch(m, x, y, z, r, { h = .06, seg = 12, hinge = 0, tilt = 78, tint = [1, 1, 1] } = {}) {
  m.group(() => {
    m.move(x, y, z).rotY(hinge); m.mat(PAINT, tint.map(c => c * .85)).lathe(0, 0, [[r + .06, -.01], [r + .04, h], [r, h], [r - .01, -.04]], { seg, hard: true }); m.mat(M.metal_bare, PIT); disc(m, [0, .004, 0], r, 'y', 1, seg);
    m.move(r + .05, h + .01, 0).rotZ(180 - tilt).move(r, 0, 0); m.mat(PAINT, tint.map(c => c * .80)).lathe(0, 0, [[0, -.045], [r * .52, -.045], [r * .58, -.026], [r - .02, -.022], [r, -.01], [r, .02], [r - .03, .035], [r * .74, .035]], { seg, hard: true });
    m.mat(M.canvas, [.50, .42, .32]).lathe(0, 0, [[r * .78, .03], [r * .72, .06], [0, .068]], { seg: 8, hard: true }); m.mat(M.metal_bare, DARK); grab(m, [-.07, -.045, 0], [.07, -.045, 0], [0, -.035, 0], .009);
  });
}
// Vision block: plinth, armoured housing with a sloped glass front and a small hood. yaw in degrees to the right.
function peri(m, x, y, z, yaw = 0, w = .17, h = .09, d = .12, tint = g3(.92)) {
  m.group(() => { m.move(x, y, z).rotY(-yaw); const a = d / 2, s = h * .30; m.mat(PAINT, tint.map(c => c * .86)); nub(m, -a - .015, a + .022, -.02, .014, -w / 2 - .018, w / 2 + .018); m.mat(PAINT, tint).hexa(-a, a, -a, a - s, 0, h, 0, w, w * .97, { bevel: 0, skip: ['bottom', 'top'] }); nub(m, -a - .004, a - s + .022, h - .003, h + .013, -w / 2 - .006, w / 2 + .006);
    const g = (u, e) => [a - s * u + .004, h * u, e]; m.mat(M.glass, GLASS).face([g(.16, w * .42), g(.16, -w * .42), g(.90, -w * .41), g(.90, w * .41)]); });
}
// Barrel hinge from a to b, half sunk into a surface facing n, with its two leaves.
function hinge(m, a, b, n, r = .02, leaf = .06) {
  const w = norm(sub(b, a)), t = cross(norm(n), w), o = r * .55; m.cyl(mad(a, n, o), mad(b, n, o), r, r, { seg: 6 }); for (const s of [-1, 1]) { const p = [mad(a, t, s * r * .4), mad(b, t, s * r * .4), mad(b, t, s * leaf), mad(a, t, s * leaf)].map(q => mad(q, n, .008)); m.face(dot(cross(sub(p[1], p[0]), sub(p[2], p[0])), n) > 0 ? p : p.slice().reverse()); }
}
// Window: dark glass with a rubber gasket on four corners facing n; h = offset from the frame.
function windowPane(m, q, n, { tint = WIN, rim = .014, h = .003 } = {}) {
  const u = norm(n), c = v3.mul(q.reduce((a, b) => v3.add(a, b)), .25), g = q.map(p => mad(mad(p, norm(sub(p, c)), rim), u, h * .4)), s = dot(cross(sub(q[1], q[0]), sub(q[2], q[0])), u) > 0; m.save(); m.mat(M.rubber, RUBBER).face(s ? g : g.slice().reverse()); const w = q.map(p => mad(p, u, h)); m.mat(M.glass, tint).face(s ? w : w.slice().reverse()); m.restore();
}
// Tail light cluster on a surface facing -X at x: dark housing with a red and an amber lens.
function tailLamp(m, x, y, z, w = .17, h = .085) { m.mat(PAINT, g3(.62)); bx(m, x - .05, x + .02, y - h / 2, y + h / 2, z - w / 2, z + w / 2, { bevel: .008, skip: ['front'] }); const f = (z0, z1, t) => { m.mat(M.plastic, t).face([[x - .054, y - h * .32, z0], [x - .054, y - h * .32, z1], [x - .054, y + h * .32, z1], [x - .054, y + h * .32, z0]]); }; f(z - w * .40, z + w * .06, LENS_R); f(z + w * .12, z + w * .40, LENS_A); }
// Louvred grille lying on a deck: dark well, frame, slats running along Z (along X with across = true).
function louvres(m, x0, x1, y, z0, z1, n, { across = false, h = .035, frame = .045, lean = .6, tint = [1, 1, 1] } = {}) {
  m.mat(M.metal_bare, PIT).face([[x0, y + .004, z1], [x1, y + .004, z1], [x1, y + .004, z0], [x0, y + .004, z0]]);
  m.mat(PAINT, tint); const t = y - .008, H = y + h;
  nub(m, x0 - frame, x0, t, H, z0 - frame, z1 + frame); nub(m, x1, x1 + frame, t, H, z0 - frame, z1 + frame); nub(m, x0, x1, t, H, z0 - frame, z0); nub(m, x0, x1, t, H, z1, z1 + frame);
  m.tint(tint.map(c => c * .88)); const L = across ? z1 - z0 : x1 - x0, p = L / n, s = p * lean;
  for (let i = 0; i < n; i++) { const a = (across ? z0 : x0) + p * i + p * .12, b = a + s; // slat: leaning top and its upright edge
    if (across) { m.face([[x0, y + h * .25, b], [x1, y + h * .25, b], [x1, y + h * .9, a], [x0, y + h * .9, a]]); m.face([[x1, y, a], [x0, y, a], [x0, y + h * .9, a], [x1, y + h * .9, a]]); }
    else { m.face([[a, y + h * .25, z1], [b, y + h * .9, z1], [b, y + h * .9, z0], [a, y + h * .25, z0]]); m.face([[b, y + h * .9, z1], [b, y, z1], [b, y, z0], [b, y + h * .9, z0]]); } }
}
// Headlight looking forward (yaw in degrees to the right).
function lamp(m, x, y, z, r = .09, { yaw = 0, len = .12, mat = PAINT, tint = [.9, .9, .9], glow = [2, 1.95, 1.8], seg = 8 } = {}) {
  m.group(() => { m.move(x, y, z).rotY(-yaw); m.mat(mat, tint).cyl([-len, 0, 0], [0, 0, 0], r * .65, r, { seg, caps: false }); m.mat(M.metal_bare, [1.2, 1.2, 1.2]).cyl([0, 0, 0], [.014, 0, 0], r, r * .84, { seg, caps: false }); m.mat(M.glass, glow); disc(m, [.012, 0, 0], r * .86, 'x', 1, seg); });
}
const whip = (m, x, y, z, h, lean = [0, 0], r = .012) => { m.mat(M.rubber, RUBBER).cyl([x, y, z], [x, y + .14, z], .035, .022, { seg: 5, caps: false }); m.mat(M.plastic, [.42, .42, .40]).tube([[x, y + .12, z], [x + lean[0] * .35, y + h * .55, z + lean[1] * .35], [x + lean[0], y + h, z + lean[1]]], [r, r * .85, r * .5], { seg: 3, caps: false }); };
// Smoke launcher tube: base position, yaw (to the right) and pitch in degrees.
function smokeTube(m, x, y, z, yaw, pitch = 30, r = .046, L = .24) {
  m.group(() => { m.move(x, y, z).rotY(-yaw).rotZ(pitch); m.mat(PAINT, g3(.8)).cyl([0, 0, 0], [L, 0, 0], r, r, { seg: 6, caps: false }); m.mat(M.rubber, RUBBER); disc(m, [L - .008, 0, 0], r * .98, 'x', 1, 6); });
}
// 200 l fuel drum lying along Z.
function drum(m, x, y, z, r, L, { mat = PAINT, tint = [1, 1, 1], seg = 16 } = {}) {
  axle(m, x, y, z, 'none', () => { const h = L / 2, b = .016; m.mat(mat, tint).lathe(0, 0, [[0, -h + .03], [r * .9, -h + .03], [r * .96, -h], [r, -h + .02], [r, -h * .33], [r + b, -h * .28], [r, -h * .23], [r, h * .23], [r + b, h * .28], [r, h * .33], [r, h - .02], [r * .96, h], [r * .9, h - .03], [0, h - .03]], { seg }); });
}
// Strap around something round lying along Z.
const hoop = (m, x, y, z, r, w = .05, seg = 16) => axle(m, x, y, z, 'none', () => m.lathe(0, 0, [[r - .01, -w / 2 - .004], [r + .012, -w / 2], [r + .012, w / 2], [r - .01, w / 2 + .004]], { seg, hard: true }));
// Rolled tarpaulin / camouflage net from a to b with straps: slightly lumpy.
function roll(m, a, b, r, { tint = '#6d6a4c', straps = 2, seed = 3, seg = 7, n = 5, mat = M.canvas, strap = '#4b4636' } = {}) {
  const R = rng(seed), d = sub(b, a), L = v3.len(d), w = norm(d), up = Math.abs(w[1]) > .9 ? [1, 0, 0] : [0, 1, 0], s = norm(cross(w, up)), t = cross(s, w), secs = [];
  for (let i = 0; i <= n; i++) { const u = i / n, e = i === 0 || i === n ? .84 : 1, c = mad(mad(a, w, L * u), up, -.012 * Math.sin(u * Math.PI)); secs.push(Array.from({ length: seg }, (_, k) => { const g = k / seg * 2 * Math.PI, q = r * e * (1 + (R() - .5) * .16); return mad(mad(c, s, Math.cos(g) * q), t, Math.sin(g) * q * .92); })); }
  m.mat(mat, tint).loft(secs); m.mat(M.gear, strap); for (let i = 0; i < straps; i++) { const c = mad(a, w, L * (i + .7) / (straps + .4)); m.tube([mad(c, w, -.03), mad(c, w, -.02), mad(c, w, .02), mad(c, w, .03)], [r * .96, r * 1.08, r * 1.08, r * .96], { seg, caps: false }); }
}
// Soft pack, bedroll or rucksack: rounded lump standing on y.
function bag(m, x, y, z, sx, sy, sz, { tint = '#6b6750', yaw = 0, mat = M.canvas, seed = 1, seg = 8 } = {}) {
  const R = rng(seed); m.group(() => { m.move(x, y, z).rotY(yaw); m.mat(mat, tint); const secs = [-1, -.78, 0, .8, 1].map((u, i) => { const k = i === 0 || i === 4 ? .6 : 1, j = 1 + (R() - .5) * .14; return Model.ring(u * sx / 2, sy * .48 * j, 0, sy * .5 * k * j, sz * .5 * k * (1 + (R() - .5) * .12), seg, 3.2); }); m.loft(secs); });
}
function crate(m, x, y, z, sx, sy, sz, { mat = M.metal_paint, tint = '#565b41', yaw = 0 } = {}) {
  m.group(() => { m.move(x, y, z).rotY(yaw).mat(mat, tint); bx(m, -sx / 2, sx / 2, 0, sy * .8, -sz / 2, sz / 2, { bevel: 0, skip: ['bottom', 'top'] }); bx(m, -sx / 2 - .01, sx / 2 + .01, sy * .78, sy, -sz / 2 - .01, sz / 2 + .01, nb(.014)); });
}
// 20 l jerry can standing on y, wide side along local X.
function jerry(m, x, y, z, { yaw = 0, tint = '#5a5d3f', mat = M.metal_paint, lie = 0 } = {}) {
  m.group(() => { m.move(x, y, z).rotY(yaw).rotX(lie).mat(mat, tint); slabZ(m, [[-.17, 0], [.17, 0], [.17, .40], [.10, .455], [-.17, .455]], -.08, .08, { bevel: .022 });
    m.tint(m.st.tint.map(c => c * .7)); for (const s of [-1, 1]) for (const k of [-1, 1]) { const e = s * .083, q = [[-.12, .07], [-.09, .05], [.12, .36], [.09, .38]].map(p => [p[0] * k, p[1], e]); m.face(s * k > 0 ? q : q.reverse()); }
    grab(m, [-.12, .45, 0], [.02, .45, 0], [0, .05, 0], .017); });
}
// Steel cable along points.
const cable = (m, pts, r = .02) => m.mat(M.metal_bare, [.7, .66, .6]).tube(pts, r, { seg: 4, caps: false });
// Machine gun along +X, origin at the trunnion. kind: 'nsv' (12.7 NSVT/Kord), 'dshk', 'pk'.
function machineGun(m, kind = 'nsv', tint = GUNMETAL) {
  m.mat(M.metal_bare, tint.map(c => c * .82));
  if (kind === 'pk') { bx(m, -.42, .16, -.045, .05, -.03, .03, { bevel: .01 }); m.cyl([.16, .02, 0], [.74, .02, 0], .016, .013, { seg: 5, caps: false }); m.cyl([.70, .02, 0], [.79, .02, 0], .013, .022, { seg: 6 }); m.cyl([.14, -.02, 0], [.42, -.02, 0], .012, .012, { seg: 4 }); nub(m, -.36, -.31, -.14, -.03, -.016, .016); m.mat(M.plastic, '#65472f'); skin(m, [[[-.42, -.03, -.018], [-.42, .035, -.018], [-.42, .035, .018], [-.42, -.03, .018]], [[-.66, -.10, -.02], [-.66, .02, -.02], [-.66, .02, .02], [-.66, -.10, .02]]], { bevel: .008 }); return; }
  if (kind === 'nsv') {
    bx(m, -.50, .14, -.07, .055, -.048, .048, { bevel: .014 }); bx(m, -.32, .09, .05, .088, -.04, .04, nb(.012)); nub(m, -.46, -.36, .05, .075, -.02, .02); m.cyl([.14, .01, 0], [.44, .01, 0], .034, .030, { seg: 8, caps: false }); m.cyl([.44, .01, 0], [1.02, .01, 0], .024, .020, { seg: 6, caps: false });
    m.cyl([.98, .01, 0], [1.03, .01, 0], .021, .034, { seg: 8 }); m.cyl([1.03, .01, 0], [1.14, .01, 0], .030, .043, { seg: 8 }); m.cyl([.12, -.05, 0], [.40, -.05, 0], .018, .018, { seg: 5 }); bar(m, [[.26, .035, 0], [.27, .10, .03], [.40, .10, .03]], .010, 3);
    m.mat(M.metal_bare, [1.05, .96, .66]); for (let i = 0; i < 6; i++) { const u = i / 5, y = .045 + .075 * Math.sin(u * 2.4), z = .05 + .10 * u; nub(m, -.17, -.03, y - .012, y + .012, z - .009, z + .009); } return;
  }
  bx(m, -.55, .18, -.075, .06, -.06, .06, { bevel: .014 }); m.cyl([-.20, .07, -.11], [-.20, .07, .11], .08, .08, { seg: 8, bevel: .012 }); // drum-shaped feed housing
  m.cyl([.18, 0, 0], [.66, 0, 0], .028, .026, { seg: 6, caps: false }); for (let i = 0; i < 7; i++) m.cyl([.21 + i * .062, 0, 0], [.235 + i * .062, 0, 0], .046, .046, { seg: 6 }); m.cyl([.64, 0, 0], [1.04, 0, 0], .025, .022, { seg: 5, caps: false });
  m.cyl([1.02, 0, 0], [1.09, 0, 0], .028, .055, { seg: 7 }); m.cyl([1.09, 0, 0], [1.14, 0, 0], .055, .034, { seg: 7 }); m.cyl([.16, -.06, 0], [.62, -.06, 0], .017, .017, { seg: 4 });
}
// Gun tube along +X through stations [radius, x], and its dark bore.
const tubeX = (m, st, seg = 10, o = {}) => m.group(() => { m.rotZ(-90).lathe(0, 0, st, { seg, ...o }); });
const bore = (m, x, r) => { m.mat(M.metal_bare, PIT); disc(m, [x + .003, 0, 0], r, 'x', 1, 8); };

// =====================================================================================================================
// T-72 family: shared hull
// =====================================================================================================================
const T72_GEAR = { z: 1.395, w: .58, t: .065, r: .375, xs: [2.17, 1.316, .462, -.392, -1.246, -2.10], idler: [2.93, .70, .265], sprocket: [-2.88, .69, .30], teeth: 12, rollers: [[-1.75, .875, .10], [-.10, .885, .10], [1.55, .88, .10]] };
const glacis = (s, z, h = 0) => [2.02 + 1.28 * s + h * .364, 1.40 - .50 * s + h * .931, z]; // upper glacis, 68 degrees from the vertical: s 0 at the roof, 1 at the nose
const deckY = x => 1.40 - (2.02 - x) * .00766;

function t72Hull(m, t90) {
  const boxSide = [[1.09, 1.10], [1.69, 1.10], [1.69, 1.30], [1.60, 1.375], [1.09, 1.375]];
  // tub between the tracks
  m.mat(PAINT).extrude([[-2.85, .47], [2.45, .47], [3.30, .90], [2.02, 1.40], [-3.20, 1.36], [-3.28, 1.18], [-3.06, .62]], -1.08, 1.08, { bevel: .03 });
  trackedGear(m, t90 ? T72_GEAR : { ...T72_GEAR, sag: .035 });
  // track guards with the sloped front mudguards and rubber flaps
  both(m, () => {
    m.mat(PAINT, g3(.96)); bx(m, -3.22, 3.04, 1.075, 1.11, 1.06, 1.73, { bevel: .01, skip: ['left'] });
    slabZ(m, [[3.03, 1.075], [3.03, 1.11], [3.30, 1.055], [3.47, .93], [3.52, .78], [3.49, .77], [3.44, .90], [3.28, 1.01]], 1.075, 1.73, { bevel: .008 });
    m.mat(M.rubber, RUBBER); slabZ(m, [[3.485, .80], [3.515, .80], [3.50, .52], [3.47, .52]], 1.10, 1.71, { bevel: 0 }); slabZ(m, [[-3.20, 1.10], [-3.23, 1.10], [-3.33, .60], [-3.30, .60]], 1.10, 1.71, { bevel: 0 });
  });
  // stowage boxes and fuel cells on the track guards, with lids and latches
  const box = (x0, x1, k, sd) => m.group(() => { m.scale(1, 1, sd).mat(PAINT, g3(k)); slabX(m, boxSide, x0, x1, { bevel: .022, drop: (q, s, i) => q === 's' && (i === 0 || i === 4) }); const n = Math.max(1, Math.round((x0 - x1) / .62)); tiles(m, x1 + .04, x0 - .04, 1.373, 1.12, 1.57, n, 1, { h: .018, gap: .045, b: .013 });
    m.tint(g3(k * .75)); for (let i = 0; i < n; i++) for (const e of [-.15, .15]) { const c = x1 + (x0 - x1) * (i + .5) / n + e; nub(m, c - .022, c + .022, 1.22, 1.335, 1.65, 1.712); } });
  for (const [a, b, k] of [[1.92, .74, 1], [.70, -.56, .94], [-.60, -1.78, 1.04], [-1.82, -2.62, .96]]) box(a, b, k, 1);
  for (const [a, b, k] of [[1.92, .84, .96], [.80, -.32, 1.04], [-.36, -1.50, .98]]) box(a, b, k, -1);
  // exhaust with cooling fins on the left, over the fifth and sixth wheel
  m.group(() => { m.scale(1, 1, -1).mat(PAINT, g3(.85)); slabX(m, [[1.09, 1.10], [1.74, 1.10], [1.80, 1.16], [1.80, 1.30], [1.70, 1.37], [1.09, 1.37]], -1.60, -2.62, { bevel: .02 });
    m.mat(M.metal_bare, BURNT); wall(m, -2.56, -1.66, 1.145, 1.315, 1.80, 8, 1, { h: .05, gap: .055, b: .012 }); tiles(m, -2.54, -1.68, 1.368, 1.14, 1.66, 7, 1, { h: .03, gap: .06, b: .012 }); });
  m.mat(PAINT, g3(.98)); bx(m, -3.12, -2.68, 1.10, 1.30, -1.66, -1.12, nb(.02)); bx(m, -3.12, -2.68, 1.10, 1.30, 1.12, 1.66, nb(.02));

  // engine deck: access lid, radiator louvres, fan grille
  const y1 = deckY(-1.4), y2 = deckY(-2.15), y3 = deckY(-2.85);
  m.mat(PAINT, g3(1.02)); tiles(m, -1.80, -1.02, y1 - .004, -1.0, 1.0, 1, 1, { h: .034, b: .02, gap: 0 }); m.tint(g3(.9));
  for (const z of [-.62, 0, .62]) nub(m, -1.74, -1.08, y1 + .02, y1 + .052, z - .035, z + .035); nub(m, -1.44, -1.38, y1 + .02, y1 + .05, -.94, .94);
  for (const [x, z] of [[-1.25, .32], [-1.6, -.32], [-1.25, -.8]]) m.lathe(x, z, [[.11, y1 + .02], [.09, y1 + .065], [0, y1 + .07]], { seg: 8, hard: true });
  louvres(m, -2.44, -1.90, y2, -.96, .96, 7, { h: .045 }); louvres(m, -3.10, -2.58, y3, -.82, .82, 5, { h: .055, lean: .75 });
  // recognition plate screwed on the fan grille in front of the drums
  m.mat(PAINT, g3(.8)); for (const z of [-.40, .40]) nub(m, -3.02, -2.66, y3 + .03, y3 + .062, z - .02, z + .02); m.save(); m.mat(ACCENT, [1, 1, 1]); tiles(m, -2.985, -2.695, y3 + .062, -.52, .52, 1, 1, { h: .012, gap: 0, b: .005 }); m.restore(); m.mat(M.metal_bare, DARK); for (const x of [-2.95, -2.73]) for (const z of [-.40, .40]) studs(m, [x, y3 + .074, z], [x, y3 + .074, z], 1, [0, 1, 0], .012, .008);
  // bolts and panel gaps of the engine deck, filler caps in front of it
  m.mat(PAINT, g3(1.06)); for (const z of [-.985, .985]) studs(m, [-2.45, y2 + .044, z], [-1.89, y2 + .044, z], 5, [0, 1, 0], .012); for (const z of [-.845, .845]) studs(m, [-3.10, y3 + .053, z], [-2.58, y3 + .053, z], 4, [0, 1, 0], .012); for (const x of [-1.76, -1.06]) studs(m, [x, y1 + .03, -.93], [x, y1 + .03, .93], 9, [0, 1, 0], .012);
  for (const x of [-1.00, -1.84, -2.51]) seam(m, [[x, deckY(x), -1.05], [x, deckY(x), 1.05]], [0, 1, 0], { k: .5 }); for (const e of [-1, 1]) for (const x of [-1.62, -1.24]) hinge(m, [x, y1 + .024, e * 1.005], [x + .13, y1 + .024, e * 1.005], [0, 1, 0], .020, .05);
  // driver: hatch and vision block
  m.mat(PAINT, g3(.95)); prism(m, sym([[1.88, .20], [1.76, .30], [1.36, .30], [1.26, .19]]), 1.38, sym([[1.86, .19], [1.75, .28], [1.37, .28], [1.28, .18]]), 1.435, { bevel: .015 });
  peri(m, 1.97, 1.39, 0, 0, .30, .10, .14); m.mat(M.metal_bare, DARK); grab(m, [1.60, 1.43, -.10], [1.60, 1.43, .10], [0, .05, 0]);
  both(m, () => { // tow hooks front and rear, tail light
    m.mat(M.metal_bare, STEEL); slabZ(m, [[3.18, .99], [3.34, .95], [3.45, .86], [3.41, .77], [3.24, .85]], .55, .65, { bevel: 0 }); slabZ(m, [[-3.20, .92], [-3.36, .90], [-3.38, .80], [-3.14, .74]], .70, .78, { bevel: 0 }); tailLamp(m, -3.12, 1.205, 1.33, .20, .10); m.mat(PAINT, g3(.8)); bar(m, [[-3.12, 1.29, 1.21], [-3.22, 1.29, 1.21], [-3.22, 1.29, 1.45], [-3.12, 1.29, 1.45]], .010, 3);
    m.mat(PAINT, g3(1.04)); tiles(m, -3.10, -2.70, 1.298, 1.14, 1.64, 1, 1, { h: .014, gap: 0, b: .010 }); hinge(m, [-3.04, 1.312, 1.13], [-2.92, 1.312, 1.13], [0, 1, 0], .016, .04); hinge(m, [-2.86, 1.312, 1.13], [-2.74, 1.312, 1.13], [0, 1, 0], .016, .04); studs(m, [-3.06, .93, 1.0], [-3.24, 1.16, 1.0], 4, [-1, .4, 0], .014);
    m.mat(PAINT, g3(1.02)); studs(m, [3.10, 1.092, 1.12], [3.10, 1.092, 1.68], 5, [0, 1, 0], .012); for (const x of [2.55, .1, -2.4]) eye(m, [x, 1.115, 1.70], [1, 0, 0], [0, 1, 0]);
  });
  // self-entrenching blade folded under the nose
  m.mat(M.metal_bare, [.95, .9, .82]); slabZ(m, [[3.31, .82], [3.35, .78], [2.86, .50], [2.80, .55]], -1.0, 1.0, { bevel: 0 }); m.mat(PAINT, g3(.8)); for (const z of [-.7, 0, .7]) slabZ(m, [[3.35, .81], [3.39, .76], [2.92, .49], [2.88, .53]], z - .05, z + .05, { bevel: 0 });
  // unditching log with its straps, external drums on their brackets
  m.mat(M.bark, [1.12, 1.08, 1.0]).cyl([-3.43, .80, -1.42], [-3.42, .82, 1.38], .125, .11, { seg: 12, caps: false }); m.mat(M.wood_new, [.92, .86, .76]); disc(m, [-3.43, .80, -1.42], .124, 'z', -1, 12); disc(m, [-3.42, .82, 1.38], .11, 'z', 1, 12); m.mat(M.metal_bare, STEEL); for (const z of [-.95, .95]) { hoop(m, -3.425, .81, z, .122, .06, 12); nub(m, -3.40, -3.10, .74, .80, z - .03, z + .03); }
  for (const [z, mat, tint] of t90 ? [[-.54, PAINT, g3(.97)], [.54, PAINT, g3(1.06)]] : [[-.54, PAINT, g3(.94)], [.54, M.metal_paint, '#7c6a4d']]) { drum(m, -3.61, 1.23, z, .29, .94, { mat, tint }); m.mat(PAINT, g3(.72)); for (const e of [-.30, .30]) { hoop(m, -3.61, 1.23, z + e, .292, .045); bar(m, [[-3.24, 1.02, z + e], [-3.50, .92, z + e], [-3.78, .96, z + e]], .024); } }
}
// 125 mm 2A46: canvas mantlet cover, sleeve sections, fume extractor, coaxial PKT. Origin = trunnion, muzzle at x = 4.94.
function gun125(m, { cover = '#5b5f45', mrs = false } = {}) {
  m.mat(M.canvas, cover).loft([[-.15, .32, .27], [.22, .32, .27], [.42, .27, .235], [.50, .235, .20], [.64, .165, .16]].map(([x, z, y]) => Model.ring(x, .01, 0, y, z, 10, 3)));
  m.mat(PAINT, g3(.95)); tubeX(m, [[.128, .50], [.124, 1.34], [.142, 1.35], [.142, 1.42], [.120, 1.43], [.117, 2.16], [.150, 2.24], [.150, 2.84], [.114, 2.92], [.110, 3.60], [.127, 3.61], [.127, 3.68], [.106, 3.69], [.101, 4.62], [.088, 4.64], [.088, 4.94], [.0645, 4.94], [.0625, 4.86]], 14); bore(m, 4.87, .063); m.mat(PAINT, g3(.8)); for (const x of [.92, 1.85, 3.25, 4.20]) nub(m, x - .035, x + .035, .10, .137, -.022, .022);
  m.mat(PAINT, g3(.9)); if (mrs) { bx(m, 4.72, 4.86, .075, .135, -.034, .034, nb(.008)); m.mat(M.metal_bare, STEEL); studs(m, [4.75, .135, 0], [4.83, .135, 0], 2, [0, 1, 0], .009, .010); } m.mat(M.metal_bare, GUNMETAL).cyl([.45, .06, .21], [.62, .06, .21], .02, .02, { seg: 5 });
}

// =====================================================================================================================
// T-90A
// =====================================================================================================================
function t90() {
  const hull = new Model(), turret = new Model(), gun = new Model(), roof = new Model(), R = rng(90); t72Hull(hull, true);
  { // Kontakt-5 on the glacis, plates on the front skirts, plain rubber skirts behind
    const m = hull, up = [.36, .93, 0], q = (s0, s1, z0, z1) => [glacis(s0, z0), glacis(s1, z0), glacis(s1, z1), glacis(s0, z1)];
    m.mat(PAINT); bricks(m, q(.55, .97, -1.05, 1.05), 1, 6, { h: .08, gap: .035, b: .02, vary: .07, R, out: up });
    for (const e of [-1, 1]) bricks(m, q(.10, .53, e * .37, e * 1.05), 1, 2, { h: .08, gap: .035, b: .02, vary: .07, R, out: up }); bricks(m, q(.26, .53, -.35, .35), 1, 2, { h: .08, gap: .035, b: .02, out: up });
    both(m, () => {
      m.mat(PAINT, g3(.80)); wall(m, -2.98, 3.0, .70, 1.10, 1.735, 7, 1, { h: .025, gap: .02, b: .008, vary: .07, R }); m.mat(M.metal_bare, STEEL); studs(m, [-2.92, 1.06, 1.76], [2.94, 1.06, 1.76], 28, [0, 0, 1], .014);
      m.mat(PAINT); for (const [a, b] of [[2.82, 2.08], [2.05, 1.31], [1.28, .54]]) { wall(m, b, a, .58, 1.13, 1.76, 1, 1, { h: .11, gap: 0, b: .022, vary: .07, R }); wall(m, b, a, .58, 1.13, 1.868, 1, 1, { h: .014, gap: .12, b: .012 }); }
      m.tint(g3(.8)); for (let i = 0; i < 5; i++) nub(m, .2 - i * .72, .27 - i * .72, .96, 1.125, 1.75, 1.785); flag(m, [[1.44, .76, 1.882], [1.92, .76, 1.882], [1.92, .97, 1.882], [1.44, .97, 1.882]], [0, 0, 1], .006);
      lamp(m, 3.0, 1.23, 1.26, .10); m.mat(PAINT, g3(.75)); for (const z of [1.13, 1.39]) bar(m, [[2.78, 1.10, z], [2.98, 1.36, z], [3.09, 1.33, z], [3.10, 1.10, z]], .016, 3);
    });
    cable(m, [[-3.05, 1.33, 1.30], [-2.6, 1.42, 1.34], [-1.2, 1.415, 1.36], [-.2, 1.415, 1.36], [.55, 1.415, 1.30], [.62, 1.415, 1.18], [.2, 1.415, 1.14]], .022);
  }
  { // turret: welded body
    const m = turret, lo = sym([[1.25, .36], [.80, 1.00], [.15, 1.34], [-.72, 1.34], [-1.10, 1.02], [-1.20, .4]]), hi = sym([[.92, .34], [.50, .86], [.05, 1.10], [-.68, 1.12], [-1.00, .84], [-1.08, .34]]);
    m.mat(PAINT); m.lathe(0, 0, [[1.12, -.02], [1.10, .06]], { seg: 18 }); prism(m, lo, .05, hi, .80, { bevel: .03, skip: [] });
    // Kontakt-5 wedges: leading edge L, roof edge T, foot B, for the right half; three stepped blocks a side
    const L = [[1.90, .38], [1.51, .85], [1.12, 1.32], [.26, 1.60]], T = [[.97, .37], [.69, .71], [.41, 1.05], [.02, 1.20]], B = [[1.36, .40], [1.05, .775], [.74, 1.15], [.16, 1.42]];
    both(m, () => {
      for (let i = 0; i < 3; i++) {
        const st = [0, .03, -.01][i], at = (u, w) => { const f = (A, y, e = 0, s = u) => { const p = [A[i][0] + (A[i + 1][0] - A[i][0]) * s, A[i][1] + (A[i + 1][1] - A[i][1]) * s], l = Math.hypot(...p); return [p[0] * (1 + e / l), y, p[1] * (1 + e / l)]; }; return [f(B, .06), f(L, .27, st, w), f(L, .37, st, w), f(T, .84 + st)]; };
        const a = at(i ? .02 : .01, i ? .10 : .02), b = at(.98, .90), k = [1.05, .90, 1.0][i]; m.mat(PAINT, g3(k)); skin(m, [a, b], { bevel: .026, drop: (q, s, j) => q === 's' && j === 3 });
        bricks(m, [lerp(a[2], a[3], .06), lerp(b[2], b[3], .06), lerp(b[2], b[3], .60), lerp(a[2], a[3], .60)], 1, 1, { h: .035, gap: .06, b: .018, out: [.5, .8, .3] }); bricks(m, [lerp(a[2], a[3], .64), lerp(b[2], b[3], .64), lerp(b[2], b[3], .95), lerp(a[2], a[3], .95)], 1, 1, { h: .03, gap: .06, b: .016, out: [.5, .8, .3] });
      }
      m.mat(PAINT, g3(.50)); prism(m, [[1.32, .38], [.71, 1.12], [.14, 1.38], [-.10, 1.36], [-.10, .90], [.80, .36]], .06, [[.95, .36], [.40, 1.03], [.06, 1.18], [-.10, 1.13], [-.10, .90], [.80, .36]], .79, { bevel: 0 });
      m.mat(PAINT, g3(1.04)); for (let i = 0; i < 3; i++) for (const u of [.16, .50, .84]) { const p = lerp([L[i][0], .37, L[i][1]], [T[i][0], .84, T[i][1]], .965), q = lerp([L[i + 1][0], .37, L[i + 1][1]], [T[i + 1][0], .84, T[i + 1][1]], .965); studs(m, mad(lerp(p, q, u), [.5, .8, .3], .012), lerp(p, q, u), 1, [.5, .8, .3], .016, .02); }
      // Shtora jammer beside the gun
      m.mat(PAINT, g3(.86)); bx(m, 1.50, 1.92, .15, .48, .37, .75, { bevel: .025, skip: ['back'] }); m.mat(PAINT, g3(.6)); m.cyl([1.91, .32, .56], [1.955, .32, .56], .155, .15, { seg: 10, caps: false }); m.mat(M.glass, [2.0, .6, .42]); disc(m, [1.945, .32, .56], .15, 'x', 1, 12); m.mat(PAINT, g3(.98)); tiles(m, 1.53, 1.89, .478, .40, .72, 1, 1, { h: .014, gap: 0, b: .01 }); studs(m, [1.56, .492, .43], [1.86, .492, .43], 3, [0, 1, 0], .011); studs(m, [1.56, .492, .69], [1.86, .492, .69], 3, [0, 1, 0], .011); studs(m, [1.56, .22, .752], [1.86, .22, .752], 3, [0, 0, 1], .013); m.mat(M.rubber, RUBBER); bar(m, [[1.55, .40, .66], [1.40, .52, .70], [1.10, .62, .66]], .014, 3);
      // flat blocks on the side behind the wedge, smoke launchers on a shelf above them
      m.mat(PAINT); bricks(m, [[-.66, .10, 1.37], [.10, .10, 1.36], [.05, .56, 1.24], [-.66, .56, 1.23]], 2, 1, { h: .08, gap: .035, b: .018, vary: .06, R, out: [0, .3, 1] });
      m.mat(PAINT, g3(.72)); prism(m, [[.14, 1.20], [.14, 1.46], [-.42, 1.46], [-.42, 1.20]], .575, [[.14, 1.20], [.14, 1.46], [-.42, 1.46], [-.42, 1.20]], .62, { bevel: 0 });
      for (let i = 0; i < 6; i++) smokeTube(m, -.36 + (i % 3) * .155, i > 2 ? .77 : .665, i > 2 ? 1.22 : 1.28, 42, i > 2 ? 26 : 16, .05, .26);
    });
    // stowage bins round the back, snorkel across them
    m.mat(PAINT, g3(.96)); both(m, () => prism(m, [[-.70, 1.30], [-.70, 1.60], [-1.30, 1.52], [-1.62, 1.22], [-1.36, .98]], .14, [[-.72, 1.18], [-.72, 1.56], [-1.29, 1.48], [-1.58, 1.20], [-1.36, .98]], .60, { bevel: .022, skip: [] }));
    m.mat(PAINT, g3(1.04)); const bin = sym([[-1.10, 1.14], [-1.66, 1.14], [-1.74, .6]]); prism(m, bin, .16, bin.map(p => [p[0] + .04, p[1] * .98]), .60, { bevel: .022, skip: [] });
    m.tint(g3(.9)); tiles(m, -1.60, -1.12, .60, -1.06, 1.06, 1, 3, { h: .02, gap: .05, b: .012 }); for (const z of [-.72, 0, .72]) { latch(m, [-1.70, .52, z], [0, 1, 0], [-1, .05, 0], .10, .035); hinge(m, [-1.13, .61, z - .22], [-1.13, .61, z - .08], [0, 1, 0], .016, .04); hinge(m, [-1.13, .61, z + .08], [-1.13, .61, z + .22], [0, 1, 0], .016, .04); }
    both(m, () => { m.mat(PAINT, g3(1.0)); tiles(m, -1.24, -.76, .598, 1.22, 1.46, 1, 1, { h: .016, gap: 0, b: .012 }); latch(m, [-1.0, .50, 1.555], [0, 1, 0], [0, .1, 1], .10, .035); latch(m, [-.84, .50, 1.575], [0, 1, 0], [0, .1, 1], .10, .035); seam(m, [[-.71, .45, 1.566], [-1.29, .45, 1.486]], [-.14, .08, 1], { k: .62, w: .02 }); { const q = [[-.66, .10, 1.37], [.10, .10, 1.36], [.05, .56, 1.24], [-.66, .56, 1.23]], n = norm([0, .27, 1]); flag(m, [[.06, .22], [.44, .22], [.44, .70], [.06, .70]].map(([u, w]) => quadAt(q, u, w)), n, .087); } });
    for (const e of [-1, 1]) { const S = (x, y) => [x, y, e * (1.60 + (x + .70) * .133 - (y - .14) * .087)], x = e > 0 ? -1.215 : -.775; number(m, '214', S(x, .19), sub(S(x + e, .19), S(x, .19)), [0, 1, -.087 * e], [-.133, .087, e], .20); }
    m.mat(PAINT, g3(.86)).cyl([-1.46, .755, -1.05], [-1.46, .755, .42], .135, .135, { seg: 10 }); m.tint(g3(.95)).cyl([-1.46, .755, .42], [-1.46, .755, .98], .115, .115, { seg: 10 }); m.mat(M.metal_bare, STEEL); for (const z of [-.8, .1, .7]) hoop(m, -1.46, .755, z, z > .4 ? .115 : .135, .05);
    roll(m, [-1.26, .70, -1.33], [-.74, .70, -1.40], .10, { tint: '#83754f', seed: 41, straps: 2, n: 3 }); crate(m, -1.02, .612, 1.35, .40, .17, .20, { tint: '#59603f', yaw: 8 }); m.mat(PAINT, g3(.75)); bar(m, [[-1.0, .61, 1.23], [-1.0, .795, 1.24], [-1.02, .795, 1.46], [-1.02, .61, 1.48]], .012, 3);
    // roof: tiles, sights, hatches
    m.mat(PAINT); tiles(m, .28, .84, .80, -.33, .33, 1, 2, { h: .05, gap: .035, b: .016, vary: .06, R }); tiles(m, .20, .52, .80, .36, .80, 1, 2, { h: .05, gap: .035, b: .016, vary: .06, R }); tiles(m, -.62, -.08, .80, -1.06, -.86, 2, 1, { h: .04, gap: .035, b: .014, vary: .06, R });
    m.tint(g3(.94)); bx(m, .20, .62, .79, 1.03, -.52, -.28, nb(.02)); bx(m, .12, .52, .79, 1.07, -.92, -.56, nb(.02)); m.mat(M.glass, GLASS).face([[.624, .85, -.31], [.624, .85, -.49], [.624, .99, -.49], [.624, .99, -.31]]); disc(m, [.524, .93, -.74], .11, 'x', 1, 9); m.mat(PAINT, g3(.8)); nub(m, .48, .68, 1.04, 1.075, -.94, -.54);
    hatch(m, -.20, .80, -.50, .29, { hinge: 160, tint: g3(.97) }); for (const a of [-50, 10]) peri(m, -.20 + Math.cos(a * RAD) * .41, .80, -.50 + Math.sin(a * RAD) * .41, a, .15, .08, .10);
    m.mat(PAINT, g3(.93)).lathe(-.20, .46, [[.48, .78], [.45, .93], [.36, .945]], { seg: 14, hard: true }); hatch(m, -.24, .92, .46, .28, { hinge: 180, h: .03 }); for (const a of [-100, -50, 0, 50, 100, 180]) peri(m, -.20 + Math.cos(a * RAD) * .42, .87, .46 + Math.sin(a * RAD) * .42, a, .15, .10, .10);
    // wind sensor, antennas, vent
    m.mat(PAINT, g3(.8)).cyl([-.92, .78, .12], [-.92, 1.20, .12], .024, .018, { seg: 5, caps: false }); m.cyl([-.92, 1.18, .12], [-.92, 1.30, .12], .038, .03, { seg: 6 }); m.lathe(-.74, -.02, [[.15, .79], [.14, .85], [0, .87]], { seg: 9, hard: true });
    whip(m, -.92, .80, -.62, 2.0, [-.25, -.05]); whip(m, -.92, .80, .66, 1.7, [-.18, .05]);
    seam(m, [[.88, .80, -.33], [.47, .80, -.83], [.04, .80, -1.06], [-.67, .80, -1.08], [-.97, .80, -.81], [-1.04, .80, -.33], [-1.04, .80, .33], [-.97, .80, .81], [-.67, .80, 1.08], [.04, .80, 1.06], [.47, .80, .83], [.88, .80, .33]], [0, 1, 0], { k: 1.18, w: .022, h: .005 }); seam(m, [[-.66, .80, -1.05], [-.66, .80, 1.05]], [0, 1, 0], { k: 1.14, w: .02, h: .005 }); m.mat(PAINT, g3(.9)); for (const [x, z] of [[-.86, .40], [-.86, -.36], [.06, -.10]]) { m.group(() => { m.move(x, 0, z); m.lathe(0, 0, [[.085, .79], [.075, .825], [0, .832]], { seg: 9, hard: true }); }); }
    m.mat(PAINT, g3(1.03)); tiles(m, .23, .59, 1.028, -.50, -.30, 1, 1, { h: .012, gap: 0, b: .010 }); tiles(m, .15, .46, 1.068, -.89, -.59, 1, 1, { h: .012, gap: 0, b: .010 }); for (const [x0, x1, y, z] of [[.26, .56, 1.04, -.48], [.26, .56, 1.04, -.32], [.18, .43, 1.08, -.87], [.18, .43, 1.08, -.61]]) studs(m, [x0, y, z], [x1, y, z], 3, [0, 1, 0], .010, .010); bricks(m, [[.16, .84, -.921], [.48, .84, -.921], [.48, 1.03, -.921], [.16, 1.03, -.921]], 1, 1, { h: .012, gap: 0, b: .01, out: [0, 0, -1] });
    m.mat(PAINT, g3(.7)); both(m, () => { grab(m, [-.15, .80, .98], [-.55, .80, .99], [0, .07, 0]); grab(m, [-1.72, .30, .25], [-1.72, .30, .75], [-.06, 0, 0]); });
  }
  { // commander's ring with the sight and the remote 12.7 mm machine gun: turns by itself
    const m = roof; m.mat(PAINT, g3(.84)).lathe(0, 0, [[.475, -.05], [.475, -.015], [.43, .012], [.36, .012]], { seg: 14, hard: true });
    m.mat(PAINT, g3(.92)); bx(m, .30, .54, -.03, .23, -.28, 0, nb(.02)); m.mat(M.glass, GLASS).face([[.544, .05, -.03], [.544, .05, -.25], [.544, .19, -.25], [.544, .19, -.03]]); m.mat(PAINT, g3(.8)); nub(m, .48, .60, .22, .25, -.30, .02);
    m.move(.20, .235, .27).mat(PAINT, g3(.75)); bx(m, -.24, .12, -.28, -.07, -.12, .06, { bevel: .015 }); machineGun(m, 'nsv'); m.mat(M.metal_paint, '#646a4a'); bx(m, -.28, .06, -.16, .09, .08, .26, { bevel: .018 });
  }
  gun125(gun, { mrs: true });
  return {
    parts: { hull, turret, gun, roof }, mounts: { turret: [.15, 1.40, 0], gun: [1.02, .26, 0], roof: [-.20, .945, .46] }, parents: { gun: 'turret', roof: 'turret' },
    muzzles: { main: { part: 'gun', at: [4.96, 0, 0] }, coax: { part: 'gun', at: [.63, .06, .21] }, roof: { part: 'roof', at: [1.36, .245, .27] } },
    exhaust: [[-2.10, 1.24, -1.86]], smokes: [-1, 1].flatMap(e => [0, 1, 2].map(i => ({ part: 'turret', at: [-.17 + i * .155, .80, e * 1.46], yaw: -e * (36 + i * 6) }))),
    seats: [[-1.35, 1.44, .92, -90], [-1.35, 1.44, -.92, 90], [-2.15, 1.42, 1.0, -90], [-2.15, 1.42, -1.0, 90]], crewed: [], dims: { l: 6.86, w: 3.78, h: 2.23, clear: .47 },
  };
}

// =====================================================================================================================
// T-72 of the rebels: cast turret, bare skirts, welded slat screen, everything the crew owns tied on
// =====================================================================================================================
// Smooth closed curve through [angle in degrees, radius] pairs for the right half (0 = front, 180 = rear).
function polar(tab) { return a => { a = Math.abs(((a + 540) % 360) - 180); let i = 0; while (i < tab.length - 2 && a > tab[i + 1][0]) i++; const [a0, r0] = tab[i], [a1, r1] = tab[i + 1], u = Math.max(0, Math.min(1, (a - a0) / (a1 - a0))); return r0 + (r1 - r0) * u * u * (3 - 2 * u); }; }
// Cast turret shell: levels = [scale of the plan curve, height]. The texture is laid over it from the top like a cloth, so the paint does not swirl.
function castDome(m, tab, levels, { seg = 20, shift = -.10, top = .8 } = {}) {
  const f = polar(tab), P = levels.map(([k, y]) => { const c = shift * (y / top) ** 2; return Array.from({ length: seg }, (_, i) => { const g = (i + .5) / seg * 2 * Math.PI, r = f(g / RAD) * k; return [c + Math.cos(g) * r, y, Math.sin(g) * r]; }); }), n = P.length;
  const run = []; { let L = levels[n - 1][0] * 1.25; run[n - 1] = L; for (let i = n - 2; i >= 0; i--) run[i] = L += Math.hypot((levels[i][0] - levels[i + 1][0]) * 1.25, levels[i][1] - levels[i + 1][1]); }
  const N = (i, k) => { const u = sub(P[i][(k + 1) % seg], P[i][(k + seg - 1) % seg]), w = sub(P[Math.min(n - 1, i + 1)][k], P[Math.max(0, i - 1)][k]); return norm(cross(w, u)); }, T = (i, k) => { const g = (k + .5) / seg * 2 * Math.PI; return [Math.cos(g) * run[i], Math.sin(g) * run[i]]; };
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const j = (k + 1) % seg; quadO(m, [P[i][k], P[i][j], P[i + 1][j], P[i + 1][k]], [N(i, k), N(i, j), N(i + 1, j), N(i + 1, k)], [T(i, k), T(i, j), T(i + 1, j), T(i + 1, k)]); }
  m.face(P[n - 1].slice().reverse());
}
function t72() {
  const hull = new Model(), turret = new Model(), gun = new Model(), roof = new Model(), R = rng(72); t72Hull(hull, false);
  {
    const m = hull, up = [.36, .93, 0];
    // splash board, spare track links and sandbags on the bare glacis
    m.mat(PAINT, g3(.9)); for (const e of [-1, 1]) skin(m, [0, .03].map(d => [glacis(.30 + d, 0), glacis(.30 + d, 0, .12), glacis(.52 + d, e * .98, .12), glacis(.52 + d, e * .98)]), { bevel: 0 });
    m.mat(M.metal_rust, rust(.86)); bricks(m, [glacis(.60, -.95), glacis(.60, .22), glacis(.90, .22), glacis(.90, -.95)], 7, 1, { h: .07, gap: .03, b: .02, vary: .1, R, out: up });
    for (let i = 0; i < 4; i++) m.group(() => { const p = glacis(.72, .42 + (i % 3) * .21 + (i > 2 ? .14 : 0), i > 2 ? .13 : 0); m.move(...p).rotZ(-21); bag(m, 0, 0, 0, .52, .17, .26, { mat: M.burlap, tint: ['#a8966c', '#9a8960', '#b09f78', '#a49268'][i], yaw: (R() - .5) * 16, seed: 20 + i, seg: 7 }); });
    // right side: three of four spring-loaded gill plates left, one swung out
    m.mat(PAINT); for (const [x, a, k] of [[2.55, 4, 1.05], [1.45, 26, .93], [-.75, 3, .98]]) m.group(() => { m.move(x, 0, 1.735).rotY(-a); m.tint(g3(k)); bx(m, -.78, 0, .62, 1.12, 0, .035, { bevel: .012, skip: ['left'] }); if (x > 2) flag(m, [[-.57, .76, .035], [-.23, .76, .035], [-.23, .98, .035], [-.57, .98, .035]], [0, 0, 1], .006); m.tint(g3(k * .8)); nub(m, -.66, -.60, .62, 1.12, .03, .055); nub(m, -.20, -.14, .62, 1.12, .03, .055); nub(m, -.02, .06, .70, 1.04, -.02, .06); });
    // left side: what is left of the rubber skirt, and a sheet of steel welded over the gap
    m.group(() => { m.scale(1, 1, -1).tex(1, [2.35, 1.55]).mat(M.rubber, [1.45, 1.38, 1.18]); for (const [x0, x1, y0, y2] of [[-2.96, -2.14, .74, .70], [-2.10, -1.30, .70, .86], [1.32, 2.12, .72, .68], [2.16, 2.96, .66, .74]]) bricks(m, [[x0, y0, 1.735], [x1, y2, 1.735], [x1, 1.10, 1.735], [x0, 1.10, 1.735]], 1, 1, { h: .025, gap: 0, b: .008 });
      m.mat(M.metal_rust, rust(1.01)); bricks(m, [[-.55, .64, 1.74], [.92, .60, 1.74], [.94, 1.12, 1.74], [-.56, 1.14, 1.74]], 1, 1, { h: .03, gap: 0, b: .008 }); m.tint([.8, .74, .7]); for (const x of [-.4, .2, .75]) nub(m, x, x + .06, .66, 1.12, 1.765, 1.795); flag(m, [[-.31, .78, 1.77], [.17, .77, 1.77], [.17, .99, 1.77], [-.31, 1.0, 1.77]], [0, 0, 1], .006); });
    both(m, () => { m.mat(PAINT, g3(.8)); for (let i = 0; i < 6; i++) nub(m, 2.2 - i * .95, 2.27 - i * .95, 1.0, 1.12, 1.73, 1.765); });
    lamp(m, 3.0, 1.23, -1.26, .10); m.mat(PAINT, g3(.8)); for (const e of [-1, 1]) bar(m, [[2.80, 1.10, e * 1.26 - .14], [3.06, 1.36, e * 1.26 - .14], [3.06, 1.36, e * 1.26 + .14], [2.80, 1.10, e * 1.26 + .14]], .018, 4);
    // crew belongings on the track guards and the engine deck
    roll(m, [-.35, 1.49, 1.42], [-1.62, 1.49, 1.40], .13, { tint: '#6a6547', seed: 4 }); jerry(m, -2.05, 1.39, 1.40, { tint: '#6d6a45', lie: 0, yaw: 4 }); jerry(m, -2.42, 1.39, 1.41, { tint: '#7a5a3a', yaw: -5 });
    crate(m, .35, 1.39, -1.38, .62, .26, .36, { tint: '#8d8574', mat: M.wood_new, yaw: 4 }); bag(m, 1.35, 1.385, -1.36, .66, .24, .40, { tint: '#77704f', yaw: 8, seed: 6 }); roll(m, [-1.98, 1.50, -.86], [-2.02, 1.50, .52], .12, { tint: '#6b4a3c', seed: 9 });
    cable(m, [[3.36, .92, .60], [3.0, 1.16, .92], [2.3, 1.33, 1.02], [1.9, 1.43, .98], [1.2, 1.43, 1.04]], .022);
  }
  {
    const m = turret; m.mat(PAINT); m.lathe(0, 0, [[1.10, -.02], [1.08, .05]], { seg: 18 });
    castDome(m, [[0, 1.30], [18, 1.37], [36, 1.44], [58, 1.37], [90, 1.22], [125, 1.20], [155, 1.22], [180, 1.20]], [[.93, .02], [.985, .10], [1.0, .20], [.98, .36], [.92, .51], [.81, .64], [.65, .735], [.44, .785]]);
    // cast collar round the gun, searchlight, sights
    m.mat(PAINT, g3(.9)); prism(m, sym([[1.52, .26], [1.10, .46]]), .04, sym([[1.36, .24], [.90, .40]]), .60, { bevel: .03, skip: [] });
    m.group(() => { m.move(1.30, .50, .60); m.mat(PAINT, g3(.82)).cyl([-.16, 0, 0], [.10, 0, 0], .14, .19, { seg: 10 }); m.mat(M.metal_bare, [1.1, 1.1, 1.1]).cyl([.10, 0, 0], [.12, 0, 0], .19, .165, { seg: 10, caps: false }); m.mat(M.glass, [1.5, .95, .9]); disc(m, [.115, 0, 0], .168, 'x', 1, 10); m.mat(PAINT, g3(.7)); nub(m, -.10, .04, -.26, -.12, -.04, .04); });
    m.mat(PAINT, g3(.95)); bx(m, .28, .72, .64, .94, -.62, -.34, nb(.025)); m.mat(M.glass, GLASS).face([[.724, .76, -.38], [.724, .76, -.58], [.724, .90, -.58], [.724, .90, -.38]]); m.mat(PAINT, g3(.88)); bx(m, .22, .46, .62, .86, -.86, -.66, nb(.02));
    // gunner's hatch, foot of the commander's cupola
    hatch(m, -.10, .775, -.46, .29, { hinge: 0, tint: g3(.98) }); peri(m, .24, .76, -.16, 0, .16, .10); m.mat(PAINT, g3(.90)).lathe(-.14, .46, [[.50, .66], [.485, .80]], { seg: 14, hard: true });
    // smoke launchers in a fan on the cheeks: five right, six left, some empty clamps
    m.mat(PAINT); for (let i = 0; i < 5; i++) smokeTube(m, 1.02 - i * .09, .52 + i * .012, .80 + i * .085, 22 + i * 7, 32, .047, .25); for (let i = 0; i < 6; i++) if (i !== 3) smokeTube(m, 1.06 - i * .09, .50 + i * .012, -.74 - i * .085, -16 - i * 7, 32, .047, .25);
    // bricks of somebody else's reactive armour on the left cheek
    m.mat(PAINT); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const a = -(62 + i * 14) * RAD, r = 1.31 - j * .05, y = .10 + j * .20, c = [Math.cos(a), Math.sin(a)], t = [-c[1], c[0]], P = (d, yy, e = 0) => [c[0] * (r + e) + t[0] * d, yy, c[1] * (r + e) + t[1] * d]; if (i === 2 && j === 1) continue; m.tint(g3(.86 + R() * .26)); bricks(m, [P(-.145, y), P(.145, y), P(.145, y + .18, -.05), P(-.145, y + .18, -.05)], 1, 1, { h: .10, gap: 0, b: .018, out: [c[0], 0, c[1]] }); }
    // basket welded from rebar and flat bar round the back
    const ring = [[.10, 1.52], [-.62, 1.60], [-1.30, 1.30], [-1.72, .62], [-1.72, -.62], [-1.30, -1.30], [-.62, -1.60], [.10, -1.52]]; m.mat(M.metal_rust, rust(.84));
    for (const y of [.10, .24, .38, .52, .66]) for (let i = 0; i < ring.length - 1; i++) { const a = ring[i], b = ring[i + 1], f = s => { const p = [[a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + .055, b[1]], [a[0], y + .055, a[1]]]; m.face(s ? p : p.slice().reverse()); }; f(0); f(1); }
    m.tint([.8, .7, .62]); for (const p of ring) bar(m, [[p[0], .02, p[1]], [p[0], .76, p[1]]], .022, 4); for (const p of [ring[1], ring[2], ring[5], ring[6]]) bar(m, [[p[0], .10, p[1]], [p[0] * .72, .14, p[1] * .72]], .02, 3); for (const e of [-1, 1]) bar(m, [[-1.72, .10, e * .62], [-1.05, .14, e * .5]], .02, 3);
    m.mat(M.metal_rust, rust(.65)).face([[-1.70, .11, .62], [-1.70, .11, -.62], [-.62, .11, -1.56], [-.62, .11, 1.56]].reverse());
    // recognition boards wired to the basket, in the colour of the side
    for (const e of [-1, 1]) { const S = (x, y) => [x, y, e * (1.535 - (x - .10) * .111)]; m.save(); m.mat(ACCENT, [1, 1, 1]); bricks(m, [S(-.55, .30), S(-.03, .30), S(-.03, .55), S(-.55, .55)], 1, 1, { h: .014, gap: 0, b: .005, out: [0, 0, e] }); m.restore(); m.mat(M.wood_new, [.8, .72, .62]); m.face(e > 0 ? [S(-.55, .30), S(-.55, .55), S(-.03, .55), S(-.03, .30)] : [S(-.55, .30), S(-.03, .30), S(-.03, .55), S(-.55, .55)]); m.mat(M.metal_bare, DARK); for (const x of [-.51, -.07]) for (const y of [.34, .51]) studs(m, mad(S(x, y), [0, 0, e], .014), mad(S(x, y), [0, 0, e], .014), 1, [0, 0, e], .011, .008); }
    // snorkel left, stowage in the basket
    m.mat(PAINT, g3(.9)).cyl([-.30, .60, -1.34], [-1.18, .44, -1.16], .12, .12, { seg: 9 }); m.mat(PAINT, g3(.97)); bx(m, -1.42, -1.04, .10, .56, .18, .86, nb(.025)); m.tint(g3(.86)); nub(m, -1.40, -1.06, .555, .58, .22, .82);
    roll(m, [-1.52, .36, -.55], [-1.48, .36, .22], .15, { tint: '#5d6a6c', seed: 5 }); bag(m, -1.28, .30, -.50, .40, .34, .54, { tint: '#7b7350', yaw: 12, seed: 7 }); bag(m, -.78, .12, 1.36, .54, .36, .32, { tint: '#6c6a4c', yaw: 10, seed: 8 }); jerry(m, -1.22, .12, 1.10, { tint: '#74603c', yaw: 40 }); crate(m, -1.02, .12, -1.02, .44, .30, .26, { tint: '#5a5f43', yaw: 48 });
    whip(m, -.86, .62, .34, 2.1, [-.3, .08]);
  }
  { // cupola: turns by itself with vision blocks, open hatch, commander and NSVT
    const m = roof; m.mat(PAINT, g3(.94)).lathe(0, 0, [[.485, 0], [.465, .07], [.39, .09]], { seg: 14, hard: true }); openHatch(m, 0, .075, 0, .31, { h: .03, hinge: 180, tint: g3(.97) }); for (const a of [-105, -52, 52, 105]) peri(m, Math.cos(a * RAD) * .42, .01, Math.sin(a * RAD) * .42, a, .15, .10, .10);
    m.mat(PAINT, g3(.72)); for (const z of [-.10, .10]) bar(m, [[.40, .07, z * 1.3], [.52, .37, z * .8]], .028); m.move(.54, .42, 0).rotZ(5); nub(m, -.20, .10, -.10, -.05, -.09, .09); machineGun(m, 'nsv'); m.mat(M.metal_paint, '#646a4a'); bx(m, -.26, .06, -.14, .10, .08, .26, { bevel: .015 }); m.mat(M.metal_bare, DARK); bar(m, [[-.50, .02, -.06], [-.64, .0, -.12], [-.64, .0, .12], [-.50, .02, .06]], .016);
  }
  gun125(gun, { cover: '#6d6544' });
  return {
    parts: { hull, turret, gun, roof }, mounts: { turret: [.15, 1.40, 0], gun: [1.02, .26, 0], roof: [-.14, .80, .46] }, parents: { gun: 'turret', roof: 'turret' },
    muzzles: { main: { part: 'gun', at: [4.96, 0, 0] }, coax: { part: 'gun', at: [.63, .06, .21] }, roof: { part: 'roof', at: [1.69, .53, 0] } },
    exhaust: [[-2.10, 1.24, -1.86]], smokes: [{ part: 'turret', at: [.95, .66, .98], yaw: -36 }, { part: 'turret', at: [1.05, .66, .85], yaw: -24 }, { part: 'turret', at: [.95, .66, -.98], yaw: 36 }, { part: 'turret', at: [1.05, .66, -.85], yaw: 24 }],
    seats: [[-1.40, 1.44, .80, -90], [-1.40, 1.44, -.80, 90], [-2.45, 1.42, .95, -90], [-2.75, 1.42, 0, 180]], crewed: [{ part: 'roof', at: [0, .02, 0] }], dims: { l: 6.67, w: 3.59, h: 2.19, clear: .47 },
  };
}

// =====================================================================================================================
// BMP-3
// =====================================================================================================================
// Hull loop at x from its right half [[z, y], ...] listed bottom to top.
const loopX = (x, half) => [...half.map(p => [x, p[1], p[0]]), ...half.slice().reverse().map(p => [x, p[1], -p[0]])];
const BMP_GEAR = { z: 1.38, w: .38, t: .055, r: .305, ww: .86, xs: [2.02, 1.21, .40, -.41, -1.22, -2.03], idler: [2.84, .665, .245], sprocket: [-2.86, .645, .27], teeth: 11, rollers: [[-1.62, .825, .085], [0, .83, .085], [1.62, .825, .085]], sag: .03, showRollers: true, hub: .34 };
function bmp3() {
  const hull = new Model(), turret = new Model(), gun = new Model(), R = rng(3);
  {
    const m = hull; trackedGear(m, BMP_GEAR);
    // lower hull between the tracks, upper hull with boat-shaped bow
    m.mat(PAINT, g3(.9)).extrude([[-3.30, .46], [2.55, .46], [3.36, .96], [3.36, 1.05], [-3.42, 1.05], [-3.42, .70]], -1.13, 1.13, { bevel: .03 });
    m.mat(PAINT); skin(m, [loopX(-3.50, [[1.40, 1.00], [1.50, 1.40], [1.22, 1.62]]), loopX(-3.36, [[1.53, .97], [1.575, 1.42], [1.27, 1.74]]), loopX(1.50, [[1.53, .97], [1.575, 1.42], [1.27, 1.74]]), loopX(2.52, [[1.50, .97], [1.54, 1.26], [1.24, 1.42]]), loopX(3.44, [[.94, .97], [1.00, 1.08], [.97, 1.15]])], { bevel: .03 });
    // trim vane folded on the bow, with ribs and hinges
    const bow = (s, z, h = 0) => [2.52 + .92 * s + h * .28, 1.42 - .27 * s + h * .96, z], up = [.3, .95, 0];
    m.mat(PAINT, g3(1.05)); bricks(m, [bow(.10, -1.04), bow(.92, -.92), bow(.92, .92), bow(.10, 1.04)], 1, 1, { h: .05, gap: 0, b: .018, out: up }); m.tint(g3(.86)); bricks(m, [bow(.18, -.98, .05), bow(.86, -.88, .05), bow(.86, .88, .05), bow(.18, .98, .05)], 1, 5, { h: .018, gap: .10, b: .012, out: up });
    both(m, () => {
      // bow machine gun ball, headlight, tow hook, entrenching blade
      m.mat(PAINT, g3(.85)).sphere(2.86, 1.21, 1.25, .13, { seg: 8, rings: 4 }); m.mat(M.metal_bare, GUNMETAL).cyl([2.92, 1.22, 1.25], [3.30, 1.235, 1.25], .022, .018, { seg: 5 });
      lamp(m, 2.62, 1.50, 1.08, .095); m.mat(PAINT, g3(.75)); bar(m, [[2.46, 1.44, .95], [2.66, 1.62, .95], [2.66, 1.62, 1.21], [2.46, 1.42, 1.21]], .018);
      m.mat(M.metal_bare, STEEL); slabZ(m, [[3.34, .98], [3.46, .96], [3.52, .88], [3.46, .82], [3.34, .88]], .60, .69, { bevel: 0 });
      // hull side: skirt strips under the sponson, firing ports, tools, handrail
      m.mat(PAINT, g3(.80)); for (let i = 0; i < 7; i++) { const x0 = -3.20 + i * .84, d = R() * .05; bricks(m, [[x0, .80 + d, 1.555], [x0 + .80, .80, 1.555], [x0 + .80, 1.0, 1.555], [x0, 1.0, 1.555]], 1, 1, { h: .025, gap: 0, b: .008 }); }
      m.mat(PAINT, g3(.94)); wall(m, -3.30, 1.44, 1.02, 1.36, 1.545, 4, 1, { h: .022, gap: .05, b: .012, vary: .05, R }); m.mat(PAINT, g3(1.02)); for (let i = 0; i < 4; i++) { const a = -3.24 + i * 1.185, b = a + 1.065; studs(m, [a, 1.05, 1.568], [b, 1.05, 1.568], 6, [0, 0, 1], .012); studs(m, [a, 1.33, 1.568], [b, 1.33, 1.568], 6, [0, 0, 1], .012); }
      // shoulder: weld line, lashing eyes, welded strip that carries the passage covers
      const sh = (x, t, h = 0) => [x, 1.42 + .32 * t + h * .69, 1.575 - .305 * t + h * .72], su = [0, .69, .72]; seam(m, [sh(-3.34, .06), sh(1.48, .06)], su, { k: 1.16, w: .02, h: .006 }); seam(m, [sh(-3.34, .93), sh(1.0, .93)], su, { k: .5 }); for (const x of [-.55, -1.55]) seam(m, [sh(x, .08), sh(x, .92)], su, { k: .5 });
      for (const x of [-3.10, -2.30, -.35, .62]) eye(m, sh(x, .30), [1, 0, 0], su);
      for (const x of [.15, -1.05, -1.95]) { m.mat(PAINT, g3(.84)); axle(m, x, 1.27, 1.567, 'none', () => { m.lathe(0, 0, [[.155, 0], [.145, .014], [.115, .014], [.095, .045], [.05, .06], [0, .06]], { seg: 12, hard: true }); studRing(m, .131, .013, 6, .010, .012); }); m.mat(M.metal_bare, PIT); disc(m, [x, 1.27, 1.630], .035, 'z', 1, 6); peri(m, x + .02, 1.60, 1.38, -90, .17, .10, .10); }
      m.mat(PAINT, g3(.7)); bar(m, [[1.30, 1.44, 1.56], [1.30, 1.50, 1.60], [.55, 1.50, 1.60], [.55, 1.44, 1.56]], .016); bar(m, [[-2.25, 1.44, 1.56], [-2.25, 1.50, 1.60], [-3.05, 1.50, 1.60], [-3.05, 1.44, 1.56]], .016);
      m.mat(M.rubber, RUBBER); slabZ(m, [[-3.40, 1.0], [-3.43, 1.0], [-3.52, .56], [-3.49, .56]], 1.18, 1.58, { bevel: 0 }); slabZ(m, [[3.02, 1.0], [3.05, 1.0], [3.20, .66], [3.17, .66]], 1.18, 1.56, { bevel: 0 });
      // bow gunner's hatch with vision blocks
      m.mat(PAINT, g3(.96)); prism(m, [[1.62, .62], [1.62, 1.12], [1.02, 1.12], [1.02, .62]], 1.72, [[1.59, .65], [1.59, 1.09], [1.05, 1.09], [1.05, .65]], 1.785, { bevel: .014 }); peri(m, 1.74, 1.70, .87, 8, .30, .13, .13); m.mat(M.metal_bare, DARK); grab(m, [1.32, 1.785, .80], [1.32, 1.785, .96], [0, .05, 0]); m.mat(PAINT, g3(.84)); hinge(m, [1.01, 1.752, .68], [1.01, 1.752, .82], [0, 1, 0], .022, .08); hinge(m, [1.01, 1.752, .92], [1.01, 1.752, 1.06], [0, 1, 0], .022, .08); m.mat(PAINT, g3(1.0)); studs(m, [1.10, 1.785, .69], [1.54, 1.785, .69], 5, [0, 1, 0], .011); studs(m, [1.10, 1.785, 1.05], [1.54, 1.785, 1.05], 5, [0, 1, 0], .011);
      // long covers over the rear passage, troop hatch behind the turret
      m.mat(PAINT, g3(1.0)); tiles(m, -2.02, -1.12, 1.735, .10, 1.10, 1, 1, { h: .04, gap: 0, b: .02 }); tiles(m, -3.30, -2.12, 1.735, .58, 1.20, 1, 1, { h: .055, gap: 0, b: .022 }); m.tint(g3(.82)); for (const [x, y, z] of [[-1.92, 1.758, 1.12], [-1.36, 1.758, 1.12], [-2.42, 1.77, 1.215], [-3.10, 1.77, 1.215]]) hinge(m, [x, y, z], [x + .15, y, z], [0, 1, 0], .024, .07); m.mat(PAINT, g3(1.02)); studs(m, [-1.96, 1.775, .15], [-1.18, 1.775, .15], 8, [0, 1, 0], .012); studs(m, [-3.24, 1.79, .64], [-2.18, 1.79, .64], 9, [0, 1, 0], .012); for (const [x, z] of [[-1.70, .17], [-1.40, .17]]) latch(m, [x, 1.777, z], [0, 0, 1], [0, 1, 0], .09); for (const x of [-2.95, -2.45]) latch(m, [x, 1.792, .67], [0, 0, 1], [0, 1, 0], .09); peri(m, -1.0, 1.73, .92, 0, .17, .10); peri(m, -2.06, 1.73, .92, 180, .17, .09);
      flag(m, [[-1.79, 1.775, .125], [-1.50, 1.775, .125], [-1.50, 1.775, .56], [-1.79, 1.775, .56]], [0, 1, 0]); flag(m, [[.60, 1.085, 1.567], [1.14, 1.085, 1.567], [1.14, 1.295, 1.567], [.60, 1.295, 1.567]], [0, 0, 1]);
      m.mat(M.metal_bare, DARK); grab(m, [-1.62, 1.775, .22], [-1.42, 1.775, .22], [0, .05, 0]); grab(m, [-2.80, 1.79, .70], [-2.60, 1.79, .70], [0, .05, 0]);
      // stern: door, water jet, tail light, steps
      m.group(() => { m.mat(PAINT, g3(.95)); bricks(m, [[-3.46, .78, .04], [-3.46, .78, .74], [-3.505, 1.56, .74], [-3.505, 1.56, .04]], 1, 1, { h: .045, gap: .03, b: .016, out: [-1, 0, 0] }); });
      m.mat(PAINT, g3(.85)).cyl([-3.38, .74, .95], [-3.50, .74, .95], .20, .18, { seg: 10 }); m.mat(PAINT, g3(.98)); m.group(() => { m.move(-3.495, .74, .95).rotZ(90); m.lathe(0, 0, [[.225, -.03], [.225, .012], [.17, .03], [0, .036]], { seg: 14, hard: true }); studRing(m, .197, .02, 8, .012, .014); }); tailLamp(m, -3.50, 1.44, 1.02, .20, .09); m.mat(PAINT, g3(.8)); bar(m, [[-3.46, 1.52, .90], [-3.60, 1.52, .90], [-3.60, 1.52, 1.14], [-3.46, 1.52, 1.14]], .010, 3);
      m.mat(PAINT, g3(1.0)); studs(m, [-3.522, .84, .09], [-3.55, 1.50, .09], 6, [-1, 0, 0], .012); studs(m, [-3.522, .84, .69], [-3.55, 1.50, .69], 6, [-1, 0, 0], .012); m.mat(PAINT, g3(.82)); for (const y of [.94, 1.36]) hinge(m, [-3.525 - .05 * (y - .8), y, .77], [-3.525 - .05 * (y - .7), y + .12, .77], [-1, 0, 0], .024, .07); m.mat(M.metal_bare, DARK); grab(m, [-3.53, 1.18, .12], [-3.54, 1.18, .30], [-.055, 0, 0]); eye(m, [-3.50, 1.0, 1.36], [0, 0, 1], [-1, 0, 0], .09); peri(m, -3.40, 1.70, .40, 180, .17, .08, .10);
    });
    // self-entrenching blade, driver's hatch with three vision blocks
    m.mat(M.metal_bare, [.95, .9, .82]); slabZ(m, [[3.30, .86], [3.34, .82], [2.72, .47], [2.66, .52]], -1.05, 1.05, { bevel: 0 });
    m.mat(PAINT, g3(.97)); hatch(m, 1.62, 1.735, 0, .30, { hinge: 180, seg: 14 }); for (const a of [-34, 0, 34]) peri(m, 1.62 + Math.cos(a * RAD) * .46, 1.68, Math.sin(a * RAD) * .46, a, .20, .16, .13);
    // engine deck between the passage covers, side intake, exhaust on the left rear
    louvres(m, -3.26, -2.16, 1.738, -.50, .50, 11, { h: .05 }); m.mat(PAINT, g3(.8)); nub(m, -2.74, -2.68, 1.74, 1.80, -.50, .50); m.mat(PAINT, g3(1.04)); for (const z of [-.523, .523]) studs(m, [-3.27, 1.787, z], [-2.14, 1.787, z], 9, [0, 1, 0], .012); seam(m, [[-2.10, 1.74, -1.10], [-2.10, 1.74, 1.10]], [0, 1, 0], { k: .5 }); seam(m, [[-1.06, 1.74, -1.18], [-1.06, 1.74, 1.18]], [0, 1, 0], { k: .5 }); for (const z of [-.05, .05]) seam(m, [[-2.08, 1.74, z], [-1.08, 1.74, z]], [0, 1, 0], { k: .5 }); for (const [x, z] of [[-1.60, 0], [.62, 1.02], [.62, -1.02]]) { m.mat(PAINT, g3(.9)); m.group(() => { m.move(x, 0, z); m.lathe(0, 0, [[.095, 1.735], [.085, 1.775], [0, 1.785]], { seg: 10, hard: true }); studRing(m, .06, 1.778, 5, .010, .010); }); }
    m.group(() => { m.scale(1, 1, -1).mat(PAINT, g3(.85)); slabX(m, [[1.50, 1.40], [1.66, 1.38], [1.68, 1.56], [1.52, 1.70], [1.30, 1.72]], -2.35, -3.18, { bevel: .018 }); m.mat(M.metal_bare, BURNT); wall(m, -3.12, -2.41, 1.41, 1.54, 1.67, 7, 1, { h: .035, gap: .05, b: .01 }); });
    // tools and tow cable
    cable(m, [[3.44, .93, .66], [3.10, 1.18, 1.06], [2.55, 1.33, 1.50], [1.6, 1.47, 1.585], [.2, 1.47, 1.61], [-1.6, 1.47, 1.61], [-2.2, 1.44, 1.60]], .022); m.mat(M.wood_old, [.86, .80, .70]).cyl([.95, 1.62, -1.44], [-.45, 1.62, -1.44], .022, .022, { seg: 5 }); m.mat(M.metal_bare, DARK); nub(m, .95, 1.22, 1.60, 1.64, -1.55, -1.33);
    roll(m, [-1.15, 1.70, 1.40], [-2.45, 1.70, 1.40], .11, { tint: '#6b6b49', seed: 12 }); crate(m, -.30, 1.62, -1.40, .46, .24, .24, { tint: '#5c6044' });
  }
  {
    const m = turret; m.mat(PAINT); m.lathe(0, 0, [[1.13, -.02], [1.11, .035], [1.02, .05]], { seg: 28, hard: true }); studRing(m, 1.075, .042, 26, .013, .014);
    const lo = sym([[1.12, .30], [.96, .62], [.52, .98], [-.20, 1.09], [-.78, .86], [-1.03, .38]]), hi = sym([[.60, .27], [.50, .48], [.24, .68], [-.26, .76], [-.62, .60], [-.78, .26]]); prism(m, lo, .04, hi, .50, { bevel: .03, skip: [] });
    // spaced plates on the cheeks
    both(m, () => {
      const q = (a, b, k0, k1) => [lerp([lo[a][0], .04, lo[a][1]], [hi[a][0], .50, hi[a][1]], k0), lerp([lo[b][0], .04, lo[b][1]], [hi[b][0], .50, hi[b][1]], k0), lerp([lo[b][0], .04, lo[b][1]], [hi[b][0], .50, hi[b][1]], k1), lerp([lo[a][0], .04, lo[a][1]], [hi[a][0], .50, hi[a][1]], k1)];
      m.mat(PAINT, g3(1.03)); bricks(m, q(1, 2, .10, .90), 1, 1, { h: .05, gap: .03, b: .02, out: [.6, .5, .5] }); m.tint(g3(.95)); bricks(m, q(2, 3, .10, .90), 1, 1, { h: .04, gap: .03, b: .018, out: [0, .5, .8] }); bricks(m, q(3, 4, .14, .86), 1, 1, { h: .03, gap: .06, b: .016, out: [-.3, .5, .8] });
      m.mat(PAINT, g3(1.02)); for (const [a, b, e, h] of [[1, 2, [.6, .5, .5], .05], [2, 3, [0, .55, .82], .04], [3, 4, [-.4, .55, .7], .03]]) { const Q = q(a, b, .10, .90), nn = norm(cross(sub(Q[1], Q[0]), sub(Q[3], Q[0]))), on = dot(nn, e) < 0 ? v3.mul(nn, -1) : nn; for (const w of [.10, .90]) studs(m, mad(quadAt(Q, .12, w), on, h), mad(quadAt(Q, .88, w), on, h), a === 2 ? 5 : 3, on, .013); }
      for (let i = 0; i < 3; i++) smokeTube(m, .90 - i * .13, .20 + i * .015, .74 + i * .095, 34 + i * 6, 34, .048, .25); m.mat(PAINT, g3(.7)); bar(m, [[.96, .17, .66], [.60, .19, 1.0]], .025);
    });
    for (const e of [-1, 1]) { const q = [[...lo[2]], [...lo[3]], hi[3], hi[2]].map((p, i) => [p[0], i < 2 ? .04 : .50, p[1] * e]), P = (u, w) => quadAt(q, u, w), a = P(e > 0 ? .82 : .20, .24), n = [.06, .56, .82 * e]; number(m, '326', a, sub(P(e > 0 ? 0 : 1, .24), a), sub(P(e > 0 ? .82 : .20, .7), a), n, .235, { h: .047 }); }
    // gun cradle, rangefinder over it
    m.mat(PAINT, g3(.92)); bx(m, .40, 1.16, .10, .56, -.30, .30, { bevel: .035 }); tiles(m, .46, .84, .558, -.24, .24, 1, 1, { h: .016, gap: 0, b: .012 }); m.mat(PAINT, g3(1.02)); studs(m, [.49, .574, -.21], [.81, .574, -.21], 4, [0, 1, 0], .011); studs(m, [.49, .574, .21], [.81, .574, .21], 4, [0, 1, 0], .011); both(m, () => studs(m, [.50, .20, .30], [1.08, .20, .30], 4, [0, 0, 1], .014));
    // gunner left: hatch and sight; commander right: cupola with searchlight
    m.mat(PAINT, g3(.93)); bx(m, .10, .52, .48, .80, -.60, -.26, nb(.025)); m.mat(M.glass, GLASS).face([[.524, .56, -.31], [.524, .56, -.55], [.524, .74, -.55], [.524, .74, -.31]]); m.mat(PAINT, g3(.8)); nub(m, .46, .60, .78, .81, -.62, -.24); m.mat(PAINT, g3(1.0)); tiles(m, .12, .44, .798, -.58, -.28, 1, 1, { h: .014, gap: 0, b: .010 }); bricks(m, [[.14, .52, -.602], [.48, .52, -.602], [.48, .76, -.602], [.14, .76, -.602]], 1, 1, { h: .014, gap: 0, b: .010, out: [0, 0, -1] }); studs(m, [.17, .812, -.55], [.40, .812, -.55], 3, [0, 1, 0], .010); studs(m, [.17, .812, -.31], [.40, .812, -.31], 3, [0, 1, 0], .010); m.mat(PAINT, g3(.8)); for (const z of [-.52, -.36]) hinge(m, [.105, .795, z - .04], [.105, .795, z + .04], [0, 1, 0], .014, .03);
    hatch(m, -.26, .50, -.38, .28, { hinge: 180 }); m.mat(PAINT, g3(.94)).lathe(-.18, .36, [[.42, .47], [.40, .62], [.33, .64]], { seg: 14, hard: true }); hatch(m, -.20, .62, .36, .27, { hinge: 180, h: .03 }); for (const a of [-90, -40, 40, 90, 180]) peri(m, -.18 + Math.cos(a * RAD) * .37, .57, .36 + Math.sin(a * RAD) * .37, a, .15, .09, .10);
    m.mat(PAINT, g3(.88)); bx(m, .22, .44, .56, .84, .24, .50, nb(.022)); m.mat(M.glass, GLASS).face([[.444, .63, .47], [.444, .63, .27], [.444, .79, .27], [.444, .79, .47]]); m.mat(PAINT, g3(.8)); nub(m, .40, .50, .82, .845, .22, .52); m.mat(PAINT, g3(1.0)); tiles(m, .24, .40, .838, .26, .48, 1, 1, { h: .012, gap: 0, b: .008 }); m.group(() => { m.move(.34, .78, .62); m.mat(PAINT, g3(.82)).cyl([-.10, 0, 0], [.02, 0, 0], .07, .115, { seg: 12 }); m.cyl([.02, 0, 0], [.075, 0, 0], .118, .118, { seg: 12, caps: false }); m.mat(M.glass, [1.7, 1.4, 1.3]); disc(m, [.064, 0, 0], .112, 'x', 1, 12); m.mat(M.rubber, RUBBER); bar(m, [[-.10, -.02, 0], [-.20, -.06, -.02], [-.26, -.20, -.06]], .010, 3); nub(m.mat(PAINT, g3(.7)), -.06, .02, -.26, -.06, -.03, .03); });
    // rear: stowage bar with rolls, antenna, wind sensor
    m.mat(PAINT, g3(.75)); bar(m, [[-.55, .12, .98], [-1.12, .22, .72], [-1.28, .22, 0], [-1.12, .22, -.72], [-.55, .12, -.98]], .02); roll(m, [-1.10, .34, -.60], [-1.12, .34, .52], .13, { tint: '#62654a', seed: 14 }); whip(m, -.62, .48, -.52, 2.2, [-.3, -.05]); m.mat(PAINT, g3(.8)).cyl([-.66, .48, .12], [-.66, .84, .12], .022, .016, { seg: 5 }); m.cyl([-.66, .82, .12], [-.66, .92, .12], .035, .03, { seg: 6 });
  }
  { // 100 mm 2A70 with the 30 mm 2A72 to its right and a machine gun to its left. Origin = trunnion
    const m = gun; m.mat(PAINT, g3(.95)); bx(m, -.05, .34, -.16, .22, -.27, .30, { bevel: .04 }); m.mat(PAINT, g3(.88)); skin(m, [loopX(.33, [[.20, -.12], [.23, .10], [.16, .17]]), loopX(.62, [[.12, -.09], [.13, .06], [.09, .10]])], { bevel: .02 });
    m.mat(PAINT, g3(.98)); tubeX(m, [[.098, .55], [.092, 1.02], [.080, 1.06], [.074, 1.70], [.066, 2.66], [.074, 2.665], [.074, 2.78], [.052, 2.78], [.050, 2.74]], 14); bore(m, 2.75, .05);
    m.mat(PAINT, g3(.8)); m.group(() => { m.move(0, .01, .19); tubeX(m, [[.055, .30], [.052, .95], [.036, .98], [.032, 2.26], [.046, 2.28], [.046, 2.35], [.034, 2.36], [.034, 2.39], [.046, 2.40], [.046, 2.52], [0, 2.52]], 9); bore(m, 2.52, .018); m.mat(M.metal_bare, PIT); for (const s of [-1, 1]) disc(m, [2.46, 0, s * .0475], .016, 'z', s, 6); }); m.group(() => { m.move(0, .02, -.17).mat(M.metal_bare, GUNMETAL); m.cyl([.30, 0, 0], [.74, 0, 0], .022, .018, { seg: 5 }); });
    m.mat(PAINT, g3(.7)); for (const x of [1.24, 2.22]) bx(m, x, x + .07, -.06, .07, -.085, .245, { bevel: .012 });
    m.mat(PAINT, g3(.92)); bx(m, .02, .60, .23, .42, -.13, .10, { bevel: .03 }); m.mat(M.glass, GLASS).face([[.604, .27, .07], [.604, .27, -.10], [.604, .38, -.10], [.604, .38, .07]]);
  }
  return {
    parts: { hull, turret, gun }, mounts: { turret: [.30, 1.735, 0], gun: [.90, .29, 0] }, parents: { gun: 'turret' },
    muzzles: { main: { part: 'gun', at: [2.80, 0, 0] }, second: { part: 'gun', at: [2.54, .01, .19] }, coax: { part: 'gun', at: [.76, .02, -.17] } },
    exhaust: [[-2.77, 1.48, -1.74]], smokes: [-1, 1].flatMap(e => [0, 1, 2].map(i => ({ part: 'turret', at: [1.05 - i * .13, .35, e * (.86 + i * .1)], yaw: -e * (34 + i * 6) }))),
    seats: [[-1.55, 1.78, 1.05, -90], [-1.55, 1.78, -1.05, 90], [-2.70, 1.80, 1.05, -90], [-2.70, 1.80, -1.05, 90]], crewed: [], dims: { l: 7.14, w: 3.23, h: 2.40, clear: .46 },
  };
}

// =====================================================================================================================
// BTR-82A
// =====================================================================================================================
const loopP = half => [...half, ...half.slice().reverse().map(p => [p[0], p[1], -p[2]])];
function btr80() {
  const hull = new Model(), turret = new Model(), gun = new Model(), R = rng(80), AX = [2.35, 1.00, -.70, -2.05];
  {
    const m = hull;
    // boat-shaped hull: half loops belly, wheel well, sponson, widest line, roof edge; stern to bow
    const edge = (x, y, z) => loopP(Array(5).fill([x, y, z]));
    m.mat(PAINT); skin(m, [
      edge(-3.80, 1.25, 1.20),
      loopP([[-3.16, .62, .56], [-3.52, 1.10, .82], [-3.70, 1.18, 1.14], [-3.80, 1.25, 1.20], [-3.56, 1.92, .86]]),
      loopP([[-2.95, .50, .60], [-3.20, 1.13, .86], [-3.32, 1.20, 1.36], [-3.34, 1.27, 1.45], [-3.24, 1.99, .97]]),
      loopP([[1.95, .50, .60], [1.95, 1.13, .86], [1.95, 1.20, 1.36], [1.95, 1.27, 1.45], [1.95, 2.05, .97]]),
      loopP([[2.72, .50, .62], [2.62, 1.13, .86], [2.64, 1.20, 1.36], [2.64, 1.27, 1.44], [2.58, 1.63, 1.21]]),
      edge(3.83, 1.22, .96)], { bevel: .028 });
    const S = (x, t, h = 0) => [x, 1.27 + .78 * t + h * .516, 1.45 - .47 * t + h * .857], up = [0, .516, .857], onSide = (x, t, fn) => m.group(() => { m.move(...S(x, t)).rotX(58.9); fn(); });
    const G = (s, z, h = 0) => [2.58 + 1.25 * s + h * .312, 1.63 - .41 * s + h * .950, z], F = (s, z, h = 0) => [1.95 + .63 * s + h * .555, 2.05 - .42 * s + h * .832, z];
    both(m, () => {
      // lower side plates with the wheel arches, bow side taper
      m.mat(PAINT, g3(.95)); const zx = (x, y) => (x > 2.64 ? 1.45 - (x - 2.64) * .40 : 1.45) - Math.max(0, 1.24 - y) * .13;
      archPlate(m, -3.30, 3.10, x => x > 2.6 ? .96 : x < -2.4 ? .86 : x > -.1 && x < .4 ? .64 : .80, 1.262, zx, AX.map(x => [x, .575, .625]), { lip: .16, n: 8 }); for (const x of AX) wheelWell(m, x, .575, .632, .84, 1.36);
      // rail along the widest line, splash strips, bolts
      m.mat(PAINT, g3(.9)); skin(m, [[-3.34, 1.272, 1.452], [2.64, 1.272, 1.448], [3.78, 1.226, .985]].map(([x, y, z]) => [[x, y - .036, z - .03], [x, y - .032, z + .018], [x, y + .012, z + .018], [x, y + .026, z - .03]]), { bevel: .006, drop: k => k !== 's' }); m.mat(PAINT, g3(1.04)); studs(m, [-3.22, 1.20, 1.45], [2.50, 1.20, 1.45], 26, [0, 0, 1], .013); for (const [x0, x1] of [[-1.55, -1.20], [1.50, 1.85]]) { wall(m, x0, x1, .86, 1.12, 1.41, 1, 1, { h: .03, gap: 0, b: .012 }); studs(m, [x0 + .04, .90, 1.442], [x1 - .04, .90, 1.442], 3, [0, 0, 1], .012); studs(m, [x0 + .04, 1.08, 1.448], [x1 - .04, 1.08, 1.448], 3, [0, 0, 1], .012); }
      // side door: upper half on the slope, lower half forms the step
      m.mat(PAINT, g3(1.03)); bricks(m, [S(-.26, .06), S(.58, .06), S(.58, .90), S(-.26, .90)], 1, 1, { h: .035, gap: 0, b: .016, out: up }); bricks(m, [[-.02, .68, 1.38], [.32, .68, 1.38], [.32, 1.22, 1.45], [-.02, 1.22, 1.45]], 1, 1, { h: .035, gap: 0, b: .014, out: [0, 0, 1] });
      m.mat(PAINT, g3(.84)); for (const t of [.16, .68]) hinge(m, S(.60, t), S(.60, t + .16), up, .024, .10); bricks(m, [S(-.17, .16, .035), S(.47, .16, .035), S(.47, .80, .035), S(-.17, .80, .035)], 1, 1, { h: .012, gap: 0, b: .012, out: up }); m.mat(M.metal_bare, DARK); grab(m, S(-.12, .44, .045), S(-.12, .62, .045), v3.mul(up, .06)); hinge(m, [-.02, .67, 1.40], [.32, .67, 1.40], [0, 0, 1], .02, .05); m.mat(PAINT, g3(.75)); nub(m, .04, .26, .78, .83, 1.42, 1.475); bar(m, [[-.06, .66, 1.36], [-.06, .46, 1.38], [.36, .46, 1.38], [.36, .66, 1.36]], .02);
      // firing ports and vision blocks, panels along the crew compartment
      for (const [x, t] of [[1.42, .54], [-.72, .50], [-1.42, .50]]) onSide(x, t, () => { m.mat(PAINT, g3(.84)).lathe(0, 0, [[.125, -.01], [.105, .05], [.06, .065], [0, .065]], { seg: 9, hard: true }); m.mat(M.metal_bare, PIT); disc(m, [0, .068, 0], .036, 'y', 1, 6); m.mat(PAINT, g3(1.0)); m.lathe(0, 0, [[.165, 0], [.155, .014], [.125, .014]], { seg: 10, hard: true }); studRing(m, .142, .013, 6, .011, .012); });
      m.mat(PAINT, g3(.97)); bricks(m, [S(-1.80, .10), S(-.36, .10), S(-.36, .28), S(-1.80, .28)], 3, 1, { h: .022, gap: .05, b: .012, vary: .05, R, out: up }); for (const x of [-.48, -1.18]) m.group(() => { m.move(...S(x, .80)).rotX(-14); peri(m, 0, 0, 0, 90, .18, .11, .10); });
      // hull side forward: splash rail, grab handles, tow cable
      m.mat(PAINT, g3(.75)); bar(m, [S(1.86, .30, .0), S(1.86, .30, .06), S(1.10, .30, .06), S(1.10, .30, 0)], .017); bar(m, [S(-1.94, .86, 0), S(-1.94, .86, .06), S(-.40, .86, .06), S(-.40, .86, 0)], .017, 3);
      // exhaust with heat shield low on the rear flank
      m.mat(PAINT, g3(.88)); const E = (x, t, h) => S(x, t, h); skin(m, [-1.98, -3.22].map(x => [E(x, .10, -.02), E(x, .13, .15), E(x, .50, .17), E(x, .60, -.02)]), { bevel: .02 });
      m.mat(M.metal_bare, BURNT); bricks(m, [E(-3.14, .17, .165), E(-2.06, .17, .165), E(-2.06, .47, .185), E(-3.14, .47, .185)], 9, 1, { h: .03, gap: .06, b: .01, out: up }); m.group(() => { m.move(...E(-3.18, .30, .08)).rotZ(12); m.mat(M.metal_bare, BURNT).cyl([.05, 0, 0], [-.30, 0, .02], .062, .062, { seg: 8, caps: false }); m.mat(M.metal_bare, PIT); disc(m, [-.29, 0, .02], .06, 'x', -1, 8); });
      // hatch of the crew compartment roof, commander / driver hatches with vision blocks
      m.mat(PAINT, g3(.98)); prism(m, [[-.34, .16], [-.34, .80], [-1.02, .80], [-1.02, .16]], 2.04, [[-.37, .19], [-.37, .77], [-.99, .77], [-.99, .19]], 2.10, { bevel: .014 }); m.tint(g3(.82)); for (const x of [-.50, -.86]) hinge(m, [x - .06, 2.075, .145], [x + .06, 2.075, .145], [0, 1, 0], .024, .08); prism(m, [[-.44, .27], [-.44, .69], [-.92, .69], [-.92, .27]], 2.10, [[-.46, .29], [-.46, .67], [-.90, .67], [-.90, .29]], 2.115, { bevel: .006 }); m.mat(M.metal_bare, DARK); grab(m, [-.60, 2.10, .60], [-.76, 2.10, .60], [0, .05, 0]);
      hatch(m, 1.50, 2.045, .46, .26, { hinge: 180 }); peri(m, 1.82, 2.04, .28, 0, .19, .12, .12); peri(m, 1.80, 2.04, .62, 14, .19, .12, .12);
      // windscreen ports with the armoured shutters propped up
      m.mat(PAINT, g3(.85)); bricks(m, [F(.22, .13), F(.22, .80), F(.88, .80), F(.88, .13)], 1, 1, { h: .035, gap: 0, b: .012, out: [.55, .83, 0] }); m.mat(M.glass, GLASS).face([F(.80, .19, .038), F(.80, .74, .038), F(.32, .74, .038), F(.32, .19, .038)].reverse());
      m.mat(PAINT, g3(1.04)); m.group(() => { m.move(...F(.20, .465, .05)).rotZ(-6); bx(m, -.02, .44, 0, .035, -.34, .34, { bevel: .012 }); m.tint(g3(.82)); for (const z of [-.24, .12]) hinge(m, [-.03, .02, z], [-.03, .02, z + .12], [0, 1, 0], .024, .08); bricks(m, [[.05, .035, .27], [.37, .035, .27], [.37, .035, -.27], [.05, .035, -.27]], 1, 1, { h: .012, gap: 0, b: .012 }); bar(m, [[.40, -.01, .30], [.30, -.24, .33]], .012, 3); });
      // lights with guards at the corners of the bow, tow hook
      lamp(m, ...G(.20, 1.02, .11), .10, { yaw: 4 }); lamp(m, ...G(.24, .80, .10), .075, { glow: [.9, .55, .5] }); m.mat(PAINT, g3(.72)); bar(m, [G(.05, 1.15, 0), G(.10, 1.15, .24), G(.10, .70, .24), G(.05, .70, 0)], .017); bar(m, [G(.10, .92, .24), G(.36, .92, .20), G(.40, .92, 0)], .017, 3);
      m.mat(M.metal_bare, STEEL); slabZ(m, [[3.48, 1.02], [3.74, 1.10], [3.86, 1.03], [3.82, .94], [3.56, .92]], .60, .69, { bevel: 0 });
      // stern: tail light, stowage, jerry can
      tailLamp(m, -3.70, 1.46, .86, .20, .10); m.mat(PAINT, g3(.8)); bar(m, [[-3.73, 1.35, .72], [-3.82, 1.38, .72], [-3.78, 1.52, .72], [-3.69, 1.55, .72]], .012, 3); bar(m, [[-3.58, 1.80, .66], [-3.66, 1.80, .66], [-3.66, 1.80, .30], [-3.58, 1.80, .30]], .014, 3); m.mat(PAINT, g3(.95)); studs(m, [-3.62, 1.76, .60], [-3.76, 1.36, .66], 5, [-1, .3, 0], .013);
      m.mat(M.metal_bare, STEEL); slabZ(m, [[-3.46, .98], [-3.64, .98], [-3.68, .88], [-3.40, .82]], .46, .54, { bevel: 0 });
      // engine deck covers beside the grilles
      m.mat(PAINT, g3(1.0)); bricks(m, [[-2.42, 2.02, .88], [-1.42, 2.045, .90], [-1.42, 2.045, .10], [-2.42, 2.02, .10]], 1, 1, { h: .03, gap: 0, b: .018, out: [0, 1, 0] }); m.tint(g3(.85)); for (const x of [-2.28, -1.62]) hinge(m, [x, 2.04, .14], [x, 2.04, .26], [0, 1, 0], .022, .07); studs(m, [-2.38, 2.052, .86], [-1.46, 2.077, .88], 7, [0, 1, 0], .013); m.mat(M.metal_bare, DARK); grab(m, [-2.02, 2.06, .62], [-1.84, 2.065, .62], [0, .05, 0]); m.mat(PAINT, g3(.92));
      flag(m, [[-1.98, 2.032, .11], [-1.72, 2.038, .11], [-1.72, 2.038, .52], [-1.98, 2.032, .52]], [0, 1, 0], .036); flag(m, [S(-1.62, .115), S(-.62, .115), S(-.62, .265), S(-1.62, .265)], up, .027, .86);
      for (const [x, z] of [[-1.62, .28], [-1.62, .74]]) m.lathe(x, z, [[.08, 2.05], [.07, 2.10], [0, 2.105]], { seg: 7, hard: true });
    });
    louvres(m, -3.14, -2.56, 2.003, -.80, .80, 6, { h: .045 }); m.mat(PAINT, g3(.8)); nub(m, -3.14, -2.56, 2.0, 2.055, -.03, .03);
    // wave breaker folded on the bow
    m.mat(PAINT, g3(1.04)); bricks(m, [G(.30, -1.0), G(.92, -.86), G(.92, .86), G(.30, 1.0)], 1, 1, { h: .05, gap: 0, b: .018, out: [.29, .95, 0] }); m.tint(g3(.88)); for (const z of [-.62, -.2, .2, .62]) bricks(m, [G(.34, z - .035, .05), G(.88, z - .03, .05), G(.88, z + .03, .05), G(.34, z + .035, .05)], 1, 1, { h: .025, gap: 0, b: .01, out: [.29, .95, 0] }); m.tint(g3(.78)); for (const z of [-.45, .45]) nub(m, 3.70, 3.86, 1.22, 1.32, z - .07, z + .07);
    // winch cover, water jet door
    m.mat(PAINT, g3(.9)); bricks(m, [[3.24, .84, -.34], [3.24, .84, .34], [3.68, 1.12, .34], [3.68, 1.12, -.34]], 1, 1, { h: .04, gap: 0, b: .016, out: [.5, -.8, 0] }); bricks(m, [[-3.775, 1.32, -.60], [-3.775, 1.32, .60], [-3.60, 1.81, .54], [-3.60, 1.81, -.54]], 2, 1, { h: .035, gap: .04, b: .016, out: [-1, .3, 0] }); m.mat(PAINT, g3(.8)); for (const e of [-1, 1]) for (const y of [1.40, 1.66]) hinge(m, [-3.80 + .37 * (y - 1.27), y, e * .57], [-3.80 + .37 * (y - 1.17), y + .10, e * .57], [-1, .34, 0], .022, .08); m.mat(M.metal_bare, DARK); for (const e of [-1, 1]) grab(m, [-3.75, 1.52, e * .06], [-3.70, 1.66, e * .06], [-.06, 0, 0]); m.mat(PAINT, g3(.9)).cyl([-3.30, .92, 0], [-3.62, .92, 0], .27, .25, { seg: 12 }); m.mat(PAINT, g3(.75)); bar(m, [[-3.62, .92, -.20], [-3.66, .92, 0], [-3.62, .92, .20]], .03);
    // things tied on: net on the bow, rolls and boxes behind the hatches, shovel and pick on the flank
    roll(m, [2.36, 1.93, -1.02], [1.30, 2.13, -.93], .11, { tint: '#5f6443', seed: 31 }); roll(m, [-1.30, 2.17, -.62], [-1.34, 2.17, .58], .13, { tint: '#6c6748', seed: 33 }); crate(m, -2.28, 2.05, -.62, .50, .22, .34, { tint: '#5a5f43', yaw: 6 }); bag(m, -2.22, 2.05, .56, .46, .26, .34, { tint: '#6f6b4c', yaw: -8, seed: 34 });
    jerry(m, -3.60, 1.24, -1.04, { yaw: 90, tint: '#5e6142' }); m.group(() => { m.scale(1, 1, -1); m.mat(M.wood_old, [.86, .80, .70]).cyl(S(1.78, .74, .05), S(.86, .74, .05), .02, .02, { seg: 4 }); m.mat(M.metal_bare, DARK); bricks(m, [S(.66, .64, .03), S(.92, .64, .03), S(.92, .84, .03), S(.66, .84, .03)], 1, 1, { h: .035, gap: 0, b: .02, out: up }); });
    cable(m, [G(.98, -.60, .02), G(.60, -.98, .06), [2.55, 1.56, -1.32], S(1.9, .16, .03).map((v, i) => i === 2 ? -v : v), S(.75, .16, .03).map((v, i) => i === 2 ? -v : v)], .022);
    whip(m, -2.50, 2.0, -.86, 2.2, [-.3, -.05]);
    both(m, () => AX.forEach((x, i) => tyre(m, x, 1.205, .56, .33, { steer: i < 2, rows: i === 0 || i === 3 ? 2 : 1, rim: .52 })));
  }
  { // low one-man turret, the 30 mm gun sits outside in a cradle
    const m = turret; m.mat(PAINT); m.lathe(0, 0, [[.86, -.02], [.84, .035], [.78, .05]], { seg: 28, hard: true }); studRing(m, .81, .042, 24, .013, .014);
    prism(m, sym([[.76, .20], [.62, .50], [.22, .76], [-.28, .76], [-.66, .50], [-.78, .20]]), .05, sym([[.52, .19], [.44, .38], [.17, .57], [-.24, .57], [-.52, .38], [-.60, .18]]), .34, { bevel: .025, skip: [] });
    for (const e of [-1, 1]) number(m, '541', [-.19 * e - .03, .135, e * .704], [e, 0, 0], [0, .29, -.19 * e], [0, .55, .83 * e], .17);
    m.mat(PAINT, g3(.93)); both(m, () => { m.mat(PAINT, g3(.93)); prism(m, [[.46, .17], [.46, .25], [-.34, .25], [-.34, .17]], .28, [[.36, .17], [.36, .24], [-.26, .24], [-.26, .17]], .62, { bevel: .015 }); });
    // sight with laser window on the left, searchlight on the right, hatch, ammunition housing
    m.mat(PAINT, g3(.98)); bx(m, -.04, .38, .33, .74, -.58, -.29, nb(.025)); m.mat(M.glass, GLASS).face([[.384, .45, -.34], [.384, .45, -.53], [.384, .66, -.53], [.384, .66, -.34]]); m.mat(PAINT, g3(.8)); nub(m, .32, .46, .72, .75, -.60, -.27); m.mat(PAINT, g3(1.03)); bricks(m, [[-.02, .38, -.581], [.32, .38, -.581], [.32, .68, -.581], [-.02, .68, -.581]], 1, 1, { h: .014, gap: 0, b: .01, out: [0, 0, -1] }); tiles(m, .0, .30, .739, -.54, -.33, 1, 1, { h: .014, gap: 0, b: .01 }); studs(m, [.02, .735, -.56], [.30, .735, -.56], 4, [0, 1, 0], .011); bricks(m, [[-.041, .40, -.54], [-.041, .40, -.33], [-.041, .68, -.33], [-.041, .68, -.54]], 1, 1, { h: .012, gap: 0, b: .01, out: [-1, 0, 0] });
    hatch(m, -.34, .335, -.30, .22, { hinge: 180, seg: 10 }); m.mat(PAINT, g3(.94)); bx(m, -.56, .12, .32, .54, .27, .54, nb(.022)); m.tint(g3(1.02)); tiles(m, -.54, .10, .538, .28, .53, 1, 1, { h: .02, gap: 0, b: .012 }); m.tint(g3(.8)); for (const x of [-.42, -.04]) nub(m, x - .025, x + .025, .44, .55, .535, .562); hinge(m, [-.40, .545, .285], [-.06, .545, .285], [0, 1, 0], .016, .03); m.mat(M.metal_bare, DARK); grab(m, [-.30, .558, .41], [-.14, .558, .41], [0, .045, 0], .011); m.mat(PAINT, g3(.94)); m.group(() => { m.move(.30, .52, .42); m.mat(PAINT, g3(.8)).cyl([-.10, 0, 0], [.06, 0, 0], .08, .115, { seg: 8 }); m.mat(M.glass, [1.7, 1.3, 1.2]); disc(m, [.064, 0, 0], .10, 'x', 1, 8); nub(m.mat(PAINT, g3(.7)), -.05, .02, -.20, -.06, -.03, .03); });
    both(m, () => { m.mat(PAINT, g3(.72)); bar(m, [[-.42, .26, .62], [-.70, .28, .50]], .03); for (let i = 0; i < 3; i++) smokeTube(m, -.70 + i * .125, .30, .50 + i * .055, 16 + i * 8, 34, .046, .26); });
    whip(m, -.62, .30, .0, 1.5, [-.2, .03]); m.mat(PAINT, g3(.75)); bar(m, [[-.62, .12, .62], [-.98, .20, .40], [-.98, .20, -.40], [-.62, .12, -.62]], .018); roll(m, [-.90, .30, -.36], [-.90, .30, .36], .10, { tint: '#676b4a', seed: 35, n: 4 });
  }
  { // 2A72 with its perforated support tube, PKTM on the left. Origin = trunnion
    const m = gun; m.mat(PAINT, g3(.92)); bx(m, -.46, .34, -.12, .13, -.145, .145, { bevel: .03 }); m.mat(PAINT, g3(.84)); bx(m, -.30, .06, .12, .18, -.10, .10, nb(.015));
    m.mat(PAINT, g3(.88)); tubeX(m, [[.075, .32], [.070, .60], [.055, .62], [.050, 1.56], [.036, 1.58], [.030, 1.60], [.026, 2.12], [.045, 2.14], [.045, 2.30], [.030, 2.34], [0, 2.34]], 8); m.mat(M.metal_bare, PIT); for (let i = 0; i < 5; i++) for (const e of [-1, 1]) m.face(((q) => e > 0 ? q : q.slice().reverse())([[.72 + i * .17, -.018, e * .0545], [.81 + i * .17, -.018, e * .0545], [.81 + i * .17, .022, e * .0535], [.72 + i * .17, .022, e * .0535]])); bore(m, 2.34, .02);
    m.group(() => { m.move(0, .02, -.20).mat(M.metal_bare, GUNMETAL); bx(m, -.10, .16, -.04, .05, -.035, .035, { bevel: 0 }); m.cyl([.16, 0, 0], [.62, 0, 0], .02, .017, { seg: 5 }); });
  }
  return {
    parts: { hull, turret, gun }, mounts: { turret: [.62, 2.045, 0], gun: [.24, .44, 0] }, parents: { gun: 'turret' },
    muzzles: { main: { part: 'gun', at: [2.36, 0, 0] }, coax: { part: 'gun', at: [.64, .02, -.20] } },
    exhaust: [[-3.50, 1.54, 1.50], [-3.50, 1.54, -1.50]], smokes: [-1, 1].flatMap(e => [0, 1, 2].map(i => ({ part: 'turret', at: [-.48 + i * .125, .46, e * (.57 + i * .08)], yaw: -e * (16 + i * 8) }))),
    seats: [[-.60, 2.10, .92, -90], [-.60, 2.10, -.92, 90], [-1.62, 2.08, .92, -90], [-1.62, 2.08, -.92, 90], [-2.86, 2.06, 0, 180]], crewed: [], dims: { l: 7.65, w: 2.90, h: 2.80, clear: .475 },
  };
}

// =====================================================================================================================
// Typhoon 4x4 type mine-resistant truck with a bonnet and an open gun ring on the roof
// =====================================================================================================================
// Angular mudguard over a wheel: outline [x, y] from front to rear, inner edge z0, outer edge z1; plates, underside and turned-down rim.
function mudguard(m, P, z0, z1, h = .05, rim = .07) {
  let c = P.reduce((a, p) => [a[0] + p[0] / P.length, a[1] + p[1] / P.length], [0, 0]); c = [c[0], c[1] - .3];
  for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], q = [[a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1]], o = [(a[0] + b[0]) / 2 - c[0], (a[1] + b[1]) / 2 - c[1], 0]; bricks(m, q, 1, 1, { h, gap: -.02, b: .012, out: o }); m.face(q.slice().reverse()); m.face([[b[0], b[1] - rim, z1], [a[0], a[1] - rim, z1], [a[0], a[1] + h * .5, z1], [b[0], b[1] + h * .5, z1]]); }
}
function mrap_east() {
  const hull = new Model(), turret = new Model(), gun = new Model(), R = rng(63), XF = 1.96, XR = -1.84, TR = .63;
  {
    const m = hull;
    // body: V bottom, lower flank, waist, window band leaning in, roof
    const B = x => [[x, .98, .42], [x, 1.30, 1.08], [x, 1.52, 1.22], [x, 2.02, 1.235], [x, 2.78, 1.025], [x, 2.88, .92]];
    m.mat(PAINT); skin(m, [
      loopP([[-3.16, 1.02, .40], [-3.20, 1.30, 1.00], [-3.22, 1.52, 1.14], [-3.22, 2.02, 1.155], [-3.09, 2.74, .965], [-3.06, 2.83, .87]]),
      loopP(B(-2.98)), loopP(B(.40)),
      loopP([[.98, .98, .42], [.98, 1.30, 1.08], [.98, 1.52, 1.22], [.98, 2.02, 1.235], [.55, 2.78, 1.025], [.49, 2.86, .92]]),
      loopP([[1.20, .98, .42], [1.20, 1.30, 1.00], [1.20, 1.52, 1.10], [1.20, 1.98, 1.12], [1.17, 2.02, 1.09], [1.17, 2.02, .90]])], { bevel: .03 });
    // bonnet: faceted, dropping towards the grille, with a lid, latches and an air intake on the right
    skin(m, [
      loopP([[1.14, 1.00, .60], [1.14, 1.54, .98], [1.14, 1.88, 1.00], [1.14, 2.03, .80]]), loopP([[2.62, 1.00, .60], [2.68, 1.50, .92], [2.68, 1.73, .92], [2.62, 1.88, .72]]), loopP([[3.02, 1.02, .60], [3.10, 1.44, .85], [3.10, 1.62, .85], [3.00, 1.76, .67]])], { bevel: .028 });
    const L = (s, z, h = 0) => [1.24 + 1.34 * s + h * .1, 2.02 - .134 * s + h, z]; m.mat(PAINT, g3(1.03)); bricks(m, [L(0, -.70), L(1, -.62), L(1, .62), L(0, .70)], 1, 1, { h: .035, gap: 0, b: .025, out: [0, 1, 0] }); m.tint(g3(.86)); bricks(m, [L(.12, -.30, .035), L(.80, -.24, .035), L(.80, .24, .035), L(.12, .30, .035)], 1, 1, { h: .03, gap: 0, b: .03, out: [0, 1, 0] });
    m.mat(M.metal_bare, PIT); for (let i = 0; i < 5; i++) bricks(m, [L(.20 + i * .12, -.20, .066), L(.26 + i * .12, -.20, .066), L(.26 + i * .12, .20, .066), L(.20 + i * .12, .20, .066)], 1, 1, { h: .003, gap: 0, b: .001, out: [0, 1, 0] });
    m.mat(PAINT, g3(.9)); bx(m, 1.30, 1.72, 1.80, 2.16, .86, 1.10, { bevel: .03 }); m.mat(M.metal_bare, PIT); for (let i = 0; i < 4; i++) wall(m, 1.35 + i * .09, 1.40 + i * .09, 1.92, 2.11, 1.101, 1, 1, { h: .002, gap: 0, b: .001 });
    both(m, () => { latch(m, [2.30, 1.80, .87], [0, 1, .1], [0, .15, 1], .12, .04); latch(m, [1.62, 1.89, .955], [0, 1, .1], [0, .15, 1], .12, .04); m.mat(PAINT, g3(.84)); hinge(m, [1.25, 2.052, .42], [1.25, 2.052, .58], [0, 1, 0], .02, .06); m.mat(PAINT, g3(1.06)); studs(m, L(.06, .63, .035), L(.94, .56, .035), 9, [.1, 1, 0], .012); eye(m, L(.93, .34, .035), [0, 0, 1], [.1, 1, 0], .08); });
    // frame, bumper with winch
    m.mat(PAINT, g3(.6)); bx(m, -3.14, 2.9, .72, 1.0, -.42, .42, { bevel: .02 }); m.mat(PAINT, g3(.94));
    skin(m, [loopP([[2.92, .66, .60], [2.92, .74, 1.17], [2.92, 1.10, 1.21], [2.92, 1.14, 1.10]]), loopP([[3.30, .70, .56], [3.22, .76, 1.06], [3.22, 1.06, 1.10], [3.30, 1.12, .60]])], { bevel: .025 });
    m.mat(M.metal_bare, PIT).face([[3.305, .82, .34], [3.305, .82, -.34], [3.305, 1.0, -.34], [3.305, 1.0, .34]]); m.mat(M.metal_bare, STEEL).cyl([3.29, .91, -.24], [3.29, .91, .24], .055, .055, { seg: 6 });
    // grille: dark well with slats
    m.mat(M.metal_bare, PIT).face([[3.11, 1.14, .60], [3.11, 1.14, -.60], [3.115, 1.57, -.60], [3.115, 1.57, .60]]); m.mat(PAINT, g3(.86)); for (let i = 0; i < 5; i++) { const y = 1.17 + i * .085; m.face([[3.10, y + .05, -.60], [3.17, y, -.60], [3.17, y, .60], [3.10, y + .05, .60]].reverse()); m.face([[3.17, y, -.60], [3.11, y - .01, -.60], [3.11, y - .01, .60], [3.17, y, .60]].reverse()); } for (const z of [-.30, 0, .30]) nub(m, 3.12, 3.185, 1.13, 1.59, z - .014, z + .014); m.mat(PAINT, g3(.92)); nub(m, 3.08, 3.19, 1.575, 1.62, -.62, .62);
    const W = (x, t, h = 0) => [x, 2.02 + .76 * t + h * .266, 1.235 - .21 * t + h * .964], win = [0, .266, .964], F = (u, z, h = 0) => [1.17 - .64 * u + h * .778, 2.02 + .79 * u + h * .630, z];
    both(m, () => {
      m.mat(PAINT, g3(.92)); bx(m, 3.06, 3.18, 1.10, 1.61, .58, .70, { bevel: .015 });
      // mudguards front and rear, flaps
      m.mat(PAINT, g3(.97)); mudguard(m, [[2.94, 1.04], [2.82, 1.46], [2.48, 1.63], [1.46, 1.63], [1.20, 1.42], [1.08, .92]], .84, 1.265); mudguard(m, [[-1.02, .90], [-1.14, 1.34], [-1.42, 1.50], [-2.28, 1.50], [-2.56, 1.34], [-2.68, .92]], .92, 1.265);
      m.mat(M.rubber, RUBBER); slabZ(m, [[1.10, .96], [1.06, .96], [1.02, .50], [1.06, .50]], .88, 1.25, { bevel: 0 }); slabZ(m, [[-2.66, .96], [-2.70, .96], [-2.76, .48], [-2.72, .48]], .92, 1.25, { bevel: 0 });
      // lamps in the bumper, indicator and width pole on the mudguard
      lamp(m, 3.28, .91, .88, .11, { len: .10 }); lamp(m, 3.29, .90, .66, .07, { len: .10, glow: [1.6, 1.4, 1.1] }); m.mat(PAINT, g3(.7)); nub(m, 2.72, 2.84, 1.52, 1.585, 1.10, 1.22); m.mat(M.plastic, '#93602c'); bricks(m, [[2.842, 1.525, 1.21], [2.842, 1.525, 1.11], [2.842, 1.58, 1.11], [2.842, 1.58, 1.21]], 1, 1, { h: .008, gap: 0, b: .006, out: [1, 0, 0] }); m.mat(M.metal_bare, DARK).cyl([3.18, 1.10, 1.06], [3.20, 1.66, 1.08], .013, .01, { seg: 4 }); m.mat(PAINT, g3(.75)); nub(m, 2.36, 2.44, 1.80, 1.92, .86, .97); nub(m, 1.80, 1.88, 1.86, 1.98, .90, .99);
      // stowage box and battery box between the axles
      m.mat(PAINT, g3(.95)); skin(m, [.92, -.90].map(x => [[x, .70, .72], [x, .66, 1.10], [x, .78, 1.22], [x, 1.36, 1.24], [x, 1.40, .72]]), { bevel: .022 }); m.mat(PAINT, g3(1.02)); wall(m, -.86, .14, .84, 1.30, 1.225, 2, 1, { h: .03, gap: .06, b: .014, vary: .05, R }); wall(m, .22, .88, .84, 1.30, 1.225, 1, 1, { h: .03, gap: 0, b: .014 }); m.mat(M.metal_bare, DARK); for (const x of [-.61, -.11, .55]) nub(m, x - .06, x + .06, 1.18, 1.22, 1.25, 1.285);
      // cab door and crew windows with firing ports
      m.mat(PAINT, g3(1.04)); wall(m, -.28, .82, 1.42, 2.0, 1.225, 1, 1, { h: .03, gap: 0, b: .016 }); bricks(m, [W(-.28, .02), W(.78, .02), W(.50, .90), W(-.28, .90)], 1, 1, { h: .035, gap: 0, b: .02, out: win });
      const pane = (x0, x1, t0 = .14, t1 = .76, x2 = x1) => { m.mat(PAINT, g3(.84)); bricks(m, [W(x0 - .05, t0 - .07, .01), W(x1 + .05, t0 - .07, .01), W(x2 + .05, t1 + .07, .01), W(x0 - .05, t1 + .07, .01)], 1, 1, { h: .05, gap: 0, b: .022, out: win }); windowPane(m, [W(x0, t0, .061), W(x1, t0, .061), W(x2, t1, .061), W(x0, t1, .061)], win); m.mat(PAINT, g3(.98)); { const e = .028, f = .042, a = W(x0 - e, t0 - f, .06), b = W(x1 + e, t0 - f, .06), c = W(x2 + e, t1 + f, .06), d = W(x0 - e, t1 + f, .06), n = Math.max(2, Math.round((x1 - x0) / .15) + 1); studs(m, a, b, n, win, .013); studs(m, d, c, n, win, .013); studs(m, lerp(a, d, .25), lerp(a, d, .75), 3, win, .013); studs(m, lerp(b, c, .25), lerp(b, c, .75), 3, win, .013); } m.mat(PAINT, g3(.8)); m.group(() => { m.move(...W((x0 + x1) / 2, t0 + .12, .063)).rotX(74.5); m.lathe(0, 0, [[.065, 0], [.045, .03], [0, .032]], { seg: 7, hard: true }); }); };
      pane(-.16, .58, .14, .76, .38); for (const x of [-1.00, -1.94]) pane(x - .36, x + .36); pane(-2.76, -2.50);
      m.mat(PAINT, g3(.80)); for (const y of [1.50, 1.84]) hinge(m, [.86, y, 1.238], [.86, y + .13, 1.238], [0, 0, 1], .026, .08); m.mat(PAINT, g3(1.03)); studs(m, [-.22, 1.46, 1.255], [.76, 1.46, 1.255], 8, [0, 0, 1], .013); studs(m, [-2.90, 1.565, 1.236], [-.40, 1.565, 1.236], 18, [0, 0, 1], .013); for (const x of [-.32, -1.47, -2.42]) seam(m, [W(x, .02), W(x, .92)], win, { k: .5 }); seam(m, [W(-2.96, .955), W(.46, .955)], win, { k: 1.15, w: .02, h: .006 }); seam(m, [[-2.96, 1.54, 1.225], [-2.96, 2.0, 1.234]], [0, 0, 1], { k: .5 }); for (const x of [-2.6, -1.2, .2]) eye(m, W(x, .985, .0), [1, 0, 0], [0, 1, .3], .08);
      m.mat(PAINT, g3(.98)); studs(m, [-.80, .885, 1.255], [.06, .885, 1.255], 7, [0, 0, 1], .012); studs(m, [.27, .885, 1.255], [.83, .885, 1.255], 5, [0, 0, 1], .012); hinge(m, [-.66, 1.305, 1.232], [-.50, 1.305, 1.232], [0, 0, 1], .018, .05); hinge(m, [-.18, 1.305, 1.232], [-.02, 1.305, 1.232], [0, 0, 1], .018, .05); hinge(m, [.47, 1.305, 1.232], [.63, 1.305, 1.232], [0, 0, 1], .018, .05); m.mat(M.metal_bare, DARK); grab(m, [-.18, 1.78, 1.255], [-.18, 1.94, 1.255], [0, 0, .05]);
      // mirrors, roof rail, step
      m.mat(PAINT, g3(.72)); bar(m, [[.98, 2.06, 1.17], [1.12, 2.22, 1.42], [1.12, 2.60, 1.42], [.76, 2.56, 1.10]], .016); m.mat(M.plastic, '#55574b'); bx(m, 1.08, 1.15, 2.22, 2.60, 1.33, 1.54, { bevel: .018 });
      m.mat(PAINT, g3(.75)); bar(m, [W(-.60, .93, 0), W(-.60, .93, .06), W(-2.75, .93, .06), W(-2.75, .93, 0)], .017, 3); bar(m, [[-.24, .70, 1.20], [-.24, .46, 1.22], [.80, .46, 1.22], [.80, .70, 1.20]], .026); m.mat(M.metal_bare, DARK); nub(m, -.20, .76, .44, .48, 1.08, 1.27);
      m.mat(PAINT, g3(.93)); wall(m, -2.92, -.36, 1.60, 1.94, 1.226, 3, 1, { h: .024, gap: .09, b: .014, vary: .06, R }); flag(m, [[-1.92, 1.665, 1.25], [-1.36, 1.665, 1.25], [-1.36, 1.88, 1.25], [-1.92, 1.88, 1.25]], [0, 0, 1], .006);
      // windscreen: one armoured pane a side in a heavy frame, wiper
      m.mat(PAINT, g3(.86)); bricks(m, [F(.05, .04), F(.05, 1.07), F(.95, .96), F(.95, .04)], 1, 1, { h: .045, gap: 0, b: .02, out: [.78, .63, 0] }); windowPane(m, [F(.14, .97, .046), F(.14, .11, .046), F(.86, .11, .046), F(.86, .88, .046)], [.78, .63, 0]); m.mat(PAINT, g3(1.0)); studs(m, F(.095, .10, .045), F(.095, 1.0, .045), 7, [.78, .63, 0], .014); studs(m, F(.905, .10, .045), F(.905, .91, .045), 7, [.78, .63, 0], .014); studs(m, F(.25, .075, .045), F(.75, .075, .045), 3, [.78, .63, 0], .014); studs(m, F(.25, .99, .045), F(.75, .935, .045), 3, [.78, .63, 0], .014); m.mat(M.rubber, RUBBER); bar(m, [F(.10, .60, .07), F(.55, .42, .075), F(.74, .30, .065)], .013, 3);
      // roof hatches, lamp over the windscreen
      m.mat(PAINT, g3(1.0)); prism(m, [[-1.78, .14], [-1.78, .78], [-2.62, .78], [-2.62, .14]], 2.875, [[-1.81, .17], [-1.81, .75], [-2.59, .75], [-2.59, .17]], 2.935, { bevel: .014 }); m.tint(g3(.82)); for (const x of [-2.02, -2.42]) hinge(m, [x - .06, 2.905, .79], [x + .06, 2.905, .79], [0, 1, 0], .022, .06); m.mat(PAINT, g3(1.03)); studs(m, [-1.86, 2.935, .22], [-2.54, 2.935, .22], 6, [0, 1, 0], .012); studs(m, [-1.86, 2.935, .70], [-2.54, 2.935, .70], 6, [0, 1, 0], .012); seam(m, [[.40, 2.872, .02], [.40, 2.872, .88]], [0, 1, 0], { k: .5 }); seam(m, [[-1.60, 2.882, .02], [-1.60, 2.882, .90]], [0, 1, 0], { k: .5 }); m.mat(M.metal_bare, DARK); grab(m, [-2.28, 2.935, .30], [-2.12, 2.935, .30], [0, .05, 0]);
      lamp(m, .44, 2.955, .70, .08, { len: .10 }); m.mat(PAINT, g3(.7)); nub(m, .30, .40, 2.86, 2.92, .66, .74);
      tailLamp(m, -3.225, 1.36, 1.02, .22, .10); m.mat(M.plastic, '#7c2a20'); m.mat(PAINT, g3(.8)); bar(m, [[-3.20, 1.44, .90], [-3.31, 1.44, .90], [-3.31, 1.44, 1.13], [-3.18, 1.44, 1.13]], .010, 3); m.mat(PAINT, g3(.8)); bar(m, [[-3.14, .80, .44], [-3.32, .70, .44], [-3.32, .70, 1.0], [-3.14, .80, 1.0]], .032);
    });
    // stern: door with window on the right, spare wheel on the left, folding step
    const D = (y, z, h = 0) => [y < 2.02 ? -3.22 - h : -3.22 + .13 * (y - 2.02) / .72 - h, y, z], out = [-1, 0, 0]; m.mat(PAINT, g3(1.04)); bricks(m, [D(1.12, .12), D(1.12, .98), D(2.02, .98), D(2.02, .12)], 1, 1, { h: .05, gap: 0, b: .02, out }); bricks(m, [D(2.02, .12), D(2.02, .98), D(2.66, .86), D(2.66, .12)], 1, 1, { h: .05, gap: 0, b: .02, out });
    m.mat(PAINT, g3(.84)); bricks(m, [D(2.08, .28, .05), D(2.08, .78, .05), D(2.52, .72, .05), D(2.52, .28, .05)], 1, 1, { h: .035, gap: 0, b: .02, out }); windowPane(m, [D(2.13, .73, .086), D(2.13, .33, .086), D(2.47, .33, .086), D(2.47, .67, .086)], out); m.mat(PAINT, g3(1.0)); for (const y of [2.10, 2.50]) studs(m, D(y, .33, .085), D(y, y > 2.3 ? .67 : .73, .085), 4, out, .012); m.mat(PAINT, g3(.76)); for (const y of [1.28, 1.80]) nub(m, -3.33, -3.20, y, y + .11, .92, 1.06); m.mat(M.metal_bare, DARK); grab(m, [-3.27, 1.52, .22], [-3.27, 1.78, .22], [-.06, 0, 0]); nub(m, -3.52, -3.16, .60, .645, .10, 1.0); m.mat(PAINT, g3(.7)); for (const z of [.14, .96]) bar(m, [[-3.50, .62, z], [-3.24, 1.10, z]], .022);
    m.group(() => { m.move(-3.40, 1.72, -.56).rotZ(90); tyreFlat(m, .57, .33, { rim: .54 }); }); m.mat(PAINT, g3(.7)); bar(m, [[-3.24, 2.24, -.56], [-3.40, 2.36, -.56], [-3.58, 2.26, -.56]], .025); nub(m, -3.40, -3.20, 1.60, 1.84, -.68, -.44);
    // roof: base of the gun ring, air conditioning unit, jammer masts, stowage
    m.mat(PAINT, g3(.9)); m.lathe(-.80, 0, [[.72, 2.875], [.71, 2.90], [.665, 2.90], [.66, 2.945], [.56, 2.95], [.555, 2.89]], { seg: 24, hard: true }); m.mat(M.metal_bare, PIT); disc(m, [-.80, 2.888, 0], .56, 'y', 1, 24); m.mat(M.metal_bare, STEEL); m.group(() => { m.move(-.80, 0, 0); studRing(m, .69, 2.90, 20, .013, .014); });
    m.mat(PAINT, g3(.98)); prism(m, sym([[.34, .42], [-.06, .42]]), 2.87, sym([[.28, .38], [-.03, .38]]), 3.02, { bevel: .03 }); m.mat(M.metal_bare, PIT); for (let i = 0; i < 3; i++) tiles(m, .02 + i * .08, .06 + i * .08, 3.022, -.28, .28, 1, 1, { h: .003, gap: 0, b: .001 });
    m.mat(PAINT, g3(.8)); for (const [x, z] of [[.10, -.70], [-1.60, .74]]) m.lathe(x, z, [[.09, 2.87], [.08, 2.94], [.055, 2.95], [.055, 3.28], [.045, 3.32], [0, 3.33]], { seg: 8, hard: true }); whip(m, -2.92, 2.85, -.80, 2.2, [-.35, -.05]); whip(m, -2.92, 2.85, .80, 1.5, [-.2, .05]);
    m.mat(PAINT, g3(.72)); for (const x of [-1.72, -2.80]) bar(m, [[x, 2.87, -.80], [x, 3.10, -.80], [x, 3.10, .80], [x, 2.87, .80]], .018); for (const z of [-.80, .80]) bar(m, [[-1.72, 3.10, z], [-2.80, 3.10, z]], .018); roll(m, [-2.66, 3.05, -.62], [-2.66, 3.05, .60], .13, { tint: '#77774f', seed: 41 }); bag(m, -2.28, 2.945, -.42, .48, .28, .44, { tint: '#837b57', seed: 42, yaw: 12 }); crate(m, -1.90, 2.94, -.44, .30, .24, .46, { tint: '#6a7050', yaw: 4 }); jerry(m, -1.90, 2.94, -.02, { yaw: 86, tint: '#6d7150' }); flag(m, [[-2.44, 2.935, .295], [-1.98, 2.935, .295], [-1.98, 2.935, .625], [-2.44, 2.935, .625]], [0, 1, 0]);
    for (const e of [-1, 1]) number(m, '118', [.27 - .18 * e, 1.60, e * 1.257], [e, 0, 0], [0, 1, 0], [0, 0, e], .17);
    both(m, () => { tyre(m, XF, 1.06, TR, .39, { steer: true, rim: .54, lugs: 16 }); tyre(m, XR, 1.06, TR, .39, { rim: .54, lugs: 16 }); });
  }
  { // open ring mount with shield plates; the gunner stands in the ring
    const m = turret; m.mat(PAINT, g3(.92)).lathe(0, 0, [[.62, 0], [.62, .05], [.54, .055], [.54, 0]], { seg: 24, hard: true });
    const P = [[.66, .12], [.60, .42], [.16, .66], [-.40, .64]]; both(m, () => { for (let i = 0; i < 3; i++) { const a = P[i], b = P[i + 1], y1 = [.58, .60, .46][i], lean = (p, y) => [p[0] * (1 - .12 * y), y, p[1] * (1 - .10 * y)]; m.mat(PAINT, g3([1.03, .95, 1.04][i])); bricks(m, [lean(a, .05), lean(b, .05), lean(b, y1), lean(a, y1)], 1, 1, { h: .03, gap: .02, b: .01, out: [(a[0] + b[0]) / 2, .2, (a[1] + b[1]) / 2] }); m.face([lean(a, .05), lean(b, .05), lean(b, y1), lean(a, y1)]); { const o = [(a[0] + b[0]) / 2, .1, (a[1] + b[1]) / 2], n = norm(cross(sub(lean(b, .05), lean(a, .05)), [0, 1, 0])), s = dot(n, o) < 0 ? v3.mul(n, -1) : n; for (const y of [.12, y1 - .07]) studs(m, mad(lerp(lean(a, y), lean(b, y), .12), s, .03), mad(lerp(lean(a, y), lean(b, y), .88), s, .03), 4, s, .013); } }
      windowPane(m, [[.664, .30, .36], [.664, .30, .20], [.650, .45, .195], [.650, .45, .35]], [1, .2, .2]); m.mat(PAINT, g3(.75)); bar(m, [[.58, .08, .30], [.40, .05, .30]], .02, 3); });
    m.mat(PAINT, g3(.75)); bar(m, [[-.40, .10, .62], [-.66, .12, .30], [-.66, .12, -.30], [-.40, .10, -.62]], .022); m.cyl([.42, .02, 0], [.42, .34, 0], .055, .045, { seg: 7 });
  }
  { const m = gun; m.mat(PAINT, g3(.7)); nub(m, -.10, .12, -.10, -.05, -.09, .09); machineGun(m, 'nsv'); m.mat(M.metal_paint, '#6f7552'); bx(m, -.26, .06, -.16, .09, .08, .26, { bevel: .015 }); m.mat(M.metal_bare, DARK); bar(m, [[-.50, .02, -.07], [-.66, .02, -.12], [-.66, .02, .12], [-.50, .02, .07]], .016); }
  const mz = { part: 'gun', at: [1.16, .01, 0] };
  return {
    parts: { hull, turret, gun }, mounts: { turret: [-.80, 2.945, 0], gun: [.42, .40, 0] }, parents: { gun: 'turret' }, muzzles: { main: mz, roof: mz },
    exhaust: [[-1.0, .72, 1.24]], smokes: [], seats: [[-2.10, 2.96, .60, -90], [-2.10, 2.96, -.60, 90]], crewed: [{ part: 'turret', at: [-.10, -.10, 0] }], dims: { l: 6.5, w: 2.53, h: 2.88, clear: .62 },
  };
}

// =====================================================================================================================
// Technical: worn single-cab pick-up with a DShK on a post in the bed
// =====================================================================================================================
function technical() {
  const hull = new Model(), turret = new Model(), gun = new Model(), R = rng(79), XF = 1.60, XR = -1.33, TR = .39;
  const BODY = [M.carpaint, '#d6cdb9'], ODD = [M.carpaint, '#64868c'], PRIMER = [M.metal_paint, '#8b7a68'], BLACK = [M.plastic, '#46443f'], CHROME = [M.metal_bare, [1.35, 1.32, 1.25]], RUST = [M.metal_rust, rust(.95)];
  {
    const m = hull;
    // chassis, axles, exhaust, dark inside of the body
    m.mat(M.metal_bare, BURNT); both(m, () => bx(m, -2.36, 2.30, .44, .58, .34, .46, { bevel: .012 })); for (const x of [XF, XR]) m.cyl([x, TR, -.64], [x, TR, .64], .055, .055, { seg: 6, caps: false }); m.sphere(XR, TR, .02, .15, { seg: 8, rings: 5 }); m.cyl([-.40, .40, -.52], [-1.02, .40, -.52], .09, .09, { seg: 8 }); m.cyl([-1.02, .42, -.52], [-2.44, .40, -.58], .032, .032, { seg: 5 });
    m.mat(M.metal_bare, PIT); bx(m, -.68, 1.10, .46, 1.04, -.775, .775, { bevel: 0 }); bx(m, 1.10, 2.36, .62, .98, -.50, .50, { bevel: 0 });
    // side skins; depth follows the tumblehome, the taper of the bow and a few dents
    const dent = (x, y, a, b, r, d) => d * Math.exp(-((x - a) ** 2 + (y - b) ** 2) / (r * r)), side = e => (x, y) => .835 - Math.max(0, .74 - y) * .10 - (x > 1.9 ? (x - 1.9) ** 2 * .22 : 0) - (e > 0 ? dent(x, y, 2.02, .86, .16, .06) + dent(x, y, -2.05, .82, .20, .05) : dent(x, y, .30, .74, .22, .05) + dent(x, y, -.95, .90, .16, .05));
    both(m, () => {
      const z = side(m.flipZ ? -1 : 1), R3 = [0, .4, .75, 1], fl = [M.plastic, '#5d5a52'];
      m.mat(...(m.flipZ ? BODY : PRIMER)); archPlate(m, .985, 2.42, x => x > XF ? .60 : .50, x => 1.045 - Math.max(0, x - 1) * .055, z, [[XF, TR, .47]], { flare: .055, flareMat: fl, rows: R3, n: 9 });
      m.mat(...(m.flipZ ? BODY : ODD)); archPlate(m, -.30, .965, .50, 1.055, (x, y) => z(x, y) + .004, [], { lip: .04 }); m.face([[-.30, .50, z(-.3, .5)], [.965, .50, z(.965, .5)], [.965, .47, .70], [-.30, .47, .70]].reverse());
      m.mat(...BODY); archPlate(m, -.66, -.32, .50, 1.055, z, [], { lip: .04 }); archPlate(m, -2.42, -.72, x => x > XR ? .52 : .60, 1.05, z, [[XR, TR, .47]], { flare: .055, flareMat: fl, rows: R3, n: 9 });
      for (const x of [XF, XR]) wheelWell(m, x, TR, .47, .55, .80);
      // crease along the flank, sill, door handle, mirror
      m.mat(...(m.flipZ ? BODY : ODD)); wall(m, -.24, .92, .80, .845, .836, 1, 1, { h: .014, gap: 0, b: .010 }); m.mat(...BODY); wall(m, -2.38, -.76, .955, 1.0, .833, 1, 1, { h: .014, gap: 0, b: .010 }); m.mat(...BLACK); nub(m, -.22, -.06, .915, .95, .835, .862); m.mat(...RUST); wall(m, -.62, .96, .485, .53, .815, 1, 1, { h: .012, gap: 0, b: .006 });
      m.mat(...BLACK); bar(m, [[.78, 1.10, .80], [.80, 1.14, .92]], .016, 3); bx(m, .75, .82, 1.09, 1.30, .88, 1.06, { bevel: .018 });
      // front corner: headlight, indicator; tail light
      m.mat(...CHROME); bricks(m, [[2.405, .745, .40], [2.375, .745, .735], [2.36, .925, .725], [2.39, .925, .40]], 1, 1, { h: .018, gap: 0, b: .012, out: [1, 0, 0] }); m.mat(M.glass, [2.1, 2.05, 1.9]).face([[2.428, .765, .43], [2.415, .765, .62], [2.40, .905, .615], [2.413, .905, .43]].reverse()); m.mat(M.plastic, LENS_A).face([[2.413, .765, .635], [2.402, .765, .715], [2.388, .905, .71], [2.40, .905, .63]].reverse());
      m.mat(...BLACK); nub(m, -2.435, -2.40, .70, 1.0, .70, .825); m.mat(M.plastic, LENS_R); nub(m, -2.45, -2.43, .86, .985, .712, .813); m.mat(M.plastic, LENS_A); nub(m, -2.45, -2.43, .775, .85, .712, .813); m.mat(M.plastic, '#b9b3a4'); nub(m, -2.45, -2.43, .71, .765, .712, .813);
      // side bar, filler flap or jerry can bracket, a rusted-through spot
      m.mat(M.metal_paint, '#57564f'); bar(m, [[-.62, .50, .74], [-.56, .37, .90], [.90, .37, .90], [.98, .50, .74]], .030, 6); for (const x of [-.10, .46]) bar(m, [[x, .48, .60], [x, .37, .90]], .018, 4);
      const V = (x, y, h = .006) => [x, y, z(x, y) + h]; { const D = (x, y) => [x, y, .840 - Math.max(0, .74 - y) * .10]; flag(m, [D(.08, .60), D(.60, .60), D(.60, .74), D(.08, .74)], [0, 0, 1], .006); flag(m, [D(.08, .74), D(.60, .74), D(.60, .785), D(.08, .785)], [0, 0, 1], .006); } m.mat(...BODY); if (m.flipZ) { bricks(m, [V(-2.06, .80), V(-1.88, .80), V(-1.88, .96), V(-2.06, .96)], 1, 1, { h: .008, gap: 0, b: .004, out: [0, 0, 1] }); seam(m, [V(-2.07, .79), V(-1.87, .79), V(-1.87, .97), V(-2.07, .97), V(-2.07, .79)], [0, 0, 1], { w: .010, k: .3 }); }
      m.mat(...RUST); blot(m, (x, y) => V(x, y, .012), m.flipZ ? -2.30 : -1.93, m.flipZ ? .60 : .95, .07, .05, R, 8, [0, 0, 1]);
    });
    // snorkel on the right pillar, whip aerial on the left wing
    m.mat(...BLACK); bar(m, [[1.42, .98, .80], [1.24, 1.06, .86], [1.02, 1.12, .85], [.50, 1.74, .70], [.45, 1.90, .68]], .032, 6); bx(m, .39, .55, 1.88, 1.99, .62, .74, { bevel: .02 }); m.mat(M.metal_bare, PIT).face([[.553, 1.90, .725], [.553, 1.90, .635], [.553, 1.97, .635], [.553, 1.97, .725]]); whip(m, 1.18, 1.03, -.78, 1.35, [-.22, -.04], .008);
    // bonnet and wings: shoulders overhang the side skins
    const nose = [[.975, 1.115, 1.055, .62, .795, .838], [1.70, 1.085, 1.03, .61, .785, .838], [2.20, 1.035, .985, .59, .765, .815], [2.40, .965, .925, .57, .72, .765]].map(([x, y1, y0, a, b, c]) => loopP([[x, y0 - .14, .55], [x, y0 - .10, b], [x, y0, c], [x + .002, y1 - .022, b], [x, y1, a]]));
    m.mat(...BODY); skin(m, nose, { bevel: .018, drop: k => k === 'a' }); m.mat(M.carpaint, '#a9a294'); const H = (s, z, h = 0) => [1.02 + 1.30 * s, 1.112 - .03 * s - .055 * s * s + h, z]; for (const [a, b] of [[0, .5], [.5, 1]]) bricks(m, [H(a, -.60 + a * .03), H(b, -.60 + b * .03), H(b, .60 - b * .03), H(a, .60 - a * .03)], 1, 1, { h: .022, gap: -.03, b: .016, out: [0, 1, 0] });
    m.tint('#b3ac9d'); for (const z of [-.36, .36]) bricks(m, [H(.10, z - .05, .022), H(.88, z - .04, .022), H(.88, z + .04, .022), H(.10, z + .05, .022)], 1, 1, { h: .016, gap: 0, b: .014, out: [0, 1, 0] }); flag(m, [H(.27, -.27, .022), H(.49, -.27, .022), H(.49, .27, .022), H(.27, .27, .022)], [.05, 1, 0]);
    // grille, bumper, bull bar
    m.mat(M.metal_bare, PIT).face([[2.415, .70, .40], [2.415, .70, -.40], [2.40, .925, -.40], [2.40, .925, .40]]); m.mat(...CHROME); for (const y of [.75, .81, .87]) nub(m, 2.395, 2.435, y, y + .022, -.40, .40); m.mat(...BODY); nub(m, 2.36, 2.43, .665, .725, -.76, .76); m.mat(...BODY); nub(m, 2.39, 2.44, .74, .925, -.055, .055);
    m.mat(...PRIMER); skin(m, [loopP([[2.36, .44, .70], [2.32, .47, .835], [2.32, .62, .845], [2.36, .665, .76]]), loopP([[2.52, .46, .64], [2.42, .49, .81], [2.42, .61, .82], [2.53, .64, .66]])], { bevel: .016 }); m.mat(M.metal_bare, PIT).face([[2.533, .50, .24], [2.533, .50, -.24], [2.535, .59, -.24], [2.535, .59, .24]]);
    m.mat(M.metal_paint, '#5b5a55'); bar(m, [[2.50, .52, -.50], [2.60, .70, -.50], [2.58, 1.02, -.44], [2.58, 1.06, -.36], [2.58, 1.06, .36], [2.58, 1.02, .44], [2.60, .70, .50], [2.50, .52, .50]], .03, 6); bar(m, [[2.60, .80, -.49], [2.60, .80, .49]], .024, 5); for (const z of [-.18, .18]) bar(m, [[2.52, .60, z], [2.59, .74, z], [2.58, 1.06, z]], .022, 5);
    for (const z of [-.24, .24]) { lamp(m, 2.655, .93, z, .078, { len: .09, mat: M.metal_paint, tint: '#4d4c46', seg: 12 }); bar(m, [[2.60, .80, z], [2.60, .88, z]], .012, 3); } m.mat(M.metal_bare, DARK); for (const e of [-1, 1]) bar(m, [[2.36, .47, e * .52], [2.56, .45, e * .52], [2.56, .52, e * .52], [2.44, .54, e * .52]], .016, 4);
    // cab: solid greenhouse with glass laid into dark seals
    const lo = sym([[1.00, .70], [.90, .79], [-.66, .79]]), mid = sym([[.44, .57], [.36, .635], [-.54, .64]]), top = sym([[.34, .50], [.26, .56], [-.46, .56]]); m.mat(...BODY); skin(m, [[lo, 1.045], [mid, 1.735], [top, 1.795]].map(([o, y]) => o.map(p => [p[0], y, p[1]])), { bevel: .016, drop: k => k === 'a' });
    for (const z of [-.30, 0, .30]) tiles(m, -.40, .24, 1.793, z - .055, z + .055, 1, 1, { h: .012, gap: 0, b: .012 });
    const WS = (u, z, h = 0) => [1.00 - .56 * u + h * .776, 1.045 + .69 * u + h * .630, z], SG = (x, t, h = 0) => [x, 1.045 + .69 * t + h * .213, .79 - .15 * t + h * .977], RW = (t, z, h = 0) => [-.66 + .12 * t - h * .985, 1.045 + .69 * t + h * .17, z];
    m.mat(M.rubber, RUBBER).face([WS(.07, .70, .004), WS(.07, -.70, .004), WS(.95, -.575, .004), WS(.95, .575, .004)]); m.mat(M.glass, WIN).face([WS(.12, .665, .008), WS(.12, -.665, .008), WS(.90, -.55, .008), WS(.90, .55, .008)]); m.mat(M.rubber, RUBBER); for (const z of [.10, -.45]) bar(m, [WS(.06, z, .02), WS(.30, z + .36, .025)], .011, 3);
    m.mat(M.rubber, RUBBER).face([RW(.14, -.60, .004), RW(.14, .60, .004), RW(.84, .52, .004), RW(.84, -.52, .004)]); m.mat(M.glass, WIN).face([RW(.20, -.56, .008), RW(.20, .56, .008), RW(.78, .49, .008), RW(.78, -.49, .008)]);
    both(m, () => { m.mat(M.rubber, RUBBER).face([SG(-.27, .07, .004), SG(.83, .07, .004), SG(.37, .93, .004), SG(-.27, .93, .004)]); m.mat(M.glass, WIN).face([SG(-.22, .13, .008), SG(.74, .13, .008), SG(.35, .87, .008), SG(-.22, .87, .008)]); m.mat(...(m.flipZ ? BODY : ODD)); bricks(m, [SG(.60, .07), SG(.64, .07), SG(.34, .93), SG(.30, .93)], 1, 1, { h: .018, gap: 0, b: .006, out: [0, .2, 1] }); });
    // light rack on the roof with a bedroll and a folded blanket
    m.mat(M.metal_paint, '#5b5a55'); for (const x of [-.34, .16]) bar(m, [[x, 1.79, -.50], [x, 1.85, -.47], [x, 1.85, .47], [x, 1.79, .50]], .014, 4); for (const z of [-.44, .44]) bar(m, [[-.42, 1.862, z], [.24, 1.862, z]], .012, 4); roll(m, [.10, 1.925, -.40], [.06, 1.925, .10], .062, { tint: '#7c4f3d', seed: 71, straps: 2, n: 3 }); bag(m, -.16, 1.868, .24, .36, .075, .34, { tint: '#6d7466', seed: 72, yaw: 8 });
    both(m, () => { const z = side(m.flipZ ? -1 : 1), zz = x => z(x, 1.05) + .003; for (const [a, b, mt] of [[-.66, -.31, BODY], [-.30, .965, m.flipZ ? BODY : ODD], [.965, 1.06, BODY]]) m.mat(...mt).face([[a, 1.054, zz(a)], [b, 1.054, zz(b)], [b, 1.058, .775], [a, 1.058, .775]]); m.mat(...BODY).face([[-.72, 1.054, .84], [-.66, 1.054, .84], [-.66, 1.058, .60], [-.72, 1.058, .60]]); });
    // bed: planked floor, inner walls, top rails, wheel boxes, front rack with a tarpaulin
    m.mat(M.wood_old, [.95, .9, .84]); tiles(m, -2.42, -.74, .715, -.75, .75, 1, 6, { h: .022, gap: .02, b: .006, vary: .12, R }); m.mat(M.metal_bare, PIT).face([[-2.42, .715, .76], [-.74, .715, .76], [-.74, .715, -.76], [-2.42, .715, -.76]]);
    both(m, () => { m.mat(M.carpaint, '#b7af9f').face([[-2.42, .73, .765], [-2.42, 1.05, .765], [-.72, 1.05, .765], [-.72, .73, .765]]); m.mat(...BODY); bx(m, -2.42, -.72, 1.035, 1.075, .75, .85, { bevel: .012 }); m.mat(M.carpaint, '#b7af9f'); bx(m, XR - .42, XR + .42, .73, .96, .54, .77, nb(.03)); m.mat(...BODY); nub(m, -2.42, -2.36, .60, 1.05, .73, .83); });
    m.mat(...BODY); bx(m, -.77, -.71, .73, 1.075, -.76, .76, nb(.012)); m.mat(M.metal_paint, '#5b5a55'); bar(m, [[-.80, .90, -.72], [-.80, 1.72, -.66], [-.80, 1.80, -.56], [-.80, 1.80, .56], [-.80, 1.72, .66], [-.80, .90, .72]], .026, 5); bar(m, [[-.80, 1.42, -.68], [-.80, 1.42, .68]], .02, 4); for (const z of [-.24, .24]) bar(m, [[-.80, 1.07, z], [-.80, 1.80, z]], .018, 4);
    roll(m, [-.90, 1.56, -.70], [-.90, 1.56, .68], .13, { tint: '#7d8468', seed: 51, straps: 3 }); m.mat(...PRIMER); bx(m, -2.52, -2.43, .50, .62, -.80, .80, { bevel: .014 }); m.mat(...BODY); nub(m, -2.43, -2.38, .60, .72, -.72, .72); m.mat(M.rubber, RUBBER); both(m, () => slabZ(m, [[-1.82, .56], [-1.85, .56], [-1.89, .20], [-1.86, .20]], .60, .84, { bevel: 0 }));
    // load: ammunition boxes, jerry cans, spare wheel, sandbags at the tail
    crate(m, -1.02, .74, -.56, .40, .30, .30, { tint: '#6d7350', yaw: 4 }); crate(m, -1.04, 1.04, -.55, .36, .20, .28, { tint: '#75704c', yaw: -7 }); jerry(m, -.92, .74, .32, { yaw: 88, tint: '#74784f' }); jerry(m, -.93, .74, .56, { yaw: 94, tint: '#8d4a34' }); crate(m, -2.10, .74, .50, .46, .22, .30, { tint: '#8d8574', mat: M.wood_new, yaw: 6 });
    m.group(() => { m.move(-2.02, .98, -.44).rotX(-24).rotZ(8); tyreFlat(m, .38, .22, { rim: .56, mat: M.metal_paint, tint: '#a8a293', lugs: 12 }); }); for (let i = 0; i < 3; i++) bag(m, -2.34, .735 + (i > 1 ? .15 : 0), .52 - i * .42 + (i > 1 ? .36 : 0) - .16, .24, .17, .46, { mat: M.burlap, tint: ['#9c8e6c', '#8f8462', '#96896a'][i], yaw: (R() - .5) * 14, seed: 60 + i, seg: 7 });
    // gun post welded to the floor
    m.mat(M.metal_paint, '#66675a'); bx(m, -1.86, -1.14, .735, .755, -.36, .36, nb(.006)); for (const a of [45, 135, 225, 315]) bar(m, [[-1.50 + Math.cos(a * RAD) * .42, .75, Math.sin(a * RAD) * .42], [-1.50 + Math.cos(a * RAD) * .05, 1.26, Math.sin(a * RAD) * .05]], .026, 5); m.cyl([-1.50, .74, 0], [-1.50, 1.42, 0], .055, .05, { seg: 8, caps: false }); m.lathe(-1.50, 0, [[.09, 1.33], [.09, 1.39], [.05, 1.42]], { seg: 8, hard: true });
    both(m, () => { tyre(m, XF, .725, TR, .25, { steer: true, style: 'steel', mat: M.metal_paint, tint: '#c9c3b4', rim: .56, tread: .024 }); tyre(m, XR, .725, TR, .25, { style: 'steel', mat: M.metal_paint, tint: '#c9c3b4', rim: .56, tread: .024 }); });
  }
  { // pivoting mount: head, fork, home-made shield, counterweight bar for the gunner. Origin on the post
    const m = turret; m.mat(M.metal_paint, '#5d5f50').lathe(0, 0, [[.085, 0], [.085, .07], [.05, .10], [.045, .30]], { seg: 8, hard: true }); for (const e of [-1, 1]) bar(m, [[0, .26, 0], [.06, .34, e * .10], [.10, .56, e * .10]], .028, 4); bar(m, [[-.05, .20, 0], [-.42, .30, 0], [-.56, .42, 0]], .022, 4);
    const S = (y, z) => [.52 - (y - .10) * .20, y, z], P = [[.12, .085], [.08, .50], [.22, .60], [.80, .60], [.96, .46], [.96, .085]];
    for (const [e, mt] of [[1, [M.metal_paint, '#7b7d5e']], [-1, [M.metal_rust, rust(.96)]]]) { const f = P.map(([y, z]) => S(y, e * z)); m.mat(...mt); m.poly([...f, ...f.map(p => [p[0] - .025, p[1], p[2]])], [[0, 1, 2, 3, 4, 5], [11, 10, 9, 8, 7, 6], ...[0, 1, 2, 3, 4, 5].map(i => [i, i + 6, (i + 1) % 6 + 6, (i + 1) % 6])].map(q => e > 0 ? q.slice().reverse() : q), { bevel: .006 }); m.mat(M.metal_bare, STEEL); for (const [y0, z0, y1, z1, n] of [[.15, .12, .15, .46, 3], [.26, .55, .78, .55, 5], [.91, .13, .91, .43, 3]]) studs(m, mad(S(y0, e * z0), [1, .2, 0], .002), mad(S(y1, e * z1), [1, .2, 0], .002), n, [1, .2, 0], .014); m.mat(M.metal_bare, DARK); bar(m, [[.10, .40, e * .10], [S(.40, 0)[0] - .03, .42, e * .24]], .018, 4); bricks(m, [S(.20, e * .16), S(.20, e * .40), S(.30, e * .40), S(.30, e * .16)], 1, 1, { h: .02, gap: 0, b: .01, out: [1, .2, 0] }); }
    const q = [S(1.0, -.11), S(1.0, .11), S(.70, .11), S(.70, -.11)]; m.mat(M.metal_paint, '#8a8566'); bricks(m, q, 1, 1, { h: .025, gap: 0, b: .008, out: [1, .2, 0] }); m.face(q.map(p => [p[0] - .027, p[1], p[2]]));
  }
  { const m = gun; machineGun(m, 'dshk'); m.mat(M.metal_paint, '#6a6e4c'); bx(m, -.32, .02, -.20, .06, -.34, -.14, { bevel: .016 }); m.mat(M.metal_bare, '#c8a868'); for (let i = 0; i < 4; i++) nub(m, -.20 + i * .008, -.10 + i * .008, .05 + i * .012 - (i === 3 ? .02 : 0), .075 + i * .012, -.20 + i * .035, -.175 + i * .035); m.mat(M.metal_bare, DARK); bar(m, [[-.54, .02, -.05], [-.70, .06, -.11], [-.70, -.06, -.11]], .018, 4); bar(m, [[-.54, .02, .05], [-.70, .06, .11], [-.70, -.06, .11]], .018, 4); bar(m, [[.10, .06, 0], [.10, .19, 0]], .012, 3); }
  return {
    parts: { hull, turret, gun }, mounts: { turret: [-1.50, 1.41, 0], gun: [.10, .54, 0] }, parents: { gun: 'turret' }, muzzles: { main: { part: 'gun', at: [1.16, 0, 0] } },
    exhaust: [[-2.46, .40, -.58]], smokes: [], seats: [[-1.95, 1.09, .78, -90], [-1.10, 1.09, .78, -90], [-1.15, 1.09, -.78, 90]], crewed: [{ part: 'turret', at: [-.84, .26, 0] }], dims: { l: 5.0, w: 1.72, h: 1.80, clear: .30 },
  };
}

// =====================================================================================================================
// UAZ-469 of the raiders: open top, front doors gone, PKM on the roll bar
// =====================================================================================================================
function rebel4x4() {
  const hull = new Model(), turret = new Model(), gun = new Model(), R = rng(469), XF = 1.20, XR = -1.18, TR = .39;
  const OLIVE = [M.metal_paint, '#a89e74'], OLIVE2 = [M.metal_paint, '#9d946a'], SAND = [M.metal_paint, '#b8a67c'], RED = [M.metal_paint, '#846a5a'], STEELP = [M.metal_paint, '#55564b'], SEAT = [M.canvas, '#6a5540'];
  {
    const m = hull;
    // ladder frame, axles, belly
    m.mat(M.metal_bare, BURNT); both(m, () => bx(m, -1.86, 1.86, .42, .54, .34, .44, { bevel: .012 })); for (const x of [XF, XR]) { m.cyl([x, TR, -.62], [x, TR, .62], .055, .055, { seg: 6, caps: false }); m.sphere(x, TR, x > 0 ? -.12 : 0, .14, { seg: 8, rings: 5 }); } bx(m, -.42, .22, .34, .54, -.30, .34, { bevel: .03 });
    m.mat(M.metal_bare, PIT); bx(m, .74, 1.80, .52, 1.06, -.50, .50, { bevel: 0 });
    // tub: floor, inner walls, bulkhead
    m.mat(M.metal_paint, '#5e5a4c').face([[-1.70, .60, .80], [.70, .60, .80], [.70, .60, -.80], [-1.70, .60, -.80]]); m.mat(M.metal_paint, '#6a6c4e'); m.face([[.68, .60, -.80], [.68, .60, .80], [.68, 1.24, .80], [.68, 1.24, -.80]].reverse()); m.face([[-1.68, .60, .80], [-1.68, .60, -.80], [-1.68, 1.20, -.80], [-1.68, 1.20, .80]].reverse());
    const side = (x, y) => .835 - Math.max(0, .72 - y) * .06 - (x > 1.5 ? (x - 1.5) ** 2 * .25 : 0) - (y > .96 ? (y - .96) * .10 : 0);
    both(m, () => {
      const L = m.flipZ;
      // front wing, rear quarter with the wheel arches, sill, rear door
      m.mat(...(L ? OLIVE : RED)); archPlate(m, .60, 1.84, x => x > XF ? .64 : .54, 1.075, side, [[XF, TR + .02, .475]], { rows: [0, .5, 1], n: 8 }); m.mat(...OLIVE); archPlate(m, .565, .60, .54, 1.24, side, [], { lip: 0 }); bricks(m, [[.60, 1.075, .82], [.745, 1.075, .82], [.72, 1.25, .80], [.60, 1.25, .80]], 1, 1, { h: .012, gap: 0, b: .006 });
      m.mat(...OLIVE2); archPlate(m, -1.74, -.98, x => x > XR ? .54 : .66, 1.20, side, [[XR, TR + .02, .475]], { rows: [0, .5, 1], n: 8 }); m.mat(...(L ? OLIVE : SAND)); archPlate(m, -.965, -.30, .54, 1.20, (x, y) => side(x, y) + .006 - (x < -.72 ? 0 : 0), [[XR, TR + .02, .475]], { rows: [0, .6, 1] }); m.mat(...OLIVE); archPlate(m, -.285, -.20, .54, 1.20, side, [], { lip: 0 }); archPlate(m, -.20, .565, .54, .64, side, [], { lip: .06 });
      for (const x of [XF, XR]) wheelWell(m, x, TR + .02, .475, .52, .80);
      // tub rim, inner skin, wheel box used as a seat
      m.mat(...OLIVE); bx(m, -1.74, -.20, 1.185, 1.215, .755, .835, { bevel: .010 }); m.mat(M.metal_paint, '#6a6c4e').face([[-1.72, .60, .765], [-1.72, 1.20, .765], [-.20, 1.20, .765], [-.20, .60, .765]]); bx(m, XR - .46, XR + .46, .60, .88, .50, .77, nb(.025)); m.face([[-.20, .60, .765], [-.20, 1.20, .765], [-.20, 1.20, .83], [-.20, .60, .83]].reverse());
      m.mat(...STEELP); nub(m, -.42, -.32, 1.06, 1.10, .83, .862); for (const y of [.74, 1.02]) nub(m, -.32, -.26, y, y + .08, .83, .86); m.mat(M.metal_rust, rust(.91)); wall(m, -.92, .54, .515, .555, .815, 1, 1, { h: .012, gap: 0, b: .006 });
      const T = (x, y, h = .008) => [x, y, side(x, y) + h], o = [0, 0, 1]; m.mat(...OLIVE2); bricks(m, [T(-1.70, 1.055, .002), T(-1.02, 1.055, .002), T(-1.02, 1.09, .002), T(-1.70, 1.09, .002)], 1, 1, { h: .014, gap: 0, b: .012, out: o }); bricks(m, [T(-1.70, .98, .002), T(-1.55, .98, .002), T(-1.55, 1.015, .002), T(-1.70, 1.015, .002)], 1, 1, { h: .012, gap: 0, b: .010, out: o });
      m.mat(...(L ? OLIVE : SAND)); for (const y of [.86, .97]) bricks(m, [T(L ? -.70 : -.74, y, .008), T(-.36, y, .008), T(-.36, y + .04, .008), T(L ? -.70 : -.74, y + .04, .008)], 1, 1, { h: .012, gap: 0, b: .012, out: o });
      flag(m, [T(-.68, .625, .008), T(-.345, .625, .008), T(-.345, .825, .008), T(-.68, .825, .008)], o, .005);
      m.mat(M.metal_paint, '#6f7253'); studs(m, T(-1.72, 1.16, .001), T(-1.0, 1.16, .001), 7, o, .011, .011); studs(m, T(-.94, 1.16, .008), T(-.34, 1.16, .008), 6, o, .011, .011); for (const x of [-1.62, -1.34, -1.06, -.78, -.50]) eye(m, T(x, 1.125, .004), [1, 0, 0], o, .05);
      m.mat(...(L ? OLIVE : RED)); studs(m, T(.64, 1.05, .001), T(1.62, 1.05, .001), 8, o, .012, .011); studs(m, T(.64, .60, .001), T(.64, 1.0, .001), 4, o, .012, .011); hinge(m, T(.585, .72, .002), T(.585, .82, .002), o, .016, .03); hinge(m, T(.585, .98, .002), T(.585, 1.08, .002), o, .016, .03);
      m.mat(...OLIVE); latch(m, [1.44, 1.185, .605], [0, 1, 0], [0, .2, 1], .10, .035); latch(m, [.92, 1.205, .655], [0, 1, 0], [0, .2, 1], .10, .035); studs(m, [.76, 1.10, .835], [.62, 1.10, .835], 2, [0, .6, .8], .011);
      // wing top, headlight in the front panel, side lamp on the wing
      m.mat(...(L ? OLIVE : RED)); skin(m, [[[.60, 1.075, .56], [.60, 1.10, .58], [.60, 1.10, .80], [.60, 1.07, .835]], [[1.52, 1.075, .52], [1.52, 1.10, .54], [1.52, 1.095, .79], [1.52, 1.065, .83]], [[1.84, 1.03, .50], [1.86, 1.06, .52], [1.86, 1.055, .76], [1.84, 1.02, .805]]], { bevel: .010 });
      lamp(m, 1.90, .90, .60, .105, { len: .08, mat: M.metal_bare, tint: STEEL }); m.mat(M.metal_paint, '#5d5f4a'); m.group(() => { m.move(1.74, 0, .69); m.lathe(0, 0, [[.052, 1.075], [.048, 1.10], [.040, 1.112]], { seg: 10, hard: true }); m.mat(M.plastic, LENS_A).lathe(0, 0, [[.038, 1.108], [.032, 1.138], [0, 1.146]], { seg: 10 }); });
      m.mat(...STEELP); nub(m, -1.795, -1.755, .93, 1.115, .69, .80); m.mat(M.plastic, LENS_R); nub(m, -1.808, -1.79, 1.03, 1.105, .70, .79); m.mat(M.plastic, LENS_A); nub(m, -1.808, -1.79, .945, 1.02, .70, .79);
      m.mat(...STEELP); bar(m, [[.60, 1.26, .80], [.62, 1.36, .94]], .014, 3); m.mat(M.plastic, '#46443f'); bx(m, .59, .65, 1.32, 1.50, .88, 1.06, { bevel: .015 });
      // front seats: cushion and back rest on frames
      m.mat(...SEAT); bx(m, -.22, .28, .82, .95, .16, .62, { bevel: .045 }); m.group(() => { m.move(-.24, .90, .39).rotZ(10); bx(m, -.07, .07, 0, .56, -.23, .23, { bevel: .045 }); }); m.mat(...STEELP); nub(m, -.18, .24, .60, .84, .20, .58);
      // roll bar stay
      m.mat(...STEELP); bar(m, [[-.42, 1.78, .60], [-1.40, 1.22, .74]], .024, 5);
    });
    // bonnet, front panel with its slots, bumper with tow hooks
    m.mat(...OLIVE); skin(m, [loopP([[.70, 1.06, .60], [.70, 1.20, .66], [.70, 1.27, .60], [.70, 1.30, .44]]), loopP([[1.40, 1.06, .56], [1.40, 1.18, .60], [1.40, 1.245, .54], [1.40, 1.27, .40]]), loopP([[1.84, 1.02, .50], [1.86, 1.11, .54], [1.84, 1.175, .48], [1.82, 1.195, .36]])], { bevel: .022 });
    skin(m, [loopP([[1.80, .64, .72], [1.80, .70, .78], [1.80, 1.03, .78], [1.80, 1.09, .52]]), loopP([[1.89, .66, .68], [1.89, .72, .74], [1.89, .99, .74], [1.88, 1.07, .50]])], { bevel: .016 }); m.mat(M.metal_bare, PIT); for (let i = 0; i < 8; i++) for (const y of [.74, .90]) m.face([[1.893, y, .40 - i * .105], [1.893, y, .335 - i * .105], [1.891, y + .13, .335 - i * .105], [1.891, y + .13, .40 - i * .105]]);
    m.mat(...STEELP); bx(m, 1.93, 2.00, .52, .65, -.80, .80, { bevel: .016 }); both(m, () => { nub(m, 1.84, 1.95, .54, .62, .34, .44); m.mat(M.metal_bare, STEEL); bar(m, [[1.99, .60, .36], [2.07, .60, .36], [2.07, .60, .44], [1.99, .60, .44]], .018); m.mat(...STEELP); nub(m, 1.20, 1.28, 1.15, 1.21, .58, .63); });
    m.mat(M.metal_paint, '#a7a38f'); bricks(m, [[2.004, .54, .22], [2.004, .54, -.22], [2.004, .635, -.22], [2.004, .635, .22]], 1, 1, { h: .006, gap: 0, b: .004, out: [1, 0, 0] }); m.mat(...OLIVE); studs(m, [1.895, .68, -.64], [1.895, .68, .64], 9, [1, 0, 0], .012, .011); studs(m, [1.888, 1.055, -.44], [1.888, 1.055, .44], 7, [1, .2, 0], .012, .011); hinge(m, [.735, 1.285, -.40], [.735, 1.285, -.28], [.2, 1, 0], .016, .05); hinge(m, [.735, 1.285, .28], [.735, 1.285, .40], [.2, 1, 0], .016, .05); m.mat(M.metal_bare, DARK); grab(m, [1.80, 1.205, -.06], [1.80, 1.205, .06], [.02, .035, 0], .010);
    m.mat(M.metal_paint, '#68694a'); for (const z of [-.22, .22]) bricks(m, [[.78, 1.297, z + .04], [1.76, 1.205, z + .04], [1.76, 1.205, z - .04], [.78, 1.297, z - .04]], 1, 1, { h: .014, gap: 0, b: .012, out: [0, 1, 0] });
    flag(m, [[1.13, 1.2816, -.345], [1.39, 1.2704, -.345], [1.39, 1.2704, .345], [1.13, 1.2816, .345]], [.04, 1, 0]);
    // cowl, windscreen frame with two panes, dashboard, steering wheel
    m.mat(...OLIVE); skin(m, [[[.56, 1.10, -.80], [.56, 1.27, -.79], [.56, 1.27, .79], [.56, 1.10, .80]], [[.74, 1.06, -.78], [.74, 1.265, -.66], [.74, 1.265, .66], [.74, 1.06, .78]]], { bevel: .012 }); const W = (u, z, h = 0) => [.64 - .17 * u + h * .96, 1.27 + .56 * u + h * .29, z];
    m.mat(...OLIVE2); bar(m, [W(0, -.74), W(.94, -.70), W(1, -.62), W(1, .62), W(.94, .70), W(0, .74)], .026, 5); bar(m, [W(0, 0), W(1, 0)], .02, 4); bar(m, [W(.03, -.72), W(.03, .72)], .024, 4); m.mat(M.glass, [1.85, 1.95, 1.85]); const pane = q => { const n = q.map(p => [p[0] - .008, p[1] - .002, p[2]]), f = dot(cross(sub(q[1], q[0]), sub(q[2], q[0])), [1, .3, 0]) > 0; m.face(f ? q : q.slice().reverse()); m.face(f ? n.slice().reverse() : n); };
    pane([W(.02, .01, .004), W(.02, .735, .004), W(.94, .698, .004), W(.985, .635, .004), W(.985, .01, .004)]); // the driver's pane is shot out, shards are left in the frame
    for (const s of [[[.02, -.735], [.02, -.46], [.14, -.60], [.36, -.722]], [[.02, -.02], [.02, -.24], [.17, -.10], [.30, -.02]], [[.985, -.02], [.80, -.02], [.90, -.17], [.985, -.33]], [[.94, -.698], [.74, -.706], [.86, -.60], [.985, -.52], [.985, -.635]]]) pane(s.map(([u, z]) => W(u, z, .004)));
    m.mat(M.rubber, RUBBER); for (const e of [-1, 1]) bar(m, [W(.06, e * .30, .02), W(.52, e * .52, .03)], .010, 3); m.mat(M.metal_paint, '#5d5f4b'); bx(m, .44, .58, 1.02, 1.24, -.76, .76, { bevel: .02 }); m.mat(M.plastic, '#2e2d2a'); for (const [z, r] of [[-.12, .05], [0, .038], [.10, .038]]) disc(m, [.437, 1.15, z], r, 'x', -1, 9); m.mat(M.metal_paint, '#4b4d3c'); bricks(m, [[.438, 1.06, .22], [.438, 1.06, .66], [.438, 1.19, .66], [.438, 1.19, .22]], 1, 1, { h: .012, gap: 0, b: .01, out: [-1, 0, 0] }); m.mat(M.rubber, RUBBER); tiles(m, -.10, .50, .602, .10, .74, 1, 1, { h: .012, gap: 0, b: .02 }); tiles(m, -.10, .50, .602, -.74, -.10, 1, 1, { h: .012, gap: 0, b: .02 }); m.mat(M.rubber, RUBBER); m.group(() => { m.move(.30, 1.16, -.39).rotZ(28); m.tube(Array.from({ length: 10 }, (_, i) => [0, Math.cos(i / 10 * 2 * Math.PI) * .20, Math.sin(i / 10 * 2 * Math.PI) * .20]), .016, { seg: 4, closed: true }); bar(m, [[0, 0, -.18], [0, 0, .18]], .014, 3); bar(m, [[0, 0, 0], [.22, -.08, 0]], .018, 4); }); m.mat(...STEELP); bar(m, [[.12, .60, .02], [.06, 1.02, .02]], .014, 4);
    // rear bench, roll bar with the gun socket
    m.mat(...SEAT); bx(m, -1.02, -.62, .80, .92, -.50, .50, { bevel: .04 }); m.group(() => { m.move(-1.04, .88, 0).rotZ(9); bx(m, -.06, .06, 0, .46, -.50, .50, { bevel: .04 }); }); m.mat(...STEELP); nub(m, -1.0, -.66, .60, .82, -.44, .44);
    m.mat(...STEELP); bar(m, [[-.40, .62, -.72], [-.40, 1.66, -.70], [-.40, 1.79, -.60], [-.40, 1.79, .60], [-.40, 1.66, .70], [-.40, .62, .72]], .032, 6); m.cyl([-.40, 1.76, 0], [-.40, 1.86, 0], .055, .045, { seg: 7 });
    // stern: tailgate, spare wheel, jerry can, folded top, bumper corners
    m.mat(...OLIVE2); bx(m, -1.76, -1.70, .58, 1.21, -.80, .80, { bevel: .014 }); m.tint('#6b6e4c'); bricks(m, [[-1.762, .66, -.72], [-1.762, .66, .72], [-1.762, 1.14, .72], [-1.762, 1.14, -.72]], 2, 1, { h: .014, gap: .05, b: .012, out: [-1, 0, 0] }); m.group(() => { m.move(-1.90, .98, .26).rotZ(90); tyreFlat(m, .385, .22, { rim: .56, mat: M.metal_paint, tint: '#8a8a68', lugs: 12 }); }); m.mat(...STEELP); bar(m, [[-1.76, .74, -.70], [-1.98, .74, -.70], [-1.98, .74, -.30], [-1.76, .74, -.30]], .018); m.mat(...OLIVE2); for (const z of [-.76, -.22, .60]) hinge(m, [-1.762, .60, z], [-1.762, .60, z + .10], [-1, 0, 0], .016, .04); for (const z of [-.79, .79]) latch(m, [-1.765, 1.10, z * .965], [0, 1, 0], [-1, 0, 0], .10, .035); studs(m, [-1.764, 1.18, -.68], [-1.764, 1.18, .68], 9, [-1, 0, 0], .011, .011); m.mat(M.metal_bare, STEEL); bar(m, [[-1.79, .56, .50], [-1.90, .56, .50], [-1.90, .56, .40], [-1.79, .56, .40]], .016, 4); jerry(m, -1.87, .75, -.50, { yaw: 90, tint: '#74784f' }); both(m, () => bx(m, -1.86, -1.76, .50, .62, .52, .80, { bevel: .016 }));
    roll(m, [-1.58, 1.31, -.74], [-1.58, 1.31, .74], .12, { tint: '#7c7a58', seed: 71, straps: 3 }); m.mat(...STEELP); for (const e of [-1, 1]) bar(m, [[-1.40, 1.21, e * .79], [-1.62, 1.42, e * .79], [-1.70, 1.42, e * .70]], .016, 4);
    // what the raiders carry: net on the bonnet, ammunition box and bag in the back, shovel and pan on the flank
    roll(m, [.98, 1.38, -.42], [1.02, 1.38, .40], .11, { tint: '#6f7450', seed: 72 }); crate(m, -1.32, .62, -.28, .34, .24, .40, { tint: '#6d7350', yaw: 5 }); bag(m, -1.36, .62, .26, .40, .34, .38, { tint: '#8a7a58', yaw: -10, seed: 73 }); m.mat(M.wood_old, [.86, .80, .70]).cyl([-.98, 1.13, -.865], [-.20, 1.13, -.865], .018, .018, { seg: 4 }); m.mat(M.metal_bare, DARK); m.group(() => { m.scale(1, 1, -1); bricks(m, [[-1.24, 1.05, .845], [-.98, 1.05, .845], [-.98, 1.19, .84], [-1.24, 1.19, .84]], 1, 1, { h: .03, gap: 0, b: .015 }); });
    whip(m, -1.62, 1.20, .70, 1.5, [-.28, .06], .011);
    both(m, () => { tyre(m, XF, .725, TR, .22, { steer: true, style: 'steel', mat: M.metal_paint, tint: '#8a8a68', rim: .54, tread: .026 }); tyre(m, XR, .725, TR, .22, { style: 'steel', mat: M.metal_paint, tint: '#8a8a68', rim: .54, tread: .026 }); });
  }
  { const m = turret; m.mat(...STEELP).cyl([0, 0, 0], [0, .10, 0], .038, .03, { seg: 6, caps: false }); for (const e of [-1, 1]) bar(m, [[0, .07, 0], [.02, .16, e * .05]], .016, 4); }
  { const m = gun; m.group(() => { m.scale(1.12); machineGun(m, 'pk'); }); m.mat(M.metal_paint, '#6d7350'); bx(m, -.10, .10, -.20, -.05, .04, .16, { bevel: .014 }); m.mat(M.metal_bare, '#c8a868'); nub(m, -.02, .06, -.06, .02, .035, .07); m.mat(M.metal_bare, DARK); bar(m, [[.40, -.02, -.02], [.62, -.05, -.05]], .010, 3); bar(m, [[.40, -.02, .02], [.62, -.05, .05]], .010, 3); }
  return {
    parts: { hull, turret, gun }, mounts: { turret: [-.40, 1.85, 0], gun: [.02, .20, 0] }, parents: { gun: 'turret' }, muzzles: { main: { part: 'gun', at: [.89, .02, 0] } },
    exhaust: [[-1.84, .42, -.50]], smokes: [], seats: [[0, .97, .39, 0], [-.84, .94, .28, 0], [-1.24, .90, .64, 180], [-1.24, .90, -.64, 180], [-1.62, 1.22, 0, 180]], crewed: [[0, .97, -.39], { part: 'turret', at: [-.52, -.28, 0] }], dims: { l: 4.03, w: 1.79, h: 1.83, clear: .30 },
  };
}

// =====================================================================================================================
// Land drone: tracked carrier for an explosive charge, home-made
// =====================================================================================================================
const DRONE_GEAR = { z: .375, w: .18, t: .022, r: .088, ww: .8, xs: [.46, .23, 0, -.23, -.46], idler: [.68, .235, .095], sprocket: [-.68, .235, .10], teeth: 9, rollers: [[-.24, .335, .035], [.24, .335, .035]], sag: .012, hub: .36, rim: .74, seg: 10 };
function landdrone() {
  const m = new Model(); trackedGear(m, DRONE_GEAR);
  // welded tub, sloped nose with a push bar, deck over the tracks with bent ends
  m.mat(PAINT); skin(m, [[-.70, .16, .40], [-.66, .12, .40], [.46, .12, .40], [.72, .26, .40]].map(([x, y0, y1]) => [[x, y0, -.27], [x, y1, -.27], [x, y1, .27], [x, y0, .27]]), { bevel: .014 }); m.mat(PAINT, g3(.96)); bx(m, -.76, .74, .385, .415, -.475, .475, { bevel: .010 });
  m.mat(M.metal_paint, '#4f5143'); bar(m, [[.66, .22, -.21], [.86, .235, -.21], [.88, .24, -.17], [.88, .24, .17], [.86, .235, .21], [.66, .22, .21]], .013, 5); bar(m, [[-.68, .27, -.10], [-.78, .27, -.08], [-.78, .27, .08], [-.68, .27, .10]], .012, 4); m.mat(PAINT, g3(.92)); bricks(m, [[-.701, .19, -.20], [-.701, .19, .20], [-.701, .36, .20], [-.701, .36, -.20]], 1, 1, { h: .010, gap: 0, b: .008, out: [-1, 0, 0] }); studs(m, [-.711, .345, -.18], [-.711, .345, .18], 5, [-1, 0, 0], .008, .006); studs(m, [-.711, .205, -.18], [-.711, .205, .18], 5, [-1, 0, 0], .008, .006);
  both(m, () => { m.mat(PAINT, g3(.93)); slabZ(m, [[.73, .39], [.73, .415], [.84, .33], [.82, .31]], .28, .475, { bevel: 0 }); slabZ(m, [[-.75, .39], [-.75, .415], [-.84, .34], [-.82, .32]], .28, .475, { bevel: 0 });
    // bent lip of the deck with its screws, scuffed to rust on the corners; weld seams on the deck
    m.mat(PAINT, g3(.86)); wall(m, -.70, .68, .335, .388, .470, 3, 1, { h: .012, gap: .012, b: .006 }); m.mat(M.metal_rust, rust(.80)); nub(m, .60, .68, .333, .36, .474, .487); nub(m, -.70, -.60, .335, .362, .474, .487); m.mat(M.metal_bare, STEEL); studs(m, [-.66, .366, .482], [.64, .366, .482], 9, [0, 0, 1], .009, .007); studs(m, [-.72, .415, .464], [.70, .415, .464], 13, [0, 1, 0], .008, .006); studs(m, [.73, .415, .06], [.73, .415, .44], 4, [0, 1, 0], .008, .006); studs(m, [-.748, .415, .06], [-.748, .415, .44], 4, [0, 1, 0], .008, .006);
    seam(m, [[-.74, .415, .292], [.72, .415, .292]], [0, 1, 0], { k: .62, w: .008, h: .002 });
    flag(m, [[-.42, .415, .315], [-.02, .415, .315], [-.02, .415, .452], [-.42, .415, .452]], [0, 1, 0], .003);
    lamp(m, .76, .30, .17, .045, { len: .06, seg: 8 }); m.mat(PAINT, g3(.7)); grab(m, [.30, .415, .43], [.52, .415, .43], [0, .05, 0], .009); grab(m, [-.72, .415, .43], [-.54, .415, .43], [0, .05, 0], .009); for (const x of [.24, -.10]) { eye(m, [x, .415, .272], [1, 0, 0], [0, 1, 0], .036); } });
  // charge: two artillery shells taped and strapped to a wooden cradle, a stack of anti-tank mines behind them
  m.mat(M.wood_new, [.76, .69, .58]); for (const x of [.34, -.18]) for (const e of [-1, 1]) skin(m, [x - .035, x + .035].map(q => [[q, .412, e * .02], [q, .412, e * .245], [q, .50, e * .245], [q, .468, e * .19], [q, .462, e * .06], [q, .50, e * .02]]), { bevel: 0 }); m.tint([.70, .64, .54]); bx(m, -.36, .52, .412, .442, -.285, -.25, nb(.005)); bx(m, -.36, .52, .412, .442, .25, .285, nb(.005));
  for (const [z, t] of [[-.115, '#7c8456'], [.115, '#8d8358']]) m.group(() => { m.move(0, .545, z).mat(M.metal_paint, t); tubeX(m, [[0, -.36], [.070, -.36], [.074, -.33], [.080, -.31], [.080, .20], [.074, .32], [.050, .46], [.030, .52]], 14); m.mat(M.metal_bare, '#b89a5c'); tubeX(m, [[.081, -.29], [.083, -.285], [.083, -.262], [.081, -.257]], 14, { hard: true }); tubeX(m, [[.030, .515], [.022, .57], [0, .58]], 8); m.mat(M.plastic, '#6f6d60'); tubeX(m, [[.080, -.045], [.0825, -.04], [.0825, .035], [.080, .04]], 14, { hard: true }); });
  for (let i = 0; i < 3; i++) { m.mat(M.metal_paint, ['#6d7449', '#79804f', '#747b52'][i]).lathe(-.555, (i - 1) * .012, [[.15, .415 + i * .085], [.158, .43 + i * .085], [.158, .475 + i * .085], [.142, .49 + i * .085], [.066, .492 + i * .085], [.060, .503 + i * .085], [0, .504 + i * .085]], { seg: 18, hard: true }); }
  m.mat(M.metal_paint, '#565b3c'); m.group(() => { m.move(-.555, 0, .012); studRing(m, .112, .662, 8, .010, .006); m.mat(M.plastic, '#3c3b34').lathe(0, 0, [[.034, .668], [.030, .690], [.012, .694], [.010, .712], [0, .713]], { seg: 10, hard: true }); });
  // ratchet straps
  m.mat(M.gear, '#4d4a3a'); for (const x of [.24, -.10]) { bar(m, [[x, .42, -.272], [x, .56, -.205], [x, .632, -.115], [x, .604, 0], [x, .632, .115], [x, .56, .205], [x, .42, .272]], .010, 4); m.mat(M.metal_bare, STEEL); bricks(m, [[x - .018, .47, .262], [x + .018, .47, .262], [x + .018, .53, .235], [x - .018, .53, .235]], 1, 1, { h: .016, gap: 0, b: .005, out: [0, .3, 1] }); m.mat(M.gear, '#4d4a3a'); } bar(m, [[-.555, .42, -.175], [-.555, .672, -.12], [-.555, .672, .14], [-.555, .42, .19]], .010, 4);
  // detonating cord from the fuses to the mines, firing line from the control box
  m.mat(M.plastic, '#7d3527'); bar(m, [[.575, .545, -.115], [.61, .60, -.06], [.52, .635, 0], [.20, .655, .02], [-.20, .650, .0], [-.42, .70, .0], [-.545, .705, .010]], .006, 4); m.mat(M.plastic, '#a9a288'); bar(m, [[.575, .545, .115], [.60, .59, .06], [.42, .635, .012], [.05, .640, -.02], [-.30, .648, -.02], [-.43, .69, .02], [-.535, .708, .024]], .005, 4); m.mat(M.rubber, RUBBER); bar(m, [[.60, .50, -.20], [.585, .425, -.16], [.45, .422, -.06], [.44, .45, 0], [.30, .60, .0]], .007, 4);
  // control box with its lid, switches and a small display; battery case; camera mast with hood
  m.mat(M.metal_paint, '#666a50'); bx(m, .55, .74, .415, .52, -.42, -.20, nb(.012)); tiles(m, .565, .725, .519, -.405, -.215, 1, 1, { h: .010, gap: 0, b: .006 }); m.mat(M.plastic, '#7c2a20').lathe(.62, -.27, [[.014, .528], [.012, .540], [0, .541]], { seg: 8, hard: true }); m.mat(M.plastic, '#33332e'); for (const z of [-.31, -.34, -.37]) nub(m, .612, .628, .528, .540, z - .007, z + .007); tiles(m, .655, .705, .5285, -.38, -.27, 1, 1, { h: .003, gap: 0, b: .001 }); m.mat(PAINT, g3(.7)); for (const z of [-.37, -.25]) latch(m, [.741, .495, z], [0, 1, 0], [1, 0, 0], .035, .016);
  m.mat(M.metal_paint, '#5a5d48'); bx(m, .56, .72, .415, .50, .24, .43, nb(.010)); m.mat(M.rubber, RUBBER); bar(m, [[.56, .46, .30], [.50, .43, .24], [.52, .425, .05], [.60, .43, -.12], [.61, .47, -.20]], .009, 4); m.mat(PAINT, g3(.95)); tiles(m, .60, .725, .414, -.15, .20, 1, 1, { h: .010, gap: 0, b: .006 }); studs(m, [.615, .424, -.13], [.615, .424, .18], 4, [0, 1, 0], .007, .005); studs(m, [.71, .424, -.13], [.71, .424, .18], 4, [0, 1, 0], .007, .005);
  m.mat(M.metal_paint, '#55584a').cyl([.62, .49, .335], [.62, .74, .335], .018, .016, { seg: 8 }); m.group(() => { m.move(.62, .79, .335).rotY(-6); bx(m, -.06, .08, -.055, .055, -.075, .075, { bevel: .012 }); m.mat(M.metal_bare, PIT); disc(m, [.081, .010, .03], .045, 'x', 1, 12); disc(m, [.081, .0, -.045], .028, 'x', 1, 9); m.mat(M.glass, [1.6, 1.7, 1.8]); disc(m, [.083, .010, .03], .034, 'x', 1, 12); disc(m, [.083, .0, -.045], .019, 'x', 1, 9); m.mat(M.metal_paint, '#4a4c40'); bx(m, -.05, .115, .055, .066, -.083, .083, { bevel: .004 }); m.mat(M.rubber, RUBBER); bar(m, [[-.06, -.02, 0], [-.10, -.08, 0], [-.05, -.20, -.01], [-.02, -.29, 0]], .007, 4); });
  whip(m, -.66, .41, -.38, 1.05, [-.10, -.04], .008); whip(m, -.66, .41, .38, .75, [-.06, .04], .008);
  return { parts: { hull: m }, mounts: {}, muzzles: {}, exhaust: [], smokes: [], seats: [], crewed: [], dims: { l: 1.72, w: .95, h: .86, clear: .12 } };
}

export const VEHICLES = { t90, t72, bmp3, btr80, mrap_east, technical, rebel4x4, landdrone };
