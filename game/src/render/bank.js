// Model store: asks worker threads for finished meshes, keeps them, and draws many copies of one part with one call.
//   const bank = new ModelBank(gfx);  const m = await bank.load({ kind: 'veh', id: 'leopard2', lods: [0, .05, .12, .3] }, 5);   // 5 = urgency, higher goes first
//   const b = new Batch(gfx, m.parts[0].lods, 16, { pivot: true });   b.begin(lod); b.add(matrix, p, q, t); b.end();
import * as THREE from 'three';
import { LAYER_SHADOW } from './gfx.js';

const DEV = typeof __VERSION__ !== 'string'; // set by tools/build.mjs
export class ModelBank {
  constructor({ workers = Math.max(1, Math.min(4, (globalThis.navigator?.hardwareConcurrency || 4) - 1)), url = DEV ? '/bundle/render/artworker.js' : new URL('artworker.js', import.meta.url).href } = {}) {
    this.cache = new Map(); this.queue = []; this.wait = new Map(); this.n = 1; this.done = 0; this.asked = 0; this.pool = []; this.local = 0; this.url = url; this.ok = false;
    for (let i = 0; i < workers; i++) this.spawn();
  }
  spawn() {
    let w; try { w = new Worker(this.url, { type: 'module' }); } catch { this.local = 1; return; } w.job = 0;
    w.onmessage = e => { const { n, r, err } = e.data; this.ok = true; if (!n) { this.next(w); return; } const p = this.wait.get(n); this.wait.delete(n); w.job = 0; this.done++; if (p) err ? p.no(new Error(err)) : p.yes(r); this.next(w); };
    w.onerror = e => { e.preventDefault?.(); const i = this.pool.indexOf(w); if (i >= 0) this.pool.splice(i, 1); const p = w.job && this.wait.get(w.job); if (p) this.queue.unshift(p.q); w.terminate(); if (!this.pool.length) { console.warn('no worker threads for models: ' + (e.message || this.url)); this.local = 1; this.run(); } };
    this.pool.push(w);
  }
  // Same job, same promise. key = null: do not keep (buildings with their own damage).
  load(job, urgency = 0, key = JSON.stringify([job.kind, job.id, job.args, job.lods])) {
    const c = key && this.cache.get(key); if (c) { if (c.q && urgency > c.q.u) c.q.u = urgency; return c.p; } const q = { n: this.n++, job, u: urgency }; this.asked++;
    const p = new Promise((yes, no) => this.wait.set(q.n, { yes, no, q })); if (key) { this.cache.set(key, { p, q }); p.then(() => { const o = this.cache.get(key); if (o) o.q = null; }, () => this.cache.delete(key)); } p.catch(() => {});
    this.queue.push(q); if (this.local) this.run(); else for (const w of this.pool) if (!w.job && this.ok) { this.next(w); break; } return p;
  }
  pick() { let b = -1; for (let i = 0; i < this.queue.length; i++) if (b < 0 || this.queue[i].u > this.queue[b].u) b = i; return b < 0 ? null : this.queue.splice(b, 1)[0]; }
  next(w) { if (w.job) return; const q = this.pick(); if (!q) return; w.job = q.n; w.postMessage({ n: q.n, job: q.job }); }
  // Without worker threads: one model after the other on the page, with pauses so that it can draw
  async run() { if (this.busy) return; this.busy = 1; const { buildArt } = await import('./artbuild.js'); for (let q; (q = this.pick());) { const p = this.wait.get(q.n); this.wait.delete(q.n); try { p.yes(await buildArt(q.job)); } catch (e) { p.no(e); } this.done++; await new Promise(r => setTimeout(r, 0)); } this.busy = 0; }
  // A job that waits is wanted sooner: its place is in the picture now
  raise(job, u) { const q = this.queue.find(q => q.job === job); if (q && q.u < u) q.u = u; }
  // Nobody needs this model any more: the next one who asks for it has it made anew
  drop(job) { this.cache.delete(JSON.stringify([job.kind, job.id, job.args, job.lods])); }
  get left() { return this.queue.length + this.wait.size; }
  dispose() { for (const w of this.pool) w.terminate(); this.pool.length = 0; }
}

// lods as they come from artbuild ('same' = use the finer one before)
export const chain = lods => { const o = []; for (const a of lods) o.push(a === 'same' ? o[o.length - 1] : a); return o; };
// The drawing level for the present zoom: device pixels per metre -> index into [full, 5 cm, 12 cm, 30 cm, half a metre (most of the map in the picture)]
export const lodOf = (pxm, n = 5) => Math.min(n - 1, pxm > 30 ? 0 : pxm > 13 ? 1 : pxm > 6 ? 2 : pxm > 3.6 ? 3 : 4);

// Many copies of one part. All levels of detail share the same list of places.
export class Batch {
  constructor(gfx, lods, cap = 8, opts = {}) {
    this.gfx = gfx; this.opts = opts; this.lods = chain(lods); this.cap = cap; this.n = 0; this.lod = 0; this.geo = []; const m = new Float32Array(cap * 16);
    this.at = { m: null, iP: null, iQ: null, iT: null }; this.mat = opts.material || gfx.solid({ inst: true, pivot: !!this.lods[0].piv, share: true, ...opts }); this.mesh = new THREE.InstancedMesh(this.geom(0), this.mat, cap); this.mesh.instanceMatrix = new THREE.InstancedBufferAttribute(m, 16); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.arrays(cap);
    this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.count = 0; this.mesh.visible = false; (opts.scene || gfx.scene).add(this.mesh); if (opts.shadow !== false) gfx.cast(this.mesh);
  }
  geom(i) { const a = this.lods[i], j = this.lods.indexOf(a); if (!this.geo[j]) { this.geo[j] = this.gfx.geometry(a); if (this.at.iP) this.bind(this.geo[j]); } return this.geo[j]; }
  bind(g) { for (const n of ['iP', 'iQ', 'iT']) g.setAttribute(n, this.at[n]); }
  arrays(cap) { const old = this.at.iP ? this.at : null; this.at = { cap }; for (const n of ['iP', 'iQ', 'iT']) { const b = this.at[n] = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); b.setUsage(THREE.DynamicDrawUsage); if (old) b.array.set(old[n].array); } for (const g of this.geo) if (g) this.bind(g); }
  grow() { const c = this.cap * 2, m = new Float32Array(c * 16); m.set(this.mesh.instanceMatrix.array); this.mesh.instanceMatrix.array.fill; this.mesh.dispose(); this.mesh.instanceMatrix = new THREE.InstancedBufferAttribute(m, 16); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (const g of this.geo) g?.dispose(); this.arrays(c); this.cap = c; }
  begin(lod = 0) { this.n = 0; lod = Math.min(lod, this.lods.length - 1); if (this.mesh.geometry !== this.geo[lod] || !this.geo[lod]) this.mesh.geometry = this.geom(lod); }
  // m = Matrix4 elements (16 numbers), p = [paint, burn, left belt, right belt], q = [rolled, steer, rotor, light up], t = [r, g, b, alpha]
  add(m, p, q, t) { if (this.n >= this.cap) this.grow(); const i = this.n++, A = this.mesh.instanceMatrix.array; for (let k = 0; k < 16; k++) A[i * 16 + k] = m[k]; const P = this.at.iP.array, Q = this.at.iQ.array, T = this.at.iT.array, j = i * 4; for (let k = 0; k < 4; k++) { P[j + k] = p[k]; Q[j + k] = q[k]; T[j + k] = t[k]; } }
  end() { const n = this.n; this.mesh.count = n; this.mesh.visible = n > 0; if (!n) return; for (const a of [this.mesh.instanceMatrix, this.at.iP, this.at.iQ, this.at.iT]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } }
  dispose() { this.gfx.uncast(this.mesh); this.mesh.parent?.remove(this.mesh); for (const g of this.geo) g?.dispose(); this.mesh.dispose(); } // the material belongs to all
}
export { LAYER_SHADOW };

// --- small matrix kit for parts that hang on each other: 16 numbers, column major like three.js --------------------------------
export const mat = () => new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
export function mul(o, a, b) { for (let c = 0; c < 4; c++) { const x = b[c * 4], y = b[c * 4 + 1], z = b[c * 4 + 2], w = b[c * 4 + 3]; for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * x + a[4 + r] * y + a[8 + r] * z + a[12 + r] * w; } return o; }
// Turned by yaw (about Y), then pitch (about Z, nose up), then roll (about X), standing at x, y, z, size s
export function pose(o, x, y, z, yaw = 0, pitch = 0, roll = 0, s = 1) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  o[0] = cy * cp * s; o[1] = sp * s; o[2] = -sy * cp * s; o[3] = 0;
  o[4] = (-cy * sp * cr + sy * sr) * s; o[5] = cp * cr * s; o[6] = (sy * sp * cr + cy * sr) * s; o[7] = 0;
  o[8] = (cy * sp * sr + sy * cr) * s; o[9] = -cp * sr * s; o[10] = (-sy * sp * sr + cy * cr) * s; o[11] = 0;
  o[12] = x; o[13] = y; o[14] = z; o[15] = 1; return o;
}
// Point p of a part with matrix m -> world
export const put = (m, p, o = {}) => { o.x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]; o.y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]; o.z = m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]; return o; };
