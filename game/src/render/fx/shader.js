// GLSL of the effect particles. One instanced quad draws everything: baked smoke and fire (kind 0), small sprites (1), smoke ribbons (2), streaks (3).
// Output is premultiplied, so glowing and covering particles can be sorted together.
//
// Instance data   billboards (0, 1)                         ribbon (2)                     streak (3)
//   iA            anchor xyz, -                             start xyz, half width          head xyz, half width
//   iB            rotation, frame or sprite cell, alpha,    start angle, u, alpha, code    -, sprite cell, alpha, code
//                 code = kind + 4 mirror + 8 standing + 16 set + 0.05 .. 0.4: seed of its own shape (0: none)
//   iC            colour rgb, heat                          colour rgb, heat               colour rgb, heat
//   iD            light from flashes / own glow rgb (all kinds), scale of the baked light (0), length of 32 puffs of a rocket's trail (2)
//   iE            picture centre x, y, half width, aspect   end xyz, half width            tail xyz, -
//   iF            wear, bias to the camera, softness, glow  end angle, u, alpha, row       -, bias, softness, glow
//                 (kind 0: how much it has turned to haze)
// A column of earth gives way to the wind: rotation = how far its top leans (m, it cannot turn), wear + 1000 x how far it has opened (0..1, in steps of 1/500)
import { COMMON } from '../shaders.js';
import { HIDDEN, SUNNY } from './cloud.js';
export const MAXSET = 12;
// Colour of burning gas by its heat, 0 cold .. 1 white hot. The film curve in post.js pulls whatever is bright towards white, and the darker the hour the longer the picture is exposed: so the fire is measured for the finished picture. It keeps its dark red, orange and amber in the snow at noon, at dusk and by moonlight, and only its hottest heart is white.
// Up to a heat of .6 it stays below post.js bloomFrom: a ball that fills the picture would otherwise lay a pale veil over its own dark folds
// In the evening the eye is used to the dark, and against the dark land everything bright would turn into pale peach: there the fire stays orange for longer, its yellow is deeper, and what it lights glows like embers (uEve: 0 by day, nothing changes there)
const EVE = /* glsl */`
uniform float uEve;
#define EMBER mix(vec3(1.0), vec3(0.80, 0.56, 0.36), uEve)
`;
export const FIRE = EVE + /* glsl */`
vec3 fire(float t){
  if (uHeat > 0.5) return vec3(7.1 * pow(max(t - 0.09, 0.0), 1.55), 0.0, 0.0); // the thermal picture asks how strong it is, not for its colour
  float up = clamp((t - 0.40) / 0.60, 0.0, 1.0); t -= uEve * 0.60 * (up - pow(up, 1.55)); vec3 c = mix(vec3(0.0), vec3(0.20, 0.022, 0.006), clamp((t - 0.09) / 0.10, 0.0, 1.0)); c = mix(c, vec3(0.62, 0.062, 0.005), clamp((t - 0.19) / 0.11, 0.0, 1.0)); c = mix(c, vec3(1.36, 0.177, 0.008), clamp((t - 0.30) / 0.14, 0.0, 1.0));
  c = mix(c, vec3(2.25, 0.44, 0.036), clamp((t - 0.44) / 0.15, 0.0, 1.0)); c = mix(c, vec3(3.4, 1.13, 0.16), clamp((t - 0.59) / 0.16, 0.0, 1.0)); c = mix(c, vec3(4.4, 1.86, 0.30), clamp((t - 0.75) / 0.09, 0.0, 1.0)); c = mix(c, vec3(5.6, 3.06, 0.64), clamp((t - 0.84) / 0.08, 0.0, 1.0));
  c *= mix(vec3(1.0), vec3(1.0, 0.92, 0.65), uEve * (1.0 - smoothstep(0.86, 1.0, t))); return (c + vec3(12.0, 13.0, 12.0) * max(t - 0.92, 0.0)) * 0.84 / max(uExposure, 0.3);
}
`;

const HEAD = /* glsl */`
in vec4 iA, iB, iC, iD, iE, iF;
uniform vec4 uSet[${MAXSET * 2}];   // atlas corner u, v, cell size u, v / page + 0.4 x how earthy its grain is, columns, motion scale, frames (negative: does not loop)
uniform vec3 uTile;                 // sprite columns, rows, trail rows
#define OPEN 0.6 // a column that gives way becomes so much wider at its top
int code, kind, set_; bool mirror, standing;
float worn, open_; // open_: how far a column has opened
void unpack(){ code = int(iB.w + 0.5); kind = code & 3; mirror = (code & 4) > 0; standing = (code & 8) > 0; set_ = code >> 4; float v = floor(iF.x * 0.5); open_ = kind == 0 ? v / 500.0 : 0.0; worn = kind == 0 ? iF.x - v * 2.0 : iF.x; }
void frames(float f, out vec4 A, out vec4 B){ // A: cell corner of frame i and i+1, B: cell size, page, blend
  vec4 s = uSet[set_ * 2], q = uSet[set_ * 2 + 1]; float n = abs(q.w), i, j, k; if (q.w > 0.0) { f = mod(f, n); i = floor(f); j = mod(i + 1.0, n); } else { f = clamp(f, 0.0, n - 1.0); i = floor(f); j = min(i + 1.0, n - 1.0); }
  k = f - i; A = vec4(s.xy + vec2(mod(i, q.y), floor(i / q.y)) * s.zw, s.xy + vec2(mod(j, q.y), floor(j / q.y)) * s.zw); B = vec4(s.zw, q.x, k); }
`;

export const VERT = COMMON + HEAD + EVE + SUNNY + HIDDEN + /* glsl */`
uniform highp sampler2DShadow uShadow; uniform sampler2D uSmokeSh; uniform int uFxN; uniform vec4 uFxP[8]; uniform vec3 uFxC[8]; uniform vec2 uFxQ[8], uPx; // Q: share and 1 / reach^2 on smoke
flat out vec4 vLp, vLc;              // strongest flash near baked smoke: its place in the picture (m), depth^2, 1 / reach^2 / colour; half height
out vec4 vQ;                         // picture position, distance from the camera (m), position along a ribbon
flat out vec4 vA, vB, vTint, vGlow, vM, vN; out vec4 vSun, vUp; out vec3 vSunC, vSkyC; /* not flat: both ends of a piece of ribbon have their own light */ flat out vec3 vX; out vec2 vHid; // vHid: how much gets past the smoke banks, opacity along a ribbon (not flat: each triangle would show as a pane of glass). vX: scale of the baked light, how far a column has opened (0..1), how far its top leans (m). vN: centre of the picture and its half width (m), clock of the fine grain. vUp: up in the frame of the picture, pixels per metre, strength of the fine grain
float shadowV(vec3 wp){ vec3 p = (uShadowM * vec4(wp, 1.0)).xyz; if (p.x <= 0.0 || p.y <= 0.0 || p.x >= 1.0 || p.y >= 1.0 || p.z >= 1.0) return 1.0; float z = p.z - uShadowP.y * 2.0; vec2 t = vec2(uShadowP.x * 4.0, 0.0); return (texture(uShadow, vec3(p.xy, z)) + texture(uShadow, vec3(p.xy + t.xy, z)) + texture(uShadow, vec3(p.xy - t.xy, z)) + texture(uShadow, vec3(p.xy + t.yx, z))) * 0.25; }
float smokeV(vec3 wp){ vec3 p = (uShadowM * vec4(wp, 1.0)).xyz; vec4 q = textureLod(uSmokeSh, p.xy, 0.0); if (q.r < 0.004) return 1.0; return exp(-0.30 * q.r * clamp(((p.z * 1999.0 - 999.0) / 256.0 - q.a) / max(2.0 * (q.g / q.r - q.a), 0.002), 0.0, 1.0)); }
float cloudV(vec3 wp){ vec2 q = (wp.xz - uSunDir.xz * (wp.y / max(uSunDir.y, 0.2))) * 0.0019 + uWind * uTime * 0.0021; float n = textureLod(uNoise, q, 1.0).r * 0.65 + textureLod(uNoise, q * 2.7 + 0.31, 1.0).g * 0.35; return 1.0 - uCloud * smoothstep(0.47, 0.66, n); }
void main(){
  unpack(); vec3 R = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), U = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), D = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
  vec2 c = position.xy; vec3 w, mid; float bias = iF.y, cr = 1.0, sr = 0.0, mx = mirror ? -1.0 : 1.0; vec2 q = c * 0.5 + 0.5; vA = vec4(0.0); vB = vec4(0.0); vM = vec4(0.0, iF.z, float(kind), iF.w); vX = vec3(0.0); float along = 0.0;
  if (kind < 2) {
    float lean = standing ? iB.x * mx : 0.0, own = kind == 0 ? fract(iB.w) : 0.0, W = iE.z * (own > 0.0 ? 1.2 : 1.0); if (own > 0.0) { q = c * 0.6 + 0.5; vM.z += own; } if (standing) { cr = 1.0; sr = 0.0; } else { cr = cos(iB.x); sr = sin(iB.x); } vec2 o = iE.xy + vec2(c.x, c.y * iE.w) * W, m = iE.xy; vX.yz = vec2(open_, lean); if (open_ > 0.0) { float g = 1.0 + OPEN * open_; o.x = c.x < 0.0 ? min((iE.x - W) * g, iE.x - W) + min(lean, 0.0) : max((iE.x + W) * g, iE.x + W) + max(lean, 0.0); q.x = (o.x - iE.x) / iE.z * 0.5 + 0.5; m.x += lean * 0.3; } o.x *= mx; m.x *= mx; o = vec2(cr * o.x - sr * o.y, sr * o.x + cr * o.y); m = vec2(cr * m.x - sr * m.y, sr * m.x + cr * m.y);
    w = iA.xyz + R * o.x + U * o.y; mid = iA.xyz + R * m.x + U * m.y;
    // things that stand on the ground lean with the picture plane: keep their foot in front of the ground and their top above it
    if (standing) { float tp = clamp(D.y / sqrt(max(1.0 - D.y * D.y, 1e-3)), 0.2, 2.5); bias += o.y > 0.0 ? o.y * tp : uPersp > 0.5 ? min(-o.y / tp, 0.15 * distance(uCamPos, w)) : -o.y / tp; }
    vN = vec4(iE.xyz, 0.0); if (kind == 0) { frames(iB.y, vA, vB); vM.x = uSet[set_ * 2 + 1].z; along = iE.w; vN.w = iB.y * 0.4; }
    else { float k = floor(iB.y + 0.5); if (k > 99.5) { vA = vec4(k, iF.x, lean / iE.z, iE.w); along = iE.w; } else { vA.xy = vec2(mod(k, uTile.x), floor(k / uTile.x)) / uTile.xy; vB.xy = 1.0 / uTile.xy; } }
  } else if (kind == 2) {
    float t = q.x, an = mix(iB.x, iF.x, t); vec3 a = mix(iA.xyz, iE.xyz, t); cr = cos(an); sr = sin(an); w = a + (R * -sr + U * cr) * c.y * mix(iA.w, iE.w, t); mid = a; along = mix(iB.y, iF.y, t); bias = 0.35 * iA.w + 0.1; vM.y = 0.4 + iA.w; vM.w = mix(iB.z, iF.z, t); vA.x = iF.w; vec3 e = iA.xyz - iE.xyz; vN = vec4(iB.y, length(vec2(dot(e, R), dot(e, U))) / max(abs(iF.y - iB.y), 1e-3), iA.w, iE.w);
  } else {
    vec2 a = vec2(dot(iA.xyz - iE.xyz, R), dot(iA.xyz - iE.xyz, U)); float l = length(a); a = l > 1e-4 ? a / l : vec2(1.0, 0.0); vec2 b = vec2(-a.y, a.x); float ext = max(iA.w * 1.2 - l * 0.5, 0.0) + iA.w * 0.16; w = mix(iE.xyz, iA.xyz, q.x) + (R * a.x + U * a.y) * c.x * ext + (R * b.x + U * b.y) * c.y * iA.w; mid = w; float k = floor(iB.y + 0.5); vA.xy = vec2(mod(k, uTile.x), floor(k / uTile.x)) / uTile.xy; vB.xy = 1.0 / uTile.xy;
  }
  // flashes: the strongest one is worked out for every point of the smoke (a flash inside a cloud lights its heart, not all of it), the others for its middle
  vLp = vec4(0.0); vLc = vec4(0.0); vec3 more = vec3(0.0), top = vec3(0.0);
  if (kind == 0) { float best = 0.0, hw = iE.z, hh = iE.z * iE.w; for (int i = 0; i < uFxN; i++) { vec3 d = uFxP[i].xyz - mid, C = uFxC[i] * EMBER * uFxQ[i].x; float X = dot(d, R), Y = dot(d, U), Z = dot(d, D), iw = uFxQ[i].y; vec2 l = vec2((cr * X + sr * Y) * mx, -sr * X + cr * Y), e = max(abs(l) - vec2(hw, hh), 0.0); float z2 = max(Z * Z * 0.5, 0.012 * hw * hw), a = 1.0 - (dot(e, e) + z2) * iw, m = 1.0 - dot(d, d) * iw; if (a <= 0.0) continue; float s = max(C.r, max(C.g, C.b)) * a * a; vec3 mean = m > 0.0 ? C * m * m / (13.0 - 12.0 * m) : vec3(0.0);
      if (s > best) { more += top; best = s; top = mean; vLp = vec4(l, uPersp > 0.5 && Z < 0.0 ? -z2 : z2, iw); /* below 0: the light stands behind the smoke */ vLc = vec4(C, hh); } else more += mean; } }
  else if (kind == 2) for (int i = 0; i < uFxN; i++) { vec3 d = uFxP[i].xyz - mid; float m = 1.0 - dot(d, d) * uFxQ[i].y; if (m > 0.0) more += uFxC[i] * EMBER * uFxQ[i].x * 0.3 * m * m / (13.0 - 12.0 * m); } // at both ends of a piece of ribbon: one light for the whole piece would show as a bar
  vec3 near = uPersp > 0.5 ? normalize(uCamPos - w) : D; vHid = vec2(uHpN > 0 ? hidden(w, near) : 1.0, kind == 2 ? mix(iB.z, iF.z, q.x) : 1.0); vec4 v0 = viewMatrix * vec4(w, 1.0), v1 = viewMatrix * vec4(w + near * bias, 1.0); gl_Position = projectionMatrix * v0; vec4 p1 = projectionMatrix * v1; gl_Position.z = p1.z / p1.w * gl_Position.w;
  vQ = vec4(q, -v1.z, along); vTint = iC; vGlow = vec4(iD.rgb + (kind == 2 ? vec3(0.0) : more), kind == 2 ? 1.0 : iB.z); if (kind == 0) vM.w = worn; vX.x = iD.w;
  // sun direction and "up" in the frame of the picture
  vec3 L = vec3(dot(uSunDir, R), dot(uSunDir, U), dot(uSunDir, D)); vec2 l = vec2(cr * L.x + sr * L.y, -sr * L.x + cr * L.y), up = vec2(sr, cr); l.x *= mx; up.x *= mx; vSun = vec4(l, L.z, iF.w);
  vUp = vec4(up, projectionMatrix[1][1] * 0.5 / (uPx.y * gl_Position.w), 1.0); if (kind == 0) { float n = -uSet[set_ * 2 + 1].w - 1.0; if (n > 0.0) vUp.w = 1.0 - 0.8 * smoothstep(0.48, 0.82, iB.y / n); } // old clouds are fine dust
  float sh = kind == 3 ? 1.0 : (shadowV(mid + uSunDir * iA.w) * 0.5 + shadowV(mid + vec3(0.0, 1.2, 0.0)) * 0.5) * cloudV(mid), lum = dot(vTint.rgb, vec3(0.30, 0.59, 0.11)), sm = kind == 3 ? 1.0 : mix(smokeV(mid + uSunDir * iA.w * 0.6), 1.0, kind == 0 ? 0.3 * smoothstep(0.30, 0.75, lum) + 0.5 * (1.0 - smoothstep(0.05, 0.14, lum)) : 0.0); /* black smoke in the shadow of its own column would be one flat hole: half of the sun stays */ float s0 = sm; if (kind == 0) sm = mix(1.0, sm, 0.72); vSunC = mix(uSunCol, sunny(), smoothstep(0.03, 0.14, dot(vTint.rgb, vec3(0.30, 0.59, 0.11)))) * (kind == 0 ? mix(sm, s0 * sqrt(s0), smoothstep(0.2, 0.7, -vSun.z)) : 0.5 * sm) * sh; /* against the light only the last cloud before the sun has shining rims, not the one that stands in front of it */ /* black smoke cannot glow: it needs the whole evening sun to show its folds */ vSkyC = skylight() * (0.7 + 0.3 * sm); { float cold = uSnow * smoothstep(0.30, 0.55, lum), eve = dusk(); vSunC = mix(vSunC, dot(vSunC, vec3(0.30, 0.59, 0.11)) * vec3(1.07, 1.0, 0.93), 0.75 * cold * (1.0 - eve)); vSkyC *= mix(vec3(1.0), mix(vec3(0.66, 0.82, 1.0), vec3(1.25, 1.22, 1.20), eve), cold); } /* white smoke over snow is seen by its shade: darker and bluer there, the lit side pure white. The evening has its own colours */ if (kind == 2) vSkyC += more * 0.35 / max(vTint.rgb, vec3(0.06)); /* goes over smoothly from piece to piece, the glow does not */ if (kind == 0) vSkyC *= 1.0 + 1.4 * dusk() * (1.0 - smoothstep(0.30, 0.75, dot(vTint.rgb, vec3(0.30, 0.59, 0.11)))); /* earth and soot: enough to see their folds in the evening */ if (kind == 0) vSkyC *= 1.0 + 2.1 * (1.0 - sh * sm) * (1.0 - smoothstep(0.30, 0.75, dot(vTint.rgb, vec3(0.30, 0.59, 0.11)))); // a cloud that stands in the shadow of a house as a whole is grey, not black
}`;

const TEX = /* glsl */`
uniform sampler2DArray uFa, uFb, uFm; uniform sampler2D uSpr, uTrl, uGrit; const float PACE[8] = float[8](1.0, 0.85, 0.6, 0.45, 1.0, 0.62, 0.4, 0.28);
flat in vec4 vA, vB, vM;
vec2 inCell(vec2 corner, vec2 q){ q = clamp(q, 0.003, 0.997); return corner + vec2(q.x, 1.0 - q.y) * vB.xy; }
// Catmull-Rom in five taps (the four corners weigh next to nothing): pictures drawn larger than their own pixels stay crisp and show no diamonds. sz: texels of the page, lo, hi: the cell, nothing is read outside
#define CUBIC(NAME, SAMPLER, P, UV) vec4 NAME(SAMPLER T, P uv, vec2 sz, vec2 lo, vec2 hi){ vec2 p = uv.xy * sz, q = floor(p - 0.5) + 0.5, f = p - q, w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f), w = w1 + w2, e = 0.5 / sz; lo += e; hi -= e; vec2 a = clamp((q - 1.0) / sz, lo, hi), b = clamp((q + w2 / w) / sz, lo, hi), c = clamp((q + 2.0) / sz, lo, hi); vec4 k = vec4(w.x * w0.y, w0.x * w.y, w3.x * w.y, w.x * w3.y); float m = w.x * w.y; return max((textureLod(T, UV(b.x, a.y), 0.0) * k.x + textureLod(T, UV(a.x, b.y), 0.0) * k.y + textureLod(T, UV(b.x, b.y), 0.0) * m + textureLod(T, UV(c.x, b.y), 0.0) * k.z + textureLod(T, UV(b.x, c.y), 0.0) * k.w) / (k.x + k.y + k.z + k.w + m), 0.0); }
#define UV3(X, Y) vec3(X, Y, uv.z)
#define UV2(X, Y) vec2(X, Y)
CUBIC(cubic, sampler2DArray, vec3, UV3)
CUBIC(cubic2, sampler2D, vec2, UV2)
// blurred copy (third mip level) without diamonds: cubic B-spline in four taps
#define BLUR(NAME, SAMPLER, P, UV) vec4 NAME(SAMPLER T, P uv, vec2 sz, vec2 lo, vec2 hi){ sz *= 0.25; vec2 p = uv.xy * sz - 0.5, i = floor(p), f = p - i, g = 1.0 - f, w1 = 4.0 - f * f * (6.0 - 3.0 * f), w3 = f * f * f, a = g * g * g + w1, b = 6.0 - a, e = 0.5 / sz; lo += e; hi -= e; vec2 A = clamp((i - 0.5 + w1 / a) / sz, lo, hi), B = clamp((i + 1.5 + w3 / b) / sz, lo, hi); a /= 6.0; b /= 6.0; return (textureLod(T, UV(A.x, A.y), 2.0) * a.x + textureLod(T, UV(B.x, A.y), 2.0) * b.x) * a.y + (textureLod(T, UV(A.x, B.y), 2.0) * a.x + textureLod(T, UV(B.x, B.y), 2.0) * b.x) * b.y; }
BLUR(blur, sampler2DArray, vec3, UV3)
BLUR(blur2, sampler2D, vec2, UV2)
// the same at full size: no step of a texel is left, not even in the light, whose three directions lie in the colour of a lossy picture and are only half as fine as its opacity
#define SPLINE(NAME, SAMPLER, P, UV) vec4 NAME(SAMPLER T, P uv, vec2 sz, vec2 lo, vec2 hi){ vec2 p = uv.xy * sz - 0.5, i = floor(p), f = p - i, g = 1.0 - f, w1 = 4.0 - f * f * (6.0 - 3.0 * f), w3 = f * f * f, a = g * g * g + w1, b = 6.0 - a, e = 0.5 / sz; lo += e; hi -= e; vec2 A = clamp((i - 0.5 + w1 / a) / sz, lo, hi), B = clamp((i + 1.5 + w3 / b) / sz, lo, hi); a /= 6.0; b /= 6.0; return (textureLod(T, UV(A.x, A.y), 0.0) * a.x + textureLod(T, UV(B.x, A.y), 0.0) * b.x) * a.y + (textureLod(T, UV(A.x, B.y), 0.0) * a.x + textureLod(T, UV(B.x, B.y), 0.0) * b.x) * b.y; }
SPLINE(spline, sampler2DArray, vec3, UV3)
`;

export const FRAG = COMMON + FIRE + TEX + /* glsl */`
#define OPEN 0.6
uniform float uSand; in vec4 vQ; flat in vec4 vTint, vGlow, vLp, vLc, vN; in vec4 vSun, vUp; in vec3 vSunC, vSkyC; flat in vec3 vX; in vec2 vHid; out vec4 o;
// Grain finer than any sheet can hold. xy: slope to the right and up, z: height -0.5 .. 0.5. Earth: crumbs of 2 to 6 cm and clods of 10 to 25 cm; smoke: small curls.
vec3 grit(vec2 p, float earth){
  vec4 a = texture(uGrit, p * 0.325), b = texture(uGrit, p.yx * vec2(0.127, -0.127) + 0.37); vec3 e = vec3((a.xy * 2.0 - 1.0) + 0.8 * vec2(1.0 - 2.0 * b.y, 2.0 * b.x - 1.0), (a.z - 0.5) * 0.9 + (b.z - 0.5) * 0.7); if (earth > 0.99) return e;
  vec2 q = p * 0.42; float h = texture(uGrit, q).a, x = texture(uGrit, q + vec2(0.012, 0.0)).a, y = texture(uGrit, q + vec2(0.0, 0.012)).a; return mix(vec3((h - x) * 5.0, (h - y) * 5.0, h - 0.5), e, earth);
}
// the grain moves with the smoke: two patterns, each carried along for a while and then renewed while the other one shows. v: way per picture (m), c: clock in periods of two and a half pictures
vec3 grain(vec2 p, vec2 v, float c, float earth){
  #ifdef MOTION
  float d = c + 0.5, a = fract(c), b = fract(d), k = 1.0 - abs(2.0 * a - 1.0); vec2 h = vec2(0.37, 0.71); return mix(grit(p - v * (b - 0.5) * 2.5 + h * floor(d) + 1.3, earth), grit(p - v * (a - 0.5) * 2.5 - h.yx * floor(c), earth), k) * (1.0 + 0.4 * (1.0 - abs(2.0 * k - 1.0)));
  #else
  return grit(p, earth);
  #endif
}
#ifdef SOFT
uniform sampler2D tDepth; uniform vec2 uNF;
float room(){ ivec2 p = ivec2(gl_FragCoord.xy); float d = max(max(max(texelFetch(tDepth, p + ivec2(1), 0).r, texelFetch(tDepth, p + ivec2(-1, 1), 0).r), max(texelFetch(tDepth, p + ivec2(1, -1), 0).r, texelFetch(tDepth, p - ivec2(1), 0).r)), texelFetch(tDepth, p, 0).r) /* the farthest one near by: what stands in front is cut by the depth test, which knows parts of a pixel */, z = uPersp > 0.5 ? uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)) : mix(uNF.x, uNF.y, d); return clamp((z - vQ.z) / max(vM.y, 0.01), 0.0, 1.0); }
#else
float room(){ return 1.0; }
#endif
// Smoke, earth and fire that go: eaten from the edges inwards into islands, holes and wisps. How firmly a place holds, 0 .. 1; what holds less than the threshold is gone. The pattern belongs to the picture, so it moves and grows with it
float hold(vec2 q, vec3 ua, float cell, float burn){
  vec2 p = q * vec2(2.4, 2.4 * vQ.w); float l = log2(614.0 / max(2.0 * vN.z * vUp.z, 1.0)), n = textureLod(uNoise, p, l).r * mix(0.62, 0.5, burn) + textureLod(uNoise, p.yx * 2.1 + 0.31, l + 1.1).g * mix(0.28, 0.3, burn) + textureLod(uNoise, p * 5.3 + 0.57, l + 2.4).b * mix(0.1, 0.2, burn); // ten islands across the picture, each with a rough coast
  float core = textureLod(uFa, ua, max(cell - 4.0, 0.0)).a; return 0.36 * clamp((core - 0.45) * 1.9, 0.0, 1.0) + 0.64 * clamp((n - 0.5) * 2.3 + 0.5, 0.0, 1.0);
}
// Powder smoke of a gun: how much there is at a place of its cloud, below 0 = none. c: x along the barrel, -1 at the muzzle .. 1, y across. k: seed, how far it has gone (0 .. 1), height / length, 1 = seen from the side .. 0 = from its end
vec2 round2(vec2 p, float n){ p = p * n + 0.5; vec2 i = floor(p), f = p - i; return (i + f * f * f * (f * (f * 6.0 - 15.0) + 10.0) - 0.5) / n; } // a place in a picture that is much enlarged: without corners between its points
float gas(vec2 c, vec4 k, float l, float rough){
  float u = c.x * 0.5 + 0.5, r = mix(0.24, 0.64, smoothstep(-0.05, 0.58, u)), q = max(u - 0.68, 0.0) / 0.24, e = mix(1.0 - 2.1 * dot(c, c), 1.0 - c.y * c.y / (r * r) - q * q - 0.9 * (1.0 - smoothstep(0.0, 0.22, u)), k.w); // narrow at the muzzle, a thick round head in front
  float a = pow(k.y, 0.85), L = l + 0.2 + 2.2 * k.y; vec2 p = vec2(c.x / k.z - 1.1 * a * k.w * (1.0 - c.y * c.y), c.y), w = vec2(textureLod(uNoise, round2(p * vec2(0.085, 0.13) + k.x, 64.0), 2.0).r, textureLod(uNoise, round2(p.yx * vec2(0.13, 0.085) + k.x * 1.7, 64.0), 2.0).g) - 0.5; // the core runs ahead of the rim and all of it is drawn out
  vec2 g = (p * (1.0 - 0.18 * a) + w * (0.7 + 1.75 * a)) * vec2(0.105 - 0.024 * k.y, 0.105) + vec2(k.x * 1.9 - 0.05 * k.y, k.x * 0.7 - 0.06 * k.y); float n = 0.72 * (textureLod(uGrit, L < 0.5 ? round2(g, 512.0) : g, L).a - 0.5); // round heads on round heads: the small ones are gone first, the others are torn into streaks
  if (rough > 0.0) { vec2 s = (p + w * mix(vec2(1.0, 0.8), vec2(2.4, 1.9), smoothstep(0.05, 0.4, k.y))) * vec2(mix(0.215, 0.135, a), 0.26) + vec2(k.x * 2.3 - 0.07 * k.y, k.x); n += 0.42 * (textureLod(uNoise, l < 0.5 ? round2(s, 256.0) : s, l).r - 0.5); }
  return e + n * mix(2.7, 3.1, smoothstep(0.0, 0.3, k.y)) + 1.5 * (textureLod(uNoise, vec2(p.x * 0.055 - 0.05 * a + k.x * 2.9, p.y * 0.17 + k.x), 1.0).b - 0.5) + mix(0.06, -0.40, k.y) + 0.18 * (1.0 - smoothstep(0.05, 0.8, k.y)) - 16.0 * pow(max(dot(c, c) - 0.70, 0.0), 2.0) - 4.0 * smoothstep(0.90, 1.0, max(abs(c.x), abs(c.y))); // it thins out before the frame of its picture: a frame that cuts it would show as a straight edge
}
void main(){
  float rm = room() * vHid.x, warm = -1.0; if (rm <= 0.002) discard; vec3 col, glow = vGlow.rgb;
  if (vM.z < 0.5) {
    vec4 a, b; float t = vB.w, page = floor(vB.z + 0.5), earth = (vB.z - page) * 2.5, high = 1.0; vec2 q = vQ.xy;
    if (vX.y > 0.0) { float hh = vN.z * vQ.w; high = clamp(((q.y * 2.0 - 1.0) * hh + vN.y) / max(vN.y + hh, 0.01), 0.0, 1.0); float x = ((q.x * 2.0 - 1.0) * vN.z + vN.x - vX.z * pow(high, 1.4)) / (1.0 + OPEN * vX.y * high); q.x = (x - vN.x) / vN.z * 0.5 + 0.5; if (vM.z < 0.01 && (q.x <= 0.0 || q.x >= 1.0)) discard; } // the wind bends the column and it opens towards the top
    if (vM.z > 0.01) { // every burst has fingers of its own: seen from its foot, the directions and the lengths of the picture wander, each time in another way
      float s = vM.z * 157.0; vec2 z = vec2(vN.z, vN.z * vQ.w), r = (q * 2.0 - 1.0) * z + vN.xy; float l = max(length(r), 1e-4), up = max(r.y / l, 0.0), A = atan(r.x, max(r.y, 1e-4)), f = mix(0.4, 1.0, clamp(earth, 0.0, 1.0)) /* the cells of a fire would smear */, k = 1.0 + f * smoothstep(-0.7, 0.0, r.y / l) * (0.10 * sin(2.9 * A + s * 1.7) + 0.045 * sin(7.3 * A + s * 3.1)), B = A + f * up * (0.15 * sin(2.3 * A + s) + 0.045 * sin(5.7 * A + s * 2.3));
      r = r.y > 0.0 ? vec2(sin(B), cos(B)) * l * k : r * k; q = (r - vN.xy) / z * 0.5 + 0.5; if (abs(q.x - 0.5) >= 0.5 || abs(q.y - 0.5) >= 0.5) discard; }
    vec2 qa = q, qb = q, mv = vec2(0.0), hs = vec2(vN.z, vN.z * vQ.w), sz = vec2(textureSize(uFa, 0).xy);
    #ifdef MOTION
    mv = (texture(uFm, vec3(inCell(vA.xy, q), page)).rg * 255.0 - 128.0) / 127.0 * vM.x; mv.y /= vQ.w; qa -= mv * t; qb += mv * (1.0 - t);
    #endif
    float hz = max(vSun.w, 0.0), lod = hz * 2.2, texel = 2.0 * hs.x / (vB.x * sz.x), mag = vUp.z * texel, big = clamp(texel * 30.0, 1.0, 4.0), fine = smoothstep(26.0, 70.0, vUp.z * big) * (1.0 - hz) * vUp.w * mix(1.0, 0.42, smoothstep(1.0, 2.0, big)); float hard = uPersp > 0.5 ? clamp(earth, 0.0, 1.0) : 1.0; fine *= hard; /* seen from the side, against the sky, smoke and dust are soft: grain would look like bark */ vec3 ua = vec3(inCell(vA.xy, qa), page), ub = vec3(inCell(vA.zw, qb), page), gr = vec3(0.0); // mag: screen pixels per texel
    if (FINE == 0 || mag < 1.2) { lod -= 0.5; a = mix(texture(uFa, ua, lod), texture(uFa, ub, lod), t); b = mix(texture(uFb, ua, lod), texture(uFb, ub, lod), t); }
    else { // nearer than the sheet was made for: smooth curve between the texels, edges as steep as they would be at this size, grain of its own
      vec2 h = vB.xy; vec4 la, lb; float k = 0.0, far = smoothstep(1.2, 1.6, mag); a = mix(spline(uFa, ua, sz, vA.xy, vA.xy + h), spline(uFa, ub, sz, vA.zw, vA.zw + h), t); if (far < 1.0) a = mix(mix(texture(uFa, ua, -0.5), texture(uFa, ub, -0.5), t), a, far);
      #if FINE > 1
      b = mix(spline(uFb, ua, sz, vA.xy, vA.xy + h), spline(uFb, ub, sz, vA.zw, vA.zw + h), t); if (far < 1.0) b = mix(mix(texture(uFb, ua, -0.5), texture(uFb, ub, -0.5), t), b, far);
      la = mix(blur(uFa, ua, sz, vA.xy, vA.xy + h), blur(uFa, ub, sz, vA.zw, vA.zw + h), t), lb = mix(blur(uFb, ua, sz, vA.xy, vA.xy + h), blur(uFb, ub, sz, vA.zw, vA.zw + h), t); k = min(mag - 1.0, 5.0) * (1.0 - hz);
      #else
      b = mix(texture(uFb, ua, lod), texture(uFb, ub, lod), t); la = a; lb = b;
      #endif
      vec4 ks = vec4(vec3(-0.30 * far), (0.60 * k + 0.45 * far) * (0.25 + 0.75 * hard)) * (1.0 - hz) - 0.85 * hz; // the outline as steep as at its own size; the light wanders a little instead: a face lit from one side only would be one flat colour. Haze has no edges
      if (fine > 0.0) { vec2 gv = mv * 2.0 * hs / big; gv *= min(1.0, 0.22 / max(length(gv), 1e-3)); /* carried further than its own size it would be drawn out to a fur */ gr = grain((vN.xy + (q * 2.0 - 1.0) * hs) / big, gv, vN.w, earth) * fine; } float edge = clamp(2.5 * abs(a.a - la.a) + 1.2 * mag * length(vec2(dFdx(a.a), dFdy(a.a))), 0.0, 1.0);
      a = clamp(a + (a - la) * ks + vec4(0.0, 0.0, 0.0, gr.z * edge * mix(0.5, 0.9, earth)), 0.0, 1.0); b = clamp(b + (b - lb) * vec4(ks.rgb, 0.35 * k * (1.0 - hz) - 0.85 * hz), 0.0, 1.0);
    }
#ifdef PUFFY
    // white smoke without fire: light wanders through it, so its folds are soft and its rims thin out; only the outline keeps its detail
    float puffy = (1.0 - earth) * (1.0 - hz) * step(vTint.w, 0.0) * smoothstep(0.25, 0.6, dot(vTint.rgb, vec3(0.30, 0.59, 0.11)));
    if (puffy > 0.0) { float w = lod + 2.6; vec4 sa = mix(texture(uFa, ua, w), texture(uFa, ub, w), t), sb = mix(texture(uFb, ua, w), texture(uFb, ub, w), t); a.rgb = mix(a.rgb, sa.rgb, 0.78 * puffy); b.rgb = mix(b.rgb, sb.rgb, 0.78 * puffy); float e = mix(a.a, sa.a, 0.35); a.a = mix(a.a, e * smoothstep(0.0, 0.75, e), puffy); }
#endif
    // The first quarter of a second of a burst of earth is one dense mass that flies apart, not a plant with separate leaves: the light falls on the whole of it, dust fills the gaps, every jet is drawn out into threads and its tip breaks up into crumbs
    float young = earth > 0.75 ? 1.0 - smoothstep(8.5, 13.0, vN.w * 2.5) : 0.0;
    if (young > 0.0) {
      vec4 sa = mix(textureLod(uFa, ua, 4.0), textureLod(uFa, ub, 4.0), t), sb = mix(textureLod(uFb, ua, 4.0), textureLod(uFb, ub, 4.0), t); vec2 R = (q * 2.0 - 1.0) * hs + vN.xy; float L = max(length(R), 1e-3), S = hs.x, px = 256.0 / max(vUp.z, 1e-3), sd = vM.z * 31.0, g = 0.465 * pow(S, -0.7), rim = smoothstep(0.0, 0.08, min(min(q.x, 1.0 - q.x), 1.0 - q.y)), tip = 1.0 - smoothstep(0.30, 0.78, sa.a);
      float n = clamp((textureLod(uNoise, R / L * 5.0 + vec2(0.37, 0.71) * L / S * 0.6 + sd, log2(max(px * 5.0 / L, 1.0))).r * 0.62 + textureLod(uNoise, R * 7.0 / S + sd * 1.7, log2(max(px * 7.0 / S, 1.0))).g * 0.38 - 0.5) * 2.4 + 0.5, 0.0, 1.0), clod = smoothstep(0.73, 0.81, textureLod(uGrit, R.yx * vec2(g, -g) + sd * 2.3, log2(max(float(textureSize(uGrit, 0).x) * g / max(vUp.z, 1e-3), 1.0))).z) * smoothstep(0.012, 0.07, sa.a) * rim;
      float body = a.a * smoothstep(-0.22, 0.22, n - mix(-0.25, 0.62, tip)), dust = 0.80 * smoothstep(0.12, 0.74, sa.a * (0.45 + 1.1 * n)) * rim; a.rgb = mix(a.rgb, sa.rgb, 0.65 * young); b.rgb = mix(b.rgb, sb.rgb, 0.65 * young);
      float all = max(body, dust), bare = clod * (1.0 - smoothstep(0.04, 0.30, all)); a.a = mix(a.a, max(all, bare), young); bare = 1.0 - 0.76 * smoothstep(0.0, 0.22, bare * young); a.rgb *= bare; b.rgb *= bare; /* dark up to their edge */ gr.z += (n - 0.5) * 0.9 * young; }
    // fading smoke breaks up from its thin parts
    float f = vGlow.w, k = (1.0 - f) * vM.w, al = clamp((a.a - k) / (1.0 - k), 0.0, 1.0) * min(1.0, mix(f, f * 1.8, vM.w)); if (vM.w > 0.3 && (f < 0.97 || vX.y > 0.0)) { float g = clamp(1.0 - f + vX.y * (1.0 - smoothstep(0.0, 1.05, high)), 0.0, 1.0), burn = smoothstep(0.02, 0.3, vTint.w), hd = hold(q, ua, log2(vB.x * sz.x), burn), w = max(mix(0.24, 0.05 + 0.03 * g, burn) + 0.4 * (1.0 - vM.w), fwidth(hd) * max(1.0, 0.75 * mag)), th = mix(-0.06 - w, 0.95 + w, g); al = mix(al, a.a * smoothstep(th - w, th + w, hd) * min(1.0, f * mix(2.4, 8.0, burn)), smoothstep(0.3, 0.8, vM.w)); } /* fire crumbles, cold smoke and dust thin out. No edge is steeper than two pixels or a texel and a half */ al *= rm; float bulk = 0.8; if (vTint.w > 0.3 && earth < 0.5) { bulk = textureLod(uFa, ua, log2(vB.x * sz.x) - 3.0).a + 0.30 * (textureLod(uNoise, q * vec2(3.1, 3.1 * vQ.w) + vN.xy * 0.37, 2.0).r - 0.5); al *= mix(1.0, smoothstep(0.20, 0.36, bulk), smoothstep(0.3, 0.6, vTint.w)); } /* a ball of fire is a ragged clump: its longest tongues lose their thin tips */ if (uPersp > 0.5) al *= smoothstep(0.0, 0.10, q.y + 0.10 * (texture(uNoise, vec2(q.x * 0.9 + vN.x, vN.y)).g - 0.5) - 0.01); /* seen from the side: a cloud that has left the ground does not end in a straight line */ al *= 1.0 - hz * (1.0 - 0.75 * al) * 0.8; if (al < 0.003) discard; // haze: soft rims, thin all over
    // between two axes the depth of the smoke is mixed, not the light: what lies in the shade stays dark
    vec3 l = vSun.xyz; if (l.z < -0.25) { float w = max(-log2(mag), 0.0) + 2.0; b.b = min(b.b, 1.15 * mix(textureLod(uFb, ua, w).b, textureLod(uFb, ub, w).b, t)); } /* against the light only what is thin over some width shines: a rim of one texel would crawl over the fingers as a bright worm */ float sun = exp2(dot(log2(max(vec3(l.x > 0.0 ? a.r : b.r, l.y > 0.0 ? a.g : b.g, l.z > 0.0 ? a.b : b.b), 0.012)), l * l)) - 0.012; vec4 lat = vec4(a.r, b.r, a.g, b.g), skyW = max(vec4(0.2) + 0.22 * vec4(vUp.x, -vUp.x, vUp.y, -vUp.y), 0.0), gndW = 0.6 * max(vec4(-vUp.x, vUp.x, -vUp.y, vUp.y), 0.0);
    if (l.z > 0.62) sun *= mix(1.0, clamp(0.12 + 1.45 * sqrt(dot(lat, vec4(0.25))), 0.0, 1.1), smoothstep(0.62, 0.97, l.z)); // the sun behind the camera (drones, a turned view): the sheet is one bright face there, so what little light from the sides gets into a fold makes it dark
    sun *= sun; sun = 5.0 * sun / (1.0 + 1.6 * sun); sun = mix(sun, 0.42 + 0.30 * sun, hz); // deep folds, bright tops; in haze the light goes everywhere
    float lit = 1.0 + gr.z * mix(0.3, 0.55, earth), dim = clamp(lit + dot(gr.xy, vUp.xy) * mix(0.35, 0.6, earth), 0.3, 1.8); sun *= clamp(lit + dot(gr.xy, l.xy) * mix(0.8, 1.15, earth), 0.2, 2.3); // every crumb has its own sunny side
    if (vLp.w > 0.0) { vec2 d = vec2(q.x * 2.0 - 1.0, (q.y * 2.0 - 1.0)) * vec2(vLc.w / vQ.w, vLc.w) - vLp.xy; float r2 = (dot(d, d) + abs(vLp.z)) * vLp.w, n = 1.0 - r2; if (n > 0.0) glow += vLc.rgb * (n * n / (1.0 + 12.0 * r2)) * clamp(1.0 + gr.z * 0.6 - dot(gr.xy, d) / (0.25 + length(d)) * 1.1, 0.25, 2.2); }
    // light scattered many times: a lot in white smoke, hardly any in earth and soot, where it only leaks through with the colour of the sun
    float white = smoothstep(0.30, 0.75, dot(vTint.rgb, vec3(0.30, 0.59, 0.11))) * (1.0 - 0.9 * smoothstep(0.05, 0.15, (vTint.r - vTint.b) / max(vTint.r, 0.01))) /* pale dust of plaster and sand is no white smoke: its shade does not turn blue */, soft = a.b + 0.5 * (lat.x + lat.y); float body = dot(vTint.rgb, vec3(0.30, 0.59, 0.11)), pale = white * (1.0 - 0.6 * uSnow) /* what fills the shade of white smoke: less of it over snow */, soil = smoothstep(0.08, 0.18, body) * (1.0 - white), sand = uSand * soil; vec3 sky = mix(dot(vSkyC, vec3(0.30, 0.59, 0.11)) * vec3(1.04, 1.0, 0.98) * mix(vec3(1.0), vec3(1.12, 1.0, 0.86), soil * smoothstep(0.26, 0.40, body)) /* the shade of pale dust is brown */, vSkyC, white), deep = mix(vTint.rgb, vec3(max(body, 0.34)), soil * (0.92 - 0.62 * sand)); // earth in the shade is a deep warm grey (original: 43 39 37), never brown syrup and never blue, desert sand stays sand; only white smoke turns blue
    sun *= 1.0 - 0.12 * soil; col = vTint.rgb * (vSunC * sun + vX.x * glow * (0.45 * (vLp.z < 0.0 ? 1.5 * b.b : a.b) + 0.14 * (lat.x + lat.y + lat.z + lat.w))) + deep * vX.x * (vSunC * (0.009 + 0.05 * pale) * soft + sky * (0.186 + 0.09 * soil + 0.3 * sand + 0.62 * white * (1.0 - 0.36 * uSnow)) * (dot(lat, skyW) + 0.28 * a.b + 0.09 * sand) * dim + uGndCol * (0.3 + 0.5 * pale) * dot(lat, gndW));
    { float dark = 1.0 - smoothstep(0.04, 0.12, dot(vTint.rgb, vec3(0.30, 0.59, 0.11))); if (dark > 0.0) { float form = 0.75 * a.g + 0.12 * (lat.x + lat.y) + 0.2 * a.b, late = 1.0 - smoothstep(0.47, 0.66, dot(uSkyCol, vec3(0.30, 0.59, 0.11))); col += sky * dark * (0.013 + late * 0.035 * form * form); } } // black smoke is never a hole in the picture: its shade keeps a trace of the sky, in the evening its folds a little more
    if (vTint.w > 0.0) { float fresh = max(-vSun.w, 0.0), mild = textureLod(uFb, ua, 3.5).a, near = mild * vTint.w, thin = smoothstep(0.30, 0.92, textureLod(uFa, ua, 4.5).a), fleck = b.a - mild, spot = textureLod(uNoise, q * vec2(1.1, 1.1 * vQ.w) + vN.xy * 0.13, 1.0).r - 0.5, hot = clamp(b.a + (fleck > 0.0 ? 0.6 : 1.7) * smoothstep(0.30, 0.55, mild) * fleck, 0.0, 1.0) * vTint.w * mix(0.58, 1.0, thin) * (earth < 0.5 ? mix(0.84, 1.12, smoothstep(0.55, 1.02, bulk)) + 0.8 * spot : 1.0); if (fresh > 0.0) { float x = 0.5 * pow(b.a, 0.7) + 1.1 * fleck + 1.1 * spot + 1.5 * (0.5 * (a.g + a.b) - 0.42); hot = mix(hot, (0.34 + 0.47 * clamp(x, -0.6, 1.0)) * mix(0.62, 1.0, smoothstep(0.20, 0.95, bulk)) * mix(0.86, 1.0, thin) * min(vTint.w + 0.1, 1.0), fresh); } /* as long as it has fuel a ball burns everywhere: a yellow heart, amber heads, orange rims, dark red folds. The black crust comes when that is used up */ if (earth < 0.5) col *= 1.0 - 0.88 * smoothstep(0.03, 0.26, max(hot, 0.22 * near)); /* burning gas throws back no light: on its rims the evening sky would show as a lilac seam */ /* a yellow heart, red edges, and no two places equally hot */ /* tongues and rims meet cold air first: orange, not white. While the ball is young and equally hot everywhere its flecks are drawn stronger */ col += fire(hot) + vTint.rgb * fire(near) * 0.55 * a.b; }
    o = vec4(col * al, al); if (uHeat > 0.5) { float s = smoothstep(0.02, 0.60, textureLod(uFb, ua, 4.0).a), left = 1.0 - clamp(vN.w * mix(0.07, 0.06, earth), 0.0, 1.0), form = textureLod(uFa, ua, 2.0).b + 0.35 * (textureLod(uNoise, q * vec2(2.3, 2.3 * vQ.w) + vN.xy * 0.13, 2.0).g - 0.5); warm = al * max(vTint.w * sqrt(vTint.w) * mix(0.35 * (1.0 - earth) /* only the sheets of earth know where they are hot */, 1.0, max(s, max(-vSun.w, 0.0))) * (0.55 + 0.75 * form), mix(0.62 * (1.0 - smoothstep(0.04, 0.12, dot(vTint.rgb, vec3(0.30, 0.59, 0.11)))), 0.62, earth) * left * left * (0.30 + 1.15 * form)); } // thermal picture: hot gas glows as a whole and cools slowly, also the black smoke just above a fire and the earth of a burst. The bright cracks of its crust would be a scrawl of chalk
  } else if (vA.x > 1999.0) {
    // the glow round something bright: a smooth curve instead of a picture, whose last faint steps would show as squares when the light is strong
    float r = length(vQ.xy * 2.0 - 1.0), g = exp(-pow(r * 3.03, 1.6)) * (1.0 - smoothstep(0.80, 1.0, r)), e = vGlow.w * rm; if (e * g < 1e-4) discard; vec3 em = glow * g * g; if (vTint.w > 0.0) em += fire(g * vTint.w); o = vec4(em * e, g * e * (1.0 - vSun.w));
  } else if (vA.x > 999.0) {
    // One cloud thrown forward by a gun, worked out for every pixel: dense and glowing at first, then torn into streaks, thinner and thinner. Light goes through it: with the sun behind it the thin places and the rims are the brightest. vA: seed, how far it has gone, -, height / length
    vec2 c = vQ.xy * 2.0 - 1.0; vec3 l = vSun.xyz; float H = vN.z * vA.w, lod = max(log2(128.0 / max(H * vUp.z, 1.0)), 0.0), t = vA.y; vec4 k = vec4((vA.x - 1000.0) * 0.61803, t, vA.w, vX.x); float f = gas(c, k, lod, 1.0), fine = smoothstep(45.0, 130.0, vUp.z); if (fine > 0.0) f += (texture(uGrit, vec2(c.x * vN.z, c.y * H) * 0.45 + k.x).a - 0.5) * 0.30 * fine; if (f < 0.004) discard;
    float K = mix(3.4, 0.62, smoothstep(0.0, 0.30, t)), tau = K * f * f / (f + 0.95) /* thin at its rim: with a steep edge it would lie before the gun like a bolster of cotton wool */ * mix(1.0, smoothstep(0.02, 0.36, c.x * 0.5 + 0.5), smoothstep(0.0, 0.45, vX.x)), al = (1.0 - exp(-tau)) * vGlow.w * rm; if (al < 0.004) discard;
    vec2 d = vec2(l.x * vA.w, l.y); float near = gas(c + d * 0.10, k, lod, 1.0), way = 1.7 * K * (0.20 * max(near, 0.0) + 0.36 * max(gas(c + d * 0.38, k, lod + 1.5, 0.0), 0.0) + 0.55 * max(gas(c + d * 0.82, k, lod + 2.0, 0.0), 0.0)) + 0.8 * tau * max(-l.z, 0.0), back = max(-l.z, 0.0), fold = clamp(1.0 + (1.0 - 0.6 * back) * 1.7 * (f - near), 0.55, 1.5), thru = (0.64 * exp(-way) + 0.36 * exp(-0.15 * way) /* white powder hands the light on: its shade is pale */) * fold;
    col = vTint.rgb * (vSunC * 2.0 * thru * (0.92 + 0.45 * back * back) + vSkyC * (0.62 + 0.26 * dot(c, vUp.xy)) * (0.56 + 0.44 * exp(-0.6 * tau)) * mix(1.0, fold, 0.3) + uGndCol * 0.2) + glow * (0.25 + 0.75 * exp(-0.6 * tau)) * 0.8; if (vTint.w > 0.0) col += fire(vTint.w * (0.42 + 0.62 * clamp(f, 0.0, 1.0)));
    o = vec4(col * al, al);
  } else if (vA.x > 99.0) {
    // A flame, worked out for every pixel: tongues that rise, sway, split and tear off, sharp at every size and never twice the same. x: half widths from the middle, y: 0 at the foot .. 1 at the tip. vA: seed, how far the pattern has risen, lean, height. vX.x: how much it sways, 1 = burns in the open, .3 = a jet under pressure
    float sd = (vA.x - 100.0) * 0.61803, T = vA.y, y = vQ.y, x = (vQ.x * 2.0 - 1.0) - vA.z * pow(y, 1.4), Y = y * 2.0 * vA.w, l = max(log2(102.0 / max(vN.z * vUp.z, 1.0)), 0.0);
    x -= (textureLod(uNoise, vec2(0.13 * x + sd, 0.15 * Y - 0.12 * T), max(l - 1.6, 3.0)).r - 0.5) * 1.9 * vX.x * (0.10 + y) + (textureLod(uNoise, vec2(0.34 * x + sd * 2.3, 0.36 * Y - 0.36 * T), max(l - 0.4, 2.4)).g - 0.5) * 1.1 * sqrt(vX.x) * (0.14 + y);
    float a = textureLod(uNoise, vec2(0.80 * x + sd * 3.1, 0.22 * Y - 0.24 * T), max(l, 2.2)).b - 0.5, b = textureLod(uNoise, vec2(1.90 * x + sd * 1.7, 0.62 * Y - 0.80 * T), max(l + 1.0, 1.6)).r - 0.5, u = x / (0.60 - 0.21 * y), u2 = u * u;
    float f = 0.60 * (1.0 - u2) + a * 2.6 * (0.18 + y) + b * 1.3 * (0.12 + 0.9 * y) - 0.95 * y * y - 0.02 - 0.7 * (1.0 - smoothstep(0.0, 0.10 + 0.10 * u2, y)) - 0.8 * (1.0 - vGlow.w) - 2.0 * smoothstep(0.84, 1.0, abs(vQ.x * 2.0 - 1.0)) - smoothstep(0.9, 1.0, y), al = smoothstep(0.0, max(0.13, fwidth(f) * 1.6), f) * rm; if (uHeat > 0.5) { f -= 0.9 * b * (0.12 + 0.9 * y) + 0.9 * a * (0.18 + y); al = smoothstep(-0.10, 0.55, f) * rm; } if (al < 0.004) discard;
    float core = clamp(f * 1.25, 0.0, 1.0), hot = (0.31 + 0.46 * pow(core, 0.65) - 0.18 * y + 0.30 * b) * vTint.w; o = vec4(fire(hot) * al * (0.55 + 0.45 * core), al * (0.30 + 0.55 * smoothstep(0.0, 0.4, f))); if (uHeat > 0.5) warm = al * vTint.w * (0.55 + 0.65 * core);
  } else if (vM.z < 1.5 || vM.z > 2.5) {
    vec2 uv = inCell(vA.xy, vQ.xy), sz = vec2(textureSize(uSpr, 0)); float mag = vUp.z * 2.0 * vN.z / (vB.x * sz.x), lit = 1.0; vec4 s;
    if (FINE == 0 || mag < 1.2 || vM.z > 2.5) s = texture(uSpr, uv, -0.4); else { vec4 l = blur2(uSpr, uv, sz, vA.xy, vA.xy + vB.xy); s = cubic2(uSpr, uv, sz, vA.xy, vA.xy + vB.xy); float k = min(mag - 1.0, 5.0), fine = smoothstep(26.0, 70.0, vUp.z) * smoothstep(0.02, 0.2, l.g); // light has no grain, dirt has
      if (fine > 0.0) { vec3 gr = grit(vN.xy + (vQ.xy * 2.0 - 1.0) * vN.z, 1.0) * fine; lit = clamp(1.0 + gr.z * 0.5 + dot(gr.xy, vSun.xy) * 0.9, 0.3, 2.0); s.a += gr.z * 0.8 * clamp(2.5 * abs(s.a - l.a) + 0.1, 0.0, 1.0); } s = clamp(s + (s - l) * k * vec4(0.25, 0.2, 0.2, 0.5), 0.0, 1.0); }
    s.rb = min(max(s.rb - vec2(0.004, 0.016), 0.0), s.aa); /* the sheet is packed with loss: its noise times a flash would be a faint square */ float al = s.a * vGlow.w * rm, e = vGlow.w * rm; if (e < 0.003) discard;
    col = vTint.rgb * s.g * lit * (vSunC * 0.62 + vSkyC * 0.66 + uGndCol * 0.2); vec3 em = glow * (s.r * s.r + s.b) + (vTint.w > 0.0 ? fire(s.r * vTint.w) + s.b * vTint.w * mix(vec3(5.0, 2.3, 0.4), vec3(6.0, 6.0, 5.0), smoothstep(0.72, 0.98, vTint.w)) : vec3(0.0)); o = vec4(col * al * (1.0 - vSun.w) + em * e, al * (1.0 - vSun.w));
  } else if (vA.x < -0.5) {
    // trail of a rocket: behind the motor a thin dense thread, then a soft band that opens with its age and breaks into tufts which the wind pulls aside. vX.x: eight times the half width it ends with (m). old: 0 at the motor, 1 at the end
    float W = mix(vN.z, vN.w, vQ.x), y = vQ.y * 2.0 - 1.0, E = vX.x * 0.125, old = smoothstep(0.14, 0.72, W / E); vec2 m = vec2(vQ.w * vX.x, y * W) / (0.6 * E + 0.4);
    vec2 q2 = m * vec2(0.080, 0.105) + 0.57; /* billows of half a metre: smaller ones would be fur */ vec4 n1 = texture(uNoise, m * vec2(0.036, 0.055) + 0.13), n2 = texture(uNoise, q2); float hx = texture(uNoise, q2 + vec2(0.014, 0.0)).r - n2.r, hy = texture(uNoise, q2 + vec2(0.0, 0.014)).r - n2.r, curl = (texture(uGrit, m * 0.36).a - 0.5) * (0.25 + 0.75 * smoothstep(18.0, 60.0, vUp.z)); /* from the normal height the small curls would be wool */
    float sway = smoothstep(0.15, 0.9, E); /* the short thin trails of splinters and burning lumps only dissolve: thrown about like that they would be worms */ float Y = y + (n1.r - 0.5) * 2.8 * old * sway + (n2.g - 0.5) * mix(0.25, 0.5 + 0.9 * sway, old) + curl * 0.2; Y *= mix(1.0, 0.70 + 0.62 * n1.a, old); float body = exp(-Y * Y * mix(4.2, 3.4, old)) * (1.0 - smoothstep(0.60, 1.0, abs(y))), tuft = smoothstep(0.40, 0.64, n1.g * 0.62 + n2.b * 0.38), f = vHid.y, tau = body * mix(1.7 + 0.8 * (n2.r - 0.5), 2.9 * tuft * sqrt(tuft), old) * (1.0 + 0.5 * curl), al = (1.0 - exp(-tau * f * 1.2)) * rm; if (al < 0.004) discard;
    vec3 N = normalize(vec3(-hx * mix(2.2, 0.8, uSnow), Y * 1.15 - hy * mix(1.6, 0.5, uSnow), 0.85)), g3 = vec3(0.30, 0.59, 0.11), S = dot(vSunC, g3) * mix(vec3(1.13, 1.0, 0.82), vec3(1.52, 1.45, 1.38), uSnow), K = dot(vSkyC, g3) * mix(vec3(0.96, 1.0, 1.09), vec3(0.72, 0.90, 1.28), uSnow); /* the smoke stays a warm white even in the red evening sun, its shade a grey blue: the colours of both lights together would make it pink */ float dim = 1.0 - smoothstep(0.9, 1.9, dot(vSunC, g3)), sun = clamp(mix(0.44, 0.29 + 0.8 * max(-vSun.z, 0.0), uSnow) + mix(0.62, 1.0, uSnow) * dot(N, vSun.xyz), 0.05, 1.05) * (1.0 + 0.22 * curl); col = vTint.rgb * (S * sun * 1.62 + K * (0.54 + 0.16 * dot(N.xy, vUp.xy)) + uGndCol * 0.08) * (1.0 + 0.6 * dim) + glow * 0.12;
    float hot = mix(-vA.x - 1.0, vTint.w, vQ.x); if (hot > 0.0) { col += fire(hot * (0.45 + 0.55 * min(tau * 1.4, 1.0))); } o = vec4(col * al, al);
  } else {
    float rows = 1.0 / float(TRAIL_ROWS), r = clamp(vA.x, 0.0, float(TRAIL_ROWS) - 1.001), i = floor(r), v = clamp(1.0 - vQ.y, 0.01, 0.99); int j = int(i); vec2 sz = vec2(textureSize(uTrl, 0)), g = vec2(vQ.w * PACE[j], (i + v) * rows), h = vec2(vQ.w * PACE[j + 1], (i + 1.0 + v) * rows); vec4 s; if (FINE == 0 || vUp.z * (vN.z + vN.w) < 1.2 * rows * sz.y) s = mix(texture(uTrl, g), texture(uTrl, h), r - i); else s = mix(cubic2(uTrl, g, sz, vec2(-1e6, i * rows), vec2(1e6, (i + 1.0) * rows)), cubic2(uTrl, h, sz, vec2(-1e6, (i + 1.0) * rows), vec2(1e6, (i + 2.0) * rows)), r - i); // older rows are wider, so their pattern is longer too
    float lit = 1.0, fine = smoothstep(26.0, 70.0, vUp.z) * (i < 3.5 ? 0.35 : 1.0); if (fine > 0.01) { vec3 gr = grit(vec2((vQ.w - vN.x) * vN.y + vN.x * 4.0, (vQ.y - 0.5) * (vN.z + vN.w)), i < 3.5 ? 0.0 : 1.0) * fine; lit = clamp(1.0 + gr.z * 0.5 + dot(gr.xy, vSun.xy) * 0.9, 0.3, 2.0); s.a = clamp(s.a + gr.z * 1.6 * s.a * (1.0 - s.a), 0.0, 1.0); }
    s.a *= 1.0 - smoothstep(i < 3.5 ? mix(0.74, 0.22, r / 3.0) : 0.60, 1.0, abs(2.0 * v - 1.0));
    // trails of smoke (rows 0 to 3) are veils, not ribbons
    float f = vHid.y, k = (1.0 - f) * (i < 3.5 ? 0.12 : 0.5), al = clamp((s.a - k) / (1.0 - k), 0.0, 1.0) * min(1.0, f * 1.7) * rm; if (i < 3.5) al *= mix(0.42, 0.26, r / 3.0) + 0.36 * al; if (al < 0.003) discard; vec3 l = vSun.xyz, L2 = l * l; float side = (s.r + s.g) * 0.5, sun = side * L2.x + (l.y > 0.0 ? s.r : s.g) * L2.y + (l.z > 0.0 ? s.b : side * 0.8) * L2.z; sun *= 0.55 + 0.75 * sun;
    vec4 lat = vec4(side, side, s.r, s.g); col = vTint.rgb * (vSunC * sun * lit + vSkyC * (dot(lat, max(vec4(0.2) + 0.22 * vec4(vUp.x, -vUp.x, vUp.y, -vUp.y), 0.0)) + 0.28 * s.b) + uGndCol * dot(lat, 0.6 * max(vec4(-vUp.x, vUp.x, -vUp.y, vUp.y), 0.0))) + glow * s.b; if (vTint.w > 0.0) col += fire(vTint.w * (0.45 + 0.55 * s.b));
    o = vec4(col * al, al);
  }
  if (uHeat > 0.5) o = warm < 0.0 ? warmFx(o) : vec4(o.a * 0.10 + min(warm, 1.3), 0.0, 0.0, o.a);
}`;

// The same particles seen from the sun: optical depth (r), the same times its distance (g) and where the smoke begins (a).
export const SHADOW_VERT = COMMON + HEAD + /* glsl */`
uniform float uTall; out vec4 vQ; flat out vec4 vA, vB, vM;
void main(){
  unpack(); vec3 L = uSunDir, R = normalize(cross(vec3(0.0, 1.0, 0.0), L)), U = cross(L, R); vec2 c = position.xy, q = c * 0.5 + 0.5; vA = vec4(0.0); vB = vec4(0.0); vM = vec4(0.0, float(kind), iB.z * (1.0 - 0.6 * open_), worn); gl_Position = vec4(0.0, 0.0, 2.0, 1.0); vQ = vec4(q, 0.0, 0.0); if (kind == 1 || kind == 3 || iB.z < 0.02) return;
  vec3 w; float r;
  if (kind == 0) { vec2 o = iE.xy + vec2(c.x, c.y * iE.w) * iE.z; r = iE.z * 0.5; if (standing) { o.x *= 1.0 + 0.3 * open_; o.y *= uTall; w = iA.xyz + R * o.x + U * o.y; } else { float cr = cos(iB.x), sr = sin(iB.x); w = iA.xyz + R * (cr * o.x - sr * o.y) + U * (sr * o.x + cr * o.y); } frames(iB.y, vA, vB); }
  else { vec3 a = iA.xyz - iE.xyz; vec2 d = vec2(dot(a, R), dot(a, U)); float l = length(d); d = l > 1e-4 ? d / l : vec2(1.0, 0.0); r = iA.w; w = mix(iA.xyz, iE.xyz, q.x) + (R * -d.y + U * d.x) * c.y * mix(iA.w, iE.w, q.x); vQ.z = mix(iB.y, iF.y, q.x); vM.z = mix(iB.z, iF.z, q.x); vA.x = iF.w; }
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); vM.x = r / 256.0; vQ.w = (-(viewMatrix * vec4(iA.xyz, 1.0)).z - 1000.0) / 256.0 - vM.x;
}`;
export const SHADOW_FRAG = COMMON + TEX + /* glsl */`
in vec4 vQ; out vec4 o;
void main(){
  float a; if (vM.y < 0.5) { vec2 q = vQ.xy; a = mix(texture(uFa, vec3(inCell(vA.xy, q), floor(vB.z + 0.5)), 1.0).a, texture(uFa, vec3(inCell(vA.zw, q), floor(vB.z + 0.5)), 1.0).a, vB.w); }
  else if (vA.x < 0.0) { float y = vQ.y * 2.0 - 1.0; a = 0.6 * (1.0 - y * y) * (1.0 - y * y); }
  else { float rows = 1.0 / float(TRAIL_ROWS), r = clamp(floor(vA.x + 0.5), 0.0, float(TRAIL_ROWS) - 1.0); a = texture(uTrl, vec2(vQ.z, (r + clamp(1.0 - vQ.y, 0.02, 0.98)) * rows), 1.0).a * 0.8; }
  a *= vM.z; if (a < 0.02) discard; a = -log(1.0 - 0.96 * min(a, 1.0)) * 1.4; o = vec4(a, a * (vQ.w + vM.x), 0.0, vQ.w);
}`;
