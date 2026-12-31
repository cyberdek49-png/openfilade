// Maps that players have made and want to share. A map is a list of changes to a generated ground, never a picture, so it goes through the same check as everything from outside (cleanMap).
//   await packMap(map, { name, seats, about }) -> { ok, why, content, hash, size }        map = map options with edits, as the editor and the library keep them        why: 'edits' (nothing of his own in it), 'short' 'long' 'letters' 'scripts' 'way' 'taken' (its name), 'size' (over 58 KB)
//   readMap(event) -> { id, key, at, name, about, sides, seats, size, theme, hash, z } | null       the head, for lists. The map itself stays packed. { id, key, at, hash, gone: true } = its maker has taken it back
//   await openMap(head) -> map options, ready for the setup | null       null = broken, too large, or another map than its number says
//   mapHash(map) -> '7dKq0aZ_3xP'       the number of a map of somebody's own, '' for all others. The same ground has the same number everywhere, 66 bits, nobody can make a second one with it. It stands on the card of a battle and on a game in the list
import { canon, isShort, tagOf, tight, whole } from './base.js';
import { cleanTitle, plain } from './names.js';
import { cleanMap } from '../ui/modes-def.js';
import { sha } from '../net/secret.js';
import { hex } from '../net/keys.js';
import { squeeze } from '../net/pack.js';
import { bytesOf, letters } from '../net/stream.js';

const PACKED = 58000, OPEN = 400000, SIZE = ['small', 'medium', 'large', 'xlarge', 'huge', 'giant'], utf8 = new TextEncoder();
// What makes a ground what it is, in this order. Its name, the time of day and a sandstorm are no part of it: they can be changed in the room, and it is the same ground still. What is missing has the value it had when this was written. NOTHING HERE MAY EVER CHANGE, else no map that somebody has published opens any more
const PARTS = Object.entries({ v: 1, old: 0, type: 'village', size: 'medium', theme: 'autumn', seed: 1, towns: 3, city: 'none', rivers: 0, hills: 1, woods: 2, flags: 3, starts: 'facing' });
export const mapHash = m => { const c = cleanMap(m), e = c.edits; return e ? tight(hex(sha(canon([...PARTS.map(([k, v]) => c[k] ?? v), e.sides, e.flags, e.starts, e.ops]))).slice(0, 18)).slice(0, 11) : ''; };
// A packed text of 50 KB can hold 50 MB: whatever comes out is counted while it comes
async function swell(u8, most) { const r = new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip')).getReader(), D = new TextDecoder(); let s = '', n = 0; for (;;) { const { done, value } = await r.read(); if (done) return s + D.decode(); n += value.length; if (n > most) { r.cancel().catch(() => {}); throw new Error('size'); } s += D.decode(value, { stream: true }); } }
export async function packMap(map, { name, seats = 2, about = '' } = {}) {
  const no = why => ({ ok: false, why, content: null, hash: '', size: 0 }), m = cleanMap(map), N = cleanTitle(name); if (!m.edits?.ops?.length) return no('edits'); if (!N.ok) return no(N.why); const z = letters(await squeeze(utf8.encode(JSON.stringify(m)))), hash = mapHash(m), content = { v: 1, name: N.name, about: plain(about, 160), sides: m.edits.sides || 2, seats: whole(seats, 2, 40) ? seats : 2, size: m.size || 'medium', theme: m.theme || 'autumn', hash, z }, size = JSON.stringify(content).length; return size > PACKED ? no('size') : { ok: true, why: '', content, hash, size };
}
export function readMap(e) {
  let o; try { o = JSON.parse(e.content); } catch { return null; } const hash = tagOf(e, 'd'), head = { id: e.pubkey.slice(0, 16) + hash, key: e.pubkey, at: e.created_at }; if (o?.v !== 1 || !isShort(hash)) return null; if (o.gone === 1) return { ...head, hash, gone: true };
  const N = cleanTitle(o.name); return N.ok && o.hash === hash && typeof o.z === 'string' && whole(o.sides, 1, 4) && whole(o.seats, 2, 40) && SIZE.includes(o.size) && typeof o.theme === 'string' && /^[a-z]{1,12}$/.test(o.theme) ? { ...head, name: N.name, about: plain(o.about, 160), sides: o.sides, seats: o.seats, size: o.size, theme: o.theme, hash, z: o.z } : null;
}
// The name inside is nobody's check: everybody in the battle would read it, so the one that was looked at takes its place
export async function openMap(h) { try { const m = cleanMap(JSON.parse(await swell(bytesOf(h.z), OPEN))); if (!m.edits || mapHash(m) !== h.hash) return null; m.edits.name = h.name; return m; } catch { return null; } }
