// The finest structure of the effects, made once at the start: an endless picture of 512 x 512 texels that the particle shader lays over earth and smoke when the camera is near (shader.js, grit()).
//   rg   slope of dug earth: a heap of broken crumbs with flat faces      b   its height      a   height of small round curls, for smoke
import * as THREE from 'three';
const N = 512, M = N - 1;
let done = null;
export function gritTexture() {
  if (done) return done; let s = 91237; const rnd = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }, H = new Float32Array(N * N), C = new Float32Array(N * N), out = new Uint8Array(N * N * 4), P = new Float32Array(24);
  // crumbs: few big ones, many small ones, each cut by five to eight planes
  for (let i = 0; i < 4200; i++) {
    const r = Math.min(20, 2.4 * Math.pow(1 - rnd(), -.62)), n = 5 + (rnd() * 4 | 0), cx = rnd() * N, cy = rnd() * N, top = r * (.45 + .4 * rnd()), tx = (rnd() - .5) * .5, ty = (rnd() - .5) * .5, lift = rnd() * 2.5, a0 = rnd() * 6.3, R = Math.ceil(r * 1.25);
    for (let k = 0; k < n; k++) { const a = a0 + (k + rnd() * .7) * 6.283 / n; P[k * 3] = Math.cos(a); P[k * 3 + 1] = Math.sin(a); P[k * 3 + 2] = .6 + 1.3 * rnd(); }
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const X = (cx | 0) + x, Y = (cy | 0) + y, dx = X - cx, dy = Y - cy; let h = top + tx * dx + ty * dy; for (let k = 0; k < n && h > 0; k++) { const e = (r - dx * P[k * 3] - dy * P[k * 3 + 1]) * P[k * 3 + 2]; if (e < h) h = e; } if (h > 0) { const j = (Y & M) * N + (X & M); if (h + lift > H[j]) H[j] = h + lift; } }
  }
  // curls: round heads on round heads on round heads
  for (const [r, w] of [[27, .5], [13, .34], [6, .22]]) { const L = new Float32Array(N * N), m = N * N * 2.4 / (Math.PI * r * r) | 0; for (let i = 0; i < m; i++) { const q = r * (.75 + .5 * rnd()), cx = rnd() * N, cy = rnd() * N, R = Math.ceil(q); for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const X = (cx | 0) + x, Y = (cy | 0) + y, e = q * q - (X - cx) ** 2 - (Y - cy) ** 2; if (e > 0) { const j = (Y & M) * N + (X & M), h = Math.sqrt(e) / r; if (h > L[j]) L[j] = h; } } } for (let j = 0; j < L.length; j++) C[j] += L[j] * w; }
  const even = A => { let m = 0, v = 0; for (const x of A) m += x; m /= A.length; for (const x of A) v += (x - m) ** 2; v = Math.sqrt(v / A.length); return x => Math.max(0, Math.min(255, 128 + (x - m) / v * 50)); }, fh = even(H), fc = even(C), sl = v => Math.max(0, Math.min(255, 128 + v * 72));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const j = y * N + x, o = j * 4, l = y * N, X0 = (x - 1) & M, X1 = (x + 1) & M; out[o] = sl((H[l + X0] - H[l + X1]) * .5); out[o + 1] = sl((H[((y - 1) & M) * N + x] - H[((y + 1) & M) * N + x]) * .5); out[o + 2] = fh(H[j]); out[o + 3] = fc(C[j]); }
  const t = done = new THREE.DataTexture(out, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 1; t.needsUpdate = true; return t;
}
