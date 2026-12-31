// The own hall of an alliance: what its members say to each other, and nobody else can read.
// There is no secret of the alliance that somebody would have to make, to hand out, and to make anew when one of them has gone. Whoever says something seals it himself for everybody who is on the list at that moment, like a letter to all of them. So nobody has to wait for the head, nobody can hand out a false secret, and who has been thrown out reads nothing from the next line on.
// Every member has one message on the boards, with what he has said in the last fortnight, and a new line takes its place: a hundred members are a hundred messages however much they talk, and who comes in the evening reads what was said in the morning. The boards see who writes, when, and for how many, but not what.
//   TALK = true        the one switch: false = nothing of it is asked for, sent or shown
//   await seal(K, members, lines) -> content of the message        K = Keys of the writer, members = keys of all who shall read it, himself among them, lines = [[second, text], ...]
//   await unseal(K, event) -> [[second, text], ...] | null: not for me, or broken        readers(content) -> Set of the first four letters of everybody it is sealed for, null = no such message        sign(key) -> these four letters
//   lineId(key, line) -> its name: whoever has the game open twice can say two things in one second
//   cut(lines, now) -> those of them that go into the next message: the last fortnight, MOST lines, BYTES together
// The content is { v: 1, n: twelve bytes by chance, k: [four letters of the reader, the word sealed for him], ..., x: the lines sealed with the word }. The word is a new one every time. A seal between two people proves who has written it (keys.js, pair): the same letters under another name open for nobody
import { DAY, fnv, isKey, short, whole } from './base.js';
import { plain } from './names.js';
import { AES, hex } from '../net/keys.js';
import { sha } from '../net/secret.js';
import { bytesOf, letters } from '../net/stream.js';

export const TALK = true, KEEP = 14 * DAY, MOST = 24, BYTES = 2800, LONG = 200, SIGN = 4, SEAL = 40, ROW = SIGN + SEAL;
const utf8 = new TextEncoder(), words = new TextDecoder(), chance = n => globalThis.crypto.getRandomValues(new Uint8Array(n)), box = u => AES.key(sha('openfilade talk 1 ' + hex(u))), size = s => utf8.encode(s).length;
export const sign = key => short(key).slice(0, SIGN), lineId = (key, l) => short(key) + l[0].toString(36) + fnv(l[1]).toString(36);
export function cut(L, now) { const out = []; let n = 2; for (let i = L.length - 1; i >= 0 && out.length < MOST; i--) { const [at, text] = L[i]; if (at < now - KEEP) break; n += size(JSON.stringify([at, text])) + 1; if (n > BYTES && out.length) break; out.unshift([at, text]); } return out; }

export async function seal(K, members, lines) {
  const n = chance(12), w = chance(16); let k = ''; for (const m of members) try { const q = letters(await AES.seal(K.pair(m), n, w)); k += sign(m) + q; } catch { /* a number that is nobody's key: whoever has put it on the list cannot silence the others with it */ }
  // How long the lines are is nobody's business either: they are filled up with blanks to the next 256 bytes
  const s = JSON.stringify(lines), u = utf8.encode(s + ' '.repeat(-size(s) & 255)); return JSON.stringify({ v: 1, n: letters(n), k, x: letters(await AES.seal(box(w), n, u)) });
}
const parts = s => { let o; try { o = JSON.parse(s); } catch { return null; } return o && o.v === 1 && typeof o.n === 'string' && o.n.length === 15 && typeof o.k === 'string' && o.k.length && o.k.length % ROW === 0 && typeof o.x === 'string' ? o : null; };
export function readers(content) { const o = parts(content), S = new Set(); if (!o) return null; for (let i = 0; i < o.k.length; i += ROW) S.add(o.k.substr(i, SIGN)); return S; }
export async function unseal(K, e) {
  const o = parts(e.content), me = sign(K.me); if (!o || !isKey(e.pubkey)) return null; const n = bytesOf(o.n); for (let i = 0; i < o.k.length; i += ROW) if (o.k.startsWith(me, i)) try { // two people with the same four letters: then the other one was meant
    const w = await AES.open(K.pair(e.pubkey), n, bytesOf(o.k.substr(i + SIGN, SEAL))), L = JSON.parse(words.decode(await AES.open(box(w), n, bytesOf(o.x)))), out = []; if (!Array.isArray(L)) return null;
    // In order, not from the future, nothing twice. What else stands in it is not looked at
    let last = e.created_at - KEEP; for (const q of L.slice(-MOST)) { if (!Array.isArray(q) || !whole(q[0], last, e.created_at)) continue; const text = plain(q[1], LONG); if (text && !out.some(o => o[0] === q[0] && o[1] === text)) { out.push([q[0], text]); last = q[0]; } } return out;
  } catch { /* the next one */ } return null;
}
