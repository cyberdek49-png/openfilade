// Leaf drawings for the plants of one battlefield: cut out of the large picture (assets/tex/foliage.webp), with all their smaller copies. Nothing but numbers: the texture worker does it while the page goes on moving, foliage.js puts the result on the card.
//   const R = cutLeaves({ data, width, height }, need, snow)      need: numbers of the cells (art/nature/cells.js); without a picture: plain stand-ins
//   R = { need, snow, A, B, lv, n, data, nd, far, mean }           A, B: side of a drawing and of its relief, data: one block for every size, nd: relief, far: smaller copies of the relief of single drawings, mean: mean colour of each
import { CELLS, CELL_PX, CELL_COLS, NORMAL_PX, NORMAL_COLS } from '../art/nature/cells.js';
import { bitmap } from './texcompose.js';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, hash = (i, k = 0) => { let h = Math.imul(i + 1, 374761393) ^ Math.imul(k + 7, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
// The smaller copies are made here: colour bleeds under the transparent parts (no dark or white fringes) and alpha is
// rescaled so that a level covers as much as the full drawing (far trees do not go thin).
const LIN = Float32Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }), SRGB = Uint8Array.from({ length: 4097 }, (_, i) => { const v = i / 4096; return Math.round((v <= .0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - .055) * 255); });
// From about 45 px/m outwards a blade of tall grass is less than a pixel wide, and a stand of it looks like sand. The mip levels that are used there therefore show a drawing of their own: fewer and larger blades in the
// places and colours of the real ones, each with a clean outline, a light and a dark side and a dark gap below it. From close by nothing changes, in between the levels blend.
// They stand in tufts: the leaves of a tuft start from its middle, dark there and light at their tips.
// [radius of a tuft (share of the cell), leaves in it, width : length, blunt 0..1, direction: 0 = all around, 1 = hanging, 2 = upright]
const FAR = { grass_tall: [.45, 5, .080, .1, 2], sedge: [.41, 5, .080, .1, 2] };
function farDrawing(f, P, cover, seed) {
  const W = 128, [size, many, wide, blunt, dir] = f, col = new Float32Array(W * W * 4), nor = new Float32Array(W * W * 3), C = P[4], c4 = 32, full = cover * W * W, sum = [0, 0, 0, 0]; let z = seed * 4001, have = 0; const r = () => hash(z++, 11), shape = Float32Array.from({ length: 65 }, (_, i) => (1 - blunt) * Math.sin(3.1416 * Math.pow(i / 64, .75)) + blunt * Math.sqrt(Math.max(0, 1 - (i / 32 - 1) ** 2))); // half width of a leaf from its foot to its tip
  for (let i = 0; i < (dir === 2 ? 190 : 330) && have < full; i++) {
    const x = r(), y = r(), k = (Math.floor(y * c4) * c4 + Math.floor(x * c4)) * 4, al = C[k + 3]; if (al < .10 + r() * .55) continue; const t = Math.min(1, have / full * 1.1), light = (.76 + .32 * t) * (.90 + .20 * r()), ta = r() * 6.283, tl = (.10 + .42 * r()) * (1 - .3 * blunt), tx = Math.cos(ta) * tl, ty = Math.sin(ta) * tl, Rt = size * W * (.75 + .5 * r()), a0 = Math.atan2(y - .55, x - .5) + (r() - .5) * 2.6, n1 = many + Math.floor(r() * 3) - 1;
    for (let q1 = 0; q1 < n1; q1++) {
      const an = dir === 1 ? 1.571 + (r() - .5) * .62 : dir === 2 ? -1.571 + (x - .5) * .8 + (r() - .5) * .5 : a0 + ((q1 + r()) / n1 - .5) * 3.9, L = Rt * (.72 + .55 * r()), b = L * wide * .5 * (.8 + .4 * r()), cs = Math.cos(an), sn = Math.sin(an), bend = (r() - .5) * .5, X = x * W + (dir === 1 ? (r() - .5) * Rt * .5 : -cs * L * .10 + (r() - .5) * Rt * .35), Y = y * W + (dir === 1 ? (r() - .5) * Rt * .7 : -sn * L * .10 + (r() - .5) * Rt * .35), own = light * (.95 + .10 * r()) * (1 - .09 * sn), q = [C[k] / al * own, C[k + 1] / al * own, C[k + 2] / al * own], x0 = Math.max(0, Math.floor(Math.min(X, X + cs * L) - b - 2)), x1 = Math.min(W, Math.max(X, X + cs * L) + b + 2), y0 = Math.max(0, Math.floor(Math.min(Y, Y + sn * L) - b - 2)), y1 = Math.min(W, Math.max(Y, Y + sn * L) + b + 2);
      for (let j = y0; j < y1; j++) for (let m = x0; m < x1; m++) {
        const dx = m + .5 - X, dy = j + .5 - Y, u = (dx * cs + dy * sn) / L; if (u < 0 || u > 1.12) continue; const v = (dy * cs - dx * sn) / b + bend * u * u * 2, w = shape[Math.min(64, u * 64 | 0)], av = Math.abs(v), n = (j * W + m) * 4, h = (j * W + m) * 3;
        if (av < w) { if (!col[n + 3]) { col[n + 3] = 1; have++; } const g = .80 + .29 * u; col[n] = q[0] * g; col[n + 1] = q[1] * g; col[n + 2] = q[2] * g; nor[h] = tx + cs * .16 - sn * v * .12; nor[h + 1] = -ty - sn * .16 - cs * v * .12; nor[h + 2] = .54 + .30 * t + .14 * u; }
        else if (av < w + 1.6 / b && col[n + 3]) { col[n] *= .93; col[n + 1] *= .93; col[n + 2] *= .93; nor[h + 2] *= .93; }
      }
    }
  }
  for (let k = 0; k < col.length; k++) sum[k & 3] += col[k]; const T = P[P.length - 1]; for (let j = 0; j < 3; j++) { const g = T[j] / Math.max(T[3], 1e-4) / Math.max(sum[j] / Math.max(sum[3], 1), 1e-5); for (let k = j; k < col.length; k += 4) col[k] *= g; } // the mean colour stays that of the real drawing
  let I = col, N = nor, w = W; const out = []; for (let l = 3; l < P.length; l++) { const h = w >> 1, skip = dir === 2 && l < 4 /* a tuft of grass is smaller than a spray of leaves: its far drawing begins one level later */, O = skip ? new Float32Array(h * h * 4) : P[l], M = new Float32Array(h * h * 3); for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) { const i = y * 2 * w + x * 2, o = y * h + x; let A = 0; for (const p of [i, i + 1, i + w, i + w + 1]) { const g = I[p * 4 + 3] + 1e-3; A += g; for (let j = 0; j < 3; j++) M[o * 3 + j] += N[p * 3 + j] * g; } for (let j = 0; j < 3; j++) M[o * 3 + j] /= A; for (let j = 0; j < 4; j++) O[o * 4 + j] = (I[i * 4 + j] + I[i * 4 + 4 + j] + I[(i + w) * 4 + j] + I[(i + w) * 4 + 4 + j]) * .25; } I = O; N = M; w = h; out.push(skip ? null : M); } return out;
}
export function cutLeaves(im, need, snow = false) {
  const A = CELL_PX, n = need.length; let rows = Math.ceil(CELLS.length / CELL_COLS); if (im) for (let r = 3; r < 20; r++) if (r * A + Math.ceil(r * CELL_COLS / NORMAL_COLS) * NORMAL_PX === im.height) rows = r; // the picture itself tells how many rows it has: an older one from the browser's cache still works
  const full = im && im.width >= A * CELL_COLS && im.height >= A * rows, hasN = full && im.height >= rows * A + Math.ceil(rows * CELL_COLS / NORMAL_COLS) * NORMAL_PX;
  const lv = Math.log2(A) + 1, data = Array.from({ length: lv }, (_, l) => new Uint8Array((A >> l) ** 2 * 4 * n)), mean = [], P = Array.from({ length: lv }, (_, l) => new Float32Array((A >> l) ** 2 * 4)), farN = {};
  for (let q = 0; q < n; q++) {
    const c = need[q], x0 = c % CELL_COLS * A, y0 = Math.floor(c / CELL_COLS) * A, L0 = P[0]; let cover = 0;
    for (let y = 0, k = 0; y < A; y++) { let s = full ? ((y0 + y) * im.width + x0) * 4 : 0; for (let x = 0; x < A; x++, k += 4, s += 4) { let a, r, g, b; if (full && c >= rows * CELL_COLS) { a = 0; r = g = b = .2; } else if (full) { const D = im.data; a = D[s + 3] / 255; r = LIN[D[s]]; g = LIN[D[s + 1]]; b = LIN[D[s + 2]]; } else { const u = x / A - .5, v = y / A - .5; a = Math.hypot(u, v) < .42 && hash((x >> 4) + (y >> 4) * 64, c) > .45 ? 1 : 0; r = .2; g = .2; b = .06; } L0[k] = r * a; L0[k + 1] = g * a; L0[k + 2] = b * a; L0[k + 3] = a; if (a > .5) cover++; } }
    for (let l = 1; l < lv; l++) { const w = A >> l, W = w * 2, I = P[l - 1], O = P[l]; for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const i = (y * 2 * W + x * 2) * 4, j = i + W * 4, o = (y * w + x) * 4; for (let k = 0; k < 4; k++) O[o + k] = (I[i + k] + I[i + 4 + k] + I[j + k] + I[j + 4 + k]) * .25; } }
    cover /= A * A; const far = full && FAR[CELLS[c]]; if (far && !(far[4] === 2 && snow)) /* dry grass in the snow stays as it is */ farN[q] = farDrawing(far, P, cover, c + 1);
    const top = P[lv - 1], ta = Math.max(top[3], 1e-4); mean.push(top[3] < 1e-4 ? [.2, .2, .2] : [top[0] / ta, top[1] / ta, top[2] / ta]); 
    let up = [top[0] / ta, top[1] / ta, top[2] / ta], uw = 1; // colours without alpha, from coarse to fine
    for (let l = lv - 1; l >= 0; l--) {
      const w = A >> l, I = P[l], O = data[l], cur = new Float32Array(w * w * 3), base = q * w * w * 4; let cut = .5;
      if (l > 0) { const h = new Uint32Array(257); for (let k = 3; k < I.length; k += 4) h[Math.round(I[k] * 256)]++; let need1 = cover * w * w, t = 256; while (t > 1 && need1 > h[t]) need1 -= h[t--]; cut = clamp((t + .5) / 256, .06, .9); }
      for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const k = (y * w + x), a = I[k * 4 + 3], v = clamp(a * 3, 0, 1), p = (Math.min(uw - 1, y >> 1) * uw + Math.min(uw - 1, x >> 1)) * 3; for (let j = 0; j < 3; j++) { const own = a > 1e-4 ? I[k * 4 + j] / a : 0, z = own * v + up[p + j] * (1 - v); cur[k * 3 + j] = z; O[base + k * 4 + j] = SRGB[Math.round(clamp(z, 0, 1) * 4096)]; } O[base + k * 4 + 3] = clamp(l ? a * .5 / cut : a, 0, 1) * 255; }
      up = cur; uw = w;
    }
  }
  const B = NORMAL_PX, nd = new Uint8Array(B * B * 4 * n); for (let q = 0; q < n; q++) { const c = need[q], x0 = c % NORMAL_COLS * B, y0 = rows * A + Math.floor(c / NORMAL_COLS) * B; for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) { const o = (q * B * B + y * B + x) * 4; if (hasN) { const s = ((y0 + y) * im.width + x0 + x) * 4; nd[o] = im.data[s]; nd[o + 1] = im.data[s + 1]; nd[o + 2] = im.data[s + 2]; } else { nd[o] = nd[o + 1] = 128; nd[o + 2] = 230; } nd[o + 3] = 255; } }
  const far = {}, by = v => clamp(Math.round(v * 255), 0, 255); for (const q in farN) far[q] = farN[q].map((M, i) => { if (!M) return null; const w = B >> (i + 2), d = new Uint8Array(w * w * 4); for (let k = 0; k < w * w; k++) { d[k * 4] = by(M[k * 3] * .5 + .5); d[k * 4 + 1] = by(M[k * 3 + 1] * .5 + .5); d[k * 4 + 2] = by(M[k * 3 + 2]); d[k * 4 + 3] = 255; } return d; });
  return { need, snow, A, B, lv, n, data, nd, far, mean };
}
// The large picture as numbers
export async function leafPicture(base) { const b = await bitmap(base + 'foliage.webp'), { width, height } = b, c = globalThis.OffscreenCanvas ? new OffscreenCanvas(width, height) : Object.assign(document.createElement('canvas'), { width, height }), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0); b.close?.(); return { data: x.getImageData(0, 0, width, height).data, width, height }; }
