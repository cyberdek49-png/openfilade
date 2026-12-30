// Western vehicles: Leopard 2A7V, M2A3 Bradley, M1126 Stryker, MaxxPro MRAP, Flakpanzer Gepard. Metres, X = forward, Y = up, Z = right.
import { Model, M, PAINT, v3 } from '../kit.js';
import {
  TINT, paint, at, both, boxOn, hexOn, convex, panel, decal, disc, studs, seam, bar, handle, barrel, dome, rod, turn, tracks, tyre, roadWheel, spareLinks, periscope, hatch, hatchBox, grille, fanGrille, pane,
  headlight, lamp, tailLamps, antenna, smokeLauncher, machineGun, remoteStation, jerrycan, tarpRoll, bag, crate, stowPile, basket, towCable, toolRack, tool, bottle, eraField, shackle, plate, mudflap, mirrorArm, rungs, teamPanel, stencil, fineCamo,
} from './parts.js';

// Rectangular plate or shallow box on the right wall: centre x, bottom y, back z0, length l, height h, thickness t.
function slate(m, x, y, z0, l, h, t, bevel = 0.016) { const a = l / 2; return panel(m, [[x - a, y], [x + a, y], [x + a, y + h], [x - a, y + h]], z0, z0 + t, { bevel }); }
// Round lamp looking to +X: ring and domed lens, r = lens radius.
function eye(m, x, y, z, r, tint = TINT.lens, seg = 12) { m.save(); m.move(x, y, z); m.mat(M.metal_paint, '#4d4e45'); barrel(m, [[-0.02, r * 1.18], [0.035, r * 1.18], [0.035, r]], { seg, hard: true }); m.mat(M.plastic, tint); barrel(m, [[0.036, r], [0.05, r * 0.5], [0.054, r * 0.02]], { seg }); return m.restore(); }
// German cross painted on a surface: dark arms with a light border, s = size.
function cross(m, s) { m.mat(M.plastic, '#a3a093'); decal(m, 0, 0.004, 0, s, s * 0.42); decal(m, 0, 0.004, 0, s * 0.42, s); m.mat(M.metal_paint, '#2b2b28'); decal(m, 0, 0.008, 0, s * 0.94, s * 0.26); decal(m, 0, 0.008, 0, s * 0.26, s * 0.94); }

// ---------------------------------------------------------------------------------------------------------------------
// Leopard 2A7V. Hull 7.72 x 3.76 m, turret roof 2.6 m, gun forward 10.97 m, 7 road wheels of 0.70 m, track 635 mm, sprocket at the rear, gun 120 mm L/55.
function leopard2() {
  const hull = new Model(), turret = new Model(), gun = new Model(), DY = 1.61, H = 0.92, TX = 0.05, TY = 1.67;

  // --- hull ---
  tracks(hull, { z: 1.43, w: 0.635, t: 0.07, r: 0.35, wheels: [2.42, 1.6, 0.78, -0.04, -0.86, -1.68, -2.5], front: { x: 3.18, y: 0.7, r: 0.3 }, rear: { x: -3.22, y: 0.76, r: 0.31, drive: true }, sag: 0.03, inner: false, wheel: { seg: 16, bolts: 5 } });
  paint(hull, 0.9); hull.extrude([[3.8, 1.22], [3.86, 1.1], [3.36, 0.62], [2.95, 0.5], [-3.2, 0.5], [-3.55, 0.66], [-3.72, 1.22]], -1.1, 1.1, { bevel: 0.03 });
  paint(hull, 1); hull.extrude([[3.7, 1.16], [3.83, 1.25], [1.95, DY], [-2.0, DY], [-2.12, DY + 0.05], [-3.74, DY + 0.03], [-3.86, DY - 0.04], [-3.7, 1.16]], -1.76, 1.76, { bevel: 0.035 });
  // add-on armour over the bow
  paint(hull, 1.05); hull.extrude([[2.72, 1.5], [2.74, 1.545], [3.56, 1.385], [3.9, 1.24], [3.98, 1.08], [3.66, 0.8], [3.58, 0.84], [3.8, 1.12], [3.72, 1.22], [3.5, 1.29]], -1.14, 1.14, { bevel: 0.022 });
  hull.mat(M.metal_bare, TINT.steel); studs(hull, [3.945, 1.14, -1.0], [3.945, 1.14, 1.0], 9, v3.norm([1, 0.5, 0]));
  for (const z of [-0.38, 0.38]) seam(hull, [2.76, 1.541, z], [3.55, 1.387, z], v3.norm([0.19, 1, 0]));
  at(hull, [3.05, 1.485, -0.76], m => spareLinks(m, 4, { pitch: 0.185, w: 0.6 }), { rz: -11 });
  both(hull, m => {
    // skirts: three heavy modules in front (two halves each), then lighter plates
    for (let i = 0; i < 3; i++) {
      const x = 3.2 - i * 0.74; paint(m, 1.1 - i * 0.03); if (i) slate(m, x, 0.7, 1.71, 0.715, 0.72, 0.2, 0.03); else m.extrude([[x - 0.36, 0.7], [x + 0.2, 0.7], [x + 0.4, 0.86], [x + 0.4, 1.24], [x + 0.26, 1.4], [x - 0.36, 1.42]], 1.71, 1.91, { bevel: 0.03 });
      seam(m, [x - 0.33, 1.03, 1.911], [x + (i ? 0.33 : 0.37), 1.03, 1.911], [0, 0, 1], 0.035, 0.45); m.mat(M.metal_bare, TINT.steel); studs(m, [x - 0.26, 1.32, 1.91], [x + 0.2, 1.32, 1.91], 3, [0, 0, 1], 0.028); studs(m, [x - 0.26, 0.95, 1.91], [x + 0.2, 0.95, 1.91], 2, [0, 0, 1], 0.028);
    }
    for (let i = 0; i < 6; i++) { const x = 0.98 - i * 0.75, thin = i > 1; paint(m, 0.9 + (i * 5 % 3) * 0.05); slate(m, x, thin ? 0.76 : 0.74, 1.775, 0.725, thin ? 0.64 : 0.66, thin ? 0.055 : 0.09); if (thin) { m.mat(M.metal_bare, TINT.steel); studs(m, [x - 0.22, 1.33, 1.83], [x + 0.22, 1.33, 1.83], 2, [0, 0, 1], 0.026); } }
    paint(m, 0.88); m.box(-0.42, 1.395, 1.79, 6.66, 0.045, 0.13, { bevel: 0.012, skip: ['left', 'bottom'] });
    // fenders: front flap, lamps, cables, shackles, gear along the hull side
    mudflap(m, 3.74, 1.2, 1.43, 0.6, 0.42, { lean: 0.1 }); headlight(m, 3.4, 1.335, 1.36, { r: 0.075 });
    mudflap(m, -3.76, 1.12, 1.43, 0.6, 0.4, { lean: -0.05 });
    towCable(m, [[-3.76, 0.95, 0.78], [-3.88, 1.08, 1.0], [-3.935, 1.3, 1.24], [-3.945, 1.5, 1.38], [-3.88, 1.645, 1.46], [-3.72, DY + 0.075, 1.52], [-3.4, DY + 0.075, 1.575], [-2.6, DY + 0.07, 1.6], [-1.6, DY + 0.03, 1.6], [-0.75, DY + 0.03, 1.58]], { r: 0.026, clamps: [6, 7, 8] });
    shackle(m, 3.62, 0.9, 0.72, { rz: -120, s: 1.3 }); shackle(m, -3.66, 0.86, 0.72, { rz: 105, s: 1.3 });
    at(m, [m.flipZ ? 0.35 : 1.0, 1.52, 1.765], q => tool(q, q.flipZ ? 'sledge' : 'shovel', { l: 1.1 }), { rx: 90 });
    if (m.flipZ) { paint(m, 0.86); slate(m, 1.75, 1.47, 1.76, 1.3, 0.1, 0.08); } else { m.mat(M.metal_paint, '#5b5d49'); slate(m, -0.35, 1.45, 1.76, 0.62, 0.13, 0.11); }
  });
  // driver's hatch, front right
  hatch(hull, 2.28, 1.535, 0.66, 0.29, { h: 0.06, hinge: 90 }); for (const [x, z, a] of [[2.68, 0.66, 0], [2.6, 0.94, -35], [2.6, 0.38, 35]]) periscope(hull, x, 1.47, z, a);
  // turret ring and engine deck
  paint(hull, 0.8); turn(hull, TX, 0, [[1.1, DY - 0.01], [1.08, TY + 0.03]], { seg: 24 });
  const ED = DY + 0.048;
  both(hull, m => { fanGrille(m, -3.14, ED - 0.01, 0.64, 0.46, { h: 0.06, rings: 4, spokes: 6, seg: 20 }); grille(m, -2.95, ED - 0.008, 1.3, 1.3, 0.3, { n: 9, h: 0.045, k: 0.98 }); });
  hatchBox(hull, -2.42, ED, 0, 0.5, 1.9, { h: 0.035, hinge: null, k: 1.02, bolts: 5 }); hatchBox(hull, -3.72 + 0.12, ED - 0.01, 0, 0.16, 0.5, { h: 0.05, hinge: null, grab: false });
  // rear plate: exhaust louvres, lights, boxes
  both(hull, m => { at(m, [-3.8, 1.36, 1.0], q => grille(q, 0, 0, 0, 0.42, 1.05, { n: 5, h: 0.07, k: 0.92 }), { rz: 69 }); lamp(m, -3.76, 1.28, 1.63, 0.2, 0.1); });
  at(hull, [-3.8, 1.36, 0], q => { paint(q, 0.94); boxOn(q, 0, 0, 0, 0.36, 0.14, 0.66, { bevel: 0.02 }); q.move(0, 0.141, 0); cross(q, 0.24); }, { rz: 69 });
  at(hull, [-3.64, 0.92, 0], q => { paint(q, 0.86); boxOn(q, 0, 0, 0, 0.26, 0.2, 0.34, { bevel: 0.02 }); q.mat(M.metal_bare, TINT.steel); barrel(q.move(0, 0.2, 0).rotZ(90), [[0, 0.07], [0.12, 0.06]], { seg: 8 }); }, { rz: 90 });
  plate(hull, 3.9, 0.98, 0, 0.52, 0.12, { ry: 90, rx: 60 }); plate(hull, -3.772, 1.0, -1.43, 0.5, 0.11, { ry: -90, rx: 83 });
  hatchBox(hull, 1.62, DY, -0.95, 0.5, 0.62, { h: 0.03, hinge: 'z-' }); seam(hull, [1.93, DY, -1.7], [1.93, DY, 1.7]); seam(hull, [-1.99, DY, -1.7], [-1.99, DY, 1.7]);

  // --- turret (origin on the ring) ---
  const A = [2.3, 0.44, 0.45], B = [1.12, 0.44, 1.47], U1 = [1.2, H, 0.45], U2 = [0.274, H, 1.25], U3 = [0.341, 0.78, 1.47], R = [-0.6, H, 1.25], S = [-0.6, 0.78, 1.47], L1 = [1.45, 0.07, 0.45], L2 = [0.27, 0.07, 1.47], Q = [-0.6, 0.07, 1.47], P = [-0.6, 0.07, 1.2];
  paint(turret, 0.98); turret.slab([[1.22, -0.46], [1.22, 0.46], [0.27, 1.27], [-0.6, 1.27], [-2.05, 1.2], [-2.3, 1.06], [-2.3, -1.06], [-2.05, -1.2], [-0.6, -1.27], [0.27, -1.27]], 0.02, H, { bevel: 0.03 });
  both(turret, m => {
    // arrow-shaped add-on armour: upper face, lower face, side, top strip, rear end, cheek beside the gun
    paint(m, 1.05); m.poly([A, B, U1, U2, U3, S, R, L1, L2, Q, P], [[2, 3, 4, 1, 0], [0, 1, 8, 7], [1, 4, 5, 9, 8], [4, 3, 6, 5], [10, 9, 5, 6], [0, 7, 2]], { bevel: 0.022 });
    const nu = v3.norm(v3.cross(v3.sub(A, B), v3.sub(U2, B))), up = t => [v3.lerp(A, B, t), v3.lerp(U1, U2, t)];
    { const [a, b] = up(0.47); seam(m, v3.lerp(a, b, 0.02), v3.lerp(a, b, 0.98), nu); m.mat(M.metal_bare, TINT.steel); for (const t of [0.08, 0.4, 0.54, 0.9]) { const [c, d] = up(t); studs(m, v3.lerp(c, d, 0.9), v3.lerp(c, d, 0.9), 1, nu, 0.03); studs(m, v3.lerp(c, d, 0.12), v3.lerp(c, d, 0.12), 1, nu, 0.03); } }
    seam(m, [-0.15, 0.09, 1.472], [-0.15, 0.77, 1.472], [0, 0, 1]); m.mat(M.metal_bare, TINT.steel); for (const y of [0.16, 0.7]) studs(m, [-0.5, y, 1.47], [0.3, y, 1.47], 3, [0, 0, 1], 0.028);
    // stowage boxes on the bustle and smoke dischargers
    paint(m, 0.96); m.hex8([[-2.0, 0.14, 1.12], [-1.32, 0.14, 1.12], [-1.32, 0.14, 1.42], [-2.0, 0.14, 1.36], [-2.0, 0.74, 1.12], [-1.32, 0.74, 1.12], [-1.32, 0.74, 1.4], [-2.0, 0.74, 1.34]], { bevel: 0.022 }); m.mat(M.metal_paint, '#5d5c52'); at(m, [-1.66, 0.62, 1.4], q => handle(q, 0, 0, 0, 0.2, 0.04), { rx: 90 }); at(m, [-1.66, 0.38, 1.397], q => cross(q, 0.26), { rx: 90, ry: -5 });
    smokeLauncher(m, -0.96, 0.38, 1.27, { n: 4, rows: 2, ry: -52, elev: 28, fan: 34, len: 0.24, gap: 0.11 });
    antenna(m, -2.12, H, 0.98, 2.3);
  });
  // gunner's sight with armoured doors, right front
  paint(turret, 1.02); turret.hexa(0.2, 0.98, 0.2, 0.86, H - 0.1, H + 0.25, 0.74, 0.58, 0.54, { bevel: 0.025, skip: ['bottom'] }); turret.mat(M.glass, [1.2, 1.25, 1.3]); turret.face([[0.946, H + 0.05, 0.96], [0.946, H + 0.05, 0.7], [0.892, H + 0.2, 0.7], [0.892, H + 0.2, 0.96]]); paint(turret, 0.9); boxOn(turret, 0.62, H + 0.25, 0.86, 0.4, 0.035, 0.26, { bevel: 0.01 });
  // commander (right) and loader (left)
  hatch(turret, -0.24, H, 0.64, 0.29, { h: 0.1, hinge: 180, scopes: 6, scopeArc: 260, seg: 18 }); hatch(turret, -0.3, H, -0.62, 0.29, { h: 0.08, hinge: 150, scopes: 1, seg: 18 });
  // panoramic sight PERI behind the commander
  paint(turret, 0.98); turn(turret, -0.9, 0.36, [[0.2, H], [0.19, H + 0.1], [0.115, H + 0.12], [0.115, H + 0.2]], { seg: 10, hard: true }); hexOn(turret, -1.04, -0.75, -1.02, -0.79, H + 0.18, H + 0.5, 0.36, 0.27, 0.25, { bevel: 0.03 }); turret.mat(M.glass, [1.3, 1.35, 1.4]); turret.face([[-0.752, H + 0.26, 0.45], [-0.752, H + 0.26, 0.27], [-0.772, H + 0.42, 0.27], [-0.772, H + 0.42, 0.45]]);
  remoteStation(turret, -1.0, H, -0.52, { type: 'm2', yaw: 0, elev: 5 });
  // roof plates over the ammunition, vent, wind sensor
  for (const z of [-0.78, 0]) hatchBox(turret, -1.82, H, z, 0.7, 0.7, { h: 0.035, hinge: null, grab: false, bolts: 3 }); hatchBox(turret, -1.75, H, 0.76, 0.5, 0.5, { h: 0.06, hinge: 'x+' });
  paint(turret, 0.94); dome(turret, 0.18, -0.12, [[0.19, H], [0.185, H + 0.035], [0.15, H + 0.055], [0, H + 0.066]], { seg: 14 }); turret.mat(M.metal_bare, TINT.steel); for (let i = 0; i < 6; i++) { const g = i * Math.PI / 3, c = [0.18 + Math.cos(g) * 0.16, H + 0.05, -0.12 + Math.sin(g) * 0.16]; studs(turret, c, c, 1, [0, 1, 0], 0.013); } paint(turret, 0.94); seam(turret, [0.62, H, -1.0], [0.62, H, 0.42]); seam(turret, [-1.36, H, -1.2], [-1.36, H, 1.2]); turret.mat(M.metal_paint, '#54554a'); bar(turret, [-2.2, H, 0.2], [-2.2, H + 0.55, 0.2], 0.018); turret.box(-2.2, H + 0.52, 0.2, 0.05, 0.12, 0.05, { bevel: 0 });
  // side-colour panels on roof, engine deck and both turret sides, tactical number
  teamPanel(turret, -1.82, H + 0.036, 0, { l: 0.4, w: 0.64 }); teamPanel(hull, -3.1, ED, 0, { l: 0.6, w: 0.28 }); both(turret, m => teamPanel(m, -0.375, 0.42, 1.471, { l: 0.42, w: 0.27, rx: 90 }));
  at(turret, [0.07, 0.42, 1.471], m => stencil(m, '213', 0.22), { rx: 90 }); at(turret, [0.07, 0.42, -1.471], m => stencil(m, '213', 0.22), { ry: 180, rx: 90 });
  // bustle rack with stowage
  basket(turret, -2.6, 0.2, 0, 0.56, 2.0, 0.46, { rails: 3, posts: 3 }); at(turret, [-2.59, 0.23, 0], m => stowPile(m, 0, 0, 0, 1.94, 0.5, 0.42, 5), { ry: 90 });
  // --- gun (origin on the trunnion) ---
  paint(gun, 1.02); gun.hexa(-0.3, 0.78, -0.3, 0.66, -0.27, 0.27, 0, 0.8, 0.7, { bevel: 0.035 });
  barrel(gun, [[0.6, 0.2], [0.8, 0.19], [0.98, 0.125], [1.1, 0.108], [1.95, 0.104], [2.0, 0.15], [2.75, 0.148], [2.85, 0.095], [5.5, 0.08]], { seg: 12 }); paint(gun, 0.7); for (const x of [1.45, 3.7, 4.6]) rod(gun, [x, 0, 0], [x + 0.05, 0, 0], 0.112 - (x > 3 ? 0.012 : 0), 0.112 - (x > 3 ? 0.012 : 0), { seg: 10, caps: false });
  paint(gun, 0.9); boxOn(gun, 0.25, 0.262, 0, 0.5, 0.03, 0.5, { bevel: 0.01 }); gun.mat(M.metal_bare, TINT.hole).shade(0.4); disc(gun, [0.765, 0.0, -0.26], [1, 0.1, 0], 0.045, 8); disc(gun, [0.755, 0.08, 0.27], [1, 0.1, 0], 0.05, 8); gun.shade(1); gun.mat(M.metal_bare, TINT.steel); barrel(gun, [[5.48, 0.092], [5.75, 0.092]], { seg: 12, bore: 0.06 }); paint(gun, 0.9); boxOn(gun, 5.6, 0.085, 0, 0.13, 0.045, 0.05, { bevel: 0.008 });
  return {
    parts: { hull, turret, gun }, mounts: { turret: [TX, TY, 0], gun: [1.3, 0.42, 0] }, parents: { gun: 'turret' },
    muzzles: { main: { part: 'gun', at: [5.76, 0, 0] }, coax: { part: 'gun', at: [0.8, 0.02, -0.26] }, roof: { part: 'turret', at: [0.21, H + 0.52, -0.52] } },
    exhaust: [[-3.9, 1.35, 1.0], [-3.9, 1.35, -1.0]], smokes: [[-0.86, 0.5, 1.4, -52], [-0.86, 0.5, -1.4, 52]].map(q => ({ part: 'turret', at: q.slice(0, 3), yaw: q[3] })), seats: [], crewed: [{ part: 'turret', at: [-0.24, H - 0.1, 0.64] }], dims: { l: 7.72, w: 3.76, h: 2.64, clear: 0.5 },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// M2A3 Bradley with reactive armour tiles. Hull 6.5 m, 3.28 m wide (3.6 with tiles), turret roof 2.57 m, sights 3.0 m, 6 road wheels of 0.61 m, sprocket in front, 25 mm M242, twin TOW box raised on the left.
function bradley() {
  const hull = new Model(), turret = new Model(), gun = new Model(), RY = 1.95, SL = 23.4, TX = 0.02, TZ = 0.12, H = 0.6;
  const tn = Math.tan(SL * Math.PI / 180), gy = x => 1.05 + (3.12 - x) * tn; // height of the glacis at x

  // --- hull ---
  tracks(hull, { z: 1.2, w: 0.533, t: 0.06, r: 0.305, wheels: [1.98, 1.2, 0.42, -0.36, -1.14, -1.92], front: { x: 2.68, y: 0.7, r: 0.27, drive: true }, rear: { x: -2.68, y: 0.6, r: 0.25 }, sag: 0.03, teeth: 10, inner: false, wheel: { seg: 16, bolts: 5, dish: 0.06 } });
  paint(hull, 0.88); hull.extrude([[3.12, 1.05], [3.05, 0.88], [2.55, 0.5], [2.2, 0.44], [-2.7, 0.44], [-3.08, 0.62], [-3.12, 1.1]], -0.92, 0.92, { bevel: 0.03 });
  paint(hull, 1); hull.extrude([[-3.14, 1.06], [-3.16, 1.6], [1.85, gy(1.85)], [3.12, 1.05], [2.98, 1.0]], -1.6, 1.6, { bevel: 0.03 });
  const xt = 3.12 - (RY - 1.05) / tn; hull.hexa(-3.16, 1.85, -3.14, xt, 1.585, RY, 0, 3.18, 2.62, { bevel: 0.035, skip: ['bottom'] });
  // thick front plate (former trim vane) with bolts, engine grille right, driver left
  at(hull, [2.62, gy(2.62), 0], m => { paint(m, 1.06); boxOn(m, 0, 0, 0, 0.86, 0.07, 2.5, { bevel: 0.02 }); seam(m, [0, 0.07, -1.2], [0, 0.07, 1.2]); m.mat(M.metal_bare, TINT.steel); for (const x of [-0.36, 0.36]) studs(m, [x, 0.07, -1.15], [x, 0.07, 1.15], 9); paint(m, 0.9); for (const z of [-0.7, 0.7]) boxOn(m, -0.46, 0, z, 0.12, 0.11, 0.16, { bevel: 0.01 }); }, { rz: -SL });
  at(hull, [1.6, gy(1.6), 0.62], m => grille(m, 0, 0, 0, 0.95, 1.15, { n: 8, h: 0.06, k: 0.96 }), { rz: -SL });
  hatchBox(hull, 0.62, RY, 0.95, 0.62, 0.6, { h: 0.04, hinge: 'x-', bolts: 3 });
  at(hull, [1.42, gy(1.42) - 0.02, -0.72], m => { paint(m, 0.96); turn(m, 0, 0, [[0.46, -0.08], [0.43, 0.09], [0.38, 0.1]], { seg: 12, hard: true }); hatch(m, 0, 0.07, 0, 0.3, { h: 0.07, hinge: 90, seg: 18 }); }, { rz: -10 });
  for (const [x, z, a] of [[1.88, -0.72, 0], [1.79, -0.42, -28], [1.79, -1.02, 28], [1.42, -1.19, 90]]) periscope(hull, x, Math.min(RY, gy(x)) - 0.02, z, a, { h: 0.13 });
  grille(hull, 0.98, RY, 1.12, 0.34, 0.3, { n: 4, h: 0.09, k: 0.8 });
  both(hull, m => {
    // skirts and two rows of reactive tiles
    paint(m, 0.96); panel(m, [[1.9, 0.62], [2.45, 0.7], [2.72, 0.92], [2.74, 1.12], [1.9, 1.12]], 1.5, 1.63); slate(m, -0.5, 0.6, 1.5, 4.78, 0.54, 0.125); slate(m, -2.94, 0.72, 1.5, 0.1, 0.42, 0.12);
    eraField(m, -0.47, 1.345, 1.6, 8, 1, { sx: 0.555, sz: 0.44, h: 0.14, gap: 0.025, bevel: 0.022, rx: 90, seed: m.flipZ ? 5 : 8 });
    eraField(m, -0.5, 0.87, 1.625, 7, 1, { sx: 0.6, sz: 0.4, h: 0.12, gap: 0.03, bevel: 0.022, rx: 90, seed: m.flipZ ? 7 : 4, k: 0.98 });
    m.mat(M.metal_bare, TINT.steel); for (let i = 0; i < 8; i++) { const x = -2.5 + i * 0.58; studs(m, [x - 0.2, 1.5, 1.74], [x + 0.2, 1.5, 1.74], 2, [0, 0, 1], 0.022); }
    paint(m, 0.9); slate(m, -0.62, 1.572, 1.575, 4.9, 0.035, 0.16, 0.01);
    // lights, tow eyes, flaps
    headlight(m, 2.86, gy(2.86) - 0.02, 1.36, { r: 0.08 }); shackle(m, 3.0, 0.86, 0.6, { rz: -105, s: 1.3 }); shackle(m, -3.14, 0.75, 0.72, { rz: 90, s: 1.2 }); mudflap(m, 3.05, 1.02, 1.2, 0.5, 0.3, { lean: 0.08 }); mudflap(m, -3.12, 1.05, 1.22, 0.5, 0.45, { lean: -0.04 });
    // rear boxes beside the ramp, lamps
    paint(m, 1.0); m.box(-3.29, 1.05, 1.27, 0.3, 0.72, 0.58, { bevel: 0.025, skip: ['front'] }); at(m, [-3.44, 1.41, 1.27], q => { seam(q, [0.16, 0, -0.27], [0.16, 0, 0.27]); paint(q, 0.92); boxOn(q, -0.1, 0, 0, 0.32, 0.03, 0.46, { bevel: 0.012 }); q.mat(M.metal_paint, '#5d5c52'); handle(q, -0.02, 0.03, 0, 0.2, 0.04, { along: 'z' }); }, { rz: 90 }); tailLamps(m, -3.44, 1.69, 1.33, { ry: -90, rx: 90 });
  });
  // ramp with door, steps, tow pintle
  at(hull, [-3.14, 1.2, 0], m => {
    paint(m, 1.04); boxOn(m, 0, 0, 0, 1.3, 0.12, 1.86, { bevel: 0.03 }); paint(m, 0.98); boxOn(m, 0.08, 0.12, -0.38, 0.98, 0.035, 0.74, { bevel: 0.015 }); m.mat(M.metal_paint, '#5d5c52'); handle(m, 0.05, 0.15, -0.12, 0.2, 0.05); for (const x of [-0.3, 0.05, 0.4]) handle(m, x, 0.12, 0.42, 0.4, 0.07, { along: 'z', r: 0.016 }); paint(m, 0.95); boxOn(m, 0, 0.12, 0.8, 1.16, 0.05, 0.08, { bevel: 0.012 });
    paint(m, 0.88); for (const z of [-0.8, 0.8]) boxOn(m, -0.62, 0, z, 0.14, 0.17, 0.16, { bevel: 0.01 }); m.mat(M.glass); decal(m, 0.42, 0.16, -0.38, 0.12, 0.22);
  }, { rz: 90 });
  plate(hull, -3.45, 0.98, -1.27, 0.42, 0.11, { ry: -90, rx: 90 });
  // roof: cargo hatch, stowage, cables, tools
  hatchBox(hull, -2.33, RY, 0.05, 1.2, 1.35, { h: 0.055, hinge: 'x-', bolts: 4 }); periscope(hull, -1.6, RY, 0.05, 180); for (const z of [-0.95, 1.05]) periscope(hull, -1.75, RY, z, z > 0 ? -90 : 90);
  bag(hull, -1.98, RY, 1.02, 0.46, 0.3, 0.36, TINT.canvas[0], { ry: 4 }); bag(hull, -2.44, RY, 1.03, 0.4, 0.34, 0.36, TINT.canvas[3], { ry: -5 }); crate(hull, -2.86, RY, 1.02, 0.42, 0.2, 0.3, { ry: 3 }); tarpRoll(hull, -2.86, RY + 0.19, 1.02, 0.38, 0.085, { tint: TINT.canvas[4] }); tarpRoll(hull, -2.3, RY, -1.02, 1.35, 0.13, { along: 'x', tint: TINT.canvas[2] }); tarpRoll(hull, -2.72, RY + 0.055, 0.02, 1.0, 0.11, { tint: TINT.canvas[0], straps: 3 });
  both(hull, m => { towCable(m, m.flipZ ? [[1.2, 1.66, 1.6], [0.2, 1.7, 1.56], [-1.2, 1.7, 1.56], [-1.5, 1.66, 1.6]] : [[1.35, 1.645, 1.61], [0.9, 1.68, 1.58], [0.0, 1.68, 1.58], [-0.6, 1.645, 1.61]], { r: 0.022 }); });
  at(hull, [-1.35, 1.8, 1.44], m => toolRack(m, 0, 0, 0, { items: ['shovel', 'axe'], l: 1.05, gap: 0.16 }), { rx: 53 });
  tarpRoll(hull, 2.02, gy(2.02), -0.55, 0.95, 0.1, { tint: TINT.canvas[1] });
  at(hull, [0.35, RY, -1.02], m => spareLinks(m, 3, { pitch: 0.16, w: 0.5 }));

  // --- turret ---
  paint(turret, 0.85); turn(turret, 0, 0, [[0.86, -0.03], [0.84, 0.05]], { seg: 20 });
  paint(turret, 1); turret.poly([[1.0, 0.04, -0.62], [1.0, 0.04, 0.62], [0.5, 0.04, 1.08], [-0.85, 0.04, 1.08], [-1.12, 0.04, 0.8], [-1.12, 0.04, -0.8], [-0.85, 0.04, -1.08], [0.5, 0.04, -1.08], [0.74, H, -0.5], [0.74, H, 0.5], [0.36, H, 0.86], [-0.8, H, 0.88], [-1.04, H, 0.66], [-1.04, H, -0.66], [-0.8, H, -0.88], [0.36, H, -0.86]],
    [[15, 14, 13, 12, 11, 10, 9, 8], [0, 8, 9, 1], [1, 9, 10, 2], [2, 10, 11, 3], [3, 11, 12, 4], [4, 12, 13, 5], [5, 13, 14, 6], [6, 14, 15, 7], [7, 15, 8, 0]], { bevel: 0.03 });
  // add-on armour on the turret front and right side
  both(turret, m => { const a = [1.0, 0.1, 0.36], b = [0.55, 0.1, 1.09], c = [0.42, H - 0.04, 0.87], d = [0.8, H - 0.04, 0.33], n = v3.norm(v3.cross(v3.sub(b, a), v3.sub(d, a))), q = n[0] < 0 ? v3.mul(n, -1) : n, o = p => v3.mad(p, q, 0.09); paint(m, 1.05); m.hex8([a, b, o(b), o(a), d, c, o(c), o(d)], { bevel: 0.018 }); });
  paint(turret, 1.03); for (let i = 0; i < 2; i++) turret.hexa(-0.72 + i * 0.6, -0.16 + i * 0.6, -0.72 + i * 0.6, -0.17 + i * 0.6, 0.1, 0.52, 1.1, 0.12, 0.12, { bevel: 0.018, tz0: -0.15 });
  both(turret, m => { smokeLauncher(m, 0.62, 0.2, 1.06, { n: 2, rows: 2, ry: -38, elev: 32, fan: 14, len: 0.22, gap: 0.12 }); });
  // gunner's sight box (left of the gun), hatches, commander's viewer (right rear)
  paint(turret, 1.04); hexOn(turret, 0.05, 0.62, 0.05, 0.56, H, H + 0.4, -0.34, 0.6, 0.56, { bevel: 0.03 }); turret.mat(M.glass, [1.25, 1.3, 1.35]); turret.face([[0.622, H + 0.08, -0.1], [0.622, H + 0.08, -0.38], [0.577, H + 0.33, -0.38], [0.577, H + 0.33, -0.1]]); paint(turret, 0.92); turret.hexa(0.56, 0.7, 0.54, 0.78, H + 0.36, H + 0.4, -0.34, 0.58, 0.58, { bevel: 0.008 }); boxOn(turret, 0.3, H + 0.4, -0.45, 0.34, 0.03, 0.26, { bevel: 0.01 });
  hatch(turret, -0.32, H, 0.42, 0.28, { h: 0.12, hinge: 200, scopes: 6, scopeArc: 290, seg: 18 }); hatch(turret, -0.42, H, -0.4, 0.28, { h: 0.08, hinge: 180, scopes: 2, scopeArc: 110, seg: 18 });
  paint(turret, 0.96); turn(turret, -0.78, 0.62, [[0.19, H], [0.18, H + 0.16], [0.13, H + 0.18], [0.13, H + 0.24]], { seg: 10, hard: true }); hexOn(turret, -0.95, -0.6, -0.93, -0.63, H + 0.22, H + 0.56, 0.62, 0.34, 0.31, { bevel: 0.035 }); turret.mat(M.glass, [1.3, 1.35, 1.4]); turret.face([[-0.602, H + 0.3, 0.73], [-0.602, H + 0.3, 0.52], [-0.626, H + 0.48, 0.52], [-0.626, H + 0.48, 0.73]]);
  antenna(turret, -0.95, H, -0.62, 2.2); antenna(turret, -0.98, H, 0.3, 2.2);
  // TOW launcher raised beside the roof: box, two tube ends, arm
  at(turret, [-0.1, 0, -1.3], m => {
    paint(m, 0.88); m.hexa(-0.24, 0.24, -0.2, 0.2, 0.14, 0.5, 0.18, 0.18, 0.18, { bevel: 0.02 }); boxOn(m, 0, 0.42, 0, 0.6, 0.06, 0.5, { bevel: 0.015 });
    paint(m, 1.05); m.box(0, 0.47, 0, 1.56, 0.42, 0.76, { bevel: 0.035 }); paint(m, 0.94); for (const x of [-0.52, 0.52]) m.box(x, 0.46, 0, 0.07, 0.44, 0.78, { bevel: 0.01 });
    for (const z of [-0.19, 0.19]) { paint(m, 0.9); rod(m, [0.76, 0.68, z], [0.83, 0.68, z], 0.165, 0.155, { seg: 10 }); rod(m, [-0.76, 0.68, z], [-0.82, 0.68, z], 0.165, 0.155, { seg: 10 }); m.mat(M.rubber, TINT.rubber); disc(m, [0.834, 0.68, z], [1, 0, 0], 0.13, 10); disc(m, [-0.824, 0.68, z], [-1, 0, 0], 0.13, 10); }
    seam(m, [-0.74, 0.892, 0], [0.74, 0.892, 0]);
  });
  // bustle rack
  basket(turret, -1.36, 0.16, 0, 0.44, 1.75, 0.4, { rails: 3, posts: 3 }); at(turret, [-1.35, 0.19, 0], m => stowPile(m, 0, 0, 0, 1.68, 0.4, 0.4, 21), { ry: 90 });

  // side-colour panels and number
  teamPanel(hull, -2.05, RY + 0.056, -0.08, { l: 0.36, w: 0.75 }); both(hull, m => teamPanel(m, 0.98, 1.33, 1.741, { l: 0.5, w: 0.25, rx: 90 })); teamPanel(turret, 0.1, 0.891, -1.3, { l: 0.3, w: 0.5 });
  at(hull, [-1.34, 1.33, 1.741], m => stencil(m, 'A32', 0.24, '#2a2a27'), { rx: 90 }); at(hull, [-1.34, 1.33, -1.741], m => stencil(m, 'A32', 0.24, '#2a2a27'), { ry: 180, rx: 90 });
  // --- gun ---
  paint(gun, 0.98); gun.save(); gun.rotX(90); turn(gun, 0, 0, [[0.2, -0.26], [0.23, -0.24], [0.23, 0.24], [0.2, 0.26]], { seg: 14 }); gun.restore(); gun.hexa(0.0, 0.34, 0.0, 0.28, -0.16, 0.16, 0, 0.42, 0.36, { bevel: 0.025 });
  gun.mat(M.metal_bare, TINT.gun); barrel(gun, [[0.28, 0.085], [0.5, 0.08], [0.54, 0.052], [1.0, 0.05], [1.04, 0.038], [1.8, 0.036]], { seg: 10 }); barrel(gun, [[1.78, 0.054], [2.06, 0.054]], { seg: 10, bore: 0.03 }); rod(gun, [0.3, 0.02, 0.15], [0.52, 0.02, 0.15], 0.022, 0.02, { seg: 6 });
  return {
    parts: { hull, turret, gun }, mounts: { turret: [TX, RY, TZ], gun: [0.8, 0.3, 0] }, parents: { gun: 'turret' },
    muzzles: { main: { part: 'gun', at: [2.07, 0, 0] }, coax: { part: 'gun', at: [0.53, 0.02, 0.15] }, tow: { part: 'turret', at: [0.76, 0.68, -1.3] } },
    exhaust: [[0.98, RY + 0.1, 1.12]], smokes: [[0.78, 0.36, 1.2, -38], [0.78, 0.36, -1.2, 38]].map(q => ({ part: 'turret', at: q.slice(0, 3), yaw: q[3] })), seats: [], crewed: [{ part: 'turret', at: [-0.32, H - 0.1, 0.42] }], dims: { l: 6.5, w: 3.6, h: 2.98, clear: 0.44 },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// M1126 Stryker. Hull 6.95 x 2.72 m, roof 2.1 m, 8 wheels of 1.12 m (first two axles steer), driver front left, engine front right, remote .50 cal station in front of the commander's hatch.
function stryker() {
  const hull = new Model(), turret = new Model(), gun = new Model(), RY = 2.1, YR = 1.38, YL = 1.15, XF = 1.15, XN = 3.42, ang = Math.atan2(RY - 1.3, XN - XF) * 180 / Math.PI, gy = x => 1.3 + (XN - x) * (RY - 1.3) / (XN - XF);

  // --- hull: armoured box with a ridge along the sides, wedge bow, tub between the wheels ---
  const a = [-3.44, RY, 1.12], b = [XF, RY, 1.12], c = [-3.47, YR, 1.36], d = [2.0, YR, 1.36], e = [XN, 1.3, 1.0], f = [-3.44, YL, 1.24], g = [2.1, YL, 1.24], h = [3.32, 1.12, 0.96], L = p => [p[0], p[1], -p[2]];
  paint(hull, 1); convex(hull, [a, b, c, d, e, f, g, h, ...[a, b, c, d, e, f, g, h].map(L)], [[8, 9, 1, 0], [9, 12, 4, 1], [0, 1, 3, 2], [1, 4, 3], [2, 3, 6, 5], [3, 4, 7, 6], [10, 11, 9, 8], [11, 12, 9], [13, 14, 11, 10], [14, 15, 12, 11], [4, 12, 15, 7], [0, 2, 5, 13, 10, 8], [5, 6, 7, 15, 14, 13]], { bevel: 0.035 });
  paint(hull, 0.72); hull.extrude([[3.34, 1.15], [2.5, 0.62], [2.15, 0.52], [-3.1, 0.52], [-3.42, 0.82], [-3.42, 1.2]], -0.74, 0.74, { bevel: 0.03 });
  // wheels, suspension arms, brake lines
  const ax = [1.74, 0.5, -0.94, -2.18]; both(hull, m => {
    ax.forEach((x, i) => { tyre(m, x, 0.56, 1.12, { w: 0.32, steer: i < 2, lugs: 16, rim: 0.57, hub: 0.21, nuts: 6 }); m.mat(M.metal_paint, '#4a4a40'); m.tube([[x - 0.34, 0.86, 0.72], [x, 0.56, 0.95]], 0.05, { seg: 4, caps: false }); m.tube([[x + 0.3, 0.98, 0.74], [x + 0.06, 0.6, 0.92]], 0.045, { seg: 4, caps: false }); });
    paint(m, 0.82); for (const [x0, x1] of [[2.36, 2.2], [-0.1, -0.33], [-2.8, -3.36]]) m.hexa(Math.min(x0, x1), Math.max(x0, x1), Math.min(x0, x1), Math.max(x0, x1), 0.86, 1.18, 0.98, 0.44, 0.44, { bevel: 0.015 });
    // bolted armour panels on the sloping sides
    const tl = 90 - Math.atan2(0.24, RY - YR) * 180 / Math.PI, up = t => [YR + (RY - YR) * t, 1.36 - 0.24 * t]; for (let i = 0; i < 6; i++) { const x = 0.7 - i * 0.755, [y, z] = up(0.46); if (m.flipZ && i === 1) { at(m, [x, y, z], q => hatchBox(q, 0, 0, 0, 0.66, 0.6, { h: 0.05, hinge: 'x+' }), { rx: tl }); continue; } at(m, [x, y, z], q => { paint(q, 1.04 - (i * 7 % 3) * 0.035); boxOn(q, 0, 0, 0, 0.72, 0.035, 0.6, { bevel: 0.014 }); q.mat(M.metal_bare, TINT.steel); studs(q, [-0.3, 0.035, -0.25], [0.3, 0.035, -0.25], 3, [0, 1, 0], 0.02); studs(q, [-0.3, 0.035, 0.25], [0.3, 0.035, 0.25], 3, [0, 1, 0], 0.02); }, { rx: tl }); }
    paint(m, 0.96); slate(m, -0.72, YL + 0.03, 1.24, 5.4, 0.16, 0.085);
    // bow: lamps, tow eyes, mirrors, hand rails
    headlight(m, 2.98, gy(2.98) - 0.01, 0.78, { r: 0.085 }); lamp(m, 3.1, gy(3.1), 0.5, 0.1, 0.16, { tint: '#c98a3a' }); shackle(m, 3.33, 1.12, 0.62, { rz: -100, s: 1.3 }); shackle(m, -3.44, 0.96, 0.6, { rz: 90, s: 1.3 }); mirrorArm(m, 2.12, 1.62, 1.12, { out: 0.26, h: 0.26, w: 0.17 }); mudflap(m, -2.86, 0.92, 1.12, 0.34, 0.44, { lean: 0.04 });
    // side racks with rucksacks
    const s0 = m.flipZ ? 31 : 12; at(m, [-2.42, 1.5, 1.48], q => { basket(q, 0, 0, 0, 1.6, 0.28, 0.34, { rails: 2, posts: 4 }); stowPile(q, 0, 0.02, 0, 1.54, 0.26, 0.42, s0); });
    // rear: lamps, can racks
    tailLamps(m, -3.445, 1.8, 0.99, { ry: -90, rx: 90, r: 0.032, h: 0.045 }); jerrycan(m, -3.555, 1.2, 1.05, { ry: 90 }); paint(m, 0.85); m.box(-3.55, 1.17, 1.05, 0.2, 0.05, 0.4, { bevel: 0.01 }); m.box(-3.645, 1.35, 1.05, 0.02, 0.05, 0.4, { bevel: 0 });
  });
  // exhaust with heat shield, right; tow cable and tools, left
  at(hull, [1.27, 1.7, 1.265], m => { grille(m, 0, 0, 0, 0.56, 0.44, { n: 4, h: 0.06, k: 1.0, across: true, slat: 1 }); }, { rx: 71 }); towCable(hull, [[1.9, 1.43, -1.38], [0.6, 1.42, -1.41], [-0.6, 1.42, -1.41], [-1.5, 1.43, -1.38]], { r: 0.022 });
  at(hull, [1.32, 1.72, -1.27], m => tool(m, 'axe', { l: 0.8 }), { rx: -71 });
  // bow plate: winch cover, plate, engine grille right, driver left
  at(hull, [2.85, gy(2.85), 0], m => { paint(m, 1.05); boxOn(m, -0.02, 0, 0, 0.62, 0.05, 1.0, { bevel: 0.016 }); m.mat(M.metal_bare, TINT.steel); studs(m, [-0.26, 0.05, -0.44], [-0.26, 0.05, 0.44], 5); studs(m, [0.22, 0.05, -0.44], [0.22, 0.05, 0.44], 5); }, { rz: -ang });
  at(hull, [1.92, gy(1.92), 0.46], m => grille(m, 0, 0, 0, 0.98, 0.98, { n: 8, h: 0.06, k: 0.97 }), { rz: -ang }); hatchBox(hull, 0.98, RY, 0.72, 0.26, 0.6, { h: 0.05, hinge: null, grab: false, k: 0.95 });
  at(hull, [1.5, gy(1.5) - 0.02, -0.52], m => { paint(m, 0.96); turn(m, 0, 0, [[0.47, -0.12], [0.43, 0.1], [0.38, 0.11]], { seg: 12, hard: true }); hatch(m, 0, 0.08, 0, 0.3, { h: 0.07, hinge: 100, seg: 18 }); }, { rz: -7 }); for (const [x, z, r] of [[2.02, -0.52, 0], [1.94, -0.2, -26], [1.94, -0.84, 26]]) periscope(hull, x, gy(x) - 0.02, z, r, { h: 0.15 });
  plate(hull, 3.385, 1.2, 0, 0.46, 0.11, { ry: 90, rx: 68 }); at(hull, [3.1, 0.94, 0], m => { paint(m, 0.8); boxOn(m, 0, 0, 0, 0.2, 0.12, 0.5, { bevel: 0.02 }); }, { rz: -128 });
  // roof
  hatch(hull, -0.5, RY, 0.5, 0.3, { h: 0.12, hinge: 180, scopes: 6, scopeArc: 280, seg: 18 }); hatch(hull, -0.2, RY, -0.52, 0.29, { h: 0.08, hinge: 180, scopes: 2, scopeArc: 90, seg: 18 });
  hatchBox(hull, -2.5, RY, 0.52, 0.95, 0.66, { h: 0.06, hinge: 'z+' }); hull.mat(M.metal_paint, '#5b5d50').shade(0.45); decal(hull, -2.5, RY + 0.012, -0.52, 0.92, 0.6); hull.mat(M.gear, '#4c4a3a').shade(0.7); boxOn(hull, -2.72, RY + 0.012, -0.52, 0.3, 0.03, 0.42, { bevel: 0 }); hull.shade(1); paint(hull, 0.95); for (const [x, z, sx, sz] of [[-2.5, -0.22, 0.98, 0.05], [-2.5, -0.82, 0.98, 0.05], [-2.99, -0.52, 0.05, 0.6], [-2.01, -0.52, 0.05, 0.6]]) boxOn(hull, x, RY, z, sx, 0.09, sz, { bevel: 0.01 }); at(hull, [-2.5, RY + 0.07, -0.86], m => { paint(m, 1.03); boxOn(m, 0, 0, -0.31, 0.9, 0.05, 0.6, { bevel: 0.015 }); m.mat(M.metal_paint, '#5d5c52'); handle(m, 0, 0.05, -0.45, 0.24, 0.05); }, { rx: 62 });
  for (const [x, z] of [[-3.2, 1.0], [-3.2, -1.0], [-1.0, 0.98]]) antenna(hull, x, RY, z, x < -2 ? 2.4 : 1.9); seam(hull, [-1.55, RY, -1.05], [-1.55, RY, 1.05]); seam(hull, [0.8, RY, -1.05], [0.8, RY, 1.05]); tarpRoll(hull, -1.74, RY, 0.1, 1.5, 0.12, { tint: TINT.canvas[2] });
  stowPile(hull, -1.25, RY, -0.86, 0.74, 0.36, 0.34, 14); bag(hull, -1.36, RY, 0.42, 0.44, 0.28, 0.4, TINT.canvas[1], { ry: 12 }); crate(hull, -1.36, RY, 0.86, 0.42, 0.2, 0.3, { ry: -6 }); crate(hull, 0.18, RY, -0.86, 0.3, 0.19, 0.17, { ry: 8 }); crate(hull, 0.18, RY + 0.19, -0.86, 0.3, 0.19, 0.17, { ry: -4 }); tarpRoll(hull, 0.72, RY, -0.72, 0.6, 0.1, { along: 'x', tint: TINT.canvas[4], ry: 6 }); boxOn(paint(hull, 0.92), -3.22, RY, 0.0, 0.2, 0.07, 1.3, { bevel: 0.015 });
  // rear ramp with door
  at(hull, [-3.45, 1.33, 0], m => { paint(m, 1.03); boxOn(m, 0.02, 0, 0, 1.24, 0.055, 1.6, { bevel: 0.022 }); paint(m, 0.98); boxOn(m, 0.06, 0.055, -0.34, 1.0, 0.03, 0.7, { bevel: 0.014 }); paint(m, 0.88); for (const z of [-0.62, 0.62]) boxOn(m, -0.6, 0, z, 0.14, 0.11, 0.2, { bevel: 0.012 }); boxOn(m, 0.72, 0, 0, 0.05, 0.1, 1.7, { bevel: 0.01 }); m.mat(M.glass); decal(m, 0.36, 0.09, -0.34, 0.12, 0.2); m.mat(M.metal_paint, '#5d5c52'); handle(m, 0, 0.085, -0.08, 0.2, 0.05); handle(m, 0.14, 0.055, 0.42, 0.42, 0.07, { along: 'z' }); handle(m, -0.2, 0.055, 0.42, 0.42, 0.07, { along: 'z' }); }, { rz: 90 }); plate(hull, -3.51, 0.86, 0.26, 0.42, 0.11, { ry: -90, rx: 90 });

  // side-colour panels and number
  { const tl = 90 - Math.atan2(0.24, RY - YR) * 180 / Math.PI, y = YR + (RY - YR) * 0.5, z = 1.36 - 0.24 * 0.5; teamPanel(hull, -0.95, RY + 0.001, -0.14, { l: 0.36, w: 0.7 }); both(hull, m => at(m, [-0.81, y, z], q => teamPanel(q, 0, 0.036, 0, { l: 0.5, w: 0.24 }), { rx: tl })); at(hull, [-0.055, y, z], m => { m.move(0, 0.036, 0); stencil(m, 'C21', 0.24, '#2a2a27'); }, { rx: tl }); at(hull, [-0.055, y, -z], m => { m.move(0, 0.036, 0); stencil(m, 'C21', 0.24, '#2a2a27'); }, { ry: 180, rx: tl }); }
  // --- remote weapon station ---
  paint(turret, 0.92); rod(turret, [0, 0, 0], [0, 0.1, 0], 0.34, 0.31, { seg: 14 }); paint(turret, 1); hexOn(turret, -0.28, 0.24, -0.24, 0.16, 0.1, 0.3, 0, 0.5, 0.42, { bevel: 0.025 });
  both(turret, m => { paint(m, 0.96); m.extrude([[-0.2, 0.22], [0.16, 0.22], [0.12, 0.62], [-0.12, 0.62]], 0.17, 0.24, { bevel: 0.012 }); smokeLauncher(m, -0.12, 0.34, 0.36, { n: 2, rows: 2, ry: -30, elev: 30, fan: 12, len: 0.2, gap: 0.11 }); });
  paint(turret, 1.03); turret.box(0.04, 0.4, 0.46, 0.4, 0.32, 0.26, { bevel: 0.025 }); turret.mat(M.glass, [1.3, 1.35, 1.4]); turret.face([[0.244, 0.46, 0.56], [0.244, 0.46, 0.38], [0.244, 0.66, 0.38], [0.244, 0.66, 0.56]]); paint(turret, 0.9); turret.box(0.24, 0.72, 0.46, 0.14, 0.02, 0.26, { bevel: 0 });
  const mz = machineGun(gun, 'm2', { grips: false }); paint(gun, 0.9); boxOn(gun, 0.06, -0.07, 0, 0.62, 0.07, 0.16, { bevel: 0.012 });
  return {
    parts: { hull, turret, gun }, mounts: { turret: [0.42, RY, 0.32], gun: [0.02, 0.52, 0] }, parents: { gun: 'turret' }, muzzles: { main: { part: 'gun', at: mz } },
    exhaust: [[1.28, 1.76, 1.36]], smokes: [[-0.02, 0.5, 0.4, -30], [-0.02, 0.5, -0.4, 30]].map(q => ({ part: 'turret', at: q.slice(0, 3), yaw: q[3] })), seats: [], crewed: [[-2.45, RY - 0.05, -0.52]], dims: { l: 6.95, w: 2.72, h: 2.64, clear: 0.5 },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// International MaxxPro 4x4 MRAP. 6.45 x 2.59 x 3.05 m, wheelbase 3.89 m, tyres 395/85 R20 (1.18 m), truck bonnet, tall armoured body with V bottom, gunner's shield with .50 cal on the roof.
function mrapWest() {
  const hull = new Model(), turret = new Model(), gun = new Model(), RY = 2.84, XA = 1.95, XB = -1.94, R = 0.59;

  // --- chassis, wheels ---
  both(hull, m => {
    tyre(m, XA, R, 1.06, { w: 0.4, steer: true, lugs: 16, rim: 0.55, hub: 0.22, nuts: 8, deep: 0.11 }); tyre(m, XB, R, 1.06, { w: 0.4, lugs: 16, rim: 0.55, hub: 0.24, nuts: 8, deep: 0.11 });
    m.mat(M.metal_paint, '#4b4a42'); m.box(-0.05, 0.78, 0.42, 6.0, 0.2, 0.09, { bevel: 0 }); for (const x of [XA, XB]) { m.box(x, 0.66, 0.66, 1.1, 0.07, 0.1, { bevel: 0.01 }); rod(m, [x, R, 0], [x, R, 0.95], 0.09, 0.08, { seg: 6, caps: false }); }
  });
  hull.mat(M.metal_paint, '#44433c'); hull.sphere(XA, R, 0, 0.2, { seg: 8, rings: 5 }); hull.sphere(XB, R, 0, 0.23, { seg: 8, rings: 5 });

  // --- armoured body: roof, chamfers, sides, V bottom, sloping windscreen ---
  const w = y => 1.08 + (RY - y) * 0.467, P = [[-3.08, RY, 1.06], [-3.1, 2.62, 1.26], [-3.1, 1.32, 1.25], [-3.0, 0.7, 0.32], [w(RY), RY, 1.0], [w(2.62), 2.62, 1.2], [w(1.95), 1.95, 1.25], [1.5, 1.32, 1.25], [1.3, 0.7, 0.32]], n = P.length;
  paint(hull, 1); convex(hull, [...P, ...P.map(p => [p[0], p[1], -p[2]])], [[0, 4, 4 + n, n], [0, 1, 5, 4], [1, 2, 7, 6, 5], [2, 3, 8, 7], [n, n + 1, n + 5, n + 4], [n + 1, n + 2, n + 7, n + 6, n + 5], [n + 2, n + 3, n + 8, n + 7], [4, 5, 6, 6 + n, 5 + n, 4 + n], [6, 7, 7 + n, 6 + n], [7, 8, 8 + n, 7 + n], [0, 1, 2, 3, 3 + n, 2 + n, 1 + n, n], [3, 8, 8 + n, 3 + n]], { bevel: 0.035 });
  for (const s of [1, -1]) { const y0 = 2.02, y1 = 2.55, a = s > 0 ? 1.12 : -0.05, b = s > 0 ? 0.05 : -1.12, e = 0.012; pane(hull, [[w(y0) + e, y0, a], [w(y0) + e, y0, b], [w(y1) + e, y1, b * (s < 0 ? 0.96 : 1)], [w(y1) + e, y1, a * (s > 0 ? 0.96 : 1)]], { f: 0.06, d: 0.045, k: 0.92 }); }
  for (const z of [-0.45, 0.55]) { hull.mat(M.rubber, TINT.rubber); bar(hull, [w(2.03) + 0.06, 2.02, z + 0.2], [w(2.32) + 0.07, 2.32, z - 0.16], 0.012); }

  // --- bonnet, grille, mudguards, bumper ---
  paint(hull, 1.03); hull.hex8([[1.46, 1.2, -0.96], [2.96, 1.16, -0.74], [2.96, 1.16, 0.74], [1.46, 1.2, 0.96], [1.46, 2.0, -0.92], [2.9, 1.76, -0.66], [2.9, 1.76, 0.66], [1.46, 2.0, 0.92]], { bevel: 0.045 });
  const hr = Math.atan2(0.24, 1.44) * 180 / Math.PI; at(hull, [2.18, 1.88, 0], m => {
    paint(m, 1.07); boxOn(m, 0, 0, 0, 1.1, 0.05, 0.72, { bevel: 0.025 }); seam(m, [0.02, 0.05, -0.34], [0.02, 0.05, 0.34]); for (const z of [-0.56, 0.56]) grille(m, -0.35, 0, z, 0.42, 0.24, { n: 5, h: 0.035, k: 0.95 });
    m.mat(M.rubber, TINT.rubber); for (const s of [-1, 1]) { boxOn(m, 0.42, 0.0, s * 0.42, 0.05, 0.07, 0.14, { bevel: 0.008 }); boxOn(m, 0.12, 0.0, s * 0.42, 0.05, 0.07, 0.14, { bevel: 0.008 }); } m.mat(M.metal_paint, '#5d5c52'); handle(m, 0.47, 0.05, 0, 0.26, 0.05, { along: 'z' });
  }, { rz: -hr });
  // radiator: slats tilted up in a deep frame, armoured lower lip, engine underside
  at(hull, [2.955, 1.475, 0], m => { grille(m, 0, 0, 0, 0.56, 1.24, { n: 6, h: 0.085, frame: 0.065, k: 1.0, slat: 0.95 }); paint(m, 0.98); boxOn(m, 0, 0.0, 0, 0.5, 0.1, 0.05, { bevel: 0.012 }); }, { ry: 180, rz: 84 });
  hull.mat(M.metal_paint, '#3f3e38'); hull.box(2.24, 0.72, 0, 1.44, 0.46, 1.1, { bevel: 0.03 }); hull.mat(M.metal_bare, '#77766f'); hull.tube([[2.62, 0.62, -0.95], [2.62, 0.62, 0.95]], 0.03, { seg: 5, caps: false });
  both(hull, m => {
    // mudguards with headlamp pods
    paint(m, 1.02); m.extrude([[1.5, 1.14], [1.5, 1.42], [2.62, 1.42], [2.92, 1.24], [2.92, 0.92], [2.78, 0.92], [2.74, 1.1], [2.5, 1.3], [1.66, 1.3], [1.6, 1.14]], 0.76, 1.29, { bevel: 0.025 });
    paint(m, 0.92); m.box(2.94, 0.95, 1.03, 0.07, 0.25, 0.46, { bevel: 0.015 }); eye(m, 2.98, 1.08, 0.94, 0.09); eye(m, 2.98, 1.09, 1.17, 0.05, '#b57a34', 8); m.mat(M.metal_bare, TINT.steel); studs(m, [1.64, 1.42, 1.22], [2.52, 1.42, 1.22], 6, [0, 1, 0], 0.018); m.mat(M.rubber, TINT.rubber); m.box(2.1, 1.1, 1.3, 1.02, 0.05, 0.02, { bevel: 0 });
    // tow rings, flaps
    shackle(m, 3.24, 0.82, 0.62, { rz: -90, s: 1.4 }); mudflap(m, -2.66, 1.05, 1.06, 0.42, 0.6, { lean: 0.04 }); mudflap(m, 1.42, 1.1, 1.06, 0.4, 0.5, { lean: 0.03 });
    // door with window, bolts, handle, hinges, grab rail and steps
    const dz = 1.25; paint(m, 1.05); panel(m, [[0.34, 1.4], [1.44, 1.4], [1.44, 1.94], [w(2.56) - 0.05, 2.56], [0.34, 2.56]], dz - 0.02, dz + 0.035); pane(m, [[0.52, 2.0, dz + 0.035], [1.3, 2.0, dz + 0.035], [w(2.46) - 0.13, 2.46, dz + 0.035], [0.52, 2.46, dz + 0.035]], { f: 0.055, d: 0.035, k: 0.94 });
    m.mat(M.metal_bare, TINT.steel); studs(m, [0.4, 1.46, dz + 0.035], [1.38, 1.46, dz + 0.035], 6, [0, 0, 1], 0.018); studs(m, [0.4, 1.62, dz + 0.035], [0.4, 1.9, dz + 0.035], 2, [0, 0, 1], 0.018); studs(m, [1.38, 1.62, dz + 0.035], [1.38, 1.9, dz + 0.035], 2, [0, 0, 1], 0.018);
    paint(m, 0.85); for (const y of [1.55, 2.38]) { m.box(0.35, y, dz + 0.035, 0.16, 0.11, 0.05, { bevel: 0.012 }); rod(m, [0.29, y - 0.03, dz + 0.045], [0.29, y + 0.14, dz + 0.045], 0.026, 0.026, { seg: 6 }); } m.mat(M.metal_paint, '#55564b'); at(m, [0.72, 1.8, dz + 0.035], q => { boxOn(q, 0, 0, 0, 0.2, 0.014, 0.09, { bevel: 0.004 }); handle(q, 0.02, 0.01, 0, 0.17, 0.045); }, { rx: 90 }); m.tube([[1.5, 1.62, dz - 0.01], [1.53, 1.64, dz + 0.07], [1.5, 1.9, dz + 0.07], [1.44, 1.92, dz - 0.01]], 0.014, { seg: 5, caps: false }); rungsSide(m, 0.9, 1.14, 1.02, 2);
    // crew windows with bolted frames, firing ports, weld seams between, bolted armour below
    [-0.42, -1.42, -2.42].forEach((x, i) => {
      pane(m, [[x - 0.3, 2.08, dz + 0.004], [x + 0.3, 2.08, dz + 0.004], [x + 0.3, 2.48, dz + 0.004], [x - 0.3, 2.48, dz + 0.004]], { f: 0.055, d: 0.045, k: 0.94 }); m.mat(M.metal_bare, TINT.steel); for (const y of [2.055, 2.505]) studs(m, [x - 0.24, y, dz + 0.035], [x + 0.24, y, dz + 0.035], 3, [0, 0, 1], 0.015);
      paint(m, 0.8); m.save(); m.move(x, 1.985, dz); m.rotX(90); turn(m, 0, 0, [[0.055, 0], [0.05, 0.03], [0.03, 0.035], [0, 0.035]], { seg: 9 }); m.restore(); paint(m, 1.04 - (i % 2) * 0.05); slate(m, x - 0.03, 1.38, dz - 0.015, 0.92, 0.52, 0.05); m.mat(M.metal_bare, TINT.steel); studs(m, [x - 0.41, 1.45, dz + 0.035], [x + 0.35, 1.45, dz + 0.035], 5, [0, 0, 1], 0.02); studs(m, [x - 0.41, 1.83, dz + 0.035], [x + 0.35, 1.83, dz + 0.035], 5, [0, 0, 1], 0.02); if (i < 2) seam(m, [x - 0.5, 1.95, dz + 0.002], [x - 0.5, 2.58, dz + 0.002], [0, 0, 1]);
    });
    // rail under the roof slope with a cable, roof edge bolts, lifting eyes, side lamps
    paint(m, 0.9); m.box(-1.02, 2.6, 1.262, 4.0, 0.035, 0.03, { bevel: 0.006 }); m.mat(M.rubber, TINT.rubber); m.tube([[-3.0, 2.665, 1.245], [-1.9, 2.66, 1.25], [-0.7, 2.668, 1.243], [0.86, 2.662, 1.247]], 0.012, { seg: 4, caps: false });
    m.mat(M.metal_bare, TINT.steel); studs(m, [-2.9, RY, 1.0], [0.8, RY, 1.0], 9, [0, 1, 0], 0.02); m.mat(M.metal_paint, '#55564b'); for (const x of [-2.86, 0.7]) handle(m, x + 0.12, RY, 0.9, 0.13, 0.075, { r: 0.017 }); at(m, [-2.98, 1.6, dz], q => lamp(q, 0, 0, 0, 0.07, 0.05, { h: 0.025 }), { rx: 90 }); at(m, [1.52, 1.5, dz - 0.32], q => lamp(q, 0, 0, 0, 0.07, 0.05, { h: 0.025, tint: '#b57a34' }), { rx: 90 });
    mirrorArm(m, 1.42, 1.95, 1.27, { out: 0.26, h: 0.42, w: 0.22 }); at(m, [w(2.72) - 0.02, 2.74, 0.7], q => lamp(q, 0, 0, 0, 0.08, 0.14, { tint: '#b57a34' }), { rz: -50 });
    smokeLauncher(m, 0.86, RY, 0.82, { n: 4, rows: 1, ry: -30, elev: 38, fan: 30, len: 0.2, gap: 0.1 });
    // rear bumper parts: lamps, tow eyes
    tailLamps(m, -3.29, 1.06, 0.98, { ry: -90, rx: 90 }); shackle(m, -3.29, 1.0, 0.7, { rz: 90, s: 1.2 });
    if (m.flipZ) {
      // left: round fuel tank with straps, battery box, exhaust stack with heat shield behind the bonnet
      m.save(); m.move(-0.02, 0.93, 1.06); paint(m, 0.96); barrel(m, [[-0.46, 0.16], [-0.44, 0.22], [-0.41, 0.235], [0.41, 0.235], [0.44, 0.22], [0.46, 0.16]], { seg: 14 }); paint(m, 0.8); for (const x of [-0.25, 0.25]) rod(m, [x - 0.03, 0, 0], [x + 0.03, 0, 0], 0.242, 0.242, { seg: 14, caps: false }); m.mat(M.metal_bare, TINT.steel); rod(m, [0.05, 0.19, 0.08], [0.05, 0.27, 0.11], 0.05, 0.05, { seg: 8 }); m.restore();
      paint(m, 0.97); m.box(-0.92, 0.76, 1.06, 0.78, 0.42, 0.36, { bevel: 0.022 }); for (const x of [-1.12, -0.72]) latch(m, x, 1.06, 1.24); at(m, [-0.92, 0.9, 1.24], q => handle(q, 0, 0, 0, 0.18, 0.04), { rx: 90 });
      m.mat(M.metal_rust, '#8a8984'); m.tube([[1.66, 1.4, 1.1], [1.66, 2.62, 1.1], [1.62, 2.74, 1.12], [1.5, 2.8, 1.15]], 0.055, { seg: 9, caps: false }); m.mat(M.metal_bare, TINT.hole).shade(0.4); disc(m, [1.5, 2.8, 1.15], v3.norm([-1, 0.4, 0.2]), 0.05, 9); m.shade(1); paint(m, 0.88); m.save(); turn(m, 1.66, 1.1, [[0.082, 1.52], [0.082, 2.42]], { seg: 12 }); m.restore(); m.mat(M.metal_paint, '#45463e'); for (const y of [1.6, 1.97, 2.34]) turn(m, 1.66, 1.1, [[0.083, y - 0.02], [0.092, y - 0.015], [0.092, y + 0.015], [0.083, y + 0.02]], { seg: 12, hard: true }); m.mat(M.metal_bare, TINT.hole); for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { const g = (i + 0.5) * Math.PI / 3; at(m, [1.66 + Math.cos(g) * 0.083, 1.7 + j * 0.185 - (j > 1 ? 0 : 0.012), 1.1 + Math.sin(g) * 0.083], q => decal(q, 0, 0, 0, 0.1, 0.03), { ry: -g * 180 / Math.PI, rz: -90 }); }
      towCable(m, [[-0.02, 1.35, 1.3], [-0.6, 1.345, 1.3], [-1.6, 1.345, 1.3], [-2.4, 1.35, 1.3]], { r: 0.02 });
    } else {
      // right: two stowage bins with latches, air cleaner beside the bonnet, extinguisher, tools
      for (const x of [0.02, -0.88]) { paint(m, 0.97); m.box(x, 0.72, 1.06, 0.86, 0.48, 0.36, { bevel: 0.022 }); paint(m, 0.88); m.box(x, 1.05, 1.245, 0.8, 0.025, 0.016, { bevel: 0 }); for (const e of [-0.26, 0.26]) latch(m, x + e, 1.06, 1.24); m.mat(M.metal_paint, '#55564b'); at(m, [x, 0.9, 1.24], q => handle(q, 0, 0, 0, 0.18, 0.04), { rx: 90 }); }
      paint(m, 1.0); turn(m, 1.72, 1.06, [[0.17, 1.42], [0.17, 1.9], [0.15, 1.93], [0.08, 1.95], [0.08, 2.0]], { seg: 14 }); dome(m, 1.72, 1.06, [[0.17, 2.0], [0.185, 2.05], [0.13, 2.095], [0, 2.105]], { seg: 14 }); paint(m, 0.82); for (const y of [1.55, 1.8]) turn(m, 1.72, 1.06, [[0.171, y], [0.178, y + 0.004], [0.178, y + 0.03], [0.171, y + 0.034]], { seg: 14, hard: true }); m.mat(M.rubber, TINT.rubber); m.tube([[1.72, 1.7, 0.9], [1.74, 1.74, 0.8], [1.8, 1.72, 0.68]], 0.06, { seg: 7, caps: false });
      at(m, [-2.4, 1.61, dz + 0.036], q => tool(q, 'shovel', { l: 1.0 }), { rx: 90 }); at(m, [-2.4, 1.72, dz + 0.036], q => tool(q, 'axe', { l: 0.85 }), { rx: 90 }); m.mat(M.metal_paint, '#4a4b40'); for (const x of [-2.65, -2.18]) m.box(x, 1.56, dz + 0.06, 0.04, 0.21, 0.05, { bevel: 0.006 });
    }
  });
  paint(hull, 0.9); hull.slab([[2.98, -1.2], [3.2, -0.95], [3.22, 0], [3.2, 0.95], [2.98, 1.2], [2.9, 1.2], [2.9, -1.2]], 0.64, 0.96, { bevel: 0.03 }); hull.mat(M.metal_bare, TINT.steel); studs(hull, [3.21, 0.9, -0.36], [3.21, 0.9, 0.36], 5, [1, 0, 0], 0.02);
  // winch, brush guard, plates
  hull.mat(M.metal_paint, '#4a4a40'); hull.box(3.22, 0.69, 0, 0.1, 0.16, 0.5, { bevel: 0.02 }); hull.mat(M.metal_bare, '#8f8a80'); hull.tube([[3.285, 0.77, -0.16], [3.285, 0.77, 0.16]], 0.035, { seg: 8 }); hull.mat(M.metal_paint, '#4a4a40'); for (const z of [-0.6, 0.6]) hull.tube([[3.12, 0.94, z], [3.17, 1.2, z], [3.16, 1.6, z], [3.03, 1.8, z]], 0.028, { seg: 6 }); for (const y of [1.3, 1.58]) hull.tube([[3.17, y, -0.98], [3.17, y, 0.98]], 0.024, { seg: 6 }); plate(hull, 3.235, 0.86, -0.42, 0.42, 0.11, { ry: 90, rx: 90 });
  // rear: bumper, door with window, spare wheel, can, ladder rungs
  paint(hull, 0.92); hull.box(-3.19, 0.95, 0, 0.2, 0.21, 2.36, { bevel: 0.025 }); for (const z of [-0.5, 0.5]) hull.box(-2.98, 0.9, z, 0.4, 0.16, 0.12, { bevel: 0 }); plate(hull, -3.292, 1.06, -0.34, 0.42, 0.11, { ry: -90, rx: 90 });
  at(hull, [-3.1, 1.8, 0.38], m => { paint(m, 1.04); boxOn(m, 0, 0, 0, 1.36, 0.05, 0.98, { bevel: 0.02 }); m.mat(M.metal_bare, TINT.steel); for (const z of [-0.43, 0.43]) studs(m, [-0.6, 0.05, z], [0.6, 0.05, z], 5, [0, 1, 0], 0.017); m.mat(M.metal_paint, '#55564b'); handle(m, -0.02, 0.05, -0.34, 0.24, 0.05); boxOn(m, -0.24, 0.05, -0.3, 0.12, 0.03, 0.16, { bevel: 0.008 }); paint(m, 0.86); for (const x of [-0.45, 0.45]) { boxOn(m, x, 0, 0.48, 0.14, 0.08, 0.14, { bevel: 0.012 }); rod(m, [x - 0.09, 0.05, 0.54], [x + 0.09, 0.05, 0.54], 0.028, 0.028, { seg: 6 }); } }, { rz: 90 });
  pane(hull, [[-3.152, 2.05, 0.18], [-3.152, 2.05, 0.6], [-3.152, 2.37, 0.6], [-3.152, 2.37, 0.18]], { f: 0.05, d: 0.03 });
  at(hull, [-3.12, 1.86, -0.66], m => { tyre(m, 0, 0.55, 0.16, { y: 0, w: 0.36, lugs: 16, still: true, rim: 0.55, nuts: 6 }); }, { ry: -90 }); paint(hull, 0.86); hull.box(-3.14, 1.36, -0.66, 0.12, 1.0, 0.16, { bevel: 0.012 });
  hull.mat(M.metal_paint, '#55564b'); for (const z of [0.1, 0.66]) hull.tube([[-3.2, 0.97, z], [-3.27, 0.86, z], [-3.33, 0.52, z]], 0.018, { seg: 5 }); for (const y of [0.76, 0.54]) hull.box(-3.27 - (0.86 - y) * 0.18, y, 0.38, 0.09, 0.025, 0.56, { bevel: 0.006 }); rungs(hull, -3.1, 2.62, 1.06, 3, { w: 0.24, gap: 0.27, d: 0.09, r: 0.015 }); jerrycan(hull, -3.2, 1.32, 1.05, { ry: 90 }); paint(hull, 0.86); hull.box(-3.2, 1.28, 1.05, 0.22, 0.04, 0.38, { bevel: 0.008 }); hull.mat(M.canvas, '#54503c'); hull.box(-3.2, 1.55, 1.05, 0.19, 0.035, 0.37, { bevel: 0.006 });
  // --- roof: air conditioner, hatches, rack, searchlight, cables, antennas ---
  paint(hull, 1.03); boxOn(hull, -2.55, RY, -0.35, 0.72, 0.24, 1.0, { bevel: 0.03 }); for (const z of [-0.6, -0.1]) fanGrille(hull, -2.55, RY + 0.235, z, 0.2, { h: 0.035, rings: 1, spokes: 6, seg: 16 }); at(hull, [-2.19, RY + 0.12, -0.35], m => grille(m, 0, 0, 0, 0.15, 0.8, { n: 3, h: 0.02, frame: 0.02, k: 0.96 }), { ry: 180, rz: 90 });
  hatchBox(hull, -1.55, RY, 0.45, 0.62, 0.6, { h: 0.05, hinge: 'z+', bolts: 3 }); hatchBox(hull, -1.55, RY, -0.5, 0.62, 0.6, { h: 0.05, hinge: 'z-', bolts: 3 });
  basket(hull, -2.5, RY, 0.62, 0.9, 0.62, 0.22, { rails: 2, posts: 2, floor: false }); crate(hull, -2.71, RY, 0.62, 0.38, 0.27, 0.52, { ry: 3, mat: M.wood_old, tint: TINT.wood }); tarpRoll(hull, -2.36, RY, 0.62, 0.54, 0.105, { ry: -4, tint: TINT.canvas[0] }); bag(hull, -2.15, RY, 0.6, 0.2, 0.24, 0.42, TINT.canvas[1], { ry: 5 }); for (const z of [-0.95, 0.95]) antenna(hull, -2.98, RY, z, 2.2); paint(hull, 0.9); turn(hull, 0.55, -0.88, [[0.1, RY], [0.09, RY + 0.03], [0.06, RY + 0.05], [0.055, RY + 0.12]], { seg: 10 }); hull.mat(M.plastic, '#7d7c66'); hull.cyl([0.55, RY + 0.12, -0.88], [0.55, RY + 1.0, -0.88], 0.045, 0.042, { seg: 9 }); seam(hull, [0.62, RY, -0.95], [0.62, RY, 0.95]); seam(hull, [-1.08, RY, -0.95], [-1.08, RY, 0.95]);
  at(hull, [0.86, RY, 0.36], m => { paint(m, 0.92); turn(m, 0, 0, [[0.08, 0], [0.075, 0.03], [0.04, 0.05], [0.04, 0.09]], { seg: 10 }); m.move(0, 0.17, 0); m.rotY(18); barrel(m, [[-0.11, 0.03], [-0.09, 0.075], [0.03, 0.095], [0.05, 0.1], [0.05, 0.088]], { seg: 12, hard: true }); m.mat(M.plastic, TINT.lens); barrel(m, [[0.051, 0.086], [0.06, 0.04], [0.062, 0.002]], { seg: 12 }); }); // searchlight
  hull.mat(M.rubber, TINT.rubber); hull.tube([[-2.96, RY + 0.012, 0.86], [-2.0, RY + 0.012, 0.16], [-1.12, RY + 0.012, 0.02], [-1.02, RY + 0.012, 0.0]], 0.012, { seg: 4 }); hull.tube([[0.48, RY + 0.012, -0.8], [0.3, RY + 0.012, -0.76], [-0.6, RY + 0.012, -0.84], [-1.9, RY + 0.012, -0.86], [-2.2, RY + 0.05, -0.8]], 0.012, { seg: 4 });

  // side-colour panels and number
  teamPanel(hull, 0.475, RY + 0.001, 0, { l: 0.25, w: 0.6 }); teamPanel(hull, -1.55, RY + 0.051, 0.475, { l: 0.54, w: 0.26 }); both(hull, m => teamPanel(m, -1.45, 1.64, 1.286, { l: 0.5, w: 0.24, rx: 90 }));
  at(hull, [-0.45, 1.64, 1.286], m => stencil(m, 'H15', 0.24, '#2a2a27'), { rx: 90 }); at(hull, [-0.45, 1.64, -1.286], m => stencil(m, 'H15', 0.24, '#2a2a27'), { ry: 180, rx: 90 });
  // --- gunner's station: ring and open-backed shield ---
  paint(turret, 0.88); turn(turret, 0, 0, [[0.66, 0], [0.64, 0.09], [0.54, 0.09], [0.54, 0.02]], { seg: 18, hard: true }); turret.mat(M.metal_paint, '#55574a').shade(0.4); turn(turret, 0, 0, [[0.54, 0.03], [0, 0.03]], { seg: 18, hard: true }); turret.shade(1); turret.mat(M.gear, '#5a5744'); turret.tube([[-0.3, 0.12, -0.42], [-0.34, 0.07, 0], [-0.3, 0.12, 0.42]], 0.03, { seg: 4 });
  const ring = [[0.66, 0.2], [0.44, 0.6], [-0.38, 0.66], [-0.68, 0.34]], wall = (m, p, q, h0, h1, win) => { const d = v3.norm([q[0] - p[0], 0, q[1] - p[1]]), o = v3.norm([-d[2], 0, d[0]]), s = o[0] * (p[0] + q[0]) + o[2] * (p[1] + q[1]) < 0 ? -1 : 1, out = v3.mul(o, s), t = 0.045, lean = 0.07, c = (P2, y, k) => [P2[0] + out[0] * (k * t - lean * (y - h0)), y, P2[1] + out[2] * (k * t - lean * (y - h0))]; paint(m, 1.03); convex(m, [c(p, h0, 0), c(q, h0, 0), c(q, h0, 1), c(p, h0, 1), c(p, h1, 0), c(q, h1, 0), c(q, h1, 1), c(p, h1, 1)], [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 3, 7, 4]], { bevel: 0.01 }); if (win) { const mix = (u, y) => { const r = [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]; return v3.mad(c(r, y, 1), out, 0.004); }, y0 = h0 + (h1 - h0) * 0.42, y1 = h0 + (h1 - h0) * 0.88, a = [mix(0.18, y0), mix(0.82, y0), mix(0.82, y1), mix(0.18, y1)], nn = v3.cross(v3.sub(a[1], a[0]), v3.sub(a[3], a[0])); pane(m, v3.dot(nn, out) < 0 ? [a[1], a[0], a[3], a[2]] : a, { f: 0.04, d: 0.02, k: 0.9 }); } };
  both(turret, m => { wall(m, ring[0], ring[1], 0.09, 0.74, true); wall(m, ring[1], ring[2], 0.09, 0.7, true); wall(m, ring[2], ring[3], 0.09, 0.55, false); });
  turret.mat(M.metal_paint, '#4e4f44'); rod(turret, [0.5, 0.09, 0], [0.5, 0.4, 0], 0.05, 0.04, { seg: 7 });
  const mz = machineGun(gun, 'm2'); at(gun, [0.26, -0.02, 0], m => { paint(m, 1.05); for (const s of [-1, 1]) m.box(0.02, -0.2, s * 0.155, 0.03, 0.5, 0.17, { bevel: 0.008 }); m.box(0.02, 0.14, 0, 0.03, 0.16, 0.16, { bevel: 0.008 }); });
  return {
    parts: { hull, turret, gun }, mounts: { turret: [-0.32, RY, 0], gun: [0.5, 0.42, 0] }, parents: { gun: 'turret' }, muzzles: { main: { part: 'gun', at: mz } },
    exhaust: [[1.46, 2.84, -1.16]], smokes: [[0.98, RY + 0.2, 0.9, -30], [0.98, RY + 0.2, -0.9, 30]], seats: [], crewed: [{ part: 'turret', at: [-0.1, -0.05, 0] }], dims: { l: 6.45, w: 2.59, h: 3.05, clear: 0.36 },
  };
}
// Toggle latch on a right-hand wall.
function latch(m, x, y, z) { m.mat(M.metal_paint, '#55564b'); m.box(x, y - 0.05, z + 0.012, 0.05, 0.11, 0.024, { bevel: 0.005 }); m.mat(M.metal_bare, TINT.steel); m.box(x, y - 0.035, z + 0.028, 0.03, 0.05, 0.016, { bevel: 0 }); }
// Two foot steps on side rails hanging under a side door.
function rungsSide(m, x, y, z, n) { m.save(); m.mat(M.metal_paint, '#55564b'); for (const e of [-0.2, 0.2]) m.tube([[x + e, y + 0.2, z], [x + e, y, z + 0.13], [x + e, y - (n - 1) * 0.24 - 0.01, z + 0.19]], 0.016, { seg: 5 }); for (let i = 0; i < n; i++) m.box(x, y - i * 0.24 - 0.012, z + 0.14 + i * 0.05, 0.4, 0.025, 0.09, { bevel: 0.006 }); m.restore(); }

// ---------------------------------------------------------------------------------------------------------------------
// Flakpanzer Gepard 1A2 on the Leopard 1 hull. Hull 6.85 x 3.27 m, 7.68 m with the guns forward, radar top 4.03 m, 7 road wheels of 0.66 m, sprocket at the rear, twin 35 mm L/90 outside the turret, tracking radar in front, search radar on the rear.
function gepard() {
  const hull = new Model(), turret = new Model(), gun = new Model(), radar = new Model(), DY = 1.56, TX = 0.1, H = 1.2, GZ = 1.33, SL = 27.2;
  const gy = x => 0.97 + (3.36 - x) * Math.tan(SL * Math.PI / 180); // height of the glacis at x

  // --- hull ---
  tracks(hull, { z: 1.36, w: 0.55, t: 0.06, r: 0.33, wheels: [2.06, 1.355, 0.65, -0.055, -0.76, -1.465, -2.17], front: { x: 2.86, y: 0.7, r: 0.27 }, rear: { x: -2.92, y: 0.74, r: 0.28, drive: true }, sag: 0.035, inner: false, wheel: { seg: 16, bolts: 5, dish: 0.09 } });
  paint(hull, 0.86); hull.extrude([[3.36, 1.0], [3.34, 0.92], [2.78, 0.5], [2.5, 0.45], [-2.9, 0.45], [-3.3, 0.68], [-3.42, 1.16]], -1.05, 1.05, { bevel: 0.03 });
  paint(hull, 1); const u = [[3.36, 0.97, 1.06], [2.2, DY, 1.06], [1.95, DY, 1.24], [-3.3, DY, 1.24], [2.55, 1.15, 1.5], [-3.42, 1.15, 1.5], [2.9, 1.15, 1.06], [3.3, 0.95, 1.06], [-3.42, 0.95, 1.06]], n = u.length, W = k => k + n;
  convex(hull, [...u, ...u.map(q => [q[0], q[1], -q[2]])], [[0, 1, W(1), W(0)], [1, 2, 3, W(3), W(2), W(1)], [2, 3, 5, 4], [1, 2, 4, 6, 0], [W(2), W(3), W(5), W(4)], [W(1), W(2), W(4), W(6), W(0)], [3, 5, W(5), W(3)]], { bevel: 0.03 });
  both(hull, m => {
    // track guards with a bent front, rubber skirts in sections with steel strips
    paint(m, 0.93); m.box(-0.35, 1.125, 1.37, 6.1, 0.035, 0.6, { bevel: 0.01 }); m.extrude([[2.66, 1.125], [2.66, 1.16], [3.12, 1.15], [3.36, 0.98], [3.4, 0.8], [3.365, 0.8], [3.33, 0.965], [3.11, 1.115]], 1.06, 1.665, { bevel: 0.01 }); mudflap(m, 3.385, 0.82, 1.36, 0.58, 0.2, { lean: 0.02 }); mudflap(m, -3.38, 1.13, 1.36, 0.58, 0.42, { lean: -0.05 });
    for (let i = 0; i < 5; i++) { const x = 2.02 - i * 1.06, w = 1.045; paint(m, 0.98 - (i * 3 % 4) * 0.03); const L = -w / 2, R = w / 2, cut = 0.16; panel(m, i === 0 ? [[x + L, 0.74], [x + R - 0.02, 0.74], [x + R + 0.34, 0.92], [x + R + 0.4, 1.15], [x + L, 1.15]] : i === 4 ? [[x + L - 0.3, 0.98], [x + L + cut, 0.74], [x + R, 0.74], [x + R, 1.15], [x + L - 0.3, 1.15]] : [[x + L, 0.77], [x + L + 0.05, 0.74], [x + R - 0.05, 0.74], [x + R, 0.77], [x + R, 1.15], [x + L, 1.15]], 1.64, 1.695, { bevel: 0.014 }); m.mat(M.metal_bare, TINT.steel); studs(m, [x - 0.4, 1.09, 1.695], [x + 0.4, 1.09, 1.695], 3, [0, 0, 1], 0.022); }
    paint(m, 0.88); m.box(-0.1, 1.0, 1.7, 5.3, 0.03, 0.02, { bevel: 0 });
    // stowage boxes on the guards; long exhaust louvres at the rear
    for (const [x, l, q] of [[1.42, 0.92, 1], [0.44, 0.92, 0], [-0.58, 1.0, 1]]) { paint(m, 1.02 - q * 0.04); slate(m, x, 1.15, 1.3, l, 0.31, 0.34, 0.022); paint(m, 0.88); m.box(x, 1.36, 1.645, l * 0.94, 0.025, 0.012, { bevel: 0 }); for (const e of [-0.3, 0.3]) m.box(x + e * l, 1.33, 1.65, 0.05, 0.1, 0.03, { bevel: 0 }); }
    paint(m, 1.03); m.extrude([[-1.32, 1.15], [-1.32, 1.36], [-1.52, DY + 0.02], [-3.32, DY + 0.02], [-3.42, 1.15]], 1.15, 1.6, { bevel: 0.03 }); at(m, [-2.42, 1.355, 1.6], q => grille(q, 0, 0, 0, 1.66, 0.36, { n: 5, h: 0.065, across: true, frame: 0.045, k: 0.98 }), { rx: 90 }); at(m, [-2.42, DY + 0.02, 1.42], q => { paint(q, 0.96); boxOn(q, 0, 0, 0, 1.5, 0.03, 0.22, { bevel: 0.01 }); });
    headlight(m, 2.98, 1.13, 1.3, { r: 0.08 }); lamp(m, 3.0, 1.14, 1.54, 0.09, 0.08, { tint: '#c98a3a' }); shackle(m, 3.12, 0.76, 0.66, { rz: -125, s: 1.3 }); shackle(m, -3.36, 0.86, 0.66, { rz: 98, s: 1.3 }); tailLamps(m, -3.395, 1.3, 1.36, { ry: -90, rx: 76 }); if (m.flipZ) { at(m, [1.42, 1.462, 1.46], q => tool(q, 'shovel', { l: 0.95 })); at(m, [0.36, 1.462, 1.47], q => tool(q, 'sledge', { l: 0.85 })); at(m, [-0.58, 1.462, 1.46], q => tool(q, 'crowbar', { l: 0.95 })); m.mat(M.metal_paint, '#4a4b40'); for (const x of [1.6, 1.16, 0.12, -0.3, -0.86]) boxOn(m, x, 1.455, 1.465, 0.04, 0.06, 0.12, { bevel: 0 }); } else towCable(m, [[1.78, 1.489, 1.47], [1.0, 1.487, 1.36], [-0.1, 1.487, 1.36], [-0.98, 1.489, 1.46]], { r: 0.022 });
  });
  // glacis: driver right, auxiliary engine left with exhaust, rack of ice cleats
  at(hull, [2.02, DY - 0.03, 0.58], m => { paint(m, 0.97); turn(m, 0, 0, [[0.44, -0.04], [0.41, 0.07], [0.36, 0.08]], { seg: 14, hard: true }); hatch(m, 0, 0.05, 0, 0.29, { h: 0.07, hinge: 75, seg: 18 }); }); for (const [z, a] of [[0.58, 0], [0.28, 24], [0.88, -24]]) periscope(hull, 2.46 - Math.abs(z - 0.58) * 0.24, 1.44, z, a, { h: 0.15, w: 0.2 });
  at(hull, [2.05, DY, -0.6], m => { paint(m, 1.04); hexOn(m, -0.46, 0.5, -0.44, 0.34, -0.1, 0.12, 0, 0.92, 0.86, { bevel: 0.025 }); grille(m, -0.08, 0.12, 0.0, 0.62, 0.66, { n: 6, h: 0.04, k: 0.97 }); });
  at(hull, [2.62, 1.16, -1.33], m => { m.mat(M.metal_bare, '#a5836a'); barrel(m.move(0, 0.13, 0), [[-0.36, 0.05], [-0.34, 0.1], [-0.31, 0.112], [0.29, 0.112], [0.32, 0.1], [0.34, 0.05]], { seg: 12 }); m.mat(M.metal_rust, '#8a8984'); m.tube([[-0.3, 0.06, 0], [-0.42, 0.1, 0.03], [-0.5, 0.17, 0.06]], 0.035, { seg: 7 }); paint(m, 0.9); m.move(0, -0.13, 0); for (const x of [-0.22, 0.2]) boxOn(m, x, 0, 0, 0.05, 0.25, 0.25, { bevel: 0 }); });
  at(hull, [2.83, gy(2.83), 0], m => { paint(m, 0.9); for (const x of [-0.24, 0.24]) boxOn(m, x, 0, 0, 0.05, 0.05, 1.7, { bevel: 0 }); m.mat(M.metal_bare, '#9a8d7b'); for (let i = 0; i < 9; i++) { const z = -0.76 + i * 0.19; boxOn(m, 0, 0.02, z, 0.42, 0.045, 0.07, { bevel: 0 }); boxOn(m, 0, 0.02, z, 0.09, 0.055, 0.15, { bevel: 0 }); } }, { rz: -SL });
  plate(hull, 3.27, 0.86, 0, 0.5, 0.12, { ry: 90, rx: 52 }); seam(hull, [1.5, DY, -1.2], [1.5, DY, 1.2]);
  // turret ring, engine deck
  paint(hull, 0.82); turn(hull, TX, 0, [[1.14, DY - 0.01], [1.12, DY + 0.05]], { seg: 24 });
  both(hull, m => { grille(m, -2.62, DY, 0.69, 1.0, 0.96, { n: 9, h: 0.05, k: 0.98, frame: 0.06 }); hatchBox(m, -1.6, DY, 0.82, 0.62, 0.66, { h: 0.03, hinge: 'z+' }); }); hatchBox(hull, -2.62, DY, 0, 1.0, 0.36, { h: 0.045, hinge: null, grab: false, k: 0.96, bolts: 3 }); teamPanel(hull, -2.62, DY + 0.046, 0, { l: 0.62, w: 0.22 }); hatchBox(hull, -3.21, DY, 0, 0.14, 2.3, { h: 0.03, hinge: null, grab: false, k: 0.97 });
  // rear plate: convoy cross, spare links, tow hitch, box, cable
  at(hull, [-3.39, 1.36, 0], m => { paint(m, 0.95); boxOn(m, 0, 0, 0, 0.3, 0.06, 0.4, { bevel: 0.012 }); m.move(0, 0.061, 0); cross(m, 0.24); }, { rz: 74 });
  at(hull, [-3.37, 1.34, 0.72], m => spareLinks(m, 2, { pitch: 0.17, w: 0.55 }), { rz: 74 }); at(hull, [-3.37, 1.34, -0.72], m => { paint(m, 1.02); boxOn(m, 0, 0, 0, 0.32, 0.17, 0.6, { bevel: 0.02 }); m.mat(M.metal_paint, '#5d5c52'); handle(m, 0, 0.17, 0, 0.2, 0.04, { along: 'z' }); }, { rz: 74 });
  at(hull, [-3.36, 0.9, 0], m => { paint(m, 0.84); boxOn(m, 0, 0, 0, 0.26, 0.18, 0.32, { bevel: 0.02 }); m.mat(M.metal_bare, TINT.steel); barrel(m.move(0, 0.18, 0).rotZ(90), [[0, 0.07], [0.12, 0.06]], { seg: 8 }); }, { rz: 90 }); towCable(hull, [[-3.45, 1.12, -0.95], [-3.5, 0.98, -0.5], [-3.5, 0.98, 0.5], [-3.45, 1.12, 0.95]], { r: 0.024 });

  // --- turret ---
  paint(turret, 0.98); convex(turret, [[1.36, 0.05, 0.6], [0.95, 0.05, 1.0], [-1.6, 0.05, 1.0], [-1.86, 0.05, 0.76], [1.12, 0.62, 0.58], [0.76, 0.62, 0.98], [-1.6, 0.62, 0.98], [-1.86, 0.62, 0.76], [1.36, 0.05, -0.6], [0.95, 0.05, -1.0], [-1.6, 0.05, -1.0], [-1.86, 0.05, -0.76], [1.12, 0.62, -0.58], [0.76, 0.62, -0.98], [-1.6, 0.62, -0.98], [-1.86, 0.62, -0.76]],
    [[0, 4, 12, 8], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 11, 15, 7], [8, 9, 13, 12], [9, 10, 14, 13], [10, 11, 15, 14], [4, 5, 6, 7, 15, 14, 13, 12]], { bevel: 0.03 });
  paint(turret, 1.02); convex(turret, [[1.02, 0.6, 0.5], [0.66, 0.6, 0.92], [-1.58, 0.6, 0.92], [-1.8, 0.6, 0.72], [0.42, H, 0.48], [0.2, H, 0.72], [-1.5, H, 0.74], [-1.7, H, 0.6], [1.02, 0.6, -0.5], [0.66, 0.6, -0.92], [-1.58, 0.6, -0.92], [-1.8, 0.6, -0.72], [0.42, H, -0.48], [0.2, H, -0.72], [-1.5, H, -0.74], [-1.7, H, -0.6]],
    [[0, 4, 12, 8], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 11, 15, 7], [8, 9, 13, 12], [9, 10, 14, 13], [10, 11, 15, 14], [4, 5, 6, 7, 15, 14, 13, 12]], { bevel: 0.035 });
  // tracking radar: drum, dish with radome, laser range finder on top
  paint(turret, 0.94); hexOn(turret, 0.5, 1.12, 0.5, 1.02, 0.3, 1.0, 0, 0.7, 0.6, { bevel: 0.05 }); at(turret, [0, 0.74, 0], m => { paint(m, 1.0); barrel(m, [[0.98, 0.3], [1.1, 0.4], [1.22, 0.5], [1.32, 0.52], [1.35, 0.5]], { seg: 20 }); m.mat(M.plastic, '#8d907a'); barrel(m, [[1.345, 0.49], [1.39, 0.46], [1.44, 0.3], [1.465, 0.1]], { seg: 20 }); paint(m, 0.9); barrel(m, [[1.44, 0.09], [1.5, 0.07]], { seg: 8 }); });
  paint(turret, 1.03); boxOn(turret, 1.12, 1.24, 0.0, 0.42, 0.2, 0.3, { bevel: 0.025 }); turret.mat(M.glass, [1.2, 1.25, 1.3]); turret.face([[1.334, 1.29, 0.1], [1.334, 1.29, -0.1], [1.334, 1.4, -0.1], [1.334, 1.4, 0.1]]);
  both(turret, m => {
    smokeLauncher(m, 1.02, 0.12, 0.92, { n: 4, ry: -38, elev: 34, fan: 26, len: 0.24, gap: 0.115 });
    // panoramic sights, bearings of the gun cradles, rear stowage
    paint(m, 0.96); turn(m, 0.02, 0.42, [[0.2, H], [0.18, H + 0.1], [0.13, H + 0.12], [0.13, H + 0.2]], { seg: 12, hard: true }); hexOn(m, -0.13, 0.16, -0.12, 0.1, H + 0.2, H + 0.42, 0.42, 0.26, 0.22, { bevel: 0.025 }); m.mat(M.glass, [1.3, 1.35, 1.4]); m.face([[0.162, H + 0.24, 0.5], [0.162, H + 0.24, 0.34], [0.118, H + 0.37, 0.34], [0.118, H + 0.37, 0.5]]);
    paint(m, 0.88); m.save(); m.move(0.05, 0.66, 0); m.rotX(90); turn(m, 0, 0, [[0.44, 0.8], [0.42, 1.04], [0.34, 1.06]], { seg: 16, hard: true }); m.restore();
    paint(m, 1.0); slate(m, -1.3, 0.16, 0.98, 0.56, 0.4, 0.24, 0.022); m.mat(M.metal_paint, '#5d5c52'); at(m, [-1.3, 0.49, 1.22], q => handle(q, 0, 0, 0, 0.18, 0.04), { rx: 90 }); at(m, [-1.3, 0.33, 1.221], q => cross(q, 0.22), { rx: 90 }); at(m, [-1.18, 0.92, 0.84], q => grille(q, 0, 0, 0, 0.56, 0.34, { n: 5, h: 0.035, k: 0.96 }), { rx: 73 }); antenna(m, -1.4, H, 0.62, 2.0);
  });
  hatchBox(turret, -0.62, H, 0, 0.78, 1.16, { h: 0.09, hinge: 'x-', bolts: 0, bevel: 0.03 }); for (const z of [-0.3, 0.3]) { periscope(turret, -0.13, H, z * 1.0, 0, { h: 0.12, w: 0.24 }); hatchBox(turret, -0.62, H + 0.09, z, 0.5, 0.44, { h: 0.025, hinge: null, k: 1.0 }); }
  // folding arm of the search radar, stowage on the rear wall
  paint(turret, 0.93); boxOn(turret, -1.6, H, 0, 0.42, 0.16, 0.86, { bevel: 0.025 }); for (const z of [-0.26, 0.26]) turret.hexa(-1.76, -1.46, -1.74, -1.54, H + 0.1, 1.68, z, 0.1, 0.09, { bevel: 0.015 }); rod(turret, [-1.64, 1.56, -0.34], [-1.64, 1.56, 0.34], 0.1, 0.1, { seg: 10 }); paint(turret, 0.97); rod(turret, [-1.64, 1.6, 0], [-1.64, 1.79, 0], 0.17, 0.14, { seg: 12 });
  at(turret, [-1.87, 0.34, 0], m => { hatchBox(m, 0, 0, 0, 0.42, 1.1, { h: 0.05, hinge: 'x+', bolts: 3 }); }, { rz: 90 }); tarpRoll(turret, -1.98, 0.62, 0, 1.35, 0.12, { tint: TINT.canvas[2] }); paint(turret, 0.85); for (const z of [-0.5, 0.5]) turret.box(-1.95, 0.6, z, 0.26, 0.03, 0.06, { bevel: 0 });

  // --- guns: two armoured cradles with barrels, muzzle velocity sensors near the ends ---
  both(gun, m => {
    paint(m, 1.03); m.extrude([[-1.36, -0.2], [-1.22, -0.31], [0.5, -0.34], [0.92, -0.26], [1.2, -0.15], [1.2, 0.15], [0.92, 0.27], [0.5, 0.33], [-1.0, 0.33], [-1.36, 0.17]], GZ - 0.25, GZ + 0.25, { bevel: 0.05 });
    paint(m, 0.97); slate(m, -0.18, -0.2, GZ + 0.247, 1.02, 0.4, 0.03); m.mat(M.metal_bare, TINT.steel); for (const y of [-0.16, 0.16]) studs(m, [-0.64, y, GZ + 0.277], [0.28, y, GZ + 0.277], 5, [0, 0, 1], 0.02); paint(m, 0.9); slate(m, -0.98, -0.16, GZ + 0.245, 0.4, 0.32, 0.03); slate(m, 0.72, -0.17, GZ + 0.245, 0.3, 0.32, 0.03);
    hatchBox(m, -0.35, 0.33, GZ, 0.9, 0.36, { h: 0.03, hinge: 'z-' }); m.mat(M.metal_bare, TINT.hole).shade(0.3); at(m, [-1.3, -0.05, GZ], q => decal(q, 0, 0.04, 0, 0.18, 0.28), { rz: 90 }); m.shade(1);
    m.save(); m.move(0, 0, GZ); paint(m, 0.93); barrel(m, [[1.18, 0.125], [1.3, 0.12], [1.32, 0.1], [1.72, 0.098], [1.76, 0.08]], { seg: 10, hard: true }); m.mat(M.metal_bare, TINT.gun); barrel(m, [[1.74, 0.078], [2.6, 0.07], [3.58, 0.058]], { seg: 10 }); paint(m, 0.9); barrel(m, [[3.5, 0.06], [3.54, 0.115], [3.68, 0.115], [3.7, 0.095], [3.74, 0.095], [3.76, 0.115], [3.9, 0.115], [3.93, 0.07]], { seg: 10, hard: true }); m.mat(M.metal_bare, TINT.gun); barrel(m, [[3.9, 0.066], [4.1, 0.062]], { seg: 10, bore: 0.03 }); m.restore();
    m.mat(M.metal_paint, '#55564b'); m.tube([[1.2, 0.1, GZ], [1.7, 0.105, GZ], [3.52, 0.075, GZ]], 0.014, { seg: 4, caps: false });
  });

  // side-colour panels on roof and gun cradles, tactical number
  teamPanel(turret, -1.2, H + 0.001, 0, { l: 0.3, w: 0.7 }); both(gun, m => teamPanel(m, -0.33, 0, GZ + 0.278, { l: 0.5, w: 0.22, rx: 90 })); at(gun, [0.14, 0, GZ + 0.278], m => stencil(m, '41', 0.22), { rx: 90 }); at(gun, [0.14, 0, -GZ - 0.278], m => stencil(m, '41', 0.22), { ry: 180, rx: 90 });
  // --- search radar (origin on its axis): curved reflector with rim, ribs and feed horn ---
  paint(radar, 0.92); rod(radar, [0, 0, 0], [0, 0.1, 0], 0.15, 0.12, { seg: 12 }); boxOn(radar, -0.04, 0.1, 0, 0.2, 0.1, 0.62, { bevel: 0.02 });
  const cols = 10, hw = 0.98, cy = 0.42, hh = 0.32, F = (i, t) => { const q = i / cols * 2 - 1, e = Math.pow(1 - Math.pow(Math.abs(q), 5), 0.5) * 0.45 + 0.55, h = hh * e; return [-0.14 + 0.3 * q * q + 0.06 * t * t, cy + t * h, q * hw]; }, N = (i, t) => v3.norm([1, -0.3 * t, -0.6 * (i / cols * 2 - 1)]);
  for (let i = 0; i < cols; i++) for (let j = 0; j < 2; j++) { const t0 = j - 1, t1 = j, a = [F(i, t0), F(i, t1), F(i + 1, t1), F(i + 1, t0)], nn = [N(i, t0), N(i, t1), N(i + 1, t1), N(i + 1, t0)]; paint(radar, 1.04); radar.quadN([a[3], a[2], a[1], a[0]].reverse(), nn.slice(), undefined); paint(radar, 0.9); const o = a.map((q, k) => v3.mad(q, nn[k], -0.035)); radar.quadN([o[3], o[2], o[1], o[0]], [nn[3], nn[2], nn[1], nn[0]].map(q => v3.mul(q, -1)), undefined); }
  const rim = []; for (let i = 0; i <= cols; i++) rim.push(v3.mad(F(i, 1), N(i, 1), -0.017)); for (let i = cols; i >= 0; i--) rim.push(v3.mad(F(i, -1), N(i, -1), -0.017)); paint(radar, 1.0); radar.tube(rim, 0.026, { seg: 4, closed: true });
  paint(radar, 0.88); for (const z of [-0.6, -0.2, 0.2, 0.6]) { const q = 0.3 * (z / hw) ** 2 - 0.14; radar.hexa(q - 0.13, q - 0.03, q - 0.09, q - 0.02, cy - 0.27, cy + 0.27, z, 0.035, 0.035, { bevel: 0 }); } radar.box(-0.16, 0.16, 0, 0.09, 0.09, 1.3, { bevel: 0.01 });
  radar.mat(M.metal_paint, '#6b6c60'); radar.tube([[0.02, 0.14, 0], [0.42, 0.18, 0], [0.56, 0.34, 0]], 0.028, { seg: 5 }); paint(radar, 1.05); radar.hexa(0.46, 0.62, 0.5, 0.6, 0.33, 0.5, 0, 0.34, 0.3, { bevel: 0.015 });
  return {
    parts: { hull, turret, gun, radar }, mounts: { turret: [TX, DY, 0], gun: [0.05, 0.66, 0], radar: [-1.64, 1.79, 0] }, parents: { gun: 'turret', radar: 'turret' },
    muzzles: { main: { part: 'gun', at: [4.1, 0, GZ] }, main2: { part: 'gun', at: [4.1, 0, -GZ] } },
    exhaust: [[-2.42, 1.4, 1.7], [-2.42, 1.4, -1.7]], smokes: [[1.1, 0.25, 1.05, -38], [1.1, 0.25, -1.05, 38]].map(q => ({ part: 'turret', at: q.slice(0, 3), yaw: q[3] })), seats: [], crewed: [], dims: { l: 6.85, w: 3.37, h: 4.03, clear: 0.45 },
  };
}

export const VEHICLES = Object.fromEntries(Object.entries({ leopard2, bradley, stryker, mrap_west: mrapWest, gepard }).map(([id, make]) => [id, () => fineCamo(make())]));
