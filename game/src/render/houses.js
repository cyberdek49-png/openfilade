// Draws the civil buildings: one mesh each, made in the worker threads from plan and damage. Opens a building down to a storey, rebuilds it when shells have changed it, and adds furniture and small parts when the camera is close.
//   const H = new HouseLayer(gfx, bank, { season }); H.add(w.grid.buildings); await H.ready({x, y}, 260);   every frame: H.update();   H.cut(building, storey | undefined)
import * as THREE from 'three';
import { chain } from './bank.js';
const { hypot, min, max } = Math, LODS = [0, .16, .4, -.8], TALL = [0, .16, .4, -.45]; // with a spire, a turret or a minaret: finer from far away, or its tip is missing

export class HouseLayer {
  constructor(gfx, bank, { season = 'autumn' } = {}) { this.g = gfx; this.bank = bank; this.season = season; this.all = []; this.by = new Map(); this.frame = 0; this.mat = gfx.solid({ dirt: .3, snow: 1 }); this.lit = gfx.solid({ dirt: .3, snow: 1 }); this.lit.uniforms.uObjP.value.z = .55; this.group = new THREE.Group(); gfx.scene.add(this.group); this.near = 0; this.auto = null; }
  add(list) { for (const b of list) { if (this.by.has(b)) continue; const V = { b, ver: -1, want: 0, set: null, fine: null, fineVer: -1, open: undefined, mesh: null, r: hypot(b.hx, b.hy) + b.ns * 3, last: 0, busy: 0 }; this.by.set(b, V); this.all.push(V); this.box(V); } }
  // Walls and the shape of the roof until the real mesh is there
  box(V) { const g = this.g.geometry(stand(V.b)); V.mesh = new THREE.Mesh(g, this.mat); V.box = g; this.place(V); }
  place(V) { const b = V.b, m = V.mesh; m.position.set(b.x, b.z0, b.y); m.rotation.y = -b.dir; m.updateMatrixWorld(); this.group.add(m); this.g.cast(m); }
  job(V, lod) { const b = V.b; return { kind: 'civ', id: b.type, lods: lod ? /church|hall|tower|mosque|minaret|station|mill/.test(b.type) ? TALL : LODS : [0], args: { plan: b.plan, seed: b.seed, season: this.season, lod, damage: b.ver || b.dead ? { dwu: b.dwu, dwv: b.dwv, dc: b.dc, dr: b.dr, rub: b.rub } : null } }; }
  build(V, u) { const v = V.b.ver; if (V.busy) return V.p; V.busy = 1; return V.p = this.bank.load(V.job = this.job(V, 1), u, null).then(r => { V.busy = 0; const L = chain(r.parts.find(p => p.name === 'main').lods), old = V.set; V.set = { L, geo: [], ends: L.map(a => a.ends) }; V.ver = v; if (old) for (const g of old.geo) g?.dispose(); if (V.box) { V.box.dispose(); V.box = null; } if (V.b.ver !== v) this.build(V, 6); }).catch(e => { V.busy = 0; V.ver = v; console.warn('house', V.b.type, e.message); }); }
  detail(V) { const v = V.b.ver; if (V.fbusy) return; V.fbusy = 1; const dead = !!V.b.dead; /* a house that has been hit goes before one that only comes into view */ this.bank.load(this.job(V, 0), V.fine ? 7 : 2, null).then(r => { V.fbusy = 0; if (V.fine) V.fine.g.dispose(); const a = r.parts.find(p => p.name === 'main').lods[0]; V.fine = { g: this.g.geometry(a), ends: a.ends, dead }; V.fineVer = v; }).catch(() => { V.fbusy = 0; V.fineVer = v; }); }
  // Everything within r of the point is asked for first; resolves when that part is there
  ready(at, r = 260, on = () => {}) { const L = this.all.slice().sort((a, b) => hypot(a.b.x - at.x, a.b.y - at.y) - hypot(b.b.x - at.x, b.b.y - at.y)); let n = 0; const first = L.filter(V => hypot(V.b.x - at.x, V.b.y - at.y) < r), rest = L.slice(first.length); const p = Promise.all(first.map((V, i) => this.build(V, 5 - i * .001).then(() => on(++n / first.length)))); rest.forEach((V, i) => this.build(V, 1 - i * .001)); return p; }
  cut(b, storey) { const V = this.by.get(b); if (V) V.open = storey; }
  storey(b) { const V = this.by.get(b); return V && V.open !== undefined ? V.open : b.ns; }
  hover(b) { this.hov = b; }
  update() {
    this.frame++; const g = this.g, px = g.U.uPxM.value, lod = px > 15 ? 0 : px > 6 ? 1 : px > 3.2 ? 2 : 3, v = g.view, reach = .5 * hypot(v.span * g.w / g.h, v.span * 1.74); const F = 26;
    for (const V of this.all) {
      const b = V.b; if (!V.set) { if (this.frame % 10 === 0 && V.want < 4 && V.job && hypot(b.x - v.x, b.y - v.z) < reach + V.r) { V.want = 4; this.bank.raise(V.job, 4); } continue; } /* what is in the picture is made first */ const d = hypot(b.x - v.x, b.y - v.z), nearBy = d < reach + V.r, open = V.open !== undefined && V.open < b.ns, close = (px > 22 || open && px > 9) && nearBy; V.d = d; let G, ends;
      if (close && V.fineVer !== b.ver) this.detail(V); if (b.ver !== V.ver && !V.busy) this.build(V, close && V.fine ? 3 : 7);
      // Seen from close by, the finely made house stays until the new one with the damage is there: under steady fire the coarse one would show all the time. Only a house that has come down changes at once
      if (V.fine && close && (V.fineVer >= V.ver || !b.dead || V.fine.dead)) { G = V.fine.g; ends = V.fine.ends; V.last = this.frame; } else { G = V.set.geo[lod] ||= g.geometry(V.set.L[lod]); ends = V.set.ends[lod]; }
      if (V.mesh.geometry !== G) V.mesh.geometry = G; const s = V.open === undefined ? b.ns : max(0, min(b.ns, V.open)); G.setDrawRange(0, ends ? ends[s] : Infinity); const m = this.hov === b ? this.lit : this.mat; if (V.mesh.material !== m) V.mesh.material = m;
    }
    if (this.frame % 60 === 0) { const L = this.all.filter(V => V.fine && this.frame - V.last > 90).sort((a, b) => a.last - b.last); let n = this.all.reduce((k, V) => k + (V.fine ? 1 : 0), 0); for (const V of L) { if (n <= F) break; V.fine.g.dispose(); V.fine = null; V.fineVer = -1; n--; } }
  }
  dispose() { for (const V of this.all) { this.g.uncast(V.mesh); V.box?.dispose(); V.fine?.g.dispose(); if (V.set) for (const q of V.set.geo) q?.dispose(); } this.group.removeFromParent(); this.mat.dispose(); this.lit.dispose(); this.all.length = 0; this.by.clear(); }
}
function stand(b) { // walls without a floor and a plain roof in the shape of the real one
  const R = b.plan?.roof || {}, v = R.axis === 'v', X = v ? b.hy : b.hx, Z = v ? b.hx : b.hy, e = b.ns * 3, k = b.flat || !(R.pitch > .15) ? 0 : min(5, R.pitch * Z), i = R.kind === 'hip' ? min(X, Z) * .9 : 0, o = k ? .4 : 0, A = X + o, B = Z + o, r = e + k, F = [];
  const quad = (a, b, c, P, roof) => { const l = hypot(a, b, c); F.push([a / l, b / l, c / l, P, roof]); }; quad(1, 0, 0, [X, 0, Z, X, 0, -Z, X, e, -Z, X, e, Z]); quad(-1, 0, 0, [-X, 0, -Z, -X, 0, Z, -X, e, Z, -X, e, -Z]); quad(0, 0, 1, [-X, 0, Z, X, 0, Z, X, e, Z, -X, e, Z]); quad(0, 0, -1, [X, 0, -Z, -X, 0, -Z, -X, e, -Z, X, e, -Z]);
  if (!k) quad(0, 1, 0, [-X, e, Z, X, e, Z, X, e, -Z, -X, e, -Z], 1); else { quad(0, B, k, [-A, e, B, A, e, B, A - i, r, 0, i - A, r, 0], 1); quad(0, B, -k, [A, e, -B, -A, e, -B, i - A, r, 0, A - i, r, 0], 1); quad(k, i, 0, [A, e, B, A, e, -B, A - i, r, 0, A - i, r, 0], i); quad(-k, i, 0, [-A, e, -B, -A, e, B, i - A, r, 0, i - A, r, 0], i); }
  const pos = [], nor = [], uv = [], col = [], lay = [], idx = []; F.forEach(([a, b, c, P, roof], f) => { const n = f * 4; for (let j = 0; j < 12; j += 3) { const [x, y, z] = P.slice(j, j + 3); pos.push(...(v ? [z, y, -x] : [x, y, z])); nor.push(...(v ? [c, b, -a] : [a, b, c]).map(q => Math.round(q * 127)), 0); uv.push((a ? z : x) / 3.6, (roof && b ? z : y) / 3.6); col.push(...(roof ? [64, 54, 47] : [98, 94, 86]), 230); lay.push(0); } idx.push(n, n + 1, n + 2, n, n + 2, n + 3); });
  return { pos: new Float32Array(pos), nor: new Int8Array(nor), uv: new Float32Array(uv), col: new Uint8Array(col), lay: new Uint8Array(lay), idx: new Uint16Array(idx) };
}
