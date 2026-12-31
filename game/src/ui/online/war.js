// The online world as its pages use it: who I am, how the front stands, how the lines are. One object for the whole page, made when somebody opens the online world for the first time (warOf(sh)); before that nothing of it exists and nobody is contacted.
//   const V = warOf(sh)
//   V.now() seconds, the right ones also when the clock of this computer is wrong (V.skew = ms it is behind)   V.on(f) -> off     f(Set of what has changed: 'front' 'people' 'lines' 'lobbies' 'ranks' 'alliance' 'maps' 'me' 'fire' 'line'), at most four times a second however much comes in
//   V.step 'card' (never been online) | 'name' (he may go online, but has no name yet) | 'in'        V.goOnline()  V.enter({ name, emblem, army })  V.change({ motto, ... })
//   V.me -> person | null     V.front -> W.front(), made again when something has changed     V.lobbies -> list     V.games -> Map(sector -> { taken, all, open, run, n, best })      V.W the world itself (src/world/world.js)
//   V.birth -> { tries, of, done, why } the work every new person does once     V.line -> { state: 'off' | 'connecting' | 'on' | 'failed', why, boards: [{ host, on, ms, why }], since }
//   await V.say(what, data) -> { ok, why }     V.join(lobby)   V.fight(sector)   V.can(lobby) -> '' or the reason why he cannot go in: 'full' 'ver' 'known' 'ally' 'pass'
//   V.battle.state() -> what is signed of the battle on this page and what it has brought (battle.js)
//   V.past(key, n) -> the last battles of somebody     V.found({ name, tag, emblem, motto, army, door })  V.walkIn(id)  V.apply(id, text)  V.leave()  V.take(id, key, 'invite' | 'yes')  V.out(id, key)  alliances     V.letters  V.read(id)     V.whyNot(why) -> key of the sentence for it
//   V.saveMe(word) -> file     V.loadMe(text, word) -> { ok, why }     V.told(what) says once and for all that something has been said
// The connection is the one the game has anyway (lines.js), and how the war stands comes as a file (src/world/home.js). For tests and the demo page the shell can bring others: sh.o.world = { make: o => World, now: () => seconds, load: () => Promise({ json: text of world.json, block }), lines: o => Lines }
import { World } from '../../world/world.js';
import { DAY, inWorld, nextSeason, regionOf } from '../../world/base.js';
import { latest } from '../../world/home.js';
import { cleanName, emblemOf, face } from '../../world/names.js';
import { BIRTH, birth, bornOk, loadFile, newProfile, saveFile } from '../../world/profile.js';
import { RANKS } from '../../world/rank.js';
import { Keys } from '../../net/keys.js';
import { rightTime } from '../../net/free.js';
import { keyOf } from '../../net/board.js';
import { stands, toRoom } from '../lobby.js';
import { settings, store } from '../settings.js';
import { has, t } from '../text.js';
import { NetLines } from './lines.js';
import { wall, zoneOff } from './roll.js';
import { Battle } from './battle.js';
import { strongest } from './muster.js';

export const KEEP = 'openfilade.me', KEPT = 'openfilade.world', ARMY = ['west', 'east', 'rebel'];
const all = new WeakMap();
// The letters of an alliance as they are shown everywhere. Two alliances can take the same ones, nobody can forbid it: the first of the roll keeps them as they are, the others get a small number behind them. a = { id, tag }
export const tags = { of: a => a?.tag || '' };
export const warOf = sh => { let V = all.get(sh); if (!V) all.set(sh, V = new War(sh)); return V; }, made = sh => all.get(sh) || null; // made: only if there is one already
// Where in it he is just now: 'war' | 'hall' | '' = somewhere else in the game. The shell says so
export const warAt = (sh, page) => { const V = all.get(sh); if (V && V.page !== page) { V.page = page; V.L?.at?.(page); } };
// Is there a world to go to? A page that came from a web server of its own (server) or lies in somebody's viewer (room) has only its own room
export const papers = sh => sh.net?.way === 'free' && warOf(sh).papers === 'soon'; // whoever is being waited for
export const canWar = sh => !!sh.o.world || sh.net?.way === 'free' && !!sh.net.publish;

const LATE = 1500; // seconds: a battle that runs longer is no advice any more for whoever wants to fight, though he can still go in
export class War {
  constructor(sh) { tags.of = a => this.tagOf(a);
    this.sh = sh; this.near = new Map(); this.o = sh.o.world || { load: rules => latest({ rules, fetch: (...a) => fetch(...a), base: globalThis.location?.href || '', kept: store.get(KEPT) || '', now: this.now() }), lines: o => new NetLines({ ...o, net: sh.net }) }; this.subs = new Set(); this.due = new Set(); this.m = store.get(KEEP) || {}; if (this.m.profile?.name && !settings.get('name')) settings.set('name', this.m.profile.name); this.birth = { tries: 0, of: 2 ** BIRTH, done: !!this.m.born, why: '' }; this.keys = new Keys(this.m.secret); this.line = { state: 'off', why: '', boards: [], since: 0 }; this.cache = new Map(); this.L = null; this.minutes = 0; this.skew = 0; this.knows = null; this.lost = new Set(); this.rings = new Map(); this.noes = new Map() /* key -> when he has said 'not now' */; this.fought = new Map(); this.dead = new Map(); this.unread = 0; this.watch(sh.net); this.region = this.m.region || regionOf(Intl.DateTimeFormat().resolvedOptions().timeZone, new Date().getTimezoneOffset());
    this.world(''); this.battle = new Battle(this); this.timed = this.ask(2500); this.ready = this.timed.then(() => this.load()); this.clock = setTimeout(() => this.turn(), this.pause()); this.work();
  }
  world(json, block = null) { const o = { keys: this.keys, json, block, mine: { profile: this.m.profile || null, born: this.m.born || '', friends: this.m.friends || [], muted: [], blocked: this.m.blocked || [], asked: this.m.asked || [], read: this.m.read || [], talk: this.m.talk || null, post: this.m.post || null, past: this.m.past || [] } }; this.off?.(); this.W = this.o.make ? this.o.make(o) : new World(o); this.W.soft = !this.m.rough; this.off = this.W.on((what, key) => this.tell(what, key)); this.cache.clear(); }
  // What everybody knows already: the front as the referee has written it down
  async load() { if (!this.o.load) return; this.read_ = Date.now(); try { const { json, block } = await this.o.load(); if ((json || block) && !this.gone) { this.world(json || '', block); this.known = !!json; this.tell('front'); this.stronger(); } } catch { /* then the front as it was at the beginning, and what the others tell */ } }
  // A page that stays open for hours reads the file again, and once an hour the short list of the owner (whom nobody hears, how much work a new pass costs). And as long as the referee has not come, what this page has collected itself is kept for the next visit
  async renew() { const t = Date.now(), all = t - (this.read_ || 0) >= 3 * 36e5; if (!this.o.load || !all && t - Math.max(this.read_, this.ruled || 0) < 36e5) return; this.ruled = t; if (all) this.read_ = t; try { const { json, block } = await this.o.load(!all); if ((json || block) && !this.gone && this.W.renew?.(json, block)) { this.known = true; this.tell('front'); } } catch { /* next time */ } }
  save() { if (++this.minutes % 10 || this.fights) return; let s = ''; try { s = this.W.save?.(this.now()) || ''; } catch { /* then without */ } if (s) store.set(KEPT, s); }
  // A battle is on the screen or waits for this computer: nothing here may take its time
  get fights() { return this.sh.isOpen === false || this.sh.net?.room?.phase === 'battle'; }
  // The front goes on by itself: every minute, and in the very second in which a day ends (00:00 UTC). A page that has slept through midnight has it within a minute
  pause() { return Math.min(60000, (DAY - this.now() % DAY) * 1000 + 40); }
  turn() { if (this.gone) return; this.clock = setTimeout(() => this.turn(), this.pause()); for (const k of ['lobbies', 'games', 'here', 'me']) this.cache.delete(k); this.tell('front'); this.member(); this.renew(); this.stronger(); this.save();
    // What this page has to say by itself from time to time: a list nobody touches for a month would lose its head, and whoever an officer has taken in would drop off it
    if (this.line.state === 'on' && !this.fights) for (const [what, data] of this.W.due?.(this.now()) || []) this.say(what, data); }
  // The signatures inside of results are checked a few at a time, so that no picture has to wait for them
  work() { if (this.gone) return; this.tune(); let n = 0; try { n = this.W.work?.(this.now(), this.fights ? 2 : 4) || 0; } catch { /* one message with something odd in it */ } this.worker = setTimeout(() => this.work(), n ? 40 : 1200); }
  // What time it is. One computer in twenty has a clock that is minutes, hours or a day off: then everybody else seems to have gone long ago, and nobody hears what he says. The web server this page came from tells the right time and is asked first of all. Where it cannot be asked, or is wrong itself, the lines find it out from the others (net/board.js), and what they go by counts here too
  now() { return this.o.now ? this.o.now() : (Date.now() + this.skew) / 1000; }
  async ask(wait) { if (this.o.now) return; const ms = await rightTime(wait); if (ms === null || this.gone) return; this.knows = ms; this.L?.board?.clock(ms); this.right(Math.abs(ms) > 5000 ? ms : 0); }
  tune() { if (this.o.now) return; const d = Date.now() - performance.now(), B = this.L?.board; if (Math.abs(d - (this.beat ?? d)) > 3000) { this.read_ = this.ruled = this.talked = 0; this.ask(); } /* somebody has set the clock while this page is open, or the computer has slept */ this.beat = d; if (!B) return; if (B !== this.given) { this.given = B; if (!B.sure && this.knows !== null) B.clock(this.knows); } this.right(B.skew); }
  // Another time is another day, other people and other battles: everything is worked out again at once
  right(ms) { if (Math.abs(ms - this.skew) < 3000) return; this.skew = ms; wall.off = zoneOff(ms); this.cache.clear(); this.talked = 0; for (const k of ['front', 'people', 'lines', 'lobbies', 'ranks', 'alliance', 'talk', 'maps', 'me']) this.tell(k); clearTimeout(this.clock); this.clock = setTimeout(() => this.turn(), this.pause()); }
  on(f) { this.subs.add(f); return () => this.subs.delete(f); }
  tell(what) { this.due.add(what); this.cache.delete(what); if (what === 'lines' || what === 'people' || what === 'line') { this.cache.delete('unheard'); this.cache.delete('pals'); } if (['battle', 'front', 'me', 'ranks'].includes(what)) for (const k of ['front', 'me']) this.cache.delete(k); /* a battle that has just been counted changes all of them at once */ if (what === 'lobbies' || what === 'people') for (const k of ['games', 'here']) this.cache.delete(k); if (what === 'front' || what === 'me') for (const k of [...this.cache.keys()]) if (/^(done|meet)/.test(k)) this.cache.delete(k); this.timer ||= setTimeout(() => { this.timer = 0; const D = this.due; this.due = new Set(); if (D.has('alliance') || D.has('me') || D.has('letters')) { this.member(); this.minds(); } else if (D.has('talk') || D.has('post')) this.minds(); if (D.has('ranks')) this.minds(true); if (D.has('letters')) this.post(); if (D.has('post')) this.noted(); if (D.has('lines')) this.ring(); if (D.has('people')) this.greet(); for (const f of [...this.subs]) f(D); }, 250); }
  keep() { store.set(KEEP, this.m); }
  once(k, f) { let v = this.cache.get(k); if (v === undefined) this.cache.set(k, v = f()); return v; }

  // --- the front ------------------------------------------------------------------------------------------------------------
  get front() { return this.once('front', () => { const now = this.frontAt = this.now(); return this.W.front(now); }); }
  get next() { return nextSeason(this.front.season); }
  // A battle belongs to a sector only when it is fought on its ground: numbers of sectors begin anew with every season, and anybody can write any number
  get lobbies() { return this.once('lobbies', () => { const S = this.front.sectors, on = g => { const a = g.map, b = S[g.front]?.map; return !!b && !!a && a.seed === b.seed && a.type === b.type; }; return (this.W.lobbies(this.now()) || []).filter(g => !this.dead.has(g.key + g.code)).map(g => g.front >= 0 && !on(g) ? { ...g, front: -1 } : g); }); }
  get people() { return this.once('people', () => { const now = this.now(), n = this.W.online(now) || 0; return this.line.state !== 'on' ? n : Math.max(1, n + (this.me && !this.W.me(now)?.here ? 1 : 0)); }); }
  // A hall and who is in it, this player among them even when his own word has not come back yet
  // What one's own alliance says to each other, sealed: null = he is in none. Its people come and go with every sign of life, so it is asked anew once a second
  get talk() { const n = Date.now(); if (Math.abs(n - (this.talked || 0)) > 900) { this.talked = n; this.cache.delete('talk'); } return this.once('talk', () => this.W.talk?.(this.now()) || null); }
  heard() { this.W.heard?.(); this.cache.delete('talk'); }
  // How much has been said in the hall since he last had it before him: the number at its entry on every other page and on the title. It begins when he is online for the first time. A line that breaks a silence of three minutes, or has his name in it, can be heard as well; in a full hall that would be a sound a second, and in a battle nothing sounds
  get unheard() { return this.once('unheard', () => { const from = this.m.hallAt || 0; return from && this.line.state === 'on' ? this.crowd().lines.filter(l => !l.own && l.at > from && !this.quiet(l.key)).length : 0; }); }
  inHall() { const L = this.crowd().lines, n = Math.max(Math.floor(this.now()), L.at(-1)?.at || 0), had = this.unheard; if (n <= (this.m.hallAt || 0)) return; this.m.hallAt = n; this.cache.delete('unheard'); this.rung = 0; if (had || n > (this.hallKept || 0) + 20) { this.hallKept = n; this.keep(); } }
  ring() { const n = this.unheard, was = this.rung || 0; this.rung = n; if (n <= was || this.fights || this.sh.stack?.at(-1)?.name === 'hall') return; const L = this.crowd().lines.filter(l => !this.quiet(l.key)), l = L.at(-1), name = this.me?.name; if (!l || l.own || l.at < this.now() - 60) return; if (l.at - (L.at(-2)?.at || 0) > 180 || name && l.text.toLowerCase().includes(name.toLowerCase())) this.sh.sound('ui_ready'); }
  // A friend has come: said once on whatever page he stands, and once more only when that one has been away for ten minutes. What happens during a battle is said after it
  get pals() { return this.once('pals', () => { const now = this.now(); return (this.m.friends || []).map(k => this.W.person(k, now)).filter(p => p?.here && !p.blocked && !p.muted); }); }
  greet() { if (this.fights || this.line.state !== 'on' || this.step !== 'in') return; const now = this.now(), on = new Set(), R = this.sh.net?.room, in_ = new Set((R?.guests || []).map(g => g.key || (g.p && keyOf(g.p)))); for (const p of this.pals) { on.add(p.key); const q = this.near.get(p.key); this.near.set(p.key, 0); if (q !== undefined && (!q || now - q < 600) || in_.has(p.key)) continue; this.sh.sound('ui_ready'); this.sh.toast?.(t('on.pal.here', { a: p.name, d: t('on.d.' + (p.here.doing || 'hall')) })); } for (const [k, q] of this.near) if (!on.has(k) && !q) this.near.set(k, now); }
  // Lines from one person to another who may be away: W.lines(now, key) = the whole exchange, W.mayWrite(key, now) = whether one more goes out. notes = with everybody, waiting = how many he has not looked at yet
  get notes() { return this.once('post', () => this.W.lines?.(this.now()) || []); }
  get waiting() { return this.notes.filter(l => !l.mine && !l.read && !this.quiet(l.key)).length; }
  write(key, text) { return this.say('letter', { to: key, k: 'line', text }); }
  noted() { const l = this.notes.filter(l => !l.mine && !l.read && l.at > (this.m.noted || 0) && !this.quiet(l.key)).at(-1); if (!l) return; this.m.noted = l.at; this.keep(); if (this.fights || this.reading === l.key) return; this.sh.sound('ui_ready'); this.sh.toast?.(t('on.p.got', { a: l.name })); }
  // A line no board has taken: nobody has read it, so it does not stand here either
  unsaid(id) { this.lost.add(id); this.tell('lines'); }
  crowd(name = this.hall) { const H0 = this.W.hall(name, this.now()), H = this.lost.size ? { ...H0, lines: H0.lines.filter(l => !this.lost.has(l.id)) } : H0, me = this.me; this.note(H.people); return me && this.line.state === 'on' && name === this.hall && !H.people.some(p => p.key === me.key) ? { ...H, people: [me, ...H.people] } : H; }
  get games() { return this.once('games', () => { const M = new Map(); for (const g of this.lobbies) { if (!(g.front >= 0)) continue; let q = M.get(g.front); if (!q) M.set(g.front, q = { taken: 0, all: 0, open: false, run: 0, n: 0, people: 0, best: null, list: [] }); q.n++; q.people += g.seats[0]; q.list.push(g); if (g.phase === 'running') q.run++; const free = !this.can(g), b = q.best; if (!b || free > !this.can(b) || free === !this.can(b) && g.seats[0] > b.seats[0]) q.best = g; } for (const q of M.values()) { q.open = !this.can(q.best); q.taken = q.best.seats[0]; q.all = q.best.seats[1]; } return M; }); }
  // What a battle that runs has for me: 'take' = an army that a general leads and that I can take over (on the front only one of my own side), 'look' = a place to look on, '' = it has not begun. Which sides have such armies its host says (left)
  door(g) { if (g.phase !== 'running') return ''; const a = this.army(), A = g.front >= 0 && a >= 0 ? this.arms(g) : []; return (g.left || []).some((n, i) => n > 0 && (!A.length || !(A[i] >= 0) || A[i] === a)) ? 'take' : 'look'; }
  // Why somebody cannot go into a battle, '' = he can, 'look' = only to look on
  can(g) { const p = this.me, d = this.door(g); return !d && (g.phase === 'full' || g.seats[0] >= g.seats[1]) ? 'full' : older(g.ver, this.sh.version) ? 'ver' : g.lock === 'known' && !(p?.trust > 0) ? 'known' : g.lock === 'alliance' && !(p?.ally && g.by?.ally?.id === p.ally.id) ? 'ally' : g.lock === 'pass' ? 'pass' : d === 'look' ? 'look' : ''; }
  army() { const p = this.me; return p && p.army >= 0 ? p.army : this.m.profile?.army ?? -1; }
  // Sectors on which an army can do something: attack what touches its ground ('take', 'done' = nothing more moves there today), hold what is its own and touches another's, 'open' = he has no army yet
  role(id, army = this.army()) { const S = this.front.sectors, s = S[id]; if (!s) return ''; if (army < 0) return s.line ? 'open' : ''; if (s.own === army) return s.line ? 'hold' : ''; return !s.links.some(j => S[j].own === army) ? '' : this.done(army).has(id) ? 'done' : 'take'; }
  // Sectors this army can reach but where nothing more moves before midnight UTC: they have changed hands today, or given all that a day can take
  done(army) { return this.once('done' + army, () => new Set(this.front.sectors.filter(s => s.line && s.own !== army && s.links.some(j => this.front.sectors[j].own === army) && !this.worth(s.id, 40, army)).map(s => s.id))); }
  // What a won battle of n people takes off the grip there now, in percent (in a sector of his own: what it gives back)
  worth(id, n, army = this.army()) { return this.front.day < 0 ? 0 : /* before the season begins everything is practice */ this.W.worth(id, n, this.now(), army >= 0 ? army : undefined); }
  // The two armies of a battle on the front: who attacks and who holds. The lobby says it (arms), an older one does not: then it is the army of whoever has opened it against the owner of the ground
  arms(g) { if (g.arms?.length) return g.arms; const S = this.front.sectors, s = S[g.front]; if (!s) return []; const by = g.by?.army ?? -1; if (by >= 0 && by !== s.own) return [by, s.own]; const c = [0, 0, 0]; for (const j of s.links) if (S[j].own !== s.own) c[S[j].own]++; return [c.indexOf(Math.max(...c)), s.own]; }
  // Can I fight for my own army in it? A battle that does not lie on the front is open to everybody
  ours(g) { const a = this.army(); return !(g.front >= 0) || a < 0 || this.arms(g).includes(a); }
  // Where one more person is worth most: the best battle to go into, or else a sector for a new one
  advice() {
    const F = this.front, S = F.sectors, mine = this.army(), G = this.lobbies.filter(g => !this.can(g) && this.ours(g) && !(g.phase === 'running' && this.now() - g.since > LATE)).map(g => { const s = S[g.front], r = s ? this.role(g.front) || 'open' : ''; return [(g.seats[0] / g.seats[1]) * 3 + Math.min(3, g.seats[0] * .2) + (r && r !== 'done' ? 3 : 0) + (s?.hot && r && r !== 'done' ? 2 : 0) - (g.phase === 'running' ? 1.5 : 0) + (g.by?.friend || g.by?.ally && g.by.ally.id === this.me?.ally?.id ? 4 : 0), g]; }).sort((a, b) => b[0] - a[0]); if (G.length && G[0][0] > 1.5) return { game: G[0][1], sector: G[0][1].front };
    return { game: null, sector: this.spot() };
  }
  // Does a victory of my army there move anything today? '' (practice before the season, the sector has changed hands today, or its measure of the day is full) | 'one' | 'hot' = it counts double
  // What a battle of two armies at a sector moves now, in percent of the grip: take = when who attacks wins, back = when who holds it wins. why: '' or the reason why the attack moves nothing, 'fell' it has changed hands today, 'full' enough has been moved there today, 'far' the attacker does not get there any more
  moves(id, n, att, hold = -1) { const S = this.front.sectors, s = S[id]; if (!s) return { take: 0, back: 0, why: '' }; const take = this.worth(id, n, att), back = hold >= 0 && hold === s.own ? this.worth(id, n, hold) : 0; return { take, back, why: take ? '' : !s.links.some(j => S[j].own === att) ? 'far' : s.was !== s.own ? 'fell' : 'full' }; }
  stake(id) { const s = this.front.sectors[id]; if (!s) return ''; const mine = this.army(), W = this.moves(id, 2, s.own === mine ? this.foe(s) : mine, s.own); return !(W.take > 0 || s.own === mine && W.back > 0) ? '' : s.hot ? 'hot' : 'one'; }
  // Armies of which somebody else is in the hall now and does not fight
  get here() { return this.once('here', () => new Set(this.crowd().people.filter(p => p.key !== this.keys.me && !p.muted && !p.blocked && p.here?.doing !== 'battle').map(p => p.army))); }
  // The sector where a new battle of my army is worth most, -1 = there is none. First comes one against an army of which somebody is in the hall now: he can take part in it, a third army cannot, and to meet somebody is worth more than any day that counts double
  // What it has said once it keeps as long as that is still good: a button that says something else every minute is not believed
  spot() { const F = this.front, mine = this.army(), here = this.here, L = F.sectors.filter(s => !['', 'done'].includes(this.role(s.id))), more = s => here.has(this.foe(s)) ? 5 : 0, b = this.best(L, more), was = L.find(s => s.id === this.said_); if (b >= 0 && was && this.good(was, more) > this.good(F.sectors[b], more) - 1.2) return was.id; this.said_ = b; return b; }
  // The army on the other side when mine fights there
  foe(s) { return s.own !== this.army() ? s.own : strongest(this.front, s.id, this.army()); }
  good(s, more = () => 0) { return (s.hot ? 4 : 0) + (s.own !== this.army() ? 1.5 - s.grip / 100 : (100 - s.grip) / 90) + more(s) + (s.id * 37 % 11) * .03; }
  best(L, more) { return L.map(s => [this.good(s, more), s]).sort((a, b) => b[0] - a[0])[0]?.[1].id ?? -1; }
  // The sector for a battle against somebody of army a: it belongs to one of the two, for only the owner defends. Beside him, or while one of us has no army yet: where my own is needed most. -1 = the two armies touch each other nowhere
  meet(a) { const mine = this.army(), S = this.front.sectors; if (a < 0 || mine < 0 || a === mine) return this.spot(); return this.once('meet' + a, () => this.best(S.filter(s => s.own === a ? this.role(s.id) === 'take' : s.own === mine && this.role(s.id, a) === 'take'))); }
  // Since when somebody fights: his own battle says it, or this page has seen him go in. 0 = it does not know
  began(key) { return this.lobbies.find(g => g.key === key && g.phase === 'running')?.since || Math.max(0, this.fought.get(key) || 0); }
  note(L) { const now = this.now(), M = this.fought; if (M.size > 4000) M.clear(); for (const p of L) { const f = p.here?.doing === 'battle', q = M.get(p.key); if (!f) M.set(p.key, 0); else if (q === undefined) M.set(p.key, -1); else if (!q) M.set(p.key, now); } }
  // I stand alone in a lobby of my own (code), and somebody waits in another one that I can go into: that one, or null. Of two who wait alone only one hears of it, the one who has opened his later: else both would get up at once and miss each other
  waits(code, any = false) { const me = this.keys.me, own = this.lobbies.find(g => g.code === code && g.key === me), at = own ? own.since || 0 : 1e12 /* nobody can see mine yet */, first = (a, b) => (a.since || 0) - (b.since || 0) || (a.key < b.key ? -1 : 1); return this.lobbies.filter(g => g.phase === 'open' && g.front >= 0 && g.code !== code && g.key !== me && g.seats[0] > 0 && !this.can(g) && this.ours(g) && (any || g.seats[0] > 1 || first(g, { since: at, key: me }) < 0)).sort((a, b) => b.seats[0] - a.seats[0] || first(a, b))[0] || null; }
  // The gold button when no battle is known. Somebody else may have pressed his in the same moment, and his lobby has not come through the boards yet: so this page looks for two or three seconds, and only then opens one of its own. here() = he is still on that page. V.seeks: it looks just now, the button says so. V.sought: when it has opened one that way, for if two of them open after all the younger one goes over to the other by himself (room.js)
  async seek(here = () => true, n = 0) {
    const net = this.sh.net; if (this.seeks || net?.room) return; this.seeks = performance.now() + 2100 + Math.random() * 1300; this.tell('lobbies'); let a = null; try { while (this.line.state === 'on' && here() && !net.room && performance.now() < this.seeks) { await new Promise(f => setTimeout(f, 120)); a = this.advice(); if (a.game) break; } } finally { this.seeks = 0; }
     this.tell('lobbies'); if (!here() || net?.room) return; if (a?.game) { await this.onward(a.game, here, n); return; } const s = (a || this.advice()).sector; if (s >= 0 && await this.fight(s)) this.sought = performance.now();
  }

  // --- who I am ---------------------------------------------------------------------------------------------------------------
  get papers() { return this.m.born || this.birth.done ? '' : this.birth.why ? 'bad' : 'soon'; } /* 'soon': his pass is still being stamped, until then the boards do not listen to him */
  get step() { return !this.m.told?.card && !store.get('openfilade.online') ? 'card' : !this.m.profile ? 'name' : 'in'; } /* whoever has said yes on the page MULTIPLAYER has read the same there */
  get me() { return this.once('me', () => this.m.profile ? { ...this.W.me(this.now()), name: this.m.profile.name, emblem: this.m.profile.emblem || emblemOf(this.keys.me), motto: this.m.profile.motto || '', ...(this.m.profile.army >= 0 && { army: this.m.profile.army }) } : null); }
  told(k) { this.m.told = { ...this.m.told, [k]: Math.floor(this.now()) }; this.keep(); }
  goOnline() { this.told('card'); store.set('openfilade.online', 1); this.m.secret = this.keys.secret; this.keep(); this.born(); this.open(); }
  // The work of the first day. It goes on while he chooses his name, and after that: until it is done the others do not see him yet. When the owner asks for more later on (W.dial), whoever is there makes a stronger pass for the same key, quietly and not while he fights, and goes on with the old one meanwhile
  stronger() { if (this.m.born && !this.fights) this.born(); }
  async born() { if (this.keys.secret !== this.m.secret) { this.m.secret = this.keys.secret; this.keep(); } const need = this.W.dial ?? BIRTH; if (this.m.born && bornOk(this.keys.me, this.m.born, need) || this.birth.on) return; const B = this.birth = { tries: 0, of: 2 ** need, done: false, why: '', on: true, t: Date.now() }, me = this.keys.me, V = this; try { await this.timed; const s = await (this.o.birth || birth)(me, { now: this.now(), need, stop: { get aborted() { B.tries += 100000; V.tell('birth'); return !!V.gone || V.keys.me !== me; } } }); if (this.keys.me !== me) return; this.m.born = s; this.keep(); B.done = true; this.hand(); } catch (e) { B.why = String(e?.message || e); } B.on = false; this.tell('me'); if (B.done && this.W.dial > need) this.born(); }
  // Everything the world has to know about me again
  hand() { if (this.W.mine) { const p = this.m.profile; try { this.W.setMe?.({ profile: p, born: this.m.born || '' }); } catch { /* it asks for it itself */ } } this.cache.delete('me'); if (this.m.profile && this.m.born) this.say('profile', this.m.profile); }
  name(s) { const C = cleanName(s); if (!C.ok) return C; const f = face(C.name), twin = (this.W.hall?.(this.hall, this.now())?.people || []).some(p => p.key !== this.keys.me && face(p.name) === f); return { ...C, twin }; }
  enter({ name, emblem, army, motto = this.m.profile?.motto || '', alliance = this.m.profile?.alliance || '' }) { const p = newProfile({ name, emblem, army, motto, alliance, since: this.m.profile?.since || Math.floor(this.now()), sum: this.m.profile?.sum }); const was = this.m.profile?.name; this.m.profile = p; this.keep(); if (!settings.get('name') || settings.get('name') === was || !was) settings.set('name', p.name); /* the options call him the same */ this.cache.clear(); this.hand(); this.tell('me'); this.born(); this.open(); return p; }
  change(o) { return this.enter({ ...this.m.profile, ...o }); }
  async saveMe(word = '') { const f = await saveFile(this.keys, { profile: this.m.profile, born: this.m.born || '', now: this.now(), word }); this.told('saved'); this.tell('me'); return f; }
  async loadMe(text, word = '') { const r = await loadFile(text, word); if (!r.ok) return r; this.shut(); this.m = { ...this.m, secret: r.secret, born: r.born, profile: r.profile, told: { ...this.m.told, card: this.m.told?.card || Math.floor(this.now()), saved: Math.floor(this.now()) } }; this.keep(); this.keys = new Keys(r.secret); this.birth = { tries: 0, of: 2 ** BIRTH, done: !!r.born, why: '' }; this.world(''); this.loaded = false; this.ready = this.load(); await this.ready; this.tell('me'); this.born(); this.open(); return r; }
  mark(which, key, yes) { this.W[which](key, yes); this.minds(); this.tell('people'); }

  // The last battles of somebody, newest first: { id, at, won 1|0|-1, points, rating, people, minutes, season, sector or -1, place (its name in that season), by (what it moved, in percent), fell }. Of others points, rating and by are not known
  past(key, n = 10) { return this.W.past?.(key, this.now(), n) || []; }
  // The sentence for something the World or the lines have refused
  whyNot(why) { return why === 'born' ? 'on.say.born' : has('on.why.' + why) ? 'on.why.' + why : 'on.say.offline'; }

  // --- alliances ----------------------------------------------------------------------------------------------------------------
  // Somebody belongs to an alliance when its list has him and his own page names it. Whoever is on the list already (an officer has invited him) only has to say yes; an open door takes everybody who is known
  async walkIn(id) { const A = this.W.alliance(id, this.now()); if (!A) return { ok: false, why: 'none' }; if (!A.listed) { const r = await this.say('motion', { alliance: id, k: 'in', who: this.keys.me }); if (!r.ok) return r; } this.change({ alliance: id }); return { ok: true, why: '' }; }
  // A letter to those who decide there. As soon as one of them has said yes he belongs to it, also when that happens while the game is closed: member()
  async apply(id, text = '') { let r = { ok: false, why: 'none' }; for (const to of this.W.alliance(id, this.now())?.to || []) { const q = await this.say('letter', { to, k: 'apply', alliance: id, text }); if (q.ok || !r.ok) r = q; } this.minds(); return r; }
  // Not while he stands in a lobby or fights: two people of one alliance on different sides count nothing
  member() { if (!this.m.profile || this.sh.net?.room) return; const id = this.W.taken?.(this.now()); if (!id) return; this.change({ alliance: id }); this.sh.toast?.(t('on.o.taken', { a: this.W.alliance(id, this.now())?.name || '' }), 'ok'); }
  // What head and officers do: the head writes his list anew, an officer sends a motion that counts at once. Whoever comes in gets a letter. k = 'yes' to an application, 'invite' without one
  async take(id, key, k = 'invite') { const A = this.W.alliance(id, this.now()), r = A?.may.up ? await this.say('alliance', { id, in: [key] }) : await this.say('motion', { alliance: id, k: 'in', who: key }); if (r.ok || r.why === 'there') { const tell = () => this.say('letter', { to: key, k, alliance: id, text: '' }), q = await tell(); if (!q.ok) setTimeout(() => { if (!this.gone) tell(); }, 8000); } return r; } /* on the list he is in any case, only the letter may come later */
  async out(id, key) { return this.W.alliance(id, this.now())?.may.up ? this.say('alliance', { id, out: [key] }) : this.say('motion', { alliance: id, k: 'out', who: key }); }
  // A new alliance: its founder is on the list from the first moment
  // On a slow line the answer can come after he has given up waiting: what he has founded already is his and nobody else's, a second press takes it
  async found(o) { const L = this.W.alliances('') || [], tag = o.tag.toUpperCase(), f = face(o.name), mine = () => [...(this.W.al || [])].filter(([id, a]) => a.A?.founder === this.keys.me && this.W.alliance(id, this.now())?.head === this.keys.me).sort((a, b) => b[1].A.at - a[1].A.at)[0], stands = q => { this.change({ alliance: q[0] }); return { ok: true, why: '', id: q[0] }; }, had = mine(); if (had && had[1].A.tag === tag && face(had[1].A.name) === f) return stands(had); if (L.some(a => a.tag === tag)) return { ok: false, why: 'worn' }; if (L.some(a => face(a.name) === f)) return { ok: false, why: 'same' }; const r = await this.say('alliance', { found: o }); if (!r.ok) return r; for (let i = 0; i < 100 && !this.gone; i++) { const q = mine(); if (q && q[0] !== had?.[0]) return stands(q); await new Promise(f => setTimeout(f, 100)); } return { ok: false, why: 'offline' }; }
  async leave() { const id = this.m.profile?.alliance; if (!id) return { ok: true, why: '' }; const r = await this.say('motion', { alliance: id, k: 'out', who: this.keys.me }); if (r.ok || ['none', 'right'].includes(r.why)) { this.change({ alliance: '' }); return { ok: true, why: '' }; } return r; }
  tagOf(a) { if (!a?.tag) return ''; const M = this.once('tags', () => { const M = new Map(); for (const q of this.W.alliances('') || []) M.set(q.tag, [...(M.get(q.tag) || []), q.id]); return M; }), i = (M.get(a.tag) || []).indexOf(a.id); return a.tag + (i < 1 ? '' : ['²', '³'][i - 1] || '⁺'); }
  // Letters that wait for something: { id, at, k: 'invite' | 'yes' | 'no' | 'apply', key, by, alliance, name, tag, text }
  get maps() { return this.once('maps', () => this.W.maps?.(this.now()) || []); }
  get letters() { return this.once('letters', () => this.W.letters?.(this.now()) || []); }
  rough(yes) { this.m.rough = !!yes; this.W.soft = !yes; this.keep(); this.cache.clear(); this.tell('lines'); this.tell('people'); } /* rough words in names and lines: shown as they are, or with dots */
  read(id) { this.W.read?.(id); this.minds(); this.tell('letters'); }
  // What the World knows only as long as this page is open is kept beside his key: friends, blocked people, applications, letters he has read, his battles
  minds(past) { const q = this.W.mine?.(); if (!q) return; const m = this.m, now = () => JSON.stringify([m.friends, m.blocked, m.asked, m.read, m.past, m.talk, m.post]), was = now(); for (const k of ['friends', 'blocked', 'asked', 'read', 'talk', 'post']) if (q[k]) m[k] = q[k]; if (past && this.W.past) m.past = this.W.past(this.keys.me, this.now(), 60); if (now() !== was) this.keep(); }
  // A letter that has just come is said once, wherever he is in the menus
  post() { const L = this.letters, at = this.m.heard || 0, q = L.find(l => l.at > at && ['invite', 'yes', 'apply'].includes(l.k)); if (!q) return; this.m.heard = Math.max(...L.map(l => l.at)); this.keep(); if (!this.sh.net?.room) this.sh.toast?.(t('on.o.post.' + (q.k === 'apply' ? 'apply' : 'invite'), { a: q.name || q.tag, n: q.by || '' })); }

  quiet(key) { const p = this.W.person(key, this.now()); return !!p && (p.muted || p.blocked); }
  rankId(i) { return RANKS[i]?.id || RANKS[0].id; }
  // Into a battle, or a new one at a sector: the lobby page does the rest
  // The lobby in which this player stands himself, as a row of the list: there one goes back, one does not knock
  inside(g) { const R = stands(this.sh.net); return !!R && !!g && g.code === R.code && (g.key === this.keys.me || !g.d || !this.sh.net.ref?.includes('.') || this.sh.net.ref === g.code + '.' + g.d); }
  async join(g) { if (this.inside(g)) { toRoom(this.sh); return; } if (this.o.join) return this.o.join(g, this); return (await import('./room.js')).joinBattle(this.sh, this, g); }
  // A lobby in which nobody answers, or whose host sits in mine: that it is closed has not come through the boards. It goes out of the list here, for it would lead everybody who presses the gold button into nothing
  bury(g) { if (!g?.key || this.dead.has(g.key + g.code)) return; if (this.dead.size > 300) this.dead.clear(); this.dead.set(g.key + g.code, this.now()); this.tell('lobbies'); }
  // The gold button when somebody waits: go in there. If nobody is there any more it looks on, so that one press is enough
  async onward(g, here = () => true, n = 0) { await this.join(g); const N = this.sh.net; if (this.dead.has(g.key + g.code) && here() && !N?.room && !N?.session && n < 4) await this.seek(here, n + 1); }
  async fight(sector, lock = '', ground, foe = -1) { if (this.o.fight) return this.o.fight(sector, this, lock, ground, foe); return (await import('./room.js')).openBattle(this.sh, this, sector, lock, ground, foe); } /* foe = the army that has to stand on the other side */

  // --- the lines ----------------------------------------------------------------------------------------------------------------
  // The lobby in which he stands while he looks at other pages: how many are in it, and how much has been said there meanwhile (parts.js puts it into the head of every page)
  watch(N) { let was = ''; const look = () => { const R = stands(N), k = R ? [R.code, R.guests.length, R.phase, R.front].join() : ''; if (!R || this.sh.stack?.at(-1)?.name === 'lobby') this.unread = 0; if (k !== was) { was = k; this.tell('room'); if (R) for (const o of R.guests) { const id = o.id === N.me.id ? '' : o.key || (o.p ? keyOf(o.p) : ''); if (id) for (const g of this.lobbies) if (g.key === id && g.code !== R.code) this.bury(g); } } }; for (const k of ['room', 'left', 'start']) N?.on?.(k, () => queueMicrotask(look)); N?.on?.('chat', () => { const l = N.room?.chat.at(-1); if (!l || l.sys || l.id === N.me.id || !stands(N) || this.sh.stack?.at(-1)?.name === 'lobby') return; this.unread++; this.sh.sound('ui_ready'); this.tell('room'); }); }
  get hall() { return this.m.hall || inWorld(this.region) + '-1'; }
  open() {
    if (this.L || this.gone || this.step === 'card') return; if (!this.loaded) { this.line = { state: 'connecting', why: '', boards: [], since: Date.now() }; this.tell('line'); this.ready.then(() => { this.loaded = true; this.open(); }); return; } if (!this.o.lines) { this.line = { state: 'failed', why: 'none', boards: [], since: Date.now() }; this.tell('line'); return; } const L = this.L = this.o.lines({ world: this.W, keys: this.keys, war: this }); this.line = { state: 'connecting', why: '', boards: [], since: Date.now() };
    const look = () => { if (this.L !== L) return; const was = this.line.state; this.line = { state: L.state, why: L.why || '', boards: L.boards || [], since: was === L.state ? this.line.since : Date.now() }; if (was !== L.state && L.state === 'on') { this.hand(); if (!this.m.hallAt) { this.m.hallAt = Math.floor(this.now()); this.keep(); } } this.tell('line'); }; L.on('state', look); L.on('boards', look); L.at?.(this.page || ''); Promise.resolve(L.open({ region: this.region, hall: this.hall })).then(look, e => { if (this.L === L) { this.line = { state: 'failed', why: String(e?.message || 'offline'), boards: L.boards || [], since: Date.now() }; this.tell('line'); } }); look();
  }
  shut() { this.L?.close?.(); this.L = null; this.line = { state: 'off', why: '', boards: [], since: Date.now() }; this.tell('line'); }
  again() { this.shut(); this.open(); }
  go(hall) { this.m.hall = hall; this.keep(); this.cache.clear(); this.L?.go?.(hall); this.tell('people'); this.tell('lines'); }
  async say(what, data) { if (!this.m.born && what !== 'profile') return { ok: false, why: 'born' }; if (!this.L || this.line.state !== 'on') return { ok: false, why: 'offline' }; try { return await this.L.say(what, data) || { ok: true, why: '' }; } catch (e) { return { ok: false, why: String(e?.message || 'offline') }; } }
  dispose() { this.gone = true; this.shut(); this.battle.close(); clearTimeout(this.clock); clearTimeout(this.timer); clearTimeout(this.worker); this.off?.(); }
}
// Is version a older than b? Only the first two numbers decide who can play with whom
export function older(a, b) { const q = s => String(s || '').split('.').map(Number), [x, y] = q(a), [u, v] = q(b); return Number.isFinite(x) && Number.isFinite(u) && (x !== u || (y || 0) !== (v || 0)); }
export { DAY };
