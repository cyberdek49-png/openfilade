// The messages of a battle in a quarter of their letters. In a battle of forty people the host says every order to thirty-nine others: as JSON that is more than the line of many homes can take.
//
//   brief(text) -> letters | ''     text of a JSON object -> the same in bytes, as letters that need no escaping (stream.js). '' = it does not get shorter
//   long(letters) -> object         throws if somebody has sent rubbish
//
// Nothing is lost: long(brief(text)) is what JSON.parse(text) gives, to the last bit of a number and in the same order of its parts. A message says the same few words again and again, small numbers and places with one to three digits behind the point; each of them has a short form here:
//   00-3f  0 to 63                 40-9f  a word of the list, as a text or as the name of a part        a0-bf  an object of a known shape: only its values follow       c0-cf  a list of up to 15
//   d0  a longer list              d1  whole numbers, each as the step from the one before (the men of an order)                         d2  any object: number of parts, name, value, name, value …
//   d3  a text                     d4, d5  a larger whole number, a negative one                        d6 d7 d8  a number with 1, 2, 3 digits behind the point      dd de df  the same below zero      d9  any other number, eight bytes
//   da db dc  true, false, null    e0-fb  an object whose names are the same as in an earlier one of this message
//   fc  a table of numbers: lists of the same length, each number as the step from the one above it (a line that somebody has drawn: a point for every metre)
// Both sides need the same lists. They are always of the same build, everybody else is turned away before (hub.js).
import { bytesOf, letters } from './stream.js';
const W = `t n c p o x y z s m k v a b d e f h i r w q L id ids on at to by ms me pts dir run kind type team name why left load wait ping card ready state people host heirs phase count face yaw pitch
T Z B pings guests lobby battle order move attack reverse assault hold stance fire direct build train dig scout drone take seat back new ai share smoke grenade garrison man rally work repair heal shoot hand end`.split(/\s+/), WORD = new Map(W.map((w, i) => [w, i]));
const FORM = ['t,n,c', 't,n', 't,n,z,c', 't,L', 't,n,z,o,h', 't,n,z,o', 't,n,z,to,L', 't,L,left', 'c,o,x,y,ids,p', 'c,o,x,y,q,ids,p', 'c,o,x,y,dir,ids,p', 'c,o,x,y,id,ids,p', 'c,o,x,y,b,ids,p', 'c,o,ids,x,y,p', 'c,o,ids,x,y,pts,p', 'c,id,mx,my,b,x,y,h,e,p', 'c,id,yaw,pitch,z,e,p', 'c,id,yaw,pitch,e,p', 'c,id,x,y,h,p', 'c,id,yaw,pitch,p', 'c,kind,n,p', 'c,kind,n,at,p', 'c,kind,x,y,dir,p', 'c,type,shape,pts,face,p', 'c,ids,p', 'c,ids,v,p', 'c,ids,m,p', 'c,id,p', 'c,id,on,p', 'c,id,x,y,p', 'c,x,y,p', 'c,p'], SHAPE = new Map(FORM.map((f, i) => ['o' + f, i])), PART = FORM.map(f => f.split(',')), OWN = 0xfc - 0xe0;
const NEVER = new Set(['__proto__', 'constructor', 'prototype']), utf8 = new TextEncoder(), words = new TextDecoder('utf-8', { fatal: true }), DEEP = 24, F = new DataView(new ArrayBuffer(8));

let out = new Uint8Array(4096), n = 0;
const put = b => { if (n === out.length) { const u = new Uint8Array(n * 2); u.set(out); out = u; } out[n++] = b; };
const count = v => { while (v > 127) { put(v % 128 + 128); v = Math.floor(v / 128); } put(v); }, both = v => count(v < 0 ? -2 * v - 1 : 2 * v); // both = a whole number of either sign
const text = s => { const i = WORD.get(s); if (i !== undefined) { put(0x40 + i); return; } const u = utf8.encode(s); put(0xd3); count(u.length); for (const b of u) put(b); };
function number(v) {
  if (Number.isInteger(v) && Math.abs(v) < 2 ** 50) { if (v >= 0 && v < 64) put(v); else if (v > 0) { put(0xd4); count(v - 64); } else { put(0xd5); count(-v - 1); } return; }
  for (let i = 0, k = 10; i < 3; i++, k *= 10) { const r = Math.round(v * k); if (Math.abs(r) < 2 ** 50 && r / k === v) { put((v < 0 ? 0xdd : 0xd6) + i); count(Math.abs(r)); return; } } F.setFloat64(0, v); put(0xd9); for (let i = 0; i < 8; i++) put(F.getUint8(i));
}
// Digits behind the point that all numbers of a table need, -1 = this is none
const TEN = [1, 10, 100, 1000], digits = (v, w) => { let d = 0; for (const r of v) { if (!Array.isArray(r) || r.length !== w) return -1; for (const e of r) { if (typeof e !== 'number' || Math.abs(e) > 2 ** 40) return -1; while (Math.round(e * TEN[d]) / TEN[d] !== e) if (++d > 3) return -1; } } return d; };
function value(v, seen, d) {
  if (d > DEEP) throw new Error('deep'); if (typeof v === 'number') return number(v); if (typeof v === 'string') return text(v); if (v === null) return put(0xdc); if (typeof v === 'boolean') return put(v ? 0xda : 0xdb);
  if (Array.isArray(v)) { const L = v.length; if (L > 1 && v.every(e => Number.isInteger(e) && Math.abs(e) < 2 ** 48)) { put(0xd1); count(L); let was = 0; for (const e of v) { both(e - was); was = e; } return; } const w = L > 1 && Array.isArray(v[0]) ? v[0].length : 0, k = w > 0 && w < 9 ? digits(v, w) : -1; if (k >= 0) { put(0xfc); count(L); put(w * 4 + k); const was = new Array(w).fill(0); for (const r of v) for (let i = 0; i < w; i++) { const e = Math.round(r[i] * TEN[k]); both(e - was[i]); was[i] = e; } return; } if (L < 16) put(0xc0 + L); else { put(0xd0); count(L); } for (const e of v) value(e, seen, d + 1); return; }
  const K = Object.keys(v), odd = K.some(k => k.includes(',')), s = odd ? '' : 'o' + K.join(), i = SHAPE.get(s), j = seen.get(s); if (i !== undefined) put(0xa0 + i); else if (j !== undefined) put(0xe0 + j); else { put(0xd2); count(K.length); for (const k of K) { if (NEVER.has(k)) throw new Error('name'); text(k); value(v[k], seen, d + 1); } if (seen.n < OWN) { if (!odd) seen.set(s, seen.n); seen.n++; } /* only now: one inside may have the same names, and the other side knows them all only here */ return; } for (const k of K) value(v[k], seen, d + 1);
}
export function brief(s) { try { n = 0; const seen = new Map(); seen.n = 0; value(JSON.parse(s), seen, 0); } catch { return ''; } if (n * 16 / 13 > s.length - 4) return ''; return letters(out.subarray(0, n)); }

export function long(s) {
  const u = bytesOf(s), L = u.length, seen = []; let at = 0; const bad = () => { throw new Error('rubbish'); }, next = () => at < L ? u[at++] : bad(), many = () => { let v = 0, k = 1; for (;;) { const b = next(); v += (b & 127) * k; if (b < 128) break; k *= 128; if (k > 2 ** 49) bad(); } return v; }, both = () => { const v = many(); return v % 2 ? -(v + 1) / 2 : v / 2; }, upto = max => { const v = many(); return v > max ? bad() : v; };
  const name = () => { const k = get(DEEP); return typeof k !== 'string' || NEVER.has(k) ? bad() : k; }, get = d => {
    const b = next(); if (b < 0x40) return b; if (b < 0xa0) return W[b - 0x40] ?? bad(); if (b < 0xd0 && b > 0xbf || b === 0xd0) { const N = b === 0xd0 ? upto(L - at) : b - 0xc0, A = []; if (d >= DEEP) bad(); for (let i = 0; i < N; i++) A.push(get(d + 1)); return A; }
    if (b < 0xc0 || b >= 0xe0 && b < 0xfc) { const K = b < 0xc0 ? PART[b - 0xa0] : seen[b - 0xe0], o = {}; if (!K || d >= DEEP) bad(); for (const k of K) o[k] = get(d + 1); return o; }
    switch (b) {
      case 0xd1: { const N = upto(L - at), A = []; let was = 0; for (let i = 0; i < N; i++) A.push(was += both()); return A; }
      case 0xd2: { if (d >= DEEP) bad(); const N = upto(L - at), K = [], o = {}; for (let j = 0; j < N; j++) { const k = name(); K.push(k); o[k] = get(d + 1); } if (seen.length < OWN) seen.push(K); return o; }
      case 0xd3: { const N = upto(L - at); at += N; return words.decode(u.subarray(at - N, at)); }
      case 0xd4: return many() + 64; case 0xd5: return -many() - 1; case 0xd6: case 0xd7: case 0xd8: return many() / TEN[b - 0xd5]; case 0xdd: case 0xde: case 0xdf: return -many() / TEN[b - 0xdc];
      case 0xfc: { const N = upto(L - at), s = next(), w = s >> 2, k = TEN[s & 3], A = [], was = new Array(w).fill(0); if (!w || w > 8 || N * w > L - at || d >= DEEP) bad(); for (let j = 0; j < N; j++) { const r = []; for (let i = 0; i < w; i++) r.push((was[i] += both()) / k); A.push(r); } return A; }
      case 0xd9: { if (at + 8 > L) bad(); for (let i = 0; i < 8; i++) F.setUint8(i, u[at++]); const v = F.getFloat64(0); return Number.isFinite(v) ? v : bad(); }
      case 0xda: return true; case 0xdb: return false; case 0xdc: return null;
    } return bad();
  }; const v = get(0); return at === L && v !== null && typeof v === 'object' ? v : bad();
}
