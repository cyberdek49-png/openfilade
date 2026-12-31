// A page without any picture for trying the network in real browsers: the whole network code and the whole simulation, driven by a script through window.P. It takes the room of the page (claude.use) or, opened as ?fake, a stand-in between the pages of this browser (fakeroom.mjs).
//   roompage.mjs bundles it into one file, opens it several times and plays a battle.      P.enter(name)  P.host({ layout, map })  P.join(code)  P.ready()  P.start()  P.play(seed) orders without end  P.tell() how it stands
import { RoomNet } from '../../src/net/room.js';
import { optOf } from '../../src/net/lobby-client.js';
import { Runner } from '../../src/net/session.js';
import { load, remember } from '../../src/sim/save.js';
import { hash } from '../../src/sim/hash.js';
import { makeWorld } from '../../src/sim/setup.js';
import { generateMap } from '../../src/sim/mapgen.js';
import { makePlan } from '../../src/sim/bplan.js';
import { makeGenerals } from '../../src/ai/index.js';
import * as D from '../../src/ui/modes-def.js';
import { fakeRoom } from './fakeroom.mjs';
import { hasty } from './hasty.mjs';
import { Rng } from '../../src/sim/gmath.js';
const Q = new URLSearchParams(location.search), seats = s => s.teams.flatMap(T => T.seats), P = window.P = { hashes: {}, log: [], starts: 0, loads: 0, dry: 0 }, T0 = performance.now(), note = (...a) => { P.log.push([Math.round(performance.now() - T0), ...a]); };
addEventListener('error', e => note('error', String(e.message))); addEventListener('unhandledrejection', e => note('error', String(e.reason?.stack || e.reason)));
P.enter = async (name, o = {}) => {
  let use = null; if (Q.has('fake')) { const S = fakeRoom({ bus: new BroadcastChannel('openfilade-room'), lo: +Q.get('lo') || 30, hi: +Q.get('hi') || 90, loss: +Q.get('loss') || 0 }), p = P.page = S.page({ role: o.role || Q.get('role') || 'interact' }); addEventListener('pagehide', () => p.close()); use = () => p.use('room'); }
  const n = P.n = new RoomNet({ version: '0.1.0', name: () => name, ...(use ? { use } : {}), ...(o.key ? { key: o.key } : {}) }); n.log = s => note('hub', s); for (const k of ['left', 'again', 'state', 'lost']) n.on(k, v => note(k, k === 'state' ? n.state + ' ' + n.why : v ? JSON.stringify(v) : n.lost ? n.lost.code : ''));
  n.on('start', async s => { P.starts++; note('start', s.me, s.state ? 'state' : 0, s.again ? 'again' : ''); const S = s.session, opt = structuredClone(s.opt); opt.mapData = generateMap({ size: 'small', theme: 'autumn', seed: 4, sides: 2, ...opt.map }, { makePlan }); const w = makeWorld(opt); if (n.session !== S) return; remember(w); let st = null; try { st = await s.state; } catch (e) { note('state', e.message); return; } if (n.session !== S) return; if (st) { note('state', st.length); S.gens = makeGenerals(w); load(st, w, { gens: S.gens }); P.loads++; } P.w = w; P.me = s.me; P.S = S; P.from = w.tick; P.hashes = {}; P.run = new Runner(w, S, { rec: true }); P.run.each = w => { if (w.tick % 40 === 0) P.hashes[w.tick] = hash(w); }; note('world', w.tick); });
  let last = performance.now(); const beat = () => { const t = performance.now(), dt = Math.min(.5, (t - last) / 1000); last = t; if (P.run && n.session === P.S) { P.run.update(dt); if (P.S.dryT) P.dry++; } }; try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),16)']))); w.onmessage = beat; } catch { setInterval(beat, 16); } const ok = await n.connect(); note('entered', ok); return ok;
};
P.host = async ({ layout = '1v1', mode = 'skirmish', map = {}, p = {}, pass = '' } = {}) => { const n = P.n, s = D.newSetup(mode, { seed: 5 }); D.setLayout(s, layout, 'open'); Object.assign(s.map, { size: 'small', towns: 2, woods: 1 }, map); Object.assign(s.p, { start: 3000 }, p); seats(s).forEach((q, i) => Object.assign(q, i === 0 ? { who: 'net', id: n.id, name: n.me.name } : { who: 'open' })); const r = await n.host({ setup: s, open: true, pass }); return r.ok ? n.room?.code || r : r; };
P.join = (code, pass) => P.n.join(code || P.n.games[0]?.id || '', pass); P.ready = () => P.n.ready(true); P.start = seed => { const R = P.n.room, s = structuredClone(R.setup); for (const q of seats(s)) if (q.who === 'open') q.who = 'ai'; P.n.start(optOf(s, R.guests, seed || 11)); };
P.play = seed => { const R = new Rng(seed); clearInterval(P.iv); P.iv = setInterval(() => { if (P.w && P.n.session === P.S && !P.S.offline && P.S.live) hasty({ w: P.w, me: P.me, session: P.S }, R); }, 150); }; P.stop = () => clearInterval(P.iv);
P.tell = () => { const n = P.n, S = P.S, w = P.w; return { state: n?.state, why: n?.why, line: n?.line, games: n?.games.map(g => [g.name, g.mode, g.taken, g.seats, g.phase]), people: n?.people, room: n?.room && { code: n.room.code, phase: n.room.phase, guests: n.room.guests.map(g => [g.name, g.state, g.ping]) }, me: P.me, tick: w?.tick, men: w?.sol.length, starts: P.starts, loads: P.loads, delay: Math.round(S?.delay || 0), want: S?.want, dry: P.dry, solo: S?.solo, sent: n?.space && { ...n.space.stats, mute: n.space.mute }, page: P.page?.sent, last: Object.entries(P.hashes).slice(-3), errors: P.log.filter(l => l[1] === 'error') }; };
