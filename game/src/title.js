// The living picture behind the menus: a trench outpost at dusk, drawn by the game itself. Men on watch, a burning wreck, shells that fall far off and now and then close by, a camera that drifts slowly.
//   const T = new TitleScene(page);  await T.load();  T.frame(dt);  T.resize(w, h);  await T.dispose()      (while it still loads, dispose() stops that at the next step and is done when nothing of it works any more)         page = { gfx, base, settings }
// It is a small real world without players: the same trenches, soldiers and effects as in a battle. Loading it also loads the textures the first battle needs.
import { World } from './sim/world.js';
import { makePlan } from './sim/bplan.js';
import { Trench } from './sim/trench.js';
import { Vehicles } from './sim/vehicles.js';
import { Structure, LAYOUT } from './sim/structure.js';
import { shapePath, TRENCH } from './sim/earth.js';
import { SURF } from './sim/surf.js';
import { View } from './render/view.js';
const { sin, cos, max, min, PI, random } = Math, mix = (a, b, k) => a + (b - a) * k;

// Puts finished buildings down and digs the parts of them that lie in the ground (as sim/build.js does), nothing more
export class Stand { constructor(w) { this.w = w; w.build = this; } add(pl, kind, x, y, dir) { const w = this.w, s = new Structure(w, pl, kind, x, y, dir); s.built = 1; s.began = 1; s.hp = s.max; s.z = w.map.hAt(x, y); w.str.push(s); w.byId.set(s.id, s); this.pits(s); return s; }
  pits(s) { const w = this.w; for (const [t, wd, d, P] of LAYOUT[s.kind]?.pit || []) { const p = []; for (const [u, v] of P) { const [x, y] = s.world(u, v), q = p[p.length - 1]; if (q) for (let n = Math.floor(Math.hypot(x - q[0], y - q[1]) / 1.4), k = 1; k <= n; k++) p.push([q[0] + (x - q[0]) * k / (n + 1), q[1] + (y - q[1]) * k / (n + 1)]); p.push([x, y]); } w.trench.carveSeg(w.trench.add({ t, p, w: wd, d, pl: s.pl, team: s.team, str: s.id }), 1); } }
  around(x, y, r, fn) { for (const s of this.w.str) if (Math.abs(s.x - x) < r + 15.5 && Math.abs(s.y - y) < r + 15.5) fn(s); }
  damage() {} legal() { return { ok: false }; } clearStatic(i) { this.w.grid.killStatic(i, 'crush'); } step() {} }

// One picture for the menu between two pieces of work, so that it answers to the mouse while the scene is built
const breath = () => new Promise(ok => { requestAnimationFrame(() => setTimeout(ok, 0)); setTimeout(ok, 90); });

export const SCENES = [
  { theme: 'autumn', time: 'dusk', seed: 11, span: 23.2, yaw: 45, ahead: 8.4, light: { az: 193, el: 15, sun: [8.0, 3.8, 1.2], sky: [.43, .45, .64], ground: [.33, .25, .18], cloud: .1, exposure: 1.02, dust: [.42, .27, .17], lit: 2.6 }, sat: 1.16, contrast: 1.07 },
];

// Where shells fall: metres right of the outpost, metres behind it, size. All of them strike beyond the wreck and the trench, never between the camera and the men. The first one is on the still picture, half behind the wreck, AGE seconds after it struck: by then it is a column of earth.
// FIRST = its look (start of the random numbers of the effects), NOW = seconds since the scene was built at that moment
const HITS = [[-4, 16.2, .58], [9.2, 17, .46], [-1.2, 21.5, .45], [-13.5, 19.5, .5], [9.5, 23, .5]], FIRST = 42, AGE = 1.1, NOW = 7.8 + AGE, DUST = [.12, .115, .11];

export class TitleScene {
  constructor(page, scene = SCENES[0]) { this.page = page; this.gfx = page.gfx; this.base = page.base; this.settings = page.settings; this.S = scene; this.alpha = 1; this.speed = 1; this.paused = false; this.team = 0; this.me = 0; this.reveal = true; this.sel = { list: [] }; this.hover = null; this.t = 0; this.acc = 0; this.shell = 16; this.far = 1e9; /* nothing by chance before the first picture */ this.cam = { shake: k => { this.kick = max(this.kick || 0, k); } }; }
  // A battle that begins while this still loads needs the same scene, light and textures: then loading ends at its next step instead of building on into the battle
  load(stage = async () => {}) { const step = async (...a) => { if (this.gone) throw new Error('dropped'); await stage(...a); await breath(); if (this.gone) throw new Error('dropped'); }, p = this.build(step); this.loading = p.then(() => {}, () => {}).then(() => { this.loading = null; if (this.gone) this.clear(); }); return p; }
  // The small world of the picture, without anything that draws it (tools/test/title.test.mjs lets it run for a while)
  static world(S = SCENES[0]) { return new World({ map: { size: 'small', theme: S.theme, time: S.time, seed: S.seed, towns: 1, woods: 2, rivers: 0 }, seed: 5, teams: [{ faction: 'west', players: [{ name: '' }] }, { faction: 'east', players: [{ name: '' }] }], rules: { fog: false, endless: 1, tickets: 9999 } }, { makePlan, modules: [Vehicles, Trench, Stand] }); }
  async build(stage) {
    const S = this.S, w = this.w = TitleScene.world(S); await breath(); if (this.gone) throw new Error('dropped'); this.dress(w); await breath(); if (this.gone) throw new Error('dropped'); this.view = new View(this); await this.view.load(stage, { at: this.at, near: 60 }); { const v = this.wreck, o = {}, at = () => this.w ? this.view.veh.point(v.id, 'hull', [-v.box[0] * .3, v.box[2] * .6, .1], o) || { x: v.x, y: v.h + v.box[2] * .6, z: v.y } : null; this.view.fx.attach('smoke_wreck', at, { scale: 1.3 }); } // this one smoulders for ever
    if (S.light) this.gfx.setLight(S.light); const pp = this.gfx.post.params; this.was = { sat: pp.sat, contrast: pp.contrast, vignette: pp.vignette }; pp.sat = S.sat ?? pp.sat; pp.contrast = S.contrast ?? pp.contrast; pp.vignette = .3; await this.view.str.preload([['dump', 'west'], ['mgnest', 'west'], ['wire', 'west']]).catch(() => {}); for (let i = 0; i < 78; i++) { this.frame(.1, false); if (i % 6 === 5) { await breath(); if (this.gone) throw new Error('dropped'); } } return this; /* the smoke stands, the patrol is on its way */
  }
  // a wide golden meadow with a wood behind it: no fields, houses or water within reach, trees in the background only
  place(w) {
    const m = w.map, st = m.statics, N2 = m.N2, soft = new Set(SURF.map((r, i) => /meadow|grass|dry|sand|snow/i.test(Array.isArray(r) ? r[0] : r.id || r.name || r) ? i : -1)), back = (x, y) => (x + y) * -.7071; let b = null, bs = -1e9;
    for (let i = 0; i < 900; i++) {
      const x = mix(90, m.size - 90, (i * .7548776662) % 1), y = mix(90, m.size - 90, (i * .5698402910) % 1); let bad = 0, n = 0; for (let v = -30; v <= 30; v += 5) for (let u = -30; u <= 30; u += 5) if (u * u + v * v < 950) { n++; const q = Math.floor((y + v) / 1.2) * N2 + Math.floor((x + u) / 1.2); if (!soft.has(m.surf[q]) || m.hAt(x + u, y + v) < (m.waterLevel ?? -99) + .5) bad++; } if (bad > n * .4) continue;
      let near = 0, far = 0; for (let k = 0; k < st.n; k++) { const dx = st.x[k] - x, dy = st.y[k] - y, d = Math.hypot(dx, dy); if (d < 15) near++; else if (d < 34 && back(dx, dy) > 6) far++; } let house = 0; for (const h of m.buildings) if (Math.hypot(h.x - x, h.y - y) < 36) house++;
      const slope = Math.abs(m.hAt(x + 9, y) - m.hAt(x - 9, y)) + Math.abs(m.hAt(x, y + 9) - m.hAt(x, y - 9)), s = min(far, 14) * 1.2 - bad / n * 90 - near * 2.2 - house * 12 - slope * 5; if (s > bs) { bs = s; b = { x, y, s, bad, n, near, far }; }
    } return b;
  }
  dress(w) {
    const P = this.at = this.place(w), dir = this.dir = -PI / 4 + .15, C = cos(dir), N = sin(dir), at = (u, v) => [P.x + C * u - N * v, P.y + N * u + C * v], T = w.trench, line = (type, pts, shape, amp) => { const p = shapePath(pts.map(([u, v]) => at(u, v)), shape, amp); for (let i = 0; i + 8 < p.length + 7; i += 8) { const q = p.slice(i, i + 9); if (q.length > 1) { const s = T.add({ t: type, p: q, w: TRENCH[type].w, d: TRENCH[type].d, pl: 0, team: 0 }); T.carveSeg(s, 1); } } for (const [x, y] of p) w.grid.disc(x, y, 1.4, q => { const o = w.grid.obj[q]; if (o >= 0 && w.grid.alive[o]) w.grid.killStatic(o, 'crush'); }); };
    const clear = (u, v, r) => { const [x, y] = at(u, v); w.grid.disc(x, y, r, q => { const o = w.grid.obj[q]; if (o >= 0 && w.grid.alive[o]) w.grid.killStatic(o, 'crush'); }); }; clear(0, 0, 7);  clear(-9, -3, 4);
    const post = w.build.add(0, 'outpost', ...at(0, 0), dir); w.earth.crater(...at(11.5, -9.5), 2.6); w.earth.crater(...at(16, 2), 1.6); w.earth.crater(...at(8, 11), 3.1); w.earth.crater(...at(19, -13), 2); w.earth.crater(...at(6, -15), 1.4); for (const [u, v, r] of [[11.5, -9.5, 5], [8, 11, 6], [16, 2, 3]]) w.earth.mark('burnt', ...at(u, v), r, .5);
    line('fire', [[1, 5.4], [3.5, 13], [0, 24], [2.5, 38]], 'snake'); line('fire', [[1, -5.4], [2.5, -14], [-1, -25], [1, -38]], 'square'); line('comm', [[-6, 0], [-15, 3], [-27, -3], [-40, 2]], 'zigzag'); T.dirtyAll?.();
    for (let i = -4; i <= 4; i++) w.build.add(0, 'wire', ...at(13.5 + (i & 1) * .5, i * 4.8 + 3), dir); w.build.add(0, 'mgnest', ...at(4.5, 19), dir - .1); w.build.add(0, 'dump', ...at(-8.5, -8), dir + .3);
    const scr = this.scr = (r, u) => [P.x + (r - u) * .7071, P.y - (r + u) * .7071]; /* metres to the right and to the back as the picture shows them */ { const st = w.map.statics; for (let k = 0; k < st.n; k++) { const dx = st.x[k] - P.x, dy = st.y[k] - P.y, r = (dx - dy) * .7071, u = -(dx + dy) * .7071; if (w.grid.alive[k] && Math.abs(r + 6) < 34 && u > -40 && u < 5) { w.grid.killStatic(k, 'crush'); st.x[k] = st.y[k] = w.map.size - 4; } } } // nothing stands between the camera and the scene
    const wreck = w.vehicles.create(1, 't72', ...scr(-9.5, 13), dir + PI + .7); wreck.crew.length = 0; try { w.vehicles.destroy(wreck, { team: 0, pl: 0, id: 0 }, 'burn'); } catch (e) { console.warn('wreck', e.message); } const car = w.vehicles.create(0, 'leopard2', ...scr(-9.8, -8.6), dir + .2); void car; wreck.burn = 1e9; this.wreck = wreck; w.earth.mark('burnt', wreck.x, wreck.y, 5.5, .7);
    const men = (kind, u, v, roles) => w.squads_.create(0, kind, ...at(u, v), { dir, spread: 1.1, ...(roles ? { roles } : {}) }); const a = men('mg', 0, 1), b = men('rifle', 1.8, 10), c = men('rifle', .8, -12); this.guards = [a, b, c, men('mortar', -10, -2)]; this.patrol = w.squads_.create(0, 'recon', ...scr(-20, -7), { dir, spread: 1.3 }); this.walk = [scr(3, 20), scr(-20, -7)]; this.leg = 0; w.step([{ p: 0, c: 'order', o: 'man', ids: [a.id], id: post.id }, { p: 0, c: 'order', o: 'move', ids: [b.id], x: at(3.4, 13)[0], y: at(3.4, 13)[1], dir }, { p: 0, c: 'order', o: 'move', ids: [c.id], x: at(2.4, -14)[0], y: at(2.4, -14)[1], dir }]); this.pos = at; for (let i = 0; i < 260; i++) w.step([]);
  }
  resize(w, h) { this.gfx.resize(w, h); }
  // The first picture: a shell has struck a second ago. The still that is shown while all this loads (assets/ui/title.webp, tools/ui/title_still.mjs) is this very moment, so the still seems to come alive
  wake(first = FIRST) { this.gfx.U.uTime.value = NOW; this.view.fx.seed = first; this.hit(0); for (let i = 0; i < 22; i++) this.frame(AGE / 22, false); this.frame(0); this.shell = 12 + random() * 8; this.far = 2 + random() * 3; }
  frame(dt, draw = true) {
    const w = this.w, V = this.view, g = this.gfx; if (!w || !V) return; this.t += dt; this.acc += min(dt, .2); while (this.acc >= .05) { this.acc -= .05; V.tick(w.step([])); } this.alpha = this.acc / .05; this.drama(dt); if (this.patrol && !this.patrol.order && !this.patrol.moving && (this.rest = (this.rest || 0) - dt) < 0) { this.rest = 7; const [x, y] = this.walk[this.leg++ % 2]; w.give?.(this.patrol, { t: 'move', x, y }) ?? w.squads_.give(this.patrol, { t: 'move', x, y }); }
    const t = this.t, S = this.S, still = this.settings?.get?.('calm'), a = (still ? NOW : t) * .021, asp = g.w / g.h, wide = S.span * min(1, 16 / 9 / asp), /* a very wide window sees no more to the sides than the still picture does, so both always cover each other */ off = .19 * wide * asp, yaw = S.yaw, y = yaw * PI / 180, dx = sin(a) * 2.6 + sin(a * 2.3) * .8, dz = cos(a * .8) * 2.2, span = wide * (1 + .05 * sin(a * .7)), sh = (this.kick || 0) * .05; this.kick = (this.kick || 0) * Math.exp(-dt * 5); // the outpost stands right of the menu
    const rx = sin(y), rz = -cos(y); g.setView({ x: this.at.x - rx * off + rz * S.ahead + dx + sin(t * 61) * sh, z: this.at.y - rz * off - rx * S.ahead + dz + cos(t * 53) * sh, y: w.map.hAt(this.at.x, this.at.y) + .5, span, yaw, pitch: 35.264 }); V.tilt = 0; /* sharp from edge to edge, like the still */ V.frame(dt); if (draw) g.render(dt);
  }
  // One shell: a burst of earth at the next free place, never twice running at the same one
  hit(i = ((this.turn ?? 0) + 1 + (random() * 3 | 0)) % HITS.length) { this.turn = i; const [r, u, s] = HITS[i], [x, y] = this.scr(r, u), z = this.w.map.hAt(x, y); this.burst({ x, y: z, z: y, scale: s }); this.view.fxl.foliage?.blast?.(x, y, 15, .5); this.cam.shake(.16); }
  // The sun of this scene stands low and is very strong: earth as bright as in a battle would glow in it like fire. So its dust is darker here, light only on the edge, and its picture book begins a little later and runs longer: the thin splashes of the first moment last a fifth of a second, then it is a column that hangs for a while. The haze that comes later is thinner, it would lie flat over the column
  burst(o) { const F = this.view.fx, put = F.p; F.p = q => put.call(F, /^(earth|soft|billow)/.test(q.set || '') ? { ...q, c: DUST, ...(q.set[0] === 'e' ? { from: .092, life: q.life * 1.35 } : q.delay > .4 ? { a: q.a * .4 } : {}) } : q); try { F.emit('expl_mortar', o); } finally { delete F.p; } }
  // a shell now and then, tracers beyond the edge of the picture
  drama(dt) {
    const F = this.view.fx, at = this.pos, m = this.w.map; if ((this.shell -= dt) < 0) { this.shell = 12 + random() * 8; this.hit(); }
    if ((this.far -= dt) < 0) { this.far = .5 + random() * 3.2; for (let i = 0; i < 3 + random() * 4; i++) { const s = (random() - .5) * 26, [a, b] = at(-34, s + 8), [c, d] = at(60, s - 10 + random() * 14); setTimeout(() => { try { F.emit('tracer', { x: c, y: m.hAt(c, d) + 1.4, z: d, target: { x: a, y: m.hAt(a, b) + 2 + random() * 7, z: b }, color: [1, .55, .2] }); } catch { /* scene is gone */ } }, i * 90); } }
  }
  async dispose() { this.gone = true; if (this.loading) await this.loading; else this.clear(); }
  clear() { Object.assign(this.gfx.post.params, this.was, { tilt: 0, tiltAt: .12, fogDark: .42 }); this.view?.dispose(); this.view = null; this.w = null; }
}
