// The view over the battlefield: true isometric (pitch 35.264, yaw 45 + n * 90), gliding zoom toward the cursor, quarter turns, edge scrolling, flying to a place, following units, saved views, shake.
// All projection maths of the page lives here and needs no WebGL: cam.project(x, y, h) -> [px, py] CSS pixels, cam.ground(px, py) -> { x, y, h } on the terrain.
//   const cam = new Camera(gfx, map, settings.cam);  cam.resize(w, h);   the live object of settings.js: { reduced, shake, pan, zoom, edge, push, zoomTo }, speeds as factors (1 = as tuned)
//   every frame: cam.update(dt, { x: -1..1, y: -1..1 })   (it also calls gfx.setView)
//   cam.set({ x, y, span, yaw })  at once, x / y = ground point in the middle of the picture;  cam.fly(x, y, { span })  glide there;  cam.turn(+1 | -1);  cam.zoom(steps, px, py)
//   cam.follow(() => [x, y] | null);  cam.store(1) / cam.recall(1);  cam.shake(0..1);  cam.corners() ground outline of the picture (minimap frame)
// span = metres from the top to the bottom of the picture, measured on the screen plane (same meaning as gfx.view.span).
const RAD = Math.PI / 180, PITCH = 35.264, SP = Math.sin(PITCH * RAD), CP = Math.cos(PITCH * RAD), COT = CP / SP, S2 = Math.SQRT1_2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const NEAR_W = 14; // the closest view shows 14 m from left to right: a standing man is about a fifth of the picture height

export class Camera {
  constructor(gfx, map, settings = null) {
    this.gfx = gfx; this.map = map; this.st = settings || {}; this.w = gfx?.w || 1280; this.hpx = gfx?.h || 720; this.x = this.y = map.size / 2; this.h = 0; this.yaw = 45; this.yawTo = 45; this.span = this.spanTo = 90; this.vx = this.vy = 0; this.ax = this.ay = null; // ax, ay = pixel the zoom holds on to
    this.trip = null; this.lock = null; this.views = {}; this.quake = 0; this.quakeT = 0; this.sx = this.sy = 0; this.ver = 0; this.trig(); this.at(map.size / 2, map.size / 2);
  }
  get reduced() { return !!this.st.reduced; } // no gliding, no shake: the view jumps
  get k() { return this.hpx / this.span; } // CSS pixels per metre
  get viewW() { return this.span * this.w / this.hpx; }
  get minSpan() { return NEAR_W * this.hpx / this.w; }
  get maxSpan() { const s = this.map.size, p = this.sheet; return Math.max(s * 2 * S2 * SP * (p ? 1.25 : 1.12), s * 2 * S2 * (p ? 1.2 : 1.06) * this.hpx / this.w); } // the whole battlefield; sheet = the paper map with its frame (render/warmap.js: 9.4 % of the edge on every side) and a strip of table around it
  trig() { this.ca = Math.cos(this.yaw * RAD); this.sa = Math.sin(this.yaw * RAD); }
  resize(w, h) { this.w = Math.max(2, w); this.hpx = Math.max(2, h); this.spanTo = clamp(this.spanTo, this.minSpan, this.maxSpan); this.span = clamp(this.span, this.minSpan, this.maxSpan); this.limit(); this.apply(); }

  // --- projection --------------------------------------------------------------------------------------------------
  project(x, y, h = 0) { const k = this.hpx / this.span, dx = x - this.x, dy = y - this.y; return [this.w / 2 + (dx * this.sa - dy * this.ca) * k, this.hpx / 2 + ((dx * this.ca + dy * this.sa) * SP - (h - this.h) * CP) * k]; }
  px(x, y) { return this.w / 2 + ((x - this.x) * this.sa - (y - this.y) * this.ca) * this.hpx / this.span; }
  py(x, y, h) { return this.hpx / 2 + (((x - this.x) * this.ca + (y - this.y) * this.sa) * SP - (h - this.h) * CP) * this.hpx / this.span; }
  // Pixel -> point on the level plane at height h
  plane(px, py, h = this.h) { const k = this.hpx / this.span, u = (px - this.w / 2) / k, v = ((py - this.hpx / 2) / k + (h - this.h) * CP) / SP; return [this.x + u * this.sa + v * this.ca, this.y - u * this.ca + v * this.sa]; }
  // Pixel -> point on the terrain. Walks the sight line from high to low, so a hill in front wins over the valley behind it.
  // deep = metres below the surface on which the pointer lands: the floor of the tunnels while the view below is open
  ground(px, py) {
    const m = this.map, d = this.deep || 0, hi = (this.hMax ?? (this.hMax = this.range()[1])) - d, lo = this.hMin - d, f = z => { const [x, y] = this.plane(px, py, z); return [x, y, (this.surface ? this.surface(x, y) : m.hAt(x, y)) - d]; }; /* surface: mountains closed over their halls or cut open (render/mountain.js) */ let a = hi + .5, b = lo - .5, p = f(a); if (p[2] >= a) return { x: p[0], y: p[1], h: p[2] };
    const n = Math.max(2, Math.ceil((a - b) / 1.5)); let z = a; for (let i = 1; i <= n; i++) { const q = a + (b - a) * i / n, c = f(q); if (c[2] >= q) { b = q; break; } z = q; p = c; } a = z; for (let i = 0; i < 14; i++) { const q = (a + b) / 2, c = f(q); if (c[2] >= q) b = q; else a = q; } p = f((a + b) / 2); return { x: p[0], y: p[1], h: p[2] };
  }
  range() { let a = 1e9, b = -1e9; for (const v of this.map.H) { if (v < a) a = v; if (v > b) b = v; } this.hMin = a; return [a, b]; }
  center() { return this.ground(this.w / 2, this.hpx / 2); }
  corners() { return [[0, 0], [this.w, 0], [this.w, this.hpx], [0, this.hpx]].map(([a, b]) => this.plane(a, b)); }
  sees(x, y, h = 0, rim = 0) { const [a, b] = this.project(x, y, h); return a > -rim && b > -rim && a < this.w + rim && b < this.hpx + rim; }
  // Size of a ground circle of radius r: [half width, half height] in pixels (the 1 : 0.577 ellipse of the isometric view)
  disc(r) { const k = this.hpx / this.span; return [r * k, r * k * SP]; }
  // World direction (radians) of a drag on the screen
  heading(dx, dy) { const v = dy / SP; return Math.atan2(-dx * this.ca + v * this.sa, dx * this.sa + v * this.ca); }

  // --- moving ------------------------------------------------------------------------------------------------------
  // Puts a ground point into the middle of the picture. The reference plane moves to its height, so quarter turns pivot on what the player looks at.
  at(x, y) { this.h = this.map.hAt(clamp(x, 0, this.map.size), clamp(y, 0, this.map.size)); this.x = x; this.y = y; }
  // Same picture, other reference height (only the numbers change)
  anchor() { const c = this.center(), v = (c.h - this.h) * COT; this.x += v * this.ca; this.y += v * this.sa; this.h = c.h; }
  set({ x, y, span, yaw } = {}) { this.trip = this.lock = null; this.vx = this.vy = 0; if (yaw !== undefined) { this.yaw = this.yawTo = yaw; this.trig(); } if (span !== undefined) this.span = this.spanTo = clamp(span, this.minSpan, this.maxSpan); if (x !== undefined) this.at(x, y ?? this.y); this.ax = null; this.limit(); this.apply(); }
  fly(x, y, { span, time, wait = 0, ok } = {}) { /* wait: stays that many seconds first, any move of the player calls it off, and so does ok() === false */ const c = this.center(), d = Math.hypot(c.x - x, c.y - y); this.lock = null; this.vx = this.vy = 0; if (span) span = clamp(span, this.minSpan, this.maxSpan); if (this.reduced && !wait || d < .5 && !span) { this.set({ x, y, span: span || this.spanTo }); return; } this.anchor(); this.ax = null; this.trip = { t: -wait, T: this.reduced ? .01 : time ?? clamp(.2 + d / this.viewW * .1, .24, .55), x0: this.x, y0: this.y, x, y, s0: this.span, s1: span || this.spanTo, ok }; if (!wait) this.spanTo = this.trip.s1; }
  turn(n) { if (this.yaw === this.yawTo) this.anchor(); this.yawTo += n * 90; if (this.reduced) { this.yaw = this.yawTo; this.trig(); this.limit(); } }
  zoom(steps, px = this.w / 2, py = this.hpx / 2) { if (this.st.zoomTo === false) { px = this.w / 2; py = this.hpx / 2; } this.trip = null; this.spanTo = clamp(this.spanTo * Math.pow(1.25, steps * (this.st.zoom ?? 1)), this.minSpan, this.maxSpan); this.ax = px; this.ay = py; }
  // Pulls the ground with the pointer (middle button, finger)
  grab(dx, dy) { const k = this.k, u = -dx / k, v = -dy / k / SP; this.trip = this.lock = null; this.vx = this.vy = 0; this.x += u * this.sa + v * this.ca; this.y += -u * this.ca + v * this.sa; this.limit(); }
  follow(fn) { this.lock = fn; this.trip = null; }
  store(i) { const c = this.center(); this.views[i] = { x: c.x, y: c.y, span: this.spanTo, yaw: this.yawTo }; }
  recall(i) { const v = this.views[i]; if (!v) return false; const n = Math.round((v.yaw - this.yawTo) / 90); this.fly(v.x, v.y, { span: v.span }); if (n % 4) this.turn(((n % 4) + 5) % 4 - 1 || 2); return true; }
  // Only the very biggest blasts shake the picture. The overlay and the interface stay still, so text remains readable.
  shake(k) { k *= this.st.shake ?? 1; if (k <= 0 || this.reduced) return; this.quake = Math.max(this.quake * Math.exp(-this.quakeT * 5.5), clamp(k, 0, 1)); this.quakeT = 0; }

  // The middle of the picture stays over the map; when more than the map fits, it is centred.
  limit() {
    const s = this.map.size, k = this.k, R = s * S2, RV = s * S2 * SP, room = (half, view) => { const q = Math.min(1, view / (half * 1.05)); return half * (1 - q * q); }, mu = room(R, this.w / 2 / k), mv = room(RV, this.hpx / 2 / k), c = s / 2, v0 = (0 - this.h) * COT; // compare on the plane h = 0
    let dx = this.x + v0 * this.ca - c, dy = this.y + v0 * this.sa - c; let u = dx * this.sa - dy * this.ca, v = (dx * this.ca + dy * this.sa) * SP; u = clamp(u, -mu, mu); v = clamp(v, -mv, mv);
    const q = Math.abs(u) / R + Math.abs(v) / RV; if (q > 1) { u /= q; v /= q; } dx = u * this.sa + v / SP * this.ca; dy = -u * this.ca + v / SP * this.sa; this.x = c + dx - v0 * this.ca; this.y = c + dy - v0 * this.sa;
  }
  update(dt, pan = null) {
    dt = Math.min(dt, .1); const px = pan?.x || 0, py = pan?.y || 0, sp = this.span * .95 * (this.st.pan ?? 1), a = 1 - Math.exp(-dt * 15), tx = px * sp, ty = py * sp; this.vx += (tx - this.vx) * a; this.vy += (ty - this.vy) * a; if (!px && !py && Math.hypot(this.vx, this.vy) < sp * .01) this.vx = this.vy = 0;
    if (px || py) this.trip = this.lock = null;
    if (this.yaw !== this.yawTo) { const d = this.yawTo - this.yaw, st = Math.max(Math.abs(d) * 13, 95) * dt; this.yaw = Math.abs(d) <= st ? this.yawTo : this.yaw + Math.sign(d) * st; if (this.yaw === this.yawTo) this.yaw = this.yawTo = ((this.yawTo % 360) + 360) % 360; this.trig(); }
    if (this.trip?.t < 0) { const t = this.trip; t.t += dt; if (t.ok && !t.ok()) this.trip = null; else if (t.t >= 0) this.spanTo = t.s1; } else if (this.trip) { const t = this.trip; t.t += dt; const q = ease(clamp(t.t / t.T, 0, 1)); this.x = t.x0 + (t.x - t.x0) * q; this.y = t.y0 + (t.y - t.y0) * q; this.span = t.s0 * Math.pow(t.s1 / t.s0, q); if (t.t >= t.T) { this.at(t.x, t.y); this.span = t.s1; this.trip = null; } }
    else {
      if (this.span !== this.spanTo) { const b = this.ax === null ? null : this.plane(this.ax, this.ay); const r = Math.log(this.spanTo / this.span), q = Math.abs(r) < .0008 || this.reduced ? 1 : 1 - Math.exp(-dt * 9.5); this.span = q === 1 ? this.spanTo : this.span * Math.exp(r * q); if (b) { const c = this.plane(this.ax, this.ay); this.x += b[0] - c[0]; this.y += b[1] - c[1]; } }
      if (this.lock) { const p = this.lock(); if (!p) this.lock = null; else { const q = 1 - Math.exp(-dt * 7), c = this.center(); this.x += (p[0] - c.x) * q; this.y += (p[1] - c.y) * q; } }
      if (this.vx || this.vy) { const u = this.vx * dt, v = this.vy * dt / SP; this.x += u * this.sa + v * this.ca; this.y += -u * this.ca + v * this.sa; }
    }
    this.limit(); if (this.quake) { this.quakeT += dt; const e = this.quake * Math.exp(-this.quakeT * 5.5), w = this.quakeT * 21; if (e < .02) { this.quake = 0; this.sx = this.sy = 0; } else { this.sx = Math.sin(w * .83 + .6) * e * this.span * .009; this.sy = Math.cos(w) * e * this.span * .021; } } this.apply();
  }
  apply() { this.ver++; const g = this.gfx; if (!g) return; const v = this.sy / SP; g.setView({ x: this.x + this.sx * this.sa + v * this.ca, z: this.y - this.sx * this.ca + v * this.sa, y: this.h, span: this.span, yaw: this.yaw, pitch: PITCH }); }
}
