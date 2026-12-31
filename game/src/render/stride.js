// Legs of a man the player leads himself (ui/hand.js, sim/hand_walk.js): he looks and aims where the pointer is and walks wherever the keys say, sideways and backwards too. When he only turns, his feet stay where they are until the turn gets too far for them.
//   led(m, s, a)                   before the state machine (soldiers.js AnimState), a = its state: he holds his weapon up as if he stood still, unless he sprints
//   stride(R, m, o, dir, dt)       after it, o = what push() gets, dir = where he walks: the trunk comes from the state machine, the legs from the clip of a gait, turned to where he walks. The result is a pose of its own in a free row of the animation texture (o.still)
// m = the man's entry in people.js, R = SoldierRenderer. Steps follow the distance covered, so the feet stand still on the ground.
import { B, NB, REST } from '../art/soldiers/rig.js';
const { cos, sin, PI, min, max, abs, floor } = Math, N = NB * 12, wrap = a => a - 2 * PI * Math.round(a / (2 * PI)), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const LEGS = [['thighL', 'shinL', 'footL', 'toeL'], ['thighR', 'shinR', 'footR', 'toeR']].map(L => L.map(n => B[n])), LOWER = new Set([B.pelvis, ...LEGS.flat()]), SIDE = 1.5, HIPS = .55, WAIST = .28, PLANT = .8; // how far the legs turn to the side before he rather walks backwards; share of it for hips and waist; how far he turns before he sets his feet anew
const T = new Float32Array(N), G = new Float32Array(N), U = new Float32Array(N), pt = (M, b, p) => { const k = b * 12; return [0, 4, 8].map(i => M[k + i] * p[0] + M[k + i + 1] * p[1] + M[k + i + 2] * p[2] + M[k + i + 3]); };

// One pose out of the texture (row between two frames) with the weight w, set or added
function take(D, row, out, w, add) { const i = floor(row), u = row - i, a = i * N, b = a + N; for (let k = 0; k < N; k++) { const v = (u > 1e-3 ? D[a + k] * (1 - u) + D[b + k] * u : D[a + k]) * w; out[k] = add ? out[k] + v : v; } }
// Bone b of M, turned by f round the vertical line through (px, pz) and moved by (x, y, z), into T
function lay(M, b, f, px, pz, x, y, z) { const c = cos(f), n = sin(f), k = b * 12; for (let j = 0; j < 4; j++) { const e = j === 3 ? 1 : 0, X = M[k + j] - e * px, Z = M[k + 8 + j] - e * pz; T[k + j] = X * c - Z * n + e * (px + x); T[k + 4 + j] = M[k + 4 + j] + e * y; T[k + 8 + j] = X * n + Z * c + e * (pz + z); } }

export function led(m, s, a) {
  const H = s.hand, ok = H?.k === 'man' && !s.act && !s.state && s.stance < 2 && s.mode < 2 && !a.jam && (!a.action || a.action === 'reload') && !H.stair; if (!ok) { if (m.leg) m.leg.on = 0; return; } const L = m.leg ||= { row: -1, w: 0, u: 0, fy: m.yaw, back: 0, clip: '', old: '', k: 1, on: 0, run: 0, turn: 0, lx: 0, lz: 0, still: { row: -1, at: 0 } }; L.on = 1; L.low = s.stance === 1; L.run = (H.b & 1) > 0 && !(H.b & 6) && m.v > 3; if (L.run) return;
  a.move = 0; a.aim = a.armed !== false; a.pinned = false; m.a.turning = m.a.tv = 0; if (m.v > .3) a.yaw = m.a.yaw = undefined; // the turning steps are made here
}

export function stride(R, m, o, dir, dt) {
  const L = m.leg, C = R.clips, v = m.v, go = L.on && !L.run && v > .3, rel = wrap(dir - m.yaw), D = R.anim.data; L.w = clamp(L.w + (go ? dt * 12 : -dt * 9), 0, 1);
  if (go) {
    L.back = L.back ? abs(rel) > 1.45 ? 1 : 0 : abs(rel) > 1.75 ? 1 : 0; const f = m.yaw + clamp(L.back ? wrap(rel - PI) : rel, -SIDE, SIDE), d = wrap(f - L.fy); L.fy += L.w < .2 ? d : clamp(d, -dt * 14, dt * 14); L.turn = 0;
    const want = L.low ? v < 1.5 ? 'crouch_walk' : v < 2.6 ? 'crouch_jog' : 'crouch_run' : v < 1.75 ? 'walk' : v < 3 ? 'jog' : 'run'; if (want !== L.clip) { L.old = L.clip; L.k = L.old && L.w > .2 ? 0 : 1; L.clip = want; } L.k = min(1, L.k + dt * 6); const c = C[L.clip]; L.u = (L.u + (L.back ? -1 : 1) * v / abs(c.speed || 1) * dt * 30 / c.count + 1) % 1; // share of a double step
  } else { const d = wrap(m.yaw - L.fy), far = L.on && !L.run ? PLANT : 0; if (abs(d) > far) L.turn = 1; if (L.turn || abs(d) > 1.3) { const e = clamp(d, -dt * 9, dt * 9); L.fy += abs(d) > 1.6 ? d - Math.sign(d) * 1.2 : e; if (abs(d) < .06) L.turn = 0; } }
  const f = wrap(L.fy - m.yaw); if (!L.on && L.w <= 0 && abs(f) < .03 || R.free.length < 40 && L.row < 0) { if (L.row >= 0) { R.free.push(L.row); L.row = -1; } L.clip = ''; L.k = 1; L.fy = m.yaw; if (!L.on) m.leg = null; return; } if (L.row < 0) L.row = R.free.pop();
  const [fa, fb, bl] = R.frames(o); take(D, fa, U, bl > 0 ? 1 - bl : 1); if (bl > 0) take(D, fb, U, bl, 1); const w = L.w * L.w * (3 - 2 * L.w); if (w > 0 && L.clip) { const at = n => { const c = C[n]; return R.row(n, ((L.u + (c.ph || 0)) % 1) * c.count); }, two = L.k < 1 && L.old; take(D, at(L.clip), G, w * (two ? L.k : 1)); if (two) take(D, at(L.old), G, w * (1 - L.k), 1); for (const b of LOWER) for (let k = b * 12, e = k + 12; k < e; k++) G[k] += U[k] * (1 - w); } else G.set(U);
  // hips first; the trunk rides on them, its lowest part takes up some of the turn; each leg turns fully to where he walks and stays in its joint
  const P = B.pelvis, pu = pt(U, P, REST[P]), pg = pt(G, P, REST[P]), c = cos(f), n = sin(f), X = pg[0] * c - pg[2] * n, Z = pg[0] * n + pg[2] * c, sp = pt(U, B.spine, REST[B.spine]), c1 = cos(f * HIPS), n1 = sin(f * HIPS); for (let b = 0; b < NB; b++) if (!LOWER.has(b)) lay(U, b, b === B.spine ? f * WAIST : 0, sp[0], sp[2], X - pu[0], pg[1] - pu[1], Z - pu[2]); lay(G, P, f * HIPS, pg[0], pg[2], X - pg[0], 0, Z - pg[2]);
  for (const J of LEGS) { const a = pt(G, J[0], REST[J[0]]), x = a[0] - pg[0], z = a[2] - pg[2]; for (const b of J) lay(G, b, f, 0, 0, x * (c1 - c) - z * (n1 - n), 0, x * (n1 - n) + z * (c1 - c)); }
  D.set(T, L.row * N); if (R.sent) R.tex.addUpdateRange(L.row * N, N); R.tex.needsUpdate = true; L.still.row = L.row; o.still = L.still; o.clipB = null; o.blend = 0;
  const k = min(1, dt * 9), lx = go ? cos(rel) * min(v, 5) * .022 : 0, lz = go ? sin(rel) * min(v, 5) * .016 : 0; L.lx += (lx - L.lx) * k; L.lz += (lz - L.lz) * k; o.lean = [(o.lean?.[0] || 0) + L.lx, (o.lean?.[1] || 0) + L.lz]; // he leans a little into the way he goes
}
