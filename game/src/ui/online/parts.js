// Small parts that several pages of the online world share: names, times, armies, the frame with its tabs. Whatever comes from other people is put on the page as text in a <bdi>, never as HTML.
//   who(person, { mark: true, tag, badge }) -> name with its four letters        rich('on.n.fell', { s: node, a: 'text' }) -> array of texts and nodes      span(seconds) '19 days'      layout([10, 10]) '10 v 10'
//   since(at) -> <time> 'five minutes ago', brought up to date by times(root, now): nothing is ever made anew because of a clock, a button must not vanish under the finger
//   keyed(element, key, draw) draws only when the key has changed         mark(row, id) tells the shell which row is which when a list is made anew all the same
//   place(list, elements) puts exactly these elements into the list, in this order, and moves only what has to move        lineNote(sh, V, { alone: false }) -> { el, draw } one line at the top (alone: false = without the one that nobody else is online): a battle that goes on without this player, or what is wrong with the lines
//   warFrame(sh, V, 'war') -> { el, top, main, draw }      bar with the way back, the pages of the online world, the line, who I am
import { h, put, tabs, emblem, fill, btn } from '../kit.js';
import { t, num, clock, has } from '../text.js';
import { low, series } from '../lang.js';
import { icon } from '../icons.js';
import { placeOf, readCode, valText } from '../modes-def.js';
import { badge } from './emblem.js';
import { isKey } from '../../world/base.js';
import { face, mark as fourOf } from '../../world/names.js';
import { hourOf, onWall, wall } from './roll.js';
import { ARMY, DAY, tags } from './war.js';
import { stands, toRoom } from '../lobby.js';
export { gripOf } from './frontmap.js';
import './words.js';

export const bdi = s => h('bdi', String(s ?? ''));
// A sentence of ours with something of others in it: the places stay what they are, elements
export function rich(key, o = {}) { const M = {}, v = {}; let i = 0; for (const k in o) if (o[k] instanceof Node) { const c = String.fromCharCode(0xe000 + i++); M[c] = o[k]; v[k] = c; } else v[k] = o[k]; return t(key, v).split(/([\ue000-\ue0ff])/).filter(Boolean).map(s => M[s] || s); }
export const keyed = (e, k, f) => { if (e.key_ === k) return false; e.key_ = k; f(); return true; }, mark = (e, id) => { e.g = { id }; return e; };
export const place = (list, E) => { const S = new Set(E); for (const e of [...list.children]) if (!S.has(e)) e.remove(); E.forEach((e, i) => { if (list.children[i] !== e) list.insertBefore(e, list.children[i] || null); }); };
export const markOf = p => h('i.on-mk', '#' + p.mark);
// A name and behind it the four letters of its owner. They show always (true), or when he looks like somebody else this page knows, or when the same name stands twice on the page: apart() says so after everything has been drawn, nothing is made anew for it
export const nick = (p, always) => { const k = 'pk' in p ? p.pk : p.key, ok = isKey(k); return [h('bdi.on-nk', { 'data-k': ok ? k : null, 'data-f': face(p.name || '') }, String(p.name ?? '')), ok ? h('i.on-mk' + (always || p.twin ? '' : '.on-mq'), '#' + (p.mark || fourOf(k))) : null]; };
export function apart(root) { const M = new Map(); for (const e of root.querySelectorAll('.on-nk[data-k]')) { const f = e.dataset.f, q = M.get(f); if (f && !q) M.set(f, { k: e.dataset.k, two: false, L: [e] }); else if (f) { q.two ||= q.k !== e.dataset.k; q.L.push(e); } } for (const q of M.values()) for (const e of q.L) e.nextSibling?.classList?.toggle('two', q.two); }
export function who(p, { mark: m, tag = true, badge: b } = {}) { return h('span.on-who', b ? badge(p.emblem, typeof b === 'string' ? b : 'sml') : null, tag && p.ally?.tag ? h('i.on-tag', { 'data-o': String(p.army) }, bdi(tags.of(p.ally))) : null, nick(p, m)); }
export const armyName = i => t('fac.' + ARMY[i]), theArmy = i => t('on.a.' + ARMY[i]), byArmy = i => t('on.a.by.' + ARMY[i]), rankName = id => t('rank.' + (typeof id === 'string' ? id : 'boots'));
// Why an attack on a sector moves nothing today, as a sentence        W = V.moves(…)
export const stillText = (V, s, W, att) => (W.why === 'far' ? t('on.b.still.far', { s: s.name, a: byArmy(att) }) : t('on.b.still.' + W.why, { s: s.name, t: hourOf((Math.floor(V.now() / DAY) + 1) * DAY) }));
export const span = s => { s = Math.max(0, s); return s >= 2 * DAY ? t('on.t.days', { n: Math.floor(s / DAY) }) : s >= 3 * 3600 ? t('on.t.hours', { n: Math.floor(s / 3600) }) : clock(s); };
export const ago = (now, at) => { const s = Math.max(0, now - at); return s < 90 ? t('on.ago.now') : s < 5400 ? t('on.ago.m', { n: Math.round(s / 60) }) : s < DAY ? t('on.ago.h', { n: Math.round(s / 3600) }) : s < 2 * DAY ? t('on.ago.d1') : t('on.ago.d', { n: Math.floor(s / DAY) }); };
export const since = (at, now) => h('time.on-ago', { 'data-at': String(at) }, ago(now, at)), times = (root, now) => { for (const e of root.querySelectorAll('.on-ago')) { const s = e.dataset.run ? runFor(+e.dataset.at, now) : ago(now, +e.dataset.at); if (e.textContent !== s) e.textContent = s; } };
// A battle that runs: since when, and how many of its armies generals lead. Whoever comes takes over one of them (war.js, door)
const runFor = (at, now) => { const n = Math.floor((now - at) / 60); return !(at > 0) ? t('on.run') : n < 1 ? t('on.run.new') : t(n > 1 ? 'on.run.t' : 'on.run.t1', { n }); };
export const running = (g, now, door) => { const n = g.left?.length ? g.bots : -1; return g.phase !== 'running' ? null : h('small.on-rn', h('time.on-ago', { 'data-at': String(g.since || 0), 'data-run': '1' }, runFor(g.since || 0, now)), n < 0 ? null : [t('on.run.c'), t(n && door === 'look' ? 'on.run.o' : n > 1 ? 'on.run.g' : n ? 'on.run.g1' : 'on.run.g0', { n, m: g.seats[1] })]); };
// a moment on this computer's own clock: '1 January', or with the time of day
export const dateOf = (sec, time) => { const d = onWall(sec), two = n => String(n).padStart(2, '0'), s = t('on.date', { d: d.getDate(), m: t('month.' + d.getMonth()) }); return time ? t('on.date.t', { d: s, t: two(d.getHours()) + ':' + two(d.getMinutes()) }) : s; };
export const seasonName = s => t('on.month', { m: t('month.' + (+s.slice(5) - 1)), y: s.slice(0, 4) }), layout = L => L.join(' v '), modeName = (m, free) => { const k = m === 'skirmish' && !free ? 'mode.conquest' : 'menu.' + m; return has(k) ? t(k) : String(m); } /* a battle for a sector is always fought for the flags; what somebody opens otherwise is called as in the menu */, people = n => t(n === 1 ? 'on.hall.1' : 'on.hall.n', { n: num(n) });
export const groundOf = s => series([valText('type', s.map.type), low(valText('theme', s.map.theme)), low(valText('time', s.map.time))]);
export const ic = (n, cls = '') => h('span.on-ic' + (cls ? '.' + cls : ''), { html: icon(n) });

// The pages of the online world, in the order of the tabs. A page that does not exist in this version has no tab
export const PAGES = [['war', 'on.tab.front'], ['hall', 'on.tab.hall'], ['ranks', 'on.tab.ranks'], ['allies', 'on.tab.ally'], ['charts', 'on.tab.maps']];
// The lobby in which this player stands, as the pages outside of it tell of it: people, seats, the sector it is for, what is played
export const roomOf = (V, R) => { const T = R.setup?.teams || []; return { a: R.guests.length, b: T.flatMap(q => q.seats).filter(q => q.who !== 'closed').length, s: R.front >= 0 ? V.front.sectors[R.front] : null, kind: modeName(R.setup?.mode, !(R.front >= 0)) + ' ' + layout(T.map(q => q.seats.length)) }; };
export function warFrame(sh, V, id) {
  V.born?.(); // the work of a newcomer begins with the first look, then it is done when he wants to say something. It needs no line and tells nobody
  let backT; const T = tabs(PAGES.filter(p => sh.knowsPage(p[0])).map(p => [p[0], t(p[1])]), id, k => { if (k !== id) sh.open(k, null, { replace: true }); }, 'on-tabs'), dot = h('span.dot'), line = h('span.on-ln-t'), net = h('div.on-ln', dot, line), rmT = h('b'), rmN = h('i.on-n', { hidden: true }), rm = h('button.on-rm.f', { hidden: true, 'data-help': t('on.rm.h'), onclick: () => { V.unread = 0; toRoom(sh); } }, rmT, rmN), me = h('button.on-me.f', { onclick: () => (el.dataset.own ? null : V.step === 'in' && sh.knowsPage('me') ? sh.open('me') : V.step !== 'in' ? el.dispatchEvent(new CustomEvent('enter')) : null) }), back = h('button.on-back.f', { onclick: () => sh.back(), 'aria-label': t('on.menu') }, backT = h('b', t('on.menu')));
  const top = h('header.on-top', { 'data-bar': '' }, back, T, rm, net, me), main = h('div.on-main'), el = h('section.ow.ow-' + id, main, top);
  const note = h('i.on-n', { hidden: true }) /* what friends have written to him */, bell = h('i.on-n', { hidden: true }), hall = T.querySelector('[data-id=hall]'); hall?.append(bell); // lines of his own alliance he has not seen yet, on every page but the one where they stand
  const draw = () => { const S = V.line.state, n = V.people, R = stands(sh.net), O = R && roomOf(V, R); const at = sh.stack.findIndex(s => s.el === el), under = t(!(at > 0) || sh.stack[at - 1].name === 'title' ? 'on.menu' : 'back'); if (backT.textContent !== under) backT.textContent = under; rm.hidden = !R; el.classList.toggle('stands', !!R); if (R) { const x = t('on.rm', { a: O.a, b: O.b }); if (rmT.textContent !== x) rmT.textContent = x; rmN.hidden = !V.unread; rmN.textContent = num(V.unread); rm.setAttribute('aria-label', x + (O.s ? ', ' + O.s.name : '')); } const f = id === 'hall' ? 0 : V.unheard + (V.talk?.fresh || 0), g = id === 'me' ? 0 : V.waiting; bell.hidden = !f; bell.textContent = num(Math.min(99, f)); hall?.setAttribute('data-help', f ? t('on.h.unread', { n: num(f) }) : ''); note.hidden = !g; note.textContent = num(g); me.dataset.help = g ? t('on.p.unread', { n: num(g) }) : ''; dot.dataset.s = S; line.textContent = S === 'on' ? n > 1 ? t('on.online', { n: num(n) }) : t('on.alone') : t('on.l.' + S); net.dataset.help = S === 'on' ? t('on.l.boards', { n: V.line.boards.filter(b => b.on).length, m: V.line.boards.length }) : ''; const p = V.me; keyed(me, JSON.stringify(p ? [p.name, p.mark, p.emblem, p.rank?.i, p.army] : 0) + V.step, () => { me.dataset.o = String(p?.army ?? -1); me.setAttribute('aria-label', t('on.you')); fill(me, p ? [badge(p.emblem, 'mdm'), h('span', h('b', bdi(p.name)), h('small', rankName(p.rank?.id)))] : [h('span', h('b', t('on.new')))], note); }); };
  draw(); return { el, top, main, draw };
}
// The clock of this computer is more than a minute off: one quiet line, for the game goes by the right time anyway (war.js, now)
export const clockText = V => { const s = Math.abs(V.skew || 0) / 1000, m = Math.round(s / 60), H = Math.round(s / 3600); return m < 2 ? '' : wall.off ? t('on.l.zone') : t('on.l.clock', { t: m < 100 ? t('on.t.min', { n: m }) : H < 48 ? t('on.t.hours', { n: H }) : t('on.t.days', { n: Math.round(s / DAY) }) }); };
export function lineNote(sh, V, { alone = true } = {}) {
  const text = h('span'), again = h('button.on-lk.f', { onclick: () => V.again() }, t('on.l.retry')), back = h('button.on-lk.f', { onclick: () => sh.net?.rejoin?.() }, t('net.rejoin')), drop = h('button.on-lk.f', { onclick: () => sh.net?.forget?.() }, t('net.forget')), el = h('div.on-note', { hidden: true }, text, back, drop, again);
  return { el, draw() { const L = V.line, s = (Date.now() - L.since) / 1000, all = L.boards.length, W = sh.net?.lost; let say = '', more = false; if (W) { const m = readCode(W.map || ''); say = t('net.lost') + ' ' + t('net.lost.d', { place: m ? placeOf(m) : t('menu.' + W.mode), t: clock(Math.max(0, Math.ceil((W.until - Date.now()) / 1000))) }); } else if (L.state === 'failed') { more = L.why !== 'none'; say = t('on.l.' + (['none', 'offline', 'refused', 'quiet'].includes(L.why) ? L.why : all ? 'dead' : 'failed'), { n: all }); } else if (L.state === 'connecting' && s > 9) say = t('on.l.slow', { n: Math.round(s) }); else if (alone && L.state === 'on' && V.people <= 1 && V.step === 'in' && s > 4) say = t('on.first'); el.hidden = !say; if (say && text.textContent !== say) text.textContent = say; back.hidden = drop.hidden = !W; again.hidden = !more; } };
}
export const crest = (i, cls = '') => h('span.on-crest' + (cls ? '.' + cls : ''), { 'data-o': String(i) }, emblem(ARMY[i]));
