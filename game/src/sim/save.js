// The whole state of a battle as bytes, and back. Used for saved games, for players who join again and for jumping inside a replay.
//   const bytes = save(world, { gens })        load(bytes, world, { gens })     world = a fresh one made from the same options (makeWorld(opt)), gens = fresh generals of it
// How: the fresh world already holds everything that never changes (map, data tables, functions, order tables). Its parts get names by walking over it in a fixed order; the save only names them.
// Everything else is written as a graph: every object once, links between objects by number. Loading fills the objects of the fresh world in place, because functions made in constructors hold on to them.
// Big number fields (heights, digging, tiles of the grid) are compared in blocks with the state at the start and only changed blocks are written.
// A battle of an older game opens in a newer one: the save carries the names of all data it points at (WEAPONS.m4, STATICS#haybale_round ...) and names for the classes that survive packing. Objects then
// find their twin by their place, and what the older game did not know yet starts with its first value. Two rules keep that alive: 1. a map option without `v` must give the same map for ever, new things in the
// generator ask for opt.v (the fingerprint of every field is checked here); 2. data entries are not renamed. tools/test/old/ holds battles of earlier versions, tools/test/save.test.mjs opens them.
import { WEAPONS } from './data/weapons.js';
import * as UNITS from './data/units.js';
import { STATICS } from './statics.js';
import { SURF } from './surf.js';
import { Soldier } from './soldier.js';
import { Squad } from './squad.js';
import { Vehicle } from './vehicle/unit.js';
import { Structure } from './structure.js';
import { Building } from './buildings.js';
import { Plane } from './strikes.js';
import { Drone } from './drones.js';
import { makePlan } from './bplan.js';
import { hash } from './hash.js';
import { General } from '../ai/general.js';
import { Rng } from './fmath.js';
import { namesOf } from './oldnames.js';
import { BUILD } from './stamp.js';
import { NEAR } from './near.js';
const FORMAT = 5, OLDEST = 4, HASH = 1 /* raise it when hash.js looks at something else */, BLOCK = 1024, CLASSES = { Soldier, Squad, Vehicle, Structure, Building, Plane, Drone, General, Rng }, STABLE = new Map(Object.entries(CLASSES).map(([n, C]) => [C, n])), TYPED = { Int8Array, Uint8Array, Uint8ClampedArray, Int16Array, Uint16Array, Int32Array, Uint32Array, Float32Array, Float64Array };
// An empty object for a row: all its fields in their order, each with a first value of its sort. Filled one by one, an object with more than about sixteen fields turns into a slow table for the engine; made in one go it is the same as one the game makes itself
const shell = F => { const n = F.length; if (!n || n > 240) return null; let t = ''; for (let k = 0; k < n; k += 2) { const q = F[k], v = F[k + 1]; if (q === '__proto__' || !/^[A-Za-z_]\w*$/.test(q)) return null; t += (k ? ',"' : '{"') + q + (typeof v === 'number' ? Number.isInteger(v) ? '":0' : '":0.5' : typeof v === 'boolean' ? '":true' : typeof v !== 'string' || v[0] !== '$' ? '":null' : '":""'); } return JSON.parse(t + '}'); };
const isObj = v => v !== null && typeof v === 'object', plain = o => { const p = Object.getPrototypeOf(o); return p === Object.prototype || p === null; }, nameOf = o => o.constructor?.name || '', classOf = o => STABLE.get(o.constructor) || '', keyed = r => { const F = r[0] === 'c' ? r[2] : r[1], K = new Set(); for (let k = 0; k < F.length; k += 2) K.add(F[k]); return K; };

// Every object that can be reached from the unchanging parts, in a fixed order -> its number. Typed arrays are left out, they can change.
function table(w) {
  const U = Object.keys(UNITS).sort(), R = ['WEAPONS', ...U, 'STATICS', 'SURF'], T = new Map(), L = [], N = [], S = [WEAPONS, ...U.map(k => UNITS[k]), STATICS, SURF]; let named = true; const add = (o, p, k) => { if (!isObj(o) || T.has(o) || ArrayBuffer.isView(o)) return; T.set(o, L.length); L.push(o); if (named) N.push(p + (typeof o.id === 'string' && typeof k === 'number' ? '#' + o.id : '.' + k)); S.push(o); };
  const walk = o => { const p = named ? N[T.get(o)] : ''; if (o instanceof Map) for (const [k, v] of o) { add(k, p, 'key ' + k); add(v, p, k); } else if (o instanceof Set) { let i = 0; for (const v of o) add(v, p, i++); } else if (Array.isArray(o)) for (let i = 0; i < o.length; i++) add(o[i], p, i); else for (const k of Object.keys(o)) { const v = o[k]; if (isObj(v)) add(v, p, k); } };
  S.forEach((o, i) => { if (isObj(o) && !T.has(o)) { T.set(o, L.length); L.push(o); N.push(R[i]); } }); S.length = 0; for (const o of L.slice()) { walk(o); } for (let q = 0; q < S.length; q++) walk(S[q]); S.length = 0; named = false;
  // the map: everything in it is made by the generator and never changes, except what is listed here
  add(w.map, '', 0); for (let q = 0; q < S.length; q++) walk(S[q]); return { T, L, N };
}
// Fingerprint of a number field, block by block
function marks(a) { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength), n = u.length >> 2, v = u.byteOffset % 4 ? null : new Uint32Array(a.buffer, a.byteOffset, n), out = new Uint32Array(Math.ceil(n / BLOCK) + 1); for (let b = 0, i = 0; i < n; b++) { let h = 2166136261; const e = Math.min(n, i + BLOCK); if (v) for (; i < e; i++) h = Math.imul(h ^ v[i], 16777619); else for (; i < e; i++) h = Math.imul(h ^ (u[i * 4] | u[i * 4 + 1] << 8 | u[i * 4 + 2] << 16 | u[i * 4 + 3] << 24), 16777619); out[b] = h >>> 0; } let h = 1; for (let i = n * 4; i < u.length; i++) h = Math.imul(h ^ u[i], 16777619); out[out.length - 1] = h >>> 0; return out; }
const BIG = 4096, mix = M => { let h = 2166136261; for (const x of M) h = Math.imul(h ^ x, 16777619); return h >>> 0; }; // fields with fewer entries are simply written

// Remember how the world looked at the beginning. Has to be called right after makeWorld() and once more with the generals when they are made: every object of the fresh world gets a number,
// and because two worlds made from the same options are walked in the same order, number n is the same object in both of them. That is how loading finds the object a saved one belongs to.
const START = new WeakMap();
// Men, squads, vehicles and structures are looked at thousands of times in a tick, and the engine is only quick when all of a class have the same fields in the same order (soldier.js, constructor). So a loaded one is filled in the order
// of a new one, and what a new one has as undefined is neither written nor deleted.   name of the class -> { keys, late: fields that start as undefined }
const ORDER = new Map();
function learn(w) {
  if (ORDER.size || !w.players.length) return; const n = w.nextId, r = w.rng.save(), q = new Squad(w, 0, 'rifle'); for (const [c, o] of [['Squad', q], ['Soldier', new Soldier(w, q, 'rifle', 1, 1)], ['Vehicle', new Vehicle(w, 0, UNITS.VEHICLES.lorry, 1, 1, 0)], ['Structure', new Structure(w, 0, 'dump', 1, 1)]]) { const keys = Object.keys(o); ORDER.set(c, { keys, late: new Set(keys.filter(k => o[k] === undefined)) }); } w.nextId = n; w.rng.load(r);
}
export function remember(w, gens) {
  let R = START.get(w); if (!R) { learn(w); const { T, L, N } = table(w); START.set(w, R = { T, L, N, map: w.map, fields: new Map(), born: new Map(), list: [] }); walkIn(R, w); R.n0 = R.list.length; } if (gens?.length && !R.born.has(gens) && !w.tick) for (const g of [gens]) walkIn(R, g); return R; // generals who came later (a player left) have no twin in a fresh world, they are written in full
}
function walkIn(R, root) {
  const S = [root]; while (S.length) {
    const o = S.pop(); if (!isObj(o) || R.born.has(o)) continue; if (R.T.has(o) && o !== R.map) continue; R.born.set(o, R.list.length); R.list.push(o); if (ArrayBuffer.isView(o)) { if (o.length >= BIG) R.fields.set(o, marks(o)); continue; }
    if (Array.isArray(o)) { for (let i = o.length - 1; i >= 0; i--) if (isObj(o[i])) S.push(o[i]); } else if (o instanceof Map) for (const [k, v] of o) S.push(k, v); else if (o instanceof Set) for (const v of o) S.push(v); else for (const k of Object.keys(o)) { const v = o[k]; if (isObj(v)) S.push(v); }
  }
}

const enc = v => { switch (typeof v) { case 'number': return Number.isFinite(v) ? Object.is(v, -0) ? '#-0' : v : v !== v ? '#nan' : v > 0 ? '#inf' : '#-inf'; case 'string': return '$' + v; case 'boolean': return v; case 'undefined': return '#u'; case 'bigint': return '#b' + v; default: return null; } };
const dec = v => { if (typeof v !== 'string') return v; if (v[0] === '$') return v.slice(1); switch (v) { case '#nan': return NaN; case '#inf': return Infinity; case '#-inf': return -Infinity; case '#-0': return -0; case '#u': return undefined; } return v.startsWith('#b') ? BigInt(v.slice(2)) : v; };

export function save(w, { gens = [] } = {}) {
  const { T, N, fields, born } = remember(w, gens), twins = [], ids = new Map(), rows = [], queue = [], blobs = []; let at = 0;
  const blob = (u8, align = 8) => { const pad = (align - at % align) % align; if (pad) { blobs.push(new Uint8Array(pad)); at += pad; } const r = at; blobs.push(u8.slice()); at += u8.byteLength; return r; };
  const ref = (v, from, key) => { if (typeof v === 'function') { throw new Error(`function in the state: ${from}.${key}`); } if (!isObj(v)) return enc(v); const s = T.get(v); if (s !== undefined && v !== w.map) return '=' + s; let i = ids.get(v); if (i === undefined) { i = rows.length; ids.set(v, i); rows.push(null); twins.push(born.get(v) ?? -1); queue.push([v, i]); } return '@' + i; };
  const skip = (o, k, v) => typeof v === 'function' || o === w && k === 'opt' || v instanceof WeakMap; // the events of the last step belong to the state: the generals read them before the next one
  const field = a => { const M = fields.get(a), n = nameOf(a); if (!M || a.length < BIG) return ['t', n, a.length, blob(new Uint8Array(a.buffer, a.byteOffset, a.byteLength))]; const now = marks(a), L = [], bytes = BLOCK * 4; for (let b = 0; b < now.length - 1; b++) if (now[b] !== M[b]) L.push(b); const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength), out = new Uint8Array(L.reduce((s, b) => s + Math.min(bytes, u.length - b * bytes), 0)); let p = 0; for (const b of L) { const s = u.subarray(b * bytes, Math.min(u.length, (b + 1) * bytes)); out.set(s, p); p += s.length; } const rest = u.length % 4 && now[now.length - 1] !== M[M.length - 1] ? [...u.subarray(u.length - u.length % 4)] : 0; return ['d', n, a.length, blob(out), L, rest, mix(M)]; };
  ref({ w, gens }, 'root', ''); for (let q = 0; q < queue.length; q++) { // never shift(): with a hundred thousand rows that alone took seven seconds
    const [o, i] = queue[q], nm = nameOf(o); if (ArrayBuffer.isView(o)) { rows[i] = field(o); continue; } if (Array.isArray(o)) { rows[i] = ['a', o.map((v, k) => ref(v, nm, k))]; continue; } if (o instanceof Map) { const L = []; for (const [k, v] of o) if (typeof v !== 'function') L.push(ref(k, 'Map', 'key'), ref(v, 'Map', k)); rows[i] = ['m', L]; continue; } if (o instanceof Set) { rows[i] = ['s', [...o].map(v => ref(v, 'Set', ''))]; continue; }
    if (o === w.map) { const L = []; for (const k of Object.keys(o)) if (ArrayBuffer.isView(o[k])) L.push(k, ref(o[k], 'map', k)); rows[i] = ['o', L]; continue; } // only number fields of the map are looked at
    const L = [], late = ORDER.get(classOf(o))?.late; for (const k of Object.keys(o)) { const v = o[k]; if (skip(o, k, v) || v === undefined && late?.has(k)) continue; L.push(k, ref(v, nm || 'object', k)); } rows[i] = plain(o) ? ['o', L] : ['c', classOf(o) || '?' + nm, L];
  }
  const head = new TextEncoder().encode(JSON.stringify({ format: FORMAT, build: BUILD, tick: w.tick, hash: hash(w), hv: HASH, stat: T.size, names: N, born: born.size, twins, rows })), out = new Uint8Array(16 + head.length + (8 - head.length % 8) % 8 + at), D = new DataView(out.buffer); D.setUint32(0, 0x4f464c31); D.setUint32(4, FORMAT); D.setUint32(8, head.length); D.setUint32(12, at); out.set(head, 16); let p = out.length - at; for (const b of blobs) { out.set(b, p); p += b.length; } return out;
}

// --- a battle of an older game ---
const MARKS = [['isSquad', 'Squad'], ['isVeh', 'Vehicle'], ['isStr', 'Structure'], ['isGeneral', 'General'], ['isPlane', 'Plane'], ['isDrone', 'Drone']], kindOf = K => { for (const [m, n] of MARKS) if (K.has(m)) return n; return K.has('sq') && K.has('nm') && K.has('role') ? 'Soldier' : K.has('z0') && K.has('seed') && K.has('plan') ? 'Building' : K.size === 4 && ['a', 'b', 'c', 'd'].every(k => K.has(k)) ? 'Rng' : '?'; }; // format 4 wrote the packed names of classes
function translate(H, L, N) { const old = H.names || namesOf(H.stat - (L.length - N.length)); if (!old || H.stat - old.length !== L.length - N.length) throw new Error('saved by another version of the data'); const at = new Map(N.map((n, i) => [n, L[i]])), out = old.map(n => at.get(n)); for (let i = N.length; i < L.length; i++) out.push(L[i]); return out; }
const blank = (v, T) => typeof v === 'function' ? undefined : !isObj(v) || T.has(v) ? v : Array.isArray(v) ? [] : v instanceof Map ? new Map() : v instanceof Set ? new Set() : ArrayBuffer.isView(v) ? new v.constructor(v.length) : plain(v) ? {} : null; // first value of what the older game did not know

// A saved battle may come from anybody, and the pages show the names that stand in it: no text of it may be more than a text
// Words that every object answers to are no names for a part: through one of them a battle from somewhere else would reach what all objects of the page share. Asked after reading, because a text can spell every letter in two ways
const NEVER = new Set(['__proto__', 'constructor', 'prototype']), named = L => { for (const r of L) { const F = r[0] === 'c' ? r[2] : r[0] === 'o' ? r[1] : null; if (F) for (let k = 0; k < F.length; k += 2) if (NEVER.has(F[k])) throw new Error('not a saved battle'); } return L; };
// A field says how long it is and where it begins: all of it has to be in the file. A few letters must not ask for gigabytes
const whole = (L, room) => { for (const r of L) if (r[0] === 't' && !(TYPED[r[1]] && r[2] >= 0 && r[3] >= 0 && r[3] + r[2] * TYPED[r[1]].BYTES_PER_ELEMENT <= room)) throw new Error('not a saved battle'); return L; };
export const calm = s => { if (/"__proto__"/.test(s)) throw new Error('not a saved battle'); return s.replace(/<|\\u003c/gi, '\u2039').replace(/>|\\u003e/gi, '\u203a'); };
export function load(bytes, w, { gens = [], strange = false } = {}) {
  const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), D = new DataView(u.buffer, u.byteOffset, u.byteLength); if (D.getUint32(0) !== 0x4f464c31) throw new Error('not a saved battle'); const F0 = D.getUint32(4); if (F0 > FORMAT || F0 < OLDEST) throw new Error('saved by another version'); const n = D.getUint32(8), H = JSON.parse(calm(new TextDecoder().decode(u.subarray(16, 16 + n)))), base = u.length - D.getUint32(12), { T, L, N, list, n0, fields } = remember(w, gens), rows = whole(named(H.rows), u.length - base);
  const same = !strange && F0 === FORMAT && H.build === BUILD && H.stat === T.size && !(H.born > 0 && H.born !== list.length && H.born !== n0), all = same ? L : translate(H, L, N); if (F0 < 5) for (const r of rows) if (r[0] === 'c') r[1] = kindOf(keyed(r));
  // 1. an object for every row: its twin of the fresh world, else the one that sits at the same place if it is of the same sort, else a new one
  const O = new Array(rows.length), used = new Set(), Q = [], first = new Map(), sort = r => r[0] === 'c' ? '!' + (r[1][0] === '?' ? '' : r[1]) : r[0] === 'o' ? 'Object' : r[0] === 'a' ? 'Array' : r[0] === 'm' ? 'Map' : r[0] === 's' ? 'Set' : r[1], sortOf = o => Array.isArray(o) ? 'Array' : o instanceof Map ? 'Map' : o instanceof Set ? 'Set' : ArrayBuffer.isView(o) ? nameOf(o) : plain(o) ? 'Object' : '!' + classOf(o);
  const like = (o, r) => { const S = keyed(r), K = Object.keys(o).filter(k => typeof o[k] !== 'function'); return K.filter(k => S.has(k)).length * 2 >= Math.min(K.length, S.size); }, fits = (o, r) => isObj(o) && !used.has(o) && !T.has(o) && sortOf(o) === sort(r) && (!(r[0] === 't' || r[0] === 'd') || o.length === r[2]) && (same || r[0] !== 'c' || r[1][0] !== '?' || like(o, r));
  const make = r => { switch (r[0]) { case 'a': return []; case 'o': return shell(r[1]) || {}; case 'm': return new Map(); case 's': return new Set(); case 't': return new TYPED[r[1]](r[2]); case 'd': throw new Error('a field of the saved battle has no start'); } const C = CLASSES[r[1]] || KNOWN.get(r[1].slice(1)); if (!C) throw new Error('unknown part of a saved battle: ' + r[1]); if (ORDER.has(r[1])) return new C(); const o = shell(r[2]); return o ? Object.setPrototypeOf(o, C.prototype) : Object.create(C.prototype); };
  const KNOWN = new Map(), note = o => { const c = o?.constructor; if (c && !KNOWN.has(c.name)) KNOWN.set(c.name, c); }; if (same) { const S = [w, ...gens], seen = new Set(); while (S.length) { const o = S.pop(); if (!isObj(o) || seen.has(o) || ArrayBuffer.isView(o) || T.has(o) && o !== w.map) continue; seen.add(o); note(o); if (o instanceof Map) for (const v of o.values()) S.push(v); else if (o instanceof Set) for (const v of o) S.push(v); else for (const k of Object.keys(o)) S.push(o[k]); } } else for (const o of list) { const c = classOf(o), M = c && first.get(c); if (M) { for (const k of Object.keys(M)) if (o[k] === undefined) delete M[k]; } else if (c) first.set(c, { ...o }); } /* only what every one of them has from the start: the vehicle of a crew is not the vehicle of all squads */
  const put = (i, live) => { if (O[i] !== undefined) return; const r = rows[i], own = live === w.map || fits(live, r); if (own && r[6] !== undefined && r[0] === 'd' && fields.has(live) && r[6] !== mix(fields.get(live))) throw new Error('the map of this saved battle is made in another way now'); O[i] = own ? live : make(r); used.add(O[i]); Q.push([i, own ? live : null]); }, child = (v, live) => { if (typeof v === 'string' && v[0] === '@') put(+v.slice(1), live); };
  if (same) H.twins.forEach((n, i) => { const o = n >= 0 ? list[n] : null; if (o && (o === w.map || fits(o, rows[i]))) { O[i] = o; used.add(o); } else if (rows[i][0] === 'd') throw new Error('a field of the saved battle has no start'); });
  O[0] = { w, gens }; Q.push([0, O[0]]); if (same) H.twins.forEach((n, i) => { if (O[i] !== undefined && i) Q.push([i, O[i]]); }); for (let q = 0; q < Q.length; q++) { const [i, live] = Q[q], r = rows[i]; switch (r[0]) { case 'a': r[1].forEach((v, k) => child(v, live?.[k])); break; case 'o': for (let k = 0; k < r[1].length; k += 2) child(r[1][k + 1], live?.[r[1][k]]); break; case 'c': for (let k = 0; k < r[2].length; k += 2) child(r[2][k + 1], live?.[r[2][k]]); break; case 'm': for (let k = 0; k < r[1].length; k += 2) { child(r[1][k], undefined); const key = r[1][k]; child(r[1][k + 1], live && (typeof key !== 'string' || key[0] === '$') ? live.get(dec(key)) : undefined); } break; case 's': r[1].forEach(v => child(v, undefined)); break; } }
  const own = same ? null : new Set(Q.filter(q => q[1]).map(q => q[0])); if (strange?.pairs) strange.pairs(O, list, H);
  // 2. fill them
  const data = v => { const o = all[+v.slice(1)]; if (o === undefined) throw new Error('data of the saved battle is gone'); return o; }, val = v => typeof v === 'string' && v[0] === '@' ? O[+v.slice(1)] : typeof v === 'string' && v[0] === '=' ? data(v) : dec(v), known = k => /^[A-Za-z_]\w*$/.test(k);
  rows.forEach((r, i) => {
    const o = O[i]; if (o === undefined) return; switch (r[0]) {
      case 'a': o.length = 0; for (const v of r[1]) o.push(val(v)); if (o === w.mods && w.hand && !o.includes(w.hand)) o.push(w.hand); /* a battle from before sim/hand.js */ break; case 's': o.clear(); for (const v of r[1]) o.add(val(v)); break; case 'm': { const keep = []; for (const [k, v] of o) if (typeof v === 'function') keep.push([k, v]); o.clear(); for (const [k, v] of keep) o.set(k, v); for (let k = 0; k < r[1].length; k += 2) o.set(val(r[1][k]), val(r[1][k + 1])); break; }
      case 't': { const s = u.slice(base + r[3], base + r[3] + o.byteLength); new Uint8Array(o.buffer, o.byteOffset, o.byteLength).set(s); break; }
      case 'd': { const b = new Uint8Array(o.buffer, o.byteOffset, o.byteLength), W = BLOCK * 4; let p = base + r[3]; for (const k of r[4]) { const e = Math.min(b.length, (k + 1) * W), l = e - k * W; b.set(u.subarray(p, p + l), k * W); p += l; } if (r[5]) b.set(r[5], b.length - r[5].length); break; }
      default: { const F = r[0] === 'c' ? r[2] : r[1], map = o === w.map, have = new Set(), C = r[0] === 'c' ? ORDER.get(r[1]) : null; if (C && !Object.hasOwn(o, C.keys[0])) { const V = new Map(); for (let k = 0; k < F.length; k += 2) V.set(F[k], F[k + 1]); for (const k of C.keys) o[k] = V.has(k) ? val(V.get(k)) : undefined; } /* at once with its value: a field that was nothing first takes every number as an object of its own, for all men from then on */ if (same && !map && r[0] === 'o') { const K = Object.keys(o); if (K.length && K.some((k, q) => F[q * 2] !== k) && !K.some(k => typeof o[k] === 'function')) for (const k of K) delete o[k]; } for (let k = 0; k < F.length; k += 2) { have.add(F[k]); if (!map) o[F[k]] = val(F[k + 1]); }
        if (!map) for (const k of Object.keys(o)) if (!have.has(k) && typeof o[k] !== 'function' && !(o === w && (k === 'opt' || k === 'ev')) && (same || r[0] === 'o' && (!known(k) || isObj(o[k]) && o[k].id !== undefined))) { if (C?.late.has(k)) o[k] = undefined; else delete o[k]; } // an older battle keeps the first value of what is new
        if (!same && r[0] === 'c' && !own.has(i)) { const M = first.get(r[1]); if (M) for (const k of Object.keys(M)) if (!have.has(k)) o[k] = blank(M[k], T); } }
    }
  });
  w[NEAR].full(); const h = hash(w); if (h !== H.hash && (H.hv ?? 1) === HASH) throw new Error(`saved battle does not match (${h} / ${H.hash})`); return w;
}
void makePlan;
