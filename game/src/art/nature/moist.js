// The meadows of autumn and summer: one colour all over, light and shade by the way the tufts lie, a second tone only where the ground is moist (or, in green grass, where it is dry).
// render/terrain.js colours the ground with this, render/foliage.js gives the blades the same colour, so that they melt into it.
import { STATICS } from '../../sim/statics.js';
import { S } from '../../sim/surf.js';

// Strength of the tufts per theme and kind of ground. Below 0 the second layer of the ground shows where it is dry, above 0 where it is moist; everything not named here is mixed the old way
export const SWARD = { autumn: { meadow: 1, dry: .85, lawn: -.5 }, summer: { meadow: -1, dry: .85, lawn: -.5 } };
export const GLOW = 'vec3(1.12, 0.985, 0.93)'; // factor on the colour of grass in the shade: it is lit by the grass around it as well, not by the blue sky alone
export const STRAW = '#cdb978'; // dry grass on desert sand, as it looks in the sun
export const LUMPS = /* glsl */`
// height of the tufts, 0 = hollow, 1 = top: lumps of about a metre that the wind has laid one way, steep towards (.985, .174). lod: how coarse, 0 = as fine as it goes
float lumps(vec2 p, float lod){ vec2 q = vec2(dot(p, vec2(-0.174, 0.985)) / 47.0, dot(p, vec2(0.985, 0.174)) / 25.0); float a = textureLod(uNoise, q, lod).a; a = textureLod(uNoise, q + vec2(0.0, (a - 0.5) * 0.052), lod).a; return a * 0.88 + textureLod(uNoise, q * 0.55 + 0.37, lod).a * 0.12; }
vec3 lumpTone(float k, float s){ return mix(vec3(1.0), mix(vec3(0.774, 0.759, 0.675), vec3(1.136, 1.144, 1.193), k), s); } // light and shade of the tufts as a factor on the colour, 1 on average
float second(float s, float moist, vec4 n1, vec4 n2){ return s > 0.0 ? smoothstep(0.34, 0.76, moist + (n1.b - 0.5) * 0.5 + (n2.r - 0.5) * 0.3) : smoothstep(0.56, 0.80, n1.b * 0.62 + n2.r * 0.38 - moist * 0.35); } // how much of the second layer shows
const vec3 GLOW = ${GLOW};
// Dry grass on desert sand. zone: the places where it grows, thick: how much of the ground it covers there, that is only near water, under palms and beside hedges. On open sand single tufts stand in these places instead (render/foliage.js)
float strawZone(float share, vec4 n1, vec4 n2, float n3){ return smoothstep(0.85 - share, 1.15 - share, n2.r * 0.54 + n1.b * 0.30 + n3 * 0.16); }
float strawThick(float moist){ return smoothstep(0.55, 0.85, moist); }
vec3 kin(vec3 a, vec3 b){ const vec3 L = vec3(0.30, 0.59, 0.11); return mix(vec3(1.0), a / b * dot(b, L) / dot(a, L), 0.6); } // a, b: mean colours of both layers. Pulls the second one towards the first: 40 % of the difference stays
`;

// How moist the ground is, 0..255 per cell of 1.2 m of the wide land W { m, C, N2, H, surf, roadD }: hollows, banks, ditches beside roads, the shade of trees and hedges, the edges of sown fields
export function moisture(map, W) {
  const n = W.N2, Q = 1.2, m = W.m, c = W.C + 1, H = W.H, out = new Float32Array(n * n), clamp = (v, a, b) => v < a ? a : v > b ? b : v, step = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, up = (q, v) => { if (v > out[q]) out[q] = v; }, dry = map.theme === 'desert'; // hollows and ditches of the desert are as dry as the rest
  // lower than the ground around it: dips of ten metres and broad ones
  const dip = new Float32Array(c * c); if (!dry) for (const [R, k, lo, hi] of [[4, .85, .07, .40], [10, .75, .25, 1.3]]) { const r = Math.round(R * .7), O = [-R, R, -R * c, R * c, -r - r * c, r - r * c, r * c - r, r * c + r]; for (let j = R; j < c - R; j++) for (let i = R, q = j * c + R; i < c - R; i++, q++) { let h = 0; for (let e = 0; e < 8; e++) h += H[q + O[e]]; const v = k * step(lo, hi, h / 8 - H[q]); if (v > dip[q]) dip[q] = v; } }
  for (let j = 0, q = 0; j < n; j++) for (let i = 0; i < n; i++, q++) out[q] = dip[Math.min(c - 1, (j + 1) >> 1) * c + Math.min(c - 1, (i + 1) >> 1)];
  // grows outwards from the outermost cells of one kind, v[k] = how moist k cells away
  const kind = new Uint8Array(n * n), water = m ? map.margin?.water : map.water, roadD = W.roadD; for (let q = 0; q < n * n; q++) { const s = W.surf[q], d = roadD[q]; kind[q] = water?.[q] ? 2 : s === S.FURROW || s === S.CROP || s === S.WHEAT ? 1 : 0; if (!dry && d > 128 && d < 200) up(q, .56 * (1 - Math.abs((d - 128) / 20 - 1.6) / 2)); }
  const spread = (w, v) => { let ring = []; const seen = new Uint8Array(n * n); for (let j = 1; j < n - 1; j++) for (let q = j * n + 1, e = q + n - 2; q < e; q++) if (kind[q] === w && (kind[q - 1] !== w || kind[q + 1] !== w || kind[q - n] !== w || kind[q + n] !== w)) { seen[q] = 1; ring.push(q); }
    for (let k = 0; k < v.length; k++) { const next = [], w1 = v[k], go = o => { if (o >= 0 && o < n * n && !seen[o]) { seen[o] = 1; next.push(o); } }; for (const q of ring) { up(q, w1); if (k < v.length - 1) { go(q - 1); go(q + 1); go(q - n); go(q + n); } } ring = next; } }; // (a row's end runs into the next row: that is the edge of the land, nobody sees it)
  spread(2, [.95, .95, .9, .8, .66, .5, .34, .18]); spread(1, [.66, .66, .54, .34, .14]);
  const disc = (x, y, r0, r1, v) => { x += m; y += m; for (let j = Math.max(0, Math.floor((y - r1) / Q)); j <= Math.min(n - 1, (y + r1) / Q); j++) for (let i = Math.max(0, Math.floor((x - r1) / Q)); i <= Math.min(n - 1, (x + r1) / Q); i++) { const d = Math.hypot((i + .5) * Q - x, (j + .5) * Q - y); if (d < r1) up(j * n + i, v * clamp((r1 - d) / (r1 - r0), 0, 1)); } };
  for (const st of [map.statics, m ? map.margin.statics : null]) for (let i = 0; st && i < st.n; i++) { const D = STATICS[st.k[i]], s = st.s?.[i] || 1; if (D.cls === 'tree') disc(st.x[i], st.y[i], 1.6 * s, D.h * .42 * s, .78); else if (D.id === 'hedge') disc(st.x[i], st.y[i], 1, 2.8, .72); else if (D.id === 'bush') disc(st.x[i], st.y[i], .7, 2.2, .62); }
  const soft = new Float32Array(n * n); for (const [d, A, B] of [[1, out, soft], [n, soft, out]]) for (let q = 0; q < n * n; q++) B[q] = (A[Math.max(0, q - d)] + 2 * A[q] + A[Math.min(n * n - 1, q + d)]) / 4;
  return Uint8Array.from(out, v => clamp(v, 0, 1) * 255);
}
