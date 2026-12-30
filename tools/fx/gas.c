// Kernels of the high resolution gas simulation (tools/fx/gas.py compiles this on demand: gcc -O3 -march=native -ffast-math -fopenmp -shared).
// The smoke itself lives on the grid here (fluid.c carries it with puffs instead): density and temperature are advected with the gas, so fingers swell, roll up,
// form heads and curls the way real smoke does. Second half: volume renderer with six light directions for the flipbooks.
// Arrays are [z][y][x], x fastest. Positions in cells: cell centre = i + 0.5; u sits on x faces, v on y faces, w on z faces.
#include <math.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#define MIN(a,b) ((a)<(b)?(a):(b))
#define MAX(a,b) ((a)>(b)?(a):(b))
typedef float f32;
static inline f32 cl(f32 x, f32 a, f32 b) { return x < a ? a : x > b ? b : x; }
#define PAR _Pragma("omp parallel for schedule(static)")
#define PARD _Pragma("omp parallel for schedule(dynamic, 2)")

static inline f32 tri(const f32 *restrict q, int nx, int ny, int nz, f32 x, f32 y, f32 z) {
  x = cl(x, 0, nx - 1.001f); y = cl(y, 0, ny - 1.001f); z = cl(z, 0, nz - 1.001f);
  int i = (int)x, j = (int)y, k = (int)z; f32 a = x - i, b = y - j, c = z - k; int sy = nx, sz = nx * ny, p = k * sz + j * sy + i;
  f32 p0 = (q[p] * (1 - a) + q[p + 1] * a) * (1 - b) + (q[p + sy] * (1 - a) + q[p + sy + 1] * a) * b;
  f32 p1 = (q[p + sz] * (1 - a) + q[p + sz + 1] * a) * (1 - b) + (q[p + sz + sy] * (1 - a) + q[p + sz + sy + 1] * a) * b;
  return p0 * (1 - c) + p1 * c;
}
#define VEL(X,Y,Z,A,B,C) f32 A = tri(u, nx + 1, ny, nz, X, (Y) - .5f, (Z) - .5f), B = tri(v, nx, ny + 1, nz, (X) - .5f, Y, (Z) - .5f), C = tri(w, nx, ny, nz + 1, (X) - .5f, (Y) - .5f, Z)
// Where the gas of every cell came from (cells), second order in time: three fields e of nx*ny*nz
static void trace(const f32 *restrict u, const f32 *restrict v, const f32 *restrict w, int nx, int ny, int nz, f32 dt, f32 *restrict e, const int *b) {
  size_t N = (size_t)nx * ny * nz, sz = (size_t)nx * ny; f32 h = .5f * dt;
  PAR for (int k = b[4]; k < b[5]; k++) for (int j = b[2]; j < b[3]; j++) { const f32 *U = u + ((size_t)k * ny + j) * (nx + 1), *V = v + ((size_t)k * (ny + 1) + j) * nx, *Wp = w + ((size_t)k * ny + j) * nx; f32 *o = e + ((size_t)k * ny + j) * nx;
    _Pragma("omp simd") for (int i = b[0]; i < b[1]; i++) { f32 a = .5f * (U[i] + U[i + 1]), c = .5f * (V[i] + V[i + nx]), d = .5f * (Wp[i] + Wp[i + sz]), x = i + .5f - a * h, y = j + .5f - c * h, z = k + .5f - d * h; VEL(x, y, z, a2, b2, c2); o[i] = a2 * dt; o[i + N] = b2 * dt; o[i + 2 * N] = c2 * dt; } }
}
// One field, MacCormack corrected. m*: its size, box: x0 x1 y0 y1 z0 z1 of the samples to move (the rest is copied), st: step to the neighbour cell the sample shares its face with (0: cell field)
static void adv(const f32 *restrict e, int nx, int ny, int nz, const f32 *restrict q, f32 *restrict out, f32 *restrict t, int mx, int my, int mz, long st, f32 mc, const int *b) {
  size_t N = (size_t)nx * ny * nz; int lx = st == 1, ly = st == nx, lz = st > nx; memcpy(out, q, (size_t)mx * my * mz * 4); memcpy(t, q, (size_t)mx * my * mz * 4); int x0 = MAX(b[0], lx), x1 = b[1], y0 = MAX(b[2], ly), y1 = b[3], z0 = MAX(b[4], lz), z1 = b[5]; int sy = mx, sz = mx * my;
  for (int pass = 0; pass < 2; pass++) {
    PAR for (int k = z0; k < z1; k++) for (int j = y0; j < y1; j++) { const f32 *E = e + ((size_t)k * ny + j) * nx; const f32 *o0 = q + ((size_t)k * my + j) * mx; f32 *o1 = t + ((size_t)k * my + j) * mx, *o = out + ((size_t)k * my + j) * mx;
      if (pass == 0) { _Pragma("omp simd") for (int i = x0; i < x1; i++) { f32 a = .5f * (E[i] + E[i - st]), c = .5f * (E[i + N] + E[(long)(i + N) - st]), d = .5f * (E[i + 2 * N] + E[(long)(i + 2 * N) - st]); o1[i] = tri(q, mx, my, mz, i - a, j - c, k - d); } }
      else { _Pragma("omp simd") for (int i = x0; i < x1; i++) {
        f32 a = .5f * (E[i] + E[i - st]), c = .5f * (E[i + N] + E[(long)(i + N) - st]), d = .5f * (E[i + 2 * N] + E[(long)(i + 2 * N) - st]), back = tri(t, mx, my, mz, i + a, j + c, k + d), r = o1[i] + .5f * mc * (o0[i] - back);
        int p = ((int)cl(k - d, 0, mz - 1.001f) * my + (int)cl(j - c, 0, my - 1.001f)) * mx + (int)cl(i - a, 0, mx - 1.001f); f32 s0 = q[p], s1 = q[p + 1], s2 = q[p + sy], s3 = q[p + sy + 1], s4 = q[p + sz], s5 = q[p + sz + 1], s6 = q[p + sz + sy], s7 = q[p + sz + sy + 1];
        f32 lo = MIN(MIN(MIN(s0, s1), MIN(s2, s3)), MIN(MIN(s4, s5), MIN(s6, s7))), hi = MAX(MAX(MAX(s0, s1), MAX(s2, s3)), MAX(MAX(s4, s5), MAX(s6, s7))); o[i] = r < lo || r > hi ? o1[i] : r; } }
    }
  }
}
// moves the velocity and nq cell fields. tmp: 7 fields of (nx+1)(ny+1)(nz+1) floats. Results end up in the given arrays
void step_fields(f32 *u, f32 *v, f32 *w, f32 **q, int nq, int nx, int ny, int nz, f32 dt, f32 mc, f32 mcq, const int *box, const int *qbox, f32 *tmp) {
  size_t n = (size_t)(nx + 1) * (ny + 1) * (nz + 1), a = (size_t)(nx + 1) * ny * nz, b = (size_t)nx * (ny + 1) * nz, c = (size_t)nx * ny * (nz + 1), s = (size_t)nx * ny * nz; f32 *t = tmp, *o1 = tmp + n, *o2 = tmp + 2 * n, *o3 = tmp + 3 * n, *e = tmp + 4 * n; memset(e, 0, s * 12); trace(u, v, w, nx, ny, nz, dt, e, box);
  for (int i = 0; i < nq; i++) { adv(e, nx, ny, nz, q[i], o1, t, nx, ny, nz, 0, mcq, qbox); memcpy(q[i], o1, s * 4); }
  adv(e, nx, ny, nz, u, o1, t, nx + 1, ny, nz, 1, mc, box); adv(e, nx, ny, nz, v, o2, t, nx, ny + 1, nz, nx, mc, box); adv(e, nx, ny, nz, w, o3, t, nx, ny, nz + 1, (long)nx * ny, mc, box); memcpy(u, o1, a * 4); memcpy(v, o2, b * 4); memcpy(w, o3, c * 4);
}
#define C(i,j,k) (((size_t)(k) * ny + (j)) * nx + (i))
// vorticity confinement: puts back the small swirls that the grid loses; only where there is smoke (weight = field m0)
void confine(f32 *u, f32 *v, f32 *w, const f32 *m0, int nx, int ny, int nz, f32 eps, const int *b, f32 *tmp) {
  size_t n = (size_t)(nx + 1) * (ny + 1) * (nz + 1), sy = nx, sz = (size_t)nx * ny; f32 *cx = tmp, *cy = tmp + n, *cz = tmp + 2 * n, *m = tmp + 3 * n; int X0 = MAX(b[0], 2), X1 = MIN(b[1], nx - 2), Y0 = MAX(b[2], 2), Y1 = MIN(b[3], ny - 2), Z0 = MAX(b[4], 2), Z1 = MIN(b[5], nz - 2);
  PAR for (int k = Z0 - 2; k < Z1 + 2; k++) for (int j = Y0 - 2; j < Y1 + 2; j++) for (int i = X0 - 2; i < X1 + 2; i++) { size_t c = C(i, j, k); cx[c] = .5f * (u[((size_t)k * ny + j) * (nx + 1) + i] + u[((size_t)k * ny + j) * (nx + 1) + i + 1]); cy[c] = .5f * (v[((size_t)k * (ny + 1) + j) * nx + i] + v[((size_t)k * (ny + 1) + j + 1) * nx + i]); cz[c] = .5f * (w[c] + w[c + sz]); }
  PAR for (int k = Z0 - 1; k < Z1 + 1; k++) for (int j = Y0 - 1; j < Y1 + 1; j++) for (int i = X0 - 1; i < X1 + 1; i++) { size_t c = C(i, j, k); f32 a = cz[c + sy] - cz[c - sy] - cy[c + sz] + cy[c - sz], d = cx[c + sz] - cx[c - sz] - cz[c + 1] + cz[c - 1], e = cy[c + 1] - cy[c - 1] - cx[c + sy] + cx[c - sy]; m[c] = .5f * sqrtf(a * a + d * d + e * e); }
  // the force goes straight to the faces above, right and in front of the cell pair
  f32 *f = malloc(sz * 3 * 4 * (size_t)(Z1 - Z0 + 1));
  PAR for (int k = Z0; k < Z1; k++) for (int j = Y0; j < Y1; j++) for (int i = X0; i < X1; i++) { size_t c = C(i, j, k); f32 a = .5f * (cz[c + sy] - cz[c - sy] - cy[c + sz] + cy[c - sz]), d = .5f * (cx[c + sz] - cx[c - sz] - cz[c + 1] + cz[c - 1]), e = .5f * (cy[c + 1] - cy[c - 1] - cx[c + sy] + cx[c - sy]); f32 gx = m[c + 1] - m[c - 1], gy = m[c + sy] - m[c - sy], gz = m[c + sz] - m[c - sz], l = eps * MIN(1.f, m0[c] * 4) / (sqrtf(gx * gx + gy * gy + gz * gz) + 1e-3f); f32 *o = f + 3 * ((size_t)(k - Z0) * sz + (size_t)j * nx + i); o[0] = l * (gy * e - gz * d); o[1] = l * (gz * a - gx * e); o[2] = l * (gx * d - gy * a); }
  PAR for (int k = Z0; k < Z1; k++) for (int j = Y0; j < Y1; j++) for (int i = X0 + 1; i < X1; i++) { f32 *o = f + 3 * ((size_t)(k - Z0) * sz + (size_t)j * nx + i); u[((size_t)k * ny + j) * (nx + 1) + i] += .5f * (o[0] + o[-3]); }
  PAR for (int k = Z0; k < Z1; k++) for (int j = Y0 + 1; j < Y1; j++) for (int i = X0; i < X1; i++) { f32 *o = f + 3 * ((size_t)(k - Z0) * sz + (size_t)j * nx + i); v[((size_t)k * (ny + 1) + j) * nx + i] += .5f * (o[1] + o[1 - 3 * nx]); }
  PAR for (int k = Z0 + 1; k < Z1; k++) for (int j = Y0; j < Y1; j++) for (int i = X0; i < X1; i++) { f32 *o = f + 3 * ((size_t)(k - Z0) * sz + (size_t)j * nx + i); w[((size_t)k * ny + j) * nx + i] += .5f * (o[2] + o[2 - 3 * (long)sz]); }
  free(f);
}
// buoyancy: v += dt * (a * T - b * d) on the faces between two cells
// heat leaks into the air around: rims and folds of a flame grow cooler than its inside. k: share that moves per pass (up to 1/6)
void smear(f32 *T, int nx, int ny, int nz, f32 k, int pass, f32 *t) {
  size_t sz = (size_t)nx * ny; for (int p = 0; p < pass; p++) { PAR for (int z = 1; z < nz - 1; z++) for (int j = 0; j < ny - 1; j++) { const f32 *a = T + C(0, j, z), *lo = j > 0 ? a - nx : a; f32 *o = t + C(0, j, z); o[0] = o[nx - 1] = 0; for (int i = 1; i < nx - 1; i++) o[i] = a[i] + k * (a[i - 1] + a[i + 1] + lo[i] + a[i + nx] + a[i - (long)sz] + a[i + sz] - 6 * a[i]); }
    PAR for (int z = 1; z < nz - 1; z++) memcpy(T + z * sz, t + z * sz, (sz - nx) * 4); }
}
void buoy(f32 *v, const f32 *T, const f32 *d, int nx, int ny, int nz, f32 a, f32 b) { PAR for (int k = 0; k < nz; k++) for (int j = 1; j < ny; j++) for (int i = 0; i < nx; i++) { size_t c = C(i, j, k); v[((size_t)k * (ny + 1) + j) * nx + i] += .5f * (a * (T[c] + T[c - nx]) - b * (d[c] + d[c - nx])); } }
void divergence(const f32 *u, const f32 *v, const f32 *w, const f32 *src, f32 *r, int nx, int ny, int nz) { size_t sz = (size_t)nx * ny; PAR for (int k = 0; k < nz; k++) for (int j = 0; j < ny; j++) for (int i = 0; i < nx; i++) { size_t c = C(i, j, k), a = ((size_t)k * ny + j) * (nx + 1) + i, b = ((size_t)k * (ny + 1) + j) * nx + i; r[c] = u[a + 1] - u[a] + v[b + nx] - v[b] + w[c + sz] - w[c] - (src ? src[c] : 0); } }
// open at the sides and at the top (pressure 0), closed at the bottom
void gradient(f32 *u, f32 *v, f32 *w, const f32 *p, int nx, int ny, int nz) {
  size_t sz = (size_t)nx * ny;
  PAR for (int k = 0; k < nz; k++) for (int j = 0; j < ny; j++) { f32 *o = u + ((size_t)k * ny + j) * (nx + 1); const f32 *q = p + ((size_t)k * ny + j) * nx; o[0] -= 2 * q[0]; for (int i = 1; i < nx; i++) o[i] -= q[i] - q[i - 1]; o[nx] += 2 * q[nx - 1]; }
  PAR for (int k = 0; k < nz; k++) for (int j = 0; j <= ny; j++) { f32 *o = v + ((size_t)k * (ny + 1) + j) * nx; const f32 *q = p + ((size_t)k * ny + j) * nx; if (j == 0) memset(o, 0, nx * 4); else if (j == ny) for (int i = 0; i < nx; i++) o[i] += 2 * q[i - nx]; else for (int i = 0; i < nx; i++) o[i] -= q[i] - q[i - nx]; }
  PAR for (int k = 0; k <= nz; k++) { f32 *o = w + (size_t)k * sz; const f32 *q = p + (size_t)k * sz; if (k == 0) for (size_t i = 0; i < sz; i++) o[i] -= 2 * q[i]; else if (k == nz) for (size_t i = 0; i < sz; i++) o[i] += 2 * q[(long)i - (long)sz]; else for (size_t i = 0; i < sz; i++) o[i] -= q[i] - q[(long)i - (long)sz]; }
}
// calms the gas near the open walls and far away from the smoke, so nothing builds up there
void calm(f32 *u, f32 *v, f32 *w, int nx, int ny, int nz, int B, f32 k) {
  f32 *c = malloc((B + 1) * 4); for (int i = 0; i <= B; i++) { f32 q = 1 - (f32)i / B; c[i] = 1 - k * q * q; }
  #define EDGE(i,n) c[MIN(B, MIN(i, (n) - 1 - (i)))]
  PAR for (int k0 = 0; k0 <= nz; k0++) for (int j = 0; j <= ny; j++) { f32 ez = EDGE(k0, nz + 1), ey = c[MIN(B, ny - j)], e = MIN(ez, ey); for (int i = 0; i <= nx; i++) { f32 g = MIN(e, EDGE(i, nx + 1)); if (g >= 1) continue; if (k0 < nz && j < ny) u[((size_t)k0 * ny + j) * (nx + 1) + i] *= g; if (k0 < nz && i < nx) v[((size_t)k0 * (ny + 1) + j) * nx + i] *= g; if (i < nx && j < ny) w[((size_t)k0 * ny + j) * nx + i] *= g; } }
  free(c);
}
// smooth tiling noise, n^3 (n = power of two)
static uint32_t hsh(uint32_t x) { x ^= x >> 16; x *= 0x7feb352dU; x ^= x >> 15; x *= 0x846ca68bU; x ^= x >> 16; return x; }
static f32 grad(int i, int j, int k, int per, uint32_t seed, f32 x, f32 y, f32 z) { i = ((i % per) + per) % per; j = ((j % per) + per) % per; k = ((k % per) + per) % per; uint32_t h = hsh(i * 73856093u ^ j * 19349663u ^ k * 83492791u ^ seed * 2654435761u); f32 a = (h & 1023) / 1023.f * 6.2831853f, c = ((h >> 10) & 1023) / 511.5f - 1, s = sqrtf(1 - c * c); return x * s * cosf(a) + y * s * sinf(a) + z * c; }
static f32 pn(f32 x, f32 y, f32 z, int per, uint32_t seed) { int i = floorf(x), j = floorf(y), k = floorf(z); f32 a = x - i, b = y - j, c = z - k, u = a * a * a * (a * (a * 6 - 15) + 10), v = b * b * b * (b * (b * 6 - 15) + 10), w = c * c * c * (c * (c * 6 - 15) + 10), r = 0; for (int e = 0; e < 8; e++) { int p = e & 1, q = (e >> 1) & 1, s = e >> 2; r += (p ? u : 1 - u) * (q ? v : 1 - v) * (s ? w : 1 - w) * grad(i + p, j + q, k + s, per, seed, a - p, b - q, c - s); } return r; }
void noise(f32 *out, int n, int per, int oct, f32 gain, int seed) { PAR for (int k = 0; k < n; k++) for (int j = 0; j < n; j++) for (int i = 0; i < n; i++) { f32 s = 0, a = 1; int f = per; for (int o = 0; o < oct; o++) { s += a * pn((f32)i / n * f, (f32)j / n * f, (f32)k / n * f, f, seed + o); a *= gain; f *= 2; } out[((size_t)k * n + j) * n + i] = s; } }
static inline f32 wrap(const f32 *q, int n, f32 x, f32 y, f32 z) { int i = (int)floorf(x), j = (int)floorf(y), k = (int)floorf(z), m = n - 1; f32 a = x - i, b = y - j, c = z - k; int i1 = (i + 1) & m, j1 = (j + 1) & m, k1 = (k + 1) & m; i &= m; j &= m; k &= m; const f32 *p0 = q + ((size_t)k * n + j) * n, *p1 = q + ((size_t)k * n + j1) * n, *p2 = q + ((size_t)k1 * n + j) * n, *p3 = q + ((size_t)k1 * n + j1) * n; return ((p0[i] * (1 - a) + p0[i1] * a) * (1 - b) + (p1[i] * (1 - a) + p1[i1] * a) * b) * (1 - c) + ((p2[i] * (1 - a) + p2[i1] * a) * (1 - b) + (p3[i] * (1 - a) + p3[i1] * a) * b) * c; }
// stirs the gas where there is smoke: swirls (curl of a noise field) of size `len` cells. weight: field m0, or everywhere when it is null
void stir(f32 *u, f32 *v, f32 *w, const f32 *m0, int nx, int ny, int nz, const f32 *nz3, int nn, int per, f32 len, f32 amp, f32 ox, f32 oy, f32 oz, const int *b) {
  f32 s = (f32)nn / per / len, e = 1.f; // e: one step in the noise volume
  #define PSI(A,X,Y,Z) wrap(nz3, nn, (X) + (A) * 21.3f, (Y) + (A) * 37.7f, (Z) - (A) * 11.9f)
  f32 g = amp * per / (f32)nn / (2 * e) * nn / per;
  PARD for (int k = b[4]; k < b[5]; k++) for (int j = b[2]; j < b[3]; j++) for (int i = b[0]; i < b[1]; i++) {
    size_t c = C(i, j, k); f32 k0 = m0 ? MIN(1.f, m0[c] * 3) : 1; if (k0 < .02f) continue; k0 *= g; f32 x = (i + .5f) * s + ox, y = (j + .5f) * s + oy, z = (k + .5f) * s + oz;
    f32 a = PSI(2, x, y + e, z) - PSI(2, x, y - e, z) - PSI(1, x, y, z + e) + PSI(1, x, y, z - e), d = PSI(0, x, y, z + e) - PSI(0, x, y, z - e) - PSI(2, x + e, y, z) + PSI(2, x - e, y, z), f = PSI(1, x + e, y, z) - PSI(1, x - e, y, z) - PSI(0, x, y + e, z) + PSI(0, x, y - e, z);
    size_t A = ((size_t)k * ny + j) * (nx + 1) + i, B = ((size_t)k * (ny + 1) + j) * nx + i; u[A] += k0 * a; if (j > 0) v[B] += k0 * d; w[c] += k0 * f;
  }
}
/* Solid shapes pressed into the fields. S = n x 20 floats, lengths in cells:
   0-2 start  3-5 direction (unit)  6 length  7 half width at the start  8 half width at the tip  9 shape power  10 density  11 temperature  12 speed at the start  13 speed at the tip (cells / s, along the direction)
   14 roughness 0..1  15 roughness frequency (1 / cells)  16 seed  17 how firmly the gas follows 0..1  18 outward speed (from the axis)  19 1 = only velocity */
void shapes(f32 *u, f32 *v, f32 *w, f32 *d, f32 *T, int nx, int ny, int nz, const f32 *S, int n, const f32 *nz3, int nn) {
  PARD for (int k = 0; k < nz; k++) for (int s = 0; s < n; s++) {
    const f32 *p = S + s * 20; f32 R = MAX(p[7], p[8]) * (1 + p[14]) + 1.5f, ex = p[0] + p[3] * p[6], ey = p[1] + p[4] * p[6], ez = p[2] + p[5] * p[6]; if (k + .5f < MIN(p[2], ez) - R || k + .5f > MAX(p[2], ez) + R) continue;
    int x0 = MAX(1, (int)(MIN(p[0], ex) - R)), x1 = MIN(nx - 1, (int)(MAX(p[0], ex) + R) + 1), y0 = MAX(0, (int)(MIN(p[1], ey) - R)), y1 = MIN(ny - 1, (int)(MAX(p[1], ey) + R) + 1);
    for (int j = y0; j < y1; j++) for (int i = x0; i < x1; i++) {
      f32 X = i + .5f - p[0], Y = j + .5f - p[1], Z = k + .5f - p[2], a = X * p[3] + Y * p[4] + Z * p[5], c = cl(a, 0, p[6]), q = p[6] > 0 ? c / p[6] : 0, dx = X - p[3] * c, dy = Y - p[4] * c, dz = Z - p[5] * c, dist = sqrtf(dx * dx + dy * dy + dz * dz), r = p[7] + (p[8] - p[7]) * powf(q, p[9]);
      if (dist > R) continue; if (p[14] > 0) r *= 1 + p[14] * 2.2f * wrap(nz3, nn, (i + p[16] * 17) * p[15] * 8, (j + p[16] * 31) * p[15] * 8, (k + p[16] * 53) * p[15] * 8); f32 f = cl(r - dist + .5f, 0, 1); if (f <= 0) continue;
      size_t id = C(i, j, k); if (p[19] < .5f) {  d[id] = MAX(d[id], f * p[10]); T[id] = MAX(T[id], f * p[11]); }
      f32 sp = p[12] + (p[13] - p[12]) * q, o = dist > .5f ? p[18] / dist : 0, g = f * p[17]; f32 *U = u + ((size_t)k * ny + j) * (nx + 1) + i, *V = v + ((size_t)k * (ny + 1) + j) * nx + i, *Wz = w + id;
      *U += g * (p[3] * sp + dx * o - *U); if (j > 0) *V += g * (p[4] * sp + dy * o - *V); *Wz += g * (p[5] * sp + dz * o - *Wz);
    }
  }
}
// Detail coordinates on a grid of half the size: how far the gas of every spot has come since the cycle began. o: 3 fields, metres (place of birth - place now)
void carry(f32 *o, const f32 *u, const f32 *v, const f32 *w, int nx, int ny, int nz, f32 dt, f32 dx, f32 *t) {
  int mx = nx / 2, my = ny / 2, mz = nz / 2; size_t M = (size_t)mx * my * mz; memcpy(t, o, M * 12);
  PAR for (int k = 0; k < mz; k++) for (int j = 0; j < my; j++) for (int i = 0; i < mx; i++) { f32 x = 2 * i + 1, y = 2 * j + 1, z = 2 * k + 1; VEL(x, y, z, a, b, c); f32 xm = x - .5f * dt * a, ym = y - .5f * dt * b, zm = z - .5f * dt * c; VEL(xm, ym, zm, a2, b2, c2); f32 e[3] = { a2 * dt, b2 * dt, c2 * dt }, X = (x - e[0]) * .5f - .5f, Y = (y - e[1]) * .5f - .5f, Z = (z - e[2]) * .5f - .5f; size_t id = ((size_t)k * my + j) * mx + i; for (int q = 0; q < 3; q++) o[q * M + id] = tri(t + q * M, mx, my, mz, X, Y, Z) - e[q] * dx; }
}
// Round knobs as on a cauliflower: balls of different size around scattered points. Tiling, 0 in the deepest crease .. about 1 on top. per: knobs along one edge of the volume
void knobs(f32 *out, int n, int per, int seed) {
  PARD for (int k = 0; k < n; k++) for (int j = 0; j < n; j++) for (int i = 0; i < n; i++) { f32 x = (i + .5f) / n * per, y = (j + .5f) / n * per, z = (k + .5f) / n * per, best = 0; int I = x, J = y, K = z; for (int e = 0; e < 27; e++) { int a = I + e % 3 - 1, b = J + e / 3 % 3 - 1, c = K + e / 9 - 1; uint32_t h = hsh(((a + per) % per) * 73856093u ^ ((b + per) % per) * 19349663u ^ ((c + per) % per) * 83492791u ^ seed * 2654435761u), g = hsh(h + 77); f32 px = a + .12f + .76f * (h & 1023) / 1023.f - x, py = b + .12f + .76f * ((h >> 10) & 1023) / 1023.f - y, pz = c + .12f + .76f * ((h >> 20) & 1023) / 1023.f - z, R = .62f + .40f * (g & 1023) / 1023.f, q = R * R - px * px - py * py - pz * pz; if (q > 0) best = MAX(best, sqrtf(q)); } out[((size_t)k * n + j) * n + i] = best; }
}
// burning, cooling, thinning. prm: 0 cooling (1/s * dt)  1 extra cooling when hot (T^3)  2 soot made while it cools (density per unit of temperature)  3 dissipation * dt  4 constant loss * dt  5 expansion per unit of cooling is unused  6 soot limit
void react(f32 *d, f32 *T, int nx, int ny, int nz, const f32 *prm) {
  int B = 5; PAR for (int k = 0; k < nz; k++) { f32 ek = MIN(1.f, MIN(k, nz - 1 - k) / (f32)B); for (int j = 0; j < ny; j++) { f32 ej = MIN(1.f, (ny - 1 - j) / (f32)B); for (int i = 0; i < nx; i++) { size_t c = C(i, j, k); f32 e = MIN(ek, MIN(ej, MIN(1.f, MIN(i, nx - 1 - i) / (f32)B))), t = T[c], q = d[c]; if (t > 0) { f32 n = MAX(0.f, t - t * (prm[0] + prm[1] * t * t)); q += (t - n) * prm[2] * (q < prm[6]); t = n; } q = MAX(0.f, q * (1 - prm[3]) - prm[4]); d[c] = q * e; T[c] = t < 1e-4f ? 0 : t * e; } } }
}
// smallest box around everything above a limit: x0 x1 y0 y1 z0 z1
void extent(const f32 *q, int nx, int ny, int nz, f32 lim, int *b) { int x0 = nx, x1 = -1, y0 = ny, y1 = -1, z0 = nz, z1 = -1; _Pragma("omp parallel for reduction(min:x0,y0,z0) reduction(max:x1,y1,z1)") for (int k = 0; k < nz; k++) for (int j = 0; j < ny; j++) { const f32 *p = q + C(0, j, k); for (int i = 0; i < nx; i++) if (p[i] > lim) { x0 = MIN(x0, i); x1 = MAX(x1, i); y0 = MIN(y0, j); y1 = MAX(y1, j); z0 = MIN(z0, k); z1 = MAX(z1, k); } } b[0] = x0; b[1] = x1 + 1; b[2] = y0; b[3] = y1 + 1; b[4] = z0; b[5] = z1 + 1; }

// ---------------------------------------------------------------------------------------------------------------------
static inline void cubic(f32 t, f32 *w) { f32 a = -.4f, t2 = t * t, t3 = t2 * t; w[0] = a * (t3 - 2 * t2 + t); w[1] = (a + 2) * t3 - (a + 3) * t2 + 1; w[2] = -(a + 2) * t3 + (2 * a + 3) * t2 - a * t; w[3] = a * (t2 - t3); }
// [nz][ny][nx] -> view grid [D][H][W]: x right, y up in the picture, z towards the camera. geo: 0 first x, 1 step x (cells per pixel); world y, z (cells) of view cell (0,0,0): 2 3; per step up: 4 5; per step forward: 6 7
static void resample(const f32 *q, int nx, int ny, int nz, f32 *out, int W, int H, int D, const f32 *geo) {
  f32 *a = malloc((size_t)nz * ny * W * 4); int *ix = malloc(W * 4); f32 *wx = malloc(W * 16); for (int i = 0; i < W; i++) { f32 x = geo[0] + geo[1] * i - .5f; int k = (int)floorf(x); ix[i] = k; cubic(x - k, wx + i * 4); }
  PAR for (int k = 0; k < nz; k++) for (int j = 0; j < ny; j++) { const f32 *p = q + C(0, j, k); f32 *o = a + ((size_t)k * ny + j) * W; for (int i = 0; i < W; i++) { int x = ix[i]; if (x < -1 || x > nx) { o[i] = 0; continue; } f32 s = 0; for (int e = 0; e < 4; e++) { int X = x + e - 1; if (X >= 0 && X < nx) s += wx[i * 4 + e] * p[X]; } o[i] = s; } }
  PARD for (int k = 0; k < D; k++) for (int j = 0; j < H; j++) { f32 *o = out + ((size_t)k * H + j) * W; memset(o, 0, W * 4); f32 y = geo[2] + geo[4] * j + geo[6] * k - .5f, z = geo[3] + geo[5] * j + geo[7] * k - .5f; int J = (int)floorf(y), K = (int)floorf(z); if (y < -1.2f || J > ny || K < -1 || K > nz) continue; f32 wy[4], wz[4]; cubic(y - J, wy); cubic(z - K, wz);
    for (int b = 0; b < 4; b++) for (int c = 0; c < 4; c++) { int Y = J + c - 1, Z = K + b - 1; if (Y < 0) Y = 0; if (Y >= ny || Z < 0 || Z >= nz) continue; f32 g = wy[c] * wz[b]; const f32 *p = a + ((size_t)Z * ny + Y) * W; for (int i = 0; i < W; i++) o[i] += g * p[i]; } }
  free(a); free(ix); free(wx);
}
static void box1(f32 *a, f32 *t, int n, size_t st, int r) { f32 s = 0, k = 1.f / (2 * r + 1); for (int i = -r; i <= r; i++) s += a[(size_t)(i < 0 ? 0 : i > n - 1 ? n - 1 : i) * st]; for (int i = 0; i < n; i++) { t[i] = s * k; s += a[(size_t)MIN(n - 1, i + r + 1) * st] - a[(size_t)MAX(0, i - r) * st]; } for (int i = 0; i < n; i++) a[(size_t)i * st] = t[i]; }
static void box3(f32 *a, int nx, int ny, int nz, int r, int rz, int pass) { for (int p = 0; p < pass; p++) { _Pragma("omp parallel") { f32 *t = malloc(4 * (size_t)(nx + ny + nz)); _Pragma("omp for") for (int k = 0; k < nz; k++) { for (int j = 0; j < ny; j++) box1(a + ((size_t)k * ny + j) * nx, t, nx, 1, r); for (int i = 0; i < nx; i++) box1(a + (size_t)k * ny * nx + i, t, ny, nx, r); } _Pragma("omp for") for (int j = 0; j < ny; j++) for (int i = 0; i < nx; i++) box1(a + (size_t)j * nx + i, t, nz, (size_t)nx * ny, rz); free(t); } } }
// Fuel is never mixed evenly: lean lines between the rich grains cool first. So a fire that cools breaks up into glowing cells with dark gaps, and the cells shrink to sparks. h: temperature, p: how rich the mixture is here
static inline f32 burn(f32 h, f32 p) { // p: 0 lean .. 1 rich
  if (h < .05f) return h; f32 c = MAX(0.f, .96f - h), e = MIN(1.f, p) - c * (.55f + 1.2f * c), g = cl((e + .10f) * 7, 0, 1); // e: how far inside a grain
  f32 top = .44f + .57f * h, w = cl((h - .84f) / .16f, 0, 1), q = MIN(top, .20f + .30f * h + 1.7f * MAX(e, 0.f)) * g * g * (3 - 2 * g) + (1 - g) * h * .25f; w *= w * (3 - 2 * w); return q + (top - q) * w; // fresh fuel burns evenly
}
/* One picture. d, T: density and temperature on the grid; cones: extra crisp spikes, m x 12 floats in view cells: start xyz, unit direction xyz, length, half width at the start, at the tip, density, temperature, seed
   prm: 0 extinction per view cell at full density  1 density where smoke begins  2 density where it is full  3 light: share of the extinction it sees  4 sideways spread of the light  5 share of the light that is scattered many times  6 extinction seen by that part
        7 relief (how much the slope of the surface counts)  8 blur of the surface for the slope, view cells  9 heat: smoke hides it (extinction factor)  10 heat power  11 depth step in view cells (z)  12 share of the light that the whole cloud shades  13 its extinction per view cell  14 its blur, view cells  15 wrap of the relief  16 gain of the light  17 highest temperature  18 heat: factor  19 minus this  20 burning cells: pattern steps per metre (0: off)  22 23 unused  24 how much folds cool the fire  25 knobs: strength 0..1  26 how far they stand out  27 blur of the shape under them, view cells  28 29 where it begins, where it is full  30 knobs: pattern steps per metre
   k0, k1: detail coordinates of the two overlapping cycles (or null), kp: their weights 0 1, shifts of the pattern 2-4 5-7, cell size 8
   balls: puffs that travel with the gas, nb x 16 floats in view cells: centre 0-2 (z in view cells too)  3 half width  4 width of the rim  5 density  6 how far the knobs stand out (share of the half width)  7 half width in steps of the knob pattern  8-10 shift of the pattern  11 brightness  12 temperature  13 14 speed on the picture (cells of the simulation per second)  15 how far they are out of round
   prm 21: share of the gas itself that is drawn
   out: H x W x 10: coverage, light from right, left, top, bottom, front, back, temperature, motion x, y (premultiplied by coverage; rows run downwards) */
void render(const f32 *d, const f32 *T, const f32 *u, const f32 *v, const f32 *w, int nx, int ny, int nz, int W, int H, int D, const f32 *geo, const f32 *cones, int nc, const f32 *prm, const f32 *nz3, int nn, const f32 *kn3, const f32 *k0, const f32 *k1, const f32 *kp, const f32 *balls, int nb, f32 *out) {
  size_t S = (size_t)W * H, N = S * D; int *own = NULL; f32 *rho = malloc(N * 4), *tm = malloc(N * 4), *sm = malloc(N * 4), *wv = calloc(N, 4); resample(d, nx, ny, nz, rho, W, H, D, geo); resample(T, nx, ny, nz, tm, W, H, D, geo); f32 lo = prm[1], hi = prm[2], zs = prm[11], heat = prm[18], heat0 = prm[19]; // heat: that of the gas itself, without the thinning at its edge
  f32 kk = prm[25], cf = prm[20], *base = NULL, *pat = NULL; int mx = nx / 2, my = ny / 2, mz = nz / 2; size_t M = (size_t)mx * my * mz;
  if (kk > 0) { base = malloc(N * 4); PAR for (size_t i = 0; i < N; i++) { f32 q = cl((rho[i] - lo) / (hi - lo), 0, 1); base[i] = q * q * (3 - 2 * q); } int r = MAX(1, (int)(prm[27] + .5f)); box3(base, W, H, D, r, MAX(1, (int)(r / zs + .5f)), 2); }
  if (cf > 0) { pat = malloc(N * 4); PAR for (size_t i = 0; i < N; i++) pat[i] = 1; }
  PARD for (int k = 0; k < D; k++) for (int j = 0; j < H; j++) { size_t c = ((size_t)k * H + j) * W; f32 *o = rho + c, *h = tm + c, y = geo[2] + geo[4] * j + geo[6] * k, z = geo[3] + geo[5] * j + geo[7] * k, g = cl(y * 1.5f + .2f, 0, 1); for (int i = 0; i < W; i++) {
    f32 raw = o[i], bs = base ? base[c + i] : 0; int fire = cf > 0 && h[i] > .02f; h[i] = h[i] <= 0 || raw <= 0 ? 0 : MIN(1.05f, h[i] / MAX(raw, .12f)) * heat - heat0; f32 q = (raw - lo) / (hi - lo);
    if ((bs > .03f || fire) && k0) { // pattern that travels with the gas: two cycles, each fades in and out
      f32 x = geo[0] + geo[1] * i, X = x * .5f - .5f, Y = y * .5f - .5f, Z = z * .5f - .5f, a = 0, b = 0; for (int e = 0; e < 2; e++) { f32 w0 = kp[e]; if (w0 < .02f) continue; const f32 *K = e ? k1 : k0, *s0 = kp + 2 + 3 * e; f32 P[3] = { x * kp[8] + tri(K, mx, my, mz, X, Y, Z), y * kp[8] + tri(K + M, mx, my, mz, X, Y, Z), z * kp[8] + tri(K + 2 * M, mx, my, mz, X, Y, Z) };
        if (bs > .03f) { f32 f = prm[30], A = P[0] * f + s0[0], B = P[1] * f + s0[1], C0 = P[2] * f + s0[2]; a += w0 * (.64f * wrap(kn3, nn, A, B, C0) + .36f * wrap(kn3, nn, A * 2.3f + 9, B * 2.3f + 5, C0 * 2.3f + 3) - .62f); }
        if (fire) { f32 A = P[0] * cf + s0[1], B = P[1] * cf + s0[2], C0 = P[2] * cf + s0[0]; b += w0 * (fabsf(wrap(nz3, nn, A, B, C0) + .38f * wrap(nz3, nn, A * 2.2f + 9, B * 2.2f + 5, C0 * 2.2f + 3)) * 1.45f - .42f); } }
      f32 nr = 1 / sqrtf(kp[0] * kp[0] + kp[1] * kp[1] + 1e-6f); if (fire) pat[c + i] = .42f + b * nr; if (bs > .03f) q += kk * ((bs + prm[26] * a * nr - prm[28]) / (prm[29] - prm[28]) - q); }
    q = cl(q, 0, 1); o[i] = q * q * (3 - 2 * q) * g * MAX(1.f, raw / hi) * prm[21]; } }
  free(base);
  // the puffs: knobbly balls. The pattern sits on their skin, so the knobs keep their shape while the gas carries them along
  if (nb > 0) { own = malloc(N * 4); PAR for (size_t i = 0; i < N; i++) own[i] = -1;
    PARD for (int k = 0; k < D; k++) { f32 zk = (k + .5f) * zs; for (int b = 0; b < nb; b++) { const f32 *p = balls + b * 16; f32 R = p[3] * (1 + p[6] * .45f + p[15]) + p[4], Z = zk - p[2]; if (fabsf(Z) > R) continue; f32 rr = sqrtf(R * R - Z * Z); int x0 = MAX(0, (int)(p[0] - rr)), x1 = MIN(W - 1, (int)(p[0] + rr) + 1), y0 = MAX(0, (int)(p[1] - rr)), y1 = MIN(H - 1, (int)(p[1] + rr) + 1); f32 in = p[3] * (1 - p[6] * .62f - p[15]) - p[4], e = 1 / p[4];
      for (int j = y0; j <= y1; j++) { f32 Y = j + .5f - p[1], wy = geo[2] + geo[4] * j + geo[6] * k, gr = cl(wy * 1.5f + .4f, 0, 1); size_t c = ((size_t)k * H + j) * W; if (gr <= 0) continue; for (int i = x0; i <= x1; i++) { f32 X = i + .5f - p[0], l2 = X * X + Y * Y + Z * Z; if (l2 > R * R) continue; f32 l = sqrtf(l2) + 1e-3f, f;
        if (l < in) f = 1; else { f32 n = p[7] / l, A = X * n + p[8], B = Y * n + p[9], C0 = Z * n + p[10], q = .66f * wrap(kn3, nn, A, B, C0) + .34f * wrap(kn3, nn, A * 2.3f + 9, B * 2.3f + 5, C0 * 2.3f + 3) - .62f, u0 = p[15] > 0 ? wrap(nz3, nn, A * .45f, B * .45f, C0 * .45f) * 1.6f : 0; f = cl((p[3] * (1 + p[6] * q + p[15] * u0) - l) * e + .5f, 0, 1); f = f * f * (3 - 2 * f); }
        f *= p[5] * gr; if (f > rho[c + i] || (own[c + i] < 0 && f > .35f)) { rho[c + i] = MAX(rho[c + i], f); own[c + i] = b; if (p[12] > 0) tm[c + i] = MAX(tm[c + i], p[12]); } } } } } }

  // crisp spikes of the first moments, finer than the grid of the simulation
  PARD for (int k = 0; k < D; k++) for (int c = 0; c < nc; c++) { const f32 *p = cones + c * 12; f32 zk = (k + .5f) * zs, R = MAX(p[7], p[8]) * 1.4f + 1.5f, e2 = p[2] + p[5] * p[6]; if (zk < MIN(p[2], e2) - R - zs || zk > MAX(p[2], e2) + R + zs) continue; f32 e0 = p[0] + p[3] * p[6], e1 = p[1] + p[4] * p[6]; int x0 = MAX(0, (int)(MIN(p[0], e0) - R)), x1 = MIN(W - 1, (int)(MAX(p[0], e0) + R) + 1), y0 = MAX(0, (int)(MIN(p[1], e1) - R)), y1 = MIN(H - 1, (int)(MAX(p[1], e1) + R) + 1);
    for (int j = y0; j <= y1; j++) for (int i = x0; i <= x1; i++) { f32 X = i + .5f - p[0], Y = j + .5f - p[1], Z = zk - p[2], a = X * p[3] + Y * p[4] + Z * p[5], q = cl(a, 0, p[6]), f = q / MAX(p[6], 1e-3f), dx = X - p[3] * q, dy = Y - p[4] * q, dz = Z - p[5] * q, dist = sqrtf(dx * dx + dy * dy + dz * dz); if (dist > R) continue;
      f32 r = p[7] + (p[8] - p[7]) * f, l = p[7] > 0 ? 1 / p[7] : 0, n1 = wrap(nz3, nn, a * l * 1.1f + p[11] * 11, dx * l * 5 + p[11] * 23, dz * l * 5 + dy * l * 4), n2 = wrap(nz3, nn, a * l * 2.4f + p[11] * 5, dx * l * 13, dz * l * 13 + dy * l * 10); r *= 1 + .55f * n1 + .38f * n2; f32 g = cl((r - dist) * .8f + .5f, 0, 1); if (g <= 0) continue; size_t id = ((size_t)k * H + j) * W + i; rho[id] = MAX(rho[id], g * p[9]); tm[id] = MAX(tm[id], p[10] < 0 ? -(.72f + .28f * g) * p[10] * (1 - .3f * f * f * f) : g * p[10] * MAX(0.f, 1 - f * 1.6f)); if (pat && p[10] < 0) pat[id] = 1; } }
  if (prm[17] > 0) PAR for (size_t i = 0; i < N; i++) tm[i] = MIN(tm[i], prm[17]);
  // smoothed copy: slopes of the surface
  memcpy(sm, rho, N * 4); PAR for (size_t i = 0; i < N; i++) sm[i] = MIN(sm[i], 1.f); int br = (int)(prm[8] + .5f); if (br > 0) box3(sm, W, H, D, br, MAX(1, (int)(br / zs + .5f)), 2);
  // the cloud as a whole, half resolution: its far side lies in its own shadow
  int w2 = (W + 1) / 2, h2 = (H + 1) / 2, d2 = (D + 1) / 2; f32 *wd = malloc((size_t)w2 * h2 * d2 * 4); f32 k3 = prm[12], s3 = prm[13];
  PAR for (int k = 0; k < d2; k++) for (int j = 0; j < h2; j++) for (int i = 0; i < w2; i++) { f32 q = 0; for (int e = 0; e < 8; e++) { int a = MIN(W - 1, 2 * i + (e & 1)), b = MIN(H - 1, 2 * j + ((e >> 1) & 1)), c = MIN(D - 1, 2 * k + (e >> 2)); q += MIN(1.f, rho[((size_t)c * H + b) * W + a]); } wd[((size_t)k * h2 + j) * w2 + i] = q * .125f; }
  int wr = MAX(1, (int)(prm[14] * .5f + .5f)); box3(wd, w2, h2, d2, wr, MAX(1, (int)(wr / zs + .5f)), 2);
  memset(out, 0, S * 40); f32 sg = prm[0] * zs, hh = prm[9], hp = prm[10];
  // front to back: how much of every cell is seen
  PAR for (int j = 0; j < H; j++) { f32 *t = malloc(W * 4), *th = malloc(W * 4), *den = calloc(W, 4); f32 *o = out + (size_t)(H - 1 - j) * W * 10; for (int i = 0; i < W; i++) t[i] = th[i] = 1; for (int k = D - 1; k >= 0; k--) { size_t c = ((size_t)k * H + j) * W; for (int i = 0; i < W; i++) { f32 r = rho[c + i], h = tm[c + i]; if (r <= 0) continue; if (pat && t[i] > .02f) h = burn(h, pat[c + i]); f32 a = 1 - expf(-sg * r), q = t[i] * a; wv[c + i] = q; t[i] -= q; f32 e = 1 - expf(-sg * hh * r), g = th[i] * e; den[i] += g; if (h > .02f) o[i * 10 + 7] += g * powf(h, hp); th[i] -= g; } } for (int i = 0; i < W; i++) { o[i * 10] = 1 - t[i]; o[i * 10 + 7] = den[i] > 1e-4f ? (1 - t[i]) * powf(o[i * 10 + 7] / den[i], 1 / hp) : 0; } free(t); free(th); free(den); }
  // motion
  PAR for (int j = 0; j < H; j++) for (int k = 0; k < D; k++) for (int i = 0; i < W; i++) { size_t id = ((size_t)k * H + j) * W + i; f32 q = wv[id]; if (q < .01f) continue; if (own && own[id] >= 0) { const f32 *p = balls + own[id] * 16; f32 *o = out + ((size_t)(H - 1 - j) * W + i) * 10; o[8] += q * p[13]; o[9] += q * p[14]; continue; } f32 x = geo[0] + geo[1] * i, y = geo[2] + geo[4] * j + geo[6] * k, z = geo[3] + geo[5] * j + geo[7] * k; VEL(x, y, z, a, b, c); f32 *o = out + ((size_t)(H - 1 - j) * W + i) * 10; o[8] += q * a; o[9] += q * (b * geo[4] + c * geo[5]) / sqrtf(geo[4] * geo[4] + geo[5] * geo[5]); }
  // light from six sides: the way through the smoke on a grid of half the resolution, the relief of the surface at full resolution
  f32 ls = prm[3], sp = prm[4], mk = prm[5], ms = prm[6], rel = prm[7], wp = prm[15], gain = prm[16]; size_t S2 = (size_t)w2 * h2, N2 = S2 * d2; f32 *r2 = malloc(N2 * 4), *la = malloc(N2 * 4), *lb = malloc(N2 * 4);
  PAR for (int k = 0; k < d2; k++) for (int j = 0; j < h2; j++) for (int i = 0; i < w2; i++) { f32 q = 0; for (int e = 0; e < 8; e++) { int a = MIN(W - 1, 2 * i + (e & 1)), b = MIN(H - 1, 2 * j + ((e >> 1) & 1)), c = MIN(D - 1, 2 * k + (e >> 2)); q += rho[((size_t)c * H + b) * W + a]; } r2[((size_t)k * h2 + j) * w2 + i] = q * .125f; }
  #define EXPN(x) (1.f / (1.f + (x) * (1.f + (x) * (.5f + (x) * (.1666667f + (x) * .0416667f)))))
  for (int dir = 0; dir < 6; dir++) {
    int ax = dir >> 1, neg = dir & 1; f32 st = 2 * (ax == 2 ? zs : 1), se = prm[0] * st * ls, s2 = prm[0] * st * ms, q3 = s3 * st; long sd = (ax == 0 ? 1 : ax == 1 ? (long)W : (long)S) * (neg ? -1 : 1);
    // la: single light x shade of the whole cloud at the near face of every cell, lb: light that was scattered many times
    #define SWEEP(ROWS, IDX, NA, NB) { int A = NA, B = NB; size_t M = (size_t)A * B; f32 *t = malloc(M * 4), *t2 = malloc(M * 4), *t3 = malloc(M * 4), *n1 = malloc(M * 4), *n2 = malloc(M * 4); for (size_t i = 0; i < M; i++) t[i] = t2[i] = t3[i] = 1; \
      for (int l = 0; l < L; l++) { int s = neg ? l : L - 1 - l; \
        PAR for (int a = 0; a < A; a++) { size_t m0 = (size_t)a * B; _Pragma("omp simd") for (int b = 0; b < B; b++) { size_t id = IDX, m = m0 + b; f32 r = r2[id], x1 = se * r, x2 = s2 * r, e = EXPN(x1), e2 = EXPN(x2), h = 1 - q3 * wd[id] * .5f; la[id] = t[m] * (.5f + .5f * e) * (1 - k3 + k3 * t3[m] * h); lb[id] = t2[m] * (.5f + .5f * e2); t3[m] *= h * h; n1[m] = t[m] * e; n2[m] = t2[m] * e2; } } \
        PAR for (int a = 0; a < A; a++) { size_t m0 = (size_t)a * B, u0 = a > 0 ? m0 - B : m0, u1 = a < A - 1 ? m0 + B : m0; for (int b = 0; b < B; b++) { int b0 = b > 0 ? b - 1 : b, b1 = b < B - 1 ? b + 1 : b; t[m0 + b] = n1[m0 + b] + sp * 1.4f * ((n1[u0 + b] + n1[u1 + b] + n1[m0 + b0] + n1[m0 + b1]) * .25f - n1[m0 + b]); t2[m0 + b] = n2[m0 + b] + .95f * ((n2[u0 + b] + n2[u1 + b] + n2[m0 + b0] + n2[m0 + b1]) * .25f - n2[m0 + b]); } } } \
      free(t); free(t2); free(t3); free(n1); free(n2); }
    if (ax == 0) { int L = w2; SWEEP(d2, ((size_t)a * h2 + b) * w2 + s, d2, h2) } else if (ax == 1) { int L = h2; SWEEP(d2, ((size_t)a * h2 + s) * w2 + b, d2, w2) } else { int L = d2; SWEEP(h2, ((size_t)s * h2 + a) * w2 + b, h2, w2) }
    // what the camera sees of it
    PARD for (int j = 0; j < H; j++) { f32 *o = out + (size_t)(H - 1 - j) * W * 10 + 1 + dir; f32 fj = (j - .5f) * .5f; int j0 = MAX(0, (int)floorf(fj)), j1 = MIN(h2 - 1, j0 + 1); fj = cl(fj - j0, 0, 1);
      for (int k = 0; k < D; k++) { size_t c = ((size_t)k * H + j) * W; f32 fk = (k - .5f) * .5f; int k0 = MAX(0, (int)floorf(fk)), k1 = MIN(d2 - 1, k0 + 1); fk = cl(fk - k0, 0, 1); size_t q00 = ((size_t)k0 * h2 + j0) * w2, q01 = ((size_t)k0 * h2 + j1) * w2, q10 = ((size_t)k1 * h2 + j0) * w2, q11 = ((size_t)k1 * h2 + j1) * w2; f32 w00 = (1 - fk) * (1 - fj), w01 = (1 - fk) * fj, w10 = fk * (1 - fj), w11 = fk * fj;
        for (int i = 0; i < W; i++) { f32 q = wv[c + i]; if (q < 1e-3f) continue; size_t id = c + i; f32 fi = (i - .5f) * .5f; int i0 = MAX(0, (int)floorf(fi)), i1 = MIN(w2 - 1, i0 + 1); fi = cl(fi - i0, 0, 1);
          #define PICK(v) ((w00 * v[q00 + i0] + w01 * v[q01 + i0] + w10 * v[q10 + i0] + w11 * v[q11 + i0]) * (1 - fi) + (w00 * v[q00 + i1] + w01 * v[q01 + i1] + w10 * v[q10 + i1] + w11 * v[q11 + i1]) * fi)
          f32 f = 1; if (rel > 0 && i > 0 && j > 0 && k > 0 && i < W - 1 && j < H - 1 && k < D - 1) { f32 gx = sm[id - 1] - sm[id + 1], gy = sm[id - W] - sm[id + W], gz = (sm[id - S] - sm[id + S]) / zs, gl = sqrtf(gx * gx + gy * gy + gz * gz) + 2e-3f, g = (sm[id - sd] - sm[id + sd]) / (ax == 2 ? zs : 1) / gl; f = cl((g + wp) / (1 + wp), 0, 1); f = 1 - rel + rel * f * f * (3 - 2 * f); }
          if (own && own[id] >= 0) q *= balls[own[id] * 16 + 11]; o[i * 10] += q * gain * ((1 - mk) * PICK(la) * f + mk * PICK(lb) * (.5f + .5f * f)); } } }
  }
  if (prm[24] > 0) PAR for (size_t i = 0; i < S; i++) { f32 *o = out + i * 10, q = 0; if (o[7] <= 0) continue; for (int e = 1; e < 7; e++) q += o[e]; q = cl((q / (6 * MAX(o[0], .02f)) - .08f) / .34f, 0, 1); o[7] *= 1 - prm[24] * (1 - q * q * (3 - 2 * q)); }
  free(r2); free(la); free(lb);
  free(rho); free(tm); free(sm); free(wv); free(wd); free(pat); free(own);
}
