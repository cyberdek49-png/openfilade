// Who somebody is: name, emblem, motto, the work he did once to be born, the file in which he takes himself along to another computer.
//   newProfile({ name, emblem?, motto?, army?, alliance?, since? }) -> { name: 'Falk', emblem: [2, 7, 4, 0], motto: '', army: 0, alliance: '', since: 1798700000 }        throws an error with the key of cleanName when the name is not possible
//   cleanProfile(any) -> { ok, why, profile }          why: 'shape' or one of cleanName's. Unknown things are left out, bad ones replaced. profile.sum = { battles, won, hours, lost, kills } are his own words, nobody has checked them
//   birth(key, { now, need = 20, stop }) -> Promise('rk3v9c.1234567890')      once per person, beside the page: under a second on a good computer, some seconds on a slow one. bornOk(key, born, need) -> boolean (8 microseconds, the second time none)      bornAt(born) -> the time he says he was born
//   saveFile(K, { profile, born, now, word }) -> Promise({ name: 'Falk-K7QF.ofme', text })      whoever has the file is this person, and the page has to say so. word = password, then nobody else can open it
//   loadFile(text, word) -> Promise({ ok, why, secret, born, profile })         why: 'shape' (not such a file), 'word' (it needs one, or it is the wrong one), 'broken' (key and secret do not fit)
// What the work is worth: 20 bits are a million fingerprints, one in twenty needs three. A page does up to 3 million a second, a program on eight cores 200 million, a graphics card some thousand million. It stops whoever tries it in a browser, not somebody with a graphics card (docs/design/online-world.md, "What nobody can prevent"). On a slow computer 22 bits took 25 and 39 s, and nobody who wants to join a battle waits that long: so 20 it is, and assets/block.json asks for more when too many are born.
import { Keys, bits, hex, lock, unlock, work } from '../net/keys.js';
import { sha, stretch } from '../net/secret.js';
import { ARMIES, isKey, isShort, whole } from './base.js';
import { cleanEmblem, cleanName, emblemOf, mark, plain } from './names.js';

export const BIRTH = 20, MOTTO = 60;
const FORM = /^[0-9a-z]{6,7}\.[1-9]\d{9}$/, before = (key, t) => `openfilade birth 1 ${key} ${t} `;
export async function birth(key, { now, need = BIRTH, stop } = {}) { const t = Math.floor(now).toString(36); return t + '.' + await work(before(key, t), '', need, stop); }
const known = new Map(); // who has shown his work once need not show it again
export function bornOk(key, born, need = BIRTH) { if (typeof born !== 'string' || born.length > 18) return false; const id = key + born, old = known.get(id); if (old !== undefined) return old >= need; if (!FORM.test(born)) return false; const i = born.indexOf('.'), n = bits(hex(sha(before(key, born.slice(0, i)) + born.slice(i + 1)).subarray(0, 8))); if (known.size > 30000) known.clear(); known.set(id, n); return n >= need; }
export const bornAt = born => FORM.test(born || '') ? parseInt(born, 36) : 0;

const SUM = ['battles', 'won', 'hours', 'lost', 'kills'], sumOf = s => Object.fromEntries(SUM.map(k => [k, whole(Math.round(s?.[k]), 0, 1e7) ? Math.round(s[k]) : 0]));
export function cleanProfile(o) { if (!o || typeof o !== 'object' || Array.isArray(o)) return { ok: false, why: 'shape', profile: null }; const N = cleanName(o.name); if (!N.ok) return { ok: false, why: N.why, profile: null }; return { ok: true, why: '', profile: { name: N.name, emblem: cleanEmblem(o.emblem), motto: plain(o.motto, MOTTO), army: whole(o.army, 0, ARMIES.length - 1) ? o.army : -1, alliance: isShort(o.alliance) ? o.alliance : '', since: whole(o.since, 1.7e9, 4e9) ? o.since : 0, sum: sumOf(o.sum) } }; }
export function newProfile(o) { const C = cleanProfile(o); if (!C.ok) throw new Error(C.why); return C.profile; }
export const emblemFor = (key, profile) => profile?.emblem || emblemOf(key);

export async function saveFile(K, { profile, born = '', now = 0, word = '' }) {
  const o = { openfilade: 'me', v: 1, name: profile.name, mark: mark(K.me), key: K.me, born, saved: Math.floor(now), profile }; if (word) { o.salt = hex(globalThis.crypto.getRandomValues(new Uint8Array(12))); o.box = await lock(stretch(word, o.salt), K.secret); } else o.secret = K.secret;
  return { name: (profile.name.replace(/[^\p{L}\p{M}\p{N}_-]+/gu, '') || 'me') + '-' + o.mark + '.ofme', text: JSON.stringify(o, null, 1) };
}
export async function loadFile(text, word = '') {
  const no = why => ({ ok: false, why, secret: '', born: '', profile: null }); if (typeof text !== 'string' || text.length > 40000) return no('shape'); let o; try { o = JSON.parse(text); } catch { return no('shape'); } if (o?.openfilade !== 'me' || o.v !== 1 || !isKey(o.key)) return no('shape');
  let secret = o.secret; if (!secret) { if (!word || typeof o.box !== 'string' || typeof o.salt !== 'string') return no(typeof o.box === 'string' ? 'word' : 'broken'); try { secret = await unlock(stretch(word, o.salt), o.box); } catch { return no('word'); } }
  if (!isKey(secret)) return no('broken'); try { if (new Keys(secret).me !== o.key) return no('broken'); } catch { return no('broken'); } const C = cleanProfile(o.profile); return { ok: true, why: '', secret, born: bornOk(o.key, o.born, 1) ? o.born : '', profile: C.profile };
}
