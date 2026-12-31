// Evening and night in FRONTLINES. A battle there has a clock, and its light goes along: one that begins at dusk goes on into a moonlit night (rules.front.night = [from, to] in minutes, nightOf() in modes-def.js; how far everybody sees meanwhile is the business of sim/modes/front.js), one that begins by day ends in the evening, for night is when the defender has held.
// The way there: the last sun, the blue hour without any sun, then the moon from another side. The direction of the light changes only while no light comes from there. Everything here is a number of the shaders: it costs nothing, and the same second of a battle always looks the same, in a replay too.
//   const E = evening(world, theme)      null = the light stands still      E(gfx, seconds) once per picture      E() while something else lights the picture (under.js): the next call sets everything anew
import { LIGHTS, VOID } from './light.js';
const { min, max, round } = Math, clamp = (x, a, b) => x < a ? a : x > b ? b : x, soft = k => k * k * (3 - 2 * k), mix = (a, b, k) => a + (b - a) * k, times = (c, f) => c.map((v, i) => v * f[i]);
// Snow gives the moonlight back, sand nearly as much; woods and meadows drink it
const MOON = { autumn: [1, 1], summer: [1, 1], winter: [.62, 1.06], desert: [.86, .98] };
function steps(th) {
  const D = LIGHTS['dusk_' + th], [b, e] = MOON[th] || [1, 1], V = VOID[th], snow = D.snow;
  const dusk = { ...D, fog: .5, void: times(V, [.60, .50, .50]) }, last = { ...D, az: D.az + 7, el: 7, sun: times(D.sun, [.58, .36, .30]), sky: [.25, .30, .52], ground: times(D.ground, [.74, .72, .86]), exposure: D.exposure + .05, dust: times(D.dust, [.72, .7, .84]), lit: 2.9, fog: .5, void: times(V, [.42, .36, .42]) };
  const blue = { ...last, sun: [0, 0, 0], sky: [.15, .20, .39], ground: times(D.ground, [.42, .46, .72]), exposure: D.exposure + .16 * e, dust: times(D.dust, [.44, .48, .74]), cloud: .3, lit: 3.1, fog: .5, void: times(V, [.24, .24, .34]) };
  const night = { ...blue, az: 128, el: 44, sun: [.50 * b, .68 * b, 1.06 * b], sky: [.095 * b, .135 * b, .265 * b], ground: times(D.ground, [.26, .32, .62]), exposure: D.exposure + .24 * e, lit: 3.3, fog: .46, void: times(V, [.15, .17, .27]), snow };
  return { dusk, last, blue, night };
}
const blend = (A, B, k) => { const o = {}; for (const q of ['az', 'el', 'cloud', 'exposure', 'lit', 'snow', 'fog']) o[q] = mix(A[q] || 0, B[q] || 0, k); for (const q of ['sun', 'sky', 'ground', 'dust', 'void']) o[q] = A[q].map((v, i) => mix(v, B[q][i], k)); return o; };
// k = 0 the first light, 1 the last one of this battle
export function lightAt(th, k, day) {
  const S = steps(th); if (day) { const A = { ...LIGHTS[th], fog: .42, void: VOID[th] }; k = soft(clamp(k, 0, 1)); return blend(A, S.dusk, k); }
  k = clamp(k, 0, 1); if (k < .42) return blend(S.dusk, S.last, soft(k / .42)); if (k < .56) return blend(S.last, S.blue, soft((k - .42) / .14)); const m = soft((k - .56) / .44), o = blend(S.blue, S.night, m); o.az = S.night.az; o.el = S.night.el; return o;
}
export function evening(w, th) {
  const A = w.rules.front?.night, day = w.map.time !== 'dusk'; if (!A || !LIGHTS['dusk_' + th]) return null; let was = -1;
  return (g, s) => { if (!g) { was = -1; return; } const k = clamp((round(s * 2) / 120 - A[0]) / max(.1, A[1] - A[0]), 0, 1); if (k === was) return; was = k; const o = lightAt(th, k, day); g.setLight(o); g.post.params.fogDark = min(.5, o.fog); g.post.params.void = o.void; };
}
