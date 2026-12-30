// Recordings of battles. A recording is the options of the battle, the orders with their ticks and some fingerprints; the simulation makes the same battle out of them again.
//   rec = { build, cmds: [[tick, order, 1 = given while the battle stood still]], ticks, me, team, end, marks: [[tick, fingerprint]], lean, start }     what Game.recording() of the page and Runner.recording() give
//         build  the stamp of the build it was made with. In another one the rules may have changed: such a recording (.other) runs on to its end, the battle only takes another course from some moment on (.bad)
//         lean   the orders of the computer generals are left out, they think again while it plays         start   bytes of a saved state: the recording begins in the middle (somebody who came back into a battle)
//   new Playback(rec or bytes)   a session (session.js) that plays it, at any speed        .jump(tick) runs ahead as fast as the computer can        .bad = first tick at which the battle differed from the recording, 0 = none        .at(tick) = the last kept state before a tick, .back(tick) = the bytes of it: set the battle up with them and it runs on to that tick by itself
//   encode(rec, opt, { version, name, lean }) -> Uint8Array       decode(bytes) -> { version, name, date, opt, rec (build: in it) }       await toText(bytes) -> 'OFR1...'       await fromText(text) -> bytes       replayed(rec, opt, makeWorld) plays without a picture
import { hash } from '../sim/hash.js';
import { save, load, remember } from '../sim/save.js';
import { BUILD } from '../sim/stamp.js';
import { makeGenerals, kind } from '../ai/index.js';
import { makeStaff, think, tidy } from './session.js';
import { pack, unpack } from './wire.js';
const MAGIC = 0x4f465231, te = new TextEncoder(), td = new TextDecoder(), FAST = 60;

export class Playback {
  // every = keep a state of the battle every so many ticks, so that one can go back (0 = none)
  constructor(data, { every = 0 } = {}) { const R = this.rec = data instanceof Uint8Array ? decode(data).rec : data; this.live = false; this.net = null; this.me = -1; this.gens = null; this.apply = null; this.cmds = R.cmds || []; this.ticks = R.ticks || (this.cmds.at(-1)?.[0] ?? 0); this.end = R.end || null; this.i = 0; this.last = -1; this.goal = 0; this.w = null; this.bad = 0; this.seals = new Map(R.marks || []); this.checked = 0; this.done = false; this.every = every; this.snaps = []; this.state = R.start || null; this.other = (R.build || '') !== BUILD; }
  send() {}
  update() {}
  close() {} // the kept states stay: whoever goes back sets the battle up again with the same session
  get tick() { return this.w?.tick ?? 0; }
  get rate() { return this.ahead ? FAST : undefined; }
  jump(tick) { this.goal = Math.min(this.ticks, Math.max(0, Math.round(tick))); return this.goal >= this.tick; }
  at(tick) { let b = null; for (const s of this.snaps) if (s.tick <= tick && (!b || s.tick > b.tick)) b = s; return b; }
  get ahead() { return this.goal > this.tick; }
  back(tick) { const b = this.at(tick); Object.assign(this, { gens: null, w: null, last: -1, done: false, goal: Math.max(1, Math.min(this.ticks, Math.round(tick))) }); return b ? b.state : this.state; }
  take(w) {
    this.w = w; const T = w.tick + 1, C = this.cmds; if (this.rec.lean && !this.gens) this.gens = w.tick ? makeGenerals(w) : makeStaff(w);
    if (this.every && w.tick % this.every === 0 && !this.snaps.some(s => s.tick === w.tick)) this.snaps.push({ tick: w.tick, state: save(w, { gens: this.gens || [] }) }); if (w.tick >= this.ticks) { this.done = true; return null; } this.done = false;
    if (this.last !== w.tick) { let a = 0, b = C.length; while (a < b) { const m = (a + b) >> 1; if (C[m][0] < T) a = m + 1; else b = m; } this.i = a; } this.last = T; while (this.i < C.length && C[this.i][0] === T && C[this.i][2]) { const c = { ...C[this.i++][1] }; if (this.apply) this.apply(c); else w.now(c); } const m = this.seals.get(w.tick); if (m && !this.bad && !w.over) { this.checked++; if (hash(w) !== m) this.bad = w.tick; }
    const L = []; while (this.i < C.length && C[this.i][0] === T) L.push({ ...C[this.i++][1] }); if (this.rec.lean) for (const c of think(w, this.gens)) L.push(tidy(c)); return L;
  }
}

// Plays a recording to its end without a picture. to = stop at this tick. Returns { w, bad, checked, hash }
export function replayed(rec, opt, makeWorld, { to = Infinity } = {}) { const w = makeWorld(opt), S = new Playback(rec); remember(w); if (S.state) { S.gens = makeGenerals(w); load(S.state, w, { gens: S.gens }); } while (w.tick < to) { const L = S.take(w); if (!L) break; w.step(L); } return { w, bad: S.bad, checked: S.checked, hash: hash(w), session: S }; }

// Without the orders of the generals: who is led by the computer is known from the options and from the orders `seat`
export function leanOf(rec, opt) { if (rec.lean) return rec; const ai = opt.teams.flatMap(T => T.players).map(p => !!kind(p.ai)); return { ...rec, lean: 1, cmds: rec.cmds.filter(([, c]) => { if (c.c === 'seat') { ai[c.p] = !!c.ai; return true; } return !ai[c.p]; }) }; }

// --- as few bytes as possible -------------------------------------------------------------------------------------------
// Whole numbers take as many bytes as they need, numbers with up to three decimals become whole ones, texts and the shapes of objects are written once and then only named by their number
class Out {
  constructor() { this.b = new Uint8Array(65536); this.n = 0; this.S = new Map(); this.K = new Map(); }
  room(n) { if (this.n + n > this.b.length) { const b = new Uint8Array(Math.max(this.b.length * 2, this.n + n)); b.set(this.b); this.b = b; } } u8(v) { this.room(1); this.b[this.n++] = v; } uv(v) { this.room(8); while (v > 127) { this.b[this.n++] = v % 128 + 128; v = Math.floor(v / 128); } this.b[this.n++] = v; } sv(v) { this.uv(v < 0 ? -v * 2 - 1 : v * 2); }
  raw(u) { this.room(u.length); this.b.set(u, this.n); this.n += u.length; } f64(v) { this.room(8); new DataView(this.b.buffer).setFloat64(this.n, v); this.n += 8; } text(s) { const u = te.encode(s); this.uv(u.length); this.raw(u); }
  put(v) {
    if (v === null || v === undefined) return this.u8(0); if (v === true) return this.u8(1); if (v === false) return this.u8(2);
    if (typeof v === 'number') { if (Object.is(v, -0)) { this.u8(8); return this.f64(v); } if (Number.isSafeInteger(v)) { this.u8(4); return this.sv(v); } for (let k = 1, f = 10; k < 4; k++, f *= 10) { const r = Math.round(v * f); if (Number.isSafeInteger(r) && r / f === v) { this.u8(4 + k); return this.sv(r); } } this.u8(8); return this.f64(v); }
    if (typeof v === 'string') { const i = this.S.get(v); if (i !== undefined) { this.u8(10); return this.uv(i); } this.S.set(v, this.S.size); this.u8(9); return this.text(v); }
    if (Array.isArray(v)) { if (v.length > 1 && v.every(Number.isSafeInteger)) { this.u8(12); this.uv(v.length); let p = 0; for (const x of v) { this.sv(x - p); p = x; } return; } this.u8(11); this.uv(v.length); for (const x of v) this.put(x); return; }
    const K = Object.keys(v).filter(k => v[k] !== undefined), key = K.join('\u0000'); let i = this.K.get(key); if (i === undefined) { this.K.set(key, this.K.size); this.u8(13); this.uv(K.length); for (const k of K) this.text(k); } else { this.u8(14); this.uv(i); } for (const k of K) this.put(v[k]);
  }
  get out() { return this.b.slice(0, this.n); }
}
class In {
  constructor(b) { this.b = b; this.n = 0; this.S = []; this.K = []; this.D = new DataView(b.buffer, b.byteOffset, b.byteLength); }
  u8() { if (this.n >= this.b.length) throw new Error('the recording is cut off'); return this.b[this.n++]; } uv() { let v = 0, k = 1, c; do { c = this.u8(); v += (c & 127) * k; k *= 128; } while (c > 127); return v; } sv() { const v = this.uv(); return v % 2 ? -(v + 1) / 2 : v / 2; } text() { const n = this.uv(); if (this.n + n > this.b.length) throw new Error('the recording is cut off'); const s = td.decode(this.b.subarray(this.n, this.n + n)); this.n += n; return s; }
  get() { const t = this.u8(); switch (t) { case 0: return null; case 1: return true; case 2: return false; case 4: return this.sv(); case 5: return this.sv() / 10; case 6: return this.sv() / 100; case 7: return this.sv() / 1000; case 8: { const v = this.D.getFloat64(this.n); this.n += 8; return v; } case 9: { const s = this.text(); this.S.push(s); return s; } case 10: return this.S[this.uv()]; case 11: return Array.from({ length: this.len() }, () => this.get()); case 12: { let p = 0; return Array.from({ length: this.len() }, () => p += this.sv()); } case 13: { const K = Array.from({ length: this.len() }, () => this.text()); this.K.push(K); return this.obj(K); } case 14: return this.obj(this.K[this.uv()]); } throw new Error('this is not a recording'); }
  obj(K) { if (!K) throw new Error('this is not a recording'); const o = {}; for (const k of K) if (k === '__proto__') this.get(); else o[k] = this.get(); return o; }
  len() { const n = this.uv(); if (n > this.b.length - this.n) throw new Error('the recording is cut off'); return n; } // every entry takes at least one byte
}

export function encode(rec, opt, { version = '', name = '', date = 0, lean = true } = {}) {
  const R = lean ? leanOf(rec, opt) : rec, { mapData, ...o } = opt, w = new Out(); if (mapData) throw new Error('a battle on a map of the editor cannot be passed on without the map'); w.room(4); new DataView(w.b.buffer).setUint32(0, MAGIC); w.n = 4; w.put({ version, build: R.build || '', name, date, opt: o, ticks: R.ticks, me: R.me ?? 0, team: R.team ?? 0, end: R.end || null, lean: R.lean ? 1 : 0, n: R.cmds.length }); const M = R.marks || [], S = R.start || null; w.uv(M.length); let p = 0; for (const [t, h] of M) { w.uv(t - p); p = t; for (let i = 0; i < 16; i += 2) w.u8(parseInt(h.slice(i, i + 2), 16)); } w.uv(S ? S.length : 0); if (S) w.raw(S);
  p = 0; for (const [t, c, still] of R.cmds) { w.uv((t - p) * 2 + (still ? 1 : 0)); p = t; w.put(c); } return w.out;
}
export function decode(b) { try { return read(b); } catch (e) { throw /recording/.test(e?.message) ? e : new Error('the recording is cut off'); } }
function read(b) {
  const r = new In(b); if (b.length < 8 || r.D.getUint32(0) !== MAGIC) throw new Error('this is not a recording'); r.n = 4; const { version, name, date, opt, n, ...R } = r.get(), M = []; let p = 0; for (let k = r.uv(); k > 0; k--) { p += r.uv(); let h = ''; for (let i = 0; i < 8; i++) h += r.u8().toString(16).padStart(2, '0'); M.push([p, h]); } const s = r.uv(), start = s ? b.slice(r.n, r.n + s) : null; if (start && start.length < s) throw new Error('the recording is cut off'); r.n += s; const cmds = []; p = 0; for (let i = 0; i < n; i++) { const v = r.uv(); p += Math.floor(v / 2); cmds.push(v % 2 ? [p, r.get(), 1] : [p, r.get()]); } return { version, name, date, opt, rec: { ...R, cmds, marks: M, ...(start ? { start } : {}) } };
}
// A recording as text, to paste into a message
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }, sum = u => { let h = 2166136261; for (const v of u) h = Math.imul(h ^ v, 16777619); return (h >>> 0).toString(36); };
export async function toText(bytes) { const z = await pack(bytes); return `OFR1.${sum(z)}.${b64(z)}.`; } // the last dot marks the end: whatever somebody writes after the code does not belong to it, even without a space
export async function fromText(text) { const m = String(text).replace(/\s+/g, '').match(/OFR1\.([0-9a-z]+)\.([\w-]+)/); if (!m) throw new Error('this is not a recording'); const z = Uint8Array.from(atob(m[2].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); if (sum(z) !== m[1]) throw new Error('the code is not complete'); return unpack(z); }
