// One tooltip for the whole HUD, and the text of the big card tooltips (one tactical sentence, equipment, values against the average of their kind).
//   tips.on(element, age => html | text | null, { side: 'left' | 'right' | 'up' | 'down', wait: .35, by, pill, stay })
//     by      element (or function that returns one) the tooltip keeps clear of, default: the element itself
//     age     seconds since it opened: a name at once, the explanation a moment later
//     pill    true = a small line although the text holds tags, 'caps' = the wide-set name above a drill
//   Plain text becomes a small line (it grows by further lines when it is long), html (it starts with a tag) a box.
// It opens after a short wait, at once when another one was open a moment ago, never covers what it explains nor a tile of a unit, other panels only when there is no better place, and closes in one frame.
// With help switched off (button TIPS, setting 'hints') boxes shrink to names, prices and reasons; a box that has only an explanation stays shut.
import { addCss, uiPx } from './style.js';
import { el, htm, show } from './dom.js';
import { icon, unitIcon } from './icons.js';
import { t, has, nameOfKind, nameOfWeapon, num } from './text.js';
import { SQUADS, VEHICLES, STRUCTURES, STRIKES, ROLES } from '../sim/data/units.js';
import { WEAPONS } from '../sim/data/weapons.js';
import { TRENCH } from '../sim/earth.js';
import { hullHits, weapon } from './facts.js';

const CSS = `
.tip{position:absolute;left:0;top:0;z-index:60;width:max-content;max-width:33rem;padding:1.05rem 1.25rem 1.1rem;background:rgba(13,12,11,.95);border:1px solid rgba(222,222,212,.26);border-radius:var(--r);color:#cfd0cd;pointer-events:none;font-size:1.3rem;font-weight:450;line-height:1.42;text-align:left}
.tip-l{max-width:36rem;padding:.5rem 1.05rem;font-size:1.25rem;font-weight:500;line-height:1.35;color:#f1f1ee}
.tip-c{padding:.62rem 1.2rem;font-size:var(--t4);font-weight:600;letter-spacing:.12em;text-transform:uppercase;white-space:nowrap}
.tip h4{display:flex;align-items:baseline;justify-content:space-between;gap:1.8rem;margin:0 0 .55rem;font-size:1.5rem;font-weight:650;letter-spacing:.02em;color:#fff;line-height:1.2}
.tip h4 span{display:inline-flex;align-items:center;gap:.4rem;font-weight:600;font-size:1.35rem;letter-spacing:0;white-space:nowrap}.tip h4 b{font-weight:600}.tip h4 .ic{width:1.3rem;height:1.3rem;color:var(--lab)}.tip h4 .poor{color:var(--amb)}
.tip h5{margin:0 0 .45rem;font-size:var(--t4);font-weight:650;letter-spacing:.12em;text-transform:uppercase;color:#fff;line-height:1.3}
.tip p{margin:0 0 .7rem}.tip p:last-child{margin-bottom:0}.tip em{font-style:normal;color:#96989d}.tip .bad{color:#ff9280}.tip .ok{color:#7be096}
.tip .eq{display:grid;grid-template-columns:auto 1fr;gap:.12rem .8rem;margin:0 0 .85rem;color:#c3c4c3}.tip .eq b{color:#fff;font-weight:600;text-align:right}
.tip .ti{display:grid;grid-template-columns:1fr auto;gap:.2rem 2rem;margin:.1rem 0 .1rem;color:#a9abae}.tip .ti b{color:#f4f4f1;font-weight:600;text-align:right;white-space:nowrap}
.tip .cmp{display:grid;grid-template-columns:auto 9.2rem auto;align-items:center;gap:.3rem 1.05rem;margin-bottom:.3rem}.tip .cmp>span{color:#a2a4a8}.tip .cmp>b{font-weight:600;color:#fff;text-align:right;white-space:nowrap}
.tip .cmp>i{position:relative;height:.35rem;background:rgba(222,222,212,.16)}.tip .cmp>i>u{position:absolute;left:0;top:0;bottom:0;background:#a9aaa8}.tip .cmp>i.hi>u{background:#f1f1ec}.tip .cmp>i.lo>u{background:#77797c}.tip .cmp>i::after{content:"";position:absolute;left:50%;top:-.25rem;bottom:-.25rem;width:1px;background:rgba(255,255,255,.5)}
.tip .why{display:flex;align-items:center;gap:.7rem;color:var(--amb);font-weight:600;margin-top:.75rem}.tip .why .ic{width:1.4rem;height:1.4rem;flex:none}
.tip .use{color:#8d8f94;font-size:var(--t4);margin-top:.65rem;line-height:1.35}.tip kbd{font:inherit;color:#fff;font-weight:600}
/* what a locked card waits for: ticked, being built, missing */.tip .nd{display:flex;flex-direction:column;gap:.3rem;margin-top:.8rem}.tip .nd h6{margin:0;font-size:var(--t3);font-weight:600;letter-spacing:.1em;text-transform:uppercase;color:#a6a8ac}.tip .nd span{display:flex;align-items:center;gap:.7rem;font-weight:600;color:var(--amb)}.tip .nd span .ic{width:1.4rem;height:1.4rem;flex:none}.tip .nd .y{color:#9fd8b0;font-weight:500}.tip .nd .w{color:#e3ce9e}.tip .nd i{margin-left:auto;font-style:normal}
.tip .ks{display:grid;grid-template-columns:auto 1fr;gap:.1rem 1.1rem;color:#b4b6b8}.tip .ks b{font-weight:600;color:#deded9}
.tip .key{display:inline-block;margin-left:.8rem;padding:0 .5rem;color:#e6e6e2;border:1px solid rgba(222,222,212,.36);border-radius:.3rem;font-weight:600;font-size:var(--t3);line-height:1.55rem;letter-spacing:.02em;vertical-align:.08rem}
.tip-b p,.tip-b .cmp,.tip-b .use,.tip-b .eq{display:none}.tip-b h4,.tip-b h5{margin:0}`;

export class Tips {
  constructor(root) { addCss('tip', CSS, '.hud'); this.root = root; this.box = el('div', 'tip', root); show(this.box, false); this.cur = null; this.t = 0; this.warm = 0; this.born = 0; this.brief = false; this.map = new WeakMap(); this.boxes = null; } // boxes() = rectangles of all panels, those of unit tiles with .tile (hud.js covers)
  on(e, fn, o = {}) { this.map.set(e, { fn, ...o }); e.addEventListener('pointerenter', ev => { if (ev.pointerType !== 'touch') this.enter(e); }); e.addEventListener('pointerleave', () => this.leave(e)); e.addEventListener('pointerdown', () => { if (this.cur === e && !this.map.get(e).stay) this.close(); }); return e; }
  enter(e) { this.cur = e; this.open = false; const o = this.map.get(e); this.t = performance.now() - this.warm < 400 ? .04 : o.wait ?? .35; }
  leave(e) { if (this.cur === e) this.close(); }
  close() { if (this.open) this.warm = performance.now(); this.cur = null; this.open = false; show(this.box, false); }
  // Called every frame: opens after the wait and keeps an open tooltip fresh four times a second
  update(dt) { const e = this.cur; if (!e) return; this.t -= dt; if (this.t > 0) return; if (!e.isConnected || !e.offsetParent && getComputedStyle(e).position !== 'fixed') { this.close(); return; } this.t = .25; this.put(e); }
  put(e) {
    const o = this.map.get(e), now = performance.now(); if (!this.open) this.born = now; const h = o.fn((now - this.born) / 1000); if (!h) { show(this.box, false); this.open = false; return; } const flat = h[0] !== '<', line = flat || o.pill === true, brief = this.brief && !flat; this.box._c = {}; this.box.className = 'tip' + (line ? ' tip-l' : '') + (flat && o.pill === 'caps' ? ' tip-c' : '') + (brief ? ' tip-b' : '');
    const ch = htm(this.box, h); if (brief && !this.box.innerText.trim()) { show(this.box, false); this.open = false; this.t = 1; return; } if (this.open && !ch) return; this.open = true;
    const by = typeof o.by === 'function' ? o.by() : o.by, [x, y] = this.spot(e.getBoundingClientRect(), (by || e).getBoundingClientRect(), this.box.offsetWidth, this.box.offsetHeight, o.side || 'up', line); this.box.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
  }
  // Its place: on the wished side of what it explains (r = the element, a = what must stay visible), else opposite, else beside the block of unit tiles or below it. The place costs its distance and what it would cover: tiles and the thing itself are never covered while there is another place, and the plate of a lesson, an alert or a warning only when nothing else is left
  spot(r, a, w, h, side, line) {
    const R = this.root.getBoundingClientRect(), W = R.width, H = R.height, g = uiPx(line ? 5 : 8), B = this.boxes?.() || [], T = B.filter(b => b.tile), cx = r.left + r.width / 2 - w / 2, cy = line ? r.top + (r.height - h) / 2 : r.top, P = { left: [a.left - g - w, cy], right: [a.right + g, cy], up: [cx, a.top - g - h], down: [cx, a.bottom + g] }, L = [P[side], P[{ left: 'right', right: 'left', up: 'down', down: 'up' }[side]], ...Object.values(P)];
    for (const y of [a.bottom + g, a.top - g - h]) { const N = T.filter(b => b.bottom > y && b.top < y + h); if (N.length) L.push([Math.max(...N.map(b => b.right)) + g, y]); } if (T.length) L.push([cx, Math.max(...T.map(b => b.bottom)) + g], [Math.max(...T.map(b => b.right)) + g, cy]);
    let best = null, least = Infinity; const lies = (b, x, y) => Math.max(0, Math.min(x + w, b.right) - Math.max(x, b.left)) * Math.max(0, Math.min(y + h, b.bottom) - Math.max(y, b.top));
    L.forEach(([px, py], i) => { const x = Math.max(6, Math.min(W - w - 6, px)), y = Math.max(6, Math.min(H - h - 6, py)); let c = i ? 60 + Math.hypot(x + w / 2 - r.left - r.width / 2, y + h / 2 - r.top - r.height / 2) : 0; for (const b of B) { const k = lies(b, x, y); if (k > 1) c += b.tile ? 1e6 + k : b.keep ? 3e4 + k : i ? Math.min(400, k / 40) : 0; } if (lies(a, x, y) > 1 || lies(r, x, y) > 1) c += 1e7; if (c < least) { least = c; best = [x, y]; } }); return best;
  }
}

// What the mouse does: 'Click: one|Right click: take one back' becomes a small table with a line for each action, anything else stays a sentence
export const useRows = s => s.includes('|') ? `<div class="use ks">${s.split('|').map(l => { const i = l.search(/[:\uff1a]/); return `<b>${l.slice(0, i)}</b><span>${l.slice(i + 1).trim()}</span>`; }).join('')}</div>` : `<div class="use">${s}</div>`;

// ---------------------------------------------------------------- values of a card against the average
const men = (k, side) => SQUADS[k].roles.map(r => ROLES[r].w[side]), W = id => WEAPONS[id];
const dps = w => !w ? 0 : w.kind === 'gun' || w.kind === 'cannon' ? (w.dmg || 10) * (w.rpm || 60) / 60 * ((w.burst[0] + w.burst[1]) / 2 / (w.rpm / 60)) / ((w.burst[0] + w.burst[1]) / 2 / (w.rpm / 60) + (w.pause[0] + w.pause[1]) / 2) : 0;
const reach = l => Math.max(0, ...l.map(i => W(i)?.range || 0)), pen = l => Math.max(0, ...l.map(i => W(i)?.pen || 0));
function values(k, side) {
  if (SQUADS[k]) { const M = men(k, side), all = M.flat(); return { men: M.length, fire: M.reduce((a, m) => a + dps(W(m[0])), 0), range: reach(all), tank: pen(all) >= 14 ? pen(all) : 0, sight: Math.max(...SQUADS[k].roles.map(r => ROLES[r].sight)), time: SQUADS[k].t }; }
  if (VEHICLES[k]) { const v = VEHICLES[k], g = v.guns.map(q => q[0]); return { hp: v.hp / (v.soft === 1 ? 4.2 : v.soft ? 1 + v.soft * 3.2 : 1), speed: v.v * 3.6, range: reach(g), plate: v.cls === 'heli' ? 0 : hullHits(v, W('rpg7'))[0], seats: v.seats || 0, sight: v.sight, time: v.t }; }
  if (STRUCTURES[k]) { const s = STRUCTURES[k]; return { hp: s.hp, posts: s.posts || 0, sight: s.sight, time: s.t }; } return {};
}
const avg = {}; // average of every value over all cards of the same kind that have it at all
function average(k, side) { const g = SQUADS[k] ? 's' + side : VEHICLES[k] ? 'v' : 'b' + STRUCTURES[k].tab; if (!avg[g]) { const L = g[0] === 's' ? Object.keys(SQUADS).filter(i => !SQUADS[i].hidden) : g === 'v' ? Object.keys(VEHICLES) : Object.keys(STRUCTURES).filter(i => STRUCTURES[i].tab === STRUCTURES[k].tab && !STRUCTURES[i].hidden), S = {}, N = {}; for (const i of L) for (const [q, v] of Object.entries(values(i, side))) if (v > 0) { S[q] = (S[q] || 0) + v; N[q] = (N[q] || 0) + 1; } avg[g] = Object.fromEntries(Object.keys(S).map(q => [q, S[q] / N[q]])); } return avg[g]; }
const UNIT = { range: ' m', sight: ' m', speed: ' km/h', time: ' s' };
// Two values are said in hits, because points mean nothing to anybody: how many rockets of an RPG-7 a vehicle takes before it is lost, and how many hits of its best weapon a squad needs for a main battle tank from the front
const front = (k, side) => Math.min(...men(k, side).flat().map(i => weapon(i).tank?.[0] || 99)), SAY = { plate: k => { const p = hullHits(VEHICLES[k], W('rpg7')); return t('stat.plateV', { a: p[0], c: p[2] }); }, tank: (k, side) => { const n = front(k, side); return n > 98 ? '\u2013' : t(n > 1 ? 'stat.tankV' : 'stat.tankV1', { n }); } };
function compare(k, side, keys) { const v = values(k, side), a = average(k, side); return `<div class="cmp">${keys.filter(q => v[q] > 0).map(q => { const f = v[q] / a[q]; return `<span>${t('stat.' + q)}</span><i class="${f > 1.12 ? 'hi' : f < .88 ? 'lo' : ''}"><u style="width:${Math.min(100, f * 50).toFixed(0)}%"></u></i><b>${SAY[q] ? SAY[q](k, side) : num(Math.round(v[q])) + (UNIT[q] || '')}</b>`; }).join('')}</div>`; }
const group = l => [...l.reduce((m, i) => m.set(i, (m.get(i) || 0) + 1), new Map())];

// What a card says when the pointer rests on it. c = state from cards.js {cost, men, why, short}
export function cardTip(id, side, c) {
  const k = id[1] === ':' ? id.slice(2) : id, T = id[0] === 't' && id[1] === ':' ? TRENCH[k] : null, d = T || (id[1] === ':' ? STRIKES[k] : SQUADS[k] || VEHICLES[k] || STRUCTURES[k]), out = [];
  const twin = has('desc.' + id) ? id : k, name = T ? t('trench.' + k) : has('name.' + id) ? t('name.' + id) : nameOfKind(k), says = T ? t('trench.' + k + '.tip') : has('desc.' + twin) ? t('desc.' + twin) : d.desc || '';
  out.push(`<h4>${name}<span>${c.cost ? `<b class="${c.short ? 'poor' : ''}">${num(c.cost)}</b>${icon('supply')}` : t('card.free')}${c.men ? `<b class="${c.menShort ? 'poor' : ''}">${c.men}</b>${icon('person')}` : ''}</span></h4>`, `<p>${says}${k === 'fob' && has('man.fobmore') ? ' ' + t('man.fobmore') : '' /* why its price differs from the one in the wiki: sim/training.js price() */}</p>`);
  if (T) out.push(`<div class="cmp">${[['tdepth', T.d, 2.2, ' m'], ['twidth', T.w, 3.6, ' m'], ['ttime', T.time, 60, ' s']].map(([q, v, m, u]) => `<span>${t('stat.' + q)}</span><i class="hi"><u style="width:${Math.min(100, v / m * 100).toFixed(0)}%"></u></i><b>${v}${u}</b>`).join('')}</div>`);
  else if (SQUADS[k]) { const M = men(k, side), main = group(M.map(m => m[0])), sec = group(M.map(m => m[1]).filter(Boolean)), R = SQUADS[k].roles.map(r => ROLES[r]); const x = [...main, ...sec].map(([i, n]) => [n, nameOfWeapon(W(i))]), g = R.reduce((a, r) => a + (r.nades || 0), 0), s = R.reduce((a, r) => a + (r.smokes || 0), 0), dr = R.reduce((a, r) => a + (r.drones || 0), 0); if (g) x.push([g, t('gear.nades')]); if (s) x.push([s, t('gear.smokes')]); if (dr) x.push([dr, t('gear.drones')]); out.push(`<div class="eq">${x.map(([n, w]) => `<b>${n}</b><span>${w}</span>`).join('')}</div>`, compare(k, side, ['men', 'fire', 'range', 'tank', 'sight', 'time'])); }
  else if (VEHICLES[k]) { const G = d.guns.map(q => W(q[0])); if (G.length || d.smoke || d.flares) out.push(`<div class="eq">${G.map(w => `<b>${num(w.ammo || w.mag)}</b><span>${nameOfWeapon(w)}</span>`).join('')}${d.smoke ? `<b>${d.smoke}</b><span>${t('gear.vsmoke')}</span>` : ''}${d.flares ? `<b>${d.flares}</b><span>${t('gear.flares')}</span>` : ''}</div>`); out.push(compare(k, side, ['hp', 'plate', 'speed', 'range', 'seats', 'sight', 'time'])); }
  else if (STRUCTURES[k]) out.push(compare(k, side, d.line ? ['hp', 'time'] : ['hp', 'posts', 'sight', 'time']));
  else out.push(`<div class="cmp"><span>${t('stat.delay')}</span><i class="hi"><u style="width:${d.delay / 12 * 100}%"></u></i><b>${d.delay} s</b>${d.line ? `<span>${t('stat.line')}</span><i class="hi"><u style="width:${d.line / 170 * 100}%"></u></i><b>${d.line} m</b>` : ''}</div>`);
  if (c.needs) out.push(`<div class="nd"><h6>${t('card.needs')}</h6>${c.needs.map(([k, f]) => `<span class="${f >= 1 ? 'y' : f > 0 ? 'w' : 'n'}">${icon(f >= 1 ? 'check' : f > 0 ? 'hammer' : 'lock')}${k === 'base' ? t('card.base') : nameOfKind(k)}${f > 0 && f < 1 ? `<i>${Math.floor(f * 100)} %</i>` : ''}</span>`).join('')}</div>`); else if (c.why) out.push(`<div class="why">${icon(c.lock ? 'lock' : 'warn')}${c.why}</div>`); if (c.use) out.push(useRows(c.use)); return out.join('');
}
export { unitIcon };
