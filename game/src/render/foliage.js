// All plants of the map: trees, bushes, hedges, reeds, the grass, weeds and standing crops around the view, and what makes wide meadows lively (tall stands, straw rows, ruts, molehills).
// Shapes come from src/art/nature. They lie in one data texture, so every species is drawn by the same few calls: a vertex knows only the number of its card
// and of its tree and looks up the rest. The number of cards shrinks smoothly with the zoom while the cards grow, there is no switch between models.
import * as THREE from 'three';
import { areas } from './landworks.js';
import { Patches, part } from './patches.js';
import { STATICS, K } from '../sim/statics.js';
import { S } from '../sim/surf.js';
import { M, G } from '../art/mats.js';
import { CELLS, CELL } from '../art/nature/cells.js';
import { cutLeaves } from './leafart.js';
import { species, PLANTS, stump, log } from '../art/nature/index.js';
import { meadow, heap, STAND, LIE } from '../art/nature/meadow.js';
import { LUMPS, GLOW, SWARD, STRAW } from '../art/nature/moist.js';
import { GROWS, special, TALL, KINDS, TILE, DMAX, BANK, MAIZE, SUN, ROWS, sums, coverPlan, tileHeights } from './coverplan.js';
import { LAYER_SHADOW } from './gfx.js';
import { TARGET, ROAD } from './palette.js';
import { albedoFor, onScreen, hexRgb } from './colour.js';
import { LIGHTS } from './light.js';
import { B, REST } from '../art/soldiers/rig.js';

const TW = 1024, CHUNK = 48, CARDS = [8, 11, 14, 18, 23, 29, 37, 47, 60, 76, 96, 122, 155, 200, 260, 340, 430, 560], LIMBS = [6, 10, 16, 25, 38, 56, 80, 115, 165, 230, 330, 480], MAXB = 8, MAXF = 24, clamp = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t;
const hash = (i, k = 0) => { let h = Math.imul(i + 1, 374761393) ^ Math.imul(k + 7, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
// Storm: how far leaves stream to the lee side, how far the stem bends (share of the height)
const FLEX = { palm: [1.55, .30], birch: [.95, .15], poplar: [.35, .13], spruce: [.10, .07], pine: [.22, .08], maple: [.42, .08], oak: [.34, .06], fruit: [.40, .08], olive: [.45, .09], dead: [.10, .05], bush: [.40, .22], hedge: [.35, .18], shrub_dry: [.5, .35], reeds: [.2, .62] };
// Surface colour of leaves so that a whole crown shows `hex` on screen on average. A leaf in a crown gets about .44 of the sun and .75 of the sky; the spread of light and dark leaves counts
// because the tone curve is not straight. Both numbers were fitted to measured crowns.
function leafAlbedo(hex, light) {
  const L = LIGHTS[light], lv = L.sun.map((s, i) => s * Math.sin(L.el * Math.PI / 180) + L.sky[i] * 1.02), E = L.sun.map((s, i) => s * .44 + L.sky[i] * .75), W = [.30, .52, .78, 1.10, 1.45, 1.85], lin = v => v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4), want = hexRgb(hex).map(lin); let X = want.map(v => v * 1.5);
  for (let k = 0; k < 60; k++) { const o = [0, 0, 0]; for (const w of W) onScreen(X.map((x, i) => x * w / lv[i]), light).forEach((v, i) => { o[i] += lin(v) / W.length; }); X = X.map((x, i) => Math.max(1e-4, x * Math.pow((want[i] + 1e-4) / (o[i] + 1e-4), .7))); } return X.map((x, i) => x / E[i]);
}
// Share of a plant's cards that is drawn at p device pixels per metre; the same formula stands in the shader.
const lodF = p => Math.pow(clamp(p * 1.6667 / (p + 40), 0, 1), 1.2);
// Branches thinner than this on screen (px) are left out; coarser from afar and in the shadow map. Same formula in the shader.
const limbPx = (p, shadow) => mix(1.10, .62, clamp((p - 5) / 20, 0, 1)) * (shadow ? 1.7 : 1);

// ---------------------------------------------------------------------------------------------------------------------------------------------------
const CLUMPY = new Set(['maple', 'oak', 'fruit', 'poplar', 'bush', 'hedge']), LEAVES = new Set(['maple_orange', 'maple_red', 'oak_gold', 'oak_brown', 'leaf_green', 'leaf_olive', 'leaf_small', 'bush_green', 'bush_autumn']); // plants whose crown is drawn in clumps from afar, see CARD_FRAG
// Leaf drawings as two texture arrays. art: what a worker has cut out (textures.js leavesFor); without it they are cut out here, from the large picture if the page has it. Once they are on the card nobody keeps their numbers
function leafArrays(gfx, need, art) {
  const old = gfx._leaf, snow = gfx.U.uSnow?.value > .5; if (old && old.snow === snow && need.every(c => old.at[c] !== undefined)) return old; old?.col.dispose(); old?.nor.dispose();
  if (!art || art.snow !== snow || need.some(c => !art.need.includes(c))) art = cutLeaves(gfx.leaves, need, snow); const { A, B, lv, n, mean } = art; let { data, nd, far } = art;
  const col = new THREE.DataArrayTexture(data[0], A, A, n); col.format = THREE.RGBAFormat; col.colorSpace = THREE.SRGBColorSpace; col.minFilter = THREE.LinearMipmapLinearFilter; col.magFilter = THREE.LinearFilter; col.generateMipmaps = false; col.anisotropy = Math.min(4, gfx.q.aniso); col.mipmaps = data.map((d, l) => ({ width: A >> l, height: A >> l })); col.needsUpdate = true;
  col.onUpdate = () => { const gl = gfx.renderer.getContext(); for (let l = 1; l < lv; l++) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, l, 0, 0, 0, A >> l, A >> l, n, gl.RGBA, gl.UNSIGNED_BYTE, data[l]); data = art.data = col.image.data = col.onUpdate = null; };
  const nor = new THREE.DataArrayTexture(nd, B, B, n); nor.format = THREE.RGBAFormat; nor.minFilter = THREE.LinearMipmapLinearFilter; nor.magFilter = THREE.LinearFilter; nor.generateMipmaps = true; nor.needsUpdate = true;
  nor.onUpdate = () => { const gl = gfx.renderer.getContext(); for (const q in far) far[q].forEach((d, i) => { if (d) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, i + 2, 0, 0, +q, B >> (i + 2), B >> (i + 2), 1, gl.RGBA, gl.UNSIGNED_BYTE, d); }); nd = far = art.nd = art.far = nor.image.data = nor.onUpdate = null; };
  if (gfx.renderer?.initTexture) for (const t of [col, nor]) gfx.renderer.initTexture(t); return gfx._leaf = { snow, col, nor, mean, at: Object.fromEntries(art.need.map((c, i) => [c, i])) };
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------
const TREE = /* glsl */`
uniform highp sampler2D tVeg, tTree, tState, tHeight; uniform vec2 uGrid; uniform float uPx, uFrost, uPxS, uLod; // uPx: device pixels per metre at distance 1 (drone) or everywhere (map view); uPxS: what the shadow map can show; uLod: share of the cards when very many plants are in view
uniform int uBlN; uniform vec4 uBl[${MAXB}], uBlA[${MAXB}]; // explosions: x, z, radius, push | shaking, -, -, -
uniform int uFdN; uniform vec4 uFd[${MAXF}]; uniform float uFdK[${MAXF}]; // points that must stay visible: x, y, z, radius | how far the crowns have opened there (0..1)
uniform vec4 uGale; // storm: direction x, z, strength 0..1, -
in float iT;
vec4 VT(int i){ return texelFetch(tVeg, ivec2(i & ${TW - 1}, i >> 10), 0); }
struct Tree { vec3 p; float s, yaw, seed; int look; ivec4 v0; vec4 v1, v2, v3, st, sb; float cy, sy, px, f; }; // v3: how far the leaves stream in a storm, how far the stem bends (share of the height)
Tree tree(){
  int i = int(iT + 0.5) * 2; ivec2 q = ivec2(i & ${TW - 1}, i >> 10); vec4 a = texelFetch(tTree, q, 0), b = texelFetch(tTree, q + ivec2(1, 0), 0); Tree t; int v = int(b.y + 0.5) * 4;
  t.p = a.xyz; t.s = a.w; t.yaw = b.x; t.look = int(b.z + 0.5); t.seed = b.w; t.v0 = ivec4(VT(v)); t.v1 = VT(v + 1); t.v2 = VT(v + 2); t.v3 = VT(v + 3); t.st = texelFetch(tState, q, 0); t.sb = texelFetch(tState, q + ivec2(1, 0), 0); t.cy = cos(t.yaw); t.sy = sin(t.yaw);
  t.px = uPersp > 0.5 ? uPx / max(1.0, distance(uCamPos, t.p + vec3(0.0, t.v2.y, 0.0))) : uPx; float q1 = t.px;
  #ifdef SHADOW
  q1 = min(q1, uPxS); float ld = min(1.0, uLod);
  #else
  float ld = uLod;
  #endif
  t.f = min(1.0, pow(clamp(q1 * 1.6667 / (q1 + 40.0), 0.0, 1.0), 1.2) * ld); return t;
}
vec3 yaw3(Tree t, vec3 v){ return vec3(t.cy * v.x + t.sy * v.z, v.y, -t.sy * v.x + t.cy * v.z); }
vec3 unyaw(Tree t, vec3 v){ return vec3(t.cy * v.x - t.sy * v.z, v.y, t.sy * v.x + t.cy * v.z); }
float groundAt(vec2 p){ return texture(tHeight, (p / 2.4 + 0.5) / (uGrid * 0.25 + 1.0)).r; }
// turn around the break of the stem, towards the direction of the fall
vec3 fallV(Tree t, vec3 v){ float a = t.st.x; if (a <= 0.0) return v; vec2 d = vec2(cos(t.st.y), sin(t.st.y)); float h = dot(v.xz, d), c = cos(a), s = sin(a); vec2 side = v.xz - d * h; float h2 = h * c + v.y * s, y2 = v.y * c - h * s; return vec3(d * h2 + side, y2).xzy; }
// wind and blast move the point w (relative to the foot, already turned); k = share of the height
vec3 sway(Tree t, vec3 w, float k, float rnd){
  float ph = dot(t.p.xz, vec2(0.061, 0.047)), g = 0.62 + 0.38 * sin(uTime * 0.37 + ph * 1.7), big = t.v1.x * t.s; vec2 o = uWind * (0.35 + 0.55 * sin(uTime * 1.25 + t.seed * 6.3 + ph) + 0.25 * sin(uTime * 2.9 + t.seed * 19.0)) * g * k * k * min(0.018 * big, 0.17);
  o += vec2(sin(uTime * 2.3 + rnd * 40.0), cos(uTime * 1.9 + rnd * 57.0)) * 0.035 * k * g; vec3 r = vec3(o.x, -length(o) * 0.15, o.y);
  if (uGale.z > 0.0) { float gu = 0.80 + 0.13 * sin(uTime * 2.1 + ph * 3.0 + t.seed * 5.0) + 0.07 * sin(uTime * 5.3 + t.seed * 23.0), b = t.v3.y * uGale.z * gu * big * k * k; r.xz += uGale.xy * b; r.y -= b * b / max(big, 1.0) * 0.55; }
  for (int i = 0; i < uBlN; i++) { vec2 e = t.p.xz - uBl[i].xy; float l = max(length(e), 0.6), q = 1.0 - l / uBl[i].z; if (q > 0.0) { q *= q; vec2 u = e / l; r.xz += u * (uBl[i].w * q * k * min(big * 0.26, 2.4)); r.y -= abs(uBl[i].w) * q * k * k * big * 0.05; r += vec3(sin(rnd * 91.0 + uTime * 31.0), cos(rnd * 53.0 + uTime * 27.0), sin(rnd * 71.0 + uTime * 35.0)) * (uBlA[i].x * q * k * 0.30); } }
  return r;
}
vec3 place(Tree t, vec3 l, float rnd){ // from the plant's own space into the world
  vec3 w = yaw3(t, l * t.s); float br = t.st.z * t.s; if (t.st.x > 0.0 && w.y > br) { w.y -= br; w = fallV(t, w); w.y += br; } else w += sway(t, w, clamp(l.y / t.v1.x, 0.0, 1.0), rnd);
  w += t.p; if (t.st.x > 0.3) { float gr = groundAt(w.xz) + 0.04 + rnd * 0.30 * min(1.0, t.s * t.v1.x * 0.12) * (1.0 - 0.75 * t.st.w); w.y = mix(w.y, max(w.y, gr), smoothstep(0.3, 1.0, t.st.x)); w.y = mix(w.y, min(w.y, gr + (w.y - gr) * 0.22), t.st.w); } return w;
}
// storm: whatever hangs around the middle of the crown is blown over to the lee side, keeping its distance
vec3 stream(Tree t, vec3 w, vec3 l, float rnd){
  if (uGale.z <= 0.0 || t.v3.x <= 0.0 || t.st.x > 0.3) return w; vec3 q = yaw3(t, (l - t.v2.xyz) * t.s); float d = length(q), k = t.v3.x * uGale.z * smoothstep(0.0, 0.45, d / (t.v1.y * t.s)) * (0.85 + 0.15 * sin(uTime * 8.0 + rnd * 31.0 + d * 2.0)); if (d < 1e-3) return w; vec3 e = normalize(q / d + vec3(uGale.x, -0.16, uGale.y) * k); return w + e * d - q;
}
vec3 turnN(Tree t, vec3 n){ n = yaw3(t, n); return t.st.x > 0.0 ? fallV(t, n) : n; }
vec3 viewTo(vec3 w){
  #ifdef SHADOW
  return uSunDir;
  #else
  return uPersp > 0.5 ? normalize(uCamPos - w) : uViewDir;
  #endif
}
// how much a crown has to open at w, for a leaf card of this half size (a card that reaches into the circle counts as well)
float fadeAt(vec3 w, float size, float wide){ float k = 0.0; for (int i = 0; i < uFdN; i++) { vec3 d = w - uFd[i].xyz, V = uPersp > 0.5 ? normalize(uCamPos - uFd[i].xyz) : uViewDir; float a = dot(d, V), R = uFd[i].w * wide + size * 0.6; k = max(k, uFdK[i] * smoothstep(0.1, 0.7, a) * (1.0 - smoothstep(R * 0.72, R * 1.20, length(d - V * a)))); } return k; }
`;
const CARD_VERT = TREE + /* glsl */`
uniform vec4 uTwig, uBough; uniform float uPine; // the layers that show leafless twigs, boughs of spruce and heaps of snow, pine shoots
out vec3 vUv; out vec3 vW, vNc, vR, vU, vTint; out vec4 vX; out float vC; out vec3 vE, vM; flat out vec4 vF; flat out vec3 vB; uniform sampler2DArray uLeaf; // vC: 1 = seen from afar, where the crown shows clumps instead of leaves | vE: place in the crown, 1 = its surface | vM: mean colour of the drawing | vB: radius, half height, number of the tree | vX: ao, -, frost/burn, leafiness | vF: kind (5 = leafless twigs, 6 = heap of snow, 7 = pine), random, seed, far
void gone(){ gl_Position = vec4(0.0, 0.0, 9.0, 1.0); }
// Crowns open where own men would be hidden: whole cards go, never single pixels. Every card has its own number and shrinks to nothing when the opening passes it. A crown is many cards deep,
// so only one in twelve stays in the middle of an opening and more towards its rim; branches and stem stay. The shadow keeps the full crown. w: middle of the card, own: its number
float stays(Tree t, vec3 w, float size, float own){
  #ifdef SHADOW
  return 1.0;
  #else
  if (t.sb.z < 0.5) return 1.0; float k = fadeAt(w, size, clamp(t.v1.x * t.s * 0.2, 0.5, 1.0)); /* a hedge only gets a gap as wide as the man needs */ return k <= 0.0 ? 1.0 : smoothstep(0.0, 1.0, clamp((hashf(own * 0.731 + t.seed * 5.17) - k * 0.98) / 0.12 + 1.0, 0.0, 1.0));
  #endif
}
void main(){
  Tree t = tree(); vUv = vec3(0.0); vW = vNc = vR = vU = vTint = vec3(0.0); vX = vF = vec4(0.0); vC = 0.0; vE = vM = vB = vec3(0.0); int k = int(position.z + 0.5), grp = int(t.v2.w + 0.5); float F = t.f;
  #ifdef SHADOW
  F *= 0.62;
  #endif
  float n = float(t.v0.y), nd = min(n, max(t.v1.w, n * F)), r = floor(float(k) / float(grp)), ng = nd / float(grp); if (float(k) >= n || r >= ng) { gone(); return; }
  int b = t.v0.x + k * 4; vec4 A = VT(b), B = VT(b + 1), C = VT(b + 2), D = VT(b + 3); int code = int(D.w + 0.5), kind = code >> 3, slot = code & 7; bool core = kind == 3, whole = kind == 4; float o1 = core || whole ? smoothstep(1.2, 2.3, pow(nd / n, -0.5)) : 1.0; if (o1 <= 0.0) { gone(); return; } if (whole) kind = 1; float rnd = D.z;
  float in1 = clamp((ng - r) / (ng * 0.14 + 0.6), 0.0, 1.0), leaf = t.sb.y, comp = pow(nd / n, -0.5); if (hashf(rnd * 61.7 + t.seed) > leaf + 0.001) { gone(); return; }
  if (nd >= n) in1 = 1.0; float cx = position.x, cy = position.y; vec3 p, N, R, U, V; vec2 uv; vec3 c0 = t.v2.xyz, rad = vec3(t.v1.y, t.v1.z, t.v1.y); float far = smoothstep(1.4, 4.5, comp);
  if (kind == 0 || core) {
    float s0 = A.w, s = min(s0 * comp, C.w >= 0.0 ? D.x : D.x); s *= in1 * o1; float grow = max(0.0, s - s0) * 0.5; vec3 cp = A.xyz; if (!core) { vec3 e = cp - c0; cp -= e * min(0.5, grow * 0.72 / max(0.3, length(e))); }
    p = place(t, cp, rnd); float st = stays(t, p, s * 0.5 * t.s, r); if (st <= 0.0) { gone(); return; } s *= st; vec3 d = turnN(t, B.xyz); V = viewTo(p);
    #ifdef SHADOW
    vec3 f = normalize(d * 0.25 + V);
    #else
    float dv = dot(d, V); vec3 f = normalize(d * (core ? 0.0 : 0.62) * (dv < 0.0 ? 0.35 : 1.0) + V);
    #endif
    float ro = B.w + sin(uTime * 5.3 + rnd * 47.0) * 0.045 * smoothstep(24.0, 60.0, t.px); vec3 rt = normalize(cross(vec3(0.0, 1.0, 0.0), f) + vec3(1e-4, 0.0, 0.0)), u0 = cross(f, rt); R = rt * cos(ro) + u0 * sin(ro); U = -rt * sin(ro) + u0 * cos(ro);
    vec2 q = vec2(cx, cy * 2.0 - 1.0) * s * 0.5 * t.s; vec3 o = R * q.x * D.y + U * q.y; p += o; uv = vec2(cx * 0.5 + 0.5, 1.0 - cy);
    vec3 lp = cp + unyaw(t, o) / t.s, e = (lp - c0) / rad; N = normalize(mix(C.xyz, normalize(e / rad + vec3(0.0, 1e-3, 0.0)), core ? 1.0 : 0.45)); N = turnN(t, N);
  } else if (kind == 1) {
    float L = min(A.w * comp, A.w * D.x), w = L * B.w / A.w, tp = abs(D.y) > 0.001 ? mix(1.0, abs(D.y), cy) : 1.0; L *= mix(0.55, 1.0, in1); w *= in1 * o1; float st = stays(t, place(t, A.xyz + B.xyz * L * 0.5, rnd), L * 0.5 * t.s, r); if (st <= 0.0) { gone(); return; } L *= st; w *= st; vec3 lp = A.xyz + B.xyz * L * cy; p = stream(t, place(t, lp, rnd), lp, rnd); V = viewTo(p); U = turnN(t, B.xyz); if (uGale.z > 0.0 && t.v3.x > 0.0) U = normalize(U + vec3(uGale.x, 0.0, uGale.y) * t.v3.x * uGale.z * 0.8 * cy); R = normalize(cross(U, V)); p += R * cx * w * 0.5 * tp * t.s;
    uv = vec2(cx * 0.5 + 0.5, D.y < 0.0 ? cy : 1.0 - cy); if (D.y < 0.0) U = -U; vec3 lq = lp + unyaw(t, R) * cx * w * 0.5, e = (lq - c0) / rad; N = turnN(t, normalize(mix(C.xyz, normalize(e / rad + vec3(0.0, 1e-3, 0.0)), 0.5)));
  } else {
    float wd = min(comp, 2.6) * in1, bl = floor(D.y) / 1000.0, uh = fract(D.y); wd *= stays(t, place(t, mix(A.xyz, B.xyz, cy), rnd * 0.2 + 0.4), length(C.xyz) * t.s, r); vec3 lp = mix(A.xyz, B.xyz, cy) + C.xyz * cx * wd * mix(1.0, D.x, cy); p = stream(t, place(t, lp, rnd * 0.2 + 0.4), lp, rnd * 0.2); U = turnN(t, normalize(B.xyz - A.xyz)); R = turnN(t, normalize(C.xyz)); uv = vec2(bl + cx * uh, 1.0 - mix(A.w, B.w, cy)); vec3 e = (lp - c0) / rad; N = turnN(t, normalize(e / rad + vec3(0.0, 0.35 / rad.y, 0.0)));
  }
  float ao = kind == 1 || kind == 0 || core ? C.w : C.w; float hs = smoothstep(-0.9, 0.7, (kind == 2 ? mix(A.y, B.y, cy) : A.y) / rad.y - c0.y / rad.y); ao = mix(ao, mix(0.62, 1.0, hs), core ? far : far * 0.7);
  vec4 T = VT(t.look + slot); vC = kind == 0 && fract(T.a) > 0.1 ? 1.0 - smoothstep(26.0, 60.0, t.px) : 0.0; vec3 tint = T.rgb; tint *= (0.93 + 0.14 * hashf(t.seed * 7.7)) * (1.0 + (rnd - 0.5) * mix(0.14, 0.06, vC)); tint.r *= 0.95 + 0.10 * hashf(t.seed * 3.1); tint *= tint;
  #ifndef SHADOW
  if (vC > 0.0) { vE = (p - place(t, c0, 0.35)) / (rad * t.s); vB = vec3(rad.x * t.s, rad.y * t.s, t.seed); vM = textureLod(uLeaf, vec3(0.5, 0.5, T.a), 9.0).rgb; }
  #endif
  vUv = vec3(uv, T.a); vW = p; vNc = N; vR = R; vU = U; vTint = tint; vF = vec4(T.a == uTwig.x || T.a == uTwig.y || T.a == uTwig.z || T.a == uTwig.w ? 5.0 : T.a == uBough.w ? 6.0 : T.a == uBough.x || T.a == uBough.y || T.a == uBough.z ? 1.0 : T.a == uPine ? 7.0 : float(kind), rnd, t.seed, far); vX = vec4(ao, 0.0, t.sb.x, 1.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`.replace('void gone()', 'float hashf(float x){ return fract(sin(x * 12.9898 + 4.1) * 43758.5453); }\nvoid gone()');
const CARD_FRAG = /* glsl */`
uniform sampler2DArray uLeaf, uLeafN; in vec3 vUv; in vec3 vW, vNc, vR, vU, vTint; in vec4 vX; in float vC; in vec3 vE, vM; flat in vec4 vF; flat in vec3 vB; out vec4 outColor;
uniform float uSunPush, uTrans, uFrosted, uSunLeak; uniform vec3 uBarkCol; uniform vec4 uTone; // depth between leaves, depth inside the crown, single leaves, light that wraps around
// Clumps: the surface of the crown bulges in lobes of about half a metre. Six waves make the pattern, the leaves themselves fray its edges. Returns the light on it: 1 = as the plain crown.
const mat3 LOBE1 = mat3(0.0, 2.92, 4.72, 0.0, -3.64, 5.90, 4.14, 6.69, 0.0), LOBE2 = mat3(-3.12, 5.05, 0.0, 6.27, 0.0, 3.87, 5.43, 0.0, -3.36);
float clumps(vec3 leaf){
  vec3 n = normalize(vE), q = n * vB.xyx * 1.6 + leaf * 0.26 + vB.z * vec3(17.0, 31.0, 23.0); q += 0.30 * sin(q.yzx * 1.7 + 0.6); vec3 a = q * LOBE1, b = q * LOBE2; float h = (dot(sin(a), vec3(1.0)) + dot(sin(b), vec3(1.0))) / 3.0;
  vec3 g = (LOBE1 * cos(a) + LOBE2 * cos(b)) / 3.0; g -= n * dot(n, g); vec3 L = normalize(uSunDir + vec3(0.0, 0.55, 0.0)); float li = (dot(normalize(n - g * 0.12), L) - dot(n, L)) * 2.6;
  return 1.24 * mix(0.50, 1.0, smoothstep(-0.80, 0.10, h)) * (1.0 + 0.32 * clamp(li, 0.0, 1.0) - 0.40 * clamp(-li, 0.0, 1.0));
}
void main(){
  vec4 t = texture(uLeaf, vUv, -0.5); float a = t.a; // from close by half a mip level sharper than usual: leaves must stay crisp
  #ifdef A2C
  a = clamp((a - 0.5) / max(fwidth(a), 0.04) + 0.5, 0.0, 1.0); if (a < 0.02) discard;
  #else
  if (a < 0.5) discard; a = 1.0;
  #endif
  vec3 m = texture(uLeafN, vUv, 1.5 * vC).rgb; vec2 q = m.rg * 2.0 - 1.0; float nz = sqrt(max(0.05, 1.0 - dot(q, q))); vec3 V = uPersp > 0.5 ? normalize(uCamPos - vW) : uViewDir, R = normalize(vR), U = normalize(vU), Fc = normalize(cross(R, U)); if (dot(Fc, V) < 0.0) Fc = -Fc;
  vec3 Nc = normalize(vNc), Nl = normalize(R * q.x + U * q.y + Fc * nz), N = normalize(Nc * (1.0 + vF.w) + (Nl - Fc * 0.45) * uTone.z); float cav = mix(1.0, m.b, uTone.x), deep = mix(1.0, vX.x, uTone.y), wrap = uTone.w, tw = vF.x > 4.5 && vF.x < 5.5 ? 1.0 : 0.0;
  if (vF.x == 2.0) { N = normalize(Nc * (0.40 + vF.w) + Nl * 1.1); wrap = 0.42; } // fronds: stiff leaflets with a light and a dark side
  if (vF.x == 6.0) { N = normalize(Nc * 0.6 + Nl); deep = mix(1.0, vX.x, 0.3); wrap = 0.40; }
  if (tw > 0.5) { N = normalize(Nc * (0.75 + vF.w) + Nl * 1.3); deep = pow(vX.x, 1.8); cav = mix(1.0, m.b, 0.7); wrap = 0.38; }
  vec3 alb = t.rgb * vTint; if (vC > 0.0) alb = mix(alb, vM * vTint, 0.60 * vC) * mix(1.0, clumps(Nl - Fc), vC); float ao = deep * mix(0.45, 1.0, cav), tr = uTrans;
  if (uSnow > 0.0) { // rime on all leaves, crumbs of snow on what looks up; twigs and boughs carry their frost in the drawing already
    vec4 ns = texture(uNoise, vW.xz * 0.31 + vW.y * 0.23); float up = N.y * 0.70 + Nl.y * 0.45, ow = vF.x == 1.0 || (vF.x > 4.5 && vF.x < 6.5) ? 1.0 : 0.0;
    if (ow > 0.5) { alb = mix(alb, uSnowCol, uSnow * 0.22 * smoothstep(0.55, 1.0, up + (ns.r - 0.5) * 0.9)); tr *= 0.15; }
    else { float ri = vF.x == 7.0 ? 0.0 : uSnow * 0.22 * smoothstep(-0.1, 0.7, up), sn = uSnow * 0.85 * smoothstep(0.80, 1.04, up * 0.60 + (Nl.y - 0.25) * 0.45 + (ns.r - 0.5) * 1.3 + (m.b - 0.7) * 0.5); if (vF.x == 7.0) sn = uSnow * 0.94 * smoothstep(0.50, 0.74, (1.0 - vUv.y) * 0.62 + up * 0.26 + (ns.r - 0.5) * 0.55 + (m.b - 0.7) * 0.25); alb = mix(mix(alb, vec3(0.46, 0.43, 0.42), ri), uSnowCol, sn); tr *= (1.0 - sn) * 0.7; }
  }
  if (vX.z > 0.0) { float b = smoothstep(vF.y * 0.55, vF.y * 0.55 + 0.4, vX.z); alb = mix(alb, vec3(0.030, 0.026, 0.023), b); tr *= 1.0 - b; }
  float sh = mix(uSunLeak * (1.0 - 0.45 * tw), 1.0, shadowAt(vW + uSunDir * uSunPush, Nc)) * mix(0.62, 1.0, deep) * mix(0.55, 1.0, cav); outColor = vec4(shade(alb, normalize(N + uSunDir * wrap), V, vW, 0.78, 0.0, ao, sh, tr), a); // some sun always gets through a crown
}`;
const CARD_DEPTH = /* glsl */`
uniform sampler2DArray uLeaf; in vec3 vUv; out vec4 outColor; void main(){ if (texture(uLeaf, vUv).a < 0.5) discard; outColor = vec4(1.0); }`;

// Stems and branches: ribbons that turn to the viewer, shaded as round bars.
const LIMB_VERT = TREE + /* glsl */`
out vec3 vW, vS, vF3, vTint; out vec3 vUvx; out vec4 vX; flat out float vLay; // vUvx: across -1..1, along, radius | vX: coverage, -, burn, height share
void main(){
  Tree t = tree(); vW = vS = vF3 = vTint = vec3(0.0); vUvx = vec3(0.0); vX = vec4(0.0); vLay = 0.0; int k = int(position.z + 0.5); gl_Position = vec4(0.0, 0.0, 9.0, 1.0); if (k >= t.v0.w) return;
  int b = t.v0.z + k * 4; vec4 A = VT(b), B = VT(b + 1), C = VT(b + 2), D = VT(b + 3); int slot = int(D.w + 0.5); float y = position.y, x = position.x, burn = t.sb.x, fr = uFrost * (slot == 5 ? 0.25 : 1.0) * (1.0 - burn);
  if (A.w < 0.0 && burn < 0.2) return; float cut = burn * min(0.015, 0.0016 * t.v1.x), ra = max(abs(A.w) - cut, 0.0), rb = max(abs(B.w) - cut, 0.0); if (ra + rb <= 0.0) return; // fire eats the thin wood, what is left ends in points; a negative radius marks stumps of boughs that only a burnt tree shows
  float rs = mix(ra, rb, y) * t.s + fr * 0.024, wide = (max(ra, rb) * t.s + fr * 0.024) * 2.0 * t.px, lim = mix(1.10, 0.62, clamp((t.px - 5.0) / 20.0, 0.0, 1.0));
  #ifdef SHADOW
  lim *= 1.7;
  #else
  lim /= max(1.0, uLod);
  #endif
  if (wide < lim) return;
  vec3 l = y > 0.5 ? B.xyz : A.xyz, T0 = y > 0.5 ? D.xyz : C.xyz, w = place(t, l + T0 * (y - 0.5) * min(rs * 0.5 / t.s, 0.06), 0.35), T = normalize(turnN(t, T0)), V = viewTo(w), s = cross(T, V); float sl = length(s); s = sl > 1e-3 ? s / sl : vec3(1.0, 0.0, 0.0);
  float mn = 0.55 / t.px, r1 = max(rs, mn); w += s * x * r1; vW = w; vS = s; vF3 = normalize(cross(s, T)); if (dot(vF3, V) < 0.0) vF3 = -vF3; vec4 L = VT(t.look + slot); vTint = L.rgb * L.rgb * (0.92 + 0.16 * fract(t.seed * 13.7)); vLay = L.a;
  vUvx = vec3(x, C.w + y * distance(A.xyz, B.xyz) / 1.6, rs); vX = vec4(clamp(rs / r1, 0.0, 1.0) * smoothstep(lim, lim * 1.3, wide), 0.0, burn, l.y / t.v1.x);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;
const LIMB_FRAG = /* glsl */`
uniform sampler2DArray uSolid; uniform float uSunPush, uFrost; in vec3 vW, vS, vF3, vTint; in vec3 vUvx; in vec4 vX; flat in float vLay; out vec4 outColor;
void main(){
  float a = vX.x;
  #ifndef A2C
  if (a < 0.5) discard; a = 1.0;
  #endif
  float x = clamp(vUvx.x, -1.0, 1.0); vec3 S1 = normalize(vS), F1 = normalize(vF3), N0 = normalize(S1 * x + F1 * sqrt(max(0.02, 1.0 - x * x))), N = N0, V = uPersp > 0.5 ? normalize(uCamPos - vW) : uViewDir;
  vec2 uv = vLay < 0.5 ? vec2(asin(x) * vUvx.z / 0.85, vUvx.y * 0.72) : vec2(asin(x) * vUvx.z / 1.6, vUvx.y); float lay = vLay < 0.5 ? BARK0 : BARK1; vec4 t = texture(uSolid, vec3(uv, lay)); vec2 dx = dFdx(uv), dy = dFdy(uv); float ft = max(dot(dx, dx), dot(dy, dy)), kr = (vLay < 0.5 ? 0.045 : 0.015) * (1.0 - smoothstep(0.0002, 0.003, ft));
  if (kr > 0.0005) N = bumpN(N0, vW, t.a, texture(uSolid, vec3(uv + dx, lay)).a, texture(uSolid, vec3(uv + dy, lay)).a, kr);
  vec3 mb = vLay < 0.5 ? BARKM : t.rgb, alb = mix(mb, t.rgb, 0.62) * vTint; float ao = 0.74 + 0.26 * t.a;
  if (vLay > 0.5) { vec4 n = texture(uNoise, vec2(vUvx.y * 0.21, vTint.r * 3.1)); alb = mix(alb, vec3(0.055, 0.058, 0.070), smoothstep(0.17, 0.02, vX.w + (n.r - 0.5) * 0.16) * 0.92); }
  if (uSnow > 0.0) { vec4 ns = texture(uNoise, vW.xz * 0.23 + vW.y * 0.13); float thin = smoothstep(0.17, 0.05, vUvx.z) * smoothstep(0.02, 0.12, vX.w), up = N0.y + (ns.g - 0.5) * 0.9, sn = smoothstep(mix(0.45, 0.02, thin), mix(0.85, 0.42, thin), up) * mix(0.75, 0.94, thin) * (1.0 - vX.z) * smoothstep(0.012, 0.045, vX.w); alb = mix(alb, uSnowCol, sn); ao = mix(ao, 1.0, sn); }
  if (vX.z > 0.0) { vec4 n = texture(uNoise, vec2(vUvx.y * 0.22 + vTint.r * 5.0, asin(x) * 0.30)); alb = mix(alb, mix(vec3(0.016, 0.014, 0.013), vec3(0.070, 0.063, 0.057), smoothstep(0.52, 0.80, n.r * 0.7 + n.b * 0.3)) * (0.45 + t.a), smoothstep(0.0, 0.5, vX.z)); } // charred: black with grey streaks of ash along the wood
  float sh = mix(0.33, 1.0, shadowAt(vW + uSunDir * min(uSunPush, 0.35), N0)); outColor = vec4(shade(alb, N, V, vW, 0.9, 0.0, ao, sh, 0.25), a);
}`;
const LIMB_DEPTH = `in vec4 vX; out vec4 o; void main(){ o = vec4(1.0); }`;

// ---------------------------------------------------------------------------------------------------------------------------------------------------
const floatTex = (list, comps = 4) => { const n = list.length / comps, h = Math.max(1, Math.ceil(n / TW)), d = new Float32Array(TW * h * 4); d.set(list); const t = new THREE.DataTexture(d, TW, h, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; };
const quads = (n, y0 = 0) => { const pos = new Float32Array(n * 12), idx = new Uint16Array(n * 6); for (let i = 0; i < n; i++) { pos.set([-1, y0, i, 1, y0, i, 1, 1, i, -1, 1, i], i * 12); idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6); } return { pos: new THREE.BufferAttribute(pos, 3), idx: new THREE.BufferAttribute(idx, 1) }; };

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Ground cover around the view. Two kinds of plants stand in tiles of 7.2 m that are drawn as instances:
// - the sward: blades in exactly the colour of the ground below them, combed the same way as the fur in the ground picture. It rises out of the ground at 32 to 44 pixels per metre, first as strips of broad blades,
//   from about 50 pixels per metre as dense tufts with single blades (sown fields from 12). From further away the ground picture alone is the meadow. Blades are about 0.2 m high: men who lie down must stay visible.
// - single plants: stalks, weeds, dry tufts, reeds, standing crops. They have their own colour and thin out with the zoom.
// Every plant finds its place, its kind and the ground colour in the vertex shader, so digging, burning and trampling (terrain.dyn) act at once.
const TUFTS = Math.round(TILE * TILE * DMAX), WT = 26, PN = 512, PC = .2;
// Tall crops stand as single plants in rows (class Crops), below them only a few weeds: [drawings, plants in each of them, height of the drawing (m), distance of the rows (m), plants per m2, colour of the field in the sun, 1 = all heads look to one side]
const CROPS = { maize: [['maize', 'maize_b'], 3, 2.25, .75, 4.6, '#b8995f', 0], sunflower: [['sunflower', 'sunflower'], 3, 1.95, .75, 4.0, '#a08558', 1], green: [['maize_green', 'maize_green_b'], 2, 2.35, .75, 4.6, '#7f8c3e', 0] };
const lodG = p => { const x = clamp((p - 3.2) / 44, 0, 1); return Math.pow(x, 1.15); };

const COVER_HEAD = /* glsl */`
uniform highp sampler2D tCov, tTab, tHeight, tFar; uniform vec3 uRim; /* metres of land beyond the edge that belong to the grids, points of the wide height grid tFar, last metre with grass */ uniform sampler2D tDyn; uniform sampler2DArray uGround; uniform vec2 uGrid; uniform vec2 uFaint; uniform float uPx, uDens, uTurf, uSown, uGrass, uCrop; uniform vec3 uWide; /* share of the sward that consists of strips (see below) instead of tufts: 1 from afar, 0 near | share of the plants that is drawn | depth of the hollows between tufts */ uniform vec4 uGale, uPress; uniform sampler2D tPress, tTrod; uniform float uPressP, uTrod; /* tTrod: ways through standing corn, uTrod: 1 / its size, 0 = none yet */ uniform int uBlN; uniform vec4 uBl[${MAXB}]; // tPress: what men and vehicles press down, uPress: middle of that picture on the map, half its size, strength, uPressP: its full size
#ifdef TERRAIN
uniform highp sampler2D tFdir; uniform sampler2D tMoist; uniform vec4 uSf[32]; uniform vec3 uLt[NL]; uniform float uWinter, uDesert;
#else
uniform vec3 uFlat[16];
#endif
flat out float vTurf; /* 1 = sward, 1.25 = sown field, 0 = other plants, .05 to .45 = thin ones, the more the fainter, from 3 = strip of the far sward (+ its number) */ out vec3 vUv, vW, vN, vG, vC, vI, vK; // vG: ground colour here, vC: own colour, vI: 1 / mean of the drawing, vK: height share, share of the own colour, brightness
float h1(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec4 h4(vec2 p){ vec4 q = fract(vec4(p.xyxy) * vec4(0.1031, 0.1030, 0.0973, 0.1099)); q += dot(q, q.wzxy + 33.33); return fract((q.xxyz + q.yzzw) * q.zywx); }
float pressed(vec2 p){ vec2 d = abs(p - uPress.xy); return uPress.w <= 0.0 || max(d.x, d.y) > uPress.z ? 0.0 : texture(tPress, p / uPressP).r * uPress.w; }
// direction of the rows: the same picture the ground takes its furrows from
float rowA(vec2 p, float ad){
  #ifdef TERRAIN
  return texelFetch(tFdir, ivec2((p + uRim.x) / 2.4), 0).r * 3.14159265;
  #else
  return mod(ad, 16.0) * 0.392699;
  #endif
}
float trodden(vec2 p){ return uTrod > 0.0 ? texture(tTrod, p * uTrod).r : 0.0; }
float gH(vec2 p){ if (uRim.x > 0.0 && (min(p.x, p.y) < 0.0 || p.x > uMap.x || p.y > uMap.y)) return texture(tFar, ((p + uRim.x) / 2.4 + 0.5) / uRim.y).r; return texture(tHeight, (p / 2.4 + 0.5) / (uGrid * 0.25 + 1.0)).r; }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1.0, 0.0)), f.x), mix(h1(i + vec2(0.0, 1.0)), h1(i + 1.0), f.x), f.y); }
float wave(vec2 p){ vec2 q = vec2(dot(p, vec2(-0.174, 0.985)) * 0.34, dot(p, vec2(0.985, 0.174)) * 0.95); return smoothstep(0.18, 0.82, vn(q) * 0.62 + vn(q * 2.3 + 7.3) * 0.38); } // long soft waves of the whole meadow, across the wind
float clump(vec2 p){ return vn(p * 1.05) * 0.62 + vn(p * 2.5 + 7.3) * 0.38; } // where the sward stands high (0..1)
${LUMPS}
float lump = 0.6; // set by groundAt: how high the tufts of the meadow stand here (art/nature/moist.js)
// colour of the ground here, as terrain.js mixes it, without its fine detail; lush = share of the green layer, comb = the way its fur lies
vec3 groundAt(int s, vec2 p, out float lush, out vec2 comb){
  comb = vec2(0.814, 0.581);
  #ifdef TERRAIN
  vec4 a = uSf[s * 2], t = uSf[s * 2 + 1], n1 = textureLod(uNoise, p * 0.0117, 0.0), n2 = textureLod(uNoise, p * 0.041 + 0.2, 0.0); vec3 A = textureLod(uGround, vec3(p / t.w, a.x), 5.0).rgb * uLt[int(a.x + 0.5)]; lush = 0.0;
  float mx = smoothstep(0.42, 0.58, n1.r * 0.7 + n2.g * 0.3); if (mx > 0.0) { A = mix(A, textureLod(uGround, vec3(vec2(0.81 * p.x + 0.5864 * p.y, -0.5864 * p.x + 0.81 * p.y) / (t.w * 1.43) + 0.37, a.x), 5.0).rgb * uLt[int(a.x + 0.5)], mx); comb = normalize(mix(comb, vec2(0.319, 0.948), mx)); }
  if (a.z > 0.0) { float th = 1.0 - a.z; bool straw = uDesert > 0.5 && a.y == STRAWL; lush = straw ? 0.8 * strawZone(a.z, n1, n2, textureLod(uNoise, p * 0.21, 0.0).g) * strawThick(textureLod(tMoist, (p + uRim.x) / (uMap.x + 2.0 * uRim.x), 0.0).r) : smoothstep(0.2, 0.8, a.w != 0.0 ? second(a.w, textureLod(tMoist, (p + uRim.x) / (uMap.x + 2.0 * uRim.x), 0.0).r, n1, n2) : smoothstep(th - 0.15, th + 0.15, n2.r * 0.54 + n1.b * 0.30 + textureLod(uNoise, p * 0.21, 0.0).g * 0.16)); vec3 B = straw ? STRAWC / t.rgb : textureLod(uGround, vec3(p / (t.w * 0.93) + 0.61, a.y), 5.0).rgb * uLt[int(a.y + 0.5)]; if (a.w != 0.0) B *= kin(textureLod(uGround, vec3(0.5, 0.5, a.x), 12.0).rgb * uLt[int(a.x + 0.5)], textureLod(uGround, vec3(0.5, 0.5, a.y), 12.0).rgb * uLt[int(a.y + 0.5)]); A = mix(A, B, lush); } if (a.w < 0.0) lush = 1.0 - lush;
  if (a.w != 0.0) { lump = lumps(p, 0.0); A *= lumpTone(smoothstep(0.24, 0.66, lump), abs(a.w) * 0.7); } // the ground between the blades goes the whole way
  return A * t.rgb * mix(vec3(1.0), mix(vec3(0.90, 0.88, 0.82), vec3(1.08, 1.07, 1.02), n1.g) * mix(0.95, 1.05, n2.a), (1.0 - 0.75 * uWinter - 0.4 * uDesert) * (1.0 - 0.6 * abs(a.w)));
  #else
  lush = smoothstep(0.5, 0.7, textureLod(uNoise, p * 0.041 + 0.2, 0.0).r); return uFlat[s];
  #endif
}
int surfAt(vec2 p){ int r = int(texelFetch(tCov, ivec2((clamp(p, vec2(0.0), uMap.xy - 0.1) + uRim.x) / 1.2), 0).r * 255.0 + 0.5); return r < 16 ? r : int(texelFetch(tTab, ivec2(0, r), 0).w + 0.5); }
vec3 slopeAt(vec2 p){ float e = 1.2; return normalize(vec3(gH(p - vec2(e, 0.0)) - gH(p + vec2(e, 0.0)), 2.0 * e, gH(p - vec2(0.0, e)) - gH(p + vec2(0.0, e)))); }
float gustAt(vec2 p, float r){ float ph = dot(p, uWind) * 0.42; return sin(uTime * 1.7 - ph) * 0.5 + sin(uTime * 2.9 - ph * 1.9 + r * 3.0) * 0.25 + 0.35; }
vec2 pushed(vec2 p, float r, float st){ vec2 o = vec2(0.0); if (uGale.z > 0.0) o = uGale.xy * uGale.z * (0.95 + 0.30 * sin(uTime * 6.0 - dot(p, uGale.xy) * 0.9 + r * 2.0)) * st; for (int b = 0; b < uBlN; b++) { vec2 d = p - uBl[b].xy; float l = max(length(d), 0.4), q = 1.0 - l / uBl[b].z; if (q > 0.0) o += d / l * uBl[b].w * q * q * 1.5; } return o; } // storm and blasts
`;
const COVER_VERT = COVER_HEAD + /* glsl */`
in vec2 iO; // corner of the tile
void main(){
  vTurf = 0.0; vUv = vW = vN = vG = vC = vI = vK = vec3(0.0); gl_Position = vec4(0.0, 0.0, 9.0, 1.0);
  float i = position.z; vec2 id = floor(iO / ${TILE.toFixed(1)} + 0.5); vec4 r = h4(vec2(i * 1.37 + id.x * 7.31, id.y * 5.17 + i * 0.61)), q0 = h4(id + 3.7); vec2 p = iO + fract(vec2(0.5) + i * vec2(0.7548776662, 0.5698402910) + q0.xy) * ${TILE.toFixed(1)} + (r.xy - 0.5) * 0.42;
  #ifdef GROUPS
  { float j = floor(i / 6.0); vec4 rg = h4(vec2(j * 2.71 + id.x * 3.37, id.y * 4.93 + j * 1.97)); vec2 pg = iO + fract(vec2(0.5) + j * vec2(0.7548776662, 0.5698402910) + q0.xy) * ${TILE.toFixed(1)} + (r.xy - 0.5) * (0.6 + 0.7 * rg.x); if (texelFetch(tTab, ivec2(0, int(texelFetch(tCov, ivec2((clamp(pg, vec2(0.1 - uRim.x), uMap.xy + uRim.x - 0.1) + uRim.x) / 1.2), 0).r * 255.0 + 0.5)), 0).y <= 0.0) { if (fract(r.y * 91.7) > 0.55 + 0.45 * rg.y) return; p = pg; r.z = rg.z; } } // stalks in the snow stand in groups of three to six of one kind
  #endif
  if (p.x < 0.6 - uRim.z || p.y < 0.6 - uRim.z || p.x > uMap.x + uRim.z - 0.6 || p.y > uMap.y + uRim.z - 0.6) return; vec4 cv = texelFetch(tCov, ivec2((p + uRim.x) / 1.2), 0); int row = int(cv.r * 255.0 + 0.5); vec4 T = texelFetch(tTab, ivec2(0, row), 0), X = texelFetch(tTab, ivec2(1, row), 0); if (cv.g <= 0.0 || T.x * max(uTurf, uSown) + X.x <= 0.0) return; // T: sward, row distance, green, ground surface | X: others, more of them at borders, even (1 = a sown field without hollows)
  bool field = X.z > 0.5 || T.y > 0.0; float grown = field ? uSown : uTurf, ad = floor(cv.a * 255.0 + 0.5), edge = floor(ad / 16.0) / 15.0; vec2 p1 = p; if (T.y > 0.0) { float an = rowA(p1, ad), c = cos(an), s = sin(an); vec2 q = vec2(c * p.x + s * p.y, -s * p.x + c * p.y); q.y = (floor(q.y / T.y) + 0.5) * T.y + (r.y - 0.5) * T.y * 0.22; p = vec2(c * q.x - s * q.y, s * q.x + c * q.y); }
  vec4 dy = texture(tDyn, p * uMap.zw), nq = textureLod(uNoise, p * 0.123 + 0.4, 0.0); float worn = field ? max(dy.a, trodden(p)) : dy.a, keep = smoothstep(0.545, 0.60, dy.r) * (1.0 - smoothstep(0.06, 0.26, dy.g)) * (1.0 - smoothstep(0.08, 0.40, dy.b)) * (1.0 - 0.80 * smoothstep(0.15, 0.8, worn)), low = mix(0.52, 1.0, smoothstep(0.7, 2.3, dy.r * 5.1 - 2.56)); // low: short grass within two metres of a trench
  float base = ${TUFTS.toFixed(1)} * cv.g * keep, many = 1.0, wx; 
  #ifdef TERRAIN
  if (uDesert > 0.5 && row < 16 && uSf[row * 2].y == STRAWL) many = min(0.7 + 4.5 * strawZone(uSf[row * 2].z, textureLod(uNoise, p * 0.0117, 0.0), textureLod(uNoise, p * 0.041 + 0.2, 0.0), textureLod(uNoise, p * 0.21, 0.0).g), max(0.7, 0.55 / (X.x * ${DMAX.toFixed(1)}))); // where dry grass grows on sand its tufts stand closer together
  #endif
  wx = base * uDens * X.x * many * (1.0 + X.y * edge) * (X.x > 0.05 ? 1.0 : 2.6 * smoothstep(0.50, 0.74, nq.r)); float far = field ? 0.0 : uPersp > 0.5 ? smoothstep(16.0, 34.0, distance(vec3(p.x, gH(p), p.y), uCamPos) / uPersp) : uWide.x, wt = base * uGrass * grown * T.x * (field ? 1.0 : uPersp > 0.5 ? mix(1.0, 0.22, far) : uWide.y); bool turf = i >= wx; float gr = turf ? clamp((wx + wt - i) / (0.10 * wt + 6.0), 0.0, 1.0) : clamp((wx - i) / (0.10 * wx + 0.7), 0.0, 1.0); if (gr <= 0.0) return; // sparse plants stand in groups
  float own = fract(r.z * 57.3), turn = mix(-0.08, 1.08, far); bool strip = turf && own < turn; if (turf) gr *= clamp(abs(own - turn) / 0.08, 0.0, 1.0); // tufts turn into strips one by one, each is small at that moment
  float lush; vec2 comb; vec3 gc = groundAt(row < 16 ? row : int(T.w + 0.5), p, lush, comb); int k = 0; vec4 A, B, C, D;
  if (turf) k = T.z > 0.5 ? (fract(r.z * 13.7) < clamp(lush * 1.25 - 0.12, 0.0, 1.0) ? 1 : 0) : (r.z <= texelFetch(tTab, ivec2(2, row), 0).y ? 0 : 1); else for (k = 2; k < 5; k++) if (r.z <= texelFetch(tTab, ivec2(2 + k * 4, row), 0).y) break;
  k = 2 + k * 4; A = texelFetch(tTab, ivec2(k, row), 0); B = texelFetch(tTab, ivec2(k + 1, row), 0); C = texelFetch(tTab, ivec2(k + 2, row), 0); D = texelFetch(tTab, ivec2(k + 3, row), 0); if (A.w <= 0.0) return; float pxm = uPersp > 0.5 ? 40.0 : uPx, faint = D.z > 0.5 && !turf ? smoothstep(uFaint.x, uFaint.y, pxm) : 1.0; if (D.y > 0.0) gr *= smoothstep(D.y, D.y * 1.3, pxm); if (gr <= 0.0 || faint <= 0.0) return; // thin plants grow pale before they are smaller than a pixel
  float cl = 0.5; vec2 fan = vec2(0.0); if (turf) { cl = clump(p); fan = uWide.z * (vec2(clump(p - vec2(0.24, 0.0)) - clump(p + vec2(0.24, 0.0)), clump(p - vec2(0.0, 0.24)) - clump(p + vec2(0.0, 0.24)))) * 1.5; cl = smoothstep(0.18, 0.82, cl); } // blades fall outwards from the high places
  float h = mix(A.z, A.w, r.w) * (turf ? (cv.b < 0.04 ? 0.17 : 0.45 + 1.10 * cv.b) * smoothstep(0.0, 0.7, grown) * mix(1.0 - uWide.z * mix(0.42, 0.07, X.z), 1.0 + uWide.z * mix(0.22, 0.05, X.z), cl) : 0.70 + 0.60 * cv.b) * mix(1.0, 0.42, smoothstep(0.1, 0.7, worn)) * (X.z > 0.5 ? 1.0 : low) * gr * mix(0.82, 1.10, nq.g) * (turf && !field ? mix(0.80, 1.10, smoothstep(0.24, 0.72, lump)) : 1.0), w = h * B.x * mix(0.85, 1.2, fract(r.x * 7.7)) * (turf ? mix(1.45, 1.0, smoothstep(0.3, 0.8, h)) : 1.0), y = gH(p); vec3 foot = vec3(p.x, y - 0.03, p.y), V = uPersp > 0.5 ? normalize(uCamPos - foot) : uViewDir;
  vec3 rt = normalize(cross(vec3(0.0, 1.0, 0.0), V) + V * (r.y - 0.5) * 0.7); rt = normalize(vec3(rt.x, 0.0, rt.z)); float cx = position.x, cy = position.y, e = 1.2; vec3 N = normalize(vec3(gH(p - vec2(e, 0.0)) - gH(p + vec2(e, 0.0)), 2.0 * e, gH(p - vec2(0.0, e)) - gH(p + vec2(0.0, e))));
  float ph = dot(p, uWind) * 0.42, gust = sin(uTime * 1.7 - ph) * 0.5 + sin(uTime * 2.9 - ph * 1.9 + r.x * 3.0) * 0.25 + 0.35, st = C.w; vec2 off = uWind * gust * 0.10 * st + (r.xz - 0.5) * (turf ? 0.20 : 0.35) + (turf ? comb * mix(0.17, 0.12, X.z) + fan * (1.0 - X.z) : vec2(0.0)); if (uGale.z > 0.0) off += uGale.xy * uGale.z * (0.95 + 0.30 * sin(uTime * 6.0 - dot(p, uGale.xy) * 0.9 + r.x * 2.0)) * st;
  for (int b = 0; b < uBlN; b++) { vec2 d = p - uBl[b].xy; float l = max(length(d), 0.4), q = 1.0 - l / uBl[b].z; if (q > 0.0) off += d / l * uBl[b].w * q * q * 1.5; }
  if (uPress.w > 0.0 && X.z < 0.5 && !strip) { // flat under bodies and wheels, leaning away from them at the rim. Each side of a card asks at its own place, or half a tuft would still hang over the man beside it. Corn stays up: it is cover
    float pr = max(pressed(p), pressed(p + rt.xz * position.x * w * 0.5)); vec2 d = vec2(pressed(p + vec2(0.3, 0.0)) - pressed(p - vec2(0.3, 0.0)), pressed(p + vec2(0.0, 0.3)) - pressed(p - vec2(0.0, 0.3))); off -= d * 0.8 * (1.0 - pr); h *= mix(1.0, 0.10, smoothstep(0.15, 0.85, pr)); }
  float ol = length(off), bend = min(ol, 1.6);
  if (strip) { // from the middle distance the sward is made of strips with ten broad blades. They lie along the waves of the meadow, and each end takes colour, wave and height from its own place, so no single strip can be seen
    vec2 sr = normalize(vec2(V.z, -V.x)), lg = vec2(-0.174, 0.985); if (dot(lg, sr) < 0.0) lg = -lg; vec2 q = p + normalize(sr * 0.3 + lg * 0.7 + vec2(-sr.y, sr.x) * (r.y - 0.5) * 0.7) * cx * 0.45 * (0.85 + 0.30 * r.y); vec4 d2 = texture(tDyn, q * uMap.zw); gc = groundAt(row < 16 ? row : int(T.w + 0.5), q, lush, comb); cl = wave(q);
    h = (0.26 + 0.17 * r.w) * (0.66 + 0.68 * cl) * (cv.b < 0.04 ? 0.22 : 0.55 + 0.90 * cv.b) * low * smoothstep(0.0, 0.7, uTurf) * mix(1.0, 0.42, smoothstep(0.1, 0.7, worn)) * gr * smoothstep(0.52, 0.58, d2.r) * (1.0 - smoothstep(0.08, 0.30, d2.g)) * mix(1.0, 0.10, smoothstep(0.15, 0.85, pressed(q))); off = uWind * gust * 0.07 + (r.xz - 0.5) * 0.2 + comb * 0.10 + (off - uWind * gust * 0.10 * st - (r.xz - 0.5) * 0.20 - comb * 0.17 - fan) * 0.7; ol = length(off); vec2 dq = ol > 1e-4 ? off / ol : vec2(0.0); float a = min(ol, 1.4) * cy; vec3 P = vec3(q.x, gH(q) - 0.02, q.y) + vec3(dq.x * sin(a), cos(a), dq.y * sin(a)) * h * cy;
    vTurf = 3.0 + own * 0.998; vG = gc * mix(vec3(1.03, 0.95, 0.80), vec3(1.0, 1.01, 1.0), cl); vK = vec3(cy, 0.0, (0.80 + 0.40 * cl) * (0.97 + 0.06 * r.w)); vUv = vec3((cx * 0.5 + 0.5) * 10.0, cy, 0.0); vN = N; vW = P; gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.0); return; }
  vec2 dir = ol > 1e-4 ? off / ol : vec2(0.0); float a = bend * cy; vec3 up = vec3(dir.x * sin(a), cos(a), dir.y * sin(a)); vec3 P = foot + rt * cx * w * 0.5 + up * h * cy;
  vTurf = turf ? 1.0 + 0.25 * X.z : D.z > 0.5 ? 0.45 - 0.40 * faint : 0.0; vG = gc; vC = C.rgb; vI = vec3(B.z, B.w, D.x); vK = vec3(cy, B.y, turf ? mix(0.96, 1.04, r.w) * mix(1.0 - 0.10 * uWide.z, 1.0 + 0.09 * uWide.z, cl) : mix(0.88, 1.12, r.w));
  float fl = turf ? (dot(rt.xz, comb + fan) < 0.0 ? -1.0 : 1.0) : fract(r.y * 5.3) < 0.5 ? -1.0 : 1.0; vUv = vec3(cx * 0.5 * fl + 0.5, 1.0 - cy, A.x); vN = N; vW = P; gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.0);
}`;
const COVER_FRAG = /* glsl */`
uniform sampler2DArray uLeaf, uLeafN; uniform float uNear, uFine; flat in float vTurf; in vec3 vUv, vW, vN, vG, vC, vI, vK; out vec4 outColor; // uNear: how strongly single blades of the sward show (1 = camera right above them), uFine: the same for the other plants
vec4 h4(vec2 p){ vec4 q = fract(vec4(p.xyxy) * vec4(0.1031, 0.1030, 0.0973, 0.1099)); q += dot(q, q.wzxy + 33.33); return fract((q.xxyz + q.yzzw) * q.zywx); }
// Strip of the far sward: ten broad blades worked out here instead of read from a picture, so their edges are sharp at every zoom. x: along the strip in blades, w: width of a pixel in x -> how much of the pixel is covered, tone of the blade
vec2 blades(float x, float y, float w, float seed){
  vec2 b = vec2(0.0, 0.5); for (int j = -2; j < 2; j++) { float i = floor(x) + float(j); if (i < 0.0 || i > 9.5) continue; vec4 q = h4(vec2(i + 0.5, seed * 391.0)); float t = y / (0.45 + 0.55 * q.x); if (t >= 1.0) continue; float c = i + 0.5 + (q.y - 0.5) * 0.6 + (0.6 + (q.z - 0.5) * 1.6) * 0.55 * t * t, a = clamp(((1.0 - t * t) * (0.28 + 0.24 * q.w) - abs(x - c)) / w + 0.5, 0.0, 1.0); if (a > b.x) b = vec2(a, q.w); } return b;
}
void main(){
  bool strip = vTurf > 2.5; vec2 gx = dFdx(vUv.xy), gy = dFdy(vUv.xy), bl = strip ? blades(vUv.x, vUv.y, max(length(vec2(gx.x, gy.x)), 0.02), fract(vTurf)) : vec2(0.0); vec4 t = strip ? vec4(1.0) : textureGrad(uLeaf, vUv, gx * 0.66, gy * 0.66); float sward = step(0.5, vTurf) * step(vTurf, 1.5), foot = smoothstep(0.0, strip || sward > 0.5 ? 0.30 : 0.10, vK.x), a = t.a; a = strip ? bl.x : clamp((a - 0.45) / max(fwidth(a), 0.05) + 0.5, 0.0, 1.0); float clear = 1.0; if (vTurf > 0.02 && vTurf < 0.5) { clear = smoothstep(0.0, 0.35, uNear);
  #ifdef A2C
  a = mix(min(1.0, t.a * 1.15), a, clear); // a stalk thinner than a pixel covers a part of it: cut out by a limit it would break into crumbs
  #endif
  a *= 1.125 - 2.5 * vTurf; if (uSnow > 0.0) foot = smoothstep(0.08, 0.42, vK.x); } // the leaf pictures are read a good half mip level sharper than usual
  #ifdef A2C
  a *= foot; if (a < 0.02) discard;
  #else
  if (a * foot < 0.42) discard; a = 1.0;
  #endif
  vec3 V = uPersp > 0.5 ? normalize(uCamPos - vW) : uViewDir, N0 = normalize(vN), m = strip ? vec3(0.5, 0.5, 1.0) : textureGrad(uLeafN, vUv, gx, gy).rgb, rt = normalize(cross(vec3(0.0, 1.0, 0.0), V)), blade = t.rgb * vI, grey = vec3(dot(blade, vec3(0.30, 0.55, 0.15))), alb, N; float root = smoothstep(0.0, 0.75, vK.x), near = sward > 0.5 ? uNear : mix(0.35, 1.0, uFine), ao, sh = shadowAt(vW, N0);
  if (strip) { near = 0.3; alb = vG * vK.z * (0.87 + 0.26 * bl.y) * mix(0.74, 1.16, root); ao = mix(0.92, 1.0, root); sh *= mix(0.90, 1.0, root); N = normalize(N0 + rt * (bl.y - 0.5) * 0.08); }
  else if (sward > 0.5) { alb = mix(vG * mix(vec3(1.0), mix(grey, blade, 0.35), mix(0.62, 0.78, near)), t.rgb * vC, vK.y) * vK.z * mix(mix(1.0, 0.90, near), mix(1.04, 1.30, near), root); ao = mix(0.97, mix(0.80, 1.0, root), near); sh *= mix(1.0, mix(0.80, 1.0, root), near); N = normalize(N0 + rt * (m.r * 2.0 - 1.0) * (vTurf > 1.1 ? 0.42 : 0.08) * near + V * 0.05 * near); if (vTurf > 1.1) alb *= mix(1.0, 0.62 + 0.58 * m.b, near); } // the sun is low: a small tilt already makes a strong contrast
  else { alb = mix(vG * mix(vec3(1.0), blade, 0.8 * clear), mix(0.96 / vI, t.rgb, mix(0.45, 1.0, clear)) * vC, vK.y) * vK.z * mix(mix(0.92, 0.80, clear), mix(1.04, 1.12, clear), root); ao = mix(mix(0.90, 0.72, clear), 1.0, root) * mix(1.0, mix(0.80, 1.0, m.b), clear); sh *= mix(mix(0.92, 0.80, clear), 1.0, root); N = normalize(N0 + rt * (m.r * 2.0 - 1.0) * 0.50 * near + V * 0.10); }
  if (vTurf > 1.1 && !strip) { float top = smoothstep(0.46, 0.97, vK.x), low = mix(1.0, 0.62, near); alb *= mix(low, 1.06, top); ao *= mix(sqrt(low), 1.0, top); sh *= mix(low, 1.0, top); } // dense corn: only the tops stand in the sun, the gaps between them are dark (less so from afar, where the field must run into the ground picture)
  if (vTurf > 0.5) alb *= mix(SHADY, vec3(1.0), sh); if (uSnow > 0.0) alb = mix(alb, uSnowCol, uSnow * 0.35 * smoothstep(0.45, 0.8, m.b * vK.x + m.g * 0.3));
  outColor = vec4(shade(alb, N, V, vW, 0.95, 0.0, ao, sh, 0.30 * near), a);
}`;

// Tall crops: every plant is a card of its own that turns to the viewer, and to the sun in the shadow pass, so that the rows shade one another and the field throws its shadow over the meadow beside it.
const CROP_VERT = COVER_HEAD + /* glsl */`
in vec2 iO; uniform highp sampler2D tField; uniform vec4 uKind[6]; uniform float uThin, uBroad; // per kind: [first drawing, second one, plants in a drawing, 1 = all heads look to one side] [height of the drawing, distance of the rows, plants per tile, -] [colour / mean of the drawing] | uThin: share of the plants that is drawn, uBroad: they are wider in return
float fieldE(vec2 p){ return (textureLod(tField, (p + uRim.x) / (uMap.x + 2.0 * uRim.x), 0.0).g * 255.0 - 128.0) * 0.0625; } // metres to the edge of the field, inside positive
int cropAt(vec2 p){ int r = int(texelFetch(tCov, ivec2((clamp(p, vec2(0.1 - uRim.x), uMap.xy + uRim.x - 0.1) + uRim.x) / 1.2), 0).r * 255.0 + 0.5); return r == ${MAIZE} ? 0 : r == ${SUN} ? 3 : -1; }
void main(){
  vTurf = 0.0; vUv = vW = vN = vG = vC = vI = vK = vec3(0.0); gl_Position = vec4(0.0, 0.0, 9.0, 1.0);
  float i = position.z; vec2 id = floor(iO / ${TILE.toFixed(1)} + 0.5); vec4 r = h4(vec2(i * 1.37 + id.x * 7.31, id.y * 5.17 + i * 0.61)), r2 = h4(vec2(i * 2.11 + id.y * 3.71, id.x * 9.13 + i * 0.37)), q0 = h4(id + 3.7); vec2 p = iO + fract(vec2(0.5) + i * vec2(0.7548776662, 0.5698402910) + q0.xy) * ${TILE.toFixed(1)};
  if (p.x < 0.6 - uRim.z || p.y < 0.6 - uRim.z || p.x > uMap.x + uRim.z - 0.6 || p.y > uMap.y + uRim.z - 0.6) return;
  // the edge of a field wanders, and a few plants stand outside of it: they ask a little further inside what they are
  vec2 pi = p; float e, fo = 0.3, an;
  #ifdef TERRAIN
  e = fieldE(p); if (e < -3.0) return; if (e < 1.3) pi += normalize(vec2(fieldE(p + vec2(1.2, 0.0)) - fieldE(p - vec2(1.2, 0.0)), fieldE(p + vec2(0.0, 1.2)) - fieldE(p - vec2(0.0, 1.2))) + 1e-5) * (1.3 - e);
  #else
  e = cropAt(p) < 0 ? -9.0 : 3.0;
  #endif
  int k = cropAt(pi); if (k < 0) return; float into = e + (vn(p * 0.8 + 3.1) - 0.5) * 2.2 + (r.z - 0.5) * 0.6 + (r2.x < 0.08 ? r2.y * 2.4 : 0.0), rim = clamp(into / 1.6, 0.0, 1.0); if (into < 0.0 || r2.z > mix(0.5, 1.0, rim)) return;
  vec4 cv = texelFetch(tCov, ivec2((p + uRim.x) / 1.2), 0), K0 = uKind[k], K1 = uKind[k + 1]; if (r.w > cv.g * 1.02) return; // roads, houses, water
  #ifdef TERRAIN
  vec4 F = texelFetch(tField, ivec2((pi + uRim.x) / 1.2), 0); an = F.r * 3.14159265; fo = F.a;
  #else
  an = rowA(pi, floor(cv.a * 255.0 + 0.5));
  #endif
  float c = cos(an), s = sin(an); vec2 q = vec2(c * p.x + s * p.y, -s * p.x + c * p.y); float row = floor(q.y / K1.y), mid = (row + 0.5) * K1.y; q.y = mid + (r.y - 0.5) * 0.13; p = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
  if (abs(fract(mid / 18.0 + fo * 9.0) - 0.5) * 18.0 < 1.25 && r2.w > 0.04) return; // lanes of the tractor, where the ground picture has its wheel marks
  if (vn(vec2(q.x * 0.9, row * 7.7)) < 0.17) return; // stretches of a row where nothing came up
  vec4 dy = texture(tDyn, p * uMap.zw), nq = textureLod(uNoise, p * 0.123 + 0.4, 0.0); float gr = clamp((K1.z * uThin - i) / (0.06 * K1.z + 0.7), 0.0, 1.0) * smoothstep(0.545, 0.60, dy.r) * (1.0 - smoothstep(0.06, 0.26, dy.g)) * (1.0 - smoothstep(0.08, 0.40, dy.b)); if (uPersp > 0.5) gr *= 1.0 - smoothstep(76.0, 92.0, distance(uCamPos.xz, p) / uPersp + r.x * 12.0);
  float tr = smoothstep(0.08, 0.40, max(dy.a, trodden(p))), h = K1.x * mix(0.84, 1.10, r.w) * mix(0.86, 1.10, nq.g) * mix(0.76, 1.0, rim) * gr * uCrop, y = gH(p); if (h < 0.05 || r2.w < 0.35 * tr) return;
  vec3 foot = vec3(p.x, y - 0.03, p.y), V = uPersp > 0.5 ? normalize(uCamPos - foot) : uViewDir; vec2 off = uWind * gustAt(p, r.x) * 0.05 + (r.xz - 0.5) * 0.30 + pushed(p, r.x, 0.6);
  off += (vec2(0.81, 0.58) + (r2.xy - 0.5) * 0.9) * smoothstep(0.66, 0.80, textureLod(uNoise, p * 0.031 + 0.15, 0.0).b) * 1.5; // places the storm has laid flat
  if (tr > 0.0) { vec2 d = vec2(trodden(p + vec2(0.7, 0.0)) - trodden(p - vec2(0.7, 0.0)), trodden(p + vec2(0.0, 0.7)) - trodden(p - vec2(0.0, 0.7))); off += normalize((r2.xy - 0.5) * 0.8 - d * 3.0 + 1e-4) * tr * 2.9; } // broken down to both sides of the way
  if (uPress.w > 0.0) { // whoever stands behind must be seen from the chest up: plants in front of him bend aside
    vec2 b = -normalize(V.xz), l = vec2(-b.y, b.x); float top = h, side = 0.0; for (int j = 0; j < 7; j++) { float d = float(j) * 0.36, m = pressed(p + b * d); top = min(top, mix(h, 0.62 + 0.70 * d, smoothstep(0.1, 0.7, m))); side += pressed(p + b * d + l * 0.4) - pressed(p + b * d - l * 0.4); }
    if (top < h) { float t = clamp(top / h, 0.25, 1.0); off += l * (side > 0.0 ? -1.0 : 1.0) * sqrt(1.0 - t * t) / t; } }
  #ifdef SHADOW
  V = uSunDir;
  #endif
  float ol = length(off), a = atan(ol); vec3 up = vec3(0.0, 1.0, 0.0); if (ol > 1e-4) up = vec3(off.x / ol * sin(a), cos(a), off.y / ol * sin(a)); vec3 rt = cross(up, V); float rl = length(rt); rt = rl > 0.05 ? rt / rl : normalize(vec3(V.z, 0.0, -V.x));
  float fl = K0.w > 0.5 ? (rt.x * 0.94 + rt.z * 0.34 < 0.0 ? -1.0 : 1.0) : fract(r.y * 5.3) < 0.5 ? -1.0 : 1.0, cx = position.x, cy = position.y, w = h / K0.z * mix(0.92, 1.14, r.x) * uBroad; vec3 P = foot + rt * cx * w * 0.5 + up * h * cy;
  vUv = vec3((floor(fract(r.z * 57.3) * K0.z) + 0.5 + cx * 0.49 * fl) / K0.z, 1.0 - cy, fract(r.z * 13.7) < 0.62 ? K0.x : K0.y); vW = P; gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.0);
  #ifndef SHADOW
  float lush; vec2 comb; vG = groundAt(${S.CROP}, p, lush, comb); vN = rt; vI = vec3(fl, uKind[k + 2].w, 0.0); vK = vec3(cy, tr, 0.0); vC = uKind[k + 2].rgb * mix(0.86, 1.14, r2.x) * mix(vec3(1.05, 1.01, 0.94), vec3(0.88, 0.85, 0.82), r2.y * r2.y) * mix(0.92, 1.08, fo);
  #endif
}`;
const CROP_FRAG = /* glsl */`
uniform sampler2DArray uLeaf, uLeafN; uniform float uFine; flat in float vTurf; in vec3 vUv, vW, vN, vG, vC, vI, vK; out vec4 outColor;
void main(){
  vec2 gx = dFdx(vUv.xy), gy = dFdy(vUv.xy); vec4 t = textureGrad(uLeaf, vUv, gx * 0.66, gy * 0.66); float a = clamp((t.a - 0.42) / max(fwidth(t.a), 0.05) + 0.5, 0.0, 1.0);
  #ifdef A2C
  if (a < 0.02) discard;
  #else
  if (a < 0.42) discard; a = 1.0;
  #endif
  vec3 V = uPersp > 0.5 ? normalize(uCamPos - vW) : uViewDir, rt = normalize(vN), up = cross(V, rt), m = textureGrad(uLeafN, vUv, gx, gy).rgb; vec2 k = m.xy * 2.0 - 1.0; k.x *= vI.x; vec3 N = normalize(mix(vec3(0.0, 1.0, 0.0), rt * k.x + up * k.y + V * sqrt(max(0.05, 1.0 - dot(k, k))), mix(0.45, 0.85, uFine))); // the drawings carry the normals the viewer sees
  float y = vK.x, ao = mix(0.68, 1.0, smoothstep(0.0, 0.6, y)) * mix(0.80, 1.0, m.b), sh = shadowAt(vW + uSunDir * 0.12, vec3(0.0, 1.0, 0.0));
  #ifdef FLATLIT
  sh *= mix(0.30, 1.0, smoothstep(0.45, 0.85, y)); // without shadows of their own the lower halves would stand in full light
  #endif
  outColor = vec4(shade(mix(vG * mix(0.86, 1.10, y), mix(vec3(vI.y), t.rgb, mix(0.55, 1.0, smoothstep(0.4, 1.3, uFine))) * vC, mix(0.40, 1.0, smoothstep(0.0, 0.35, uFine))) * mix(vec3(1.50, 1.36, 1.16), vec3(1.0), sh), N, V, vW, 0.9, 0.0, ao, sh, 0.40), a);
}`;

// What men and vehicles press down: 512 x 512 cells of 20 cm around the view (40 cm from the middle distance, where only the tall stands need it). The picture wraps around like a torus, so nothing has to be moved with the view. Cells recover within about two seconds:
// a short trail stays behind everybody who crawls.
class Press {
  constructor() { this.c = PC; this.d = new Uint8Array(PN * PN); this.live = new Int32Array(1 << 16); this.n = 0; this.at = 0; this.acc = 0; this.cx = this.cy = 0; const t = this.tex = new THREE.DataTexture(this.d, PN, PN, THREE.RedFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.unpackAlignment = 1; t.needsUpdate = true; }
  begin(cx, cy, cell = PC) { // new picture: everything recovers a little
    if (cell !== this.c) { this.clear(); this.c = cell; } const t = performance.now(); this.acc += Math.min(.1, (t - this.at) / 1000) * 130; this.at = t; this.cx = cx; this.cy = cy; const k = Math.floor(this.acc), { d, live } = this; this.acc -= k; if (!this.n || !k) return; let n = 0; for (let i = 0; i < this.n; i++) { const o = live[i], v = d[o] - k; if (v > 0) { d[o] = v; live[n++] = o; } else d[o] = 0; } this.n = n; this.tex.needsUpdate = true;
  }
  // outline = rounded box: middle, direction, half length, half width. (fx, fy): the strip towards the camera that would hide the body is pressed down as well
  stamp(x, y, dir, hl, hw, fx = 0, fy = 0) {
    const PC = this.c, rim = Math.max(.2, PC * .75), R = Math.hypot(hl, hw) + rim, W = PN * PC / 2 - 1; if (Math.abs(x - this.cx) + R > W || Math.abs(y - this.cy) + R > W) return; const c = Math.cos(dir), s = Math.sin(dir), fa = (fx * c + fy * s) / 2, fb = (fy * c - fx * s) / 2, { d, live } = this, i0 = Math.floor((x - R + Math.min(0, fx)) / PC), i1 = Math.floor((x + R + Math.max(0, fx)) / PC), j0 = Math.floor((y - R + Math.min(0, fy)) / PC), j1 = Math.floor((y + R + Math.max(0, fy)) / PC);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const ux = (i + .5) * PC - x, uy = (j + .5) * PC - y, A = ux * c + uy * s, B = uy * c - ux * s; if (Math.abs(A - fa) > hl + rim + Math.abs(fa) || Math.abs(B - fb) > hw + rim + Math.abs(fb)) continue; let e = 9; for (let k = 0; k < 3; k++) { const a = Math.abs(A - fa * k) - hl, b = Math.abs(B - fb * k) - hw, o = a > 0 && b > 0 ? Math.sqrt(a * a + b * b) : a > b ? a : b; if (o < e) e = o; }
      const v = e <= 0 ? 255 : e < rim ? 255 * (1 - e / rim) | 0 : 0, o = (j & PN - 1) * PN + (i & PN - 1); if (v > d[o]) { if (!d[o]) { if (this.n >= live.length) continue; live[this.n++] = o; } d[o] = v; this.tex.needsUpdate = true; }
    }
  }
  clear() { if (!this.n) return; this.d.fill(0); this.n = 0; this.tex.needsUpdate = true; }
}

class Cover {
  constructor(f) { this.press = new Press(); this.f = f; this.g = f.g; const m = f.map, W = f.terrain?.tBed ? m.margin : null; this.off = W ? W.m : 0; this.map = W ? { ...m, size: m.size + 2 * W.m, N2: W.N2, C: W.C, surf: W.surf, fdir: W.fdir, roadD: W.roadD } : m; this.key = ''; this.table(); this.places(); this.build(); this.crops = new Crops(this); this.stones = new Stones(this); }
  table() {
    const th = this.map.theme, G = GROWS[th], sp = special(th), d = new Float32Array(WT * ROWS * 4), L = this.f.leaf, flex = { reeds: .8, wheat: .9, bush_dry: .45, frost_tuft: .4 }, from = { stalks: 36 }, thin = { stalks: 1, sedge: 1, frost_tuft: 1, bush_dry: 1, weeds: 1, flowers: 1 }; Object.assign(this, sums(th));
    for (let r = 0; r < ROWS; r++) {
      const e = r < 16 ? G[KINDS[r]] : sp[r]; if (!e) continue; const X = e.x || [], sum = X.reduce((s, q) => s + q[1], 0); d.set([this.dn[r], e.row || 0, e.green || 0, r === BANK ? S.MEADOW : S.CROP, this.dx[r], e.edge || 0, e.even || 0, 0], r * WT * 4);
      const put = (k, q, share) => { const l = L.at[CELL[q[0]]], m = L.mean[l], c = typeof q[6] === 'string' ? albedoFor(q[6], th).map((v, i) => v / m[i]) : q.slice(6, 9); d.set([l, share, q[2], q[3], q[4], q[5], .96 / m[0], .96 / m[1], ...c, flex[q[0]] ?? 1, .96 / m[2], from[q[0]] || 0, thin[q[0]] || 0, 0], (r * WT + 2 + k * 4) * 4); }; let c = 0; (e.p || []).forEach((q, k) => put(k, q, k ? 1.01 : e.p.length > 1 ? q[1] : 1.01)); X.forEach((q, k) => { c += q[1] / sum; put(2 + k, q, k === X.length - 1 ? 1.01 : c); });
    }
    this.tTab = new THREE.DataTexture(d, WT, ROWS, THREE.RGBAFormat, THREE.FloatType); this.tTab.minFilter = this.tTab.magFilter = THREE.NearestFilter; this.tTab.needsUpdate = true;
  }
  // Which plants stand in every 1.2 m cell (coverplan.js)
  places() {
    const P = this.f.works?.cover || coverPlan(this.map, this.off, this.f.life.cut); Object.assign(this, { nt: P.nt, tn: P.tn, tx: P.tx, ty: tileHeights(this.map, this.off, P.nt), tc: P.tc, te: P.te });
    this.tCov = new THREE.DataTexture(P.d, this.map.N2, this.map.N2, THREE.RGBAFormat); this.tCov.minFilter = this.tCov.magFilter = THREE.NearestFilter; this.tCov.onUpdate = () => { this.up = true; }; this.tCov.needsUpdate = true;
  }
  build() {
    const f = this.f, g = this.g, T = f.terrain, D = { SHADY: SWARD[f.map.theme] ? GLOW : 'vec3(1.0)', ...(f.map.theme === 'winter' ? { GROUPS: 1 } : {}), ...(g.q.msaa > 0 ? { A2C: 1 } : {}) }, un = { uFaint: { value: new THREE.Vector2(...({ winter: [15, 22], desert: [8, 13] }[f.map.theme] || [10, 18])) }, tCov: { value: this.tCov }, tTab: { value: this.tTab }, tHeight: f.U.tHeight, tFar: { value: T?.tBed || null }, uRim: { value: new THREE.Vector3(this.off, this.map.C + 1, this.off) }, uGrid: f.U.uGrid, uPx: f.U.uPx, uGale: f.U.uGale, uBlN: f.U.uBlN, uBl: f.U.uBl, uLeaf: f.U.uLeaf, uLeafN: f.U.uLeafN, uDens: { value: 1 }, uTurf: { value: 1 }, uSown: { value: 1 }, uGrass: { value: 1 }, uNear: { value: 1 }, uFine: { value: 1 }, uCrop: { value: 1 }, tPress: { value: this.press.tex }, tTrod: { value: this.trod?.t || null }, uTrod: { value: this.trod ? 1 / (this.trod.n * .6) : 0 }, uPress: { value: new THREE.Vector4(0, 0, PN * PC / 2 - 1.5, 0) }, uPressP: { value: PN * PC }, uWide: { value: new THREE.Vector3(0, 1, 1) } };
    if (T) { D.TERRAIN = 1; D.NL = T.uniforms.uLt.value.length; D.STRAWL = G.grass_dry.toFixed(1); D.STRAWC = `vec3(${albedoFor(STRAW, f.map.theme).map(v => v.toFixed(4)).join()})`; Object.assign(un, { tDyn: T.uniforms.tDyn, tFdir: T.uniforms.tFdir, tMoist: T.uniforms.tMoist, uSf: T.uniforms.uSf, uLt: T.uniforms.uLt, uWinter: T.uniforms.uWinter, uDesert: T.uniforms.uDesert }); } else { const c = TARGET[this.map.theme], w = new THREE.DataTexture(new Uint8Array([255, 0, 0, 0]), 1, 1); w.needsUpdate = true; this.own = w; un.tDyn = { value: w }; un.uFlat = { value: Object.values(c).map(h => new THREE.Vector3(...albedoFor(h, this.map.theme))) }; }
    this.un = un; this.mat = g.custom({ vertex: COVER_VERT, fragment: COVER_FRAG, defines: D, uniforms: un, side: THREE.DoubleSide, a2c: true }); if (this.mesh) { for (const m of this.mesh.children) m.material = this.mat; this.key = ''; return; }
    const q = quads(TUFTS); this.mesh = new THREE.Group(); this.mesh.matrixAutoUpdate = false; f.group.add(this.mesh); for (let i = 0; i < 3; i++) { const e = new THREE.InstancedBufferGeometry(); e.setAttribute('position', q.pos); e.setIndex(q.idx); const a = new THREE.InstancedBufferAttribute(new Float32Array(this.nt * this.nt * 2), 2); a.setUsage(THREE.DynamicDrawUsage); e.setAttribute('iO', a); e.instanceCount = 0; const m = new THREE.Mesh(e, this.mat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = 1; this.mesh.add(m); } // three meshes: tiles with few, more and many plants, so that one dense tile does not bring its number to all
  }
  rebuild() { this.mat.dispose(); this.build(); this.crops.rebuild(); this.stones.rebuild(); }
  // A way that comes into being during the battle (terrain.js track): plants keep off it by the rule all roads have in places()
  way(P, w) { const R = this.g.renderer, N = this.map.N2, O = this.off, d = this.tCov.image.data, h = w / 2, f = v => Math.max(0, Math.min(N - 1, Math.floor((v + O) / 1.2))); for (let k = 0; k + 1 < P.length; k++) { const [ax, ay] = P[k], [bx, by] = P[k + 1], X = bx - ax, Y = by - ay, l = X * X + Y * Y || 1, m = h + 3.5; const j0 = f(Math.min(ay, by) - m), j1 = f(Math.max(ay, by) + m), i0 = f(Math.min(ax, bx) - m), i1 = f(Math.max(ax, bx) + m); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = (i + .5) * 1.2 - O - ax, y = (j + .5) * 1.2 - O - ay, t = clamp((x * X + y * Y) / l, 0, 1), rd = Math.hypot(x - X * t, y - Y * t) - h, o = (j * N + i) * 4, s = d[o], wild = s === S.MEADOW || s === S.LAWN || s === S.DRY || s === S.FOREST; if (rd >= 3.4) continue; if (rd < 1.7) { d[o + 1] = Math.min(d[o + 1], 255 * clamp((rd - .15) / .9, 0, 1)); d[o + 2] = Math.min(d[o + 2], 255 * (.30 + .25 * Math.max(0, rd))); } if (!wild) continue; if (rd < 3.2) d[o + 2] = Math.min(d[o + 2], 255 * Math.max(.06, .05 + .145 * Math.max(0, rd))); d[o + 3] = d[o + 3] & 15 | Math.max(d[o + 3] >> 4, Math.round(clamp(1 - Math.abs(rd - 1.7) / 1.7, 0, 1) * 15)) << 4; } part(R, this.tCov, i0, j0, i1 - i0 + 1, j1 - j0 + 1, d, N, j0 * N + i0); } }
  // no grass where test(x, y) says so, inside this rectangle (m); without a test all of it comes back. For mountains that are cut open
  bare(x0, y0, x1, y1, test = null) { const N = this.map.N2, O = this.off, t = this.tCov, d = t.image.data, K = this.gone ||= new Map(), f = v => Math.max(0, Math.min(N - 1, Math.floor((v + O) / 1.2))), i0 = f(x0), i1 = f(x1), j0 = f(y0), j1 = f(y1); for (let j = j0; j <= j1; j++) { let n = 0; for (let i = i0; i <= i1; i++) { const q = j * N + i, o = q * 4 + 1; if (K.has(q)) { d[o] = K.get(q); K.delete(q); n = 1; } if (test && d[o] && test((i + .5) * 1.2 - O, (j + .5) * 1.2 - O)) { K.set(q, d[o]); d[o] = 0; n = 1; } } if (n && this.up) t.addUpdateRange((j * N + i0) * 4, (i1 - i0 + 1) * 4); } t.needsUpdate = true; }
  update() {
    const g = this.g, v = g.view, fpv = !!g.fpv, px = fpv ? g.fpv.look ? clamp(g.U.uPxM.value, 26, 64) : 26 : this.f.U.uPx.value, qg = Math.max(g.q.grass > 0 ? .35 + .65 * Math.min(1.5, g.q.grass) : .22, .66 * clamp((px - 36) / 20, 0, 1)), dens = Math.max(lodG(px), this.map.theme === 'desert' ? .85 * clamp((px - 9) / 9, 0, 1) : 0) * qg, /* bare sand lives from its few tufts */ st = fpv ? 1 : clamp((px - 32) / 12, 0, 1), s2 = fpv ? 1 : clamp((px - 12) / 9, 0, 1), sown = s2 * s2 * (3 - 2 * s2), wide = fpv ? 0 : clamp((56 - px) / 14, 0, 1), share = mix(1, .22, wide), turf = st * st * (3 - 2 * st), m = this.mesh, un = this.un; this.send(); this.crops.update(fpv, px); this.stones.update(fpv, px); if (dens < .004) { m.visible = false; this.f.info.tufts = 0; this.key = ''; return; }
    un.uDens.value = dens; un.uTurf.value = turf; un.uSown.value = sown; un.uGrass.value = Math.min(1, qg); un.uNear.value = fpv ? .6 : clamp((px - 34) / 60, 0, 1); un.uWide.value.set(wide, share, .75); un.uPressP.value = PN * this.press.c; un.uPress.value.set(this.press.cx, this.press.cy, PN * this.press.c / 2 - 1.5, this.press.n ? fpv ? 1 : clamp((px - 28) / 6, 0, 1) : 0); un.uFine.value = clamp((px - 6) / 26, 0, 1);
    const key = fpv ? null : [Math.round(v.x / 3), Math.round(v.z / 3), Math.round(Math.log(v.span) * 60), v.yaw, v.pitch, g.w / g.h].join(); if (key && key === this.key) return; this.key = key;
    const fr = this.f._fr, sp = this.f._sp, nt = this.nt, R = TILE * .75 + 2.4, O = this.off, cam = g.activeCamera, lk = g.fpv?.look, cx = (lk ? lk.cx : fpv ? cam.position.x : v.x) + O, cz = (lk ? lk.cz : fpv ? cam.position.z : v.z) + O, half = lk ? lk.half : fpv ? 95 : Math.hypot(v.span * g.w / g.h / 2, v.span / 2 / Math.sin(v.pitch * Math.PI / 180)) + 14, dir = g.viewDir, list = []; let k = 0, top = 0;
    fr.setFromProjectionMatrix(this.f._pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (let j = Math.max(0, Math.floor((cz - half) / TILE)); j <= Math.min(nt - 1, Math.floor((cz + half) / TILE)); j++) for (let i = Math.max(0, Math.floor((cx - half) / TILE)); i <= Math.min(nt - 1, Math.floor((cx + half) / TILE)); i++) { const t = j * nt + i, c = this.tx[t] * dens * (this.map.theme === 'desert' ? 5.2 : 1) + Math.max(this.tn[t] * share * turf, this.te[t] * sown) * un.uGrass.value; if (c <= 0) continue; sp.center.set((i + .5) * TILE - O, this.ty[t] + .5, (j + .5) * TILE - O); sp.radius = R + (fpv ? 0 : 3); if (!fr.intersectsSphere(sp)) continue; top = Math.max(top, c); list.push([fpv ? sp.center.distanceToSquared(cam.position) : -sp.center.dot(dir), i, j, c]); }
    list.sort((p, q) => p[0] - q[0]); for (const q of list) q[4] = q[3] > top * .55 ? 2 : q[3] > top * .25 ? 1 : 0; // near ones first: hidden grass costs little
    this.f.info.tufts = 0; this.f.info.tiles = list.length; m.visible = list.length > 0; m.children.forEach((q, b) => { const e = q.geometry, a = e.attributes.iO; let n = 0; k = 0; for (const t of list) if (t[4] === b) { a.array[k * 2] = t[1] * TILE - O; a.array[k * 2 + 1] = t[2] * TILE - O; k++; n = Math.max(n, t[3]); } q.visible = k > 0; e.instanceCount = k; if (!k) return; n = Math.min(TUFTS, Math.ceil(TUFTS * n) + 1); e.setDrawRange(0, n * 6); a.clearUpdateRanges(); a.addUpdateRange(0, k * 2); a.needsUpdate = true; this.f.info.tufts += k * n; });
  }
  dispose() { for (const m of this.mesh.children) m.geometry.dispose(); this.mat.dispose(); this.tCov.dispose(); this.tTab.dispose(); this.press.tex.dispose(); this.trod?.t.dispose(); this.own?.dispose(); this.crops.dispose(); this.stones.dispose(); }
  // Ways through standing corn: whoever pushes through leaves one for the rest of the battle. They are kept in a picture of their own (60 cm per cell) that is made when somebody walks there for the first time.
  // box of half length hl and half width hw along dir; v = how flat (255 = down), soft: every pass adds to what is there
  trample(x, y, dir, hl, hw, v = 255, soft = false) {
    const M = this.f.map.size, T = this.trod ||= (() => { const N = Math.ceil(M / .6), P = new Patches(N, [0]); this.un.tTrod.value = P.picture(THREE); this.un.uTrod.value = 1 / (N * .6); return P; })(), N = T.n, c = Math.cos(dir), s = Math.sin(dir), R = Math.hypot(hl, hw) + .45, i0 = Math.max(0, Math.floor((x - R) / .6)), i1 = Math.min(N - 1, Math.floor((x + R) / .6)), j0 = Math.max(0, Math.floor((y - R) / .6)), j1 = Math.min(N - 1, Math.floor((y + R) / .6)); if (i1 < i0 || j1 < j0) return;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const a = (i + .5) * .6 - x, b = (j + .5) * .6 - y, e = Math.max(Math.abs(a * c + b * s) - hl, Math.abs(b * c - a * s) - hw), k = clamp(1 - e / .45, 0, 1) * v; if (k > 0) { const d = T.at(i, j), o = T.o; d[o] = soft ? Math.max(d[o], Math.min(225, d[o] + k)) : Math.max(d[o], k); } } T.touch(i0, j0, i1, j1);
  }
  send() { this.trod?.send(this.g.renderer); }
  // every sixth picture: men and vehicles the player sees tread corn down; what nobody sees stays secret
  march(w, see) {
    if (this.map.theme === 'winter' || (this.beat = (this.beat | 0) + 1) % 6) return; const N2 = this.map.N2, O = this.off, d = this.tCov.image.data, last = this.was ||= new WeakMap(), corn = (x, y) => { const i = Math.floor((x + O) / 1.2), j = Math.floor((y + O) / 1.2), r = i < 0 || j < 0 || i >= N2 || j >= N2 ? 0 : d[(j * N2 + i) * 4]; return r === MAIZE || r === SUN || r === S.WHEAT; };
    const step = (o, far, f) => { const l = last.get(o), q = l ? Math.hypot(o.x - l[0], o.y - l[1]) : 1e9; if (q < far) return; const from = q < 6 ? l : [o.x, o.y]; last.set(o, [o.x, o.y]); f((o.x + from[0]) / 2, (o.y + from[1]) / 2, q < 6 ? q / 2 : 0, q < 6 ? Math.atan2(o.y - from[1], o.x - from[0]) : o.dir || 0); };
    for (const s of w?.sol || []) if (!s.gone && !s.mode && !s.inT && corn(s.x, s.y) && see(s)) step(s, .35, (x, y, l, a) => this.trample(x, y, a, l + .12, .12, 105, true));
    for (const e of w?.veh || []) { if (e.gone || !e.box || e.h !== undefined && e.h - this.f.map.hAt(e.x, e.y) > 1.2) continue; const c = Math.cos(e.dir) * e.box[0], s = Math.sin(e.dir) * e.box[0]; if ((corn(e.x, e.y) || corn(e.x + c, e.y + s) || corn(e.x - c, e.y - s)) && (e.dead || see(e))) step(e, .5, () => this.trample(e.x, e.y, e.dir, e.box[0], e.box[1])); }
  }
}

// Draws the fields of tall crops: the tiles of the cover that hold some, with a card for every plant, and the same once more for the shadow
class Crops {
  constructor(cover) { this.c = cover; this.f = cover.f; this.g = cover.g; this.key = ''; const L = []; cover.tc.forEach((v, t) => { if (v > 0) L.push(t); }); this.tiles = L; this.kinds = L.length ? TALL[this.f.map.theme] : null; this.build(); }
  build() {
    if (!this.kinds) return; const { c, f, g } = this, L = f.leaf, th = f.map.theme, K = [], v = (...a) => new THREE.Vector4(...a), D = { ...c.mat.defines }; if (!(g.q.grass > 0)) D.FLATLIT = 1; this.most = 0;
    for (const n of this.kinds) { const [cells, k, tall, row, dens, hex, one] = CROPS[n], l = cells.map(e => L.at[CELL[e]]), a = albedoFor(hex, th), m = L.mean[l[0]], per = dens * TILE * TILE; this.most = Math.max(this.most, Math.ceil(per * 1.06) + 1); K.push(v(l[0], l[1], k, one), v(tall, row, per, 0), v(a[0] / m[0], a[1] / m[1], a[2] / m[2], .3 * m[0] + .59 * m[1] + .11 * m[2])); }
    const un = this.un = { ...c.un, tField: { value: f.terrain?.tField || null }, uKind: { value: K }, uPress: { value: v(0, 0, 0, 0) }, uFine: { value: 1 }, uThin: { value: 1 }, uBroad: { value: 1 } }, two = THREE.DoubleSide; this.unS = { ...un, uThin: { value: 1 }, uBroad: { value: 1 } };
    this.mats = { main: g.custom({ vertex: CROP_VERT, fragment: CROP_FRAG, defines: D, uniforms: un, side: two, a2c: true }), shade: g.custom({ vertex: CROP_VERT, fragment: 'out vec4 o; void main(){ o = vec4(1.0); }', depthFragment: HERB_DEPTH, defines: { ...D, SHADOW: 1 }, uniforms: this.unS, side: two, light: false }) };
    if (this.mesh) { for (const k in this.mesh) this.mesh[k].material = this.mats[k]; this.key = ''; return; }
    const q = quads(this.most), e = new THREE.InstancedBufferGeometry(), a = new THREE.InstancedBufferAttribute(new Float32Array(this.tiles.length * 2), 2); a.setUsage(THREE.DynamicDrawUsage); e.setAttribute('position', q.pos); e.setIndex(q.idx); e.setAttribute('iO', a); e.instanceCount = 0; this.mesh = {};
    for (const k in this.mats) { const m = this.mesh[k] = new THREE.Mesh(e, this.mats[k]); m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; m.renderOrder = 1; if (k === 'shade') { m.layers.set(LAYER_SHADOW); g.casters.add(m); } f.group.add(m); }
  }
  rebuild() { if (!this.kinds) return; this.drop(); this.build(); }
  drop() { for (const m of Object.values(this.mats)) { m.depth?.dispose(); m.dispose(); } }
  update(fpv, px) {
    if (!this.kinds) return; const { c, f, g, un, unS, mesh } = this, v = g.view, P = c.press, q = g.q.grass, cr = clamp((px - 5) / 5, 0, 1), grow = un.uCrop.value = fpv ? 1 : cr * cr * (3 - 2 * cr); if (grow <= 0) { mesh.main.visible = mesh.shade.visible = false; this.key = ''; f.info.crops = 0; return; }
    // from afar half of the plants does, each a little wider; in the shadow even fewer
    const full = q >= 1 ? 1 : q > 0 ? .85 : .65, thin = un.uThin.value = full * (fpv ? 1 : mix(.48, 1, clamp((px - 9) / 15, 0, 1))), ts = unS.uThin.value = Math.min(thin, full * (fpv ? .7 : mix(.34, 1, clamp((px - 10) / 24, 0, 1)))); un.uBroad.value = Math.pow(thin, -.5); unS.uBroad.value = Math.pow(ts, -.6); un.uFine.value = clamp((px - 6) / 26, 0, 1); un.uPress.value.set(P.cx, P.cy, PN * P.c / 2 - 1.5, P.n ? 1 : 0);
    const shade = q > 0 && px > 6, key = fpv ? null : [Math.round(v.x / 3), Math.round(v.z / 3), Math.round(Math.log(v.span) * 60), v.yaw, v.pitch, g.w / g.h, q].join(); if (key && key === this.key) return; this.key = key;
    const fr = f._fr, sp = f._sp, cam = g.activeCamera, dir = g.viewDir, nt = c.nt, O = c.off, a = mesh.main.geometry.attributes.iO, L = []; fr.setFromProjectionMatrix(f._pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); sp.radius = TILE * .75 + (shade ? 9 : 4);
    for (const t of this.tiles) { sp.center.set((t % nt + .5) * TILE - O, c.ty[t] + 1, (Math.floor(t / nt) + .5) * TILE - O); if (!fr.intersectsSphere(sp)) continue; const d = fpv ? sp.center.distanceTo(cam.position) : -sp.center.dot(dir); if (!fpv || d < 100 * g.U.uPersp.value) L.push([d, t]); } L.sort((a, b) => a[0] - b[0]); // near ones first: what they hide costs little
    L.forEach(([, t], k) => { a.array[k * 2] = t % nt * TILE - O; a.array[k * 2 + 1] = Math.floor(t / nt) * TILE - O; }); const n = Math.min(this.most, Math.ceil(this.most * thin) + 1), k = L.length; a.clearUpdateRanges(); a.addUpdateRange(0, k * 2); a.needsUpdate = true; mesh.main.geometry.instanceCount = k; mesh.main.geometry.setDrawRange(0, n * 6); mesh.main.visible = k > 0; mesh.shade.visible = k > 0 && shade; f.info.crops = k * n * (mesh.shade.visible ? 4 : 2);
  }
  dispose() { if (!this.kinds) return; for (const m of Object.values(this.mesh)) this.g.casters.delete(m); this.mesh.main.geometry.dispose(); this.drop(); }
}

// Bare sand lives from small things: flat chips of stone of one to three and a half decimetres, hardly lighter than the sand, a few brown pebbles, now and then a slab.
// [stones per tile of the cover, colours as seen in the sun: light chips, duller chips, bluish grey ones, brown pebbles; how many lie on each ground (1 = all)]
const STONES = { desert: [3, ['#e4d0ac', '#cabca4', '#b6b6b2', '#8a745c'], [.8, .12, .8, .4, .2, .12, .8, .4, .8, .27, .27, .8, .8, .16, .08, .8]] };
const STONE_VERT = COVER_HEAD + /* glsl */`
in vec2 iO; in vec3 aS; uniform vec3 uStone[5]; uniform float uLie[16], uMany, uDry; uniform sampler2D tRoad; // position: corner of the outline, foot 0 or top 1, number of the stone | aS: direction the face looks (in corners), 1 = top face, 1 = its shadow on the ground | uStone: light, dull, grey, brown, the road under them
vec2 slab(float c, vec4 r){ c = mod(c, 6.0); vec2 e = vec2(h1(vec2(c + 0.5, r.x * 97.0)), h1(vec2(c + 7.5, r.y * 89.0))); float a = (c + (e.x - 0.5) * 0.62) * 1.0472; return vec2(cos(a), sin(a)) * (0.80 + 0.30 * e.y) * (c < 0.5 ? 1.0 - 0.34 * r.z : 1.0); } // six blunt corners, one of them more or less broken off
void main(){
  vTurf = 0.0; vUv = vW = vN = vG = vC = vI = vK = vec3(0.0); gl_Position = vec4(0.0, 0.0, 9.0, 1.0); float i = position.z, g = clamp(uMany - i, 0.0, 1.0); if (g <= 0.0) return;
  vec2 id = floor(iO / ${TILE.toFixed(1)} + 0.5); vec4 r = h4(vec2(i * 3.17 + id.x * 5.31, id.y * 7.17 + i * 1.61)), q = h4(vec2(id.y * 3.13 + i * 2.37, id.x * 1.79 - i * 5.1)); vec2 p = iO + r.xy * ${TILE.toFixed(1)}; if (min(p.x, p.y) < 0.6 - uRim.z || p.x > uMap.x + uRim.z - 0.6 || p.y > uMap.y + uRim.z - 0.6) return;
  vec4 cv = texelFetch(tCov, ivec2((p + uRim.x) / 1.2), 0), dy = texture(tDyn, p * uMap.zw); vec3 rk = (texture(tRoad, (p + uRim.x) / (uMap.x + 2.0 * uRim.x)).rgb * 255.0 - 128.0) / 20.0; float rd = min(rk.x, min(rk.y, rk.z)), y0 = gH(p), some = rd < 0.3 ? 0.34 : cv.g > 0.0 ? uLie[min(int(cv.r * 255.0 + 0.5), 15)] : 0.0; if (q.z > some || y0 < uDry || dy.r < 0.57 || dy.g > 0.2) return;
  bool dark = q.x > 0.93, big = q.x < 0.033; float c = position.x, up = position.y, L = (dark ? mix(0.04, 0.08, q.y) : big ? mix(0.26, 0.42, q.y) : mix(0.075, 0.180, q.y * q.y)) * g, H = dark ? L * 0.6 : big ? L * 0.26 : (0.010 + 0.11 * L), s = dark ? 0.0 : mix(0.04, big ? 0.10 : 0.24, r.w), t = q.w * 6.2831853; vec2 S2 = vec2(L, L * mix(0.58, 0.92, r.z)), k = dark ? vec2(0.0) : (vec2(r.z, fract(q.y * 7.7)) - 0.5) * 0.20, b = uPersp > 0.5 ? vec2(0.7071) : normalize(uViewDir.xz);
  mat2 M2 = mat2(cos(t), sin(t), -sin(t), cos(t)); vec2 l = M2 * (slab(c, r) * S2) * (up > 0.5 ? 0.94 : 1.0), a = slab(floor(aS.x), r) * S2, d = slab(floor(aS.x) + 1.0, r) * S2, n = normalize(M2 * vec2(d.y - a.y, a.x - d.x) + 1e-6); float y = up * (H + s * (1.05 * L - dot(l, b)) + dot(l, k)); vec3 P = vec3(p.x + l.x, y0 - 0.012 + y, p.y + l.y), gc = uStone[4]; // it leans so that the viewer sees its face, not its edge
  if (rd >= 0.3 && aS.y < 0.5) { float lush; vec2 comb; gc = groundAt(min(int(cv.r * 255.0 + 0.5), 15), p, lush, comb); }
  if (aS.z > 0.5) { P.xz -= uSunDir.xz * (y / max(uSunDir.y, 0.2)); P.y = gH(P.xz) + 0.016; vG = gc; } else { float w = fract(q.w * 7.3), z = fract(q.w * 31.7); vG = dark ? uStone[3] * mix(0.86, 1.08, w) : big ? mix(uStone[0], gc, 0.35) : z > 0.90 ? uStone[2] : mix(uStone[1], uStone[0], w); }
  if (aS.z < 0.5 && aS.y < 0.5) vG = mix(gc, vG, dark ? 0.55 : 0.35); // sand lies against the sides
  vN = aS.y > 0.5 ? normalize(vec3(s * b.x * 0.25 - k.x, 1.0, s * b.y * 0.25 - k.y)) : normalize(vec3(n.x, dark ? 0.35 : big ? 0.8 : 1.3, n.y)); vK = vec3(aS.z, aS.y > 0.5 ? 1.0 : mix(0.75, 0.95, up), big || dark ? 0.22 : 0.42); vW = P; gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.0);
}`;
const STONE_FRAG = /* glsl */`
in vec3 vUv, vW, vN, vG, vC, vI, vK; out vec4 outColor;
void main(){ vec3 V = uPersp > 0.5 ? normalize(uCamPos - vW) : uViewDir, up = vec3(0.0, 1.0, 0.0); bool flat_ = vK.x > 0.5; outColor = vec4(shade(vG, flat_ ? up : normalize(vN), V, vW, 0.9, 0.0, flat_ ? 1.0 : vK.y, shadowAt(vW + uSunDir * 0.12, up) * (flat_ ? vK.z : 1.0), 0.0), 1.0); } // its shadow is the ground itself with a part of the sun`;
class Stones {
  constructor(cover) { this.c = cover; this.f = cover.f; this.g = cover.g; this.key = ''; this.kind = this.f.terrain?.tRoad ? STONES[this.f.map.theme] : null; this.build(); }
  build() {
    if (!this.kind) return; const { c, f, g } = this, [n, tones, lie] = this.kind, th = f.map.theme, col = h => new THREE.Vector3(...albedoFor(h, th)); this.un = { ...c.un, tRoad: { value: f.terrain.tRoad }, uStone: { value: [...tones.map(col), col(ROAD[th].track)] }, uLie: { value: lie }, uMany: { value: n }, uDry: { value: (f.map.waterLevel ?? -99) + .12 } };
    this.mat = g.custom({ vertex: STONE_VERT, fragment: STONE_FRAG, defines: c.mat.defines, uniforms: this.un, side: THREE.DoubleSide }); if (this.mesh) { this.mesh.material = this.mat; this.key = ''; return; }
    const P = [], A = [], I = []; for (let i = 0; i < n; i++) { const at = (k, y, a, t, s) => { P.push(k % 6, y, i); A.push(a, t, s); return P.length / 3 - 1; }; for (const s of [1, 0]) { const o = [0, 1, 2, 3, 4, 5].map(k => at(k, 1, 0, 1, s)); for (let k = 1; k < 5; k++) I.push(o[0], o[k], o[k + 1]); } for (let k = 0; k < 6; k++) { const a = at(k, 0, k + .5, 0, 0), b = at(k + 1, 0, k + .5, 0, 0), d = at(k, 1, k + .5, 0, 0), e = at(k + 1, 1, k + .5, 0, 0); I.push(a, b, e, a, e, d); } }
    const e = new THREE.InstancedBufferGeometry(), o = new THREE.InstancedBufferAttribute(new Float32Array(2), 2); e.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); e.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(A), 3)); e.setIndex(new THREE.BufferAttribute(new Uint16Array(I), 1)); e.setAttribute('iO', o); e.instanceCount = 0; this.per = I.length / n; const m = this.mesh = new THREE.Mesh(e, this.mat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; m.renderOrder = 1; f.group.add(m);
  }
  rebuild() { if (!this.kind) return; this.mat.dispose(); this.build(); }
  update(fpv, px) {
    if (!this.kind) return; const { c, f, g, mesh: m } = this, v = g.view, n = this.kind[0], many = this.un.uMany.value = n * (fpv ? 1 : clamp((px - 5.5) / 12, 0, 1)) * (g.q.grass > 0 ? 1 : .7); f.info.stones = 0; if (many < .3) { m.visible = false; this.key = ''; return; } m.geometry.setDrawRange(0, Math.ceil(many) * this.per); f.info.stones = m.geometry.instanceCount * Math.ceil(many) * this.per / 3; m.visible = m.geometry.instanceCount > 0;
    const key = fpv ? null : [Math.round(v.x / 3), Math.round(v.z / 3), Math.round(Math.log(v.span) * 60), v.yaw, v.pitch, g.w / g.h].join(); if (key && key === this.key) return; this.key = key; const fr = f._fr, sp = f._sp, cam = g.activeCamera, nt = c.nt, O = c.off, L = []; fr.setFromProjectionMatrix(f._pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); sp.radius = TILE * .75;
    for (let t = 0; t < nt * nt; t++) { const x = (t % nt + .5) * TILE - O, y = (Math.floor(t / nt) + .5) * TILE - O; if (fpv && Math.hypot(x - cam.position.x, y - cam.position.z) > 75 * g.U.uPersp.value) continue; sp.center.set(x, c.ty[t], y); if (fr.intersectsSphere(sp)) L.push(x - TILE / 2, y - TILE / 2); }
    let a = m.geometry.attributes.iO; if (a.array.length < L.length) { a = new THREE.InstancedBufferAttribute(new Float32Array(L.length + 256), 2); a.setUsage(THREE.DynamicDrawUsage); m.geometry.dispose(); m.geometry.setAttribute('iO', a); } a.array.set(L); a.clearUpdateRanges(); a.addUpdateRange(0, L.length); a.needsUpdate = true; m.geometry.instanceCount = L.length / 2; m.visible = L.length > 0; f.info.stones = L.length / 2 * Math.ceil(many) * this.per / 3;
  }
  dispose() { if (!this.kind) return; this.mesh.geometry.dispose(); this.mat.dispose(); }
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Groups of tall plants and things that lie on the ground (placed once per map by art/nature/meadow.js). They are drawn at every zoom, because from the usual height the meadow itself is only the ground picture.
// standing: [cell, width / height, share of the own colour, how far it sways, tint r, g, b]
const HERB = { tall: ['grass_tall', 1.05, .46, 1, 1.05, 1.10, .84], tall_red: ['grass_tall', 1.05, .60, 1, 1.07, .99, .72], tall_green: ['grass_tall', 1.05, .60, 1, .86, .95, .56], thistle: ['thistle', 1, 1, .45, 1.05, 1.02, 1], nettle: ['nettle', 1.05, 1, .5, 1, 1, .92], weeds: ['weeds', 1.05, .85, .7, .86, .80, .55], fringe: ['grass_tuft_green', 1.5, .42, 1, 1.12, 1.08, .92], flowers: ['flowers', 1, .85, .9, 1, 1, 1] };
const SEASON = { summer: { tall: [.92, 1.02, .80], tall_red: [1, 1, .95], tall_green: [.80, 1.05, .85], thistle: [.95, 1.15, .85] }, winter: { tall: [.98, .95, 1.06, .80], tall_red: [.92, .96, 1.15, .80], thistle: [1.05, 1.05, 1.1] }, desert: { tall: [1.0, .98, .90, .75], tall_red: [1.0, 1.0, .95, .80] } }; // tints on top, 4th number: another share of the own colour
// lying: [cell, 0 upper half of the drawing, 1 lower half, 2 all of it, height of its ridge (m), relief], colours as they look on screen; lanes of a mown field and trodden grass only change the tone of the ground
const LAID = { hay: ['hay_row', 0, .03, .2], hay_thin: ['hay_row', 1, .015, .2], rut: ['rut', 0, 0, .7], rut_thin: ['rut', 1, 0, .6], bare: ['bare_patch', 2, 0, .7], leaf_red: ['litter', 3, 0, 1], leaf_gold: ['litter', 3, 0, 1], leaf_brown: ['litter', 3, 0, 1], lane: ['', 0, 0, 0], tread: ['', 1, 0, 0], bed: ['', 2, 0, 0], cast: ['', 3, 0, 0] };
const LAIDCOL = { autumn: { hay: '#c4a862', hay_thin: '#c0a45a', rut: '#a08458', rut_thin: '#a4895a', bare: '#a88b5e', leaf_red: '#bd732c', leaf_gold: '#c29a3e', leaf_brown: '#98683a' }, summer: { hay: '#b2a562', hay_thin: '#ada058', rut: '#9a8159', rut_thin: '#9c8458', bare: '#a2875e' }, winter: { rut: '#a69c96', rut_thin: '#b3a9a3', bare: '#9b8f85' }, desert: { rut: '#b78c5f', rut_thin: '#c0986a', bare: '#b08357' } };
const HERB_VERT = COVER_HEAD + /* glsl */`
in vec4 iA, iB; uniform vec4 uHerb[HN * 3]; uniform float uShare, uBroad; // iA: place, height, number 0..1 | iB: two random numbers, tone, kind | uHerb per kind: [layer, width / height, own colour, sway] [tint] [1 / mean of the drawing] | uShare: share of the plants that is drawn, uBroad: the rest is wider in return
void main(){
  vTurf = 0.0; vUv = vW = vN = vG = vC = vI = vK = vec3(0.0); gl_Position = vec4(0.0, 0.0, 9.0, 1.0); vec2 p = iA.xy; int k = int(iB.w + 0.5) * 3; vec4 K = uHerb[k], dy = texture(tDyn, p * uMap.zw);
  float gr = clamp((uShare * 1.08 - iA.w) / 0.08, 0.0, 1.0) * smoothstep(0.545, 0.60, dy.r) * (1.0 - smoothstep(0.10, 0.40, dy.g)) * (1.0 - smoothstep(0.12, 0.45, dy.b)) * (1.0 - smoothstep(0.30, 0.65, dy.a)); if (uPersp > 0.5) gr *= 1.0 - smoothstep(110.0, 168.0, distance(uCamPos.xz, p) / uPersp + iB.x * 20.0); if (gr < 0.03) return; // gone where people dig, burn, drive and build
  float cx = position.x, cy = position.y, h = iA.z * gr, w = iA.z * K.y * mix(0.85, 1.2, iB.x) * mix(0.5, 1.0, gr) * uBroad; vec3 foot = vec3(p.x, gH(p) - 0.03, p.y), V = uPersp > 0.5 ? normalize(uCamPos - foot) : uViewDir;
  if (uPress.w > 0.0) { vec2 b = -normalize(V.xz); float q = pressed(p); for (int i = 1; i < 7; i++) { float d = float(i) * 0.33; q = max(q, pressed(p + b * d) * smoothstep(0.0, 0.12, h - d * 0.70 + 0.10)); } h *= mix(1.0, 0.14, smoothstep(0.15, 0.80, q)); } // whoever stands or lies behind it must be seen: a plant asks as far back as it can cover
#ifdef SHADOW
  if (fract(iB.x * 5.7) > 0.55 || iB.w > FRINGE - 0.5 && iB.w < FRINGE + 0.5) return; h *= 0.8; V = uSunDir; // light falls through a stand of grass: only every second plant shades
#endif
  vec3 rt = cross(vec3(0.0, 1.0, 0.0), V); rt = normalize(normalize(rt) + vec3(V.x, 0.0, V.z) * (iB.y - 0.5) * 0.7);
  vec2 off = uWind * gustAt(p, iB.x) * 0.13 * K.w + (iB.yx - 0.5) * 0.52 + vec2(0.814, 0.581) * 0.12 * K.w + pushed(p, iB.x, K.w); float ol = length(off), a = min(ol, 1.5) * cy; vec2 dir = ol > 1e-4 ? off / ol : vec2(0.0); vec3 P = foot + rt * cx * w * 0.5 + vec3(dir.x * sin(a), cos(a), dir.y * sin(a)) * h * cy;
  float lush; vec2 comb; vG = groundAt(surfAt(p), p, lush, comb); vC = uHerb[k + 1].rgb; vI = uHerb[k + 2].rgb; vK = vec3(cy, K.z, iB.z); vN = slopeAt(p); vW = P; vUv = vec3(cx * 0.5 * (fract(iB.x * 7.3) < 0.5 ? -1.0 : 1.0) + 0.5, 1.0 - cy, K.x); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.0);
}`;
const HERB_FRAG = /* glsl */`
uniform sampler2DArray uLeaf, uLeafN; uniform float uFine, uNear; flat in float vTurf; in vec3 vUv, vW, vN, vG, vC, vI, vK; out vec4 outColor;
void main(){
  vec2 gx = dFdx(vUv.xy), gy = dFdy(vUv.xy); float far = uSnow > 0.5 ? 0.0 : 1.0 - smoothstep(0.0, 0.5, uNear), k = mix(0.66, 1.0, far); vec4 t = textureGrad(uLeaf, vUv, gx * k, gy * k); float a = clamp((t.a - 0.45) / max(fwidth(t.a) * (1.0 + 0.7 * far), 0.05) + 0.5, 0.0, 1.0);
  #ifdef A2C
  a *= smoothstep(0.0, 0.34, vK.x + (texture(uNoise, vW.xz * 1.9).r - 0.5) * 0.24); if (a < 0.02) discard; // the feet run into the meadow
  #else
  if (a < 0.42 || vK.x < 0.05 + texture(uNoise, vW.xz * 1.9).r * 0.12) discard; a = 1.0;
  #endif
  vec3 V = uPersp > 0.5 ? normalize(uCamPos - vW) : uViewDir, N0 = normalize(vN), m = textureGrad(uLeafN, vUv, gx, gy).rgb, rt = normalize(cross(vec3(0.0, 1.0, 0.0), V)); float top = smoothstep(0.10, 0.80, vK.x); // the feet stand in each other's shade
  vec3 alb = mix(vG * mix(vec3(1.0), t.rgb * vI, 0.8), t.rgb * vC, vK.y * mix(0.72, 1.0, uFine)) * vK.z * mix(mix(0.88, 0.64, uNear), mix(1.00, 1.16, uNear), top), N = normalize(N0 + rt * (m.r * 2.0 - 1.0) * 0.50 * mix(0.35, 1.0, uFine) + V * 0.10);
  if (uSnow > 0.0) alb = mix(alb, uSnowCol, uSnow * 0.40 * smoothstep(0.45, 0.8, m.b * vK.x + m.g * 0.3));
  outColor = vec4(shade(alb, N, V, vW, 0.95, 0.0, mix(mix(0.88, 0.62, uNear), 1.0, top) * mix(0.8, 1.0, m.b), shadowAt(vW + uSunDir * 0.25 + vec3(0.0, 0.34 * (1.0 - vK.x), 0.0), N0) * mix(0.80, 1.0, top), 0.30), a);
}`;
const HERB_DEPTH = `uniform sampler2DArray uLeaf; in vec3 vUv; out vec4 o; void main(){ if (texture(uLeaf, vUv).a < 0.42) discard; o = vec4(1.0); }`;
const LAID_VERT = COVER_HEAD + /* glsl */`
in vec4 iA, iB; uniform vec4 uLaid[LN * 3]; // iA: both ends | iB: direction at both ends, half width, kind + random number | uLaid per kind: [layer, part of the drawing, height of the ridge, relief] [colour / mean of the drawing] [colour]
void main(){
  float u = position.x, v = position.y, r = fract(iB.w), an = mix(iB.x, iB.y, u), fu = fract(r * 7.1) < 0.5 ? -1.0 : 1.0, fv = fract(r * 13.7) < 0.5 ? -1.0 : 1.0; int k = int(iB.w) * 3; vec4 K = uLaid[k]; vec2 d = vec2(cos(an), sin(an)), s = vec2(-d.y, d.x), p = clamp(mix(iA.xy, iA.zw, u) + s * v * iB.z, vec2(0.05 - uRim.x), uMap.xy + uRim.x - 0.05); // mirrored at random, both ways
  vTurf = float(k / 3); vN = normalize(slopeAt(p) + vec3(s.x, 0.0, s.y) * (1.1 * v * K.z / iB.z)); 
  #ifdef LANE
  if (K.y > 2.5) p -= uSunDir.xz / max(uSunDir.y, 0.25) * 0.17; // what a row of straw shades
  #endif
  vW = vec3(p.x, gH(p) + K.z * (1.0 - v * v), p.y); vC = uLaid[k + 1].rgb * mix(0.93, 1.07, r); vG = vec3(d * fu, 0.0); vI = vec3(s * fv, K.w); vK = vec3(v, u, r);
  #ifndef LANE
  if (K.y > 2.5) { vK.xy = (p - mix(iA.xy, iA.zw, 0.5) + s * iB.z) / (iB.z * 2.0); vW.y += 0.05; vI.z = uPersp > 0.5 ? 1.0 : clamp((uPx - 5.0) / 6.0, 0.0, 1.0); } // half of the carpet of leaves round a tree: place seen from the stem, 1 = rim; they lie on the grass
  #endif
  float y = v * fv * 0.5 + 0.5; vUv = vec3(u * fu + (fu < 0.0 ? 1.0 : 0.0), K.y > 1.5 ? y : (y + K.y) * 0.5, K.x); vec3 V = uPersp > 0.5 ? (uCamPos - vW) * 0.004 + normalize(uCamPos - vW) * 0.05 : uViewDir * 0.07; gl_Position = projectionMatrix * viewMatrix * vec4(vW + V, 1.0);
}`;
const LAID_FRAG = /* glsl */`
uniform sampler2DArray uLeaf, uLeafN; uniform sampler2D tDyn; uniform float uFine, uNear; uniform vec4 uLaid[LN * 3]; flat in float vTurf; in vec3 vUv, vW, vN, vG, vC, vI, vK; out vec4 outColor;
void main(){
  vec4 dy = texture(tDyn, vW.xz * uMap.zw), n = texture(uNoise, vW.xz * 0.21); float gone = max(smoothstep(0.08, 0.36, dy.g + (n.b - 0.5) * 0.2), smoothstep(0.12, 0.45, dy.b + (n.r - 0.5) * 0.2)); if (dy.r < 0.51 || gone > 0.98) discard;
#ifdef LANE
  float r1 = texture(uNoise, vW.xz * 0.9).r - 0.5, r2 = texture(uNoise, vW.xz * 0.37).g - 0.5; int k = int(vTurf + 0.5) - LANES; vec3 to = vec3(0.86, 0.80, 0.71); float a;
  if (k == 0) { a = smoothstep(0.02, 0.05 + fwidth(vK.x), 1.0 - abs(vK.x) + r1 * 0.10) * (0.75 + 0.50 * n.g); to = vK.z < 0.5 ? vec3(0.845, 0.835, 0.79) : vec3(1.085, 1.075, 1.03); } // every second lane was mown the other way: one shows the lit side of its stubble, the next the shaded one
  else if (k == 1) a = smoothstep(0.0, 0.55, 1.0 - length(vec2(vK.y * 2.0 - 1.0, vK.x)) + r1 * 0.55 + r2 * 0.7) * 0.9; // trodden grass round a bare spot
  else if (k == 2) a = smoothstep(0.0, 0.65, 1.0 - abs(vK.x) + r1 * 0.45 + r2 * 0.7) * 0.75; // the same along wheel tracks
  else { a = smoothstep(0.10, 0.36, 1.0 - abs(vK.x) + r1 * 0.5) * shadowAt(vW, vec3(0.0, 1.0, 0.0)); to = vec3(0.56, 0.55, 0.60); } // shadow of a row of straw
  outColor = vec4(mix(vec3(1.0), to, clamp(a * (1.0 - gone), 0.0, 1.0)), 1.0);
#else
  if (vTurf > LEAF - 0.5) { // fallen leaves: the drawing twice, turned against itself, so that no repeat shows. Thick near the stem, farther out only in drifts
    float d = 1.0 - length(vK.xy) + (n.r - 0.5) * 0.65 + (texture(uNoise, vW.xz * 0.9).b - 0.5) * 0.55, k1 = smoothstep(0.13, 0.21, d), k2 = smoothstep(0.42, 0.50, d); vec2 w1 = vW.xz * 0.66, w2 = mat2(0.73, 0.68, -0.68, 0.73) * vW.xz * 0.61 + 0.31, x1 = dFdx(w1), y1 = dFdy(w1), x2 = dFdx(w2), y2 = dFdy(w2); if (k1 * vI.z < 0.02) discard;
    vec4 t1 = textureGrad(uLeaf, vec3(fract(w1), vUv.z), x1 * 0.66, y1 * 0.66), t2 = textureGrad(uLeaf, vec3(fract(w2), vUv.z), x2 * 0.66, y2 * 0.66); float a1 = clamp((t1.a - 0.45) / max(length(vec2(dFdx(t1.a), dFdy(t1.a))) * 1.3, 0.05) + 0.5, 0.0, 1.0), a2 = clamp((t2.a - 0.45) / max(length(vec2(dFdx(t2.a), dFdy(t2.a))) * 1.3, 0.05) + 0.5, 0.0, 1.0); float nb = smoothstep(0.0, 0.5, uNear); a1 = mix(t1.a, a1, nb) * k1; a2 = mix(t2.a, a2, nb) * k2; float a = max(a1, a2) * mix(0.70, 1.0, nb) * vI.z * (1.0 - gone); if (a < 0.02) discard;
    vec3 c = mix(uLaid[int(vTurf + 0.5) * 3 + 2].rgb / max(uLaid[int(vTurf + 0.5) * 3 + 1].rgb, vec3(1e-3)), a1 > a2 ? t1.rgb : t2.rgb * 0.88, mix(0.4, 1.0, nb)); vec2 m = (a1 > a2 ? textureGrad(uLeafN, vec3(fract(w1), vUv.z), x1, y1).rg : textureGrad(uLeafN, vec3(fract(w2), vUv.z), x2, y2).rg) * 2.0 - 1.0; vec3 V = uPersp > 0.5 ? normalize(uCamPos - vW) : uViewDir, N0 = normalize(vN);
    outColor = vec4(shade(c * vC * mix(0.86, 1.12, n.g), normalize(N0 + vec3(m.x, 0.0, -m.y) * 0.35 * uFine), V, vW, 0.9, 0.0, 0.95, shadowAt(vW, N0), 0.0), a); return;
  }
  vec2 gx = dFdx(vUv.xy), gy = dFdy(vUv.xy); vec4 t = textureGrad(uLeaf, vUv, gx * 0.66, gy * 0.66); float a = clamp((t.a - mix(0.45, 0.95, gone)) / max(fwidth(t.a), 0.05) + 0.5, 0.0, 1.0);
  vec3 alb = t.rgb * vC; if (vTurf < 1.5) { vec3 flat_ = uLaid[int(vTurf + 0.5) * 3 + 2].rgb; alb = mix(flat_, alb, 0.45); a *= 0.8; } // flat rows of straw: a lighter band on the field, no more
  else { alb = mix(uLaid[int(vTurf + 0.5) * 3 + 2].rgb * mix(0.93, 1.07, n.r), alb, mix(0.40, 1.0, uFine)); float e = vTurf < 3.5 ? 1.0 - abs(vK.x) : 1.15 - length(vec2(vK.y * 2.0 - 1.0, vK.x)); a *= smoothstep(0.18, 0.62, e + (texture(uNoise, vW.xz * 0.9).r - 0.5) * 0.5 + (n.b - 0.5) * 0.5) * 0.94; } // bare earth: grass closes in from the sides
  if (a < 0.02) discard; vec3 V = uPersp > 0.5 ? normalize(uCamPos - vW) : uViewDir, N0 = normalize(vN), m = textureGrad(uLeafN, vUv, gx, gy).rgb; vec2 q = (m.rg * 2.0 - 1.0) * vI.z * mix(0.45, 1.0, uFine), g = vG.xy * q.x - vI.xy * q.y;
  outColor = vec4(shade(alb * mix(0.92, 1.08, n.g), normalize(N0 + vec3(g.x, 0.0, g.y)), V, vW, 0.95, 0.0, mix(0.72, 1.0, m.b), shadowAt(vW, N0), vTurf < 1.5 ? 0.35 : 0.0), a);
#endif
}`;
class Herbs {
  constructor(f) { this.f = f; this.g = f.g; this.key = ''; const D = f.life, L = LIE.indexOf('lane'), of = lane => { const o = []; for (let i = 0; i < D.lie.length; i += 8) { const k = Math.floor(D.lie[i + 7]); if ((k >= L) === lane) o.push(...D.lie.subarray(i, i + 8)); } return lane ? o : o.concat(this.fallen()); }; this.sets = { stand: this.areas(D.stand, 1, f.works?.herbs), laid: this.areas(of(false)), lane: this.areas(of(true)) }; D.stand = D.lie = null; this.wear(); this.build(); this.heaps(); }
  // leaves under the broad-leaved trees of the autumn map that stand outside the woods, in the colour of the tree above: two halves for each tree, blown a little with the wind
  fallen() {
    const f = this.f, o = [], W = f.cover.map, O = f.cover.off, own = { oak: 1, maple: 1, birch: 1, poplar: 1, fruit: 1 }; if (f.map.theme !== 'autumn') return o;
    for (const t of f.trees) { if (!own[t.sp.id]) continue; const i = Math.floor((t.x + O) / 1.2), j = Math.floor((t.z + O) / 1.2), q = i < 0 || j < 0 || i >= W.N2 || j >= W.N2 ? -1 : j * W.N2 + i; if (q < 0 || W.surf[q] === S.FOREST || W.surf[q] === S.BED) continue; const c = parseInt(t.sp.looks[t.l].slots[0][1].slice(1), 16), g = (c >> 8 & 255) / (c >> 16), h = hash(t.st, 7); if (g > .95 && h > .30) continue; // green trees have hardly lost any
      const k = LIE.indexOf(g > .95 || t.sp.id === 'oak' && g < .75 ? 'leaf_brown' : g < .74 ? 'leaf_red' : 'leaf_gold') + .02 + .96 * h, R = f.variants[t.v].R * t.s * (1.1 + .35 * hash(t.st, 8)), x = t.x + .814 * R * .14, y = t.z + .581 * R * .14, a0 = h * 40; for (const a of [a0, a0 + Math.PI]) { const u = Math.cos(a), v = Math.sin(a), mx = x - v * R / 2, my = y + u * R / 2; o.push(mx - u * R, my - v * R, mx + u * R, my + v * R, a, a, R / 2, k); } }
    return o;
  }
  // sorted by areas of 36 m (landworks.js), S: when a worker has done it
  areas(d, plants, S = null) { const map = this.f.map, O = this.f.cover.off; S ||= areas(d, O, plants); for (const c of S.list) c.h = map.hAt(clamp(c.x, -O, map.size + O), clamp(c.y, -O, map.size + O)); return S; }
  // ruts and bare spots: hardly any blades there, and the ground picture shows trodden earth
  wear() { const T = this.f.terrain, W = this.f.life.worn; if (!T?.dyn || !W.length) return; const N = this.f.map.N, D = T.dyn; for (const [x, y, r, k] of W) { const j0 = Math.max(0, Math.floor((y - r) / .6)), i0 = Math.max(0, Math.floor((x - r) / .6)); for (let j = j0; j <= Math.min(N - 1, (y + r) / .6); j++) for (let i = i0; i <= Math.min(N - 1, (x + r) / .6); i++) { const e = 1 - Math.hypot((i + .5) * .6 - x, (j + .5) * .6 - y) / r; if (e > 0) { const d = D.at(i, j), o = D.o + 3; d[o] = Math.max(d[o], 255 * k * Math.min(1, e * 1.8)); } } T.dirty(i0, j0, Math.floor((x + r) / .6), Math.floor((y + r) / .6)); } }
  build() {
    const f = this.f, g = this.g, C = f.cover.un, th = f.map.theme, L = f.leaf, white = new THREE.Vector4(), herb = [], laid = [], A = g.q.msaa > 0 ? { A2C: 1 } : {}, D = { ...f.cover.mat.defines, HN: STAND.length, LN: LIE.length, LEAF: LIE.indexOf('leaf_red').toFixed(1), FRINGE: STAND.indexOf('fringe').toFixed(1) }; void A;
    for (const n of STAND) { const q = HERB[n], l = L.at[CELL[q[0]]], m = L.mean[l], t = SEASON[th]?.[n] || [1, 1, 1]; herb.push(new THREE.Vector4(l, q[1], t[3] ?? q[2], q[3]), new THREE.Vector4(q[4] * t[0], q[5] * t[1], q[6] * t[2], 0), new THREE.Vector4(.96 / m[0], .96 / m[1], .96 / m[2], 0)); }
    for (const n of LIE) { const q = LAID[n], l = L.at[CELL[q[0]]], hex = LAIDCOL[th]?.[n]; laid.push(new THREE.Vector4(l ?? 0, q[1], q[2], q[3])); if (hex) { const a = albedoFor(hex, th), m = L.mean[l]; laid.push(new THREE.Vector4(a[0] / m[0], a[1] / m[1], a[2] / m[2], 0), new THREE.Vector4(a[0], a[1], a[2], 0)); } else laid.push(white, white); }
    const un = this.un = { ...C, uPress: { value: new THREE.Vector4() }, uFine: { value: 1 }, uNear: { value: 1 }, uShare: { value: 1 }, uBroad: { value: 1 }, uHerb: { value: herb }, uLaid: { value: laid } }, two = THREE.DoubleSide; // the height map, the ground colours and the press map are the ones of the cover
    this.mats = { stand: g.custom({ vertex: HERB_VERT, fragment: HERB_FRAG, defines: D, uniforms: un, side: two, a2c: true }), standS: g.custom({ vertex: HERB_VERT, fragment: 'out vec4 o; void main(){ o = vec4(1.0); }', depthFragment: HERB_DEPTH, defines: { ...D, SHADOW: 1 }, uniforms: un, side: two, light: false }), laid: g.custom({ vertex: LAID_VERT, fragment: LAID_FRAG, defines: D, uniforms: un, side: two, transparent: true, depthWrite: false }), lane: g.custom({ vertex: LAID_VERT, fragment: LAID_FRAG, defines: { ...D, LANE: 1, LANES: LIE.indexOf('lane') }, uniforms: un, side: two, transparent: true, depthWrite: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true }) };
    if (this.mesh) { for (const k in this.mesh) this.mesh[k].material = this.mats[k]; this.key = ''; return; }
    const q = quads(1), pos = [], idx = [0, 4, 14, 0, 14, 10]; for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) pos.push(i / 4, j - 1, 0); for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) { const a = j * 5 + i; idx.push(a, a + 1, a + 6, a, a + 6, a + 5); } const G = { pos: new THREE.BufferAttribute(new Float32Array(pos), 3), idx: new THREE.BufferAttribute(new Uint16Array(idx), 1) }; // first the two triangles for the far view, then the fine ones
    this.shape = { stand: q, laid: G, lane: G }; this.mesh = {}; for (const k in this.shape) for (const n of k === 'stand' ? ['stand', 'standS'] : [k]) { const m = this.mesh[n] = new THREE.Mesh(undefined, this.mats[n]); m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; m.renderOrder = k === 'lane' ? -12 : k === 'laid' ? -11 : 1; if (n === 'standS') { m.layers.set(LAYER_SHADOW); this.g.casters.add(m); } this.f.group.add(m); } for (const k in this.shape) this.room(k, 1);
  }
  // Room for n of a kind in view. A battlefield of 2 km has half a million plants, the view shows some thousands: the buffer begins small and grows
  room(k, n) {
    const S = this.sets[k], b = this.shape[k], e = new THREE.InstancedBufferGeometry(), I = S.buf = new THREE.InstancedInterleavedBuffer(new Float32Array(8 * Math.min(Math.max(1, S.n), Math.max(2048, Math.ceil(n * 1.5)))), 8); I.setUsage(THREE.DynamicDrawUsage); e.setAttribute('position', b.pos.clone()); e.setIndex(b.idx.clone()); e.setAttribute('iA', new THREE.InterleavedBufferAttribute(I, 4, 0)); e.setAttribute('iB', new THREE.InterleavedBufferAttribute(I, 4, 4)); e.instanceCount = 0; this.mesh[k].geometry.dispose(); this.mesh[k].geometry = e; if (k === 'stand') this.mesh.standS.geometry = e;
  }
  heaps() { const M = this.f.life.moles; this.mole = []; for (let v = 0; v < 2; v++) { const at = M.filter((_, i) => i % 2 === v); if (!at.length) continue; const b = this.g.batch(heap(v + 1), at.length, { dirt: 0, snow: .3 }); b.commit(0); this.f.group.add(b); this.mole.push({ b, at }); } this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._u = new THREE.Vector3(0, 1, 0); this._p = new THREE.Vector3(); this._s = new THREE.Vector3(); }
  rebuild() { for (const m of Object.values(this.mats)) { m.depth?.dispose(); m.dispose(); } this.build(); }
  update() {
    const g = this.g, v = g.view, fpv = !!g.fpv, px = fpv ? 40 : this.f.U.uPx.value, un = this.un, P = this.f.cover.press, qg = Math.max(g.q.grass > 1 ? 1 : g.q.grass >= 1 ? .9 : g.q.grass > 0 ? .65 : .40, .7 * clamp((px - 36) / 20, 0, 1)), share = un.uShare.value = clamp(.22 + (px - 3.4) / 12, .22, 1) * qg; un.uBroad.value = Math.min(1.8, Math.pow(share, -.42)); un.uFine.value = clamp((px - 6) / 26, 0, 1); un.uNear.value = clamp((px - 20) / 36, 0, 1); un.uPress.value.set(P.cx, P.cy, PN * P.c / 2 - 1.5, P.n ? 1 : 0);
    const key = fpv ? null : [Math.round(v.x / 4), Math.round(v.z / 4), Math.round(Math.log(v.span) * 40), v.yaw, v.pitch, g.w / g.h, g.q.grass].join(); if (key && key === this.key) return; this.key = key; const fr = this.f._fr, sp = this.f._sp, cam = g.activeCamera; fr.setFromProjectionMatrix(this.f._pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); let tris = 0;
    for (const [k, S] of Object.entries(this.sets)) {
      const m = this.mesh[k]; let n = 0, sig = 0; const parts = []; for (let i = 0; i < S.list.length; i++) { const c = S.list[i]; sp.center.set(c.x, c.h, c.y); sp.radius = 32 + (k === 'stand' ? 2 : 0); if (!fr.intersectsSphere(sp) || fpv && Math.hypot(c.x - cam.position.x, c.y - cam.position.z) > (k === 'stand' ? 195 : 300) * g.U.uPersp.value) continue; let q = c.n; if (k === 'stand' && share < .92) { let lo = 0, hi = c.n; const lim = share * 1.08; while (lo < hi) { const h = lo + hi >> 1; if (S.d[(c.o + h) * 8 + 3] < lim) lo = h + 1; else hi = h; } q = lo; } if (q) { parts.push(c.o, q); sig = Math.imul(sig, 31) + i * 7 + q | 0; } }
      for (let i = 0; i < parts.length; i += 2) n += parts[i + 1]; if (sig !== S.sig || n !== S.k) { S.sig = sig; S.k = n; if (n > S.buf.count) this.room(k, n); const a = S.buf.array; let o = 0; for (let i = 0; i < parts.length; i += 2) { a.set(S.d.subarray(parts[i] * 8, (parts[i] + parts[i + 1]) * 8), o); o += parts[i + 1] * 8; } if (n) { S.buf.clearUpdateRanges(); S.buf.addUpdateRange(0, n * 8); S.buf.needsUpdate = true; } }
      m.visible = n > 0; m.geometry.instanceCount = n; if (k === 'stand') { this.mesh.standS.visible = n > 0 && px > 7 && g.q.grass > 0; tris += n * (this.mesh.standS.visible ? 4 : 2); } else { const fine = fpv || px > 13; m.geometry.setDrawRange(fine ? 6 : 0, fine ? 48 : 6); tris += n * (fine ? 16 : 2); }
    }
    for (const { b, at } of this.mole) { let n = 0; const T = this.f.terrain?.dyn, N = this.f.map.N; if (px > 8) for (const [x, y, r, t] of at) { sp.center.set(x, this.f.map.hAt(x, y), y); sp.radius = 1; if (!fr.intersectsSphere(sp)) continue; if (T && x > 0 && y > 0 && x < N * .6 && y < N * .6) { const d = T.see(Math.floor(x / .6), Math.floor(y / .6)), o = T.o; if (d[o] < 150 || d[o + 1] > 60) continue; } b.setMatrixAt(n++, this._m.compose(this._p.copy(sp.center), this._q.setFromAxisAngle(this._u, t), this._s.set(r, r, r))); } b.commit(n); tris += n * 680; } this.f.info.herbs = tris;
  }
  dispose() { for (const m of Object.values(this.mesh)) { this.g.casters.delete(m); m.geometry.dispose(); } for (const m of Object.values(this.mats)) { m.depth?.dispose(); m.dispose(); } for (const { b } of this.mole) { this.g.uncast(b); b.geometry.dispose(); b.material.depth?.dispose(); b.material.dispose(); b.dispose(); } }
}
// Plants of a map with their shapes, and the leaf drawings they need. The view asks for it early, so that a worker can cut them out in the meantime
export function leavesOf(map) {
  const theme = map.theme, used = new Set(), need = new Set(); for (const st of [map.statics, map.margin?.statics]) for (let i = 0; i < (st?.n || 0); i++) used.add(STATICS[st.k[i]].id); const list = PLANTS.filter(id => used.has(id)).map(id => species(id, theme)); for (const s of list) for (const l of s.looks) for (let q = 0; q < 5; q++) need.add(l.slots[q][0]);
  for (const r of [...Object.values(GROWS[theme]), ...Object.values(special(theme))]) for (const q of [...r.p || [], ...r.x || []]) need.add(CELL[q[0]]); for (const q of [...Object.values(HERB), ...Object.values(LAID)]) if (CELL[q[0]] !== undefined && (q[0] !== 'litter' || theme === 'autumn')) need.add(CELL[q[0]]); for (const k of TALL[theme] || []) for (const e of CROPS[k][0]) need.add(CELL[e]); return { list, need: [...need].sort((a, b) => a - b) };
}
export class Foliage {
  constructor(gfx, map, grid = null, { terrain = null, seed = 1, works = null, leaves = null } = {}) {
    this.works = works; this.leaves = leaves; /* what workers have made ready: landworks.js, leafart.js */ this.g = gfx; this.map = map; this.grid = grid; this.terrain = terrain; this.seed = seed; this.group = new THREE.Group(); this.group.matrixAutoUpdate = false; gfx.scene.add(this.group);
    this.read = grid?.changed?.length || 0; this.active = new Map(); this.blasts = []; this.holes = []; this.key = ''; this.info = {}; this.gale = new THREE.Vector4(1, 0, 0, 0);
    this.life = works?.life || meadow(map, terrain?.tBed ? map.margin : null); this.buildPlants(); this.buildTrees(); this.buildDrawables(); this.cover = new Cover(this); this.herbs = new Herbs(this); if (grid?.alive) this.trees.forEach((t, i) => { if (grid.alive[t.st] === 0) this.settle(i); }); this.works = null;
  }
  // --- data ---------------------------------------------------------------------------------------------------------------------------------------
  buildPlants() {
    const theme = this.map.theme, { list, need } = this.leaves || leavesOf(this.map); this.kinds = {}; this.leaf = leafArrays(this.g, need, this.leaves?.art); this.leaves = null;
    const V = [], variants = []; for (const s of list) { s.v0 = variants.length; for (const p of s.variants) { p.id = s.id; variants.push(p); } } let base = variants.length * 4; const looks = []; for (const s of list) for (const l of s.looks) { l.at = base + looks.length / 4; for (const [i, c] of l.slots.entries()) if (i < 5) { const m = this.leaf.mean[this.leaf.at[c[0]]]; looks.push(...leafAlbedo(c[1], theme).map((v, k) => Math.sqrt(v / Math.max(.004, m[k]))), this.leaf.at[c[0]] + (CLUMPY.has(s.id) && LEAVES.has(CELLS[c[0]]) ? .25 : 0)); } else looks.push(c[1], c[2], c[3], c[0]); } base += looks.length / 4; const body = [];
    for (const p of variants) { const L = [...p.trunk, ...p.limbs].sort((a, b) => b.w - a.w), c0 = base + body.length / 4; for (const c of p.cards) body.push(...c.a); const l0 = base + body.length / 4; for (const c of L) body.push(...c.a); V.push(c0, p.cards.length, l0, L.length, p.H, p.R, p.Ry, p.min, ...p.c, p.group, ...(FLEX[p.id] || [.3, .10]), 0, 0); p.widths = L.filter(c => c.a[3] > 0).map(c => Math.max(c.a[3], c.a[7])); p.wood = L.length; }
    this.variants = variants; this.tVeg = floatTex([...V, ...looks, ...body]); for (const s of list) this.kinds[K[s.id]] = s;
  }
  buildTrees() {
    const st = this.map.statics, T = [], at = this.index = new Int32Array(st.n).fill(-1), hk = new Set([K.hedge, K.bush]), cells = new Map(), ck = (x, y) => Math.floor(x / 4) * 4096 + Math.floor(y / 4); for (let i = 0; i < st.n; i++) if (hk.has(st.k[i])) { const k = ck(st.x[i], st.y[i]); (cells.get(k) || cells.set(k, []).get(k)).push(i); }
    const dirOf = i => { let xx = 0, xy = 0, yy = 0; const x = st.x[i], y = st.y[i]; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const j of cells.get(ck(x + a * 4, y + b * 4)) || []) if (j !== i) { const dx = st.x[j] - x, dy = st.y[j] - y, d = Math.hypot(dx, dy); if (d < 4.2 && d > .1) { const w = 1 / (d * d); xx += dx * dx * w; xy += dx * dy * w; yy += dy * dy * w; } } return xx + yy < 1e-6 ? st.a[i] : .5 * Math.atan2(2 * xy, xx - yy); };
    const A = []; this.solids = []; this.chunks = new Map();
    for (let i = 0; i < st.n; i++) {
      const s = this.kinds[st.k[i]]; if (!s) { if (st.k[i] === K.stump || st.k[i] === K.log) this.solids.push(i); continue; } const x = st.x[i], z = st.y[i], y = s.id === 'reeds' ? Math.max(this.map.hAt(x, z), (this.map.waterLevel ?? -99) - .4) : this.map.hAt(x, z), h1 = hash(i, 1), n = s.variants.length; let r = hash(i, 2), l = 0; while (l < s.looks.length - 1 && r > s.looks[l].share) r -= s.looks[l++].share; const v = s.v0 + Math.min(n - 1, Math.floor(h1 * n)), yaw = s.id === 'hedge' ? -dirOf(i) + (hash(i, 3) < .5 ? Math.PI : 0) : -st.a[i];
      at[i] = T.length; const id = T.length; T.push({ st: i, v, x, y, z, s: st.s[i], sp: s, l }); A.push(x, y - .03, z, st.s[i], yaw, v, s.looks[l].at, hash(i, 4)); const key = Math.floor(x / CHUNK) * 256 + Math.floor(z / CHUNK); let c = this.chunks.get(key); if (!c) this.chunks.set(key, c = { list: [], x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9 }); c.list.push(id); const R = this.variants[v].R * st.s[i], H = this.variants[v].H * st.s[i]; c.x0 = Math.min(c.x0, x - R); c.x1 = Math.max(c.x1, x + R); c.z0 = Math.min(c.z0, z - R); c.z1 = Math.max(c.z1, z + R); c.y0 = Math.min(c.y0, y); c.y1 = Math.max(c.y1, y + H);
    }
    this.trees = T; this.tTree = floatTex(A.length ? A : [0, 0, 0, 0]); this.S = new Float32Array(Math.max(1, T.length) * 8); for (let i = 0; i < T.length; i++) { this.S[i * 8 + 2] = .42; this.S[i * 8 + 5] = 1; } this.tState = floatTex(this.S); this.sent = false; this.tState.onUpdate = () => { this.sent = true; };
    this.chunkList = [...this.chunks.values()]; for (const c of this.chunkList) { c.cx = (c.x0 + c.x1) / 2; c.cy = (c.y0 + c.y1) / 2; c.cz = (c.z0 + c.z1) / 2; c.r = Math.hypot(c.x1 - c.x0, c.y1 - c.y0, c.z1 - c.z0) / 2; c.h = c.y1 - c.y0; const n = new Map(); for (const id of c.list) n.set(T[id].v, (n.get(T[id].v) || 0) + 1); c.kinds = [...n]; c.list = Uint32Array.from(c.list); }
  }
  height() { // height map for the shaders: the terrain's own one, or a copy
    if (this.terrain) return this.terrain.tHeight; const { C, H } = this.map, d = new Uint16Array((C + 1) ** 2); for (let i = 0; i < d.length; i++) d[i] = THREE.DataUtils.toHalfFloat(H[i]); const t = new THREE.DataTexture(d, C + 1, C + 1, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return this.ownH = t;
  }
  buildDrawables() {
    const g = this.g, N = this.map.N, winter = this.map.theme === 'winter'; this.U ||= { tVeg: { value: this.tVeg }, tTree: { value: this.tTree }, tState: { value: this.tState }, tHeight: { value: this.height() }, uGrid: { value: new THREE.Vector2(N, N) }, uPx: { value: 20 }, uPxS: { value: 20 }, uLod: { value: 1 }, uFrost: { value: winter ? 1 : 0 }, uFrosted: { value: winter ? 1 : 0 }, uBlN: { value: 0 }, uBl: { value: Array.from({ length: MAXB }, () => new THREE.Vector4()) }, uBlA: { value: Array.from({ length: MAXB }, () => new THREE.Vector4()) }, uGale: { value: this.gale }, uFdN: { value: 0 }, uFd: { value: Array.from({ length: MAXF }, () => new THREE.Vector4()) }, uFdK: { value: new Float32Array(MAXF) }, uLeaf: { value: this.leaf.col }, uLeafN: { value: this.leaf.nor }, uTwig: { value: new THREE.Vector4(...['bare_branch_snow', 'twig_fine', 'bare_branch', 'birch_bare'].map(n => this.leaf.at[CELL[n]] ?? -1)) }, uBough: { value: new THREE.Vector4(...['spruce', 'spruce_snow', 'spruce_tree_snow', 'snow_lump'].map(n => this.leaf.at[CELL[n]] ?? -1)) }, uPine: { value: this.leaf.at[CELL.pine] ?? -1 }, uSunPush: { value: .7 }, uTrans: { value: 1 }, uSunLeak: { value: .66 }, uTone: { value: new THREE.Vector4(.55, .45, .8, .95) }, uBarkCol: { value: new THREE.Vector3(.10, .085, .085) } };
    const a2c = g.q.msaa > 0, bm = g.means?.solid?.[M.bark] || [.10, .08, .065], D = { BARK0: M.bark.toFixed(1), BARK1: M.bark_birch.toFixed(1), BARKM: `vec3(${[...bm].slice(0, 3).map(v => v.toFixed(4)).join()})` }; if (a2c) D.A2C = 1; const two = THREE.DoubleSide, U = this.U, noop = 'out vec4 o; void main(){ o = vec4(1.0); }';
    this.mats = { card: g.custom({ vertex: CARD_VERT, fragment: CARD_FRAG, defines: D, uniforms: U, side: two, a2c: true }), limb: g.custom({ vertex: LIMB_VERT, fragment: LIMB_FRAG, defines: D, uniforms: U, side: two, a2c: true }) };
    this.mats.cardS = g.custom({ vertex: CARD_VERT, fragment: noop, depthFragment: CARD_DEPTH, defines: { ...D, SHADOW: 1 }, uniforms: U, side: two, light: false }); this.mats.limbS = g.custom({ vertex: LIMB_VERT, fragment: noop, depthFragment: LIMB_DEPTH, defines: { ...D, SHADOW: 1 }, uniforms: U, side: two, light: false });
    if (this.sets) { for (const s of Object.values(this.sets)) for (const m of s.meshes) m.material = this.mats[s.mat]; this.key = ''; return; }
    const cq = quads(CARDS[CARDS.length - 1]), lq = quads(LIMBS[LIMBS.length - 1]), make = (mat, sizes, q, shadow) => ({ mat, sizes, meshes: sizes.map(n => { const e = new THREE.InstancedBufferGeometry(); e.setAttribute('position', q.pos); e.setIndex(q.idx); const it = new THREE.InstancedBufferAttribute(new Float32Array(256), 1); it.setUsage(THREE.DynamicDrawUsage); e.setAttribute('iT', it); e.setDrawRange(0, n * 6); e.instanceCount = 0; const m = new THREE.Mesh(e, this.mats[mat]); m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; if (shadow) { m.layers.set(LAYER_SHADOW); g.casters.add(m); } this.group.add(m); return m; }) });
    this.sets = { limb: make('limb', LIMBS, lq, false), card: make('card', CARDS, cq, false), limbS: make('limbS', LIMBS, lq, true), cardS: make('cardS', CARDS, cq, true) }; this.buildSolids();
  }
  // stumps and lying logs are ordinary solid models
  buildSolids() {
    const st = this.map.statics, mk = (idx, model, dy) => { if (!idx.length) return; const b = this.g.batch(model, idx.length, { dirt: 0, snow: 1 }), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0); idx.forEach((i, k) => { q.setFromAxisAngle(up, -st.a[i]); const s = st.s[i]; m.compose(new THREE.Vector3(st.x[i], this.map.hAt(st.x[i], st.y[i]) + dy, st.y[i]), q, new THREE.Vector3(s, s, s)); b.setMatrixAt(k, m); }); b.commit(idx.length); this.group.add(b); (this.solid ||= []).push({ b, idx }); };
    const A = this.solids.filter(i => st.k[i] === K.stump); for (let v = 0; v < 3; v++) mk(A.filter((_, k) => k % 3 === v), stump(v), 0); mk(this.solids.filter(i => st.k[i] === K.log), log(1), 0);
  }
  setQuality(name) { void name; for (const m of Object.values(this.mats)) { m.depth?.dispose(); m.dispose(); } this.buildDrawables(); this.cover?.rebuild(); this.herbs?.rebuild(); }
  // --- what is drawn ------------------------------------------------------------------------------------------------------------------------------
  classes(px, shadow) { // number of cards and branches per variant at this zoom -> which mesh draws it
    const f = lodF(shadow ? Math.min(px, this.U.uPxS.value) : px) * (shadow ? .62 : 1) * (shadow ? Math.min(1, this.U.uLod.value) : this.U.uLod.value), frost = this.U.uFrost.value * .024, lim = limbPx(px, shadow) / (shadow ? 1 : Math.max(1, this.U.uLod.value)); return this.variants.map(v => { const n = v.cards.length, k = Math.min(n, Math.ceil(Math.max(v.min, n * f) * 1.05) + v.group), c = n ? CARDS.findIndex(q => q >= k) : -1; let a = 0, b = v.widths.length; while (a < b) { const m = a + b >> 1; if ((v.widths[m] * 1.28 + frost) * 2 * px * 1.06 >= lim) a = m + 1; else b = m; } const l = q => q ? Math.max(0, LIMBS.findIndex(p => p >= q)) : -1; return [c < 0 && n ? CARDS.length - 1 : c, l(a), k, a, l(px > 4 && v.wood > v.widths.length ? Math.max(a, v.wood) : a)]; });
  }
  collect() {
    const g = this.g, cam = g.activeCamera, fpv = !!g.fpv, U = this.U, px0 = fpv ? g.h * g.pixelRatio * g.q.scale / (2 * Math.tan(cam.fov * Math.PI / 360)) : g.U.uPxM.value * g.q.scale; U.uPx.value = px0;
    const v = g.view, L = g.U.uSunDir.value, reach = fpv ? g.fpv.look?.r || 160 : Math.hypot(v.span * g.w / g.h / 2, v.span / 2 / Math.max(.2, g.viewDir?.y ?? .577)) + 17 / Math.tan(Math.max(.25, Math.asin(clamp(L.y, 0, 1)))) + 4; U.uPxS.value = 1.25 * (g.shadowN || 3072) / (2 * reach); const key = fpv ? null : [Math.round(v.x / 5), Math.round(v.z / 5), Math.round(Math.log(v.span) * 40), v.yaw, v.pitch, g.w / g.h, L.x.toFixed(2)].join(); if (key && key === this.key) return; this.key = key;
    const fr = (this._fr ||= new THREE.Frustum()).setFromProjectionMatrix((this._pm ||= new THREE.Matrix4()).multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)), sp = (this._sp ||= new THREE.Sphere()), pad = 6 + v.span * .03, hit = (c, k) => { sp.center.set(c.cx - L.x * k, c.cy - L.y * k, c.cz - L.z * k); sp.radius = c.r + pad; return fr.intersectsSphere(sp); };
    const main = [], shad = [], dir = g.viewDir || new THREE.Vector3(0, 1, 0), cp = fpv ? cam.position : null; for (const c of this.chunkList) { const d = cp ? Math.hypot(c.cx - cp.x, c.cy - cp.y, c.cz - cp.z) : 0; if (fpv && d - c.r > 700) continue; c.d = cp ? d : -(c.cx * dir.x + c.cy * dir.y + c.cz * dir.z); const on = hit(c, 0); if (on) main.push(c); let s = on; const far = (c.h + 6) / Math.max(.17, L.y), st = Math.max(8, c.r * .8); if (!s) for (let k = st; k <= far + st && !s; k += st) s = hit(c, k); if (s && (!fpv || (g.fpv.look ? Math.hypot(c.cx - g.fpv.look.x, c.cz - g.fpv.look.z) - c.r < g.fpv.look.r + 40 : d - c.r < 170))) shad.push(c); }
    main.sort((a, b) => a.d - b.d); this.budget(main, shad, px0, fpv); this.fill('card', 'limb', main, false, px0, cp); this.fill('cardS', 'limbS', shad, true, px0, cp);
  }
  // Thousands of plants in view: all of them get by with fewer, larger cards, so that plants and their shadows stay within what the quality level allows
  budget(main, shad, px, fpv) {
    const U = this.U, q = this.g.q.grass, B = q >= 1.5 ? 2.4e6 : q >= 1 ? 1.2e6 : q > 0 ? 8e5 : 5e5; U.uLod.value = fpv ? 2.2 : 1; if (fpv) return; /* from the drone trees stand against the sky: gaps would show */ let cards = 0, wood = 0;
    for (const [L, sh] of [[main, false], [shad, true]]) { const n = new Float64Array(this.variants.length); for (const c of L) for (const [v, k] of c.kinds) n[v] += k; this.classes(px, sh).forEach((k, v) => { if (n[v]) { cards += n[v] * k[2] * 2.2; wood += n[v] * (k[1] >= 0 ? LIMBS[k[1]] : 0) * 2; } }); }
    U.uLod.value = clamp((B - wood) / Math.max(1, cards), q >= 1 ? mix(.55, .85, clamp((px - 5) / 13, 0, 1)) : .5, 1); // at the usual zoom crowns stay nearly full
  }
  fill(cn, ln, chunks, shadow, px0, cp) {
    const cs = this.sets[cn], ls = this.sets[ln], cb = cs.meshes.map(() => []), lb = ls.meshes.map(() => []), one = cp ? null : this.classes(px0, shadow), T = this.trees; let tri = 0;
    for (const c of chunks) { const cl = one || this.classes(px0 / Math.max(1, c.d - c.r), shadow); for (let i = 0; i < c.list.length; i++) { const id = c.list[i], t = T[id]; if (t.hid) continue; /* the rock under it is cut open (mountain.js) */ const q = cl[t.v], w = t.dead === 'fire' ? q[4] : q[1]; if (q[0] >= 0 && !t.bare) cb[q[0]].push(id); if (w >= 0) lb[w].push(id); } } // bare: burnt out, no leaf left
    const put = (set, B) => B.forEach((b, i) => { const m = set.meshes[i], n = b.length, e = m.geometry; m.visible = n > 0; e.instanceCount = n; if (!n) return; let a = e.attributes.iT; if (a.array.length < n) { a = new THREE.InstancedBufferAttribute(new Float32Array(Math.ceil(n * 1.4)), 1); a.setUsage(THREE.DynamicDrawUsage); e.setAttribute('iT', a); e._maxInstanceCount = undefined; } a.array.set(b); a.clearUpdateRanges(); a.addUpdateRange(0, n); a.needsUpdate = true; tri += n * set.sizes[i] * 2; }); put(cs, cb); put(ls, lb); this.info[shadow ? 'shadowTris' : 'tris'] = tri; this.info[shadow ? 'shadowTrees' : 'treesDrawn'] = chunks.reduce((s, c) => s + c.list.length, 0);
  }
  // --- life ---------------------------------------------------------------------------------------------------------------------------------------
  touch(i) { (this.dirty ||= new Set()).add(i); }
  push() { // before the first full upload no ranges may be set, or all other plants would stay without leaves
    if (!this.dirty?.size) return; const t = this.tState, d = t.image.data; for (const i of this.dirty) { for (let k = 0; k < 8; k++) d[i * 8 + k] = this.S[i * 8 + k]; if (this.sent) t.addUpdateRange(i * 8, 8); } this.dirty.clear(); t.needsUpdate = true; }
  // A plant was hit: i = index in map.statics, how = blast | crush | fire, (dx, dy) = direction it falls
  changed(i, how = 'blast', dx = 1, dy = 0) {
    const id = this.index[i]; if (id === undefined || id < 0) return; const t = this.trees[id]; if (t.dead) return; t.dead = how; const p = this.variants[t.v], H = p.H * t.s, big = STATICS[this.map.statics.k[i]].cls === 'tree' && H > 3, r = hash(i, 9), l = Math.hypot(dx, dy) || 1, dir = Math.atan2(dy / l, dx / l), S = this.S, o = id * 8;
    S[o + 1] = dir + (big ? (r - .5) * .12 : 0); const brk = how === 'fire' ? H * mix(.26, .40, r) : how === 'crush' ? .25 : big ? mix(.42, .16 * H, r * r) : .1; S[o + 2] = big ? brk / t.s : .12; const end = big ? Math.PI / 2 + Math.asin(clamp(brk / Math.max(1, (H - brk) * .92), 0, .95)) - (how === 'fire' ? .02 : .05) : 1.45;
    this.active.set(id, { how, big, a: .015, w: how === 'blast' ? .55 : how === 'crush' ? 1.5 : 0, end, H, t: 0, bounce: 0, wait: how !== 'fire' ? 0 : big && r < .68 ? 1e9 : 2.2 + hash(i, 10) * 3 }); if (how === 'fire') this.key = ''; this.touch(id); // two of three burnt trees stay upright
  }
  settle(id) { const t = this.trees[id]; this.changed(t.st, 'blast', Math.cos(hash(t.st, 5) * 6.28), Math.sin(hash(t.st, 5) * 6.28)); const a = this.active.get(id); if (!a) return; const S = this.S, o = id * 8; S[o] = a.end; S[o + 5] = a.big ? .55 : 0; this.active.delete(id); this.touch(id); }
  sync(grid = this.grid) { const c = grid?.changed; if (!c) return; if (c.length < this.read) this.read = 0; for (; this.read < c.length; this.read++) { const e = c[this.read]; this.changed(e[0], e[1], e[2], e[3]); } }
  // Explosion: everything leafy inside r is pushed outwards and swings back. Only plants within half of r lose leaves, and never more than 45 % however many shells fall (power above 1.7, the nuclear bomb: nearly all).
  blast(x, y, r, power = 1) {
    const R = r * 1.6; if (this.blasts.length >= MAXB) this.blasts.shift(); this.blasts.push({ x, y, r: R, p: clamp(power, .2, 2), t: 0 }); const q0 = r * .5, low = power > 1.7 ? .10 : .55, c0 = Math.floor((x - q0) / CHUNK), c1 = Math.floor((x + q0) / CHUNK), d0 = Math.floor((y - q0) / CHUNK), d1 = Math.floor((y + q0) / CHUNK);
    for (let a = c0; a <= c1; a++) for (let b = d0; b <= d1; b++) { const c = this.chunks.get(a * 256 + b); if (c) for (const id of c.list) { const t = this.trees[id], q = Math.hypot(t.x - x, t.z - y) / q0; if (q < 1) { const o = id * 8 + 5, floor = low + (1 - low) * q * q; if (this.S[o] > floor) { this.S[o] = Math.max(floor, this.S[o] - .30 * (1 - q) * clamp(power, .3, 3)); this.touch(id); } } } }
  }
  // Grass lies flat where men and vehicles are: call it every frame after they were drawn. people = PeopleLayer, k = share of the step between two ticks, see = (unit) => is it shown (hidden enemies must not give themselves away)
  tread(w, people = null, k = 1, see = () => true) {
    const P = this.cover?.press; if (!P) return; if (w) this.cover.march(w, see); const g = this.g, v = g.view, fpv = g.fpv, c = fpv ? fpv.position : v, at = fpv?.look || c; const px = this.U.uPx.value; if (!fpv && px < 9) { P.clear(); return; } P.begin(at.x, at.z, fpv || px >= 28 ? PC : 2 * PC); const D = g.viewDir, l = D ? Math.hypot(D.x, D.z) || 1 : 1, F = (x, z) => { let a = D?.x / l || 0, b = D?.z / l || 0; if (fpv) { const q = Math.hypot(c.x - x, c.z - z) || 1; a = (c.x - x) / q; b = (c.z - z) / q; } fx = a * .35; fz = b * .35; }; let fx = 0, fz = 0;
    // a prone man reaches from 1.3 m behind his place to 0.7 m ahead of it; the wounded and the dead lie in many ways, so head and feet are asked
    const A = [0, 0, 0].map(() => ({})), body = (o, keep) => { let q = keep?.lies; if (!q) { try { [B.head, B.footL, B.footR].forEach((b, i) => people.R.point(A[i], o, b, REST[b])); const [h, a, b] = A, ex = (a.x + b.x) / 2, ez = (a.z + b.z) / 2; q = [(h.x + ex) / 2, (h.z + ez) / 2, Math.atan2(h.z - ez, h.x - ex), clamp(Math.hypot(h.x - ex, h.z - ez) / 2 + .05, .2, 1)]; } catch { q = [o.x, o.z, o.yaw, .8]; } if (!q.every(Number.isFinite)) q = [o.x, o.z, o.yaw, .8]; if (keep?.t >= 5) keep.lies = q; } F(q[0], q[1]); P.stamp(q[0], q[1], q[2], q[3], .30, fx, fz); };
    if (people?.men) { for (const m of people.men.values()) { const s = m.s, o = m.o; if (m.f !== people.frame || !s || s.mode !== 0 || s.inT) continue; F(o.x, o.z); if (s.state > 0) body(o); else if (s.stance === 2) { const c = Math.cos(o.yaw), n = Math.sin(o.yaw); P.stamp(o.x - c * .30 + n * .10, o.z - n * .30 - c * .10, o.yaw, .98, .33, fx, fz); } else P.stamp(o.x, o.z, o.yaw, .16, .16, fx, fz); } for (const d of people.dead || []) if (d.o && !(d.b >= 0) && Math.abs(d.o.x - P.cx) + Math.abs(d.o.z - P.cy) < PN * P.c) body(d.o, d); }
    for (const e of w?.veh || []) if (!e.gone && e.box && (e.dead || see(e))) { const x = mix(e.px ?? e.x, e.x, k), z = mix(e.py ?? e.y, e.y, k); if (e.h !== undefined && e.h - this.map.hAt(x, z) > 1.2) continue; F(x, z); P.stamp(x, z, e.dir, e.box[0], e.box[1], fx, fz); }
  }
  // Storm: strength 0 (normal breeze) .. 1 (palms bend hard), dir = where it blows to: angle in the map plane (0 = +x, growing towards +y) or [x, y]
  setWind(strength = 0, dir = 0) { const a = Array.isArray(dir) ? dir : typeof dir === 'object' ? [dir.x, dir.y] : [Math.cos(dir), Math.sin(dir)], l = Math.hypot(a[0], a[1]) || 1; this.gale.set(a[0] / l, a[1] / l, clamp(strength, 0, 1), 0); }
  // Up to 24 points [x, y, r] (m) that must not be hidden by crowns: cursor, own units. A crown opens and closes there within a third of a second and the opening follows a point that moves.
  fade(list) {
    // any number of points may come in: one without a crown in front of it needs no opening, of the others those nearest to the middle of the picture count (open ones keep their place)
    const F = this.holes, m = this.g.fpv?.look || this.g.fpv?.position || this.g.view, L = []; for (const q of list || []) if (this.near(q[0], q[1], 31 + q[2], null, q[2] + 1)) L.push(q); if (L.length > MAXF) { const D = new Map(L.map(q => [q, Math.hypot(q[0] - m.x, q[1] - m.z) - (F.some(h => h.on && (h.tx - q[0]) ** 2 + (h.ty - q[1]) ** 2 < 12) ? 6 : 0)])); L.sort((a, b) => D.get(a) - D.get(b)); }
    const n = Math.min(MAXF, L.length), free = new Set(F), on = new Set(); for (let i = 0; i < n; i++) { const [x, y, r] = L[i]; let h = null, bd = 12; for (const q of free) { const d = (q.tx - x) ** 2 + (q.ty - y) ** 2; if (d < bd) { bd = d; h = q; } } if (h) free.delete(h); else F.push(h = { x, y, r, k: 0 }); h.tx = x; h.ty = y; h.tr = r; h.on = 1; } for (const h of free) h.on = 0;
    for (const h of F) this.near(h.tx, h.ty, 31 + h.tr, on, h.tr + 1); for (const id of this.faded || []) if (!on.has(id)) { this.S[id * 8 + 6] = 0; this.touch(id); } for (const id of on) if (!this.S[id * 8 + 6]) { this.S[id * 8 + 6] = 1; this.touch(id); } this.faded = on;
  }
  open() {
    const t = performance.now(), dt = clamp((t - (this.openAt ?? t)) / 1000, 0, .1), F = this.holes, U = this.U, e = 1 - Math.exp(-dt * 10); this.openAt = t; for (let i = F.length - 1; i >= 0; i--) { const h = F[i]; h.k = clamp(h.k + (h.on ? dt : -dt) / .3, 0, 1); h.x += (h.tx - h.x) * e; h.y += (h.ty - h.y) * e; h.r += (h.tr - h.r) * e; if (!h.on && h.k <= 0) F.splice(i, 1); } if (F.length > MAXF) F.sort((a, b) => b.on - a.on || b.k - a.k);
    const n = U.uFdN.value = Math.min(MAXF, F.length); for (let i = 0; i < n; i++) { const h = F[i]; U.uFd.value[i].set(h.x, this.map.hAt(h.x, h.y) + .6, h.y, h.r); U.uFdK.value[i] = h.k * h.k * (3 - 2 * h.k); }
  }
  near(x, y, R, out, r) { // plants whose crown can stand between the camera and the point; without a set to fill it only tells whether there is one
    const g = this.g, V = g.fpv ? null : g.viewDir; for (let a = Math.floor((x - R) / CHUNK); a <= Math.floor((x + R) / CHUNK); a++) for (let b = Math.floor((y - R) / CHUNK); b <= Math.floor((y + R) / CHUNK); b++) { const c = this.chunks.get(a * 256 + b); if (c) for (const id of c.list) { const t = this.trees[id], v = this.variants[t.v], w = v.R * t.s + r + .5, dx = t.x - x, dz = t.z - y; if (V) { const h = Math.hypot(V.x, V.z), ax = V.x / h, az = V.z / h, al = dx * ax + dz * az, si = Math.abs(dx * az - dz * ax); if (si >= w || al <= -w || al >= v.H * t.s * h / V.y + w) continue; } else if (Math.hypot(dx, dz) >= R) continue; if (!out) return true; out.add(id); } } return false;
  }
  update(dt = .016) {
    dt = Math.min(dt, .1); this.sync(); const S = this.S;
    for (const [id, a] of this.active) {
      const o = id * 8, crush = a.how === 'crush'; a.t += dt; let done = true;
      if (a.how === 'fire') { S[o + 4] = Math.min(1, a.t / 2.4); S[o + 5] = Math.min(S[o + 5], clamp(1 - (a.t - .6) / 2.6, 0, 1)); if (a.t < 3.4) done = false; }
      if (a.t > a.wait) { if (a.bounce < 4) { done = false; const g = 9.8 / (a.H * .62) * (crush ? 3 : 1.35); a.w += g * Math.sin(Math.max(.05, a.a)) * dt; a.w *= 1 - .10 * dt; a.a += a.w * dt; if (a.a >= a.end) { a.a = a.end; if (a.w > .25 && a.big) { a.w *= -.24; a.hit = true; } else { a.w = 0; a.bounce = 9; } a.bounce++; if (a.big) S[o + 5] = Math.min(S[o + 5], a.how === 'blast' ? .72 : .85); } S[o] = a.a; } if (crush || !a.big) S[o + 3] = Math.min(1, S[o + 3] + dt * (crush ? 1.8 : 1.2)); if (S[o + 3] < 1 && (crush || !a.big)) done = false; }
      if (!a.big) { S[o + 5] = Math.min(S[o + 5], clamp(1.15 - a.t * .5, a.how === 'fire' ? 0 : .25, 1)); if (a.t < 1.9) done = false; }
      this.touch(id); if (done) { this.active.delete(id); if (a.how === 'fire' && S[o + 5] <= 0) { this.trees[id].bare = true; this.key = ''; } }
    }
    const U = this.U; let n = 0; for (let i = this.blasts.length - 1; i >= 0; i--) { const b = this.blasts[i]; b.t += dt; if (b.t > 3.2) { this.blasts.splice(i, 1); continue; } const k = b.t < .09 ? b.t / .09 : Math.exp(-(b.t - .09) * 1.7) * Math.cos((b.t - .09) * 5.2); U.uBl.value[n].set(b.x, b.y, b.r, k * b.p); U.uBlA.value[n].x = b.p * Math.exp(-b.t * 2.4); n++; } U.uBlN.value = n;
    this.open(); this.g.updateCamera(); this.collect(); this.push(); this.cover?.update(); this.herbs?.update();
  }
  dispose() {
    for (const s of Object.values(this.sets)) for (const m of s.meshes) { this.g.casters.delete(m); m.geometry.dispose(); } for (const { b } of this.solid || []) { this.g.uncast(b); b.geometry.dispose(); b.material.depth?.dispose(); b.material.dispose(); b.dispose(); } for (const m of Object.values(this.mats)) { m.depth?.dispose(); m.dispose(); } this.cover?.dispose(); this.herbs?.dispose(); this.tVeg.dispose(); this.tTree.dispose(); this.tState.dispose(); this.ownH?.dispose(); this.g.scene.remove(this.group);
  }
}
