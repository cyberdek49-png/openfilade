// Everything a player can steer or look through: scout drones, FPV drones and their pilots, land drones, one-way drones. One list for the drones panel (dronepanel.js), the camera window (render/livecam.js), next / previous while flying (pilot.js) and the marks on the map.
//   kindOf(e)                 'recon' | 'fpv' | 'land' | 'wing' | ''
//   flyers(game)              rows [{ k, id, e: the thing itself or null while it lies with its team, q: its team or null, op: the soldier who steers it or null, st: state, n: number for the words of the state, ready, max, bat 0..1 or null, lq 0..1 or null, jam, x, y, own }]
//                             st: ready | none (nothing left) | make (a new one in n s) | load (new battery in n s) | start | way | post | bomb | hunt | dive | home | hand | mate (somebody else of the side steers it) | aboard | lost
//   airborne(game)            those rows whose camera is running, in the same order
//   nextOf(game, id, step)    the row after or before this one
//   facts(game, e)            numbers of a drone for its picture: { k, op, q, lq, bat, jam, t (s), home (m) or null, spd (m/s), alt (m above the ground), left: seconds of battery or null, goal: m to where it was sent or null }
// A spectator and a recording see the drones of the side they look with, or all of them.
import { SCOUT } from '../sim/scout.js';
import { REACH } from '../sim/remote.js';
const { hypot, max, min, round, ceil } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, ORDER = { recon: 0, fpv: 1, wing: 2, land: 3 };
export const kindOf = e => !e ? '' : e.isPlane ? e.small ? 'wing' : '' /* it calls itself a drone too */ : e.isVeh ? e.def.bomb ? 'land' : '' : e.isDrone ? e.kind === 'recon' ? 'recon' : 'fpv' : '';
export const alive = e => !!e && !e.gone && !e.dead && !(e.hp <= 0) && e.m !== 'fall' && e.m !== 'lost';

// Who may be shown: own units; somebody who only watches gets the whole side, or everybody
const mine = g => { const w = g.w, me = g.me, P = w.players[me]; if (P && g.live !== false) return e => e.pl === me; const t = g.team ?? -1; return e => t < 0 || e.team === t; };
const state = (g, e, k) => {
  const by = k === 'recon' || k === 'fpv' ? e.m === 'man' ? e.pl : -1 : e.rc ? e.rc.p : -1; if (by >= 0) return by === g.me || g.me < 0 || k === 'recon' || k === 'fpv' ? 'hand' : 'mate'; if (k === 'wing') return 'way'; if (k === 'land') return e.order || e.spd > .3 ? 'way' : 'ready';
  if (!alive(e)) return 'lost'; if (e.ph_ === 'home') return 'home'; if (k === 'recon') return e.ph_ === 'post' ? 'post' : e.ph_ === 'bomb' ? 'bomb' : e.t < 1.5 ? 'start' : 'way'; return e.ph_ === 'dive' ? 'dive' : e.ph_ === 'up' ? 'start' : e.ph_ === 'look' || hypot(e.ax - e.x, e.ay - e.y) < (e.ar || 55) + 25 ? 'hunt' : 'way';
};
export function flyers(g) {
  const w = g.w, ok = mine(g), L = [], air = new Map(), put = (k, id, o) => L.push({ k, id, e: null, q: null, op: null, st: '', n: 0, ready: 0, max: 0, bat: null, lq: null, jam: 0, x: 0, y: 0, own: true, ...o }), of = (e, k) => ({ e, st: state(g, e, k), bat: k === 'land' || k === 'wing' ? null : clamp(e.bat ?? 1, 0, 1), lq: e.lq === undefined ? null : clamp(e.lq, 0, 1), jam: e.jam || 0, x: e.x, y: e.y });
  for (const d of w.drones?.list || []) if (!d.gone && ok(d)) { const a = air.get(d.sq + d.kind); if (a) a.push(d); else air.set(d.sq + d.kind, [d]); }
  for (const q of w.squads) {
    if (q.gone || !ok(q)) continue; const S = q.scout; if (S) { const d = air.get(q.id + 'recon')?.shift(), op = d ? w.byId.get(d.op) : null, near = !!(S.at || w.drones.depot?.(q)); put('recon', d?.id || q.id + .1, { q, op: op?.sq === q ? op : null, ready: S.n && !(S.wait > 0) ? 1 : 0, max: 1, x: q.x, y: q.y, bat: S.n ? S.wait > 0 ? 1 - S.wait / SCOUT.swap : 1 : 0, st: S.n ? S.wait > 0 ? 'load' : 'ready' : 'make', n: S.wait > 0 ? ceil(S.n ? S.wait / (near ? 2 : 1) : S.wait / (near ? 1 : .34)) : 0, ...(d ? of(d, 'recon') : {}) }); }
    const P = q.men.filter(s => !s.state && (s.role === 'drone' || s.drones > 0)); if (P.length) { let n = 0; for (const s of P) n += s.drones; const D = air.get(q.id + 'fpv') || [], op = P.find(s => s.act?.k === 'fpv' && !s.act.sc) || P[0], M = max(4 * P.filter(s => s.role === 'drone').length, n), sta = op.act?.k === 'fpv' && !op.act.sc && !op.act.d ? 'start' : op.mode === 2 ? 'aboard' : n ? 'ready' : 'none', o = { q, op, ready: n, max: M, x: op.x, y: op.y, st: sta, n }; if (!D.length) put('fpv', q.id + .2, o); D.forEach((d, i) => { const s = w.byId.get(d.op); put('fpv', d.id, { ...o, op: s?.sq === q ? s : op, ...(i ? { ready: 0, max: 0 } : {}), ...of(d, 'fpv') }); }); air.delete(q.id + 'fpv'); }
  }
  for (const D of air.values()) for (const d of D) { const k = kindOf(d), op = w.byId.get(d.op); if (!L.some(r => r.e === d)) put(k, d.id, { op: op && !op.state ? op : null, ...of(d, k) }); } // the pilot has fallen or his team is gone
  for (const v of w.veh) if (v.def.bomb && !v.dead && ok(v)) put('land', v.id, of(v, 'land')); for (const p of w.air?.planes || []) if (p.small && !p.gone && p.hp > 0 && ok(p)) put('wing', p.id, of(p, 'wing'));
  return L.sort((a, b) => ORDER[a.k] - ORDER[b.k] || (a.q?.id || a.id) - (b.q?.id || b.id) || a.id - b.id);
}
// A camera runs: in the air, or on the wheels of a land drone
export const airborne = g => flyers(g).filter(r => r.e && r.st !== 'lost');
export function nextOf(g, id, step = 1) { const L = airborne(g); if (!L.length) return null; const i = L.findIndex(r => r.e.id === id); return L[i < 0 ? 0 : (i + step + L.length) % L.length]; }

export function facts(g, e) {
  const w = g.w, k = kindOf(e), S = w.map.size, fly = k === 'recon' || k === 'fpv', op = fly ? w.byId.get(e.op) : null, q = op?.sq || fly && w.byId.get(e.sq) || null, z = w.map.hAt(clamp(e.x, 0, S), clamp(e.y, 0, S)), o = { k, op: op && !op.state ? op : null, q: q?.isSquad ? q : null, lq: clamp(e.lq ?? 1, 0, 1), bat: e.bat === undefined ? null : clamp(e.bat, 0, 1), jam: e.jam || 0, t: e.t || 0, home: null, spd: Math.abs(e.spd || 0), alt: max(0, (e.h ?? z) - z), left: null, goal: null };
  if (op) o.home = hypot(e.x - op.x, e.y - op.y); if (k === 'recon') o.left = max(0, round(o.bat * SCOUT.bat / (.96 + .3 * min(1, o.spd / SCOUT.hand)))); if (k === 'wing') { o.goal = e.task ? hypot(e.task.x - e.x, e.task.y - e.y) : 0; o.lq = 1 - clamp((o.goal > REACH ? 0 : (REACH - o.goal) / REACH) * .12, 0, 1); } return o;
}
