// Builds one model from its recipe and prepares it for the graphics card: parts, soft shading, coarser copies. Runs in the worker threads (artworker.js) or, without workers, on the page itself.
//   job = { kind, id, args, lods: [0, .05, ...] (0 = as built, else size in metres of the smallest detail that stays; below 0: the copy for the look from high above, joined by place alone), ao: {cell, dist, ...} | false }
//   kinds: veh (vehicles, aircraft), str (base buildings), site (args.progress), ruin, def (defences and equipment), prop, ammo (projectiles, crates, debris), civ (args: plan, damage, seed, season, lod), tun (args: fn, a = list of arguments), fire (anything else: art/<file>.js#export)
//   result = { def: everything the recipe tells besides the shapes, parts: [{ name, at, parent, yaw, cut, spin, ground, light, lods: [mesh, ...] }], ms }
import { shade, weld, coarse, distant, buffers } from './meshtools.js';

const D2R = Math.PI / 180, isModel = o => !!o && typeof o === 'object' && typeof o.arrays === 'function', INNER = new Set(['pos', 'nor', 'uv', 'col', 'lay', 'piv', 'bone', 'idx', 'm', 'stack', 'st', 'sst', 'hasPiv', 'hasBone', 'flipZ', 'parts', 'model', 'cut']);
const load = { west: () => import('../art/vehicles/west.js'), east: () => import('../art/vehicles/east.js'), support: () => import('../art/vehicles/support.js'), air: () => import('../art/vehicles/air.js'), base: () => import('../art/base.js'), defence: () => import('../art/defence.js'), props: () => import('../art/props.js'), tunnel: () => import('../art/tunnel.js'), civil: () => import('../art/buildings/civil.js') };
const mods = {}, mod = k => mods[k] ||= load[k]().catch(e => { mods[k] = null; throw e; });
let vehs = null; const vehicles = async () => vehs ||= Promise.all(['west', 'east', 'support', 'air'].map(k => mod(k).catch(() => null))).then(L => Object.assign({}, ...L.filter(Boolean).map(m => m.VEHICLES || {})));

// Everything except shapes and functions, ready to be posted
function plain(o, d = 0) { if (o === null || typeof o !== 'object') return typeof o === 'function' ? undefined : o; if (isModel(o) || d > 6) return undefined; if (ArrayBuffer.isView(o)) return o.slice(); if (Array.isArray(o)) return o.map(v => plain(v, d + 1) ?? null); if (o instanceof Map || o instanceof Set) return undefined; const r = {}; for (const k of Object.keys(o)) { const v = plain(o[k], d + 1); if (v !== undefined) r[k] = v; } return r; }
const extras = o => { const r = {}; for (const k of Object.keys(o)) if (!INNER.has(k)) { const v = plain(o[k]); if (v !== undefined) r[k] = v; } return r; };

// Brings the different answers of the recipes into one form
function normal(r, kind) {
  const P = [], put = (name, m, o = {}) => { if (isModel(m) && m.idx.length) P.push({ name, m, at: o.at || [0, 0, 0], parent: o.parent || null, yaw: o.yaw || 0, cut: !!o.cut, spin: o.spin || 0, ground: !!o.ground, light: o.light }); };
  if (isModel(r)) { put('main', r); if (r.cut && isModel(r.cut)) put('net', r.cut, { cut: true }); return { def: extras(r), P }; }
  const M = r.mounts || {}, Y = r.yaws || {}, names = Object.keys(r.parts || {}), root = names.includes('hull') ? 'hull' : names.includes('base') ? 'base' : names[0], own = new Set();
  for (const n of names) { const q = r.parts[n]; if (!q || isModel(q) || q.model || !q.parts) continue; const first = Object.keys(q.parts)[0]; for (const [k, m] of Object.entries(q.parts)) put(n + '.' + k, m, k === first ? { at: q.at, yaw: (q.yaw || 0) * D2R } : { at: q.mounts?.[k], parent: n + '.' + (q.parents?.[k] || (k === 'gun' && q.parts.turret ? 'turret' : k === 'barrels' && q.parts.gun ? 'gun' : first)) }); }
  for (const n of names) { const v = r.parts[n], m = isModel(v) ? v : v?.model; if (!isModel(m)) continue; own.add(m); const parent = r.parents?.[n] || (n === root ? null : n === 'gun' && names.includes('turret') ? 'turret' : kind === 'veh' ? root : null); put(n, m, { at: M[n] || v.at, parent, yaw: (Y[n] || v.yaw || 0) * D2R, cut: v.cut || m === r.cut, spin: v.spin, ground: v.ground, light: v.light }); }
  if (isModel(r.model) && !own.has(r.model)) put('main', r.model); if (isModel(r.cut) && !own.has(r.cut)) put('net', r.cut, { cut: true });
  return { def: { ...extras(r), mounts: plain(M), root, moves: plain(Object.fromEntries(names.filter(n => r.parts[n] && !isModel(r.parts[n])).map(n => { const { model, parts, ...o } = r.parts[n]; void model; void parts; return [n, o]; }))) }, P };
}

const extent = a => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], p = a.pos; for (let i = 0; i < p.length; i++) { const d = i % 3; if (p[i] < lo[d]) lo[d] = p[i]; if (p[i] > hi[d]) hi[d] = p[i]; } return Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]); };
export async function buildArt(job) {
  const t0 = performance.now(), { kind, id, args = {}, lods = [0] } = job; let R, ends = null, ao = job.ao === false ? null : { ...job.ao };
  if (kind === 'civ') { const C = await mod('civil'), r = C.buildingMesh(args.plan, args.damage || null, args); ends = Int32Array.from(r.ends); R = { def: {}, P: normal(r.model, kind).P }; if (ao) ao = { cell: .17, dist: 2.2, dark: .2, limit: 7e6, ...ao }; }
  else if (kind === 'veh') { const T = await vehicles(); if (!T[id]) throw new Error('no vehicle ' + id); R = normal(T[id](args), kind); if (ao) ao = { cell: .07, dist: 1.2, ...ao }; }
  else if (kind === 'tun') { const T = await mod('tunnel'), f = T[id] || T.FURNITURE?.[id] || T.MODELS[id], r = f(...(args.a || [args])); R = { def: {}, P: [] }; if (isModel(r) || r.parts || r.model) R = normal(r, kind); else for (const k of Object.keys(r)) { if (isModel(r[k])) R.P.push(...normal(r[k], kind).P.map(p => ({ ...p, name: k }))); else if (Array.isArray(r[k]) && isModel(r[k][0])) r[k].forEach((m, i) => R.P.push(...normal(m, kind).P.map(p => ({ ...p, name: k + i })))); else { const v = plain(r[k]); if (v !== undefined) R.def[k] = v; } } if (ao) ao = { cell: .1, dist: 1.2, dark: .3, ...ao }; }
  else {
    const f = { str: ['base', 'STRUCTURES'], site: ['base', 'site'], ruin: ['base', 'ruin'], def: ['defence', 'MODELS'], prop: ['props', 'MODELS'], ammo: ['air', 'MODELS'] }[kind], M = await mod(f[0]), T = M[f[1]]; if (!T) throw new Error('no table ' + f.join('.'));
    const r = kind === 'site' ? T(id, args.progress ?? .5, args) : kind === 'ruin' ? T(id, args) : T[id] ? T[id](args) : null; if (!r) throw new Error('no model ' + kind + ' ' + id); R = normal(r, kind); if (ao) ao = { cell: kind === 'str' || kind === 'site' || kind === 'ruin' ? .12 : .06, dist: kind === 'str' ? 1.8 : 1.1, ...ao };
  }
  const pos = {}, place = p => pos[p.name] ||= (() => { const q = p.parent && R.P.find(o => o.name === p.parent); if (!q) return [p.at, p.yaw]; const [a, y] = place(q), c = Math.cos(y), s = Math.sin(y); return [[a[0] + c * p.at[0] + s * p.at[2], a[1] + p.at[1], a[2] - s * p.at[0] + c * p.at[2]], y + p.yaw]; })();
  const L = R.P.map(p => ({ p, a: weld(p.m.arrays()) })); if (ao) { const I = L.map(({ p, a }) => ({ a, at: place(p)[0], yaw: place(p)[1], solid: !p.cut && !p.spin, light: p.light !== 0 })); shade(I, { ...ao, ends }); }
  const wide = (p, a) => { const b = L.find(q => q.p.name === p.name + '_blades'); return b ? Math.max(extent(a), extent(b.a)) : extent(a); }; // the hub of a rotor is one thing with its blades
  const parts = L.map(({ p, a }) => { const { m, ...o } = p, hard = p.cut || a.idx.length < 240; return { ...o, lods: lods.map(c => { const e = ends && p.name === 'main' ? ends : null; if (!c) return e ? { ...a, ends: e.slice() } : a; if (c < 0) return p.cut || a.idx.length < 90 ? null : distant(a, Math.min(-c, Math.max(.12, wide(p, a) / 13)), e); /* small things keep their shape */ if (hard) return null; return coarse(a, c, e); }) }; });
  for (const p of parts) p.lods.forEach((q, i) => { if (!q) p.lods[i] = 'same'; }); // too small to be thinned out: use the finer one
  return { def: R.def, parts, ms: Math.round(performance.now() - t0) };
}
export const transfers = r => { const o = []; for (const p of r.parts) for (const a of p.lods) if (a !== 'same') buffers(a, o); return [...new Set(o)]; };
