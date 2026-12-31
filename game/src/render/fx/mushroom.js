// The cloud of the big bomb: a ball of fire that rises, opens into a ring that rolls into itself, and draws a stem out of the dust below; a wall of dust runs outwards over the ground.
// One body that the shader walks through along every line of sight, as with the smoke banks (cloud.js): so it is sharp at every zoom, never repeats, is lit by the sun, by its own embers and by what burns
// below, throws its shadow over the land and ends softly at houses and trees. Its big shapes are a few smooth bodies worked out here, its billows are the heads of smoke of cloud.js, laid around the ring:
// the pattern turns with it, comes up in the middle, rolls outwards over the top and is drawn in again below.
//
//   const m = mushrooms.add({ x, y, z, k: 1 })      foot, size (1: about 90 m high and wide, stands for 75 s). m.t: its age, m.s: its shape now
import * as THREE from 'three';
import { COMMON } from '../shaders.js';
import { SUNNY } from './cloud.js';
import { FIRE } from './shader.js';

const MAX = 2, FT = 48, REACH = 400, clamp = (x, a, b) => x < a ? a : x > b ? b : x, ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, E = (t, T, p = 1) => t <= 0 ? 0 : 1 - Math.exp(-Math.pow(t / T, p));
const NAMES = ['mA', 'mC', 'mD', 'mS', 'mK', 'mH', 'mL', 'mM', 'mQ', 'mR', 'mV'];

// Endless block of 128 x 128 x 128 texels, twice as fine as that of the smoke banks and with half floats: this cloud is so big that steps of a 256th would show. r, g: heads of smoke, 4 and 8 to a side.
// Made in small pieces (yield), the siren leaves time enough
const HN = 128, half = (() => { const f = new Float32Array(1), u = new Uint32Array(f.buffer); return v => { f[0] = v; const x = u[0], e = (x >>> 23 & 255) - 112; return e <= 0 ? 0 : e << 10 | x >>> 13 & 1023; }; })();
let block = null, work = null;
function* heads() {
  const out = new Uint16Array(HN ** 3 * 2), D = new Float32Array(HN ** 3), M = HN - 1; let s = 77123; const rnd = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  for (const [ch, K] of [[0, 4], [1, 8]]) {
    const C = HN / K, cut = new Uint32Array(1024); D.fill(0); for (let i = 0; i < K ** 3; i++) { // heads thrown at random, one to a cell, each kept where it stands highest
      const X = ((i % K) + rnd()) * C, Y = ((i / K | 0) % K + rnd()) * C, Z = ((i / K / K | 0) + rnd()) * C, r = .78 + .34 * rnd(), R = r * C, q = r * r; for (let z = Math.ceil(Z - R - .5); z + .5 < Z + R; z++) for (let y = Math.ceil(Y - R - .5); y + .5 < Y + R; y++) { const h = q - ((z + .5 - Z) ** 2 + (y + .5 - Y) ** 2) / C / C, o = ((z & M) * HN + (y & M)) * HN; if (h > 0) for (let x = Math.ceil(X - R - .5); x + .5 < X + R; x++) { const e = h - ((x + .5 - X) / C) ** 2, k = o + (x & M); if (e > D[k]) D[k] = e; } }
      if (!ch || i % 8 === 7) yield;
    }
    for (let i = 0; i < D.length; i++) { D[i] = Math.sqrt(D[i]); cut[Math.min(1023, D[i] * 850 | 0)]++; if (i % 262144 === 0) yield; } let lo = 0, hi = 1023; for (let n = 0; n < D.length * .015;) n += cut[lo++]; for (let n = 0; n < D.length * .01;) n += cut[hi--]; lo /= 850; hi /= 850; yield; for (let i = 0; i < D.length; i++) { out[i * 2 + ch] = half(clamp((D[i] - lo) / (hi - lo), 0, 1)); if (i % 262144 === 0) yield; }
  }
  const t = new THREE.Data3DTexture(out, HN, HN, HN); t.format = THREE.RGFormat; t.type = THREE.HalfFloatType; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.unpackAlignment = 4; t.needsUpdate = true; block = t;
}

const BODY = COMMON + /* glsl */`
precision highp sampler3D; uniform sampler3D uHeads; uniform sampler2D uFoot; uniform float uPxM; // endless block of heads of smoke; height of the ground around the foot
// mA foot x, y, z, size | mC ring: radius, thickness, height, how flat | mD how far it has turned, the small billows, what has come up in the middle, metres until the pattern repeats | mS stem: radius, how far it has risen, top, how much of it is left
// mK wall of dust: radius, height, how much, how far it has rolled | mH heat, how much of it is crust, how grey, wear | mL lean x, z, times the pattern goes round, how long ago | mM height of the billows: cap, stem, dust, number | mQ pattern of stem and dust: metres, times round | mR, mV veils of mist around the column: height, from, to, how much
uniform vec4 ${NAMES.join(', ')};
#define TAU 6.2831853
float smax(float a, float b, float k){ float h = max(k - abs(a - b), 0.0) / k; return max(a, b) + h * h * k * 0.25; }
vec2 turn(vec2 v, float a){ float c = cos(a), s = sin(a); return vec2(v.x * c - v.y * s, v.x * s + v.y * c); }
vec3 foot(vec3 p, out float r){ vec3 q = p - mA.xyz; float h = clamp(q.y / max(mC.z - mC.y * 1.1, 1.0), 0.0, 1.0); q.xz -= mL.xy * h * sqrt(h); r = length(q.xz); return q; }
float ground(vec2 q){ return textureLod(uFoot, vec2(clamp(q.x / (${REACH}.0 * mA.w) + 0.5, 0.01, 0.99), clamp(q.y / (${REACH}.0 * mA.w) + 0.5, 0.01, 0.99)), 0.0).r; }
// how deep a point lies inside the smooth bodies (m): cap, stem, dust
vec3 bodies(vec3 q, float r){
  float B = mC.y, h = B * mC.w, y = q.y - mC.z, R = mC.x + B * 0.34, cap = smax(B - length(vec2(r - mC.x, y / mC.w)), (1.0 - length(vec2(r / R, (y - h * 0.12) / (h * 1.03)))) * min(R, h), B * 0.6);
  float up = smoothstep(mC.z - 2.4 * h, mC.z - 0.2 * h, q.y), lo = clamp(1.0 - q.y / (mS.x * 1.9 + 0.1), 0.0, 1.0), stem = min(mS.x * (1.0 + 0.55 * up + 0.85 * lo * lo) - r, mS.z - q.y);
  float sk = -99.0; if (mK.z > 0.0 && r < mK.x * 1.1 + mK.y * 2.4 && q.y < mK.y * 2.6 + 14.0) { vec2 n = q.xz / max(r, 1.0); float w = 2.0 * n.x * n.y * cos(mM.w) + (n.x * n.x - n.y * n.y) * sin(mM.w), v = n.x * (4.0 * n.x * n.x - 3.0), e = n.y * (16.0 * n.x * n.x * n.x * n.x - 12.0 * n.x * n.x + 1.0), K = mK.x * (1.0 + 0.035 * v + 0.03 * e), Y = mK.y * (1.0 + 0.30 * w + 0.22 * v + 0.20 * e), g = q.y - ground(q.xz); // the wall is higher here and lower there, and not quite round
    sk = smax(Y - length(vec2(r - K, g * 1.2 - Y * 0.1)), min((K - r) * 0.35, Y * (0.04 + 0.40 * smoothstep(0.62, 1.0, r / K)) - g), 4.0); if (uPersp > 0.5) sk -= 9.0 * mA.w * (1.0 - smoothstep(0.52, 0.74, r / K)); } /* a line of sight just above the ground would use up all its steps in the thin dust inside the wall and never reach the foot of the stem */
  return vec3(cap, stem, sk);
}
float gStem = 0.0; // share of the stem for the light alone: it changes over a much longer way than the matter, or the light on the stem ends at the cap like a window cut into it
float lodOf(float P){ return log2(${HN}.0 / (P * uPxM)); }
vec4 T(vec3 c, float l){ return textureLod(uHeads, c, max(l, 0.0)); }
float meet(float a, float b, inout float w){ float g = 1.2 * w * (1.0 - w); a += g - 0.8 * (1.0 - w); b += g - 0.8 * w; w = smoothstep(-0.14, 0.14, a - b); return smax(a, b, 0.20); } // two patterns meet: each stands free on its own side and sinks on the other, over a long way, or the outer one would break off there like a cliff. w becomes the share of the first
// how deep a point lies inside the cloud (m). oct: 1 the big billows only .. 3 everything. m: share of the stem, of the dust, pattern of the fire 0..1, how deep in a fold 0..1
float cloud(vec3 p, int oct, out vec4 m){
  float r, d = -99.0; vec3 q = foot(p, r), b = bodies(q, r); m = vec4(0.0, 0.0, 0.5, 0.0); gStem = 0.0; float ph = atan(q.z, q.x) / TAU;
  if (b.x > -1.32 * mM.x) {
    float w = smoothstep(0.10, 1.15, r / max(mC.x, 13.0 * mA.w) + 0.17 * sin(ph * TAU * 3.0 + mM.w) + 0.11 * sin(ph * TAU * 5.0 + mM.w * 1.7 + q.y * 0.05)), l = lodOf(mD.w), n, c, e; vec2 z = vec2(r - mC.x, (q.y - mC.z) / mC.w); float zl = length(z) + 1e-3; z *= mix(mC.y / zl, 1.0, 0.45); vec3 A = vec3(ph * mL.z, turn(z, mD.x) / mD.w + 0.37 + mM.w * vec2(0.291, 0.443)), B = vec3(q.x, (q.y - mC.z) * 0.35 - mD.z, q.z) / mD.w + vec3(0.13, 0.51, 0.77) + mM.w * vec3(0.137, 0.291, 0.443);
    const vec2 k1 = vec2(0.76, 0.24), k2 = vec2(0.60, 0.40); vec2 x = vec2(0.0), y = x; float a = -9.0, h = -9.0; if (w > 0.0) { x = T(A, l).rg; a = clamp(dot(x, k1) * 1.38 - 0.26, 0.0, 1.1); } if (w < 1.0) { y = T(B, l).rg; h = clamp(dot(y, k1) * 1.38 - 0.26, 0.0, 1.1); } n = smax(w >= 1.0 ? a : w <= 0.0 ? h : meet(a, h, w), 0.16, 0.36); c = mix(y.g, x.g, w);
    d = b.x + mM.x * (n * 2.0 - 1.1); e = clamp(1.0 - n * 1.15, 0.0, 1.0);
    if (oct > 1 && d > -mM.x * 0.5 && d < mM.x * 0.9) {
      A = vec3(ph * mL.z * 4.0, turn(z, mD.y) / mD.w * 5.0); B = B * 5.0 + vec3(0.0, mD.z / mD.w * -0.8, 0.0); if (w > 0.0) x = T(A, l + 2.32).rg; if (w < 1.0) y = T(B, l + 2.32).rg; float s = dot(mix(y, x, w), k2); c = c * 0.30 + s * 0.70; d += mM.x * (0.17 + 0.09 * mH.z) * (s * 2.0 - 1.1);
      if (oct > 2 && l < -0.8) { if (w > 0.0) x = T(A.yzx * 4.6 + 0.2, l + 4.52).rg; if (w < 1.0) y = T(B.yzx * 4.6, l + 4.52).rg; s = dot(mix(y, x, w), k2); c = c * 0.66 + s * 0.34; d += mM.x * (0.045 + 0.035 * mH.z) * (s * 2.0 - 1.1); if (l < -3.4) { s = dot((w > 0.5 ? T(A.zxy * 21.0, l + 6.72) : T(B.zxy * 21.0, l + 6.72)).rg, k2); c = c * 0.74 + s * 0.26; d += mM.x * 0.014 * (s * 2.0 - 1.1); } }
    }
    m.zw = vec2(c, e);
  }
  if (b.y > -1.48 * mM.y && mS.w > 0.0) {
    float l = lodOf(mQ.x), n, c, D, e; vec3 A = vec3(ph * mQ.y, (q.y - mS.y) / mQ.x, r * 0.4 / mQ.x); vec4 x = T(A, l); n = clamp(dot(x.rg, vec2(0.60, 0.40)) * 1.35 - 0.24, 0.0, 1.1); D = b.y + mM.y * (n * 2.0 - 1.1); e = clamp(1.0 - n * 1.25, 0.0, 1.0); c = x.g;
    if (oct > 1 && D > d - 3.0 && abs(D) < mM.y * 0.9) { x = T(A.zxy * vec3(5.0, 5.0, 5.0) + 0.3, l + 2.32); float s = dot(x.rg, vec2(0.60, 0.40)); c = c * 0.3 + s * 0.7; D += mM.y * 0.24 * (s * 2.0 - 1.1); if (oct > 2 && l < -0.8) { x = T(A * 23.0, l + 4.52); s = dot(x.rg, vec2(0.60, 0.40)); c = c * 0.70 + s * 0.30; D += mM.y * 0.07 * (s * 2.0 - 1.1); if (l < -2.4) { s = dot(T(A.yzx * 97.0, l + 6.6).rg, vec2(0.60, 0.40)); c = c * 0.74 + s * 0.26; D += mM.y * 0.026 * (s * 2.0 - 1.1); } } }
    float t = smoothstep(-1.5, 1.5, D - d); gStem = smoothstep(-13.0, 13.0, (D - d) / mA.w); m.x = t; m.zw = mix(m.zw, vec2(c, e), t); d = smax(d, D, 5.0 * mA.w);
  }
  if (b.z > -1.38 * mM.z && mK.z > 0.0) {
    float l = lodOf(mQ.z), n, D, e, g = q.y - ground(q.xz), u = max(mK.x - r, 0.0), W = 9.0 * mA.w; vec3 A = vec3(ph * mQ.w, turn(vec2(r > mK.x ? r - mK.x : -W * log(1.0 + u / W), g), mK.w * exp(-u / W * 0.5)) / mQ.z); vec4 x = T(A, l); n = clamp(dot(x.rg, vec2(0.55, 0.45)) * 1.25 - 0.16, 0.0, 1.1); D = b.z + mM.z * (n * 2.0 - 1.1) - (1.0 - mK.z) * mM.z * 1.5; e = clamp(1.0 - n * 1.25, 0.0, 1.0);
    if (oct > 1 && D > d - 3.0 && abs(D) < mM.z * 0.9) { x = T(A.zxy * 5.0 + 0.3, l + 2.32); float s = dot(x.rg, vec2(0.60, 0.40)); D += mM.z * 0.34 * (s * 2.0 - 1.1); if (oct > 2 && l < -0.8) { x = T(A * 23.0, l + 4.52); D += mM.z * 0.09 * (dot(x.rg, vec2(0.60, 0.40)) * 2.0 - 1.1); } }
    float t = smoothstep(-1.5, 1.5, D - d); m.y = t; m.x *= 1.0 - t; m.w = mix(m.w, e, t); d = smax(d, D, 2.0);
  }
  return d;
}
float age(){ return clamp(mH.z * 0.42 + mH.w, 0.0, 1.0); }
float left(float y){ return smoothstep(0.0, 1.0, (y / mC.z + 0.5 - (1.0 - mS.w) * 1.7) * 2.0); } // what is left of the stem at this height: it gets thin from the ground up
// nearest and farthest point of a line of sight in the box around it all
bool slab(vec3 p, vec3 v, out float a, out float b){ float R = max(mC.x + mC.y * 1.6, mS.x * 2.4), W = mK.z > 0.0 ? max(R, mK.x + mK.y * 1.5) : R; vec2 l = min(vec2(0.0), mL.xy), h = max(vec2(0.0), mL.xy); vec3 lo = mA.xyz + vec3(l.x - W, -30.0 * mA.w, l.y - W), hi = mA.xyz + vec3(h.x + W, mC.z + mC.y * 1.95, h.y + W), i = 1.0 / (v + vec3(equal(v, vec3(0.0))) * 1e-5), s = (lo - p) * i, t = (hi - p) * i, m = min(s, t), M = max(s, t); a = max(m.x, max(m.y, m.z)); b = min(M.x, min(M.y, M.z)); return b > a; }
`;
const VERT = COMMON + SUNNY + /* glsl */`
uniform vec4 uRect; uniform vec3 uMid; out vec3 vW; flat out vec3 vSn, vSk; // rectangle in the picture plane around the middle of the cloud
void main(){ vec3 R = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), U = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), D = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]); vSn = sunny(); vSk = skylight();
  if (uRect.x > uRect.z) { vec2 n = position.xy * 2.0 - 1.0; vW = uCamPos - D + R * n.x / projectionMatrix[0][0] + U * n.y / projectionMatrix[1][1]; gl_Position = vec4(n, 0.0, 1.0); return; } /* perspective: the whole picture, whatever the near plane of the camera is */ vW = uMid + R * mix(uRect.x, uRect.z, position.x) + U * mix(uRect.y, uRect.w, position.y); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`;
const FRAG = BODY + FIRE + /* glsl */`
in vec3 vW; out vec4 o; flat in vec3 vSn, vSk; uniform sampler2D tDepth; uniform vec2 uNF; uniform int uFxN; uniform vec4 uFxP[8]; uniform vec3 uFxC[8], uDustA;
// what the sun leaves of its light at a place (x), and how much the billow there turns towards it (y): near billows with their small ones, then the big ones, then the smooth bodies
vec2 sunAt(vec3 p, float d, float fine){
  vec4 M; float r, k = mA.w, o = age(), g = mix(1.0, 0.30, o), h = max(mix(0.45, 1.8, o), fine * 1.5), e = cloud(p + uSunDir * h, 2, M), lam = clamp(0.5 - mix(0.46, 0.30, o) * (e - d) / h, 0.0, 1.0), t = 0.28 * g * clamp(e / 0.8, 0.0, 1.0); t += 0.9 * g * clamp(cloud(p + uSunDir * mix(2.6, 4.5, o), 2, M) / mix(1.8, 4.0, o), 0.0, 1.0); t += mix(1.3, 0.8, o) * clamp(cloud(p + uSunDir * mix(8.0, 11.0, o), 1, M) / mix(4.0, 8.0, o), 0.0, 1.0);
  for (int j = 0; j < 3; j++) { vec3 Q = foot(p + uSunDir * (j == 0 ? 17.0 : j == 1 ? 32.0 : 56.0) * k, r), B = bodies(Q, r); t += (j == 2 ? 1.6 : 1.1) * mix(1.0, 0.62, o) * clamp((max(B.x, max(mix(-9.0, B.y, left(Q.y)), B.z)) + 1.0) / (7.0 * k), 0.0, 1.0); }
  t *= 1.0 - 0.6 * mH.w; return vec2((exp(-t * 1.9) * 0.93 + 0.07 * exp(-t * 0.35)) * mix(mix(0.10, 0.42, o), 1.0, lam), lam);
}
// collar of mist where the air is sucked up: a wide thin sheet with torn edges. How much of it a line of sight meets
float collar(vec4 R, vec3 q, float r){ float w = (r - R.y) / max(R.z - R.y, 1.0); if (R.w <= 0.0 || w <= 0.0 || w >= 1.0) return 0.0; vec2 n = T(vec3(atan(q.z, q.x) / TAU * 2.0, r / (150.0 * mA.w), mM.w * 0.37), 0.5).rg, m = T(vec3(atan(q.z, q.x) / TAU * 5.0, r / (46.0 * mA.w), mM.w * 0.21 + 0.4), 0.5).rg; return R.w * smoothstep(0.0, 0.28, w) * (1.0 - smoothstep(0.30, 1.0, w)) * smoothstep(0.34, 0.95, n.r * 0.55 + m.g * 0.45 + 0.06); }
vec4 far(vec4 d){ return uPersp > 0.5 ? uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)) : mix(vec4(uNF.x), vec4(uNF.y), d); }
void main(){
  vec3 D = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]), rd = uPersp > 0.5 ? normalize(vW - uCamPos) : -D, ro = vW; float pd = -(viewMatrix * vec4(vW, 1.0)).z, wall = 1e9, s0, s1;
  #ifdef SOFT
  ivec2 px = ivec2(gl_FragCoord.xy); vec4 w4 = vec4(texelFetch(tDepth, px + ivec2(1), 0).r, texelFetch(tDepth, px + ivec2(-1, 1), 0).r, texelFetch(tDepth, px + ivec2(1, -1), 0).r, texelFetch(tDepth, px - ivec2(1), 0).r); float w0 = texelFetch(tDepth, px, 0).r; w4 = (far(w4) - pd) / max(dot(rd, -D), 0.05); w0 = (far(vec4(w0)).x - pd) / max(dot(rd, -D), 0.05); wall = max(w0, max(max(w4.x, w4.y), max(w4.z, w4.w)));
  #endif
  if (!slab(ro, rd, s0, s1)) discard; if (uPersp > 0.5) s0 = max(s0, 0.3 - length(vW - uCamPos)); s1 = min(s1, wall); if (s1 <= s0) discard;
  vec3 C = vec3(0.0), fl = vec3(0.0); float Tr = 1.0, al = 0.0, s = s0, fine = 1.0 / uPxM, sm = max(0.16, fine * 0.8), dl = -1.0, sl = s0, sq = -1e9, sf = -1e9, reach = 1.32 * max(mM.x, max(mM.y * 1.12, mM.z * 1.05)), gap = mix(1.5, 5.0, mH.z); vec2 va = vec2(0.0), vb = va; bool in_ = false, two_ = false; vec4 m, M; // va, vb: light where the line of sight went in, and so much further on (gap)
  vec4 V = vec4(mR.w > 0.0 ? (mA.y + mR.x - ro.y) / rd.y : 1e9, mV.w > 0.0 ? (mA.y + mV.x - ro.y) / rd.y : 1e9, 0.0, 0.0); // where the line of sight meets the two collars
  int last = uPersp > 0.5 ? STEPS * 7 / 4 : STEPS; // from the ground the way to the stem leads through the whole wall of dust
  for (int i = 0; i < last + 1; i++) {
    for (int j = 0; j < 2; j++) if (V[j] < s || V[j] < s1 && (i == last || s >= s1)) { float h = V[j]; V[j] = 1e9; if (h < s0 || h > s1) continue; float r; vec3 q = foot(ro + rd * h, r); float a = collar(j == 0 ? mR : mV, q, r); C += Tr * a * (vSn * 0.62 * (0.35 + 0.65 * sunAt(ro + rd * h, -1.0, 0.5).x) + vSk * 0.8 + fire(mH.x) * 0.10); al += Tr * a; Tr *= 1.0 - a; }
    if (s >= s1 || Tr < 0.04 || i == last) break; vec3 p = ro + rd * s; float r; vec3 q = foot(p, r), b = bodies(q, r); float f = max(b.x, max(b.y, b.z)), go = max(sm * (1.0 + float(i * i) * 0.0022), uPersp * 0.55 * mA.w);
    if (f < -reach) { sl = s; s = min(s + clamp(-(f + reach) * 0.8, 0.6, 16.0), s1 + 0.01); dl = -1.0; in_ = false; continue; }
    float d = cloud(p, OCT, m), lit = gStem;
    if (d <= 0.0) { sl = s; s = min(s + clamp(-d * 0.6, go, 5.0), s1 + 0.01); dl = d; in_ = false; continue; }
    if (!in_) { in_ = true; if (s > sf + 20.0 * mA.w) sf = -1e9; float lo = sl, hi = s; for (int j = 0; j < 5; j++) { if (hi - lo < fine * 0.9) break; float h = mix(lo, hi, clamp(dl / (dl - d) + 0.1, 0.2, 0.85)); vec3 Q = ro + rd * h; float e = cloud(Q, OCT, M); if (e > 0.0) { hi = h; d = e; m = M; lit = gStem; p = Q; } else { lo = h; dl = e; } } s = hi; q = foot(p, r); if (Tr > 0.12 || s > sq + gap) { sq = s; va = sunAt(p, d, fine); two_ = false; } }
    float late = mH.z, old = age(), thin = mix(1.0, smoothstep(0.10, 0.75, m.z), old * 0.8) * mix(1.0, left(q.y), m.x), low = m.x * (1.0 - smoothstep(0.1, 1.5, q.y / mS.x)), soft = mix(0.35, 9.0, clamp(old + m.y * 0.34 + low * 0.5, 0.0, 1.0)), rho = mix(mix(1.9, 0.30, sqrt(old)) * (1.0 - 0.75 * mH.w), 0.48 * mK.z * mK.z * mix(0.22, 1.0, smoothstep(0.58, 0.95, r / mK.x)), m.y) * thin * clamp(d / soft, 0.0, 1.0), st = min(mix(sm * 1.6, mix(1.4, 2.8, old), clamp(d * 0.5, 0.0, 1.0)) * (Tr < 0.4 ? 1.8 : 1.0), max(s1 - s, 0.02)); if (uPersp > 0.5) st = min(max(st, 1.4 * mA.w * m.y), max(s1 - s, 0.02)); float a = 1.0 - exp(-rho * st);
    if (a > 0.002) {
      float w = (s - sq) / gap; if (w > 0.35 && !two_) { vec3 Q = ro + rd * (sq + gap); float e = cloud(Q, 2, M); vb = e > 0.0 ? mix(va, sunAt(Q, e, fine), min(e * 0.6, 1.0)) : va; two_ = true; } vec2 v = two_ ? mix(va, vb, smoothstep(0.35, 1.0, w)) : va; if (w >= 1.0) { sq += gap; va = vb; two_ = false; }
      float fold = m.w, ao = exp(-1.6 * fold) * mix(1.0, 0.55, clamp(d / 3.0, 0.0, 1.0)), up = clamp((q.y - mC.z) / (mC.y * mC.w), -1.0, 1.0);
      if (sf < 0.0) { sf = s; fl = vec3(0.0); for (int j = 0; j < uFxN; j++) { vec3 e = uFxP[j].xyz - p; float r2 = dot(e, e) * uFxP[j].w; if (r2 < 1.0) fl += uFxC[j] * (1.0 - r2) * (1.0 - r2) / (1.0 + 14.0 * r2); } }
      float cap = 1.0 - max(m.x, m.y), cov = mH.y - (up * 0.24 + 0.03) * cap + m.x * (0.55 - 0.35 * smoothstep(mC.z - 2.2 * mC.y, mC.z - mC.y * 0.6, q.y)) + m.y * 9.0, hot = mH.x * smoothstep(cov - 0.07, cov + 0.12, m.z) * (0.62 + 0.38 * smoothstep(cov, cov + 0.55, m.z)) * (0.84 + 0.16 * up * cap);
      float mid = smoothstep(3.0, 11.0, mL.w); vec3 crust = mix(mix(vec3(0.115, 0.082, 0.064), vec3(0.074, 0.066, 0.063), mid), vec3(0.142, 0.132, 0.129), late), alb = mix(mix(crust, mix(mix(vec3(0.070, 0.055, 0.046), vec3(0.047, 0.041, 0.039), mid), vec3(0.130, 0.121, 0.117), late * late), m.x), mix(vec3(0.20, 0.15, 0.115), uDustA, smoothstep(0.12, 0.75, r / mK.x)), m.y);
      vec3 light = vSn * v.x * 1.35 + vSk * (0.25 + 0.75 * ao) * mix(0.45, 1.0, clamp(0.5 + 0.5 * up + m.y, 0.0, 1.0)) * mix(0.75, 1.1, v.y) + uGndCol * 0.12 * ao + fl * mix(0.04, 1.0, max(lit * lit, m.y)) * (0.12 + 0.88 * ao * ao) * mix(1.0, smoothstep(mC.z - 3.4 * mC.y, mC.z - 0.8 * mC.y, q.y) * 0.9 + 0.1, m.x);
      vec3 e = fire(hot) + fire(mH.x * 0.62) * (1.0 - m.y) * clamp(1.0 - cov, 0.0, 1.0) * 0.16 * (0.4 + fold);
      float fr = 1.0;
      #ifdef SOFT
      fr = (clamp((w0 - s) * 0.9 + 0.04, 0.0, 1.0) * 1.5 + dot(vec4(1.0), clamp((w4 - s) * 0.9 + 0.04, 0.0, 1.0))) / 5.5;
      #endif
      C += Tr * a * fr * (alb * light + e); al += Tr * a * fr; Tr *= 1.0 - a;
    }
    s += st; dl = d; sl = s;
  }
  if (al < 0.004) discard; if (Tr < 0.04) { C /= 1.0 - Tr; al /= 1.0 - Tr; } o = vec4(C, min(al, 1.0)); if (uHeat > 0.5) o = warmFx(o);
}`;
// seen from the sun: how much smoke, the same times its distance, where it begins (as SHADOW_FRAG in shader.js)
const SVERT = COMMON + /* glsl */`
uniform vec4 uSpan; uniform vec3 uMid; out vec3 vW; out float vZ;
void main(){ vec3 L = uSunDir, R = normalize(cross(vec3(0.0, 1.0, 0.0), L)), U = cross(L, R); vW = uMid + R * mix(uSpan.x, uSpan.z, position.x) + U * mix(uSpan.y, uSpan.w, position.y); vec4 v = viewMatrix * vec4(vW, 1.0); vZ = -v.z; gl_Position = projectionMatrix * v; }`;
const SFRAG = BODY + /* glsl */`
in vec3 vW; out vec4 o; in float vZ;
void main(){
  float s0, s1; if (!slab(vW, -uSunDir, s0, s1)) discard; float s = s0, t = 0.0, m = 0.0, z0 = 0.0, reach = 1.32 * max(mM.x, max(mM.y * 1.12, mM.z * 1.05)); vec4 M;
  for (int i = 0; i < 40; i++) { if (s > s1 || t > 7.0) break; vec3 p = vW - uSunDir * s; float r; vec3 q = foot(p, r), b = bodies(q, r); float f = max(b.x, max(b.y, b.z)); if (f < -reach) { s += clamp(-(f + reach) * 0.85, 1.0, 24.0); continue; } float d = cloud(p, 1, M), h = 2.2, a = mix(0.42, 0.13, clamp(M.y + mH.w, 0.0, 1.0)) * (1.0 - 0.8 * mH.w) * mix(1.0, left(q.y), M.x) * clamp(d / 1.5, 0.0, 1.0) * h; if (t <= 0.0 && a > 0.0) z0 = s; t += a; m += a * s; s += d > 0.0 ? h : clamp(-d * 0.7, 0.8, 6.0); }
  if (t < 0.03) discard; m /= t; float b = (vZ - 1000.0) / 256.0; o = vec4(t, t * (b + m / 256.0), 0.0, b + z0 / 256.0);
}`;

export class Mushrooms {
  constructor(fx) {
    this.f = fx; this.L = []; const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const G = fx.g; this.heads = { value: null };
    const mat = (v, f, u) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: v, fragmentShader: f, uniforms: u, defines: { STEPS: 84, OCT: 3, SOFT: 1 }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation });
    this.S = Array.from({ length: MAX }, () => {
      const t = new THREE.DataTexture(new Float32Array(FT * FT), FT, FT, THREE.RedFormat, THREE.FloatType); t.minFilter = t.magFilter = G.renderer.extensions.has('OES_texture_float_linear') ? THREE.LinearFilter : THREE.NearestFilter; t.needsUpdate = true;
      const u = { ...G.U, uHeads: this.heads, uFoot: { value: t }, uRect: { value: new THREE.Vector4() }, uSpan: { value: new THREE.Vector4() }, uMid: { value: new THREE.Vector3() }, uDustA: { value: new THREE.Vector3() }, tDepth: G.post.S.tDepth, uNF: fx.shared.uNF, uEve: fx.shared.uEve }; for (const k of NAMES) u[k] = { value: new THREE.Vector4() };
      const a = mat(VERT, FRAG, u); a.blendSrc = THREE.OneFactor; a.blendDst = THREE.OneMinusSrcAlphaFactor; a.blendSrcAlpha = THREE.ZeroFactor; a.blendDstAlpha = THREE.OneFactor; a.premultipliedAlpha = true; a.depthTest = false;
      const s = mat(SVERT, SFRAG, u); s.depthTest = false; s.blendSrc = s.blendDst = THREE.OneFactor; s.blendEquationAlpha = THREE.MinEquation; s.blendSrcAlpha = s.blendDstAlpha = THREE.OneFactor;
      const m = new THREE.Mesh(g, a), sm = new THREE.Mesh(g, s); for (const o of [m, sm]) { o.frustumCulled = false; o.visible = false; } m.renderOrder = -6; sm.layers.set(1); G.fxScene.add(m); return { u, t, a, m, sm, q: null };
    }); this.defs();
  }
  add({ x, y, z, k = 1, dust = null }) {
    const f = this.f, q = { x, y, z, k, t: 0, seed: f.r() * 60 | 0, dust, s: null }; if (this.L.length >= MAX) this.L.shift(); this.L.push(q); const o = this.S.find(o => !this.L.includes(o.q)) || this.S[0]; o.q = q; q.o = o; const A = o.t.image.data, w = REACH * k; for (let j = 0; j < FT; j++) for (let i = 0; i < FT; i++) A[j * FT + i] = f.ground(x + ((i + .5) / FT - .5) * w, z + ((j + .5) / FT - .5) * w) - y; o.t.needsUpdate = true; this.ready(); return q;
  }
  // the block of billows. ms: work on it for so long at most (none: until it is there)
  ready(ms) { if (block) { this.heads.value ||= block; return true; } work ||= heads(); const t = performance.now(); while (!block) { if (ms !== undefined && performance.now() - t > ms) return false; work.next(); } work = null; this.heads.value = block; return true; }
  // the bomb is on its way: from now on a few thousandths of a second per picture go into the block
  soon() { this.want = !this.heads.value; }
  clear() { this.L.length = 0; for (const o of this.S) { o.q = null; o.m.visible = o.sm.visible = false; } }
  update(dt) { if (this.want) this.want = !this.ready(5); const L = this.L; let m = 0; for (const q of L) { q.t += dt; if (q.t < 80) L[m++] = q; else { q.o.q = null; q.o.m.visible = q.o.sm.visible = false; } } L.length = m; }
  // what it looks like at the age of t seconds, in metres
  shape(q) {
    const t = q.t, k = q.k, eye = this.f.g.fpv ? 1 : 0, low = eye * ss(3.4, 8.5, t) /* seen from the ground or from a drone the wall sinks to a skirt after it has rushed out: it would hide the whole cloud */, w = this.f.g.U.uWind.value, ball = 24 * E(t, .13, .75), open = E(t - .5, 4., 1.15), late = E(t - 6, 40), A = 23 * open + 10 * late, B = ball * (1 - .36 * open) + 4 * late, H = ball * .62 + 77 * E(t - .35, 4.4, 1.15) + 18 * late, drift = 1.5 * Math.max(0, t - 11 * E(t, 11)), wear = ss(46, 78, t);
    const roll = .045 * t + 1.75 * (1 - Math.exp(-t / 25)) + 2.4 * (1 - Math.exp(-t / 3)), up = 62 * (1 - Math.exp(-t / 6)) + 1.5 * t, N = 2, P = 40 + 54 * E(t, 3);
    return { A, B, H, flat: 1 - .14 * open, roll, P, N, boil: 24 * (1 - Math.exp(-t / 5)) + .7 * t, Rs: 17 * E(t - .7, 2.2) * (1 - .15 * late), up, top: H, Sd: 1 - ss(28, 70, t), Ak: 24 + 150 * E(t - .12, 4.2), Bk: (4 + 6.5 * E(t, 2.5)) * (1 - .62 * low), Kd: ss(.08, .35, t) * (1 - ss(8 - eye, 19 - 3 * eye, t)), rk: 5.5 * E(t, 4), heat: 1.25 * Math.exp(-t / .8) + .80 * Math.exp(-t / 38), cover: -.35 + .95 * E(t - .25, 1.2) + .55 * E(t - 5, 12), grey: ss(11, 52, t), wear, lx: w.x * drift, lz: w.y * drift, aC: B * (.16 + .24 * E(t - .4, 1.8)) * (1 - .1 * late), aS: 5.6 * E(t - .7, 2), aK: 1.8 + 1.0 * E(t, 3),
      r1: [H - B * 1.25, 18, 34 + 26 * E(t - 1.6, 2.4), 0 * ss(1.8, 3, t) * (1 - ss(5, 10, t))], r2: [H - B * .2, A + B * .7, A + B * 1.3 + 34 * E(t - 2.5, 2.4), .15 * (1 - eye) /* from the ground it is a scratch across the cap */ * ss(2.6, 4, t) * (1 - ss(6.5, 12, t))] };
  }
  prepare() {
    const f = this.f, G = f.g, v = G.view, persp = !!G.fpv; f.shared.uBigN.value = 0; if (!this.L.length) return 0; const [rx, ry, rz, ux, uy, uz, dx, dy, dz] = f.basis(), sun = G.U.uSunDir.value, h = Math.hypot(sun.x, sun.z) || 1e-4, sr = [sun.z / h, 0, -sun.x / h], su = [sun.y * sr[2] - 0, sun.z * sr[0] - sun.x * sr[2], 0 - sun.y * sr[0]]; let n = 0;
    for (const q of this.L) {
      const o = q.o, u = o.u, s = q.s = this.shape(q), k = q.k, set = (n, ...a) => u[n].value.set(...a), D = q.dust || (f.snowy ? [.70, .68, .68] : f.dustColor(1.15)), R = (s.A + s.B * 1.6) * k, W = Math.max(R, s.Kd > 0 ? (s.Ak + s.Bk * 1.5) * k : 0), top = (s.H + s.B * 1.95) * k; o.m.visible = o.sm.visible = true;
      set('mA', q.x, q.y, q.z, k); set('mC', s.A * k, s.B * k, s.H * k, s.flat); set('mD', s.roll, s.roll * 1.07 + .2, s.boil * k, s.P * k); set('mS', s.Rs * k, s.up * k, s.top * k, s.Sd); set('mK', s.Ak * k, s.Bk * k, s.Kd, s.rk); set('mH', s.heat, s.cover, s.grey, s.wear); set('mL', s.lx * k, s.lz * k, s.N, q.t); set('mM', s.aC * k, s.aS * k, s.aK * k, q.seed); set('mQ', 6.2832 * 13 / 2 * k, 2, 6.2832 * 90 / 13 * k, 13); set('mR', ...s.r1.map((v, i) => i < 3 ? v * k : v)); set('mV', ...s.r2.map((v, i) => i < 3 ? v * k : v)); { const B = f.shared.uBig.value, e = 1 - s.wear; B[n * 3].set(q.x + s.lx * k, q.y + s.H * k, q.z + s.lz * k, (s.A + s.B * .85) * k); B[n * 3 + 1].set(s.B * s.flat * .9 * k, s.Sd > .4 ? s.Rs * .95 * k : 0, q.y, .5 * e * e); B[n * 3 + 2].set(s.lx * k, s.lz * k, 0, 0); } u.uDustA.value.set(...D);
      // rectangle around everything, once for the eye and once for the sun: the box of the cap where it leans, and the flat box of the dust
      const mid = [q.x, q.y + top / 2, q.z], P = []; for (const [cx, cz, r, y0, y1] of [[s.lx * k, s.lz * k, R, 0, top], [0, 0, Math.max(s.Rs * 2.4 * k, W), -12 * k, (s.Bk * 1.7 + 8) * k]]) for (let i = 0; i < 8; i++) P.push([cx + (i & 1 ? r : -r), (i & 2 ? y1 : y0) - top / 2, cz + (i & 4 ? r : -r)]);
      const box = (a, b) => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of P) { const X = p[0] * a[0] + p[1] * a[1] + p[2] * a[2], Y = p[0] * b[0] + p[1] * b[1] + p[2] * b[2]; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); } return [x0, y0, x1, y1]; }; u.uMid.value.set(...mid); if (persp) u.uRect.value.set(1, 0, -1, 0); else u.uRect.value.set(...box([rx, ry, rz], [ux, uy, uz])); u.uSpan.value.set(...box(sr, su)); n++;
    }
    f.shared.uBigN.value = n; this.defs(); return n;
  }
  // how much of a point (0..1) stands behind the stem, or in the wall of dust and beyond it: that is drawn before the cloud. v: direction to the eye; eye: its place, only for a camera with perspective, from above everything lies open
  behind(q, x, y, z, vx, vz, eye) {
    const s = q.s, k = q.k; if (!s) return 0; const u = Math.min(1, Math.max(0, (y - q.y) / Math.max(s.H * k, 1))) * k; if ((x - q.x - s.lx * u) * vx + (z - q.z - s.lz * u) * vz < 0) return 1; if (!eye || s.Kd < .1) return 0;
    const X = x - q.x, Z = z - q.z, R = s.Ak * k, ax = eye[0] - x, ay = eye[1] - y, az = eye[2] - z, A = ax * ax + az * az || 1e-6, B = X * ax + Z * az, D = B * B - A * (X * X + Z * Z - R * R), t = D > 0 ? (Math.sqrt(D) - B) / A : 0; // here the line to the eye crosses the crest of the wall for the last time
    return t > 0 && t < 1 ? ss(0, 9 * k, Math.hypot(ax, ay, az) * t) * (1 - ss(.9, 1.5, (y + ay * t - q.y) / (s.Bk * k))) * ss(.1, .4, s.Kd) : 0;
  }
  defs() { const d = this.S[0].a.defines, fine = this.f.q.fine, soft = this.f.g.q.msaa > 0; if (this.fine === fine && !!d.SOFT === soft) return; this.fine = fine; for (const o of this.S) for (const m of [o.a, o.sm.material]) { m.defines.STEPS = [48, 64, 84][fine]; m.defines.OCT = [2, 3, 3][fine]; if (soft) m.defines.SOFT = 1; else delete m.defines.SOFT; m.needsUpdate = true; } }
}
