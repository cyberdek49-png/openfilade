// Names, the four letters behind them, emblems, and who looks like whom.
//   cleanName('  Falk ') -> { ok: true, name: 'Falk', why: '' }        refused: why = 'short' (under 3, under 2 where one sign is a whole syllable), 'long' (over 16, or wider than 20 columns), 'letters' (signs that do not belong there, no letter at all), 'scripts' (more than two scripts, or two in one word), 'way' (letters from right to left and from left to right mixed), 'taken' (reads like the game itself)
//   cleanTitle(text) -> the same for names of alliances, maps and games: up to 24 signs       cleanTag('nsh') -> 'NSH' | ''      two to five letters or digits of one script, the sign of an alliance
//   mark(key) -> 'K7QF'         four letters out of the key, always the same for the same person. None of 0 O 1 I L 8 B 5 S 2 Z is in it
//   face('Fa1k') -> 'falk'      what is left when everything is taken away that the eye does not notice: big and small, accents, l I 1, o 0, rn m, Cyrillic and Greek letters that look Latin, double letters, signs between the letters
//   alike('Falk', 'FALIK') -> false     alike('Falk', 'Fаlk') -> true
//   shown([{ key, name }], elders?) -> Map(key -> { mark: 'K7QF', twin: false })      for a list on the screen. twin = somebody else in it, or an elder one (Map face -> [keys]), looks like him, so the mark has to stand behind the name; two with the same four letters get longer ones until they differ
//   plain(text, 200) -> text for lines, mottos and titles: one line, no invisible signs, nothing that turns the direction of the writing, no towers of accents, at most so many signs
//   EMBLEM.forms, .signs (ids of icons.js), .colours (#rrggbb)       emblem = [form, sign, colour of the ground, colour of the sign], four small numbers      cleanEmblem(any) -> emblem | null      emblemOf(key) -> emblem for somebody who has not chosen one
//   foul(text) -> boolean      soften(text) -> the same text with foul words covered by dots. The words stand in the game only as numbers (foulwords.js)
// A name on the page always belongs into <bdi>: a name from right to left would otherwise turn the letters around it.
import { sha } from '../net/secret.js';
import { fnv } from './base.js';
import { FOUL } from './foulwords.js';

// --- what may stand in a name ------------------------------------------------------------------------------------------
// Scripts in daily use (UAX 31). Those that are missing here (Cherokee, Lisu, Runic ...) consist to a good part of letters that look Latin
const SCRIPTS = ['Latin', 'Cyrillic', 'Greek', 'Armenian', 'Georgian', 'Hebrew', 'Arabic', 'Thaana', 'Devanagari', 'Bengali', 'Gurmukhi', 'Gujarati', 'Oriya', 'Tamil', 'Telugu', 'Kannada', 'Malayalam', 'Sinhala', 'Thai', 'Lao', 'Tibetan', 'Myanmar', 'Khmer', 'Ethiopic', 'Hangul', 'Han', 'Hiragana', 'Katakana', 'Bopomofo'], IS = SCRIPTS.map(s => new RegExp(`\\p{Script=${s}}`, 'u')), ASIAN = new Set(['Hangul', 'Han', 'Hiragana', 'Katakana', 'Bopomofo']), LEFT = new Set(['Hebrew', 'Arabic', 'Thaana']);
const LETTER = /\p{L}/u, SMALL = /\p{M}/u, DIGIT = /\p{Nd}/u, BETWEEN = ' _-.', SPLIT = /[ _\-.]+/;
// Letters without a picture, and small capitals, clicks and the like that only serve to imitate other letters
const NOT = /[\u115f\u1160\u3164\uffa0\u17b4\u17b5\u034f\u180b-\u180f\ufe00-\ufe0f\u01c0-\u01c3\u{e0100}-\u{e01ef}\u1d00-\u1dbf\ua720-\ua7ff\uab30-\uab6f\u02b0-\u02ff]/u, IPA = /[\u0250-\u02af]/u, IPA_OK = 'ɛɔɓɗɖɣʋʃʒəɨʉ', OWN = ['openfilade', 'admin', 'administrator', 'moderator', 'referee', 'system', 'server', 'official'];
let TAKEN = null; const scriptOf = c => { const n = c.codePointAt(0); if (n < 0x250) return 0; for (let i = 0; i < IS.length; i++) if (IS[i].test(c)) return i; return -1; };
const no = (why, name = '') => ({ ok: false, name, why });
export const cleanName = s => check(s, 16, 20), cleanTitle = s => check(s, 24, 30);
function check(s, most, broad) {
  if (typeof s !== 'string') return no('short'); if (s.length > 96) return no('long'); const name = s.normalize('NFKC').replace(/[\s\u00a0]+/gu, ' ').trim(), L = [...name]; let n = 0, wide = 0, marks = 0, gap = 0, letters = 0, left = false, right = false, word = -1; const all = new Set();
  for (const c of L) {
    if (BETWEEN.includes(c)) { if (++gap > 2) return no('letters', name); word = -1; marks = 0; n++; wide++; continue; } gap = 0; if (NOT.test(c) || IPA.test(c) && !IPA_OK.includes(c)) return no('letters', name);
    if (SMALL.test(c)) { if (word < 0 || ++marks > 2 || word < 3 && word >= 0 && marks > 1) return no('letters', name); continue; } marks = 0; if (DIGIT.test(c)) { n++; wide++; continue; } if (!LETTER.test(c)) return no('letters', name);
    const k = scriptOf(c); if (k < 0) return no('letters', name); const S = SCRIPTS[k], A = ASIAN.has(S); letters++; n++; wide += A ? 2 : 1; all.add(A ? 'Asia' : S); if (LEFT.has(S)) left = true; else right = true; const g = A ? 100 : k; if (word >= 0 && word !== g) return no('scripts', name); word = g;
  }
  if (!letters) return no(n ? 'letters' : 'short', name); if (n < (all.has('Asia') ? 2 : 3)) return no('short', name); if (n > most || wide > broad) return no('long', name); if (all.size > 2) return no('scripts', name); if (left && right) return no('way', name); if ((TAKEN ||= new Set(OWN.map(face))).has(face(name))) return no('taken', name); return { ok: true, name, why: '' };
}

const LOST = /[\p{Cc}\p{Cf}\p{Co}\p{Cn}\p{Cs}\u115f\u1160\u3164\uffa0\u034f\u2800]/gu, TOWER = /(\p{M}{3})\p{M}+/gu;
export const plain = (s, max = 200) => typeof s !== 'string' ? '' : [...s.slice(0, max * 4).replace(/[\s\u2028\u2029]+/gu, ' ').replace(/([\p{L}\p{M}\p{Emoji}\ufe0f])\u200d(?=[\p{L}\p{Emoji}])/gu, '$1\u0001').replace(LOST, c => c === '\u0001' ? '\u200d' : '').replace(TOWER, '$1').trim()].slice(0, max).join('').trim();

// --- who looks like whom -------------------------------------------------------------------------------------------------
// Pairs "foreign letter, what it looks like". Capitals stand on their own: Н is an H, н only a small one
const LOOK = new Map(), learn = s => { const L = [...s]; for (let i = 0; i + 1 < L.length; i += 2) LOOK.set(L[i], L[i + 1]); };
learn('аaбbвbгrеeѐeёeзeиuйuіiїiјjкkќkмmнhоoпnрpсcтtуyўyѕsхxһhԁdԛqԝwӏlьbчaъbљhњh'); learn('АAБbВBГrЕEЀEЁEЗeИNЙNІIЇIЈJКKЌKМMНHОOПnРPСCТTУYЎYЅSХXҺhԀdԚQԜWӀIЬbЧaЪb');
learn('αaβbγyδdεeζzηnθoιiκkλlμuνvξeοoπnρpσoςcτtυuφoχxψwωw'); learn('ΑAΒBΓrΔaΕEΖZΗHΘOΙIΚKΛaΜMΝNΞeΟOΠnΡPΣeΤTΥYΦoΧXΨwΩo'); learn('օoսuհhոnցgքpզqյjլlէtաwհhԼLՕOՍUՏSԱUԻhՀհ'); learn('ıiøoØOđdĐDłlŁLħhĦHŧtŦTðdÐDþpÞPŋnŊNəeƏeɛeƐEɔoƆOɓbɗdɖdɣyʋvʃlʒeɨiʉuƙkƁBƊDƘKƴyƳYſsßbẞB');
learn('ロ口エ工カ力タ夕ト卜ニ二ハ八ミ三へヘりリベべペぺー一ァアィイゥウェエォオッツャヤュユョヨヮワぁあぃいぅうぇえぉおっつゃやゅゆょよゎわ');
const DOUBLE = { æ: 'ae', œ: 'oe', Æ: 'ae', Œ: 'oe', ы: 'bl', Ы: 'bl', ш: 'w', Ш: 'w', щ: 'w', Щ: 'w', ю: 'lo', Ю: 'lo' }, SAME = { i: 'l', 1: 'l', j: 'l', 0: 'o', 5: 's', 2: 'z', 8: 'b', 3: 'e', 4: 'a', 7: 't', 6: 'b', 9: 'g', q: 'g', v: 'u' };
const FACES = new Map();
export function face(name) {
  const old = FACES.get(name); if (old !== undefined) return old; let s = '', last = ''; for (const c0 of String(name).normalize('NFKC').normalize('NFD')) { if (SMALL.test(c0) && c0.codePointAt(0) < 0x700) continue; if (BETWEEN.includes(c0)) continue; let c = DOUBLE[c0] || LOOK.get(c0) || c0; if (c.length < 3 && LOOK.has(c)) c = LOOK.get(c); if (c0 !== c || /[A-Z]/.test(c)) c = c.toLowerCase(); else c = c.toLowerCase(); if (DIGIT.test(c) && c > '9') c = String((c.codePointAt(0) - zeroOf(c)) % 10); for (const q of c) s += SAME[q] || q; }
  s = s.replace(/rn/g, 'm').replace(/uu/g, 'w').replace(/cl/g, 'd'); let o = ''; for (const c of s) { if (c !== last) o += c; last = c; } if (FACES.size > 20000) FACES.clear(); FACES.set(name, o); return o;
}
// The digits of every script stand in tens, one after the other
const zeroOf = c => { let n = c.codePointAt(0); while (DIGIT.test(String.fromCodePoint(n - 1)) && c.codePointAt(0) - n < 9) n--; return n; };
export const alike = (a, b) => face(a) === face(b);

// --- the letters behind the name -----------------------------------------------------------------------------------------
const ABC = '34679ACDEFGHJKMNPQRTUVWXY', MARKS = new Map();
export function mark(key, n = 4) { let m = MARKS.get(key); if (!m) { const u = sha('openfilade mark ' + key); m = ''; for (let i = 0; i < 12; i++) m += ABC[(u[i * 2] * 256 + u[i * 2 + 1]) % 25]; if (MARKS.size > 20000) MARKS.clear(); MARKS.set(key, m); } return m.slice(0, n); }
export function shown(list, elders) {
  const by = new Map(), out = new Map(); for (const p of list) { const f = face(p.name || ''), L = by.get(f); if (L) { if (!L.includes(p.key)) L.push(p.key); } else by.set(f, [p.key]); }
  for (const [f, L] of by) { const old = elders?.get(f)?.filter(k => !L.includes(k)) || [], all = [...L, ...old]; for (const key of L) { let n = 4; while (n < 12 && all.some(k => k !== key && mark(k, n) === mark(key, n))) n++; out.set(key, { mark: mark(key, n), twin: all.length > 1 }); } } return out;
}

export function cleanTag(s) { if (typeof s !== 'string' || s.length > 20) return ''; const t = s.normalize('NFKC').trim().toUpperCase(), L = [...t]; if (L.length < 2 || L.length > 5 || !L.every(c => /[\p{L}\p{Nd}]/u.test(c) && !NOT.test(c)) || !L.some(c => LETTER.test(c))) return ''; const S = new Set(L.filter(c => LETTER.test(c)).map(c => { const k = scriptOf(c); return ASIAN.has(SCRIPTS[k]) ? 100 : k; })); return S.size === 1 && !S.has(-1) && !(TAKENTAG ||= new Set(['ADMIN', 'MOD', 'MODS', 'STAFF', 'OWNER', 'BOT'].map(face))).has(face(t)) ? t : ''; }
let TAKENTAG = null;

// --- emblems -------------------------------------------------------------------------------------------------------------
export const EMBLEM = { forms: ['shield', 'round', 'square', 'diamond', 'hexagon', 'banner', 'arch', 'cross'], signs: ['star', 'leaf', 'rocket', 'drone', 'scope', 'mushroom', 'target', 'radio', 'heart', 'armour', 'shell', 'missile', 'grenade', 'flare', 'mine', 'hammer', 'pennant', 'power', 'jet', 'nuke', 'spade', 'wave', 'siren', 'watch'], colours: ['#ece7da', '#1f2326', '#7d1f1c', '#c9512f', '#d99a2b', '#7a7f3a', '#3f6b3c', '#2f7f7b', '#33557f', '#5b4a86', '#8b5e3c', '#8f989c'] };
// Ground and sign must differ, or nobody sees anything
export function cleanEmblem(e) { if (!Array.isArray(e) || e.length !== 4) return null; const M = [EMBLEM.forms.length, EMBLEM.signs.length, EMBLEM.colours.length, EMBLEM.colours.length]; for (let i = 0; i < 4; i++) if (!Number.isInteger(e[i]) || e[i] < 0 || e[i] >= M[i]) return null; return e[2] === e[3] ? null : [e[0], e[1], e[2], e[3]]; }
export function emblemOf(key) { const n = fnv('emblem' + key), a = 1 + (n >>> 9) % 11; return [n % 8, (n >>> 3) % 24, a, a === 11 ? 1 : 0]; }

// --- foul words ----------------------------------------------------------------------------------------------------------
// The page does not carry a list of swear words: only fingerprints, seven letters each, of whole words and of beginnings of words (foulwords.js, made and corrected with tools/foulwords.mjs). Written with numbers, stars in between, letters doubled or of another alphabet they are found all the same.
// A filter for ordinary evenings, no more: whoever wants to be read will find a way around it, for him there are mute, block and report
const sevens = s => (s.match(/.{7}/g) || []).map(q => parseInt(q, 36)), setsOf = (T, L) => [new Set(L.flatMap(k => sevens(T[k][0]))), new Set(L.flatMap(k => sevens(T[k][1])))], ALL = setsOf(FOUL, Object.keys(FOUL));
const tone = w => w.normalize('NFKC').normalize('NFD').toLowerCase().replace(/[\u0300-\u036f]/g, '').normalize('NFC').replace(/[013457]/g, c => 'oieast'['013457'.indexOf(c)]).replace(/(.)\1+/gu, '$1'), latin = w => [...w].map(c => { const q = LOOK.get(c) || c; return DOUBLE[q] || q; }).join('');
export const printOf = (w, stem = false) => fnv((stem ? 's' : 'w') + tone(w)).toString(36).padStart(7, '0');
const hit = (t, [W, S]) => { const L = [...t]; if (W.has(fnv('w' + t))) return true; for (let n = 2; n <= L.length && n < 14; n++) if (S.has(fnv('s' + L.slice(0, n).join('')))) return true; if (/[\u3040-\u30ff\u3400-\u9fff]/.test(t)) for (let i = 0; i < L.length; i++) for (let n = 1; n < 4; n++) if (W.has(fnv('w' + L.slice(i, i + n).join('')))) return true; return false; };
const nasty = (w, F) => { const q = w.replace(/@/g, 'a').replace(/\$/g, 's').replace(/[!|]/g, 'i').replace(/[*]/g, ''); return hit(tone(q), F) || hit(tone(latin(q)), F); }, parts = s => [...String(s).matchAll(/[\p{L}\p{M}\p{Nd}@$!*|]+/gu)].map(m => [m.index, m[0]]);
const found = (s, F) => { const P = parts(s); if (P.some(p => nasty(p[1], F))) return true; let run = ''; for (const [, w] of P) { if ([...w].length === 1) run += w; else run = ''; if (run.length > 3 && nasty(run, F)) return true; } return false; };
export const foul = s => found(s, ALL), foulIn = (s, langs, table = FOUL) => found(s, setsOf(table, langs));
export function soften(s) { let out = '', at = 0; for (const [i, w] of parts(s)) { if (!nasty(w, ALL)) continue; const L = [...w]; out += s.slice(at, i) + L[0] + '·'.repeat(Math.max(2, L.length - 1)); at = i + w.length; } return out + s.slice(at); }
