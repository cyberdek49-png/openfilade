// Loads the material layers into two texture arrays (RGB colour + height in alpha) and the foliage atlas.
import * as THREE from 'three';
import { GROUND, SOLID, GROUND_SIZE, SOLID_SIZE, FOLIAGE, FOLIAGE_COLS } from '../art/mats.js';

import { compose } from './texcompose.js';
import { cutLeaves, leafPicture } from './leafart.js';
import { depot } from '../depot.js';
const DEV = typeof __VERSION__ !== 'string';
let W = null, jobs = new Map(), next = 1;
// one worker thread for all packs; if it can not be started or fails, the page does the work itself
function worker() { if (W !== null) return W; try { W = new Worker(DEV ? '/bundle/render/texworker.js' : new URL('texworker.js', import.meta.url).href, { type: 'module' }); W.onmessage = e => { const m = e.data, j = jobs.get(m.id); if (!j) return; if (m.tick) { j.tick?.(); return; } jobs.delete(m.id); m.error ? j.no(new Error(m.error)) : j.ok(m); }; W.onerror = () => { const L = [...jobs.values()]; jobs.clear(); W = false; L.forEach(j => j.no(new Error('no worker'))); }; } catch { W = false; } return W; }
const away = (base, kind, out, tick) => new Promise((ok, no) => { const w = worker(); if (!w) { no(new Error('no worker')); return; } const id = next++; jobs.set(id, { ok, no, tick }); w.postMessage({ id, base, kind, out, depot: depot() }); });
async function arrayFrom(base, kind, out, { means = [], aniso = 8, onProgress } = {}) {
  let r; try { r = await away(base, kind, out, onProgress); } catch { r = await compose(base, kind, out, onProgress); } means.push(...r.means); return tex3(r.data, out, kind.layers.length, aniso);
}
function tex3(data, S, n, aniso) {
  const t = new THREE.DataArrayTexture(data, S, S, n); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true;
  t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; return t;
}
// Flat noisy stand-ins, used when the texture files are missing.
function fallback(list, S, colours) {
  const n = list.length, d = new Uint8Array(S * S * 4 * n); let s = 99; const r = () => { s = (s * 1103515245 + 12345) >>> 0; return (s >>> 16 & 255) / 255; };
  for (let l = 0; l < n; l++) { const c = colours[list[l][0]] || [150, 145, 135], g = Array.from({ length: 33 * 33 }, r); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const X = x / S * 32, Y = y / S * 32, i = X | 0, j = Y | 0, a = X - i, b = Y - j, G = (p, q) => g[(p % 32) + (q % 32) * 33], v = (G(i, j) * (1 - a) + G(i + 1, j) * a) * (1 - b) + (G(i, j + 1) * (1 - a) + G(i + 1, j + 1) * a) * b, k = 0.75 + 0.4 * v + 0.12 * r(), o = (l * S * S + y * S + x) * 4; d[o] = Math.min(255, c[0] * k); d[o + 1] = Math.min(255, c[1] * k); d[o + 2] = Math.min(255, c[2] * k); d[o + 3] = 255 * v; } }
  return tex3(d, S, n, 4);
}
const COL = { grass_autumn: [150, 140, 60], grass_green: [100, 125, 55], grass_dry: [170, 150, 90], forest_floor: [120, 85, 50], field_furrow: [95, 72, 50], field_crop: [170, 145, 80], dirt: [120, 95, 68], mud: [75, 60, 45], gravel: [140, 132, 120], asphalt: [95, 95, 97], concrete_slab: [165, 162, 152], snow: [228, 232, 240], snow_patchy: [200, 196, 185], snow_trampled: [190, 185, 180], sand: [205, 170, 120], sand_ripple: [212, 178, 128], rock: [130, 125, 118], scorch: [35, 32, 30],
  plaster: [215, 212, 205], plaster_cracked: [205, 200, 190], panel: [200, 197, 188], concrete: [190, 188, 180], concrete_broken: [160, 155, 148], brick_red: [150, 80, 60], brick_white: [215, 210, 200], wood_paint: [205, 205, 205], wood_old: [135, 118, 98], wood_new: [185, 150, 100], roof_slate: [190, 190, 190], roof_tile: [205, 200, 195], roof_metal: [205, 205, 205], roof_bitumen: [85, 85, 85], metal_bare: [110, 110, 112], rubber: [38, 38, 38], track: [80, 75, 70], glass: [40, 50, 58], glass_lit: [255, 200, 120], sandbag: [175, 155, 115], burlap: [205, 190, 155], hesco: [190, 175, 140],
  camo_west: [88, 95, 68], camo_east: [82, 90, 62], camo_rebel: [150, 135, 95], camo_desert: [190, 165, 120], camo_winter: [205, 210, 210], cloth_west: [110, 105, 78], cloth_east: [92, 102, 72], cloth_rebel: [190, 180, 160], cloth_snow: [228, 230, 235], gear: [180, 175, 160], skin: [205, 155, 125], spoil: [110, 85, 60], trench_wall: [105, 82, 58], duckboard: [120, 95, 68], net: [95, 100, 65], rubble: [150, 135, 120], bark: [95, 78, 62], bark_birch: [215, 212, 205], hay: [205, 175, 95] };

// Leaf drawings for the plants of one map (foliage.js leavesOf), cut out by a worker of its own while the page goes on: the large picture (63 MB) never comes here. null: the card has them already
const TEX = 'assets/tex/', whole = base => new URL(base, globalThis.document?.baseURI || location.href).href; // the worker sits somewhere else
export async function leavesFor(gfx, need, snow) {
  const old = gfx._leaf; if (gfx.leaves || old && old.snow === snow && need.every(c => old.at[c] !== undefined)) return null; const base = gfx.texBase || whole(TEX);
  try { return await new Promise((ok, no) => { const w = new Worker(DEV ? '/bundle/render/texworker.js' : new URL('texworker.js', import.meta.url).href, { type: 'module' }); w.onmessage = e => { w.terminate(); e.data.error ? no(new Error(e.data.error)) : ok(e.data); }; w.onerror = () => { w.terminate(); no(new Error('no worker')); }; w.postMessage({ id: 0, base, need, snow, depot: depot() }); }); } catch { /* then here */ }
  let im = null; try { im = await leafPicture(base); } catch (e) { console.info('foliage: stand-in (' + e.message + ')'); } return cutLeaves(im, need, snow);
}
// leaves: keep the large picture of leaves in the page, for benches that make plants without the view (view.js asks for its drawings itself)
export async function loadTextures(gfx, base = TEX, { half = false, onProgress, leaves = true } = {}) {
  const U = gfx.U, an = Math.min(gfx.q.aniso, gfx.renderer.capabilities.getMaxAnisotropy());
  base = gfx.texBase = whole(base);
  let man = null; try { const r = await fetch(base + 'manifest.json'); if (r.ok) man = await r.json(); } catch {}
  const total = GROUND.length + SOLID.length + 1; let done = 0; const tick = () => onProgress?.(++done / total);
  const means = gfx.means = { ground: [], solid: [] }, todo = [
    (async () => { try { U.uGround.value = await arrayFrom(base, man.ground, half ? GROUND_SIZE / 2 : GROUND_SIZE, { aniso: an, onProgress: tick, means: means.ground }); if (man.ground.range) man.ground.range.forEach((k, i) => { U.uRg.value[i] = k || 1; }); } catch (e) { console.info('ground textures: stand-ins (' + e.message + ')'); U.uGround.value = fallback(GROUND, 128, COL); } })(),
    (async () => { try { U.uSolid.value = await arrayFrom(base, man.solid, half ? SOLID_SIZE / 2 : SOLID_SIZE, { aniso: an, onProgress: tick, means: means.solid }); } catch (e) { console.info('solid textures: stand-ins (' + e.message + ')'); U.uSolid.value = fallback(SOLID, 128, COL); } })(),
    leaves && (async () => { try { gfx.leaves = await leafPicture(base); /* foliage.js cuts its own pictures out of it, the card never sees it */ } catch (e) { console.info('foliage: stand-in (' + e.message + ')'); const n = 16, d = new Uint8Array(n * n * 4).fill(255); for (let i = 0; i < n * n; i++) { d[i * 4] = 150; d[i * 4 + 1] = 120; d[i * 4 + 2] = 40; d[i * 4 + 3] = (i * 7919 % 13) > 3 ? 255 : 0; } gfx.leaves = { data: d, width: n, height: n }; } tick(); })(),
  ];
  await Promise.all(todo); if (W) { W.terminate(); W = null; } return man;
}
// Texture-coordinate rectangle of a foliage atlas cell: [u0, v0, u1, v1], v downwards as stored.
export function foliageCell(name) { const i = FOLIAGE.indexOf(name), rows = Math.ceil(FOLIAGE.length / FOLIAGE_COLS), c = i % FOLIAGE_COLS, r = Math.floor(i / FOLIAGE_COLS), e = 0.004; return [(c + e) / FOLIAGE_COLS, (r + e) / rows, (c + 1 - e) / FOLIAGE_COLS, (r + 1 - e) / rows]; }
