// The net under a battle. A mistake in the code can break the turn of one man, squad, vehicle or building; it must not end the battle for forty people. All computers work out the same battle, so the turn breaks on all of them in the same
// place, and what happens then has to be the same everywhere too: at the end of the tick the unit forgets everything it was about to do, and when its turn breaks again within ten seconds, it is taken out. When many break again at once,
// it is not the units: then the battle stops, as it would without a net.
// The net must not become a weapon. A changed game that manages to spoil a unit of its own (a place that is no number) would make the units stumble that look at it, and those are the others': so the spoilt one goes, and who stumbled over it is
// let off. And one player's units breaking all at once are his own loss, they do not stop the battle of the others.
//   w[TURN] = o       whose turn it is now, for modules that go through their units themselves
//   fault(w, e, o)    e was caught while o had its turn (nothing = nobody's; then who says for the console where it was)         mend(w)   at the end of the tick
// Nothing of a tick may stand outside: what breaks there breaks for everybody, and mostly in every tick again. The generals think before the step (ai/index.js), the way finder throws the request away that broke (nav.js update)
//   w.faults          how many were caught in this battle. A fault stays a fault: hash.js check and with it every test fails when there is one, and tools/test/run.mjs looks for the word FAULT
export const TURN = Symbol('turn'), NET = Symbol('net'); // symbols: they stay out of saved battles
const AGAIN = 200, MANY = 40, name = o => o ? `${o.constructor.name} ${o.kind || o.role || o.k || ''} #${o.id}` : 'nobody'; let said = 0;
export function fault(w, e, o = null, who = name(o)) { w.faults = (w.faults || 0) + 1; if (said++ < 20) console.error(`FAULT in the battle, tick ${w.tick}, turn of ${who}:`, e); (w[NET] ||= []).push([o, e]); }
export function mend(w) {
  const L = w[NET], t = w.tick, S = new Map(); w[NET] = null; for (const [o, e] of L) if (o && !S.has(o)) S.set(o, e); const ill = spoilt(w); for (const o of ill) { S.delete(o); take(w, o); mended(o); }
  const twice = o => !ill.length && o.broke !== undefined && t - o.broke < AGAIN, whose = new Set(); let n = 0; for (const o of S.keys()) if (twice(o)) { n++; whose.add(o.pl); } if (n > MANY && whose.size > 1) throw L[0][1];
  for (const o of S.keys()) { const out = twice(o); if (!ill.length) o.broke = t; forget(w, o); if (out) take(w, o); }
}
// spoilt(w): everything whose place or strength is no number, none in a sound battle
const PARTS = ['x', 'y', 'h', 'z', 'hp', 'dir', 'aim', 'spd', 'vx', 'vy', 'vz', 'px', 'py', 'ph', 'pz', 'pdir', 'lx', 'ly', 'supp'], whole = o => { for (const k of PARTS) { const v = o[k]; if (typeof v === 'number' && !(v > -1e9 && v < 1e9)) return false; } return true; };
const lists = w => [w.sol, w.veh, w.str, w.squads, w.combat?.list, w.drones?.list, w.air?.planes].filter(Boolean), mended = o => { for (const k of PARTS) if (typeof o[k] === 'number' && !(o[k] > -1e9 && o[k] < 1e9)) o[k] = 0; };
export const spoilt = w => { const B = []; for (const L of lists(w)) for (const o of L) if (!whole(o)) B.push(o); return B; };
const quiet = f => { try { f(); } catch { /* the rest is done by hand */ } };
// Orders, errands, ways: all plain data. Nothing of the unit itself is lost
function forget(w, o) {
  if (o.isSquad || o.isVeh || o.legs) quiet(() => w.nav.cancel(o));
  if (o.isSquad) { if (o.dr) quiet(() => w.drills.drop(o)); o.order = o.dr = o.mv = o.fm = o.tm = o.way = o.work = o.workFrom = o.dug = null; o.queue = []; o.phase = 0; }
  else if (o.isVeh) { o.order = o.goal = o.way = o.work = o.direct = null; o.queue = []; o.spd = 0; for (const g of o.guns || []) g.tgt = 0; }
  else if (o.isStr) o.q = [];
  else if (o.legs) { quiet(() => w.squads_.leavePost(o)); o.act = o.goal = o.post = o.back = o.lent = o.hose = o.hide = o.task = null; o.legs.length = 0; o.tgt = o.burst = o.dash = o.spd = 0; }
}
// Dead, wrecked, fallen: by the usual way, and if that is broken too, by hand
function take(w, o) {
  if (o.isSquad) { for (const s of o.men.slice()) take(w, s); o.men.length = 0; o.gone = 1; }
  else if (o.isVeh) { quiet(() => w.vehicles.destroy(o)); if (!o.dead) { o.dead = w.tick; for (const s of [...o.crew, ...o.riders]) take(w, s); } }
  else if (o.isStr) { quiet(() => w.build.destroy(o, null)); if (!o.gone) { o.gone = 1; o.goneT = w.tick; } }
  else if (o.legs) { quiet(() => w.combat.kill(o, null)); o.state = 2; o.hp = 0; o.deadT ??= w.tick; const L = o.sq?.men, i = L ? L.indexOf(o) : -1; if (i >= 0) L.splice(i, 1); }
  else { if (o.isDrone) quiet(() => w.drones.end(o, 'dud')); o.gone = 1; for (const L of lists(w).slice(4)) { const i = L.indexOf(o); if (i >= 0) L.splice(i, 1); } if (o.id !== undefined && w.byId.get(o.id) === o) w.byId.delete(o.id); } // a shell, a plane, a drone: out of its list at once, or it would hold up the others behind it in every tick
}
