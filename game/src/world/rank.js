// Points, ranks, rating and standing: what one battle is worth for one person. front.js adds it up.
//   RANKS -> 16 rows { id: 'boots', from: 0 }  ids for the texts: rank.boots ...         rankOf(1740) -> { i: 5, id: 'cutter', from: 1500, next: 2200, part: .34 }
//   THE ROW of a person in a season, whole numbers, so that it can be written down without loss: { p: points, r: rating, s: standing, a: army -1 .. 2, n: battles that counted, w: won, d: days since the first one (up to 15), t: battles of all seasons (up to 31), q: quarrels about results (up to 7), l: ran away (up to 15), f: print of the look of his name }
//   trustOf(row) -> 0 stranger | 1 known (3 battles and some standing) | 2 tried (20 battles, 14 days, standing)
//   STANDING is what makes ten thousand invented people worthless. No battle makes any: two people who have met come closer to each other, what one gets the other has given. Whoever plays with those who have some gets there within a week of evenings; a crowd that only plays among itself has none and gets none. 400 = a full person: proof(400) -> 1, proof(100) -> .25: how much somebody counts
//     kept in ten bits, up to 63 exactly, above that in steps of three percent: small(s) -> 0 .. 1023, large(small(s)) = coarse(s)
//   base(minutes, people, won: 1 | 0 | -1) -> points of a battle before all deductions: 25 minutes, 10 people, won: 84, lost: 45
//   add(row, points, proof of the opponents) -> gained. What was won from strangers counts half and lifts nobody above 1000 points (the fifth of sixteen ranks)
//   expect(difference of the rating) -> 0 .. 1 (table: Math.pow gives other last digits in other browsers)       rate(row, change, proof) -> changed. Against strangers nobody rises above 1200
const R = [['boots', 0], ['sandbag', 100], ['digger', 300], ['runner', 600], ['lookout', 1000], ['cutter', 1500], ['breacher', 2200], ['guide', 3000], ['pathfinder', 4000], ['trencher', 5200], ['breaker', 6600], ['vanguard', 8200], ['captain', 10000], ['keeper', 12500], ['guard', 15500], ['legend', 19000]];
export const RANKS = R.map(([id, from]) => ({ id, from }));
export function rankOf(points) { let i = 0; while (i < R.length - 1 && points >= R[i + 1][1]) i++; const from = R[i][1], next = R[i + 1]?.[1] ?? 0; return { i, id: R[i][0], from, next, part: next ? Math.round((points - from) / (next - from) * 100) / 100 : 1 }; }

export const FULL = 400, KNOWN = 40, START = 1000, K = 24, LOW = 1000, LOW_RATING = 1200, MANY = 12, BOTS = 5, FRESH = [1, .5, .25, 0];
export const newRow = () => ({ p: 0, r: START, s: 0, a: -1, n: 0, w: 0, d: 0, t: 0, q: 0, l: 0, f: 0 });
export const proof = s => s >= FULL ? 1 : s / FULL, trustOf = r => !r || r.t < 3 || r.s < KNOWN ? 0 : r.t >= 20 && r.d >= 14 && r.s >= 300 ? 2 : 1;
export const base = (minutes, people, won) => (20 + Math.min(45, minutes)) * (won > 0 ? 1.5 : won < 0 ? .8 : 1.1) * Math.min(1.5, 1 + Math.max(0, people - 2) * .03);
export function add(r, points, known) { const old = r.p, low = points * (1 - known) * .5; r.p = Math.min(32767, Math.max(r.p, Math.min(LOW, r.p + low)) + points * known); return r.p - old; }
const E = [5000, 5359, 5715, 6063, 6401, 6725, 7034, 7325, 7597, 7850, 8083, 8296, 8490, 8666, 8823, 8965, 9091, 9203, 9302, 9390, 9468, 9536, 9595, 9648, 9693, 9733, 9768, 9799, 9825, 9848, 9868, 9886, 9901];
export const expect = d => { if (d < 0) return 1 - expect(-d); if (d >= 800) return .9901; const i = Math.floor(d / 25); return (E[i] + (E[i + 1] - E[i]) * (d - i * 25) / 25) / 10000; };
export function rate(r, by, known) { const old = r.r; if (by > 0) { const low = by * (1 - known) * .5; r.r = Math.max(r.r, Math.min(LOW_RATING, r.r + low)) + by * known; } else r.r += by * (.5 + .5 * known); r.r = Math.min(2247, Math.max(200, r.r)); return r.r - old; }
export const general = percent => 900 + 4 * Math.min(200, percent); // what a computer general is worth beside people
export const small = s => { if (s < 63.5) return Math.max(0, Math.round(s)); let e = 1; while (s >= 63.5) { s /= 2; e++; } return Math.min(1023, e * 32 + Math.round(s) - 32); }, large = n => { let e = n >> 5, s = e ? 32 + (n & 31) : n; for (; e > 1; e--) s *= 2; return s; }, coarse = s => large(small(s));
