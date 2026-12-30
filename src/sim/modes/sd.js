// SEARCH AND DESTROY: one side carries a charge and must blow up one of the targets next to the other side, best of several rounds, then they change jobs. Every round begins with complete groups.
// One man carries the charge. When he falls it lies on the ground, the next man of his side who comes near picks it up. If the carrier is in a target circle he walks to the target and sets it, kneeling, for `plant` seconds.
// Once it is set everybody hears it tick for `fuse` seconds; a man of the defenders in the circle goes and works on it for `defuse` seconds. If he falls the next one starts from the beginning.
// STATE G.m = { round, rounds, need (rounds to win), wins: [per side], att, def (sides), ph: play | set | pause, end (tick at which the phase is over: time out, blast, next round), sites: [{ f (flag index), name, x, y, r, px, py (where the man kneels), id (ammunition dump standing there) }],
//   charge: { st: held | setting | lying | set | safe | gone, by (id of the man who has it or works on it), x, y, site (index, -1), k 0..1 progress of setting or disarming, dis (a defender is at work) }, units, res: [{ n, win, why: blast | wiped | time | safe, att }], brain }
// While a site is attacked its flag shows it: flag.by = attacker, flag.k = progress, flag.left = seconds, so that map, bar and field need no extra drawing.
// Events: round { k: start | end, n, att, win, why }   charge { k: take | drop | begin | stop | set | disarm | safe | blast, x, y, site, pl, id, T }
import { WEAPONS } from '../data/weapons.js';
import { len, atan2, cos, sin } from '../gmath.js';
import { INF } from '../nav.js';
import { home, muster, facing, sweepField } from './field.js';
import { recruitBrain, think } from './brain.js';

const PAUSE = 160, NEAR = 3.4, FETCH = 34, STEP = .5, BEARERS = { rifle: 5, engineer: 6, sf: 4, recon: 3, support: 1 }; // ticks between two rounds; metres to pick it up; metres from which somebody goes to fetch it
const other = (w, i) => i === 0 ? 1 : 0, fitIn = (w, team) => { let n = 0; for (const s of w.sol) if (s.team === team && !s.state) n++; return n; };

export const sd = {
  noflags: true, always: true, bare: () => true, keeps: (w, G, s) => G.m.sites.some(o => o.id === s.id),
  drives: (w, G, pl) => !!w.players[pl].ai && w.players[pl].ai.general !== 'idle',
  init(w, G) { const R = w.rules.sd || {}, n = R.rounds || 5; w.rules.drops ??= 0; w.acts.bomb = (s, A) => kneel(w, s, A); G.m = { round: 0, rounds: n, need: Math.floor(n / 2) + 1, wins: new Array(w.teams.length).fill(0), att: R.attacker || 0, def: R.attacker ? 0 : 1, ph: 'pause', end: 0, sites: [], charge: null, units: w.teams.map(() => []), res: [], brain: null }; },
  start(w, G) { this.begin(w, G); },
  begin(w, G) {
    const m = G.m, R = w.rules.sd || {}, half = Math.max(1, Math.floor(m.rounds / 2)); m.round++; if (R.swap !== false && m.round === half + 1 && m.rounds > 1) { m.att = other(w, m.att); m.def = other(w, m.def); } if (m.round > 1) sweepField(w); for (const T of w.teams) m.units[T.i] = muster(w, T.i, R.kit?.[T.i] || []); w.lists();
    this.sites(w, G, R.sites || 2); let b = null, bs = -1; for (const u of m.units[m.att]) { const q = w.byId.get(u.id), v = BEARERS[u.card] || 0; if (q?.isSquad && v > bs) { bs = v; b = q; } } const s = b?.men.find(s => !s.state && !s.w[0]?.W.setup) || b?.men[0]; m.charge = { st: 'held', by: s ? s.id : 0, x: s ? s.x : home(w, m.att).x, y: s ? s.y : home(w, m.att).y, site: -1, k: 0, dis: 0 }; if (!s) m.charge.st = 'lying';
    m.ph = 'play'; m.end = w.tick + (R.time || 300) * 20; m.brain = recruitBrain(w, G); w.ev.push({ t: 'round', k: 'start', n: m.round, att: m.att }); if (s) w.ev.push({ t: 'charge', k: 'take', x: s.x, y: s.y, pl: s.pl, id: s.id, site: -1 });
  },
  // The targets: the flags next to the defender. A stack of ammunition marks the spot.
  sites(w, G, n) {
    const m = G.m, D = home(w, m.def), dir = facing(w, m.def), pl = w.teams[m.def].players[0]; const L = G.flags.map((f, i) => [len(f.x - D.x, f.y - D.y), i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, n); for (const o of m.sites) { const d = w.byId.get(o.id); if (d && !d.gone) w.build.vanish?.(d); } for (const f of G.flags) { f.owner = -1; f.by = -1; f.k = 0; f.left = 0; f.fight = false; }
    m.sites = L.map(([, i]) => { const f = G.flags[i], s = { f: i, name: f.name, x: f.x, y: f.y, r: f.r, px: f.x + 1.5, py: f.y + 1.5, id: 0 }; f.owner = m.def; const p = w.build.spot ? w.build.spot(pl, 'dump', f.x + cos(dir) * 5, f.y + sin(dir) * 5, 13, dir, 1) : null; if (p) { const d = w.build.place(pl, 'dump', p.x, p.y, p.dir, { done: 1 }); s.id = d.id; const [a, b] = d.world(3, 0); s.px = a; s.py = b; } const c = w.nav.nearest(s.px, s.py, INF, 0, 6); if (c >= 0 && !w.squads_.free(s.px, s.py)) [s.px, s.py] = w.nav.pt(c, INF); return s; });
  },
  step(w, G) {
    const m = G.m, t = w.tick; if (w.over || !m.charge) return; if (m.ph === 'pause') { if (t >= m.end) this.begin(w, G); return; } if (m.brain) think(w, G, m.brain); if (t % 10) return; const C = m.charge; this.carry(w, G, C); if (m.ph === 'pause') return; const A = fitIn(w, m.att), D = fitIn(w, m.def);
    if (m.ph === 'play') { if (!A) return this.over(w, G, m.def, 'wiped'); if (!D) return this.over(w, G, m.att, 'wiped'); if (t >= m.end && C.st !== 'setting') return this.over(w, G, m.def, 'time'); } else if (t >= m.end) { blast(w, C, m.sites[C.site]); C.st = 'gone'; return this.over(w, G, m.att, 'blast'); } else if (!D) return this.over(w, G, m.att, 'wiped'); this.show(w, G, C);
  },
  // Who has the charge and what he does with it, twice a second
  carry(w, G, C) {
    const m = G.m, R = w.rules.sd || {}, t = w.tick, say = (k, x = {}) => w.ev.push({ t: 'charge', k, x: C.x, y: C.y, site: C.site, id: C.by, ...x }), man = w.byId.get(C.by), fit = s => s && s.state === 0;
    if (C.st === 'held' || C.st === 'setting') {
      if (!fit(man)) { C.st = 'lying'; C.k = 0; C.site = -1; say('drop', { pl: man?.pl }); C.by = 0; return; } C.x = man.x; C.y = man.y; if (man.mode !== 0) { C.st = 'held'; C.k = 0; C.site = -1; return; }
      if (C.st === 'held') { const i = m.sites.findIndex(s => len(s.x - man.x, s.y - man.y) < s.r); if (i < 0) return; C.st = 'setting'; C.site = i; C.k = 0; say('begin', { pl: man.pl, T: R.plant || 8 }); } const s = m.sites[C.site]; if (len(s.x - man.x, s.y - man.y) > s.r + 3) { say('stop', { pl: man.pl }); C.st = 'held'; C.site = -1; C.k = 0; return; }
      if (work(w, man, s.px, s.py)) C.k += STEP / (R.plant || 8); if (C.k >= .999) { C.st = 'set'; C.k = 0; C.x = s.px; C.y = s.py; man.act = null; C.by = 0; C.dis = 0; m.ph = 'set'; m.end = t + (R.fuse || 60) * 20; say('set', { pl: man.pl, id: man.id, T: R.fuse || 60 }); } return;
    }
    if (C.st === 'lying') { let b = null, bd = FETCH; for (const s of w.sol) if (s.team === m.att && !s.state && !s.mode) { const d = len(s.x - C.x, s.y - C.y); if (d < bd) { bd = d; b = s; } } if (!b) return; if (bd < NEAR) { C.st = 'held'; C.by = b.id; b.act = null; say('take', { pl: b.pl, id: b.id }); } else if (t % 40 === 0 && b.supp < .6) w.squads_.send(b, { x: C.x, y: C.y, dir: atan2(C.y - b.y, C.x - b.x), cover: 0 }, 1); return; }
    if (C.st === 'set') { const s = m.sites[C.site]; if (!fit(man) || man.mode || len(man.x - C.x, man.y - C.y) > s.r + 4) { if (C.dis) { C.dis = 0; C.k = 0; } C.by = 0; let b = null, bd = 1e9; for (const o of w.sol) if (o.team === m.def && !o.state && !o.mode && o.supp < .75) { const d = len(o.x - C.x, o.y - C.y); if (d < s.r && d < bd) { bd = d; b = o; } } if (!b) return; C.by = b.id; } const b = w.byId.get(C.by); if (work(w, b, C.x, C.y)) { if (!C.dis) { C.dis = 1; say('disarm', { pl: b.pl, T: R.defuse || 10 }); } C.k += STEP / (R.defuse || 10); if (C.k >= .999) { b.act = null; C.st = 'safe'; say('safe', { pl: b.pl }); this.over(w, G, m.def, 'safe'); } } }
  },
  show(w, G, C) { const m = G.m, R = w.rules.sd || {}; for (const s of m.sites) { const f = G.flags[s.f], n = f.n; n.fill(0); for (const o of w.sol) if (!o.state && o.mode < 2 && len(o.x - s.x, o.y - s.y) < s.r) n[o.team]++; const on = m.sites[C.site] === s; f.by = on ? m.att : -1; f.k = !on ? 0 : C.st === 'set' ? Math.min(.999, 1 - (m.end - w.tick) / 20 / (R.fuse || 60)) : Math.min(1, C.k); f.left = !on ? 0 : C.st === 'set' ? (m.end - w.tick) / 20 : (1 - C.k) * (R.plant || 8); f.fight = !!(n[m.att] && n[m.def]) || !!C.dis; } },
  over(w, G, team, why) { const m = G.m; m.wins[team]++; m.res.push({ n: m.round, win: team, why, att: m.att }); m.brain = null; w.ev.push({ t: 'round', k: 'end', n: m.round, win: team, why, att: m.att }); this.show(w, G, m.charge); if (m.wins[team] >= m.need || m.round >= m.rounds) { const L = m.wins, a = L[0] > L[1] ? 0 : L[1] > L[0] ? 1 : -1; m.ph = 'over'; G.end(a, 'rounds'); return; } m.ph = 'pause'; m.end = w.tick + PAUSE; },
  lost: () => '',
  head(w, G, team) {
    const m = G.m, foe = other(w, team), C = m.charge, att = m.att === team, r = m.res[m.res.length - 1], site = C && C.site >= 0 ? m.sites[C.site].name : '', H = { a: m.wins[team], b: m.wins[foe], la: 'rounds', lb: 'rounds', max: m.need, left: Math.max(0, Math.ceil((m.end - w.tick) / 20)) }, v = { n: m.round, of: m.rounds, f: site, m: m.sites.map(s => s.name).join(', ') };
    if (m.ph === 'pause' || m.ph === 'over') { const k = r ? (r.win === team ? 'won' : 'gone') + '.' + r.why : 'won'; return { ...H, key: 'mode.sd.' + k, v, text: r ? `Round ${r.n}: ${r.win === team ? 'won' : 'lost'}` : '', tone: r?.win === team ? 'good' : 'bad' }; } if (m.ph === 'set') return { ...H, key: 'mode.sd.set' + (att ? '.att' : '.def'), v, text: att ? `Charge set at ${site}. Keep them away` : C.dis ? `Somebody works on the charge at ${site}` : `Charge at ${site}. Make it safe`, tone: att ? 'good' : 'bad' };
    if (C?.st === 'setting') return { ...H, key: 'mode.sd.setting' + (att ? '.att' : '.def'), v, text: att ? `Setting the charge at ${site}` : `They are setting the charge at ${site}`, tone: att ? 'good' : 'bad' }; if (att) return { ...H, key: C?.st === 'lying' ? 'mode.sd.lying' : 'mode.sd.go', v, text: C?.st === 'lying' ? 'The charge lies on the ground. Pick it up' : `Round ${v.n} of ${v.of}: bring the charge to ${v.m}`, tone: C?.st === 'lying' ? 'bad' : '' }; return { ...H, key: 'mode.sd.guard', v, text: `Round ${v.n} of ${v.of}: keep them away from ${v.m}`, tone: '' };
  },
  check(w, G, bad) { const m = G.m; if (m.wins.some(n => n > m.need)) bad.push('sd: too many wins'); if (m.charge && !(m.charge.k >= 0 && m.charge.k <= 1.1)) bad.push('sd: charge k ' + m.charge.k); },
};
// Sends a man to the spot and lets him kneel there (activity `bomb`; `charge` is the small demolition charge of sim/drills.js, which goes off by itself). True while he is at work.
function work(w, s, x, y) { const d = len(s.x - x, s.y - y); if (d < 1.7) { if (s.act?.k !== 'bomb') { s.legs.length = 0; w.nav.cancel(s); w.squads_.leavePost(s); s.goal = { x: s.x, y: s.y, dir: atan2(y - s.y, x - s.x), cover: 0 }; s.act = { k: 'bomb', keep: 1, x, y, t: w.tick }; } s.act.t = w.tick; return s.supp < .85; } if (!s.legs.length && !w.nav.pending(s) || !s.goal || len(s.goal.x - x, s.goal.y - y) > 1) { if (s.act?.k !== 'throw') s.act = null; w.squads_.send(s, { x, y, dir: atan2(y - s.y, x - s.x), cover: 0 }, 1); } return false; }
function kneel(w, s, A) { if (w.tick - A.t > 14) return false; s.stance = 1; s.up = true; s.spd = 0; s.dir = s.aim = atan2(A.y - s.y, A.x - s.x); return true; }
// Ammunition and charge go up together
function blast(w, C, site) { const d = w.byId.get(site.id), z = w.map.hAt(C.x, C.y); w.ev.push({ t: 'charge', k: 'blast', x: C.x, y: C.y, site: C.site }); w.combat.explode(C.x, C.y, z + .5, WEAPONS.ied, null); w.combat.explode(C.x + 3, C.y - 2, z + 1.2, WEAPONS.cookoff, null); w.combat.explode(C.x - 2, C.y + 3, z + .8, WEAPONS.cookoff, null); w.combat.addSmoke(C.x, C.y, 9, 26); if (d && !d.gone) (w.build.destroy ? w.build.destroy(d, null) : w.build.damage(d, 1e5, null)); }
