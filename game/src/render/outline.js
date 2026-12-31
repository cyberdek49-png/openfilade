// Bright contour around own soldiers who are hidden behind a wall, a tree or a vehicle, one sharp line at screen resolution.
//   const o = new Outline(gfx, game);   after gfx.render(): o.draw(colour)          needs the soldier renderer: game.view.soldiers, or game.view.men.R / game.view.people.R
// Way: the men are drawn once more into a small mask (red = a man, green = something stands in front of him, found with the depth of the finished picture), then every pixel beside a hidden one is coloured.
// Grass does not count as something in front: a man lying in a meadow gets no contour (see bare()).
import * as THREE from 'three';
import { STATICS } from '../sim/statics.js';
import { uiFactor } from '../ui/style.js';
import { vehBox, strSize, STR_H } from '../ui/shape.js';

const TALL = 1.5; // m above the feet: meadow and corn stay below it, also on a slope; maize and reeds are taller and hide a man like a wall

const QUAD = new THREE.BufferGeometry(); QUAD.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); QUAD.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
// Full-screen pass over the finished picture (also used by ghosts.js and warmap.js)
export class Pass {
  constructor(gfx) { this.g = gfx; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.mesh = new THREE.Mesh(QUAD, null); this.mesh.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.mesh); }
  material(fragment, uniforms, o = {}) { return this.g.keep(new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'in vec2 vUv; out vec4 o;\n' + fragment, uniforms, depthTest: false, depthWrite: false, transparent: true, ...o })); }
  run(m, target = null) { const r = this.g.renderer; this.mesh.material = m; r.setRenderTarget(target); r.render(this.scene, this.cam); }
}

export class Outline {
  constructor(gfx, game, pass = new Pass(gfx)) {
    this.g = gfx; this.game = game; this.pass = pass; this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = false; this.mats = new WeakMap(); this.depth = { value: null }; this.kept = new WeakMap(); this.free = { value: new THREE.Vector2(TALL, 0) }; /* height that may be grass | depth for one metre of height along the line of sight */
    this.m = pass.material(`uniform sampler2D tM; uniform vec2 uPx; uniform vec3 uCol; uniform float uR;
      void main(){ vec2 c = texture(tM, vUv).rg; if (c.r > 0.5 && c.g < 0.5) discard; float n = 0.0; for (int i = 0; i < 12; i++) { float a = float(i) * 0.5235988; vec2 q = texture(tM, vUv + vec2(cos(a), sin(a)) * uPx * uR).rg; n = max(n, c.r > 0.5 ? 0.0 : q.g); } float a = c.r > 0.5 ? 0.16 : n; if (a < 0.01) discard; o = vec4(uCol, a); }`, { tM: { value: null }, uPx: { value: new THREE.Vector2() }, uCol: { value: new THREE.Vector3(.14, .635, .965) }, uR: { value: 1.6 } });
  }
  // The mesh's own vertex code (skinning, instances), only the colour is different
  mask(mat) {
    let m = this.mats.get(mat); if (m) return m; m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, defines: { ...mat.defines }, uniforms: { ...mat.uniforms, tScene: this.depth, uFree: this.free }, side: THREE.DoubleSide, vertexShader: mat.vertexShader.replace('void main(){ solidVertex(); }', 'flat out float vOwn; out float vUp; void main(){ solidVertex(); vOwn = iP.z; vUp = vW.y - instanceMatrix[3].y; }'), fragmentShader: `uniform highp sampler2D tScene; uniform vec2 uFree; flat in float vOwn; in float vUp; out vec4 o; void main(){ if (vOwn < 0.5) discard; float d = texelFetch(tScene, ivec2(gl_FragCoord.xy), 0).r, e = 0.00016; if (vOwn > 1.5) e = max(e, (uFree.x - vUp) * uFree.y); o = vec4(1.0, d < gl_FragCoord.z - e ? 1.0 : 0.0, 0.0, 1.0); }` }); this.mats.set(mat, this.g.keep(m)); return m;
  }
  // Can nothing but grass be right in front of this man? What is lower than TALL covers him from at most `far` metres away. So where nothing solid stands that close on the camera's side, and he is not down in a trench, a crater or a house,
  // everything low that covers him in the picture is grass. All other men keep the plain comparison: there every cover counts.
  bare(s, x, y) {
    const w = this.game.w, G = w.grid, K = w.map.statics.k, [cx, cy, far] = this.way; if (s.mode !== 0 || s.inT || w.earth.depth(x, y) > .1) return false;
    for (let u = -.9; u < far + 2.4; u += .6) for (let v = -2.4; v < 2.5; v += .6) { const q = G.idx(x + cx * u - cy * v, y + cy * u + cx * v); if (q < 0) continue; if (u < far + .9 && v * v < 1) { if ((G.t[q] & 255) > 2 || G.bld[q] || G.crater[q]) return false; } else if (G.obj[q] >= 0 && STATICS[K[G.obj[q]]].cls === 'tree') return false; } // trees: their boughs may hang low
    const on = (e, l, b) => { const X = e.x - x, Y = e.y - y; if (X * X + Y * Y > (l + b + far + 1.5) ** 2) return false; const c = Math.cos(e.dir || 0), n = Math.sin(e.dir || 0); for (let u = -.9; u < far + .9; u += .6) for (let v = -.9; v < 1; v += .9) { const p = cx * u - cy * v - X, q = cy * u + cx * v - Y; if (Math.abs(p * c + q * n) < l + .3 && Math.abs(q * c - p * n) < b + .3) return true; } return false; };
    for (const e of w.veh) { const [l, b] = vehBox(e); if (on(e, l, b) && e.h - w.map.hAt(e.x, e.y) < 3) return false; } for (const e of w.str) if (!e.gone && !e.def.under && (STR_H[e.kind] ?? 1.2) > .25) { const [l, b] = strSize(e); if (on(e, l / 2, b / 2)) return false; } return true;
  }
  // The answer is kept until the man has moved, changed his place or half a second has passed
  kind(s, x, y) { const t = this.game.w.tick, m = s.mode * 2 + (s.inT ? 1 : 0), a = this.way[0] * 3 + this.way[1]; let c = this.kept.get(s); if (!c || t > c.t || t < c.t - 30 || c.m !== m || c.a !== a || Math.abs(x - c.x) + Math.abs(y - c.y) > .25) this.kept.set(s, c = { t: t + 10 + s.id % 8, x, y, m, a, r: this.bare(s, x, y) ? 2 : 1 }); return c.r; }
  // Which of the drawn figures are ours? The instances know only their place, so own men are looked up there; the answer goes into a spare number of the instance (iP.z): 0 = no, 1 = yes, 2 = yes, and only grass can be right in front of him
  mark(L) {
    const G = this.game, w = G.w, k = G.alpha ?? 1, H = this.H ||= new Map(), key = (i, j) => i * 8192 + j; H.clear(); let n = 0; for (const s of w.sol) if (s.team === G.team && s.state < 2 && !s.captive && s.mode !== 4) { const x = s.px + (s.x - s.px) * k + (s.lx || 0), y = s.py + (s.y - s.py) * k + (s.ly || 0); H.set(key(x + 1 | 0, y + 1 | 0), H.get(key(x + 1 | 0, y + 1 | 0)) || []); H.get(key(x + 1 | 0, y + 1 | 0)).push(x, y, s); }
    const D = this.g.viewDir, l = Math.hypot(D.x, D.z) || 1, C = this.g.camera; this.way = [D.x / l, D.z / l, TALL * l / Math.max(.2, D.y)]; this.free.value.y = 1 / (Math.max(.2, D.y) * (C.far - C.near));
    for (const b of L) { const M = b.mat, P = b.P; for (let i = 0; i < b.n; i++) { const x = M[i * 16 + 12], y = M[i * 16 + 14], a = x + 1 | 0, c = y + 1 | 0; let own = 0; for (let u = -1; u < 2 && !own; u++) for (let v = -1; v < 2 && !own; v++) { const Q = H.get(key(a + u, c + v)); if (Q) for (let q = 0; q < Q.length; q += 3) { const dx = Q[q] - x, dy = Q[q + 1] - y; if (dx * dx + dy * dy < .36) { own = this.kind(Q[q + 2], Q[q], Q[q + 1]); break; } } } P[i * 4 + 2] = own; if (own) n++; } b.mesh.geometry.attributes.iP.needsUpdate = true; } return n;
  }
  draw(col) {
    const g = this.g, V = this.game.view, R = V?.soldiers?.batches ? V.soldiers : (V?.men || V?.people)?.R, P = g.post, r = g.renderer; if (!R?.batches || !P?.dt || g.fpv || this.game.cam.k < 5) return; const L = [...R.batches.values()].filter(b => b.n && b.mesh.visible && !b.mesh.name.startsWith('gear')); if (!L.length) return;
    if (!this.rt || this.rt.width !== P.w || this.rt.height !== P.h) { this.rt?.dispose(); this.rt = new THREE.WebGLRenderTarget(P.w, P.h, { type: THREE.UnsignedByteType, format: THREE.RGFormat, depthBuffer: true, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); }
    if (!this.mark(L)) return; this.depth.value = P.dt; r.setRenderTarget(this.rt); r.setClearColor(0x000000, 0); r.clear(true, true, false); const keep = []; for (const b of L) { keep.push(b.mesh, b.mesh.material); b.mesh.material = this.mask(b.mesh.material); this.scene.children.push(b.mesh); } r.render(this.scene, g.camera); for (let i = 0; i < keep.length; i += 2) keep[i].material = keep[i + 1]; this.scene.children.length = 0;
    const u = this.m.uniforms; u.tM.value = this.rt.texture; u.uPx.value.set(1 / P.w, 1 / P.h); u.uR.value = Math.max(1.2, 1.55 * uiFactor() * P.h / g.h); /* as wide on 1440 or 2160 lines as on 1080 */ if (col) u.uCol.value.set(...col); this.pass.run(this.m);
  }
  dispose() { this.rt?.dispose(); this.m.dispose(); }
}
