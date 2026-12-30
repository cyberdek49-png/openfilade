// Fine detail of the soldiers: folds of the cloth, the face, places that crease and get dirty, and the finer meshes of the closest views.
//   detailMaps()    two tiling pictures: layer 0 = folds (r creases at a joint, across the limb; g long hanging folds; b crumples and threads; a blotches of dirt and wear),
//                   layer 1 = face seen from the front (r relief, g dark marks, b red, a beard)
//   sample(c, u, v) the folds as heights 0..1 for modelling;  creases(x, y, z, bone) how strongly the cloth creases at a point of the resting man;  wear(arrays, model, kind) writes creases and dirt into the bone numbers for the shader
import { M } from '../mats.js';
import { B, REST, ARM, FORE } from './rig.js';

const { sin, cos, PI, min, max, abs, floor, round, hypot, sqrt, exp } = Math, clamp = (x, a, b) => x < a ? a : x > b ? b : x, sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const FOLD = { size: 512, tile: .64 }; // pixels, metres
export const FACEMAP = { z: .09, y0: 1.535, y1: 1.735 }; // part of the head that layer 1 shows (m)
let MAPS = null;

// --- noise that repeats after p x q cells ------------------------------------------------------------------------------------------------
const GRAD = (() => { let s = 20260114; const r = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }, P = new Uint8Array(512), a = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } for (let i = 0; i < 512; i++) P[i] = a[i & 255]; const G = new Float32Array(512); for (let i = 0; i < 256; i++) { const w = i / 256 * PI * 2; G[i * 2] = cos(w); G[i * 2 + 1] = sin(w); } return { P, G }; })();
function wave(x, y, p, q, s = 0) { // gradient noise, about -0.7 .. 0.7
  const { P, G } = GRAD, i = floor(x), j = floor(y), a = x - i, b = y - j, u = a * a * a * (a * (a * 6 - 15) + 10), v = b * b * b * (b * (b * 6 - 15) + 10), i0 = ((i % p) + p) % p, i1 = (i0 + 1) % p, j0 = ((j % q) + q) % q, j1 = (j0 + 1) % q;
  const g = (I, J, X, Y) => { const h = P[(P[(I + s) & 255] + J) & 255] * 2; return G[h] * X + G[h + 1] * Y; }, t0 = g(i0, j0, a, b), t1 = g(i1, j0, a - 1, b), t2 = g(i0, j1, a, b - 1), t3 = g(i1, j1, a - 1, b - 1); return (t0 + (t1 - t0) * u) * (1 - v) + (t2 + (t3 - t2) * u) * v;
}
// Crests of folds: 1 on the line, falls off smoothly on both sides; e = roundness of the crest
const crest = (n, k, e) => max(0, 1 - (sqrt(n * n + e * e) - e) * k);
const blur = (H, n, r) => { const T = new Float32Array(n * n), w = 1 / (2 * r + 1); for (let y = 0; y < n; y++) { let a = 0; for (let k = -r; k <= r; k++) a += H[y * n + (k + n) % n]; for (let x = 0; x < n; x++) { T[y * n + x] = a * w; a += H[y * n + (x + r + 1) % n] - H[y * n + (x - r + n) % n]; } } const O = new Float32Array(n * n); for (let x = 0; x < n; x++) { let a = 0; for (let k = -r; k <= r; k++) a += T[((k + n) % n) * n + x]; for (let y = 0; y < n; y++) { O[y * n + x] = a * w; a += T[((y + r + 1) % n) * n + x] - T[((y - r + n) % n) * n + x]; } } return O; };
const level = (H, lo = .01, hi = .99) => { const s = Float32Array.from(H.filter((_, i) => i % 7 === 0)).sort(), a = s[floor(s.length * lo)], b = s[floor(s.length * hi)]; for (let i = 0; i < H.length; i++) H[i] = clamp((H[i] - a) / (b - a), 0, 1); return H; };

const grow = (T, n) => { const o = new Float32Array(n * n), h = n >> 1; for (let y = 0; y < n; y++) { const j = y >> 1, j1 = y & 1 ? (j + 1) % h : j; for (let x = 0; x < n; x++) { const i = x >> 1, i1 = x & 1 ? (i + 1) % h : i; o[y * n + x] = (T[j * h + i] + T[j * h + i1] + T[j1 * h + i] + T[j1 * h + i1]) / 4; } } return o; }; // twice as many pixels
export function folds() {
  const n = FOLD.size, h = n >> 1, A = new Float32Array(h * h), D = new Float32Array(h * h), G = new Float32Array(h * h), W = new Float32Array(h * h), F = new Float32Array(n * n);
  for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) {
    const i = y * h + x, u = x / h, v = y / h, w1 = wave(u * 5, v * 5, 5, 5, 11), w2 = wave(u * 5, v * 5, 5, 5, 47), w3 = W[i] = wave(u * 11, v * 11, 11, 11, 83), U = u + .055 * w1 + .012 * w3, V = v + .045 * w2;
    // creases: two families of slanting crests that meet in diamonds, as in a pushed-up sleeve; they die away and start again
    const a = crest(wave(U * 3 + V * 2, V * 9, 3, 9, 5), 3.1, .07), b = crest(wave(U * 3 - V * 2 + 9, V * 9 + .5, 3, 9, 71), 3.1, .07), c = crest(wave(U * 5 + V * 3, V * 19, 5, 19, 23), 2.6, .06), g = .55 + .9 * wave(u * 4, v * 7, 4, 7, 131); A[i] = (max(a, b * .92) + .35 * min(a, b)) * clamp(g, .15, 1) + .26 * c;
    // hanging folds: long and soft, running down the limb and slanting to one side or the other
    const d = crest(wave(U * 8 + V * 3, V * 2, 8, 2, 151), 2.3, .12), e = crest(wave(U * 7 - V * 4 + 3, V * 3 + .3, 7, 3, 197), 2.3, .12); D[i] = max(d, e * .85) * (.55 + .8 * clamp(.5 + wave(u * 3, v * 3, 3, 3, 211), 0, 1)) + .16 * c;
    G[i] = wave(u * 4, v * 4, 4, 4, 91) + .6 * wave(u * 9, v * 9, 9, 9, 17) + .45 * wave(u * 21, v * 21, 21, 21, 57) + .3 * wave(u * 48, v * 48, 48, 48, 201);
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n; F[y * n + x] = crest(wave(u * 22 + 1.3 * W[(y >> 1) * h + (x >> 1)], v * 30, 22, 30, 31), 2.4, .08) * .6 + crest(wave(u * 41, v * 47, 41, 47, 63), 2, .1) * .35 + (((x >> 1) + (y >> 1)) % 2 ? .10 : 0); }
  return [level(grow(A, n)), level(grow(D, n)), level(F), level(grow(G, n))];
}
// The face from the front. x of the picture = z of the head, y = height. Everything is drawn with soft blobs and strokes given in millimetres.
// twice the size without joining the left border to the right one
const edge = (T, h) => { const n = h * 2, o = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = clamp((x + .5) / 2 - .5, 0, h - 1), Y = clamp((y + .5) / 2 - .5, 0, h - 1), i = floor(X), j = floor(Y), a = X - i, b = Y - j, i1 = min(h - 1, i + 1), j1 = min(h - 1, j + 1); o[y * n + x] = (T[j * h + i] * (1 - a) + T[j * h + i1] * a) * (1 - b) + (T[j1 * h + i] * (1 - a) + T[j1 * h + i1] * a) * b; } return o; };
export function face() {
  const n = FOLD.size >> 1, W = FACEMAP.z * 2, H = FACEMAP.y1 - FACEMAP.y0, h = new Float32Array(n * n).fill(.5), dark = new Float32Array(n * n), red = new Float32Array(n * n), hair = new Float32Array(n * n);
  const px = z => (z / W + .5) * n, py = y => (y - FACEMAP.y0) / H * n, kx = n / W / 1000, ky = n / H / 1000;
  // blob: centre (m), radii (mm), turned by a degrees, k = how much; both = also on the other side of the face
  const blob = (T, z, y, rz, ry, k, { a = 0, both = true, p = 2, top = false } = {}) => { for (const s of both ? [1, -1] : [1]) { const X = px(z * s), Y = py(y), c = cos(a * s * PI / 180), q = sin(a * s * PI / 180), R = max(rz, ry) * 2.4; for (let j = max(0, floor(Y - R * ky)); j <= min(n - 1, Y + R * ky); j++) for (let i = max(0, floor(X - R * kx)); i <= min(n - 1, X + R * kx); i++) { const dx = (i - X) / kx, dy = (j - Y) / ky, u = abs(dx * c + dy * q) / rz, v = abs(dy * c - dx * q) / ry, e = exp(-(u ** p + v ** p)), id = j * n + i; if (top) T[id] = max(T[id], k * e); else T[id] += k * e; } } };
  // stroke along points [z, y] (m), half width w (mm)
  const stroke = (T, P, w, k, o = {}) => { for (const s of o.both === false ? [1] : [1, -1]) { const Q = []; for (let i = 0; i < P.length - 1; i++) for (let t = 0; t < 10; t++) { const p0 = P[max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[min(P.length - 1, i + 2)], u = t / 10; Q.push([0, 1].map(c => .5 * (2 * p1[c] + (p2[c] - p0[c]) * u + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * u * u + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * u * u * u))); } Q.push(P[P.length - 1]);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const L = Q.map(q => [px(q[0] * s), py(q[1])]); for (const q of L) { x0 = min(x0, q[0]); x1 = max(x1, q[0]); y0 = min(y0, q[1]); y1 = max(y1, q[1]); } const R = w * 2.6; for (let j = max(0, floor(y0 - R * ky)); j <= min(n - 1, y1 + R * ky); j++) for (let i = max(0, floor(x0 - R * kx)); i <= min(n - 1, x1 + R * kx); i++) { let d = 1e9, at = 0; for (let g = 0; g < L.length - 1; g++) { const ax = L[g][0], ay = L[g][1], bx = L[g + 1][0] - ax, by = L[g + 1][1] - ay, t = clamp(((i - ax) * bx + (j - ay) * by) / (bx * bx + by * by || 1), 0, 1), dx = (i - ax - bx * t) / kx, dy = (j - ay - by * t) / ky, q = dx * dx + dy * dy; if (q < d) { d = q; at = (g + t) / (L.length - 1); } } const e = exp(-d / (w * w)) * (o.taper ? sm(0, .25, at) * sm(1, .7, at) : 1), id = j * n + i; if (o.top) T[id] = max(T[id], k * e); else T[id] += k * e; } } };
  // relief (1 = 10 mm): sockets, lids, bags, brows, wings of the nose, lips, chin, folds
  const E = [.0315, 1.6695]; blob(h, .031, 1.672, 16, 10, -.17); blob(h, .018, 1.672, 6, 7, -.12); blob(h, E[0], E[1], 11.5, 6.6, .24, { a: -4 }); stroke(h, [[.0195, 1.6685], [.026, 1.6735], [.0335, 1.6745], [.0445, 1.6695]], 1.5, -.13); stroke(h, [[.018, 1.6655], [.026, 1.6705], [.034, 1.6712], [.0438, 1.6672]], 1.2, .16); stroke(h, [[.0195, 1.6652], [.028, 1.6632], [.036, 1.664], [.043, 1.6668]], 1.1, .10);
  stroke(h, [[.02, 1.657], [.03, 1.6535], [.041, 1.657]], 2.4, .06); stroke(h, [[.021, 1.6535], [.03, 1.6498], [.042, 1.6535]], 1.8, -.06); stroke(h, [[.011, 1.684], [.024, 1.6885], [.036, 1.688], [.05, 1.6815]], 4.6, .16);
  blob(h, .0148, 1.6215, 5.4, 6, .30); stroke(h, [[.0175, 1.6295], [.0212, 1.622], [.0188, 1.6155]], 1.3, -.20); blob(h, .0068, 1.6148, 3.1, 1.9, -.34); blob(h, 0, 1.6215, 7, 6, .16, { both: false }); stroke(h, [[0, 1.6105], [0, 1.603]], 2, -.09, { both: false });
  stroke(h, [[0, 1.6005], [.005, 1.602], [.013, 1.5992], [.0225, 1.594]], 2.6, .15); stroke(h, [[0, 1.5872], [.010, 1.5868], [.0205, 1.5915]], 3.2, .17); stroke(h, [[-.0245, 1.5935], [-.012, 1.5942], [0, 1.5938], [.012, 1.5942], [.0245, 1.5935]], .95, -.34, { both: false }); blob(h, .0262, 1.5925, 3, 3.6, -.10); blob(h, 0, 1.5795, 14, 3, -.12, { both: false }); blob(h, 0, 1.5645, 13, 8, .15, { both: false }); blob(h, 0, 1.561, 1.6, 6, -.05, { both: false });
  stroke(h, [[.021, 1.6235], [.0285, 1.611], [.0325, 1.597], [.0315, 1.586]], 1.9, -.11); blob(h, .049, 1.6465, 13, 8, .13, { a: 24 }); blob(h, .045, 1.617, 12, 12, -.10); for (const [y, k] of [[1.6995, .05], [1.7075, .045], [1.7155, .035]]) stroke(h, [[-.036, y - .001], [-.018, y + .0012], [0, y], [.018, y + .0012], [.036, y - .001]], 1, -k, { both: false }); stroke(h, [[.0035, 1.692], [.0042, 1.6815]], .9, -.08); for (const a of [.6, 2.8, 5]) stroke(h, [[.047, 1.6675 + (a - 2.8) * .0008], [.054, 1.6675 + (a - 2.8) * .0022]], .7, -.05);
  // dark marks: line of the lashes, iris under the lid, brows, nostrils, line of the mouth, shade under the brow
  blob(dark, E[0], 1.6722, 14, 7.5, .16); stroke(dark, [[.0192, 1.6662], [.026, 1.6696], [.034, 1.67], [.0436, 1.6668]], 1.15, .8, { top: true }); blob(dark, .0312, 1.6673, 2.9, 2.4, .9, { p: 4, top: true }); stroke(dark, [[.0195, 1.6655], [.029, 1.6640], [.0425, 1.6664]], .55, .42, { top: true });
  let sd = 77; const rn = () => { sd = (sd * 1103515245 + 12345) >>> 0; return (sd >>> 8) / 16777216; }; for (let i = 0; i < 95; i++) { const t = rn(), z = .0105 + .0405 * t, y = 1.6835 + .0056 * sin(min(1, t * 1.25) * PI * .62) - .0045 * t * t + (rn() - .5) * .0046 * (1 - .55 * t), l = .0036 + .0022 * rn(); stroke(dark, [[z, y], [z + l * (.75 + t * .3), y + l * (.62 - 1.05 * t)]], .5, .62, { top: true }); }
  blob(dark, .0068, 1.6146, 2.9, 1.7, .72, { p: 3, top: true }); stroke(dark, [[-.0235, 1.5934], [-.012, 1.5941], [0, 1.5937], [.012, 1.5941], [.0235, 1.5934]], .8, .62, { both: false, top: true }); blob(dark, .0255, 1.5928, 2.2, 2.4, .25); stroke(dark, [[.0178, 1.6285], [.0214, 1.622], [.0186, 1.616]], .9, .26); stroke(dark, [[.0215, 1.6225], [.0288, 1.611], [.0325, 1.598]], 1.5, .13); blob(dark, 0, 1.581, 15, 2.6, .12, { both: false }); blob(dark, .021, 1.6605, 5, 4, .1);
  // white of the eye takes back some red and dark; red: lips, cheeks, nose, ears' side, rim of the eye
  blob(red, .0255, 1.6668, 2.6, 1.5, -.5); blob(red, .0382, 1.6672, 2.8, 1.4, -.5); stroke(red, [[0, 1.6], [.006, 1.6008], [.014, 1.5983], [.022, 1.5942]], 2.7, .62, { top: true }); stroke(red, [[0, 1.5876], [.010, 1.5874], [.0205, 1.5922]], 3.3, .66, { top: true }); blob(red, 0, 1.6225, 11, 9, .34, { both: false }); blob(red, .047, 1.636, 17, 13, .30); blob(red, .031, 1.6605, 11, 3.6, .22); blob(red, 0, 1.563, 14, 9, .12, { both: false }); blob(red, 0, 1.708, 40, 14, .08, { both: false });
  // beard: cheeks, chin, upper lip; free round the mouth
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const z = abs((i / n - .5) * W), y = FACEMAP.y0 + j / n * H, id = j * n + i, line = 1.606 + .62 * max(0, z - .03) + .006 * sin(z * 130), b = sm(line + .008, line - .006, y), lip = exp(-(((y - 1.5935) / .0085) ** 2 + (z / .0265) ** 2) * 1.4), must = exp(-(((y - 1.6072) / .0052) ** 2)) * sm(.034, .026, z); hair[id] = clamp(max(b * (1 - 1.15 * lip) * (1 - .35 * exp(-(((y - 1.5795) / .004) ** 2 + (z / .016) ** 2))), must * .9), 0, 1) * (.62 + .38 * clamp(.5 + 1.1 * wave(i / n * 90, j / n * 100, 90, 100, 7), 0, 1)); }
  const por = (i, j) => .011 * wave(i / n * 70, j / n * 78, 70, 78, 3) + .006 * wave(i / n * 128, j / n * 128, 128, 128, 9); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] += por(i, j); return [h, dark, red, hair].map(T => edge(T, n));
}
export function detailMaps() {
  if (MAPS) return MAPS; const n = FOLD.size, L0 = folds(), L1 = face(), data = new Uint8Array(n * n * 8); L0.forEach((T, c) => { for (let i = 0; i < n * n; i++) data[i * 4 + c] = T[i] * 255; }); L1.forEach((T, c) => { const o = n * n * 4 + c; for (let i = 0; i < n * n; i++) data[o + i * 4] = clamp(c === 2 ? .5 + T[i] * .5 : T[i], 0, 1) * 255; });
  return MAPS = { n, data, soft: [blur(blur(L0[0], n, 5), n, 5), blur(blur(L0[1], n, 6), n, 6)] }; // soft: for modelled folds, nothing finer than the mesh can show
}
// Height 0..1 of the joint creases (c = 0) or the hanging folds (c = 1) at u, v in tiles
export function sample(c, u, v) { const { n, soft } = detailMaps(), H = soft[c], X = (u - floor(u)) * n, Y = (v - floor(v)) * n, i = floor(X) % n, j = floor(Y) % n, a = X - floor(X), b = Y - floor(Y), i1 = (i + 1) % n, j1 = (j + 1) % n; return (H[j * n + i] * (1 - a) + H[j * n + i1] * a) * (1 - b) + (H[j1 * n + i] * (1 - a) + H[j1 * n + i1] * a) * b; }

// --- where cloth creases and what gets dirty -------------------------------------------------------------------------------------------------
const hill = (x, a, w) => { const t = (x - a) / w; return exp(-t * t); }, SOFT = new Set([M.cloth_west, M.cloth_west + 1, M.cloth_west + 2, M.cloth_west + 3, 100, 101]), CREW = new Set([B.armL, B.armR, B.foreL, B.foreR, B.handL, B.handR]), LEGS = new Set([B.thighL, B.thighR, B.shinL, B.shinR, B.footL, B.footR, B.toeL, B.toeR]), axis = {};
for (const s of ['L', 'R']) { const a = REST[B['arm' + s]], e = REST[B['fore' + s]], h = REST[B['hand' + s]], l = hypot(e[0] - a[0], e[1] - a[1], e[2] - a[2]); axis[s] = { a, d: [0, 1, 2].map(i => (e[i] - a[i]) / l), h }; }
// folds 0..1 at a point of the resting man; bone = the bone that moves it
export function creases(x, y, z, bone) {
  if (CREW.has(bone)) { const q = axis[z < 0 ? 'L' : 'R'], t = (x - q.a[0]) * q.d[0] + (y - q.a[1]) * q.d[1] + (z - q.a[2]) * q.d[2]; return clamp(.28 + .95 * hill(t, ARM, .085) + .5 * hill(t, .03, .07) + .8 * hill(t, ARM + FORE - .05, .075), 0, 1); }
  if (LEGS.has(bone) || y < .8) return clamp(.26 + .95 * hill(y, .52, .09) + .95 * hill(y, .25, .075) + .75 * hill(y, .89, .09) * (.55 + .45 * hill(abs(z), 0, .09)), 0, 1);
  return clamp(.22 + .75 * hill(y, 1.03, .09) + .6 * hill(y, .87, .07) + .6 * hill(y, 1.38, .09) * sm(.09, .16, abs(z)), 0, 1);
}
function grime(x, y, z, bone, nx) {
  if (y < .22 && !CREW.has(bone)) return .40 + .58 * sm(.12, .0, y); if (CREW.has(bone)) { const q = axis[z < 0 ? 'L' : 'R'], t = (x - q.a[0]) * q.d[0] + (y - q.a[1]) * q.d[1] + (z - q.a[2]) * q.d[2]; return .18 + .36 * hill(t, ARM + .02, .07) * (nx < .3 ? 1 : .4) + .22 * sm(.38, .54, t); }
  if (y < .85) return .22 + .38 * hill(y, .5, .09) * (nx > -.3 ? 1 : .45) + .34 * sm(.42, .2, y); return y < 1.02 && x < 0 ? .4 : y > 1.5 ? .1 : .2;
}
// Writes both into the fractions of the bone numbers. m.kind: values set by the modeller for single vertices (face, bands), m.dense: cloth whose texture is repeated four times as often.
export function wear(a, m, kind) {
  const n = a.pos.length / 3, C = a.bone, K = m.kind || [], F = m.dense || []; for (let i = 0; i < n; i++) {
    const x = a.pos[i * 3], y = a.pos[i * 3 + 1], z = a.pos[i * 3 + 2], b = C[i * 3 + 2] > .5 ? C[i * 3 + 1] : C[i * 3]; let f = K[i]; if (f === undefined) f = a.lay[i] === 102 ? .4 : SOFT.has(a.lay[i]) ? creases(x, y, z, b) : 0; f = clamp(f, 0, .98) / 2 + (F[i] ? .5 : 0);
    const g = kind === 'item' ? .12 : a.lay[i] === M.skin ? K[i] ? .04 : .3 : clamp(grime(x, y, z, b, a.nor[i * 4] / 127), 0, .98); C[i * 3] = floor(C[i * 3]) + round(f * 256) / 256; C[i * 3 + 1] = floor(C[i * 3 + 1]) + round(g * 128) / 128;
  }
}
