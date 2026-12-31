// What is drawn round a man the player leads himself (ui/hand.js, class Man): the cross at the pointer as wide as his shots stray, cartridges, what stands in the way of a shot, what E would do, how he is, the way of a grenade.
// Mixed into the Overlay (overlay.js), led() draws everything for one picture.
import { C } from './modes.js';
import { t } from './text.js';
import { lerp, manH } from './shape.js';
const { cos, sin, hypot, PI, round, max, min, abs } = Math, TAU = PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const PALE = '#fbf6e8', RED = '#ff5442', DIM = '#b9b6ad', LOW = '#ffc45c';

export const MAN = {
  led() {
    const g = this.game, m = g.mode, s = m.s, c = this.ctx, u = this.u, cam = g.cam, T = performance.now(), p = g.input.p; if (!s) return; const H = s.hand, [x, y, h] = lerp(s, g.alpha ?? 1), head = cam.project(x + s.lx, y + s.ly, h + manH(s) + .42); c.save(); c.globalAlpha = 1; if (this.f < .5) {
      if (H) { const hp = clamp(s.hp / 100, 0, 1), W = 40 * u; let Y = head[1] - 6 * u; if (hp < .985) { this.bar(head[0], Y, W, 3.4 * u, hp, hp > .5 ? '#7fdc6c' : hp > .25 ? C.amb : RED); Y -= 7 * u; } if (H.wind < .985) this.bar(head[0], Y, W * .8, 2.4 * u, H.wind, H.wind < .2 ? RED : '#cfe6ff'); if (m.what && !m.lob) this.does(m, m.what); }
      if (m.lob && m.q) this.flight(m, s, x, y, h); if (H && m.q && p.inside && !m.lost) this.sights(m, s, H, x, y, h, p, T);
    } this.strikes(m, T); this.news(m, T); if (H) this.manKeys(m, T); c.restore();
  },
  // Four strokes round the pointer: their distance is what the shots stray by where they arrive. Red over an enemy. A ring runs round while he reloads
  sights(m, s, H, x, y, h, p, T) {
    const g = this.game, c = this.ctx, u = this.u, cam = g.cam, q = m.q, S = m.state || {}, d = hypot(q.x - x, q.y - y), foe = !!q.e, idle = S.k === 'reload' || S.k === 'jam' || S.k === 'empty', col = idle ? DIM : foe ? RED : PALE, k = g.w.hand.spread ? g.w.hand.spread(s, H, m.fine, m.go) : 6, want = clamp(k * .001 * d * cam.k * 1.25, 7 * u, 74 * u); this.gap = this.gap === undefined ? want : this.gap + (want - this.gap) * (1 - Math.exp(-this.dt * 22)); const R = this.gap + 3 * u, L = 7.5 * u, X = p.px, Y = p.py;
    // the way of the shot, only while he takes careful aim; what stops it is marked in any case
    const st = m.stop; if (m.fine || st) { const z = h + (s.stance === 2 ? .3 : s.stance ? 1.05 : 1.45), A = cam.project(x + s.lx + cos(s.aim) * .8, y + s.ly + sin(s.aim) * .8, z), B = st ? cam.project(st.x, st.y, st.h) : [X, Y], l = hypot(B[0] - A[0], B[1] - A[1]); if (m.fine && l > 34 * u) { const a = 14 * u / l, b = 1 - (st ? 7 : R + 6 * u) / l; if (b > a) { c.lineCap = 'butt'; for (const [w, o] of [[2.6, 'rgba(10,8,6,.30)'], [1.1, st ? 'rgba(255,196,92,.72)' : foe ? 'rgba(255,84,66,.72)' : 'rgba(251,246,232,.55)']]) { c.lineWidth = w * u; c.strokeStyle = o; c.beginPath(); c.moveTo(A[0] + (B[0] - A[0]) * a, A[1] + (B[1] - A[1]) * a); c.lineTo(A[0] + (B[0] - A[0]) * b, A[1] + (B[1] - A[1]) * b); c.stroke(); } } } if (st) this.cross(B[0], B[1], LOW, 1, .75); }
    for (const [w, o] of [[3.8, 'rgba(8,7,5,.62)'], [1.9, col]]) { c.lineWidth = w * u; c.strokeStyle = o; c.lineCap = 'butt'; const e = w > 2 ? 1 * u : 0; c.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(X + a * (R - e), Y + b * (R - e)); c.lineTo(X + a * (R + L + e), Y + b * (R + L + e)); } c.stroke(); }
    if (S.u !== undefined && (S.k === 'reload' || S.k === 'jam' || S.k === 'lock' || S.k === 'setup')) { const r = R + L + 5 * u, a0 = -PI / 2; c.lineWidth = 4.4 * u; c.strokeStyle = 'rgba(8,7,5,.55)'; c.beginPath(); c.arc(X, Y, r, 0, TAU); c.stroke(); c.lineWidth = 2.4 * u; c.strokeStyle = S.k === 'lock' ? RED : S.k === 'jam' ? LOW : PALE; c.beginPath(); c.arc(X, Y, r, a0, a0 + TAU * clamp(S.u, 0, 1)); c.stroke(); }
    // cartridges at the lower right of the pointer
    const G = s.w[s.wi]; if (G) { const bx = X + max(R + 4 * u, 19 * u), by = Y + max(R + 6 * u, 22 * u), few = G.mag <= max(1, G.W.mag * .25), n = this.say2(String(G.mag), bx, by, 17, S.k === 'empty' ? RED : few ? LOW : PALE, 700); this.say2('/ ' + G.ammo, bx + n + 5 * u, by + 1.4 * u, 11, G.ammo ? DIM : RED, 600); }
  },
  // Letters with a dark edge, beginning at x. Returns their width
  say2(s, x, y, px, col, w = 600, align = 'left') { const c = this.ctx; this.font(px, w, .01); c.textAlign = align; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeStyle = 'rgba(8,7,5,.78)'; c.lineWidth = 3.2 * this.u; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); return c.measureText(s).width; },
  // Plate at the thing in front of him: key and what it does
  does(m, q) { const K = this.game.input.keys, P = this.game.cam.project(q.x, q.y, q.h + (q.k === 'care' || q.k === 'loot' ? .9 : q.k === 'mount' || q.k === 'take' ? 2.6 : 1.2)), L = [{ s: K.capOf('KeyE'), k: 'num' }, { s: t('act.hand.w.' + q.k) }]; if (q.k === 'up' && q.down) L.push({ sp: 3 }, { s: K.capOf('KeyV'), k: 'num' }, { s: t('act.hand.w.down') }); this.chip(P[0], P[1] - 12 * this.u, L, { h: 23 }); },
  // The way of a grenade: from his hand in a high arc to where it bursts
  flight(m, s, x, y, h) {
    const c = this.ctx, u = this.u, cam = this.game.cam, [X, Y, Z] = m.land(s, m.q), d = hypot(X - x, Y - y), z0 = h + (s.stance === 2 ? .7 : 1.7), top = .8 + d * .2, P = []; for (let i = 0; i <= 22; i++) { const k = i / 22; P.push(cam.project(x + (X - x) * k, y + (Y - y) * k, z0 + (Z - z0) * k + 4 * top * k * (1 - k))); } c.lineCap = 'round'; c.setLineDash([5 * u, 6 * u]); for (const [w, o] of [[4.4, 'rgba(8,7,5,.45)'], [2.2, m.lob === 'frag' ? RED : PALE]]) { c.lineWidth = w * u; c.strokeStyle = o; c.beginPath(); P.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.stroke(); } c.setLineDash([]); c.lineCap = 'butt'; const e = P[P.length - 1]; c.fillStyle = m.lob === 'frag' ? RED : PALE; c.beginPath(); c.arc(e[0], e[1], 3 * u, 0, TAU); c.fill(); this.say2(round(d) + ' m', e[0] + 12 * u, e[1] + 14 * u, 12, PALE); this.say2('× ' + (m.lob === 'frag' ? s.nades : s.smokes), e[0] + 12 * u, e[1] + 29 * u, 11, DIM);
  },
  // Four short strokes where one of his shots has told, red when the man is out
  strikes(m, T) { const c = this.ctx, u = this.u, cam = this.game.cam; for (const q of m.hits) { const a = T - q.t; if (a > 520) continue; const P = cam.project(q.x, q.y, q.z), k = clamp(a / 90, 0, 1), d = (5.5 + 5 * (1 - k)) * u, L = 7 * u, out = q.out === 'dead' || q.out === 'down'; c.globalAlpha = clamp((520 - a) / 260, 0, 1); for (const [w, o] of [[4.4, 'rgba(8,7,5,.6)'], [2.2, out ? RED : '#ffffff']]) { c.lineWidth = w * u; c.strokeStyle = o; c.beginPath(); for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { c.moveTo(P[0] + i * d, P[1] + j * d); c.lineTo(P[0] + i * (d + L), P[1] + j * (d + L)); } c.stroke(); } } c.globalAlpha = 1; },
  // A line for what has just happened, and what he can still do after he fell
  news(m, T) {
    const c = this.ctx, u = this.u, x = this.w / 2, y = this.h * .66; if (m.lost) { const a = clamp((T - m.lost) / 160, 0, 1); c.globalAlpha = a; this.say2(t('act.hand.off.' + m.why, { s: m.name }), x, y, 18, PALE, 700, 'center'); this.chip(x, y + 28 * u, [{ s: 'Tab', k: 'num' }, { s: t('act.hand.nextman'), k: 'cap' }, { s: 'Esc', k: 'num' }, { s: t('act.hand.back'), k: 'cap' }], { h: 25 }); c.globalAlpha = 1; return; }
    const q = m.msg, D = q?.big ? 1700 : 1300; if (!q || T - q.t > D) return; c.globalAlpha = clamp((T - q.t) / 80, 0, 1) * clamp((D - (T - q.t)) / 300, 0, 1); this.say2(q.s, x, y + (1 - clamp((T - q.t) / 140, 0, 1)) * 6 * u, q.big ? 16 : 14, q.tone === 'no' ? C.no : PALE, 700, 'center'); c.globalAlpha = 1;
  },
  // What the hands do, for the first seconds, in two rows under the bar at the top
  manKeys(m, T) {
    const age = T - m.at, on = clamp(min(age / 300 - 1, (14000 - age) / 700), 0, 1), K = this.game.input?.keys; if (on <= 0 || !K || !this.opt('hints', true)) return; const c = this.ctx, cap = s => ({ s: t('act.hand.' + s), k: 'cap' }), key = s => ({ s, k: 'num' }), code = q => key(K.capOf(q)), y = 104 * this.u; c.globalAlpha = on; const [, , , h] = this.chip(this.w / 2, y, [key(['panUp', 'panLeft', 'panDown', 'panRight'].map(q => K.label(q)).join(' ')), cap('walk'), key(t('act.hand.k.click')), cap('fire'), key(t('act.hand.k.right')), cap('aim'), key(t('act.hand.k.shift')), cap('run'), code('KeyE'), cap('use')], { h: 26 });
    this.chip(this.w / 2, y + h + 5 * this.u, [key(K.capOf('KeyC') + ' ' + K.capOf('KeyZ')), cap('low'), code('KeyR'), cap('reload1'), code('KeyG'), cap('frag'), code('KeyL'), cap('lead'), key('Tab'), cap('nextman'), key('Esc'), cap('back')], { h: 26 }); c.globalAlpha = 1;
  },
};
