// Turns "this is how it should look on screen in full sun" into the surface colour that produces it: the inverse of light + tone mapping.
import { LIGHTS } from './light.js';
const lin = v => v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4), sat = v => Math.max(0, Math.min(1, v)), MEMO = new Map();
const A = [[.59719, .35458, .04823], [.07600, .90834, .01566], [.02840, .13383, .83777]], B = [[1.60475, -.53108, -.07367], [-.10208, 1.10813, -.00605], [-.00327, -.07276, 1.07602]], mul = (M, v) => M.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
export const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
// linear surface colour -> display value 0..1 of a level surface in the sun (same formulas as shaders.js and post.js)
export function onScreen(alb, light = 'autumn') {
  const L = LIGHTS[light], d = Math.sin(L.el * Math.PI / 180), c = alb.map((a, i) => (a * (L.sun[i] * d + L.sky[i] * 1.02) + .012) * L.exposure * 1.25), v = mul(A, c), t = mul(B, v.map(x => (x * (x + .0245786) - .000090537) / (x * (.983729 * x + .4329510) + .238081))).map(x => Math.pow(sat(x), 1 / 2.2)), g = t[0] * .299 + t[1] * .587 + t[2] * .114;
  return t.map(x => sat((g + (x - g) * 1.04 - .5) * 1.05 + .5));
}
export function albedoFor(hex, light = 'autumn') {
  const id = hex + light; if (MEMO.has(id)) return MEMO.get(id); const want = hexRgb(hex).map(lin); let a = want.slice();
  for (let k = 0; k < 40; k++) { const got = onScreen(a, light).map(lin); a = a.map((v, i) => Math.min(1.2, Math.max(.002, v * Math.pow((want[i] + .001) / (got[i] + .001), .85)))); } MEMO.set(id, a); return a;
}
// Vertex tint that makes a solid texture layer look like `hex` on screen (vertex colours are squared in the shader, 1 = texture as it is, 2 = most)
export function tintFor(gfx, layer, hex, light) { const a = albedoFor(hex, light), m = gfx.means?.solid?.[layer] || [.2, .17, .14]; return a.map((v, i) => Math.min(1.99, Math.sqrt(v / Math.max(.004, m[i])))); }
