/* Gas and grains for the explosion flipbooks.
   The air is a staggered grid: MacCormack advection, multigrid pressure, vorticity confinement. What one sees are grains, millions of points: fine dust that the
   air carries, and earth that flies through the air and drags it along. The grid never smears them, so edges stay as crisp and ragged as real dust.
   Every grain has an optical cross-section in square metres; a cloud that grows gets thinner by itself. Built and driven by blast.py. */
#include <math.h>
#include <omp.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
typedef float f32;
#define PAR _Pragma("omp parallel for schedule(static)")
#define PARD _Pragma("omp parallel for schedule(dynamic,1)")
#define SIMD _Pragma("omp simd")
#include <xmmintrin.h>
/* Denormal numbers count as nought: with -ffast-math their square root would be NaN, and since gcc 13 a shared library no longer sees to that by itself. Threads that are started later inherit it. */
__attribute__((constructor)) static void nought(void) { _mm_setcsr(_mm_getcsr() | 0x8040); }
static inline f32 cl(f32 x, f32 a, f32 b) { return x < a ? a : x > b ? b : x; }
static inline int mi(int a, int b) { return a < b ? a : b; }
static inline int ma(int a, int b) { return a > b ? a : b; }
static inline f32 mn(f32 a, f32 b) { return a < b ? a : b; }
static inline f32 mx(f32 a, f32 b) { return a > b ? a : b; }
static inline uint32_t hsh(uint32_t x) { x ^= x >> 16; x *= 0x7feb352dU; x ^= x >> 15; x *= 0x846ca68bU; x ^= x >> 16; return x; }
#define EXPN(x) (1.f / (1.f + (x) * (1.f + (x) * (.5f + (x) * (.1666667f + (x) * .0416667f)))))

#define ML 8
typedef struct { int nx, ny, nz, sx, nl; size_t sxy, n; f32 dx, o[3]; f32 *u, *v, *w, *a, *b, *c, *e[3], *M, *G, *H; f32 *P[ML], *B[ML], *R[ML]; int lx[ML], ly[ML], lz[ML]; } Gas;
#define C(i, j, k) ((size_t)(k) * g->sxy + (size_t)(j) * g->sx + (i))

static f32 *zeros(size_t n) { f32 *p = aligned_alloc(64, (n * 4 + 63) / 64 * 64); PAR for (size_t i = 0; i < n; i++) p[i] = 0; return p; }
Gas *gas_new(int nx, int ny, int nz, f32 dx, f32 ox, f32 oy, f32 oz) {
  Gas *g = calloc(1, sizeof(Gas)); g->nx = nx; g->ny = ny; g->nz = nz; g->sx = nx + 1; g->sxy = (size_t)(nx + 1) * (ny + 1); g->n = g->sxy * (nz + 1); g->dx = dx; g->o[0] = ox; g->o[1] = oy; g->o[2] = oz;
  f32 **q[] = { &g->u, &g->v, &g->w, &g->a, &g->b, &g->c, &g->e[0], &g->e[1], &g->e[2], &g->M, &g->G, &g->H }; for (int i = 0; i < 12; i++) *q[i] = zeros(g->n);
  int l = 0; for (;; l++) { g->lx[l] = nx; g->ly[l] = ny; g->lz[l] = nz; size_t m = (size_t)nx * ny * nz; g->P[l] = zeros(m); g->B[l] = zeros(m); g->R[l] = zeros(m); if (l == ML - 1 || (nx & 1) || (ny & 1) || (nz & 1) || nx < 12 || ny < 12 || nz < 12) break; nx /= 2; ny /= 2; nz /= 2; } g->nl = l + 1; return g;
}
void gas_free(Gas *g) { free(g->u); free(g->v); free(g->w); free(g->a); free(g->b); free(g->c); for (int i = 0; i < 3; i++) free(g->e[i]); free(g->M); free(g->G); free(g->H); for (int l = 0; l < g->nl; l++) { free(g->P[l]); free(g->B[l]); free(g->R[l]); } free(g); }
f32 *gas_field(Gas *g, int k) { f32 *q[] = { g->u, g->v, g->w, g->M, g->G, g->H, g->e[0], g->e[1], g->e[2], g->a }; return q[k]; }

static inline f32 tri(const f32 *restrict q, const Gas *restrict g, f32 x, f32 y, f32 z) {
  x = cl(x, 0, g->nx - .001f); y = cl(y, 0, g->ny - .001f); z = cl(z, 0, g->nz - .001f); int i = (int)x, j = (int)y, k = (int)z; f32 a = x - i, b = y - j, c = z - k; const f32 *p = q + C(i, j, k), *r = p + g->sxy; size_t s = g->sx;
  f32 p0 = p[0] + a * (p[1] - p[0]), p1 = p[s] + a * (p[s + 1] - p[s]), r0 = r[0] + a * (r[1] - r[0]), r1 = r[s] + a * (r[s + 1] - r[s]); p0 += b * (p1 - p0); r0 += b * (r1 - r0); return p0 + c * (r0 - p0);
}
// takes the air over onto another grid
void gas_take(Gas *g, const Gas *s) {
  f32 r = g->dx / s->dx, ax = (g->o[0] - s->o[0]) / s->dx, ay = (g->o[1] - s->o[1]) / s->dx, az = (g->o[2] - s->o[2]) / s->dx;
  #define IN(X, Y, Z) (X >= -1 && X <= s->nx + 1 && Y >= -1 && Y <= s->ny + 1 && Z >= -1 && Z <= s->nz + 1)
  PAR for (int k = 0; k <= g->nz; k++) for (int j = 0; j <= g->ny; j++) for (int i = 0; i <= g->nx; i++) { f32 x = i * r + ax, y = j * r + ay, z = k * r + az, h = .5f * r; size_t c = C(i, j, k); int in = IN(x, y, z); g->u[c] = in ? tri(s->u, s, x, y + h - .5f, z + h - .5f) : 0; g->v[c] = in ? tri(s->v, s, x + h - .5f, y, z + h - .5f) : 0; g->w[c] = in ? tri(s->w, s, x + h - .5f, y + h - .5f, z) : 0; }
}

// ---- the grains tell the air where they are ------------------------------------------------------------------------------
// order of the grains by slabs of 8 layers, so that several threads can add at the same time
static int *slabs(const f32 *z, int n, f32 o, f32 dx, int ns, int th, int *start) {
  int nt = omp_get_max_threads(), *cnt = calloc((size_t)nt * (ns + 1), sizeof(int)), *ord = malloc((size_t)n * 4); f32 q = 1 / (dx * th);
  #define SLAB(i) ma(0, mi(ns - 1, (int)((z[i] - o) * q)))
  _Pragma("omp parallel num_threads(nt)") { int t = omp_get_thread_num(), a = (int)((int64_t)n * t / nt), b = (int)((int64_t)n * (t + 1) / nt), *c = cnt + (size_t)t * (ns + 1); for (int i = a; i < b; i++) c[SLAB(i)]++;
    _Pragma("omp barrier")
    _Pragma("omp single") { int s = 0; for (int k = 0; k < ns; k++) { start[k] = s; for (int e = 0; e < nt; e++) { int v = cnt[(size_t)e * (ns + 1) + k]; cnt[(size_t)e * (ns + 1) + k] = s; s += v; } } start[ns] = s; }
    for (int i = a; i < b; i++) ord[c[SLAB(i)]++] = i; }
  free(cnt); return ord;
}
// M: load of the air by all grains, G: by the earth, e: momentum of the earth, H: heat. nh: the first nh grains are earth
void deposit(Gas *g, int n, int nh, const f32 *x, const f32 *y, const f32 *z, const f32 *vx, const f32 *vy, const f32 *vz, const f32 *m, const f32 *T) {
  f32 iv = 1 / (g->dx * g->dx * g->dx), id = 1 / g->dx; f32 *q[] = { g->M, g->G, g->H, g->e[0], g->e[1], g->e[2] }; for (int f = 0; f < 6; f++) { f32 *p = q[f]; PAR for (size_t i = 0; i < g->n; i++) p[i] = 0; }
  int th = 8, ns = (g->nz + th) / th + 1, *st = malloc((ns + 1) * 4), *ord = slabs(z, n, g->o[2] + .5f * g->dx, g->dx, ns, th, st);
  for (int col = 0; col < 2; col++) PARD for (int s = col; s < ns; s += 2) for (int e = st[s]; e < st[s + 1]; e++) {
    int p = ord[e]; f32 X = (x[p] - g->o[0]) * id - .5f, Y = (y[p] - g->o[1]) * id - .5f, Z = (z[p] - g->o[2]) * id - .5f; if (Y < 0) Y = 0; if (!(X >= 0 && Z >= 0 && X < g->nx - 1 && Y < g->ny - 1 && Z < g->nz - 1)) continue;
    int i = (int)X, j = (int)Y, k = (int)Z; f32 a = X - i, b = Y - j, c = Z - k, w = m[p] * iv; size_t id0 = C(i, j, k), o[8] = { 0, 1, g->sx, g->sx + 1, g->sxy, g->sxy + 1, g->sxy + g->sx, g->sxy + g->sx + 1 }; f32 W[8] = { (1 - a) * (1 - b) * (1 - c), a * (1 - b) * (1 - c), (1 - a) * b * (1 - c), a * b * (1 - c), (1 - a) * (1 - b) * c, a * (1 - b) * c, (1 - a) * b * c, a * b * c };
    for (int r = 0; r < 8; r++) { size_t t = id0 + o[r]; f32 f = w * W[r]; g->M[t] += f; g->H[t] += f * T[p]; if (p < nh) { g->G[t] += f; g->e[0][t] += f * vx[p]; g->e[1][t] += f * vy[p]; g->e[2][t] += f * vz[p]; } } }
  free(st); free(ord);
}
// the earth drags the air along (implicit, so it never overshoots); hot dust rises, a heavy load sinks. r0..r1: no drag close to the hole, where the jets still overlap
void couple(Gas *g, f32 dt, f32 drag, f32 lift, f32 hot, f32 weight, f32 r0, f32 r1) {
  size_t off[3] = { 1, g->sx, g->sxy }; f32 *V[3] = { g->u, g->v, g->w };
  for (int a = 0; a < 3; a++) { size_t s = off[a]; f32 *q = V[a], *P = g->e[a]; PAR for (int k = a == 2; k < g->nz; k++) for (int j = a == 1; j < g->ny; j++) for (int i = a == 0; i < g->nx; i++) { size_t c = C(i, j, k); f32 m = .5f * (g->G[c] + g->G[c - s]); if (m > 1e-4f) { f32 X = g->o[0] + (i + .5f) * g->dx, Y = g->o[1] + (j + .5f) * g->dx, Z = g->o[2] + (k + .5f) * g->dx, r = sqrtf(X * X + Y * Y + Z * Z), f = cl((r - r0) / (r1 - r0), 0, 1), l = dt * drag * m * f; q[c] += (.5f * (P[c] + P[c - s]) / m - q[c]) * l / (1 + l); }
      if (a == 1) { f32 M = .5f * (g->M[c] + g->M[c - s]), H = .5f * (g->H[c] + g->H[c - s]); q[c] += dt * (lift * mn(H, hot * M + .5f) * (1 / (1 + .5f * M)) - weight * mn(M, 3)); } } }
}
// brakes the air: k sideways, kv up and down (1/s)
void brake(Gas *g, f32 dt, f32 k, f32 kv) { f32 a = expf(-dt * k), b = expf(-dt * kv); PAR for (size_t i = 0; i < g->n; i++) { g->u[i] *= a; g->w[i] *= a; g->v[i] *= b; } }
// room for burning gas: heat per volume -> divergence, kept in e[0] until the pressure step
void swell(Gas *g, f32 k, f32 lo) { PAR for (size_t i = 0; i < g->n; i++) { f32 M = g->M[i], t = M > 1e-3f ? g->H[i] / M : 0; g->a[i] = M > .02f && t > lo ? k * (t - lo) * mn(M, 1) : 0; } }

// ---- the air -------------------------------------------------------------------------------------------------------------
void confine(Gas *g, f32 dt, f32 eps) {
  f32 *X = g->e[0], *Y = g->e[1], *Z = g->e[2], *L = g->b, h = .25f / g->dx; size_t sx = g->sx, sy = g->sxy; const f32 *u = g->u, *v = g->v, *w = g->w; memset(L, 0, g->n * 4);
  PAR for (int k = 0; k <= g->nz; k++) for (int j = 0; j <= g->ny; j++) { size_t c = C(0, j, k); if (k < 1 || j < 1 || k >= g->nz - 1 || j >= g->ny - 1) { memset(X + c, 0, sx * 4); memset(Y + c, 0, sx * 4); memset(Z + c, 0, sx * 4); continue; } X[c] = Y[c] = Z[c] = 0; SIMD for (size_t i = c + 1; i < c + g->nx - 1; i++) {
    f32 wy = w[i + sx] + w[i + sx + sy] - w[i - sx] - w[i - sx + sy], vz = v[i + sy] + v[i + sy + sx] - v[i - sy] - v[i - sy + sx], uz = u[i + sy] + u[i + sy + 1] - u[i - sy] - u[i - sy + 1], wx = w[i + 1] + w[i + 1 + sy] - w[i - 1] - w[i - 1 + sy], vx = v[i + 1] + v[i + 1 + sx] - v[i - 1] - v[i - 1 + sx], uy = u[i + sx] + u[i + sx + 1] - u[i - sx] - u[i - sx + 1];
    X[i] = (wy - vz) * h; Y[i] = (uz - wx) * h; Z[i] = (vx - uy) * h; L[i] = sqrtf(X[i] * X[i] + Y[i] * Y[i] + Z[i] * Z[i]); } X[c + g->nx - 1] = Y[c + g->nx - 1] = Z[c + g->nx - 1] = X[c + g->nx] = Y[c + g->nx] = Z[c + g->nx] = 0; }
  f32 e = eps * g->dx * dt * .5f; f32 *A = g->c; // forces in the middle of the cells, handed to the faces on both sides
  for (int ax = 0; ax < 3; ax++) { size_t s = ax == 0 ? 1 : ax == 1 ? sx : sy; f32 *q = ax == 0 ? g->u : ax == 1 ? g->v : g->w; memset(A, 0, g->n * 4);
    PAR for (int k = 2; k < g->nz - 2; k++) for (int j = 2; j < g->ny - 2; j++) { size_t c = C(0, j, k); SIMD for (size_t i = c + 2; i < c + g->nx - 2; i++) { f32 a = L[i + 1] - L[i - 1], b = L[i + sx] - L[i - sx], d = L[i + sy] - L[i - sy], r = 1 / (sqrtf(a * a + b * b + d * d) + 1e-3f); a *= r; b *= r; d *= r; A[i] = e * (ax == 0 ? b * Z[i] - d * Y[i] : ax == 1 ? d * X[i] - a * Z[i] : a * Y[i] - b * X[i]); } }
    PAR for (int k = 2; k < g->nz - 2; k++) for (int j = 2; j < g->ny - 2; j++) { size_t c = C(0, j, k); SIMD for (size_t i = c + 2; i < c + g->nx - 2; i++) q[i] += A[i] + A[i - s]; } }
}
// swirls of all sizes where there is dust: keeps the surface alive. nz: tiling volume of curl noise, 4 floats a cell
static inline void curl(const f32 *restrict nz, int n, f32 x, f32 y, f32 z, f32 *o) {
  f32 fx = floorf(x), fy = floorf(y), fz = floorf(z); int m = n - 1, i = (int)fx & m, j = (int)fy & m, k = (int)fz & m, i1 = (i + 1) & m, j1 = (j + 1) & m, k1 = (k + 1) & m; f32 a = x - fx, b = y - fy, c = z - fz; const f32 *p[8] = { nz + 4 * (((size_t)k * n + j) * n + i), nz + 4 * (((size_t)k * n + j) * n + i1), nz + 4 * (((size_t)k * n + j1) * n + i), nz + 4 * (((size_t)k * n + j1) * n + i1), nz + 4 * (((size_t)k1 * n + j) * n + i), nz + 4 * (((size_t)k1 * n + j) * n + i1), nz + 4 * (((size_t)k1 * n + j1) * n + i), nz + 4 * (((size_t)k1 * n + j1) * n + i1) };
  f32 W[8] = { (1 - a) * (1 - b) * (1 - c), a * (1 - b) * (1 - c), (1 - a) * b * (1 - c), a * b * (1 - c), (1 - a) * (1 - b) * c, a * (1 - b) * c, (1 - a) * b * c, a * b * c }; for (int e = 0; e < 3; e++) { f32 s = 0; for (int r = 0; r < 8; r++) s += W[r] * p[r][e]; o[e] = s; }
}
void stir(Gas *g, const f32 *nz, int nn, f32 len, f32 amp, f32 ox, f32 oy, f32 oz, f32 sat) {
  f32 s = nn / 8.f / len * g->dx; PAR for (int k = 1; k < g->nz; k++) for (int j = 1; j < g->ny; j++) for (int i = 1; i < g->nx; i++) { size_t c = C(i, j, k); f32 m = g->M[c]; if (m < .01f) continue; f32 q[3], a = amp * mn(1, m * sat); curl(nz, nn, i * s + ox, j * s + oy, k * s + oz, q); g->u[c] += a * q[0]; g->v[c] += a * q[1]; g->w[c] += a * q[2]; }
}
void advect(Gas *g, f32 dt) {
  int nx = g->nx, ny = g->ny, nz = g->nz; size_t sx = g->sx, sy = g->sxy; f32 s = dt / g->dx, *E0 = g->e[0], *E1 = g->e[1], *E2 = g->e[2]; const f32 *u = g->u, *v = g->v, *w = g->w;
  PAR for (int k = 0; k < nz; k++) for (int j = 0; j < ny; j++) for (int i = 0; i < nx; i++) { size_t c = C(i, j, k); f32 a = .5f * (u[c] + u[c + 1]), b = .5f * (v[c] + v[c + sx]), d = .5f * (w[c] + w[c + sy]); if (fabsf(a) + fabsf(b) + fabsf(d) > .02f / s) { f32 x = i - .5f * s * a, y = j - .5f * s * b, z = k - .5f * s * d; a = tri(u, g, x + .5f, y, z); b = tri(v, g, x, y + .5f, z); d = tri(w, g, x, y, z + .5f); } E0[c] = -s * a; E1[c] = -s * b; E2[c] = -s * d; }
  f32 *Q[3] = { g->u, g->v, g->w }, *A[3] = { g->a, g->b, g->c };
  for (int ax = 0; ax < 3; ax++) { size_t o = ax == 0 ? 1 : ax == 1 ? sx : sy; f32 *q = Q[ax], *r = A[ax]; int L[3] = { nx, ny, nz };
    #define DISP int p[3] = { i, j, k }; size_t c = C(i, j, k), c1 = p[ax] < L[ax] ? c : c - o, c0 = p[ax] > 0 ? c - o : c; { int m0 = 0; if (ax != 0 && i == nx) m0 = 1; if (ax != 1 && j == ny) m0 = 1; if (ax != 2 && k == nz) m0 = 1; if (m0) { r[c] = 0; continue; } } f32 a = .5f * (E0[c0] + E0[c1]), b = .5f * (E1[c0] + E1[c1]), d = .5f * (E2[c0] + E2[c1]);
    PAR for (int k = 0; k <= nz; k++) for (int j = 0; j <= ny; j++) for (int i = 0; i <= nx; i++) { DISP r[c] = fabsf(a) + fabsf(b) + fabsf(d) < 1e-4f ? q[c] : tri(q, g, i + a, j + b, k + d); }
    f32 *t = g->H; PAR for (int k = 0; k <= nz; k++) for (int j = 0; j <= ny; j++) for (int i = 0; i <= nx; i++) { DISP f32 e = fabsf(a) + fabsf(b) + fabsf(d), z0 = r[c]; if (e >= .01f) { f32 bk = tri(r, g, i - a, j - b, k - d); f32 x = cl(i + a, 0, nx - .001f), y = cl(j + b, 0, ny - .001f), z = cl(k + d, 0, nz - .001f); size_t e0 = C((int)x, (int)y, (int)z); f32 lo = 1e9f, hi = -1e9f; for (int h = 0; h < 8; h++) { f32 V = q[e0 + (h & 1) + (h >> 1 & 1) * sx + (h >> 2) * sy]; lo = mn(lo, V); hi = mx(hi, V); } z0 = cl(z0 + .5f * (q[c] - bk), lo, hi); } t[c] = z0; }
    A[ax] = t; g->H = r; }
  f32 *O[3] = { g->u, g->v, g->w }; g->u = A[0]; g->v = A[1]; g->w = A[2]; g->a = O[0]; g->b = O[1]; g->c = O[2];
}

// ---- pressure: multigrid, open air on all sides, firm ground --------------------------------------------------------------
typedef struct { const f32 *r[4]; f32 s[4]; f32 dg; } Row;
static inline Row row(const f32 *p, int nx, int ny, int nz, int j, int k, int floor) { size_t s = (size_t)nx * ny; const f32 *c = p + s * k + (size_t)j * nx; Row R; R.dg = 6; R.r[0] = j > 0 ? c - nx : c; R.s[0] = j > 0 ? 1 : floor ? 1 : -1; if (j == 0) R.dg += floor ? -1 : 1; R.r[1] = j < ny - 1 ? c + nx : c; R.s[1] = j < ny - 1 ? 1 : -1; if (j == ny - 1) R.dg += 1; R.r[2] = k > 0 ? c - s : c; R.s[2] = k > 0 ? 1 : -1; if (k == 0) R.dg += 1; R.r[3] = k < nz - 1 ? c + s : c; R.s[3] = k < nz - 1 ? 1 : -1; if (k == nz - 1) R.dg += 1; return R; }
// q = p + om * (b - Lp) / D, or the residual itself if om = 0
static void relax(const f32 *restrict p, const f32 *restrict b, f32 *restrict q, int nx, int ny, int nz, f32 om, int floor) {
  PAR for (int k = 0; k < nz; k++) for (int j = 0; j < ny; j++) { size_t o = ((size_t)k * ny + j) * nx; Row R = row(p, nx, ny, nz, j, k, floor); const f32 *restrict c = p + o, *restrict r0 = R.r[0], *restrict r1 = R.r[1], *restrict r2 = R.r[2], *restrict r3 = R.r[3], *restrict f = b + o; f32 *restrict t = q + o; f32 s0 = R.s[0], s1 = R.s[1], s2 = R.s[2], s3 = R.s[3], w = -om / R.dg, we = -om / (R.dg + 1);
    #define RES(i, L, Rr) (f[i] - (s0 * r0[i] + s1 * r1[i] + s2 * r2[i] + s3 * r3[i] + (L) + (Rr) - 6 * c[i]))
    if (om > 0) { SIMD for (int i = 1; i < nx - 1; i++) t[i] = c[i] + w * RES(i, c[i - 1], c[i + 1]); t[0] = c[0] + we * RES(0, -c[0], c[1]); t[nx - 1] = c[nx - 1] + we * RES(nx - 1, c[nx - 2], -c[nx - 1]); }
    else { SIMD for (int i = 1; i < nx - 1; i++) t[i] = RES(i, c[i - 1], c[i + 1]); t[0] = RES(0, -c[0], c[1]); t[nx - 1] = RES(nx - 1, c[nx - 2], -c[nx - 1]); } }
}
static void cycle(Gas *g, int l, int floor) {
  int nx = g->lx[l], ny = g->ly[l], nz = g->lz[l]; const f32 om = .857f; if (l == g->nl - 1) { for (int i = 0; i < 24; i++) { relax(g->P[l], g->B[l], g->R[l], nx, ny, nz, om, floor); relax(g->R[l], g->B[l], g->P[l], nx, ny, nz, om, floor); } return; }
  relax(g->P[l], g->B[l], g->R[l], nx, ny, nz, om, floor); relax(g->R[l], g->B[l], g->P[l], nx, ny, nz, om, floor); relax(g->P[l], g->B[l], g->R[l], nx, ny, nz, 0, floor);
  int mx_ = nx / 2, my = ny / 2, mz = nz / 2; f32 *B = g->B[l + 1], *Q = g->P[l + 1]; const f32 *r = g->R[l]; size_t s = (size_t)nx * ny;
  PAR for (int k = 0; k < mz; k++) for (int j = 0; j < my; j++) { const f32 *a = r + (2 * (size_t)k) * s + (2 * (size_t)j) * nx, *b = a + nx, *c = a + s, *d = c + nx; f32 *o = B + ((size_t)k * my + j) * mx_, *z = Q + ((size_t)k * my + j) * mx_; for (int i = 0; i < mx_; i++) { int e = 2 * i; o[i] = .5f * (a[e] + a[e + 1] + b[e] + b[e + 1] + c[e] + c[e + 1] + d[e] + d[e + 1]); z[i] = 0; } }
  cycle(g, l + 1, floor); f32 *p = g->P[l]; const f32 *c = Q;
  _Pragma("omp parallel") { f32 *t = malloc((mx_ + 2) * 4); _Pragma("omp for schedule(static)") for (int k = 0; k < nz; k++) for (int j = 0; j < ny; j++) { int J = j / 2, K = k / 2, J1 = J + (j & 1 ? 1 : -1), K1 = K + (k & 1 ? 1 : -1); f32 sj = 1, sk = 1; if (J1 < 0) { J1 = J; sj = floor ? 1 : -1; } else if (J1 >= my) { J1 = J; sj = -1; } if (K1 < 0 || K1 >= mz) { K1 = K; sk = -1; }
    const f32 *a = c + ((size_t)K * my + J) * mx_, *b = c + ((size_t)K * my + J1) * mx_, *d = c + ((size_t)K1 * my + J) * mx_, *e = c + ((size_t)K1 * my + J1) * mx_; for (int i = 0; i < mx_; i++) t[i + 1] = .5625f * a[i] + .1875f * (sj * b[i] + sk * d[i]) + .0625f * sj * sk * e[i]; t[0] = -t[1]; t[mx_ + 1] = -t[mx_]; f32 *o = p + ((size_t)k * ny + j) * nx; for (int i = 0; i < mx_; i++) { o[2 * i] += .75f * t[i + 1] + .25f * t[i]; o[2 * i + 1] += .75f * t[i + 1] + .25f * t[i + 2]; } } free(t); }
  relax(g->P[l], g->B[l], g->R[l], nx, ny, nz, om, floor); relax(g->R[l], g->B[l], g->P[l], nx, ny, nz, om, floor);
}
// source: 1 = field a holds the divergence that burning gas needs. Returns the largest speed
f32 project(Gas *g, int cycles, int floor, int source, f32 *left) {
  int nx = g->nx, ny = g->ny, nz = g->nz; size_t sx = g->sx, sy = g->sxy; f32 *u = g->u, *v = g->v, *w = g->w, *P = g->P[0], *B = g->B[0]; double e0 = 0, e1 = 0;
  if (floor) PAR for (int k = 0; k < nz; k++) memset(v + C(0, 0, k), 0, sx * 4);
  PAR for (int k = 0; k < nz; k++) for (int j = 0; j < ny; j++) { size_t c = C(0, j, k), o = ((size_t)k * ny + j) * nx; SIMD for (int i = 0; i < nx; i++) B[o + i] = u[c + i + 1] - u[c + i] + v[c + i + sx] - v[c + i] + w[c + i + sy] - w[c + i]; if (source) SIMD for (int i = 0; i < nx; i++) B[o + i] -= g->a[c + i] * g->dx; }
  for (int i = 0; i < cycles; i++) cycle(g, 0, floor);
  if (left) { relax(P, B, g->R[0], nx, ny, nz, 0, floor); size_t n = (size_t)nx * ny * nz; _Pragma("omp parallel for reduction(+:e0,e1)") for (size_t i = 0; i < n; i++) { e0 += B[i] * B[i]; e1 += g->R[0][i] * g->R[0][i]; } *left = sqrt(e1 / (e0 + 1e-20)); }
  f32 vm = 0; _Pragma("omp parallel for reduction(max:vm)") for (int k = 0; k <= nz; k++) for (int j = 0; j <= ny; j++) for (int i = 0; i <= nx; i++) { size_t c = C(i, j, k), o = ((size_t)k * ny + j) * nx + i; int a = i < nx, b = j < ny, d = k < nz; if (b && d) u[c] -= i == 0 ? 2 * P[o] : i == nx ? -2 * P[o - 1] : P[o] - P[o - 1]; if (a && d) v[c] -= j == 0 ? (floor ? 0 : 2 * P[o]) : j == ny ? -2 * P[o - nx] : P[o] - P[o - nx]; if (a && b) w[c] -= k == 0 ? 2 * P[o] : k == nz ? -2 * P[o - (size_t)nx * ny] : P[o] - P[o - (size_t)nx * ny]; vm = mx(vm, mx(fabsf(u[c]), mx(fabsf(v[c]), fabsf(w[c])))); }
  return vm;
}

// ---- the grains fly --------------------------------------------------------------------------------------------------------
// air at a place and how much it shears there (metres a second over one cell)
static inline f32 wind(const Gas *restrict g, f32 x, f32 y, f32 z, f32 *o) {
  f32 id = 1 / g->dx, X = (x - g->o[0]) * id, Y = (y - g->o[1]) * id, Z = (z - g->o[2]) * id, sh = 0; const f32 *Q[3] = { g->u, g->v, g->w }; size_t s = g->sx, t = g->sxy; f32 D[3][3];
  for (int e = 0; e < 3; e++) { f32 a = cl(X - (e != 0) * .5f, 0, g->nx - .001f), b = cl(Y - (e != 1) * .5f, 0, g->ny - .001f), c = cl(Z - (e != 2) * .5f, 0, g->nz - .001f); int i = (int)a, j = (int)b, k = (int)c; a -= i; b -= j; c -= k; const f32 *p = Q[e] + C(i, j, k), *r = p + t; f32 x0 = p[1] - p[0], x1 = p[s + 1] - p[s], x2 = r[1] - r[0], x3 = r[s + 1] - r[s], p0 = p[0] + a * x0, p1 = p[s] + a * x1, r0 = r[0] + a * x2, r1 = r[s] + a * x3, q0 = p0 + b * (p1 - p0), q1 = r0 + b * (r1 - r0); o[e] = q0 + c * (q1 - q0); D[e][0] = .25f * (x0 + x1 + x2 + x3); D[e][1] = .5f * (p1 - p0 + r1 - r0); D[e][2] = q1 - q0; }
  f32 a = D[2][1] - D[1][2], b = D[0][2] - D[2][0], c = D[1][0] - D[0][1]; sh = sqrtf(a * a + b * b + c * c); return sh;
}
// fine[4]: sub-grid swirls: strength, size of the first in cells, strength and size of the second; walk: random walk (m2/s) + share of the shear
void fly(const Gas *g, int n, int nh, f32 *x, f32 *y, f32 *z, f32 *vx, f32 *vy, f32 *vz, f32 *m, const f32 *tau, f32 dt, f32 grav, const f32 *nz, int nn, const f32 *fine, const f32 *drift, f32 walk, f32 walks, uint32_t seed, f32 ground, f32 land) {
  f32 s1 = nn / 8.f / (fine[1] * g->dx), s2 = nn / 8.f / (fine[3] * g->dx), top = g->o[1] + g->ny * g->dx, sq = sqrtf(dt);
  PAR for (int p = 0; p < n; p++) {
    f32 a[3], b[3], c[3], sh; wind(g, x[p], y[p], z[p], a); int heavy = p < nh; f32 h = .5f * dt, ux = heavy ? vx[p] : a[0], uy = heavy ? vy[p] : a[1], uz = heavy ? vz[p] : a[2]; f32 X = x[p] + h * ux, Y = y[p] + h * uy, Z = z[p] + h * uz; sh = wind(g, X, Y, Z, b);
    f32 k = fine[0] * sh; if (k > .01f) { curl(nz, nn, X * s1 + drift[0], Y * s1 + drift[1], Z * s1 + drift[2], c); for (int e = 0; e < 3; e++) b[e] += k * c[e]; k = fine[2] * sh; curl(nz, nn, X * s2 + drift[1], Y * s2 + drift[2], Z * s2 + drift[0], c); for (int e = 0; e < 3; e++) b[e] += k * c[e]; }
    if (heavy) { f32 t = tau[p], q = expf(-dt / t), r = t * (1 - q); f32 wx = b[0], wy = b[1] - grav * t, wz = b[2]; x[p] += wx * dt + (vx[p] - wx) * r; y[p] += wy * dt + (vy[p] - wy) * r; z[p] += wz * dt + (vz[p] - wz) * r; vx[p] = wx + (vx[p] - wx) * q; vy[p] = wy + (vy[p] - wy) * q; vz[p] = wz + (vz[p] - wz) * q; if (y[p] < ground) { y[p] = ground + .05f * (hsh(p) & 255) / 255; vx[p] *= .2f; vz[p] *= .2f; vy[p] = 0; m[p] *= 1 - mn(1, dt * land); } }
    else { x[p] += dt * b[0]; y[p] += dt * b[1]; z[p] += dt * b[2]; if (y[p] < ground) y[p] = ground + (ground - y[p]) * .3f; }
    f32 d = sqrtf(2 * (walk + walks * sh * g->dx)) * sq; if (d > 0) { uint32_t H = hsh(p * 2654435761u + seed); f32 r[3]; for (int e = 0; e < 3; e++) { r[e] = ((H & 1023) + (H >> 10 & 1023)) * (1.f / 1023) - 1; H = hsh(H + 0x9e3779b9u); } d *= 2.449f; x[p] += d * r[0]; y[p] = mx(ground, y[p] + d * r[1]); z[p] += d * r[2]; }
    if (y[p] > top - 1) { m[p] *= mx(0, 1 - dt * 3 * (y[p] - top + 1)); if (y[p] > top + 2) y[p] = top + 2; } if (!heavy || tau[p] < .1f) if (y[p] < ground + .06f) m[p] *= 1 - mn(1, dt * land * .8f);
  }
}
// new order for all arrays of the grains, so that neighbours lie next to each other in memory
void sort_by_cell(const Gas *g, int from, int to, const f32 *x, const f32 *y, const f32 *z, int *perm) {
  int bx = 4, nx = g->nx / bx + 2, ny = g->ny / bx + 2, nz = g->nz / bx + 2; size_t N = (size_t)nx * ny * nz; int *cnt = calloc(N + 1, 4); f32 q = 1 / (g->dx * bx);
  #define BIN(p) ((size_t)ma(0, mi(nz - 1, (int)((z[p] - g->o[2]) * q))) * ny + ma(0, mi(ny - 1, (int)((y[p] - g->o[1]) * q)))) * nx + ma(0, mi(nx - 1, (int)((x[p] - g->o[0]) * q)))
  for (int p = from; p < to; p++) cnt[BIN(p) + 1]++; for (size_t i = 0; i < N; i++) cnt[i + 1] += cnt[i]; for (int p = from; p < to; p++) perm[from + cnt[BIN(p)]++] = p; free(cnt);
}
void gather(const f32 *a, const int *perm, f32 *o, int n) { PAR for (int i = 0; i < n; i++) o[i] = a[perm[i]]; }
void scatter(const f32 *a, const int *id, f32 *o, int n) { PAR for (int i = 0; i < n; i++) o[id[i]] = a[i]; }
// local load of the air at every grain: tells dense from thin places
void sense(const Gas *g, int n, const f32 *x, const f32 *y, const f32 *z, const f32 *f, f32 *o) { f32 id = 1 / g->dx; PAR for (int p = 0; p < n; p++) o[p] = tri(f, g, (x[p] - g->o[0]) * id - .5f, (y[p] - g->o[1]) * id - .5f, (z[p] - g->o[2]) * id - .5f); }

// ---- the picture ------------------------------------------------------------------------------------------------------------
// running mean along one axis, rad cells to each side
static void smooth(const f32 *restrict f, f32 *restrict g, int W, int H, int D, int ax, int rad) {
  size_t S = (size_t)W * H, sl = ax == 0 ? 1 : ax == 1 ? (size_t)W : S; int L = ax == 0 ? W : ax == 1 ? H : D; f32 nm = 1.f / (2 * rad + 1);
  if (ax == 0) { PAR for (int b = 0; b < D * H; b++) { size_t o = (size_t)b * W; f32 q = 0; for (int i = -rad; i <= rad; i++) q += f[o + mi(L - 1, ma(0, i))]; for (int i = 0; i < L; i++) { g[o + i] = q * nm; q += f[o + mi(L - 1, i + rad + 1)] - f[o + ma(0, i - rad)]; } } return; }
  int B = ax == 1 ? D : H; size_t sb = ax == 1 ? S : (size_t)W; // whole rows at a time, so that the memory is read in order
  PAR for (int b = 0; b < B; b++) { f32 *q = calloc(W, 4); size_t o = b * sb; for (int i = -rad; i <= rad; i++) { const f32 *r = f + o + (size_t)mi(L - 1, ma(0, i)) * sl; for (int a = 0; a < W; a++) q[a] += r[a]; } for (int i = 0; i < L; i++) { f32 *w = g + o + i * sl; const f32 *in = f + o + (size_t)mi(L - 1, i + rad + 1) * sl, *ou = f + o + (size_t)ma(0, i - rad) * sl; for (int a = 0; a < W; a++) { w[a] = q[a] * nm; q[a] += in[a] - ou[a]; } } free(q); }
}
/* px, py, pz: place in pixels (x right, y up, z towards the camera), s: cross-section in square pixels, tone: brightness of the grain, hot: glow 0..1, qx, qy: motion in pixels, hm: smallest radius
   prm: 0 pixels per layer, 1 k of the radius, 2 largest radius, 3 share of direct light, 4 share of soft light, 5 thinning for the soft light, 6 blur of direct light per layer, 7 of soft light, 8 gain, 9 depth of the glow, 10 leak, 11 cut: layers thinner than this vanish, 12 softness of the cut 0..1, 13 relief: light by the slope of the surface, 14 size of the lumps in pixels, 15 rounding: the cut follows the density smoothed over so many pixels, 16 how much of the smoothing goes into the cloud itself 0..1, 17 how much faster than sight the direct light goes under (thin smoke keeps a dark side)
   out: H x W x 10 = cover, light from right, left, above, below, front, behind, heat, motion x, y (all times cover) */
void render(int n, const f32 *px, const f32 *py, const f32 *pz, const f32 *s, const f32 *tone, const f32 *hot, const f32 *qx, const f32 *qy, const f32 *hm, int W, int H, int D, const f32 *prm, f32 *out) {
  size_t S = (size_t)W * H, N = S * D; f32 zs = prm[0]; f32 *ex = zeros(N), *sc = zeros(N), *te = hot ? zeros(N) : NULL;
  // how close the grains lie, on cells of 4 pixels
  int c4 = 4, w4 = W / c4 + 2, h4 = H / c4 + 2, d4 = (int)(D * zs) / c4 + 2; size_t n4 = (size_t)w4 * h4 * d4; f32 *cn = zeros(n4), *tm = zeros(n4);
  #define B4(p) ((size_t)ma(0, mi(d4 - 1, (int)(pz[p] / c4))) * h4 + ma(0, mi(h4 - 1, (int)(py[p] / c4)))) * w4 + ma(0, mi(w4 - 1, (int)(px[p] / c4)))
  for (int p = 0; p < n; p++) cn[B4(p)] += 1;
  for (int ax = 0; ax < 3; ax++) { size_t st = ax == 0 ? 1 : ax == 1 ? w4 : (size_t)w4 * h4; int L = ax == 0 ? w4 : ax == 1 ? h4 : d4; PAR for (size_t i = 0; i < n4; i++) { int c = ax == 0 ? i % w4 : ax == 1 ? i / w4 % h4 : i / ((size_t)w4 * h4); tm[i] = .5f * cn[i] + .25f * ((c > 0 ? cn[i - st] : 0) + (c < L - 1 ? cn[i + st] : 0)); } f32 *q = cn; cn = tm; tm = q; }
  free(tm); f32 hmax = prm[2]; int rz = (int)(hmax / zs) + 2, th = ma(8, 2 * rz + 2), ns = D / th + 1, *st = malloc((ns + 1) * 4), *ord = slabs(pz, n, 0, zs, ns, th, st);
  for (int col = 0; col < 2; col++) PARD for (int sl = col; sl < ns; sl += 2) for (int e = st[sl]; e < st[sl + 1]; e++) {
    int p = ord[e]; f32 X = px[p], Y = py[p], Z = pz[p] / zs; if (X < 2 || Y < 2 || X > W - 3 || Y > H - 3 || Z < 1.5f || Z > D - 2.5f) continue; f32 dn = cn[B4(p)] * (1.f / (c4 * c4 * c4)), h = cl(prm[1] / cbrtf(dn + 1e-6f), hm[p], hmax); f32 q = s[p], t = q * tone[p], u = te ? q * hot[p] : 0;
    if (h < 1.6f) { // three cells in every direction
      int i = (int)X, j = (int)Y, k = (int)Z; f32 a = X - i - .5f, b = Y - j - .5f, c = Z - k - .5f, A[3] = { .5f * (.5f - a) * (.5f - a), .75f - a * a, .5f * (.5f + a) * (.5f + a) }, B[3] = { .5f * (.5f - b) * (.5f - b), .75f - b * b, .5f * (.5f + b) * (.5f + b) }, G[3] = { .5f * (.5f - c) * (.5f - c), .75f - c * c, .5f * (.5f + c) * (.5f + c) };
      for (int kk = 0; kk < 3; kk++) for (int jj = 0; jj < 3; jj++) { size_t o = ((size_t)(k + kk - 1) * H + j + jj - 1) * W + i - 1; f32 g = G[kk] * B[jj]; for (int ii = 0; ii < 3; ii++) { f32 w = g * A[ii]; ex[o + ii] += w * q; sc[o + ii] += w * t; if (te) te[o + ii] += w * u; } } }
    else { f32 hz = h / zs, ih = 1 / (h * h), nm = zs / (.9574f * h * h * h); int x0 = ma(0, (int)(X - h)), x1 = mi(W - 1, (int)(X + h)), y0 = ma(0, (int)(Y - h)), y1 = mi(H - 1, (int)(Y + h)), z0 = ma(0, (int)(Z - hz)), z1 = mi(D - 1, (int)(Z + hz)); q *= nm; t *= nm; u *= nm;
      for (int k = z0; k <= z1; k++) { f32 c = (k + .5f - Z) * zs; for (int j = y0; j <= y1; j++) { f32 b = j + .5f - Y, r = 1 - (c * c + b * b) * ih; if (r <= 0) continue; size_t o = ((size_t)k * H + j) * W; for (int i = x0; i <= x1; i++) { f32 a = i + .5f - X, w = r - a * a * ih; if (w <= 0) continue; w *= w; ex[o + i] += w * q; sc[o + i] += w * t; if (te) te[o + i] += w * u; } } } } }
  free(cn); f32 cut = prm[11], wide = prm[12], rel = prm[13], rr = prm[14]; signed char *nr[3] = { NULL, NULL, NULL };
  f32 rnd = prm[15], even = prm[16];
  if (cut > 0) { f32 *f = NULL, *g = NULL;
    if (rnd > .5f) { f = malloc(N * 4); g = malloc(N * 4); PAR for (size_t i = 0; i < N; i++) f[i] = ex[i]; for (int pass = 0; pass < 2; pass++) for (int ax = 0; ax < 3; ax++) { smooth(f, g, W, H, D, ax, ma(1, (int)(ax == 2 ? rnd / zs + .5f : rnd + .5f))); f32 *t = f; f = g; g = t; } free(g); }
    PAR for (size_t i = 0; i < N; i++) { f32 x = ex[i], y = f ? f[i] : x; if (y <= 0 || (x <= 0 && !f)) continue; f32 q = cl((y - cut * (1 - wide)) / (2 * cut * wide), 0, 1); q = q * q * (3 - 2 * q); f32 z = (f ? x + even * (y - x) : x) * q, k = x > 1e-9f ? z / x : 0; if (x > 1e-9f) { sc[i] *= k; if (te) te[i] *= k; } else sc[i] = z; /* a hole between grains is filled with grey dust */ ex[i] = z; }
    free(f); }
  if (rel > 0) { // slope of the cloud, seen at the size of its lumps: how full a place is (0..1), smoothed, then the difference to the sides
    f32 *f = zeros(N), *g = zeros(N); PAR for (size_t i = 0; i < N; i++) f[i] = 1 - EXPN(ex[i] * 3 / zs);
    for (int ax = 0; ax < 3; ax++) for (int pass = 0; pass < 2; pass++) { smooth(f, g, W, H, D, ax, ma(1, (int)(ax == 2 ? rr / zs + .5f : rr + .5f))); f32 *t = f; f = g; g = t; }
    free(g); for (int ax = 0; ax < 3; ax++) nr[ax] = malloc(N);
    PAR for (int k = 0; k < D; k++) for (int j = 0; j < H; j++) for (int i = 0; i < W; i++) { size_t o = ((size_t)k * H + j) * W + i; if (ex[o] <= 0) continue; f32 a = (i > 0 ? f[o - 1] : 0) - (i < W - 1 ? f[o + 1] : 0), b = (j > 0 ? f[o - W] : 0) - (j < H - 1 ? f[o + W] : 0), c = ((k > 0 ? f[o - S] : 0) - (k < D - 1 ? f[o + S] : 0)) / zs, l = sqrtf(a * a + b * b + c * c) + 1e-5f, w = 127 * mn(1, l * rr * 2.2f) / l; nr[0][o] = (signed char)(a * w); nr[1][o] = (signed char)(b * w); nr[2][o] = (signed char)(c * w); }
    free(f); }
  // front to back. ex becomes the depth of a layer, sc what the camera gets from it
  memset(out, 0, S * 40); f32 *see = zeros(N);
  PAR for (int j = 0; j < H; j++) { f32 *t = malloc(W * 4), *tq = malloc(W * 4), *o = out + (size_t)(H - 1 - j) * W * 10; for (int i = 0; i < W; i++) t[i] = tq[i] = 1; for (int k = D - 1; k >= 0; k--) { size_t c = ((size_t)k * H + j) * W; for (int i = 0; i < W; i++) { f32 x = ex[c + i]; if (x <= 0) continue; f32 a = 1 - EXPN(x), w = t[i] * a; see[c + i] = w; sc[c + i] = w * sc[c + i] / x; t[i] -= w; if (te) { f32 b = 1 - EXPN(x * prm[9]), g = tq[i] * b, h = te[c + i] / x; o[i * 10 + 7] += g * h * h; tq[i] -= g; } } } for (int i = 0; i < W; i++) { o[i * 10] = 1 - t[i]; if (te) o[i * 10 + 7] = (1 - t[i]) * sqrtf(o[i * 10 + 7] / mx(1 - tq[i], .02f) + 1e-12f) /* never the root of a denormal number: with -ffast-math that is NaN */; } free(t); free(tq); }
  // motion of what is seen
  { f32 *mv = zeros(S * 3); for (int p = 0; p < n; p += 1 + n / 1500000) { int i = (int)px[p], j = (int)py[p], k = (int)(pz[p] / zs); if (i < 1 || j < 1 || k < 0 || i >= W - 1 || j >= H - 1 || k >= D) continue; size_t c = ((size_t)k * H + j) * W + i; f32 w = see[c] * s[p] / mx(ex[c], 1e-6f); if (w <= 0) continue; f32 *m = mv + ((size_t)(H - 1 - j) * W + i) * 3; m[0] += w; m[1] += w * qx[p]; m[2] += w * qy[p]; }
    f32 *t = zeros(S * 3); for (int pass = 0; pass < 2; pass++) { PAR for (int j = 0; j < H; j++) for (int i = 0; i < W; i++) for (int e = 0; e < 3; e++) { f32 q = 0; for (int a = -2; a <= 2; a++) q += mv[((size_t)j * W + mi(W - 1, ma(0, i + a))) * 3 + e]; t[((size_t)j * W + i) * 3 + e] = q; } PAR for (int j = 0; j < H; j++) for (int i = 0; i < W; i++) for (int e = 0; e < 3; e++) { f32 q = 0; for (int a = -2; a <= 2; a++) q += t[((size_t)mi(H - 1, ma(0, j + a)) * W + i) * 3 + e]; mv[((size_t)j * W + i) * 3 + e] = q * .04f; } }
    PAR for (size_t i = 0; i < S; i++) if (mv[i * 3] > 1e-9f) { out[i * 10 + 8] = out[i * 10] * mv[i * 3 + 1] / mv[i * 3]; out[i * 10 + 9] = out[i * 10] * mv[i * 3 + 2] / mv[i * 3]; } free(mv); free(t); }
  free(see); if (te) free(te);
  // light from six sides. t: straight through, r: scattered many times, spreads sideways
  f32 deep = prm[17], k1 = prm[3], k2 = prm[4], thin = prm[5], b1 = prm[6], b2 = prm[7], gain = prm[8], leak = prm[10];
  for (int dir = 0; dir < 6; dir++) {
    int ax = dir >> 1, neg = dir & 1, L = ax == 0 ? W : ax == 1 ? H : D, A = ax == 2 ? H : D, B = ax == 0 ? H : W; size_t M = (size_t)A * B, sa = ax == 2 ? (size_t)W : S, sb = ax == 0 ? (size_t)W : 1, sl = ax == 0 ? 1 : ax == 1 ? (size_t)W : S;
    f32 len = ax == 2 ? 1 : 1 / zs, za = ax == 2 ? 1 : zs, ca = 1 / (za * za), nrm = 1 / (2 + 2 * ca); /* a layer holds zs pixels of depth, seen from the side only one */ f32 *t = malloc(M * 4), *r = malloc(M * 4), *t2 = malloc(M * 4), *r2 = malloc(M * 4); for (size_t i = 0; i < M; i++) t[i] = r[i] = 1;
    for (int l = 0; l < L; l++) { int q = neg ? l : L - 1 - l; size_t base = q * sl;
      _Pragma("omp parallel") { f32 *sum = calloc(B, 4);
        _Pragma("omp for schedule(static)") for (int a = 0; a < A; a++) { size_t m = (size_t)a * B, c = base + a * sa; const f32 *restrict E = ex + c, *restrict I = sc + c; static const signed char none[1] = { 0 }; const signed char *restrict Nn = rel > 0 ? nr[ax] + c : none; size_t nb = rel > 0 ? sb : 0; f32 sg = rel > 0 ? (neg ? -rel : rel) / 127 : 0, bs = rel > 0 ? 1 - rel * .32f : 1; const f32 *restrict T = t + m, *restrict R = r + m; f32 *restrict U = t2 + m, *restrict V = r2 + m, *restrict Q = sum; if (ax == 2) memset(sum, 0, B * 4);
          SIMD for (int b = 0; b < B; b++) { f32 x = E[b * sb] * len, e = EXPN(x * deep), y = x * thin, f = EXPN(y); f32 nn = bs + sg * Nn[b * nb]; nn = nn < .04f ? .04f : nn; Q[b] += I[b * sb] * gain * (k1 * T[b] * (.5f + .5f * e) * nn + k2 * R[b] * (.5f + .5f * f) * (.55f + .45f * nn) + leak); U[b] = T[b] * e; V[b] = R[b] * f; }
          if (ax == 2) { f32 *o = out + (size_t)(H - 1 - a) * W * 10 + 1 + dir; for (int b = 0; b < B; b++) o[b * 10] += sum[b]; } }
        if (ax < 2) _Pragma("omp critical") for (int b = 0; b < B; b++) out[((ax == 0 ? (size_t)(H - 1 - b) * W + q : (size_t)(H - 1 - q) * W + b)) * 10 + 1 + dir] += sum[b];
        free(sum); }
      PAR for (int a = 0; a < A; a++) { size_t m = (size_t)a * B, u = a > 0 ? m - B : m, d = a < A - 1 ? m + B : m; for (int b = 0; b < B; b++) { int b0 = b > 0 ? b - 1 : b, b9 = b < B - 1 ? b + 1 : b; t[m + b] = t2[m + b] + b1 * ((t2[m + b0] + t2[m + b9] + ca * (t2[u + b] + t2[d + b])) * nrm - t2[m + b]); r[m + b] = r2[m + b] + b2 * ((r2[m + b0] + r2[m + b9] + ca * (r2[u + b] + r2[d + b])) * nrm - r2[m + b]); } } }
    free(t); free(r); free(t2); free(r2); }
  for (int i = 0; i < 3; i++) if (nr[i]) free(nr[i]);
  free(ex); free(sc); free(st); free(ord);
}
