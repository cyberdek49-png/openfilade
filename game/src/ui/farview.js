// The view from high above, with the real battle in the picture up to the whole map: what stands there is too small to be told apart, so from about 5 pixels per metre on every unit has a small mark in the colour of its side, units that stand close together share one with their number (a click takes them all), places have their names in light letters.
// Part of ui/overlay.js (mixed into its prototype): pins = 0..1 how far these marks have taken over from the badges, far = the same or the paper map (setting 'far'), whichever is stronger.
// Nothing here may cover the fight: a mark stands beside the spot it means, on a tip that points there, and is as small as a sign can be that is still read at a glance.
import { t, num, clock, nameOfKind } from './text.js';
import { placeNames } from './places.js';
import { local } from './placewords.js';
import { sideHex } from '../render/warmap.js';
const { PI, max, min, abs, ceil } = Math, TAU = PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, ON = 4.9, OFF = 5.4, FADE = .22; // pixels per metre at which the marks come and go, seconds
const mix = (h, k, to = 0) => { const n = parseInt(h.slice(1), 16), f = v => Math.round(v + (to - v) * k); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; };
const EDGE = 'rgba(5,8,13,.9)', INK = '#f8f5ec', TONES = { own: ['#3a82dc', '#1d559f'], ally: ['#6f9dc6', '#3f688f'], foe: ['#e2503c', '#a62a19'] }, toneOf = h => TONES[h] ||= [mix(h, .08), mix(h, .4)];

// Seven signs, drawn for a height of ten pixels: large parts, no lines. Box 20 x 12
const P2 = typeof Path2D === 'undefined' ? null : s => new Path2D(s), SIGN = {
  men: 'M6.3 4.3C6.3 1.7 7.9.3 10 .3s3.7 1.4 3.7 4h.9v1.1H5.4V4.3zM7.6 6.2h4.8c-.2 1.1-1 1.8-2.4 1.8s-2.2-.7-2.4-1.8zM3.6 12c0-2.5 1.5-3.7 3.8-4.1.7.7 1.5 1.1 2.6 1.1s1.9-.4 2.6-1.1c2.3.4 3.8 1.6 3.8 4.1z',
  armour: 'M.9 7.5h17.2l1.3 1.5-2 2.8H2.9L.5 9.2zM5.2 2.8h7l1.5 1.1h6.1v1.5h-5.9v1.3H3.9V4.3z',
  wheels: 'M1 3.8L3.8 1h4.9v3h10.5v5.2h-1.3a2.5 2.5 0 0 0-4.8 0H7.7a2.5 2.5 0 0 0-4.8 0H1zM5.3 8.2a1.9 1.9 0 1 1 0 3.8 1.9 1.9 0 0 1 0-3.8zM15.5 8.2a1.9 1.9 0 1 1 0 3.8 1.9 1.9 0 0 1 0-3.8z',
  gun: 'M8.7 6.1L18.5.3l1 1.7-9.3 5.6zM7.4 5.7a3.1 3.1 0 1 1 0 6.2 3.1 3.1 0 0 1 0-6.2zM4.2 8.3l.3 1.9L.5 12v-1.9z',
  air: 'M2.6.5h15.8v1.2h-7.2v1.2c3.7.1 6 1.7 6 4 0 1.7-1.1 2.7-3.1 2.7H8.9C7.2 9.6 6 8.6 5.6 7.2L1.5 6.4.9 8H0V3.2h1l1 1.6 4.4.2c.8-1.2 2-1.9 3.5-2.1V1.7H2.6zM6.9 10.7h9.2v1.2H6.9z',
  drone: 'M4.4.4a2.4 2.4 0 0 1 2.3 3l2 1.1h2.6l2-1.1a2.4 2.4 0 1 1 1 1.5l-2 1.1 2 1.1a2.4 2.4 0 1 1-1 1.5l-2-1.1H8.7l-2 1.1a2.4 2.4 0 1 1-1-1.5l2-1.1-2-1.1A2.4 2.4 0 1 1 4.4.4z',
  base: 'M10 .4L19 5.6v1.3h-1.5V12h-5V8h-5v4h-5V6.9H1V5.6z',
}, PATH = {};
const sign = k => PATH[k] ||= P2?.(SIGN[k]);
// What a unit is, seen from high above
export const family = e => { const d = e.def; if (!e.isVeh) return e.kind === 'mortar' ? 'gun' : 'men'; return d.cls === 'heli' ? 'air' : d.cls2 === 'drone' ? 'drone' : d.cls2 === 'art' ? 'gun' : d.cls === 'trk' && d.guns?.length ? 'armour' : 'wheels'; };
const RANK = { armour: 6, air: 5, gun: 4, wheels: 3, men: 2, drone: 1 }; // when a group has as many of one as of the other
export const chiefOf = L => { const n = {}; for (const o of L) { const k = family(o.e); n[k] = (n[k] || 0) + 1; } return Object.keys(n).sort((a, b) => n[b] - n[a] || RANK[b] - RANK[a])[0]; };

export const FARVIEW = {
  // Once for every picture. By time and not by zoom, so that a view that stands still never shows both kinds half
  pinning(dt) {
    const g = this.game, G = g.ghosts, sheet = !!G?.war?.wants || this.f > 0, k = g.cam.k / this.u, on = this.pinned = !sheet && !this.low && (G?.away || 0) > 0 && k < (this.pinned ? OFF : ON), q = this.calm ? 1 : dt / FADE; this.pins = sheet ? 0 : clamp((this.pins || 0) + (on ? q : -q), 0, 1); this.far = max(this.f, this.pins);
  },
  // One mark. x, y = the spot it means. o: fam, col (own | ally | foe | colour), foe, n number of units, sel, hot, group, dot, hurt (own wounded), hp (-1 = not shown), a, ghost (last seen here), bare (no tip). Gives its box
  pin(x, y, o) {
    const c = this.ctx, u = this.u, q = v => this.q(v), n = o.n || 0, W = q((n > 9 ? 40 : n ? 32.5 : 23) * u + (o.foe && n ? 6.5 * u : 0)), H = q((n ? 16.5 : 15) * u), T = o.bare ? 0 : q(4.4 * u), X = q(x - W / 2), Y = q(y - T - H), M = X + W / 2, b = o.foe ? 4.6 * u : 0, r = o.foe ? 0 : 2.6 * u, w = 3.4 * u, tone = toneOf(o.col), L = this.lw(1), bar = o.hp >= 0;
    const shape = (i = 0) => { const l = X + i, R = X + W - i, a = Y + i, e = Y + H - i, m = Y + H / 2; c.beginPath(); c.moveTo(l + b + r, a); c.lineTo(R - b - r, a); if (o.foe) c.lineTo(R, m); else c.arcTo(R, a, R, a + r, r); c.lineTo(R - b, e - r); if (!o.foe) c.arcTo(R, e, R - r, e, r); if (T) { c.lineTo(M + w - i, e); c.lineTo(M, e + T - i * .6); c.lineTo(M - w + i, e); } c.lineTo(l + b + r, e); if (o.foe) c.lineTo(l, m); else { c.arcTo(l, e, l, e - r, r); c.lineTo(l, a + r); c.arcTo(l, a, l + r, a, r); } c.closePath(); };
    c.save(); c.globalAlpha = o.a ?? 1; c.lineJoin = 'round'; shape(); if (o.ghost) { c.fillStyle = 'rgba(16,12,12,.42)'; c.fill(); c.setLineDash([3 * u, 2.2 * u]); c.strokeStyle = tone[0]; c.lineWidth = this.lw(1.3); shape(c.lineWidth / 2); c.stroke(); c.setLineDash([]); } else {
      if (o.sel) { c.strokeStyle = EDGE; c.lineWidth = 6 * u; c.stroke(); c.strokeStyle = '#ffffff'; c.lineWidth = 3.8 * u; c.stroke(); } else { c.strokeStyle = EDGE; c.lineWidth = 2.6 * u; c.stroke(); }
      const g = c.createLinearGradient(0, Y, 0, Y + H); g.addColorStop(0, o.hot ? '#ffffff' : tone[0]); g.addColorStop(o.hot ? .001 : 1, o.hot ? tone[0] : tone[1]); if (o.hot) g.addColorStop(1, tone[0]); c.fillStyle = g; c.fill(); shape(L / 2); c.strokeStyle = o.hot ? 'rgba(255,255,255,.85)' : 'rgba(255,255,255,.3)'; c.lineWidth = L; c.stroke();
    }
    // sign, beside it the number
    const h = (n ? 10.2 : 9.6) * u * (bar ? .86 : 1), s = h / 12, sx = n ? X + b * .8 + 3.2 * u : M - 10 * s, sy = Y + (H - h) / 2 - (bar ? 1.2 * u : 0), P = sign(o.fam); if (P) { c.save(); c.translate(q(sx), q(sy)); c.scale(s, s); c.fillStyle = INK; c.globalAlpha *= o.ghost ? .6 : 1; c.fill(P); c.restore(); }
    if (n) { this.font(12.4, 750); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffffff'; c.fillText(n, (sx + 20 * s + X + W - b * .8) / 2 - .2 * u, Y + H / 2 + .7 * u - (bar ? 1.2 * u : 0)); }
    if (bar) { const l = X + max(b, 2.6 * u), e = X + W - max(b, 2.6 * u), y1 = q(Y + H - 3.4 * u), h1 = this.lw(1.7); c.fillStyle = 'rgba(4,8,14,.6)'; c.fillRect(l, y1, e - l, h1); c.fillStyle = o.hp < .35 ? '#ffb09c' : '#ffffff'; c.fillRect(l, y1, max(L, q((e - l) * clamp(o.hp, 0, 1))), h1); }
    if (o.dot) { c.beginPath(); c.arc(X + W - 1.2 * u, Y + 1.2 * u, 2.7 * u, 0, TAU); c.fillStyle = o.dot; c.fill(); c.strokeStyle = EDGE; c.lineWidth = this.lw(1); c.stroke(); }
    if (o.hurt) { /* somebody of ours lies wounded there */ const z = 3.5 * u, a = X + W + 1.5 * u, e = Y + H - 2 * u; c.beginPath(); c.arc(a, e, z + 1.1 * u, 0, TAU); c.fillStyle = 'rgba(9,9,10,.9)'; c.fill(); c.fillStyle = '#ffffff'; c.fillRect(a - z * .72, e - z * .26, z * 1.44, z * .52); c.fillRect(a - z * .26, e - z * .72, z * .52, z * 1.44); }
    if (o.group >= 0) { const z = q(9.6 * u), a = q(X - 5 * u), e = q(Y - 5 * u); c.fillStyle = '#0a0b0d'; c.fillRect(a, e, z, z); c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = L; c.strokeRect(a + L / 2, e + L / 2, z - L, z - L); this.font(7.8, 700); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText(o.group, a + z / 2, e + z / 2 + .5 * u); }
    c.restore(); return { x: X, y: Y, w: W, h: H + T };
  },
  // Light letters with a dark edge: they are read on snow, sand and forest alike
  word(s, x, y, px, { sp = .1, w = 650, col = INK, align = 'center', a = 1 } = {}) { const c = this.ctx, u = this.u; this.font(px, w, sp); c.textAlign = align; c.textBaseline = 'middle'; c.lineJoin = 'round'; const o = c.globalAlpha, X = align === 'center' ? x + px * sp * u / 2 : x; c.globalAlpha = o * a; c.strokeStyle = 'rgba(6,8,12,.5)'; c.lineWidth = 4.6 * u; c.strokeText(s, X, y); c.strokeStyle = 'rgba(6,8,12,.92)'; c.lineWidth = 2.6 * u; c.strokeText(s, X, y); c.fillStyle = col; c.fillText(s, X, y); c.globalAlpha = o; return c.measureText(s).width; },
  // Villages, flags with the circle in which they are taken, bases
  farSigns(f) {
    const g = this.game, w = g.w, m = w.map, cam = g.cam, u = this.u, c = this.ctx, mode = this.opt('labels', 'all'), out = (x, y, a, b) => x < -a || y < -b || x > this.w + a || y > this.h + b; if (mode === 'off') return; c.save(); c.globalAlpha = f; const P = g.input?.p;
    for (const [x, y, s, r] of this.villages()) { const [px, py] = cam.project(x, y, m.hAt(x, y)); if (!out(px, py, 90 * u, 20 * u)) this.word(s, px, py + min(r * cam.k * .5, 26 * u), 9.4, { sp: .16, w: 600, a: .82 }); }
    for (const q of w.game.flags || []) {
      const h = m.hAt(q.x, q.y), [px, py, a, b] = this.ell(q.x, q.y, h, this.ringOf(q), 13), act = q.k > 0 && q.by !== q.owner && q.by >= 0, col = q.owner < 0 ? '#ece6d4' : this.sideCol(q.owner); if (out(px, py, a + 110 * u, b + 60 * u)) continue;
      for (const [s, l] of [['rgba(6,8,12,.55)', 3.6], [col, 1.7]]) { c.beginPath(); c.ellipse(px, py, a, b, 0, 0, TAU); c.strokeStyle = s; c.lineWidth = l * u; c.stroke(); } if (act) { c.beginPath(); c.ellipse(px, py, a, b, 0, -PI / 2, -PI / 2 + TAU * clamp(q.k, 0, 1)); c.strokeStyle = this.sideCol(q.by); c.lineWidth = 4 * u; c.stroke(); }
      // letter on a square that stands on its corner, then the name
      const nm = this.placeName(q), y = py + b + 13 * u, s = 6.6 * u; this.font(12, 650, .12); const W = c.measureText(nm).width, l = px - (W + 21 * u) / 2, dx = this.q(l + 7 * u), dy = this.q(y); c.save(); c.translate(dx, dy); c.rotate(PI / 4); c.beginPath(); c.rect(-s, -s, s * 2, s * 2); c.strokeStyle = 'rgba(6,8,12,.85)'; c.lineWidth = 3.4 * u; c.stroke(); c.fillStyle = q.owner < 0 ? '#1b1c1f' : col; c.fill(); c.strokeStyle = act && (this.real * 2 % 1) < .5 ? this.sideCol(q.by) : 'rgba(255,255,255,.9)'; c.lineWidth = 1.3 * u; c.stroke(); c.restore(); this.font(9.4, 750); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = q.owner < 0 ? '#ffffff' : '#0a0b0d'; c.fillText(q.name || 'ABCDEFG'[q.id] || '', dx, dy + .6 * u); this.word(nm, l + 21 * u, y, 12, { sp: .12, align: 'left' });
      if (act) this.chip(px, py - b - 13 * u, [{ i: 'flag', c: this.sideCol(q.by) }, { s: q.fight || !q.left ? '!' : clock(ceil(q.left)), k: 'num', c: this.sideCol(q.by) }]); const val = g.me >= 0 ? w.eco?.value(g.me, q.x, q.y) : 0; if (val && P?.inside && P.px >= l - 6 * u && P.px <= l + W + 27 * u && abs(P.py - y) < 11 * u) this.chip(px, y + 22 * u, [{ i: 'supply', c: '#d8c79b' }, { s: t('flag.loadTip', { n: num(val) }), k: 'txt', c: '#e9e4d6' }]); // pointing at the name tells what it is worth
    }
    const crowd = w.players.length > 8, B = [], fits = (x, y, l) => { if (B.some(q => abs(q[0] - x) < (q[2] + l) / 2 && abs(q[1] - y) < 11 * u)) return false; B.push([x, y, l]); return true; }, name = (e, px, y) => { const s = nameOfKind(e.kind).toUpperCase(); this.font(8.6, 650, .16); return [s, px, y, c.measureText(s).width + 6 * u]; }; // twenty headquarters side by side: a name only where there is room, the own one in any case
    if (crowd) for (const v of this.list) if (v.kind === 'str' && v.e.def.base && v.e.pl === g.me && v.e.built >= 1) { const [px, py] = cam.project(v.x, v.y, v.h + v.top), [, x, y, l] = name(v.e, px, py - 32.7 * u); B.push([x, y, l]); }
    for (const v of this.list) {
      const e = v.e; if (v.kind !== 'str' || !(e.def.base || e.kind === 'dump' || e.kind === 'outpost') || e.built < 1) continue; const own = e.team === this.team; if (mode === 'own' && !own) continue; const [px, py0] = cam.project(v.x, v.y, v.h + v.top), big = e.def.base, R = (big ? 9.6 : 7) * u, py = py0 - R - 5.5 * u, col = sideHex(g, e.team); if (out(px, py, 60 * u, 40 * u)) continue;
      c.beginPath(); c.moveTo(px - 3 * u, py + R - .6 * u); c.lineTo(px + 3 * u, py + R - .6 * u); c.lineTo(px, py + R + 5 * u); c.closePath(); c.fillStyle = EDGE; c.fill(); c.beginPath(); c.arc(px, py, R + 1.3 * u, 0, TAU); c.fill(); c.beginPath(); c.arc(px, py, R - .4 * u, 0, TAU); c.fillStyle = '#14171c'; c.fill(); c.lineWidth = 2 * u; c.strokeStyle = col; c.stroke(); this.fit(e.kind, px, py, R * 1.3, R * 1.15, INK);
      const cap = e.capT > .5 && e.capBy >= 0, low = own && v.hp < .985; if (big) { const [s, x, y, l] = name(e, px, py - R - 8 * u); if (!crowd || e.pl === g.me || fits(x, y, l)) this.word(s, x, y, 8.6, { sp: .16, col: own ? INK : mix(col, .45, 255) }); } if (cap || low) this.bar(px, py + R + 7 * u, 28 * u, 2.4 * u, cap ? e.capT / (e.capN || 1) : v.hp, cap ? this.sideCol(e.capBy) : v.hp < .4 ? '#ff5b4a' : col);
    }
    c.restore();
  },
  // Names of the villages that have no flag: [x, y, name, radius]. placeName() has given the others theirs
  villages() { if (this.towns) return this.towns; const w = this.game.w, m = w.map, F = m.flags, T = m.towns.slice().sort((a, b) => b.r - a.r), N = placeNames(w.opt?.map || m.opt || {}, T.length + F.length + 1), used = new Set((w.game.flags || []).map(q => this.placeName(q))); return this.towns = T.map((q, i) => [q.x, q.y, local(q.name || N[i + 1] || '').toUpperCase(), q.r]).filter(q => q[2] && !used.has(q[2])); },
};
