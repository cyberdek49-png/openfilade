// What all parts of the online world agree on: numbers of the messages, sizes, times, seasons, small tools. Nothing in src/world has a clock, a connection or a page of its own: time always comes in as an argument, in seconds since 1970 (UTC).
//   KIND.line -> 26321     NAME[26321] -> 'line'     RULE.line -> { max: 2048, keep: 0, ... }     what a message of this kind may be
//   seasonOf(1798700000) -> '2026-12'     dayOf('2026-12', 1798700000) -> 30 (0 = the first)     begin('2027-01') -> 1798761600     days('2027-02') -> 28     nextSeason('2026-12') -> '2027-01'
//   regionOf('Europe/Berlin', -60) -> 'eu'     zone = Intl.DateTimeFormat().resolvedOptions().timeZone, off = new Date().getTimezoneOffset(), for zones nobody knows
//   short(key) -> 'vH3kQ0sZr7a'     eleven characters instead of 64 letters, what lists and world.json use. long(short of 43) / tight(key) -> all 256 bits in 43 characters and back
//   dice(...words) -> function that draws numbers 0 .. 1, the same on every machine     fnv(text) -> 32 bit number     canon(value) -> JSON with sorted names, what gets signed
import { rng32, hashStr } from '../ui/places.js';
import { TAG, WORLD, inWorld } from '../net/kinds.js';
// A page opened with ?world=test lives in a world of its own: other tag, other names of regions, halls and seasons, and it never sees the file of the real world
export { WORLD, inWorld };
export const APP = TAG, RULES = 1, ARMIES = ['west', 'east', 'rebel'], REGIONS = ['eu', 'na-e', 'na-w', 'sa', 'as', 'oc'], DOING = ['hall', 'lobby', 'battle', 'front'];
// 26322, 26323 and 26325 belong to src/net, here they only pass the gate. 26324 never goes to a board: it is the form in which people sign the card, the minutes and the end of a battle (result.js)
export const KIND = { here: 26320, line: 26321, word: 26322, frame: 26323, stamp: 26324, find: 26325, lobby: 36320, profile: 36321, alliance: 36322, map: 36323, talk: 36324, result: 4720, report: 4721, letter: 4722, motion: 4723 }, NAME = Object.fromEntries(Object.entries(KIND).map(([k, v]) => [v, k]));
export const MIN = 60, HOUR = 3600, DAY = 86400, WHOLE = 8 * MIN; // WHOLE: a battle that is over sooner counts only in part
// max = longest text of the whole message in bytes, back = how old it may be when it comes (s), keep = seconds a relay should keep it (0 = not at all), d = it has a name of its own (tag d) and replaces the older one
export const AHEAD = 10 * MIN, RULE = {
  here: { max: 2048, back: 2 * MIN, keep: 0 }, line: { max: 2048, back: 2 * MIN, keep: 0 }, word: { max: 6144, back: 2 * MIN, keep: 0 }, find: { max: 2048, back: 2 * MIN, keep: 0 }, frame: { max: 16384, back: 2 * MIN, keep: 0 }, stamp: { max: 2048, back: 0, keep: 0 },
  lobby: { max: 6144, back: 21 * MIN, keep: 20 * MIN, d: 1 }, profile: { max: 8192, back: 400 * DAY, keep: 400 * DAY, d: 1 }, alliance: { max: 12288, back: 400 * DAY, keep: 400 * DAY, d: 1 }, map: { max: 61440, back: 400 * DAY, keep: 400 * DAY, d: 1 }, talk: { max: 10240, back: 14 * DAY, keep: 14 * DAY, d: 1 },
  result: { max: 16384, back: 72 * DAY, keep: 72 * DAY }, report: { max: 2048, back: 30 * DAY, keep: 30 * DAY }, letter: { max: 4096, back: 14 * DAY, keep: 14 * DAY }, motion: { max: 2048, back: 60 * DAY, keep: 60 * DAY },
};
// --- time -----------------------------------------------------------------------------------------------------------
const two = n => String(n).padStart(2, '0');
export const SEASON = /^20\d\d-(0[1-9]|1[0-2])$/;
export const seasonOf = t => { const d = new Date(t * 1000); return d.getUTCFullYear() + '-' + two(d.getUTCMonth() + 1); };
export const begin = s => Date.UTC(+s.slice(0, 4), +s.slice(5) - 1, 1) / 1000, days = s => new Date(Date.UTC(+s.slice(0, 4), +s.slice(5), 0)).getUTCDate(), finish = s => begin(s) + days(s) * DAY;
export const dayOf = (s, t) => Math.floor((t - begin(s)) / DAY), nextSeason = s => seasonOf(finish(s) + 1), lastSeason = s => seasonOf(begin(s) - 1);
// --- where somebody lives, as far as the way of a message is concerned: Africa and the Near East are nearest to Europe ----
const WEST = /^America\/(Los_Angeles|Vancouver|Tijuana|Phoenix|Denver|Boise|Edmonton|Whitehorse|Dawson|Dawson_Creek|Fort_Nelson|Anchorage|Juneau|Sitka|Nome|Hermosillo|Mazatlan|Chihuahua|Ciudad_Juarez|Yellowknife|Inuvik|Cambridge_Bay|Creston|Metlakatla|Yakutat|Adak)$|^Pacific\/Honolulu$|^US\/(Pacific|Mountain|Arizona|Alaska|Hawaii)/, SOUTH = /^America\/(Sao_Paulo|Argentina|Buenos_Aires|Santiago|Lima|Bogota|Caracas|La_Paz|Montevideo|Asuncion|Guayaquil|Fortaleza|Recife|Bahia|Belem|Manaus|Cuiaba|Campo_Grande|Porto_Velho|Boa_Vista|Rio_Branco|Araguaina|Maceio|Santarem|Eirunepe|Noronha|Cayenne|Paramaribo|Guyana|Punta_Arenas|Coyhaique)/, NEAR = /^Asia\/(Jerusalem|Tel_Aviv|Beirut|Damascus|Amman|Baghdad|Riyadh|Kuwait|Qatar|Bahrain|Dubai|Muscat|Aden|Nicosia|Famagusta|Istanbul|Tbilisi|Yerevan|Baku|Tehran|Gaza|Hebron)$/;
export const regionOf = (zone = '', off = 0) => { const z = String(zone); if (WEST.test(z)) return 'na-w'; if (SOUTH.test(z)) return 'sa'; if (NEAR.test(z) || /^(Europe|Africa|Atlantic|Arctic)\//.test(z)) return 'eu'; if (/^(America|US|Canada)\//.test(z)) return 'na-e'; if (/^(Australia|Pacific|Antarctica)\//.test(z)) return 'oc'; if (/^(Asia|Indian)\//.test(z)) return 'as'; const h = -off / 60; return h < -6.5 ? 'na-w' : h < -3.5 ? 'na-e' : h < -1.5 ? 'sa' : h < 4.6 ? 'eu' : h < 9.4 ? 'as' : 'oc'; };
// --- letters ----------------------------------------------------------------------------------------------------------
export const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', SIX = new Int8Array(128).fill(-1); [...B64].forEach((c, i) => { SIX[c.charCodeAt(0)] = i; });
const HEX = /^[0-9a-f]+$/; export const isKey = s => typeof s === 'string' && s.length === 64 && HEX.test(s), isSig = s => typeof s === 'string' && s.length === 128 && HEX.test(s);
// 6 bits a letter instead of 4. Works for every number of hex letters, the last one is filled up with zeros
export const tight = h => { let s = '', v = 0, n = 0; for (let i = 0; i < h.length; i++) { const c = h.charCodeAt(i); v = v << 4 | (c > 96 ? c - 87 : c - 48); n += 4; if (n >= 6) { n -= 6; s += B64[v >> n & 63]; v &= (1 << n) - 1; } } return n ? s + B64[v << 6 - n & 63] : s; };
export const wide = (s, len) => { let h = '', v = 0, n = 0; for (let i = 0; i < s.length && h.length < len; i++) { const c = SIX[s.charCodeAt(i) & 127]; if (c < 0) return ''; v = v << 6 | c; n += 6; while (n >= 4 && h.length < len) { n -= 4; h += (v >> n & 15).toString(16); } v &= (1 << n) - 1; } return h.length === len ? h : ''; };
export const short = key => tight(key.slice(0, 17)).slice(0, 11), isShort = s => typeof s === 'string' && /^[A-Za-z0-9_-]{11}$/.test(s);
// Numbers as letters, for lists with thousands of rows
export const put6 = (v, n) => { let s = ''; v = Math.max(0, Math.min(64 ** n - 1, Math.round(v))); for (let i = 0; i < n; i++) { s = B64[v % 64] + s; v = Math.floor(v / 64); } return s; }, get6 = (s, i, n) => { let v = 0; for (let k = i; k < i + n; k++) v = v * 64 + SIX[s.charCodeAt(k) & 127]; return v; };
export const canon = v => Array.isArray(v) ? '[' + v.map(canon).join() + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join() + '}' : JSON.stringify(v ?? null);
// --- numbers ------------------------------------------------------------------------------------------------------------
export const fnv = hashStr, dice = (...w) => rng32(hashStr(w.join('\n'))), clamp = (v, a, b) => v < a ? a : v > b ? b : v, int = (v, a, b, d = a) => Number.isInteger(v) && v >= a && v <= b ? v : d, whole = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
export const tagOf = (e, k) => { for (const t of e.tags) if (t[0] === k) return t[1]; return ''; };
