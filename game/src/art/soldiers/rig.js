// Soldier skeleton: joints, rest pose, forward kinematics, inverse kinematics, skin matrices. Pure JavaScript, no DOM.
// Metres, X = forward, Y = up, Z = right (the soldier's right hand is at +Z). In the rest pose (A-pose, arms 50 degrees below horizontal)
// every bone has rotation identity, so a skin matrix is simply [R | joint - R * restJoint].
// `wpn` and `prop` are free bones for things that are carried: models for them are built around their own origin (grip at 0, barrel to +X).

export const BONES = ['pelvis', 'spine', 'chest', 'neck', 'head', 'clavL', 'armL', 'foreL', 'handL', 'clavR', 'armR', 'foreR', 'handR',
  'thighL', 'shinL', 'footL', 'toeL', 'thighR', 'shinR', 'footR', 'toeR', 'wpn', 'prop'];
export const NB = BONES.length;
export const B = Object.fromEntries(BONES.map((n, i) => [n, i]));
const par = { spine: 'pelvis', chest: 'spine', neck: 'chest', head: 'neck', clavL: 'chest', armL: 'clavL', foreL: 'armL', handL: 'foreL', clavR: 'chest', armR: 'clavR', foreR: 'armR', handR: 'foreR',
  thighL: 'pelvis', shinL: 'thighL', footL: 'shinL', toeL: 'footL', thighR: 'pelvis', shinR: 'thighR', footR: 'shinR', toeR: 'footR' };
export const PARENT = BONES.map(n => par[n] === undefined ? -1 : B[par[n]]);

const A = 50 * Math.PI / 180, ca = Math.cos(A), sa = Math.sin(A);
export const ARM = 0.295, FORE = 0.262, HAND = 0.085; // upper arm, forearm, wrist to the middle of a closed fist
const side = (n, x, y, z) => ({ [n + 'L']: [x, y, -z], [n + 'R']: [x, y, z] });
const joints = {
  pelvis: [0, 0.985, 0], spine: [-0.012, 1.095, 0], chest: [-0.022, 1.255, 0], neck: [-0.02, 1.505, 0], head: [0.0, 1.6, 0],
  ...side('clav', -0.005, 1.435, 0.035), ...side('arm', -0.012, 1.45, 0.187), ...side('fore', -0.012, 1.45 - ARM * sa, 0.187 + ARM * ca),
  ...side('hand', -0.012, 1.45 - (ARM + FORE) * sa, 0.187 + (ARM + FORE) * ca),
  ...side('thigh', 0.0, 0.945, 0.094), ...side('shin', 0.012, 0.52, 0.1), ...side('foot', -0.02, 0.098, 0.105), ...side('toe', 0.125, 0.032, 0.115), wpn: [0, 0, 0], prop: [0, 0, 0],
};
export const REST = BONES.map(n => joints[n]);
export const OFF = REST.map((r, i) => PARENT[i] < 0 ? [...r] : r.map((v, k) => v - REST[PARENT[i]][k]));
export const THIGH = len(OFF[B.shinL]), SHIN = len(OFF[B.footL]), LEG = THIGH + SHIN;
export const HIP_Y = REST[B.pelvis][1];
// Rest directions: fingers, thumb side and palm normal of each hand; the fist holds things whose axis runs along the thumb direction.
export const HANDF = { L: [0, -sa, -ca], R: [0, -sa, ca] }, HANDT = { L: [1, 0, 0], R: [1, 0, 0] }, HANDN = { L: [0, -ca, sa], R: [0, -ca, -sa] };
// Centre of the closed fist relative to the wrist, rest pose.
export const FIST = { L: add(mul(HANDF.L, HAND), mul(HANDN.L, 0.03)), R: add(mul(HANDF.R, HAND), mul(HANDN.R, 0.03)) };

// --- vectors and quaternions [x, y, z, w] ------------------------------------------------------------------------------
export function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
export function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
export function mul(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
export function mad(a, b, s) { return [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s]; }
export function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
export function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
export function len(a) { return Math.hypot(a[0], a[1], a[2]); }
export function norm(a) { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
export function lerp(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const ID = [0, 0, 0, 1];
export function qmul(a, b) { return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]; }
export function qinv(q) { return [-q[0], -q[1], -q[2], q[3]]; }
export function qnorm(q) { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; }
export function rot(q, v) { const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; }
export function axis(a, deg) { const h = deg * Math.PI / 360, s = Math.sin(h), n = norm(a); return [n[0] * s, n[1] * s, n[2] * s, Math.cos(h)]; }
// yaw + = turn left, pitch + = bend forward / muzzle down, roll + = tilt to the right. Degrees.
export function euler(yaw = 0, pitch = 0, roll = 0) { return qmul(qmul(axis([0, 1, 0], yaw), axis([0, 0, 1], -pitch)), axis([1, 0, 0], roll)); }
export function toEuler(q) { const f = rot(q, [1, 0, 0]), yaw = Math.atan2(-f[2], f[0]), pitch = -Math.asin(clamp(f[1], -1, 1)), u = rot(qinv(euler(yaw * 57.29578, pitch * 57.29578, 0)), rot(q, [0, 1, 0])); return [yaw * 57.29578, pitch * 57.29578, Math.atan2(u[2], u[1]) * 57.29578]; }
export function slerp(a, b, t) {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1; if (d < 0) { d = -d; s = -1; }
  if (d > 0.9995) return qnorm([a[0] + (b[0] * s - a[0]) * t, a[1] + (b[1] * s - a[1]) * t, a[2] + (b[2] * s - a[2]) * t, a[3] + (b[3] * s - a[3]) * t]);
  const h = Math.acos(d), k = Math.sin(h), p = Math.sin((1 - t) * h) / k, r = Math.sin(t * h) / k * s; return [a[0] * p + b[0] * r, a[1] * p + b[1] * r, a[2] * p + b[2] * r, a[3] * p + b[3] * r];
}
// The same, but it goes on the way round on which it began, W[i] = b as it was seen last: two poses half a turn apart do not change over in the middle of it
export function slerpBy(a, b, t, W, i) {
  const w = W[i]; if (w && a[0] * w[4] + a[1] * w[5] + a[2] * w[6] + a[3] * w[7] < 0) a = [-a[0], -a[1], -a[2], -a[3]]; let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = (w ? b[0] * w[0] + b[1] * w[1] + b[2] * w[2] + b[3] * w[3] : d) < 0 ? -1 : 1; if (d * s < -.9) s = -s; d *= s; W[i] = [b[0] * s, b[1] * s, b[2] * s, b[3] * s, a[0], a[1], a[2], a[3]]; if (d > .9995) return slerp(a, b, t);
  const h = Math.acos(d), k = Math.sin(h), p = Math.sin((1 - t) * h) / k, r = Math.sin(t * h) / k * s; return [a[0] * p + b[0] * r, a[1] * p + b[1] * r, a[2] * p + b[2] * r, a[3] * p + b[3] * r];
}
export function arc(a, b) { a = norm(a); b = norm(b); const d = dot(a, b); if (d < -0.99999) { const p = Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]; return axis(cross(a, p), 180); } const c = cross(a, b); return qnorm([c[0], c[1], c[2], 1 + d]); }
// Rotation that takes the frame (a0, b0) to (a1, b1); a is matched exactly, b as closely as possible.
export function frame(a0, b0, a1, b1) { return qmul(basisQ(a1, b1), qinv(basisQ(a0, b0))); }
function basisQ(a, b) { // columns x = a, y = b made perpendicular, z = x cross y
  const x = norm(a), z = norm(cross(x, b)), y = cross(z, x), t = x[0] + y[1] + z[2]; let q;
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; }
  else if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; q = [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; }
  else if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; q = [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]; }
  else { const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; q = [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s]; }
  return qnorm(q);
}

// --- pose --------------------------------------------------------------------------------------------------------------
// q[b] = global rotation, x[b] = global joint position. wpn/prop carry their own position.
const KIDS = BONES.map((_, i) => { const r = []; for (let j = 0; j < NB; j++) { let k = j; while (k >= 0 && k !== i) k = PARENT[k]; if (k === i) r.push(j); } return r; });
export class Pose {
  constructor() { this.q = BONES.map(() => [0, 0, 0, 1]); this.x = REST.map(r => [...r]); this.sw = 1; this.sp = 1; } // sw, sp: size of weapon and tool, 0 hides them
  clone() { const p = new Pose(); p.q = this.q.map(a => [...a]); p.x = this.x.map(a => [...a]); p.sw = this.sw; p.sp = this.sp; return p; }
  // Recomputes the joint positions below `from` out of the rotations.
  place(from = 0) { for (const b of KIDS[from]) { const p = PARENT[b]; if (p < 0 || b === from) continue; this.x[b] = add(this.x[p], rot(this.q[p], OFF[b])); } return this; }
  // Turns a bone and everything attached to it by the global rotation d.
  turn(b, d) { for (const k of KIDS[b]) this.q[k] = qmul(d, this.q[k]); return this.place(b); }
  set(b, q) { return this.turn(b, qmul(q, qinv(this.q[b]))); }
  point(b, v) { return add(this.x[b], rot(this.q[b], v)); }            // v relative to the joint, rest orientation
  local(b, v) { return rot(qinv(this.q[b]), sub(v, this.x[b])); }
}
// Blends two poses (global rotations, joints recomputed so that limbs keep their length).
export function mix(a, b, t, out = new Pose(), way = null) {
  for (let i = 0; i < NB; i++) { out.q[i] = way ? slerpBy(a.q[i], b.q[i], t, way, i) : slerp(a.q[i], b.q[i], t); if (PARENT[i] < 0) out.x[i] = lerp(a.x[i], b.x[i], t); }
  out.sw = t < .5 ? a.sw : b.sw; out.sp = t < .5 ? a.sp : b.sp; return out.place(0);
}

// --- inverse kinematics --------------------------------------------------------------------------------------------------
const armD = { L: norm(OFF[B.foreL]), R: norm(OFF[B.foreR]) }, foreD = { L: norm(OFF[B.handL]), R: norm(OFF[B.handR]) };
const armH = { L: norm(cross(armD.L, [1, 0, 0])), R: norm(cross(armD.R, [1, 0, 0])) }, legH = [0, 0, -1]; // hinge axes in rest pose
const thighD = { L: norm(OFF[B.shinL]), R: norm(OFF[B.shinR]) }, shinD = { L: norm(OFF[B.footL]), R: norm(OFF[B.footR]) };
// Two-bone IK. up/lo/end = bone indices, pole = direction the middle joint should point to (global). Returns the reach error in metres.
function twoBone(P, up, lo, end, d0, e0, h0, target, pole) {
  const S = P.x[up], a = len(OFF[lo]), b = len(OFF[end]), D = sub(target, S), dist = len(D), full = a + b;
  let d = dist; const s0 = full * 0.965; if (d > s0) d = s0 + (full * 0.9985 - s0) * (1 - Math.exp(-(d - s0) / (full * 0.9985 - s0))); // eases into full stretch, so knees never snap
  d = clamp(d, Math.abs(a - b) + 0.02, full * 0.9985);
  const u = dist > 1e-6 ? mul(D, 1 / dist) : [0, -1, 0]; let p = mad(pole, u, -dot(pole, u)); if (len(p) < 1e-4) p = mad([1, 0, 0.01], u, -u[0]); p = norm(p);
  const c = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), s = Math.sqrt(1 - c * c), E = add(S, add(mul(u, a * c), mul(p, a * s))), W = mad(S, u, d);
  const dU = norm(sub(E, S)), dL = norm(sub(W, E)), h = norm(cross(p, u)); // flexion axis, same sense as in the rest pose
  P.q[up] = frame(d0, h0, dU, h); P.q[lo] = frame(e0, h0, dL, h); P.x[lo] = E; P.x[end] = W; return dist - d;
}
// Arm: wrist to `target`, hand rotation `hq` (global). pole = elbow direction. shrug lets the collarbone help on far or high targets.
export function armIK(P, s, target, hq, pole, shrug = 1) {
  const c = B['clav' + s], u = B['arm' + s], f = B['fore' + s], h = B['hand' + s];
  P.q[c] = [...P.q[B.chest]]; P.place(c);
  if (shrug > 0) {
    const S = P.x[u], v = sub(target, S), d = len(v), k = smooth(0.62, 1.12, d / (ARM + FORE)), up = rot(P.q[B.chest], [0, 1, 0]), hi = clamp(dot(v, up) / 0.5, -0.3, 1);
    const want = add(S, add(mul(norm(v), 0.05 * k * shrug), mul(up, 0.05 * hi * shrug))); P.q[c] = qmul(arc(sub(S, P.x[c]), sub(want, P.x[c])), P.q[c]); P.place(c);
  }
  const e = twoBone(P, u, f, h, armD[s], foreD[s], armH[s], target, pole); if (hq) P.q[h] = [...hq]; else P.q[h] = [...P.q[f]]; return e;
}
// Puts the closed fist at point `at` with the held axis along `thumb` and fingers towards `fingers` (global directions).
export function fistIK(P, s, at, thumb, fingers, pole, shrug = 1) { const q = frame(HANDT[s], HANDF[s], thumb, fingers); return armIK(P, s, sub(at, rot(q, FIST[s])), q, pole, shrug); }
// Leg: ankle to `target`, foot rotation fq, knee towards pole. toe = extra toe bend in degrees (positive bends the toes up).
export function legIK(P, s, target, fq, pole, toe = 0) {
  const t = B['thigh' + s], k = B['shin' + s], f = B['foot' + s], b = B['toe' + s], e = twoBone(P, t, k, f, thighD[s], shinD[s], legH, target, pole);
  P.q[f] = [...fq]; P.q[b] = qmul(fq, axis([0, 0, 1], toe)); P.place(f); return e;
}
export const ANKLE = { L: sub(REST[B.footL], REST[B.toeL]), R: sub(REST[B.footR], REST[B.toeR]) }; // ankle relative to the ball of the foot
export const SOLE = [[-0.085, -0.098, 0], [0.145, -0.098, 0], [0.225, -0.09, 0]];                    // heel, ball, toe tip relative to the ankle (rest)
// Lowest sole point of a foot (metres above y = 0).
export function soleLow(P, s) { const f = B['foot' + s], t = B['toe' + s]; return Math.min(P.point(f, SOLE[0])[1], P.point(f, SOLE[1])[1], P.point(t, [0.08, -0.024, 0])[1]); }

// Foot of a man who lies: the muscles let go, so it hangs down from the ankle and falls over to the outside until it touches the ground (gy = its height). w = how much of that, 0..1.
export function limpFoot(P, s, gy = 0, w = 1) {
  const sh = B['shin' + s], f = B['foot' + s], t = P.x[f], d = norm(sub(t, P.x[sh])), a = rot(P.q[sh], [1, 0, 0]), fw = norm(mad(a, d, -dot(a, d))), side = cross(d, fw), z = rot(P.q[sh], [0, 0, s === 'L' ? -1 : 1]), out = mul(side, dot(side, z) < 0 ? -1 : 1); let best = null, low = 1e9, dip = 0;
  for (const fi of [.45, .75, 1.05]) for (let k = -2; k <= 7; k++) {
    const th = k * .19, h = add(mul(fw, Math.cos(th)), mul(out, Math.sin(th))), toe = add(mul(h, Math.cos(fi)), mul(d, Math.sin(fi))), up = add(mul(d, -Math.cos(fi)), mul(h, Math.sin(fi))), q = frame([1, 0, 0], [0, 1, 0], toe, up); let y = 1e9; for (const p of SOLE) y = Math.min(y, rot(q, p)[1]); const tip = rot(q, SOLE[2])[1], in_ = Math.max(0, gy + .012 - t[1] - y), c = in_ * 9 + Math.max(0, tip) * 2.2 + .16 * Math.abs(th - .5) + .2 * Math.abs(fi - .75); if (c < low) { low = c; best = q; dip = in_; }
  }
  if (dip > 0 && w > 0) { const k = P.x[sh], pole = sub(k, lerp(P.x[B['thigh' + s]], t, .5)); legIK(P, s, [t[0], t[1] + dip * w, t[2]], P.q[f], pole, 0); }
  P.q[f] = w < 1 ? slerp(P.q[f], best, w) : best; P.q[B['toe' + s]] = [...P.q[f]]; P.place(f);
}

// --- falling body -------------------------------------------------------------------------------------------------------
// A man who is thrown or drops lifeless: 15 points of the body and 2 of the weapon, held together by distances (Verlet), with limits that stand for the joints.
//   new Ragdoll(pose, { v, spin, ground, flail, seed, gun }): v speed [x, y, z] in m/s, spin [x, y, z] in rad/s, ground (x, z) -> height (steps higher than 0.4 m act as walls),
//   flail seconds in which arms and legs still beat about, gun speed the weapon flies off with (null = gone). step(dt) moves on, pose(P) writes a Pose; still = came to rest.
const BELLY = [.16, 1.0, 0], BREAST = [.165, 1.36, 0], SKULL = [.03, 1.69, 0], PB = [B.thighL, B.thighR, -1, B.armL, B.armR, -1, -1, B.foreL, B.handL, B.foreR, B.handR, B.shinL, B.footL, B.shinR, B.footR], PT = PB.map((b, i) => b < 0 ? { 2: BELLY, 5: BREAST, 6: SKULL }[i] : REST[b]), NP = 15;
const PRAD = [.105, .105, .1, .095, .095, .1, .1, .05, .04, .05, .04, .062, .08, .062, .08], PINV = [.6, .6, .7, .6, .6, .7, 1, 1.6, 2.4, 1.6, 2.4, 1.1, 1.8, 1.1, 1.8];
const LINKS = (() => { // point, point, shortest, longest distance (as a share of the distance in the rest pose for real links, in metres for limits)
  const L = [], k = (i, j, a = 1, b = a) => { const d = len(sub(PT[i], PT[j])); L.push([i, j, d * a, d * b, 1]); }, m = (i, j, a, b = 9) => L.push([i, j, a, b, .6]);
  k(0, 1); k(0, 2); k(1, 2); k(3, 4); k(3, 5); k(4, 5); k(0, 3, .9, 1.01); k(1, 4, .9, 1.01); k(0, 4, .9, 1.01); k(1, 3, .9, 1.01); k(6, 3, .97, 1.03); k(6, 4, .97, 1.03); k(3, 7); k(7, 8); k(4, 9); k(9, 10); k(0, 11); k(11, 12); k(1, 13); k(13, 14);
  m(2, 5, .22, .43); m(2, 3, .43, .56); m(2, 4, .43, .56); m(5, 0, .37, .5); m(5, 1, .37, .5); m(6, 5, .28, .42); m(3, 8, .2); m(4, 10, .2); m(8, 2, .17); m(10, 2, .17); m(8, 5, .15); m(10, 5, .15); m(8, 6, .16); m(10, 6, .16); m(7, 5, .19, .52); m(9, 5, .19, .52); m(7, 4, .34); m(9, 3, .34); m(8, 10, .1);
  m(0, 12, .36); m(1, 14, .36); m(11, 13, .15, .7); m(12, 14, .14); m(11, 2, .26, .57); m(13, 2, .26, .57); m(11, 5, .36); m(13, 5, .36); m(12, 2, .34); m(14, 2, .34); m(11, 14, .13); m(13, 12, .13); m(6, 11, .32); m(6, 13, .32); m(12, 5, .4); m(14, 5, .4); return L;
})(), NL = LINKS.length, LI = Uint8Array.from(LINKS.flatMap(l => [l[0] * 3, l[1] * 3])), LD = Float64Array.from(LINKS.flatMap(l => [l[2], l[3], l[4] / (PINV[l[0]] + PINV[l[1]]) * PINV[l[0]], l[4] / (PINV[l[0]] + PINV[l[1]]) * PINV[l[1]]]));
const HING = [[0, 11, 12, 2, 0, 1, 1], [1, 13, 14, 2, 0, 1, 1], [3, 7, 8, 5, 3, 4, -1], [4, 9, 10, 5, 3, 4, -1]].map(h => h.map((v, i) => i < 6 ? v * 3 : v)); // knees bend forward, elbows backward: top, joint, end, front point, two points it stands on, sign
export class Ragdoll {
  constructor(P, { v = [0, 0, 0], spin = [0, 0, 0], ground = null, flail = .5, seed = 1, gun = [0, 0, 0] } = {}) {
    let s = (seed * 2654435761) >>> 0 || 7; const rnd = this.rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; for (let i = 0; i < 5; i++) rnd();
    this.x = new Float64Array(NP * 3); this.o = new Float64Array(NP * 3); this.ground = ground; this.flail = flail; this.t = 0; this.quiet = 0; this.still = false; this.lie = 0; const H = 1 / 120;
    for (let i = 0; i < NP; i++) this.x.set(i === 2 ? P.point(B.pelvis, sub(BELLY, REST[B.pelvis])) : i === 5 ? P.point(B.chest, sub(BREAST, REST[B.chest])) : i === 6 ? P.point(B.head, sub(SKULL, REST[B.head])) : P.x[PB[i]], i * 3);
    const c = this.centre(); for (let i = 0; i < NP; i++) { const u = add(v, cross(spin, sub(this.at(i), c))), j = i > 6 ? 1.2 : .3; for (let k = 0; k < 3; k++) this.o[i * 3 + k] = this.x[i * 3 + k] - (u[k] + (rnd() - .5) * j) * H; }
    this.beat = Float64Array.from({ length: 24 }, (_, i) => i % 3 < 2 ? rnd() * 6.28 : 9 + rnd() * 7); this.g = null;
    if (gun) { const a = [...P.x[B.wpn]], b = add(a, rot(P.q[B.wpn], [.5, 0, 0])), u = mad(gun, v, .55), g = [rnd() * 5 - 2.5, rnd() * 4 - 1, rnd() * 5 - 2.5]; this.g = { x: Float64Array.of(...a, ...b), o: Float64Array.of(...mad(a, u, -H), ...mad(b, add(u, g), -H)), u: rot(P.q[B.wpn], [0, 1, 0]), k: 0 }; }
  }
  at(i, a = this.x) { return [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]]; }
  mid(i, j) { const x = this.x; i *= 3; j *= 3; return [(x[i] + x[j]) / 2, (x[i + 1] + x[j + 1]) / 2, (x[i + 2] + x[j + 2]) / 2]; }
  centre() { return lerp(this.mid(0, 1), this.mid(3, 4), .5); }
  hit(x, o, i, r, mu) { // ground, or the side of something high
    const g = this.ground ? this.ground(x[i], x[i + 2]) : 0; if (x[i + 1] >= g + r) return false;
    if (this.ground && g - x[i + 1] > .4 && g > this.ground(o[i], o[i + 2]) + .3) { const vx = x[i] - o[i], vz = x[i + 2] - o[i + 2]; x[i] = o[i]; x[i + 2] = o[i + 2]; o[i] = x[i] + vx * .2; o[i + 2] = x[i + 2] + vz * .2; return false; }
    const vy = x[i + 1] - o[i + 1]; x[i + 1] = g + r; o[i + 1] = x[i + 1] + (vy < 0 ? vy : 0) * .12; o[i] = x[i] - (x[i] - o[i]) * mu; o[i + 2] = x[i + 2] - (x[i + 2] - o[i + 2]) * mu; return true;
  }
  fly(x, o, n, G, k) { for (let i = 0; i < n; i++) { const v = (x[i] - o[i]) * k; o[i] = x[i]; x[i] += v; if (i % 3 === 1) x[i] -= G; } }
  sub(h) {
    const x = this.x, o = this.o, G = 9.81 * h * h, tone = clamp(1 - this.t / (this.flail || 1e-3), 0, 1); this.fly(x, o, NP * 3, G, .9985);
    if (tone > 0) for (let k = 0; k < 8; k++) { const i = (7 + k) * 3, a = 34 * tone * h * h, w = this.t * this.beat[k * 3 + 2], p = this.beat[k * 3], q = this.beat[k * 3 + 1]; x[i] += a * Math.sin(w + p); x[i + 1] += a * Math.cos(w * 1.1 + q); x[i + 2] += a * Math.sin(w * .9 + q + 1); }
    for (let it = 0; it < 6; it++) {
      for (let l = 0, m = 0, n = 0; l < NL; l++, m += 2, n += 4) {
        const i = LI[m], j = LI[m + 1], dx = x[j] - x[i], dy = x[j + 1] - x[i + 1], dz = x[j + 2] - x[i + 2], d2 = dx * dx + dy * dy + dz * dz, lo = LD[n], hi = LD[n + 1]; let w; if (d2 < lo * lo) w = lo; else if (d2 > hi * hi) w = hi; else continue;
        const d = Math.sqrt(d2) || 1e-6, e = (d - w) / d, a = e * LD[n + 2], b = e * LD[n + 3]; x[i] += dx * a; x[i + 1] += dy * a; x[i + 2] += dz * a; x[j] -= dx * b; x[j + 1] -= dy * b; x[j + 2] -= dz * b;
      }
      for (const [a, m, b, f, p, q, g] of HING) {
        let fx = x[f] - (x[p] + x[q]) / 2, fy = x[f + 1] - (x[p + 1] + x[q + 1]) / 2, fz = x[f + 2] - (x[p + 2] + x[q + 2]) / 2; const lx = x[b] - x[a], ly = x[b + 1] - x[a + 1], lz = x[b + 2] - x[a + 2], ll = lx * lx + ly * ly + lz * lz || 1e-6, k = (fx * lx + fy * ly + fz * lz) / ll; fx -= lx * k; fy -= ly * k; fz -= lz * k; const fl = Math.sqrt(fx * fx + fy * fy + fz * fz); if (fl < .02) continue; fx /= fl; fy /= fl; fz /= fl;
        const u = ((x[m] - (x[a] + x[b]) / 2) * fx + (x[m + 1] - (x[a + 1] + x[b + 1]) / 2) * fy + (x[m + 2] - (x[a + 2] + x[b + 2]) / 2) * fz) * g - (g > 0 ? .012 : .004); if (u >= 0) continue; const s1 = -u * .5 * g, s2 = -s1 * .7; x[m] += fx * s1; x[m + 1] += fy * s1; x[m + 2] += fz * s1; x[b] += fx * s2; x[b + 1] += fy * s2; x[b + 2] += fz * s2;
      }
      for (let i = 0; i < NP; i++) this.hit(x, o, i * 3, PRAD[i], it ? 1 : i > 6 ? .72 : .8);
    }
    let fast = 0; for (let i = 0; i < NP * 3; i++) { const v = Math.abs(x[i] - o[i]); if (v > fast) fast = v; }
    if (this.g) { const g = this.g, X = g.x; this.fly(X, g.o, 6, G, .999); for (let it = 0; it < 3; it++) { const dx = X[3] - X[0], dy = X[4] - X[1], dz = X[5] - X[2], l = Math.hypot(dx, dy, dz) || 1e-6, e = (l - .5) / l / 2; X[0] += dx * e; X[1] += dy * e; X[2] += dz * e; X[3] -= dx * e; X[4] -= dy * e; X[5] -= dz * e; for (let i = 0; i < 2; i++) if (this.hit(X, g.o, i * 3, i ? .035 : .05, it ? 1 : .8)) g.k = Math.min(1, g.k + .012); } }
    this.t += h; this.quiet = fast < .3 * h ? this.quiet + h : 0; if (this.quiet > .3 || this.t > 9) this.still = true;
  }
  step(dt) { if (this.still) return true; const n = Math.max(1, Math.round(dt * 120)); for (let i = 0; i < n && !this.still; i++) this.sub(1 / 120); return this.still; }
  pose(P = new Pose()) {
    const X = i => this.at(i), mh = this.mid(0, 1), ms = this.mid(3, 4), qp = frame([0, 0, 1], sub(BELLY, lerp(PT[0], PT[1], .5)), sub(X(1), X(0)), sub(X(2), mh)), qc = frame([0, 0, 1], sub(BREAST, lerp(PT[3], PT[4], .5)), sub(X(4), X(3)), sub(X(5), ms)), rh = sub(SKULL, lerp(PT[3], PT[4], .5));
    P.q[B.pelvis] = qp; P.q[B.chest] = qc; P.q[B.spine] = slerp(qp, qc, .5); const qh = qmul(arc(rot(qc, rh), sub(X(6), ms)), qc); P.q[B.neck] = slerp(qc, qh, .5); P.q[B.head] = qh; P.q[B.clavL] = [...qc]; P.q[B.clavR] = [...qc];
    P.x[0] = sub(mh, rot(qp, sub(lerp(PT[0], PT[1], .5), REST[0]))); P.place(0); P.x[0] = mad(P.x[0], sub(ms, lerp(P.x[B.armL], P.x[B.armR], .5)), .5); P.place(0);
    const G = q => this.ground ? this.ground(q[0], q[2]) : 0; let up = 0; for (const [b, t, o] of [[B.pelvis, .105], [B.chest, .11], [B.head, .09, [0, .12, 0]]]) { const q = o ? P.point(b, o) : P.x[b]; up = Math.max(up, t + G(q) - q[1]); } if (up > 0) { P.x[0] = add(P.x[0], [0, up, 0]); P.place(0); } // back and chest rest on the ground, arms and legs stay where they are
    const end = (b, e, u, r) => { const q = add(P.x[b], sub(X(e), X(u))); q[1] = Math.max(q[1] - up, G(q) + r); return q; };
    for (const [s, u, m, e] of [['L', 3, 7, 8], ['R', 4, 9, 10]]) armIK(P, s, end(B['arm' + s], e, u, .042), null, sub(X(m), this.mid(u, e)), 0);
    const fw = rot(qp, [1, 0, 0]);
    for (const [s, u, m, e] of [['L', 0, 11, 12], ['R', 1, 13, 14]]) { // feet hang relaxed
      const t = end(B['thigh' + s], e, u, .08), d = norm(sub(X(e), X(m))), kn = sub(X(m), this.mid(u, e)), f0 = add(mul(fw, .6), mul(norm(kn), .4)), f = norm(mad(f0, d, -dot(f0, d))), toe = norm(add(mul(f, .74), mul(d, .67)));
      legIK(P, s, t, frame([1, 0, 0], [0, 1, 0], toe, norm(mad(mul(d, -1), toe, dot(d, toe)))), kn, 0); const gy = G(t), w = 1 - smooth(.12, .4, t[1] - gy); if (w > 0) limpFoot(P, s, gy, w);
    }
    if (this.g) { const g = this.g, a = [g.x[0], g.x[1], g.x[2]], d = norm(sub([g.x[3], g.x[4], g.x[5]], a)), side = norm(cross(d, [0, 1, 0])), k = smooth(0, 1, g.k), sg = dot(g.u, side) < 0 ? -1 : 1; P.x[B.wpn] = a; P.q[B.wpn] = frame([1, 0, 0], [0, 1, 0], d, norm(add(mul(g.u, 1 - k), mul(add(mul(side, sg), [0, .12, 0]), k + .001)))); P.sw = 1; } else P.sw = 0;
    P.sp = 0; P.x[B.prop] = [0, -.5, 0]; return P;
  }
}

// --- output ------------------------------------------------------------------------------------------------------------
// Writes 12 numbers per bone (rows of a 3x4 matrix) at out[o...].
export function skin(P, out, o) {
  for (let b = 0; b < NB; b++, o += 12) {
    const [x, y, z, w] = P.q[b], r = REST[b], p = P.x[b], x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
    const k = b === B.wpn ? P.sw : b === B.prop ? P.sp : 1, a = (1 - yy - zz) * k, b1 = (xy - wz) * k, c = (xz + wy) * k, d = (xy + wz) * k, e = (1 - xx - zz) * k, f = (yz - wx) * k, g = (xz - wy) * k, h = (yz + wx) * k, i = (1 - xx - yy) * k;
    out[o] = a; out[o + 1] = b1; out[o + 2] = c; out[o + 3] = p[0] - (a * r[0] + b1 * r[1] + c * r[2]);
    out[o + 4] = d; out[o + 5] = e; out[o + 6] = f; out[o + 7] = p[1] - (d * r[0] + e * r[1] + f * r[2]);
    out[o + 8] = g; out[o + 9] = h; out[o + 10] = i; out[o + 11] = p[2] - (g * r[0] + h * r[1] + i * r[2]);
  }
}
