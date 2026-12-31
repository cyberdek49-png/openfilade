// One person asks another into a battle: the gold button on the card of somebody who is here and the small one in his row of the hall, the question at the other end, which covers nothing, and what has become of it, on the free seat that waits for him.
//   deed(V, p) -> what can be done with him now: null (nothing) | { k: 'busy' he fights | 'no' he has just said not now | 'join' he waits in a lobby of his own | 'call' he is asked, beside: of my own army, sector (-1 = away from the front), game, since }
//   act(sh, V, p) does it      deedButton(sh, V, p, first) the gold button      ask(V, p, side) asks him into the lobby in which this player stands      attachRing(sh) shows the questions of others over every page of the menus
//   V.rings: key -> { key, name, emblem, army, side, at, state: 'asks' (his page has not got it yet) | 'rings' | 'comes' | 'no', why } whom this page has asked just now
// Who is asked, how often, and who is never asked at all, says net/room.js: whoever has blocked somebody or said no hears nothing of him, and the other one is not told.
import { h, btn, fill } from '../kit.js';
import { t } from '../text.js';
import { series } from '../lang.js';
import { enterRoom } from '../lobby.js';
import { placeOf, readCode } from '../modes-def.js';
import { badge } from './emblem.js';
import { keyOf } from '../../net/board.js';
import { warOf } from './war.js';
import { armyName, bdi, crest, layout, nick, rankName, rich } from './parts.js';

export const WAIT = 30; // seconds until a question goes away by itself
const PEACE = 6e5; export const shy = (V, key) => performance.now() - V.noes.get(key) < PEACE; // he has said 'not now': for ten minutes nobody offers to ask him again, and his page would not show the question either
const inRoom = (net, key) => net.room?.guests.some(g => (g.key || (g.p && keyOf(g.p))) === key), sector = (V, i) => i >= 0 ? V.front.sectors[i] : null;
export function deed(V, p) {
  const net = V.sh.net; if (!p || p.plain || !p.here || p.blocked || p.key === V.keys.me || !net?.call || inRoom(net, p.key)) return null; const beside = p.army >= 0 && p.army === V.army(), R = net.room; if (p.here.doing === 'battle') return { k: 'busy', beside, since: V.began(p.key) };
  const no = shy(V, p.key) && { k: 'no', beside, since: V.noes.get(p.key) }; if (R) return R.arms?.length && !R.arms.includes(p.army) ? null : no || { k: 'call', beside, sector: R.front ?? -1 }; const g = V.lobbies.find(g => g.key === p.key && g.phase === 'open' && !V.can(g) && V.ours(g)); return g ? { k: 'join', beside, sector: g.front, game: g } : no || { k: 'call', beside, sector: V.meet(p.army) };
}
const forWhat = (V, D) => { const s = sector(V, D.sector), hot = s && V.stake(s.id) === 'hot'; return s ? t(hot ? 'on.f.for2' : 'on.f.for', { s: s.name }) : D.k === 'join' || D.beside ? t('on.f.away') : t('on.f.free'); };
export function deedButton(sh, V, p, done) {
  const D = deed(V, p); if (!D) return null; if (D.k === 'busy') return h('button.on-go.f', { disabled: true }, h('b', V.now() - D.since > 119 && D.since ? t('on.f.busy.t', { t: t('on.t.min', { n: Math.floor((V.now() - D.since) / 60) }) }) : t('on.f.busy')), h('span', t('on.f.busy.d'))); if (D.k === 'no') return h('button.on-go.f', { disabled: true }, h('b', rich('on.f.no', { name: bdi(p.name) })), h('span', t('on.f.no.d', { t: t('on.t.min', { n: Math.max(1, Math.ceil((PEACE - performance.now() + D.since) / 6e4)) }) })));
  return h('button.on-go.f', { 'data-first': '', onclick: () => { done?.(); act(sh, V, p); } }, h('b', rich(D.beside ? 'on.f.beside' : 'on.f.against', { name: bdi(p.name) })), h('span', forWhat(V, D), ' ', D.k === 'join' ? t('on.f.waits', { a: D.game.seats[0], b: D.game.seats[1] }) : rich('on.f.call', { name: bdi(p.name) })));
}
export const deedHelp = (V, p, D = deed(V, p)) => (!D ? '' : D.k === 'busy' ? t('on.f.busy') : D.k === 'no' ? t('on.f.no', { name: p.name }) : t(D.beside ? 'on.f.beside' : 'on.f.against', { name: p.name }) + ', ' + forWhat(V, D));
// The lobby opens first, if he stands in none yet, and then the other one is asked
export async function act(sh, V, p) { const D = deed(V, p); if (!D || D.k === 'busy' || D.k === 'no') return; if (D.k === 'join') { V.join(D.game); return; } if (!sh.net.room && !await V.fight(D.sector, '', undefined, D.beside ? -1 : p.army)) return; const R = sh.net.room; if (!R) return; const T = R.setup.teams, mine = T.findIndex(q => q.seats.some(s => s.id === sh.net.me.id)); let side = R.arms?.length ? R.arms.indexOf(p.army) : -1; if (side < 0) side = D.beside ? mine : T.findIndex((q, i) => i !== mine && q.seats.some(s => s.who === 'open')); ask(V, p, side); }
export async function ask(V, p, side) {
  const net = V.sh.net, R = net.room; if (!R || V.rings.get(p.key)?.state in { asks: 1, rings: 1, comes: 1 }) return; const q = { key: p.key, name: p.name, emblem: p.emblem, army: p.army, side, at: performance.now(), state: 'asks', why: '' }; V.rings.set(p.key, q); V.tell('rings'); let why; try { why = await net.call(p.key, { side, ...(R.front >= 0 && { s: R.front }) }); } catch { why = 'server'; }
  if (V.rings.get(p.key) !== q || q.state !== 'asks') return; if (why) over(V, q, why); else { q.state = 'rings'; V.tell('rings'); }
}
// No: it stands on the seat for a few seconds, then the seat is free again
const over = (V, q, why) => { q.state = 'no'; q.why = why || 'late'; if (why === 'no') V.noes.set(q.key, performance.now()); V.sh.sound('ui_deny'); V.tell('rings'); setTimeout(() => { if (V.rings.get(q.key) === q) { V.rings.delete(q.key); V.tell('rings'); } }, 9000); };
export const ringText = q => t({ asks: 'on.f.s.asks', rings: 'on.f.s.rings', comes: 'on.f.s.comes' }[q.state] || 'on.f.s.' + (['no', 'busy', 'away', 'version', 'fast', 'server'].includes(q.why) ? q.why : 'late'));

// --- the question of somebody else -------------------------------------------------------------------------------------------------
export function attachRing(sh) {
  const net = sh.net; if (!net?.on || !net.call) return; let el = null, now = null, timer = 0, title = '';
  const off = () => { clearTimeout(timer); el?.remove(); el = now = null; if (title) { document.title = title; title = ''; } }, next = () => { off(); const e = sh.isOpen && (net.calls || []).find(c => c.id); if (e) show(e); };
  const yes = async e => { const q = net.reply(e.id, 'yes'), V = warOf(sh); off(); if (!q) { sh.toast(t('on.f.gone', { name: e.name }), 'no'); return; } sh.sound('ui_confirm'); for (const d of [...sh.dialogs]) d.close(null); if (net.quick) net.stop(); if (net.room) { const top = sh.stack.at(-1); if (top?.quit) top.quit(); else net.leave(); await new Promise(f => setTimeout(f, 250)); } enterRoom(sh, q.w, false, false, { pass: q.pass || '', side: q.side }); };
  const show = e => {
    const V = warOf(sh), p = V.W.person(e.key, V.now()) || { key: e.key, name: e.name, army: -1, rank: null }, g = e.game || {}, s = sector(V, e.s), beside = p.army >= 0 && p.army === V.army(), m = !s && g.map ? readCode(g.map) : null, place = s?.name || (m ? placeOf(m) : ''), left = e.until ? Math.max(1, (e.until - Date.now()) / 1000) : WAIT; now = e; V.W.see?.('person', e.key);
    const line = place ? rich(s ? beside ? 'on.f.q.beside' : 'on.f.q.against' : beside ? 'on.f.q.beside0' : 'on.f.q.against0', { s: h('b', place) }) : t(beside ? 'on.f.q.besides' : 'on.f.q.againsts'), more = series([g.seats || g.taken !== undefined ? t('on.f.q.n', { a: g.taken ?? 1, b: Array.isArray(g.seats) ? g.seats[1] : g.seats || '?' }) : '', g.layout ? layout(g.layout) : '', s && V.stake(s.id) === 'hot' ? t('on.go.hot') : ''].filter(Boolean));
    el = h('div.rg' + (sh.stack.length > 1 || !sh.root.querySelector('.ofs-scr>.tt') ? '' : '.ttl'), { role: 'alertdialog', 'aria-live': 'assertive', 'data-o': String(p.army ?? -1) }, h('i.rg-t', { style: { animationDuration: left + 's' } }), badge(p.emblem, 'mdm'), h('div.rg-w', h('b.rg-n', nick({ ...p, name: p.name || e.name }), p.army >= 0 ? [crest(p.army), h('span', armyName(p.army))] : null, p.rank ? h('small', rankName(p.rank.id)) : null), h('p', line), h('small', [more, g.phase === 'running' ? t('on.f.q.runs') : '', net.room ? t('on.f.q.own') : ''].filter(Boolean).join('. '))), h('div.rg-b', btn(t('on.f.yes'), () => yes(e), 'go'), btn(t('on.f.not'), () => { net.reply(e.id, 'no'); sh.sound('ui_deny'); next(); })));
    sh.root.append(el); sh.sound('ui_ready'); if (document.hidden) { title = document.title; document.title = t('on.f.title', { name: e.name }); } timer = setTimeout(next, left * 1000 + 1500);
  };
  net.on('called', e => { if (net.room?.guests.length > 1) { net.reply(e.id, 'busy'); return; } if (!now) show(e); }); net.on('uncalled', e => { if (now?.id === e.id) next(); });
  net.on('answered', e => { const V = warOf(sh), q = V.rings.get(e.key); if (!q) return; if (!e.yes) { over(V, q, e.why); return; } q.state = 'comes'; sh.sound('ui_ready'); V.tell('rings'); setTimeout(() => { if (V.rings.get(q.key) === q) { V.rings.delete(q.key); V.tell('rings'); } }, 25e3); });
  net.on('room', () => { const V = warOf(sh); if (!V.rings.size) return; let n = 0; for (const [k] of [...V.rings]) if (!net.room || inRoom(net, k)) { V.rings.delete(k); n++; } if (n) V.tell('rings'); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && title) { document.title = title; title = ''; } });
}

export const RING_CSS = `
.rg{position:absolute;z-index:9;left:50%;top:6.8rem;width:min(74rem,calc(100% - 3rem));transform:translateX(-50%);display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:1.6rem;align-items:center;padding:1.3rem 1.6rem 1.4rem;background:rgba(20,17,14,.97);border:1px solid var(--act);border-radius:.7rem;box-shadow:0 1.2rem 4rem rgba(0,0,0,.65);animation:rgin .28s cubic-bezier(.2,.9,.3,1.15);overflow:hidden}@keyframes rgin{from{transform:translate(-50%,-1.6rem);opacity:0}}
.rg.ttl{left:auto;right:4rem;top:4rem;width:min(66rem,calc(100% - 44rem));transform:none;animation-name:rgin2}@keyframes rgin2{from{transform:translateY(-1.6rem);opacity:0}}.rg-t{position:absolute;left:0;top:0;height:.3rem;width:100%;background:var(--act);transform-origin:0 0;animation:rgt linear forwards}@keyframes rgt{to{transform:scaleX(0)}}.rg-w{min-width:0}.rg-n{display:flex;flex-wrap:wrap;align-items:center;gap:.2rem .6rem;font-size:1.6rem;font-weight:600;color:var(--txt)}.rg-n small{font-size:1.25rem;font-weight:400;color:var(--dim)}.rg-n .on-crest+span{font-size:1.35rem;color:var(--ac)}.rg-n .on-crest{margin-left:.5rem}.rg p{margin:.2rem 0 0;font-size:1.6rem;line-height:1.35;color:#e9e2d2}.rg p b{font-weight:700;color:#fff}.rg-w>small{display:block;margin-top:.2rem;font-size:1.25rem;color:var(--dim)}.rg-b{display:flex;gap:.8rem}.rg-b .of-btn{white-space:nowrap}
.rg[data-o="0"]{--ac:#6fb3f7}.rg[data-o="1"]{--ac:#f2894c}.rg[data-o="2"]{--ac:#62d680}@media (max-aspect-ratio:1/1){.rg{grid-template-columns:auto minmax(0,1fr)}.rg-b{grid-column:1/-1}}
.pers .on-go{margin:1.6rem 0 0}.on-go[disabled]{background:rgba(255,255,255,.08)!important;color:var(--lab)!important;cursor:default}
`;
