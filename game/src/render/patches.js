// Pictures of the whole battlefield that change in small places while the battle goes on: dug and burnt ground, trodden corn, new field tracks. The card has the whole picture; here only those squares are kept that hold something else than an empty one,
// and after a change only they travel to the card. In one piece the dug ground of a battlefield of 2.3 km is 59 MB, and all of it went to the card after every shell.
//   const P = new Patches(n, [255, 0, 0, 0]);   n: cells a side; what a cell holds as long as nobody has written there
//   const A = P.at(i, j); A[P.o] = 12;          to write;   const A = P.see(i, j); v = A[P.o];   only to read. Ask anew for every cell
//   P.touch(i0, j0, i1, j1); P.send(renderer);  what changed goes to the card. The first time it is everything
//   P.picture(THREE)                            the texture
// Workers make some of these too (landworks.js: plain() there, Patches.wake() here), so nothing of three.js is needed in this file.
const S = 32, CELLS = S * S;
export class Patches {
  constructor(n, first, P = null) { this.n = n; this.first = first; this.k = first.length; this.m = Math.ceil(n / S); this.size = CELLS * this.k; this.I = P?.I || new Int32Array(this.m * this.m); /* number of the square in A, 0 = empty */ this.A = P?.A || this.blank(new Uint8Array(this.size * 4), 1); this.c = P?.c || 1; this.o = 0; this.hot = new Set(); this.t = null; this.there = false; }
  blank(A, c) { const { k, first, size } = this; for (let i = 0; i < k; i++) if (first[i]) for (let q = (c - 1) * size + i; q < c * size; q += k) A[q] = first[i]; return A; }
  see(i, j) { this.o = (this.I[(j >> 5) * this.m + (i >> 5)] * CELLS + (j & 31) * S + (i & 31)) * this.k; return this.A; }
  at(i, j) { const q = (j >> 5) * this.m + (i >> 5), p = this.I[q] || this.open(q); this.o = (p * CELLS + (j & 31) * S + (i & 31)) * this.k; return this.A; }
  // four numbers at once; an empty cell in an empty square needs no square
  put(i, j, a, b, c, d) { const q = (j >> 5) * this.m + (i >> 5), F = this.first; let p = this.I[q]; if (!p) { if (a === F[0] && b === F[1] && c === F[2] && d === F[3]) return; p = this.open(q); } const A = this.A, o = (p * CELLS + (j & 31) * S + (i & 31)) * 4; A[o] = a; A[o + 1] = b; A[o + 2] = c; A[o + 3] = d; }
  open(q) { if ((this.c + 1) * this.size > this.A.length) { const A = new Uint8Array(this.size * Math.min(this.m * this.m + 1, Math.ceil(this.c * 1.5) + 4)); A.set(this.A); this.A = A; } this.blank(this.A, ++this.c); return this.I[q] = this.c - 1; }
  touch(i0, j0, i1, j1) { for (let b = Math.max(0, j0) >> 5; b <= Math.min(this.n - 1, j1) >> 5; b++) for (let a = Math.max(0, i0) >> 5; a <= Math.min(this.n - 1, i1) >> 5; a++) this.hot.add(b * this.m + a); }
  // Squares of a picture that was made in one piece
  static of(n, first, W) { const P = new Patches(n, first), { k, m } = P, D = k === 4 ? new Uint32Array(W.buffer, W.byteOffset, n * n) : W, e = k === 4 ? new Uint32Array(Uint8Array.from(first).buffer)[0] : first[0], used = []; for (let b = 0; b < m; b++) for (let a = 0; a < m; a++) { let any = false; for (let j = b * S; j < Math.min(n, b * S + S) && !any; j++) for (let q = j * n + a * S, z = j * n + Math.min(n, a * S + S); q < z; q++) if (D[q] !== e) { any = true; break; } if (any) used.push(b * m + a); }
    P.A = P.blank(new Uint8Array(P.size * (used.length + 1)), 1); for (const q of used) { const a = q % m * S, b = Math.floor(q / m) * S; P.open(q); for (let j = b; j < Math.min(n, b + S); j++) { P.see(a, j); P.A.set(W.subarray((j * n + a) * k, (j * n + Math.min(n, a + S)) * k), P.o); } } return P; }
  plain() { const { n, first, I, A, c } = this; return { n, first, I, A, c }; }
  static wake(o) { return o instanceof Patches ? o : new Patches(o.n, o.first, o); }
  // the picture in one piece again (tests)
  whole() { const { n, k } = this, W = new Uint8Array(n * n * k); for (let j = 0, q = 0; j < n; j++) for (let i = 0; i < n; i++) { const A = this.see(i, j); for (let e = 0; e < k; e++) W[q++] = A[this.o + e]; } return W; }
  picture(T, smooth = true) { const { n, k } = this, t = this.t = new T.DataTexture(null, n, n, k === 1 ? T.RedFormat : T.RGBAFormat, T.UnsignedByteType); t.minFilter = t.magFilter = smooth ? T.LinearFilter : T.NearestFilter; t.wrapS = t.wrapT = T.ClampToEdgeWrapping; t.unpackAlignment = 1; t.generateMipmaps = false; t.source.dataReady = false; /* three only makes room for it, the numbers come from send() */ t.needsUpdate = true; return t; }
  send(r) {
    if (!r?.properties || !this.t || this.there && !this.hot.size) return; const { n, k, m, size, I } = this; if (!this.there) { r.initTexture(this.t); this.there = true; this.hot.clear(); const R = new Uint8Array(n * S * k); for (let b = 0; b < m; b++) { const h = Math.min(S, n - b * S); for (let j = 0; j < h; j++) for (let a = 0; a < m; a++) { const w = Math.min(S, n - a * S), o = I[b * m + a] * size + j * S * k; R.set(this.A.subarray(o, o + w * k), (j * n + a * S) * k); } part(r, this.t, 0, b * S, n, h, R, n); } return; }
    for (const q of this.hot) { const a = q % m * S, b = Math.floor(q / m) * S; part(r, this.t, a, b, Math.min(S, n - a), Math.min(S, n - b), this.A, S, I[q] * CELLS); } this.hot.clear();
  }
}
// A part of a picture goes to the card: w x h cells to (x, y), from A with rows of `row` cells, the first of them at cell `at`. One or four numbers of 8 bits a cell, or one half float
export function part(r, t, x, y, w, h, A, row, at = 0) {
  const raw = r?.properties?.get(t).__webglTexture; if (!raw) { t.needsUpdate = true; return; } const gl = r.getContext(), s = r.state, half = A instanceof Uint16Array, k = t.format === RED ? 1 : 4, set = (n, v) => s.pixelStorei(gl[n], v);
  s.bindTexture(gl.TEXTURE_2D, raw); set('UNPACK_FLIP_Y_WEBGL', false); set('UNPACK_PREMULTIPLY_ALPHA_WEBGL', false); set('UNPACK_ALIGNMENT', 1); set('UNPACK_ROW_LENGTH', row); gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, k === 1 ? gl.RED : gl.RGBA, half ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, A, at * k); set('UNPACK_ROW_LENGTH', 0);
}
const RED = 1028; // THREE.RedFormat
