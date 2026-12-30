// Species sheet for plants.   node tools/view.mjs art/nature/index.js maple,oak --viewer foliage --light autumn|winter|desert|summer [--span 40] [--views sheet,close,turn] [--args '{"act":"fall|burn|crush|blast|fade","t":1.2}']
// Every listed plant stands in a row with its first variants on plain ground; without ids all plants of the theme are shown.
import * as THREE from 'three';
import { Gfx } from '../render/gfx.js';
import { loadTextures } from '../render/textures.js';
import { Terrain } from '../render/terrain.js';
import { Foliage } from '../render/foliage.js';
import { LIGHTS } from '../render/light.js';
import { K, STATICS } from '../sim/statics.js';
import { PLANTS } from '../art/nature/index.js';
const cfg = JSON.parse(decodeURIComponent(location.hash.slice(1) || '%7B%7D')), cv = document.getElementById('c'); cv.width = cfg.w || 1280; cv.height = cfg.h || 720; cv.style.width = cv.width + 'px'; cv.style.height = cv.height + 'px';
try {
  const g = new Gfx(cv, { quality: cfg.quality || 'high', preserve: true, pixelRatio: 1 }); g.resize(cv.width, cv.height); await loadTextures(g); const light = cfg.light || 'autumn', theme = light.replace('dusk_', ''), args = cfg.args || {}, cols = args.cols || 6, gap = args.gap || 11, ids = cfg.ids || PLANTS.filter(id => theme === 'desert' ? ['palm', 'olive', 'bush', 'hedge', 'shrub_dry', 'reeds'].includes(id) : !['palm', 'olive'].includes(id));
  // flat test ground of one kind
  const C = 96, N = C * 4, N2 = N / 2, size = N * .6, X = [], Y = [], Q = [], At = [], Sc = [], mid = size / 2; ids.forEach((id, r) => { const low = STATICS[K[id]].h < 3, step = id === 'hedge' ? 2.4 : low ? 4 : gap; for (let c = 0; c < (low ? Math.round(cols * gap / step) : cols); c++) { X.push(mid + (c + .5) * step - cols * gap / 2); Y.push(mid + (r - (ids.length - 1) / 2) * gap); Q.push(K[id]); At.push(id === 'hedge' ? 0 : c * 1.7 + r); Sc.push(1); } });
  // u runs along the screen, v into it: rows are turned to the camera
  const s2 = Math.SQRT1_2, st = { n: X.length, k: Uint8Array.from(Q), x: new Float32Array(X.length), y: new Float32Array(X.length), a: Float32Array.from(At), s: Float32Array.from(Sc) }; for (let i = 0; i < st.n; i++) { const u = X[i] - mid, v = (Y[i] - mid) * (args.deep || 1.5); st.x[i] = mid + (u * s2 + v * s2); st.y[i] = mid + (-u * s2 + v * s2); if (st.k[i] === K.hedge) st.a[i] = -Math.PI / 4; }
  const map = { theme, size, C, N, N2, H: new Float32Array((C + 1) ** 2), surf: new Uint8Array(N2 * N2).fill(args.surf || 0), fdir: new Uint8Array(C * C), roadD: new Uint8Array(N2 * N2).fill(255), roadK: new Uint8Array(N2 * N2), rivers: [], waterLevel: -1.05, statics: st, hAt: () => 0, buildings: [], towns: [] };
  g.setLight(LIGHTS[light]); const terrain = new Terrain(g, map), f = new Foliage(g, map, undefined, { terrain }); window.__f = { g, f, map, terrain, THREE }; const n = st.n;
  if (args.act) { const dir = i => { const a = .6 + i * .5; return [Math.cos(a), Math.sin(a)]; }; if (args.act === 'blast') f.blast(mid, mid, args.r || 12, 1); else if (args.act !== 'fade') for (let i = 0; i < n; i++) if (i % 2 === 0) f.changed(i, { fall: 'blast', burn: 'fire', crush: 'crush' }[args.act], ...dir(i)); for (let t = 0; t < (args.t ?? 1); t += 1 / 60) f.update(1 / 60); if (args.act === 'fade') f.fade([[mid, mid, 4]]); }
  // key: 1 = nothing but the plants on plain magenta, for measuring colours
  if (args.key) { terrain.group.visible = false; f.cover.mesh.visible = false; f.cover.update = () => { f.cover.mesh.visible = false; }; const m = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0, 0, .30) })); m.position.set(mid, -.02, mid); g.scene.add(m); }
  const drawn = () => { const a = { ...g.renderer.info.render }; return a; };
  window.__view = v => { const k = v.fit ? Math.max(ids.length * gap * .95, cols * gap / (cv.width / cv.height)) * .95 * v.fit / 1.15 : v.span; g.setView({ x: mid + (args.x || 0), z: mid + (args.z || 0), y: args.y ?? 2.5, span: cfg.span || args.span || k, yaw: v.yaw ?? 45, pitch: v.pitch ?? 35.264 }); f.update(0); g.render(.016); window.__info.last = drawn(); return cv.toDataURL('image/png'); };
  window.__info = { ids, plants: n, tris: f.info }; window.__ready = true;
} catch (e) { window.__fail = String(e.stack || e); }
