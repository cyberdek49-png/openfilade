// Ground: height mesh in chunks, material blending by surface id, roads with ruts, trench cut-outs, scorch marks, snow, water.
import * as THREE from 'three';
import { G, GROUND } from '../art/mats.js';
import { S, SURF } from '../sim/surf.js';
import { TINT, ROAD } from './palette.js';
import { albedoFor } from './colour.js';
import { rects } from './halls.js';
import { roadPicture } from './roads.js';
import { Cliffs, scree } from './cliffs.js';
import { SWARD, LUMPS, STRAW, moisture } from '../art/nature/moist.js';

// Per theme: surface id -> [layer A, layer B, share of B (0..1), repeat of A in m, tint rgb]
const L = (a, b, k, m = 9, t = [1, 1, 1]) => [G[a], G[b], k, m, ...t];
const THEME = {
  autumn: { meadow: L('grass_autumn', 'grass_green', .40), lawn: L('grass_green', 'grass_autumn', .35, 8), dry: L('grass_dry', 'grass_autumn', .35), forest: L('forest_floor', 'grass_autumn', .30, 7), furrow: L('field_furrow', 'field_furrow', 0, 8), crop: L('field_crop', 'field_crop', 0, 8), dirt: L('dirt', 'grass_dry', .22, 6), mud: L('mud', 'dirt', .4, 6), gravel: L('gravel', 'dirt', .25, 5), asphalt: L('asphalt', 'asphalt', 0, 6), concrete: L('concrete_slab', 'gravel', .12, 6), sand: L('sand', 'dirt', .2), rock: L('rock', 'dirt', .3, 8), bed: L('mud', 'gravel', .35, 6), wheat: L('field_crop', 'grass_dry', .4, 8), yard: L('dirt', 'gravel', .4, 6),
    track: G.dirt, rut: G.mud, road: G.gravel, tar: G.asphalt, earth: G.soil, earthDark: G.mud, shoulder: G.grass_dry },
  winter: { meadow: L('snow', 'snow_patchy', .22, 9), lawn: L('snow', 'snow_patchy', .30, 9), dry: L('snow_patchy', 'snow', .60, 9), forest: L('snow', 'snow_patchy', .36, 8), furrow: L('snow_furrow', 'snow', .46, 8), crop: L('snow_furrow', 'snow', .52, 8), dirt: L('snow_trampled', 'snow', .42, 6), mud: L('snow_trampled', 'mud', .45, 6), gravel: L('snow_trampled', 'gravel', .24, 6), asphalt: L('asphalt', 'snow_trampled', .45, 6), concrete: L('snow_trampled', 'concrete_slab', .45, 6), sand: L('snow', 'snow', 0), rock: L('rock', 'snow', .5, 8), bed: L('gravel', 'mud', .4, 6), wheat: L('snow_furrow', 'snow_patchy', .44, 8), yard: L('snow_trampled', 'snow', .46, 6),
    track: G.snow, rut: G.snow, road: G.snow_trampled, tar: G.asphalt, earth: G.soil, earthDark: G.mud, shoulder: G.snow },
  desert: { meadow: L('sand', 'grass_dry', .3), lawn: L('grass_green', 'sand', .35, 8), dry: L('sand', 'grass_dry', .42), forest: L('sand', 'grass_dry', .3), furrow: L('field_furrow', 'sand', .44, 8), crop: L('field_crop', 'grass_green', .56, 8), dirt: L('dirt', 'sand', .5, 6, [1.12, 1.02, .9]), mud: L('mud', 'sand', .4, 6), gravel: L('gravel', 'sand', .4, 5), asphalt: L('asphalt', 'sand', .25, 6), concrete: L('concrete_slab', 'sand', .3, 6), sand: L('sand', 'sand_ripple', .42, 9), rock: L('rock', 'sand', .42, 8, [1.1, .98, .84]), bed: L('sand', 'gravel', .4, 6), wheat: L('field_crop', 'grass_green', .3, 8), yard: L('dirt', 'sand', .45, 6, [1.15, 1.05, .92]),
    track: G.sand, rut: G.dirt, road: G.gravel, tar: G.asphalt, earth: G.soil, earthDark: G.mud, shoulder: G.sand },
};
THEME.summer = { ...THEME.autumn, meadow: L('grass_green', 'grass_autumn', .34), dry: L('grass_dry', 'grass_autumn', .35), forest: L('forest_floor', 'grass_green', .5, 7), wheat: L('field_crop', 'grass_dry', .3, 8), lawn: L('grass_green', 'grass_green', 0, 8) };

const VERT = /* glsl */`
out vec3 vW, vN;
#ifdef HOLE
in float aDeep; out float vDeep;
#else
in vec4 aN; out float vCut; // where a mountain is cut open over its halls: 1 = cut face, -1 = floor of a hall
#endif
void main(){ vW = position; vN = normal;
#ifdef HOLE
  vDeep = aDeep;
#else
  vCut = aN.w;
#endif
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;

const MAPS = /* glsl */`
uniform sampler2D tDyn, tRoad, tLine, tHeight, tMoist; uniform highp sampler2D tSurf; uniform sampler2D tField; uniform vec4 uWide; // tSurf, tField, tRoad reach beyond the edge of the map: metres on every side, 1 / whole width, cells of 2.4 m, cells of 1.2 m
in vec3 vW, vN;
vec2 mapUv(vec2 p){ return p * uMap.zw; } vec2 wideUv(vec2 p){ return (p + uWide.x) * uWide.y; } bool beyond(vec2 p){ return min(p.x, p.y) < 0.0 || p.x > uMap.x || p.y > uMap.y; }`;

const FRAG = MAPS + /* glsl */`
uniform sampler2DArray uGround; uniform float uRg[32]; uniform vec4 uSf[32]; uniform vec4 uRd, uRd2; uniform vec3 uRt[8], uLt[NL]; // road layers: track, rut, gravel, asphalt / earth, dark earth, shoulder
uniform vec2 uGrid; uniform float uWinter, uDesert;
out vec4 outColor;
vec2 gx, gy;
vec4 lay(vec2 uv, float l, float m){ vec4 c = textureGrad(uGround, vec3(uv, l), gx / m, gy / m); c.rgb *= uLt[int(l + 0.5)]; c.a = 0.5 + (c.a - 0.5) * uRg[int(l + 0.5)]; return c; }
// The meadow from the usual height comes from exact coarser copies (soft = 1). textureGrad differs from card to card, and what it leaves of single pixels reads as woven cloth
float soft; float lodOf(float m){ return log2(max(length(gx), length(gy)) * float(textureSize(uGround, 0).x) / m); }
vec4 laid(vec2 uv, float l, float m){ if (soft < 0.01) return lay(uv, l, m); vec4 c = textureLod(uGround, vec3(uv, l), lodOf(m) + 0.2); int i = int(l + 0.5); c.rgb *= uLt[i]; c.a = 0.5 + (c.a - 0.5) * uRg[i]; return soft > 0.99 ? c : mix(lay(uv, l, m), c, soft); }
vec4 tl(vec2 uv, float l, float m, int t){ vec4 a = lay(uv, l, m); a.rgb *= uRt[t]; return a; } // tinted road and earth layers: track, rut, gravel, asphalt, spoil, deep, shoulder, scorch
vec4 nz(vec2 uv, float k){ return textureGrad(uNoise, uv * k, gx * k, gy * k); }
#ifdef HOLE
in float vDeep;
#else
in float vCut;
#endif
#ifdef SHELL
uniform float uFade; // 1 = the mountain is closed, 0 = open
#endif
#ifdef HALLS
uniform vec4 uHall[HALLS * 2]; // floors of the halls as turned rectangles: middle, direction | half length, half width
float hallD(vec2 p){ float d = 1e3; for (int i = 0; i < HALLS; i++) { vec4 a = uHall[i * 2], b = uHall[i * 2 + 1]; vec2 q = p - a.xy; q = abs(vec2(dot(q, a.zw), dot(q, vec2(-a.w, a.z)))) - b.xy; d = min(d, length(max(q, 0.0)) + min(max(q.x, q.y), 0.0)); } return d; }
#endif
${LUMPS}
float ppm, moist; vec3 meanOf(float l){ return textureLod(uGround, vec3(0.5, 0.5, l), 12.0).rgb * uLt[int(l + 0.5)]; } // pixels per metre, how moist the ground is here (0..1), mean colour of a layer
vec3 calm(vec3 c, float l){ vec3 m = meanOf(l); return m * pow(max(c / m, vec3(0.05)), vec3(mix(0.52, 1.0, smoothstep(40.0, 75.0, ppm)))); } // from the usual height the pictures of the meadow only give its grain, light and shade come from lumps()
// Edge of grass against bare ground, 0..1: how far the tuft that stands here reaches over it. Tufts of 30 to 80 cm laid by the wind, and the single blades of the finest picture
float fringe(vec2 p){ vec2 q = vec2(dot(p, vec2(-0.174, 0.985)) / 24.0, dot(p, vec2(0.985, 0.174)) / 10.0) + 0.19; float px = max(length(gx), length(gy)), t = textureLod(uNoise, q, max(0.0, log2(px * 12.0))).a, b = textureLod(uGround, vec3(p * 0.13 + 0.57, BLADES), lodOf(7.692) + 0.5).a; return clamp(0.5 + (t - 0.5) * mix(2.8, 2.3, uWinter) + (b - 0.5) * mix(3.6, 1.0, smoothstep(0.05, 0.16, px)) * (1.0 - 0.8 * uWinter), 0.0, 1.0); }
vec4 n3; float hRaw; // fine noise at this place; height of the picture used last, over its whole range
const vec2 R2 = vec2(0.81, 0.5864); vec2 turned(vec2 q){ return vec2(R2.x * q.x + R2.y * q.y, -R2.y * q.x + R2.x * q.y); } // the second look at a layer is turned by 36 degrees
// ragged blots at several scales, without a visible repeat: outline of thrown earth
vec4 dice(vec2 c){ uvec2 q = uvec2(ivec2(c) + 8192); uint h = q.x * 0x9E3779B1u ^ q.y * 0x85EBCA77u; h ^= h >> 15; h *= 0x2C1B3C6Du; h ^= h >> 12; h *= 0x297A2D39u; h ^= h >> 15; return vec4(h & 255u, h >> 8 & 255u, h >> 16 & 255u, h >> 24) / 255.0; } // four numbers of a cell's own
float ink(vec2 p){ return nz(p, 0.31).r * 0.40 + nz(vec2(p.y, -p.x) + 3.7, 0.53).g * 0.34 + nz(p + 1.9, 1.27).b * 0.26; }
// cross-section of a wheel rut: groove with pushed-up rims
float rutH(float u){ return -0.085 * exp(-u * u * 34.0) + 0.045 * exp(-pow(abs(u) - 0.40, 2.0) * 60.0); }
vec2 bestUv, bestR = vec2(1.0, 0.0); float bestL, bestK, bestM; // material that dominates this pixel, for relief
void keep(vec2 uv, float l, float m, float k, vec2 r){ if (k > bestK) { bestK = k; bestUv = uv; bestL = l; bestM = m; bestR = r; } } // r: direction of the picture's U axis on the ground (cos, sin)
void keep(vec2 uv, float l, float m, float k){ keep(uv, l, m, k, vec2(1.0, 0.0)); }
vec4 gRow = vec4(0.5, 0.5, 1.0, 0.11); // fields: two noises drawn out along the rows, how sharp the rows stand (they fade with the distance instead of turning into a weave), how soft the drifts end
vec4 surfTex(int s, vec3 wp, vec4 n1, vec4 n2, float w, vec2 ax){ // ax: direction of the rows of a field
  vec4 a = uSf[s * 2], t = uSf[s * 2 + 1]; vec2 q = vec2(dot(wp.xz, ax), dot(wp.xz, vec2(-ax.y, ax.x))); bool rows = s == S_FURROW || s == S_CROP || s == S_WHEAT;
  float m = t.w; vec2 uv = q / m; bool ms = a.w != 0.0; vec4 A = ms ? laid(uv, a.x, m) : lay(uv, a.x, m); keep(uv, a.x, m, w, ax);
  // second look at the same ground at another scale and direction hides the tiling
  vec2 r = turned(q) / (m * 1.43) + 0.37; float mx = smoothstep(0.42, 0.58, n1.r * 0.7 + n2.g * 0.3); if (rows) { r = vec2(0.37, 0.5) - uv; mx = smoothstep(0.44, 0.56, n2.r * 0.6 + n3.b * 0.4); if (mx > 0.01) { vec4 A2 = lay(r, a.x, m); mx = smoothstep(0.25, 0.75, mx + (A2.a - A.a) * 3.0 * mx * (1.0 - mx)); A = mix(A, A2, mx); if (mx > 0.5) keep(r, a.x, m, w + 0.001, -ax); } vec4 v = textureLod(uGround, vec3(uv, a.x), 9.0); A = mix(vec4(v.rgb * uLt[int(a.x + 0.5)], 0.5), A, gRow.z); } // rows stay rows: the same picture turned by half a circle
  else if (s == S_ASPHALT || s == S_CONCRETE) { float far = smoothstep(0.03, 0.11, length(gx)); vec4 v = textureLod(uGround, vec3(uv, a.x), 9.0); A = mix(A, vec4(v.rgb * uLt[int(a.x + 0.5)], 0.5), 0.55 * far); A.rgb *= 1.0 + (n1.g - 0.5) * 0.30 + (n2.b - 0.5) * 0.26; }
  else if (mx > 0.01) { vec4 A2 = ms ? laid(r, a.x, m * 1.43) : lay(r, a.x, m * 1.43); A = mix(A, A2, mx); if (mx > 0.5) keep(r, a.x, m * 1.43, w + 0.001, R2); }
  if (a.w != 0.0) A.rgb = calm(A.rgb, a.x); // a.w: meadow of autumn or summer, see art/nature/moist.js
  if (a.z > 0.0) { bool straw = uDesert > 0.5 && a.y == STRAWL; float th = 1.0 - a.z, b = straw ? strawZone(a.z, n1, n2, n3.g) * strawThick(moist) : a.w != 0.0 ? second(a.w, moist, n1, n2) : rows ? smoothstep(th - gRow.w, th + gRow.w, gRow.x * 0.50 + gRow.y * 0.34 + n3.g * 0.16) : smoothstep(th - 0.22, th + 0.22, n2.r * 0.54 + n1.b * 0.30 + n3.g * 0.16); if (b > 0.01) { vec2 u2 = q / (m * 0.93) + 0.61; vec4 B = ms ? laid(u2, a.y, m * 0.93) : lay(u2, a.y, m * 0.93); if (a.w != 0.0) B.rgb = calm(B.rgb, a.y) * kin(meanOf(a.x), meanOf(a.y)); float hb = smoothstep(0.12, 0.88, b + ((B.a - 0.5) / uRg[int(a.y + 0.5)] - (A.a - 0.5) / uRg[int(a.x + 0.5)]) * (5.0 - 3.4 * uWinter * smoothstep(0.012, 0.035, length(gx))) * b * (1.0 - b)); if (straw) { const vec3 L = vec3(0.30, 0.59, 0.11); float T = fringe(wp.xz); hb = 0.9 * smoothstep(-0.24, 0.24, b + 1.2 * T - 1.1) * smoothstep(0.0, 0.12, b); B.rgb = STRAWC / t.rgb * dot(B.rgb, L) / dot(meanOf(a.y), L) * (0.74 + 0.45 * T); } A = mix(A, B, hb); if (hb > 0.5) keep(u2, a.y, m * 0.93, w + 0.002, ax); } }
  hRaw = (A.a - 0.5) / uRg[int(a.x + 0.5)]; A.rgb *= t.rgb; return A;
}
const float DL[NL] = float[NL](DETAIL), DK[NL] = float[NL](DETAILK); // which picture gives the fine grain of each layer, and how strong
// heights for relief, contact shadow and grain: one plain sample of the right copy. Only the colour needs the costly sampling along the line of sight (compared at 1:1 in two landscapes: 0.06 and 0.6 of 255 on average, only single pixels at the far edge of a field change visibly)
float hqL = 0.0; float hq(vec2 uv, float l){ return textureLod(uGround, vec3(uv, l), hqL).a; } float hqOf(float m){ float a = length(gx), b = length(gy); return log2(max(sqrt(a * b), 0.5 * max(a, b)) * float(textureSize(uGround, 0).x) / m); }
void grain(inout vec4 c, inout vec2 fine, int bl, float n, float k){ // n = how much finer than the ground picture, k = how much of it shows
  k *= DK[bl]; if (k < 0.01) return; float dl = DL[bl], e = 0.7 / 1024.0; vec2 u = bestUv * n + 0.23, g1 = gx * n / bestM, g2 = gy * n / bestM; vec4 d = textureGrad(uGround, vec3(u, dl), g1, g2), q = textureLod(uGround, vec3(u, dl), 5.0);
  c.rgb *= mix(vec3(1.0), clamp((d.rgb + 0.02) / (q.rgb + 0.02), 0.5, 1.8), k);
  hqL = hqOf(bestM / n); fine += (vec2(hq(u + vec2(e, 0.0), dl), hq(u + vec2(0.0, e), dl)) - hq(u, dl)) * uRg[int(dl + 0.5)] * 0.182 / (e * bestM) * k;
}
void put(inout vec4 c, vec4 t, float k){ float b = clamp(k + (t.a - c.a) * 0.8 * k * (1.0 - k) * 4.0, 0.0, 1.0); c = mix(c, t, b); }
void main(){
  vec2 p = vW.xz; vec4 dyn = texture(tDyn, mapUv(p)); if (beyond(p)) dyn = vec4(1.0, 0.0, 0.0, 0.0);
#ifdef SHELL
  dyn.r = 1.0; if (uFade < 1.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) >= uFade) discard;
#elif !defined(HOLE)
  if (dyn.r < 0.5) discard;
#endif
  vec4 n1 = texture(uNoise, p * 0.0117), n2 = texture(uNoise, p * 0.041 + 0.2); n3 = texture(uNoise, p * 0.21);
  gx = dFdx(p); gy = dFdy(p); ppm = 1.0 / max(length(gx), 1e-4); soft = 1.0 - smoothstep(38.0, 62.0, ppm); moist = textureLod(tMoist, wideUv(p), 0.0).r; bestK = -1.0; bestUv = p / 9.0; bestL = 0.0; bestM = 9.0;
  float fk = 0.0, fo = 0.5, fr = 1.0, fl = 0.5, fe = -9.0; int fs = -1; vec2 fa = vec2(1.0, 0.0), fq = p; // field: how much of it shows, tone, kind, direction of the rows, place along and across them
#ifndef SHELL
  fe = (texture(tField, wideUv(p)).g * 255.0 - 128.0) * 0.0625; if (fe > -3.0) { vec4 t = texelFetch(tField, ivec2(clamp((p + uWide.x) / 1.2, vec2(0.0), vec2(uWide.w - 1.0))), 0); fs = int(t.b * 255.0 + 0.5) - 1; if (fs >= 0) {
    fa = vec2(cos(t.r * 3.14159265), sin(t.r * 3.14159265)); vec2 fb = vec2(-fa.y, fa.x); fq = vec2(dot(p, fa), dot(p, fb)); fo = t.a * 255.0; bool plain = fo > 127.5 && fo < 128.5; fo /= 255.0;
    // grass comes in from the edge in tongues along the rows, weeds stand between the rows in some places
    const vec2 K = vec2(0.0062, 0.040), K2 = vec2(0.015, 0.098); vec2 gu = vec2(dot(gx, fa), dot(gx, fb)), gv = vec2(dot(gy, fa), dot(gy, fb)); float a1 = textureGrad(uNoise, fq * K + 0.3, gu * K, gv * K).a, a2 = textureGrad(uNoise, fq * K2 + 0.7, gu * K2, gv * K2).a; fl = a1;
    fk = smoothstep(-1.5, 1.7, fe - 0.9 + (a1 - 0.5) * 4.0 * mix(0.5, 1.2, n2.r) + (a2 - 0.5) * 1.3 + (n3.r - 0.5) * 1.2); if (!plain) { float th = mix(0.80, 0.60, fract(fo * 5.0)); fk *= 1.0 - 0.9 * smoothstep(th, th + 0.24, a2 * 0.40 + a1 * 0.25 + n2.g * 0.36 + 0.10 * smoothstep(5.0, 1.0, fe)); }
  } }
  if (fs == S_FURROW && fk > 0.02 && fk < 0.98 && uDesert < 0.5) fk = clamp(fk - (fringe(p) - 0.5) * 2.4 * fk * (1.0 - fk) * (1.0 - 0.6 * uWinter), 0.0, 1.0);
  if (uDesert > 0.5 && fs == S_CROP && fk > 0.01 && fk < 0.99) fk = smoothstep(0.28, 0.72, fk + (fringe(p) - 0.5) * 2.2 * fk * (1.0 - fk));
#endif
  vec4 c = vec4(0.0), cb = vec4(0.0); vec2 lip = vec2(0.0); float tot = 0.0, tb = 0.0, g2 = -1.0, gh = 0.0, sw = 0.0, gs = 0.0, edge = -1.0, lk = 0.5, la = 0.5; if (fk < 0.995) {
  vec2 g = clamp((p + uWide.x) / 1.2, vec2(0.6), vec2(uWide.w - 0.6)) - 0.5 + (vec2(n3.r, n3.g) - 0.5) * 0.55 + (vec2(n2.b, n2.g) - 0.5) * 2.2; ivec2 mxI = ivec2(uWide.w) - 1, i0 = clamp(ivec2(floor(g)), ivec2(0), mxI), i1 = min(i0 + 1, mxI); vec2 f = fract(g);
  int s0 = int(texelFetch(tSurf, i0, 0).r * 255.0 + 0.5), s1 = int(texelFetch(tSurf, ivec2(i1.x, i0.y), 0).r * 255.0 + 0.5), s2 = int(texelFetch(tSurf, ivec2(i0.x, i1.y), 0).r * 255.0 + 0.5), s3 = int(texelFetch(tSurf, i1, 0).r * 255.0 + 0.5);
  vec4 w = vec4((1.0 - f.x) * (1.0 - f.y), f.x * (1.0 - f.y), (1.0 - f.x) * f.y, f.x * f.y);
  if (s1 == s0) { w.x += w.y; w.y = 0.0; } if (s2 == s0) { w.x += w.z; w.z = 0.0; } else if (s2 == s1) { w.y += w.z; w.z = 0.0; } if (s3 == s0) { w.x += w.w; w.w = 0.0; } else if (s3 == s1) { w.y += w.w; w.w = 0.0; } else if (s3 == s2) { w.z += w.w; w.w = 0.0; }
  vec4 gr = uDesert > 0.5 ? vec4(equal(vec4(s0, s1, s2, s3), vec4(1.0))) : vec4(lessThan(vec4(s0, s1, s2, s3), vec4(2.5))); gs = dot(w, gr); if (gs > 0.02 && gs < 0.98) { // in the desert only the green lawns are grass, all the rest is sand
    float T = fringe(p), am = 0.44 * (1.0 - 0.35 * uWinter) * sqrt(4.0 * gs * (1.0 - gs)), d = gs - 0.5 + (T - 0.5) * 2.0 * am, det = gx.x * gy.y - gx.y * gy.x; vec2 D = vec2(fringe(p + gx), fringe(p + gy)) - T, G = vec2(mix(gr.y - gr.x, gr.w - gr.z, f.y), mix(gr.z - gr.x, gr.w - gr.y, f.x)) / 1.2 + vec2(D.x * gy.y - D.y * gx.y, D.y * gx.x - D.x * gy.x) / (abs(det) < 1e-9 ? 1e-9 : det) * 2.0 * am; // G: how fast d grows per metre
    float so = max(0.03, 1.15 * length(vec2(dot(G, gx), dot(G, gy)))); g2 = smoothstep(-so, so, d); // the edge never runs over less than a pixel and a half, or it would be a stair
    if (uWinter > 0.5) { float l = max(length(G), 0.35), m = d / l / max(0.075, 1.5 * sqrt(length(gx) * length(gy))); lip = G / l * 0.24 * smoothstep(-0.4, 0.1, m) * (1.0 - smoothstep(0.35, 1.2, m)) * smoothstep(0.03, 0.20, gs) * (1.0 - smoothstep(0.80, 0.97, gs)) * smoothstep(7.0, 16.0, ppm); } // fresh snow is thick: it ends in a small slope, bright towards the sun, blue on the other side
    w *= mix(vec4((1.0 - g2) / (1.0 - gs)), vec4(g2 / gs), gr); edge = (1.0 - g2) * smoothstep(-0.26, -0.02, d) * smoothstep(0.02, 0.30, gs) * (1.0 - uWinter) * (1.0 - uDesert); }
  w = w * w * (3.0 - 2.0 * w); // sharpened after equal neighbours are joined: before that every slanting border shows the cells
  if (w.x > (g2 < 0.0 ? 0.02 : 0.005)) { vec4 t = surfTex(s0, vW, n1, n2, w.x * (1.0 - fk), vec2(1.0, 0.0)); float k = w.x * w.x * exp(hRaw * 6.0); if (g2 >= 0.0 && gr.x < 0.5) { cb += t * k; tb += k; } else { c += t * k; tot += k; } gh += hRaw * k; }
  if (w.y > (g2 < 0.0 ? 0.02 : 0.005)) { vec4 t = surfTex(s1, vW, n1, n2, w.y * (1.0 - fk), vec2(1.0, 0.0)); float k = w.y * w.y * exp(hRaw * 6.0); if (g2 >= 0.0 && gr.y < 0.5) { cb += t * k; tb += k; } else { c += t * k; tot += k; } gh += hRaw * k; }
  if (w.z > (g2 < 0.0 ? 0.02 : 0.005)) { vec4 t = surfTex(s2, vW, n1, n2, w.z * (1.0 - fk), vec2(1.0, 0.0)); float k = w.z * w.z * exp(hRaw * 6.0); if (g2 >= 0.0 && gr.z < 0.5) { cb += t * k; tb += k; } else { c += t * k; tot += k; } gh += hRaw * k; }
  if (w.w > (g2 < 0.0 ? 0.02 : 0.005)) { vec4 t = surfTex(s3, vW, n1, n2, w.w * (1.0 - fk), vec2(1.0, 0.0)); float k = w.w * w.w * exp(hRaw * 6.0); if (g2 >= 0.0 && gr.w < 0.5) { cb += t * k; tb += k; } else { c += t * k; tot += k; } gh += hRaw * k; }
  gh /= max(tot + tb, 1e-4); if (tb > 0.0) c = tot > 0.0 ? mix(cb / tb, c / tot, g2) : cb / tb; else c /= max(tot, 1e-4); if (edge > 0.0) c.rgb *= 1.0 - 0.38 * edge; // the ground under the tufts lies in their shade
  sw = (w.x * abs(uSf[s0 * 2].w) + w.y * abs(uSf[s1 * 2].w) + w.z * abs(uSf[s2 * 2].w) + w.w * abs(uSf[s3 * 2].w)) / max(w.x + w.y + w.z + w.w, 1e-4);
  if (sw > 0.01) { // tufts laid by the wind, with curled strands of two or three pixels that reach over the edge of the hollows
    float k = lumps(p, max(0.0, log2(max(length(gx), length(gy)) * 5.0))) + gh * 0.20, hk = smoothstep(9.0, 16.0, ppm) * (1.0 - smoothstep(34.0, 60.0, ppm)); vec3 hair = vec3(1.0);
    if (hk > 0.01) { vec3 u = vec3(p * 0.0625 + 0.23, BLADES); vec4 d = textureLod(uGround, u, lodOf(16.0) + 0.6), q = textureLod(uGround, u, 5.0); k += (d.a - 0.5) * 0.26 * hk; la = mix(0.5, d.a, hk); hair = mix(hair, clamp((d.rgb + 0.02) / (q.rgb + 0.02), 0.5, 1.8), 0.45 * hk); }
    lk = smoothstep(0.24, 0.66, k); c.rgb *= lumpTone(lk, sw * mix(0.45, 1.0, smoothstep(4.0, 18.0, ppm))) * hair; } }
  if (fk > 0.005) {
    // rain or snow has levelled some stretches of the rows, others stand sharp; far away the rows melt into long streaks
    float far = smoothstep(0.045, 0.160, length(gx)), a0 = textureGrad(uNoise, fq * vec2(0.0021, 0.0130) + 0.1, gx * 0.013, gy * 0.013).a, rk = mix(mix(0.30, 0.88, uWinter * 0.4), mix(0.88, 1.0, uWinter), smoothstep(0.30, 0.70, n2.g * 0.55 + n3.g * 0.25 + n1.r * 0.20)) * mix(1.0, 0.25, far); gRow = vec4(a0 + 0.40 * uWinter * smoothstep(5.5, 0.5, fe), fl, rk, mix(0.11, 0.20, far)); // towards its edge a snowed-in field drowns altogether
    vec4 t = surfTex(fs, vW, n1, n2, fk, fa); float b = fk > 0.995 ? 1.0 : smoothstep(0.08, 0.92, fk + (hRaw - gh) * 3.2 * fk * (1.0 - fk));
    t.rgb *= 1.0 + (a0 * 0.6 + gRow.y * 0.4 - 0.5) * mix(0.08, 0.16, far); fr = mix(1.0, rk, b);
    // every field has a tone of its own; wheel lanes through standing crop
    t.rgb *= mix(vec3(0.86, 0.87, 0.88), vec3(1.13, 1.12, 1.10), fo) * mix(vec3(1.03, 1.0, 0.95), vec3(0.98, 1.0, 1.02), fract(fo * 7.0));
    if (fs != S_FURROW) { float y = abs(abs(fract(fq.y / 18.0 + fo * 9.0) - 0.5) * 18.0 - 0.92) + (n3.g - 0.5) * 0.10, l = (1.0 - smoothstep(0.12, 0.30 + length(gx), y)) * (0.5 + 0.5 * n3.r) * (1.0 - 0.6 * uWinter); t.rgb *= mix(vec3(1.0), vec3(0.64, 0.58, 0.52), l); t.a -= 0.10 * l; }
    c = mix(c, t, b); }
  // broad colour drift: sunburnt and lush stretches
  c.rgb *= mix(vec3(1.0), mix(vec3(0.90, 0.88, 0.82), vec3(1.08, 1.07, 1.02), n1.g) * mix(0.95, 1.05, n2.a), (1.0 - 0.75 * uWinter - 0.4 * uDesert) * (1.0 - 0.6 * sw)); vec2 tilt = lip * (1.0 - fk); float rough = 0.95, wet = 0.0, shadeK = 1.0, relK = fr, dugK = 0.0;
  // roads: tRoad has the distance to the edge for every kind (r track, g gravel, b asphalt), corners of junctions rounded. They are drawn over each other, each with an edge of its own, so a smaller road runs in below a larger one
  vec3 rk = (texture(tRoad, wideUv(p)).rgb * 255.0 - 128.0) / 20.0; float rd = min(rk.x, min(rk.y, rk.z));
  if (rd < 2.2) {
    float rag = (n3.r - 0.5) * 0.9 + (n2.b - 0.5) * 1.3; if (gs > 0.5 && rd > -1.3 && uDesert < 0.5) rag += (fringe(p) - 0.5) * 1.1 * (1.0 - 0.35 * uWinter); float e = rd + rag;
    // metres from the middle of the road (dc), half its width (hw) and the direction outwards (nd), from the middle line as the four cells around know it: a picture of distances alone would show its cells
    float dc = 0.0, hw = 0.0, tw = 0.0, kw = 0.0; vec2 nd = vec2(0.0), g4 = (p + uWide.x) / 1.2 - 0.5, b4 = floor(g4), f4 = g4 - b4;
    for (int i = 0; i < 4; i++) { vec2 o = vec2(i & 1, i >> 1), q = clamp(b4 + o, vec2(0.0), vec2(uWide.w - 1.0)); vec4 t = texelFetch(tLine, ivec2(q), 0); if (t.r < 0.002) continue; float sd = (t.r * 255.0 - 128.0) / 16.0, an = t.g * 3.14159265, w = mix(1.0 - f4.x, f4.x, o.x) * mix(1.0 - f4.y, f4.y, o.y) + 1e-4; vec2 n = vec2(-sin(an), cos(an)); float d = sd + dot(p + uWide.x - (q + 0.5) * 1.2, n); dc += abs(d) * w; hw += t.b * 7.97 * w; if (t.a * 255.0 < 1.5) kw += w; nd += n * (d < 0.0 ? -w : w); tw += w; }
    if (tw > 0.0) { dc /= tw; hw /= tw; nd /= max(length(nd), 0.01); } else { hw = 2.3; dc = max(hw + rd, 0.0); }
    // lines along the road, worn by wheels and rain
    float lg = max(length(gx), length(gy)) * 0.17, along = textureGrad(uNoise, vec2(rd * 0.17, n1.g * 1.3 + n2.r * 0.35), vec2(lg), vec2(0.0)).a - 0.5;
    if (rk.x < 2.2) { // ruts keep to the middle line, but where wheels turn off they follow the rounded corner
      rd = rk.x; e = rd + rag; float lane = max(hw - 0.58, 0.7), bow = max(smoothstep(0.12, 0.45, dc - hw - rd), 1.0 - kw / max(tw, 1e-4)), u = mix(dc - lane, rd + 0.58, bow) + (n2.g - 0.5) * 0.30, au = abs(u), band = 1.0 - smoothstep(0.24, 0.76, au + (n3.r - 0.5) * 0.30), rut = 1.0 - smoothstep(0.04, 0.36, au + (n3.g - 0.5) * 0.14), body = 1.0 - smoothstep(-0.60, 0.35, e), end = 1.0 - smoothstep(0.1, 1.0, rd); band *= end; rut *= end;
      if (bow > 0.01) { vec2 q = wideUv(p), a = vec2(uWide.y * 0.9, 0.0), g = vec2(texture(tRoad, q + a).r - texture(tRoad, q - a).r, texture(tRoad, q + a.yx).r - texture(tRoad, q - a.yx).r); nd = mix(nd, g / max(length(g), 1e-4), bow); }
      tilt += nd * end * (rutH(u * 0.52 + 0.02) - rutH(u * 0.52 - 0.02)) / 0.04 * 0.60 * (uWinter > 0.5 ? 0.74 : uDesert > 0.5 ? 0.6 : 0.62) * smoothstep(0.18, 0.45, dc);
      float k = max(body * 0.55 * smoothstep(0.36, 0.70, n3.b * 0.6 + n2.b * 0.35) * (1.0 - 0.75 * uWinter), band * 0.97);
      vec2 v = p / 6.0; vec4 t = tl(v, uRd.x, 6.0, 0); t.rgb *= 1.0 + along * 0.35; put(c, t, k); if (rut > 0.02) { vec4 t2 = tl(p / 5.1 + 0.4, uRd.y, 5.1, 1); put(c, t2, rut * (0.20 + 0.35 * n2.r)); shadeK -= rut * 0.10; } keep(v, uRd.x, 6.0, k * 1.2);
    }
    if (rk.y < 2.2) {
      rd = rk.y; e = rd + rag; float k = 1.0 - smoothstep(-0.55, 0.25, e); vec2 u = p / 5.0; vec4 t = tl(u, uRd.z, 5.0, 2); float w1 = abs(dc - 0.80), lane = 1.0 - smoothstep(0.12, 0.58, min(w1, hw > 2.7 ? abs(dc - min(2.35, hw - 0.7)) : 9.0) + (n2.g - 0.5) * 0.30 + (n3.r - 0.5) * 0.24); // where the wheels of both directions run
      t.rgb *= mix(1.04, 0.84, lane * (0.30 + 0.70 * n2.r)) * (1.0 + along * 0.18); t.a -= 0.05 * lane; put(c, t, k); keep(u, uRd.z, 5.0, k * 1.3); tilt *= 1.0 - k; shadeK = mix(shadeK, 1.0, k); // no ruts under it
      float sh = (1.0 - smoothstep(0.1, 1.3, abs(e - 0.45))) * 0.5; if (sh > 0.02) put(c, tl(p / 6.0, uRd2.z, 6.0, 6), sh * n3.g);
    }
    if (rk.z < 2.2) {
      rd = rk.z; float hs = max(0.13, 0.9 * length(gy)), k = 1.0 - smoothstep(-0.03 - hs, -0.03 + hs, rd + (n3.r - 0.5) * 0.42); vec2 u = p / 6.0; vec4 t = tl(u, uRd.w, 6.0, 3);
      // wheels keep two bands of every lane clean and polished, the rest is dusty, all in broken stretches; gravel from the edge lies on the outer foot
      float px = max(length(gx), 0.002), pol = (1.0 - smoothstep(0.12, 0.52, abs(abs(dc - hw * 0.5) - 0.76) + (n2.g - 0.5) * 0.26 + (n3.g - 0.5) * 0.10)) * (0.30 + 0.70 * n1.b); t.rgb *= (1.0 + (n2.r - 0.5) * 0.22 + (n1.g - 0.5) * 0.14) * mix(1.03, 0.90, pol);
      // repairs: squares of newer tar cut along the road, cracks across and along it filled from the can. Each lies within one cell of a grid and takes its direction from the road in its middle
      for (int i = 0; i < 3; i++) {
        float M = i == 0 ? 9.0 : i == 1 ? 6.4 : 7.6, o = float(i) * 0.37; vec2 ce = floor(p / M + o); vec4 h = dice(ce + float(i) * 57.0), r; vec2 m = (ce + 0.5 + (h.xy - 0.5) * 0.36 - o) * M, d = p - m; r = texelFetch(tLine, ivec2(clamp((m + uWide.x) / 1.2, vec2(0.0), vec2(uWide.w - 1.0))), 0);
        if (r.a * 255.0 < 2.5 || abs(r.r * 255.0 - 128.0) / 16.0 > r.b * 7.97 - 0.5 || i > 0 && h.x > 0.55) continue; float an = r.g * 3.14159265; vec2 l = vec2(cos(an) * d.x + sin(an) * d.y, cos(an) * d.y - sin(an) * d.x);
        if (i == 0) { vec2 z = mix(vec2(0.55, 0.45), vec2(2.1, 1.1), h.zw); float q = max(abs(l.x) - z.x, abs(l.y) - z.y) + (n3.g - 0.5) * 0.08, a = 1.0 - smoothstep(-px, px, q), b = 1.0 - smoothstep(0.02, 0.02 + max(0.03, px * 1.5), abs(q)); t.rgb *= mix(1.0, h.x < 0.25 ? 1.12 : 0.77, a) * (1.0 - 0.22 * b * min(1.0, 0.06 / px)); t.a += a * 0.03; }
        else { if (i == 2) l = l.yx; float L = mix(1.0, 2.2, h.z), q = abs(l.x + (textureLod(uNoise, vec2(l.y * 0.045, h.z), 0.0).a - 0.5) * 1.5 + (textureLod(uNoise, vec2(l.y * 0.15, h.w), 0.0).a - 0.5) * 0.20), w = 0.050 * (1.0 - l.y * l.y / (L * L)) * (0.55 + 0.9 * n3.b); if (w > 0.0) t.rgb *= 1.0 - 0.52 * (1.0 - smoothstep(w * 0.7, w * 0.7 + max(0.012, px), q)) * min(1.0, w * 1.6 / px); }
      }
      float du = smoothstep(-1.3, 0.1, rd + (n3.b - 0.5) * 0.9 + (n2.b - 0.5) * 0.7) * (1.0 - uWinter); if (du > 0.02) put(t, tl(p / 5.0, uRd.z, 5.0, 2), du * 0.85);
      if (uWinter > 0.0) { float sn = smoothstep(0.42, 0.62, n2.r * 0.5 + n3.g * 0.35 + smoothstep(-1.6, 0.0, rd) * 0.4 + 0.06 - 0.24 * pol); vec4 s = tl(p / 6.6, uRd.x, 6.6, 0); put(t, s, sn * 0.9); } c = mix(c, t, k); keep(u, uRd.w, 6.0, k * 1.5); tilt *= 1.0 - k; shadeK = mix(shadeK, 1.0, k); rough = mix(rough, 0.86 - 0.12 * pol, k);
      float sh = (1.0 - smoothstep(0.0, 1.1, abs(rd - 0.35))) * 0.75; put(c, tl(p / 6.0, uRd2.x, 6.0, 4), sh * n3.b * (1.0 - k));
    }
  }
  // dug earth, trampling, burnt ground
  float soil = dyn.g, burn = dyn.b;
#ifdef HOLE
  float over = vW.y - texture(tHeight, (p / 2.4 + 0.5) / (uGrid * 0.25 + 1.0)).r; soil = max(soil, max(smoothstep(0.01, 0.12, over), smoothstep(0.0, 0.10, vDeep)));
#endif
  if (soil > 0.012) {
    float wall = (dyn.r * 255.0 - 128.0) * 0.02, cv = clamp(soil * (0.86 + 0.6 * (n2.r - 0.5)), 0.0, 1.0), px = max(length(gx), 0.0015), far = smoothstep(0.012, 0.045, px); const float M1 = 4.0, M2 = 5.3;
    float closed = smoothstep(0.02, 0.25, soil) * (1.0 - smoothstep(0.05, 0.75, wall + (n3.r - 0.5) * 0.5)); // nothing grows right at the edge
    // crumbly earth in two directions and sizes; whichever stands higher shows, so no repeat is visible
    vec2 u = p / M1, v = turned(p) / M2 + 0.37; vec4 t = tl(u, uRd2.x, M1, 4), t2 = tl(v, uRd2.x, M2, 4); float mh = smoothstep(-0.10, 0.10, (t2.a - t.a) + (n2.g * 0.6 + n3.b * 0.4 - 0.5) * 1.2); vec4 e = mix(t, t2, mh);
    // it covers the ground where it lies higher than a level that rises away from the hole: closed beside the edge, then heaps with bays, then single clods and crumbs
    float lv = cv * 2.05 - 1.16 + (ink(p) - 0.5) * 1.5 + closed * 1.5, w = mix(0.10, 0.55, far); if (far < 0.95) { vec2 e2 = mh > 0.5 ? vec2(lay(v + turned(gx) / M2, uRd2.x, M2).a, lay(v + turned(gy) / M2, uRd2.x, M2).a) - t2.a : vec2(lay(u + gx / M1, uRd2.x, M1).a, lay(u + gy / M1, uRd2.x, M1).a) - t.a; w = clamp(1.2 * length(e2) * mix(4.6, 3.0, far), w, 0.8); }
#ifdef HOLE
    lv = max(lv, smoothstep(0.0, 0.10, vDeep) * 2.4 - 1.0);
#endif
    float b = smoothstep(-w, w, lv + (e.a - 0.5) * mix(4.6, 3.0, far));
    // stain of fine dirt trodden and washed into the ground around it, deepest in the hollows
    float fl = smoothstep(0.03, 0.75, max(cv, closed)) * smoothstep(0.30, 0.70, n3.r * 0.40 + n2.g * 0.28 + cv * 0.55 + (0.5 - c.a) * 0.8); c.rgb = mix(c.rgb, e.rgb * 1.10, fl * 0.62 * (1.0 - b));
    // clods throw a small shadow on the ground beside them
    if (far < 0.9 && b < 0.99) { vec2 sd = uSunDir.xz / max(length(uSunDir.xz), 0.05) * 0.022; float h2 = mh > 0.5 ? lay(turned(p + sd) / M2 + 0.37, uRd2.x, M2).a : lay((p + sd) / M1, uRd2.x, M1).a; c.rgb *= 1.0 - 0.48 * smoothstep(-0.02 - 0.5 * w, 0.14 + w, lv + (h2 - 0.5) * 4.6) * (1.0 - b) * (1.0 - far); }
    // fresh and moist beside the edge, dried out farther away; snow settles between the clods, sand drifts into them
    e.rgb *= mix(vec3(1.13), vec3(0.74, 0.71, 0.67), smoothstep(0.42, 0.72, n2.a * 0.55 + n3.a * 0.25 + max(cv, closed) * 0.30 - 0.04)) * (0.92 + 0.16 * n3.g);
    if (uWinter + uDesert > 0.0) { float sn = smoothstep(0.10, -0.14, (e.a - 0.5) + (n3.g - 0.5) * 0.34 + (n2.b - 0.5) * 0.30 + (cv - 0.55) * 0.22 + closed * 0.25) * mix(0.75, 0.42, uDesert)
#ifdef HOLE
      * (1.0 - smoothstep(0.02, 0.4, vDeep))
#endif
      ; vec4 k = tl(p / 6.0, uRd.x, 6.0, 0); e.rgb = mix(e.rgb, k.rgb, sn); }
#ifdef HOLE
    e.rgb *= mix(1.0, 0.56, smoothstep(0.05, 0.75, vDeep));
#endif
    c = mix(c, e, b); dugK = b; if (b > 0.5) { if (mh > 0.5) keep(v, uRd2.x, M2, 1.5 + b, R2); else keep(u, uRd2.x, M1, 1.5 + b); relK = 1.0; }
  }
  float tr = dyn.a * smoothstep(0.2, 0.6, n3.b * 0.5 + 0.35) * (1.0 - 0.8 * dugK);
#ifdef HOLE
  tr = 0.0;
#endif
  if (tr > 0.02) { vec4 t = uWinter > 0.0 ? tl(p / 6.0, uRd.x, 6.0, 0) : tl(p / 6.0, uRd.x, 6.0, 0); put(c, t, tr * (uWinter > 0.0 ? 0.9 : 0.55)); }
  float bn = burn; if (bn > 0.01) {
    vec2 u = p / 6.0; vec4 t = tl(u, SCORCH, 6.0, 7); float nr = 1.0 - smoothstep(0.016, 0.05, length(gx)), hs = (t.a - 0.5) / uRg[int(SCORCH + 0.5)], w = mix(0.34, 0.15, nr); { vec2 e2 = vec2(lay(u + gx / 6.0, SCORCH, 6.0).a, lay(u + gy / 6.0, SCORCH, 6.0).a) - t.a; w = clamp(1.2 * length(e2) / uRg[int(SCORCH + 0.5)] * mix(0.5, 1.2, nr), w, 0.6); }
    float q = bn * 1.9 - 0.72 + (ink(p) - 0.5) * 1.7, b = smoothstep(-w, w, q + (hs - hRaw * 0.7) * mix(0.5, 1.2, nr) * (1.0 - dugK)) * smoothstep(0.0, 0.10, bn), deep = smoothstep(0.0, 0.9, q);
    // soot lies as a thin film over the ground beside it, thickest in the hollows, and ends in single specks
    float so = smoothstep(0.01, 0.42, bn) * smoothstep(0.34, 0.80, n3.r * 0.42 + n2.g * 0.26 + bn * 0.62 - hRaw * 0.45 * nr) * (1.0 - b); c.rgb *= mix(vec3(1.0), vec3(0.47, 0.44, 0.42), so * 0.85);
    t.rgb *= mix(vec3(1.7, 1.5, 1.3), vec3(1.0), deep); vec3 ch = c.rgb * mix(vec3(0.62, 0.58, 0.55), vec3(0.27, 0.26, 0.26), deep) + t.rgb * 0.22 * deep;
    c = mix(c, vec4(mix(t.rgb, ch, dugK), mix(t.a, c.a, dugK)), b * 0.95); if (b * (1.0 - dugK) > 0.55) keep(u, SCORCH, 6.0, 1.0 + b); }
  // wet banks
  float hgt = vW.y; if (uBank > -90.0) { wet = smoothstep(uBank + 0.55, uBank + 0.05, hgt + (n3.r - 0.5) * 0.2); c.rgb *= 1.0 - 0.45 * wet; rough = mix(rough, 0.35, wet); }
  vec3 aU = vec3(bestR.x, 0.0, bestR.y), aV = vec3(-bestR.y, 0.0, bestR.x); float steep = 0.0, inside = 0.0, cut = 0.0; // directions of the picture on the ground
#ifndef HOLE
  // floor of a hall in the mountain: worn slabs, sand drifts over them
  inside = clamp(-vCut * 1.6 - 0.15, 0.0, 1.0); if (inside > 0.01) { vec4 t = lay(p / 6.0, HALLF, 6.0); put(c, t, inside * smoothstep(0.75, 0.45, n2.r * 0.6 + n3.g * 0.4 - 0.25 * smoothstep(1.0, 0.4, inside))); keep(p / 6.0, HALLF, 6.0, 1.2 * inside); aU = vec3(bestR.x, 0.0, bestR.y); aV = vec3(-bestR.y, 0.0, bestR.x); }
  // cliffs: the picture is laid on from the side, so the beds of stone run level around the hill and nothing is smeared
  vec3 Ng = normalize(vN), wx = dFdx(vW), wy = dFdy(vW), Fg = normalize(cross(wx, wy)); Fg *= sign(Fg.y); if (abs(vCut) > 0.002) Ng = normalize(mix(Ng, Fg, min(1.0, abs(vCut) * 40.0))); /* where rock was cut away the smooth normal is that of the closed mountain, and the floor of a hall is level right up to its walls */ bool over = vN.y < -0.3; /* ceiling of a hall */ steep = over ? 1.0 : smoothstep(0.83, 0.70, Ng.y + (n3.g - 0.5) * 0.08); if (steep > 0.01) {
    bool xs = abs(Ng.x) > abs(Ng.z) * (0.75 + 0.5 * n2.r); vec2 u = over ? vW.xz : vec2(xs ? vW.z : vW.x, -vW.y); gx = over ? wx.xz : vec2(xs ? wx.z : wx.x, -wx.y); gy = over ? wy.xz : vec2(xs ? wy.z : wy.x, -wy.y); const float M = 7.0, M2 = 11.9; vec2 v = u / M; vec4 t = lay(v, CLIFF, M); float l = CLIFF, m = M;
    float mx = smoothstep(0.44, 0.56, texture(uNoise, u * vec2(0.013, 0.031)).g); if (mx > 0.01) { vec2 v2 = u / M2 + vec2(0.37, 0.18); t = mix(t, lay(v2, CLIFF, M2), mx); if (mx > 0.5) { v = v2; m = M2; } }
    float bed = texture(uNoise, vec2(u.x * 0.0031, vW.y * 0.047)).g, thin = texture(uNoise, vec2(u.x * 0.011 + 0.4, vW.y * 0.21)).r; t.rgb *= mix(0.70, 1.20, smoothstep(0.22, 0.78, bed * 0.65 + thin * 0.35)); t.rgb *= mix(vec3(1.0), vec3(1.06, 0.95, 0.86), smoothstep(0.5, 0.8, thin) * uDesert);
    if (uWinter > 0.5) t.rgb = mix(t.rgb, vec3(0.62, 0.66, 0.72), 0.75 * smoothstep(0.52, 0.72, Ng.y + (n3.b - 0.5) * 0.5));
    c = mix(c, t, steep); if (steep > 0.5) { bestUv = v; bestL = l; bestM = m; aU = xs && !over ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0); aV = over ? vec3(0.0, 0.0, 1.0) : vec3(0.0, -1.0, 0.0); relK = 1.5; tilt = vec2(0.0); } else { gx = wx.xz; gy = wy.xz; } }
  float grow = dFdx(vCut) * wx.y + dFdy(vCut) * wy.y; cut = smoothstep(0.04, 0.30, vCut) * max(smoothstep(0.45, 0.62, abs(normalize(cross(wx, wy)).y)), step(1e-9, grow)); // flat tops of the cut and the faces that rise from a floor
#ifdef HALLS
  if (vCut < 0.05 && max(abs(vCut), fwidth(vCut)) > 0.02) cut = max(cut, smoothstep(0.30, 0.50, hallD(p))); // behind the walls of a hall
#endif
#endif
  // close up a texel is wider than a pixel: the same ground once more, five times finer, keeps grain, grit and blades sharp. Meadows get long stalks at middle distance as well.
  float zm = bestM / 1024.0 / length(gx); vec2 fine = vec2(0.0); int bl = int(bestL + 0.5); float ms = DL[bl] == BLADES ? sw : 0.0, mf = ms * soft; // meadow of autumn or summer that nothing covers
  if (DL[bl] == BLADES) { grain(c, fine, bl, 2.2, 0.95 * smoothstep(0.34, 0.56, zm) * (1.0 - 0.65 * smoothstep(0.80, 1.40, zm))); }
  grain(c, fine, bl, 5.0, smoothstep(0.55, 1.20, zm));
  // relief
  vec3 N0 = normalize(vN), N = N0; float foot = max(dot(gx, gx), dot(gy, gy)) / (bestM * bestM), kr = 0.13 * relK * (1.0 + 0.3 * mf) * (1.0 - smoothstep(0.00003, 0.0009, foot));
  float micro = 1.0;
  if (kr > 0.002) {
    float st = clamp(sqrt(foot) * 1.2, 0.0010, 0.0035), h0, hx, hy, rg = uRg[bl]; hqL = hqOf(bestM); if (mf > 0.0) hqL = mix(hqL, lodOf(bestM) + 0.2, soft); h0 = hq(bestUv, bestL); hx = (hq(bestUv + vec2(st, 0.0), bestL) - h0) * rg; hy = (hq(bestUv + vec2(0.0, st), bestL) - h0) * rg; N = normalize(N0 - (aU * hx + aV * hy) * kr / (st * bestM) * 1.4);
    #ifdef SOFT_SHADOW
    float nr = relK * (1.0 - smoothstep(0.000004, 0.00006, foot)), sl = length(uSunDir.xz); if (nr > 0.02 && sl > 0.2 && steep < 0.5) { vec2 sd = uSunDir.xz / sl, du = vec2(dot(sd, bestR), dot(sd, vec2(-bestR.y, bestR.x))) / bestM; float up = uSunDir.y / sl, o = 0.0; for (int i = 0; i < 4; i++) { float d = i == 0 ? 0.010 : i == 1 ? 0.026 : i == 2 ? 0.055 : 0.105; o = max(o, (hq(bestUv + du * d, bestL) - h0) * rg * 0.182 - d * up); } micro = 1.0 - 0.72 * nr * smoothstep(0.0, 0.010, o); }
    #endif
  }
  N = normalize(N - vec3(tilt.x, 0.0, tilt.y) - aU * fine.x - aV * fine.y);
  float ao = shadeK * clamp(0.62 + 0.62 * c.a + mf * (1.2 * (c.a - 0.5) + 0.9 * (la - 0.5)), 0.0, 1.0) * mix(1.0, 0.947 + 0.105 * lk, mf) // between the tufts it is darker, above all where only the sky gives light
#ifdef HOLE
    * mix(1.0, 0.62, smoothstep(0.1, 0.8, vDeep));
#else
    * (0.55 + 0.45 * smoothstep(0.5, 0.64, dyn.r));
#endif
  c.rgb = mix(c.rgb, vec3(0.020, 0.016, 0.013) * (0.7 + 0.6 * c.a), cut); ao *= mix(1.0, 0.85, inside); // rock that was cut away to show the hall is nearly black
  vec3 V = uPersp > 0.5 ? normalize(uCamPos - vW) : uViewDir;
  float sun = max(shadowAt(vW, N0), 0.20 * inside) * micro; c.rgb *= mix(vec3(1.0), mix(GLOW, vec3(1.0), sun), ms);
  outColor = vec4(shade(c.rgb, N, V, vW, rough, 0.0, ao, sun, 0.0), 1.0); // the floor of an open hall gets a little daylight, else nobody would see who walks there
}`;
const DEPTH = MAPS + `out vec4 o; void main(){
#if !defined(HOLE) && !defined(SHELL)
  if (!beyond(vW.xz) && texture(tDyn, mapUv(vW.xz)).r < 0.5) discard;
#endif
  o = vec4(1.0); }`;

const WATER = /* glsl */`
in vec3 vW, vS; // vS: metres down the river, metres across from its middle, 1 = flowing, 0 = standing water
uniform sampler2D tBed; uniform float uBand, uLevel, uIce, uPxM; uniform vec3 uDeep, uShallow, uTone; uniform vec4 uWide; out vec4 outColor;
float bedAt(vec2 p){ return texture(tBed, ((p + uWide.x) / 2.4 + 0.5) / (uWide.z + 1.0)).r; }
void main(){
  vec2 p = vW.xz; float d = uLevel - bedAt(p); if (d < -0.05) discard;
  vec2 fl = uWind * 0.02 * uTime, q = vS.xy; float T = uTime, near = smoothstep(5.0, 22.0, uPxM); vec3 V = uPersp > 0.5 ? normalize(uCamPos - vW) : uViewDir;
  vec4 a = texture(uNoise, p * 0.055 + fl), b = texture(uNoise, p * 0.13 - fl * 1.7 + 0.4), c2 = texture(uNoise, p * 0.31 + fl.yx * 3.0);
  // flowing water: ripples drawn out along the current and carried down with it at a good metre a second
  vec4 f1 = texture(uNoise, vec2(q.x * 0.020 - T * 0.017, q.y * 0.075)), f2 = texture(uNoise, vec2(q.x * 0.080 - T * 0.090, q.y * 0.23 + 0.3)), f3 = texture(uNoise, vec2(q.x * 0.26 - T * 0.30, q.y * 0.62 + 0.7));
  vec2 g = mix((a.rg - 0.5) * 0.17 + (b.gb - 0.5) * 0.15 + (c2.rb - 0.5) * 0.12, (f1.gb - 0.5) * 0.10 + (f2.rg - 0.5) * 0.21 + (f3.rb - 0.5) * 0.17 + (c2.rb - 0.5) * 0.06, vS.z);   // close up the crests are thin sharp lines, not blots: the ridges of the noise, drawn out along the current; every layer fades before it gets finer than the picture
  vec4 f4 = texture(uNoise, mix(p * 0.55 + fl * 4.0, vec2(q.x * 0.42 - T * 0.44, q.y * 1.05 + 0.2), vS.z)), f5 = texture(uNoise, mix(p * 1.30 - fl * 6.0, vec2(q.x * 1.00 - T * 0.95, q.y * 2.30 + 0.6), vS.z)); float n1 = smoothstep(9.0, 26.0, uPxM), n2 = smoothstep(28.0, 75.0, uPxM);
  float w0 = mix(b.g, f3.b, vS.z), w1 = f4.r * 0.7 + f5.g * 0.3, w2 = f5.b * 0.75 + f4.a * 0.25; float cr = pow(1.0 - min(abs(w0 - 0.5) * 3.2, 1.0), 3.0) * 0.55 * n1 + pow(1.0 - min(abs(w1 - 0.5) * 3.4, 1.0), 4.0) * 0.75 * n1 + pow(1.0 - min(abs(w2 - 0.5) * 3.6, 1.0), 5.0) * 0.8 * n2; cr *= smoothstep(0.36, 0.62, mix(a.g, f2.a * 0.4 + f1.b * 0.6, vS.z)); g += vec2(0.11, 0.09) * (cr - 0.25) * n1;
  vec3 N = normalize(vec3(g.x, 1.0, g.y));
  float sh = shadowAt(vW, vec3(0.0, 1.0, 0.0)) * cloudAt(vW), k = 1.0 - exp(-max(d, 0.0) * 1.55); vec3 lit = uSunCol * max(mix(uSunDir.y, dot(N, uSunDir), 0.72), 0.0) * sh * 0.8 + uSkyCol * 0.9;
  vec3 body = mix(uShallow, uDeep, k) * (0.80 + 0.40 * mix(a.r, f1.r, vS.z)) * lit;
  // the sky breaks up in the waves: bright low down, dark overhead; the far bank stands in it upside down
  vec3 R = reflect(-V, N); vec2 aw = -normalize(V.xz + 1e-4); float bank = max(smoothstep(0.05, 0.45, bedAt(p + aw * 1.5 + g * 5.0) - uLevel), 0.62 * smoothstep(0.05, 0.45, bedAt(p + aw * 4.4 + g * 16.0) - uLevel));
  vec3 sky = uSkyCol * mix(1.55, 0.40, smoothstep(0.30, 0.86, R.y)); sky = mix(sky, sky.g * uTone, 0.72); sky = mix(sky, uShallow * (uSkyCol * 0.55 + uSunCol * 0.10), bank * 0.85); float fr = 0.055 + 0.945 * pow(1.0 - max(dot(N, V), 0.0), 3.3); vec3 col = body * (1.0 - fr) * (1.0 - 0.22 * bank) + sky * (fr * 0.95 + 0.012);
  // sun on the water: small sparks on ripples of their own, finer than the waves; the sum stays under 2.4, so it never starts to glow (post.js bloomFrom 2.7)
  vec3 H = normalize(uSunDir + V); vec4 r1 = texture(uNoise, p * 0.73 - fl * 5.0), r2 = texture(uNoise, p.yx * 1.61 + fl * 7.0); vec2 rp = g * 0.80 + ((r1.rg - 0.5) * 0.27 + (r2.ba - 0.5) * 0.24 * near); float nh = max(dot(normalize(vec3(rp.x, 1.0, rp.y)), H), 0.0);
  float gl = pow(nh, 420.0) * mix(0.14, 0.60, near) + pow(nh, 70.0) * 0.035; col += uSunCol * min(gl * sh, max(2.4 - max(col.r, max(col.g, col.b)), 0.0) / max(uSunCol.r, max(uSunCol.g, uSunCol.b)));
  col += (sky * 0.34 + lit * uShallow * 0.35) * cr * (1.0 - 0.6 * bank); vec4 fs = texture(uNoise, vec2(q.x * 0.052 - T * 0.047, q.y * 0.40 + (f1.r - 0.5) * 0.30)); float band = uBand * mix(smoothstep(0.44, 0.86, texture(uNoise, p * 0.019 + (a.rg - 0.5) * 0.20 + fl * 0.4).g), 0.30 * smoothstep(0.35, 0.85, f1.g) + (smoothstep(0.66, 0.73, fs.r) + 0.8 * smoothstep(0.69, 0.76, fs.b)) * smoothstep(0.42, 0.58, f1.b), vS.z); col = mix(col, vec3(0.66, 0.80, 0.80) * lit, band * smoothstep(0.15, 0.7, d)); // short light dashes on the current over soft patches, strong on the green rivers of the desert
  float edge = smoothstep(0.24, 0.02, d + (c2.g - 0.5) * 0.22), foam = edge * smoothstep(0.42, 0.62, b.r * 0.6 + c2.r * 0.4 + 0.1); col = mix(col, vec3(0.75, 0.78, 0.76) * (uSunCol * max(uSunDir.y, 0.0) * sh * 0.8 + uSkyCol), foam * 0.6);
  float al = clamp(0.30 + k * 0.75, 0.0, 0.97) * smoothstep(-0.05, 0.10, d);
  if (uIce > 0.0) { vec4 i1 = texture(uNoise, p * 0.055), i2 = texture(uNoise, p * 0.13 + 0.4); float ic = smoothstep(0.46, 0.60, i1.r * 0.5 + i2.b * 0.3 + smoothstep(0.9, 0.2, d) * 0.35) * uIce; vec3 iceC = vec3(0.70, 0.78, 0.84) * (0.85 + 0.3 * texture(uNoise, p * 0.31).r) * (uSunCol * max(uSunDir.y, 0.0) * sh * 0.85 + uSkyCol); col = mix(col, iceC, ic); al = mix(al, 0.97, ic); } // ice lies still, the water beside it goes on
  outColor = vec4((uHeat > 0.5 ? vec3(0.055 + 0.05 * min(dot(col, vec3(0.33)), 1.2), 0.0, 0.0) /* thermal picture: water shows the cold sky */ : col) * al, al);
}`;

// Fine grain close up: rows, joints and boot prints must not appear again in small, so these layers borrow the grain of another one. [layer, strength]
const FINE = { grass_autumn: ['grass_blades', .9], grass_green: ['grass_blades', .9], grass_dry: ['grass_blades', .9], concrete_slab: ['asphalt', .5], flagstone: ['asphalt', .5], old_floor: ['asphalt', .5], asphalt: ['asphalt', .7], field_furrow: ['soil', .7], field_crop: ['soil', .6], snow_furrow: ['snow', .8], snow_trampled: ['snow', .8], snow_patchy: ['snow', .8], sand_ripple: ['sand', .8], scorch: ['soil', .6], gravel_wash: ['gravel', .7], mud: ['soil', .5], rock_slab: ['rock', .7], rock_desert: ['rock', .7] };
// Ground beyond the edge: the generators give 120 m more on every side (docs/design/maps-contract.md 3); a map without it goes on flat for one cell
const wideOf = map => { const M = map.margin; if (M) return { m: M.m, B: Math.round(M.m / 2.4), C: M.C, N2: M.N2, H: M.H, surf: M.surf, ang: M.fang || M.fdir.map(v => Math.round(v * 31.875)), roadD: M.roadD, roadK: M.roadK }; return { m: 0, B: 0, C: map.C, N2: map.N2, H: map.H, surf: map.surf, ang: map.fang || map.fdir.map(v => Math.round(v * 31.875)), roadD: map.roadD, roadK: map.roadK }; };
// Fields are a layer of their own over the ground around them; the cells of 1.2 m alone would show as steps. pic: angle of the rows / PI, distance to the edge (128 = edge, 16 per metre, more = inside), kind of field + 1, tone (128 = plain). ground: the surfaces with every field filled up from its surroundings
function fieldsOf(W, plain) {
  const n = W.N2, Q = n * n, C = W.C, F = W.surf, is = new Uint8Array(256); is[S.FURROW] = is[S.CROP] = is[S.WHEAT] = 1; const pic = new Uint8Array(Q * 4), ground = Uint8Array.from(F), key = new Uint16Array(Q), list = new Int32Array(Q); let m = 0;
  for (let j = 0, q = 0; j < n; j++) for (let i = 0; i < n; i++, q++) if (is[F[q]]) { key[q] = 1 + W.ang[(j >> 1) * C + (i >> 1)] + 256 * F[q]; m++; } if (!m) return { pic, ground };
  for (let q = 2; q < Q - 2; q++) if (key[q] && key[q - 2] === key[q + 2] && key[q] !== key[q + 2] && key[q + 2] >> 8 === key[q] >> 8) list[q] = key[q + 2]; for (let q = 2; q < Q - 2; q++) if (list[q]) { key[q] = list[q]; list[q] = 0; } // single cells with another angle
  for (let j = 0, q = 0; j < n; j++) for (let i = 0; i < n; i++, q++) if (key[q] && (i < n - 1 && key[q + 1] && key[q + 1] !== key[q] || j < n - 1 && key[q + n] && key[q + n] !== key[q])) list[q] = 1; for (let q = 0; q < Q; q++) if (list[q]) { key[q] = 0; list[q] = 0; } // a balk between fields that touch
  for (let q0 = 0; q0 < Q; q0++) { if (!key[q0] || pic[q0 * 4 + 2]) continue; const k = key[q0]; let a = 0, e = 1, X = 0, Y = 0, XX = 0, XY = 0, YY = 0; list[0] = q0; pic[q0 * 4 + 2] = F[q0] + 1; const add = q => { if (key[q] === k && !pic[q * 4 + 2]) { pic[q * 4 + 2] = F[q] + 1; list[e++] = q; } };
    while (a < e) { const q = list[a++], i = q % n, j = (q / n) | 0; X += i; Y += j; XX += i * i; XY += i * j; YY += j * j; if (i) add(q - 1); if (i < n - 1) add(q + 1); if (j) add(q - n); if (j < n - 1) add(q + n); }
    let an = (k - 1) & 255; if (e < 330 && !plain) { const xx = XX / e - (X / e) ** 2, yy = YY / e - (Y / e) ** 2, xy = XY / e - X * Y / e / e, r = Math.hypot(xx - yy, 2 * xy); if (xx + yy + r > 1.6 * (xx + yy - r)) an = Math.round((Math.atan2(2 * xy, xx - yy) / 2 / Math.PI + 1) * 255) % 255; } // small plots: rows along the longer side
    const tone = plain ? 128 : 1 + (Math.imul(q0 + 77, 0x9E3779B1) >>> 24) % 126 * 2; for (a = 0; a < e; a++) { pic[list[a] * 4] = an; pic[list[a] * 4 + 3] = tone; } }
  const D = new Float32Array(Q).fill(99), E = new Float32Array(Q), near = (q, r, d) => { if (key[q] === key[r] && D[r] + d < D[q]) D[q] = D[r] + d; };
  for (let j = 1; j < n - 1; j++) for (let i = 1, q = j * n + 1; i < n - 1; i++, q++) { const k = key[q]; if (key[q - 1] !== k || key[q + 1] !== k || key[q - n] !== k || key[q + n] !== k) D[q] = .5; else if (key[q - n - 1] !== k || key[q - n + 1] !== k || key[q + n - 1] !== k || key[q + n + 1] !== k) D[q] = .71; }
  for (let j = 1; j < n - 1; j++) for (let i = 1, q = j * n + 1; i < n - 1; i++, q++) { near(q, q - 1, 1); near(q, q - n, 1); near(q, q - n - 1, 1.414); near(q, q - n + 1, 1.414); } for (let j = n - 2; j > 0; j--) for (let i = n - 2, q = j * n + i; i > 0; i--, q--) { near(q, q + 1, 1); near(q, q + n, 1); near(q, q + n + 1, 1.414); near(q, q + n - 1, 1.414); }
  for (let q = 0; q < Q; q++) D[q] = Math.min(6.6, D[q]) * (key[q] ? 1 : -1); for (let k = 0; k < 2; k++) for (const [s, A, B] of [[1, D, E], [n, E, D]]) for (let q = 0; q < Q; q++) B[q] = (A[Math.max(0, q - s)] + 2 * A[q] + A[Math.min(Q - 1, q + s)]) / 4;
  let e = 0; for (let q = 0; q < Q; q++) { pic[q * 4 + 1] = Math.max(0, Math.min(255, Math.round(128 + D[q] * 19.2))); if (key[q]) list[e++] = q; }
  const flood = (deep, free, copy) => { let a = 0; for (let k = 0; k < deep && a < e; k++) for (const end = e; a < end; a++) { const q = list[a], i = q % n; for (const r of [i ? q - 1 : -1, i < n - 1 ? q + 1 : -1, q - n, q + n]) if (r >= 0 && r < Q && free(r)) { copy(q, r); list[e++] = r; } } };
  flood(4, r => !pic[r * 4 + 2], (q, r) => { pic[r * 4] = pic[q * 4]; pic[r * 4 + 2] = pic[q * 4 + 2]; pic[r * 4 + 3] = pic[q * 4 + 3]; }); // the ground beside a field knows it too, for the ragged edge
  e = 0; for (let q = 0; q < Q; q++) if (is[F[q]]) ground[q] = 255; else list[e++] = q; flood(1e9, r => ground[r] === 255, (q, r) => { ground[r] = ground[q]; }); for (let q = 0; q < Q; q++) if (ground[q] === 255) ground[q] = S.MEADOW;
  return { pic, ground };
}
// The middle line of the nearest road as every cell beside it sees it: distance to it with its side (16 per metre around 128, 0 = no road near), its direction (/ PI), half the width of the road (32 per metre), its kind
function middleLines(W, roads) {
  const n = W.N2, D = new Float32Array(n * n).fill(1e9), O = new Uint8Array(n * n * 4); for (const r of roads) { const P = r.pts, h = r.w / 2, hb = Math.min(255, Math.round(h * 32)), m = h + 3.4; for (let k = 0; k < P.length - 1; k++) { const ax = P[k][0] + W.m, ay = P[k][1] + W.m, dx = P[k + 1][0] - P[k][0], dy = P[k + 1][1] - P[k][1], l = dx * dx + dy * dy; if (l < 1e-6) continue; const e = Math.sqrt(l), an = ((Math.atan2(dy, dx) / Math.PI) % 1 + 1) % 1, back = Math.sin(an * Math.PI) * dy + Math.cos(an * Math.PI) * dx < 0 ? -1 : 1, i0 = Math.max(0, Math.floor((Math.min(ax, ax + dx) - m) / 1.2)), i1 = Math.min(n - 1, Math.floor((Math.max(ax, ax + dx) + m) / 1.2)), j0 = Math.max(0, Math.floor((Math.min(ay, ay + dy) - m) / 1.2)), j1 = Math.min(n - 1, Math.floor((Math.max(ay, ay + dy) + m) / 1.2));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = (i + .5) * 1.2 - ax, y = (j + .5) * 1.2 - ay, t = Math.max(0, Math.min(1, (x * dx + y * dy) / l)), d = Math.hypot(x - dx * t, y - dy * t) - h, q = j * n + i; const v = d < .3 ? d - 100 * r.kind : d; if (v < D[q] && d < 3.3) { D[q] = v; /* on the road itself the one on top counts */ O[q * 4] = Math.max(1, Math.min(255, Math.round(128 + (dx * y - dy * x) / e * back * 16))); O[q * 4 + 1] = Math.round(an * 255); O[q * 4 + 2] = hb; O[q * 4 + 3] = r.kind; } } } }
  return O;
}
export class Terrain {
  constructor(gfx, map) {
    this.g = gfx; this.map = map; const W = this.wide = wideOf(map); const { C, N, N2, size } = map, th = THEME[map.theme]; this.th = th; this.group = new THREE.Group(); gfx.scene.add(this.group);
    gfx.U.uMap.value.set(size, size, 1 / size, 1 / size); gfx.landAt = map.hAt ? (x, z) => map.hAt(x, z) : null; // for the box of the shadows
    const tex = (d, w, h, fmt, type, lin) => { const t = new THREE.DataTexture(d, w, h, fmt, type); t.minFilter = t.magFilter = lin ? THREE.LinearFilter : THREE.NearestFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.generateMipmaps = false; t.needsUpdate = true; return t; };
    const FL = fieldsOf(W, !map.opt); this.tSurf = tex(FL.ground, W.N2, W.N2, THREE.RedFormat, THREE.UnsignedByteType, false); this.tField = tex(FL.pic, W.N2, W.N2, THREE.RGBAFormat, THREE.UnsignedByteType, true); this.tFdir = tex(W.ang, W.C, W.C, THREE.RedFormat, THREE.UnsignedByteType, false);
    const RP = roadPicture(map); this.tRoad = tex(RP, W.N2, W.N2, THREE.RGBAFormat, THREE.UnsignedByteType, true); this.roadD = new Uint8Array(W.N2 * W.N2); for (let i = 0, k = 0; i < this.roadD.length; i++, k += 4) this.roadD[i] = Math.min(RP[k], RP[k + 1], RP[k + 2]); /* for the plants: nothing grows on the rounded corners */ this.tMoist = SWARD[map.theme] || map.theme === 'desert' ? tex(moisture(map, W), W.N2, W.N2, THREE.RedFormat, THREE.UnsignedByteType, true) : tex(new Uint8Array(4), 1, 1, THREE.RedFormat, THREE.UnsignedByteType, true); this.tLine = tex(middleLines(W, (map.margin?.roads?.length ? map.margin.roads : map.roads) || []), W.N2, W.N2, THREE.RGBAFormat, THREE.UnsignedByteType, false); void N2;
    this.hf = new Uint16Array((C + 1) * (C + 1)); for (let i = 0; i < this.hf.length; i++) this.hf[i] = THREE.DataUtils.toHalfFloat(map.H[i]); this.tHeight = tex(this.hf, C + 1, C + 1, THREE.RedFormat, THREE.HalfFloatType, true); this.wet = !!(map.rivers?.length || map.lakes?.length); this.tBed = tex(Uint16Array.from(W.H, v => THREE.DataUtils.toHalfFloat(v)), W.C + 1, W.C + 1, THREE.RedFormat, THREE.HalfFloatType, true); // the ground as it was at the start, beyond the edge too: beds of rivers, grass outside
    if (gfx.post) gfx.post.params.edge = this.rim();
    this.dyn = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) this.dyn[i * 4] = 255; this.tDyn = tex(this.dyn, N, N, THREE.RGBAFormat, THREE.UnsignedByteType, true);
    const T = TINT[map.theme] || {}, tn = id => T[id] || [1, 1, 1], sf = []; for (let i = 0; i < 16; i++) { const id = SURF[i]?.id || 'meadow', s = th[id], c = tn(id); sf.push(new THREE.Vector4(s[0], s[1], s[2], SWARD[map.theme]?.[id] || 0), new THREE.Vector4(c[0], c[1], c[2], s[3])); } const rt = ['track', 'rut', 'road', 'tar', 'spoil', 'deep', 'shoulder', 'scorch'].map(id => new THREE.Vector3(...(T.road?.[id] || [1, 1, 1]))), lt = Array.from({ length: GROUND.length }, (_, i) => new THREE.Vector3(...(T.layer?.[i] || [1, 1, 1])));
    const HR = rects(map);
    const defines = { NL: GROUND.length, S_FURROW: S.FURROW, S_CROP: S.CROP, S_WHEAT: S.WHEAT, S_ASPHALT: S.ASPHALT, S_CONCRETE: S.CONCRETE, SCORCH: G.scorch.toFixed(1), CLIFF: (map.theme === 'desert' ? G.rock_desert : G.rock_slab).toFixed(1), HALLF: G.old_floor.toFixed(1), ...(HR.length ? { HALLS: HR.length } : {}), BLADES: G.grass_blades.toFixed(1), STRAWL: G.grass_dry.toFixed(1), STRAWC: `vec3(${albedoFor(STRAW, map.theme).map(v => v.toFixed(4)).join()})`, DETAIL: GROUND.map((g, i) => (G[FINE[g[0]]?.[0]] ?? i).toFixed(1)).join(), DETAILK: GROUND.map(g => (FINE[g[0]]?.[1] ?? .8).toFixed(2)).join() };
    const gm = gfx.means?.ground?.[th.earth] || [.14, .09, .055], own = lt[th.earth] || { x: 1, y: 1, z: 1 }; rt[4].set(...albedoFor(ROAD[map.theme].spoil, map.theme).map((v, i) => v * 1.12 / Math.max(.004, gm[i] * [own.x, own.y, own.z][i]))); // dug earth: relief and small shadows darken it a little, hence 1.12
    this.uniforms = { uWide: { value: new THREE.Vector4(W.m, 1 / (size + 2 * W.m), W.C, W.N2) }, tDyn: { value: this.tDyn }, tRoad: { value: this.tRoad }, tLine: { value: this.tLine }, tMoist: { value: this.tMoist }, tSurf: { value: this.tSurf }, tFdir: { value: this.tFdir }, tField: { value: this.tField }, tHeight: { value: this.tHeight }, uSf: { value: sf }, uRt: { value: rt }, uLt: { value: lt }, uRd: { value: new THREE.Vector4(th.track, th.rut, th.road, th.tar) }, uRd2: { value: new THREE.Vector4(th.earth, th.earthDark, th.shoulder, 0) }, uGrid: { value: new THREE.Vector2(N, N) }, uWinter: { value: map.theme === 'winter' ? 1 : 0 }, uDesert: { value: map.theme === 'desert' ? 1 : 0 }, uBank: { value: this.wet ? map.waterLevel : -99 } };
    if (HR.length) this.uniforms.uHall = { value: HR.flatMap(([x, y, c, s, a, b]) => [new THREE.Vector4(x, y, c, s), new THREE.Vector4(a, b, 0, 0)]) };
    this.defines = defines; this.mat = gfx.custom({ vertex: VERT, fragment: 'uniform float uBank;\n' + FRAG, depthFragment: DEPTH, defines, uniforms: this.uniforms }); this.holeMat = gfx.custom({ vertex: VERT, fragment: 'uniform float uBank;\n' + FRAG, depthFragment: DEPTH, defines: { ...defines, HOLE: 1 }, uniforms: this.uniforms }); // the same ground, but it also covers what is cut out of the map
    this.build(); if (this.wet) this.buildWater();
  }
  dispose() { for (const t of [this.tSurf, this.tField, this.tFdir, this.tRoad, this.tMoist, this.tLine, this.tHeight, this.tBed, this.tDyn]) t.dispose(); }
  // A field track that comes into being during the battle (sim/economy.js: the way to a new base). It goes into the two pictures the ground knows its roads from and looks like those that were always there. P = middle line, w = width
  track(P, w) {
    const W = this.wide, n = W.N2, R = this.tRoad.image.data, O = this.tLine.image.data, h = w / 2, hb = Math.min(255, Math.round(h * 32)), m = h + 6.3, f = v => Math.max(0, Math.min(n - 1, Math.floor(v / 1.2))); for (let k = 0; k < P.length - 1; k++) { const ax = P[k][0] + W.m, ay = P[k][1] + W.m, dx = P[k + 1][0] - P[k][0], dy = P[k + 1][1] - P[k][1], l = dx * dx + dy * dy; if (l < 1e-6) continue; const e = Math.sqrt(l), an = ((Math.atan2(dy, dx) / Math.PI) % 1 + 1) % 1, back = Math.sin(an * Math.PI) * dy + Math.cos(an * Math.PI) * dx < 0 ? -1 : 1;
      for (let j = f(Math.min(ay, ay + dy) - m); j <= f(Math.max(ay, ay + dy) + m); j++) for (let i = f(Math.min(ax, ax + dx) - m); i <= f(Math.max(ax, ax + dx) + m); i++) { const x = (i + .5) * 1.2 - ax, y = (j + .5) * 1.2 - ay, t = Math.max(0, Math.min(1, (x * dx + y * dy) / l)), d = Math.hypot(x - dx * t, y - dy * t) - h, q = j * n + i, c = q * 4, v = Math.max(0, Math.min(255, Math.round(128 + 20 * d))); if (v < R[c]) R[c] = v; if (v < this.roadD[q]) this.roadD[q] = v; if (d >= 3.3) continue;
        const o = O[c] ? Math.abs(O[c] - 128) / 16 - O[c + 2] / 32 : 99, was = o < .3 ? o - 100 * O[c + 3] : o; if ((d < .3 ? d - 100 : d) < was) { O[c] = Math.max(1, Math.min(255, Math.round(128 + (dx * y - dy * x) / e * back * 16))); O[c + 1] = Math.round(an * 255); O[c + 2] = hb; O[c + 3] = 1; } } }
    this.tRoad.needsUpdate = this.tLine.needsUpdate = true;
  }
  // fog beyond the edge (post.js): where it begins, where nothing is seen any more (metres past the edge), height of the plane it lies on, thickness
  rim() { const W = this.wide, n = W.C + 1, b = W.B; if (!W.m) return [2, 32, 0, 12]; const h = []; for (let i = b; i <= W.C - b; i += 4) for (const q of [b * n + i, (W.C - b) * n + i, i * n + b, i * n + W.C - b]) h.push(W.H[q]); return [30, 106, h.sort((a, b) => a - b)[h.length >> 1], 24]; }
  h(x, y) { return this.map.hAt(x, y); }
  // height of a grid point, i and j count cells of 2.4 m from the corner of the map and go on beyond its edge
  at = (i, j) => { const { C, H } = this.map, W = this.wide; if (i >= 0 && j >= 0 && i <= C && j <= C) { const q = j * (C + 1) + i, L = this.hall; return L && L.low[q] < H[q] ? L.low[q] : H[q]; } const k = W.C, a = Math.max(0, Math.min(k, i + W.B)), b = Math.max(0, Math.min(k, j + W.B)); return W.H[b * (k + 1) + a]; };
  build() {
    const { C } = this.map, B = this.wide.B || 16, Q = 48, at = this.at; this.chunks = []; const K = this.map.block ? new Cliffs(this.map, { ...this.wide, water: this.map.margin ? this.map.margin.water : this.map.water }) : null; this.cliff = K?.any ? K : null; if (K?.any) this.mat.side = this.mat.depth.side = THREE.DoubleSide; /* a fold of rock may show its back */ this.scree = K?.any ? scree(this.map, K) : [];
    for (let cj = -B; cj < C + B; cj += Q) for (let ci = -B; ci < C + B; ci += Q) {
      const w = Math.min(Q, C + B - ci), h = Math.min(Q, C + B - cj), n = (w + 1) * (h + 1), pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), idx = new Uint16Array(w * h * 6);
      let k = 0; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = j * (w + 1) + i, b = a + 1, c = a + w + 1, d = c + 1; if ((i + j) & 1) { idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d; } else { idx[k++] = a; idx[k++] = c; idx[k++] = d; idx[k++] = a; idx[k++] = d; idx[k++] = b; } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('aN', g.attributes.normal); g.setIndex(new THREE.BufferAttribute(idx, 1)); const m = new THREE.Mesh(g, this.mat); m.renderOrder = 2; /* after everything that stands on it: what hides the ground need not be coloured twice */ m.matrixAutoUpdate = false; const ch = { ci, cj, w, h, mesh: m, at }; this.fill(ch); this.chunks.push(ch); this.group.add(m); this.g.cast(m); if (this.cliff) this.rock(ch);
    }
  }
  // the cliffs of a chunk (cliffs.js): a mesh of their own over buffers that all chunks share
  rock(ch) {
    const K = this.cliff, n = K.count(ch.ci, ch.cj, ch.w, ch.h); if (!n) return; const g = new THREE.BufferGeometry(), I = K.index(ch.ci, ch.cj, ch.w, ch.h), A = new Uint32Array(n), p = K.pos.array, a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; A.set(I); for (const v of I) for (let e = 0; e < 3; e++) { const x = p[v * 3 + e]; if (x < a[e]) a[e] = x; if (x > b[e]) b[e] = x; }
    g.setAttribute('position', K.pos); g.setAttribute('normal', K.nor); g.setAttribute('aN', K.nor); g.setIndex(new THREE.BufferAttribute(A, 1)); g.setDrawRange(0, I.length); const c = I.length ? new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2) : new THREE.Vector3(ch.ci * 2.4, 0, ch.cj * 2.4); g.boundingSphere = new THREE.Sphere(c, I.length ? Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2 + 2 : 120); const m = ch.rock = new THREE.Mesh(g, this.mat); m.renderOrder = 2; m.matrixAutoUpdate = false; this.group.add(m); this.g.cast(m);
  }
  // cells of a mountain that is cut open go back to the grid and return (render/mountain.js)
  recliff([i0, j0, i1, j1]) { for (const c of this.chunks) if (i1 >= c.ci && i0 <= c.ci + c.w && j1 >= c.cj && j0 <= c.cj + c.h && c.rock) { const g = c.rock.geometry, I = this.cliff.index(c.ci, c.cj, c.w, c.h); g.index.array.set(I); g.index.needsUpdate = true; g.setDrawRange(0, I.length); } this.refill(i0, j0, i1, j1); }
  // hall (render/mountain.js): { low, dug, lid, top } over the grid of the map: height the rock is cut down to while a hall is open; 1 = floor of a hall, 2 = lowered to the floor while it is open; cells under the closed skin; surface of the closed mountain
  fill({ ci, cj, w, h, mesh, at }, R = null) { const p = mesh.geometry.attributes.position, n = mesh.geometry.attributes.normal, L = this.hall, { C, H } = this.map, i0 = R ? Math.max(0, R[0] - ci) : 0, j0 = R ? Math.max(0, R[1] - cj) : 0, i1 = R ? Math.min(w, R[2] - ci) : w, j1 = R ? Math.min(h, R[3] - cj) : h; for (let j = j0; j <= j1; j++) for (let i = i0, k = j * (w + 1) + i0; i <= i1; i++, k++) { const x = ci + i, y = cj + j; p.array[k * 3] = x * 2.4; p.array[k * 3 + 1] = at(x, y); p.array[k * 3 + 2] = y * 2.4; let at_ = at, c = 0; if (L && x >= 0 && y >= 0 && x <= C && y <= C) { const q = y * (C + 1) + x, d = H[q] - L.low[q]; if (L.dug[q] === 1) c = -127; else if (d > 0) c = L.dug[q] ? -127 : Math.min(127, d * 90); else at_ = L.top; } n.array[k * 4 + 3] = c; const dx = (at_(x - 1, y) - at_(x + 1, y)) / 4.8, dz = (at_(x, y - 1) - at_(x, y + 1)) / 4.8, l = 1 / Math.sqrt(dx * dx + 1 + dz * dz); n.array[k * 4] = dx * l * 127; n.array[k * 4 + 1] = l * 127; n.array[k * 4 + 2] = dz * l * 127; } const K = this.cliff; p.needsUpdate = n.needsUpdate = true; if (L || K) { // diagonals of the cells: chequered, but along the edge of cut rock, else that edge would be a saw
      const X = mesh.geometry.index, I = X.array, P = p.array, A = n.array; for (let j = j0; j < j1; j++) for (let i = i0, k = (j * w + i0) * 6; i < i1; i++, k += 6) { const a = j * (w + 1) + i, b = a + 1, c = a + w + 1, d = c + 1, e = Math.abs(P[a * 3 + 1] - P[d * 3 + 1]) - Math.abs(P[b * 3 + 1] - P[c * 3 + 1]), s = Math.abs(e) > .6 && (A[a * 4 + 3] | A[b * 4 + 3] | A[c * 4 + 3] | A[d * 4 + 3]) ? e > 0 : (i + j) & 1; I[k] = a; I[k + 1] = c; I[k + 2] = s ? b : d; I[k + 3] = s ? b : a; I[k + 4] = s ? c : d; I[k + 5] = s ? d : b; const x = ci + i, y = cj + j, q = y * (C + 1) + x; if (K && K.on(x, y)) I[k] = I[k + 1] = I[k + 2] = I[k + 3] = I[k + 4] = I[k + 5] = a; else if (L && x >= 0 && y >= 0 && x < C && y < C && L.lid[q]) { /* under the closed skin of a mountain: only the floor of the hall; the rock around it is a mesh of its own (Mountain.sides), here it would stick out of a torn cliff */ const f = v => L.dug[q + (v === b || v === d ? 1 : 0) + (v === c || v === d ? C + 1 : 0)] === 1; for (const e of [k, k + 3]) if (f(I[e]) + f(I[e + 1]) + f(I[e + 2]) < 3) I[e] = I[e + 1] = I[e + 2] = a; } } X.needsUpdate = true; } if (!R) mesh.geometry.computeBoundingSphere(); }
  refill(i0, j0, i1, j1) { for (const c of this.chunks) if (i1 >= c.ci && i0 <= c.ci + c.w && j1 >= c.cj && j0 <= c.cj + c.h) this.fill(c, [i0, j0, i1, j1]); } // grid points i0..i1, j0..j1 only
  // the same ground as a skin of its own (closed mountains), with another picture of surfaces
  skin(uniforms, side = THREE.FrontSide) { return this.g.custom({ vertex: VERT, fragment: 'uniform float uBank;\n' + FRAG, depthFragment: DEPTH, defines: { ...this.defines, SHELL: 1 }, uniforms: { ...this.uniforms, ...uniforms }, side }); }
  // Terrain heights changed inside this rectangle (metres): rebuild the touched chunks.
  heightsChanged(x0, y0, x1, y1) { const { C } = this.map; for (const c of this.chunks) if (x1 / 2.4 + 2 >= c.ci && x0 / 2.4 - 2 <= c.ci + c.w && y1 / 2.4 + 2 >= c.cj && y0 / 2.4 - 2 <= c.cj + c.h) this.fill(c); for (let i = 0; i < this.hf.length; i++) this.hf[i] = THREE.DataUtils.toHalfFloat(this.map.H[i]); this.tHeight.needsUpdate = true; }
  // Where a point lies in the river: metres downstream, metres across, 1 in the river and 0 in a lake
  course() {
    const L = (this.map.rivers || []).map(r => { const P = r.pts || [], S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return { P, S, w: r.w || 24 }; }).filter(r => r.P.length > 1);
    return (x, y) => { let best = 1e9, s = x, t = y, w = 0; for (const { P, S, w: W } of L) for (let i = 1; i < P.length; i++) { const [ax, ay] = P[i - 1], ux = P[i][0] - ax, uy = P[i][1] - ay, l2 = ux * ux + uy * uy || 1, first = i === 1, last = i === P.length - 1; let k = ((x - ax) * ux + (y - ay) * uy) / l2; k = Math.max(first ? -1e3 : 0, Math.min(last ? 1e3 : 1, k)); const dx = x - ax - ux * k, dy = y - ay - uy * k, d = dx * dx + dy * dy; if (d < best) { best = d; const l = Math.sqrt(l2); s = S[i - 1] + k * l; t = (ux * (y - ay) - uy * (x - ax)) / l; w = W; } } const e = Math.sqrt(best) - w / 2; return [s, t, w ? 1 - Math.min(1, Math.max(0, (e - 3) / 9)) : 0]; };
  }
  buildWater() {
    const { C, waterLevel: lv, theme } = this.map, B = this.wide.B, at = this.at, pos = [], flow = [], idx = [], n = C + 2 * B + 1, id = new Int32Array(n * n).fill(-1), run = this.course(), corner = (i, j) => { const k = (j + B) * n + i + B; if (id[k] < 0) { id[k] = pos.length / 3; pos.push(i * 2.4, lv, j * 2.4); flow.push(...run(i * 2.4, j * 2.4)); } return id[k]; };
    for (let j = -B; j < C + B; j++) for (let i = -B; i < C + B; i++) if (Math.min(at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)) < lv + .05) { const a = corner(i, j), b = corner(i + 1, j), c = corner(i + 1, j + 1), d = corner(i, j + 1); idx.push(a, c, b, a, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(flow, 3)); g.setIndex(idx); g.computeBoundingSphere(); const c = { autumn: [[.055, .085, .075], [.20, .22, .15]], summer: [[.05, .095, .085], [.19, .24, .16]], winter: [[.045, .07, .09], [.20, .25, .27]], desert: [[.01, .185, .195], [.15, .39, .34]] }[theme];
    const m = this.g.custom({ vertex: 'in vec3 aS; out vec3 vW, vS; void main(){ vW = position; vS = aS; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }', fragment: WATER, transparent: true, premultipliedAlpha: true, uniforms: { tBed: { value: this.tBed }, uBand: { value: { desert: .5, winter: 0 }[theme] ?? .16 }, uLevel: { value: lv }, uIce: { value: theme === 'winter' ? 1 : 0 }, uDeep: { value: new THREE.Vector3(...c[0]) }, uShallow: { value: new THREE.Vector3(...c[1]) }, uTone: { value: new THREE.Vector3(...({ winter: [.74, 1, 1.12], desert: [.70, 1.05, .98] }[theme] || [.80, 1, .94])) }, uWide: this.uniforms.uWide } });
    m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; this.water = new THREE.Mesh(g, m); this.water.renderOrder = 5; this.group.add(this.water);
  }
  // Dynamic map (0.6 m): r = trench distance (128 = wall, 2 cm per step, < 128 inside), g = bare earth, b = burnt, a = trampled
  dirty(x0, y0, x1, y1) { const r = this.rect; if (!r) this.rect = [x0, y0, x1, y1]; else { r[0] = Math.min(r[0], x0); r[1] = Math.min(r[1], y0); r[2] = Math.max(r[2], x1); r[3] = Math.max(r[3], y1); } }
  flush() { if (this.rect) { this.tDyn.needsUpdate = true; this.rect = null; } }
}
