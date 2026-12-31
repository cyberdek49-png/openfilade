// Smoke that hides things: grenades, launchers, smoke shells. Not a heap of pictures but one body that pours out of the canister, lies down on the ground and is drawn out by the wind.
// The processor works out how high and how thick the bank is at every point of the ground (a small map for every heap of clouds that touch, made of a dozen low domes each), the shader carves
// billows out of it and walks through it along every line of sight. The sun is weakened by what it has to pass, flashes light it, it ends softly at the ground, at walls and at men, throws its
// shadow and hides the particles behind it (shader.js, hidden()). It is thick exactly as long as the simulation blocks the sight there (combat.js, smokeBlock()).
//
//   const c = clouds.add({ x, y, z, R: 5, H: 3.2, T: 22, c: [r, g, b], fast: 1 })     R half width, H height (m), T life (s), fast: how quickly it grows (a bursting shell: 3), warm: 1 = dust, whose shade is brown instead of blue; c.end() lets it go now
import * as THREE from 'three';
import { COMMON } from '../shaders.js';

const HEAPS = 16, N = 64, ROW = 4, TEX = N * ROW, clamp = (x, a, b) => x < a ? a : x > b ? b : x, ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

// Endless block of 64 x 64 x 64 texels. rgb: heads of smoke, round tops with sharp folds between them, 4, 8 and 16 to a side; a: slow waves
let block = null, waves = null;
export function billows() {
  if (block) return block; const out = new Uint8Array(N * N * N * 4), D = new Float32Array(N * N * N), cut = new Uint32Array(1024); let s = 77123; const rnd = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  [4, 8, 16].forEach((F, ch) => {
    const C = N / F, M = N - 1; D.fill(0); for (let i = 0; i < F * F * F; i++) { // heads thrown at random, one to a cell, each kept where it stands highest
      const X = ((i % F) + rnd()) * C, Y = ((i / F | 0) % F + rnd()) * C, Z = ((i / F / F | 0) + rnd()) * C, r = .78 + .34 * rnd(), R = r * C, q = r * r; for (let z = Math.ceil(Z - R - .5); z + .5 < Z + R; z++) for (let y = Math.ceil(Y - R - .5); y + .5 < Y + R; y++) { const h = q - ((z + .5 - Z) ** 2 + (y + .5 - Y) ** 2) / C / C, o = ((z & M) * N + (y & M)) * N; if (h > 0) for (let x = Math.ceil(X - R - .5); x + .5 < X + R; x++) { const e = h - ((x + .5 - X) / C) ** 2, k = o + (x & M); if (e > D[k]) D[k] = e; } } }
    for (let i = 0; i < D.length; i++) D[i] = Math.sqrt(D[i]);
    cut.fill(0); for (const v of D) cut[Math.min(1023, v * 850 | 0)]++; let lo = 0, hi = 1023; for (let n = 0; n < D.length * .015;) n += cut[lo++]; for (let n = 0; n < D.length * .01;) n += cut[hi--]; lo /= 850; hi /= 850; for (let i = 0; i < D.length; i++) out[i * 4 + ch] = clamp((D[i] - lo) / (hi - lo) * 255, 0, 255); // the folds go all the way down
  });
  const V = Float32Array.from({ length: 64 }, rnd), sm = t => t * t * (3 - 2 * t), at = (x, y, z) => V[((z & 3) * 4 + (y & 3)) * 4 + (x & 3)], l = (p, q, t) => p + (q - p) * t; for (let z = 0, o = 3; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, o += 4) { const X = x / 16, Y = y / 16, Z = z / 16, a = X | 0, b = Y | 0, c = Z | 0, u = sm(X - a), v = sm(Y - b), w = sm(Z - c); out[o] = 255 * l(l(l(at(a, b, c), at(a + 1, b, c), u), l(at(a, b + 1, c), at(a + 1, b + 1, c), u), v), l(l(at(a, b, c + 1), at(a + 1, b, c + 1), u), l(at(a, b + 1, c + 1), at(a + 1, b + 1, c + 1), u), v), w); }
  const t = block = new THREE.Data3DTexture(out, N, N, N); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.unpackAlignment = 4; t.needsUpdate = true;
  waves = new Float32Array(64 * 64); for (let i = 0; i < 4096; i++) waves[i] = out[i * 4 + 0] / 255 * .6 + out[(i + 4096 * 20) * 4 + 3] / 255 * .4; return t; // two layers of the block shape the map
}
const at = (L, n, x) => { const a = Math.floor(x); L[n] = a & 63; L[n + 1] = a + 1 & 63; L[n + 2] = x - a; }; // where a point lies in the waves: this row, the next one, how far between them
// scratch of Clouds.draw(): a column in the two waves, a row, how far between two points of the ground, the way of a column to the middle of a dome, across the light
const WA = new Float64Array(N * 6), WB = new Float64Array(6), WG = Float64Array.from({ length: N }, (_, i) => i / N * 8 - Math.min(7, i / N * 8 | 0)), DX = new Float64Array(N), WIDE = 1.42 - .62, SK = new Int32Array(N), SW = new Float64Array(N);
const share = (d, p) => { for (let j = 0; j < N; j++) { const q = clamp(j + d, 0, N - 1), k = Math.min(N - 2, q | 0); SK[j] = k * p; SW[j] = q - k; } }; // a line across the light, moved by d: the two points it lies between, and how far

// the map: r height of the top (m above the foot of the heap, far below it where there is none), g how much of a step upwards is a step out of the smoke, b how thick (0..1), a how high the billows are (m)
export const SUNNY = /* glsl */`
// Sunlight as dust and smoke show it. A cloud turns its whole side to a low sun, the ground only a small part of itself: left alone, dust would glow like fire in the evening. It may be about twice as bright as sunlit ground, a little more by day, and hardly more orange
vec3 sunny(){ const vec3 w = vec3(0.30, 0.59, 0.11); vec3 g = uSunCol * uSunDir.y + uSkyCol * 0.8; float a = max(dot(uSunCol, w), 1e-4), b = dot(g, w); return mix(uSunCol / a, g / b, clamp(1.0 - 2.4 * uSunCol.b / max(uSunCol.r, 1e-4), 0.0, 1.0)) * min(a, b * mix(1.45, 2.35, smoothstep(0.19, 0.30, uSunDir.y))); }
// The sky as smoke and dust see it: by day as it is; in the evening half of its blue is gone, or white smoke would stand there violet beside warm grass
float dusk(){ return 1.0 - smoothstep(0.47, 0.66, dot(uSkyCol, vec3(0.30, 0.59, 0.11))); }
vec3 skylight(){ float d = dusk(); return mix(uSkyCol, dot(uSkyCol, vec3(0.30, 0.59, 0.11)) * vec3(1.08, 1.0, 0.98), 0.6 * d) * (1.0 + 0.15 * d); }
`;
const LAY = /* glsl */`
uniform sampler2D uLay;
vec4 lay(vec4 w, vec2 tile, vec2 xz, out float off){ vec2 q = (xz - w.xy) * w.z, e = abs(q - 0.5) - 0.5; off = max(max(e.x, e.y), 0.0) / w.z; return textureLod(uLay, (tile + clamp(q, ${(.5 / N).toFixed(6)}, ${(1 - .5 / N).toFixed(6)})) / ${ROW}.0, 0.0); }
`;
// how much of a smoke bank gets past the cloud of the big bomb (mushroom.js), taken as an ellipsoid on a leaning column; single particles behind it are drawn before it instead (Fx.fill). [middle of the cap, radius | half its height, radius of the stem, foot, how dense (1 / m) | lean x, z]
export const BEHIND = /* glsl */`
uniform int uBigN; uniform vec4 uBig[6];
float behind(vec3 p, vec3 v){
  float L = 0.0; for (int i = 0; i < uBigN; i++) { vec4 a = uBig[i * 3], b = uBig[i * 3 + 1]; vec2 l = uBig[i * 3 + 2].xy; vec3 s = 1.0 / vec3(a.w, b.x, a.w), o = (p - a.xyz) * s, d = v * s; float A = dot(d, d), B = dot(o, d), D = B * B - A * (dot(o, o) - 1.0); if (D > 0.0) { D = sqrt(D); L += b.w * max((D - B) / A - max(-(D + B) / A, 0.0), 0.0); }
    float h = max(a.y - b.z, 1.0); vec3 q = p - vec3(a.x - l.x, b.z, a.z - l.y); q.xz -= l / h * q.y; vec2 w = v.xz - l / h * v.y; A = max(dot(w, w), 1e-4); B = dot(q.xz, w); D = B * B - A * (dot(q.xz, q.xz) - b.y * b.y); if (D > 0.0 && b.y > 0.0) { D = sqrt(D); float t1 = (D - B) / A; if (v.y > 1e-3) t1 = min(t1, (h - q.y) / v.y); L += b.w * max(t1 - max(-(D + B) / A, 0.0), 0.0); } }
  return exp(-L); }
`;
// for the particles: how much of their light gets past the clouds between them and the eye. v: towards the eye
export const HIDDEN = LAY + /* glsl */`
uniform int uHpN; uniform vec4 uHp[${HEAPS * 2}]; // corner x, z, 1 / side, foot | tile, height, how dense (1 / m)
float hidden(vec3 p, vec3 v){
  float L = 0.0; for (int i = 0; i < uHpN; i++) { vec4 w = uHp[i * 2], h = uHp[i * 2 + 1]; float up = (w.w + h.z - p.y) / max(v.y, 0.08); if (up <= 0.0) continue; vec2 a = (p.xz - w.xy) * w.z, b = (p.xz + v.xz * up - w.xy) * w.z; if (max(a.x, b.x) < 0.0 || max(a.y, b.y) < 0.0 || min(a.x, b.x) > 1.0 || min(a.y, b.y) > 1.0) continue;
    float s = up / 4.0; for (int j = 0; j < 4; j++) { vec3 q = p + v * s * (float(j) + 0.5); float o; vec4 m = lay(w, h.xy, q.xz, o); if (o <= 0.0) L += h.w * m.b * m.b * s * clamp((m.r - (q.y - w.w)) / 0.5, 0.0, 1.0); } } return exp(-0.8 * L); }
`;
const BODY = COMMON + LAY + /* glsl */`
precision highp sampler3D; uniform sampler3D uHeads; uniform sampler2D uShade; uniform vec3 uFlow; // uFlow: how far the pattern has been carried by the wind and by its own rise
flat in vec4 vA, vB, vC; flat in vec3 vE; in vec3 vW; out vec4 o; // vA corner x, z, 1 / side, foot. vB tile, height, how dense. vC colour, level of the texels. vE middle, how much finer the billows are while the bank is still small
// how deep a point lies inside the bank (m, negative outside). am: how high the billows stand there, de: how thick it is
vec2 lean(vec3 p){ float y = p.y - vA.w; return p.xz + LEAN * clamp(y, 0.0, 2.2) * sin(vec2(y * 1.6 + p.z * 0.9, y * 1.4 + p.x * 0.8 + 1.7)); } // no wall stands straight: the map is read a little to the side, elsewhere at every height
float hull(vec3 p, out float am, out float de){ float e, y = p.y - vA.w; vec4 m = lay(vA, vB.xy, lean(p), e); am = m.a; de = m.b; return (m.r - y) * m.g - e - (1.0 - de) * am * (0.4 + 0.8 * (1.0 - de)); }
vec2 shade(vec3 p){ return textureLod(uShade, (vB.xy + clamp((p.xz - vA.xy) * vA.z, ${(.5 / N).toFixed(6)}, ${(1 - .5 / N).toFixed(6)})) / ${ROW}.0, 0.0).rg; } // up to where the bank shades itself, height of the ground (m above the foot)
vec3 bent(vec3 p){ vec3 m = vec3(vE.x, vA.w, vE.y); p = (p - m) * vE.z + m - uFlow; return p + 0.50 * sin(p.zxy * 0.61 + vec3(0.3, 1.7, 4.1)) + 0.17 * sin(p.yzx * 2.3 + vec3(1.1, 4.2, 2.6)); }
float heads(vec3 p, float lod){ vec4 a = textureLod(uHeads, p * 0.118, max(lod, 0.0)); return a.r * 0.42 + a.g * 0.35 + a.b * 0.23; }
float full(vec3 b, float f, float am, out float slow){ b.y += min(f, 0.0) * 0.30 * vE.z; vec4 a = textureLod(uHeads, b * 0.118, max(vC.w, 0.0)); float n = a.r * 0.42 + a.g * 0.35 + a.b * 0.23; slow = a.a;
  #if FINE > 1
  if (vC.w < 0.6) { n = n * 0.74 + 0.13; if (abs(f + am * (n * 2.0 - 1.1)) < am * 0.28 + 0.07) { vec4 c = textureLod(uHeads, b.yzx * 0.377 + 0.31 + a.a * 0.20, max(vC.w + 1.68, 0.0)); n += c.r * 0.15 + c.g * 0.14 + c.b * 0.08 - 0.185; if (vC.w < -3.4) { vec4 e = textureLod(uHeads, b.zxy * 1.13 + 0.17, max(vC.w + 3.26, 0.0)); n += (e.r * 0.6 + e.g * 0.4 - 0.55) * 0.09; } } } // small billows count only close to the surface
  #endif
  return n; }
bool slab(vec3 p, vec3 v, out float a, out float b){ vec3 lo = vec3(vA.x, vA.w - BELOW, vA.y), hi = vec3(vA.x + 1.0 / vA.z, vA.w + vB.z, vA.y + 1.0 / vA.z), i = 1.0 / (v + vec3(equal(v, vec3(0.0))) * 1e-5), s = (lo - p) * i, t = (hi - p) * i, m = min(s, t), M = max(s, t); a = max(m.x, max(m.y, m.z)); b = min(M.x, min(M.y, M.z)); return b > a; }
`;
// Sunlight that trees, houses and fences leave to the bank. Smoke scatters light, so their shadow in it has no sharp edge and no speckles: it is taken from the shadow map once per picture for a small table,
// each value the mean over a disc half a metre wide. The table lies across the rays of the sun (64 x 64), at seven heights above the ground, the first four in one half of a tile, the last four in the other one
const DISC = Array.from({ length: 20 }, (_, j) => { const f = (j + .5) / 20, a = j * 2.399963, r = Math.sqrt(f) * .5; return [Math.cos(a) * r, Math.sin(a) * r, Math.exp(-2 * f)]; }), DSUM = DISC.reduce((s, d) => s + d[2], 0), LOW = '0.35';
const ACROSS = /* glsl */`
void across(vec4 A, vec4 B, out vec3 m, out vec3 R, out vec3 U, out vec2 h){ R = normalize(cross(vec3(0.0, 1.0, 0.0), uSunDir)); U = cross(uSunDir, R); float s = 0.5 / A.z; m = vec3(A.x + s, A.w + B.z * 0.5, A.y + s); h = vec2(s * (abs(R.x) + abs(R.z)), s * (abs(U.x) + abs(U.z)) + B.z * 0.5 * U.y) + 0.3; }
`;
const PVERT = COMMON + ACROSS + /* glsl */`
in vec4 iA, iB, iC, iD, iE; flat out vec4 vA, vB, vC; flat out vec3 vE, vM, vR, vU; flat out vec2 vH; out vec3 vW;
void main(){ vA = iA; vB = iB; vC = iC; vE = iE.xyz; vW = position; across(iA, iB, vM, vR, vU, vH); gl_Position = vec4((iB.xy + position.xy) * ${(2 / ROW).toFixed(4)} - 1.0, 0.0, 1.0); }`;
const PFRAG = BODY + /* glsl */`
flat in vec3 vM, vR, vU; flat in vec2 vH; uniform highp sampler2DShadow uShadow;
void main(){
  const vec3 E[20] = vec3[20](${DISC.map(d => `vec3(${d[0].toFixed(4)}, ${d[1].toFixed(4)}, ${(d[2] / DSUM).toFixed(5)})`).join(', ')});
  float part = floor(vW.x * 2.0); vec3 q = vM + vR * ((fract(vW.x * 2.0) * 2.0 - 1.0) * vH.x) + vU * ((vW.y * 2.0 - 1.0) * vH.y); vec2 k = vec2(length(vec3(uShadowM[0][0], uShadowM[1][0], uShadowM[2][0])), length(vec3(uShadowM[0][1], uShadowM[1][1], uShadowM[2][1]))); vec4 r = vec4(0.0);
  for (int i = 0; i < 4; i++) {
    float e = 1.0 / max(uSunDir.y, 0.05), h = ${LOW} + (part * 3.0 + float(i)) * vB.z / 6.0; vec3 p = q + uSunDir * ((vA.w + h - q.y) * e); float a = shade(p).g; p += uSunDir * (a * e); p += uSunDir * ((shade(p).g - a) * e);
    vec3 c = (uShadowM * vec4(p, 1.0)).xyz; c.z -= uShadowP.y + 0.0002; float s = 0.0; for (int j = 0; j < 20; j++) { vec2 t = c.xy + E[j].xy * k; s += E[j].z * (t == clamp(t, 0.0, 1.0) && c.z < 1.0 ? texture(uShadow, vec3(t, c.z)) : 1.0); } r[i] = s; // 40 cm along the ray do not count: the ground itself
  } o = r; }`;
const VERT = COMMON + SUNNY + ACROSS + /* glsl */`
in vec4 iA, iB, iC, iD, iE; flat out vec4 vA, vB, vC, vP, vQ; flat out vec3 vE, vSn, vSk; out vec3 vW; // iD: rectangle in the picture plane around the middle of the bank
void main(){ vec3 R = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), U = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), D = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]); vA = iA; vB = iB; vC = iC; vE = iE.xyz; vSn = sunny(); vSk = skylight(); vSk = mix(vSk, dot(vSk, vec3(0.30, 0.59, 0.11)) * vec3(1.08, 0.985, 0.95), 0.85 - 0.50 * uSnow) * mix(vec3(1.0), vec3(0.88, 0.985, 1.12), uSnow * (1.0 - iE.w)) /* white smoke has a grey shade, a bluish one over snow, like the shadow it casts */; vSk = mix(vSk, dot(vSk, vec3(0.30, 0.59, 0.11)) * vec3(1.20, 0.97, 0.78), iE.w); { vec3 M, X, Y; vec2 h; across(iA, iB, M, X, Y, h); X *= 0.5 / h.x; Y *= 0.5 / h.y; vP = vec4(X, 0.5 - dot(X, M)); vQ = vec4(Y, 0.5 - dot(Y, M)); } float s = 0.5 / iA.z; vec3 m = vec3(iA.x + s, iA.w + iB.z * 0.5, iA.y + s);
  if (iD.x > iD.z) { m = uCamPos - D; vW = m + (R * position.x + U * position.y) * 4.0 - (R + U) * 2.0; } else vW = m + R * mix(iD.x, iD.z, position.x) + U * mix(iD.y, iD.w, position.y); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`;
const FRAG = BODY + BEHIND + /* glsl */`
flat in vec3 vSn, vSk; flat in vec4 vP, vQ; uniform sampler2D uBankSun, tDepth; uniform float uPxM; uniform vec2 uNF; uniform int uFxN; uniform vec4 uFxP[8]; uniform vec3 uFxC[8]; uniform float uEve;
float lit(vec3 p, float h){ float x = clamp((h - ${LOW}) * 6.0 / vB.z, 0.0, 6.0), part = step(3.0, x); vec2 q = clamp(vec2(dot(vP.xyz, p) + vP.w, dot(vQ.xyz, p) + vQ.w), ${(.5 / N).toFixed(6)}, ${(1 - .5 / N).toFixed(6)}); vec4 v = textureLod(uBankSun, (vB.xy + vec2((part + q.x) * 0.5, q.y)) / ${ROW}.0, 0.0); return dot(v, max(1.0 - abs(x - part * 3.0 - vec4(0.0, 1.0, 2.0, 3.0)), 0.0)); } // h: height above the ground
vec4 far(vec4 d){ return uPersp > 0.5 ? uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)) : mix(vec4(uNF.x), vec4(uNF.y), d); }
// Seen from the side (eye level) a bank would stand there as a smooth dome: its top is torn, the higher the deeper, with thin rims. up: height over the foot as a share of the whole, low: 1 = the line of sight is flat, 0 = as steep as in the game
float torn(float sw, float up, float low){ return low * (0.25 + 1.9 * (1.0 - smoothstep(0.30, 0.62, sw))) * smoothstep(0.12, 0.75, up) * min(vB.z, 3.2) * 0.42; }
void main(){
  vec3 D = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]), rd = uPersp > 0.5 ? normalize(vW - uCamPos) : -D, ro = vW; float pd = -(viewMatrix * vec4(vW, 1.0)).z, wall = 1e9, s0, s1;
  #ifdef SOFT
  // Edges of leaves and fences: the depth at the four corner neighbours counts too. What stands in front of the smoke is left to the depth test, which knows parts of a pixel; between things inside the smoke its amount is averaged
  ivec2 px = ivec2(gl_FragCoord.xy); vec4 w4 = vec4(texelFetch(tDepth, px + ivec2(1), 0).r, texelFetch(tDepth, px + ivec2(-1, 1), 0).r, texelFetch(tDepth, px + ivec2(1, -1), 0).r, texelFetch(tDepth, px - ivec2(1), 0).r), n4 = vec4(1.0); float w0 = texelFetch(tDepth, px, 0).r, n0 = 1.5, nn = 1.0; w4 = (far(w4) - pd) / max(dot(rd, -D), 0.05); w0 = (far(vec4(w0)).x - pd) / max(dot(rd, -D), 0.05); wall = max(w0, max(max(w4.x, w4.y), max(w4.z, w4.w)));
  #endif
  if (!slab(ro, rd, s0, s1)) discard; if (uPersp > 0.5) s0 = max(s0, 0.15 - length(vW - uCamPos)); s1 = min(s1, wall); if (s1 <= s0) discard;
  vec3 C = vec3(0.0), fl = vec3(0.0); float T = 1.0, al = 0.0, fr = 1.0, s = s0, foot = vA.w, top = vB.z, ds = clamp(top * 0.055, 0.05, STEP) * (1.0 + 2.4 * (1.0 - smoothstep(0.2, 1.5, vB.w))), sm = max(0.045, ds * 0.27) + (uPersp > 0.5 ? 0.0 : 0.4 / uPxM), dl = -1.0, low = 1.0 - smoothstep(0.26, 0.46, abs(rd.y)), sl = s0, sh = 1.0, sq = -1e9, sz = -1e9, s2 = 1e9, t = 0.0, lam = 0.5, am, de, sw; bool in_ = false, first = true;
  for (int i = 0; i < STEPS; i++) {
    if (s >= s1 || T < 0.06) break; float go = sm * (1.0 + float(i * i) * 0.0014); vec3 p = ro + rd * s; float f = hull(p, am, de); if (f < -am) { sl = s; s = s < s1 - 0.05 ? min(s + clamp(-(f + am) * 0.7, max(ds * 0.8, go), 0.8), s1 - 0.03) : s1; dl = -am; in_ = false; continue; } // out of reach of the highest billow
    vec3 b = bent(p); float n = full(b, f, am, sw), up = (p.y - foot) / top, d = f + am * (n * 2.0 - 1.1) - torn(sw, up, low);
    if (d <= 0.0) { sl = s; s = s < s1 - 0.05 ? min(s + clamp(-d * 0.5, go, max(ds * 1.5, go)), s1 - 0.03) : s1; dl = d; in_ = false; continue; }
    if (!in_) { in_ = true; sq = sz = -1e9; float lo = sl, hi = s; for (int k = 0; k < 4; k++) { if (k > 1 && d < 0.07) break; float h = mix(lo, hi, clamp(dl / (dl - d) + 0.12, 0.2, 0.85)), A, E, W; vec3 q = ro + rd * h; float g = hull(q, A, E); if (g < -A) { lo = h; dl = -A; continue; } float N = full(bent(q), g, A, W), m = g + A * (N * 2.0 - 1.1) - torn(W, (q.y - foot) / top, low); if (m > 0.0) { hi = h; d = m; f = g; am = A; de = E; n = N; sw = W; p = q; } else { lo = h; dl = m; } } s = hi; } // where exactly was the surface crossed
    float hg = clamp((p.y - foot) / (top * 0.72), 0.0, 1.0), form = smoothstep(0.30, 0.75, de) * smoothstep(0.0, 0.25, hg) * smoothstep(0.22, 0.52, sw + de * 0.18 + (vE.z - 1.0) * 0.2) * (1.0 - 0.9 * low * smoothstep(0.15, 0.7, up)), crisp = form * mix(0.25, 1.0, lam), veil = smoothstep(0.80, 0.35, de), rho = vB.w * vE.z * de * de * (1.0 - 0.45 * veil) * mix(0.35, 1.0, smoothstep(0.0, 0.9, (p.y - foot) * vE.z)) * clamp(d * vE.z / mix(1.25 + 1.3 * veil, 0.11 * vE.z, crisp), 0.0, 1.0) , st = min(max(mix(sm, ds, clamp(d * 3.0, 0.0, 1.0)), min(go, ds)) * (T < 0.35 ? 1.7 : 1.0) * (2.4 - 1.4 * de), max(s1 - s, 0.01)), a = 1.0 - exp(-rho * st);
    if (a > 0.002) {
      // sun: the shade of the whole bank comes from the map, only the billows close by are looked at. lam: does this side of the billow look towards the light
      float cut = low > 0.0 ? torn(sw, (p.y - foot) / top, low) : 0.0, fd = f - cut; // what was torn off the top throws no shade on what is left of it
      if (T * a > 0.06 || s > sq) { sq = s + 0.5;
        vec3 q = p + uSunDir * 0.24 / vE.z; float u = fd - 0.072 / vE.z + am * (heads(bent(q), vC.w + 0.5) * 2.0 - 1.1), k = vB.w * vE.z; lam = 0.5 + 0.5 * clamp((d - u) * vE.z / 0.55, -1.0, 1.0); t = 0.22 * clamp(u * vE.z / 0.30, 0.0, 1.0);
        #if FINE > 0
        if (T > 0.45) { q = p + uSunDir * 0.50 / vE.z; u = fd - 0.15 / vE.z + am * (heads(bent(q), vC.w + 0.7) * 2.0 - 1.1); t += 0.36 * clamp(u * vE.z / 0.30, 0.0, 1.0); } else t *= 2.2;
        #endif
        vec2 g = shade(vec3(lean(p), 0.0).xzy); float in2 = max(g.x + 0.2 - (p.y - foot) - cut, 0.0); t = t * vB.w * de * de + k * de * de * in2 * in2 / (in2 + 0.8) * SHADE; /* the shade begins softly */ if (s - sz > 0.6) { sz = s; sh = lit(p, p.y - foot - g.y); }
      }
      if (first) { first = false; s2 = s;
        #ifdef SOFT
        n4 = step(vec4(s), w4); n0 = 1.5 * step(s, w0); nn = 1.0 / max(n0 + dot(n4, vec4(1.0)), 1.0);
        #endif
        for (int j = 0; j < uFxN; j++) { vec3 e = uFxP[j].xyz - p; float r2 = dot(e, e) * uFxP[j].w; if (r2 < 1.0) fl += uFxC[j] * mix(vec3(1.0), vec3(0.80, 0.56, 0.36), uEve) /* EMBER in shader.js */ * (1.0 - r2) * (1.0 - r2) / (1.0 + 14.0 * r2); } }
      float lm = mix(0.75, lam, form * 0.4 + 0.3), ao = exp(-1.15 * max(fd + am * 0.55, 0.0) / am), sun = (0.88 * exp(-t * 0.50) + 0.05 * exp(-t * 0.12)) * mix(0.18, 1.0, lm) * mix(0.60, 1.0, ao); // ao: how deep in a fold
      vec3 light = vSn * (sun * sh * 0.92) + vSk * (mix(0.45, 1.0, ao) * mix(0.44, 0.70, hg)) + uGndCol * (0.10 * (1.0 - hg) * ao) + fl * 0.55;
      #ifdef SOFT
      fr = (n0 * clamp((w0 - s) * 2.0 + 0.04, 0.0, 1.0) + dot(n4, clamp((w4 - s) * 2.0 + 0.04, 0.0, 1.0))) * nn; // it ends softly at the ground and at walls
      #endif
      C += T * a * fr * light; al += T * a * fr; T *= 1.0 - a;
    }
    s += st; dl = d; sl = s;
  }
  if (al < 0.004) discard; if (T < 0.06) { C /= 1.0 - T; al /= 1.0 - T; } o = vec4(C * vC.rgb, al); if (uBigN > 0) { float s = 0.5 / vA.z; o *= behind(uPersp > 0.5 ? vec3(vA.x + s, vA.w + vB.z * 0.5, vA.y + s) : vW, -rd); } if (uHeat > 0.5) o = warmFx(o);
  float z = pd + min(s2, s) * dot(rd, -D); gl_FragDepth = clamp(uPersp > 0.5 ? uNF.y * (z - uNF.x) / (z * (uNF.y - uNF.x)) : (z - uNF.x) / (uNF.y - uNF.x), 0.0, 1.0);
}`;
// seen from the sun: optical depth, the same times its distance, where the smoke begins (as SHADOW_FRAG in shader.js)
const SVERT = COMMON + /* glsl */`
in vec4 iA, iB, iC, iD, iE; flat out vec4 vA, vB, vC; flat out vec3 vE; out vec3 vW; out float vZ;
void main(){ vec3 L = uSunDir, R = normalize(cross(vec3(0.0, 1.0, 0.0), L)), U = cross(L, R); vA = iA; vB = iB; vC = iC; vE = iE.xyz; float s = 0.5 / iA.z; vW = vec3(iA.x + s, iA.w + iB.z * 0.5, iA.y + s) + R * (position.x * 2.0 - 1.0) * s * 1.42 + U * (position.y * 2.0 - 1.0) * (s * 1.42 * L.y + iB.z * 0.6); vec4 v = viewMatrix * vec4(vW, 1.0); vZ = -v.z; gl_Position = projectionMatrix * v; }`;
const SFRAG = BODY + /* glsl */`
in float vZ;
void main(){
  float s0, s1; if (!slab(vW, -uSunDir, s0, s1)) discard; float s = s0, h = 0.7 / vE.z, t = 0.0, m = 0.0, z0 = 0.0, am, de; for (int i = 0; i < 26; i++) { if (s > s1) break; vec3 p = vW - uSunDir * s; float f = hull(p, am, de); if (f < -am) { s += clamp(-(f + am) * 0.8, h, 1.1); continue; } float a = vB.w * vE.z * de * de * clamp((f + am * (heads(bent(p), 2.0) * 2.0 - 1.1)) * vE.z / 0.5, 0.0, 1.0) * h; if (t <= 0.0 && a > 0.0) z0 = s; t += a; m += a * s; s += h; }
  if (t < 0.03) discard; m /= t; t = min(t, 2.6); float b = (vZ - 1000.0) / 256.0; o = vec4(t, t * (b + m / 256.0), 0.0, b + z0 / 256.0);
}`;

// The bank: low domes in a row, [with the wind, across it, half width] in shares of R, height in shares of H, how thick, and how much later than the first one it begins (s). All keep in touch while they swell.
// First the core over the canister, then the high middle, the low front that creeps ahead, the thin tail against the wind
const PLAN = [[-.10, .0, .37, .78, 1, 0], [.27, .14, .39, 1, 1, .12], [.24, -.25, .37, .70, 1, .2], [-.42, .10, .33, .58, .95, .3], [.62, -.05, .38, .80, 1, .3], [-.72, -.08, .28, .40, .8, .5], [.94, .17, .32, .50, .85, .5], [.58, .42, .30, .46, .85, .45], [.92, -.27, .29, .36, .75, .6], [-.12, -.46, .29, .36, .8, .45], [-.02, .48, .28, .42, .8, .4], [1.24, .0, .27, .26, .6, .8], [-.98, .03, .21, .22, .5, .7]];

const F1 = new Float32Array(1), U1 = new Uint32Array(F1.buffer), half = v => { F1[0] = v; const x = U1[0], s = x >>> 16 & 0x8000, e = (x >>> 23 & 255) - 112; return e <= 0 ? s : s | e << 10 | x >>> 13 & 1023; }, THIN = half(.14);

export class Clouds {
  constructor(fx) {
    this.f = fx; this.L = []; this.kept = []; this.groups = []; this.was = null; this.time = this.wasT = this.drawn = 0; this.flow = new THREE.Vector3(); this.kx = this.kz = 0; const G = fx.g, g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const b = this.buf = new THREE.InstancedInterleavedBuffer(new Float32Array(HEAPS * 20), 20); b.setUsage(THREE.DynamicDrawUsage);['iA', 'iB', 'iC', 'iD', 'iE'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(b, 4, i * 4))); g.instanceCount = 0;
    this.T = new Float32Array(N * N); this.D = new Float32Array(N * N); this.G = new Float32Array(81); const t = this.tex = new THREE.DataTexture(new Uint16Array(TEX * TEX * 4), TEX, TEX, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; const ts = this.texS = new THREE.DataTexture(new Uint16Array(TEX * TEX * 2), TEX, TEX, THREE.RGFormat, THREE.HalfFloatType); ts.minFilter = ts.magFilter = THREE.LinearFilter; ts.needsUpdate = true; this.E = new Float32Array(N * N); for (const k of ['P', 'Q', 'U', 'V', 'W']) this[k] = new Float32Array(N * N);
    const u = this.un = { ...G.U, uLay: { value: t }, uHeads: { value: null }, uShade: { value: this.texS }, uBankSun: { value: (this.lit = new THREE.WebGLRenderTarget(TEX * 2, TEX, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false })).texture }, uFlow: { value: this.flow }, tDepth: G.post.S.tDepth, uNF: fx.shared.uNF, uEve: fx.shared.uEve, uBig: fx.shared.uBig, uBigN: fx.shared.uBigN }; fx.shared.uLay.value = t; fx.shared.uHp.value = this.hp = Array.from({ length: HEAPS * 2 }, () => new THREE.Vector4());
    const mat = (v, f) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: v, fragmentShader: f, uniforms: u, defines: { STEPS: 84, STEP: '0.22', LEAN: '0.17', SHADE: '1.8', FINE: 2, BELOW: '3.0', SOFT: 1 }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation });
    const a = this.mat = mat(VERT, FRAG); a.blendSrc = THREE.OneFactor; a.blendDst = THREE.OneMinusSrcAlphaFactor; a.blendSrcAlpha = THREE.ZeroFactor; a.blendDstAlpha = THREE.OneFactor; a.premultipliedAlpha = true;
    const s = this.smat = mat(SVERT, SFRAG); s.depthTest = false; s.blendSrc = s.blendDst = THREE.OneFactor; s.blendEquationAlpha = THREE.MinEquation; s.blendSrcAlpha = s.blendDstAlpha = THREE.OneFactor;
    this.mesh = new THREE.Mesh(g, a); this.mesh.frustumCulled = false; this.mesh.renderOrder = -5; this.mesh.visible = false; G.fxScene.add(this.mesh); this.sm = new THREE.Mesh(g, s); this.sm.frustumCulled = false; this.sm.layers.set(1); this.sm.visible = false; this.n = 0; this.defs(true);
    const p = mat(PVERT, PFRAG); p.uniforms = { ...u }; delete p.uniforms.uBankSun; p.transparent = p.depthTest = false; p.blending = THREE.NoBlending; this.lm = new THREE.Mesh(g, p); this.lm.frustumCulled = false; this.lm.layers.set(2); this.lm.visible = false; this.eye = new THREE.OrthographicCamera(); this.eye.layers.set(2); // stands in the scene of the smoke shadow, but only this camera sees it
  }
  add({ x, y, z, R = 5, H = 3.2, T = 22, c = [.86, .85, .84], fast = 1, dens = 4.4, wide = 1, jet = 1, warm = 0 }) {
    const f = this.f, w = f.g.U.uWind.value, a = Math.atan2(w.y, w.x) + f.rr(-.22, .22), side = f.r() < .5 ? -1 : 1, q = { x, y, z, R, H, T, t: 0, c, fast, dens, thick: dens, warm, jet: jet && a + side * f.rr(.35, .8), wx: Math.cos(a), wz: Math.sin(a), dx: 0, dz: 0, L: PLAN.map(p => [p[0] * (wide > 1 ? .8 : 1) + f.rr(-.07, .07), (p[1] * side + f.rr(-.07, .07)) * wide, p[2] * f.rr(.9, 1.14), p[3] * f.rr(.70, 1.25), p[4], p[5] * f.rr(.7, 1.3), warm ? 0 : p[3] > .75 ? f.rr(.15, .75) * (jet ? 1 : .4) : f.rr(-.1, .35) * (jet ? 1 : .4)]), end() { this.T = Math.min(this.T, this.t / .6); } }; this.L.push(q); return q;
  }
  // the block of billows takes a moment: made while the game loads
  ready() { this.un.uHeads.value ||= billows(); }
  clear() { this.L.length = this.kept.length = 0; this.was = null; }
  update(dt) {
    this.time += dt; const w = this.f.g.U.uWind.value; this.flow.x += w.x * .22 * dt; this.flow.z += w.y * .22 * dt; this.flow.y += .20 * dt; if (!this.L.length) return; let m = 0; // from two thirds of its life on the canister is empty and the wind takes the bank along
    for (const q of this.L) { q.t += dt; if (q.warm) q.dens = q.thick * Math.exp(-3.8 * ss(.26, .86, q.t / q.T)); /* dust does not stay like smoke from a canister, it gets thinner from the start */ const k = ss(.60, .95, q.t / q.T) * dt * .7; q.dx += w.x * k; q.dz += w.y * k; if (q.t < q.T + 2.5) this.L[m++] = q; } this.L.length = m;
  }
  // one of the domes of a cloud as it is now: [x, z, half width, height, how thick], or null
  dome(q, i) {
    const t = q.t * q.fast - .3, p = q.L[i], a = t - p[5]; if (t <= 0 || a <= 0) return null; const left = q.T - q.t, late = ss(9, 0, left), k = 1 - Math.exp(-Math.pow(a / 1.5, 1.15)), g = (1 - Math.exp(-Math.pow(t / 1.5, 1.15))) * (1 + .10 * clamp((q.t - 3) / 12, 0, 1)) * q.R, u = q.wx * p[0] - q.wz * p[1], v = q.wz * p[0] + q.wx * p[1];
    // it thins out from the side the wind comes from, over six seconds: the tail first, the front last. (The simulation lets men see through from five seconds before the end on)
    const lo = .2 - (p[0] < 0 ? 1.6 : .35) * p[0], de = p[4] * ss(lo - .6, lo + 9, left) * ss(0, .5, a) ; return de < .02 ? null : [q.x + q.dx + u * g, q.z + q.dz + v * g, Math.max(.12, p[2] * q.R * k * (1 + .30 * late)), p[3] * q.H * Math.pow(k, 1.25) * (1 - .35 * late) * (1 + p[6] * Math.exp(-(((a - 1.9) / 1.5) ** 2))), de];
  }
  // The map of one heap. Returns [corner x, z, 1 / side, foot, tile u, v, height, how dense]
  draw(H, tile) {
    const f = this.f, T = this.T, D = this.D; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const B = [], few = H.length > 9 ? 6 : H.length > 4 ? 9 : 13;
    for (const q of H) {
      if (q.jet && q.t < 6) { const far = 2.3 * (1 - Math.exp(-q.t * 3.6)), de = 1 - ss(3, 6, q.t); for (let i = 0; i < 6; i++) { const e = [.12, .34, .66, 1.08, 1.6, 2.2][i], a = ss(e * .75, e * 1.05 + .1, far); if (a <= 0) continue; const b = q.jet + .16 * e * Math.sin(q.t * 2.1 + e), x = q.x + Math.cos(b) * e, z = q.z + Math.sin(b) * e, r = (.13 + .24 * e) * (.5 + .5 * a), m = r * 1.45 + .6; B.push([x, z, r, (.16 + .26 * e - .07 * e * e) * a, de * (1 - .55 * ss(.6, 2.3, e))]); x0 = Math.min(x0, x - m); x1 = Math.max(x1, x + m); z0 = Math.min(z0, z - m); z1 = Math.max(z1, z + m); } }
      for (let i = 0; i < few; i++) { const b = this.dome(q, i); if (!b) continue; const [x, z, r] = b, m = r * 1.45 + .8; B.push(b); x0 = Math.min(x0, x - m); x1 = Math.max(x1, x + m); z0 = Math.min(z0, z - m); z1 = Math.max(z1, z + m); }
    }
    if (!B.length) return null; const S = Math.max(x1 - x0, z1 - z0) + 1.4, c = S / N; x0 = (x0 + x1 - S) / 2; z0 = (z0 + z1 - S) / 2; T.fill(-6); D.fill(0);
    const P = this.P, Q = this.Q, U = this.U, V = this.V, fx = this.flow.x, fz = this.flow.z, half2 = .5 / c; for (let i = 0; i < N; i++) { const X = x0 + (i + .5) * c - fx; at(WA, i * 6, X * 3.1); at(WA, i * 6 + 3, X * 8.3 + 17); }
    for (let j = 0, o = 0; j < N; j++) {
      const Z = z0 + (j + .5) * c - fz; at(WB, 0, Z * 3.1); at(WB, 3, Z * 8.3 + 5); const v = WB[2], B = WB[0] * 64, E = WB[1] * 64, v2 = WB[5], B2 = WB[3] * 64, E2 = WB[4] * 64;
      for (let n = 0; n < N * 6; n += 6, o++) { const a = WA[n], b = WA[n + 1], u = WA[n + 2], a2 = WA[n + 3], b2 = WA[n + 4], u2 = WA[n + 5], q = (waves[B2 + a2] * (1 - u2) + waves[B2 + b2] * u2) * (1 - v2) + (waves[E2 + a2] * (1 - u2) + waves[E2 + b2] * u2) * v2; Q[o] = q; P[o] = ((waves[B + a] * (1 - u) + waves[B + b] * u) * (1 - v) + (waves[E + a] * (1 - u) + waves[E + b] * u) * v) * .6 + q * .4; }
    }
    for (let j = 0, o = 0; j < N; j++) { const dn = j < N - 1 ? N : 0, up = j ? N : 0; for (let i = 0; i < N; i++, o++) { U[o] = clamp((Q[o + dn] - Q[o - up]) * half2, -1.2, 1.2); V[o] = clamp((Q[i ? o - 1 : o] - Q[i < N - 1 ? o + 1 : o]) * half2, -1.2, 1.2); } } // a whirl without wells: it tears the outline of every dome
    for (const [x, z, r, h, de] of B) { // thick in the middle, a thin veil on the ground all around
      const tw = Math.min(.62, .30 * r) / r, R = r * (1.42 + tw * 1.2), i0 = Math.max(0, (x - R - x0) / c | 0), i1 = Math.min(N - 1, (x + R - x0) / c | 0), j0 = Math.max(0, (z - R - z0) / c | 0), j1 = Math.min(N - 1, (z + R - z0) / c | 0), kk = Math.min(.5, h * .3), soft = kk > .01, k4 = 4 * kk; for (let i = i0; i <= i1; i++) DX[i] = (x0 + (i + .5) * c - x) / r;
      for (let j = j0; j <= j1; j++) { const z1 = (z0 + (j + .5) * c - z) / r; for (let i = i0, o = j * N + i0; i <= i1; i++, o++) { const dx = DX[i] + U[o] * tw, dz = z1 + V[o] * tw, q2 = dx * dx + dz * dz; if (q2 > 2.02) continue; const q = Math.sqrt(q2); if (q > 1.42) continue; const t = q < .985 ? h * Math.sqrt(1 - q * q) : h * .17 * Math.sqrt((1.42 - q) / .435) - .15 * (q - .985), s = (q - .62) / WIDE, e = s <= 0 ? de : s >= 1 ? 0 : de * (1 - s * s * (3 - 2 * s)), g = T[o], a = g - t, w = kk - (a < 0 ? -a : a), m = g > t ? g : t, d = D[o]; T[o] = soft && w > 0 ? m + w * w / k4 : m; D[o] = d + e - d * e * .9; } }
    }
    this.fray(c);
    const G = this.G; let foot = 1e9; for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) { const y = G[j * 9 + i] = f.ground(x0 + S * i / 8, z0 + S * j / 8); if (y < foot) foot = y; }
    const A = this.tex.image.data, S2 = this.texS.image.data, E = this.E, bx = tile % ROW * N, bz = (tile / ROW | 0) * N, c2 = 2 * c; let top = 0;
    for (let j = 0; j < N; j++) {
      const gj = Math.min(7, j / N * 8 | 0) * 9, b = WG[j]; for (let i = 0, o = j * N, k = ((bz + j) * TEX + bx) * 4; i < N; i++, o++, k += 4) {
        let t = T[o]; const gi = gj + (i >> 3), a = WG[i], y = (G[gi] * (1 - a) + G[gi + 1] * a) * (1 - b) + (G[gi + 9] * (1 - a) + G[gi + 10] * a) * b - foot, l = i ? T[o - 1] : t, r = i < N - 1 ? T[o + 1] : t, u = j ? T[o - N] : t, d = j < N - 1 ? T[o + N] : t; S2[(k >> 1) + 1] = half(y);
        if (t === -6 && l === -6 && r === -6 && u === -6 && d === -6) { E[o] = t + y + .14 * .4; A[k] = half(t + y); A[k + 1] = 15360; A[k + 2] = 0; A[k + 3] = THIN; continue; } // nothing there: straight up, no smoke, the thinnest skin
        if (t > 0) t *= .55 + .85 * P[o]; const gx = clamp((r - l) / c2, -4, 4), gz = clamp((d - u) / c2, -4, 4), am = clamp(.14 + .54 * t, .14, 1.2); if (t > 0 && t + y + am > top) top = t + y + am;
        E[o] = t + y + am * .4; A[k] = half(t + y); A[k + 1] = half(1 / Math.sqrt(1 + gx * gx + gz * gz)); A[k + 2] = half(Math.min(1, D[o])); A[k + 3] = half(am);
      }
    }
    this.sun(c, bx, bz, 1.2 / clamp(2.9 / top, 1, 2.8)); this.tex.needsUpdate = this.texS.needsUpdate = true; return [x0, z0, 1 / S, foot, tile % ROW, tile / ROW | 0, top, H[0].dens];
  }
  // On the side away from the sun the bank frays into a veil: the last metres before its edge are thinner. Swept across the map towards the sun; W: how much smoke lies between a point and that edge (m)
  fray(c) {
    const L = this.f.g.U.uSunDir.value, h = Math.hypot(L.x, L.z) || 1e-4, X = Math.abs(L.x) >= Math.abs(L.z), a = (X ? L.x : L.z) / h, b = (X ? L.z : L.x) / Math.abs(X ? L.x : L.z), st = a > 0 ? 1 : -1, len = c * Math.hypot(1, b), T = this.T, D = this.D, W = this.W, p = X ? N : 1, l = X ? 1 : N /* from one point to its neighbour across the light, with the light */; W.fill(0); share(-b, p);
    for (let n = 1, i = a > 0 ? 1 : N - 2; n < N; n++, i += st) { const from = (i - st) * l; for (let j = 0, o = i * l; j < N; j++, o += p) { if (T[o] <= .1) continue; const k = from + SK[j], w = SW[j]; W[o] = W[k] * (1 - w) + W[k + p] * w + len; const s = W[o] / 2.4; if (s < 1) D[o] *= .22 + .78 * (s * s * (3 - 2 * s)); } }
  }
  // How high the shade of the bank reaches at every point: swept across the map away from the sun. What stands closer than about a metre does not count, the shader looks at those billows itself
  sun(c, bx, bz, near) {
    const L = this.f.g.U.uSunDir.value, h = Math.hypot(L.x, L.z) || 1e-4, X = Math.abs(L.x) >= Math.abs(L.z), a = (X ? L.x : L.z) / h, b = (X ? L.z : L.x) / Math.abs(X ? L.x : L.z), st = a > 0 ? 1 : -1, len = c * Math.hypot(1, b), drop = len * L.y / h, E = this.E, A = this.texS.image.data, m = Math.max(1, Math.round(near / len)), p = X ? N : 1, l = X ? 1 : N; // E: height of the top, then the higher one of top and shade
    share(b, p); for (let n = 1, i = (a > 0 ? N - 1 : 0) - st; n < N; n++, i -= st) { const from = (i + st) * l; for (let j = 0, o = i * l; j < N; j++, o += p) { const k = from + SK[j], w = SW[j], v = E[k] * (1 - w) + E[k + p] * w - drop; if (v > E[o]) E[o] = v; } }
    const Q = this.Q, V = this.V, r = Math.max(1, Math.min(4, Math.round(.45 / c))), k = 1 / (2 * r + 1), md = m * drop; share(b * m, p); for (let i = 0; i < N; i++) { const g = i + st * m, from = g * l, off = g < 0 || g >= N; for (let j = 0, o = i * l; j < N; j++, o += p) { if (off) { Q[o] = -1; continue; } const n = from + SK[j], w = SW[j], v = E[n] * (1 - w) + E[n + p] * w - md; Q[o] = v > -1 ? v : -1; } } // then it is smoothed over about a metre: light finds its way around a head of smoke, no part of it is cut out by an edge
    for (let j = 0; j < N; j++) { let s = 0; for (let i = -r; i <= r; i++) s += Q[j * N + clamp(i, 0, N - 1)]; for (let i = 0; i < N; i++) { V[j * N + i] = s * k; s += Q[j * N + Math.min(N - 1, i + r + 1)] - Q[j * N + Math.max(0, i - r)]; } }
    for (let i = 0; i < N; i++) { let s = 0; for (let j = -r; j <= r; j++) s += V[clamp(j, 0, N - 1) * N + i]; for (let j = 0; j < N; j++) { A[((bz + j) * TEX + bx + i) * 2] = half(s * k); s += V[Math.min(N - 1, j + r + 1) * N + i] - V[Math.max(0, j - r) * N + i]; } }
  }
  // How fast the edge of a cloud moves at most, in metres a second, without what the wind carries all of it along: it pours out, creeps over the ground, waves go through it, at the end it sinks and spreads
  speed(q, wind) { const t = Math.max(0, q.t * q.fast - .3), left = q.T - q.t; return q.R * (.9 * q.fast * Math.exp(-t / 1.7) + .012) + (q.jet && q.t < 6 ? 8.3 * Math.exp(-3.6 * q.t) + .3 : 0) + wind * .1 + (left < 9 ? .05 * q.R : 0); }
  // Which clouds touch: looked up again when one has come, gone or left the picture, and four times a second because they drift
  heaps(near) {
    const L = this.was; let same = L && near.length === L.length && this.time - this.wasT < .25 && this.time >= this.wasT; for (let i = 0; same && i < near.length; i++) same = near[i] === L[i]; if (same) return this.groups; this.was = near; this.wasT = this.time;
    const root = near.map((_, i) => i), top = i => { while (root[i] !== i) i = root[i]; return i; }; for (let i = 0; i < near.length; i++) for (let j = 0; j < i; j++) { const a = near[i], b = near[j], dx = a.x + a.dx - b.x - b.dx, dz = a.z + a.dz - b.z - b.dz, r = (a.R + b.R) * 1.25; if (dx * dx + dz * dz < r * r && a.c === b.c) root[top(i)] = top(j); }
    const M = new Map(); near.forEach((q, i) => { const r = top(i); (M.get(r) || M.set(r, []).get(r)).push(q); }); let G = [...M.values()]; if (G.length > HEAPS) { const c = this.f.g.fpv?.position || this.f.g.view, d = H => (H[0].x - c.x) ** 2 + (H[0].z - c.z) ** 2; G = G.sort((a, b) => d(a) - d(b)).slice(0, HEAPS); } /* more than there is room for: those in the middle of the picture count */ const free = new Set(Array.from({ length: HEAPS }, (_, i) => i)); for (const H of G) { const k = H[0].tile; H.tile = -1; if (free.has(k)) { H.tile = k; free.delete(k); } } for (const H of G) if (H.tile < 0) { H.tile = free.values().next().value; free.delete(H.tile); } for (const H of G) for (const q of H) q.tile = H.tile; // a heap keeps its place in the texture
    return this.groups = G;
  }
  // The map of a heap as it is now. In every picture only as long as it moves quickly on the screen: it is drawn again when its edge could have gone half a pixel, or after a tenth of a second (from far away later). What the wind carries along moves as a whole until then
  map(H) {
    const K = this.kept[H.tile], w = this.f.g.U.uWind.value, px = this.f.pxm, dt = K ? this.time - K.t : 0; let same = !!K && !!K.m && dt >= 0 && K.H.length === H.length; for (let i = 0; same && i < H.length; i++) same = K.H[i] === H[i];
    if (same) { if (dt > K.dt) { let v = 0; const wind = Math.sqrt(w.x * w.x + w.y * w.y); for (const q of H) v = Math.max(v, this.speed(q, wind)); K.way += v * px * (dt - K.dt); K.dt = dt; } let sx = 0, sz = 0, off = 0; for (let i = 0; i < H.length; i++) { sx += H[i].dx - K.d[i * 2]; sz += H[i].dz - K.d[i * 2 + 1]; } sx /= H.length; sz /= H.length; for (let i = 0; i < H.length; i++) off = Math.max(off, Math.abs(H[i].dx - K.d[i * 2] - sx) + Math.abs(H[i].dz - K.d[i * 2 + 1] - sz)); if (K.way + off * px < .5 && dt < clamp(.5 / px, .1, .4)) { const m = K.m; m[0] = K.x + sx; m[1] = K.z + sz; m[7] = H[0].dens; return m; } }
    const m = this.draw(H, H.tile); this.kept[H.tile] = { H: H.slice(), d: H.flatMap(q => [q.dx, q.dz]), m, x: m ? m[0] : 0, z: m ? m[1] : 0, t: this.time, dt: 0, way: 0 }; if (m) this.drawn++; return m;
  }
  // One map and one rectangle for every heap of clouds that touch. Called before the picture is drawn
  prepare() {
    const f = this.f, U = f.shared, near = this.L.length ? this.L.filter(q => f.near(q.x, q.z, q.R * 2.5)) : [], O = [];
    if (near.length) {
      this.ready(); const [rx, ry, rz, ux, uy, uz, dx, dy, dz, ex, ey, ez] = f.basis(), persp = !!f.g.fpv;
      for (const H of this.heaps(near)) {
        const m = this.map(H); if (!m) continue; const s = .5 / m[2], cx = m[0] + s, cy = m[3] + m[6] * .5, cz = m[1] + s, k = persp ? 1.5 : 1, a = s * (Math.abs(rx) + Math.abs(rz)) * k, b = (s * (Math.abs(ux) + Math.abs(uz)) + m[6] * .5 * Math.abs(uy) + .3) * k, inside = persp && Math.abs(cx - ex) < s + 2 && Math.abs(cz - ez) < s + 2;
        O.push({ m, D: inside ? 1e9 : (cx - ex) * dx + (cy - ey) * dy + (cz - ez) * dz, r: inside ? [1, 0, -1, 0] : [-a, -b, a, b], c: H[0].c, e: [H[0].x, H[0].z, clamp(2.9 / m[6], 1, 2.8), H[0].warm] });
      }
    }
    O.forEach((o, i) => { this.hp[i * 2].set(o.m[0], o.m[1], o.m[2], o.m[3]); this.hp[i * 2 + 1].set(o.m[4], o.m[5], o.m[6], o.m[7]); }); O.sort((a, b) => a.D - b.D); const A = this.buf.array; let m = 0; for (const o of O) { A.set(o.m, m * 20); A.set([...o.c, Math.log2(7.55 / f.pxm * o.e[2]), ...o.r, ...o.e], m * 20 + 8); m++; }
    this.geo.instanceCount = m; this.mesh.visible = this.sm.visible = this.lm.visible = m > 0; U.uHpN.value = this.n = m; if (m) this.buf.needsUpdate = true; this.defs(); return m;
  }
  // the table of sunlight, once per picture. ss: the scene of the smoke shadow
  light(r, ss) { r.setRenderTarget(this.lit); r.render(ss, this.eye); }
  // coarser steps on slower machines. Without multisampling the depth of the picture cannot be read: the smoke is then only cut where it stands behind things
  defs(first) {
    const d = this.mat.defines, fine = this.f.q.fine, soft = this.f.g.q.msaa > 0; if (d.FINE === fine && !!d.SOFT === soft) return; d.FINE = fine; d.STEPS = [44, 58, 84][fine]; d.STEP = ['0.36', '0.28', '0.22'][fine]; d.LEAN = ['0.09', '0.11', '0.17'][fine]; d.BELOW = soft ? '3.0' : '0.1'; if (soft) d.SOFT = 1; else delete d.SOFT; this.mat.needsUpdate = true; if (!first) this.f.g.renderer.compile(this.mesh, this.f.g.activeCamera); // now, not at the next grenade
  }
}
