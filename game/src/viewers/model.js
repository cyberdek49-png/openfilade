// Model viewer for artists: shows one model (or a vehicle assembled from its parts) on ground, with the game's own light and materials.
import * as THREE from 'three';
import { LIGHTS as GL } from '../render/light.js';
import { Gfx } from '../render/gfx.js';
import { loadTextures } from '../render/textures.js';
import { M, G, TEAM } from '../art/mats.js';
import { bakeAO } from '../art/kit.js';

const cfg = JSON.parse(decodeURIComponent(location.hash.slice(1) || '%7B%7D'));
const OX = 200; // the model stands in the middle of a 400 m map
const cv = document.getElementById('c'); cv.width = cfg.w || 640; cv.height = cfg.h || 480; cv.style.width = cv.width + 'px'; cv.style.height = cv.height + 'px';
const g = new Gfx(cv, { quality: cfg.quality || 'high', preserve: true, pixelRatio: 1 }); g.resize(cv.width, cv.height);
export const LIGHTS = { ...GL, day: GL.autumn, dusk: GL.dusk_autumn };
g.U.uMap.value.set(400, 400, 1 / 400, 1 / 400); g.setLight(LIGHTS[cfg.light || 'day']); if (cfg.light === 'dusk') g.U.uCloud.value = 0;
const ground = new THREE.Mesh(new THREE.PlaneGeometry(520, 520).rotateX(-Math.PI / 2).translate(OX, 0, OX), g.custom({ vertex: 'out vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragment: 'uniform sampler2DArray uGround; uniform float uL; in vec3 vW; out vec4 o; void main(){ vec4 t = texture(uGround, vec3(vW.xz / 9.0, uL)); vec3 N = vec3(0.0, 1.0, 0.0); o = vec4(shade(t.rgb, N, uViewDir, vW, 0.95, 0.0, 1.0, shadowAt(vW, N), 0.0), 1.0); }', uniforms: { uL: { value: G[cfg.ground || (cfg.light === 'winter' ? 'snow' : cfg.light === 'desert' ? 'sand' : 'grass_autumn')] } } }));
g.scene.add(ground);

function meshOf(model, o = {}) { const geo = g.geometry(model), hasP = !!geo.attributes.aPiv, mat = g.solid({ pivot: hasP, dirt: cfg.dirt ?? (o.dirt || 0), paint: M[cfg.paint || (cfg.light === 'winter' ? 'camo_winter' : 'camo_west')], double: !!cfg.double, snow: cfg.snow ?? 1 }); mat.uniforms.uObjP.value.y = cfg.burn || 0; const tc = TEAM[cfg.side ?? { camo_east: 1, camo_rebel: 2 }[cfg.paint] ?? 0]; mat.uniforms.uTeam.value.set(...tc); const m = new THREE.Mesh(geo, mat); g.cast(m); return m; }
// Assembles {parts: {hull, turret, gun}, mounts: {turret: [x,y,z], gun: [x,y,z] relative to its parent}, parents: {gun: 'turret'}}
function ao(v) { // same vertex occlusion as the offline baker, with fewer rays
  if (cfg.noao) return; if (v.pos) return bakeAO([v], { rays: 12 }); const at = k => { const p = v.parents?.[k] || (k === 'hull' ? null : k === 'gun' && v.parts.turret ? 'turret' : 'hull'), o = v.mounts?.[k] || [0, 0, 0], q = p && v.parts[p] ? at(p) : [0, 0, 0]; return [o[0] + q[0], o[1] + q[1], o[2] + q[2]]; };
  bakeAO(Object.keys(v.parts).map(k => ({ model: v.parts[k], at: at(k) })), { rays: 12 });
}
export function assemble(v) {
  ao(v); if (v.pos) return meshOf(v); const nodes = {}, root = new THREE.Group();
  for (const [k, m] of Object.entries(v.parts)) { const n = nodes[k] = new THREE.Group(); n.add(meshOf(m, { dirt: v.dirt ?? .5 })); }
  for (const k of Object.keys(nodes)) { const p = v.parents?.[k] || (k === 'hull' ? null : k === 'gun' && nodes.turret ? 'turret' : 'hull'), at = v.mounts?.[k] || [0, 0, 0]; nodes[k].position.set(...at); (p && nodes[p] ? nodes[p] : root).add(nodes[k]); }
  if (cfg.turret && nodes.turret) nodes.turret.rotation.y = -cfg.turret * Math.PI / 180; if (cfg.elev && nodes.gun) nodes.gun.rotation.z = cfg.elev * Math.PI / 180; return root;
}
await loadTextures(g);
const mod = await import('/bundle/' + cfg.mod), table = mod[cfg.table || 'MODELS'] || mod.VEHICLES || mod.default, ids = cfg.ids || (cfg.id ? [cfg.id] : Object.keys(table)); let x = 0; const info = [];
for (const id of ids) { const v = typeof table[id] === 'function' ? table[id](cfg.args) : table[id]; if (!v) throw new Error('no model ' + id + '; have ' + Object.keys(table)); const o = assemble(v), b = new THREE.Box3().setFromObject(o), s = b.getSize(new THREE.Vector3()); const n = v.pos ? v.tris : Object.values(v.parts).reduce((a, m) => a + m.tris, 0); info.push({ id, tris: n, size: s.toArray().map(q => +q.toFixed(2)) }); if (ids.length > 1) { o.position.z += x + s.z / 2 - (b.min.z + b.max.z) / 2 ; x += s.z + (cfg.gap ?? 1.5); } o.position.x += OX; o.position.z += OX; g.scene.add(o); }
g.scene.updateMatrixWorld(true); const box = new THREE.Box3(); g.scene.children.forEach(c => { if (c !== ground) box.expandByObject(c); }); const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
window.__info = info;
window.__view = v => { g.setView({ x: v.x ?? c.x, y: v.y ?? c.y, z: v.z ?? c.z, span: v.span || Math.max(size.x, size.y, size.z) * (v.fit || 1.15), yaw: v.yaw ?? 45, pitch: v.pitch ?? 35.264 }); g.render(0.016); g.render(0.0); return cv.toDataURL('image/png'); };
window.__ready = true;
