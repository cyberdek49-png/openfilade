// Draws the bases and defences: building sites that grow, finished buildings with their moving parts, ruins, lines of wire, walls and sandbags, mines, guns behind sandbags.
//   const L = new StructureLayer(gfx, bank, { map, theme }); every frame: L.begin(dt); for (const s of w.str) L.draw(s, { show, hl }); L.end();
//   L.point(s, [x, y, z]) -> world position of a place given in the model's axes; L.def(s) -> what the model tells about itself (lights, smoke, flag, crates, beds)
import { Batch, lodOf, mat, mul, pose, put } from './bank.js';
import { M, TEAM } from '../art/mats.js';
const { PI, sin, cos, min, atan2, hypot, floor } = Math, HALF = PI / 2, clamp = (x, a, b) => x < a ? a : x > b ? b : x, smooth = x => (x = clamp(x, 0, 1), x * x * (3 - 2 * x)), hash = (a, b) => { const s = sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - floor(s); };
const LODS = [0, .06, .14, .3, -.42], SIDE = { west: 0, east: 1, rebel: 2 };
// How the simulation's kinds are drawn. [kind of job, model, options]. line: pieces of a stroke, their model runs along X
const ART = {
  hq: ['str', 'hq'], fob: ['str', 'fob'], barracks: ['str', 'barracks'], factory: ['str', 'factory'], research: ['str', 'research'], helipad: ['str', 'helipad'], medic: ['str', 'medic'], silo: ['str', 'silo'], tunnel: ['str', 'tunnel'],
  outpost: ['def', 'outpost', { sink: 1 }], mgnest: ['def', 'mgnest', { v: 3 }], tower: ['def', 'tower', { v: 2 }], dump: ['def', 'supply_dump', { v: 2 }], bunker: ['def', 'bunker_log', { v: 2 }], pillbox: ['def', 'bunker_concrete'], aagun: ['str', 'aagun', { alt: ['veh', 'gun_cram'] }],
  sandbags: ['def', 'sandbag_wall', { line: 1, v: 4 }], twall: ['def', 'twall', { line: 1, v: 3 }], wire: ['def', 'wire_triple', { line: 1, v: 3, flat: 1 }], hedgehogs: ['def', 'tanktrap_row', { line: 1, v: 3 }], camonet: ['def', 'camonet_vehicle', { v: 3, fit: [7.2, 7.2] }], mines: ['def', 'mine', { v: 2 }], ied: ['def', 'ied', { v: 2 }],
};
const UNDER = new Set(['tile', 'charge', 'aidpost', 'tbarracks']), STAGES = 7, LOOSE = new Set(['wire', 'mines', 'camonet', 'ied', 'tunnel', 'hedgehogs', 'twall', 'sandbags', 'dline']); // LOOSE: grass and corn go on growing between them

export class StructureLayer {
  constructor(gfx, bank, { map, theme = 'autumn', terrain = null } = {}) { this.g = gfx; this.bank = bank; this.map = map; this.theme = theme; this.terrain = terrain; this.models = new Map(); this.vis = new Map(); this.time = 0; this.frame = 0; this.R = mat(); this.L = mat(); this.W = []; this.p = [0, 0, 0, 0]; this.q = [0, 0, 0, 0]; this.t = [1, 1, 1, 1]; }
  model(kind, id, args, urgency = 3) {
    const key = kind + id + JSON.stringify(args); let m = this.models.get(key); if (m) { m.t = this.time; return m; } m = { key, ok: false, bad: false, parts: [], def: {}, t: this.time, job: { kind, id, args, lods: LODS } }; this.models.set(key, m); const near = kind !== 'def' || !/mine|wire|tanktrap/.test(id);
    // the outline of far defences comes from the artists' own simple version
    m.p = this.bank.load(m.job, urgency).then(r => { m.def = r.def; const S = r.parts.map(p => p.name), done = new Set(), add = i => { if (done.has(i)) return; const p = r.parts[i], up = p.parent ? S.indexOf(p.parent) : -1; if (up >= 0) add(up); done.add(i); m.parts.push({ ...p, lods: null, up: up >= 0 ? m.parts.findIndex(q => q.name === p.parent) : -1, b: new Batch(this.g, p.lods, near ? 4 : 32, { cut: p.cut, dirt: 0, shadow: !p.ground }) }); }; r.parts.forEach((_, i) => add(i)); m.ok = true; return m; }).catch(e => { m.bad = true; if (!/no model|no table/.test(e.message)) console.warn('structure', id, e.message); return m; }); return m;
  }
  preload(list) { return Promise.all(list.map(([k, side]) => { const A = ART[k]; if (!A) return null; const o = A[2] || {}, n = o.v || 1; return Promise.all(Array.from({ length: n }, (_, i) => this.model(A[0], A[1], this.args(A, side, i), 4).p)); })); }
  args(A, side, v) { return A[0] === 'def' ? { seed: v + 1, theme: this.theme, side } : { side, seed: v + 1, theme: this.theme }; }
  of(kind, side) { const A = ART[kind]; if (!A) return null; const m = this.model(A[0], A[1], this.args(A, side, 0), 8); return m.bad && A[2]?.alt ? this.model(...A[2].alt, {}) : m; }
  begin(dt) { this.time += dt; this.dt = min(dt, .1); this.frame++; const lod = lodOf(this.g.U.uPxM.value); for (const m of this.models.values()) if (m.ok) for (const p of m.parts) p.b.begin(lod); const v = this.g.view, a = this.g.w / this.g.h; this.reach = .5 * hypot(v.span * a, v.span * 1.74) + 26; if (this.g.fpv) this.reach = 480; }
  end() { for (const m of this.models.values()) if (m.ok) for (const p of m.parts) p.b.end(); if (this.frame % 240 === 0) for (const [id, V] of this.vis) if (this.frame - V.f > 900) this.vis.delete(id); if (this.frame % 240 === 0) this.tidy(); }
  // A building site has a model of its own for each of its seven stages, about 4 MB each: what nobody has looked at for 20 seconds goes. Kept for ever, those of all kinds and sides were more than everything else together
  tidy() { for (const [k, m] of this.models) if (m.job.kind === 'site' && m.ok && this.time - m.t > 20) { m.ok = false; for (const p of m.parts) p.b.dispose(); m.parts.length = 0; this.models.delete(k); this.bank.drop(m.job); } }
  inView(x, z, r = 0) { const v = this.g.view, R = this.reach + r; return (x - v.x) ** 2 + (z - v.z) ** 2 < R * R; }

  // s = structure of the simulation. show: visible for this player (0 hides it), hl: lit up 0..1
  draw(s, how = {}) {
    const { hl = 0, tick = 0, alpha = 1 } = how, show = !('show' in how) || how.show; /* undefined means no: it once showed every base of the enemy */ if (!show || UNDER.has(s.kind) || !this.inView(s.x, s.y, s.hx + s.hy)) return; const A = ART[s.kind]; if (!A) return; const o = A[2] || {}; let V = this.vis.get(s.id); if (!V) { V = { m: null, f: 0, st: -2, open: 0, spin: hash(s.id, 1) * 6, aim: {} }; this.vis.set(s.id, V); } V.f = this.frame; V.s = s; V.k = alpha; V.tick = tick;
    const n = o.v || 1, v = s.seed % n, base = this.args(A, s.side, v); let m = null; const begun = s.began || s.built > 0; if (!begun || s.razed) return; if (!V.mown) { V.mown = 1; if (!LOOSE.has(s.kind)) this.clearing?.(s); } // only a plan: ghosts.js draws it. A plan given up and a building taken down in good order leave clear ground, no ruin
    if (s.gone) { if (o.line || s.kind === 'mines') return this.gone(s, V, A, o, base); m = this.model('ruin', A[1], base); if (m.bad) return this.gone(s, V, A, o, base); }
    else if (s.built < 1 && !o.line && A[0] !== 'def') { const st = clamp(floor(s.built * STAGES), 0, STAGES - 1); m = this.model('site', A[1], { ...base, progress: (st + .6) / STAGES }, 5); if (m.bad) m = this.model(A[0], A[1], base); }
    else { m = this.model(A[0], A[1], base, 4); if (m.bad && o.alt) m = this.model(o.alt[0], o.alt[1], {}); }
    if (!m.ok) m = V.m?.ok ? V.m : null; if (!m) return; V.m = m; const p = this.p, q = this.q, t = this.t, tc = TEAM[SIDE[s.side] ?? 4]; p[0] = s.side === 'east' ? M.camo_east : s.side === 'rebel' ? M.camo_rebel : this.theme === 'desert' ? M.camo_desert : M.camo_west; p[1] = s.gone ? .55 : s.burning ? .16 : 0; p[2] = p[3] = 0; q[0] = q[1] = q[2] = 0; q[3] = hl; t[0] = tc[0]; t[1] = tc[1]; t[2] = tc[2]; t[3] = 1;
    if (s.kind === 'mines') { for (const [x, y, on] of s.m || []) if (on !== 0) { pose(this.R, x, this.map.hAt(x, y) + .01, y, hash(x, y) * 6.28); this.put(m, V, s); } return; }
    // stands on the ground, tilts with it when it is a piece of a line
    const yaw = o.line ? -(s.dir + HALF) : -s.dir; let h = this.map.hAt(s.x, s.y), pit = 0, roll = 0; if (o.line) { const c = cos(s.dir + HALF), d = sin(s.dir + HALF), a = this.map.hAt(s.x + c * 1.8, s.y + d * 1.8), b = this.map.hAt(s.x - c * 1.8, s.y - d * 1.8); pit = atan2(a - b, 3.6); h = (a + b) / 2; } else if (s.z !== undefined) h = s.z;
    let up = 1; if (s.built < 1 && !s.gone && (o.line || A[0] === 'def')) { up = smooth(s.built * 1.15); h -= (1 - up) * (o.flat ? .9 : s.kind === 'tower' ? 8.4 : 2.4); } // defences rise out of the ground while the men work
    if (s.kind === 'wire' && s.hp < s.max * .5 && !s.gone) h -= .25; pose(this.R, s.x, h, s.y, yaw, pit, roll); this.put(m, V, s);
  }
  gone(s, V, A, o, base) { const id = { wire: 'wire_crushed', sandbags: 'sandbag_ruin', twall: 'twall_ruin' }[s.kind]; if (!id) return; const m = this.model('def', id, base); if (!m.ok) return; const p = this.p, q = this.q; p[1] = s.kind === 'wire' ? .1 : .3; p[2] = p[3] = 0; q[0] = q[1] = q[2] = q[3] = 0;
    const yaw = -(s.dir + HALF), c = cos(s.dir + HALF), d = sin(s.dir + HALF), a = this.map.hAt(s.x + c * 1.8, s.y + d * 1.8), b = this.map.hAt(s.x - c * 1.8, s.y - d * 1.8); pose(this.R, s.x, (a + b) / 2, s.y, yaw, atan2(a - b, 3.6), 0); this.put(m, V, s); void A; void o; }
  put(m, V, s) {
    const W = this.W, dt = this.dt, mv = m.def.moves || {}; let off = this._off ||= []; off.length = 0; V.W = this.R.slice ? (V.W ? (V.W.set(this.R), V.W) : this.R.slice()) : this.R;
    for (let i = 0; i < m.parts.length; i++) {
      const P = m.parts[i]; if (P.ground && this.terrain) { off[i] = 1; continue; } let yaw = P.yaw, pit = 0, roll = 0, [x, y, z] = P.at, hide = P.up >= 0 && off[P.up]; const n = P.name, w = W[i] ||= mat(), k = mv[n];
      if (k?.spin && s.built >= 1 && !s.gone) { V.spin += dt * k.spin * PI / 180 * (n === 'dish' && s.kind === 'research' ? .6 : 1); yaw += V.spin; }
      if (k?.slide || k?.up) { const want = s.open || s.armed && s.fired ? 1 : n === 'door' && (s.q?.length && s.q[0].t < 1.6 || s.out > 0) ? 1 : 0; V.open = clamp(V.open + (want ? 1 : -1) * dt * .55, 0, 1); const a = smooth(V.open), d = k.slide || k.up; x += d[0] * a; y += d[1] * a; z += d[2] * a; }
      if (/turret$/.test(n) && s.gun) yaw += -(s.gun.pa + (s.gun.a - s.gun.pa) * V.k) + s.dir - 0; else if (/(^|\.)gun$/.test(n) && s.gun) pit = s.gun.pe + (s.gun.e - s.gun.pe) * V.k; else if (/barrels$/.test(n) && s.gun) roll = V.roll = (V.roll || 0) + (s.gun.rec > 0 ? dt * 42 : 0);
      if (/^gun[12]?$/.test(n) && !s.gun) { const j = n === 'gun2' ? 1 : 0, g = s.posts?.filter(p => p.gun)[j]; if (g) { const by = g.by >= 0 && this.man?.(g.by), a = by ? by.aim : s.dir + (g.dir - s.dir), A = V.aim[n] ??= a; V.aim[n] = A + clamp(((a - A + PI * 3) % (PI * 2)) - PI, -dt * 4, dt * 4); yaw = -(V.aim[n] - s.dir); pit = by?.tgt ? (by.pitch || 0) : -.03; } }
      if (n === 'cloth') hide = true; if (n === 'missile') { hide = !s.armed && !(s.arm > .98); if (s.fired) hide = true; }
      pose(this.L, x, y, z, yaw, pit, roll); mul(w, P.up < 0 ? this.R : W[P.up], this.L); off[i] = hide; if (!hide) P.b.add(w, this.p, this.q, this.t);
    }
  }
  def(s) { return this.vis.get(s.id)?.m?.def || null; }
  point(s, at, out = {}) { const V = this.vis.get(s.id); return V?.W ? put(V.W, at, out) : null; }
  // The heavy gun on the post of this man as it was drawn last: its pivot, the angle it points to, how far it is raised. null = there is none
  heavy(s, man, out = {}) { const V = this.vis.get(s?.id), D = V?.m?.def, M = D?.mounts; if (!V?.W || !M || !s.posts) return null; const j = s.posts.filter(p => p.gun).findIndex(p => p.by === man.id); if (j < 0) return null; const n = j ? 'gun2' : M.gun1 ? 'gun1' : 'gun', at = M[n]; if (!at) return null; put(V.W, at, out); out.a = V.aim[n] ?? man.aim; out.e = man.tgt ? man.pitch || 0 : -.03; return out; }
  // Mouth of its barrel
  mouth(s, man, out = {}) { const q = this.heavy(s, man, out); if (!q) return null; const L = man.side === 'west' ? 1.2 : man.side === 'east' ? 1.32 : 1.25, c = cos(q.e), l = L * c - .13 * sin(q.e); q.x += cos(q.a) * l; q.z += sin(q.a) * l; q.y += L * sin(q.e) + .13 * c; return q; }
  dispose() { for (const m of this.models.values()) for (const p of m.parts) p.b.dispose(); this.models.clear(); this.vis.clear(); }
}
