// Draws the civil buildings: one mesh each, made in the worker threads from plan and damage. Opens a building down to a storey, rebuilds it when shells have changed it, and adds furniture and small parts when the camera is close.
//   const H = new HouseLayer(gfx, bank, { season }); H.add(w.grid.buildings); await H.ready({x, y}, 260);   every frame: H.update();   H.cut(building, storey | undefined)
import * as THREE from 'three';
import { chain } from './bank.js';
const { hypot, min, max } = Math, LODS = [0, .16, .4, -.8], TALL = [0, .16, .4, -.45]; // with a spire, a turret or a minaret: finer from far away, or its tip is missing

export class HouseLayer {
  constructor(gfx, bank, { season = 'autumn' } = {}) { this.g = gfx; this.bank = bank; this.season = season; this.all = []; this.by = new Map(); this.frame = 0; this.mat = gfx.solid({ dirt: .3, snow: 1 }); this.lit = gfx.solid({ dirt: .3, snow: 1 }); this.lit.uniforms.uObjP.value.z = .55; this.group = new THREE.Group(); gfx.scene.add(this.group); this.near = 0; this.auto = null; }
  add(list) { for (const b of list) { if (this.by.has(b)) continue; const V = { b, ver: -1, want: 0, set: null, fine: null, fineVer: -1, open: undefined, mesh: null, r: hypot(b.hx, b.hy) + b.ns * 3, last: 0, busy: 0 }; this.by.set(b, V); this.all.push(V); this.box(V); } }
  // Plain block in the building's outline until the real mesh is there
  box(V) { const b = V.b, h = b.ns * 3 + (b.flat ? .4 : 2), g = this.g.geometry(slab(b.hx, h, b.hy)); V.mesh = new THREE.Mesh(g, this.mat); V.box = g; this.place(V); }
  place(V) { const b = V.b, m = V.mesh; m.position.set(b.x, b.z0, b.y); m.rotation.y = -b.dir; m.updateMatrixWorld(); this.group.add(m); this.g.cast(m); }
  job(V, lod) { const b = V.b; return { kind: 'civ', id: b.type, lods: lod ? /church|hall|tower|mosque|minaret|station|mill/.test(b.type) ? TALL : LODS : [0], args: { plan: b.plan, seed: b.seed, season: this.season, lod, damage: b.ver || b.dead ? { dwu: b.dwu, dwv: b.dwv, dc: b.dc, dr: b.dr, rub: b.rub } : null } }; }
  build(V, u) { const v = V.b.ver; if (V.busy) return V.p; V.busy = 1; return V.p = this.bank.load(this.job(V, 1), u, null).then(r => { V.busy = 0; const L = chain(r.parts.find(p => p.name === 'main').lods), old = V.set; V.set = { L, geo: [], ends: L.map(a => a.ends) }; V.ver = v; if (old) for (const g of old.geo) g?.dispose(); if (V.box) { V.box.dispose(); V.box = null; } if (V.b.ver !== v) this.build(V, 6); }).catch(e => { V.busy = 0; V.ver = v; console.warn('house', V.b.type, e.message); }); }
  detail(V) { const v = V.b.ver; if (V.fbusy) return; V.fbusy = 1; const dead = !!V.b.dead; /* a house that has been hit goes before one that only comes into view */ this.bank.load(this.job(V, 0), V.fine ? 7 : 2, null).then(r => { V.fbusy = 0; if (V.fine) V.fine.g.dispose(); const a = r.parts.find(p => p.name === 'main').lods[0]; V.fine = { g: this.g.geometry(a), ends: a.ends, dead }; V.fineVer = v; }).catch(() => { V.fbusy = 0; V.fineVer = v; }); }
  // Everything within r of the point is asked for first; resolves when that part is there
  ready(at, r = 260, on = () => {}) { const L = this.all.slice().sort((a, b) => hypot(a.b.x - at.x, a.b.y - at.y) - hypot(b.b.x - at.x, b.b.y - at.y)); let n = 0; const first = L.filter(V => hypot(V.b.x - at.x, V.b.y - at.y) < r), rest = L.slice(first.length); const p = Promise.all(first.map((V, i) => this.build(V, 5 - i * .001).then(() => on(++n / first.length)))); rest.forEach((V, i) => this.build(V, 1 - i * .001)); return p; }
  cut(b, storey) { const V = this.by.get(b); if (V) V.open = storey; }
  storey(b) { const V = this.by.get(b); return V && V.open !== undefined ? V.open : b.ns; }
  hover(b) { this.hov = b; }
  update() {
    this.frame++; const g = this.g, px = g.U.uPxM.value, lod = px > 15 ? 0 : px > 6 ? 1 : px > 3.2 ? 2 : 3, v = g.view, reach = .5 * hypot(v.span * g.w / g.h, v.span * 1.74); const F = 26;
    for (const V of this.all) {
      const b = V.b; if (!V.set) continue; const d = hypot(b.x - v.x, b.y - v.z), nearBy = d < reach + V.r, open = V.open !== undefined && V.open < b.ns, close = (px > 22 || open && px > 9) && nearBy; V.d = d; let G, ends;
      if (close && V.fineVer !== b.ver) this.detail(V); if (b.ver !== V.ver && !V.busy) this.build(V, close && V.fine ? 3 : 7);
      // Seen from close by, the finely made house stays until the new one with the damage is there: under steady fire the coarse one would show all the time. Only a house that has come down changes at once
      if (V.fine && close && (V.fineVer >= V.ver || !b.dead || V.fine.dead)) { G = V.fine.g; ends = V.fine.ends; V.last = this.frame; } else { G = V.set.geo[lod] ||= g.geometry(V.set.L[lod]); ends = V.set.ends[lod]; }
      if (V.mesh.geometry !== G) V.mesh.geometry = G; const s = V.open === undefined ? b.ns : max(0, min(b.ns, V.open)); G.setDrawRange(0, ends ? ends[s] : Infinity); const m = this.hov === b ? this.lit : this.mat; if (V.mesh.material !== m) V.mesh.material = m;
    }
    if (this.frame % 60 === 0) { const L = this.all.filter(V => V.fine && this.frame - V.last > 90).sort((a, b) => a.last - b.last); let n = this.all.reduce((k, V) => k + (V.fine ? 1 : 0), 0); for (const V of L) { if (n <= F) break; V.fine.g.dispose(); V.fine = null; V.fineVer = -1; n--; } }
  }
  dispose() { for (const V of this.all) { this.g.uncast(V.mesh); V.box?.dispose(); V.fine?.g.dispose(); if (V.set) for (const q of V.set.geo) q?.dispose(); } this.group.removeFromParent(); this.mat.dispose(); this.lit.dispose(); this.all.length = 0; this.by.clear(); }
}
function slab(x, h, z) { // box without a bottom, wall colour from the plaster layer
  const F = [[1, 0, 0, [x, 0, z, x, 0, -z, x, h, -z, x, h, z]], [-1, 0, 0, [-x, 0, -z, -x, 0, z, -x, h, z, -x, h, -z]], [0, 0, 1, [-x, 0, z, x, 0, z, x, h, z, -x, h, z]], [0, 0, -1, [x, 0, -z, -x, 0, -z, -x, h, -z, x, h, -z]], [0, 1, 0, [-x, h, z, x, h, z, x, h, -z, -x, h, -z]]], pos = [], nor = [], uv = [], col = [], lay = [], idx = [];
  F.forEach(([a, b, c, P], f) => { const n = f * 4; pos.push(...P); for (let i = 0; i < 4; i++) { nor.push(a * 127, b * 127, c * 127, 0); uv.push((i === 1 || i === 2 ? 1 : 0) * 2, i > 1 ? h / 3.6 : 0); col.push(118, 116, 110, 230); lay.push(0); } idx.push(n, n + 1, n + 2, n, n + 2, n + 3); }); return { pos: new Float32Array(pos), nor: new Int8Array(nor), uv: new Float32Array(uv), col: new Uint8Array(col), lay: new Uint8Array(lay), idx: new Uint16Array(idx) };
}
