// The war map on the web site. The same map and the same rules as in the game, without the game. It reads one file, world.json (the referee writes it four times a day, tools/referee.mjs), and asks nobody else: no board, no other player, no counter.
//   front.html            the page, as a window in the landing page or by itself
//   front.html?pic        without buttons, for the picture on the front page of the repository (tools/frontpic.mjs). The title of the page becomes "ready" as soon as everything is drawn
//   front.html?file=x.json&now=1799900000      another state of the world, another time: for tests
import { FrontMap, FM_CSS } from '../src/ui/online/frontmap.js';
import { ARMY, DAY } from '../src/ui/online/war.js';
import { emblem, fill, h } from '../src/ui/kit.js';
import { clock, low, num, series, t } from '../src/ui/text.js';
import { open, seasonNow, show, start } from '../src/world/front.js';
import { latest } from '../src/world/home.js';

const Q = new URLSearchParams(location.search), PIC = Q.has('pic'), FILE = /^[\w-]+(\.[\w-]+)*\.json$/.test(Q.get('file') || '') ? Q.get('file') : '', shift = Q.get('now') ? +Q.get('now') - Date.now() / 1000 : 0, now = () => Date.now() / 1000 + shift, $ = id => document.getElementById(id);
document.head.append(h('style', FM_CSS)); let S = null, known = false, front = null, picked = -1;
const army = i => h('em', { 'data-o': String(i) }, t('on.a.' + ARMY[i])), ago = at => { const s = Math.max(0, now() - at); return s < 90 ? t('on.ago.now') : s < 5400 ? t('on.ago.m', { n: Math.round(s / 60) }) : s < DAY ? t('on.ago.h', { n: Math.round(s / 3600) }) : s < 2 * DAY ? t('on.ago.d1') : t('on.ago.d', { n: Math.floor(s / DAY) }); };
// 'The {s} falls to {a}' with elements in the gaps
const rich = (k, v) => t(k).split(/(\{\w+\})/).filter(Boolean).map(s => /^\{\w+\}$/.test(s) ? v[s.slice(1, -1)] ?? '' : s), cap = L => { if (typeof L[0] === 'string') L[0] = L[0][0].toUpperCase() + L[0].slice(1); return L; };

// --- the map: the wheel belongs to the page, a finger moves the page, only the mouse moves the map
const box = $('map'), F = new FrontMap({ onpick: id => { picked = picked === id ? -1 : id; F.pick(picked); tip(picked); }, pad: () => { const m = Math.max(10, box.clientWidth * .018); return { l: m, t: m, r: m, b: m }; } }); box.append(F.el); const wrap = box.parentNode;
for (const [k, no] of [['wheel', e => !e.ctrlKey], ['pointerdown', e => e.pointerType === 'touch']]) box.addEventListener(k, e => { if (no(e)) e.stopPropagation(); }, { capture: true, passive: true }); F.el.style.touchAction = 'auto'; F.el.style.cursor = 'default';
let cur = null; const point = b => { if (cur === b) return; cur?.classList.remove('cur'); cur = b; b?.classList.add('cur'); tip(b ? +b.dataset.s : picked); }; F.el.addEventListener('point', e => point(e.target.closest('.fm-t'))); F.el.addEventListener('focusin', e => point(e.target.closest('.fm-t'))); box.addEventListener('pointerleave', () => point(null));
const T = h('div.tip', { role: 'status' }); if (!PIC) wrap.append(T);
function tip(id) {
  const s = front?.sectors[id]; T.classList.toggle('on', !!s); T.classList.toggle('fix', !!s && id === picked); if (!s) return; const last = s.fights[0], ground = low(series([t('val.type.' + s.map.type), t('val.theme.' + s.map.theme), t('val.time.' + s.map.time)]));
  fill(T, h('h2', s.name), h('p', 'Held by ', army(s.own), s.line ? `, ${t('on.grip', { n: s.grip })} of 100` + (s.hot ? ', ' + t('on.hot') : '') : ', ' + t('on.behind')), h('p', ground[0].toUpperCase() + ground.slice(1)), h('p', last ? rich('on.s.when', { t: ago(last.at) }) : t('on.s.never')), id === picked && s.line ? h('a', { href: 'play/#war=' + s.id, target: '_top' }, 'Fight for ' + s.name) : null);
}

// --- the report beside it. What counts seconds is only written over, never made anew
const when = h('p.when'), title = h('h1'), season = h('p.cap'), strip = h('div.strip', { 'aria-hidden': 'true' }, ...ARMY.map((_, i) => h('i', { 'data-o': String(i) }))), arm = h('ul.arm'), news = h('div.news'); fill($('side'), season, title, when, strip, arm, news, PIC ? h('p.addr', 'cyberdek49-png.github.io/openfilade') : h('a.go', { href: 'play/#war', target: '_top' }, t('on.war')));
const line = n => { const N = front.sectors, P = i => h('b', N[i]?.name || '?'); return n.k === 'fell' || n.k === 'moved' ? rich('on.n.' + n.k, { s: P(n.sector), a: army(n.to) }) : n.k === 'held' ? rich('on.n.held', { s: P(n.sector), a: army(n.from) }) : n.k === 'big' && n.sector >= 0 ? rich('on.n.big', { s: P(n.sector), n: num(n.people) }) : n.k === 'hot' ? rich('on.n.hot', { l: h('b', series((n.sectors || []).map(i => N[i]?.name))) }) : null; };
function report() {
  season.textContent = t('on.season', { m: t('on.month', { m: t('month.' + (+front.season.slice(5) - 1)), y: front.season.slice(0, 4) }) }); title.textContent = front.title; front.armies.forEach((a, i) => { strip.children[i].style.flex = String(a.sectors); });
  fill(arm, front.armies.map((a, i) => { const d = a.sectors - a.was; return h('li', { 'data-o': String(i) }, emblem(ARMY[i]), h('div', h('b', t('fac.' + ARMY[i])), h('small' + (d > 0 ? '.up' : d < 0 ? '.down' : ''), front.day < 0 || !front.fought ? t('fac.' + ARMY[i] + '.tag') === 'fac.' + ARMY[i] + '.tag' ? '' : t('fac.' + ARMY[i] + '.tag') : d ? `${d > 0 ? '+' : '\u2212'}${Math.abs(d)} ${t('on.than')}` : t('on.same'))), h('span.n', String(a.sectors))); }));
  const L = front.news.map(n => [n, line(n)]).filter(q => q[1]).slice(0, 7); fill(news, L.length ? h('ul', L.map(([n, x]) => h('li', ...cap(x), h('time', ago(n.at))))) : [h('p.none', t(front.day < 0 ? 'on.news.b' : known ? 'on.news.0' : 'on.news.u')), h('ol.how', h('li', t('on.how.1')), h('li', t('on.how.2')), h('li', t('on.how.3', { d: `1 ${t('month.' + (+front.season.slice(5) % 12))}` })))]);
}
// what the landing page around this window wants to know: how tall it is (narrow screens only) and one line for the top of the page
function tell() {
  if (parent === window || !front) return; const A = [...front.armies].sort((a, b) => b.sectors - a.sectors), n = front.sectors.length, name = a => t('on.a.' + a.side), lead = A[0].sectors - A[1].sectors, cap1 = s => s[0].toUpperCase() + s.slice(1), day = t('on.day', { n: front.day + 1, m: front.days }) + '.';
  const [a, b] = front.over ? [t('on.over', { a: name(front.armies[front.over.won]) }) + '.', t('on.over.t')] : front.day < 0 ? ['The war begins in ' + hours(front.begins0 - now()) + '.', 'Three armies, ' + n + ' sectors, one front for everybody.'] : [day, lead ? `${cap1(name(A[0]))} holds ${A[0].sectors} of ${n} sectors, ${name(A[1])} ${A[1].sectors}, ${name(A[2])} ${A[2].sectors}.` : `${cap1(name(A[0]))} and ${name(A[1])} hold ${A[0].sectors} of ${n} sectors each.`];
  parent.postMessage({ front: { high: innerWidth <= 900 ? document.documentElement.scrollHeight : 0, day: a, line: b } }, location.origin);
}
const hours = s => { const n = Math.max(1, Math.round(s / 3600)); return n >= 48 ? Math.round(n / 24) + ' days' : n === 1 ? 'an hour' : n + ' hours'; };
const span = s => s >= 2 * DAY ? t('on.t.days', { n: Math.floor(s / DAY) }) : clock(s), state = h('b'), below = h('span'); let mode = '';
function tick() {
  if (!front) return; const s = now(), a = front.begins0 - s, b = front.ends0 - s, m = front.over ? 'over' : a > 0 ? 'before' : 'on'; if (m !== mode) { mode = m; fill(when, ...(m === 'before' ? ['The war begins in', state] : [state, below])); }
  const put = (e, x) => { if (e.textContent !== x) e.textContent = x; }; if (m === 'before') put(state, PIC ? hours(a) : span(a)); else if (m === 'over') { put(state, t('on.over', { a: t('on.a.' + ARMY[front.over.won]) })); put(below, t('on.over.t')); } else { put(state, t('on.day', { n: front.day + 1, m: front.days })); put(below, `${front.fought === 1 ? '1 battle' : num(front.fought) + ' battles'} so far, ${t('on.left', { t: span(b) })}`); }
}
// no line of news is cut in half: what does not fit stays out
function trim() { if (innerWidth <= 900) return; const L = news.firstElementChild; if (L?.tagName !== 'UL') return; const end = news.getBoundingClientRect().bottom; for (const e of L.children) { e.hidden = false; e.hidden = e.getBoundingClientRect().bottom > end + 1; } }
function draw() { const s = now(); front = show(S, s); front.begins0 = s + front.begins; front.ends0 = s + front.ends; F.show(front, { now: s }); report(); tick(); trim(); tell(); if (picked >= 0) tip(picked); }

// --- the file. Without it the map shows how the season began and says so
async function load() { let json = ''; try { json = FILE ? await (await fetch(FILE)).text() : (await latest({ fetch: (...a) => fetch(...a), base: new URL('play/', location.href).href /* the game's own files lie there */ })).json; } catch { /* no network */ } const W = json ? open(json) : null; if (W && (!S || W.s >= S.s)) { S = W; known = true; } S ||= start(seasonNow(now()), null, {}); draw(); }
await load(); $('wait').remove(); if (wrap.scrollWidth > wrap.clientWidth) { const s = front.sectors.find(q => q.hot) || front.sectors[0]; wrap.scrollLeft = F.xy(s.x, s.y)[0] - wrap.clientWidth / 2; } setInterval(tick, 1000); setInterval(() => { if (!document.hidden) draw(); }, 60000); setInterval(() => { if (!document.hidden) load(); }, 20 * 60000);
new ResizeObserver(() => { F.size(); trim(); tell(); }).observe(document.body); (function ready() { if (F.ready) document.title = PIC ? 'ready' : document.title; else setTimeout(ready, 100); })();
