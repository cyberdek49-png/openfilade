// What comes from another computer can be anything: a changed game may run there. The pages show names, lines and titles of other people, and some of them put their parts together as HTML. So no text gets in here that could be more than a text; whatever a page does with it later, it stays letters.
//   tame(v)         changes v in place and gives it back: < and > become angle quotes, signs that nobody can see go, very long texts are cut, and what lies deeper than anything of ours goes too. Words that every object answers to (constructor) are no names for a part
//   sound(bytes)    a state of the world (sim/save.js) that somebody else has sent: false if one of its texts has signs that no battle of ours has
//   foul(text)      a text of JSON that somebody else has sent: does it name what all objects share, or hide a plain letter behind a number, as no page of ours does?
//   fair(opt)       can a page build a battle from these options? What the hub has asked its host (hub.js) is asked here once more, because the hub may be a changed one too
const LONG = 4000, DEEP = 14, SIGNS = /[<>\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/, ALL = new RegExp(SIGNS.source, 'g'), NEVER = new Set(['__proto__', 'constructor', 'prototype']), SIDE = 20;
const plain = s => { if (s.length > LONG) s = s.slice(0, LONG); return SIGNS.test(s) ? s.replace(ALL, c => c === '<' ? '\u2039' : c === '>' ? '\u203a' : '') : s; }, part = (v, d) => typeof v === 'string' ? plain(v) : v === null || typeof v !== 'object' || ArrayBuffer.isView(v) ? v : d > DEEP ? null : tame(v, d);
export function tame(v, d = 0) {
  if (v === null || typeof v !== 'object' || ArrayBuffer.isView(v)) return typeof v === 'string' ? plain(v) : v; if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) { const a = v[i], b = part(a, d + 1); if (a !== b) v[i] = b; } return v; }
  for (const k of Object.keys(v)) { if (NEVER.has(k) || k.length > 200 || SIGNS.test(k)) { delete v[k]; continue; } const a = v[k], b = part(a, d + 1); if (a !== b) v[k] = b; } return v;
}
export const foul = s => /"(__proto__|constructor|prototype)"|(^|[^\\])(\\\\)*\\u00[2-7]/i.test(s);
export function sound(u) { try { const n = new DataView(u.buffer, u.byteOffset, u.byteLength).getUint32(8), s = new TextDecoder().decode(u.subarray(16, 16 + n)); return n < u.length && !/[<>]/.test(s) && !foul(s); } catch { return false; } }
const thing = o => o !== null && typeof o === 'object' && !Array.isArray(o), size = s => s === undefined || (typeof s === 'string' ? /^[a-z]{1,12}$/.test(s) : s > 0 && s <= 2880);
export const fair = o => thing(o) && Array.isArray(o.teams) && o.teams.length > 1 && o.teams.length <= 4 && o.teams.every(T => thing(T) && Array.isArray(T.players) && T.players.length > 0 && T.players.length <= SIDE && T.players.every(thing)) && thing(o.rules) && thing(o.map) && size(o.map.size) && (o.map.edits === undefined || thing(o.map.edits));
