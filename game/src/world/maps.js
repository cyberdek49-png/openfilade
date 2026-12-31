// Maps that players have made and want to share. A map is a list of changes to a generated ground, never a picture, so it goes through the same check as everything from outside (cleanMap).
//   await packMap(map, { name, seats, about }) -> { ok, why, content, hash, size }        map = map options with edits, as the editor and the library keep them        why: 'edits' (nothing of his own in it), 'short' 'long' 'letters' 'scripts' 'way' 'taken' (its name), 'size' (over 58 KB)
//   readMap(event) -> { id, key, at, name, about, sides, seats, size, theme, hash, z } | null       the head, for lists. The map itself stays packed
//   await openMap(head) -> map options, ready for the setup | null       null = broken, too large, or another map than its number says
//   mapHash(map) -> '7dKq0aZ_3xP'       the same map has the same number everywhere: 66 bits, nobody can make a second one with it. This is what stands on the card of a battle
import { canon, isShort, tight, whole } from './base.js';
import { cleanTitle, plain } from './names.js';
import { cleanMap } from '../ui/modes-def.js';
import { sha } from '../net/secret.js';
import { hex } from '../net/keys.js';
import { squeeze } from '../net/pack.js';
import { bytesOf, letters } from '../net/stream.js';

const PACKED = 58000, OPEN = 400000, SIZE = ['small', 'medium', 'large', 'xlarge'], utf8 = new TextEncoder();
export const mapHash = m => { const c = cleanMap(m); return c.edits ? tight(hex(sha(canon(c))).slice(0, 18)).slice(0, 11) : ''; };
// A packed text of 50 KB can hold 50 MB: whatever comes out is counted while it comes
async function swell(u8, most) { const r = new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip')).getReader(), D = new TextDecoder(); let s = '', n = 0; for (;;) { const { done, value } = await r.read(); if (done) return s + D.decode(); n += value.length; if (n > most) { r.cancel().catch(() => {}); throw new Error('size'); } s += D.decode(value, { stream: true }); } }
export async function packMap(map, { name, seats = 2, about = '' } = {}) {
  const no = why => ({ ok: false, why, content: null, hash: '', size: 0 }), m = cleanMap(map), N = cleanTitle(name); if (!m.edits?.ops?.length) return no('edits'); if (!N.ok) return no(N.why); const z = letters(await squeeze(utf8.encode(JSON.stringify(m)))), hash = mapHash(m), content = { v: 1, name: N.name, about: plain(about, 160), sides: m.edits.sides || 2, seats: whole(seats, 2, 40) ? seats : 2, size: m.size || 'medium', theme: m.theme || 'autumn', hash, z }, size = JSON.stringify(content).length; return size > PACKED ? no('size') : { ok: true, why: '', content, hash, size };
}
export function readMap(e) { let o; try { o = JSON.parse(e.content); } catch { return null; } const N = cleanTitle(o?.name); return o?.v === 1 && N.ok && isShort(o.hash) && typeof o.z === 'string' && whole(o.sides, 1, 4) && whole(o.seats, 2, 40) && SIZE.includes(o.size) && typeof o.theme === 'string' && /^[a-z]{1,12}$/.test(o.theme) ? { id: e.pubkey.slice(0, 16) + o.hash, key: e.pubkey, at: e.created_at, name: N.name, about: plain(o.about, 160), sides: o.sides, seats: o.seats, size: o.size, theme: o.theme, hash: o.hash, z: o.z } : null; }
export async function openMap(h) { try { const m = cleanMap(JSON.parse(await swell(bytesOf(h.z), OPEN))); return m.edits && mapHash(m) === h.hash ? m : null; } catch { return null; } }
