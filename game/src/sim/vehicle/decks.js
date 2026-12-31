// Bridges as things one can stand on: the road and field bridges of the map and those laid by bridge tanks. Height of the deck, lanes, who may enter a one-lane bridge, damage and collapse.
// deck {id, i (number in map.bridges or -1), x,y,dir, len,w, z0,z1 (height of the banks), up (rise of the arch), hp,hp0, two (room for both directions), kind: road|wood|laid, pl,team, k (0..1 how far it is laid), by (vehicle), gone,
//   use [[vehicle, direction]] on it or about to enter, last direction, cnt vehicles in a row, wt [tick] somebody waited on this side, rf direction that has the right of way until rt}
import { clamp, sin, cos, atan2, len, wrap, sqrt, smooth, PI } from '../gmath.js';
import { F_INF, F_WATER, F_DEEP, F_DECK } from '../grid.js';
import { at, lap, NEED } from './drive.js';
const D2 = [0, 0], EX = [0, 0, 0, 0];

export const DECKS = {
  initDecks() { const w = this.w; w.map.bridges.forEach((b, i) => { const wide = b.w >= 7, d = { id: w.nextId++, isDeck: true, gone: 0, i, x: b.x, y: b.y, dir: b.dir, len: b.len, w: b.w, z0: b.z ?? .35, z1: b.z ?? .35, up: 0, kind: wide ? 'road' : 'wood', hp: wide ? 2400 : 900, hp0: wide ? 2400 : 900, two: wide ? 1 : 0, use: [], last: 0, cnt: 0, wt: [-999, -999], rf: 0, rt: 0, pl: -1, team: -1, k: 1, by: 0 }; this.decks.push(d); this.stampDeck(d); }); },
  stampDeck(d) { const w = this.w, g = w.grid; g.rect(d.x, d.y, d.dir, d.len / 2, d.w / 2 + (d.i < 0 ? .1 : 0), q => { g.t[q] = g.t[q] & ~(F_DEEP | F_WATER) | F_DECK; }); if (d.i < 0) g.rect(d.x, d.y, d.dir, d.len / 2, d.w / 2 + .75, q => { if (!(g.t[q] & F_DECK)) g.t[q] = g.t[q] & ~(F_DEEP | F_WATER) | F_INF; }); }, // nobody walks into the gap beside an assault bridge
  navDeck(d) { const r = d.len / 2 + 3; this.w.grid.dirtyNav.push([d.x - r, d.y - r, d.x + r, d.y + r]); },
  // A laid bridge is ready to be used
  openDeck(d) { d.gone = 0; d.k = 1; this.stampDeck(d); this.navDeck(d); },
  // Nobody may use it any more (being picked up or destroyed): water and ditch are back
  closeDeck(d) {
    const w = this.w, g = w.grid, m = w.map; d.gone = w.tick || 1; g.rect(d.x, d.y, d.dir, d.len / 2, d.w / 2 + .75, q => { if (!(g.t[q] & F_DECK) && !(d.i < 0 && g.t[q] & F_INF && g.obj[q] < 0)) return; g.t[q] &= ~(F_DECK | (d.i < 0 ? F_INF : 0)); const k = m.water[(((q / m.N) | 0) >> 1) * m.N2 + ((q % m.N) >> 1)]; if (k) g.t[q] |= k >= 8 ? F_DEEP | F_WATER : F_WATER; });
    this.navDeck(d); for (const v of w.veh) if (v.grant === d.id) v.grant = 0;
  },
  dropDeck(d) { this.closeDeck(d); const i = this.bridges.indexOf(d); if (i >= 0) this.bridges.splice(i, 1); if (d.i < 0) this.decks.splice(this.decks.indexOf(d), 1); },
  deckOf(x, y, m = 0) { for (const d of this.decks) if (!d.gone) { const dx = x - d.x, dy = y - d.y, c = cos(d.dir), s = sin(d.dir); if (Math.abs(dx * c + dy * s) <= d.len / 2 + m && Math.abs(-dx * s + dy * c) <= d.w / 2 + .45 + m) return d; } return null; },
  deckAt(x, y) { const d = this.deckOf(x, y); if (!d) return -99; const u = (x - d.x) * cos(d.dir) + (y - d.y) * sin(d.dir), k = clamp(u / d.len + .5, 0, 1), a = 2 * u / d.len; return d.z0 + (d.z1 - d.z0) * k + (d.up ? .14 + d.up * Math.min(1, (1 - Math.abs(a)) * 1.17) : 0); },
  // Lane on and just before a bridge: [shift to the right of the route, 1 = exactly there] or null. Before a one-lane bridge everybody keeps right, so that those who wait leave room for those who come off it (see strip).
  deckLane(x, y, tx, ty, hw) {
    for (const d of this.decks) { if (d.gone || Math.abs(d.x - x) > d.len + 34 || Math.abs(d.y - y) > d.len + 34) continue; const c = cos(d.dir), s = sin(d.dir), dx = x - d.x, dy = y - d.y, u = dx * c + dy * s, q = -dx * s + dy * c, a = tx * c + ty * s, over = Math.abs(u) - d.len / 2; if (!d.two && over > 4.5 && over < 34 && Math.abs(q) < 7 && Math.abs(a) > .6) { D2[0] = 2.8 * smooth(4.5, 12, over) * (1 - smooth(26, 34, over)) - (a > 0 ? q : -q); D2[1] = 0; if (D2[0] > 0) return D2; continue; } if (over > 4.5 || Math.abs(q) > d.w / 2 + 1.2 || Math.abs(a) < .6) continue; const o = d.two ? clamp(d.w / 2 - hw + .15, 0, 2.2) : 0; D2[0] = o - (a > 0 ? q : -q); D2[1] = 1; return D2; } return null;
  },
  // Which bridges does a new route use? way.x = [[deck, start, end, direction, where the route enters the strip that has to stay free]]
  crossings(v) {
    const P = v.way, p = P.p; P.x.length = 0; for (const d of this.decks) { if (d.gone) continue; const c = cos(d.dir), s = sin(d.dir), R = d.len / 2; let a = -1, b = -1, u0 = 0, u1 = 0; for (let i = 0; i < P.n; i++) { const dx = p[i * 2] - d.x, dy = p[i * 2 + 1] - d.y, u = dx * c + dy * s; if (Math.abs(-dx * s + dy * c) > d.w / 2 + .6 || Math.abs(u) > R + 1.8) { if (a >= 0) break; continue; } if (a < 0) { a = P.L[i]; u0 = u; } b = P.L[i]; u1 = u; } if (a < 0 || b <= a + 3) continue; const f = u1 > u0 ? 1 : 0; let e = Math.max(0, a - 60); if (!d.two) for (; e < a; e += 1.2) { at(P, e, EX); if (this.strip(d, EX[0], EX[1], f, v.box[1])) break; } P.x.push([d, a, b, f, e]); } P.x.sort((a, b) => a[1] - b[1]);
  },
  // The strip before a one-lane bridge that must stay free for those who come off it: 20 m long, wide enough for two. f = direction of the one who waits, m = half his width
  strip(d, x, y, f, m, far = 20) { const c = cos(d.dir), s = sin(d.dir), dx = x - d.x, dy = y - d.y, over = (dx * c + dy * s) * (f ? -1 : 1) - d.len / 2, r = (-dx * s + dy * c) * (f ? 1 : -1); return over < far && over > -2 && r > -5.2 - m && r < 2 + m; },
  // May somebody who goes in direction f enter now? One direction at a time; after three vehicles the other side has its turn; the side that has just been let go has some seconds to get there.
  mayEnter(v, d, f) {
    const w = this.w, t = w.tick; for (const [id, k] of d.use) if (k !== f && id !== v.id) return false; if (d.rt > t) { if (d.rf !== f) return false; } /* what has been granted stays granted */ else if (d.last === f && d.cnt >= 3 && t - d.wt[1 - f] < 14) return false; for (const o of w.veh) if (o !== v && !o.dead && o.deck !== d.id && o.offT > t && o.way && o.grant !== d.id && !o.way.x.some(q => q[0] === d && o.way.s < q[1]) && this.strip(d, o.x, o.y, f, 0, 7 + o.box[0])) return false; /* the last one is over, but still in the mouth of the bridge */ for (const o of w.veh) if (o !== v && !o.dead && o.deck === d.id && o.id !== v.tow && o.id !== v.towed) { const k = o.way?.x.find(q => q[0] === d), m = k ? k[3] : o.towed ? f : -1; if (m !== f) { if (m < 0) v.blk = o.id; return false; } } return true;
  },
  // Speed limit from the next one-lane bridge. It is claimed just before entering; who has to wait does so outside the free strip.
  gate(v) {
    const P = v.way, X = P.x; if (!X.length) return 99; const t = this.w.tick; for (const [d, a, b, f, e] of X) {
      if (d.two || d.gone || P.s > b + v.box[0]) continue; const D = a - P.s; if (D > 62 || v.deck === d.id || v.grant === d.id) return 99; const S = D - v.box[0] - 3; let ok = this.mayEnter(v, d, f) && !this.fullTurn(v, d, f, D); if (ok && S < 7 && !(v.gateW > 300)) { at(P, b + v.box[0] + 3.5, EX); for (const o of v.near) if (!o.dead && !o.deck && Math.abs(o.spd) < .4 && len(o.x - EX[0], o.y - EX[1]) < v.box[1] + o.box[0] + .3) { ok = false; if (t % 40 === 0 && o.team === v.team && !this.going(o) && this.mobile(o)) this.makeRoom(o, v); break; } } // nobody drives onto it while the far end is blocked
      if (ok) { if (t - v.gateT < 30) { d.rf = f; d.rt = t + 140; } if (S > 1 + Math.abs(v.spd) * 2.2) return 99; d.use.push([v.id, f]); v.grant = d.id; v.gateW = 0; if (d.last !== f) { d.last = f; d.cnt = 0; } d.cnt++; return 99; }
      d.wt[f] = t; v.gateW = (v.gateW || 0) + 1; if (this.strip(d, v.x, v.y, f, v.box[1])) { v.gateT = t; if ((t + v.id) % 10 === 0 && (v.gateW < 25 || v.gateW % 40 < 10)) this.leaveStrip(v, d, f); return 0; } const L = e - P.s - v.box[0] - .4; if (L < 1.5) v.gateT = t; return sqrt(3 * Math.max(0, L)); } return 99;
  },
  // Is the turn of this side used up by those who go in front of v? Then it does not even drive into the strip
  fullTurn(v, d, f, D) { const t = this.w.tick; if (t - d.wt[1 - f] > 24) return false; const G = d.rt > t && d.rf === f; let n = d.last === f && !G ? d.cnt : 0; if (n && D > 15 && !d.use.some(q => { const o = this.w.byId.get(q[0]), x = q[1] === f && o?.way?.x.find(e => e[0] === d); return x && o.way.s < x[1] + 12; })) return true; /* the last one is well on its way over: too far behind */ for (const o of v.near) { if (o.dead || o.grant === d.id || o.deck === d.id || !o.way || o.sideT) continue; const x = o.way.x.find(q => q[0] === d); if (x && x[3] === f && x[1] - o.way.s < D - .5) n++; } return n >= 3; },
  // Caught in the free strip: out of it by the shortest manoeuvre, if need be after others have made room
  leaveStrip(v, d, f) {
    const w = this.w; if (this.planT === w.tick || v.man || v.swim) return; this.planT = w.tick; const k = f ? -1 : 1, c = cos(d.dir) * k, s = sin(d.dir) * k, X = d.x + c * d.len / 2, Y = d.y + s * d.len / 2, S = [[X + c * 9 - s * 1.6, Y + s * 9 + c * 1.6, c, s, 11, 3.6]], out = []; // c, s = away from the bridge; the right hand of the one who waits is (s, -c)
    if (this.giveWay(v, S, [v.id], out, 0) < 0) return; for (const [u, q] of out) this.perform(u, q, 'clear', 0, u === v ? 0 : v.id); if (v.sideT) v.sideT.gate = [d.id, f];
  },
  // Gives a bridge back: kept only while the vehicle is on it or still has it ahead
  leaveDecks(v) { if (!v.grant) return; for (const d of this.decks) { const i = d.use.findIndex(q => q[0] === v.id); if (i >= 0) d.use.splice(i, 1); } v.grant = 0; },
  stepDecks() {
    const w = this.w; for (const v of w.veh) { if (v.dead || v.cls === 'heli') continue; const q = w.grid.idx(v.x, v.y); v.deck = q >= 0 && w.grid.t[q] & F_DECK ? this.deckOf(v.x, v.y)?.id || 0 : 0; if (v.grant && v.way) { const x = v.way.x.find(q => q[0].id === v.grant); if (!x || v.way.s > x[2] + v.box[0] + (v.tow ? 7 : 1)) { this.leaveDecks(v); if (x && !x[0].two) v.offT = w.tick + 200; } } else if (v.grant && !v.deck) this.leaveDecks(v); }
  },
  // Explosions gnaw at bridges. When one breaks, everything on it goes down with it.
  bridgeBlast(x, y, z, W, sh) {
    if (!W.blast || W.pen < 20) return; for (const d of this.decks) { if (d.gone || Math.abs(d.x - x) > d.len || Math.abs(d.y - y) > d.len) continue; const c = cos(d.dir), s = sin(d.dir), u = Math.abs((x - d.x) * c + (y - d.y) * s) - d.len / 2, q = Math.abs(-(x - d.x) * s + (y - d.y) * c) - d.w / 2, r = len(Math.max(0, u), Math.max(0, q)), R = W.blast[1] + .6; if (r > R || z > this.deckAt(d.x, d.y) + 4) continue; d.hp -= (W.pen + W.blast[0] * .25) * (1 - r / R * .7) * (W.kind === 'rocket' || W.kind === 'shell' ? .5 : 1); if (d.hp <= 0) { this.breakDeck(d, sh); return; } }
  },
  breakDeck(d, sh) {
    const w = this.w, on = [], men = []; for (const v of w.veh) if (this.deckOf(v.x, v.y) === d && !(v.cls === 'heli' && !v.low)) on.push(v); for (const s of w.sol) if (s.state < 2 && s.mode === 0 && this.deckOf(s.x, s.y) === d) men.push(s); const bed = w.map.water.some(k => k >= 8); this.dropDeck(d); w.ev.push({ t: 'bridge', k: 'down', id: d.id, i: d.i, x: d.x, y: d.y, z: d.z0, z1: d.z1, dir: d.dir, len: d.len, w: d.w, pl: d.pl });
    for (const v of on) if (!v.dead) { if (bed && w.grid.t[w.grid.idx(v.x, v.y)] & F_DEEP) this.destroy(v, sh, 'crash'); else this.harm(v, 60, sh, null, 0, 'crash'); } else v.sink = 1; for (const s of men) if (w.grid.t[w.grid.idx(s.x, s.y)] & F_DEEP) w.combat.kill(s, sh, 'drown', !!sh); else w.combat.hurt(s, 45, sh, 'fall');
  },
};
