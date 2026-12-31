// The live picture of one drone in a small window beside the map (ui/dronepanel.js owns the window). The battle is drawn a second time from the place of the drone, small and rarely: at most every second picture and thirty times a second,
// with the shadow map and the smoke shadow that are there already, without ambient shade, bloom and weather. render/dronecam.js gives lens, link and letters.
//   const L = game.ghosts.nose.live        made by DroneCam
//   L.on(canvas, id, w, h)                 shows drone `id` in this 2-D canvas, w x h = its size on the screen in CSS pixels;  L.off() stops and gives the memory back
//   L.hot = 1                              thermal picture;   L.pal = 'white' | 'black' | 'green'
//   L.draw()                               after the finished main picture (ghosts.js after()); does nothing when it is not its turn
//   L.state                                'live' | 'noise' (just lost) | 'none';   L.stats = { tris, calls, ms, gap, w, h }   what the last window picture cost
// WHY IT IS CHEAP: only what stands inside its cone and is larger than a pixel gets into the buffers, everything in a coarse version, a tenth of the grass, half of the leaves. When drawing it takes long, or the automatic quality has gone down (gfx.eased), it is drawn more rarely and smaller by itself.
// The layers keep one set of buffers. They are filled once more here and filled again for the map by the next view.frame(); layers that only fill when the view has moved (plants, props) are told that it has. People get a memory of their own (this.men), because steps and falls go on at another pace here.
import * as THREE from 'three';
import { Eye, Link } from './dronecam.js';
import { alive } from '../ui/flyers.js';
const { min, max, hypot, abs, round, atan2, sqrt } = Math, FAR = { fpv: 230, land: 200, wing: 380 }, clamp = (v, a, b) => v < a ? a : v > b ? b : v, SMALL = new Set(['wire', 'mines', 'sandbags', 'hedgehogs', 'tanktrap', 'twall', 'camonet']);

export class LiveCam {
  constructor(nose) { this.nose = nose; this.g = nose.g; this.game = nose.game; this.id = 0; this.canvas = null; this.state = 'none'; this.stats = { tris: 0, calls: 0, ms: 0, gap: 0, w: 0, h: 0 }; this.hot = 0; this.pal = 'white'; this.out = 0; this.t = this.n = 0; this.men = new Map(); this.borne = new Map(); this.idle = new WeakMap(); this.pf = 0; this.P = new THREE.Vector3(); this.D = new THREE.Vector3(); this.M = new THREE.Matrix4(); }
  on(canvas, id, w, h) { if (this.canvas !== canvas) { this.canvas = canvas; this.ctx = canvas.getContext('2d', { alpha: false }); } this.cw = w; this.ch = h; if (this.id !== id) { this.id = id; this.out = 0; this.last = null; this.men.clear(); this.borne.clear(); if (this.eye) this.eye.id = 0; this.t = 0; } }
  off() { this.canvas = null; this.id = 0; this.last = null; this.state = 'none'; this.g.also = null; this.free(); }
  free() { for (const k of ['rt', 'rh', 'r8']) { this[k]?.depthTexture?.dispose(); this[k]?.dispose(); this[k] = null; } this.size = ''; }
  dispose() { this.off(); this.link?.dispose(); this.link = null; }

  // --- when and how large -------------------------------------------------------------------------------------------------------------------------
  draw() {
    const g = this.g, G = this.game, T = performance.now(); if (!this.canvas || !g?.post?.main || this.bad || !G.view?.people) return; const e = this.id ? G.w.byId.get(this.id) : null, on = !!e && !e.gone && alive(e);
    if (on) { this.last = e; this.out = 0; } else if (this.last) this.out ||= T; if (!on && (!this.out || T - this.out > 1700)) { if (this.state !== 'none') { this.state = 'none'; this.last = null; this.g.also = null; } return; } this.state = on ? 'live' : 'noise'; if (T < this.t) this.t = 0; // a film that is being recorded sets the clock back
    const ez = g.eased || 0, lowQ = !(g.q.msaa > 0), fps = [30, 24, 16, 12][min(3, ez + (lowQ ? 1 : 0))], gap = max(1000 / fps - 3, min(400, this.stats.ms * 7)); this.n++; if (this.wait || this.n < (ez || lowQ ? 3 : 2) || T - this.t < gap && this.t) return; this.stats.gap = this.t ? round(T - this.t) : 0; const dt = this.t ? min(.25, (T - this.t) / 1000) : .03; this.t = T; this.n = 0;
    try { this.picture(on ? e : null, dt); } catch (err) { this.bad = err; this.free(); console.warn('live camera', err); }
  }
  targets(W, H) {
    const g = this.g, key = W + 'x' + H + '/' + g.q.msaa; if (this.size === key) return; this.free(); this.size = key; const o = { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }, d = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter;
    this.rt = new THREE.WebGLRenderTarget(W, H, { ...o, type: THREE.HalfFloatType, depthBuffer: true, depthTexture: d, samples: g.q.msaa }); /* the same samples as the large picture: grass and leaves are made for that */ this.r8 = new THREE.WebGLRenderTarget(W, H, { ...o, type: THREE.UnsignedByteType }); this.buf = new Uint8Array(W * H * 4); this.img = new ImageData(new Uint8ClampedArray(this.buf.buffer), W, H); this.shot = 0;
  }

  // --- one picture ----------------------------------------------------------------------------------------------------------------------------------
  picture(e, dt) {
    const t0 = performance.now(), g = this.g, G = this.game, U = g.U, r = g.renderer, S = g.post.S, nose = this.nose.build(), k = [1, .86, .72, .6][min(3, g.eased || 0)], dpr = min(1.5, g.pixelRatio || 1), W = clamp(round(this.cw * dpr * k / 2) * 2, 160, 640), H = round(W * this.ch / this.cw / 2) * 2, I = r.info.render, c0 = I.calls, n0 = I.triangles; this.targets(W, H); this.eye ||= new Eye(G); this.link ||= new Link(g, G, nose.pass, 150); const E = this.eye;
    if (e) {
      E.look(e, null, dt, W / H); const V = G.view, v = g.view, keep = { fpv: g.fpv, w: g.w, h: g.h, pixelRatio: g.pixelRatio, q: g.q }, was = this.was = { ...v }, u = [U.uPersp.value, U.uPxM.value, U.uHeat.value, S.tDepth.value, S.uPx.value.x, S.uPx.value.y], holes = V.foliage.U.uFdN.value, snow = V.weather.mesh.visible, lids = []; this.P.copy(U.uCamPos.value); this.D.copy(U.uViewDir.value); this.M.copy(S.uInvVP.value);
      try {
        g.w = W; g.h = H; g.pixelRatio = 1; g.q = { ...g.q, grass: min(g.q.grass, .1), scale: 1 }; U.uHeat.value = this.hot ? 1 : 0; E.use(g, H, nose.sky); this.aim(E, H); g.fpv = null; /* so the layers take the circle below and not the whole country */ Object.assign(v, { x: this.x, z: this.z, y: 0, span: this.R / 1.245 }); V.weather.mesh.visible = false; V.foliage.U.uFdN.value = 0; for (const o of V.rock?.halls || []) for (const m of [o.ceil, o.side]) { lids.push([m, m.visible]); m.visible = true; }
        this.units(V, G, min(.1, dt) * (G.paused ? 0 : G.speed || 1)); this.things(V); g.fpv = E.cam; this.plants(V.foliage); V.marks.update(); if (V.fx.ready) V.fx.prepare(1);
        r.setRenderTarget(this.rt); r.setClearColor(0x000000, 1); r.clear(true, true, false); r.render(g.scene, E.cam); S.tDepth.value = this.rt.depthTexture; S.uPx.value.set(1 / W, 1 / H); S.uInvVP.value.copy(E.cam.projectionMatrix).multiply(E.cam.matrixWorldInverse).invert(); r.setRenderTarget(this.rt); if (g.fxScene.children.length) g.effects(E.cam);
        this.src = this.rt.texture; if (this.hot) { this.rh ||= new THREE.WebGLRenderTarget(W, H, { type: THREE.UnsignedByteType, depthBuffer: false }); nose.th.pass(this.rt.texture, this.rt.depthTexture, E.cam, this.rh, { w: W, h: H, pal: this.pal, t: t0 / 1000 }); this.src = this.rh.texture; } this.shot = 1; this.isHot = !!this.hot;
      } finally {
        nose.sky.hide(); Object.assign(g, keep); Object.assign(v, was); [U.uPersp.value, U.uPxM.value, U.uHeat.value, S.tDepth.value] = u; S.uPx.value.set(u[4], u[5]); U.uCamPos.value.copy(this.P); U.uViewDir.value.copy(this.D); S.uInvVP.value.copy(this.M); V.foliage.U.uFdN.value = holes; V.weather.mesh.visible = snow; for (const [m, on] of lids) m.visible = on;
        const F = V.foliage; F.key = ''; if (F.cover) F.cover.key = F.cover.crops.key = F.cover.stones.key = ''; if (F.herbs) F.herbs.key = ''; V.props.last = '';
      }
    }
    if (!this.shot) { r.setRenderTarget(null); return; } this.link.draw(E, e, null, { src: this.src, depth: this.rt.depthTexture, w: W, h: H, hot: this.isHot, out: this.out, target: this.r8 }); r.setRenderTarget(null); this.read(r, W, H); const s = this.stats; s.w = W; s.h = H; s.calls = I.calls - c0; s.tris = I.triangles - n0; const ms = performance.now() - t0; s.ms = s.ms ? s.ms * .85 + ms * .15 : ms;
  }
  // The pixels come back when the graphics card is done, one or two pictures later; until then nothing new is drawn
  read(r, W, H) {
    const { r8, buf, img, canvas, ctx } = this, put = () => { this.wait = 0; if (this.canvas !== canvas || this.buf !== buf) return; if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; } ctx.putImageData(img, 0, 0); this.seen = performance.now(); }; this.wait = 1; let p; try { p = r.readRenderTargetPixelsAsync?.(r8, 0, 0, W, H, buf); } catch { p = null; }
    if (p?.then) p.then(put, () => { this.wait = 0; }); else { r.readRenderTargetPixels(r8, 0, 0, W, H, buf); put(); }
  }

  // --- what gets into it ------------------------------------------------------------------------------------------------------------------------------
  // Circle on the ground and cone of the camera. see(x, y, z, r): does a thing of radius r there cover at least a pixel of the picture?
  aim(E, H) {
    const { f, u, s, h } = E, c = E.cam.position, asp = E.cam.aspect, far = this.far = E.k === 'recon' ? clamp(E.gd * 2.2 + 40, 120, 520) : FAR[E.k] || 230, flat = hypot(f.x, f.z), l = far * flat / 2; this.x = c.x + (flat > .01 ? f.x / flat : 0) * l; this.z = c.z + (flat > .01 ? f.z / flat : 0) * l; this.R = l + E.gd * h * asp + 16; if (this.R > far) this.R = far; this.g.also = { x: this.x, z: this.z, r: this.R }; const px = H / (2 * h), w = h * asp, kx = sqrt(1 + w * w), ky = sqrt(1 + h * h);
    this.see = (x, y, z, r) => { const a = x - c.x, b = z - c.y, d = y - c.z, D = a * f.x + b * f.y + d * f.z; if (D < -r || D > far + r) return false; if (D > r && px * r * 2 < D * 1.1) return false; return abs(a * s.x + b * s.y + d * s.z) < max(0, D) * w + r * kx && abs(a * u.x + b * u.y + d * u.z) < max(0, D) * h + r * ky; };
  }
  units(V, G, dt) {
    const { w } = G, k = G.alpha ?? 1, tick = w.tick, known = V.see, see = this.see, c = this.eye.cam.position, { veh, str, flags } = V, m = this.was, big = (e, R) => (e.x - m.x) ** 2 + (e.y - m.z) ** 2 < R * R, A = veh.reach, B = str.reach; veh.begin(0); str.begin(0); flags.begin(); V.spans(tick, k); // what the large picture has just moved stands still here, all the rest goes on
    for (const v of w.veh) if (!v.gone && see(v.x, v.y, v.h + 1, (v.box?.[0] || 5) + 1)) { veh.dt = big(v, A) ? 0 : dt; veh.vehicle(v, tick, k, { show: known(v) || v.dead }); } for (const p of w.air?.planes || []) if (!p.gone && p.id !== this.id && see(p.x, p.y, p.h, p.small ? 2 : 12)) { veh.dt = big(p, A) ? 0 : dt; V.plane(p, tick, k); } for (const c of w.air?.crates || []) if (see(c.x, c.y, c.h ?? 0, 6)) V.crate(c, k); for (const c of w.supply?.boxes || []) if ((G.team < 0 || c.team === G.team || w.visible(G.team, c.x, c.y)) && see(c.x, c.y, w.map.hAt(c.x, c.y), 1.2)) V.crate(c, k);
    for (const d of w.drones?.list || []) if (d.id !== this.id && !d.gone && see(d.x, d.y, d.h, .8)) { veh.dt = big(d, A) ? 0 : dt; veh.drone(d, tick, k, { show: known(d) }); } for (const o of V.fxl?.fl?.values() || []) if (o.L && !o.dead && see(o.x, o.z, o.y, 1.4) && hypot(o.x - c.x, o.y - c.y, o.z - c.z) > .5) veh.thing(o.L[0], o.x, o.y, o.z, { yaw: -atan2(o.dz, o.dx), pitch: o.pit, roll: o.t * 2, s: o.s || 1, side: o.side });
    for (const s of w.str) { if (s.gone || !see(s.x, s.y, (s.z ?? 0) + 2, SMALL.has(s.kind) ? 1.6 : hypot(s.hx, s.hy) + 3)) continue; const own = known(s); str.dt = big(s, B) ? 0 : dt; str.draw(s, { show: own || s.known?.[G.team], tick, alpha: k }); V.flagOf(s, own); } str.dt = 0; V.remains(tick, k); V.chutes(tick, k); flags.capture(w.game.flags || [], w); veh.end(); str.end(); flags.end();
    const P = V.people, keep = [P.men, P.frame, P.marks, P.borne, P.dead, P.shown], dead = P.dead; P.men = this.men; P.frame = this.pf; P.marks = null; P.borne = this.borne; P.dead = dead.map(d => d.t >= 6 || this.idle.get(d) === d.t ? d : { ...d, t: 6 }); // who falls in both pictures is moved by the large one only
    try { P.draw(w, { tick, alpha: k, dt, team: G.team, under: false, show: (s, gone) => s.mode !== 4 && see(s.x, s.y, s.h + .8, 1.1) && (gone || known(s) || s.state === 2) }); } finally { this.pf = P.frame; [P.men, P.frame, P.marks, P.borne, P.dead, P.shown] = keep; for (const d of dead) if (d.t < 6) this.idle.set(d, d.t); }
  }
  things(V) { const P = V.props, h = P.hide, map = this.game.w.map, own = Object.hasOwn(P, 'hide'); V.houses.update(); P.hide = (x, y) => h?.call(P, x, y) || !this.see(x, y, map.hAt(x, y) + 1, 3); P.last = ''; try { P.update(); } finally { if (own) P.hide = h; else delete P.hide; } }
  plants(F) { const fill = F.fill, all = F.budget; F.budget = () => { F.U.uLod.value = .8; }; F.fill = (a, b, L, shadow, px, cp) => { if (shadow) return; fill.call(F, a, b, L.filter(c => c.d - c.r < this.far), shadow, px, cp); }; F.key = ''; try { F.collect(); } finally { delete F.budget; delete F.fill; if (F.budget !== all) F.budget = all; if (F.fill !== fill) F.fill = fill; } F.push(); F.cover?.update(); F.herbs?.update(); }
}
