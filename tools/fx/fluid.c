// Kernels of the effect baker (tools/fx/bake.py compiles this on demand: gcc -O3 -march=native -ffast-math -fopenmp -shared).
// 1. a staggered-grid gas solver: advection, vorticity confinement, forces from and to moving smoke puffs (pressure is solved in Python with a cosine transform)
// 2. a volume renderer: puffs with billowing surfaces -> density/temperature grid seen from the game camera -> light marched through it from six sides.
// Arrays are [z][y][x], x fastest. Grid positions are in cells: cell centre = i + 0.5; u sits on x faces, v on y faces, w on z faces.
#include <math.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#define MIN(a,b) ((a)<(b)?(a):(b))
#define MAX(a,b) ((a)>(b)?(a):(b))
typedef float f32;
static inline f32 clampf(f32 x, f32 a, f32 b) { return x < a ? a : x > b ? b : x; }

static inline f32 tri(const f32 *q, int nx, int ny, int nz, f32 x, f32 y, f32 z) {
  x = clampf(x, 0, nx - 1.001f); y = clampf(y, 0, ny - 1.001f); z = clampf(z, 0, nz - 1.001f);
  int i = (int)x, j = (int)y, k = (int)z; f32 a = x - i, b = y - j, c = z - k; const f32 *p = q + ((size_t)k * ny + j) * nx + i; size_t sy = nx, sz = (size_t)nx * ny;
  f32 p0 = (p[0] * (1 - a) + p[1] * a) * (1 - b) + (p[sy] * (1 - a) + p[sy + 1] * a) * b;
  f32 p1 = (p[sz] * (1 - a) + p[sz + 1] * a) * (1 - b) + (p[sz + sy] * (1 - a) + p[sz + sy + 1] * a) * b;
  return p0 * (1 - c) + p1 * c;
}
typedef struct { const f32 *u, *v, *w; int nx, ny, nz; } Vel;
static inline void vel(const Vel *V, f32 x, f32 y, f32 z, f32 *o) {
  o[0] = tri(V->u, V->nx + 1, V->ny, V->nz, x, y - .5f, z - .5f);
  o[1] = tri(V->v, V->nx, V->ny + 1, V->nz, x - .5f, y, z - .5f);
  o[2] = tri(V->w, V->nx, V->ny, V->nz + 1, x - .5f, y - .5f, z);
}
// one velocity component, MacCormack corrected semi-Lagrangian step
static void adv1(const Vel *V, const f32 *q, f32 *out, int mx, int my, int mz, f32 ox, f32 oy, f32 oz, f32 dt, f32 mc) {
  size_t n = (size_t)mx * my * mz; f32 *t = malloc(n * 4);
  #pragma omp parallel for schedule(static)
  for (int k = 0; k < mz; k++) for (int j = 0; j < my; j++) for (int i = 0; i < mx; i++) {
    f32 x = i + ox, y = j + oy, z = k + oz, a[3]; vel(V, x, y, z, a); f32 h = .5f * dt, b[3]; vel(V, x - a[0] * h, y - a[1] * h, z - a[2] * h, b);
    t[((size_t)k * my + j) * mx + i] = tri(q, mx, my, mz, x - b[0] * dt - ox, y - b[1] * dt - oy, z - b[2] * dt - oz);
  }
  if (mc <= 0) { memcpy(out, t, n * 4); free(t); return; }
  #pragma omp parallel for schedule(static)
  for (int k = 0; k < mz; k++) for (int j = 0; j < my; j++) for (int i = 0; i < mx; i++) {
    size_t id = ((size_t)k * my + j) * mx + i; f32 x = i + ox, y = j + oy, z = k + oz, a[3]; vel(V, x, y, z, a); f32 h = .5f * dt, b[3], c[3]; vel(V, x - a[0] * h, y - a[1] * h, z - a[2] * h, b); vel(V, x + a[0] * h, y + a[1] * h, z + a[2] * h, c);
    f32 back = tri(t, mx, my, mz, x + c[0] * dt - ox, y + c[1] * dt - oy, z + c[2] * dt - oz), r = t[id] + .5f * mc * (q[id] - back);
    f32 px = clampf(x - b[0] * dt - ox, 0, mx - 1.001f), py = clampf(y - b[1] * dt - oy, 0, my - 1.001f), pz = clampf(z - b[2] * dt - oz, 0, mz - 1.001f); int ii = (int)px, jj = (int)py, kk = (int)pz; f32 lo = 1e9f, hi = -1e9f;
    for (int e = 0; e < 8; e++) { f32 s = q[((size_t)(kk + (e >> 2)) * my + jj + ((e >> 1) & 1)) * mx + ii + (e & 1)]; lo = MIN(lo, s); hi = MAX(hi, s); }
    out[id] = clampf(r, lo, hi);
  }
  free(t);
}
void advect_velocity(f32 *u, f32 *v, f32 *w, int nx, int ny, int nz, f32 dt, f32 mc) {
  size_t a = (size_t)(nx + 1) * ny * nz, b = (size_t)nx * (ny + 1) * nz, c = (size_t)nx * ny * (nz + 1); f32 *u0 = malloc(a * 4), *v0 = malloc(b * 4), *w0 = malloc(c * 4); memcpy(u0, u, a * 4); memcpy(v0, v, b * 4); memcpy(w0, w, c * 4);
  Vel V = { u0, v0, w0, nx, ny, nz };
  adv1(&V, u0, u, nx + 1, ny, nz, 0, .5f, .5f, dt, mc); adv1(&V, v0, v, nx, ny + 1, nz, .5f, 0, .5f, dt, mc); adv1(&V, w0, w, nx, ny, nz + 1, .5f, .5f, 0, dt, mc);
  free(u0); free(v0); free(w0);
}
// Vorticity confinement: puts back the small swirls that the grid loses.
void confine(f32 *u, f32 *v, f32 *w, int nx, int ny, int nz, f32 eps) {
  size_t n = (size_t)nx * ny * nz; f32 *cx = malloc(n * 4), *cy = malloc(n * 4), *cz = malloc(n * 4), *m = calloc(n, 4), *om = calloc(n * 3, 4);
  #define C(i,j,k) (((size_t)(k) * ny + (j)) * nx + (i))
  #pragma omp parallel for
  for (int k = 0; k < nz; k++) for (int j = 0; j < ny; j++) for (int i = 0; i < nx; i++) {
    size_t c = C(i, j, k); cx[c] = .5f * (u[((size_t)k * ny + j) * (nx + 1) + i] + u[((size_t)k * ny + j) * (nx + 1) + i + 1]); cy[c] = .5f * (v[((size_t)k * (ny + 1) + j) * nx + i] + v[((size_t)k * (ny + 1) + j + 1) * nx + i]); cz[c] = .5f * (w[((size_t)k * ny + j) * nx + i] + w[((size_t)(k + 1) * ny + j) * nx + i]);
  }
  #pragma omp parallel for
  for (int k = 1; k < nz - 1; k++) for (int j = 1; j < ny - 1; j++) for (int i = 1; i < nx - 1; i++) {
    size_t c = C(i, j, k), sy = nx, sz = (size_t)nx * ny; f32 a = .5f * (cz[c + sy] - cz[c - sy] - cy[c + sz] + cy[c - sz]), b = .5f * (cx[c + sz] - cx[c - sz] - cz[c + 1] + cz[c - 1]), d = .5f * (cy[c + 1] - cy[c - 1] - cx[c + sy] + cx[c - sy]);
    om[c * 3] = a; om[c * 3 + 1] = b; om[c * 3 + 2] = d; m[c] = sqrtf(a * a + b * b + d * d);
  }
  #pragma omp parallel for
  for (int k = 0; k < nz; k++) for (int j = 0; j < ny; j++) for (int i = 0; i < nx; i++) {
    size_t c = C(i, j, k), sy = nx, sz = (size_t)nx * ny; f32 fx = 0, fy = 0, fz = 0;
    if (i > 1 && j > 1 && k > 1 && i < nx - 2 && j < ny - 2 && k < nz - 2) { f32 gx = m[c + 1] - m[c - 1], gy = m[c + sy] - m[c - sy], gz = m[c + sz] - m[c - sz], l = 1.f / (sqrtf(gx * gx + gy * gy + gz * gz) + 1e-4f); gx *= l; gy *= l; gz *= l; f32 *o = om + c * 3; fx = eps * (gy * o[2] - gz * o[1]); fy = eps * (gz * o[0] - gx * o[2]); fz = eps * (gx * o[1] - gy * o[0]); }
    cx[c] = fx; cy[c] = fy; cz[c] = fz;
  }
  #pragma omp parallel for
  for (int k = 0; k < nz; k++) for (int j = 0; j < ny; j++) for (int i = 1; i < nx; i++) u[((size_t)k * ny + j) * (nx + 1) + i] += .5f * (cx[C(i, j, k)] + cx[C(i - 1, j, k)]);
  #pragma omp parallel for
  for (int k = 0; k < nz; k++) for (int j = 1; j < ny; j++) for (int i = 0; i < nx; i++) v[((size_t)k * (ny + 1) + j) * nx + i] += .5f * (cy[C(i, j, k)] + cy[C(i, j - 1, k)]);
  #pragma omp parallel for
  for (int k = 1; k < nz; k++) for (int j = 0; j < ny; j++) for (int i = 0; i < nx; i++) w[((size_t)k * ny + j) * nx + i] += .5f * (cz[C(i, j, k)] + cz[C(i, j, k - 1)]);
  free(cx); free(cy); free(cz); free(m); free(om);
}
// Puffs push the gas: P = n x 12 floats: x y z r | fx fy fz (acceleration * dt) | ax ay az (swirl: angular speed * dt) | weight | drag 0..1 towards (vx,vy,vz)=V
void puff_forces(f32 *u, f32 *v, f32 *w, int nx, int ny, int nz, const f32 *P, const f32 *V, int n) {
  f32 *arr[3] = { u, v, w }; int dx[3] = { nx + 1, nx, nx }, dy[3] = { ny, ny + 1, ny }, dz[3] = { nz, nz, nz + 1 }; f32 ox[3] = { 0, .5f, .5f }, oy[3] = { .5f, 0, .5f }, oz[3] = { .5f, .5f, 0 };
  #pragma omp parallel for
  for (int c = 0; c < 3; c++) {
    int mx = dx[c], my = dy[c], mz = dz[c]; f32 *q = arr[c];
    for (int s = 0; s < n; s++) {
      const f32 *p = P + s * 12; f32 r = MAX(p[3], 1.f), ri = 1 / r; const f32 *a = p + 7; f32 drag = p[11], tv = V ? V[s * 3 + c] : 0;
      int x0 = MAX(1, (int)(p[0] - r - ox[c])), x1 = MIN(mx - 2, (int)(p[0] + r - ox[c]) + 1), y0 = MAX(c == 1 ? 1 : 0, (int)(p[1] - r - oy[c])), y1 = MIN(my - 2, (int)(p[1] + r - oy[c]) + 1), z0 = MAX(1, (int)(p[2] - r - oz[c])), z1 = MIN(mz - 2, (int)(p[2] + r - oz[c]) + 1);
      for (int k = z0; k <= z1; k++) for (int j = y0; j <= y1; j++) for (int i = x0; i <= x1; i++) {
        f32 X = i + ox[c] - p[0], Y = j + oy[c] - p[1], Z = k + oz[c] - p[2], d = (X * X + Y * Y + Z * Z) * ri * ri; if (d >= 1) continue; f32 g = (1 - d) * (1 - d) * p[10];
        f32 sw = c == 0 ? a[1] * Z - a[2] * Y : c == 1 ? a[2] * X - a[0] * Z : a[0] * Y - a[1] * X; f32 *o = q + ((size_t)k * my + j) * mx + i; *o += g * (p[4 + c] + sw); if (drag > 0) *o += (tv - *o) * MIN(1.f, drag * g);
      }
    }
  }
}
// Adds value*kernel of each puff to a cell field (used for gas expansion = target divergence).
void puff_scalar(f32 *q, int nx, int ny, int nz, const f32 *P, int n) {
  for (int s = 0; s < n; s++) {
    const f32 *p = P + s * 5; f32 r = MAX(p[3], 1.2f), ri = 1 / r; int x0 = MAX(0, (int)(p[0] - r)), x1 = MIN(nx - 1, (int)(p[0] + r)), y0 = MAX(0, (int)(p[1] - r)), y1 = MIN(ny - 1, (int)(p[1] + r)), z0 = MAX(0, (int)(p[2] - r)), z1 = MIN(nz - 1, (int)(p[2] + r));
    for (int k = z0; k <= z1; k++) for (int j = y0; j <= y1; j++) for (int i = x0; i <= x1; i++) { f32 X = i + .5f - p[0], Y = j + .5f - p[1], Z = k + .5f - p[2], d = (X * X + Y * Y + Z * Z) * ri * ri; if (d < 1) q[((size_t)k * ny + j) * nx + i] += p[4] * (1 - d) * (1 - d); }
  }
}
// Velocity (and curl) at points. out: n x 6
void sample_velocity(const f32 *u, const f32 *v, const f32 *w, int nx, int ny, int nz, const f32 *p, int n, f32 *out) {
  Vel V = { u, v, w, nx, ny, nz };
  #pragma omp parallel for
  for (int s = 0; s < n; s++) {
    f32 x = p[s * 3], y = p[s * 3 + 1], z = p[s * 3 + 2], a[3], b[3]; f32 *o = out + s * 6; vel(&V, x, y, z, o); const f32 h = 1.5f, g = 1 / (2 * h); f32 D[3][3];
    vel(&V, x + h, y, z, a); vel(&V, x - h, y, z, b); for (int c = 0; c < 3; c++) D[0][c] = (a[c] - b[c]) * g; vel(&V, x, y + h, z, a); vel(&V, x, y - h, z, b); for (int c = 0; c < 3; c++) D[1][c] = (a[c] - b[c]) * g; vel(&V, x, y, z + h, a); vel(&V, x, y, z - h, b); for (int c = 0; c < 3; c++) D[2][c] = (a[c] - b[c]) * g;
    o[3] = D[1][2] - D[2][1]; o[4] = D[2][0] - D[0][2]; o[5] = D[0][1] - D[1][0];
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Billow noise volume (n^3, tiling): round lumps with sharp creases between them, like the surface of a rolling cloud.
static uint32_t hsh(uint32_t x) { x ^= x >> 16; x *= 0x7feb352dU; x ^= x >> 15; x *= 0x846ca68bU; x ^= x >> 16; return x; }
static f32 grad(int i, int j, int k, int per, uint32_t seed, f32 x, f32 y, f32 z) {
  i = ((i % per) + per) % per; j = ((j % per) + per) % per; k = ((k % per) + per) % per; uint32_t h = hsh(i * 73856093u ^ j * 19349663u ^ k * 83492791u ^ seed * 2654435761u); f32 a = (h & 1023) / 1023.f * 6.2831853f, c = ((h >> 10) & 1023) / 511.5f - 1, s = sqrtf(1 - c * c); return x * s * cosf(a) + y * s * sinf(a) + z * c;
}
static f32 pnoise(f32 x, f32 y, f32 z, int per, uint32_t seed) {
  int i = floorf(x), j = floorf(y), k = floorf(z); f32 a = x - i, b = y - j, c = z - k, u = a * a * a * (a * (a * 6 - 15) + 10), v = b * b * b * (b * (b * 6 - 15) + 10), w = c * c * c * (c * (c * 6 - 15) + 10), r = 0;
  for (int e = 0; e < 8; e++) { int p = e & 1, q = (e >> 1) & 1, s = e >> 2; r += (p ? u : 1 - u) * (q ? v : 1 - v) * (s ? w : 1 - w) * grad(i + p, j + q, k + s, per, seed, a - p, b - q, c - s); }
  return r;
}
void billow(f32 *out, int n, int per, int oct, f32 gain, int seed) {
  #pragma omp parallel for
  for (int k = 0; k < n; k++) for (int j = 0; j < n; j++) for (int i = 0; i < n; i++) { f32 s = 0, a = 1, t = 0; int f = per; for (int o = 0; o < oct; o++) { f32 q = pnoise((f32)i / n * f, (f32)j / n * f, (f32)k / n * f, f, seed + o); s += a * MIN(1.f, fabsf(q) * 2.1f); t += a; a *= gain; f *= 2; } out[((size_t)k * n + j) * n + i] = s / t; }
}
static inline f32 wrap3(const f32 *q, int n, f32 x, f32 y, f32 z) { // n is a power of two
  int i = (int)floorf(x), j = (int)floorf(y), k = (int)floorf(z); f32 a = x - i, b = y - j, c = z - k; int m = n - 1, i1 = (i + 1) & m, j1 = (j + 1) & m, k1 = (k + 1) & m; i &= m; j &= m; k &= m;
  const f32 *p0 = q + ((size_t)k * n + j) * n, *p1 = q + ((size_t)k * n + j1) * n, *p2 = q + ((size_t)k1 * n + j) * n, *p3 = q + ((size_t)k1 * n + j1) * n;
  return ((p0[i] * (1 - a) + p0[i1] * a) * (1 - b) + (p1[i] * (1 - a) + p1[i1] * a) * b) * (1 - c) + ((p2[i] * (1 - a) + p2[i1] * a) * (1 - b) + (p3[i] * (1 - a) + p3[i1] * a) * b) * c;
}
static void box1(f32 *a, f32 *t, int n, size_t st, int r) { // running box blur along one line
  f32 s = 0, k = 1.f / (2 * r + 1); for (int i = -r; i <= r; i++) s += a[(size_t)clampf(i, 0, n - 1) * st];
  for (int i = 0; i < n; i++) { t[i] = s * k; s += a[(size_t)MIN(n - 1, i + r + 1) * st] - a[(size_t)MAX(0, i - r) * st]; } for (int i = 0; i < n; i++) a[(size_t)i * st] = t[i];
}
static void box3(f32 *a, int nx, int ny, int nz, int r, int pass) {
  for (int p = 0; p < pass; p++) {
    #pragma omp parallel
    { f32 *t = malloc(sizeof(f32) * (nx + ny + nz));
      #pragma omp for
      for (int k = 0; k < nz; k++) { for (int j = 0; j < ny; j++) box1(a + ((size_t)k * ny + j) * nx, t, nx, 1, r); for (int i = 0; i < nx; i++) box1(a + (size_t)k * ny * nx + i, t, ny, nx, r); }
      #pragma omp for
      for (int j = 0; j < ny; j++) for (int i = 0; i < nx; i++) box1(a + (size_t)j * nx + i, t, nz, (size_t)nx * ny, r);
      free(t); }
  }
}
/* Renders one frame.
   P: n x 20 floats: x y z (view space, pixels; x right, y up, z towards the camera) r | temperature, density, edge sharpness, bump size | rotation 3x3 (9) | mvx mvy (motion to the next frame, pixels) | seed
   prm: 0 sigma (extinction per px), 1 light sigma factor, 2 light spread, 3 relief, 4 crease darkness, 5 noise frequency (per puff radius), 6 occlusion radius px, 7 heat on lumps, 8 heat in creases, 9 ground a, 10 ground b (height above ground in px = a*y + b*z + c), 11 ground c, 12 ground fade px, 13 heat contrast (weight power), 14 floor of creases, 15 heat skin depth, 16 heat follows the fine relief (+ lumps hot, - creases hot), 17 wide occlusion radius px
   out: H x W x 10: alpha, right, left, top, bottom, front, back, temperature, mvx, mvy   (light premultiplied by coverage; y runs downwards in the image) */
void render_puffs(const f32 *P, int n, int W, int H, int D, const f32 *nz3, int nn, const f32 *prm, f32 *out) {
  size_t N = (size_t)W * H * D, S = (size_t)W * H; f32 *rho = calloc(N, 4), *tn = calloc(N, 4), *td = calloc(N, 4), *mx = calloc(N, 4), *my = calloc(N, 4);
  f32 sigma = prm[0], nf = prm[5], pw = prm[13];
  #pragma omp parallel for schedule(dynamic, 2)
  for (int k = 0; k < D; k++) for (int s = 0; s < n; s++) {
    const f32 *p = P + s * 20; f32 r = p[3], bump = p[7], R = r * (1 + bump * .6f), dz = k + .5f - p[2]; if (fabsf(dz) > R || p[5] < .004f) continue;
    f32 ri = 1 / r, k0 = p[6]; const f32 *m = p + 8; f32 so = p[19]; int x0 = MAX(0, (int)(p[0] - R)), x1 = MIN(W - 1, (int)(p[0] + R) + 1), y0 = MAX(0, (int)(p[1] - R)), y1 = MIN(H - 1, (int)(p[1] + R) + 1);
    // bumps finer than about three pixels are dropped (noise volumes with 1..4 octaves), small puffs lose them altogether
    f32 amp = bump * clampf((r - 1.5f) / 4.f, 0, 1), scale = nf * nn / 8.f, oct = log2f(MAX(1.f, nn / 4.f * r / (2.6f * scale))); const f32 *nv = nz3 + (size_t)nn * nn * nn * (int)clampf(oct + .5f, 0, 3); f32 hn = prm[16];
    for (int j = y0; j <= y1; j++) for (int i = x0; i <= x1; i++) {
      size_t id = (size_t)k * S + (size_t)j * W + i; if (rho[id] > .985f) continue; // buried cells never show: the first puffs that fill them decide
      f32 X = (i + .5f - p[0]) * ri, Y = (j + .5f - p[1]) * ri, Z = dz * ri, d2 = X * X + Y * Y + Z * Z, lim = 1 + bump * .6f; if (d2 > lim * lim) continue; f32 d = sqrtf(d2), sh = 1 - d, q = .42f;
      if (amp > .01f && sh * k0 < 1 + amp * k0) { f32 a = m[0] * X + m[1] * Y + m[2] * Z, b = m[3] * X + m[4] * Y + m[5] * Z, c = m[6] * X + m[7] * Y + m[8] * Z; q = wrap3(nv, nn, a * scale + so * 37.1f, b * scale + so * 91.7f, c * scale + so * 53.3f); sh += amp * (q - .42f); }
      f32 a = clampf(sh * k0, 0, 1) * p[5]; if (a <= .002f) continue; f32 wgt = pw > 2.5f ? a * a * a : pw > 1.5f ? a * a : a;
      rho[id] += a - rho[id] * a; tn[id] += wgt * p[4] * MAX(0.f, 1 + hn * (q - .42f)); td[id] += wgt; mx[id] += wgt * p[17]; my[id] += wgt * p[18];
    }
  }
  // the ground cuts everything below it
  f32 ga = prm[9], gb = prm[10], gc = prm[11], gf = 1 / MAX(prm[12], .01f);
  #pragma omp parallel for
  for (int k = 0; k < D; k++) for (int j = 0; j < H; j++) { f32 h = ga * (j + .5f) + gb * (k + .5f) + gc, g = clampf(h * gf + .25f, 0, 1); if (g < 1) { f32 *q = rho + (size_t)k * S + (size_t)j * W; for (int i = 0; i < W; i++) q[i] *= g; } }
  // occlusion: how full the neighbourhood is (half resolution)
  int w2 = (W + 1) / 2, h2 = (H + 1) / 2, d2 = (D + 1) / 2; size_t n2 = (size_t)w2 * h2 * d2; f32 *oc = calloc(n2, 4), *oc2 = malloc(n2 * 4), *oc3 = malloc(n2 * 4);
  #pragma omp parallel for
  for (int k = 0; k < d2; k++) for (int j = 0; j < h2; j++) for (int i = 0; i < w2; i++) { f32 s = 0; int c = 0; for (int e = 0; e < 8; e++) { int a = 2 * i + (e & 1), b = 2 * j + ((e >> 1) & 1), z = 2 * k + (e >> 2); if (a < W && b < H && z < D) { s += rho[(size_t)z * S + (size_t)b * W + a]; c++; } } oc[((size_t)k * h2 + j) * w2 + i] = s / MAX(c, 1); }
  memcpy(oc2, oc, n2 * 4); memcpy(oc3, oc, n2 * 4); box3(oc3, w2, h2, d2, MAX(2, (int)(prm[17] * .5f + .5f)), 2); box3(oc, w2, h2, d2, MAX(1, (int)(prm[6] * .5f + .5f)), 2); box3(oc2, w2, h2, d2, 1, 2); // wide: creases; narrow: smooth surface for normals
  f32 *att = malloc(N * 4), *wv = calloc(N, 4); f32 ls = prm[1];
  #pragma omp parallel for
  for (size_t i = 0; i < N; i++) att[i] = expf(-rho[i] * sigma);
  memset(out, 0, S * 10 * 4);
  // view march, front (camera side, high z) to back: weight of every cell in the picture
  #pragma omp parallel for
  for (int j = 0; j < H; j++) for (int i = 0; i < W; i++) { f32 T = 1; f32 *o = out + ((size_t)(H - 1 - j) * W + i) * 10; for (int k = D - 1; k >= 0; k--) { size_t id = (size_t)k * S + (size_t)j * W + i; f32 a = 1 - att[id]; if (a <= 0) continue; f32 q = T * a; wv[id] = q; T -= q; if (T < .004f) break; } o[0] = 1 - T; }
  // per visible cell: relief normal, crease factor, temperature
  f32 rel = prm[3], cre = prm[4], hl = prm[7], hc = prm[8], fl = prm[14], skin = prm[15];
  f32 *lg = malloc(N * 4);
  #pragma omp parallel for
  for (size_t i = 0; i < N; i++) lg[i] = ls == 1 ? att[i] : powf(att[i], ls);
  f32 *nrm = calloc(N, 4); // packed relief: we keep the crease factor here
  #pragma omp parallel for schedule(dynamic, 2)
  for (int k = 0; k < D; k++) for (int j = 0; j < H; j++) for (int i = 0; i < W; i++) {
    size_t id = (size_t)k * S + (size_t)j * W + i; f32 q = wv[id]; if (q < 1e-4f) continue; f32 *o = out + ((size_t)(H - 1 - j) * W + i) * 10; f32 fx = i * .5f - .25f, fy = j * .5f - .25f, fz = k * .5f - .25f, c = tri(oc, w2, h2, d2, fx, fy, fz);
    f32 open = clampf((.70f - c) * 2.6f, 0, 1), wide = clampf((.80f - tri(oc3, w2, h2, d2, fx, fy, fz)) * 2.2f, 0, 1); // 1 on lumps, 0 deep in creases; wide: valleys between the big lobes
    nrm[id] = fl + (1 - fl) * (1 - cre + cre * open) * (1 - .7f * cre + .7f * cre * wide);
    f32 t = td[id] > 1e-6f ? tn[id] / td[id] : 0; f32 dense = clampf(rho[id] * skin, 0, 1); t *= hl * open + hc * (1 - open); t *= dense;
    #pragma omp atomic
    o[7] += q * t;
    #pragma omp atomic
    o[8] += q * (td[id] > 1e-6f ? mx[id] / td[id] : 0);
    #pragma omp atomic
    o[9] += q * (td[id] > 1e-6f ? my[id] / td[id] : 0);
  }
  // six light marches with sideways spreading (soft multiple scattering)
  f32 sp = prm[2];
  for (int dir = 0; dir < 6; dir++) {
    int ax = dir >> 1, neg = dir & 1; // 0:+x 1:-x 2:+y 3:-y 4:+z(front) 5:-z(back); light comes from that side
    int A = ax == 0 ? D : ax == 1 ? D : H, B = ax == 0 ? H : W, L = ax == 0 ? W : ax == 1 ? H : D; // slice is A rows x B columns, L slices
    size_t sa = ax == 0 ? S : ax == 1 ? S : W, sb = ax == 0 ? W : 1, sl = ax == 0 ? 1 : ax == 1 ? W : S; f32 *T = malloc((size_t)A * B * 4), *U = malloc((size_t)A * B * 4); for (size_t i = 0; i < (size_t)A * B; i++) T[i] = 1;
    f32 nl[3] = { 0, 0, 0 }; nl[ax] = neg ? -1 : 1; int ch = 1 + dir; f32 *img = calloc(S, 4);
    #pragma omp parallel
    {
      f32 *loc = calloc(S, 4);
      for (int l = 0; l < L; l++) {
        int s = neg ? l : L - 1 - l;
        #pragma omp for schedule(static)
        for (int a = 0; a < A; a++) for (int b = 0; b < B; b++) {
          size_t id = (size_t)a * sa + (size_t)b * sb + (size_t)s * sl, t = (size_t)a * B + b; f32 v = T[t];
          f32 q = wv[id]; if (q > 1e-4f) {
            int i = ax == 0 ? s : b, j = ax == 0 ? b : ax == 1 ? s : a, k = ax == 2 ? s : a; f32 fx = i * .5f - .25f, fy = j * .5f - .25f, fz = k * .5f - .25f, g;
            if (ax == 0) g = tri(oc2, w2, h2, d2, fx - 1, fy, fz) - tri(oc2, w2, h2, d2, fx + 1, fy, fz); else if (ax == 1) g = tri(oc2, w2, h2, d2, fx, fy - 1, fz) - tri(oc2, w2, h2, d2, fx, fy + 1, fz); else g = tri(oc2, w2, h2, d2, fx, fy, fz - 1) - tri(oc2, w2, h2, d2, fx, fy, fz + 1);
            f32 gx = tri(oc2, w2, h2, d2, fx - 1, fy, fz) - tri(oc2, w2, h2, d2, fx + 1, fy, fz), gy = tri(oc2, w2, h2, d2, fx, fy - 1, fz) - tri(oc2, w2, h2, d2, fx, fy + 1, fz), gz = tri(oc2, w2, h2, d2, fx, fy, fz - 1) - tri(oc2, w2, h2, d2, fx, fy, fz + 1), gl = sqrtf(gx * gx + gy * gy + gz * gz) + 1e-3f;
            f32 nd = (neg ? -g : g) / gl, rf = clampf(.5f + .5f * nd, 0, 1); rf = rf * rf * (3 - 2 * rf); f32 lit = v * (1 - rel + rel * rf) * nrm[id]; loc[(size_t)(H - 1 - j) * W + i] += q * lit;
          }
          v *= lg[id]; U[t] = v;
        }
        #pragma omp for schedule(static)
        for (int a = 0; a < A; a++) for (int b = 0; b < B; b++) { size_t t = (size_t)a * B + b; f32 c = U[t]; f32 e = U[a > 0 ? t - B : t] + U[a < A - 1 ? t + B : t] + U[b > 0 ? t - 1 : t] + U[b < B - 1 ? t + 1 : t]; T[t] = c + sp * (e * .25f - c); }
      }
      #pragma omp critical
      for (size_t i = 0; i < S; i++) img[i] += loc[i];
      free(loc);
    }
    for (size_t i = 0; i < S; i++) out[i * 10 + ch] = img[i];
    free(T); free(U); free(img);
  }
  free(rho); free(tn); free(td); free(mx); free(my); free(oc); free(oc2); free(oc3); free(att); free(wv); free(lg); free(nrm);
}
