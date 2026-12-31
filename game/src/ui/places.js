// Invented place names for maps, sectors and flags. The same map options always give the same names, on every machine.
//   placeNames(mapOpt, n) -> [name of the area, first town, second town, ...]
export function rng32(a) { a = (a >>> 0) || 1; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const hashStr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
// Two halves per climate; every pair reads like a place, none is meant to be a real one.
const GREEN = [['Bran', 'Kalten', 'Vel', 'Oster', 'Hask', 'Mirk', 'Tolm', 'Garn', 'Lind', 'Rosk', 'Drav', 'Eschen', 'Wolm', 'Sarn', 'Birk', 'Falk', 'Grun', 'Holt', 'Morav', 'Stol', 'Ulm', 'Zell', 'Amber', 'Krem', 'Nord', 'Pell'], ['hof', 'ried', 'mark', 'feld', 'dorf', 'au', 'berg', 'itz', 'ow', 'brook', 'wald', 'stedt', 'ino', 'ava', 'mühl', 'furt', 'hain', 'eck', 'ice', 'moor']];
const DRY = [['Qasr', 'Tal', 'Wadi', 'Bir', 'Deir', 'Ain', 'Kafr', 'Jebel'], ['Harun', 'Amiri', 'Senn', 'Zahra', 'Massar', 'Tarin', 'Okba', 'Salim', 'Rahal', 'Dunya', 'Shamal', 'Nuri', 'Hamra', 'Yazin', 'Badran', 'Sidra']];
const AREA = { autumn: ['Fields', 'Heath', 'Valley', 'Ridge', 'Gap', 'Bend'], summer: ['Meadows', 'Valley', 'Hills', 'Crossing', 'Bend', 'Gap'], winter: ['Plain', 'Ridge', 'Forest', 'Pass', 'Frost', 'Heights'], desert: ['Flats', 'Wells', 'Road', 'Basin', 'Ridge', 'Gate'] };
const pick = (r, a) => a[(r() * a.length) | 0];
// Drawn again: what sounds like a place where people were murdered, like a holy place, a real front of our days or an insult. This is a game about a war that never was
const NEVER = new Set(['Birkau', 'Branau', 'Lindice', 'Tolmino', 'Nordmark', 'Ostermark', 'Grunwald', 'Deir Yazin', 'Jebel Harun', 'Wadi Rahal']), never = q => NEVER.has(q) || q.startsWith('Kafr ');
const draw = (r, theme) => theme === 'desert' ? pick(r, DRY[0]) + ' ' + pick(r, DRY[1]) : (() => { const a = pick(r, GREEN[0]); let b = pick(r, GREEN[1]); if (a.at(-1) === b[0]) b = pick(r, ['feld', 'hof', 'berg', 'dorf'].filter(q => q[0] !== a.at(-1))); return a + b; })();
export const oneName = (r, theme) => { let q; do q = draw(r, theme); while (never(q)); return q; };
export function placeNames(m, n = 6) {
  const r = rng32(Math.imul((m.seed | 0) + 77, 2654435761) ^ hashStr(m.theme || 'autumn')), used = new Set(), out = []; while (out.length < n + 1) { let q = oneName(r, m.theme); if (used.has(q)) continue; used.add(q); out.push(out.length ? q : r() < .55 ? q : q.split(' ').at(-1) + ' ' + pick(r, AREA[m.theme] || AREA.autumn)); }
  return out;
}
