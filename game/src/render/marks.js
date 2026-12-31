// Marks on the ground: thrown mud around shell holes, crumbs, blood, footprints, vehicle tracks, scorch, rubble.
// Shapes are stored as distance fields, so their edges stay crisp at any zoom and resolution. Everything is draped over the terrain and lit like it.
import * as THREE from 'three';
import { G } from '../art/mats.js';
import { albedoFor } from './colour.js';
import { ROAD } from './palette.js';

const CELL = 256, COLS = 4, RANGE = .25; // atlas: 4 x 4 cells, distances +-RANGE (cell half width = 1)
const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// Each shape is a list of [ax, ay, ra, bx, by, rb] (round cones); k = how much neighbours melt together.
const disc = (x, y, r) => [x, y, r, x, y, r];
const SHAPES = [
  ...[1, 2, 3, 4].map(v => r => { // mud splash: ragged core, fingers with drops at the end, loose drops
    const P = [disc(0, 0, .30)], n = 13 + v * 2; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + r(); P.push(disc(Math.cos(a) * .16, Math.sin(a) * .16, .20 + r() * .08)); }
    for (let i = 0; i < n; i++) { const a = (i + r() * .8) / n * 6.283, l = .42 + .42 * r() * r() + (i % 4 === 0 ? .12 : 0), c = Math.cos(a), s = Math.sin(a), b = a + (r() - .5) * .22, w = .045 + .05 * r(); P.push([c * .26, s * .26, w + .035, Math.cos(b) * l, Math.sin(b) * l, .010 + .012 * r()]); if (r() < .7) P.push(disc(Math.cos(b) * (l + .02), Math.sin(b) * (l + .02), .016 + .026 * r())); }
    for (let i = 0; i < 26; i++) { const a = r() * 6.283, l = .5 + .42 * Math.sqrt(r()); P.push(disc(Math.cos(a) * l, Math.sin(a) * l, .006 + .022 * r() * r())); } return { P, k: .045 };
  }),
  ...[5, 6].map(() => r => { // crumbs: many small drops thinning out
    const P = []; for (let i = 0; i < 90; i++) { const a = r() * 6.283, l = .9 * Math.pow(r(), .75), s = .008 + .05 * r() * r() * r() + .012 * (1 - l), b = r() * 6.283, t = s * 1.3; P.push([Math.cos(a) * l, Math.sin(a) * l, s, Math.cos(a) * l + Math.cos(b) * t, Math.sin(a) * l + Math.sin(b) * t, s * .6]); } return { P, k: .018 };
  }),
  ...[7, 8].map(() => r => { // pool of blood
    const P = [disc(0, 0, .36)]; for (let i = 0; i < 9; i++) { const a = r() * 6.283, l = .22 + .3 * r(); P.push(disc(Math.cos(a) * l, Math.sin(a) * l, .10 + .16 * r())); } for (let i = 0; i < 9; i++) { const a = r() * 6.283, l = .62 + .28 * r(); P.push(disc(Math.cos(a) * l, Math.sin(a) * l, .010 + .035 * r())); } return { P, k: .09 };
  }),
  r => { const P = []; for (let i = 0; i < 46; i++) { const l = -.85 + 1.7 * Math.pow(r(), .8), w = (l + .95) * .30, y = (r() - .5) * 2 * w, s = .008 + .035 * r() * r(), t = .03 + .10 * r(); P.push([l, y, s, Math.min(.93, l + t), y * 1.12, s * .35]); } P.push(disc(-.72, 0, .09)); return { P, k: .02 }; }, // spray towards +x
  () => ({ P: [[.02, 0, .27, .60, .03, .25], disc(-.62, 0, .24)], k: .03 }), // boot
  r => { const P = [disc(0, 0, .13)]; for (let i = 0; i < 17; i++) { const a = (i + r() * .7) / 17 * 6.283, l = .35 + .5 * r(); P.push([0, 0, .05, Math.cos(a) * l, Math.sin(a) * l, .006]); } return { P, k: .02 }; }, // star of thrown snow
  r => { const P = []; for (let i = 0; i < 34; i++) { const a = r() * 6.283, l = .88 * Math.sqrt(r()), s = .012 + .055 * r() * r(), b = r() * 3.14, t = s * (.6 + r()); P.push([Math.cos(a) * l - Math.cos(b) * t, Math.sin(a) * l - Math.sin(b) * t, s, Math.cos(a) * l + Math.cos(b) * t, Math.sin(a) * l + Math.sin(b) * t, s]); } return { P, k: .001, box: true }; }, // angular rubble
];
// 12: soft disc with rays (scorch), 13: soft disc
function atlas() {
  const S = CELL * COLS, d = new Uint8Array(S * S);
  SHAPES.forEach((f, c) => {
    const { P, k, box } = f(rng(91 + c * 17)), ox = (c % COLS) * CELL, oy = Math.floor(c / COLS) * CELL, L = P.map(([ax, ay, ra, bx, by, rb]) => { const dx = bx - ax, dy = by - ay; return [ax, ay, ra, dx, dy, rb - ra, 1 / Math.max(1e-6, dx * dx + dy * dy)]; });
    // coarse list of the pieces that matter for each 16 x 16 block keeps this fast
    for (let by = 0; by < 16; by++) for (let bx = 0; bx < 16; bx++) {
      const mx = (bx + .5) / 8 - 1, my = (by + .5) / 8 - 1, near = L.filter(q => { const t = Math.max(0, Math.min(1, ((mx - q[0]) * q[3] + (my - q[1]) * q[4]) * q[6])); return Math.hypot(mx - q[0] - q[3] * t, my - q[1] - q[4] * t) - q[2] - Math.max(0, q[5]) < RANGE + .1 + k; });
      for (let y = 0; y < CELL / 16; y++) for (let x = 0; x < CELL / 16; x++) {
        const X = ((bx * CELL / 16 + x + .5) / CELL) * 2 - 1, Y = ((by * CELL / 16 + y + .5) / CELL) * 2 - 1; let m = 1;
        for (const q of near) { const t = Math.max(0, Math.min(1, ((X - q[0]) * q[3] + (Y - q[1]) * q[4]) * q[6])); let e; if (box) { const l = Math.sqrt(1 / q[6]), ux = q[3] / l, uy = q[4] / l, rx = X - q[0] - q[3] * .5, ry = Y - q[1] - q[4] * .5; e = Math.max(Math.abs(rx * ux + ry * uy) - l * .5, Math.abs(-rx * uy + ry * ux) - q[2] * .8); } else e = Math.hypot(X - q[0] - q[3] * t, Y - q[1] - q[4] * t) - q[2] - q[5] * t; const h = Math.max(0, k - Math.abs(m - e)) / k; m = Math.min(m, e) - h * h * k * .25; }
        const edge = Math.max(Math.abs(X), Math.abs(Y)); if (edge > .94) m = Math.max(m, (edge - .94) * 4 + .02); // nothing touches the border of its cell
        d[(oy + by * CELL / 16 + y) * S + ox + bx * CELL / 16 + x] = Math.max(0, Math.min(255, Math.round((.5 - m / RANGE * .5) * 255)));
      }
    }
  });
  const r = rng(5), ray = Array.from({ length: 48 }, r); for (const c of [12, 13]) for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) { const X = (x + .5) / CELL * 2 - 1, Y = (y + .5) / CELL * 2 - 1, l = Math.hypot(X, Y), a = (Math.atan2(Y, X) / 6.28318 + 1) % 1 * 48, i = Math.floor(a) % 48, f = a - Math.floor(a), v = ray[i] * (1 - f) + ray[(i + 1) % 48] * f, e = c === 12 ? l * (1.25 - .5 * v) : l, q = Math.max(0, 1 - e / .96); d[(Math.floor(c / COLS) * CELL + y) * S + (c % COLS) * CELL + x] = 255 * (c === 12 ? Math.min(1, q * 1.7) : q * q * (3 - 2 * q)); }
  const t = new THREE.DataTexture(d, S, S, THREE.RedFormat); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

// kind -> atlas cells, colour (on-screen hex in the sun, by theme), size factor, how opaque, relief (m), soft edges, gloss, uses the soil texture
const KINDS = {
  splash: { cells: [0, 1, 2, 3], col: t => ROAD[t].spoil, a: .96, relief: .035, soil: 1 },
  crumbs: { cells: [4, 5], col: t => ROAD[t].spoil, a: .95, relief: .03, soil: 1 },
  dark: { cells: [0, 1, 2, 3], col: t => ROAD[t].deep, a: .85, relief: .02, soil: 1 },
  scorch: { cells: [12], col: t => ROAD[t].scorch, a: .80, soft: 1 },
  soot: { cells: [13], col: t => ROAD[t].scorch, a: .55, soft: 1 },
  blood: { cells: [6, 7], col: () => '#4a0f0c', a: .92, relief: .004, gloss: .30 },
  spray: { cells: [8], col: () => '#5a1410', a: .85, gloss: .4 },
  boot: { cells: [9], col: t => ({ winter: '#6f6a6c', desert: '#8c6a47' })[t] || '#5d5230', a: .92, relief: -.034 },
  snowhit: { cells: [10], col: t => ({ winter: '#b9b3b4', desert: '#b58c60' })[t] || '#6c5b48', a: .8, relief: -.02 },
  rubble: { cells: [11], col: t => t === 'desert' ? '#c7a27a' : '#a39a90', a: 1, relief: .05 },
  dust: { cells: [13], col: t => ({ winter: '#a79c95', desert: '#d6b083' })[t] || '#9a8a6c', a: .6, soft: 1 },
  oil: { cells: [6, 7], col: () => '#1b1815', a: .8, gloss: .25 },
};
const NAMES = Object.keys(KINDS), ID = Object.fromEntries(NAMES.map((n, i) => [n, i]));
// names used by the effects library
const ALIAS = { crater_small: ['splash', .62], crater_medium: ['splash', .62], crater_huge: ['splash', .6], scorch: ['scorch', .5], bullet: ['snowhit', 1] };

const HEAD = /* glsl */`
uniform sampler2D tHeight, tDyn; uniform vec2 uCells; // map cells + 1
float groundY(vec2 p){ return texture(tHeight, (p / 2.4 + 0.5) / (uCells + 1.0)).r; }
// how far a mark is moved towards the eye: 10 cm on even ground, more where the ground bends (banks, crater rims), or its creases cut through the mark
float lift(vec2 p){ vec2 e = vec2(2.0, 0.0); float h = 2.0 * groundY(p); return min(1.3, 0.09 + 1.1 * max(abs(groundY(p + e) + groundY(p - e) - h), abs(groundY(p + e.yx) + groundY(p - e.yx) - h)) + 0.3 * abs(groundY(p + e.xx) + groundY(p - e.xx) - groundY(p + vec2(e.x, -e.x)) - groundY(p - vec2(e.x, -e.x)))); }
vec3 groundN(vec2 p){ float e = 1.2; return normalize(vec3(groundY(p - vec2(e, 0.0)) - groundY(p + vec2(e, 0.0)), 2.0 * e, groundY(p - vec2(0.0, e)) - groundY(p + vec2(0.0, e)))); }
`;
const VERT = HEAD + /* glsl */`
in vec4 aA, aB; // x, z, half size, direction | kind, atlas cell, opacity, seed
out vec3 vW, vN; out vec2 vP; flat out vec4 vB; flat out vec2 vR;
void main(){ float c = cos(aA.w), s = sin(aA.w); vec2 q = position.xz * aA.z; q = vec2(c * q.x - s * q.y, s * q.x + c * q.y); vec2 p = aA.xy + q; vP = position.xz; vB = aB; vR = vec2(c, s) * aA.z; vN = groundN(p); vW = vec3(p.x, groundY(p), p.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(vW + uViewDir * (0.01 + lift(p)), 1.0); }`;
const CRUMB = /* glsl */`uniform highp sampler2DArray uGround; uniform vec4 uCrT; uniform float uCrL; // dug earth, the same picture in the same place as in terrain.js: tint and range of its height, layer
const vec2 CR = vec2(0.81, 0.5864);
vec4 soil1(vec2 uv){ vec4 c = texture(uGround, vec3(uv, uCrL)); return vec4(c.rgb * uCrT.rgb, 0.5 + (c.a - 0.5) * uCrT.w); }
// colour and height (0..1 = 0.182 m) of crumbly earth at p, sl = slope of its surface, px = size of a pixel in m
vec4 crumb(vec2 p, float px, out vec2 sl){
  vec2 u = p / 4.0, v = vec2(CR.x * p.x + CR.y * p.y, -CR.y * p.x + CR.x * p.y) / 5.3 + 0.37; vec4 a = soil1(u), b = soil1(v); float k = smoothstep(-0.10, 0.10, b.a - a.a + (texture(uNoise, p * 0.041 + 0.2).g * 0.6 + texture(uNoise, p * 0.21).b * 0.4 - 0.5) * 1.2); bool t = k > 0.5;
  float m = t ? 5.3 : 4.0, e = clamp(px * 1.2, 0.004, 0.014), h0 = t ? b.a : a.a; vec2 w = t ? v : u, g = vec2(soil1(w + vec2(e / m, 0.0)).a, soil1(w + vec2(0.0, e / m)).a) - h0; if (t) g = vec2(CR.x * g.x - CR.y * g.y, CR.y * g.x + CR.x * g.y);
  sl = g * 0.182 / e * (1.0 - smoothstep(0.012, 0.045, px)); return mix(a, b, k); }
`;
const FRAG = /* glsl */`
uniform sampler2D tAtlas, tDyn; uniform vec4 uK[KN], uK2[KN]; uniform vec3 uRim; uniform float uPxM;
${CRUMB}in vec3 vW, vN; in vec2 vP; flat in vec4 vB; flat in vec2 vR; out vec4 outColor;
float field(vec2 q){ vec2 u = (vec2(mod(vB.y, 4.0), floor(vB.y / 4.0)) + clamp(q * 0.5 + 0.5, 0.01, 0.99)) / 4.0; return texture(tAtlas, u).r; }
// depth of a print or shot hole at q: -1 = pressed down, above 0 = rim pushed up round it. cr = how clear the tread still is
float press(vec2 q, float cr){ float d = field(q), fl = smoothstep(0.62, 0.84, d), s = fract(q.x * 6.5 + abs(q.y) * 1.7 + 0.2), bar = smoothstep(0.18, 0.34, s) * (1.0 - smoothstep(0.62, 0.78, s));
  return 0.17 * smoothstep(0.02, 0.30, d) * (1.0 - smoothstep(0.36, 0.52, d)) - smoothstep(0.38, 0.76, d) + fl * bar * cr * 0.22; }
void main(){
  if (texture(tDyn, vW.xz * uMap.zw).r < 0.5) discard; int k = int(vB.x + 0.5); vec4 K = uK[k], R = uK2[k]; float d = field(vP), a;
  vec4 nz = texture(uNoise, vW.xz * 0.9 + vB.w);
  vec4 t1 = vec4(0.5); vec2 cs = vec2(0.0); float px = 1.0 / uPxM; if (R.w > 0.5) t1 = crumb(vW.xz, px, cs);
  if (R.w > 0.5) { float w = mix(0.10, 0.55, smoothstep(0.012, 0.045, px)); vec2 p = vW.xz; float n = (nz.r + texture(uNoise, vec2(0.83 * p.x + 0.56 * p.y, 0.83 * p.y - 0.56 * p.x) * 0.31 + vB.w * 1.7).r) * 0.75 + texture(uNoise, vec2(0.34 * p.x - 0.94 * p.y, 0.94 * p.x + 0.34 * p.y) * 0.57 + vB.w).b * 0.5 - 1.0; // three grids turned against each other: one alone showed as rows and columns round a big hole
    a = smoothstep(-w, w, (d - 0.56) * 2.6 + max(vB.z - 1.0, 0.0) * smoothstep(0.42, 0.90, d) + n + (t1.a - 0.5) * mix(4.6, 3.0, w)) * smoothstep(0.02, 0.10, d); } // earth. opacity above 1: thrown so thick that it covers the ground
  else if (R.y > 0.5) { // soot: dense in the middle, streaks and specks towards the rim. Three scales turned against each other: one alone showed its tile as a grid
    vec2 w = vW.xz; float n = texture(uNoise, vec2(0.83 * w.x + 0.56 * w.y, 0.83 * w.y - 0.56 * w.x) * 0.127 + vB.w).g * 0.44 + texture(uNoise, vec2(0.34 * w.x - 0.94 * w.y, 0.94 * w.x + 0.34 * w.y) * 0.373 + vB.w * 1.7).r * 0.32 + texture(uNoise, vec2(0.71 * w.x + 0.70 * w.y, 0.71 * w.y - 0.70 * w.x) * 1.19 + vB.w).b * 0.24;
    a = smoothstep(0.03, 0.92, d * (0.30 + 1.40 * n)); }
  else { d += (nz.r - 0.5) * 0.10 * step(0.02, R.x); float w = max(fwidth(d), 0.004); a = smoothstep(0.5 - w, 0.5 + w, d); }
  a *= min(vB.z, 1.0) * K.a; if (a < 0.004 && R.x >= 0.0) discard;
  vec3 N = vN, alb = K.rgb; float ao = 1.0;
  vec2 dR = normalize(vR);
  if (R.x < 0.0) { // pressed into snow or sand: walls, low rim and tread come from a real height, so the sun models them
    float hs = length(vR), e = max(0.010, px / hs * 0.7), d0 = field(vP), cr = (vB.y > 8.5 && vB.y < 9.5 ? 1.0 : 0.0) * smoothstep(0.30, 0.80, fract(vB.w * 7.31) + nz.b * 0.3) * (1.0 - smoothstep(0.005, 0.011, px)), wob = 0.75 + 0.5 * nz.g;
    vec4 nf = texture(uNoise, vW.xz * 3.3); vec2 q = vP + (nz.rb - 0.5) * 0.10 + (nf.rg - 0.5) * 0.11, g = (vec2(press(q + vec2(e, 0.0), cr), press(q + vec2(0.0, e), cr)) - vec2(press(q - vec2(e, 0.0), cr), press(q - vec2(0.0, e), cr))) / (2.0 * e * hs) * -R.x * wob; g /= max(1.0, length(g) / 1.1);
    vec2 gw = vec2(dR.x * g.x - dR.y * g.y, dR.y * g.x + dR.x * g.y); N = normalize(N - vec3(gw.x, 0.0, gw.y)); float dn = smoothstep(0.40, 0.72, field(q)), far = smoothstep(0.006, 0.022, px); alb = mix(uRim, mix(mix(uRim, K.rgb, 0.66), K.rgb, far), dn) * (0.88 + 0.24 * nf.b); ao = 1.0 - 0.42 * dn; a = max(a, 0.0);
    a = max(dn, smoothstep(0.08, 0.34, d0) * (0.05 + 0.40 * nf.r * nz.g) * (1.0 - far)) * vB.z * K.a; if (a < 0.004) discard; }
  else if (R.x > 0.0) { float e = 0.012; vec2 g = vec2(field(vP + vec2(e, 0.0)), field(vP + vec2(0.0, e))) - vec2(field(vP - vec2(e, 0.0)), field(vP - vec2(0.0, e))); g *= 1.0 - smoothstep(0.56, 0.86, d); vec2 gw = vec2(dR.x * g.x - dR.y * g.y, dR.y * g.x + dR.x * g.y); N = normalize(N - vec3(gw.x, 0.0, gw.y) * R.x * 48.0); }
  if (R.w > 0.5) { alb = t1.rgb * K.rgb / uK[SPL].rgb * mix(0.86, 1.10, nz.g); N = normalize(vN - vec3(cs.x, 0.0, cs.y)); ao *= clamp(0.62 + 0.62 * t1.a, 0.0, 1.0); }
  vec3 V = uPersp > 0.5 ? normalize(uCamPos - vW) : uViewDir;
  vec3 c = shade(alb, N, V, vW, R.z, 0.0, ao, shadowAt(vW, vN), 0.0); outColor = vec4(c * a, a);
}`;
// tracks: strips between two rolling positions
const TVERT = HEAD + /* glsl */`
in vec4 aA, aB, aC; // x, z, side vector (both ends) | half width, kind, opacity, distance rolled
out vec3 vW, vN; out vec2 vP; flat out vec4 vC; flat out vec2 vS;
void main(){ float u = position.x, v = position.z; vec2 p = mix(aA.xy, aB.xy, u), s = mix(aA.zw, aB.zw, u); p += s * v * aC.x; vP = vec2(aC.w + u * length(aB.xy - aA.xy), v); vC = aC; vS = s; vN = groundN(p); vW = vec3(p.x, groundY(p), p.y); gl_Position = projectionMatrix * viewMatrix * vec4(vW + uViewDir * lift(p), 1.0); }`;
const TFRAG = /* glsl */`
uniform sampler2D tDyn; uniform vec4 uT[3]; uniform float uPxM; in vec3 vW, vN; in vec2 vP; flat in vec4 vC; flat in vec2 vS; out vec4 outColor;
${CRUMB}
// height across the track: pressed groove with a raised rim on both sides
float prof(float v){ float g = 1.0 - smoothstep(0.16, 0.46, abs(v)), r = smoothstep(0.34, 0.52, abs(v)) * (1.0 - smoothstep(0.56, 0.98, abs(v))); return r * uT[0].w - g; }
// what the links or the tyre leave standing in the groove: 1 = ridge, 0 = pressed flat
float tread(float x, float v){ float y = clamp(v / 0.40, -1.0, 1.0), b; if (vC.y < 0.5) { b = 1.0 - smoothstep(0.10, 0.24, abs(fract(x / 0.17) - 0.5)); float c = 1.0 - smoothstep(0.05, 0.13, abs(y)); return max(b, c * 0.8) ; } b = 1.0 - smoothstep(0.12, 0.27, abs(fract(x / 0.13 + abs(y) * 1.15) - 0.5)); return max(b * smoothstep(0.06, 0.16, abs(y)), 0.0); }
void main(){
  if (texture(tDyn, vW.xz * uMap.zw).r < 0.5) discard; vec4 nz = texture(uNoise, vW.xz * 0.37), n2 = texture(uNoise, vW.xz * 1.7), t1; vec2 cs; float px = 1.0 / uPxM; t1 = crumb(vW.xz, px, cs); float rag = (t1.a - 0.5) * 1.3, v = vP.y + (nz.r - 0.5) * 0.12 + (n2.g - 0.5) * 0.07 + (texture(uNoise, vW.xz * 0.13).b - 0.5) * 0.16 + rag * 0.16 * sign(vP.y), e = 0.06, g = 1.0 - smoothstep(0.32, 0.42, abs(v)), rim = (1.0 - g) * (1.0 - smoothstep(0.50, 0.98, abs(v) - rag * 0.3));
  float slope = (prof(v + e) - prof(v - e)) / (2.0 * e * vC.x) * uT[1].w, fine = smoothstep(16.0, 48.0, uPxM), X = vP.x + (n2.r - 0.5) * 0.030 + rag * 0.03, keep = smoothstep(0.42, 0.80, nz.g * 0.7 + n2.b * 0.35 + rag * 0.25) * fine * g; // the print is clear in places and blurred in others
  float tr = tread(X, v), along = (tread(X + 0.012, v) - tread(X - 0.012, v)) / 0.024 * uT[2].w * keep; vec2 dirX = normalize(vec2(vS.y, -vS.x)), sl = vS * slope - dirX * along + cs * mix(0.35, 0.7, g);
  float torn = smoothstep(0.46, 0.60, nz.b * 0.5 + 0.175 + rag * 0.35 + n2.g * 0.25 - 0.02) * uT[2].z; vec3 earth = t1.rgb, press = mix(uT[0].rgb * (1.0 + 0.5 * rag), earth, torn);
  vec3 N = normalize(vN - vec3(sl.x, 0.0, sl.y)), alb = mix(uT[1].rgb * (1.0 + 0.3 * rag), press, g) * (0.78 + 0.44 * nz.b) * mix(1.0, 0.88 + 0.20 * tr, keep);
  float a = max(g * mix(uT[2].x, min(1.0, uT[2].x * 1.25), torn), rim * uT[2].y) * vC.z * smoothstep(0.05, 0.45, n2.r * 0.4 + nz.g * 0.5 + g * 0.3 + rag * 0.5) * mix(1.0, 0.45 + 0.70 * smoothstep(0.30, 0.62, texture(uNoise, vW.xz * 0.09 + 0.4).g * 0.75 + n2.r * 0.25), g); a = min(a, 1.0); if (a < 0.004) discard;
  vec3 V = uPersp > 0.5 ? normalize(uCamPos - vW) : uViewDir; outColor = vec4(shade(alb, N, V, vW, 0.9, 0.0, 1.0 - 0.25 * g, shadowAt(vW, vN), 0.0) * a, a);
}`;

class Ring { // instanced quads in a ring buffer: the oldest mark makes room for the newest
  constructor(geo, mat, cap, names, order) {
    const g = this.g = new THREE.InstancedBufferGeometry(); g.index = geo.index; g.attributes.position = geo.attributes.position; this.cap = cap; this.n = 0; this.at = 0; this.lo = cap; this.hi = -1; this.attr = names.map(n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; });
    this.sent = true; this.lo0 = cap; this.hi0 = -1; this.attr[0].onUpload(() => { this.sent = true; });
    g.instanceCount = 0; this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = order; this.mesh.visible = false;
  }
  put(i, ...v) { v.forEach((q, k) => this.attr[k].array.set(q, i * 4)); if (i < this.lo) this.lo = i; if (i > this.hi) this.hi = i; if (i >= this.n) { this.n = i + 1; this.g.instanceCount = this.n; } this.mesh.visible = true; }
  add(...v) { const i = this.at; this.at = (i + 1) % this.cap; this.put(i, ...v); return i; }
  // A range waits until the graphics card really has it: marks made while the picture is not drawn (paper map open, prints hidden from afar) were lost before.
  flush() { if (this.hi < 0) return; if (!this.sent) { this.lo = Math.min(this.lo, this.lo0); this.hi = Math.max(this.hi, this.hi0); } this.sent = false; this.lo0 = this.lo; this.hi0 = this.hi; for (const a of this.attr) { a.clearUpdateRanges(); a.addUpdateRange(this.lo * 4, (this.hi - this.lo + 1) * 4); a.needsUpdate = true; } this.lo = this.cap; this.hi = -1; }
  clear() { this.n = this.at = 0; this.g.instanceCount = 0; this.mesh.visible = false; this.lo = this.cap; this.hi = -1; }
}

export class Marks {
  constructor(gfx, map, terrain, { decals = 2400, prints = 26000, tracks = 16000 } = {}) {
    this.g = gfx; this.map = map; const t = this.theme = map.theme, U = { tHeight: terrain.uniforms.tHeight, tDyn: terrain.uniforms.tDyn, uCells: { value: new THREE.Vector2(map.C, map.C) }, uPxM: gfx.U.uPxM }, day = t, A = h => new THREE.Vector3(...albedoFor(h, day));
    const K = [], K2 = []; for (const n of NAMES) { const k = KINDS[n], c = A(k.col(t)); K.push(new THREE.Vector4(c.x, c.y, c.z, k.a)); K2.push(new THREE.Vector4(k.relief || 0, k.soft || 0, k.gloss || .95, k.soil || 0)); }
    const st = terrain.uniforms.uRt.value[4], cl = terrain.uniforms.uLt.value[G.soil], CRU = { uCrT: { value: new THREE.Vector4(st.x * cl.x, st.y * cl.y, st.z * cl.z, gfx.U.uRg.value[G.soil] || 1) }, uCrL: { value: G.soil } }, opt = { transparent: true, premultipliedAlpha: true, depthWrite: false, blending: THREE.CustomBlending }, over = m => { m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; return m; };
    const mat = over(gfx.custom({ vertex: VERT, fragment: FRAG, defines: { KN: NAMES.length, SPL: ID.splash }, uniforms: { ...U, tAtlas: { value: atlas() }, uRim: { value: A({ winter: '#f0ebe9', desert: '#dcb68a' }[t] || '#8d8048') }, uK: { value: K }, uK2: { value: K2 }, ...CRU }, ...opt }));
    const plane = n => { const g = new THREE.PlaneGeometry(2, 2, n, n).rotateX(-Math.PI / 2); return g; }, big = plane(6), small = plane(1), strip = new THREE.BufferGeometry(); strip.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -1, 0, 0, 1, 1, 0, -1, 1, 0, 1], 3)); strip.setIndex([0, 1, 2, 2, 1, 3]);
    // colours of a track: pressed groove, rim, how strong each is; w = height of the rim, depth
    const TR = { winter: ['#7f7b81', '#f4efed', .92, .88, .62, .095], desert: ['#c39a6e', '#e2c096', .75, .7, .5, .05] }[t] || ['#6d6246', '#8d8048', .74, .10, .2, .03], a0 = A(TR[0]), a1 = A(TR[1]);
    const tm = over(gfx.custom({ vertex: TVERT, fragment: TFRAG, uniforms: { ...U, ...CRU, uT: { value: [new THREE.Vector4(a0.x, a0.y, a0.z, TR[4]), new THREE.Vector4(a1.x, a1.y, a1.z, TR[5]), new THREE.Vector4(TR[2], TR[3], { winter: .35, desert: .5 }[t] ?? 1, { winter: .008, desert: .010 }[t] ?? .014)] } }, ...opt })); tm.side = THREE.DoubleSide;
    this.tracks = new Ring(strip, tm, tracks, ['aA', 'aB', 'aC'], -9); this.prints = new Ring(small, mat, prints, ['aA', 'aB'], -8); this.decals = new Ring(big, mat, decals, ['aA', 'aB'], -7); this.holes = new Ring(big, mat, 920, ['aA', 'aB'], -10); this.rings = [this.holes, this.tracks, this.prints, this.decals]; this.group = new THREE.Group(); for (const r of this.rings) this.group.add(r.mesh); gfx.scene.add(this.group); this.wheel = new Map(); this.seed = 1; this.hits = -1; this.hasPrints = t === 'winter' || t === 'desert';
  }
  rnd() { this.seed = (this.seed * 1664525 + 1013904223) >>> 0; return this.seed / 4294967296; }
  // size = width of the mark in metres
  add(kind, x, z, size = 1, dir = this.rnd() * 6.283, o = {}) { const al = ALIAS[kind]; let k = kind, s = size / 2; if (al) { k = al[0]; s = size * al[1]; } const d = KINDS[k]; if (!d) return -1; return this.decals.add([x, z, s, dir], [ID[k], d.cells[Math.floor(this.rnd() * d.cells.length)], o.a ?? 1, this.rnd()]); }
  // one boot print; call once per step
  foot(x, z, dir, left, a = 1) { if (!this.hasPrints) return; const s = left ? .10 : -.10; this.prints.add([x - Math.sin(dir) * s, z + Math.cos(dir) * s, .235, dir + (left ? .12 : -.12)], [ID.boot, 9, a * (.75 + .25 * this.rnd()), this.rnd()]); }
  // Vehicle rolls: id of the vehicle, position, direction, gauge = distance between the track centres, w = track width, tracked or wheels. Adds a piece every 0.7 m.
  roll(id, x, z, dir, gauge, w, tracked = true, a = 1) {
    let r = this.wheel.get(id); if (!r) this.wheel.set(id, r = { x, z, dir, s: 0 }); const dx = x - r.x, dz = z - r.z, l = Math.hypot(dx, dz); if (l > 6) { r.x = x; r.z = z; r.dir = dir; return; } let turn = Math.abs(((dir - r.dir + 9.42478) % 6.28318) - 3.14159); if (l < .7 && !(l > .15 && turn > .12)) return;
    const n0 = [-Math.sin(r.dir), Math.cos(r.dir)], n1 = [-Math.sin(dir), Math.cos(dir)], hw = w * .5 / .37; for (const q of [-1, 1]) { const o = q * gauge / 2; this.tracks.add([r.x + n0[0] * o, r.z + n0[1] * o, n0[0], n0[1]], [x + n1[0] * o, z + n1[1] * o, n1[0], n1[1]], [hw, tracked ? 0 : 1, a, r.s]); } r.s += l; r.x = x; r.z = z; r.dir = dir;
  }
  gone(id) { this.wheel.delete(id); }
  // splash of mud around every shell hole of the simulation
  craters(list) { let h = list.length; for (const c of list) h += c[3] * 7 + c[2]; if (h === this.hits) return; this.hits = h; this.holes.clear(); list.forEach((c, i) => { const q = Math.abs(Math.sin(c[0] * 12.9898 + c[1] * 78.233) * 43758.5453) % 1; const W = this.theme === 'winter'; this.holes.put(i, [c[0], c[1], c[2] * (W ? (c[2] > 2.5 ? 3.4 : 4.1) : 3.1), q * 6.283], [ID.splash, Math.floor(q * 97) % 4, W ? 1.55 : 1, q]); }); } // on snow the earth lies wide and thick
  update() { for (const r of this.rings) r.flush(); const p = this.g.U.uPxM.value; this.prints.mesh.visible = this.prints.n > 0 && p > 4.5; }
  clear() { for (const r of this.rings) r.clear(); this.wheel.clear(); this.hits = -1; }
  dispose() { this.g.scene.remove(this.group); for (const r of this.rings) { r.g.dispose(); r.mesh.material.dispose(); } }
}
